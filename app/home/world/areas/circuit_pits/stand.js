// app/home/world/areas/circuit_pits/stand.js: THE CROWD'S SIDE of the start straight, and what crosses it. The main stand with its seats, its old tin roof on lattice girders and
// the commentary cabins hung under it; the walk behind with its food stalls, tables and strings of bulbs; the crowd's fence; the footbridge over track and pit exit; the
// gantry with the start lights, which work (live()). The floors belong to index.js: everything here stands on a level y = 0.
//
// The stand is cut into eleven blocks of seats with an aisle at each end. Each of the five middle blocks carries one letter of the word, made of its seats, so
// the aisles are the gaps between the letters and the word is read straight across the track from the pit wall.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { Works } from './hands.js';
import * as L from './layout.js';

const PI = Math.PI, S = L.STAND, LONG = S.x1 - S.x0, MID = (S.x0 + S.x1) / 2, DEEP = S.z0 - S.z1, ROWS = S.rows, D = DEEP / ROWS;
const BLOCKS = 11, PITCH = LONG / BLOCKS, AISLE = 1.36, ACROSS = 30, SEAT = (PITCH - AISLE) / ACROSS, WORD = 'T-180', FIRST = (BLOCKS - WORD.length) / 2;
const aisle = (k) => S.x0 + k * PITCH;                                     // the middle of aisle k, 0..11
const tread = (i) => S.first + 0.33 * i + 0.00375 * i * (i - 1);           // the level of row i's feet, 0..21: each step a little higher than the one before
const TOP = tread(ROWS - 1), BACK = S.z1 - 0.2;                            // the last row's level, and the line of the roof's columns
const EDGE = -19.4, TAIL = -42, roofY = (z) => S.roof + (EDGE - z) * 0.1;  // the roof: its front edge low against the sun, rising to the back
const GATES = [1, 3, 5, 6, 8, 10], GATE = { w: 2.6, h: 2.25 };             // the aisles with a way through under the stand
const FRONT_STAIRS = [1, 3, 5, 7, 9].map((k) => aisle(k) + 5.2), LAND = { z: -20.1, w: 1.4 }, CLIMB = 3.92;
const BACK_STAIRS = [2, 4, 7, 9].map(aisle);
const rnd = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// many flat faces of four corners (or three) as one shape, each seen from the side its corners turn left round
function faces(w, wears, list) { const p = new Float32Array(list.reduce((s, q) => s + (q.length - 2) * 9, 0)); let n = 0;
  for (const q of list) for (const i of q.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) { p[n++] = q[i][0]; p[n++] = q[i][1]; p[n++] = q[i][2]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.computeVertexNormals(); w.put(wears, g); }

// a thin bar through the points given, open at its ends: those are always inside something else, and there are thousands of them
const UP = new THREE.Vector3(0, 1, 0);
function rod(w, wears, pts, r, seg = 5) { for (let i = 0; i + 1 < pts.length; i++) { const a = new THREE.Vector3(...pts[i]), d = new THREE.Vector3(...pts[i + 1]).sub(a), long = d.length();
  w.put(wears, new THREE.CylinderGeometry(r, r, long + r, seg, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())).translate(a.x + d.x / 2, a.y + d.y / 2, a.z + d.z / 2)); } }

// is the seat in column c (0..29) of row r (0 the front) part of this letter? A letter is 24 seats wide and 18 rows high, its strokes six seats or four rows thick
function inLetter(letter, column, row) { const c = column - 3, r = row - 2; if (c < 0 || c > 23 || r < 0 || r > 17) return false;
  if (letter === 'T') return r >= 14 || (c >= 9 && c < 15);
  if (letter === '-') return r >= 7 && r <= 10 && c >= 4 && c < 20;
  if (letter === '1') return (c >= 9 && c < 15) || (r < 4 && c >= 3 && c < 21) || (c >= 3 && c < 9 && r <= c + 9 && r >= c + 4);
  const dx = Math.min(c, 23 - c), dy = Math.min(r, 17 - r); if (dx / 1.5 + dy < 2.1) return false;
  if (letter === '8') return !(dx < 1 && (r === 8 || r === 9)) && (dx < 6 || dy < 4 || (r >= 7 && r <= 10));
  return dx < 6 || dy < 4; }
// a block's own colour, the letters' cream, and here and there a seat put in from another lot
function seatColour(b, c, r) { const letter = WORD[b - FIRST], own = letter ? (inLetter(letter, c, r) ? 'seat2' : 'seat3') : (r === 10 || r === 11 ? 'seat2' : 'seat1');
  return rnd(b * 40 + c, r) < 0.012 ? (own === 'seat1' ? 'seat3' : 'seat1') : own; }

// a flight of open steel steps going up along +x from 0: its treads, two side plates, a handrail each side
function flight(w, n, run, rise, wide, { rails = true, wears = 'steel' } = {}) { const a = run / n, h = rise / n, treads = [], e = wide / 2;   // a tread is its top, its front edge and its underside
  for (let i = 0; i < n; i++) { const x = i * a - 0.01, u = (i + 1) * a + 0.01, y = (i + 1) * h, o = y - 0.05; treads.push([[x, y, e], [u, y, e], [u, y, -e], [x, y, -e]], [[x, o, -e], [x, o, e], [x, y, e], [x, y, -e]], [[x, o, -e], [u, o, -e], [u, o, e], [x, o, e]]); }
  faces(w, wears, treads);
  for (const s of [-1, 1]) { const z = s * wide / 2; w.side('teal', [[0, 0], [0.3, 0], [run, rise - 0.28], [run, rise + 0.02], [run - 0.1, rise + 0.02], [0, 0.2]], 0.06, 0, 0, z); if (!rails) continue;
    for (const up of [0.55, 1.02]) rod(w, 'yellow', [[0, h + up, z], [run, rise + up, z]], 0.026, 5);
    for (const t of [0, 0.5, 1]) w.box('yellow', 0.05, 1.02, 0.05, Math.min(run - 0.03, Math.max(0.03, run * t)), t * rise + h * (1 - t), z); } }
// a rail on posts from a to b, both [x, y, z] at the feet
function rail(w, a, b, { gap = 2, wears = 'yellow', high = 1.05 } = {}) { const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(long / gap));
  for (const y of [high * 0.52, high]) rod(w, wears, [[a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]]], 0.028, 5);
  for (let i = 0; i <= n; i++) w.box(wears, 0.05, high, 0.05, a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, a[2] + (b[2] - a[2]) * i / n); }
