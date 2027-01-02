// home-controller.test.js: node --test app/test/home-controller.test.js. The hub's Home (app/home/controller.js, L315) driven headless, its five native
// commands mocked at the boundary (home_scan, home_media, home_image from A; launch_race, launch_result from B), with the answers' fields read as optional.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHomeController, pairActives, summarize, lapText, parseTime, STORE_KEY, WEATHERS, WORLDS } = require('../home/controller.js');

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const SCAN = {
  ac_root: 'C:\\AC',
  cars: [
    { id: 't180_b', name: 'Car B', brand: 'T-180', skins: [{ id: 's1', preview: PNG }, { id: 's2', preview: 'C:\\AC\\b\\s2.jpg' }] },
    { id: 't180_a', name: 'Car A', skins: ['red', 'blue'], preview: PNG },
  ],
  tracks: [
    { id: 'ts2', name: 'L-S2', layouts: [{ id: 'full', name: 'Full', pitboxes: 8 }, { id: 'short', name: 'Short', pitboxes: '4' }] },
    { id: 'ts1', name: 'L-S1' },
  ],
};
function mock(answers = {}) {
  const calls = [];
  const invoke = async (cmd, args) => {
    calls.push([cmd, args]);
    const a = answers[cmd];
    if (a === undefined) {
      if (cmd === 'home_scan') return SCAN;
      if (cmd === 'home_media') return { replays: [{}, {}], screenshots: [{}] };
      if (cmd === 'launch_race') return { ok: true };
      if (cmd === 'launch_result') return { state: 'waiting', result: null };
      throw new Error(`command ${cmd} not found`);
    }
    if (a instanceof Error) throw a;
    return typeof a === 'function' ? a(args, calls) : a;
  };
  return { invoke, calls, launched: () => calls.filter(([c]) => c === 'launch_race') };
}
function memStore(init = {}) { const m = new Map(Object.entries(init)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; }
const RACE_OUT = {
  track: 'ts2-full', players: [{ name: 'x', car: 't180_a', skin: 'red' }, { name: 'ai', car: 't180_b' }],
  sessions: [{ name: 'Quick Race', type: 3, lapstotal: [3, 3],
    laps: [{ car: 0, time: 90500, cuts: 0 }, { car: 0, time: 88000, cuts: 1 }, { car: 1, time: 80000, cuts: 0 }],
    bestLaps: [{ car: 1, time: 80000 }, { car: 0, time: 90500 }] }],
  extras: [{ name: 'bestlap', guid: 'g', max: 3, tier: 'x' }],
};

test('a scan reads the cars and tracks, sorted by name, and picks the first of each with its first skin and layout', async () => {
  const m = mock(), h = createHomeController({ invoke: m.invoke });
  await h.scan();
  assert.equal(h.state.scan.acRoot, 'C:\\AC');
  assert.deepEqual(h.state.cars.map((c) => c.id), ['t180_a', 't180_b']);
  assert.deepEqual(h.state.tracks.map((t) => t.name), ['L-S1', 'L-S2']);
  assert.deepEqual(h.state.choice, { car: 't180_a', skin: 'red', track: 'ts1', layout: null });
  assert.deepEqual([h.state.media.replays, h.state.media.screenshots], [2, 1]);
  assert.equal(h.blocked(), null);
});

test('stepCar (L342): right is the car before in the order (it stands to the right on screen), left the one after, round at both ends; one car or a wrong side changes nothing', async () => {
  const three = { ...SCAN, cars: [...SCAN.cars, { id: 't180_c', name: 'Car C', skins: [] }] };
  const h = createHomeController({ invoke: mock({ home_scan: three }).invoke });
  await h.scan();
  const ids = h.state.cars.map((c) => c.id), at = () => h.state.choice.car;
  assert.deepEqual(ids, ['t180_a', 't180_b', 't180_c']);
  h.selectCar(ids[1]);
  h.stepCar('right'); assert.equal(at(), ids[0], 'right: the car before');
  h.stepCar('right'); assert.equal(at(), ids[2], 'right from the first: the last');
  h.stepCar('left'); assert.equal(at(), ids[0], 'left from the last: the first');
  h.stepCar('left'); assert.equal(at(), ids[1], 'left: the car after');
  h.stepCar('up'); assert.equal(at(), ids[1], 'a side that is neither: nothing');
  const one = createHomeController({ invoke: mock({ home_scan: { ...SCAN, cars: [SCAN.cars[0]] } }).invoke });
  await one.scan(); const only = one.state.choice.car;
  one.stepCar('right'); one.stepCar('left'); assert.equal(one.state.choice.car, only, 'one car: nothing');
});

test('no Assetto Corsa: DRIVE is blocked as ac_not_found and launch_race is never called', async () => {
  const m = mock({ home_scan: { ac_root: null, cars: [], tracks: [] } }), h = createHomeController({ invoke: m.invoke });
  await h.scan();
  assert.equal(h.blocked(), 'ac_not_found');
  assert.equal(h.spec(), null);
  await h.drive();
  assert.equal(m.launched().length, 0);
  const n = mock({ home_scan: { ac_root: null, cars: SCAN.cars, tracks: SCAN.tracks } }), g = createHomeController({ invoke: n.invoke });
  await g.scan();
  assert.deepEqual([g.state.cars.length, g.state.tracks.length, g.state.choice.car], [0, 0, null], 'with no AC root nothing listed is offered');
  assert.equal(n.calls.filter(([c]) => c === 'home_media').length, 0, 'no media read without an AC root');
});

test('a scan command that is not there is an error state named no_native, not a throw', async () => {
  const m = mock({ home_scan: new Error('command home_scan not found') }), h = createHomeController({ invoke: m.invoke });
  await h.scan();
  assert.equal(h.state.scan.status, 'error');
  assert.equal(h.state.scan.error.kind, 'no_native');
  assert.equal(h.blocked(), 'scan_failed');
});

test('AC found but no T-180 track: blocked as no_tracks', async () => {
  const m = mock({ home_scan: { ...SCAN, tracks: [] } }), h = createHomeController({ invoke: m.invoke });
  await h.scan();
  assert.equal(h.blocked(), 'no_tracks');
});

test('loose answers are read: no name falls back to the id, duplicates dropped, no layouts is one default layout, a non-data picture is dropped', async () => {
  const m = mock({ home_scan: { ac_root: 'C:\\AC', cars: [{ id: 'x' }, { id: 'x', name: 'dup' }, { name: 'no id' }, null, { id: 'y', preview: 'C:\\pic.jpg', skins: [{}, 'a', 'a'] }], tracks: [{ id: 't', layouts: [] }, { id: 'u', layouts: [{ name: 'only a name' }] }] } });
  const h = createHomeController({ invoke: m.invoke });
  await h.scan();
  assert.deepEqual(h.state.cars.map((c) => [c.id, c.name]), [['x', 'x'], ['y', 'y']]);
  const y = h.state.cars.find((c) => c.id === 'y');
  assert.equal(y.preview, null);
  assert.deepEqual(y.skins.map((s) => s.id), ['a']);
  assert.deepEqual(h.state.tracks.find((t) => t.id === 't').layouts.map((l) => l.id), [null]);
  assert.deepEqual(h.state.tracks.find((t) => t.id === 'u').layouts.map((l) => [l.id, l.name]), [[null, 'only a name']]);
});

test('the saved choice comes back where it still exists, and falls back to the first where it does not', async () => {
  const store = memStore({ [STORE_KEY]: JSON.stringify({ car: 't180_b', skin: 's2', track: 'gone', layout: 'x', mode: 'race', laps: 7 }) });
  const h = createHomeController({ invoke: mock().invoke, store });
  await h.scan();
  assert.deepEqual(h.state.choice, { car: 't180_b', skin: 's2', track: 'ts1', layout: null });
  assert.equal(h.state.race.mode, 'race');
  assert.equal(h.state.race.laps, 7);
});

test('each car wears the skin last picked for it, when one comes back to it and after a restart', async () => {
  const beginner = { id: 'nov', name: 'Beginner', novice: true, skins: ['n1', 'n2'] }, scan = { ...SCAN, cars: [...SCAN.cars, beginner] };
  const store = memStore(), open = async () => { const h = createHomeController({ invoke: mock({ home_scan: scan }).invoke, store }); await h.scan(); return h; };
  const h = await open();
  h.selectCar('t180_a'); h.selectSkin('blue'); h.selectCar('t180_b'); h.selectSkin('s2'); h.selectProto('nov'); h.selectProtoSkin('n2');
  h.selectCar('t180_a'); assert.equal(h.state.choice.skin, 'blue', 'come back to');
  const again = await open();
  assert.deepEqual([again.state.choice.car, again.state.choice.skin], ['t180_a', 'blue']);
  again.selectCar('t180_b'); assert.equal(again.state.choice.skin, 's2', 'a car that was not the last one');
  again.selectProto('nov'); assert.equal(again.driven().skin, 'n2', 'the beginners\' car');
});

test('a skin that is gone gives way to the first, and what was kept unreadably is left out', async () => {
  for (const skins of [{ t180_a: 'gone' }, { t180_a: 7 }, 'x', null, []]) {
    const h = createHomeController({ invoke: mock().invoke, store: memStore({ [STORE_KEY]: JSON.stringify({ car: 't180_b', skin: 's2', skins }) }) });
    await h.scan(); assert.equal(h.state.choice.skin, 's2', 'a choice kept before every car had its own');
    h.selectCar('t180_a'); assert.equal(h.state.choice.skin, 'red');
    h.selectCar('t180_b'); assert.equal(h.state.choice.skin, 's2');
  }
});

test('a choice is kept across starts through the store', async () => {
  const store = memStore();
  const a = createHomeController({ invoke: mock().invoke, store });
  await a.scan(); a.selectTrack('ts2'); a.selectLayout('short'); a.setMode('hotlap'); a.setFx(false);
  const b = createHomeController({ invoke: mock().invoke, store });
  await b.scan();
  assert.deepEqual([b.state.choice.track, b.state.choice.layout, b.state.race.mode, b.state.fx], ['ts2', 'short', 'hotlap', false]);
});

// AMENDED (addendum 5): the spec carries the weather in every session and the AI level in a race, the two RaceSpec fields the r2 layout made live
test('the spec is B\'s RaceSpec: practice carries its minutes, a race its laps, AI and AI level, a hotlap neither; the weather always; unused numbers are left out, never null', async () => {
  const h = createHomeController({ invoke: mock().invoke });
  await h.scan(); h.selectTrack('ts2');
  h.setMode('practice'); h.setMinutes(20); h.setTime('14:30');
  assert.deepEqual(h.spec(), { car: 't180_a', skin: 'red', track: 'ts2', layout: 'full', session: 'practice', aiCount: 0, hour: 14.5, weather: '3_clear', minutes: 20 });
  h.setMode('race'); h.setLaps(3); h.setAi(5); h.setAiLevel(95); h.setWeather('6_mid_clouds');
  assert.deepEqual(h.spec(), { car: 't180_a', skin: 'red', track: 'ts2', layout: 'full', session: 'race', aiCount: 5, hour: 14.5, weather: '6_mid_clouds', laps: 3, aiLevel: 95 });
  h.setMode('hotlap');
  assert.deepEqual(h.spec(), { car: 't180_a', skin: 'red', track: 'ts2', layout: 'full', session: 'hotlap', aiCount: 0, hour: 14.5, weather: '6_mid_clouds' });
  for (const v of Object.values(h.spec())) assert.notEqual(v, null, 'no null: B\'s u32 fields take a number or nothing');
});

test('a track with one layout and a car with no skins send empty strings, as B reads them', async () => {
  const h = createHomeController({ invoke: mock({ home_scan: { ac_root: 'C:\\AC', cars: [{ id: 'c' }], tracks: [{ id: 't', layouts: [{ id: '', name: 'T' }] }] } }).invoke });
  await h.scan();
  assert.deepEqual([h.spec().skin, h.spec().layout], ['', '']);
});

test('the AI count is held under the layout\'s pit boxes less the player\'s, and comes down when a smaller layout is chosen', async () => {
  const h = createHomeController({ invoke: mock().invoke });
  await h.scan(); h.selectTrack('ts2'); h.setMode('race');
  h.setAi(50);
  assert.equal(h.state.race.ai, 7);
  h.selectLayout('short');
  assert.equal(h.state.race.ai, 3);
  h.setAi(0);
  assert.equal(h.state.race.ai, 1);
});

test('time of day snaps to five minutes over the whole day, midnight to 23:55; text that is not a time is ignored', () => {
  assert.equal(parseTime('14:02'), '14:00');
  assert.equal(parseTime('0:00'), '00:00');
  assert.equal(parseTime('7:30'), '07:30');
  assert.equal(parseTime('23:59'), '23:55');
  assert.equal(parseTime('nope'), null);
  assert.equal(parseTime('12:75'), null);
  const h = createHomeController({ invoke: mock().invoke });
  h.setTime('16:33'); assert.equal(h.state.race.time, '16:35');
  h.setTime('x'); assert.equal(h.state.race.time, '16:35');
});

test('DRIVE hands the spec to launch_race and waits; a second DRIVE while waiting calls nothing', async () => {
  const m = mock(), h = createHomeController({ invoke: m.invoke, now: () => 1234 });
  await h.scan();
  const l = await h.drive();
  assert.equal(l.status, 'waiting');
  assert.equal(l.handedAt, 1234);
  assert.deepEqual(m.launched()[0][1], { spec: h.state.launch.spec });
  assert.equal(h.blocked(), 'busy');
  await h.drive();
  assert.equal(m.launched().length, 1);
});

test('Content Manager not found is an error state with its kind (B answers { ok: false, kind, message }); an unknown kind keeps its own message', async () => {
  const a = createHomeController({ invoke: mock({ launch_race: { ok: false, kind: 'cm_not_found', message: 'not on the Desktop' } }).invoke });
  await a.scan();
  assert.deepEqual((await a.drive()).error, { kind: 'cm_not_found', message: 'not on the Desktop' });
  assert.equal(a.blocked(), null, 'an error leaves DRIVE free to try again');
  const b = createHomeController({ invoke: mock({ launch_race: { ok: false, kind: 'ini_write', message: 'disk full' } }).invoke });
  await b.scan();
  assert.deepEqual((await b.drive()).error, { kind: 'ini_write', message: 'disk full' });
  const c = createHomeController({ invoke: mock({ launch_race: new Error('command launch_race not found') }).invoke });
  await c.scan();
  assert.equal((await c.drive()).error.kind, 'no_native');
});

test('while waiting, a result that is not in yet keeps it waiting; a new result ends it and becomes the last result', async () => {
  let answer = { state: 'waiting', result: null };
  const h = createHomeController({ invoke: mock({ launch_result: () => answer }).invoke, now: () => 99 });
  await h.scan(); await h.drive();
  assert.equal((await h.poll()).status, 'waiting');
  answer = { state: 'done', result: RACE_OUT };
  assert.equal((await h.poll()).status, 'done');
  assert.equal(h.state.last.at, 99);
  assert.equal(h.state.last.summary.best, '1:30.500');
  assert.equal(h.blocked(), null);
});

test('the native side holding no race ends the wait as noresult; the race is never shown as still running', async () => {
  const h = createHomeController({ invoke: mock({ launch_result: { state: 'none', result: null } }).invoke });
  await h.scan(); await h.drive();
  assert.equal((await h.poll()).status, 'noresult');
  assert.equal(h.state.last, null);
});

test('stop waiting ends the wait, and a read that comes back after it is not applied', async () => {
  let release;
  const h = createHomeController({ invoke: mock({ launch_result: () => new Promise((r) => { release = r; }) }).invoke });
  await h.scan(); await h.drive();
  const p = h.poll();
  h.stopWaiting();
  release({ state: 'done', result: RACE_OUT });
  await p;
  assert.equal(h.state.launch.status, 'idle');
  assert.equal(h.state.last, null);
});

test('a result is read loosely: the player\'s best clean lap, other cars and cut laps left out, varied extras ignored', () => {
  const s = summarize(RACE_OUT);
  assert.equal(s.car, 't180_a');
  assert.equal(s.track, 'ts2-full');
  assert.deepEqual(s.sessions.map((x) => [x.kind, x.laps, x.best]), [['Race', 3, '1:30.500']]);
  assert.equal(summarize(null), null);
  assert.equal(summarize({ extras: 5 }), null);
  assert.equal(summarize({ players: 'x', sessions: [null, { type: 1, bestLaps: [{ time: 0 }] }] }).sessions[0].best, null);
  assert.equal(lapText(61001), '1:01.001');
  assert.equal(lapText(0), null);
});

test('the racing FX run only when the system does not ask for reduced motion and the hub\'s switch is on', () => {
  const h = createHomeController({ invoke: mock().invoke });
  assert.equal(h.fxOn(false), true);
  assert.equal(h.fxOn(true), false);
  h.setFx(false);
  assert.equal(h.fxOn(false), false);
});

test('how loud the hub\'s cars are starts low, is kept between openings, and stays between 0 and 1', () => {
  const m = new Map(), store = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) }, open = () => createHomeController({ invoke: mock().invoke, store });
  const h = open(); assert.equal(h.state.sound, 0.5); h.setSound(0.6); assert.equal(open().state.sound, 0.6); h.setSound(7); assert.equal(h.state.sound, 1); h.setSound(NaN); assert.equal(h.state.sound, 1); h.setSound(0); assert.equal(open().state.sound, 0);
});

