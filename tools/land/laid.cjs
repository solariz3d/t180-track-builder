'use strict';
// tools/land/laid.cjs: GROUND LAID BETWEEN THE LEGS OF A ROAD, for tools/land/highrock.cjs: a bowl the rock has fallen out of, with a road winding up it. Inside an outline the ground
// goes from the height of one leg to that of the next, steepest half way between them, in broken courses with ledges; past the outline it goes back to what stood there, by a wall
// upward and by a slope of loose rock downward.
//
//   laid({ noise, ss }, [{ poly, legs, wall?, fall?, course? }]) -> (x, z, h) => the new height
//     poly     [[x, z], ...]      the outline, ragged when it is made
//     legs     [[x, z, y], ...]   places whose height the ground takes: points along the road, some 12 m apart, and any others a hand has set (the floor before the bowl)
//     wall     up to 1: how steep the rock past the outline rises (left out: 3.2); fall: how steep it goes down there (0.7)
//     course   [m, 0 to 1]        how thick a course of the rock is, and how much of it stands upright (left out: [23, 0.7])
const LEANS = 55, STANDS = 7, MORE = 1.5, LESS = 3.5;   // m, up to 1: as in highrock.cjs, past LEANS the rock beside it is left to stand. MORE, LESS: m the ground may stand over and under and still be left alone, so the second asking keeps the gullies the rain has made; not beside the road, or it runs in a trench as deep as MORE, with a bank close by the driver
module.exports = function laid({ noise, ss }, lays) {
  const all = lays.map((l) => { const X = l.poly.map((p) => p[0]), Z = l.poly.map((p) => p[1]); return { wall: 3.2, fall: 0.7, course: [23, 0.7], ...l, box: [Math.min(...X) - 140, Math.max(...X) + 140, Math.min(...Z) - 140, Math.max(...Z) + 140] }; });
  const outOf = (poly, x, z) => { let d = 1e9, inside = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[j], [bx, bz] = poly[i], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside; } return inside ? -d : d; };
  return (x, z, h) => {
    for (const { poly, legs, wall, fall, course: [thick, upright], box } of all) {
      if (x < box[0] || x > box[1] || z < box[2] || z > box[3]) continue; const d = Math.max(0, outOf(poly, x, z) + 9 * noise(x / 38, z / 38) + 4 * noise(x / 13 + 5, z / 13));
      let w = 0, y = 0, least = 1e9; for (const [ax, az, ay] of legs) { const q = (x - ax) ** 2 + (z - az) ** 2, k = 1 / (q * Math.sqrt(q) + 60); w += k; y += k * ay; if (q < least) least = q; } y /= w;
      // the courses and the lumps, none of them beside the road: there the ground is the road's
      const by = ss(12, 34, Math.sqrt(least)), v = (y + 9 * noise(x / 95, z / 95 + 4) + 4 * noise(x / 31 + 8, z / 31)) / thick, f = v - Math.floor(v);
      y += by * (upright * thick * (ss(0.35, 0.75, f) - f) + 4 * noise(x / 40 + 2, z / 40) + 2 * noise(x / 13, z / 13 + 6));
      const up = y - 0.2 * (1 - by) + MORE * by + wall * Math.min(d, LEANS) + STANDS * Math.max(0, d - LEANS), down = y - LESS - fall * d; h = Math.max(down, Math.min(up, h));
    }
    return h; };
};