// a wall along x with doorways cut to the ground
function gated(w, wears, x0, x1, high, thick, z, doors) { let x = x0; const piece = (a, b, y, h) => b - a > 0.01 && w.box(wears, b - a, h, thick, (a + b) / 2, y, z);
  for (const d of doors) { piece(x, d - GATE.w / 2, 0, high); if (high > GATE.h + 0.01) piece(d - GATE.w / 2, d + GATE.w / 2, GATE.h, high - GATE.h); x = d + GATE.w / 2; } piece(x, x1, 0, high); }

// ---- the main stand ----
async function terraces(w, rest) {
  // the steps the rows stand on, one long slab of poured concrete folded like a stair; u runs from the front to the back
  const steps = [[0, S.first - 0.25], [0, S.first]], under = []; for (let i = 0; i < ROWS; i++) { steps.push([(i + 1) * D, tread(i)]); if (i + 1 < ROWS) steps.push([(i + 1) * D, tread(i + 1)]); under.push([(i + 1) * D, tread(i) - 0.25]); }
  w.sky = 0.7; w.at(MID, 0, S.z0, PI / 2, () => w.side('slab', [...steps, ...under.slice().reverse()], LONG)); await rest();
  w.sky = 1; const gable = [[0, 0], [DEEP, 0], [DEEP, TOP - 0.25], ...under.slice(0, -1).reverse(), [0, S.first - 0.25]];
  for (const x of [S.x0 + 0.15, S.x1 - 0.15]) w.at(x, 0, S.z0, PI / 2, () => w.side('slab', gable, 0.3));   // the two ends, closed to the ground
  for (const [x, s] of [[S.x0 - 0.02, -1], [S.x1 + 0.02, 1]]) { w.plate('teal', [[x, 3.1, S.z0], [x, TOP + 0.35, S.z1], [x + s * 0.05, TOP + 0.35, S.z1], [x + s * 0.05, 3.1, S.z0]], 0.35);
    for (let i = 0; i < ROWS; i += 3) rail(w, [x - s * 0.1, tread(i), S.z0 - i * D - 0.1], [x - s * 0.1, tread(Math.min(ROWS - 1, i + 3)), S.z0 - Math.min(ROWS, i + 3) * D], { gap: 3 }); }
  await rest();
  // the front of the base: a concrete wall with the ways through, a painted foot, the blocks' letters beside the ways
  const doors = GATES.map(aisle); gated(w, 'slab', S.x0, S.x1, S.first - 0.25, 0.3, S.z0 - 0.15, doors); gated(w, 'teal', S.x0, S.x1, 0.7, 0.04, S.z0 + 0.02, doors);
  for (let b = 0; b < BLOCKS; b++) w.brush('cream', 'ABCDEFGHIJK'[b], 1, aisle(b) + 2.6, 0.95, S.z0 + 0.01);
  for (const x of doors) { w.sky = 0.35; for (const s of [-1, 1]) w.box('slab', 0.2, GATE.h, DEEP - 0.6, x + s * (GATE.w / 2 + 0.1), 0, (S.z0 + S.z1) / 2);
    w.box('slab', GATE.w + 0.4, 0.12, DEEP - 0.6 - D, x, GATE.h, (S.z0 + S.z1 - D) / 2); w.sky = 1;
    w.box('yellow', 0.12, GATE.h, 0.1, x - GATE.w / 2 - 0.06, 0, S.z0 + 0.05); w.box('yellow', 0.12, GATE.h, 0.1, x + GATE.w / 2 + 0.06, 0, S.z0 + 0.05); }
  await rest();
  // the landing along the front row, on brackets, with a rail that opens where a stair comes up
  w.box('concrete', LONG, 0.22, LAND.w, MID, S.first - 0.22, LAND.z - LAND.w / 2); w.box('cream', LONG, 0.3, 0.05, MID, S.first - 0.26, LAND.z + 0.03);
  for (let k = 0; k <= BLOCKS * 2; k++) w.at(S.x0 + 0.2 + k * (LONG - 0.4) / (BLOCKS * 2), 0, S.z0, -PI / 2, () => w.side('concrete', [[0, 1.3], [LAND.w, 2.1], [LAND.w, 2.28], [0, 2.28]], 0.25));
  let x = S.x0; for (const f of [...FRONT_STAIRS, null]) { rail(w, [x, S.first, LAND.z - 0.06], [f === null ? S.x1 : f, S.first, LAND.z - 0.06], { wears: 'bone' }); x = f + 1.3; }
  for (const e of [S.x0, S.x1]) rail(w, [e, S.first, LAND.z - 0.06], [e, S.first, S.z0], { wears: 'bone' });
  await rest(); }

function* seats() { // the seats, in four depths under the roof: the further back, the less open sky they see. A seat is two faces, the pan and the back
  for (const [r0, r1, sky] of [[0, 5, 0.9], [5, 11, 0.74], [11, 17, 0.6], [17, 22, 0.48]]) { const by = { seat1: [], seat2: [], seat3: [] };
    for (let r = r0; r < r1; r++) for (let b = 0; b < BLOCKS; b++) for (let c = 0; c < ACROSS; c++) { const x = aisle(b) + AISLE / 2 + (c + 0.5) * SEAT, y = tread(r) + 0.42, z = S.z0 - r * D, a = x - 0.225, e = x + 0.225, f = z - 0.4, k = z - 0.775;
      by[seatColour(b, c, r)].push([[a, y + 0.03, f], [e, y + 0.03, f], [e, y, k], [a, y, k]], [[a, y, k], [e, y, k], [e, y + 0.4, k - 0.05], [a, y + 0.4, k - 0.05]]); }
    yield { by, sky }; } }

