// mapin.rs: THE HUB'S MAP LAID INTO ASSETTO CORSA FROM ONE PACKAGE, picked as a file or fetched.
//
// THE PACKAGE is an ordinary .zip (tools/world-package.cjs makes it), so it also opens by hand. Its first entry, stored plain, is `t180map.json`:
//   { format: 1, name, folder, version, made, files: [{ path, bytes, sha256 }] }        every other entry is <folder>/<path>
// and the zip's own comment is `t180map1 sha256:<64 hex>`: the sum of every byte before the comment. So one file says by itself whether it is whole.
//
// THE ORDER, and what a stop at any point leaves:
//   1 the package's sum, its list and the room on the drive are checked; nothing is written before that
//   2 it is unpacked by Windows' own tar.exe into <AC>/content/t180b_laying, where the game does not look
//   3 it is packed on the drive by Windows' own compact.exe (lzx); a file there is no time for stays as it is
//   4 every file is read back from the drive and held to its sum; a file too many, or a link, is refused too
//   5 only then is it moved to content/tracks/<folder>. A map that stands there is first moved to content/t180b_kept/<folder>__<stamp>
// Never over a folder that is there: ours is kept until the player removes it by a click, one that is not ours is refused untouched. Which is ours is
// told by MARKER, a copy of the list, written into the folder last. A hub that is killed leaves content/t180b_laying; `heal` clears it at the next look,
// and where the kill fell between the two moves of step 5 it puts the old map back first (SWAP says which).
//
// FETCHING: the address is a setting (SOURCE_FILE in the app's data folder), empty as shipped. It names a small description,
//   { format: 1, name, version, url, bytes, sha256 }          sha256 is the package's own sum, the one in its comment
// read and then followed by Windows' own curl.exe over https only. A fetch that breaks off is taken up where it stopped.
// Nothing here starts by itself: every change of the player's folders is one of his clicks.
use std::fs;
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering::SeqCst};
use std::sync::Mutex;
use std::time::{Duration, Instant};

pub const MARKER: &str = ".t180b-map.json";
pub const SOURCE_FILE: &str = "map_source.txt";
const LIST: &str = "t180map.json";
const COMMENT: &str = "t180map1 sha256:";
const LAYING: &str = "t180b_laying";
const KEPT: &str = "t180b_kept";
const SWAP: &str = "swap.json";
const LOCK: &str = "lock";
/// Room asked for beyond the map itself, so the drive is not filled to its last byte.
const SPARE: u64 = 512 << 20;
/// From the click: past this no further file is packed on the drive, so that the whole stays within five minutes.
const PACK_UNTIL: Duration = Duration::from_secs(210);
/// Files smaller than this gain nothing from being packed.
const PACK_FROM: u64 = 64 << 10;
const STOPPED: &str = "stopped: nothing was changed in the game";

// ---- Windows' own calls: a sum, the room on a drive, what a file takes there ----
#[cfg(windows)]
mod win {
    use std::ffi::c_void;
    use std::os::windows::ffi::OsStrExt;
    use std::path::Path;
    type H = *mut c_void;
    #[link(name = "bcrypt")]
    extern "system" {
        fn BCryptCreateHash(alg: H, out: *mut H, obj: *mut u8, obj_len: u32, secret: *mut u8, secret_len: u32, flags: u32) -> i32;
        fn BCryptHashData(h: H, data: *const u8, len: u32, flags: u32) -> i32;
        fn BCryptFinishHash(h: H, out: *mut u8, len: u32, flags: u32) -> i32;
        fn BCryptDestroyHash(h: H) -> i32;
    }
    #[link(name = "kernel32")]
    extern "system" {
        fn GetDiskFreeSpaceExW(dir: *const u16, free: *mut u64, total: *mut u64, total_free: *mut u64) -> i32;
        fn GetCompressedFileSizeW(name: *const u16, high: *mut u32) -> u32;
    }
    /// BCRYPT_SHA256_ALG_HANDLE (bcrypt.h): the system's own SHA-256, Windows 10 and later
    const SHA256: usize = 0x41;
    pub struct Sha(H);
    impl Sha {
        pub fn new() -> Result<Sha, String> {
            let mut h: H = std::ptr::null_mut();
            let r = unsafe { BCryptCreateHash(SHA256 as H, &mut h, std::ptr::null_mut(), 0, std::ptr::null_mut(), 0, 0) };
            if r < 0 { return Err(format!("Windows could not start a sum (0x{:08x})", r as u32)); }
            Ok(Sha(h))
        }
        pub fn add(&mut self, b: &[u8]) -> Result<(), String> {
            for part in b.chunks(1 << 30) {
                let r = unsafe { BCryptHashData(self.0, part.as_ptr(), part.len() as u32, 0) };
                if r < 0 { return Err(format!("Windows could not go on with a sum (0x{:08x})", r as u32)); }
            }
            Ok(())
        }
        pub fn end(self) -> Result<String, String> {
            let mut out = [0u8; 32];
            let r = unsafe { BCryptFinishHash(self.0, out.as_mut_ptr(), 32, 0) };
            if r < 0 { return Err(format!("Windows could not end a sum (0x{:08x})", r as u32)); }
            Ok(out.iter().map(|b| format!("{b:02x}")).collect())
        }
    }
    impl Drop for Sha { fn drop(&mut self) { unsafe { BCryptDestroyHash(self.0); } } }
    fn wide(p: &Path) -> Vec<u16> { p.as_os_str().encode_wide().chain(Some(0)).collect() }
    pub fn free(dir: &Path) -> Option<u64> {
        let mut n = 0u64;
        if unsafe { GetDiskFreeSpaceExW(wide(dir).as_ptr(), &mut n, std::ptr::null_mut(), std::ptr::null_mut()) } == 0 { None } else { Some(n) }
    }
    pub fn on_drive(file: &Path) -> Option<u64> {
        let mut high = 0u32;
        let low = unsafe { GetCompressedFileSizeW(wide(file).as_ptr(), &mut high) };
        if low == u32::MAX && std::io::Error::last_os_error().raw_os_error() != Some(0) { return None; }
        Some(((high as u64) << 32) | low as u64)
    }
}
#[cfg(not(windows))]
mod win {
    use std::path::Path;
    pub struct Sha;
    impl Sha {
        pub fn new() -> Result<Sha, String> { Err("the map is laid in on Windows only".into()) }
        pub fn add(&mut self, _: &[u8]) -> Result<(), String> { Ok(()) }
        pub fn end(self) -> Result<String, String> { Err("the map is laid in on Windows only".into()) }
    }
    pub fn free(_: &Path) -> Option<u64> { None }
    pub fn on_drive(_: &Path) -> Option<u64> { None }
}

/// One of Windows' own programs by its full path (never one of that name found elsewhere), with no window.
fn windows_tool(name: &str) -> Result<std::process::Command, String> {
    let p = PathBuf::from(std::env::var_os("SystemRoot").unwrap_or_else(|| r"C:\Windows".into())).join("System32").join(name);
    if !p.is_file() { return Err(format!("Windows' own {name} is not on this machine; it comes with Windows 10 from 2018 on")); }
    #[allow(unused_mut)]
    let mut c = std::process::Command::new(p);
    #[cfg(windows)]
    { use std::os::windows::process::CommandExt; c.creation_flags(0x0800_0000); }
    Ok(c)
}

// ---- how far it is ----
pub struct Progress { step: Mutex<&'static str>, done: AtomicU64, total: AtomicU64, stop: AtomicBool }
impl Progress {
    pub const fn new() -> Progress { Progress { step: Mutex::new(""), done: AtomicU64::new(0), total: AtomicU64::new(0), stop: AtomicBool::new(false) } }
    fn at(&self, step: &'static str, total: u64) {
        *self.step.lock().unwrap_or_else(|e| e.into_inner()) = step;
        self.done.store(0, SeqCst);
        self.total.store(total, SeqCst);
    }
    fn go(&self) -> Result<(), String> { if self.stop.load(SeqCst) { Err(STOPPED.into()) } else { Ok(()) } }
}
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct Far { pub busy: bool, pub step: String, pub done: u64, pub total: u64 }

/// What the outside world answers, given in so that a test can answer it: the room on a drive, whether the game runs, and a place to die.
pub struct World<'a> { pub free: &'a dyn Fn(&Path) -> Option<u64>, pub game_runs: &'a dyn Fn() -> bool, pub dies: &'a dyn Fn(&str) -> bool, pub pack_until: Duration }
/// What a test's death returns: the caller must leave everything as it lies, as a killed program would.
const DIED: &str = "DIED";

