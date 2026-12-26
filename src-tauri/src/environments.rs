//! ENVIRONMENTS A PLAYER BROUGHT IN (app/core/environments.js). Each is a folder of its own in the app data folder: environments\<its word>\environment.json, which the page writes and reads
//! (its name, its picture and the list of its pieces), and one .glb for each piece, named by its sha-256. A file is copied in when it is picked and never read from where it lay again.
//! The page looks into the copy before it is kept (app/core/environmentfile.js); until then it is `incoming.glb`, and it goes if the page does not want it.
//! Every name that comes from the page is held to its shape here, so none can lead out of the folder.
use std::fs;
use std::path::{Path, PathBuf};

const FOLDER: &str = "environments";
const ABOUT: &str = "environment.json";
const INCOMING: &str = "incoming.glb";
pub const MOST_BYTES: u64 = 512 * 1024 * 1024; // environmentfile.js MOST_BYTES
const MOST_ABOUT: usize = 8 * 1024 * 1024;

fn hex(s: &str, n: usize) -> bool { s.len() == n && s.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b)) }
fn is_word(w: &str) -> bool { w.strip_prefix("own-").is_some_and(|r| hex(r, 28)) }
fn is_file(f: &str) -> bool { f.strip_suffix(".glb").is_some_and(|r| hex(r, 64)) }
fn folder(data: &Path, world: &str) -> Result<PathBuf, String> { if is_word(world) { Ok(data.join(FOLDER).join(world)) } else { Err(format!("refused: {world:?} is no environment")) } }

/// What the page wrote, as far as this side leans on it: a name, and pieces whose files are named as they should be.
fn checked(about: &str) -> Result<serde_json::Value, String> {
    if about.len() > MOST_ABOUT { return Err("refused: the environment's own words are too long".into()); }
    let v: serde_json::Value = serde_json::from_str(about).map_err(|e| format!("the environment's words are not readable: {e}"))?;
    let name = v["name"].as_str().unwrap_or("");
    if name.is_empty() || name.chars().count() > 60 || name.chars().any(char::is_control) { return Err("a name is 1 to 60 letters".into()); }
    let pieces = v["pieces"].as_array().filter(|p| !p.is_empty() || v["plain"].is_number()).ok_or("refused: an environment has at least one piece, or a plain ground")?;
    if !pieces.iter().all(|p| p["file"].as_str().is_some_and(is_file)) { return Err("refused: a piece's file is not named as it should be".into()); }
    Ok(v)
}

/// The names of the files its pieces are made of.
fn files_of(v: &serde_json::Value) -> Vec<String> { v["pieces"].as_array().into_iter().flatten().filter_map(|p| p["file"].as_str()).map(str::to_owned).collect() }

/// The words of every environment that is here, the oldest first. One that cannot be read is left out and said on stderr; its folder stays.
/// A file no piece is made of any more goes now, at the start, and not when its last piece is taken away: until the app closes that can be undone.
fn list(data: &Path) -> Vec<String> {
    let Ok(rows) = fs::read_dir(data.join(FOLDER)) else { return Vec::new() };
    let mut out: Vec<(std::time::SystemTime, String)> = Vec::new();
    for d in rows.flatten() {
        let Some(world) = d.file_name().to_str().filter(|w| is_word(w)).map(str::to_owned) else { continue };
        match fs::read_to_string(d.path().join(ABOUT)).map_err(|e| e.to_string()).and_then(|t| checked(&t)) {
            Ok(mut v) => {
                let used = files_of(&v);
                for f in fs::read_dir(d.path()).into_iter().flatten().flatten() {
                    if f.file_name().to_str().is_some_and(|n| is_file(n) && !used.iter().any(|u| u == n)) { let _ = fs::remove_file(f.path()); }
                }
                v["world"] = world.into(); out.push((d.metadata().and_then(|m| m.created()).unwrap_or(std::time::UNIX_EPOCH), v.to_string())); }
            Err(e) => eprintln!("the environment {world} is left out: {e}"),
        }
    }
    out.sort();
    out.into_iter().map(|(_, t)| t).collect()
}

