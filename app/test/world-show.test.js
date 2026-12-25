// world-show.test.js: node --test app/test/world-show.test.js. Where a running car's lamps and pipes are found (app/home/world/show/parts.js), and that a bang is one bang. The car here
// is made up, in the shape the cars have; no car's own numbers are in this repo.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { lampsOf, exhaustsOf, clearOf } = require('../home/world/show/parts.js');
const { makeBang, LASTS } = require('../home/world/show/fire.js');
const { makeFilament } = require('../home/world/show/lamps.js');

const box = { lo: [-1, 0, -2.5], hi: [1, 1, 2.5] };
// a small square facing along the car, about [x, y, z]
const plate = (x, y, z, s = 0.04) => ({ p: [x - s, y - s, z, x + s, y - s, z, x + s, y + s, z, x - s, y + s, z], i: [0, 1, 2, 0, 2, 3] });
const group = (name, ...list) => { const positions = [], indices = [], parts = []; for (const [mesh, q] of list) { const at = positions.length / 3; parts.push({ name: mesh, i0: indices.length, ni: q.i.length }); positions.push(...q.p); indices.push(...q.i.map((k) => k + at)); } return { name, positions: Float32Array.from(positions), indices: Uint16Array.from(indices), parts }; };
const tube = (x, y, z, r) => { const p = [], i = [], n = 12; for (let k = 0; k < n; k++) for (const e of [z, z + 0.4]) p.push(x + r * Math.cos(k / n * 2 * Math.PI), y + r * Math.sin(k / n * 2 * Math.PI), e); for (let k = 0; k < n; k++) { const a = 2 * k, b = 2 * ((k + 1) % n); i.push(a, b, a + 1, b, b + 1, a + 1); } return { p, i }; };

test('a pair of headlamps and a pair of tail lamps are found by name at their own ends', () => {
  const got = lampsOf({ box, groups: [group('HeadlightBulb', ['l', plate(0.6, 0.4, 2.3)], ['r', plate(-0.6, 0.4, 2.3)]), group('rear_light', ['l', plate(0.7, 0.6, -2.4)], ['r', plate(-0.7, 0.6, -2.4)])] });
  assert.equal(got.head.lamps.length, 2); assert.equal(got.tail.lamps.length, 2);
  assert.ok(got.head.lamps.every((l) => l.p[2] > 2 && Math.abs(Math.abs(l.p[0]) - 0.6) < 0.01));
});
test('a gauge that wears a lamp\'s material in the cockpit is no lamp', () => {
  assert.deepEqual(lampsOf({ box, groups: [group('rear_light', ['gauge', plate(0, 0.7, 0.3)]), group('light', ['dial', plate(0, 0.7, 0.5)])] }), { head: null, tail: null });
});
test('a car with no lamp named has none', () => {
  assert.deepEqual(lampsOf({ box, groups: [group('Metal', ['nose', plate(0.6, 0.4, 2.3)]), group('red', ['fin', plate(0.6, 0.4, -2.3)])] }), { head: null, tail: null });
});
test('a car whose nose is at -z has its headlamps there', () => {
  const got = lampsOf({ box, fwd: -1, groups: [group('light', ['a', plate(0.6, 0.4, -2.3)])] }); assert.ok(got.head && !got.tail);
});
test('a red light that stands in the mouth its fire leaves by is no tail lamp', () => {
  const all = lampsOf({ box, groups: [group('rear_light', ['jewel', plate(0.35, 0.75, -2.39)], ['lamp', plate(0.7, 0.6, -2.4)])] }), left = clearOf(all, [[0.35, 0.75, -2.38]]);
  assert.equal(all.tail.lamps.length, 2); assert.equal(left.tail.lamps.length, 1); assert.ok(left.tail.lamps[0].p[0] > 0.6); assert.equal(left.tail.tris.length, 18);
});
test('two pipes give two ends, at their open mouths, and a pipe far ahead of them gives none', () => {
  const got = exhaustsOf({ box, groups: [group('Metal', ['PistonExhausts', tube(0.35, 0.45, -2.2, 0.06)], ['PistonExhausts.001', tube(-0.35, 0.45, -2.2, 0.06)], ['UpperExhaust', tube(0, 0.9, -0.9, 0.06)], ['Axle', tube(0, 0.3, -2.4, 0.06)])] });
  assert.deepEqual(got.map((e) => e.p.map((x) => +x.toFixed(2))), [[-0.35, 0.45, -2.2], [0.35, 0.45, -2.2]]); assert.ok(got.every((e) => Math.abs(e.r - 0.06) < 0.005));
});
test('a car without shapes is refused', () => { assert.throws(() => lampsOf(null), /needed/); assert.throws(() => exhaustsOf({ groups: [], box: null }), /needed/); });
test('a bang burns at once, always out of at least one pipe, and is over in its time', () => {
  const b = makeBang(() => 0.99); assert.equal(b.step(0.01), false); b.hit(0.2, 3); assert.ok(b.share.some((x) => x > 0)); assert.equal(b.step(1 / 60), true); assert.ok(b.glow > 0); assert.equal(b.step(LASTS), false); assert.equal(b.glow, 0);
});
test('a lamp comes up in half a second, not at once, and goes right out', () => {
  const f = makeFilament(); f.step(1 / 60, 1); assert.ok(f.level > 0 && f.level < 0.2); for (let t = 0; t < 0.5; t += 1 / 60) f.step(1 / 60, 1); assert.ok(f.level > 0.93); for (let t = 0; t < 2; t += 1 / 60) f.step(1 / 60, 0); assert.equal(f.level, 0);
});
