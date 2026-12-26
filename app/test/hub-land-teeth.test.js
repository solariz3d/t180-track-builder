// hub-land-teeth.test.js: node --test app/test/hub-land-teeth.test.js. The edges of a road's cut rounded off on the finished tiles (tools/land/teeth.cjs), on a small land made here.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { trim, BESIDE } = require('../../tools/land/teeth.cjs');
// a land of 160 m by 160 in tiles of 32 quads: three of 2.5 m a point and four of 1.25 where the fourth would be; a wall 40 m high runs slantwise over it, 12 to 30 m from a level road
const n = 32, V = n + 1, half = 80, C = Math.SQRT1_2, off = (x, z) => (x - z) * C, road = { p: [[-80, -80], [80, 80]], y: [0, 0], w: 8 };
const land = (f) => [[-80, -80, 2.5], [0, -80, 2.5], [-80, 0, 2.5], [0, 0, 1.25], [40, 0, 1.25], [0, 40, 1.25], [40, 40, 1.25]].map(([x0, z0, step]) => ({ x0, z0, step, heights: Float32Array.from({ length: V * V }, (_, k) => f(x0 + (k % V) * step, z0 + Math.floor(k / V) * step)) }));
const cut = (x, z) => (off(x, z) > 14 && off(x, z) < 40 ? 40 : 0);
// a fine tile's edge lies on its coarser neighbour's, as tools/hub-land.cjs lays it: between two of that one's points it is their mean
const wall = (x, z) => (x === 0 && z % 2.5 ? (cut(x, z - 1.25) + cut(x, z + 1.25)) / 2 : z === 0 && x % 2.5 ? (cut(x - 1.25, z) + cut(x + 1.25, z)) / 2 : cut(x, z)), each = (tiles, f) => tiles.forEach((t) => t.heights.forEach((h, k) => f(t.x0 + (k % V) * t.step, t.z0 + Math.floor(k / V) * t.step, h, t, k)));

test('the edge of a cut comes down, nothing is raised and the road\'s bed does not move', () => {
  const tiles = land(wall), r = trim(tiles, { roads: [road], n, half }); assert.ok(r.taken > 50, `${r.taken} points`); let low = 0;
  each(tiles, (x, z, h) => { const was = wall(x, z); assert.ok(h <= was + 1e-3, `raised to ${h} at ${x}, ${z}`); if (Math.abs(off(x, z)) < road.w / 2 + BESIDE[0]) assert.equal(h, was); if (h < was - 1) low++; }); assert.ok(low > 0);
});
test('a place two tiles share has one height, also where their points stand unlike far apart', () => {
  const tiles = land(wall), at = new Map(); trim(tiles, { roads: [road], n, half }); let shared = 0;
  each(tiles, (x, z, h) => { const k = `${x},${z}`; if (at.has(k)) { shared++; assert.ok(Math.abs(at.get(k) - h) < 1e-3, `${at.get(k)} and ${h} at ${k}`); } at.set(k, h); }); assert.ok(shared > 100);
});
test('flat ground stays as it is, and so does all of it when no road asks', () => {
  const flat = land(() => 7); assert.deepEqual(trim(flat, { roads: [road], n, half }), { taken: 0, most: 0 }); each(flat, (x, z, h) => assert.equal(h, 7));
  const none = land(wall); trim(none, { roads: [], n, half }); each(none, (x, z, h) => assert.equal(h, wall(x, z)));
});
