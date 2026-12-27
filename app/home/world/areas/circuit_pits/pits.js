// app/home/world/areas/circuit_pits/pits.js: THE PIT SIDE OF THE START STRAIGHT. The pit building with its thirty-six garages under a folded tin roof, race control and the podium at
// its end by the line, the lane and its paint, the pit wall with its fence and team stands, the grid and the chequered line, and the timing tower: a desert water tower that carries
// the board. layout.js says where everything stands; hands.js puts it down. The floors are laid elsewhere: here every floor is y = 0 and paint lies on it at PAINT_Y.
//
//   near(rest)   everything, for someone in the place. What stands many times is made once and given its places
//   far()        the same masses and colours for someone a kilometre away
import { Works, strokes } from './hands.js';
import * as L from './layout.js';

const PI = Math.PI, P = L.PITS, BAY = P.bay, T = L.TOWER, THICK = 0.012, INK = L.PAINT_Y + THICK;
// the building's heights: the first floor, the foot of its windows, their head, the valleys and the ridges of the folded roof
const FIRST = 4.7, SILL = 5.5, HEAD = 7.35, VALLEY = 7.72, RIDGE = 8.52, EAVE = -1.3, TILT = Math.atan2(RIDGE - VALLEY, BAY / 2), SLOPE = Math.hypot(RIDGE - VALLEY, BAY / 2);
const DEEP = P.z1 - P.z0, BACK = DEEP + 2.4;                       // the garages' depth; how far back the rear gallery's edge is
const bayX = (n) => P.control.x0 - (n - 0.5) * BAY;               // the middle of garage n, 1 nearest the pit exit
const spread = (list, z, y = 0) => list.map((x) => ({ x, y, z, yaw: 0 }));
// a stripe on the ground: only its upper face, at the height a coat of paint comes to
const mark = (w, s, wide, deep, x, z) => { const a = wide / 2, b = deep / 2; return w.face(s, [[x - a, INK, z + b], [x + a, INK, z + b], [x + a, INK, z - b], [x - a, INK, z - b]]); };
// words as flat strokes without a thickness, a sixth of a brush's triangles: there are hundreds of figures here. Read, as all words are, from +z of the frame they are made in
function ink(w, s, text, h, x, y, z, t = h * 0.16) { for (const l of strokes(text, h).lines) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = l[i], [c, e] = l[i + 1], long = Math.hypot(c - a, e - b), u = (c - a) / long * t / 2, v = (e - b) / long * t / 2, m = 0.8;
  const A = [x + a - u * m, y + b - v * m], C = [x + c + u * m, y + e + v * m]; w.face(s, [[A[0] + v, A[1] - u, z], [C[0] + v, C[1] - u, z], [C[0] - v, C[1] + u, z], [A[0] - v, A[1] + u, z]]); } }
// words on the road for a driver on the straight, their foot at x, their middle at z
const onRoad = (w, s, text, h, x, z, t) => w.flat(x, INK, z, 0, () => ink(w, s, text, h, 0, 0, 0, t));

// ---- the pit building ----
// one bay without its doors: a pier on its left edge, the wall to the next garage, the first floor, the front gallery, the band of windows, its fold of the roof. z = 0 is the front
function bay() { const w = new Works(), e = -BAY / 2;
  w.box('slab', 1, 4.4, 0.7, e, 0, 0.35); w.box('teal', 1.03, 1.1, 0.73, e, 0, 0.345); w.box('slab', 1, 4.4, 0.6, e, 0, DEEP - 0.3);
  w.sky = 0.3; w.box('concrete', 0.2, 4.4, DEEP - 1.3, e, 0, DEEP / 2 + 0.05); w.sky = 1;
  w.box('slab', BAY, 0.4, 0.4, 0, 4, 0.3); w.box('slab', BAY, 0.4, 0.3, 0, 4, DEEP - 0.25);
  w.box('concrete', BAY, 0.3, DEEP + 0.15, 0, 4.4, DEEP / 2 - 0.075); w.box('orange', BAY, 0.09, 0.03, 0, 4.42, -0.165);
  // a downpipe from the valley of the roof, and the raking strut that holds the eave
  w.box('rust', 0.1, 4.4, 0.1, e + 0.3, 0, -0.05); w.tube('bone', [[e, FIRST, 0.1], [e, VALLEY - 0.05, EAVE + 0.35]], 0.065, 6); w.tube('bone', [[e, FIRST, 0.1], [e, VALLEY - 0.05, 1.5]], 0.05, 5);
  // the gallery's rail
  for (const [y, t] of [[5.05, 0.03], [5.38, 0.03], [5.72, 0.06]]) w.box('bone', BAY, t, t, 0, y, 0.05);
  for (const x of [e, e + BAY / 3, e + 2 * BAY / 3]) w.box('bone', 0.05, 1.02, 0.05, x, FIRST, 0.05);
  // the upper storey stands back behind it: a low wall, glass, a door, and glass again up into the fold. It is in the roof's shade
  w.sky = 0.6; w.box('cream', BAY, SILL - FIRST, 0.12, 0, FIRST, 1.95); w.box('glass', BAY, HEAD - SILL, 0.05, 0, SILL, 1.95); w.box('cream', BAY, 0.2, 0.14, 0, HEAD, 1.95);
  w.side('roomglass', [[-3.3, VALLEY - 0.17], [3.3, VALLEY - 0.17], [0, RIDGE - 0.14]], 0.05, 0, 0, 1.95);
  for (let i = 0; i < 5; i++) w.box('dark', 0.07, HEAD - SILL, 0.12, e + 0.05 + i * 1.38, SILL, 1.93); w.box('teal', 0.95, 2.15, 0.1, 2.75, FIRST, 1.88); w.box('glasspane', 0.55, 0.7, 0.04, 2.75, 5.85, 1.82); w.sky = 1;
  // the back: a wall with a strip of high windows, the gallery, its post
  w.box('cream', BAY, VALLEY - FIRST + 0.05, 0.12, 0, FIRST, DEEP - 0.1); w.box('dark', 5.2, 1.15, 0.05, -0.5, 5.85, DEEP - 0.03); w.box('roomglass', 5.0, 0.98, 0.05, -0.5, 5.94, DEEP); w.box('teal', 0.95, 2.15, 0.06, 2.75, FIRST, DEEP - 0.02);
  w.side('cream', [[-3.4, VALLEY], [3.4, VALLEY], [0, RIDGE - 0.1]], 0.12, 0, 0, DEEP - 0.1);
  w.box('slab', BAY, 0.22, 2.4, 0, 4.48, DEEP + 1.2); w.box('bone', 0.16, 4.48, 0.16, e, 0, BACK - 0.2); w.tube('bone', [[e, 3.7, BACK - 0.2], [e, 4.48, DEEP + 1.2]], 0.05, 5);
  // its fold of the roof: two sheets, cream beneath, and a painted edge that makes the long zigzag of the building
  for (const k of [-1, 1]) { w.plate('tin', [[0, RIDGE, EAVE], [k * BAY / 2, VALLEY, EAVE], [k * BAY / 2, VALLEY, BACK + 0.4], [0, RIDGE, BACK + 0.4]], 0.08, 'cream');
    for (const z of [EAVE - 0.03, BACK + 0.43]) w.box('ochre', SLOPE + 0.05, 0.24, 0.05, k * BAY / 4, (RIDGE + VALLEY) / 2 - 0.18, z, { rz: -k * TILT }); }
  return w; }
