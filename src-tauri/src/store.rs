// store.rs: THE LARGE SHADER STORE, and the way back from it.
// The browser keeps built shaders from one opening to the next, 6 MB of them; the hub's own are three times that, so every opening built them all again. Two of the browser's own switches give more: the size on the disk, and a feature
// that doubles it and what the drawing process holds in memory as well, 12 MB there. Neither is promised to stay, so a start with them is on trial each time:
//   - it is written down before the window is made (State.waiting) and struck out when the hub is drawn (hub_drawn, called by the page);
//   - a start that finds the last one never struck out goes without the switches, by itself, and says so in the log (shader-store.log beside the state);
//   - MISSES such starts, or FAULTS faults of the graphics, and it stays without them until the browser is another version;
//   - a page that dies in use is seen by a watch (watch), which starts the program again without them.
// NOT THE DRAWING INSIDE THE BROWSER'S PROCESS (--in-process-gpu), though it alone gives the memory the whole size and has the places outside in twice as soon. There the browser draws its page by a way of its own, without
// DirectComposition, and that cannot change its size once it has drawn (skia_output_device_dawn_d3d11_blt_mode.cc, "ResizeBuffers failed", seen with 159.0.4402.78): the first time a full window was taken by its bar and became small,
// every page of the browser lost the graphics card for good, and the hub stood white. In a process of its own forty changes in a row did nothing, and one that falls is begun again by the browser.
// Nor inside with --disable-skia-graphite: thirty changes of size did nothing there, but the browser then keeps no built shader at all, and every opening builds them all. In a process of its own no switch makes the 12 MB more.
// NO GRAPHICS CARD. Where every page of a browser is refused the card, for as long as it runs, the page asks for a new start (open_again), RETRIES times, the last one without the switches. At an opening it sees that at its first moment,
// before the window is shown (app/home/card.js); that is no miss of the store's, the start goes on being the same trial. Where the hub stands already (app/home/world/lost.js) it says what it is to come back to; this window then goes
// dark and stays where it is until the next program's stands on its place, taken over at the last moment (stand_in_place), so there is no gap and no white. Such a loss is a fault of the graphics in use, and counts as one.
// A state that cannot be read or written means: without. A browser that no longer knows the switches ignores them, and is only as slow as before.
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicIsize, AtomicU32, Ordering};
use tauri::Manager;

pub const STATE_FILE: &str = "shader-store.json";
pub const LOG_FILE: &str = "shader-store.log";
const LOG_CAP: u64 = 64 * 1024;
const MISSES: u32 = 2;
const FAULTS: u32 = 2;
/// Set by the program for itself alone, when it starts again because the browser would not open: "large" or "small" (open_window).
const TOLD: &str = "T180_SHADER_STORE";
/// … and when it starts again because the page found no graphics card: which start in a row this is, and the browser's process that has to be gone first, "1,4711" (open_again).
const AGAIN: &str = "T180_OPENED_AGAIN";
const RETRIES: u32 = 2;
/// … with what the page comes back to, as the page wrote it (app/home/comeback.js), and the window whose place it takes.
const BACK: &str = "T180_HUB_BACK";
const PLACE: &str = "T180_HUB_PLACE";
const BACK_MOST: usize = 8192;
/// So long the dark window waits for the next one to show.
const COVER_MS: u64 = 25_000;
static OLD_WINDOW: AtomicIsize = AtomicIsize::new(0);
/// The old browser has so long to end. The program's next window would otherwise be given the same one, without a card as before.
const GONE_MS: u32 = 8000;
static RETRIED: AtomicU32 = AtomicU32::new(0);
static WITH_LARGE: AtomicBool = AtomicBool::new(false);
static LEAVING: AtomicBool = AtomicBool::new(false);
/// What the window library passes when nothing is asked for (wry, webview2/mod.rs create_environment): asking for anything drops them, so they are said again.
pub const USUAL: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required";
/// 64 MB, doubled by the feature: the hub and every place outside come to about 105. It is the ceiling on the disk.
pub const LARGE: &str = "--gpu-disk-cache-size-kb=65536 --enable-features=AggressiveShaderCacheLimits";

