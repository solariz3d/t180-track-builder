// app/home/world/areas/mine/rise.js: WHERE THE LINE ENDS and where the miners lie: the dock by the road, and the graves on their rise. In the frame w is in; g(x, z) is the land there, over its 0.
//   dock(w, g, rail)   the line runs along z at x 0, its rails' top at `rail`; the deck stands to +x, the lorries came to its far side
//   graves(w, g)       about 17 by 13 m, the gate toward +z
import { ribbed, rnd, word } from '../../props/index.js';
import { beam } from './line.js';

const PI = Math.PI, sides = [-1, 1];
export const DOCK = { x0: 1.2, x1: 5.0, long: 17 };
export async function dock(w, g, rail, breathe = async () => {}) { const { x0, x1, long } = DOCK, Y = rail + 0.62, mid = (x0 + x1) / 2, Z = long / 2, r = rnd(3);
  for (let i = 0; i <= 5; i++) for (const x of [x0 + 0.2, mid, x1 - 0.2]) { const z = -Z + 0.3 + i * (long - 0.6) / 5; beam(w, 'timber', [x, g(x, z) - 0.4, z], [x, Y - 0.1, z], 0.24); } for (const x of [x0 + 0.2, mid, x1 - 0.2]) w.box('timber', 0.2, 0.24, long, x, Y - 0.34, 0);
  w.fine(() => { const n = Math.round(long / 0.3); for (let i = 0; i < n; i++) if (r() > 0.03) w.box('timber', x1 - x0 + 0.1 * r(), 0.07, 0.27, mid, Y - 0.1 + 0.008 * r(), -Z + (i + 0.5) * long / n); }); w.afar(() => w.box('timber', x1 - x0, 0.1, long, mid, Y - 0.12, 0));
  await breathe();
  // a ramp down at one end, long enough to push a barrow up; a step at the other
  { const z = Z + 4.6, y = g(mid, z) + 0.04; w.plate('timber', [[x0 + 0.5, Y - 0.03, Z], [x1 - 0.5, Y - 0.03, Z], [x1 - 0.5, y, z], [x0 + 0.5, y, z]], 0.09); w.fine(() => { for (let i = 1; i < 9; i++) { const t = i / 9; w.box('timber', x1 - x0 - 1, 0.035, 0.06, mid, Y - 0.03 + (y - Y + 0.03) * t, Z + 4.6 * t); } }); }
  await breathe();
  // the roof over half of it, on six posts, and the board
  const R0 = -Z + 0.6, R1 = 1.2, H = 2.75; for (const z of [R0, (R0 + R1) / 2, R1]) for (const [x, h] of [[x0 + 0.5, H + 0.35], [x1 - 0.4, H]]) { beam(w, 'timber', [x, Y - 0.1, z], [x, Y + h, z], 0.16); w.fine(() => beam(w, 'timber', [x, Y + h - 0.7, z], [x + (x < mid ? 0.6 : -0.6), Y + h - 0.05, z], 0.09)); }
  for (const [x, h] of [[x0 + 0.5, H + 0.35], [x1 - 0.4, H]]) w.box('timber', 0.14, 0.18, R1 - R0 + 0.5, x, Y + h, (R0 + R1) / 2); const n = 9, s = (R1 - R0 + 0.9) / n, tilt = Math.atan(0.35 / (x1 - x0 - 0.9)); for (let i = 0; i < n; i++) if (i !== 6) w.at(x1 + 0.15, Y + H + 0.13, R0 - 0.45 + (i + 0.5) * s, PI / 2, () => w.at(0, 0, 0, { rx: -PI / 2 + tilt }, () => ribbed(w, i % 4 === 2 ? 'rusted' : 'zinc', s + 0.05, x1 - x0 + 0.5, 0, 0, 0.016 * (i % 2), { seed: i })));
  await breathe(); w.at(x1 - 0.3, Y + H - 0.62, (R0 + R1) / 2, PI / 2, () => { w.box('old cream', 5.4, 0.72, 0.06, 0, 0, 0); word(w, 'brown', 'PATIENCE DOCK', 0.44, 0, 0.14, 0.031); });
  return Y; }