async function backAndRoof(w, rest) { const doors = GATES.map(aisle);
  // the back: a tall painted wall with ledges and rows of high windows, the gallery along its top
  gated(w, 'bone', S.x0 + 0.3, S.x1 - 0.3, TOP - 0.02, 0.3, S.z1 + 0.13, doors);   // (between the two ends, two centimetres out from them and under the last step: nowhere in one plane with them)
  gated(w, 'brick', S.x0, S.x1, 1.1, 0.04, S.z1 - 0.02, doors);
  for (const y of [3.2, 6.9]) w.box('concrete', LONG, 0.28, 0.35, MID, y, S.z1 - 0.12);
  for (let b = 0; b < BLOCKS; b++) { const x = aisle(b) + PITCH / 2; w.box('dark', 6.4, 1.3, 0.05, x, 4.5, S.z1 - 0.03); for (const i of [-1.5, -0.5, 0.5, 1.5]) w.box('roomglass', 1.45, 1.1, 0.03, x + i * 1.56, 4.6, S.z1 - 0.07); }
  await rest(); w.at(MID, 0, S.z1, PI, () => w.brush('teal', 'MAIN STAND', 2, 0, 8, 0.012, { d: 0.05 }));
  w.sky = 0.6; w.box('concrete', LONG, 0.2, 2, MID, TOP - 0.2, S.z1 - 1); w.box('teal', LONG, 0.34, 0.05, MID, TOP - 0.24, S.z1 - 2.02);
  for (let b = 0; b < BLOCKS; b++) w.box('bone', PITCH - AISLE, 1.1, 0.12, aisle(b) + PITCH / 2, TOP, S.z1 - 0.07);   // behind the last row, open at every aisle
  let x = S.x0; for (const s of [...BACK_STAIRS, null]) { rail(w, [x, TOP, S.z1 - 1.95], [s === null ? S.x1 : s - 3.4, TOP, S.z1 - 1.95], { gap: 2.6 }); x = s - 2.1; }
  for (const e of [S.x0, S.x1]) rail(w, [e, TOP, S.z1], [e, TOP, S.z1 - 1.95]);
  w.sky = 1; await rest();
  // the roof: thin sheets of tin in four courses, some changed since, lapped over long purlins; cream underneath once
  const bays = BLOCKS * 2, wide = LONG / bays, course = (EDGE - TAIL) / 4;
  for (let i = 0; i < bays; i++) for (let j = 0; j < 4; j++) { const a = S.x0 + i * wide, z0 = EDGE - j * course, z1 = z0 - course - 0.15, lap = j * 0.012, pick = rnd(i, j + 5);
    w.plate(pick < 0.13 ? 'rusty' : pick < 0.3 ? 'silver' : 'tin', [[a, roofY(z0) + lap, z0], [a + wide - 0.02, roofY(z0) + lap, z0], [a + wide - 0.02, roofY(z1) + lap, z1], [a, roofY(z1) + lap, z1]], 0.04); }
  await rest(); w.sky = 0.42; faces(w, 'canvas', [[[S.x0, roofY(TAIL) - 0.05, TAIL], [S.x1, roofY(TAIL) - 0.05, TAIL], [S.x1, roofY(EDGE) - 0.05, EDGE], [S.x0, roofY(EDGE) - 0.05, EDGE]]]);
  for (let j = 0; j <= 9; j++) { const z = EDGE - 0.3 - j * (EDGE - TAIL - 0.6) / 9; w.box('rust', LONG, 0.16, 0.09, MID, roofY(z) - 0.22, z); }
  w.sky = 1; const ribs = []; for (let i = 0; i <= bays * 2; i++) { const a = S.x0 + i * wide / 2, h = 0.09, r = 0.04; ribs.push([[a - r, roofY(EDGE) + h, EDGE], [a + r, roofY(EDGE) + h, EDGE], [a + r, roofY(TAIL) + h, TAIL], [a - r, roofY(TAIL) + h, TAIL]]);
    for (const s of [-1, 1]) { const q = [[a + s * r, roofY(EDGE), EDGE], [a + s * r, roofY(TAIL), TAIL], [a + s * r, roofY(TAIL) + h, TAIL], [a + s * r, roofY(EDGE) + h, EDGE]]; ribs.push(s > 0 ? q : q.reverse()); } }
  faces(w, 'tin', ribs);
  // the board along its front edge, two stripes of old paint, and the gutter over it
  w.box('teal', LONG + 0.2, 0.42, 0.07, MID, S.roof - 0.42, EDGE + 0.06); w.box('cream', LONG + 0.2, 0.13, 0.075, MID, S.roof - 0.55, EDGE + 0.06); w.box('seat1', LONG + 0.2, 0.1, 0.08, MID, S.roof - 0.65, EDGE + 0.06); w.box('tin', LONG + 0.3, 0.1, 0.2, MID, S.roof - 0.02, EDGE + 0.12);
  await rest(); }

// one of the roof's trusses: a lattice mast of two legs at the stand's back, a lattice girder reaching forward over the rows, and its bay of the long girder at the front. 0 is the front leg
function truss() { const w = new Works(), bay = LONG / (BLOCKS * 2), Z = (z) => z - BACK, up = (z) => roofY(z) - 0.27, REACH = EDGE - 0.35, STAY = S.z1 - 1.75;
  const deep = (z) => (z > BACK ? 0.5 + 1.9 * (REACH - z) / (REACH - BACK) : 2.4), low = (z) => up(z) - deep(z);
  w.box('concrete', 0.9, 0.35, 2.6, 0, 0, Z((BACK + STAY) / 2)); w.sky = 0.8;
  w.box('rust', 0.3, low(BACK), 0.26, 0, 0, 0); w.box('rust', 0.24, up(STAY), 0.2, 0, 0, Z(STAY)); w.box('rust', 0.24, up(BACK) - low(BACK), 0.2, 0, low(BACK), 0);
  const n = 8, h = low(BACK) / n; for (let i = 0; i < n; i++) rod(w, 'rust', [[0, i * h + 0.3, i % 2 ? 0 : Z(STAY)], [0, (i + 1) * h, i % 2 ? Z(STAY) : 0]], 0.05, 4);
  w.sky = 0.5; rod(w, 'rust', [[0, up(REACH), Z(REACH)], [0, up(STAY), Z(STAY)]], 0.085, 5); rod(w, 'rust', [[0, low(REACH), Z(REACH)], [0, low(BACK), 0], [0, up(STAY), Z(STAY)]], 0.085, 5);
  const m = 9, at = (i) => REACH + (BACK - REACH) * i / m; for (let i = 0; i < m; i++) { const a = at(i), b = at(i + 1); rod(w, 'rust', [[0, up(a), Z(a)], [0, low(a), Z(a)]], 0.045, 4); rod(w, 'rust', [[0, low(a), Z(a)], [0, up(b), Z(b)]], 0.045, 4); }
  // the long girders that tie one truss to the next, at the front edge and halfway back
  for (const i of [0, 5]) { const z = Z(at(i)), t = up(at(i)), b = i ? low(at(i)) : t - 0.75; for (const y of [t, b]) rod(w, 'rust', [[-bay / 2, y, z], [bay / 2, y, z]], 0.055, 5); for (let k = 0; k < 4; k++) { const x = -bay / 2 + k * bay / 4; rod(w, 'rust', [[x, k % 2 ? t : b, z], [x + bay / 4, k % 2 ? b : t, z]], 0.035, 4); } }
  return w; }

