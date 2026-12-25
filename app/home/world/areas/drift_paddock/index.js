// app/home/world/areas/drift_paddock/index.js: THE DRIFT TRACK'S PADDOCK, 50 by 28 m of old tar at the foot of the east climb's rock: six garages with a glass clubhouse and its terrace over three of them, a timing tower, a
// tyre shop, parking for 28 (15 of them under a shade of panels), a gate to the way in and one to the track. Made in code with the race circuit's hands (../circuit_pits/hands.js). What build() is given and returns: ../index.js.
//
// THE FRAME: own +x and +z are the map's, y 0 is the level the land is cut to. The rock stands behind the garages, at +z; the doors look to -z, over the parking, at the road to the climb; the track passes the end at -x.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { Works, dress } from '../circuit_pits/hands.js';
import { tyres } from '../circuit_pits/paddock.js';

const PI = Math.PI, UP = 0.08, REACH = 2600;   // m: the tar's top over the level; past REACH nothing of the place is drawn
const PAD = [-20.5, 28.6, -14, 14], SHOP = 6.4, BACK = 13.6;   // x0, x1, z0, z1; where the garages' doors stand, and their back wall
const BAYS = [[15, -12, -13.6], [13, -9, -2.9]], BAY = 2.7, DEEP = 4.8;   // [how many, from x, from z]
const MASTS = [[-13.6, -13.4], [28.2, -5.6], [-14.6, 4.6]];
const word = (w, s, text, h, x, y, z, o) => w.at(x, y, z, PI, () => w.brush(s, text, h, 0, 0, 0, o));   // on a wall that looks to -z

// a sheet of panels leaning south: glass on top, a pale back, seams. low, high: its two edges' heights, at z0 and z1
function sheet(w, x0, x1, z0, z1, low, high, cells) { w.plate('glasspane', [[x0, low, z0], [x0, high, z1], [x1, high, z1], [x1, low, z0]], 0.07, 'grey'); const t = 0.03; for (let k = 0; k <= cells; k++) { const x = x0 + t + k * (x1 - x0 - 2 * t) / cells; w.plate('silver', [[x - t, low + 0.012, z0], [x - t, high + 0.012, z1], [x + t, high + 0.012, z1], [x + t, low + 0.012, z0]], 0.02); }
  for (const f of [0.02, 0.5, 0.98]) { const z = z0 + (z1 - z0) * f, y = low + (high - low) * f + 0.012; w.box('silver', x1 - x0, 0.02, 0.06, (x0 + x1) / 2, y, z); } }
// the bars of a room of glass w by d, h high, standing round its middle: by day they give it a scale, by night the room is not one white face
export function bars(w, x, y, z, wide, h, deep, step = 1.6) { for (const [long, off, turn] of [[wide, deep / 2, 0], [deep, wide / 2, PI / 2]]) { const n = Math.round(long / step); for (const s of [-1, 1]) w.at(x, y, z, turn, () => { for (let k = 0; k <= n; k++) w.box('dark', 0.09, h, 0.09, -long / 2 + k * long / n, 0, s * off); w.box('dark', long, 0.08, 0.09, 0, h * 0.36, s * off); }); } }
const shade = (w) => { sheet(w, -12.4, 28.5, -14, -8.6, 2.75, 3.7, 20); };

