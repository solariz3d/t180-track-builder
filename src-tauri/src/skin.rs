// skin.rs: A SAVED SKIN PUT INTO THE CAR'S FOLDER, whole or not at all. What it is made of is the page's (src/paint/skin/); this side sees to it that
// nothing of the player's is written over and that no half skin ever lies where the game or the hub would list it.
//
//   skin_look(car, from)       -> { taken, ini, kn5, files }: kn5: the car's own model's file name; the names a new skin may not have; the ext_config.ini of the skin `from` it is made from, and that skin's
//                                 other files, which come along unless the new one brings its own of that name. Reads; and clears what a stopped save left (HALF)
//   skin_save  (a files body: dir = the car folder, folder = the new skin's name, from; files "skin/<name>" and one "kept/layers")
//   skin_kept(car)             -> [{ folder, there }]: whose layers the app keeps, and whether that skin still stands in the car's folder
//   skin_layers(car, folder)   -> those bytes
//   skin_delete(car, folder)   -> what is left to say, or ''. Only a skin whose layers the app keeps, so one made here; its folder and its layers go to the Recycle Bin
//
// HOW IT GOES IN. Everything is written into <AC>/content/t180_half_saved/ first: the same drive as the cars, so that it can be moved in one step, and a place
// neither the game nor the hub looks into. Then the layers go to <app data>/paint/<car>/<folder>.layers, and last the whole folder is moved into the car's
// `skins`. A stop at any point leaves the car's folder as it was; the next look or save clears what lay half written. Layers whose skin did not get in, or was
// deleted since, stay the player's: their name counts as taken.
use std::collections::HashSet;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use crate::replays::{plain, Os, RealOs};
use crate::world::{ac_root, car_dir, car_kn5, cars_dir, not_remote, STICKERS};

const HALF: &str = "t180_half_saved";
const LAYERS_EXT: &str = "layers";
/// What is the new skin's own whatever it is made from: never brought along.
const OWN: &[&str] = &["ui_skin.json", "preview.jpg", "livery.png"];
/// (A model only of the one name world.rs STICKERS: the graphics that lie on the car. An empty one says that this skin has none, whatever it is made from.)
const KINDS: &[&str] = &["dds", "png", "jpg", "json", "ini"];
/// One save at a time: two would clear each other's half.
static ONE: Mutex<()> = Mutex::new(());
/// The folders of the skins deleted since the start, in small letters. The hub's world still holds their pictures under that name, so no new skin takes it before the next start.
static GONE: Mutex<Vec<PathBuf>> = Mutex::new(Vec::new());
fn gone() -> std::sync::MutexGuard<'static, Vec<PathBuf>> { GONE.lock().unwrap_or_else(|e| e.into_inner()) }

/// How a file gets its bytes: the disk, or a test's disk that fails.
type Write<'a> = &'a mut dyn FnMut(&Path, &[u8]) -> io::Result<()>;

fn to_disk(p: &Path, bytes: &[u8]) -> io::Result<()> {
    let mut f = fs::OpenOptions::new().write(true).create_new(true).open(p)?;
    io::Write::write_all(&mut f, bytes)?;
    f.sync_all()   // on the disk before the folder is moved, or a power cut could leave a skin of empty files
}

fn why(what: &str, e: &io::Error) -> String {
    match e.kind() {
        io::ErrorKind::StorageFull => format!("The skin was not saved: the disk is full ({what})"),
        io::ErrorKind::PermissionDenied => format!("The skin was not saved: Windows does not let this program write there ({what})"),
        _ => format!("The skin was not saved: {what}: {e}"),
    }
}

/// A name Windows keeps for a device, with or without an ending.
fn device(name: &str) -> bool {
    let stem = name.split('.').next().unwrap_or("").trim_end().to_ascii_lowercase();
    matches!(stem.as_str(), "con" | "prn" | "aux" | "nul") || (stem.len() == 4 && (stem.starts_with("com") || stem.starts_with("lpt")) && stem.as_bytes()[3].is_ascii_digit())
}
/// A skin folder's name as src/paint/skin/index.js folderFor makes it.
pub fn valid_skin(name: &str) -> bool {
    !name.is_empty() && name.len() <= 64 && name.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'_') && !device(name)
}
/// One plain file name, of a kind a skin holds: nothing that is a path, a stream, a device, or that Windows would shorten to another name.
pub fn valid_file(name: &str) -> bool {
    let ext = Path::new(name).extension().and_then(|e| e.to_str()).unwrap_or("").to_ascii_lowercase();
    name.len() <= 120 && !name.starts_with('.') && !name.starts_with(' ') && !name.chars().any(|c| c.is_control() || "/\\:*?\"<>|".contains(c)) && (name == STICKERS || KINDS.contains(&ext.as_str())) && !device(name)
}

