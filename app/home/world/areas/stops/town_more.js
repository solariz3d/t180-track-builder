// app/home/world/areas/stops/town_more.js: what stands round LAST GAS (index.js says how). THE AIR MAIL BEACON on the gravel to the left: a yellow arrow of concrete, 18.6 m, the
// generator's shed on its tail, a steel tower on its pad with a lamp that turns, and a mail biplane tied down before it. Round the house: a pickup with its bonnet up, oil in bottles
// between the pumps, two cabins behind an AUTO CAMP board with washing between them, and a rhyme on boards at either end of the court.
// WHAT MOVES is in live() and is there only near by: the lamp and its beam, the tower's two course lights (they flash a G), the wind sock, the washing, and the wheel of the wind
// pump. That wheel is town.js's: its eighteen blades are taken out of the near version's still shapes here; from far the wheel stands still.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { Works, strokes } from './parts.js';

const PI = Math.PI;
// a point of a turned frame in the stop's own metres, turned as Works.at turns it
const turned = (X, Z, ry) => { const c = Math.cos(ry), s = Math.sin(ry); return (x, y, z) => [X + x * c + z * s, y, Z - x * s + z * c]; };
// the beacon's +x is where its arrow points; the plane's and the pickup's +z is the nose. The wind comes from where the pump's wheel looks, and the sock and the washing obey it
const BEACON = { x: -37, z: -7, ry: -2.498 }, TOWER = 14.2, fromBeacon = turned(BEACON.x, BEACON.z, BEACON.ry), LAMP = fromBeacon(0, TOWER + 1.13, 0);
const PLANE = { x: -42, z: 9, ry: 0.6935 }, TRUCK = { x: -14.8, z: -2.4, ry: 0.12 }, SOCK = [-51, 6.5, 7.5], POST = [-35.5, 5.5], LINE = { x0: 35.8, x1: 40.8, y: 1.98, z: -17.6, at: (x) => 1.98 - 0.09 * (1 - ((x - 38.3) / 2.5) ** 2) };
const PUMP = { hub: turned(-19, -14, 0.3)(0, 12.8, 0.75), axle: [Math.sin(0.3), 0, Math.cos(0.3)], blades: 18 };   // town.js: the wind pump's frame and its wheel

// figures the sign maker has not got, on the letters' grid of 4 by 6
const FIGURE = { 1: [[[0.8, 4.6], [2.2, 6], [2.2, 0]], [[0.7, 0], [3.7, 0]]], 2: [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 3.8], [0, 0], [4, 0]]], 9: [[[4, 4], [3, 3], [1, 3], [0, 4], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0], [0, 1]]] };
const figures = (text, h) => { const k = h / 6, wide = (text.length * 5.9 - 1.9) * k; return [...text].flatMap((c, i) => FIGURE[c].map((line) => line.map(([a, b]) => [(i * 5.9 + a) * k - wide / 2, b * k]))); };
// words put on with a brush: every stroke one flat bar, square at its ends. On the face at z of the frame it is called in; the word's middle at x, its foot at y
function brush(w, s, text, h, x, y, z, t = h * 0.16) { for (const l of /^\d+$/.test(text) ? figures(text, h) : strokes(text, h).lines) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = l[i], [c, e] = l[i + 1];
  w.box(s, Math.hypot(c - a, e - b) + t * 0.8, t, 0.012, x + (a + c) / 2, y + (b + e) / 2 - t / 2, z, { rz: Math.atan2(e - b, c - a) }); } }
// a skin over rounded sections [z, y of the middle, wide, high], given from the tail forward
function loft(w, s, rings, n = 12) { const pos = [], idx = []; for (const [z, y, wide, high] of rings) for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 2 * PI, c = Math.cos(a), q = Math.sin(a); pos.push(Math.sign(c) * Math.abs(c) ** 0.6 * wide / 2, y + Math.sign(q) * Math.abs(q) ** 0.6 * high / 2, z); }
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; idx.push(a, b, b + n, a, b + n, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); w.put(s, g); }

// the wind pump's blades come out of the still shapes, to turn in live()
function takeWheel(w) { const blades = [], [hx, hy, hz] = PUMP.hub; for (const s of ['white', 'red']) w.of.set(s, (w.of.get(s) || []).filter((g) => { g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()), mine = Math.hypot(c.x - hx, c.y - hy, c.z - hz) < 1.5; if (mine) blades.push([TONE[s], g]); return !mine; }));
  if (blades.length !== PUMP.blades) throw new Error(`town: the wind pump's wheel has ${blades.length} blades here, and town.js put up ${PUMP.blades}`); return blades; }