test('the car slot\'s still follows the skin, falls back to the car\'s, and the choice does not depend on it', async () => {
  const h = createHomeController({ invoke: mock().invoke });
  await h.scan();
  h.selectCar('t180_b');
  assert.deepEqual(h.carView(), { car: 't180_b', skin: 's1', still: PNG, stillPath: null });
  h.selectSkin('s2');
  assert.deepEqual(h.carView(), { car: 't180_b', skin: 's2', still: null, stillPath: 'C:\\AC\\b\\s2.jpg' }, 'a picture given as a path is kept as its path');
  h.selectCar('t180_a');
  assert.deepEqual(h.carView(), { car: 't180_a', skin: 'red', still: PNG, stillPath: null }, 'a skin with no still shows the car\'s');
  h.selectSkin('not-a-skin');
  assert.equal(h.state.choice.skin, 'red');
});

test('every change reaches a subscriber; unsubscribing stops it', async () => {
  const h = createHomeController({ invoke: mock().invoke });
  const seen = []; const off = h.subscribe((s) => seen.push(s.scan.status));
  await h.scan();
  assert.ok(seen.includes('scanning') && seen.includes('done'));
  off(); const n = seen.length; h.setMode('race');
  assert.equal(seen.length, n);
  assert.throws(() => createHomeController({}), /HOME_INVOKE/);
});