// the rear gallery's rail, for the bays that have no stairs; and the stairs, down along the building to the apron
function railOf(w, x0, x1, z) { for (const [y, t] of [[5.05, 0.03], [5.38, 0.03], [5.72, 0.06]]) w.box('bone', x1 - x0, t, t, (x0 + x1) / 2, y, z); const n = Math.max(1, Math.round((x1 - x0) / 2.33)); for (let i = 0; i < n; i++) w.box('bone', 0.05, 1.02, 0.05, x0 + 0.025 + i * (x1 - x0) / n, FIRST, z); }
function rearRail() { const w = new Works(); railOf(w, -3.5, 3.5, BACK - 0.05); return w; }
function stairs() { const w = new Works(), n = 26, up = FIRST / n, run = 0.28, x0 = 2.3, z = BACK + 0.75, foot = x0 - n * run;
  railOf(w, -3.5, x0, BACK - 0.05); w.box('steel', 1.2, 0.12, 1.5, x0 + 0.6, FIRST - 0.12, z); for (const q of [z - 0.65, z + 0.65]) w.box('bone', 0.1, FIRST - 0.12, 0.1, x0 + 1.1, 0, q); railOf(w, x0, x0 + 1.2, BACK + 1.45); w.box('bone', 0.05, 0.06, 1.5, x0 + 1.18, 5.72, z); w.box('bone', 0.05, 0.03, 1.5, x0 + 1.18, 5.2, z);
  for (let i = 1; i < n; i++) w.box('steel', run + 0.03, 0.04, 1.25, x0 - (i - 0.5) * run, FIRST - i * up - 0.04, z);
  for (const q of [-0.66, 0.66]) { w.plate('rust', [[x0, FIRST, z + q - 0.03], [x0, FIRST, z + q + 0.03], [foot, 0.02, z + q + 0.03], [foot, 0.02, z + q - 0.03]], 0.28);
    w.tube('bone', [[x0, FIRST + 1.02, z + q], [foot, 1.0, z + q], [foot, 0, z + q]], 0.03, 5); for (let i = 1; i < 5; i++) w.box('bone', 0.04, 1.0, 0.04, x0 - i * n * run / 5, FIRST * (1 - i / 5), z + q); }
  return w; }

// ---- what is in a garage: its two roller doors and, where one is up, the things of a team that has been here all week ----
function shutter(w, paint, foot, z, out) { w.box(paint, 6, 4 - foot, 0.05, 0, foot, z); w.box('dark', 6, 0.09, 0.09, 0, foot, z); for (let y = foot + 0.42; y < 3.9; y += 0.42) w.box(paint, 5.96, 0.05, 0.03, 0, y, z + out * 0.035); for (const k of [-1, 1]) w.box('steel', 0.08, 4, 0.14, k * 3.03, 0, z); }
function room(w, band) { w.box('grey', 6.7, THICK, DEEP - 0.9, 0, L.PAINT_Y, DEEP / 2 + 0.05); w.sky = 0.3; w.box('dark', 6.8, 0.05, DEEP - 1.2, 0, 4.34, DEEP / 2);
  for (const k of [-1, 1]) { w.box(band, 0.03, 1.3, DEEP - 1.5, k * 3.38, 0, DEEP / 2 + 0.05); w.box('ceiling', 0.16, 0.05, 6, k * 1.7, 4.2, 6); } }
function tyres(w, x, z, n, r = 0.33) { for (let i = 0; i < n; i++) w.cyl('tyre', r, r, 0.26, x, i * 0.29, z, { seg: 11, open: i < n - 1 }); w.cyl('black', r - 0.05, r - 0.05, n * 0.29 - 0.1, x, 0, z, { seg: 7, open: true }); w.cyl('steel', 0.2, 0.2, 0.1, x, n * 0.29 - 0.12, z, { seg: 8 }); }
function chest(w, x, z, ry, paint) { w.at(x, 0, z, ry, () => { for (const k of [-1, 1]) w.box('black', 0.08, 0.12, 0.4, k * 0.5, 0, 0); w.box(paint, 1.2, 0.85, 0.55, 0, 0.12, 0); w.box('dark', 1.22, 0.04, 0.57, 0, 0.97, 0); for (let i = 0; i < 4; i++) w.box('chrome', 1.05, 0.025, 0.03, 0, 0.27 + i * 0.19, 0.285); w.box(paint, 0.7, 0.32, 0.35, -0.15, 1.01, -0.06); w.box('chrome', 0.5, 0.02, 0.03, -0.15, 1.18, 0.125); }); }
function bench(w, x, z, ry) { w.at(x, 0, z, ry, () => { w.box('timber', 3, 0.07, 0.75, 0, 0.88, 0); for (const k of [-1.4, 0, 1.4]) for (const q of [-0.3, 0.3]) w.box('steel', 0.06, 0.88, 0.06, k, 0, q); w.box('steel', 2.9, 0.03, 0.6, 0, 0.3, 0); w.box('timber', 3, 0.9, 0.04, 0, 1.25, -0.36); for (let i = 0; i < 6; i++) w.box('chrome', 0.04, 0.3 + (i % 3) * 0.1, 0.02, -1.2 + i * 0.3, 1.4, -0.33);
  w.box('blue', 0.16, 0.2, 0.3, 1.1, 0.95, 0.2); w.box('yellow', 0.4, 0.22, 0.3, -0.6, 0.95, 0); w.cyl('red', 0.1, 0.1, 0.26, 0.3, 0.95, -0.1, { seg: 10 }); w.box('dark', 0.5, 0.3, 0.45, -0.7, 0.33, 0); }); }