// a commentary cabin hung from the roof over the last rows: a glass front leaning out over the seats, a door and a short ladder down to the gallery. 0 is the middle of its front, at z -36
function cabin() { const w = new Works(), y = 13.15, W = 7.3, deep = 3.4; w.sky = 0.55; w.box('cream', W, 0.18, deep, 0, y, -deep / 2); w.box('cream', W, 0.14, deep + 0.5, 0, y + 2.45, -deep / 2 + 0.25);
  w.box('cream', W, 2.3, 0.1, 0, y + 0.17, -deep + 0.05); for (const s of [-1, 1]) { w.at(s * (W / 2 - 0.05), y, 0, PI / 2, () => w.side('cream', [[0, 0.1], [deep, 0.1], [deep, 2.46], [-0.4, 2.46]], 0.1)); for (const z of [-0.3, -3]) w.box('rust', 0.08, roofY(-36 + z) - y - 2.7, 0.08, s * 3.1, y + 2.55, z); }
  w.box('teal', W, 0.85, 0.1, 0, y + 0.05, 0.02); faces(w, 'roomglass', [[[-W / 2 + 0.1, y + 0.9, 0.06], [W / 2 - 0.1, y + 0.9, 0.06], [W / 2 - 0.1, y + 2.46, 0.36], [-W / 2 + 0.1, y + 2.46, 0.36]]]);
  for (let i = 0; i <= 4; i++) { const x = -W / 2 + 0.05 + i * (W - 0.1) / 4; rod(w, 'dark', [[x, y + 0.88, 0.07], [x, y + 2.46, 0.38]], 0.035, 4); }
  w.box('brick', 0.85, 1.95, 0.05, 2.2, y + 0.2, -deep - 0.02); w.box('steel', 1.3, 0.06, 1.1, 2.2, y + 0.1, -deep - 0.5); w.at(-0.45, TOP, -deep - 0.65, 0, () => flight(w, 9, 2, y + 0.16 - TOP, 0.7)); return w; }

// the ways up. Front: one flight along the wall to a small landing. 0 is its foot
function frontStair() { const w = new Works(); flight(w, 14, CLIMB, S.first, 1.25); w.box('steel', 1.3, 0.08, 1.35, CLIMB + 0.65, S.first - 0.08, 0); rail(w, [CLIMB, S.first, 0.62], [CLIMB + 1.3, S.first, 0.62], { gap: 1.3 }); rail(w, [CLIMB + 1.28, S.first, 0.62], [CLIMB + 1.28, S.first, -0.6], { gap: 1.2 });
  for (const z of [-0.55, 0.55]) w.box('steel', 0.1, S.first - 0.08, 0.1, CLIMB + 1.2, 0, z); return w; }
// back: four flights to and fro in a steel frame, eleven metres up to the gallery. 0 is the middle of the frame, against the gallery's edge; it goes out along -z
function backStair() { const w = new Works(), q = TOP / 4, run = 4.2, a = -0.72, b = -2.08; w.sky = 0.8;
  for (let i = 0; i < 4; i++) { const out = i % 2 === 0; w.at(out ? -run / 2 : run / 2, i * q, out ? b : a, out ? 0 : PI, () => flight(w, 15, run, q, 1.2)); const s = out ? 1 : -1, x = s * (run / 2 + 0.65); w.box('steel', 1.3, 0.08, 2.7, x, (i + 1) * q - 0.08, -1.4);
    rail(w, [s * (run / 2 + 1.27), (i + 1) * q, -0.1], [s * (run / 2 + 1.27), (i + 1) * q, -2.7], { gap: 1.3 }); rail(w, [s * run / 2, (i + 1) * q, -2.7], [s * (run / 2 + 1.27), (i + 1) * q, -2.7], { gap: 1.3 }); }
  for (const x of [-run / 2 - 1.3, -run / 2, run / 2, run / 2 + 1.3]) for (const z of [-0.06, -2.76]) w.box('rust', 0.12, TOP, 0.12, x, 0, z);
  return w; }
// the small steps in an aisle, one to each row, with a painted edge. 0 is the front of the first row
function aisleSteps(x) { const w = new Works(), top = [], edge = []; for (let i = 0; i + 1 < ROWS; i++) { const z = -(i + 1) * D, y = tread(i), h = (tread(i + 1) - y) / 2, f = z + 0.36;
    top.push([[-x, y + h, f - 0.06], [x, y + h, f - 0.06], [x, y + h, z], [-x, y + h, z]], [[-x, y, f], [x, y, f], [x, y + h - 0.05, f], [-x, y + h - 0.05, f]]); edge.push([[-x, y + h, f], [x, y + h, f], [x, y + h, f - 0.06], [-x, y + h, f - 0.06]], [[-x, y + h - 0.05, f], [x, y + h - 0.05, f], [x, y + h, f], [-x, y + h, f]]); }
  w.sky = 0.7; faces(w, 'concrete', top); faces(w, 'yellow', edge); return w; }
// a lamp under the roof's front edge, looking down over the front walk at the track. 0 is where it hangs
function flood() { const w = new Works(); w.box('dark', 0.06, 0.5, 0.06, 0, -0.5, 0); w.at(0, -0.62, 0.08, { rx: 0.6 }, () => { w.box('dark', 0.74, 0.5, 0.22, 0, -0.25, 0); w.box('flood', 0.62, 0.38, 0.02, 0, -0.19, 0.115); }); return w; }
// a pole on the roof with a flag standing in the wind, in one colour with a lighter edge
function flag(colour) { const w = new Works(), n = 7, one = [], two = [], at = (i, y) => [0.08 + i * 0.36, y - 0.02 * i * i / 3, 0.17 * Math.sin(i * 1.15) * Math.min(1, i / 2)];
  w.cyl('silver', 0.055, 0.035, 5.4, 0, 0, 0, { seg: 7 }); w.ball('yellow', 0.09, 0, 5.45, 0, 1);
  for (let i = 0; i < n; i++) { const q = [at(i, 3.75), at(i + 1, 3.75), at(i + 1, 5.25), at(i, 5.25)], into = i === n - 1 ? two : one; into.push(q, q.slice().reverse()); }
  faces(w, colour, one); faces(w, 'cream', two); return w; }

