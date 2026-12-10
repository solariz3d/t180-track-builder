// settings.rs: THE HUB'S SETTINGS PAGE, native half (L318, pane E). Assetto Corsa's own settings, read and written where Content Manager
// writes them, and nothing of Content Manager's own is ever written.
//   read_all(places)                 every file on the allow-list, parsed: { "cfg/video.ini": { exists, values: { SECTION: { KEY: value } } } },
//                                    plus AC's languages (system/locales/*.ini, as CM lists them, LauncherSettings.cs:14-16)
//   write(places, file, edits, stamp) one file's edits. The file must be on ALLOWED (the AC files the page's schema writes, and no other:
//                                    the schema, app/home/settings/schema.js, is held to this list by a test below). BEFORE anything is
//                                    written the file is COPIED to <file>.bak-t180h-<stamp> (a stamp that already has a backup gets _2, _3 …;
//                                    nothing is ever overwritten or deleted), then the new text goes to a temporary file that is renamed over
//                                    it. Only the lines the edits name change: every other byte, comment, key order and line ending is kept.
//   cm_values(cm_data, keys)         Content Manager's own settings (Values.data), READ ONLY, for the page's mirror rows. Nothing here can
//                                    write any CM file.
// Where the files are: "cfg/…" is Documents\Assetto Corsa\cfg; "system/cfg/…" is the AC install folder. An ini line is read as CM reads
// it (AcTools/DataFile/IniFile.cs:124-151): "[SECTION]", "KEY=value", with ";" or "//" (not after ":") starting a comment; sections and keys
// are compared exactly, as CM's are. A key the file lacks is added at the end of its section; a section it lacks, at the end of the file.
// The tests run against scratch folders made for each test; none of them touches Documents or the AC folder.
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

/// The files the page may write. Every one is AC's (CM writes it in its "Assetto Corsa" settings tab); no CM or CSP file is here.
pub const ALLOWED: &[&str] = &[
    "cfg/acos.ini", "cfg/audio.ini", "cfg/camera_onboard.ini", "cfg/controls.ini", "cfg/exposure.ini", "cfg/ff_post_process.ini", "cfg/gameplay.ini",
    "cfg/launcher.ini", "cfg/oculus.ini", "cfg/replay.ini", "cfg/video.ini",
    "system/cfg/assetto_corsa.ini", "system/cfg/camera_onboard_free.ini", "system/cfg/damage_displayer.ini", "system/cfg/fanatec.ini",
    "system/cfg/graphics.ini", "system/cfg/messages.ini", "system/cfg/name_displayer.ini", "system/cfg/options.ini", "system/cfg/pitstop.ini",
    "system/cfg/proximity_indicator.ini", "system/cfg/session_info.ini", "system/cfg/skidmarks.ini",
];

/// Where the two kinds of file live. Either may be unknown (no AC folder found, no Documents folder).
pub struct Places { pub docs: Option<PathBuf>, pub ac: Option<PathBuf> }

/// The file on disk for an allowed name, or why not. The path is built from the allow-list entry, never from the caller's text.
pub fn path_of(places: &Places, file: &str) -> Result<PathBuf, String> {
    let allowed = ALLOWED.iter().find(|a| **a == file).ok_or_else(|| format!("refused: {file} is not a file the Settings page writes"))?;
    let (base, rel) = if let Some(r) = allowed.strip_prefix("system/") {
        (places.ac.as_ref().ok_or("the Assetto Corsa folder is not known")?.join("system"), r)
    } else {
        (places.docs.as_ref().ok_or("the Documents\\Assetto Corsa folder is not known")?.clone(), *allowed)
    };
    Ok(rel.split('/').fold(base, |p, s| p.join(s)))
}

/// Where a value ends: at ";" or at "//" not after ":" (IniFile.cs:145-151).
fn value_end(v: &str) -> usize {
    let b = v.as_bytes();
    for i in 0..b.len() {
        if b[i] == b';' { return i; }
        if b[i] == b'/' && i + 1 < b.len() && b[i + 1] == b'/' && (i == 0 || b[i - 1] != b':') { return i; }
    }
    b.len()
}

