// app/home/world/areas/town_streets/afar.js: THE WHOLE TOWN AS IT IS SEEN FROM THE RING AND BEYOND: each house a block with its painted front, its dark or lit panes and its cornice, the
// hotel's name, the palms, the water tower. Nothing else is drawn of the town past its swap. Three draws (paint, lit panes, one red light), under 3 thousand triangles.
//   fromAfar(w, far)     w: a Town of its own; far: where the tower, the old pick-up and the board stand (index.js)
// What changes in fronts.js, hotel.js or bank.js in outline or colour has to change here.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { strokes } from '../stops/parts.js';
import { MAIN, own } from '../../outside/town_line.js';
import { ROW, BUILT, onLot } from './fronts.js';
import { bar, PALMS } from './street.js';

const RED = 'tubecoral/red', none = { at(x, y, z, turn, fn) { fn(); return this; } };
const pane = (w, s, x, y, z, a, b, ry = 0) => w.put(s, new THREE.PlaneGeometry(a, b).rotateY(ry).translate(x, y + b / 2, z)), roof = (w, s, W, D, y, z) => w.put(s, new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2).translate(0, y, z));
// [roof, top of the front, depth]
const SIZE = { block: [8.4, 9.35, 26], bays: [8.2, 9.2, 27], arches: [5.2, 6.4, 24], boards: [3.9, 6.1, 18], plain: [4.6, 5.9, 22], hall: [7, 8.2, 32] };
function front(w, kind, W, o) {
  if (kind === 'ruin') { w.side('sandstone', [[-W / 2, -0.4], [W / 2, -0.4], [W / 2, 4.1], [W * 0.13, 7.6], [-W * 0.2, 8.8], [-W / 2, 8.4]], 0.55, 0, 0, -0.27); for (let i = 0; i < 3; i++) pane(w, 'brown', (i - 1) * W * 0.3, 0.2, 0.05, W * 0.2, 3.6); return; }
  const [R, H, D] = SIZE[kind], wall = o.wall || { block: 'brick', bays: 'ochre', arches: 'sandstone', boards: 'white', plain: 'cream', hall: 'stucco' }[kind], trim = o.trim || { block: 'green', bays: 'cream', arches: 'white', boards: 'brown', plain: 'teal', hall: 'teal' }[kind], lit = o.shut || o.late === false ? 'glasspane' : 'roomglass';
  w.box(wall, W, H + 0.4, 0.5, 0, -0.4, -0.25); w.box(BUILT[wall] || (kind === 'boards' ? 'timber' : 'brick'), W, R + 0.7, D - 0.5, 0, -0.4, -(D + 0.5) / 2); roof(w, kind === 'boards' ? 'tin' : 'gravel', W - 0.5, D - 0.8, R + 0.34, -(D + 0.5) / 2);
  pane(w, trim, 0, 0.16, 0.03, W - 1.2, kind === 'arches' ? 3.2 : 3.7); if (kind !== 'hall') pane(w, lit, 0, 0.8, 0.07, W - 1.8, 2.7);
  if (kind === 'block') { const n = Math.max(3, Math.round(W / 2.7)); for (let i = 0; i < n; i++) pane(w, 'roomglass', -W / 2 + W * (i + 0.5) / n, 5.4, 0.05, 1.1, 2.2); }
  if (kind === 'bays') for (const s of [-1, 1]) { w.box(trim, 2.3, 3.3, 0.9, s * W * 0.24, 4.3, 0.45); pane(w, 'roomglass', s * W * 0.24, 5.3, 0.95, 1.6, 2); }
  if (kind === 'block' || kind === 'bays') w.box(trim, W, 0.6, 0.5, 0, H - 0.6, 0.2);
  if (kind === 'boards' && o.step !== 0) w.box(wall, W * 0.54, 0.9, 0.4, 0, H - 0.2, -0.2); if (kind === 'boards' && o.porch !== false) w.plate('tin', [[-W / 2, 3.5, 0.05], [W / 2, 3.5, 0.05], [W / 2, 3, 2.45], [-W / 2, 3, 2.45]], 0.1);
  if (kind === 'plain') w.box(wall, W * 0.34, 0.5, 0.42, 0, H - 0.1, -0.21); if (!o.shut && (kind === 'plain' || kind === 'bays')) w.plate(o.cloth || o.dark || 'coral', [[-W / 2 + 0.4, 3.6, 0.05], [W / 2 - 0.4, 3.6, 0.05], [W / 2 - 0.4, 2.8, 1.25], [-W / 2 + 0.4, 2.8, 1.25]], 0.06);
  if (kind === 'hall') { w.side(wall, Array.from({ length: 9 }, (_, i) => [W * 0.34 * Math.cos(i * Math.PI / 8), 2.2 * Math.sin(i * Math.PI / 8)]), 0.45, 0, H - 0.2, -0.23); pane(w, 'redgloss', 0, 0.2, 0.08, W * 0.6, 2.6); pane(w, 'roomglass', 0, 5, 0.05, W * 0.3, 3); w.box('cream', W * 0.74, 1, 2.3, 0, 3.4, 1.15); }
}
const hotelName = (w, x, z, ry, y) => w.at(x, y, z, ry, () => { for (const l of strokes('HOTEL', 2.3).lines) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = l[i], [c, e] = l[i + 1]; w.put(RED, new THREE.PlaneGeometry(Math.hypot(c - a, e - b) + 0.3, 0.46).rotateZ(Math.atan2(e - b, c - a)).translate((a + c) / 2, (b + e) / 2, 0)); } });
function hotel(w) { const W = 17.4, D = 30, G = 4.4, TOP = 11.6; w.box('brick', W, TOP + 1.4, D, 0, 0, -D / 2); roof(w, 'grey', W - 0.8, D - 0.8, TOP + 1.45, -D / 2); w.box('concrete', W + 0.3, G - 0.4, D + 0.2, 0, -0.4, -D / 2 + 0.05); for (const [y, h, o] of [[G - 0.4, 0.55, 0.5], [G + 3.55, 0.4, 0.4], [TOP - 0.4, 1, 1.4]]) w.box('white', W + o, h, D + o, 0, y, -D / 2);
  for (const f of [0, 1]) { const y = 5.25 + f * 3.6; for (const x of [-6, 0, 6]) for (const k of [-0.88, 0.88]) pane(w, 'roomglass', x + k, y, 0.05, 1.12, 2.05); for (const z of [-2.8, -8.6, -15, -21.4, -27.2]) for (const k of [-0.88, 0.88]) pane(w, 'roomglass', W / 2 + 0.05, y, z + k, 1.12, 2.05, Math.PI / 2); }
  for (const x of [-5, 0, 5]) pane(w, 'roomglass', x, 0.6, 0.2, 3.4, 2.8); for (let i = 0; i < 5; i++) pane(w, 'roomglass', W / 2 + 0.2, 0.6, -3 - i * 4.8, 3.4, 2.8, Math.PI / 2); w.cyl('timber', 1.25, 1.2, 2.3, 4.2, TOP + 2.4, -24, { seg: 8 }); hotelName(w, 0, -1.5, 0, TOP + 3.6); hotelName(w, W / 2 - 1.5, -9, Math.PI / 2, TOP + 3.6); }
