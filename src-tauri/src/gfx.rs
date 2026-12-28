// gfx.rs: THE HUB'S GRAPHICS PROFILES, put on by one click and taken off by one click.
//
// WHAT EACH HOLDS is one data file, app/home/settings/graphics_profiles.json (its own "how" says how to fill it), built into the program: the page and
// this side read the same one. A profile names single values, [SECTION] KEY = value in a file, and only those lines change.
// GRAPHICS ONLY: MAY lists every file, section and key a profile can hold. A screen's size, refresh or mode, a headset, a wheel, a pad and a camera are
// not on it, so a profile that names one is refused whole, and a test holds the data file to the list.
// Where they lie: "cfg/…" is Documents\Assetto Corsa\cfg, "extension/…" the Shaders Patch's own settings of the player, Documents\Assetto
// Corsa\cfg\extension (the game reads both there, whoever starts it; the patch's shipped files are never written).
//
// ON: every file's bytes as they are are first kept in <app data>\graphics_on, with what will be written, and only then is anything written. A write that
// fails takes the others back. OFF: a file that still holds just what was written gets its old bytes back, one that was not there goes. A file changed
// since (Content Manager writes a whole file when one value in it is touched) is copied beside itself, and then only our values in it go back; what the
// player has set himself since stays. Another profile on: the first goes off, then the second goes on, so what is kept is always the player's own.
// A hub that is killed in between leaves the kept folder, and OFF works from it all the same. Nothing is put on by itself.
use std::fs;
use std::path::{Path, PathBuf};

use crate::settings;

const DATA: &str = include_str!("../../app/home/settings/graphics_profiles.json");
const ON: &str = "graphics_on";
const RECORD: &str = "record.json";

/// (file, section, keys): all a profile may name. No keys: every key of that section.
const MAY: &[(&str, &str, &[&str])] = &[
    ("cfg/video.ini", "VIDEO", &["AASAMPLES", "ANISOTROPIC", "SHADOW_MAP_SIZE"]),
    ("cfg/video.ini", "ASSETTOCORSA", &["WORLD_DETAIL"]),
    ("cfg/video.ini", "EFFECTS", &["SMOKE", "RENDER_SMOKE_IN_MIRROR", "MOTION_BLUR", "FXAA"]),
    ("cfg/video.ini", "CUBEMAP", &["SIZE", "FACES_PER_FRAME", "FARPLANE"]),
    ("cfg/video.ini", "MIRROR", &["SIZE", "HQ"]),
    ("cfg/video.ini", "POST_PROCESS", &["ENABLED", "QUALITY", "FILTER", "GLARE", "DOF", "HEAT_SHIMMER", "RAYS_OF_GOD", "FXAA"]),
    ("cfg/video.ini", "SATURATION", &["LEVEL"]),
    ("extension/extra_fx.ini", "BASIC", &["ENABLED", "EXTERIOR_ONLY"]),
    ("extension/extra_fx.ini", "MOTION_BLUR", &[]),
    ("extension/extra_fx.ini", "TAA", &[]),
    ("extension/extra_fx.ini", "SSLR", &[]),
    ("extension/extra_fx.ini", "ASSAO", &[]),
    ("extension/extra_fx.ini", "HBAO", &[]),
    ("extension/extra_fx.ini", "SSAO", &[]),
    ("extension/extra_fx.ini", "SS_LIGHTING", &[]),
    ("extension/extra_fx.ini", "LIGHT_BOUNCE", &[]),
    ("extension/extra_fx.ini", "VOLUMETRIC_LIGHTS", &[]),
    ("extension/extra_fx.ini", "FOG_BLUR", &[]),
    ("extension/graphics_adjustments.ini", "FSR", &["ACTIVE", "OLD_IMPLEMENTATION", "QUALITY2", "QUALITY_NIS", "QUALITY_DLSS", "QUALITY_FSR2", "QUALITY_FSR3", "QUALITY_FSR34", "QUALITY_SGSR1", "QUALITY_SGSR2", "QUALITY_XESS", "QUALITY_XESS2", "SHARPEN2", "SHARPEN_NIS", "SHARPEN_DLSS", "SHARPEN_FSR2", "SHARPEN_FSR3", "SHARPEN_FSR34", "SHARPEN_SGSR1", "SHARPEN_SGSR2"]),
    ("extension/graphics_adjustments.ini", "ANTIALIASING", &["MODE", "QUALITY", "CMAA_EXTRA_SHARP"]),
    ("extension/lighting_fx.ini", "PERFORMANCE", &[]),
    ("extension/lighting_fx.ini", "SHADOWS", &[]),
    ("extension/reflections_fx.ini", "MAIN_CUBEMAP", &[]),
    ("extension/reflections_fx.ini", "REFRACTING_HEADLIGHTS2", &[]),
    ("extension/reflections_fx.ini", "LOCAL_CUBEMAPS_CARS2", &[]),
    ("extension/reflections_fx.ini", "LOCAL_CUBEMAPS_TRACKS2", &[]),
    ("extension/smart_shadows.ini", "BASIC", &[]),
    ("extension/smart_shadows.ini", "SMOOTH_CASCADES", &[]),
    ("extension/smart_shadows.ini", "NO_CAR_SHADOWS_IN_THIRD_CASCADE", &[]),
    ("extension/smart_shadows.ini", "CUSTOM_SHADOW_MATRICES", &[]),
    ("extension/smart_shadows.ini", "LAZIER_UPDATE", &[]),
    ("extension/grass_fx.ini", "BASIC", &[]),
    ("extension/grass_fx.ini", "RENDERING", &[]),
    ("extension/weather_fx.ini", "PERFORMANCE", &[]),
    ("extension/weather_fx.ini", "STATIC_REFLECTIONS", &[]),
    ("extension/weather_fx.ini", "PP_TWEAKS", &[]),
];
fn may(s: &Set) -> bool { MAY.iter().any(|(f, sec, keys)| *f == s.file && *sec == s.section && (keys.is_empty() || keys.contains(&s.key.as_str()))) }

