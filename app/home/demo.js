// app/home/demo.js: stand-in answers for the hub's six native commands, used ONLY outside the app (no window.__TAURI__) and only when the address
// asks for one: app/home/index.html?demo=<scenario>. For the headless pictures of each state; the app itself never reaches this file's data.
// Placeholders only: track labels, no car or track names, no art (each still is drawn here: flat bands and its own words).
//   ok        T-180 cars and tracks found; DRIVE hands over and the result comes back on the second read
//   waiting   as ok, but the result never comes (the page must say it is waiting, not racing)
//   noresult  as ok, but the native side then holds no race
//   nocm      as ok, but home_scan says cm_found: false (L320) and launch_race answers cm_not_found, until set_cm_path is given a path ending
//             in Content Manager.exe (any other is refused in launch.rs's words)
//   noac      home_scan finds no Assetto Corsa
//   notracks  Assetto Corsa found, T-180 cars, no T-180 track
//   nonative  every command missing, as in a build before the native side lands
// home_stats answers in every scenario but nonative (placeholder laps and distances). And a stand-in WORLD (L319), for the intro's pictures and checks:
// &world=<ms> is ready after that long, &world=never never is, &world=fail fails; it draws nothing (the slot shows its placeholder either way).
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
function scanData() {
  const hues = ['#1557D9', '#FF2D87', '#FFC21A'];
  const cars = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((x, i) => ({
    id: `t180_car_${x.toLowerCase()}`, name: `T-180, car ${x}`, brand: 'T-180',
    skins: [1, 2, 3].map((n) => ({ id: `skin_${n}`, name: `Skin ${n}`, preview: pictureAt(`${ROOT}\\cars\\t180_car_${x.toLowerCase()}\\skins\\skin_${n}\\preview.jpg`, () => still(960, 540, `Still: car ${x}, skin ${n}`, hues[(i + n) % 3])) })),
  }));
  const tracks = [
    { id: 'f1', name: 'F1', layouts: [{ id: null, name: 'F1', pitboxes: 10 }], flat: true },   // sorts first; its preview is a flat backdrop
    { id: 'l_s1', name: 'L-S1', layouts: [{ id: null, name: 'L-S1', pitboxes: 12 }] },
    { id: 'l_s2', name: 'L-S2', layouts: [{ id: 'full', name: 'Full', pitboxes: 16 }, { id: 'short', name: 'Short', pitboxes: 8 }] },
    { id: 'n2_3', name: 'N2-3', layouts: [] },
    { id: 'th', name: 'TH', layouts: [{ id: null, name: 'TH', pitboxes: 20 }] },
  ].map((t, i) => ({ ...t, preview: pictureAt(`${ROOT}\\tracks\\${t.id}\\ui\\preview.png`, () => (t.flat ? flat(355, 200) : still(960, 540, `Preview: ${t.name}`, hues[i % 3]))) }));
  return { ac_root: 'C:\\Games\\assettocorsa', cars, tracks };
}
const RESULT = {
  track: 'l_s2-full', number_of_sessions: 1,
  players: [{ name: 'Driver', car: 't180_car_a', skin: 'skin_1' }],
  sessions: [{ event: 0, name: 'Quick Race', type: 3, lapsCount: 5, duration: 0, lapstotal: [5],
    laps: [{ lap: 0, car: 0, time: 98204, cuts: 0 }, { lap: 1, car: 0, time: 96911, cuts: 0 }, { lap: 2, car: 0, time: 95002, cuts: 2 }],
    bestLaps: [{ car: 0, time: 96911, lap: 1 }] }],
  extras: [{ name: 'bestlap', time: 96911 }],
};
window.T180HomeDemo = function demo(scenario) {
  let reads = 0, out = false, cmGiven = false;
  const missing = (cmd) => Promise.reject(new Error(`command ${cmd} not found`));
  const later = (v, ms = 250) => new Promise((r) => setTimeout(() => r(v), ms));
  return {
    invoke(cmd, args) {
      if (scenario === 'nonative') return missing(cmd);
      if (cmd === 'home_scan') {
        if (scenario === 'noac') return later({ ac_root: null, cars: [], tracks: [] }, 900);
        const d = scanData();
        if (scenario === 'nocm' && !cmGiven) return later({ ...d, cm_found: false }, 900);
        return later(scenario === 'notracks' ? { ...d, tracks: [] } : d, 900);
      }
      if (cmd === 'home_image') {
        const draw = args && PICTURES.get(args.path);
        return draw ? later(draw(), 120) : Promise.reject(new Error('no such picture'));
      }
      if (cmd === 'home_stats') return later({ best: { ms: 96911, car: args && args.car, source: 'Content Manager' }, track_best: { ms: 95002, car: 't180_car_b', source: 'Assetto Corsa' }, driven_car_m: 412300, driven_track_m: 96100, notes: [] });
      if (cmd === 'home_media') return later({ replays: new Array(7).fill({ name: 'r' }), screenshots: new Array(10).fill({ name: 's' }) });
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
    // page.js's world contract (T180World.create(slot, ...) -> { ready }), standing in for A's: a time in ms, 'never' or 'fail'
    world(kind) {
      const ms = Number(kind);
      if (kind !== 'never' && kind !== 'fail' && !(Number.isFinite(ms) && ms >= 0)) throw new Error(`DEMO_WORLD: world=<ms>, never or fail, not ${kind}`);
      return { create: () => ({ ready: kind === 'never' ? new Promise(() => {}) : kind === 'fail' ? later(null, 300).then(() => { throw new Error('the stand-in world failed, as asked'); }) : later(true, ms) }) };
    },
  };
};
})();
