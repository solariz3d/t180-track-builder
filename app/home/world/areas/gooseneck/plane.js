// app/home/world/areas/gooseneck/plane.js: THE PLANE THAT CAME DOWN IN THE WRONG CANYON. An old two-engined transport, one canyon short of the runway, still on its own wheels where it stopped;
// somebody lives in it. Own frame: the nose at +z, 29 m from tip to tip, 20 m long. Invented, and nobody's.
//   plane(big, small, { ground })     returns { lamps }
import { word } from '../town_streets/things.js';
import { loft, wing } from './shapes.js';

const NOSE_UP = 0.215, STANDS = 2.7;   // it sits on its tail: how far the nose stands up, how high its middle hangs over the ground
const SKINS = 'chrome', ENGINE = 2.95;
const turning = (w, x, y, z, bent) => { w.at(x, y, z, { rz: 0.35 }, () => { w.cyl('grey', 0.2, 0.06, 0.42, 0, 0, 0.12, { axis: 'z', seg: 14 }); for (let i = 0; i < 3; i++) w.at(0, 0, 0, { rz: i * 2.0944 }, () => { const b = bent && i === 1 ? -0.75 : 0; w.box('black', 0.24, 1.0, 0.05, 0, 0.14, 0.05, { ry: 0.35 }); w.at(0, 1.12, 0.05, { rx: b }, () => { w.box('black', 0.21, 0.52, 0.045, 0, 0, 0, { ry: 0.28 }); w.box('mustard', 0.18, 0.12, 0.05, 0, 0.5, 0, { ry: 0.28 }); }); }); }); };