function jack(w, x, z, ry) { w.at(x, 0, z, ry, () => { w.box('redgloss', 0.34, 0.12, 0.8, 0, 0.06, 0); for (const q of [-0.32, 0.32]) w.cyl('black', 0.07, 0.07, 0.44, 0, 0.07, q, { axis: 'x', seg: 8 }); w.cyl('chrome', 0.07, 0.07, 0.12, 0, 0.18, 0.3, { seg: 8 }); w.tube('chrome', [[0, 0.16, -0.35], [0, 1.0, -1.0]], 0.02, 5); w.box('black', 0.34, 0.04, 0.04, 0, 1.0, -1.0); }); }
// the arm over the working lane that carries air and light to a car, 3 m up
function arm(w) { w.sky = 1; w.box('silver', 0.12, 0.22, 4.4, 2.2, 3.1, -1.9); w.tube('silver', [[2.2, 3.98, 0.2], [2.2, 3.3, -2.8]], 0.03, 5); w.box('ceiling', 0.3, 0.04, 1.2, 2.2, 3.05, -3.2); w.box('yellow', 0.16, 0.26, 0.3, 2.2, 3.08, -4.05); w.tube('black', [[2.2, 3.1, -3.7], [2.32, 2.2, -3.72], [2.2, 1.7, -3.7]], 0.02, 4); }
// a car asleep under its dust sheet, nose to the lane
function sheeted(w, x, z) { w.at(x, 0, z, PI / 2, () => { w.side('canvas', [[-2.2, 0.12], [2.2, 0.12], [2.25, 0.5], [1.9, 0.72], [0.8, 0.86], [0.2, 1.2], [-0.7, 1.24], [-1.5, 0.95], [-2.1, 0.92], [-2.28, 0.55]], 1.74); w.side('canvas', [[-2.05, 0.12], [2.05, 0.12], [2.1, 0.45], [1.8, 0.6], [-1.9, 0.78], [-2.1, 0.5]], 1.92);
  for (const a of [-1.35, 1.35]) for (const k of [-1, 1]) w.cyl('tyre', 0.32, 0.32, 0.2, a, 0.32, k * 0.84, { axis: 'z', seg: 12 }); w.box('red', 0.04, 0.01, 1.76, 0.5, 1.03, 0, { rz: -0.51 }); }); }
const KINDS = {
  // working: everything out, the chest by the door
  'garage-work': (w) => { room(w, 'ochre'); shutter(w, 'tin', 0, DEEP - 0.3, 1); chest(w, -2.7, 3.2, PI / 2, 'redgloss'); chest(w, -2.7, 4.9, PI / 2, 'redgloss'); bench(w, 2.85, 6, -PI / 2); jack(w, 0.4, 3.4, 2.7); tyres(w, -2.8, 7.2, 4); tyres(w, -2.8, 8, 4); tyres(w, -2.0, 7.6, 3); w.box('cream', 3.4, 2.3, 0.08, 0, 0, 11); w.box('teal', 3.44, 0.3, 0.1, 0, 1.7, 11);
    w.cyl('bluegloss', 0.29, 0.29, 0.88, 2.8, 0, 2.2, { seg: 14 }); w.sky = 1; tyres(w, -2.55, -0.65, 3); w.box('steel', 0.8, 0.05, 0.75, 2.3, 0.1, -0.7); tyres(w, 2.3, -0.7, 2); arm(w); },
  // a car in its sheet, and both doors up: the light of the paddock stands behind it
  'garage-car': (w) => { room(w, 'teal'); sheeted(w, 0, 5.6); w.box('tin', 6, 0.35, 0.3, 0, 3.7, DEEP - 0.35); chest(w, 2.7, 9.5, -PI / 2, 'yellowgloss'); tyres(w, -2.8, 3, 5); tyres(w, -2.8, 3.8, 5); tyres(w, -2.8, 4.6, 4); bench(w, -2.85, 11, PI / 2); w.cyl('yellow', 0.29, 0.29, 0.88, 2.8, 0, 12.2, { seg: 14 }); w.box('steel', 0.5, 1.9, 1.6, 3.05, 0, 3.4); for (const y of [0.5, 1.0, 1.5]) w.box('canvas', 0.52, 0.22, 1.3, 3.03, y, 3.4); arm(w); },
  // half down against the sun
  'garage-half': (w) => { shutter(w, 'cream', 1.9, 0.3, -1); room(w, 'brick'); shutter(w, 'tin', 0, DEEP - 0.3, 1); tyres(w, -1.9, 1.7, 3); tyres(w, -1.1, 1.8, 2); chest(w, 2.2, 2.2, PI + 0.3, 'bluegloss'); w.box('timber', 1.2, 0.7, 0.9, 0.4, 0, 3); w.box('dark', 6.7, 4.2, 0.1, 0, 0, 7); w.sky = 1; jack(w, 1.7, -0.7, 1.4); },
  'garage-shut': (w) => { shutter(w, 'cream', 0, 0.3, -1); shutter(w, 'tin', 0, DEEP - 0.3, 1); w.box('steel', 0.4, 0.05, 0.06, 0, 0.55, 0.22); },
  'garage-shut-old': (w) => { shutter(w, 'sky', 0, 0.3, -1); shutter(w, 'rust', 0, DEEP - 0.3, 1); w.box('steel', 0.4, 0.05, 0.06, 0, 0.55, 0.22); w.box('tin', 1.4, 0.9, 0.02, -1.3, 0.35, 0.225); },
};
// which garage is which, from number 1 on: the doors by the line are busiest
const ROW = 'whcwswhcsowchswoshcwsohwsscohsowsohs', LETTER = { w: 'garage-work', c: 'garage-car', h: 'garage-half', s: 'garage-shut', o: 'garage-shut-old' };

// a garage's number on a plate that stands proud of the gallery's edge, so it can be read from the grid; a smaller one behind for the paddock
function number(w, n) { const x = bayX(n), text = String(n);
  w.at(x, 0, P.z0 - 0.16, PI, () => { w.box('black', 1.5, 1.06, 0.06, 0, 4.06, 0.04); w.box('white', 1.42, 0.98, 0.03, 0, 4.1, 0.075); ink(w, 'black', text, 0.68, 0, 4.25, 0.105, 0.13); });
  w.box('teal', 1, 0.6, 0.04, x, 4.05, P.z1 + 0.0); ink(w, 'white', text, 0.38, x, 4.16, P.z1 + 0.035, 0.075); }

// what stands on the roof: a vent on a ridge, a cooler in a valley, a stayed aerial
function vent() { const w = new Works(); w.box('tin', 0.7, 0.35, 0.7, 0, 8.3, 0); w.cyl('steel', 0.2, 0.2, 0.25, 0, 8.6, 0, { seg: 10 }); w.cyl('rusty', 0.34, 0.12, 0.15, 0, 8.84, 0, { seg: 10 }); return w; }
function cooler() { const w = new Works(); for (const k of [-0.55, 0.55]) w.box('steel', 0.08, 0.35, 1.2, k, 7.72, 0); w.box('bone', 1.5, 0.85, 1.2, 0, 8.05, 0); w.box('dark', 1.2, 0.5, 0.04, 0, 8.2, -0.6); w.cyl('dark', 0.38, 0.38, 0.05, 0, 8.9, 0, { seg: 12 }); w.tube('rust', [[0.75, 8.2, 0], [1.6, 8.2, 0], [1.6, 8.0, 0]], 0.05, 5); return w; }
function aerial() { const w = new Works(); w.cyl('steel', 0.04, 0.025, 4.2, 0, 8.4, 0, { seg: 6 }); for (const [y, l] of [[11.2, 1.5], [11.6, 1.2], [12, 0.9]]) w.box('steel', l, 0.03, 0.03, 0, y, 0); for (const a of [0.5, 2.6, 4.7]) w.tube('steel', [[0, 11, 0], [Math.cos(a) * 1.5, 8.2, Math.sin(a) * 1.5]], 0.012, 3); return w; }

