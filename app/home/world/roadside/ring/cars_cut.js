// app/home/world/roadside/ring/cars_cut.js: A CAR CUT FOR STONE. No page and no GPU: plain arrays in, plain arrays out, so a worker runs it (cars_worker.js) and a test can.
//
// A car as a bay holds it has a seat, an engine and a floor, and five to fourteen times the triangles a statue may cost. Here it loses what is named as no part of the
// standing car, then what no look from beside or above can reach, then most of its triangles. What is left is told which stone it is and how much sky it sees.
//
//   cutCar(shape, { key, kinds, tris, far, cell }) -> { near: A, far: A, wheels: [[x, z] x 4], size: { long, wide, high }, info }
//     shape   { groups: [{ name, shader, blend, positions, normals, indices, parts: [{ name, path, i0, ni }] }], corners }: a material's meshes in one, as the world hands a
//             car out (world.js W.carShape); corners: its wheels, in the order left front, right front, left rear, right rear (kn5car.js assemblyOf), or none
//     key     which of the three it is: its paint, below. Any other: white, with glass and tyres black
//     kinds   the stones' numbers (marble.js KIND). tris, far: the most triangles near and far. cell: metres, the block model's grain
//     A       { position, normal, extra: [kind, sky] a point, index }: life size, x to its left, y up from the tyres' feet, z forward from midway between the axles
//     info    { all, named, seen, kept, near, far, ms }: triangles as it came, after the names, reached by a look, kept with their neighbours, and as it leaves
//   stoneOf(key, material) -> a stone's name     SKIP: the parts left out by name     PAINT: each car's stones by its own names for its materials
import { lighter } from '../../areas/cliffs/lighter.js';

export const SKIP = /blur|collider|damage|shadow|flame|fire|light_on|cockpit_lr|(^|[/_.])lod(?![a-z])/i;
const DARK = /tire|tyre|glass|windscreen|windshield/;
// first match wins; `rest` where none does. Glass and tyres are black on every car (stoneOf)
export const PAINT = {
  mach6: { rules: [[/bodypaint/, 'white'], [/decal|suspensionpaint|red/, 'red'], [/copper/, 'gold'], [/carbon|dark|black|fabric/, 'black']], rest: 'cut' },
  grx: { rules: [[/gold/, 'gold'], [/^(chrome|light)$/, 'cut'], [/rear_light/, 'red']], rest: 'black' },
  typea: { rules: [[/bodypaint/, 'blue'], [/^(placeholder_)?metal$/, 'cut'], [/brake/, 'red'], [/white|zinc/, 'cut']], rest: 'black' },
};
export function stoneOf(key, { name = '', shader = '', blend = false } = {}) {
  const m = String(name).toLowerCase(); if (blend || shader === 'ksTyres' || /windscreen/i.test(shader) || DARK.test(m)) return 'black';
  const p = PAINT[key]; if (!p) return 'white';
  for (const [re, stone] of p.rules) if (re.test(m)) return stone;
  return p.rest;
}

// what lighter.js asks of a geometry, and no more: it reads points and writes points, so three itself need not be in the worker
const PLAIN = (() => {
  class Attr { constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; this.count = array.length / itemSize; } getX(i) { return this.array[i * this.itemSize]; } getY(i) { return this.array[i * this.itemSize + 1]; } getZ(i) { return this.array[i * this.itemSize + 2]; } getW(i) { return this.array[i * this.itemSize + 3]; } }
  class Geo { constructor() { this.attributes = {}; this.index = null; } setAttribute(n, a) { this.attributes[n] = a; return this; } setIndex(a) { this.index = { array: a }; return this; } }
  return { BufferGeometry: Geo, BufferAttribute: Attr };
})();
const LOOK = 0.08, SEEN = 0.03, LOOSE = 0.04, START = 1.5, RAYS = 24;   // m a change of direction weighs (lighter.js); the share of the open sky under which a face counts as never looked at; m across under which a loose part is left out; cells a look starts off its face; looks a face

