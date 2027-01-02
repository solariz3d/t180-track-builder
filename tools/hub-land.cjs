#!/usr/bin/env node
'use strict';
// node tools/hub-land.cjs [out file]: makes app/home/world/outside/land_1.bin to land_3.bin, pressed: the canyon and the ground round the hub (landfile.js opens them, land.js reads them,
// desert.js draws them). Given an out file, it puts all of the land into that one, to look at, and leaves the hub's own as they are.
// LAND_THREADS=2 in the environment: at most so many threads for the shape, where the machine is wanted for something else (6 without it; the land is the same).
// The same code gives the same land: every random is seeded. Steps: the shape (a plateau cut into ledges, by how far a point lies behind the wall's foot, with
// the floors and gaps that areas/plan.js asks for), rain (droplets that cut gullies and leave fans), then the areas' own ground (pads, terraces, the butte with
// its rake, the shelves over the mouths, pools), then every line of outside/network.js (the river's valley and bed, the flat ground, the roads, the ditches), and
// last the tiles: fine where it matters, coarse where it does not.
const fs = require('fs'), path = require('path'), { Worker, isMainThread, workerData } = require('worker_threads');
const L = require('../app/home/world/outside/land.js'), P_ = require('../app/home/world/areas/plan.js'), K = require('../app/home/world/areas/links.js'), NET = require('../app/home/world/outside/network.js'), { makeEarthwork } = require('./land/earthwork.cjs');
const DRIFT_LINE = require('../app/home/world/outside/drift_line.js'), CIRC = require('../app/home/world/outside/circuit_line.js'), { layRoad } = require('../app/home/world/outside/roadline.js');
const WORN = require('./land/worn.cjs'), HIDE = require('../app/home/world/outside/hidden_line.js'), WELL = require('../app/home/world/areas/well/sums.js'), PEND = require('../app/home/world/areas/pendulum/sums.js');
const { AREAS, polar, toLocal, toWorld, outside } = P_, LAKE = { ...P_.LAKE, arms: P_.LAKE.arms.filter((a) => !a.sheet) };
const OUTSIDE = path.join(__dirname, '../app/home/world/outside'), OUTS = process.argv[2] ? [process.argv[2]] : require('../app/home/world/outside/landfile.js').HALVES.map((n) => path.join(OUTSIDE, n));
const LEAN = isMainThread ? (process.argv.includes('--lean') ? 1 : 0) : workerData[3];   // degrees the beds lean, up toward the lake. Off: desert.js colours the beds by dip() and has to follow it first
const CELL = 5, HALF = L.HALF, N = 2 * HALF / CELL + 1, D2R = Math.PI / 180, t0 = Date.now(), say = (s) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s  ${s}`);

// ---- noise: gradient noise in about [-1, 1], and sums of it ----
const P = new Uint8Array(512); { let s = 90210; const r = () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5 | 0; return ((s ^ (s >>> 13)) >>> 0) / 4294967296; };
  const p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const GX = Float64Array.from({ length: 256 }, (_, i) => Math.cos(i * 2.399963)), GZ = Float64Array.from({ length: 256 }, (_, i) => Math.sin(i * 2.399963));
function noise(x, z) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = i & 255, b = j & 255, f = u * u * u * (u * (u * 6 - 15) + 10), g = v * v * v * (v * (v * 6 - 15) + 10);
  const h = (da, db) => { const q = P[P[a + da & 255] + (b + db & 255)]; return GX[q] * (u - da) + GZ[q] * (v - db); };
  const p = h(0, 0), q = h(1, 0), r = h(0, 1), s = h(1, 1); return ((p + (q - p) * f) * (1 - g) + (r + (s - r) * f) * g) * 1.5; }
const fbm = (x, z, o) => { let s = 0, a = 0.5, f = 1; for (let k = 0; k < o; k++) { s += a * noise(x * f + k * 17.3, z * f - k * 9.1); a *= 0.5; f *= 2.03; } return s; };
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// ---- the plan: each area's floor, joined to the clear ring and to each other by gaps in the wall ----
const at = polar, PATHA = (r) => { const a = L.pathAngle(r); return [r * Math.cos(a), r * Math.sin(a)]; };
// a floor is the footprint and `m` metres more; an area that stands IN the rock (a mouth, a dam) has none of its own
const FLOORS = [['solartower', 90], ['solarfarm', 120], ['nuclear', 110], ['farms', 14], ['grandstand', 60]].map(([n, m]) => ({ p: AREAS[n], f: AREAS[n].footprint, m }));
FLOORS.push({ p: AREAS.base, f: { w: 2800, d: 1160, cx: 0, cz: 105 }, m: 28, ragged: 1.5 });
const B = (x, z) => toWorld(AREAS.base, x, z);
const GAPS = [   // polylines, each with half its width (m) and how rough its sides are (1 as the walls)
  // three run straight out from the hub, so what stands at the end of each is seen from it: the nuclear plant, the solar farm, the stands with the far city beside them
  { w: 165, rough: 0.6, p: [at(21, 1300), at(22.5, 3300)] }, { w: 165, rough: 0.6, p: [at(160, 1300), at(162, 3300)] }, { w: 150, rough: 0.5, p: [at(105, 1300), at(105, 3000)] }, { w: 105, rough: 0.5, p: [at(99.4, 1300), at(99.4, 3000)] },
  { w: 118, p: [at(-61, 1300), at(-58, 1850), [1290, -1800], [1790, -1955], [2330, -2010], [2800, -1990], B(-120, 640)] },
  { w: 150, rough: 0.5, p: [at(P_.DAM_AXIS, 1300), at(P_.DAM_AXIS, 2320)] }, { w: 112, rough: 0.12, p: [at(P_.DAM_AXIS, 2280), at(P_.DAM_AXIS, 2960)] },
  ...LAKE.arms.map((a) => ({ w: a.w, rough: 0.8, p: a.p, bend: true })),
  { w: 165, rough: 0.7, p: [at(99.6, 3900), at(99.4, 6400)] } ];   // the notch the far city shows through
const SOLID = [[AREAS.cave, 420], [AREAS.cliffs, 330], [AREAS.dam, 420]];
const farFromLake = (x, z) => LAKE.arms.every((a) => a.p.every((q, i) => i === 0 || seg(x, z, a.p[i - 1], q) > a.w + 330));
// the side canyons: [half the width at the mouth, then the points it runs through], world metres. A fixed list, so a place that changes moves none of them
const SIDE = [
  [85, [353.3, 3511.1], [502.3, 3555.7], [633.9, 3595.1], [831.7, 3654.4], [987.4, 3701], [1153.4, 3772.4]],
  [51, [1153.4, 3772.4], [1176.1, 3972], [1167.6, 4174.5], [1190.9, 4364.9], [1182.2, 4571.7]],
  [95, [-2178, 3298.7], [-2356.5, 3310.8], [-2502.1, 3320.6], [-2682, 3358.9], [-2827.6, 3368.8], [-3020.8, 3381.8], [-3236.5, 3396.4], [-3455.8, 3411.2], [-3672.7, 3425.8], [-3881.2, 3439.9], [-4084.5, 3453.6]],
  [57, [-3020.8, 3381.8], [-3133.8, 3213], [-3250.6, 3038.4], [-3334.3, 2913.4], [-3424.7, 2778.2]],
  [57, [-3672.7, 3425.8], [-3762.6, 3272.7], [-3858.9, 3127.6], [-3967.5, 2942.8]],
  [70, [-1685.5, 3585.9], [-1772.8, 3744.4], [-1838.8, 3868.1], [-1899.8, 4014.6], [-1994.6, 4186.6], [-2090.8, 4312.7], [-2175.2, 4466], [-2242, 4587.3], [-2321.3, 4731.2], [-2421.5, 4913.2]],
  [42, [-1899.8, 4014.6], [-1765.8, 4176.3], [-1642.4, 4321.2], [-1509.5, 4489.5], [-1403.5, 4623.7], [-1285, 4773.7], [-1192.6, 4890.8]],
  [42, [-2242, 4587.3], [-2378.2, 4547.3], [-2542.9, 4513.4], [-2745.4, 4454], [-2905.8, 4406.9], [-3077.9, 4356.4], [-3228, 4312.3]],
  [42, [-2421.5, 4913.2], [-2303.8, 5013.9], [-2186, 5149.9], [-2050.6, 5265.6], [-1941.8, 5358.7], [-1787.4, 5490.7], [-1641.6, 5615.4]],
  [80, [3924.6, 830.7], [4003.2, 691.1], [4070.7, 534], [4148.3, 396.2], [4234.4, 243.5], [4308.5, 112], [4385.2, -24.2], [4480.8, -193.8], [4585.9, -380.4]],
  [90, [3976.9, 1822.5], [4105.8, 1880.9], [4264.6, 1952.9], [4452, 2037.8], [4628.3, 2104.6], [4809.3, 2186.7], [4970.6, 2259.7], [5129.6, 2314.3], [5295.4, 2350.7], [5418.2, 2406.4]],
  [54, [4628.3, 2104.6], [4738, 1957.8], [4860.7, 1791.3], [4975, 1636]],
  [54, [5129.6, 2314.3], [5265.6, 2225.4], [5413.1, 2120.4], [5575.5, 2008.7], [5721.5, 1918.8], [5864.8, 1825.2]],
  [60, [3327.3, 654], [3262.9, 457.5], [3184.1, 252.7], [3127.1, 59.7], [3098.8, -78.8], [3040.4, -276.7], [2992.5, -439.1]],
  [36, [3098.8, -78.8], [3296.3, -119.9], [3419.2, -168.4], [3552.5, -221.1]],
  [36, [2992.5, -439.1], [3174.7, -529.7], [3293.5, -600]],
  [85, [-4192.6, 1197.9], [-4383.5, 1271.5], [-4578.4, 1346.6], [-4712.5, 1398.2], [-4837, 1446.2], [-5012.6, 1513.9], [-5172.9, 1575.7], [-5335.1, 1638.2], [-5497.6, 1700.8], [-5676.5, 1752.4]],
  [51, [-5172.9, 1575.7], [-5187.2, 1753.1], [-5199.8, 1908.9], [-5214.8, 2094.5], [-5239.1, 2275.3], [-5260.4, 2413.7]],
  [90, [-4030, 38.7], [-4037.1, -145.2], [-4044.3, -329.7], [-4052.6, -546.2], [-4060.7, -755.4], [-4068.2, -949.1], [-4043.7, -1150.8], [-4049.4, -1298.3], [-4057.8, -1515.1], [-4075.6, -1703], [-4084, -1922.1]],
  [54, [-4060.7, -755.4], [-3922.9, -862.1], [-3752.5, -994.1], [-3645.6, -1109.5], [-3503.3, -1242.9], [-3394.7, -1327]],
  [54, [-4043.7, -1150.8], [-4190.7, -1297.7], [-4334.8, -1417], [-4466.1, -1505.8], [-4594.4, -1628.2], [-4726.7, -1754.3]],
  [80, [-3310.3, 1501], [-3256.5, 1687.8], [-3198.7, 1888.7], [-3138.4, 2098], [-3087.2, 2270.3], [-3048.5, 2429.9]],
  [48, [-3138.4, 2098], [-2957.3, 2099], [-2809.9, 2099.7], [-2675.5, 2093], [-2476.6, 2094.1]],
  [90, [3033.9, -3345.1], [2966.6, -3506.9], [2899, -3669.3], [2848.1, -3791.6], [2792.2, -3925.8], [2729.7, -4076.1], [2660.5, -4242.3], [2552.4, -4428], [2468.3, -4630.1]],
  [54, [2660.5, -4242.3], [2822, -4366.4], [2955.7, -4469], [3106.7, -4584.9], [3251.5, -4693.8], [3374.9, -4788.6], [3499.3, -4893.2]],
  [60, [3597.6, -1268.8], [3517.4, -1118.3], [3460, -998.4]],
  [100, [-889.8, -4105.5], [-847.9, -4247], [-783.3, -4456.5], [-740.1, -4602.4], [-692.5, -4763.3], [-641.3, -4936.1], [-598.2, -5081.7], [-563.3, -5254.5], [-525.6, -5462.1], [-479.9, -5630.7]],
  [60, [-692.5, -4763.3], [-494.6, -4776.3], [-292.7, -4789.6], [-126.5, -4800.5], [73.6, -4813.6], [261.7, -4826], [475.8, -4849.1]],
  [60, [-563.3, -5254.5], [-442.2, -5310.3], [-261.4, -5393.5], [-119.3, -5458.9], [9.2, -5518], [188.5, -5571.3], [311.7, -5628]],
  [95, [-2719.1, -3179.8], [-2872.7, -3223.2], [-2999.1, -3267.8], [-3209.5, -3327.3], [-3350.3, -3367.1], [-3523.5, -3430.9], [-3657.9, -3468.9], [-3807.2, -3511.1], [-3959.4, -3554.1], [-4141.8, -3605.6]],
  [57, [-3350.3, -3367.1], [-3401.8, -3242.2], [-3447.8, -3100.2], [-3474, -2970.1], [-3510.5, -2784.2], [-3574.1, -2659.1]],
  [57, [-3807.2, -3511.1], [-3805.4, -3696.9], [-3766, -3908.4], [-3763.9, -4123.3], [-3762.7, -4257]],
  [90, [-1860.9, -4043.5], [-1936, -4215.3], [-2034.1, -4382.3], [-2118.5, -4482], [-2180.3, -4617.3], [-2242.4, -4759.4], [-2316, -4927.8], [-2353.6, -5065.7], [-2418.5, -5214.2]],
  [70, [-1584.4, 222.7], [-1717.2, 241.3], [-1853.8, 278.7], [-2018, 354.2], [-2235.6, 384.8], [-2420.9, 410.9], [-2567.5, 415.1]],
  [42, [-2018, 354.2], [-2064.1, 542.3], [-2108.7, 683.9], [-2139.7, 869.5], [-2170.5, 1054.2], [-2184.1, 1235]],
  [60, [-1538, -441], [-1732.5, -496.8], [-1916.7, -549.6], [-2121.4, -608.3], [-2253.3, -646.1], [-2447.8, -701.9], [-2620.9, -751.5], [-2802.5, -803.6]],
  [36, [-2253.3, -646.1], [-2349.6, -453.4], [-2419.2, -314], [-2497.7, -156.9]],
  [70, [1599, 55.8], [1756.1, 71.1], [1910.1, 76.5], [2043.6, 81.1], [2174.6, 85.7], [2331.1, 91.2], [2463, 80.6], [2601.5, 62.7]],
  [42, [2174.6, 85.7], [2243.7, 275.8], [2294, 434.3], [2338.1, 558.6], [2443, 749.6]],
  [60, [1483.5, -599.4], [1618.2, -653.8], [1790.6, -746.3], [1917.5, -797.5], [2064.8, -857.1], [2210, -932.4], [2356.2, -991.4], [2513.5, -1055]],
  [36, [2064.8, -857.1], [2033.4, -1074.3], [2013.6, -1210.7], [2007.1, -1345.9]],
  [36, [2356.2, -991.4], [2472.5, -854.7], [2573.8, -735.6]],
  [75, [-985.1, 1260.8], [-1080.5, 1383], [-1176.9, 1506.3], [-1294.4, 1656.8], [-1388.9, 1777.7]],
  [45, [-1176.9, 1506.3], [-1315.1, 1458.7], [-1515.6, 1389.6], [-1675.7, 1334.4]],
].map((s) => [s, false]).concat(require('./land/south.cjs')({}).SIDE.map((s) => [s, true])).map(([[w, ...p], south]) => ({ w, p, south, x0: Math.min(...p.map((q) => q[0])) - w - 640, x1: Math.max(...p.map((q) => q[0])) + w + 640, z0: Math.min(...p.map((q) => q[1])) - w - 640, z1: Math.max(...p.map((q) => q[1])) + w + 640 }));
function seg(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };

// narrow lines where the rock has split, 0 to 1
const crack = (x, z, w) => ss(0.84, 1, 1 - Math.abs(noise(x / w, z / w) + 0.15 * noise(x / w * 3.1, z / w * 3.1)));

// how much larger the rock is than the shape written below: its heights, its ledges and the breaks in its faces, all by the same factor, so it keeps its look
const UP = 1.4;
// the three low passes the lake would leave by: the canyons on either side stop short of each other there, [x, z, how far round, how much deeper into the rock]
const DIVIDES = [[3168, 2465, 330, 190], [1335, 3780, 340, 190], [3452, 2515, 260, 120]];
// THE FACES: flat panels between joints, other ones for each bed (tools/land/faces.cjs). HELD: how much of a point keeps the shape it had before them, where a road, a place or the lake stands in the rock
const FACES = require('./land/faces.cjs')({ ss, mix });
// buttresses and flutes on the faces, metres: of the rock that is held, and of what is made for a road
const flutes = (x, z) => UP * (11 * noise(x / 42 / UP, z / 42 / UP) + 4 * noise(x / 18 / UP, z / 18 / UP) + 20 * crack(x, z, 85 * UP) + 9 * crack(x + 300, z, 37 * UP));
// metres behind the wall's foot (negative: open ground). then: 0 the rock as it is; 1 as it is where it is held; 2 that without the canyon round the south loop, for the rain
const roughAt = (x, z) => 95 * fbm(x / 330 + 40, z / 330, 2), baysAt = (x, z) => 620 * ss(-0.05, 0.62, fbm(x / 760 + 11, z / 760 - 7, 2)) + 150 * ss(0, 0.6, fbm(x / 260 - 3, z / 260, 2));
const swayX = (x, z) => 95 * noise(x / 430 + 3, z / 430) + 26 * noise(x / 120, z / 120), swayZ = (x, z) => 95 * noise(x / 430 - 8, z / 430 + 4) + 26 * noise(x / 120 + 7, z / 120);
const FLAT = { rough: FACES.facet(roughAt, 80), bays: FACES.facet(baysAt, 80), x: FACES.facet(swayX, 80), z: FACES.facet(swayZ, 80) };
function inland(x, z, r, then = 0) {
  const before = then === 2, n1 = fbm(x / 1150, z / 1150, 2), rough = then ? roughAt(x, z) + 24 * fbm(x / 95, z / 95 + 70, 2) : FLAT.rough(x, z);
  const notch = ss(0.80, 0.98, 1 - Math.abs(noise(x / 620 + 9, z / 620 - 4))) * 210;   // side canyons
  let d = Math.min(r - 1575 - 210 * n1 - rough - notch, (r - L.CLEAR_R) * 1.0);
  const bays = then ? baysAt(x, z) : FLAT.bays(x, z);
  for (const { p, f, m, ragged = 0.25 } of FLOORS) { const q = Math.hypot(x - p.x, z - p.z); if (q > 3200) continue; const loose = m > 30; d = Math.min(d, outside(f, ...toLocal(p, x, z)) - m - (loose ? Math.abs(rough) + bays : Math.abs(rough) * ragged)); }
  const wx = x + (then ? swayX : FLAT.x)(x, z), wz = z + (then ? swayZ : FLAT.z)(x, z);   // so no canyon runs straight
  for (const g of SIDE) { if ((before && g.south) || x < g.x0 || x > g.x1 || z < g.z0 || z > g.z1) continue; for (let k = 0; k + 1 < g.p.length; k++) d = Math.min(d, seg(wx, wz, g.p[k], g.p[k + 1]) - mix(g.w, 16, (k + 0.5) / g.p.length) - 0.35 * Math.abs(rough)); }
  for (const g of GAPS) for (let k = 0; k + 1 < g.p.length; k++) d = Math.min(d, (g.bend && k ? seg(wx, wz, g.p[k], g.p[k + 1]) : seg(x, z, g.p[k], g.p[k + 1])) - g.w - 0.6 * rough * (g.rough ?? 1));
  if (r < 3400) d = Math.min(d, Math.abs(pathNear(x, z)) - 125 - 0.5 * rough);
  for (const [a, b, R, m] of DIVIDES) d += m * ss(R, R * 0.35, Math.hypot(x - a, z - b));
  if (!before) d = Math.min(Math.max(d, SOUTH.shut(x, z, rough)), SOUTH.behind(x, z, { edge: edgeAt(x, z, r), rough, bays, notch }));
  return then ? d - flutes(x, z) : Math.min(d, outerWall(x, z));
}
const pathNear = (x, z) => (Math.abs(((Math.atan2(z, x) - L.PATH.gate * D2R + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) < 1.2 ? L.pathOff(x, z) : 1e9);

// where the plateau ends: an edge that comes and goes, so from the air the canyon country runs out in points and lone mesas
const edgeAt = (x, z, r) => r + 760 * fbm(x / 900 + 21, z / 900, 3) + 230 * Math.abs(noise(x / 310, z / 310 + 5)) - 5740;
// (the held rock still ends in the one slope it had, for a road may run along its top)
const endsAt = (x, z, r, before) => (before ? edgeAt(x, z, r) : Math.max(edgeAt(x, z, r) - SOUTH.further(x, z), SOUTH.last(x, z))), rimAt = (x, z, r, before = false) => { const e = endsAt(x, z, r, before); return e < 0 ? 1 : ss(1, 0.0, e / 85); };
let outerWall;   // metres behind the foot of the plateau's outer wall
// the beds are not quite level (desert.js colours them by the same sum). The lean dies away far out, as a broad fold does, and round the dam, whose walls stand at set heights
const lean = (x, z) => (LEAN ? 35 * Math.tanh((x * 0.5 + z * 0.8660254) * Math.tan(LEAN * D2R) / 35) * ss(500, 1100, Math.hypot(x - AREAS.dam.x, z - AREAS.dam.z)) : 0);
const dip = (x, z) => 9 * Math.sin(x / 1900 + 0.7) + 7 * Math.sin(z / 1500 - 0.4) + lean(x, z);
// the ledges: rubble, a cliff, a bench, a cliff, a bench, a cliff, the top; the beds stand at fixed heights and the benches vary in width
// THE BLOCKS. The plateau is cut into blocks some 500 to 800 m across, and each has lost a different number of beds, so the tops stand at a few levels and not at one:
// 1 ends on the first bench (204 m), 2 on the second (322), 3 is the full wall (445), 4 has one bed more (560). Dealt by bearing as the hub sees them, from -180 on:
// a ring's distance, then its blocks' levels. The first ring is the front of the wall and draws the skyline; the second stands right behind it, block for block
const RINGS = [[1950, '423333422434232334323332'], [2600, '334333322333332433324432'], [3300, '334333233432333333324332'], [4000, '323433332332413233333333332343323421'], [4750, '342333333313243233333333333332413234323332'], [5500, '231432333333234132332333333333333321324313243243']];
const BLOCK = 700, jog = (i, n) => 1.4 * noise(i * 7.31 + 0.37, n * 5.17 + 0.61);   // jog: how far a block's middle is moved off its ring, about -1 to 1
const SEEDS = RINGS.flatMap(([R, s], n) => [...s].map((c, i) => { const [x, z] = polar(-180 + (i + 0.5 + 0.22 * jog(i, n)) * 360 / s.length, R + 0.2 * BLOCK * jog(i + 90, n)); return { x, z, top: Number(c) }; }));
const SOUTH = require('./land/south.cjs')({ noise, ss, mix, seg, polar, block: BLOCK, jog, line: (p, step) => NET.even(NET.curve(p, 20), step, 2) }); SEEDS.push(...SOUTH.SEEDS);   // the south, and what shuts the canyon
// lone buttes: what is left of the main cliff's bed on a low block [bearing, distance, half its width]
const LEFT = [[-68, 2030, 125], [36, 2060, 130], [112, 2080, 120], [171, 2280, 125], [4, 2130, 120]].map(([a, d, R]) => { const [x, z] = polar(a, d); return { x, z, R }; });
// the ground that keeps the full wall, metres inside its edge: round the lake, the dam and the closed passes. Its edge is a cliff like any block's, never a slope
const held = (x, z) => { let near = 1e9; for (const a of LAKE.arms) for (let k = 0; k + 1 < a.p.length; k++) near = Math.min(near, seg(x, z, a.p[k], a.p[k + 1]) - a.w);
  let m = Math.max(450 - near, 560 - Math.hypot(x - AREAS.dam.x, z - AREAS.dam.z)); for (const [a, b, R] of DIVIDES) m = Math.max(m, R + 90 - Math.hypot(x - a, z - b)); return m; };
const nearby = new Map(), seedsNear = (x, z) => { const i = Math.floor(x / 640), j = Math.floor(z / 640), k = i * 4096 + j; let l = nearby.get(k); if (!l) { l = SEEDS.filter((s) => Math.hypot(s.x - (i + 0.5) * 640, s.z - (j + 0.5) * 640) < 2300); nearby.set(k, l); } return l; };
// how far a point stands inside the ground that still has the second, the third and the fourth bed (metres, negative outside). An upper bed always ends some way behind the one under it
function beds(x, z, before, set) {
  const wx = x + 60 * noise(x / 340 + 13, z / 340), wz = z + 60 * noise(x / 340 - 21, z / 340 + 6), has = [0, 0, 1e9, 1e9, 1e9], not = [0, 0, 1e9, 1e9, 1e9];
  for (const s of seedsNear(x, z)) { if (before && s.south) continue; const q = (wx - s.x) ** 2 + (wz - s.z) ** 2; for (let k = 2; k < 5; k++) if (s.top >= k) has[k] = Math.min(has[k], q); else not[k] = Math.min(not[k], q); }
  let [e2, e3, e4] = [2, 3, 4].map((k) => Math.min(900, Math.max(-900, (not[k] - has[k]) / (2 * BLOCK))));
  for (const b of LEFT) { const m = b.R - Math.hypot(wx - b.x, wz - b.z); e2 = Math.max(e2, m + 90); e3 = Math.max(e3, m); }
  const m = held(x, z), l = Math.hypot(x - P_.LOOKOUT.x, z - P_.LOOKOUT.z) - P_.LOOKOUT.low; e2 = Math.max(e2, m, 60 - l); e3 = Math.min(Math.max(e3, m), l); e4 = Math.min(e4, -m, l);
  const b = 0.5 + 0.5 * noise(x / 300 + 31, z / 300); e2 -= 0.8 * set[1]; e3 = Math.min(e3 - 0.8 * set[2], e2 - 25 - 80 * b * b); e4 = Math.min(e4 - 0.8 * set[3], e3 - 25 - 80 * b * b); return [e2 / UP, e3 / UP, e4 / UP];
}
// set: how far back the face of each bed stands. The held rock has one number for all of them, and its d has it taken off already; else the rubble follows its cliff half way
const ledges = (d, x, z, then) => { const l = Math.hypot(x - P_.LOOKOUT.x, z - P_.LOOKOUT.z), set = then ? new Array(4).fill(flutes(x, z)) : ((m) => [0, 1, 2, 3].map((k) => m * FACES.panel(k, x, z)))(d < outerWall(x, z) ? 1 : outerWall.steep(x, z)), own = then ? [d, d, d, d, d] : [d - 0.5 * set[0], ...set.map((s) => d - s)]; return UP * shape(own.map((q) => q / UP), x / UP, z / UP, beds(x, z, then === 2, set), ss(P_.LOOKOUT.low, P_.LOOKOUT.low - 60, l), ss(P_.LOOKOUT.level, P_.LOOKOUT.level + 60, l)); };
// one bed's edge, q behind its foot: a cliff, then a bench that climbs to the bed's top. With rubble at its foot where it stands on a bench and not on the outer wall
const face = (q, run, cliff, wide, top) => (q <= 0 ? 0 : q < run ? cliff * q / run : cliff + (top - cliff) * Math.min(1, (q - run) / wide));
const inner = (q, run, cliff, wide, top) => { const t = 0.26 * cliff, w = 1.45 * t; return q <= 0 ? 0 : q < w ? t * Math.pow(q / w, 1.2) : t + face(q - w, 0.74 * run, cliff - t, wide, top - t); };
function shape([loose, d, dd, ddd, dddd], x, z, [e2, e3, e4], low, rough) {   // loose: m behind the foot for the rubble; the rest the same for each bed's face
  const b1 = 0.5 + 0.5 * noise(x / 420, z / 420), b2 = 0.5 + 0.5 * noise(x / 360 + 50, z / 360), b3 = 0.5 + 0.5 * noise(x / 380 - 30, z / 380), most = 40 + 22 * noise(x / 120, z / 120 + 8), wt = most * 1.45, tal = most * Math.pow(Math.min(1, Math.max(0, loose) / wt), 1.35);
  if (d < wt) return tal;
  const w1 = 12 + 95 * b1 * b1, w2 = 10 + 110 * b2 * b2 + 1400 * low, d2 = wt + 13 + w1, d3 = d2 + 11 + w2, d4 = d3 + 12 + 25 + 90 * b3 * b3;   // where each cliff's foot stands behind the wall's; the fourth counts from the third's edge, so it shows from below
  const h = tal + face(d - wt, 13, 134 - tal, w1, 146 - tal) + Math.min(face(dd - d2, 11, 70, w2, 84), inner(e2, 11, 70, 40, 84)) + Math.min(face(ddd - d3, 12, 70, 240, 88), inner(e3, 12, 70, 60, 88)) + inner(Math.min(dddd - d4, e4), 12, 74, 50, 82);
  // bare rock on whichever bed is the top one here; the highest carries no swells, so the land ends under 610 m
  return h + bare(Math.min(d - d3 - 252, e3 - 60), x, z, ss(0, -30, e4)) + rough * ss(0, -25, e3) * bare(Math.min(d - d2 - 31, e2 - 50), x, z, 0) + ss(0, -25, e2) * bare(d - d2, x, z, 0);
}
// a top is bare rock: beds a few metres thick, each worn back from the one under it and broken off short, split by long joints
function bare(d, x, z, rises) {
  if (d <= 0) return 0;
  const top = ss(0, 60, d), rise = noise(x / 700 - 20, z / 700) + 0.12 * noise(x / 90, z / 90) + 0.035 * noise(x / 27, z / 27), beds = bed(9 * fbm(x / 230, z / 230, 2) + 1.7 * noise(x / 52, z / 52) + 0.9 * noise(x / 23, z / 23), 3.1);
  return top * (rises * (14 * ss(0.05, 0.075, rise) + 14 * ss(0.32, 0.345, rise)) + beds - 7 * crack(x, z + 900, 260) - 3.5 * crack(x * 0.45 + z * 0.2 + 77, z - x * 0.3, 74));
}
const bed = (v, s) => { const k = Math.floor(v / s); return s * (k + ss(0.80, 1, v / s - k)); };   // a height cut into beds s metres thick
const SWELLS = [[142, 880, 330, -10], [28, 930, 300, 11], [8, 1150, 260, -8], [122, 1230, 230, 9], [-18, 760, 280, -9], [-150, 1050, 300, 10], [78, 1130, 250, -7], [-108, 1080, 260, 8]].map(([a, d, R, m]) => [...polar(a, d), R, m]);
function floorAt(x, z, r) {
  const grow = ss(L.FLAT.r + 6, 620, r), roll = 5.5 * fbm(x / 420, z / 420 + 30, 3), low = 0.35 * fbm(x / 46, z / 46, 2);
  const wash = ss(0.045, 0, Math.abs(noise(x / 520 + 3.3, z / 520 + 1.7) + 0.1 * noise(x / 110, z / 110))) * 1.9 * ss(230, 420, r);
  let h = L.FLAT.y + grow * (roll + 5 * ss(300, 1500, r));
  const s = Math.abs(pathNear(x, z)); h += (grow * low - wash) * (r < L.PATH.r1 ? ss(5, 26, s) : 1);
  // dips, crests and bowls on the open ground: [bearing, distance, reach, metres]. Gentle: his cars cross them flat out
  for (const [bx, bz, R, m] of SWELLS) { const q = Math.hypot(x - bx, z - bz) / R; if (q < 1) { const k = 1 - q * q; h += m * k * k * (3 - 2 * k); } }
  return h;
}
const buttes = L.BUTTES.map((b) => ({ ...b, x: at(b.a, b.d)[0], z: at(b.a, b.d)[1] }));
// rocks out on the floors, for the far view through the gaps
for (const [a, d, r, h] of [[30.5, 2820, 60, 170], [153, 2350, 52, 185], [24, 4850, 150, 285], [-114, 4850, 190, 270], [164.5, 4980, 290, 300]]) buttes.push({ a, d, r, h, foot: 90, x: at(a, d)[0], z: at(a, d)[1] });
for (const [x, z, r, h] of SOUTH.ALONE) buttes.push({ a: Math.atan2(z, x) / D2R, r, h, foot: 90, x, z, south: true });
function butteAt(x, z, h, before = false) {
  for (const b of buttes) { if (before && b.south) continue; const q = Math.hypot(x - b.x, z - b.z); if (q > b.r + b.foot + 80) continue;
    const d = b.r * (1 + 0.32 * fbm(x / (b.r * 1.5) + b.a, z / (b.r * 1.5), 2)) - q + 5 * noise(x / 24, z / 24) + 2.5 * noise(x / 13, z / 13) - Math.min(16, b.r * 0.22) * crack(x + b.a * 9, z, Math.max(26, b.r * 0.7));
    const tal = b.h * 0.27, sh = b.h * 0.72, sw = b.r * 0.13;   // rubble skirt, first face, a shoulder, the top
    let y; if (d < 0) y = tal * Math.pow(Math.max(0, 1 + d / b.foot), 1.7); else if (d < 9) y = mix(tal, sh, d / 9); else if (d < 9 + sw) y = sh + 5 * (d - 9) / sw; else if (d < 18 + sw) y = mix(sh + 5, b.h, (d - 9 - sw) / 9); else y = b.h + Math.min(5, (d - 18 - sw) * 0.1);
    h = Math.max(h, y + Math.min(h, 4)); }
  return h;
}

// the canyon's walls where the dam meets them, in the dam's own metres: ledges like the rest, but to a width. Cliff and bench by turns, each cliff on the line the
// plan asks for and each bench running in from it, so the rock stands at most 20 m nearer than that line and 6 m further, and never as one plain slope
function damWalls(lx, lz, x, z, h) {
  const p = AREAS.dam, c = p.canyon, run = (c.crest - c.foot) / 2 / (p.crest - p.y), STEP = 44, wide = STEP * run, past = Math.max(c.z0 - lz, lz - c.z1, 0), side = lx < 0 ? 40 : 0;
  if (past > 150) return h;
  const a = Math.abs(lx) - 170 * ss(0, 150, past) - c.foot / 2 + 3.2 * noise(x / 31 + side, z / 31) + 1.6 * noise(x / 12, z / 12 + side) - 2.4 * crack(x + 90, z, 34); if (a <= 0) return h;
  const s = a / wide, k = Math.floor(s), cap = 440 + (lx < 0 ? 26 : 0) + 5 * noise(x / 60, z / 60), y = p.y + Math.min(cap, STEP * (k + 0.93 * ss(0, 0.36, s - k) + 0.07 * (s - k)));
  const own = ss(330, 430, Math.abs(lx)), wall = mix(y, h, own); return mix(Math.max(h, wall), wall, ss(60, 0, past)); }

// WHAT KEEPS ITS ROCK (HELD). A road up on a wall or on a top: all of it for 30 m past its tar, none past 90. One on the floor, the two tracks too, only its own shoulders' room: it digs its own ground. Places, flats, the lake and the passes that shut it, and the cliffs that what shuts the land leans on
// a road high up so near the plateau's edge that the outer wall has no room before the rock it is usually left: it keeps less of it, and the wall stands steeper. [x, z, m from where its ground begins to the wall's foot]
const HIGH = (R, i) => R.wall || (R.y && R.y[i] > 18), TIGHT = 42, LEANS = require('./land/hogback.cjs')({ noise, ss, mix }).LEANS, alongEdge = (depth) => LEANS.filter((l) => l.p.length === 1).map(({ p: [[x, z]] }) => [x, z, 1]).concat(NET.ROADS.flatMap((R) => R.p.flatMap((q, i) => { if (!HIGH(R, i)) return []; const m = depth(q[0], q[1]) - R.w / 2 - TIGHT + FACES.FOOT; return m > 0 && m < FACES.WHOLE ? [[q[0], q[1], m]] : []; })));
function holdAll(depth) {
  const lines = [], half = (w, high) => ({ near: w / 2 + (high ? 30 : 16), far: w / 2 + (high ? 90 : 52) });
  for (const R of NET.ROADS) for (let i = 0; i + 1 < R.p.length; i++) lines.push({ p: [R.p[i].slice(0, 2), R.p[i + 1].slice(0, 2)], ...(HIGH(R, i) && depth(R.p[i][0], R.p[i][1]) - R.w / 2 - TIGHT + FACES.FOOT < FACES.WHOLE ? { near: R.w / 2 + 14, far: R.w / 2 + TIGHT + 4 } : half(R.w, HIGH(R, i))) });
  for (const R of HIDE.HIDDEN) lines.push({ p: R.p, near: 48, far: 95 });   // its lots stand up to 35 m off its tracks
  for (const W of DRIFT_LINE.WAYS) lines.push({ p: W.p, ...half(2 * Math.max(...W.half)) }); const lap = CIRC.layCircuit(layRoad); lines.push({ p: lap.p.filter((_, i) => i % 4 === 0), ...half(Math.max(...lap.w), true) });
  for (const a of LAKE.arms) lines.push({ p: a.p, near: a.w + 120, far: a.w + 260 });
  lines.push(...LEANS);   // what shuts the land leans on cliffs
  const round = (x, z, near, far) => ({ x, z, reach: 0, outside: (X, Z) => Math.hypot(X - x, Z - z), near, far }), places = DIVIDES.map(([x, z, R]) => round(x, z, R + 60, R + 200)); places.push(round(P_.LOOKOUT.x, P_.LOOKOUT.z, 200, 330), ...Object.values(HIDE.ENDS).map((e) => round(e.x, e.z, 48, 95)));
  for (const p of [...Object.values(AREAS), ...Object.values(P_.BESIDE)]) { const f = p.footprint; if (!f || p.name === 'lines' || p.name === 'hidden') continue; places.push({ x: p.x, z: p.z, reach: f.r || Math.hypot(f.w / 2 + Math.abs(f.cx || 0), f.d / 2 + Math.abs(f.cz || 0)), outside: (X, Z) => outside(f, ...toLocal(p, X, Z)), near: 30, far: 90 });
    if (p.shelf) places.push({ x: p.x, z: p.z, reach: Math.hypot(p.shelf.w / 2, p.shelf.d), outside: (X, Z) => outside({ x: 0, z: -p.shelf.d / 2, w: p.shelf.w, d: p.shelf.d }, ...toLocal(p, X, Z)), near: 30, far: 90 }); }   // the rock over a mouth
  for (const f of NET.FLATS) places.push({ x: f.x, z: f.z, reach: Math.hypot(f.w, f.d) / 2, outside: (X, Z) => outside({ x: 0, z: 0, w: f.w, d: f.d }, ...toLocal(f, X, Z)), near: f.blend, far: f.blend + 50 });
  for (const W of K.LINES) for (const q of K.pylons(W, { at: () => 0 })) places.push(round(q.x, q.z, 14, 50));
  for (const p of [K.PIPE.p, ...['head', 'rock', 'slot', 'rib', 'p'].map((k) => K.AQUEDUCT[k])]) lines.push({ p: p.map((q) => [q[0], q[q.length - 1]]), near: 14, far: 55 });
  return FACES.held({ N, cell: CELL, half: HALF, lines, places });
}

function heldLand() {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'hub-land-')), to = path.join(dir, 'held.f32'), threads = String(Math.max(1, Math.floor((Number(process.env.LAND_THREADS) || 6) / 2)));
  return new Promise((ok, no) => { const c = require('child_process').spawn(process.execPath, [__filename, ...process.argv.slice(2)], { env: { ...process.env, LAND_AS_HELD: to, LAND_THREADS: threads }, stdio: ['ignore', 'ignore', 'inherit'], windowsHide: true }); c.on('error', no);
    c.on('exit', (code) => { try { if (code) throw new Error(`the land as it was ended with ${code}`); const b = fs.readFileSync(to); if (b.length !== 2 * N * N * 4) throw new Error(`the land as it was came in ${b.length} bytes`); ok(new Float32Array(b.buffer, b.byteOffset, 2 * N * N)); } catch (e) { no(e); } finally { fs.rmSync(dir, { recursive: true, force: true }); } }); });
}

// the shape, a band of rows to a thread: each point stands alone, so the split changes nothing
(async () => {
// THE ROCK AS IT WAS, rained on and worn by itself, in a process of its own beside this one: what is held is taken from it at the end, for a fan of sand from new rock would lift a place's ground all the same
const AS_HELD = process.env.LAND_AS_HELD, asHeld = isMainThread && !AS_HELD ? heldLand() : null; if (asHeld) asHeld.catch(() => {});
const EDGE = isMainThread ? FACES.outer((x, z) => endsAt(x, z, Math.hypot(x, z), false), HALF) : new Float32Array(workerData[6]);
const BANDS = 48, shared = isMainThread ? [new SharedArrayBuffer(N * N * 4), new SharedArrayBuffer(N * N * 4), new SharedArrayBuffer(4), LEAN, new SharedArrayBuffer(N * N), (AS_HELD ? new Float32Array(new SharedArrayBuffer(N * N * 4)).fill(1) : holdAll(FACES.depthOf(EDGE, HALF))).buffer, EDGE.buffer] : workerData, H = new Float32Array(shared[0]), soft = new Float32Array(shared[1]), turn = new Int32Array(shared[2]), was = new Uint8Array(shared[4]), HELD = new Float32Array(shared[5]);   // was: rock before the south was made, 1 or 0
outerWall = FACES.behind(EDGE, HALF, FACES.room(alongEdge(FACES.depthOf(EDGE, HALF))));
if (isMainThread) await Promise.all(Array.from({ length: Math.max(1, Math.min(Number(process.env.LAND_THREADS) || 6, require('os').cpus().length - 2)) }, () => new Promise((ok, no) => { const w = new Worker(__filename, { workerData: shared }); w.on('error', no); w.on('exit', (c) => (c ? no(new Error(`a shape thread ended with ${c}`)) : ok())); })));
else for (let b; (b = Atomics.add(turn, 0, 1)) < BANDS;) for (let j = Math.floor(b * N / BANDS); j < Math.floor((b + 1) * N / BANDS); j++) for (let i = 0; i < N; i++) {
  const x = i * CELL - HALF, z = j * CELL - HALF, r = Math.hypot(x, z), k = j * N + i;
  if (r <= L.FLAT.r + 8) { H[k] = L.FLAT.y; continue; }
  let h = floorAt(x, z, r); const f = h;
  const rock = (then) => { const d = inland(x, z, r, then); if (d <= 0 && (then || d < -60)) return f; const rim = then ? rimAt(x, z, r, then === 2) : 1; return f + ledges(d, x, z, then) * rim + (dip(x, z) - (1 - rim) * lean(x, z)) * ss(30, 130, d); };
  const own = HELD[k], open = r <= L.CLEAR_R; if (!open) h = own >= 1 ? rock(1) : own <= 0 ? rock(0) : mix(rock(0), rock(1), own);
  h = butteAt(x, z, h); const low = SOUTH.shelf(x, z, f), g = low ? f + low.y : f, sand = Math.max(h, g), lap = SOUTH.lap(x, z, Math.min(sand, g + 6)), wild = ss(6, 14, sand - g); h = lap ? mix(lap.y, Math.max(sand, lap.y), wild) : sand; const wall = SOUTH.sill(x, z), made = wall > 0 && f + wall > h; if (made) h = f + wall; H[k] = h; soft[k] = made ? 0 : ss(2, 14, h - f) * (low && sand === g ? 1 - low.flat : 1) * (lap ? 1 - lap.on * (1 - wild) : 1);   // no rain on the low wall, or its gullies are ways over it
  was[k] = Math.max(Math.abs(x), Math.abs(z)) > 6400 ? 0 : (SOUTH.touched(x, z) ? ss(2, 14, butteAt(x, z, rock(2), true) - f) : open || own >= 1 ? soft[k] : ss(2, 14, butteAt(x, z, rock(1)) - f)) > 0.5 ? 1 : 0;
}
if (!isMainThread) return;
say(`the shape: ${N} x ${N}, ${SIDE.length} side canyons`);

// ---- THE MOUNTAIN ROAD: a wall with a road in it. Every piece of the road says how high and how low the ground beside it may be, beyond a bed a little wider
// than the road and the verge that is drawn beside it, and the rock is held between the two (CLIMB up to 1 across where it is held; the rest below) ----
// a bank falls away from its bed in a bend, over `r` metres, and not at one line: a line slantwise over square cells is drawn as a saw. Rock that rises from a bed gets next to none (FOOT): 0.3 m lower, so it stays under a wall's top between the places the wall is measured at; half a metre lower and it is no longer high enough for a net
const bend = (q, r) => (q <= 0 ? 0 : q < r ? q * q / (2 * r) : q - r / 2);
const CLIMB = 3.2, VERGE = 1.6, SINK = 0.15, SHOULDER = 1, ROUND = 1.5, FOOT = 0.2, spans = (R) => NET.BRIDGES.filter((b) => b.road === R.name);   // SINK: the ground lies so far under a road
// what the limits are, how the rock is made to them, and the mountain's own ground before any road (rock): tools/land/mountain.cjs
const KIT = { NET, toLocal, outside, HALF, noise, ss, mix, flutes, bend, CLIMB, VERGE, SINK, FOOT, ROUND }, FRONT = require('./land/mountain.cjs')(KIT), ROCK = { 'the west climb': require('./land/westrim.cjs')(KIT), 'the east climb': require('./land/eastrim.cjs')(KIT),
  ...Object.fromEntries(NET.ROADS.filter((R) => R.rock).map((R) => [R.name, require('./land/highrock.cjs')(KIT, R.rock)])) };   // the climbs of the north-east: what each does to the rock stands with its line
// each road with a wall has its limits and its rock from its own wall's kit: the west climb's is tools/land/westrim.cjs, any other's the front mesa's
const HILL = NET.ROADS.filter((R) => R.wall === true), WALLED = NET.ROADS.filter((R) => R.wall), wallsAt = (step) => HILL.map((R) => { const kit = ROCK[R.name] || FRONT, lim = kit.wallRoad(R, step); lim.onWall = kit.onWall; lim.rock = kit.rock; lim.beds = kit.beds; lim.first = R.name === 'the east climb'; return lim; });   // a road that lies in another's rock is cut with that one. beds: its cut is broken through the rock's beds, which this sheet is too coarse for and the rain would wash soft: it is cut once, at the end, on the tiles' own points
const wall5 = wallsAt(() => 2.5), firstSoft = Float32Array.from(soft);
// THE TRACKS STAY OPEN: rock made for a road up on a wall comes down on neither the drift track nor the race circuit (tools/land/offtracks.cjs). Asked twice: of this sheet, before the rain, and at the end (whole). first: not of the east climb, whose rock was there before the drift track and is the bowl's own north-west side
const DRIFT = require('./land/drift.cjs')({ noise, ss, mix }), bare = Float32Array.from(H);   // DRIFT: the drift track's own ground, in the bowl of cliffs. bare: the land before any such rock
const LAP = CIRC.layCircuit(layRoad), lift = require('./land/offtracks.cjs')({ ss, noise, drift: DRIFT_LINE.WAYS.flatMap((W) => W.p.map(([x, z], i) => [x, z, W.half[i]]).filter((_, i) => i % 4 === 0)), circuit: LAP.p.map(([x, z], i) => [x, z, LAP.w[i] / 2]).filter((_, i) => i % 4 === 0) });
for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) { let low = H[k]; for (const lim of wall5) { if (lim.beds) continue; const x = i * CELL - HALF, z = j * CELL - HALF, a = lim(x, z); if (!a && !lim.rock) continue; let h = lim.onWall(lim, x, z, lim.rock ? lim.rock(x, z, H[k]) : H[k]); if (lim.first) low = Math.max(low, h); else if (h > H[k]) h = Math.min(h, Math.max(H[k], low + lift(x, z, low, a, () => DRIFT.late(x, z, bare[k])))); if (h !== H[k]) soft[k] = 1; H[k] = h; if (a && a.q < 4) soft[k] = 0; } }   // low: the land without the rock that is held off the tracks. The rain then cuts its gullies in the new rock too, but not in the road

// ---- rain: droplets run downhill, cut where they speed up and drop what they carry where they slow. Only the rock (soft > 0) is cut; the fans may spread ----
{
  let s = 4242; const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const rockCells = [], newCells = []; for (let k = 0; k < N * N; k += 1) if (was[k]) rockCells.push(k); else if (firstSoft[k] > 0.5) newCells.push(k);   // the same drops with a road or without, and with the south's rock or without, so the rock elsewhere stays as it is
  const DROPS = Math.min(1600000, rockCells.length), MORE = Math.round(newCells.length * DROPS / rockCells.length), hAt = (px, pz) => { const i = px | 0, j = pz | 0, u = px - i, v = pz - j, k = j * N + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + N] * (1 - u) + H[k + N + 1] * u) * v; };
  const add = (px, pz, m, gate) => { const i = px | 0, j = pz | 0, u = px - i, v = pz - j, k = j * N + i, w = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v], c = [k, k + 1, k + N, k + N + 1]; let done = 0;
    for (let q = 0; q < 4; q++) { const d = m * w[q] * (gate ? soft[c[q]] : 1); H[c[q]] += d; done += d; } return done; };
  for (let n = 0; n < DROPS + MORE; n++) {
    const from = n < DROPS ? rockCells : newCells, k = from[Math.floor(rnd() * from.length)]; let px = k % N + rnd(), pz = Math.floor(k / N) + rnd(), dx = 0, dz = 0, vel = 1, water = 1, load = 0;
    for (let step = 0; step < 48; step++) {
      if (px < 2 || pz < 2 || px > N - 3 || pz > N - 3) break;
      const i = px | 0, j = pz | 0, u = px - i, v = pz - j, q = j * N + i, gx = (H[q + 1] - H[q]) * (1 - v) + (H[q + N + 1] - H[q + N]) * v, gz = (H[q + N] - H[q]) * (1 - u) + (H[q + N + 1] - H[q + 1]) * u;
      dx = dx * 0.25 - gx * 0.75; dz = dz * 0.25 - gz * 0.75; const l = Math.hypot(dx, dz); if (l < 1e-5) break; dx /= l; dz /= l;
      const h0 = hAt(px, pz), nx = px + dx, nz = pz + dz, dh = hAt(nx, nz) - h0, can = Math.max(-dh, 0.04) * Math.min(vel, 6) * water * 0.55;
      if (dh > 0 || load > can) { const m = dh > 0 ? Math.min(dh, load) : (load - can) * 0.12; add(px, pz, m, false); load -= m; if (dh > 0 && load <= 0) break; }
      else load += -add(px, pz, -Math.min((can - load) * 0.10, -dh * 0.35, 0.5), true);
      vel = Math.sqrt(Math.max(0.05, vel * vel - dh * 0.6)); water *= 0.965; px = nx; pz = nz;
    }
  }
  say(`the rain: ${DROPS} drops, ${MORE} on the south's rock`);
}

