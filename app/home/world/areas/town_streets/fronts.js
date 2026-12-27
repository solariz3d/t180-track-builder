// app/home/world/areas/town_streets/fronts.js: THE SHOP FRONTS OF THE MAIN STREET: six masters, a ruin, the saloon (saloon.js), and which of them stands on which lot. Measured off photographs of desert mining towns of
// about 1905: a ground floor of 4.4 m, 3.6 above it, a parapet that hides the roof; a shop is a low panel, a tall pane, a row of small panes over it and a door set back between them.
//   shops(big, small, breathe)     all sixteen lots, the two at the crossing's far corners from hotel.js and bank.js; big: seen from afar too, small: close by only
//   onLot(n, big, small, fn)       fn in lot n's own frame: the middle of its front at the ground, +z to the street, +x to the right seen from there
// A master's frame is the same, its own width wide. Everything stands as if the ground were level: Town (street.js) lays it on the slope.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { strokes } from '../stops/parts.js';
import { own } from '../../outside/town_line.js';
import { word } from './things.js';
import { LOTS } from './lots.js';
import { hotel } from './hotel.js';
import { bank } from './bank.js';
import { SALOON } from './saloon.js';

const F = 0.16, T = 0.42, PANE = -0.2, BACK = 1.7;   // m: the pavement's top; a front wall's thickness; how far a pane sits in it; where the house behind the front begins
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], arch = (x, y0, half, spring) => [[x - half, y0], [x + half, y0], ...Array.from({ length: 13 }, (_, i) => [x + half * Math.cos(i * Math.PI / 12), spring + half * Math.sin(i * Math.PI / 12)])];
const face = (w, wears, pts, holes, t = T) => w.put(wears, () => new THREE.ExtrudeGeometry(w.outline(pts, holes), { depth: t, bevelEnabled: false }).translate(0, 0, -t));
const spread = (from, to, about) => { const n = Math.max(1, Math.round((to - from) / about)); return Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n); };