function beacon(w) { w.at(BEACON.x, 0, BEACON.z, BEACON.ry, () => {
  // the arrow: a tail, the tower's pad, the head. The slabs have parted and the paint has gone in places
  w.plan('mustard', [[-9, -1.5], [-2.4, -1.5], [-2.4, -2.4], [2.4, -2.4], [2.4, -1.5], [4.7, -1.5], [4.7, -3.4], [9.6, 0], [4.7, 3.4], [4.7, 1.5], [2.4, 1.5], [2.4, 2.4], [-2.4, 2.4], [-2.4, 1.5], [-9, 1.5]], 0.07, 0.05);
  for (const [x, l] of [[-5.7, 3], [-2.4, 4.8], [2.4, 4.8], [4.7, 6.6]]) w.box('grey', 0.06, 0.012, l - 0.1, x, 0.122, 0);
  for (const [x, z, a, b, r] of [[-7.6, 0.7, 1.1, 0.5, 0.4], [-3.9, -0.8, 0.7, 0.9, 1.1], [1.2, 1.6, 1.3, 0.6, 0.2], [3.6, -0.5, 0.9, 1.2, 0.7], [6.3, 1.2, 1.4, 0.7, -0.5], [7.6, -0.6, 0.8, 0.6, 0.9], [5.6, -2.0, 1.0, 0.5, 0.6]]) w.box('concrete', a, 0.012, b, x, 0.121, z, { ry: r });
  // the tower, 51 ft to the lamp's crown, in bands of black and yellow
  const H = TOWER, half = (y) => 1.9 - 1.32 * y / H, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], N = 6, level = (i) => 0.12 + i * (H - 0.12) / N, p = (a, b, y) => [a * half(y), y, b * half(y)];
  for (let i = 0; i < N; i++) { const y0 = level(i), y1 = level(i + 1), s = i % 2 ? 'mustard' : 'black';
    for (let k = 0; k < 4; k++) { const [a, b] = C[k], [d, e] = C[(k + 1) % 4]; w.tube(s, [p(a, b, y0), p(a, b, y1)], 0.07, 6); w.tube(s, [p(a, b, y1), p(d, e, y1)], 0.04, 5); w.tube(s, [p(a, b, y0), p(d, e, y1)], 0.028, 4); w.tube(s, [p(d, e, y0), p(a, b, y1)], 0.028, 4); } }
  for (const [a, b] of C) w.box('concrete', 0.6, 0.2, 0.6, a * half(0.12), 0.1, b * half(0.12));
  // its platform and rail, the ladder up one face
  w.box('black', 2.3, 0.07, 2.3, 0, H, 0); for (const [a, b] of C) w.cyl('black', 0.025, 0.025, 1.0, a * 1.1, H + 0.07, b * 1.1, { seg: 6 });
  for (const y of [0.55, 1.05]) for (let k = 0; k < 4; k++) { const [a, b] = C[k], [d, e] = C[(k + 1) % 4]; w.tube('black', [[a * 1.1, H + y, b * 1.1], [d * 1.1, H + y, e * 1.1]], 0.022, 5); }
  for (const k of [-1, 1]) w.tube('black', [[k * 0.2, 0.2, half(0.2) + 0.1], [k * 0.2, H + 0.05, half(H) + 0.1]], 0.022, 5); for (let y = 0.5; y < H; y += 0.42) w.box('black', 0.4, 0.03, 0.03, 0, y, half(y) + 0.1);
  // the lamp's foot. Near by, this bulb is inside the lamp that turns; from afar it is the lamp. A course light at either end of the airway
  w.cyl('grey', 0.16, 0.11, 0.72, 0, H + 0.07, 0, { seg: 10 }); w.ball('bulb', 0.2, 0, H + 1.13, 0, 1); for (const k of [-1, 1]) { w.cyl('black', 0.05, 0.05, 0.16, k * 1.1, H + 1.05, 0, { seg: 8 }); w.ball('green', 0.1, k * 1.1, H + 1.3, 0, 1); }
  // the generator's shed on the tail, the beacon's number on its roof for whoever flies over; its tank beside it
  w.at(-6.1, 0.12, 0, 0, () => { const L = 3.8, D = 2.6, wall = 2.15, rise = 0.95, tilt = Math.atan2(rise + 0.2, D / 2 + 0.3);
    w.side('cream', [[-D / 2, 0], [D / 2, 0], [D / 2, wall], [0, wall + rise], [-D / 2, wall]], L, 0, 0, 0, { ry: PI / 2 }); w.box('black', L + 0.05, 0.4, D + 0.05, 0, 0, 0);
    for (const k of [-1, 1]) { w.plate('mustard', [[-L / 2 - 0.25, wall + rise + 0.07, 0], [-L / 2 - 0.25, wall - 0.13, k * (D / 2 + 0.3)], [L / 2 + 0.25, wall - 0.13, k * (D / 2 + 0.3)], [L / 2 + 0.25, wall + rise + 0.07, 0]], 0.06);
      w.at(0, wall + rise / 2 - 0.03, k * (D / 4 + 0.15), k > 0 ? 0 : PI, () => w.at(0, 0, 0, { rx: -(PI / 2 - tilt) }, () => brush(w, 'black', '19', 1.05, 0, -0.52, 0.02, 0.17))); }
    w.box('green', 0.06, 1.85, 0.8, -L / 2 - 0.02, 0, 0); w.box('black', 0.05, 0.35, 0.5, -L / 2 - 0.02, 2.3, 0); w.box('white', 0.82, 0.72, 0.03, 0.5, 1.09, -D / 2 - 0.005); w.box('glass', 0.7, 0.6, 0.05, 0.5, 1.15, -D / 2 - 0.02);
    w.tube('black', [[L / 2, 2.72, 0], [L / 2 + 0.4, 2.8, 0]], 0.02, 5); w.ball('globe', 0.12, L / 2 + 0.42, 2.68, 0, 1);
    w.cyl('grey', 0.42, 0.42, 1.7, 0.2, 0.92, D / 2 + 1.0, { axis: 'x', seg: 14 }); for (const k of [-0.55, 0.55]) w.box('timber', 0.14, 0.57, 0.9, 0.2 + k, -0.07, D / 2 + 1.0); }); }); }