struct Car { dir: PathBuf, skins: PathBuf, half: PathBuf, kept: PathBuf }

/// The car's own places, refused unless it is a T-180 car's folder of the AC folder and its `skins` really lies in it (no link to somewhere else).
fn car_of(root: &Path, data: &Path, car: &Path) -> Result<Car, String> {
    not_remote(car)?;
    let cars = cars_dir(root)?;
    let dir = car_dir(&cars, car)?;
    let id = dir.file_name().and_then(|n| n.to_str()).ok_or("refused: the car folder's name does not read")?.to_string();
    if crate::home::read_car(&dir, &id, crate::home::PINNED_CARS).is_none() { return Err(format!("refused: {id} is not a T-180 car, nor a proto")); }
    let skins = dir.join("skins");
    match fs::canonicalize(&skins) {
        Ok(real) if real == skins && real.is_dir() => {}
        Ok(_) => return Err(format!("refused: the skins folder of {id} is a link to another place")),
        Err(e) => return Err(format!("refused: {}: {e}", skins.display())),
    }
    let content = cars.parent().ok_or("refused: the cars folder has no folder above it")?;
    Ok(Car { dir, skins, half: content.join(HALF), kept: data.join("paint").join(id) })
}

/// The folder of a skin that is there, by its plain name.
fn skin_dir(car: &Car, name: &str) -> Result<PathBuf, String> {
    let mut parts = Path::new(name).components();
    if !matches!((parts.next(), parts.next()), (Some(std::path::Component::Normal(_)), None)) { return Err(format!("refused: {name:?} is a path, not a skin's name")); }
    let d = fs::canonicalize(car.skins.join(name)).map_err(|e| format!("refused: the skin {name:?}: {e}"))?;
    if d.parent() != Some(&car.skins) || !d.is_dir() { return Err(format!("refused: {name:?} is not a skin of this car")); }
    Ok(d)
}

/// The plain files of a skin that a skin made from it takes along.
fn comes_along(dir: &Path) -> Result<Vec<(String, PathBuf, u64)>, String> {
    let mut out = Vec::new();
    for e in fs::read_dir(dir).map_err(|e| format!("{}: {e}", dir.display()))? {
        let p = e.map_err(|e| format!("{}: {e}", dir.display()))?.path();
        let md = fs::symlink_metadata(&p).map_err(|e| format!("{}: {e}", p.display()))?;
        let Some(name) = p.file_name().and_then(|n| n.to_str()).map(str::to_string) else { continue };
        if md.is_file() && valid_file(&name) && !OWN.contains(&name.to_ascii_lowercase().as_str()) { out.push((name, p, md.len())); }
    }
    out.sort();
    Ok(out)
}

/// What a stopped save left behind. Only this program's own folder, and only when it is really there and no link.
fn clear(half: &Path) {
    if fs::canonicalize(half).map(|real| real == half).unwrap_or(false) { let _ = fs::remove_dir_all(half); }
}

fn kept_names(car: &Car) -> Vec<String> {
    let Ok(rd) = fs::read_dir(&car.kept) else { return Vec::new() };
    let mut v: Vec<String> = rd.filter_map(|e| e.ok()).map(|e| e.path()).filter(|p| p.extension().and_then(|x| x.to_str()) == Some(LAYERS_EXT))
        .filter_map(|p| p.file_stem().and_then(|n| n.to_str()).map(str::to_string)).filter(|n| valid_skin(n)).collect();
    v.sort();
    v
}

#[derive(serde::Serialize, Debug)]
pub struct Along { pub name: String, pub bytes: u64 }
#[derive(serde::Serialize, Debug)]
pub struct Look { pub taken: Vec<String>, pub ini: String, pub kn5: String, pub files: Vec<Along> }