// ---- the walk behind the stand ----
// a food stall, six metres wide: a hatch over a counter, a striped awning on two poles, shelves in the dark inside, a stovepipe and a water tank on its roof. 0 is the middle of its front, which looks along +z
function stall(body, stripe, word) { const w = new Works(), W = 6, H = 2.9, deep = 3.4;
  w.box('concrete', W + 0.3, 0.12, deep + 0.3, 0, 0, -deep / 2); for (const s of [-1, 1]) w.box(body, 0.1, H, deep, s * (W / 2 - 0.05), 0.1, -deep / 2); w.box(body, W, H, 0.1, 0, 0.1, -deep + 0.05);
  w.box(body, W, 0.95, 0.1, 0, 0.1, -0.05); w.box(body, W, 0.75, 0.1, 0, H - 0.65, -0.05); for (const x of [-W / 2 + 0.35, W / 2 - 0.35]) w.box(body, 0.7, H - 0.2, 0.1, x, 0.1, -0.05);
  w.box('timber', W - 1.2, 0.07, 0.62, 0, 1.06, 0.06); w.sky = 0.3; w.box('dark', W - 0.3, 0.02, deep - 0.3, 0, 0.13, -deep / 2);
  for (const y of [1.45, 1.95]) { w.box('timber', W - 1, 0.05, 0.35, 0, y, -deep + 0.3); for (let i = 0; i < 9; i++) w.box(['cream', 'seat1', 'yellow', 'seat3'][Math.floor(rnd(i, y) * 4)], 0.26, 0.16 + 0.14 * rnd(y, i), 0.22, -2.2 + i * 0.55, y + 0.05, -deep + 0.3); }
  w.box('silver', 1.5, 0.95, 0.7, -1.3, 0.12, -1.7); w.box('bone', 0.8, 1.9, 0.7, 2.2, 0.12, -2.8); w.sky = 0.6; for (const x of [-1.6, 0, 1.6]) w.ball('bulb', 0.07, x, 2.2, -0.4, 0); w.sky = 1;
  w.plate('tin', [[-W / 2 - 0.2, H + 0.32, 0.15], [W / 2 + 0.2, H + 0.32, 0.15], [W / 2 + 0.2, H + 0.1, -deep - 0.2], [-W / 2 - 0.2, H + 0.1, -deep - 0.2]], 0.07);
  const n = 10, by = { canvas: [], [stripe]: [] }; for (let i = 0; i < n; i++) { const a = -W / 2 + i * W / n, b = a + W / n, into = by[i % 2 ? 'canvas' : stripe], q = [[a, 2.28, 2.1], [b, 2.28, 2.1], [b, 2.85, 0.02], [a, 2.85, 0.02]], v = [[a, 2.03, 2.12], [b, 2.03, 2.12], [b, 2.28, 2.1], [a, 2.28, 2.1]]; into.push(q, q.slice().reverse(), v, v.slice().reverse()); }
  for (const c of Object.keys(by)) faces(w, c, by[c]); for (const s of [-1, 1]) rod(w, 'steel', [[s * (W / 2 - 0.1), 0, 2.02], [s * (W / 2 - 0.1), 2.28, 2.02]], 0.03, 6);
  w.box('dark', 3.4, 0.85, 0.08, 0, H + 0.4, 0.05); w.brush('cream', word, 0.52, 0, H + 0.56, 0.1); for (const s of [-1, 1]) w.box('steel', 0.06, 0.5, 0.06, s * 1.4, H + 0.2, -0.02);
  w.cyl('rusty', 0.11, 0.11, 1.3, -1.9, H + 0.1, -2.5, { seg: 8 }); w.cyl('rusty', 0.2, 0.06, 0.16, -1.9, H + 1.45, -2.5, { seg: 8 }); w.cyl('seat3', 0.55, 0.55, 1.05, 1.7, H + 0.3, -2.4, { seg: 12 }); w.cyl('silver', 0.16, 0.16, 0.95, W / 2 + 0.25, 0, -2.7, { seg: 8 });
  w.box('dark', 0.62, 1, 0.05, W / 2 + 0.55, 0.05, 1.2, { rx: -0.15 }); return w; }
// a table with two benches, under a canvas shade of eight cloths
function table() { const w = new Works(); w.sky = 0.7; w.box('timber', 1.9, 0.06, 0.8, 0, 0.72, 0); for (const s of [-1, 1]) { w.box('timber', 1.9, 0.05, 0.3, 0, 0.43, s * 0.78); w.box('steel', 0.07, 0.43, 1.6, s * 0.7, 0, 0); w.box('steel', 0.07, 0.3, 0.5, s * 0.7, 0.42, 0); }
  w.cyl('steel', 0.03, 0.03, 2.55, 0, 0, 0, { seg: 6 }); w.sky = 1; const by = [[], []]; for (let i = 0; i < 8; i++) { const p = (k) => [1.55 * Math.cos(k * PI / 4), 2.15, 1.55 * Math.sin(k * PI / 4)], head = [0, 2.65, 0]; by[i % 2].push([p(i + 1), p(i), head], [p(i), p(i + 1), head]); }
  faces(w, 'canvas', by[0]); faces(w, 'seat1', by[1]); return w; }
function bin() { const w = new Works(); w.cyl('green', 0.28, 0.32, 0.85, 0, 0.05, 0, { seg: 12 }); w.cyl('dark', 0.34, 0.34, 0.07, 0, 0.88, 0, { seg: 12 }); return w; }
const SPAN = 10;   // from one post to the next
// a post, and the string of bulbs that hangs from its head to the next post along +x
function bulbs() { const w = new Works(), n = 8, y = (t) => 4.4 - 3.2 * t * (1 - t), line = []; w.cyl('teal', 0.07, 0.05, 4.5, 0, 0, 0, { seg: 7 }); w.cyl('concrete', 0.24, 0.2, 0.25, 0, 0, 0, { seg: 8 });
  for (let i = 0; i <= n; i++) line.push([i / n * SPAN, y(i / n), 0]); rod(w, 'black', line, 0.014, 3); for (let i = 1; i < 12; i++) w.put('bulb', new THREE.OctahedronGeometry(0.085).translate(i / 12 * SPAN, y(i / 12) - 0.1, 0)); return w; }

