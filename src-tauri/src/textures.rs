//! textures.rs: the textures made in the hub (app/home/textures), one `<name>.png` each in the app's `textures` folder, and which track wears which.
//!
//! The page makes and reads the files (src/texmaker/keep.js: a PNG with its layers inside); this side keeps them. What is held here:
//!   · a name is a track's name (crate::valid_name), so no path can ride in it;
//!   · a save never writes over another texture unless `replace` is said, and then the version before goes to `before/<name>.png` first;
//!   · a save that stops half way leaves the old file whole (a file beside it, then a rename);
//!   · a texture that is removed goes to the Recycle Bin;
//!   · `on-tracks.json` is { "<track>": "<texture>" }. One that cannot be read is an error and is never written over.
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

use crate::replays::{Os, RealOs};

const FOLDER: &str = "textures";
const BEFORE: &str = "before";
const TRACKS: &str = "on-tracks.json";
const EXT: &str = "png";
const MOST: usize = 256 * 1024 * 1024;

type OnTracks = BTreeMap<String, String>;

#[derive(serde::Serialize, Debug, PartialEq)]
pub struct Texture { name: String, saved_at: u64, size: u64 }

fn folder(data: &Path) -> Result<PathBuf, String> {
    let dir = data.join(FOLDER);
    fs::create_dir_all(&dir).map_err(|e| format!("could not create {}: {e}", dir.display()))?;
    Ok(dir)
}
fn file(data: &Path, name: &str) -> Result<PathBuf, String> {
    if !crate::valid_name(name) { return Err(format!("{name:?} is not a texture name: 1 to 64 letters, digits, spaces, _ or -")); }
    Ok(folder(data)?.join(format!("{name}.{EXT}")))
}

fn list(data: &Path) -> Result<Vec<Texture>, String> {
    let dir = folder(data)?;
    crate::names_with_ext(&dir, EXT)?.into_iter().map(|name| {
        let p = dir.join(format!("{name}.{EXT}"));
        let size = fs::metadata(&p).map_err(|e| format!("could not look at {}: {e}", p.display()))?.len();
        Ok(Texture { saved_at: crate::saved_at(&p).unwrap_or(0), size, name })
    }).collect()
}

fn read(data: &Path, name: &str) -> Result<Vec<u8>, String> {
    let p = file(data, name)?;
    fs::read(&p).map_err(|e| format!("could not read the texture {name:?}: {e}"))
}

fn save(data: &Path, name: &str, bytes: &[u8], replace: bool) -> Result<(), String> {
    let p = file(data, name)?;
    if bytes.len() > MOST { return Err(format!("{} bytes is more than a texture may have", bytes.len())); }
    if !bytes.starts_with(b"\x89PNG\r\n\x1a\n") { return Err("refused: a texture is kept as a PNG".into()); }
    if p.exists() {
        if !replace { return Err(format!("a texture named {name:?} already exists")); }
        let before = folder(data)?.join(BEFORE);
        fs::create_dir_all(&before).map_err(|e| format!("could not create {}: {e}", before.display()))?;
        fs::copy(&p, before.join(format!("{name}.{EXT}"))).map_err(|e| format!("the version before could not be kept, so nothing was saved: {e}"))?;
    }
    let tmp = p.with_extension("tmp-write");
    fs::write(&tmp, bytes).and_then(|()| fs::rename(&tmp, &p)).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        format!("could not write {}: {e}", p.display())
    })
}

fn on_tracks(data: &Path) -> Result<OnTracks, String> {
    let p = folder(data)?.join(TRACKS);
    match fs::read_to_string(&p) {
        Ok(t) => serde_json::from_str(&t).map_err(|e| format!("{} cannot be read, and was left as it is: {e}", p.display())),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(OnTracks::new()),
        Err(e) => Err(format!("could not read {}: {e}", p.display())),
    }
}
fn write_tracks(data: &Path, all: &OnTracks) -> Result<(), String> {
    crate::write_atomic(&folder(data)?.join(TRACKS), &serde_json::to_string_pretty(all).map_err(|e| e.to_string())?)
}
/// A track wears this texture from now on; None: none of its own.
fn put_on(data: &Path, track: &str, name: Option<&str>) -> Result<(), String> {
    if !crate::valid_name(track) { return Err(format!("{track:?} is not a track name")); }
    let mut all = on_tracks(data)?;
    match name {
        Some(n) => { if !file(data, n)?.is_file() { return Err(format!("there is no texture named {n:?}")); } all.insert(track.into(), n.into()); }
        None => { all.remove(track); }
    }
    write_tracks(data, &all)
}

