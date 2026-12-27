// app/home/world/areas/gooseneck/boat.js: THE BOAT IN THE BEND. A river cut this canyon and left its gravel on the inside of the bend, as rivers do; and with the gravel, a boat, and the post its
// floods were read off. Own frame: the bow at +z, the road on the +x side.
//   boat(big, small, { ground })     returns { lamps }
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { word, number } from '../town_streets/things.js';
import { skin } from './shapes.js';

// the hull by its frames: [z, half its beam, its keel, its sheer], from the stern to the stem; and where the paint changes
const FRAMES = [[-5.9, 1.15, 0.62, 1.75], [-5.2, 1.4, 0.3, 1.66], [-3.4, 1.68, 0.06, 1.56], [-0.8, 1.78, 0, 1.52], [1.8, 1.66, 0, 1.6], [3.8, 1.26, 0.05, 1.8], [5.2, 0.72, 0.2, 2.04], [6.1, 0.26, 0.5, 2.26], [6.5, 0.05, 1.0, 2.38]], LINE = 0.78;
const at = ([z, b, k, s], t) => { const y = s - (s - k) * t, u = t; return [b * (1 - u ** 3.2) ** 0.62, y, z]; };   // t: 0 at the sheer, 1 at the keel
const side = (f, t0, t1, n) => Array.from({ length: n + 1 }, (_, i) => at(f, t0 + (t1 - t0) * i / n)), both = (l) => [...l.map(([x, y, z]) => [-x, y, z]), ...[...l].reverse()], under = (f) => Math.min(0.96, Math.max(0.05, (f[3] - LINE) / (f[3] - f[2])));

