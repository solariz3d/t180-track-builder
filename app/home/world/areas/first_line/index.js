// app/home/world/areas/first_line/index.js: THE FIRST LINE. Before the road went round the tower of rock somebody staked it straight on: a row of old stakes that leaves the road where it
// begins to bend, crosses the sand, climbs the loose rock and stops at the cliff; and comes out again on the far side, still in line, down to the road. A tripod stands over its mark at the foot.
// One straight line, own x = 0: +z is back toward the road's bend, -z into the rock. The origin is under the tripod. Every height is asked of the land.
// Nothing here explains itself: no sign, no words.
import { raise, rnd, sees } from '../../props/index.js';

const GAP = 7;   // m between two stakes
// how large a stake is, z along: to the knee by the road, and larger the nearer the rock, where the eye is 300 m off and one to the knee is not seen at all. Whoever it was grew surer as they went
const sizeAt = (z) => { const t = z > 0 ? Math.min(1, Math.max(0, (246 - z) / 250)) : z > -120 ? 1 : (z + 278) / 100; return 1 + 1.9 * Math.min(1, Math.max(0, t)); };
// the two rows, metres along own z, from the road's side of each: they begin off its shoulder and end where the rock stands upright
export const ROWS = [[246, -86], [-178, -278]];
export const stakes = () => ROWS.flatMap(([from, to]) => { const n = Math.round((from - to) / GAP); return Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n); }).filter((z) => Math.abs(z) > 2.4);   // none under the tripod

// a stake and its scrap of ribbon, which the same wind has blown the same way for years
function stake(w, r, x, y, z) { const k = sizeAt(z), TALL = 0.72 * k, THICK = 0.095 * k;
  w.at(x, y, z, { ry: (r() - 0.5) * 0.5, rx: (r() - 0.5) * 0.09, rz: (r() - 0.5) * 0.09 }, () => { w.box('timber', THICK, TALL + 0.35, THICK * 0.6, 0, -0.35, 0); w.box('white', THICK + 0.012, TALL * 0.24, THICK * 0.6 + 0.012, 0, TALL * 0.77, 0); w.box('sky', THICK + 0.02, 0.06 * k, THICK * 0.6 + 0.02, 0, TALL * 0.7, 0); });
  const long = (0.3 + 0.2 * r()) * k, hang = 0.5 + 0.5 * r(); w.at(x, y + TALL * 0.74, z, { ry: 0.7 + 0.5 * (r() - 0.5) }, () => { w.box('sky', long, 0.07 * k, 0.008, long / 2 + 0.03, -0.02 - long * hang * 0.35, 0, { rz: -hang * 0.7 }); });
}
// the tripod, its line and bob, and the mark they hang over
function tripod(w, ground) {
  const HEAD = 1.62, OUT = 0.62, y = ground(0, 0), slab = sees(w, 0, 0, { wide: 0.5, long: 0.5 }).y;
  w.at(0, slab, 0, 0.4, () => { w.box('sandstone', 0.46, 0.2, 0.4, 0, -0.15, 0); w.cyl('mustard', 0.055, 0.055, 0.012, 0, 0.05, 0, { seg: 16 }); w.fine(() => { w.box('black', 0.07, 0.003, 0.006, 0, 0.0615, 0); w.box('black', 0.006, 0.003, 0.07, 0, 0.0615, 0); }); });
  for (const a of [0.5, 2.6, 4.7]) { const c = Math.cos(a), s = Math.sin(a), g = ground(OUT * c, OUT * s), at = (t, off) => [c * (0.07 + (OUT - 0.07) * t) - s * off, y + HEAD + (g - 0.05 - y - HEAD) * t, s * (0.07 + (OUT - 0.07) * t) + c * off];
    for (const k of [-1, 1]) w.tube('timber', [at(0, 0.05 * k), at(0.62, 0.028 * k)], 0.017, 6); w.tube('timber', [at(0.42, 0), at(0.97, 0)], 0.022, 6); w.tube('mustard', [at(0.95, 0), at(1.02, 0)], 0.026, 6); w.fine(() => w.tube('mustard', [at(0.6, -0.05), at(0.6, 0.05)], 0.02, 6)); }
  w.cyl('timber', 0.13, 0.13, 0.045, 0, y + HEAD - 0.02, 0, { seg: 14 }); w.cyl('mustard', 0.07, 0.07, 0.03, 0, y + HEAD + 0.025, 0, { seg: 14 });
  const bob = slab + 0.09; w.tube('cream', [[0, y + HEAD - 0.02, 0], [0, bob + 0.12, 0]], 0.004, 4); w.cyl('mustard', 0.003, 0.03, 0.085, 0, bob, 0, { seg: 12 }); w.cyl('mustard', 0.03, 0.012, 0.035, 0, bob + 0.085, 0, { seg: 12 });
}
// what was put down beside it: the stakes that were left over, a mallet, and a lantern that still burns
function left(w, ground) {
  const g = (x, z) => ground(x, z), x = 1.25, z = 0.55; w.at(x, g(x, z), z, 0.9, () => { const spot = [[-0.1, 0.03], [0, 0.03], [0.1, 0.03], [-0.05, 0.1], [0.05, 0.1], [0, 0.17]]; spot.forEach(([a, h], i) => w.box('timber', 0.085, 0.055, 0.95, a, h - 0.03, 0.03 * ((i * 7) % 3 - 1), { ry: 0.02 * ((i * 5) % 3 - 1) })); w.box('sky', 0.31, 0.17, 0.04, 0, 0, 0.2); });
  w.at(-1.05, g(-1.05, 0.7), 0.7, 2.2, () => { w.tube('timber', [[0, 0.05, 0], [0.62, 0.035, 0]], 0.017, 6); w.cyl('trunk', 0.055, 0.055, 0.17, 0, 0.055, 0, { axis: 'z', seg: 10 }); });
  const lx = -0.75, lz = -0.62, y = g(lx, lz); w.at(lx, y, lz, 0.3, () => { w.cyl('black', 0.085, 0.075, 0.07, 0, 0, 0, { seg: 12 }); w.cyl('bulb/cream/0.8', 0.05, 0.055, 0.13, 0, 0.07, 0, { seg: 12 }); w.cyl('black', 0.075, 0.03, 0.06, 0, 0.2, 0, { seg: 12 }); w.fine(() => { for (const k of [-1, 1]) w.tube('black', [[0.07 * k, 0.05, 0], [0.07 * k, 0.24, 0]], 0.006, 4); w.ring('black', 0.075, 0.005, 0, 0.25, 0, { seg: 14, arc: Math.PI }); }); });
  return { at: [lx, y + 0.3, lz], power: 2.4, reach: 12, colour: [1, 0.72, 0.4] };
}

export async function build(ctx, place, kit) {
  const r = await raise(ctx, place, kit, (w, ground) => { const chance = rnd(406); w.stood = [{ x: 0, z: 0, r: 2 }]; for (const z of stakes()) { stake(w, chance, 0, ground(0, z), z); w.stood.push({ x: 0, z, r: 0.5 }); } tripod(w, ground); return { lamps: [left(w, ground)] }; }, { name: 'first_line', radius: 40, size: 1024 });
  r.tick = null;   // nothing here moves
  return r; }
