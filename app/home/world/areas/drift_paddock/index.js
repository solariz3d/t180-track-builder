// app/home/world/areas/drift_paddock/index.js: THE DRIFT TRACK'S PADDOCK, 50 by 28 m of old tar at the foot of the east climb's rock: six garages with a glass clubhouse and its terrace over three of them, a timing tower, a
// tyre shop, parking for 28 (15 of them under a shade of panels), a gate to the way in and one to the track. What is solid is made in Blender (tools/blender/props_spans/) and stood here;
// the code keeps the glass, whose rooms are lit by night, the lamps, the words and the lines on the tar. What build() is given and returns: ../index.js.
//
// THE FRAME: own +x and +z are the map's, y 0 is the level the land is cut to. The rock stands behind the garages, at +z; the doors look to -z, over the parking, at the road to the climb; the track passes the end at -x.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { Works, dress } from '../circuit_pits/hands.js';
import { openStood, layStood, spans, bays, gear, pile } from '../circuit_pits/made.js';
import { put, mark, prints, under, rnd } from '../../props/index.js';
import { tufts } from '../../props/tufts.js';

const PI = Math.PI, UP = 0.08, REACH = 2600;   // m: the tar's top over the level; past REACH nothing of the place is drawn
const PAD = [-20.5, 28.6, -14, 14], SHOP = 6.4, BACK = 13.6;   // x0, x1, z0, z1; where the garages' doors stand, and their back wall
const BAYS = [[15, -12, -13.6], [13, -9, -2.9]], BAY = 2.7, DEEP = 4.8;   // [how many, from x, from z]
const MASTS = [[-13.6, -13.4], [28.2, -5.6], [-14.6, 4.6]];
const word = (w, s, text, h, x, y, z, o) => w.at(x, y, z, PI, () => w.brush(s, text, h, 0, 0, 0, o));   // on a wall that looks to -z

function buildings(w, t) {
  // the garages under one flat roof that comes out over the doors; one of them stands open
  for (let k = 0; k < 6; k++) { const x = -11.25 + 5.5 * k, open = k === 4; spans(t, 'dbay', { x, z: SHOP }); if (open) { t.at(x, UP, SHOP + 0.2, { ry: 0 }, () => bays(t, 'inside', { size: [0.74, 0.8, 0.37], paint: 'teal' })); w.box('dark', 0.2, 0.06, 2.5, x, 3.46, SHOP + 3); w.box('ceiling', 0.14, 0.02, 2.4, x, 3.44, SHOP + 3); }
    else bays(t, 'shutter', { x, y: UP, z: SHOP + 0.12, size: [0.755, 0.81, 1], paint: k % 3 === 1 ? 'enamel' : 'tin' }); word(w, 'white', String(k + 1), 0.4, x, 3.68, SHOP - 0.05, { t: 0.08 }); }
  // over the last three the clubhouse: glass on three sides, a terrace before it, a stair at its end
  spans(t, 'dclub', { x: 11.4, z: SHOP }); w.box('glass', 14.36, 2.86, 4.96, 11.4, 4.5, 11);
  // the timing tower, its room of glass over the rock's foot
  spans(t, 'dtower', { x: -17.2, z: 11.2 }); w.box('glass', 4.76, 2.46, 4.76, -17.2, 12.32, 11.2); w.box('board', 1.8, 0.7, 0.02, -16.6, 9.25, 9.2);
  // the tyre shop
  spans(t, 'tyreshop', { x: 24.7, z: 7.4 }); bays(t, 'shutter', { x: 24.2, y: UP + 1.5, z: 7.62, size: [0.71, 0.37, 1], paint: 'enamel' }); w.box('black', 6.9, 2.9, 0.04, 24.7, UP, 11.4); word(w, 'white', 'TYRES', 0.55, 24.7, 3.08, 7.385, { t: 0.1 });
}
// a gate over a lane, with a word on the side one comes from. yaw turns own +z to the way in
function gate(w, t, x, z, yaw, text, wide = 6.6) { spans(t, 'dgate', { x, z, turn: yaw, size: [wide / 7, 1, 1] }); w.at(x, 0, z, yaw, () => word(w, 'white', text, 0.5, 0, 4.8, -0.16, { t: 0.09 })); }

