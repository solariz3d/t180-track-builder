// app/home/world/outside/land.js: THE SHAPE OF THE LAND, 15 km of it round the hub, as a baked height file (land_1.bin to land_3.bin) and the sums that read it. Pure: no
// GPU and no imports, so node can check the heights; desert.js draws it and tools/hub-land.cjs makes the file (node tools/hub-land.cjs, about a minute).
//
//   what is baked   square tiles of TILE_N x TILE_N quads. A tile's points stand 20, 10, 5, 2.5 or 1.25 m apart: close where the land is steep, near the hub, or
//                   built on (1.25 only where two legs of the mountain road lie close); wide on far high ground. Where a fine tile meets a coarse one its edge follows the coarse one's, so there is no crack.
//                   Also how much sky each place sees, on a 20 m grid. The sun's shadows are NOT baked: shadowField works them out for any sun
//   parseLand(buf)  an ArrayBuffer of the baked land, opened (landfile.js: on disk it is pressed, in three files) -> { at(x, z), normalAt(x, z), floorAt(x, z), tiles, sky, grid() }
//                   at: the height of the surface as drawn. floorAt: the same, but inside a mouth in the rock the floor of it
//   meshOf(tile)    one tile's { position, normal, cover } with a skirt; indexFor(k) the triangles for every k-th point (1, 2, 4), shared by all the tiles
//   shadowField     the height the rock's shadow reaches at every point, for one sun: a thing is lit where it stands above it
//   PATH            the track from the gate to the gap in the wall; pathAngle(r) its bearing at a distance r, pathOff(x, z) the metres to its middle.
//                   PATH.gate is baked into the land (the gap stands on the path): change it, then run the tool again.
export const FLAT = { r: 130, y: -0.05 };   // m: dead level out to r, a little under the hub's floor (0)
export const CLEAR_R = 1500, OUT_R = 6200;  // m: no wall inside the first; the canyon ends near the second, but for the south, where it runs on (tools/land/south.cjs)
export const PATH = { gate: 105, r0: 130, r1: 3080, half: 3.6, bend: 85, wave: 1900 };   // deg; m: its ends, half its width, how far it swings and over what length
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

// ---- the file ----
export const HALF = 7680, TILE_N = 128, STEPS = [20, 10, 5, 2.5, 1.25];   // m: the square the tiles cover; quads along a tile; how far apart a tile's points may stand
export const H_LO = -40, H_STEP = 0.01;                           // m: a stored height is H_LO + n * H_STEP, n a 16-bit whole number
export const SKY_CELL = 20, SKY_N = 2 * HALF / SKY_CELL + 1;        // the grid of the open sky, a byte a point
export const COVER = 2;                                            // bytes a point: how pale (a dry lake, a line on rock), how moist
const ROUND_M = 10, STEEP_M = 2.4;   // m: how far round a point of a wall the rock says which way it looks; and from what slope on (height over two steps, in steps: 1.2 up for 1 across)
const MAGIC = 0x334c5448, V = TILE_N + 1, VV = V * V, MIN_TILE = TILE_N * STEPS[STEPS.length - 1], MAP_N = 2 * HALF / MIN_TILE, HEAD = 16, ROW = 16;   // 'HTL3': a file of another height step is another kind, and is refused

// tiles: [{ x0, z0, step, heights: Float32Array(VV), cover: Uint8Array(VV * COVER) or null }]; sky: Uint8Array(SKY_N * SKY_N)
export function packLand(tiles, sky) {
  if (sky.length !== SKY_N * SKY_N) throw new Error('land: the sky does not fit its grid');
  const nc = tiles.filter((t) => t.cover).length, buf = new ArrayBuffer(HEAD + tiles.length * (ROW + 2 * VV) + nc * VV * COVER + sky.length), v = new DataView(buf);
  v.setUint32(0, MAGIC, true); v.setUint32(4, tiles.length, true); v.setUint32(8, TILE_N, true); v.setUint32(12, nc, true);
  let o = HEAD + tiles.length * ROW, c = o + tiles.length * 2 * VV;
  tiles.forEach((t, k) => { const r = HEAD + k * ROW; if (t.heights.length !== VV) throw new Error('land: a tile does not fit its grid');
    v.setFloat32(r, t.x0, true); v.setFloat32(r + 4, t.z0, true); v.setFloat32(r + 8, t.step, true); v.setUint32(r + 12, t.cover ? 1 : 0, true);
    for (let i = 0; i < VV; i++, o += 2) { const n = Math.round((t.heights[i] - H_LO) / H_STEP); if (!(n >= 0 && n <= 65535)) throw new Error(`land: a height of ${t.heights[i]} m does not fit the file`); v.setUint16(o, n, true); }
    if (t.cover) { new Uint8Array(buf, c, VV * COVER).set(t.cover); c += VV * COVER; } });
  new Uint8Array(buf, c).set(sky); return buf;
}