// ---- the crowd's fence: four metres of low wall and a post that leans to the track at its top ----
const FENCE = { z: -12.5, x0: -112, x1: 104, step: 4 };
function fencePost() { const w = new Works(); w.box('slab', 3.95, 0.85, 0.32, 0, 0, 0); w.box('cream', 3.95, 0.12, 0.33, 0, 0.75, 0); w.box('steel', 0.09, 2.05, 0.1, 0, 0.85, 0); rod(w, 'steel', [[0, 2.85, 0], [0, 3.46, 0.5]], 0.05, 5); return w; }

// ---- the footbridge ----
const B = L.BRIDGE, PANELS = 13, SPAN0 = -21, SPAN1 = 31, FLOOR = B.clear + 0.32;
async function bridge(w, rest) { const x0 = B.x - B.deck / 2, x1 = B.x + B.deck / 2, zm = (B.z0 + B.z1) / 2, long = B.z1 - B.z0, top = FLOOR + 2.55, p = (SPAN1 - SPAN0) / PANELS;
  w.box('concrete', B.deck, 0.3, long, B.x, B.clear + 0.01, zm);
  for (const x of [x0, x1]) { w.box('teal', 0.2, 0.42, long, x, B.clear, zm); w.box('teal', 0.2, 0.2, SPAN1 - SPAN0, x, top - 0.2, (SPAN0 + SPAN1) / 2);   // the two side trusses, leaning lattice between a low and a high chord
    for (let i = 0; i <= PANELS; i++) { const z = SPAN0 + i * p; w.box('teal', 0.13, 2.55, 0.13, x, FLOOR, z); if (i < PANELS) rod(w, 'teal', [[x, i < PANELS / 2 ? top - 0.1 : FLOOR, z], [x, i < PANELS / 2 ? FLOOR : top - 0.1, z + p]], 0.055, 6); }
    for (const y of [0.45, 0.8, 1.15]) rod(w, 'steel', [[x, FLOOR + y, SPAN0], [x, FLOOR + y, SPAN1]], 0.022, 4); }
  for (let i = 0; i <= PANELS; i++) w.box('teal', B.deck, 0.12, 0.1, B.x, top - 0.14, SPAN0 + i * p); await rest();
  for (const z of [B.z0 + 0.08, B.z1 - 0.08]) rail(w, [x0, FLOOR, z], [x1, FLOOR, z], { wears: 'teal' });
  for (const [z, e] of [[SPAN0, B.z0 + 0.4], [SPAN1, B.z1 - 0.4]]) { for (const x of [x0 + 0.5, x1 - 0.5]) { w.box('slab', 0.75, B.clear, 0.75, x, 0, z); w.box('slab', 0.5, B.clear, 0.5, x, 0, e); } w.box('slab', B.deck, 0.55, 0.8, B.x, B.clear - 0.55, z); }
  // the boards that face the cars: the word for those who come from the grid, a plain chequered one for those who look back
  for (const s of [-1, 1]) w.at(s < 0 ? x0 - 0.2 : x1 + 0.2, B.clear + 0.1, 0, s * PI / 2, () => { w.box('cream', 14, 2.3, 0.1); w.box('seat1', 14, 0.18, 0.12, 0, -0.02, 0); w.box('seat1', 14, 0.18, 0.12, 0, 2.14, 0); if (s < 0) w.brush('dark', 'START', 1.35, 0, 0.47, 0.06, { d: 0.03 });
    const black = []; for (const e of [-1, 1]) for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) { const a = e * 5.55 - 1.45 + i * 0.483, y = 0.17 + j * 0.49; black.push([[a, y, 0.062], [a + 0.483, y, 0.062], [a + 0.483, y + 0.49, 0.062], [a, y + 0.49, 0.062]]); } faces(w, 'dark', black); });
  await rest(); }
// one of its four stairs: two flights with a landing between. 0 is the foot; it goes up along +x and ends at the deck's edge
const STAIR = { run: 5.3, land: 1.3 }, REACH = STAIR.run * 2 + STAIR.land;
function bridgeStair() { const w = new Works(), { run, land } = STAIR, h = FLOOR / 2; flight(w, 18, run, h, 2.3); w.box('steel', land, 0.08, 2.4, run + land / 2, h - 0.08, 0); for (const z of [-1.15, 1.15]) { rail(w, [run, h, z], [run + land, h, z], { gap: 1.3 }); for (const x of [run + 0.1, run + land - 0.1]) w.box('steel', 0.14, h, 0.14, x, 0, z); }
  w.at(run + land, h, 0, 0, () => flight(w, 18, run, h, 2.3)); return w; }

// ---- the start gantry ----
const G = L.GANTRY, LAMPS = { gap: 1.45, y: [5.92, 6.42, 6.92, 7.42], front: -0.72, back: 0.72, r: 0.185 }, GZ = (G.z0 + G.z1) / 2;   // from the lowest: green, two reds, amber; five columns over the middle of the track
function gantry(w) { const low = G.clear + 0.35, high = low + 1.55, n = 12, step = (G.z1 - G.z0) / n;
  for (const z of [G.z0, G.z1]) { w.box('slab', 1.6, 0.4, 1, G.x, 0, z); for (const s of [-1, 1]) w.box('silver', 0.2, high - 0.3, 0.2, G.x + s * 0.5, 0.35, z); for (let i = 0; i < 5; i++) rod(w, 'silver', [[G.x - 0.5, 0.5 + i * 1.12, z], [G.x + 0.5, 1.62 + i * 1.12, z]], 0.04, 5); w.box('yellow', 1.25, 1.1, 0.25, G.x, 0.4, z); }
  for (const s of [-1, 1]) { for (const y of [low, high]) rod(w, 'silver', [[G.x + s * 0.5, y, G.z0], [G.x + s * 0.5, y, G.z1]], 0.075, 7); for (let i = 0; i < n; i++) rod(w, 'silver', [[G.x + s * 0.5, i % 2 ? high : low, G.z0 + i * step], [G.x + s * 0.5, i % 2 ? low : high, G.z0 + (i + 1) * step]], 0.04, 5); }
  for (let i = 0; i <= n; i++) for (const y of [low, high]) w.box('silver', 1, 0.07, 0.07, G.x, y - 0.035, G.z0 + i * step);
  w.box('steel', 0.7, 0.05, G.z1 - G.z0 - 0.4, G.x, low + 0.06, GZ);   // the plank the lamp fitter walks on
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) w.at(G.x + s * 0.63, 0, (i - 2) * LAMPS.gap, s * PI / 2, () => { w.box('black', 0.72, 2.12, 0.16, 0, G.clear, 0);
    LAMPS.y.forEach((y, j) => { w.put('dark', new THREE.CylinderGeometry(LAMPS.r + 0.035, LAMPS.r + 0.035, 0.26, 10, 1, true, PI / 2, PI).rotateX(PI / 2).translate(0, y, 0.2)); if (j === 0 || j === 3) w.put(j ? 'yellowgloss' : 'green', new THREE.CircleGeometry(LAMPS.r, 14).translate(0, y, 0.086)); }); }); }

