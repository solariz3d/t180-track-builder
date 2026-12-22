// app/home/world/outside/land.js: THE SHAPE OF THE LAND, 12 km of it round the hub, as a baked height file (land.bin) and the sums that read it. Pure: no
// GPU and no imports, so node can check the heights; desert.js draws it and tools/hub-land.cjs makes the file (node tools/hub-land.cjs, about a minute).
//
//   what is baked   the height on a polar grid round the hub (fine on the buttes and the walls, coarse far off), and for a coarser grid how high the land
//                   stands above the horizon in DIRS directions, so the rock throws its shadow for any sun without a shadow map
//   parseLand(buf)  an ArrayBuffer of land.bin -> { at(x, z), normalAt(x, z), patches(sectors), horizonFor(bearing, out), sky }
//   PATH            the track from the gate to the gap in the wall; pathAngle(r) its bearing at a distance r, pathOff(x, z) the metres to its middle.
//                   PATH.gate is baked into the land (the gap stands on the path): change it, then run the tool again.
export const FLAT = { r: 130, y: -0.05 };   // m: dead level out to r, a little under the hub's floor (0)
export const CLEAR_R = 1500, OUT_R = 6200;  // m: no wall inside the first; the baked land ends at the second
export const PATH = { gate: 105, r0: 130, r1: 3500, half: 3.6, bend: 85, wave: 1900 };   // deg; m: its ends, half its width, how far it swings and over what length

export function pathAngle(r) {
  const t = Math.max(0, r - PATH.r0), s = Math.sin(t / PATH.wave * Math.PI);
  return PATH.gate * Math.PI / 180 + PATH.bend * s * s * Math.sign(Math.cos(t / PATH.wave * Math.PI / 2)) / Math.max(r, 1);
}
export function pathOff(x, z) {
  const r = Math.hypot(x, z); let a = Math.atan2(z, x) - pathAngle(r); a -= Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
  return a * r;
}

// the free-standing rocks inside the clear ring: bearing (deg), distance, radius of the top, height, reach of the rubble at the foot (m). Wide ground is left
// between them.
export const BUTTES = [
  { a: -83, d: 640, r: 34, h: 236, foot: 105 },
  { a: -56, d: 870, r: 118, h: 188, foot: 120 },
  { a: 176, d: 900, r: 96, h: 164, foot: 110 },
];

// ---- the grid ----
export const NEAR_N = 384, FAR_N = 1536;   // points round a ring, inside and outside NEAR_R
export const NEAR_R = 460;
export const RINGS = (() => {
  const near = [], far = [];
  for (let r = FLAT.r; r < NEAR_R - 1e-6; r += 5) near.push(r);
  near.push(NEAR_R);
  const run = (to, step, grow = 1, cap = Infinity) => { let r = far[far.length - 1]; while (r < to - 1e-6) { r = Math.min(to, r + step); far.push(r); step = Math.min(cap, step * grow); } };
  far.push(NEAR_R); run(1080, 5); run(1500, 10); run(2700, 6.5); run(OUT_R, 8, 1.02, 40);
  return { near, far };
})();
export const SKY_A = 640, SKY_R = 320, DIRS = 24, HZ_MAX = 60;   // the horizon grid: round, outward, directions; a byte's full value in degrees
export const H_LO = -30, H_STEP = 0.0075;                        // m: a stored height is H_LO + n * H_STEP, n a 16-bit whole number
const MAGIC = 0x314c5448;   // 'HTL1'
export const BYTES = 8 + 2 * (RINGS.near.length * NEAR_N + RINGS.far.length * FAR_N) + SKY_A * SKY_R * DIRS;

// heights: Float32Array near then far; horizon: Uint8Array [dir][ring][round]
export function packLand(heights, horizon) {
  const nH = RINGS.near.length * NEAR_N + RINGS.far.length * FAR_N;
  if (heights.length !== nH || horizon.length !== SKY_A * SKY_R * DIRS) throw new Error('land: the arrays do not fit the grid');
  const buf = new ArrayBuffer(BYTES), v = new DataView(buf); v.setUint32(0, MAGIC, true); v.setUint32(4, nH, true);
  for (let i = 0; i < nH; i++) { const n = Math.round((heights[i] - H_LO) / H_STEP); if (!(n >= 0 && n <= 65535)) throw new Error(`land: a height of ${heights[i]} m does not fit the file`); v.setUint16(8 + 2 * i, n, true); }
  new Uint8Array(buf, 8 + 2 * nH).set(horizon);
  return buf;
}