#[derive(serde::Serialize, serde::Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct State {
    /// the browser's version this was learnt with
    pub browser: String,
    /// the last start had the switches
    pub large: bool,
    /// … and has not drawn the hub yet
    pub waiting: bool,
    /// starts in a row that never drew it
    pub misses: u32,
    /// faults of the graphics in use, with the switches
    pub faults: u32,
}

/// What this start does, from what the last one left. Pure.
pub fn next(was: &State, browser: &str) -> State {
    let same = was.browser == browser;
    let misses = if same { was.misses } else { 0 } + u32::from(was.waiting);
    let faults = if same { was.faults } else { 0 };
    let large = !browser.is_empty() && !was.waiting && misses < MISSES && faults < FAULTS;
    State { browser: browser.to_string(), large, waiting: large, misses, faults }
}

/// The hub is drawn: the start was a good one.
pub fn drawn(s: &State) -> State { State { waiting: false, misses: if s.large { 0 } else { s.misses }, ..s.clone() } }

/// The next start where this one has no graphics card: its number, and whether it has the switches; none when the tries are used up. asked: he pressed the button, so they count anew. Pure.
pub fn retry(done: u32, large: bool, asked: bool) -> Option<(u32, bool)> {
    let n = if asked { 1 } else { done + 1 };
    if n > RETRIES { None } else { Some((n, large && n < RETRIES)) }
}

/// "1,4711" as the start's number and the process to wait for; anything else is an ordinary start.
fn retry_of(told: Option<&str>) -> (u32, u32) {
    told.and_then(|t| t.split_once(',')).and_then(|(n, id)| Some((n.parse().ok()?, id.parse().ok()?))).unwrap_or((0, 0))
}

/// The page died in use: the next start goes without, as after a miss.
pub fn died(s: &State) -> State { State { waiting: true, faults: s.faults + 1, ..s.clone() } }

/// The graphics were lost while the hub stood, and the program goes on by itself: a fault, and no miss of a start.
pub fn lost(s: &State) -> State { State { faults: s.faults + 1, ..s.clone() } }

/// The page's words for the next page, as a script that runs before its first; none where they are no JSON or too long.
fn script_of(back: &str) -> Option<String> {
    if back.len() > BACK_MOST || serde_json::from_str::<serde_json::Value>(back).is_err() { return None; }
    Some(format!("window.__T180_RETURN__ = {};", serde_json::to_string(back).ok()?))
}

/// The switches for a state, whole.
pub fn switches(s: &State) -> String { if s.large { format!("{USUAL} {LARGE}") } else { USUAL.to_string() } }

pub fn read(dir: &Path) -> State {
    match fs::read_to_string(dir.join(STATE_FILE)) {
        Ok(t) => serde_json::from_str(&t).unwrap_or(State { waiting: true, ..State::default() }),   // a state that cannot be read counts as a start that never drew the hub
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => State::default(),
        Err(_) => State { waiting: true, ..State::default() },
    }
}

fn write(dir: &Path, s: &State) -> Result<(), String> {
    crate::write_atomic(&dir.join(STATE_FILE), &serde_json::to_string(s).map_err(|e| e.to_string())?)
}

/// One line in the log, with the time. A log that cannot be written never stops a start.
fn say(dir: &Path, what: &str) {
    let secs = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    if let Err(e) = crate::append_capped(&dir.join(LOG_FILE), &format!("{} {what}\n", crate::utc_stamp(secs)), LOG_CAP) { eprintln!("the shader store's log was not written: {e}"); }
}

