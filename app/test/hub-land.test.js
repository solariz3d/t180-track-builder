// hub-land.test.js: node --test app/test/hub-land.test.js. The baked land round the hub (app/home/world/outside/land.js reads land.bin, which
// tools/hub-land.cjs makes): its heights where the hub stands, on the open ground, along the track and at the walls. How it looks is seen in stills.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const L = require('../home/world/outside/land.js');
const { plantAt } = require('../home/world/outside/plant.js');
const { FAR_CITY } = require('../home/world/areas/plan.js');
const { scatter } = require('../home/world/outside/scatter.js');

const file = fs.readFileSync(path.join(__dirname, '../home/world/outside/land.bin'));
const buf = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), land = L.parseLand(buf);
const RAD = Math.PI / 180, at = (deg, r) => land.at(r * Math.cos(deg * RAD), r * Math.sin(deg * RAD));
const steep = (x, z) => { const n = land.normalAt(x, z); return Math.hypot(n[0], n[2]) / n[1]; };
// the highest the land stands over the hub's horizon in one direction, in degrees, looking from 2 m up at its middle
const rise = (deg, r0 = L.CLEAR_R) => { let best = -90; for (let r = r0; r < L.OUT_R; r += 10) best = Math.max(best, Math.atan2(at(deg, r) - 2, r) / RAD); return best; };

test('the ground is dead level a little under the floor wherever the hub stands', () => {
  for (let r = 0; r <= L.FLAT.r; r += 5) for (let a = 0; a < 360; a += 7) assert.ok(Math.abs(at(a, r) - L.FLAT.y) < 0.005, `${at(a, r)} m at ${r} m, ${a} deg`);
});

test('the level ground runs into the land round it with no step', () => {
  for (let a = 0; a < 360; a += 1) assert.ok(Math.abs(at(a, L.FLAT.r + 5) - L.FLAT.y) < 0.15, `${at(a, L.FLAT.r + 5)} m at ${a} deg`);
});

test('the clear ring is gentle ground everywhere but on its buttes', () => {
  const B = L.BUTTES.map((b) => [b.d * Math.cos(b.a * RAD), b.d * Math.sin(b.a * RAD), b.r + b.foot + 60]);
  for (let r = 135; r < L.CLEAR_R - 20; r += 9) for (let a = 0; a < 360; a += 1.5) {
    const x = r * Math.cos(a * RAD), z = r * Math.sin(a * RAD); if (B.some(([bx, bz, R]) => Math.hypot(x - bx, z - bz) < R)) continue;
    assert.ok(steep(x, z) < 0.3, `a slope of ${steep(x, z).toFixed(2)} at ${r} m, ${a} deg`); assert.ok(Math.abs(land.at(x, z)) < 16, `${land.at(x, z)} m high at ${r} m, ${a} deg`);
  }
});

test('the walls stand seven to ten degrees over the horizon more than half the way round, with gaps between them', () => {
  const up = Array.from({ length: 360 }, (_, a) => rise(a)), high = up.filter((e) => e >= 7).length, gaps = up.filter((e, i) => e < 5 && up[(i + 359) % 360] >= 5).length;
  assert.ok(high >= 185, `${high} of 360 degrees at 7 degrees or more`);
  assert.ok(gaps >= 4 && gaps <= 10, `${gaps} gaps`);
});

test('every gap shows land standing behind it, but for the notch left for the far city', () => {
  for (let a = 0; a < 360; a++) if (Math.abs(a - FAR_CITY.bearing) > 4) assert.ok(rise(a) > 2, `${rise(a).toFixed(1)} degrees at ${a}`);
});

test('the track leaves the gate straight and runs on open, easy ground through its gap', () => {
  assert.ok(Math.abs(L.pathAngle(L.PATH.r0) / RAD - L.PATH.gate) < 1e-9);
  let prev = null;
  for (let r = L.PATH.r0; r <= L.PATH.r1; r += 10) { const a = L.pathAngle(r), x = r * Math.cos(a), z = r * Math.sin(a), y = land.at(x, z);
    assert.ok(Math.abs(L.pathOff(x, z)) < 1e-6);
    if (prev) assert.ok(Math.abs(y - prev[2]) / Math.hypot(x - prev[0], z - prev[1]) < 0.1, `too steep at ${r} m`); prev = [x, z, y]; assert.ok(y < 20, `${y} m high at ${r} m`); }
});

test('the power plant stands on level ground outside the clear ring', () => {
  const p = plantAt(); assert.ok(Math.hypot(p.x, p.z) - p.r > L.CLEAR_R);
  for (let r = 0; r <= p.r + 25; r += 60) for (let a = 0; a < 360; a += 10) assert.ok(Math.abs(land.at(p.x + r * Math.cos(a * RAD), p.z + r * Math.sin(a * RAD)) - p.y) < 0.3, `at ${r} m, ${a} deg`);
});

test('nothing grows on a face or on the track, and the fallen rock lies on the slopes', () => {
  const d = scatter({ seed: 51, keep: 90, field: plantAt(), land: { normalAt: land.normalAt, pathOff: L.pathOff, pathHalf: L.PATH.half, pathEnd: L.PATH.r1 } });
  for (const kind of ['creosote', 'joshua', 'boulder']) for (const [x, z] of d[kind]) { assert.ok(steep(x, z) < 0.5, `${kind} on a slope of ${steep(x, z)}`); assert.ok(Math.abs(L.pathOff(x, z)) > L.PATH.half, `${kind} on the track`); }
  assert.ok(d.rubble.length > 500, `${d.rubble.length} fallen rocks`);
  for (const [x, z] of d.rubble) assert.ok(steep(x, z) > 0.35 && Math.hypot(x, z) > 400);
});