// ---- beside the mountain road the sheet may hold nothing thinner than its own cells can draw: a blade of rock left between two legs is one or two points wide, and
// comes out as a row of teeth however fine the tiles are. Rock under some 20 m across is taken off (the lowest round each point, then the highest of those), and the rest is smoothed twice, lightly ----
{
  const near = new Float32Array(N * N), box = [N, N, 0, 0], R = 2, disc = []; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if (a * a + b * b <= R * R + 1) disc.push(b * N + a);
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) for (const lim of wall5) { if (lim.beds) continue; const a = lim(i * CELL - HALF, j * CELL - HALF); if (!a || a.q > 60) continue; near[k] = Math.max(near[k], ss(60, 35, a.q)); box[0] = Math.min(box[0], i); box[1] = Math.min(box[1], j); box[2] = Math.max(box[2], i); box[3] = Math.max(box[3], j); }
  const over = (from, m, f) => { const to = Float32Array.from(from); for (let j = box[1] - m; j <= box[3] + m; j++) for (let i = box[0] - m; i <= box[2] + m; i++) { const k = j * N + i; to[k] = f(from, k); } return to; };
  const low = over(H, 8, (h, k) => { let v = 1e9; for (const d of disc) v = Math.min(v, h[k + d]); return v; }), open = over(low, 5, (h, k) => { let v = -1e9; for (const d of disc) v = Math.max(v, h[k + d]); return v; });
  const smooth = (from, m) => over(from, m, (h, k) => (4 * h[k] + 2 * (h[k - 1] + h[k + 1] + h[k - N] + h[k + N]) + h[k - N - 1] + h[k - N + 1] + h[k + N - 1] + h[k + N + 1]) / 16);
  const done = smooth(smooth(open, 2), 1); for (let k = 0; k < N * N; k++) if (near[k]) H[k] = mix(H[k], done[k], near[k]);
}

