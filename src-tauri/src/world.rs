// world.rs (L319 A): the NATIVE READ behind the hub's world (app/home/world/). The world shows the player's own T-180 cars, read at run time from
// their AC folder; the hub ships none. READ ONLY: nothing here writes, moves or creates anything anywhere.
//
//   world_car(path)  -> { kn5, skins: { <skin id>: [<file>, ...] } }: a car folder home_scan named (its `path`), its one car kn5 (the folder's .kn5 that
//                       is not collider.kn5: an "_active" folder names its kn5 after the base car, so the name is not the folder's) and each skin's
//                       files: its pictures (dds, png, jpg, jpeg), t180_stickers.kn5, the graphics Paint laid on the car, and its ext_config.ini, how its paint shines; every path absolute and canonical. A skin file replaces the kn5's texture of the same name.
//   world_read(path) -> the file's bytes, raw (tauri::ipc::Response): ONLY a file world_car could have named, the car kn5, or a picture, the graphics' model or the ini directly in
//                       skins/<id>/, whose canonical path lies under <AC root>/content/cars/<one folder>/, that folder a T-180 car or a proto by the
//                       scan's own test (home.rs read_car; L320 E), up to READ_MAX_BYTES. A network path is refused before it is looked up. Anything else is
//                       refused with an Err string that says why. Off the page's thread: a car's kn5 is up to about 110 MB (D, 2026-12-09).
//                       L361 turbine: also the car's extension\car_coordinates.lua (its turbines, exhausts and flame; themes/turbine.js reads it),
//                       and its sound bank, the .bank named as the car's folder directly in its sfx\ (sound/voice.js reads it, in pieces),
//                       and its ui\ui_car.json, what it says of itself: its engine's kind, for its start (sound/). Its packed data.acd is never read.
//   world_read(path, maxSide) -> as above, a DDS then made at most maxSide a side before it crosses (shrink_dds, L321: a car not chosen wears it).
//   world_read(path, from, len) -> one PIECE of that file, under the same checks: PIECE_MAGIC, the file's whole length (u64, little-endian), then its
//                       bytes from `from`, at most `len` of them (read_piece). The page takes a big file this way, so no one answer holds its thread long.
//
// The AC folder is home_scan's (ac.rs root_or_find); with none known, every path is refused.

use std::fs;
use std::path::{Path, PathBuf};

pub const READ_MAX_BYTES: u64 = 512 * 1024 * 1024;
/// The most bytes of a file one piece may ask for.
pub const PIECE_MAX_BYTES: u64 = 16 * 1024 * 1024;
/// What a piece begins with, so the page can tell it from a whole file: no dds, png, jpg, kn5 or lua file starts with these bytes (world.js has the same).
const PIECE_MAGIC: &[u8; 8] = b"\0T180pc\0";
const PICTURE_EXT: &[&str] = &["dds", "png", "jpg", "jpeg"];
/// The one model a skin may hold: the graphics Paint laid on the car (src/paint/skin/stickers.js).
pub(crate) const STICKERS: &str = "t180_stickers.kn5";
/// A file directly in skins/<id>/ that the world reads: a picture, STICKERS, or the ext_config.ini that says how the paint shines (app/home/world/skinfinish.js).
fn of_skin(p: &Path) -> bool { PICTURE_EXT.contains(&ext_of(p).as_str()) || p.file_name().and_then(|n| n.to_str()).map(|n| n == STICKERS || n.eq_ignore_ascii_case("ext_config.ini")).unwrap_or(false) }

#[derive(serde::Serialize, Debug, PartialEq)]
pub struct CarFiles { pub kn5: String, pub skins: std::collections::BTreeMap<String, Vec<String>> }

fn ext_of(p: &Path) -> String { p.extension().and_then(|e| e.to_str()).unwrap_or("").to_ascii_lowercase() }
fn is_car_kn5(p: &Path) -> bool {
    ext_of(p) == "kn5" && !p.file_name().and_then(|n| n.to_str()).map(|n| n.eq_ignore_ascii_case("collider.kn5")).unwrap_or(true)
}
fn s(p: &Path) -> String { p.to_string_lossy().into_owned() }

