// app/home/drive/session.js: THE DRIVE MODE's state and actions (L318 C, D707), with NO DOM. node --test app/test/home-drive.test.js
//
// The Drive mode is one MODE LAYER over a world layer it does not own (his 07:20, brief t180_home_launcher.md; plan_l318_drive_parity "Pieces", C).
// This file is the mode's state; layer.js draws it. It sits on the hub's Home (app/home/controller.js), which keeps what it already had: the scan, the
// car / skin / track / layout choice, the session (practice, hotlap, race), time, weather, laps, minutes, opponents, the strongest AI level, the launch
// and its result. This file adds every other control the plan keeps (his 07:04 list, his 07:16 and 07:18 answers), each one a RaceSpec field of B's
// launch.rs (b-l318-launch acec523, handback/p-l318-launch-B_2026-12-09.md §2), and sends them through home.drive(extra()), the one launch path.
//
// THE RANGES are launch.rs's, but the temperatures, which are his (N1, RULED 10:25: the sliders top out at air 36 °C and road 60 °C, CM's own tops).
// TRACK_STATE_DEFAULT is F1, OPEN: his call, one constant here. Fuel usage and tyre wear step by 0.01 (O's F8); a weakest AI above the strongest pushes
// the strongest up, and a strongest under the weakest pushes the weakest down, as CM's sliders do (O's F7).
//
// Native commands, reached only through `invoke` (E's, on e-l318-settings 5bdbbd7; the page draws without them):
//   home_stats({ car, track, layout })        -> { best, track_best: { ms, car, source }|null, driven_car_m, driven_track_m, notes: [..] }
//   settings_cm_values({ keys })              -> { '__QuickDrive_Main': '<CM's JSON>' }, read with E's cmQuickDrive (passed in), READ ONLY
//
// SAVE PRESET, the hub's own format (call 4, ruled: no share link; Save preset writes a file he can send): one JSON object,
//   { format: 't180-hub-drive-preset', version: 1, name, saved, car, skin, track, layout, <every field of FIELDS> }
// kept in the hub's list (the store) and handed out as a file (layer.js). Reading one checks the format and version, puts each field through its own
// setter (so an out-of-range value is clamped, an unknown one is left as it is), and says what it could not apply (a car or track not installed).
//
//   const d = createDriveSession({ home, invoke, store, cmQuickDrive, now })
//   d.state                    { opts, stats, cm, presets } (replaced, never mutated, on each change); d.subscribe(fn) -> unsubscribe
//   d.set(name, value)         one of FIELDS, through its rule; -> the state
//   d.setAiLevel(n) / setAiLevelMin(n)   the range, each pushing the other (F7)
//   d.extra()                  the RaceSpec fields this mode adds, for home.drive
//   d.spec()                   home.spec() with extra() over it, or null
//   d.grid()                   home.grid() with each AI's level as launch.rs spreads the range
//   d.drive(over)              home.drive(extra()), with a car or a track of its own laid over it where one is given
//   d.loadStats()              home_stats for the current choice (an answer for an older choice is dropped)
//   d.seedFromCm()             his CM's air and road temperature as the defaults, only when the hub has none saved
//   d.preset(name) / d.applyPreset(obj) / d.savePreset(name) / d.deletePreset(name) / d.presetFile(name) / d.readPresetText(text)
(function () {
'use strict';

const STORE_KEY = 't180.drive.v1';
const PRESETS_KEY = 't180.drive.presets.v1';
const PRESET_FORMAT = 't180-hub-drive-preset';
const PRESET_VERSION = 1;
const PRESET_MAX_BYTES = 64 * 1024;   // a preset is a few hundred bytes; a bigger file is not one
const PRESETS_MAX = 50;

const AIR_TOP = 36;    // N1, RULED (his 10:25): CM's own top, not the doubled 72 launch.rs would take
const ROAD_TOP = 60;   // N1, RULED (his 10:25): CM's own top, not the doubled 120
const TRACK_STATE_DEFAULT = 'green';   // F1, OPEN: the track state a new hub starts on is his call; CM's built-in "Green" (launch.rs default) until he says
/** CM's built-in track states, launch.rs TRACK_STATES' names, in CM's order */
const TRACK_STATES = Object.freeze([['dusty', 'Dusty'], ['old', 'Old'], ['slow', 'Slow'], ['green', 'Green'], ['fast', 'Fast'], ['optimum', 'Optimum']]
  .map(([id, name]) => Object.freeze({ id, name })));
const AI_LEVEL = Object.freeze([70, 100]);   // launch.rs AI_LEVEL_MIN..100, for both ends of the range

const num = (v) => { if (typeof v === 'boolean' || v === null || v === '' || v === undefined) return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const clamp = (n, [lo, hi]) => Math.min(hi, Math.max(lo, n));
const step = (n, s) => Math.round(n / s) * s;
const fix = (n, s) => Number(step(n, s).toFixed(String(s).includes('.') ? String(s).split('.')[1].length : 0));
const bool = (v) => (typeof v === 'boolean' ? v : null);

/**
 * Every field this mode adds, its default (launch.rs's, B §2, which are his CM's but where the plan rules otherwise) and its rule: a number on a step inside
 * its range, a choice, or a yes/no. `null` from a rule means the value is not one, and the field stays as it was.
 */
const FIELDS = Object.freeze({
  trackState: { def: TRACK_STATE_DEFAULT, rule: (v) => (TRACK_STATES.some((t) => t.id === v) ? v : null) },
  airTemp: { def: 0, range: [0, AIR_TOP], step: 1 },              // whole degrees: launch.rs writes AMBIENT as CM's F0
  roadTempCustom: { def: true, bool: true },
  roadTemp: { def: 36, range: [0, ROAD_TOP], step: 1 },
  windMin: { def: 0, range: [0, 35], step: 0.1 },
  windMax: { def: 0, range: [0, 35], step: 0.1 },
  windDirection: { def: 0, range: [0, 359], step: 1 },
  penalties: { def: true, bool: true },
  ghost: { def: true, bool: true },
  ghostNoRecord: { def: false, bool: true },
  ghostAdvantage: { def: 0.5, range: [0, 5], step: 0.1 },
  ballast: { def: 0, range: [0, 200], step: 1 },
  restrictor: { def: 0, range: [0, 100], step: 1 },
  fuelRate: { def: 1, range: [0, 50], step: 0.01 },   // call 2: his to set, 1× by default; F8: by 0.01
  tyreWear: { def: 1, range: [0, 5], step: 0.01 },    // call 2: his to set, 1× by default; F8: by 0.01
  untimed: { def: true, bool: true },                 // a practice with no length, CM's (launch.rs: minutes 0)
  aiLevelMin: { def: 85, range: AI_LEVEL, step: 1 },  // the weakest; the strongest is the Home's aiLevel
});
const CONDITIONS = ['airTemp', 'roadTempCustom', 'roadTemp'];

function ruled(name, v) {
  const f = FIELDS[name];
  if (!f) return null;
  if (f.rule) return f.rule(v);
  if (f.bool) return bool(v);
  const n = num(v);
  return n == null ? null : fix(clamp(n, f.range), f.step);
}

/** The opponents' levels as launch.rs spreads a range (ai_levels, after CM's RaceGridViewModel): strongest first down to the weakest, half to even. */
function aiLevels(n, weakest, strongest) {
  const lo = Math.min(weakest, strongest);
  if (lo === strongest) return new Array(n).fill(strongest);
  const span = strongest - lo, even = (x) => { const f = Math.floor(x), d = x - f; return d > 0.5 || (d === 0.5 && f % 2 === 1) ? f + 1 : f; };
  return Array.from({ length: n }, (_, i) => lo + even((n < 2 ? 1 : 1 - i / (n - 1)) * span));
}

function createDriveSession({ home, invoke, store = null, cmQuickDrive = null, now = () => Date.now() } = {}) {
  if (!home || typeof home.spec !== 'function' || typeof home.drive !== 'function') throw new Error('DRIVE_HOME: createDriveSession needs the hub\'s Home (app/home/controller.js)');
  if (typeof invoke !== 'function') throw new Error('DRIVE_INVOKE: createDriveSession needs invoke(cmd, args)');
  const read = (key) => { try { const t = store && store.getItem(key); return t ? JSON.parse(t) : null; } catch (e) { return null; } };
  const saved = read(STORE_KEY) || {};
  const opts = {};
  for (const k of Object.keys(FIELDS)) { const v = k in saved ? ruled(k, saved[k]) : null; opts[k] = v == null ? FIELDS[k].def : v; }
  if (opts.windMin > opts.windMax) opts.windMin = opts.windMax;
  opts.aiLevelMin = Math.min(opts.aiLevelMin, home.state.race.aiLevel);
  const savedPresets = read(PRESETS_KEY);
  let state = {
    opts,
    stats: { status: 'idle', key: null, best: null, trackBest: null, drivenCar: null, drivenTrack: null, notes: [], error: null },
    cm: { status: 'idle', error: null, seeded: false },
    presets: Array.isArray(savedPresets) ? savedPresets.filter((p) => p && typeof p.name === 'string' && p.format === PRESET_FORMAT) : [],
    own: CONDITIONS.some((k) => k in saved),   // the hub has conditions of its own saved: CM's do not replace them
  };
  const subs = new Set();
  function write(key, v) { if (!store) return null; try { store.setItem(key, JSON.stringify(v)); return null; } catch (e) { return e && e.message ? e.message : String(e); } }
  const tellAir = () => { if (typeof home.setAir === 'function') home.setAir({ min: state.opts.windMin, max: state.opts.windMax, from: state.opts.windDirection }); }; tellAir();   // what grows in the hub moves by the wind that is set here
  function put(patch, save = true) {
    state = { ...state, ...patch }; if (patch.opts) tellAir();
    if (save) write(STORE_KEY, state.opts);
    for (const fn of [...subs]) fn(state);
    return state;
  }

  function set(name, value) {
    const v = ruled(name, value);
    if (v == null) return state;
    const o = { ...state.opts, [name]: v };
    if (name === 'windMin' && o.windMin > o.windMax) o.windMax = o.windMin;   // the range moves together, as F7 asks of the AI's
    if (name === 'windMax' && o.windMax < o.windMin) o.windMin = o.windMax;
    if (name === 'aiLevelMin' && v > home.state.race.aiLevel) home.setAiLevel(v);   // F7: a weakest above the strongest pushes the strongest up
    return put({ opts: o, own: state.own || CONDITIONS.includes(name) });
  }
  function setAiLevel(n) {
    home.setAiLevel(n);
    const top = home.state.race.aiLevel;
    return state.opts.aiLevelMin > top ? put({ opts: { ...state.opts, aiLevelMin: top } }) : put({}, false);   // F7: pushes the weakest down
  }
  const setAiLevelMin = (n) => set('aiLevelMin', n);

  function extra() {
    const o = state.opts, r = home.state.race, out = {};
    for (const k of Object.keys(FIELDS)) if (k !== 'untimed') out[k] = o[k];
    out.aiLevel = r.aiLevel;
    if (r.mode === 'practice' && o.untimed) out.minutes = 0;
    return out;
  }
  function spec() { const s = home.spec(); return s ? { ...s, ...extra() } : null; }
  function grid() {
    const g = home.grid(), ai = g.filter((x) => !x.you), lv = aiLevels(ai.length, state.opts.aiLevelMin, home.state.race.aiLevel);
    let i = 0;
    return g.map((x) => (x.you ? x : { ...x, level: lv[i++] }));
  }
  const drive = (over = null) => home.drive({ ...extra(), ...over });

  // ---- the four stats (E's home_stats): a courtesy, so a failure is said, never thrown ----
  const choiceKey = () => { const c = { ...home.state.choice, ...home.driven() }; return c.car && c.track ? JSON.stringify([c.car, c.track, c.layout || '']) : null; };
  async function loadStats() {
    const key = choiceKey();
    if (!key) return put({ stats: { ...state.stats, status: 'idle', key: null } }, false);
    if (state.stats.key === key && (state.stats.status === 'reading' || state.stats.status === 'done')) return state;
    const [car, track, layout] = JSON.parse(key);
    put({ stats: { status: 'reading', key, best: null, trackBest: null, drivenCar: null, drivenTrack: null, notes: [], error: null } }, false);
    let r;
    try { r = await invoke('home_stats', { car, track, layout: layout || null }); } catch (e) {
      if (state.stats.key !== key) return state;
      return put({ stats: { ...state.stats, status: 'error', error: e && e.message ? String(e.message) : String(e) } }, false);
    }
    if (state.stats.key !== key) return state;   // the choice moved on while it was read
    const lap = (l) => (l && num(l.ms) > 0 ? { ms: num(l.ms), car: typeof l.car === 'string' ? l.car : null, source: typeof l.source === 'string' ? l.source : null } : null);
    const metres = (m) => { const n = num(m); return n != null && n >= 0 ? n : null; };
    return put({ stats: { status: 'done', key, best: lap(r && r.best), trackBest: lap(r && r.track_best), drivenCar: metres(r && r.driven_car_m),
      drivenTrack: metres(r && r.driven_track_m), notes: r && Array.isArray(r.notes) ? r.notes.filter((x) => typeof x === 'string') : [], error: null } }, false);
  }

  // ---- his CM's air and road temperature, the defaults when the hub has none of its own (his 07:16, "like how I have my current setup") ----
  async function seedFromCm() {
    if (state.own) return put({ cm: { status: 'skipped', error: null, seeded: false } }, false);
    if (typeof cmQuickDrive !== 'function') return put({ cm: { status: 'unavailable', error: 'the Settings page\'s reader (cmQuickDrive) is not in this build', seeded: false } }, false);
    put({ cm: { status: 'reading', error: null, seeded: false } }, false);
    let r;
    try { r = await invoke('settings_cm_values', { keys: ['__QuickDrive_Main'] }); } catch (e) {
      return put({ cm: { status: 'error', error: e && e.message ? String(e.message) : String(e), seeded: false } }, false);
    }
    const text = r && typeof r === 'object' ? r.__QuickDrive_Main : null;
    const q = typeof text === 'string' ? cmQuickDrive(text) : null;
    if (!q) return put({ cm: { status: 'none', error: null, seeded: false } }, false);   // CM has no Quick Drive saved: the defaults stand
    if (state.own) return put({ cm: { status: 'skipped', error: null, seeded: false } }, false);   // set by hand while it was read
    const o = { ...state.opts };
    if (q.temperature != null) o.airTemp = ruled('airTemp', q.temperature);
    o.roadTempCustom = q.customRoadTemperature === true;
    if (q.roadTemperature != null) o.roadTemp = ruled('roadTemp', q.roadTemperature);
    return put({ opts: o, cm: { status: 'done', error: null, seeded: true } }, false);   // not saved: CM's stay CM's until he changes one here
  }

  // ---- presets ----
  function preset(name) {
    const c = { ...home.state.choice, ...home.driven() }, r = home.state.race;
    const p = { format: PRESET_FORMAT, version: PRESET_VERSION, name: String(name == null ? '' : name).trim().slice(0, 80), saved: new Date(now()).toISOString(),
      car: c.car, skin: c.skin, track: c.track, layout: c.layout, mode: r.mode, time: r.time, weather: r.weather, laps: r.laps, minutes: r.minutes, ai: r.ai, aiLevel: r.aiLevel };
    for (const k of Object.keys(FIELDS)) p[k] = state.opts[k];
    return p;
  }
  /** -> { ok: true, skipped: [what was not applied, in words] } or { ok: false, error } */
  function applyPreset(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return { ok: false, error: 'not a preset' };
    if (p.format !== PRESET_FORMAT) return { ok: false, error: 'not a T-180 hub preset' };
    if (p.version !== PRESET_VERSION) return { ok: false, error: `a preset of version ${String(p.version)}; this hub reads version ${PRESET_VERSION}` };
    const skipped = [];
    if (typeof p.car === 'string') { if ([...home.state.protos, ...home.state.novices].some((c) => c.id === p.car)) { home.selectProto(p.car); if (typeof p.skin === 'string') home.selectProtoSkin(p.skin); } else if (home.findCar(p.car)) { home.selectCar(p.car); if (typeof p.skin === 'string') home.selectSkin(p.skin); } else skipped.push(`the car ${p.car} is not installed`); }
    if (typeof p.track === 'string') { if (home.state.tracks.some((x) => x.id === p.track)) { home.selectTrack(p.track); if (p.layout !== undefined) home.selectLayout(p.layout); } else skipped.push(`the track ${p.track} is not installed`); }
    if (typeof p.mode === 'string') home.setMode(p.mode);
    if (p.time != null) home.setTime(p.time);
    if (p.weather != null) home.setWeather(p.weather);
    for (const [k, f] of [['laps', 'setLaps'], ['minutes', 'setMinutes'], ['ai', 'setAi']]) if (num(p[k]) != null) home[f](p[k]);
    const o = { ...state.opts };
    for (const k of Object.keys(FIELDS)) if (k in p) { const v = ruled(k, p[k]); if (v == null) skipped.push(`${k} ${JSON.stringify(p[k])} is not a value it takes`); else o[k] = v; }
    if (o.windMin > o.windMax) o.windMin = o.windMax;
    put({ opts: o, own: state.own || CONDITIONS.some((k) => k in p) });
    if (num(p.aiLevel) != null) setAiLevel(p.aiLevel);
    if (state.opts.aiLevelMin > home.state.race.aiLevel) put({ opts: { ...state.opts, aiLevelMin: home.state.race.aiLevel } });
    return { ok: true, skipped };
  }
  /** a preset file's text -> applyPreset's answer; a file too big or not JSON is said as such */
  function readPresetText(text) {
    if (typeof text !== 'string') return { ok: false, error: 'the file could not be read as text' };
    if (text.length > PRESET_MAX_BYTES) return { ok: false, error: `the file is ${text.length} bytes; a preset is under ${PRESET_MAX_BYTES}` };
    let p; try { p = JSON.parse(text); } catch (e) { return { ok: false, error: 'the file is not a preset (not JSON)' }; }
    return applyPreset(p);
  }
  /** keep the current choice as a named preset in the hub's list (the same name replaces); -> { ok, error } */
  function savePreset(name) {
    const p = preset(name);
    if (!p.name) return { ok: false, error: 'a preset needs a name' };
    const list = [p, ...state.presets.filter((x) => x.name !== p.name)];
    if (list.length > PRESETS_MAX) return { ok: false, error: `the hub keeps ${PRESETS_MAX} presets; delete one first` };
    const failed = write(PRESETS_KEY, list);
    if (failed) return { ok: false, error: `the preset could not be kept: ${failed}` };
    put({ presets: list }, false);
    return { ok: true, error: null };
  }
  function deletePreset(name) {
    const list = state.presets.filter((x) => x.name !== name);
    if (list.length === state.presets.length) return { ok: false, error: `no preset named ${name}` };
    const failed = write(PRESETS_KEY, list);
    if (failed) return { ok: false, error: `the list could not be written: ${failed}` };
    put({ presets: list }, false);
    return { ok: true, error: null };
  }
  /** the file a preset is handed out as: a name safe on Windows, and its text */
  function presetFile(name) {
    const p = preset(name), base = (p.name || 'preset').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '') || 'preset';
    return { filename: `${base}.t180preset.json`, text: `${JSON.stringify(p, null, 2)}\n` };
  }

  return {
    get state() { return state; },
    subscribe(fn) { if (typeof fn !== 'function') throw new Error('DRIVE_SUBSCRIBE: needs a function'); subs.add(fn); return () => subs.delete(fn); },
    set, setAiLevel, setAiLevelMin, extra, spec, grid, drive, loadStats, seedFromCm,
    preset, applyPreset, readPresetText, savePreset, deletePreset, presetFile,
  };
}

const api = { createDriveSession, aiLevels, FIELDS, TRACK_STATES, TRACK_STATE_DEFAULT, AIR_TOP, ROAD_TOP, AI_LEVEL, STORE_KEY, PRESETS_KEY, PRESET_FORMAT, PRESET_VERSION };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180Drive = Object.assign(window.T180Drive || {}, api);
})();
