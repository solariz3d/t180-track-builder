// app/home/world/areas/base/field.js: WHAT IS USED ON THE AIRFIELD, AND WHAT IT HAS LEFT ON THE CONCRETE: the lorries, tugs, fuel trailers and stores, made in Blender with pictures of their own
// (tools/blender/props_base/field.py), the drums and crates every place has (props/), and under and between them the dark, the oil and the tyres' prints. Where the big things stand: layout.js.
import { put, stand, under, mark, prints } from '../../props/index.js';
import { PLACES } from './layout.js';

export const FIELD = { file: 'props_base/field.glb', sheet: 'props_base/field', at: 45, many: 99 }, SIZE = { lorry: [2.3, 6.8], tug: [2.1, 4.8], trailer: [2.2, 6.0], stores: [5.0, 3.6] };
const DRUMS = ['olive', 'rusted', 'olive', 'teal', 'olive', 'cream'], hash = (i) => { const q = Math.sin(i * 127.1) * 43758.5453; return q - Math.floor(q); };
// how high the ground is painted there (ground.js: the apron, the lake's bed), where the land itself is no higher: a wheel that stands lower has its foot painted over
export const floorOver = (land) => (x, z) => Math.max(land(x, z), x > -250 && x < 370 && z > -533 && z < -399 ? 0.06 : 0.012);
export const STREWN = ['truck', 'tug', 'bowser', 'stores', 'drum', 'crate'];   // the names in PLACES that are stood here

export function field(w, ground) {
  const down = (node, p, paint) => { const [wide, long] = SIZE[node]; stand(w, FIELD, node, { x: p.x, y: ground(p.x, p.z), z: p.z, turn: p.yaw, paint, seen: paint }); under(w, p.x, p.z, p.yaw, wide, long); (w.stood ||= []).push({ x: p.x, z: p.z, r: long / 2 }); };
  const at = (p, a, b) => [p.x + a * Math.cos(p.yaw) + b * Math.sin(p.yaw), p.z - a * Math.sin(p.yaw) + b * Math.cos(p.yaw)];   // a point in a thing's own frame: a to its left, b ahead
  PLACES.truck.forEach((p, i) => { down('lorry', p, 'olive'); mark(w, 'oil', ...at(p, 0.1, 2.0), 1.5 + 0.8 * hash(i), i * 2.1, 0.9); mark(w, 'drips', ...at(p, -0.3, -4.6), 1.7, i * 1.3, 0.8);
    prints(w, [at(p, 0, -3), at(p, 0.2, -9), at(p, 1.4, -17), at(p, 4.5, -26)], 0.75); });
  PLACES.tug.forEach((p, i) => { down('tug', p, 'mustard'); mark(w, 'drips', ...at(p, 0, 1.2), 1.4, i, 0.9); prints(w, [at(p, 0, -2.4), at(p, -0.8, -8), at(p, -3.4, -14)], 0.6); });
  PLACES.bowser.forEach((p, i) => { down('trailer', p, 'olive'); mark(w, 'oil', ...at(p, 1.5, -0.4), 2.6, i * 2.6, 1); mark(w, 'drips', ...at(p, 2.4, 1.0), 2.1, i + 0.7, 0.9); mark(w, 'oil', ...at(p, -0.4, -2.9), 1.3, i * 4, 0.8); });
  PLACES.stores.forEach((p, i) => { down('stores', p, 'olive'); mark(w, 'oil', ...at(p, 0.6, 2.1), 1.6, i * 1.9, 0.9); });
  PLACES.drum.forEach((p, i) => { put(w, 'barrel', p.x, p.z, p.yaw, { paint: DRUMS[i % DRUMS.length], rust: i % 3 === 0, lying: i % 7 === 5, open: i % 5 === 4 }); if (i % 2) mark(w, i % 4 === 1 ? 'oil' : 'drips', p.x + 0.3, p.z + 0.4, 1 + 0.9 * hash(i + 9), i * 1.7, 0.85); });
  PLACES.crate.forEach((p, i) => put(w, i % 3 === 1 ? 'case' : 'crate', p.x, p.z, p.yaw, { open: i % 5 === 3 }));
  // before the open door, where everything goes in and out: the ways the wheels keep to, and forty years of standing there with an engine running
  for (const pts of [[[57, -552], [56, -530], [50, -508], [30, -490], [4, -478]], [[61, -550], [63, -526], [72, -506], [92, -492], [130, -480]], [[59, -548], [60, -520], [61, -470], [62, -400]]]) prints(w, pts, 0.8);
  for (const [x, z, s, k] of [[52, -541, 3.4, 0.8], [66, -536, 2.5, 0.9], [58, -527, 4.2, 0.6], [73, -519, 2.2, 0.9], [46, -524, 1.8, 0.8], [61, -505, 3.0, 0.6]]) mark(w, (x + s) % 2 > 1 ? 'oil' : 'drips', x, z, s, x * 0.7, k);
}
