// app/home/world/areas/cable_ferry/index.js: THE CABLE FERRY under the mountain road. A rope of wire from bank to bank on two timber towers, and a flat boat that hangs on it and lets the river push it over.
// It stopped in the middle one day with a car aboard. By the landing on the road's side: the ferryman's hut, his boats, a stage to fish from, and a rock with marks on it that were old when he came.
// The place's frame: the origin is on the water in the middle of the river, y 0 its level; +z is the bank toward the south loop, +x upstream. The banks are asked of the land.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { raise, put, sees, painting, rnd, mark, under } from '../../props/index.js';
import { stand } from '../../props/made.js';
import { tuft } from '../../props/dry.js';
import { beam } from '../mine/line.js';

const TAU = Math.PI * 2, PI = Math.PI, sides = [-1, 1];
const SET = { file: 'props_between/between.glb', sheet: 'props_between/between', at: 40 };
const one = (w, node, o = {}) => { const was = w.foot; w.foot = -1e4; stand(w, SET, node, o); w.foot = was; };   // made in Blender (tools/blender/props_between/between.py); no sand is blown on it from its own middle
export const TOWER = 27, HIGH = 8.2, LINE = 3.6, BOAT = { z: 2.5, half: 5.6, wide: 2.3, deck: 0.62 };   // m from the middle to a tower, its height, how far upstream the wire hangs; the boat

// a rowing boat, its keel at 0, its bow to +z: a shell of planks with an inside, three thwarts, a rail
function skiff(w, paint, { oars = true } = {}) { one(w, 'skiff', { paint: `old ${paint}`, seen: paint }); if (oars) w.fine(() => { for (const k of sides) one(w, 'oar', { x: k * 0.2, y: 0.42, z: -0.1, turn: { ry: k * 0.06, rx: 0.02 } }); }); }

// two legs apart across the wire's way, two more behind them against its pull; a wheel at the top. dir: 1, the river lies toward -z
function tower(w, z, dir) { const g = (x, dz) => sees(w, x, z + dz).low - 0.4, top = [LINE, HIGH, z];
  for (const k of sides) { beam(w, 'timber', [LINE + k * 1.9, g(LINE + k * 1.9, 0), z], [LINE + k * 0.25, HIGH + 0.35, z], 0.32); beam(w, 'timber', [LINE + k * 1.7, g(LINE + k * 1.7, dir * 3.6), z + dir * 3.6], [LINE + k * 0.2, HIGH - 0.3, z + dir * 0.2], 0.23); }
  for (const [y, h] of [[2.4, 1.52], [5.0, 0.95]]) beam(w, 'timber', [LINE - h - 0.3, y + 0.1, z - dir * 0.2], [LINE + h + 0.3, y + 0.1, z - dir * 0.2], 0.22, 0.12); w.tube('rusted', [[LINE - 1.5, 2.5, z - dir * 0.2], [LINE + 0.9, 5.0, z - dir * 0.2]], 0.03, 5); w.tube('rusted', [[LINE + 1.5, 2.5, z - dir * 0.2], [LINE - 0.9, 5.0, z - dir * 0.2]], 0.03, 5);
  w.box('timber', 1.1, 0.24, 0.5, LINE, HIGH + 0.3, z); w.cyl('rusted', 0.34, 0.34, 0.12, LINE, HIGH - 0.05, z, { axis: 'x', seg: 16 }); for (let i = 0; i < 9; i++) w.fine(() => w.box('timber', 0.5, 0.05, 0.05, LINE + 1.9 - 1.65 * (0.9 + i * 0.7) / (HIGH + 0.35), 0.9 + i * 0.7, z - dir * 0.2));
  // the wire goes on down to a block in the ground
  const b = z + dir * 9.5, y = sees(w, LINE, b).y; w.tube('black', [top, [LINE, y + 0.5, b]], 0.03, 5); w.box('concrete', 1.5, 0.9, 1.2, LINE, y - 0.35, b); (w.stood ||= []).push({ x: LINE, z, r: 2.6 }, { x: LINE, z: z + dir * 3.6, r: 2 }, { x: LINE, z: b, r: 1.2 }); }
const sag = (z) => HIGH - 2.3 * (1 - (z / TOWER) ** 2);

