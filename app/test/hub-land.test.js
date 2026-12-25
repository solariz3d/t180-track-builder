// hub-land.test.js: node --test app/test/hub-land.test.js. The baked land round the hub (app/home/world/outside/land.js reads the land_*.bin files, which
// tools/hub-land.cjs makes): its heights where the hub stands, on the open ground, along the track and at the walls. How it looks is seen in stills.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const L = require('../home/world/outside/land.js');
const { plantAt } = require('../home/world/outside/plant.js');
const { FAR_CITY, AREAS, LAKE, LOOKOUT, toWorld, toLocal } = require('../home/world/areas/plan.js');
const { scatter } = require('../home/world/outside/scatter.js');

const { FILES, landBytes } = require('./landfile.js'), buf = landBytes(), land = L.parseLand(buf);
// what the network cuts into open ground: the river's valley, the ditches, the roads and the flats (outside/network.js). hub-ground.test.js holds them to their own rules
const NET = require('../home/world/outside/network.js'), CUT = [...NET.RIVER.p.map((q, i) => [q[0], q[2], NET.RIVER.half[i] + 1.4 * NET.RIVER.valley[i] + 10]), ...NET.DITCHES.flatMap((d) => d.p.map((q) => [q[0], q[2], 14])), ...NET.ROADS.flatMap((r) => r.p.map((q) => [q[0], q[1], r.w / 2 + 30])), ...NET.FLATS.map((f) => [f.x, f.z, Math.hypot(f.w, f.d) / 2 + f.blend])];
const cut = (x, z) => CUT.some(([a, b, m]) => Math.hypot(x - a, z - b) < m);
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
    const x = r * Math.cos(a * RAD), z = r * Math.sin(a * RAD); if (B.some(([bx, bz, R]) => Math.hypot(x - bx, z - bz) < R) || cut(x, z)) continue;   // a river bank is steeper, and is meant to be
    // 0.35 and not 0.3: part of this ground is drawn every 5 m now and not every 10, so the sides of its dry washes show as steep as they are
    assert.ok(steep(x, z) < 0.35, `a slope of ${steep(x, z).toFixed(2)} at ${r} m, ${a} deg`); assert.ok(Math.abs(land.at(x, z)) < 16, `${land.at(x, z)} m high at ${r} m, ${a} deg`);
  }
});

test('the walls stand seven to ten degrees over the horizon more than half the way round, with gaps between them', () => {
  const up = Array.from({ length: 360 }, (_, a) => rise(a)), high = up.filter((e) => e >= 7).length, gaps = up.filter((e, i) => e < 5 && up[(i + 359) % 360] >= 5).length;
  assert.ok(high >= 185, `${high} of 360 degrees at 7 degrees or more`);
  assert.ok(gaps >= 4 && gaps <= 10, `${gaps} gaps`);
});

// the bearings with nothing over 2 degrees behind them, as far out as the land goes: the wall that shuts it in the south stands past OUT_R
const edgeAt = (deg) => (L.HALF - 1) / Math.max(Math.abs(Math.cos(deg * RAD)), Math.abs(Math.sin(deg * RAD)));
const openAt = (height) => { const out = []; for (let a = 0; a < 360; a++) { if (Math.abs(a - FAR_CITY.bearing) <= 4) continue; let up = false; for (let r = L.CLEAR_R; r < edgeAt(a) && !up; r += 10) up = Math.atan2(height(a, r) - 2, r) / RAD > 2; if (!up) out.push(a); } return out; };

test('every gap shows land standing behind it, but for the notch left for the far city', () => {
  assert.deepEqual(openAt(at), []);
});

test('a gap cut through every wall to the land\'s edge is found where it is', () => {
  assert.deepEqual(openAt((a, r) => (a >= 224 && a <= 226 ? 0 : at(a, r))), [224, 225, 226]);
});

