// app/home/world/roadside/ring/under.js: THE DARK UNDER THE CARS IN THE LOOP. A car keeps the sky and the lamps from the road it stands on: most at its tyres and under its floor, less and less
// out round its body. The road's own points lie metres apart, too far for a tyre, so what each car leaves is worked out once, from its real shape, on a fine grid laid along the road, and
// kept as one picture that the stone and the water on it both read.
//
//   underCarSteps(arrays, frame)   generator, a little of it a step -> { s, d, rows, cols, left }: a car's own piece of the grid: its first square along the road and across it, and for
//                                  each square the share it leaves, 0..1, across first. arrays: a car as it stands (cars.js placeCar near)
//   leftAt(piece, s, d)            the same at a point of the road: metres along it (the angle at the loop's middle times its radius) and out along the drive from the loop's middle
//   roadPicture()                  -> { at(P): TSL, 0..1 at a point of the road or of its water; put(pieces): every car that stands now; dispose }
//
// It goes by what is left of the half round over the road's own face, as an overcast sky fills it. The sun has its own shadow.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { RING, LEVEL, frameOf, local } from './marble.js';
import { PLAN } from './pools.js';

const { min, max, floor, ceil, hypot, atan2, sqrt, PI, cos, sin } = Math;
const END = Math.asin((LEVEL.foot - RING.up) / RING.r);   // where the road goes under the pool's floor (loop.js)
export const GRID = { cell: 0.08, from: END * RING.r, cols: ceil(2 * RING.half / 0.08), rows: ceil((PI - 2 * END) * RING.r / 0.08) };   // m a square: 35 mm on the car itself. A row lies across the road
const ROUND = 4, WAYS = 16, LEAST = 0.05;   // m round a car that are looked at; the ways one looks from a square; what light finds its way in everywhere

/** the angle at the loop's middle, which grows from the road's one foot over its top to the other */
const angle = (up, across) => { const t = atan2(up, across); return t < END - 0.2 ? t + 2 * PI : t; };