const STALLS = [['bone', 'seat1', 'FOOD'], ['seat3', 'seat2', 'DRINKS'], ['ochre', 'brick', 'GRILL'], ['sky', 'yellow', 'ICE']], stallX = (i) => -79 + i * 19.7;   // each kind stands twice
const TABLES = Array.from({ length: 22 }, (_, i) => ({ x: -88 + (i % 11) * 15.4 + 5 * rnd(i, 1), y: 0, z: (i < 11 ? -62.3 : -53) + 1.6 * rnd(i, 2), yaw: (rnd(i, 3) - 0.5) * 0.9 }));

export async function near(rest) { const w = new Works(), copies = [], add = (name, one, places, lists = 1) => copies.push({ name, w: one, places, lists });
  await terraces(w, rest);
  for (const { by, sky } of seats()) { await rest(); for (const c of Object.keys(by)) if (by[c].length) { w.sky = sky; faces(w, c, by[c]); await rest(); } } w.sky = 1;
  await backAndRoof(w, rest);
  const bay = LONG / (BLOCKS * 2), trussX = Array.from({ length: BLOCKS * 2 }, (_, i) => S.x0 + (i + 0.5) * bay);
  add('stand-truss', truss(), trussX.map((x) => ({ x, y: 0, z: BACK, yaw: 0 })), 3); await rest();
  add('stand-cabin', cabin(), [-2, -1, 0, 1, 2].map((i) => ({ x: MID + i * bay, y: 0, z: -36, yaw: 0 }))); await rest();
  add('stand-front-stair', frontStair(), FRONT_STAIRS.map((x) => ({ x: x - CLIMB, y: 0, z: LAND.z + 0.68, yaw: 0 }))); await rest();
  add('stand-back-stair', backStair(), BACK_STAIRS.map((x) => ({ x, y: 0, z: S.z1 - 2.05, yaw: 0 }))); await rest();
  add('stand-aisle', aisleSteps(AISLE / 2 - 0.08), Array.from({ length: BLOCKS - 1 }, (_, k) => ({ x: aisle(k + 1), y: 0, z: S.z0, yaw: 0 }))); add('stand-end-aisle', aisleSteps(0.27), [S.x0 + 0.4, S.x1 - 0.4].map((x) => ({ x, y: 0, z: S.z0, yaw: 0 })));
  add('stand-flood', flood(), trussX.flatMap((x) => [-2.05, 2.05].map((d) => ({ x: x + d, y: S.roof - 0.4, z: EDGE - 0.1, yaw: 0 }))));
  ['seat1', 'seat3', 'yellow'].forEach((c, k) => add(`stand-flag-${k + 1}`, flag(c), [0, 1, 2, 3].filter((i) => k + i * 3 < 11).map((i) => ({ x: S.x0 + 5 + (k + i * 3) * 17, y: roofY(-24) - 0.05, z: -24, yaw: -0.5 + 0.12 * rnd(i, k) })))); await rest();
  for (let k = 0; k < STALLS.length; k++) { add(`food-stall-${k + 1}`, stall(...STALLS[k]), [k, k + 4].map((i) => ({ x: stallX(i), y: 0, z: L.FOOD.z0 - 2.4, yaw: (rnd(i, 9) - 0.5) * 0.08 }))); await rest(); }
  add('food-table', table(), TABLES); add('food-bin', bin(), Array.from({ length: 12 }, (_, i) => ({ x: -88 + i * 14.3, y: 0, z: i % 2 ? -68.6 : -46.5, yaw: 0 }))); await rest();
  // the strings: one row of posts before the stalls, one in the middle of the walk, and a string across at every other pair
  const strings = []; for (let i = 0; i < 16; i++) strings.push({ x: -90 + i * SPAN, y: 0, z: -57.5, yaw: 0 }, { x: -90 + i * SPAN, y: 0, z: -67.5, yaw: 0 }); for (let i = 1; i < 16; i += 2) strings.push({ x: -90 + i * SPAN, y: 0, z: -57.5, yaw: PI / 2 });
  add('food-bulbs', bulbs(), strings, 2); for (const z of [-57.5, -67.5]) w.cyl('teal', 0.07, 0.05, 4.5, -90 + 16 * SPAN, 0, z, { seg: 7 }); await rest();
  const posts = Array.from({ length: (FENCE.x1 - FENCE.x0) / FENCE.step }, (_, i) => ({ x: FENCE.x0 + (i + 0.5) * FENCE.step, y: 0, z: FENCE.z, yaw: 0 })); add('crowd-fence', fencePost(), posts, 3);
  for (const [y, z] of [[1.25, 0], [1.65, 0], [2.05, 0], [2.45, 0], [2.85, 0.02], [3.15, 0.26], [3.44, 0.5]]) w.box('steel', FENCE.x1 - FENCE.x0 - 3.9, 0.022, 0.022, (FENCE.x0 + FENCE.x1) / 2, y, FENCE.z + z + 0.055);
  await bridge(w, rest); add('bridge-stair', bridgeStair(), [B.z0 + 1.4, B.z1 - 1.4].flatMap((z) => [-1, 1].map((s) => ({ x: B.x + s * (B.deck / 2 + REACH), y: 0, z, yaw: s < 0 ? 0 : PI })))); await rest();
  gantry(w); await rest();
  const feet = [{ x: MID, z: (S.z0 + S.z1) / 2, w: LONG, d: DEEP }, ...BACK_STAIRS.map((x) => ({ x, z: S.z1 - 3.4, w: 7, d: 2.9 })), ...FRONT_STAIRS.map((x) => ({ x: x - 1.3, z: LAND.z + 0.68, w: 5.3, d: 1.4 })), ...STALLS.flatMap((_, k) => [k, k + 4]).map((i) => ({ x: stallX(i), z: L.FOOD.z0 - 4.1, w: 6.3, d: 3.7 })),
    { x: (FENCE.x0 + FENCE.x1) / 2, z: FENCE.z, w: FENCE.x1 - FENCE.x0, d: 0.32 }, ...[G.z0, G.z1].map((z) => ({ x: G.x, z, w: 1.6, d: 1 })), ...[-22.3, 32.3].map((z) => ({ x: B.x, z, w: B.deck + 2 * REACH, d: 3.4 }))];
  const lamps = [{ at: [-55, 14, -17], power: 9, reach: 70, colour: [1, 0.96, 0.88] }, { at: [35, 14, -17], power: 9, reach: 70, colour: [1, 0.96, 0.88] }, { at: [MID, 4.6, -63], power: 6, reach: 45, colour: [1, 0.74, 0.42] }];
  return { w, copies, lamps, paved: [], feet }; }

