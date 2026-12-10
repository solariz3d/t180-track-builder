// profiles.rs: SETTINGS PROFILES CONTENT MANAGER ALSO READS (L321, pane C). Save as profile / Load profile for the hub's Settings page, in the
// files and bytes Content Manager itself writes, so a profile saved in the hub shows in CM's own preset lists and one saved in CM loads here.
//   Video     %LOCALAPPDATA%\AcTools Content Manager\Presets\Video Settings\<name>.cmpreset
//             {"VideoData":"<cfg/video.ini>","GraphicsData":"<system/cfg/graphics.ini>","OculusData":"<cfg/oculus.ini>"}
//             (AcSettingsHolder.cs:111-141 VideoPresetsInner: JsonConvert.SerializeObject of three IniPresetableSettings.Export() strings)
//   Audio     …\Presets\Audio Settings\<name>.cmpreset   {"AudioData":"<cfg/audio.ini>"}   (AcSettingsHolder.cs:166-195)
//   Assists   …\Presets\Assists\<name>.cmpreset   the 14 keys of AssistsViewModelBase.SaveableData.ToJson (AssistsViewModelBase.cs:365-405),
//             the T-180 set launch.rs sends (assists_json) with his fuel usage and tyre wear. Loading one writes nothing: it hands the 14 values back.
//   Controls  Documents\Assetto Corsa\cfg\controllers\savedsetups\<name>.ini   cfg/controls.ini as CM saves it (ControlsSettings.cs:1753-1758
//             SavePreset), [__LAUNCHER_CM] PRESET_NAME=savedsetups\<name>.ini, PRESET_CHANGED=0.
// Each ini string is CM's IniFile.Stringify (AcTools/DataFile/IniFile.cs:381-419) of the file as CM's IniFile parses it (IniFile.cs:113-170):
// sections and keys in file order, a repeated section emptied in its first place, a repeated key's last value in its first place, ";" and "//" (not
// after ":") start a comment, "[" anywhere starts a section, empty sections dropped, "[", "]" and ";" in a value written as "_", every line CRLF.
// The JSON is Newtonsoft's default (no spaces, ", \, CR, LF, tab, backspace, form feed escaped, other control characters as \u00xx); a text with
// U+0085, U+2028 or U+2029 is refused rather than guessed at.
// Loading a profile writes AC's files as CM's Replace does (IniSettings.cs:72-80: the parsed ini saved whole), each file on settings.rs's ALLOWED
// list only, COPIED to <file>.bak-t180h-<stamp> first (settings.rs's back_up, a new name each time), and only a file whose bytes change is touched. Every backup is made
// before the first write. A profile that is there already is never replaced unless the caller says overwrite (the page's save | cancel ask), and
// then the old one is copied beside it first. Nothing here deletes a file.
// The tests run on fixture folders under T180_FIXTURE_ROOT (or the temp folder); none of them touches Documents or Content Manager's folders.
use std::fs;
use std::path::{Component, Path, PathBuf};

use serde_json::Value;

use crate::settings;

pub const CM_EXT: &str = "cmpreset";
pub const CONTROLS_EXT: &str = "ini";
pub const NAME_MAX_CHARS: usize = 100;
/// The controls preset's place as CM records it in controls.ini: relative to cfg\controllers (ControlsSettings.cs:40-47, 1743).
pub const CONTROLS_SUB: &str = "savedsetups";

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Kind { Video, Audio, Assists, Controls }

impl Kind {
    pub fn from_name(s: &str) -> Result<Kind, String> {
        match s {
            "video" => Ok(Kind::Video), "audio" => Ok(Kind::Audio), "assists" => Ok(Kind::Assists), "controls" => Ok(Kind::Controls),
            _ => Err(format!("refused: {s:?} is not a kind of profile")),
        }
    }
    fn ext(self) -> &'static str { if self == Kind::Controls { CONTROLS_EXT } else { CM_EXT } }
    /// The (JSON key, AC file on settings::ALLOWED) pairs a CM preset of this kind carries, in CM's order.
    fn parts(self) -> &'static [(&'static str, &'static str)] {
        match self {
            Kind::Video => &[("VideoData", "cfg/video.ini"), ("GraphicsData", "system/cfg/graphics.ini"), ("OculusData", "cfg/oculus.ini")],
            Kind::Audio => &[("AudioData", "cfg/audio.ini")],
            Kind::Controls => &[("", "cfg/controls.ini")],
            Kind::Assists => &[],
        }
    }
}

/// Where AC's files are (settings.rs's Places) and CM's Presets folder (unknown when CM has no data folder).
pub struct Places { pub ac: settings::Places, pub cm_presets: Option<PathBuf> }

/// The folder a kind's profiles live in.
/// A folder on a network share (\\host\share, \\?\UNC\) is refused here, before list, save, load or spot looks anything up
/// (world.rs not_remote, as replays.rs does; L322).
pub fn dir(places: &Places, kind: Kind) -> Result<PathBuf, String> {
    let d = match kind {
        Kind::Controls => places.ac.docs.as_ref().ok_or("the Documents\\Assetto Corsa folder is not known")?
            .join("cfg").join("controllers").join(CONTROLS_SUB),
        _ => {
            let folder = match kind { Kind::Video => "Video Settings", Kind::Audio => "Audio Settings", _ => "Assists" };
            places.cm_presets.as_ref().ok_or("Content Manager's Presets folder is not known (Content Manager has not run on this machine)")?.join(folder)
        }
    };
    crate::world::not_remote(&d)?;
    Ok(d)
}

// ---- CM's ini, as AcTools/DataFile/IniFile.cs reads and writes it (Normal mode) ----
pub type Ini = Vec<(String, Vec<(String, String)>)>;

/// A section by name, made at the end when it is not there (CM's indexer, IniFile.cs:72-80).
fn section<'a>(ini: &'a mut Ini, name: &str) -> &'a mut Vec<(String, String)> {
    let i = match ini.iter().position(|(n, _)| n == name) { Some(i) => i, None => { ini.push((name.to_string(), Vec::new())); ini.len() - 1 } };
    &mut ini[i].1
}
/// A key's value set in its place, or added at the end (Dictionary's indexer).
fn set(sec: &mut Vec<(String, String)>, key: &str, value: &str) {
    match sec.iter_mut().find(|(k, _)| k == key) { Some(kv) => kv.1 = value.to_string(), None => sec.push((key.to_string(), value.to_string())) }
}

