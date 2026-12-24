// music.rs: THE PLAYER'S OWN MUSIC for the hub's speakers (app/home/world/sound/music.js): one folder they pick, and the music files lying in it. READ ONLY: nothing here
// writes, moves or creates anything in that folder. What is kept is the folder's own path, in the app data folder (FOLDER_FILE).
//
//   music_pick()    the system's folder dialog; what is picked is remembered and listed. The page never names a folder: it cannot, there is no command that takes one
//   music_folder()  -> { folder, base, files: [name], skipped: [{ name, why }] }, folder null while none is picked (or the one picked is gone: `why` says so)
//   the address     <base><the file's name, percent-encoded>: a song by the piece, for an <audio> to stream, so no song is ever whole in the page. One range at a time, at
//                   most PIECE_MAX_BYTES of it whatever is asked (tauri's own asset protocol does the same); the player asks on from there
//
// WHAT IS HANDED OVER (playable): a file directly in the folder, by its bare name; whose real place, links followed, is that folder too; with a music file's ending and
// a music file's first bytes; not empty and not over FILE_MAX_BYTES. Every piece is judged again, so a file changed under the player is judged as it is now.
use std::fs;
use std::path::{Component, Path, PathBuf};
use tauri::http::{header, Request, Response, StatusCode};

pub const SCHEME: &str = "hubmusic";
const FOLDER_FILE: &str = "music-folder.txt";
pub const FILE_MAX_BYTES: u64 = 2 * 1024 * 1024 * 1024;
pub const PIECE_MAX_BYTES: u64 = 1024 * 1024;
const FILES_MAX: usize = 5000;
const KINDS: &[(&str, &str)] = &[("mp3", "audio/mpeg"), ("wav", "audio/wav"), ("flac", "audio/flac"), ("ogg", "audio/ogg"), ("oga", "audio/ogg"), ("opus", "audio/ogg"), ("m4a", "audio/mp4"), ("aac", "audio/aac")];

#[derive(serde::Serialize, Debug, PartialEq)]
pub struct Skipped { pub name: String, pub why: String }
#[derive(serde::Serialize, Debug, Default, PartialEq)]
pub struct Songs { pub folder: Option<String>, pub base: String, pub files: Vec<String>, pub skipped: Vec<Skipped>, pub why: Option<String> }

fn kind_of(p: &Path) -> Option<&'static str> {
    let e = p.extension()?.to_str()?.to_ascii_lowercase();
    KINDS.iter().find(|(k, _)| *k == e).map(|(_, mime)| *mime)
}

/// Whether a file's first bytes are those of a music file: an ID3 tag, an MPEG or AAC frame, RIFF WAVE, FLAC, Ogg, or an MP4.
fn begins_as_music(b: &[u8]) -> bool {
    b.starts_with(b"ID3") || (b.len() > 1 && b[0] == 0xff && b[1] & 0xe0 == 0xe0) || b.starts_with(b"fLaC") || b.starts_with(b"OggS")
        || (b.len() >= 12 && &b[0..4] == b"RIFF" && &b[8..12] == b"WAVE") || (b.len() >= 8 && &b[4..8] == b"ftyp")
}

/// The file `name` of the folder that may be handed over, its real place, its length and its kind; or why not.
pub fn playable(folder: &Path, name: &str) -> Result<(PathBuf, u64, &'static str), String> {
    use std::io::Read;
    let bare = !name.contains([':', '/', '\\', '\0']) && { let mut c = Path::new(name).components(); matches!(c.next(), Some(Component::Normal(_))) && c.next().is_none() };
    if !bare { return Err("refused: not the name of a file".into()); }
    let home = fs::canonicalize(folder).map_err(|e| format!("refused: the music folder: {e}"))?;
    let p = fs::canonicalize(home.join(name)).map_err(|e| format!("refused: {e}"))?;
    if p.parent() != Some(home.as_path()) { return Err("refused: it leads out of the music folder".into()); }
    let md = fs::metadata(&p).map_err(|e| format!("refused: {e}"))?;
    if !md.is_file() { return Err("refused: not a file".into()); }
    let mime = kind_of(&p).ok_or("refused: not a music file")?;
    if md.len() == 0 { return Err("refused: it is empty".into()); }
    if md.len() > FILE_MAX_BYTES { return Err(format!("refused: {} bytes, over the {FILE_MAX_BYTES} byte cap", md.len())); }
    let mut head = Vec::with_capacity(12);
    fs::File::open(&p).and_then(|f| f.take(12).read_to_end(&mut head)).map_err(|e| format!("it cannot be read: {e}"))?;
    if !begins_as_music(&head) { return Err("refused: named as music, but it does not begin as a music file".into()); }
    Ok((p, md.len(), mime))
}

