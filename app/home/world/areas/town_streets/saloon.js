// app/home/world/areas/town_streets/saloon.js: THE SALOON, one front of the main street brought close to a photograph of a real one: brick on rough stone piers, windows set deep under fans of
// brick, a cornice on scrolled brackets, swing doors in a porch, a sign hung over the pavement, the pavement and the tar at its foot, and what people left there. What it wears: worn.js.
//   SALOON     its steps, each (big, small, o), to be put down one after the other with a breath between; o: { W, side, paint, house, flank }, the last two fronts.js's own
// The frame is a master's (fronts.js): the middle of its front on the ground, +z to the street. It is drawn for one width, 11 m; from afar it is a 'block' (afar.js), so its outline is one's.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { strokes } from '../stops/parts.js';
import { both, blocks } from './hotel.js';
import { word } from './things.js';
import { tag, FRONT, PAINTS } from './worn.js';

const F = 0.16, DEEP = 0.5, H = 9.6, HEAD = 3.85, SHOP = [1.75, 4.75, 0.85], DOOR = 1.05, FLOOR = FRONT.room.floor, PORCH = -1.25, PANE = -0.3, KERB = 3.2;   // m: the pavement; the front wall's thickness; its top; the openings' head; a shop window from, to and its sill; half the door's width; the floor inside; where the room begins behind the doors; the glass; the kerb's face
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], PI = Math.PI;
const box = (w, h, d, x, y, z, { rx = 0, ry = 0, rz = 0 } = {}) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y + h / 2, z); };
const paint = (w, k, ...a) => tag(w, 'oldpaint', box(...a), PAINTS[k]), brick = (w, k, ...a) => tag(w, 'oldbrick', box(...a), k), sheet = (w, wears, x0, y0, x1, y1, z) => tag(w, wears, new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z));
// an outline [out from the wall, up] pulled `wide` along the wall, its middle at x
const bracket = (w, pts, wide, x) => new THREE.ExtrudeGeometry(w.outline(pts), { depth: wide, bevelEnabled: false }).translate(0, 0, -wide / 2).rotateY(-PI / 2).translate(x, 0, 0);
const scroll = (y, high, out) => [[0, y], [out * 0.16, y], [out * 0.3, y + high * 0.1], [out * 0.34, y + high * 0.3], [out * 0.42, y + high * 0.48], [out * 0.7, y + high * 0.6], [out * 0.95, y + high * 0.72], [out, y + high * 0.86], [out, y + high], [0, y + high]];
// letters as a sign painter's flat brush leaves them: its edge, wide across and thin down, drawn along every stroke, so uprights are heavy, bars thin, and a corner closes by itself
const brush = (a, b, w, h) => { const p = [a, b].flatMap(([x, y]) => [[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]]).sort((q, r) => q[0] - r[0] || q[1] - r[1]);
  const half = (list) => { const out = []; for (const q of list) { while (out.length > 1 && (out.at(-1)[0] - out.at(-2)[0]) * (q[1] - out.at(-2)[1]) - (out.at(-1)[1] - out.at(-2)[1]) * (q[0] - out.at(-2)[0]) < 1e-9) out.pop(); out.push(q); } return out.slice(0, -1); };
  return [...half(p), ...half([...p].reverse())]; };
function slab(w, k, text, h, x, y, z, d = 0.03) { const put = (pts) => tag(w, 'oldpaint', new THREE.ExtrudeGeometry(w.outline(pts), { depth: d, bevelEnabled: false }).translate(x, y, z - d / 2), PAINTS[k]);
  for (const l of strokes(text, h).lines) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = [l[i], l[i + 1]]; put(brush(a, b, 0.1 * h, 0.042 * h)); if (Math.abs(a[0] - b[0]) < 0.01) for (const [u, v] of [a, b]) if (v < 0.02 * h || v > 0.98 * h) put(brush([u - 0.1 * h, v], [u + 0.1 * h, v], 0.1 * h, 0.036 * h)); } }