export function* underCarSteps(A, frame = frameOf(), { every = 150 } = {}) {
  const { along: [e, f], across: [g, h] } = frame, P = A.position, I = A.index, n = P.length / 3, { cell } = GRID, S = new Float64Array(n), D = new Float64Array(n), U = new Float64Array(n);
  let s0 = Infinity, s1 = -Infinity, d0 = Infinity, d1 = -Infinity;
  for (let i = 0; i < n; i++) { const x = P[3 * i], z = P[3 * i + 2], v = x * g + z * h, y = P[3 * i + 1] - RING.up; S[i] = (angle(y, v) * RING.r - GRID.from) / cell; D[i] = (x * e + z * f - PLAN.at + RING.half) / cell; U[i] = max(0, RING.r - hypot(v, y)); s0 = min(s0, S[i]); s1 = max(s1, S[i]); d0 = min(d0, D[i]); d1 = max(d1, D[i]); }
  const m = ceil(ROUND / cell), a0 = max(0, floor(s0) - m), a1 = min(GRID.rows, ceil(s1) + m), rows = a1 - a0;
  if (!(rows > 0)) throw new Error('under: this car does not stand on the loop\'s road');
  const b0 = min(0, floor(d0)), wide = max(GRID.cols, ceil(d1) + 1) - b0, low = new Float32Array(rows * wide).fill(-1), high = new Float32Array(rows * wide);   // wide: the car may stand out over a kerb
  // ---- the car as columns over the road: where each begins and ends ----
  for (let t = 0, k = 0; t < I.length; t += 3, k++) { const a = I[t], b = I[t + 1], c = I[t + 2], us = S[b] - S[a], ud = D[b] - D[a], uu = U[b] - U[a], ws = S[c] - S[a], wd = D[c] - D[a], wu = U[c] - U[a], q = max(1, ceil(max(hypot(us, ud), hypot(ws, wd), hypot(us - ws, ud - wd)) / 0.7));
    for (let i = 0; i <= q; i++) for (let j = 0; i + j <= q; j++) { const r = floor(S[a] + (us * i + ws * j) / q) - a0, w = floor(D[a] + (ud * i + wd * j) / q) - b0, u = U[a] + (uu * i + wu * j) / q; if (r < 0 || r >= rows) continue; const o = r * wide + w; if (low[o] < 0) low[o] = high[o] = u; else if (u < low[o]) low[o] = u; else if (u > high[o]) high[o] = u; }
    if (k % every === every - 1) yield; }
  // ---- from each square out along the road, every way: the columns met shut a part of the sky between their foot and their top. The parts of one way are laid over each other, not added ----
  const reach = [0]; for (let r = 0.5; r < m * 1.3;) { reach.push(r); r += max(1, r * 0.17); } const ways = Array.from({ length: 4 }, (_, q) => Array.from({ length: WAYS }, (_, w) => { const t = (w + q / 4) / WAYS * 2 * PI; return [cos(t), sin(t)]; }));
  const bits = (q) => { q -= (q >>> 1) & 0x55555555; q = (q & 0x33333333) + ((q >>> 2) & 0x33333333); return Math.imul((q + (q >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24; }, upTo = (k) => (k >= 32 ? 0xffffffff : (1 << k) - 1);
  const raw = new Float32Array(rows * GRID.cols), { cols } = GRID;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { let shut = 0; for (const [x, y] of ways[(r & 1) * 2 + (c & 1)]) { let sky = 0;
    for (let q = 1; q < reach.length && sky !== -1; q++) { const mid = q === 1 ? 0 : (reach[q - 1] + reach[q]) / 2, i = floor(r + 0.5 + x * mid), j = floor(c + 0.5 + y * mid) - b0; if (i < 0 || i >= rows || j < 0 || j >= wide) break; const o = i * wide + j, l = low[o]; if (l < 0) continue;
      const near = reach[q - 1] * cell, far = reach[q] * cell, t = high[o], from = Math.round(32 * l * l / (l * l + far * far)), to = near > 0 ? Math.round(32 * t * t / (t * t + near * near)) : 32; if (to > from) sky |= upTo(to) & ~upTo(from); }
    shut += bits(sky); }
    raw[r * cols + c] = 1 - shut / (32 * WAYS); if ((r * cols + c) % every === every - 1) yield; }
  // the four squares of a block looked sixteen ways each, no two the same: together sixty-four. Where the grid ends it has come back to nothing
  const left = new Float32Array(rows * cols), line = [1, 2, 1]; for (let r = 0; r < rows; r++) { const edge = min(1, min(a0 ? r : m, a1 < GRID.rows ? rows - 1 - r : m) / (1 / cell)); for (let c = 0; c < cols; c++) { let sum = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) sum += line[i + 1] * line[j + 1] * raw[min(rows - 1, max(0, r + i)) * cols + min(cols - 1, max(0, c + j))]; left[r * cols + c] = 1 - (1 - max(LEAST, sum / 16)) * edge; } if (r % 8 === 7) yield; }
  return { s: a0, d: 0, rows, cols, left };
}
export function leftAt(piece, s, d) { const r = floor((s - GRID.from) / GRID.cell) - piece.s, c = floor((d + RING.half) / GRID.cell) - piece.d; return r < 0 || r >= piece.rows || c < 0 || c >= piece.cols ? 1 : piece.left[r * piece.cols + c]; }

export function roadPicture() {
  const { cols, rows, cell, from } = GRID, data = new Uint8Array(cols * rows).fill(255), t = new THREE.DataTexture(data, cols, rows, THREE.RedFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return {
    at: (P) => { const q = local(P), a = TSL.atan(q.y, q.z), turn = TSL.select(a.lessThan(END - 0.2), a.add(2 * PI), a); return TSL.texture(t, TSL.vec2(q.x.add(RING.half).div(cell * cols), turn.mul(RING.r).sub(from).div(cell * rows))).level(0).x; },
    put(pieces) { data.fill(255); for (const { s, d, rows: n, cols: w, left } of pieces) for (let r = 0; r < n; r++) for (let c = 0; c < w; c++) { const o = (s + r) * cols + d + c; data[o] = Math.round(data[o] * left[r * w + c]); } t.needsUpdate = true; },
    dispose: () => t.dispose(),
  };
}
