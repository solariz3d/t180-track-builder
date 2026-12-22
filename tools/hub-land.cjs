#!/usr/bin/env node
'use strict';
// node tools/hub-land.cjs [out file]: makes app/home/world/outside/land.bin, the canyon and the ground round the hub (land.js reads it, desert.js draws it).
// The same code gives the same land: every random is seeded. Steps: the shape (a plateau cut into ledges, by how far a point lies behind the wall's foot),
// rain (droplets that cut gullies and leave fans), then the polar heights and the horizons read off the square grid.
const fs = require('fs'), path = require('path');
const L = require('../app/home/world/outside/land.js'), { plantAt } = require('../app/home/world/outside/plant.js');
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

// ---- the plan: wide floors, joined to the clear ring and to each other by gaps in the wall ----
const at = (deg, d) => [d * Math.cos(deg * D2R), d * Math.sin(deg * D2R)];
const plant = plantAt(), gateA = PATHA(3300);
function PATHA(r) { const a = L.pathAngle(r); return [r * Math.cos(a), r * Math.sin(a)]; }
const FLOORS = [[...gateA, 760], [...at(22, 3700), 720], [...at(163, 3800), 740], [...at(64, 4500), 620], [...at(-38, 3900), 700], [...at(-172, 4600), 600], [plant.x, plant.z, plant.r + 110]];
const GAPS = [   // polylines, each with half its width (m)
  { w: 150, p: [at(18, 1300), at(27, 2300), at(22, 3700)] }, { w: 135, p: [at(158, 1300), at(152, 2400), at(163, 3800)] },
  { w: 210, p: [PATHA(3300), at(80, 3900), at(64, 4500), at(42, 4400), at(22, 3700)] }, { w: 200, p: [at(22, 3700), at(-8, 4500), at(-38, 3900), at(-66, 4300)] },
  { w: 190, p: [at(163, 3800), at(177, 4500), at(-172, 4600), at(-152, 4100)] } ];
const seg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };

// narrow lines where the rock has split, 0 to 1
const crack = (x, z, w) => ss(0.84, 1, 1 - Math.abs(noise(x / w, z / w) + 0.15 * noise(x / w * 3.1, z / w * 3.1)));

