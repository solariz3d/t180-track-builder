'use strict';
// A car is left out of the picture only when the building hides all of it. The answer of app/home/world/hub/hidden.js is held to the building's own triangles: lines from the eye
// to many points in and on the car, each asked of the spiral and the slab as they are drawn.
const test = require('node:test'), assert = require('node:assert/strict');
const load = async () => { const [{ hiddenBy }, { hubSizes }, { roadShape }, { frameAt, toWorld, CAM_LOCAL }, { soffitGeo }] = await Promise.all(['hub/hidden.js', 'hub/sizes.js', 'hub/roads_shape.js', 'ringlayout.js', 'hub/shell_geo.js'].map((f) => import(`../home/world/${f}`))); return { hiddenBy, hubSizes, roadShape, frameAt, toWorld, CAM_LOCAL, soffitGeo }; };
const CAR = { len: 5.8, wid: 2.3, y0: 0.05, y1: 1.45 }, turned = (turn) => ({ ...CAR, turn });

// the solids as triangles in upright boxes over the floor, so a line asks only those it passes over
function solid(meshes) {
  const T = []; for (const { pos, idx } of meshes) for (let i = 0; i < idx.length; i += 3) T.push([0, 1, 2].map((k) => [pos[3 * idx[i + k]], pos[3 * idx[i + k] + 1], pos[3 * idx[i + k] + 2]]));
  const C = 2, W = 80, grid = new Map(); T.forEach((t, n) => { const lo = [0, 2].map((a) => Math.floor(Math.min(t[0][a], t[1][a], t[2][a]) / C)), hi = [0, 2].map((a) => Math.floor(Math.max(t[0][a], t[1][a], t[2][a]) / C)); for (let x = lo[0]; x <= hi[0]; x++) for (let z = lo[1]; z <= hi[1]; z++) { const k = (x + W) * 1000 + z + W; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(n); } });
  const hit = (o, d, [a, b, c]) => { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], p = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], det = e[0] * p[0] + e[1] * p[1] + e[2] * p[2]; if (Math.abs(det) < 1e-12) return false;
    const s = [o[0] - a[0], o[1] - a[1], o[2] - a[2]], u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) / det; if (u < 0 || u > 1) return false; const q = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det; if (v < 0 || u + v > 1) return false; const t = (f[0] * q[0] + f[1] * q[1] + f[2] * q[2]) / det; return t > 0 && t < 1; };
  return (o, p) => { const d = [p[0] - o[0], p[1] - o[1], p[2] - o[2]], n = Math.ceil(Math.hypot(d[0], d[2]) / (C / 40)), seen = new Set(); let last = -1;
    for (let i = 0; i <= n; i++) { const x = Math.floor((o[0] + d[0] * i / n) / C), z = Math.floor((o[2] + d[2] * i / n) / C), k = (x + W) * 1000 + z + W; if (k === last) continue; last = k; for (const t of grid.get(k) || []) { if (seen.has(t)) continue; seen.add(t); if (hit(o, d, T[t])) return true; } } return false; };
}
const build = (L, N) => { const S = L.hubSizes(N), g = L.soffitGeo(S), pos = g.attributes.position.array, idx = g.index ? g.index.array : Uint32Array.from({ length: pos.length / 3 }, (_, i) => i), road = L.roadShape(S); return { S, stops: solid([road.concrete, road.drive, { pos, idx }]), hidden: L.hiddenBy(S), cars: S.bays.map((a) => ({ x: S.rr * Math.cos(a), z: S.rr * Math.sin(a) })), eyes: S.bays.map((a) => L.toWorld(L.frameAt(a, N, S.rr), L.CAM_LOCAL)) }; };
const roll = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
// a point on the car's box: its four sides and its top
const spot = (r, c, B) => { let u = r() * 2 - 1, v = r() * 2 - 1; const top = r() < 0.4; if (!top) { if (r() < 0.5) u = Math.sign(u); else v = Math.sign(v); } const z = u * B.len / 2, x = v * B.wid / 2, s = Math.sin(B.turn), k = Math.cos(B.turn); return [c.x + x * k + z * s, top ? B.y1 : B.y0 + r() * (B.y1 - B.y0), c.z - x * s + z * k]; };

test('from the hub\'s own cameras, cars across the ring are found hidden', async (t) => {
  const L = await load(), H = build(L, 14), n = H.eyes.map((e) => [0, 1, 2, 3, 4, 5].reduce((q, k) => q + H.cars.filter((c) => H.hidden(e, c, turned(k * Math.PI / 6))).length, 0) / 6);
  t.diagnostic(`hidden, camera by camera: ${n.map((q) => q.toFixed(1)).join(' ')}, on average ${(n.reduce((a, b) => a + b, 0) / n.length).toFixed(2)} of 14`); assert.ok(n.every((q) => q >= 1), `${n}`); assert.ok(n.reduce((a, b) => a + b, 0) >= 24, `${n}`);
});