test('seen from the hub the tops of the rock do not end in one line', () => {
  // the height of the rock where it meets the sky, every half degree; how much of it lies in the fullest band 30 m high. A level rim has two thirds of it in one
  const tops = []; for (let a = 0; a < 360; a += 0.5) { let e = 0, y = 0; for (let r = 1000; r < 6000; r += 8) { const h = at(a, r), k = (h - 2) / r; if (k > e) { e = k; y = h; } } if (Math.atan(e) / RAD > 5) tops.push(y); }
  tops.sort((p, q) => p - q); let most = 0; for (let i = 0, j = 0; j < tops.length; j++) { while (tops[j] - tops[i] > 30) i++; most = Math.max(most, j - i + 1); }
  assert.ok(tops.length > 360, `rock over ${tops.length / 2} degrees`); assert.ok(most / tops.length <= 0.45, `${(100 * most / tops.length).toFixed(0)} % of the skyline at one height`);
});

test('the lake is held six metres over its level on every side but the dam\'s', () => {
  const S = 20, held = LAKE.level + 6, d = AREAS.dam, key = (i, j) => i * 10000 + j, q = [LAKE.arms[0].p[1].map((v) => Math.round(v / S))], seen = new Set([key(...q[0])]);
  while (q.length) { const [i, j] = q.pop(); assert.ok(Math.hypot(i * S, j * S) < 5600 && seen.size < 14000, `it runs out by ${i * S}, ${j * S}`);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = (i + a) * S, z = (j + b) * S, k = key(i + a, j + b); if (seen.has(k) || land.at(x, z) > held || toLocal(d, x, z)[1] > -10) continue; seen.add(k); q.push([i + a, j + b]); } }
});

test('the canyon stands at the dam as wide as the plan says, at every height', () => {
  const d = AREAS.dam, c = d.canyon, tall = d.crest - d.y;
  for (const z of [-90, -45, 0, 40, 65]) for (const s of [-1, 1]) for (let y = 12; y <= tall; y += 12) { const want = c.foot / 2 + (c.crest - c.foot) / 2 * y / tall; let x = 100; while (x < 340 && land.at(...toWorld(d, s * x, z)) < d.y + y) x += 1;
    assert.ok(x > want - 22 && x < want + 9, `${x} m out at ${y} m up, ${want.toFixed(0)} asked, own z ${z}`); }
  for (const s of [-1, 1]) { let top = 0; for (let x = c.crest / 2; x < c.crest / 2 + 150; x += 5) top = Math.max(top, land.at(...toWorld(d, s * x, 0))); assert.ok(top >= 450, `rock to ${top.toFixed(0)} m beside the crest`); }
});

test('nothing high stands round the lookout', () => {
  for (let r = 0; r <= 200; r += 10) for (let a = 0; a < 360; a += 12) { const y = land.at(LOOKOUT.x + r * Math.cos(a * RAD), LOOKOUT.z + r * Math.sin(a * RAD)); assert.ok(y < 345, `${y.toFixed(0)} m, ${r} m from it`); }
});

test('the track leaves the gate straight and runs on open, easy ground through its gap', () => {
  assert.ok(Math.abs(L.pathAngle(L.PATH.r0) / RAD - L.PATH.gate) < 1e-9);
  let prev = null;
  for (let r = L.PATH.r0; r <= L.PATH.r1; r += 10) { const a = L.pathAngle(r), x = r * Math.cos(a), z = r * Math.sin(a), y = land.at(x, z);
    assert.ok(Math.abs(L.pathOff(x, z)) < 1e-6);
    // its first part is a road now, with a bridge over the river: the old track begins beyond
    if (r > 640 && prev) assert.ok(Math.abs(y - prev[2]) / Math.hypot(x - prev[0], z - prev[1]) < 0.1, `too steep at ${r} m`); prev = [x, z, y]; assert.ok(y < 20, `${y} m high at ${r} m`); }
});

