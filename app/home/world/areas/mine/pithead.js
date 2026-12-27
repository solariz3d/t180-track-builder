// app/home/world/areas/mine/pithead.js: THE MINE ITSELF: the frame over the shaft with its two wheels, the house of the winding engine behind it, the bin that filled the trains, the heap of what
// was not worth keeping. Everything is put down in the frame w is in; g(x, z) is the land there, over that frame's 0.
//   headframe(w, g)   the shaft in the middle; the ropes run back to -z      hoist(w, g)   the engine house, its rope hole toward +z      bin(w, g, over)   stands over the line, which runs along x; over: the rail's height
//   shed(w, W, D, H, rise, o)   a tin shed, its ridge along x      heapOf(w, g, top, flat, r)   spoil, level at `top`      gangway(w, g, a, b)   a deck on legs from a to b, [x, y, z] each
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { rnd } from '../../props/index.js';
import { beam, within, one, tin } from './line.js';

const PI = Math.PI, sides = [-1, 1], TOP = 18.5, WHEEL = 1.55;
export const DECK = 6.2;   // m over the shaft's collar: where the carts were run off to the bin
const leg = (w, g, x, z, to, t) => beam(w, 'timber', [x, g(x, z) - 0.5, z], to, t);

export async function headframe(w, g, engine = 0, breathe = async () => {}) {   // engine: the height of the engine house's floor
  // the collar: a square of old concrete round a black hole, and the cage half up out of it
  const low = Math.min(...sides.flatMap((a) => sides.map((b) => g(a * 3.4, b * 3)))) - 0.4; for (const k of sides) { w.box('concrete', 7.2, 0.35 - low, 1.7, 0, low, k * 2.35); w.box('concrete', 2.1, 0.35 - low, 3.0, k * 2.55, low, 0); } w.box('black', 3.0, 0.05, 3.0, 0, 0.02, 0);
  // two uprights before, two behind, and the long stays that take the pull of the ropes
  const at = (k, f, y) => { const t = y / TOP; return [k * (2.7 - 1.35 * t), y, f > 0 ? 2.35 - 0.95 * t : -2.35 + 1.15 * t]; };
  for (const k of sides) { for (const f of sides) beam(w, 'timber', at(k, f, 0.3), at(k, f, TOP), 0.36); const b = [k * 3.6, 0, -11.2]; leg(w, g, b[0], b[2], [k * 1.35, TOP - 0.4, -1.1], 0.38); w.at(b[0], g(b[0], b[2]), b[2], 0, () => w.box('concrete', 1.1, 0.7, 1.1, 0, -0.35, 0));
    for (const y of [5.2, 9.4, 13.6]) { const t = (y - 0.3) / (TOP - 0.7), z = -11.2 + 10.1 * t; beam(w, 'timber', at(k, -1, y), [k * (3.6 - 2.25 * t), y, z], 0.2); } }
  await breathe();
  const rows = [0.5, 5.2, 9.4, 13.6, TOP - 0.3]; for (let i = 0; i < rows.length; i++) { const y = rows[i]; if (i) { for (const f of sides) beam(w, 'timber', at(-1, f, y), at(1, f, y), 0.26); for (const k of sides) beam(w, 'timber', at(k, -1, y), at(k, 1, y), 0.26); }
    if (i + 1 < rows.length) { const v = rows[i + 1]; for (const k of sides) { beam(w, 'timber', at(k, -1, y), at(k, 1, v), 0.16, 0.1); beam(w, 'timber', at(k, 1, y), at(k, -1, v), 0.16, 0.1); } if (i) { beam(w, 'timber', at(-1, 1, y), at(1, 1, v), 0.16, 0.1); beam(w, 'timber', at(1, 1, y), at(-1, 1, v), 0.16, 0.1); beam(w, 'timber', at(-1, -1, y), at(1, -1, v), 0.16, 0.1); } } }
  await breathe();
  // the landing the carts were run off at, a floor under the wheels, a rail about it
  for (let i = 0; i < 9; i++) w.box('timber', 5.4, 0.08, 0.5, 0, DECK, -2.1 + i * 0.53); for (let i = 0; i < 9; i++) if (i < 3 || i > 5) w.box('timber', 4.2, 0.08, 0.4, 0, TOP, -1.9 + i * 0.46);
  w.fine(() => { for (const y of [TOP + 0.55, TOP + 1.1]) for (const k of sides) { w.tube('rusted', [[k * 2.05, y, -2], [k * 2.05, y, 2]], 0.025, 5); w.tube('rusted', [[-2.05, y, k * 2], [2.05, y, k * 2]], 0.025, 5); } for (const a of sides) for (const b of [-2, 0, 2]) w.tube('rusted', [[a * 2.05, TOP, b], [a * 2.05, TOP + 1.12, b]], 0.03, 5);
    for (const u of [-0.24, 0.24]) beam(w, 'timber', [2.95 + u, 0.3, 2.9], [1.75 + u, TOP, 1.75], 0.06); for (let i = 1; i < 46; i++) { const t = i / 46; w.box('timber', 0.46, 0.04, 0.05, 2.95 - 1.2 * t, 0.3 + (TOP - 0.3) * t, 2.93 - 1.15 * t); } });
  await breathe();
  // the two wheels, and the ropes: down the shaft on one side, back to the engine on the other
  for (const k of sides) { const x = k * 0.62, y = TOP + 1.5; one(w, 'sheave', { x, y, z: -0.2, turn: { rx: k * 0.3 }, seen: 'tin' });
    for (const q of sides) { beam(w, 'timber', [x + q * 0.3, TOP, -1.3], [x + q * 0.3, y - 0.1, -0.2], 0.16); beam(w, 'timber', [x + q * 0.3, TOP, 0.9], [x + q * 0.3, y - 0.1, -0.2], 0.16); }
    w.tube('black', [[x, y, -0.2 + WHEEL], [x, k > 0 ? 2.9 : 0, 0.6]], 0.025, 4); w.tube('black', [[x, y + WHEEL * 0.86, -0.2 - WHEEL * 0.5], [x, engine + 2.95, -19.4]], 0.025, 4); }
  await breathe();
  // a small tin roof over them, open to the sides
  for (const f of sides) w.at(0, TOP + 3.35, 0, f > 0 ? 0 : PI, () => { for (let i = 0; i < 4; i++) w.at(-1.62 + i * 1.08, 0.75, 0, { rx: PI / 2 + 0.3 }, () => tin(w, i === 2 ? 'rusted' : 'zinc', 1.12, 2.4, 0, 0, i % 2 * 0.02)); }); for (const a of sides) { beam(w, 'timber', [a * 2.0, TOP + 4.05, 0], [-a * 0.0 + a * 0.1, TOP + 4.05, 0], 0.14); for (const b of sides) beam(w, 'timber', [a * 2.0, TOP, b * 1.95], [a * 2.0, TOP + 3.45, b * 1.95], 0.17); for (const b of sides) beam(w, 'timber', [a * 2.0, TOP + 3.4, b * 1.95], [a * 2.0, TOP + 4.05, 0], 0.12); }
  await breathe();
  one(w, 'cage', { x: 0.62, y: 0.7, z: 0.6, paint: 'rusted', seen: 'tin' });
  // the lamp that is still lit: under the little roof, between the wheels
  w.tube('black', [[0, TOP + 4.0, 0.9], [0, TOP + 3.3, 0.9]], 0.02, 4); w.cyl('black', 0.34, 0.06, 0.2, 0, TOP + 3.12, 0.9, { seg: 14 }); w.fine(() => w.ball('bulb', 0.16, 0, TOP + 3.02, 0.9, 1)); w.afar(() => w.ball('bulb', 0.42, 0, TOP + 3.02, 0.9, 0));
}
export const LAMP = [0, TOP + 2.6, 1.6];

