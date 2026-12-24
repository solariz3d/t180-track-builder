// app/home/world/areas/dishes/index.js: THE LISTENING FIELD, on the shelf past the cave: nine white dishes, all turned the same way, and beside the road the camp of those who
// wait with them. They have been here some while: a caravan, a tent, chairs, a telescope, a board that counts the nights. Everything at the camp looks where the dishes look.
// Own metres: the road runs along z = 79, and who comes from the hub comes from +x (../plan.js BESIDE).
import { raise, put, fence, word, painting } from '../../props/index.js';
import { dish, apron, strip } from './dish.js';

const TAU = Math.PI * 2, PI = Math.PI, sides = [-1, 1];
export const LOOK = 0.52, UP = 0.66;   // the one way they all look: radians from +z toward +x, and up
export const FIELD = [[-100, -28], [-50, -28], [0, -28], [50, -28], [100, -28], [-75, 14], [-25, 14], [25, 14], [75, 14]], BARE = 6;
const HUT = [50, 2], STOP = [62, 64, 27, 10], CAMP = [66, 44];   // the hut; the place to pull in: its middle, half its length and depth; the camp's middle

function telescope(w, x, z) { w.at(x, w.ground(x, z), z, LOOK, () => { for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + 0.5; w.tube('timber', [[0.5 * Math.sin(a), 0, 0.5 * Math.cos(a)], [0.05 * Math.sin(a), 1.25, 0.05 * Math.cos(a)]], 0.028, 6); } w.cyl('black', 0.08, 0.08, 0.14, 0, 1.22, 0, { seg: 10 });
  w.at(0, 1.44, 0, { rx: -UP }, () => { w.cyl('enamel', 0.12, 0.12, 1.5, 0, 0, 0.2, { axis: 'z', seg: 18 }); w.cyl('black', 0.14, 0.14, 0.2, 0, 0, 0.98, { axis: 'z', seg: 18 }); w.cyl('redgloss', 0.125, 0.125, 0.06, 0, 0, 0.1, { axis: 'z', seg: 18 }); w.cyl('black', 0.045, 0.045, 0.24, 0, 0, -0.64, { axis: 'z', seg: 10 }); w.cyl('chrome', 0.025, 0.025, 0.34, 0, 0.16, 0, { axis: 'z', seg: 8 }); }); }); }
// their own: an umbrella's ribs and kitchen foil on a fence post, with a wire to the caravan
function homemade(w, x, z) { const y = w.ground(x, z); w.cyl('timber', 0.06, 0.05, 2.2, x, y - 0.3, z, { seg: 7 }); w.at(x, y + 1.95, z, { ry: LOOK, rx: -UP }, () => { for (let i = 0; i < 8; i++) { const a = i * TAU / 8, b = a + TAU / 8, m = (a + b) / 2, P = (q, t, d) => [q * Math.cos(t), q * Math.sin(t), d]; for (const back of [0, 1]) w.plate('chrome', [P(0.03, a, 0), P(0.75, a, 0.26), P(0.72, m, 0.24), P(0.03, b, 0)], 0.006); w.plate('chrome', [P(0.03, a, 0), P(0.72, m, 0.24), P(0.75, b, 0.26), P(0.03, b, 0)], 0.006); w.tube('black', [P(0, a, -0.01), P(0.76, a, 0.25)], 0.008, 4); } w.cyl('timber', 0.015, 0.015, 0.85, 0, 0, 0.3, { axis: 'z', seg: 6 }); w.cyl('mustard', 0.05, 0.05, 0.12, 0, 0, 0.74, { axis: 'z', seg: 10 }); }); }
function radio(w) { w.box('brown', 0.62, 0.34, 0.26, 0, 0, 0); w.box('cream', 0.3, 0.2, 0.012, -0.12, 0.07, 0.135); for (const y of [0.09, 0.22]) w.cyl('chrome', 0.035, 0.035, 0.03, 0.2, y, 0.14, { axis: 'z', seg: 10 }); w.tube('chrome', [[0.26, 0.34, -0.08], [0.42, 1.15, -0.2]], 0.006, 4); }

