'use strict';
// tools/land/south.cjs: THE SOUTH OF THE CANYON, and the places where the canyon is shut. In the south and the south-east the plateau runs on past the circle it ended at, and
// a wide floor lies in it, with a race circuit's room between the old rock and a new south wall. Nothing leads out: where there was a way, rock stands. hub-land.cjs asks while it makes the shape:
//   further(x, z)          metres the plateau's edge lies further out here than elsewhere (0 almost everywhere)
//   behind(x, z, k)        metres behind the foot of the nearest of these walls, negative on the floor; Infinity where there is none. k: { edge, rough, bays, notch }, the rock's own noises here
//   shut(x, z, rough)      metres inside the rock that closes a way out; -Infinity where nothing is closed
//   sill(x, z)             metres over the floor of a low upright wall across a way out; 0 elsewhere
//   touched(x, z)          does any of this reach here
//   shelf(x, z, f)         { y, flat }: the ground in front of the south's great wall, metres over the floor (f), and how much of it no rain may cut; null elsewhere. Its hills are circuit_land.cjs's
//   lap, late, CUT, NEAR, RAMP, EDGES, TOWER   circuit_land.cjs's: the race circuit's own ground, what of it only the last step can hold, and its points for the finer grids
//   mouth(x, z, h)         the upright face the river runs in under
//   SIDE, SEEDS, ALONE     side canyons, blocks of the plateau, lone rocks: more of hub-land's own kinds
//   FINE, ROCK             places that want the finer grids
// The old rock's south face was the plateau's plain edge, one sheer cut from top to sand. Seen from the floor that is a wall like the others, so here it gets their rubble, cliffs and benches,
// from the same foot inward. All metres, x west, z north. The lines give where the walls stand; the noises move them to and fro, so no wall follows its line.

// how far out the plateau goes on, by bearing (deg, m): nothing at both ends, so it has no beginning. And a little beside the north valley, where the rock is too thin to shut it
const OUT = [[-174, 0], [-166, 420], [-158, 1200], [-150, 2050], [-143, 2500], [-136, 2650], [-129, 2800], [-122, 2950], [-116, 2650], [-109, 2350], [-101, 1950], [-94, 1650], [-87, 1500], [-79, 1500], [-69, 1550], [-61, 1350], [-53, 1350], [-45, 1250], [-37, 600], [-29, 0], [101.5, 0], [105.5, 600], [113, 600], [121.5, 0]];
const LAST = 7480;   // m from the middle, along x or z: the rock is over by there, a little inside the square of the land

// the edge of the floor; the rock stands outside it. Its south wall from the west round to where the river goes under (CAVE), and back by the wall north of the river
const CAVE = { x: -5000, z: -4643, dx: -0.669, dz: -0.743, level: -8.5 };   // the river's last point, the way it runs there, its water
const SOUTH = [[174, -5571], [-159, -5853], [-563, -6050], [-979, -6250], [-1401, -6380], [-1879, -6420], [-2483, -6450], [-3160, -6480], [-3644, -6390], [-4000, -6260], [-4300, -6020], [-4480, -5740], [-4540, -5450], [-4500, -5180], [-4520, -4990], [-4717, -4859], [-4900, -4760], [-4992, -4696], [-5043, -4594], [-5210, -4440]];
const NORTH = [[-5167, -4224], [-4925, -4094], [-4784, -4035], [-4801, -3915], [-4927, -3677], [-4925, -3539], [-4673, -3410]];
const FLOOR = [[500, -4900], [330, -5350], ...SOUTH, ...NORTH, [-4450, -3150], [-4000, -2900], [-2000, -3400], [0, -4000]];

