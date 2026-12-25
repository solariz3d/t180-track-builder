// hub-sound-cars.test.js: node --test app/test/hub-sound-cars.test.js. What nobody would see or hear go wrong: a car that runs on after he has left, a bank that does not read
// taking others with it, and two cars given one start. No sound is made and no car's file is opened.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeCars } = require('../home/world/sound/cars.js'), { readVoice, planOf, joined, beatsOf } = require('../home/world/sound/voice.js'), { revs } = require('../home/world/sound/engine.js');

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

test('one bank always gives one start, and two banks with the same engine give two', () => { const say = { idle: 1800, beats: 4, spool: true }; assert.deepEqual(planOf(say, 77), planOf(say, 77)); const a = planOf(say, 77), b = planOf(say, 78); assert.ok(Math.abs(a.turn - b.turn) + Math.abs(a.flare - b.flare) + Math.abs(a.prime - b.prime) > 0.05); });
test('whatever start is drawn, the engine catches, comes to its idle, and stops when it is switched off', () => {
  let s = 5; const random = () => (s = (s * 16807) % 2147483647) / 2147483647, go = (E, t) => { for (let k = 0; k < t; k += 0.01) E.step(0.01); };
  for (let seed = 0; seed < 200; seed++) { const idle = 500 + 12 * seed, plan = planOf({ idle, beats: 2 + seed % 7, spool: seed % 3 > 0 }, seed), E = revs({ idle, top: 13000 }, random, plan); E.start(); go(E, 14); assert.equal(E.state, 'running'); assert.ok(Math.abs(E.rpm / idle - 1) < 0.1, `seed ${seed}: ${E.rpm} of ${idle}`); E.off(); go(E, 25); assert.equal(E.state, 'still'); assert.equal(E.rpm, 0); assert.equal(E.spin, 0); } });
test('the foot held longer goes further down, and let go the revs come back', () => {
  const top = (held) => { const E = revs({ idle: 1500, top: 12000 }, () => 0.5); E.start(); for (let k = 0; k < 700; k++) E.step(0.01); E.press(true); let most = 0; for (let k = 0; k < 400; k++) { if (k === held) E.press(false); E.step(0.01); most = Math.max(most, E.rpm); } for (let k = 0; k < 500; k++) E.step(0.01); assert.ok(Math.abs(E.rpm / 1500 - 1) < 0.1); return most; };
  const [tap, press, floor] = [8, 35, 150].map(top); assert.ok(tap > 1800 && press > tap * 1.2 && floor > press * 1.2, `${tap} ${press} ${floor}`); });
test('a loop that holds just what a cut one needs is cut too, not handed on whole with its ends apart', () => { const x = Float32Array.from({ length: 4500 }, (_, i) => Math.sin(i * 0.0317)), y = joined(x, 4000, 500); assert.equal(y.length, 4000); assert.ok(Math.abs(y[0] - y[3999]) < 2 * 0.0317 * 1.5, `${y[0]} ${y[3999]}`); });
test('a cut loop meets itself with no step', () => { const n = 4000, x = Float32Array.from({ length: 6000 }, (_, i) => Math.sin(i * 0.0317)), y = joined(x, n, 500); assert.equal(y.length, n); let most = 0; for (let i = 1; i < 1000; i++) most = Math.max(most, Math.abs(y[i] - y[i - 1])); assert.ok(Math.abs(y[0] - y[n - 1]) < 2 * 0.0317 * 1.5, `${y[0]} ${y[n - 1]}`); assert.ok(most < 0.07); });
test('the beat of an idle is found, and silence gives a plain answer', () => { const f = 44100, x = Float32Array.from({ length: f * 3 }, (_, i) => Math.sin(i * 0.4) * (0.6 + 0.4 * Math.cos(2 * Math.PI * (1500 / 60) * 3 * i / f))); assert.equal(beatsOf(x, f, 1500), 3); assert.ok(beatsOf(new Float32Array(f), f, 1500) >= 2); });