// where an eye may be: at the hub's cameras and round them, on foot, on the roof, over it, low outside, and flying through it
const PLACES = {
  'the hub\'s own cameras, turned and moved a little': (r, H) => { const e = H.eyes[Math.floor(r() * H.eyes.length)]; return [e[0] + r() * 6 - 3, e[1] + r() * 1.5 - 0.7, e[2] + r() * 6 - 3]; },
  'on foot': (r, H) => { const a = r() * 7, q = r() * H.S.edge; return [q * Math.cos(a), 1.7, q * Math.sin(a)]; },
  'on the roof and over it': (r, H) => { const a = r() * 7, q = r() * H.S.edge * 1.5; return [q * Math.cos(a), H.S.deckY + 0.5 + r() * r() * 60, q * Math.sin(a)]; },
  'outside': (r, H) => { const a = r() * 7, q = H.S.edge + 10 + r() * 60; return [q * Math.cos(a), 0.5 + r() * 25, q * Math.sin(a)]; },
  'flying, the spiral and the well among it': (r, H) => { const a = r() * 7, q = r() * 26; return [q * Math.cos(a), 0.2 + r() * 12, q * Math.sin(a)]; },
};
for (const [name, from] of Object.entries(PLACES)) test(`no car that can be seen is called hidden: ${name}`, async (t) => {
  const L = await load(); let said = 0, asked = 0; for (const N of [14, 7, 20]) { const H = build(L, N), r = roll(11 + N);
    for (let k = 0; k < 400; k++) { const e = from(r, H), c = H.cars[Math.floor(r() * N)], B = turned(r() * 7); asked++; if (!H.hidden(e, c, B)) continue; said++;
      for (let i = 0; i < 120; i++) { const p = spot(r, c, B); assert.ok(H.stops(e, p), `${N} cars: from ${e.map((x) => x.toFixed(2))} the point ${p.map((x) => x.toFixed(2))} is in sight`); } } }
  t.diagnostic(`${said} of ${asked} called hidden`); assert.ok(said > 20, 'too few to say anything');
});

test('a wall nearer than the camera draws hides nothing', async () => {
  const L = await load(), H = build(L, 14), e = H.eyes[4], B = turned(1), c = H.cars.find((q) => H.hidden(e, q, B)); assert.ok(c); assert.equal(H.hidden(e, c, B, 0.1), true); assert.equal(H.hidden(e, c, B, 60), false);
});

test('it takes a small part of a frame', async (t) => {
  const L = await load(), H = build(L, 14), B = turned(1), pass = () => { for (const e of H.eyes) for (const c of H.cars) H.hidden(e, c, B, 0.1); }; for (let i = 0; i < 300; i++) pass();
  const t0 = performance.now(); for (let i = 0; i < 200; i++) pass(); const ms = (performance.now() - t0) / 200 / 14; t.diagnostic(`${(ms * 1000).toFixed(1)} microseconds a frame, 14 cars`); assert.ok(ms < 0.2);
});

test('a car behind the building leaves the picture, stays in the mirror, and is back in the frame it comes in sight', async () => {
  const [THREE, { createFarCars }] = await Promise.all([import('../vendor/three/build/three.webgpu.js'), import('../home/world/farcars.js')]), LAYER = 9;
  const car = () => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.BufferGeometry()); m.layers.enable(LAYER); g.add(m); } return g; };
  const slots = [0, 1, 2].map((i) => ({ i, placed: i < 2 ? car() : null, skin: 'a', size: { len: 5, wid: 2, hgt: 1 }, sg: new THREE.Group() })), behind = new Set([1, 2]), camera = new THREE.PerspectiveCamera(); camera.updateProjectionMatrix();
  const far = createFarCars({ renderer: { backend: { isWebGPUBackend: true }, getDrawingBufferSize: (v) => v.set(2560, 1440) }, slots, camera, meshReach() {}, lit: () => 0, compile: async () => {}, layer: LAYER, hidden: (sl) => behind.has(sl.i) });
  const drawn = (i) => slots[i].placed.children.map((m) => m.layers.isEnabled(0)), mirrored = (i) => slots[i].placed.children.every((m) => m.layers.isEnabled(LAYER)), all = [true, true, true], none = [false, false, false];
  far.frame(); assert.deepEqual([drawn(0), drawn(1)], [all, none]); assert.ok(mirrored(1)); assert.deepEqual(far.state().hidden, [1]);   // slot 2 has no car yet
  slots[1].placed = car(); slots[2].placed = car(); far.frame(); assert.deepEqual([drawn(1), drawn(2)], [none, none], 'a car worn or placed while hidden');
  behind.clear(); far.frame(); assert.deepEqual([drawn(1), drawn(2)], [all, all]); assert.ok(mirrored(1)); assert.deepEqual(far.state().hidden, []);
  behind.add(0); far.frame(); assert.deepEqual(drawn(0), none); far.on(false); far.frame(); assert.deepEqual(drawn(0), all, 'every car whole for the measuring surface'); far.dispose();
});
