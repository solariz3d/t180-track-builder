// app/home/demo.js: stand-in answers for the hub's native commands (the six of Drive and Media's six replay commands, L320), used ONLY outside the app (no window.__TAURI__) and only when the address
// asks for one: app/home/index.html?demo=<scenario>. For the headless pictures of each state; the app itself never reaches this file's data.
// Placeholders only: track labels, no car or track names, no art (each still is drawn here: flat bands and its own words).
//   ok        T-180 cars and tracks found; DRIVE hands over and the result comes back on the second read
//   waiting   as ok, but the result never comes (the page must say it is waiting, not racing)
//   noresult  as ok, but the native side then holds no race
//   nocm      as ok, but home_scan says cm_found: false (L320) and launch_race answers cm_not_found, until set_cm_path is given a path ending
//             in Content Manager.exe (any other is refused in launch.rs's words)
//   noac      home_scan finds no Assetto Corsa
//   notracks  Assetto Corsa found, T-180 cars, no T-180 track
//   drivers   as ok, and every car has a driver of ours, so a race can be set up: the grid as it is then (noline and rough too)
//   nonative  every command missing, as in a build before the native side lands
// home_stats answers in every scenario but nonative (placeholder laps and distances). And a stand-in WORLD (L319), for the intro's pictures and checks:
// &world=<ms> is ready after that long, &world=never never is, &world=fail fails; it draws nothing (the slot shows its placeholder either way).
// THE REPLAYS (L320): a placeholder replay folder, in memory, that replay_keep, replay_rename and replay_delete change as replays.rs would (a name with
// [ or ] or a taken name is refused in its words); replay_play answers as CM found, but in nocm; replay_show does nothing. &replays=none gives none.
(function () {
'use strict';
function still(w, h, words, hue) {
  try {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#141935'; g.fillRect(0, 0, w, h);
    g.fillStyle = hue; g.save(); g.transform(1, 0, -0.2126, 1, 0, 0); g.fillRect(w * .32, 0, w * .22, h); g.restore();
    g.fillStyle = '#F5F2EA'; g.font = '600 22px "IBM Plex Sans", sans-serif'; g.fillText(words, 24, h - 26);
    return c.toDataURL('image/png');
  } catch (e) { return null; }
}
// the pictures are named by path, as home_scan names them, and drawn only when home_image is asked for one (A's command, addendum 5)
const ROOT = 'C:\\Games\\assettocorsa\\content';
const PICTURES = new Map();
function pictureAt(path, draw) { PICTURES.set(path, draw); return path; }
// a builder export's preview.png: one flat backdrop (src/export/trackfiles.js previewPng), the case addendum 9 opens past
function flat(w, h) { try { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = 'rgb(24, 26, 30)'; g.fillRect(0, 0, w, h); return c.toDataURL('image/png'); } catch (e) { return null; } }
// a layout's outline.png as AC keeps one: a light line on a clear ground (L329, the loading screen)
function outline(w, h, k) {
  try {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.strokeStyle = '#F5F2EA'; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath();
    for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI * 2, r = 0.36 + 0.07 * Math.sin(a * (2 + k)) + 0.04 * Math.cos(a * 3); const x = w / 2 + Math.cos(a) * r * w * 0.95, y = h / 2 + Math.sin(a) * r * h * 0.9; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke(); return c.toDataURL('image/png');
  } catch (e) { return null; }
}
function scanData() {
  const hues = ['#1557D9', '#FF2D87', '#FFC21A'];
  const cars = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((x, i) => ({
    id: `t180_car_${x.toLowerCase()}`, name: `T-180, car ${x}`, brand: 'T-180',
    skins: [1, 2, 3].map((n) => ({ id: `skin_${n}`, name: `Skin ${n}`, preview: pictureAt(`${ROOT}\\cars\\t180_car_${x.toLowerCase()}\\skins\\skin_${n}\\preview.jpg`, () => still(960, 540, `Still: car ${x}, skin ${n}`, hues[(i + n) % 3])) })),
  }));
  // L361: two cars have an active version (their own folder and skins), folded into them by the hub (controller.js pairActives): still 7 cars
  for (const x of ['b', 'd']) cars.push({ id: `t180_car_${x}_active`, name: `T-180, car ${x.toUpperCase()} Active`, brand: 'T-180', skins: [1, 2].map((n) => ({ id: `skin_${n}`, name: `Skin ${n}` })) });
  const tracks = [
    { id: 'f1', name: 'F1', layouts: [{ id: null, name: 'F1', pitboxes: 10 }], flat: true },   // sorts first; its preview is a flat backdrop
    { id: 'l_s1', name: 'L-S1', layouts: [{ id: null, name: 'L-S1', pitboxes: 12 }] },
    { id: 'l_s2', name: 'L-S2', layouts: [{ id: 'full', name: 'Full', pitboxes: 16, outline: pictureAt(`${ROOT}\\tracks\\l_s2\\ui\\full\\outline.png`, () => outline(600, 380, 1)) }, { id: 'short', name: 'Short', pitboxes: 8, outline: pictureAt(`${ROOT}\\tracks\\l_s2\\ui\\short\\outline.png`, () => outline(600, 380, 0)) }] },   // L329: both pictures
    { id: 'n2_3', name: 'N2-3', layouts: [], none: true },   // L329: no pictures at all (the loading screen's empty state)
    { id: 'th', name: 'TH', layouts: [{ id: null, name: 'TH', pitboxes: 20, outline: pictureAt(`${ROOT}\\tracks\\th\\ui\\outline.png`, () => outline(600, 380, 2)) }] },
  ].map((t, i) => (t.none ? t : { ...t, preview: pictureAt(`${ROOT}\\tracks\\${t.id}\\ui\\preview.png`, () => (t.flat ? flat(355, 200) : still(960, 540, `Preview: ${t.name}`, hues[i % 3]))) }));   // L-S1 and F1 keep a preview only
  return { ac_root: 'C:\\Games\\assettocorsa', cars, tracks };
}
const REPLAY_DIR = 'C:\\Users\\player\\Documents\\Assetto Corsa\\replay';
function replayFolder() {
  const now = Date.now(), hour = 3600e3;
  const r = (name, category, ago, mb) => ({ name, category, path: `${REPLAY_DIR}\\${category ? category + '\\' : ''}${name}.acreplay`, mtime: now - ago * hour, size: Math.round(mb * 1048576) });
  return [r('Autosave 1', 'temp', 0.2, 41.3), r('Autosave 2', 'temp', 3, 38.9), r('Autosave 3', 'temp', 26, 12.4),
    r('Best lap, L-S2', null, 50, 22.7), r('Race vs 7 AI, TH', null, 120, 96.1), r('Round 1', 'league', 400, 64.0)];
}
// the Content page's answers: the made-up cars and tracks above, others beside them, one of each with a fault, and a dozen screenshots
const SCREENS = 'C:\\Users\\player\\Documents\\Assetto Corsa\\screens';
function contentData() {
  const d = scanData(), hues = ['#1557D9', '#FF2D87', '#FFC21A'], cars = new Map(), tracks = new Map();
  const car = (id, name, kind, skins, trouble = null) => cars.set(id, { id, path: `${ROOT}\\cars\\${id}`, name, brand: kind === 't180' ? 'T-180' : 'Maker', class: 'race', year: '2020', country: null, author: 'an author', version: '1.0', description: 'A car made up for this picture.<br>It has two lines.',
    figures: trouble ? [] : [['Power', '900 bhp'], ['Torque', '1200 Nm'], ['Weight', '980 kg'], ['Top speed', '640 km/h']], kind, trouble, skins });
  d.cars.forEach((c, i) => car(c.id, c.name, 't180', c.skins.map((s, n) => ({ id: s.id, name: s.name, number: String(n + 1), driver: 'A driver', team: null, preview: s.preview || null, livery: pictureAt(`${ROOT}\\cars\\${c.id}\\skins\\${s.id}\\livery.png`, () => still(64, 64, '', hues[(i + n) % 3])) }))));
  for (let i = 1; i <= 40; i++) car(`other_car_${i}`, `Another car ${i}`, 'other', [{ id: 'one', name: 'One', number: null, driver: null, team: null, preview: null, livery: null }]);
  car('empty_folder', null, 'other', [], 'Its folder is empty.');
  const track = (t, kind, ours, trouble = null) => tracks.set(t.id, { id: t.id, path: `${ROOT}\\tracks\\${t.id}`, name: t.name, country: null, author: 'an author', version: null, kind, ours, trouble,
    layouts: (t.layouts || []).map((l) => ({ id: l.id || '', name: l.name, description: 'A track made up for this picture.', figures: [['Length', '4200'], ['Pit boxes', String(l.pitboxes || 4)]], preview: t.preview || null, outline: l.outline || null, trouble: null })) });
  d.tracks.forEach((t) => track(t, 't180', false)); track({ id: 't180b_first_lap', name: 'First lap', layouts: [{ id: '', name: 'First lap', pitboxes: 8 }] }, 't180', true);
  for (let i = 1; i <= 12; i++) track({ id: `other_track_${i}`, name: `Another track ${i}`, layouts: [{ id: '', name: `Another track ${i}` }] }, 'other', false);
  track({ id: 'bare', name: null }, 'other', false, 'Its 3D model is missing.');
  const row = (x) => ({ id: x.id, name: x.name, brand: x.brand, kind: x.kind, ours: x.ours, layouts: x.layouts && x.layouts.length, trouble: x.trouble });
  const shots = Array.from({ length: 12 }, (_, i) => ({ name: `Screenshot_${i + 1}`, category: null, mtime: Date.now() - i * 864e5, size: 1.6e6, path: pictureAt(`${SCREENS}\\Screenshot_${i + 1}.jpg`, () => still(960, 540, `Screenshot ${i + 1}`, hues[i % 3])) }));
  return { cars, tracks, shots, list: { cars: [...cars.values()].map(row), tracks: [...tracks.values()].map(row) } };
}
const RESULT = {
  track: 'l_s2-full', number_of_sessions: 1,
  players: [{ name: 'Driver', car: 't180_car_a', skin: 'skin_1' }],
  sessions: [{ event: 0, name: 'Quick Race', type: 3, lapsCount: 5, duration: 0, lapstotal: [5],
    laps: [{ lap: 0, car: 0, time: 98204, cuts: 0 }, { lap: 1, car: 0, time: 96911, cuts: 0 }, { lap: 2, car: 0, time: 95002, cuts: 2 }],
    bestLaps: [{ car: 0, time: 96911, lap: 1 }] }],
  extras: [{ name: 'bestlap', time: 96911 }],
};
let made = 0;   // the stand-in worlds made (L329)
window.T180HomeDemo = function demo(scenario) {
  let reads = 0, out = false, cmGiven = false, content = null; const textures = new Map(), worn = {};
  let replays = new URL(location.href).searchParams.get('replays') === 'none' ? [] : replayFolder();
  const replayAt = (p) => { const r = replays.find((x) => x.path === p); if (!r) throw new Error(`refused: ${p} is not in AC's replay folder or one folder inside it`); return r; };
  const missing = (cmd) => Promise.reject(new Error(`command ${cmd} not found`));
  const later = (v, ms = 250) => new Promise((r) => setTimeout(() => r(v), ms));
  return {
    invoke(cmd, args, o) {
      if (scenario === 'nonative') return missing(cmd);
      // THE TEXTURES (src-tauri/src/textures.rs), in memory: kept while the page is open
      if (cmd === 'list_tracks') return later(['eq-L-S1', 'eq-TH'], 20);
      if (cmd === 'textures_list') return later([...textures].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, t]) => ({ name, saved_at: t.at, size: t.bytes.length })), 20);
      if (cmd === 'texture_read') return textures.has(args.name) ? later(textures.get(args.name).bytes.slice().buffer, 20) : Promise.reject(new Error(`there is no texture named "${args.name}"`));
      if (cmd === 'texture_save') { const h = o.headers, name = h['T180-Name']; if (textures.has(name) && h['T180-Replace'] !== '1') return Promise.reject(new Error(`a texture named "${name}" already exists`)); textures.set(name, { bytes: args.slice(), at: Date.now() }); return later(null, 20); }
      if (cmd === 'texture_rename') { if (textures.has(args.to)) return Promise.reject(new Error(`a texture named "${args.to}" already exists`)); textures.set(args.to, textures.get(args.from)); textures.delete(args.from); for (const t of Object.keys(worn)) if (worn[t] === args.from) worn[t] = args.to; return later(null, 20); }
      if (cmd === 'texture_remove') { textures.delete(args.name); return later(null, 20); }
      if (cmd === 'textures_on_tracks') return later({ ...worn }, 20);
      if (cmd === 'texture_put_on') { if (args.name) worn[args.track] = args.name; else delete worn[args.track]; return later(null, 20); }
      if (cmd === 'home_scan') {
        if (scenario === 'noac') return later({ ac_root: null, cars: [], tracks: [] }, 900);
        const d = scanData(); if (['drivers', 'noline', 'rough'].includes(scenario)) for (const c of d.cars) c.driver = true;   // as if each had a driver of ours: the grid as it is then
        if (scenario === 'nocm' && !cmGiven) return later({ ...d, cm_found: false }, 900);
        return later(scenario === 'notracks' ? { ...d, tracks: [] } : d, 900);
      }
      if (cmd === 'home_image') {
        const draw = args && PICTURES.get(args.path);
        return draw ? later(draw(), 120) : Promise.reject(new Error('no such picture'));
      }
      if (cmd === 'home_stats') return later({ best: { ms: 96911, car: args && args.car, source: 'Content Manager' }, track_best: { ms: 95002, car: 't180_car_b', source: 'Assetto Corsa' }, driven_car_m: 412300, driven_track_m: 96100, notes: [] });
      if (cmd === 'race_look') return later(scenario === 'noline' ? { ok: false, why: 'This track has no driving line, so opponents would have nothing to follow.', notes: [] } : { ok: true, why: null, notes: scenario === 'rough' ? ['There is a gap in the road here.', 'This road goes up a wall or overhead.'] : [] }, 60);
      if (cmd === 'music_folder' || cmd === 'music_pick') return later({ folder: 'D:\\Music\\Mine', base: '', files: ['First light.flac', 'Long way round.mp3', 'Salt.wav'], skipped: [], why: null });
      if (cmd === 'home_media') return later({ replays: new Array(7).fill({ name: 'r' }), screenshots: (content = content || contentData()).shots });
      if (cmd.startsWith('content_')) {
        content = content || contentData();
        if (cmd === 'content_list') return later(content.list, 120);
        if (cmd === 'content_picture') { const draw = PICTURES.get(args.path); return draw ? fetch(draw()).then((r) => r.arrayBuffer()) : Promise.reject(new Error('no such picture')); }
        const one = (cmd === 'content_car' ? content.cars : content.tracks).get(args.id); return one ? later(one, 20) : Promise.reject(new Error(`${args.id} is no longer installed`));
      }
      if (cmd === 'list_tracks') return later(['eq-First lap', 'eq-Other']);
      if (cmd === 'replays_list') return later(replays.map((r) => ({ ...r })), 200);
      if (cmd.startsWith('replay_')) {
        try {
          const r = replayAt(args && args.path);
          if (cmd === 'replay_play') return scenario === 'nocm' && !cmGiven ? later(null, 200).then(() => { throw new Error('Content Manager was not found: the hub hands a replay to Content Manager to play'); }) : later(null, 300);
          if (cmd === 'replay_show') return later(null, 100);
          if (cmd === 'replay_delete') { replays = replays.filter((x) => x !== r); return later(null, 600); }
          const dir = cmd === 'replay_keep' ? REPLAY_DIR : r.path.slice(0, r.path.lastIndexOf('\\'));
          if (cmd === 'replay_keep' && r.category !== 'temp') throw new Error(`refused: ${r.path} is not an autosave`);
          const name = cmd === 'replay_keep' ? r.name : String(args.name || '').trim().replace(/\.acreplay$/i, '');
          if (!name) throw new Error('refused: a replay needs a name');
          if (/[[\]<>:"/\\|?*]/.test(name)) throw new Error(`refused: a replay's name cannot hold that character`);
          const to = `${dir}\\${name}.acreplay`;
          if (to.toLowerCase() !== r.path.toLowerCase() && replays.some((x) => x.path.toLowerCase() === to.toLowerCase())) throw new Error(`refused: a replay named ${name}.acreplay is already there; nothing was moved`);
          Object.assign(r, { name, path: to, category: cmd === 'replay_keep' ? null : r.category });
          return later(to, 300);
        } catch (e) { return later(null, 150).then(() => { throw e; }); }
      }
      if (cmd === 'launch_race') {
        if (scenario === 'nocm' && !cmGiven) return later({ ok: false, kind: 'cm_not_found', message: 'Content Manager.exe was not found in the places the hub looks' }, 300);
        out = true; reads = 0; return later({ ok: true }, 300);
      }
      if (cmd === 'set_cm_path') {
        const path = String((args && args.path) || '');
        if (!/(^|[\\/])content manager\.exe$/i.test(path)) return Promise.reject(new Error(`${path} is not a Content Manager.exe that exists`));
        cmGiven = true; return later(path, 150);
      }
      if (cmd === 'launch_result') {
        if (!out) return later({ state: 'none', result: null });
        reads += 1;
        if (scenario === 'noresult' && reads >= 2) return later({ state: 'none', result: null });
        if (scenario === 'ok' && reads >= 2) { out = false; return later({ state: 'done', result: RESULT }); }
        return later({ state: 'waiting', result: null });
      }
      return missing(cmd);
    },
    // page.js's world contract (T180World.create(slot, ...) -> { ready, show }), standing in for A's: a time in ms, 'never' or 'fail'; `shows` keeps
    // every word the page gave show(on) (L322: the world pauses under a mode), for the headless rows to read
    world(kind) {
      const ms = Number(kind);
      if (kind !== 'never' && kind !== 'fail' && !(Number.isFinite(ms) && ms >= 0)) throw new Error(`DEMO_WORLD: world=<ms>, never or fail, not ${kind}`);
      return { create: () => ({ ready: kind === 'never' ? new Promise(() => {}) : kind === 'fail' ? later(null, 300).then(() => { throw new Error('the stand-in world failed, as asked'); }) : later(true, ms),
        shows: [], show(on) { this.shows.push(!!on); }, id: ++made, disposed: false, dispose() { this.disposed = true; } }) };   // id and dispose (L329): the race mode releases a world and starts another
    },
  };
};
})();
