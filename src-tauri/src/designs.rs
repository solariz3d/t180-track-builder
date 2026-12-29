//! designs.rs: the graphics kept to be used again on any car (app/home/paint/library.js), one `<id>.t180design` each in the app's `designs` folder.
//!
//! The page makes and reads the files: a first line that says the name and holds a small picture, then the design itself. This side keeps them. What is held here:
//!   · an id is small letters, digits and _ (skin.rs valid_skin), so no path can ride in it;
//!   · a save never writes over another design unless `replace` is said;
//!   · a save that stops half way leaves the old file whole (a file beside it, then a rename);
//!   · a design that is removed goes to the Recycle Bin;
//!   · the list reads first lines only, and a file that cannot be read is said beside its id and costs no other.
use std::fs;
use std::io::{BufRead, Read};
use std::path::{Path, PathBuf};

use crate::replays::{Os, RealOs};
use crate::skin::valid_skin;

const FOLDER: &str = "designs";
const EXT: &str = "t180design";
const MOST: usize = 128 * 1024 * 1024;
/// The first line with its small picture.
const HEAD_MOST: u64 = 512 * 1024;
const BEGINS: &[u8] = b"{\"t180design\":";

#[derive(serde::Serialize, Debug, PartialEq)]
pub struct Design { id: String, saved_at: u64, head: String, trouble: String }

fn folder(data: &Path) -> Result<PathBuf, String> {
    let dir = data.join(FOLDER);
    fs::create_dir_all(&dir).map_err(|e| format!("could not create {}: {e}", dir.display()))?;
    Ok(dir)
}
fn file(data: &Path, id: &str) -> Result<PathBuf, String> {
    if !valid_skin(id) { return Err(format!("{id:?} is not a design's id")); }
    Ok(folder(data)?.join(format!("{id}.{EXT}")))
}

fn head_of(p: &Path) -> Result<String, String> {
    let f = fs::File::open(p).map_err(|e| e.to_string())?;
    let mut line = Vec::new();
    std::io::BufReader::new(f).take(HEAD_MOST).read_until(b'\n', &mut line).map_err(|e| e.to_string())?;
    if !line.starts_with(BEGINS) || line.last() != Some(&b'\n') { return Err("it is not a design, or it is cut short".into()); }
    String::from_utf8(line).map_err(|_| "its name does not read".into())
}

fn list(data: &Path) -> Result<Vec<Design>, String> {
    let dir = folder(data)?;
    Ok(crate::names_with_ext(&dir, EXT)?.into_iter().filter(|id| valid_skin(id)).map(|id| {
        let p = dir.join(format!("{id}.{EXT}"));
        let (head, trouble) = match head_of(&p) { Ok(h) => (h, String::new()), Err(e) => (String::new(), e) };
        Design { saved_at: crate::saved_at(&p).unwrap_or(0), id, head, trouble }
    }).collect())
}

fn read(data: &Path, id: &str) -> Result<Vec<u8>, String> {
    let p = file(data, id)?;
    fs::read(&p).map_err(|e| format!("could not read the design {id:?}: {e}"))
}

fn save(data: &Path, id: &str, bytes: &[u8], replace: bool) -> Result<(), String> {
    let p = file(data, id)?;
    if bytes.len() > MOST { return Err(format!("{} bytes is more than a design may have", bytes.len())); }
    if !bytes.starts_with(BEGINS) || !bytes.iter().take(HEAD_MOST as usize).any(|b| *b == b'\n') { return Err("refused: this is not a design".into()); }
    if p.exists() && !replace { return Err(format!("a design with the id {id:?} already exists")); }
    let tmp = p.with_extension("tmp-write");
    let put = || -> std::io::Result<()> { let mut f = fs::File::create(&tmp)?; std::io::Write::write_all(&mut f, bytes)?; f.sync_all()?; drop(f); fs::rename(&tmp, &p) };
    put().map_err(|e| { let _ = fs::remove_file(&tmp); format!("The design was not saved: {e}") })
}

fn remove(data: &Path, id: &str, os: &dyn Os) -> Result<(), String> {
    let p = file(data, id)?;
    if !p.is_file() { return Err(format!("there is no design {id:?}")); }
    os.recycle(&p)
}

// ---- the commands (lib.rs registers them) ----

