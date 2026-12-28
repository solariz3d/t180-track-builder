// launch.rs: GO, the hub's race handed to Content Manager. Two commands the hub's page codes against:
//   launch_race(spec) -> { ok: true } | { ok: false, kind, message }
//   launch_result()   -> { state: "none" | "waiting" | "done", result }
// plus set_cm_path(path), the way out of the cm_not_found state (the user points at Content Manager.exe once; it is remembered).
//
// THE ROUTE (proved on a real machine before this was written): the hub writes a WHOLE race.ini of its own in the app's data folder
// (<app data>\launch\race.ini, never the user's Documents cfg) and starts
//   "Content Manager.exe" "acmanager://race/config?configFile=<the path, percent-encoded>"
// CM reads that file and starts AC with no dialog. What CM does that the hub must expect, and does not undo:
//   - CM re-writes our race.ini over Documents\Assetto Corsa\cfg\race.ini through its own ini writer (the same keys and values) and
//     leaves it there. That is what CM does for every race it starts, so nothing here restores it.
//   - CM DELETES Documents\Assetto Corsa\out\race_out.json at the start of each race, and AC writes a new one when it exits.
//   - CM may leave its own finished-race window open after a race, or close itself (both were seen). Nothing here closes it.
//   - CM writes cfg\assists.ini at every start, from its own Quick drive assists, so the hub's locked T-180 set rides the link as
//     assistsFile= (SEND_ASSISTS, assists_json), which CM imports into its Quick drive assists (see SEND_ASSISTS for what that leaves).
// THE DRIVE ITEMS follow CM's Quick drive: ranges and the strength spread from CM's source, defaults from the user's CM (RaceSpec).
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
    /// practice: the session's length, 0 for an untimed practice (CM's); qualify: 1 or more
    #[serde(default)] pub minutes: u32,
    /// race: the laps, 1 or more
    #[serde(default)] pub laps: u32,
    #[serde(default)] pub ai_count: u32,
    #[serde(default = "default_ai_level")] pub ai_level: u32,
    /// the AI's car; empty: the player's car
    #[serde(default)] pub ai_car: String,
    /// each opponent its own car, skin and strength, the first in the grid first; with any here ai_count, ai_car and the two levels say nothing
    #[serde(default)] pub opponents: Vec<Opponent>,
    /// 0 to under 24, the hour of the day (AC's own sun reaches from 08:00 to 18:00; the rest is Custom Shaders Patch's)
    #[serde(default = "default_hour")] pub hour: f64,
    #[serde(default = "default_weather")] pub weather: String,
    /// the opponents' strength is a range: ai_level the strongest, ai_level_min the weakest, each 70 to 100
    #[serde(default = "default_ai_level_min")] pub ai_level_min: u32,
    /// the player's ballast, 0 to 200 kg, and restrictor, 0 to 100 %
    #[serde(default)] pub ballast: u32,
    #[serde(default)] pub restrictor: u32,
    #[serde(default = "yes")] pub penalties: bool,
    /// hotlap only: the ghost car, "do not record ghost", and the ghost's advantage, 0 to 5 s
    #[serde(default = "yes")] pub ghost: bool,
    #[serde(default)] pub ghost_no_record: bool,
    #[serde(default = "default_ghost_advantage")] pub ghost_advantage: f64,
    /// dusty, old, slow, green, fast or optimum
    #[serde(default = "default_track_state")] pub track_state: String,
    /// the air temperature, 0 to 36 °C
    #[serde(default = "default_air_temp")] pub air_temp: f64,
    /// the road: road_temp (0 to 60 °C) when road_temp_custom, else computed from the hour, the air and the weather
    #[serde(default = "yes")] pub road_temp_custom: bool,
    #[serde(default = "default_road_temp")] pub road_temp: f64,
    /// wind, km/h from wind_min to wind_max (0 to 35), from wind_direction (0 to 359 degrees)
    #[serde(default)] pub wind_min: f64,
    #[serde(default)] pub wind_max: f64,
    #[serde(default)] pub wind_direction: u32,
    /// the player-set assists: fuel rate (0 to 50 ×) and tyre wear (0 to 5 ×)
    #[serde(default = "one")] pub fuel_rate: f64,
    #[serde(default = "one")] pub tyre_wear: f64,
}
/// One opponent as the page asks for it; `skin` empty takes one of the car's in turn.
#[derive(Debug, Clone, PartialEq, serde::Deserialize)]
pub struct Opponent { pub car: String, #[serde(default)] pub skin: String, #[serde(default = "default_ai_level")] pub level: u32 }
fn default_ai_level() -> u32 { 95 }
fn default_ai_level_min() -> u32 { 85 }
fn default_hour() -> f64 { 11.5 }
fn default_weather() -> String { "3_clear".into() }
fn yes() -> bool { true }
fn one() -> f64 { 1.0 }
fn default_ghost_advantage() -> f64 { 0.5 }
/// OPEN, kept as this one value until it is ruled: CM's built-in Green, or the 200 / 200 / 132 / 200 a user's CM may send
/// today. Whether AC applies a SESSION_START over 100 or caps it is unmeasured; one read of AC's surface grip in a live session settles it.
fn default_track_state() -> String { "green".into() }
fn default_air_temp() -> f64 { 0.0 }
fn default_road_temp() -> f64 { 36.0 }

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Kind { NoDriver, NoLine, BadSpec, CmNotFound, AcNotFound, NotInstalled, AcRunning, NoDocuments, WriteFailed, StartFailed }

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
    /// the opponents, each with its own car, skin and level (ai[i] is CAR_{i+1}), and [RACE] AI_LEVEL
    pub ai: Vec<Opponent>, pub race_ai_level: u32,
    pub sun_angle: f64, pub weather: String,
    pub ballast: u32, pub restrictor: u32, pub penalties: bool,
    /// [GHOST_CAR]: playing, recording, the advantage in seconds (all off outside a hotlap)
    pub ghost: (bool, bool, f64),
    /// [DYNAMIC_TRACK] SESSION_START, RANDOMNESS, LAP_GAIN, SESSION_TRANSFER
    pub dynamic_track: [u32; 4],
    /// [TEMPERATURE] AMBIENT and ROAD, whole degrees
    pub air: i64, pub road: i64,
    /// [WIND] SPEED_KMH_MIN, SPEED_KMH_MAX (rounded to 0.1, as CM), DIRECTION_DEG
    pub wind: (f64, f64, u32),
    /// the two player-set assists; the rest of the set is locked (assists_json)
    pub fuel_rate: f64, pub tyre_wear: f64,
}

