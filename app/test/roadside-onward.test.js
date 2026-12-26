'use strict';
// app/test/roadside-onward.test.js: THE PAINT RUNS ON FROM ROAD TO ROAD (app/home/world/roadside/onward.js): two roads that meet end to end show the same middle line there, whatever each would
// choose alone; a line changes between two dashes; and a whole number of dashes goes into every road
const { test } = require('node:test'), assert = require('node:assert/strict');
const { onwardOf, middleAt, bendsOf, dashOf } = require('../home/world/roadside/onward.js'), { ROADS, runs } = require('../home/world/outside/network.js'), { MEETS } = require('../home/world/hub/roads_meets.js');

const arc = (from, r, sweep, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const a = sweep * i / n; return [from[0] + r * Math.sin(a), from[1] + r * (1 - Math.cos(a))]; });
const flat = (x0, x1) => Array.from({ length: Math.round((x1 - x0) / 5) + 1 }, (_, i) => [x0 + 5 * i, 0]), road = (name, p, more = {}) => ({ name, kind: 'paved', w: 8, p, ...more });
const long = (r) => runs(r.p).at(-1), line = (r, roads) => middleAt(r, roads, bendsOf(r));

test('a bend just past a joint is seen from the road before it, so both have the double line there', () => {
  const a = road('a', flat(-200, 0)), b = road('b', arc([0, 0], 40, 1)); assert.equal(line(a, [a])(200), 1); assert.equal(line(a, [a, b])(200), 2); assert.equal(line(b, [a, b])(0), 2); assert.equal(line(a, [a, b])(100), 1);
});
test('the same holds where the second road is laid the other way about', () => {
  const a = road('a', flat(-200, 0)), b = road('b', arc([0, 0], 40, 1).reverse()); assert.equal(line(a, [a, b])(200), 2); assert.equal(line(b, [a, b])(long(b)), 2);
});
test('a road that comes in from the side is not one that goes on', () => {
  const a = road('a', flat(-200, 0)), b = road('b', [[0, 0], [0, 50], [0, 100]]); assert.deepEqual(onwardOf([a, b])('a'), [null, null]);
});
test('the line across the end of a road has a double line before it', () => { const a = road('a', flat(-200, 0), { bar: true }); assert.equal(line(a, [a])(200), 2); assert.equal(line(a, [a])(145), 2); assert.equal(line(a, [a])(100), 1); });
test('the line never changes within a dash', () => {
  const bad = []; for (const r of ROADS) { if (r.kind !== 'paved') continue; const at = line(r, ROADS), L = long(r), cell = 9 * dashOf(L); for (let k = 0; k * cell <= L + 1e-6; k++) { const s = [-1.6, 0, 1.6].map((d) => at(Math.min(L, Math.max(0, k * cell + d)))); if (new Set(s).size > 1) bad.push(`${r.name}, ${Math.round(k * cell)} m`); } } assert.deepEqual(bad, []);
});
test('every road begins and ends in the middle of a dash, drawn no more than a twentieth longer or shorter where it is 100 m or more', () => {
  for (const L of [5, 100, 113.4, 28011]) { const n = L / (9 * dashOf(L)); assert.ok(Math.abs(n - Math.round(n)) < 1e-9, `${L} m`); if (L >= 100) assert.ok(Math.abs(dashOf(L) - 1) <= 0.05, `${L} m: ${dashOf(L)}`); }
});
test('wherever a road of the map goes on into another, both show the same line', () => {
  const on = onwardOf(ROADS), all = [...ROADS, ...ROADS.flatMap((r) => (r.onto ? [r.onto] : []))], at = (name, end) => { const r = all.find((q) => q.name === name); return line(r, ROADS)(end ? long(r) : 0); }; let n = 0;
  for (const r of ROADS) on(r.name).forEach((e, end) => { if (e) for (const o of e.to) { n++; assert.equal(at(r.name, end), at(o.road.name, o.end), `${r.name} and ${o.road.name}`); } }); assert.ok(n > 20, `${n} joints`);
  for (const m of MEETS) assert.equal(at(m.road, m.end), 2, m.road);
});