#[tauri::command]
pub async fn designs_list(app: tauri::AppHandle) -> Result<Vec<Design>, String> {
    let data = crate::data_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || list(&data)).await.map_err(|e| format!("the list stopped: {e}"))?
}
#[tauri::command]
pub async fn design_read(app: tauri::AppHandle, id: String) -> Result<tauri::ipc::Response, String> {
    let data = crate::data_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || read(&data, &id).map(tauri::ipc::Response::new)).await.map_err(|e| format!("the read stopped: {e}"))?
}
/// The body is the file; its id and whether it may replace one come as the headers T180-Id and T180-Replace.
#[tauri::command]
pub fn design_save(app: tauri::AppHandle, request: tauri::ipc::Request<'_>) -> Result<(), String> {
    let head = |k: &str| request.headers().get(k).and_then(|v| v.to_str().ok());
    let id = head("t180-id").ok_or("a design needs an id")?;
    match request.body() {
        tauri::ipc::InvokeBody::Raw(b) => save(&crate::data_dir(&app)?, id, b, head("t180-replace") == Some("1")),
        _ => Err("a design must come as bytes".into()),
    }
}
#[tauri::command]
pub fn design_remove(app: tauri::AppHandle, id: String) -> Result<(), String> { remove(&crate::data_dir(&app)?, &id, &RealOs) }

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
        let d = std::env::temp_dir().join(format!("t180-designs-{tag}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }
    fn one(tail: &str) -> Vec<u8> { format!("{{\"t180design\":1,\"name\":\"N\"}}\n{tail}").into_bytes() }

    #[test]
    fn a_saved_design_is_read_back_to_the_byte_and_listed_by_its_first_line() {
        let d = data("back");
        save(&d, "star", &one("BODY"), false).unwrap();
        assert_eq!(read(&d, "star").unwrap(), one("BODY"));
        let l = list(&d).unwrap();
        assert_eq!((l.len(), l[0].id.as_str(), l[0].head.trim(), l[0].trouble.as_str()), (1, "star", "{\"t180design\":1,\"name\":\"N\"}", ""));
    }
    #[test]
    fn a_broken_file_is_said_and_costs_no_other() {
        let d = data("broken");
        save(&d, "good", &one("x"), false).unwrap();
        for (n, b) in [("cut", b"{\"t180design\":1,\"na".as_slice()), ("empty", b"".as_slice()), ("other", b"PK\n".as_slice()), ("noise", b"{\"t180design\":\xff\xfe\n".as_slice())] { fs::write(d.join(FOLDER).join(format!("{n}.{EXT}")), b).unwrap(); }
        let l = list(&d).unwrap();
        assert_eq!(l.iter().map(|x| (x.id.as_str(), x.trouble.is_empty())).collect::<Vec<_>>(), [("cut", false), ("empty", false), ("good", true), ("noise", false), ("other", false)]);
    }
    #[test]
    fn a_save_goes_over_another_only_when_told_and_a_refused_one_changes_nothing() {
        let d = data("over");
        save(&d, "a", &one("1"), false).unwrap();
        assert!(save(&d, "a", &one("2"), false).unwrap_err().contains("already exists"));
        assert!(save(&d, "a", b"not one\n", true).is_err());
        assert_eq!(read(&d, "a").unwrap(), one("1"));
        save(&d, "a", &one("2"), true).unwrap();
        assert_eq!(read(&d, "a").unwrap(), one("2"));
        assert_eq!(fs::read_dir(d.join(FOLDER)).unwrap().count(), 1, "nothing half written is left");
    }
    #[test]
    fn an_id_with_a_path_in_it_is_refused_everywhere() {
        let (d, bin) = (data("bad"), Bin(Default::default()));
        fs::write(d.join("up.t180design"), one("x")).unwrap();
        for n in ["", "..", "../up", "a/b", "a\\b", "c:a", "a.b", "A", "con"] { assert!(save(&d, n, &one(""), true).is_err(), "{n:?}"); assert!(read(&d, n).is_err(), "{n:?}"); assert!(remove(&d, n, &bin).is_err(), "{n:?}"); }
        assert!(bin.0.borrow().is_empty());
    }
    #[test]
    fn a_removed_design_goes_to_the_bin_and_nothing_else_does() {
        let (d, bin) = (data("bin"), Bin(Default::default()));
        save(&d, "a", &one(""), false).unwrap();
        assert!(remove(&d, "b", &bin).is_err());
        remove(&d, "a", &bin).unwrap();
        assert_eq!(*bin.0.borrow(), [d.join(FOLDER).join("a.t180design")]);
    }
}