// THE SHELF. Between x -1000 and -4300 the south wall goes up in steps: a shoulder one can sit on, a shelf of hills and side valleys with a race circuit over them (circuit_land.cjs), and the great wall, closed.
const DEEP = 495, RISE = [64, 22];   // m from the foot to the great wall's; to the shoulder's end, and the breadth of the face up from there to the shelf
// rock across a way out: [half its thickness, from, to]. The canyon beside the north valley, the saddle behind the power plant
const SHUT = [[250, [-1570, 5360], [-2140, 5548]], [215, [4480, 2470], [4480, 1870]]];
// the north valley's far end. The far city is seen from the hub through that valley, over this wall: sheer on both sides, in two steps (a point of the grid half way up a face would be a way along it), and low only where the city shows. Its ends stand higher than the rubble of the cliffs beside it, or one walks up that and round: [half its thickness, height, from, to], ENDS: [the middle, metres from it, how much higher]
const SILL = [[84, 46, [-440, 5470], [-900, 5585]], [92, 44, [-900, 5585], [-1410, 5490]]], ENDS = [-900, 176, 96];

// where no rock may stand, with the metres to either side: the south loop's line where it runs past rock, for the road, its shoulders, a bank and a ditch; and the river beside it
const WAY = [[82, [[-36, -3732], [-282, -3971], [-549, -4136], [-800, -4270], [-770, -4520], [-690, -4800], [-610, -5100], [-560, -5400], [-600, -5560], [-720, -5650], [-960, -5760], [-1240, -5730], [-1500, -5650], [-1800, -5560], [-2150, -5490], [-2450, -5330], [-2700, -5110], [-3000, -4960], [-3350, -4860], [-3750, -4790], [-4150, -4700], [-4420, -4540], [-4500, -4390], [-4400, -4260], [-4150, -4190], [-3900, -4110], [-3720, -3920], [-3610, -3680], [-3500, -3500], [-3385, -3340], [-3250, -3170], [-3120, -2960], [-3040, -2720]]],
  [58, [[-2857, -2368], [-2891, -2696], [-2887, -2973], [-3066, -3249], [-3295, -3311], [-3521, -3386], [-3656, -3488]]]];
// THE ROOM ROUND THE MIRRORS. The loop and the river pass between the solar tower's fence (1,446 m from its middle) and the rock, the mirrors in sight all the way, so the rock's foot stands back
// on the west and on the east: [its middle, how far out the foot stands, by bearing from there (deg, m)]. 1,400 and less: nothing asked
const ROOM = { x: -1315, z: -2696, foot: [[-76, 1400], [-62, 1766], [44, 1766], [58, 1400], [82, 1400], [93, 1752], [109, 1747], [119, 1786], [172, 1786], [180, 1835], [186, 1925], [191, 2080], [196, 2150], [208, 1400]] };
// CANYONS WITH A ROAD IN THEM: [how much a bend opens (m), how much steeper than elsewhere the walls stand, the road's line]. Between bends the floor is some 80 m wide; in a bend it opens, and all
// of that on the outside, so the near wall turns the road and the far one stands back.
// The gooseneck runs from the gap south of the airfield to the south's floor and folds back on itself twice on the way, as a river does in rock: its legs lie 200 to 300 m apart with a wall between, steep, or
// that would be a heap of rubble. The other is the way north from its head to the airfield
const ROADED = [
  [42, 1.9, [[2972, -4596], [2850, -4880], [2720, -5080], [2590, -5290], [2480, -5540], [2350, -5760], [2160, -5920], [1960, -6010], [1790, -6030], [1680, -5975], [1650, -5880], [1710, -5790], [1850, -5725], [2000, -5680], [2095, -5615], [2090, -5525], [1990, -5475], [1830, -5465], [1650, -5470], [1490, -5520], [1405, -5640], [1400, -5800], [1370, -5960], [1250, -6075], [1060, -6120], [860, -6105], [690, -6030], [560, -5900], [400, -5790], [170, -5715], [-90, -5640], [-340, -5550], [-600, -5450]]],
  [30, 1.2, [[2931, -3560], [2850, -3800], [2785, -4010], [2790, -4200], [2880, -4400], [2972, -4596]]]];

