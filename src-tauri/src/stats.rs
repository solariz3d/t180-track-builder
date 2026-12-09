// stats.rs: THE DRIVE PAGE'S FOUR STATS, read from Assetto Corsa's and Content Manager's own files, READ ONLY (L318, pane E).
//   best lap            this car on this track: the faster of AC's Documents\Assetto Corsa\personalbest.ini and CM's own lap-time store
//   best on this track  the fastest lap on this track over every car, from the same two files
//   driven in car       metres CM counted for this car, CM's Progress\Profile.data  distancePerCar:<car id>
//   driven on track     metres CM counted on this track, the same file             distancePerTrack:<track id or track/layout>
// Nothing here writes; every file is opened for reading only. A file that is missing or unreadable is a reason in `notes`, never an error:
// the stats are a courtesy, and the Drive page must draw without them.
//
// THE KEY FORMS, traced in CM's source (gro-ove/actools e5e5c94; lighthouse exo_memory/handback/p-l318-settings-E_2026-12-09.md):
//   personalbest.ini  [CARID@TRACKID], both upper case, the track as AC names it: "track" or "track-layout" (AcLapTimesNewReader.cs:83, :94);
//                     TIME = lap in ms, DATE = epoch ms; a TIME or DATE of 1 or less is no entry (:66-70)
//   CM lap times      <CM data>\Progress\Lap Times (Content Manager).data, key "laptime:<car id>:<track with / as ->", value "<unix s>;<ms>"
//                     (LapTimesStorage.cs:13, :29-33, :36-49)
//   CM distances      <CM data>\Progress\Profile.data (PlayerStatsManager.cs:214), keys distancePerCar: / distancePerTrack: (:23-24), metres
//                     (:515-525); the track key is CM's IdWithLayout, "track" or "track/layout" (TrackObject.cs:45, :64)
//   CM's .data files  FirstFloor's Storage: byte 0 = 11 means LZF-packed from byte 1 (Storage.cs:84-91, the release default, :441-448); else
//                     plain text when it has no control byte but \t \n \r (:94); 0 is deflate, which is not read here. The text is
//                     "version: 2" then one "key\tvalue" line each, with \\ \n \t escaped (:317-380). Version 1 (base64 values) is not read.
//   <CM data>         %LOCALAPPDATA%\AcTools Content Manager (EntryPoint.cs:88-90). A CM started with a storage-location flag, or the portable
//                     "…local…" exe, keeps it elsewhere; then the CM stats say so in notes.
use std::collections::BTreeMap;
use std::path::PathBuf;

/// LZF, as liblzf and CM's LZF.cs:354-… decode it, bounds-checked: a broken file is an Err, never a panic or a read past the end.
pub fn lzf_decompress(input: &[u8]) -> Result<Vec<u8>, String> {
    let mut out: Vec<u8> = Vec::with_capacity(input.len() * 3);
    let mut i = 0usize;
    while i < input.len() {
        let ctrl = input[i] as usize;
        i += 1;
        if ctrl < 32 {
            let n = ctrl + 1;
            if i + n > input.len() { return Err("LZF: a literal run past the end".into()); }
            out.extend_from_slice(&input[i..i + n]);
            i += n;
        } else {
            let mut len = ctrl >> 5;
            if len == 7 {
                if i >= input.len() { return Err("LZF: a length past the end".into()); }
                len += input[i] as usize;
                i += 1;
            }
            if i >= input.len() { return Err("LZF: a reference past the end".into()); }
            let back = ((ctrl & 0x1f) << 8) + input[i] as usize + 1;
            i += 1;
            if back > out.len() { return Err("LZF: a reference before the start".into()); }
            let mut r = out.len() - back;
            for _ in 0..len + 2 { let b = out[r]; out.push(b); r += 1; }
        }
        if out.len() > 64 * 1024 * 1024 { return Err("LZF: more than 64 MiB".into()); }
    }
    Ok(out)
}

