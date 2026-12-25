// app/home/world/areas/old_planes/home.js: THE ONE THAT IS LIVED IN: a hauler's body without wings or tail, set on sleepers along the road, the side to the road cut open into a room with a deck before
// it. The roof of the deck is a wing; the lamp inside is the yard's one light by night.
//   home(w, x, z) -> { lamps }    its middle at x, z; it lies along x and opens to +z
import { put, rnd } from '../../props/index.js';
import { body, slab, prop } from './plane.js';

const TAU = Math.PI * 2, PI = Math.PI, R = 2, MID = 2.75, FLOOR = 1.45;   // m: the skin's radius, how high its middle lies, and the floor in it
const GAP = [PI - 0.78, PI + 0.68], ROOM = [-3, 3.6];                       // what is cut away: so much of the way round, and from where to where along it

export function home(w, x, z) {
  const G = w.ground, y = Math.max(G(x - 6, z), G(x + 6, z), G(x, z), G(x, z + 4)), r = rnd(5); (w.stood ||= []).push({ x: x - 5, z, r: 4 }, { x: x + 5, z, r: 4 });
  // the body: in this frame its nose is to +z and the opening to -x; turned a quarter, they are +x and +z
  w.at(x, y, z, PI / 2, () => {
    const ring = (a, b, o = {}) => { body(w, 'zinc', [[a, R, R, MID], [b, R, R, MID]], { n: 32, ...o }); body(w, 'cream', [[a, R - 0.09, R - 0.09, MID], [b, R - 0.09, R - 0.09, MID]], { n: 32, ...o, inner: true }); };
    ring(-8, ROOM[0]); ring(ROOM[1], 6.4); ring(...ROOM, { from: GAP[1] - TAU, to: GAP[0] });
    // the cut edge, bound with timber; a ring at each end of it
    for (const a of GAP) { const c = [(R - 0.04) * Math.cos(a), MID + (R - 0.04) * Math.sin(a)]; w.tube('timber', [[...c, ROOM[0]], [...c, ROOM[1]]], 0.07, 6); } for (const q of ROOM) for (let i = 0; i < 6; i++) { const at = (t) => { const a = GAP[0] + (GAP[1] - GAP[0]) * t / 6; return [(R - 0.04) * Math.cos(a), MID + (R - 0.04) * Math.sin(a), q]; }; w.tube('timber', [at(i), at(i + 1)], 0.07, 6); }
    body(w, 'old coral', [[-6.6, R + 0.012, R + 0.012, MID], [-5.4, R + 0.012, R + 0.012, MID]], { n: 32 });
    // the nose: all panes, dark by night, so that the open room is the one light; the tail end is boarded up, with a door in it
    body(w, 'zinc', [[6.4, R, R, MID], [7.4, 1.86, 1.84, MID - 0.06]], { n: 32 }); body(w, 'glasspane', [[7.4, 1.84, 1.82, MID - 0.06], [8.7, 1.3, 1.25, MID - 0.25], [9.5, 0.55, 0.5, MID - 0.45], [9.7, 0.05, 0.05, MID - 0.5]], { n: 20 }); w.fine(() => { for (let i = 0; i < 10; i++) { const c = Math.cos(i * TAU / 10), s = Math.sin(i * TAU / 10); w.tube('zinc', [[1.85 * c, MID - 0.06 + 1.83 * s, 7.4], [1.31 * c, MID - 0.25 + 1.26 * s, 8.7], [0.56 * c, MID - 0.45 + 0.51 * s, 9.5]], 0.035, 5); } }); w.ring('zinc', 1.32, 0.04, 0, MID - 0.25, 8.7, { seg: 20 });
    w.cyl('timber', R - 0.05, R - 0.05, 0.08, 0, MID, -7.9, { axis: 'z', seg: 24 }); w.box('old teal', 0.95, 2.05, 0.08, 0, FLOOR, -7.98); w.fine(() => { for (const k of [-1.2, -0.72, 0.72, 1.2]) w.box('brown', 0.02, 2.6, 0.02, k, 1.5, -7.95); w.cyl('chrome', 0.04, 0.04, 0.08, 0.33, FLOOR + 1, -8.05, { axis: 'z', seg: 8 }); });
    for (const q of [-7, -4.6, 5]) w.cyl('glass', 0.27, 0.27, 2 * R + 0.03, 0, MID + 0.35, q, { axis: 'x', seg: 14 });
    for (const q of [-6, 0.4, 5.4]) { w.box('timber', 3.4, 0.36, 0.4, 0, -0.1, q); w.box('timber', 3.0, 0.34, 0.36, 0, 0.26, q); for (const k of [-1, 1]) w.box('timber', 0.5, 0.65, 0.34, k * 1.12, 0.6, q, { rz: k * 0.35 }); }
    w.box('timber', 3.0, 0.07, 14.2, 0, FLOOR - 0.07, -0.8);
    // the room: a bed, a table under the window, a stove with its pipe through the roof, books, a rug, a lamp
    w.fine(() => { w.sky = 0.6; w.box('timber', 0.95, 0.35, 2.1, 1.1, FLOOR, 2.3); w.box('cream', 0.92, 0.16, 2.05, 1.1, FLOOR + 0.35, 2.3); w.box('coral', 0.96, 0.08, 1.35, 1.1, FLOOR + 0.47, 1.97); w.box('white', 0.6, 0.12, 0.38, 1.1, FLOOR + 0.51, 3.05); w.box('red', 1.7, 0.02, 2.4, -0.4, FLOOR, 0.3); w.box('mustard', 1.3, 0.022, 0.2, -0.4, FLOOR, 0.9); w.box('mustard', 1.3, 0.022, 0.2, -0.4, FLOOR, -0.3);
      w.box('timber', 0.7, 0.05, 1.3, 1.2, FLOOR + 0.75, 0); for (const q of [-0.55, 0.55]) w.box('timber', 0.06, 0.75, 0.06, 0.95, FLOOR, q); w.cyl('teal', 0.06, 0.08, 0.2, 1.2, FLOOR + 0.8, 0.3, { seg: 10 }); w.cyl('enamel', 0.045, 0.04, 0.09, 1.0, FLOOR + 0.8, -0.2, { seg: 10 }); w.cyl('timber', 0.18, 0.18, 0.45, 0.4, FLOOR, 0.1, { seg: 12 });
      w.cyl('black', 0.3, 0.3, 0.75, 0.95, FLOOR + 0.12, -2.0, { seg: 16 }); w.cyl('black', 0.07, 0.07, 3.2, 0.95, FLOOR + 0.85, -2.0, { seg: 10 }); w.cyl('zinc', 0.18, 0.04, 0.14, 0.95, FLOOR + 4.05, -2.0, { seg: 12 }); w.box('orange', 0.02, 0.14, 0.24, 0.64, FLOOR + 0.35, -2.0);
      w.box('timber', 0.28, 0.04, 1.8, 1.55, FLOOR + 1.55, 1.2); for (let i = 0; i < 15; i++) w.box(['red', 'teal', 'mustard', 'cream', 'brown'][Math.floor(r() * 5)], 0.18, 0.2 + 0.08 * r(), 0.07, 1.52, FLOOR + 1.59, 0.5 + i * 0.09); w.sky = 1;
      w.tube('black', [[0, MID + R - 0.1, 0.3], [0, FLOOR + 2.32, 0.3]], 0.01, 4); w.cyl('green', 0.26, 0.06, 0.16, 0, FLOOR + 2.16, 0.3, { seg: 16 }); w.ball('bulb', 0.08, 0, FLOOR + 2.13, 0.3, 1); });
  });
  // the deck, its steps, and a wing for a roof
  const dy = FLOOR - 0.12, D = [2.1, 5.7]; w.at(x, y, z, 0, () => {
    for (let i = 0; i < 12; i++) w.box('timber', 7.6, 0.06, 0.27, 0.3, dy, D[0] - 0.35 + i * 0.335); for (const q of [-3.3, 0.3, 3.9]) { w.box('timber', 0.14, 0.18, 3.9, q, dy - 0.18, 3.6); for (const s of [2.3, 5.4]) w.box('timber', 0.18, dy + 0.5, 0.18, q, -0.6, s); } for (let i = 0; i < 4; i++) w.box('timber', 1.7, 0.07, 0.36, -1.8, dy - 0.3 * (i + 1), D[1] + 0.2 + i * 0.32); for (const k of [-2.6, -1.0]) w.tube('timber', [[k, dy, D[1]], [k, 0, D[1] + 1.45]], 0.06, 5);
    for (const [q, s, h] of [[-3.5, 5.5, 2.75], [4.1, 5.5, 2.75]]) w.tube('zinc', [[q, dy, s], [q, dy + h, s]], 0.055, 8); w.at(0, 4.47, 3.35, { rx: 0.2 }, () => slab(w, 'zinc', { at: [-5.3, 0, 2.35], chord: 3.7, thick: 0.42 }, { at: [5.6, 0, 1.9], chord: 2.7, thick: 0.26 })); w.at(0, 4.47, 3.35, { rx: 0.2 }, () => slab(w, 'old coral', { at: [4.6, 0.005, 1.94], chord: 2.8, thick: 0.29 }, { at: [5.62, 0.005, 1.9], chord: 2.72, thick: 0.275 }));
    w.fine(() => { for (const [q, s, p, h] of [[3.6, 5.1, 'teal', 0.5], [4.0, 4.3, 'coral', 0.36], [-3.2, 5.2, 'mustard', 0.42]]) { w.cyl(p, 0.16, 0.22, 0.32, q, dy + 0.06, s, { seg: 12 }); for (let i = 0; i < 9; i++) { const a = i * 2.4, l = h * (0.7 + 0.5 * r()); w.side('leaf', [[-0.05, 0], [0.05, 0], [0, l]], 0.012, q + 0.07 * Math.cos(a), dy + 0.34, s + 0.07 * Math.sin(a), { ry: a }); } } });
  });
  for (const [a, b, paint, turn] of [[1.2, 4.6, 'green', 0.1], [2.3, 4.7, 'mustard', -0.15]]) put(w, 'chair', x + a, z + b, turn, { paint, y: y + dy + 0.06 });
  // the wash between the porch and a post, and his mill: a propeller on a mast, a wire down from it
  const line = [[x + 4.1, y + dy + 2.3, z + 5.4], [x + 10.5, y + 2.6, z + 6.6]]; w.cyl('timber', 0.06, 0.05, 3.2, line[1][0], y - 0.4, line[1][2], { seg: 7 }); w.fine(() => { w.tube('black', [line[0], line[0].map((v, i) => (v + line[1][i]) / 2 - (i === 1 ? 0.18 : 0)), line[1]], 0.01, 4); for (const [i, s] of ['white', 'coral', 'sky', 'white', 'mustard'].entries()) { const t = 0.16 + i * 0.17, L = 0.6 + 0.35 * (i % 2); w.at(x + 4.1 + 6.4 * t, line[0][1] + (line[1][1] - line[0][1]) * t - 0.62 * t * (1 - t) - L, z + 5.4 + 1.2 * t, { ry: -0.18, rx: 0.06 * Math.sin(i * 3) }, () => w.box(s, 0.72, L, 0.015, 0, 0, 0)); } });
  const mx = x + 12.5, mz = z - 4, my = G(mx, mz); w.at(mx, my, mz, 0.5, () => { for (let i = 0; i < 3; i++) { const a = i * TAU / 3; w.tube('zinc', [[1.1 * Math.cos(a), -0.2, 1.1 * Math.sin(a)], [0.12 * Math.cos(a), 7, 0.12 * Math.sin(a)]], 0.045, 6); for (const h of [2, 4]) { const q = 1.1 - h * 0.14, b = a + TAU / 3; w.tube('zinc', [[q * Math.cos(a), h, q * Math.sin(a)], [q * Math.cos(b), h, q * Math.sin(b)]], 0.025, 4); } } w.box('old teal', 0.36, 0.36, 1.1, 0, 6.95, 0); w.box('old teal', 0.03, 0.8, 0.9, 0, 6.8, -1.3); w.at(0, 7.13, 0.55, 0, () => prop(w, 1.7, 0.4)); }); w.stood.push({ x: mx, z: mz, r: 1.8 });
  put(w, 'barrel', x - 5.4, z + 3.2, 0, { paint: 'sky', open: true }); put(w, 'crate', x - 6.4, z + 3.4, 0.2); put(w, 'planks', x + 8.4, z + 3.2, 1.4); put(w, 'barrel', x - 4.6, z + 9, 0, { paint: 'brown', open: true }); put(w, 'chair', x - 3.2, z + 9.6, -2.1, { paint: 'coral' });
  const warm = [1, 0.7, 0.4]; return { lamps: [{ at: [x + 0.3, y + FLOOR + 1.9, z + 0.4], power: 2.6, reach: 11, colour: warm }, { at: [x + 1, y + dy + 2.3, z + 4.2], power: 2.4, reach: 12, colour: warm }] };
}