// a mail biplane of the twenties, standing on its wheels and its tail skid, roped to three stakes
function biplane(w) { const tip = -0.2, c = Math.cos(tip), s = Math.sin(tip), up = (x, y, z) => [x, y * c - z * s, y * s + z * c];
  w.at(PLANE.x, 0.05, PLANE.z, PLANE.ry, () => {
    w.at(0, 0, 0, { rx: tip }, () => {
      loft(w, 'teal', [[-5.5, 1.55, 0.07, 0.34], [-3.5, 1.5, 0.55, 0.62], [-1.6, 1.47, 0.8, 0.9], [0.2, 1.45, 0.86, 1.0], [0.9, 1.45, 0.845, 0.985]]); loft(w, 'chrome', [[0.9, 1.45, 0.85, 0.99], [1.5, 1.45, 0.78, 0.92], [1.9, 1.45, 0.64, 0.8]]);
      // radiator, exhausts, the airscrew
      w.box('black', 0.56, 0.72, 0.04, 0, 1.09, 1.9); for (const k of [-1, 1]) { w.box('chrome', 0.04, 0.78, 0.07, k * 0.3, 1.06, 1.9); w.tube('tin', [[k * 0.43, 1.74, 1.55], [k * 0.46, 1.7, 0.1]], 0.04, 6); } for (const y of [1.05, 1.82]) w.box('chrome', 0.64, 0.04, 0.07, 0, y, 1.9);
      w.cyl('chrome', 0.09, 0.06, 0.26, 0, 1.45, 2.04, { axis: 'z', seg: 10 }); w.box('timber', 0.2, 2.5, 0.045, 0, 0.2, 2.06, { rz: 0.6 });
      // two wings, their ribs showing through the cloth; struts and wires between
      const wing = (y, z, span, chord) => { w.box('mustard', span - chord, 0.1, chord, 0, y, z); for (const k of [-1, 1]) w.cyl('mustard', chord / 2, chord / 2, 0.1, k * (span - chord) / 2, y, z, { seg: 16 }); for (let q = -(span - chord) / 2 + 0.1; q < (span - chord) / 2; q += 0.36) w.box('ochre', 0.03, 0.012, chord * 0.94, q, y + 0.094, z); };
      wing(2.72, 0.55, 9.4, 1.55); wing(1.1, 0.1, 8.6, 1.5);
      for (const k of [-1, 1]) { for (const q of [1.55, 3.3]) for (const f of [-0.45, 0.45]) w.tube('timber', [[k * q, 1.2, 0.1 + f], [k * q, 2.72, 0.55 + f]], 0.035, 6); for (const f of [-0.4, 0.45]) w.tube('timber', [[k * 0.36, 1.9, 0.3 + f], [k * 0.42, 2.72, 0.55 + f]], 0.03, 6);
        for (const [a, b] of [[1.55, 3.3], [3.3, 1.55], [0.4, 1.55]]) w.tube('grey', [[k * a, 1.2, 0.55], [k * b, 2.72, 1.0]], 0.012, 4); w.tube('grey', [[k * 0.42, 2.72, 1.0], [k * 1.55, 1.2, 0.55]], 0.012, 4);
        // the wheels on their vees
        for (const f of [0.5, -0.4]) w.tube('black', [[k * 0.38, 1.0, f], [k * 0.86, 0.385, 0]], 0.035, 6); w.ring('black', 0.3, 0.085, k * 0.98, 0.385, 0, { ry: PI / 2, seg: 20 }); w.cyl('cream', 0.27, 0.27, 0.08, k * 0.98, 0.385, 0, { axis: 'x', seg: 18 }); }
      w.tube('black', [[-1.0, 0.385, 0], [1.0, 0.385, 0]], 0.03, 6);
      // tail, skid, the mail's hatch, the pilot's hole and his screen, the words on her sides
      w.plan('mustard', [[-1.45, -5.6], [-1.45, -5.0], [-0.35, -4.35], [0.35, -4.35], [1.45, -5.0], [1.45, -5.6]], 0.05, 1.54); w.side('mustard', [[4.5, 1.7], [5.25, 2.6], [5.7, 2.56], [5.9, 2.0], [5.82, 1.38], [5.45, 1.42]], 0.05, 0, 0, 0, { ry: PI / 2 }); w.tube('timber', [[0, 1.4, -5.2], [0, 1.13, -5.55]], 0.03, 5);
      w.box('cream', 0.56, 0.03, 0.74, 0, 1.935, -0.25); w.ring('brown', 0.3, 0.05, 0, 1.93, -1.3, { rx: PI / 2, seg: 18 }); w.cyl('black', 0.27, 0.27, 0.03, 0, 1.915, -1.3, { seg: 18 }); w.box('glasspane', 0.52, 0.26, 0.02, 0, 1.94, -0.93, { rx: -0.45 });
      for (const k of [-1, 1]) w.at(k * 0.36, 1.33, -2.5, k * (PI / 2 + 0.066), () => brush(w, 'cream', 'AIR MAIL', 0.3, 0, 0, 0.012, 0.05)); });
    // on the ground about her: chocks, stakes and ropes, steps to the pilot's hole, two drums and a funnel, the mail in its sacks
    for (const k of [-1, 1]) { for (const f of [-0.42, 0.42]) w.box('timber', 0.34, 0.13, 0.16, k * 0.98, 0, f); w.cyl('timber', 0.035, 0.035, 0.4, k * 4.2, -0.1, -1.0, { seg: 6 }); w.tube('straw', [up(k * 3.3, 1.1, 0.1), [k * 4.2, 0.25, -1.0]], 0.014, 5); }
    w.cyl('timber', 0.035, 0.035, 0.4, 0.5, -0.1, -6.4, { seg: 6 }); w.tube('straw', [up(0, 1.42, -5.3), [0.5, 0.25, -6.4]], 0.014, 5);
    w.at(-0.85, 0, -1.25, PI / 2, () => { for (const k of [-1, 1]) { w.tube('timber', [[k * 0.25, 0, 0.45], [k * 0.22, 1.15, 0.05]], 0.025, 5); w.tube('timber', [[k * 0.25, 0, -0.35], [k * 0.22, 1.15, 0.02]], 0.02, 5); } for (let i = 1; i < 5; i++) w.box('timber', 0.46, 0.03, 0.12, 0, i * 0.23, 0.45 - i * 0.08); });
    for (const [x, z] of [[2.3, 2.5], [2.95, 2.75]]) { w.cyl('redgloss', 0.29, 0.29, 0.88, x, 0, z, { seg: 16 }); for (const y of [0.28, 0.6]) w.cyl('black', 0.3, 0.3, 0.03, x, y, z, { seg: 16 }); } w.cyl('tin', 0.03, 0.16, 0.2, 2.95, 0.9, 2.75, { seg: 12 }); w.tube('chrome', [[2.3, 0.88, 2.5], [2.3, 1.5, 2.5], [2.5, 1.5, 2.5]], 0.02, 6);
    for (const [x, z, a] of [[1.25, -0.2, 0.3], [1.55, 0.4, 1.2], [1.2, 0.95, 2.2]]) w.at(x, 0.2, z, a, () => { w.cyl('straw', 0.2, 0.15, 0.62, 0, 0, 0, { axis: 'x', seg: 9 }); w.cyl('straw', 0.06, 0.1, 0.12, -0.36, 0, 0, { axis: 'x', seg: 7 }); }); }); }