test('a result\'s track reads as the scan\'s names: track and layout, a bare track, or the text itself when nothing matches', async () => {
  const h = createHomeController({ invoke: mock().invoke });
  await h.scan();
  assert.equal(h.trackLabel('ts2-short'), 'L-S2, Short');
  assert.equal(h.trackLabel('ts1'), 'L-S1');
  assert.equal(h.trackLabel('ts2-gone'), 'L-S2');
  assert.equal(h.trackLabel('other-x'), 'other-x');
  assert.equal(h.trackLabel(null), null);
});

// ---- addendum 5: the r2 layout's live fields (weather, AI level), the grid, and the pictures through A's home_image ----

test('the weather is one of AC\'s own, B\'s 3_clear by default; another id is refused; it is saved with the race', async () => {
  const store = memStore(), h = createHomeController({ invoke: mock().invoke, store });
  assert.equal(h.state.race.weather, '3_clear');
  assert.ok(WEATHERS.some((w) => w.id === '3_clear') && WEATHERS.every((w) => /^\d_[a-z_]+$/.test(w.id)), 'stock folder names');
  h.setWeather('9_storm'); assert.equal(h.state.race.weather, '3_clear', 'not a weather the list holds');
  h.setWeather('2_light_fog');
  const again = createHomeController({ invoke: mock().invoke, store });
  assert.equal(again.state.race.weather, '2_light_fog');
  const bad = createHomeController({ invoke: mock().invoke, store: memStore({ [STORE_KEY]: JSON.stringify({ weather: '../x' }) }) });
  assert.equal(bad.state.race.weather, '3_clear', 'a saved id the list does not hold falls back');
});