test('the drawn surface has no crack where a fine tile meets a coarse one', () => {
  let met = 0; for (const t of land.tiles) for (let q = 0; q <= L.TILE_N; q += 1) for (const [i, j, ox, oz] of [[q, 0, 0, -1], [q, L.TILE_N, 0, 1], [0, q, -1, 0], [L.TILE_N, q, 1, 0]]) {
    const x = t.x0 + i * t.step, z = t.z0 + j * t.step, e = 1e-3, px = Math.min(Math.max(x, t.x0 + e), t.x0 + t.size - e) + ox * 2 * e, pz = Math.min(Math.max(z, t.z0 + e), t.z0 + t.size - e) + oz * 2 * e;
    if (Math.abs(px) > L.HALF - 1 || Math.abs(pz) > L.HALF - 1) continue; met++; const d = Math.abs(t.h[j * (L.TILE_N + 1) + i] - land.at(px, pz)); assert.ok(d < 0.12, `${d.toFixed(2)} m at ${x}, ${z}`); }
  assert.ok(met > 50000);
});

test('a place on the line between two tiles has a height', () => {
  for (const t of land.tiles) for (let k = 0; k < 40; k++) for (const e of [0, -1e-12, 1e-12]) { const y = land.at(t.x0 + e, t.z0 + k * 7.77), w = land.at(t.x0 + k * 7.77, t.z0 + e); assert.ok(Number.isFinite(y) && Number.isFinite(w), `${t.x0}, ${t.z0}`); }
});

// the shadow the rock throws, on the 10 m grid it is drawn with
const grid = land.grid(10), sunAt = (az, el) => [Math.cos(az) * Math.cos(el * RAD), Math.sin(el * RAD), Math.sin(az) * Math.cos(el * RAD)];
const shadow = (dir, rows, casters) => { const out = new Float32Array(grid.N * grid.N); let n = 0; for (const _ of L.shadowField(grid, dir, out, rows, casters)) n++; return { n, out, at: (x, z) => out[Math.round((z + L.HALF) / 10) * grid.N + Math.round((x + L.HALF) / 10)] }; };

test('a thin spire throws one unbroken shadow, away from the sun and as long as its height asks', () => {
  const b = L.BUTTES[0], bx = b.d * Math.cos(b.a * RAD), bz = b.d * Math.sin(b.a * RAD);
  for (const az of [0.7, 2.2, 4.4]) { const s = shadow(sunAt(az, 25)); for (let d = 60; d < 460; d += 10) { const top = s.at(bx - Math.cos(az) * d, bz - Math.sin(az) * d), want = b.h - d * Math.tan(25 * RAD); assert.ok(Math.abs(top - want) < 22, `${top.toFixed(0)} m at ${d} m, ${want.toFixed(0)} expected`); }
    assert.ok(s.at(bx + Math.cos(az) * 200, bz + Math.sin(az) * 200) < 5, 'none toward the sun'); }
});

test('a shadow worked out in slices is the one worked out at once', () => {
  const d = sunAt(4, 14), a = shadow(d), b = shadow(d, 200); assert.ok(b.n > 5); assert.deepEqual(a.out, b.out);
});

test('something tall that is not ground throws a shadow too', () => {
  const d = sunAt(0, 20), s = shadow(d, Infinity, [{ x: 0, z: 0, r: 4, top: 100 }]); assert.ok(s.at(-100, 0) > 55 && s.at(-100, 0) < 70); assert.ok(shadow(d).at(-100, 0) < 5);
});

test('the triangles of a tile drawn coarser still cover all of it, and its skirt', () => {
  for (const k of [1, 2, 4]) { const ix = L.indexFor(k), n = L.TILE_N / k; assert.equal(ix.length, 6 * (n * n + 4 * n)); assert.ok(ix.every((i) => i < (L.TILE_N + 1) ** 2 + 4 * (L.TILE_N + 1))); }
  assert.throws(() => L.indexFor(3), /divide/);
});

test('a file for another grid, a file that is not land, and a place that is no number are refused', () => {
  assert.throws(() => L.parseLand(buf.slice(0, 1000)), /made for another grid/);
  assert.throws(() => L.parseLand(new ArrayBuffer(5000)), /not a land file/);
  assert.throws(() => L.parseLand(new ArrayBuffer(4)), /too short/);
  assert.throws(() => L.parseLand(null), /needs an ArrayBuffer/);
  assert.throws(() => land.at(NaN, 0), /finite/);
  assert.throws(() => [...L.shadowField(grid, [NaN, 1, 0], new Float32Array(grid.N ** 2))], /finite/);
});

test('the land is drawn after the solid things that stand on it, and under the lowest sheet that lies on it', async () => {
  const THREE = await import('../vendor/three/build/three.webgpu.js'), LD = await import('../home/world/outside/landdraw.js'), mat = new THREE.MeshBasicNodeMaterial();
  assert.ok(LD.LAND_ORDER > 0 && LD.LAND_ORDER < 0.3, `${LD.LAND_ORDER}`);
  const d = LD.drawTiles({ land: { tiles: land.tiles.slice(0, 2), meshOf: (t) => land.meshOf(t), at: land.at }, mat, mouthMat: mat, mouths: [] });
  assert.ok(d.group.children.length >= 2); for (const o of d.group.children) assert.equal(o.renderOrder, LD.LAND_ORDER, o.name);
  assert.equal(mat.depthFunc, THREE.LessDepth, 'where the land and a solid thing are equally far, the solid thing stays'); d.dispose();
});