const inReach = (p, x, z, m) => { const f = p.footprint, R = f.r || Math.hypot(f.w / 2 + Math.abs(f.cx || 0), f.d / 2 + Math.abs(f.cz || 0)); return Math.abs(x - p.x) < R + m && Math.abs(z - p.z) < R + m; };
// ---- THE THIN BLADES TAKEN OFF everywhere else (tools/land/worn.cjs): not in the ground of a road or of a place, whose heights are read off this sheet and stay as they are (rock.worn: a road with heights of its own says how many metres past its tar are enough), and
// only what was rock from the first: a low wall is meant to be thin. The tiles are still chosen by the land as it was (rough): a road that crosses from one tile to a coarser one
// lies on that one's edge, so another choice would move it by a few centimetres ----
let rough = H, roughHeld = H;   // roughHeld: the same of the rock as it was, which chooses the tiles over the dam, or its held rock would be drawn otherwise than it is
{
  const free = new Float32Array(N * N).fill(1), hold = (x, z, m, far) => { const i0 = Math.max(0, Math.floor((x - far + HALF) / CELL)), i1 = Math.min(N - 1, Math.ceil((x + far + HALF) / CELL)), j0 = Math.max(0, Math.floor((z - far + HALF) / CELL)), j1 = Math.min(N - 1, Math.ceil((z + far + HALF) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * N + i, w = ss(m, far, Math.hypot(i * CELL - HALF - x, j * CELL - HALF - z)); if (w < free[k]) free[k] = w; } };
  for (const R of NET.ROADS) { const m = R.w / 2 + (R.rock && R.rock.worn !== undefined ? R.rock.worn : 15); for (let i = 0; i + 1 < R.p.length; i++) { const a = R.p[i], b = R.p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); for (let q = 0; q <= n; q++) hold(mix(a[0], b[0], q / n), mix(a[1], b[1], q / n), m, m + 25); } }
  for (const b of buttes) if (b.r < 45) hold(b.x, b.z, b.r + 15, b.r + 45);   // a rock that was planned slim stays as slim and as tall
  // two of the places are no ground at all but a stretch of country: the power lines of the whole map, and the hidden canyon, whose own roads are held like any other
  const PLACES = [...Object.values(AREAS), ...Object.values(P_.BESIDE)].filter((p) => p.footprint && p.name !== 'lines' && p.name !== 'hidden');
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) { if (!(firstSoft[k] > 0.5)) { free[k] = 0; continue; } if (!free[k]) continue; const x = i * CELL - HALF, z = j * CELL - HALF; for (const p of PLACES) if (inReach(p, x, z, 80)) free[k] = Math.min(free[k], ss(20, 60, outside(p.footprint, ...toLocal(p, x, z)))); }
  rough = Float32Array.from(H); const r = WORN.wear(H, N, { cell: CELL, may: (i, j) => free[j * N + i] }); H.set(r.H); say(`the blades: ${r.taken} points came down by over 1 m, the most by ${r.most.toFixed(0)} m`);
}