/// The canonical <root>/content/cars, or why not.
pub(crate) fn cars_dir(root: &Path) -> Result<PathBuf, String> {
    fs::canonicalize(root.join("content").join("cars")).map_err(|e| format!("refused: the AC folder has no content\\cars ({e})"))
}

/// A car folder's canonical path, refused unless it is one folder directly under <root>/content/cars.
pub(crate) fn car_dir(cars: &Path, path: &Path) -> Result<PathBuf, String> {
    let d = fs::canonicalize(path).map_err(|e| format!("refused: {}: {e}", path.display()))?;
    if d.parent() != Some(cars) || !d.is_dir() { return Err(format!("refused: {} is not a car folder of the AC folder", path.display())); }
    Ok(d)
}

/// The one car kn5 of a car folder.
pub(crate) fn car_kn5(dir: &Path) -> Result<PathBuf, String> {
    let mut kn5s: Vec<PathBuf> = fs::read_dir(dir).map_err(|e| format!("{}: {e}", dir.display()))?
        .filter_map(|e| e.ok()).map(|e| e.path()).filter(|p| p.is_file() && is_car_kn5(p)).collect();
    if kn5s.len() != 1 { return Err(format!("{}: {} car kn5 files (one is read: the folder's .kn5 that is not collider.kn5)", dir.display(), kn5s.len())); }
    Ok(kn5s.remove(0))
}
/// world_car's answer for one car folder: its one car kn5, and each skin's picture files, sorted.
pub fn car_files(root: &Path, path: &Path) -> Result<CarFiles, String> {
    let dir = car_dir(&cars_dir(root)?, path)?;
    let kn5 = car_kn5(&dir)?;
    let mut skins = std::collections::BTreeMap::new();
    if let Ok(rd) = fs::read_dir(dir.join("skins")) {
        for e in rd.filter_map(|e| e.ok()) {
            let sd = e.path(); if !sd.is_dir() { continue; }
            let Some(id) = sd.file_name().and_then(|n| n.to_str()).map(|n| n.to_string()) else { continue };
            let mut files: Vec<String> = fs::read_dir(&sd).map(|rd| rd.filter_map(|e| e.ok()).map(|e| e.path())
                .filter(|p| p.is_file() && of_skin(p)).map(|p| s(&p)).collect()).unwrap_or_default();
            files.sort();
            skins.insert(id, files);
        }
    }
    Ok(CarFiles { kn5: s(&kn5), skins })
}

