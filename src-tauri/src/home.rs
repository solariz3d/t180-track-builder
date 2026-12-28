// home.rs (L315, the hub's P1): the NATIVE READS behind Home/Drive. READ ONLY: nothing here writes, moves or creates anything in
// Assetto Corsa's folder or in Documents\Assetto Corsa (a test checks a scan leaves the tree byte-for-byte as it was).
//
//   home_scan  -> { ac_root | null, cars: [...], tracks: [...], cm_found }: the T-180 cars and tracks in <AC>/content, each with its ui json's
//                 fields the Drive panel shows and the paths of its ui images. The AC folder comes from ac.rs root_or_find (the
//                 remembered one, else Steam's; found through Steam it is remembered in the APP's data folder, as the builder does).
//   home_media -> { replays: [...], screenshots: [...] }: Documents\Assetto Corsa\replay (replays.rs list: *.acreplay and files with no ending, one level of sub-folders,
//                 whose name is the replay's category: AC's autosave folder is "temp") and \screens (jpg, jpeg, png, bmp), newest first.
//   home_image(path) -> "data:image/<type>;base64,…" (addendum 1): the hub window draws only data: images, so a picture home_scan
//                 names is handed over this way, and ONLY for a file whose canonical path lies under <AC root>/content, up to
//                 IMAGE_MAX_BYTES; anything else is refused with an Err string.
//
// WHICH ARE T-180 (L315; checked on L 2026-12-09; L319 adds the car rows and the stamp, his 01:37 "only … the t-180s in the car list"):
//   a car:   its folder id contains "t180" (14 on L, from two authors), OR its ui/ui_car.json has the tag "t180"/"t-180" or T-180/T180
//            in its name, OR it is on PINNED_CARS (empty, as PINNED_TRACKS). A description alone does not count for a car. Each car says
//            why (`matched`: "id", "tag", "name", "pin"). On D (L319, read only): 24 of 211 car folders by id, the same 24 by these rows.
//   a proto: a car from before the T-180s, listed with them but marked (`proto`: true, matched "proto"), so the page can give it a place of its own.
//            BOTH the folder id has "proto" as a whole part between underscores AND its ui_car.json has the tag "WRL". Either alone is not enough:
//            other cars are called proto something, and other cars carry the tag. A copy of one under a longer folder name is left out (is_copy). An id
//            with t180 in it is a T-180 whatever else it says.
//   a novice: the car made for beginners, marked the same way (`novice`: true, matched "novice"), for its own place. BOTH the folder id has "s125" as a whole
//            part between underscores AND its ui_car.json has the tag "WRL": it calls itself a Sports-125 and nowhere a T-180.
//   a track: as below, OR any of its ui_track.json files carries BUILDER_STAMP, the tag the builder writes at export ("stamp").
//   a track: its folder id contains "t180", OR any of its ui_track.json files (the folder's own and every ui/<layout>/) has a tag
//            "t180"/"t-180", or a name or description containing T-180/T180, OR it is on PINNED_TRACKS. The tag is the one most T-180
//            tracks carry; one track on L says T-180 only in its description ("A simple and easy T-180 circuit."). And the brief's TH
//            has no t180 in its id and no top-level ui_track.json, but both its layouts' ui/<layout>/ui_track.json carry the tag, so
//            the tag finds it without a pin. PINNED_TRACKS ships EMPTY: other authors' track names stay out of this public repo, and
//            none is needed on L. A track id added there is listed whatever its json says.
//   Each track says WHY it matched (`matched`: "id", "tag", "name", "description", "pin"). On L: 14 cars, 14 tracks.
// AC's own json is often not strict json (a raw tab or newline inside a string, a trailing comma: 3 of the T-180 tracks' files on L).
// read_json reads strict first, then once more leniently; a file that still fails is reported (`jsonError`), never dropped silently,
// and the car or track is still listed by its folder.

use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

pub const PINNED_TRACKS: &[&str] = &[];
pub const PINNED_CARS: &[&str] = &[];        // L319: as PINNED_TRACKS, ships EMPTY; a car id added here is listed whatever its json says
/// L319: the stamp the builder writes at export: one of the tags of every ui_track.json it writes (src/export/fromwords.js BUILDER,
/// held equal by a test). A track carrying it is listed with "stamp", even when its other tags, name and description were edited away.
pub const BUILDER_STAMP: &str = "t180-track-builder";
const SCREENSHOT_EXT: &[&str] = &["jpg", "jpeg", "png", "bmp"];

#[derive(serde::Serialize, Debug, PartialEq, Clone)]
pub struct Skin { pub id: String, pub preview: Option<String>, pub livery: Option<String> }

#[derive(serde::Serialize, Debug, PartialEq, Clone)]
pub struct Car {
    pub id: String,
    pub path: String,
    pub name: Option<String>,
    pub brand: Option<String>,
    pub country: Option<String>,
    pub class: Option<String>,
    pub json: Option<String>,
    #[serde(rename = "jsonError")]
    pub json_error: Option<String>,
    pub badge: Option<String>,
    pub skins: Vec<Skin>,
    pub matched: Vec<String>,      // L319: why it is a T-180 car: "id", "tag", "name", "pin"; or "proto"; or "novice"
    pub proto: bool,               // a proto and no T-180: whoever lists T-180s leaves it out (app/home/controller.js scan)
    pub novice: bool,              // the beginners' car, neither of the two: left out in the same way
    pub driver: bool,              // it has a driver we stand behind, so it can be raced against (driver.rs)
}