// a front is painted, the house behind it is what it was built of; what a side that can be seen has on it: windows (up: one floor or two) and a name painted long ago
export const BUILT = { sandstone: 'sandstone', timber: 'timber' };
function flank(b, m, side, W, D, up, text) {
  for (const y of up ? [1.7, 5.4] : [1.5]) for (let z = -4.2; z > -D + 2; z -= 3.9) { if (y < 3 && text && z > -13) continue; b.box('roomglass', 0.05, 1.9, 1, side * (W / 2 + 0.01), y, z); m.box('concrete', 0.16, 0.24, 1.35, side * W / 2, y + 1.9, z); m.box('concrete', 0.22, 0.13, 1.3, side * W / 2, y - 0.13, z); for (const k of [0, 0.93, 1.83]) m.box('cream', 0.1, 0.07, 1, side * (W / 2 + 0.01), y + k, z); for (const e of [-0.47, 0.47]) m.box('cream', 0.1, 1.9, 0.07, side * (W / 2 + 0.01), y, z + e); }
  if (text) { const L = 8.4, h = Math.min(1.5, 0.84 * L / strokes(text, 1).wide); m.box('teal', 0.02, 2.3, L, side * (W / 2 + 0.012), 1.5, -7.3); m.at(side * (W / 2 + 0.03), 0, -7.3, side * Math.PI / 2, () => word(m, 'cream', text, h, 2.65 - h / 2, 0.01)); }
}
// the house behind a front: walls, a roof at R behind its parapet, a flue, a back door
function house(b, m, W, D, R, wall, roof = 'gravel') {
  const wears = BUILT[wall] || (roof === 'tin' ? 'timber' : 'brick');
  b.box(wears, W, R + 0.4, D - BACK, 0, -0.4, -(D + BACK) / 2); for (const s of [-1, 1]) { b.box(wears, 0.3, R + 0.4, BACK - T, s * (W / 2 - 0.15), -0.4, -(BACK + T) / 2); if (roof !== 'tin') b.box(wears, 0.3, 0.5, D - T, s * (W / 2 - 0.15), R, -(D + T) / 2); }
  if (roof === 'tin') b.side('tin', [[-W / 2 - 0.25, 0], [W / 2 + 0.25, 0], [0, W * 0.2]], D - T, 0, R, -(D + T) / 2); else { b.box(roof, W - 0.6, 0.1, D - T - 0.02, 0, R, 0.01 - (D + T) / 2); b.box(wears, W, 0.4, 0.3, 0, R, 0.15 - D); }
  b.box('brick', 0.6, 1.5, 0.6, W * 0.28, R + (roof === 'tin' ? 0.3 : 0), -D * 0.6); m.box('brown', 1, 2.1, 0.08, -W * 0.2, F, -D - 0.03); m.box('glasspane', 1.2, 1, 0.06, W * 0.2, 1.4, -D - 0.02); m.box('concrete', 1.6, 0.1, 0.25, W * 0.2, 1.28, -D - 0.06);
}
// a shop window from x0 to x1 and h high, its door set back at `door`; shut: boards over dark panes; late: false where nobody is in after dark
function shop(b, m, x0, x1, h, trim, { door = 0, shut = false, late = true } = {}) {
  const g = shut || !late ? 'glasspane' : 'shopglass', mid = (x0 + x1) / 2, L = x1 - x0, R = 0.78;
  for (const [a, c] of [[x0, door - R], [door + R, x1]]) { const l = c - a, x = (a + c) / 2; if (l < 0.3) continue; b.box(trim, l, 0.55, 0.14, x, F, PANE); b.box(g, l, 1.95, 0.03, x, F + 0.55, PANE); for (const e of spread(a, c, 1.7)) m.box(trim, 0.08, 1.98, 0.12, e, F + 0.54, PANE);
    for (const e of spread(a, c, 1.1).slice(1)) m.box(trim, 0.8, 0.32, 0.03, e - l / spread(a, c, 1.1).length / 2 - 0.02, F + 0.12, PANE + 0.075); 
    // what lies in the window: a cloth, and things on it
    if (!shut) { m.box('cream', l - 0.1, 0.1, 0.02, x, F + 0.56, PANE + 0.02); for (let i = 0, e = a + 0.35; e < c - 0.3; i++, e += 0.42 + 0.3 * Math.abs(Math.sin(i * 3.1 + x))) { const q = Math.abs(Math.sin(i * 7.7 + x * 3)); m.box(['ochre', 'red', 'cream', 'brown', 'mustard', 'sky'][Math.floor(q * 5.99)], 0.16 + 0.2 * q, 0.2 + 0.55 * Math.abs(Math.sin(i * 2.3 + x)), 0.02, e, F + 0.66, PANE + 0.02); } }
    if (shut) for (let i = 0; i < 3; i++) m.box('timber', l + 0.1, 0.2, 0.035, x, F + 0.8 + i * 0.58, PANE + 0.09, { rz: 0.02 * (i - 1) }); }
  for (const s of [-1, 1]) { b.box(g, 0.03, 1.95, 1.05, door + s * R, F + 0.55, PANE - 0.52); b.box(trim, 0.1, 0.55, 1.05, door + s * R, F, PANE - 0.52); }
  b.box(trim, 2 * R, 2.55, 0.05, door, F, PANE - 1.1); m.box('timber', 1.02, 2.2, 0.06, door, F, PANE - 1.06); m.box(g, 0.7, 1.15, 0.07, door, F + 0.85, PANE - 1.05); b.box(trim, 2 * R, 0.05, 1.1, door, F + 2.5, PANE - 0.55); b.box('concrete', 2 * R, 0.1, 1.2, door, F - 0.08, PANE - 0.55);
  b.box(trim, L, 0.16, 0.2, mid, F + 2.5, PANE + 0.02); b.box(g, L, h - 2.66, 0.03, mid, F + 2.66, PANE); for (const e of spread(x0, x1, 0.8)) m.box(trim, 0.05, h - 2.66, 0.08, e, F + 2.66, PANE); return rect(x0, F, x1, F + h);
}
// a window upstairs; blind: how far it is drawn down
function win(b, m, x, y, w, h, trim, { stone = 'concrete', blind = 0.4 } = {}) {
  b.box('roomglass', w, h, 0.03, x, y, -0.24); for (const s of [-1, 1]) m.box(trim, 0.08, h, 0.1, x + s * (w / 2 - 0.04), y, -0.2); for (const e of [0, h / 2 - 0.03, h - 0.08]) m.box(trim, w, 0.08, 0.1, x, y + e, -0.2); if (blind) m.box('cream', w - 0.16, h * blind, 0.02, x, y + h * (1 - blind), -0.215);
  if (stone) { m.box(stone, w + 0.3, 0.14, 0.26, x, y - 0.125, 0); m.box(stone, w + 0.4, 0.3, 0.16, x, y + h - 0.015, 0); } return rect(x - w / 2, y, x + w / 2, y + h);
}
function cornice(b, m, W, y, trim, deep = 0.55) { b.box(trim, W, 0.3, 0.16, 0, y, 0.08); b.box(trim, W, 0.16, deep * 0.75, 0, y + 0.3, deep * 0.375); b.box(trim, W, 0.12, deep, 0, y + 0.46, deep / 2); for (const x of spread(-W / 2 + 0.25, W / 2 - 0.25, 0.75)) m.box(trim, 0.16, 0.34, deep * 0.62, x, y - 0.04, deep * 0.31); }
function awning(b, x0, x1, y, out, paint, other = null) { const n = other ? Math.round((x1 - x0) / 0.62) : 1, k = (x1 - x0) / n; for (let i = 0; i < n; i++) { const a = x0 + i * k, c = i % 2 ? other : paint; b.plate(c, [[a, y, 0.02], [a + k, y, 0.02], [a + k, y - out * 0.55, out], [a, y - out * 0.55, out]], 0.025); b.box(c, k, 0.24, 0.02, a + k / 2, y - out * 0.55 - 0.24, out - 0.01); } }
// a name on a board on the wall, as large as it fits
function name(m, text, x, y, L, high, board, paint) { const h = Math.min(high * 0.6, 0.86 * L / strokes(text, 1).wide); if (board) m.box(board, L, high, 0.07, x, y, 0.035); m.at(x, 0, 0, 0, () => word(m, paint, text, h, y + (high - h) / 2, 0.085)); }
// a board that sticks out over the pavement, read by whoever drives along the street; tube: its letters are lit
function blade(m, text, x, y, board, paint, tube = null, h = 0.42) { const L = strokes(text, h).wide + 0.4, z = 0.35 + L / 2; m.box(board, 0.12, h + 0.36, L, x, y, z); m.box('black', 0.05, 0.05, L + 0.35, x, y + h + 0.4, z - 0.17); for (const r of [1, -1]) m.at(x, 0, z, r * Math.PI / 2, () => (tube ? m.sign(paint, tube, text, h, 0, y + 0.18, 0.065) : word(m, paint, text, h, y + 0.18, 0.075))); }

