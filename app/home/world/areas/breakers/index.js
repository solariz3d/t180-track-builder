// app/home/world/areas/breakers/index.js: THE BREAKER'S YARD, in the sandy pocket between the straight to the east climb and the climb itself, a minute before the drift track: where the drifters' cars come from, and where they end.
// The straight runs by four metres higher, so one looks down into it: shells stacked in rows, a crane with one more on its magnet over the lane, and past the crane the wash that has been taking the tyres for thirty years.
// Its fence is doors. An old racer stands on a pole by the gate, and the lorry that will not run again has a painting on its box.
// Own +z looks at the straight, own +x is to the right seen from there. One pulls in before the gate (x 0 to 24, z 40 to 58), and can drive in under the hanging car and turn at the lane's end. No ground is cut for it.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { vec3 } from '../../../../vendor/three/build/three.tsl.js';
import { raise, put, heap, sees, rnd, old, word, under, mark, prints } from '../../props/index.js';
import { yardOf, yardMesh } from '../../hub/roads_yards.js';
import { ROADS } from '../../outside/network.js';
import { toWorld, yawOf } from '../plan.js';
import { hulk, pressed, door, HULKS, BODY, FLAT, DOOR, cabinHigh } from './hulks.js';

const PI = Math.PI, sides = [-1, 1], PAINTS = ['sky', 'coral', 'cream', 'mustard', 'teal', 'rusted'];
export const AT = {
  gate: { x: 14, z: 36, wide: 9 }, crane: { x: -0.5, z: -5, turn: 1.22 }, hook: { x: 15.5, z: 1, y: 7.4 }, lorry: { x: 37, z: 35.5 }, racer: { x: 22.5, z: 39 }, office: { x: 26, z: 26.5 },
  // rows of shells side by side, noses to +z: where the row begins, how many stand in it, the least and most in a stack
  rows: [{ x: 27, z: -15, n: 10, low: 4, high: 7 }, { x: 27, z: 4, n: 10, low: 2, high: 6 }, { x: 34.5, z: 21, n: 5, low: 2, high: 3 }], pitch: 2.25,
  flats: [[4.5, -19, 9], [7.4, -19.4, 11], [10.4, -19, 6]], tyres: { x: -12, z: 15 },
};

// ---- the floor: trodden earth from the straight in through the gate and round every row, darker than the desert, with the lanes the wheels keep to (hub/roads_yards.js); and what thirty years of taking cars
// apart leave on it: oil where each stack drained, drips along the way to the crane, small parts nobody picked up, and dry grass where no wheel goes, at the foot of things ----
const FLOOR = { on: 'to the east climb', earth: true, old: 0, fresh: 0, islands: [],
  out: [[-1, 66], [-5, 55], [-5.5, 45], [-4, 37], [-6.5, 30], [-6, 22], [-5.2, 12], [-8, 3], [-8.5, -7], [-5, -17], [1, -25.5], [13, -28], [26, -23.5], [42, -22.5], [52.6, -18], [55, -4], [54.4, 10], [53.4, 24], [50, 33], [42, 38.5], [33, 42], [29.4, 48], [30, 57], [33, 66], [16, 68]],
  tracks: [[[10.6, 66], [11.6, 50], [12, 36], [11.8, 24], [12.4, 10], [10.8, -3], [10.6, -12], [14.6, -17.4], [19.4, -13], [18.2, -3], [16.8, 8], [16.4, 22], [16.4, 36], [17.4, 50], [20.4, 66]], [[21.6, -4.4], [32, -4.2], [46, -4.4], [52, -5.8], [46, -7.4], [32, -7.6], [21.6, -7]], [[25.4, 14], [36, 13.8], [48, 13.4], [51.8, 12.2], [47, 10.9], [36, 11.1], [25.4, 11.6]]] };