#[derive(serde::Serialize, Debug, PartialEq, Clone)]
pub struct Layout {
    pub id: String,                // "" for a track with one layout (its own ui/ui_track.json)
    pub name: Option<String>,
    pub country: Option<String>,
    pub length: Option<String>,
    pub json: String,
    #[serde(rename = "jsonError")]
    pub json_error: Option<String>,
    pub preview: Option<String>,
    pub outline: Option<String>,
}

#[derive(serde::Serialize, Debug, PartialEq, Clone)]
pub struct Track {
    pub id: String,
    pub path: String,
    pub name: Option<String>,
    pub country: Option<String>,
    pub matched: Vec<String>,
    pub layouts: Vec<Layout>,
}

#[derive(serde::Serialize, Debug, PartialEq)]
pub struct Scan {
    pub ac_root: Option<String>, pub cars: Vec<Car>, pub tracks: Vec<Track>,
    /// whether launch.rs would find Content Manager (home_scan fills it; scan() leaves it unsaid): the hub's cm_not_found state (L320)
    #[serde(skip_serializing_if = "Option::is_none")] pub cm_found: Option<bool>,
}

#[derive(serde::Serialize, Debug, PartialEq, Clone)]
pub struct MediaFile { pub name: String, pub path: String, pub mtime: u64, pub size: u64, pub category: Option<String> }

#[derive(serde::Serialize, Debug, PartialEq)]
pub struct Media { pub replays: Vec<MediaFile>, pub screenshots: Vec<MediaFile> }

fn s(p: &Path) -> String { p.to_string_lossy().into_owned() }
fn file(p: PathBuf) -> Option<String> { if p.is_file() { Some(s(&p)) } else { None } }

/// AC's json: strict first; then once leniently (raw control characters turned into spaces, trailing commas dropped). Err names why.
pub fn read_json(p: &Path) -> Result<serde_json::Value, String> {
    let bytes = fs::read(p).map_err(|e| format!("{}: {e}", p.display()))?;
    let text = String::from_utf8_lossy(&bytes);
    let text = text.trim_start_matches('\u{feff}');
    match serde_json::from_str(text) {
        Ok(v) => Ok(v),
        Err(strict) => serde_json::from_str(&lenient(text)).map_err(|_| format!("{}: not json: {strict}", p.display())),
    }
}

/// Control characters become spaces (inside a string AC's files hold raw tabs and newlines); a comma followed only by whitespace
/// and then `]` or `}` is dropped. String contents are otherwise kept as they are.
fn lenient(t: &str) -> String {
    let cs: Vec<char> = t.chars().map(|c| if (c as u32) < 0x20 { ' ' } else { c }).collect();
    let mut out = String::with_capacity(cs.len());
    let (mut in_str, mut esc) = (false, false);
    for (i, &c) in cs.iter().enumerate() {
        if in_str {
            out.push(c);
            if esc { esc = false; } else if c == '\\' { esc = true; } else if c == '"' { in_str = false; }
            continue;
        }
        if c == '"' { in_str = true; out.push(c); continue; }
        if c == ',' {
            let next = cs[i + 1..].iter().find(|x| !x.is_whitespace());
            if matches!(next, Some(']') | Some('}')) { continue; }
        }
        out.push(c);
    }
    out
}

fn text_field(v: &serde_json::Value, k: &str) -> Option<String> {
    match v.get(k)? {
        serde_json::Value::String(x) => Some(x.trim().to_string()).filter(|x| !x.is_empty()),
        serde_json::Value::Number(n) => Some(n.to_string()),
        _ => None,
    }
}

fn says_t180(x: &str) -> bool { let l = x.to_lowercase(); l.contains("t-180") || l.contains("t180") }
pub fn is_t180_id(id: &str) -> bool { id.to_lowercase().contains("t180") }
/// Whether a ui json's `tags` holds one of `wanted` (lower case), compared trimmed and in any case.
fn has_tag(v: &serde_json::Value, wanted: &[&str]) -> bool {
    v.get("tags").and_then(|t| t.as_array()).map_or(false, |a| a.iter().filter_map(|x| x.as_str()).any(|x| wanted.contains(&x.trim().to_lowercase().as_str())))
}
fn has_t180_tag(v: &serde_json::Value) -> bool { has_tag(v, &["t180", "t-180"]) }

/// A car from before the T-180s (the file's head has the rule and why).
fn is_proto(id: &str, v: Option<&serde_json::Value>) -> bool { is_wrl_part(id, "proto", v) }
/// The car for beginners (the same).
fn is_novice(id: &str, v: Option<&serde_json::Value>) -> bool { !is_proto(id, v) && is_wrl_part(id, "s125", v) }
fn is_wrl_part(id: &str, wanted: &str, v: Option<&serde_json::Value>) -> bool {
    !is_t180_id(id) && id.split('_').any(|part| part.eq_ignore_ascii_case(wanted)) && v.map_or(false, |v| has_tag(v, &["wrl"]))
}

fn sub_dirs(d: &Path) -> Vec<String> {
    let mut v: Vec<String> = fs::read_dir(d).map(|rd| rd.filter_map(|e| e.ok()).filter(|e| e.path().is_dir())
        .filter_map(|e| e.file_name().into_string().ok()).collect()).unwrap_or_default();
    v.sort_by_key(|n| n.to_lowercase());
    v
}