/// The tracks that wear it go on wearing it under its new name.
fn rename(data: &Path, from: &str, to: &str) -> Result<(), String> {
    let (a, b) = (file(data, from)?, file(data, to)?);
    let mut all = on_tracks(data)?;   // read first: with a list that cannot be read nothing is renamed
    if !a.is_file() { return Err(format!("there is no texture named {from:?}")); }
    if b.exists() && !from.eq_ignore_ascii_case(to) { return Err(format!("a texture named {to:?} already exists")); }
    fs::rename(&a, &b).map_err(|e| format!("could not rename {from:?}: {e}"))?;
    if !all.values().any(|t| t == from) { return Ok(()); }
    for t in all.values_mut() { if t == from { *t = to.into(); } }
    write_tracks(data, &all).map_err(|e| { let _ = fs::rename(&b, &a); e })
}

fn remove(data: &Path, name: &str, os: &dyn Os) -> Result<(), String> {
    let p = file(data, name)?;
    if !p.is_file() { return Err(format!("there is no texture named {name:?}")); }
    os.recycle(&p)
}

// ---- the commands (lib.rs registers them) ----

#[tauri::command]
pub fn textures_list(app: tauri::AppHandle) -> Result<Vec<Texture>, String> { list(&crate::data_dir(&app)?) }
#[tauri::command]
pub async fn texture_read(app: tauri::AppHandle, name: String) -> Result<tauri::ipc::Response, String> {
    let data = crate::data_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || read(&data, &name).map(tauri::ipc::Response::new)).await.map_err(|e| format!("the read stopped: {e}"))?
}
/// The body is the file; its name and whether it may replace one come as the headers T180-Name and T180-Replace.
#[tauri::command]
pub fn texture_save(app: tauri::AppHandle, request: tauri::ipc::Request<'_>) -> Result<(), String> {
    let head = |k: &str| request.headers().get(k).and_then(|v| v.to_str().ok());
    let name = head("t180-name").ok_or("a texture needs a name")?;
    match request.body() {
        tauri::ipc::InvokeBody::Raw(b) => save(&crate::data_dir(&app)?, name, b, head("t180-replace") == Some("1")),
        _ => Err("a texture must come as bytes".into()),
    }
}
#[tauri::command]
pub fn texture_rename(app: tauri::AppHandle, from: String, to: String) -> Result<(), String> { rename(&crate::data_dir(&app)?, &from, &to) }
#[tauri::command]
pub fn texture_remove(app: tauri::AppHandle, name: String) -> Result<(), String> { remove(&crate::data_dir(&app)?, &name, &RealOs) }
#[tauri::command]
pub fn textures_on_tracks(app: tauri::AppHandle) -> Result<OnTracks, String> { on_tracks(&crate::data_dir(&app)?) }
#[tauri::command]
pub fn texture_put_on(app: tauri::AppHandle, track: String, name: Option<String>) -> Result<(), String> { put_on(&crate::data_dir(&app)?, &track, name.as_deref()) }

#[cfg(test)]
mod tests {
    use super::*;