#[derive(Debug, Clone, PartialEq, serde::Deserialize)]
pub struct Set { pub file: String, pub section: String, pub key: String, pub value: String }
#[derive(Debug, Clone, PartialEq, serde::Deserialize)]
struct Profile { id: String, name: String, words: String, #[serde(default)] with: Option<String>, patch: bool, set: Vec<Set> }
#[derive(Debug, Clone, PartialEq, serde::Deserialize)]
struct Patch { build: u64, name: String }
#[derive(Debug, Clone, PartialEq, serde::Deserialize)]
struct Data { format: u32, patch: Patch, profiles: Vec<Profile> }

fn data(text: &str) -> Result<Data, String> {
    let d: Data = serde_json::from_str(text).map_err(|e| format!("the graphics profiles do not read: {e}"))?;
    if d.format != 1 { return Err(format!("the graphics profiles are of form {}, not 1", d.format)); }
    for p in &d.profiles {
        if let Some(s) = p.set.iter().find(|s| !may(s)) { return Err(format!("refused: the profile {} names {} [{}] {}, which is not a graphics value a profile may change", p.name, s.file, s.section, s.key)); }
        if let Some(s) = p.set.iter().find(|s| !p.patch && s.file.starts_with("extension/")) { return Err(format!("refused: the profile {} needs the Shaders Patch for {} and does not say so", p.name, s.file)); }
    }
    Ok(d)
}
/// All a profile sets: those of the one it stands on first, its own over them. Each value once.
fn sets(d: &Data, id: &str) -> Result<Vec<Set>, String> {
    let p = d.profiles.iter().find(|p| p.id == id).ok_or_else(|| format!("refused: {id:?} is not a graphics profile"))?;
    let mut out: Vec<Set> = Vec::new();
    let under = match &p.with { Some(w) => d.profiles.iter().find(|x| x.id == *w && x.with.is_none()).ok_or_else(|| format!("the profile {} stands on {w:?}, which is not there", p.name))?.set.clone(), None => Vec::new() };
    for s in under.into_iter().chain(p.set.iter().cloned()) {
        match out.iter_mut().find(|o| (&o.file, &o.section, &o.key) == (&s.file, &s.section, &s.key)) { Some(o) => *o = s, None => out.push(s) }
    }
    if out.is_empty() { return Err(format!("the profile {} holds nothing yet", p.name)); }
    Ok(out)
}

/// Documents\Assetto Corsa, the game's folder, and the app's own.
pub struct Places { pub docs: PathBuf, pub ac: Option<PathBuf>, pub data: PathBuf }

/// A file on MAY, on the disk. Built from MAY's own words, never from a caller's.
fn path_of(p: &Places, file: &str) -> Result<PathBuf, String> {
    let f = MAY.iter().map(|m| m.0).find(|m| *m == file).ok_or_else(|| format!("refused: {file} is not a file a graphics profile changes"))?;
    let cfg = p.docs.join("cfg");
    Ok(match f.strip_prefix("extension/") { Some(x) => cfg.join("extension").join(x), None => cfg.join(f.trim_start_matches("cfg/")) })
}

/// The patch's build on this machine, or None: no patch.
pub fn patch_build(ac: Option<&Path>) -> Option<u64> {
    let ac = ac?;
    if !ac.join("dwrite.dll").is_file() { return None; }
    let t = fs::read(ac.join("extension").join("config").join("data_manifest.ini")).ok()?;
    settings::parse(&String::from_utf8_lossy(&t)).get("VERSION")?.get("SHADERS_PATCH_BUILD")?.parse().ok()
}

// ---- a file as text whose every byte comes back: one character a byte, so a comment in any old code page is not touched ----
const BOM: &[u8] = &[0xEF, 0xBB, 0xBF];
fn text_of(b: &[u8], file: &str) -> Result<(bool, String), String> {
    if b.starts_with(&[0xFF, 0xFE]) || b.starts_with(&[0xFE, 0xFF]) { return Err(format!("refused: {file} is UTF-16, which the hub does not write")); }
    let (bom, rest) = match b.strip_prefix(BOM) { Some(r) => (true, r), None => (false, b) };
    Ok((bom, rest.iter().map(|c| *c as char).collect()))
}
fn bytes_of(bom: bool, t: &str) -> Vec<u8> { (if bom { BOM } else { &[] }).iter().copied().chain(t.chars().map(|c| c as u32 as u8)).collect() }

fn value(b: &[u8], file: &str, section: &str, key: &str) -> Result<Option<String>, String> { Ok(settings::parse(&text_of(b, file)?.1).get(section).and_then(|s| s.get(key)).cloned()) }

/// The bytes with these values set; every other byte as it was.
fn with(b: &[u8], file: &str, set: &[&Set]) -> Result<Vec<u8>, String> {
    let (bom, t) = text_of(b, file)?;
    let edits: Vec<settings::Edit> = set.iter().map(|s| settings::Edit { section: s.section.clone(), key: s.key.clone(), value: s.value.clone() }).collect();
    Ok(bytes_of(bom, &settings::apply(&t, &edits)?))
}
/// The text without one key's lines.
fn without(t: &str, section: &str, key: &str) -> String {
    let mut inside = false;
    t.split_inclusive('\n').filter(|raw| {
        let l = raw.trim();
        if l.starts_with('[') { inside = l.find(']').map_or(false, |e| l[1..e].trim() == section); return true; }
        !(inside && l.split_once('=').map_or(false, |(k, _)| k.trim() == key))
    }).collect()
}

fn read(p: &Path) -> Result<Option<Vec<u8>>, String> {
    match fs::read(p) { Ok(b) => Ok(Some(b)), Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None), Err(e) => Err(format!("could not read {}: {e}", p.display())) }
}
fn write(p: &Path, b: &[u8]) -> Result<(), String> {
    let tmp = p.with_extension("tmp-write");
    fs::write(&tmp, b).map_err(|e| format!("could not write {}: {e}", tmp.display()))?;
    fs::rename(&tmp, p).map_err(|e| { let _ = fs::remove_file(&tmp); format!("could not write {}: {e}", p.display()) })
}