function buildings(w) {
  // the garages under one flat roof that comes out over the doors; one of them stands open
  w.box('bone', 33, 4.2, BACK - SHOP, 2.5, 0, (SHOP + BACK) / 2); w.box('white', 34, 0.3, BACK - SHOP + 2, 2.5, 4.2, (SHOP + BACK) / 2 - 1); w.box('teal', 33.04, 0.6, 0.06, 2.5, 3.6, SHOP - 0.03);
  for (let k = 0; k < 6; k++) { const x = -11.25 + 5.5 * k, open = k === 4; w.box(open ? 'black' : k % 3 === 1 ? 'pale' : 'rust', 4.5, 3.1, 0.08, x, UP, SHOP - 0.05); if (open) { w.box('pale', 4.5, 0.3, 0.3, x, 2.9, SHOP - 0.1); w.box('ceiling', 2.4, 0.06, 0.06, x, 2.7, SHOP - 0.12); } word(w, 'white', String(k + 1), 0.4, x, 3.7, SHOP - 0.08, { t: 0.08 }); }
  // over the last three the clubhouse: glass on three sides, a terrace before it, a stair at its end
  w.box('glass', 14.4, 2.9, 5, 11.4, 4.5, 11); w.box('white', 16.6, 0.3, 8, 11.2, 7.4, 10); bars(w, 11.4, 4.5, 11, 14.4, 2.9, 5); for (const x of [4.3, 9, 13.8, 18.5]) w.box('silver', 0.12, 2.9, 0.12, x, 4.5, 8.44);
  for (let x = 3.4; x <= 19.3; x += 1.98) w.box('steel', 0.05, 1, 0.05, x, 4.5, 4.7); w.box('steel', 16, 0.06, 0.06, 11.3, 5.5, 4.7); w.box('steel', 16, 0.03, 0.03, 11.3, 5, 4.7); w.box('timber', 15.8, 0.05, 3.6, 11.3, 4.5, 6.5);
  for (const x of [6, 10.5, 15]) { w.box('timber', 1.4, 0.06, 0.8, x, 5.25, 6.3); w.cyl('steel', 0.05, 0.05, 2.5, x, 4.5, 6.3, { seg: 6 }); w.cyl('canvas', 1.5, 0.05, 0.5, x, 6.8, 6.3, { seg: 8 }); }
  // the stair: between the two roofs, its treads on two bearers, its rail on four posts
  for (let k = 0; k < 15; k++) w.box('slab', 1, 0.12, 0.34, 20.05, k * 0.3 + 0.1, 12.6 - k * 0.32); for (const x of [19.6, 20.5]) w.tube('steel', [[x, 0, 12.7], [x, 4.36, 8.05]], 0.05, 5); w.tube('steel', [[20.5, 1.1, 12.8], [20.5, 5.5, 8.1]], 0.04, 5); for (const k of [0, 5, 9, 14]) w.box('steel', 0.05, 1.08, 0.05, 20.5, k * 0.3 + 0.2, 12.6 - k * 0.32);
  // the rest of the roof makes its own current
  for (let k = 0; k < 4; k++) { const x = -13.2 + k * 4; sheet(w, x, x + 3.7, 7.6, 12.6, 4.7, 5.9, 3); for (const s of [0.4, 3.3]) { w.box('steel', 0.08, 0.17, 0.08, x + s, 4.5, 7.75); w.box('steel', 0.08, 1.29, 0.08, x + s, 4.5, 12.4); } }   // each on two short legs before and two long ones behind
  // the timing tower, its room of glass over the rock's foot
  w.box('bone', 3.8, 12, 3.8, -17.2, 0, 11.2); w.box('red', 0.5, 9.5, 0.05, -18.2, 1.4, 9.28); w.box('slab', 5.4, 0.3, 5.4, -17.2, 12, 11.2); w.box('glass', 4.8, 2.5, 4.8, -17.2, 12.3, 11.2); bars(w, -17.2, 12.3, 11.2, 4.8, 2.5, 4.8); w.box('white', 6, 0.35, 6, -17.2, 14.8, 11.2); w.cyl('steel', 0.05, 0.03, 4, -16, 15.1, 12.4, { seg: 5 }); w.box('dark', 2.2, 1.2, 0.08, -16.6, 9, 9.27); w.box('board', 1.8, 0.7, 0.03, -16.6, 9.25, 9.22);
  // the tyre shop
  w.box('teal', 7.6, 3.8, BACK - 7.4, 24.7, 0, (BACK + 7.4) / 2); w.box('white', 8.2, 0.25, BACK - 6.6, 24.7, 3.8, (BACK + 6.6) / 2); w.box('black', 4.4, 2.9, 0.08, 23.6, UP, 7.35); word(w, 'white', 'TYRES', 0.55, 24.7, 3.1, 7.34, { t: 0.1 });
}
// a parked car, a low coupe of nobody's make: its side drawn once and pulled across, the glass a little narrower, four wheels. Its nose is at +z
function car(body) { const w = new Works(), turn = { ry: -PI / 2 }; w.side(body, [[-2.1, 0.28], [2.08, 0.28], [2.16, 0.5], [2.0, 0.7], [0.95, 0.86], [-1.5, 0.9], [-2.12, 0.84], [-2.18, 0.5]], 1.74, 0, 0, 0, turn); w.side('glasspane', [[1.0, 0.84], [0.28, 1.24], [-0.75, 1.27], [-1.62, 0.88]], 1.46, 0, 0, 0, turn); w.side(body, [[0.3, 1.22], [0.2, 1.28], [-0.75, 1.31], [-0.86, 1.24]], 1.42, 0, 0, 0, turn);
  for (const x of [-0.78, 0.78]) for (const z of [-1.32, 1.34]) { w.cyl('tyre', 0.33, 0.33, 0.22, x, 0.33, z, { axis: 'x', seg: 12 }); w.cyl('silver', 0.2, 0.2, 0.23, x, 0.33, z, { axis: 'x', seg: 8 }); } w.box('dark', 1.5, 0.12, 0.05, 0, 0.42, 2.13); for (const x of [-0.62, 0.62]) { w.box('silver', 0.34, 0.09, 0.05, x, 0.62, 2.06); w.box('red', 0.36, 0.09, 0.05, x, 0.68, -2.15); } return w; }
