// launch.rs: GO, the hub's race handed to Content Manager. Two commands the hub's page codes against:
//   launch_race(spec) -> { ok: true } | { ok: false, kind, message }
//   launch_result()   -> { state: "none" | "waiting" | "done", result }
// plus set_cm_path(path), the way out of the cm_not_found state (the user points at Content Manager.exe once; it is remembered).
//
// THE ROUTE (proved on a real machine before this was written): the hub writes a WHOLE race.ini of its own in the app's data folder
// (<app data>\launch\race.ini, never the user's Documents cfg) and starts
//   "Content Manager.exe" "acmanager://race/config?configFile=<the path, percent-encoded>"
// CM reads that file and starts AC with no dialog. What CM does that the hub must expect, and does not undo:
//   - CM copies our race.ini over Documents\Assetto Corsa\cfg\race.ini byte for byte and leaves it there. That is what CM does for
//     every race it starts, so nothing here restores it.
//   - CM DELETES Documents\Assetto Corsa\out\race_out.json at the start of each race, and AC writes a new one when it exits.
//   - CM leaves its own finished-race window open after each race. Nothing here closes it.
//   - The call's return says nothing about the race: a call when CM is closed IS CM and never returns; a call when CM is open hands the
//     link to it and exits in about a second, long before the race ends. So the process is started and never waited on.
// THE RESULT is race_out.json, and only a NEW one: launch_race records when it started the call (and the old file's time and size,
// when there was one) BEFORE starting it; launch_result says "done" only for a file modified after that moment, different from the
// old one, and whole JSON. A missing, old or half-written file is "waiting". The file is passed through as it is: its "extras" vary in
// shape from race to race, so nothing here types them.
// The process boundary is the Starter trait: tests pass a mock that records what WOULD start; RealStarter is used only by launch_race.
// A race is refused while acs.exe is already running (one AC at a time; a second call during a race was never tried).
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::SystemTime;

pub const CM_FILE: &str = "cm_path.txt";
pub const CM_EXE: &str = "Content Manager.exe";
pub const LAUNCH_DIR: &str = "launch";
pub const RACE_FILE: &str = "race.ini";
pub const MAX_AI: u32 = 31;

/// What the page asks for. Ids are Assetto Corsa folder names; `skin` empty takes the car's first skin.
#[derive(Debug, Clone, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RaceSpec {
    pub car: String,
    #[serde(default)] pub skin: String,
    pub track: String,
    #[serde(default)] pub layout: String,
    /// "practice", "qualify", "race" or "hotlap"
    pub session: String,
    /// practice and qualify: the session's length, 1 or more
    #[serde(default)] pub minutes: u32,
    /// race: the laps, 1 or more
    #[serde(default)] pub laps: u32,
    #[serde(default)] pub ai_count: u32,
    #[serde(default = "default_ai_level")] pub ai_level: u32,
    /// the AI's car; empty: the player's car
    #[serde(default)] pub ai_car: String,
    /// 8 to 18, the hour of the day (AC's sun reaches from 08:00 to 18:00)
    #[serde(default = "default_hour")] pub hour: f64,
    #[serde(default = "default_weather")] pub weather: String,
}
fn default_ai_level() -> u32 { 90 }
fn default_hour() -> f64 { 13.0 }
fn default_weather() -> String { "3_clear".into() }

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Kind { BadSpec, CmNotFound, AcNotFound, NotInstalled, AcRunning, NoDocuments, WriteFailed, StartFailed }

#[derive(Debug, Clone, PartialEq)]
pub struct Fail { pub kind: Kind, pub message: String }
fn fail(kind: Kind, message: impl Into<String>) -> Fail { Fail { kind, message: message.into() } }

/// launch_race's answer.
#[derive(Debug, serde::Serialize)]
pub struct Launched {
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")] pub kind: Option<Kind>,
    #[serde(skip_serializing_if = "Option::is_none")] pub message: Option<String>,
}
impl Launched {
    fn of(r: Result<(), Fail>) -> Launched {
        match r {
            Ok(()) => Launched { ok: true, kind: None, message: None },
            Err(f) => Launched { ok: false, kind: Some(f.kind), message: Some(f.message) },
        }
    }
}

/// launch_result's answer: "none" (no race started by this run of the app), "waiting", or "done" with race_out.json as it is.
#[derive(Debug, serde::Serialize)]
pub struct RaceResult { pub state: &'static str, pub result: Option<serde_json::Value> }

/// An Assetto Corsa folder name: 1 to 128 ASCII letters, digits, '_', '-' or '.', not starting with '.'.
pub fn valid_id(s: &str) -> bool {
    let b = s.as_bytes();
    !b.is_empty() && b.len() <= 128 && b[0] != b'.' && b.iter().all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'-' | b'.'))
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Session { Practice, Qualify, Race, Hotlap }

/// The spec checked and filled from the AC folder: what race_ini writes.
#[derive(Debug, Clone, PartialEq)]
pub struct Resolved {
    pub car: String, pub skin: String, pub track: String, pub layout: String,
    pub session: Session, pub minutes: u32, pub laps: u32,
    pub ai_car: String, pub ai_skins: Vec<String>, pub ai_level: u32,
    pub sun_angle: f64, pub weather: String,
}

/// The player as the user's own race.ini names them ([CAR_0] DRIVER_NAME and NATIONALITY), read only; "Player" when it names none.
#[derive(Debug, Clone, PartialEq)]
pub struct Player { pub name: String, pub nationality: String }

/// The skins of a car, sorted (its skins\ folders).
pub fn skins_of(ac: &Path, car: &str) -> Vec<String> {
    let mut v: Vec<String> = fs::read_dir(ac.join("content").join("cars").join(car).join("skins"))
        .map(|rd| rd.filter_map(|e| e.ok()).filter(|e| e.path().is_dir()).filter_map(|e| e.file_name().into_string().ok()).filter(|n| valid_id(n)).collect())
        .unwrap_or_default();
    v.sort();
    v
}