/// A car folder as the Drive panel needs it, or None when it is neither a T-180 car (L319: by id, the T-180 tag, T-180 in its name, or a pin) nor a proto nor the beginners' car.
pub fn read_car(dir: &Path, id: &str, pins: &[&str]) -> Option<Car> {
    let jp = dir.join("ui").join("ui_car.json");
    let (v, json_error) = if jp.is_file() { match read_json(&jp) { Ok(v) => (Some(v), None), Err(e) => (None, Some(e)) } } else { (None, None) };
    let f = |k: &str| v.as_ref().and_then(|v| text_field(v, k));
    let mut matched = Vec::new();
    if is_t180_id(id) { matched.push("id".to_string()); }
    if v.as_ref().map_or(false, has_t180_tag) { matched.push("tag".into()); }
    if f("name").map_or(false, |n| says_t180(&n)) { matched.push("name".into()); }
    if pins.iter().any(|p| p.eq_ignore_ascii_case(id)) { matched.push("pin".into()); }
    let proto = is_proto(id, v.as_ref());
    if proto { matched.push("proto".into()); }
    let novice = is_novice(id, v.as_ref());
    if novice { matched.push("novice".into()); }
    if matched.is_empty() { return None; }
    let skins = sub_dirs(&dir.join("skins")).into_iter().map(|sk| {
        let sd = dir.join("skins").join(&sk);
        Skin { preview: file(sd.join("preview.jpg")), livery: file(sd.join("livery.png")), id: sk }
    }).collect();
    Some(Car {
        id: id.into(), path: s(dir), name: f("name"), brand: f("brand"), country: f("country"), class: f("class"),
        json: if jp.is_file() { Some(s(&jp)) } else { None }, json_error, badge: file(dir.join("ui").join("badge.png")), skins, matched, proto, novice, driver: crate::driver::ours(id),
    })
}

fn read_layout(ui: &Path, id: &str) -> (Layout, Option<serde_json::Value>) {
    let jp = ui.join("ui_track.json");
    let (v, json_error) = match read_json(&jp) { Ok(v) => (Some(v), None), Err(e) => (None, Some(e)) };
    let f = |k: &str| v.as_ref().and_then(|v| text_field(v, k));
    (Layout {
        id: id.into(), name: f("name"), country: f("country"), length: f("length"), json: s(&jp), json_error,
        preview: file(ui.join("preview.png")), outline: file(ui.join("outline.png")),
    }, v)
}

/// A track folder as the Drive panel needs it, or None when it is not a T-180 track.
pub fn read_track(dir: &Path, id: &str, pins: &[&str]) -> Option<Track> {
    let ui = dir.join("ui");
    let mut found: Vec<(Layout, Option<serde_json::Value>)> = Vec::new();
    if ui.join("ui_track.json").is_file() { found.push(read_layout(&ui, "")); }
    for l in sub_dirs(&ui) { if ui.join(&l).join("ui_track.json").is_file() { found.push(read_layout(&ui.join(&l), &l)); } }
    let mut matched = Vec::new();
    if is_t180_id(id) { matched.push("id".to_string()); }
    if found.iter().any(|(_, v)| v.as_ref().map_or(false, has_t180_tag)) { matched.push("tag".into()); }
    for k in ["name", "description"] {
        if found.iter().any(|(_, v)| v.as_ref().and_then(|v| text_field(v, k)).map_or(false, |n| says_t180(&n))) { matched.push(k.into()); }
    }
    if found.iter().any(|(_, v)| v.as_ref().map_or(false, |v| has_tag(v, &[BUILDER_STAMP]))) { matched.push("stamp".into()); }
    if pins.iter().any(|p| p.eq_ignore_ascii_case(id)) { matched.push("pin".into()); }
    if matched.is_empty() { return None; }
    let layouts: Vec<Layout> = found.into_iter().map(|(l, _)| l).collect();
    Some(Track {
        id: id.into(), path: s(dir), name: layouts.iter().find_map(|l| l.name.clone()), country: layouts.iter().find_map(|l| l.country.clone()),
        matched, layouts,
    })
}

/// A second folder of a proto that is there itself: that one's id with an ending of its own ("x_proto_d1" beside "x_proto"). `_active` is no copy: the page pairs it with its car.
fn is_copy(id: &str, protos: &[String]) -> bool {
    let id = id.to_lowercase();
    !id.ends_with("_active") && protos.iter().any(|p| id.strip_prefix(p.as_str()).is_some_and(|rest| rest.starts_with('_')))
}

/// The T-180 cars and tracks under `root`'s content folder. No root: ac_root null and both lists empty. A root with no content
/// folder lists nothing (not an error: the page shows the empty state).
pub fn scan(root: Option<&Path>, pins: &[&str], car_pins: &[&str]) -> Scan {
    let Some(root) = root else { return Scan { ac_root: None, cars: Vec::new(), tracks: Vec::new(), cm_found: None } };
    let content = root.join("content");
    let mut cars: Vec<Car> = sub_dirs(&content.join("cars")).into_iter()
        .filter_map(|id| read_car(&content.join("cars").join(&id), &id, car_pins)).collect();
    let protos: Vec<String> = cars.iter().filter(|c| c.proto).map(|c| c.id.to_lowercase()).collect();
    cars.retain(|c| !(c.proto && is_copy(&c.id, &protos)));
    let tracks = sub_dirs(&content.join("tracks")).into_iter()
        .filter_map(|id| read_track(&content.join("tracks").join(&id), &id, pins)).collect();
    Scan { ac_root: Some(s(root)), cars, tracks, cm_found: None }
}

fn media_in(dir: &Path, exts: &[&str], category: Option<&str>, out: &mut Vec<MediaFile>) {
    let Ok(rd) = fs::read_dir(dir) else { return };
    for e in rd.filter_map(|e| e.ok()) {
        let p = e.path();
        let Ok(md) = e.metadata() else { continue };
        if !md.is_file() { continue; }
        let ext = p.extension().and_then(|x| x.to_str()).map(|x| x.to_lowercase()).unwrap_or_default();
        if !exts.contains(&ext.as_str()) { continue; }
        let mtime = md.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map_or(0, |d| d.as_millis() as u64);
        out.push(MediaFile {
            name: p.file_stem().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default(), path: s(&p), mtime, size: md.len(),
            category: category.map(str::to_string),
        });
    }
}