/// IniFile.ParseString, Normal mode (IniFile.cs:113-170), step for step: indices are characters, as C#'s are UTF-16 units (the two differ only
/// on characters outside the BMP, which are never whitespace, "[", "]", "=", ";", "/", ":" or a line break).
pub fn cm_parse(text: &str) -> Ini {
    let c: Vec<char> = text.chars().collect();
    let n = c.len() as isize;
    let mut ini: Ini = Vec::new();
    let mut cur: Option<usize> = None;
    let (mut started, mut non_space): (isize, isize) = (-1, -1);
    let mut key: Option<String> = None;
    // ParseStringFinish (IniFile.cs:83-98)
    fn finish(c: &[char], ini: &mut Ini, cur: Option<usize>, non_space: isize, key: &mut Option<String>, started: &mut isize) {
        if let Some(k) = key.take() {
            let value: String = if *started != -1 { c[*started as usize..=non_space as usize].iter().collect() } else { String::new() };
            if let Some(ci) = cur { set(&mut ini[ci].1, &k, &value); }
        }
        *started = -1;
    }
    let mut i: isize = 0;
    while i < n {
        let ch = c[i as usize];
        match ch {
            '[' => {
                finish(&c, &mut ini, cur, non_space, &mut key, &mut started);
                i += 1;
                let s = i;
                if s == n { break; }
                while i < n && c[i as usize] != ']' { i += 1; }
                let name: String = c[s as usize..i as usize].iter().collect();
                // this[name] = new IniFileSection: a section already there is replaced in its place
                match ini.iter().position(|(nm, _)| *nm == name) {
                    Some(p) => { ini[p].1.clear(); cur = Some(p); }
                    None => { ini.push((name, Vec::new())); cur = Some(ini.len() - 1); }
                }
            }
            '\n' => finish(&c, &mut ini, cur, non_space, &mut key, &mut started),
            '=' => {
                if started != -1 && key.is_none() && cur.is_some() {
                    key = Some(c[started as usize..=non_space as usize].iter().collect());
                    started = -1;
                }
            }
            ';' => {
                finish(&c, &mut ini, cur, non_space, &mut key, &mut started);
                i += 1;
                while i < n && c[i as usize] != '\n' { i += 1; }
            }
            '/' if i + 1 < n && c[i as usize + 1] == '/' && (i == 0 || c[i as usize - 1] != ':') => {
                finish(&c, &mut ini, cur, non_space, &mut key, &mut started);
                i += 1;
                while i < n && c[i as usize] != '\n' { i += 1; }
            }
            _ => {
                if !ch.is_whitespace() {
                    non_space = i;
                    if started == -1 { started = i; }
                }
            }
        }
        i += 1;
    }
    finish(&c, &mut ini, cur, non_space, &mut key, &mut started);
    ini
}

/// IniFile.Stringify (IniFile.cs:381-419) with no comments (Normal mode keeps none): an empty section is left out; "[", "]" and ";" in a value
/// are written as "_" (Prepare, IniFile.cs:352-372); Environment.NewLine is CRLF.
pub fn cm_stringify(ini: &Ini) -> String {
    let mut s = String::new();
    for (name, keys) in ini {
        if keys.is_empty() { continue; }
        s.push('[');
        s.push_str(name);
        s.push_str("]\r\n");
        for (k, v) in keys {
            s.push_str(k);
            s.push('=');
            s.extend(v.chars().map(|c| if matches!(c, '[' | ']' | ';') { '_' } else { c }));
            s.push_str("\r\n");
        }
        s.push_str("\r\n");
    }
    s
}

/// A JSON string as Newtonsoft writes it by default.
pub fn json_str(s: &str) -> Result<String, String> {
    let mut o = String::with_capacity(s.len() + 2);
    o.push('"');
    for c in s.chars() {
        match c {
            '"' => o.push_str("\\\""),
            '\\' => o.push_str("\\\\"),
            '\n' => o.push_str("\\n"),
            '\r' => o.push_str("\\r"),
            '\t' => o.push_str("\\t"),
            '\u{8}' => o.push_str("\\b"),
            '\u{c}' => o.push_str("\\f"),
            '\u{85}' | '\u{2028}' | '\u{2029}' => return Err(format!("refused: the settings hold the character U+{:04X}, which the hub does not write", c as u32)),
            c if (c as u32) < 0x20 => o.push_str(&format!("\\u{:04x}", c as u32)),
            c => o.push(c),
        }
    }
    o.push('"');
    Ok(o)
}

/// The T-180 assists preset text (launch.rs assists_json's set, CM's key order), his two values rounded to 0.01.
pub fn assists_text(fuel: f64, tyre: f64) -> Result<String, String> {
    let ok = |x: f64, hi: f64| x.is_finite() && (0.0..=hi).contains(&x);
    if !ok(fuel, 50.0) { return Err(format!("refused: fuel usage {fuel} is not 0 to 50")); }
    if !ok(tyre, 5.0) { return Err(format!("refused: tyre wear {tyre} is not 0 to 5")); }
    let r = |x: f64| (x * 100.0).round() / 100.0 + 0.0;
    Ok(format!("{{\"IdealLine\":false,\"AutoBlip\":true,\"StabilityControl\":0.0,\"AutoBrake\":false,\"AutoShifter\":false,\"SlipSteam\":1.0,\
\"AutoClutch\":true,\"Abs\":0,\"TractionControl\":0,\"VisualDamage\":true,\"Damage\":100.0,\"TyreWear\":{:?},\"FuelConsumption\":{:?},\
\"TyreBlankets\":false}}", r(tyre), r(fuel)))
}

