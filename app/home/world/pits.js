// app/home/world/pits.js: THE GAME'S OWN PITS, IN CLUMPS AT THE PLACES OF THE TABLE (spots.js), so that friends on a server start apart from one another with no script at all. Pure: no three.js, node reads it.
//
//   pitsOf(cars)   [{ n, place, x, y, z, heading }]: n is the number in the game (AC_PIT_n), without a gap; 0 is the main place's own spot, and its clump comes first. y: the floor under the car, heading as in spots.js.
//                  cars: how many the hub is built for
//   CAR, AIR       m: the longest and widest car a pit must take (the T-180: src/markers/layout.js), and what is left free between two
//
// The first pit of every clump is the table's own spot; the others are given from it, so a row that is moved in the table takes its pits along. Test: app/test/hub-pits.test.js.
import { placesOf } from './spots.js';
import { hubSizes } from './hub/sizes.js';
import { roofPlan } from './hub/roof_plan.js';

export const CAR = { w: 2.67, l: 6.67 }, AIR = 1;
const OUT = 0.4;   // m: the bays have posts at their heads, and a T-180 fills a bay: the cars beside the main spot stand this much nearer the lane
const HUB = 12;   // of the open roof's outer bays: enough for a group to start together, and more than half of the bays stay free to park in
// [m along the spot's nose, m across it (+ is a quarter turn on, from +x toward +z)]; all face as the spot does. Behind one another by 15 m: whoever stands there can pull out round the one before
const BY = {
  circuit: [[0, -4.5], [-15, 0], [-15, -4.5], [-30, 0], [-30, -4.5], [-45, 0], [-45, -4.5]],   // the pit lane, in two rows
  drift: [[-15, 0], [2, 10.5], [-13, 10.5]],      // the lanes on both sides of a row of parked cars
  longhaul: [[0, 5], [0, 10], [0, 15]], lastgas: [[0, -5], [0, 5], [0, 10]], visitors: [[0, -10], [0, -5], [0, 5]],
  halo: [[0, 5], [-15, 0], [-15, 5]],
  workshop: [[3, 7], [18, 7]],
  store_east: [[20, 0], [36, 0]],                // both before it: behind it the road's verge lies a quarter of a metre over the court
};
const STORE = [[-20, 0], [20, 0]];            // along a store's free lane (spots.js LANE), one behind the other: it is one car wide and a half
const turned = (h) => ((h + 180) % 360 + 360) % 360 - 180;

// the bays beside the main spot, one to each side in turn: they are turned about the hub's middle
function hubPits(p, cars) {
  const row = roofPlan(hubSizes(cars)).rows[0], all = Math.min(HUB, row.open.length), out = [];
  for (let i = 0; i < all; i++) { const k = (i % 2 ? 1 : -1) * Math.ceil(i / 2), a = k * row.da, r = k ? 1 - OUT / Math.hypot(p.x, p.z) : 1, c = Math.cos(a) * r, s = Math.sin(a) * r; out.push({ x: p.x * c - p.z * s, z: p.x * s + p.z * c, heading: turned(p.heading + a * 180 / Math.PI) }); }
  return out;
}
export function pitsOf(cars) {
  const out = [];
  for (const p of placesOf(cars)) {
    const by = BY[p.id] || (p.id.startsWith('store_') ? STORE : null); if (!by && p.id !== 'hub') throw new Error(`pits: the table has a place "${p.id}" and nobody has said where its pits are`);
    const a = p.heading * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), own = by ? [[0, 0], ...by].map(([u, v]) => ({ x: p.x + c * u - s * v, z: p.z + s * u + c * v, heading: p.heading })) : hubPits(p, cars);
    for (const q of own) out.push({ n: out.length, place: p.id, x: q.x, y: p.y, z: q.z, heading: q.heading });
  }
  return out;
}