// a pickup of 1930: the near half of its bonnet propped up, the engine bare, the tools out on the gravel
function pickup(w) { w.at(TRUCK.x, 0.05, TRUCK.z, TRUCK.ry, () => { const paint = 'sky';
  for (const k of [-1, 1]) { w.box('black', 0.07, 0.12, 3.7, k * 0.36, 0.4, -0.15); w.box('black', 0.3, 0.03, 1.55, k * 0.75, 0.4, 0);
    for (const a of [1.3, -1.3]) { w.ring('black', 0.28, 0.085, k * 0.71, 0.365, a, { ry: PI / 2, seg: 18 }); w.cyl('cream', 0.21, 0.21, 0.07, k * 0.71, 0.365, a, { axis: 'x', seg: 14 }); w.cyl('chrome', 0.06, 0.06, 0.12, k * 0.71, 0.365, a, { axis: 'x', seg: 8 });
      // a mudguard over each wheel
      const arc = (t) => [0.365 + 0.47 * Math.sin(t), a + 0.47 * Math.cos(t)], n = 6, t0 = a > 0 ? -0.35 : 0.2, t1 = a > 0 ? 2.75 : 2.6;
      for (let i = 0; i < n; i++) { const [y0, z0] = arc(t0 + (t1 - t0) * i / n), [y1, z1] = arc(t0 + (t1 - t0) * (i + 1) / n); w.plate('black', [[k * 0.56, y0, z0], [k * 0.9, y0, z0], [k * 0.9, y1, z1], [k * 0.56, y1, z1]], 0.02); } } }
  // radiator and bonnet: the far half shut, the near half up like a wing on its prop
  w.box('chrome', 0.6, 0.74, 0.1, 0, 0.52, 1.74); w.box('black', 0.48, 0.56, 0.03, 0, 0.6, 1.79); w.cyl('chrome', 0.035, 0.035, 0.07, 0, 1.26, 1.74, { seg: 8 });
  w.plate(paint, [[0, 1.27, 0.62], [0.33, 1.2, 0.62], [0.31, 1.2, 1.7], [0, 1.27, 1.7]], 0.02); w.plate(paint, [[0.33, 1.2, 0.62], [0.36, 0.62, 0.62], [0.33, 0.62, 1.7], [0.31, 1.2, 1.7]], 0.02);
  w.plate(paint, [[0, 1.27, 0.62], [-0.22, 1.56, 0.62], [-0.22, 1.56, 1.7], [0, 1.27, 1.7]], 0.02); w.plate(paint, [[-0.22, 1.56, 0.62], [-0.55, 2.03, 0.62], [-0.55, 2.03, 1.7], [-0.22, 1.56, 1.7]], 0.02); w.tube('chrome', [[-0.34, 0.75, 1.2], [-0.5, 1.96, 1.2]], 0.012, 5);
  // the engine: block, head, four plugs, the pipe, the hose to the radiator; a lamp on a flex hung from the bonnet
  w.box('grey', 0.26, 0.4, 0.82, -0.04, 0.62, 1.12); w.box('tin', 0.22, 0.1, 0.8, -0.04, 1.02, 1.12); for (let i = 0; i < 4; i++) w.cyl('white', 0.018, 0.018, 0.09, -0.04, 1.12, 0.84 + i * 0.19, { seg: 6 });
  w.tube('tin', [[-0.2, 0.86, 0.8], [-0.2, 0.86, 1.45], [-0.22, 0.6, 1.5]], 0.03, 6); w.cyl('black', 0.07, 0.07, 0.16, -0.24, 0.96, 0.95, { seg: 10 }); w.tube('black', [[-0.02, 1.14, 1.5], [0, 1.2, 1.7]], 0.03, 6);
  w.tube('black', [[-0.5, 1.96, 1.0], [-0.48, 1.64, 1.0]], 0.008, 4); w.ball('bulb', 0.05, -0.48, 1.6, 1.0, 1);
  // lamps on their bar, the bumper
  w.tube('chrome', [[-0.56, 0.98, 1.72], [0.56, 0.98, 1.72]], 0.018, 6); for (const k of [-1, 1]) { w.cyl('black', 0.1, 0.12, 0.16, k * 0.47, 1.0, 1.74, { axis: 'z', seg: 14 }); w.cyl('enamel', 0.105, 0.105, 0.015, k * 0.47, 1.0, 1.83, { axis: 'z', seg: 14 }); w.box('black', 0.04, 0.3, 0.04, k * 0.36, 0.44, 2.0); } w.box('chrome', 1.5, 0.07, 0.035, 0, 0.56, 2.03);
  // the cab: no glass in its doors, so the seat and the wheel show
  w.box(paint, 0.94, 0.72, 0.3, 0, 0.55, 0.6); w.box(paint, 1.36, 0.8, 1.08, 0, 0.48, -0.05); for (const k of [-1, 1]) { w.box(paint, 0.06, 0.6, 0.07, k * 0.65, 1.28, 0.46); w.box(paint, 0.06, 0.6, 0.3, k * 0.65, 1.28, -0.44); }
  w.box(paint, 1.36, 0.6, 0.06, 0, 1.28, -0.56); w.box('glasspane', 0.62, 0.26, 0.08, 0, 1.46, -0.56); w.box('glasspane', 1.22, 0.5, 0.025, 0, 1.33, 0.47); w.box('black', 1.44, 0.07, 1.22, 0, 1.88, -0.05); w.box('black', 1.4, 0.03, 0.24, 0, 1.84, 0.68, { rx: 0.22 });
  w.box('brown', 1.2, 0.36, 0.14, 0, 1.25, -0.42); w.ring('black', 0.19, 0.018, -0.34, 1.42, 0.2, { rx: 0.5, seg: 16 }); w.tube('black', [[-0.34, 1.42, 0.2], [-0.34, 1.05, 0.5]], 0.018, 5);
  // the bed with its rails, the tail board let down; in it a spare, a crate and a churn
  w.box('timber', 1.3, 0.06, 1.7, 0, 0.7, -1.5); for (const k of [-1, 1]) { w.box(paint, 0.05, 0.4, 1.7, k * 0.66, 0.72, -1.5); for (const y of [1.3, 1.5]) w.box('timber', 0.04, 0.09, 1.7, k * 0.66, y, -1.5); for (const a of [-0.75, 0, 0.75]) w.box('timber', 0.05, 0.5, 0.06, k * 0.66, 1.1, -1.5 + a); }
  w.box(paint, 1.3, 0.4, 0.05, 0, 0.72, -0.66); w.box(paint, 1.3, 0.05, 0.42, 0, 0.7, -2.56); w.ring('black', 0.28, 0.085, 0.2, 0.85, -1.9, { rx: PI / 2, seg: 16 }); w.box('timber', 0.5, 0.36, 0.4, -0.3, 0.76, -1.05); w.cyl('grey', 0.15, 0.15, 0.45, 0.38, 0.76, -1.0, { seg: 12 }); w.cyl('grey', 0.15, 0.08, 0.1, 0.38, 1.21, -1.0, { seg: 12 });
  // on the gravel by the open side: the tool box, three spanners, an oil can, a crate to stand on, a bucket, a rag on the mudguard
  w.box('redgloss', 0.5, 0.2, 0.24, -1.3, 0, 1.35, { ry: 0.4 }); for (let i = 0; i < 3; i++) w.box('chrome', 0.03, 0.012, 0.22 + i * 0.04, -1.0 - i * 0.07, 0, 1.0, { ry: 0.3 + i * 0.5 });
  w.cyl('orangegloss', 0.06, 0.06, 0.13, -1.55, 0, 0.9, { seg: 10 }); w.cyl('orangegloss', 0.06, 0.008, 0.16, -1.55, 0.13, 0.9, { seg: 10 }); w.box('timber', 0.5, 0.3, 0.36, -1.15, 0, 0.45, { ry: -0.2 }); w.cyl('tin', 0.13, 0.16, 0.28, -1.75, 0, 1.6, { seg: 12 }); w.box('white', 0.24, 0.02, 0.3, -0.73, 0.845, 1.3, { ry: 0.3 }); }); }