const SOIL = { x: 23, z: 7, r: 53, colour: [0.27, 0.165, 0.108] };   // whole to about two thirds of r
const SOILED = [0.66, 0.60, 0.56];   // the earth in it times this: thirty years of oil and rust and iron dust trodden in
function floor(w, ground) { const r = rnd(58), any = (l) => l[Math.floor(r() * l.length)], near = (x, z, d) => { const a = r() * PI * 2, q = d * Math.sqrt(r()); return [x + q * Math.cos(a), z + q * Math.sin(a)]; };
  for (const row of AT.rows) for (let i = 0; i < row.n; i++) { const x = row.x + i * AT.pitch; under(w, x, row.z, 0, 1.7, 4.1); for (const k of [-1, 1]) if (r() < 0.75) mark(w, any(['oil', 'oil', 'drips']), x + (r() - 0.5), row.z + k * (2.7 + 0.9 * r()), 1.3 + 2.1 * r() ** 1.5, r() * 6.28, 0.6 + 0.4 * r()); }
  for (const [x, z] of AT.flats) { under(w, x, z, 0, 1.8, 4); mark(w, 'oil', x + r(), z + 2.4, 2.6, r() * 6.28); }
  for (const [x, z, s, which] of [[21.5, 16.8, 2.6, 'oil'], [22.6, 13.4, 1.7, 'drips'], [23.2, 3.4, 3.4, 'drips'], [23.3, 5.6, 1.9, 'oil'], [23.4, 0.4, 2.2, 'oil'], [-0.5, -5, 6.2, 'drips'], [1.8, -3.6, 2.8, 'oil'], [5.6, 19.6, 2.2, 'oil'], [5.4, 14, 1.8, 'drips'], [15.5, 1, 3.6, 'drips'], [14.6, 12.5, 1.3, 'drips'], [13.6, 27, 1.5, 'oil'], [16.2, 44, 1.6, 'drips'], [27, 29.8, 1.4, 'drips'], [34, 35.4, 2.4, 'oil']]) mark(w, which, x, z, s, r() * 6.28, 0.95);
  for (const l of [[[13, 58], [13.6, 44], [14.2, 32], [9.4, 24], [5.6, 21]], [[20, 60], [17.6, 46], [15.4, 34], [15, 20], [17.4, 13.6], [19.6, 12]], [[14, 4], [12, -8], [13.4, -14], [18, -9.4], [26, -5.6], [40, -5.9], [50, -5.2]], [[16.6, 26], [21, 15], [28, 12.6], [40, 12.4], [50, 12.6]], [[23.6, 56], [20.4, 50], [22.6, 45.4], [27, 45]]]) prints(w, l, 0.9);
  // what fell and stayed
  for (const [name, x, z, o] of [['rim', 20.6, 12.2], ['rim', 24.9, 9.0], ['rim', 7.8, 37.4], ['rim', 28.4, 9.2], ['jerrycan', 24.6, 4.7, { lying: true }], ['jerrycan', 26.9, 31.4], ['jerrycan', 20.2, 18.6, { paint: 'green' }], ['tyre', 24.6, -11.4], ['tyre', 50.6, 0.6], ['tyre', 8.6, 9.6], ['tyre', 3.2, -14.4], ['barrel', 25.6, 1.2, { paint: 'sky' }], ['barrel', 26.2, 0.6, { paint: 'rusted', open: true }], ['barrel', 2.6, 23.4, { paint: 'coral', lying: true }], ['crate', 30.4, 27.6, { open: true }]]) put(w, name, x, z, r() * 6.28, o);
  w.fine(() => { for (let i = 0; i < 260; i++) { const [cx, cz, d] = any([[23, 3, 4.5], [22, 14.5, 4], [38, -10, 13], [38, 8.6, 13], [40, 24.5, 7], [7.4, -16, 5], [2, 0, 7]]), [x, z] = near(cx, cz, d), y = ground(x, z) + 0.05, s = 0.03 + 0.12 * r() ** 2, turn = { ry: r() * 6.28, rx: (r() - 0.5) * 0.5, rz: (r() - 0.5) * 0.5 }; w.at(x, y, z, turn, () => { const k = Math.floor(r() * 5), what = any(['rusted', 'rusted', 'zinc', 'black', any(PAINTS.slice(0, 5).map(old))]); if (k === 0) w.cyl(what, s, s * 0.8, 0.02 + s * 0.3, 0, 0, 0, { seg: 7 }); else if (k === 1) w.tube(what, [[-s * 1.8, 0.01, 0], [0, 0.015, s * 0.5], [s * 1.9, 0.02, s * 0.2]], 0.008 + s * 0.06, 4); else w.box(what, s * 2.2, 0.012 + s * 0.12, s * (0.6 + r()), 0, 0, 0); }); } });
  // the grass: thin and dry, thickest at the ends of the rows, along the fence of doors and round what has not moved for years
  const spots = []; for (const row of AT.rows) for (let i = 0; i < row.n; i++) for (const k of [-1, 1]) for (let q = 0; q < 3; q++) if (r() < 0.66) spots.push([row.x + i * AT.pitch + (r() - 0.5) * 2, row.z + k * (2.05 + 0.5 * r())]);
  for (const [a, b, c, d, n] of [[8.6, 36.4, -3, 35.9, 16], [19.4, 36.4, 31.5, 36.2, 16], [42.5, 35.4, 51, 32.4, 14], [51.4, 32, 53.4, 12, 26], [53.4, 12, 52.9, -12, 26]]) for (let i = 0; i < n; i++) { const t = r(); spots.push([a + (c - a) * t + (r() - 0.5) * 0.7, b + (d - b) * t + (r() - 0.5) * 0.7]); }
  for (const [x, z, d, n] of [[37, 35.5, 3.4, 12], [26, 26.5, 3, 9], [21.5, 14.5, 2.4, 7], [23.2, 3, 3.6, 8], [22.5, 39, 0.8, 5], [2.4, 38.4, 1.4, 6], [-0.5, -5, 3.4, 9], [7, -21.6, 3.4, 9]]) for (let i = 0; i < n; i++) { const a = r() * 6.28; spots.push([x + d * Math.cos(a) * (0.8 + 0.4 * r()), z + d * Math.sin(a) * (0.8 + 0.4 * r())]); }
  w.fine(() => { for (const [x, z] of spots) { const y = ground(x, z), high = 0.2 + 0.5 * r() ** 1.5, n = 22 + Math.floor(r() * 20), wide = 0.06 + 0.17 * r(), p = []; for (let i = 0; i < n; i++) { const a = r() * 6.28, d = wide * Math.sqrt(r()), b = a + (r() - 0.5) * 1.4, h = high * (0.5 + 0.5 * r()), out = h * (0.15 + 0.6 * r()), t = 0.0045 + 0.0045 * r(), X = x + d * Math.cos(a), Z = z + d * Math.sin(a), sx = -Math.sin(b) * t, sz = Math.cos(b) * t, mx = X + Math.cos(b) * out * 0.35, mz = Z + Math.sin(b) * out * 0.35, F = [X - sx, y, Z - sz], G = [X + sx, y, Z + sz], M = [mx - sx * 0.8, y + h * 0.62, mz - sz * 0.8], N = [mx + sx * 0.8, y + h * 0.62, mz + sz * 0.8], T = [X + Math.cos(b) * out, y + h, Z + Math.sin(b) * out]; p.push(F, G, N, F, N, M, M, N, T, G, F, N, N, F, M, N, M, T); }
    w.put(any(['trunk', 'trunk', 'straw', 'trunk', 'leaf']), () => { const g = new THREE.BufferGeometry().setFromPoints(p.map((v) => new THREE.Vector3(...v))), q = new Float32Array(p.length * 3); for (let i = 0; i < p.length; i++) { q[3 * i] = (p[i][0] - x) * 0.8; q[3 * i + 1] = 1; q[3 * i + 2] = (p[i][2] - z) * 0.8; } g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); return g; }); } }); }

