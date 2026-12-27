// app/home/world/areas/town_streets/hotel.js: THE HOTEL ON THE CORNER, and the hands the bank (bank.js) is built with too. Two floors of brick of about 1905 over a ground floor of rough stone piers and
// shop glass; windows in pairs and threes, iron balconies under some, a white cornice on brackets, a stepped parapet, its name on the roof. Drawn from photographs of the big hotels of the Nevada camps.
// Nobody walks in: behind the glass there is nothing. It has its back, its roof and its blind wall, for the lane and for an eye overhead.
//
//   hotel(big, small)      big, small: the town's hands (street.js Town) for what is seen from afar too and for what is there only close by. The frame: the middle of the lot's front edge on the ground, +z to the
//                          street, +x to the right seen from it; it stands within 19 m by 34, and its cross street is on +x
//   both(big, small) -> w  the two as one: w has the hands themselves, which work on big, and on small inside w.fine(() => ...)
//   wall(w, wears, x0, x1, y0, y1, holes, t)      a wall in the plane z = 0 looking to +z, with holes [x, y, wide, high] (x their middle, y their sill)
//   panes(w, holes, o)     what stands in them: glass, sash, sill. o: { lit(i): a lamp behind it after dusk, blind(i): how far down its blind is, 0 to 1, sash, sill: what they wear }
//   cornice(w, x0, x1, y, o)     a cornice along the top of such a wall; o: { deep, high, every }
//   blocks(w, x0, x1, y0, y1, holes)              a skin of rough stones over such a wall, round its holes
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { rng } from '../aqueduct/mesh.js';
import { strokes } from '../stops/parts.js';
import { sash, pane, room, bracket, light, spread, awning as cloth } from './fronthands.js';

const PI = Math.PI;
export function both(big, small) { let to = big; const w = { small, get sky() { return small.sky; }, set sky(k) { big.sky = small.sky = k; }, outline: (...a) => big.outline(...a), at: (x, y, z, turn, fn) => { big.at(x, y, z, turn, () => (small === big ? fn(w) : small.at(x, y, z, turn, () => fn(w)))); return w; }, fine: (fn) => { const was = to; to = small; fn(w); to = was; return w; } };
  for (const k of ['put', 'box', 'cyl', 'ball', 'side', 'plate', 'tube', 'bars', 'neon']) w[k] = (...a) => { to[k](...a); return w; }; return w; }
export function wall(w, wears, x0, x1, y0, y1, holes = [], t = 0.32) {
  const cut = holes.map(([x, y, a, b]) => [[x - a / 2, y], [x + a / 2, y], [x + a / 2, y + b], [x - a / 2, y + b]]);
  w.put(wears, () => new THREE.ExtrudeGeometry(w.outline([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], cut), { depth: t, bevelEnabled: false }).translate(0, 0, -t)); }

// a word in flat bars with square ends: a quarter of what the round ones cost, for letters that are seen from afar too
const letters = (w, paint, text, h, x, y, z, t, d) => { const wears = `ink:${paint}`; for (const l of strokes(text, h).lines) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = l[i], [c, e] = l[i + 1]; w.box(wears, Math.hypot(c - a, e - b) + t * 0.85, t, d, x + (a + c) / 2, y + (b + e) / 2 - t / 2, z, { rz: Math.atan2(e - b, c - a) }); } };
const sheet = (w, wears, x, y, a, b, z) => w.put(wears, () => new THREE.PlaneGeometry(a, b).translate(x, y + b / 2, z));
export function panes(w, holes, { lit = () => false, blind = () => 0, sash: trim = 'white', sill = 'white', deep = 0.2 } = {}) {
  holes.forEach(([x, y, a, b], i) => void blind(i) || sash(w.small, x, y, a, b, { trim, head: 'none', at: -deep - 0.05, lit: lit(i), look: i + 1.37 * holes.length, stone: sill === 'concrete' ? 'sill' : `trim:${sill}` })); }

