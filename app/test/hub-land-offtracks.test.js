'use strict';
// tools/land/offtracks.cjs: how much rock made for a high road may stand over the land beside a track. The baked land itself is asked in hub-land-clear.test.js.
const test = require('node:test'), assert = require('node:assert/strict');
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const off = require('../../tools/land/offtracks.cjs');
const lift = off({ ss, noise: () => 0, drift: [[0, 0, 6], [0, 10, 6]], circuit: [[5000, 0, 6]] }), HIGH = { q: 30, y: 365 };   // a road 30 m on, 365 m up

test('no made rock on the floor or the foot of the wall beside the drift track', () => { for (const [d, h] of [[10, 5], [50, 5], [80, 60], [120, 109], [190, 40]]) assert.equal(lift(d, 0, h, HIGH, () => h), 0, `${d} m off, land ${h} m high`); });
test('none close to the tar, however high the rock there', () => assert.equal(lift(28, 0, 260, HIGH, () => 260), 0));
test('the old cliff may be built up to the road that stands on it', () => assert.ok(197 + lift(84, 0, 197, { q: 0, y: 365 }, () => 197) >= 365));
test('beside the road the old wall is left as it was a few tens of metres down', () => assert.equal(lift(90, 0, 210, HIGH, () => 210), 0));
test('beside the race circuit the bank from the tar is gentle', () => { assert.equal(lift(5007, 0, 5, HIGH, () => 5), 0); assert.ok(lift(5030, 0, 5, HIGH, () => 5) < 20); });
test('far from both nothing is held back', () => assert.equal(lift(2000, 2000, 5, HIGH, () => 5), Infinity));
test('a road out of reach asks for no rock', () => assert.equal(lift(90, 0, 210, null, () => 210), 0));
test('a track without points is refused', () => assert.throws(() => off({ ss, noise: () => 0, drift: [], circuit: [[0, 0, 6]] }), /without points/));