// ---- a tin shed: ridge along x, its long front to +z. gap: [x0, x1, height] a doorway in the front; lit: a window in the front with a light behind it ----
export async function shed(w, W, D, H, rise, { gap = null, lit = null, seed = 1, paint = 'zinc', low = 0, breathe = async () => {} } = {}) {
  const r = rnd(seed), one = 0.9, wall = (long, turn, off, front) => w.at(0, 0, 0, turn, () => { const n = Math.round(long / one), s = long / n; for (let i = 0; i < n; i++) { const x = -long / 2 + (i + 0.5) * s, what = r() < 0.22 ? 'rusted' : paint, foot = front && gap && x > gap[0] && x < gap[1] ? gap[2] : low; if (foot < H - 0.1) tin(w, what, s + 0.05, H - foot, x, foot, off + 0.018 * (i % 2)); } });
  wall(W, 0, D / 2, true); await breathe(); wall(W, PI, D / 2, false); await breathe(); wall(D, PI / 2, W / 2, false); wall(D, -PI / 2, W / 2, false); await breathe();
  for (const k of sides) w.side('old grey', [[-D / 2, 0], [D / 2, 0], [0, rise]], 0.05, k * (W / 2 - 0.02), H - 0.02, 0, { ry: PI / 2 });
  const run = D / 2 + 0.45, up = rise / (D / 2), long = run * Math.hypot(1, up), lean = -(PI / 2 - Math.atan(up)), n = Math.round((W + 0.7) / one), s = (W + 0.7) / n; for (const t of [0, PI]) { w.at(0, 0, 0, t, () => { for (let i = 0; i < n; i++) { const lost = r() < 0.04; if (!lost) w.at(-W / 2 - 0.35 + (i + 0.5) * s, H + 0.05 - 0.45 * up, run, { rx: lean }, () => tin(w, r() < 0.28 ? 'rusted' : paint, s + 0.05, long + 0.04, 0, 0, 0.018 * (i % 2))); } }); await breathe(); } w.cyl('rusted', 0.09, 0.09, W + 0.75, 0, H + rise + 0.07, 0, { axis: 'x', seg: 6 });
  for (const a of sides) for (const b of sides) w.box('timber', 0.16, H - low, 0.16, a * (W / 2 - 0.05), low, b * (D / 2 - 0.05));
  if (gap) { const [a, b, h] = gap; w.sky = 0.25; w.box('black', b - a + 0.6, h, 0.05, (a + b) / 2, low, D / 2 - 1.6); w.sky = 1; for (const x of [a, b]) w.box('timber', 0.16, h - low, 0.2, x, low, D / 2); w.box('timber', b - a + 0.3, 0.2, 0.22, (a + b) / 2, h - 0.1, D / 2); }
  if (lit !== null) { const y = 1.35, z = D / 2 + 0.05; w.box('bulb/mustard/0.05', 1.1, 0.95, 0.03, lit, y, z); w.box('timber', 1.34, 0.12, 0.09, lit, y - 0.12, z); w.box('timber', 1.34, 0.12, 0.09, lit, y + 0.95, z); w.fine(() => { for (const x of [-0.61, 0, 0.61]) w.box('timber', x ? 0.12 : 0.06, 0.95, 0.08, lit + x, y, z); w.box('timber', 1.1, 0.05, 0.08, lit, y + 0.45, z); }); }
}
export async function hoist(w, g, breathe = async () => {}) { const W = 9.9, D = 7.2, ys = sides.flatMap((a) => sides.map((b) => g(a * W / 2, b * D / 2))), low = Math.min(...ys) - 0.3, top = Math.max(...ys) + 0.15; w.box('concrete', W + 0.5, top - low, D + 0.5, 0, low, 0);
  await within(w, 0, top, 0, 0, async () => { await shed(w, W, D, 3.6, 1.9, { breathe, seed: 11, gap: [-4.3, -1.8, 2.7], lit: 2.9 }); w.box('black', 1.7, 0.7, 0.06, 0, 2.62, D / 2 + 0.05); w.cyl('rusted', 0.33, 0.3, 7.2, -3.2, 1.2, -D / 2 - 0.55, { seg: 14 }); w.cyl('black', 0.36, 0.36, 0.14, -3.2, 8.4, -D / 2 - 0.55, { seg: 14 }); w.fine(() => { for (const x of [-4.5, -1.9]) w.tube('grey', [[-3.2, 7.4, -D / 2 - 0.55], [x, 4.9, -1]], 0.012, 3); }); one(w, 'receiver', { x: 2.4, y: 0.1, z: -D / 2 - 1.15, turn: PI, paint: 'old cream', seen: 'cream' }); for (const x of [1.5, 3.3]) w.box('concrete', 0.4, 0.5, 1.5, x, -0.35, -D / 2 - 1.15); }); return top; }

