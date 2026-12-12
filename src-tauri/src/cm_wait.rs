// cm_wait.rs (L355 E): while the hub's own loading screen shows, Content Manager's small "Waiting…" window is not seen. His words,
// 2026-12-12 05:56 and 05:58: "a little sub window of content manager opens up to load", "is there a way we can bypass content managers
// sub window and make our own?". The hub's loading screen is "our own" (app/home/loading); CM stays the engine underneath (launch.rs).
//
// THE WINDOW (measured on L, B's L314 probe, exo_memory/handback/p-l314-cmprobe-B_2026-12-09_evidence/probe.log, and CM's source,
// gro-ove/actools AcManager/Pages/Dialogs/GameDialog.xaml(.cs)): CM's GameDialog, a WPF window of class
// "HwndWrapper[Content Manager.exe;;<guid>]" whose title is its state: "Waiting…" while the race starts, "Error" or "Cancelled" when it
// fails, the session's name with the results after the race. It is ONE window: CM hides it while the game runs and shows it again,
// retitled, after. The game's own window is class "acsW", titled "Assetto Corsa".
//
// THE RULE (Watch::step, pure; the thread below only looks and applies):
//   - from GO until the game's window is up, a VISIBLE window of CM's class titled exactly "Waiting…" is hidden by its handle;
//     nothing else is ever hidden: another CM window (the full window, a prompt, an old results window) has another title;
//   - a window we hid is shown again the moment its title is no longer "Waiting…" (an error, a cancel, the results);
//   - if the game's window is not up by CAP_MS, every window we hid is shown again and the watch ends (a launch that hangs is CM's to
//     explain, as it is today);
//   - once the game's window is up nothing new is hidden; the hidden one is followed until its title changes or it is gone;
//   - a newer GO, or the app exiting (lib.rs RunEvent::Exit -> restore_all), shows every window still hidden.
// A title that does not match (CM in another language, another CM version) hides nothing: CM's window shows exactly as before L355.
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};

pub const WAITING_TITLE: &str = "Waiting\u{2026}";
pub const CM_CLASS_PREFIX: &str = "HwndWrapper[Content Manager.exe;";
pub const GAME_CLASS: &str = "acsW";
/// From GO to the game's window: acs.exe was up 1.0-4.2 s after the call on L (B's L314 probe), its window by the next 5 s look.
/// 20 s is about 5 times the slowest of those; past it the waiting window comes back as it was before L355.
pub const CAP_MS: u64 = 20_000;
/// The longest a watch follows a hidden window after the game is up (a race longer than this keeps CM's window hidden no longer).
pub const LIFE_MS: u64 = 6 * 60 * 60 * 1000;
const LOOK_MS: u64 = 40;          // before the game: a hidden window can flash for at most about this long
const LOOK_AFTER_MS: u64 = 250;   // after the game is up: only a title is followed
pub const LOG_FILE: &str = "cm_wait.log";

/// One top-level window as looked at: its handle, class, title and whether it is visible. Only CM's and the game's are passed in.
#[derive(Debug, Clone, PartialEq)]
pub struct Win { pub id: isize, pub class: String, pub title: String, pub visible: bool }

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Why { StateChanged, Cap, Life, Superseded, Exit }

#[derive(Debug, Clone, PartialEq)]
pub enum Act { Hide(isize), Show(isize, Why) }

pub fn is_waiting(w: &Win) -> bool { w.class.starts_with(CM_CLASS_PREFIX) && w.title == WAITING_TITLE }
pub fn is_game(w: &Win) -> bool { w.visible && w.class == GAME_CLASS }

#[derive(Debug, Default)]
pub struct Watch { hidden: Vec<isize>, game_up_at: Option<u64>, done: bool }

impl Watch {
    pub fn new() -> Watch { Watch::default() }
    pub fn done(&self) -> bool { self.done }
    pub fn game_up(&self) -> bool { self.game_up_at.is_some() }
    pub fn hidden(&self) -> &[isize] { &self.hidden }

    /// One look, `now` ms after GO, at every window of CM's class and of the game's (a window that is gone is absent).
    pub fn step(&mut self, now: u64, wins: &[Win]) -> Vec<Act> {
        let mut acts = Vec::new();
        if self.done { return acts; }
        // the windows we hid: gone -> forgotten; retitled (an error, a cancel, the results) -> shown again at once
        self.hidden.retain(|&id| match wins.iter().find(|w| w.id == id) {
            None => false,
            Some(w) if w.title != WAITING_TITLE => { acts.push(Act::Show(id, Why::StateChanged)); false }
            Some(_) => true,
        });
        if self.game_up_at.is_none() && wins.iter().any(is_game) { self.game_up_at = Some(now); }
        if self.game_up_at.is_none() {
            if now >= CAP_MS { acts.extend(self.release(Why::Cap)); return acts; }
            for w in wins.iter().filter(|w| w.visible && is_waiting(w)) {
                if !self.hidden.contains(&w.id) { self.hidden.push(w.id); acts.push(Act::Hide(w.id)); }
            }
        } else if self.hidden.is_empty() {
            self.done = true;
        } else if now >= LIFE_MS {
            acts.extend(self.release(Why::Life));
        }
        acts
    }