// ---- the crane: tracks, a house, a boom of open steel, and a magnet with a car on it ----
function crane(w, ground) { const { x, z } = AT.crane, H = AT.hook, turn = Math.atan2(H.x - x, H.z - z), y = ground(x, z), far = Math.hypot(H.x - x, H.z - z), house = old('teal');
  (w.stood ||= []).push({ x, z, r: 4.5 }); w.at(x, y, z, turn, () => {
    for (const k of sides) { w.side('black', [[-2.6, 0.45], [-2.2, 0], [2.2, 0], [2.6, 0.45], [2.3, 1.02], [-2.3, 1.02]], 0.75, k * 1.55, 0, 0, { ry: -PI / 2 }); w.fine(() => { for (let i = 0; i < 6; i++) w.cyl('rusted', 0.26, 0.26, 0.8, k * 1.55, 0.36, -1.9 + i * 0.76, { axis: 'x', seg: 10 }); for (let i = 0; i < 12; i++) w.box('rusted', 0.8, 0.05, 0.1, k * 1.55, 1.01, -2.2 + i * 0.4); }); }
    w.box('rusted', 2.5, 0.5, 2.6, 0, 0.55, 0); w.cyl('black', 1.05, 1.05, 0.25, 0, 1.05, 0, { seg: 16 }); w.box('rusted', 3.0, 0.22, 5.4, 0, 1.3, -0.9); w.box(house, 2.0, 1.9, 3.6, -0.45, 1.5, -1.5); w.box('rusted', 3.0, 1.5, 0.8, 0, 1.5, -3.6);
    w.box(house, 1.05, 1.95, 1.7, 1.0, 1.5, 0.75); w.box('glasspane', 0.9, 0.85, 0.03, 1.0, 2.35, 1.61); w.box('glasspane', 0.03, 0.8, 1.2, 1.54, 2.4, 0.8); w.fine(() => { for (let i = 0; i < 6; i++) w.box('black', 0.02, 1.1, 0.12, -1.46, 1.9, -2.9 + i * 0.35); w.cyl('rusted', 0.09, 0.09, 1.0, -0.9, 3.4, -2.6, { seg: 7 }); for (const q of [-0.4, 0.4]) w.box('rusted', 0.05, 1.6, 0.05, 1.62, 0.4, 0.1 + q); });
    // the boom, from its foot to the head: four chords that draw together, and the lacing between them
    const foot = [0, 1.7, 0.9], head = [0, 19, far], at = (t, a, b) => { const s = 0.62 * Math.min(1, 0.35 + 6 * t, 0.3 + 3.2 * (1 - t)); return [a * s, foot[1] + (head[1] - foot[1]) * t + b * s * 0.6, foot[2] + (head[2] - foot[2]) * t - b * s * 0.75]; }, N = 14, stops = Array.from({ length: N + 1 }, (_, i) => i / N);
    w.fine(() => { const four = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (const [a, b] of four) w.tube(house, stops.map((t) => at(t, a, b)), 0.08, 5); for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const p = four[k], q = four[(k + 1) % 4]; w.tube(house, [at(stops[i], ...(i % 2 ? p : q)), at(stops[i + 1], ...(i % 2 ? q : p))], 0.036, 4); } });
    w.afar(() => { for (const a of [-1, 1]) w.tube('teal', [at(0, a, 0), at(0.5, a, 0), at(1, a, 0)], 0.16, 4); });
    const mast = [0, 6.6, -2.6]; for (const k of sides) { w.tube('rusted', [[k * 0.8, 1.5, -0.3], mast], 0.08, 5); w.tube('rusted', [[k * 0.8, 1.5, -3.6], mast], 0.08, 5); } w.fine(() => { for (const k of [-0.14, 0.14]) w.tube('black', [[k, 6.6, -2.6], [k, head[1] - 0.3, head[2] - 0.2]], 0.022, 4); });
    for (const k of sides) w.cyl('rusted', 0.42, 0.42, 0.08, k * 0.16, head[1], head[2] + 0.1, { axis: 'x', seg: 14 }); w.box(house, 0.5, 0.3, 0.5, 0, head[1] - 0.6, head[2] - 0.4);
    // the lamp at the head looks down on what hangs there
    w.cyl(house, 0.42, 0.1, 0.34, 0, head[1] - 1.25, head[2] - 0.55, { seg: 12 }); w.cyl('ceiling', 0.36, 0.36, 0.04, 0, head[1] - 1.28, head[2] - 0.55, { seg: 12 }); });
  // rope, magnet, and the one that is on its way
  const top = y + 19, low = ground(H.x, H.z) + H.y; w.at(H.x, 0, H.z, 0.5, () => { for (const k of [-0.12, 0.12]) w.tube('black', [[k, top - 0.3, 0], [k, low + 3.0, 0]], 0.028, 4); w.box('rusted', 0.5, 0.5, 0.3, 0, low + 2.6, 0); w.fine(() => { for (let i = 0; i < 3; i++) { const a = i * 2.1; w.tube('rusted', [[0, low + 2.6, 0], [0.62 * Math.cos(a), low + 1.95, 0.62 * Math.sin(a)]], 0.03, 4); } }); w.cyl('black', 0.86, 0.8, 0.3, 0, low + 1.54, 0, { seg: 18 }); w.cyl('rusted', 0.5, 0.42, 0.14, 0, low + 1.92, 0, { seg: 12 });
    w.at(0, low, 0, { rz: 0.05, rx: 0.07 }, () => { const loose = Object.create(w, { ground: { value: null }, stood: { value: [], writable: true } }); put(loose, 'car', 0, 0, 0, { y: 0.14, kind: 'saloon', paint: 'coral', wheels: false, seed: 5 }); }); }); }

