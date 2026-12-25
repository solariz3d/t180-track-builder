// app/home/world/areas/town_streets/left.js: WHAT PEOPLE LEFT STANDING on the main street, close by only: chairs, barrels, sacks, a bicycle, a ladder, a flag, and the tar's old mended cracks.
//   left(small)      each thing in the frame of the lot it stands before (fronts.js onLot)
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';

import { word } from './things.js';
import { onLot } from './fronts.js';
import { bar } from './street.js';

const F = 0.16, none = { at(x, y, z, turn, fn) { fn(); return this; } };   // (onLot sets two pairs of hands down; here there is one)
const chair = (w, paint) => { for (const x of [-0.19, 0.19]) for (const z of [-0.19, 0.19]) w.box(paint, 0.04, 0.44, 0.04, x, 0, z); w.box(paint, 0.44, 0.04, 0.44, 0, 0.44, 0); for (const x of [-0.19, 0.19]) w.box(paint, 0.04, 0.48, 0.04, x, 0.46, -0.2); for (const y of [0.6, 0.72, 0.84]) w.box(paint, 0.4, 0.05, 0.02, 0, y, -0.2); };
const barrel = (w, x, z) => { w.cyl('timber', 0.24, 0.3, 0.43, x, F, z, { seg: 14 }); w.cyl('timber', 0.3, 0.24, 0.43, x, F + 0.43, z, { seg: 14 }); for (const [y, r] of [[0.12, 0.275], [0.36, 0.305], [0.5, 0.305], [0.74, 0.275]]) w.ring('black', r, 0.014, x, F + y, z, { rx: Math.PI / 2, seg: 18 }); };
const sack = (w, x, y, z, turn) => w.at(x, y, z, turn, () => w.put('straw', new THREE.IcosahedronGeometry(1, 2).scale(0.4, 0.13, 0.25).translate(0, 0.12, 0)));
const crate = (w, x, y, z, turn, s = 0.5) => w.at(x, y, z, turn, () => { w.box('timber', s, s * 0.7, s * 0.8, 0, 0, 0); for (const k of [-1, 1]) for (const h of [0.04, 0.27, 0.5]) w.box('straw', s + 0.03, s * 0.16, 0.02, 0, h * s, k * (s * 0.4 + 0.01)); });
function bicycle(w, paint) { const a = [-0.52, 0.34], b = [0.52, 0.34], c = [-0.06, 0.3], s = [-0.2, 0.82], h = [0.36, 0.84], P = ([x, y]) => [x, y, 0]; for (const [x, y] of [a, b]) { w.ring('black', 0.33, 0.018, x, y, 0, { seg: 26 }); for (let i = 0; i < 5; i++) w.tube('chrome', [[x + 0.32 * Math.cos(i * 0.63), y + 0.32 * Math.sin(i * 0.63), 0], [x - 0.32 * Math.cos(i * 0.63), y - 0.32 * Math.sin(i * 0.63), 0]], 0.003, 3); }
  for (const l of [[a, c, s, a], [c, h, s], [h, b]]) w.tube(paint, l.map(P), 0.016, 6); w.box('brown', 0.26, 0.05, 0.14, s[0], s[1] + 0.06, 0); w.tube(paint, [P(s), [s[0], s[1] + 0.08, 0]], 0.012, 5); w.tube('chrome', [P(h), [0.34, 0.98, 0], [0.24, 1, 0.24]], 0.011, 5); w.tube('chrome', [[0.34, 0.98, 0], [0.24, 1, -0.24]], 0.011, 5); w.ring('chrome', 0.09, 0.008, c[0], c[1], 0.03, { seg: 16 }); }
// a flag on a slanting pole, caught as it swings: stripes across a cloth that waves
function flag(w, x, y) { const a = [x, y, 0.1], b = [x, y + 1.15, 1.75], N = 10, L = 1.7, H = 1.05; w.tube('cream', [a, b], 0.022, 6); w.ball('chrome', 0.045, ...b, 1); for (let s = 0; s < 7; s++) { const tri = [], P = (i, k) => { const f = i / N, down = (s + k) / 7 * H; return new THREE.Vector3(x + 0.16 * Math.sin(f * 5.5 + 0.6) * (0.3 + f), y + 1.05 - down * 0.97 - f * L * 0.55 + 0.03 * Math.sin(f * 9), 1.62 - f * L * 0.72 - down * 0.12); };
    for (let i = 0; i < N; i++) for (const o of [[P(i, 0), P(i, 1), P(i + 1, 0), P(i + 1, 0), P(i, 1), P(i + 1, 1)]]) tri.push(...o, ...[...o].reverse()); const g = new THREE.BufferGeometry().setFromPoints(tri); g.computeVertexNormals(); w.put(s % 2 ? 'cream' : 'red', g); } }