/// A profile name as typed: trimmed, a typed extension taken off; refused when it cannot be one plain file name that CM and an ini line can hold.
pub fn clean_name(name: &str, kind: Kind) -> Result<String, String> {
    let mut n = name.trim();
    let dot = format!(".{}", kind.ext());
    if n.len() > dot.len() && n.is_char_boundary(n.len() - dot.len()) && n[n.len() - dot.len()..].eq_ignore_ascii_case(&dot) {
        n = n[..n.len() - dot.len()].trim_end();
    }
    if n.is_empty() { return Err("refused: the name is empty".into()); }
    if n.chars().count() > NAME_MAX_CHARS { return Err(format!("refused: the name is longer than {NAME_MAX_CHARS} characters")); }
    if let Some(c) = n.chars().find(|c| c.is_control() || "<>:\"/\\|?*[];".contains(*c)) {
        return Err(format!("refused: a name cannot hold {c:?}"));
    }
    if n.starts_with('.') || n.ends_with('.') { return Err("refused: a name cannot start or end with a dot".into()); }
    let stem = n.split('.').next().unwrap_or("").trim_end().to_ascii_uppercase();
    let reserved = matches!(stem.as_str(), "CON" | "PRN" | "AUX" | "NUL")
        || (stem.len() == 4 && (stem.starts_with("COM") || stem.starts_with("LPT")) && matches!(stem.as_bytes()[3], b'1'..=b'9'));
    if reserved { return Err(format!("refused: {n} is a name Windows keeps for a device")); }
    Ok(n.to_string())
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct Profile { pub name: String, pub file: String }

/// Every profile of a kind, in its folder and the folders inside it (CM lists them recursively, PresetsManager.cs:142-147), by name.
/// Links are not followed. A folder that is not there is no profiles.
pub fn list(places: &Places, kind: Kind) -> Result<Vec<Profile>, String> {
    let d = dir(places, kind)?;
    let mut out = Vec::new();
    if !d.is_dir() { return Ok(out); }
    let mut stack = vec![(d.clone(), 0usize)];
    while let Some((p, depth)) = stack.pop() {
        let rd = fs::read_dir(&p).map_err(|e| format!("could not read {}: {e}", p.display()))?;
        for e in rd {
            let e = e.map_err(|e| format!("could not read {}: {e}", p.display()))?;
            let ft = e.file_type().map_err(|e| e.to_string())?;
            let path = e.path();
            if ft.is_dir() { if depth < 8 { stack.push((path, depth + 1)); } continue; }
            if !ft.is_file() || !path.extension().map_or(false, |x| x.eq_ignore_ascii_case(kind.ext())) { continue; }
            let rel: Vec<String> = path.strip_prefix(&d).map_err(|e| e.to_string())?.components().map(|c| c.as_os_str().to_string_lossy().into_owned()).collect();
            let file = rel.join("\\");
            let name = file[..file.len() - kind.ext().len() - 1].to_string();
            out.push(Profile { name, file });
        }
    }
    out.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()).then(a.name.cmp(&b.name)));
    Ok(out)
}

/// Bytes as .NET's File.ReadAllText reads them: a UTF-8 byte-order mark is dropped; a UTF-16 file is refused rather than misread.
fn text_of(bytes: &[u8], what: &str) -> Result<String, String> {
    if bytes.starts_with(&[0xFF, 0xFE]) || bytes.starts_with(&[0xFE, 0xFF]) { return Err(format!("refused: {what} is UTF-16, which the hub does not read")); }
    let b = bytes.strip_prefix(&[0xEF, 0xBB, 0xBF]).unwrap_or(bytes);
    Ok(String::from_utf8_lossy(b).into_owned())
}

/// One of AC's files on settings::ALLOWED, read. Not there is an error: CM would fill it with its own defaults, which the hub does not copy.
fn read_ac(places: &Places, file: &str) -> Result<String, String> {
    let p = settings::path_of(&places.ac, file)?;
    match fs::read(&p) {
        Ok(b) => text_of(&b, file),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound =>
            Err(format!("{file} is not there; Content Manager would save its own defaults in its place, which the hub does not copy")),
        Err(e) => Err(format!("could not read {file}: {e}")),
    }
}

/// The profile's bytes as CM would save them now, from AC's files (or, for assists, from the two values). `name` is the cleaned name.
pub fn export(places: &Places, kind: Kind, name: &str, assists: Option<(f64, f64)>) -> Result<String, String> {
    match kind {
        Kind::Assists => {
            let (f, t) = assists.ok_or("refused: an assists profile needs the fuel usage and tyre wear")?;
            assists_text(f, t)
        }
        Kind::Controls => {
            let mut ini = cm_parse(&read_ac(places, "cfg/controls.ini")?);
            let sec = section(&mut ini, "__LAUNCHER_CM");
            set(sec, "PRESET_NAME", &format!("{CONTROLS_SUB}\\{name}.{CONTROLS_EXT}"));
            set(sec, "PRESET_CHANGED", "0");
            Ok(cm_stringify(&ini))
        }
        _ => {
            let mut body = Vec::new();
            for (k, f) in kind.parts() { body.push(format!("\"{k}\":{}", json_str(&cm_stringify(&cm_parse(&read_ac(places, f)?)))?)); }
            Ok(format!("{{{}}}", body.join(",")))
        }
    }
}

/// A copy of `p` beside it, by settings.rs's one backup writer (read back and compared before anything else is written).
fn back_up(p: &Path, bytes: &[u8], stamp: &str) -> Result<PathBuf, String> { settings::back_up(p, bytes, stamp) }

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct Saved { pub file: String, pub backup: Option<String>, pub also: Vec<settings::Written> }

/// Save as profile. A profile of that name (any case) is never replaced unless `overwrite`; then the old one is copied beside it first.
/// A controls profile also records its name in cfg/controls.ini's [__LAUNCHER_CM] as CM does (two lines; the file backed up by settings::write).
pub fn save(places: &Places, kind: Kind, name: &str, overwrite: bool, stamp: &str, assists: Option<(f64, f64)>) -> Result<Saved, String> {
    if !settings::stamp_ok(stamp) { return Err("refused: the stamp is not yyyy-mm-dd_hhmmss".into()); }
    let name = clean_name(name, kind)?;
    let d = dir(places, kind)?;
    let text = export(places, kind, &name, assists)?;
    let target = d.join(format!("{name}.{}", kind.ext()));
    let old = match fs::symlink_metadata(&target) {
        Ok(m) if m.is_file() => Some(fs::read(&target).map_err(|e| format!("could not read {}: {e}", target.display()))?),
        Ok(_) => return Err(format!("refused: {} is there and is not a file", target.display())),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => None,
        Err(e) => return Err(format!("could not look at {}: {e}", target.display())),
    };
    if old.is_some() && !overwrite { return Err(format!("exists: {name}")); }
    if !d.is_dir() {
        // CM makes its category folder (PresetsManager.EnsureDirectory; ControlsSettings.cs:48); the hub makes only that last folder
        let parent = d.parent().ok_or("no folder")?;
        if !parent.is_dir() { return Err(format!("{} is not there", parent.display())); }
        fs::create_dir(&d).map_err(|e| format!("could not make {}: {e}", d.display()))?;
    }
    let backup = match &old { Some(b) => Some(back_up(&target, b, stamp)?), None => None };
    crate::write_atomic(&target, &text)?;
    let also = if kind == Kind::Controls {
        let e = |k: &str, v: String| settings::Edit { section: "__LAUNCHER_CM".into(), key: k.into(), value: v };
        vec![settings::write(&places.ac, "cfg/controls.ini", &[e("PRESET_NAME", format!("{CONTROLS_SUB}\\{name}.{CONTROLS_EXT}")), e("PRESET_CHANGED", "0".into())], stamp)
            .map_err(|e| format!("saved {}, but could not record it in cfg/controls.ini: {e}", target.display()))?]
    } else { Vec::new() };
    Ok(Saved { file: target.display().to_string(), backup: backup.map(|b| b.display().to_string()), also })
}