export async function graves(w, g, breathe = async () => {}) { const r = rnd(21), X = 8.4, Z = 6.4, wood = (x, z, turn, fn) => w.at(x, g(x, z), z, { ry: turn, rx: (r() - 0.5) * 0.16, rz: (r() - 0.5) * 0.18 }, fn);
  // three rows, not straight; the first who died lie nearest the back and have the best wood
  let n = 0; for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++, n++) { if (n === 5 || n === 13 || n === 16) continue; const x = -5.6 + i * 2.25 + (r() - 0.5) * 0.5, z = -4.0 + row * 3.3 + (r() - 0.5) * 0.5, t = (r() - 0.5) * 0.24, h = 0.95 + 0.3 * r(), kind = (n * 5) % 7;
    wood(x, z, t, () => { if (kind < 4) { w.box('timber', 0.13, h + 0.35, 0.06, 0, -0.35, 0); w.box('timber', 0.62, 0.12, 0.05, 0, h * 0.64, 0.035, { rz: n === 7 ? 0.35 : 0 }); } else if (kind < 6) { w.box('old cream', 0.46, h * 0.72 + 0.3, 0.05, 0, -0.3, 0); w.cyl('old cream', 0.23, 0.23, 0.05, 0, h * 0.72, 0, { axis: 'z', seg: 16 }); w.fine(() => { for (let k = 0; k < 3; k++) w.box('brown', 0.26 - 0.05 * k, 0.03, 0.01, 0, h * 0.6 - k * 0.12, 0.028); }); } else { w.box('sandstone', 0.55, 0.62, 0.16, 0, -0.2, 0); w.cyl('sandstone', 0.275, 0.275, 0.16, 0, 0.42, 0, { axis: 'z', seg: 14 }); } });
    w.fine(() => { for (let k = 0; k < 13; k++) { const a = k / 13 * 2 * PI, u = x + 0.42 * Math.cos(a), v = z + 1.05 + 0.85 * Math.sin(a), q = 0.11 + 0.07 * r(); w.ball('sandstone', q, u, g(u, v) + 0.03, v, 0); } }); if (n % 3 === 2) await breathe(); }
  // one of them is looked after: flowers in a tin, a carbide lamp on the arm, and a chair that somebody carried up
  const x = -5.6 + 3 * 2.25, z = 3.1; w.fine(() => { w.at(x + 0.4, g(x + 0.4, z), z, 0, () => { w.cyl('chrome', 0.055, 0.055, 0.15, 0, 0, 0, { seg: 10 }); for (let k = 0; k < 7; k++) { const a = k * 2.4, u = 0.09 * Math.cos(a), v = 0.09 * Math.sin(a), y = 0.3 + 0.05 * (k % 3); w.tube('green', [[0, 0.12, 0], [u, y, v]], 0.006, 3); w.ball(k % 3 ? 'coral' : 'enamel', 0.038, u, y, v, 0); } }); });
  // the fence and its gate: two poles and a board
  const high = 3.1; for (const k of sides) beam(w, 'timber', [k * 1.3, g(k * 1.3, Z) - 0.5, Z], [k * 1.3, g(0, Z) + high, Z], 0.17); w.at(0, g(0, Z), Z, 0, () => { w.box('timber', 3.5, 0.16, 0.16, 0, high, 0); w.box('old cream', 2.2, 0.42, 0.05, 0, high - 0.56, 0); word(w, 'brown', 'REST A WHILE', 0.2, 0, high - 0.45, 0.026); w.fine(() => { for (const k of sides) w.tube('rusted', [[k * 0.9, high, 0], [k * 0.9, high - 0.14, 0]], 0.012, 4); }); });
  return { chair: [x + 1.15, z + 1.1, PI + 0.5], fence: [[1.3, Z], [X, Z], [X, -Z], [-X, -Z], [-X, Z], [-1.3, Z]] }; }