// every height the file can say, in metres, as 32 bits hold it
let metres = null; const METRES = () => metres || (metres = Float32Array.from({ length: 65536 }, (_, n) => H_LO + n * H_STEP));

// places, for floorAt: [{ inside(x, z) -> true on the floor of a mouth in the rock, y }] (desert.js and the checks give it the plan's; without it floorAt is at)
export function parseLand(buf, mouths = []) {
  if (!(buf instanceof ArrayBuffer)) throw new Error('land: needs an ArrayBuffer');
  if (buf.byteLength < HEAD) throw new Error(`land: ${buf.byteLength} bytes, too short for a land file`);
  const v = new DataView(buf); if (v.getUint32(0, true) !== MAGIC) throw new Error('land: not a land file, or one of an older kind: run tools/hub-land.cjs');
  const n = v.getUint32(4, true), nc = v.getUint32(12, true), want = HEAD + n * (ROW + 2 * VV) + nc * VV * COVER + SKY_N * SKY_N;
  if (v.getUint32(8, true) !== TILE_N || buf.byteLength !== want) throw new Error(`land: ${buf.byteLength} bytes, not ${want}: made for another grid? run tools/hub-land.cjs`);
  // copied out, the cover and the sky: a view of the file would keep the whole of it (35 MB) for as long as the land stands, its heights a second time with it
  // The heights stay as the file has them, two bytes each, and are read through a list of all there can be (METRES)
  const tiles = [], heights = new Uint16Array(buf, HEAD + n * ROW, n * VV).slice(), Y = METRES(), map = new Int16Array(MAP_N * MAP_N).fill(-1), covers = new Uint8Array(buf, HEAD + n * (ROW + 2 * VV), nc * VV * COVER).slice(); let c = HEAD + n * (ROW + 2 * VV), from = 0;
  for (let k = 0; k < n; k++) {
    const r = HEAD + k * ROW, x0 = v.getFloat32(r, true), z0 = v.getFloat32(r + 4, true), step = v.getFloat32(r + 8, true), raw = heights.subarray(k * VV, (k + 1) * VV);
    let lo = Infinity, hi = -Infinity; for (let i = 0; i < VV; i++) { const y = H_LO + raw[i] * H_STEP; if (y < lo) lo = y; if (y > hi) hi = y; }
    let cover = null; if (v.getUint32(r + 12, true)) { cover = covers.subarray(from, from += VV * COVER); c += VV * COVER; }
    const i0 = Math.round((x0 + HALF) / MIN_TILE), j0 = Math.round((z0 + HALF) / MIN_TILE), m = Math.round(step * TILE_N / MIN_TILE);
    for (let j = j0; j < j0 + m; j++) for (let i = i0; i < i0 + m; i++) map[j * MAP_N + i] = k;
    let own = null; tiles.push({ x0, z0, step, size: step * TILE_N, raw, get h() { return own || (own = Float32Array.from(raw, (v) => Y[v])); }, cover, lo, hi });   // h: in metres, made for whoever asks and kept; the hub's page never does
  }
  if (map.includes(-1)) throw new Error('land: the tiles leave a hole');
  const sky = new Uint8Array(buf, c, SKY_N * SKY_N).slice();

  // the surface as drawn: each quad is two triangles, split from its (0, 1) corner to its (1, 0) corner (indexFor)
  const at = (x, z) => {
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw new Error('land: needs a finite x and z');
    const X = Math.min(HALF - 1e-6, Math.max(-HALF, x)), Z = Math.min(HALF - 1e-6, Math.max(-HALF, z)), t = tiles[map[Math.floor((Z + HALF) / MIN_TILE) * MAP_N + Math.floor((X + HALF) / MIN_TILE)]];
    const px = (X - t.x0) / t.step, pz = (Z - t.z0) / t.step, i = Math.min(TILE_N - 1, Math.max(0, Math.floor(px))), j = Math.min(TILE_N - 1, Math.max(0, Math.floor(pz))), u = px - i, w = pz - j, k = j * V + i, r = t.raw, b = Y[r[k + 1]], d = Y[r[k + V]];
    if (u + w <= 1) { const a = Y[r[k]]; return a + (b - a) * u + (d - a) * w; } const c = Y[r[k + V + 1]]; return c + (d - c) * (1 - u) + (b - c) * (1 - w);
  };
  const normalAt = (x, z, e = 3) => { const gx = (at(x + e, z) - at(x - e, z)) / (2 * e), gz = (at(x, z + e) - at(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz); return [-gx / l, 1 / l, -gz / l]; };
  const floorAt = (x, z) => { for (const m of mouths) if (m.inside(x, z)) return m.y; return at(x, z); };

  // one tile as it is drawn, in its own metres (its corner at 0): V x V points, then a skirt, the edge again lower, that hides the gap between two tiles drawn at
  // different detail. On a cliff it hangs down to the lowest point near by: a neighbour drawn with every fourth point runs straight past all that lies between them
  const meshOf = (t) => {
    const total = VV + 4 * V, position = new Float32Array(total * 3), normal = new Int8Array(total * 4), cover = new Uint8Array(total * 4), { step, raw } = t, h = new Float32Array(VV), far = Math.max(1, Math.round(ROUND_M / step)), mid = Math.max(1, far >> 1); for (let i = 0; i < VV; i++) h[i] = Y[raw[i]];
    const hAt = (i, j) => (i >= 0 && j >= 0 && i <= TILE_N && j <= TILE_N ? h[j * V + i] : at(t.x0 + i * step, t.z0 + j * step));
    for (let j = 0, k = 0; j < V; j++) for (let i = 0; i < V; i++, k++) {
      const x = t.x0 + i * step, z = t.z0 + j * step, y = h[k];
      const gx = i > 0 && i < TILE_N ? h[k + 1] - h[k - 1] : at(x + step, z) - at(x - step, z), gz = j > 0 && j < TILE_N ? h[k + V] - h[k - V] : at(x, z + step) - at(x, z - step), l = 127 / Math.hypot(gx, 2 * step, gz), flat = Math.hypot(gx, gz);
      // a wall's points lie a metre or so before and behind its face, and each then looked its own way: the light drew bars down it, one to a column of points. How steep it is stays the point's own, which way it looks is the rock's round it, but for the side of a slot, 60 degrees off or more
      let nx = -gx, nz = -gz; if (far > 1 && flat > STEEP_M * step) { let a = 0, b = 0; for (const d of [-mid, 0, mid]) { a -= hAt(i + far, j + d) - hAt(i - far, j + d); b -= hAt(i + d, j + far) - hAt(i + d, j - far); } const w = Math.hypot(a, b); if (a * nx + b * nz > 0.5 * w * flat) { nx = a / w * flat; nz = b / w * flat; } }
      position[3 * k] = i * step; position[3 * k + 1] = y; position[3 * k + 2] = j * step; normal[4 * k] = nx * l; normal[4 * k + 1] = 2 * step * l; normal[4 * k + 2] = nz * l;
      if (t.cover) { cover[4 * k] = t.cover[2 * k]; cover[4 * k + 1] = t.cover[2 * k + 1]; }
    }
    const drop = 1.5 + step * 1.6, by = Math.max(8, 80 / step); let o = VV;   // by: so many points to either side a coarser neighbour's straight edge may span: 80 m, every fourth point of the coarsest
    for (const e of EDGES) for (let q = 0; q < V; q++, o++) { const k = e(q); for (let a = 0; a < 3; a++) position[3 * o + a] = position[3 * k + a]; let low = h[k]; for (let j = Math.max(0, q - by); j <= Math.min(TILE_N, q + by); j++) low = Math.min(low, h[e(j)]); position[3 * o + 1] = low - drop; for (let a = 0; a < 4; a++) cover[4 * o + a] = cover[4 * k + a];
      // it hangs straight down, so its own face says nothing of the ground: it wears the slope of the ground round it, and says so (the normal's fourth)
      const n = normalAt(t.x0 + (k % V) * step, t.z0 + Math.floor(k / V) * step, step * 2); for (let a = 0; a < 3; a++) normal[4 * o + a] = n[a] * 127; normal[4 * o + 3] = 127; }
    return { position, normal, cover, lo: t.lo - drop, hi: t.hi };
  };

  // the heights on one square grid, `cell` m apart (10 by default), for shadowField
  const grid = (cell = 10) => { const N = 2 * HALF / cell + 1, H = new Float32Array(N * N);
    for (const t of tiles) { const i0 = Math.round((t.x0 + HALF) / cell), j0 = Math.round((t.z0 + HALF) / cell), m = Math.round(t.size / cell), k = cell / t.step;
      for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) { const px = i * k, pz = j * k, a = Math.min(TILE_N - 1, Math.floor(px)), b = Math.min(TILE_N - 1, Math.floor(pz)), u = px - a, w = pz - b, q = b * V + a, r = t.raw;
        H[(j0 + j) * N + i0 + i] = k >= 1 ? Y[r[pz * V + px]] : (Y[r[q]] * (1 - u) + Y[r[q + 1]] * u) * (1 - w) + (Y[r[q + V]] * (1 - u) + Y[r[q + V + 1]] * u) * w; } }
    return { H, N, cell }; };
  return { at, normalAt, floorAt, tiles, meshOf, sky, grid };
}
const EDGES = [(q) => q, (q) => TILE_N * V + q, (q) => q * V, (q) => q * V + TILE_N];