// ---- the package ----
#[derive(Debug, Clone, PartialEq, serde::Deserialize, serde::Serialize)]
pub struct Item { pub path: String, pub bytes: u64, pub sha256: String }
#[derive(Debug, Clone, PartialEq, serde::Deserialize, serde::Serialize)]
pub struct List { pub format: u32, pub name: String, pub folder: String, pub version: String, #[serde(default)] pub made: String, pub files: Vec<Item> }
impl List { fn bytes(&self) -> u64 { self.files.iter().map(|f| f.bytes).sum() } }

fn is_sum(s: &str) -> bool { s.len() == 64 && s.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b)) }
/// Words shown to the player: one short line.
fn words_ok(s: &str, max: usize) -> bool { !s.trim().is_empty() && s.chars().count() <= max && !s.chars().any(char::is_control) }
/// A path in the map's folder that Windows can hold as it is written: valid_rel_path, no part that ends in a dot or is a device's name.
fn path_ok(p: &str) -> bool {
    crate::valid_rel_path(p) && p.split('/').all(|s| {
        let stem = s.split('.').next().unwrap_or("").to_ascii_uppercase();
        let device = matches!(stem.as_str(), "CON" | "PRN" | "AUX" | "NUL") || (stem.len() == 4 && (stem.starts_with("COM") || stem.starts_with("LPT")) && stem.as_bytes()[3].is_ascii_digit());
        !s.ends_with('.') && !device
    })
}

pub fn read_list(text: &str) -> Result<List, String> {
    let l: List = serde_json::from_str(text).map_err(|e| format!("the map's list does not read: {e}"))?;
    if l.format != 1 { return Err(format!("the map's list is of form {}, and this hub reads form 1: a newer hub is needed", l.format)); }
    if !crate::valid_folder(&l.folder) { return Err(format!("refused: {:?} is not a folder of the builder's (t180b_…)", l.folder)); }
    if !words_ok(&l.name, 80) || !words_ok(&l.version, 40) { return Err("refused: the map's list has no plain name and version".into()); }
    if l.files.is_empty() { return Err("refused: the map's list names no file".into()); }
    let mut seen = std::collections::HashSet::new();
    let mut sum = 0u64;
    for f in &l.files {
        if !path_ok(&f.path) || f.path.eq_ignore_ascii_case(MARKER) || f.path.eq_ignore_ascii_case(crate::MARKER_FILE) { return Err(format!("refused: {:?} is not a file a map may hold", f.path)); }
        if !is_sum(&f.sha256) { return Err(format!("refused: {} has no sum", f.path)); }
        if !seen.insert(f.path.to_ascii_lowercase()) { return Err(format!("refused: {} is in the list twice", f.path)); }
        sum = sum.checked_add(f.bytes).ok_or("refused: the sizes in the map's list cannot be")?;
    }
    Ok(l)
}

fn u16_at(b: &[u8], i: usize) -> Option<u64> { Some(u16::from_le_bytes(b.get(i..i + 2)?.try_into().ok()?) as u64) }
fn u32_at(b: &[u8], i: usize) -> Option<u64> { Some(u32::from_le_bytes(b.get(i..i + 4)?.try_into().ok()?) as u64) }
fn u64_at(b: &[u8], i: usize) -> Option<u64> { Some(u64::from_le_bytes(b.get(i..i + 8)?.try_into().ok()?)) }

#[derive(Debug)]
struct Entry { name: String, size: u64, packed: u64, at: u64, method: u64 }
#[derive(Debug)]
pub struct Package { pub file: PathBuf, pub bytes: u64, sum: String, summed: u64, pub list: List, text: String }

/// Read what the package says of itself: its comment, its table and its list, every name and size held to the list. The bytes are not summed yet.
pub fn open_package(file: &Path) -> Result<Package, String> {
    let no = |why: &str| format!("{} is not a whole map package: {why}", file.display());
    let mut f = fs::File::open(file).map_err(|e| format!("could not open {}: {e}", file.display()))?;
    let bytes = f.metadata().map_err(|e| e.to_string())?.len();
    let mut read = |at: u64, len: u64| -> Result<Vec<u8>, String> {
        if at.checked_add(len).map_or(true, |e| e > bytes) { return Err(no("it ends too early")); }
        let mut b = vec![0u8; len as usize];
        f.seek(SeekFrom::Start(at)).and_then(|_| f.read_exact(&mut b)).map_err(|e| format!("could not read {}: {e}", file.display()))?;
        Ok(b)
    };
    let comment_len = (COMMENT.len() + 64) as u64;
    let end_at = bytes.checked_sub(22 + comment_len).ok_or_else(|| no("it is too short"))?;
    let end = read(end_at, 22 + comment_len)?;
    let comment = std::str::from_utf8(&end[22..]).unwrap_or("");
    let sum = comment.strip_prefix(COMMENT).filter(|s| is_sum(s)).ok_or_else(|| no("its own sum is not at its end"))?.to_string();
    if u32_at(&end, 0) != Some(0x0605_4b50) || u16_at(&end, 20) != Some(comment_len) { return Err(no("its end does not read")); }
    let bad = || no("its table does not read");
    let (mut count, mut table_len, mut table_at) = (u16_at(&end, 10).ok_or_else(bad)?, u32_at(&end, 12).ok_or_else(bad)?, u32_at(&end, 16).ok_or_else(bad)?);
    if count == 0xffff || table_len == 0xffff_ffff || table_at == 0xffff_ffff {
        let loc = read(end_at.checked_sub(20).ok_or_else(bad)?, 20)?;
        if u32_at(&loc, 0) != Some(0x0706_4b50) { return Err(bad()); }
        let big = read(u64_at(&loc, 8).ok_or_else(bad)?, 56)?;
        if u32_at(&big, 0) != Some(0x0606_4b50) { return Err(bad()); }
        count = u64_at(&big, 32).ok_or_else(bad)?; table_len = u64_at(&big, 40).ok_or_else(bad)?; table_at = u64_at(&big, 48).ok_or_else(bad)?;
    }
    if table_len > 64 << 20 || count > 200_000 { return Err(bad()); }
    let t = read(table_at, table_len)?;
    let (mut i, mut entries) = (0usize, Vec::new());
    for _ in 0..count {
        if u32_at(&t, i) != Some(0x0201_4b50) { return Err(bad()); }
        let g16 = |o| u16_at(&t, i + o).ok_or_else(bad);
        let g32 = |o| u32_at(&t, i + o).ok_or_else(bad);
        let (method, mut packed, mut size, nl, xl, cl, mut at) = (g16(10)?, g32(20)?, g32(24)?, g16(28)? as usize, g16(30)? as usize, g16(32)? as usize, g32(42)?);
        // a Unix link travels as an ordinary entry whose mode says so: a map holds none
        if (g32(38)? >> 16) & 0o170000 == 0o120000 { return Err(no("it holds a link")); }
        let name = std::str::from_utf8(t.get(i + 46..i + 46 + nl).ok_or_else(bad)?).map_err(|_| bad())?.to_string();
        let extra = t.get(i + 46 + nl..i + 46 + nl + xl).ok_or_else(bad)?;
        let mut x = 0;
        while x + 4 <= extra.len() {
            let (id, len) = (u16_at(extra, x).ok_or_else(bad)?, u16_at(extra, x + 2).ok_or_else(bad)? as usize);
            if id == 1 {
                let mut y = x + 4;
                for v in [&mut size, &mut packed, &mut at] { if *v == 0xffff_ffff { *v = u64_at(extra, y).ok_or_else(bad)?; y += 8; } }
            }
            x += 4 + len;
        }
        entries.push(Entry { name, size, packed, at, method });
        i += 46 + nl + xl + cl;
    }
    let first = entries.first().filter(|e| e.name == LIST && e.method == 0 && e.size == e.packed && e.size <= 32 << 20).ok_or_else(|| no("its list is not in front"))?;
    let head = read(first.at, 30)?;
    let skip = 30 + u16_at(&head, 26).ok_or_else(bad)? + u16_at(&head, 28).ok_or_else(bad)?;
    let text = String::from_utf8(read(first.at + skip, first.size)?).map_err(|_| no("its list does not read"))?;
    let list = read_list(&text)?;
    // the table and the list must name the same files with the same sizes, and nothing else
    let want: std::collections::HashMap<String, u64> = list.files.iter().map(|f| (format!("{}/{}", list.folder, f.path), f.bytes)).collect();
    if entries.len() != want.len() + 1 { return Err(no(&format!("it holds {} files and its list names {}", entries.len() - 1, want.len()))); }
    let mut seen = std::collections::HashSet::new();
    for e in &entries[1..] {
        if want.get(&e.name) != Some(&e.size) || !seen.insert(&e.name) { return Err(no(&format!("{:?} is not as its list says", e.name))); }
        if e.method != 0 && e.method != 8 { return Err(no(&format!("{:?} is packed in a way this hub does not read", e.name))); }
    }
    Ok(Package { file: file.to_path_buf(), bytes, sum, summed: bytes - comment_len, list, text })
}

/// The sum of a file's first `len` bytes.
fn sum_of(file: &Path, len: u64, far: &Progress) -> Result<String, String> {
    let mut f = fs::File::open(file).map_err(|e| format!("could not open {}: {e}", file.display()))?;
    let (mut h, mut left, mut buf) = (win::Sha::new()?, len, vec![0u8; 4 << 20]);
    while left > 0 {
        far.go()?;
        let n = left.min(buf.len() as u64) as usize;
        f.read_exact(&mut buf[..n]).map_err(|e| format!("could not read {}: {e}", file.display()))?;
        h.add(&buf[..n])?;
        left -= n as u64;
        far.done.fetch_add(n as u64, SeqCst);
    }
    h.end()
}