export function plane(big, small, { ground }) {
  const on = (w, fn) => w.at(0, STANDS, 0, { rx: -NOSE_UP, rz: 0.012 }, fn);
  on(big, () => {
    loft(big, SKINS, [[-10.7, 0.06, 0.86, 1.02], [-9.6, 0.26, 0.5, 1.14], [-7.4, 0.6, 0.02, 1.24], [-4.6, 0.98, -0.62, 1.26], [-1.6, 1.22, -1.14, 1.26], [1.5, 1.26, -1.26, 1.26], [4.8, 1.25, -1.26, 1.25], [6.5, 1.14, -1.2, 1.02], [7.7, 0.92, -1.06, 0.5], [8.6, 0.62, -0.86, 0.06], [9.15, 0.3, -0.62, -0.22], [9.3, 0.06, -0.46, -0.36]], 0.94, 28);
    loft(big, 'glasspane', [[5.5, 0.5, 0.95, 1.2], [5.85, 0.88, 0.75, 1.52], [6.5, 0.9, 0.62, 1.5], [7.2, 0.8, 0.4, 1.12], [7.75, 0.62, 0.3, 0.68]], 0.7, 20); loft(big, SKINS, [[4.4, 0.4, 1.1, 1.26], [5.2, 0.8, 0.9, 1.5], [6.05, 0.86, 0.95, 1.58], [6.5, 0.7, 1.2, 1.56]], 0.8, 18); big.box('black', 0.5, 0.02, 1.0, 0, 0.36, 7.9, { rx: 0.52 });
    // wings, low, their outer halves swept back and rising; one tip is painted where the old one went
    for (const k of [-1, 1]) { wing(big, SKINS, [[k * 0.4, 3.1, 4.5, 0.72, -0.86], [k * 4.4, 3.0, 4.2, 0.66, -0.8]]); wing(big, SKINS, [[k * 4.4, 3.0, 4.2, 0.66, -0.8], [k * 13.2, 1.45, 2.0, 0.26, 0.02]]); wing(big, k > 0 ? 'mustard' : SKINS, [[k * 13.2, 1.45, 2.0, 0.26, 0.02], [k * 14.1, 1.05, 1.45, 0.17, 0.1], [k * 14.5, 0.55, 0.6, 0.06, 0.13]]);
      wing(big, SKINS, [[k * 0.1, -7.5, 2.3, 0.24, 0.72], [k * 3.2, -8.0, 1.6, 0.15, 0.76], [k * 4.0, -8.5, 0.8, 0.07, 0.77]]);
      // an engine: its long house, the cowl with a dark mouth and the cylinders in it, the soot behind
      const x = k * ENGINE; big.at(x, -0.62, 0, 0, () => { loft(big, SKINS, [[-1.4, 0.08, -0.12, 0.1], [0, 0.5, -0.5, 0.42], [1.8, 0.72, -0.72, 0.62], [3.7, 0.76, -0.76, 0.7]], 0.95, 22); loft(big, 'grey', [[3.7, 0.8, -0.82, 0.78], [4.3, 0.83, -0.85, 0.81], [4.75, 0.74, -0.76, 0.72]], 1, 24); big.cyl('black', 0.64, 0.64, 0.05, 0, -0.02, 4.75, { axis: 'z', seg: 24 }); big.ring('grey', 0.7, 0.075, 0, -0.02, 4.76, { seg: 28 }); }); turning(big, x, -0.64, 4.85, k < 0);
      for (let i = 0; i < 9; i++) { const a = i * Math.PI * 2 / 9; small.cyl('grey', 0.075, 0.075, 0.12, x + 0.43 * Math.cos(a), -0.64 + 0.43 * Math.sin(a), 4.78, { axis: 'z', seg: 8 }); }
      // a leg and its wheel
      for (const s of [-0.24, 0.24]) big.tube('grey', [[x + s, -1.1, 2.3], [x + s, -2.74, 2.6]], 0.06, 7); big.tube('grey', [[x, -1.2, 0.9], [x, -2.5, 2.5]], 0.045, 6); big.cyl('black', 0.58, 0.58, 0.32, x, -2.75, 2.6, { axis: 'x', seg: 24 }); big.cyl('enamel', 0.27, 0.27, 0.34, x, -2.75, 2.6, { axis: 'x', seg: 16 }); }
    wing(big, SKINS, [[0.9, -5.9, 4.4, 0.26], [1.7, -7.1, 3.3, 0.24], [3.4, -8.5, 2.05, 0.18], [4.0, -9.1, 1.2, 0.08]], true); wing(big, 'coral', [[2.5, -7.74, 2.75, 0.24], [3.1, -8.24, 2.3, 0.215]], true);   // the fin and its stripe
    big.tube('grey', [[0, 0.2, -8.9], [0, -0.35, -9.2]], 0.05, 6); big.cyl('black', 0.27, 0.27, 0.16, 0, -0.48, -9.2, { axis: 'x', seg: 16 });
    // the cabin's windows; a lamp is lit behind them
    for (const k of [-1, 1]) for (let i = 0; i < 7; i++) if (!(k > 0 && i === 0)) big.box('glass', 0.05, 0.44, 0.52, k * (1.21 - (i < 1 ? 0.05 : 0)), 0.2, -2.9 + i * 1.12);
    big.box('black', 0.06, 1.5, 1.35, 1.045, -0.72, -3.55); });   // the door stands open
  on(small, () => { for (const k of [-1, 1]) small.at(k * 1.272, 0, 5.35, k * Math.PI / 2, () => word(small, 'black', 'LATE AGAIN', 0.3, -0.12, 0)); for (let i = 0; i < 12; i++) small.ring('grey', 1.262, 0.006, 0, 0, -1 + i * 0.5, { seg: 40 }); });
  // steps up to the door, and under the wing the rest of the household
  const step = (w) => { for (let i = 0; i < 3; i++) w.box('timber', 0.75, 0.22 * (i + 1), 1.2, 1.95 - i * 0.32 + 0.35, 0, -3.5); }; step(small);
  const T = [8.6, -2.6], y = ground(...T); small.at(T[0], y, T[1], 0.3, () => { small.cyl('timber', 0.62, 0.62, 0.05, 0, 0.7, 0, { seg: 24 }); small.cyl('grey', 0.05, 0.05, 0.7, 0, 0, 0, { seg: 8 }); small.cyl('grey', 0.32, 0.28, 0.04, 0, 0, 0, { seg: 16 }); small.cyl('teal', 0.07, 0.055, 0.2, 0.2, 0.75, 0.1, { seg: 12 });
    for (const [a, paint] of [[0.4, 'coral'], [2.7, 'mint']]) small.at(1.15 * Math.sin(a), 0, 1.15 * Math.cos(a), a + Math.PI, () => { small.box(paint, 0.48, 0.05, 0.46, 0, 0.44, 0); small.box(paint, 0.48, 0.5, 0.04, 0, 0.5, -0.24, { rx: -0.16 }); for (const [p, q] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) small.cyl('grey', 0.016, 0.016, 0.46, p, 0, q, { seg: 6 }); }); });
  for (const [x, z, paint] of [[5.2, -4.9, 'red'], [5.9, -4.6, 'teal'], [-4.6, -3.2, 'mustard']]) big.at(x, ground(x, z), z, 0, () => { big.cyl(paint, 0.29, 0.29, 0.88, 0, -0.02, 0, { seg: 18 }); small.at(x, ground(x, z), z, 0, () => { for (const q of [0.28, 0.58]) small.ring(paint, 0.295, 0.014, 0, q, 0, { rx: Math.PI / 2, seg: 24 }); }); });
  // a string of lamps from the wing's tip to a post
  const post = [11.6, -6.4], a = [13.1, STANDS + 0.5, 1.0], b = [post[0], ground(...post) + 3.3, post[1]]; big.cyl('timber', 0.07, 0.05, 3.7, post[0], ground(...post) - 0.35, post[1], { seg: 8 }); const line = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 0.75 * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; }); small.tube('black', line, 0.01, 4); line.forEach(([x, q, z], i) => { if (i % 2) small.ball('bulb', 0.06, x, q - 0.09, z, 1); });
  return { lamps: [{ at: [10.6, 2.8, -2.6], power: 5, reach: 11, colour: [1, 0.72, 0.42] }, { at: [2.6, 2.6, -3.6], power: 3, reach: 7, colour: [1, 0.72, 0.42] }] };
}