/// CM's built-in track states (AcTools/Processes/Game.Properties.cs, DefaultTrackPropertiesPresets): SESSION_START, RANDOMNESS,
/// LAP_GAIN, SESSION_TRANSFER. CM's Quick drive writes the four values and no PRESET key (TrackStateViewModelBase.ToProperties).
pub const TRACK_STATES: [(&str, [u32; 4]); 6] = [
    ("dusty", [86, 1, 30, 50]), ("old", [89, 3, 50, 80]), ("slow", [96, 1, 300, 80]),
    ("green", [95, 2, 132, 90]), ("fast", [98, 2, 700, 80]), ("optimum", [100, 0, 1, 100]),
];
/// CM's ranges (CommonAcConsts). The temperature tops are CM's own, not the doubles its "expand bounds" allows (QuickDrive.Conditions.cs);
/// CM adds no clamp of its own on the race/config path, so these are the only bound on what reaches AC.
pub const AIR_MAX: f64 = 36.0;
pub const ROAD_MAX: f64 = 60.0;
pub const WIND_MAX: f64 = 35.0;
pub const AI_LEVEL_MIN: u32 = 70;

/// CM's road temperature for an hour (in seconds), an air temperature and the weather's coefficient (0 counts as 1):
/// Game.ConditionProperties.GetRoadTemperature. From 18:00 to 08:00 it goes evenly from the evening's to the morning's.
pub fn road_temperature(seconds: f64, air: f64, coeff: f64) -> f64 {
    const DAY: f64 = 86400.0;
    let (dawn, dusk) = (8.0 * 3600.0, 18.0 * 3600.0);
    if seconds < dawn || seconds > dusk {
        let (morning, evening) = (road_temperature(dawn, air, coeff), road_temperature(dusk, air, coeff));
        let s = if seconds > dusk { seconds - DAY } else { seconds };
        return morning + (evening - morning) * (s - dawn) / (dusk - DAY - dawn);
    }
    let time = (seconds / 60.0 / 60.0 - 7.0) * 0.04167;
    let c = if coeff == 0.0 { 1.0 } else { coeff };
    air * (1.0 + 5.33332 * c * (1.0 - time) * ((-6.0 * time).exp() * (6.0 * time).sin() + 0.25) * (0.9 * time).sin())
}

/// A weather's [LAUNCHER] TEMPERATURE_COEFF from its weather.ini, 0 when absent (CM's WeatherObject reads the same key).
fn weather_coeff(ac: &Path, weather: &str) -> f64 {
    let text = fs::read_to_string(ac.join("content").join("weather").join(weather).join("weather.ini")).unwrap_or_default();
    let mut on = false;
    for line in text.lines() {
        let t = line.trim();
        if t.starts_with('[') { on = t.eq_ignore_ascii_case("[LAUNCHER]"); continue; }
        if on { if let Some((k, v)) = t.split_once('=') { if k.trim().eq_ignore_ascii_case("TEMPERATURE_COEFF") { return v.trim().parse().unwrap_or(0.0); } } }
    }
    0.0
}

/// The opponents' levels as CM spreads a range (RaceGridViewModel.GenerateGameEntries_AiLevels): the strongest first, down to the
/// weakest, each rounded as C#'s Math.Round (half to even). A weakest above the strongest comes down to it; a single level is
/// "fixed": then CM puts it on [RACE] AI_LEVEL and 100 on every car (QuickDrive_Race.xaml.cs GetModeProperties). CM's light
/// shuffle of the order is left out, so the grid is the same each time.
pub fn ai_levels(n: usize, weakest: u32, strongest: u32) -> (u32, Vec<u32>) {
    let lo = weakest.min(strongest);
    if lo == strongest { return (strongest, vec![100; n]); }
    let span = (strongest - lo) as f64;
    (100, (0..n).map(|i| {
        let f = if n < 2 { 1.0 } else { 1.0 - i as f64 / (n as f64 - 1.0) };
        lo + (f * span).round_ties_even() as u32
    }).collect())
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
        // a practice of 0 minutes is CM's untimed practice (CM's Practice has no length and writes 0)
        Session::Qualify if spec.minutes == 0 => return bad("a qualifying needs its minutes, 1 or more".into()),
        Session::Race if spec.laps == 0 => return bad("a race needs its laps, 1 or more".into()),
        Session::Hotlap if spec.ai_count > 0 || !spec.opponents.is_empty() => return bad("a hotlap has no AI".into()),
        _ => {}
    }
    let count = if spec.opponents.is_empty() { spec.ai_count as usize } else { spec.opponents.len() };
    if count > MAX_AI as usize { return bad(format!("{count} opponents are more than {MAX_AI}")); }
    for (i, o) in spec.opponents.iter().enumerate() {
        if !valid_id(&o.car) { return bad(format!("{:?}, the car of opponent {}, is not a car folder name", o.car, i + 1)); }
        if !o.skin.is_empty() && !valid_id(&o.skin) { return bad(format!("{:?}, the skin of opponent {}, is not a skin folder name", o.skin, i + 1)); }
        if !(AI_LEVEL_MIN..=100).contains(&o.level) { return bad(format!("the strength {} of opponent {} is not from {AI_LEVEL_MIN} to 100", o.level, i + 1)); }
    }
    for (what, v) in [("AI level", spec.ai_level), ("weakest AI level", spec.ai_level_min)] {
        if !(AI_LEVEL_MIN..=100).contains(&v) { return bad(format!("{what} {v} is not from {AI_LEVEL_MIN} to 100")); }
    }
    if spec.ballast > 200 { return bad(format!("ballast {} kg is over 200", spec.ballast)); }
    if spec.restrictor > 100 { return bad(format!("restrictor {} % is over 100", spec.restrictor)); }
    let within = |v: f64, lo: f64, hi: f64| v >= lo && v <= hi;   // false for NaN
    let checks = [("ghost advantage", spec.ghost_advantage, 5.0, true), ("air temperature", spec.air_temp, AIR_MAX, true),
        ("road temperature", spec.road_temp, ROAD_MAX, spec.road_temp_custom), ("wind from", spec.wind_min, WIND_MAX, true),
        ("wind to", spec.wind_max, WIND_MAX, true), ("fuel rate", spec.fuel_rate, 50.0, true), ("tyre wear", spec.tyre_wear, 5.0, true)];
    for (what, v, hi, on) in checks {
        if on && !within(v, 0.0, hi) { return bad(format!("{what} {v} is not from 0 to {hi}")); }
    }
    if spec.wind_min > spec.wind_max { return bad(format!("wind from {} is above wind to {}", spec.wind_min, spec.wind_max)); }
    if spec.wind_direction > 359 { return bad(format!("wind direction {} is not from 0 to 359", spec.wind_direction)); }
    let Some(dynamic_track) = TRACK_STATES.iter().find(|(n, _)| *n == spec.track_state).map(|(_, v)| *v) else {
        return bad(format!("{:?} is not a track state: dusty, old, slow, green, fast or optimum", spec.track_state));
    };
    if !(spec.hour >= 0.0 && spec.hour < 24.0) { return bad(format!("{} is not an hour of the day", spec.hour)); }
    // the patch is the dwrite.dll beside acs.exe
    if !(8.0..=18.0).contains(&spec.hour) && !ac.join("dwrite.dll").is_file() {
        return bad("driving before 08:00 or after 18:00 needs Custom Shaders Patch, which is not installed".into());
    }
    let missing = |m: String| Err(fail(Kind::NotInstalled, m));
    let content = ac.join("content");
    let skins = skins_of(ac, &spec.car);
    if !content.join("cars").join(&spec.car).is_dir() { return missing(format!("the car {} is not installed", spec.car)); }
    let skin = if spec.skin.is_empty() {
        match skins.first() { Some(s) => s.clone(), None => return missing(format!("the car {} has no skins", spec.car)) }
    } else if skins.contains(&spec.skin) { spec.skin.clone() } else { return missing(format!("the car {} has no skin {}", spec.car, spec.skin)); };
    let (race_ai_level, ai) = if spec.opponents.is_empty() {
        let car = if spec.ai_car.is_empty() { &spec.car } else { &spec.ai_car };
        let (all, each) = ai_levels(count, spec.ai_level_min, spec.ai_level);
        (all, each.into_iter().map(|level| Opponent { car: car.clone(), skin: String::new(), level }).collect())
    } else { (100, spec.opponents.clone()) };
    // each opponent's car and skin as they are on the disk now; with no skin named, the car's own in turn
    let mut turns: std::collections::HashMap<String, usize> = std::collections::HashMap::new();
    let mut grid: Vec<Opponent> = Vec::with_capacity(count);
    for (i, o) in ai.into_iter().enumerate() {
        let skins = skins_of(ac, &o.car);
        if skins.is_empty() || !content.join("cars").join(&o.car).is_dir() { return missing(format!("the car {} of opponent {} is not installed", o.car, i + 1)); }
        if !super::driver::stands(ac, &o.car) { return Err(fail(Kind::NoDriver, super::driver::NONE)); }   // whatever the page said
        let skin = if o.skin.is_empty() { let t = turns.entry(o.car.clone()).or_insert(0); *t += 1; skins[(*t - 1) % skins.len()].clone() }
            else if skins.contains(&o.skin) { o.skin } else { return missing(format!("the car {} of opponent {} has no skin {}", o.car, i + 1, o.skin)); };
        grid.push(Opponent { car: o.car, skin, level: o.level });
    }
    let track = content.join("tracks").join(&spec.track);
    if !track.is_dir() { return missing(format!("the track {} is not installed", spec.track)); }
    if !spec.layout.is_empty() && !track.join(&spec.layout).is_dir() { return missing(format!("the track {} has no layout {}", spec.track, spec.layout)); }
    if !content.join("weather").join(&spec.weather).is_dir() { return missing(format!("the weather {} is not installed", spec.weather)); }
    if let Some(pits) = super::raceline::pits(ac, &spec.track, &spec.layout) {
        if count as u32 + 1 > pits { return bad(format!("this track has room for {pits} cars, and {count} opponents and you are {}", count + 1)); }
    }
    let road = if spec.road_temp_custom { spec.road_temp } else { road_temperature(spec.hour * 3600.0, spec.air_temp, weather_coeff(ac, &spec.weather)) };
    let tenth = |v: f64| (v * 10.0).round() / 10.0;
    let hot = session == Session::Hotlap;
    Ok(Resolved {
        car: spec.car.clone(), skin, track: spec.track.clone(), layout: spec.layout.clone(), session,
        minutes: spec.minutes, laps: spec.laps, ai: grid, race_ai_level,
        sun_angle: (spec.hour - 13.0) * 16.0, weather: spec.weather.clone(),
        ballast: spec.ballast, restrictor: spec.restrictor, penalties: spec.penalties,
        ghost: if hot { (spec.ghost, spec.ghost && !spec.ghost_no_record, spec.ghost_advantage) } else { (false, false, 0.0) },
        dynamic_track, air: spec.air_temp.round() as i64, road: road.round() as i64,
        wind: (tenth(spec.wind_min), tenth(spec.wind_max), spec.wind_direction), fuel_rate: spec.fuel_rate, tyre_wear: spec.tyre_wear,
    })
}

