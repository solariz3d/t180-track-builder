// world.rs (L319 A): the NATIVE READ behind the hub's world (app/home/world/). The world shows the player's own T-180 cars, read at run time from
// their AC folder; the hub ships none. READ ONLY: nothing here writes, moves or creates anything anywhere.
//
//   world_car(path)  -> { kn5, skins: { <skin id>: [<file>, ...] } }: a car folder home_scan named (its `path`), its one car kn5 (the folder's .kn5 that
//                       is not collider.kn5: an "_active" folder names its kn5 after the base car, so the name is not the folder's) and each skin's
//                       picture files (dds, png, jpg, jpeg), every path absolute and canonical. A skin file replaces the kn5's texture of the same name.
//   world_read(path) -> the file's bytes, raw (tauri::ipc::Response): ONLY a file world_car could have named, the car kn5 or a picture directly in
//                       skins/<id>/, whose canonical path lies under <AC root>/content/cars/<one folder>/, that folder a T-180 car by the scan's
//                       own test (home.rs read_car; L320 E), up to READ_MAX_BYTES. A network path is refused before it is looked up. Anything else is
//                       refused with an Err string that says why. Off the page's thread: a car's kn5 is up to about 110 MB (D, 2026-12-09).
//
// The AC folder is home_scan's (ac.rs root_or_find); with none known, every path is refused.

use std::fs;
use std::path::{Path, PathBuf};

pub const READ_MAX_BYTES: u64 = 512 * 1024 * 1024;
const PICTURE_EXT: &[&str] = &["dds", "png", "jpg", "jpeg"];

#[derive(serde::Serialize, Debug, PartialEq)]
pub struct CarFiles { pub kn5: String, pub skins: std::collections::BTreeMap<String, Vec<String>> }

fn ext_of(p: &Path) -> String { p.extension().and_then(|e| e.to_str()).unwrap_or("").to_ascii_lowercase() }
fn is_car_kn5(p: &Path) -> bool {
    ext_of(p) == "kn5" && !p.file_name().and_then(|n| n.to_str()).map(|n| n.eq_ignore_ascii_case("collider.kn5")).unwrap_or(true)
}
fn s(p: &Path) -> String { p.to_string_lossy().into_owned() }

/// The canonical <root>/content/cars, or why not.
fn cars_dir(root: &Path) -> Result<PathBuf, String> {
    fs::canonicalize(root.join("content").join("cars")).map_err(|e| format!("refused: the AC folder has no content\\cars ({e})"))
}

/// A car folder's canonical path, refused unless it is one folder directly under <root>/content/cars.
fn car_dir(cars: &Path, path: &Path) -> Result<PathBuf, String> {
    let d = fs::canonicalize(path).map_err(|e| format!("refused: {}: {e}", path.display()))?;
    if d.parent() != Some(cars) || !d.is_dir() { return Err(format!("refused: {} is not a car folder of the AC folder", path.display())); }
    Ok(d)
}

/// world_car's answer for one car folder: its one car kn5, and each skin's picture files, sorted.
pub fn car_files(root: &Path, path: &Path) -> Result<CarFiles, String> {
    let dir = car_dir(&cars_dir(root)?, path)?;
    let mut kn5s: Vec<PathBuf> = fs::read_dir(&dir).map_err(|e| format!("{}: {e}", dir.display()))?
        .filter_map(|e| e.ok()).map(|e| e.path()).filter(|p| p.is_file() && is_car_kn5(p)).collect();
    kn5s.sort();
    if kn5s.len() != 1 { return Err(format!("{}: {} car kn5 files (one is read: the folder's .kn5 that is not collider.kn5)", dir.display(), kn5s.len())); }
    let mut skins = std::collections::BTreeMap::new();
    if let Ok(rd) = fs::read_dir(dir.join("skins")) {
        for e in rd.filter_map(|e| e.ok()) {
            let sd = e.path(); if !sd.is_dir() { continue; }
            let Some(id) = sd.file_name().and_then(|n| n.to_str()).map(|n| n.to_string()) else { continue };
            let mut files: Vec<String> = fs::read_dir(&sd).map(|rd| rd.filter_map(|e| e.ok()).map(|e| e.path())
                .filter(|p| p.is_file() && PICTURE_EXT.contains(&ext_of(p).as_str())).map(|p| s(&p)).collect()).unwrap_or_default();
            files.sort();
            skins.insert(id, files);
        }
    }
    Ok(CarFiles { kn5: s(&kn5s[0]), skins })
}

