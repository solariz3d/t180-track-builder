// hub-sound-cars.test.js: node --test app/test/hub-sound-cars.test.js. What nobody would see or hear go wrong: a car that runs on after he has left, a bank that does not read
// taking others with it, and a car given another engine's start. No sound is made and no car's file is opened.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeCars } = require('../home/world/sound/cars.js'), { readVoice, joined, firesOf } = require('../home/world/sound/voice.js'), { saysOf, planOf, begin } = require('../home/world/sound/start.js'), { revs } = require('../home/world/sound/engine.js');

// a hub whose engines only say what was done to them, and whose voices come when they are let
function hub({ voice = async () => ({}) } = {}) {
  const made = [], room = { asleep: null, hushed: null, opened: 0 }, logged = [];
  const engine = async (v, i) => { const e = { i, on: false, down: false, gone: false, start: () => { e.on = true; }, run: () => {}, off: () => { e.on = false; }, press: (d) => { e.down = d; }, done: () => !e.on, dispose: () => { e.gone = true; e.on = false; } }; made.push(e); return e; };
  const cars = makeCars({ room: async () => { room.opened++; return { engine, quiet: (on) => { room.hushed = on; }, sleep: (on) => { room.asleep = on; } }; }, voice, log: (i, why) => logged.push([i, why]) });
  return { cars, made, room, logged, runs: () => made.filter((e) => e.on).map((e) => e.i) };
}
const settled = () => new Promise((r) => setImmediate(r));

test('nothing is opened before the first start, and one press starts, one stops', async () => { const h = hub(); h.cars.tidy(); h.cars.hush(); assert.equal(h.room.opened, 0); await h.cars.turn(3); assert.deepEqual(h.runs(), [3]); assert.equal(h.cars.state(3), 'running'); h.cars.turn(3); assert.deepEqual(h.runs(), []); });
test('no car runs after the hub is hidden or closed, and the room sleeps', async () => { const h = hub(); await h.cars.turn(0); await h.cars.turn(1); h.cars.hush(); await settled(); assert.deepEqual(h.runs(), []); assert.ok(h.made.every((e) => e.gone)); assert.equal(h.room.hushed, true); assert.equal(h.room.asleep, true); assert.deepEqual(h.cars.running(), []); });
test('a car whose sound was still being read as he left never starts', async () => {
  let come; const h = hub({ voice: () => new Promise((r) => { come = r; }) }), going = h.cars.turn(2); await settled(); assert.equal(h.cars.state(2), 'reading'); h.cars.hush(); come({}); await going; await settled(); assert.deepEqual(h.runs(), []); assert.equal(h.cars.state(2), 'still');
  const again = h.cars.turn(2); await settled(); h.cars.leave(); come({}); await again; assert.deepEqual(h.runs(), [], 'nor when he only stepped out of the walk'); });
test('stepping out of the walk switches every car off', async () => { const h = hub(); await h.cars.turn(0); await h.cars.turn(1); h.cars.leave(); assert.deepEqual(h.runs(), []); h.cars.tidy(); assert.ok(h.made.every((e) => e.gone)); });
test('a second car may run, and a third puts out the first', async () => { const h = hub(); for (const i of [0, 1, 2]) await h.cars.turn(i); assert.deepEqual(h.runs(), [1, 2]); });
test('a bank that does not read silences its own car, says why, and touches no other', async () => {
  const h = hub({ voice: async (i) => { if (i === 1) throw new Error('cut off'); return {}; } }); await h.cars.turn(0); await h.cars.turn(1); await h.cars.turn(2); assert.deepEqual(h.logged, [[1, 'cut off']]); assert.equal(h.cars.state(1), 'silent'); assert.deepEqual(h.runs(), [0, 2]); });

const fileOf = (bytes) => async (from, len) => ({ total: bytes.length, bytes: bytes.subarray(from, from + len) });
test('a file that is no bank, is empty, or is cut off is refused with its reason, not waited on', async () => {
  await assert.rejects(readVoice(fileOf(new Uint8Array(0))), /cut off/); await assert.rejects(readVoice(fileOf(new Uint8Array(3e6))), /no samples/);
  const says = new Uint8Array(4000); says.set([0x52, 0x49, 0x46, 0x46, 0, 0, 1, 0]); says.set([0x46, 0x53, 0x42, 0x35], 2000); await assert.rejects(readVoice(fileOf(says)), /cut off/);
  await assert.rejects(readVoice(async (from) => (from ? { total: 3e6, bytes: new Uint8Array(0) } : { total: 3e6, bytes: new Uint8Array(1000) })), /did not come/); });