    struct Bin(std::cell::RefCell<Vec<PathBuf>>);
    impl Os for Bin {
        fn recycle(&self, f: &Path) -> Result<(), String> { self.0.borrow_mut().push(f.into()); Ok(()) }
        fn reveal(&self, _: &Path) -> Result<(), String> { unreachable!() }
        fn play(&self, _: &Path, _: &Path) -> Result<(), String> { unreachable!() }
    }
    fn data(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("t180-textures-{tag}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }
    fn png(tail: &str) -> Vec<u8> { [b"\x89PNG\r\n\x1a\n".as_slice(), tail.as_bytes()].concat() }
    fn names(d: &Path) -> Vec<String> { list(d).unwrap().into_iter().map(|t| t.name).collect() }

    #[test]
    fn a_saved_texture_is_read_back_to_the_byte_and_listed() {
        let d = data("back");
        save(&d, "Kerb 1", &png("a"), false).unwrap();
        assert_eq!(read(&d, "Kerb 1").unwrap(), png("a"));
        assert_eq!(names(&d), ["Kerb 1"]);
    }
    #[test]
    fn a_save_goes_over_another_only_when_told_and_keeps_the_version_before() {
        let d = data("over");
        save(&d, "A", &png("one"), false).unwrap();
        assert!(save(&d, "a", &png("two"), false).unwrap_err().contains("already exists"));
        assert_eq!(read(&d, "A").unwrap(), png("one"));
        save(&d, "A", &png("two"), true).unwrap();
        assert_eq!(read(&d, "A").unwrap(), png("two"));
        assert_eq!(fs::read(d.join(FOLDER).join(BEFORE).join("A.png")).unwrap(), png("one"));
        assert_eq!(names(&d), ["A"], "the version before is not in the list");
    }
    #[test]
    fn a_name_with_a_path_in_it_and_a_file_that_is_no_png_are_refused() {
        let d = data("bad");
        for n in ["", "..", "../a", "a/b", "a\\b", "C:a", "a.png"] { assert!(save(&d, n, &png(""), true).is_err(), "{n:?}"); assert!(read(&d, n).is_err(), "{n:?}"); }
        assert!(save(&d, "a", b"GIF89a", false).is_err());
        assert!(save(&d, "a", b"", false).is_err());
        assert!(names(&d).is_empty());
    }
    #[test]
    fn a_track_wears_a_texture_until_it_is_taken_off() {
        let d = data("wear");
        save(&d, "A", &png(""), false).unwrap();
        put_on(&d, "Lap", Some("A")).unwrap();
        assert_eq!(on_tracks(&d).unwrap().get("Lap").map(String::as_str), Some("A"));
        assert!(put_on(&d, "Lap", Some("gone")).is_err());
        assert_eq!(on_tracks(&d).unwrap()["Lap"], "A", "a refusal changes nothing");
        put_on(&d, "Lap", None).unwrap();
        assert!(on_tracks(&d).unwrap().is_empty());
    }
    #[test]
    fn a_renamed_texture_stays_on_its_tracks_and_never_lands_on_another() {
        let d = data("rename");
        for n in ["A", "B"] { save(&d, n, &png(n), false).unwrap(); }
        put_on(&d, "Lap", Some("A")).unwrap();
        assert!(rename(&d, "A", "B").is_err());
        rename(&d, "A", "C").unwrap();
        assert_eq!(names(&d), ["B", "C"]);
        assert_eq!(on_tracks(&d).unwrap()["Lap"], "C");
        assert_eq!(read(&d, "C").unwrap(), png("A"));
    }
    #[test]
    fn a_list_of_tracks_that_cannot_be_read_is_said_and_left_alone() {
        let d = data("list");
        save(&d, "A", &png(""), false).unwrap();
        let p = d.join(FOLDER).join(TRACKS);
        fs::write(&p, "{ broken").unwrap();
        assert!(on_tracks(&d).is_err());
        assert!(put_on(&d, "Lap", Some("A")).is_err());
        assert!(rename(&d, "A", "B").is_err());
        assert_eq!(fs::read_to_string(&p).unwrap(), "{ broken");
        assert_eq!(names(&d), ["A"]);
    }
    #[test]
    fn a_removed_texture_goes_to_the_bin_and_nothing_else_does() {
        let (d, bin) = (data("bin"), Bin(Default::default()));
        save(&d, "A", &png(""), false).unwrap();
        assert!(remove(&d, "B", &bin).is_err());
        remove(&d, "A", &bin).unwrap();
        assert_eq!(*bin.0.borrow(), [d.join(FOLDER).join("A.png")]);
    }
}