/// One of CM's .data files (FirstFloor Storage), as key -> value. Err with the reason when it is a form this reader does not take.
pub fn decode_storage(bytes: &[u8]) -> Result<BTreeMap<String, String>, String> {
    if bytes.is_empty() { return Ok(BTreeMap::new()); }
    let raw = match bytes[0] {
        11 => lzf_decompress(&bytes[1..])?,
        0 => return Err("deflate-packed (an older CM): not read".into()),
        _ if bytes.iter().all(|&b| b >= 0x20 || b == b'\t' || b == b'\n' || b == b'\r') => bytes.to_vec(),
        _ => return Err("deflate-packed (an older CM): not read".into()),
    };
    let text = String::from_utf8_lossy(&raw);
    let mut lines = text.split(['\n', '\r']).filter(|l| !l.is_empty());
    match lines.next() {
        Some("version: 2") => {}
        Some(v) if v.starts_with("version: ") => return Err(format!("{v}: not read")),
        _ => return Err("no version line".into()),
    }
    let mut m = BTreeMap::new();
    for l in lines {
        if let Some(t) = l.find('\t') { m.insert(unescape(&l[..t]), unescape(&l[t + 1..])); }
    }
    Ok(m)
}

fn unescape(s: &str) -> String {
    let mut o = String::with_capacity(s.len());
    let mut it = s.chars();
    while let Some(c) = it.next() {
        if c != '\\' { o.push(c); continue; }
        match it.next() { Some('n') => o.push('\n'), Some('t') => o.push('\t'), Some('\\') => o.push('\\'), Some(x) => { o.push('\\'); o.push(x); } None => o.push('\\') }
    }
    o
}