// ---- the bin: planks on tall legs over the line, its floor sloped to a chute over the carts ----
export const BIN = { w: 6.4, d: 4.2, foot: 5.6, high: 3.1 };
export async function bin(w, g, over, breathe = async () => {}) { const { w: W, d: D, foot, high } = BIN, F = over + foot, T = F + high; for (const x of [-2.9, 0, 2.9]) for (const z of sides) { leg(w, g, x, z * 1.95, [x, T + 0.1, z * 1.95], 0.3); if (x) { w.fine(() => beam(w, 'timber', [0, F - 0.2, z * 1.95], [x, over + 0.7, z * 1.95], 0.16, 0.1)); } }
  for (const y of [F - 0.15, T - 0.1]) { for (const z of sides) w.box('timber', W + 0.3, 0.26, 0.22, 0, y, z * 1.95); for (const x of [-2.9, 0, 2.9]) w.box('timber', 0.22, 0.26, D + 0.2, x, y, 0); }
  await breathe(); const r = rnd(5); for (let i = 0; i < 9; i++) { const y = F + 0.1 + i * 0.335; for (const k of sides) { const u = (r() - 0.5) * 0.06, v = (r() - 0.5) * 0.06, m = y + 0.155; if (!(k > 0 && i === 6)) for (const h of sides) beam(w, 'timber', [u + (h < 0 ? -W / 2 : 0.004), m, k * (D / 2 - 0.2)], [u + (h < 0 ? -0.004 : W / 2), m, k * (D / 2 - 0.2)], 0.31, 0.07); beam(w, 'timber', [k * W / 2, m, v - D / 2 + 0.2], [k * W / 2, m, v + D / 2 - 0.2], 0.07, 0.31); } }
  await breathe(); w.box('timber', W, 0.12, D - 0.4, 0, F + 0.05, 0); w.plate('gravel', [[-3.1, T - 0.9, -1.8], [3.1, T - 1.6, -1.8], [3.1, T - 1.6, 1.8], [-3.1, T - 0.9, 1.8]], 0.3); for (const x of [-1.5, 1.5]) { w.plate('rusted', [[x - 0.55, F, -0.7], [x + 0.55, F, -0.7], [x + 0.45, F - 1.15, 0.35], [x - 0.45, F - 1.15, 0.35]], 0.05); w.fine(() => { for (const k of sides) w.side('rusted', [[0.7, 0], [-0.35, -1.15], [-0.35, -0.8], [0.7, 0.35]], 0.04, x + k * 0.52, F, 0, { ry: PI / 2 }); w.tube('rusted', [[x + 0.7, F + 0.2, D / 2], [x + 0.7, F - 0.9, D / 2 + 0.7]], 0.03, 5); }); }
  w.at(0, T - 2.05, D / 2 + 0.05, 0, () => { one(w, 'patience', { size: [5.2 / 5.4, 1, 1], seen: 'cream' }); }); return T; }

