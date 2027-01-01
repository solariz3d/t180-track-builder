// hub-land-faces.test.js: node --test app/test/hub-land-faces.test.js. The faces of the canyon's rock (tools/land/faces.cjs), on lands made here.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const F = require('../../tools/land/faces.cjs')({ ss, mix });

test('what is already a plane stays that plane', () => { const f = F.facet((x, z) => 3 * x - 2 * z + 7, 80); for (let i = 0; i < 500; i++) { const x = i * 37.3 - 9000, z = 5000 - i * 21.7; assert.ok(Math.abs(f(x, z) - (3 * x - 2 * z + 7)) < 1e-6); } });
test('a curved wall is made of flat pieces: nearly every three points close together lie on one line', () => {
  const f = F.facet((x, z) => 300 * Math.sin(x / 200) * Math.cos(z / 170), 80); let flat = 0; for (let i = 0; i < 2000; i++) { const x = i * 3.1 - 3000, z = i * 1.7; if (Math.abs(f(x - 2, z) + f(x + 2, z) - 2 * f(x, z)) < 1e-6) flat++; } assert.ok(flat > 1700, `${flat} of 2000`); });
test('no two beds break in the same places', () => {
  const at = Array.from({ length: 4000 }, (_, i) => [(i % 80) * 31, Math.floor(i / 80) * 29]), of = (k) => at.map(([x, z]) => F.panel(k, x, z)), like = (a, b) => { const m = (v) => v.reduce((p, q) => p + q, 0) / v.length, p = m(a), q = m(b); let s = 0, u = 0, w = 0; a.forEach((v, i) => { s += (v - p) * (b[i] - q); u += (v - p) ** 2; w += (b[i] - q) ** 2; }); return s / Math.sqrt(u * w); };
  const beds = [0, 1, 2, 3].map(of); assert.ok(like(beds[0], beds[0]) > 0.999); for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) assert.ok(Math.abs(like(beds[i], beds[j])) < 0.12, `beds ${j} and ${i}: ${like(beds[i], beds[j])}`); });
test('the outer wall rises from a foot outside the plateau\'s edge, and is full height well inside it', () => {
  const half = 2000, d = F.behind(F.outer((x, z) => Math.hypot(x, z) - 1200, half), half);
  for (let a = 0; a < 360; a += 7) { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); assert.ok(d(1290 * c, 1290 * s) < 0, `${a} deg: rock past its foot`); assert.ok(d(1235 * c, 1235 * s) > 0, `${a} deg: no rubble`); assert.ok(d(900 * c, 900 * s) > 400, `${a} deg: not full height`); } });
test('a land with no plateau has no outer wall', () => { const d = F.behind(F.outer(() => 1, 400), 400); assert.ok(d(0, 0) < 0); });
test('the rock under a road and a place is held whole, and none of it far off', () => {
  const N = 101, h = F.held({ N, cell: 5, half: 250, lines: [{ p: [[-200, 0], [200, 0]], near: 30, far: 90 }], places: [{ x: 0, z: 200, reach: 20, outside: (x, z) => Math.hypot(x, z - 200) - 20, near: 10, far: 30 }] }), at = (x, z) => h[Math.round((z + 250) / 5) * N + Math.round((x + 250) / 5)];
  assert.equal(at(0, 0), 1); assert.equal(at(103, 25), 1); assert.equal(at(0, -100), 0); assert.equal(at(0, 205), 1); assert.equal(at(100, 200), 0); const mid = at(0, -60); assert.ok(mid > 0 && mid < 1); });
test('beside a road along the edge the outer wall is full height before the road\'s ground begins, and elsewhere it is as it was', () => {
  const half = 2000, dist = F.outer((x, z) => Math.hypot(x, z) - 1200, half), depth = F.depthOf(dist, half), plain = F.behind(dist, half), steep = F.behind(dist, half, F.room([[1170, 0, 30 + F.FOOT]])); const full = plain(1200 + F.FOOT - F.WHOLE, 0);
  assert.ok(Math.abs(depth(1170, 0) - 30) < 15); assert.ok(plain(1170, 0) < 0.6 * full, 'there is room without it'); assert.ok(steep(1165, 0) > 0.85 * full, `${steep(1165, 0)} of ${full}`); assert.ok(steep(1300, 0) < 0, 'its foot moved out'); assert.equal(steep(-1100, 0), plain(-1100, 0)); });
test('where a step leans on it the outer wall\'s rubble is steeper than a car climbs', () => { const r = F.room([[0, 0, 1]]), most = 62 / 90; assert.ok(r(0, 0) * most > 1.5 && r(150, 0) * most > 1.5); assert.equal(r(400, 0), 1); assert.equal(F.room([])(0, 0), 1); });
// a land of the hub's size with one tile of it at 5 m a point, and on that a wall 130 m high along x. foot(x): where the wall stands, in z
async function walled(foot) { const L = await import('../home/world/outside/land.js'), V = L.TILE_N + 1, tiles = [], h = (x, z) => 130 * Math.min(1, Math.max(0, (z - foot(x)) / 12)), put = (x0, z0, step) => tiles.push({ x0, z0, step, cover: null, heights: Float32Array.from({ length: V * V }, (_, k) => h(x0 + (k % V) * step, z0 + Math.floor(k / V) * step)) });
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) (function walk(x0, z0, step) { const size = step * L.TILE_N; if (step > 5 && x0 <= 300 && z0 <= 300 && x0 + size > 300 && z0 + size > 300) { for (const a of [0, 1]) for (const b of [0, 1]) walk(x0 + a * size / 2, z0 + b * size / 2, step / 2); } else put(x0, z0, step); })(i * 2560 - L.HALF, j * 2560 - L.HALF, 20);
  const land = L.parseLand(L.packLand(tiles, new Uint8Array(L.SKY_N * L.SKY_N))), t = land.tiles.find((q) => q.step === 5 && q.x0 === 0 && q.z0 === 0), m = land.meshOf(t), steep = []; for (let j = 4; j < V - 4; j++) for (let i = 4; i < V - 4; i++) { const k = 4 * (j * V + i), [x, y, z] = m.normal.subarray(k, k + 3); if (y < 40) steep.push({ x: i * 5, turn: Math.abs(Math.atan2(x, -z)) * 180 / Math.PI }); } return steep; }
test('the light lies even on a flat wall whose points stand a metre before and behind it', async () => { const uneven = (x) => 300 + [1.2, -1, 0.4, -1.3, 1, -0.2, 1.3][((Math.round(x / 5) % 7) + 7) % 7], on = await walled(uneven); assert.ok(on.length > 200, `${on.length} points`); const most = Math.max(...on.map((q) => q.turn)); assert.ok(most < 12, `a point looks ${most.toFixed(0)} deg off`); });
test('the side of a deep slot keeps its own way to look', async () => { const on = await walled((x) => (x > 280 && x < 340 ? 360 : 300)); assert.ok(on.some((q) => q.turn > 60), 'no point looks along the wall'); });