/// A lap: milliseconds, and where it was read.
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct Lap { pub ms: u64, pub car: String, pub source: &'static str }

/// AC's personalbest.ini sections as (car lower case, AC track id lower case, ms), skipping an entry with TIME or DATE of 1 or less.
pub fn personal_bests(ini: &str) -> Vec<(String, String, u64)> {
    let (mut out, mut sec, mut time, mut date) = (Vec::new(), None::<(String, String)>, 0f64, 0f64);
    let flush = |sec: &Option<(String, String)>, time: f64, date: f64, out: &mut Vec<(String, String, u64)>| {
        if let Some((c, t)) = sec { if time > 1.0 && date > 1.0 { out.push((c.clone(), t.clone(), time.round() as u64)); } }
    };
    for raw in ini.lines() {
        let l = raw.trim();
        if l.starts_with('[') && l.ends_with(']') {
            flush(&sec, time, date, &mut out);
            let name = &l[1..l.len() - 1];
            sec = name.split_once('@').filter(|(c, _)| !c.trim().is_empty()).map(|(c, t)| (c.trim().to_lowercase(), t.trim().to_lowercase()));
            time = 0.0; date = 0.0;
        } else if let Some((k, v)) = l.split_once('=') {
            let v = v.split(';').next().unwrap_or("").trim().parse::<f64>().unwrap_or(0.0);
            match k.trim().to_ascii_uppercase().as_str() { "TIME" => time = v, "DATE" => date = v, _ => {} }
        }
    }
    flush(&sec, time, date, &mut out);
    out
}

/// CM's own lap-time store as (car, AC track id, ms): keys laptime:<car>:<track with / as ->, values "<unix s>;<ms>".
pub fn cm_laps(store: &BTreeMap<String, String>) -> Vec<(String, String, u64)> {
    store.iter().filter_map(|(k, v)| {
        let rest = k.strip_prefix("laptime:")?;
        let (car, track) = rest.split_once(':')?;
        let (_, ms) = v.split_once(';')?;
        let ms: u64 = ms.trim().parse().ok()?;
        if ms == 0 { return None; }
        Some((car.to_lowercase(), track.replace('/', "-").to_lowercase(), ms))
    }).collect()
}

/// The track as AC names it ("track" or "track-layout") and as CM keys its distances ("track" or "track/layout"). Layout "" is the main one.
pub fn track_ids(track: &str, layout: &str) -> (String, String) {
    if layout.is_empty() { (track.to_lowercase(), track.to_string()) } else { (format!("{track}-{layout}").to_lowercase(), format!("{track}/{layout}")) }
}

/// An id the hub passes: a car or track folder name. Nothing that could reach outside a key.
pub fn id_ok(s: &str) -> bool { !s.is_empty() && s.len() <= 128 && s.chars().all(|c| c.is_ascii_alphanumeric() || "_-.".contains(c)) && !s.starts_with('.') }

#[derive(Debug, Clone, PartialEq, serde::Serialize, Default)]
pub struct Stats {
    /// this car on this track: the fastest of AC's and CM's records
    pub best: Option<Lap>,
    /// this track, any car
    pub track_best: Option<Lap>,
    /// metres, from CM's Profile.data
    pub driven_car_m: Option<f64>,
    pub driven_track_m: Option<f64>,
    /// why a stat is missing: a file absent or not readable (never an error)
    pub notes: Vec<String>,
}

/// The pure half: the four stats from the files' contents (None = that file was not there).
pub fn compute(car: &str, track: &str, layout: &str, personalbest: Option<&str>, cm_laps_store: Option<&BTreeMap<String, String>>, profile: Option<&BTreeMap<String, String>>) -> Stats {
    let (ac_track, cm_track) = track_ids(track, layout);
    let car_l = car.to_lowercase();
    let mut all: Vec<(String, String, u64, &'static str)> = Vec::new();
    if let Some(t) = personalbest { all.extend(personal_bests(t).into_iter().map(|(c, t, ms)| (c, t, ms, "Assetto Corsa"))); }
    if let Some(s) = cm_laps_store { all.extend(cm_laps(s).into_iter().map(|(c, t, ms)| (c, t, ms, "Content Manager"))); }
    let on_track = all.iter().filter(|(_, t, _, _)| *t == ac_track);
    let lap = |x: &(String, String, u64, &'static str)| Lap { ms: x.2, car: x.0.clone(), source: x.3 };
    let best = on_track.clone().filter(|(c, _, _, _)| *c == car_l).min_by_key(|x| x.2).map(lap);
    let track_best = on_track.min_by_key(|x| x.2).map(lap);
    let num = |m: &BTreeMap<String, String>, k: String| m.get(&k).and_then(|v| v.trim().parse::<f64>().ok()).filter(|v| v.is_finite() && *v >= 0.0);
    let (driven_car_m, driven_track_m) = match profile {
        Some(p) => (num(p, format!("distancePerCar:{car}")), num(p, format!("distancePerTrack:{cm_track}"))),
        None => (None, None),
    };
    Stats { best, track_best, driven_car_m, driven_track_m, notes: Vec::new() }
}

/// The files the stats read, by their places: Documents\Assetto Corsa and CM's data folder.
pub struct Places { pub docs: PathBuf, pub cm_data: Option<PathBuf> }

pub fn read(places: &Places, car: &str, track: &str, layout: &str) -> Result<Stats, String> {
    if !id_ok(car) || !id_ok(track) || !(layout.is_empty() || id_ok(layout)) { return Err("refused: a car, track or layout id with characters an id does not have".into()); }
    let mut notes = Vec::new();
    let pb_path = places.docs.join("personalbest.ini");
    let pb = match std::fs::read(&pb_path) { Ok(b) => Some(String::from_utf8_lossy(&b).into_owned()), Err(_) => { notes.push("personalbest.ini: not there (no AC lap recorded yet)".to_string()); None } };
    let store = |rel: &[&str], name: &str, notes: &mut Vec<String>| -> Option<BTreeMap<String, String>> {
        let dir = places.cm_data.as_ref()?;
        let p = rel.iter().fold(dir.clone(), |p, r| p.join(r));
        match std::fs::read(&p) {
            Ok(b) => match decode_storage(&b) { Ok(m) => Some(m), Err(e) => { notes.push(format!("{name}: {e}")); None } },
            Err(_) => { notes.push(format!("{name}: not there")); None }
        }
    };
    if places.cm_data.is_none() { notes.push("Content Manager's data folder: not found".into()); }
    let laps = store(&["Progress", "Lap Times (Content Manager).data"], "CM lap times", &mut notes);
    let profile = store(&["Progress", "Profile.data"], "CM Profile.data", &mut notes);
    let mut s = compute(car, track, layout, pb.as_deref(), laps.as_ref(), profile.as_ref());
    s.notes = notes;
    Ok(s)
}

/// CM's data folder as a default install keeps it (EntryPoint.cs:90).
pub fn cm_data_dir() -> Option<PathBuf> {
    let d = std::env::var_os("LOCALAPPDATA").map(PathBuf::from)?.join("AcTools Content Manager");
    if d.is_dir() { Some(d) } else { None }
}

#[tauri::command]
pub fn home_stats(app: tauri::AppHandle, car: String, track: String, layout: Option<String>) -> Result<Stats, String> {
    use tauri::Manager;
    let docs = app.path().document_dir().map_err(|e| format!("no Documents folder: {e}"))?.join("Assetto Corsa");
    read(&Places { docs, cm_data: cm_data_dir() }, &car, &track, layout.as_deref().unwrap_or(""))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// liblzf's encoding written by hand: a literal run, then a back reference of length 3 and distance 4.
    #[test]
    fn lzf_decodes_a_literal_run_and_a_back_reference() {
        // "abcd" literal (ctrl 3), then a ref: len 3 -> stored len 1 (ctrl >> 5 = 1), distance 4 -> stored 3: ctrl = 0b001_00000 | 0, next 3
        assert_eq!(lzf_decompress(&[3, b'a', b'b', b'c', b'd', 0x20, 3]).unwrap(), b"abcdabc".to_vec());
        // a long reference: len 7 + 2 + extra, overlapping (a run of one byte)
        assert_eq!(lzf_decompress(&[0, b'x', 0xE0, 1, 0]).unwrap(), vec![b'x'; 11]);
    }

    #[test]
    fn lzf_refuses_a_broken_input_without_panicking() {
        for bad in [&[5u8, b'a'][..], &[0x20, 9][..], &[0, b'a', 0xE0][..], &[0x20][..]] { assert!(lzf_decompress(bad).is_err(), "{bad:?}"); }
    }

    fn lzf_pack_literal(text: &[u8]) -> Vec<u8> {   // a valid LZF stream of literal runs only (32 bytes each)
        let mut v = vec![11u8];
        for ch in text.chunks(32) { v.push((ch.len() - 1) as u8); v.extend_from_slice(ch); }
        v
    }

    #[test]
    fn a_cm_storage_file_reads_as_its_keys_with_escapes_undone() {
        let text = b"version: 2\ndistancePerCar:ma_t180_x\t12345.5\nnote\ta\\tb\\nc\\\\d\n";
        let m = decode_storage(&lzf_pack_literal(text)).unwrap();
        assert_eq!(m.get("distancePerCar:ma_t180_x").map(String::as_str), Some("12345.5"));
        assert_eq!(m.get("note").map(String::as_str), Some("a\tb\nc\\d"));
        assert_eq!(decode_storage(text).unwrap().len(), 2, "a plain (uncompressed) file reads too");
    }

    #[test]
    fn a_storage_form_this_reader_does_not_take_is_an_err_with_the_reason() {
        assert!(decode_storage(&[0, 1, 2, 3]).unwrap_err().contains("deflate"));
        assert!(decode_storage(b"version: 1\nk\tdg==\n").unwrap_err().contains("version: 1"));
        assert!(decode_storage(b"k\tv\n").unwrap_err().contains("no version"));
    }

    const PB: &str = "[MA_T180_A@TRACK_X-FULL]\r\nDATE=1733700000000\r\nTIME=61234\r\n\r\n[MA_T180_B@TRACK_X-FULL]\nDATE=1733700000001\nTIME=59000\n[MA_T180_A@TRACK_X]\nDATE=1733700000002\nTIME=70000\n[MA_T180_A@TRACK_X-SHORT]\nDATE=0\nTIME=1000\n[BROKEN]\nTIME=1\n";

    #[test]
    fn personalbest_ini_is_read_by_car_at_track_dash_layout_and_skips_an_empty_entry() {
        let v = personal_bests(PB);
        assert!(v.contains(&("ma_t180_a".into(), "track_x-full".into(), 61234)));
        assert!(v.contains(&("ma_t180_a".into(), "track_x".into(), 70000)));
        assert!(!v.iter().any(|x| x.1 == "track_x-short"), "DATE 0 is no entry");
        assert_eq!(v.len(), 3);
    }

    #[test]
    fn the_four_stats_take_the_faster_record_and_keep_layouts_apart() {
        let mut laps = BTreeMap::new();
        laps.insert("laptime:ma_t180_a:track_x/full".to_string(), "1733700000;60500".to_string());
        laps.insert("laptime:ma_t180_c:track_x/full".to_string(), "1733700000;58000".to_string());
        laps.insert("lastUpdated".to_string(), "x".to_string());
        let mut prof = BTreeMap::new();
        prof.insert("distancePerCar:ma_t180_a".to_string(), "42000.5".to_string());
        prof.insert("distancePerTrack:track_x/full".to_string(), "9000".to_string());
        prof.insert("distancePerTrack:track_x".to_string(), "1".to_string());
        let s = compute("ma_t180_a", "track_x", "full", Some(PB), Some(&laps), Some(&prof));
        assert_eq!(s.best, Some(Lap { ms: 60500, car: "ma_t180_a".into(), source: "Content Manager" }), "CM's 60.5 s beats AC's 61.2 s");
        assert_eq!(s.track_best, Some(Lap { ms: 58000, car: "ma_t180_c".into(), source: "Content Manager" }));
        assert_eq!(s.driven_car_m, Some(42000.5));
        assert_eq!(s.driven_track_m, Some(9000.0), "the layout's own distance, not the main layout's");
        let main = compute("ma_t180_a", "track_x", "", Some(PB), None, Some(&prof));
        assert_eq!(main.best.map(|l| l.ms), Some(70000));
        assert_eq!(main.driven_track_m, Some(1.0));
        let none = compute("ma_t180_z", "track_y", "", None, None, None);
        assert_eq!(none, Stats::default());
    }

    #[test]
    fn read_refuses_an_id_that_could_reach_outside_a_key_and_notes_missing_files() {
        let d = std::env::temp_dir().join(format!("t180-stats-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(d.join("docs")).unwrap();
        let places = Places { docs: d.join("docs"), cm_data: None };
        for bad in ["../x", "a/b", "", "a\\b", ".x"] { assert!(read(&places, bad, "t", "").is_err(), "{bad}"); }
        assert!(read(&places, "c", "t", "../l").is_err());
        let s = read(&places, "c", "t", "").unwrap();
        assert!(s.notes.iter().any(|n| n.contains("personalbest.ini")) && s.notes.iter().any(|n| n.contains("Content Manager")), "{:?}", s.notes);
        std::fs::write(d.join("docs").join("personalbest.ini"), PB).unwrap();
        std::fs::create_dir_all(d.join("cm").join("Progress")).unwrap();
        std::fs::write(d.join("cm").join("Progress").join("Profile.data"), lzf_pack_literal(b"version: 2\ndistancePerCar:ma_t180_a\t5\n")).unwrap();
        let s = read(&Places { docs: d.join("docs"), cm_data: Some(d.join("cm")) }, "ma_t180_a", "track_x", "full").unwrap();
        assert_eq!(s.best.map(|l| l.ms), Some(61234));
        assert_eq!(s.driven_car_m, Some(5.0));
        assert!(s.notes.iter().any(|n| n.starts_with("CM lap times")), "{:?}", s.notes);
        let _ = std::fs::remove_dir_all(&d);
    }
}