// AMENDED, D707 (pane C): the rule changed. launch.rs (b-l318-launch acec523) now refuses a level under 70, CM's floor, and defaults to 95, his CM's
// strongest (handback/p-l318-launch-B_2026-12-09.md §2, §5.1). Was: 90 by default, kept from 60. A level saved under 70 by an older hub is read as 70.
test('the AI level is 95 by default (launch.rs\'s), kept from 70 to 100, and saved; an older saved 60 reads as 70', async () => {
  const store = memStore(), h = createHomeController({ invoke: mock().invoke, store });
  assert.equal(h.state.race.aiLevel, 95);
  h.setAiLevel(120); assert.equal(h.state.race.aiLevel, 100);
  h.setAiLevel(10); assert.equal(h.state.race.aiLevel, 70);
  h.setAiLevel('x'); assert.equal(h.state.race.aiLevel, 70, 'not a number: unchanged');
  h.setAiLevel('87');
  assert.equal(createHomeController({ invoke: mock().invoke, store }).state.race.aiLevel, 87);
  const old = memStore({ [STORE_KEY]: JSON.stringify({ aiLevel: 60 }) });
  assert.equal(createHomeController({ invoke: mock().invoke, store: old }).state.race.aiLevel, 70);
});

test('drive(over) lays the Drive mode\'s fields over the spec and sends them on the one launch path; a non-object is refused', async () => {
  const m = mock(), h = createHomeController({ invoke: m.invoke });
  await h.scan(); h.setMode('practice');
  await h.drive({ minutes: 0, airTemp: 24, trackState: 'fast' });
  const sent = m.launched()[0][1].spec;
  assert.deepEqual([sent.car, sent.session, sent.minutes, sent.airTemp, sent.trackState], ['t180_a', 'practice', 0, 24, 'fast']);
  h.stopWaiting();
  await assert.rejects(h.drive('fast'), /HOME_DRIVE/);
  assert.equal(m.launched().length, 1, 'a refused over sends nothing');
});