// ---- where things lie ----
struct Spots { tracks: PathBuf, laying: PathBuf, kept: PathBuf }
/// Beside content/tracks as it really lies (a tracks folder may be a link to another drive), so that every move is a rename on one drive.
fn spots(root: &Path) -> Result<Spots, String> {
    let t = crate::ac::tracks_of(root)?;
    let tracks = crate::ac::plain_path(fs::canonicalize(&t).map_err(|e| format!("could not resolve {}: {e}", t.display()))?);
    crate::world::not_remote(&tracks)?;
    let up = tracks.parent().ok_or("the tracks folder has no folder around it")?.to_path_buf();
    Ok(Spots { laying: up.join(LAYING), kept: up.join(KEPT), tracks })
}

/// The map that stands at `dir`: None when nothing is there, an error when what is there is not a map the hub laid.
fn stands_at(dir: &Path) -> Result<Option<List>, String> {
    let m = match fs::symlink_metadata(dir) {
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(e) => return Err(format!("could not look at {}: {e}", dir.display())),
        Ok(m) => m,
    };
    let foreign = || format!("{} is there already and was not laid in by the hub; it is left as it is. Move it away or give it another name first", dir.display());
    if !m.is_dir() || m.file_type().is_symlink() { return Err(foreign()); }
    let text = fs::read_to_string(dir.join(MARKER)).map_err(|_| foreign())?;
    let l = read_list(&text).map_err(|_| foreign())?;
    Ok(Some(l))
}

/// Every file under `dir` as (path with "/", bytes). A link of any kind is an error: nothing of ours holds one.
fn walk(dir: &Path) -> Result<Vec<(String, u64)>, String> {
    let (mut out, mut stack) = (Vec::new(), vec![(dir.to_path_buf(), String::new())]);
    while let Some((d, rel)) = stack.pop() {
        for e in fs::read_dir(&d).map_err(|e| format!("could not read {}: {e}", d.display()))? {
            let e = e.map_err(|e| e.to_string())?;
            let (t, name) = (e.file_type().map_err(|e| e.to_string())?, format!("{rel}{}", e.file_name().to_string_lossy()));
            if t.is_dir() { stack.push((e.path(), format!("{name}/"))); }
            else if t.is_file() { out.push((name, e.metadata().map_err(|e| e.to_string())?.len())); }
            else { return Err(format!("{} is a link", e.path().display())); }
        }
    }
    Ok(out)
}

/// How many files in a laid folder are not the map's own: ones it does not list, or whose size is another now.
fn added(dir: &Path, l: &List) -> usize {
    let own: std::collections::HashMap<String, u64> = l.files.iter().map(|f| (f.path.to_ascii_lowercase(), f.bytes)).collect();
    walk(dir).map(|w| w.iter().filter(|(p, n)| p != MARKER && own.get(&p.to_ascii_lowercase()) != Some(n)).count()).unwrap_or(0)
}

/// A rename that waits out a virus scanner's short hold on a new file.
fn move_dir(from: &Path, to: &Path) -> Result<(), String> {
    let t = Instant::now();
    loop {
        match fs::rename(from, to) {
            Ok(()) => return Ok(()),
            Err(e) if e.kind() == std::io::ErrorKind::PermissionDenied && t.elapsed() < Duration::from_secs(3) => std::thread::sleep(Duration::from_millis(150)),
            Err(e) => return Err(format!("could not move {} to {}: {e}", from.display(), to.display())),
        }
    }
}

/// Held for as long as a map is being laid: a second hub cannot open it, and Windows lets go of it when the first one dies.
fn take_lock(laying: &Path) -> Result<fs::File, String> {
    let mut o = fs::OpenOptions::new();
    o.write(true).create(true).truncate(false);
    #[cfg(windows)]
    { use std::os::windows::fs::OpenOptionsExt; o.share_mode(0); }
    o.open(laying.join(LOCK)).map_err(|_| "a map is being laid in by another hub that is open; let it finish first".to_string())
}

#[derive(Debug, Clone, PartialEq, serde::Deserialize, serde::Serialize)]
struct Swap { folder: String, kept: String }

/// After a hub that was killed: the old map back where the kill fell between the two moves, then our own unfinished folder away.
/// Ok(true) when there was something to put right.
pub fn heal(root: &Path) -> Result<bool, String> {
    let s = spots(root)?;
    match fs::symlink_metadata(&s.laying) {
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(false),
        Err(e) => return Err(format!("could not look at {}: {e}", s.laying.display())),
        Ok(m) if !m.is_dir() || m.file_type().is_symlink() => return Err(format!("{} is not a folder of the hub's; it is left as it is", s.laying.display())),
        Ok(_) => {}
    }
    let lock = take_lock(&s.laying)?;
    if let Ok(t) = fs::read_to_string(s.laying.join(SWAP)) {
        // a swap file that does not read was never finished, and the first move comes after it
        if let Ok(w) = serde_json::from_str::<Swap>(&t) {
            if crate::valid_folder(&w.folder) && kept_name_ok(&w.kept) {
                let (stand, kept) = (s.tracks.join(&w.folder), s.kept.join(&w.kept));
                if !stand.exists() && kept.is_dir() { move_dir(&kept, &stand)?; }
            }
        }
    }
    drop(lock);
    clear(&s)?;
    Ok(true)
}

/// Our own unfinished folder away, and the folder of kept maps when it is empty.
fn clear(s: &Spots) -> Result<(), String> {
    let t = Instant::now();
    loop {
        match fs::remove_dir_all(&s.laying) {
            Ok(()) => break,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => break,
            Err(_) if t.elapsed() < Duration::from_secs(3) => std::thread::sleep(Duration::from_millis(150)),
            Err(e) => return Err(format!("could not clear {}: {e}; the game does not look there, and the hub tries again", s.laying.display())),
        }
    }
    let _ = fs::remove_dir(&s.kept);   // only an empty folder goes
    Ok(())
}

// ---- the kept ones ----
/// <folder>__<yyyy-mm-dd_hhmmss>, and _2, _3 … after it.
fn kept_name_ok(n: &str) -> bool {
    let Some((folder, rest)) = n.split_once("__") else { return false };
    let (stamp, more) = rest.split_at(rest.len().min(17));
    crate::valid_folder(folder) && rest.is_ascii() && crate::settings::stamp_ok(stamp) && (more.is_empty() || more.strip_prefix('_').map_or(false, |d| !d.is_empty() && d.len() < 5 && d.bytes().all(|b| b.is_ascii_digit())))
}
fn free_kept_name(s: &Spots, folder: &str, stamp: &str) -> String {
    let base = format!("{folder}__{stamp}");
    (1..).map(|n| if n == 1 { base.clone() } else { format!("{base}_{n}") }).find(|n| fs::symlink_metadata(s.kept.join(n)).is_err()).unwrap_or(base)
}

/// The two moves. What stands goes to the kept ones, the new one takes its place; where the second fails the first is taken back.
fn swap(s: &Spots, folder: &str, new: &Path, stamp: &str, w: &World) -> Result<Option<String>, String> {
    let stand = s.tracks.join(folder);
    let kept = if stands_at(&stand)?.is_some() { Some(free_kept_name(s, folder, stamp)) } else { None };
    if let Some(k) = &kept {
        fs::create_dir_all(&s.kept).map_err(|e| format!("could not make {}: {e}", s.kept.display()))?;
        let text = serde_json::to_string(&Swap { folder: folder.into(), kept: k.clone() }).map_err(|e| e.to_string())?;
        crate::write_atomic(&s.laying.join(SWAP), &text)?;
        if (w.dies)("before the first move") { return Err(DIED.into()); }
        move_dir(&stand, &s.kept.join(k))?;
        if (w.dies)("between the two moves") { return Err(DIED.into()); }
    }
    if let Err(e) = move_dir(new, &stand) {
        if let Some(k) = &kept { move_dir(&s.kept.join(k), &stand).map_err(|x| format!("{e}; and the old map could not be put back, it lies in {}: {x}", s.kept.join(k).display()))?; }
        return Err(e);
    }
    if (w.dies)("after the second move") { return Err(DIED.into()); }
    Ok(kept)
}

// ---- laying it in ----
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct Laid { pub name: String, pub version: String, pub folder: String, pub files: usize, pub bytes: u64, pub on_drive: u64, pub packed: usize, pub to_pack: usize, pub kept: Option<String>, pub added: usize, pub seconds: f64 }