// a traveller's cabin, 3.2 by 4, with its gable and a porch to the road as the house has; a number over its door
function cabin(w, x, z, trim, pane, n) { w.at(x, 0.05, z, 0, () => { const W = 3.2, L = 4, wall = 2.25, rise = 1.2;
  w.box('concrete', W + 0.3, 0.14, L + 0.3, 0, 0, 0); w.side('white', [[-W / 2, 0.14], [W / 2, 0.14], [W / 2, wall], [0, wall + rise], [-W / 2, wall]], L, 0, 0, 0); w.box('timber', W + 0.3, 0.14, 1.3, 0, 0, L / 2 + 0.8);
  for (const k of [-1, 1]) { w.plate('tin', [[0, wall + rise + 0.12, -L / 2 - 0.3], [k * (W / 2 + 0.4), wall - 0.14, -L / 2 - 0.3], [k * (W / 2 + 0.4), wall - 0.14, L / 2 + 1.5], [0, wall + rise + 0.12, L / 2 + 1.5]], 0.07);
    w.box('white', 0.1, wall - 0.3, 0.1, k * (W / 2 + 0.05), 0.14, L / 2 + 1.35); w.box(trim, 0.09, wall - 0.14, 0.09, k * W / 2, 0.14, L / 2); w.box('white', 0.04, 0.82, 0.92, k * (W / 2 + 0.005), 1.04, -0.5); w.box(pane, 0.05, 0.7, 0.8, k * (W / 2 + 0.01), 1.1, -0.5); }
  for (let i = 1; i < 8; i++) w.box('white', 0.045, wall - 0.14, 0.025, -W / 2 + i * W / 8, 0.14, L / 2 + 0.012);
  w.box(trim, 0.78, 1.92, 0.05, -0.8, 0.14, L / 2 + 0.03); w.ball('chrome', 0.035, -0.52, 1.05, L / 2 + 0.09, 1); w.box('white', 0.96, 0.96, 0.04, 0.75, 0.98, L / 2 + 0.02); w.box(pane, 0.84, 0.84, 0.05, 0.75, 1.04, L / 2 + 0.035); w.box('white', 0.04, 0.84, 0.06, 0.75, 1.04, L / 2 + 0.04); w.box('white', 0.84, 0.04, 0.06, 0.75, 1.44, L / 2 + 0.04);
  brush(w, 'black', n, 0.24, -0.8, 2.14, L / 2 + 0.045, 0.045); w.tube('black', [[-0.8, 2.85, L / 2 + 0.75], [-0.8, 2.52, L / 2 + 0.75]], 0.008, 4); w.ball('bulb', 0.05, -0.8, 2.47, L / 2 + 0.75, 1);
  w.cyl('black', 0.07, 0.07, 1.0, 0.95, wall + 0.35, -1.1, { seg: 8 }); w.cyl('black', 0.11, 0.11, 0.05, 0.95, wall + 1.35, -1.1, { seg: 8 });
  w.at(0.85, 0.14, L / 2 + 0.75, -0.3, () => { w.box(trim, 0.5, 0.05, 0.46, 0, 0.42, 0); w.box(trim, 0.5, 0.55, 0.05, 0, 0.47, -0.23, { rx: -0.15 }); for (const a of [-0.21, 0.21]) for (const b of [-0.19, 0.19]) w.box(trim, 0.05, 0.42, 0.05, a, 0, b); }); }); }