if (AS_HELD) { fs.writeFileSync(AS_HELD, Buffer.concat([H, rough].map((a) => Buffer.from(a.buffer, a.byteOffset, N * N * 4)))); return; }
{ const old = await asHeld; roughHeld = old.subarray(N * N); for (let k = 0; k < N * N; k++) { const w = HELD[k]; if (w) { H[k] = mix(H[k], old[k], w); rough[k] = mix(rough[k], old[N * N + k], w); } } say('what is held, as it was'); }

let sheet = H; const asItWas = (f) => { sheet = rough; try { return f(); } finally { sheet = H; } };   // what f works out from the land before the blades went
const sample = (x, z, H_ = sheet) => { const px = Math.min(N - 1.001, Math.max(0, (x + HALF) / CELL)), pz = Math.min(N - 1.001, Math.max(0, (z + HALF) / CELL)), i = px | 0, j = pz | 0, u = px - i, v = pz - j, k = j * N + i; return (H_[k] * (1 - u) + H_[k + 1] * u) * (1 - v) + (H_[k + N] * (1 - u) + H_[k + N + 1] * u) * v; };

// ---- the areas' own ground, cut after the rain so that level is level. Every step takes a height and gives a height; `w` is how much of the new one ----
const pad = (h, q, a) => mix(q.y, h, ss(0, q.blend, outside(q, ...a)));
// the stand that looks at the race circuit's tower is no area, but it stands on level ground too; it is levelled after the circuit's own ground, which lies all round it, and 1.5 m past its floor, or the grid's slope would begin under it
const BACK = require('./land/hogback.cjs')({ noise, ss, mix });   // what shuts the land behind the two high roads that lie open to the outside
const VIEW = P_.BESIDE.circuit_view, stand = (x, z, h) => (inReach(VIEW, x, z, 20) ? VIEW.pads.reduce((y, q) => pad(y, { ...q, w: q.w + 3, d: q.d + 3 }, toLocal(VIEW, x, z)), h) : h);
const ORDER = ['solartower', 'solarfarm', 'nuclear', 'base', 'dam', 'farms', 'cliffs', 'cave', 'grandstand'].map((n) => AREAS[n]);
const S_ = K.SUBSTATION, sub = { x: S_.x, z: S_.z, heading: S_.heading }, YARD = { x: 0, z: 0, w: S_.w, d: S_.d, y: S_.y, blend: 30 };
function ground(x, z, h) {
  const r = Math.hypot(x, z); if (r < 1380) return h;
  for (const p of ORDER) { if (!inReach(p, x, z, 330)) continue; const a = toLocal(p, x, z), [lx, lz] = a;
    if (p.name === 'solartower') h = mix(p.y, h, ss(1453 + 8, 1453 + 230, Math.hypot(lx, lz)));
    if (p.name === 'dam') {   // the canyon's floor climbs to the dam's foot; the lake's bed behind it
      const across = Math.abs(lx), bed = 22 + 4 * noise(x / 40, z / 40); const side = ss(165, 215, across), end = ss(230, 330, Math.abs(lz - 40)); h = mix(mix(bed, Math.max(bed, h), side), h, end);   // never lower beside the foot than at it
      // between the foot and the farms the canyon had a hollow: the floor runs on as one, a little lower along its middle, climbing to the walls
      const f = AREAS.farms, far = f.y - 0.0226 * (lz - 760), open = ss(200, 260, lz) * ss(490, 430, lz);
      if (open > 0) { const y = mix(bed, far, ss(210, 420, lz)) + 0.5 * noise(x / 33, z / 33) + 9 * ss(55, 170, across + 14 * noise(x / 70, z / 70)); h = mix(h, mix(y, Math.max(h, y), ss(110, 190, across)), open); } }
    if (p.name === 'dam') h = damWalls(lx, lz, x, z, h);
    if (p.name === 'farms') {
      const T = p.terraces, axis = p.y - 0.0226 * lz, wide = (T.to - T.from) / T.steps, e = Math.abs(lx) - T.from + 9 * noise(x / 90 + 5, z / 90) + 3 * noise(x / 27, z / 27);
      const k = Math.min(T.steps, Math.max(0, e / wide)), n = Math.floor(k), f = k - n, past = ss(294, 314, Math.abs(lz)), y = axis + T.rise * mix(n + ss(0.83, 1, f), k, past) + (e > 0 ? 0.25 * f * (1 - past) : 0);   // past the last walls the steps end in a plain slope
      const top = Math.abs(lx) > T.to - 6 ? Math.max(y, h) : y;   // the last step runs back to the rock
      h = mix(top, h, Math.max(ss(500, 560, Math.abs(lx)), ss(300, 400, Math.abs(lz)))); }
    // hollow, so from the road below the village shows to its foot; the side the track comes in by keeps its shoulder
    if (p.name === 'cliffs') h = mix(mix(p.y - 0.3, 6.5, 1 - (1 - Math.min(1, Math.max(0, (lz - 14 - 46 * ss(-55, -95, lx)) / 211))) ** 1.4) + 1.2 * noise(x / 21, z / 21) * ss(14, 90, lz), h, Math.max(ss(150, 290, Math.abs(lx)), lz < 0 ? ss(0, -30, lz) : ss(215, 300, lz)));
    if (p.shelf) {   // the rock over a mouth: a clean face at z = 0, a few metres rough, and a top the mouth's roof can trust
      const q = p.shelf, side = ss(q.w / 2, q.w / 2 + 70, Math.abs(lx) + 14 * noise(x / 40, z / 40)), rough = Math.abs(lx) < p.opening.w / 2 + 14 ? 0 : 5 * noise(x / 19, z / 19) + 4 * crack(x, z, 31);
      if (lz < 1 && lz > -q.d - 90) { const top = q.top + (p.shaft ? 1.5 * noise(x / 30, z / 30) : 6 * noise(x / 60, z / 60)), face = mix(p.y, top, ss(0, -7, lz + rough * ss(0, -3, lz)));
        const back = ss(-q.d, -q.d - 80, lz), want = p.shaft ? face : Math.max(face, lz < -26 ? h : face); h = mix(want, h, Math.max(side, back)); }
    }
    if (p.name === 'grandstand') {
      const b = p.butte, ax = Math.abs(lx), oz = lz + 70, R = Math.pow(Math.pow(ax / (b.w / 2), 3.2) + Math.pow(Math.abs(oz) / (b.d / 2), 3.2), 1 / 3.2), rgh = 0.10 * noise(x / 60, z / 60) + 0.05 * noise(x / 22, z / 22) + 0.05 * crack(x, z, 40);
      const d = (1 - R - rgh) * 165, tal = 24; if (d > -62) { const y = d < 0 ? 3 + tal * Math.pow(1 + d / 62, 1.8) : d < 8 ? mix(3 + tal, 74, d / 8) : d < 20 ? 74 + (d - 8) * 0.4 : d < 27 ? mix(79, b.top, (d - 20) / 7) : b.top + 1.5 * noise(x / 25, z / 25); h = Math.max(h, y); }
      const k = p.rake, wr = Math.max(ss(k.w / 2, k.w / 2 + 6, ax), lz > k.z0 ? ss(k.z0 + 4, k.z0 + 44, lz) : 0, ss(k.z1 - 3, k.z1 - 9, lz)); h = mix(mix(k.y0, k.y1, Math.min(1, Math.max(0, (k.z0 - lz) / (k.z0 - k.z1)))), h, wr); }
    if (p.name !== 'solartower' && !(p.shelf && lz < 0)) for (const q of p.pads) h = pad(h, q, a);
    // the rock behind the hangars' wall (base/face.js, a sheet up to 75 m high that ends at own z -631) stands at least as high as the sheet, whatever block of the plateau it is
    if (p.name === 'base' && lz < -625 && lz > -720) h = Math.max(h, mix(p.y + (77 + 4 * noise(x / 23, z / 23)) * ss(-625, -629, lz), -99, Math.max(ss(382, 440, Math.abs(lx - 60)), ss(-672, -720, lz))));
    for (const q of p.basins || []) h -= q.depth * ss(0, -q.depth * 2.2, outside(q, ...a));
  }
  if (Math.hypot(x - S_.x, z - S_.z) < 260) h = pad(h, YARD, toLocal(sub, x, z));
  return h;
}