// race control: the last 28 m by the line. Glass that leans out over the lane as a control room's does, and between its two halves the podium's balcony
async function control(w, rest) { const C = P.control, mid = (C.x0 + C.x1) / 2, H = (C.x1 - C.x0) / 2, Z = P.z0;
  const here = (fn) => w.at(mid, 0, Z, 0, fn);
  here(() => { // the ground floor: slab piers, a glazed way in under the podium, two doors for the cars that are weighed
    w.box('slab', 2 * H, 4.4, DEEP - 1, 0, 0, DEEP / 2 + 0.5); for (const x of [-H + 0.4, -6.4, 6.4, H - 0.4]) { w.box('slab', 0.8, 4.4, 1, x, 0, 0.5); w.box('teal', 0.83, 1.1, 1.03, x, 0, 0.495); }
    w.sky = 0.5; w.box('glass', 11.6, 3.1, 0.06, 0, 0.1, 0.95); w.box('orange', 11.9, 0.5, 0.2, 0, 3.3, 0.88); for (let i = 0; i < 9; i++) w.box('dark', 0.09, 3.2, 0.12, -5.6 + i * 1.4, 0, 0.92);
    for (const k of [-1, 1]) { w.box('sky', 5.8, 3.8, 0.06, k * 10, 0, 0.95); for (let i = 1; i < 12; i++) w.box('sky', 5.76, 0.05, 0.04, k * 10, i * 0.31, 0.91); } w.sky = 1;
    w.box('concrete', 2 * H + 0.3, 0.3, DEEP + 0.15, 0, 4.4, DEEP / 2 - 0.075); w.box('orange', 2 * H + 0.3, 0.09, 0.03, 0, 4.42, -0.165); });
  await rest();
  here(() => { // the first floor
    w.box('cream', 2 * H, 8.3 - FIRST, DEEP - 2.1, 0, FIRST, DEEP / 2 + 1.05);
    for (const k of [-1, 1]) { const a = k * 6.6, b = k * H; w.side('cream', [[-2.2, FIRST], [-0.7, FIRST], [-0.7, 5.35], [0.45, 8.3], [-2.2, 8.3]], H - 6.6, (a + b) / 2, 0, 0, { ry: PI / 2 });
      const z = (y) => 0.7 - (y - 5.35) * 0.39 - 0.03; w.plate('glass', [[a + k * 0.15, 8.15, z(8.15)], [b - k * 0.15, 8.15, z(8.15)], [b - k * 0.15, 5.45, z(5.45)], [a + k * 0.15, 5.45, z(5.45)]], 0.08);
      for (let i = 0; i <= 5; i++) { const x = a + (b - a) * (0.02 + i * 0.192); w.tube('dark', [[x, 5.4, z(5.4) - 0.03], [x, 8.25, z(8.25) - 0.03]], 0.05, 4); }
      // the gallery before the glass
      railOf(w, Math.min(a, b), Math.max(a, b), 0.05); }
    // glass round the end that looks down to the first corner, and at the back
    w.box('dark', 0.08, 2.2, 12.4, H + 0.01, 5.6, 9); w.box('glass', 0.08, 2.0, 12.2, H + 0.04, 5.7, 9); for (let i = 1; i < 6; i++) w.box('dark', 0.05, 2.0, 0.09, H + 0.08, 5.7, 2.9 + i * 2.03);
    w.box('dark', 22, 1.5, 0.06, 0, 5.8, DEEP + 0.01); w.box('roomglass', 21.8, 1.32, 0.06, 0, 5.89, DEEP + 0.03); for (let i = 1; i < 10; i++) w.box('dark', 0.09, 1.32, 0.05, -10.9 + i * 2.18, 5.89, DEEP + 0.06);
    w.box('slab', 2 * H, 0.22, 2.4, 0, 4.48, DEEP + 1.2); for (let i = 0; i <= 4; i++) w.box('bone', 0.16, 4.48, 0.16, -H + 0.1 + i * (2 * H - 0.2) / 4, 0, BACK - 0.2);
    for (const x of [-9, 0, 9]) { w.box('tin', 4, 3.6, 0.06, x, 0, DEEP + 0.02); for (let i = 1; i < 12; i++) w.box('tin', 3.96, 0.05, 0.03, x, i * 0.3, DEEP + 0.06); }
    // the roof: one flat slab, thicker than the garages' tin, its edge painted, the name cut from sheet along it
    w.box('slab', 2 * H + 1.2, 0.22, 23.5, 0, 8.3, 9.05); w.box('ochre', 2 * H + 1.3, 0.62, 0.12, 0, 8.28, -2.75); w.box('ochre', 0.12, 0.62, 23.5, H + 0.62, 8.28, 9.05); w.box('ochre', 0.12, 0.62, 23.5, -H - 0.62, 8.28, 9.05); w.box('ochre', 2 * H + 1.3, 0.62, 0.12, 0, 8.28, 20.85); });
  await rest();
  here(() => { w.at(0, 0, -2.81, PI, () => w.brush('white', 'RACE CONTROL', 0.44, 0, 8.37, 0.006, { t: 0.08 }));
    // the podium: twelve metres by four, out over the working lane on four brackets, its edge chequered
    w.box('concrete', 12, 0.3, 4, 0, 4.4, -0.2 - 0.05); for (const x of [-5.4, -1.9, 1.9, 5.4]) w.plate('bone', [[x - 0.1, 4.38, -2], [x + 0.1, 4.38, -2], [x + 0.1, 3.4, 0.05], [x - 0.1, 3.4, 0.05]], 0.22);
    for (let i = 0; i < 30; i++) for (let j = 0; j < 2; j++) { const x = -6 + i * 0.4, y = 4.34 + j * 0.2; w.face((i + j) % 2 ? 'black' : 'white', [[x + 0.4, y, -2.29], [x, y, -2.29], [x, y + 0.2, -2.29], [x + 0.4, y + 0.2, -2.29]]); } w.box('white', 12, 0.4, 0.03, 0, 4.34, -2.265);
    for (const y of [5.12, 5.62]) { w.box('silver', 12, 0.045, 0.045, 0, y, -2.2); for (const k of [-1, 1]) w.box('silver', 0.045, 0.045, 2.2, k * 5.97, y, -1.1); } for (let i = 0; i <= 8; i++) w.box('silver', 0.045, 0.95, 0.045, -5.95 + i * 1.4875, FIRST, -2.2);
    // three steps with their numbers, and behind them the board: a sun going down in stripes
    for (const [x, h, s, n] of [[0, 0.78, 'yellow', '1'], [1.9, 0.52, 'silver', '2'], [-1.9, 0.34, 'rust', '3']]) { w.box('white', 1.86, h, 1.2, x, FIRST, 0.1); w.box(s, 1.88, 0.05, 1.22, x, FIRST + h, 0.1); w.at(x, 0, -0.51, PI, () => w.brush('black', n, h * 0.62, 0, FIRST + h * 0.17, 0)); }
    w.box('steel', 9.3, 0.3, 0.1, 0, FIRST, 1.62); w.box('cream', 9.2, 2.95, 0.08, 0, 5.0, 1.6); for (let i = 0; i < 6; i++) { const y = i * 0.4, r = 2.35, half = Math.sqrt(r * r - (y + 0.14) ** 2); w.box(i < 2 ? 'red' : i < 4 ? 'orange' : 'yellow', 2 * half, 0.29, 0.03, 0, 5.2 + y, 1.55); } w.box('teal', 9.2, 0.2, 0.03, 0, 5.0, 1.55);
    for (const k of [-1, 1]) { w.box('teal', 1.2, 2.3, 0.08, k * 5.5, FIRST, 2.05); w.box('ceiling', 3, 0.05, 0.2, k * 2.6, 8.22, -1.4); }
    // on its roof: a lattice mast, two dishes turned to the sky, the machine that keeps the room cool
    for (const [a, b] of [[-0.35, -0.3], [0.35, -0.3], [0, 0.35]]) w.tube('steel', [[9 + a, 8.5, 12 + b], [9 + a * 0.4, 15, 12 + b * 0.4]], 0.035, 4); for (let i = 0; i < 9; i++) { const y = 8.7 + i * 0.7, k = 1 - 0.6 * i / 9, s = i % 2 ? 1 : -1; w.tube('steel', [[9 - s * 0.35 * k, y, 12 - 0.3 * k], [9 + s * 0.35 * k, y + 0.6, 12 - 0.3 * k]], 0.018, 3); w.tube('steel', [[9 + 0.35 * k, y, 12 - 0.3 * k], [9, y + 0.6, 12 + 0.35 * k]], 0.018, 3); } w.cyl('steel', 0.03, 0.015, 2.6, 9, 15, 12, { seg: 5 }); w.ball('lampred', 0.13, 9, 15.1, 12.2, 1);
    for (const [x, z, r] of [[-7, 13, 0.4], [-4.4, 14, -0.3]]) { w.cyl('steel', 0.08, 0.08, 0.7, x, 8.5, z, { seg: 6 }); w.at(x, 9.3, z, { ry: r, rx: -0.9 }, () => { w.cyl('white', 0.25, 0.85, 0.28, 0, 0, 0, { seg: 16 }); w.tube('steel', [[0, 0.2, 0], [0, 0.95, 0]], 0.025, 4); }); }
    w.box('bone', 3.4, 0.45, 2, 2, 8.5, 9); for (const k of [-0.9, 0.9]) w.cyl('dark', 0.6, 0.6, 0.05, 2 + k, 8.95, 9, { seg: 14 }); });
}