/// An ini text as { SECTION: { KEY: value } }; a later duplicate wins, as in CM.
pub fn parse(text: &str) -> BTreeMap<String, BTreeMap<String, String>> {
    let mut out: BTreeMap<String, BTreeMap<String, String>> = BTreeMap::new();
    let mut sec: Option<String> = None;
    for raw in text.lines() {
        let l = raw.trim();
        if l.starts_with('[') {
            if let Some(e) = l.find(']') { sec = Some(l[1..e].trim().to_string()); out.entry(sec.clone().unwrap()).or_default(); }
            continue;
        }
        let (Some(s), Some(eq)) = (&sec, l.find('=')) else { continue };
        let k = l[..eq].trim();
        if k.is_empty() || value_end(k) < k.len() { continue; }
        let v = &l[eq + 1..];
        out.entry(s.clone()).or_default().insert(k.to_string(), v[..value_end(v)].trim().to_string());
    }
    out
}

#[derive(Debug, Clone, PartialEq, serde::Deserialize, serde::Serialize)]
pub struct Edit { pub section: String, pub key: String, pub value: String }

/// A section or key name: letters, digits and "_" (every key the schema names is of this form).
fn name_ok(s: &str) -> bool { !s.is_empty() && s.len() <= 64 && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_') }
/// A value the line can hold without changing its meaning: no line break or control character, no comment start, 256 characters at most.
fn value_ok(s: &str) -> bool { s.len() <= 256 && !s.chars().any(|c| c.is_control() || c == ';') && !s.contains("//") && !s.contains('[') }

/// The text with the edits made, every other byte kept. Err (nothing changed) when an edit's names or value are not allowed.
pub fn apply(text: &str, edits: &[Edit]) -> Result<String, String> {
    for e in edits {
        if !name_ok(&e.section) || !name_ok(&e.key) { return Err(format!("refused: [{}] {} is not a section and key name", e.section, e.key)); }
        if !value_ok(&e.value) { return Err(format!("refused: the value for [{}] {} has a character an ini line cannot hold", e.section, e.key)); }
    }
    let nl = if text.contains("\r\n") { "\r\n" } else { "\n" };
    // lines kept with their own endings
    let mut lines: Vec<String> = text.split_inclusive('\n').map(str::to_string).collect();
    for e in edits {
        let (mut in_sec, mut last_in_sec, mut done) = (false, None::<usize>, false);
        for i in 0..lines.len() {
            let l = lines[i].trim();
            if l.starts_with('[') {
                in_sec = l.find(']').map_or(false, |x| l[1..x].trim() == e.section);
                if in_sec { last_in_sec = Some(i); }
                continue;
            }
            if !in_sec { continue; }
            if !l.is_empty() { last_in_sec = Some(i); }
            let line = lines[i].clone();
            let content = line.trim_end_matches(['\r', '\n']);
            let ending = &line[content.len()..];
            let Some(eq) = content.find('=') else { continue };
            if content[..eq].trim() != e.key { continue; }
            let after = &content[eq + 1..];
            let (val, comment) = after.split_at(value_end(after));
            // the spaces around the old value stay; a value of only spaces keeps them in front
            let lead = &val[..val.len() - val.trim_start().len()];
            let trail = if val.trim().is_empty() { "" } else { &val[val.trim_end().len()..] };
            lines[i] = format!("{}{lead}{}{trail}{comment}{ending}", &content[..eq + 1], e.value);
            done = true;
        }
        if done { continue; }
        match last_in_sec {
            Some(i) => {
                if !lines[i].ends_with('\n') { lines[i].push_str(nl); }
                lines.insert(i + 1, format!("{}={}{nl}", e.key, e.value));
            }
            None => {
                if let Some(last) = lines.last_mut() { if !last.ends_with('\n') { last.push_str(nl); } }
                if !lines.is_empty() && !lines.last().map_or(true, |l| l.trim().is_empty()) { lines.push(nl.to_string()); }
                lines.push(format!("[{}]{nl}", e.section));
                lines.push(format!("{}={}{nl}", e.key, e.value));
            }
        }
    }
    Ok(lines.concat())
}

/// "yyyy-mm-dd_hhmmss", digits where digits are: the page's local time; anything else is refused.
pub fn stamp_ok(s: &str) -> bool { crate::backups::stamp_ok(s) }

/// A copy of `bytes` beside `file` at <file>.bak-t180h-<stamp>, then _2, _3 … : each name is CLAIMED by creating it new
/// (create_new), so a backup never writes over any file, an earlier backup or one being made in the same moment (L322; the name
/// was chosen by exists() and then written by fs::write, and two backups at once shared one name). Read back and compared before
/// the caller writes anything. The one backup writer: settings::write here and profiles.rs's save and load.
pub fn back_up(file: &Path, bytes: &[u8], stamp: &str) -> Result<PathBuf, String> {
    use std::io::Write;
    const TRIES: u32 = 10_000;
    let base = format!("{}.bak-t180h-{stamp}", file.display());
    for n in 1..=TRIES {
        let b = PathBuf::from(if n == 1 { base.clone() } else { format!("{base}_{n}") });
        match fs::OpenOptions::new().write(true).create_new(true).open(&b) {
            Ok(mut f) => {
                f.write_all(bytes).and_then(|_| f.sync_all()).map_err(|e| format!("could not back up {}: {e}; nothing written", file.display()))?;
                drop(f);
                if fs::read(&b).map_err(|e| e.to_string())? != bytes { return Err(format!("the backup {} does not match; nothing written", b.display())); }
                return Ok(b);
            }
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(format!("could not back up {}: {e}; nothing written", file.display())),
        }
    }
    Err(format!("could not back up {}: {TRIES} backups of stamp {stamp} are there already; nothing written", file.display()))
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct Written { pub file: String, pub backup: Option<String> }

/// One allowed file's edits, backed up first. A file not there yet is made (its folder must exist: the hub makes no AC folder).
pub fn write(places: &Places, file: &str, edits: &[Edit], stamp: &str) -> Result<Written, String> {
    if !stamp_ok(stamp) { return Err("refused: the stamp is not yyyy-mm-dd_hhmmss".into()); }
    if edits.is_empty() { return Err("refused: no edits".into()); }
    let p = path_of(places, file)?;
    let dir = p.parent().ok_or("no folder")?;
    if !dir.is_dir() { return Err(format!("{} is not there; start Assetto Corsa once so it makes its settings folder", dir.display())); }
    let old = match fs::read(&p) {
        Ok(bytes) => Some(bytes),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => None,
        Err(e) => return Err(format!("could not read {}: {e}", p.display())),
    };
    // the edits are checked against the text before anything is copied or written
    let new = apply(&old.as_deref().map(String::from_utf8_lossy).unwrap_or_default(), edits)?;
    let backup = match &old {
        Some(bytes) => Some(back_up(&p, bytes, stamp)?),
        None => None,
    };
    crate::write_atomic(&p, &new)?;
    Ok(Written { file: file.to_string(), backup: backup.map(|b| b.display().to_string()) })
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct FileValues { pub exists: bool, pub values: BTreeMap<String, BTreeMap<String, String>>, pub error: Option<String> }

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct Read { pub files: BTreeMap<String, FileValues>, pub languages: Vec<String>, pub docs_known: bool, pub ac_known: bool }

pub fn read_all(places: &Places) -> Read {
    let mut files = BTreeMap::new();
    for f in ALLOWED {
        let v = match path_of(places, f) {
            Err(e) => FileValues { exists: false, values: BTreeMap::new(), error: Some(e) },
            Ok(p) => match fs::read(&p) {
                Ok(b) => FileValues { exists: true, values: parse(&String::from_utf8_lossy(&b)), error: None },
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => FileValues { exists: false, values: BTreeMap::new(), error: None },
                Err(e) => FileValues { exists: false, values: BTreeMap::new(), error: Some(e.to_string()) },
            },
        };
        files.insert(f.to_string(), v);
    }
    let mut languages: Vec<String> = places.ac.as_ref().and_then(|a| fs::read_dir(a.join("system").join("locales")).ok())
        .map(|rd| rd.filter_map(|e| e.ok()).map(|e| e.path())
            .filter(|p| p.extension().map_or(false, |x| x.eq_ignore_ascii_case("ini")))
            .filter_map(|p| p.file_stem().map(|s| s.to_string_lossy().into_owned())).collect())
        .unwrap_or_default();
    languages.sort();
    Read { files, languages, docs_known: places.docs.is_some(), ac_known: places.ac.is_some() }
}

/// CM's own settings for the mirror rows, READ ONLY: the keys asked for that Values.data holds (a key it does not hold is at CM's default).
/// Keys are names only (letters, digits, "_", ".", ":"), at most 400 of them.
pub fn cm_values(cm_data: Option<&Path>, keys: &[String]) -> Result<BTreeMap<String, String>, String> {
    if keys.len() > 400 { return Err("refused: more than 400 keys".into()); }
    if let Some(k) = keys.iter().find(|k| k.is_empty() || k.len() > 128 || !k.bytes().all(|b| b.is_ascii_alphanumeric() || b"_.:".contains(&b))) {
        return Err(format!("refused: {k:?} is not a key name"));
    }
    let Some(dir) = cm_data else { return Ok(BTreeMap::new()) };
    let store = match fs::read(dir.join("Values.data")) {
        Ok(b) => crate::stats::decode_storage(&b)?,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(BTreeMap::new()),
        Err(e) => return Err(format!("could not read Content Manager's Values.data: {e}")),
    };
    Ok(keys.iter().filter_map(|k| store.get(k).map(|v| (k.clone(), v.clone()))).collect())
}

fn places(app: &tauri::AppHandle) -> Result<Places, String> {
    use tauri::Manager;
    let data = crate::data_dir(app)?;
    let ac = crate::ac::root_or_find(&data, &crate::ac::steam_path).ok().flatten();
    let docs = app.path().document_dir().ok().map(|d| d.join("Assetto Corsa"));
    Ok(Places { docs, ac })
}

#[tauri::command]
pub fn settings_read(app: tauri::AppHandle) -> Result<Read, String> { Ok(read_all(&places(&app)?)) }

#[tauri::command]
pub fn settings_write(app: tauri::AppHandle, file: String, edits: Vec<Edit>, stamp: String) -> Result<Written, String> {
    write(&places(&app)?, &file, &edits, &stamp)
}

#[tauri::command]
pub fn settings_cm_values(keys: Vec<String>) -> Result<BTreeMap<String, String>, String> {
    cm_values(crate::stats::cm_data_dir().as_deref(), &keys)
}

/// "Open in Content Manager": starts CM (found as launch_race finds it), with no arguments. It is never told to change anything.
#[tauri::command]
pub fn settings_open_cm(app: tauri::AppHandle) -> Result<(), String> {
    use tauri::Manager;
    let data = crate::data_dir(&app)?;
    let mut spots: Vec<PathBuf> = Vec::new();
    if let Ok(Some(a)) = crate::ac::root_or_find(&data, &crate::ac::steam_path) { spots.push(a); }
    if let Ok(d) = app.path().desktop_dir() { spots.push(d); }
    if let Ok(d) = app.path().download_dir() { spots.push(d); }
    let cm = crate::launch::find_cm(&data, &cm_from_registry, &spots).ok_or("Content Manager was not found")?;
    let mut c = std::process::Command::new(&cm);
    if let Some(d) = cm.parent() { c.current_dir(d); }
    c.spawn().map(|_| ()).map_err(|e| format!("could not start Content Manager: {e}"))
}

fn cm_from_registry() -> Option<PathBuf> {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let out = std::process::Command::new("reg").args(["query", r"HKCU\Software\Classes\acmanager\shell\open\command", "/ve"]).creation_flags(0x0800_0000).output().ok()?;
        if !out.status.success() { return None; }
        crate::launch::cm_from_reg_output(&String::from_utf8_lossy(&out.stdout))
    }
    #[cfg(not(windows))]
    { None }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("t180-settings-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(d.join("docs").join("cfg")).unwrap();
        fs::create_dir_all(d.join("ac").join("system").join("cfg")).unwrap();
        d
    }
    fn places_in(d: &Path) -> Places { Places { docs: Some(d.join("docs")), ac: Some(d.join("ac")) } }
    fn e(s: &str, k: &str, v: &str) -> Edit { Edit { section: s.into(), key: k.into(), value: v.into() } }

    const VIDEO: &str = "; AC's video.ini\r\n[VIDEO]\r\nFULLSCREEN=1\r\nVSYNC = 0 ; off\r\nAASAMPLES=4\r\n\r\n[EFFECTS]\r\nMOTION_BLUR=6\r\n";

    #[test]
    fn an_edit_changes_only_its_value_and_keeps_comments_spacing_and_crlf() {
        let out = apply(VIDEO, &[e("VIDEO", "VSYNC", "1"), e("EFFECTS", "MOTION_BLUR", "0")]).unwrap();
        assert_eq!(out, VIDEO.replace("VSYNC = 0 ; off", "VSYNC = 1 ; off").replace("MOTION_BLUR=6", "MOTION_BLUR=0"));
        assert_eq!(apply(VIDEO, &[e("VIDEO", "FULLSCREEN", "1")]).unwrap(), VIDEO, "the same value is the same bytes");
    }

    #[test]
    fn a_missing_key_goes_at_the_end_of_its_section_and_a_missing_section_at_the_end() {
        let out = apply(VIDEO, &[e("VIDEO", "FPS_CAP_MS", "0"), e("NEW", "K", "v")]).unwrap();
        assert!(out.contains("AASAMPLES=4\r\nFPS_CAP_MS=0\r\n\r\n[EFFECTS]"), "{out:?}");
        assert!(out.ends_with("MOTION_BLUR=6\r\n\r\n[NEW]\r\nK=v\r\n"), "{out:?}");
        assert_eq!(apply("", &[e("A", "B", "1")]).unwrap(), "[A]\nB=1\n");
        assert_eq!(parse(&out)["NEW"]["K"], "v");
    }

    #[test]
    fn section_and_key_are_matched_exactly_as_cm_does() {
        let t = "[video]\nVSYNC=0\n[VIDEO]\nvsync=0\nVSYNC=0\n";
        assert_eq!(apply(t, &[e("VIDEO", "VSYNC", "1")]).unwrap(), "[video]\nVSYNC=0\n[VIDEO]\nvsync=0\nVSYNC=1\n");
    }

    #[test]
    fn parse_reads_values_without_their_comments() {
        let p = parse("[A]\nX = 1 ; c\nY=http://x//c\nZ=a//b\n[B]\nQ=\n");
        assert_eq!(p["A"]["X"], "1");
        assert_eq!(p["A"]["Y"], "http://x", "a // after : is not a comment, the next one is");
        assert_eq!(p["A"]["Z"], "a");
        assert_eq!(p["B"]["Q"], "");
    }

    #[test]
    fn an_edit_that_could_break_the_line_is_refused_whole() {
        for bad in [e("V", "K", "1\n[X]"), e("V", "K", "1;x"), e("V", "K", "a//b"), e("V", "K=", "1"), e("V]", "K", "1"), e("", "K", "1"), e("V", "K", &"9".repeat(257))] {
            assert!(apply(VIDEO, &[e("VIDEO", "VSYNC", "1"), bad.clone()]).is_err(), "{bad:?}");
        }
    }

    #[test]
    fn write_backs_up_first_then_writes_and_a_second_write_keeps_both_backups() {
        let d = scratch("write");
        let pl = places_in(&d);
        let video = d.join("docs").join("cfg").join("video.ini");
        fs::write(&video, VIDEO).unwrap();
        let w = write(&pl, "cfg/video.ini", &[e("VIDEO", "VSYNC", "1")], "2026-12-09_070000").unwrap();
        let b1 = PathBuf::from(w.backup.clone().unwrap());
        assert_eq!(b1, d.join("docs").join("cfg").join("video.ini.bak-t180h-2026-12-09_070000"));
        assert_eq!(fs::read_to_string(&b1).unwrap(), VIDEO, "the backup is the file as it was");
        assert!(fs::read_to_string(&video).unwrap().contains("VSYNC = 1 ; off"));
        let w2 = write(&pl, "cfg/video.ini", &[e("VIDEO", "VSYNC", "0")], "2026-12-09_070000").unwrap();
        assert!(w2.backup.unwrap().ends_with("_2"));
        assert_eq!(fs::read_to_string(&b1).unwrap(), VIDEO, "an earlier backup is never overwritten");
        let sys = d.join("ac").join("system").join("cfg").join("assetto_corsa.ini");
        fs::write(&sys, "[AC_APPS]\nENABLE_DEV_APPS=0\n").unwrap();
        write(&pl, "system/cfg/assetto_corsa.ini", &[e("AC_APPS", "ENABLE_DEV_APPS", "1")], "2026-12-09_070001").unwrap();
        assert_eq!(fs::read_to_string(&sys).unwrap(), "[AC_APPS]\nENABLE_DEV_APPS=1\n");
        assert!(sys.with_file_name("assetto_corsa.ini.bak-t180h-2026-12-09_070001").is_file());
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn backups_of_one_file_taken_at_once_with_one_stamp_each_keep_their_own_bytes() {
        // L322: the name was chosen by exists() and then written by fs::write, which replaces a file; two backups taken
        // in the same moment could choose one name and the first copy would be lost.
        let d = scratch("race");
        let f = d.join("docs").join("cfg").join("video.ini");
        fs::write(&f, VIDEO).unwrap();
        const N: usize = 12;
        let mut lost = Vec::new();
        for round in 0..10 {
            let stamp = format!("2026-12-10_0830{round:02}");
            let gate = std::sync::Arc::new(std::sync::Barrier::new(N));
            let hs: Vec<_> = (0..N).map(|i| {
                let (f, g, stamp) = (f.clone(), gate.clone(), stamp.clone());
                std::thread::spawn(move || { g.wait(); back_up(&f, format!("copy {i}").as_bytes(), &stamp) })
            }).collect();
            let paths: Vec<_> = hs.into_iter().map(|h| h.join().unwrap()).collect();
            let mut kept: Vec<String> = fs::read_dir(f.parent().unwrap()).unwrap().map(|x| x.unwrap().path())
                .filter(|p| p.file_name().unwrap().to_string_lossy().contains(&format!(".bak-t180h-{stamp}")))
                .map(|p| fs::read_to_string(p).unwrap()).collect();
            kept.sort();
            let mut want: Vec<String> = (0..N).map(|i| format!("copy {i}")).collect();
            want.sort();
            let failed = paths.iter().filter(|r| r.is_err()).count();
            if kept != want || failed > 0 { lost.push(format!("round {round}: {} of {N} copies kept, {failed} calls failed", kept.len())); }
        }
        assert!(lost.is_empty(), "every backup keeps its own bytes at its own name:\n{}", lost.join("\n"));
        assert_eq!(fs::read_to_string(&f).unwrap(), VIDEO, "the file itself is never touched by a backup");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_backup_never_writes_over_a_file_already_at_its_name() {
        let d = scratch("taken");
        let f = d.join("docs").join("cfg").join("video.ini");
        fs::write(&f, VIDEO).unwrap();
        let taken = d.join("docs").join("cfg").join("video.ini.bak-t180h-2026-12-10_083000");
        fs::write(&taken, "AN EARLIER BACKUP").unwrap();
        let b = back_up(&f, b"NOW", "2026-12-10_083000").unwrap();
        assert_eq!(b, d.join("docs").join("cfg").join("video.ini.bak-t180h-2026-12-10_083000_2"));
        assert_eq!(fs::read_to_string(&taken).unwrap(), "AN EARLIER BACKUP");
        assert_eq!(fs::read_to_string(&b).unwrap(), "NOW");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn write_refuses_a_file_off_the_list_a_bad_stamp_a_bad_edit_and_writes_nothing() {
        let d = scratch("refuse");
        let pl = places_in(&d);
        let video = d.join("docs").join("cfg").join("video.ini");
        fs::write(&video, VIDEO).unwrap();
        for f in ["cfg/race.ini", "../cfg/video.ini", "cfg\\video.ini", "system/cfg/../../x.ini", "cfg/video.ini.bak"] {
            assert!(write(&pl, f, &[e("A", "B", "1")], "2026-12-09_070000").unwrap_err().contains("refused"), "{f}");
        }
        assert!(write(&pl, "cfg/video.ini", &[e("A", "B", "1")], "now").is_err());
        assert!(write(&pl, "cfg/video.ini", &[e("A", "B", "1\n")], "2026-12-09_070000").is_err());
        assert!(write(&pl, "cfg/video.ini", &[], "2026-12-09_070000").is_err());
        assert_eq!(fs::read_to_string(&video).unwrap(), VIDEO);
        let names: Vec<_> = fs::read_dir(d.join("docs").join("cfg")).unwrap().map(|x| x.unwrap().file_name()).collect();
        assert_eq!(names.len(), 1, "a refused write makes no backup and no file: {names:?}");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_file_not_there_is_made_without_a_backup_but_a_missing_folder_is_refused() {
        let d = scratch("new");
        let pl = places_in(&d);
        let w = write(&pl, "cfg/replay.ini", &[e("QUALITY", "LEVEL", "3")], "2026-12-09_070000").unwrap();
        assert_eq!(w.backup, None);
        assert_eq!(fs::read_to_string(d.join("docs").join("cfg").join("replay.ini")).unwrap(), "[QUALITY]\nLEVEL=3\n");
        fs::remove_dir_all(d.join("ac").join("system").join("cfg")).unwrap();
        assert!(write(&pl, "system/cfg/fanatec.ini", &[e("SETTINGS", "ENABLED", "1")], "2026-12-09_070000").is_err());
        assert!(!d.join("ac").join("system").join("cfg").exists(), "no AC folder is made");
        let none = Places { docs: None, ac: None };
        assert!(write(&none, "cfg/video.ini", &[e("A", "B", "1")], "2026-12-09_070000").is_err());
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn read_all_reads_every_allowed_file_and_the_languages() {
        let d = scratch("read");
        fs::write(d.join("docs").join("cfg").join("video.ini"), VIDEO).unwrap();
        fs::create_dir_all(d.join("ac").join("system").join("locales")).unwrap();
        for l in ["en.ini", "de.ini", "readme.txt"] { fs::write(d.join("ac").join("system").join("locales").join(l), "").unwrap(); }
        let r = read_all(&places_in(&d));
        assert_eq!(r.files.len(), ALLOWED.len());
        assert_eq!(r.files["cfg/video.ini"].values["VIDEO"]["VSYNC"], "0");
        assert!(!r.files["cfg/audio.ini"].exists && r.files["cfg/audio.ini"].error.is_none());
        assert_eq!(r.languages, vec!["de", "en"]);
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn cm_values_reads_only_what_is_asked_and_refuses_a_key_that_is_not_a_name() {
        let d = scratch("cm");
        let mut v = vec![11u8];
        let text = b"version: 2\nSettings.DriveSettings.ExpandBounds\tTrue\nOther\tx\n";
        for ch in text.chunks(32) { v.push((ch.len() - 1) as u8); v.extend_from_slice(ch); }
        fs::write(d.join("Values.data"), v).unwrap();
        let got = cm_values(Some(&d), &["Settings.DriveSettings.ExpandBounds".into(), "Settings.Missing".into()]).unwrap();
        assert_eq!(got.len(), 1);
        assert_eq!(got["Settings.DriveSettings.ExpandBounds"], "True");
        assert!(cm_values(Some(&d), &["../x".into()]).is_err());
        assert!(cm_values(None, &["a".into()]).unwrap().is_empty());
        let _ = fs::remove_dir_all(&d);
    }

    /// The page's schema writes only files on ALLOWED, and every ALLOWED file is one the schema writes.
    #[test]
    fn the_schema_files_are_exactly_the_allow_list() {
        let s = fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join("..").join("app").join("home").join("settings").join("schema.js")).unwrap();
        let i = s.find("\"files\":[").expect("schema has files");
        let list = &s[i + 9..i + 9 + s[i + 9..].find(']').unwrap()];
        let mut files: Vec<&str> = list.split(',').map(|x| x.trim().trim_matches('"')).collect();
        files.sort();
        let mut allowed = ALLOWED.to_vec();
        allowed.sort();
        assert_eq!(files, allowed);
    }
}