// ---- THE NETWORK (outside/network.js), cut in this order: the river's valley, the flat ground, the roads, the mountain road's wall, the ditches, the river's bed ----
const BIN = 80, key = (i, j) => i * 4096 + j;
function finder(list, reach) { const bins = new Map(); list.forEach((s, n) => { const m = reach(s); for (let a = Math.floor((Math.min(s.a[0], s.b[0]) - m) / BIN); a <= Math.floor((Math.max(s.a[0], s.b[0]) + m) / BIN); a++) for (let b = Math.floor((Math.min(s.a[1], s.b[1]) - m) / BIN); b <= Math.floor((Math.max(s.a[1], s.b[1]) + m) / BIN); b++) { const k = key(a + 100, b + 100); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(s); } });
  return (x, z) => bins.get(key(Math.floor(x / BIN) + 100, Math.floor(z / BIN) + 100)) || []; }
const onto = (s, x, z) => { const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], t = Math.min(1, Math.max(0, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / (dx * dx + dz * dz))); return [Math.hypot(x - s.a[0] - dx * t, z - s.a[1] - dz * t), t]; };

// the river: a valley that falls to the water on both sides, a beach, and a bed. It opens out only past the power station's floor, and draws in again where the river goes under the rock
const W_ = NET.RIVER, water = finder(W_.p.slice(1).map((q, i) => ({ a: [W_.p[i][0], W_.p[i][2]], b: [q[0], q[2]], i })), ({ i }) => 1.35 * W_.valley[i] + W_.half[i] + 40), ran = NET.runs(W_.p.map((q) => [q[0], q[2]]));
function riverAt(x, z) { let best = null; for (const s of water(x, z)) { const [d, t] = onto(s, x, z); if (!best || d < best.d) best = { d, t, i: s.i }; } if (!best) return null; const { d, t, i } = best, v = (a) => mix(a[i], a[i + 1], t); return { d, level: mix(W_.p[i][1], W_.p[i + 1][1], t), half: v(W_.half), bed: v(W_.bed), valley: v(W_.valley) * mix(0.06, 1, ss(25, 150, mix(ran[i], ran[i + 1], t))) * mix(0.12, 1, ss(20, 190, ran[ran.length - 1] - mix(ran[i], ran[i + 1], t))) }; }
const inValley = (w, h) => { if (!w || w.d > w.half + 1.35 * w.valley) return h; const t = (w.d - w.half) / w.valley, hh = h + Math.max(0, w.level + 0.6 - h) * ss(1.35, 1, t); return t <= 0 ? w.level : mix(w.level + 0.1, hh, ss(0, 1, t)); };
const inBed = (w, h) => (w && w.d < w.half ? Math.min(h, w.level - w.bed * Math.min(1, 2.2 * (1 - w.d / w.half)) ** 0.8) : h);