// a gate over a lane: two posts and a beam with a word on the side one comes from. yaw turns own +z to the way in
function gate(w, x, z, yaw, text, wide = 6.6) { w.at(x, 0, z, yaw, () => { for (const s of [-1, 1]) { w.box('teal', 0.35, 5.6, 0.35, s * wide / 2, -0.6, 0); w.box('slab', 0.9, 1.1, 0.9, s * wide / 2, -0.6, 0); } w.box('teal', wide + 0.9, 0.9, 0.3, 0, 4.6, 0); word(w, 'white', text, 0.5, 0, 4.8, -0.17, { t: 0.09 }); }); }

function nearWorks() {
  const w = new Works(), [x0, x1, z0, z1] = PAD, copies = []; w.box('tar', x1 - x0, 0.7, z1 - z0, (x0 + x1) / 2, UP - 0.7, (z0 + z1) / 2); buildings(w); shade(w);
  w.plate('gravel', [[x0, UP - 0.02, z0], [x0, UP - 0.02, z1], [x0 - 2.4, -0.24, z1], [x0 - 2.4, -0.24, z0]], 0.3); w.plate('gravel', [[x0, UP - 0.02, z0], [x1, UP - 0.02, z0], [x1, -0.24, z0 - 2], [x0, -0.24, z0 - 2]], 0.3);   // the tar's edge runs out into the ground, no step
  { const [n, x] = BAYS[0]; for (let k = 0; k <= n; k += 3) for (const z of [-13.4, -9.2]) w.box('steel', 0.16, z < -10 ? 2.8 : 3.52, 0.16, Math.min(x + k * BAY, 28.42), 0, z); }   // the shade's posts stand on the lines between two bays, never in one
  for (const [n, x, z] of BAYS) for (let k = 0; k <= n; k++) w.box('white', 0.1, 0.012, DEEP, x + k * BAY, UP, z + DEEP / 2);
  gate(w, -23.2, -12.6, Math.atan2(0.65, 0.76), 'DRIFT TRACK', 7); gate(w, -23.4, 5, Math.atan2(-0.97, 0.25), 'TRACK');
  // a third of the bays are taken, no two rows alike
  const parked = [[], [], []]; BAYS.forEach(([n, x, z], r) => { for (let k = 0; k < n; k++) { const h = (k * 7 + r * 5 + 3) % 5; if (h > 2) continue; parked[h].push({ x: x + (k + 0.5) * BAY + (h - 1) * 0.08, y: UP, z: z + DEEP / 2, yaw: (k + r) % 3 ? 0 : PI }); } });
  ['whitegloss', 'redgloss', 'bluegloss'].forEach((c, k) => copies.push({ name: `car-${k + 1}`, w: car(c), places: parked[k] }));
  copies.push({ name: 'tyres', w: tyres(), places: [20.9, 21.7, 27.4, 28.1, -13.4].map((x, k) => ({ x, y: UP, z: k === 4 ? 5.8 : 6.7 - (k % 2) * 0.2, yaw: k })) });
  const m = new Works(); m.box('slab', 0.7, 0.8, 0.7, 0, -0.3, 0); m.cyl('steel', 0.11, 0.07, 8.6, 0, 0.5, 0, { seg: 8 }); m.box('dark', 1.5, 0.3, 0.34, 0, 8.9, 0); m.box('flood', 1.3, 0.05, 0.24, 0, 8.87, 0); copies.push({ name: 'mast', w: m, places: MASTS.map(([x, z]) => ({ x, y: 0, z })) });
  return { w, copies };
}
// from afar: the pad, the masses, the shade
function farWorks() { const w = new Works(), [x0, x1, z0, z1] = PAD; w.face('tar', [[x0, UP, z0], [x0, UP, z1], [x1, UP, z1], [x1, UP, z0]]); w.box('bone', 33, 4.2, BACK - SHOP, 2.5, 0, (SHOP + BACK) / 2); w.box('white', 34, 0.3, BACK - SHOP + 2, 2.5, 4.2, (SHOP + BACK) / 2 - 1); w.box('glass', 14.4, 2.9, 5, 11.4, 4.5, 11); w.box('white', 16.6, 0.3, 8, 11.2, 7.4, 10);
  w.box('bone', 3.8, 12.3, 3.8, -17.2, 0, 11.2); w.box('glass', 4.8, 2.5, 4.8, -17.2, 12.3, 11.2); w.box('white', 6, 0.35, 6, -17.2, 14.8, 11.2); w.box('teal', 7.6, 3.8, BACK - 7.4, 24.7, 0, (BACK + 7.4) / 2); w.plate('glasspane', [[-12.4, 2.75, -14], [-12.4, 3.7, -8.6], [28.5, 3.7, -8.6], [28.5, 2.75, -14]], 0.07); return w; }