/// Copies the picked file in as the incoming one: its size.
fn take(data: &Path, from: &Path) -> Result<u64, String> {
    crate::world::not_remote(from)?;
    let size = fs::metadata(from).map_err(|e| format!("the file could not be opened: {e}"))?.len();
    if size > MOST_BYTES { return Err(format!("This file is {} MB; the most is {} MB. Smaller pictures in Blender help most.", size / 1024 / 1024, MOST_BYTES / 1024 / 1024)); }
    let dir = data.join(FOLDER);
    fs::create_dir_all(&dir).map_err(|e| format!("could not create {}: {e}", dir.display()))?;
    fs::copy(from, dir.join(INCOMING)).map_err(|e| format!("the file could not be copied: {e}"))
}

/// A new environment: the incoming file is its first piece, or it begins as a plain ground with none.
fn keep(data: &Path, world: &str, about: &str) -> Result<(), String> {
    let (dir, v) = (folder(data, world)?, checked(about)?);
    let (pieces, incoming) = (v["pieces"].as_array().unwrap(), data.join(FOLDER).join(INCOMING));
    if pieces.len() > 1 { return Err("refused: a new environment begins with one piece or none".into()); }
    if dir.exists() { return Err("this environment is already here".into()); }
    if !pieces.is_empty() && !incoming.is_file() { return Err("the file that was picked is gone".into()); }
    fs::create_dir_all(&dir).map_err(|e| format!("could not create {}: {e}", dir.display()))?;
    let moved = pieces.first().map_or(Ok(()), |p| fs::rename(&incoming, dir.join(p["file"].as_str().unwrap())).map_err(|e| format!("could not keep the file: {e}")));
    let done = moved.and_then(|()| crate::write_atomic(&dir.join(ABOUT), about));
    if done.is_err() { let _ = fs::remove_dir_all(&dir); }
    done
}

/// The incoming file goes to the others of an environment, for a piece that is about to be set down. One that is there already stays as it is.
fn add(data: &Path, world: &str, file: &str) -> Result<(), String> {
    let (to, incoming) = (place(data, Some(world), file)?, data.join(FOLDER).join(INCOMING));
    if to.is_file() { return drop_incoming(data); }
    if !to.parent().is_some_and(Path::is_dir) { return Err("this environment is not here".into()); }
    fs::rename(&incoming, &to).map_err(|e| format!("could not keep the file: {e}"))
}

/// The words of an environment after a change: where its pieces stand, and its picture. Every file they name has to be there.
fn write(data: &Path, world: &str, about: &str) -> Result<(), String> {
    let (dir, v) = (folder(data, world)?, checked(about)?);
    if !dir.join(ABOUT).is_file() { return Err("this environment is not here".into()); }
    if let Some(f) = files_of(&v).iter().find(|f| !dir.join(f).is_file()) { return Err(format!("the file {f} is not here")); }
    crate::write_atomic(&dir.join(ABOUT), about)
}

fn rename(data: &Path, world: &str, name: &str) -> Result<(), String> {
    let path = folder(data, world)?.join(ABOUT);
    let mut v = checked(&fs::read_to_string(&path).map_err(|e| format!("could not open {}: {e}", path.display()))?)?;
    v["name"] = name.into();
    let text = v.to_string();
    checked(&text)?;
    crate::write_atomic(&path, &text)
}

fn remove(data: &Path, world: &str) -> Result<(), String> {
    let dir = folder(data, world)?;
    fs::remove_dir_all(&dir).map_err(|e| format!("could not remove {}: {e}", dir.display()))
}

fn drop_incoming(data: &Path) -> Result<(), String> {
    match fs::remove_file(data.join(FOLDER).join(INCOMING)) { Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(format!("the copy could not be removed: {e}")), _ => Ok(()) }
}

/// Where a file the page may read lies: a piece of an environment, or with no environment named the incoming one.
fn place(data: &Path, world: Option<&str>, file: &str) -> Result<PathBuf, String> {
    match world { None => Ok(data.join(FOLDER).join(INCOMING)), Some(w) if is_file(file) => Ok(folder(data, w)?.join(file)), Some(_) => Err(format!("refused: {file:?} is no piece")) }
}

#[derive(serde::Serialize)]
pub struct Picked { name: String, size: u64 }

#[tauri::command]
pub fn own_environments(app: tauri::AppHandle) -> Result<Vec<String>, String> { Ok(list(&crate::data_dir(&app)?)) }

