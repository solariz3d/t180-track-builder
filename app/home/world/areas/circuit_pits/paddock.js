// app/home/world/areas/circuit_pits/paddock.js: THE GROUND OF THE WHOLE PLACE AND THE PADDOCK behind the garages (layout.js says where; index.js sets it down).
// The ground: one level pad of raked gravel with every floor laid on it (the straight, the pit lane, the garages' slab, the paddock's old tar, the walks and the plaza),
// and a bank round it that runs down into the desert, so the place stands level whatever the land does under it.
// The paddock, from the garages back: an apron, a row of lorries parked nose out, a road, awnings, a second road, a row of sheds (two containers of tyres, an open
// shed for checking cars, club garages, a cafe upstairs), then loose gravel with trailers and vans left on it, and a fence. At its upstream end the medical centre with
// its pad for a helicopter, and the fuel behind a wall, away from people. A giant screen stands at the back and faces the hill. Masts light it all by night.
import { Works } from './hands.js';
import * as L from './layout.js';
import { put, mark, prints, under, rnd as chances } from '../../props/index.js';
import { tufts } from '../../props/tufts.js';
import { bays, gear, pile } from './made.js';

const PI = Math.PI, P = L.PADDOCK, T = L.TRACK, U = L.TUNNEL, UA = U.x - U.w / 2 - 0.5, UB = U.x + U.w / 2 + 0.5, G = L.WAYS;   // UA to UB: the tunnel's ramps with their two walls
const rnd = (seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
// a floor: a slab whose top is the level of the place
const floor = (w, s, x0, x1, z0, z1, top = L.FLOOR, t = 0.4) => w.box(s, x1 - x0, t, z1 - z0, (x0 + x1) / 2, top - t, (z0 + z1) / 2);
// a word on a wall that looks to -z: made in a frame turned round, or it would read backwards
const word = (w, s, text, h, x, y, z, o) => w.at(x, y, z, PI, () => w.brush(s, text, h, 0, 0, 0, o));
// the floors, none over another: [what it wears, x0, x1, z0, z1]
const FLOORS = [
  [null, L.PAD.x0, L.PAD.x1, -T.half, T.half],                                          // the straight: the race circuit's own tar lies here (../circuit/), at this level
  ['concrete', T.x0, T.x1, T.half, L.VERGE.in], ['concrete', T.x0, T.x1, L.VERGE.out, -T.half],   // its two verges, flush
  ['slab', L.LANE.x0, L.LANE.x1, L.VERGE.in, L.LANE.z0],                                  // under the pit wall and its platform
  ['tar', L.LANE.x0, L.LANE.x1, L.LANE.z0, L.LANE.z1],                                    // the pit lane
  ['slab', L.PITS.x0 - 6, 110, L.PITS.z0, L.PITS.back],                                   // the garages' floor and the tower's foot
  ['tar', P.x0, UA, L.PITS.z0, U.z1], ['tar', UB, L.PITS.x0 - 6, L.PITS.z0, L.PITS.back], ['tar', 110, L.LANE.x1, L.PITS.z0, L.PITS.back],   // the paving comes round both ends of the building, and leaves the tunnel's ramp open
  ['tar', UB, P.x1, L.PITS.back, U.z1], ['tar', P.x0, P.x1, U.z1, P.paved],               // the paddock's hard paving, 74 m of it
  ['tar', T.x0, T.x1, -21.5, L.VERGE.out],                                                // the front walk and the outer service road
  ['slab', L.PLAZA.x0, L.PLAZA.x1, L.WALK.z1, -21.5],                                     // under the stand and the walk behind it
  ['concrete', L.PLAZA.x0, L.PLAZA.x1, L.PLAZA.z1, L.WALK.z1],                            // the food row and the plaza
  ['tar', UA, UB, L.PAD.z0, U.in],                                                        // the lorries' way in, down to the tunnel's ramp
  ['tar', G.gate - G.half, G.gate + G.half, L.PAD.z0, G.lane[0]], ['tar', UB, G.x1, ...G.lane], ['tar', -G.court, G.court, G.lane[1], L.PLAZA.z1],   // the main gate's, the lane along the front, and where one is set down at the gate
];
const RAMPS = [[UA, UB, U.in, U.low], [UA, UB, U.z0, U.z1]];
const WHOLE = FLOORS.length;   // so many are whole floors; what follows is the paving's broken edge, which nobody sees from afar
// where the paving ends it breaks up: lengths of old tar run out into the gravel, each as far as it has lasted, no kerb and no straight edge
{ const r = rnd(7); for (let x = P.x0; x < P.x1 - 1;) { const wd = Math.min(P.x1 - x, 9 + r() * 24), dp = r() < 0.3 ? 0 : 2 + r() * 15; if (dp) FLOORS.push(['tar', x, x + wd, P.paved, P.paved + dp]); x += wd; } }
// what is left of rectangles [x0, x1, z0, z1] when another is cut out of them
const minus = (rects, [x0, x1, z0, z1]) => rects.flatMap(([a, b, c, d]) => (x1 <= a || x0 >= b || z1 <= c || z0 >= d ? [[a, b, c, d]]
  : [[a, b, c, Math.max(c, z0)], [a, b, Math.min(d, z1), d], [a, Math.max(a, x0), Math.max(c, z0), Math.min(d, z1)], [Math.min(b, x1), b, Math.max(c, z0), Math.min(d, z1)]].filter(([p, q, s, t]) => q - p > 1e-6 && t - s > 1e-6)));
function ground(w, far) {
  // every floor's top is the one level, and no floor lies on another (two floors a few centimetres apart flicker from across the place). The pad's raked gravel is
  // whatever of it the floors and the tunnel's two ramps leave. From afar: the whole floors only, each as its upper face, and the ramps paved over
  const A = L.PAD, floors = far ? [...FLOORS.slice(0, WHOLE), ...RAMPS.map((r) => ['tar', ...r])] : FLOORS, bare = [...floors.map(([, ...r]) => r), ...RAMPS].reduce(minus, [[A.x0, A.x1, A.z0, A.z1]]);
  const lay = far ? (s, x0, x1, z0, z1) => w.face(s, [[x0, 0, z0], [x0, 0, z1], [x1, 0, z1], [x1, 0, z0]]) : (s, ...r) => floor(w, s, ...r);
  for (const r of bare) lay('gravel', ...r); for (const [s, ...r] of floors) if (s) lay(s, ...r);
  // the bank: from the pad's edge down into the land, one in five
  const out = 55, drop = 11, y = -0.04, c = [[A.x0, A.z0], [A.x1, A.z0], [A.x1, A.z1], [A.x0, A.z1]], o = [[A.x0 - out, A.z0 - out], [A.x1 + out, A.z0 - out], [A.x1 + out, A.z1 + out], [A.x0 - out, A.z1 + out]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; w.plate('gravel', [[c[i][0], y, c[i][1]], [c[j][0], y, c[j][1]], [o[j][0], y - drop, o[j][1]], [o[i][0], y - drop, o[i][1]]], 0.3); }
}
// the tunnel: lorries, and whoever comes in by the lorry gate, reach the paddock under the track, and from there the pit lane and the track. On each side an open ramp between two walls, with a bar over
// its top that tells a lorry its height; between the two mouths a concrete box 49 m long under the front walk, the track and the lane. (The land has to be dug for it, layout.js TUNNEL.)
function tunnel(w) { const a = U.w / 2, top = 1.1; w.at(U.x, 0, 0, 0, () => {
  for (const [foot, up, out] of [[U.z0, U.z1, 1], [U.low, U.in, -1]]) {   // each ramp: from its mouth to its top, and the way out of it
    w.plate('tar', [[-a, 0, up], [a, 0, up], [a, -U.deep, foot], [-a, -U.deep, foot]], 0.3);
    for (const s of [-1, 1]) { w.side('slab', [[foot, -U.deep - 0.3], [up, -0.3], [up, top], [foot, top]], 0.5, s * (a + 0.25), 0, 0, { ry: -PI / 2 }); w.box('yellow', 0.52, 0.1, Math.abs(up - foot), s * (a + 0.25), top, (foot + up) / 2); }
    w.box('slab', U.w + 1, top + U.deep - U.clear, 0.6, 0, U.clear - U.deep, foot - out * 0.28);   // the wall over the mouth
    for (const s of [-1, 1]) w.box('yellow', 0.3, 5.4, 0.3, s * (a + 0.9), 0, up + out * 3); w.box('yellow', U.w + 2.1, 0.5, 0.2, 0, 4.9, up + out * 3); w.at(0, 0, up + out * 3.11, out > 0 ? 0 : PI, () => w.brush('black', '4.5 M', 0.34, 0, 4.98, 0, { t: 0.06 })); }
  // under the track: floor, walls and roof in lengths, each with less of the sky the further in it lies; a low kerb, a pale band and two rows of lamps, which burn day and night
  const n = 7, long = (U.z0 - U.low) / n; for (let i = 0; i < n; i++) { const z = U.low + (i + 0.5) * long, y = -U.deep, roof = U.clear - U.deep; w.sky = [0.75, 0.66, 0.6, 0.58, 0.6, 0.66, 0.75][i];
    w.box('tar', U.w, 0.3, long, 0, y - 0.3, z); w.box('slab', U.w + 1, -roof - 0.42, long, 0, roof, z);
    for (const s of [-1, 1]) { w.box('slab', 0.5, U.clear + 0.3, long, s * (a + 0.25), y - 0.3, z); w.box('concrete', 0.5, 0.22, long, s * (a - 0.25), y, z); w.box('cream', 0.03, 0.9, long, s * (a - 0.015), y + 0.9, z); w.box('tunnel', 0.24, 0.07, 3.2, s * 2.6, roof - 0.07, z); }
    w.box('white', 0.14, 0.012, 3, 0, y, z); } w.sky = 1; }); }
// the lorry gate, at the top of the ramp on the stand's side: a hut, a red and white arm that stands open, and the words that lead from there to the track
function lorryGate(w) { const z = G.hut, x = UA - 2.6; w.box('bone', 2.6, 2.7, 3.2, x, 0, z); w.box('teal', 2.64, 0.4, 3.24, x, 2.3, z); w.box('tin', 3.4, 0.15, 4, x, 2.7, z); w.box('glass', 0.06, 1, 2, x + 1.33, 1.15, z);
  w.box('dark', 0.4, 1.1, 0.4, UA - 0.5, 0, z - 3); for (let i = 0; i < 6; i++) w.tube(i % 2 ? 'white' : 'red', [[UA - 0.5 + i * 0.22, 0.95 + i, z - 3], [UA - 0.5 + (i + 1) * 0.22, 1.95 + i, z - 3]], 0.06, 6);
  for (const [text, px, pz, toward, h] of [['PITS', U.x, z + 8, PI / 2, 1.8], ['TRACK', -262, 88.5, 0, 1.5], ['TRACK', -236, 62, -PI / 2, 1.5]]) w.flat(px, L.PAINT_Y, pz, toward, () => w.brush('white', text, h, 0, -h / 2, 0.006, { t: 0.24 })); }

// four tyres on top of each other, for who has only these hands
export function tyres() { const w = new Works(); for (let i = 0; i < 4; i++) { w.cyl('tyre', 0.33, 0.33, 0.25, (i % 2) * 0.03, i * 0.26, (i % 3) * 0.02, { seg: 10 }); } return w; }
// a mast: a steel pole 22 m high on a block, two banks of lamps back to back at its head
function mast() { const w = new Works(); w.box('slab', 1.4, 0.6, 1.4, 0, 0, 0); w.cyl('steel', 0.3, 0.14, 21.4, 0, 0.6, 0, { seg: 8 }); w.box('steel', 3.4, 0.12, 0.12, 0, 21.2, 0); w.box('steel', 3.4, 0.12, 0.12, 0, 22.3, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { w.box('dark', 0.7, 0.5, 0.3, -1.2 + i * 0.8, 21.3 + (i % 2) * 0.62, s * 0.28, { rx: s * 0.5 }); w.box('flood', 0.56, 0.38, 0.04, -1.2 + i * 0.8, 21.28 + (i % 2) * 0.62, s * 0.47, { rx: s * 0.5 }); } return w; }
// a car trailer, left on the loose gravel
function trailer() { const w = new Works(); w.box('silver', 2.1, 0.12, 4.6, 0, 0.5, 0); w.box('silver', 0.08, 0.08, 1.7, 0, 0.5, 3.1); for (const x of [-1.12, 1.12]) { w.cyl('tyre', 0.3, 0.3, 0.2, x, 0.3, -0.4, { axis: 'x', seg: 8 }); w.box('dark', 0.06, 0.3, 4.6, x * 0.94, 0.62, 0); } return w; }
// a post of the back fence, with the rails it carries to the next one, 6 m on
function fencePost() { const w = new Works(); w.cyl('steel', 0.045, 0.045, 2.6, 0, 0, 0, { seg: 6 }); for (const y of [0.4, 1.4, 2.4]) w.box('steel', 6, 0.03, 0.03, 3, y, 0); return w; }

function sheds(w, t) { const z0 = P.sheds[0], z1 = P.sheds[1];
  // two containers of tyres, doors to the road
  for (const [x, z, turn, paint] of [[-150, 3, 0, 'tin'], [-150, 6.2, PI, 'sky'], [-136.5, 4.4, 0.06, 'enamel']]) { gear(t, 'container', { x, z: z0 + z, turn, paint }); under(t, x, z0 + z, turn, 12.2, 2.44); }
  // the shed where cars are checked: a tin roof on posts, open on all sides, a low ramp under it
  w.at(-92, 0, (z0 + z1) / 2, 0, () => { for (const x of [-12, -4, 4, 12]) for (const z of [-7, 7]) w.box('steel', 0.2, 4.6, 0.2, x, 0, z); w.plate('tin', [[-13, 4.6, -8], [-13, 5.5, 0], [13, 5.5, 0], [13, 4.6, -8]], 0.06); w.plate('tin', [[-13, 5.5, 0], [-13, 4.6, 8], [13, 4.6, 8], [13, 5.5, 0]], 0.06);
    w.sky = 0.4; w.box('yellow', 4.6, 0.18, 2.2, 0, 0, 0); w.box('grey', 1.6, 0.9, 0.7, -9, 0, 4); w.box('dark', 7.4, 1.4, 0.06, 0, 3.15, -7.05); word(w, 'white', 'CHECKS', 0.9, 0, 3.4, -7.12); w.sky = 1; });
  // the club garages: a low row under one tin roof, nine doors to the road, one of them up
  w.at(-12, 0, z0 + 8, 0, () => { w.box('bone', 63, 3.2, 14, 0, 0, 0); w.box('tin', 64, 0.25, 15.4, 0, 3.2, 0); for (let i = 0; i < 9; i++) { const x = -28 + i * 7, up = i === 5; if (up) { w.box('black', 5.2, 2.6, 0.04, x, 0, -7.01); w.box('pale', 5.2, 0.3, 0.3, x, 2.6, -7.0); } else t.at(-12, 0, z0 + 8, 0, () => bays(t, 'shutter', { x, z: -7.04, size: [0.866, 0.69, 1], paint: i % 3 ? 'enamel' : 'tin' })); word(w, 'dark', String(i + 1), 0.5, x, 2.78, -7.03, { t: 0.09 }); } });
  // the cafe: a room upstairs with a long window to the hill, an outside stair, a terrace
  w.at(46, 0, z0 + 8.5, 0, () => { w.box('cream', 16, 3.0, 13, 0, 0, 0); w.box('white', 16.6, 3.1, 13.6, 0, 3.0, 0); w.box('tin', 18, 0.2, 15, 0, 6.1, 0); w.box('glass', 14.5, 1.6, 0.06, 0, 3.9, 6.83); w.box('glass', 14.5, 1.6, 0.06, 0, 3.9, -6.83);
    w.box('slab', 16.6, 0.2, 3.2, 0, 2.9, 8.4); for (const x of [-8, -4, 0, 4, 8]) w.box('steel', 0.06, 1.05, 0.06, x, 3.1, 9.9); w.box('steel', 16.2, 0.05, 0.05, 0, 4.1, 9.9); for (let i = 0; i < 12; i++) w.box('slab', 1.2, 0.16, 0.3, -9.2, i * 0.25, 6.2 - i * 0.3);
    word(w, 'rust', 'CAFE', 1.1, 0, 5.6, -6.86, { t: 0.2 }); }); }

function medical(w) { const M = L.MEDICAL, H = L.HELIPAD;
  w.at(M.x, 0, M.z, 0, () => { w.box('white', M.w, 3.6, M.d, 0, 0, 0); w.box('green', M.w + 0.04, 0.5, M.d + 0.04, 0, 2.5, 0); w.box('tin', M.w + 1, 0.2, M.d + 1, 0, 3.6, 0); w.box('glass', 9, 1.2, 0.06, -4, 1.1, -M.d / 2 - 0.03); w.box('pale', 3, 2.6, 0.08, 8, 0, -M.d / 2 - 0.04);
    word(w, 'green', 'MEDICAL', 0.8, -2, 3.17, -M.d / 2 - 0.05, { t: 0.15 }); w.box('white', 5.6, 2.3, 2.2, 15.5, 0, -4.4); w.box('redgloss', 5.62, 0.3, 2.22, 15.5, 1.3, -4.4); });   // and its ambulance beside it
  w.cyl('concrete', H.r, H.r, 0.12, H.x, 0, H.z, { seg: 40 }); w.ring('yellow', H.r - 1.2, 0.2, H.x, 0.13, H.z, { rx: PI / 2, seg: 48 });
  w.flat(H.x, 0.13, H.z, -PI / 2, () => w.brush('white', 'H', 7, 0, -3.5, 0.006, { t: 1.0 })); w.cyl('steel', 0.06, 0.04, 6, H.x - 17, 0, H.z + 9, { seg: 6 }); w.cyl('orange', 0.32, 0.12, 1.7, H.x - 16.1, 5.9, H.z + 9, { axis: 'x', seg: 8 }); }

function fuel(w, t) { const F = L.FUEL; w.at(F.x, 0, F.z, 0, () => {
  for (const [x, z, wd, dp] of [[0, -4.2, 15, 0.25], [0, 4.2, 15, 0.25], [-7.4, 0, 0.25, 8.4], [7.4, 0, 0.25, 8.4]]) w.box('slab', wd, 0.9, dp, x, 0, z);   // the wall round the tanks
  for (const z of [-1.9, 1.9]) { w.cyl('white', 1.25, 1.25, 9, 0, 1.75, z, { axis: 'x', seg: 14 }); w.cyl('red', 1.27, 1.27, 0.6, 2.2, 1.75, z, { axis: 'x', seg: 14 }); for (const x of [-3, 3]) w.box('slab', 0.5, 0.6, 2.2, x, 0, z); }
  for (const x of [-3, 3]) for (const z of [9, 14]) w.box('steel', 0.16, 4.2, 0.16, x, 0, z); w.box('white', 8, 0.35, 7, 0, 4.2, 11.5); w.box('red', 8.04, 0.12, 7.04, 0, 4.3, 11.5);                               // a roof over two pumps
  for (const x of [-1.2, 1.2]) { w.box('slab', 1.6, 0.15, 0.9, x, 0, 11.5); put(t, 'pump', F.x + x, F.z + 11.5, 0, { y: 0.15, paint: 'red' }); }
  w.brush('white', 'FUEL', 0.9, 0, 4.36 + 0.5, 15.04, { t: 0.17 }); w.box('red', 8.04, 1.3, 0.06, 0, 4.3, 15.0); }); }

// the giant screen at the back, for the people on the hill: dark glass by day, alight by night
function screen(w) { const S = L.SCREEN; w.at(S.x, 0, S.z, 0, () => { for (const x of [-S.w / 2 + 2, 0, S.w / 2 - 2]) { w.box('steel', 0.4, 4 + S.h, 0.4, x, 0, -1.2); w.tube('steel', [[x, 0, -4.5], [x, 4 + S.h * 0.7, -1.2]], 0.1, 6); }
  w.box('dark', S.w, S.h, 0.5, 0, 4, -0.7); w.box('screen', S.w - 0.8, S.h - 0.8, 0.04, 0, 4.4, -0.43); }); }

// a parked car: a low body, a glass house, a roof. Nobody's make: four boxes
function car(body) { const w = new Works(); w.box('blackgloss', 1.66, 0.3, 4.0, 0, 0.16, 0); w.box(body, 1.76, 0.5, 4.3, 0, 0.4, 0); w.box('glasspane', 1.5, 0.44, 2.1, 0, 0.9, -0.3); w.box(body, 1.46, 0.05, 1.8, 0, 1.34, -0.3); return w; }
// a sail for shade on four posts, two high and two low
function sail() { const w = new Works(), a = 5.5; for (const [x, z, h] of [[-a, -a, 6], [a, -a, 4.3], [a, a, 6], [-a, a, 4.3]]) w.cyl('steel', 0.09, 0.07, h, x, 0, z, { seg: 6 }); w.plate('canvas', [[-a, 5.9, -a], [-a, 4.2, a], [a, 5.9, a], [a, 4.2, -a]], 0.03); return w; }   // in this order it folds along its high corners above and its low ones beneath; the other way its underside stood over its top, and one saw through it from below
// a flag on its pole
function flag(colour) { const w = new Works(); w.cyl('white', 0.08, 0.05, 10, 0, 0, 0, { seg: 6 }); w.box(colour, 1.9, 1.15, 0.02, 1.0, 8.7, 0); return w; }
// the plaza behind the stand: the main gate at its far edge, where people come in from the road and the car parks
function plaza(w) { w.at(0, 0, L.PLAZA.z1 + 5, 0, () => { w.box('bone', 22, 3.2, 6, 0, 0, 0); w.box('teal', 22.04, 0.62, 6.04, 0, 2.6, 0); w.box('tin', 34, 0.3, 11, 0, 3.7, 0); for (const x of [-15.5, 15.5]) for (const z of [-4.5, 4.5]) w.box('steel', 0.25, 3.7, 0.25, x, 0, z);
  for (let i = -3; i <= 3; i++) w.box(i % 2 ? 'dark' : 'rust', 1.6, 2.2, 0.1, i * 3, 0, -3.06); word(w, 'white', 'MAIN GATE', 0.42, 0, 2.69, -3.05, { t: 0.08 }); w.brush('white', 'WAY OUT', 0.42, 0, 2.69, 3.05, { t: 0.08 }); }); }

// what is left on the paddock's tar: tracks in to the lorries and awnings, oil under what stands, grass along the fence and at the foot of the sheds
function worn(t, lorries, tents) { const r = chances(984), spots = [];
  for (const q of lorries) { prints(t, [[q.x - 9 - 4 * r(), 89.4], [q.x - 4, 88.2], [q.x, 84.5], [q.x, 80]], 0.9); for (let k = 0; k < 2; k++) mark(t, r() < 0.6 ? 'oil' : 'drips', q.x + (r() - 0.5) * 1.6, 77 + r() * 6, 0.9 + 1.4 * r(), r() * 6.28, 0.6 + 0.4 * r()); }
  for (const q of tents) for (let k = 0; k < 2; k++) mark(t, r() < 0.5 ? 'oil' : 'drips', q.x + (r() - 0.5) * 6, q.z + (r() - 0.5) * 9, 0.7 + 1.5 * r(), r() * 6.28, 0.5 + 0.5 * r());
  for (const z of [87.6, 90.2, 116.4, 118.8]) prints(t, Array.from({ length: 12 }, (_, i) => [-230 + i * 27, z + (r() - 0.5) * 1.6]), 0.55); for (let k = 0; k < 40; k++) mark(t, r() < 0.5 ? 'oil' : 'drips', -210 + r() * 300, 53 + r() * 8, 0.6 + 1.4 * r() ** 2, r() * 6.28, 0.4 + 0.5 * r());
  for (let i = 0; i < 110; i++) spots.push([P.x0 + r() * (P.x1 - P.x0), P.fence - 0.5 + r()]); for (const [x, wide, z, deep] of [[-150, 13, 124.5, 6], [-136.5, 13, 126, 3], [-12, 63, 129.5, 14], [46, 16.6, 130, 13.6], [L.FUEL.x, 15, L.FUEL.z, 8.6], [L.MEDICAL.x, L.MEDICAL.w, L.MEDICAL.z, L.MEDICAL.d]]) for (let i = 0; i < wide * 0.6; i++) { const q = r() < 0.5 ? -1 : 1; if (z === 129.5 && q < 0) continue; spots.push([x + (r() - 0.5) * wide, z + q * (deep / 2 + 0.05 + 0.15 * r())]); }
  tufts(t, () => 0, spots, r); }

export async function near(rest, t) {
  const w = new Works(), copies = [], r = rnd(31), feet = [];
  ground(w, false); await rest(); sheds(w, t); await rest(); medical(w); fuel(w, t); screen(w); tunnel(w); lorryGate(w); plaza(w); await rest();
  // behind the stand: sails for shade, a row of flags, benches. And cars in the two parks of raked dirt either side of the plaza, most of them near the gate, no bays marked
  copies.push({ name: 'sail', w: sail(), places: [-140, -95, -50, 50, 95, 140].map((x, i) => ({ x, y: 0, z: -104 - (i % 2) * 9, yaw: (i % 3) * 0.5 })) });
  ['red', 'yellow', 'teal'].forEach((c, k) => copies.push({ name: `flag-${k + 1}`, w: flag(c), places: Array.from({ length: 16 }, (_, i) => -150 + i * 20).filter((x, i) => i % 3 === k && Math.abs(x) > 22).map((x) => ({ x, y: 0, z: L.PLAZA.z1 + 16, yaw: 0 })) }));
  for (let i = 0; i < 22; i++) { const x = -150 + i * 14 + (i % 2) * 3, z = -92 - (i % 3) * 13; put(t, 'bench', x, z, (i % 2) * PI / 2, { y: 0, paint: ['green', 'teal', 'red'][i % 3] }); if (i % 3 === 0) put(t, 'bin', x + 1.5, z + 0.3, 0.4, { y: 0, paint: 'green' }); }
  const parked = [[], [], [], []]; for (const [x0, x1, gate] of [[-505, -192, -192], [172, 470, 172]]) for (let z = -34; z > -150; z -= 16.6) for (const [dz, yaw] of [[0, 0], [-5.4, PI]]) for (let x = x0; x < x1; x += 2.7) {
    if (r() > 0.55 * Math.exp(-Math.abs(x - gate) / 75) + 0.03) continue; parked[Math.floor(r() * 4)].push({ x: x + (r() - 0.5) * 0.3, y: 0, z: z + dz + (r() - 0.5) * 0.4, yaw: yaw + (r() - 0.5) * 0.05 }); }
  // none where the lorries' way in runs through the west park
  parked.forEach((list, k) => { parked[k] = list.filter((q) => q.x < UA - 5 || q.x > UB + 3); });
  ['whitegloss', 'redgloss', 'bluegloss', 'blackgloss'].forEach((c, k) => { if (parked[k].length) copies.push({ name: `car-${k + 1}`, w: car(c), places: parked[k], lists: 2 }); }); await rest();
  // the lorries: one opposite every second garage or so, noses to the road; an awning across the road from most of them
  const rows = [], tents = [], zl = (P.lorries[0] + P.lorries[1]) / 2 + 0.8, zt = (P.awnings[0] + P.awnings[1]) / 2, PAINTS = ['teal', 'cream', 'red', 'mustard', 'sky', 'orange'], CLOTH = ['cream', 'enamel', 'sky', 'mustard'];
  for (let i = 0, x = L.PITS.x0 + 6; x < L.PITS.x1 - 20; x += 14, i++) { if (r() < 0.22) continue; const k = Math.floor(r() * 3), q = { x: x + (r() - 0.5) * 1.2, z: zl + (r() - 0.5) * 1.4, turn: (r() - 0.5) * 0.03 }; rows.push(q);
    put(t, 'rig', q.x, q.z, q.turn, { y: 0, cab: k ? 'flat' : 'long', load: 'box', paint: PAINTS[(i * 5 + k) % 6], seed: i }); under(t, q.x, q.z, q.turn, 2.5, 17); if (r() < 0.72) tents.push({ x: x + 6.5, z: zt + (r() - 0.5) * 2 }); if (i % 4 === 3) await rest(); }
  // a team's yard under each awning: a bench of tools, a chest, wheels, what they sit on
  tents.forEach((q, i) => t.at(q.x, 0, q.z, 0, () => { gear(t, 'awning', { paint: CLOTH[i % 4] }); gear(t, 'chest', { x: 3.9, z: -5.4, turn: -0.2, paint: ['redgloss', 'sky', 'mustard'][i % 3] }); gear(t, 'workbench', { x: -2.6, z: -6, turn: 0.04 }); pile(t, 4.2, 5.2, 4, r); pile(t, 3.4, 5.4, 3, r); if (i % 2) gear(t, 'jack', { x: 0.6, z: -1.5, turn: 5 * r() }); if (i % 3 === 0) gear(t, 'sheeted', { x: -0.3, z: 1.2, turn: 0.05, paint: CLOTH[(i + 1) % 4] }); put(t, 'barrel', -4.2, 5.6, 0, { y: 0, paint: 'mustard' }); put(t, 'case', -4.1, 3.9, 0.3, { y: 0 }); })); await rest();
  // wheels in piles: behind the garages, by the lorries, at the tyre store
  for (let x = L.PITS.x0 + 4; x < L.PITS.x1 - 30; x += 7) { if (r() < 0.45) continue; const n = 1 + Math.floor(r() * 4), z = P.apron[0] + 1.2 + r() * 2.5; for (let k = 0; k < n; k++) pile(t, x + k * 0.72, z + 0.2 * r(), 2 + Math.floor(3 * r()), r); if (r() < 0.4) put(t, 'pallet', x + n * 0.72 + 0.6, z, r(), { y: 0 }); if (r() < 0.4) put(t, 'barrel', x - 0.9, z + 0.3, 0, { y: 0, paint: ['sky', 'mustard', 'red'][Math.floor(3 * r())] }); }
  for (let k = 0; k < 14; k++) pile(t, -158 + (k % 7) * 0.75, P.sheds[0] - 1.2 - Math.floor(k / 7) * 0.75, 4 + (k % 3), r); worn(t, rows, tents); await rest();
  copies.push({ name: 'mast', w: mast(), places: L.MASTS.map(([x, z]) => ({ x, y: 0, z, yaw: 0 })), lists: 2 }); await rest();
  // left on the loose gravel: vans and trailers, at whatever angle they were parked
  const loose = (n, x0, x1) => Array.from({ length: n }, () => ({ x: x0 + r() * (x1 - x0), y: 0, z: P.sheds[1] + 10 + r() * (P.gravel - P.sheds[1] - 22), yaw: r() * 6.28 }));
  for (const [i, q] of loose(7, -330, 150).entries()) put(t, 'car', q.x, q.z, q.yaw, { y: 0, kind: i % 3 ? 'pickup' : 'saloon', bonnet: 'shut', paint: ['cream', 'sky', 'mustard', 'teal', 'coral'][i % 5], seed: 40 + i }); copies.push({ name: 'trailer', w: trailer(), places: loose(5, -300, 160) });
  const posts = []; for (let x = P.x0; x < P.x1; x += 6) posts.push({ x, y: 0, z: P.fence, yaw: 0 }); copies.push({ name: 'fence', w: fencePost(), places: posts, lists: 3 });
  feet.push({ x: (L.PAD.x0 + L.PAD.x1) / 2, z: (L.PAD.z0 + L.PAD.z1) / 2, w: L.PAD.x1 - L.PAD.x0 + 110, d: L.PAD.z1 - L.PAD.z0 + 110 });
  return { w, copies, lamps: [], paved: [], feet };
}

// from a kilometre off: the pad with its floors and its bank, the sheds as three blocks, the screen
export function far() { const w = new Works(), z0 = P.sheds[0]; ground(w, true);
  w.box('bone', 63, 3.4, 14, -12, 0, z0 + 8); w.box('white', 16.6, 6.2, 13.6, 46, 0, z0 + 8.5); w.box('tin', 26, 5.2, 16, -92, 0, z0 + 10); w.box('white', L.MEDICAL.w, 3.7, L.MEDICAL.d, L.MEDICAL.x, 0, L.MEDICAL.z);
  w.box('bone', 250, 4, 5, (L.PITS.x0 + L.PITS.x1) / 2 - 12, 0, (P.lorries[0] + P.lorries[1]) / 2);   // the row of lorries, as one pale bar
  w.box('dark', L.SCREEN.w, L.SCREEN.h, 0.5, L.SCREEN.x, 4, L.SCREEN.z - 0.7); w.box('screen', L.SCREEN.w - 0.8, L.SCREEN.h - 0.8, 0.04, L.SCREEN.x, 4.4, L.SCREEN.z - 0.43); return w; }