/// The file world_read may hand over, or why not: the car kn5 of a car folder, a picture or the ext_config.ini directly in one of its skins/<id>/, or its
/// extension/car_coordinates.lua (L361 turbine), its own sound bank, sfx/<the car folder's name>.bank, or its ui/ui_car.json.
pub fn readable(root: &Path, path: &Path) -> Result<PathBuf, String> {
    not_remote(path)?;
    let cars = cars_dir(root)?;
    let p = fs::canonicalize(path).map_err(|e| format!("refused: {}: {e}", path.display()))?;
    if !p.starts_with(&cars) { return Err(format!("refused: {} is not inside the AC folder's content\\cars", path.display())); }
    let md = fs::metadata(&p).map_err(|e| format!("refused: {}: {e}", path.display()))?;
    if !md.is_file() { return Err(format!("refused: {} is not a file", path.display())); }
    let depth = p.strip_prefix(&cars).map(|r| r.components().count()).unwrap_or(0);
    let parent_is = |name: &str, up: usize| p.ancestors().nth(up).and_then(|a| a.file_name()).and_then(|n| n.to_str()).map(|n| n.eq_ignore_ascii_case(name)).unwrap_or(false);
    let coords = depth == 3 && parent_is("extension", 1) && p.file_name().and_then(|n| n.to_str()).map(|n| n.eq_ignore_ascii_case("car_coordinates.lua")).unwrap_or(false);
    let bank = depth == 3 && parent_is("sfx", 1) && ext_of(&p) == "bank"
        && match (p.file_stem(), p.ancestors().nth(2).and_then(|c| c.file_name())) { (Some(a), Some(b)) => a.eq_ignore_ascii_case(b), _ => false };
    let words = depth == 3 && parent_is("ui", 1) && p.file_name().and_then(|n| n.to_str()).map(|n| n.eq_ignore_ascii_case("ui_car.json")).unwrap_or(false);
    let ok = (depth == 2 && is_car_kn5(&p)) || (depth == 4 && parent_is("skins", 2) && of_skin(&p)) || coords || bank || words;
    if !ok { return Err(format!("refused: {} is not a car's kn5, a skin's picture, graphics or ext_config.ini, its extension\\car_coordinates.lua, its own sound bank or its ui\\ui_car.json", path.display())); }
    let car = p.ancestors().find(|a| a.parent() == Some(cars.as_path()));
    let t180 = car.and_then(|c| c.file_name().and_then(|n| n.to_str()).map(|id| crate::home::read_car(c, id, crate::home::PINNED_CARS).is_some()));
    if t180 != Some(true) { return Err(format!("refused: {} is not a T-180 car's file, nor a proto's (the scan's test, home.rs read_car)", path.display())); }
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

pub(crate) fn ac_root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    crate::ac::root_or_find(&crate::data_dir(app)?, &crate::ac::steam_path)?.ok_or_else(|| "refused: no Assetto Corsa folder is known".to_string())
}

#[tauri::command]
pub fn world_car(app: tauri::AppHandle, path: String) -> Result<CarFiles, String> { car_files(&ac_root(&app)?, Path::new(&path)) }