// ---- the pit wall ----
// from one gate to the next: wall and coping, platform, the low barrier on the lane's side, the fence that leans out over the track's verge. x = 0 is halfway between two gates
function wallLength(long = 23, gate = 2) { const w = new Works(), z = L.WALL.z0, n = Math.round(long / 3.83), step = long / n, all = long + gate;
  w.box('slab', long, 1.27, 0.25, 0, 0, z + 0.125); w.box('white', long, 0.62, 0.02, 0, 0.42, z - 0.01); w.box('ochre', long, 0.1, 0.3, 0, 1.26, z + 0.125); for (let i = 1; i < n; i++) w.box('dark', 0.03, 1.2, 0.03, -long / 2 + i * step, 0.02, z - 0.012);
  w.box('concrete', long, 0.35, 1.5, 0, 0, z + 1.0); w.box('yellow', long, THICK, 0.1, 0, 0.35, z + 1.68);
  w.box('slab', long, 0.65, 0.22, 0, 0, L.WALL.z1 - 0.2); for (let i = 0; i < n; i += 2) w.box('red', step - 0.06, 0.3, 0.24, -long / 2 + (i + 0.5) * step, 0.36, L.WALL.z1 - 0.2);
  const posts = Math.max(1, Math.round(all / 5)); for (let i = 0; i < posts; i++) { const x = -long / 2 + 0.1 + i * (long - 0.2) / Math.max(1, posts - 1); w.box('steel', 0.09, 1.75, 0.09, x, 1.3, z + 0.12); w.tube('steel', [[x, 3.02, z + 0.12], [x, 3.5, z - 0.36]], 0.045, 4); }
  for (const [y, q, t] of [[1.95, 0.12, 0.025], [2.25, 0.12, 0.025], [2.55, 0.12, 0.025], [2.85, 0.12, 0.025], [3.05, 0.1, 0.05], [3.27, -0.13, 0.025], [3.48, -0.35, 0.05]]) w.box('steel', all, t, t, 0, y, z + q);
  return w; }
// the gate: a barred leaf in the orange a driver looks for, and the same orange on the ends of the wall
function gate() { const w = new Works(), z = L.WALL.z0 + 0.12; for (const y of [0.15, 1.25]) w.box('orange', 1.9, 0.07, 0.06, 0, y, z); for (let i = 0; i < 6; i++) w.box('orange', 0.045, 1.1, 0.045, -0.93 + i * 0.372, 0.17, z); for (const k of [-1, 1]) { w.box('orange', 1, 0.64, 0.02, k * 1.5, 0.41, L.WALL.z0 - 0.025); w.box('steel', 0.05, 0.35, 1.5, k * 1.02, 0, L.WALL.z0 + 1.0); } return w; }
// a team's stand: a desk and a long bench under a tilted roof, looking over the wall at the track
function teamStand(roof) { const w = new Works(), z = L.WALL.z0, y = 0.35;
  for (const x of [-2.4, 0, 2.4]) { w.box('steel', 0.08, 2.35, 0.08, x, y, z + 1.6); w.box('steel', 0.08, 2.65, 0.08, x, y, z + 0.4); }
  w.plate(roof, [[-2.6, 3.1, z + 0.1], [2.6, 3.1, z + 0.1], [2.6, 2.75, z + 2.05], [-2.6, 2.75, z + 2.05]], 0.07, 'cream'); w.box('white', 5.2, 0.3, 0.04, 0, 2.85, z + 0.12);
  w.sky = 0.6; w.box(roof, 4.8, 0.7, 0.04, 0, y + 1.0, z + 0.36); w.box('timber', 4.8, 0.05, 0.5, 0, y + 1.0, z + 0.65); w.box('timber', 4.6, 0.06, 0.38, 0, y + 0.72, z + 1.25); for (const x of [-2, -0.7, 0.7, 2]) w.box('steel', 0.06, 0.72, 0.3, x, y, z + 1.25); w.box('steel', 4.7, 0.04, 0.05, 0, y + 0.3, z + 1.0);
  for (const x of [-1.7, -0.7, 0.9]) w.at(x, y + 1.08, z + 0.5, 0, () => { w.box('black', 0.6, 0.4, 0.06, 0, 0, 0); w.box('glasspane', 0.54, 0.34, 0.02, 0, 0.03, 0.035); }); w.box('ceiling', 3.6, 0.04, 0.1, 0, 2.72, z + 1.0); return w; }