export function cornice(w, x0, x1, y, { deep = 0.85, high = 1.0, every = 0.8, wears = 'white' } = {}) {
  const L = x1 - x0, mid = (x0 + x1) / 2, tin = wears === 'white', t = tin ? 'iron:white' : wears; w.box(tin ? 'cornice:white' : wears, L, high * 0.5, 0.14, mid, y, 0.07); w.box(t, L + 0.1, high * 0.1, 0.24, mid, y - 0.04, 0.12);
  w.box(t, L + deep * 0.5, high * 0.18, deep, mid, y + high * 0.74, deep / 2); w.box(t, L + deep * 0.5, high * 0.1, deep + 0.12, mid, y + high * 0.92, deep / 2 + 0.06);
  w.fine(() => { for (const x of spread(x0 + 0.12, x1 - 0.12, every * 1.5)) bracket(w, t, x, y + high * 0.1, high * 0.64, deep * 0.84, 0.16); }); }

export function blocks(w, x0, x1, y0, y1, holes = [], seed = 1, wears = 'concrete') {
  const face = wears === 'concrete' ? 'rock' : wears, xs = [...new Set([x0, x1, ...holes.flatMap(([x, , a]) => [x - a / 2, x + a / 2]).filter((x) => x > x0 && x < x1)])].sort((p, q) => p - q);
  for (let i = 0; i + 1 < xs.length; i++) { const [a, b] = [xs[i], xs[i + 1]], m = (a + b) / 2, ys = [y0, ...holes.filter(([x, , q]) => Math.abs(x - m) < q / 2).sort((p, q) => p[1] - q[1]).flatMap(([, y, , q]) => [Math.max(y0, y), Math.min(y1, y + q)]), y1]; for (let k = 0; k < ys.length; k += 2) if (ys[k + 1] - ys[k] > 0.02) w.box(face, b - a, ys[k + 1] - ys[k], 0.075, m, ys[k], 0.0375); } }

// iron: a balcony under a pair of windows, on slanting brackets, and the ladder to the next one
function iron(w, x, y, wide, up) { w.fine(() => { const d = 1.05, s = 'black'; for (let i = 0; i < 6; i++) w.box(s, wide, 0.03, 0.09, x, y, 0.12 + i * 0.18); for (const k of [-1, 1]) { w.tube(s, [[x + k * wide * 0.36, y, d], [x + k * wide * 0.36, y - 0.85, 0.04]], 0.025, 4); w.box(s, 0.03, 0.03, d, x + k * wide / 2, y + 0.92, d / 2); }
  for (const v of [0.45, 0.92]) w.box(s, wide, 0.03, 0.03, x, y + v, d); const n = Math.round(wide / 0.2); for (let i = 0; i <= n; i++) w.box(s, 0.018, 0.92, 0.018, x - wide / 2 + wide * i / n, y, d); for (const k of [-1, 1]) for (let i = 1; i < 5; i++) w.box(s, 0.018, 0.92, 0.018, x + k * wide / 2, y, d * i / 5);
  if (up) { const X = x + wide / 2 - 0.35; for (const k of [-0.2, 0.2]) w.box(s, 0.035, up, 0.035, X + k, y, 0.55); for (let v = 0.3; v < up; v += 0.32) w.box(s, 0.4, 0.025, 0.025, X, y + v, 0.55); } }); }

// a cloth awning over shop glass: sloping, its stripes run down it, a scalloped edge hanging in front
const awning = (w, x, y, wide, a, b) => cloth(w.small, x - wide / 2, x + wide / 2, y + 0.04, 1.4, a, b);