/// Decide for this start, and write it down before anything is opened. Ends without the switches whenever that cannot be written.
pub fn begin(dir: &Path, browser: &str) -> State {
    let was = read(dir);
    let mut s = next(&was, browser);
    if let Err(e) = fs::create_dir_all(dir).map_err(|e| e.to_string()).and_then(|()| write(dir, &s)) {
        s = State { large: false, waiting: false, ..s };
        say(dir, &format!("the state was not written, so this start goes with the browser's own small store: {e}"));
        return s;
    }
    if was.waiting { say(dir, &format!("the last start with the large store did not reach the hub; this one goes without it (misses {}, faults {})", s.misses, s.faults)); }
    else if was.large != s.large { say(dir, if s.large { "the large store is on" } else { "the large store is off" }); }
    s
}

pub fn hub_drawn(dir: &Path) -> Result<(), String> { let s = read(dir); let d = drawn(&s); if d == s { Ok(()) } else { write(dir, &d) } }

pub fn page_died(dir: &Path) {
    let s = died(&read(dir));
    say(dir, "the page died in use; the program starts again without the large store");
    if let Err(e) = write(dir, &s) { say(dir, &format!("and that could not be written down: {e}")); }
}

/// The program's one window, with this start's switches. The browser takes one set of switches at a time for its folder: beside another window of the program that
/// has the other set it refuses to open at all, so then the other set is the right one, and is taken.
pub fn open_window(app: &tauri::AppHandle, dir: &Path) -> Result<tauri::WebviewWindow, Box<dyn std::error::Error>> {
    let mut conf = app.config().app.windows.iter().find(|w| w.label == "main").ok_or("tauri.conf.json names no window \"main\"")?.clone();
    // a program that could not open starts itself once more, told which set to take: within one program the window's name is taken by the first try
    let told = std::env::var(TOLD).ok(); std::env::remove_var(TOLD);
    let (retried, old) = retry_of(std::env::var(AGAIN).ok().as_deref()); std::env::remove_var(AGAIN);
    RETRIED.store(retried, Ordering::SeqCst);
    let (back, place) = (std::env::var(BACK).ok(), std::env::var(PLACE).ok()); std::env::remove_var(BACK); std::env::remove_var(PLACE);
    OLD_WINDOW.store(place.as_deref().and_then(|p| p.parse().ok()).unwrap_or(0), Ordering::SeqCst);
    if OLD_WINDOW.load(Ordering::SeqCst) != 0 { conf.maximized = false; }   // one made full size can be put nowhere; the page makes it so where the old one was (stand_in_place)
    if old != 0 { match ended(old, GONE_MS) { Ok(true) => {} Ok(false) => say(dir, "the browser without a graphics card is still there, as beside another window of the program"), Err(_) => {} } }   // (an error: it has ended already)
    let mine = match told.as_deref() {
        Some(t) => State { large: t == "large", waiting: false, ..read(dir) },
        None => begin(dir, &tauri::webview_version().unwrap_or_default()),
    };
    WITH_LARGE.store(mine.large, Ordering::SeqCst);
    let mut made = tauri::WebviewWindowBuilder::from_config(app, &conf)?.additional_browser_args(&switches(&mine));
    if let Some(s) = back.as_deref().and_then(script_of) { made = made.initialization_script(s); }
    let window = match made.build() {
        Ok(w) => w,
        Err(e) if told.is_none() || (1..=RETRIES).contains(&retried) => {
            say(dir, &format!("the browser would not open {} the large store, as beside another window that has it otherwise; started again the other way: {e}", if mine.large { "with" } else { "without" }));
            if mine.waiting { if let Err(e) = write(dir, &State { waiting: false, ..mine.clone() }) { say(dir, &format!("that could not be written down: {e}")); } }   // it never came to a trial
            let mut next = std::process::Command::new(std::env::current_exe()?); next.env(TOLD, if mine.large { "small" } else { "large" });
            if retried > 0 { next.env(AGAIN, format!("{},0", RETRIES + 1)); }   // the last of them
            if let Some(b) = &back { next.env(BACK, b); }
            if let Some(p) = &place { next.env(PLACE, p); }
            next.spawn()?;
            std::process::exit(0);
        }
        Err(e) => return Err(e.into()),
    };
    if mine.large { watch(app, &window, dir.to_path_buf()); }
    Ok(window)
}

