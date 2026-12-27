// app/home/world/areas/town_streets/bank.js: THE BANK: two storeys behind a face of rough grey stone of about 1905. Windows in pairs in a row above, a doorway between two columns below, a cornice on brackets, and
// over it a stepped parapet with the word cut in it; the walls the street does not see are plain brick. Drawn from a photograph of a stone block that was built for a bank in one of the Nevada camps in 1905.
//
//   bank(big, small)     as hotel(big, small) in hotel.js, in the same frame; its cross street is on -x
import { rng } from '../aqueduct/mesh.js';
import { both, wall, panes, cornice, blocks } from './hotel.js';
import { room, pane } from './fronthands.js';

const PI = Math.PI, W = 16.6, D = 24, G = 4.9, TOP = 9.4;   // m: wide, deep, the upper floor, the walls' top

// the word, its four letters as strokes on a grid of 4 by 6 (the sign maker's own letters, stops/parts.js, have no B and no K)
const WORD = [[[[0, 0], [0, 6], [3, 6], [3.8, 5.3], [3.8, 3.8], [3, 3.1], [0, 3.1]], [[3, 3.1], [4, 2.3], [4, 0.8], [3.1, 0], [0, 0]]], [[[0, 0], [2, 6], [4, 0]], [[0.7, 2], [3.3, 2]]], [[[0, 0], [0, 6], [4, 0], [4, 6]]], [[[0, 0], [0, 6]], [[4, 6], [0, 2.4]], [[1.4, 3.6], [4, 0]]]];
const word = (w, paint, h, x, y, z, t, d, wears = `ink:${paint}`) => WORD.forEach((letter, i) => letter.forEach((l) => { for (let k = 0; k + 1 < l.length; k++) { const q = h / 6, ax = x + (l[k][0] - 11 + i * 6) * q, ay = y + l[k][1] * q, bx = x + (l[k + 1][0] - 11 + i * 6) * q, by = y + l[k + 1][1] * q; w.box(wears, Math.hypot(bx - ax, by - ay) + t * 0.9, t, d, (ax + bx) / 2, (ay + by) / 2 - t / 2, z, { rz: Math.atan2(by - ay, bx - ax) }); } }));