/// The person picks a file: its name without the ending, and its size. None when the dialog is closed.
#[tauri::command]
pub async fn environment_pick(app: tauri::AppHandle, window: tauri::WebviewWindow) -> Result<Option<Picked>, String> {
    use tauri_plugin_dialog::DialogExt;
    let data = crate::data_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        let Some(p) = app.dialog().file().set_title("A scene from Blender").add_filter("glTF Binary", &["glb"]).set_parent(&window).blocking_pick_file() else { return Ok(None) };
        let p = p.into_path().map_err(|e| format!("that is not a file on this computer: {e}"))?;
        let size = take(&data, &p)?;
        Ok(Some(Picked { name: p.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default(), size }))
    }).await.map_err(|e| format!("the file dialog stopped: {e}"))?
}

/// One part of a piece, as world_read gives them.
#[tauri::command]
pub async fn environment_read(app: tauri::AppHandle, world: Option<String>, file: String, from: u64, len: u64) -> Result<tauri::ipc::Response, String> {
    let p = place(&crate::data_dir(&app)?, world.as_deref(), &file)?;
    tauri::async_runtime::spawn_blocking(move || crate::world::read_piece(&p, from, len).map(tauri::ipc::Response::new)).await.map_err(|e| format!("the read stopped: {e}"))?
}

#[tauri::command]
pub fn environment_keep(app: tauri::AppHandle, world: String, about: String) -> Result<(), String> { keep(&crate::data_dir(&app)?, &world, &about) }
#[tauri::command]
pub fn environment_add(app: tauri::AppHandle, world: String, file: String) -> Result<(), String> { add(&crate::data_dir(&app)?, &world, &file) }
#[tauri::command]
pub fn environment_write(app: tauri::AppHandle, world: String, about: String) -> Result<(), String> { write(&crate::data_dir(&app)?, &world, &about) }
#[tauri::command]
pub fn environment_rename(app: tauri::AppHandle, world: String, name: String) -> Result<(), String> { rename(&crate::data_dir(&app)?, &world, &name) }
#[tauri::command]
pub fn environment_remove(app: tauri::AppHandle, world: String) -> Result<(), String> { remove(&crate::data_dir(&app)?, &world) }
#[tauri::command]
pub fn environment_drop(app: tauri::AppHandle) -> Result<(), String> { drop_incoming(&crate::data_dir(&app)?) }

#[cfg(test)]
mod tests {
    use super::*;
    fn fresh(tag: &str) -> PathBuf { let d = std::env::temp_dir().join(format!("t180-own-{tag}-{}", std::process::id())); let _ = fs::remove_dir_all(&d); fs::create_dir_all(&d).unwrap(); d }
    fn word() -> String { format!("own-{}", "a".repeat(28)) }
    fn about(name: &str) -> String { format!("{{\"name\":\"{name}\",\"picture\":\"\",\"pieces\":[{{\"file\":\"{}.glb\",\"at\":[0,0,0],\"turn\":0,\"size\":1}}]}}", "b".repeat(64)) }