// ---- paint: the lane, and the grid ----
function lanePaint(w) { const A = L.LANE, x0 = A.entry, x1 = A.exit, long = x1 - x0 - 0.4, mid = (x0 + x1) / 2, div = A.z0 + A.fast;
  // the fast lane by the wall, two lines and a gap between it and where the cars are worked on
  for (const z of [div + 0.05, div + 0.55]) mark(w, 'white', long, 0.1, mid, z); mark(w, 'yellow', long, 0.1, mid, A.z0 + 0.12);
  // over the way in and the way out, a line and the speed. The figures are long because a driver reads them from low down
  for (const x of [x0, x1]) mark(w, 'white', 0.2, A.z1 - A.z0, x, (A.z0 + A.z1) / 2);
  onRoad(w, 'white', '60', 4.2, x0 + 2.2, div + 5.6, 0.55); onRoad(w, 'white', '60', 2.4, x0 + 2.2, A.z0 + 1.85, 0.32); onRoad(w, 'white', 'PIT', 2.6, x0 - 6, div + 2, 0.34);
  // boards with the same, both sides of the way in
  for (const z of [A.z0 - 0.5, A.z1 + 0.6]) { w.box('steel', 0.08, 1.9, 0.08, x0, 0, z); w.cyl('red', 0.52, 0.52, 0.05, x0 - 0.06, 2.3, z, { axis: 'x', seg: 24 }); w.cyl('white', 0.4, 0.4, 0.03, x0 - 0.09, 2.3, z, { axis: 'x', seg: 24 }); w.at(x0 - 0.115, 2.3, z, -PI / 2, () => w.brush('black', '60', 0.36, 0, -0.18, 0)); }
  // the light at the way out, on both sides: red above, green below and lit, a small blue one for a car that is coming by
  for (const z of [A.z0 - 0.45, A.z1 + 0.6]) { w.cyl('steel', 0.07, 0.07, 2.2, x1, 0, z, { seg: 8 }); w.box('yellow', 0.35, 0.5, 0.35, x1, 0, z); w.box('black', 0.22, 1.35, 0.6, x1, 2.1, z);
    for (const [y, s] of [[3.1, 'redgloss'], [2.62, 'lampgreen']]) { w.cyl(s, 0.17, 0.17, 0.04, x1 - 0.12, y, z, { axis: 'x', seg: 16 }); w.box('black', 0.2, 0.03, 0.42, x1 - 0.2, y + 0.19, z); } w.cyl('bluegloss', 0.08, 0.08, 0.04, x1 - 0.12, 2.28, z, { axis: 'x', seg: 12 }); } }
// before each garage: the box a car stops in, the bar for its nose, and the edges of the team's piece of lane
function boxMark() { const w = new Works(), z = 21.1; for (const k of [-1, 1]) mark(w, 'yellow', 5.4, 0.1, 0, z + k * 1.15); mark(w, 'yellow', 0.1, 2.2, -2.65, z); mark(w, 'white', 0.22, 2.2, 2.55, z); for (const k of [-1, 1]) mark(w, 'white', 0.5, 0.1, 1.75, z + k * 0.72);
  mark(w, 'white', 0.1, 7.6, -BAY / 2, 23.3); mark(w, 'rust', 5.9, 0.12, 0, 26.9); return w; }
function slot() { const w = new Works(), G = L.GRID; mark(w, 'white', 0.14, G.bar, 0, 0); for (const k of [-1, 1]) mark(w, 'white', 0.9, 0.14, -0.52, k * (G.bar / 2 - 0.07)); mark(w, 'yellow', 1.2, 0.1, -3.4, 0); return w; }
function gridNumbers(w, from, to) { const G = L.GRID; for (let n = from; n <= to; n++) onRoad(w, 'white', String(n), 1.5, G.first - (n - 1) * G.step + 0.45, n % 2 ? -G.off : G.off, 0.2); }
function finish(w) { const half = L.TRACK.half - 0.2, D = L.LINE.deep, cols = 32, s = 2 * half / cols, r = (D - 0.2) / 3; for (const x of [0.05, D - 0.05]) mark(w, 'white', 0.1, 2 * half, L.LINE.x + x, 0); for (let i = 0; i < cols; i++) for (let j = 0; j < 3; j++) mark(w, (i + j) % 2 ? 'black' : 'white', r, s, L.LINE.x + 0.1 + (j + 0.5) * r, -half + (i + 0.5) * s); }

// ---- the timing tower ----
const BOARD = { y0: 8.6, y1: 20.8, half: 5.35 }, DECK = 21.4, DRUM = [23.6, 29.4], R = 4.1, spreadAt = (y) => 4.6 - 1.5 * y / DECK;
// place, the car's number, its best lap
const TIMES = [[12, '3:58.204'], [7, '3:58.371'], [31, '3:58.590'], [4, '3:58.948'], [22, '3:59.127'], [58, '3:59.402'], [9, '3:59.815'], [16, '4:00.063']];   // a quick GT car round 12.4 km
// one face of the board, read from +z of its own frame: black sheet on a steel frame, a heading in white paint, eight rows of lamps
function board() { const w = new Works(), B = BOARD, high = B.y1 - B.y0; w.box('dark', 2 * B.half, high, 0.22, 0, B.y0, 0); w.box('blackgloss', 2 * B.half - 0.5, high - 1.75, 0.04, 0, B.y0 + 0.25, 0.12); w.box('teal', 2 * B.half, 1.3, 0.06, 0, B.y1 - 1.3, 0.13);
  w.brush('white', 'LAP TIMES', 0.8, 0, B.y1 - 1.05, 0.17, { t: 0.14 }); for (const y of [B.y0 - 0.02, B.y1 - 0.1]) w.box('ochre', 2 * B.half + 0.1, 0.12, 0.3, 0, y, 0.02);
  TIMES.forEach(([car, time], i) => { const y = B.y1 - 2.52 - i * 1.29; for (const [text, x] of [[String(i + 1), -4.55], [String(car), -2.75], [time, 1.95]]) ink(w, 'board', text, 0.86, x, y, 0.18, 0.15); }); return w; }