// ---- the shells, in stacks: each leans a little its own way, only the top one has all its roof ----
function stacks(w, ground) { const r = rnd(805); let last = -1;
  for (const row of AT.rows) for (let i = 0; i < row.n; i++) { const x = row.x + i * AT.pitch + (r() - 0.5) * 0.25, z = row.z + (r() - 0.5) * 0.9, G = sees(w, x, z, { wide: 1.7, long: 4, turn: 0 }), n = row.low + Math.round((row.high - row.low) * (0.5 + 0.5 * Math.sin(i * 1.7 + row.z)) * (0.6 + 0.4 * r())); (w.stood ||= []).push({ x, z, r: 2.6 }); let y = 0;
    w.at(x, G.y - 0.05, z, { rx: G.rx, rz: G.rz }, () => { for (let k = 0; k < n; k++) { let c = Math.floor(r() * PAINTS.length); if (c === last) c = (c + 1) % PAINTS.length; last = c; const kind = HULKS[Math.floor(r() * 3)], top = k === n - 1, stand = top ? 0.75 + 0.25 * r() : 0.3 + 0.35 * r();
      w.at((r() - 0.5) * 0.22, y, (r() - 0.5) * 0.4, { ry: (r() < 0.35 ? PI : 0) + (r() - 0.5) * (top ? 0.2 : 0.09), rz: (r() - 0.5) * 0.05, rx: (r() - 0.5) * 0.03 }, () => hulk(w, kind, PAINTS[c], stand)); y += BODY + cabinHigh(kind) * stand - 0.03; } }); }
  // pressed ones in piles, ready to go
  for (const [x, z, n] of AT.flats) { const G = sees(w, x, z, { wide: 1.8, long: 4 }); w.stood.push({ x, z, r: 2.6 }); w.at(x, G.y, z, { rx: G.rx, rz: G.rz }, () => { for (let k = 0; k < n; k++) w.at((r() - 0.5) * 0.25, k * FLAT, (r() - 0.5) * 0.35, { ry: (r() - 0.5) * 0.12 }, () => pressed(w, PAINTS[(k * 5 + n) % 6], r)); }); } }