// a bay of shop glass between two piers: a panelled foot, the big panes, small ones over them
const KEPT = ['papers', 'bottles', 'cups', 'clothes', 'tins'];
function shop(w, x, wide, top, lit, frame = 'brown') { const t = `trim:${frame}`, n = Math.max(2, Math.round(wide / 1.5)), a = x - wide / 2, b = x + wide / 2; w.box(`stall:${frame}`, wide, 0.62, 0.12, x, 0, -0.42); room(w.small, [a + 0.05, 0.02, -3.2, b - 0.05, top - 0.02, -0.5], KEPT[Math.abs(Math.round(x * 3)) % 5], lit, x); pane(w.small, a, 0.62, b, top, -0.42);
  w.box(t, wide, 0.12, 0.16, x, top - 1.0, -0.38); w.box(t, wide, 0.14, 0.16, x, top - 0.14, -0.38); w.box(t, wide, 0.07, 0.24, x, 0.58, -0.36); for (let i = 0; i <= n; i++) w.box(t, 0.1, top - 0.6, 0.15, a + wide * i / n, 0.6, -0.38); w.fine(() => { for (let i = 0; i < 2 * n; i++) w.box(t, 0.05, 0.9, 0.08, a + wide * (i + 0.5) / (2 * n), top - 0.95, -0.38); light(w, 0.8, () => { const s = lit ? '@in' : ''; for (const [p, q] of [[a + 0.1, x - 0.1], [x + 0.1, b - 0.1]]) w.box(`curtain:cream${s}`, q - p, 0.95, 0.02, (p + q) / 2, 0.66, -0.56); w.box(`iron:gold${s}`, wide - 0.1, 0.025, 0.025, x, 1.6, -0.54); }); }); }

const G = 4.4, F = 3.6, UP = 2, TOP = G + UP * F, W = 17.4, D = 30, SILL = 0.85, WIN = [1.12, 2.05];   // m: the ground floor, one above it, how many of them, the wall's top; wide and deep; a window's sill over its floor, and its size
const floors = (xs) => Array.from({ length: UP }, (_, f) => xs.map((x) => [x, G + f * F + SILL, ...WIN])).flat();