function ferry(w) { const { z: Z, half, wide, deck } = BOAT; w.at(0, 0, Z, { ry: 0.035 }, () => { one(w, 'ferryboat', { paint: 'old green', seen: 'green' }); w.ball('globe', 0.11, -wide + 0.6, deck + 2.80, -4.6, 1);
  put(w, 'barrel', -wide + 0.5, 4.3, 0, { paint: 'red', y: deck }); put(w, 'crate', wide - 0.75, 4.4, 0.2, { y: deck }); put(w, 'car', -0.1, 0.4, 0.03, { kind: 'saloon', paint: 'coral', y: deck, seed: 4 }); });
  // two lines up to the wheels that run on the wire
  for (const z of [Z - half + 0.6, Z + half - 0.6]) { const y = sag(z); w.cyl('rusted', 0.17, 0.17, 0.09, LINE, y, z, { axis: 'x', seg: 14 }); w.box('rusted', 0.05, 0.4, 0.1, LINE, y - 0.42, z); w.tube('black', [[LINE, y - 0.4, z], [wide + 0.05, deck + 0.25, z]], 0.018, 4); } }

// planks on posts from the bank out over the water: from z0 (on the land) to z1
function stage(w, x, z0, z1, wide, y) { const n = Math.round((z0 - z1) / 0.32); for (let i = 0; i < n; i++) if (i !== n - 4) { const c = x + 0.03 * Math.sin(i * 5), q = z0 - 0.16 - i * 0.32, t = 0.01 * wide * Math.sin(i * 7); beam(w, 'timber', [c - wide / 2, y + 0.025, q + t], [c + wide / 2, y + 0.025, q - t], 0.05, 0.27); } for (const k of sides) w.box('timber', 0.1, 0.16, z0 - z1, x + k * (wide / 2 - 0.12), y - 0.16, (z0 + z1) / 2);
  for (let z = z0 - 0.6; z >= z1; z -= 2.3) for (const k of sides) w.cyl('timber', 0.09, 0.08, y + 2.0 + (z < z1 + 2.4 ? 0.7 : 0), x + k * (wide / 2 + 0.02), -2.0, z, { seg: 7 }); (w.stood ||= []).push({ x, z: z0, r: wide }); }

// the ferryman's hut, its door to the river, its board to the road
function hut(w, x, z, turn) { const y = sees(w, x, z, { wide: 4.4, long: 3.4, turn }).low; w.at(x, y, z, turn, () => { const D = 3.1; one(w, 'ferryhut', { paint: 'old mint', seen: 'mint' });
    w.at(0, 0.45, 0, 0, () => { put(w, 'chair', -0.7, D / 2 + 0.85, 0.2, { y: 0, paint: 'green' }); w.cyl('zinc', 0.16, 0.13, 0.26, 1.7, 0, D / 2 + 0.7, { seg: 10 }); w.tube('timber', [[1.95, 0, D / 2 + 0.3], [2.0, 2.3, D / 2 + 0.05]], 0.02, 5); w.tube('timber', [[1.75, 0, D / 2 + 0.35], [1.85, 2.5, D / 2 + 0.05]], 0.02, 5); }); }); under(w, x, z, turn, 4.6, 5, 0.8); (w.stood ||= []).push({ x, z, r: 4 }); }