    /// Every window still hidden is shown again, and the watch ends.
    pub fn release(&mut self, why: Why) -> Vec<Act> {
        self.done = true;
        self.hidden.drain(..).map(|id| Act::Show(id, why)).collect()
    }
}

// ---- the thread (Windows only): look, step, apply; one watch at a time ----
static GENERATION: AtomicU64 = AtomicU64::new(0);
static STILL_HIDDEN: Mutex<Vec<isize>> = Mutex::new(Vec::new());

fn log_line(log: &Option<PathBuf>, line: String) {
    if let Some(p) = log {
        use std::io::Write;
        if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(p) { let _ = writeln!(f, "{line}"); }
    }
}

/// GO has started CM: follow CM's waiting window until the game is up (launch.rs launch_race). `dir` is the launch folder, where the
/// watch writes one line per thing it did (cm_wait.log, started afresh at each GO).
pub fn start(dir: &Path) {
    let generation = GENERATION.fetch_add(1, Ordering::SeqCst) + 1;
    let log = Some(dir.join(LOG_FILE));
    if let Some(p) = &log { let _ = std::fs::write(p, ""); }
    std::thread::spawn(move || {
        let t0 = Instant::now();
        let mut watch = Watch::new();
        loop {
            let now = t0.elapsed().as_millis() as u64;
            let acts = if GENERATION.load(Ordering::SeqCst) != generation { watch.release(Why::Superseded) } else {
                let was_up = watch.game_up();
                let acts = watch.step(now, &win::windows());
                if !was_up && watch.game_up() { log_line(&log, format!("{now} ms: the game's window is up")); }
                acts
            };
            for a in &acts { apply(a); log_line(&log, format!("{now} ms: {a:?}")); }
            *STILL_HIDDEN.lock().unwrap_or_else(|e| e.into_inner()) = watch.hidden().to_vec();
            if watch.done() { log_line(&log, format!("{now} ms: done")); break; }
            std::thread::sleep(Duration::from_millis(if watch.game_up() { LOOK_AFTER_MS } else { LOOK_MS }));
        }
    });
}

/// The app is exiting: every window a watch still holds hidden is shown again (lib.rs, RunEvent::Exit).
pub fn restore_all() {
    GENERATION.fetch_add(1, Ordering::SeqCst);
    let ids = std::mem::take(&mut *STILL_HIDDEN.lock().unwrap_or_else(|e| e.into_inner()));
    for id in ids { apply(&Act::Show(id, Why::Exit)); }
}

fn apply(a: &Act) {
    match *a { Act::Hide(id) => win::show(id, false), Act::Show(id, _) => win::show(id, true) }
}

#[cfg(windows)]
mod win {
    use super::{Win, CM_CLASS_PREFIX, GAME_CLASS};
    type Hwnd = isize;
    #[link(name = "user32")]
    extern "system" {
        fn EnumWindows(cb: unsafe extern "system" fn(Hwnd, isize) -> i32, l: isize) -> i32;
        fn IsWindowVisible(h: Hwnd) -> i32;
        fn GetWindowTextW(h: Hwnd, s: *mut u16, n: i32) -> i32;
        fn GetClassNameW(h: Hwnd, s: *mut u16, n: i32) -> i32;
        fn ShowWindow(h: Hwnd, cmd: i32) -> i32;
    }
    const SW_HIDE: i32 = 0;
    const SW_SHOW: i32 = 5;

    unsafe extern "system" fn each(h: Hwnd, l: isize) -> i32 {
        let out = &mut *(l as *mut Vec<Win>);
        let mut buf = [0u16; 256];
        let n = GetClassNameW(h, buf.as_mut_ptr(), buf.len() as i32);
        let class = String::from_utf16_lossy(&buf[..n.max(0) as usize]);
        if class.starts_with(CM_CLASS_PREFIX) || class == GAME_CLASS {
            let n = GetWindowTextW(h, buf.as_mut_ptr(), buf.len() as i32);   // another process's window: its caption, no message sent
            let title = String::from_utf16_lossy(&buf[..n.max(0) as usize]);
            out.push(Win { id: h, class, title, visible: IsWindowVisible(h) != 0 });
        }
        1
    }

    /// Every top-level window of CM's class or the game's, visible or not.
    pub fn windows() -> Vec<Win> {
        let mut v: Vec<Win> = Vec::new();
        unsafe { EnumWindows(each, &mut v as *mut Vec<Win> as isize); }
        v
    }

    pub fn show(h: Hwnd, on: bool) { unsafe { ShowWindow(h, if on { SW_SHOW } else { SW_HIDE }); } }
}

#[cfg(not(windows))]
mod win {
    use super::Win;
    pub fn windows() -> Vec<Win> { Vec::new() }
    pub fn show(_h: isize, _on: bool) {}
}

#[cfg(test)]
mod tests {
    use super::*;