function bank(w) { const W = 16.6, D = 24, G = 4.9, TOP = 9.4; w.box('brick', W, TOP + 0.9, D - 0.5, 0, -0.4, -D / 2 - 0.25); w.box('concrete', W + 0.1, TOP + 1.2, 0.5, 0, -0.4, -0.25); w.box('concrete', W + 0.25, G, D, 0, -0.4, -D / 2); w.box('concrete', W + 0.9, 0.5, D + 0.6, 0, TOP - 0.3, -D / 2); roof(w, 'grey', W - 0.8, D - 1, TOP + 0.53, -D / 2 - 0.2); w.box('concrete', 5.6, 2.2, 0.9, 0, TOP + 0.4, -0.3);
  for (const x of [-6, -2.1, 2.1, 6]) pane(w, 'roomglass', x, G + 1, 0.05, 2, 2.1); for (const z of [-3.5, -10, -16.5, -22]) pane(w, 'roomglass', -W / 2 - 0.05, G + 1, z, 2.2, 2, -Math.PI / 2); w.side('white', [[-2.8, 0], [2.8, 0], [0, 0.95]], 1.3, 0, 4.5, 0.66); for (const k of [-1, 1]) w.cyl('white', 0.4, 0.34, 4.4, k * 2.05, 0, 0.75, { seg: 6 }); }