/// Check the spec against itself and against what is installed in `ac`.
pub fn resolve(spec: &RaceSpec, ac: &Path) -> Result<Resolved, Fail> {
    let bad = |m: String| Err(fail(Kind::BadSpec, m));
    for (what, v) in [("car", &spec.car), ("track", &spec.track)] {
        if !valid_id(v) { return bad(format!("{v:?} is not a {what} folder name")); }
    }
    for (what, v) in [("skin", &spec.skin), ("layout", &spec.layout), ("AI car", &spec.ai_car), ("weather", &spec.weather)] {
        if !v.is_empty() && !valid_id(v) { return bad(format!("{v:?} is not a {what} folder name")); }
    }
    let session = match spec.session.as_str() {
        "practice" => Session::Practice, "qualify" => Session::Qualify, "race" => Session::Race, "hotlap" => Session::Hotlap,
        s => return bad(format!("{s:?} is not a session: practice, qualify, race or hotlap")),
    };
    match session {
        Session::Practice | Session::Qualify if spec.minutes == 0 => return bad("a practice or qualifying needs its minutes, 1 or more".into()),
        Session::Race if spec.laps == 0 => return bad("a race needs its laps, 1 or more".into()),
        Session::Hotlap if spec.ai_count > 0 => return bad("a hotlap has no AI".into()),
        _ => {}
    }
    if spec.ai_count > MAX_AI { return bad(format!("{} AI is more than {MAX_AI}", spec.ai_count)); }
    if spec.ai_level > 100 { return bad(format!("AI level {} is over 100", spec.ai_level)); }
    if !(spec.hour >= 8.0 && spec.hour <= 18.0) { return bad(format!("{} is not an hour from 8 to 18", spec.hour)); }
    let missing = |m: String| Err(fail(Kind::NotInstalled, m));
    let content = ac.join("content");
    let skins = skins_of(ac, &spec.car);
    if !content.join("cars").join(&spec.car).is_dir() { return missing(format!("the car {} is not installed", spec.car)); }
    let skin = if spec.skin.is_empty() {
        match skins.first() { Some(s) => s.clone(), None => return missing(format!("the car {} has no skins", spec.car)) }
    } else if skins.contains(&spec.skin) { spec.skin.clone() } else { return missing(format!("the car {} has no skin {}", spec.car, spec.skin)); };
    let ai_car = if spec.ai_car.is_empty() { spec.car.clone() } else { spec.ai_car.clone() };
    let ai_skins = skins_of(ac, &ai_car);
    if spec.ai_count > 0 && (!content.join("cars").join(&ai_car).is_dir() || ai_skins.is_empty()) {
        return missing(format!("the AI's car {ai_car} is not installed"));
    }
    let track = content.join("tracks").join(&spec.track);
    if !track.is_dir() { return missing(format!("the track {} is not installed", spec.track)); }
    if !spec.layout.is_empty() && !track.join(&spec.layout).is_dir() { return missing(format!("the track {} has no layout {}", spec.track, spec.layout)); }
    if !content.join("weather").join(&spec.weather).is_dir() { return missing(format!("the weather {} is not installed", spec.weather)); }
    Ok(Resolved {
        car: spec.car.clone(), skin, track: spec.track.clone(), layout: spec.layout.clone(), session,
        minutes: spec.minutes, laps: spec.laps, ai_car, ai_skins: if spec.ai_count > 0 { ai_skins } else { vec![] }, ai_level: spec.ai_level,
        sun_angle: (spec.hour - 13.0) * 16.0, weather: spec.weather.clone(),
    })
    .map(|mut r| { r.ai_skins = (0..spec.ai_count as usize).map(|i| r.ai_skins[i % r.ai_skins.len()].clone()).collect(); r })
}

/// A value from the user's file made safe for one ini line: no line break, bracket or '='.
fn ini_value(v: &str) -> String {
    v.chars().filter(|c| !c.is_control() && !matches!(c, '[' | ']' | '=')).collect::<String>().trim().to_string()
}

/// The player from the text of the user's race.ini, if any.
pub fn player_from(text: Option<&str>) -> Player {
    let (mut name, mut nationality, mut in_car0) = (String::new(), String::new(), false);
    for line in text.unwrap_or("").lines() {
        let t = line.trim();
        if t.starts_with('[') { in_car0 = t.eq_ignore_ascii_case("[CAR_0]"); continue; }
        if !in_car0 { continue; }
        if let Some((k, v)) = t.split_once('=') {
            match k.trim().to_ascii_uppercase().as_str() {
                "DRIVER_NAME" => name = ini_value(v),
                "NATIONALITY" => nationality = ini_value(v),
                _ => {}
            }
        }
    }
    Player { name: if name.is_empty() { "Player".into() } else { name }, nationality }
}