// a slab stood up out of the slope, its flat face to the way down. What is on it was pecked through the dark skin of the rock, so it is pale; the lowest of them can hardly be as old as the rest
const MARKS = (() => { const turnIn = Array.from({ length: 34 }, (_, i) => { const a = i * 0.52, r = 0.03 + i * 0.0125; return [-1.75 + r * Math.cos(a), 2.35 + r * Math.sin(a)]; }), sheep = (x, y, k) => [[[x - 0.32 * k, y], [x + 0.3 * k, y + 0.03 * k], [x + 0.46 * k, y + 0.2 * k], [x + 0.58 * k, y + 0.13 * k]], ...[-0.3, -0.18, 0.14, 0.26].map((d) => [[x + d * k, y], [x + (d - 0.03) * k, y - 0.3 * k]]), [[x + 0.45 * k, y + 0.2 * k], [x + 0.36 * k, y + 0.42 * k], [x + 0.18 * k, y + 0.38 * k]]], man = (x, y, k) => [[[x, y + 0.6 * k], [x, y + 0.2 * k], [x - 0.14 * k, y]], [[x, y + 0.2 * k], [x + 0.14 * k, y]], [[x - 0.24 * k, y + 0.62 * k], [x - 0.2 * k, y + 0.45 * k], [x + 0.2 * k, y + 0.45 * k], [x + 0.24 * k, y + 0.62 * k]], [[x - 0.05 * k, y + 0.68 * k], [x + 0.05 * k, y + 0.68 * k]]];
  const wheel = (x, y) => Array.from({ length: 9 }, (_, i) => [x + 0.11 * Math.cos(i * TAU / 8), y + 0.11 * Math.sin(i * TAU / 8)]);
  return [turnIn, ...sheep(-0.45, 2.55, 1), ...sheep(0.35, 2.75, 0.8), ...sheep(-0.1, 2.05, 0.65), ...man(1.35, 2.2, 1.1), ...man(1.85, 2.1, 0.9), [[-2.3, 1.5], [-2.0, 1.62], [-1.7, 1.5], [-1.4, 1.62], [-1.1, 1.5], [-0.8, 1.62], [-0.5, 1.5]], [[-2.25, 1.32], [-1.95, 1.44], [-1.65, 1.32], [-1.35, 1.44], [-1.05, 1.32], [-0.75, 1.44]], ...man(0.5, 1.55, 0.55), ...man(0.8, 1.55, 0.55), [[0.15, 1.62], [0.3, 1.45], [1.0, 1.45], [1.2, 1.64]],
    wheel(1.35, 0.95), wheel(2.0, 0.95), [[1.1, 0.95], [1.24, 0.98], [1.45, 1.06], [1.6, 1.2], [1.75, 1.18], [1.84, 1.06], [2.25, 1.0]]]; })();
function oldRock(w, x, z, turn) { const y = sees(w, x, z, { wide: 5, long: 2, turn }).low - 0.5; w.at(x, y, z, turn, () => { const face = [[-3.0, 0], [3.1, 0], [3.0, 1.5], [2.6, 2.9], [1.9, 3.75], [0.6, 3.95], [-0.7, 3.7], [-1.9, 3.8], [-2.6, 3.1], [-2.9, 1.7]]; w.side('sandstone', face, 1.5, 0, 0, -0.75); w.side('sandstone', face.map(([a, b]) => [a * 0.86 - 0.5, b * 0.82]), 1.6, 0, 0, -2.0, { ry: 0.08 }); w.side('sandstone', face.map(([a, b]) => [a * 0.6 + 1.3, b * 0.5]), 1.4, 0, 0, -2.9, { ry: -0.1 });
    w.fine(() => { for (const l of MARKS) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = l[i], [c, e] = l[i + 1], t = 0.05 + 0.012 * Math.sin(i * 3 + a * 9); w.put('stucco', new THREE.PlaneGeometry(Math.hypot(c - a, e - b) + t * 0.7, t).rotateZ(Math.atan2(e - b, c - a)).translate((a + c) / 2, 0.35 + (b + e) / 2, 0.008 + 0.001 * (i % 2))); } });
    for (const [a, b, r] of [[-3.2, 0.7, 0.6], [3.3, 0.6, 0.75], [4.3, -0.9, 0.5]]) w.at(a, -0.3, b, { ry: a * 0.7, rz: 0.16 * Math.sin(a * 5), rx: -0.12 }, () => w.side('sandstone', [[-1.1, 0], [1.15, 0], [1.0, 0.8], [0.45, 1.25], [-0.5, 1.12], [-1.0, 0.7]].map(([p, q]) => [p * r, (q + 0.55) * r]), r * 1.5)); }); (w.stood ||= []).push({ x, z, r: 4.5 }); }

