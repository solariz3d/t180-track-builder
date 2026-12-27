// app/home/world/areas/stops/west.js: LONG HAUL, where the road to the nuclear plant leaves the rim road: a haulage stop of the seventies. One great flat canopy whose whole
// ceiling is a sheet of light, four islands under it, a glass counter house behind, bays for lorries, and a sign one reads from a kilometre off.
import { island } from './things.js';
import { put, stand, mark, prints, rnd } from '../../props/index.js';
import { STOP } from '../../props/stop.js';
import { piece, front, floor, kerbs, grass, along, wear } from './build.js';
const pump = (w, x, z, cap, ry) => put(w, 'pump', x, z, ry, { y: 0.22, paint: cap }), bench = (w, x, z, paint, ry = 0) => put(w, 'bench', x, z, ry, { y: 0.2, paint }), lorry = (w, x, z, paint, stripe, ry = 0) => put(w, 'rig', x, z, ry, { y: 0.06, cab: 'flat', load: 'box', paint });
const SLAB = { x: 0, z: 5, w: 43, d: 17 };
// the row that keeps lorries off the sand by the junction: x, z, how big
const STONES = [[33, 49.5, 0.5], [30.2, 47.2, 0.42], [27.6, 44.6, 0.62], [25.2, 41.8, 0.38], [23.4, 38.6, 0.55], [22.4, 35.2, 0.46], [36.4, 50.6, 0.36], [40.2, 50.4, 0.58], [43.8, 49, 0.44], [46.6, 46.4, 0.66], [48.4, 42.8, 0.4], [49.8, 39, 0.52], [51.4, 35, 0.42], [52.6, 30.8, 0.56]];
export function make(w, high) {
  // the yard is the road's own tar (hub/roads_yards.js); clean under the canopy only
  w.box('concrete', SLAB.w, 0.4, SLAB.d, SLAB.x, -0.335, SLAB.z); floor(w, SLAB, 0.085);
  for (const [i, [x, z, r]] of STONES.entries()) w.at(x, high(x, z), z, { ry: i * 2.4, rx: 0.3 * Math.sin(i * 5) }, () => { w.ball('sandstone', r, 0, r * 0.35, 0, 1); if (i % 3 === 0) w.ball('sandstone', r * 0.45, r * 1.1, r * 0.1, 0.2, 1); });
  // the canopy: 44 x 14.6, its underside at 5.5
  const Z = 5; put(w, 'canopy', 0, Z, 0, { y: 0, wide: 44, deep: 14.6, under: 5.42, thick: 1.3, paint: 'orange', posts: [], lamps: [12, 4] });
  for (const k of [-1, 1]) { w.at(0, 0, Z, k > 0 ? 0 : Math.PI, () => { w.box('brown', 13.4, 1.55, 0.16, 0, 5.5, 7.42); w.sign('cream', 'tubegold', 'LONG HAUL', 0.95, 0, 5.8, 7.5); }); }
  for (const [i, x] of [-16.5, -5.5, 5.5, 16.5].entries()) { island(w, 9.6, x, Z, Math.PI / 2); for (const k of [-1, 1]) { stand(w, STOP, 'post', { x, y: 0.2, z: Z + k * 3.7, size: [1.7, 1.32, 1.7], paint: 'old ochre', turn: k > 0 ? 0 : Math.PI }); stand(w, STOP, 'postfoot', { x, y: 0.2, z: Z + k * 3.7, size: [1.62, 1, 1.62], seen: 'mustard' }); pump(w, x, Z + k * 1.5, i % 2 ? 'orangegloss' : 'redgloss', Math.PI / 2); } put(w, 'bin', x, Z, i * 1.3, { y: 0.22, paint: 'orange' }); put(w, 'bucket', x + 0.3, Z + 0.55, i, { y: 0.22 }); }
  // the counter house: a shop's front under a deep flat roof, its end wall of stone
  w.at(-10, 0, -17.6, 0, () => { w.box('concrete', 18.6, 0.2, 7.6, 0, -0.02, 0.6); w.box('sandstone', 12.9, 0.7, 5.7, 2.5, 0.2, -0.1); w.box('shopglass', 12.85, 2.25, 5.75, 2.5, 0.88, 0); w.box('sandstone', 5, 3.3, 6.3, -6.7, 0.2, 0); w.box('brown', 12.9, 0.62, 5.9, 2.5, 2.62, 0.02);
    front(w, -3.42, 0.2, 2.96, 'wbwdwbw'); w.box('shopglass', 12.2, 2.35, 0.02, 2.7, 0.24, 2.87); for (const k of [0, 1, 2]) piece(w, k === 1 ? 'shopbill' : 'shopwin', 8.96, 0.2, 1.75 - k * 1.75, Math.PI / 2); put(w, 'canopy', 0, 0.8, 0, { y: 0, wide: 20, deep: 9, under: 3.14, thick: 0.72, paint: 'orange', posts: [], lamps: [5, 1] });
    piece(w, 'unit', -5, 3.8, -0.6, 0.1); piece(w, 'unit', 3.6, 3.8, -1, Math.PI); piece(w, 'meter', -9.24, 0.2, 0.6, -Math.PI / 2, { near: true });
    w.neon('tubecoral', 'OPEN', 0.36, 6.2, 2.12, 3.05, 0.02); w.box('brown', 4.3, 1.0, 0.08, -6.7, 2.06, 3.17); w.sign('cream', 'tubegold', 'DIESEL', 0.62, -6.7, 2.2, 3.21); bench(w, -8, 3.75, 'orange'); piece(w, 'vending', 8.6, 0.2, 3.65, 0, { paint: 'red' }); put(w, 'icebox', -5.5, 3.66, 0, { y: 0.2, paint: 'sky' }); put(w, 'bin', -3.7, 3.7, 0.4, { y: 0.2, paint: 'brown' }); });
  floor(w, { x: -10, z: -17, w: 18.6, d: 7.6 }, 0.2); kerbs(w, -19.4, -0.6, -13.1);
  for (let k = 0; k < 2; k++) for (let i = 0; i < 4 - k; i++) put(w, 'tyre', 2.4 + k * 0.95, -14.2, i * 1.7 + k, { y: 0.06 + i * 0.205 }); w.cyl('ochre', 0.24, 0.24, 1.7, 5.4, 0, -14.2, { seg: 12 }); w.ball('ochre', 0.26, 5.4, 1.7, -14.2); w.ring('black', 0.3, 0.035, 5.4, 0.95, -13.93, { seg: 20 }); w.bars('cream', 'AIR', 0.24, 5.4, 1.3, -13.94, { d: 0.03 });
  // the tanks behind, side by side in their own low wall
  for (const x of [-46.5, -42.5, -38.5]) { w.cyl('white', 1.45, 1.45, 8, x, 2.1, -20.4, { axis: 'z', seg: 24 }); for (const k of [-1, 1]) { w.ball('white', 1.45, x, 2.1, -20.4 + k * 3.55); w.box('concrete', 2.2, 1.1, 0.5, x, 0, -20.4 + k * 2.4); } w.cyl('orange', 1.47, 1.47, 0.7, x, 2.1, -20.4, { axis: 'z', seg: 24 }); w.cyl('grey', 0.06, 0.06, 1.6, x, 3.4, -21.6, { seg: 8 }); }
  for (const [a, b, c, d] of [[13.4, 0.3, -42.5, -14.8], [13.4, 0.3, -42.5, -26]]) w.box('concrete', a, 0.8, b, c, 0, d); for (const x of [-49.2, -35.8]) w.box('concrete', 0.3, 0.8, 11.5, x, 0, -20.4);
  // where one stops: six bays for cars, three for lorries, a weigh plate beside them
  w.bays(6, 5, -26.4, 6.9); w.bays(3, 34, -26.4, 19, 5.2); lorry(w, 41.8, -18.6, 'orange', 'ochre'); w.box('grey', 4.2, 0.02, 17, 30.2 - 0.6, 0.06, -9.6 + 0.6); w.box('ochre', 4.5, 0.012, 17.3, 29.6, 0.06, -9);
  // arrows: in on the one side of the open front, out on the other
  for (const [x, dir] of [[-38, -1], [-28, 1]]) w.at(x, 0.062, 19, dir > 0 ? Math.PI : 0, () => { w.box('white', 0.24, 0.012, 2.6, 0, 0, 0.6); w.plan('white', [[-0.75, -0.6], [0.75, -0.6], [0, -2.1]], 0.012); });
  // the sign: two posts and four slabs of colour, 19 m
  w.at(24, 0, 23.4, -0.5, () => { for (const k of [-1, 1]) w.box('brown', 0.55, 13.5, 0.55, k * 3.4, 0, 0); w.box('concrete', 9, 0.6, 1.8, 0, 0, 0); let t = 11.4; for (const [c, h] of [['brown', 1.1], ['orange', 1.1], ['ochre', 1.1]]) { w.box(c, 11.6, h, 0.9, 0, t, 0); t += h; } w.box('cream', 11.6, 4.1, 0.9, 0, t, 0);
    for (const r of [0, Math.PI]) w.at(0, 0, 0, r, () => { w.sign('brown', 'tubegold', 'LONG', 1.45, 0, 16.9, 0.45, { t: 0.29 }); w.sign('brown', 'tubegold', 'HAUL', 1.45, 0, 15.0, 0.45, { t: 0.29 }); w.box('brown', 5.6, 1.5, 0.5, 0, 8.6, 0); w.sign('cream', 'tubewhite', 'DIESEL', 0.8, 0, 8.95, 0.25); w.tube('tubegold', [[-5.75, 11.45, 0.5], [5.75, 11.45, 0.5]], 0.05); }); });
  // what thirty years of lorries leave: oil and drips beside each pump and in every bay, their tyres' way in under the roof and out behind it; and grass where no wheel goes
  const r = rnd(31); wear(w, [-16.5, -5.5, 5.5, 16.5].flatMap((x) => [-1, 1].map((k) => [x, Z + k * 1.5, Math.PI / 2])));
  for (const x of [-11.6, -10.4, 0.7, 11.4]) prints(w, [[x + 7, 34], [x + 2.4, 25], [x, 15], [x, 4], [x + 0.2, -4], [x + 4, -9.4], [x + 13, -10.4]], 0.75); prints(w, [[44, 14], [40, 2], [30, -5], [14, -8.4], [-4, -9.6], [-24, -9], [-40, 0], [-46, 14], [-44, 32]], 0.8);
  for (let i = 0; i < 6; i++) if (r() < 0.85) mark(w, r() < 0.6 ? 'oil' : 'drips', 7.1 + i * 4.2 + r() - 0.5, -24 + r() * 1.4, 1.1 + r(), r() * 6.28, 0.85); for (let i = 0; i < 9; i++) mark(w, i % 3 ? 'drips' : 'oil', 36 + r() * 13, -22 + r() * 16, 1.4 + 1.8 * r(), r() * 6.28, 0.85); for (const [x, z, s] of [[-30, 6, 3], [22, 10, 2.4], [-26, -4, 2.2], [9, -9, 2.8], [30, 6, 2]]) mark(w, 'drips', x, z, s, r() * 6.28, 0.7);
  grass(w, [...along([-19.6, -21.4], [-1, -21.4], 26, 3), ...along([-49.6, -14.4], [-49.6, -26.4], 14, 4), ...along([-49.6, -26.6], [-35.4, -26.6], 18, 5), ...along([20, 22.4], [28.4, 26.6], 20, 6, 0.7), ...STONES.map(([x, z, q]) => [x + q * 0.9, z + 0.2]), ...STONES.map(([x, z, q]) => [x - q * 0.7, z - q * 0.6]), ...along([-19.5, -13.6], [-19.5, -20.6], 9, 8)], 41);
  // (six lights under the roof do the work of eight; the two set free stand over the lorries' yard: west_more.js)
  const L = []; for (const x of [-15, 0, 15]) for (const z of [0.6, 9.4]) L.push({ at: [x, 3.5, z], power: 6.5, reach: 22, colour: [1, 0.93, 0.8] });
  return { yard: 'station west', feet: [{ x: 0, z: 40, w: 104, d: 34 }], paved: [SLAB, { x: -10, z: -17, w: 19, d: 8 }], lamps: [...L, { at: [-8, 2.7, -12.5], power: 3, reach: 13 }, { at: [40, 7.5, -8], power: 7, reach: 22, colour: [1, 0.86, 0.64] }, { at: [24, 9, 27], power: 4, reach: 17 }, { at: [18, 6.5, -16], power: 5, reach: 18, colour: [1, 0.86, 0.64] }] };
}
