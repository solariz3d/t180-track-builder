// app/home/world/areas/circuit_pits/pits.js: THE PIT SIDE OF THE START STRAIGHT. The pit building with its thirty-six garages under a folded tin roof, race control and the podium at
// its end by the line, the lane and its paint, the pit wall with its fence and team stands, the grid and the chequered line, and the timing tower: a desert water tower that carries
// the board. layout.js says where everything stands; hands.js puts it down. The floors are laid elsewhere: here every floor is y = 0 and paint lies on it at PAINT_Y.
// All that is solid is made in Blender (made.js, tools/blender/props_pits/) and stood here, a bay of the building and a length of the wall at a time; what is still made in code is glass, whose rooms light up by
// night, lamps, letters and figures, the paint on the ground, and the far version.
//
//   near(rest, t)   everything, for someone in the place. What stands many times is made once and given its places; what is made in Blender is stood in t
//   far()        the same masses and colours for someone a kilometre away
import { Works, strokes } from './hands.js';
import * as L from './layout.js';
import { put, mark as stain, prints, under, rnd } from '../../props/index.js';
import { tufts } from '../../props/tufts.js';
import { bays, wires, gear, pile } from './made.js';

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
// one bay's glass: the band of windows behind the gallery and up into the fold of the roof, the pane of the door in it, the strip of high windows at the back. z = 0 is the front
function bayGlass() { const w = new Works(); w.sky = 0.6; w.box('glass', BAY, HEAD - SILL, 0.05, 0, SILL, 1.95); w.side('roomglass', [[-3.3, VALLEY - 0.17], [3.3, VALLEY - 0.17], [0, RIDGE - 0.2]], 0.05, 0, 0, 1.95); w.box('glasspane', 0.54, 0.96, 0.03, 2.75, FIRST + 1.0, 1.85); w.sky = 1;
  w.box('roomglass', 5.0, 0.98, 0.03, -0.5, 5.94, DEEP - 0.025); return w; }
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
// what the doors and the bands round the walls are painted
const DOORS = { tin: 'enamel', cream: 'cream', sky: 'sky', rust: 'tin' }, BAND = { ochre: 'ochre', teal: 'teal', brick: 'tin' };
const shutter = (t, paint, z, back = false, foot = 0) => bays(t, 'shutter', { y: foot, z, turn: back ? PI : 0, size: [1, (4 - foot) / 4, 1], paint: DOORS[paint] });
function room(w, t, band) { bays(t, 'inside', { paint: BAND[band] }); w.sky = 0.4; for (const k of [-1, 1]) for (const z of [4.6, 10.4]) { w.box('dark', 0.2, 0.06, 2.5, k * 1.7, 4.12, z); w.box('ceiling', 0.14, 0.02, 2.4, k * 1.7, 4.1, z); } w.sky = 1; }
const KINDS = {
  // working: everything out, the chest by the door
  'garage-work': (w, t, r) => { room(w, t, 'ochre'); shutter(t, 'tin', DEEP - 0.3, true); gear(t, 'chest', { x: -2.95, z: 3.2, turn: PI / 2, paint: 'redgloss' }); gear(t, 'chest', { x: -2.95, z: 4.9, turn: PI / 2, paint: 'redgloss' }); gear(t, 'workbench', { x: 2.9, z: 6, turn: -PI / 2 }); gear(t, 'jack', { x: 0.4, z: 3.4, turn: 2.7 + r() });
    pile(t, -2.9, 7.2, 4, r); pile(t, -2.9, 8, 4, r); pile(t, -2.1, 7.6, 3, r); w.box('cream', 3.4, 2.3, 0.08, 0, 0, 11); w.box('teal', 3.44, 0.3, 0.1, 0, 1.7, 11); put(t, 'barrel', 2.85, 2.2, r() * 6, { paint: 'sky', y: 0 }); pile(t, -2.55, -0.65, 3, r); put(t, 'pallet', 2.3, -0.7, 0.1, { y: 0 }); t.at(0, 0.145, 0, 0, () => pile(t, 2.3, -0.7, 2, r)); gear(t, 'arm'); },
  // a car in its sheet, and both doors up: the light of the paddock stands behind it
  'garage-car': (w, t, r) => { room(w, t, 'teal'); gear(t, 'sheeted', { z: 5.6, turn: PI + 0.03, paint: r() < 0.5 ? 'cream' : 'sky' }); w.box('tin', 6, 0.35, 0.3, 0, 3.7, DEEP - 0.35); gear(t, 'chest', { x: 2.95, z: 9.5, turn: -PI / 2, paint: 'mustard' }); pile(t, -2.9, 3, 5, r); pile(t, -2.9, 3.8, 5, r); pile(t, -2.9, 4.6, 4, r); gear(t, 'workbench', { x: -2.9, z: 11, turn: PI / 2 });
    put(t, 'barrel', 2.85, 12.2, r() * 6, { paint: 'mustard', y: 0 }); put(t, 'crate', 2.8, 3.4, PI / 2, { y: 0 }); put(t, 'crate', 2.82, 3.5, PI / 2 + 0.1, { y: 0.72 }); put(t, 'case', 2.65, 5.0, PI / 2 - 0.08, { y: 0 }); gear(t, 'arm'); },
  // half down against the sun
  'garage-half': (w, t, r) => { shutter(t, 'cream', 0.3, false, 1.9); room(w, t, 'brick'); shutter(t, 'tin', DEEP - 0.3, true); pile(t, -1.9, 1.7, 3, r); pile(t, -1.1, 1.8, 2, r); gear(t, 'chest', { x: 2.2, z: 2.2, turn: PI + 0.3, paint: 'sky' }); put(t, 'case', 0.4, 3, 0.2, { y: 0 }); w.box('dark', 6.7, 4.2, 0.1, 0, 0, 9); gear(t, 'jack', { x: 1.7, z: -0.7, turn: 1.4 + r() }); },
  'garage-shut': (w, t) => { shutter(t, 'cream', 0.3); shutter(t, 'tin', DEEP - 0.3, true); },
  'garage-shut-old': (w, t) => { shutter(t, 'sky', 0.3); shutter(t, 'rust', DEEP - 0.3, true); },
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
async function control(w, rest, t) { const C = P.control, mid = (C.x0 + C.x1) / 2, H = (C.x1 - C.x0) / 2, Z = P.z0;
  const here = (fn) => w.at(mid, 0, Z, 0, fn); t.at(mid, 0, Z, 0, () => { gear(t, 'control'); gear(t, 'podium'); });
  here(() => { w.sky = 0.5; w.box('glass', 11.4, 3.1, 0.04, 0, 0.1, 0.96); w.sky = 1;
    for (const k of [-1, 1]) { const a = k * 6.6, b = k * H, z = (y) => 0.7 - (y - 5.35) * 0.39 - 0.03; w.plate('glass', [[a + k * 0.15, 8.15, z(8.15)], [b - k * 0.15, 8.15, z(8.15)], [b - k * 0.15, 5.45, z(5.45)], [a + k * 0.15, 5.45, z(5.45)]], 0.04); }
    // glass round the end that looks down to the first corner, and at the back
    w.box('glass', 0.05, 2.06, 12.2, H + 0.04, 5.68, 9); w.box('roomglass', 21.8, 1.32, 0.04, 0, 5.89, DEEP + 0.03);
    w.at(0, 0, -2.81, PI, () => w.brush('white', 'RACE CONTROL', 0.44, 0, 8.37, 0.006, { t: 0.08 })); w.box('ceiling', 3, 0.05, 0.2, 2.6, 8.24, -1.4); w.box('ceiling', 3, 0.05, 0.2, -2.6, 8.24, -1.4);
    // the podium's edge is chequered; its three steps have their numbers
    for (let i = 0; i < 30; i++) for (let j = 0; j < 2; j++) { const x = -6 + i * 0.4, y = 4.36 + j * 0.18; w.face((i + j) % 2 ? 'black' : 'white', [[x + 0.4, y, -2.27], [x, y, -2.27], [x, y + 0.18, -2.27], [x + 0.4, y + 0.18, -2.27]]); }
    for (const [x, h, n] of [[0, 0.78, '1'], [1.9, 0.52, '2'], [-1.9, 0.34, '3']]) w.at(x, 0, -0.51, PI, () => w.brush('black', n, h * 0.62, 0, FIRST + h * 0.17, 0));
    // on its roof: a lattice mast, two dishes turned to the sky, the machine that keeps the room cool
    for (const [a, b] of [[-0.35, -0.3], [0.35, -0.3], [0, 0.35]]) w.tube('steel', [[9 + a, 8.5, 12 + b], [9 + a * 0.4, 15, 12 + b * 0.4]], 0.035, 4); for (let i = 0; i < 9; i++) { const y = 8.7 + i * 0.7, k = 1 - 0.6 * i / 9, s = i % 2 ? 1 : -1; w.tube('steel', [[9 - s * 0.35 * k, y, 12 - 0.3 * k], [9 + s * 0.35 * k, y + 0.6, 12 - 0.3 * k]], 0.018, 3); w.tube('steel', [[9 + 0.35 * k, y, 12 - 0.3 * k], [9, y + 0.6, 12 + 0.35 * k]], 0.018, 3); } w.cyl('steel', 0.03, 0.015, 2.6, 9, 15, 12, { seg: 5 }); w.ball('lampred', 0.13, 9, 15.1, 12.2, 1);
    for (const [x, z, r] of [[-7, 13, 0.4], [-4.4, 14, -0.3]]) { w.cyl('steel', 0.08, 0.08, 0.7, x, 8.5, z, { seg: 6 }); w.at(x, 9.3, z, { ry: r, rx: -0.9 }, () => { w.cyl('white', 0.25, 0.85, 0.28, 0, 0, 0, { seg: 16 }); w.tube('steel', [[0, 0.2, 0], [0, 0.95, 0]], 0.025, 4); }); }
    w.box('bone', 3.4, 0.45, 2, 2, 8.5, 9); for (const k of [-0.9, 0.9]) w.cyl('dark', 0.6, 0.6, 0.05, 2 + k, 8.95, 9, { seg: 14 }); });
}

// ---- the pit wall ----
// from one gate to the next: wall and coping, platform, the low barrier on the lane's side, the fence that leans out over the track's verge, in lengths of about 5.75 m
const STEP = 5.75, BLOCKS = ['red', 'cream', 'red', 'cream'];
function wall(t, x0, x1) { const n = Math.max(1, Math.round((x1 - x0) / STEP)), step = (x1 - x0) / n; for (let i = 0; i < n; i++) { const o = { x: x0 + (i + 0.5) * step, size: [step / STEP, 1, 1] }; bays(t, 'pitwall', { ...o, paint: BLOCKS[i % 4] }); wires(t, 'pitfence', o); } }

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
// what is written on one face of the board, read from +z of its own frame: a heading in white paint, eight rows of lamps
function board() { const w = new Works(), B = BOARD; w.brush('white', 'LAP TIMES', 0.8, 0, B.y1 - 1.05, 0.17, { t: 0.14 });
  TIMES.forEach(([car, time], i) => { const y = B.y1 - 2.52 - i * 1.29; for (const [text, x] of [[String(i + 1), -4.55], [String(car), -2.75], [time, 1.95]]) ink(w, 'board', text, 0.86, x, y, 0.18, 0.15); }); return w; }
function tower(w, t) { t.at(T.x, 0, T.z, 0, () => { for (let k = 0; k < 4; k++) gear(t, 'towerleg', { turn: k * PI / 2 }); gear(t, 'towertop'); for (const [x, z, turn] of [[0, -BOARD.half, PI], [-BOARD.half, 0, -PI / 2]]) gear(t, 'board', { x, y: BOARD.y0, z, turn }); });
  w.at(T.x, 0, T.z, 0, () => { w.sky = 0.5; w.cyl('glass', 1.93, 1.93, 0.8, 0, DECK + 1.1, 0, { seg: 24, open: true }); w.sky = 1; w.ball('lampred', 0.14, 0, T.high - 0.14, 0, 1); }); }

// ---- what sixty years of racing leave on the lane: rubber into every box and out again, oil where the cars stood, grass where nobody sweeps ----
function worn(t, all) { const r = rnd(983), z = P.z0;
  for (const n of all) { const x = bayX(n), open = 'wch'.includes(ROW[n - 1]); under(t, x - BAY / 2, z + 0.35, 0, 1.0, 0.7); if (!open) { under(t, x, z + 0.3, 0, 6, 0.2, 0.8); if (r() < 0.6) continue; }
    prints(t, [[x - 13 - 3 * r(), 17.4], [x - 7.5, 18.2], [x - 3 + r(), 20.4], [x + 0.6 * r(), 21.3]], 0.75 + 0.25 * r()); if (r() < 0.75) prints(t, [[x + 0.5 * r(), 21.3], [x + 4, 20.3], [x + 8.5 + r(), 18.1], [x + 15 + 4 * r(), 17.3]], 0.6 + 0.4 * r());
    for (let k = 0; k < (open ? 3 : 1); k++) stain(t, r() < 0.6 ? 'oil' : 'drips', x + (r() - 0.5) * 3, 20.4 + r() * 5, 0.8 + 1.6 * r() ** 2, r() * 6.28, 0.5 + 0.45 * r()); }
  under(t, -60, 11, 0, 330, 3, 0.9); const spots = [];
  for (let i = 0; i < 70; i++) { const x = P.x0 + r() * (P.control.x0 - P.x0); if (!'so'.includes(ROW[Math.min(35, Math.floor((P.control.x0 - x) / BAY))])) continue; spots.push([x, z - 0.05 - 0.12 * r()]); }
  for (let i = 0; i < 90; i++) spots.push([L.WALL.x0 + r() * 330, r() < 0.5 ? L.WALL.z0 - 0.06 - 0.1 * r() : L.WALL.z1 + 0.02 + 0.08 * r()]); for (let i = 0; i < 44; i++) { const a = Math.floor(r() * 4), [cx, cz] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][a], q = r() * 6.28; spots.push([T.x + cx * 4.6 + 1.0 * Math.cos(q), T.z + cz * 4.6 + 1.0 * Math.sin(q)]); }
  for (let i = 0; i < 80; i++) spots.push([P.x0 + r() * 280, P.z1 + 0.05 + 0.2 * r()]); tufts(t, () => 0, spots, r); }