export async function boat(big, small, { ground, rest }) {
  // the bar the river left: stones of every size, big ones along the hull, small ones further out, all of them worn round and half in the sand
  for (let i = 0; i < 150; i++) { const a = i * 2.39996, f = Math.sqrt((i + 0.5) / 150), r = 2.2 + 8.6 * f, x = 0.68 * r * Math.cos(a) + 0.8 * Math.sin(i * 7.1), z = 1.2 * r * Math.sin(a) + 0.8 * Math.sin(i * 3.7), s = (0.09 + 0.36 * ((i * 0.618) % 1) ** 3) * (1.25 - 0.6 * f); (s > 0.2 ? big : small).put(i % 5 ? 'sandstone' : 'concrete', () => { const g = new THREE.IcosahedronGeometry(s, 1).scale(1, 0.62, 0.8 + 0.5 * ((i * 0.37) % 1)).rotateY(i * 1.7); g.computeVertexNormals(); return g.translate(x, ground(x, z) + s * 0.14, z); }); }
  await rest(); const deep = Math.min(ground(0, 0), ground(0, 4), ground(0, -4)) - 0.16;   // the keel has settled
  big.at(0, deep, 0, { rz: -0.15, rx: 0.02 }, () => {
    for (const k of [-1, 1]) for (const [paint, a, b] of [['coral', null, 1], ['white', 0, null]]) skin(big, paint, FRAMES.map((f) => side(f, a ?? under(f), b ?? under(f), 7).map(([x, y, z]) => [k * x, y, z])), { closed: false });
    skin(big, 'white', [FRAMES[0]].flatMap((f) => [both(side(f, 0, 1, 8)), both(side(f, 0, 1, 8)).map(([x, y, z]) => [x * 0.98, y, z + 0.06])]));   // the transom
    const deck = FRAMES.slice(0, -1); for (let i = 0; i + 1 < deck.length; i++) { const [a, b] = [deck[i], deck[i + 1]]; big.plate('timber', [[-a[1] * 0.99, a[3] - 0.12, a[0]], [a[1] * 0.99, a[3] - 0.12, a[0]], [b[1] * 0.99, b[3] - 0.12, b[0]], [-b[1] * 0.99, b[3] - 0.12, b[0]]], 0.05); }
    for (const k of [-1, 1]) { big.tube('teal', FRAMES.map(([z, b, , s]) => [k * (b + 0.02), s, z]), 0.065, 7); small.tube('teal', FRAMES.map((f) => { const [x, y, z] = at(f, 0.3); return [k * (x + 0.02), y, z]; }), 0.035, 6); }
    big.tube('timber', [[0, 0.2, 5.4], [0, 1.0, 6.45], [0, 2.75, 6.75]], 0.09, 8); big.box('timber', 0.09, 0.12, 9.6, 0, -0.1, -0.6);
    // the rudder and its wheel, dry
    big.box('coral', 0.06, 1.35, 0.8, 0, 0.0, -6.35); big.tube('timber', [[0, 1.2, -6.1], [0, 2.05, -5.2]], 0.05, 6); for (let i = 0; i < 3; i++) small.at(0, 0.42, -5.95, { rz: i * 2.094 }, () => small.box('mustard', 0.2, 0.42, 0.04, 0, 0.06, 0, { ry: 0.5 }));
    // the house: a low cabin and the wheel's own room, with a lid over it
    big.box('white', 2.1, 0.95, 3.6, 0, 1.4, -2.6); big.box('teal', 2.36, 0.09, 3.9, 0, 2.35, -2.6); big.box('white', 1.9, 1.0, 1.9, 0, 1.4, 0.4); big.box('teal', 2.4, 0.1, 2.5, 0, 3.42, 0.3); for (const a of [-1, 1]) for (const b of [-1, 1]) big.box('white', 0.12, 1.1, 0.12, a * 0.89, 2.38, 0.4 + b * 0.89);
    for (let i = 0; i < 4; i++) big.at(0, 0, 0.4, i * Math.PI / 2, () => big.box('glass', 1.68, 0.86, 0.03, 0, 2.45, 0.9)); for (const k of [-1, 1]) for (const z of [-3.6, -2.6, -1.6]) { small.cyl('teal', 0.24, 0.24, 0.05, k * 1.06, 1.95, z, { axis: 'x', seg: 18 }); small.cyl('glass', 0.17, 0.17, 0.06, k * 1.07, 1.95, z, { axis: 'x', seg: 18 }); }
    for (const k of [-1, 1]) small.at(k * 1.24, -0.16, 0.4, k * Math.PI / 2, () => { small.box('teal', 2.3, 0.44, 0.05, 0, 3.02, 0); word(small, 'enamel', 'PATIENCE', 0.25, 3.12, 0.03); });
    // the mast, its stays, and the lantern somebody still lights
    big.cyl('timber', 0.085, 0.05, 5.2, 0, 1.4, 2.5, { seg: 10 }); big.tube('timber', [[0, 3.6, 2.5], [0, 3.95, 4.9]], 0.04, 6); for (const p of [[-1.5, 1.6, 2.2], [1.5, 1.6, 2.2], [0, 2.35, 6.4]]) small.tube('black', [[0, 6.4, 2.5], p], 0.012, 4);
    small.tube('black', [[0, 3.95, 4.85], [0, 3.62, 4.85]], 0.012, 4); small.cyl('teal', 0.15, 0.06, 0.14, 0, 3.5, 4.85, { seg: 12 }); small.cyl('bulb', 0.1, 0.1, 0.24, 0, 3.26, 4.85, { seg: 12 }); small.cyl('teal', 0.14, 0.14, 0.05, 0, 3.21, 4.85, { seg: 12 });
    small.ring('coral', 0.3, 0.07, 1.0, 2.0, -0.95, { ry: Math.PI / 2, seg: 24 }); small.tube('timber', [[-1.0, 1.66, -4.4], [-0.6, 1.66, 2.0]], 0.035, 6); for (let i = 0; i < 4; i++) small.ring('straw', 0.3 - i * 0.05, 0.03, 0.5, 1.72 + i * 0.045, 3.6, { rx: Math.PI / 2, seg: 20 });
  });
  // two spars hold it up on the low side; its anchor lies out along the chain, and nothing pulls on it
  for (const z of [-2.8, 1.9]) big.tube('timber', [[3.2, ground(3.2, z + 0.3) - 0.1, z + 0.3], [1.86, deep + 1.22, z]], 0.09, 8);
  small.tube('black', [[0.2, deep + 2.1, 6.5], [0.7, deep + 0.75, 7.4], [1.6, 0.06, 8.6], [2.9, 0.04, 9.6]], 0.03, 5); small.at(3.2, 0.12, 9.8, { ry: 0.8, rz: 1.35 }, () => { small.cyl('black', 0.055, 0.055, 1.5, 0, 0, 0, { seg: 8 }); small.ring('black', 0.52, 0.06, 0, 0.5, 0, { seg: 20, arc: Math.PI }); small.cyl('black', 0.04, 0.04, 0.9, 0, 1.3, 0, { axis: 'z', seg: 8 }); });
  // the river's post: a metre white, a metre black, and where the worst of them came to
  const gx = 6.4, gz = 5.6, gy = ground(gx, gz); big.at(gx, gy, gz, 0.35, () => { big.box('concrete', 1, 0.7, 1, 0, -0.45, 0); big.box('timber', 0.3, 11.2, 0.3, 0, 0, 0); for (let m = 0; m < 10; m++) big.box(m % 2 ? 'black' : 'white', 0.5, 1, 0.04, 0, 0.3 + m, 0.17); big.box('red', 2.3, 0.1, 0.08, 0.6, 9.55, 0.22); big.box('white', 2.0, 0.62, 0.05, 1.0, 9.72, 0.2); });
  small.at(gx, gy, gz, 0.35, () => { for (let m = 1; m < 10; m++) number(small, m % 2 ? 'enamel' : 'black', m, 0.34, 0.42 + m, 0.2); for (let m = 0; m < 10; m++) for (let k = 1; k < 5; k++) small.box(m % 2 ? 'enamel' : 'black', k === 2 ? 0.2 : 0.12, 0.022, 0.012, -0.15, 0.3 + m + k * 0.2, 0.193); small.at(1.0, 0, 0, 0, () => word(small, 'red', 'FLOOD LINE', 0.23, 9.92, 0.24)); });
  // a plank on two stones, to sit and look at it from
  const [px, pz] = [7.6, -3.4], py = ground(px, pz); small.at(px, py, pz, -Math.PI / 2, () => { for (const s of [-0.8, 0.8]) small.box('sandstone', 0.42, 0.5, 0.4, s, -0.12, 0, { ry: s }); small.box('timber', 2.3, 0.07, 0.36, 0, 0.38, 0); });
  return { lamps: [{ at: [0.6, 3.4, 4.9], power: 5, reach: 12, colour: [1, 0.68, 0.36] }, { at: [0.4, 2.6, 0.4], power: 2.2, reach: 6, colour: [1, 0.7, 0.4] }] };
}