/// Lay the package in. `wanted`: the sum a description named, held against the package's own. `again`: also when this very version stands there.
pub fn lay(root: &Path, file: &Path, wanted: Option<&str>, again: bool, stamp: &str, w: &World, far: &Progress) -> Result<Laid, String> {
    let start = Instant::now();
    if !crate::settings::stamp_ok(stamp) { return Err("refused: the stamp is not yyyy-mm-dd_hhmmss".into()); }
    let s = spots(root)?;
    heal(root)?;
    let game = || if (w.game_runs)() { Err("Assetto Corsa is running: close it first, then lay the map in".to_string()) } else { Ok(()) };
    game()?;
    let p = open_package(file)?;
    if wanted.map_or(false, |x| x != p.sum) { return Err("refused: this is not the package its description names (another sum)".into()); }
    if let Some(l) = stands_at(&s.tracks.join(&p.list.folder))? { if l.version == p.list.version && !again { return Err(format!("stands: {}", l.version)); } }
    let need = p.list.bytes() + SPARE;
    match (w.free)(&s.tracks) {
        None => return Err(format!("could not ask how much room is on the drive of {}", s.tracks.display())),
        Some(f) if f < need => return Err(format!("not enough room: the map needs {:.1} GB free on the drive Assetto Corsa is on, and {:.1} GB are free. Nothing was written", need as f64 / 1e9, f as f64 / 1e9)),
        _ => {}
    }
    far.at("Checking the package", p.summed);
    if sum_of(file, p.summed, far)? != p.sum { return Err("the package is damaged: its bytes do not come to its own sum. Nothing was written; get it again".into()); }

    fs::create_dir(&s.laying).map_err(|e| format!("could not make {}: {e}", s.laying.display()))?;
    let lock = match take_lock(&s.laying) { Ok(l) => l, Err(e) => return Err(e) };
    let r = lay_checked(&s, &p, stamp, w, far, start, &game);
    drop(lock);
    if matches!(&r, Err(e) if e == DIED) { return r; }
    match (r, clear(&s)) {
        (Ok(l), _) => Ok(l),   // the map stands; what is left over is cleared at the next look
        (Err(e), Ok(())) => Err(e),
        (Err(e), Err(c)) => Err(format!("{e} ({c})")),
    }
}

fn lay_checked(s: &Spots, p: &Package, stamp: &str, w: &World, far: &Progress, start: Instant, game: &dyn Fn() -> Result<(), String>) -> Result<Laid, String> {
    let die = |at: &str| if (w.dies)(at) { Err(DIED.to_string()) } else { Ok(()) };
    let new = s.laying.join("new");
    fs::create_dir(&new).map_err(|e| format!("could not make {}: {e}", new.display()))?;
    die("before unpacking")?;
    unpack(p, &s.laying, &new, w, far)?;
    let dir = new.join(&p.list.folder);
    die("after unpacking")?;

    let mut big: Vec<&Item> = p.list.files.iter().filter(|f| f.bytes >= PACK_FROM).collect();
    big.sort_by(|a, b| b.bytes.cmp(&a.bytes));
    far.at("Packing it on the drive", big.iter().map(|f| f.bytes).sum());
    let packed = pack(&dir, &big, start + w.pack_until, far)?;
    die("after packing")?;

    far.at("Reading it back", p.list.bytes());
    check(&dir, &p.list, far)?;
    let on_drive = p.list.files.iter().map(|f| win::on_drive(&dir.join(&f.path)).unwrap_or(f.bytes)).sum();
    crate::write_atomic(&dir.join(MARKER), &p.text)?;
    die("after the marker")?;

    far.at("Putting it in its place", 1);
    game()?;
    far.go()?;
    let kept = swap(s, &p.list.folder, &dir, stamp, w)?;
    let added = kept.as_ref().and_then(|k| { let d = s.kept.join(k); stands_at(&d).ok().flatten().map(|l| added(&d, &l)) }).unwrap_or(0);
    Ok(Laid { name: p.list.name.clone(), version: p.list.version.clone(), folder: p.list.folder.clone(), files: p.list.files.len(), bytes: p.list.bytes(), on_drive, packed, to_pack: big.len(), kept, added, seconds: start.elapsed().as_secs_f64() })
}

/// The package through Windows' own tar.exe, given to it as a file: fed through a pipe it loses entries of a .zip, or brings out none (seen with 3.8.9).
/// tar reads a path in the machine's old code page, so one that is not plain letters is reached by a second name of ours inside `laying`:
/// a hard link, or a copy where the package lies on another drive.
fn unpack(p: &Package, laying: &Path, into: &Path, w: &World, far: &Progress) -> Result<(), String> {
    use std::process::Stdio;
    let near = laying.join("package.zip");
    let name: std::ffi::OsString = if p.file.to_str().map_or(false, |s| s.is_ascii()) && p.file.is_absolute() { p.file.clone().into() } else {
        if fs::hard_link(&p.file, &near).is_err() { copy(&p.file, &near, p.list.bytes() + SPARE, w, far)?; }
        r"..\package.zip".into()
    };
    let total = p.list.bytes();
    far.at("Unpacking", total);
    let mut tar = windows_tool("tar.exe")?.arg("-xf").arg(name).current_dir(into).stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::piped()).spawn().map_err(|e| format!("could not start Windows' tar.exe: {e}"))?;
    let mut err = tar.stderr.take().ok_or("tar.exe says nothing")?;
    let said = std::thread::spawn(move || { let mut s = Vec::new(); let _ = err.by_ref().take(64 << 10).read_to_end(&mut s); let _ = std::io::copy(&mut err, &mut std::io::sink()); String::from_utf8_lossy(&s).trim().to_string() });
    let dir = into.join(&p.list.folder);
    let end = loop {
        let stop = if (w.dies)("half way through unpacking") { Err(DIED.to_string()) } else { far.go() };
        if stop.is_err() { let _ = tar.kill(); let _ = tar.wait(); let _ = said.join(); return stop; }
        if let Some(e) = tar.try_wait().map_err(|e| format!("tar.exe: {e}"))? { break e; }
        far.done.store(p.list.files.iter().map(|f| fs::metadata(dir.join(&f.path)).map_or(0, |m| m.len())).sum::<u64>().min(total), SeqCst);
        std::thread::sleep(Duration::from_millis(if total < 1 << 28 { 10 } else { 250 }));
    };
    let said = said.join().unwrap_or_default();
    if !end.success() { return Err(format!("Windows could not unpack the map: {}", if said.is_empty() { format!("tar.exe ended with {:?}", end.code()) } else { said })); }
    Ok(())
}

/// The package copied to where tar can name it, with the room for it asked first.
fn copy(from: &Path, to: &Path, room: u64, w: &World, far: &Progress) -> Result<(), String> {
    let (mut a, len) = (fs::File::open(from).map_err(|e| format!("could not open {}: {e}", from.display()))?, fs::metadata(from).map_err(|e| e.to_string())?.len());
    if (w.free)(to.parent().unwrap_or(to)).map_or(true, |f| f < len + room) { return Err("not enough room to unpack from where the package lies: put it in a folder whose name has plain letters only".into()); }
    let mut b = fs::File::create(to).map_err(|e| format!("could not write {}: {e}", to.display()))?;
    let mut buf = vec![0u8; 4 << 20];
    loop {
        far.go()?;
        let n = a.read(&mut buf).map_err(|e| format!("could not read {}: {e}", from.display()))?;
        if n == 0 { return Ok(()); }
        b.write_all(&buf[..n]).map_err(|e| format!("could not write {}: {e}", to.display()))?;
    }
}

/// Windows' own packing in place: the files read back the same and take less. The largest first, a few at a time; -> how many were packed.
/// A file it cannot pack (a drive that is not NTFS) or has no time for stays plain, which is no fault.
fn pack(dir: &Path, files: &[&Item], until: Instant, far: &Progress) -> Result<usize, String> {
    let (next, done) = (AtomicUsize::new(0), AtomicUsize::new(0));
    let hands = std::thread::available_parallelism().map_or(2, |n| n.get() / 4).clamp(1, 6);
    std::thread::scope(|sc| for _ in 0..hands {
        sc.spawn(|| while let Some(f) = files.get(next.fetch_add(1, SeqCst)) {
            if far.go().is_err() || Instant::now() >= until { return; }
            let p = dir.join(&f.path);
            let (Some(home), Some(name), Ok(mut c)) = (p.parent(), p.file_name(), windows_tool("compact.exe")) else { return };
            let Ok(mut run) = c.args(["/c", "/q", "/exe:lzx"]).arg(name).current_dir(home).stdin(std::process::Stdio::null()).stdout(std::process::Stdio::null()).stderr(std::process::Stdio::null()).spawn() else { return };
            let ok = loop {
                match run.try_wait() {
                    Ok(Some(e)) => break e.success(),
                    Ok(None) if far.go().is_ok() && Instant::now() < until => std::thread::sleep(Duration::from_millis(20)),
                    _ => { let _ = run.kill(); let _ = run.wait(); break false }
                }
            };
            if ok && win::on_drive(&p).map_or(false, |n| n < f.bytes) { done.fetch_add(1, SeqCst); }
            far.done.fetch_add(f.bytes, SeqCst);
        });
    });
    far.go()?;
    Ok(done.load(SeqCst))
}

