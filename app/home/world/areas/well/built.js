// app/home/world/areas/well/built.js: WHAT IS BUILT IN THE WELL, all of it below or at the edge: the small desert itself is left alone. A kerb round it; steps down off the level way; a passage under it, timbered like
// a mine's; and in the middle a stair that winds up through a round hatch on to the level ground where the hub would stand. One comes in where one always comes in.
// Own metres, y over the pit's floor (sums.js FLOOR). Bearings are the well's.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { rnd } from '../../props/index.js';
import { beam, stone } from '../mine/line.js';
import { IN, OPEN, FLOOR, UNDER } from './sums.js';

const PI = Math.PI, LOW = UNDER.floor - FLOOR, WIDE = 1.15, ROOF = -0.24;   // m: the passage's floor, half its width inside, its roof boards' underside: the small desert's lowest sand lies a hand over them
export const STEPS = Math.round(-LOW / 0.18), TREAD = (UNDER.from - UNDER.foot) / STEPS;
export const TURNS = 14, UP = -LOW / TURNS;               // the winding stair: so many steps, each so high
const KERB = 132, RAIL = 0.9, TOP = -0.07;                // m: the handrail over a step's edge; and how high it goes at most

export function built(w) { const chance = rnd(1206), c = Math.cos(UNDER.way), s = Math.sin(UNDER.way), at = (a, v) => [a * c - v * s, a * s + v * c];
  // the kerb: worn blocks, no two quite in line, open where the steps go down
  for (let i = 0; i < KERB; i++) { const t = (i + 0.5) * 2 * Math.PI / KERB, R = IN + 0.16, x = R * Math.cos(t), z = R * Math.sin(t), long = 2 * Math.PI * R / KERB; const a = x * c + z * s, v = Math.abs(-x * s + z * c); if (a > 0 && v < WIDE + 0.5) continue;
    { const deep = 0.38 + 0.05 * chance(), wide = long + 0.01 - 0.03 * chance(), y = -0.31 + 0.03 * chance(); stone(w, x, y, z, wide, 0.42, deep, -t + PI / 2 + 0.03 * (chance() - 0.5)); } }
  // everything of the passage is laid out along its bearing: own x along it, outward, own z across
  w.at(0, 0, 0, -UNDER.way, () => {
    // the steps, and the walls beside them, a hand higher than the way so that no wheel goes over
    for (let i = 0; i < STEPS; i++) { const y = -(i + 1) * -LOW / STEPS, x = UNDER.from - (i + 0.5) * TREAD; for (const [z, q] of i % 2 ? [[-0.62, 1.1], [0.55, 1.24]] : [[-0.5, 1.34], [0.67, 1.0]]) stone(w, x, y - 0.3 + -LOW / STEPS, z, q, 0.3, TREAD + 0.05, PI / 2); }
    for (const k of [-1, 1]) { w.box('sandstone', UNDER.from - IN + 0.5, -LOW + 0.62, 0.34, (UNDER.from + IN) / 2 + 0.05, LOW - 0.3, k * (WIDE + 0.17)); w.fine(() => w.tube('timber', [[UNDER.from - 0.1, 0.92, k * (WIDE + 0.05)], [UNDER.foot, LOW + 0.95, k * (WIDE - 0.08)]], 0.03, 6)); }
      // the dig is wider than the steps: flags lie over it on both sides and before them, level with the way, so a car rolls over them
    for (const k of [-1, 1]) for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) w.box('sandstone', 2.1, 0.3, 2.05, IN + 0.3 + (i + 0.5) * 2.13, -0.285 + 0.012 * chance(), k * (WIDE + 0.34 + (j + 0.5) * 2.08)); for (let j = 0; j < 2; j++) w.box('sandstone', IN + 10.95 - UNDER.from - 0.02, 0.3, WIDE + 0.32, (UNDER.from + IN + 10.95) / 2, -0.285 + 0.012 * chance(), (j - 0.5) * (WIDE + 0.34));
    w.sky = 0.12;   // under the sand little of the sky is seen
    // the lintel under the kerb, and the passage: floor of flags, boards behind posts, a beam over each pair
    beam(w, 'timber', [IN + 0.1, ROOF + 0.05, -WIDE - 0.35], [IN + 0.1, ROOF + 0.05, WIDE + 0.35], 0.34, 0.36); const from = 1.7, to = IN - 0.05, bays = 27, bay = (to - from) / bays;
    for (let i = 0; i < 74; i++) { const long = (UNDER.foot + 1) / 74; w.box('sandstone', long - 0.02, 0.2, 2 * WIDE + 0.3, -0.9 + (i + 0.5) * long, LOW - 0.2 + 0.012 * chance(), 0); }
    for (let i = 0; i <= bays; i++) { const x = from + i * bay, lean = 0.02 * (chance() - 0.5); for (const k of [-1, 1]) beam(w, 'timber', [x, LOW, k * (WIDE - 0.02)], [x + lean, ROOF - 0.18, k * (WIDE - 0.02)], 0.19); beam(w, 'timber', [x, ROOF - 0.1, -WIDE - 0.15], [x, ROOF - 0.1, WIDE + 0.15], 0.2, 0.22); }
    // behind the boards it is dark: no daylight comes through a joint
    for (const k of [-1, 1]) w.box('black', to - from + 0.3, ROOF - LOW + 0.1, 0.04, (from + to) / 2, LOW, k * (WIDE + 0.2)); w.box('black', to - from + 0.3, 0.04, 2 * WIDE + 0.44, (from + to) / 2, ROOF + 0.06, 0);
    for (const k of [-1, 1]) for (let j = 0; j < 7; j++) for (let i = 0; i < bays; i++) { const high = (ROOF - LOW) / 7, z = k * (WIDE + 0.12 + 0.012 * chance()); beam(w, 'timber', [from + i * bay - 0.05, LOW + (j + 0.5) * high, z], [from + (i + 1) * bay + 0.05, LOW + (j + 0.5) * high, z], high - 0.012, 0.05); }
    for (let j = 0; j < 9; j++) for (let i = 0; i < bays; i++) { const z = (j - 4) * (2 * WIDE + 0.36) / 9, y = ROOF + 0.025 + 0.004 * chance(); beam(w, 'timber', [from + i * bay - 0.05, y, z], [from + (i + 1) * bay + 0.05, y, z], 0.05, (2 * WIDE + 0.36) / 9 - 0.01); } w.sky = 1; });
  // the chamber under the hatch, and the stair
  w.sky = 0.3; for (let i = 0; i < 18; i++) { const t = (i + 0.5) * 2 * Math.PI / 18, R = 1.72, x = R * Math.cos(t), z = R * Math.sin(t); if (x * c + z * s > R * 0.72) continue; w.box('sandstone', 0.24, ROOF - LOW + 0.06, 2 * Math.PI * R / 18 + 0.05, x, LOW, z, { ry: -t }); }
  w.cyl('sandstone', 1.9, 1.9, 0.2, 0, LOW - 0.2, 0, { seg: 40 }); w.put('timber', lid());
  w.cyl('rusted', 0.05, 0.05, -LOW + 0.02, 0, LOW, 0, { seg: 14 }); const first = UNDER.way + 0.5;
  for (let i = 0; i < TURNS; i++) { const t = first + i * 2 * Math.PI / TURNS * 1.12, y = LOW + (i + 1) * UP, r = 0.4; w.box('rusted', 0.68, 0.035, 0.3, r * Math.cos(t), y - 0.06, r * Math.sin(t), { ry: -t }); w.fine(() => w.tube('rusted', [[0.7 * Math.cos(t), y - 0.03, 0.7 * Math.sin(t)], [0.7 * Math.cos(t), Math.min(y + RAIL, TOP), 0.7 * Math.sin(t)]], 0.011, 5)); }
  // the handrail, from post to post over the steps' outer ends; at the hatch it runs on along under its ring, so that nothing of it stands up on the plain
  w.fine(() => { const p = [], n = 4 * (TURNS + 1); for (let i = 0; i <= n; i++) { const k = i / 4, t = first + k * 2 * Math.PI / TURNS * 1.12; p.push([0.7 * Math.cos(t), Math.min(LOW + (k + 1) * UP + RAIL, TOP), 0.7 * Math.sin(t)]); } w.tube('rusted', p, 0.02, 8); });
  w.sky = 1; w.ring('mustard', OPEN + 0.02, 0.028, 0, 0.0, 0, { rx: Math.PI / 2, seg: 56 });
  // a lamp every few bays, small and warm: one sees the next from each
  const lamps = [65.5, 54, 42, 30, 18, 7, 1.62].map((a, i) => { const p = at(a, (i % 2 ? -1 : 1) * (WIDE - 0.2)); w.at(p[0], ROOF - 0.42, p[1], 0, () => { w.cyl('black', 0.05, 0.05, 0.05, 0, 0.13, 0, { seg: 10 }); w.ball('minelamp', 0.062, 0, 0.08, 0); }); return { at: [p[0], ROOF - 0.5, p[1]], power: 1.25, reach: 11, always: 1, colour: [1, 0.66, 0.34] }; });
  // the kit's light and shadow for the sand lie on the ground as it is dug, which is under these floors
  const paved = [{ x: 0, z: 0, w: 4.6, d: 4.6 }, { x: at(38, 0)[0], z: at(38, 0)[1], w: 80, d: 11.6, turn: UNDER.way }];
  return { lamps, paved }; }
// the boards round the hatch that carry the sand: a ring, for the hole in it
const lid = () => { const n = 40, p = [], up = (r, t, y) => [r * Math.cos(t), y, r * Math.sin(t)], quad = (a, b, d, e) => p.push(...a, ...b, ...d, ...a, ...d, ...e);
  for (let i = 0; i < n; i++) { const t = i * 2 * Math.PI / n, u = (i + 1) * 2 * Math.PI / n; quad(up(OPEN, t, ROOF), up(1.95, t, ROOF), up(1.95, u, ROOF), up(OPEN, u, ROOF)); quad(up(OPEN, t, -0.01), up(OPEN, t, ROOF), up(OPEN, u, ROOF), up(OPEN, u, -0.01)); }
  for (let i = 0, n = p.length; i < n; i += 9) p.push(...p.slice(i + 6, i + 9), ...p.slice(i + 3, i + 6), ...p.slice(i, i + 3));   // seen from both sides
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