/// A browser that ends leaves a black window without a way to close it, and the window library says nothing of it. So the browser's own process is waited on: when it ends and the window still stands, the program starts again. A page that is only busy is
/// never taken for a dead one.
#[cfg(windows)]
fn watch(app: &tauri::AppHandle, window: &tauri::WebviewWindow, dir: PathBuf) {
    let (app, label, log) = (app.clone(), window.label().to_string(), dir.clone());
    let asked = window.with_webview(move |page| {
        let mut id = 0u32;
        if let Err(e) = unsafe { page.controller().CoreWebView2().and_then(|c| c.BrowserProcessId(&mut id)) } { say(&dir, &format!("the browser's process is not known, so it is not watched: {e}")); return; }
        std::thread::spawn(move || {
            if let Err(e) = ended(id, u32::MAX) { say(&dir, &format!("the browser's process is not watched: {e}")); return; }
            std::thread::sleep(std::time::Duration::from_millis(500));   // a window that is being closed is gone by then
            if LEAVING.load(Ordering::SeqCst) || app.get_webview_window(&label).is_none() { return; }
            page_died(&dir);
            app.restart();
        });
    });
    if let Err(e) = asked { say(&log, &format!("the browser's process is not watched: {e}")); }
}
#[cfg(not(windows))]
fn watch(_: &tauri::AppHandle, _: &tauri::WebviewWindow, _: PathBuf) {}

/// The process of the browser this window stands in.
#[cfg(windows)]
fn browser_of(window: &tauri::WebviewWindow) -> Result<u32, String> {
    let (tell, told) = std::sync::mpsc::channel();
    window.with_webview(move |page| {
        let mut id = 0u32;
        let _ = tell.send(unsafe { page.controller().CoreWebView2().and_then(|c| c.BrowserProcessId(&mut id)) }.map(|()| id).map_err(|e| e.to_string()));
    }).map_err(|e| e.to_string())?;
    told.recv_timeout(std::time::Duration::from_secs(3)).map_err(|e| e.to_string())?
}
#[cfg(not(windows))]
fn browser_of(_: &tauri::WebviewWindow) -> Result<u32, String> { Ok(0) }

/// The page has no graphics card: the program starts itself again, and this one ends. False when the tries are used up, and then the page says so.
/// back: what the hub is to come back to, where it stood already (app/home/comeback.js); then the loss counts as a fault in use.
#[tauri::command(async)]
pub fn open_again(app: tauri::AppHandle, window: tauri::WebviewWindow, asked: bool, back: Option<String>) -> Result<bool, String> {
    let dir = crate::data_dir(&app)?;
    let Some((n, large)) = retry(RETRIED.load(Ordering::SeqCst), WITH_LARGE.load(Ordering::SeqCst), asked) else {
        say(&dir, "the browser still has no graphics card; the page says so"); return Ok(false);
    };
    if LEAVING.swap(true, Ordering::SeqCst) { return Ok(true); }
    let (mut large, shows) = (large, window.is_visible().unwrap_or(false));
    if back.is_some() && shows && WITH_LARGE.load(Ordering::SeqCst) {   // (a return that came up without the card, before it showed, is the same loss)
        let s = lost(&read(&dir)); large = large && s.faults < FAULTS;
        if let Err(e) = write(&dir, &s) { say(&dir, &format!("the loss could not be written down: {e}")); }
    }
    let old = browser_of(&window).unwrap_or_else(|e| { say(&dir, &format!("the browser's process is not known, so it is not waited for: {e}")); 0 });
    let next = std::env::current_exe().and_then(|exe| {
        let mut c = std::process::Command::new(exe); c.env(TOLD, if large { "large" } else { "small" }).env(AGAIN, format!("{n},{old}"));
        if let Some(b) = back.as_deref().filter(|b| b.len() <= BACK_MOST) { c.env(BACK, b); }
        if shows { if let Some(p) = place_of(&window) { c.env(PLACE, p.to_string()); } }
        c.spawn()
    });
    let child = match next { Ok(c) => c, Err(e) => { LEAVING.store(false, Ordering::SeqCst); return Err(format!("the program could not be started again: {e}")); } };
    let how = if back.is_some() { "the browser lost the graphics card while the hub stood" } else { "the browser came up without the graphics card" };
    say(&dir, &format!("{how}; started again, try {n} of {RETRIES}, {} the large store", if large { "with" } else { "without" }));
    if shows { cover(app, &window, child); } else { app.exit(0); }
    Ok(true)
}