/// The whole race.ini the hub hands to CM.
pub fn race_ini(r: &Resolved, p: &Player) -> String {
    let mut s = String::new();
    let mut sec = |name: &str, kv: &[(&str, String)]| {
        if !s.is_empty() { s.push_str("\r\n"); }
        s.push_str(&format!("[{name}]\r\n"));
        for (k, v) in kv { s.push_str(&format!("{k}={v}\r\n")); }
    };
    let n = r.ai_skins.len();
    let (ty, name, spawn) = match r.session {
        Session::Practice => (1, "Practice", "PIT"),
        Session::Qualify => (2, "Qualifying", "PIT"),
        Session::Race => (3, "Race", "START"),
        Session::Hotlap => (4, "Hotlap", "HOTLAP_START"),
    };
    let laps = if r.session == Session::Race { r.laps } else { 0 };
    let minutes = if matches!(r.session, Session::Practice | Session::Qualify) { r.minutes } else { 0 };
    sec("HEADER", &[("VERSION", "2".into())]);
    sec("RACE", &[("MODEL", r.car.clone()), ("MODEL_CONFIG", String::new()), ("SKIN", r.skin.clone()), ("TRACK", r.track.clone()),
        ("CONFIG_TRACK", r.layout.clone()), ("AI_LEVEL", r.ai_level.to_string()), ("CARS", (1 + n).to_string()), ("DRIFT_MODE", "0".into()),
        ("RACE_LAPS", laps.to_string()), ("FIXED_SETUP", "0".into()), ("PENALTIES", "1".into()), ("JUMP_START_PENALTY", "0".into())]);
    sec("OPTIONS", &[("USE_MPH", "0".into())]);
    for off in ["REMOTE", "REPLAY", "BENCHMARK", "RESTART"] { sec(off, &[("ACTIVE", "0".into())]); }
    sec("GHOST_CAR", &[("RECORDING", "0".into()), ("PLAYING", "0".into()), ("LOAD", "0".into()), ("FILE", String::new()), ("ENABLED", "0".into())]);
    sec("LIGHTING", &[("SUN_ANGLE", format!("{:.2}", r.sun_angle)), ("TIME_MULT", "1".into()), ("CLOUD_SPEED", "0.200".into())]);
    sec("GROOVE", &[("VIRTUAL_LAPS", "10".into()), ("MAX_LAPS", "1".into()), ("STARTING_LAPS", "1".into())]);
    sec("TEMPERATURE", &[("AMBIENT", "22".into()), ("ROAD", "28".into())]);
    sec("WEATHER", &[("NAME", r.weather.clone())]);
    sec("WIND", &[("SPEED_KMH_MIN", "0".into()), ("SPEED_KMH_MAX", "0".into()), ("DIRECTION_DEG", "0".into())]);
    sec("DYNAMIC_TRACK", &[("SESSION_START", "100".into()), ("RANDOMNESS", "0".into()), ("LAP_GAIN", "1".into()), ("SESSION_TRANSFER", "100".into())]);
    sec("LAP_INVALIDATOR", &[("ALLOWED_TYRES_OUT", "-1".into())]);
    sec("CAR_0", &[("SETUP", String::new()), ("SKIN", r.skin.clone()), ("MODEL", "-".into()), ("MODEL_CONFIG", String::new()),
        ("BALLAST", "0".into()), ("RESTRICTOR", "0".into()), ("DRIVER_NAME", p.name.clone()), ("NATIONALITY", p.nationality.clone())]);
    for (i, skin) in r.ai_skins.iter().enumerate() {
        sec(&format!("CAR_{}", i + 1), &[("MODEL", r.ai_car.clone()), ("SKIN", skin.clone()), ("SETUP", String::new()), ("MODEL_CONFIG", String::new()),
            ("DRIVER_NAME", format!("AI {}", i + 1)), ("NATIONALITY", String::new()), ("BALLAST", "0".into()), ("RESTRICTOR", "0".into()),
            ("AI_LEVEL", r.ai_level.to_string()), ("AI_AGGRESSION", "0".into())]);
    }
    let mut s0 = vec![("NAME", name.to_string()), ("TYPE", ty.to_string()), ("DURATION_MINUTES", minutes.to_string()), ("SPAWN_SET", spawn.to_string())];
    if r.session == Session::Race { s0.push(("LAPS", laps.to_string())); s0.push(("STARTING_POSITION", (n + 1).to_string())); }
    sec("SESSION_0", &s0);
    s
}

/// The link CM is started with: acmanager://race/config?configFile=<path>, the path percent-encoded (every byte but A-Z a-z 0-9 - _ . ~).
pub fn config_url(ini: &Path) -> String {
    let mut s = String::from("acmanager://race/config?configFile=");
    for b in ini.to_string_lossy().as_bytes() {
        if b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~') { s.push(*b as char); } else { s.push_str(&format!("%{b:02X}")); }
    }
    s
}

/// Content Manager's exe from the output of `reg query HKCU\Software\Classes\acmanager\shell\open\command /ve` (CM writes it unless
/// the user turned that off): the first quoted path, or the first word.
pub fn cm_from_reg_output(out: &str) -> Option<PathBuf> {
    for line in out.lines() {
        let Some(i) = line.find("REG_SZ").or_else(|| line.find("REG_EXPAND_SZ")) else { continue };
        let v = line[i..].splitn(2, char::is_whitespace).nth(1).unwrap_or("").trim();
        if v.is_empty() { return None; }
        let exe = match v.strip_prefix('"') { Some(r) => r.split('"').next().unwrap_or(""), None => v.split_whitespace().next().unwrap_or("") };
        return if exe.is_empty() { None } else { Some(PathBuf::from(exe)) };
    }
    None
}

/// A file that is Content Manager: an existing file named Content Manager.exe (any case).
pub fn is_cm_exe(p: &Path) -> bool {
    p.is_file() && p.file_name().map_or(false, |n| n.to_string_lossy().eq_ignore_ascii_case(CM_EXE))
}

/// Remember where Content Manager is, in `data`. Refused unless it is a Content Manager.exe that exists.
pub fn remember_cm(data: &Path, exe: &Path) -> Result<PathBuf, String> {
    if !is_cm_exe(exe) {
        return Err(format!("{} is not a {CM_EXE} that exists", exe.display()));
    }
    super::write_atomic(&data.join(CM_FILE), &exe.to_string_lossy())?;
    Ok(exe.to_path_buf())
}