// points in one place are one corner, whatever each wears
function weld(P) { const at = new Map(), of = new Int32Array(P.length / 3); let n = 0; for (let i = 0; i < of.length; i++) { const k = `${Math.round(P[3 * i] * 2000)},${Math.round(P[3 * i + 1] * 2000)},${Math.round(P[3 * i + 2] * 2000)}`; let c = at.get(k); if (c === undefined) { c = n++; at.set(k, c); } of[i] = c; } return { of, n }; }
// the loose parts: which one each triangle belongs to, by the corners it shares
function partsOf(T, of, n) {
  const up = new Int32Array(n).map((_, i) => i), root = (a) => { while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; } return a; };
  for (let i = 0; i < T.length; i += 3) { const a = root(of[T[i]]), b = root(of[T[i + 1]]), c = root(of[T[i + 2]]); up[b] = a; up[c] = a; }
  const part = new Int32Array(T.length / 3); for (let t = 0; t < part.length; t++) part[t] = root(of[T[3 * t]]); return part;
}
const areaOf = (P, a, b, c) => { const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2], vx = P[3 * c] - P[3 * a], vy = P[3 * c + 1] - P[3 * a + 1], vz = P[3 * c + 2] - P[3 * a + 2]; return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; };
// only the points its triangles use
function tidy({ position: P, normal: N, sky: S, index: T }, keep = null) {
  const to = new Int32Array(P.length / 3).fill(-1), ix = []; let n = 0;
  for (let t = 0; t < T.length / 3; t++) { if (keep && !keep[t]) continue; for (let c = 0; c < 3; c++) { const v = T[3 * t + c]; if (to[v] < 0) to[v] = n++; ix.push(to[v]); } }
  const o = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), sky: new Float32Array(n), index: new Uint32Array(ix) };
  for (let v = 0; v < to.length; v++) { const w = to[v]; if (w < 0) continue; for (let a = 0; a < 3; a++) { o.position[3 * w + a] = P[3 * v + a]; o.normal[3 * w + a] = N[3 * v + a]; } o.sky[w] = S[v]; }
  return o;
}
function lighten(g, want, how) {
  if (g.index.length / 3 <= want) return g;
  const geo = new PLAIN.BufferGeometry(); geo.setAttribute('position', new PLAIN.BufferAttribute(g.position, 3)); geo.setAttribute('normal', new PLAIN.BufferAttribute(g.normal, 3)); geo.setAttribute('sky', new PLAIN.BufferAttribute(g.sky, 1)); geo.setIndex(g.index);
  const r = lighter(PLAIN, geo, { tris: want, ...how });
  return { position: r.attributes.position.array, normal: r.attributes.normal.array, sky: r.attributes.sky.array, index: Uint32Array.from(r.index.array) };
}
// the pieces, each of one stone, as one shape
function gather(pieces) {
  const nv = pieces.reduce((n, p) => n + p.g.sky.length, 0), ni = pieces.reduce((n, p) => n + p.g.index.length, 0), o = { position: new Float32Array(nv * 3), normal: new Float32Array(nv * 3), extra: new Float32Array(nv * 2), index: new Uint32Array(ni) }; let v = 0, i = 0;
  for (const { kind, g } of pieces) { o.position.set(g.position, v * 3); o.normal.set(g.normal, v * 3); for (let k = 0; k < g.sky.length; k++) { o.extra[2 * (v + k)] = kind; o.extra[2 * (v + k) + 1] = 0.3 + 0.7 * g.sky[k]; } for (let k = 0; k < g.index.length; k++) o.index[i + k] = g.index[k] + v; v += g.sky.length; i += g.index.length; }
  return o;
}
// held to a count: the smallest loose parts go first, whole
function fit(A, most) {
  const nt = A.index.length / 3; if (nt <= most) return A;
  const { of, n } = weld(A.position), part = partsOf(A.index, of, n), size = new Map(), count = new Map();
  for (let t = 0; t < nt; t++) { size.set(part[t], (size.get(part[t]) || 0) + areaOf(A.position, A.index[3 * t], A.index[3 * t + 1], A.index[3 * t + 2])); count.set(part[t], (count.get(part[t]) || 0) + 1); }
  const out = new Set(); let left = nt; for (const [p] of [...size].sort((a, b) => a[1] - b[1])) { if (left <= most) break; out.add(p); left -= count.get(p); }
  const to = new Int32Array(A.position.length / 3).fill(-1), ix = []; let m = 0; for (let t = 0; t < nt; t++) { if (out.has(part[t])) continue; for (let c = 0; c < 3; c++) { const v = A.index[3 * t + c]; if (to[v] < 0) to[v] = m++; ix.push(to[v]); } }
  const o = { position: new Float32Array(m * 3), normal: new Float32Array(m * 3), extra: new Float32Array(m * 2), index: new Uint32Array(ix) };
  for (let v = 0; v < to.length; v++) { const w = to[v]; if (w < 0) continue; for (let a = 0; a < 3; a++) { o.position[3 * w + a] = A.position[3 * v + a]; o.normal[3 * w + a] = A.normal[3 * v + a]; } o.extra[2 * w] = A.extra[2 * v]; o.extra[2 * w + 1] = A.extra[2 * v + 1]; }
  return o;
}

