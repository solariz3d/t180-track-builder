// app/home/controller.js: the hub's Home (the T-180 HUB window, L315 P1), its state and actions with NO DOM and no Tauri. node --test app/test/home-controller.test.js
//
// The page (app/home/page.js) draws this state and calls these actions; the native side is reached only through the `invoke` it is given, so the
// tests drive it headless with the five commands mocked. The five commands are written by other panes in parallel (L315), their names fixed:
//   home_scan()          -> { ac_root: string|null, cars: [...], tracks: [...] }                        (A, src-tauri/src/home.rs)
//   home_media()         -> { replays: [...], screenshots: [...] }                                      (A)
//   launch_race({spec})  -> { ok: true } | { ok: false, kind: '<kind>', message }                       (B, src-tauri/src/launch.rs; its RaceSpec is spec() below)
//   launch_result()      -> { state: 'waiting'|'done'|'none', result: <race_out.json>|null }           (B)
//   home_image({path})   -> 'data:image/<type>;base64,...' | throws 'refused: ...' / 'no such picture'   (A, addendum 1 of L315; path as home_scan gave it)
// Every field they return is read as optional: a missing name falls back to the id, a missing layout list is one default layout, an unknown error
// kind is shown with its own message. A command that is not there at all (the page run before landing, or outside the app) is an error state too,
// never a throw out of an action.
//
// THE RACE IS NOT PRETENDED (L314, p-l314-cmprobe-B §2): Content Manager deletes out\race_out.json when a race starts and leaves its own
// finished-race window open after it, and the call's return says nothing about the race's end. So after DRIVE the launch is `waiting` (handed to
// Content Manager, no result yet), never "racing"; it becomes `done` only when launch_result says a NEW result is in, and the person can stop
// waiting at any time. The last result is kept until the next one replaces it.
//
// THE CAR SLOT (addendum 1, his 02:43): the car window is a slot a later lap (L316) fills with a live 3D showroom. The selection here (car, skin) is
// state of its own; what the slot draws is the page's business (`carView()` gives the still it may draw), so a canvas can replace the still without
// any change to this file.
//
//   const home = createHomeController({ invoke, store, now, built })   built: the ids of the worlds the world module has (page.js: T180World.worlds); the Showroom always
//   home.state                 the whole state (read only; replaced, never mutated, on each change)
//   home.subscribe(fn)         fn(state) after each change; returns the unsubscribe
//   home.scan()                home_scan, then home_media; keeps the saved choice where it still exists
//   home.selectCar(id) / selectSkin(id) / selectTrack(id) / selectLayout(id)
//   home.selectProto(id)       a proto to be driven instead, by its id, or null for none again; home.selectProtoSkin(id). choice stays the T-180s' own, and picking one there
//                              (selectCar) ends it. driven() is the car and skin a race takes: { car, skin }
//   home.addSkin(carId, skin)  a skin just saved, { id, name }, into its car's own list, once, without a new scan; it is not chosen by that
//   home.removeSkin(carId, id) a skin just deleted, out of that list; where it was the chosen one, the car's first is
//   home.stepCar(side)         'left' or 'right': the car standing on that side of the chosen one on screen, round at both ends (L342); it goes car to car,
//                              each in the version last picked for it this session (Normal until one is), never through the active versions (L361)
//   home.findCar(id)           any installed car by its id, a car's active version too (L361), or null
//   home.carEntry(id)          the hub's one car a version belongs to (by default the chosen one's), or null: { ...car, active: <its active version>|null }
//   home.shownVariant(id)      the version of the hub's car `id` picked last this session (its own id, Normal, until one is)
// THE ACTIVE VERSIONS ARE ONE CAR WITH THEIR NORMAL ONE (L361, his 14:33 and 14:50, 12-12): an installed `<id>_active` is folded into `<id>`
// (pairActives, the one place the pairing is made), so state.cars has one entry per car, each carrying its active version as `active` (or null), and
// the ring and Change car show each car once. state.choice.car is the version itself (`<id>` or `<id>_active`): it is what launches and what is
// saved with the last car. state.shown maps each car's id to the version picked for it last this session (not saved; the chosen one's is).
// THE PROTOS, the cars from before the T-180s, come in the same scan, each marked proto: true (home.rs read_car). They are parted from the T-180s in scan(), the one place: state.cars
// never holds one, so the ring, Change car, the race and every count are the T-180s'. state.protos has them, in the same form ([] where none is installed). They stand on the plates of the small place behind the hub (world/protocars.js).
// THE BEGINNERS' CAR, marked novice: true by the scan, is parted from them in the same way: state.novices, on the stage in the middle of the protos' hall (world/areas/protos/stage.js). One chosen is state.proto too: that is
// the car chosen from outside the T-180s, of whichever kind.
//   home.setMode(m) / setTime('HH:MM') / setAi(n) / setLaps(n) / setMinutes(n) / setAiLevel(n) / setWeather(id) / setFx(bool)
//   home.setWorld(id)          the hub's world (L354, Settings ▸ The hub ▸ World): only a world that is built is taken, saved beside fx; any other id changes nothing
//   home.worlds()              WORLDS in his order, each { id, name, built }: built when the world module has it (createHomeController's `built`)
//   home.grid()                the race's grid as B writes it (the AI first, the player last), [] outside a race
//   home.image(path)           home_image for a picture home_scan named by path: the data: image, or null; one read per path, kept
//   home.preferShownTrack(shown)  when the track was picked by default (nothing saved, or the saved one is gone), move to the first track whose
//                              picture shown(dataUrl) says is a real one (addendum 9); a choice made meanwhile wins
//   home.spec()                the launch_race spec for the current choice, or null with home.blocked() saying why
//   home.drive(over)           launch_race with spec(), `over`'s fields laid over it (the Drive mode's own, L318); -> the launch state
//   home.poll()                launch_result while waiting; the page calls it on a timer
//   home.stopWaiting()         stop waiting for a result (the result, if it comes later, is not read)
//   home.setSound(v)          how loud the hub's cars are, 0 to 1 (Settings ▸ The hub ▸ Sound), saved beside fx
//   home.setWind(v)           how loud the desert's own wind is, 0 to 1, saved beside fx (world/sound/wind.js)
//   home.setHeat(bool)       the mist over the hub's roof and the shimmer far off, 11:00 to 17:00 (world/hub/heat.js), saved beside fx
//   home.setAir({ min, max, from })   the wind of the drive's conditions, as its session has it: the hub's green moves by it
//   home.setMusic(v)          how loud the player's own music is in the hub, 0 to 1, saved beside fx
//   home.readTunes() / pickTunes()   the folder of their own music and the songs in it (src-tauri/src/music.rs), read; or picked in the system's dialog, which starts nothing
//   home.playTunes() / stopTunes() / nextTune()   whether it plays, and which: state.tunes { status: 'unread' | 'reading' | 'ready' | 'failed', folder, base, files, why, on, at, turn }.
//                              It is never saved as on, and a race puts it off. home.tuneFailed(turn, why): that song does not play; it is named in the log, and the next is tried
//   home.song()                { name, url, turn } while it is on, else null (world/sound/music.js plays it)
//   home.fxOn(reducedMotion)   the racing FX run only when the system does not ask for reduced motion AND the hub's switch is on
//   home.setCmPath(path)       set_cm_path (B's, launch.rs: Content Manager.exe, remembered), then a rescan; -> { ok } | { ok: false, message } (L320)
//   home.welcomed()            the first run's panel is read: state.firstRun goes false, and is saved (L320)
// state.scan.cmFound is false only when home_scan says cm_found: false (L320); an answer without it is not blocked. state.firstRun: a hub whose
// store held nothing at opening, until welcomed (no store, or one that cannot be read, is never a first run).
(function () {
'use strict';

const STORE_KEY = 't180.home.v1';
// Every save writes the levels down, touched or not. These pairs are what earlier versions started with: found together, nobody chose them, and the starting levels of today hold.
const OLD_LEVELS = Object.freeze([{ sound: 0.35, music: 0.3 }, { sound: 0.75, music: 0.4 }]);
const MODES = Object.freeze(['practice', 'hotlap', 'race']);
const TIME_MIN = 0, TIME_MAX = 24 * 60 - 5, TIME_STEP = 5;   // the whole day, as CM's own slider has it with Custom Shaders Patch; without the patch launch.rs refuses what lies outside 08:00 to 18:00
const AI_DEFAULT_MAX = 23;   // when a layout does not say its pit boxes; a layout's own count wins (one box is the player's)
const LIMITS = Object.freeze({ laps: [1, 99], minutes: [1, 240], aiLevel: [70, 100] });   // aiLevel: launch.rs refuses under 70, CM's floor (L318 B §5.1, b-l318-launch acec523)
const DEFAULTS = Object.freeze({ mode: 'practice', time: '14:00', ai: 5, laps: 5, minutes: 15, aiLevel: 95, weather: '3_clear', fx: true, world: 'og', sound: 0.5, music: 0.3, wind: 0.5, heat: true });   // 95: launch.rs's default, his CM's strongest (B §4); 3_clear: B's
/** THE HUB'S WORLDS (L354; his 02:38 "three themes for the hub itself" and 02:4x "World: Showroom / Reflection Point / Garage", brief t180_home_launcher.md
 *  :376-384): the 3D world behind the Drive page, in his order and with his names. The ids are the world module's (connect({ world }), 'og' its default).
 *  Only a BUILT world can be chosen: the Showroom always, the others once the world module lists them (`built`); an unbuilt one is shown as not built
 *  yet (settings/page.js), never taken and quietly drawn as another. A saved world that is not built here, or unknown, opens the Showroom. */
const WORLDS = Object.freeze([{ id: 'og', name: 'Showroom' }, { id: 'reflection', name: 'Reflection Point' }, { id: 'garage', name: 'Garage' }].map((w) => Object.freeze(w)));
/** AC's own weathers (content/weather's folders in a stock install, listed read only on L), the spec's weather is the folder's name; B refuses one not installed. */
const WEATHERS = Object.freeze([
  ['1_heavy_fog', 'Heavy fog'], ['2_light_fog', 'Light fog'], ['3_clear', 'Clear'], ['4_mid_clear', 'Mostly clear'],
  ['5_light_clouds', 'Light clouds'], ['6_mid_clouds', 'Cloudy'], ['7_heavy_clouds', 'Overcast'],
].map(([id, name]) => Object.freeze({ id, name })));
const IMAGE_KEEP = 24;   // the pictures kept read (a track's can be 10 MB, A §home_image): the newest 24 paths
const KNOWN_ERRORS = Object.freeze(['cm_not_found', 'ac_not_found']);

const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const int = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.round(n) : null; };
const clamp = (n, [lo, hi]) => Math.min(hi, Math.max(lo, n));
/** A still the window may draw: only a data: image (the window's policy allows img-src 'self' data:, tauri.conf.json). Anything else is null. */
const still = (v) => (typeof v === 'string' && /^data:image\/(png|jpe?g|webp|gif|bmp);base64,/i.test(v) ? v : null);
/** A picture's file path, as home_scan gives it (A: skins/<id>/preview.jpg, a layout's preview.png): kept for the slot to read once the native side can hand it over. */
const pathOf = (v) => (typeof v === 'string' && v.trim() && !/^data:/i.test(v) ? v.trim() : null);

function normSkins(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const s of list) {
    const id = typeof s === 'string' ? str(s) : s && str(s.id);
    if (id && !out.some((x) => x.id === id)) out.push({ id, name: (s && str(s.name)) || id, preview: s && typeof s === 'object' ? still(s.preview) : null, previewPath: s && typeof s === 'object' ? pathOf(s.preview) : null });
  }
  return out;
}
function normCar(c) {
  const id = c && str(c.id);
  if (!id) return null;
  return { id, name: str(c.name) || id, brand: str(c.brand), skins: normSkins(c.skins), preview: still(c.preview), previewPath: pathOf(c.preview), driver: c.driver === true };   // driver: it has one we stand behind (src-tauri/src/driver.rs); not said is no
}
function normLayouts(t) {
  const list = Array.isArray(t.layouts) ? t.layouts : [];
  const out = [];
  for (const l of list) {
    if (!l || typeof l !== 'object') continue;
    const id = l.id == null ? null : str(l.id);
    if (out.some((x) => x.id === id)) continue;
    const pit = int(l.pitboxes);
    out.push({ id, name: str(l.name) || id || str(t.name) || 'Default', pitboxes: pit && pit > 0 ? pit : null, length: l.length == null || l.length === '' ? null : String(l.length).trim(), preview: still(l.preview) || still(l.outline), previewPath: pathOf(l.preview) || pathOf(l.outline),
      outline: still(l.outline), outlinePath: pathOf(l.outline) });   // the outline on its own too, for the loading screen (L329, loading/loading.js)
  }
  if (!out.length) { const pit = int(t.pitboxes); out.push({ id: null, name: str(t.name) || 'Default', pitboxes: pit && pit > 0 ? pit : null, length: null, preview: still(t.preview), previewPath: pathOf(t.preview) }); }
  return out;
}
function normTrack(t) {
  const id = t && str(t.id);
  if (!id) return null;
  return { id, name: str(t.name) || id, layouts: normLayouts(t), preview: still(t.preview), previewPath: pathOf(t.preview) };
}
const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.id.localeCompare(b.id);
/** THE PAIRING (L361): `<id>_active` belongs to `<id>` when both are installed (AC's folders, so the ids are matched without case). A car's entry
 *  carries its active version as `active` (the active's own normalised car, its own skins), else null; an `_active` whose normal version is not
 *  installed stays its own car, and so does one whose normal version is itself folded into another (`x_active_active` with `x` and `x_active`).
 *  The order is the input's, the folded versions taken out. On D, 24 ids (14 cars and 10 actives) give 14 cars. */
