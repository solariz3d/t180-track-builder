// hub-lake.test.js: node --test app/test/hub-lake.test.js. The sheet the lake behind the dam is drawn with (app/home/world/outside/landdraw.js, its outline made by
// tools/hub-lake.cjs) against the land it lies in: walked over every place the sheet is, at each detail the land is drawn with. How it looks is seen in stills.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const L = require('../home/world/outside/land.js');
const { LAKE, AREAS, toLocal } = require('../home/world/areas/plan.js');

const file = fs.readFileSync(path.join(__dirname, '../home/world/outside/land.bin'));
const land = L.parseLand(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
const C = 2.5, X0 = 0, Z0 = 1500, W = 1921, H = 1441, N = W * H, dam = AREAS.dam;   // the land's finest points, over 4.8 by 3.6 km round the lake
const x = (q) => X0 + (q % W) * C, z = (q) => Z0 + Math.floor(q / W) * C;
const shut = new Uint8Array(N); for (let q = 0; q < N; q++) { const [s, o] = toLocal(dam, x(q), z(q)); shut[q] = o > -70 && Math.hypot(s, o - dam.arch.zc) < dam.arch.r - 1 ? 1 : 0; }   // no water is drawn there: the dam's dry side

// the land with every k-th point of its tiles, as indexFor(k) joins them
const cache = {};
function drawn(k) {
  if (cache[k]) return cache[k];
  const h = new Float32Array(N).fill(NaN);
  for (const t of land.tiles) { const e = t.step >= 20 ? 1 : k, s = t.step * e, n = L.TILE_N / e, y = (i, j) => t.h[(j * (L.TILE_N + 1) + i) * e];
    for (let j = Math.max(0, (t.z0 - Z0) / C); j <= Math.min(H - 1, (t.z0 + t.size - Z0) / C); j++) for (let i = Math.max(0, (t.x0 - X0) / C); i <= Math.min(W - 1, (t.x0 + t.size - X0) / C); i++) {
      const a = (X0 + i * C - t.x0) / s, b = (Z0 + j * C - t.z0) / s, p = Math.min(n - 1, Math.floor(a)), q = Math.min(n - 1, Math.floor(b)), u = a - p, v = b - q;
      h[j * W + i] = u + v <= 1 ? y(p, q) + (y(p + 1, q) - y(p, q)) * u + (y(p, q + 1) - y(p, q)) * v : y(p + 1, q + 1) + (y(p, q + 1) - y(p + 1, q + 1)) * (1 - u) + (y(p + 1, q) - y(p + 1, q + 1)) * (1 - v); } }
  // what the lake's water reaches from where its two arms meet
  const wet = new Uint8Array(N), [sx, sz] = LAKE.arms[0].p[1], from = Math.round((sz - Z0) / C) * W + Math.round((sx - X0) / C), todo = [from]; wet[from] = 1;
  while (todo.length) { const q = todo.pop(); for (const o of [q - 1, q + 1, q - W, q + W]) if (!wet[o] && h[o] < LAKE.level && !shut[o]) { wet[o] = 1; todo.push(o); } }
  return (cache[k] = { h, wet });
}
// the points of the grid the lake's sheet covers, read from the mesh itself
let laid = null;
async function sheet() {
  if (laid) return laid;
  const THREE = await import('../vendor/three/build/three.webgpu.js'), { drawLake } = await import('../home/world/outside/landdraw.js');
  const m = drawLake({ lake: LAKE, mat: new THREE.MeshBasicMaterial() }), p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count, on = new Uint8Array(N), ups = [];
  for (let t = 0; t < n; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => { const i = ix ? ix.getX(t + k) : t + k; return [p.getX(i), p.getZ(i)]; }), side = (o, d, X, Z) => (d[0] - o[0]) * (Z - o[1]) - (d[1] - o[1]) * (X - o[0]), up = -side(a, b, ...c); ups.push(up);
    for (let j = Math.ceil((Math.min(a[1], b[1], c[1]) - Z0) / C); Z0 + j * C <= Math.max(a[1], b[1], c[1]); j++) for (let i = Math.ceil((Math.min(a[0], b[0], c[0]) - X0) / C); X0 + i * C <= Math.max(a[0], b[0], c[0]); i++) {
      const X = X0 + i * C, Z = Z0 + j * C, d = [side(a, b, X, Z), side(b, c, X, Z), side(c, a, X, Z)]; if (d.every((e) => e >= 0) || d.every((e) => e <= 0)) { assert.ok(i >= 0 && j >= 0 && i < W && j < H, 'the sheet leaves the ground looked at'); on[j * W + i] = 1; } } }
  return (laid = { on, ups, y: m.position.y, normal: m.geometry.attributes.normal });
}
const where = (list) => `${list.length} points (${Math.round(list.length * C * C)} m2), such as ${list.slice(0, 3).map((q) => `${x(q)}, ${z(q)}`).join(' and ')}`;

for (const k of [1, 2, 4]) {
  const how = k === 1 ? 'every point' : `every ${k}${k === 2 ? 'nd' : 'th'} point`;
  test(`no water lies on low ground the lake cannot reach, the land drawn with ${how}`, async () => {
    const { on } = await sheet(), { h, wet } = drawn(k), out = [], reached = [1, 2, 4].map((e) => drawn(e).wet); for (let q = 0; q < N; q++) if (on[q] && h[q] < LAKE.level && !wet[q] && !shut[q] && !reached.some((r) => r[q])) out.push(q);
    assert.equal(out.length, 0, where(out));
  });
  test(`the water covers all the lake reaches and runs in under the rock, the land drawn with ${how}`, async () => {
    const { on } = await sheet(), { wet } = drawn(k), bare = []; let shore = 0;
    const dry = (q) => [1, 2, 4].some((e) => drawn(e).h[q] < LAKE.level && !drawn(e).wet[q]), pit = (q) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (dry(q + j * W + i)) return true; return false; };   // the sheet stops short of a dry pit right behind the shore
    for (let q = 0; q < N; q++) if (wet[q]) { if (!on[q]) bare.push(q); for (const o of [q - 1, q + 1, q - W, q + W]) if (!wet[o]) { shore++; if (!on[o] && !pit(o)) bare.push(o); } }
    assert.ok(shore > 3000, `${shore} points of shore walked`); assert.equal(bare.length, 0, where(bare));
  });
}

test('the sheet lies at the lake\'s level and faces up', async () => {
  const { ups, y, normal } = await sheet(); assert.equal(y, LAKE.level); assert.ok(ups.every((u) => u > 0));
  for (let i = 0; i < normal.count; i++) assert.ok(normal.getY(i) > 0.999);
});
