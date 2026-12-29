// home-drive.test.js: node --test app/test/home-drive.test.js. The hub's Drive mode (app/home/drive/session.js, L318 C, D707) on the real Home
// (app/home/controller.js), the native commands mocked at the boundary: A's home_scan, B's launch_race, E's home_stats and settings_cm_values.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { createHomeController } = require('../home/controller.js');
const D = require('../home/drive/session.js');

const SCAN = {
  ac_root: 'C:\\AC',
  cars: [{ id: 't180_a', name: 'Car A', skins: ['red', 'blue'] }, { id: 't180_b', name: 'Car B', skins: ['s1'] }],
  tracks: [{ id: 'ts1', name: 'L-S1', layouts: [{ id: null, name: 'L-S1', pitboxes: 12 }] }, { id: 'ts2', name: 'L-S2', layouts: [{ id: 'full', name: 'Full', pitboxes: 8 }] }],
};
function mock(answers = {}) {
  const calls = [];
  const invoke = async (cmd, args) => {
    calls.push([cmd, args]);
    const a = answers[cmd];
    if (a === undefined) {
      if (cmd === 'home_scan') return SCAN;
      if (cmd === 'home_media') return { replays: [], screenshots: [] };
      if (cmd === 'launch_race') return { ok: true };
      throw new Error(`command ${cmd} not found`);
    }
    if (a instanceof Error) throw a;
    return typeof a === 'function' ? a(args, calls) : a;
  };
  return { invoke, calls, sent: () => calls.filter(([c]) => c === 'launch_race').map(([, a]) => a.spec) };
}
function memStore(init = {}) { const m = new Map(Object.entries(init)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; }
async function setup({ answers, store = memStore(), cmQuickDrive = null } = {}) {
  const m = mock(answers), home = createHomeController({ invoke: m.invoke, store });
  await home.scan();
  const d = D.createDriveSession({ home, invoke: m.invoke, store, cmQuickDrive });
  return { m, home, d, store };
}
// E's reader's shape (app/home/settings/controller.js cmQuickDrive on e-l318-settings 5bdbbd7): only the fields this mode reads
const cmQuickDrive = (text) => { try { const j = JSON.parse(text); return { temperature: j.Temperature, customRoadTemperature: j.crt === true, roadTemperature: j.crtv }; } catch (e) { return null; } };

test('the spec carries every kept control as launch.rs names it, at launch.rs\'s defaults, over the Home\'s choice', async () => {
  const { d, home } = await setup();
  home.setMode('race');
  const s = d.spec();
  assert.deepEqual([s.car, s.track, s.session], ['t180_a', 'ts1', 'race']);
  assert.deepEqual({ trackState: s.trackState, airTemp: s.airTemp, roadTempCustom: s.roadTempCustom, roadTemp: s.roadTemp, windMin: s.windMin, windMax: s.windMax,
    windDirection: s.windDirection, penalties: s.penalties, ghost: s.ghost, ghostNoRecord: s.ghostNoRecord, ghostAdvantage: s.ghostAdvantage, ballast: s.ballast,
    restrictor: s.restrictor, fuelRate: s.fuelRate, tyreWear: s.tyreWear, aiLevel: s.aiLevel, aiLevelMin: s.aiLevelMin },
  { trackState: 'green', airTemp: 0, roadTempCustom: true, roadTemp: 36, windMin: 0, windMax: 0, windDirection: 0, penalties: true, ghost: true, ghostNoRecord: false,
    ghostAdvantage: 0.5, ballast: 0, restrictor: 0, fuelRate: 1, tyreWear: 1, aiLevel: 95, aiLevelMin: 85 });
  assert.ok(!('untimed' in s), 'the hub\'s own switch is not a RaceSpec field');
  assert.equal(D.TRACK_STATE_DEFAULT, 'green', 'F1 is one constant, open');
});

test('a practice with no length goes as 0 minutes (CM\'s untimed); a timed one as its minutes; other sessions keep the Home\'s', async () => {
  const { d, home } = await setup();
  home.setMode('practice'); home.setMinutes(25);
  assert.equal(d.spec().minutes, 0);
  d.set('untimed', false);
  assert.equal(d.spec().minutes, 25);
  d.set('untimed', true); home.setMode('race');
  assert.equal(d.spec().minutes, undefined, 'a race sends no minutes');
  assert.equal(d.spec().laps, home.state.race.laps);
});

test('the temperatures top out at his ruled 36 and 60 °C (N1), in whole degrees; under 0 is 0', async () => {
  const { d } = await setup();
  assert.deepEqual([D.AIR_TOP, D.ROAD_TOP], [36, 60]);
  d.set('airTemp', 50); d.set('roadTemp', 99);
  assert.deepEqual([d.state.opts.airTemp, d.state.opts.roadTemp], [36, 60]);
  d.set('airTemp', 21.6); d.set('roadTemp', -4);
  assert.deepEqual([d.state.opts.airTemp, d.state.opts.roadTemp], [22, 0]);
});

test('fuel usage and tyre wear step by 0.01 inside launch.rs\'s 0-50 and 0-5 (F8)', async () => {
  const { d } = await setup();
  d.set('fuelRate', 0.024); d.set('tyreWear', 1.236);
  assert.deepEqual([d.state.opts.fuelRate, d.state.opts.tyreWear], [0.02, 1.24]);
  d.set('fuelRate', 80); d.set('tyreWear', 9);
  assert.deepEqual([d.state.opts.fuelRate, d.state.opts.tyreWear], [50, 5]);
});

test('a value that is not one leaves the field as it was: text, NaN, null, an empty field, a yes/no for a number, an unknown track state', async () => {
  const { d } = await setup();
  for (const bad of ['x', NaN, null, '', undefined, true]) d.set('ballast', bad);
  assert.equal(d.state.opts.ballast, 0);
  d.set('trackState', 'wet'); d.set('penalties', 'yes');
  assert.deepEqual([d.state.opts.trackState, d.state.opts.penalties], ['green', true]);
  assert.equal(d.set('nope', 3), d.state, 'an unknown field changes nothing');
});

test('the opponents\' range: a weakest above the strongest pushes the strongest up, a strongest under the weakest pushes the weakest down (F7); both stay in 70-100', async () => {
  const { d, home } = await setup();
  d.setAiLevel(90); d.setAiLevelMin(80);
  d.setAiLevelMin(96);
  assert.deepEqual([d.state.opts.aiLevelMin, home.state.race.aiLevel], [96, 96]);
  d.setAiLevel(75);
  assert.deepEqual([d.state.opts.aiLevelMin, home.state.race.aiLevel], [75, 75]);
  d.setAiLevelMin(10); d.setAiLevel(130);
  assert.deepEqual([d.state.opts.aiLevelMin, home.state.race.aiLevel], [70, 100]);
});

test('the wind range moves together: a from above the to raises the to, a to under the from lowers the from', async () => {
  const { d } = await setup();
  d.set('windMin', 12.34);
  assert.deepEqual([d.state.opts.windMin, d.state.opts.windMax], [12.3, 12.3]);
  d.set('windMax', 20); d.set('windMax', 5);
  assert.deepEqual([d.state.opts.windMin, d.state.opts.windMax], [5, 5]);
  d.set('windDirection', 400);
  assert.equal(d.state.opts.windDirection, 359);
});

test('the grid shows each AI at the level launch.rs gives it: strongest first, down to the weakest, halves to even; one level when the ends meet', async () => {
  assert.deepEqual(D.aiLevels(5, 85, 95), [95, 93, 90, 87, 85]);
  assert.deepEqual(D.aiLevels(1, 70, 100), [100]);
  assert.deepEqual(D.aiLevels(3, 90, 90), [90, 90, 90]);
  assert.deepEqual(D.aiLevels(0, 70, 100), []);
  const { d, home } = await setup();
  home.setMode('race'); home.setAi(5); d.setAiLevel(95); d.setAiLevelMin(85);
  const g = d.grid();
  assert.deepEqual(g.map((x) => x.level), [95, 93, 90, 87, 85, null]);
  assert.equal(g[5].you, true);
});

test('DRIVE sends the whole spec on the Home\'s one launch path, and the Home waits for its result', async () => {
  const { d, m, home } = await setup();
  home.setMode('hotlap'); d.set('ghostAdvantage', 1.25); d.set('trackState', 'optimum'); d.set('fuelRate', 0.02);
  const l = await d.drive();
  assert.equal(l.status, 'waiting');
  const s = m.sent()[0];
  assert.deepEqual([s.session, s.ghostAdvantage, s.trackState, s.fuelRate, s.aiCount], ['hotlap', 1.3, 'optimum', 0.02, 0]);
});

test('the choices are kept: a new session reads them back; a saved value out of range comes back inside it', async () => {
  const store = memStore();
  const a = await setup({ store });
  a.d.set('ballast', 150); a.d.set('trackState', 'fast'); a.d.set('tyreWear', 0.5);
  const b = await setup({ store });
  assert.deepEqual([b.d.state.opts.ballast, b.d.state.opts.trackState, b.d.state.opts.tyreWear], [150, 'fast', 0.5]);
  const c = await setup({ store: memStore({ [D.STORE_KEY]: JSON.stringify({ airTemp: 70, restrictor: -3, windMin: 9, windMax: 2 }) }) });
  assert.deepEqual([c.d.state.opts.airTemp, c.d.state.opts.restrictor, c.d.state.opts.windMin, c.d.state.opts.windMax], [36, 0, 2, 2]);
  const e = await setup({ store: memStore({ [D.STORE_KEY]: '{not json' }) });
  assert.equal(e.d.state.opts.ballast, 0, 'an unreadable store is the defaults');
});

test('the four stats come from home_stats for the current choice, and an answer for an older choice is dropped', async () => {
  let release;
  const slow = new Promise((r) => { release = r; });
  const { d, home, m } = await setup({ answers: { home_stats: (a) => (a.car === 't180_a' ? slow : { best: { ms: 91234, car: 't180_b', source: 'ac' }, track_best: null, driven_car_m: 12500, driven_track_m: null, notes: ['no CM lap times'] }) } });
  const first = d.loadStats();
  home.selectCar('t180_b');
  await d.loadStats();
  release({ best: { ms: 1, car: 't180_a', source: 'ac' } });
  await first;
  assert.deepEqual(m.calls.filter(([c]) => c === 'home_stats').map(([, a]) => a), [{ car: 't180_a', track: 'ts1', layout: null }, { car: 't180_b', track: 'ts1', layout: null }]);
  const st = d.state.stats;
  assert.deepEqual([st.status, st.best.ms, st.trackBest, st.drivenCar, st.drivenTrack, st.notes], ['done', 91234, null, 12500, null, ['no CM lap times']]);
});

test('stats that cannot be read are said as such, never thrown: no command in this build, or no choice', async () => {
  const { d } = await setup();
  await d.loadStats();
  assert.equal(d.state.stats.status, 'error');
  assert.match(d.state.stats.error, /home_stats not found/);
  const n = await setup({ answers: { home_scan: { ac_root: null, cars: [], tracks: [] } } });
  await n.d.loadStats();
  assert.equal(n.d.state.stats.status, 'idle');
});

test('his CM\'s air and road temperature become the defaults when the hub has none saved, read only and not saved as the hub\'s own', async () => {
  const cm = JSON.stringify({ Temperature: 18.4, crt: true, crtv: 41.0, Time: 41438 });
  const store = memStore();
  const { d, m } = await setup({ store, cmQuickDrive, answers: { settings_cm_values: { __QuickDrive_Main: cm } } });
  await d.seedFromCm();
  assert.deepEqual([d.state.cm.status, d.state.opts.airTemp, d.state.opts.roadTempCustom, d.state.opts.roadTemp], ['done', 18, true, 41]);
  assert.deepEqual(m.calls.find(([c]) => c === 'settings_cm_values')[1], { keys: ['__QuickDrive_Main'] });
  assert.equal(store.m.has(D.STORE_KEY), false, 'CM\'s values are not written as the hub\'s');
});

test('his CM\'s temperatures do not replace the hub\'s own, and a CM over the hub\'s tops comes in at the top', async () => {
  const cm = JSON.stringify({ Temperature: 50, crt: true, crtv: 110 });
  const own = await setup({ store: memStore({ [D.STORE_KEY]: JSON.stringify({ airTemp: 12 }) }), cmQuickDrive, answers: { settings_cm_values: { __QuickDrive_Main: cm } } });
  await own.d.seedFromCm();
  assert.deepEqual([own.d.state.cm.status, own.d.state.opts.airTemp], ['skipped', 12]);
  assert.equal(own.m.calls.filter(([c]) => c === 'settings_cm_values').length, 0, 'CM is not read at all when the hub has its own');
  const top = await setup({ cmQuickDrive, answers: { settings_cm_values: { __QuickDrive_Main: cm } } });
  await top.d.seedFromCm();
  assert.deepEqual([top.d.state.opts.airTemp, top.d.state.opts.roadTemp], [36, 60]);
});

test('his CM not read: no reader in this build, the command failing, or CM with no Quick Drive saved; the defaults stand and the reason is kept', async () => {
  const a = await setup();
  await a.d.seedFromCm();
  assert.equal(a.d.state.cm.status, 'unavailable');
  const b = await setup({ cmQuickDrive, answers: { settings_cm_values: new Error('CM data folder not found') } });
  await b.d.seedFromCm();
  assert.deepEqual([b.d.state.cm.status, b.d.state.cm.error, b.d.state.opts.airTemp], ['error', 'CM data folder not found', 0]);
  const c = await setup({ cmQuickDrive, answers: { settings_cm_values: {} } });
  await c.d.seedFromCm();
  assert.equal(c.d.state.cm.status, 'none');
});

test('a preset is the hub\'s own format and brings the whole choice back: car, track, session and every kept control', async () => {
  const { d, home } = await setup();
  home.selectCar('t180_b'); home.selectTrack('ts2'); home.setMode('race'); home.setLaps(12); home.setTime('16:30');
  d.set('trackState', 'slow'); d.set('tyreWear', 2.5); d.setAiLevel(88); d.setAiLevelMin(72);
  const p = d.preset('Night race');
  assert.deepEqual([p.format, p.version, p.name, p.car, p.track, p.layout, p.mode, p.laps], ['t180-hub-drive-preset', 1, 'Night race', 't180_b', 'ts2', 'full', 'race', 12]);
  const back = JSON.parse(JSON.stringify(p));
  home.selectCar('t180_a'); home.selectTrack('ts1'); home.setMode('practice'); d.set('trackState', 'green'); d.set('tyreWear', 1); d.setAiLevel(100);
  assert.deepEqual(d.applyPreset(back), { ok: true, skipped: [] });
  assert.deepEqual([home.state.choice.car, home.state.choice.track, home.state.race.mode, home.state.race.laps, home.state.race.time], ['t180_b', 'ts2', 'race', 12, '16:30']);
  assert.deepEqual([d.state.opts.trackState, d.state.opts.tyreWear, home.state.race.aiLevel, d.state.opts.aiLevelMin], ['slow', 2.5, 88, 72]);
});

test('a preset naming a car or track not installed applies the rest and says what it skipped; a value out of range comes in clamped', async () => {
  const { d, home } = await setup();
  const p = { ...d.preset('x'), car: 't180_gone', track: 'nowhere', ballast: 999, trackState: 'wet' };
  const r = d.applyPreset(p);
  assert.equal(r.ok, true);
  assert.deepEqual(r.skipped, ['the car t180_gone is not installed', 'the track nowhere is not installed', 'trackState "wet" is not a value it takes']);
  assert.deepEqual([home.state.choice.car, d.state.opts.ballast, d.state.opts.trackState], ['t180_a', 200, 'green']);
});

test('what is not a preset is refused with its reason and changes nothing: another format, another version, not JSON, too big, not an object', async () => {
  const { d } = await setup();
  d.set('ballast', 40);
  assert.deepEqual(d.applyPreset({ format: 'cm', version: 1 }), { ok: false, error: 'not a T-180 hub preset' });
  assert.match(d.applyPreset({ format: D.PRESET_FORMAT, version: 2 }).error, /version 2/);
  assert.deepEqual(d.readPresetText('{oops'), { ok: false, error: 'the file is not a preset (not JSON)' });
  assert.match(d.readPresetText(' '.repeat(70000)).error, /bytes; a preset is under/);
  assert.equal(d.applyPreset([1]).ok, false);
  assert.equal(d.applyPreset(null).ok, false);
  assert.equal(d.state.opts.ballast, 40);
});

test('presets are kept in the hub\'s list by name: the same name replaces, a nameless one is refused, delete removes; the list survives a restart', async () => {
  const store = memStore();
  const { d } = await setup({ store });
  assert.equal(d.savePreset('  ').ok, false);
  d.savePreset('A'); d.set('ballast', 10); d.savePreset('B'); d.set('ballast', 20); d.savePreset('A');
  assert.deepEqual(d.state.presets.map((p) => [p.name, p.ballast]), [['A', 20], ['B', 10]]);
  assert.equal(d.deletePreset('B').ok, true);
  assert.equal(d.deletePreset('B').ok, false);
  const again = await setup({ store });
  assert.deepEqual(again.d.state.presets.map((p) => p.name), ['A']);
});

test('a preset\'s file has a name Windows takes and the preset\'s own text, which reads back', async () => {
  const { d } = await setup();
  const f = d.presetFile('Race: L-S2 / night?');
  assert.equal(f.filename, 'Race_ L-S2 _ night_.t180preset.json');
  assert.deepEqual(d.readPresetText(f.text), { ok: true, skipped: [] });
  assert.equal(d.presetFile('').filename, 'preset.t180preset.json');
});

test('the session needs the Home and invoke, said by name', () => {
  assert.throws(() => D.createDriveSession({ invoke: () => null }), /DRIVE_HOME/);
  assert.throws(() => D.createDriveSession({ home: createHomeController({ invoke: async () => null }) }), /DRIVE_INVOKE/);
});

test('the Drive mode\'s files load only the app\'s own scripts and name no native command but the ones E and B wrote', () => {
  const dir = path.join(__dirname, '..', 'home', 'drive');
  const js = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  const cmds = new Set([...js.matchAll(/invoke\(\s*'([a-z_]+)'/g)].map((m) => m[1]));
  assert.deepEqual([...cmds].sort(), ['home_stats', 'race_look', 'settings_cm_values', 'skin_delete', 'skin_kept']);   // (a skin made in Paint is deleted from the car's list)
  assert.ok(!/require\(|import\s/.test(js.replace(/\/\/[^\n]*/g, '')), 'no module system in the page\'s scripts');
});

test('a skin that is deleted leaves its car\'s list, and the chosen one gives way to the first', async () => {
  const { home } = await setup(); home.selectCar('t180_a'); home.selectSkin('blue');
  home.removeSkin('t180_b', 'blue'); assert.equal(home.state.choice.skin, 'blue', 'another car\'s');
  home.removeSkin('t180_a', 'blue'); assert.deepEqual(home.car().skins.map((s) => s.id), ['red']); assert.equal(home.state.choice.skin, 'red');
});
