// home-opponents.test.js: node --test app/test/home-opponents.test.js. The opponents of a race in the hub's Drive mode (app/home/drive/session.js): each its own car, skin and strength, and the track
// looked at before Go. On the real Home, the native commands mocked at the boundary.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { createHomeController } = require('../home/controller.js'), D = require('../home/drive/session.js');

const SCAN = {
  ac_root: 'C:\\AC',
  cars: [{ id: 't180_a', name: 'Car A', driver: true, skins: ['red', 'blue'] }, { id: 't180_b', name: 'Car B', driver: true, skins: ['s1'] }],
  tracks: [{ id: 'ts1', name: 'L-S1', layouts: [{ id: null, name: 'L-S1', pitboxes: 4 }] }, { id: 'ts2', name: 'L-S2', layouts: [{ id: 'full', name: 'Full', pitboxes: 8 }] }],
};
function memStore() { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; }
async function setup({ look = async () => ({ ok: true, why: null, notes: [] }), store = memStore(), scan = SCAN } = {}) {
  const sent = [], asked = [], invoke = async (cmd, a) => { if (cmd === 'home_scan') return scan; if (cmd === 'home_media') return { replays: [], screenshots: [] }; if (cmd === 'race_look') { asked.push(a); return look(a); } if (cmd === 'launch_race') { sent.push(a.spec); return { ok: true }; } throw new Error(`command ${cmd} not found`); };
  const home = createHomeController({ invoke, store }); await home.scan(); const d = D.createDriveSession({ home, invoke, store }); home.setMode('race'); home.setAi(3); return { home, d, sent, asked, store };
}
const rows = (d) => d.grid().filter((r) => !r.you).map((r) => [r.carId, r.skinId, r.level]);

test('left alone they all drive his car, its skins in turn, and the spec is Content Manager\'s own as before', async () => {
  const { d } = await setup(); assert.deepEqual(rows(d), [['t180_a', 'blue', 95], ['t180_a', 'red', 90], ['t180_a', 'blue', 85]]); assert.ok(!('opponents' in d.spec())); assert.equal(d.spec().aiCount, 3);
});
test('what the grid shows is what goes out, car by car', async () => {
  const { d, sent } = await setup(); d.setOpponent(1, { car: 't180_b' }); d.setOpponent(2, { level: 72 }); d.setOpponent(0, { skin: 'red' });
  assert.deepEqual(rows(d), [['t180_a', 'red', 95], ['t180_b', 's1', 90], ['t180_a', 'blue', 72]]); await d.drive();
  assert.deepEqual(sent[0].opponents, [{ car: 't180_a', skin: 'red', level: 95 }, { car: 't180_b', skin: 's1', level: 90 }, { car: 't180_a', skin: 'blue', level: 72 }]); assert.equal(sent[0].aiCount, 3);
});
test('another car drops the skin of the one before; a strength out of range comes to its end; nonsense changes nothing', async () => {
  const { d } = await setup(); d.setOpponent(0, { skin: 'red' }); d.setOpponent(0, { car: 't180_b' }); assert.equal(rows(d)[0][1], 's1'); d.setOpponent(0, { car: 't180_a' }); assert.equal(rows(d)[0][1], 'blue');
  d.setOpponent(0, { level: 5 }); assert.equal(rows(d)[0][2], 70); d.setOpponent(0, { level: '400' }); assert.equal(rows(d)[0][2], 100); const was = d.state; d.setOpponent(-1, { level: 80 }); d.setOpponent(31, { level: 80 }); d.setOpponent(1.5, { level: 80 }); assert.equal(d.state, was);
});
test('a car that is gone is said in its row, and his own takes its place', async () => {
  const { d, store } = await setup(); d.setOpponent(1, { car: 't180_b', skin: 's1' });
  const next = await setup({ store, scan: { ...SCAN, cars: [SCAN.cars[0]] } }), row = next.d.grid()[1]; assert.deepEqual([row.gone, row.carId, row.skinId], ['t180_b', 't180_a', 'red']); assert.equal(next.d.spec().opponents[1].car, 't180_a');
});
test('fewer opponents or a smaller track send fewer; those picked past the end wait there', async () => {
  const { d, home } = await setup(); d.setOpponent(2, { car: 't180_b' }); home.setAi(1); assert.equal(d.spec().opponents.length, 1); assert.equal(d.spec().aiCount, 1); home.setAi(9); assert.equal(d.spec().opponents.length, 3, 'four pits: three and he'); assert.equal(d.spec().opponents[2].car, 't180_b');
});
test('they go with a race only, are kept, come back with a preset, and are all his car again at one press', async () => {
  const { d, home, store } = await setup(); d.setOpponent(0, { car: 't180_b' }); home.setMode('hotlap'); assert.ok(!('opponents' in d.spec())); home.setMode('race'); d.savePreset('two'); assert.equal((await setup({ store })).d.grid()[0].carId, 't180_b');
  d.clearOpponents(); assert.equal(d.grid()[0].carId, 't180_a'); assert.ok(d.applyPreset(d.state.presets[0]).ok); assert.equal(d.grid()[0].carId, 't180_b');
  const r = d.applyPreset({ ...d.state.presets[0], opponents: [{ car: 'gone' }, 'x', { level: 'y' }] }); assert.match(r.skipped.join(), /gone is not installed/); assert.deepEqual(d.state.opts.opponents, [{ car: 'gone' }]);
});