test('the grid is B\'s: the AI first, each AI <n> in the player\'s car with its skins in folder order in turn, the player last; none outside a race', async () => {
  const h = createHomeController({ invoke: mock().invoke });
  await h.scan(); h.selectCar('t180_a'); h.selectSkin('red'); h.selectTrack('ts2'); h.selectLayout('short');
  h.setMode('practice'); assert.deepEqual(h.grid(), []);
  h.setMode('race'); h.setAi(9); h.setAiLevel(93);
  const g = h.grid();
  assert.equal(g.length, 4, 'short has 4 pit boxes: 3 AI and you');
  assert.deepEqual(g.map((r) => [r.pos, r.name, r.skin, r.level]), [[1, 'AI 1', 'blue', 93], [2, 'AI 2', 'red', 93], [3, 'AI 3', 'blue', 93], [4, 'You', 'red', null]]);
  assert.ok(g.every((r) => r.car === 'Car A')); assert.equal(g.filter((r) => r.you).length, 1);
});

test('home_image: a path home_scan gave is read once, with { path }, and its data: image kept; a refusal or a missing file is null with its words', async () => {
  const m = mock({ home_image: ({ path }) => { if (/missing/.test(path)) throw new Error('no such picture'); if (/odd/.test(path)) return 'C:\\x.png'; return PNG; } });
  const h = createHomeController({ invoke: m.invoke });
  const reads = () => m.calls.filter(([c]) => c === 'home_image');
  const [a, b] = await Promise.all([h.image('C:\\AC\\b\\s2.jpg'), h.image('C:\\AC\\b\\s2.jpg')]);
  assert.equal(a, PNG); assert.equal(b, PNG);
  assert.deepEqual(reads(), [['home_image', { path: 'C:\\AC\\b\\s2.jpg' }]], 'one read for two asks');
  assert.equal(await h.image('C:\\AC\\b\\s2.jpg'), PNG); assert.equal(reads().length, 1, 'kept');
  assert.equal(await h.image('C:\\AC\\missing.png'), null);
  assert.equal(h.imageError('C:\\AC\\missing.png'), 'no such picture');
  assert.equal(await h.image('C:\\AC\\odd.png'), null, 'an answer that is not a data: image is not drawn');
  assert.equal(await h.image(null), null); assert.equal(await h.image(PNG), null, 'a data: image is not a path');
  assert.equal(reads().length, 3);
});

test('home_image keeps the newest 24 paths: the 25th read lets the oldest go, so it is read again when asked', async () => {
  const m = mock({ home_image: () => PNG }), h = createHomeController({ invoke: m.invoke });
  for (let i = 0; i < 25; i++) await h.image(`C:\\AC\\p${i}.png`);
  await h.image('C:\\AC\\p24.png'); await h.image('C:\\AC\\p0.png');
  assert.equal(m.calls.filter(([c]) => c === 'home_image').length, 26);
});

test('home_image with no native side answers null, never a throw', async () => {
  const h = createHomeController({ invoke: async () => { throw new Error('not running inside the app: no native side'); } });
  assert.equal(await h.image('C:\\AC\\a.png'), null);
  assert.match(h.imageError('C:\\AC\\a.png'), /no native side/);
});

// ---- addendum 9: the first track shown has a real picture (a builder export's preview.png is a flat backdrop) ----
const FLAT = 'data:image/png;base64,FLAT', REAL = 'data:image/png;base64,REAL';
const PICS = { home_scan: { ac_root: 'C:\\AC', cars: [{ id: 'c', skins: ['s'] }], tracks: [
  { id: 'a', name: 'A', layouts: [{ id: '', name: 'A', preview: 'C:\\AC\\a.png' }] },
  { id: 'b', name: 'B', layouts: [{ id: '', name: 'B', preview: 'C:\\AC\\b.png' }] },
  { id: 'c', name: 'C', layouts: [{ id: '', name: 'C', preview: 'C:\\AC\\c.png' }] }] },
  home_image: ({ path }) => (/a\.png$/.test(path) ? FLAT : REAL) };
const shown = async (src) => src === REAL;

test('a track picked by default whose picture is blank gives way to the first track with a real one, which is saved', async () => {
  const store = memStore(), m = mock(PICS), h = createHomeController({ invoke: m.invoke, store });
  await h.scan(); assert.equal(h.state.choice.track, 'a', 'the first by name, before the pictures are read');
  assert.equal(await h.preferShownTrack(shown), 'b');
  assert.equal(h.state.choice.track, 'b');
  assert.deepEqual(m.calls.filter(([c]) => c === 'home_image').map(([, a]) => a.path), ['C:\\AC\\a.png', 'C:\\AC\\b.png'], 'read in order, stopping at the first real one');
  assert.equal(JSON.parse(store.m.get(STORE_KEY)).track, 'b', 'saved, so the next start opens on it');
  assert.equal(await h.preferShownTrack(shown), 'b', 'once only');
});

test('a saved track is kept, blank or not: the walk is only for a track picked by default', async () => {
  const m = mock(PICS), h = createHomeController({ invoke: m.invoke, store: memStore({ [STORE_KEY]: JSON.stringify({ track: 'a' }) }) });
  await h.scan(); assert.equal(await h.preferShownTrack(shown), 'a');
  assert.equal(m.calls.filter(([c]) => c === 'home_image').length, 0, 'no picture read');
  const gone = createHomeController({ invoke: mock(PICS).invoke, store: memStore({ [STORE_KEY]: JSON.stringify({ track: 'removed' }) }) });
  await gone.scan(); assert.equal(await gone.preferShownTrack(shown), 'b', 'a saved track that is gone is a default pick again');
});