/// Content Manager: the remembered one; else the one the acmanager: link is registered to; else a Content Manager.exe in one of
/// `places` (the AC folder, the Desktop, Downloads). None when none is found. Nothing is remembered here.
pub fn find_cm(data: &Path, registry: &dyn Fn() -> Option<PathBuf>, places: &[PathBuf]) -> Option<PathBuf> {
    if let Ok(s) = fs::read_to_string(data.join(CM_FILE)) {
        let p = PathBuf::from(s.trim());
        if is_cm_exe(&p) { return Some(p); }
    }
    if let Some(p) = registry().filter(|p| is_cm_exe(p)) { return Some(p); }
    places.iter().map(|d| d.join(CM_EXE)).find(|p| is_cm_exe(p))
}

/// Whether `tasklist /FI "IMAGENAME eq acs.exe" /NH /FO CSV` printed a running acs.exe.
pub fn acs_in_tasklist(out: &str) -> bool {
    out.lines().any(|l| l.trim_start().to_ascii_lowercase().starts_with("\"acs.exe\""))
}

/// A started launch: when the call was made, where its result will be, and the old result's time and size (when there was one).
#[derive(Debug, Clone)]
pub struct Pending { pub started: SystemTime, pub out: PathBuf, pub before: Option<(SystemTime, u64)> }

/// Take the moment and the old result's stamp, BEFORE the call is made.
pub fn pending_now(out: &Path) -> Pending {
    let before = fs::metadata(out).ok().and_then(|m| Some((m.modified().ok()?, m.len())));
    Pending { started: SystemTime::now(), out: out.to_path_buf(), before }
}

/// The result of a launch: "none" with no launch; "waiting" while race_out.json is missing, older than the call, the same file as
/// before it, or not whole JSON; "done" with the file as it is.
pub fn result_of(p: Option<&Pending>) -> RaceResult {
    let Some(p) = p else { return RaceResult { state: "none", result: None } };
    let waiting = RaceResult { state: "waiting", result: None };
    let Ok(m) = fs::metadata(&p.out) else { return waiting };
    let Ok(t) = m.modified() else { return waiting };
    if t <= p.started || p.before == Some((t, m.len())) { return waiting; }
    match fs::read(&p.out).ok().and_then(|b| serde_json::from_slice::<serde_json::Value>(&b).ok()) {
        Some(v) => RaceResult { state: "done", result: Some(v) },
        None => waiting,
    }
}

pub trait Starter {
    /// Start `exe` with `args` in `cwd` and do not wait for it.
    fn start(&self, exe: &Path, args: &[String], cwd: &Path) -> Result<(), String>;
}

/// The real process: started with no console and never waited on (see the header).
pub struct RealStarter;
impl Starter for RealStarter {
    fn start(&self, exe: &Path, args: &[String], cwd: &Path) -> Result<(), String> {
        let mut c = std::process::Command::new(exe);
        c.args(args).current_dir(cwd);
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            c.creation_flags(0x0800_0000);   // CREATE_NO_WINDOW: CM's own windows still show
        }
        c.spawn().map(|_| ()).map_err(|e| format!("could not start {}: {e}", exe.display()))
    }
}

/// What launch_with is given: the app's data folder, the AC folder (None: not found), Documents\Assetto Corsa (None: no Documents),
/// Content Manager (None: not found), and whether acs.exe is running now.
pub struct Env<'a> { pub data: &'a Path, pub ac: Option<&'a Path>, pub docs: Option<&'a Path>, pub cm: Option<&'a Path>, pub ac_running: bool }

/// GO: check, write <data>\launch\race.ini, take the moment, start CM with the link. The Pending to watch, or why not.
pub fn launch_with(spec: &RaceSpec, env: &Env, starter: &dyn Starter) -> Result<Pending, Fail> {
    let cm = env.cm.ok_or_else(|| fail(Kind::CmNotFound, format!("Content Manager was not found: point the hub at {CM_EXE}")))?;
    let ac = env.ac.ok_or_else(|| fail(Kind::AcNotFound, "the Assetto Corsa folder was not found"))?;
    let r = resolve(spec, ac)?;
    let docs = env.docs.ok_or_else(|| fail(Kind::NoDocuments, "no Documents folder, where Assetto Corsa keeps its results"))?;
    if env.ac_running { return Err(fail(Kind::AcRunning, "Assetto Corsa is already running")); }
    let player = player_from(fs::read_to_string(docs.join("cfg").join("race.ini")).ok().as_deref());
    let dir = env.data.join(LAUNCH_DIR);
    fs::create_dir_all(&dir).map_err(|e| fail(Kind::WriteFailed, format!("could not create {}: {e}", dir.display())))?;
    let ini = dir.join(RACE_FILE);
    super::write_atomic(&ini, &race_ini(&r, &player)).map_err(|e| fail(Kind::WriteFailed, e))?;
    let pending = pending_now(&docs.join("out").join("race_out.json"));   // BEFORE the call: CM deletes the old file at once
    let cwd = cm.parent().unwrap_or(Path::new("."));
    starter.start(cm, &[config_url(&ini)], cwd).map_err(|e| fail(Kind::StartFailed, e))?;
    Ok(pending)
}

// ---- the commands (lib.rs registers them; see the header) ----
static PENDING: Mutex<Option<Pending>> = Mutex::new(None);

fn cm_from_registry() -> Option<PathBuf> {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let out = std::process::Command::new("reg").args(["query", r"HKCU\Software\Classes\acmanager\shell\open\command", "/ve"]).creation_flags(0x0800_0000).output().ok()?;
        if !out.status.success() { return None; }
        cm_from_reg_output(&String::from_utf8_lossy(&out.stdout))
    }
    #[cfg(not(windows))]
    { None }
}

fn acs_running() -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        match std::process::Command::new("tasklist").args(["/FI", "IMAGENAME eq acs.exe", "/NH", "/FO", "CSV"]).creation_flags(0x0800_0000).output() {
            Ok(o) => acs_in_tasklist(&String::from_utf8_lossy(&o.stdout)),
            Err(_) => false,
        }
    }
    #[cfg(not(windows))]
    { false }
}

