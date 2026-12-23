// hub-shade.test.js: node --test app/test/hub-shade.test.js. When the rock's shadow is worked out again as the sun moves, and that what is shown is right.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const L = require('../home/world/outside/land.js');
const { makeShadeWork } = require('../home/world/outside/shade.js');

const file = fs.readFileSync(path.join(__dirname, '../home/world/outside/land.bin'));
const grid = L.parseLand(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)).grid(10), N = grid.N, RAD = Math.PI / 180;
const sun = (az, el) => ({ x: Math.cos(az * RAD) * Math.cos(el * RAD), y: Math.sin(el * RAD), z: Math.sin(az * RAD) * Math.cos(el * RAD) });
// the card's side stood in for: `seen` is what the land would read; every reading of the clock takes 0.1 ms
function bench() { const pic = new Float32Array(N * N), back = new Float32Array(N * N), b = { seen: new Float32Array(N * N), shows: 0, ms: 0, most: 0 };
  b.work = makeShadeWork({ grid, clock: () => (b.ms += 0.1), write: (a, z, S) => pic.set(S.subarray(a * N, z * N), a * N), send: (a, z) => { b.most = Math.max(b.most, z - a); back.set(pic.subarray(a * N, z * N), a * N); }, show: () => { b.seen.set(back); b.shows++; } });
  b.set = (d, how) => { const whole = b.work.set(d, how); if (whole) b.seen.set(pic); return whole; };
  b.rest = () => { let n = 0; do { b.work.step(); n++; } while (b.work.busy()); return n; };
  return b; }

test('a sun that creeps for an hour ends with the same shade as one set there at once', () => {
  const a = bench(), b = bench(), at = (s) => sun(200 + s / 240, 9 - s / 600); a.set(at(0));
  for (let s = 10; s <= 3600; s += 10) { assert.equal(a.set(at(s)), false, `${s} s: worked out in one frame`); a.rest(); }
  assert.ok(a.shows > 20, `shown ${a.shows} times`);
  // the last few metres of the creep are under what is worked out again: the sun it stands at is asked for once more by a cast of nothing
  a.work.cast([]); a.ms += 6000; a.rest(); b.set(at(3600)); assert.deepEqual(a.seen, b.seen);
});

test('a new sun while the work runs does not throw the work away', () => {
  const a = bench(); a.set(sun(200, 12)); let k = 0; for (; k < 5000 && a.shows < 3; k++) { a.set(sun(200 + k * 0.002, 12)); a.work.step(); } assert.equal(a.shows, 3);
});

test('no half of a new shade is seen, and a frame sends few rows', () => {
  const a = bench(); a.set(sun(200, 12)); const was = a.seen.slice(); a.set(sun(201, 12)); let n = 0; for (a.work.step(); a.shows === 0; a.work.step(), n++) assert.deepEqual(a.seen, was);
  assert.ok(n > 20, `${n} frames`); assert.ok(a.most <= 32, `${a.most} rows`);
});

test('things cast close together are one piece of work, and their shadow is there', () => {
  const a = bench(), b = bench(), d = sun(0, 20), X = { x: 0, z: 0, r: 4, top: 100 }, Y = { x: 900, z: 300, r: 7, top: 150 }; a.set(d); a.work.cast([X]); a.rest(); a.work.cast([Y]); a.rest(); assert.equal(a.shows, 0);
  a.ms += 6000; a.rest(); a.rest(); assert.equal(a.shows, 1); b.work.cast([X, Y]); b.set(d); assert.deepEqual(a.seen, b.seen);
});

test('a jump of the clock is there at once; from sun to moon in the dark it takes its time', () => {
  const a = bench(); a.set(sun(200, 12)); assert.equal(a.set(sun(240, 40)), true); assert.equal(a.set(sun(20, 30), { dark: true }), false); assert.equal(a.shows, 0); a.rest(); assert.equal(a.shows, 1);
});