pub fn look(root: &Path, data: &Path, car: &Path, from: &str) -> Result<Look, String> {
    let _one = ONE.lock().unwrap_or_else(|e| e.into_inner());
    let car = car_of(root, data, car)?;
    clear(&car.half);
    let mut taken: Vec<String> = fs::read_dir(&car.skins).map_err(|e| format!("{}: {e}", car.skins.display()))?.filter_map(|e| e.ok()).map(|e| e.file_name().to_string_lossy().into_owned()).collect();
    taken.extend(kept_names(&car));
    taken.extend(gone().iter().filter(|p| p.parent() == Some(&car.skins)).filter_map(|p| p.file_name().and_then(|n| n.to_str()).map(str::to_string)));
    taken.sort(); taken.dedup();
    let along = if from.is_empty() { Vec::new() } else { comes_along(&skin_dir(&car, from)?)? };
    let ini = match along.iter().find(|f| f.0.eq_ignore_ascii_case("ext_config.ini")) {
        Some(f) => String::from_utf8_lossy(&fs::read(&f.1).map_err(|e| format!("{}: {e}", f.1.display()))?).into_owned(),
        None => String::new(),
    };
    let kn5 = car_kn5(&car.dir).ok().and_then(|p| p.file_name().and_then(|n| n.to_str()).map(str::to_string)).unwrap_or_default();
    Ok(Look { taken, ini, kn5, files: along.into_iter().map(|(name, _, bytes)| Along { name, bytes }).collect() })
}

/// Another program (a virus scanner, a thumbnail maker) may hold a file just written for a moment: a refused move is tried again for a second.
fn move_in(from: &Path, to: &Path) -> io::Result<()> {
    let mut tries = 0;
    loop {
        match fs::rename(from, to) {
            Err(e) if tries < 10 && (e.kind() == io::ErrorKind::PermissionDenied || e.raw_os_error() == Some(32)) => { tries += 1; std::thread::sleep(std::time::Duration::from_millis(100)); }
            r => return r,
        }
    }
}

pub fn save(root: &Path, data: &Path, car: &Path, folder: &str, from: &str, files: &[(String, Vec<u8>)], write: Write) -> Result<(), String> {
    let _one = ONE.lock().unwrap_or_else(|e| e.into_inner());
    if !valid_skin(folder) { return Err(format!("{folder:?} is not a name for a skin's folder: small letters, digits and _")); }
    let car = car_of(root, data, car)?;
    let target = car.skins.join(folder);
    let kept = car.kept.join(format!("{folder}.{LAYERS_EXT}"));
    let free = || if fs::symlink_metadata(&target).is_ok() || fs::symlink_metadata(&kept).is_ok() { Err(format!("The skin was not saved: there is a skin {folder} already, and none is written over")) } else { Ok(()) };
    free()?;

    // all of it looked at before the first byte is written
    let (mut mine, mut layers, mut names) = (Vec::new(), None, HashSet::new());
    for (path, bytes) in files {
        match path.split_once('/') {
            Some(("kept", "layers")) if layers.is_none() && !bytes.is_empty() => layers = Some(bytes),
            Some(("skin", name)) if valid_file(name) => { if !names.insert(name.to_lowercase()) { return Err(format!("{name:?} comes twice")); } mine.push((name, bytes)); }
            _ => return Err(format!("{path:?} is not a file of a skin")),
        }
    }
    let layers = layers.ok_or("the layers of the skin did not come along")?;
    for own in OWN { if !names.contains(*own) { return Err(format!("the skin has no {own}")); } }
    let along = if from.is_empty() { Vec::new() } else { comes_along(&skin_dir(&car, from)?)? };

    clear(&car.half);
    let half = car.half.join(folder);
    let kept_half = kept.with_extension("half");
    let done = (|| {
        fs::create_dir_all(&half).map_err(|e| why(&half.display().to_string(), &e))?;
        for (name, bytes) in mine.iter().filter(|f| !(f.0 == STICKERS && f.1.is_empty())) { write(&half.join(name), bytes).map_err(|e| why(name, &e))?; }
        for (name, p, _) in along.iter().filter(|f| !names.contains(&f.0.to_lowercase())) {
            let bytes = fs::read(p).map_err(|e| format!("The skin was not saved: {name} of the skin {from} does not read: {e}"))?;
            write(&half.join(name), &bytes).map_err(|e| why(name, &e))?;
        }
        fs::create_dir_all(&car.kept).map_err(|e| why("its layers", &e))?;
        let _ = fs::remove_file(&kept_half);   // of a save that was stopped
        write(&kept_half, layers).map_err(|e| why("its layers", &e))?;
        free()?;   // while it was written another program may have made one
        move_in(&kept_half, &kept).map_err(|e| why("its layers", &e))?;
        move_in(&half, &target).map_err(|e| { let _ = fs::remove_file(&kept); why(&target.display().to_string(), &e) })
    })();
    if done.is_err() { let _ = fs::remove_file(&kept_half); }
    clear(&car.half);
    done
}

