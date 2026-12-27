// raceline.rs: A TRACK LOOKED AT BEFORE OPPONENTS ARE SENT ONTO IT. Reads one file, the driving line (ai/fast_lane.ai of the track or of its layout), and says in plain words
// whether they can start, and what they will not manage. Nothing is written.
//
//   race_look(track, layout) -> { ok, why, notes }     ok false: they would stand at the start for ever, or the line does not read; launch.rs refuses the race with `why`
//                                                       notes: it can be raced, and this is what may go wrong
//
// WHAT IS KNOWN OF THEM, by reading the car maker's published opponent script (v0.13.0), none of it seen driving: with no line the car holds its brake for ever; it steers for the middle between the line's two side
// distances (never less than 1 m from it); it takes its speed from the line's bends alone, so it does not see a gap or a crest coming; it does not see other cars.
// THE FILE (src/export/ailine.js has the layout): version 7, n, two more; n points of 20 bytes; n once more; n rows of 18 floats, of which 5 and 6 are the sides and 10 the road's up; then a grid, or none.
use std::fs;
use std::path::Path;

/// One sentence beside the line's place, written by whoever made the track and left the line out: why there is none.
pub const NO_LINE: &str = "no_line.txt";
const HEAD: usize = 16;
const POINT: usize = 20;
const ROW: usize = 72;

#[derive(serde::Serialize, Debug, PartialEq, Clone)]
pub struct Look { pub ok: bool, pub why: Option<String>, pub notes: Vec<String> }

const STILL: &str = "opponents would stand still at the start for ever";

/// What the bytes of a line say: the notes, or why it cannot be driven by.
fn read(b: &[u8]) -> Result<Vec<String>, String> {
    let int = |o: usize| b.get(o..o + 4).map(|q| i32::from_le_bytes([q[0], q[1], q[2], q[3]]));
    let float = |o: usize| f32::from_le_bytes([b[o], b[o + 1], b[o + 2], b[o + 3]]) as f64;
    if int(0) != Some(7) { return Err("is not of the kind the game reads".into()); }
    let n = int(4).filter(|n| *n >= 3).ok_or("has no points in it")? as usize;
    let rows = n.checked_mul(POINT).map(|v| v + HEAD).ok_or("is damaged")?;
    if n.checked_mul(ROW).and_then(|v| v.checked_add(rows + 4)).is_none_or(|end| end > b.len()) { return Err("is cut short".into()); }
    if int(rows) != Some(n as i32) { return Err("is damaged".into()); }
    let at = |i: usize| [0, 4, 8].map(|k| float(HEAD + i * POINT + k));
    let row = |i: usize, k: usize| float(rows + 4 + i * ROW + 4 * k);
    let far = |a: [f64; 3], c: [f64; 3]| ((c[0] - a[0]).powi(2) + (c[1] - a[1]).powi(2) + (c[2] - a[2]).powi(2)).sqrt();
    let (mut steps, mut upright, mut bare) = (Vec::with_capacity(n), false, 0usize);
    for i in 0..n {
        let (p, l, r, up) = (at(i), row(i, 5), row(i, 6), row(i, 10));
        if !(p.iter().all(|v| v.is_finite()) && l.is_finite() && r.is_finite()) { return Err("has points that are no numbers".into()); }
        if (l.abs() + r.abs()) / 2.0 < 1.0 { bare += 1; }
        if up < 0.0 { upright = true; }   // the road hangs over
        if i + 1 < n { let q = at(i + 1); let d = far(p, q); if d > 0.01 && ((q[1] - p[1]) / d).abs() > 0.94 { upright = true; } steps.push(d); }   // 70 degrees and more
    }
    let mut sorted = steps.clone(); sorted.sort_by(f64::total_cmp);
    let usual = sorted[sorted.len() / 2];
    if usual <= 0.0 { return Err("does not lead anywhere".into()); }
    let gap = steps.iter().any(|d| *d > (6.0 * usual).max(40.0));
    let mut notes = Vec::new();
    if gap { notes.push("There is a gap in the road here. They do not know it is coming, so they may fall.".to_string()); }
    if upright { notes.push("This road goes up a wall or overhead. They may fall off there.".to_string()); }
    if far(at(n - 1), at(0)) > 200.0 { notes.push("The road does not close into a lap, so they may stop or turn round at its end.".to_string()); }
    if bare * 10 > n { notes.push("The line does not say how wide the road is, so they will follow one another in a single file.".to_string()); }
    Ok(notes)
}

/// `track` and `layout` are folder names already checked by the caller (launch.rs valid_id).
pub fn look(ac: &Path, track: &str, layout: &str) -> Look {
    let mut dir = ac.join("content").join("tracks").join(track);
    if !layout.is_empty() { dir = dir.join(layout); }
    let dir = dir.join("ai");
    let no = |why: String| Look { ok: false, why: Some(why), notes: vec![] };
    match fs::read(dir.join("fast_lane.ai")) {
        Ok(b) => match read(&b) {
            Ok(notes) => Look { ok: true, why: None, notes },
            Err(e) => no(format!("This track's driving line {e}, so {STILL}.")),
        },
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
            let said = fs::read_to_string(dir.join(NO_LINE)).ok().map(|t| t.lines().next().unwrap_or("").chars().filter(|c| !c.is_control()).take(300).collect::<String>().trim().to_string()).filter(|t| !t.is_empty());
            no(said.unwrap_or_else(|| format!("This track has no driving line, so {STILL}.")))
        }
        Err(e) => no(format!("This track's driving line could not be read ({e}), so {STILL}.")),
    }
}