test('a track chosen by hand while the pictures are read wins; with no real picture anywhere the first stays', async () => {
  let release; const slow = new Promise((r) => { release = r; });
  const h = createHomeController({ invoke: mock({ ...PICS, home_image: async () => { await slow; return FLAT; } }).invoke });
  await h.scan(); const walk = h.preferShownTrack(shown);
  h.selectTrack('c'); release();
  assert.equal(await walk, 'c'); assert.equal(h.state.choice.track, 'c');
  const none = createHomeController({ invoke: mock({ ...PICS, home_image: () => FLAT }).invoke });
  await none.scan(); assert.equal(await none.preferShownTrack(shown), 'a');
  const broken = createHomeController({ invoke: mock(PICS).invoke });
  await broken.scan(); assert.equal(await broken.preferShownTrack(async () => { throw new Error('no canvas'); }), 'a', 'a check that throws reads as not real');
});

// ---- the round-2 states (L320): Content Manager not found before DRIVE, and the first run ----
test('a scan that says Content Manager was not found blocks DRIVE as cm_not_found, after AC and before the content; one that says nothing does not', async () => {
  const nocm = createHomeController({ invoke: mock({ home_scan: { ...SCAN, cm_found: false } }).invoke });
  await nocm.scan();
  assert.equal(nocm.blocked(), 'cm_not_found');
  assert.equal(nocm.spec(), null);
  const both = createHomeController({ invoke: mock({ home_scan: { ac_root: null, cars: [], tracks: [], cm_found: false } }).invoke });
  await both.scan();
  assert.equal(both.blocked(), 'ac_not_found', 'no AC is said first');
  const empty = createHomeController({ invoke: mock({ home_scan: { ...SCAN, cars: [], cm_found: false } }).invoke });
  await empty.scan();
  assert.equal(empty.blocked(), 'cm_not_found', 'CM is said before the content');
  for (const cm_found of [true, undefined]) {
    const h = createHomeController({ invoke: mock({ home_scan: { ...SCAN, cm_found } }).invoke });
    await h.scan();
    assert.equal(h.blocked(), null, `cm_found ${cm_found}: an older native side that does not say is not blocked`);
  }
});

test('setCmPath hands the path to set_cm_path and rescans; a refusal comes back in its own words and nothing is rescanned', async () => {
  let found = false;
  const m = mock({ home_scan: () => ({ ...SCAN, cm_found: found }), set_cm_path: (a) => { found = true; return a.path; } });
  const h = createHomeController({ invoke: m.invoke });
  await h.scan();
  assert.equal(h.blocked(), 'cm_not_found');
  assert.deepEqual(await h.setCmPath('  D:\\CM\\Content Manager.exe '), { ok: true });
  assert.deepEqual(m.calls.find(([c]) => c === 'set_cm_path'), ['set_cm_path', { path: 'D:\\CM\\Content Manager.exe' }]);
  assert.equal(m.calls.filter(([c]) => c === 'home_scan').length, 2);
  assert.equal(h.blocked(), null);
  const r = mock({ home_scan: { ...SCAN, cm_found: false }, set_cm_path: new Error('D:\\x.exe is not a Content Manager.exe that exists') });
  const g = createHomeController({ invoke: r.invoke });
  await g.scan();
  assert.deepEqual(await g.setCmPath('D:\\x.exe'), { ok: false, message: 'D:\\x.exe is not a Content Manager.exe that exists' });
  assert.equal(r.calls.filter(([c]) => c === 'home_scan').length, 1);
  assert.deepEqual(await g.setCmPath('   '), { ok: false, message: 'Give the path to Content Manager.exe' });
  assert.equal(r.calls.filter(([c]) => c === 'set_cm_path').length, 1, 'an empty path is not sent');
});

test('the first run is a hub with nothing saved: it says so until welcomed, and once welcomed (or once anything is saved) never again', async () => {
  const store = memStore();
  const h = createHomeController({ invoke: mock().invoke, store });
  assert.equal(h.state.firstRun, true);
  await h.scan();
  assert.equal(h.state.firstRun, true, 'a scan alone does not end it');
  h.welcomed();
  assert.equal(h.state.firstRun, false);
  assert.ok(store.m.has(STORE_KEY));
  assert.equal(createHomeController({ invoke: mock().invoke, store }).state.firstRun, false, 'the next opening is not a first run');
  const before = memStore({ [STORE_KEY]: JSON.stringify({ car: 't180_a' }) });
  assert.equal(createHomeController({ invoke: mock().invoke, store: before }).state.firstRun, false, 'a hub with a saved choice is not new');
  assert.equal(createHomeController({ invoke: mock().invoke }).state.firstRun, false, 'with no store nothing is known, so no first run is claimed');
  const blocked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.equal(createHomeController({ invoke: mock().invoke, store: blocked }).state.firstRun, false, 'a store that cannot be read is not a first run every time');
});

// THE WORLD (L354, Settings ▸ The hub ▸ World; his 02:4x: "World: Showroom / Reflection Point / Garage")
test('the worlds are his three, in his order and with his names; with nothing saved the Showroom is worn and only it is built', () => {
  assert.deepEqual(WORLDS.map((w) => [w.id, w.name]), [['og', 'Showroom'], ['reflection', 'Reflection Point'], ['garage', 'Garage']]);
  const h = createHomeController({ invoke: mock().invoke, store: memStore() });
  assert.equal(h.state.world, 'og');
  assert.deepEqual(h.worlds().map((w) => [w.id, w.built]), [['og', true], ['reflection', false], ['garage', false]]);
});

test('a world that is not built is refused by setWorld: nothing changes, nothing is saved, no listener is told', () => {
  const store = memStore(), h = createHomeController({ invoke: mock().invoke, store });
  let told = 0; h.subscribe(() => { told++; });
  for (const id of ['reflection', 'garage', 'nowhere', '', null, undefined, 7]) assert.equal(h.setWorld(id).world, 'og', `setWorld(${JSON.stringify(id)})`);
  assert.equal(told, 0);
  assert.equal(store.m.has(STORE_KEY), false, 'nothing was saved');
});

