// content.rs: the NATIVE READS behind the hub's Content page: every car and every track that is installed, one of them in full, and their pictures and the
// player's screenshots as bytes. READ ONLY: nothing here writes, moves, renames or makes anything (a test holds that the folders are byte for byte as they were).
//
//   content_list            -> { cars: [CarRow], tracks: [TrackRow] }   EVERY folder of content/cars and content/tracks, by its folder's name. None is left out:
//                              one that cannot be read or lacks a part is in the list with `trouble`, in words. `kind` is home.rs's own rule: t180, proto, novice, other
//   content_car(id)         -> CarPage: its words, its figures as its author wrote them, every skin with its name, number, driver and two pictures
//   content_track(id)       -> TrackPage: every layout with its words and two pictures; `ours` where the builder wrote the folder (its marker file)
//   content_picture(path)   -> the file's bytes: ONLY a picture inside one car's or one track's folder, or directly in Documents\Assetto Corsa\screens
//
// A car folder may be a link to another disk (that is how some keep their mods), so a picture is held to the folder of ITS car or track once both are resolved,
// not to the content folder as home_image does.

use std::fs;
use std::path::{Component, Path, PathBuf};

use crate::home::{read_json, read_car, read_track, PINNED_CARS, PINNED_TRACKS};

/// The marker file src/export/fromwords.js writes into each track folder of the builder's (MARKER_FILE there).
const BUILDER_MARKER: &str = ".t180b-builder.json";
const PICTURE_MAX_BYTES: u64 = 64 * 1024 * 1024;