// the walls: the house behind (fronts.js), its brick worn as the front's, and the front with everything cut out of it
function walls(b, m, { W, D = 26, side, paint: name, house, flank }) {
  const worn = Object.create(b); worn.box = (s, ...a) => (s === 'brick' ? brick(b, 0, ...a) : b.box(s, ...a)); house(worn, m, W, D, 8.4, 'brick'); if (side) flank(b, m, side, W, D, true, name);
  const holes = [rect(-DOOR, F, DOOR, HEAD), ...[-1, 1].map((k) => rect(Math.min(k * SHOP[0], k * SHOP[1]), SHOP[2], Math.max(k * SHOP[0], k * SHOP[1]), HEAD)), ...FRONT.up.map((x) => rect(x - FRONT.wide / 2, FRONT.sill, x + FRONT.wide / 2, FRONT.head))];
  tag(b, 'oldbrick', new THREE.ExtrudeGeometry(b.outline(rect(-W / 2, -0.4, W / 2, H), holes), { depth: DEEP, bevelEnabled: false }).translate(0, 0, -DEEP), 'wall');
  // the shop's piers: rough stone to the height of a hand, brick over it, a stone scroll at the top to carry the beam
  const w = both(b, m); [[-5.12, 0.74], [-1.4, 0.68], [1.4, 0.68], [5.12, 0.74]].forEach(([x, wide], i) => { blocks(w, x - wide / 2, x + wide / 2, F, 1.3, [], 40 + i, 'oldstone'); b.box('oldstone', wide + 0.06, 0.1, 0.15, x, 1.3, 0.06); brick(m, 0, wide - 0.1, 2.02, 0.07, x, 1.4, 0.035); m.box('oldstone', wide + 0.02, 0.09, 0.13, x, 3.36, 0.06);
    m.put('oldstone', bracket(m, scroll(3.45, 0.47, 0.3), wide * 0.62, x)); });
  for (const k of [-1, 1]) { b.box('oldstone', 3.12, 0.13, 0.62, k * 3.25, SHOP[2] - 0.12, -0.18); m.box('oldstone', 3.0, 0.1, 0.05, k * 3.25, 0.3, 0.02); }
}

// upstairs: sashes of small panes, a fan of brick between three stones over each, a thick sill on two feet
function upstairs(b, m) {
  for (const x of FRONT.up) { const w = FRONT.wide, y = FRONT.sill, h = FRONT.head - y; sheet(b, 'roompane', x - w / 2, y, x + w / 2, FRONT.head, PANE);
    for (const s of [-1, 1]) paint(m, 'sash', 0.09, h, 0.12, x + s * (w / 2 - 0.045), y, PANE + 0.06); for (const [v, t, out] of [[0, 0.1, 0.05], [h / 2 - 0.035, 0.07, 0.07], [h - 0.09, 0.09, 0.05]]) paint(m, 'sash', w, t, 0.08, x, y + v, PANE + out);
    for (const s of [-1, 1]) paint(m, 'sash', 0.028, h, 0.035, x + s * w / 6, y, PANE + 0.025); for (const v of [0.18, 0.34, 0.67, 0.83]) paint(m, 'sash', w, 0.028, 0.035, x, y + v * h, PANE + 0.025);
    b.box('oldstone', w + 0.36, 0.16, 0.42, x, y - 0.145, -0.04); for (const s of [-1, 1]) m.box('oldstone', 0.17, 0.12, 0.13, x + s * (w / 2 + 0.02), y - 0.28, 0.06);
    for (let i = -4; i <= 4; i++) { const stone = i % 4 === 0, lean = i * 0.075, a = x + i * (w + 0.2) / 8.4, tall = stone ? (i ? 0.44 : 0.52) : 0.38, piece = [stone ? 0.15 : 0.125, tall, stone ? 0.08 : 0.045, a + Math.sin(lean) * tall / 2, FRONT.head - 0.01, stone ? 0.035 : 0.018, { rz: -lean }]; if (stone) m.box('oldstone', ...piece); else brick(m, 0, ...piece); } }
}