/// This window goes dark and stays until the next program's shows, then this program ends. Its browser is closed first, for the next one waits for that.
#[cfg(windows)]
fn cover(app: tauri::AppHandle, window: &tauri::WebviewWindow, mut child: std::process::Child) {
    let top = place_of(window).unwrap_or(0);
    let dark = window.with_webview(move |page| { win::dark(top, true); unsafe { let _ = page.controller().Close(); } });
    if dark.is_err() { app.exit(0); return; }
    std::thread::spawn(move || {
        let till = std::time::Instant::now() + std::time::Duration::from_millis(COVER_MS);
        while std::time::Instant::now() < till && !matches!(child.try_wait(), Ok(Some(_)) | Err(_)) && !win::shows(child.id()) { std::thread::sleep(std::time::Duration::from_millis(30)); }
        std::thread::sleep(std::time::Duration::from_millis(200));   // the next one has painted by then
        app.exit(0);
    });
}
#[cfg(not(windows))]
fn cover(app: tauri::AppHandle, _: &tauri::WebviewWindow, _: std::process::Child) { app.exit(0); }

#[cfg(windows)]
fn place_of(window: &tauri::WebviewWindow) -> Option<isize> { window.hwnd().ok().map(|h| h.0 as isize) }
#[cfg(not(windows))]
fn place_of(_: &tauri::WebviewWindow) -> Option<isize> { None }

/// The window dark at once, before the page has put away what is not saved; or as it was, where the program does not begin again after all.
#[tauri::command(async)]
pub fn go_dark(window: tauri::WebviewWindow, on: bool) -> Result<(), String> {
    #[cfg(windows)]
    { let top = place_of(&window).unwrap_or(0); window.with_webview(move |_| win::dark(top, on)).map_err(|e| e.to_string()) }
    #[cfg(not(windows))]
    { let _ = (window, on); Ok(()) }
}

/// Just before the page shows its window: it takes the place of the dark one, wherever that has been moved to by now. Whether that one fills its screen, so that this one does too; none where there is none.
#[tauri::command(async)]
pub fn stand_in_place(app: tauri::AppHandle, window: tauri::WebviewWindow) -> Option<bool> {
    let old = OLD_WINDOW.swap(0, Ordering::SeqCst); if old == 0 { return None; }
    #[cfg(windows)]
    {
        let full = place_of(&window).and_then(|mine| win::take_place(old, mine));
        if let Ok(dir) = crate::data_dir(&app) { say(&dir, match full { Some(true) => "the window takes the dark one's screen, full size", Some(false) => "the window takes the dark one's place", None => "the dark window was gone or put away, so this one opens as always" }); }
        full
    }
    #[cfg(not(windows))]
    { let _ = (app, window); None }
}