// ---- the fence of doors, from the wash to the gate, on to the lorry, and round the right side ----
function doors(w, ground) { const r = rnd(41), run = (pts, gone) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], L = Math.hypot(c - a, d - b), n = Math.floor(L / (DOOR + 0.03)), turn = -Math.atan2(d - b, c - a); let was = -1;
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = a + (c - a) * t, z = b + (d - b) * t, y = ground(x, z); if (k % 2 === 0) w.tube('timber', [[x, y - 0.3, z - 0.1], [x + (r() - 0.5) * 0.1, y + 1.3, z - 0.1]], 0.05, 5); if (r() < gone) continue; let q = Math.floor(r() * 6); if (q === was) q = (q + 1) % 6; was = q; w.at(x, y + 0.03 + 0.05 * r(), z, { ry: turn, rz: (r() - 0.5) * 0.1, rx: -0.03 - 0.08 * r() }, () => door(w, PAINTS[q], r)); (w.stood ||= []).push({ x, z, r: 0.8 }); }
    const m = Math.max(1, Math.round(L / 4)); w.afar(() => { for (let k = 0; k < m; k++) { const t = (k + 0.5) / m, x = a + (c - a) * t, z = b + (d - b) * t; w.at(x, ground(x, z), z, turn, () => w.box(old(PAINTS[(k * 5) % 6]), L / m, 0.95, 0.06, 0, 0, 0)); } }); } };
  const { x, z, wide } = AT.gate; run([[x - wide / 2 - 0.6, z], [-3, 35.5]], 0.05); run([[x + wide / 2 + 0.6, z], [31.5, 35.8]], 0.05); run([[42.5, 35], [51, 32], [53, 12], [52.5, -12]], 0.1); }