/// GO. Async: it reads the registry and the process list, which must not hold the window's thread.
#[tauri::command(async)]
pub fn launch_race(app: tauri::AppHandle, spec: RaceSpec) -> Launched {
    use tauri::Manager;
    let run = || -> Result<(), Fail> {
        let data = super::data_dir(&app).map_err(|e| fail(Kind::WriteFailed, e))?;
        let ac = super::ac::root_or_find(&data, &super::ac::steam_path).map_err(|e| fail(Kind::AcNotFound, e))?;
        let docs = app.path().document_dir().ok().map(|d| d.join("Assetto Corsa"));
        let mut places: Vec<PathBuf> = Vec::new();
        if let Some(a) = &ac { places.push(a.clone()); }
        if let Ok(d) = app.path().desktop_dir() { places.push(d); }
        if let Ok(d) = app.path().download_dir() { places.push(d); }
        let cm = find_cm(&data, &cm_from_registry, &places);
        let env = Env { data: &data, ac: ac.as_deref(), docs: docs.as_deref(), cm: cm.as_deref(), ac_running: acs_running() };
        let p = launch_with(&spec, &env, &RealStarter)?;
        *PENDING.lock().unwrap_or_else(|e| e.into_inner()) = Some(p);
        Ok(())
    };
    Launched::of(run())
}

#[tauri::command]
pub fn launch_result() -> RaceResult {
    result_of(PENDING.lock().unwrap_or_else(|e| e.into_inner()).as_ref())
}