export function hotel(big, small = big) {
  const w = both(big, small), side = 1, r = rng(1905), third = Array.from({ length: 200 }, () => [r() < 0.34, r()]), look = (from) => ({ lit: (i) => third[(from + i) % 200][0], blind: (i) => { const t = third[(from + i) % 200][1]; return t < 0.35 ? 0 : t < 0.7 ? 0.3 : t < 0.9 ? 0.5 : 0.85; } });
  // the four faces, each in its own frame: its middle, its half width, how it is turned
  const front = (fn) => w.at(0, 0, 0, 0, fn), cross = (fn) => w.at(side * W / 2, 0, -D / 2, side * PI / 2, fn), blind = (fn) => w.at(-side * W / 2, 0, -D / 2, -side * PI / 2, fn), back = (fn) => w.at(0, 0, -D, PI, fn);
  const pair = (x) => [x - 0.88, x + 0.88], shown = (half, xs, from, bays, door, irons) => { const holes = floors(xs), pier = 1.05;
    wall(w, 'brick', -half, half, G, TOP, holes); panes(w, holes, look(from));
    // the ground floor: piers of rough stone, shop glass between them, a white beam over all of it
    for (const x of bays) { w.box('rock', pier, G - 0.55, 0.5, x, 0, -0.22); w.box('concrete', pier + 0.16, 0.5, 0.7, x, -0.4, -0.22); w.at(0, 0, 0.03, 0, () => blocks(w, x - pier / 2, x + pier / 2, 0.1, G - 0.55, [], Math.round(x * 31 + from))); }
    for (let i = 0; i + 1 < bays.length; i++) { const a = bays[i] + pier / 2, b = bays[i + 1] - pier / 2; if (i !== door) shop(w, (a + b) / 2, b - a, G - 0.55, third[from + i + 90][1] < 0.5); }
    w.box('white', 2 * half + 0.1, 0.55, 0.62, 0, G - 0.55, -0.2); w.box('white', 2 * half + 0.3, 0.16, 0.42, 0, G - 0.02, 0.16);
    w.box('white', 2 * half + 0.12, 0.34, 0.16, 0, G + F - 0.05, 0.05); w.box('white', 2 * half + 0.24, 0.1, 0.26, 0, G + F + 0.29, 0.08);   // a second band over the first floor
    cornice(w, -half, half, TOP - 0.42, { high: 1.15, deep: 1.0 }); for (const x of irons) for (let f = 0; f < UP; f++) iron(w, x, G + f * F + 0.5, 3.5, f < UP - 1 ? F : 0); };

  front(() => { const bays = [-W / 2 + 0.53, -2.35, 2.35, W / 2 - 0.53]; shown(W / 2, [...pair(-6), ...pair(0), ...pair(6)], 0, bays, 1, [-6, 6]);
    // the door: two steps, a deep porch, a balcony of white stone over it, a lamp on either side
    w.box('concrete', 4.2, 0.16, 1.0, 0, 0.02, 0.3); w.box('concrete', 3.7, 0.16, 0.7, 0, 0.16, -0.1); w.box('stall:brown', 3.65, 0.62, 0.1, 0, G - 1.15, -1.1); room(w.small, [-1.85, 0.3, -4.6, 1.85, G - 0.6, -1.2], 'papers', true, 5); pane(w.small, -1.82, 0.3, 1.82, G - 1.15, -1.12); for (const x of [-1.78, -0.9, 0, 0.9, 1.78]) w.box('brown', 0.13, G - 1.2, 0.12, x, 0.3, -1.05); w.box('brown', 3.6, 0.14, 0.12, 0, 2.55, -1.05);
    for (const k of [-1, 1]) w.box('brick', 0.1, G - 0.55, 0.9, k * 1.86, 0, -0.65);
    w.box('white', 5.4, 0.2, 1.35, 0, G + 0.1, 0.62); w.box('white', 5.4, 0.16, 0.2, 0, G + 0.95, 1.18); for (const k of [-1, 1]) { w.box('white', 0.34, 0.95, 0.34, k * 2.53, G + 0.3, 1.15); w.box('white', 0.2, 0.16, 1.1, k * 2.58, G + 0.95, 0.6); } w.fine(() => { for (let i = 0; i < 15; i++) w.box('white', 0.13, 0.65, 0.13, -2.1 + i * 0.3, G + 0.3, 1.18); });
    for (const k of [-1, 1]) { w.box('black', 0.08, 0.08, 0.4, k * 2.35, 3.0, 0.28); w.ball('globe', 0.2, k * 2.35, 2.85, 0.52, 2); }
    awning(w, -5.25, G - 0.55, 4.6, 'tin', 'stucco'); awning(w, 5.25, G - 0.55, 4.6, 'tin', 'stucco');
    // the parapet, stepped up in the middle, with a stone cap
    parapet(-W / 2, W / 2, [[-W / 2, W / 2, 1.0], [-3.6, 3.6, 1.75], [-1.9, 1.9, 2.3]]); });
  function parapet(x0, x1, steps) { for (const [a, b, h] of steps) { w.box('brick', b - a, h, 0.36, (a + b) / 2, TOP + 0.6, -0.2); w.box('concrete', b - a + 0.14, 0.14, 0.52, (a + b) / 2, TOP + 0.6 + h, -0.2); } }

  // the long side along the cross street
  cross(() => { const h = D / 2, step = (D - 1.06) / 6, bays = Array.from({ length: 7 }, (_, i) => -h + 0.53 + i * step), near = (i) => (side > 0 ? i : 5 - i);   // near(0): the bay by the street's corner
    shown(h, [...pair(-12.2), ...pair(-6.4), -1.55, 0, 1.55, ...pair(6.4), ...pair(12.2)], 40, bays, near(4), [-6.4, 6.4]);
    { const i = near(4), x = (bays[i] + bays[i + 1]) / 2; w.box('brick', step - 1.0, G - 0.55, 0.3, x, 0, -0.3); w.box('green', 1.2, 2.3, 0.1, x, 0.1, -0.12); w.box('concrete', 1.8, 0.16, 0.7, x, -0.02, 0.2); w.box('white', 1.5, 0.2, 0.3, x, 2.45, -0.05); w.ball('bulb', 0.09, x, 2.9, 0.12, 1); }
    for (const i of [0, 1, 2]) { const k = near(i); awning(w, (bays[k] + bays[k + 1]) / 2, G - 0.55, step - 1.3, 'tin', 'stucco'); } parapet(-h, h, [[-h, h, 1.0], [-4.2, 4.2, 1.6]]); });

  // the blind side, over its neighbour's roof: bare brick, an old painted sign gone pale, a few small windows
  blind(() => { const h = D / 2, holes = floors([-side * 12.6, -side * 10]).map(([x, y, , b]) => [x, y + 0.3, 0.9, b - 0.4]); wall(w, 'brick', -h, h, -0.6, TOP + 1.5, holes); panes(w, holes, { ...look(90), sill: 'concrete' }); w.box('concrete', D + 0.04, 0.12, 0.5, 0, TOP + 1.5, -0.16);
    w.box('stucco', 13.4, 5.0, 0.02, side * 3.4, G + 1.9, 0.0); letters(w, 'brown', 'HOTEL', 2.0, side * 3.4, G + 4.3, 0.02, 0.4, 0.03); w.fine(() => letters(w, 'brown', 'ROOMS', 1.1, side * 3.4, G + 2.5, 0.02, 0.22, 0.03)); });

  // the back, on the lane: plain windows, a stair of iron and wood from floor to floor, the kitchen's shed, bins and barrels
  back(() => { const h = W / 2, xs = [-6.9, -4.6, 4.2, 6.7], holes = [...floors(xs), ...[-6.9, -4.6].map((x) => [x, 1.3, 1.0, 1.6]), ...Array.from({ length: UP }, (_, f) => [0.4, G + f * F + 0.12, 1.05, 2.2])]; wall(w, 'brick', -h, h, -0.6, TOP + 1.2, holes); panes(w, holes, { ...look(130), sill: 'concrete' }); w.box('concrete', W + 0.04, 0.12, 0.5, 0, TOP + 1.2, -0.16);
    for (let f = 0; f < UP; f++) { const y = G + f * F + 0.02, d = 1.7; w.box('timber', 5.4, 0.1, d, -0.6, y - 0.05, d / 2); w.fine(() => { for (const v of [0.5, 1.0]) w.box('timber', 5.4, 0.07, 0.05, -0.6, y + v, d); for (let i = 0; i <= 5; i++) w.box('timber', 0.08, 1.05, 0.08, -3.26 + i * 1.065, y, d - 0.03); });
      // down to the floor below, in the thickness of the gallery
      const n = 12, low = f ? F : G, x0 = f % 2 ? -3.0 : 1.7, run = f % 2 ? 3.6 : -3.6; w.fine(() => { for (let i = 0; i < n; i++) w.box('timber', 0.34, 0.05, 0.8, x0 + run * i / n, y - low * (i + 1) / n + 0.05, d + 0.45); }); for (const z of [d + 0.06, d + 0.85]) w.tube('timber', [[x0, y - 0.05, z], [x0 + run, y - low, z]], 0.07, 4); }
    for (const x of [-3.2, 2.0]) w.box('timber', 0.18, G + 2 * F + 1.05, 0.18, x, 0, 1.62);
    w.box('tin', 4.2, 0.08, 2.9, 6.0, 2.75, 1.4, { rx: 0.13 }); w.box('timber', 4.0, 2.7, 2.7, 6.0, -0.2, 1.35); w.box('green', 0.95, 2.0, 0.06, 5.2, 0, 2.72); w.cyl('black', 0.11, 0.11, 3.2, 7.4, 2.7, 1.2, { seg: 8 }); w.ball('bulb', 0.09, 5.2, 2.3, 2.85, 1);
    w.fine(() => { for (const [x, z, a] of [[-7.6, 0.6, 0.31], [-6.8, 0.7, 0.29], [-5.9, 0.55, 0.31]]) { w.cyl('grey', a, a * 1.05, 0.85, x, 0, z, { seg: 12 }); w.cyl('black', a * 1.08, a * 1.08, 0.05, x, 0.85, z, { seg: 12 }); } for (let i = 0; i < 4; i++) w.box('timber', 0.6, 0.5, 0.5, -4.4 + (i % 2) * 0.66, i > 1 ? 0.5 : 0, 0.5, { ry: 0.1 * i }); }); });

  // the roof: a tarred deck behind the parapet, the stair's head, chimneys, a tank, a light over the stairwell, and the name on its frame toward either street
  w.box('grey', W - 0.4, 0.2, D - 0.4, 0, TOP - 0.1, -D / 2); w.box('brick', 3.2, 2.6, 4.2, -side * 5.2, TOP + 0.1, -20.5); w.box('concrete', 3.5, 0.14, 4.5, -side * 5.2, TOP + 2.7, -20.5); w.box('green', 0.95, 2.0, 0.08, -side * 5.2, TOP + 0.1, -18.36);
  for (const [x, z] of [[-side * 8.1, -7], [-side * 8.1, -15], [side * 3.4, -28.8]]) { w.box('brick', 1.0, 3.3, 0.75, x, TOP, z); w.box('concrete', 1.2, 0.14, 0.95, x, TOP + 3.3, z); w.fine(() => { for (const k of [-0.24, 0.24]) w.cyl('tin', 0.13, 0.11, 0.45, x + k, TOP + 3.4, z, { seg: 8 }); }); }
  w.box('white', 2.6, 0.5, 3.4, side * 1.5, TOP + 0.1, -14.5); w.plate('glasspane', [[side * 1.5 - 1.2, TOP + 0.62, -12.9], [side * 1.5 + 1.2, TOP + 0.62, -12.9], [side * 1.5 + 1.2, TOP + 1.2, -14.5], [side * 1.5 - 1.2, TOP + 1.2, -14.5]], 0.04); w.plate('glasspane', [[side * 1.5 - 1.2, TOP + 0.62, -16.1], [side * 1.5 + 1.2, TOP + 0.62, -16.1], [side * 1.5 + 1.2, TOP + 1.2, -14.5], [side * 1.5 - 1.2, TOP + 1.2, -14.5]], 0.04);
  w.at(side * 4.2, TOP + 0.1, -24, 0, () => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) w.box('timber', 0.2, 2.2, 0.2, a * 0.9, 0, b * 0.9); w.box('timber', 2.6, 0.12, 2.6, 0, 2.2, 0); w.cyl('timber', 1.25, 1.2, 2.3, 0, 2.32, 0, { seg: 16 }); w.fine(() => { for (const y of [2.6, 3.3, 4.1]) w.cyl('black', 1.28, 1.28, 0.06, 0, y, 0, { seg: 16, open: true }); }); w.cyl('tin', 1.45, 0.05, 0.7, 0, 4.62, 0, { seg: 16 }); });
  // y: the letters' feet over the roof, so high that the parapet before them hides nothing from the far side of the street
  const name = (x, z, ry, y) => w.at(x, TOP + 0.1, z, ry, () => { const h = 2.3, half = 4.7; letters(w, 'red', 'HOTEL', h, 0, y, 0, 0.46, 0.2); w.fine(() => w.neon('tubecoral/red', 'HOTEL', h, 0, y, 0.15, 0.07));
    for (const v of [0, y - 0.12, y + h + 0.05]) if (v) w.box('black', 2 * half, 0.09, 0.09, 0, v, -0.18); for (let i = 0; i <= 4; i++) { const X = -half + 2 * half * i / 4; w.box('black', 0.09, y + h + 0.1, 0.09, X, 0, -0.18); w.tube('black', [[X, y + h * 0.7, -0.2], [X, 0, -2.6]], 0.04, 4); } w.fine(() => { for (let i = 0; i < 4; i++) { const a = -half + half * i / 2, b = a + half / 2; w.tube('black', [[a, 0, -0.18], [b, y - 0.1, -0.18]], 0.03, 4); w.tube('black', [[b, 0, -0.18], [a, y - 0.1, -0.18]], 0.03, 4); } }); });
  name(-side * 0.6, -1.2, 0, 4.5); name(side * (W / 2 - 1.2), -9.5, side * PI / 2, 3.9);
  w.cyl('white', 0.07, 0.04, 9, side * (W / 2 - 1.2), TOP + 0.1, -1.3, { seg: 8 }); w.ball('ochre', 0.13, side * (W / 2 - 1.2), TOP + 9.1, -1.3, 1);
}