export function left(w) {
  const on = (n, fn) => onLot(n, none, w, fn), put = (x, z, turn, fn, y = F) => w.at(x, y, z, turn, fn);
  on(1, () => { put(7.6, 0.9, 0.5, () => chair(w, 'white')); put(6.3, 0.85, -0.7, () => chair(w, 'red')); w.cyl('white', 0.36, 0.36, 0.03, 6.95, F + 0.7, 1.05, { seg: 18 }); w.cyl('black', 0.03, 0.03, 0.7, 6.95, F, 1.05, { seg: 8 }); w.cyl('enamel', 0.035, 0.04, 0.09, 6.85, F + 0.73, 1.0, { seg: 10 });
    put(0.3, 0.3, 0, () => { w.box('redgloss', 0.46, 0.95, 0.4, 0, 0, 0); w.box('glasspane', 0.36, 0.34, 0.02, 0, 0.5, 0.2); w.box('cream', 0.4, 0.1, 0.02, 0, 0.12, 0.2); }); });
  on(2, () => { barrel(w, 8.6, 0.45); barrel(w, 7.95, 0.5); crate(w, 1.0, F, 0.5, 0.2); crate(w, 0.95, F + 0.36, 0.48, -0.15, 0.44); crate(w, 0.3, F, 0.45, -0.1); put(-1.1, 0.12, { rx: -0.16, rz: 0.05 }, () => { w.cyl('timber', 0.014, 0.014, 1.4, 0, 0.12, 0, { seg: 6 }); w.box('straw', 0.3, 0.26, 0.07, 0, -0.02, 0); }); });
  on(4, () => { for (const [x, y, z, t] of [[-4.3, 0, 0.5, 0.1], [-4.35, 0.2, 0.5, -0.1], [-4.2, 0.4, 0.48, 0.2], [-5.1, 0, 0.5, 0.3], [-5.0, 0.2, 0.52, 0]]) sack(w, x, F + y, z, t); barrel(w, -7.6, 0.5); });
  on(9, () => { put(-7.2, 0.42, { rx: -0.3 }, () => chair(w, 'brown')); put(-1.2, 0.6, 0.4, () => chair(w, 'brown')); barrel(w, -8.6, 0.45); put(6.4, 0.55, 0.12, () => w.at(0, 0, 0, { rx: -0.13 }, () => bicycle(w, 'teal'))); put(3.0, 1.55, Math.PI / 2 - 0.25, () => { for (const s of [-1, 1]) w.at(0, 0, 0, s > 0 ? 0 : Math.PI, () => w.at(0, 0, 0.22, { rx: -0.2 }, () => { w.box('brown', 0.6, 1, 0.025, 0, 0, 0); w.box('black', 0.5, 0.78, 0.01, 0, 0.14, 0.015); word(w, 'cream', 'EAT', 0.2, 0.6, 0.025); word(w, 'cream', 'HERE', 0.15, 0.3, 0.025); })); }); });
  on(10, () => { for (const s of [-0.2, 0.2]) w.tube('straw', [[4.6 + s, F, 1.15], [4.6 + s, 4.6, 0.12]], 0.028, 5); for (let i = 1; i < 13; i++) { const f = i / 13; w.tube('straw', [[4.4, F + 4.44 * f, 1.15 - 1.03 * f], [4.8, F + 4.44 * f, 1.15 - 1.03 * f]], 0.017, 5); } for (const [x, c] of [[5.4, 'cream'], [5.62, 'red']]) w.cyl(c, 0.09, 0.09, 0.2, x, F, 0.7 + 0.1 * (x - 5), { seg: 12 }); });
  on(12, () => { flag(w, -5.4, 3.75); crate(w, -8.4, F, 0.5, 0.1); crate(w, -8.5, F + 0.36, 0.5, 0.4, 0.36); });
  on(15, () => { for (const [x, y, t] of [[7.6, 0, 0.1], [7.5, 0.2, -0.15], [6.8, 0, 0.2]]) sack(w, x, F + y, 0.55, t); barrel(w, 3.0, 0.5); });
  // cracks filled with fresh tar, running where they like
  for (let c = 0; c < 15; c++) { let s = -6 + 12 * Math.abs(Math.sin(c * 2.7)), d = -4 + c * 13.2, a = c % 3 ? 0.2 + 0.5 * Math.sin(c * 5) : 1.4; for (let i = 0; i < 9; i++) { const t = a + 0.7 * Math.sin(c * 3.3 + i * 2.1), L = 0.7 + 0.6 * Math.abs(Math.sin(i * 4.7 + c)), q = [s + L * Math.cos(t), d + L * Math.sin(t)]; if (Math.abs(q[0]) > 8.4) break; bar(w, 'black', [s, d], q, 0.045 + 0.03 * Math.abs(Math.sin(i * 1.9)), 0.006, 0.058); [s, d] = q; } }
}