export function fromAfar(w, { tower, round, board }) {
  for (const [n, list] of Object.entries(ROW)) { let at = -list.reduce((s, [, W]) => s + W, 0) / 2; const up = +n <= 8 ? -1 : 1; for (const [kind, W, o] of list) { const x = up * (at + W / 2); onLot(+n, none, w, () => w.at(x, 0, 0, 0, () => front(w, kind, W, o))); at += W; } }
  onLot(5, none, w, () => hotel(w)); onLot(13, none, w, () => bank(w));
  // the pavements, the palms, the arch over the far end
  for (const k of [-1, 1]) for (const [a, b] of [[8, 92], [108, 190]]) bar(w, 'concrete', [k * (MAIN.half + 1.5), a], [k * (MAIN.half + 1.5), b], 3, 0.46, -0.3);
  PALMS.forEach(([s, d], i) => { const [x, z] = own(s, d), h = 7.6 + 1.7 * Math.abs(Math.sin(i * 2.3)); w.cyl('trunk', 0.2, 0.14, h, x, 0, z, { seg: 4, open: true }); w.put('leaf', new THREE.IcosahedronGeometry(1, 0).scale(2, 0.75, 2).rotateY(i).translate(x, h - 0.1, z)); });
  const [ax, az] = own(0, MAIN.to - 1); for (const s of [-5.2, 5.2]) w.box('teal', 0.32, 7.6, 0.32, ax + s, 0, az); w.box('teal', 10.4, 1.8, 0.2, ax, 5.6, az);
  w.off(...tower.at, 0.5, () => { for (const a of [0.5, 1.5, 2.5, 3.5].map((k) => k * Math.PI / 2)) w.tube('mint', [[4.3 * Math.cos(a), 0, 4.3 * Math.sin(a)], [3.2 * Math.cos(a), 15.2, 3.2 * Math.sin(a)]], 0.19, 4); w.cyl('mint', 0.34, 0.34, 15, 0, 0, 0, { seg: 5, open: true }); w.cyl('mint', 1.2, 4.5, 1.7, 0, 14.6, 0, { seg: 16, open: true }); w.cyl('white', 4.5, 4.5, 5.4, 0, 16.3, 0, { seg: 16, open: true }); w.cyl('teal', 4.56, 4.56, 0.9, 0, 18.5, 0, { seg: 16, open: true }); w.cyl('mint', 4.75, 0.35, 2.3, 0, 21.7, 0, { seg: 16 }); w.put(RED, new THREE.IcosahedronGeometry(0.24, 0).translate(0, 25.3, 0)); });
  w.off(...round.at, 0.9, () => { w.cyl('gravel', 7.05, 6.4, 0.32, 0, -0.1, 0, { seg: 16 }); w.cyl('grey', 0.24, 0.2, 5.1, 0, 0.6, 0, { seg: 5 }); w.at(0, 5.45, 0, { rx: -0.24, rz: 0.1 }, () => { w.box('coral', 1.8, 0.75, 4.9, 0, 0.45, 0); w.box('coral', 1.6, 0.7, 1.3, 0, 1.2, 0.7); }); });
  w.off(...board.at, board.turn, () => { for (const s of [-3, 3]) w.box('white', 0.26, 4.9, 0.2, s, -0.5, -0.16); w.box('cream', 7.6, 2.35, 0.16, 0, 1.75, 0); w.box('teal', 6.2, 0.6, 0.05, 0, 2.95, 0.1); });
}