// ---- what is kept while a profile is on ----
#[derive(Debug, Clone, serde::Deserialize, serde::Serialize)]
struct Was { section: String, key: String, old: Option<String>, new: String }
/// `made`: the patch's settings folder was not there before, so it goes again when it is empty.
/// `n`: its old bytes are <n>.old (absent: there was no file) and what was written <n>.new
#[derive(Debug, Clone, serde::Deserialize, serde::Serialize)]
struct Held { file: String, was: bool, n: usize, sets: Vec<Was> }
#[derive(Debug, Clone, serde::Deserialize, serde::Serialize)]
struct Record { format: u32, profile: String, stamp: String, #[serde(default)] made: bool, files: Vec<Held> }

fn record(p: &Places) -> Result<Option<Record>, String> {
    let f = p.data.join(ON).join(RECORD);
    match read(&f)? { None => Ok(None), Some(b) => serde_json::from_slice(&b).map(Some).map_err(|e| format!("what the hub kept of your graphics settings does not read ({e}); the old files are in {}", p.data.join(ON).display())) }
}

/// Take a profile off. -> its id and the files that had been changed since, or None when none is on.
pub fn off(p: &Places, stamp: &str) -> Result<Option<Off>, String> {
    if !settings::stamp_ok(stamp) { return Err("refused: the stamp is not yyyy-mm-dd_hhmmss".into()); }
    let Some(r) = record(p)? else { return Ok(None) };
    let dir = p.data.join(ON);
    // everything is read and worked out before the first write
    let mut todo: Vec<(PathBuf, Option<Vec<u8>>, Option<Vec<u8>>)> = Vec::new();
    let mut changed = Vec::new();
    for h in &r.files {
        let path = path_of(p, &h.file)?;
        let lost = |what: &str| format!("the hub's copy of {} ({what}) is gone from {}; nothing was changed", h.file, dir.display());
        let old = if h.was { Some(read(&dir.join(format!("{}.old", h.n)))?.ok_or_else(|| lost("as it was"))?) } else { None };
        let new = read(&dir.join(format!("{}.new", h.n)))?.ok_or_else(|| lost("as the profile wrote it"))?;
        let now = read(&path)?;
        if now == old { continue; }
        let Some(cur) = now else { todo.push((path, old, None)); continue };   // gone since: the old one comes back
        if cur == new { todo.push((path, old, None)); continue; }
        // changed since: only the values that are still ours go back
        let (bom, mut t) = text_of(&cur, &h.file)?;
        for s in &h.sets {
            if value(&cur, &h.file, &s.section, &s.key)?.as_deref() != Some(s.new.as_str()) { continue; }
            t = match &s.old { Some(o) => settings::apply(&t, &[settings::Edit { section: s.section.clone(), key: s.key.clone(), value: o.clone() }])?, None => without(&t, &s.section, &s.key) };
        }
        changed.push(h.file.clone());
        todo.push((path, Some(bytes_of(bom, &t)), Some(cur)));
    }
    for (path, to, copy) in &todo {
        if let Some(c) = copy { settings::back_up(path, c, stamp)?; }
        match to { Some(b) => write(path, b)?, None => fs::remove_file(path).map_err(|e| format!("could not take {} away: {e}", path.display()))? }
    }
    if r.made { let _ = fs::remove_dir(p.docs.join("cfg").join("extension")); }   // only an empty folder goes
    // a write that failed above leaves the kept folder, and the next click goes on from it
    fs::remove_file(dir.join(RECORD)).and_then(|_| fs::remove_dir_all(&dir)).map_err(|e| format!("your settings are back, but {} could not be cleared: {e}", dir.display()))?;
    Ok(Some(Off { profile: r.profile, changed }))
}
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct Off { pub profile: String, pub changed: Vec<String> }

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct On { pub profile: String, pub files: Vec<String>, pub values: usize }

/// Put a profile on.
fn on(p: &Places, d: &Data, id: &str, stamp: &str, game_runs: bool) -> Result<On, String> {
    if !settings::stamp_ok(stamp) { return Err("refused: the stamp is not yyyy-mm-dd_hhmmss".into()); }
    if game_runs { return Err("Assetto Corsa is running: close it first, then change its graphics".into()); }
    let all = sets(d, id)?;
    // a video.ini of our few lines alone would leave the game without a screen size: the game makes it, not the hub
    if !p.docs.join("cfg").join("video.ini").is_file() { return Err(format!("{} is not there; start Assetto Corsa once so it makes its settings", p.docs.join("cfg").join("video.ini").display())); }
    if all.iter().any(|s| s.file.starts_with("extension/")) {
        match patch_build(p.ac.as_deref()) {
            None => return Err("this profile needs the Custom Shaders Patch, which is not installed; Base works without it".into()),
            Some(b) if b < d.patch.build => return Err(format!("this profile needs the Custom Shaders Patch {} (build {}) or newer, and build {b} is installed; Base works without it", d.patch.name, d.patch.build)),
            _ => {}
        }
    }
    off(p, stamp)?;
    let ext = p.docs.join("cfg").join("extension");
    let mut files: Vec<&str> = Vec::new();
    for s in &all { if !files.contains(&s.file.as_str()) { files.push(&s.file); } }
    let half = p.data.join(format!("{ON}.half"));
    if half.exists() { fs::remove_dir_all(&half).map_err(|e| format!("could not clear {}: {e}", half.display()))?; }
    fs::create_dir_all(&half).map_err(|e| format!("could not make {}: {e}", half.display()))?;
    let (mut held, mut todo) = (Vec::new(), Vec::new());
    for (n, f) in files.iter().enumerate() {
        let path = path_of(p, f)?;
        let old = read(&path)?;
        let mine: Vec<&Set> = all.iter().filter(|s| s.file == *f).collect();
        let was = old.as_deref().unwrap_or(b"");
        let new = with(was, f, &mine)?;
        let sets = mine.iter().map(|s| Ok(Was { section: s.section.clone(), key: s.key.clone(), old: value(was, f, &s.section, &s.key)?, new: s.value.clone() })).collect::<Result<Vec<_>, String>>()?;
        if let Some(o) = &old { write(&half.join(format!("{n}.old")), o)?; }
        write(&half.join(format!("{n}.new")), &new)?;
        held.push(Held { file: f.to_string(), was: old.is_some(), n, sets });
        if old.as_deref() != Some(new.as_slice()) { todo.push((path, new)); }
    }
    let made = !ext.is_dir() && todo.iter().any(|(q, _)| q.starts_with(&ext));
    let r = serde_json::to_vec(&Record { format: 1, profile: id.into(), stamp: stamp.into(), made, files: held }).map_err(|e| e.to_string())?;
    write(&half.join(RECORD), &r)?;
    fs::rename(&half, p.data.join(ON)).map_err(|e| format!("could not keep your settings in {}: {e}; nothing was changed", p.data.join(ON).display()))?;
    // the kept ones stand: from here on OFF brings everything back, whatever happens
    if made { fs::create_dir(&ext).map_err(|e| format!("could not make {}: {e}", ext.display()))?; }
    for (path, new) in &todo {
        if let Err(e) = write(path, new) {
            return Err(match off(p, stamp) { Ok(_) => format!("{e}; your settings are as they were"), Err(x) => format!("{e}; and not all could be taken back: {x}. Click the profile off again") });
        }
    }
    Ok(On { profile: id.into(), files: files.iter().map(|f| f.to_string()).collect(), values: all.len() })
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct Shown { pub id: String, pub name: String, pub words: String, pub values: usize, pub why_not: Option<String> }
#[derive(Debug, Clone, serde::Serialize)]
pub struct State { pub on: Option<String>, pub changed: Vec<String>, pub profiles: Vec<Shown>, pub patch: Option<u64> }

fn state(p: &Places, d: &Data) -> Result<State, String> {
    let patch = patch_build(p.ac.as_deref());
    let r = record(p)?;
    let mut changed = Vec::new();
    if let Some(r) = &r {
        for h in &r.files { if read(&path_of(p, &h.file)?)? != read(&p.data.join(ON).join(format!("{}.new", h.n)))? { changed.push(h.file.clone()); } }
    }
    let profiles = d.profiles.iter().map(|x| Shown { id: x.id.clone(), name: x.name.clone(), words: x.words.clone(), values: sets(d, &x.id).map_or(0, |s| s.len()),
        why_not: if x.patch && patch.map_or(true, |b| b < d.patch.build) { Some(format!("needs the Custom Shaders Patch {} or newer", d.patch.name)) } else { None } }).collect();
    Ok(State { on: r.map(|r| r.profile), changed, profiles, patch })
}

fn places(app: &tauri::AppHandle) -> Result<Places, String> {
    use tauri::Manager;
    let data = crate::data_dir(app)?;
    let docs = app.path().document_dir().map_err(|e| format!("no Documents folder: {e}"))?.join("Assetto Corsa");
    let ac = crate::ac::root_or_find(&data, &crate::ac::steam_path).ok().flatten();
    Ok(Places { docs, ac, data })
}
/// One click at a time, whatever the page does.
static ONE: std::sync::Mutex<()> = std::sync::Mutex::new(());

#[tauri::command]
pub fn graphics_state(app: tauri::AppHandle) -> Result<State, String> { let _one = ONE.lock().unwrap_or_else(|e| e.into_inner()); state(&places(&app)?, &data(DATA)?) }
#[tauri::command]
pub fn graphics_on(app: tauri::AppHandle, id: String, stamp: String) -> Result<On, String> {
    let _one = ONE.lock().unwrap_or_else(|e| e.into_inner());
    on(&places(&app)?, &data(DATA)?, &id, &stamp, crate::launch::acs_running())
}
#[tauri::command]
pub fn graphics_off(app: tauri::AppHandle, stamp: String) -> Result<Option<Off>, String> {
    let _one = ONE.lock().unwrap_or_else(|e| e.into_inner());
    if crate::launch::acs_running() { return Err("Assetto Corsa is running: close it first, then change its graphics".into()); }
    off(&places(&app)?, &stamp)
}

#[cfg(test)]
mod tests {
    use super::*;
    const T: &str = "2026-12-28_140000";
    fn scratch(tag: &str) -> (PathBuf, Places) {
        let root = std::env::var_os("T180_FIXTURE_ROOT").map(PathBuf::from).unwrap_or_else(std::env::temp_dir);
        let d = root.join(format!("t180-gfx-{tag}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        let p = Places { docs: d.join("docs"), ac: Some(d.join("ac")), data: d.join("data") };
        for (f, b) in [
            ("docs/cfg/video.ini", &b"[VIDEO]\r\nWIDTH=2560\r\nHEIGHT=1440\r\nREFRESH=360\r\nFULLSCREEN=1\r\nAASAMPLES=2 ; h\xe4lfte\r\nSHADOW_MAP_SIZE=1024\r\n\r\n[CAMERA]\r\nMODE=TRIPLE\r\n\r\n[POST_PROCESS]\r\nENABLED=0\r\nFILTER=mine"[..]),
            ("docs/cfg/controls.ini", b"[STEER]\r\nJOY=1\r\n"),
            ("docs/cfg/extension/extra_fx.ini", b"\xEF\xBB\xBF[BASIC]\nENABLED=0\nALLOW_IN_VR=1\n"),
            ("docs/cfg/extension/lighting_fx.ini", b""),
            ("docs/cfg/extension/chaser_camera.ini", b"[BASIC]\nIMPLEMENTATION=mine\n"),
            ("ac/dwrite.dll", b"x"), ("ac/extension/config/data_manifest.ini", b"[VERSION]\nSHADERS_PATCH_BUILD=4302\n"), ("data/keep.txt", b"k"),
        ] { let f = d.join(f); fs::create_dir_all(f.parent().unwrap()).unwrap(); fs::write(f, b).unwrap(); }
        (d, p)
    }
    fn tree(d: &Path) -> Vec<(String, Vec<u8>)> {
        let (mut out, mut stack) = (Vec::new(), vec![d.to_path_buf()]);
        while let Some(p) = stack.pop() { for e in fs::read_dir(&p).unwrap() {
            let e = e.unwrap().path();
            let rel = e.strip_prefix(d).unwrap().display().to_string();
            if e.is_dir() { out.push((rel, vec![])); stack.push(e) } else { out.push((rel, fs::read(&e).unwrap())) }
        } }
        out.sort();
        out
    }
    fn real() -> Data { data(DATA).unwrap() }
    fn get(p: &Places, file: &str, section: &str, key: &str) -> Option<String> { value(&fs::read(path_of(p, file).unwrap()).unwrap(), file, section, key).unwrap() }

    #[test]
    fn each_profile_goes_on_whole_and_off_byte_for_byte() {
        for id in ["base", "full"] {
            let (d, p) = scratch(id);
            let before = tree(&d);
            let o = on(&p, &real(), id, T, false).unwrap();
            assert_eq!(o.values, sets(&real(), id).unwrap().len());
            for s in sets(&real(), id).unwrap() { assert_eq!(get(&p, &s.file, &s.section, &s.key).as_deref(), Some(s.value.as_str()), "{s:?}"); }
            assert_eq!(state(&p, &real()).unwrap().on.as_deref(), Some(id));
            assert_eq!(off(&p, T).unwrap().unwrap(), Off { profile: id.into(), changed: vec![] });
            assert_eq!(tree(&d), before);
            assert_eq!(off(&p, T).unwrap(), None);
            fs::remove_dir_all(&d).unwrap();
        }
    }

    #[test]
    fn a_screen_a_headset_a_wheel_and_a_camera_are_never_changed_and_every_other_line_stays() {
        let (d, p) = scratch("others");
        let before = tree(&d);
        on(&p, &real(), "full", T, false).unwrap();
        let v = fs::read(d.join("docs/cfg/video.ini")).unwrap();
        let ours: Vec<Set> = sets(&real(), "full").unwrap();
        let rest = |b: &[u8]| { let mut m = settings::parse(&text_of(b, "x").unwrap().1); for s in ours.iter().filter(|s| s.file == "cfg/video.ini") { if let Some(x) = m.get_mut(&s.section) { x.remove(&s.key); } } m.retain(|_, x| !x.is_empty()); m };
        let old = &before.iter().find(|(f, _)| f.ends_with("video.ini")).unwrap().1;
        assert_eq!(rest(&v), rest(old));
        assert!(v.windows(7).any(|w| w == b"h\xe4lfte\r"), "a comment in an old code page keeps its byte");
        assert_eq!(get(&p, "extension/extra_fx.ini", "BASIC", "ALLOW_IN_VR").as_deref(), Some("1"));
        for f in ["controls.ini", "chaser_camera.ini"] { assert_eq!(tree(&d).iter().find(|(x, _)| x.ends_with(f)), before.iter().find(|(x, _)| x.ends_with(f))); }
        fs::remove_dir_all(&d).unwrap();
        let name = |file: &str, section: &str, key: &str, patch: bool| data(&format!(r#"{{"format":1,"patch":{{"build":1,"name":"x"}},"profiles":[{{"id":"a","name":"A","words":"w","patch":{patch},"set":[{{"file":"{file}","section":"{section}","key":"{key}","value":"1"}}]}}]}}"#));
        assert!(name("cfg/video.ini", "VIDEO", "ANISOTROPIC", false).is_ok());
        for (f, s, k) in [("cfg/video.ini", "VIDEO", "WIDTH"), ("cfg/video.ini", "VIDEO", "REFRESH"), ("cfg/video.ini", "CAMERA", "MODE"), ("cfg/oculus.ini", "OCULUS", "X"), ("cfg/controls.ini", "STEER", "JOY"), ("extension/chaser_camera.ini", "BASIC", "ENABLED"), ("extension/ffb_tweaks.ini", "BASIC", "ENABLED"), ("extension/gamepad_fx.ini", "BASIC", "ENABLED"), ("extension/extra_fx.ini", "BASIC", "ALLOW_IN_VR"), ("extension/graphics_adjustments.ini", "RENDER_SCALE", "SCALE"), ("../x.ini", "A", "B")] {
            assert!(name(f, s, k, true).unwrap_err().contains("not a graphics value"), "{f} {s} {k}");
        }
        assert!(name("extension/extra_fx.ini", "TAA", "ENABLED", false).unwrap_err().contains("does not say so"));
    }

    #[test]
    fn a_value_the_player_set_while_a_profile_was_on_stays_and_the_rest_goes_back() {
        let (d, p) = scratch("since");
        on(&p, &real(), "full", T, false).unwrap();
        let v = d.join("docs/cfg/video.ini");
        // as Content Manager does: the whole file written anew, one value of ours and one of another kind changed
        let b = with(&fs::read(&v).unwrap(), "x", &[&Set { file: "".into(), section: "VIDEO".into(), key: "AASAMPLES".into(), value: "8".into() }, &Set { file: "".into(), section: "VIDEO".into(), key: "VSYNC".into(), value: "1".into() }]).unwrap();
        fs::write(&v, &b).unwrap();
        assert_eq!(state(&p, &real()).unwrap().changed, vec!["cfg/video.ini"]);
        assert_eq!(off(&p, T).unwrap().unwrap().changed, vec!["cfg/video.ini"]);
        let g = |s, k| get(&p, "cfg/video.ini", s, k);
        assert_eq!((g("VIDEO", "AASAMPLES").as_deref(), g("VIDEO", "VSYNC").as_deref()), (Some("8"), Some("1")), "his");
        assert_eq!((g("VIDEO", "SHADOW_MAP_SIZE").as_deref(), g("POST_PROCESS", "ENABLED").as_deref(), g("VIDEO", "ANISOTROPIC")), (Some("1024"), Some("0"), None), "back");
        assert_eq!(fs::read(d.join(format!("docs/cfg/video.ini.bak-t180h-{T}"))).unwrap(), b, "and a copy of it as it was");
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn from_one_profile_to_the_other_and_off_is_the_players_own_again() {
        let (d, p) = scratch("switch");
        fs::remove_dir_all(d.join("docs/cfg/extension")).unwrap();
        let before = tree(&d);
        for id in ["full", "base", "full", "full"] { on(&p, &real(), id, T, false).unwrap(); }
        off(&p, T).unwrap();
        assert_eq!(tree(&d), before, "the patch's settings folder, which was not there, is gone too");
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn a_file_that_cannot_be_written_takes_the_others_back() {
        let (d, p) = scratch("locked");
        let f = d.join("docs/cfg/extension/lighting_fx.ini");
        let set = |on: bool| { let mut m = fs::metadata(&f).unwrap().permissions(); m.set_readonly(on); fs::set_permissions(&f, m).unwrap(); };
        set(true);
        let before = tree(&d);
        let e = on(&p, &real(), "full", T, false).unwrap_err();
        assert!(e.contains("lighting_fx.ini") && e.contains("your settings are as they were"), "{e}");
        assert_eq!(tree(&d), before);
        set(false);
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn a_hub_killed_between_two_writes_is_taken_back_by_the_same_click() {
        let (d, p) = scratch("killed");
        let before = tree(&d);
        on(&p, &real(), "full", T, false).unwrap();
        // as if it had died after the first file: the others are still the old ones
        for (f, b) in before.iter().filter(|(f, _)| f.ends_with("_fx.ini")) { fs::write(d.join(f), b).unwrap(); }
        off(&p, T).unwrap();
        assert_eq!(tree(&d), before);
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn no_patch_an_older_patch_a_running_game_and_a_game_never_started_are_refused_with_nothing_written() {
        let (d, p) = scratch("refused");
        assert!(on(&p, &real(), "nope", T, false).is_err());
        assert!(on(&p, &real(), "base", T, true).unwrap_err().contains("is running"));
        fs::write(d.join("ac/extension/config/data_manifest.ini"), "[VERSION]\nSHADERS_PATCH_BUILD=3044\n").unwrap();
        let before = tree(&d);
        assert!(on(&p, &real(), "full", T, false).unwrap_err().contains("build 3044 is installed"));
        assert_eq!(state(&p, &real()).unwrap().profiles.iter().map(|x| x.why_not.is_some()).collect::<Vec<_>>(), [false, true]);
        assert_eq!(tree(&d), before);
        fs::remove_file(d.join("ac/dwrite.dll")).unwrap();
        assert!(on(&p, &real(), "full", T, false).unwrap_err().contains("not installed"));
        fs::remove_file(d.join("docs/cfg/video.ini")).unwrap();
        let before = tree(&d);
        assert!(on(&p, &real(), "base", T, false).unwrap_err().contains("start Assetto Corsa once"));
        assert_eq!(tree(&d), before);
        fs::remove_dir_all(&d).unwrap();
    }
}