// every point of one stone in one block of space becomes one point, in their middle; a triangle that loses a corner by it goes, and so does one that lies on another
function blocked(A, block) {
  const at = new Map(), to = new Int32Array(A.position.length / 3), sum = [];
  for (let v = 0; v < to.length; v++) { const k = `${Math.floor(A.position[3 * v] / block)},${Math.floor(A.position[3 * v + 1] / block)},${Math.floor(A.position[3 * v + 2] / block)},${A.extra[2 * v]}`; let c = at.get(k); if (c === undefined) { c = sum.length; at.set(k, c); sum.push([0, 0, 0, 0, 0, 0, 0, 0, A.extra[2 * v]]); }
    to[v] = c; const s = sum[c]; for (let a = 0; a < 3; a++) { s[a] += A.position[3 * v + a]; s[3 + a] += A.normal[3 * v + a]; } s[6] += A.extra[2 * v + 1]; s[7]++; }
  const had = new Set(), use = new Int32Array(sum.length).fill(-1), ix = []; let n = 0;
  for (let t = 0; t < A.index.length; t += 3) { const a = to[A.index[t]], b = to[A.index[t + 1]], c = to[A.index[t + 2]]; if (a === b || b === c || a === c) continue;
    const m = Math.min(a, b, c), k = m === a ? `${a},${b},${c}` : m === b ? `${b},${c},${a}` : `${c},${a},${b}`; if (had.has(k)) continue; had.add(k);   // the same three the same way round: one facing the other way is its other side, and stays
    for (const v of [a, b, c]) { if (use[v] < 0) use[v] = n++; ix.push(use[v]); } }
  const o = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), extra: new Float32Array(n * 2), index: new Uint32Array(ix) };
  for (let c = 0; c < sum.length; c++) { const w = use[c]; if (w < 0) continue; const s = sum[c], l = Math.hypot(s[3], s[4], s[5]); for (let a = 0; a < 3; a++) { o.position[3 * w + a] = s[a] / s[7]; o.normal[3 * w + a] = l ? s[3 + a] / l : +(a === 1); } o.extra[2 * w] = s[8]; o.extra[2 * w + 1] = s[6] / s[7]; }
  return o;
}