export function parseLand(buf) {
  if (!(buf instanceof ArrayBuffer)) throw new Error('land: needs an ArrayBuffer');
  if (buf.byteLength !== BYTES) throw new Error(`land: ${buf.byteLength} bytes, not ${BYTES}: made for another grid? run tools/hub-land.cjs`);
  const head = new DataView(buf); if (head.getUint32(0, true) !== MAGIC) throw new Error('land: not a land file');
  const nNear = RINGS.near.length * NEAR_N, nH = nNear + RINGS.far.length * FAR_N, raw = new Uint16Array(buf, 8, nH), H = new Float32Array(nH);
  for (let i = 0; i < nH; i++) H[i] = H_LO + raw[i] * H_STEP;
  const hz = new Uint8Array(buf, 8 + 2 * nH);
  // the seam: the outer grid's first ring lies on the inner grid's last, edge for edge, so no crack opens between them
  const k = FAR_N / NEAR_N, last = (RINGS.near.length - 1) * NEAR_N;
  for (let i = 0; i < FAR_N; i++) { const a = Math.floor(i / k), t = i / k - a; H[nNear + i] = H[last + a] * (1 - t) + H[last + (a + 1) % NEAR_N] * t; }
  const grid = (far) => (far ? { R: RINGS.far, N: FAR_N, o: nNear } : { R: RINGS.near, N: NEAR_N, o: 0 });
  const at = (x, z) => {
    const r = Math.hypot(x, z); if (!Number.isFinite(r)) throw new Error('land: needs a finite x and z');
    if (r <= FLAT.r) return FLAT.y;
    const { R, N, o } = grid(r >= NEAR_R); if (r >= R[R.length - 1]) return H[o + (R.length - 1) * N];
    let lo = 0, hi = R.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R[m] <= r) lo = m; else hi = m; }
    const v = (r - R[lo]) / (R[hi] - R[lo]), u = ((Math.atan2(z, x) / (2 * Math.PI)) + 1) % 1 * N, i = Math.floor(u) % N, j = (i + 1) % N, t = u - Math.floor(u);
    return (H[o + lo * N + i] * (1 - t) + H[o + lo * N + j] * t) * (1 - v) + (H[o + hi * N + i] * (1 - t) + H[o + hi * N + j] * t) * v;
  };
  const normalAt = (x, z, e = 3) => { const gx = (at(x + e, z) - at(x - e, z)) / (2 * e), gz = (at(x, z + e) - at(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz); return [-gx / l, 1 / l, -gz / l]; };

  // the drawn surface, split into sectors (a sector behind the camera is not drawn) and into the inner and outer grid: { position, normal, index } each
  const patches = (sectors = 16) => {
    if (!(Number.isInteger(sectors) && sectors >= 1 && NEAR_N % sectors === 0)) throw new Error(`land: ${sectors} sectors do not divide the grid`);
    const out = [];
    for (const far of [false, true]) {
      const { R, N, o } = grid(far), nr = R.length, w = N / sectors + 1, cos = new Float64Array(N), sin = new Float64Array(N);
      for (let i = 0; i < N; i++) { cos[i] = Math.cos(i / N * 2 * Math.PI); sin[i] = Math.sin(i / N * 2 * Math.PI); }
      for (let s = 0; s < sectors; s++) {
        const position = new Float32Array(nr * w * 3), normal = new Float32Array(nr * w * 3), index = new Uint32Array((nr - 1) * (w - 1) * 6);
        for (let j = 0, p = 0; j < nr; j++) {
          const r = R[j], j0 = Math.max(0, j - 1), j1 = Math.min(nr - 1, j + 1), dr = R[j1] - R[j0], da = 4 * Math.PI / N * r;
          for (let c = 0; c < w; c++, p += 3) {
            const i = (s * (w - 1) + c) % N, h = H[o + j * N + i], hr = (H[o + j1 * N + i] - H[o + j0 * N + i]) / dr, ha = (H[o + j * N + (i + 1) % N] - H[o + j * N + (i + N - 1) % N]) / da;
            position[p] = r * cos[i]; position[p + 1] = h; position[p + 2] = r * sin[i];
            const nx = -hr * cos[i] + ha * sin[i], nz = -hr * sin[i] - ha * cos[i], l = 1 / Math.sqrt(nx * nx + 1 + nz * nz);
            normal[p] = nx * l; normal[p + 1] = l; normal[p + 2] = nz * l;
          }
        }
        if (far) for (let c = 0; c < w; c++) { const m = c % k; if (!m) continue;   // the seam's points stand on the inner ring's straight edge
          const a = (c - m) * 3, b = a + k * 3; for (const q of [0, 2]) position[c * 3 + q] = position[a + q] * (1 - m / k) + position[b + q] * (m / k); }
        // each cell cut along its flatter diagonal, so a cliff's edge does not come out as a saw
        for (let j = 0, q = 0; j < nr - 1; j++) for (let c = 0; c < w - 1; c++) {
          const a = j * w + c, b = a + 1, d = a + w, e = d + 1, y = (v) => position[v * 3 + 1];
          const t = Math.abs(y(a) - y(e)) <= Math.abs(y(b) - y(d)) ? [a, b, e, a, e, d] : [a, b, d, b, e, d];
          for (const v of t) index[q++] = v;
        }
        out.push({ far, sector: s, position, normal, index });
      }
    }
    return out;
  };

  // how high the land stands toward one bearing (radians, atan2(z, x)), for every point of the horizon grid: written into every second byte of out
  const cells = SKY_A * SKY_R;
  const horizonFor = (bearing, out) => {
    if (!Number.isFinite(bearing)) throw new Error('land: the bearing must be finite');
    const u = ((bearing / (2 * Math.PI)) % 1 + 1) % 1 * DIRS, a = Math.floor(u) % DIRS, b = (a + 1) % DIRS, t = u - Math.floor(u);
    for (let i = 0; i < cells; i++) out[i * 2] = hz[a * cells + i] * (1 - t) + hz[b * cells + i] * t;
    return out;
  };
  // the share of the sky each point sees, a byte (into the odd bytes)
  const openSky = (out) => { const f = Float32Array.from({ length: 256 }, (_, n) => { const c = Math.cos(n / 255 * HZ_MAX * Math.PI / 180); return c * c / DIRS * 255; });
    for (let i = 0; i < cells; i++) { let s = 0; for (let d = 0; d < DIRS; d++) s += f[hz[d * cells + i]]; out[i * 2 + 1] = Math.min(255, s); } return out; };
  return { at, normalAt, patches, horizonFor, openSky, heights: H };
}