test('a built world is taken and saved beside fx, and the next opening wears it', () => {
  const store = memStore(), h = createHomeController({ invoke: mock().invoke, store, built: ['og', 'reflection'] });
  assert.equal(h.worlds().find((w) => w.id === 'reflection').built, true);
  assert.equal(h.setWorld('reflection').world, 'reflection');
  assert.equal(JSON.parse(store.m.get(STORE_KEY)).world, 'reflection');
  assert.equal(createHomeController({ invoke: mock().invoke, store, built: ['og', 'reflection'] }).state.world, 'reflection');
  assert.equal(h.setWorld('garage').world, 'reflection', 'garage is still not built');
  assert.equal(h.setWorld('og').world, 'og', 'the Showroom is always built');
});

test('a saved world that is not built here, or unknown, opens the Showroom; built must be a list of ids', () => {
  for (const world of ['reflection', 'garage', 'nowhere', 3, null]) {
    const h = createHomeController({ invoke: mock().invoke, store: memStore({ [STORE_KEY]: JSON.stringify({ world }) }) });
    assert.equal(h.state.world, 'og', `saved ${JSON.stringify(world)}`);
  }
  for (const built of ['og', [1], null]) assert.throws(() => createHomeController({ invoke: mock().invoke, built }), /HOME_BUILT/);
});

// ---- L361: a car and its active version are one car in the hub (his 14:33 and 14:50, 12-12) ----
const pairCar = (id, name = id) => ({ id, name, skins: [{ id: `${id}_s1`, name: 's1' }] });

test('the pairing (L361): an installed <id>_active is folded into <id>; an _active with no normal version, and a car with no active, stay their own cars', () => {
  const out = pairActives([pairCar('t180_a'), pairCar('t180_a_active'), pairCar('t180_b'), pairCar('t180_c_active')]);
  assert.deepEqual(out.map((c) => [c.id, c.active && c.active.id]), [['t180_a', 't180_a_active'], ['t180_b', null], ['t180_c_active', null]]);
  assert.deepEqual(out[0].active.skins.map((s) => s.id), ['t180_a_active_s1'], 'the active version keeps its own skins');
});

test('the pairing matches ids without case (AC folders), folds only the first link of a chain, and refuses what is not a list', () => {
  const out = pairActives([pairCar('T180_X'), pairCar('t180_x_ACTIVE'), pairCar('t180_x_active_active')]);
  assert.deepEqual(out.map((c) => [c.id, c.active && c.active.id]), [['T180_X', 't180_x_ACTIVE'], ['t180_x_active_active', null]]);
  assert.deepEqual(pairActives([]), []);
  assert.throws(() => pairActives(null), /HOME_PAIR/);
});

const PAIRED_SCAN = { ac_root: 'C:\\AC', tracks: SCAN.tracks, cars: [pairCar('t180_a', 'Car A'), pairCar('t180_a_active', 'Car A Active'), pairCar('t180_b', 'Car B'), pairCar('t180_c', 'Car C'), pairCar('t180_c_active', 'Car C Active')] };

test('the hub lists each car once; picking the active version launches it and is saved with the last car, and the next opening wears it', async () => {
  const store = memStore(), m = mock({ home_scan: PAIRED_SCAN });
  const h = createHomeController({ invoke: m.invoke, store, built: [] }); await h.scan();
  assert.deepEqual(h.state.cars.map((c) => c.id), ['t180_a', 't180_b', 't180_c'], 'three cars, not five');
  assert.equal(h.state.choice.car, 't180_a', 'Normal by default');
  h.selectCar('t180_a_active');
  assert.deepEqual([h.state.choice.car, h.state.choice.skin, h.car().name, h.carEntry().id], ['t180_a_active', 't180_a_active_s1', 'Car A Active', 't180_a']);
  assert.equal(h.spec().car, 't180_a_active', 'the launch takes the version picked');
  const again = createHomeController({ invoke: mock({ home_scan: PAIRED_SCAN }).invoke, store, built: [] }); await again.scan();
  assert.equal(again.state.choice.car, 't180_a_active', 'remembered with the last car');
  assert.equal(again.shownVariant('t180_a'), 't180_a_active');
});

test('the arrows go car to car, never through an active version, each car in the version last picked for it (Normal until one is)', async () => {
  const h = createHomeController({ invoke: mock({ home_scan: PAIRED_SCAN }).invoke, store: memStore(), built: [] }); await h.scan();
  const seen = [];
  for (let k = 0; k < 3; k++) { h.stepCar('left'); seen.push(h.state.choice.car); }
  assert.deepEqual(seen, ['t180_b', 't180_c', 't180_a'], 'three steps, three cars, all Normal');
  h.selectCar('t180_c_active'); h.stepCar('left'); h.stepCar('right');
  assert.equal(h.state.choice.car, 't180_c_active', 'back on C, its active version as picked');
  assert.equal(h.shownVariant('t180_b'), 't180_b');
  assert.equal(h.findCar('t180_c_active').name, 'Car C Active');
  assert.equal(h.findCar('t180_nope'), null);
});