/// The music in the folder by name, in the order a person reads it (letters of either case together), and what was left out and why. Files that are not named as music are not mentioned.
pub fn songs_in(folder: &Path) -> Result<(Vec<String>, Vec<Skipped>), String> {
    let mut files = Vec::new(); let mut skipped = Vec::new();
    for e in fs::read_dir(folder).map_err(|e| format!("the music folder cannot be read: {e}"))? {
        let Ok(e) = e else { continue };
        if kind_of(&e.path()).is_none() { continue; }
        let Ok(name) = e.file_name().into_string() else { skipped.push(Skipped { name: e.file_name().to_string_lossy().into_owned(), why: "its name cannot be read".into() }); continue };
        if files.len() >= FILES_MAX { skipped.push(Skipped { name, why: format!("only the first {FILES_MAX} are taken") }); continue; }
        match playable(folder, &name) { Ok(_) => files.push(name), Err(why) => skipped.push(Skipped { name, why }) }
    }
    files.sort_by_key(|n| (n.to_lowercase(), n.clone())); skipped.sort_by(|a, b| a.name.cmp(&b.name));
    Ok((files, skipped))
}

/// "%41" and the like undone; None where it is not well made or not UTF-8.
fn unescape(s: &str) -> Option<String> {
    let b = s.as_bytes(); let mut out = Vec::with_capacity(b.len()); let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' { let h = b.get(i + 1..i + 3)?; if !h.iter().all(u8::is_ascii_hexdigit) { return None; } out.push(u8::from_str_radix(std::str::from_utf8(h).ok()?, 16).ok()?); i += 3; } else { out.push(b[i]); i += 1; }
    }
    String::from_utf8(out).ok()
}

/// The first and last byte to send for a Range header of a file of `total` bytes, at most PIECE_MAX_BYTES of it. None: there is no such part. No header asks from the beginning.
fn part_of(range: Option<&str>, total: u64) -> Option<(u64, u64)> {
    let (from, to) = match range {
        None => (0, total - 1),
        Some(r) => { let (a, b) = r.trim().strip_prefix("bytes=")?.split_once('-')?; let (a, b) = (a.trim(), b.trim());
            if a.is_empty() { let n: u64 = b.parse().ok()?; if n == 0 { return None; } (total.saturating_sub(n), total - 1) }
            else { (a.parse().ok()?, if b.is_empty() { total - 1 } else { b.parse::<u64>().ok()?.min(total - 1) }) } }
    };
    if from >= total || to < from { return None; }
    Some((from, to.min(from + (PIECE_MAX_BYTES - 1))))
}

/// The answer to one request of the player's: a piece of a song, or a refusal with no bytes of anything in it.
pub fn answer(folder: Option<&Path>, path: &str, range: Option<&str>) -> Response<Vec<u8>> {
    use std::io::{Read, Seek, SeekFrom};
    let say = |code: StatusCode, why: String| Response::builder().status(code).header(header::CONTENT_TYPE, "text/plain; charset=utf-8").header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*").body(why.into_bytes()).expect("a plain answer");
    let Some(folder) = folder else { return say(StatusCode::NOT_FOUND, "no music folder is picked".into()) };
    let Some(name) = unescape(path.strip_prefix('/').unwrap_or(path)) else { return say(StatusCode::BAD_REQUEST, "refused: not the name of a file".into()) };
    let (p, total, mime) = match playable(folder, &name) { Ok(x) => x, Err(why) => return say(StatusCode::FORBIDDEN, why) };
    let Some((from, to)) = part_of(range, total) else { return say(StatusCode::RANGE_NOT_SATISFIABLE, format!("no such part of {total} bytes")) };
    let mut out = vec![0u8; (to - from + 1) as usize];
    if let Err(e) = fs::File::open(&p).and_then(|mut f| { f.seek(SeekFrom::Start(from))?; f.read_exact(&mut out) }) { return say(StatusCode::INTERNAL_SERVER_ERROR, format!("it cannot be read: {e}")); }
    // (the page is another origin than this address: without the first of these its sound engine is given silence)
    Response::builder().status(StatusCode::PARTIAL_CONTENT).header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*").header(header::CONTENT_TYPE, mime).header(header::ACCEPT_RANGES, "bytes")
        .header(header::CONTENT_RANGE, format!("bytes {from}-{to}/{total}")).header(header::CONTENT_LENGTH, out.len()).header(header::CACHE_CONTROL, "no-store").body(out).expect("a piece")
}