// from a kilometre away: the raked seats as sloping faces with the word on them, the roof over its shadow, the bridge, the gantry, a few stalls
export function far() { const w = new Works(), slope = (r) => [S.first + 0.45 + (TOP - S.first) * r / ROWS, S.z0 - 0.4 - (DEEP - 0.4) * r / ROWS];
  const patch = (x0, x1, r0, r1, off = 0) => { const [y0, z0] = slope(r0), [y1, z1] = slope(r1); return [[x0, y0 + off, z0 + off], [x1, y0 + off, z0 + off], [x1, y1 + off, z1 + off], [x0, y1 + off, z1 + off]]; };
  w.at(MID, 0, S.z0, PI / 2, () => w.side('slab', [[0, 0], [DEEP, 0], [DEEP, TOP - 0.2], [0, S.first]], LONG)); w.sky = 0.65;
  const a = aisle(FIRST), b = aisle(FIRST + WORD.length); faces(w, 'seat1', [patch(S.x0, a, 0, 22), patch(b, S.x1, 0, 22)]); faces(w, 'seat3', [patch(a, b, 0, 22)]);
  const bits = { T: [[0, 24, 14, 18], [9, 15, 0, 14]], '-': [[4, 20, 7, 11]], 1: [[9, 15, 0, 18], [3, 21, 0, 4], [4, 9, 11, 15]], 8: [[0, 6, 1, 17], [18, 24, 1, 17], [6, 18, 0, 4], [6, 18, 7, 11], [6, 18, 14, 18]], 0: [[0, 6, 1, 17], [18, 24, 1, 17], [6, 18, 0, 4], [6, 18, 14, 18]] }, cream = [];
  [...WORD].forEach((c, i) => { const x = aisle(FIRST + i) + AISLE / 2 + 3 * SEAT; for (const [c0, c1, r0, r1] of bits[c]) cream.push(patch(x + c0 * SEAT, x + c1 * SEAT, r0 + 2, r1 + 2, 0.25)); }); faces(w, 'seat2', cream); w.sky = 1;
  w.plate('tin', [[S.x0, roofY(EDGE), EDGE], [S.x1, roofY(EDGE), EDGE], [S.x1, roofY(TAIL), TAIL], [S.x0, roofY(TAIL), TAIL]], 0.25); w.box('teal', LONG, 0.7, 0.1, MID, S.roof - 0.65, EDGE + 0.1);
  for (let i = 0; i < 6; i++) w.box('rust', 0.5, 16.6, 1.8, S.x0 + 4 + i * 34.4, 0, BACK - 0.9); w.box('cream', 41, 2.5, 3.4, MID, 13.2, -37.7);
  w.box('teal', B.deck, 1.1, B.z1 - B.z0, B.x, B.clear, (B.z0 + B.z1) / 2); w.box('cream', B.deck + 0.4, 2.3, 14, B.x, B.clear + 0.1, 0); for (const z of [-22.3, 32.3]) { w.box('slab', B.deck - 0.5, B.clear, 2.2, B.x, 0, z);
    for (const s of [-1, 1]) { const x = B.x + s * B.deck / 2, e = x + s * REACH; w.plate('steel', [[x, FLOOR, z - 1.2], [x, FLOOR, z + 1.2], [e, 0.3, z + 1.2], [e, 0.3, z - 1.2]], 0.3); } }
  w.box('silver', 1, 1.6, G.z1 - G.z0, G.x, G.clear + 0.3, GZ); for (const z of [G.z0, G.z1]) w.box('silver', 1, G.clear + 0.3, 0.3, G.x, 0, z);
  for (const i of [0, 2, 3, 5, 7]) w.box(STALLS[i % 4][0], 6, 3, 3.4, stallX(i), 0, L.FOOD.z0 - 4.1); w.box('slab', FENCE.x1 - FENCE.x0, 0.9, 0.3, (FENCE.x0 + FENCE.x1) / 2, 0, FENCE.z);
  return w; }

// the start lights: five columns of red come on one by one, a second apart; they hold, longer some times than others, and all go out at once: that is the start. Then they stay dark a while
export async function live(kit) { const group = new THREE.Group(), own = [], on = []; group.name = 'circuit-start-lights'; const light = kit && kit.light;
  for (let i = 0; i < 5; i++) { const lit = TSL.uniform(0), m = new THREE.MeshBasicNodeMaterial(); m.name = 'circuit-start-lamp'; m.setupEnvironment = () => null; const c = TSL.vec3(1, 0.05, 0.02).mul(lit.mul(6).add(0.04)); m.colorNode = light && light.fog ? light.fog(c, TSL.positionWorld) : c;
    const p = [], z = (i - 2) * LAMPS.gap, seg = 18; for (const s of [-1, 1]) for (const y of [LAMPS.y[1], LAMPS.y[2]]) { const x = G.x + s * 0.722, at = (k) => [x, y + LAMPS.r * Math.sin(k / seg * 2 * PI), z - s * LAMPS.r * Math.cos(k / seg * 2 * PI)]; for (let k = 0; k < seg; k++) p.push(x, y, z, ...at(k), ...at(k + 1)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.computeVertexNormals(); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, m); mesh.name = `circuit-start-lamp-${i + 1}`; mesh.userData.noShadow = true; group.add(mesh); own.push(g, m); on.push(lit); }
  let t = -2, hold = 2, round = 0;   // t: seconds since the first column came on
  return { group, own, tick(dt) { t += Math.min(dt || 0, 0.25); if (t > 4 + hold + 7) { t = 0; round++; hold = 1.2 + 2.2 * rnd(round, 4); } const run = t >= 0 && t < 4 + hold; on.forEach((u, i) => { u.value = run && t >= i ? 1 : 0; }); } }; }