fn bit(b: bool) -> String { (if b { "1" } else { "0" }).into() }
/// A number as CM writes one ("0.###"): at most three decimals, no trailing zeros.
fn num(v: f64) -> String {
    let s = format!("{v:.3}");
    let s = s.trim_end_matches('0').trim_end_matches('.');
    if s.is_empty() || s == "-0" { "0".into() } else { s.into() }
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
    let n = r.ai.len();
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
        ("CONFIG_TRACK", r.layout.clone()), ("AI_LEVEL", r.race_ai_level.to_string()), ("CARS", (1 + n).to_string()), ("DRIFT_MODE", "0".into()),
        ("RACE_LAPS", laps.to_string()), ("FIXED_SETUP", "0".into()), ("PENALTIES", bit(r.penalties)), ("JUMP_START_PENALTY", "0".into())]);
    sec("OPTIONS", &[("USE_MPH", "0".into())]);
    for off in ["REMOTE", "REPLAY", "BENCHMARK", "RESTART"] { sec(off, &[("ACTIVE", "0".into())]); }
    let (playing, recording, ahead) = r.ghost;
    sec("GHOST_CAR", &[("RECORDING", bit(recording)), ("PLAYING", bit(playing)), ("SECONDS_ADVANTAGE", num(ahead)),
        ("LOAD", bit(playing || recording)), ("FILE", String::new()), ("ENABLED", "0".into())]);
    sec("LIGHTING", &[("SUN_ANGLE", format!("{:.2}", r.sun_angle)), ("TIME_MULT", "1".into()), ("CLOUD_SPEED", "0.200".into())]);
    sec("GROOVE", &[("VIRTUAL_LAPS", "10".into()), ("MAX_LAPS", "1".into()), ("STARTING_LAPS", "1".into())]);
    sec("TEMPERATURE", &[("AMBIENT", r.air.to_string()), ("ROAD", r.road.to_string())]);
    sec("WEATHER", &[("NAME", r.weather.clone())]);
    sec("WIND", &[("SPEED_KMH_MIN", num(r.wind.0)), ("SPEED_KMH_MAX", num(r.wind.1)), ("DIRECTION_DEG", r.wind.2.to_string())]);
    let [start, random, gain, transfer] = r.dynamic_track;
    sec("DYNAMIC_TRACK", &[("SESSION_START", start.to_string()), ("RANDOMNESS", random.to_string()), ("LAP_GAIN", gain.to_string()), ("SESSION_TRANSFER", transfer.to_string())]);
    sec("LAP_INVALIDATOR", &[("ALLOWED_TYRES_OUT", "-1".into())]);
    sec("CAR_0", &[("SETUP", String::new()), ("SKIN", r.skin.clone()), ("MODEL", "-".into()), ("MODEL_CONFIG", String::new()),
        ("BALLAST", r.ballast.to_string()), ("RESTRICTOR", r.restrictor.to_string()), ("DRIVER_NAME", p.name.clone()), ("NATIONALITY", p.nationality.clone())]);
    for (i, o) in r.ai.iter().enumerate() {
        sec(&format!("CAR_{}", i + 1), &[("MODEL", o.car.clone()), ("SKIN", o.skin.clone()), ("SETUP", String::new()), ("MODEL_CONFIG", String::new()),
            ("DRIVER_NAME", format!("AI {}", i + 1)), ("NATIONALITY", String::new()), ("BALLAST", "0".into()), ("RESTRICTOR", "0".into()),
            ("AI_LEVEL", o.level.to_string()), ("AI_AGGRESSION", "0".into())]);
    }
    let mut s0 = vec![("NAME", name.to_string()), ("TYPE", ty.to_string()), ("DURATION_MINUTES", minutes.to_string()), ("SPAWN_SET", spawn.to_string())];
    if r.session == Session::Race { s0.push(("LAPS", laps.to_string())); s0.push(("STARTING_POSITION", (n + 1).to_string())); }
    sec("SESSION_0", &s0);
    s
}

