// app/home/world/areas/listening/index.js: A PLACE TO LISTEN, at the shelf road's upper hairpin, on the ledge behind its rail: a small deck of old planks, two kitchen chairs on it that are no pair, a
// crate between them with a tape recorder, and a microphone held out at the valley. The deck is as high as it is so that the chairs' backs are seen over the rail from a car. No sign, and no sound of its own. By night one small red light says that the tape is running; it lights nothing, so it is no lamp.
// Its place is plan.js BESIDE `listening`; +z looks out over the drop. Raised as the small places on the open sand are (../open_sand/index.js), with the kit ../../props/index.js.
import { raise } from '../../props/index.js';
import { beam } from '../mine/line.js';

const sides = [-1, 1], SEAT = 0.45, DECK = { w: 2.5, back: -0.62, front: 1.18, up: 0.4 };   // m: up, over the highest ground under it

// the floor: planks across three beams, each beam on two posts that go down as far as the ground does, and a block behind to step up by. Returns the height it is walked on
function deck(w, ground) { const { w: W, back, front, up } = DECK, deep = front - back, mid = (front + back) / 2, xs = [-W / 2 + 0.14, 0, W / 2 - 0.14], zs = [back + 0.16, front - 0.16]; let high = -Infinity; for (const x of xs) for (const z of [back, mid, front]) high = Math.max(high, ground(x, z)); const top = high + up;
  for (const x of xs) { beam(w, 'timber', [x, top - 0.10, back + 0.03], [x, top - 0.10, front - 0.03], 0.1, 0.14); for (const z of zs) { const g = ground(x, z) - 0.25; beam(w, 'timber', [x, g, z], [x, top - 0.17, z], 0.12); } }
  const n = 12, one = deep / n; for (let i = 0; i < n; i++) { const off = 0.035 * Math.sin(i * 5.3), long = W + 0.05 * Math.sin(i * 2.9 + 1); { const q = back + (i + 0.5) * one, t = 0.006 * Math.sin(i * 3.7); beam(w, 'timber', [off - long / 2, top - 0.015, q + t], [off + long / 2, top - 0.015, q - t], 0.03, one - 0.010); } }
  const z = back - 0.24, g = ground(0.1, z); beam(w, 'timber', [-0.25, g + 0.06, z + 0.02], [0.45, g + 0.06, z - 0.02], 0.3); w.stood.push({ x: 0, z: mid, r: 1.6 }); return top; }

// the plain one: straight posts, three slats across its back, a seat of woven straw
export function ladderBack(w) { const wood = 'timber', W = 0.2, D = 0.18;
  for (const a of sides) { w.tube(wood, [[a * W, 0, D], [a * W, SEAT + 0.02, D]], 0.019, 8); w.tube(wood, [[a * (W - 0.02), 0, -D - 0.03], [a * (W - 0.02), SEAT, -D], [a * (W - 0.015), 1.0, -D - 0.09]], 0.018, 8); w.tube(wood, [[a * W, 0.2, D], [a * (W - 0.02), 0.2, -D - 0.015]], 0.011, 6); }
  w.box('straw', 0.42, 0.035, 0.38, 0, SEAT - 0.02, 0); w.fine(() => { w.tube(wood, [[-W, 0.16, D], [W, 0.16, D]], 0.012, 6); w.tube(wood, [[-W, 0.29, D], [W, 0.29, D]], 0.012, 6); w.tube(wood, [[-W + 0.02, 0.24, -D - 0.015], [W - 0.02, 0.24, -D - 0.015]], 0.011, 6); });
  for (const [y, h] of [[0.58, 0.06], [0.72, 0.065], [0.86, 0.085]]) w.box(wood, 2 * W - 0.04, h, 0.014, 0, y, -D - 0.09 * (y - SEAT) / 0.55 - 0.006, { rx: -0.16 }); }

// the painted one: a round-backed seat, a wide top rail on thin spindles, legs that splay
export function spindleBack(w) { const paint = 'old sky';
  w.plan(paint, [[-0.2, 0.2], [0.2, 0.2], [0.215, 0.1], [0.19, -0.16], [0.12, -0.2], [-0.12, -0.2], [-0.19, -0.16], [-0.215, 0.1]], 0.034, SEAT - 0.02);
  for (const a of sides) for (const b of sides) w.tube(paint, [[a * 0.15, SEAT - 0.01, b * 0.14], [a * 0.215, 0, b * 0.2]], 0.017, 8);
  w.fine(() => { for (const a of sides) w.tube(paint, [[a * 0.186, 0.2, 0.172], [a * 0.186, 0.2, -0.172]], 0.011, 6); w.tube(paint, [[-0.186, 0.2, 0], [0.186, 0.2, 0]], 0.011, 6); });
  for (const a of sides) w.tube(paint, [[a * 0.17, SEAT, -0.165], [a * 0.195, 0.86, -0.27]], 0.015, 8);
  w.fine(() => { for (const a of [-0.1, -0.035, 0.035, 0.1]) w.tube(paint, [[a, SEAT, -0.18], [a * 1.12, 0.86, -0.275]], 0.008, 6); }); w.box(paint, 0.46, 0.11, 0.022, 0, 0.82, -0.275, { rx: -0.24 }); }