/// The unpacked folder against its list: the same files, no more and no fewer, each with its sum, read from the drive as the game will read them.
fn check(dir: &Path, l: &List, far: &Progress) -> Result<(), String> {
    let there = walk(dir)?;
    let own: std::collections::HashMap<&str, u64> = l.files.iter().map(|f| (f.path.as_str(), f.bytes)).collect();
    if let Some((p, _)) = there.iter().find(|(p, n)| own.get(p.as_str()) != Some(n)) { return Err(format!("the map did not come out as its list says ({p}); nothing was changed in the game")); }
    if there.len() != l.files.len() { return Err(format!("the map came out with {} files of {}; nothing was changed in the game", there.len(), l.files.len())); }
    let mut order: Vec<&Item> = l.files.iter().collect();
    order.sort_by(|a, b| b.bytes.cmp(&a.bytes));
    let (next, wrong) = (AtomicUsize::new(0), Mutex::new(None::<String>));
    let hands = std::thread::available_parallelism().map_or(2, |n| n.get() / 2).clamp(1, 8);
    std::thread::scope(|sc| for _ in 0..hands {
        sc.spawn(|| while let Some(f) = order.get(next.fetch_add(1, SeqCst)) {
            let why = match sum_of(&dir.join(&f.path), f.bytes, far) {
                Ok(s) if s == f.sha256 => continue,
                Ok(_) => format!("{} came out damaged; nothing was changed in the game", f.path),
                Err(e) => e,
            };
            wrong.lock().unwrap_or_else(|e| e.into_inner()).get_or_insert(why);
            return;
        });
    });
    match wrong.into_inner().unwrap_or_else(|e| e.into_inner()) { Some(e) => Err(e), None => Ok(()) }
}

// ---- what is there, and the kept ones back or away ----
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct Stands { pub folder: String, pub name: String, pub version: String, pub bytes: u64 }
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct Kept { pub id: String, pub name: String, pub version: String, pub bytes: u64, pub added: usize }

pub fn there(root: &Path) -> Result<(Vec<Stands>, Vec<Kept>), String> {
    let s = spots(root)?;
    let mut stands = Vec::new();
    for e in fs::read_dir(&s.tracks).map_err(|e| format!("could not read {}: {e}", s.tracks.display()))?.flatten() {
        let folder = e.file_name().to_string_lossy().into_owned();
        if !crate::valid_folder(&folder) || !e.path().join(MARKER).is_file() { continue; }
        if let Ok(Some(l)) = stands_at(&e.path()) { stands.push(Stands { bytes: l.bytes(), folder, name: l.name, version: l.version }); }
    }
    let mut kept = Vec::new();
    if let Ok(rd) = fs::read_dir(&s.kept) {
        for e in rd.flatten() {
            let id = e.file_name().to_string_lossy().into_owned();
            if !kept_name_ok(&id) { continue; }
            if let Ok(Some(l)) = stands_at(&e.path()) { kept.push(Kept { added: added(&e.path(), &l), bytes: l.bytes(), id, name: l.name, version: l.version }); }
        }
    }
    stands.sort_by(|a, b| a.folder.cmp(&b.folder));
    kept.sort_by(|a, b| b.id.cmp(&a.id));
    Ok((stands, kept))
}

fn kept_at(s: &Spots, id: &str) -> Result<(PathBuf, List), String> {
    if !kept_name_ok(id) { return Err(format!("refused: {id:?} is not a kept map")); }
    let d = s.kept.join(id);
    let l = stands_at(&d)?.ok_or_else(|| format!("the kept map {id} is not there any more"))?;
    Ok((d, l))
}

/// A kept map back in its place; the one that stands there is kept in its turn.
pub fn put_back(root: &Path, id: &str, stamp: &str, w: &World) -> Result<Option<String>, String> {
    if !crate::settings::stamp_ok(stamp) { return Err("refused: the stamp is not yyyy-mm-dd_hhmmss".into()); }
    if (w.game_runs)() { return Err("Assetto Corsa is running: close it first".into()); }
    heal(root)?;
    let s = spots(root)?;
    let (dir, _) = kept_at(&s, id)?;
    let folder = id.split_once("__").map(|x| x.0).unwrap_or_default();
    fs::create_dir(&s.laying).map_err(|e| format!("could not make {}: {e}", s.laying.display()))?;
    let lock = take_lock(&s.laying)?;
    let r = swap(&s, folder, &dir, stamp, w);
    drop(lock);
    if matches!(&r, Err(e) if e == DIED) { return r; }
    clear(&s)?;
    r
}

/// A kept map away for good, at the player's click. Only a folder that carries our marker, inside our own folder.
pub fn remove_kept(root: &Path, id: &str) -> Result<(), String> {
    let s = spots(root)?;
    let (dir, _) = kept_at(&s, id)?;
    heal(root)?;
    fs::create_dir(&s.laying).map_err(|e| format!("could not make {}: {e}", s.laying.display()))?;
    let lock = take_lock(&s.laying)?;
    // one move first, so a removal that breaks off leaves no half a map that could be put back
    let r = move_dir(&dir, &s.laying.join("gone"));
    drop(lock);
    clear(&s)?;
    r
}

// ---- fetching ----
#[derive(Debug, Clone, PartialEq, serde::Deserialize, serde::Serialize)]
pub struct Source { pub format: u32, pub name: String, pub version: String, pub url: String, pub bytes: u64, pub sha256: String }

/// An https address, plain characters only.
pub fn address_ok(u: &str) -> bool { u.len() <= 500 && u.strip_prefix("https://").map_or(false, |r| !r.is_empty() && !r.starts_with('/')) && u.bytes().all(|b| b.is_ascii_graphic() && !b"\"'<>\\^`{|}".contains(&b)) }

pub fn source_of(data: &Path) -> String { fs::read_to_string(data.join(SOURCE_FILE)).map(|s| s.trim().to_string()).unwrap_or_default() }
pub fn set_source(data: &Path, url: &str) -> Result<String, String> {
    let u = url.trim();
    if !u.is_empty() && !address_ok(u) { return Err("that is not an address that starts with https://".into()); }
    crate::write_atomic(&data.join(SOURCE_FILE), u)?;
    Ok(u.to_string())
}

pub fn read_source(text: &str) -> Result<Source, String> {
    let s: Source = serde_json::from_str(text).map_err(|e| format!("what stands at that address is not a map's description: {e}"))?;
    if s.format != 1 || !words_ok(&s.name, 80) || !words_ok(&s.version, 40) || !is_sum(&s.sha256) || s.bytes == 0 { return Err("what stands at that address is not a map's description this hub reads".into()); }
    Ok(s)
}

/// curl, with the player's own .curlrc left out and only the one kind of address allowed, wherever it is sent on to.
fn curl(proto: &str) -> Result<std::process::Command, String> {
    let mut c = windows_tool("curl.exe")?;
    c.args(["-q", "-sS", "--fail", "--globoff", "--location", "--max-redirs", "5", "--proto", proto, "--proto-redir", proto, "--connect-timeout", "20"]).stdin(std::process::Stdio::null());
    Ok(c)
}
const HTTPS: &str = "=https";

fn describe(url: &str, proto: &str) -> Result<Source, String> {
    let o = curl(proto)?.args(["--max-time", "30", "--max-filesize", "65536", url]).output().map_err(|e| format!("could not start Windows' curl.exe: {e}"))?;
    if !o.status.success() { return Err(format!("could not read the map's address: {}", String::from_utf8_lossy(&o.stderr).trim())); }
    read_source(&String::from_utf8_lossy(&o.stdout))
}

/// The package into `dir`, taken up where an earlier fetch stopped. The part is kept when the line breaks, so nothing is fetched twice.
fn fetch(src: &Source, dir: &Path, proto: &str, w: &World, far: &Progress) -> Result<PathBuf, String> {
    use std::process::Stdio;
    fs::create_dir_all(dir).map_err(|e| format!("could not make {}: {e}", dir.display()))?;
    let part = dir.join(format!("{}.zip", src.sha256));
    let len = || fs::metadata(&part).map(|m| m.len()).unwrap_or(0);
    if len() > src.bytes { fs::remove_file(&part).map_err(|e| e.to_string())?; }
    match (w.free)(dir) {
        Some(f) if f < src.bytes - len() + SPARE => return Err(format!("not enough room to fetch the map: {:.1} GB are needed on the drive of {}, and {:.1} GB are free", (src.bytes - len() + SPARE) as f64 / 1e9, dir.display(), f as f64 / 1e9)),
        None => return Err(format!("could not ask how much room is on the drive of {}", dir.display())),
        _ => {}
    }
    far.at("Fetching the map", src.bytes);
    let mut anew = false;
    while len() < src.bytes {
        let mut run = curl(proto)?.args(["--speed-limit", "1024", "--speed-time", "60", "--retry", "5", "--retry-delay", "2", "--continue-at", "-", "--output"]).arg(&part).arg(&src.url)
            .stdout(Stdio::null()).stderr(Stdio::piped()).spawn().map_err(|e| format!("could not start Windows' curl.exe: {e}"))?;
        let end = loop {
            far.done.store(len(), SeqCst);
            // a server that sends more than it said would fill the drive
            if far.go().is_err() || len() > src.bytes { let _ = run.kill(); let _ = run.wait(); far.go()?; let _ = fs::remove_file(&part); return Err("the address sends more than its description says; it was not kept".into()); }
            if let Some(e) = run.try_wait().map_err(|e| e.to_string())? { break e; }
            std::thread::sleep(Duration::from_millis(100));
        };
        let mut why = String::new();
        if let Some(mut e) = run.stderr.take() { let _ = e.read_to_string(&mut why); }
        if end.code() == Some(33) && !anew { anew = true; fs::remove_file(&part).map_err(|e| e.to_string())?; continue; }   // the server cannot send the rest of a file: once from the start
        if !end.success() { return Err(format!("the map could not be fetched: {}. What came is kept, and the next try goes on from there", why.trim())); }
        if len() < src.bytes { let _ = fs::remove_file(&part); return Err("the address sends less than its description says; it was not kept".into()); }
    }
    Ok(part)
}