// [half the width at the mouth, then the points it runs through], into the rock and never through it. The two in the great wall open on the shelf
const SIDE = [
  [60, [-60, -5700], [60, -5960], [-20, -6150], [90, -6290]], [70, [-560, -5960], [-640, -6240], [-560, -6430], [-690, -6600]],
  [58, [-1960, -6800], [-1880, -7010], [-2010, -7130]], [64, [-3400, -6820], [-3490, -7020], [-3360, -7140]],
  [58, [-4430, -5600], [-4740, -5640], [-4920, -5790], [-4950, -5960]], [46, [-4470, -5090], [-4760, -5130], [-4900, -5270]],
  [86, [-5080, -4300], [-5380, -4240], [-5520, -4060], [-5690, -3900], [-5660, -3700]], [50, [-5520, -4060], [-5300, -3950], [-5220, -3800]],
  [60, [-4830, -3640], [-5110, -3560], [-5300, -3400], [-5480, -3330]],
];
// a rock that stands alone where the river turns: [x, z, half the width of the top, height]
const ALONE = [[-4500, -3790, 46, 176]];
// the blocks past hub-land's last ring, by the same rule: a ring's distance, the bearings it runs between, its blocks' levels
const RINGS = [[6250, -172, -74, '3233243132433324'], [6250, -73, -32, '3243324'], [6950, -168, -80, '23343133342334323'], [6950, -79, -36, '34233432'], [7650, -156, -100, '3341332423343'], [8300, -148, -114, '3324133']];

