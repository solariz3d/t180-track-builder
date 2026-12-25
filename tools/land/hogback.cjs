'use strict';
// tools/land/hogback.cjs: WHAT SHUTS THE LAND BEHIND THE HIGH ROADS, for tools/hub-land.cjs. Some roads run along tops that lie open to the outside, and a car may fall down any drop, so
// only a step UP holds one. On the tops that step would stand in the road's own view, for they lie level with the tar. So it stands where the view goes over it:
//   behind the north rim    on the plain at the cliff's foot, some 320 m under the road: a dry wash with a sheer far bank, and a few great slabs of a tilted bed standing on it
//   under the west rim      on the plain at the foot of the outer cliffs, some 430 m under the road: a wash as in the north, with its far bank a little way out
//   under the rim loop's north     on the plain round the foot of the north-west mesas, from the west rim's wash to the long valley: the same, eleven kilometres of it, some 110 m out
//   past the river road's top   across the neck between the last mesa and the gorge, some 200 m on: a gully that drains into the gorge, its far bank
//                           no higher than the ground was, for two mesas far off are what one sees from there
//   under the east rim      at its furthest bend, the same wash and slabs on the plain below; and in two narrow side canyons behind its first mesa, a dry fall across the floor
// The step is never less than `least`, slabs or none, and that is what shuts it; the slabs are few and uneven, so nobody sees a fence.
//
//   hogback({ noise, ss, mix }) -> { raise(x, z, h, first), NEAR, FAR }
//     raise    the ground there, h what it was. Past a line's reach it gives h back. first: true, only the lines made before the roads; left out, only the others
//     NEAR     points that want the 5 m grid: a step made for that is no step on a coarser one; FAR those that want the 10 m one
const BED = 5;   // m: how thick the beds of a slab's back are
//   p       the line of the step, the outside on its left as it runs, both ends in rock no car climbs. It goes round the foot of a slope, never across one that falls toward it: a step laid there would end lower than where the car stands
//   least   m from the foot to the top of the step, upright: the grid gives it the only slope it has. Where the line runs slantwise over a 5 m grid the step comes in two halves, and each must be more than a car climbs: under 21 it is a way out, and under 27 on a 10 m grid. wash: how many of them are dug, where the ground is not higher than `low`; `wide` m back from the step the wash begins
//   grid    the coarsest grid the step is made for
//   slope   m more where the ground is higher than that, for there it climbs along the step
//   top     from where up the step fades to nothing, m: its ends stand in cliffs, and on top of those it would be a spike
//   dip     how the ground behind the step falls away again. sway: m the line is moved to and fro
//   slabs   [m along, height over the plain, length, how steep its back falls]
//   first   true: made before the roads are cut and not after, so it never digs a road's bed: this one runs on along the top behind the south face's road, some 50 m from the lip, and ends on the cliff over it. That road's wall alone shuts nothing: worn by the rain it can be climbed slantwise
const LINES = [
  { p: [[-3335, 4425], [-3375, 4450], [-3385, 4535], [-3396, 4618], [-3525, 4622], [-3600, 4548], [-3680, 4502], [-3760, 4482], [-3850, 4440], [-4010, 4462], [-4190, 4420], [-4330, 4398], [-4430, 4290], [-4510, 4130], [-4622, 3980], [-4630, 3790], [-4590, 3620], [-4668, 3440], [-4650, 3300], [-4630, 3205]], least: 24, wash: 12, wide: 75, grid: 5, low: [34, 14], slope: 10, top: [400, 300], dip: 0.11, sway: 20,
    slabs: [[540, 24, 90, 0.8], [775, 52, 190, 0.62], [900, 21, 60, 0.9], [1265, 34, 110, 0.7], [1555, 66, 230, 0.58], [1720, 27, 75, 0.85], [2095, 41, 150, 0.66]] },
  { p: [[-5088, -2755], [-5076, -2860], [-5072, -2940], [-5120, -2980], [-5230, -2945], [-5330, -2930], [-5410, -2885], [-5500, -2885], [-5590, -2920], [-5662, -3000], [-5670, -3080], [-5632, -3135], [-5575, -3160]], first: true, least: 31, wash: 30, wide: 60, grid: 10, low: [500, 470], slope: 0, top: [510, 490], dip: 0.3, sway: 9, slabs: [] },
  { p: [[-5495, 235], [-5600, 222], [-5715, 145], [-5822, -20], [-5895, -180], [-5950, -330], [-5995, -470], [-6010, -600], [-5985, -700], [-5930, -775], [-5880, -800]], least: 26, wash: 12, wide: 60, grid: 5, low: [34, 14], slope: 10, top: [400, 300], dip: 0.11, sway: 14,
    slabs: [[330, 46, 180, 0.6], [520, 22, 65, 0.88], [770, 35, 130, 0.7]] },
  { p: [[-5060, 2480], [-5140, 2455], [-5215, 2400], [-5270, 2330], [-5340, 2270], [-5400, 2200], [-5440, 2140]], least: 29, wash: 13, wide: 45, grid: 5, low: [60, 24], slope: 10, top: [330, 230], dip: 0.16, sway: 7, slabs: [] },
  { p: [[-5430, 1900], [-5385, 1800], [-5355, 1700], [-5352, 1600], [-5380, 1500], [-5400, 1400]], least: 26, wash: 13, wide: 45, grid: 5, low: [60, 24], slope: 10, top: [330, 230], dip: 0.16, sway: 7, slabs: [] },
  { p: [[5170, -3092], [5252, -3036], [5335, -2990], [5412, -2890], [5450, -2720], [5430, -2540], [5460, -2380], [5500, -2200], [5560, -2040], [5570, -1880], [5650, -1760], [5740, -1640], [5720, -1480], [5760, -1320], [5790, -1160], [5810, -980], [5800, -820], [5740, -680], [5610, -590], [5552, -512], [5480, -440], [5395, -355]], least: 40, wash: 15, wide: 90, grid: 10, low: [34, 14], slope: 10, top: [400, 300], dip: 0.09, sway: 24,
    slabs: [[420, 30, 130, 0.7], [760, 58, 230, 0.6], [1040, 26, 90, 0.85], [1580, 44, 170, 0.62], [1960, 72, 260, 0.56], [2200, 30, 100, 0.8], [2760, 49, 190, 0.64], [3080, 27, 90, 0.85]] },
  { p: [[5585, -600], [5650, -500], [5695, -390], [5715, -270], [5732, -140], [5778, 20], [5780, 180], [5780, 340], [5798, 500], [5834, 660], [5822, 820], [5768, 980], [5679, 1105], [5677, 1259], [5780, 1371], [5919, 1428], [6004, 1560], [5939, 1700], [5868, 1836], [5720, 1913], [5588, 2001], [5460, 2075], [5300, 2114], [5189, 2220], [5195, 2330], [5262, 2392], [5330, 2470], [5362, 2560], [5358, 2650], [5328, 2750], [5288, 2900], [5181, 3020], [5083, 3140], [4979, 3247], [4851, 3324], [4821, 3480], [4726, 3620], [4619, 3740], [4559, 3880], [4553, 4040], [4496, 4187], [4340, 4253], [4180, 4271], [4020, 4255], [3860, 4227], [3722, 4282], [3654, 4420], [3633, 4580], [3578, 4738], [3460, 4829], [3326, 4902], [3266, 5059], [3140, 5146], [2983, 5120], [2865, 5225], [2742, 5318], [2622, 5440], [2500, 5553], [2360, 5607], [2200, 5625], [2040, 5623], [1880, 5641], [1742, 5596], [1619, 5522], [1497, 5637], [1360, 5742], [1220, 5802], [1060, 5832], [900, 5839], [743, 5777], [619, 5677], [467, 5676], [358, 5785], [200, 5793], [40, 5840], [40, 5840], [-40, 5775], [-80, 5700], [-100, 5645]], least: 46, wash: 15, wide: 90, grid: 10, low: [34, 14], slope: 10, top: [400, 300], dip: 0.09, sway: 18,
    slabs: [[700, 30, 130, 0.7], [1540, 58, 230, 0.6], [2630, 26, 90, 0.85], [3710, 47, 180, 0.62], [4920, 72, 260, 0.56], [5680, 28, 100, 0.8], [6930, 52, 200, 0.63], [8210, 33, 120, 0.72], [9360, 61, 240, 0.58], [10480, 28, 90, 0.85]] },
];
module.exports = function hogback({ noise, ss, mix }) {
  const lines = LINES.map((l) => { const run = [0]; l.p.forEach((q, i) => { if (i) run.push(run[i - 1] + Math.hypot(q[0] - l.p[i - 1][0], q[1] - l.p[i - 1][1])); }); const m = 2 * l.sway + Math.max(l.wide, (l.least - l.wash) / l.dip, ...l.slabs.map((s) => s[1] / s[3] + 20)) + 20, X = l.p.map((q) => q[0]), Z = l.p.map((q) => q[1]); return { ...l, run, box: [Math.min(...X) - m, Math.max(...X) + m, Math.min(...Z) - m, Math.max(...Z) + m] }; });
  // m past the step, more than 0 on the outside, and m along it; null past its ends
  function beside({ p, run, sway }, x, z) {
    const a = x + sway * noise(x / 130 + 3, z / 130) + 0.3 * sway * noise(x / 31, z / 31 + 8), b = z + sway * noise(x / 130 - 6, z / 130 + 2) + 0.3 * sway * noise(x / 31 + 5, z / 31); let best = null;
    for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], dx = p[i][0] - ax, dz = p[i][1] - az, raw = ((a - ax) * dx + (b - az) * dz) / (dx * dx + dz * dz), t = Math.min(1, Math.max(0, raw)), px = a - ax - dx * t, pz = b - az - dz * t, d = Math.hypot(px, pz), off = (dz * px - dx * pz) / Math.hypot(dx, dz);   // off: square to the leg. At a corner both legs are as near, and the one it stands more square to says which side it is on
      if (!best || d < best.d - 1e-6 || (d < best.d + 1e-6 && Math.abs(off) > Math.abs(best.off))) best = { d, off, side: off <= 0 ? -1 : 1, s: mix(run[i - 1], run[i], t), past: (i === 1 && raw < 0) || (i === p.length - 1 && raw > 1) }; }
    return best.past ? null : { d: best.d * best.side, s: best.s }; }
  const beds = (v) => { const k = Math.floor(v / BED); return BED * (k + ss(0.35, 1, v / BED - k)); };
  function raise(x, z, h, first = false) {
    for (const l of lines) { if (!!l.first !== first || x < l.box[0] || x > l.box[1] || z < l.box[2] || z > l.box[3]) continue; const q = beside(l, x, z); if (!q) continue; const dug = l.wash * ss(...l.low, h);   // no wash is cut up a cliff: the step there is all rock
      if (q.d <= 0) { h -= dug * ss(-l.wide, -l.wide * 0.2, q.d); continue; }
      let up = l.least - dug + l.slope * ss(l.low[1], l.low[0], h) + 1.5 * Math.abs(noise(x / 21, z / 21)) - l.dip * Math.max(0, q.d - 8) * (1 + 0.4 * noise(x / 60, z / 60 + 4));
      // a slab is highest near one end, broken off short there, and runs out toward the other; no two crests are level
      for (const [at, tall, long, steep] of l.slabs) { const u = (q.s - at) / long + 0.5; if (u <= 0 || u >= 1) continue; const crest = tall * ss(0, 0.1, u) * (1 - 0.75 * ss(0.3, 1, u)) * (1 - ss(0.86, 1, u)) + 5 * noise(q.s / 23, at), back = Math.max(0, q.d - 0.16 * tall) * steep; up = Math.max(up, crest - beds(back)); }
      h += Math.max(0, up) * ss(...l.top, h); }
    return h; }
  const on = (g) => lines.filter((l) => l.grid === g).flatMap((l) => l.p.slice(1).flatMap((b, i) => [0, 0.5, 1].map((t) => [mix(l.p[i][0], b[0], t), mix(l.p[i][1], b[1], t)])));
  return { raise, NEAR: on(5), FAR: on(10) };
};