#[derive(serde::Serialize, Debug, PartialEq)]
pub struct Kept { pub folder: String, pub there: bool }

pub fn kept(root: &Path, data: &Path, car: &Path) -> Result<Vec<Kept>, String> {
    let car = car_of(root, data, car)?;
    Ok(kept_names(&car).into_iter().map(|folder| Kept { there: car.skins.join(&folder).is_dir(), folder }).collect())
}

pub fn layers(root: &Path, data: &Path, car: &Path, folder: &str) -> Result<Vec<u8>, String> {
    if !valid_skin(folder) { return Err(format!("{folder:?} is not a name for a skin's folder")); }
    let p = car_of(root, data, car)?.kept.join(format!("{folder}.{LAYERS_EXT}"));
    fs::read(&p).map_err(|e| format!("the layers of {folder} do not read: {e}"))
}

/// A skin made here into the Recycle Bin, then its layers. A skin that came with the car, or from anybody else, has no layers here and is refused.
/// Ok holds what the player has to know, or nothing.
pub fn delete(root: &Path, data: &Path, car: &Path, folder: &str, os: &dyn Os) -> Result<String, String> {
    let _one = ONE.lock().unwrap_or_else(|e| e.into_inner());
    if !valid_skin(folder) { return Err(format!("{folder:?} is not a name for a skin's folder")); }
    let car = car_of(root, data, car)?;
    let layers = car.kept.join(format!("{folder}.{LAYERS_EXT}"));
    if !layers.is_file() { return Err(format!("refused: the skin {folder} was not made in Paint")); }
    let dir = skin_dir(&car, folder)?;
    if dir.file_name().and_then(|n| n.to_str()) != Some(folder) { return Err(format!("refused: {folder:?} is not that skin's own name")); }
    os.recycle(&plain(&dir))?;
    if fs::symlink_metadata(&dir).is_ok() { return Err(format!("{} is still there: it was not moved to the Recycle Bin", plain(&dir).display())); }
    gone().push(dir);
    Ok(match os.recycle(&plain(&layers)) { Ok(()) => String::new(), Err(e) => format!("The skin is in the Recycle Bin. What Paint kept of it stayed behind: {e}") })
}

/// Off the page's thread: a skin is tens of megabytes.
async fn aside<T: Send + 'static>(app: tauri::AppHandle, work: impl FnOnce(PathBuf, PathBuf) -> Result<T, String> + Send + 'static) -> Result<T, String> {
    let (root, data) = (ac_root(&app)?, crate::data_dir(&app)?);
    tauri::async_runtime::spawn_blocking(move || work(root, data)).await.map_err(|e| format!("it stopped: {e}"))?
}

#[tauri::command]
pub async fn skin_look(app: tauri::AppHandle, car: String, from: String) -> Result<Look, String> { aside(app, move |root, data| look(&root, &data, Path::new(&car), &from)).await }
#[tauri::command]
pub async fn skin_save(app: tauri::AppHandle, staged: tauri::State<'_, crate::Staged>, request: tauri::ipc::Request<'_>) -> Result<(), String> {
    let (head, files) = crate::files_of(&request, &staged)?;
    let (car, folder, from) = (crate::dir_of(&head)?.to_string(), head.folder.clone(), head.from.clone());
    aside(app, move |root, data| save(&root, &data, Path::new(&car), &folder, &from, &files, &mut to_disk)).await
}
#[tauri::command]
pub async fn skin_kept(app: tauri::AppHandle, car: String) -> Result<Vec<Kept>, String> { aside(app, move |root, data| kept(&root, &data, Path::new(&car))).await }
#[tauri::command]
pub async fn skin_layers(app: tauri::AppHandle, car: String, folder: String) -> Result<tauri::ipc::Response, String> { aside(app, move |root, data| layers(&root, &data, Path::new(&car), &folder)).await.map(tauri::ipc::Response::new) }
#[tauri::command]
pub async fn skin_delete(app: tauri::AppHandle, car: String, folder: String) -> Result<String, String> { aside(app, move |root, data| delete(&root, &data, Path::new(&car), &folder, &RealOs)).await }