/// The cm_not_found state's way out: the path to Content Manager.exe, remembered.
#[tauri::command]
pub fn set_cm_path(app: tauri::AppHandle, path: String) -> Result<String, String> {
    Ok(remember_cm(&super::data_dir(&app)?, Path::new(&path))?.to_string_lossy().into_owned())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::RefCell;
    use std::time::Duration;

    fn scratch(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("t180tb-launch-{tag}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }
    /// A fake AC folder with one car (two skins), a second car, one track with layout "long", and weather 3_clear; a data folder; a
    /// Documents\Assetto Corsa with the user's own race.ini and an old race_out.json.
    fn fake(tag: &str) -> (PathBuf, PathBuf, PathBuf, PathBuf) {
        let d = scratch(tag);
        let ac = d.join("ac");
        for s in ["blue", "red"] { fs::create_dir_all(ac.join("content").join("cars").join("t180_x").join("skins").join(s)).unwrap(); }
        fs::create_dir_all(ac.join("content").join("cars").join("t180_y").join("skins").join("only")).unwrap();
        fs::create_dir_all(ac.join("content").join("tracks").join("some_track").join("long")).unwrap();
        fs::create_dir_all(ac.join("content").join("weather").join("3_clear")).unwrap();
        let data = d.join("data");
        fs::create_dir_all(&data).unwrap();
        let docs = d.join("docs");
        fs::create_dir_all(docs.join("cfg")).unwrap();
        fs::create_dir_all(docs.join("out")).unwrap();
        fs::write(docs.join("cfg").join("race.ini"), USERS_INI).unwrap();
        fs::write(docs.join("out").join("race_out.json"), OLD_OUT).unwrap();
        (d, ac, data, docs)
    }
    const USERS_INI: &str = "[RACE]\r\nMODEL=users_car\r\n\r\n[CAR_0]\r\nMODEL=-\r\nDRIVER_NAME=Test Driver\r\nNATIONALITY=JPN\r\n";
    const OLD_OUT: &str = "{\"track\":\"old\",\"sessions\":[],\"extras\":[{\"name\":\"x\",\"guid\":\"g\",\"max\":1,\"tier\":2}]}";
    fn spec() -> RaceSpec {
        RaceSpec { car: "t180_x".into(), skin: String::new(), track: "some_track".into(), layout: "long".into(), session: "race".into(),
            minutes: 0, laps: 3, ai_count: 2, ai_level: 95, ai_car: "t180_y".into(), hour: 15.5, weather: "3_clear".into() }
    }
    struct Mock { seen: RefCell<Vec<(PathBuf, Vec<String>, PathBuf)>>, fail: bool }
    impl Starter for Mock {
        fn start(&self, exe: &Path, args: &[String], cwd: &Path) -> Result<(), String> {
            self.seen.borrow_mut().push((exe.to_path_buf(), args.to_vec(), cwd.to_path_buf()));
            if self.fail { Err("the mock could not start".into()) } else { Ok(()) }
        }
    }
    fn mock() -> Mock { Mock { seen: RefCell::new(vec![]), fail: false } }
    fn cm_in(d: &Path) -> PathBuf {
        let dir = d.join("CM folder");
        fs::create_dir_all(&dir).unwrap();
        let exe = dir.join(CM_EXE);
        fs::write(&exe, b"MZ").unwrap();
        exe
    }
    fn ini_of(text: &str) -> Vec<(String, Vec<(String, String)>)> {
        let mut out: Vec<(String, Vec<(String, String)>)> = Vec::new();
        for l in text.lines() {
            let t = l.trim();
            if t.starts_with('[') { out.push((t.trim_matches(|c| c == '[' || c == ']').to_string(), vec![])); }
            else if let Some((k, v)) = t.split_once('=') { out.last_mut().unwrap().1.push((k.to_string(), v.to_string())); }
        }
        out
    }
    fn key<'a>(ini: &'a [(String, Vec<(String, String)>)], sec: &str, k: &str) -> Option<&'a str> {
        ini.iter().find(|(s, _)| s == sec)?.1.iter().find(|(kk, _)| kk == k).map(|(_, v)| v.as_str())
    }

    // ---- the race.ini writer ----
    #[test]
    fn the_race_ini_is_a_whole_file_with_the_player_the_ai_the_session_the_sun_and_the_weather() {
        let (d, ac, _, _) = fake("ini");
        let r = resolve(&spec(), &ac).unwrap();
        let text = race_ini(&r, &player_from(Some(USERS_INI)));
        let ini = ini_of(&text);
        assert!(text.contains("\r\n"), "Windows line ends");
        for s in ["HEADER", "RACE", "OPTIONS", "REMOTE", "REPLAY", "BENCHMARK", "RESTART", "GHOST_CAR", "LIGHTING", "GROOVE", "TEMPERATURE", "WEATHER", "WIND", "DYNAMIC_TRACK", "LAP_INVALIDATOR", "CAR_0", "CAR_1", "CAR_2", "SESSION_0"] {
            assert_eq!(ini.iter().filter(|(n, _)| n == s).count(), 1, "one [{s}] in\n{text}");
        }
        assert!(!ini.iter().any(|(n, _)| n == "CAR_3" || n == "SESSION_1"));
        assert_eq!(key(&ini, "RACE", "MODEL"), Some("t180_x"));
        assert_eq!(key(&ini, "RACE", "SKIN"), Some("blue"), "no skin asked: the car's first");
        assert_eq!(key(&ini, "RACE", "TRACK"), Some("some_track"));
        assert_eq!(key(&ini, "RACE", "CONFIG_TRACK"), Some("long"));
        assert_eq!(key(&ini, "RACE", "CARS"), Some("3"));
        assert_eq!(key(&ini, "RACE", "AI_LEVEL"), Some("95"));
        assert_eq!(key(&ini, "RACE", "RACE_LAPS"), Some("3"));
        assert_eq!(key(&ini, "CAR_0", "MODEL"), Some("-"));
        assert_eq!(key(&ini, "CAR_0", "SKIN"), Some("blue"));
        assert_eq!(key(&ini, "CAR_0", "DRIVER_NAME"), Some("Test Driver"), "the player as the user's own race.ini names them");
        assert_eq!(key(&ini, "CAR_0", "NATIONALITY"), Some("JPN"));
        for i in ["CAR_1", "CAR_2"] {
            assert_eq!(key(&ini, i, "MODEL"), Some("t180_y"));
            assert_eq!(key(&ini, i, "SKIN"), Some("only"));
            assert_eq!(key(&ini, i, "AI_LEVEL"), Some("95"));
        }
        assert_eq!(key(&ini, "SESSION_0", "TYPE"), Some("3"));
        assert_eq!(key(&ini, "SESSION_0", "LAPS"), Some("3"));
        assert_eq!(key(&ini, "SESSION_0", "SPAWN_SET"), Some("START"));
        assert_eq!(key(&ini, "SESSION_0", "STARTING_POSITION"), Some("3"), "the player starts behind the AI");
        assert_eq!(key(&ini, "LIGHTING", "SUN_ANGLE"), Some("40.00"), "15:30 is 2.5 h after 13:00, 16 degrees an hour");
        assert_eq!(key(&ini, "WEATHER", "NAME"), Some("3_clear"));
        assert_eq!(key(&ini, "GHOST_CAR", "RECORDING"), Some("0"));
        assert_eq!(key(&ini, "REMOTE", "ACTIVE"), Some("0"));
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn a_practice_is_timed_in_the_pit_and_a_hotlap_has_no_ai() {
        let (d, ac, _, _) = fake("kinds");
        let mut s = spec();
        s.session = "practice".into(); s.minutes = 2; s.laps = 0; s.ai_count = 0; s.skin = "red".into(); s.hour = 8.0;
        let ini = ini_of(&race_ini(&resolve(&s, &ac).unwrap(), &player_from(None)));
        assert_eq!(key(&ini, "SESSION_0", "TYPE"), Some("1"));
        assert_eq!(key(&ini, "SESSION_0", "DURATION_MINUTES"), Some("2"));
        assert_eq!(key(&ini, "SESSION_0", "SPAWN_SET"), Some("PIT"));
        assert_eq!(key(&ini, "RACE", "CARS"), Some("1"));
        assert_eq!(key(&ini, "RACE", "SKIN"), Some("red"));
        assert_eq!(key(&ini, "LIGHTING", "SUN_ANGLE"), Some("-80.00"));
        assert_eq!(key(&ini, "CAR_0", "DRIVER_NAME"), Some("Player"), "no race.ini of the user's: Player");
        s.session = "hotlap".into(); s.ai_count = 1;
        assert_eq!(resolve(&s, &ac).unwrap_err().kind, Kind::BadSpec, "a hotlap with AI");
        s.ai_count = 0;
        assert_eq!(key(&ini_of(&race_ini(&resolve(&s, &ac).unwrap(), &player_from(None))), "SESSION_0", "SPAWN_SET"), Some("HOTLAP_START"));
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn the_players_name_is_read_from_car_0_only_and_a_line_break_or_bracket_never_rides_in() {
        assert_eq!(player_from(Some("[CAR_1]\nDRIVER_NAME=AI\n[CAR_0]\nDRIVER_NAME=  Me \nNATIONALITY=CAN\n")), Player { name: "Me".into(), nationality: "CAN".into() });
        assert_eq!(player_from(Some("[CAR_0]\nDRIVER_NAME=\n")).name, "Player");
        assert_eq!(player_from(Some("[CAR_0]\nDRIVER_NAME=a[b]c=d\n")).name, "abcd");
        assert_eq!(player_from(None), Player { name: "Player".into(), nationality: String::new() });
    }

    #[test]
    fn a_spec_that_is_not_whole_or_not_installed_is_refused_by_kind() {
        let (d, ac, _, _) = fake("spec");
        let bad = |f: &dyn Fn(&mut RaceSpec)| { let mut s = spec(); f(&mut s); resolve(&s, &ac).unwrap_err().kind };
        assert_eq!(bad(&|s| s.car = "../x".into()), Kind::BadSpec);
        assert_eq!(bad(&|s| s.track = "a\r\n[RACE]".into()), Kind::BadSpec);
        assert_eq!(bad(&|s| s.session = "drift".into()), Kind::BadSpec);
        assert_eq!(bad(&|s| s.laps = 0), Kind::BadSpec, "a race of no laps");
        assert_eq!(bad(&|s| { s.session = "practice".into(); s.minutes = 0; }), Kind::BadSpec, "a practice of no minutes");
        assert_eq!(bad(&|s| s.hour = 7.5), Kind::BadSpec);
        assert_eq!(bad(&|s| s.hour = f64::NAN), Kind::BadSpec);
        assert_eq!(bad(&|s| s.ai_level = 101), Kind::BadSpec);
        assert_eq!(bad(&|s| s.ai_count = MAX_AI + 1), Kind::BadSpec);
        assert_eq!(bad(&|s| s.car = "not_there".into()), Kind::NotInstalled);
        assert_eq!(bad(&|s| s.ai_car = "not_there".into()), Kind::NotInstalled);
        assert_eq!(bad(&|s| s.skin = "green".into()), Kind::NotInstalled);
        assert_eq!(bad(&|s| s.track = "not_there".into()), Kind::NotInstalled);
        assert_eq!(bad(&|s| s.layout = "short".into()), Kind::NotInstalled);
        assert_eq!(bad(&|s| s.weather = "9_storm".into()), Kind::NotInstalled);
        let mut s = spec(); s.layout = String::new();
        assert!(resolve(&s, &ac).is_ok(), "a track with no layout named");
        fs::remove_dir_all(&d).unwrap();
    }

    // ---- the link ----
    #[test]
    fn the_link_is_cms_race_config_route_with_the_path_percent_encoded_as_the_probe_sent_it() {
        // the form CM was seen to read on a real machine: the drive's colon and every backslash encoded
        assert_eq!(config_url(Path::new(r"C:\hub-data\launch\race.ini")),
            "acmanager://race/config?configFile=C%3A%5Chub-data%5Claunch%5Crace.ini");
        assert_eq!(config_url(Path::new(r"C:\A b\é~_.-\r.ini")), "acmanager://race/config?configFile=C%3A%5CA%20b%5C%C3%A9~_.-%5Cr.ini");
    }

    // ---- finding CM, and CM not found ----
    #[test]
    fn cm_is_read_from_the_acmanager_registration_and_anything_else_is_none() {
        let out = "\r\nHKEY_CURRENT_USER\\Software\\Classes\\acmanager\\shell\\open\\command\r\n    (Default)    REG_SZ    \"D:\\Games\\CM\\Content Manager.exe\" \"%1\"\r\n\r\n";
        assert_eq!(cm_from_reg_output(out), Some(PathBuf::from(r"D:\Games\CM\Content Manager.exe")));
        assert_eq!(cm_from_reg_output("    (Default)    REG_SZ    D:\\CM.exe %1\r\n"), Some(PathBuf::from(r"D:\CM.exe")));
        assert_eq!(cm_from_reg_output("ERROR: The system was unable to find the specified registry key or value.\r\n"), None);
        assert_eq!(cm_from_reg_output("    (Default)    REG_SZ    \r\n"), None);
    }

    #[test]
    fn cm_is_the_remembered_one_then_the_registered_one_then_one_in_the_places_and_none_otherwise() {
        let d = scratch("findcm");
        let data = d.join("data"); fs::create_dir_all(&data).unwrap();
        let (desk, other) = (d.join("desk"), d.join("other"));
        fs::create_dir_all(&desk).unwrap();
        let none = || None;
        assert_eq!(find_cm(&data, &none, &[desk.clone()]), None, "nothing anywhere");
        let placed = desk.join(CM_EXE); fs::write(&placed, b"MZ").unwrap();
        assert_eq!(find_cm(&data, &none, &[other.clone(), desk.clone()]), Some(placed.clone()));
        let reg = cm_in(&d);
        let r2 = reg.clone();
        assert_eq!(find_cm(&data, &move || Some(r2.clone()), &[desk.clone()]), Some(reg.clone()), "the registered one before a place");
        let gone = d.join("gone").join(CM_EXE);
        assert_eq!(find_cm(&data, &move || Some(gone.clone()), &[]), None, "a registration whose exe is gone is not CM");
        fs::create_dir_all(d.join("picked")).unwrap();
        let picked = d.join("picked").join(CM_EXE); fs::write(&picked, b"MZ").unwrap();
        remember_cm(&data, &picked).unwrap();
        let r3 = reg.clone();
        assert_eq!(find_cm(&data, &move || Some(r3.clone()), &[desk.clone()]), Some(picked.clone()), "remembered wins");
        assert!(remember_cm(&data, &d.join("picked").join("notcm.exe")).is_err());
        fs::remove_file(&picked).unwrap();
        assert_eq!(find_cm(&data, &none, &[desk.clone()]), Some(placed), "a remembered CM that is gone is looked up again");
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn with_no_cm_found_go_is_the_cm_not_found_state_and_nothing_is_written_or_started() {
        let (d, ac, data, docs) = fake("nocm");
        let m = mock();
        let env = Env { data: &data, ac: Some(&ac), docs: Some(&docs), cm: None, ac_running: false };
        let f = launch_with(&spec(), &env, &m).unwrap_err();
        assert_eq!(f.kind, Kind::CmNotFound);
        assert!(f.message.contains(CM_EXE), "{}", f.message);
        assert!(m.seen.borrow().is_empty());
        assert!(!data.join(LAUNCH_DIR).exists());
        let j = serde_json::to_value(Launched::of(Err(f))).unwrap();
        assert_eq!(j["ok"], false);
        assert_eq!(j["kind"], "cm_not_found", "the page reads the kind as a word");
        assert_eq!(serde_json::to_value(Launched::of(Ok(()))).unwrap(), serde_json::json!({ "ok": true }));
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn no_ac_no_documents_ac_already_running_and_a_failed_start_are_each_their_own_kind() {
        let (d, ac, data, docs) = fake("kinds2");
        let cm = cm_in(&d);
        let m = mock();
        let go = |ac: Option<&Path>, docs: Option<&Path>, running: bool, s: &dyn Starter| launch_with(&spec(), &Env { data: &data, ac, docs, cm: Some(&cm), ac_running: running }, s).map(|_| ()).unwrap_err().kind;
        assert_eq!(go(None, Some(&docs), false, &m), Kind::AcNotFound);
        assert_eq!(go(Some(&ac), None, false, &m), Kind::NoDocuments);
        assert_eq!(go(Some(&ac), Some(&docs), true, &m), Kind::AcRunning);
        assert!(m.seen.borrow().is_empty(), "nothing started for any of them");
        assert_eq!(go(Some(&ac), Some(&docs), false, &Mock { seen: RefCell::new(vec![]), fail: true }), Kind::StartFailed);
        fs::remove_dir_all(&d).unwrap();
    }

    // ---- GO ----
    #[test]
    fn go_writes_the_hubs_own_race_ini_in_the_data_folder_and_starts_cm_with_its_link_leaving_the_users_cfg_alone() {
        let (d, ac, data, docs) = fake("go");
        let cm = cm_in(&d);
        let m = mock();
        let p = launch_with(&spec(), &Env { data: &data, ac: Some(&ac), docs: Some(&docs), cm: Some(&cm), ac_running: false }, &m).unwrap();
        let ini = data.join(LAUNCH_DIR).join(RACE_FILE);
        assert!(ini_of(&fs::read_to_string(&ini).unwrap()).iter().any(|(s, _)| s == "SESSION_0"));
        let seen = m.seen.borrow();
        assert_eq!(seen.len(), 1);
        assert_eq!(seen[0].0, cm);
        assert_eq!(seen[0].1, vec![config_url(&ini)], "one argument: the link");
        assert_eq!(seen[0].2, cm.parent().unwrap());
        assert_eq!(fs::read_to_string(docs.join("cfg").join("race.ini")).unwrap(), USERS_INI, "the user's race.ini is not written by the hub");
        assert_eq!(p.out, docs.join("out").join("race_out.json"));
        assert!(p.before.is_some(), "the old result was stamped before the call");
        fs::remove_dir_all(&d).unwrap();
    }

    // ---- the stale-result guard ----
    fn set_mtime(p: &Path, t: SystemTime) { fs::File::options().write(true).open(p).unwrap().set_modified(t).unwrap(); }

    #[test]
    fn launch_result_is_none_before_any_launch_and_never_reads_the_old_race_out_as_this_races_result() {
        let (d, _, _, docs) = fake("stale");
        let out = docs.join("out").join("race_out.json");
        assert_eq!(result_of(None).state, "none");
        let p = pending_now(&out);
        assert_eq!(result_of(Some(&p)).state, "waiting", "the old file is there: not this race's");
        fs::remove_file(&out).unwrap();
        assert_eq!(result_of(Some(&p)).state, "waiting", "CM deleted it at the start");
        fs::write(&out, "{\"track\":\"new\",\"sess").unwrap();
        set_mtime(&out, p.started + Duration::from_secs(60));
        assert_eq!(result_of(Some(&p)).state, "waiting", "half written");
        fs::write(&out, "{\"track\":\"new\",\"sessions\":[],\"extras\":[{\"name\":\"bestlap\",\"time\":0}]}").unwrap();
        set_mtime(&out, p.started - Duration::from_secs(1));
        assert_eq!(result_of(Some(&p)).state, "waiting", "older than the call");
        set_mtime(&out, p.started + Duration::from_secs(60));
        let r = result_of(Some(&p));
        assert_eq!(r.state, "done");
        assert_eq!(r.result.unwrap()["track"], "new");
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn the_old_file_left_as_it_was_is_still_waiting_even_with_a_clock_that_says_otherwise() {
        let (d, _, _, docs) = fake("same");
        let out = docs.join("out").join("race_out.json");
        let t = SystemTime::now() + Duration::from_secs(3600);   // a file stamped ahead of the clock
        set_mtime(&out, t);
        let p = pending_now(&out);
        assert_eq!(p.before, Some((t, OLD_OUT.len() as u64)));
        assert_eq!(result_of(Some(&p)).state, "waiting", "the same time and size as before the call: the old file");
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn the_result_is_passed_through_whole_whatever_shape_its_extras_take() {
        let (d, _, _, docs) = fake("extras");
        let out = docs.join("out").join("race_out.json");
        let p = pending_now(&out);
        for body in [r#"{"track":"t","extras":[{"name":"bestlap","time":0}]}"#, r#"{"track":"t","extras":[{"name":"a","guid":"g","max":3,"tier":1},{"name":"b","guid":"h","max":2,"tier":0}]}"#] {
            fs::write(&out, body).unwrap();
            set_mtime(&out, p.started + Duration::from_secs(5));
            let r = result_of(Some(&p));
            assert_eq!(r.state, "done");
            assert_eq!(r.result.unwrap(), serde_json::from_str::<serde_json::Value>(body).unwrap());
        }
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn a_running_acs_exe_is_read_from_tasklist_and_its_info_line_is_not_one() {
        assert!(acs_in_tasklist("\"acs.exe\",\"30864\",\"Console\",\"1\",\"812,004 K\"\r\n"));
        assert!(!acs_in_tasklist("INFO: No tasks are running which match the specified criteria.\r\n"));
        assert!(!acs_in_tasklist("\"acs_x64.exe\",\"1\",\"Console\",\"1\",\"1 K\"\r\n"));
    }
}