test('a track without a line: a race does not start and the reason is there; every other session goes', async () => {
  const { d, home, sent, asked } = await setup({ look: async () => ({ ok: false, why: 'No line here.', notes: [] }) }); assert.equal(d.noRace(), null, 'not looked at yet'); await d.loadLook(); assert.deepEqual(asked, [{ track: 'ts1', layout: '' }]);
  assert.equal(d.noRace(), 'No line here.'); await d.drive(); assert.equal(sent.length, 0); home.setMode('practice'); assert.equal(d.noRace(), null); await d.drive(); assert.equal(sent.length, 1);
});
test('each track is looked at once, the last one picked is the one that counts, and again when asked', async () => {
  const waits = {}, { d, home, asked } = await setup({ look: (a) => new Promise((yes) => { waits[a.track] = yes; }) }), one = d.loadLook(); home.selectTrack('ts2'); const two = d.loadLook();
  waits.ts2({ ok: true, notes: ['A gap.'] }); await two; waits.ts1({ ok: false, why: 'late' }); await one; assert.deepEqual([d.state.look.ok, d.state.look.notes], [true, ['A gap.']]); assert.deepEqual(asked[1], { track: 'ts2', layout: 'full' });
  await d.loadLook(); assert.equal(asked.length, 2); const again = d.loadLook(true); assert.equal(asked.length, 3); waits.ts2({ ok: false, why: 'x' }); await again; assert.equal(d.noRace(), 'x');
});
test('a look that fails is said and stops nothing: the native side looks once more at Go', async () => {
  for (const look of [async () => { throw new Error('no drive'); }, async () => null, async () => ({})]) { const { d } = await setup({ look }); await d.loadLook(); assert.equal(d.noRace(), null); assert.match(d.state.look.notes[0], /could not be looked at/); }
});

// ---- a car whose driver is not ours (the scan's `driver`, src-tauri/src/driver.rs) ----
const NOT_LISTED = 'a_gt';   // a car the hub does not list is none of the family: the game's own driver has it
const NONE = { ...SCAN, cars: SCAN.cars.map((c) => ({ ...c, driver: false })) };
test('a grid or a preset kept with a T-180 in it starts nothing and says why; every other session goes', async () => {
  const store = memStore(); store.setItem(D.STORE_KEY, JSON.stringify({ opponents: [{ car: 't180_b', skin: 's1', level: 80 }] })); const { d, home, sent } = await setup({ store, scan: NONE });
  await d.drive(); assert.equal(sent.length, 0, 'the kept grid started'); assert.match(d.noRace(), /no T-180 opponents to race/); d.savePreset('kept'); d.clearOpponents(); await d.drive(); assert.equal(sent.length, 0, 'nor with all in his own car');
  assert.ok(d.applyPreset(d.state.presets[0]).ok); assert.equal(d.grid()[0].carId, 't180_b', 'the grid itself is kept'); await d.drive(); assert.equal(sent.length, 0); home.setMode('practice'); assert.equal(d.noRace(), null); await d.drive(); assert.equal(sent.length, 1);
});
test('one car without a driver in a grid of others is enough, and a scan that does not say counts as none', async () => {
  const mixed = { ...SCAN, cars: [SCAN.cars[0], { ...SCAN.cars[1], driver: undefined }] }, { d, sent } = await setup({ scan: mixed }); assert.equal(d.noRace(), null); assert.deepEqual(d.racers().map((c) => c.id), ['t180_a']); d.setOpponent(2, { car: 't180_b' }); assert.match(d.noRace(), /no T-180 opponents/); await d.drive(); assert.equal(sent.length, 0);
});
test('a car of its own sent from elsewhere in the hub races others like it, unless a T-180 was picked; a track of its own is not held to the look at the chosen one', async () => {
  const { d, home, sent } = await setup({ scan: NONE, look: async () => ({ ok: false, why: 'No line here.', notes: [] }) }), over = { car: NOT_LISTED, skin: '' }; assert.equal(d.noRace(over), null); await d.drive(over); assert.deepEqual([sent[0].car, sent[0].aiCount, 'opponents' in sent[0]], [NOT_LISTED, 3, false]);
  home.stopWaiting(); d.setOpponent(1, { level: 75 }); await d.drive(over); home.stopWaiting(); assert.deepEqual(sent[1].opponents.map((o) => [o.car, o.skin, o.level]), [[NOT_LISTED, '', 95], [NOT_LISTED, '', 75], [NOT_LISTED, '', 85]]); d.setOpponent(0, { car: 't180_b' }); await d.drive(over); assert.equal(sent.length, 2); assert.match(d.noRace(over), /no T-180 opponents/);
  const ours = await setup({ look: async () => ({ ok: false, why: 'No line here.', notes: [] }) }); await ours.d.loadLook(); assert.equal(ours.d.noRace(), 'No line here.'); assert.equal(ours.d.noRace({ track: 'other', layout: '' }), null);
});
