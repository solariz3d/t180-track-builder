// app/home/world/areas/gooseneck/gate.js: THE AIRFIELD'S SOUTH GATE: two posts and a beam that says whose it is, one arm down and one up, the guard's hut, wire from rock to rock, and before
// it the board in the middle of the loop where a car turns round. Own frame: the road runs along z through 0, +z toward whoever drives up to it; +x their right.
//   gate(big, small, ctx)      big: seen from afar too, small: close by only. ctx: { ground(x, z), local([x, z]) }. Returns { wires: [[x, y, z], ...] the fence's feet, two lines; lamps }
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { word } from '../town_streets/things.js';

const POST = 5.7, TALL = 2.7, EVERY = 3, WIDE = 130, STEEP = 9;   // m: a gate post from the road's middle; the fence; a pole every so far; no further out than this; and no further up the rock
const HUT = [-8.4, 0.6];
// a board on its two legs, lettered on the face at +z
function board(w, small, x, y, z, turn, wide, high, foot, lines, paint = 'white') { w.at(x, y, z, turn, () => { for (const s of [-1, 1]) w.box('grey', 0.14, foot + high + 0.4, 0.14, s * (wide / 2 - 0.4), -0.6, -0.1); w.box(paint, wide, high, 0.08, 0, foot, 0); });
  small.at(x, y, z, turn, () => { for (const [text, h, up, wears] of lines) word(small, wears, text, h, foot + up, 0.075); }); }
const striped = (w, from, turn, long) => w.at(...from, turn, () => { const n = Math.round(long / 0.6); for (let i = 0; i < n; i++) w.box(i % 2 ? 'white' : 'red', long / n, 0.12, 0.06, (i + 0.5) * long / n, -0.06, 0); });

