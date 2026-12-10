// replays.rs (L320 C): Media ▸ Replays, the hub's own replay page, as Content Manager's (gro-ove/actools e5e5c94). It works ONLY on files in
// Documents\Assetto Corsa\replay and its sub-folders one level down (a sub-folder's name is the replay's category; AC's autosave folder is "temp").
//
//   replays_list()            -> [{ name, path, mtime, size, category }], newest first: every .acreplay, and every file with no ending (AC can save one
//                                with none; 1 of 115 on D, 2026-12-10, a v16 replay by its header). CM's own __cm_tmp_*.tmp files are not replays.
//   replay_play(path)         CM plays it: "Content Manager.exe" "<the file>", which CM's ArgumentsHandler.cs:205-216 ProcessArgument hands to
//                                ProcessInputFile (:259-274): a .acreplay, or any file directly in the replay folder, goes to GameWrapper.StartReplayAsync.
//                                CM then writes race.ini [REPLAY] ACTIVE=1, FILENAME=<the name relative to the replay folder> and [RACE] MODEL, TRACK,
//                                CONFIG_TRACK (AcTools/Processes/Game.Properties.cs:759-790, Game.cs:362-378) and starts AC. CM's `acmanager://replay?url=`
//                                route (ArgumentsHandler.Commands.cs:245-246, ProcessReplay :500) is for a REMOTE file: it downloads it (zip or .acreplay)
//                                to a temp file and then takes the same ProcessInputFile path. So the hub hands CM the file, as Go hands CM its link.
//                                Refused while acs.exe runs, and with no CM.
//   replay_keep(path)         CM's Keep replay (SelectedReplayPage.xaml.cs:263-268): an autosave (in "temp") moves up into the replay folder itself, where
//                                AC does not replace it. AC keeps only its last few autosaves in temp (his 12-05 04:08 replay was lost that way).
//   replay_rename(path, name) in its own folder, as <name>.acreplay. CM refuses a name with [ or ] (ReplayObject.cs Name); so does this, and every
//                                character or name Windows refuses.
//   replay_delete(path)       to the Recycle Bin, as CM's delete (FileAcManager.cs:102-103 RecycleVisible: SHFileOperation with FOF_ALLOWUNDO,
//                                FOF_NOCONFIRMATION and FOF_WANTNUKEWARNING, so Windows warns before a file that cannot go to the bin is destroyed).
//                                Not a hard delete. The page asks first, as CM does.
//   replay_show(path)         Explorer opens the folder with the file selected.
// Keep and rename never replace a file: the new name is made as a hard link (which fails when the name is taken) and the old name is then removed;
// where a hard link is refused (not NTFS), a checked rename. A name already taken is refused, and both files are left as they were.
// THE GUARD (world.rs's pattern): the path and the replay folder are canonicalised (links and `..` resolved) and the file must be a replay directly in
// the folder or in one sub-folder of it; anything else is refused with an Err that starts "refused:". The process boundary is the Os trait: the tests
// pass a mock that records what WOULD run; RealOs is used only by the commands.

use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use crate::home::MediaFile;

pub const REPLAY_DIR: &str = "replay";
pub const AUTOSAVE: &str = "temp";
pub const EXT: &str = "acreplay";
pub const NAME_MAX_CHARS: usize = 120;
const CM_TMP: &str = "__cm_tmp_";

/// A replay's file name: a .acreplay, or no ending at all; never CM's temporary files or a name starting with a dot.
pub fn is_replay_name(p: &Path) -> bool {
    let Some(n) = p.file_name().and_then(|n| n.to_str()) else { return false };
    if n.starts_with('.') || n.to_ascii_lowercase().starts_with(CM_TMP) { return false; }
    match p.extension().and_then(|e| e.to_str()) { None => true, Some(e) => e.eq_ignore_ascii_case(EXT) }
}

