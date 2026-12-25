// hub-roadline-coarse.test.js: node --test app/test/hub-roadline-coarse.test.js
// A DUG ROAD THAT NAMES A COARSE GRID (tools/land/earthwork.cjs, `grid`): no ditch, a wider bed, and the finest grid asked only where its cut is deep. Made-up roads on made-up ground.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { layRoad, fallAt } = require('../home/world/outside/roadline.js'), { makeEarthwork } = require('../../tools/land/earthwork.cjs');

const gravel = { name: 'made up', w: 8, shoulder: 0.7, gravel: 1.2 }, GRID = 10, EDGE = gravel.w / 2 + gravel.gravel;   // m: the coarse road's grid; where its stones end
const dig = (r, before, grid) => makeEarthwork({ roads: [{ ...gravel, ...r, ...(grid ? { grid } : {}) }], before, noise: () => 0, sink: 0.15 });
const straight = (y) => layRoad({ corners: [[0, 0], [400, 0]], heights: [[0, y], ['end', y]] });
// how far the ground past a road's bed comes to lie under the bed's own edge, on level ground: a ditch's depth, or nothing
const ditchOf = (grid) => { const r = straight(5.4), half = EDGE + (grid ? Math.SQRT2 * grid : 1.2), edge = 5.4 + fallAt(0, half) - 0.15, e = dig(r, () => 5, grid); let low = Infinity; for (let v = half; v <= 60; v += 0.5) low = Math.min(low, e.shape(200, v, 5)); return edge - low; };

test('a coarse road has no ditch: past its bed the ground does not go on down, where a fine road\'s goes half a metre under', () => {
  assert.ok(ditchOf() > 0.3, `the fine road's ditch is ${ditchOf().toFixed(2)} m deep`);
  assert.ok(ditchOf(GRID) < 0.1, `the coarse road has ${ditchOf(GRID).toFixed(2)} m`);
});
test('a coarse road\'s bed lies flat a coarse triangle\'s longest side past its stones', () => {
  const r = straight(8), v = EDGE + GRID, plane = 8 + fallAt(0, v) - 0.15;
  assert.ok(Math.abs(dig(r, () => 5, GRID).shape(200, v, 5) - plane) < 0.02, 'the coarse bed is still on the road\'s plane there');
  assert.ok(dig(r, () => 5).shape(200, v, 5) < plane - 0.5, 'the fine road\'s bank has fallen away by then');
});
test('a coarse road on level ground asks nothing of the finest grid between its ends, only its own', () => {
  const e = dig(straight(5.4), () => 5, GRID);
  assert.equal(e.wants.filter(([x]) => x > 60 && x < 340).length, 0); assert.deepEqual(e.rough.map(([step, pts]) => [step, pts.length > 50]), [[GRID, true]]);
});
test('a coarse road asks for the finest grid at its two ends, where another road\'s bed lies', () => {
  const e = dig(straight(5.4), () => 5, GRID), at = (x) => e.wants.filter(([px]) => Math.abs(px - x) < 40).length;
  assert.ok(at(0) > 5 && at(400) > 5, `${at(0)} and ${at(400)} places`);
});
test('at its end a coarse road is a fine one: beside its stones the ground is left as it was, where further along its wide bed lies', () => {
  const r = straight(5.4), e = dig(r, () => 5, GRID), v = EDGE + 5;   // inside the coarse bed, past a fine road's
  assert.equal(e.shape(9, v, 5), 5); assert.ok(Math.abs(e.shape(200, v, 5) - (5.4 + fallAt(0, v) - 0.15)) < 0.02);
});
test('a coarse road asks for the finest grid where its cut is deep', () => {
  const e = dig(straight(5), () => 13, GRID);
  assert.ok(e.wants.length > 100, `${e.wants.length} places`);
});
test('a road that names no grid asks for the finest at every point, and nothing coarse', () => {
  const r = straight(5.4), e = dig(r, () => 5);
  assert.ok(e.wants.length >= r.p.length); assert.deepEqual(e.rough, []);
});
test('a coarse road still lies under its whole tar by the same hand\'s breadth', () => {
  const r = straight(8), e = dig(r, () => 5, GRID);
  for (const v of [-4, 0, 4]) assert.ok(Math.abs(e.shape(200, v, 5) - (8 + fallAt(0, v) - 0.15)) < 0.02);
});