/// How many cars the track has room for, as its own page says; None where it does not say.
pub fn pits(ac: &Path, track: &str, layout: &str) -> Option<u32> {
    let ui = ac.join("content").join("tracks").join(track).join("ui");
    let j = crate::home::read_json(&if layout.is_empty() { ui } else { ui.join(layout) }.join("ui_track.json")).ok()?;
    match j.get("pitboxes")? { serde_json::Value::Number(n) => n.as_u64().map(|n| n as u32), serde_json::Value::String(s) => s.trim().parse().ok(), _ => None }.filter(|n| *n > 0)
}

#[tauri::command(async)]
pub fn race_look(app: tauri::AppHandle, track: String, layout: String) -> Result<Look, String> {
    for v in [&track, &layout] { if !v.is_empty() && !crate::launch::valid_id(v) { return Err(format!("{v:?} is not a track's folder name")); } }
    if track.is_empty() { return Err("no track was named".into()); }
    Ok(look(&crate::world::ac_root(&app)?, &track, &layout))
}

#[cfg(test)]
pub mod tests {
    use super::*;

    /// A line of the game's own kind through these points, 5 m of road to each side, its up as given.
    pub fn line(points: &[[f32; 3]], side: f32, up: f32) -> Vec<u8> {
        let n = points.len() as i32; let mut b = Vec::new();
        for v in [7, n, 0, 0] { b.extend(v.to_le_bytes()); }
        for (i, p) in points.iter().enumerate() { for v in p { b.extend(v.to_le_bytes()); } b.extend((i as f32).to_le_bytes()); b.extend((i as i32).to_le_bytes()); }
        b.extend(n.to_le_bytes());
        for _ in points { for k in 0..18 { b.extend(match k { 5 | 6 => side, 10 => up, _ => 0.0f32 }.to_le_bytes()); } }
        b.extend(0i32.to_le_bytes()); b
    }
    pub fn ring() -> Vec<[f32; 3]> { (0..60).map(|i| { let a = i as f32 / 60.0 * std::f32::consts::TAU; [100.0 * a.cos(), 0.0, 100.0 * a.sin()] }).collect() }
    fn notes(b: &[u8]) -> Vec<String> { read(b).unwrap() }

    #[test]
    fn a_plain_lap_has_nothing_said_about_it() { assert!(notes(&line(&ring(), 5.0, 1.0)).is_empty()); }

    #[test]
    fn each_thing_they_do_not_manage_is_said_alone() {
        let one = |b: Vec<u8>, says: &str| { let l = notes(&b); assert!(l.len() == 1 && l[0].contains(says), "{says}: {l:?}"); };
        let mut gap = ring(); gap.drain(10..17); one(line(&gap, 5.0, 1.0), "gap");
        let mut wall = ring(); for (i, y) in [(20, 40.0), (21, 80.0), (22, 40.0)] { wall[i][1] = y; } let l = notes(&line(&wall, 5.0, 1.0)); assert!(l.iter().any(|t| t.contains("up a wall")), "{l:?}");
        one(line(&ring(), 5.0, -1.0), "overhead");
        one(line(&(0..60).map(|i| [10.0 * i as f32, 0.0, 0.0]).collect::<Vec<_>>(), 5.0, 1.0), "close into a lap");
        one(line(&ring(), 0.0, 1.0), "how wide");
    }

    #[test]
    fn a_line_that_does_not_read_is_no_line() {
        let good = line(&ring(), 5.0, 1.0);
        let mut other = good.clone(); other[0] = 6; let mut nan = good.clone(); nan[16..20].copy_from_slice(&f32::NAN.to_le_bytes()); let mut huge = good.clone(); huge[4..8].copy_from_slice(&i32::MAX.to_le_bytes()); let mut minus = good.clone(); minus[4..8].copy_from_slice(&(-5i32).to_le_bytes());
        for (what, b) in [("empty", vec![]), ("a stub", good[..12].to_vec()), ("cut", good[..good.len() - 100].to_vec()), ("another kind", other), ("no numbers", nan), ("too many", huge), ("fewer than none", minus), ("one spot", line(&[[1.0, 0.0, 1.0]; 9], 5.0, 1.0))] { assert!(read(&b).is_err(), "{what}"); }
    }

    #[test]
    fn the_tracks_own_reason_is_said_and_a_layout_has_its_own_line() {
        let ac = std::env::temp_dir().join(format!("t180-raceline-{}", std::process::id())); let _ = fs::remove_dir_all(&ac);
        let t = ac.join("content").join("tracks").join("t"); fs::create_dir_all(t.join("ai")).unwrap(); fs::create_dir_all(t.join("long").join("ai")).unwrap(); fs::create_dir_all(t.join("ui").join("long")).unwrap();
        assert!(look(&ac, "t", "").why.unwrap().contains("stand still"));
        fs::write(t.join("ai").join(NO_LINE), "They brake too late here.\r\nmore").unwrap();
        assert_eq!(look(&ac, "t", ""), Look { ok: false, why: Some("They brake too late here.".into()), notes: vec![] });
        fs::write(t.join("long").join("ai").join("fast_lane.ai"), line(&ring(), 5.0, 1.0)).unwrap();
        assert!(look(&ac, "t", "long").ok); assert!(!look(&ac, "t", "").ok);
        fs::write(t.join("ui").join("ui_track.json"), r#"{"pitboxes":"12"}"#).unwrap(); fs::write(t.join("ui").join("long").join("ui_track.json"), r#"{"pitboxes":3}"#).unwrap();
        assert_eq!((pits(&ac, "t", ""), pits(&ac, "t", "long"), pits(&ac, "u", "")), (Some(12), Some(3), None));
        fs::remove_dir_all(&ac).unwrap();
    }
}