// metres behind the wall's foot (negative: open ground)
function inland(x, z, r) {
  const n1 = fbm(x / 1150, z / 1150, 2), n2 = fbm(x / 330 + 40, z / 330, 2), n3 = fbm(x / 95, z / 95 + 70, 2), rough = 95 * n2 + 24 * n3;
  const notch = ss(0.80, 0.98, 1 - Math.abs(noise(x / 620 + 9, z / 620 - 4))) * 210;   // side canyons
  let d = Math.min(r - 1575 - 210 * n1 - rough - notch, (r - L.CLEAR_R) * 1.0);
  const big = 480 * Math.max(0, n1 + 0.4 * n2 + 0.08);   // a floor's edge only ever moves outward, so what stands on it keeps its room
  for (const [fx, fz, R] of FLOORS) d = Math.min(d, Math.hypot(x - fx, z - fz) - R - Math.abs(rough) - big);
  for (const g of GAPS) for (let k = 0; k + 1 < g.p.length; k++) d = Math.min(d, seg(x, z, g.p[k], g.p[k + 1]) - g.w - 0.6 * rough);
  if (r < 3400) d = Math.min(d, Math.abs(pathNear(x, z)) - 125 - 0.5 * rough);
  return d - 11 * noise(x / 42, z / 42) - 4 * noise(x / 18, z / 18) - 20 * crack(x, z, 85) - 9 * crack(x + 300, z, 37);   // buttresses and flutes on the faces
}
const pathNear = (x, z) => (Math.abs(((Math.atan2(z, x) - L.PATH.gate * D2R + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) < 1.2 ? L.pathOff(x, z) : 1e9);

const dip = (x, z) => 9 * Math.sin(x / 1900 + 0.7) + 7 * Math.sin(z / 1500 - 0.4);   // the beds are not quite level (desert.js colours them by the same sum)
// the ledges: rubble, a cliff, a bench, a cliff, a bench, a cliff, the top; the beds stand at fixed heights and the benches vary in width
function ledges(d, x, z) {
  const b1 = 0.5 + 0.5 * noise(x / 420, z / 420), b2 = 0.5 + 0.5 * noise(x / 360 + 50, z / 360), tal = 40 + 22 * noise(x / 120, z / 120 + 8), wt = tal * 1.45;
  const steps = [[wt, tal], [13, 134], [12 + 95 * b1 * b1, 146], [11, 216], [10 + 110 * b2 * b2, 230], [12, 300], [240, 318]];
  let d0 = 0, h0 = 0;
  for (let i = 0; i < steps.length; i++) { const [w, h] = steps[i]; if (d < d0 + w) { const t = (d - d0) / w; return i === 0 ? h * Math.pow(t, 1.35) : h0 + (h - h0) * t; } d0 += w; h0 = h; }
  const top = ss(0, 60, d - d0), rise = noise(x / 700 - 20, z / 700) + 0.12 * noise(x / 90, z / 90);
  return h0 + top * (14 * ss(0.05, 0.12, rise) + 14 * ss(0.32, 0.39, rise) + 8 * fbm(x / 160, z / 160, 3) - 9 * crack(x, z + 900, 260));
}
function floorAt(x, z, r) {
  const grow = ss(L.FLAT.r + 6, 620, r), roll = 5.5 * fbm(x / 420, z / 420 + 30, 3), low = 0.35 * fbm(x / 46, z / 46, 2);
  const wash = ss(0.045, 0, Math.abs(noise(x / 520 + 3.3, z / 520 + 1.7) + 0.1 * noise(x / 110, z / 110))) * 1.9 * ss(230, 420, r);
  let h = L.FLAT.y + grow * (roll + 5 * ss(300, 1500, r));
  const s = Math.abs(pathNear(x, z)); h += (grow * low - wash) * (r < L.PATH.r1 ? ss(5, 26, s) : 1);
  const p = Math.hypot(x - plant.x, z - plant.z); return mix(plant.y, h, ss(plant.r + 35, plant.r + 260, p));
}
const buttes = L.BUTTES.map((b) => ({ ...b, x: at(b.a, b.d)[0], z: at(b.a, b.d)[1] }));
// rocks out on the floors, for the far view through the gaps
for (const [a, d, r, h] of [[30, 3900, 90, 210], [13, 4000, 45, 235], [170, 3950, 110, 190], [101, 3750, 70, 220], [-41, 4100, 100, 200], [66, 4650, 80, 180]]) buttes.push({ a, d, r, h, foot: 130, x: at(a, d)[0], z: at(a, d)[1] });
function butteAt(x, z, h) {
  for (const b of buttes) { const q = Math.hypot(x - b.x, z - b.z); if (q > b.r + b.foot + 80) continue;
    const d = b.r * (1 + 0.32 * fbm(x / (b.r * 1.5) + b.a, z / (b.r * 1.5), 2)) - q + 5 * noise(x / 24, z / 24) + 2.5 * noise(x / 13, z / 13) - Math.min(16, b.r * 0.22) * crack(x + b.a * 9, z, Math.max(26, b.r * 0.7));
    const tal = b.h * 0.27, sh = b.h * 0.72, sw = b.r * 0.13;   // rubble skirt, first face, a shoulder, the top
    let y; if (d < 0) y = tal * Math.pow(Math.max(0, 1 + d / b.foot), 1.7); else if (d < 9) y = mix(tal, sh, d / 9); else if (d < 9 + sw) y = sh + 5 * (d - 9) / sw; else if (d < 18 + sw) y = mix(sh + 5, b.h, (d - 9 - sw) / 9); else y = b.h + Math.min(5, (d - 18 - sw) * 0.1);
    h = Math.max(h, y + Math.min(h, 4)); }
  return h;
}

const H = new Float32Array(N * N), soft = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = i * CELL - HALF, z = j * CELL - HALF, r = Math.hypot(x, z), k = j * N + i;
  if (r <= L.FLAT.r + 8) { H[k] = L.FLAT.y; continue; }
  let h = floorAt(x, z, r); const f = h;
  if (r > L.CLEAR_R) { const d = inland(x, z, r); if (d > 0) h = f + ledges(d, x, z) * ss(L.OUT_R, L.OUT_R - 500, r) + dip(x, z) * ss(30, 130, d); }
  h = butteAt(x, z, h); H[k] = h; soft[k] = ss(2, 14, h - f);
}
say(`the shape: ${N} x ${N}`);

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

const sample = (x, z) => { const px = (x + HALF) / CELL, pz = (z + HALF) / CELL, i = Math.min(N - 2, px | 0), j = Math.min(N - 2, pz | 0), u = px - i, v = pz - j, k = j * N + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + N] * (1 - u) + H[k + N + 1] * u) * v; };
const heights = new Float32Array(L.RINGS.near.length * L.NEAR_N + L.RINGS.far.length * L.FAR_N); let o = 0;
for (const [R, n] of [[L.RINGS.near, L.NEAR_N], [L.RINGS.far, L.FAR_N]]) for (const r of R) for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; heights[o++] = r <= L.FLAT.r ? L.FLAT.y : sample(r * Math.cos(a), r * Math.sin(a)); }
say(`the heights: ${heights.length}`);

// ---- the horizons: from each point, the steepest rise in each direction ----
const hz = new Uint8Array(L.SKY_A * L.SKY_R * L.DIRS), steps = []; for (let d = 14; d < 3600; d += Math.max(6, Math.min(34, d * 0.07))) steps.push(d);
const SUB = [[0.2, 0.35], [0.4, 0.85], [0.6, 0.15], [0.8, 0.65]];
const TAN = Float64Array.from({ length: 256 }, (_, n) => Math.tan(n / 255 * L.HZ_MAX * D2R));
for (let dir = 0, q = 0; dir < L.DIRS; dir++) { const cx = Math.cos(dir / L.DIRS * 2 * Math.PI), cz = Math.sin(dir / L.DIRS * 2 * Math.PI);
  for (let j = 0; j < L.SKY_R; j++) for (let i = 0; i < L.SKY_A; i++, q++) {
    let sum = 0;   // four points a cell, so one crack or ledge does not speak for the whole of it
    for (const [sj, si] of SUB) { const r = (j + sj) / L.SKY_R * L.OUT_R, a = (i + si) / L.SKY_A * 2 * Math.PI, x = r * Math.cos(a), z = r * Math.sin(a), h = sample(x, z) + 1; let best = 0;
      for (const d of steps) { const X = x + cx * d, Z = z + cz * d; if (Math.abs(X) > HALF - 6 || Math.abs(Z) > HALF - 6) break; if ((380 - h) / d < best) break; const t = (sample(X, Z) - h) / d; if (t > best) best = t; }
      let lo = 0, hi = 255; while (lo < hi) { const m = (lo + hi) >> 1; if (TAN[m] < best) lo = m + 1; else hi = m; } sum += lo; }
    hz[q] = Math.round(sum / SUB.length);
  } }
say('the horizons');
const buf = Buffer.from(L.packLand(heights, hz)); fs.writeFileSync(OUT, buf);
say(`${path.relative(process.cwd(), OUT)}: ${(buf.length / 1e6).toFixed(2)} MB, ${(require('zlib').deflateSync(buf).length / 1e6).toFixed(2)} MB deflated`);