/// A canonical path as Windows programs take it: \\?\C:\x → C:\x, \\?\UNC\server\share → \\server\share. Explorer, the shell's delete and CM do
/// not take the \\?\ form.
pub fn plain(p: &Path) -> PathBuf {
    let s = p.to_string_lossy();
    if let Some(r) = s.strip_prefix(r"\\?\UNC\") { return PathBuf::from(format!(r"\\{r}")); }
    if let Some(r) = s.strip_prefix(r"\\?\") { return PathBuf::from(r); }
    p.to_path_buf()
}

fn s(p: &Path) -> String { p.to_string_lossy().into_owned() }

fn sub_dirs(d: &Path) -> Vec<PathBuf> {
    fs::read_dir(d).map(|rd| rd.filter_map(|e| e.ok()).map(|e| e.path()).filter(|p| p.is_dir()).collect()).unwrap_or_default()
}

fn files_in(dir: &Path, category: Option<&str>, out: &mut Vec<MediaFile>) {
    let Ok(rd) = fs::read_dir(dir) else { return };
    for e in rd.filter_map(|e| e.ok()) {
        let p = e.path();
        let Ok(md) = e.metadata() else { continue };
        if !md.is_file() || !is_replay_name(&p) { continue; }
        let mtime = md.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map_or(0, |d| d.as_millis() as u64);
        let file = p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
        let name = if p.extension().is_some() { p.file_stem().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default() } else { file };
        out.push(MediaFile { name, path: s(&p), mtime, size: md.len(), category: category.map(str::to_string) });
    }
}

/// `docs` is Documents\Assetto Corsa. A missing folder gives an empty list. Newest first, then by name.
pub fn list(docs: &Path) -> Vec<MediaFile> {
    let dir = docs.join(REPLAY_DIR);
    let mut v = Vec::new();
    files_in(&dir, None, &mut v);
    for sub in sub_dirs(&dir) {
        let Some(c) = sub.file_name().and_then(|n| n.to_str()).map(str::to_string) else { continue };
        files_in(&sub, Some(&c), &mut v);
    }
    v.sort_by(|a, b| b.mtime.cmp(&a.mtime).then(a.name.cmp(&b.name)).then(a.path.cmp(&b.path)));
    v
}

/// Where a replay is: the canonical replay folder, the canonical file, its category (None: directly in the folder).
#[derive(Debug)]
pub struct Spot { pub dir: PathBuf, pub file: PathBuf, pub category: Option<String> }

/// THE GUARD. Ok only for a replay file directly in <docs>\replay or in one sub-folder of it, judged where its canonical path lands. A network
/// path (\\host\share, \\?\UNC\) is refused first, before anything is looked up (world.rs not_remote; L321).
pub fn spot(docs: &Path, path: &Path) -> Result<Spot, String> {
    crate::world::not_remote(path)?;
    let dir = fs::canonicalize(docs.join(REPLAY_DIR))
        .map_err(|e| format!("refused: Documents\\Assetto Corsa has no replay folder ({e})"))?;
    let file = fs::canonicalize(path).map_err(|e| format!("refused: {}: {e}", path.display()))?;
    let md = fs::metadata(&file).map_err(|e| format!("refused: {}: {e}", path.display()))?;
    if !md.is_file() { return Err(format!("refused: {} is not a file", path.display())); }
    let parent = file.parent();
    let category = if parent == Some(dir.as_path()) { None }
        else if parent.and_then(Path::parent) == Some(dir.as_path()) { parent.and_then(|p| p.file_name()).map(|n| n.to_string_lossy().into_owned()) }
        else { return Err(format!("refused: {} is not in AC's replay folder or one folder inside it", path.display())); };
    if !is_replay_name(&file) { return Err(format!("refused: {} is not a replay (a .acreplay, or a file with no ending)", path.display())); }
    Ok(Spot { dir, file, category })
}

/// A new name as typed, made a file name's stem: trimmed, a typed ".acreplay" dropped. Err (starting "refused:") says why a name is refused.
pub fn clean_name(raw: &str) -> Result<String, String> {
    let mut n = raw.trim();
    let low = n.to_ascii_lowercase();
    if low.ends_with(".acreplay") { n = n[..n.len() - ".acreplay".len()].trim_end(); }
    if n.is_empty() { return Err("refused: a replay needs a name".into()); }
    if n.chars().count() > NAME_MAX_CHARS { return Err(format!("refused: a name is at most {NAME_MAX_CHARS} characters")); }
    if let Some(c) = n.chars().find(|c| c.is_control() || "<>:\"/\\|?*[]".contains(*c)) {
        return Err(format!("refused: a replay's name cannot hold {c:?} (Windows refuses < > : \" / \\ | ? * in a name, and Content Manager [ and ])"));
    }
    if n.starts_with('.') || n.ends_with('.') { return Err("refused: a name cannot start or end with a dot".into()); }
    if n.to_ascii_lowercase().starts_with(CM_TMP) { return Err(format!("refused: {CM_TMP} names are Content Manager's temporary files")); }
    let stem = n.split('.').next().unwrap_or("").trim_end().to_ascii_uppercase();
    let reserved = ["CON", "PRN", "AUX", "NUL"].contains(&stem.as_str())
        || (stem.len() == 4 && (stem.starts_with("COM") || stem.starts_with("LPT")) && stem.as_bytes()[3].is_ascii_digit() && stem.as_bytes()[3] != b'0');
    if reserved { return Err(format!("refused: {stem} is a name Windows keeps for a device")); }
    Ok(n.to_string())
}

/// Move `from` to `to`, never replacing a file at `to`.
fn move_new(from: &Path, to: &Path) -> Result<(), String> {
    let taken = |to: &Path| format!("refused: a replay named {} is already there; nothing was moved", to.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default());
    if fs::symlink_metadata(to).is_ok() { return Err(taken(to)); }
    match fs::hard_link(from, to) {
        Ok(()) => fs::remove_file(from).map_err(|e| format!("{} now has the new name {} too, but the old name could not be removed: {e}", from.display(), to.display())),
        Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => Err(taken(to)),
        Err(_) => {
            // no hard links here (not NTFS): a checked rename. The check is again just before it, and on Windows a rename can replace a file
            // that appears in between; the window is the time between these two lines.
            if fs::symlink_metadata(to).is_ok() { return Err(taken(to)); }
            fs::rename(from, to).map_err(|e| format!("{} could not be moved to {}: {e}", from.display(), to.display()))
        }
    }
}

/// Keep replay: an autosave in "temp" moves up into the replay folder. The new path.
pub fn keep(docs: &Path, path: &Path) -> Result<PathBuf, String> {
    let sp = spot(docs, path)?;
    if !sp.category.as_deref().map_or(false, |c| c.eq_ignore_ascii_case(AUTOSAVE)) {
        return Err(format!("refused: {} is not an autosave: only a replay in AC's \"{AUTOSAVE}\" folder is kept this way", path.display()));
    }
    let to = sp.dir.join(sp.file.file_name().ok_or_else(|| format!("refused: {} has no file name", path.display()))?);
    move_new(&sp.file, &to)?;
    Ok(plain(&to))
}

/// Rename in its own folder, to <name>.acreplay. The new path.
pub fn rename(docs: &Path, path: &Path, name: &str) -> Result<PathBuf, String> {
    let sp = spot(docs, path)?;
    let n = clean_name(name)?;
    let folder = sp.file.parent().ok_or_else(|| format!("refused: {} has no folder", path.display()))?;
    let to = folder.join(format!("{n}.{EXT}"));
    if to.as_os_str() == sp.file.as_os_str() { return Ok(plain(&to)); }
    if s(&to).to_lowercase() == s(&sp.file).to_lowercase() {
        // a change of case only: the same file, so nothing can be replaced
        fs::rename(&sp.file, &to).map_err(|e| format!("{} could not be renamed: {e}", path.display()))?;
        return Ok(plain(&to));
    }
    move_new(&sp.file, &to)?;
    Ok(plain(&to))
}

/// What runs outside this process. The tests pass a mock.
pub trait Os {
    /// The file to the Recycle Bin, by the shell's own delete, with CM's flags (see the header).
    fn recycle(&self, file: &Path) -> Result<(), String>;
    /// Explorer, the file selected.
    fn reveal(&self, file: &Path) -> Result<(), String>;
    /// Content Manager started with the file as its one argument; not waited on.
    fn play(&self, cm: &Path, file: &Path) -> Result<(), String>;
}

/// Delete: to the Recycle Bin. Ok only when the file is gone afterwards.
pub fn delete(docs: &Path, path: &Path, os: &dyn Os) -> Result<(), String> {
    let sp = spot(docs, path)?;
    os.recycle(&plain(&sp.file))?;
    if fs::symlink_metadata(&sp.file).is_ok() { return Err(format!("{} is still there: it was not moved to the Recycle Bin", path.display())); }
    Ok(())
}

pub fn reveal(docs: &Path, path: &Path, os: &dyn Os) -> Result<(), String> {
    let sp = spot(docs, path)?;
    os.reveal(&plain(&sp.file))
}

/// Play: CM plays it. Refused with no CM, while AC runs, and for a file with no ending in a sub-folder (CM's ProcessInputFile takes a file with no
/// ending only from the replay folder itself).
pub fn play(docs: &Path, path: &Path, cm: Option<&Path>, ac_running: bool, os: &dyn Os) -> Result<(), String> {
    let sp = spot(docs, path)?;
    if sp.category.is_some() && sp.file.extension().is_none() {
        return Err(format!("refused: Content Manager plays a replay with no .acreplay ending only from the replay folder itself; rename {} first", path.display()));
    }
    let cm = cm.ok_or_else(|| "Content Manager was not found: the hub hands a replay to Content Manager to play".to_string())?;
    if ac_running { return Err("Assetto Corsa is already running".into()); }
    os.play(cm, &plain(&sp.file))
}

// ---- the real processes ----

/// SHFileOperation FO_DELETE with CM's RecycleVisible flags (FOF_ALLOWUNDO 0x40 | FOF_NOCONFIRMATION 0x10 | FOF_WANTNUKEWARNING 0x4000), run by
/// Windows PowerShell 5.1 (on every Windows 10 and 11), so the hub takes no new crate. The path rides an environment variable, never the command line.
/// Exit 0: done; -1: the user declined Windows' warning, so the file stays; anything else: SHFileOperation's own code.
const RECYCLE_PS: &str = r#"$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class T180Recycle {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public struct Op { public IntPtr hwnd; public uint wFunc; public string pFrom; public string pTo; public ushort fFlags;
    [MarshalAs(UnmanagedType.Bool)] public bool fAnyOperationsAborted; public IntPtr hNameMappings; public string lpszProgressTitle; }
  [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SHFileOperationW(ref Op op);
  public static int Go(string p) {
    var op = new Op(); op.wFunc = 3; op.pFrom = p + "\0\0"; op.fFlags = 0x40 | 0x10 | 0x4000;
    int r = SHFileOperationW(ref op);
    return op.fAnyOperationsAborted ? -1 : r;
  }
}
'@
exit [T180Recycle]::Go($env:T180_RECYCLE_PATH)
"#;

pub struct RealOs;
impl Os for RealOs {
    fn recycle(&self, file: &Path) -> Result<(), String> {
        let utf16: Vec<u8> = RECYCLE_PS.encode_utf16().flat_map(|u| u.to_le_bytes()).collect();
        let mut c = std::process::Command::new("powershell.exe");
        c.args(["-NoProfile", "-NonInteractive", "-EncodedCommand", &crate::home::base64(&utf16)]).env("T180_RECYCLE_PATH", file);
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            c.creation_flags(0x0800_0000);   // CREATE_NO_WINDOW: Windows' own progress or warning still shows
        }
        let out = c.output().map_err(|e| format!("could not start Windows PowerShell for the Recycle Bin: {e}"))?;
        match out.status.code() {
            Some(0) => Ok(()),
            Some(-1) => Err(format!("{} was not deleted: Windows' warning was declined", file.display())),
            code => Err(format!("{} was not moved to the Recycle Bin (code {code:?}): {}", file.display(), String::from_utf8_lossy(&out.stderr).trim())),
        }
    }
    fn reveal(&self, file: &Path) -> Result<(), String> {
        let mut c = std::process::Command::new("explorer.exe");
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            // a Windows file name cannot hold '"', so the quotes cannot be broken out of; Explorer wants /select,"<path>" as one raw argument
            c.raw_arg(format!("/select,\"{}\"", file.display()));
        }
        #[cfg(not(windows))]
        { c.arg(file); }
        c.spawn().map(|_| ()).map_err(|e| format!("could not open Explorer: {e}"))   // Explorer's exit code says nothing; not waited on
    }
    fn play(&self, cm: &Path, file: &Path) -> Result<(), String> {
        use crate::launch::Starter;
        crate::launch::RealStarter.start(cm, &[s(file)], cm.parent().unwrap_or(Path::new(".")))
    }
}