/// The remembered folder, or None. One on another computer is refused before it is looked up, as world.rs does.
fn recall(data: &Path) -> Result<Option<PathBuf>, String> {
    match fs::read_to_string(data.join(FOLDER_FILE)) {
        Ok(s) if s.trim().is_empty() => Ok(None),
        Ok(s) => { let p = PathBuf::from(s.trim_end_matches(['\r', '\n'])); crate::world::not_remote(&p)?; Ok(Some(p)) }
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(format!("the music folder's name cannot be read: {e}")),
    }
}

fn list(data: &Path) -> Result<Songs, String> {
    let base = if cfg!(windows) { format!("http://{SCHEME}.localhost/") } else { format!("{SCHEME}://localhost/") };
    let Some(f) = recall(data)? else { return Ok(Songs { base, ..Default::default() }) };
    let folder = Some(f.to_string_lossy().into_owned());
    Ok(match songs_in(&f) { Ok((files, skipped)) => Songs { folder, base, files, skipped, why: None }, Err(why) => Songs { folder, base, why: Some(why), ..Default::default() } })
}

#[tauri::command]
pub async fn music_folder(app: tauri::AppHandle) -> Result<Songs, String> {
    let data = crate::data_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || list(&data)).await.map_err(|e| format!("the look into the music folder stopped: {e}"))?
}

/// Picked: remembered and listed. The dialog closed with nothing picked: None, and all is as it was.
#[tauri::command]
pub async fn music_pick(app: tauri::AppHandle, window: tauri::WebviewWindow) -> Result<Option<Songs>, String> {
    use tauri_plugin_dialog::DialogExt;
    let data = crate::data_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        let Some(p) = app.dialog().file().set_title("The folder your music is in").set_parent(&window).blocking_pick_folder() else { return Ok(None) };
        let p = p.into_path().map_err(|e| format!("that is not a folder on this computer: {e}"))?;
        crate::world::not_remote(&p)?; songs_in(&p)?;
        crate::write_atomic(&data.join(FOLDER_FILE), &p.to_string_lossy())?;
        list(&data).map(Some)
    }).await.map_err(|e| format!("the folder dialog stopped: {e}"))?
}