// the cornice: a row of bricks on end, a painted board, scrolled brackets in pairs, three steps out and a stone cap
function crown(b, m, { W }) {
  const [low, out] = FRONT.over[0]; for (let x = -W / 2 + 0.12; x < W / 2; x += 0.24) brick(m, 0, 0.12, 0.2, 0.09, x, 8.3, 0.045); brick(b, 0, W, 0.1, 0.1, 0, 8.5, 0.05); paint(b, 'trim', W, low - 8.6, 0.09, 0, 8.6, 0.045);
  paint(b, 'trim', W + 0.1, 0.11, out, 0, low, out / 2); paint(b, 'trim', W + 0.26, 0.13, out + 0.13, 0, low + 0.11, out / 2 + 0.065); paint(b, 'trim', W + 0.12, 0.1, out - 0.1, 0, low + 0.24, out / 2 - 0.05); b.box('oldstone', W + 0.08, 0.1, 0.62, 0, H, -0.24);
  for (const x of [-5.28, -4.98, -2.9, -2.6, -0.15, 0.15, 2.6, 2.9, 4.98, 5.28]) tag(m, 'oldpaint', bracket(m, scroll(8.18, low - 8.18, 0.62), 0.15, x), PAINTS.trim);
  // the rain pipe, in at the cornice and out over the pavement, and its straps
  for (const [p, q] of [[[5.2, 8.6, 0.3], [5.2, 8.1, 0.1]], [[5.2, 8.1, 0.1], [5.2, 4.95, 0.1]], [[5.2, 4.95, 0.1], [5.32, 4.4, 0.36]], [[5.32, 4.4, 0.36], [5.32, 0.5, 0.24]], [[5.32, 0.5, 0.24], [5.32, 0.3, 0.42]]]) m.tube('tin', [p, q], 0.045, 8); for (const y of [7.2, 5.6]) m.box('black', 0.16, 0.04, 0.1, 5.2, y, 0.06);
}

// the ground floor: panes with small lozenges over them, the beam with the name, the porch with its swing doors
function shop(b, m, { W }) {
  for (const k of [-1, 1]) { const [a, c, y] = SHOP, x = k * (a + c) / 2, L = c - a, bar = 3.0; sheet(b, 'shoppane', x - L / 2, y, x + L / 2, HEAD, PANE);
    for (const e of [-L / 2 + 0.055, 0, L / 2 - 0.055]) paint(m, 'varnish', 0.11, HEAD - y, 0.14, x + e, y, PANE + 0.06); for (const [v, t, d] of [[y, 0.14, 0.16], [bar - 0.05, 0.1, 0.18], [HEAD - 0.1, 0.1, 0.14]]) paint(m, 'varnish', L, t, d, x, v, PANE + 0.06);
    const step = (L / 2 - 0.16) / 3, high = HEAD - 0.1 - bar - 0.05, long = Math.hypot(step, high), lean = Math.atan2(high, step); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (const r of [-1, 1]) paint(m, 'varnish', long, 0.024, 0.03, x + s * (0.055 + step * (i + 0.5)) + 0, (bar + 0.05 + HEAD - 0.1) / 2 - 0.012, PANE + 0.02, { rz: r * lean });
    slab(m, 'gold', k < 0 ? 'POOL' : 'LUNCH', k < 0 ? 0.27 : 0.2, x + k * 0.72, 2.32, PANE + 0.006, 0.004); slab(m, 'gold', 'CIGARS', 0.17, x - k * 0.76, 2.4, PANE + 0.006, 0.004); }
  // the beam, its name in letters of wood, and the stone course that sheds the rain over it
  paint(b, 'trim', W - 0.1, 0.6, 0.1, 0, HEAD + 0.08, 0.05); for (const y of [HEAD + 0.06, HEAD + 0.63]) paint(m, 'trim', W - 0.02, 0.06, 0.15, 0, y, 0.075); slab(m, 'gold', 'SALOON', 0.4, 0, HEAD + 0.18, 0.115, 0.035); for (const x of [-3.3, 3.3]) paint(m, 'gold', 2.6, 0.025, 0.02, x, HEAD + 0.37, 0.108);
  const [low, out] = FRONT.over[1]; b.box('oldstone', W + 0.08, 0.2, out + 0.1, 0, low, out / 2 - 0.05); m.box('oldstone', W + 0.14, 0.06, out + 0.16, 0, low + 0.2, out / 2 - 0.02);
  // the porch: two worn steps, panelled sides, a light over the doors, the doors themselves folded back, and the two that swing
  b.box('oldstone', 2 * DOOR + 0.3, 0.14, 0.42, 0, 0.1, 0.12); b.box('oldstone', 2 * DOOR, FLOOR + 0.1, -PORCH, 0, -0.1, PORCH / 2); sheet(b, 'doorway', -DOOR, FLOOR, DOOR, 2.9, PORCH); paint(b, 'cream', 2 * DOOR, 0.06, -PORCH - 0.3, 0, 2.9, (PORCH - 0.3) / 2);
  sheet(b, 'shoppane', -DOOR, 2.98, DOOR, HEAD, PANE); for (const y of [2.9, HEAD - 0.1]) paint(m, 'varnish', 2 * DOOR, 0.1, 0.16, 0, y, PANE + 0.06); for (const x of [-DOOR + 0.05, 0, DOOR - 0.05]) paint(m, 'varnish', 0.08, HEAD - 2.98, 0.12, x, 2.98, PANE + 0.05);
  for (const s of [-1, 1]) { paint(b, 'varnish', 0.05, 2.62, -PORCH - 0.42, s * (DOOR - 0.03), FLOOR, (PORCH - 0.42) / 2); for (const [y, h] of [[0.5, 0.75], [1.45, 1.15]]) paint(m, 'trim', 0.02, h, 0.5, s * (DOOR - 0.062), y, (PORCH - 0.42) / 2); paint(m, 'varnish', 0.12, 2.6, 0.12, s * (DOOR - 0.06), FLOOR, -0.42);
    const swing = s < 0 ? 0.1 : 0.34, one = (x, y, w, h, d = 0.035, r = 0) => m.at(s * (DOOR - 0.13), 0, -0.62, s * swing, () => paint(m, 'varnish', w, h, d, -s * x, y, 0, r ? { rx: r } : {})); for (const x of [0.05, 0.83]) one(x, 0.78, 0.09, 1.02 + (x < 0.5 ? 0.16 : 0)); for (const y of [0.78, 1.24, 1.7]) one(0.44, y, 0.86, 0.09); for (let i = 0; i < 6; i++) for (const y of [0.88, 1.34]) one(0.44, y + i * 0.06, 0.72, 0.05, 0.012, 0.6); }
}