// the triangles of a tile drawn with every k-th point, its skirt with it: the same for every tile
export function indexFor(k = 1) {
  if (!(Number.isInteger(k) && k >= 1 && TILE_N % k === 0)) throw new Error(`land: every ${k}-th point does not divide a tile`);
  const out = [];
  for (let j = 0; j < TILE_N; j += k) for (let i = 0; i < TILE_N; i += k) { const a = j * V + i, b = a + k, c = a + k * V, d = c + k; out.push(a, c, b, b, c, d); }
  EDGES.forEach((e, n) => { const s = VV + n * V; for (let q = 0; q < TILE_N; q += k) { const a = e(q), b = e(q + k), c = s + q, d = s + q + k; if (n === 0 || n === 3) out.push(a, b, c, b, d, c); else out.push(a, c, b, b, c, d); } });
  return new Uint16Array(out);
}

// THE SHADOW. For a sun `dir` ([x, y, z] toward it, unit), out[i] is the height below which the point is in the rock's shadow (far under the ground where nothing
// stands between it and the sun). Walked away from the sun along lines that keep to the grid's own points, so a thin rock's shadow stays as sharp far off as near.
// A generator: it yields every `rows` lines, so a new sun can be worked out over several frames; run it to its end for the whole.
//   casters  optional [{ x, z, r, top }]: tall things that are not the ground, as round posts
export function* shadowField({ H, N, cell }, dir, out, rows = Infinity, casters = null) {
  const h = Math.hypot(dir[0], dir[2]); if (![...dir].every(Number.isFinite)) throw new Error('land: the sun needs a finite direction');
  if (out.length < N * N) throw new Error('land: the shadow needs a value a point');
  if (h < 1e-4) { out.fill(-1e4); return; }
  let top = H;
  if (casters && casters.length) { top = Float32Array.from(H); for (const c of casters) { const i0 = Math.max(0, Math.ceil((c.x - c.r + HALF) / cell)), i1 = Math.min(N - 1, Math.floor((c.x + c.r + HALF) / cell)), j0 = Math.max(0, Math.ceil((c.z - c.r + HALF) / cell)), j1 = Math.min(N - 1, Math.floor((c.z + c.r + HALF) / cell));
    let any = false; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (Math.hypot(i * cell - HALF - c.x, j * cell - HALF - c.z) <= c.r) { top[j * N + i] = Math.max(top[j * N + i], c.top); any = true; }
    if (!any) { const k = Math.round((c.z + HALF) / cell) * N + Math.round((c.x + HALF) / cell); if (k >= 0 && k < top.length) top[k] = Math.max(top[k], c.top); } } }
  const alongX = Math.abs(dir[0]) >= Math.abs(dir[2]), maj = alongX ? dir[0] : dir[2], min = alongX ? dir[2] : dir[0], t = min / Math.abs(maj), from = maj > 0 ? N - 1 : 0, go = maj > 0 ? -1 : 1;
  const drop = cell * Math.sqrt(1 + t * t) * Math.max(dir[1], 0) / h, mStep = alongX ? go : go * N, mFrom = alongX ? from : from * N, qStep = alongX ? N : 1, reach = Math.ceil(Math.abs(t) * (N - 1)), shift = new Int32Array(N);
  for (let k = 0; k < N; k++) shift[k] = Math.round(-t * k);   // stepping away from the sun, the line slides against the sun's side
  let count = 0;
  for (let q0 = -reach; q0 < N + reach; q0++) { let s = -1e4;
    for (let k = 0; k < N; k++) { const q = q0 + shift[k]; if (q < 0 || q >= N) { if (s > -1e4) s = -1e4; continue; } const i = mFrom + k * mStep + q * qStep; out[i] = s; s = (top[i] > s ? top[i] : s) - drop; }
    if (++count >= rows) { count = 0; yield; } }
}