// ---- the six ----
const MASTERS = {
  // red brick or painted, two floors: tall windows with stone heads, a deep cornice, a name between the floors
  block(b, m, { W, D = 26, wall = 'brick', trim = 'green', stone = 'concrete', text, shut, late, side = 0, paint }) {
    const n = Math.max(3, Math.round(W / 2.7)), H = 9.6, holes = [shop(b, m, -W / 2 + 0.7, W / 2 - 0.7, 3.7, trim, { door: W * 0.12, shut, late })]; for (let i = 0; i < n; i++) holes.push(win(b, m, -W / 2 + W * (i + 0.5) / n, 5.4, 1.1, 2.2, trim, { stone, blind: [0.35, 0.6, 0, 0.5][(i * 3 + n) % 4] }));
    face(b, wall, rect(-W / 2, -0.4, W / 2, H), holes); house(b, m, W, D, 8.4, wall); b.box(stone, W, 0.22, 0.14, 0, 4.72, 0.05); cornice(b, m, W, 8.75, trim); if (text) name(m, text, 0, 3.98, W - 1.6, 0.66, trim, 'cream');
    if (side) flank(b, m, side, W, D, true, paint); },
  // two bay windows over the shop
  bays(b, m, { W, D = 27, wall = 'ochre', trim = 'cream', dark = 'teal', text, shut, late }) {
    const H = 9.4; face(b, wall, rect(-W / 2, -0.4, W / 2, H), [shop(b, m, -W / 2 + 0.5, W / 2 - 0.5, 3.8, dark, { door: -W * 0.05, shut, late })]); house(b, m, W, D, 8.2, wall);
    for (const s of [-1, 1]) { const x = s * W * 0.24, half = 1.35, y = 5.3, out = 0.95, plan = (o) => [[x - half - o, 0], [x - half + 0.6 - o * 0.4, out + o], [x + half - 0.6 + o * 0.4, out + o], [x + half + o, 0]]; b.plan(trim, plan(0.02), 0.95, y - 0.95); b.plan(dark, plan(0.1), 0.14, y - 0.06); b.plan('roomglass', plan(-0.03), 2, y); b.plan(trim, plan(0.03), 0.4, y + 2); b.plan(dark, plan(0.16), 0.16, y + 2.4); b.plan(trim, plan(-0.15), 0.3, y - 1.25);
      for (const [px, pz] of plan(0)) m.box(trim, 0.14, 2, 0.14, px, y, Math.max(0.03, pz)); m.box(trim, 0.1, 2, 0.08, x, y, out); for (const [e, d] of [[-0.75, 0], [0.75, 0]]) m.box(dark, 1.1, 0.5, 0.03, x + e * 0.75, y - 0.72, out + 0.02 + d); }
    b.box(dark, W, 0.2, 0.2, 0, 4.0, 0.1); cornice(b, m, W, 8.6, trim, 0.7); m.box(dark, W, 0.1, 0.06, 0, 8.45, 0.05); if (text) blade(m, text, W / 2 - 0.5, 5.1, dark, 'cream'); awning(b, -W / 2 + 0.6, W / 2 - 0.6, 3.75, 1.2, dark, 'cream'); },
  // stone, one floor: arches under a parapet that steps up, a block on each pier
  arches(b, m, { W, D = 24, wall = 'sandstone', trim = 'white', text, shut, late }) {
    const n = W > 12 ? 3 : 2, k = W / n, half = k * 0.36, H = 6.1, holes = [], g = shut || !late ? 'glasspane' : 'shopglass';
    for (let i = 0; i < n; i++) { const x = -W / 2 + k * (i + 0.5), door = n === 3 ? i === 1 : i === 0; holes.push(arch(x, F, half, 3)); b.box(g, 2 * half, 3 + half, 0.03, x, F, PANE); if (!door) b.box(trim, 2 * half, 0.6, 0.12, x, F, PANE + 0.06); else { m.box(trim, 1.9, 2.3, 0.08, x, F, PANE + 0.04); for (const s of [-1, 1]) m.box(g, 0.7, 1.5, 0.1, x + s * 0.45, F + 0.55, PANE + 0.05); }
      m.box(trim, 2 * half, 0.14, 0.14, x, 2.9, PANE + 0.05); m.box(trim, 2 * half, 0.1, 0.1, x, 2.4, PANE + 0.05); for (let a = 1; a < 6; a++) m.tube(trim, [[x, 3.05, PANE + 0.04], [x + half * Math.cos(a * Math.PI / 6), 3 + half * Math.sin(a * Math.PI / 6), PANE + 0.04]], 0.03, 4); if (!door) m.box(trim, 0.07, 1.9, 0.09, x, F + 0.5, PANE + 0.05); b.side(wall, [[-0.24, 0.75], [0.24, 0.75], [0.15, 0], [-0.15, 0]], 0.22, x, 3 + half - 0.1, 0.02); }
    face(b, wall, [[-W / 2, -0.4], [W / 2, -0.4], [W / 2, H + 0.5], [W / 2 - 0.8, H + 0.5], [W / 2 - 0.8, H], [W * 0.2, H], [W * 0.2, H + 0.6], [-W * 0.2, H + 0.6], [-W * 0.2, H], [0.8 - W / 2, H], [0.8 - W / 2, H + 0.5], [-W / 2, H + 0.5]], holes); house(b, m, W, D, 5.2, wall);
    for (const x of [-W / 2 + 0.4, W / 2 - 0.4]) b.box('concrete', 0.95, 0.2, 0.6, x, H + 0.5, -T / 2); b.box('concrete', W * 0.42, 0.14, 0.56, 0, H + 0.6, -T / 2); for (let i = 0; i <= n; i++) { b.box(wall, 0.5, H - 0.9, 0.16, Math.max(0.25 - W / 2, Math.min(W / 2 - 0.25, -W / 2 + k * i)), -0.4, 0.07); } if (text) name(m, text, 0, H - 0.22, W * 0.38, 0.68, null, 'brown'); },
  // boards: a tall false front with a tin roof behind it, and a porch over the pavement
  boards(b, m, { W, D = 18, wall = 'white', trim = 'brown', text, shut, late, porch = true, step = 1, side = 0, paint }) {
    const H = 5.9, holes = [shop(b, m, -W / 2 + 0.8, W / 2 - 0.8, 3.05, trim, { door: 0, shut, late })], top = step ? [[W / 2, H], [W * 0.27, H], [W * 0.27, H + 0.9], [-W * 0.27, H + 0.9], [-W * 0.27, H], [-W / 2, H]] : [[W / 2, H], [0, H + 1.5], [-W / 2, H]];
    face(b, wall, [[-W / 2, -0.4], [W / 2, -0.4], ...top], holes, 0.2); house(b, m, W, D, 3.9, wall, 'tin'); if (side) flank(b, m, side, W, D, false, paint); for (let y = 3.4; y < H - 0.05; y += 0.24) m.box(wall, W - 0.02, 0.03, 0.05, 0, y, 0.01); for (const s of [-1, 1]) m.box(trim, 0.16, H + 0.4, 0.07, s * (W / 2 - 0.08), -0.4, 0.02);
    if (step) { b.box(trim, W * 0.54 + 0.24, 0.16, 0.42, 0, H + 0.9, 0.02); for (const s of [-1, 1]) b.box(trim, W * 0.23 + 0.06, 0.14, 0.38, s * W * 0.385, H, 0.02); } else for (const s of [-1, 1]) b.plate(trim, [[0, H + 1.62, -0.22], [0, H + 1.62, 0.22], [s * (W / 2 + 0.1), H + 0.06, 0.22], [s * (W / 2 + 0.1), H + 0.06, -0.22]], 0.14);
    if (porch) { b.plate('tin', [[-W / 2, 3.5, 0.02], [W / 2, 3.5, 0.02], [W / 2, 3.0, 2.45], [-W / 2, 3.0, 2.45]], 0.05); b.box(trim, W, 0.2, 0.1, 0, 2.78, 2.36); for (const x of spread(-W / 2 + 0.15, W / 2 - 0.15, 2.7)) { b.box(trim, 0.14, 2.7, 0.14, x, F, 2.34); for (const s of [-1, 1]) if (Math.abs(x + s * 0.5) < W / 2) m.tube(trim, [[x, 2.3, 2.34], [x + s * 0.5, 2.8, 2.34]], 0.04, 4); } }
    if (text) name(m, text, 0, 4.45, Math.min(W - 0.6, strokes(text, 0.6).wide + 0.8), 0.95, trim, trim === 'cream' || trim === 'white' ? 'brown' : 'cream'); },
  // plain, one floor, painted: a stepped parapet, an awning
  plain(b, m, { W, D = 22, wall = 'cream', trim = 'teal', cloth = 'coral', other = 'cream', text, tube, shut, late }) {
    const H = 5.5; face(b, wall, [[-W / 2, -0.4], [W / 2, -0.4], [W / 2, H], [W * 0.33, H], [W * 0.33, H + 0.35], [W * 0.17, H + 0.35], [W * 0.17, H + 0.7], [-W * 0.17, H + 0.7], [-W * 0.17, H + 0.35], [-W * 0.33, H + 0.35], [-W * 0.33, H], [-W / 2, H]], [shop(b, m, -W / 2 + 0.6, W / 2 - 0.6, 3.3, trim, { door: -W * 0.22, shut, late })]); house(b, m, W, D, 4.6, wall);
    for (const [a, c, y] of [[-0.5, -0.33, 0], [-0.33, -0.17, 0.35], [-0.17, 0.17, 0.7], [0.17, 0.33, 0.35], [0.33, 0.5, 0]]) b.box('concrete', (c - a) * W, 0.1, 0.54, (a + c) / 2 * W, H + y, -0.2); if (!shut) awning(b, -W / 2 + 0.4, W / 2 - 0.4, 3.5, 1.25, cloth, other);
    if (tube) blade(m, text, W / 2 - 0.4, 4.0, trim, 'cream', tube, 0.36); else if (text) name(m, text, 0, 4.15, W - 1.4, 0.9, null, trim); },
  // the picture house: a curved gable, one great arch, a lit canopy
  hall(b, m, { W, D = 32, wall = 'stucco', trim = 'teal', text = 'PICTURES' }) {
    const H = 7.6, up = [], g = 'shopglass'; for (let i = 0; i <= 16; i++) { const t = i / 16, x = W * 0.34 * Math.cos(t * Math.PI); up.push([x, H + 0.5 + 2.1 * Math.sin(t * Math.PI) ** 0.8]); }
    const holes = [rect(-W * 0.34, F, W * 0.34, 3.1), arch(0, 5, W * 0.17, 6.2)]; b.box(g, W * 0.68, 2.95, 0.03, 0, F, PANE); for (const x of [-0.25, -0.08, 0.08, 0.25]) m.box('redgloss', 1.4, 2.35, 0.06, x * W, F, PANE + 0.05), m.box(g, 1, 1.3, 0.07, x * W, F + 0.8, PANE + 0.06); b.box('roomglass', W * 0.34, 3.4, 0.03, 0, 5, PANE); for (const x of [-0.085, 0, 0.085]) m.box(trim, 0.1, 3.4, 0.08, x * W, 5, PANE + 0.04); m.box(trim, W * 0.34, 0.1, 0.08, 0, 6.2, PANE + 0.04);
    face(b, wall, [[-W / 2, -0.4], [W / 2, -0.4], [W / 2, H], [W * 0.42, H], [W * 0.42, H + 0.5], ...up, [-W * 0.42, H + 0.5], [-W * 0.42, H], [-W / 2, H]], holes); house(b, m, W, D, 7, wall); for (const s of [-1, 1]) { b.box(wall, 0.9, H + 0.4, 0.3, s * (W / 2 - 0.45), -0.4, 0.12); b.box(trim, 1.1, 0.18, 0.7, s * (W / 2 - 0.45), H, 0); m.ball('globe', 0.24, s * (W / 2 - 0.45), H + 0.42, 0, 1); }
    const L = W * 0.74, O = 2.3; b.box(trim, L, 0.2, O, 0, 3.35, O / 2); b.box('cream', L, 0.8, O, 0, 3.55, O / 2); b.box(trim, L + 0.1, 0.12, O + 0.05, 0, 4.35, O / 2); m.sign('coral', 'tubecoral', text, 0.52, 0, 3.7, O + 0.012); for (const r of [1, -1]) m.at(r * L / 2, 0, O / 2, r * Math.PI / 2, () => m.sign('coral', 'tubecoral', 'TONITE', 0.4, 0, 3.75, 0.012));
    for (const x of spread(-L / 2, L / 2, 0.42)) m.ball('bulb', 0.05, x, 3.42, O + 0.04, 0); for (const z of spread(0.2, O, 0.42)) for (const s of [-1, 1]) m.ball('bulb', 0.05, s * (L / 2 + 0.03), 3.42, z, 0); for (const s of [-1, 1]) m.tube('black', [[s * L * 0.4, 4.4, O - 0.3], [s * L * 0.4, 6.4, 0]], 0.03, 5); },
  // what is left of a bank that burned: its front with the sky in the windows
  ruin(b, m, { W, D = 16 }) {
    const holes = []; for (let i = 0; i < 3; i++) { const x = (i - 1) * W * 0.3; holes.push(arch(x, F, W * 0.1, 2.7)); if (i < 2) holes.push(rect(x - 0.6, 5, x + 0.6, 7)); }
    face(b, 'sandstone', [[-W / 2, -0.4], [W / 2, -0.4], [W / 2, 4.1], [W * 0.44, 4.5], [W * 0.4, 5.3], [W * 0.33, 5.1], [W * 0.27, 6.0], [W * 0.17, 6.3], [W * 0.13, 7.6], [W * 0.05, 8.3], [-W * 0.1, 8.1], [-W * 0.2, 8.8], [-W * 0.42, 8.8], [-W / 2, 8.2]], holes, 0.55); b.box('concrete', W * 0.3, 0.2, 0.8, -W * 0.35, 8.8, -0.27);
    for (const [s, h] of [[-1, 7.6], [1, 3.6]]) b.put('sandstone', new THREE.ExtrudeGeometry(b.outline([[0, -0.4], [D, -0.4], [D, 0.7], [D * 0.8, 1.1], [D * 0.7, h * 0.35], [D * 0.45, h * 0.45], [D * 0.35, h * 0.8], [D * 0.1, h], [0, h]]), { depth: 0.45, bevelEnabled: false }).rotateY(Math.PI / 2).translate(s * (W / 2 - 0.225) - 0.225, 0, -0.5));
    b.box('gravel', W - 0.9, 0.3, D, 0, -0.18, -D / 2 - 0.5); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.25 + 0.3 * Math.abs(Math.sin(i * 5.3)); m.box('sandstone', r * 1.6, r, r, (W * 0.42) * Math.sin(a * 1.7), 0.02, -2 - (D - 3) * Math.abs(Math.sin(a * 0.9)), { ry: a, rz: 0.2 * Math.sin(i) }); } },
};