export function cutCar(shape, { key = null, kinds, tris = 11000, far = 450, cell = 0.04 } = {}) {
  if (!shape || !Array.isArray(shape.groups)) throw new TypeError('cars: a car\'s shape is { groups, corners }');
  if (!kinds || !['white', 'cut', 'black', 'red', 'gold', 'blue'].every((k) => Number.isFinite(kinds[k]))) throw new TypeError('cars: the stones\' numbers are needed (marble.js KIND)');
  const t0 = performance.now();
  // ---- 1. the parts that stand, and each triangle's stone ----
  const use = []; let nv = 0, nt = 0, all = 0;
  for (const g of shape.groups) { all += g.indices.length / 3; const runs = (g.parts && g.parts.length ? g.parts : [{ i0: 0, ni: g.indices.length }]).filter((p) => !SKIP.test(`${p.path || ''}/${p.name || ''}`)); if (!runs.length) continue;
    use.push({ g, first: nv, runs, kind: kinds[stoneOf(key, g)] }); nv += g.positions.length / 3; nt += runs.reduce((n, p) => n + p.ni / 3, 0); }
  if (!nt) throw new Error('cars: nothing of this car is left once its named parts are out');
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = new Uint32Array(nt * 3), K = new Uint8Array(nt);
  { let t = 0; for (const { g, first, runs, kind } of use) { P.set(g.positions, first * 3); N.set(g.normals, first * 3); for (const { i0, ni } of runs) for (let i = 0; i < ni; i += 3, t++) { K[t] = kind; for (let c = 0; c < 3; c++) T[3 * t + c] = g.indices[i0 + i + c] + first; } } }

  // ---- 2. its own frame: the tyres' feet at y 0, midway between the axles at x 0, z 0 ----
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], used = new Uint8Array(nv); for (let i = 0; i < T.length; i++) used[T[i]] = 1;
  for (let v = 0; v < nv; v++) if (used[v]) for (let a = 0; a < 3; a++) { const x = P[3 * v + a]; if (x < lo[a]) lo[a] = x; if (x > hi[a]) hi[a] = x; }
  const axles = (shape.corners || []).map((c) => (c && c.wheel && Array.isArray(c.wheel.o) ? c.wheel.o : null)), have = axles.filter(Boolean);
  const move = have.length === 4 ? [have.reduce((s, o) => s + o[0], 0) / 4, lo[1], have.reduce((s, o) => s + o[2], 0) / 4] : [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2];
  for (let v = 0; v < nv; v++) for (let a = 0; a < 3; a++) P[3 * v + a] -= move[a]; for (let a = 0; a < 3; a++) { lo[a] -= move[a]; hi[a] -= move[a]; }
  const size = { long: hi[2] - lo[2], wide: hi[0] - lo[0], high: hi[1] };
  const wheels = have.length === 4 ? axles.map((o) => [o[0] - move[0], o[2] - move[2]]) : [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z]) => [x * size.wide * 0.38, z * size.long * 0.28]);

  // ---- 3. every triangle turned to the side its points look to; its middle, its direction, its size ----
  const C = new Float32Array(nt * 3), G = new Float32Array(nt * 3), area = new Float32Array(nt);
  for (let t = 0; t < nt; t++) { const a = T[3 * t], b = T[3 * t + 1], c = T[3 * t + 2], ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2], vx = P[3 * c] - P[3 * a], vy = P[3 * c + 1] - P[3 * a + 1], vz = P[3 * c + 2] - P[3 * a + 2];
    let gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx;
    if (gx * (N[3 * a] + N[3 * b] + N[3 * c]) + gy * (N[3 * a + 1] + N[3 * b + 1] + N[3 * c + 1]) + gz * (N[3 * a + 2] + N[3 * b + 2] + N[3 * c + 2]) < 0) { T[3 * t + 1] = c; T[3 * t + 2] = b; gx = -gx; gy = -gy; gz = -gz; }
    const l = Math.hypot(gx, gy, gz); area[t] = l / 2; if (l) { G[3 * t] = gx / l; G[3 * t + 1] = gy / l; G[3 * t + 2] = gz / l; }
    for (let k = 0; k < 3; k++) C[3 * t + k] = (P[3 * a + k] + P[3 * b + k] + P[3 * c + k]) / 3; }

  // ---- 4. a coarse block model of the car, and from each triangle straight looks outward through it. A look that gets out beside or above the car counts; one that goes
  // under the tyres' feet does not, for the road is there. The share that gets out, weighed by how square each look is to the face, is the sky the face sees ----
  const pad = 2, g0 = lo.map((x) => x - pad * cell), nx = Math.ceil((hi[0] - lo[0]) / cell) + 2 * pad + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 2 * pad + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 2 * pad + 1, solid = new Uint8Array(nx * ny * nz);
  const at = (x, y, z) => { const i = Math.floor((x - g0[0]) / cell), j = Math.floor((y - g0[1]) / cell), k = Math.floor((z - g0[2]) / cell); return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : (k * ny + j) * nx + i; };
  for (let t = 0; t < nt; t++) { const a = 3 * T[3 * t], b = 3 * T[3 * t + 1], c = 3 * T[3 * t + 2], L = Math.max(Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]), Math.hypot(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]), Math.hypot(P[c] - P[b], P[c + 1] - P[b + 1], P[c + 2] - P[b + 2])), n = Math.max(1, Math.ceil(L / (cell * 0.5)));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, w = j / n, q = at(P[a] + (P[b] - P[a]) * u + (P[c] - P[a]) * w, P[a + 1] + (P[b + 1] - P[a + 1]) * u + (P[c + 1] - P[a + 1]) * w, P[a + 2] + (P[b + 2] - P[a + 2]) * u + (P[c + 2] - P[a + 2]) * w); if (q >= 0) solid[q] = 1; } }
  const dirs = Array.from({ length: RAYS }, (_, r) => { const z = (r + 0.5) / RAYS, s = Math.sqrt(1 - z * z), p = r * 2.399963; return [s * Math.cos(p), s * Math.sin(p), z]; }), whole = dirs.reduce((s, d) => s + d[2], 0), step = cell * 0.5;
  const seen = new Uint8Array(nt), skyT = new Float32Array(nt);
  for (let t = 0; t < nt; t++) { if (!area[t]) continue; const n0 = G[3 * t], n1 = G[3 * t + 1], n2 = G[3 * t + 2];
    // two directions along the face: n x (an axis not along n), and n x that
    let a0, a1, a2; if (Math.abs(n1) < 0.9) { a0 = -n2; a1 = 0; a2 = n0; } else { a0 = 0; a1 = n2; a2 = -n1; } const al = Math.hypot(a0, a1, a2); a0 /= al; a1 /= al; a2 /= al; const b0 = n1 * a2 - n2 * a1, b1 = n2 * a0 - n0 * a2, b2 = n0 * a1 - n1 * a0;
    const s0 = C[3 * t] + n0 * START * cell, s1 = C[3 * t + 1] + n1 * START * cell, s2 = C[3 * t + 2] + n2 * START * cell, q0 = at(s0, s1, s2); if (s1 < 0 || (q0 >= 0 && solid[q0])) continue;
    let out = 0;
    for (const d of dirs) { const dx = (a0 * d[0] + b0 * d[1] + n0 * d[2]) * step, dy = (a1 * d[0] + b1 * d[1] + n1 * d[2]) * step, dz = (a2 * d[0] + b2 * d[1] + n2 * d[2]) * step; let x = s0, y = s1, z = s2;
      for (;;) { x += dx; y += dy; z += dz; if (y < 0) break; const q = at(x, y, z); if (q < 0) { out += d[2]; break; } if (solid[q]) break; } }
    skyT[t] = out / whole; if (skyT[t] >= SEEN) seen[t] = 1; }

  // ---- 5. what no look reached goes, but for the triangles that touch one that was reached: so no hole opens where a look could fall. Then the loose crumbs ----
  const W = weld(P), reached = new Uint8Array(W.n), keep = new Uint8Array(nt); for (let t = 0; t < nt; t++) if (seen[t]) for (let c = 0; c < 3; c++) reached[W.of[T[3 * t + c]]] = 1;
  for (let t = 0; t < nt; t++) keep[t] = area[t] > 0 && (seen[t] || reached[W.of[T[3 * t]]] || reached[W.of[T[3 * t + 1]]] || reached[W.of[T[3 * t + 2]]]) ? 1 : 0;
  { const part = partsOf(T, W.of, W.n), box = new Map(); for (let t = 0; t < nt; t++) { if (!keep[t]) continue; let b = box.get(part[t]); if (!b) box.set(part[t], b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]); for (let c = 0; c < 3; c++) for (let a = 0; a < 3; a++) { const x = P[3 * T[3 * t + c] + a]; if (x < b[a]) b[a] = x; if (x > b[3 + a]) b[3 + a] = x; } }
    for (let t = 0; t < nt; t++) if (keep[t]) { const b = box.get(part[t]); if (Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) < LOOSE) keep[t] = 0; } }
  // the sky a corner sees: that of the triangles round it, by their size
  const skyC = new Float32Array(W.n), wC = new Float32Array(W.n), S = new Float32Array(nv); for (let t = 0; t < nt; t++) if (keep[t]) for (let c = 0; c < 3; c++) { const k = W.of[T[3 * t + c]]; skyC[k] += skyT[t] * area[t]; wC[k] += area[t]; }
  for (let v = 0; v < nv; v++) { const k = W.of[v]; S[v] = wC[k] ? skyC[k] / wC[k] : 0; }
  const kept = keep.reduce((n, k) => n + k, 0); if (!kept) throw new Error('cars: no part of this car can be seen from outside it');

  // ---- 6. each stone cut apart from the others, so no colour runs into the next, to its share of the count. A stone's share goes by the root of its triangles times its
  // size: by triangles alone the wheels' fine parts would take the body's, by size alone they would be left with none ----
  const whole0 = { position: P, normal: N, sky: S, index: T }, stones = [...new Set(K.filter((_, t) => keep[t]))], pieces = stones.map((kind) => { const mine = new Uint8Array(nt); let n = 0, size = 0; for (let t = 0; t < nt; t++) if (keep[t] && K[t] === kind) { mine[t] = 1; n++; size += area[t]; } return { kind, n, w: Math.sqrt(n * size), g: tidy(whole0, mine) }; });
  const weight = pieces.reduce((s, p) => s + p.w, 0) || 1, share = (most, p, least) => Math.max(Math.min(p.n, least), Math.round(most * p.w / weight));
  const cut = pieces.map((p) => ({ ...p, g: lighten(p.g, share(tris, p, 24), { look: LOOK, rim: 4 }) })), near = fit(gather(cut), tris);
  // far away it is the near one with its points gathered into blocks, the smallest blocks that bring it under the count: no part is lost whole, as the smallest would be
  let away = near; for (let block = 0.05; away.index.length / 3 > far; block *= 1.05) away = blocked(near, block);
  const info = { all, named: nt, seen: seen.reduce((n, k) => n + k, 0), kept, near: near.index.length / 3, far: away.index.length / 3, ms: Math.round(performance.now() - t0) };
  return { near, far: away, wheels, size, info };
}