// what a car's two plain files may say, in words and numbers of no car
const ui = (description, torqueCurve = [[0, 100], [8000, 900], [10000, 800]], bhp = '1000 bhp') => JSON.stringify({ description, torqueCurve, specs: { bhp } }), coords = (inside) => `-- a car\nlocal config = {\n${inside}\n}\nreturn config`;
const ONE = coords('turbojetType = "single", turboshaftPresent = false, turbines = { rear = { position = vec3(0, 1, -2) } }'), TWO = coords('turbojetType = "dual", turboshaftPresent = false, turbines = { left = { position = vec3(-1, 1, -2) }, right = { position = vec3(1, 1, -2) } }'), SHAFT = coords('turbojetType = nil, turboshaftPresent = true, turbines = { rear = { position = vec3(0, 1, -2) }, front = { position = vec3(0, 1, 1) } }');
const kindOf = (c, w) => saysOf({ coords: c, words: w }).kind;
test('the kind of engine is told from the car\'s own files, and what they do not say is left unsaid', () => {
  assert.equal(kindOf(SHAFT, null), 'electric'); assert.equal(kindOf(TWO, null), 'jet'); assert.equal(kindOf(TWO, ui('A V8 with a turbine on either side.')), 'piston'); assert.equal(kindOf(ONE, ui('It has foregone the traditional prime mover for a jet.')), 'jet');
  assert.equal(planOf({ idle: 1800, says: saysOf({ coords: SHAFT, words: null }) }).from.kind, 'file'); assert.equal(planOf({ idle: 1800, says: saysOf({ words: ui('A V8.') }) }).from.kind, 'words'); assert.equal(planOf({ idle: 1800 }).from.kind, 'guess');
  assert.equal(kindOf(ONE.replace('= false', '= false -- turboshaftPresent = true'), null), null); assert.equal(kindOf(ONE, ui('A 26-chamber pulse-detonation engine.')), 'pulse'); assert.equal(saysOf({ words: ui('A 26-chamber pulse-detonation engine.') }).chambers, 26);
  assert.equal(kindOf(ONE, ui('A large four-row<br>radial.')), 'radial'); assert.equal(saysOf({ words: ui('A large four-row<br>radial.') }).rows, 4); assert.equal(kindOf(ONE, ui('It runs on radial tyres.')), null); assert.equal(saysOf({ words: ui('A V12 hotblock.') }).cylinders, 12); });
test('a car whose files are missing, empty or broken still gets a start, and why is said', () => {
  for (const says of [undefined, null, {}, { coords: null, words: null }]) assert.equal(planOf({ idle: 1800, spool: true, says: saysOf(says || {}) }).kind, 'piston'); assert.equal(planOf({ idle: 500 }).kind, 'radial');
  for (const words of ['', '{"description": oops', 'null', '[]', '{"torqueCurve":"none","specs":7}']) { const s = saysOf({ words, coords: '' }); assert.ok(s.told.length >= 1); assert.ok(Object.values(planOf({ idle: 1800, says: s })).every((v) => typeof v !== 'number' || Number.isFinite(v))); }
  assert.equal(saysOf({ words: '{"description":"A V10\nengine","tags":["a",],}' }).cylinders, 10); });
test('two cars alike in sound, files and words start alike, and one that pulls harder at lower revs is turned over slower and longer', () => {
  const of = (curve) => planOf({ idle: 1800, fires: 4, spool: true, says: saysOf({ coords: ONE, words: ui('A V8.', curve) }) }), a = of([[0, 80], [9000, 1100]]), b = of([[0, 80], [20000, 440]]); assert.deepEqual(a, of([[0, 80], [9000, 1100]])); assert.ok(a.rpm < b.rpm && a.turn > b.turn * 1.5 && a.flare < b.flare, JSON.stringify([a, b])); });
const every = () => { const out = []; for (const idle of [500, 1170, 1372, 1850, 2600]) for (const fires of [null, 3, 5, 6]) for (const [c, w] of [[null, null], [ONE, ui('A V12.', [[0, 1], [20000, 440]])], [ONE, ui('A four-row radial.')], [ONE, ui('A 26-chamber pulse-detonation engine.')], [SHAFT, null], [TWO, ui('Two huge jets.', [], '8050 hp')]]) out.push([idle, planOf({ idle, fires, spool: c !== null, says: saysOf({ coords: c, words: w }) })]); return out; };
test('a jet is never turned over: nothing of it sounds until it is lit, and then it only climbs', () => {
  for (const [idle, plan] of every().filter(([, p]) => p.kind === 'jet')) { const S = begin(plan, idle); let last = 0, t = 0; for (; t < 20; t += 0.01) { const s = S.step(0.01); if (t < plan.wind - 0.02) assert.equal(s.heard, 0); assert.ok(s.heard >= last - 1e-9 && s.heard <= 1 + 1e-9); last = s.heard; if (s.over) break; } assert.ok(t < 12 && last > 0.99, `${t} s, ${last}`); } });