#[cfg(windows)]
mod win {
    #[repr(C)] #[derive(Default, Clone, Copy)] struct Rect { l: i32, t: i32, r: i32, b: i32 }
    #[repr(C)] struct Monitor { size: u32, whole: Rect, work: Rect, flags: u32 }
    #[repr(C)] struct Seek { process: u32, found: bool }
    #[link(name = "user32")]
    extern "system" {
        fn IsWindow(h: isize) -> i32; fn IsWindowVisible(h: isize) -> i32; fn IsZoomed(h: isize) -> i32; fn IsIconic(h: isize) -> i32; fn GetParent(h: isize) -> isize;
        fn GetWindowRect(h: isize, r: *mut Rect) -> i32; fn GetWindowThreadProcessId(h: isize, id: *mut u32) -> u32;
        fn SetWindowPos(h: isize, after: isize, x: i32, y: i32, w: i32, t: i32, flags: u32) -> i32; fn ShowWindow(h: isize, how: i32) -> i32;
        fn EnumWindows(f: unsafe extern "system" fn(isize, isize) -> i32, p: isize) -> i32; fn EnumChildWindows(h: isize, f: unsafe extern "system" fn(isize, isize) -> i32, p: isize) -> i32;
        fn InvalidateRect(h: isize, r: *const Rect, erase: i32) -> i32; fn UpdateWindow(h: isize) -> i32;
        fn MonitorFromWindow(h: isize, how: u32) -> isize; fn GetMonitorInfoW(m: isize, i: *mut Monitor) -> i32;
    }
    unsafe extern "system" fn hide(h: isize, top: isize) -> i32 { unsafe { if GetParent(h) == top { ShowWindow(h, 0); } } 1 }
    unsafe extern "system" fn bring(h: isize, top: isize) -> i32 { unsafe { if GetParent(h) == top { ShowWindow(h, 8); } } 1 }
    /// What stands in the window put away, so that its own dark ground shows (tauri.conf.json backgroundColor), or brought back.
    pub fn dark(top: isize, on: bool) { if top != 0 { unsafe { EnumChildWindows(top, if on { hide } else { bring }, top); InvalidateRect(top, std::ptr::null(), 1); UpdateWindow(top); } } }
    unsafe extern "system" fn seek(h: isize, p: isize) -> i32 {
        let s = unsafe { &mut *(p as *mut Seek) }; let (mut id, mut r) = (0u32, Rect::default());
        unsafe { GetWindowThreadProcessId(h, &mut id); }
        if id == s.process && unsafe { IsWindowVisible(h) } != 0 && unsafe { GetWindowRect(h, &mut r) } != 0 && r.r - r.l > 200 && r.b - r.t > 200 { s.found = true; return 0; }
        1
    }
    /// Whether a program shows a window of some size.
    pub fn shows(process: u32) -> bool { let mut s = Seek { process, found: false }; unsafe { EnumWindows(seek, &mut s as *mut Seek as isize); } s.found }
    pub fn take_place(old: isize, mine: isize) -> Option<bool> {
        const QUIET: u32 = 0x0004 | 0x0010;   // its order among the windows stays, and it is not made the active one
        let mut r = Rect::default();
        unsafe {
            if IsWindow(old) == 0 || IsIconic(old) != 0 || GetWindowRect(old, &mut r) == 0 { return None; }
            if IsZoomed(old) == 0 { return (SetWindowPos(mine, 0, r.l, r.t, r.r - r.l, r.b - r.t, QUIET) != 0).then_some(false); }
            // full size: only the right screen, in the middle of it, with the size it opens with; the page then has it fill that screen
            let mut m = Monitor { size: std::mem::size_of::<Monitor>() as u32, whole: Rect::default(), work: Rect::default(), flags: 0 }; let mut own = Rect::default();
            if GetMonitorInfoW(MonitorFromWindow(old, 2), &mut m) == 0 || GetWindowRect(mine, &mut own) == 0 { return None; }
            let (w, h) = ((own.r - own.l).min(m.work.r - m.work.l), (own.b - own.t).min(m.work.b - m.work.t));
            (SetWindowPos(mine, 0, m.work.l + (m.work.r - m.work.l - w) / 2, m.work.t + (m.work.b - m.work.t - h) / 2, w, h, QUIET) != 0).then_some(true)
        }
    }
}