function gate(w, ground) { const { x, z, wide } = AT.gate, y = (ground(x - 5, z) + ground(x + 5, z)) / 2; w.at(x, y, z, 0, () => { for (const k of sides) { w.cyl('rusted', 0.17, 0.17, 6.6, k * (wide / 2 + 0.2), -0.9, 0, { seg: 9 }); w.fine(() => w.tube('rusted', [[k * (wide / 2 + 0.2), 3.6, 0], [k * (wide / 2 - 1.3), 4.9, 0]], 0.06, 5)); } w.box('rusted', wide + 1.6, 0.16, 0.2, 0, 4.85, -0.02); w.box('rusted', wide + 1.6, 0.12, 0.16, 0, 6.15, -0.02);
    w.box(old('cream'), 8, 1.14, 0.06, 0, 5.01, 0.06); word(w, 'black', 'BREAKERS', 0.74, 0, 5.2, 0.09, 0.15); });
  for (const k of sides) (w.stood ||= []).push({ x: x + k * 4.7, z, r: 0.6 });
  // one of those that raced here once, on a pole for all to see
  const q = AT.racer, g = ground(q.x, q.z); w.stood.push({ x: q.x, z: q.z, r: 0.8 }); w.cyl('rusted', 0.16, 0.13, 6.2, q.x, g - 0.8, q.z, { seg: 9 }); w.at(q.x, g + 5.3, q.z, { ry: -1.15, rx: -0.26 }, () => { const loose = Object.create(w, { ground: { value: null }, stood: { value: [], writable: true } }); w.box('rusted', 0.6, 0.12, 1.4, 0, 0.12, 0); put(loose, 'car', 0, 0, 0, { y: 0, kind: 'racer', paint: 'teal', seed: 3 }); }); }