export function make(w, ground) {
  // ---- the wire, its towers, and the boat on it ----
  tower(w, TOWER, 1); tower(w, -TOWER, -1); const wire = Array.from({ length: 19 }, (_, i) => { const z = -TOWER + i * TOWER / 9; return [LINE, sag(z) + 0.18, z]; }); w.fine(() => w.tube('black', wire, 0.03, 5)); w.afar(() => { for (let i = 0; i + 3 < wire.length; i += 3) w.tube('black', [wire[i], wire[i + 3]], 0.05, 3); }); ferry(w);
  // ---- where it lands, on both sides ----
  for (const [z, d] of [[17.5, 1], [-17.5, -1]]) { const a = Math.max(0.12, ground(0, z + d * 3.5) + 0.12), b = 0.2; for (let i = 0; i < 18; i++) { const t = i / 17, q = z - d * 3 + d * 6.5 * t; { const c = 0.04 * Math.sin(i * 5), e = 0.03 * Math.sin(i * 7), Y = b + (a - b) * t + 0.045; beam(w, 'timber', [c - 2.5, Y, q + e], [c + 2.5, Y, q - e], 0.08, 0.33); } } for (const k of sides) { w.cyl('timber', 0.15, 0.14, 3.4, k * 2.75, -1.9, z - d * 3, { seg: 8 }); w.cyl('timber', 0.15, 0.14, 3.2, k * 2.75, -1.5, z + d * 0.5, { seg: 8 }); w.box('timber', 0.18, 0.2, 7, k * 2.4, 0.0, z); } (w.stood ||= []).push({ x: 0, z: z + d * 3, r: 4 }); }
  // ---- the way down from the road: posts and whitened stones to each side, room for a wide car between them; at its top a level place to stop ----
  for (let i = 0; i < 8; i++) for (const k of sides) { const z = 27 + i * 6.4, x = k * 4.6 + 1.2 * Math.sin(i * 0.5) - (k > 0 ? 0 : 0); if (k > 0 && z < 34) continue; if (i % 2) put(w, 'post', x, z, 0, { high: 0.95 }); else { const r = 0.24 + 0.06 * Math.sin(i * 3 + k), y = ground(x, z); w.put('white', new THREE.IcosahedronGeometry(r, 1).scale(1.2, 0.75, 1).rotateY(i).translate(x, y + r * 0.3, z)); } }
  put(w, 'sign', -7.4, 77, 0.35, { w: 3.0, h: 1.5, foot: 1.0, text: ['FERRY', 'RING THE BELL'], paint: 'cream', arrow: '' }); { const y = ground(-5.1, 76); w.at(-5.1, y, 76, 0.3, () => { w.box('timber', 0.16, 2.6, 0.16, 0, -0.4, 0); w.box('timber', 0.8, 0.12, 0.12, 0.3, 2.05, 0); w.cyl('mustard', 0.2, 0.08, 0.26, 0.58, 1.74, 0, { seg: 14 }); w.tube('cream', [[0.58, 1.76, 0], [0.6, 1.25, 0.03]], 0.012, 4); }); (w.stood ||= []).push({ x: -5.1, z: 76, r: 0.6 }); }
  // one who is still waiting to be fetched
  put(w, 'car', 2.6, 58, PI + 0.06, { kind: 'pickup', paint: 'sky', seed: 9 });
  hut(w, -13, 31, 2.75);
  // the painter came by here too: a heron, on the end of a boat shed that has lost its other walls
  { const x = 15.5, z = 40, turn = 0.42, y = sees(w, x, z, { wide: 4.4, long: 1, turn }).low; w.at(x, y, z, turn, () => { for (const k of [-2.05, 0, 2.05]) w.cyl('timber', 0.1, 0.09, 4.6, k, -0.6, -0.14, { seg: 7 }); for (let i = 0; i < 15; i++) w.box('old cream', 4.3 - 0.12 * (i % 3), 0.245, 0.05, 0.04 * Math.sin(i * 4), 0.12 + i * 0.252, 0); w.box('timber', 4.7, 0.1, 0.5, 0, 3.92, -0.1); painting(w, 'rock', 0, 2.0, 0.03, 0, 3.6); }); (w.stood ||= []).push({ x, z, r: 2.6 }); }
  // ---- his boats: one upside down on trestles, being painted; one pulled up; one on its rope ----
  { const x = 13.5, z = 30.5, y = sees(w, x, z).low; w.at(x, y, z, 1.25, () => { for (const d of [-1.1, 1.1]) { w.box('timber', 1.5, 0.09, 0.1, 0, 0.72, d); for (const k of sides) for (const q of [-0.22, 0.22]) w.tube('timber', [[k * 0.6, 0, d + q], [k * 0.55, 0.74, d]], 0.03, 5); } w.at(0, 1.46, 0, { rz: PI }, () => skiff(w, 'teal', { oars: false })); }); put(w, 'tins', x - 1.7, z + 0.6, 0.6); (w.stood ||= []).push({ x, z, r: 2.6 }); }
  { const x = -8.6, z = 17.6, g = sees(w, x, z, { long: 3 }); w.at(x, g.y + 0.03, z, { ry: PI + 0.35, rx: -g.rx, rz: 0.13 }, () => skiff(w, 'red')); } w.at(-20.6, -0.14, 9.2, { ry: 2.6, rz: 0.03 }, () => skiff(w, 'mustard')); w.tube('cream', [[-21.7, 0.35, 10.8], [-22.4, 0.2, 11.6], [-23.1, 0.95, 12.2]], 0.012, 4);
  // ---- the stage to fish from ----
  stage(w, -24.5, 21, 7.6, 1.7, 0.62); put(w, 'chair', -24.6, 9.4, PI - 0.25, { y: 0.67, paint: 'mustard' }); put(w, 'crate', -25.0, 11.2, 0.3, { y: 0.67 }); w.cyl('zinc', 0.15, 0.12, 0.25, -23.95, 0.67, 9.2, { seg: 10 }); w.tube('timber', [[-24.1, 0.8, 8.6], [-23.7, 1.75, 5.8], [-23.5, 2.1, 4.4]], 0.014, 4); w.tube('cream', [[-23.5, 2.1, 4.4], [-23.4, 0.02, 3.5]], 0.004, 3); w.ball('red', 0.05, -23.4, 0.03, 3.5, 0); for (let i = 0; i < 4; i++) w.box('zinc', 0.05, 0.22, 0.012, -25.38, 1.02, 13 + i * 0.16, { rx: 0.1 * Math.sin(i * 4) }); w.tube('cream', [[-25.38, 1.28, 12.6], [-25.38, 1.25, 13.8]], 0.008, 4);
  oldRock(w, -19.5, 47, 0.5);
  put(w, 'barrel', -9.4, 26.6, 0.3, { paint: 'teal' }); put(w, 'barrel', -8.7, 27.1, 0.3, { paint: 'mustard', lying: true }); put(w, 'planks', 9.6, 24.4, 1.4); put(w, 'tyres', 6.9, 21.5, 0, { n: 3 });
  // ---- the ground: where he painted and tarred, where cars wait, grass and reeds along the water ----
  { const q = rnd(8); for (const [x, z, n] of [[2.6, 55.6, 1.7], [13, 31, 2.2], [-9.3, 26.2, 1.6], [0.6, 47, 1.4]]) mark(w, 'oil', x, z, n, q() * TAU, 0.7); for (let i = 0; i < 40; i++) { const x = -34 + 68 * q(), side = i % 5 ? 1 : -1; if (Math.abs(x) < 3.6) continue; let z = side * 9; for (let k = 0; k < 40 && ground(x, z) < 0.12; k++) z += side * 0.5; z += side * 1.2 * q(); if (ground(x, z) < 0.12) continue; if (q() < 0.6) w.fine(() => one(w, 'reed', { x, y: ground(x, z) - 0.03, z, turn: q() * TAU, size: 0.8 + 0.7 * q(), seen: 'leaf' })); else tuft(w, x, z, 0.9 + 0.8 * q(), q() * TAU); } for (const [x, z] of [[-15.4, 29.2], [-10.6, 30.4], [-12, 34], [13.2, 41], [17.9, 39.4], [LINE + 2.2, TOWER], [LINE - 2.2, TOWER + 0.4], [-7.8, 76.6]]) tuft(w, x, z, 1 + 0.5 * q(), q() * TAU); }
  // ---- the lamp he left burning for the far bank ----
  const T = [LINE, HIGH + 1.05, TOWER - 0.1]; w.cyl('rusted', 0.05, 0.05, 0.5, T[0], HIGH + 0.5, T[2], { seg: 6 }); w.ball('bulb', 0.24, ...T, 2); w.cyl('rusted', 0.34, 0.1, 0.2, T[0], T[1] + 0.2, T[2], { seg: 12 }); w.ring('rusted', 0.27, 0.015, ...T, { rx: PI / 2, seg: 14 });
  return { lamps: [{ at: [T[0], T[1] - 0.6, T[2] - 0.5], power: 5, reach: 18, colour: [1, 0.74, 0.42] }, { at: [-13.8, 4.2, 26.5], power: 1.8, reach: 9, colour: [1, 0.7, 0.4] }] };
}
// what falls on the river falls on its water: the kit lays shadow and lamplight on the land, and here that would be the bed, 1.5 m down
const onWater = (ctx, y) => { const land = Object.create(ctx.land); land.at = (x, z) => Math.max(ctx.land.at(x, z), y); land.floorAt = (x, z) => ctx.land.floorAt(x, z); return { ...ctx, land }; };
export const build = (ctx, place, kit) => raise(onWater(ctx, place.y + 0.04), place, kit, make, { name: 'cable_ferry', radius: 82, size: 1024 });