const ACTIVE = '_active';
function pairActives(cars) {
  if (!Array.isArray(cars)) throw new Error('HOME_PAIR: pairActives needs the list of cars');
  const byId = new Map(cars.map((c) => [c.id.toLowerCase(), c]));
  const stemOf = (c) => (c.id.toLowerCase().endsWith(ACTIVE) ? byId.get(c.id.toLowerCase().slice(0, -ACTIVE.length)) || null : null);
  const folded = new Map();   // car -> whether it is folded into its normal version (memo; a chain folds only its first link)
  const isFolded = (c) => { if (!folded.has(c)) { const b = stemOf(c); folded.set(c, false); folded.set(c, !!b && !isFolded(b)); } return folded.get(c); };
  const activeOf = new Map();
  for (const c of cars) if (isFolded(c)) activeOf.set(stemOf(c), c);
  return cars.filter((c) => !isFolded(c)).map((c) => ({ ...c, active: activeOf.get(c) || null }));
}

/** 'HH:MM' on the 5-minute grid inside AC's day, or null. */
function parseTime(v) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(v == null ? '' : v).trim());
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  const t = clamp(Math.round((h * 60 + mi) / TIME_STEP) * TIME_STEP, [TIME_MIN, TIME_MAX]);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

/** A lap time in ms as m:ss.mmm. */
function lapText(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000), r = Math.round(ms % 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(r).padStart(3, '0')}`;
}

const SESSION_TYPES = { 1: 'Practice', 2: 'Qualifying', 3: 'Race', 4: 'Hotlap', 5: 'Time attack', 6: 'Drift', 7: 'Drag' };   // AC's numbering (inferred; only 1 was seen, L314 §2.5)
/**
 * race_out.json, read loosely (L314 §2.5: the extras' shape varies; the inner lap fields were not seen): the player's car, the track, and per session
 * its kind, laps and the player's best lap. Player 0 is the driver (AC writes the player first). -> null when nothing in it reads.
 */
function summarize(r) {
  if (!r || typeof r !== 'object') return null;
  const player = Array.isArray(r.players) && r.players[0] && typeof r.players[0] === 'object' ? r.players[0] : {};
  const lapsOf = (s) => (Array.isArray(s.laps) ? s.laps.filter((l) => l && typeof l === 'object' && (l.car == null || Number(l.car) === 0)) : []);
  const sessions = (Array.isArray(r.sessions) ? r.sessions : []).filter((s) => s && typeof s === 'object').map((s) => {
    const laps = lapsOf(s);
    const totals = Array.isArray(s.lapstotal) ? s.lapstotal : [];
    const count = int(totals[0]) != null ? int(totals[0]) : laps.length;
    const times = [];
    for (const b of Array.isArray(s.bestLaps) ? s.bestLaps : []) if (b && (b.car == null || Number(b.car) === 0) && Number(b.time) > 0) times.push(Number(b.time));
    for (const l of laps) if (Number(l.time) > 0 && !(Number(l.cuts) > 0)) times.push(Number(l.time));
    const best = times.length ? Math.min(...times) : null;
    return { name: str(s.name), kind: SESSION_TYPES[int(s.type)] || 'Session', laps: count, bestMs: best, best: lapText(best) };
  });
  const bests = sessions.map((s) => s.bestMs).filter((x) => x != null);
  const out = { car: str(player.car), skin: str(player.skin), track: str(r.track), sessions, bestMs: bests.length ? Math.min(...bests) : null };
  out.best = lapText(out.bestMs);
  return out.car || out.track || sessions.length ? out : null;
}

function errorOf(e) {
  const message = e && e.message ? String(e.message) : String(e);
  // A command the native side does not have yet (the page run before A's and B's commands land) says so by name, not as a crash
  if (/not found|unknown command|did not find|no native side/i.test(message)) return { kind: 'no_native', message };
  return { kind: 'invoke_failed', message };
}

function createHomeController({ invoke, store = null, now = () => Date.now(), built = [DEFAULTS.world] } = {}) {
  if (typeof invoke !== 'function') throw new Error('HOME_INVOKE: createHomeController needs invoke(cmd, args)');
  if (!Array.isArray(built) || built.some((id) => typeof id !== 'string')) throw new Error('HOME_BUILT: built is the list of world ids the world module has');
  const isBuilt = (id) => WORLDS.some((w) => w.id === id) && (id === DEFAULTS.world || built.includes(id));
  const saved = (() => { try { const t = store && store.getItem(STORE_KEY); return t ? JSON.parse(t) || {} : {}; } catch (e) { return {}; } })();
  const pick = {
    car: str(saved.car), skin: str(saved.skin), track: str(saved.track), layout: saved.layout == null ? null : str(saved.layout),
  };
  if (OLD_LEVELS.some((o) => saved.sound === o.sound && saved.music === o.music)) { delete saved.sound; delete saved.music; }
  // car id -> the skin last picked for it, kept between openings. A choice saved before this was kept counts as that car's
  const skinsKept = { ...(pick.car && pick.skin ? { [pick.car]: pick.skin } : {}), ...(saved.skins && typeof saved.skins === 'object' ? Object.fromEntries(Object.entries(saved.skins).filter(([, s]) => str(s))) : {}) };
  const firstRun = (() => { try { return !!store && store.getItem(STORE_KEY) == null; } catch (e) { return false; } })();
  let state = {
    scan: { status: 'idle', acRoot: null, error: null, cmFound: true },
    cars: [], protos: [], novices: [], tracks: [],
    shown: {},   // L361: car id -> the version picked for it last this session
    skins: skinsKept,
    media: { status: 'idle', replays: null, screenshots: null, error: null },
    choice: { car: null, skin: null, track: null, layout: null },
    proto: null,   // { car, skin }: the proto or the beginners' car chosen, not saved
    race: {
      mode: MODES.includes(saved.mode) ? saved.mode : DEFAULTS.mode,
      time: parseTime(saved.time) || DEFAULTS.time,
      ai: int(saved.ai) != null ? Math.max(1, int(saved.ai)) : DEFAULTS.ai,
      laps: int(saved.laps) != null ? clamp(int(saved.laps), LIMITS.laps) : DEFAULTS.laps,
      minutes: int(saved.minutes) != null ? clamp(int(saved.minutes), LIMITS.minutes) : DEFAULTS.minutes,
      aiLevel: int(saved.aiLevel) != null ? clamp(int(saved.aiLevel), LIMITS.aiLevel) : DEFAULTS.aiLevel,
      weather: WEATHERS.some((w) => w.id === saved.weather) ? saved.weather : DEFAULTS.weather,
    },
    fx: typeof saved.fx === 'boolean' ? saved.fx : DEFAULTS.fx,
    sound: Number.isFinite(saved.sound) ? Math.min(1, Math.max(0, saved.sound)) : DEFAULTS.sound,
    music: Number.isFinite(saved.music) ? Math.min(1, Math.max(0, saved.music)) : DEFAULTS.music,
    wind: Number.isFinite(saved.wind) ? Math.min(1, Math.max(0, saved.wind)) : DEFAULTS.wind,
    heat: typeof saved.heat === 'boolean' ? saved.heat : DEFAULTS.heat,
    air: { min: 0, max: 0, from: 0 },
    tunes: { status: 'unread', folder: null, base: '', files: [], why: null, on: false, at: 0, turn: 0 },
    world: isBuilt(saved.world) ? saved.world : DEFAULTS.world,
    launch: { status: 'idle', error: null, handedAt: null, spec: null },
    last: null,   // { at, summary } the last result read, kept until the next replaces it
    firstRun,
  };
  const subs = new Set();
  function persist() {
    if (!store) return;
    const c = state.choice, r = state.race;
    try { store.setItem(STORE_KEY, JSON.stringify({ car: c.car || pick.car, skin: c.skin || pick.skin, track: c.track || pick.track, layout: c.track ? c.layout : pick.layout, skins: state.skins, ...r, fx: state.fx, world: state.world, sound: state.sound, music: state.music, wind: state.wind, heat: state.heat })); } catch (e) { /* a blocked store: the session keeps it */ }
  }
  function set(patch, save = true) {
    state = { ...state, ...patch };
    if (save) persist();
    for (const fn of [...subs]) fn(state);
    return state;
  }

  // a car by any version's id (L361): the car's own entry, or its active version; entryOf gives the car (the entry) a version belongs to
  const entryOf = (id, cars = state.cars) => cars.find((c) => c.id === id || (c.active && c.active.id === id)) || null;
  const variantById = (id, cars = state.cars) => { const e = entryOf(id, cars); return e ? (e.id === id ? e : e.active) : null; };
  const car = (id = state.choice.car) => variantById(id);
  const shownVariant = (id) => { const e = entryOf(id); return e ? (variantById(state.shown[e.id]) ? state.shown[e.id] : e.id) : null; };
  const shownWith = (id) => { const e = entryOf(id); return e ? { ...state.shown, [e.id]: id } : state.shown; };
  const track = (id = state.choice.track) => state.tracks.find((t) => t.id === id) || null;
  const layout = () => { const t = track(); return t ? t.layouts.find((l) => l.id === state.choice.layout) || t.layouts[0] : null; };
  const aiMax = () => { const l = layout(); return l && l.pitboxes ? Math.max(1, l.pitboxes - 1) : AI_DEFAULT_MAX; };

  /** the skin a car wears: the one last picked for it, or `also` where it has one of that name, or its first */
  const skinOf = (c, also = null) => { const own = state.skins[c.id], s = c.skins.find((x) => x.id === own) || c.skins.find((x) => x.id === also) || c.skins[0]; return s ? s.id : null; };
  const picked = (carId, id) => ({ ...state.skins, [carId]: id });

  function choose(cars, tracks, want) {
    const c = variantById(want.car, cars) || cars[0] || null;
    const skin = c ? skinOf(c, want.skin) : null;
    const t = tracks.find((x) => x.id === want.track) || tracks[0] || null;
    const l = t ? (t.layouts.find((x) => x.id === want.layout) || t.layouts[0]) : null;
    return { car: c ? c.id : null, skin, track: t ? t.id : null, layout: l ? l.id : null };
  }

  async function scan() {
    if (state.scan.status === 'scanning') return state;
    const want = { car: state.choice.car || pick.car, skin: state.choice.skin || pick.skin, track: state.choice.track || pick.track, layout: state.choice.track ? state.choice.layout : pick.layout };
    set({ scan: { ...state.scan, status: 'scanning', error: null } }, false);
    let r;
    try { r = await invoke('home_scan'); } catch (e) { return set({ scan: { status: 'error', acRoot: null, error: errorOf(e), cmFound: true } }, false); }
    const acRoot = r && str(r.ac_root);
    if (!acRoot) return set({ scan: { status: 'done', acRoot: null, error: null, cmFound: r.cm_found !== false }, cars: [], protos: [], novices: [], tracks: [], proto: null, choice: { car: null, skin: null, track: null, layout: null } }, false);
    const kindOf = (c) => (c && c.proto === true ? 'proto' : c && c.novice === true ? 'novice' : 't180'), carsOf = (kind) => pairActives((Array.isArray(r.cars) ? r.cars : []).filter((c) => kindOf(c) === kind).map(normCar).filter(Boolean).filter((c, i, a) => a.findIndex((x) => x.id === c.id) === i).sort(byName)), cars = carsOf('t180'), protos = carsOf('proto'), novices = carsOf('novice');
    const tracks = (Array.isArray(r.tracks) ? r.tracks : []).map(normTrack).filter(Boolean).filter((t, i, a) => a.findIndex((x) => x.id === t.id) === i).sort(byName);
    trackDefaulted = !tracks.some((t) => t.id === want.track);
    const choice = choose(cars, tracks, want), e = choice.car ? entryOf(choice.car, cars) : null;
    set({ scan: { status: 'done', acRoot, error: null, cmFound: r.cm_found !== false }, cars, protos, novices, tracks, proto: state.proto && [...protos, ...novices].some((c) => c.id === state.proto.car) ? state.proto : null, shown: e ? { [e.id]: choice.car } : {}, choice });
    set({ race: { ...state.race, ai: Math.min(state.race.ai, aiMax()) } });
    await media();
    return state;
  }

  async function media() {
    set({ media: { ...state.media, status: 'reading', error: null } }, false);
    try {
      const m = await invoke('home_media');
      return set({ media: { status: 'done', replays: Array.isArray(m && m.replays) ? m.replays.length : 0, screenshots: Array.isArray(m && m.screenshots) ? m.screenshots.length : 0, error: null } }, false);
    } catch (e) { return set({ media: { status: 'error', replays: null, screenshots: null, error: errorOf(e) } }, false); }
  }

  function selectCar(id) {
    const c = car(id); if (!c) return state;
    return set({ proto: null, shown: shownWith(c.id), choice: { ...state.choice, car: c.id, skin: skinOf(c, state.choice.skin) } });
  }
  const protoById = (id) => state.protos.find((c) => c.id === id) || state.novices.find((c) => c.id === id) || null;
  function selectProto(id) {
    if (id == null) return state.proto ? set({ proto: null }) : state;
    const c = protoById(id); if (!c || (state.proto && state.proto.car === id)) return state;
    return set({ proto: { car: c.id, skin: skinOf(c) } });
  }
  function selectProtoSkin(id) { const p = state.proto, c = p && protoById(p.car); return c && c.skins.some((s) => s.id === id) ? set({ proto: { ...p, skin: id }, skins: picked(p.car, id) }) : state; }
  const driven = () => (state.proto ? { car: state.proto.car, skin: state.proto.skin } : { car: state.choice.car, skin: state.choice.skin });
  // THE CAR TO THE LEFT OR THE RIGHT (L342, his 02:38: "the right arrow moves the camera left, left moves it right"): the world stands the cars round
  // its ring in this order and looks in from outside, so the car AFTER the chosen one in the order stands to its LEFT on screen (measured through
  // the world's own camera: app/test/home-drive-arrows.test.js row 6). The Drive arrows (drive/layer.js) and the world's ← → (world/world.js) both
  // step here, so they cannot disagree; the order itself and the Change car list are unchanged.
  const RIGHT_ON_SCREEN = -1;   // the step in the car order that brings the car standing to the right
  function stepCar(side) {
    if (state.proto) { const all = [state.protos, state.novices].find((l) => l.some((c) => c.id === state.proto.car)) || [protoById(state.proto.car)], at = all.findIndex((c) => c.id === state.proto.car); return side === 'left' || side === 'right' ? selectProto(all[(at + (side === 'right' ? 1 : -1) + all.length) % all.length].id) : state; }   // among its own kind while one is chosen
    const n = state.cars.length; if (n < 2 || (side !== 'left' && side !== 'right')) return state;
    const i = Math.max(0, state.cars.indexOf(entryOf(state.choice.car))), d = side === 'right' ? RIGHT_ON_SCREEN : -RIGHT_ON_SCREEN;
    return selectCar(shownVariant(state.cars[(((i + d) % n) + n) % n].id));
  }
  function selectSkin(id) {
    const c = car(); if (!c || !c.skins.some((s) => s.id === id)) return state;
    return set({ choice: { ...state.choice, skin: id }, skins: picked(c.id, id) });
  }
  /** A skin saved here joins its car's one list, whichever car that is; a scan finds it there too. It is not chosen by this. */
  function addSkin(carId, { id, name }) {
    if (!str(id)) return state; const put = (c) => (!c ? c : c.id === carId && !c.skins.some((s) => s.id === id) ? { ...c, skins: [...c.skins, { id, name: str(name) || id, preview: null, previewPath: null }] } : c.active && c.active.id === carId ? { ...c, active: put(c.active) } : c);
    return set({ cars: state.cars.map(put), protos: state.protos.map(put), novices: state.novices.map(put) }, false);
  }
  function removeSkin(carId, id) {
    let first = null; const put = (c) => { if (!c) return c; if (c.id !== carId) return c.active && c.active.id === carId ? { ...c, active: put(c.active) } : c; const skins = c.skins.filter((s) => s.id !== id); first = skins[0] ? skins[0].id : null; return { ...c, skins }; };
    const lists = { cars: state.cars.map(put), protos: state.protos.map(put), novices: state.novices.map(put) }, p = state.proto;
    return set({ ...lists, ...(state.skins[carId] === id ? { skins: Object.fromEntries(Object.entries(state.skins).filter(([k]) => k !== carId)) } : {}), ...(state.choice.car === carId && state.choice.skin === id ? { choice: { ...state.choice, skin: first } } : {}), ...(p && p.car === carId && p.skin === id ? { proto: { ...p, skin: first } } : {}) });
  }
  // THE FIRST TRACK SHOWN (addendum 9, P's live run): a builder export's preview.png is a flat backdrop (src/export/trackfiles.js previewPng: CM
  // lays outline.png over it), so a hub that opens on the first track by name may open on a blank panel. When the track was picked by default
  // (nothing saved, or the saved one gone), this moves to the first track, in the list's order, whose picture shown() says is real; with none,
  // the first stays. It reads one picture at a time and stops at the first real one; a track chosen by hand meanwhile ends it.
  let trackDefaulted = false;
  async function preferShownTrack(shown) {
    if (!trackDefaulted || typeof shown !== 'function') return state.choice.track;
    const started = state.choice.track;
    for (const t of state.tracks) {
      const l = t.layouts[0], path = (l && (l.previewPath || l.preview)) || t.previewPath || t.preview;
      const src = still(path) || (path ? await image(path) : null);
      if (state.choice.track !== started || !trackDefaulted) return state.choice.track;   // chosen by hand while the pictures were read
      let real = false;
      try { real = !!(src && (await shown(src))); } catch (e) { real = false; }
      if (state.choice.track !== started || !trackDefaulted) return state.choice.track;
      if (real) { if (t.id !== started) { set({ choice: { ...state.choice, track: t.id, layout: t.layouts[0].id } }); set({ race: { ...state.race, ai: Math.min(state.race.ai, aiMax()) } }); } break; }   // saved, so the next start opens on it
    }
    trackDefaulted = false;
    return state.choice.track;
  }
  function selectTrack(id) {
    trackDefaulted = false;
    const t = track(id); if (!t) return state;
    set({ choice: { ...state.choice, track: t.id, layout: t.layouts[0].id } });
    return set({ race: { ...state.race, ai: Math.min(state.race.ai, aiMax()) } });
  }
  function selectLayout(id) {
    trackDefaulted = false;
    const t = track(); if (!t || !t.layouts.some((l) => l.id === id)) return state;
    set({ choice: { ...state.choice, layout: id } });
    return set({ race: { ...state.race, ai: Math.min(state.race.ai, aiMax()) } });
  }
  function setMode(m) { return MODES.includes(m) ? set({ race: { ...state.race, mode: m } }) : state; }
  function setTime(v) { const t = parseTime(v); return t ? set({ race: { ...state.race, time: t } }) : state; }
  function setAi(n) { const v = int(n); return v == null ? state : set({ race: { ...state.race, ai: clamp(v, [1, aiMax()]) } }); }
  function setLaps(n) { const v = int(n); return v == null ? state : set({ race: { ...state.race, laps: clamp(v, LIMITS.laps) } }); }
  function setMinutes(n) { const v = int(n); return v == null ? state : set({ race: { ...state.race, minutes: clamp(v, LIMITS.minutes) } }); }
  function setAiLevel(n) { const v = int(n); return v == null ? state : set({ race: { ...state.race, aiLevel: clamp(v, LIMITS.aiLevel) } }); }
  function setWeather(id) { return WEATHERS.some((w) => w.id === id) ? set({ race: { ...state.race, weather: id } }) : state; }
  function setFx(on) { return set({ fx: !!on }); }
  function setSound(v) { return Number.isFinite(v) ? set({ sound: Math.min(1, Math.max(0, v)) }) : state; }
  function setHeat(on) { return set({ heat: !!on }); }
  function setWind(v) { return Number.isFinite(v) ? set({ wind: Math.min(1, Math.max(0, v)) }) : state; }
  /** the wind of the drive's own conditions, km/h and the bearing it comes from: the hub's green moves by it (world/kit/wind.js). Kept by the drive's session, not here */
  function setAir({ min = 0, max = 0, from = 0 } = {}) { const a = state.air; if (![min, max, from].every(Number.isFinite) || (a.min === min && a.max === max && a.from === from)) return state; return set({ air: { min, max, from } }, false); }
  function setMusic(v) { return Number.isFinite(v) ? set({ music: Math.min(1, Math.max(0, v)) }) : state; }
  // THE PLAYER'S OWN MUSIC. asked: each press outdates the one before it, so a stop pressed while the folder is being read holds
  let asked = 0; const noTune = new Set();   // the songs that did not play since the last press of play
  const tune = (patch) => set({ tunes: { ...state.tunes, ...patch } }, false);
  function tookTunes(r, on, name = null) {   // name: the song to go on with, where it is still there
    const files = r && Array.isArray(r.files) ? r.files.filter((f) => typeof f === 'string' && f) : [], was = state.tunes, had = name || was.files[was.at], at = files.indexOf(had), folder = r ? str(r.folder) : null;
    for (const s of (r && Array.isArray(r.skipped) ? r.skipped : [])) console.warn(`the hub's music: ${s.name} is left out: ${s.why}`);
    const why = (r && str(r.why)) || (folder && !files.length ? 'there is no music in this folder that can be played' : null), go = on && files.length > 0;
    return tune({ status: 'ready', folder, base: (r && str(r.base)) || '', files, why, on: go, at: Math.max(0, at), turn: go && !(was.on && at >= 0) ? was.turn + 1 : was.turn });
  }
  async function lookTunes(cmd, then) {
    const n = ++asked, was = state.tunes.status; tune({ status: 'reading' });
    let r; try { r = await invoke(cmd); } catch (e) { return n === asked ? tune({ status: 'failed', why: (e && e.message) || String(e), on: false }) : state; }
    if (n !== asked) return state;
    if (r === null && cmd === 'music_pick') return tune({ status: was === 'reading' ? 'unread' : was });   // the dialog closed with nothing picked
    return then(r);
  }
  const readTunes = () => { const on = state.tunes.on; return lookTunes('music_folder', (r) => tookTunes(r, on)); };
  const pickTunes = () => lookTunes('music_pick', (r) => { noTune.clear(); tune({ files: [], at: 0, on: false }); return tookTunes(r, false); });
  const playTunes = (name = null) => { if (state.tunes.on) return Promise.resolve(state); noTune.clear(); return lookTunes('music_folder', (r) => tookTunes(r, true, name)); };
  function stopTunes() { asked++; const t = state.tunes; return tune({ on: false, status: t.status === 'reading' ? 'unread' : t.status }); }
  function nextTune() { const t = state.tunes; if (!t.files.length) return state; let at = t.at; for (let k = 0; k < t.files.length; k++) { at = (at + 1) % t.files.length; if (!noTune.has(t.files[at])) break; } return tune({ at, turn: t.turn + 1 }); }
  function tuneFailed(turn, why) {
    const t = state.tunes; if (!t.on || turn !== t.turn) return state;
    const name = t.files[t.at]; console.warn(`the hub's music: ${name} is skipped: ${why}`); noTune.add(name);
    return t.files.every((f) => noTune.has(f)) ? tune({ on: false, why: 'none of the music in this folder could be played' }) : nextTune();
  }
  const song = () => { const t = state.tunes, name = t.files[t.at]; return t.on && name ? { name, url: t.base + encodeURIComponent(name), turn: t.turn } : null; };
  function setWorld(id) { return isBuilt(id) ? set({ world: id }) : state; }
  const worlds = () => WORLDS.map((w) => ({ ...w, built: isBuilt(w.id) }));
  async function setCmPath(path) {
    const p = str(path);
    if (!p) return { ok: false, message: 'Give the path to Content Manager.exe' };
    // its own words: errorOf would read launch.rs's "is not a Content Manager.exe that exists" as no native side
    try { await invoke('set_cm_path', { path: p }); } catch (e) { return { ok: false, message: e && e.message ? String(e.message) : String(e) }; }
    await scan();
    return { ok: true };
  }
  function welcomed() { return set({ firstRun: false }); }

  /** Why DRIVE cannot run now, or null. */
  function blocked() {
    if (state.scan.status === 'idle' || state.scan.status === 'scanning') return 'scanning';
    if (state.scan.status === 'error') return 'scan_failed';
    if (!state.scan.acRoot) return 'ac_not_found';
    if (!state.scan.cmFound) return 'cm_not_found';
    if (!state.cars.length) return 'no_cars';
    if (!state.tracks.length) return 'no_tracks';
    if (!car() || !track()) return 'no_choice';
    if (state.launch.status === 'starting' || state.launch.status === 'waiting') return 'busy';
    return null;
  }
  function spec() {
    if (blocked()) return null;
    const r = state.race, l = layout();
    // B's RaceSpec (src-tauri/src/launch.rs, camelCase): skin and layout empty for none; minutes and laps only where the session takes them (u32 fields with
    // a default, so they are left out, never null); aiCount 0 but in a race; hour a number, 0 to under 24, minutes as its fraction
    const [h, m] = r.time.split(':').map(Number);
    const mine = driven(), out = { car: mine.car, skin: mine.skin || '', track: state.choice.track, layout: (l && l.id) || '', session: r.mode, aiCount: r.mode === 'race' ? clamp(r.ai, [1, aiMax()]) : 0, hour: h + m / 60, weather: r.weather };
    if (r.mode === 'practice') out.minutes = r.minutes;
    if (r.mode === 'race') { out.laps = r.laps; out.aiLevel = r.aiLevel; }
    return out;
  }

  // `over`: the Drive mode's own fields (app/home/drive/session.js extra(), L318 C), laid over spec() so the race goes out on this one launch path
  async function drive(over) {
    const base = spec();
    if (!base) return state.launch;
    if (over != null && (typeof over !== 'object' || Array.isArray(over))) throw new Error('HOME_DRIVE: drive(over) takes an object of RaceSpec fields');
    const s = over ? { ...base, ...over } : base;
    asked++; set({ launch: { status: 'starting', error: null, handedAt: null, spec: s }, tunes: { ...state.tunes, on: false } }, false);   // a race: no music goes on behind it, nor comes back after it by itself
    let r;
    try { r = await invoke('launch_race', { spec: s }); } catch (e) { set({ launch: { status: 'error', error: errorOf(e), handedAt: null, spec: s } }, false); return state.launch; }
    if (r && r.ok === true) { set({ launch: { status: 'waiting', error: null, handedAt: now(), spec: s } }, false); return state.launch; }
    const kind = (r && (str(r.kind) || str(r.error))) || 'unknown';   // B answers { ok: false, kind, message }
    set({ launch: { status: 'error', error: { kind, message: (r && str(r.message)) || null }, handedAt: null, spec: s } }, false);
    return state.launch;
  }

  async function poll() {
    if (state.launch.status !== 'waiting') return state.launch;
    const handed = state.launch.handedAt;
    let r;
    try { r = await invoke('launch_result'); } catch (e) { return state.launch; }   // a failed read is tried again on the next tick
    if (state.launch.status !== 'waiting' || state.launch.handedAt !== handed) return state.launch;   // stopped, or a new race, while it was read
    const st = r && r.state;
    if (st === 'done') {
      const summary = summarize(r.result);
      set({ launch: { ...state.launch, status: summary ? 'done' : 'noresult' }, last: summary ? { at: now(), summary } : state.last }, false);
    } else if (st === 'none') {
      set({ launch: { ...state.launch, status: 'noresult' } }, false);   // the native side holds no race: say so, never keep waiting
    }
    return state.launch;
  }

  function stopWaiting() {
    if (state.launch.status !== 'waiting' && state.launch.status !== 'starting') return state.launch;
    set({ launch: { status: 'idle', error: null, handedAt: null, spec: null } }, false);
    return state.launch;
  }

  /**
   * The grid of a race as B's race.ini puts it (src-tauri/src/launch.rs race_ini): CAR_1.. are the AI, each named AI <n> in the player's car (the spec
   * sends no aiCar) at the one AI level, their skins the car's skins in folder-name order, taken in turn; the player starts last (STARTING_POSITION n + 1).
   * -> [{ pos, you, name, car, skin, level }], [] outside a race or with no car.
   */
  function grid() {
    const c = state.proto ? protoById(state.proto.car) : car(); if (state.race.mode !== 'race' || !c) return [];
    const n = clamp(state.race.ai, [1, aiMax()]), skins = c.skins.map((s) => s.id).sort();
    const nameOf = (id) => (c.skins.find((s) => s.id === id) || {}).name || id;
    const out = [];
    for (let i = 0; i < n; i++) { const sk = skins.length ? skins[i % skins.length] : null; out.push({ pos: i + 1, you: false, name: `AI ${i + 1}`, car: c.name, skin: sk && nameOf(sk), level: state.race.aiLevel }); }
    const mine = c.skins.find((s) => s.id === driven().skin);
    out.push({ pos: n + 1, you: true, name: 'You', car: c.name, skin: mine ? mine.name : null, level: null });
    return out;
  }

  // home_image, once per path: the read in flight is shared, its answer kept (the newest IMAGE_KEEP paths); a refusal or a missing file is null, kept too,
  // with its words (imageError), so a picture that is not there is not asked for again on every paint
  const images = new Map();
  function image(path) {
    const p = pathOf(path); if (!p) return Promise.resolve(null);
    const had = images.get(p);
    if (had) { images.delete(p); images.set(p, had); return had.read; }
    const entry = { error: null };
    entry.read = Promise.resolve().then(() => invoke('home_image', { path: p })).then((v) => {
      const ok = still(v); if (!ok) entry.error = 'the answer was not a picture'; return ok;
    }, (e) => { entry.error = e && e.message ? String(e.message) : String(e); return null; });
    images.set(p, entry);
    while (images.size > IMAGE_KEEP) images.delete(images.keys().next().value);
    return entry.read;
  }
  const imageError = (path) => { const e = images.get(pathOf(path)); return e ? e.error : null; };

  /** The track card's picture: the layout's own, else the track's; a data: still, or the file's path. */
  function trackView() {
    const t = track(), l = layout(); if (!t) return { still: null, stillPath: null };
    return { still: (l && l.preview) || t.preview, stillPath: (l && l.previewPath) || t.previewPath };
  }

  /** race_out.json's track, '<track id>-<layout id>' (L314 §2.5) or a bare id, as the names the scan gave; the text itself when no track matches. */
  function trackLabel(text) {
    const t = str(text); if (!t) return null;
    const hit = state.tracks.filter((x) => t === x.id || t.startsWith(`${x.id}-`)).sort((a, b) => b.id.length - a.id.length)[0];
    if (!hit) return t;
    if (t === hit.id) return hit.name;
    const l = hit.layouts.find((x) => x.id === t.slice(hit.id.length + 1));
    return l ? `${hit.name}, ${l.name}` : hit.name;
  }

  /** The still the car slot may draw for the chosen car and skin (the skin's own, else the car's), or null. The slot itself is the page's. */
  function carView() {
    const c = car(); if (!c) return { car: null, skin: null, still: null, stillPath: null };
    const s = c.skins.find((x) => x.id === state.choice.skin) || null;
    return { car: c.id, skin: s ? s.id : null, still: (s && s.preview) || c.preview, stillPath: (s && s.previewPath) || c.previewPath };
  }

  return {
    get state() { return state; },
    subscribe(fn) { if (typeof fn !== 'function') throw new Error('HOME_SUBSCRIBE: needs a function'); subs.add(fn); return () => subs.delete(fn); },
    scan, media, selectCar, selectProto, selectProtoSkin, driven, stepCar, selectSkin, addSkin, removeSkin, selectTrack, selectLayout, setMode, setTime, setAi, setLaps, setMinutes, setAiLevel, setWeather, setFx, setSound, setWind, setHeat, setAir, setMusic, readTunes, pickTunes, playTunes, stopTunes, nextTune, tuneFailed, song, setWorld, worlds,
    blocked, spec, drive, poll, stopWaiting, setCmPath, welcomed, carView, trackView, trackLabel, grid, image, imageError, preferShownTrack,
    car: () => car(), track: () => track(), layout, aiMax,
    findCar: (id) => car(id), carEntry: (id = state.choice.car) => entryOf(id), shownVariant,
    fxOn: (reducedMotion) => !reducedMotion && state.fx,
  };
}

const api = { createHomeController, pairActives, summarize, lapText, parseTime, MODES, STORE_KEY, KNOWN_ERRORS, TIME_MIN, TIME_MAX, TIME_STEP, WEATHERS, LIMITS, WORLDS };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180Home = Object.assign(window.T180Home || {}, api);
})();