/// The file world_read may hand over, or why not: the car kn5 of a car folder, or a picture directly in one of its skins/<id>/.
pub fn readable(root: &Path, path: &Path) -> Result<PathBuf, String> {
    not_remote(path)?;
    let cars = cars_dir(root)?;
    let p = fs::canonicalize(path).map_err(|e| format!("refused: {}: {e}", path.display()))?;
    if !p.starts_with(&cars) { return Err(format!("refused: {} is not inside the AC folder's content\\cars", path.display())); }
    let md = fs::metadata(&p).map_err(|e| format!("refused: {}: {e}", path.display()))?;
    if !md.is_file() { return Err(format!("refused: {} is not a file", path.display())); }
    let depth = p.strip_prefix(&cars).map(|r| r.components().count()).unwrap_or(0);
    let parent_is = |name: &str, up: usize| p.ancestors().nth(up).and_then(|a| a.file_name()).and_then(|n| n.to_str()).map(|n| n.eq_ignore_ascii_case(name)).unwrap_or(false);
    let ok = (depth == 2 && is_car_kn5(&p)) || (depth == 4 && parent_is("skins", 2) && PICTURE_EXT.contains(&ext_of(&p).as_str()));
    if !ok { return Err(format!("refused: {} is not a car's kn5 or a skin's picture", path.display())); }
    let car = p.ancestors().find(|a| a.parent() == Some(cars.as_path()));
    let t180 = car.and_then(|c| c.file_name().and_then(|n| n.to_str()).map(|id| crate::home::read_car(c, id, crate::home::PINNED_CARS).is_some()));
    if t180 != Some(true) { return Err(format!("refused: {} is not a T-180 car's file (the scan's test, home.rs read_car)", path.display())); }
    if md.len() > READ_MAX_BYTES { return Err(format!("refused: {} is {} bytes, over the {} byte cap", path.display(), md.len(), READ_MAX_BYTES)); }
    Ok(p)
}

/// A path on a network share (\\host\share, \\?\UNC\, \\.\) is refused before any file-system call: canonicalize would reach out to that host.
/// Shared: replays.rs spot() calls it first too (L321).
pub(crate) fn not_remote(path: &Path) -> Result<(), String> {
    #[cfg(windows)]
    {
        use std::path::{Component, Prefix};
        if let Some(Component::Prefix(pr)) = path.components().next() {
            if !matches!(pr.kind(), Prefix::Disk(_) | Prefix::VerbatimDisk(_)) { return Err(format!("refused: {} is not on a local drive", path.display())); }
        }
    }
    Ok(())
}

fn ac_root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    crate::ac::root_or_find(&crate::data_dir(app)?, &crate::ac::steam_path)?.ok_or_else(|| "refused: no Assetto Corsa folder is known".to_string())
}

#[tauri::command]
pub fn world_car(app: tauri::AppHandle, path: String) -> Result<CarFiles, String> { car_files(&ac_root(&app)?, Path::new(&path)) }