async function tower(w, rest) { const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], p = ([a, b], y) => [a * spreadAt(y), y, b * spreadAt(y)], N = 4, level = (i) => 0.4 + i * (DECK - 0.4) / N;
  w.at(T.x, 0, T.z, 0, () => { // four legs, leaning in, braced with rods; the pipe up the middle that a water tower has
    for (const c of C) { w.box('concrete', 1.5, 0.45, 1.5, c[0] * spreadAt(0), 0, c[1] * spreadAt(0)); w.tube('pale', [p(c, 0.4), p(c, DECK)], 0.24, 8); w.box('steel', 0.8, 0.08, 0.8, c[0] * spreadAt(0), 0.45, c[1] * spreadAt(0)); }
    for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const a = C[k], b = C[(k + 1) % 4]; w.tube('pale', [p(a, level(i + 1)), p(b, level(i + 1))], 0.12, 6); w.tube('rust', [p(a, level(i)), p(b, level(i + 1))], 0.055, 5); w.tube('rust', [p(b, level(i)), p(a, level(i + 1))], 0.055, 5); }
    w.cyl('tin', 0.42, 0.42, DECK, 0, 0, 0, { seg: 12 }); for (const y of [5.6, 10.9, 16.1]) w.cyl('rust', 0.5, 0.5, 0.14, 0, y, 0, { seg: 12 });
    // what holds the board off the legs
    for (const y of [BOARD.y0 + 0.4, 14.6, BOARD.y1 - 0.4]) for (const k of [-1, 1]) { const s = spreadAt(y); w.tube('steel', [[k * s, y, -s], [k * s, y, -BOARD.half]], 0.07, 5); w.tube('steel', [[-s, y, k * s], [-BOARD.half, y, k * s]], 0.07, 5); } });
  await rest();
  w.at(T.x, 0, T.z, 0, () => { // the lookout's deck under the drum, its rail and hut
    w.cyl('steel', R + 1.2, R + 1.2, 0.16, 0, DECK, 0, { seg: 24 }); w.cyl('ochre', R + 1.24, R + 1.24, 0.26, 0, DECK - 0.12, 0, { seg: 24, open: true }); for (const y of [0.62, 1.12]) w.ring('bone', R + 1.1, 0.03, 0, DECK + 0.16 + y, 0, { rx: PI / 2, seg: 24 }); for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI; w.box('bone', 0.05, 1.15, 0.05, Math.cos(a) * (R + 1.1), DECK + 0.16, Math.sin(a) * (R + 1.1)); }
    w.sky = 0.5; w.cyl('cream', 1.9, 1.9, 2.1, 0, DECK + 0.16, 0, { seg: 12 }); w.cyl('glass', 1.93, 1.93, 0.8, 0, DECK + 1.1, 0, { seg: 12, open: true }); w.sky = 1; for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * 2 * PI; w.tube('pale', [[Math.cos(a) * 3.2, DECK + 0.16, Math.sin(a) * 3.2], [Math.cos(a) * (R - 0.25), DRUM[0] + 0.05, Math.sin(a) * (R - 0.25)]], 0.11, 6); }
    // the drum: pale staves of plate, hoops, a chequered band faded by the sun, a rusty cone for a hat
    const [y0, y1] = DRUM; w.cyl('rust', R - 0.5, R, 0.35, 0, y0, 0, { seg: 32 }); w.cyl('pale', R, R, y1 - y0 - 0.35, 0, y0 + 0.35, 0, { seg: 32 }); for (const y of [y0 + 0.5, y0 + 2.3, y1 - 1.62, y1 - 0.2]) w.cyl('rust', R + 0.05, R + 0.05, 0.1, 0, y, 0, { seg: 32 });
    for (let i = 0; i < 32; i++) { const a = (i + 0.5) / 32 * 2 * PI; for (let j = 0; j < 2; j++) w.box((i + j) % 2 ? 'dark' : 'white', 2 * R * Math.tan(PI / 32), 0.62, 0.06, Math.cos(a) * R * 0.998, y1 - 1.5 + j * 0.62, Math.sin(a) * R * 0.998, { ry: PI / 2 - a }); if (i % 4 === 0) w.box('rust', 0.05, 1.7, 0.03, Math.cos(a) * (R + 0.005), y0 + 0.6, Math.sin(a) * (R + 0.005), { ry: PI / 2 - a }); }
    w.cyl('rusty', R + 0.45, 0.35, 2.5, 0, y1, 0, { seg: 32 }); w.cyl('rust', R + 0.47, R + 0.47, 0.12, 0, y1 - 0.06, 0, { seg: 32 }); w.cyl('steel', 0.35, 0.3, 0.35, 0, y1 + 2.5, 0, { seg: 12 }); w.cyl('steel', 0.05, 0.03, T.high - y1 - 2.95, 0, y1 + 2.8, 0, { seg: 6 }); w.ball('lampred', 0.14, 0, T.high - 0.14, 0, 1);
    // the ladder up its back, hooped above a man's height
    const back = (y) => spreadAt(y) + 0.45, foot = 0.3; for (const k of [-0.24, 0.24]) w.tube('steel', [[k, foot, back(foot)], [k, DECK + 0.1, back(DECK)]], 0.03, 4); for (let y = 0.6; y < DECK; y += 0.42) w.box('steel', 0.46, 0.03, 0.03, 0, y, back(y)); for (let y = 3; y < DECK; y += 1.8) w.ring('steel', 0.38, 0.018, 0, y, back(y) + 0.34, { rx: PI / 2, seg: 8 }); });
}

