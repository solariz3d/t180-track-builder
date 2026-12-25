// app/home/world/areas/town_streets/house.js: A MINER'S HOUSE of about 1905 behind the main street: one floor of painted boards on a stone foot, a porch to the street, a low roof, a yard with a picket fence, a shed
// and a privy by the lane. Drawn from photographs of small houses in Tonopah. Nobody walks in.
//
//   house(big, small, o)     big, small and the frame: as hotel.js, the middle of the lot's front edge on the ground, +z to the street. The lot is 20 m wide and 40 deep. What may change from lot to lot, o:
//     paint, trim, door      what the boards, the corners and frames, and the door wear (../stops/parts.js)
//     roof                   'hip': four slopes and a small dormer; 'gable': two slopes, the gable to the street          roofing: what it wears
//     porch                  'wide': right across the front; 'small': over the door alone
//     flip                   true: the house and its yard the other way about, left for right          seed: which windows are lit, how the wood lies
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { rng } from '../aqueduct/mesh.js';
import { both, wall, panes } from './hotel.js';

const PI = Math.PI, W = 9.6, D = 9.2, FRONT = -7.2, FLOOR = 0.6, WALL = 2.9, EAVE = 0.55;   // m: the house, how far back from the lot's edge it stands, its floor, its walls, how far the roof stands out
const LOT = 9.7, BACK = -38.5;   // m: half the fenced yard's width, its far end

// the laps of the boards: a thin edge every so often, stopping at each window and door
function boards(w, wears, x0, x1, y0, y1, holes) { w.fine(() => { for (let y = y0; y < y1 - 0.05; y += 0.19) { const edge = [x0, ...holes.filter(([, v, , b]) => v < y + 0.03 && v + b > y).sort((p, q) => p[0] - q[0]).flatMap(([x, , a]) => [x - a / 2, x + a / 2]), x1];
  for (let k = 0; k < edge.length; k += 2) if (edge[k + 1] - edge[k] > 0.05) w.box(wears, edge[k + 1] - edge[k], 0.035, 0.05, (edge[k] + edge[k + 1]) / 2, y, 0.005); } }); }
// a roof of four slopes over a rectangle of 2a by 2b (b along z), its ridge 2r long
function hip(w, wears, a, b, y0, y1, r, z) { const A = [-a, y0, z + b], B = [a, y0, z + b], C = [a, y0, z - b], E = [-a, y0, z - b], P = [0, y1, z + r], Q = [0, y1, z - r], tri = [A, B, P, B, C, Q, B, Q, P, C, E, Q, E, A, P, E, P, Q, B, A, C, A, E, C];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat(), 3)); g.computeVertexNormals(); w.put(wears, g);
  // the courses it is laid in
  w.fine(() => { const at = (t, p, q) => p.map((v, i) => v + (q[i] - v) * t + (i === 1 ? 0.02 : 0)); for (let t = 0.02; t < 0.95; t += 0.13) for (const [p, q, m, n] of [[A, B, P, P], [C, E, Q, Q], [B, C, P, Q], [E, A, Q, P]]) w.tube(wears, [at(t, p, m), at(t, q, n)], 0.022, 4); }); }