/// THE ONE SWITCH for the locked assist set. Under race/config CM writes cfg\assists.ini from its OWN Quick drive assists unless the
/// link carries assistsFile=, which CM imports into its Quick drive assists and so changes what the user's CM shows
/// (ArgumentsHandler.Race.cs ProcessRaceConfig). The user allowed that cost, so every hub race sends the set. What a
/// hub race leaves changed in CM afterwards: its Quick drive assists hold this set (AssistsViewModel, saved under qdassists), the
/// chosen assists preset's name is cleared (UserPresetsControl.LoadSerializedPreset removes __userpresets_p_qdassists), and
/// cfg\assists.ini keeps the set until CM next writes it. Set false to stop sending it; nothing else changes.
pub const SEND_ASSISTS: bool = true;
pub const ASSISTS_FILE: &str = "assists.cmpreset";

/// The T-180 assist set as CM's assists preset: all 14 keys in CM's order (AssistsViewModelBase.SaveableData; a key left out would
/// load as C#'s default, e.g. Damage 0). Locked: ABS and TC off (the cars have neither), stability 0, ideal line off, auto shifter off,
/// auto brake off, slipstream 1, damage 100, visual damage on, tyre blankets off; auto clutch and auto-blip on (the cars force both).
/// The player's: fuel rate and tyre wear.
pub fn assists_json(r: &Resolved) -> String {
    format!("{{\"IdealLine\":false,\"AutoBlip\":true,\"StabilityControl\":0.0,\"AutoBrake\":false,\"AutoShifter\":false,\"SlipSteam\":1.0,\
\"AutoClutch\":true,\"Abs\":0,\"TractionControl\":0,\"VisualDamage\":true,\"Damage\":100.0,\"TyreWear\":{:?},\"FuelConsumption\":{:?},\
\"TyreBlankets\":false}}", r.tyre_wear, r.fuel_rate)
}

/// The link with the assist set riding as a file, the path encoded as configFile's.
pub fn assists_url(url: &str, file: &Path) -> String { format!("{url}&assistsFile={}", enc(&file.to_string_lossy())) }

/// The link CM is started with: acmanager://race/config?configFile=<path>, the path percent-encoded (every byte but A-Z a-z 0-9 - _ . ~).
pub fn config_url(ini: &Path) -> String { format!("acmanager://race/config?configFile={}", enc(&ini.to_string_lossy())) }