    fn w(id: isize, class: &str, title: &str, visible: bool) -> Win { Win { id, class: class.into(), title: title.into(), visible } }
    const CM: &str = "HwndWrapper[Content Manager.exe;;a-window-guid]";   // WPF ends the class with the window's own id
    fn waiting(id: isize) -> Win { w(id, CM, WAITING_TITLE, true) }
    fn game() -> Win { w(900, GAME_CLASS, "Assetto Corsa", true) }

    #[test]
    fn go_hides_cms_visible_waiting_window_and_no_other_window() {
        let mut watch = Watch::new();
        let wins = vec![
            waiting(1),
            w(2, CM, "PROBE L314", true),                          // an old results window
            w(3, CM, "Content Manager", true),                     // the full window
            w(4, CM, "Error", true),                               // a prompt or an error
            w(5, "HwndWrapper[Other.exe;;x]", WAITING_TITLE, true),   // another WPF app's "Waiting…"
            w(6, CM, WAITING_TITLE, false),                        // not shown yet: nothing to hide
            w(7, CM, "Waiting...", true),                          // three dots, not CM's ellipsis
        ];
        assert_eq!(watch.step(40, &wins), vec![Act::Hide(1)]);
        assert_eq!(watch.step(80, &wins), vec![], "a window already hidden is not hidden twice");
    }

    #[test]
    fn a_failed_launch_shows_the_window_again_the_moment_its_title_turns_to_error() {
        let mut watch = Watch::new();
        watch.step(40, &[waiting(1)]);
        assert_eq!(watch.step(3_000, &[w(1, CM, "Error", false)]), vec![Act::Show(1, Why::StateChanged)]);
        assert_eq!(watch.hidden(), &[] as &[isize]);
    }

    #[test]
    fn no_game_window_by_the_cap_shows_every_hidden_window_and_ends_the_watch() {
        let mut watch = Watch::new();
        watch.step(40, &[waiting(1)]);
        assert_eq!(watch.step(CAP_MS - 1, &[w(1, CM, WAITING_TITLE, false)]), vec![]);
        assert_eq!(watch.step(CAP_MS, &[w(1, CM, WAITING_TITLE, false)]), vec![Act::Show(1, Why::Cap)]);
        assert!(watch.done());
        assert_eq!(watch.step(CAP_MS + 40, &[waiting(2)]), vec![], "an ended watch hides nothing");
    }

    #[test]
    fn once_the_game_window_is_up_nothing_new_is_hidden_and_the_cap_no_longer_applies() {
        let mut watch = Watch::new();
        watch.step(40, &[waiting(1)]);
        assert_eq!(watch.step(4_000, &[w(1, CM, WAITING_TITLE, false), game(), waiting(2)]), vec![]);
        assert!(watch.game_up());
        assert_eq!(watch.step(CAP_MS + 60_000, &[w(1, CM, WAITING_TITLE, false), game()]), vec![], "a long race is not the cap");
        assert!(!watch.done());
    }

    #[test]
    fn after_the_race_the_retitled_results_window_is_shown_and_the_watch_ends_when_nothing_is_hidden() {
        let mut watch = Watch::new();
        watch.step(40, &[waiting(1)]);
        watch.step(4_000, &[w(1, CM, WAITING_TITLE, false), game()]);
        assert_eq!(watch.step(90_000, &[w(1, CM, "Race", true)]), vec![Act::Show(1, Why::StateChanged)]);
        watch.step(90_250, &[w(1, CM, "Race", true)]);
        assert!(watch.done());
    }

    #[test]
    fn a_hidden_window_that_is_gone_is_forgotten() {
        let mut watch = Watch::new();
        watch.step(40, &[waiting(1)]);
        assert_eq!(watch.step(4_000, &[game()]), vec![]);
        watch.step(4_250, &[game()]);
        assert!(watch.done());
    }

    #[test]
    fn an_invisible_game_window_is_not_the_game_up() {
        let mut watch = Watch::new();
        watch.step(40, &[waiting(1), w(900, GAME_CLASS, "Assetto Corsa", false)]);
        assert!(!watch.game_up());
        assert_eq!(watch.step(CAP_MS, &[w(1, CM, WAITING_TITLE, false)]), vec![Act::Show(1, Why::Cap)]);
    }

    #[test]
    fn release_shows_every_window_still_hidden() {
        let mut watch = Watch::new();
        watch.step(40, &[waiting(1), waiting(2)]);
        assert_eq!(watch.release(Why::Superseded), vec![Act::Show(1, Why::Superseded), Act::Show(2, Why::Superseded)]);
        assert!(watch.done());
    }

    #[test]
    fn a_window_hidden_past_the_life_after_the_game_is_shown_again() {
        let mut watch = Watch::new();
        watch.step(40, &[waiting(1)]);
        watch.step(4_000, &[w(1, CM, WAITING_TITLE, false), game()]);
        assert_eq!(watch.step(LIFE_MS, &[w(1, CM, WAITING_TITLE, false)]), vec![Act::Show(1, Why::Life)]);
    }
}