/// `docs` is Documents\Assetto Corsa. A missing folder gives an empty list.
pub fn media(docs: &Path) -> Media {
    // the replays are replays.rs's list (L320): the Replays page's own, so the count and the page agree (it adds AC's files with no ending)
    let replays = crate::replays::list(docs);
    let mut screenshots = Vec::new();
    media_in(&docs.join("screens"), SCREENSHOT_EXT, None, &mut screenshots);
    screenshots.sort_by(|a, b| b.mtime.cmp(&a.mtime).then(a.name.cmp(&b.name)));
    Media { replays, screenshots }
}

/// Async since L320: it asks launch.rs cm_for, which reads the registry (a reg.exe), as launch_race does; that must not hold the window's thread.
#[tauri::command(async)]
pub fn home_scan(app: tauri::AppHandle) -> Result<Scan, String> {
    let data = crate::data_dir(&app)?;
    let root = crate::ac::root_or_find(&data, &crate::ac::steam_path)?;
    let mut found = scan(root.as_deref(), PINNED_TRACKS, PINNED_CARS);
    found.cm_found = Some(crate::launch::cm_for(&app, &data, root.as_deref()).is_some());
    Ok(found)
}

#[tauri::command]
pub fn home_media(app: tauri::AppHandle) -> Result<Media, String> {
    use tauri::Manager;
    let docs = app.path().document_dir().map_err(|e| format!("no Documents folder: {e}"))?.join("Assetto Corsa");
    Ok(media(&docs))
}

/// The largest picture home_image hands over: 12 MiB. T-180 track previews on L reach 10.7 MB (5 of 34 track pictures are over 4 MB),
/// so a smaller cap would blank real tracks. Base64 makes the answer about a third larger.
pub const IMAGE_MAX_BYTES: u64 = 12 * 1024 * 1024;

fn image_mime(p: &Path) -> Option<&'static str> {
    match p.extension()?.to_str()?.to_lowercase().as_str() {
        "png" => Some("image/png"), "jpg" | "jpeg" => Some("image/jpeg"), "bmp" => Some("image/bmp"),
        "gif" => Some("image/gif"), "webp" => Some("image/webp"), _ => None,
    }
}

pub(crate) fn base64(bytes: &[u8]) -> String {
    const A: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity((bytes.len() + 2) / 3 * 4);
    for ch in bytes.chunks(3) {
        let n = (ch[0] as u32) << 16 | (*ch.get(1).unwrap_or(&0) as u32) << 8 | *ch.get(2).unwrap_or(&0) as u32;
        out.push(A[(n >> 18) as usize & 63] as char);
        out.push(A[(n >> 12) as usize & 63] as char);
        out.push(if ch.len() > 1 { A[(n >> 6) as usize & 63] as char } else { '=' });
        out.push(if ch.len() > 2 { A[n as usize & 63] as char } else { '=' });
    }
    out
}

/// A picture as a `data:` URL, READ ONLY, and only when the file's CANONICAL path (links and `..` resolved) lies under
/// `<root>/content` (also canonical). Refused: anything outside it, a missing file, a folder, a type that is not png/jpg/jpeg/bmp/gif/webp,
/// and a file over IMAGE_MAX_BYTES. The size is checked before the file is read.
pub fn image_data_url(root: &Path, path: &Path) -> Result<String, String> {
    let content = fs::canonicalize(root.join("content")).map_err(|e| format!("the AC folder has no content folder: {e}"))?;
    let p = fs::canonicalize(path).map_err(|e| format!("no such picture: {} ({e})", path.display()))?;
    if !p.starts_with(&content) { return Err(format!("refused: {} is not inside the AC folder's content", path.display())); }
    let md = fs::metadata(&p).map_err(|e| format!("{}: {e}", path.display()))?;
    if !md.is_file() { return Err(format!("refused: {} is not a file", path.display())); }
    let mime = image_mime(&p).ok_or_else(|| format!("refused: {} is not a png, jpg, bmp, gif or webp picture", path.display()))?;
    if md.len() > IMAGE_MAX_BYTES { return Err(format!("refused: {} is {} bytes, over the {} byte cap", path.display(), md.len(), IMAGE_MAX_BYTES)); }
    let bytes = fs::read(&p).map_err(|e| format!("{}: {e}", path.display()))?;
    Ok(format!("data:{mime};base64,{}", base64(&bytes)))
}