#[derive(serde::Serialize, Debug, PartialEq, Clone)]
pub struct CarRow { pub id: String, pub name: Option<String>, pub brand: Option<String>, pub kind: &'static str, pub trouble: Option<String> }
#[derive(serde::Serialize, Debug, PartialEq, Clone)]
pub struct TrackRow { pub id: String, pub name: Option<String>, pub layouts: usize, pub kind: &'static str, pub ours: bool, pub trouble: Option<String> }
#[derive(serde::Serialize, Debug, PartialEq)]
pub struct List { pub cars: Vec<CarRow>, pub tracks: Vec<TrackRow> }

#[derive(serde::Serialize, Debug, PartialEq, Clone)]
pub struct SkinRow {
    pub id: String, pub name: Option<String>, pub number: Option<String>, pub driver: Option<String>, pub team: Option<String>,
    pub preview: Option<String>, pub livery: Option<String>,
}
#[derive(serde::Serialize, Debug, PartialEq)]
pub struct CarPage {
    pub id: String, pub path: String, pub name: Option<String>, pub brand: Option<String>, pub class: Option<String>, pub year: Option<String>, pub country: Option<String>,
    pub author: Option<String>, pub version: Option<String>, pub description: Option<String>,
    /// [what, as its author wrote it], in the order they are shown
    pub figures: Vec<(&'static str, String)>,
    pub kind: &'static str, pub skins: Vec<SkinRow>, pub trouble: Option<String>,
}
#[derive(serde::Serialize, Debug, PartialEq, Clone)]
pub struct LayoutPage {
    pub id: String, pub name: Option<String>, pub description: Option<String>, pub figures: Vec<(&'static str, String)>,
    pub preview: Option<String>, pub outline: Option<String>, pub trouble: Option<String>,
}
#[derive(serde::Serialize, Debug, PartialEq)]
pub struct TrackPage {
    pub id: String, pub path: String, pub name: Option<String>, pub country: Option<String>, pub author: Option<String>, pub version: Option<String>,
    pub kind: &'static str, pub ours: bool, pub layouts: Vec<LayoutPage>, pub trouble: Option<String>,
}

type Json = serde_json::Value;

fn s(p: &Path) -> String { p.to_string_lossy().into_owned() }
fn file(p: PathBuf) -> Option<String> { p.is_file().then(|| s(&p)) }
fn text(v: Option<&Json>, k: &str) -> Option<String> {
    match v?.get(k)? {
        Json::String(x) => Some(x.trim().to_string()).filter(|x| !x.is_empty()),
        Json::Number(n) => Some(n.to_string()),
        _ => None,
    }
}
fn figures(v: Option<&Json>, want: &[(&'static str, &str)]) -> Vec<(&'static str, String)> {
    want.iter().filter_map(|(what, k)| text(v, k).filter(|t| t.chars().any(|c| c.is_ascii_digit())).map(|t| (*what, t))).collect()
}

/// The folders in `d` by name, a link to a folder among them. A folder that is not there, or cannot be opened, is an error: it is never an empty list.
fn folders(d: &Path) -> Result<Vec<String>, String> {
    let mut v = Vec::new();
    for e in fs::read_dir(d).map_err(|e| format!("{} could not be read: {e}", d.display()))? {
        let e = e.map_err(|e| format!("{} could not be read to its end: {e}", d.display()))?;
        // a link whose disk is not there is no folder now, and still something the player put there: it is listed, and says so
        if e.path().is_dir() || e.file_type().map_or(false, |t| t.is_symlink()) { v.push(e.file_name().to_string_lossy().into_owned()); }
    }
    v.sort_by_key(|n| n.to_lowercase());
    Ok(v)
}
/// The names in a folder, lower case; None where it cannot be opened.
fn names(d: &Path) -> Option<Vec<String>> { Some(fs::read_dir(d).ok()?.filter_map(|e| e.ok()).map(|e| e.file_name().to_string_lossy().to_lowercase()).collect()) }

fn said(trouble: Vec<String>) -> Option<String> { if trouble.is_empty() { None } else { Some(trouble.join(" ")) } }

/// A car's ui json, and what is wrong with the car: what the game needs and is not there, in words.
fn look_at_car(dir: &Path) -> (Option<Json>, Vec<String>) {
    let Some(names) = names(dir) else { return (None, vec!["Its folder could not be opened.".into()]) };
    if names.is_empty() { return (None, vec!["Its folder is empty.".into()]); }
    let mut bad = Vec::new();
    if !names.iter().any(|n| n.ends_with(".kn5") && n != "collider.kn5") { bad.push("Its 3D model is missing.".to_string()); }
    if !names.iter().any(|n| n == "data" || n == "data.acd") { bad.push("Its driving data is missing.".into()); }
    if folders(&dir.join("skins")).map_or(true, |v| v.is_empty()) { bad.push("It has no skins, and the game starts no car without one.".into()); }
    let jp = dir.join("ui").join("ui_car.json");
    let v = if !jp.is_file() { bad.push("Its description is missing, so it goes by its folder's name.".into()); None }
        else { match read_json(&jp) { Ok(v) => Some(v), Err(_) => { bad.push("Its description cannot be read, so it goes by its folder's name.".into()); None } } };
    (v, bad)
}
fn car_kind(dir: &Path, id: &str) -> &'static str {
    match read_car(dir, id, PINNED_CARS) { Some(c) if c.proto => "proto", Some(c) if c.novice => "novice", Some(_) => "t180", None => "other" }
}
fn car_row(dir: &Path, id: &str) -> CarRow {
    let (v, bad) = look_at_car(dir);
    CarRow { id: id.into(), name: text(v.as_ref(), "name"), brand: text(v.as_ref(), "brand"), kind: car_kind(dir, id), trouble: said(bad) }
}

/// A track's layouts as [(its id, "" for the folder's own; its ui folder; its json or None)], and what is wrong with the whole track.
fn look_at_track(dir: &Path) -> (Vec<(String, PathBuf, Option<Json>)>, Vec<String>) {
    let Some(names) = names(dir) else { return (Vec::new(), vec!["Its folder could not be opened.".into()]) };
    if names.is_empty() { return (Vec::new(), vec!["Its folder is empty.".into()]); }
    let ui = dir.join("ui");
    let mut out = Vec::new();
    let mut add = |id: String, d: PathBuf| { let jp = d.join("ui_track.json"); if jp.is_file() { let v = read_json(&jp).ok(); out.push((id, d, v)); } };
    add(String::new(), ui.clone());
    for l in folders(&ui).unwrap_or_default() { let d = ui.join(&l); add(l, d); }
    let mut bad = Vec::new();
    if !names.iter().any(|n| n.ends_with(".kn5")) { bad.push("Its 3D model is missing.".to_string()); }
    if out.is_empty() { bad.push("Its description is missing, so it goes by its folder's name.".into()); }
    (out, bad)
}
fn layout_trouble(dir: &Path, id: &str, v: &Option<Json>) -> Option<String> {
    let mut bad = Vec::new();
    if v.is_none() { bad.push("Its description cannot be read.".to_string()); }
    if !id.is_empty() && !dir.join(id).is_dir() { bad.push("Its folder is missing, so the game cannot start it.".into()); }
    said(bad)
}
fn track_kind(dir: &Path, id: &str) -> &'static str { if read_track(dir, id, PINNED_TRACKS).is_some() { "t180" } else { "other" } }
fn ours(dir: &Path) -> bool { dir.join(BUILDER_MARKER).is_file() }
fn track_row(dir: &Path, id: &str) -> TrackRow {
    let (found, mut bad) = look_at_track(dir);
    let broken = found.iter().filter(|(l, _, v)| layout_trouble(dir, l, v).is_some()).count();
    if broken > 0 { bad.push(if found.len() == 1 { "Its layout has a fault.".into() } else { format!("{broken} of its {} layouts {} a fault.", found.len(), if broken == 1 { "has" } else { "have" }) }); }
    TrackRow { id: id.into(), name: found.iter().find_map(|(_, _, v)| text(v.as_ref(), "name")), layouts: found.len(), kind: track_kind(dir, id), ours: ours(dir), trouble: said(bad) }
}

/// `f` over every item on a few threads, the answers in the items' order: a cold disk answers many small reads at once far sooner than one by one.
fn each<T: Send>(items: &[String], f: impl Fn(&str) -> T + Sync) -> Vec<T> {
    let part = items.len().div_ceil(8).max(1);
    std::thread::scope(|sc| {
        let f = &f;
        let runs: Vec<_> = items.chunks(part).map(|c| sc.spawn(move || c.iter().map(|x| f(x)).collect::<Vec<T>>())).collect();
        runs.into_iter().flat_map(|r| r.join().expect("a reader of the content folder stopped")).collect()
    })
}

pub fn list(root: &Path) -> Result<List, String> {
    let (cars, tracks) = (root.join("content").join("cars"), root.join("content").join("tracks"));
    Ok(List { cars: each(&folders(&cars)?, |id| car_row(&cars.join(id), id)), tracks: each(&folders(&tracks)?, |id| track_row(&tracks.join(id), id)) })
}

/// The folder of one car or track: `id` is one plain folder name, never a way out of `under`.
fn item(root: &Path, under: &str, id: &str) -> Result<PathBuf, String> {
    let mut parts = Path::new(id).components();
    let plain = matches!((parts.next(), parts.next()), (Some(Component::Normal(n)), None) if n.to_str() == Some(id)) && !id.contains(':');
    if !plain { return Err(format!("refused: {id:?} is not a folder's name")); }
    let d = root.join("content").join(under).join(id);
    if !d.is_dir() && fs::symlink_metadata(&d).is_err() { return Err(format!("{id} is no longer installed")); }
    Ok(d)
}

fn skin_row(dir: &Path, id: &str) -> SkinRow {
    let d = dir.join("skins").join(id);
    let v = read_json(&d.join("ui_skin.json")).ok();
    let f = |k| text(v.as_ref(), k);
    SkinRow { id: id.into(), name: f("skinname"), number: f("number"), driver: f("drivername"), team: f("team"), preview: file(d.join("preview.jpg")), livery: file(d.join("livery.png")) }
}

pub fn car(root: &Path, id: &str) -> Result<CarPage, String> {
    let dir = item(root, "cars", id)?;
    let (v, bad) = look_at_car(&dir);
    let f = |k| text(v.as_ref(), k);
    Ok(CarPage {
        id: id.into(), path: s(&dir), name: f("name"), brand: f("brand"), class: f("class"), year: f("year"), country: f("country"), author: f("author"), version: f("version"), description: f("description"),
        figures: figures(v.as_ref().and_then(|v| v.get("specs")), &[("Power", "bhp"), ("Torque", "torque"), ("Weight", "weight"), ("Top speed", "topspeed"), ("Acceleration", "acceleration"), ("Weight to power", "pwratio")]),
        kind: car_kind(&dir, id), skins: each(&folders(&dir.join("skins")).unwrap_or_default(), |k| skin_row(&dir, k)), trouble: said(bad),
    })
}

pub fn track(root: &Path, id: &str) -> Result<TrackPage, String> {
    let dir = item(root, "tracks", id)?;
    let (found, bad) = look_at_track(&dir);
    let any = |k: &str| found.iter().find_map(|(_, _, v)| text(v.as_ref(), k));
    let layouts = found.iter().map(|(l, ui, v)| LayoutPage {
        id: l.clone(), name: text(v.as_ref(), "name"), description: text(v.as_ref(), "description"),
        figures: figures(v.as_ref(), &[("Length", "length"), ("Width", "width"), ("Pit boxes", "pitboxes"), ("Year", "year")]),
        preview: file(ui.join("preview.png")), outline: file(ui.join("outline.png")), trouble: layout_trouble(&dir, l, v),
    }).collect();
    Ok(TrackPage { id: id.into(), path: s(&dir), name: any("name"), country: any("country"), author: any("author"), version: any("version"), kind: track_kind(&dir, id), ours: ours(&dir), layouts, trouble: said(bad) })
}

fn is_picture(p: &Path) -> bool {
    p.extension().and_then(|x| x.to_str()).map_or(false, |x| ["png", "jpg", "jpeg", "bmp"].contains(&x.to_lowercase().as_str()))
}

/// The bytes of one picture. The path has to lie in a car's or a track's folder as it is written, with no step back in it, and there again once links are resolved;
/// or directly in `screens`. Anything else is refused, and so is a file over PICTURE_MAX_BYTES, before it is read.
pub fn picture(root: &Path, screens: &Path, path: &Path) -> Result<Vec<u8>, String> {
    let refused = |why: &str| Err(format!("refused: {} {why}", path.display()));
    if !is_picture(path) { return refused("is not a png, jpg or bmp picture"); }
    if path.components().any(|c| matches!(c, Component::ParentDir)) { return refused("has a step back in it"); }
    let content = root.join("content");
    let home = if path.parent() == Some(screens) { screens.to_path_buf() } else {
        let mut at = None;
        for under in ["cars", "tracks"] {
            if let Ok(rest) = path.strip_prefix(content.join(under)) {
                let parts: Vec<_> = rest.components().collect();
                if parts.len() >= 2 { at = Some(content.join(under).join(parts[0])); }
            }
        }
        match at { Some(d) => d, None => return refused("is not a car's, a track's or a screenshot's") }
    };
    let gone = |e: std::io::Error| format!("{} could not be read: {e}", path.display());
    let (home, real) = (fs::canonicalize(&home).map_err(gone)?, fs::canonicalize(path).map_err(gone)?);
    if !real.starts_with(&home) || !is_picture(&real) { return refused("leads somewhere else"); }
    let md = fs::metadata(&real).map_err(gone)?;
    if !md.is_file() { return refused("is not a file"); }
    if md.len() > PICTURE_MAX_BYTES { return refused(&format!("is {} bytes, over the {PICTURE_MAX_BYTES} byte cap", md.len())); }
    fs::read(&real).map_err(gone)
}

/// `work` off the window's thread, with the Assetto Corsa folder home_scan uses.
async fn aside<T: Send + 'static>(app: tauri::AppHandle, work: impl FnOnce(PathBuf) -> Result<T, String> + Send + 'static) -> Result<T, String> {
    let data = crate::data_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || work(crate::ac::root_or_find(&data, &crate::ac::steam_path)?.ok_or_else(|| "no Assetto Corsa folder is known".to_string())?))
        .await.map_err(|e| format!("the read stopped: {e}"))?
}

#[tauri::command]
pub async fn content_list(app: tauri::AppHandle) -> Result<List, String> { aside(app, |root| list(&root)).await }
#[tauri::command]
pub async fn content_car(app: tauri::AppHandle, id: String) -> Result<CarPage, String> { aside(app, move |root| car(&root, &id)).await }
#[tauri::command]
pub async fn content_track(app: tauri::AppHandle, id: String) -> Result<TrackPage, String> { aside(app, move |root| track(&root, &id)).await }
#[tauri::command]
pub async fn content_picture(app: tauri::AppHandle, path: String) -> Result<tauri::ipc::Response, String> {
    use tauri::Manager;
    let screens = app.path().document_dir().map_err(|e| format!("no Documents folder: {e}"))?.join("Assetto Corsa").join("screens");
    aside(app, move |root| picture(&root, &screens, Path::new(&path))).await.map(tauri::ipc::Response::new)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmp(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("t180tb-content-{tag}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }
    fn put(p: &Path, text: &str) { fs::create_dir_all(p.parent().unwrap()).unwrap(); fs::write(p, text).unwrap(); }
    fn snapshot(d: &Path) -> Vec<(String, Vec<u8>)> {
        let (mut out, mut stack) = (Vec::new(), vec![d.to_path_buf()]);
        while let Some(p) = stack.pop() { for e in fs::read_dir(&p).unwrap() { let q = e.unwrap().path(); if q.is_dir() { out.push((s(&q), vec![])); stack.push(q); } else { out.push((s(&q), fs::read(&q).unwrap())); } } }
        out.sort();
        out
    }
    /// An install with whole cars and tracks and one of every fault.
    fn install(d: &Path) -> PathBuf {
        let ac = d.join("ac");
        let c = ac.join("content").join("cars");
        for (id, json) in [("mm_t180_one", r#"{"name":"One","brand":"Mach","class":"race","year":1968,"specs":{"bhp":"900bhp","weight":"--kg","topspeed":"640km/h"}}"#), ("road_car", r#"{"name":"Road car"}"#)] {
            put(&c.join(id).join("ui").join("ui_car.json"), json); put(&c.join(id).join("body.kn5"), "k"); put(&c.join(id).join("data.acd"), "d");
            put(&c.join(id).join("skins").join("red").join("preview.jpg"), "PREVIEW"); put(&c.join(id).join("skins").join("red").join("livery.png"), "SWATCH");
            put(&c.join(id).join("skins").join("red").join("ui_skin.json"), "{\"skinname\":\"Red\",\"number\":7,\"drivername\":\"\tA driver\"}");
        }
        put(&c.join("not_json").join("ui").join("ui_car.json"), "<<<"); put(&c.join("not_json").join("body.kn5"), "k"); put(&c.join("not_json").join("data").join("car.ini"), ""); put(&c.join("not_json").join("skins").join("a").join("x"), "");
        put(&c.join("only_collider").join("collider.kn5"), "k");
        fs::create_dir_all(c.join("empty")).unwrap();
        put(&c.join("a_file.txt"), "no car");
        let t = ac.join("content").join("tracks");
        put(&t.join("t180b_mine").join("ui").join("ui_track.json"), r#"{"name":"Mine","length":"4000","pitboxes":"8"}"#); put(&t.join("t180b_mine").join("a.kn5"), "k"); put(&t.join("t180b_mine").join(BUILDER_MARKER), "{}");
        put(&t.join("two").join("ui").join("long").join("ui_track.json"), r#"{"name":"Two, long"}"#); put(&t.join("two").join("ui").join("long").join("preview.png"), "PNG"); put(&t.join("two").join("long").join("x"), "");
        put(&t.join("two").join("ui").join("short").join("ui_track.json"), r#"{"name":"Two, short"}"#); put(&t.join("two").join("a.kn5"), "k");
        put(&t.join("bare").join("a.txt"), "");
        ac
    }

    #[test]
    fn every_folder_is_in_the_list_and_a_broken_one_says_what_is_wrong() {
        let d = tmp("list"); let l = list(&install(&d)).unwrap();
        assert_eq!(l.cars.iter().map(|c| (c.id.as_str(), c.kind, c.trouble.is_some())).collect::<Vec<_>>(),
            [("empty", "other", true), ("mm_t180_one", "t180", false), ("not_json", "other", true), ("only_collider", "other", true), ("road_car", "other", false)]);
        let why = |id: &str| l.cars.iter().find(|c| c.id == id).unwrap().trouble.clone().unwrap();
        assert!(why("empty").contains("empty") && why("not_json").contains("cannot be read") && why("only_collider").contains("3D model") && why("only_collider").contains("no skins"));
        assert_eq!(l.tracks.iter().map(|t| (t.id.as_str(), t.kind, t.ours, t.layouts, t.trouble.clone())).collect::<Vec<_>>(), [
            ("bare", "other", false, 0, Some("Its 3D model is missing. Its description is missing, so it goes by its folder's name.".into())),
            ("t180b_mine", "t180", true, 1, None), ("two", "other", false, 2, Some("1 of its 2 layouts has a fault.".into()))]);
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn a_content_folder_that_cannot_be_read_is_an_error_and_never_an_empty_list() {
        let d = tmp("none");
        assert!(list(&d).unwrap_err().contains("could not be read"));
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn a_car_has_its_figures_and_its_skins_with_number_and_pictures() {
        let d = tmp("car"); let ac = install(&d); let c = car(&ac, "mm_t180_one").unwrap();
        assert_eq!(c.figures, [("Power", "900bhp".to_string()), ("Top speed", "640km/h".into())], "a figure left open by its author is not shown");
        assert_eq!((c.year.as_deref(), c.skins.len()), (Some("1968"), 1));
        let k = &c.skins[0];
        assert_eq!((k.name.as_deref(), k.number.as_deref(), k.driver.as_deref()), (Some("Red"), Some("7"), Some("A driver")));
        assert!(k.livery.as_ref().unwrap().ends_with("livery.png") && k.preview.is_some());
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn a_track_has_each_layout_and_the_one_without_its_folder_says_so() {
        let d = tmp("track"); let ac = install(&d); let t = track(&ac, "two").unwrap();
        assert_eq!(t.layouts.iter().map(|l| (l.id.as_str(), l.preview.is_some(), l.trouble.is_some())).collect::<Vec<_>>(), [("long", true, false), ("short", false, true)]);
        assert!(track(&ac, "t180b_mine").unwrap().ours);
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn an_id_that_is_a_way_out_is_refused_and_one_that_is_gone_says_so() {
        let d = tmp("id"); let ac = install(&d);
        for bad in ["", ".", "..", "../tracks/two", "a/b", "a\\b", "C:", "road_car/"] { assert!(car(&ac, bad).unwrap_err().starts_with("refused"), "{bad:?}"); }
        assert!(car(&ac, "sold").unwrap_err().contains("no longer installed"));
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn a_picture_comes_only_from_a_car_a_track_or_the_screenshots() {
        let d = tmp("pic"); let ac = install(&d); let screens = d.join("docs").join("screens");
        put(&screens.join("shot.jpg"), "SHOT"); put(&screens.join("deep").join("shot.jpg"), "x"); put(&d.join("secret.png"), "x"); put(&ac.join("content").join("loose.png"), "x"); put(&ac.join("content").join("cars").join("loose.png"), "x");
        let cars = ac.join("content").join("cars");
        assert_eq!(picture(&ac, &screens, &cars.join("road_car").join("skins").join("red").join("preview.jpg")).unwrap(), b"PREVIEW");
        assert_eq!(picture(&ac, &screens, &screens.join("shot.jpg")).unwrap(), b"SHOT");
        for bad in [d.join("secret.png"), ac.join("content").join("loose.png"), cars.join("loose.png"), cars.join("road_car").join("body.kn5"), cars.join("road_car").join("..").join("..").join("loose.png"), screens.join("deep").join("shot.jpg"), screens.join("..").join("..").join("secret.png")] {
            assert!(picture(&ac, &screens, &bad).unwrap_err().starts_with("refused"), "{}", bad.display());
        }
        assert!(picture(&ac, &screens, &cars.join("road_car").join("gone.png")).unwrap_err().contains("could not be read"));
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn nothing_is_written() {
        let d = tmp("still"); let ac = install(&d); let before = snapshot(&d);
        list(&ac).unwrap();
        for id in ["mm_t180_one", "empty", "not_json", "only_collider"] { car(&ac, id).unwrap(); }
        for id in ["bare", "two", "t180b_mine"] { track(&ac, id).unwrap(); }
        assert_eq!(snapshot(&d), before);
        fs::remove_dir_all(&d).unwrap();
    }

    /// The whole of a real install, read only: T180_AC names it. Writes what the page would be given to T180_OUT, for a look at the page with it.
    #[test]
    #[ignore]
    fn probe() {
        let root = PathBuf::from(std::env::var("T180_AC").unwrap());
        let t = std::time::Instant::now(); let l = list(&root).unwrap(); let listed = t.elapsed();
        let on_disk = |under: &str| fs::read_dir(root.join("content").join(under)).unwrap().filter(|e| e.as_ref().unwrap().path().is_dir()).count();
        assert_eq!((l.cars.len(), l.tracks.len()), (on_disk("cars"), on_disk("tracks")));
        let mut worst = std::time::Duration::ZERO;
        let mut time = |f: &mut dyn FnMut()| { let t = std::time::Instant::now(); f(); worst = worst.max(t.elapsed()); };
        let (mut cars, mut tracks) = (Vec::new(), Vec::new());
        for c in &l.cars { time(&mut || cars.push(car(&root, &c.id).unwrap())); }
        for x in &l.tracks { time(&mut || tracks.push(track(&root, &x.id).unwrap())); }
        println!("{} cars, {} tracks in {listed:?}; the slowest page {worst:?}; in trouble: {} cars, {} tracks", l.cars.len(), l.tracks.len(), l.cars.iter().filter(|c| c.trouble.is_some()).count(), l.tracks.iter().filter(|c| c.trouble.is_some()).count());
        fs::write(std::env::var("T180_OUT").unwrap(), serde_json::to_vec(&serde_json::json!({ "list": l, "cars": cars, "tracks": tracks })).unwrap()).unwrap();
    }
}