test('the power plant stands on level ground outside the clear ring', () => {
  const p = plantAt(); assert.ok(Math.hypot(p.x, p.z) - p.r > L.CLEAR_R);
  for (let r = 0; r <= p.r + 25; r += 60) for (let a = 0; a < 360; a += 10) if (!cut(p.x + r * Math.cos(a * RAD), p.z + r * Math.sin(a * RAD))) assert.ok(Math.abs(land.at(p.x + r * Math.cos(a * RAD), p.z + r * Math.sin(a * RAD)) - p.y) < 0.3, `at ${r} m, ${a} deg`);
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
  const old = buf.slice(0); new DataView(old).setUint32(0, 0x324c5448, true); assert.throws(() => L.parseLand(old), /older kind/, 'one written with another height step would be read as wrong heights');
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

test('an idle shot chooses its walls by its lens, a few a frame while it is dark, and they stand as they are until the next cut', async () => {
  const THREE = await import('../vendor/three/build/three.webgpu.js'), LD = await import('../home/world/outside/landdraw.js'), Ch = await import('../home/world/choosing.js'), mat = new THREE.MeshBasicNodeMaterial(), camera = new THREE.PerspectiveCamera(30, 16 / 9);
  const pose = { pos: [900, 40, 0], dir: [-1, 0, 0], fov: 8.58 }, eye = new THREE.Vector3(...pose.pos); let made = 0, most = 0;
  const d = LD.drawTiles({ land: { tiles: land.tiles, meshOf: (t) => { made++; return land.meshOf(t); }, at: land.at }, mat, mouthMat: mat, mouths: [] }), shown = () => d.group.children.filter((o) => o.visible).map((o) => o.name).join(' ');
  d.look(eye); const hub = shown(), tris = d.tris(); assert.ok(d.whole(), 'outside the idle shots nothing is waited for');
  Ch.holdEye(camera, pose); assert.ok(!d.whole(), 'just cut to'); let k = 0; for (d.look(eye); !d.whole() && k < 60; k++) { const was = made; d.look(eye); most = Math.max(most, made - was); }
  assert.ok(k < 60 && most <= 6, `${k} frames, ${most} tiles made in one`); assert.ok(d.tris() > tris, 'finer for the longer lens');
  const held = shown(); for (let i = 0; i < 80; i++) d.look(eye); assert.equal(shown(), held);
  Ch.freeEye(camera); d.look(eye); assert.equal(shown(), hub, 'as it was once the shot is left'); d.dispose();
});

// ---- the files themselves: pressed on disk and cut in parts, opened by outside/landfile.js ----
const zlib = require('node:zlib'), { openLand } = require('../home/world/outside/landfile.js'), halves = FILES.map((f) => fs.readFileSync(f)), pressed = Buffer.concat(halves), sameBytes = (a, b) => Buffer.from(a).equals(Buffer.from(b));
const SPOILED = /cut short or spoiled/;

test('each of the land\'s files is small enough to be pushed', () => {
  for (const [k, b] of halves.entries()) assert.ok(b.length < 10e6, `file ${k + 1}, ${b.length} bytes: a file of 10,000,000 or more is refused`);
});

test('the page opens the files to the very bytes that were pressed', async () => {
  assert.ok(sameBytes(await openLand(halves.map((b) => new Response(b))), buf));
});

test('files that are not the parts of one bake are refused', async () => {
  // another bake: the same land with a height in every few hundred a centimetre off, pressed and cut at the same places
  const moved = Buffer.from(buf.slice(0)); for (let i = 50000; i < moved.length - 400000; i += 1000) moved[i] ^= 1; const bake = zlib.gzipSync(moved), cut2 = halves[0].length, other = bake.subarray(cut2, cut2 + halves[1].length);
  const [one, two, ...rest] = halves, last = rest.at(-1), mid = rest.slice(0, -1); assert.ok(rest.length && !other.equals(two));
  for (const [why, list] of [['the last missing', halves.slice(0, -1)], ['the second missing', [one, ...rest]], ['the last empty', [...halves.slice(0, -1), Buffer.alloc(0)]], ['the first twice', [one, one, ...rest]], ['the second of another bake', [one, other, ...rest]], ['the last put second', [one, last, two, ...mid]]]) await assert.rejects(openLand(list.map((b) => new Response(b))), SPOILED, why);
  await assert.rejects(async () => L.parseLand(await openLand([two, one, ...rest].map((b) => new Response(b)))), /not a land file|cut short or spoiled/, 'the first two the wrong way round');
});

test('the whole of it in one file opens to the very bytes that were pressed', async () => {
  assert.ok(sameBytes(await openLand(new Response(pressed)), buf));
});

test('the file opens the same when it comes in small pieces, its first byte alone', async () => {
  let at = 0; const cuts = [1, 2, 5, 70000, pressed.length], body = new ReadableStream({ pull(c) { if (at >= pressed.length) { c.close(); return; } const to = cuts.find((q) => q > at); c.enqueue(new Uint8Array(pressed.subarray(at, to))); at = to; } });
  assert.ok(sameBytes(await openLand(new Response(body)), buf));
});

test('bytes that something on the way has opened already go through as they are', async () => {
  assert.ok(sameBytes(await openLand(new Response(buf)), buf));
});

test('a file cut short is refused, wherever it is cut', async () => {
  for (const n of [0, 1, 2, 9, 5000, pressed.length >> 1, pressed.length - 8, pressed.length - 1]) await assert.rejects(async () => L.parseLand(await openLand(new Response(pressed.subarray(0, n)))), n === 1 ? /too short for a land file/ : SPOILED, `${n} bytes`);
});

test('a file with one byte spoiled is refused', async () => {
  for (const at of [3, 5000, pressed.length >> 1, pressed.length - 6, pressed.length - 2]) { const b = Buffer.from(pressed); b[at] ^= 0x10; await assert.rejects(openLand(new Response(b)), SPOILED, `byte ${at}`); }
});

test('a file with something after its end is refused', async () => {
  await assert.rejects(openLand(new Response(Buffer.concat([pressed, Buffer.from('more')]))), SPOILED);
});

test('something else under the land\'s name is refused by the reader', async () => {
  await assert.rejects(async () => L.parseLand(await openLand(new Response('<!doctype html><title>not found</title>'))), /not a land file/);
  await assert.rejects(async () => L.parseLand(await openLand(new Response(zlib.gzipSync(Buffer.alloc(4000))))), /not a land file/);
});

test('no one sees through between two tiles, whatever detail each is drawn at, on a cliff too', () => {
  // a border as drawn: the tile's own edge at every k-th point, and the skirt's foot under it. Two tiles hide what is behind them where the lower edge of one reaches at least as deep as the other's top
  const side = (t, m, n, k) => { const V = L.TILE_N + 1, VV = V * V, e = n === 2 ? (q) => q * V : n === 3 ? (q) => q * V + V - 1 : n === 0 ? (q) => q : (q) => (V - 1) * V + q; return (u) => { const p = Math.min(L.TILE_N - 1e-6, u / t.step) / k, a = Math.floor(p) * k, f = p - Math.floor(p), y = (i) => m.position[3 * i + 1], g = (at) => y(at(a)) * (1 - f) + y(at(a + k)) * f; return [g(e), g((q) => VV + n * V + q)]; }; };
  const mesh = new Map(), meshOf = (t) => { if (!mesh.has(t)) mesh.set(t, land.meshOf(t)); return mesh.get(t); }, open = [];
  for (const a of land.tiles) for (const b of land.tiles) for (const [n, m, x, z, ax, bx, a0, b0] of [[3, 2, a.x0 + a.size === b.x0, null, a.size, b.size, a.z0, b.z0], [1, 0, a.z0 + a.size === b.z0, null, a.size, b.size, a.x0, b.x0]]) {
    if (!x) continue; const from = Math.max(a0, b0), to = Math.min(a0 + ax, b0 + bx); if (to <= from) continue;
    for (const [ka, kb] of [[1, 4], [4, 1], [2, 4], [4, 4]]) { const A = side(a, meshOf(a), n, ka), B = side(b, meshOf(b), m, kb); for (let u = from + 2.5; u < to; u += 5) { const [ta, fa] = A(u - a0), [tb, fb] = B(u - b0), gap = Math.max(fa, fb) - Math.min(ta, tb); if (gap > 0.5) open.push([gap, n === 3 ? a.x0 + a.size : u, n === 3 ? u : a.z0 + a.size]); } } }
  open.sort((p, q) => q[0] - p[0]); assert.equal(open.length, 0, open.length ? `${open.length} places, the worst ${open[0][0].toFixed(1)} m high at ${open[0].slice(1)}` : '');
});