// a deck on legs, two rails on it, for carts pushed by hand
export async function gangway(w, g, a, b, breathe = async () => {}) { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), ux = (b[0] - a[0]) / L, uz = (b[2] - a[2]) / L, n = Math.max(1, Math.round(L / 3.6)), at = (t, u, y) => [a[0] + (b[0] - a[0]) * t - uz * u, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t + ux * u];
  for (let k = 0; k <= n; k++) { const t = Math.min(0.98, Math.max(0.02, k / n)); for (const u of sides) { const p = at(t, u * 0.8, -0.1), x = p[0] - uz * u * 0.5, z = p[2] + ux * u * 0.5; beam(w, 'timber', p, [x, g(x, z) - 0.4, z], 0.2); } const p = at(t, -0.95, -0.12), q = at(t, 0.95, -0.12); beam(w, 'timber', p, q, 0.22); const y = (g(p[0], p[2]) - p[1]) * 0.62; if (k < n && y < -1.5) for (const u of sides) beam(w, 'timber', at(t, u * 0.85, -0.2), [...((v) => [v[0], v[1] + y, v[2]])(at((k + 1) / n, u * 1.05, -0.1))], 0.12, 0.07); }
  await breathe(); for (const u of [-0.55, 0.55]) beam(w, 'timber', at(0, u, -0.02), at(1, u, -0.02), 0.2); const m = Math.round(L / 0.33); w.fine(() => { for (let i = 0; i < m; i++) { const t = (i + 0.5) / m; beam(w, 'timber', at(t, -1.02, 0.09), at(t, 1.02, 0.09), 0.05, 0.27); } for (const u of [-0.28, 0.28]) beam(w, 'rusted', at(0, u, 0.15), at(1, u, 0.15), 0.05, 0.07); for (const h of [0.6, 1.1]) w.tube('timber', [at(0, 0.98, h), at(1, 0.98, h)], 0.035, 4); for (let k = 0; k <= n; k++) beam(w, 'timber', at(k / n, 0.98, 0), at(k / n, 0.98, 1.15), 0.08); }); w.afar(() => beam(w, 'timber', at(0, 0, 0.1), at(1, 0, 0.1), 0.1, 2)); }