export function bank(big, small = big) {
  const w = both(big, small), r = rng(77), dice = Array.from({ length: 60 }, () => [r() < 0.3, r()]), look = (from, more = {}) => ({ lit: (i) => dice[from + i][0], blind: (i) => (dice[from + i][1] < 0.5 ? 0 : 0.35), ...more }), h = W / 2;
  // the face: eight windows above, a tall barred one on either side of the door
  const up = [-6.9, -5.2, -3.0, -1.3, 1.3, 3.0, 5.2, 6.9].map((x) => [x, G + 1.0, 1.05, 2.1]), tall = [[-5.35, 1.15, 2.5, 2.75], [5.35, 1.15, 2.5, 2.75]], holes = [...up, ...tall];
  wall(w, 'concrete', -h - 0.02, h + 0.02, -0.6, TOP, [...holes, [0, -0.02, 3.2, 3.92]], 0.45); blocks(w, -h, h, 0.55, G - 0.35, [...tall, [0, 0, 5.4, 4.6]], 5); blocks(w, -h, h, G + 0.1, TOP - 0.55, up, 9);
  w.box('concrete', W + 0.24, 1.1, 0.24, 0, -0.55, 0.06); w.box('concrete', W + 0.2, 0.42, 0.34, 0, G - 0.35, 0.06);   // the foot, and the band between the floors
  panes(w, up, look(0, { sash: 'cream', sill: 'concrete', deep: 0.3 })); panes(w, tall, { lit: () => true, blind: () => 0, sash: 'brown', sill: 'concrete', deep: 0.34 });
  for (const [x, y, a, b] of tall) { w.fine(() => { w.box('brown', 0.08, b, 0.08, x, y, -0.28); for (let i = 1; i < 8; i++) w.box('black', 0.025, b - 0.9, 0.025, x - a / 2 + a * i / 8, y + 0.05, -0.12); w.box('black', a, 0.04, 0.04, x, y + b - 0.85, -0.12); }); w.box('concrete', a + 0.7, 0.42, 0.3, x, y + b + 0.02, 0.1); w.box('concrete', 0.42, 0.62, 0.42, x, y + b, 0.12); }   // iron bars, a lintel and its keystone
  // the doorway: steps, two round columns with their feet and heads, a beam and a low gable over them, the doors set back
  w.box('concrete', 6.0, 0.17, 1.9, 0, 0, 0.75); w.box('concrete', 5.4, 0.17, 1.5, 0, 0.17, 0.6);
  for (const k of [-1, 1]) { w.box('concrete', 0.95, 0.24, 0.95, k * 2.05, 0.34, 0.75); w.cyl('concrete', 0.36, 0.3, 3.1, k * 2.05, 0.58, 0.75, { seg: 20 }); w.fine(() => { w.cyl('concrete', 0.42, 0.42, 0.12, k * 2.05, 0.58, 0.75, { seg: 20 }); w.cyl('concrete', 0.31, 0.42, 0.18, k * 2.05, 3.58, 0.75, { seg: 20 }); }); w.box('concrete', 0.92, 0.16, 0.92, k * 2.05, 3.74, 0.75); w.box('concrete', 0.8, 3.6, 0.3, k * 2.05, 0.3, 0.1); }
  w.box('concrete', 5.2, 0.55, 1.2, 0, 3.9, 0.65); w.box('concrete', 5.6, 0.14, 1.45, 0, 4.45, 0.7); w.side('concrete', [[-2.8, 0], [2.8, 0], [0, 0.95]], 1.3, 0, 4.59, 0.66); w.fine(() => word(w, 'black', 0.32, 0, 4.02, 1.26, 0.06, 0.03));
  room(w.small, [-1.55, 0.34, -4.2, 1.55, 3.84, -1.0], 'papers', true, 4); pane(w.small, -1.5, 0.34, 1.5, 3.84, -0.95); w.box('timber', 3.2, 0.7, 0.1, 0, 3.2, -0.9); for (const x of [-1.5, -0.03, 1.5]) w.box('brown', 0.16, 3.0, 0.12, x, 0.34, -0.88); w.box('brown', 3.0, 0.5, 0.1, 0, 0.34, -0.88); for (const k of [-1, 1]) w.box('concrete', 0.1, 3.9, 0.95, k * 1.58, 0, -0.5); w.box('concrete', 3.2, 0.34, 0.9, 0, 0, -0.45);
  for (const k of [-1, 1]) { w.box('black', 0.07, 0.07, 0.45, k * 3.0, 3.05, 0.3); w.ball('globe', 0.19, k * 3.0, 2.9, 0.55, 2); }
  // the cornice, and the parapet stepped up to the word
  cornice(w, -h, h, TOP - 0.55, { high: 1.0, deep: 0.8, wears: 'concrete' });
  for (const [a, y, d] of [[W, 0.75, 0.5], [8.6, 1.3, 0.62], [5.6, 2.2, 0.9]]) { w.box('concrete', a, y, d, 0, TOP + 0.42, -0.27); w.box('concrete', a + 0.2, 0.15, d + 0.2, 0, TOP + 0.42 + y, -0.27); } word(w, 'black', 1.1, 0, TOP + 1.05, 0.2, 0.2, 0.05);
  for (const k of [-1, 1]) { w.box('concrete', 0.7, 1.35, 0.7, k * (h - 0.35), TOP + 0.42, -0.35); w.ball('concrete', 0.33, k * (h - 0.35), TOP + 2.05, -0.35, 2); }
  // a clock on an iron arm over the pavement, seen from both ways along the street. It has stood at ten past four for years
  w.at(h - 0.7, G + 0.55, 0, 0, () => { w.tube('black', [[0, 0.9, 0.05], [0, 0.9, 1.55]], 0.045, 6); w.tube('black', [[0, 0.1, 0.05], [0, 0.85, 1.2]], 0.03, 5); w.cyl('black', 0.56, 0.56, 0.26, 0, 0.3, 1.5, { axis: 'x', seg: 24 }); w.cyl('globe', 0.48, 0.48, 0.3, 0, 0.3, 1.5, { axis: 'x', seg: 24 });
    for (const k of [-1, 1]) for (const [a, l, t] of [[PI * 2 * 4.17 / 12, 0.26, 0.05], [PI * 2 / 6, 0.4, 0.035]]) w.tube('black', [[k * 0.165, 0.3, 1.5], [k * 0.165, 0.3 + Math.cos(a) * l, 1.5 - k * Math.sin(a) * l]], t / 2, 4); });

  // the two sides and the back in brick, with a stone cap; the roof falls to the back
  const flank = [-9.4, -7.6, -3.6, -1.8, 2.6, 4.4, 8.0, 9.8].map((x) => [x, G + 1.0, 1.0, 2.0]), low = [-0.6, 4.2, 9.0].map((x) => [x, 1.5, 1.5, 2.3]); for (const k of [-1, 1]) w.at(k * h, 0, -D / 2, k * PI / 2, () => { const open = k < 0 ? low : [], side = k < 0 ? flank : flank.slice(2, 6); wall(w, 'brick', -D / 2 + (k > 0 ? 0.02 : 0), D / 2 - (k < 0 ? 0.02 : 0), -0.6, TOP + 0.75, [...side, ...open]);
    if (open.length) { blocks(w, -D / 2, D / 2, 0.5, G - 0.35, [...open, [-6.6, 0, 1.5, 2.9]], 21); w.box('concrete', D, 1.0, 0.2, 0, -0.5, 0.06); w.box('concrete', D, 0.42, 0.3, 0, G - 0.35, 0.05); cornice(w, -D / 2, D / 2, TOP - 0.55, { high: 1.0, deep: 0.8, wears: 'concrete' });
      panes(w, open, { lit: (i) => i < 2, sash: 'brown', sill: 'concrete', deep: 0.24 }); w.fine(() => { for (const [x, y, a, b2] of open) for (let i = 1; i < 6; i++) w.box('black', 0.025, b2, 0.025, x - a / 2 + a * i / 6, y, -0.05); }); w.box('green', 1.3, 2.5, 0.12, -6.6, 0.2, 0.02); w.box('concrete', 1.9, 0.2, 0.6, -6.6, 0, 0.3); w.box('concrete', 1.9, 0.3, 0.3, -6.6, 2.75, 0.1); w.ball('bulb', 0.09, -6.6, 3.25, 0.25, 1); }
    panes(w, side, look(k > 0 ? 12 : 20, { sill: 'concrete' })); w.box('concrete', D + 0.04, 0.12, 0.5, 0, TOP + 0.75, -0.16); });
  w.at(0, 0, -D, PI, () => { const list = [[-6, G + 1.0, 1.0, 1.8], [-2, G + 1.0, 1.0, 1.8], [2, G + 1.0, 1.0, 1.8], [6, G + 1.0, 1.0, 1.8], [-5.2, 1.7, 0.9, 1.1]]; wall(w, 'brick', -h, h, -0.6, TOP + 0.3, list); panes(w, list, look(30, { sill: 'concrete' })); w.box('concrete', W + 0.04, 0.12, 0.5, 0, TOP + 0.3, -0.16);
    w.fine(() => { for (let i = 1; i < 6; i++) w.box('black', 0.03, 1.1, 0.03, -5.65 + i * 0.15, 1.7, 0.02); }); w.box('black', 1.15, 2.2, 0.08, 1.2, 0, 0.02); w.box('concrete', 1.6, 0.14, 0.9, 1.2, -0.05, 0.4); w.ball('bulb', 0.09, 1.2, 2.6, 0.2, 1);   // a barred window, an iron door
    w.box('brick', 4.0, 3.3, 2.6, 5.6, -0.4, 1.3); w.box('concrete', 4.4, 0.22, 3.0, 5.6, 2.9, 1.4); });   // the vault, a room of its own with no window
  w.plate('grey', [[-h + 0.2, TOP + 0.25, -0.5], [h - 0.2, TOP + 0.25, -0.5], [h - 0.2, TOP - 0.15, -D + 0.2], [-h + 0.2, TOP - 0.15, -D + 0.2]], 0.2);
  for (const [x, z] of [[-h + 0.7, -8], [h - 0.7, -17]]) { w.box('brick', 0.95, 2.6, 0.7, x, TOP, z); w.box('concrete', 1.15, 0.14, 0.9, x, TOP + 2.6, z); w.fine(() => w.cyl('tin', 0.13, 0.11, 0.45, x, TOP + 2.7, z, { seg: 8 })); }
  w.box('concrete', 3.4, 0.5, 5.0, 0, TOP + 0.05, -11); for (const k of [-1, 1]) w.plate('glasspane', [[k * 1.6, TOP + 0.56, -13.4], [k * 1.6, TOP + 0.56, -8.6], [0, TOP + 1.25, -8.6], [0, TOP + 1.25, -13.4]], 0.04);   // the light over the counters
  w.fine(() => { w.cyl('tin', 0.2, 0.2, 0.7, 4.2, TOP + 0.05, -20, { seg: 10 }); w.cyl('tin', 0.34, 0.05, 0.25, 4.2, TOP + 0.75, -20, { seg: 10 }); });
}