// what hangs out over the pavement: the tall sign on its irons, a small board on chains, a lamp each side of the door
function signs(b, m) {
  const text = 'SALOON', x = -2.75, z = 0.72, y0 = 4.95, tall = 3.35; paint(b, 'trim', 0.16, tall, 0.62, x, y0, z); paint(m, 'dark', 0.2, 0.05, 0.68, x, y0 + tall, z); paint(m, 'dark', 0.2, 0.05, 0.68, x, y0 - 0.05, z); for (const y of [y0 + 0.4, y0 + tall - 0.4]) { m.box('black', 0.04, 0.05, 0.45, x, y, 0.21); m.tube('black', [[x, y + 0.55, 0.02], [x, y + 0.03, 0.42]], 0.014, 5); }
  for (const r of [1, -1]) m.at(x, 0, z, r * PI / 2, () => { [...text].forEach((c, i) => slab(m, 'cream', c, 0.36, 0, y0 + tall - 0.55 - i * 0.53, 0.09, 0.02)); for (const e of [-0.27, 0.27]) paint(m, 'gold', 0.018, tall - 0.14, 0.012, e, y0 + 0.07, 0.085); });
  { const X = 3.9, Y = 3.0; m.tube('black', [[X, Y + 0.62, 0.02], [X, Y + 0.62, 1.3]], 0.02, 6); m.tube('black', [[X, Y + 0.28, 0.05], [X, Y + 0.36, 0.35], [X, Y + 0.6, 0.6]], 0.013, 5); m.ball('black', 0.04, X, Y + 0.62, 1.32, 1); for (const e of [0.42, 1.12]) m.tube('black', [[X, Y + 0.4, e], [X, Y + 0.61, e]], 0.008, 4); m.at(X, 0, 0.77, { rx: 0.03 }, () => { paint(m, 'cream', 0.04, 0.42, 0.95, 0, Y, 0); for (const e of [-0.02, 0.4]) paint(m, 'sash', 0.055, 0.035, 0.98, 0, Y + e, 0); }); for (const r of [1, -1]) m.at(X, 0, 0.77, r * PI / 2, () => slab(m, 'sash', 'ROOMS', 0.2, 0, Y + 0.12, 0.026, 0.008)); }
  for (const s of [-1, 1]) { const X = s * 1.4; m.box('black', 0.16, 0.26, 0.03, X, 2.2, 0.085); m.tube('black', [[X, 2.26, 0.08], [X, 2.2, 0.26], [X, 2.34, 0.36]], 0.016, 6); m.cyl('black', 0.05, 0.075, 0.06, X, 2.34, 0.36, { seg: 12 }); m.ball('globe', 0.14, X, 2.52, 0.36, 2); }
}