const flatAt = (f, x, z) => { const [lx, lz] = toLocal(f, x, z), s = f.slope || [0, 0]; return { d: outside({ x: 0, z: 0, w: f.w, d: f.d }, lx, lz), y: f.y + s[0] * lx + s[1] * lz }; };
const onFlats = (x, z, h) => { for (const f of NET.FLATS) { if (Math.abs(x - f.x) + Math.abs(z - f.z) > f.w + f.d + 2 * f.blend) continue; const q = flatAt(f, x, z); h = mix(q.y, h, ss(0, f.blend, q.d)); } return h; };
const base = (x, z) => ground(x, z, sample(x, z)), before = (x, z) => { const w = riverAt(x, z); return inBed(w, onFlats(x, z, inValley(w, base(x, z)))); };

// the roads: one with heights of its own keeps them; every other takes the ground's, eased along its length and never steeper than 8.5 %, level with what it runs
// into: a flat, a place's own ground, a bridge's deck, or a road worked out before it; a loose end stays on the ground it stops on
const laid = []; for (const R of [...NET.ROADS].sort((a, b) => (b.y ? 2 : 0) + (b.name === 'rim road' ? 1 : 0) - (a.y ? 2 : 0) - (a.name === 'rim road' ? 1 : 0))) {
  const run = NET.runs(R.p), L_ = run[run.length - 1]; if (R.y) { laid.push({ ...R, y: R.y, run }); continue; }
  const n = Math.max(2, Math.round(L_ / 6)), p = [], y = [], fixed = []; let i = 0;
  for (let k = 0; k <= n; k++) { const u = L_ * k / n; while (i < R.p.length - 2 && run[i + 1] < u) i++; const t = (u - run[i]) / (run[i + 1] - run[i]); p.push([mix(R.p[i][0], R.p[i + 1][0], t), mix(R.p[i][1], R.p[i + 1][1], t)]); }
  p.forEach((q, k) => { const u = L_ * k / n, w = riverAt(...q); let pin = null, least = 1e9; for (const b of spans(R)) if (u > b.from - 3 && u < b.to + 3) pin = b.deck;
    if (pin === null) for (const o of laid) for (let m = 0; m + 1 < o.p.length; m++) { const a = o.p[m], b = o.p[m + 1]; if (Math.abs(a[0] - q[0]) > 60 || Math.abs(a[1] - q[1]) > 60) continue; const [d, t] = onto({ a, b }, ...q); if (d < o.w / 2 + 8 && d < least) { least = d; pin = mix(o.y[m], o.y[m + 1], t); } }
    if (pin === null && outside(YARD, ...toLocal(sub, ...q)) < 42) pin = YARD.y + SINK;   // past the substation it runs level with the yard, or its bank would bury the fence
    if (pin === null) for (const f of NET.FLATS) { const g = flatAt(f, ...q); if (g.d < 1) pin = g.y + SINK; }
    fixed.push(pin !== null || (!R.closed && (k === 0 || k === n)) || Math.hypot(...q) < L.FLAT.r + 8 || ORDER.some((A) => A.pads.some((g) => outside(g, ...toLocal(A, ...q)) < -4))); const h = before(...q); y.push(pin ?? (w && w.d < w.half + w.valley ? Math.max(h, w.level + 1.2) : h)); });
  const at_ = (c, k) => (R.closed ? c[((k % n) + n) % n] : c[k]), win = R.w < 5 ? 3 : 9, g = 0.085 * L_ / n;
  for (let pass = 0; pass < 6; pass++) { const c = [...y]; y.forEach((_, k) => { if (fixed[k]) return; let s = 0, m = 0; for (let j = -win; j <= win; j++) { const v = at_(c, k + j); if (v !== undefined) { s += v; m++; } } y[k] = s / m; }); if (R.closed) y[n] = y[0]; }
  for (let pass = 0; pass < 60; pass++) { for (let k = 1; k <= n; k++) if (!fixed[k]) y[k] = Math.min(y[k - 1] + g, Math.max(y[k - 1] - g, y[k])); if (R.closed && !fixed[0]) y[0] = y[n]; for (let k = n - 1; k >= 0; k--) if (!fixed[k]) y[k] = Math.min(y[k + 1] + g, Math.max(y[k + 1] - g, y[k])); if (R.closed && !fixed[n]) y[n] = y[0]; }
  let worst = 0, where = 0; for (let k = 1; k <= n; k++) { const s = Math.abs(y[k] - y[k - 1]) * n / L_; if (s > worst) { worst = s; where = k; } } if (worst > 0.09) say(`   ${R.name}: ${(100 * worst).toFixed(1)} % at ${p[where].map(Math.round)}, where two fixed heights lie too close`);
  laid.push({ ...R, p, y, run: NET.runs(p) }); }

// which points a road's ground stands on is the tiles' business, so the tiles come first (below); a bed is as much wider than its road as a triangle there is long
let stepAt = () => 5;
const pieces = laid.filter((R) => !R.wall).flatMap((R) => R.p.slice(1).flatMap((b, i) => { const a = R.p[i], u = R.run[i], l = R.run[i + 1] - u; let keep = [[0, 1]]; for (const s of spans(R)) keep = keep.flatMap(([f, t]) => [[f, Math.min(t, (s.from - u) / l)], [Math.max(f, (s.to - u) / l), t]].filter(([m, o]) => o - m > 1e-6));
  return keep.map(([f, t]) => ({ R, a: [mix(a[0], b[0], f), mix(a[1], b[1], f)], b: [mix(a[0], b[0], t), mix(a[1], b[1], t)], ya: mix(R.y[i], R.y[i + 1], f), yb: mix(R.y[i], R.y[i + 1], t) })); }));