// what came up and was tipped: a heap that runs down from where it was tipped until it meets the land, gullied, the large stones rolled to its foot
export function heapOf(w, g, top, flat, r, seed = 1) { const N = 96, R = 26, a = seed * 1.7, pos = [], ix = [], P = [], rough = (x, z) => 0.16 * Math.sin(x * 0.9 + a) * Math.cos(z * 1.1) + 0.09 * Math.sin(x * 2.3 + z * 1.7 + a) + 0.05 * Math.sin(z * 4.1 - x * 3.3);
  for (let j = 0; j <= R; j++) for (let i = 0; i <= N; i++) { const t = i / N * 2 * PI, u = j / R, wob = 1 + 0.09 * Math.sin(3 * t + a) + 0.05 * Math.sin(7 * t + 2 * a), x = Math.cos(t) * r * u, z = Math.sin(t) * r * u, down = Math.max(0, r * u - flat * wob), gully = Math.min(1, down / 4) * (0.30 * Math.abs(Math.sin(8 * t + 1.3 * Math.sin(3 * t + a))) + 0.16 * Math.abs(Math.sin(19 * t + a + 0.2 * down))), y = top - 0.74 * down * (1 + 0.05 * Math.sin(11 * t + 3 * a)) - gully + rough(x, z), land = g(x, z); pos.push(x, Math.max(land - 4, y), z); if (y > land - 0.3 && y < land + 2.5 && i % 2 === 0) P.push([x, y, z, land]); else if (y > land && (i * 7 + j * 13) % 41 === 0) P.push([x, y, z, land]); if (i < N && j < R) { const p = j * (N + 1) + i, q = p + N + 1; ix.push(p, p + 1, q, p + 1, q + 1, q); } }
  const n = rnd(seed + 60); w.fine(() => { for (const [x, y, z, land] of P) if (n() < 0.62) { const s = 0.5 + 2.6 * n() ** 3; one(w, 'pebble', { x: x + n() - 0.5, y: Math.max(y, land) - 0.05 * s, z: z + n() - 0.5, turn: { ry: n() * 6.28, rx: (n() - 0.5) * 0.8 }, size: [s, s * (0.7 + 0.5 * n()), s * (0.8 + 0.5 * n())], seen: 'grey' }); } });
  const q = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(ix); q.computeVertexNormals(); return w.put('gravel', q); }
