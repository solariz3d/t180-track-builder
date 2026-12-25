// hub-loop.test.js: node --test app/test/hub-loop.test.js
// THE SOUTH LOOP (app/home/world/outside/loop_line.js), as outside/network.js lays it: where it runs, how it bends and leans, and what it keeps clear of.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../home/world/outside/network.js'), { LOOP_ROAD, fast } = require('../home/world/outside/loop_line.js'), { AREAS } = require('../home/world/areas/plan.js'), { FENCE } = require('../home/world/areas/solartower/layout.js');

const R = N.ROADS.find((r) => r.name === 'the south loop'), ring = N.ROADS.find((r) => r.name === 'rim road'), n = R.p.length, FIELD = [AREAS.solartower.x, AREAS.solartower.z];
const toRing = (q) => Math.min(...ring.p.map((v) => Math.hypot(v[0] - q[0], v[1] - q[1]))), offFence = (q) => Math.hypot(q[0] - FIELD[0], q[1] - FIELD[1]) - FENCE;
const tightest = (from, to) => { let best = 0, at = 0; R.s.forEach((s, i) => { if (s >= from && s <= to && Math.abs(R.bend[i]) > best) { best = Math.abs(R.bend[i]); at = i; } }); return at; };

test('the loop is some 14 km long and both its ends lie on the ring\'s tar', () => {
  assert.ok(R.s[n - 1] > 13800 && R.s[n - 1] < 14400, `${R.s[n - 1].toFixed(0)} m`);
  for (const end of [R.p[0], R.p[n - 1]]) assert.ok(toRing(end) < ring.w / 2, `an end lies ${toRing(end).toFixed(1)} m from the ring's middle`);
});
test('it keeps 175 m or more off the mirrors\' fence all the way round', () => {
  const least = Math.min(...R.p.map(offFence)); assert.ok(least >= 175, `${least.toFixed(0)} m at its nearest`);
});
test('it runs beside the mirrors for more than 5.8 km, never further than 300 m off the fence there', () => {
  const beside = R.p.filter((q) => offFence(q) < 300).length * R.s[n - 1] / (n - 1); assert.ok(beside > 5800, `${beside.toFixed(0)} m`);
});
test('it crosses the river once, on a straight', () => {
  const B = N.BRIDGES.filter((b) => b.road === 'the south loop'); assert.equal(B.length, 1);
  const i = R.s.findIndex((s) => s >= (B[0].from + B[0].to) / 2); assert.equal(R.bend[i], 0); assert.ok(R.s.every((s, k) => Math.abs(s - R.s[i]) > 300 || R.bend[k] === 0), 'a bend comes within 300 m of the bridge');
});
test('it has three real corners of 200 to 250 m and no bend tighter', () => {
  const corners = [[3000, 3600], [4300, 4800], [8500, 9200]].map(([a, b]) => 1 / Math.abs(R.bend[tightest(a, b)]));
  assert.deepEqual(corners.map((r) => Math.round(r)), [200, 250, 200]); assert.ok(Math.max(...R.bend.map(Math.abs)) <= 1 / 199.5);
});
test('it leans into every bend, 7 % at the most, toward the mirrors where it runs round them', () => {
  assert.ok(Math.abs(Math.max(...R.lean.map(Math.abs)) - 0.07) < 1e-9);
  const i = tightest(1200, 2000), a = R.p[i - 1], b = R.p[i + 1], right = [-(b[1] - a[1]), b[0] - a[0]], toField = [FIELD[0] - R.p[i][0], FIELD[1] - R.p[i][1]], side = Math.sign(right[0] * toField[0] + right[1] * toField[1]);
  assert.ok(R.lean[i] * side < -0.05, `the tar rises ${(100 * R.lean[i] * side).toFixed(1)} % toward the field's side`);   // lean: the rise toward the road's own right
});
test('it is level across where it meets the ring, at both ends', () => { assert.deepEqual([R.lean[0], R.lean[n - 1]].map(Math.abs), [0, 0]); });
test('it is level along its first and last metres too: the ring takes the height of a road that meets it, and one that came in climbing would tilt it', () => {
  const off = R.y.map((y, i) => (R.s[i] < 8 ? Math.abs(y - R.y[0]) : R.s[n - 1] - R.s[i] < 8 ? Math.abs(y - R.y[n - 1]) : 0)); assert.ok(Math.max(...off) < 0.01, `${Math.max(...off).toFixed(3)} m`);
});
test('a fast road leans where roadline would not: 5 % and more at 1,200 m of radius', () => {
  const s = [0, 100, 200, 300, 400], made = fast({ s, bend: s.map(() => 1 / 1200) }); assert.ok(made.lean[2] < -0.05 && made.lean[2] >= -0.07);
});
test('no two neighbouring pieces of it differ in direction by a degree: it has no kink', () => {
  let worst = 0; for (let i = 1; i + 1 < n; i++) { const u = [R.p[i][0] - R.p[i - 1][0], R.p[i][1] - R.p[i - 1][1]], w = [R.p[i + 1][0] - R.p[i][0], R.p[i + 1][1] - R.p[i][1]]; worst = Math.max(worst, Math.abs(Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1]))); }
  assert.ok(worst * 180 / Math.PI < 1.2, `${(worst * 180 / Math.PI).toFixed(2)} degrees`);
});
test('its ground may lie on a 10 m grid, and it is 12 m of tar', () => { assert.deepEqual([R.grid, R.w, LOOP_ROAD.grid], [10, 12, 10]); });