const REACH = 64, nearRoads = finder(pieces, (s) => s.R.w / 2 + REACH);
// a road laid by outside/roadline.js leans and has heights of its own: its ground is dug for it (tools/land/earthwork.cjs), cuts, ditches and banks, over what every other road has left
const DUG = NET.ROADS.filter((R) => R.lean && !R.wall), dig = () => makeEarthwork({ roads: DUG, before, noise, sink: SINK }), earth = dig(), FINELY = asItWas(dig);   // FINELY: where the digging asks for fine tiles, and only that
function withRoads(x, z, h) {
  const list = nearRoads(x, z); if (!list.length) return h; const best = new Map();
  for (const s of list) { if (s.R.lean) continue; const [d, t] = onto(s, x, z), o = best.get(s.R); if (!o || d < o[0]) best.set(s.R, [d, mix(s.ya, s.yb, t) - SINK]); }
  // where two meet, each counts by how near it is, so the crossing has one height
  const wide = SHOULDER + Math.SQRT2 * stepAt(x, z); let wy = 0, w = 0, keep = 1; for (const [R, [d, y]] of best) { const half = R.w / 2 + wide, k = 1 - ss(half, half + Math.min(34, 5 + 1.6 * Math.abs(h - y)), d); if (k <= 0) continue; const q = k * k / (0.4 + d * d); wy += q * y; w += q; keep *= 1 - k; }
  return w ? mix(wy / w, h, keep) : h;
}
const ditches = finder(NET.DITCHES.flatMap((D) => D.p.slice(1).map((b, i) => ({ D, a: [D.p[i][0], D.p[i][2]], b: [b[0], b[2]], ya: D.p[i][1], yb: b[1] }))), () => 14);
const onBed = (x, z, step) => { for (const s of nearRoads(x, z)) if (onto(s, x, z)[0] < s.R.w / 2 + SHOULDER + Math.SQRT2 * step) return true; return false; };   // no ditch heaps its own bank up under a road
// where the land lies lower than a ditch runs, the ditch goes between two low banks
function inDitch(x, z, h) { let bank = -1e9, low = 1e9, least = 14; for (const s of ditches(x, z)) { const [d, t] = onto(s, x, z), y = mix(s.ya, s.yb, t); if (d < least) { least = d; bank = y + 0.5 - 0.3 * Math.max(0, d - 6); } if (d < 14) low = Math.min(low, y + 0.7 * Math.max(0, d - 1.5)); } return Math.min(Math.max(h, bank), low); }
let walls = wall5;
// THE BANK. A ditch or the river beside a road takes the ground down no faster than a bank that begins just past the road's edge, or the edge of the bed would be cut off sheer, along the grid's points
// and not along the road. It begins so close that a triangle hanging over it lowers the road's edge by no more than a few centimetres. Past a road's end at a bridge it goes down as it does beside it
const STEEP = 1, EASY = 0.7;   // up to 1 across: to the river, to a ditch (its other side is as easy)
function bankAt(x, z, steep) { const long = Math.SQRT2 * stepAt(x, z), from = Math.max(0.4, long - Math.sqrt(0.4 * long / steep) - 0.6); let y = -1e9;
  for (const s of nearRoads(x, z)) { const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], l = Math.hypot(dx, dz), vx = x - s.a[0], vz = z - s.a[1], t = (vx * dx + vz * dz) / l, on = Math.min(l, Math.max(0, t)), side = Math.max(0, Math.abs(vx * dz - vz * dx) / l - s.R.w / 2);
    y = Math.max(y, mix(s.ya, s.yb, on / l) - SINK - steep * bend(Math.hypot(side, t - on) - from, 2)); } return y; }
const cutBy = (h, low, x, z, steep) => (low < h ? Math.max(low, Math.min(h, bankAt(x, z, steep))) : low);
// a level road that joins a dug one goes over that one's ditch on its own bed, as over a pipe: bed is the ground with the level roads in it, dug the same with the ditch
const overDitch = (x, z, bed, dug) => { if (bed === dug) return dug; const w = Math.SQRT2 * stepAt(x, z); let on = 0, off = 1; for (const s of nearRoads(x, z)) { const d = onto(s, x, z)[0] - s.R.w / 2 - w; if (s.R.lean) off = Math.min(off, ss(0, 3, d - s.R.gravel - 0.5)); else on = Math.max(on, 1 - ss(0, 3, d - SHOULDER)); } return mix(dug, bed, on * off); };
// the rock made for the mountain road runs out in a fan at its foot, over the ring that road leaves from: over another road's bed it lifts nothing, and from the bed's edge it rises gently
const offBeds = (x, z, was, h) => { if (h > was) for (const s of nearRoads(x, z)) { const [d, t] = onto(s, x, z); if (d > s.R.w / 2 + REACH) continue; const e = Math.max(0, d - s.R.w / 2 - (s.R.gravel || SHOULDER) - Math.SQRT2 * stepAt(x, z)), up = 0.18 * e + 0.02 * e * e; h = Math.min(h, s.R.lean ? was + up : Math.max(was, mix(s.ya, s.yb, t) - SINK + up)); } return h; };   // (a dug road leans, and `was` is its bed as dug)
const BRIDGES = require('./land/bridges.cjs')({ noise, ss, mix });   // the rock the two bridges on the rim stand in: their feet are level whatever the land did there before
const G = (x, z) => BRIDGES.shape(x, z, WELL.cut(x - WELL.AT[0], z - WELL.AT[1], PEND.dig(x - PEND.AT[0], z - PEND.AT[1], whole(x, z))));   // the pendulum's bowl and bank are heaped and the well dug last, on what all the others made: each has its own sums (areas/)
const whole = (x, z) => { if (Math.hypot(x, z) <= L.FLAT.r + 15) return L.FLAT.y; const w = riverAt(x, z); const own = stand(x, z, DRIFT.late(x, z, SOUTH.late(x, z, SOUTH.mouth(x, z, onFlats(x, z, inValley(w, base(x, z))))))); const bed = withRoads(x, z, own); let h = BACK.raise(x, z, overDitch(x, z, bed, earth.shape(x, z, bed)), true); let low = h; for (const lim of walls) { const y = offBeds(x, z, h, lim.onWall(lim, x, z, h)); if (lim.first) low = Math.max(low, y); h = lim.first || y <= h ? y : Math.min(y, Math.max(h, low + lift(x, z, low, lim(x, z), () => DRIFT.late(x, z, sample(x, z, bare))))); } h = BACK.raise(x, z, DRIFT.yard(x, z, h)); const d = inDitch(x, z, h); if (d < h || !onBed(x, z, 2.5)) h = cutBy(h, d, x, z, EASY); return cutBy(h, !w || w.d < w.half ? inBed(w, h) : Math.min(h, Math.max(own, w.level + STEEP * (w.d - w.half))), x, z, STEEP); };   // past the water's edge a road's own shoulder comes down to it too

// ---- what colours the ground: how pale (the dry lake, the line the water left on the rock), how moist (the steps, the reservoirs' banks, below the dam) ----
const lakeAt = (x, z) => { let d = 1e9; for (const a of LAKE.arms) for (let k = 0; k + 1 < a.p.length; k++) d = Math.min(d, seg(x, z, a.p[k], a.p[k + 1]) - a.w); return d; };
function coverAt(x, z, h, out, k) {
  let pale = 0, moist = 0; const b = AREAS.base, n = AREAS.nuclear, f = AREAS.farms, d = AREAS.dam;
  if (inReach(b, x, z, 200)) { const a = toLocal(b, x, z), f = b.footprint, q = Math.pow(Math.pow(Math.abs(a[0]) / 1390, 2.6) + Math.pow(Math.abs(a[1] - 95) / 560, 2.6), 1 / 2.6), e = (q - 1) * 560 + 190 * fbm(x / 420, z / 420, 3) + 40 * fbm(x / 90, z / 90, 2); pale = ss(10, -130, e); }
  if (inReach(f, x, z, 60)) { const [lx, lz] = toLocal(f, x, z), T = f.terraces, e = Math.abs(lx) + 16 * noise(x / 60, z / 60); moist = ss(T.from - 8, T.from + 6, Math.abs(lx)) * ss(T.to + 4, T.to - 22, e) * ss(318, 262, Math.abs(lz) + 34 * noise(x / 70 + 4, z / 70)) * (0.8 + 0.2 * noise(x / 33, z / 33)); }
  if (inReach(n, x, z, 0)) { const a = toLocal(n, x, z); for (const q of n.basins) moist = Math.max(moist, 0.85 * ss(16, 2, outside(q, ...a))); }
  if (inReach(d, x, z, 0)) { const [lx, lz] = toLocal(d, x, z); moist = Math.max(moist, 0.6 * ss(40, 14, Math.abs(lx + 8 * noise(x / 30, z / 30))) * ss(60, 90, lz)); }
  if (h < LAKE.level + LAKE.pale + 12 && lakeAt(x, z) < 190 && toLocal(d, x, z)[1] < 10) { const y = h + 1.2 * noise(x / 15, z / 15); pale = Math.max(pale, ss(LAKE.level + LAKE.pale + 1.5, LAKE.level + LAKE.pale, y) * ss(LAKE.level - 26, LAKE.level - 10, y)); }
  pale = Math.max(pale, 0.35 * earth.cover(x, z));   // ground dug or graded for a road is paler than what has lain in the sun
  out[k] = Math.round(255 * pale); out[k + 1] = Math.round(255 * moist);
}