// what lies and stands about: wheels in piles by the shop, fuel, tools before the open door; rubber and oil on the tar, dry grass at the foot of everything
function about(t, cars) { const r = rnd(985), spots = [], low = (fn) => t.at(0, UP, 0, 0, fn);
  // the piles stand where piles stood; all else is inside, for a car turns on every metre of the tar
  low(() => { for (const [x, z, n] of [[20.9, 6.7, 5], [21.7, 6.5, 4], [27.4, 6.7, 5], [28.1, 6.5, 3], [22.6, 9.6, 6], [23.4, 9.9, 5], [26.4, 9.7, 6], [27.1, 9.6, 4], [-13.4, 5.8, 4], [9.0, 8.4, 4]]) pile(t, x, z, n, r);
    gear(t, 'jack', { x: 10.3, z: 8.2, turn: 2.3 }); gear(t, 'chest', { x: 12.8, z: 8.4, turn: -PI / 2, paint: 'redgloss' }); gear(t, 'workbench', { x: 10.6, z: 12.4, turn: PI, size: [0.9, 1, 1] }); });
  put(t, 'barrel', 8.9, 10.4, 1, { y: UP, paint: 'mustard' }); put(t, 'case', 12.7, 10.6, 0.1, { y: UP });
  for (const q of cars) { under(t, q.x, q.z, q.yaw, 1.7, 4.1); if (r() < 0.7) mark(t, 'oil', q.x + r() - 0.5, q.z + (r() < 0.5 ? 1.4 : -1.4), 0.7 + r(), r() * 6.28, 0.8); } under(t, 2.5, 6.5, 0, 33, 0.5); under(t, -17.2, 11.2, 0, 3.8, 3.8); under(t, 24.7, 7.4, 0, 7.6, 0.4);
  for (const l of [[[-24, -11], [-18, -8.6], [-10, -6.2], [2, -5.6], [14, -5.2], [24, -5.6]], [[24, -4.6], [16, -0.8], [6, 1.2], [-6, 2], [-16, 3.6], [-23, 5]], [[10.6, 6], [10.8, 2], [8, -2.4], [0, -4.4], [-12, -5.4]], [[23.8, 6.6], [23, 2.6], [18, -2], [8, -4.2]]]) prints(t, l, 0.9);
  // one of them could not wait for the track
  { const c = [-15.6, -2.6]; for (const [R, k] of [[2.6, 1], [2.9, 0.8]]) prints(t, Array.from({ length: 13 }, (_, i) => [c[0] + R * Math.cos(i * 0.5), c[1] + R * Math.sin(i * 0.5)]), k); }
  for (let i = 0; i < 16; i++) mark(t, r() < 0.5 ? 'oil' : 'drips', -14 + r() * 40, 2.6 + r() * 3.4, 0.6 + 1.5 * r() ** 2, r() * 6.28, 0.5 + 0.5 * r());
  for (const [x0, z0, x1, z1, n] of [[-13.9, 6.3, 19, 6.3, 26], [-19.1, 9.2, -15.2, 9.2, 8], [-19.2, 9.3, -19.2, 13, 7], [-12.2, -13.6, 28.3, -13.6, 34], [28.55, -13, 28.55, 13, 22], [-20.4, -8, -20.4, 1, 10], [-14.1, 7, -14.1, 13.4, 9]]) for (let i = 0; i < n; i++) { const k = r(); spots.push([x0 + (x1 - x0) * k + 0.1 * (r() - 0.5), z0 + (z1 - z0) * k + 0.1 * (r() - 0.5)]); } tufts(t, () => UP - 0.02, spots, r); }