// an open crate turned over: boards with gaps between them
function crate(w) { const [W, H, D] = [0.52, 0.4, 0.38]; w.box('black', W - 0.05, H - 0.04, D - 0.05, 0, 0.01, 0);
  for (let i = 0; i < 3; i++) { const y = 0.004 + i * 0.133; for (const k of sides) { w.box('timber', W, 0.115, 0.014, 0, y, k * D / 2); w.box('timber', 0.014, 0.115, D, k * W / 2, y, 0); } w.box('timber', W + 0.012, 0.014, 0.112, 0, H, -0.128 + i * 0.128); } return H + 0.014; }

// a small recorder lying on its back, its reels up; the one with more tape on it is the one it runs from. The light stands by the keys, on the side of the road and the chairs
function recorder(w, y) { w.box('grey', 0.36, 0.085, 0.26, 0, y, 0); w.box('cream', 0.335, 0.006, 0.235, 0, y + 0.085, 0); const top = y + 0.091;
  for (const [x, r] of [[-0.082, 0.072], [0.082, 0.05]]) { w.cyl('brown', r, r, 0.01, x, top + 0.004, 0.035, { seg: 20 }); w.fine(() => { w.cyl('white', 0.024, 0.024, 0.014, x, top + 0.004, 0.035, { seg: 12 }); w.cyl('black', 0.007, 0.007, 0.022, x, top + 0.004, 0.035, { seg: 6 }); }); }
  w.fine(() => { w.box('black', 0.07, 0.02, 0.03, 0, top, -0.045); for (let i = 0; i < 5; i++) w.box(i === 4 ? 'red' : 'white', 0.024, 0.012, 0.034, -0.12 + i * 0.03, top, -0.088); w.tube('black', [[-0.15, y + 0.05, -0.135], [-0.13, y + 0.06, -0.165], [0.13, y + 0.06, -0.165], [0.15, y + 0.05, -0.135]], 0.009, 6); w.cyl('black', 0.013, 0.013, 0.012, 0.1, top, -0.088, { seg: 10 }); });
  w.ball('tubecoral/red/0.1', 0.0095, 0.1, top + 0.014, -0.088, 1); }

export async function build(ctx, place, kit) {
  const r = await raise(ctx, place, kit, (w, ground) => { w.stood = [];
    const top = deck(w, ground), X = 0.02, Z = 0.02; w.at(-0.74, top, 0, 0.16, () => ladderBack(w)); w.at(0.76, top, -0.06, -0.2, () => spindleBack(w)); w.at(X, top, Z, 0.07, () => recorder(w, crate(w)));
    // the microphone on its three feet, tipped a little down at the valley, and its lead over the planks to the recorder
    const mx = 0.16, mz = 0.92, high = 0.98; w.at(mx, top, mz, 0, () => { for (let i = 0; i < 3; i++) { const a = 0.5 + i * 2.0944; w.tube('black', [[0, 0.2, 0], [Math.cos(a) * 0.22, 0.006, Math.sin(a) * 0.22]], 0.009, 6); } w.tube('black', [[0, 0.17, 0], [0, high, 0]], 0.0095, 6);
      w.at(0, high + 0.02, 0, { rx: 0.14 }, () => { w.cyl('grey', 0.013, 0.016, 0.15, 0, 0, -0.02, { axis: 'z', seg: 12 }); w.ball('black', 0.034, 0, 0, 0.075, 2); }); });
    w.fine(() => w.tube('black', [[mx, top + high, mz - 0.1], [mx + 0.03, top + 0.4, mz - 0.07], [mx + 0.08, top + 0.006, mz - 0.12], [0.36, top + 0.006, 0.66], [0.2, top + 0.006, 0.48], [0.29, top + 0.006, 0.3], [0.27, top + 0.3, 0.224], [0.17, top + 0.44, 0.13]], 0.005, 5));
    return {}; }, { name: 'listening', radius: 6, size: 512, step: 1 });
  r.tick = null;   // nothing here moves
  return r; }