/// SMALL SKINS (L321): a DDS made no wider or taller than `max_side` before it crosses to the page, so a car that is not chosen costs a fraction of
/// its skin's bytes (a T-180 skin picture on D is 4096 x 4096 x 32-bit with no mips: 67.1 MB, ~280 ms over IPC, L320 ipc). The layout is Microsoft's
/// DDS_HEADER (+ DDS_HEADER_DXT10), as ddstex.js readDds reads it:
///   - a file that stores its mips is cut to its first level inside the side, with the levels after it, as stored (any format the world reads);
///   - an uncompressed 24- or 32-bit file whose channels are whole bytes, with no such level, is box-averaged (a power-of-two factor, each byte
///     channel the rounded mean of its block) to one level;
///   - anything else (block-compressed with no small level stored, packed channels, a cut-short or unknown file, a png or jpg) is left as it is.
pub fn shrink_dds(b: Vec<u8>, max_side: u32) -> Vec<u8> {
    if b.len() < 128 || &b[0..4] != b"DDS " || max_side == 0 { return b; }
    let at = |o: usize| u32::from_le_bytes([b[o], b[o + 1], b[o + 2], b[o + 3]]);
    let (flags, h, w, pf) = (at(8), at(12), at(16), at(80));
    if w == 0 || h == 0 || (w <= max_side && h <= max_side) { return b; }
    let claimed = if flags & 0x20000 != 0 { at(28).max(1) } else { 1 };
    // (header bytes, bytes per 4x4 block or 0, bytes per texel or 0, channels are whole bytes)
    let (head, block, texel, bytewise) = if pf & 0x4 != 0 {
        match &b[84..88] {
            b"DX10" => {
                if b.len() < 148 || at(132) != 3 || at(136) & 0x4 != 0 || at(140) != 1 { return b; }
                match at(128) { 70..=72 => (148, 8, 0, false), 73..=78 | 97..=99 => (148, 16, 0, false), 27..=29 | 87 | 88 | 90..=93 => (148, 0, 4, true), _ => return b }
            }
            b"DXT1" => (128, 8, 0, false),
            b"DXT3" | b"DXT5" => (128, 16, 0, false),
            _ => return b,
        }
    } else {
        let bits = at(88);
        if bits != 32 && bits != 24 { return b; }
        let masks = [at(92), at(96), at(100), if pf & 0x1 != 0 { at(104) } else { 0 }];
        (128, 0, bits as usize / 8, masks.iter().all(|m| [0, 0xff, 0xff00, 0xff0000, 0xff00_0000].contains(m)))
    };
    let size = |w: u32, h: u32| if block > 0 { w.div_ceil(4) as usize * h.div_ceil(4) as usize * block } else { w as usize * h as usize * texel };
    let level0 = size(w, h);
    if head + level0 > b.len() { return b; }
    let mut out_head = b[..head].to_vec();
    let mut set = |o: usize, v: u32| out_head[o..o + 4].copy_from_slice(&v.to_le_bytes());
    // a stored level inside the side: cut there
    let (mut o, mut lw, mut lh) = (head, w, h);
    for k in 0..claimed {
        if o + size(lw, lh) > b.len() { break; }
        if lw <= max_side && lh <= max_side {
            set(16, lw); set(12, lh); set(28, claimed - k);
            if flags & 0x8 != 0 && texel > 0 { set(20, lw * texel as u32); }
            if flags & 0x80000 != 0 && block > 0 { set(20, size(lw, lh) as u32); }
            return [out_head, b[o..].to_vec()].concat();
        }
        o += size(lw, lh); lw = (lw / 2).max(1); lh = (lh / 2).max(1);
    }
    // none stored: an uncompressed whole-byte file is averaged down
    if texel == 0 || !bytewise { return b; }
    let mut s = 0; while (w >> s).max(1) > max_side || (h >> s).max(1) > max_side { s += 1; }
    let (f, w2, h2) = (1usize << s, (w >> s).max(1) as usize, (h >> s).max(1) as usize);
    let (wu, hu, src) = (w as usize, h as usize, &b[head..head + level0]);
    let mut data = vec![0u8; w2 * h2 * texel];
    let mut sum = vec![0u32; texel];
    for y in 0..h2 {
        for x in 0..w2 {
            sum.iter_mut().for_each(|v| *v = 0);
            let (y0, y1, x0, x1) = (y * f, ((y + 1) * f).min(hu), x * f, ((x + 1) * f).min(wu));
            for sy in y0..y1 { let row = &src[(sy * wu + x0) * texel..(sy * wu + x1) * texel]; for (i, v) in row.iter().enumerate() { sum[i % texel] += *v as u32; } }
            let n = ((y1 - y0) * (x1 - x0)) as u32;
            for c in 0..texel { data[(y * w2 + x) * texel + c] = ((sum[c] + n / 2) / n) as u8; }
        }
    }
    set(16, w2 as u32); set(12, h2 as u32); if flags & 0x20000 != 0 { set(28, 1); }
    if flags & 0x8 != 0 { set(20, (w2 * texel) as u32); }
    [out_head, data].concat()
}

/// One piece of a file `readable` has passed: PIECE_MAGIC, the file's whole length, then its bytes from `from`, at most `len`, cut at the file's end.
/// Only that range is read. `from` at the very end gives a piece with no bytes (an empty file's only one); past it is refused.
pub fn read_piece(p: &Path, from: u64, len: u64) -> Result<Vec<u8>, String> {
    use std::io::{Read, Seek, SeekFrom};
    if len == 0 || len > PIECE_MAX_BYTES { return Err(format!("refused: a piece of {len} bytes of {} (a piece is 1 to {PIECE_MAX_BYTES} bytes)", p.display())); }
    let why = |e: std::io::Error| format!("{}: {e}", p.display());
    let mut f = fs::File::open(p).map_err(why)?;
    let total = f.metadata().map_err(why)?.len();
    if from > total { return Err(format!("refused: a piece from byte {from} is past the end of {} ({total} bytes)", p.display())); }
    let n = len.min(total - from) as usize;   // at most PIECE_MAX_BYTES
    let mut out = Vec::with_capacity(16 + n);
    out.extend_from_slice(PIECE_MAGIC); out.extend_from_slice(&total.to_le_bytes()); out.resize(16 + n, 0);
    f.seek(SeekFrom::Start(from)).map_err(why)?;
    f.read_exact(&mut out[16..]).map_err(why)?;
    Ok(out)
}