export function gate(big, small, { ground, local, island }) {
  for (const s of [-1, 1]) { big.box('concrete', 1.1, 8, 1.1, s * POST, -0.9, 0); big.box('concrete', 1.4, 0.3, 1.4, s * POST, 7.1, 0); small.ball('tubecoral', 0.13, s * POST, 7.55, 0, 2);
    for (let i = 0; i < 4; i++) big.box(i % 2 ? 'black' : 'mustard', 1.13, 0.4, 1.13, s * POST, 0.15 + i * 0.4, 0); }
  // the beam and its two boards
  for (const y of [5.5, 6.9]) big.box('green', 2 * POST - 1, 0.18, 0.3, 0, y, 0); for (let i = 0; i < 8; i++) { const x0 = -POST + 0.6 + i * (2 * POST - 1.2) / 8, x1 = x0 + (2 * POST - 1.2) / 8; big.tube('green', [[x0, i % 2 ? 6.95 : 5.6, 0], [x1, i % 2 ? 5.6 : 6.95, 0]], 0.05, 6); }
  for (const z of [0.2, -0.2]) big.box('green', 9.2, 1.15, 0.05, 0, 5.7, z); for (const turn of [0, Math.PI]) small.at(0, 0, 0, turn, () => word(small, 'enamel', 'MILITARY AIRFIELD', 0.62, 5.97, 0.245));
  // the arms: the one on the way in is down, the one on the way out stands up
  for (const s of [-1, 1]) { big.box('mustard', 0.5, 1.15, 0.6, s * 4.35, -0.05, 1.9); big.box('black', 0.52, 0.14, 0.62, s * 4.35, 1.0, 1.9); }
  striped(big, [4.3, 0.98, 1.9], Math.PI, 4.2); striped(big, [-4.3, 0.98, 1.9], { rz: 1.36 }, 4.2); big.box('redgloss', 0.5, 0.5, 0.03, 2.2, 0.72, 1.95); small.at(2.2, 0, 1.97, 0, () => word(small, 'enamel', 'STOP', 0.15, 0.9, 0.004));
  big.box('white', 3.0, 0.012, 0.45, 1.65, 0.062, 4.2);   // where one waits
  // the two leaves, folded back behind the posts
  const leaves = []; for (const s of [-1, 1]) { const x = s * (POST - 0.35), z0 = -0.9, z1 = -6.3; for (const y of [0.25, 1.35, 2.45]) big.tube('grey', [[x, y, z0], [x, y, z1]], 0.035, 6); for (const z of [z0, (z0 + z1) / 2, z1]) big.tube('grey', [[x, 0.2, z], [x, 2.5, z]], 0.035, 6); leaves.push([[x, 0.25, z0], [x, 0.25, z1]]); }
  // the guard's hut: windows all round, a lid of a roof, a lamp inside
  big.at(HUT[0], ground(...HUT), HUT[1], 0, () => { big.box('concrete', 4.2, 1, 4.2, 0, -0.75, 0); big.box('green', 3, 1.0, 3, 0, 0.25, 0); big.box('cream', 3.02, 0.12, 3.02, 0, 1.22, 0); big.box('cream', 3, 0.45, 3, 0, 2.35, 0); big.box('white', 4.3, 0.2, 4.3, 0, 2.78, 0); big.box('green', 4.34, 0.08, 4.34, 0, 2.96, 0);
    for (const a of [-1, 1]) for (const b of [-1, 1]) big.box('cream', 0.14, 1.3, 0.14, a * 1.43, 1.2, b * 1.43); for (let i = 0; i < 4; i++) big.at(0, 0, 0, i * Math.PI / 2, () => { big.box('glass', 2.7, 1.04, 0.03, 0, 1.33, 1.42); big.box('cream', 0.06, 1.04, 0.07, 0, 1.33, 1.43); });
    small.box('timber', 0.86, 1.95, 0.05, 0.7, 0.28, -1.51); small.box('black', 0.7, 0.45, 0.5, -1.0, 2.99, -0.8); small.cyl('grey', 0.03, 0.02, 3.4, 1.3, 2.9, -1.2, { seg: 6 }); small.ball('tubecoral', 0.09, 1.3, 6.35, -1.2, 1); });
  // two floods behind the posts, looking down on whoever waits
  for (const s of [-1, 1]) { const x = s * 10.5, z = -5, y = ground(x, z); big.at(x, y, z, 0, () => { big.cyl('concrete', 0.35, 0.3, 0.9, 0, -0.5, 0, { seg: 12 }); big.cyl('grey', 0.12, 0.07, 9.2, 0, 0.3, 0, { seg: 10 }); big.box('grey', 1.7, 0.1, 0.1, 0, 9.4, 0); }); for (const k of [-0.55, 0.55]) small.at(x + k, y + 9.3, z + 0.15, { rx: 0.7 }, () => { small.box('grey', 0.62, 0.46, 0.18, 0, 0, 0); small.box('ceiling', 0.52, 0.36, 0.02, 0, 0.05, 0.1); }); }
  // blocks along both edges, so nobody comes at it fast or from the side
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = 9 + i * 4.6, x = s * (5.4 + 0.12 * ((i * 7) % 3)), y = ground(x, z); big.at(x, y, z, 0.04 * ((i * 5) % 3 - 1), () => { big.side('concrete', [[-0.38, -0.3], [0.38, -0.3], [0.38, 0.1], [0.14, 0.4], [0.1, 0.95], [-0.1, 0.95], [-0.14, 0.4], [-0.38, 0.1]], 3.1); if (i % 2 === 0) big.box('mustard', 0.23, 0.2, 3.12, 0, 0.74, 0); }); }
  // the board that means it, in the middle of the loop
  const [ix, iz] = local(island), iy = ground(ix, iz); board(big, small, ix, iy, iz, 0.12, 6.6, 3.7, 1.3, [['STOP', 1.05, 2.42, 'red'], ['MILITARY AIRFIELD', 0.36, 1.72, 'black'], ['NO ENTRY', 0.36, 1.14, 'black'], ['TURN ROUND HERE', 0.36, 0.38, 'enamel']]); big.at(ix, iy, iz, 0.12, () => big.box('red', 6.6, 0.8, 0.02, 0, 1.42, 0.045));
  // the fence, out to both sides until it stands against the rock
  const wires = [...leaves]; let shut = true; for (const s of [-1, 1]) { const foot = [], base = ground(s * 12, 0); for (let x = POST + 0.55; x < WIDE; x += EVERY) { const y = ground(s * x, 0); foot.push([s * x, y, 0]); if (y > base + STEEP) break; } if (foot[foot.length - 1][1] < base + 2) shut = false; wires.push(foot);
    foot.forEach(([x, y], i) => { big.cyl('grey', 0.045, 0.045, TALL + 0.7, x, y - 0.6, 0, { seg: 7 }); small.tube('grey', [[x, y + TALL, 0], [x, y + TALL + 0.42, 0.34]], 0.025, 5); if (!i) return; const [u, v] = foot[i - 1]; big.tube('grey', [[u, v + TALL, 0], [x, y + TALL, 0]], 0.028, 5); small.tube('grey', [[u, v + 0.12, 0], [x, y + 0.12, 0]], 0.02, 5); for (const k of [0.33, 0.66, 1]) small.tube('grey', [[u, v + TALL + 0.42 * k, 0.34 * k], [x, y + TALL + 0.42 * k, 0.34 * k]], 0.009, 3); });
    for (let i = 4; i < foot.length - 3; i += 9) { const [x, y] = foot[i]; small.at(x + 1.5, y + 1.2, 0.05, 0, () => { small.box('white', 1.15, 0.8, 0.02, 0, 0, 0); word(small, 'red', 'NO ENTRY', 0.17, 0.3, 0.014); }); } }
  return { wires, shut, high: TALL, lamps: [{ at: [HUT[0], ground(...HUT) + 2.5, HUT[1]], power: 5, reach: 9 }, ...[-1, 1].map((s) => ({ at: [s * 9.5, ground(s * 10.5, -5) + 8.8, -4], power: 26, reach: 34, colour: [1, 0.9, 0.74] })), { at: [ix, iy + 5.6, iz + 3.5], power: 6, reach: 13, colour: [1, 0.9, 0.74] }] };
}