export async function near(rest) { const w = new Works(), all = Array.from({ length: P.garages }, (_, i) => i + 1), copies = [], put = (name, made, places, lists = 1) => copies.push({ name, w: made, places, lists });
  // the garages, their first floor and roof
  put('pit-bay', bay(), spread(all.map(bayX), P.z0), 4); await rest();
  for (const [letter, name] of Object.entries(LETTER)) { const g = new Works(); KINDS[name](g); put(name, g, spread(all.filter((n) => ROW[n - 1] === letter).map(bayX), P.z0), 2); await rest(); }
  const stairAt = [3, 12, 20, 28, 35], plainX = all.filter((n) => !stairAt.includes(n)).map(bayX).concat([55.5, 62.5, 69.5, 76.5]);
  put('pit-rear-rail', rearRail(), spread(plainX, P.z0), 2); put('pit-stairs', stairs(), spread(stairAt.map(bayX), P.z0)); await rest();
  put('pit-vent', vent(), all.filter((n) => n % 3 !== 1).map((n) => ({ x: bayX(n), y: 0, z: 33 + (n * 7) % 10, yaw: 0 }))); put('pit-cooler', cooler(), [2, 5, 9, 11, 16, 19, 24, 27, 31, 34].map((n) => ({ x: bayX(n) - BAY / 2, y: 0, z: 34 + (n * 5) % 9, yaw: n % 2 ? PI : 0 }))); put('pit-aerial', aerial(), [4, 15, 23, 30].map((n) => ({ x: bayX(n), y: 0, z: 36 + n % 5, yaw: n }))); await rest();
  for (let n = 1; n <= P.garages; n++) { number(w, n); if (n % 6 === 0) await rest(); }
  // the end a driver sees as he comes down the lane: a blind wall with the word on it
  w.box('slab', 0.3, 4.4, DEEP - 1.2, P.x0 - 0.12, 0, P.z0 + DEEP / 2); w.box('cream', 0.25, VALLEY - FIRST + 0.05, DEEP - 1.9, P.x0 + 0.1, FIRST, P.z0 + DEEP / 2 + 0.95); w.box('teal', 0.08, 3, 11, P.x0 - 0.3, 0.9, P.z0 + DEEP / 2); w.at(P.x0 - 0.35, 0, P.z0 + DEEP / 2, -PI / 2, () => w.brush('cream', 'PITS', 1.9, 0, 1.45, 0, { t: 0.36 })); await rest();
  await control(w, rest); await rest();
  // the wall: thirteen lengths between gates, one of them at the line, and the two short ends
  const mids = Array.from({ length: 13 }, (_, i) => -212.5 + i * 25), gates = Array.from({ length: 13 }, (_, i) => -200 + i * 25); put('pit-wall', wallLength(), spread(mids, 0), 3); put('pit-gate', gate(), spread(gates, 0), 2);
  const tail = wallLength(4, 0); put('pit-wall-end', tail, spread([103], 0)); w.box('slab', 1, 1.36, 0.6, L.WALL.x0 + 0.5, 0, L.WALL.z0 + 0.3); w.box('orange', 0.04, 1.1, 0.5, L.WALL.x0 - 0.02, 0.15, L.WALL.z0 + 0.3); await rest();
  put('team-stand', teamStand('ochre'), spread([-62, 13], 0)); put('team-stand-teal', teamStand('teal'), spread([-112], 0)); await rest();
  put('lane-box', boxMark(), spread(all.map(bayX), 0), 2); put('grid-slot', slot(), all.slice(0, L.GRID.slots).map((n) => ({ x: L.GRID.first - (n - 1) * L.GRID.step, y: 0, z: n % 2 ? -L.GRID.off : L.GRID.off, yaw: 0 }))); lanePaint(w); await rest();
  gridNumbers(w, 1, 13); await rest(); gridNumbers(w, 14, L.GRID.slots); await rest(); finish(w); await rest();
  await tower(w, rest); await rest(); put('timing-board', board(), [{ x: T.x, y: 0, z: T.z - BOARD.half, yaw: PI }, { x: T.x - BOARD.half, y: 0, z: T.z, yaw: -PI / 2 }]); await rest();
  return { w, copies, paved: [],
    lamps: [{ at: [66, 8, 24.6], power: 6, reach: 26, colour: [1, 0.9, 0.74] }, { at: [T.x - 7, 15, T.z - 7], power: 5, reach: 34, colour: [1, 0.6, 0.2] }, { at: [-24, 4, 25.5], power: 5, reach: 30, colour: [1, 0.92, 0.8] }],
    feet: [{ x: (P.x0 + P.x1) / 2, z: (P.z0 + P.z1) / 2, w: P.x1 - P.x0, d: DEEP }, { x: (L.WALL.x0 + L.WALL.x1) / 2, z: (L.WALL.z0 + L.WALL.z1) / 2, w: L.WALL.x1 - L.WALL.x0, d: 3 }, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: T.x + a * 4.6, z: T.z + b * 4.6, w: 1.5, d: 1.5 }))] }; }

// a kilometre away: the long building with its band of glass and its zigzag, race control, the wall, and the tower with rows of light on its board
export function far() { const w = new Works(), x1 = P.control.x0, long = x1 - P.x0, mid = (x1 + P.x0) / 2, deep = BACK - EAVE, zc = P.z0 + (BACK + EAVE) / 2;
  w.box('slab', long, FIRST, DEEP, mid, 0, P.z0 + DEEP / 2); w.box('glass', long, VALLEY - FIRST, DEEP - 2, mid, FIRST, P.z0 + DEEP / 2 + 1);
  // the open doors as dark holes, run together where neighbours are open
  for (let i = 0; i < 36; i += 6) { const x = bayX(i + 1.5), z = P.z0 - 0.1; w.face('dark', [[x + 5.5, 0, z], [x - 5.5, 0, z], [x - 5.5, 3.6, z], [x + 5.5, 3.6, z]]); }
  for (let i = 0; i < 18; i++) w.side('tin', [[-BAY, VALLEY - 0.1], [BAY, VALLEY - 0.1], [0, RIDGE]], deep, P.x0 + BAY * (2 * i + 1), 0, zc);
  w.box('cream', 28, 8.3, DEEP, 66, 0, P.z0 + DEEP / 2); w.box('glass', 27, 2.7, 0.3, 66, 5.45, P.z0 - 0.1); w.box('ochre', 29.3, 0.6, 23.6, 66, 8.3, P.z0 + 9);
  w.box('white', L.WALL.x1 - L.WALL.x0, 1.35, 0.3, (L.WALL.x0 + L.WALL.x1) / 2, 0, L.WALL.z0 + 0.15);
  w.at(T.x, 0, T.z, 0, () => { for (const a of [-1, 1]) for (const b of [-1, 1]) w.tube('pale', [[a * 4.6, 0, b * 4.6], [a * 3.1, DECK, b * 3.1]], 0.26, 3);
    w.cyl('pale', R, R, DRUM[1] - DRUM[0], 0, DRUM[0], 0, { seg: 8 }); w.cyl('rusty', R + 0.45, 0.1, 2.8, 0, DRUM[1], 0, { seg: 8 });
    for (const turn of [PI, -PI / 2]) w.at(0, 0, 0, turn, () => { const z = BOARD.half; w.box('dark', 2 * z, BOARD.y1 - BOARD.y0, 0.2, 0, BOARD.y0, z); for (let i = 0; i < 4; i++) { const y = 9.9 + i * 2.5; w.face('board', [[-4.7, y, z + 0.13], [4.7, y, z + 0.13], [4.7, y + 0.7, z + 0.13], [-4.7, y + 0.7, z + 0.13]]); } }); });
  return w; }