#[cfg(test)]
mod tests {
    use super::*;

    /// A made AC folder with one car that has one skin, and a made app data folder. No test here knows where the player's own game is.
    struct Stand { d: PathBuf, ac: PathBuf, data: PathBuf, car: PathBuf }
    impl Drop for Stand { fn drop(&mut self) { let _ = fs::remove_dir_all(&self.d); } }
    fn at(d: PathBuf) -> Stand { Stand { ac: d.join("ac"), data: d.join("data"), car: d.join("ac").join("content").join("cars").join("t180_x"), d } }
    fn stand(tag: &str) -> Stand {
        let d = std::env::temp_dir().join(format!("t180-skin-{tag}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        let s = at(d);
        for (f, b) in [("body.dds", "old body"), ("Gloves.dds", "gloves"), ("ext_config.ini", "[X]\r\nA = 1"), ("ui_skin.json", "{}"), ("preview.jpg", "old"), ("livery.png", "old"), ("notes.txt", "no picture")] { put(&s.car.join("skins").join("plain").join(f), b); }
        fs::create_dir_all(&s.data).unwrap();
        s
    }
    fn put(p: &Path, text: &str) { fs::create_dir_all(p.parent().unwrap()).unwrap(); fs::write(p, text).unwrap(); }
    fn new_skin() -> Vec<(String, Vec<u8>)> { [("skin/body.dds", "new body"), ("skin/ui_skin.json", "{1}"), ("skin/preview.jpg", "new"), ("skin/livery.png", "new"), ("kept/layers", "LAYERS")].iter().map(|(p, b)| (p.to_string(), b.as_bytes().to_vec())).collect() }
    /// Every file and folder under `d` with what it holds: two equal lists, and nothing was touched.
    fn all(d: &Path) -> Vec<(String, Vec<u8>)> {
        let mut out = Vec::new();
        let mut open = vec![d.to_path_buf()];
        while let Some(x) = open.pop() {
            for e in fs::read_dir(&x).unwrap() { let p = e.unwrap().path(); let name = p.strip_prefix(d).unwrap().to_string_lossy().into_owned(); if p.is_dir() { out.push((name + "/", vec![])); open.push(p); } else { out.push((name, fs::read(&p).unwrap())); } }
        }
        out.sort(); out
    }
    fn go(s: &Stand, folder: &str, from: &str, files: &[(String, Vec<u8>)], write: Write) -> Result<(), String> { save(&s.ac, &s.data, &s.car, folder, from, files, write) }

    #[test]
    fn a_saved_skin_is_a_new_folder_with_all_it_needs_and_its_layers_open_again() {
        let s = stand("new"); let before = all(&s.car);
        go(&s, "red", "plain", &new_skin(), &mut to_disk).unwrap();
        let red = s.car.join("skins").join("red");
        assert_eq!(all(&red).iter().map(|(n, b)| (n.as_str(), std::str::from_utf8(b).unwrap())).collect::<Vec<_>>(),
            [("Gloves.dds", "gloves"), ("body.dds", "new body"), ("ext_config.ini", "[X]\r\nA = 1"), ("livery.png", "new"), ("preview.jpg", "new"), ("ui_skin.json", "{1}")]);
        assert_eq!(layers(&s.ac, &s.data, &s.car, "red").unwrap(), b"LAYERS");
        assert_eq!(kept(&s.ac, &s.data, &s.car).unwrap(), [Kept { folder: "red".into(), there: true }]);
        fs::remove_dir_all(&red).unwrap(); assert_eq!(all(&s.car), before, "the skin that was there is as it was");
        assert!(!s.ac.join("content").join(HALF).exists());
        assert_eq!(kept(&s.ac, &s.data, &s.car).unwrap(), [Kept { folder: "red".into(), there: false }]);
        assert!(go(&s, "red", "", &new_skin(), &mut to_disk).unwrap_err().contains("already"), "layers whose skin was deleted are his too");
    }

    /// A Recycle Bin of the test's own: what goes in is moved beside, or stays where it is and is refused.
    struct Bin { to: PathBuf, refuses: Option<&'static str> }
    impl Os for Bin {
        fn recycle(&self, f: &Path) -> Result<(), String> { if self.refuses.is_some_and(|r| f.to_string_lossy().ends_with(r)) { return Err("held".into()); } fs::create_dir_all(&self.to).unwrap(); fs::rename(f, self.to.join(f.file_name().unwrap())).map_err(|e| e.to_string()) }
        fn reveal(&self, _: &Path) -> Result<(), String> { unreachable!() }
        fn play(&self, _: &Path, _: &Path) -> Result<(), String> { unreachable!() }
    }

    #[test]
    fn a_skin_made_here_goes_to_the_bin_with_its_layers_and_any_other_is_refused() {
        let s = stand("delete"); let bin = Bin { to: s.d.join("bin"), refuses: None }; let before = all(&s.car);
        go(&s, "red", "plain", &new_skin(), &mut to_disk).unwrap(); go(&s, "blue", "plain", &new_skin(), &mut to_disk).unwrap();
        for n in ["plain", "nowhere", "", "..", "../plain", "a/b", "RED", "con"] { assert!(delete(&s.ac, &s.data, &s.car, n, &bin).is_err(), "{n:?}"); }
        assert!(!bin.to.exists(), "a refused one moves nothing");
        for n in ["red", "blue"] { assert_eq!(delete(&s.ac, &s.data, &s.car, n, &bin).unwrap(), ""); }
        assert_eq!(all(&s.car), before, "the car's own skin is as it was");
        assert!(kept(&s.ac, &s.data, &s.car).unwrap().is_empty());
        assert_eq!((fs::read(bin.to.join("red").join("body.dds")).unwrap(), fs::read(bin.to.join("red.layers")).unwrap()), (b"new body".to_vec(), b"LAYERS".to_vec()));
        assert!(look(&s.ac, &s.data, &s.car, "").unwrap().taken.contains(&"red".to_string()), "its name waits for the next start");
    }

    #[test]
    fn a_skin_the_bin_does_not_take_stays_whole_and_layers_left_behind_are_said() {
        let s = stand("held"); go(&s, "red", "", &new_skin(), &mut to_disk).unwrap(); let before = all(&s.d);
        assert_eq!(delete(&s.ac, &s.data, &s.car, "red", &Bin { to: s.d.join("bin"), refuses: Some("red") }).unwrap_err(), "held");
        assert_eq!(all(&s.d), before);
        assert!(delete(&s.ac, &s.data, &s.car, "red", &Bin { to: s.d.join("bin"), refuses: Some(".layers") }).unwrap().contains("stayed behind"));
        assert!(!s.car.join("skins").join("red").exists());
    }

    #[test]
    fn the_one_model_of_graphics_goes_in_comes_along_and_is_left_behind_when_the_new_skin_has_none() {
        let s = stand("graphics"); let model = |b: &str| { let mut f = new_skin(); f.push((format!("skin/{STICKERS}"), b.as_bytes().to_vec())); f }; let has = |n: &str| fs::read(s.car.join("skins").join(n).join(STICKERS)).ok();
        go(&s, "one", "", &model("model"), &mut to_disk).unwrap(); assert_eq!(has("one").unwrap(), b"model");
        go(&s, "same", "one", &new_skin(), &mut to_disk).unwrap(); assert_eq!(has("same").unwrap(), b"model");
        go(&s, "other", "one", &model("new"), &mut to_disk).unwrap(); assert_eq!(has("other").unwrap(), b"new");
        go(&s, "none", "one", &model(""), &mut to_disk).unwrap(); assert_eq!(has("none"), None);
        for p in ["skin/other.kn5", "skin/T180_stickers.kn5", "skin/t180_stickers.kn5.kn5", "skin/a/t180_stickers.kn5", "skin/collider.kn5"] { let mut f = new_skin(); f.push((p.to_string(), b"x".to_vec())); assert!(go(&s, "red", "", &f, &mut to_disk).is_err(), "{p}"); }
        put(&s.car.join("skins").join("plain").join("theirs.kn5"), "x"); go(&s, "red", "plain", &new_skin(), &mut to_disk).unwrap(); assert!(!s.car.join("skins").join("red").join("theirs.kn5").exists(), "another model does not come along");
    }

    #[test]
    fn a_name_that_is_taken_is_refused_and_what_is_there_is_not_touched() {
        let s = stand("taken"); fs::create_dir_all(s.car.join("skins").join("empty")).unwrap(); put(&s.car.join("skins").join("afile"), "x"); fs::rename(s.car.join("skins").join("plain"), s.car.join("skins").join("Plain")).unwrap();
        let before = all(&s.d);
        for name in ["plain", "empty", "afile"] { assert!(go(&s, name, "", &new_skin(), &mut to_disk).unwrap_err().contains("already"), "{name}"); }
        assert_eq!(all(&s.d), before);
        // made by another program while this one was writing
        let theirs = s.car.join("skins").join("late");
        let e = go(&s, "late", "", &new_skin(), &mut |p, b| { put(&theirs.join("body.dds"), "theirs"); to_disk(p, b) }).unwrap_err();
        assert!(e.contains("already"), "{e}"); assert_eq!(all(&theirs), [("body.dds".to_string(), b"theirs".to_vec())]); assert!(kept(&s.ac, &s.data, &s.car).unwrap().is_empty());
    }

    #[test]
    fn a_full_disk_leaves_nothing_whichever_file_it_stops_at() {
        let s = stand("full"); let before = all(&s.ac);
        for stop in 0..7 {
            let mut n = 0;
            let e = go(&s, "red", "plain", &new_skin(), &mut |p, b| { n += 1; if n > stop { to_disk(p, &b[..1])?; return Err(io::Error::from(io::ErrorKind::StorageFull)); } to_disk(p, b) }).unwrap_err();
            assert!(e.contains("the disk is full"), "{e}"); assert_eq!(all(&s.ac), before, "stopped at file {stop}"); assert!(all(&s.data).iter().all(|f| f.0.ends_with('/')), "{stop}");
        }
        go(&s, "red", "plain", &new_skin(), &mut to_disk).unwrap();
    }

    #[cfg(windows)]
    #[test]
    fn with_no_right_to_write_it_says_so_and_leaves_nothing() {
        let s = stand("right"); let skins = s.car.join("skins"); let before = all(&s.ac);
        let who = std::env::var("USERNAME").unwrap();
        let rule = |words: &[&str]| assert!(std::process::Command::new("icacls").arg(&skins).args(words).output().unwrap().status.success());
        rule(&["/deny", &format!("{who}:(AD,WD)")]);
        let r = go(&s, "red", "", &new_skin(), &mut to_disk);
        rule(&["/remove:d", &who]);
        assert!(r.unwrap_err().contains("does not let this program write")); assert_eq!(all(&s.ac), before); assert!(kept(&s.ac, &s.data, &s.car).unwrap().is_empty());
    }

    /// The program itself ends in the middle of a file: this very test, run again as a process of its own.
    #[test]
    fn stopped_half_way_the_car_is_as_it_was_and_the_next_look_clears_the_rest() {
        if let Ok(d) = std::env::var("T180_TEST_SKIN_STOP") {
            let s = std::mem::ManuallyDrop::new(at(PathBuf::from(d))); let mut n = 0;
            let _ = go(&s, "red", "plain", &new_skin(), &mut |p, b| { n += 1; if n == 3 { to_disk(p, &b[..1]).unwrap(); std::process::exit(9); } to_disk(p, b) });
            return;
        }
        let s = stand("stop"); let before = all(&s.ac);
        let out = std::process::Command::new(std::env::current_exe().unwrap()).args(["--exact", "skin::tests::stopped_half_way_the_car_is_as_it_was_and_the_next_look_clears_the_rest"]).env("T180_TEST_SKIN_STOP", &s.d).output().unwrap();
        assert_eq!(out.status.code(), Some(9));
        assert!(s.ac.join("content").join(HALF).join("red").join("body.dds").exists(), "it was in the middle");
        assert_eq!(all(&s.ac.join("content").join("cars")), before.iter().filter(|f| f.0.contains("t180_x")).map(|(n, b)| (n.replacen("content\\cars\\", "", 1), b.clone())).collect::<Vec<_>>());
        let seen = look(&s.ac, &s.data, &s.car, "").unwrap(); assert_eq!(seen.taken, ["plain"]); assert_eq!(all(&s.ac), before);
        go(&s, "red", "plain", &new_skin(), &mut to_disk).unwrap();
    }

    #[test]
    fn a_path_that_tries_to_leave_is_refused_before_anything_is_written() {
        let s = stand("leave"); put(&s.ac.join("content").join("cars").join("kunos").join("skins").join("a").join("b.dds"), "x"); put(&s.d.join("t180_out").join("skins").join("a").join("b.dds"), "x"); let before = all(&s.d);
        let with = |p: &str| { let mut f = new_skin(); f.push((p.to_string(), b"x".to_vec())); f };
        for p in ["skin/../up.dds", "skin/..\\up.dds", "skin/sub/a.dds", "skin/C:up.dds", "skin/body.dds:s.dds", "skin/a.exe", "skin/a.dds.", "skin/a.dds ", "skin/nul.dds", "skin/", "kept/other", "/a.dds", "a.dds", "skin/BODY.dds", "kept/layers"] { assert!(go(&s, "red", "", &with(p), &mut to_disk).is_err(), "{p}"); }
        for f in ["..", "../up", "a/b", "a\\b", "", "Red", "con", "com1", "a.b", "a b", "c:x"] { assert!(go(&s, f, "", &new_skin(), &mut to_disk).is_err(), "{f}"); }
        for f in ["..", "../../t180_x/skins/plain", "no_such", "."] { assert!(go(&s, "red", f, &new_skin(), &mut to_disk).is_err(), "{f}"); assert!(look(&s.ac, &s.data, &s.car, f).is_err(), "{f}"); }
        for c in [s.d.join("t180_out"), s.ac.join("content").join("cars").join("kunos"), s.ac.join("content").join("cars"), s.car.join("skins"), PathBuf::from("\\\\host\\share\\t180_x")] { assert!(save(&s.ac, &s.data, &c, "red", "", &new_skin(), &mut to_disk).is_err(), "{}", c.display()); }
        for (i, own) in [(1, "ui_skin.json"), (4, "layers")] { let mut f = new_skin(); f.remove(i); assert!(go(&s, "red", "", &f, &mut to_disk).unwrap_err().contains(own)); }
        assert_eq!(all(&s.d), before);
    }

    #[cfg(windows)]
    #[test]
    fn a_skins_folder_that_is_a_link_to_elsewhere_is_refused() {
        let s = stand("link"); let far = s.d.join("far"); fs::rename(s.car.join("skins"), &far).unwrap();
        assert!(std::process::Command::new("cmd").args(["/c", "mklink", "/J"]).arg(s.car.join("skins")).arg(&far).output().unwrap().status.success());
        let before = all(&far); assert!(go(&s, "red", "", &new_skin(), &mut to_disk).unwrap_err().contains("a link")); assert_eq!(all(&far), before);
        fs::remove_dir(s.car.join("skins")).unwrap();   // the link alone, before the stand is cleared
    }

    #[test]
    fn a_look_says_what_is_taken_and_what_comes_along() {
        let s = stand("look"); put(&s.data.join("paint").join("t180_x").join("gone.layers"), "x");
        let l = look(&s.ac, &s.data, &s.car, "plain").unwrap();
        assert_eq!(l.kn5, "", "a car folder without a model"); put(&s.car.join("body.kn5"), "k"); put(&s.car.join("collider.kn5"), "k"); assert_eq!(look(&s.ac, &s.data, &s.car, "").unwrap().kn5, "body.kn5");
        assert_eq!(l.taken, ["gone", "plain"]); assert_eq!(l.ini, "[X]\r\nA = 1"); assert_eq!(l.files.iter().map(|f| (f.name.as_str(), f.bytes)).collect::<Vec<_>>(), [("Gloves.dds", 6), ("body.dds", 8), ("ext_config.ini", 10)]);
    }
}