/// Fetch, then lay in as a file is laid in. The fetched package goes when the map stands, or when it turns out damaged.
fn fetch_and_lay(root: &Path, data: &Path, src: &Source, proto: &str, again: bool, stamp: &str, w: &World, far: &Progress) -> Result<Laid, String> {
    let part = fetch(src, &data.join("map_fetched"), proto, w, far)?;
    let r = lay(root, &part, Some(&src.sha256), again, stamp, w, far);
    let of_no_use = match &r { Ok(_) => true, Err(e) => e.contains("damaged: its bytes") || e.contains("not a whole map package") || e.contains("another sum") };
    if of_no_use { let _ = fs::remove_file(&part); let _ = fs::remove_dir(data.join("map_fetched")); }
    r
}

// ---- the page's commands ----
static FAR: Progress = Progress::new();
static BUSY: AtomicBool = AtomicBool::new(false);
struct Busy;
impl Busy {
    fn take() -> Result<Busy, String> {
        if BUSY.swap(true, SeqCst) { return Err("the hub is busy with a map already".into()); }
        FAR.stop.store(false, SeqCst);
        FAR.at("", 0);
        Ok(Busy)
    }
}
impl Drop for Busy { fn drop(&mut self) { BUSY.store(false, SeqCst); } }

fn real() -> World<'static> { World { free: &win::free, game_runs: &crate::launch::acs_running, dies: &|_| false, pack_until: PACK_UNTIL } }

#[derive(Debug, serde::Serialize)]
pub struct State { pub root: String, pub stands: Vec<Stands>, pub kept: Vec<Kept>, pub source: String, pub healed: bool }

#[tauri::command]
pub async fn map_state(app: tauri::AppHandle) -> Result<State, String> {
    let (root, data) = (crate::world::ac_root(&app)?, crate::data_dir(&app)?);
    // while one is being laid its folder is not a leftover
    let healed = match Busy::take() { Ok(_held) => heal(&root)?, Err(_) => false };
    let (stands, kept) = there(&root)?;
    Ok(State { root: root.display().to_string(), stands, kept, source: source_of(&data), healed })
}

#[tauri::command]
pub fn map_source_set(app: tauri::AppHandle, url: String) -> Result<String, String> { set_source(&crate::data_dir(&app)?, &url) }

#[derive(Debug, serde::Serialize)]
pub struct Picked { pub file: String, pub name: String, pub version: String, pub folder: String, pub bytes: u64, pub package: u64 }

#[tauri::command]
pub async fn map_pick(app: tauri::AppHandle, window: tauri::WebviewWindow) -> Result<Option<Picked>, String> {
    use tauri_plugin_dialog::DialogExt;
    let Some(p) = app.dialog().file().set_title("The map's package").add_filter("Map package", &["zip"]).set_parent(&window).blocking_pick_file() else { return Ok(None) };
    let file = p.into_path().map_err(|e| e.to_string())?;
    let k = open_package(&file)?;
    Ok(Some(Picked { file: file.display().to_string(), name: k.list.name.clone(), version: k.list.version.clone(), folder: k.list.folder.clone(), bytes: k.list.bytes(), package: k.bytes }))
}

#[tauri::command]
pub async fn map_lay(app: tauri::AppHandle, file: String, again: bool, stamp: String) -> Result<Laid, String> {
    let _held = Busy::take()?;
    crate::world::not_remote(Path::new(&file))?;
    lay(&crate::world::ac_root(&app)?, Path::new(&file), None, again, &stamp, &real(), &FAR)
}

/// What the kept address offers now: its name, version and size, before anything is fetched.
#[tauri::command]
pub async fn map_look(app: tauri::AppHandle) -> Result<Source, String> {
    let u = source_of(&crate::data_dir(&app)?);
    if !address_ok(&u) { return Err("no address is set".into()); }
    let s = describe(&u, HTTPS)?;
    if !address_ok(&s.url) { return Err("refused: the description names a package that is not at an https address".into()); }
    Ok(s)
}

/// `sha256`: the package the player was shown and said yes to; when the address offers another by now, he is asked again.
#[tauri::command]
pub async fn map_fetch(app: tauri::AppHandle, sha256: String, again: bool, stamp: String) -> Result<Laid, String> {
    let _held = Busy::take()?;
    let (root, data) = (crate::world::ac_root(&app)?, crate::data_dir(&app)?);
    if crate::launch::acs_running() { return Err("Assetto Corsa is running: close it first, then lay the map in".into()); }
    let s = map_look(app).await?;
    if s.sha256 != sha256 { return Err("the address offers another package than a moment ago; look again".into()); }
    fetch_and_lay(&root, &data, &s, HTTPS, again, &stamp, &real(), &FAR)
}

#[tauri::command]
pub fn map_progress() -> Far {
    Far { busy: BUSY.load(SeqCst), step: FAR.step.lock().unwrap_or_else(|e| e.into_inner()).to_string(), done: FAR.done.load(SeqCst), total: FAR.total.load(SeqCst) }
}
#[tauri::command]
pub fn map_stop() { FAR.stop.store(true, SeqCst); }

#[tauri::command]
pub async fn map_put_back(app: tauri::AppHandle, id: String, stamp: String) -> Result<Option<String>, String> {
    let _held = Busy::take()?;
    put_back(&crate::world::ac_root(&app)?, &id, &stamp, &real())
}
#[tauri::command]
pub async fn map_remove_kept(app: tauri::AppHandle, id: String) -> Result<(), String> {
    let _held = Busy::take()?;
    remove_kept(&crate::world::ac_root(&app)?, &id)
}

#[cfg(test)]
mod tests {
    use super::*;
    const T1: &str = "2026-12-28_140000";
    const T2: &str = "2026-12-28_150000";

