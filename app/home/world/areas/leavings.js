// app/home/world/areas/leavings.js: WHAT WORK LEAVES ON THE GROUND at the plant, the solar tower and the solar farm: the dark under what is parked, oil where engines stand and transformers sweat, and the
// ways the wheels keep to. Each is a make() for strewn() (../props/index.js), in its place's own metres, with the height of that place's paving, FLOORS, beside it.
import { stand, under, mark, prints } from '../props/index.js';
import { FIELD } from './base/field.js';
import { SITE, TRANSFORMERS, topAt } from './nuclear/layout.js';
import { SUB, GATEHOUSE } from './solarfarm/layout.js';

const spot = (p, a, b) => [p.x + a * Math.cos(p.yaw) + b * Math.sin(p.yaw), p.z - a * Math.sin(p.yaw) + b * Math.cos(p.yaw)], some = (i) => { const q = Math.sin(i * 91.7) * 43758.5453; return q - Math.floor(q); };
const parked = (w, list, wide, long) => list.forEach((p, i) => { under(w, p.x, p.z, p.yaw, wide, long); mark(w, i % 3 ? 'drips' : 'oil', ...spot(p, 0.2, (i % 2 ? 1 : -1) * long * 0.62), 1.1 + 0.8 * some(i), i * 2.3, 0.8); });

export const FLOORS = {
  nuclear: topAt,
  solartower: (x, z) => { const r = Math.hypot(x, z); return r < 23 ? 0.3 : Math.abs(x) < 4 && z > 0 && r < 130 ? 0.17 : r > 126 && r < 134 ? 0.1 : 0.04; },
  solarfarm: () => 0.05,
};
export function nuclear(w) {
  parked(w, SITE.pickup, 1.8, 4.9); parked(w, SITE.flatbed, 2.4, 8);
  TRANSFORMERS.forEach((t, i) => { mark(w, 'oil', t.x + 1.6, t.z + 6.2, 2.6 + some(i), i * 1.7, 0.9); mark(w, 'drips', t.x - 2.4, t.z + 5.4, 2.2, i * 2.9, 0.9); });
  // before the workshops' doors, and from there to the road along the front
  for (const s of SITE.workshop) for (const [i, a] of [-22, -8, 6, 20].entries()) { mark(w, i % 2 ? 'oil' : 'drips', s.x + a, s.z + 15 + 5 * some(i + s.x), 2 + 1.6 * some(i), i * 1.9 + s.x, 0.9); mark(w, 'drips', s.x + a + 2.5, s.z + 21 + 4 * some(i + 5), 1.6, i * 3.1, 0.8); }
  for (const l of [[[-30, 606], [-30, 480], [-30, 330], [-30, 200], [-24, 152], [0, 140], [60, 138.6], [100, 150], [112, 180]], [[-28.4, 600], [-28.4, 300], [-31, 170], [-50, 141], [-120, 137.4], [-220, 137.4]], [[140, 141], [260, 141.2], [380, 141], [424, 132], [440, 108], [448, 82]], [[430, 84], [418, 104], [404, 128], [380, 137.6], [300, 137.4]]]) prints(w, l, 0.6);
}
export function solartower(w) {
  // three of the works' pickups, and the wash truck: a lorry and the tank of water it draws
  const cars = [{ x: 41, z: 58, yaw: 0.5 }, { x: 37.4, z: 60.6, yaw: 0.62 }, { x: 17, z: -30, yaw: 1.5 }], tank = { x: -18, z: 88, yaw: 2.2 }, lorry = { yaw: 2.2 }; [lorry.x, lorry.z] = spot(tank, 0, 8.1);
  const down = (node, p, paint) => stand(w, FIELD, node, { x: p.x, y: w.ground(p.x, p.z), z: p.z, turn: p.yaw, paint, seen: paint });
  cars.forEach((p, i) => down('pickup', p, ['white', 'cream', 'white'][i])); down('trailer', tank, 'sky'); down('lorry', lorry, 'sky');
  parked(w, cars, 1.8, 4.9); parked(w, [tank, lorry], 2.3, 6.4); under(w, 60, -66, 0.2, 2.4, 5.5);
  for (const [x, z, s] of [[33, -35, 3.2], [29.6, -31, 2.2], [37, -32.6, 1.8], [-14, -36, 3], [-10, -39, 2], [44, 44, 2.4], [79, -8, 2.6], [78, -40, 2.2], [-34, 8, 2.6], [-38, -4, 2]]) mark(w, (x + z) % 2 ? 'oil' : 'drips', x, z, s, x, 0.85);
  for (const l of [[[1.8, 128], [2, 90], [4, 66], [16, 56], [30, 55], [37, 57]], [[-1.8, 126], [-1.8, 80], [-6, 44], [-22, 30], [-28, 8], [-24, -14], [-6, -29], [14, -31], [30, -33]], [[33, -34], [48, -24], [58, -4], [56, 24], [48, 46], [30, 62], [8, 80], [2, 110]]]) prints(w, l, 0.75);
}
export function solarfarm(w) {
  SUB.transformers.forEach((t, i) => { for (const [a, b, s] of [[7.2, 2.2, 2.4], [-6.8, -2.6, 2.0], [2, -6.4, 2.8]]) mark(w, a > 0 ? 'drips' : 'oil', t.x + a, t.z + b, s, a * 2 + i, 0.85); });
  under(w, GATEHOUSE.x, GATEHOUSE.z, 0, 11, 5.6, 0.8); for (const [x, z, s] of [[8.4, 575, 1.7], [9.4, 569, 1.3], [-20, 572, 2.4], [-30, 578, 1.9], [-41, 570, 2.6]]) mark(w, s > 1.8 ? 'oil' : 'drips', x, z, s, x, 0.8);
  for (const l of [[[24, 592], [40, 584], [62, 566], [74, 545], [92, 536], [112, 538]], [[-8, 582], [-22, 577], [-40, 574], [-54, 566]]]) prints(w, l, 0.6);
}