// ---- the commands (lib.rs registers them) ----

fn docs(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    use tauri::Manager;
    Ok(app.path().document_dir().map_err(|e| format!("no Documents folder: {e}"))?.join("Assetto Corsa"))
}
fn out(p: PathBuf) -> String { s(&plain(&p)) }

#[tauri::command]
pub fn replays_list(app: tauri::AppHandle) -> Result<Vec<MediaFile>, String> { Ok(list(&docs(&app)?)) }

#[tauri::command(async)]
pub fn replay_keep(app: tauri::AppHandle, path: String) -> Result<String, String> { keep(&docs(&app)?, Path::new(&path)).map(out) }

#[tauri::command(async)]
pub fn replay_rename(app: tauri::AppHandle, path: String, name: String) -> Result<String, String> {
    rename(&docs(&app)?, Path::new(&path), &name).map(out)
}

/// Async: Windows PowerShell starts in about a second, and the shell's delete may show its own progress.
#[tauri::command(async)]
pub fn replay_delete(app: tauri::AppHandle, path: String) -> Result<(), String> { delete(&docs(&app)?, Path::new(&path), &RealOs) }

#[tauri::command]
pub fn replay_show(app: tauri::AppHandle, path: String) -> Result<(), String> { reveal(&docs(&app)?, Path::new(&path), &RealOs) }