    fn scratch(tag: &str) -> PathBuf {
        let root = std::env::var_os("T180_FIXTURE_ROOT").map(PathBuf::from).unwrap_or_else(std::env::temp_dir);
        let d = root.join(format!("t180-mapin-é-{tag}-{}", std::process::id()));   // a player's name is not always plain letters
        let _ = fs::remove_dir_all(&d);
        d
    }
    /// A made-up game folder with another author's track and one of the builder's in it.
    fn game(tag: &str) -> (PathBuf, PathBuf) {
        let d = scratch(tag);
        let tracks = d.join("ac").join("content").join("tracks");
        for (p, t) in [("ks_theirs/a.kn5", "theirs"), ("t180b_loop/t180b_loop.kn5", "a road"), ("t180b_loop/.t180b-builder.json", "{}")] {
            let f = tracks.join(p); fs::create_dir_all(f.parent().unwrap()).unwrap(); fs::write(f, t).unwrap();
        }
        (d.clone(), d.join("ac"))
    }
    fn crc(b: &[u8]) -> u32 { !b.iter().fold(!0u32, |c, x| (0..8).fold(c ^ *x as u32, |c, _| if c & 1 == 1 { (c >> 1) ^ 0xEDB8_8320 } else { c >> 1 })) }
    fn sum(b: &[u8]) -> String { let mut h = win::Sha::new().unwrap(); h.add(b).unwrap(); h.end().unwrap() }
    fn zip(entries: &[(String, Vec<u8>, u32)]) -> Vec<u8> {
        let (mut out, mut table) = (Vec::new(), Vec::new());
        for (name, b, mode) in entries {
            let at = out.len() as u32;
            let mut mid = Vec::new();
            for v in [20u16, 0, 0, 0, 0x21] { mid.extend(v.to_le_bytes()); }
            for v in [crc(b), b.len() as u32, b.len() as u32] { mid.extend(v.to_le_bytes()); }
            mid.extend((name.len() as u16).to_le_bytes()); mid.extend(0u16.to_le_bytes());
            out.extend(0x0403_4b50u32.to_le_bytes()); out.extend(&mid); out.extend(name.as_bytes()); out.extend(b);
            table.extend(0x0201_4b50u32.to_le_bytes()); table.extend((20u16 | 3 << 8).to_le_bytes()); table.extend(&mid);
            table.extend([0u8; 6]); table.extend((mode << 16).to_le_bytes()); table.extend(at.to_le_bytes()); table.extend(name.as_bytes());
        }
        let at = out.len() as u32;
        out.extend(&table);
        out.extend(0x0605_4b50u32.to_le_bytes()); out.extend([0u8; 4]);
        for _ in 0..2 { out.extend((entries.len() as u16).to_le_bytes()); }
        out.extend((table.len() as u32).to_le_bytes()); out.extend(at.to_le_bytes()); out.extend(((COMMENT.len() + 64) as u16).to_le_bytes());
        let s = sum(&out);
        out.extend(format!("{COMMENT}{s}").bytes());
        out
    }
    fn files(v: &str) -> Vec<(&'static str, Vec<u8>)> { vec![("land.kn5", format!("land {v} ").repeat(60_000).into_bytes()), ("ui/ui_track.json", format!("{{\"v\":\"{v}\"}}").into_bytes()), ("data/empty.ini", vec![])] }
    fn list(v: &str, fs: &[(&str, Vec<u8>)]) -> List {
        List { format: 1, name: "The Desert".into(), folder: "t180b_desert".into(), version: v.into(), made: "2026-12-28".into(), files: fs.iter().map(|(p, b)| Item { path: p.to_string(), bytes: b.len() as u64, sha256: sum(b) }).collect() }
    }
    fn package_of(l: &List, fs: &[(&str, Vec<u8>)]) -> Vec<u8> {
        let mut e = vec![(LIST.to_string(), serde_json::to_vec(l).unwrap(), 0o100644)];
        e.extend(fs.iter().map(|(p, b)| (format!("{}/{p}", l.folder), b.clone(), 0o100644)));
        zip(&e)
    }
    fn package(d: &Path, v: &str) -> PathBuf { let (f, p) = (files(v), d.join(format!("map {v}.zip"))); fs::write(&p, package_of(&list(v, &f), &f)).unwrap(); p }
    fn world() -> World<'static> { World { free: &|_| Some(u64::MAX), game_runs: &|| false, dies: &|_| false, pack_until: Duration::from_secs(60) } }
    /// Every file and folder of the game, with its bytes: the state a refused or stopped laying must leave.
    fn tree(ac: &Path) -> Vec<(String, Vec<u8>)> {
        let (mut out, mut stack) = (Vec::new(), vec![ac.to_path_buf()]);
        while let Some(p) = stack.pop() { for e in fs::read_dir(&p).unwrap() {
            let e = e.unwrap().path();
            let rel = e.strip_prefix(ac).unwrap().display().to_string();
            if e.is_dir() { out.push((rel, vec![])); stack.push(e) } else { out.push((rel, fs::read(&e).unwrap())) }
        } }
        out.sort();
        out
    }
    fn stands(ac: &Path, v: &str) {
        let d = ac.join("content").join("tracks").join("t180b_desert");
        for (p, b) in files(v) { assert_eq!(fs::read(d.join(p)).unwrap(), b, "{p} of {v}"); }
        assert_eq!(stands_at(&d).unwrap().unwrap().version, v);
        assert_eq!(walk(&d).unwrap().iter().filter(|(p, _)| p != "mine.txt").count(), 4, "the map's three files and the marker");
    }

    #[test]
    fn the_sum_is_sha_256() { assert_eq!(sum(b"abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"); }

    #[test]
    fn a_first_laying_puts_the_map_in_whole_packed_on_the_drive_and_touches_nothing_else() {
        let (d, ac) = game("first");
        let before = tree(&ac);
        let l = lay(&ac, &package(&d, "1"), None, false, T1, &world(), &Progress::new()).unwrap();
        stands(&ac, "1");
        assert_eq!((l.files, l.kept.clone(), l.to_pack), (3, None, 1));
        assert!(l.packed == 1 && l.on_drive < l.bytes / 2, "{l:?}");
        assert_eq!(tree(&ac).into_iter().filter(|(p, _)| !p.contains("t180b_desert")).collect::<Vec<_>>(), before);
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn a_newer_map_keeps_the_old_one_with_what_the_player_put_in_it_and_either_can_stand_again() {
        let (d, ac) = game("over");
        lay(&ac, &package(&d, "1"), None, false, T1, &world(), &Progress::new()).unwrap();
        let mine = ac.join("content").join("tracks").join("t180b_desert").join("mine.txt");
        fs::write(&mine, "my note").unwrap();
        assert_eq!(lay(&ac, &package(&d, "1"), None, false, T2, &world(), &Progress::new()).unwrap_err(), "stands: 1");
        let l = lay(&ac, &package(&d, "2"), None, false, T2, &world(), &Progress::new()).unwrap();
        stands(&ac, "2");
        let id = l.kept.unwrap();
        assert_eq!((id.as_str(), l.added), ("t180b_desert__2026-12-28_150000", 1));
        let k = there(&ac).unwrap().1;
        assert_eq!((k.len(), k[0].version.as_str(), k[0].added), (1, "1", 1));
        let other = put_back(&ac, &id, T2, &world()).unwrap().unwrap();
        stands(&ac, "1");
        assert_eq!(fs::read_to_string(&mine).unwrap(), "my note");
        assert_eq!(there(&ac).unwrap().1[0].version, "2");
        remove_kept(&ac, &other).unwrap();
        stands(&ac, "1");
        assert!(!ac.join("content").join(KEPT).exists() && !ac.join("content").join(LAYING).exists());
        for bad in ["../tracks", "t180b_loop", "t180b_desert__x", "ks_theirs__2026-12-28_150000"] { assert!(remove_kept(&ac, bad).is_err(), "{bad}"); }
        fs::remove_dir_all(&d).unwrap();
    }

    const POINTS: &[&str] = &["before unpacking", "half way through unpacking", "after unpacking", "after packing", "after the marker", "before the first move", "between the two moves"];
    #[test]
    fn a_hub_killed_at_any_point_leaves_the_game_as_it_was_at_the_next_look() {
        for over in [false, true] {
            let (d, ac) = game(if over { "killed-over" } else { "killed" });
            let p = package(&d, "2");
            if over { lay(&ac, &package(&d, "1"), None, false, T1, &world(), &Progress::new()).unwrap(); }
            let before = tree(&ac);
            for at in &POINTS[..if over { 7 } else { 5 }] {
                let dies = |x: &str| x == *at;
                assert_eq!(lay(&ac, &p, None, false, T2, &World { dies: &dies, ..world() }, &Progress::new()).unwrap_err(), DIED, "{at}");
                assert!(tree(&ac) != before, "{at}: something lies there, as after a kill");
                assert!(heal(&ac).unwrap());
                assert_eq!(tree(&ac), before, "{at}");
            }
            let dies = |x: &str| x == "after the second move";
            assert_eq!(lay(&ac, &p, None, false, T2, &World { dies: &dies, ..world() }, &Progress::new()).unwrap_err(), DIED);
            heal(&ac).unwrap();
            stands(&ac, "2");
            assert_eq!(there(&ac).unwrap().1.len(), over as usize, "the old one is kept");
            fs::remove_dir_all(&d).unwrap();
        }
    }

    #[test]
    fn a_player_who_stops_it_finds_the_game_as_it_was() {
        let (d, ac) = game("stopped");
        let (p, before) = (package(&d, "1"), tree(&ac));
        for at in &POINTS[..5] {
            let far = Progress::new();
            let stops = |x: &str| { if x == *at { far.stop.store(true, SeqCst); } false };
            assert_eq!(lay(&ac, &p, None, false, T1, &World { dies: &stops, ..world() }, &far).unwrap_err(), STOPPED, "{at}");
            assert_eq!(tree(&ac), before, "{at}");
        }
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn a_package_with_a_wrong_sum_or_cut_short_is_refused_with_nothing_written() {
        let (d, ac) = game("sum");
        let (p, before) = (package(&d, "1"), tree(&ac));
        let good = fs::read(&p).unwrap();
        let at = good.windows(6).position(|w| w == b"land 1").unwrap();
        let mut b = good.clone(); b[at + 300] ^= 1;
        let never = |x: &str| -> bool { panic!("it went on to {x}") };
        fs::write(&p, &b).unwrap();
        assert!(lay(&ac, &p, None, false, T1, &World { dies: &never, ..world() }, &Progress::new()).unwrap_err().contains("damaged"));
        fs::write(&p, &good[..good.len() - 5000]).unwrap();
        assert!(lay(&ac, &p, None, false, T1, &World { dies: &never, ..world() }, &Progress::new()).unwrap_err().contains("not a whole map package"));
        fs::write(&p, &good).unwrap();
        assert!(lay(&ac, &p, Some(&"0".repeat(64)), false, T1, &World { dies: &never, ..world() }, &Progress::new()).unwrap_err().contains("another sum"));
        // the package whole, but one file in it is not what its list says
        let f = files("1"); let mut l = list("1", &f); l.files[0].sha256 = "0".repeat(64);
        fs::write(&p, package_of(&l, &f)).unwrap();
        assert!(lay(&ac, &p, None, false, T1, &world(), &Progress::new()).unwrap_err().contains("land.kn5 came out damaged"));
        assert_eq!(tree(&ac), before);
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn no_room_a_running_game_and_a_folder_that_is_not_the_hubs_are_refused_with_nothing_written() {
        let (d, ac) = game("refused");
        let p = package(&d, "1");
        let before = tree(&ac);
        let need = list("1", &files("1")).bytes() + SPARE;
        let tight = move |_: &Path| Some(need - 1);
        assert!(lay(&ac, &p, None, false, T1, &World { free: &tight, ..world() }, &Progress::new()).unwrap_err().contains("not enough room"));
        assert!(lay(&ac, &p, None, false, T1, &World { game_runs: &|| true, ..world() }, &Progress::new()).unwrap_err().contains("is running"));
        assert_eq!(tree(&ac), before);
        let theirs = ac.join("content").join("tracks").join("t180b_desert");
        for marker in [None, Some(crate::MARKER_FILE), Some(MARKER)] {   // no marker, a track of the builder's, a marker that does not read
            fs::create_dir_all(&theirs).unwrap(); fs::write(theirs.join("a.kn5"), "theirs").unwrap();
            if let Some(m) = marker { fs::write(theirs.join(m), "{}").unwrap(); }
            let before = tree(&ac);
            assert!(lay(&ac, &p, None, true, T1, &world(), &Progress::new()).unwrap_err().contains("not laid in by the hub"), "{marker:?}");
            assert_eq!(tree(&ac), before);
            fs::remove_dir_all(&theirs).unwrap();
        }
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn a_game_started_while_it_is_laid_in_stops_it_before_the_move() {
        let (d, ac) = game("started");
        let (p, before, asked) = (package(&d, "1"), tree(&ac), AtomicUsize::new(0));
        let runs = || asked.fetch_add(1, SeqCst) > 0;
        assert!(lay(&ac, &p, None, false, T1, &World { game_runs: &runs, ..world() }, &Progress::new()).unwrap_err().contains("is running"));
        assert_eq!(tree(&ac), before);
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn a_package_that_would_write_outside_its_folder_or_holds_more_than_it_says_is_refused() {
        let d = scratch("names"); fs::create_dir_all(&d).unwrap();
        let p = d.join("x.zip");
        for bad in ["../x.txt", "a//b", "C:/x", "a\\b", "nul.txt", "a.", MARKER, crate::MARKER_FILE, ""] {
            let mut l = list("1", &files("1")); l.files[0].path = bad.into();
            assert!(read_list(&serde_json::to_string(&l).unwrap()).is_err(), "{bad:?}");
        }
        let mut l = list("1", &files("1")); l.files[0].path = "UI/ui_track.json".into();
        assert!(read_list(&serde_json::to_string(&l).unwrap()).unwrap_err().contains("twice"));
        l = list("1", &files("1")); l.folder = "ks_theirs".into();
        assert!(read_list(&serde_json::to_string(&l).unwrap()).is_err());
        let (f, l) = (files("1"), list("1", &files("1")));
        let own = |extra: (String, Vec<u8>, u32)| { let mut e = vec![(LIST.to_string(), serde_json::to_vec(&l).unwrap(), 0)]; e.extend(f.iter().map(|(p, b)| (format!("t180b_desert/{p}"), b.clone(), 0))); e.push(extra); zip(&e) };
        fs::write(&p, own(("../../evil.txt".into(), b"x".to_vec(), 0))).unwrap();
        assert!(open_package(&p).unwrap_err().contains("4 files and its list names 3"));
        fs::write(&p, own(("t180b_desert/l".into(), b"C:/".to_vec(), 0o120777))).unwrap();
        assert!(open_package(&p).unwrap_err().contains("a link"));
        for b in [&b""[..], b"PK", &[0u8; 400]] { fs::write(&p, b).unwrap(); assert!(open_package(&p).is_err()); }
        fs::remove_dir_all(&d).unwrap();
    }

    /// A small server on this machine: each connection is answered from `body`, honouring Range; the first is cut after `cut` bytes.
    fn serve(body: Vec<u8>, cut: usize) -> (String, std::sync::Arc<Mutex<Vec<usize>>>) {
        let l = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let at = format!("http://{}/map.zip", l.local_addr().unwrap());
        let asked = std::sync::Arc::new(Mutex::new(Vec::new()));
        let seen = asked.clone();
        std::thread::spawn(move || for c in l.incoming().take(3) {
            let mut c = c.unwrap();
            let mut q = Vec::new(); let mut b = [0u8; 1024];
            while !q.windows(4).any(|w| w == b"\r\n\r\n") { let n = c.read(&mut b).unwrap(); if n == 0 { break; } q.extend(&b[..n]); }
            let q = String::from_utf8_lossy(&q).to_ascii_lowercase();
            let from: usize = q.lines().find_map(|l| l.strip_prefix("range: bytes=")).and_then(|r| r.trim().trim_end_matches('-').parse().ok()).unwrap_or(0);
            let first = seen.lock().unwrap().is_empty();
            seen.lock().unwrap().push(from);
            let part = &body[from..];
            let head = if from > 0 { format!("HTTP/1.1 206 Partial Content\r\nContent-Range: bytes {from}-{}/{}\r\n", body.len() - 1, body.len()) } else { "HTTP/1.1 200 OK\r\n".into() };
            let _ = c.write_all(format!("{head}Content-Length: {}\r\nConnection: close\r\n\r\n", part.len()).as_bytes());
            let _ = c.write_all(if first && cut > 0 { &part[..cut.min(part.len())] } else { part });
        });
        (at, asked)
    }

    #[test]
    fn a_fetch_that_breaks_off_goes_on_from_there_and_the_map_is_laid_in() {
        let (d, ac) = game("fetch");
        let data = d.join("data"); fs::create_dir_all(&data).unwrap();
        let body = fs::read(package(&d, "1")).unwrap();
        let k = open_package(&d.join("map 1.zip")).unwrap();
        let (url, asked) = serve(body.clone(), 100_000);
        let src = Source { format: 1, name: "The Desert".into(), version: "1".into(), url, bytes: body.len() as u64, sha256: k.sum.clone() };
        let go = || fetch_and_lay(&ac, &data, &src, "=http", false, T1, &world(), &Progress::new());
        let before = tree(&ac);
        let e = go().unwrap_err();
        assert!(e.contains("goes on from there"), "{e}");
        assert_eq!(tree(&ac), before);
        go().unwrap();
        stands(&ac, "1");
        assert_eq!(*asked.lock().unwrap(), vec![0, 100_000]);
        assert!(!data.join("map_fetched").exists(), "the fetched package goes when the map stands");
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn a_fetched_package_that_is_not_the_one_described_is_not_laid_in_and_not_kept() {
        let (d, ac) = game("fetch-wrong");
        let data = d.join("data"); fs::create_dir_all(&data).unwrap();
        let body = fs::read(package(&d, "1")).unwrap();
        let before = tree(&ac);
        let (url, _) = serve(body.clone(), 0);
        let src = Source { format: 1, name: "The Desert".into(), version: "1".into(), url, bytes: body.len() as u64, sha256: "0".repeat(64) };
        assert!(fetch_and_lay(&ac, &data, &src, "=http", false, T1, &world(), &Progress::new()).unwrap_err().contains("another sum"));
        // and with the one address the app allows, a plain http one is refused by curl itself
        assert!(fetch(&src, &data.join("map_fetched"), HTTPS, &world(), &Progress::new()).is_err());
        assert_eq!(tree(&ac), before);
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn the_address_is_empty_as_shipped_and_only_https_is_kept() {
        let d = scratch("source"); fs::create_dir_all(&d).unwrap();
        assert_eq!(source_of(&d), "");
        for bad in ["http://a.b/c", "https://", "https:///x", "file:///c:/x", "https://a b", "https://a/\"x", "-o x"] { assert!(set_source(&d, bad).is_err(), "{bad}"); }
        assert_eq!(set_source(&d, " https://example.org/map.json ").unwrap(), "https://example.org/map.json");
        assert_eq!(source_of(&d), "https://example.org/map.json");
        set_source(&d, "").unwrap();
        assert_eq!(source_of(&d), "");
        fs::remove_dir_all(&d).unwrap();
    }

    /// A real package into a made-up game folder, with its times: T180_MAP_PACKAGE and T180_MAP_GAME, then `-- --ignored --nocapture a_real_package`.
    #[test]
    #[ignore]
    fn a_real_package_is_laid_in_within_five_minutes() {
        let (p, ac) = (PathBuf::from(std::env::var_os("T180_MAP_PACKAGE").unwrap()), PathBuf::from(std::env::var_os("T180_MAP_GAME").unwrap()));
        assert!(!ac.join("acs.exe").exists(), "never the player's own game");
        fs::create_dir_all(ac.join("content").join("tracks")).unwrap();
        static R: Progress = Progress::new();
        std::thread::spawn(|| { let (t, mut was) = (Instant::now(), ""); loop { let s = *R.step.lock().unwrap(); if s != was { println!("{:6.1} s  {s}", t.elapsed().as_secs_f64()); was = s; } std::thread::sleep(Duration::from_millis(50)); } });
        let l = lay(&ac, &p, None, true, T1, &World { free: &win::free, pack_until: PACK_UNTIL, ..world() }, &R).unwrap();
        println!("{l:?}");
        assert!(l.seconds < 300.0);
    }
}