// ---- the tyres: a slope of them down into the wash, thrown from the yard's edge ----
function tyres(w, ground) { const { x: X, z: Z } = AT.tyres, r = rnd(77), WX = 3.4, WZ = 5.4, high = (x, z) => 1.8 * Math.exp(-(((x - X) / WX) ** 2 + ((z - Z) / WZ) ** 2) / 0.9), list = [], q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 540; i++) { const a = r() * PI * 2, loose = r() < 0.07, d = loose ? 1.5 + 0.7 * r() : 1.45 * Math.sqrt(r()), x = X + Math.cos(a) * d * WX, z = Z + Math.sin(a) * d * WZ; if (x > 3) continue; const on = !loose && r() < 0.14; q.setFromEuler(e.set(on ? 1.2 + r() * 0.5 : (r() - 0.5) * (loose ? 0.1 : 0.9), r() * 6.28, on ? 0 : (r() - 0.5) * (loose ? 0.1 : 0.7), 'YXZ')); list.push({ x, z, y: ground(x, z) + (loose ? 0.09 : high(x, z) + (on ? 0.18 : 0.05) + 0.12 * r()), turn: q.toArray() }); if (loose) under(w, x, z, 0, 0.55, 0.55, 0.9); }
  heap(w, 'tyre', list, { mid: true }); (w.stood ||= []).push({ x: X, z: Z, r: 9 });
  const N = 16, rings = [0, 0.4, 0.75, 1.1, 1.4], p = [], ix = []; rings.forEach((d, k) => { for (let n = 0; n < N; n++) { const a = n / N * PI * 2, x = X + Math.cos(a) * d * WX, z = Z + Math.sin(a) * d * WZ; p.push(x, ground(x, z) + high(x, z) - 0.02 - 0.05 * k, z); } if (k) for (let n = 0; n < N; n++) { const o = (k - 1) * N, m = (n + 1) % N; ix.push(o + n, o + m, o + N + n, o + m, o + N + m, o + N + n); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); w.put('black', g);   // what lies under the ones one sees; from afar it is all of them
  under(w, X, Z, 0, 7.4, 12.4, 0.9);
  // and the ones worth something, by the gate
  for (const [x, z, n] of [[5.6, 38.2, 6], [4.8, 38.7, 5], [6.3, 38.9, 4]]) put(w, 'tyres', x, z, 0, { n }); put(w, 'sign', 2.4, 38.4, 0.12, { w: 2.6, h: 1.1, text: ['TYRES', 'FOR DRIFTERS'], ink: 'brown' }); }

async function yard(w, ground, place, rest = () => {}) { for (const put of [crane, stacks, doors, gate, tyres, floor]) { put(w, ground); await rest(); }
  put(w, 'lorry', AT.lorry.x, AT.lorry.z, -PI / 2, { paint: 'teal', picture: 'lorry', wheels: false, seed: 4 });
  // the lorry that still runs, loaded with pressed ones, its nose to the gate
  put(w, 'lorry', 5.5, 16, 0.06, { paint: 'coral', box: false, seed: 11 }); const r = rnd(12), G = sees(w, 5.5, 16, { wide: 2.5, long: 9.6, turn: 0.06 }); w.at(5.5, G.y, 16, { ry: 0.06, rx: G.rx, rz: G.rz }, () => { for (const [z, n] of [[-2.6, 5], [0.0, 0]]) for (let k = 0; k < n; k++) w.at(0, 1.02 + k * FLAT, z + 0.4, { ry: (r() - 0.5) * 0.06 }, () => pressed(w, PAINTS[(k * 3 + 1) % 6], r)); });
  await rest();
  // who runs it: a caravan just inside the gate, a table of parts, engines in a row, one car half apart
  const o = AT.office; put(w, 'caravan', o.x, o.z, -PI / 2, { paint: 'cream', lit: true, awning: false, seed: 2 }); put(w, 'chair', o.x - 1.4, o.z + 2.6, -0.4, { paint: 'coral' }); put(w, 'table', o.x + 0.8, o.z + 3.1, 0.1); put(w, 'barrel', o.x + 3.4, o.z + 1.9, 0, { paint: 'mustard' });
  put(w, 'car', 21.5, 14.5, -0.5, { kind: 'pickup', paint: 'sky', bonnet: 'up', wheels: false, seed: 9 }); for (let i = 0; i < 6; i++) { put(w, 'engine', 23.2 + (i % 2) * 0.12, 6.5 - i * 1.35, PI / 2 + 0.2 * Math.sin(i * 3)); }
  for (const [x, z] of [[21.4, 11.4], [20.4, 17.4]]) put(w, 'tyre', x, z, 0); put(w, 'crate', 24.2, 13.2, 0.4, { open: true }); put(w, 'barrel', 24.4, 11.8, 0, { paint: 'teal', open: true });
  // where to stop: old tyres sunk to half along the edge of the open ground before the gate
  for (let i = 0; i < 6; i++) put(w, 'tyre', 26.2 + 0.5 * Math.sin(i), 41.5 + i * 2.6, 0.3 * i, { standing: true, up: -0.3 });
  const at = (x, up, z) => [x, ground(x, z) + up, z];
  return { lamps: [{ at: at(14.6, 16.6, 0.6), power: 24, reach: 34, colour: [1, 0.86, 0.62] }, { at: at(37, 3.4, 41), power: 1.7, reach: 11, colour: [1, 0.84, 0.6] }, { at: at(o.x - 1, 2.3, o.z + 2.4), power: 0.9, reach: 8 }] }; }

export { yard };
export async function build(ctx, place, kit) { const r = await raise(ctx, place, kit, yard, { name: 'breakers', radius: 62, size: 1024 }); if (!kit) return r;
  const laid = [], earth = yardMesh({ made: yardOf({ yard: FLOOR, place, road: ROADS.find((q) => q.name === FLOOR.on), land: ctx.land }), light: { ...ctx.light, onLand: (alb, N, P) => ctx.light.onLand(alb.mul(vec3(...SOILED)), N, P) }, own: laid, name: 'breakers-floor' }), off = r.dispose, n = earth.geometry.index.count / 3; await ctx.breathe();
  // under it the ground itself, dark to where nobody walks: the scan near by, its plain colour from afar, so that it does not change as one drives up. It lies in the world's own metres
  const [x, z] = toWorld(place, SOIL.x, SOIL.z), soil = (o) => { const back = new THREE.Group(), m = kit.apron('gravel', { x, z, r: SOIL.r, cell: 1.6, heightAt: (a, b) => ctx.land.at(a, b), colour: SOIL.colour, dust: 0.1, ...o }); back.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(place.x, place.y, place.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawOf(place)), new THREE.Vector3(1, 1, 1)).invert()); m.renderOrder = 0.96; back.add(m); return back; }, near = r.near;
  r.far.add(soil({ far: true })); r.near = async () => { const g = await near(); g.add(soil({})); await kit.ready(); return g; };
  r.group.add(earth); r.stats.tris += n; r.stats.farTris += n; r.dispose = () => { off(); laid.forEach((o) => o.dispose()); }; return r; }