// ---- the protos: found by the scan, and kept apart ----
const PROTOS = [{ id: 'aa_proto_two', name: 'A two', proto: true, skins: ['s'] }, { id: 'aa_proto_one', name: 'A one', proto: true, skins: ['s'] }, { id: 'aa_proto_one_active', name: 'A one active', proto: true }];
test('a proto is never among the cars: not in the list, not chosen, not stepped to, not counted for a race', async () => {
  const plain = createHomeController({ invoke: mock().invoke }), h = createHomeController({ invoke: mock({ home_scan: { ...SCAN, cars: [...PROTOS, ...SCAN.cars] } }).invoke, store: memStore({ [STORE_KEY]: JSON.stringify({ car: 'aa_proto_one' }) }) });
  await plain.scan(); await h.scan(); assert.deepEqual(h.state.cars, plain.state.cars); assert.equal(h.state.choice.car, 't180_a', 'nor from what was saved');
  for (let i = 0; i < 3; i++) { h.stepCar('right'); assert.match(h.state.choice.car, /^t180_/); }
  assert.equal(h.findCar('aa_proto_one'), null); h.selectCar('aa_proto_one'); assert.match(h.state.choice.car, /^t180_/);
});
test('the protos stand in a list of their own, sorted by name, an active version folded into its car', async () => {
  const h = createHomeController({ invoke: mock({ home_scan: { ...SCAN, cars: [...PROTOS, ...SCAN.cars] } }).invoke }); assert.deepEqual(h.state.protos, []); await h.scan();
  assert.deepEqual(h.state.protos.map((c) => [c.id, c.active && c.active.id]), [['aa_proto_one', 'aa_proto_one_active'], ['aa_proto_two', null]]);
});
test('no proto installed, or no Assetto Corsa, is an empty list and no error', async () => {
  for (const home_scan of [SCAN, { ac_root: null, cars: PROTOS, tracks: [] }, { ac_root: 'C:\\AC', tracks: [] }]) { const h = createHomeController({ invoke: mock({ home_scan }).invoke }); await h.scan(); assert.deepEqual([h.state.protos, h.state.scan.status, h.state.scan.error], [[], 'done', null]); }
});
test('a proto chosen is the car the race takes, and the T-180s keep their own choice', async () => {
  const h = createHomeController({ invoke: mock({ home_scan: { ...SCAN, cars: [...PROTOS, ...SCAN.cars] } }).invoke }); await h.scan(); const was = h.state.choice, before = h.spec(), id = h.state.protos[1].id;
  h.selectProto(id); assert.equal(h.spec().car, id); assert.deepEqual({ ...h.spec(), car: before.car, skin: before.skin }, before); assert.equal(h.state.choice, was);
  h.stepCar('right'); assert.equal(h.state.proto.car, h.state.protos[0].id); assert.equal(h.state.choice, was);
  h.selectProto('no_such_car'); assert.equal(h.state.proto.car, h.state.protos[0].id);
  h.selectProto(null); assert.equal(h.state.proto, null); assert.deepEqual(h.spec(), before);
  h.selectProto(id); h.selectCar(was.car); assert.equal(h.state.proto, null); assert.deepEqual(h.spec(), before);
});
test('the beginners\' car has a list of its own, is chosen and raced from there, and the T-180s and the protos stay as they are', async () => {
  const NOVICE = { id: 'aa_s125', name: 'Sports-125', novice: true, skins: ['one', 'two'] }, open = async (more) => { const h = createHomeController({ invoke: mock({ home_scan: { ...SCAN, cars: [...more, ...PROTOS, ...SCAN.cars] } }).invoke }); await h.scan(); return h; };
  const without = await open([]), h = await open([NOVICE]); assert.deepEqual(without.state.novices, []); assert.deepEqual(h.state.novices.map((c) => c.id), ['aa_s125']); assert.deepEqual([h.state.cars, h.state.protos, h.state.choice], [without.state.cars, without.state.protos, without.state.choice]);
  const was = h.state.choice; h.selectProto('aa_s125'); assert.equal(h.spec().car, 'aa_s125'); assert.equal(h.state.choice, was); h.selectProtoSkin('two'); assert.equal(h.spec().skin, 'two');
  h.stepCar('right'); assert.equal(h.state.proto.car, 'aa_s125', 'the only one of its kind: a step stays on it'); h.selectCar(was.car); assert.equal(h.state.proto, null); assert.equal(h.spec().car, was.car);
});
test('protos and no T-180 is still no car to race', async () => { const h = createHomeController({ invoke: mock({ home_scan: { ...SCAN, cars: PROTOS } }).invoke }); await h.scan(); assert.deepEqual([h.state.cars, h.state.choice.car, h.blocked()], [[], null, 'no_cars']); assert.equal(h.state.protos.length, 2); });

test('a choice saved while the list had three ways to steer still opens, the word ignored: the same car, the same race, and it is not saved again', async () => {
  for (const steer of ['active', 'modern', 'classic', 7, null]) {
    const saved = { car: 't180_b', skin: 't180_b_s1', laps: 9 }, open = async (s) => { const store = memStore({ [STORE_KEY]: JSON.stringify(s) }), h = createHomeController({ invoke: mock({ home_scan: PAIRED_SCAN }).invoke, store, built: [] }); await h.scan(); return { h, store }; };
    const plain = await open(saved), old = await open({ ...saved, steer });
    assert.equal(old.h.state.choice.car, 't180_b'); assert.deepEqual(old.h.spec(), plain.h.spec()); assert.ok(!('steer' in old.h.spec()));
    old.h.selectCar('t180_c'); assert.ok(!('steer' in JSON.parse(old.store.getItem(STORE_KEY))));
  }
});

test('a saved pair of the old starting levels gives way to the new ones; a level the player set stays', () => {
  const at = (saved) => { const h = createHomeController({ invoke: mock().invoke, store: { getItem: () => JSON.stringify(saved), setItem() {} } }), s = h.state; return [s.sound, s.music]; };
  assert.deepEqual(at({ sound: 0.35, music: 0.3 }), [0.5, 0.3]);
  assert.deepEqual(at({ sound: 0.75, music: 0.4 }), [0.5, 0.3]);
  assert.deepEqual(at({ sound: 0.35, music: 0.6 }), [0.35, 0.6]);
  assert.deepEqual(at({ sound: 0, music: 0.3 }), [0, 0.3]);
});