// the auto camp: two cabins, the way in under a hung board and a row of bulbs, a line for the washing (what hangs on it is in live())
function camp(w) { cabin(w, 34.2, -18, 'green', 'glass', '1'); cabin(w, 42.4, -18, 'red', 'roomglass', '2');
  w.at(38.3, 0.05, -12.4, 0, () => { for (const k of [-1, 1]) { w.cyl('timber', 0.13, 0.11, 3.9, k * 4.7, 0, 0, { seg: 9 }); w.tube('timber', [[k * 4.7, 2.9, 0], [k * 3.9, 3.72, 0]], 0.05, 6); w.tube('black', [[k * 2.1, 3.56, 0], [k * 2.1, 3.72, 0]], 0.012, 4); }
    w.cyl('timber', 0.11, 0.11, 10.2, 0, 3.8, 0, { axis: 'x', seg: 9 }); w.box('cream', 4.6, 0.8, 0.06, 0, 2.78, 0); for (const r of [0, PI]) w.at(0, 0, 0, r, () => brush(w, 'green', 'AUTO CAMP', 0.48, 0, 2.94, 0.038, 0.085));
    w.tube('black', [[-4.6, 3.64, 0.1], [4.6, 3.64, 0.1]], 0.008, 4); for (let i = 0; i < 12; i++) if (i < 3 || i > 8) w.ball('bulb', 0.045, -4.4 + i * 0.8, 3.57, 0.1, 1); });
  w.tube('straw', [LINE.x0, 37.05, 38.3, 39.55, LINE.x1].map((x) => [x, LINE.at(x), LINE.z]), 0.008, 4); w.cyl('straw', 0.22, 0.27, 0.26, 38.7, 0.05, -16.9, { seg: 12 }); w.box('white', 0.3, 0.08, 0.3, 38.7, 0.29, -16.9, { ry: 0.5 }); }

// the small things: oil, free air, what the house sells, the letter box by the sign, the sock's pole, a lamp by the plane
function small(w) {
  // oil in glass bottles, eight to the rack, between the pumps
  w.at(0, 0.27, 6.3, 0, () => { w.box('black', 0.86, 0.02, 0.34, 0, 0, 0); for (const a of [-0.41, 0.41]) for (const b of [-0.15, 0.15]) w.cyl('black', 0.01, 0.01, 0.2, a, 0, b, { seg: 5 }); for (const b of [-0.15, 0.15]) w.tube('black', [[-0.41, 0.2, b], [0.41, 0.2, b]], 0.008, 4); w.tube('black', [[-0.41, 0.2, 0], [-0.41, 0.48, 0], [0.41, 0.48, 0], [0.41, 0.2, 0]], 0.008, 4);
    for (let i = 0; i < 4; i++) for (const b of [-0.075, 0.075]) { const a = -0.3 + i * 0.2; w.cyl('orangegloss', 0.045, 0.045, 0.2, a, 0.02, b, { seg: 9 }); w.cyl('orangegloss', 0.045, 0.016, 0.07, a, 0.22, b, { seg: 9 }); w.cyl('chrome', 0.016, 0.005, 0.12, a, 0.29, b, { seg: 6 }); } });
  // free air: a board on a post with the hose coiled under it, on the shed's side of the door, clear of the sun painted on the far wall
  w.at(-5.4, 0.1, 0.5, 0.2, () => { w.cyl('white', 0.05, 0.05, 1.8, 0, 0, 0, { seg: 8 }); w.box('red', 1.26, 0.34, 0.03, 0, 1.42, 0.06); brush(w, 'cream', 'FREE AIR', 0.17, 0, 1.505, 0.082, 0.03); for (const z of [0.09, 0.13]) w.ring('black', 0.2 - (z - 0.09), 0.025, 0, 0.95, z, { seg: 16 }); w.cyl('chrome', 0.03, 0.03, 0.12, 0, 0.95, 0.1, { axis: 'z', seg: 8 }); });
  // what the house sells, over its two front windows
  w.box('cream', 1.5, 0.38, 0.03, 2.15, 2.7, -0.44); brush(w, 'red', 'HOT PIE', 0.2, 2.15, 2.79, -0.418, 0.035); w.box('cream', 1.9, 0.38, 0.03, -2.15, 2.7, -0.44); brush(w, 'teal', 'COLD SODA', 0.2, -2.15, 2.79, -0.418, 0.035);
  // the letter box by the sign, its flag up
  w.at(14.2, 0.05, 23.6, 0.3, () => { w.box('timber', 0.1, 1.1, 0.1, 0, 0, 0); w.box('tin', 0.22, 0.14, 0.48, 0, 1.1, 0.05); w.cyl('tin', 0.11, 0.11, 0.48, 0, 1.24, 0.05, { axis: 'z', seg: 12 }); w.box('red', 0.02, 0.26, 0.03, 0.125, 1.2, 0.12); w.box('red', 0.02, 0.09, 0.12, 0.125, 1.37, 0.16); });
  // the wind sock's pole (the sock is in live()), and a lamp on a post off the plane's wing, to light her without standing before her nose
  w.cyl('white', 0.06, 0.045, SOCK[1] - 0.05, SOCK[0], 0.05, SOCK[2], { seg: 8 }); w.cyl('red', 0.07, 0.066, 0.5, SOCK[0], 1.2, SOCK[2], { seg: 8 }); w.cyl('white', 0.07, 0.05, 3.0, POST[0], 0.05, POST[1], { seg: 8 }); w.ball('globe', 0.17, POST[0], 3.18, POST[1]); }