/// Async: it reads the registry and the process list, as launch_race does.
#[tauri::command(async)]
pub fn replay_play(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let data = crate::data_dir(&app)?;
    let ac = crate::ac::root_or_find(&data, &crate::ac::steam_path)?;
    let cm = crate::launch::cm_for(&app, &data, ac.as_deref());
    play(&docs(&app)?, Path::new(&path), cm.as_deref(), crate::launch::acs_running(), &RealOs)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::RefCell;

    fn tmp(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("t180tb-replays-{tag}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }
    fn put(p: &Path, bytes: &[u8]) { fs::create_dir_all(p.parent().unwrap()).unwrap(); fs::write(p, bytes).unwrap(); }
    /// A fixture Documents\Assetto Corsa: two kept replays (one with no ending), three autosaves in temp, a category folder, and the files that are
    /// not replays. Nothing here is the user's.
    fn fake(d: &Path) -> PathBuf {
        let docs = d.join("Assetto Corsa");
        let r = docs.join(REPLAY_DIR);
        put(&r.join("race one.acreplay"), b"kept one");
        put(&r.join("no ending"), b"kept two");
        put(&r.join("notes.txt"), b"not a replay");
        put(&r.join("__cm_tmp_1.tmp"), b"cm temp");
        put(&r.join(".hidden"), b"dot");
        put(&r.join(AUTOSAVE).join("auto_a.acreplay"), b"auto a");
        put(&r.join(AUTOSAVE).join("auto_b.ACREPLAY"), b"auto b");
        put(&r.join(AUTOSAVE).join("race one.acreplay"), b"auto, named as a kept one");
        put(&r.join("league").join("round 1.acreplay"), b"league");
        put(&r.join("league").join("deeper").join("x.acreplay"), b"two levels down");
        put(&docs.join("cfg").join("race.ini"), b"[RACE]");
        put(&d.join("outside.acreplay"), b"outside");
        docs
    }
    /// Every file under `d`, with its bytes: what a refused or failed operation must leave exactly as it was.
    fn snapshot(d: &Path) -> Vec<(String, Vec<u8>)> {
        let mut v = Vec::new();
        fn walk(d: &Path, base: &Path, v: &mut Vec<(String, Vec<u8>)>) {
            for e in fs::read_dir(d).unwrap().filter_map(|e| e.ok()) {
                let p = e.path();
                if p.is_dir() { walk(&p, base, v); } else { v.push((s(p.strip_prefix(base).unwrap()), fs::read(&p).unwrap())); }
            }
        }
        walk(d, d, &mut v);
        v.sort();
        v
    }
    fn names(docs: &Path) -> Vec<(String, Option<String>)> {
        let mut v: Vec<_> = list(docs).into_iter().map(|f| (f.name, f.category)).collect();
        v.sort();
        v
    }

    /// The Os boundary, recording what would run. `recycle_removes`: whether the mock's recycle takes the file away (as the bin does).
    struct Mock { calls: RefCell<Vec<String>>, recycle_removes: bool, fail: Option<String> }
    impl Mock {
        fn new(recycle_removes: bool) -> Self { Mock { calls: RefCell::new(Vec::new()), recycle_removes, fail: None } }
        fn calls(&self) -> Vec<String> { self.calls.borrow().clone() }
    }
    impl Os for Mock {
        fn recycle(&self, file: &Path) -> Result<(), String> {
            self.calls.borrow_mut().push(format!("recycle {}", file.display()));
            if let Some(f) = &self.fail { return Err(f.clone()); }
            if self.recycle_removes { fs::remove_file(file).unwrap(); }
            Ok(())
        }
        fn reveal(&self, file: &Path) -> Result<(), String> { self.calls.borrow_mut().push(format!("reveal {}", file.display())); Ok(()) }
        fn play(&self, cm: &Path, file: &Path) -> Result<(), String> {
            self.calls.borrow_mut().push(format!("play {} {}", cm.display(), file.display()));
            Ok(())
        }
    }

    #[test]
    fn the_list_is_every_acreplay_and_file_with_no_ending_one_level_down_with_its_category() {
        let d = tmp("list");
        let docs = fake(&d);
        assert_eq!(names(&docs), vec![
            ("auto_a".into(), Some(AUTOSAVE.into())), ("auto_b".into(), Some(AUTOSAVE.into())), ("no ending".into(), None),
            ("race one".into(), None), ("race one".into(), Some(AUTOSAVE.into())), ("round 1".into(), Some("league".into())),
        ]);
        let all = list(&docs);
        assert!(all.iter().all(|f| f.mtime > 0 && f.size > 0 && Path::new(&f.path).is_file()));
        assert_eq!(list(&d.join("nowhere")), vec![]);
    }

    #[test]
    #[cfg(windows)]
    fn a_network_share_replay_path_is_refused_before_it_is_looked_up_and_nothing_runs() {
        let d = tmp("unc");
        let docs = fake(&d);
        let wrong: Vec<String> = [r"\\example.invalid\share\race one.acreplay", r"\\?\UNC\example.invalid\share\race one.acreplay"].iter()
            .filter_map(|p| match spot(&docs, Path::new(p)) { Err(e) if e.starts_with("refused:") && e.contains("not on a local drive") => None, r => Some(format!("{p} gave {r:?}")) })
            .collect();
        assert!(wrong.is_empty(), "each path refused as not local, before it is looked up:\n{}", wrong.join("\n"));
        for p in [r"\\example.invalid\share\race one.acreplay", r"\\?\UNC\example.invalid\share\race one.acreplay"] {
            let m = Mock::new(true);
            assert!(delete(&docs, Path::new(p), &m).unwrap_err().contains("not on a local drive"));
            assert!(play(&docs, Path::new(p), Some(Path::new(r"C:\cm\Content Manager.exe")), false, &m).unwrap_err().contains("not on a local drive"));
            assert_eq!(m.calls(), Vec::<String>::new(), "nothing reaches the Os boundary");
        }
    }

    #[test]
    fn the_list_is_newest_first() {
        let d = tmp("order");
        let docs = d.join("Assetto Corsa");
        let r = docs.join(REPLAY_DIR);
        put(&r.join("old.acreplay"), b"o");
        put(&r.join(AUTOSAVE).join("new.acreplay"), b"n");
        let old = std::time::SystemTime::now() - std::time::Duration::from_secs(3600);
        fs::File::options().write(true).open(r.join("old.acreplay")).unwrap().set_modified(old).unwrap();
        assert_eq!(list(&docs).into_iter().map(|f| f.name).collect::<Vec<_>>(), vec!["new", "old"]);
    }

    #[test]
    fn keep_moves_an_autosave_up_into_the_replay_folder_with_its_bytes_and_time() {
        let d = tmp("keep");
        let docs = fake(&d);
        let from = docs.join(REPLAY_DIR).join(AUTOSAVE).join("auto_a.acreplay");
        let t = fs::metadata(&from).unwrap().modified().unwrap();
        let to = keep(&docs, &from).unwrap();
        assert_eq!(fs::canonicalize(&to).unwrap(), fs::canonicalize(docs.join(REPLAY_DIR).join("auto_a.acreplay")).unwrap());
        assert!(!to.to_string_lossy().starts_with(r"\\?\"), "the path handed back is the plain form: {}", to.display());
        assert!(!from.exists());
        assert_eq!(fs::read(&to).unwrap(), b"auto a");
        assert_eq!(fs::metadata(&to).unwrap().modified().unwrap(), t);
        assert!(names(&docs).contains(&("auto_a".into(), None)));
    }

    #[test]
    fn keep_refuses_when_a_kept_replay_has_that_name_and_both_stay_as_they_were() {
        let d = tmp("keeptaken");
        let docs = fake(&d);
        let before = snapshot(&d);
        let e = keep(&docs, &docs.join(REPLAY_DIR).join(AUTOSAVE).join("race one.acreplay")).unwrap_err();
        assert!(e.starts_with("refused:") && e.contains("race one"), "{e}");
        assert_eq!(snapshot(&d), before);
    }

    #[test]
    fn keep_refuses_a_replay_that_is_not_an_autosave() {
        let d = tmp("keepnot");
        let docs = fake(&d);
        let before = snapshot(&d);
        for p in [docs.join(REPLAY_DIR).join("race one.acreplay"), docs.join(REPLAY_DIR).join("league").join("round 1.acreplay")] {
            let e = keep(&docs, &p).unwrap_err();
            assert!(e.starts_with("refused:"), "{} gave {e}", p.display());
        }
        assert_eq!(snapshot(&d), before);
    }

    #[test]
    fn keep_takes_the_autosave_folder_in_any_case() {
        let d = tmp("keepcase");
        let docs = d.join("Assetto Corsa");
        put(&docs.join(REPLAY_DIR).join("TEMP").join("a.acreplay"), b"a");
        keep(&docs, &docs.join(REPLAY_DIR).join("TEMP").join("a.acreplay")).unwrap();
        assert_eq!(fs::read(docs.join(REPLAY_DIR).join("a.acreplay")).unwrap(), b"a");
    }

    #[test]
    fn rename_stays_in_its_folder_and_ends_in_acreplay() {
        let d = tmp("rename");
        let docs = fake(&d);
        let r = docs.join(REPLAY_DIR);
        let to = rename(&docs, &r.join(AUTOSAVE).join("auto_b.ACREPLAY"), "  best lap  ").unwrap();
        assert_eq!(fs::canonicalize(&to).unwrap(), fs::canonicalize(r.join(AUTOSAVE).join("best lap.acreplay")).unwrap());
        assert_eq!(fs::read(&to).unwrap(), b"auto b");
        assert!(!r.join(AUTOSAVE).join("auto_b.ACREPLAY").exists());
        // a file with no ending takes .acreplay; a typed ".acreplay" is not doubled
        let to = rename(&docs, &r.join("no ending"), "now named.acreplay").unwrap();
        assert_eq!(fs::canonicalize(&to).unwrap(), fs::canonicalize(r.join("now named.acreplay")).unwrap());
        assert_eq!(fs::read(&to).unwrap(), b"kept two");
    }

    #[test]
    fn rename_refuses_a_name_that_is_taken_and_both_stay_as_they_were() {
        let d = tmp("renametaken");
        let docs = fake(&d);
        let r = docs.join(REPLAY_DIR);
        put(&r.join("Taken.acreplay"), b"taken");
        let before = snapshot(&d);
        for name in ["Taken", "taken", "TAKEN.acreplay"] {
            let e = rename(&docs, &r.join("race one.acreplay"), name).unwrap_err();
            assert!(e.starts_with("refused:"), "{name} gave {e}");
        }
        assert_eq!(snapshot(&d), before);
    }

    #[test]
    fn rename_to_its_own_name_changes_nothing_and_a_change_of_case_is_made() {
        let d = tmp("renamecase");
        let docs = fake(&d);
        let r = docs.join(REPLAY_DIR);
        let before = snapshot(&d);
        rename(&docs, &r.join("race one.acreplay"), "race one").unwrap();
        assert_eq!(snapshot(&d), before);
        let to = rename(&docs, &r.join("race one.acreplay"), "Race One").unwrap();
        let listed: Vec<String> = fs::read_dir(&r).unwrap().filter_map(|e| e.ok()).map(|e| e.file_name().to_string_lossy().into_owned()).collect();
        assert!(listed.contains(&"Race One.acreplay".to_string()) && !listed.contains(&"race one.acreplay".to_string()), "{listed:?}");
        assert_eq!(fs::read(&to).unwrap(), b"kept one");
    }

    #[test]
    fn rename_refuses_names_windows_or_cm_refuse_and_changes_nothing() {
        let d = tmp("renamebad");
        let docs = fake(&d);
        let p = docs.join(REPLAY_DIR).join("race one.acreplay");
        let before = snapshot(&d);
        let long = "x".repeat(NAME_MAX_CHARS + 1);
        for bad in ["", "   ", ".acreplay", "a/b", r"a\b", r"..\x", "../x", "c:x", "a[1]", "b]", "CON", "nul", "Com1.acreplay", "lpt9.x", "x.", "x. ",
                    "a*", "a?", "a<b", "a>b", "a|b", "a\"b", "a\u{7}b", "a\tb", ".hidden", "__cm_tmp_1", &long] {
            let e = rename(&docs, &p, bad).unwrap_err();
            assert!(e.starts_with("refused:"), "{bad:?} gave {e}");
        }
        assert_eq!(snapshot(&d), before);
        assert_eq!(clean_name(&"y".repeat(NAME_MAX_CHARS)).unwrap().len(), NAME_MAX_CHARS);
        assert_eq!(clean_name("  Lap 3 · 1.59,8 (wet) – é  ").unwrap(), "Lap 3 · 1.59,8 (wet) – é");
    }

    #[test]
    fn every_operation_refuses_a_path_outside_the_replay_folder_and_runs_nothing() {
        let d = tmp("guard");
        let docs = fake(&d);
        let r = docs.join(REPLAY_DIR);
        let before = snapshot(&d);
        let os = Mock::new(true);
        let cm = d.join("Content Manager.exe");
        for p in [
            d.join("outside.acreplay"), docs.join("cfg").join("race.ini"), r.join("league").join("deeper").join("x.acreplay"),
            r.join("..").join("..").join("outside.acreplay"), r.clone(), r.join(AUTOSAVE), r.join("missing.acreplay"), r.join("notes.txt"),
            r.join("__cm_tmp_1.tmp"), r.join(".hidden"), PathBuf::from(""),
        ] {
            for (what, e) in [
                ("keep", keep(&docs, &p).map(|_| ())), ("rename", rename(&docs, &p, "new").map(|_| ())), ("delete", delete(&docs, &p, &os)),
                ("reveal", reveal(&docs, &p, &os)), ("play", play(&docs, &p, Some(&cm), false, &os)),
            ] {
                let e = e.unwrap_err();
                assert!(e.starts_with("refused:"), "{what} {} gave {e}", p.display());
            }
        }
        assert_eq!(os.calls(), Vec::<String>::new());
        assert_eq!(snapshot(&d), before);
    }

    #[test]
    fn a_replay_folder_that_is_missing_refuses_everything() {
        let d = tmp("nofolder");
        let docs = d.join("Assetto Corsa");
        put(&d.join("x.acreplay"), b"x");
        assert!(spot(&docs, &d.join("x.acreplay")).unwrap_err().starts_with("refused:"));
    }

    #[test]
    fn a_dotdot_path_is_judged_where_it_lands() {
        let d = tmp("dotdot");
        let docs = fake(&d);
        let r = docs.join(REPLAY_DIR);
        let sp = spot(&docs, &r.join(AUTOSAVE).join("..").join("race one.acreplay")).unwrap();
        assert_eq!(sp.category, None);
        assert_eq!(sp.file, fs::canonicalize(r.join("race one.acreplay")).unwrap());
        let sp = spot(&docs, &r.join("league").join("..").join(AUTOSAVE).join("auto_a.acreplay")).unwrap();
        assert_eq!(sp.category.as_deref(), Some(AUTOSAVE));
    }

    #[test]
    fn delete_hands_the_plain_path_to_the_recycle_bin_once() {
        let d = tmp("delete");
        let docs = fake(&d);
        let p = docs.join(REPLAY_DIR).join(AUTOSAVE).join("auto_a.acreplay");
        let os = Mock::new(true);
        delete(&docs, &p, &os).unwrap();
        assert_eq!(os.calls(), vec![format!("recycle {}", plain(&fs::canonicalize(docs.join(REPLAY_DIR).join(AUTOSAVE)).unwrap()).join("auto_a.acreplay").display())]);
        assert!(!os.calls()[0].contains(r"\\?\"));
        assert!(!p.exists());
    }

    #[test]
    fn a_delete_that_leaves_the_file_or_fails_is_an_error_and_nothing_else_is_touched() {
        let d = tmp("deletefail");
        let docs = fake(&d);
        let p = docs.join(REPLAY_DIR).join("race one.acreplay");
        let before = snapshot(&d);
        let e = delete(&docs, &p, &Mock::new(false)).unwrap_err();
        assert!(e.contains("still there"), "{e}");
        let mut os = Mock::new(true);
        os.fail = Some("the shell said no".into());
        assert_eq!(delete(&docs, &p, &os).unwrap_err(), "the shell said no");
        assert_eq!(snapshot(&d), before);
    }

    #[test]
    fn play_hands_cm_the_plain_file_and_is_refused_with_no_cm_or_while_ac_runs() {
        let d = tmp("play");
        let docs = fake(&d);
        let cm = d.join("cm").join("Content Manager.exe");
        let p = docs.join(REPLAY_DIR).join("race one.acreplay");
        let os = Mock::new(true);
        assert!(play(&docs, &p, None, false, &os).unwrap_err().contains("Content Manager"));
        assert!(play(&docs, &p, Some(&cm), true, &os).unwrap_err().contains("already running"));
        assert_eq!(os.calls(), Vec::<String>::new());
        play(&docs, &p, Some(&cm), false, &os).unwrap();
        assert_eq!(os.calls(), vec![format!("play {} {}", cm.display(), plain(&fs::canonicalize(&p).unwrap()).display())]);
        // CM takes a file with no ending only from the replay folder itself
        play(&docs, &docs.join(REPLAY_DIR).join("no ending"), Some(&cm), false, &os).unwrap();
        put(&docs.join(REPLAY_DIR).join(AUTOSAVE).join("bare"), b"bare");
        assert!(play(&docs, &docs.join(REPLAY_DIR).join(AUTOSAVE).join("bare"), Some(&cm), false, &os).unwrap_err().starts_with("refused:"));
        assert_eq!(os.calls().len(), 2);
    }

    #[test]
    fn show_hands_explorer_the_plain_file() {
        let d = tmp("show");
        let docs = fake(&d);
        let os = Mock::new(true);
        reveal(&docs, &docs.join(REPLAY_DIR).join("league").join("round 1.acreplay"), &os).unwrap();
        assert_eq!(os.calls(), vec![format!("reveal {}", plain(&fs::canonicalize(docs.join(REPLAY_DIR).join("league").join("round 1.acreplay")).unwrap()).display())]);
    }

    #[test]
    fn plain_drops_the_verbatim_prefix() {
        assert_eq!(plain(Path::new(r"\\?\C:\a b\x.acreplay")), PathBuf::from(r"C:\a b\x.acreplay"));
        assert_eq!(plain(Path::new(r"\\?\UNC\server\share\x")), PathBuf::from(r"\\server\share\x"));
        assert_eq!(plain(Path::new(r"C:\x")), PathBuf::from(r"C:\x"));
    }

    /// The real Recycle Bin, on a fixture file: run once by hand (T180_RECYCLE_TEST=1), since every run leaves one small file in the bin.
    /// Checks the file is gone from the folder AND is in the bin, so it was recycled, not destroyed.
    #[test]
    fn the_real_delete_puts_the_file_in_the_recycle_bin() {
        if std::env::var("T180_RECYCLE_TEST").as_deref() != Ok("1") { eprintln!("SKIPPED: set T180_RECYCLE_TEST=1 to run"); return; }
        let d = tmp("realbin");
        let docs = d.join("Assetto Corsa");
        let tag = format!("t180hub_bin_test_{}_{}", std::process::id(), std::time::SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_millis());
        let p = docs.join(REPLAY_DIR).join(format!("{tag}.acreplay"));
        put(&p, b"fixture, safe to empty");
        delete(&docs, &p, &RealOs).unwrap();
        assert!(!p.exists());
        let q = format!("(New-Object -ComObject Shell.Application).Namespace(10).Items() | Where-Object {{ $_.Name -like '{tag}*' }} | Measure-Object | ForEach-Object Count");
        let o = std::process::Command::new("powershell.exe").args(["-NoProfile", "-NonInteractive", "-Command", &q]).output().unwrap();
        assert_eq!(String::from_utf8_lossy(&o.stdout).trim(), "1", "the fixture is in the Recycle Bin");
    }
}