export function house(big, small = big, { paint = 'cream', trim = 'white', door = 'green', roof = 'hip', roofing = 'tin', porch = 'wide', flip = false, seed = 1 } = {}) {
  const w = both(big, small), r = rng(seed * 7919), k = flip ? -1 : 1, X = -1.6 * k, top = FLOOR + WALL, mid = FRONT - D / 2, lamp = Array.from({ length: 12 }, () => r() < 0.4), shade = Array.from({ length: 12 }, () => (r() < 0.5 ? 0 : 0.4));
  const look = (n) => ({ lit: (i) => lamp[n + i], blind: (i) => shade[n + i], sash: trim, sill: trim, deep: 0.12 });
  // a wall of the house: boards, corner boards, windows with a frame round them, a foot of stone; `way` a hole for a door, which is not a window
  const face = (half, windows, n, way = []) => { const holes = [...windows, ...way]; wall(w, paint, -half, half, FLOOR, top, holes, 0.16); boards(w, paint, -half, half, FLOOR + 0.1, top, holes); panes(w, windows, look(n)); w.box('concrete', 2 * half + 0.06, FLOOR + 0.5, 0.2, 0, -0.5, -0.07);
    for (const e of [-1, 1]) w.box(trim, 0.14, WALL, 0.05, e * (half - 0.07), FLOOR, 0.015); w.box(trim, 2 * half, 0.2, 0.05, 0, top - 0.2, 0.015); w.fine(() => { for (const [x, y, a, b] of holes) { for (const e of [-1, 1]) w.box(trim, 0.11, b + 0.1, 0.05, x + e * (a / 2 + 0.05), y, 0.02); w.box(trim, a + 0.4, 0.15, 0.08, x, y + b, 0.03); } }); };
  const win = (x) => [x, FLOOR + 0.8, 0.95, 1.6], entry = [0, FLOOR, 1.0, 2.15];

  w.at(X, 0, 0, 0, () => {
    w.at(0, 0, FRONT, 0, () => { face(W / 2, [win(-3), win(3)], 0, [entry]); w.box(door, 0.96, 2.12, 0.06, 0, FLOOR, -0.09); w.fine(() => { w.box('glasspane', 0.6, 0.8, 0.02, 0, FLOOR + 1.15, -0.05); w.ball('ochre', 0.045, 0.36, FLOOR + 1.0, -0.03, 1); }); w.ball('bulb', 0.08, 0.75, FLOOR + 2.1, 0.12, 1); });
    w.at(W / 2, 0, mid, PI / 2, () => face(D / 2, [win(-2.4), win(2.2)], 2)); w.at(-W / 2, 0, mid, -PI / 2, () => face(D / 2, [win(-2.2), win(2.4)], 4));
    w.at(0, 0, FRONT - D, PI, () => face(W / 2, [win(-3)], 6));
    // the kitchen at the back under a roof of its own, with the back door and its steps
    w.at(1.2 * k, 0, FRONT - D - 1.4, 0, () => { const kh = 2.35; w.box(paint, 5.4, kh, 2.8, 0, FLOOR, 0); w.box('concrete', 5.46, FLOOR + 0.5, 2.86, 0, -0.5, 0); w.plate(roofing, [[-3, top - 0.1, 1.4], [3, top - 0.1, 1.4], [3, FLOOR + kh - 0.05, -1.75], [-3, FLOOR + kh - 0.05, -1.75]], 0.08);
      w.at(0, 0, -1.4, PI, () => { w.box(trim, 1.15, 2.1, 0.05, -1.2, FLOOR, 0.01); w.box(door, 0.9, 2.0, 0.06, -1.2, FLOOR, 0.03); for (let i = 0; i < 3; i++) w.box('timber', 1.3, 0.06, 0.32, -1.2, FLOOR - 0.2 * (i + 1) + 0.12, 0.2 + i * 0.3); panes(w, [[1.2, FLOOR + 0.95, 0.9, 1.1]], { ...look(7), deep: -0.02 }); }); });
    // the roof
    if (roof === 'gable') { const rise = 2.5, a = W / 2, out = a + EAVE, low = top - rise * EAVE / a, z0 = FRONT + 0.45, z1 = FRONT - D - 0.35; for (const [z, e] of [[FRONT - 0.08, 1], [FRONT - D + 0.08, -1]]) { w.side(paint, [[-a, 0], [a, 0], [0, rise]], 0.16, 0, top, z); w.at(0, top, z + e * 0.08, e > 0 ? 0 : PI, () => { w.fine(() => { for (let y = 0.1; y < rise - 0.2; y += 0.19) w.box(paint, 2 * a * (1 - y / rise) - 0.1, 0.035, 0.05, 0, y, 0.005); }); w.box(trim, 0.8, 0.75, 0.06, 0, 0.75, 0.01); w.box('black', 0.62, 0.58, 0.07, 0, 0.83, 0.01); }); }
      for (const e of [-1, 1]) { w.plate(roofing, [[0, top + rise + 0.1, z0], [e * out, low + 0.1, z0], [e * out, low + 0.1, z1], [0, top + rise + 0.1, z1]], 0.1); w.fine(() => { for (let z = z0 - 0.3; z > z1; z -= 0.6) w.tube(roofing, [[0, top + rise + 0.12, z], [e * out, low + 0.12, z]], 0.025, 4); }); w.tube(trim, [[0, top + rise, z0 + 0.03], [e * out, low, z0 + 0.03]], 0.07, 4); } }
    else { w.box(trim, W + 2 * EAVE, 0.14, D + 2 * EAVE, 0, top - 0.04, mid); hip(w, roofing, W / 2 + EAVE + 0.06, D / 2 + EAVE + 0.06, top + 0.1, top + 2.35, 0.9, mid);
      w.at(0, top + 0.75, FRONT - 1.0, 0, () => { w.box(paint, 1.5, 1.05, 2.0, 0, 0, -1.0); w.side(paint, [[-0.75, 0], [0.75, 0], [0, 0.55]], 1.9, 0, 1.05, -0.95); for (const e of [-1, 1]) w.plate(roofing, [[0, 1.72, 0.22], [e * 1.0, 0.98, 0.22], [e * 1.0, 0.98, -2.4], [0, 1.72, -2.4]], 0.07); w.box(trim, 0.95, 0.95, 0.05, 0, 0.12, 0.01); w.box(lamp[9] ? 'glass' : 'glasspane', 0.72, 0.74, 0.05, 0, 0.22, 0.02); w.box(trim, 0.72, 0.05, 0.06, 0, 0.56, 0.03); }); }
    w.box('brick', 0.7, 2.6, 0.7, -2.6 * k, top + 0.6, mid - 1.6); w.box('concrete', 0.86, 0.1, 0.86, -2.6 * k, top + 3.2, mid - 1.6); w.cyl('black', 0.09, 0.09, 2.3, 2.6 * k, top + 0.2, FRONT - D - 0.6, { seg: 8 }); w.cyl('black', 0.17, 0.03, 0.16, 2.6 * k, top + 2.55, FRONT - D - 0.6, { seg: 8 });
    // the porch: a deck, posts, a rail, a roof lower than the house's, three steps on the way to the gate
    const half = porch === 'small' ? 1.7 : W / 2 + 0.1, deep = porch === 'small' ? 1.7 : 2.2, z = FRONT + deep, posts = porch === 'small' ? [-1.6, 1.6] : [-4.8, -2.9, -0.95, 0.95, 2.9, 4.8];
    w.box('timber', 2 * half, 0.1, deep, 0, FLOOR - 0.12, FRONT + deep / 2); w.box(trim, 2 * half, 0.2, 0.06, 0, FLOOR - 0.3, z - 0.03); w.fine(() => { for (let x = -half + 0.1; x < half; x += 0.24) w.box(trim, 0.09, 0.42, 0.03, x, -0.1, z - 0.1); });
    w.plate(roofing, [[-half - 0.3, top - 0.1, FRONT], [half + 0.3, top - 0.1, FRONT], [half + 0.3, top - 0.62, z + 0.35], [-half - 0.3, top - 0.62, z + 0.35]], 0.09, trim); w.box(trim, 2 * half + 0.1, 0.18, 0.12, 0, top - 0.8, z - 0.08);
    for (const x of posts) { w.box(trim, 0.13, WALL - 0.75, 0.13, x, FLOOR, z - 0.08); w.fine(() => { for (const e of [-1, 1]) if (Math.abs(x + e * 0.3) < half) w.tube(trim, [[x, top - 1.15, z - 0.08], [x + e * 0.32, top - 0.8, z - 0.08]], 0.035, 4); }); }
    w.fine(() => { for (let i = 0; i + 1 < posts.length; i++) { const a = posts[i], b = posts[i + 1]; if (a < 0 && b > 0) continue; for (const y of [0.12, 0.8]) w.box(trim, b - a, 0.06, 0.06, (a + b) / 2, FLOOR + y, z - 0.08); for (let x = a + 0.16; x < b - 0.08; x += 0.16) w.box(trim, 0.035, 0.66, 0.035, x, FLOOR + 0.14, z - 0.08); }
      for (const e of [-1, 1]) for (const y of [0.12, 0.8]) w.box(trim, 0.06, 0.06, deep - 0.1, e * (half - 0.1), FLOOR + y, FRONT + deep / 2); });
    for (let i = 0; i < 3; i++) w.box('timber', 1.7, 0.07, 0.34, 0, FLOOR - 0.17 * (i + 1), z + 0.16 + i * 0.3);
    if (porch !== 'small') w.fine(() => { w.at(-3.6 * k, FLOOR, FRONT + 1.0, 0.5 * k, () => { w.box('timber', 0.55, 0.05, 0.5, 0, 0.4, 0); w.box('timber', 0.55, 0.65, 0.04, 0, 0.45, -0.26, { rx: -0.2 }); for (const e of [-1, 1]) { w.box('timber', 0.05, 0.4, 0.05, e * 0.24, 0.04, 0.2); w.box('timber', 0.05, 0.6, 0.05, e * 0.24, 0.04, -0.2); w.box('timber', 0.05, 0.04, 0.95, e * 0.24, 0, 0); } }); });
    // a walk of old boards from the gate
    w.box('timber', 1.3, 0.04, -z - 1.6, 0, 0.0, (z + 1.0 - 0.3) / 2);
  });

  // the fence: pickets to the street with a gate left open, plain rails and posts down the sides
  const gate = 0.75, run = (a, b) => { const L = b - a; for (const y of [0.25, 0.75]) w.box(trim, L, 0.07, 0.035, (a + b) / 2, y, -0.55); w.fine(() => { for (let x = a + 0.06; x < b; x += 0.17) { w.box(trim, 0.085, 0.92 + 0.05 * r(), 0.025, x, 0.06, -0.515); } }); for (let x = a; x < b + 0.1; x += L / Math.max(1, Math.round(L / 2.4))) w.box(trim, 0.1, 1.12, 0.1, x, -0.1, -0.6); };
  run(-LOT, X - gate); run(X + gate, LOT); w.at(X - gate, 0, -0.55, 1.9, () => { for (const y of [0.25, 0.75]) w.box(trim, 2 * gate - 0.1, 0.07, 0.035, gate, y, 0); w.fine(() => { for (let x = 0.08; x < 2 * gate - 0.1; x += 0.17) w.box(trim, 0.085, 0.92, 0.025, x, 0.06, 0.03); }); });
  for (const e of [-1, 1]) { const n = 13, step = (-BACK - 0.6) / n; for (const y of [0.45, 0.95]) w.box('timber', 0.04, 0.12, -BACK - 0.6, e * LOT, y, (BACK - 0.6) / 2); w.fine(() => { for (let i = 0; i <= n; i++) w.box('timber', 0.11, 1.2 + 0.06 * r(), 0.11, e * LOT, -0.1, -0.6 - i * step, { rz: (r() - 0.5) * 0.08 }); }); }

  // the yard: a shed and the privy by the lane, a line between two posts with washing on it, wood for the stove; and from the mine an old ore car by the gate, planted with flowers
  w.at(6.4 * k, 0, -34, 0, () => { w.box('timber', 4.2, 2.3, 3.4, 0, -0.1, 0); w.plate('tin', [[-2.4, 2.75, 1.95], [2.4, 2.75, 1.95], [2.4, 2.15, -1.95], [-2.4, 2.15, -1.95]], 0.06); w.box('timber', 4.2, 0.5, 0.1, 0, 2.15, 1.65); w.box('brown', 1.5, 2.0, 0.06, -0.8, 0, 1.73); w.box('glasspane', 0.7, 0.5, 0.05, 1.2, 1.3, 1.72); });
  w.at(-7.4 * k, 0, -35.6, 0, () => { w.box('timber', 1.25, 2.2, 1.3, 0, -0.1, 0); w.plate('tin', [[-0.8, 2.45, 0.9], [0.8, 2.45, 0.9], [0.8, 2.08, -0.85], [-0.8, 2.08, -0.85]], 0.05); w.box('brown', 0.75, 1.85, 0.05, 0, 0.05, 0.67); w.fine(() => w.box('black', 0.2, 0.1, 0.02, 0, 1.6, 0.7)); });
  w.at(-4.6 * k, 0, -26, 0, () => { for (const e of [-1, 1]) { w.box('timber', 0.11, 2.1, 0.11, e * 3.1, -0.1, 0); w.box('timber', 0.08, 0.08, 1.1, e * 3.1, 1.9, 0); } w.fine(() => { for (const q of [-0.45, 0.45]) w.tube('straw', [[-3.1, 1.98, q], [0, 1.88, q], [3.1, 1.98, q]], 0.012, 4); [['white', 1.5, 1.25, -1.9], ['sky', 0.55, 0.8, -0.6], ['cream', 0.6, 0.85, 0.2], ['coral', 0.5, 0.6, 0.95], ['white', 1.1, 1.0, 2.0]].forEach(([s, a, b, x], i) => w.box(s, a, b, 0.02, x, 1.88 - b, i % 2 ? 0.45 : -0.45, { rx: 0.05 })); }); });
  w.at(X + (W / 2 + 0.55) * k, 0, mid - 1.5, 0, () => w.fine(() => { for (let j = 0; j < 5; j++) for (let i = 0; i < 14; i++) w.cyl(i % 3 ? 'timber' : 'trunk', 0.075, 0.07, 0.42 + 0.06 * r(), 0, 0.08 + j * 0.145, -1.1 + i * 0.16 + (j % 2) * 0.08, { axis: 'x', seg: 6 }); }));
  w.at(6.2 * k, 0, -3.4, 0.35 * k, () => { for (const e of [-1, 1]) w.box('black', 0.06, 0.08, 3.0, e * 0.32, 0.02, 0); w.side('tin', [[-0.5, 0.38], [0.5, 0.38], [0.62, 1.1], [-0.62, 1.1]], 1.5, 0, 0, 0); w.box('black', 1.32, 0.07, 1.6, 0, 1.06, 0); w.box('brown', 1.14, 0.05, 1.42, 0, 1.1, 0); for (const a of [-1, 1]) for (const e of [-1, 1]) w.cyl('black', 0.19, 0.19, 0.08, e * 0.34, 0.27, a * 0.45, { axis: 'x', seg: 12 });
    w.fine(() => { for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 0.95, z = (r() - 0.5) * 1.25, y = 1.2 + r() * 0.18; w.ball('leaf', 0.13, x, y - 0.03, z, 0); w.ball(['coral', 'mustard', 'white'][i % 3], 0.055, x + 0.04, y + 0.12, z, 0); } }); });
}