// a rhyme on boards at either end of the court, each end to be read by those who come from that side: four boards, the first the farthest out and the farthest from
// the road, each next one a step nearer it, so that from the road none stands before the next
const RHYME = { left: [['THE ROAD', 'AHEAD'], ['IS HOT', 'AND DRY'], ['FILL UP', 'HERE'], ['THEN LET', 'HER FLY']], right: [['THE MAIL', 'PLANE'], ['LANDS', 'AT NOON'], ['HIS PIE', 'IS HOT'], ['COME IN', 'SOON']] };
function boards(w, ground) { const feet = [];
  for (const [side, k] of [['left', -1], ['right', 1]]) { RHYME[side].forEach((lines, i) => { const x = k * (63.8 - i * 4.6), z = 20.9 + i * 1.2, y = Math.abs(x) < 53 ? 0.05 : ground(x, z), ink = k < 0 ? 'red' : 'teal';
      w.at(x, y, z, { ry: k * 1.2, rz: ((i * 7 + (k > 0 ? 3 : 0)) % 5 - 2) * 0.018 }, () => { for (const a of [-0.85, 0.85]) w.box('timber', 0.09, 1.95, 0.07, a, -0.35, -0.05); w.box(i % 2 ? 'white' : 'cream', 2.5, 0.92, 0.04, 0, 0.72, 0); for (const b of [0.85, 1.5]) w.box('timber', 2.3, 0.07, 0.03, 0, b, -0.04);
        brush(w, ink, lines[0], 0.28, 0, 1.22, 0.028, 0.05); brush(w, ink, lines[1], 0.28, 0, 0.82, 0.028, 0.05); }); });
    feet.push({ x: k * 58.5, z: 22.7, w: 12, d: 6.6 }); }
  return feet; }

export async function more(w, ground, rest = () => {}) { const blades = takeWheel(w), feet = boards(w, ground); for (const put of [beacon, biplane, pickup, camp, small]) { await rest(); put(w); } await rest();
  return { feet, live: (kit, S) => live(kit, S, blades), lamps: [{ at: fromBeacon(-3.7, 2.75, 0), power: 3.5, reach: 14 }, { at: [POST[0], 3.05, POST[1]], power: 3, reach: 13 }, { at: [38.3, 3.4, -12], power: 3.2, reach: 13 }, { at: turned(TRUCK.x, TRUCK.z, TRUCK.ry)(-0.48, 1.65, 1.0), power: 2.2, reach: 8 }] }; }

// ---- what moves. Its colours are its own: one paint, a colour to each corner ----
const TONE = { white: [0.70, 0.68, 0.62], red: [0.46, 0.04, 0.026], black: [0.03, 0.03, 0.03], steel: [0.3, 0.3, 0.29], orange: [0.62, 0.16, 0.03], sky: [0.24, 0.44, 0.54], denim: [0.04, 0.075, 0.17], check: [0.5, 0.08, 0.05] };
const CODE = '1110111010000000';   // the course lights' letter, G: long, long, short, then dark
// the washing, each piece made hanging from the line at its own x: a sheet, a shirt, overalls, a towel, two socks
const WASH = [[36.6, (v) => v.box('white', 1.25, 1.05, 0.012, 0, -1.05, 0)], [38.0, (v) => { v.box('sky', 0.55, 0.7, 0.012, 0, -0.72, 0); for (const k of [-1, 1]) v.box('sky', 0.2, 0.5, 0.012, k * 0.36, -0.55, 0, { rz: k * 0.5 }); }],
  [38.95, (v) => { v.box('denim', 0.5, 0.45, 0.014, 0, -0.45, 0); for (const k of [-1, 1]) { v.box('denim', 0.22, 0.75, 0.014, k * 0.14, -1.2, 0); v.box('denim', 0.05, 0.3, 0.012, k * 0.17, -0.3, 0); } }],
  [39.75, (v) => { v.box('check', 0.5, 0.8, 0.012, 0, -0.8, 0); for (let i = 0; i < 3; i++) v.box('white', 0.5, 0.06, 0.014, 0, -0.7 + i * 0.22, 0); }], [40.35, (v) => { for (const k of [-1, 1]) v.box('white', 0.1, 0.34, 0.012, k * 0.1, -0.34, 0); }]];