// the ground at its foot, and what stands on it
function foot(b, m, { W }) {
  tag(m, 'oldwalk', box(W, 0.04, KERB - 0.28, 0, 0.134, (KERB - 0.28) / 2), 0); tag(m, 'oldwalk', box(W, 0.2, 0.31, 0, -0.004, KERB - 0.137), 1); tag(m, 'tarmarks', new THREE.PlaneGeometry(13, 6).rotateX(-PI / 2).translate(0, 0.078, KERB + 3.02));
  for (const [x, z, n] of [[-4.65, 0.05, 6], [-0.1, 1.55, 3], [4.5, 0.06, 7], [2.4, KERB + 0.03, 4]]) for (let i = 0; i < n; i++) { const a = i * 2.4 + x, h = 0.08 + 0.09 * Math.abs(Math.sin(i * 3.7 + x)); m.box('leaf', 0.012, h, 0.004, x + 0.05 * Math.cos(a), 0.165, z + 0.02 + 0.03 * Math.abs(Math.sin(a)), { ry: a, rz: 0.35 * Math.sin(a) }); }
  // a paper box, a crate of empties, a broom at the wall, two bills pasted by the door, one coming off
  m.at(1.95, F + 0.01, 0.36, 0.06, () => { for (const x of [-0.17, 0.17]) for (const z of [-0.13, 0.13]) paint(m, 'dark', 0.03, 0.2, 0.03, x, 0, z); paint(m, 'sash', 0.44, 0.78, 0.36, 0, 0.2, 0); paint(m, 'dark', 0.47, 0.04, 0.4, 0, 0.98, -0.005); m.box('glasspane', 0.34, 0.3, 0.012, 0, 0.62, 0.183); paint(m, 'cream', 0.25, 0.21, 0.006, 0, 0.65, 0.191); paint(m, 'cream', 0.36, 0.14, 0.01, 0, 0.36, 0.183); word(m, 'brown', 'NEWS', 0.09, 0.385, 0.192); m.box('chrome', 0.12, 0.02, 0.02, 0, 0.57, 0.2); });
  m.at(-1.95, F + 0.01, 0.34, -0.14, () => { m.box('timber', 0.5, 0.03, 0.36, 0, 0.02, 0); for (const s of [-1, 1]) for (const y of [0.03, 0.15]) { m.box('timber', 0.52, 0.09, 0.016, 0, y, s * 0.18); m.box('timber', 0.016, 0.09, 0.36, s * 0.25, y, 0); } for (let i = 0; i < 12; i++) if (i % 5 !== 3) { const x = -0.18 + (i % 4) * 0.12, z = -0.11 + Math.floor(i / 4) * 0.11, c = i % 3 ? 'brown' : 'green'; m.cyl(c, 0.034, 0.034, 0.2, x, 0.05, z, { seg: 8 }); m.cyl(c, 0.028, 0.013, 0.1, x, 0.25, z, { seg: 8 }); } });
  m.at(4.72, F + 0.02, 0.36, { rx: -0.2, rz: 0.05 }, () => { m.cyl('timber', 0.013, 0.013, 1.35, 0, 0.2, 0, { seg: 6 }); m.box('straw', 0.28, 0.24, 0.06, 0, 0, 0); });
  for (const [x, y, r, t] of [[-1.42, 1.62, 0.02, 'TONITE'], [1.38, 1.55, -0.05, 'TO LET']]) m.at(x, y, 0.076, { rz: r }, () => { paint(m, 'cream', 0.36, 0.5, 0.004, 0, 0, 0); word(m, 'black', t, 0.065, 0.37, 0.004); for (let i = 0; i < 4; i++) m.box('brown', 0.26 - 0.05 * (i % 2), 0.012, 0.002, 0, 0.08 + i * 0.06, 0.003); });
}

export const SALOON = [walls, upstairs, crown, shop, signs, foot];