/// Waits until a process has ended, so many ms at most (u32::MAX: for good): whether it has.
#[cfg(not(windows))]
fn ended(_: u32, _: u32) -> std::io::Result<bool> { Ok(true) }
#[cfg(windows)]
fn ended(id: u32, most: u32) -> std::io::Result<bool> {
    #[link(name = "kernel32")]
    extern "system" {
        fn OpenProcess(access: u32, inherit: i32, id: u32) -> isize;
        fn WaitForSingleObject(h: isize, ms: u32) -> u32;
        fn CloseHandle(h: isize) -> i32;
    }
    const SYNCHRONIZE: u32 = 0x0010_0000;
    let h = unsafe { OpenProcess(SYNCHRONIZE, 0, id) };
    if h == 0 { return Err(std::io::Error::last_os_error()); }
    let r = unsafe { WaitForSingleObject(h, most) };
    let e = std::io::Error::last_os_error();
    unsafe { CloseHandle(h) };
    match r { 0 => Ok(true), 0x102 => Ok(false), _ => Err(e) }   // 0x102: the time is up
}

#[tauri::command(async)]
pub fn hub_is_drawn(app: tauri::AppHandle) -> Result<(), String> { hub_drawn(&crate::data_dir(&app)?) }

#[cfg(test)]
mod tests {
    use super::*;
    const B: &str = "159.0";
    fn scratch(tag: &str) -> PathBuf { let d = std::env::temp_dir().join(format!("t180-store-{tag}-{}", std::process::id())); let _ = fs::remove_dir_all(&d); fs::create_dir_all(&d).unwrap(); d }