async function live(kit, S, blades) { const group = new THREE.Group(), own = [], light = kit.light, { Fn, float, vec3, attribute, uv, positionWorld, normalWorld, cameraPosition, normalize, dot, smoothstep } = TSL;
  const paint = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); paint.name = 'stops-town-moving'; paint.setupEnvironment = () => null; own.push(paint);
  paint.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), alb = attribute('tone', 'vec3'); return light.fog(light.lit({ P, N, alb, rough: float(0.85), shadow: S.at(P, N) }).add(S.lampsOn(P, N, light.U).mul(alb)), P); })();
  // one mesh of what turns together. parts: [[colour, geometry]...]; it turns about `at`. shift: the shapes were made in the stop's metres, not about that point
  const body = (parts, at, parent = group, shift = false) => { const n = parts.reduce((s, [, g]) => s + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), tone = new Float32Array(n * 3); let i = 0;
    for (const [c, g] of parts) { pos.set(g.attributes.position.array, i * 3); nor.set(g.attributes.normal.array, i * 3); for (let k = 0; k < g.attributes.position.count; k++) tone.set(c, (i + k) * 3); i += g.attributes.position.count; }
    const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['tone', tone]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3)); if (shift) g.translate(-at[0], -at[1], -at[2]); g.computeBoundingSphere();
    const o = new THREE.Mesh(g, paint); o.name = paint.name; o.userData.noShadow = true; o.position.set(...at); own.push(g); parent.add(o); return o; };
  const made = (fn) => { const v = new Works(); fn(v); return [...v.of].flatMap(([s, list]) => list.map((g) => [TONE[s], g])); };
  // the lamp: a drum in a yoke, its glass, and the beam it throws by night
  const head = new THREE.Group(); head.position.set(...LAMP); group.add(head);
  body(made((v) => { v.cyl('black', 0.36, 0.36, 0.74, 0, 0, 0, { axis: 'z', seg: 20 }); v.ball('black', 0.34, 0, 0, -0.37, 1); v.ring('steel', 0.34, 0.035, 0, 0, 0.37, { seg: 24 }); for (const k of [-1, 1]) v.box('steel', 0.05, 0.5, 0.1, k * 0.39, -0.42, 0); v.box('steel', 0.83, 0.05, 0.1, 0, -0.44, 0); }), [0, 0, 0], head);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.03, 24).rotateX(PI / 2).translate(0, 0, 0.375), kit.glow([1, 0.92, 0.76], { power: 12 })); glass.userData.noShadow = true; own.push(glass.geometry); head.add(glass);
  const ray = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); ray.name = 'stops-town-beam'; ray.setupEnvironment = () => null; own.push(ray);
  ray.colorNode = Fn(() => { const face = dot(normalize(normalWorld), normalize(cameraPosition.sub(positionWorld))).abs(), near = float(1).sub(uv().y); return vec3(1, 0.9, 0.72).mul(face.mul(face)).mul(near.mul(near)).mul(0.5).mul(smoothstep(0.35, 0.8, light.U.night)).mul(float(1).sub(light.haze(positionWorld))); })();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 0.3, 46, 28, 1, true).rotateX(PI / 2).translate(0, 0, 23.4), ray); beam.name = ray.name; beam.userData.noShadow = true; own.push(beam.geometry); head.add(beam);
  // the course lights, the pump's wheel, the sock, the washing
  const green = kit.glow([0.06, 1, 0.28], { power: 1.6 }), bead = new THREE.IcosahedronGeometry(0.125, 1); own.push(bead);
  const course = [-1, 1].map((k) => { const o = new THREE.Mesh(bead, green); o.position.set(...fromBeacon(k * 1.1, TOWER + 1.3, 0)); o.userData.noShadow = true; group.add(o); return o; });
  const wheel = body(blades, PUMP.hub, group, true), axle = new THREE.Vector3(...PUMP.axle); wheel.userData.moves = { axle: PUMP.axle, rate: 1.5 };   // (for whoever writes it down standing still: src/export/worldfx.js)
  const sock = body(made((v) => { const r = (q) => 0.3 - 0.034 * q; for (let i = 0; i < 5; i++) v.cyl(i % 2 ? 'white' : 'orange', r(i + 1), r(i), 0.46, 0.23 + i * 0.46, 0, 0, { axis: 'x', seg: 12, open: true }); v.ring('steel', 0.3, 0.014, 0, 0, 0, { ry: PI / 2, seg: 16 }); }), SOCK);
  const wash = WASH.map(([x, fn]) => body(made(fn), [x, LINE.at(x), LINE.z])); wash.forEach((o, i) => { o.userData.moves = { axle: [1, 0, 0], rate: 1.5 + 0.13 * (i % 3), sway: 0.12 }; });
  const tick = () => { const t = performance.now() / 1000, night = light.U.night.value > 0.34, gust = 0.8 + 0.3 * Math.sin(t * 0.23) + 0.12 * Math.sin(t * 0.61 + 1);
    wheel.quaternion.setFromAxisAngle(axle, t * 1.5 + 1.6 * Math.sin(t * 0.23)); head.rotation.y = t * 0.63; beam.visible = night; const on = night && CODE[Math.floor(t / 0.28) % CODE.length] === '1'; for (const o of course) o.visible = on;
    sock.rotation.set(0, PI / 2 + 0.3 + 0.2 * Math.sin(t * 0.47) + 0.06 * Math.sin(t * 1.9), -0.42 + 0.22 * gust + 0.04 * Math.sin(t * 2.7)); wash.forEach((o, i) => { o.rotation.x = 0.1 * gust + 0.09 * gust * Math.sin(t * 1.5 + i * 1.9) + 0.03 * Math.sin(t * 3.3 + i); }); };
  tick(); return { group, own, tick }; }