module.exports = ({ noise, ss, mix, seg, polar, block, jog, line }) => {
  if (!noise) return { SIDE };   // the side canyons stand in hub-land's own list, which is made before its noises
  const CIRCUIT = require('./circuit_land.cjs')({ noise, ss, mix });
  const further = (x, z) => { const a = Math.atan2(z, x) * 180 / Math.PI; if (a <= OUT[0][0] || a >= OUT[OUT.length - 1][0]) return 0; let i = 1; while (OUT[i][0] < a) i++; const [p, u] = OUT[i - 1], [q, v] = OUT[i]; return u + (v - u) * ss(p, q, a); };
  const last = (x, z) => Math.max(Math.abs(x), Math.abs(z)) - LAST + 150 * noise(x / 430, z / 430 + 11) + 210 * Math.abs(noise(x / 310, z / 310 + 5));
  // metres outside the floor's edge, negative on it
  const outside = (x, z) => { let d = 1e9, on = false; for (let i = 0, j = FLOOR.length - 1; i < FLOOR.length; j = i++) { const a = FLOOR[i], b = FLOOR[j]; d = Math.min(d, seg(x, z, a, b)); if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) on = !on; } return on ? -d : d; };
  const foot = (x, z) => { const k = 0.25 + 0.75 * ss(60, 320, Math.hypot(x - CAVE.x, z - CAVE.z)); return outside(x + k * (66 * noise(x / 430 + 3, z / 430) + 27 * noise(x / 120, z / 120)), z + k * (66 * noise(x / 430 - 8, z / 430 + 4) + 27 * noise(x / 120 + 7, z / 120))) - k * 22 * Math.abs(noise(x / 60, z / 60 + 9)); };
  const stepped = (x, z) => { const a = x + 190 * noise(x / 330 + 5, z / 330) + 50 * noise(x / 95, z / 95 + 4), b = z + 150 * noise(x / 310, z / 310 - 6); return ss(-820, -1130, a) * ss(-4660, -4380, a) * ss(-5500, -5850, b); };   // 1 where the wall goes up in steps
  // the further of two, eased over k metres where they are alike: where two rocks meet there is no slot between them
  const larger = (a, b, k) => Math.max(a, b) + Math.max(0, k - Math.abs(a - b)) ** 2 / (4 * k);
  // the canyons' lines every 40 m, each point with the metres run and how sharply it turns there, -1 to 1 (1: a bend of 250 m, toward the side on() calls 1), eased over some 200 m
  const canyons = ROADED.map(([opens, steep, pts]) => { const p = line(pts, 40), n = p.length, run = [0]; for (let i = 1; i < n; i++) run.push(run[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    let turn = p.map((q, i) => { const a = p[Math.max(0, i - 2)], b = p[Math.min(n - 1, i + 2)], ux = q[0] - a[0], uz = q[1] - a[1], vx = b[0] - q[0], vz = b[1] - q[1], l = Math.hypot(ux, uz) * Math.hypot(vx, vz); return l ? Math.max(-1, Math.min(1, (ux * vz - uz * vx) / l * 250 / 80)) : 0; });
    for (let k = 0; k < 6; k++) turn = turn.map((v, i) => (turn[Math.max(0, i - 1)] + 2 * v + turn[Math.min(n - 1, i + 1)]) / 4);
    const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); return { opens, steep, p, run, turn, all: run[n - 1], x0: Math.min(...xs) - 1000, x1: Math.max(...xs) + 1000, z0: Math.min(...zs) - 1000, z1: Math.max(...zs) + 1000 }; });
  // the nearest place on one of them: { d, side (1 or -1), s (metres run), turn }, or null
  function on(c, x, z) { if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1) return null; let best = null, at = 1e9; for (let i = 0; i + 1 < c.p.length; i++) { const a = c.p[i], b = c.p[i + 1], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz))), px = x - a[0] - ux * t, pz = z - a[1] - uz * t, d = px * px + pz * pz; if (d < at) { at = d; best = { d: 0, side: ux * pz - uz * px >= 0 ? 1 : -1, s: mix(c.run[i], c.run[i + 1], t), turn: mix(c.turn[i], c.turn[i + 1], t) }; } }
    best.d = Math.sqrt(at); return best; }
  // metres behind the foot of those canyons' walls. The outside of a bend is the side it turns away from; each side has noises of its own, so no two stretches of wall answer each other
  function roaded(x, z, R) { let d = Infinity; canyons.forEach((c, n) => { const q = on(c, x, z); if (!q) return; const w = 41 + c.opens * ss(0.12, 0.52, -q.side * q.turn) + 15 * noise(q.s / 210 + 7 + 24 * n, q.side * 5.3) + 7 * noise(q.s / 77, q.side * 3.1 + 7 + 24 * n);
    const e = q.d - Math.max(38, w) - 0.22 * R - 34 * ss(0.42, 0.75, noise(q.s / 130 + 21 + 72 * n, q.side * 7.7)); d = Math.min(d, e > 0 ? e * c.steep : e); }); return d; }
  // metres behind the foot that leaves the mirrors their room: bays go in behind it, no nose comes out before it. Under the mountain road the rock keeps to the line, its foot no further back than it must be
  function room(x, z, R, bays) { const p = x - ROOM.x, q = z - ROOM.z, d = Math.hypot(p, q); if (d > 2900) return Infinity; let a = Math.atan2(q, p) * 180 / Math.PI; if (a < -76) a += 360; const F = ROOM.foot; if (a <= F[0][0] || a >= F[F.length - 1][0]) return Infinity; let i = 1; while (F[i][0] < a) i++;
    const f = mix(F[i - 1][1], F[i][1], ss(F[i - 1][0], F[i][0], a)), back = a > 60 ? ss(122, 140, a) : 1; return f <= 1400 ? Infinity : d - f - back * (0.45 * R + 0.12 * bays) + (1 - back) * 40; }
  function behind(x, z, { edge, rough, bays, notch }) {
    const r = Math.hypot(x, z); const R = Math.abs(rough); let way = Math.min(room(x, z, R, bays), roaded(x, z, R)); if (r < 3000 || z > 0 || !further(x, z)) return way;
    for (const [w, p] of WAY) for (let k = 0; k + 1 < p.length; k++) if (Math.abs(x - p[k][0]) < 900 && Math.abs(z - p[k][1]) < 900) way = Math.min(way, seg(x, z, p[k], p[k + 1]) - w - 0.4 * R);
    if (r < 4400 || x > 1500) return way; const old = -edge / 1.25 - 0.25 * R; if (old > 900) return way;
    const up = stepped(x, z), still = ss(90, 420, Math.hypot(x - CAVE.x, z - CAVE.z));   // round the cave the wall keeps to its line
    return Math.min(way, larger(old, foot(x, z) - DEEP * up - still * (mix(0.28, 0.16, up) * bays + 0.5 * R + mix(0.35, 0.1, up) * notch), 120)); }
  const shut = (x, z, rough) => { let d = -Infinity; for (const [w, a, b] of SHUT) d = Math.max(d, w - seg(x, z, a, b) - 0.4 * Math.abs(rough)); return d; };
  const sill = (x, z) => { let y = 0; for (const [w, top, a, b] of SILL) { const e = w - seg(x, z, a, b) + 9 * noise(x / 41, z / 41) + 4 * noise(x / 15, z / 15), over = ENDS[2] * ss(0, 6, Math.abs(x - ENDS[0]) - ENDS[1] + 14 * noise(x / 48, z / 48 + 8)); if (e > 0) y = Math.max(y, (top + over) * (0.6 * ss(0, 1.5, e) + 0.4 * ss(18 + 9 * noise(x / 60, z / 60 + 2), 19.5 + 9 * noise(x / 60, z / 60 + 2), e)) + 3 * noise(x / 50 + 1, z / 50) * ss(20, 40, e)); } return y; };
  const touched = (x, z) => further(x, z) > 0 || Math.hypot(x - ROOM.x, z - ROOM.z) < 2900 || canyons.some((c) => x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) || SHUT.some(([w, a, b]) => seg(x, z, a, b) < w + 60) || SILL.some(([w, , a, b]) => seg(x, z, a, b) < w + 40);
  function shelf(x, z, f) {
    const up = stepped(x, z); if (Math.abs(x) > 5200 || (!up && z > -5500)) return null; const s = foot(x, z); if (s < -420) return null;
    const step = 20 + 4 * noise(x / 140 + 6, z / 140), top = CIRCUIT.top(x, z) - f, e = s + 9 * noise(x / 37, z / 37) + 4 * noise(x / 14, z / 14);
    const r0 = RISE[0] + 13 * noise(x / 210 + 9, z / 210), r1 = r0 + RISE[1];   // the shoulder is 40 to 65 m deep
    let y = up * (step * ss(0, 13, e) + (top - step) * ss(r0, r1, e)) * ss(DEEP + 350, DEEP + 230, s); if (up && s < DEEP + 60) y = Math.min(y, Math.max(0, CIRCUIT.valley(x, z) - f));
    return { y, flat: 0.5 * up }; }
  // the river's end: the rock over it stands upright from 10 m past its last point, so a mouth can be set in it (outside/rivergate.js: the face climbs over 7 m, clean over the mouth, rough beside it)
  function mouth(x, z, h) { const p = x - CAVE.x, q = z - CAVE.z, v = p * CAVE.dx + q * CAVE.dz, u = Math.abs(q * CAVE.dx - p * CAVE.dz); if (u > 110 || v < 0 || v > 130) return h;
    const by = ss(11, 26, u), e = v + by * (3 * noise(x / 17, z / 17) + 4 * noise(x / 41, z / 41)), y = CAVE.level - 1.1 + (35.1 + by * 9 * noise(x / 30, z / 30)) * ss(10.2, 17.2, e) + 1.1 * Math.max(0, e - 17.2); return Math.max(h, mix(y, -99, ss(48, 110, u))); }
  const SEEDS = RINGS.flatMap(([R, from, to, s], n) => [...s].map((c, i) => { const [x, z] = polar(from + (i + 0.5 + 0.22 * jog(i + 40, n + 9)) * (to - from) / s.length, R + 0.2 * block * jog(i + 130, n + 9)); return { x, z, top: Number(c), south: true }; }));
  const FINE = [...WAY[0][1].filter(([x, z]) => x > -900 || x < -4300 || z > -4600), ...canyons.flatMap((c) => c.p.filter((_, i) => i % 5 === 0)), [CAVE.x, CAVE.z]]; for (const [, , a, b] of SILL) for (let k = 0; k <= 4; k++) FINE.push([mix(a[0], b[0], k / 4), mix(a[1], b[1], k / 4)]);   // where a road runs close by rock (out on the open floor it brings its own grid), and the low wall, which is sheer
  const ROCK = SHUT.flatMap(([, a, b]) => [a, b]);   // no 20 m tiles where rock shuts a way out
  return { further, last, behind, shut, sill, touched, shelf, mouth, lap: CIRCUIT.lap, late: CIRCUIT.late, CUT: CIRCUIT.CUT, NEAR: CIRCUIT.NEAR, RAMP: CIRCUIT.RAMP, EDGES: CIRCUIT.EDGES, TOWER: CIRCUIT.TOWER, SEEDS, SIDE, ALONE, FINE, ROCK, CAVE };
};
