// hub-roadline.test.js: node --test app/test/hub-roadline.test.js
// A ROAD LAID AS A SURVEYOR LAYS IT (app/home/world/outside/roadline.js) AND THE GROUND DUG FOR IT (tools/land/earthwork.cjs), on made-up roads and made-up ground.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { layRoad, leanFor, fallAt, CROWN, FULL } = require('../home/world/outside/roadline.js'), { makeEarthwork } = require('../../tools/land/earthwork.cjs');

const S_BEND = { corners: [[0, 0], [200, 0, 60], [320, 160, 90], [560, 160]], heights: [[0, 5], [200, 12], [420, 6], ['end', 6]] };
const road = () => layRoad(S_BEND), tightest = (r, sign) => Math.max(...r.bend.map((b) => b * sign));
const gravel = { name: 'made up', w: 8, shoulder: 0.7, gravel: 1.2 };
const dig = (r, before) => makeEarthwork({ roads: [{ ...gravel, ...r }], before, noise: () => 0, sink: 0.15 });
const straight = (y) => layRoad({ corners: [[0, 0], [400, 0]], heights: [[0, y], ['end', y]] });

test('the road runs from its first corner to its last', () => { const { p } = road(); assert.deepEqual([p[0], p[p.length - 1]].map((q) => q.map((v) => Math.round(v * 1e6) / 1e6)), [[0, 0], [560, 160]]); });
test('a bend is as wide as it was asked to be', () => { assert.ok(Math.abs(1 / tightest(road(), 1) - 60) < 0.5); });
test('a bend eases in: its curve never grows by more than a step from one point to the next', () => { const { bend } = road(); assert.ok(bend.every((b, i) => !i || Math.abs(b - bend[i - 1]) < 1 / 60 / 6)); });
test('a right-hand bend leans down to the right', () => { const r = road(), i = r.bend.indexOf(tightest(r, 1)); assert.ok(r.lean[i + 2] < -0.06); });
test('the road is level across where it begins, to meet another', () => { assert.equal(Math.abs(road().lean[0]), 0); });
test('no lean is steeper than FULL', () => { assert.equal(Math.abs(leanFor(1 / 20)), FULL); });
test('a straight sheds its rain to both sides alike', () => { assert.deepEqual([fallAt(0, 4), fallAt(0, -4)], [-4 * CROWN, -4 * CROWN]); });
test('a crest is soft: the grade never jumps by more than 1 % from one point to the next', () => { const { y, s } = road(), g = y.slice(1).map((v, i) => (v - y[i]) / (s[i + 1] - s[i])); assert.ok(g.every((v, i) => !i || Math.abs(v - g[i - 1]) < 0.01)); });
test('two corners too close for their bends are refused, by number', () => { assert.throws(() => layRoad({ ...S_BEND, corners: [[0, 0], [200, 0, 60], [230, 40, 90], [560, 160]] }), /corner 2 .* before the one ahead of it ends/); });
test('a corner with no radius is refused', () => { assert.throws(() => layRoad({ ...S_BEND, corners: [[0, 0], [200, 0], [560, 160]] }), /corner 1 has no radius/); });

test('the ground lies under the whole road by the same hand\'s breadth, lean and all', () => { const r = road(), e = dig(r, () => 9), i = r.bend.indexOf(tightest(r, 1)) + 2, a = r.p[i - 1], b = r.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (const v of [-4, 0, 4]) assert.ok(Math.abs(e.shape(r.p[i][0] - (b[1] - a[1]) / l * v, r.p[i][1] + (b[0] - a[0]) / l * v, 9) - (r.y[i] + fallAt(r.lean[i], v) - 0.15)) < 0.02); });
test('a cut has a ditch between the road and its face', () => { const e = dig(straight(5), () => 13), low = Math.min(...[7, 8, 9, 10, 11].map((v) => e.shape(200, v, 13))); assert.ok(low < 5 - 0.5 && e.shape(200, 24, 13) > 9); });
test('a bank falls to the old ground and never under it', () => { const e = dig(straight(8), () => 5), h = [7, 10, 14, 18, 24, 30, 40].map((v) => e.shape(200, v, 5)); assert.ok(h.every((y, i) => y >= 4.6 && (!i || y <= h[i - 1] + 0.41)) && h[6] === 5); });
test('ground out of the road\'s reach comes back as it was', () => { assert.equal(dig(straight(5), () => 13).shape(200, 90, 13), 13); });
test('a road with no lean is left to the old way', () => { const r = straight(5); delete r.lean; assert.equal(dig(r, () => 13).shape(200, 0, 13), 13); });