test('a pulse engine beats once for each chamber, closer and closer, until it beats as fast as it idles', () => {
  const plan = planOf({ idle: 1372, fires: null, says: saysOf({ words: ui('A 26-chamber pulse-detonation engine.') }) }), gaps = Array.from({ length: 25 }, (_, k) => plan.gap * plan.closer ** k); assert.equal(plan.chambers, 26); assert.ok(gaps.every((g, k) => !k || g < gaps[k - 1])); assert.ok(Math.abs(1 / (plan.gap * plan.closer ** 25) - 1372 / 60 * 4) < 1); });
test('whatever kind of start it is, the engine runs, comes to its idle, and stops when it is switched off', () => {
  let s = 5; const random = () => (s = (s * 16807) % 2147483647) / 2147483647, go = (E, t) => { for (let k = 0; k < t; k += 0.01) E.step(0.01); };
  for (const [idle, plan] of every()) { const seed = plan.kind, E = revs({ idle, top: 13000 }, random, plan); E.start(); go(E, 14); assert.equal(E.state, 'running'); assert.ok(Math.abs(E.rpm / idle - 1) < 0.1, `seed ${seed}: ${E.rpm} of ${idle}`); E.off(); go(E, 25); assert.equal(E.state, 'still'); assert.equal(E.rpm, 0); assert.equal(E.spin, 0); } });
test('the foot held longer goes further down, and let go the revs come back', () => {
  const top = (held) => { const E = revs({ idle: 1500, top: 12000 }, () => 0.5); E.start(); for (let k = 0; k < 700; k++) E.step(0.01); E.press(true); let most = 0; for (let k = 0; k < 400; k++) { if (k === held) E.press(false); E.step(0.01); most = Math.max(most, E.rpm); } for (let k = 0; k < 500; k++) E.step(0.01); assert.ok(Math.abs(E.rpm / 1500 - 1) < 0.1); return most; };
  const [tap, press, floor] = [8, 35, 150].map(top); assert.ok(tap > 1800 && press > tap * 1.2 && floor > press * 1.2, `${tap} ${press} ${floor}`); });
test('a loop that holds just what a cut one needs is cut too, not handed on whole with its ends apart', () => { const x = Float32Array.from({ length: 4500 }, (_, i) => Math.sin(i * 0.0317)), y = joined(x, 4000, 500); assert.equal(y.length, 4000); assert.ok(Math.abs(y[0] - y[3999]) < 2 * 0.0317 * 1.5, `${y[0]} ${y[3999]}`); });
test('a cut loop meets itself with no step', () => { const n = 4000, x = Float32Array.from({ length: 6000 }, (_, i) => Math.sin(i * 0.0317)), y = joined(x, n, 500); assert.equal(y.length, n); let most = 0; for (let i = 1; i < 1000; i++) most = Math.max(most, Math.abs(y[i] - y[i - 1])); assert.ok(Math.abs(y[0] - y[n - 1]) < 2 * 0.0317 * 1.5, `${y[0]} ${y[n - 1]}`); assert.ok(most < 0.07); });
test('how often an idle fires is heard where it is clear, and is left unsaid where it is not', () => { const f = 44100, wave = (...parts) => Float32Array.from({ length: f * 3 }, (_, i) => parts.reduce((a, [o, g]) => a + g * Math.sin(2 * Math.PI * (1500 / 60) * o * i / f), 0)), of = (x) => firesOf([{ x, freq: f, root: 1500 }]); assert.equal(of(wave([5, 0.5], [2.5, 0.2], [7.5, 0.1])), 5); assert.equal(of(wave([6, 0.3], [8, 0.27])), null); assert.equal(of(new Float32Array(f)), null); assert.equal(firesOf([]), null); });

test('a room made ready before the first start is the one the start uses, and it sleeps until then', async () => {
  const h = hub(); h.cars.open(); h.cars.open(); await settled(); assert.equal(h.room.opened, 1); assert.equal(h.room.asleep, true);
  await h.cars.turn(0); assert.equal(h.room.opened, 1); assert.equal(h.room.asleep, false); assert.deepEqual(h.runs(), [0]); });
test('a room that did not open ahead of time silences no car: the start opens it again', async () => {
  let n = 0; const e = { start() {}, run() {}, off() {}, press() {}, done: () => true, dispose() {} }, logged = [];
  const cars = makeCars({ room: async () => { if (!n++) throw new Error('no device'); return { engine: async () => e, quiet() {}, sleep() {} }; }, voice: async () => ({}), log: (i, why) => logged.push(why) });
  await assert.rejects(cars.open(), /no device/); await cars.turn(0); assert.equal(cars.state(0), 'running'); assert.deepEqual(logged, []); });