/// A profile file named by the caller, inside its kind's folder, or refused.
fn spot(places: &Places, kind: Kind, file: &str) -> Result<PathBuf, String> {
    let rel = Path::new(file);
    let plain = !file.is_empty() && rel.components().all(|c| matches!(c, Component::Normal(_)));
    if !plain || !rel.extension().map_or(false, |x| x.eq_ignore_ascii_case(kind.ext())) {
        return Err(format!("refused: {file:?} is not a profile in its folder"));
    }
    let d = dir(places, kind)?;
    let dc = fs::canonicalize(&d).map_err(|e| format!("refused: {} cannot be read: {e}", d.display()))?;
    let pc = fs::canonicalize(d.join(rel)).map_err(|e| format!("{file} cannot be read: {e}"))?;
    if !pc.starts_with(&dc) || !pc.is_file() { return Err(format!("refused: {file:?} is not a profile in its folder")); }
    Ok(pc)
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct Loaded { pub written: Vec<settings::Written>, pub unchanged: Vec<String>, pub assists: Option<Value> }

/// Load profile. Video, audio and controls write AC's files as CM's Replace does; assists writes nothing and hands the values back.
/// Everything is checked, then every file that changes is backed up, then they are written; a file whose bytes would not change is not touched.
pub fn load(places: &Places, kind: Kind, file: &str, stamp: &str) -> Result<Loaded, String> {
    if !settings::stamp_ok(stamp) { return Err("refused: the stamp is not yyyy-mm-dd_hhmmss".into()); }
    let p = spot(places, kind, file)?;
    let text = text_of(&fs::read(&p).map_err(|e| format!("could not read {file}: {e}"))?, file)?;
    let unreadable = |e: String| format!("refused: {file} is not a profile Content Manager could read ({e})");
    let mut plan: Vec<(&str, String)> = Vec::new();
    match kind {
        Kind::Assists => {
            let v: Value = serde_json::from_str(&text).map_err(|e| unreadable(e.to_string()))?;
            if !v.is_object() { return Err(unreadable("not an object".into())); }
            return Ok(Loaded { written: Vec::new(), unchanged: Vec::new(), assists: Some(v) });
        }
        Kind::Controls => {
            // ControlsSettings.LoadPreset (ControlsSettings.cs:769-775): the preset with its name, relative to cfg\controllers, and PRESET_CHANGED false
            let mut ini = cm_parse(&text);
            let sec = section(&mut ini, "__LAUNCHER_CM");
            set(sec, "PRESET_NAME", &format!("{CONTROLS_SUB}\\{}", file.replace('/', "\\")));
            set(sec, "PRESET_CHANGED", "0");
            plan.push(("cfg/controls.ini", cm_stringify(&ini)));
        }
        _ => {
            let v: Value = serde_json::from_str(&text).map_err(|e| unreadable(e.to_string()))?;
            let obj = v.as_object().ok_or_else(|| unreadable("not an object".into()))?;
            for (k, f) in kind.parts() {
                // Newtonsoft matches property names in any case
                let part = obj.get(*k).or_else(|| obj.iter().find(|(n, _)| n.eq_ignore_ascii_case(k)).map(|(_, v)| v));
                match part {
                    None | Some(Value::Null) => {}
                    Some(Value::String(s)) if s.trim().is_empty() => {}   // Import skips a blank part (IniPresetableSettings.cs:12)
                    Some(Value::String(s)) => {
                        let out = cm_stringify(&cm_parse(s));
                        // CM would write an empty file here; the hub will not empty a settings file
                        if out.is_empty() { return Err(format!("refused: {file}'s {k} holds no settings")); }
                        plan.push((f, out));
                    }
                    Some(_) => return Err(unreadable(format!("{k} is not text"))),
                }
            }
        }
    }
    if plan.is_empty() { return Err(format!("refused: {file} holds nothing to load")); }
    // every path and old file first
    let mut steps = Vec::new();
    let mut unchanged = Vec::new();
    for (f, new) in plan {
        let path = settings::path_of(&places.ac, f)?;
        let dirp = path.parent().ok_or("no folder")?;
        if !dirp.is_dir() { return Err(format!("{} is not there; start Assetto Corsa once so it makes its settings folder", dirp.display())); }
        let old = match fs::read(&path) {
            Ok(b) => Some(b),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => None,
            Err(e) => return Err(format!("could not read {f}: {e}")),
        };
        if old.as_deref() == Some(new.as_bytes()) { unchanged.push(f.to_string()); continue; }
        steps.push((f, path, old, new));
    }
    let mut backups = Vec::new();
    for (_, path, old, _) in &steps { backups.push(match old { Some(b) => Some(back_up(path, b, stamp)?), None => None }); }
    let mut written: Vec<settings::Written> = Vec::new();
    for ((f, path, _, new), b) in steps.into_iter().zip(backups) {
        if let Err(e) = crate::write_atomic(&path, &new) {
            let done: Vec<&str> = written.iter().map(|w| w.file.as_str()).collect();
            return Err(format!("{e} (written before it: {}; every old file is kept as .bak-t180h-{stamp})", if done.is_empty() { "none".into() } else { done.join(", ") }));
        }
        written.push(settings::Written { file: f.to_string(), backup: b.map(|b| b.display().to_string()) });
    }
    Ok(Loaded { written, unchanged, assists: None })
}

fn places(app: &tauri::AppHandle) -> Result<Places, String> {
    use tauri::Manager;
    let data = crate::data_dir(app)?;
    let ac = crate::ac::root_or_find(&data, &crate::ac::steam_path).ok().flatten();
    let docs = app.path().document_dir().ok().map(|d| d.join("Assetto Corsa"));
    Ok(Places { ac: settings::Places { docs, ac }, cm_presets: crate::stats::cm_data_dir().map(|d| d.join("Presets")) })
}

#[tauri::command]
pub fn profiles_list(app: tauri::AppHandle, kind: String) -> Result<Vec<Profile>, String> { list(&places(&app)?, Kind::from_name(&kind)?) }

#[tauri::command]
pub fn profiles_save(app: tauri::AppHandle, kind: String, name: String, overwrite: bool, stamp: String, fuel: Option<f64>, tyre: Option<f64>) -> Result<Saved, String> {
    let assists = match (fuel, tyre) { (Some(f), Some(t)) => Some((f, t)), _ => None };
    save(&places(&app)?, Kind::from_name(&kind)?, &name, overwrite, &stamp, assists)
}

#[tauri::command]
pub fn profiles_load(app: tauri::AppHandle, kind: String, file: String, stamp: String) -> Result<Loaded, String> {
    load(&places(&app)?, Kind::from_name(&kind)?, &file, &stamp)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch(tag: &str) -> PathBuf {
        let root = std::env::var_os("T180_FIXTURE_ROOT").map(PathBuf::from).unwrap_or_else(std::env::temp_dir);
        let d = root.join(format!("t180-profiles-{tag}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(d.join("docs").join("cfg").join("controllers").join("savedsetups")).unwrap();
        fs::create_dir_all(d.join("ac").join("system").join("cfg")).unwrap();
        fs::create_dir_all(d.join("cm").join("Presets")).unwrap();
        d
    }
    fn places_in(d: &Path) -> Places {
        Places { ac: settings::Places { docs: Some(d.join("docs")), ac: Some(d.join("ac")) }, cm_presets: Some(d.join("cm").join("Presets")) }
    }
    fn put(d: &Path, rel: &str, text: &str) { let p = d.join(rel); fs::create_dir_all(p.parent().unwrap()).unwrap(); fs::write(p, text).unwrap(); }
    fn read(d: &Path, rel: &str) -> String { fs::read_to_string(d.join(rel)).unwrap() }
    /// Every file under d, as (relative path, bytes): the whole state a refused call must leave as it was.
    fn tree(d: &Path) -> Vec<(String, Vec<u8>)> {
        let mut out = Vec::new();
        let mut stack = vec![d.to_path_buf()];
        while let Some(p) = stack.pop() {
            for e in fs::read_dir(&p).unwrap() {
                let e = e.unwrap().path();
                if e.is_dir() { stack.push(e) } else { out.push((e.strip_prefix(d).unwrap().display().to_string(), fs::read(&e).unwrap())) }
            }
        }
        out.sort();
        out
    }

    // AC's files as a player's machine holds them: LF, comments, spacing, a repeated key, a value CM rewrites.
    const VIDEO_INI: &str = "[VIDEO]\nFULLSCREEN=1 ; on\nVSYNC = 0\nAASAMPLES=4\n\n[ASSETTOCORSA]\nHIDE_ARMS=0\n// a note\n[EFFECTS]\nMOTION_BLUR=6\nMOTION_BLUR=0\n[EMPTY]\n";
    const GRAPHICS_INI: &str = "[DX11]\r\nMAXIMUM_FRAME_LATENCY=0\r\nMIP_LOD_BIAS=-0.5\r\n";
    const OCULUS_INI: &str = "[SETTINGS]\r\nPIXEL_PER_DISPLAY=1\r\n[MIRROR_TEXTURE]\r\nENABLED=1\r\n";
    // What CM's Stringify makes of each: file order, CRLF, a blank line after each section, comments and spacing gone, the empty section dropped.
    const VIDEO_CM: &str = "[VIDEO]\r\nFULLSCREEN=1\r\nVSYNC=0\r\nAASAMPLES=4\r\n\r\n[ASSETTOCORSA]\r\nHIDE_ARMS=0\r\n\r\n[EFFECTS]\r\nMOTION_BLUR=0\r\n\r\n";
    const GRAPHICS_CM: &str = "[DX11]\r\nMAXIMUM_FRAME_LATENCY=0\r\nMIP_LOD_BIAS=-0.5\r\n\r\n";
    const OCULUS_CM: &str = "[SETTINGS]\r\nPIXEL_PER_DISPLAY=1\r\n\r\n[MIRROR_TEXTURE]\r\nENABLED=1\r\n\r\n";

    fn video_preset() -> String {
        format!("{{\"VideoData\":{},\"GraphicsData\":{},\"OculusData\":{}}}",
            serde_json::to_string(VIDEO_CM).unwrap(), serde_json::to_string(GRAPHICS_CM).unwrap(), serde_json::to_string(OCULUS_CM).unwrap())
    }
    fn ac_files(d: &Path) {
        put(d, "docs/cfg/video.ini", VIDEO_INI);
        put(d, "ac/system/cfg/graphics.ini", GRAPHICS_INI);
        put(d, "docs/cfg/oculus.ini", OCULUS_INI);
        put(d, "docs/cfg/audio.ini", "[LEVELS]\r\nMASTER=0.8\r\n");
        put(d, "docs/cfg/controls.ini", "[HEADER]\r\nINPUT_METHOD=WHEEL\r\n[STEER]\r\nSCALE=1\r\n");
    }

    #[test]
    fn cm_stringify_of_cm_parse_is_cms_bytes_for_a_hand_written_file() {
        assert_eq!(cm_stringify(&cm_parse(VIDEO_INI)), VIDEO_CM);
        assert_eq!(cm_stringify(&cm_parse(GRAPHICS_INI)), GRAPHICS_CM);
        assert_eq!(cm_stringify(&cm_parse(VIDEO_CM)), VIDEO_CM, "CM's own output reads back to the same bytes");
        assert_eq!(cm_stringify(&cm_parse("")), "");
    }

    #[test]
    fn cm_parse_keeps_cms_quirks() {
        // "//" after ":" is not a comment; a value's "[" starts a section; "]" and the rest of a value are kept and "]" written as "_"
        let ini = cm_parse("[A]\nURL=http://x//y\nK=a]b\nL=x[B]\nM = spaced  value \nN=\n=v\nNOEQ\n[C]\nZ=1\n[C]\nY=2\nY=3\nX=4\n");
        let kv = |v: &[(&str, &str)]| v.iter().map(|(k, x)| (k.to_string(), x.to_string())).collect::<Vec<_>>();
        assert_eq!(ini, vec![
            ("A".to_string(), kv(&[("URL", "http://x"), ("K", "a]b"), ("L", "x")])),
            ("B".to_string(), kv(&[("M", "spaced  value"), ("N", "")])),
            ("C".to_string(), kv(&[("Y", "3"), ("X", "4")])),
        ], "'//' after a letter ends the value, after ':' it does not; '[' in L's value starts [B]; '=v' and 'NOEQ' are no keys; \
            a repeated [C] is emptied in its first place; a repeated key keeps its first place with its last value");
    }

    #[test]
    fn a_value_with_brackets_or_semicolons_is_written_with_underscores() {
        let ini: Ini = vec![("S".into(), vec![("K".into(), "a]b[c;d".into())]), ("EMPTY".into(), vec![])];
        assert_eq!(cm_stringify(&ini), "[S]\r\nK=a_b_c_d\r\n\r\n");
    }

    #[test]
    fn json_strings_are_escaped_as_newtonsoft_does_and_odd_separators_refused() {
        assert_eq!(json_str("a\r\nb\t\"c\\d/é\u{1}\u{8}\u{c}").unwrap(), "\"a\\r\\nb\\t\\\"c\\\\d/é\\u0001\\b\\f\"");
        for bad in ["x\u{85}", "x\u{2028}", "x\u{2029}"] { assert!(json_str(bad).unwrap_err().starts_with("refused:"), "{bad:?}"); }
    }

    #[test]
    fn a_video_profile_is_the_three_files_as_cm_writes_them() {
        let d = scratch("export");
        ac_files(&d);
        assert_eq!(export(&places_in(&d), Kind::Video, "x", None).unwrap(), video_preset());
        assert_eq!(export(&places_in(&d), Kind::Audio, "x", None).unwrap(), "{\"AudioData\":\"[LEVELS]\\r\\nMASTER=0.8\\r\\n\\r\\n\"}");
    }

    #[test]
    fn a_missing_ac_file_refuses_the_export_rather_than_guess_cms_defaults() {
        let d = scratch("missing");
        ac_files(&d);
        fs::remove_file(d.join("docs/cfg/oculus.ini")).unwrap();
        let e = export(&places_in(&d), Kind::Video, "x", None).unwrap_err();
        assert!(e.contains("cfg/oculus.ini"), "{e}");
    }

    #[test]
    fn the_assists_profile_is_cms_fourteen_keys_with_his_two_values() {
        assert_eq!(assists_text(1.0, 1.25).unwrap(), "{\"IdealLine\":false,\"AutoBlip\":true,\"StabilityControl\":0.0,\"AutoBrake\":false,\"AutoShifter\":false,\
\"SlipSteam\":1.0,\"AutoClutch\":true,\"Abs\":0,\"TractionControl\":0,\"VisualDamage\":true,\"Damage\":100.0,\"TyreWear\":1.25,\"FuelConsumption\":1.0,\
\"TyreBlankets\":false}");
        assert!(assists_text(0.1 + 0.2, 2.0).unwrap().contains("\"FuelConsumption\":0.3,"), "rounded to 0.01 before it is written");
        for (f, t) in [(-1.0, 1.0), (51.0, 1.0), (1.0, 6.0), (f64::NAN, 1.0)] { assert!(assists_text(f, t).is_err(), "{f} {t}"); }
    }

    #[test]
    fn names_are_one_plain_file_name() {
        assert_eq!(clean_name("  Night 1.5 (wet) – é  ", Kind::Video).unwrap(), "Night 1.5 (wet) – é");
        assert_eq!(clean_name("Night.cmpreset", Kind::Video).unwrap(), "Night");
        assert_eq!(clean_name("Wheel.INI", Kind::Controls).unwrap(), "Wheel");
        for bad in ["", "   ", "a/b", "a\\b", "..", ".x", "x.", "a:b", "a*b", "a?b", "a\"b", "a<b", "a|b", "a[b", "a]b", "a;b", "CON", "lpt1", "nul.txt",
                    "a\u{7}b", &"x".repeat(NAME_MAX_CHARS + 1)] {
            assert!(clean_name(bad, Kind::Video).unwrap_err().starts_with("refused:"), "{bad:?}");
        }
    }

    #[test]
    fn save_writes_a_new_profile_where_cm_lists_it() {
        let d = scratch("save");
        ac_files(&d);
        let s = save(&places_in(&d), Kind::Video, "Night", false, "2026-12-10_014000", None).unwrap();
        assert_eq!(read(&d, "cm/Presets/Video Settings/Night.cmpreset"), video_preset());
        assert_eq!(s.backup, None);
        assert_eq!(list(&places_in(&d), Kind::Video).unwrap(), vec![Profile { name: "Night".into(), file: "Night.cmpreset".into() }]);
    }

    #[test]
    fn two_overwrites_of_one_profile_in_one_second_keep_the_original_in_a_backup() {
        // L322, P's L321 landing (inferred, not tested): backups are named to the second
        let d = scratch("same-second");
        ac_files(&d);
        put(&d, "cm/Presets/Video Settings/Night.cmpreset", "HIS OWN");
        let pl = places_in(&d);
        let s1 = save(&pl, Kind::Video, "Night", true, "2026-12-10_083000", None).unwrap();
        put(&d, "docs/cfg/video.ini", &VIDEO_INI.replace("FULLSCREEN=1", "FULLSCREEN=0"));
        let s2 = save(&pl, Kind::Video, "Night", true, "2026-12-10_083000", None).unwrap();
        let (b1, b2) = (PathBuf::from(s1.backup.unwrap()), PathBuf::from(s2.backup.unwrap()));
        assert_ne!(b1, b2, "the second backup has its own name");
        assert_eq!(fs::read_to_string(&b1).unwrap(), "HIS OWN", "the ORIGINAL survives");
        assert_eq!(fs::read_to_string(&b2).unwrap(), video_preset(), "the second backup is the first save");
        let backups = tree(&d).into_iter().filter(|(p, _)| p.contains("Night.cmpreset.bak-t180h-2026-12-10_083000")).count();
        assert_eq!(backups, 2);
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    #[cfg(windows)]
    fn a_network_share_folder_is_refused_before_it_is_looked_up() {
        // L322: the Documents or CM folder on a share was canonicalised (a network lookup) before any refusal (P, L321 landing)
        let mut wrong = Vec::new();
        for root in [r"\\example.invalid\share", r"\\?\UNC\example.invalid\share"] {
            let r = PathBuf::from(root);
            let pl = Places { ac: settings::Places { docs: Some(r.join("Assetto Corsa")), ac: None }, cm_presets: Some(r.join("Presets")) };
            for kind in [Kind::Video, Kind::Audio, Kind::Assists, Kind::Controls] {
                let file = format!("x.{}", kind.ext());
                let calls: [(&str, Result<(), String>); 3] = [
                    ("load", load(&pl, kind, &file, "2026-12-10_083000").map(|_| ())),
                    ("list", list(&pl, kind).map(|_| ())),
                    ("save", save(&pl, kind, "x", true, "2026-12-10_083000", Some((1.0, 1.0))).map(|_| ())),
                ];
                for (what, res) in calls {
                    match res { Err(e) if e.starts_with("refused:") && e.contains("not on a local drive") => {}, other => wrong.push(format!("{root} {kind:?} {what}: {other:?}")) }
                }
            }
        }
        assert!(wrong.is_empty(), "each refused as not local, before it is looked up:\n{}", wrong.join("\n"));
    }

    #[test]
    fn save_never_replaces_a_profile_unless_told_and_then_keeps_the_old_one() {
        let d = scratch("overwrite");
        ac_files(&d);
        put(&d, "cm/Presets/Video Settings/Night.cmpreset", "HIS OWN");
        let before = tree(&d);
        let e = save(&places_in(&d), Kind::Video, "night", false, "2026-12-10_014000", None).unwrap_err();
        assert!(e.starts_with("exists:"), "{e}; the name is matched as Windows matches it, any case");
        assert_eq!(tree(&d), before, "nothing changed");
        let s = save(&places_in(&d), Kind::Video, "Night", true, "2026-12-10_014000", None).unwrap();
        assert_eq!(read(&d, "cm/Presets/Video Settings/Night.cmpreset"), video_preset());
        let b = PathBuf::from(s.backup.expect("a backup"));
        assert_eq!(fs::read_to_string(&b).unwrap(), "HIS OWN");
        assert!(b.file_name().unwrap().to_string_lossy().starts_with("Night.cmpreset.bak-t180h-2026-12-10_014000"));
        assert_eq!(list(&places_in(&d), Kind::Video).unwrap().len(), 1, "the backup is not a profile CM or the hub lists");
    }

    #[test]
    fn a_refused_save_changes_nothing() {
        let d = scratch("refused");
        ac_files(&d);
        let before = tree(&d);
        assert!(save(&places_in(&d), Kind::Video, "a/b", false, "2026-12-10_014000", None).is_err());
        assert!(save(&places_in(&d), Kind::Video, "ok", false, "not a stamp", None).is_err());
        assert!(save(&places_in(&d), Kind::Assists, "ok", false, "2026-12-10_014000", None).is_err(), "assists needs the two values");
        let mut no_cm = places_in(&d);
        no_cm.cm_presets = None;
        assert!(save(&no_cm, Kind::Video, "ok", false, "2026-12-10_014000", None).is_err());
        assert_eq!(tree(&d), before);
    }

    #[test]
    fn load_writes_each_file_as_cm_does_backs_it_up_first_and_skips_what_is_the_same() {
        let d = scratch("load");
        ac_files(&d);
        put(&d, "docs/cfg/oculus.ini", OCULUS_CM);   // already CM's bytes
        let mut p = serde_json::from_str::<serde_json::Value>(&video_preset()).unwrap();
        p["VideoData"] = serde_json::Value::String(VIDEO_CM.replace("AASAMPLES=4", "AASAMPLES=8"));
        p["GraphicsData"] = serde_json::Value::String("   ".into());   // CM's Import skips a blank one (IniPresetableSettings.cs:12)
        put(&d, "cm/Presets/Video Settings/Mine.cmpreset", &p.to_string());
        let l = load(&places_in(&d), Kind::Video, "Mine.cmpreset", "2026-12-10_014000").unwrap();
        assert_eq!(read(&d, "docs/cfg/video.ini"), VIDEO_CM.replace("AASAMPLES=4", "AASAMPLES=8"));
        assert_eq!(read(&d, "ac/system/cfg/graphics.ini"), GRAPHICS_INI, "a blank part leaves its file alone");
        assert_eq!(l.written.iter().map(|w| w.file.as_str()).collect::<Vec<_>>(), vec!["cfg/video.ini"]);
        assert_eq!(l.unchanged, vec!["cfg/oculus.ini".to_string()]);
        assert_eq!(fs::read_to_string(l.written[0].backup.as_ref().unwrap()).unwrap(), VIDEO_INI, "the old file kept beside it");
    }

    #[test]
    fn load_reads_an_indented_preset_with_lf_lines_as_cm_does() {
        let d = scratch("indented");
        ac_files(&d);
        put(&d, "cm/Presets/Audio Settings/Pack/Loud.cmpreset", "{\n  \"AudioData\": \"[LEVELS]\\nMASTER=1\\n\\n[SKIDS]\\nENTRY_POINT=100\\n\"\n}");
        assert_eq!(list(&places_in(&d), Kind::Audio).unwrap(), vec![Profile { name: "Pack\\Loud".into(), file: "Pack\\Loud.cmpreset".into() }]);
        load(&places_in(&d), Kind::Audio, "Pack\\Loud.cmpreset", "2026-12-10_014000").unwrap();
        assert_eq!(read(&d, "docs/cfg/audio.ini"), "[LEVELS]\r\nMASTER=1\r\n\r\n[SKIDS]\r\nENTRY_POINT=100\r\n\r\n");
    }

    #[test]
    fn a_refused_load_changes_nothing() {
        let d = scratch("badload");
        ac_files(&d);
        put(&d, "cm/Presets/Video Settings/Array.cmpreset", "[1,2]");
        put(&d, "cm/Presets/Video Settings/Broken.cmpreset", "{\"VideoData\":");
        put(&d, "cm/Presets/Video Settings/Odd.cmpreset", "{\"VideoData\":\"[VIDEO]\\nX=1\",\"GraphicsData\":{\"x\":1}}");
        put(&d, "docs/outside.cmpreset", "{\"VideoData\":\"[VIDEO]\\nX=1\"}");
        let before = tree(&d);
        for f in ["Array.cmpreset", "Broken.cmpreset", "Odd.cmpreset", "Missing.cmpreset", "..\\..\\..\\docs\\outside.cmpreset", "C:\\x.cmpreset", "Array.txt", ""] {
            let e = load(&places_in(&d), Kind::Video, f, "2026-12-10_014000");
            assert!(e.is_err(), "{f}: {e:?}");
        }
        assert_eq!(tree(&d), before, "no backup, no write; Odd's video part was not written before its graphics part was refused");
    }

    /// A junction inside the profiles folder that leads out of it: its files are neither listed nor loaded. The junction is made with mklink /J
    /// (no admin needed) and removed at the end, the link only (remove_dir on a junction leaves its target).
    #[cfg(windows)]
    #[test]
    fn a_junction_out_of_the_folder_is_not_followed() {
        use std::os::windows::process::CommandExt;
        let d = scratch("junction");
        ac_files(&d);
        put(&d, "outside/Away.cmpreset", &video_preset());
        fs::create_dir_all(d.join("cm/Presets/Video Settings")).unwrap();
        // cmd reads a "/" as a switch: both paths with backslashes only
        let back = |p: PathBuf| PathBuf::from(p.display().to_string().replace('/', "\\"));
        let link = back(d.join("cm").join("Presets").join("Video Settings").join("link"));
        let ok = std::process::Command::new("cmd").args(["/c", "mklink", "/J"]).arg(&link).arg(back(d.join("outside")))
            .creation_flags(0x0800_0000).output().unwrap().status.success();
        assert!(ok, "mklink /J");
        let before = tree(&d.join("docs"));
        let listed = list(&places_in(&d), Kind::Video).unwrap();
        let loaded = load(&places_in(&d), Kind::Video, "link\\Away.cmpreset", "2026-12-10_014000");
        fs::remove_dir(&link).unwrap();
        assert!(d.join("outside/Away.cmpreset").is_file(), "the target is still there");
        assert_eq!(listed, vec![]);
        assert!(loaded.unwrap_err().starts_with("refused:"));
        assert_eq!(tree(&d.join("docs")), before);
    }

    #[test]
    fn controls_profiles_go_to_savedsetups_and_record_their_name_as_cm_does() {
        let d = scratch("controls");
        ac_files(&d);
        let s = save(&places_in(&d), Kind::Controls, "Wheel", false, "2026-12-10_014000", None).unwrap();
        let want = "[HEADER]\r\nINPUT_METHOD=WHEEL\r\n\r\n[STEER]\r\nSCALE=1\r\n\r\n[__LAUNCHER_CM]\r\nPRESET_NAME=savedsetups\\Wheel.ini\r\nPRESET_CHANGED=0\r\n\r\n";
        assert_eq!(read(&d, "docs/cfg/controllers/savedsetups/Wheel.ini"), want);
        let live = read(&d, "docs/cfg/controls.ini");
        assert!(live.contains("[__LAUNCHER_CM]\r\nPRESET_NAME=savedsetups\\Wheel.ini\r\nPRESET_CHANGED=0\r\n"), "{live:?}");
        assert!(live.starts_with("[HEADER]\r\nINPUT_METHOD=WHEEL\r\n[STEER]"), "only the two lines are added to the live file: {live:?}");
        assert_eq!(s.also.len(), 1);
        // loading another one writes controls.ini whole, with that one's name
        put(&d, "docs/cfg/controllers/savedsetups/Pad.ini", "[HEADER]\nINPUT_METHOD=X360\n[__LAUNCHER_CM]\nPRESET_NAME=old\nPRESET_CHANGED=1\n");
        load(&places_in(&d), Kind::Controls, "Pad.ini", "2026-12-10_014001").unwrap();
        assert_eq!(read(&d, "docs/cfg/controls.ini"), "[HEADER]\r\nINPUT_METHOD=X360\r\n\r\n[__LAUNCHER_CM]\r\nPRESET_NAME=savedsetups\\Pad.ini\r\nPRESET_CHANGED=0\r\n\r\n");
    }

    #[test]
    fn an_assists_profile_saves_cms_text_and_loads_without_writing() {
        let d = scratch("assists");
        ac_files(&d);
        save(&places_in(&d), Kind::Assists, "Long run", false, "2026-12-10_014000", Some((1.5, 0.75))).unwrap();
        assert_eq!(read(&d, "cm/Presets/Assists/Long run.cmpreset"), assists_text(1.5, 0.75).unwrap());
        let before = tree(&d);
        let l = load(&places_in(&d), Kind::Assists, "Long run.cmpreset", "2026-12-10_014000").unwrap();
        assert_eq!(l.assists.as_ref().unwrap()["FuelConsumption"], 1.5);
        assert_eq!(l.assists.as_ref().unwrap()["TyreWear"], 0.75);
        assert!(l.written.is_empty());
        assert_eq!(tree(&d), before);
    }

    /// Opt-in, READ ONLY: his real CM presets read back through this module's parse and stringify, and the JSON rewritten, give the file's own
    /// bytes. Prints counts only. T180_PROFILES_REAL=1 cargo test --lib profiles::tests::his_real -- --ignored --nocapture
    #[test]
    #[ignore]
    fn his_real_cm_presets_round_trip_byte_for_byte() {
        if std::env::var("T180_PROFILES_REAL").ok().as_deref() != Some("1") { return; }
        let root = crate::stats::cm_data_dir().expect("CM data folder").join("Presets");
        for (cat, keys) in [("Video Settings", &["VideoData", "GraphicsData", "OculusData"][..]), ("Audio Settings", &["AudioData"][..])] {
            let (mut n, mut same_ini, mut same_file) = (0, 0, 0);
            for e in fs::read_dir(root.join(cat)).unwrap() {
                let p = e.unwrap().path();
                let text = fs::read_to_string(&p).unwrap();
                let v: serde_json::Value = serde_json::from_str(&text).unwrap();
                n += 1;
                let parts: Vec<String> = keys.iter().map(|k| v[*k].as_str().unwrap_or("").to_string()).collect();
                if parts.iter().all(|s| cm_stringify(&cm_parse(s)) == *s) { same_ini += 1; }
                let body = keys.iter().zip(&parts).map(|(k, s)| format!("\"{k}\":{}", json_str(&cm_stringify(&cm_parse(s))).unwrap())).collect::<Vec<_>>().join(",");
                if format!("{{{body}}}") == text { same_file += 1; }
            }
            println!("{cat}: {n} presets; ini parts unchanged by parse+stringify {same_ini}/{n}; whole file rebuilt byte-for-byte {same_file}/{n}");
        }
    }

    /// Opt-in, READ ONLY: the hub's video export from his current AC files, set beside each of his CM-saved video presets. Prints counts only.
    /// T180_PROFILES_REAL=1 T180_DOCS=<Documents\Assetto Corsa> T180_AC=<AC folder> cargo test --lib profiles::tests::his_export -- --ignored --nocapture
    #[test]
    #[ignore]
    fn his_export_set_beside_his_cm_presets() {
        if std::env::var("T180_PROFILES_REAL").ok().as_deref() != Some("1") { return; }
        let pl = Places { ac: settings::Places { docs: std::env::var_os("T180_DOCS").map(PathBuf::from), ac: std::env::var_os("T180_AC").map(PathBuf::from) },
            cm_presets: crate::stats::cm_data_dir().map(|d| d.join("Presets")) };
        let mine = export(&pl, Kind::Video, "x", None).unwrap();
        let mine_v: serde_json::Value = serde_json::from_str(&mine).unwrap();
        for (i, e) in fs::read_dir(dir(&pl, Kind::Video).unwrap()).unwrap().enumerate() {
            let theirs = fs::read_to_string(e.unwrap().path()).unwrap();
            let v: serde_json::Value = serde_json::from_str(&theirs).unwrap();
            let diff: usize = ["VideoData", "GraphicsData", "OculusData"].iter().map(|k| {
                let (a, b) = (mine_v[*k].as_str().unwrap(), v[*k].as_str().unwrap());
                a.lines().zip(b.lines()).filter(|(x, y)| x != y).count() + a.lines().count().abs_diff(b.lines().count())
            }).sum();
            println!("preset {i}: byte-for-byte equal {}; lines that differ {diff}", mine == theirs);
        }
    }
}