export async function near(rest, t) { const w = new Works(), all = Array.from({ length: P.garages }, (_, i) => i + 1), copies = [], add = (name, made, places, lists = 1) => copies.push({ name, w: made, places, lists });
  // the garages, their first floor and roof
  add('pit-bay', bayGlass(), spread(all.map(bayX), P.z0), 4); await rest(); const r = rnd(36);
  for (const n of all) { t.at(bayX(n), 0, P.z0, 0, () => { for (const node of ['front', 'back', 'roof']) bays(t, node); }); if (n % 6 === 0) await rest(); }
  for (const [letter, name] of Object.entries(LETTER)) { const some = all.filter((n) => ROW[n - 1] === letter).map(bayX), g = new Works(); some.forEach((x, i) => t.at(x, 0, P.z0, 0, () => KINDS[name](i ? new Works() : g, t, r))); if (g.of.size) add(name, g, spread(some, P.z0), 2); await rest(); }
  const stairAt = [3, 12, 20, 28, 35], plainX = all.filter((n) => !stairAt.includes(n)).map(bayX).concat([55.5, 62.5, 69.5, 76.5]);
  add('pit-rear-rail', rearRail(), spread(plainX, P.z0), 2); add('pit-stairs', stairs(), spread(stairAt.map(bayX), P.z0)); await rest();
  add('pit-vent', vent(), all.filter((n) => n % 3 !== 1).map((n) => ({ x: bayX(n), y: 0, z: 33 + (n * 7) % 10, yaw: 0 }))); add('pit-cooler', cooler(), [2, 5, 9, 11, 16, 19, 24, 27, 31, 34].map((n) => ({ x: bayX(n) - BAY / 2, y: 0, z: 34 + (n * 5) % 9, yaw: n % 2 ? PI : 0 }))); add('pit-aerial', aerial(), [4, 15, 23, 30].map((n) => ({ x: bayX(n), y: 0, z: 36 + n % 5, yaw: n }))); await rest();
  for (let n = 1; n <= P.garages; n++) { number(w, n); if (n % 6 === 0) await rest(); }
  // the end a driver sees as he comes down the lane: a blind wall with the word on it
  bays(t, 'endwall', { x: P.x0 - 0.27, z: P.z0 }); w.at(P.x0 - 0.29, 0, P.z0 + DEEP / 2, -PI / 2, () => w.brush('cream', 'PITS', 1.9, 0, 1.45, 0, { t: 0.36 })); await rest();
  await control(w, rest, t); await rest();
  // the wall: thirteen lengths between gates, one of them at the line, and the two short ends
  for (let i = 0; i < 13; i++) { const x = -212.5 + i * 25; wall(t, x - 11.5, x + 11.5); wires(t, 'pitgate', { x: x + 12.5 }); } wall(t, 101, 105); w.box('slab', 1, 1.36, 0.6, L.WALL.x0 + 0.5, 0, L.WALL.z0 + 0.3); w.box('orange', 0.04, 1.1, 0.5, L.WALL.x0 - 0.02, 0.15, L.WALL.z0 + 0.3); await rest();
  for (const [x, paint] of [[-62, 'ochre'], [13, 'ochre'], [-112, 'teal']]) gear(t, 'teamstand', { x, paint }); worn(t, all); await rest();
  add('lane-box', boxMark(), spread(all.map(bayX), 0), 2); add('grid-slot', slot(), all.slice(0, L.GRID.slots).map((n) => ({ x: L.GRID.first - (n - 1) * L.GRID.step, y: 0, z: n % 2 ? -L.GRID.off : L.GRID.off, yaw: 0 }))); lanePaint(w); await rest();
  gridNumbers(w, 1, 13); await rest(); gridNumbers(w, 14, L.GRID.slots); await rest(); finish(w); await rest();
  tower(w, t); await rest(); add('timing-board', board(), [{ x: T.x, y: 0, z: T.z - BOARD.half, yaw: PI }, { x: T.x - BOARD.half, y: 0, z: T.z, yaw: -PI / 2 }]); await rest();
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
