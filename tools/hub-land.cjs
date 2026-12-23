#!/usr/bin/env node
'use strict';
// node tools/hub-land.cjs [out file]: makes app/home/world/outside/land.bin, the canyon and the ground round the hub (land.js reads it, desert.js draws it).
// The same code gives the same land: every random is seeded. Steps: the shape (a plateau cut into ledges, by how far a point lies behind the wall's foot, with
// the floors and gaps that areas/plan.js asks for), rain (droplets that cut gullies and leave fans), then the areas' own ground (pads, terraces, the butte with
// its rake, the shelves over the mouths, pools) and the roads (areas/links.js), and last the tiles: fine where it matters, coarse where it does not.
const fs = require('fs'), path = require('path'), { Worker, isMainThread, workerData } = require('worker_threads');
const L = require('../app/home/world/outside/land.js'), P_ = require('../app/home/world/areas/plan.js'), K = require('../app/home/world/areas/links.js');
const { AREAS, LAKE, polar, toLocal, toWorld, outside } = P_;
const OUT = process.argv[2] || path.join(__dirname, '../app/home/world/outside/land.bin');
const CELL = 5, HALF = 6400, N = 2 * HALF / CELL + 1, D2R = Math.PI / 180, t0 = Date.now(), say = (s) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s  ${s}`);

// ---- noise: gradient noise in about [-1, 1], and sums of it ----
const P = new Uint8Array(512); { let s = 90210; const r = () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5 | 0; return ((s ^ (s >>> 13)) >>> 0) / 4294967296; };
  const p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const GX = Float64Array.from({ length: 256 }, (_, i) => Math.cos(i * 2.399963)), GZ = Float64Array.from({ length: 256 }, (_, i) => Math.sin(i * 2.399963));
function noise(x, z) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = i & 255, b = j & 255, f = u * u * u * (u * (u * 6 - 15) + 10), g = v * v * v * (v * (v * 6 - 15) + 10);
  const h = (da, db) => { const q = P[P[a + da & 255] + (b + db & 255)]; return GX[q] * (u - da) + GZ[q] * (v - db); };
  const p = h(0, 0), q = h(1, 0), r = h(0, 1), s = h(1, 1); return ((p + (q - p) * f) * (1 - g) + (r + (s - r) * f) * g) * 1.5; }
const fbm = (x, z, o) => { let s = 0, a = 0.5, f = 1; for (let k = 0; k < o; k++) { s += a * noise(x * f + k * 17.3, z * f - k * 9.1); a *= 0.5; f *= 2.03; } return s; };
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// ---- the plan: each area's floor, joined to the clear ring and to each other by gaps in the wall ----
const at = polar, PATHA = (r) => { const a = L.pathAngle(r); return [r * Math.cos(a), r * Math.sin(a)]; };
// a floor is the footprint and `m` metres more; an area that stands IN the rock (a mouth, a dam) has none of its own
const FLOORS = [['solartower', 90], ['solarfarm', 120], ['nuclear', 110], ['farms', 14], ['grandstand', 60]].map(([n, m]) => ({ p: AREAS[n], f: AREAS[n].footprint, m }));
FLOORS.push({ p: AREAS.base, f: { w: 2800, d: 1160, cx: 0, cz: 105 }, m: 28, ragged: 1.5 });
const B = (x, z) => toWorld(AREAS.base, x, z);
const GAPS = [   // polylines, each with half its width (m) and how rough its sides are (1 as the walls)
  // three run straight out from the hub, so what stands at the end of each is seen from it: the nuclear plant, the solar farm, the stands with the far city beside them
  { w: 165, rough: 0.6, p: [at(21, 1300), at(22.5, 3300)] }, { w: 165, rough: 0.6, p: [at(160, 1300), at(162, 3300)] }, { w: 150, rough: 0.5, p: [at(105, 1300), at(105, 3000)] }, { w: 105, rough: 0.5, p: [at(99.4, 1300), at(99.4, 3000)] },
  { w: 118, p: [at(-61, 1300), at(-58, 1850), [1290, -1800], [1790, -1955], [2330, -2010], [2800, -1990], B(-120, 640)] },
  { w: 150, rough: 0.5, p: [at(P_.DAM_AXIS, 1300), at(P_.DAM_AXIS, 2320)] }, { w: 112, rough: 0.12, p: [at(P_.DAM_AXIS, 2280), at(P_.DAM_AXIS, 2960)] },
  ...LAKE.arms.map((a) => ({ w: a.w, rough: 0.8, p: a.p, bend: true })),
  { w: 165, rough: 0.7, p: [at(99.6, 3900), at(99.4, 6400)] } ];   // the notch the far city shows through
const SOLID = [[AREAS.cave, 420], [AREAS.cliffs, 330], [AREAS.dam, 420]];
const farFromLake = (x, z) => LAKE.arms.every((a) => a.p.every((q, i) => i === 0 || seg(x, z, a.p[i - 1], q) > a.w + 330));
const SIDE = []; { let s = 77; const rnd = () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5 | 0; return ((s ^ (s >>> 13)) >>> 0) / 4294967296; };
  const clear = (x, z, w, home) => SIDE.every((g) => g === home || g.p.every((q, i) => i === 0 || seg(x, z, g.p[i - 1], q) > g.w + w + 330)) && Object.values(AREAS).every((q) => q.name === home || outside(q.footprint, ...toLocal(q, x, z)) > 520);
  const grow = (x, z, a, w, len, depth, home) => { const p = [[x, z]]; let b = a; const kids = []; for (let k = 0; k < len; k++) { b += (rnd() - 0.5) * 1.15; b += Math.max(-0.4, Math.min(0.4, a - b)); const st = 130 + 90 * rnd(); x += st * Math.cos(b); z += st * Math.sin(b);
      if (Math.hypot(x, z) > 6150 || Math.hypot(x, z) < 1650 || !farFromLake(x, z) || SOLID.some(([q, m]) => Math.hypot(x - q.x, z - q.z) < m) || !clear(x, z, w, home)) break; p.push([x, z]); if (depth && k > 0 && rnd() < 0.4) kids.push([x, z, b + (rnd() < 0.5 ? -1 : 1) * (0.9 + 0.5 * rnd()), w * 0.6, 3 + Math.floor(rnd() * 4)]); }
    if (p.length < 3) return; const g = { w, p, x0: Math.min(...p.map((q) => q[0])) - w - 640, x1: Math.max(...p.map((q) => q[0])) + w + 640, z0: Math.min(...p.map((q) => q[1])) - w - 640, z1: Math.max(...p.map((q) => q[1])) + w + 640 }; SIDE.push(g); for (const [X, Z, A, W, N_] of kids) grow(X, Z, A, W, N_, 0, g); };
  const from = (n, lx, lz, turn, w, len) => { const q = AREAS[n], [x, z] = toWorld(q, lx, lz), [u, v] = toWorld(q, lx + 100 * Math.sin(turn), lz + 100 * Math.cos(turn)); grow(x, z, Math.atan2(v - z, u - x), w, len, 1, n); };
  from('grandstand', -1250, 300, -1.6, 85, 9); from('grandstand', 1250, -150, 1.9, 95, 10); from('grandstand', 700, -300, 2.9, 70, 9); from('nuclear', -700, -200, -1.7, 80, 8); from('nuclear', 200, -620, 3.1, 90, 9); from('nuclear', -640, 420, -0.9, 60, 6);
  from('solarfarm', -300, -600, 3.3, 85, 9); from('solarfarm', 800, -200, 1.4, 90, 10); from('solarfarm', -780, 200, -1.5, 80, 9); from('base', -1380, 100, -1.7, 90, 8); from('base', 1380, 100, 1.5, 85, 9); from('base', 700, 650, 0.6, 60, 6);
  from('solartower', 1000, -1080, 2.4, 100, 9); from('solartower', -1050, -1050, -2.3, 95, 9); from('solartower', 100, -1450, 3.1, 90, 8);
  for (const [b, w, l] of [[172, 70, 8], [196, 60, 7], [2, 70, 8], [-22, 60, 7], [41, 45, 5], [128, 75, 9]]) { const [x, z] = polar(b, 1600); grow(x, z, b * D2R, w, l, 1, null); } }
function seg(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };

// narrow lines where the rock has split, 0 to 1
const crack = (x, z, w) => ss(0.84, 1, 1 - Math.abs(noise(x / w, z / w) + 0.15 * noise(x / w * 3.1, z / w * 3.1)));

// metres behind the wall's foot (negative: open ground)
function inland(x, z, r) {
  const n1 = fbm(x / 1150, z / 1150, 2), n2 = fbm(x / 330 + 40, z / 330, 2), n3 = fbm(x / 95, z / 95 + 70, 2), rough = 95 * n2 + 24 * n3;
  const notch = ss(0.80, 0.98, 1 - Math.abs(noise(x / 620 + 9, z / 620 - 4))) * 210;   // side canyons
  let d = Math.min(r - 1575 - 210 * n1 - rough - notch, (r - L.CLEAR_R) * 1.0);
  const bays = 620 * ss(-0.05, 0.62, fbm(x / 760 + 11, z / 760 - 7, 2)) + 150 * ss(0, 0.6, fbm(x / 260 - 3, z / 260, 2));
  for (const { p, f, m, ragged = 0.25 } of FLOORS) { const q = Math.hypot(x - p.x, z - p.z); if (q > 3200) continue; const loose = m > 30; d = Math.min(d, outside(f, ...toLocal(p, x, z)) - m - (loose ? Math.abs(rough) + bays : Math.abs(rough) * ragged)); }
  const wx = x + 95 * noise(x / 430 + 3, z / 430) + 26 * noise(x / 120, z / 120), wz = z + 95 * noise(x / 430 - 8, z / 430 + 4) + 26 * noise(x / 120 + 7, z / 120);   // so no canyon runs straight
  for (const g of SIDE) { if (x < g.x0 || x > g.x1 || z < g.z0 || z > g.z1) continue; for (let k = 0; k + 1 < g.p.length; k++) d = Math.min(d, seg(wx, wz, g.p[k], g.p[k + 1]) - mix(g.w, 16, (k + 0.5) / g.p.length) - 0.35 * Math.abs(rough)); }
  for (const g of GAPS) for (let k = 0; k + 1 < g.p.length; k++) d = Math.min(d, (g.bend && k ? seg(wx, wz, g.p[k], g.p[k + 1]) : seg(x, z, g.p[k], g.p[k + 1])) - g.w - 0.6 * rough * (g.rough ?? 1));
  if (r < 3400) d = Math.min(d, Math.abs(pathNear(x, z)) - 125 - 0.5 * rough);
  return d - 11 * noise(x / 42, z / 42) - 4 * noise(x / 18, z / 18) - 20 * crack(x, z, 85) - 9 * crack(x + 300, z, 37);   // buttresses and flutes on the faces
}
const pathNear = (x, z) => (Math.abs(((Math.atan2(z, x) - L.PATH.gate * D2R + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) < 1.2 ? L.pathOff(x, z) : 1e9);

// where the plateau ends: an edge that comes and goes, so from the air the canyon country runs out in points and lone mesas
const rimAt = (x, z, r) => { const e = r + 760 * fbm(x / 900 + 21, z / 900, 3) + 230 * Math.abs(noise(x / 310, z / 310 + 5)) - 5740; return e < 0 ? 1 : ss(1, 0.0, e / 85); };
const dip = (x, z) => 9 * Math.sin(x / 1900 + 0.7) + 7 * Math.sin(z / 1500 - 0.4);   // the beds are not quite level (desert.js colours them by the same sum)
// the ledges: rubble, a cliff, a bench, a cliff, a bench, a cliff, the top; the beds stand at fixed heights and the benches vary in width
function ledges(d, x, z) {
  const b1 = 0.5 + 0.5 * noise(x / 420, z / 420), b2 = 0.5 + 0.5 * noise(x / 360 + 50, z / 360), tal = 40 + 22 * noise(x / 120, z / 120 + 8), wt = tal * 1.45;
  const steps = [[wt, tal], [13, 134], [12 + 95 * b1 * b1, 146], [11, 216], [10 + 110 * b2 * b2, 230], [12, 300], [240, 318]];
  let d0 = 0, h0 = 0;
  for (let i = 0; i < steps.length; i++) { const [w, h] = steps[i]; if (d < d0 + w) { const t = (d - d0) / w; return i === 0 ? h * Math.pow(t, 1.35) : h0 + (h - h0) * t; } d0 += w; h0 = h; }
  // the top is bare rock: beds a few metres thick, each worn back from the one under it and broken off short, split by long joints
  const top = ss(0, 60, d - d0), rise = noise(x / 700 - 20, z / 700) + 0.12 * noise(x / 90, z / 90) + 0.035 * noise(x / 27, z / 27), beds = bed(9 * fbm(x / 230, z / 230, 2) + 1.7 * noise(x / 52, z / 52) + 0.9 * noise(x / 23, z / 23), 3.1);
  const crown = 46 * ss(2750, 2050, Math.hypot(x, z)) * ss(20, 150, d - d0);   // the rock nearest the hub stands a bed higher: it is the hub's horizon
  return h0 + crown + top * (14 * ss(0.05, 0.075, rise) + 14 * ss(0.32, 0.345, rise) + beds - 7 * crack(x, z + 900, 260) - 3.5 * crack(x * 0.45 + z * 0.2 + 77, z - x * 0.3, 74));
}
const bed = (v, s) => { const k = Math.floor(v / s); return s * (k + ss(0.80, 1, v / s - k)); };   // a height cut into beds s metres thick
const SWELLS = [[142, 880, 330, -10], [28, 930, 300, 11], [8, 1150, 260, -8], [122, 1230, 230, 9], [-18, 760, 280, -9], [-150, 1050, 300, 10], [78, 1130, 250, -7], [-108, 1080, 260, 8]].map(([a, d, R, m]) => [...polar(a, d), R, m]);
function floorAt(x, z, r) {
  const grow = ss(L.FLAT.r + 6, 620, r), roll = 5.5 * fbm(x / 420, z / 420 + 30, 3), low = 0.35 * fbm(x / 46, z / 46, 2);
  const wash = ss(0.045, 0, Math.abs(noise(x / 520 + 3.3, z / 520 + 1.7) + 0.1 * noise(x / 110, z / 110))) * 1.9 * ss(230, 420, r);
  let h = L.FLAT.y + grow * (roll + 5 * ss(300, 1500, r));
  const s = Math.abs(pathNear(x, z)); h += (grow * low - wash) * (r < L.PATH.r1 ? ss(5, 26, s) : 1);
  // dips, crests and bowls on the open ground: [bearing, distance, reach, metres]. Gentle: his cars cross them flat out
  for (const [bx, bz, R, m] of SWELLS) { const q = Math.hypot(x - bx, z - bz) / R; if (q < 1) { const k = 1 - q * q; h += m * k * k * (3 - 2 * k); } }
  return h;
}
const buttes = L.BUTTES.map((b) => ({ ...b, x: at(b.a, b.d)[0], z: at(b.a, b.d)[1] }));
// rocks out on the floors, for the far view through the gaps
for (const [a, d, r, h] of [[30.5, 2820, 60, 170], [153, 2350, 52, 185], [24, 4850, 150, 285], [-114, 4850, 190, 270], [164.5, 4980, 290, 300]]) buttes.push({ a, d, r, h, foot: 90, x: at(a, d)[0], z: at(a, d)[1] });
function butteAt(x, z, h) {
  for (const b of buttes) { const q = Math.hypot(x - b.x, z - b.z); if (q > b.r + b.foot + 80) continue;
    const d = b.r * (1 + 0.32 * fbm(x / (b.r * 1.5) + b.a, z / (b.r * 1.5), 2)) - q + 5 * noise(x / 24, z / 24) + 2.5 * noise(x / 13, z / 13) - Math.min(16, b.r * 0.22) * crack(x + b.a * 9, z, Math.max(26, b.r * 0.7));
    const tal = b.h * 0.27, sh = b.h * 0.72, sw = b.r * 0.13;   // rubble skirt, first face, a shoulder, the top
    let y; if (d < 0) y = tal * Math.pow(Math.max(0, 1 + d / b.foot), 1.7); else if (d < 9) y = mix(tal, sh, d / 9); else if (d < 9 + sw) y = sh + 5 * (d - 9) / sw; else if (d < 18 + sw) y = mix(sh + 5, b.h, (d - 9 - sw) / 9); else y = b.h + Math.min(5, (d - 18 - sw) * 0.1);
    h = Math.max(h, y + Math.min(h, 4)); }
  return h;
}

// the shape, a band of rows to a thread: each point stands alone, so the split changes nothing
(async () => {
const BANDS = 48, shared = isMainThread ? [new SharedArrayBuffer(N * N * 4), new SharedArrayBuffer(N * N * 4), new SharedArrayBuffer(4)] : workerData, H = new Float32Array(shared[0]), soft = new Float32Array(shared[1]), turn = new Int32Array(shared[2]);
if (isMainThread) await Promise.all(Array.from({ length: Math.max(1, Math.min(6, require('os').cpus().length - 2)) }, () => new Promise((ok, no) => { const w = new Worker(__filename, { workerData: shared }); w.on('error', no); w.on('exit', (c) => (c ? no(new Error(`a shape thread ended with ${c}`)) : ok())); })));
else for (let b; (b = Atomics.add(turn, 0, 1)) < BANDS;) for (let j = Math.floor(b * N / BANDS); j < Math.floor((b + 1) * N / BANDS); j++) for (let i = 0; i < N; i++) {
  const x = i * CELL - HALF, z = j * CELL - HALF, r = Math.hypot(x, z), k = j * N + i;
  if (r <= L.FLAT.r + 8) { H[k] = L.FLAT.y; continue; }
  let h = floorAt(x, z, r); const f = h;
  if (r > L.CLEAR_R) { const d = inland(x, z, r); if (d > 0) h = f + ledges(d, x, z) * rimAt(x, z, r) + dip(x, z) * ss(30, 130, d); }
  h = butteAt(x, z, h); H[k] = h; soft[k] = ss(2, 14, h - f);
}
if (!isMainThread) return;
say(`the shape: ${N} x ${N}, ${SIDE.length} side canyons`);

// ---- rain: droplets run downhill, cut where they speed up and drop what they carry where they slow. Only the rock (soft > 0) is cut; the fans may spread ----
{
  let s = 4242; const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const rockCells = []; for (let k = 0; k < N * N; k += 1) if (soft[k] > 0.5) rockCells.push(k);
  const DROPS = Math.min(1600000, rockCells.length), hAt = (px, pz) => { const i = px | 0, j = pz | 0, u = px - i, v = pz - j, k = j * N + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + N] * (1 - u) + H[k + N + 1] * u) * v; };
  const add = (px, pz, m, gate) => { const i = px | 0, j = pz | 0, u = px - i, v = pz - j, k = j * N + i, w = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v], c = [k, k + 1, k + N, k + N + 1]; let done = 0;
    for (let q = 0; q < 4; q++) { const d = m * w[q] * (gate ? soft[c[q]] : 1); H[c[q]] += d; done += d; } return done; };
  for (let n = 0; n < DROPS; n++) {
    const k = rockCells[Math.floor(rnd() * rockCells.length)]; let px = k % N + rnd(), pz = Math.floor(k / N) + rnd(), dx = 0, dz = 0, vel = 1, water = 1, load = 0;
    for (let step = 0; step < 48; step++) {
      if (px < 2 || pz < 2 || px > N - 3 || pz > N - 3) break;
      const i = px | 0, j = pz | 0, u = px - i, v = pz - j, q = j * N + i, gx = (H[q + 1] - H[q]) * (1 - v) + (H[q + N + 1] - H[q + N]) * v, gz = (H[q + N] - H[q]) * (1 - u) + (H[q + N + 1] - H[q + 1]) * u;
      dx = dx * 0.25 - gx * 0.75; dz = dz * 0.25 - gz * 0.75; const l = Math.hypot(dx, dz); if (l < 1e-5) break; dx /= l; dz /= l;
      const h0 = hAt(px, pz), nx = px + dx, nz = pz + dz, dh = hAt(nx, nz) - h0, can = Math.max(-dh, 0.04) * Math.min(vel, 6) * water * 0.55;
      if (dh > 0 || load > can) { const m = dh > 0 ? Math.min(dh, load) : (load - can) * 0.12; add(px, pz, m, false); load -= m; if (dh > 0 && load <= 0) break; }
      else load += -add(px, pz, -Math.min((can - load) * 0.10, -dh * 0.35, 0.5), true);
      vel = Math.sqrt(Math.max(0.05, vel * vel - dh * 0.6)); water *= 0.965; px = nx; pz = nz;
    }
  }
  say(`the rain: ${DROPS} drops`);
}

const sample = (x, z) => { const px = Math.min(N - 1.001, Math.max(0, (x + HALF) / CELL)), pz = Math.min(N - 1.001, Math.max(0, (z + HALF) / CELL)), i = px | 0, j = pz | 0, u = px - i, v = pz - j, k = j * N + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + N] * (1 - u) + H[k + N + 1] * u) * v; };

// ---- the areas' own ground, cut after the rain so that level is level. Every step takes a height and gives a height; `w` is how much of the new one ----
const inReach = (p, x, z, m) => { const f = p.footprint, R = f.r || Math.hypot(f.w / 2 + Math.abs(f.cx || 0), f.d / 2 + Math.abs(f.cz || 0)); return Math.abs(x - p.x) < R + m && Math.abs(z - p.z) < R + m; };
const pad = (h, q, a) => mix(q.y, h, ss(0, q.blend, outside(q, ...a)));
const ORDER = ['solartower', 'solarfarm', 'nuclear', 'base', 'dam', 'farms', 'cliffs', 'cave', 'grandstand'].map((n) => AREAS[n]);
const S_ = K.SUBSTATION, sub = { x: S_.x, z: S_.z, heading: S_.heading };
function ground(x, z, h) {
  const r = Math.hypot(x, z); if (r < 1380) return h;
  for (const p of ORDER) { if (!inReach(p, x, z, 330)) continue; const a = toLocal(p, x, z), [lx, lz] = a;
    if (p.name === 'solartower') h = mix(p.y, h, ss(1453 + 8, 1453 + 230, Math.hypot(lx, lz)));
    if (p.name === 'dam') {   // the canyon's floor climbs to the dam's foot; the lake's bed behind it
      const across = Math.abs(lx), bed = 22 + 4 * noise(x / 40, z / 40); const side = ss(165, 215, across), end = ss(230, 330, Math.abs(lz - 40)); h = mix(mix(bed, Math.max(bed, h), side), h, end);   // never lower beside the foot than at it
      // between the foot and the farms the canyon had a hollow: the floor runs on as one, a little lower along its middle, climbing to the walls
      const f = AREAS.farms, far = f.y - 0.0226 * (lz - 760), open = ss(200, 260, lz) * ss(490, 430, lz);
      if (open > 0) { const y = mix(bed, far, ss(210, 420, lz)) + 0.5 * noise(x / 33, z / 33) + 9 * ss(55, 170, across + 14 * noise(x / 70, z / 70)); h = mix(h, mix(y, Math.max(h, y), ss(110, 190, across)), open); } }
    if (p.name === 'farms') {
      const T = p.terraces, axis = p.y - 0.0226 * lz, wide = (T.to - T.from) / T.steps, e = Math.abs(lx) - T.from + 9 * noise(x / 90 + 5, z / 90) + 3 * noise(x / 27, z / 27);
      const k = Math.min(T.steps, Math.max(0, e / wide)), n = Math.floor(k), f = k - n, past = ss(294, 314, Math.abs(lz)), y = axis + T.rise * mix(n + ss(0.83, 1, f), k, past) + (e > 0 ? 0.25 * f * (1 - past) : 0);   // past the last walls the steps end in a plain slope
      const top = Math.abs(lx) > T.to - 6 ? Math.max(y, h) : y;   // the last step runs back to the rock
      h = mix(top, h, Math.max(ss(500, 560, Math.abs(lx)), ss(300, 400, Math.abs(lz)))); }
    // hollow, so from the road below the village shows to its foot; the side the track comes in by keeps its shoulder
    if (p.name === 'cliffs') h = mix(mix(p.y - 0.3, 6.5, 1 - (1 - Math.min(1, Math.max(0, (lz - 14 - 46 * ss(-55, -95, lx)) / 211))) ** 1.4) + 1.2 * noise(x / 21, z / 21) * ss(14, 90, lz), h, Math.max(ss(150, 290, Math.abs(lx)), lz < 0 ? ss(0, -30, lz) : ss(215, 300, lz)));
    if (p.shelf) {   // the rock over a mouth: a clean face at z = 0, a few metres rough, and a top the mouth's roof can trust
      const q = p.shelf, side = ss(q.w / 2, q.w / 2 + 70, Math.abs(lx) + 14 * noise(x / 40, z / 40)), rough = Math.abs(lx) < p.opening.w / 2 + 14 ? 0 : 5 * noise(x / 19, z / 19) + 4 * crack(x, z, 31);
      if (lz < 1 && lz > -q.d - 90) { const top = q.top + (p.shaft ? 1.5 * noise(x / 30, z / 30) : 6 * noise(x / 60, z / 60)), face = mix(p.y, top, ss(0, -7, lz + rough * ss(0, -3, lz)));
        const back = ss(-q.d, -q.d - 80, lz), want = p.shaft ? face : Math.max(face, lz < -26 ? h : face); h = mix(want, h, Math.max(side, back)); }
    }
    if (p.name === 'grandstand') {
      const b = p.butte, ax = Math.abs(lx), oz = lz + 70, R = Math.pow(Math.pow(ax / (b.w / 2), 3.2) + Math.pow(Math.abs(oz) / (b.d / 2), 3.2), 1 / 3.2), rgh = 0.10 * noise(x / 60, z / 60) + 0.05 * noise(x / 22, z / 22) + 0.05 * crack(x, z, 40);
      const d = (1 - R - rgh) * 165, tal = 24; if (d > -62) { const y = d < 0 ? 3 + tal * Math.pow(1 + d / 62, 1.8) : d < 8 ? mix(3 + tal, 74, d / 8) : d < 20 ? 74 + (d - 8) * 0.4 : d < 27 ? mix(79, b.top, (d - 20) / 7) : b.top + 1.5 * noise(x / 25, z / 25); h = Math.max(h, y); }
      const k = p.rake, wr = Math.max(ss(k.w / 2, k.w / 2 + 6, ax), lz > k.z0 ? ss(k.z0 + 4, k.z0 + 44, lz) : 0, ss(k.z1 - 3, k.z1 - 9, lz)); h = mix(mix(k.y0, k.y1, Math.min(1, Math.max(0, (k.z0 - lz) / (k.z0 - k.z1)))), h, wr); }
    if (p.name !== 'solartower' && !(p.shelf && lz < 0)) for (const q of p.pads) h = pad(h, q, a);
    for (const q of p.basins || []) h -= q.depth * ss(0, -q.depth * 2.2, outside(q, ...a));
  }
  if (Math.hypot(x - S_.x, z - S_.z) < 260) h = pad(h, { x: 0, z: 0, w: S_.w, d: S_.d, y: S_.y, blend: 30 }, toLocal(sub, x, z));
  return h;
}

// ---- the roads: each one's own level, eased along its length and never steeper than its kind allows, then the ground beside it cut or filled to meet it ----
const base = (x, z) => ground(x, z, sample(x, z)), roads = K.ROADS.map((R) => {
  const p = [], y = []; for (let i = 0; i + 1 < R.p.length; i++) { const a = R.p[i], b = R.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 6)); for (let k = 0; k < n; k++) p.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  p.push(R.p[R.p.length - 1]); for (const q of p) y.push(base(...q));
  const fixed = p.map((q) => AREAS && ORDER.some((A) => A.pads.some((w) => outside(w, ...toLocal(A, ...q)) < -4)) || Math.hypot(...q) < L.FLAT.r + 8), win = R.w < 5 ? 3 : 9;
  for (let pass = 0; pass < 6; pass++) { const c = [...y]; for (let i = 0; i < y.length; i++) if (!fixed[i]) { let s = 0, n = 0; for (let k = -win; k <= win; k++) if (c[i + k] !== undefined) { s += c[i + k]; n++; } y[i] = s / n; } }
  const g = (R.w < 5 ? 0.13 : 0.085) * 6; for (let pass = 0; pass < 40; pass++) { for (let i = 1; i < y.length; i++) if (!fixed[i]) y[i] = Math.min(y[i - 1] + g, Math.max(y[i - 1] - g, y[i])); for (let i = y.length - 2; i >= 0; i--) if (!fixed[i]) y[i] = Math.min(y[i + 1] + g, Math.max(y[i + 1] - g, y[i])); }
  return { ...R, p, y }; });
const BIN = 80, bins = new Map(), REACH = 46, key = (i, j) => i * 4096 + j;
roads.forEach((R, n) => { for (let i = 0; i + 1 < R.p.length; i++) { const [ax, az] = R.p[i], [bx, bz] = R.p[i + 1]; for (let a = Math.floor((Math.min(ax, bx) - REACH) / BIN); a <= Math.floor((Math.max(ax, bx) + REACH) / BIN); a++) for (let b = Math.floor((Math.min(az, bz) - REACH) / BIN); b <= Math.floor((Math.max(az, bz) + REACH) / BIN); b++) { const k = key(a + 100, b + 100); if (!bins.has(k)) bins.set(k, []); bins.get(k).push([n, i]); } } });
const nearRoads = (x, z) => bins.get(key(Math.floor(x / BIN) + 100, Math.floor(z / BIN) + 100));
function withRoads(x, z, h) {
  const list = nearRoads(x, z); if (!list) return h; const best = new Map();
  for (const [n, i] of list) { const R = roads[n], a = R.p[i], b = R.p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (!best.has(n) || d < best.get(n)[0]) best.set(n, [d, R.y[i] + (R.y[i + 1] - R.y[i]) * t]); }
  // where two meet, each counts by how near it is, so the crossing has one height
  let wy = 0, w = 0, keep = 1; for (const [n, [d, y]] of best) { const half = roads[n].w / 2 + 2.6, far = half + Math.min(34, 5 + 1.6 * Math.abs(h - y)), k = 1 - ss(half, far, d); if (k <= 0) continue; const q = k * k / (0.5 + d); wy += q * y; w += q; keep *= 1 - k; }
  return w ? mix(wy / w, h, keep) : h;
}
const G = (x, z) => Math.hypot(x, z) <= L.FLAT.r ? L.FLAT.y : withRoads(x, z, base(x, z));

// ---- what colours the ground: how pale (the dry lake, the line the water left on the rock), how moist (the steps, the reservoirs' banks, below the dam) ----
const lakeAt = (x, z) => { let d = 1e9; for (const a of LAKE.arms) for (let k = 0; k + 1 < a.p.length; k++) d = Math.min(d, seg(x, z, a.p[k], a.p[k + 1]) - a.w); return d; };
function coverAt(x, z, h, out, k) {
  let pale = 0, moist = 0; const b = AREAS.base, n = AREAS.nuclear, f = AREAS.farms, d = AREAS.dam;
  if (inReach(b, x, z, 200)) { const a = toLocal(b, x, z), f = b.footprint, q = Math.pow(Math.pow(Math.abs(a[0]) / 1390, 2.6) + Math.pow(Math.abs(a[1] - 95) / 560, 2.6), 1 / 2.6), e = (q - 1) * 560 + 190 * fbm(x / 420, z / 420, 3) + 40 * fbm(x / 90, z / 90, 2); pale = ss(10, -130, e); }
  if (inReach(f, x, z, 60)) { const [lx, lz] = toLocal(f, x, z), T = f.terraces, e = Math.abs(lx) + 16 * noise(x / 60, z / 60); moist = ss(T.from - 8, T.from + 6, Math.abs(lx)) * ss(T.to + 4, T.to - 22, e) * ss(318, 262, Math.abs(lz) + 34 * noise(x / 70 + 4, z / 70)) * (0.8 + 0.2 * noise(x / 33, z / 33)); }
  if (inReach(n, x, z, 0)) { const a = toLocal(n, x, z); for (const q of n.basins) moist = Math.max(moist, 0.85 * ss(16, 2, outside(q, ...a))); }
  if (inReach(d, x, z, 0)) { const [lx, lz] = toLocal(d, x, z); moist = Math.max(moist, 0.6 * ss(40, 14, Math.abs(lx + 8 * noise(x / 30, z / 30))) * ss(60, 90, lz)); }
  if (h < LAKE.level + LAKE.pale + 12 && lakeAt(x, z) < 190 && toLocal(d, x, z)[1] < 10) { const y = h + 1.2 * noise(x / 15, z / 15); pale = Math.max(pale, ss(LAKE.level + LAKE.pale + 1.5, LAKE.level + LAKE.pale, y) * ss(LAKE.level - 26, LAKE.level - 10, y)); }
  out[k] = Math.round(255 * pale); out[k + 1] = Math.round(255 * moist);
}

// ---- the tiles: split while the coarser one would be too far wrong, `tol` metres, less near the hub, the roads and the areas ----
const V = L.TILE_N + 1, care = [...ORDER.map((p) => ({ x: p.x, z: p.z, r: p.footprint.r || Math.hypot(p.footprint.w, p.footprint.d) / 2 })), { x: 0, z: 0, r: 2050 }];
const FINE = ORDER.filter((p) => ['cliffs', 'cave', 'farms', 'dam', 'grandstand'].includes(p.name));
const memo = new Map(), g2 = (x, z) => { const k = Math.round((x + HALF) * 0.8) * 20000 + Math.round((z + HALF) * 0.8); let y = memo.get(k); if (y === undefined) { y = G(x, z); memo.set(k, y); } return y; };
const near = (x0, z0, size, c, m) => { const dx = Math.max(x0 - c.x, 0, c.x - x0 - size), dz = Math.max(z0 - c.z, 0, c.z - z0 - size); return Math.hypot(dx, dz) - m; };
function split(x0, z0, step) {
  const size = step * L.TILE_N; if (step <= 2.5) return false;
  if (step === 5) return FINE.some((p) => { const q = p.name === 'grandstand' ? toWorld(p, 0, -20) : [p.x, p.z], R = { cliffs: 190, cave: 210, farms: 400, dam: 250, grandstand: 330 }[p.name]; return near(x0, z0, size / 1, { x: q[0], z: q[1] }, R) < 0; });
  let away = 1e9; for (const c of care) away = Math.min(away, Math.max(0, near(x0, z0, size, c, c.r))); if (away <= 0 && step > 10) return true;
  if (step === 10 && away > 60) return false;   // past that a wall is a kilometre or more from anywhere to stand
  const tol = step === 10 ? 1.8 + 0.006 * away : 1.2 + 0.004 * away; let bad = 0, n = 0, worst = 0;
  for (let z = z0 + step / 2; z < z0 + size; z += step * 2) for (let x = x0 + step / 2; x < x0 + size; x += step * 2) { const e = Math.abs(sample(x, z) - (sample(x - step / 2, z - step / 2) + sample(x + step / 2, z - step / 2) + sample(x - step / 2, z + step / 2) + sample(x + step / 2, z + step / 2)) / 4); n++; if (e > tol) bad++; if (e > worst) worst = e; }
  return bad / n > (step === 10 ? 0.07 : 0.04);
}
const leaves = [];
for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) (function walk(x0, z0, step) { if (split(x0, z0, step)) { const h = step * L.TILE_N / 2; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) walk(x0 + a * h, z0 + b * h, step / 2); } else leaves.push({ x0, z0, step }); })(i * 2560 - HALF, j * 2560 - HALF, 20);
const tileAt = (x, z) => leaves.find((t) => x >= t.x0 && x < t.x0 + t.step * L.TILE_N && z >= t.z0 && z < t.z0 + t.step * L.TILE_N);
const tiles = leaves.map(({ x0, z0, step }) => { const heights = new Float32Array(V * V), cover = new Uint8Array(V * V * L.COVER); let any = false;
  for (let j = 0, k = 0; j < V; j++) for (let i = 0; i < V; i++, k++) { const x = x0 + i * step, z = z0 + j * step; heights[k] = g2(x, z); coverAt(x, z, heights[k], cover, 2 * k); if (cover[2 * k] || cover[2 * k + 1]) any = true; }
  // an edge that meets a coarser tile lies on that tile's own edge
  const size = step * L.TILE_N, E = [[(q) => q, (q) => [x0 + q * step, z0 - 1], 'x'], [(q) => (V - 1) * V + q, (q) => [x0 + q * step, z0 + size + 1], 'x'], [(q) => q * V, (q) => [x0 - 1, z0 + q * step], 'z'], [(q) => q * V + V - 1, (q) => [x0 + size + 1, z0 + q * step], 'z']];
  for (const [idx, out, ax] of E) for (let q = 0; q < V; q++) { const [ox, oz] = out(Math.min(q, V - 2)), t = tileAt(ox + (ax === 'x' ? 0.1 : 0), oz + (ax === 'z' ? 0.1 : 0)); if (!t || t.step <= step) continue; const m = t.step / step, a = Math.floor(q / m) * m, f = (q - a) / m; if (f) heights[idx(q)] = heights[idx(a)] * (1 - f) + heights[idx(a + m)] * f; }
  return { x0, z0, step, heights, cover: any ? cover : null }; });
say(`the tiles: ${tiles.length}: ${L.STEPS.map((s) => `${tiles.filter((t) => t.step === s).length} at ${s} m`).join(', ')}; ${tiles.filter((t) => t.cover).length} with colour`);

// ---- how much sky each place sees: the mean over 16 directions, looking up from the ground ----
const sky = new Uint8Array(L.SKY_N * L.SKY_N), C10 = 10, M = 2 * HALF / C10 + 1, H10 = new Float32Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) H10[j * M + i] = base(i * C10 - HALF, j * C10 - HALF);
const DIR = Array.from({ length: 16 }, (_, k) => [Math.cos(k / 8 * Math.PI), Math.sin(k / 8 * Math.PI)]), far = []; for (let d = 1; d < 120; d += Math.max(1, d * 0.16)) far.push(d);
for (let j = 0; j < L.SKY_N; j++) for (let i = 0; i < L.SKY_N; i++) { const a = i * 2, b = j * 2, h = H10[b * M + a] + 1; let s = 0;
  for (const [cx, cz] of DIR) { let t = 0; for (const d of far) { const x = Math.round(a + cx * d), z = Math.round(b + cz * d); if (x < 0 || z < 0 || x >= M || z >= M) break; t = Math.max(t, (H10[z * M + x] - h) / (d * C10)); } s += 1 / (1 + t * t); }
  sky[j * L.SKY_N + i] = Math.round(255 * s / DIR.length); }
say('the open sky');
const buf = Buffer.from(L.packLand(tiles, sky)); fs.writeFileSync(OUT, buf);
say(`${path.relative(process.cwd(), OUT)}: ${(buf.length / 1e6).toFixed(2)} MB, ${(require('zlib').deflateSync(buf).length / 1e6).toFixed(2)} MB deflated`);
})().catch((e) => { console.error(e); process.exitCode = 1; });