#[tauri::command]
pub async fn world_read(app: tauri::AppHandle, path: String, max_side: Option<u32>, from: Option<u64>, len: Option<u64>) -> Result<tauri::ipc::Response, String> {
    let root = ac_root(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        let p = readable(&root, Path::new(&path))?;
        if let Some(from) = from {
            if max_side.is_some() { return Err(format!("refused: {} is asked for both in pieces and made smaller (a smaller picture comes whole)", p.display())); }
            let len = len.ok_or_else(|| format!("refused: a piece of {} needs a length", p.display()))?;
            return read_piece(&p, from, len).map(tauri::ipc::Response::new);
        }
        fs::read(&p).map(|b| match max_side { Some(m) => shrink_dds(b, m), None => b }).map(tauri::ipc::Response::new).map_err(|e| format!("{}: {e}", p.display()))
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
    fn a_skins_ext_config_ini_is_listed_and_readable_and_no_other() {
        let d = tmp("finish"); let ac = fake(&d); let car = ac.join("content").join("cars").join("t180_x_active"); let ini = car.join("skins").join("red").join("ext_config.ini");
        put(&ini, b"[X]"); put(&car.join("skins").join("red").join("skin.ini"), b"[X]"); put(&car.join("ext_config.ini"), b"[X]"); put(&car.join("skins").join("red").join("sub").join("ext_config.ini"), b"[X]");
        assert!(car_files(&ac, &car).unwrap().skins["red"].contains(&canon(ini.clone())));
        assert!(readable(&ac, &ini).is_ok());
        for bad in [car.join("skins").join("red").join("skin.ini"), car.join("ext_config.ini"), car.join("skins").join("red").join("sub").join("ext_config.ini")] { assert!(readable(&ac, &bad).unwrap_err().starts_with("refused:"), "{}", bad.display()); }
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn the_graphics_of_a_skin_are_listed_and_readable_and_no_other_model_is() {
        let d = tmp("graphics"); let ac = fake(&d); let car = ac.join("content").join("cars").join("t180_x_active"); let red = car.join("skins").join("red"); let own = red.join(STICKERS);
        put(&own, b"k"); let others = [red.join("other.kn5"), red.join("sub").join(STICKERS), car.join("skins").join(STICKERS), car.join("ui").join(STICKERS), ac.join("content").join("tracks").join("t").join(STICKERS)];
        for p in &others { put(p, b"k"); }
        let f = car_files(&ac, &car).unwrap(); assert_eq!(f.kn5, canon(car.join("t180_x.kn5"))); assert!(f.skins["red"].contains(&canon(own.clone()))); assert!(!f.skins["red"].iter().any(|p| p.ends_with("other.kn5")));
        assert!(readable(&ac, &own).is_ok()); for bad in &others { assert!(readable(&ac, bad).unwrap_err().starts_with("refused:"), "{}", bad.display()); }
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
    fn a_cars_extension_car_coordinates_lua_is_readable_and_nothing_else_beside_it() {
        // L361 turbine: where a T-180's turbines and exhausts are (the mod's own graphics.lua places its plumes from it)
        let d = tmp("coords"); let ac = fake(&d); let car = ac.join("content").join("cars").join("t180_x_active");
        put(&car.join("extension").join("car_coordinates.lua"), b"return {}");
        put(&car.join("extension").join("ext_config.ini"), b"[X]");
        put(&car.join("extension").join("graphics.lua"), b"--");
        put(&car.join("car_coordinates.lua"), b"--");
        put(&car.join("skins").join("red").join("car_coordinates.lua"), b"--");
        put(&car.join("extension").join("sub").join("car_coordinates.lua"), b"--");
        put(&ac.join("content").join("tracks").join("t").join("extension").join("car_coordinates.lua"), b"--");
        assert!(readable(&ac, &car.join("extension").join("car_coordinates.lua")).is_ok());
        for bad in [car.join("extension").join("ext_config.ini"), car.join("extension").join("graphics.lua"), car.join("car_coordinates.lua"),
                    car.join("skins").join("red").join("car_coordinates.lua"), car.join("extension").join("sub").join("car_coordinates.lua"),
                    ac.join("content").join("tracks").join("t").join("extension").join("car_coordinates.lua"), car.join("extension")] {
            let e = readable(&ac, &bad).unwrap_err();
            assert!(e.starts_with("refused:"), "{} gave {e}", bad.display());
        }
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_cars_own_sound_bank_is_readable_and_no_other_sound_file() {
        let d = tmp("bank"); let ac = fake(&d); let car = ac.join("content").join("cars").join("t180_x_active"); let other = ac.join("content").join("cars").join("plain_car");
        let good = car.join("sfx").join("t180_x_active.bank"); put(&good, b"RIFF bank");
        let bads = [car.join("sfx").join("other.bank"), car.join("sfx").join("GUIDs.txt"), car.join("sfx").join("t180_x_active.wav"), car.join("t180_x_active.bank"),
                    car.join("sfx").join("sub").join("t180_x_active.bank"), car.join("skins").join("red").join("t180_x_active.bank"), other.join("sfx").join("plain_car.bank"),
                    ac.join("content").join("sfx").join("common.bank"), ac.join("content").join("tracks").join("t").join("sfx").join("t.bank")];
        for b in &bads { put(b, b"x"); }
        assert!(readable(&ac, &good).is_ok());
        for bad in bads.iter().chain([car.join("sfx")].iter()) {
            let e = readable(&ac, bad).unwrap_err();
            assert!(e.starts_with("refused:"), "{} gave {e}", bad.display());
        }
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_cars_own_words_are_readable_and_its_packed_data_is_not() {
        let d = tmp("words"); let ac = fake(&d); let car = ac.join("content").join("cars").join("t180_x_active"); let other = ac.join("content").join("cars").join("plain_car");
        let good = car.join("ui").join("ui_car.json"); put(&good, b"{}");
        let bads = [car.join("data.acd"), car.join("ui").join("data.acd"), car.join("ui").join("other.json"), car.join("ui_car.json"), car.join("ui").join("sub").join("ui_car.json"),
                    car.join("skins").join("red").join("ui_car.json"), other.join("ui").join("ui_car.json"), ac.join("content").join("tracks").join("t").join("ui").join("ui_car.json")];
        for b in &bads { put(b, b"x"); }
        assert!(readable(&ac, &good).is_ok());
        for bad in bads.iter().chain([car.join("ui")].iter()) {
            let e = readable(&ac, bad).unwrap_err();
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
        // and a proto, by the scan's own rule for one; a car that is only called so stays shut
        for (id, json, open) in [("aa_proto_one", r#"{"name":"One","tags":["WRL"]}"#, true), ("bb_proto_gt", r#"{"name":"Proto GT","tags":["race"]}"#, false)] {
            let car = cars.join(id); put(&car.join("car.kn5"), b"kn5"); put(&car.join("ui").join("ui_car.json"), json.as_bytes());
            assert_eq!(readable(&ac, &car.join("car.kn5")).is_ok(), open, "{id}");
        }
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

    // ---- shrink_dds (L321): DDS files made in memory, laid out as Microsoft's DDS_HEADER (and ddstex.js readDds) read them ----
    fn le(b: &[u8], o: usize) -> u32 { u32::from_le_bytes([b[o], b[o + 1], b[o + 2], b[o + 3]]) }
    /// A DDS header: `fourcc` Some for a compressed one (pixel-format flag 0x4), else `bits` with `masks`; `mips` Some(n) sets the mip-count flag.
    fn dds_head(w: u32, h: u32, mips: Option<u32>, fourcc: Option<&[u8; 4]>, bits: u32, masks: [u32; 4], dx10: Option<u32>) -> Vec<u8> {
        let mut b = vec![0u8; if dx10.is_some() { 148 } else { 128 }];
        let put = |b: &mut Vec<u8>, o: usize, v: u32| b[o..o + 4].copy_from_slice(&v.to_le_bytes());
        b[0..4].copy_from_slice(b"DDS "); put(&mut b, 4, 124);
        put(&mut b, 8, 0x1007 | if mips.is_some() { 0x20000 } else { 0 }); put(&mut b, 12, h); put(&mut b, 16, w); put(&mut b, 28, mips.unwrap_or(0));
        put(&mut b, 76, 32);
        match (dx10, fourcc) {
            (Some(dxgi), _) => { put(&mut b, 80, 0x4); b[84..88].copy_from_slice(b"DX10"); put(&mut b, 128, dxgi); put(&mut b, 132, 3); put(&mut b, 136, 0); put(&mut b, 140, 1); }
            (None, Some(cc)) => { put(&mut b, 80, 0x4); b[84..88].copy_from_slice(cc); }
            (None, None) => { put(&mut b, 80, 0x40 | if masks[3] != 0 { 0x1 } else { 0 }); put(&mut b, 88, bits); for (k, m) in masks.iter().enumerate() { put(&mut b, 92 + 4 * k, *m); } }
        }
        b
    }
    const ARGB: [u32; 4] = [0xff0000, 0xff00, 0xff, 0xff000000];

    #[test]
    fn a_large_32_bit_dds_with_one_level_is_box_averaged_to_the_side_asked_for() {
        // 8x8 texels, each byte k of texel (x, y) = 10*x + y + k; shrunk to 4 a side: each 2x2 block's bytes averaged, rounded
        let mut b = dds_head(8, 8, None, None, 32, ARGB, None);
        for y in 0..8u32 { for x in 0..8u32 { for k in 0..4u32 { b.push((10 * x + y + k) as u8); } } }
        let out = shrink_dds(b, 4);
        assert_eq!((le(&out, 16), le(&out, 12), out.len()), (4, 4, 128 + 4 * 4 * 4), "width, height, header + 4x4 texels");
        assert_eq!(&out[0..4], b"DDS "); assert_eq!(le(&out, 88), 32); assert_eq!(le(&out, 92), 0xff0000, "the pixel format is kept");
        for y in 0..4usize { for x in 0..4usize { for k in 0..4usize {
            // the mean of 10*{2x, 2x+1} + {2y, 2y+1} + k is 20x + 5 + 2y + k + 0.5, rounded half up
            assert_eq!(out[128 + (y * 4 + x) * 4 + k] as usize, 20 * x + 5 + 2 * y + k + 1, "texel ({x},{y}) byte {k}");
        } } }
    }

    #[test]
    fn a_dds_with_stored_mips_is_cut_to_its_first_level_inside_the_side_and_keeps_the_rest() {
        // DXT1 16x16 with all 5 levels (16, 8, 4, 2, 1: 128, 32, 8, 8, 8 bytes), each level's bytes its own number
        let mut b = dds_head(16, 16, Some(5), Some(b"DXT1"), 0, [0; 4], None);
        for (lv, n) in [128usize, 32, 8, 8, 8].iter().enumerate() { b.extend(std::iter::repeat(lv as u8).take(*n)); }
        let out = shrink_dds(b, 4);
        assert_eq!((le(&out, 16), le(&out, 12), le(&out, 28)), (4, 4, 3), "4x4, three levels left");
        assert_eq!(&out[128..], &[[2u8; 8], [3; 8], [4; 8]].concat()[..], "levels 2, 3 and 4 as stored");
        assert_eq!(&out[84..88], b"DXT1");
    }

    #[test]
    fn a_dds_shrink_cannot_make_leaves_the_file_as_it_is() {
        let small = { let mut b = dds_head(4, 4, None, None, 32, ARGB, None); b.extend([7u8; 64]); b };
        assert_eq!(shrink_dds(small.clone(), 4), small, "already inside the side");
        let bc7 = { let mut b = dds_head(16, 16, None, None, 0, [0; 4], Some(98)); b.extend([9u8; 256]); b };
        assert_eq!(shrink_dds(bc7.clone(), 4), bc7, "block-compressed with no smaller level stored: not decoded here");
        let packed = { let mut b = dds_head(8, 8, None, None, 32, [0x3ff00000, 0xffc00, 0x3ff, 0xc0000000], None); b.extend([1u8; 256]); b };
        assert_eq!(shrink_dds(packed.clone(), 4), packed, "10:10:10:2 channels are not whole bytes: averaging bytes would mix them");
        let png = b"\x89PNG\r\n\x1a\n not a dds".to_vec();
        assert_eq!(shrink_dds(png.clone(), 4), png);
        let cut = { let mut b = dds_head(8, 8, None, None, 32, ARGB, None); b.extend([1u8; 100]); b };
        assert_eq!(shrink_dds(cut.clone(), 4), cut, "a file that ends inside level 0 is the page's to refuse (ddstex.js says why)");
        assert_eq!(shrink_dds(vec![b'D', b'D', b'S', b' '], 4), vec![b'D', b'D', b'S', b' ']);
    }

    #[test]
    fn a_24_bit_dds_that_is_not_square_shrinks_each_side_to_fit() {
        // 8x2, 24-bit, shrunk to 2: a factor of 4 (8/4 = 2 wide, 2/4 -> 1 tall), each texel the mean of its 4x2 block
        let mut b = dds_head(8, 2, None, None, 24, [0xff0000, 0xff00, 0xff, 0], None);
        for y in 0..2u32 { for x in 0..8u32 { b.extend([(x * 10) as u8, (y * 100) as u8, 50]); } }
        let out = shrink_dds(b, 2);
        assert_eq!((le(&out, 16), le(&out, 12), out.len()), (2, 1, 128 + 2 * 3));
        assert_eq!(&out[128..], &[15, 50, 50, 55, 50, 50], "x 0..4 mean 15 and 4..8 mean 55; y 0 and 1 mean 50");
    }

    #[test]
    fn a_file_read_in_pieces_and_joined_is_the_file_and_a_piece_outside_it_is_refused() {
        let d = tmp("pieces"); let p = d.join("body.dds");
        let bytes: Vec<u8> = (0..1000u32).map(|i| (i * 7 % 251) as u8).collect(); put(&p, &bytes);
        let (mut got, mut sizes) = (Vec::new(), Vec::new());
        while got.len() < bytes.len() {
            let b = read_piece(&p, got.len() as u64, 300).unwrap();
            assert_eq!(&b[..8], &PIECE_MAGIC[..]); assert_eq!(&b[8..16], &1000u64.to_le_bytes()[..], "the whole file's length, in every piece");
            assert!(b.len() > 16, "a piece before the end has bytes");
            sizes.push(b.len() - 16); got.extend_from_slice(&b[16..]);
        }
        assert_eq!(got, bytes); assert_eq!(sizes, vec![300, 300, 300, 100], "the last piece is cut at the file's end");
        assert_eq!(read_piece(&p, 1000, 300).unwrap().len(), 16, "at the very end: no bytes");
        for (from, len) in [(1001, 300), (0, 0), (0, PIECE_MAX_BYTES + 1)] {
            let e = read_piece(&p, from, len).unwrap_err();
            assert!(e.starts_with("refused:"), "from {from}, len {len} gave {e}");
        }
        let _ = fs::remove_dir_all(&d);
    }

    fn walk(d: &Path) -> Vec<(String, Vec<u8>)> {
        let mut out = Vec::new(); let mut st = vec![d.to_path_buf()];
        while let Some(p) = st.pop() { for e in fs::read_dir(&p).unwrap().filter_map(|e| e.ok()) { let q = e.path(); if q.is_dir() { st.push(q.clone()); out.push((s(&q), vec![])); } else { out.push((s(&q), fs::read(&q).unwrap())); } } }
        out.sort(); out
    }
}