function nearWorks(t) {
  const w = new Works(), [x0, x1, z0, z1] = PAD, copies = []; w.box('tar', x1 - x0, 0.7, z1 - z0, (x0 + x1) / 2, UP - 0.7, (z0 + z1) / 2); buildings(w, t);
  // the parking's roof of panels: its posts stand on the lines between two bays, never in one
  for (let i = 0; i < 5; i++) spans(t, 'dshade', { x: -12.06 + (i + 0.5) * 3 * BAY, z: -14, size: [3 * BAY / 8.18, 1, 1] }); for (const z of [-13.4, -9.2]) w.box('steel', 0.14, z < -10 ? 2.5 : 3.25, 0.14, 28.42, 0, z);
  w.plate('gravel', [[x0, UP - 0.02, z0], [x0, UP - 0.02, z1], [x0 - 2.4, -0.24, z1], [x0 - 2.4, -0.24, z0]], 0.3); w.plate('gravel', [[x0, UP - 0.02, z0], [x1, UP - 0.02, z0], [x1, -0.24, z0 - 2], [x0, -0.24, z0 - 2]], 0.3);   // the tar's edge runs out into the ground, no step
  for (const [n, x, z] of BAYS) for (let k = 0; k <= n; k++) w.box('white', 0.1, 0.012, DEEP, x + k * BAY, UP, z + DEEP / 2);
  gate(w, t, -23.2, -12.6, Math.atan2(0.65, 0.76), 'DRIFT TRACK', 7); gate(w, t, -23.4, 5, Math.atan2(-0.97, 0.25), 'TRACK');
  // a third of the bays are taken, by what comes out of the breakers' yard down the road and runs again
  const cars = [], PAINTS = ['red', 'cream', 'sky', 'mustard', 'teal', 'coral', 'mint']; BAYS.forEach(([n, x, z], r) => { for (let k = 0; k < n; k++) { const h = (k * 7 + r * 5 + 3) % 5; if (h > 2) continue; cars.push({ x: x + (k + 0.5) * BAY + (h - 1) * 0.08, z: z + DEEP / 2, yaw: ((k + r) % 3 ? 0 : PI) + 0.03 * Math.sin(k * 5) }); } });
  cars.forEach((q, i) => put(t, 'car', q.x, q.z, q.yaw, { y: UP, kind: i % 4 === 2 ? 'pickup' : 'saloon', kept: true, paint: PAINTS[(i * 3) % 7], seed: 60 + i })); about(t, cars);
  const m = new Works(); m.box('slab', 0.7, 0.8, 0.7, 0, -0.3, 0); m.cyl('steel', 0.11, 0.07, 8.6, 0, 0.5, 0, { seg: 8 }); m.box('dark', 1.5, 0.3, 0.34, 0, 8.9, 0); m.box('flood', 1.3, 0.05, 0.24, 0, 8.87, 0); copies.push({ name: 'mast', w: m, places: MASTS.map(([x, z]) => ({ x, y: 0, z })) });
  return { w, copies };
}
// from afar: the pad, the masses, the shade
function farWorks() { const w = new Works(), [x0, x1, z0, z1] = PAD; w.face('tar', [[x0, UP, z0], [x0, UP, z1], [x1, UP, z1], [x1, UP, z0]]); w.box('bone', 33, 4.2, BACK - SHOP, 2.5, 0, (SHOP + BACK) / 2); w.box('white', 34, 0.3, BACK - SHOP + 2, 2.5, 4.2, (SHOP + BACK) / 2 - 1); w.box('glass', 14.4, 2.9, 5, 11.4, 4.5, 11); w.box('white', 16.6, 0.3, 8, 11.2, 7.4, 10);
  w.box('bone', 3.8, 12.3, 3.8, -17.2, 0, 11.2); w.box('glass', 4.8, 2.5, 4.8, -17.2, 12.3, 11.2); w.box('white', 6, 0.35, 6, -17.2, 14.8, 11.2); w.box('teal', 7.6, 3.8, BACK - 7.4, 24.7, 0, (BACK + 7.4) / 2); w.plate('glasspane', [[-12.4, 2.75, -14], [-12.4, 3.7, -8.6], [28.5, 3.7, -8.6], [28.5, 2.75, -14]], 0.07); return w; }

export async function build(ctx, place, kit) {
  const group = new THREE.Group(), own = [], stats = { tris: 0, near: 0 }; if (!kit) return { group, footprints: [], tick: null, dispose() {}, stats };
  const wf = farWorks(), away = dress(wf, kit, null, { far: true, name: 'drift-paddock' }); own.push(...away.own); stats.tris = wf.tris; await ctx.breathe();
  const near = async () => { const g = new THREE.Group(), at = (x, y, z) => [place.x + x, place.y + y, place.z + z], S = kit.shadow({ center: at(3, 4, 0), radius: 44, size: 1024, lamps: MASTS.map(([x, z]) => ({ at: at(x, 8.7, z), power: 9, reach: 38, colour: [1, 0.9, 0.74] })) }), t = openStood(), { w, copies } = nearWorks(t);
    const once = dress(w, kit, S, { name: 'drift-paddock' }); own.push(...once.own); g.add(once.group); stats.near = w.tris; S.hold = true; await ctx.breathe();   // on hold till it stands (kit/index.js ready)
    for (const c of copies) { const d = dress(c.w, kit, S, { name: `drift-${c.name}`, places: c.places }); own.push(...d.own); g.add(d.group); stats.near += c.w.tris * c.places.length; await ctx.breathe(); }
    const stood = await layStood(t, kit, S, g, ctx.breathe, 'drift-paddock'); own.push(...stood.own); stats.near += stood.tris;
    g.visible = false; group.add(g); S.hold = false; await kit.ready(); return g; };   // its shadow is drawn before anyone sees it
  return { group, far: away.group, near, footprints: [{ x: 3, z: 0, w: 56, d: 32 }, { x: -23, z: -4, w: 6, d: 26 }], stats,
    tick(dt, { dist }) { if (dist > REACH) away.group.visible = false; }, dispose() { own.forEach((o) => o.dispose()); } };   // the loader says each frame which of the two is shown; past REACH neither is
}