/// The address's handler, off the page's thread (lib.rs run).
pub fn serve(app: tauri::AppHandle, q: Request<Vec<u8>>, done: tauri::UriSchemeResponder) {
    tauri::async_runtime::spawn_blocking(move || {
        let folder = crate::data_dir(&app).and_then(|d| recall(&d)).unwrap_or_else(|e| { eprintln!("the hub's music: {e}"); None });
        done.respond(answer(folder.as_deref(), q.uri().path(), q.headers().get(header::RANGE).and_then(|v| v.to_str().ok())));
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A folder of music with a song, and beside it, outside, things nobody may have.
    fn made(tag: &str) -> (PathBuf, PathBuf) {
        let d = std::env::temp_dir().join(format!("t180tb-test-music-{tag}-{}", std::process::id())); let _ = fs::remove_dir_all(&d);
        let m = d.join("music"); fs::create_dir_all(m.join("sub")).unwrap(); fs::create_dir_all(d.join("music2")).unwrap();
        let song: Vec<u8> = b"ID3".iter().copied().chain((0..3_000_000u32).map(|i| i as u8)).collect();
        for p in [m.join("a song & é.mp3"), m.join("sub").join("deep.mp3"), d.join("outside.mp3"), d.join("music2").join("near.mp3")] { fs::write(p, &song).unwrap(); }
        fs::write(m.join("letter.txt"), b"ID3 private").unwrap(); fs::write(m.join("not.mp3"), b"MZ a program").unwrap(); fs::write(m.join("empty.wav"), b"").unwrap();
        (d, m)
    }

    #[test]
    fn nothing_outside_the_music_folder_is_handed_over() {
        let (d, m) = made("out");
        let abs = d.join("outside.mp3").to_string_lossy().into_owned();
        let mut bad: Vec<String> = ["../outside.mp3", "..\\outside.mp3", "../music2/near.mp3", "sub/deep.mp3", "sub\\deep.mp3", "sub", "", ".", "..", "C:outside.mp3", "a song & é.mp3:hidden", "a song & é.mp3/", "./a song & é.mp3",
            "\\\\host\\share\\x.mp3", "letter.txt", "not.mp3", "empty.wav", "missing.mp3"].iter().map(|s| s.to_string()).collect();
        bad.push(abs);
        // links that lead out: a folder's junction any account can make; a file's own link needs a right not every account has, so it is tried where it can be made
        #[cfg(windows)] {
            let made = std::process::Command::new("cmd").args(["/c", "mklink", "/J"]).arg(m.join("way.mp3")).arg(d.join("music2")).output().unwrap(); assert!(made.status.success(), "no junction could be made");
            assert!(playable(&m, "way.mp3").unwrap_err().contains("leads out")); bad.push("way.mp3".into()); bad.push("way.mp3/near.mp3".into());
        }
        #[cfg(windows)] if std::os::windows::fs::symlink_file(d.join("outside.mp3"), m.join("link.mp3")).is_ok() { bad.push("link.mp3".into()); }
        #[cfg(unix)] { std::os::unix::fs::symlink(d.join("outside.mp3"), m.join("link.mp3")).unwrap(); bad.push("link.mp3".into()); }
        for b in &bad {
            assert!(playable(&m, b).is_err(), "{b} was let through");
            let esc: String = b.bytes().map(|c| format!("%{c:02X}")).collect();
            for path in [format!("/{esc}"), format!("/{}", b.replace(' ', "%20"))] {
                let r = answer(Some(&m), &path, Some("bytes=0-")); assert_ne!(r.status(), StatusCode::PARTIAL_CONTENT, "{path}"); assert!(!r.body().starts_with(b"ID3"), "{path}: bytes of a file");
            }
        }
        assert!(playable(&m, "a song & é.mp3").is_ok(), "the song itself is let through");
        assert_eq!(answer(None, "/a%20song%20%26%20%C3%A9.mp3", None).status(), StatusCode::NOT_FOUND, "no folder picked");
        assert_eq!(songs_in(&m).unwrap().0, vec!["a song & é.mp3".to_string()], "the list has the one song");
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn a_song_comes_in_pieces_that_join_into_the_whole() {
        let (d, m) = made("pieces"); let whole = fs::read(m.join("a song & é.mp3")).unwrap(); let path = "/a%20song%20%26%20%C3%A9.mp3"; let mut got = Vec::new();
        while got.len() < whole.len() {
            let r = answer(Some(&m), path, Some(&format!("bytes={}-", got.len()))); assert_eq!(r.status(), StatusCode::PARTIAL_CONTENT); assert!(r.body().len() as u64 <= PIECE_MAX_BYTES);
            assert_eq!(r.headers()[header::CONTENT_RANGE], format!("bytes {}-{}/{}", got.len(), got.len() + r.body().len() - 1, whole.len()).as_str()); got.extend_from_slice(r.body());
        }
        assert!(got == whole);
        assert_eq!(part_of(Some("bytes=-10"), 100), Some((90, 99))); assert_eq!(part_of(Some("bytes=5-7"), 100), Some((5, 7)));
        for bad in ["bytes=100-", "bytes=7-5", "bytes=-0", "bytes=a-b", "lines=0-1", "bytes=99999999999999999999-"] { assert_eq!(part_of(Some(bad), 100), None, "{bad}"); }
        fs::remove_dir_all(&d).unwrap();
    }
}
