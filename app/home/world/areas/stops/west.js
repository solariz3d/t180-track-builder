// app/home/world/areas/stops/west.js: LONG HAUL, where the road to the nuclear plant leaves the rim road: a haulage stop of the seventies. One great flat canopy whose whole
// ceiling is a sheet of light, four islands under it, a glass counter house behind, bays for lorries, and a sign one reads from a kilometre off.
import { island, pump, lorry, tyre, bench } from './things.js';
const SLAB = { x: 0, z: 5, w: 43, d: 17 };
// the row that keeps lorries off the sand by the junction: x, z, how big
const STONES = [[33, 49.5, 0.5], [30.2, 47.2, 0.42], [27.6, 44.6, 0.62], [25.2, 41.8, 0.38], [23.4, 38.6, 0.55], [22.4, 35.2, 0.46], [36.4, 50.6, 0.36], [40.2, 50.4, 0.58], [43.8, 49, 0.44], [46.6, 46.4, 0.66], [48.4, 42.8, 0.4], [49.8, 39, 0.52], [51.4, 35, 0.42], [52.6, 30.8, 0.56]];
export function make(w, high) {
  // the yard is the road's own tar (hub/roads_yards.js); clean under the canopy only
  w.box('concrete', SLAB.w, 0.4, SLAB.d, SLAB.x, -0.32, SLAB.z);
  for (const [i, [x, z, r]] of STONES.entries()) w.at(x, high(x, z), z, { ry: i * 2.4, rx: 0.3 * Math.sin(i * 5) }, () => { w.ball('sandstone', r, 0, r * 0.35, 0, 1); if (i % 3 === 0) w.ball('sandstone', r * 0.45, r * 1.1, r * 0.1, 0.2, 1); });
  // the canopy: 44 x 14.6, its underside at 5.5
  const Z = 5, bands = [['brown', 0.34], ['orange', 0.3], ['ochre', 0.3], ['cream', 0.34]]; w.box('white', 43.6, 1.1, 14.2, 0, 5.56, Z); let y = 5.42; for (const [c, h] of bands) { w.box(c, 44, h, 14.6, 0, y, Z); y += h; } w.box('brown', 44.3, 0.1, 14.9, 0, y, Z);
  // its ceiling: pale, with four rows of lamp panels set in it
  w.plate('white', [[-21.5, 5.47, Z - 6.8], [21.5, 5.47, Z - 6.8], [21.5, 5.47, Z + 6.8], [-21.5, 5.47, Z + 6.8]], 0.05, 'soffit'); for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) { const x = (i - 5.5) * 3.6, z = Z + (j - 1.5) * 3.4; w.box('grey', 1.9, 0.04, 0.95, x, 5.372, z); w.box('ceiling', 1.72, 0.03, 0.77, x, 5.352, z); }
  for (const k of [-1, 1]) { w.at(0, 0, Z, k > 0 ? 0 : Math.PI, () => { w.box('brown', 13.4, 1.55, 0.16, 0, 5.5, 7.42); w.sign('cream', 'tubegold', 'LONG HAUL', 0.95, 0, 5.8, 7.5); }); }
  for (const [i, x] of [-16.5, -5.5, 5.5, 16.5].entries()) { island(w, 9.6, x, Z, Math.PI / 2); for (const k of [-1, 1]) { w.box('ochre', 0.62, 5.3, 0.62, x, 0.15, Z + k * 3.7); w.box('brown', 0.7, 0.7, 0.7, x, 0.15, Z + k * 3.7); pump(w, x, Z + k * 1.5, i % 2 ? 'orangegloss' : 'redgloss', Math.PI / 2); } w.box('orange', 0.5, 0.75, 0.4, x, 0.22, Z); }
  // the counter house: glass on three sides under a deep flat roof
  w.at(-10, 0, -17.6, 0, () => { w.box('concrete', 19, 0.2, 8, 0, 0, 0.6); w.box('sandstone', 18, 0.7, 6, 0, 0.2, 0); w.box('glass', 17.8, 2.1, 5.8, 0, 0.9, 0); w.box('sandstone', 5, 3.3, 6.3, -6.7, 0.2, 0); for (let i = 0; i < 8; i++) w.box('brown', 0.09, 2.1, 0.09, -3.6 + i * 1.75, 0.9, 2.92); w.box('brown', 20, 0.24, 9, 0, 3.12, 0.8); w.box('orange', 20.1, 0.2, 9.1, 0, 3.36, 0.8); w.box('ochre', 20.2, 0.2, 9.2, 0, 3.56, 0.8);
    w.box('chrome', 1.9, 2.2, 0.08, 1.7, 0.3, 2.98); w.box('glass', 1.7, 2.0, 0.1, 1.7, 0.4, 2.98); w.neon('tubecoral', 'OPEN', 0.42, 5.2, 2.2, 3.05, 0.02); w.box('brown', 4.3, 1.1, 0.08, -6.7, 1.68, 3.17); w.sign('cream', 'tubegold', 'DIESEL', 0.62, -6.7, 1.92, 3.21); for (let i = 0; i < 3; i++) w.box('grey', 1.6, 0.8, 1.6, -5 + i * 4.4, 3.76, -0.6); bench(w, -6.6, 4.0, 'orange'); w.box('red', 0.9, 1.75, 0.7, 7.9, 0.2, 3.5); w.box('tubewhite', 0.7, 0.9, 0.02, 7.9, 0.85, 3.86); });
  for (let k = 0; k < 2; k++) for (let i = 0; i < 4 - k; i++) tyre(w, 2.4 + k * 0.95, 0.2 + i * 0.27, -14.2); w.cyl('ochre', 0.24, 0.24, 1.7, 5.4, 0, -14.2, { seg: 12 }); w.ball('ochre', 0.26, 5.4, 1.7, -14.2); w.ring('black', 0.3, 0.035, 5.4, 0.95, -13.93, { seg: 20 }); w.bars('cream', 'AIR', 0.24, 5.4, 1.3, -13.94, { d: 0.03 });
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
  const L = []; for (const x of [-16.5, -5.5, 5.5, 16.5]) for (const z of [0.6, 9.4]) L.push({ at: [x, 4.6, z], power: 10, reach: 20, colour: [1, 0.93, 0.8] });
  return { yard: 'station west', feet: [{ x: 0, z: 40, w: 104, d: 34 }], paved: [SLAB, { x: -10, z: -17, w: 19, d: 8 }], lamps: [...L, { at: [-8, 2.7, -12.5], power: 3, reach: 13 }, { at: [40, 7.5, -8], power: 7, reach: 22, colour: [1, 0.86, 0.64] }, { at: [24, 9, 27], power: 4, reach: 17 }, { at: [18, 6.5, -16], power: 5, reach: 18, colour: [1, 0.86, 0.64] }] };
}