    #[test]
    fn a_picked_file_is_copied_in_kept_listed_renamed_and_removed_and_the_first_one_stays() {
        let d = fresh("life"); let src = d.join("My Valley.glb"); fs::write(&src, b"glTFxxxx").unwrap();
        assert_eq!(take(&d, &src).unwrap(), 8);
        keep(&d, &word(), &about("My Valley")).unwrap();
        assert!(!d.join(FOLDER).join(INCOMING).exists());
        assert_eq!(fs::read(place(&d, Some(&word()), &format!("{}.glb", "b".repeat(64))).unwrap()).unwrap(), b"glTFxxxx");
        rename(&d, &word(), "Green Valley").unwrap();
        let all = list(&d); assert_eq!(all.len(), 1); assert!(all[0].contains("Green Valley") && all[0].contains(&word()));
        remove(&d, &word()).unwrap(); assert!(list(&d).is_empty()); assert!(src.exists());
        fs::remove_dir_all(&d).unwrap();
    }
    #[test]
    fn a_name_that_leads_elsewhere_is_refused() {
        let d = fresh("names");
        for bad in ["", "..", "own-", "own-../../x", "desert", &format!("own-{}", "A".repeat(28)), &format!("{}/..", word())] { assert!(folder(&d, bad).is_err(), "{bad:?}"); assert!(remove(&d, bad).is_err(), "{bad:?}"); }
        for bad in ["", "..\\..\\x.glb", "environment.json", "b.glb"] { assert!(place(&d, Some(&word()), bad).is_err(), "{bad:?}"); }
        fs::remove_dir_all(&d).unwrap();
    }
    #[test]
    fn what_is_not_kept_leaves_nothing_and_what_is_here_is_not_written_over() {
        let d = fresh("keep"); let src = d.join("a.glb"); fs::write(&src, b"one").unwrap();
        assert!(keep(&d, &word(), &about("a")).is_err(), "nothing was picked");
        take(&d, &src).unwrap(); assert!(keep(&d, &word(), "{\"name\":\"a\",\"pieces\":[{\"file\":\"../x.glb\"}]}").is_err()); assert!(list(&d).is_empty());
        drop_incoming(&d).unwrap(); drop_incoming(&d).unwrap(); assert!(!d.join(FOLDER).join(INCOMING).exists());
        take(&d, &src).unwrap(); keep(&d, &word(), &about("a")).unwrap(); take(&d, &src).unwrap(); assert!(keep(&d, &word(), &about("b")).is_err()); assert!(list(&d)[0].contains("\"a\""));
        assert!(rename(&d, &word(), "").is_err()); assert!(rename(&d, &word(), "a\nb").is_err());
        fs::remove_dir_all(&d).unwrap();
    }
    fn two(b: &str) -> String { format!("{{\"name\":\"a\",\"picture\":\"\",\"pieces\":[{{\"file\":\"{}.glb\"}},{{\"file\":\"{b}\"}}]}}", "b".repeat(64)) }
    #[test]
    fn a_second_file_goes_to_the_first_and_never_to_an_environment_that_is_not_here_or_out_of_its_folder() {
        let d = fresh("add"); let src = d.join("a.glb"); let gate = format!("{}.glb", "d".repeat(64));
        fs::write(&src, b"one").unwrap(); take(&d, &src).unwrap(); assert!(add(&d, &word(), &gate).is_err(), "there is no environment yet"); keep(&d, &word(), &about("a")).unwrap();
        fs::write(&src, b"two").unwrap(); take(&d, &src).unwrap();
        for bad in ["..\\x.glb", "environment.json", ""] { assert!(add(&d, &word(), bad).is_err(), "{bad:?}"); }
        add(&d, &word(), &gate).unwrap(); assert_eq!(fs::read(place(&d, Some(&word()), &gate).unwrap()).unwrap(), b"two"); assert!(!d.join(FOLDER).join(INCOMING).exists());
        fs::write(&src, b"other").unwrap(); take(&d, &src).unwrap(); add(&d, &word(), &gate).unwrap(); // the same file once more: the first stays, and nothing is left lying
        assert_eq!(fs::read(place(&d, Some(&word()), &gate).unwrap()).unwrap(), b"two"); assert!(!d.join(FOLDER).join(INCOMING).exists());
        fs::remove_dir_all(&d).unwrap();
    }
    #[test]
    fn words_that_name_a_file_that_is_not_there_are_not_written_and_the_ones_before_stay() {
        let d = fresh("write"); let src = d.join("a.glb"); let gate = format!("{}.glb", "d".repeat(64)); fs::write(&src, b"one").unwrap();
        assert!(write(&d, &word(), &about("a")).is_err(), "there is no environment yet"); assert!(!d.join(FOLDER).join(word()).exists());
        take(&d, &src).unwrap(); keep(&d, &word(), &about("a")).unwrap(); let before = list(&d);
        for bad in [two(&gate), two("..\\\\x.glb"), "{".into(), String::new()] { assert!(write(&d, &word(), &bad).is_err(), "{bad:?}"); assert_eq!(list(&d), before); }
        take(&d, &src).unwrap(); add(&d, &word(), &gate).unwrap(); write(&d, &word(), &two(&gate)).unwrap(); assert!(list(&d)[0].contains(&gate));
        fs::remove_dir_all(&d).unwrap();
    }
    #[test]
    fn one_that_cannot_be_read_is_left_out_and_the_others_are_listed() {
        let d = fresh("odd"); let src = d.join("a.glb"); fs::write(&src, b"one").unwrap(); take(&d, &src).unwrap(); keep(&d, &word(), &about("a")).unwrap();
        let other = d.join(FOLDER).join(format!("own-{}", "c".repeat(28))); fs::create_dir_all(&other).unwrap(); fs::write(other.join(ABOUT), "{").unwrap();
        assert_eq!(list(&d).len(), 1); assert!(other.exists());
        fs::remove_dir_all(&d).unwrap();
    }
}