    #[test]
    fn a_first_start_has_the_large_store_and_is_on_trial() {
        let s = next(&State::default(), B);
        assert!(s.large && s.waiting);
        assert_eq!(switches(&s), format!("{USUAL} {LARGE}"));
    }
    #[test]
    fn a_start_after_one_that_never_drew_the_hub_goes_without() {
        let s = next(&next(&State::default(), B), B);
        assert!(!s.large && !s.waiting);
        assert_eq!(switches(&s), USUAL);
    }
    #[test]
    fn it_is_tried_once_more_and_then_left_alone_with_this_browser() {
        let mut s = State::default(); let mut large = Vec::new();
        for _ in 0..8 { s = next(&s, B); large.push(s.large); }   // the hub is never drawn
        assert_eq!(large, [true, false, true, false, false, false, false, false]);
        assert!(next(&s, "160.0").large, "another browser is another trial");
    }
    #[test]
    fn a_drawn_hub_wipes_the_misses_only_when_the_large_store_drew_it() {
        let missed = next(&next(&State::default(), B), B);
        assert_eq!(drawn(&missed).misses, 1, "drawn without it says nothing for it");
        assert_eq!(drawn(&next(&missed, B)).misses, 0);
    }
    #[test]
    fn a_page_that_dies_in_use_sends_the_next_start_without_and_the_second_time_for_good() {
        let mut s = drawn(&next(&State::default(), B));
        s = next(&died(&s), B); assert!(!s.large);
        s = drawn(&next(&drawn(&s), B)); assert!(s.large, "one fault is not for good");
        s = next(&died(&s), B); assert!(!s.large);
        for _ in 0..3 { s = next(&drawn(&s), B); assert!(!s.large); }
    }
    #[cfg(windows)]
    #[test]
    fn the_watch_waits_for_a_process_to_end_and_not_before() {
        let mut p = std::process::Command::new("cmd").args(["/C", "ping -n 3 127.0.0.1 >NUL"]).spawn().unwrap();
        assert!(!ended(p.id(), 50).unwrap(), "it still runs");
        let t = std::time::Instant::now(); assert!(ended(p.id(), u32::MAX).unwrap());
        assert!(t.elapsed().as_millis() > 1000 && p.try_wait().unwrap().is_some());
        assert!(ended(0, 50).is_err(), "no such process is an error and not an end");
    }
    #[test]
    fn a_browser_without_a_card_is_begun_again_twice_and_the_second_time_without_the_switches() {
        assert_eq!(retry(0, true, false), Some((1, true)));
        assert_eq!(retry(1, true, false), Some((2, false)));
        assert_eq!(retry(2, true, false), None);
        assert_eq!(retry(RETRIES + 1, true, false), None, "a start that went the other way was the last");
    }
    #[test]
    fn a_start_without_the_switches_is_not_begun_again_with_them() { assert_eq!(retry(0, false, false), Some((1, false))); }
    #[test]
    fn the_button_counts_the_tries_anew() { assert_eq!(retry(2, true, true), Some((1, true))); }
    #[test]
    fn what_a_start_was_told_is_read_or_it_is_an_ordinary_one() {
        assert_eq!(retry_of(Some("2,4711")), (2, 4711));
        for odd in [None, Some(""), Some("2"), Some("x,1"), Some("1,-3"), Some("1,2,3")] { assert_eq!(retry_of(odd), (0, 0), "{odd:?}"); }
    }
    #[test]
    fn a_card_lost_in_use_is_a_fault_and_the_second_ends_the_switches() {
        let s = lost(&drawn(&next(&State::default(), B))); assert!(!s.waiting && s.misses == 0);
        assert!(next(&s, B).large); assert!(!next(&lost(&s), B).large);
    }
    #[test]
    fn what_the_page_hands_on_is_a_text_to_the_next_page_and_never_a_script() {
        let back = r#"{"song":{"name":"a\"; alert(1) //</script>"}}"#;
        let s = script_of(back).unwrap(); let text: String = serde_json::from_str(s.strip_prefix("window.__T180_RETURN__ = ").unwrap().strip_suffix(';').unwrap()).unwrap();
        assert_eq!(text, back);
        for bad in ["", "alert(1)", "{"] { assert!(script_of(bad).is_none(), "{bad:?}"); }
        assert!(script_of(&format!("\"{}\"", "x".repeat(BACK_MOST))).is_none());
    }
    #[test]
    fn the_page_is_never_drawn_inside_the_browsers_process() { for s in [State { large: true, ..State::default() }, State::default()] { assert!(!switches(&s).contains("in-process-gpu"), "the hub goes white when its window changes size"); } }
    #[test]
    fn no_browser_version_means_without() { assert!(!next(&State::default(), "").large); }
    #[test]
    fn a_spoilt_state_means_without_and_the_log_says_why() {
        for bad in ["", "{", "[1]", "null", "{\"misses\":-1}"] {
            let d = scratch("spoilt"); fs::write(d.join(STATE_FILE), bad).unwrap();
            assert!(!begin(&d, B).large, "{bad:?}");
            assert!(fs::read_to_string(d.join(LOG_FILE)).unwrap().contains("goes without it"), "{bad:?}");
            fs::remove_dir_all(&d).unwrap();
        }
    }
    #[test]
    fn a_state_that_cannot_be_written_means_without() {
        let d = scratch("locked"); fs::create_dir(d.join(STATE_FILE)).unwrap();   // a folder stands where the file goes
        assert!(!begin(&d, B).large); fs::remove_dir_all(&d).unwrap();
    }
    #[test]
    fn begin_and_hub_drawn_keep_it_from_one_start_to_the_next() {
        let d = scratch("starts");
        assert!(begin(&d, B).large); hub_drawn(&d).unwrap(); assert!(begin(&d, B).large);
        assert!(!begin(&d, B).large, "the second never drew its hub");
        hub_drawn(&d).unwrap(); page_died(&d); assert!(!begin(&d, B).large);
        fs::remove_dir_all(&d).unwrap();
    }
}