export function make(w, ground) {
  for (const [i, [x, z]] of FIELD.entries()) dish(w, x, z, { turn: LOOK, up: UP, bare: i === BARE, seed: i + 3 });
  // the hut they all lead to, each by a covered cable; the painter has been at its door
  const [hx, hz] = HUT, hy = Math.min(ground(hx - 3, hz), ground(hx + 3, hz), ground(hx, hz + 2.5)); (w.stood ||= []).push({ x: hx, z: hz, r: 4.5 });
  w.at(hx, hy, hz, 0, () => { w.box('concrete', 6, 3.4, 4.4, 0, -0.4, 0); w.box('concrete', 6.7, 0.24, 5.1, 0, 3.0, 0); w.box('old green', 1.3, 2.25, 0.08, -1.6, 0.05, 2.2); w.box('glasspane', 1.7, 0.6, 0.05, 1.1, 1.75, 2.2); w.fine(() => { w.box('zinc', 1.86, 0.07, 0.12, 1.1, 1.68, 2.21); w.box('chrome', 0.05, 0.16, 0.08, -1.12, 1.05, 2.26); w.box('zinc', 0.9, 0.7, 0.6, 2.2, 3.24, -1); for (let i = 0; i < 5; i++) w.box('black', 0.5, 0.03, 0.02, -2.6, 2.3 + i * 0.08, 2.21); w.cyl('zinc', 0.06, 0.06, 3.6, 2.4, 3.2, 1.2, { seg: 8 }); w.tube('zinc', [[1.8, 6.4, 1.2], [3, 6.4, 1.2]], 0.02, 4); w.tube('zinc', [[2, 6.0, 1.2], [2.8, 6.0, 1.2]], 0.02, 4); }); painting(w, 'hare', -1.6, 1.15, 2.25, 0, 0.9); });
  w.fine(() => { for (const row of [[-100, -50, 0, 50, 100].map((x) => [x, -19]), [-75, -25, 25, 75].map((x) => [x, 7])]) strip(w, 'concrete', row, 0.55); strip(w, 'concrete', [[50, -18.7], [50, -1]], 0.55); });
  // the one that is being mended: its panels on the ground, a ladder, the tins
  const [bx, bz] = FIELD[BARE]; put(w, 'planks', bx + 8, bz + 3, 0.5); put(w, 'crate', bx + 5.5, bz + 6, 0.3, { open: true }); put(w, 'tins', bx + 4, bz + 5, 0.7); put(w, 'ladder', bx + 1.2, bz + 3.9, PI, { high: 5.2, lean: 0.3 }); for (let i = 0; i < 4; i++) w.at(bx - 6 + i * 0.1, ground(bx - 6, bz + 5) + 0.06 + i * 0.07, bz + 5, { ry: 0.3 + i * 0.07 }, () => w.box('old white', 2.4, 0.05, 2.9, 0, 0, 0));

  // ---- by the road ----
  const [sx, sz, sw, sd] = STOP, [cx, cz] = CAMP; apron(w, 'gravel', sx, sz, sw, sd);
  put(w, 'caravan', cx + 11, cz - 2, -PI / 2 - 0.12, { paint: 'mint', lit: true, awning: true }); put(w, 'tent', cx - 10, cz - 3, 0.35, { paint: 'ochre', lit: true });
  for (const [x, z, paint, d] of [[cx - 3.1, cz + 0.4, 'coral', 0.05], [cx - 1.9, cz + 0.9, 'green', -0.04], [cx - 0.7, cz + 0.6, 'mustard', 0.07], [cx + 0.7, cz + 1.0, 'sky', 0]]) put(w, 'chair', x, z, LOOK + d, { paint });
  telescope(w, cx + 2.6, cz + 1.9); homemade(w, cx + 5.4, cz + 3.4); const tx = cx - 1.2, tz = cz - 1.9; put(w, 'table', tx, tz, 0.12);
  w.at(tx, ground(tx, tz) + 0.745, tz, 0.12, () => { w.at(-0.35, 0, 0, 0.2, () => radio(w)); for (const [x, z, s] of [[0.2, 0.15, 'enamel'], [0.42, -0.12, 'redgloss']]) w.cyl(s, 0.045, 0.04, 0.1, x, 0, z, { seg: 10 }); w.cyl('chrome', 0.06, 0.06, 0.3, 0.62, 0, 0.02, { seg: 10 }); w.box('cream', 0.32, 0.02, 0.24, 0.12, 0, -0.2, { ry: 0.3 }); });
  // a lantern on a pole over the table
  w.at(tx + 1.2, ground(tx + 1.2, tz), tz, 0, () => { w.cyl('timber', 0.045, 0.035, 2.7, 0, -0.3, 0, { seg: 7 }); w.tube('timber', [[0, 2.3, 0], [-0.6, 2.42, 0]], 0.022, 5); w.cyl('black', 0.09, 0.05, 0.08, -0.55, 2.28, 0, { seg: 10 }); w.ball('bulb', 0.07, -0.55, 2.18, 0, 1); w.cyl('black', 0.08, 0.08, 0.04, -0.55, 2.06, 0, { seg: 10 }); });
  put(w, 'barrel', cx - 5.4, cz + 1.8, 0, { paint: 'brown', open: true }); put(w, 'crate', cx + 1.6, cz - 2.6, 0.5); put(w, 'crate', cx + 2.6, cz - 2.9, 1.1, { open: true }); put(w, 'pallet', cx - 6.8, cz + 0.2, 0.4); put(w, 'barrel', cx + 17, cz + 0.5, 0, { paint: 'sky' }); put(w, 'barrel', cx + 17.7, cz + 1.0, 0, { paint: 'mustard' });
  put(w, 'car', cx - 18, cz + 7, 1.9, { kind: 'pickup', paint: 'teal', bonnet: 'up' });
  // what they have written: for who comes, for who stops, and for themselves
  put(w, 'sign', 112, 69, 1.15, { w: 3.6, h: 1.5, text: ['PLEASE DRIVE', 'QUIETLY'], ink: 'brown', paint: 'cream' }); put(w, 'sign', cx + 24, cz + 9, 0.75, { w: 2.6, h: 1.1, foot: 0.7, text: ['THEY ARE', 'LISTENING'], ink: 'red', paint: 'cream' });
  put(w, 'sign', cx - 6.6, cz - 5.2, 0.3, { w: 2.5, h: 1.5, foot: 0.8, text: ['NIGHT 4018', 'NOTHING YET'], ink: 'cream', paint: 'green' }); put(w, 'sign', -112, 69, -1.15, { w: 3.2, h: 1.3, text: ['THANK YOU', 'CARRY ON'], ink: 'brown', paint: 'cream' });
  fence(w, [[-118, 46], [-60, 45], [0, 45], [30, 46]], { gone: 0.18, seed: 4 });

  const warm = [1, 0.72, 0.42], cy = ground(cx, cz);
  return { lamps: [{ at: [tx + 0.65, ground(tx, tz) + 2.1, tz + 0.1], power: 3, reach: 12, colour: warm }, { at: [cx + 9, cy + 2.0, cz + 2.2], power: 1.8, reach: 8, colour: warm }, { at: [77.5, ground(77, 24) + 1.2, 25], power: 7, reach: 24, colour: warm }],
    paved: [{ x: sx, z: sz, w: sw * 1.86, d: sd * 1.86 }], feet: [{ x: sx, z: sz, w: sw * 2 + 2, d: sd * 2 + 2 }, { x: cx, z: cz, w: 40, d: 14 }] };
}
export const build = (ctx, place, kit) => raise(ctx, place, kit, make, { name: 'dishes', radius: 128, size: 1024 });