export async function build(ctx, place, kit) {
  const group = new THREE.Group(), own = [], stats = { tris: 0, near: 0 }; if (!kit) return { group, footprints: [], tick: null, dispose() {}, stats };
  const wf = farWorks(), away = dress(wf, kit, null, { far: true, name: 'drift-paddock' }); own.push(...away.own); stats.tris = wf.tris; await ctx.breathe();
  const near = async () => { const g = new THREE.Group(), at = (x, y, z) => [place.x + x, place.y + y, place.z + z], S = kit.shadow({ center: at(3, 4, 0), radius: 44, size: 1024, lamps: MASTS.map(([x, z]) => ({ at: at(x, 8.7, z), power: 9, reach: 38, colour: [1, 0.9, 0.74] })) }), { w, copies } = nearWorks();
    const once = dress(w, kit, S, { name: 'drift-paddock' }); own.push(...once.own); g.add(once.group); stats.near = w.tris; S.hold = true; await ctx.breathe();   // on hold till it stands (kit/index.js ready)
    for (const c of copies) { const d = dress(c.w, kit, S, { name: `drift-${c.name}`, places: c.places }); own.push(...d.own); g.add(d.group); stats.near += c.w.tris * c.places.length; await ctx.breathe(); }
    g.visible = false; group.add(g); S.hold = false; await kit.ready(); return g; };   // its shadow is drawn before anyone sees it
  return { group, far: away.group, near, footprints: [{ x: 3, z: 0, w: 56, d: 32 }, { x: -23, z: -4, w: 6, d: 26 }], stats,
    tick(dt, { dist }) { if (dist > REACH) away.group.visible = false; }, dispose() { own.forEach((o) => o.dispose()); } };   // the loader says each frame which of the two is shown; past REACH neither is
}