/// Percent-encode every byte but A-Z a-z 0-9 - _ . ~
fn enc(v: &str) -> String {
    let mut s = String::new();
    for b in v.as_bytes() {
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
pub struct Env<'a> { pub data: &'a Path, pub ac: Option<&'a Path>, pub docs: Option<&'a Path>, pub cm: Option<&'a Path>, pub ac_running: bool, pub send_assists: bool }

/// GO: check, write <data>\launch\race.ini, take the moment, start CM with the link. The Pending to watch, or why not.
pub fn launch_with(spec: &RaceSpec, env: &Env, starter: &dyn Starter) -> Result<Pending, Fail> {
    let cm = env.cm.ok_or_else(|| fail(Kind::CmNotFound, format!("Content Manager was not found: point the hub at {CM_EXE}")))?;
    let ac = env.ac.ok_or_else(|| fail(Kind::AcNotFound, "the Assetto Corsa folder was not found"))?;
    let r = resolve(spec, ac)?;
    if !r.ai.is_empty() { if let Some(why) = super::raceline::look(ac, &r.track, &r.layout).why { return Err(fail(Kind::NoLine, why)); } }   // whatever the page said: without a line there is nothing to follow
    let docs = env.docs.ok_or_else(|| fail(Kind::NoDocuments, "no Documents folder, where Assetto Corsa keeps its results"))?;
    if env.ac_running { return Err(fail(Kind::AcRunning, "Assetto Corsa is already running")); }
    let player = player_from(fs::read_to_string(docs.join("cfg").join("race.ini")).ok().as_deref());
    let dir = env.data.join(LAUNCH_DIR);
    fs::create_dir_all(&dir).map_err(|e| fail(Kind::WriteFailed, format!("could not create {}: {e}", dir.display())))?;
    let ini = dir.join(RACE_FILE);
    super::write_atomic(&ini, &race_ini(&r, &player)).map_err(|e| fail(Kind::WriteFailed, e))?;
    let url = if env.send_assists {
        let file = dir.join(ASSISTS_FILE);
        super::write_atomic(&file, &assists_json(&r)).map_err(|e| fail(Kind::WriteFailed, e))?;
        assists_url(&config_url(&ini), &file)
    } else { config_url(&ini) };
    let pending = pending_now(&docs.join("out").join("race_out.json"));   // BEFORE the call: CM deletes the old file at once
    let cwd = cm.parent().unwrap_or(Path::new("."));
    starter.start(cm, &[url], cwd).map_err(|e| fail(Kind::StartFailed, e))?;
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

/// pub(crate) since L320: replays.rs refuses to play a replay while AC runs, as launch_race refuses a race.
pub(crate) fn acs_running() -> bool {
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

/// Content Manager as a launch finds it: find_cm over the AC folder, the Desktop and Downloads. home_scan asks the same, so the hub draws
/// cm_not_found before DRIVE is pressed (L320).
pub fn cm_for(app: &tauri::AppHandle, data: &Path, ac: Option<&Path>) -> Option<PathBuf> {
    use tauri::Manager;
    let mut places: Vec<PathBuf> = Vec::new();
    if let Some(a) = ac { places.push(a.to_path_buf()); }
    if let Ok(d) = app.path().desktop_dir() { places.push(d); }
    if let Ok(d) = app.path().download_dir() { places.push(d); }
    find_cm(data, &cm_from_registry, &places)
}

/// GO. Async: it reads the registry and the process list, which must not hold the window's thread.
#[tauri::command(async)]
pub fn launch_race(app: tauri::AppHandle, spec: RaceSpec) -> Launched {
    use tauri::Manager;
    let run = || -> Result<(), Fail> {
        let data = super::data_dir(&app).map_err(|e| fail(Kind::WriteFailed, e))?;
        let ac = super::ac::root_or_find(&data, &super::ac::steam_path).map_err(|e| fail(Kind::AcNotFound, e))?;
        let docs = app.path().document_dir().ok().map(|d| d.join("Assetto Corsa"));
        let cm = cm_for(&app, &data, ac.as_deref());
        let env = Env { data: &data, ac: ac.as_deref(), docs: docs.as_deref(), cm: cm.as_deref(), ac_running: acs_running(), send_assists: SEND_ASSISTS };
        let p = launch_with(&spec, &env, &RealStarter)?;
        *PENDING.lock().unwrap_or_else(|e| e.into_inner()) = Some(p);
        super::cm_wait::start(&data.join(LAUNCH_DIR));   // L355: CM's small "Waiting…" window is not seen while the hub's loading screen shows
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
        for (car, skin) in [("gt_x", "blue"), ("gt_x", "red"), ("gt_y", "only")] { fs::create_dir_all(ac.join("content").join("cars").join(car).join("skins").join(skin)).unwrap(); }   // outside the family: opponents
        fs::create_dir_all(ac.join("content").join("tracks").join("some_track").join("long")).unwrap();
        let ai = ac.join("content").join("tracks").join("some_track").join("long").join("ai"); fs::create_dir_all(&ai).unwrap();
        fs::write(ai.join("fast_lane.ai"), crate::raceline::tests::line(&crate::raceline::tests::ring(), 5.0, 1.0)).unwrap();   // (a race with opponents needs a driving line now)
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
        spec_with(serde_json::json!({}))
    }
    /// The test race with `extra` laid over it, through serde as the page sends it.
    fn spec_with(extra: serde_json::Value) -> RaceSpec {
        let mut j = serde_json::json!({ "car": "t180_x", "track": "some_track", "layout": "long", "session": "race",
            "laps": 3, "aiCount": 2, "aiLevel": 95, "aiCar": "gt_y", "hour": 15.5, "weather": "3_clear" });
        for (k, v) in extra.as_object().unwrap() { j[k] = v.clone(); }
        serde_json::from_value(j).unwrap()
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
        // amended: strength is a range now, CM's way: with a range [RACE] AI_LEVEL is 100 and each car carries its own level
        assert_eq!(key(&ini, "RACE", "AI_LEVEL"), Some("100"));
        assert_eq!(key(&ini, "RACE", "RACE_LAPS"), Some("3"));
        assert_eq!(key(&ini, "CAR_0", "MODEL"), Some("-"));
        assert_eq!(key(&ini, "CAR_0", "SKIN"), Some("blue"));
        assert_eq!(key(&ini, "CAR_0", "DRIVER_NAME"), Some("Test Driver"), "the player as the user's own race.ini names them");
        assert_eq!(key(&ini, "CAR_0", "NATIONALITY"), Some("JPN"));
        for i in ["CAR_1", "CAR_2"] {
            assert_eq!(key(&ini, i, "MODEL"), Some("gt_y"));
            assert_eq!(key(&ini, i, "SKIN"), Some("only"));
        }
        // amended, the same rule: the default range 85-95 over two cars is 95 then 85
        assert_eq!(key(&ini, "CAR_1", "AI_LEVEL"), Some("95"));
        assert_eq!(key(&ini, "CAR_2", "AI_LEVEL"), Some("85"));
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
        // amended: a practice of no minutes is CM's untimed practice now (see a_practice_with_no_length_is_untimed); a qualifying still needs them
        assert_eq!(bad(&|s| { s.session = "qualify".into(); s.minutes = 0; }), Kind::BadSpec, "a qualifying of no minutes");
        assert_eq!(bad(&|s| s.hour = 7.5), Kind::BadSpec, "before 08:00 with no patch installed");
        assert_eq!(bad(&|s| s.hour = 24.0), Kind::BadSpec);
        assert_eq!(bad(&|s| s.hour = -0.5), Kind::BadSpec);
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
        let env = Env { data: &data, ac: Some(&ac), docs: Some(&docs), cm: None, ac_running: false, send_assists: false };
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
        let go = |ac: Option<&Path>, docs: Option<&Path>, running: bool, s: &dyn Starter| launch_with(&spec(), &Env { data: &data, ac, docs, cm: Some(&cm), ac_running: running, send_assists: false }, s).map(|_| ()).unwrap_err().kind;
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
        let p = launch_with(&spec(), &Env { data: &data, ac: Some(&ac), docs: Some(&docs), cm: Some(&cm), ac_running: false, send_assists: false }, &m).unwrap();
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

    // ---- the kept Drive items, each to its race.ini key ----
    /// A fresh number per call, so tests running at once never share a scratch folder.
    fn next() -> usize { static N: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0); N.fetch_add(1, std::sync::atomic::Ordering::Relaxed) }
    fn ini_for(extra: serde_json::Value) -> Vec<(String, Vec<(String, String)>)> {
        let (d, ac, _, _) = fake(&format!("k{}", next()));
        let r = resolve(&spec_with(extra), &ac).unwrap();
        let ini = ini_of(&race_ini(&r, &player_from(None)));
        let _ = fs::remove_dir_all(&d);
        ini
    }
    fn refused(extra: serde_json::Value) -> Kind {
        let (d, ac, _, _) = fake(&format!("r{}", next()));
        let k = resolve(&spec_with(extra), &ac).unwrap_err().kind;
        let _ = fs::remove_dir_all(&d);
        k
    }

    #[test]
    fn a_spec_that_names_only_car_track_and_session_takes_the_users_cms_quick_drive_values() {
        let s: RaceSpec = serde_json::from_value(serde_json::json!({ "car": "c", "track": "t", "session": "hotlap" })).unwrap();
        assert_eq!((s.ai_level, s.ai_level_min), (95, 85));
        assert_eq!((s.ballast, s.restrictor, s.penalties), (0, 0, true));
        assert_eq!((s.ghost, s.ghost_no_record, s.ghost_advantage), (true, false, 0.5));
        assert_eq!(s.track_state, "green");
        assert_eq!((s.air_temp, s.road_temp_custom, s.road_temp), (0.0, true, 36.0));
        assert_eq!((s.wind_min, s.wind_max, s.wind_direction), (0.0, 0.0, 0));
        assert_eq!((s.fuel_rate, s.tyre_wear), (1.0, 1.0), "call 2: 1x by default, the player sets them");
        assert_eq!(s.hour, 11.5);
    }

    #[test]
    fn ballast_and_restrictor_are_the_players_car_0_keys_and_the_ai_keep_none() {
        let ini = ini_for(serde_json::json!({ "ballast": 150, "restrictor": 40 }));
        assert_eq!(key(&ini, "CAR_0", "BALLAST"), Some("150"));
        assert_eq!(key(&ini, "CAR_0", "RESTRICTOR"), Some("40"));
        assert_eq!(key(&ini, "CAR_1", "BALLAST"), Some("0"));
        assert_eq!(key(&ini, "CAR_1", "RESTRICTOR"), Some("0"));
    }

    #[test]
    fn penalties_are_the_race_sections_penalties_key() {
        assert_eq!(key(&ini_for(serde_json::json!({})), "RACE", "PENALTIES"), Some("1"));
        assert_eq!(key(&ini_for(serde_json::json!({ "penalties": false })), "RACE", "PENALTIES"), Some("0"));
    }

    #[test]
    fn a_hotlaps_ghost_plays_records_and_leads_as_cm_writes_it() {
        let hot = |x: serde_json::Value| { let mut j = serde_json::json!({ "session": "hotlap", "aiCount": 0 }); for (k, v) in x.as_object().unwrap() { j[k] = v.clone(); } ini_for(j) };
        let g = |ini: &[(String, Vec<(String, String)>)]| ["PLAYING", "RECORDING", "LOAD", "SECONDS_ADVANTAGE"].map(|k| key(ini, "GHOST_CAR", k).unwrap_or("-").to_string());
        assert_eq!(g(&hot(serde_json::json!({}))), ["1", "1", "1", "0.5"], "ghost on, recorded, half a second");
        assert_eq!(g(&hot(serde_json::json!({ "ghostNoRecord": true }))), ["1", "0", "1", "0.5"], "do not record ghost");
        assert_eq!(g(&hot(serde_json::json!({ "ghost": false, "ghostNoRecord": true }))), ["0", "0", "0", "0.5"]);
        assert_eq!(g(&hot(serde_json::json!({ "ghostAdvantage": 1.25 }))), ["1", "1", "1", "1.25"]);
        assert_eq!(g(&hot(serde_json::json!({ "ghostAdvantage": 0 }))), ["1", "1", "1", "0"]);
        assert_eq!(g(&ini_for(serde_json::json!({}))), ["0", "0", "0", "0"], "a race has no ghost");
    }

    #[test]
    fn each_track_state_is_its_four_dynamic_track_values() {
        for (name, v) in [("dusty", ["86", "1", "30", "50"]), ("old", ["89", "3", "50", "80"]), ("slow", ["96", "1", "300", "80"]),
                          ("green", ["95", "2", "132", "90"]), ("fast", ["98", "2", "700", "80"]), ("optimum", ["100", "0", "1", "100"])] {
            let ini = ini_for(serde_json::json!({ "trackState": name }));
            assert_eq!(["SESSION_START", "RANDOMNESS", "LAP_GAIN", "SESSION_TRANSFER"].map(|k| key(&ini, "DYNAMIC_TRACK", k).unwrap_or("-").to_string()), v, "{name}");
        }
        assert_eq!(key(&ini_for(serde_json::json!({})), "DYNAMIC_TRACK", "LAP_GAIN"), Some("132"), "green by default");
    }

    #[test]
    fn the_air_temperature_is_its_own_ambient_key_in_whole_degrees() {
        assert_eq!(key(&ini_for(serde_json::json!({ "airTemp": 30.4 })), "TEMPERATURE", "AMBIENT"), Some("30"));
        assert_eq!(key(&ini_for(serde_json::json!({ "airTemp": 30.5 })), "TEMPERATURE", "AMBIENT"), Some("31"), "a half rounds up, as CM's F0");
        assert_eq!(key(&ini_for(serde_json::json!({ "airTemp": 36 })), "TEMPERATURE", "AMBIENT"), Some("36"), "the top, CM's own");
        assert_eq!(key(&ini_for(serde_json::json!({})), "TEMPERATURE", "AMBIENT"), Some("0"));
    }

    #[test]
    fn the_road_temperature_is_its_own_road_key_set_by_the_player_in_whole_degrees() {
        assert_eq!(key(&ini_for(serde_json::json!({ "roadTemp": 41.6 })), "TEMPERATURE", "ROAD"), Some("42"));
        assert_eq!(key(&ini_for(serde_json::json!({ "roadTemp": 60 })), "TEMPERATURE", "ROAD"), Some("60"), "the top, CM's own");
        assert_eq!(key(&ini_for(serde_json::json!({})), "TEMPERATURE", "ROAD"), Some("36"));
    }

    #[test]
    fn with_the_patch_the_whole_day_is_there_and_midnight_is_cms_own_angle() {
        let (d, ac, _, _) = fake("night");
        fs::write(ac.join("dwrite.dll"), b"").unwrap();
        let angle = |hour: f64| { let mut s = spec(); s.hour = hour; key(&ini_of(&race_ini(&resolve(&s, &ac).unwrap(), &player_from(None))), "LIGHTING", "SUN_ANGLE").unwrap().to_string() };
        assert_eq!(angle(0.0), "-208.00");
        assert_eq!(angle(23.5), "168.00");
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn the_road_cools_evenly_through_the_night_with_no_step_at_either_end() {
        let t = |h: f64| road_temperature(h * 3600.0, 20.0, 1.0);
        assert!((t(18.01) - t(18.0)).abs() < 0.05 && (t(7.99) - t(8.0)).abs() < 0.05);
        assert!((t(24.0 - 1e-6) - t(0.0)).abs() < 0.001, "midnight from either side");
        assert!((t(1.0) - (t(18.0) + t(8.0)) / 2.0).abs() < 1e-9, "01:00 is the middle of the night");
    }

    #[test]
    fn the_road_temperature_not_set_is_cms_own_from_the_hour_the_air_and_the_weathers_coefficient() {
        // 13:00, air 20: CM's curve gives 28.43 with coefficient 1 (0 counts as 1) and 36.87 with 2
        let base = serde_json::json!({ "hour": 13, "airTemp": 20, "roadTempCustom": false, "roadTemp": 99 });
        assert_eq!(key(&ini_for(base.clone()), "TEMPERATURE", "ROAD"), Some("28"), "a weather with no coefficient");
        let (d, ac, _, _) = fake("coeff");
        fs::write(ac.join("content").join("weather").join("3_clear").join("weather.ini"), "[LAUNCHER]\r\nTEMPERATURE_COEFF=2\r\n").unwrap();
        let r = resolve(&spec_with(base), &ac).unwrap();
        assert_eq!(key(&ini_of(&race_ini(&r, &player_from(None))), "TEMPERATURE", "ROAD"), Some("37"));
        assert!((road_temperature(13.0 * 3600.0, 20.0, 0.0) - 28.434).abs() < 0.01, "{}", road_temperature(13.0 * 3600.0, 20.0, 0.0));
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn wind_is_its_speed_range_and_direction() {
        let ini = ini_for(serde_json::json!({ "windMin": 5, "windMax": 12.5, "windDirection": 270 }));
        assert_eq!(key(&ini, "WIND", "SPEED_KMH_MIN"), Some("5"));
        assert_eq!(key(&ini, "WIND", "SPEED_KMH_MAX"), Some("12.5"));
        assert_eq!(key(&ini, "WIND", "DIRECTION_DEG"), Some("270"));
    }

    #[test]
    fn the_opponents_strength_is_a_range_spread_over_the_cars_as_cm_spreads_it() {
        let lv = |x: serde_json::Value| { let ini = ini_for(x); let n: usize = key(&ini, "RACE", "CARS").unwrap().parse().unwrap();
            (key(&ini, "RACE", "AI_LEVEL").unwrap().to_string(), (1..n).map(|i| key(&ini, &format!("CAR_{i}"), "AI_LEVEL").unwrap().to_string()).collect::<Vec<_>>()) };
        assert_eq!(lv(serde_json::json!({ "aiCount": 4 })), ("100".into(), vec!["95".into(), "92".into(), "88".into(), "85".into()]), "strongest first");
        assert_eq!(lv(serde_json::json!({ "aiCount": 1 })), ("100".into(), vec!["95".into()]), "one car takes the top");
        assert_eq!(lv(serde_json::json!({ "aiCount": 3, "aiLevelMin": 90 })), ("100".into(), vec!["95".into(), "92".into(), "90".into()]), "2.5 rounds to even, as C#'s Math.Round");
        assert_eq!(lv(serde_json::json!({ "aiCount": 2, "aiLevel": 90, "aiLevelMin": 90 })), ("90".into(), vec!["100".into(), "100".into()]), "a fixed level: on [RACE], cars 100");
        assert_eq!(lv(serde_json::json!({ "aiCount": 2, "aiLevel": 80, "aiLevelMin": 90 })), ("80".into(), vec!["100".into(), "100".into()]), "a weakest above the strongest comes down to it");
    }

    #[test]
    fn a_practice_with_no_length_is_untimed_as_cm_writes_it() {
        let ini = ini_for(serde_json::json!({ "session": "practice", "minutes": 0, "aiCount": 0 }));
        assert_eq!(key(&ini, "SESSION_0", "TYPE"), Some("1"));
        assert_eq!(key(&ini, "SESSION_0", "DURATION_MINUTES"), Some("0"));
    }

    #[test]
    fn every_kept_value_out_of_its_range_is_refused() {
        for x in [serde_json::json!({ "ballast": 201 }), serde_json::json!({ "restrictor": 101 }), serde_json::json!({ "ghostAdvantage": 5.1 }),
                  serde_json::json!({ "ghostAdvantage": -0.1 }), serde_json::json!({ "trackState": "wet" }), serde_json::json!({ "airTemp": 36.1 }),
                  serde_json::json!({ "airTemp": -1 }), serde_json::json!({ "roadTemp": 60.1 }), serde_json::json!({ "roadTemp": -0.5 }),
                  serde_json::json!({ "windMax": 35.1 }), serde_json::json!({ "windMin": -1 }), serde_json::json!({ "windMin": 10, "windMax": 5 }),
                  serde_json::json!({ "windDirection": 360 }), serde_json::json!({ "fuelRate": 50.1 }), serde_json::json!({ "fuelRate": -1 }),
                  serde_json::json!({ "tyreWear": 5.1 }), serde_json::json!({ "aiLevel": 69 }), serde_json::json!({ "aiLevelMin": 69, "aiLevel": 95 })] {
            assert_eq!(refused(x.clone()), Kind::BadSpec, "{x}");
        }
    }

    // The tops were CM's doubled ones (72 and 120, its "expand bounds"); they are CM's own now, 36 and 60. CM adds no clamp on
    // this path, so this check is the only bound on what reaches AC. The two whole-degree tests and the refusal list above were
    // amended to the same tops, by this rule.
    #[test]
    fn the_temperatures_top_out_at_cms_own_36_air_and_60_road() {
        let ini = ini_for(serde_json::json!({ "airTemp": 36, "roadTemp": 60 }));
        assert_eq!(key(&ini, "TEMPERATURE", "AMBIENT"), Some("36"));
        assert_eq!(key(&ini, "TEMPERATURE", "ROAD"), Some("60"));
        for x in [serde_json::json!({ "airTemp": 36.1 }), serde_json::json!({ "roadTemp": 60.1 }),
                  serde_json::json!({ "airTemp": 72 }), serde_json::json!({ "roadTemp": 120 })] {
            assert_eq!(refused(x.clone()), Kind::BadSpec, "{x}");
        }
    }

    #[test]
    fn a_road_temperature_the_player_did_not_set_is_not_checked() {
        let (d, ac, _, _) = fake("roadoff");
        assert!(resolve(&spec_with(serde_json::json!({ "roadTempCustom": false, "roadTemp": 500 })), &ac).is_ok());
        fs::remove_dir_all(&d).unwrap();
    }

    // ---- the locked assist set ----
    #[test]
    fn the_assist_set_is_cms_fourteen_keys_locked_but_for_fuel_and_tyre_wear() {
        let (d, ac, _, _) = fake("assists");
        let r = resolve(&spec_with(serde_json::json!({ "fuelRate": 2.5, "tyreWear": 0 })), &ac).unwrap();
        let text = assists_json(&r);
        let j: serde_json::Value = serde_json::from_str(&text).unwrap();
        let mut keys: Vec<(usize, &str)> = j.as_object().unwrap().keys().map(|k| (text.find(&format!("\"{k}\"")).unwrap(), k.as_str())).collect();
        keys.sort();
        assert_eq!(keys.iter().map(|k| k.1).collect::<Vec<_>>(), ["IdealLine", "AutoBlip", "StabilityControl", "AutoBrake", "AutoShifter", "SlipSteam", "AutoClutch", "Abs",
                          "TractionControl", "VisualDamage", "Damage", "TyreWear", "FuelConsumption", "TyreBlankets"], "CM's order, all 14");
        assert_eq!(j, serde_json::json!({ "IdealLine": false, "AutoBlip": true, "StabilityControl": 0.0, "AutoBrake": false, "AutoShifter": false,
            "SlipSteam": 1.0, "AutoClutch": true, "Abs": 0, "TractionControl": 0, "VisualDamage": true, "Damage": 100.0, "TyreWear": 0.0,
            "FuelConsumption": 2.5, "TyreBlankets": false }));
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn the_assist_set_rides_the_link_as_a_file_and_the_one_switch_is_on() {
        assert!(SEND_ASSISTS, "the user allowed it: every hub race sends the set");
        let (d, ac, data, docs) = fake("send");
        let cm = cm_in(&d);
        for send in [false, true] {
            let m = mock();
            launch_with(&spec(), &Env { data: &data, ac: Some(&ac), docs: Some(&docs), cm: Some(&cm), ac_running: false, send_assists: send }, &m).unwrap();
            let ini = data.join(LAUNCH_DIR).join(RACE_FILE);
            let file = data.join(LAUNCH_DIR).join(ASSISTS_FILE);
            let arg = m.seen.borrow()[0].1[0].clone();
            if send {
                assert_eq!(arg, assists_url(&config_url(&ini), &file));
                assert!(arg.ends_with("&assistsFile=") == false && arg.contains("&assistsFile="), "{arg}");
                assert!(fs::read_to_string(&file).unwrap().contains("\"Abs\":0"));
            } else {
                assert_eq!(arg, config_url(&ini), "no assists in the link");
                assert!(!file.exists(), "no assists file written");
            }
        }
        fs::remove_dir_all(&d).unwrap();
    }


    // ---- opponents, each its own ----
    type Row = (String, String, String);
    /// The grid read back out of the file that was written: car, skin and strength, one by one.
    fn grid_of(extra: serde_json::Value) -> Vec<Row> {
        let ini = ini_for(extra); let n: usize = key(&ini, "RACE", "CARS").unwrap().parse().unwrap(); let get = |i: usize, k: &str| key(&ini, &format!("CAR_{i}"), k).unwrap().to_string();
        assert_eq!(ini.iter().filter(|(s, _)| s.starts_with("CAR_")).count(), n, "as many cars as it says"); assert_eq!(key(&ini, "SESSION_0", "STARTING_POSITION"), Some(n.to_string().as_str()));
        (1..n).map(|i| (get(i, "MODEL"), get(i, "SKIN"), get(i, "AI_LEVEL"))).collect()
    }
    fn row(a: &str, b: &str, c: &str) -> Row { (a.into(), b.into(), c.into()) }

    #[test]
    fn each_opponent_has_its_own_car_skin_and_strength_in_the_file() {
        let ask = serde_json::json!({ "aiCount": 9, "aiCar": "not_there", "opponents": [{ "car": "gt_y", "skin": "only", "level": 71 }, { "car": "gt_x", "skin": "red", "level": 100 }, { "car": "gt_x", "level": 88 }, { "car": "gt_y" }, { "car": "gt_x", "level": 80 }] });
        assert_eq!(grid_of(ask.clone()), [row("gt_y", "only", "71"), row("gt_x", "red", "100"), row("gt_x", "blue", "88"), row("gt_y", "only", "95"), row("gt_x", "red", "80")]);
        assert_eq!(key(&ini_for(ask), "RACE", "AI_LEVEL"), Some("100"), "each has its own, so the race's says nothing");
        assert_eq!(grid_of(serde_json::json!({ "opponents": [{ "car": "gt_x", "skin": "red", "level": 70 }] })), [row("gt_x", "red", "70")]);
        assert_eq!(grid_of(serde_json::json!({ "aiCount": 0, "opponents": [] })), []);
    }

    #[test]
    fn an_opponent_that_cannot_be_is_refused_by_its_place_in_the_grid() {
        let with = |o: serde_json::Value| serde_json::json!({ "opponents": [{ "car": "gt_x" }, o] });
        for (o, kind) in [(serde_json::json!({ "car": "gone" }), Kind::NotInstalled), (serde_json::json!({ "car": "gt_x", "skin": "gone" }), Kind::NotInstalled), (serde_json::json!({ "car": "../x" }), Kind::BadSpec), (serde_json::json!({ "car": "gt_x", "skin": "a\r\nb" }), Kind::BadSpec), (serde_json::json!({ "car": "gt_x", "level": 69 }), Kind::BadSpec), (serde_json::json!({ "car": "gt_x", "level": 101 }), Kind::BadSpec)] {
            let (d, ac, _, _) = fake(&format!("o{}", next())); let e = resolve(&spec_with(with(o.clone())), &ac).unwrap_err(); assert_eq!(e.kind, kind, "{o}"); assert!(e.message.contains("opponent 2"), "{}", e.message); let _ = fs::remove_dir_all(&d);
        }
        let many: Vec<_> = (0..=MAX_AI).map(|_| serde_json::json!({ "car": "gt_x" })).collect(); assert_eq!(refused(serde_json::json!({ "opponents": many })), Kind::BadSpec);
        assert_eq!(refused(serde_json::json!({ "session": "hotlap", "aiCount": 0, "opponents": [{ "car": "gt_x" }] })), Kind::BadSpec);
    }

    #[test]
    fn more_cars_than_the_track_has_room_for_are_refused_and_as_many_are_not() {
        let (d, ac, _, _) = fake("pits"); let ui = ac.join("content").join("tracks").join("some_track").join("ui").join("long"); fs::create_dir_all(&ui).unwrap(); fs::write(ui.join("ui_track.json"), r#"{"pitboxes":"3"}"#).unwrap();
        assert!(resolve(&spec_with(serde_json::json!({ "aiCount": 2 })), &ac).is_ok());
        let e = resolve(&spec_with(serde_json::json!({ "aiCount": 3 })), &ac).unwrap_err(); assert_eq!(e.kind, Kind::BadSpec); assert!(e.message.contains("room for 3 cars"), "{}", e.message);
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn go_with_opponents_and_no_line_starts_nothing_and_says_why_and_alone_it_goes() {
        let (d, ac, data, docs) = fake("noline"); let cm = cm_in(&d); fs::remove_file(ac.join("content").join("tracks").join("some_track").join("long").join("ai").join("fast_lane.ai")).unwrap();
        let env = Env { data: &data, ac: Some(&ac), docs: Some(&docs), cm: Some(&cm), ac_running: false, send_assists: false }; let m = mock();
        let e = launch_with(&spec(), &env, &m).unwrap_err(); assert_eq!(e.kind, Kind::NoLine); assert!(e.message.contains("nothing to follow"), "{}", e.message);
        assert!(m.seen.borrow().is_empty()); assert!(!data.join(LAUNCH_DIR).exists());
        launch_with(&spec_with(serde_json::json!({ "session": "practice", "minutes": 5, "laps": 0, "aiCount": 0 })), &env, &m).unwrap(); assert_eq!(m.seen.borrow().len(), 1);
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn a_race_never_starts_with_a_car_in_an_opponents_place_that_has_no_driver_of_ours() {
        let (d, ac, data, docs) = fake("nodriver"); let cm = cm_in(&d); let env = Env { data: &data, ac: Some(&ac), docs: Some(&docs), cm: Some(&cm), ac_running: false, send_assists: false };
        let cars = ac.join("content").join("cars"); let put = |id: &str, ui: &str| { fs::create_dir_all(cars.join(id).join("skins").join("only")).unwrap(); fs::create_dir_all(cars.join(id).join("ui")).unwrap(); fs::write(cars.join(id).join("ui").join("ui_car.json"), ui).unwrap(); };
        put("gt_z", r#"{"name":"A GT"}"#); put("by_tag", r#"{"name":"One","tags":["T180"]}"#); put("by_name", r#"{"name":"A T-180"}"#); put("x_proto_y", r#"{"name":"Two","tags":["WRL"]}"#); put("x_s125", r#"{"name":"Three","tags":["WRL"]}"#);
        let with = |car: &str| serde_json::json!({ "opponents": [{ "car": "gt_z" }, { "car": car }] });
        let mut went = Vec::new();
        for (what, ask) in [("one named for all", serde_json::json!({ "aiCar": "t180_y" })), ("the player's own", serde_json::json!({ "aiCar": "" })), ("one in a saved grid", with("t180_x")), ("by its tag", with("by_tag")), ("by its name", with("by_name")), ("in other letters", with("T180_X")), ("a proto", with("x_proto_y")), ("the beginners' car", with("x_s125")),
            ("in a practice", serde_json::json!({ "session": "practice", "minutes": 5, "laps": 0, "aiCount": 1, "aiCar": "t180_y" }))] {
            let m = mock(); match launch_with(&spec_with(ask), &env, &m) { Ok(_) => went.push(what), Err(e) => { assert_eq!(serde_json::to_value(e.kind).unwrap(), "no_driver", "{what}: {}", e.message); assert!(e.message.contains("no T-180 opponents to race"), "{what}: {}", e.message); assert!(m.seen.borrow().is_empty()); } }
        }
        assert!(went.is_empty(), "these started: {went:?}"); assert!(!data.join(LAUNCH_DIR).exists(), "nothing was written");
        let m = mock(); launch_with(&spec_with(with("gt_z")), &env, &m).unwrap(); assert_eq!(m.seen.borrow().len(), 1, "cars with the game's own driver are raced as before, from a T-180 too");
        fs::remove_dir_all(&d).unwrap();
    }
}
