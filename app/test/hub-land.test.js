// hub-land.test.js: node --test app/test/hub-land.test.js. The baked land round the hub (app/home/world/outside/land.js reads land.bin, which
// tools/hub-land.cjs makes): its heights where the hub stands, on the open ground, along the track and at the walls. How it looks is seen in stills.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const L = require('../home/world/outside/land.js');
const { plantAt } = require('../home/world/outside/plant.js');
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

test('the walls stand about ten degrees over the horizon most of the way round, with gaps between them', () => {
  const up = Array.from({ length: 360 }, (_, a) => rise(a)), high = up.filter((e) => e >= 9).length, gaps = up.filter((e, i) => e < 7 && up[(i + 359) % 360] >= 7).length;
  assert.ok(high >= 200, `${high} of 360 degrees at 9 degrees or more`);
  assert.ok(gaps >= 3 && gaps <= 9, `${gaps} gaps`);
});

test('every gap shows land standing behind it, never an empty horizon', () => {
  for (let a = 0; a < 360; a++) assert.ok(rise(a) > 2, `${rise(a).toFixed(1)} degrees at ${a}`);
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

test('the drawn surface has no crack where the fine grid meets the coarse one', () => {
  const ps = land.patches(16), near = ps.find((p) => !p.far && p.sector === 3), far = ps.find((p) => p.far && p.sector === 3), k = L.FAR_N / L.NEAR_N, w = L.NEAR_N / 16 + 1, o = near.position.length - w * 3;
  for (let c = 0; c < w - 1; c++) for (let m = 0; m < k; m++) for (let q = 0; q < 3; q++) {
    const want = near.position[o + c * 3 + q] * (1 - m / k) + near.position[o + (c + 1) * 3 + q] * (m / k); assert.ok(Math.abs(far.position[(c * k + m) * 3 + q] - want) < 1e-2); }
});

// how high the land stands toward a bearing, read off the horizon grid at a place
const horizonAt = (x, z, bearing) => { const hz = new Uint8Array(L.SKY_A * L.SKY_R * 2); land.horizonFor(bearing, hz); const i = Math.floor(((Math.atan2(z, x) / (2 * Math.PI)) + 1) % 1 * L.SKY_A), j = Math.floor(Math.hypot(x, z) / L.OUT_R * L.SKY_R); return hz[(j * L.SKY_A + i) * 2] / 255 * L.HZ_MAX; };

test('the horizon toward a butte is high and away from it is low', () => {
  const b = L.BUTTES[1], c = Math.cos(b.a * RAD), s = Math.sin(b.a * RAD), to = horizonAt(400 * c, 400 * s, b.a * RAD), from = horizonAt(400 * c, 400 * s, (b.a + 180) * RAD);
  assert.ok(to > 18, `${to} degrees toward it`); assert.ok(from < 14, `${from} degrees away`);
});

test('a thin spire throws one unbroken shadow', () => {
  const b = L.BUTTES[0], bx = b.d * Math.cos(b.a * RAD), bz = b.d * Math.sin(b.a * RAD), dir = 2 * Math.PI / L.DIRS * 6;   // a baked direction, so nothing is blended
  for (let d = 150; d <= 700; d += 25) { const e = horizonAt(bx - Math.cos(dir) * d, bz - Math.sin(dir) * d, dir), want = Math.atan2(b.h - 30, d) / RAD; assert.ok(e > want * 0.6, `${e.toFixed(1)} degrees at ${d} m behind it, ${want.toFixed(1)} expected`); }
});

test('a file for another grid, a file that is not land, and a place that is no number are refused', () => {
  assert.throws(() => L.parseLand(buf.slice(0, 1000)), /made for another grid/);
  assert.throws(() => L.parseLand(new ArrayBuffer(L.BYTES)), /not a land file/);
  assert.throws(() => L.parseLand(null), /needs an ArrayBuffer/);
  assert.throws(() => land.at(NaN, 0), /finite/);
  assert.throws(() => land.patches(7), /do not divide/);
  assert.throws(() => land.horizonFor(NaN, new Uint8Array(4)), /finite/);
});