// what stands on each lot, from the ring's end of the street to the far one: [master, width, what is its own].
export const ROW = {
  1: [['boards', 8.5, { wall: 'mint', trim: 'brown', text: 'CAFE', side: 1, paint: 'COLD CIDER' }], ['plain', 10.5, { wall: 'cream', trim: 'teal', cloth: 'coral', text: 'DRUGS', tube: 'tubeteal' }]],
  2: [['block', 11.5, { wall: 'brick', trim: 'green', text: 'GENERAL STORE' }], ['plain', 7.5, { wall: 'stucco', trim: 'red', shut: true, text: 'TAILOR' }]],
  3: [['arches', 13, { text: 'ASSAY OFFICE', late: false }], ['boards', 6, { wall: 'green', trim: 'cream', step: 0, text: 'RADIO' }]],
  4: [['bays', 12, { wall: 'cream', trim: 'ochre', dark: 'teal', text: 'SHOES', late: false }], ['plain', 7, { wall: 'brick', trim: 'brown', cloth: 'mustard', text: 'FEED', other: 'white' }]],
  6: [['hall', 12.5, {}], ['boards', 6.5, { wall: 'grey', trim: 'white', porch: false, shut: true }]],
  7: [['block', 10.5, { wall: 'cream', trim: 'red', text: 'TOOLS', late: false }], ['plain', 8.5, { wall: 'mint', trim: 'green', cloth: 'white', other: 'green', text: 'LAUNDRY' }]],
  8: [['boards', 8, { wall: 'white', trim: 'teal', porch: false, text: 'HATS', late: false }], ['arches', 11, { wall: 'stucco', trim: 'brown', shut: true }]],
  9: [['saloon', 11, { side: -1, paint: 'ROOMS' }], ['plain', 8, { wall: 'stucco', trim: 'brown', cloth: 'mustard', other: 'brown', text: 'DINER', tube: 'tubecoral' }]],
  10: [['bays', 11.5, { wall: 'ochre', trim: 'cream', dark: 'green', text: 'MUSIC' }], ['boards', 7.5, { wall: 'grey', trim: 'red', porch: false, shut: true, text: 'TO LET' }]],
  11: [['ruin', 11.5, {}], ['boards', 7.5, { wall: 'timber', trim: 'white', step: 0, text: 'SADDLES', late: false, side: -1 }]],
  12: [['plain', 8, { wall: 'sandstone', trim: 'teal', cloth: 'teal', text: 'POST OFFICE', late: false, other: 'white' }], ['block', 11, { wall: 'brick', trim: 'cream', text: 'MINERS HALL', side: 1 }]],
  14: [['arches', 10.5, { wall: 'stucco', trim: 'green', text: 'CLINIC' }], ['plain', 8.5, { wall: 'ochre', trim: 'brown', shut: true }]],
  15: [['bays', 11, { wall: 'stucco', trim: 'white', dark: 'brown', text: 'TEA' }], ['boards', 8, { wall: 'white', trim: 'green', text: 'GRAIN' }]],
  16: [['plain', 8, { wall: 'cream', trim: 'red', cloth: 'red', text: 'PRESS', late: false, other: 'cream' }], ['block', 11, { wall: 'brick', trim: 'white', shut: true }]],
};
const both = (big, small, x, y, z, turn, fn) => big.at(x, y, z, turn, () => small.at(x, y, z, turn, fn));
export function onLot(n, big, small, fn) { const { s, d, faces } = LOTS[n - 1], east = faces === 'w', [x, z] = own(east ? s[0] : s[1], (d[0] + d[1]) / 2); both(big, small, x, 0, z, east ? Math.PI / 2 : -Math.PI / 2, fn); }
export async function shops(big, small, breathe) {
  for (const [n, list] of Object.entries(ROW)) { let at = -list.reduce((s, [, W]) => s + W, 0) / 2; const up = LOTS[n - 1].faces === 'w' ? -1 : 1;   // (up: which way the street runs on, seen from this side of it)
    for (const [kind, W, o] of list) { for (const step of kind === 'saloon' ? SALOON : [MASTERS[kind]]) { onLot(+n, big, small, () => both(big, small, up * (at + W / 2), 0, 0, 0, () => step(big, small, { W, house, flank, ...o }))); await breathe(); } at += W; } }
  for (const [n, fn] of [[5, hotel], [13, bank]]) { onLot(n, big, small, () => fn(big, small)); await breathe(); }
  bulbs(small); await breathe();
}
// strings of bulbs over the street, from front to front
function bulbs(w) { for (const [a, b] of [[17, 36], [38, 37], [83, 58], [156, 137], [155, 158], [184, 160]]) { const p = [-12.3, a, 6.6], q = [12.3, b, 6.6], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(L / 1.35), line = []; for (let i = 0; i <= n; i++) { const t = i / n, [x, z] = own(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t), y = 6.6 - 4 * 0.05 * L * t * (1 - t); line.push([x, y, z]); if (i && i < n) { w.cyl('black', 0.035, 0.03, 0.1, x, y - 0.1, z, { seg: 5 }); w.ball('bulb', 0.065, x, y - 0.16, z, 1); } } w.tube('black', line, 0.014, 4); } }