/// home_image({ path }) -> "data:image/...;base64,..." for a picture under the AC folder's content/; an Err string otherwise.
/// The AC folder is home_scan's (ac.rs root_or_find); with none found, every path is refused.
#[tauri::command]
pub fn home_image(app: tauri::AppHandle, path: String) -> Result<String, String> {
    let root = crate::ac::root_or_find(&crate::data_dir(&app)?, &crate::ac::steam_path)?
        .ok_or_else(|| "refused: no Assetto Corsa folder is known".to_string())?;
    image_data_url(&root, Path::new(&path))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmp(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("t180tb-home-{tag}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }
    fn put(p: &Path, text: &str) { fs::create_dir_all(p.parent().unwrap()).unwrap(); fs::write(p, text).unwrap(); }
    fn ids<T>(v: &[T], f: impl Fn(&T) -> &str) -> Vec<String> { v.iter().map(|x| f(x).to_string()).collect() }
    /// Every path under `d` with its bytes, for the read-only check.
    fn snapshot(d: &Path) -> Vec<(String, Vec<u8>)> {
        let mut out = Vec::new();
        let mut stack = vec![d.to_path_buf()];
        while let Some(p) = stack.pop() {
            for e in fs::read_dir(&p).unwrap().filter_map(|e| e.ok()) {
                let q = e.path();
                if q.is_dir() { out.push((s(&q), Vec::new())); stack.push(q); } else { out.push((s(&q), fs::read(&q).unwrap())); }
            }
        }
        out.sort();
        out
    }

    /// A fake AC folder: three cars (two T-180), and tracks matched each way plus one that is not T-180.
    fn fake_ac(d: &Path) -> PathBuf {
        let ac = d.join("ac");
        let c = ac.join("content").join("cars");
        put(&c.join("mm_t180_mock").join("ui").join("ui_car.json"), r#"{"name":"GRX","brand":"Mach","country":"Japan","class":"race"}"#);
        put(&c.join("mm_t180_mock").join("ui").join("badge.png"), "png");
        put(&c.join("mm_t180_mock").join("skins").join("grx").join("preview.jpg"), "jpg");
        put(&c.join("xx_T180_case").join("ui").join("ui_car.json"), r#"{"name":"Case"}"#);
        put(&c.join("ks_ferrari_f40").join("ui").join("ui_car.json"), r#"{"name":"F40","tags":["t180"]}"#);
        let t = ac.join("content").join("tracks");
        put(&t.join("t180b_demo").join("ui").join("ui_track.json"), r#"{"name":"Demo","country":"Space"}"#);
        put(&t.join("tagonly").join("ui").join("ui_track.json"), r#"{"name":"Tag Only","tags":["circuit","t180"]}"#);
        put(&t.join("testtrack").join("ui").join("ui_track.json"), r#"{"name":"T-180 Test Track"}"#);
        // the brief's TH shape: no top-level ui json, two layouts, the tag only in one layout's json
        put(&t.join("layout_tagged").join("ui").join("full").join("ui_track.json"), r#"{"name":"Tagged (full)","tags":["t180"],"length":"4000"}"#);
        put(&t.join("layout_tagged").join("ui").join("full").join("preview.png"), "png");
        put(&t.join("layout_tagged").join("ui").join("short").join("ui_track.json"), r#"{"name":"Tagged (short)"}"#);
        put(&t.join("pinned_only").join("ui").join("ui_track.json"), r#"{"name":"Plain"}"#);
        put(&t.join("describedonly").join("ui").join("ui_track.json"), r#"{"name":"Described","description":"A simple and easy T-180 circuit."}"#);
        put(&t.join("monza").join("ui").join("ui_track.json"), r#"{"name":"Monza","tags":["circuit"],"description":"A fast circuit in Italy."}"#);
        ac
    }

    #[test]
    // AMENDED (L319, pane E): the rule changed by the chair's L319 order (cars match "by id, the T-180 tag or name in ui_*.json, … a pin
    // list"), so the car with the t180 tag now counts; was cars_are_t180_by_id_only_in_any_case, "a t180 tag on a car does not count"
    fn cars_are_t180_by_id_in_any_case_and_a_t180_tag_counts_too() {
        let d = tmp("cars");
        let sc = scan(Some(&fake_ac(&d)), PINNED_TRACKS, PINNED_CARS);
        let got: Vec<(String, Vec<String>)> = sc.cars.iter().map(|c| (c.id.clone(), c.matched.clone())).collect();
        assert_eq!(got, vec![("ks_ferrari_f40".to_string(), vec!["tag".to_string()]), ("mm_t180_mock".into(), vec!["id".into()]), ("xx_T180_case".into(), vec!["id".into()])]);
        let grx = sc.cars.iter().find(|c| c.id == "mm_t180_mock").unwrap();
        assert_eq!((grx.name.as_deref(), grx.brand.as_deref(), grx.country.as_deref()), (Some("GRX"), Some("Mach"), Some("Japan")));
        assert!(grx.badge.as_deref().unwrap().ends_with("badge.png"));
        assert_eq!(grx.skins.len(), 1);
        assert!(grx.skins[0].preview.is_some() && grx.skins[0].livery.is_none());
    }

    #[test]
    fn tracks_match_by_id_tag_name_or_pin_and_say_why() {
        let d = tmp("tracks");
        let sc = scan(Some(&fake_ac(&d)), &["pinned_only", "layout_tagged"], &[]);
        let got: Vec<(String, Vec<String>)> = sc.tracks.iter().map(|t| (t.id.clone(), t.matched.clone())).collect();
        let want: Vec<(String, Vec<String>)> = [
            ("describedonly", vec!["description"]), ("layout_tagged", vec!["tag", "pin"]), ("pinned_only", vec!["pin"]),
            ("t180b_demo", vec!["id"]), ("tagonly", vec!["tag"]), ("testtrack", vec!["name"]),
        ].iter().map(|(i, m)| (i.to_string(), m.iter().map(|x| x.to_string()).collect())).collect();
        assert_eq!(got, want); // monza names no T-180 anywhere and is not listed
    }

    #[test]
    fn a_track_tagged_only_in_a_layout_is_found_without_a_pin() {
        let d = tmp("th");
        let sc = scan(Some(&fake_ac(&d)), &[], &[]);
        let th = sc.tracks.iter().find(|t| t.id == "layout_tagged").expect("found by the tag in ui/full");
        assert_eq!(th.matched, vec!["tag"]);
        assert_eq!(ids(&th.layouts, |l| &l.id), vec!["full", "short"]);
        let full = &th.layouts[0];
        assert_eq!((full.name.as_deref(), full.length.as_deref()), (Some("Tagged (full)"), Some("4000")));
        assert!(full.preview.is_some() && full.outline.is_none());
        assert!(th.layouts[1].preview.is_none());
        assert_eq!(th.name.as_deref(), Some("Tagged (full)")); // the first layout's name
    }

    /// L319 (E): a fake AC folder for the filter's new rows: no real car or track file, only the folders and ui json the scan reads.
    fn filter_ac(d: &Path) -> PathBuf {
        let ac = d.join("ac");
        let c = ac.join("content").join("cars");
        put(&c.join("xx_t180_a").join("ui").join("ui_car.json"), r#"{"name":"A"}"#);
        put(&c.join("tagged_car").join("ui").join("ui_car.json"), r#"{"name":"Tagged","tags":["race"," T-180 "]}"#);
        put(&c.join("named_car").join("ui").join("ui_car.json"), r#"{"name":"Mach T180 GT"}"#);
        put(&c.join("described_car").join("ui").join("ui_car.json"), r#"{"name":"Described","description":"Made for T-180 tracks."}"#);
        put(&c.join("plain_car").join("ui").join("ui_car.json"), r#"{"name":"Plain","tags":["street"]}"#);
        let t = ac.join("content").join("tracks");
        put(&t.join("stamped").join("ui").join("ui_track.json"), r#"{"name":"Stamped","description":"A road.","tags":["original","t180-track-builder"]}"#);
        put(&t.join("plain").join("ui").join("ui_track.json"), r#"{"name":"Plain","description":"A road.","tags":["original"]}"#);
        ac
    }

    #[test]
    fn a_track_carrying_only_the_builders_export_stamp_is_found_and_says_stamp() {
        let d = tmp("stamp");
        let sc = scan(Some(&filter_ac(&d)), &[], &[]);
        let got: Vec<(String, Vec<String>)> = sc.tracks.iter().map(|t| (t.id.clone(), t.matched.clone())).collect();
        assert_eq!(got, vec![("stamped".to_string(), vec!["stamp".to_string()])]); // "plain" carries no stamp, tag, name or id
    }

    #[test]
    fn cars_match_by_id_the_t180_tag_or_t180_in_the_name_and_not_by_the_description_alone() {
        let d = tmp("carfilter");
        let sc = scan(Some(&filter_ac(&d)), &[], &[]);
        let got: Vec<(String, Vec<String>)> = sc.cars.iter().map(|c| (c.id.clone(), c.matched.clone())).collect();
        assert_eq!(got, vec![("named_car".to_string(), vec!["name".to_string()]), ("tagged_car".into(), vec!["tag".into()]), ("xx_t180_a".into(), vec!["id".into()])]);
    }

    #[test]
    fn a_pinned_car_is_listed_whatever_its_json_says_and_says_pin() {
        let d = tmp("carpin");
        let sc = scan(Some(&filter_ac(&d)), &[], &["PLAIN_CAR"]);
        assert_eq!(sc.cars.iter().find(|c| c.id == "plain_car").map(|c| c.matched.clone()), Some(vec!["pin".to_string()]));
        assert_eq!(sc.cars.len(), 4);
    }

    #[test]
    fn the_stamp_is_the_tag_the_exporter_writes() {
        let js = fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join("..").join("src").join("export").join("fromwords.js")).unwrap();
        assert!(js.contains(&format!("const BUILDER = '{BUILDER_STAMP}';")), "src/export/fromwords.js BUILDER is BUILDER_STAMP");
        assert!(js.contains("tags: ['t180', 'original', BUILDER]"), "and the exporter writes it among a track's tags");
    }

    #[test]
    fn no_ac_root_and_an_empty_root_list_nothing() {
        assert_eq!(scan(None, PINNED_TRACKS, PINNED_CARS), Scan { ac_root: None, cars: vec![], tracks: vec![], cm_found: None });
        let d = tmp("empty");
        let sc = scan(Some(&d), PINNED_TRACKS, PINNED_CARS);
        assert_eq!(sc.ac_root.as_deref(), Some(s(&d).as_str()));
        assert!(sc.cars.is_empty() && sc.tracks.is_empty());
    }

    #[test]
    fn a_missing_ui_json_lists_the_car_by_its_folder() {
        let d = tmp("nojson");
        fs::create_dir_all(d.join("content").join("cars").join("ma_t180_bare")).unwrap();
        let sc = scan(Some(&d), PINNED_TRACKS, PINNED_CARS);
        assert_eq!(sc.cars.len(), 1);
        let c = &sc.cars[0];
        assert_eq!((c.name.clone(), c.json.clone(), c.json_error.clone()), (None, None, None));
    }

    #[test]
    fn a_broken_ui_json_is_read_leniently_or_reported() {
        let d = tmp("broken");
        let c = d.join("content").join("cars");
        // AC's usual faults: a raw tab and newline inside a string, and trailing commas
        put(&c.join("ma_t180_tab").join("ui").join("ui_car.json"), "{\"name\":\"Tab\tCar\",\"description\":\"line\nbreak\",\"tags\":[\"a\",],}");
        put(&c.join("ma_t180_junk").join("ui").join("ui_car.json"), "{\"name\": oops");
        let t = d.join("content").join("tracks");
        put(&t.join("t180b_x").join("ui").join("ui_track.json"), "\u{feff}{\"name\":\"X\",\"tags\":[\"t180\",],}");
        put(&t.join("junktag").join("ui").join("ui_track.json"), "not json at all");
        let sc = scan(Some(&d), PINNED_TRACKS, PINNED_CARS);
        let tab = sc.cars.iter().find(|c| c.id == "ma_t180_tab").unwrap();
        assert_eq!((tab.name.as_deref(), tab.json_error.as_deref()), (Some("Tab Car"), None));
        let junk = sc.cars.iter().find(|c| c.id == "ma_t180_junk").unwrap();
        assert!(junk.name.is_none());
        assert!(junk.json_error.as_deref().unwrap().contains("not json"), "{:?}", junk.json_error);
        assert_eq!(ids(&sc.tracks, |t| &t.id), vec!["t180b_x"]); // a junk json with no t180 id is not listed
        assert_eq!(sc.tracks[0].layouts[0].name.as_deref(), Some("X"));
        assert_eq!(sc.tracks[0].matched, vec!["id", "tag"]);
    }

    #[test]
    fn a_comma_inside_a_string_is_kept() {
        assert_eq!(lenient(r#"{"a":"x, ]","b":[1,],}"#), r#"{"a":"x, ]","b":[1]}"#);
        assert_eq!(lenient(r#"{"a":"q\",}"}"#), r#"{"a":"q\",}"}"#);
    }

    #[test]
    fn media_lists_replays_with_their_category_and_screenshots_newest_first() {
        let d = tmp("media");
        let docs = d.join("Assetto Corsa");
        put(&docs.join("replay").join("race one.acreplay"), "12345");
        put(&docs.join("replay").join("notes.txt"), "x");
        put(&docs.join("replay").join("temp").join("auto.acreplay"), "1");
        put(&docs.join("screens").join("Screenshot_a.jpg"), "jj");
        put(&docs.join("screens").join("b.PNG"), "p");
        put(&docs.join("screens").join("c.txt"), "t");
        let old = std::time::SystemTime::now() - std::time::Duration::from_secs(3600);
        fs::File::options().write(true).open(docs.join("screens").join("b.PNG")).unwrap().set_modified(old).unwrap();
        let m = media(&docs);
        let mut r: Vec<(String, Option<String>, u64)> = m.replays.iter().map(|f| (f.name.clone(), f.category.clone(), f.size)).collect();
        r.sort();
        assert_eq!(r, vec![("auto".into(), Some("temp".into()), 1), ("race one".into(), None, 5)]);
        assert_eq!(ids(&m.screenshots, |f| &f.name), vec!["Screenshot_a", "b"]); // newest first; the .txt is not listed
        assert!(m.screenshots.iter().all(|f| f.mtime > 0));
    }

    #[test]
    fn missing_media_folders_give_empty_lists() {
        let d = tmp("nomedia");
        assert_eq!(media(&d.join("Assetto Corsa")), Media { replays: vec![], screenshots: vec![] });
    }

    #[test]
    fn a_scan_and_a_media_read_change_nothing() {
        let d = tmp("ro");
        let ac = fake_ac(&d);
        put(&d.join("docs").join("replay").join("r.acreplay"), "r");
        let before = snapshot(&d);
        let _ = scan(Some(&ac), PINNED_TRACKS, PINNED_CARS);
        let _ = media(&d.join("docs"));
        assert_eq!(snapshot(&d), before);
    }

    /// An AC folder with one picture inside content/ and one beside content/ (inside the root, outside content).
    fn image_tree(d: &Path) -> PathBuf {
        let ac = d.join("ac");
        put(&ac.join("content").join("cars").join("mm_t180_mock").join("skins").join("grx").join("preview.jpg"), "Man");
        put(&ac.join("secret.png"), "S");
        put(&d.join("elsewhere").join("x.png"), "X");
        ac
    }

    #[test]
    fn base64_matches_the_standard_alphabet_and_padding() {
        assert_eq!((base64(b""), base64(b"M"), base64(b"Ma"), base64(b"Man")), ("".into(), "TQ==".into(), "TWE=".into(), "TWFu".into()));
        assert_eq!(base64(&[0xfb, 0xff, 0xfe]), "+//+");
    }

    #[test]
    fn home_image_answers_a_picture_inside_content() {
        let d = tmp("img-ok");
        let ac = image_tree(&d);
        let p = ac.join("content").join("cars").join("mm_t180_mock").join("skins").join("grx").join("preview.jpg");
        assert_eq!(image_data_url(&ac, &p).unwrap(), "data:image/jpeg;base64,TWFu");
    }

    #[test]
    fn home_image_refuses_a_dotdot_escape_from_content() {
        let d = tmp("img-dotdot");
        let ac = image_tree(&d);
        let p = ac.join("content").join("cars").join("..").join("..").join("secret.png"); // the file exists, beside content/
        let e = image_data_url(&ac, &p).unwrap_err();
        assert!(e.starts_with("refused:") && e.contains("not inside"), "{e}");
    }

    #[test]
    fn home_image_refuses_a_file_outside_the_ac_folder() {
        let d = tmp("img-outside");
        let ac = image_tree(&d);
        let e = image_data_url(&ac, &d.join("elsewhere").join("x.png")).unwrap_err();
        assert!(e.starts_with("refused:") && e.contains("not inside"), "{e}");
        let e = image_data_url(&ac, &ac.join("secret.png")).unwrap_err(); // inside the root, still not content/
        assert!(e.contains("not inside"), "{e}");
    }

    #[test]
    fn home_image_says_a_missing_file_is_missing() {
        let d = tmp("img-missing");
        let ac = image_tree(&d);
        let e = image_data_url(&ac, &ac.join("content").join("cars").join("nope.png")).unwrap_err();
        assert!(e.starts_with("no such picture"), "{e}");
        let e = image_data_url(&d.join("no-ac"), &ac.join("secret.png")).unwrap_err(); // a root with no content folder
        assert!(e.contains("no content folder"), "{e}");
    }

    #[test]
    fn home_image_refuses_a_folder_a_non_picture_and_an_oversized_file() {
        let d = tmp("img-kinds");
        let ac = image_tree(&d);
        let c = ac.join("content");
        assert!(image_data_url(&ac, &c.join("cars")).unwrap_err().contains("not a file"));
        put(&c.join("cars").join("ui_car.json"), "{}");
        assert!(image_data_url(&ac, &c.join("cars").join("ui_car.json")).unwrap_err().contains("not a png"));
        let big = c.join("cars").join("big.png");
        fs::File::create(&big).unwrap().set_len(IMAGE_MAX_BYTES + 1).unwrap();
        assert!(image_data_url(&ac, &big).unwrap_err().contains("over the"));
        fs::File::options().write(true).open(&big).unwrap().set_len(IMAGE_MAX_BYTES).unwrap();
        assert!(image_data_url(&ac, &big).unwrap().starts_with("data:image/png;base64,"), "exactly the cap is allowed");
    }

    #[test]
    fn a_proto_is_listed_and_marked_and_a_copy_of_it_or_a_car_with_only_half_of_the_rule_is_not() {
        let d = tmp("protos"); let c = d.join("content").join("cars");
        let car = |id: &str, json: &str| put(&c.join(id).join("ui").join("ui_car.json"), json);
        car("aa_proto_one", r#"{"name":"One","tags":["race","WRL"]}"#);
        car("aa_proto_one_d1", r#"{"name":"One again","tags":["race"," wrl "]}"#);
        car("aa_proto_one_active", r#"{"name":"One, active","tags":["WRL"]}"#);
        car("bb_proto_says", r#"{"name":"A T-180 before its time","tags":["WRL"]}"#);
        car("cc_t180_proto", r#"{"name":"Mine","tags":["WRL"]}"#);
        car("dd_proto_gt", r#"{"name":"Proto GT","tags":["race"]}"#);         // no tag
        car("ee_prototype", r#"{"name":"Prototype","tags":["WRL"]}"#);         // not the whole word
        car("ff_sports", r#"{"name":"Sports Proto","tags":["WRL"]}"#);         // the word in its name only
        car("gg_proto_junk", r##"{"tags": ["WRL""##);                           // cannot be read, so nothing says it is one
        fs::create_dir_all(c.join("hh_proto_bare")).unwrap();
        let got: Vec<(String, bool)> = scan(Some(&d), &[], &[]).cars.iter().map(|c| (c.id.clone(), c.proto)).collect();
        assert_eq!(got, vec![("aa_proto_one".to_string(), true), ("aa_proto_one_active".into(), true), ("bb_proto_says".into(), true), ("cc_t180_proto".into(), false)]);
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn the_beginners_car_is_listed_as_its_own_kind_and_never_as_a_t180_or_a_proto() {
        let d = tmp("novice"); let c = d.join("content").join("cars");
        let car = |id: &str, json: &str| put(&c.join(id).join("ui").join("ui_car.json"), json);
        car("aa_s125", r#"{"name":"Sports-125","tags":["awd","WRL"]}"#);
        car("bb_S125_club", r#"{"name":"Sports-125 Club","tags":[" wrl "]}"#);
        car("cc_t180_a", r#"{"name":"Mine","tags":["WRL"]}"#);
        car("dd_s125", r#"{"name":"Scooter 125","tags":["street"]}"#);         // no tag
        car("ee_s1250", r#"{"name":"S1250","tags":["WRL"]}"#);                 // not the whole part
        car("ff_t180_s125", r#"{"name":"Both","tags":["WRL"]}"#);              // t180 in its id: a T-180 whatever else it says
        car("gg_proto_s125", r#"{"name":"Early","tags":["WRL"]}"#);            // a proto first
        car("hh_s125_junk", r##"{"tags": ["WRL""##);
        let got: Vec<(String, bool, bool)> = scan(Some(&d), &[], &[]).cars.iter().map(|c| (c.id.clone(), c.novice, c.proto)).collect();
        assert_eq!(got, vec![("aa_s125".to_string(), true, false), ("bb_S125_club".into(), true, false), ("cc_t180_a".into(), false, false), ("ff_t180_s125".into(), false, false), ("gg_proto_s125".into(), false, true)]);
        let _ = fs::remove_dir_all(&d);
    }

    /// Not run by default: reads a REAL AC folder and Documents\Assetto Corsa named by T180_HOME_PROBE_AC / T180_HOME_PROBE_DOCS and
    /// prints what Home would show. Read only. `cargo test --lib home::tests::probe -- --ignored --nocapture`.
    #[test]
    #[ignore]
    fn probe() {
        let ac = std::env::var_os("T180_HOME_PROBE_AC").map(PathBuf::from);
        let sc = scan(ac.as_deref(), PINNED_TRACKS, PINNED_CARS);
        let (protos, cars): (Vec<Car>, Vec<Car>) = sc.cars.iter().cloned().partition(|c| c.proto);
        println!("cars {}: {:?}", cars.len(), ids(&cars, |c| &c.id));
        println!("protos {}: {:?}", protos.len(), ids(&protos, |c| &c.id));
        for c in &sc.cars { if c.json_error.is_some() || c.name.is_none() { println!("  car {} name={:?} err={:?}", c.id, c.name, c.json_error); } }
        println!("tracks {}:", sc.tracks.len());
        for t in &sc.tracks {
            println!("  {} {:?} layouts={:?}", t.id, t.matched, ids(&t.layouts, |l| &l.id));
            for l in &t.layouts { if let Some(e) = &l.json_error { println!("    layout {:?} json error: {}", l.id, e.rsplit(": ").next().unwrap_or(e)); } }
        }
        if let Some(docs) = std::env::var_os("T180_HOME_PROBE_DOCS") {
            let m = media(Path::new(&docs));
            println!("replays {} (temp {}), screenshots {}", m.replays.len(), m.replays.iter().filter(|r| r.category.is_some()).count(), m.screenshots.len());
        }
    }
}
