// hub-sound-thunder.test.js: node --test app/test/hub-sound-thunder.test.js. What makes a car fill the hub (app/home/world/sound/thunder.js): the sums a wrong one of which would only be
// heard as "something is off": the low end's hard limit, and how late each thing answers. What it sounds like is for an ear.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { press, backFrom, farSide, rocks } = require('../home/world/sound/thunder.js'), { hubSizes } = require('../home/world/hub/sizes.js');

test('the weight never goes over its limit however hard it is driven, and a silence stays one', () => {
  assert.equal(press(0), 0); let was = -Infinity; for (let x = -50; x <= 50; x += 0.01) { const y = press(x); assert.ok(Math.abs(y) <= 1 + 1e-9, `${x}: ${y}`); assert.ok(y >= was); was = y; } });
test('the curve adds the octave above, so weight is felt where 50 Hz is not heard', () => {
  const n = 4800, part = (k) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const w = 2 * Math.PI * i / n, y = press(0.4 * Math.sin(5 * w)); a += y * Math.cos(k * 5 * w); b += y * Math.sin(k * 5 * w); } return Math.hypot(a, b); }; const second = part(2) / part(1); assert.ok(second > 0.05 && second < 0.5, `${second}`); });
for (const n of [1, 14, 30]) test(`the room's far side answers within a second, across from the car, with ${n} cars`, () => {
  const S = hubSizes(n), car = [S.rr * 0.6, 1, S.rr * 0.8], at = farSide(car, S), late = backFrom(car, at); assert.ok(late > 0.2 && late < 1, `${late} s`); assert.ok(at[0] < 0 && at[2] < 0 && at.every(Number.isFinite)); assert.ok(farSide([0, 1, 0], S).every(Number.isFinite), 'and a car at the very middle is no crash'); });
test('the rocks outside answer by their real way there and back, and there is time for it in the wait', () => { const R = rocks(); assert.equal(R.length, 2); for (const at of R) { const late = backFrom([0, 0, 0], at); assert.ok(late > 4 && late < 5, `${late} s`); } });