#[tauri::command]
pub async fn world_read(app: tauri::AppHandle, path: String) -> Result<tauri::ipc::Response, String> {
    let root = ac_root(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        let p = readable(&root, Path::new(&path))?;
        fs::read(&p).map(tauri::ipc::Response::new).map_err(|e| format!("{}: {e}", p.display()))
    }).await.map_err(|e| format!("the read stopped: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmp(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("t180tb-world-{tag}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }
    fn put(p: &Path, bytes: &[u8]) { fs::create_dir_all(p.parent().unwrap()).unwrap(); fs::write(p, bytes).unwrap(); }
    /// A fake AC folder: one car whose kn5 is named after another folder (as an _active one is), a collider, two skins, and a file outside cars.
    fn fake(d: &Path) -> PathBuf {
        let ac = d.join("ac"); let car = ac.join("content").join("cars").join("t180_x_active");
        put(&car.join("t180_x.kn5"), b"sc6969 kn5");
        put(&car.join("collider.kn5"), b"collider");
        put(&car.join("data.acd"), b"acd");
        put(&car.join("skins").join("red").join("body.dds"), b"DDS red");
        put(&car.join("skins").join("red").join("preview.jpg"), b"jpg");
        put(&car.join("skins").join("red").join("ui_skin.json"), b"{}");
        put(&car.join("skins").join("blue").join("Body.DDS"), b"DDS blue");
        put(&ac.join("content").join("tracks").join("t").join("t.kn5"), b"track");
        put(&d.join("secret.dds"), b"outside");
        ac
    }
    fn canon(p: PathBuf) -> String { s(&fs::canonicalize(p).unwrap()) }

    #[test]
    fn a_car_lists_its_one_car_kn5_and_each_skins_pictures() {
        let d = tmp("list"); let ac = fake(&d); let car = ac.join("content").join("cars").join("t180_x_active");
        let f = car_files(&ac, &car).unwrap();
        assert_eq!(f.kn5, canon(car.join("t180_x.kn5")));
        assert_eq!(f.skins.keys().cloned().collect::<Vec<_>>(), vec!["blue".to_string(), "red".to_string()]);
        assert_eq!(f.skins["red"], vec![canon(car.join("skins").join("red").join("body.dds")), canon(car.join("skins").join("red").join("preview.jpg"))]);
        assert_eq!(f.skins["blue"].len(), 1);
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_folder_with_no_or_two_car_kn5s_and_a_folder_outside_cars_are_refused() {
        let d = tmp("count"); let ac = fake(&d); let cars = ac.join("content").join("cars");
        put(&cars.join("t180_none").join("collider.kn5"), b"c");
        assert!(car_files(&ac, &cars.join("t180_none")).unwrap_err().contains("0 car kn5 files"));
        put(&cars.join("t180_two").join("a.kn5"), b"a"); put(&cars.join("t180_two").join("b.kn5"), b"b");
        assert!(car_files(&ac, &cars.join("t180_two")).unwrap_err().contains("2 car kn5 files"));
        assert!(car_files(&ac, &ac.join("content").join("tracks").join("t")).unwrap_err().starts_with("refused:"));
        assert!(car_files(&ac, &cars.join("t180_x_active").join("skins")).unwrap_err().starts_with("refused:"));
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn only_a_cars_kn5_or_a_skins_picture_is_readable() {
        let d = tmp("read"); let ac = fake(&d); let car = ac.join("content").join("cars").join("t180_x_active");
        assert!(readable(&ac, &car.join("t180_x.kn5")).is_ok());
        assert!(readable(&ac, &car.join("skins").join("red").join("body.dds")).is_ok());
        assert!(readable(&ac, &car.join("skins").join("blue").join("Body.DDS")).is_ok());
        for bad in [car.join("collider.kn5"), car.join("data.acd"), car.join("skins").join("red").join("ui_skin.json"), car.join("skins").join("red"),
                    ac.join("content").join("tracks").join("t").join("t.kn5"), d.join("secret.dds"), car.join("nothing.kn5")] {
            let e = readable(&ac, &bad).unwrap_err();
            assert!(e.starts_with("refused:"), "{} gave {e}", bad.display());
        }
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_dotdot_path_is_judged_where_it_lands() {
        let d = tmp("dots"); let ac = fake(&d); let car = ac.join("content").join("cars").join("t180_x_active");
        let sneaky = car.join("skins").join("red").join("..").join("..").join("..").join("..").join("..").join("..").join("secret.dds");   // six up from red: skins, the car, cars, content, ac, the test folder
        assert!(readable(&ac, &sneaky).unwrap_err().contains("not inside the AC folder's content\\cars"));
        assert!(readable(&ac, &car.join("skins").join("..").join("t180_x.kn5")).is_ok());
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn reading_leaves_the_folder_as_it_was() {
        let d = tmp("ro"); let ac = fake(&d); let car = ac.join("content").join("cars").join("t180_x_active");
        let before: Vec<_> = walk(&d);
        let _ = car_files(&ac, &car); let _ = readable(&ac, &car.join("t180_x.kn5"));
        assert_eq!(walk(&d), before);
        let _ = fs::remove_dir_all(&d);
    }
    #[test]
    fn a_car_folder_that_is_not_a_t180_car_is_refused_and_one_the_scan_counts_by_its_tag_is_read() {
        let d = tmp("plain"); let ac = fake(&d); let cars = ac.join("content").join("cars");
        let plain = cars.join("ks_plain");
        put(&plain.join("plain.kn5"), b"kn5"); put(&plain.join("skins").join("a").join("body.dds"), b"DDS");
        put(&plain.join("ui").join("ui_car.json"), br#"{"name":"Plain","tags":["street"]}"#);
        for f in [plain.join("plain.kn5"), plain.join("skins").join("a").join("body.dds")] {
            let e = readable(&ac, &f).unwrap_err();
            assert!(e.starts_with("refused:") && e.contains("not a T-180 car"), "{} gave {e}", f.display());
        }
        let tagged = cars.join("ks_tagged");   // no t180 in its id: home.rs read_car counts it by its tag, so the world may read it
        put(&tagged.join("tagged.kn5"), b"kn5"); put(&tagged.join("ui").join("ui_car.json"), br#"{"name":"Tagged","tags":["T-180"]}"#);
        assert!(readable(&ac, &tagged.join("tagged.kn5")).is_ok());
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    #[cfg(windows)]
    fn a_network_share_path_is_refused_before_it_is_looked_up() {
        let d = tmp("unc"); let ac = fake(&d);
        for p in [r"\\example.invalid\share\t180_x\t180_x.kn5", r"\\?\UNC\example.invalid\share\t180_x.kn5", r"\\.\pipe\t180_x.kn5"] {
            let e = readable(&ac, Path::new(p)).unwrap_err();
            assert!(e.starts_with("refused:") && e.contains("not on a local drive"), "{p} gave {e}");
        }
        let _ = fs::remove_dir_all(&d);
    }

    fn walk(d: &Path) -> Vec<(String, Vec<u8>)> {
        let mut out = Vec::new(); let mut st = vec![d.to_path_buf()];
        while let Some(p) = st.pop() { for e in fs::read_dir(&p).unwrap().filter_map(|e| e.ok()) { let q = e.path(); if q.is_dir() { st.push(q.clone()); out.push((s(&q), vec![])); } else { out.push((s(&q), fs::read(&q).unwrap())); } } }
        out.sort(); out
    }
}
