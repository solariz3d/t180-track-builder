// app/home/world/outside/hidden_line.js: THE ROADS OF THE HIDDEN CANYON, a side canyon south-west of the ring that no sign names. One road goes in, from wall to wall; a prow of rock splits
// it; three arms get thinner and dirtier the farther in, and each ends at one thing worth the drive (areas/hidden_canyon/ends.js). Off the first stretch hang four small
// loops with level lots staked out beside them (areas/hidden_canyon/lots.js). network.js takes HIDDEN into its ROADS. Pure.
//
//   HIDDEN   roads as in network.js. The road in is laid with heights of its own and the land is dug for it; all the others lie on the canyon's floor as it is
//   ENDS     { pool, shed, dish }: { x, z, heading }   where each arm's thing stands; heading: a bearing, toward the driver who comes
//   LOTS     [{ n, loop, x, z, heading, w, d }]   n its number; w across the front, d deep; heading: a bearing, from the lot's middle to its loop
import { layRoad } from './roadline.js';
import { ringAt } from './ring_line.js';
import { roadWide } from './widths.js';

const flat = (corners) => layRoad({ corners, heights: [[0, 0], ['end', 0]] }).p;   // only where it goes: its heights are the ground's
// the place on a line nearest to one, so that a road begins on another's middle
const on = (line, [x, z]) => { let best = null, far = Infinity; for (let i = 1; i < line.length; i++) { const [a, b] = line[i - 1], [c, d] = line[i], l = (c - a) ** 2 + (d - b) ** 2, t = Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / l)), q = [a + (c - a) * t, b + (d - b) * t], m = Math.hypot(q[0] - x, q[1] - z); if (m < far) { far = m; best = q; } } return best; };

// the road in: a toe of rock by the ring turns it first, so nothing shows from outside; then the rubble at the south wall's foot, then the north wall's, and it runs out at the prow: left or right?
const IN = layRoad({
  corners: [ringAt(-26), [1447.4, -707.3, 64], [1568, -625, 60], [1662, -751, 70], [1854, -688, 75], [1928, -832, 200], [2029.6, -930.4]],
  heights: [[0, 7.25], [57, 5.6, 40], [132, 4.6, 60], [272, 3.6, 70], [357, 7.2, 80], [437, 4.6, 60], [522, 7, 80], [607, 4, 70], [752, 4.2, 40], ['end', 4.5]],
});
// round the prow's foot, from one side of it to the other; the tar gives out a little way up each
const FORK = flat([[2040, -1130], [1990, -985, 50], [2082, -858, 45], [2205, -907]]);
const WEST = flat([[2190, -901], [2295, -988, 45], [2392, -880, 40], [2476, -1028]]);
const NORTH = flat([on(WEST, [2424, -936]), [2452, -858, 40], [2510, -790, 45], [2590, -782]]);
const SOUTH = flat([[2036, -1118.4], [2066, -1200, 45], [2010, -1280, 36], [2032, -1352, 34], [2012, -1406]]);
const loop = (first, corners, last) => flat([first, ...corners, last]);
const LOOPS = [
  { name: 'canyon, first loop', kind: 'paved', w: 6, p: loop(on(IN.p, [1608, -678]), [[1652, -612, 22], [1726, -662, 22]], on(IN.p, [1738, -722])) },
  { name: 'canyon, second loop', kind: 'paved', w: 6, p: loop(on(IN.p, [1764, -716]), [[1773, -771, 20], [1848, -795, 20]], on(IN.p, [1884, -770])) },
  { name: 'canyon, third loop', kind: 'dirt', w: 5, p: loop(on(IN.p, [1912, -811]), [[1962, -776, 22], [2066, -800, 24]], on(FORK, [2083, -869])) },
  { name: 'canyon, fourth loop', kind: 'dirt', w: 5, p: loop(on(IN.p, [1958, -861]), [[1926, -893, 18], [1946, -976, 20]], on(FORK, [1997, -1007])) },
];
export const HIDDEN = [
  { name: 'the hidden canyon', kind: 'paved', w: roadWide(7), shoulder: 0.5, gravel: 1, dark: 430, ...IN },   // dark: a number is where its lamps end, m
  { name: 'canyon, the fork', kind: 'paved', w: 6, dark: true, p: FORK },
  { name: 'canyon, west arm', kind: 'dirt', w: 5.5, dark: true, p: WEST },
  { name: 'canyon, north arm', kind: 'dirt', w: 5, dark: true, p: NORTH },
  { name: 'canyon, south arm', kind: 'dirt', w: 5, dark: true, p: SOUTH },
  ...LOOPS.map((r) => ({ ...r, dark: true })),
];

const bearing = (dx, dz) => Math.atan2(dz, dx) * 180 / Math.PI;
export const ENDS = {
  pool: { x: 2001, z: -1434, heading: bearing(9, 32) },
  shed: { x: 2489, z: -1049, heading: bearing(-0.533, 0.846) },
  dish: { x: 2617, z: -774, heading: 180 },
};

// ---- the lots: beside a loop, their fronts 4 m off it ----
const W = 22, D = 28, SETBACK = 4;
const beside = (n, name, s, side) => { const r = LOOPS.find((q) => q.name === name), p = r.p; let i = 1, run = 0; for (; i < p.length - 1; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (run + l >= s) break; run += l; }
  const a = p[Math.max(0, i - 3)], b = p[Math.min(p.length - 1, i + 3)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * side, nz = (b[0] - a[0]) / l * side, o = r.w / 2 + SETBACK + D / 2; return { n, loop: name, x: p[i][0] + nx * o, z: p[i][1] + nz * o, heading: bearing(-nx, -nz), w: W, d: D }; };
// each stood where the floor is level to a metre and a half and clear of every road: [loop, metres along it, side]
const PLACED = [['canyon, first loop', 24, 1], ['canyon, first loop', 55, 1], ['canyon, first loop', 39, -1], ['canyon, first loop', 142, -1], ['canyon, second loop', 24, -1], ['canyon, second loop', 95, 1], ['canyon, second loop', 159, -1],
  ['canyon, third loop', 24, -1], ['canyon, third loop', 80, -1], ['canyon, third loop', 135, -1], ['canyon, fourth loop', 64, 1], ['canyon, fourth loop', 152, 1]];
export const LOTS = PLACED.map(([name, s, side], i) => beside(i + 1, name, s, side));