// ---- the tiles: split while the coarser one would be too far wrong, `tol` metres, less near the hub, the roads and the areas ----
const V = L.TILE_N + 1, care = [...ORDER.map((p) => ({ x: p.x, z: p.z, r: p.footprint.r || Math.hypot(p.footprint.w, p.footprint.d) / 2 })), { x: 0, z: 0, r: 2050 }];
const FINE = ORDER.filter((p) => ['cliffs', 'cave', 'farms', 'dam', 'grandstand'].includes(p.name));
// the ground at the edge of a tile, which its neighbour asks for again. Not at every point: a Map holds 16.7 million, and the whole land has more
const memo = new Map(), g2 = (x, z) => { const k = Math.round((x + HALF) * 0.8) * 20000 + Math.round((z + HALF) * 0.8); let y = memo.get(k); if (y === undefined) { y = G(x, z); memo.set(k, y); } return y; };
const near = (x0, z0, size, c, m) => { const dx = Math.max(x0 - c.x, 0, c.x - x0 - size), dz = Math.max(z0 - c.z, 0, c.z - z0 - size); return Math.hypot(dx, dz) - m; };
// what the network asks of a tile: [the coarsest step it may have, metres of room, the points]. Under the mountain road 2.5 m, and 1.25 in its turns, on its ledge and where two of its legs lie so
// close that the wider beds of a 2.5 m grid would leave no slope between them; a ditch is 5 m across, the river 12 or more. A road alone asks nothing: its bed widens
const tight = HILL.flatMap((R) => { const s = NET.runs(R.p), bed = R.w + 2 * (VERGE + Math.SQRT2 * 2.5), out = []; R.p.forEach((a, i) => { for (let j = 0; j < R.p.length; j += 2) { if (Math.abs(s[i] - s[j]) < 90) continue; const d = Math.hypot(a[0] - R.p[j][0], a[1] - R.p[j][1]); if (d < 90 && Math.abs(R.y[i] - R.y[j]) > CLIMB * (d - bed)) { out.push(a); break; } } }); return out; });
const ends = pieces.flatMap((s) => spans(s.R).flatMap((b) => [s.a, s.b].filter((q) => Math.abs(Math.hypot(q[0] - b.at[0], q[1] - b.at[1]) - (b.to - b.from) / 2) < 2)));   // where a road stops at a bridge, the bank goes down 4 m or more in as few metres
const NEEDS = [[1.25, 6, BRIDGES.FINE], [2.5, 34, BRIDGES.FINE], [1.25, 14, WELL.FINE], [1.25, 75, [PEND.AT]], [2.5, 130, [PEND.AT]], [1.25, 12, FINELY.wants], ...FINELY.rough.map(([step, pts]) => [step, 12 + Math.SQRT2 * step, pts]), [2.5, 14, ends], [1.25, 12, tight], [1.25, 8, WALLED.filter((R) => R.fall && !R.grid).flatMap((R) => R.p.filter((_, i) => R.fall[i] > 2 && !(R.flat[i] > 0.5) || R.wider[i] > 1))], [2.5, 12, WALLED.filter((R) => !R.grid).flatMap((R) => R.p)], ...[1.25, 2.5, 5, 10].map((g) => [g, 8, WALLED.filter((R) => R.grid).flatMap((R) => R.p.filter((_, i) => R.grid[i] === g))]), [2.5, 5, NET.DITCHES.flatMap((D) => D.p.map((q) => [q[0], q[2]]))], [5, 12, W_.p.map((q) => [q[0], q[2]])], [5, 45, SOUTH.FINE], [10, 200, SOUTH.ROCK], [2.5, 30, [[SOUTH.CAVE.x, SOUTH.CAVE.z]]], [2.5, 34, SOUTH.CUT], [5, 1, SOUTH.RAMP], [5, 1, SOUTH.NEAR], [5, 1, BACK.NEAR], [10, 1, BACK.FAR], [5, 1, NET.ROADS.flatMap((R) => ((R.rock && R.rock.heaps) || []).filter((h) => h.grid === 5).flatMap((h) => h.edge))], [1.25, 30, SOUTH.TOWER.FINE], [2.5, 40, SOUTH.TOWER.NEAR], [2.5, 12, VIEW.pads.flatMap((q) => [-1, 0, 1].map((k) => toWorld(VIEW, q.x + k * q.w / 2, q.z)))], [2.5, 25, [toWorld(AREAS.solarfarm, -20, 630)]]];   // the last: rows of glass stand close beside that road, on the slope outside the fence. earth.rough: a dug road that names a coarser `grid` asks only for that, out to its wider bed
NEEDS.push([5, 28, NET.ROADS.flatMap((R) => ((R.rock && R.rock.stands) || []).filter((s) => s.last).flatMap(({ poly }) => poly.flatMap((a, i) => { const b = poly[(i + 1) % poly.length]; return [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]; })))]);   // a block that holds a car back (land/highrock.cjs): on a coarser grid its step is one a car climbs
const asked = (x0, z0, step) => NEEDS.some(([most, m, pts]) => step > most && pts.some(([x, z]) => near(x0, z0, step * L.TILE_N, { x, z }, m) < 0));
// where a 10 m grid would spoil a place's level yard, or the bank of its pool, by more than a hand's breadth: a point just inside the edge, or just outside a pool's
const on10 = (x, z) => { const a = Math.floor(x / 10) * 10, b = Math.floor(z / 10) * 10, u = (x - a) / 10, v = (z - b) / 10; return (G(a, b) * (1 - u) + G(a + 10, b) * u) * (1 - v) + (G(a, b + 10) * (1 - u) + G(a + 10, b + 10) * u) * v; };
// the race circuit's own ground: a finer grid only where the coarse one would come up through the tar, or drop away under its edge. 14 m past them too: a fine tile's own edge lies on its coarser neighbour's
const onGrid = (n, x, z) => { const a = Math.floor(x / n) * n, b = Math.floor(z / n) * n, u = (x - a) / n, v = (z - b) / n; return (G(a, b) * (1 - u) + G(a + n, b) * u) * (1 - v) + (G(a, b + n) * (1 - u) + G(a + n, b + n) * u) * v; };
for (const n of [5, 2.5]) NEEDS.push([n, 14, SOUTH.EDGES.filter(([x, z]) => Math.abs(onGrid(2 * n, x, z) - G(x, z)) > (n === 5 ? 0.12 : 0.2))]);
for (const n of [5, 2.5]) NEEDS.push([n, 14, DRIFT.EDGES.filter(([x, z]) => Math.abs(onGrid(2 * n, x, z) - G(x, z)) > (n === 5 ? 0.12 : 0.1))]);   // the drift track's in the same way
const RIMS = ORDER.flatMap((p) => [...p.pads.map((q) => [q, -4]), ...(p.basins || []).map((q) => [q, 3])].filter(([q]) => q.w).flatMap(([q, m]) => { const o = [], w = q.w / 2 + m, d = q.d / 2 + m; for (const s of [-1, 1]) { for (let u = -w; u <= w; u += 12) o.push([q.x + u, q.z + s * d]); for (let u = -d; u <= d; u += 12) o.push([q.x + s * w, q.z + u]); } return o.map((v) => toWorld(p, ...v)); })).filter(([x, z]) => Math.abs(on10(x, z) - G(x, z)) > 0.3);
function split(x0, z0, step) {
  const size = step * L.TILE_N; if (asked(x0, z0, step)) return true; if (step <= 2.5) return false;
  if (step === 5) return FINE.some((p) => { const q = p.name === 'grandstand' ? toWorld(p, 0, -20) : [p.x, p.z], R = { cliffs: 190, cave: 210, farms: 400, dam: 300, grandstand: 330 }[p.name]; return near(x0, z0, size / 1, { x: q[0], z: q[1] }, R) < 0; });
  let away = 1e9; for (const c of care) away = Math.min(away, Math.max(0, near(x0, z0, size, c, c.r))); if (away <= 0 && step > 10) return true;
  if (step === 10 && away > 60) return false;   // past that a wall is a kilometre or more from anywhere to stand
  const tol = step === 10 ? 1.8 + 0.006 * away : 1.2 + 0.004 * away; let bad = 0, n = 0, worst = 0; const by = near(x0, z0, size, AREAS.dam, 350) < 0 ? roughHeld : rough;
  for (let z = z0 + step / 2; z < z0 + size; z += step * 2) for (let x = x0 + step / 2; x < x0 + size; x += step * 2) { const e = Math.abs(sample(x, z, by) - (sample(x - step / 2, z - step / 2, by) + sample(x + step / 2, z - step / 2, by) + sample(x - step / 2, z + step / 2, by) + sample(x + step / 2, z + step / 2, by)) / 4); n++; if (e > tol) bad++; if (e > worst) worst = e; }
  // the river and the ditches cost tiles, and these pay for them: rock out past the places, never the walls seen from the hub, or a yard's edge or a pool's bank that needs the finer grid
  const far = step === 10 && near(x0, z0, size, { x: 0, z: 0 }, 2500) >= 0 && !RIMS.some(([x, z]) => near(x0, z0, size, { x, z }, 0) <= 0); if (step === 10) told.push([bad / n, worst, x0, z0]);
  return bad / n > (far ? (by === rough ? 0.31 : 0.262) : step === 10 ? 0.07 : 0.04);
}
const told = [], leaves = [];
for (let j = 0; j < 2 * HALF / 2560; j++) for (let i = 0; i < 2 * HALF / 2560; i++) (function walk(x0, z0, step) { if (split(x0, z0, step)) { const h = step * L.TILE_N / 2; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) walk(x0 + a * h, z0 + b * h, step / 2); } else leaves.push({ x0, z0, step }); })(i * 2560 - HALF, j * 2560 - HALF, 20);
const LEAST = L.TILE_N * L.STEPS[L.STEPS.length - 1], ACROSS = 2 * HALF / LEAST, whose = new Array(ACROSS * ACROSS); for (const t of leaves) for (let z = t.z0; z < t.z0 + t.step * L.TILE_N; z += LEAST) for (let x = t.x0; x < t.x0 + t.step * L.TILE_N; x += LEAST) whose[Math.round((z + HALF) / LEAST) * ACROSS + Math.round((x + HALF) / LEAST)] = t;
const tileAt = (x, z) => { const i = Math.floor((x + HALF) / LEAST), j = Math.floor((z + HALF) / LEAST); return i < 0 || j < 0 || i >= ACROSS || j >= ACROSS ? undefined : whose[j * ACROSS + i]; };
stepAt = (x, z, m = 0.01) => { let s = 0; for (const [a, b] of [[-m, -m], [m, -m], [-m, m], [m, m]]) { const t = tileAt(x + a, z + b); if (t && t.step > s) s = t.step; } return s; };   // on an edge the coarser of the two, or its triangles there would hang off the bed
walls = wallsAt((x, z) => stepAt(x, z, 9));
const tiles = leaves.map(({ x0, z0, step }) => { const heights = new Float32Array(V * V), cover = new Uint8Array(V * V * L.COVER); let any = false;
  for (let j = 0, k = 0; j < V; j++) for (let i = 0; i < V; i++, k++) { const x = x0 + i * step, z = z0 + j * step; heights[k] = i % (V - 1) && j % (V - 1) ? G(x, z) : g2(x, z); coverAt(x, z, heights[k], cover, 2 * k); if (cover[2 * k] || cover[2 * k + 1]) any = true; }
  // an edge that meets a coarser tile lies on that tile's own edge
  const size = step * L.TILE_N, E = [[(q) => q, (q) => [x0 + q * step, z0 - 1], 'x'], [(q) => (V - 1) * V + q, (q) => [x0 + q * step, z0 + size + 1], 'x'], [(q) => q * V, (q) => [x0 - 1, z0 + q * step], 'z'], [(q) => q * V + V - 1, (q) => [x0 + size + 1, z0 + q * step], 'z']];
  for (const [idx, out, ax] of E) for (let q = 0; q < V; q++) { const [ox, oz] = out(Math.min(q, V - 2)), t = tileAt(ox + (ax === 'x' ? 0.1 : 0), oz + (ax === 'z' ? 0.1 : 0)); if (!t || t.step <= step) continue; const m = t.step / step, a = Math.floor(q / m) * m, f = (q - a) / m; if (f) heights[idx(q)] = heights[idx(a)] * (1 - f) + heights[idx(a + m)] * f; }
  return { x0, z0, step, heights, cover: any ? cover : null }; });
say(`the tiles: ${tiles.length}: ${L.STEPS.map((s) => `${tiles.filter((t) => t.step === s).length} at ${s} m`).join(', ')}; ${tiles.filter((t) => t.cover).length} with colour`);
{ const r = require('./land/teeth.cjs').trim(tiles, { roads: NET.ROADS.filter((R) => R.y && R.rock && R.rock.worn !== undefined), n: L.TILE_N, half: HALF }); say(`the edges of the last cuts: ${r.taken} points came down by over 1 m, the most by ${r.most.toFixed(0)} m`); }

// ---- how much sky each place sees: the mean over 16 directions, looking up from the ground ----
const sky = new Uint8Array(L.SKY_N * L.SKY_N), C10 = 10, M = 2 * HALF / C10 + 1, H10 = new Float32Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) H10[j * M + i] = G(i * C10 - HALF, j * C10 - HALF);
const DIR = Array.from({ length: 16 }, (_, k) => [Math.cos(k / 8 * Math.PI), Math.sin(k / 8 * Math.PI)]), far = []; for (let d = 1; d < 120; d += Math.max(1, d * 0.16)) far.push(d);
for (let j = 0; j < L.SKY_N; j++) for (let i = 0; i < L.SKY_N; i++) { const a = i * 2, b = j * 2, h = H10[b * M + a] + 1; let s = 0;
  for (const [cx, cz] of DIR) { let t = 0; for (const d of far) { const x = Math.round(a + cx * d), z = Math.round(b + cz * d); if (x < 0 || z < 0 || x >= M || z >= M) break; t = Math.max(t, (H10[z * M + x] - h) / (d * C10)); } s += 1 / (1 + t * t); }
  sky[j * L.SKY_N + i] = Math.round(255 * s / DIR.length); }
say('the open sky');
const plain = Buffer.from(L.packLand(tiles, sky));
// a land that covers any tar is not written: the one before it stays (tools/land/clear.cjs)
const under = require('./land/clear.cjs').clear(L.parseLand(plain.buffer.slice(plain.byteOffset, plain.byteOffset + plain.byteLength)).at); if (under.length) throw new Error(`not written, tar lies under the ground at ${under.length} places:\n${under.slice(0, 20).map((u) => `   ${u.what}, ${u.way}: ${u.deep.toFixed(1)} m deep at ${Math.round(u.metre)} m along (${Math.round(u.x)}, ${Math.round(u.z)})`).join('\n')}`); say('no tar under the ground');
const buf = require('zlib').gzipSync(plain, { level: 9 }); buf[9] = 255;   // pressed: outside/landfile.js opens it. Byte 9 names the system it was pressed on; 255 is none
const part = Math.ceil(buf.length / OUTS.length); OUTS.forEach((f, k) => fs.writeFileSync(f, buf.subarray(k * part, (k + 1) * part)));   // cut in equal parts: no file that is pushed may be 10 MB
say(`${OUTS.map((f) => path.relative(process.cwd(), f)).join(' and ')}: ${(buf.length / 1e6).toFixed(2)} MB, ${(plain.length / 1e6).toFixed(2)} MB opened`);
})().catch((e) => { console.error(e); process.exitCode = 1; });
