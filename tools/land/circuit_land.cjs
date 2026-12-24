'use strict';
// tools/land/circuit_land.cjs: THE LAND THE RACE CIRCUIT IS THROWN OVER, all of it made to the line in app/home/world/outside/circuit_line.js: change a bend there, bake, and the ground follows.
// On the shelf under the south's great wall long backs run out from the cliff to the lip like fingers, and between them side valleys open to the north, so water could leave them. On the floor a low hill
// carries the slow part, and earth is banked up outside the corners that lean. south.cjs asks while it makes its shelf, hub-land.cjs once more at the end, for what a 5 m grid cannot hold:
//   top(x, z)              the shelf's ground, metres over the sea: backs and hollows
//   valley(x, z)           how high the ground may be at most where a hollow runs out through the shelf's lip and the shoulder to the floor; Infinity elsewhere
//   lap(x, z, g)           { y, on } or null: the ground g with the hill, the pits' level place, the road's bed and its banks in it, and how much of it no rain may cut
//   late(x, z, h)          the cutting the road drops through, and the ramp the lorries go down at the pits, at whatever detail they are asked for: a rock face lost in a 5 m grid would be a slot
//   ARCH                   { x, z, arch }: the Needle's crossing, and how far to each side of it the upper road has no ground under it
//   LAP, HOLLOWS, CUT, NEAR, RAMP, EDGES   the road's middle line [x, z, its height]; the beds of the side valleys; points that want the finest grid, and the next; the ramp's; and the lap's own, which want a
//                          finer grid only where a coarse one would come through the tar or fall away beside it
// All metres, x west, z north, heights over the sea.
const { layRoad, fallAt } = require('../../app/home/world/outside/roadline.js'), { layCircuit, START, SINK } = require('../../app/home/world/outside/circuit_line.js');
const ROAD = layCircuit(layRoad), LAST = ROAD.p.length - 1, LAP = ROAD.p.map(([x, z], i) => [x, z, ROAD.y[i]]).filter((_, i) => i % 3 === 0);

// where the road crosses its own way down on a bridge (app/home/world/areas/plan.js circuit_bridge): the middle, the way it runs (degrees), and how far off the ground must carry the deck's ends
const BRIDGE = { x: -2484.9, z: -6622, way: 5.08, ends: 46 };
const UNDER = (() => { let at = 0, d = 1e9; ROAD.p.forEach(([x, z], i) => { const e = Math.hypot(x - BRIDGE.x, z - BRIDGE.z); if (ROAD.y[i] < 50 && e < d) { d = e; at = i; } }); return ROAD.s[at]; })();   // the metre of the lap that lies under it
const within = (a, b) => (_, i) => ROAD.s[i] >= UNDER + a && ROAD.s[i] <= UNDER + b, DIVE = ROAD.p.map(([x, z], i) => [x, z, ROAD.y[i]]).filter(within(-252, 324)).filter((_, i) => i % 6 === 0), EACH = 6 * ROAD.s[1];
// THE NEEDLE, where the lap goes out over a stone arch and comes back in through it, 34 m lower: the crossing, how far to each side the upper road lies on the arch and not on the ground (it stands on
// needle.cjs's), and the box the two legs lie in. The upper leg turns into the lower half way round the tower, over FOLD metres to each side of there, where both are the same road at the same height
const NEEDLE = { x: -1420, z: -6527.4, arch: 28, x0: -1800, x1: -1150, z0: -6960, z1: -6330 }, FOLD = 40;
const LEGS = (() => { const near = (from, to) => { let d = 30, m = null; ROAD.p.forEach(([x, z], i) => { const e = Math.hypot(x - NEEDLE.x, z - NEEDLE.z); if (ROAD.y[i] >= from && ROAD.y[i] < to && e < d) { d = e; m = ROAD.s[i]; } }); return m; };
  const over = near(45, 1e9), under = near(0, 45); return over === null || under === null ? null : { over, under, fold: (over + under) / 2 }; })();   // metres of the lap; null while the lap has no Needle
const onArch = (m) => LEGS !== null && Math.abs(m - LEGS.over) < NEEDLE.arch;
// the hill under the slow part, and the low back on the way home: from the one place on the lap to the other the ground between the bends follows the road's heights and dies away into the floor HILL metres out
const metreAt = ([x, z]) => { let d = 1e9, m = 0; ROAD.p.forEach((q, i) => { const e = Math.hypot(q[0] - x, q[1] - z); if (e < d) { d = e; m = ROAD.s[i]; } }); return m; };
const SOFT = [[[-2716, -5730], [-4209, -5218]], [[-2385, -6369], [-1206, -6042]]].map((q) => q.map(metreAt)), HILL = 310;
// the pits' level place and the lorries' ramp in it, in the pits' own frame (areas/circuit_pits/layout.js PAD, TUNNEL): x the way the cars race, z toward the pits, from the start line. It goes down on the stand's side
// (in, low), on level under the track, and up into the paddock (foot, z1); what lies over it is built. It is dug wider
// than it is built: the paving beside it lies over the rest. sink: the ground lies so far under the place's own floors, or from a kilometre off it shimmers through them
const PAD = { x0: -540, x1: 500, z0: -160, z1: 224, sink: 1.2, ease: 62 }, RAMP = { x: -290, half: 13, in: -88, low: -21.5, foot: 27.5, z1: 93.5, deep: 6.5, sink: 0.45 };
const PITS = (() => { const l = Math.hypot(START.toward[0] - START.x, START.toward[1] - START.z), t = [(START.toward[0] - START.x) / l, (START.toward[1] - START.z) / l]; return { own: (x, z) => { const a = x - START.x, b = z - START.z; return [a * t[0] + b * t[1], -a * t[1] + b * t[0]]; }, world: (x, z) => [START.x + x * t[0] - z * t[1], START.z + x * t[1] + z * t[0]] }; })();
const LEDGE = 5.2;   // m from one bed of rock to the next, where they show
// spines and beds, from the cliff outward: [x, z, height]. No two lie equally far apart, or are equally high or deep. What the road does not reach is higher at the cliff and lower at the lip
const BACKS = [
  [[-4330, -6760, 78], [-4170, -6580, 60]],
  [[-3870, -6900, 90], [-3800, -6770, 72], [-3775, -6640, 67], [-3800, -6470, 61]],
  [[-3470, -6940, 96], [-3490, -6790, 81], [-3510, -6645, 72.5], [-3565, -6500, 68]],
  [[-3100, -6950, 82], [-3145, -6790, 74], [-3170, -6640, 70.5], [-3205, -6555, 62]],
  [[-2740, -6950, 92], [-2785, -6790, 73], [-2800, -6658, 68], [-2780, -6555, 63]],
  [[-2480, -6980, 80], [-2450, -6865, 68.5], [-2410, -6800, 65]],
  [[-2620, -6636, 65], [-2420, -6616, 64.5], [-2260, -6594, 65.3], [-2100, -6566, 68]],
  [[-1975, -6960, 94], [-1995, -6838, 73.5], [-1970, -6690, 73], [-1950, -6550, 70], [-1930, -6500, 67]],
  [[-1400, -6930, 92], [-1450, -6790, 78], [-1440, -6680, 66], [-1424, -6610, 63]],
];
const HOLLOWS = [
  [[-4030, -6790, 66], [-3995, -6650, 53], [-3973, -6540, 46], [-3950, -6375, 31], [-3938, -6320, 19], [-3925, -6235, 5]],
  [[-3660, -6900, 72], [-3643, -6702, 61], [-3655, -6590, 55], [-3640, -6480, 42], [-3628, -6430, 25], [-3620, -6365, 5]],
  [[-3300, -6920, 73], [-3335, -6712, 59.5], [-3352, -6610, 54.5], [-3376, -6532, 47], [-3388, -6485, 29], [-3392, -6415, 5]],
  [[-2940, -6960, 66], [-2972, -6812, 54], [-3002, -6690, 45], [-2985, -6570, 31], [-2972, -6515, 17], [-2958, -6435, 5]],
  [[-2205, -6980, 72], [-2255, -6888, 60], [-2300, -6790, 55], [-2385, -6728, 51], [-2470, -6700, 45]],
  [[-1720, -6970, 74], [-1735, -6800, 64.5], [-1665, -6700, 62.5], [-1622, -6630, 61], [-1634, -6560, 46], [-1628, -6480, 29], [-1590, -6390, 15], [-1530, -6300, 6]],   // behind the tower, so it stands free of the cliff
  [[-1475, -6550, 31], [-1400, -6530, 26.5], [-1320, -6470, 21], [-1225, -6360, 12], [-1130, -6235, 5]],   // and before it, out from under the arch
];

// knolls of bare rock, most of them inside a bend, so the road beyond is not seen before one is round: [x, z, half its width, height]
const KNOLLS = [[-3842, -6562, 34, 14], [-3685, -6838, 44, 19], [-3598, -6588, 27, 9], [-3412, -6796, 40, 17], [-3246, -6576, 30, 12], [-3142, -6788, 46, 21], [-2893, -6640, 33, 15], [-2684, -6758, 50, 18], [-2130, -6712, 64, 15], [-1812, -6722, 50, 22], [-1468, -6806, 42, 16], [-4075, -6700, 38, 18]];
const MEAN = 64, MORE = 1.35;   // away from the road the hills are higher and the hollows deeper than beside it

module.exports = ({ noise, ss, mix }) => {
  // the nearest place on a line of [x, z, height]: how far off, how high there, how far along (in pieces)
  const onto = (x, z, p) => { let best = 1e18, y = 0, s = 0; for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz))), d = (x - a[0] - ux * t) ** 2 + (z - a[1] - uz * t) ** 2; if (d < best) { best = d; y = mix(a[2], b[2], t); s = i + t; } } return { d: Math.sqrt(best), y, s }; };
  // every spine and every bed has its say, the nearer the more: round backs, round beds, no edge between two of them
  function top(x, z) { const wx = x + 26 * noise(x / 150 + 4, z / 150) + 9 * noise(x / 52, z / 52 + 6), wz = z + 26 * noise(x / 150 - 7, z / 150 + 2); let w = 0, y = 0; for (const p of [...BACKS, ...HOLLOWS]) { const q = onto(wx, wz, p), k = 1 / (q.d ** 2 + 625) ** 1.7; w += k; y += k * q.y; }
    y = MEAN + MORE * (y / w - MEAN) + 3.2 * noise(x / 92 + 1, z / 92) + 1.7 * noise(x / 33, z / 33 + 3) + 0.7 * noise(x / 14 + 5, z / 14);
    for (const p of HOLLOWS) { const q = onto(wx, wz, p); if (q.d < 70) y = Math.max(y, q.y - 1 - 0.4 * Math.max(0, q.d - 30)); }   // no bed lies lower than its own way out
    // on some flanks the beds of rock show: level ledges round the backs, with sand on them. On others the sand lies smooth
    let rock = 0; for (const [a, b, r, k] of KNOLLS) { const d = Math.hypot(wx - a, wz - b); if (d < 2.2 * r) { const g = ss(2.1, 0.45, d / r); y += k * g; rock = Math.max(rock, ss(0, 0.25, g)); } }
    const bare = Math.max(0.95 * rock, 0.9 * ss(-0.15, 0.35, noise(x / 240 + 12, z / 240 - 5))), n = (y + 1.2 * noise(x / 70, z / 70 + 9)) / LEDGE, b = Math.floor(n); return y + bare * LEDGE * (b + ss(0.55, 0.85, n - b) - n); }
  function valley(x, z) { let y = Infinity; for (const p of HOLLOWS) { const q = onto(x + 13 * noise(x / 60 + 2, z / 60), z + 13 * noise(x / 60, z / 60 - 4), p); if (q.d < 160) y = Math.min(y, q.y + 0.5 * Math.max(0, q.d - 9 - 5 * noise(x / 38 + 8, z / 38)) + 1.3 * noise(x / 24, z / 24 + 1)); } return y; }
  // THE ROAD'S BED round a place: the height of the tar there, leaning as it leans and level past its edge; how far off the road is; its half width; how high the bank outside it goes, and how much of a bank
  // there is. Every point of the road near by has its say, the nearer the more, so two legs of a hairpin share the ground between them without a step
  const BIN = 40, binned = (keep) => { const m = new Map(); ROAD.p.forEach(([x, z], i) => { if (!keep(ROAD.s[i])) return; const a = ROAD.p[Math.max(0, i - 1)], b = ROAD.p[Math.min(LAST, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.floor(x / BIN) * 10000 + Math.floor(z / BIN); if (!m.has(k)) m.set(k, []); m.get(k).push({ x, z, y: ROAD.y[i], lean: ROAD.lean[i], half: ROAD.w[i] / 2, crest: ROAD.crest[i], low: LEGS ? ss(LEGS.fold - FOLD, LEGS.fold + FOLD, ROAD.s[i]) : 0, tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l }); }); return m; };
  const ABOVE = binned((m) => (m < UNDER - 108 || m > UNDER + 108) && !onArch(m)), BELOW = binned((m) => m > UNDER - 430 && m < UNDER + 500);   // over the cutting the shelf stays whole, and the cutting is taken out of it. BELOW runs on past both ends of the dive as far as a bed looks, or the ground there takes the height of its last point and comes through the tar
  // At the Needle one leg lies high over the other, and there each has the ground beside it to itself: a mean of the two would heap earth on the lower tar and dig the upper's away. So the legs are worked
  // out apart, and which counts goes by the cube of how near it is: all of one at its own edge, rock between them
  function bed(x, z, bins, reach) { if (!LEGS || x < NEEDLE.x0 || x > NEEDLE.x1 || z < NEEDLE.z0 || z > NEEDLE.z1) return legBed(x, z, bins, reach, () => 1);
    const a = legBed(x, z, bins, reach, (p) => 1 - p.low), b = legBed(x, z, bins, reach, (p) => p.low); if (!a || !b) return a || b; const t = 1 / (1 + (a.w / b.w) ** 3), o = {}; for (const k of ['y', 'half', 'rise', 'bank', 'wide']) o[k] = mix(a[k], b[k], t); return { ...o, d: Math.min(a.d, b.d) }; }
  function legBed(x, z, bins, reach, share) { let w = 0, y = 0, half = 0, rise = 0, bank = 0, wide = 0, d = 1e9; const n = Math.ceil(reach / BIN), a = Math.floor(x / BIN), b = Math.floor(z / BIN), crown = 16.5 + 2 * noise(x / 31 + 6, z / 31);
    for (let i = a - n; i <= a + n; i++) for (let j = b - n; j <= b + n; j++) for (const p of bins.get(i * 10000 + j) || []) { const dx = x - p.x, dz = z - p.z, q = dx * dx + dz * dz; if (q > reach * reach) continue; const v = -dx * p.tz + dz * p.tx, e = p.half + 1.5, k = share(p) / (q + 40) ** 3; if (!k) continue; d = Math.min(d, q); w += k; half += k * p.half; y += k * (p.y + fallAt(p.lean, Math.max(-e, Math.min(e, v))));
      const out = v * Math.sign(p.lean); if (p.crest && out > 0) { bank += k * Math.min(1, p.crest / 0.8); const m = 4.6 * Math.max(0, p.crest - 2.5); wide += k * m; rise += k * p.crest * ss(p.half + 1.2, crown + m, out); } }
    return w ? { w, y: y / w, half: half / w, rise: rise / w, bank: bank / w, wide: wide / w, d: Math.sqrt(d) } : null; }
  // one low hill, not a road on a dam: the mean of the road's heights round a place, the nearer the more, with some life of its own
  const SLOW = SOFT.map(([from, to]) => ROAD.p.map(([x, z], i) => [x, z, ROAD.y[i], ROAD.s[i]]).filter((q, i) => i % 3 === 0 && q[3] >= from && q[3] <= to)).map((p) => ({ p, x0: Math.min(...p.map((q) => q[0])) - HILL, x1: Math.max(...p.map((q) => q[0])) + HILL, z0: Math.min(...p.map((q) => q[1])) - HILL, z1: Math.max(...p.map((q) => q[1])) + HILL }));
  function hill(x, z, g) { for (const { p, x0, x1, z0, z1 } of SLOW) { if (x < x0 || x > x1 || z < z0 || z > z1) continue; let w = 0, y = 0, d = 1e9; for (const q of p) { const e = (x - q[0]) ** 2 + (z - q[1]) ** 2, k = 1 / (e * e + 9e5); w += k; y += k * q[2]; if (e < d) d = e; } d = Math.sqrt(d); if (d > HILL) continue; g = mix(g, y / w - 0.5 + (1.5 * noise(x / 95 + 2, z / 95) + 0.8 * noise(x / 37, z / 37 + 8)) * ss(12, 60, d), ss(HILL, 40, d + 30 * noise(x / 160, z / 160 + 3))); } return g; }
  const pad = (x, z, g) => { const [a, b] = PITS.own(x, z), d = Math.hypot(Math.max(PAD.x0 - a, 0, a - PAD.x1), Math.max(PAD.z0 - b, 0, b - PAD.z1)); const deep = (PAD.sink - SINK) * ss(9, 0, d); return d < PAD.ease ? { y: mix(g, START.y - SINK - deep, ss(PAD.ease, 0, d)), on: ss(PAD.ease, 0, d), deep } : { y: g, on: 0, deep: 0 }; };   // deep: only under the place itself; its own bank covers the step
  // where a side valley's bed crosses the road the earth outside a bank leaves a gap, or it would dam the valley
  const gap = (x, z) => ss(8, 26, Math.min(...HOLLOWS.map((p) => onto(x, z, p).d)) + 3 * noise(x / 19, z / 19 + 2));
  // A bank is earth and has to look it: past 0.4 across a slope is painted as rock (outside/landskin.js), so the higher a bank stands the wider are its face to the road (wide) and its back.
  // again: the second time, over ground that is shaped already and has been rained on. The rain carries sand down on to the bed, so the bed is laid once more, as every road's is; a wall beside it stays
  function lap(x, z, g, again = false) { if (x > -500 || x < -4760 || z > -4720 || z < -7100) return null; const flat = pad(x, z, again ? g : hill(x, z, g)), b = bed(x, z, ABOVE, 170); let y = flat.y, on = flat.on;
    if (b) { const to = b.y - SINK - flat.deep + (b.rise > 0 ? b.rise * gap(x, z) : 0), off = Math.abs(to - y), from = mix(21, 18, b.bank) + b.wide, past = mix((24 + Math.min(118, 3.6 * off)) * (1 + 0.28 * noise(x / 44 + 3, z / 44)), Math.max(19, 4.2 * off) + 3 * noise(x / 27, z / 27 + 5), b.bank), k = ss(from + past, from, b.d - 0.3) * (1 - flat.on * ss(22, 40, b.d)), k1 = again ? k * ss(14, 6, y - to) : k; y = mix(y, to, k1); on = Math.max(on, k1); }
    return { y, on }; }
  // THE CUTTING. Its floor carries the road, a verge and the stones that fall; it opens toward the floor below. The faces go up in lifts: the beds of rock lie level, so the ledges between them are level too,
  // and the road falls through them. Each side has a mind of its own: here it stands steep in a nose, there it has broken back into a bay with a heap at its foot, and gullies come down between
  const X = DIVE.map((p) => p[0]), Z = DIVE.map((p) => p[1]), x0 = Math.min(...X) - 170, x1 = Math.max(...X) + 170, z0 = Math.min(...Z) - 170, z1 = Math.max(...Z) + 170, BED = 8.4;
  function dive(x, z, h) { if (x < x0 || x > x1 || z < z0 || z > z1) return h; const q = onto(x, z, DIVE); if (q.d > 160) return h; const tar = bed(x, z, BELOW, 170); if (!tar) return h;
    const road = tar.y - SINK, c = DIVE[Math.min(DIVE.length - 2, Math.floor(q.s))], g = DIVE[Math.min(DIVE.length - 1, Math.floor(q.s) + 1)], side = (g[0] - c[0]) * (z - c[1]) - (g[1] - c[1]) * (x - c[0]) > 0 ? 1 : -1, m = q.s * EACH;   // m: metres run down the dive
    const open = ss(-6600, -6500, z), bay = noise(m / 41 + 30 * side, side * 4.7), gully = Math.max(0, 1 - Math.abs(noise(m / 58 + 11 * side, 2.2 * side + q.d / 160)) / 0.085);
    const e = q.d - 16 - 21 * open - 17 * ss(-0.1, 0.5, bay) - 4 * noise(x / 21, z / 21 + side) - 1.8 * noise(x / 8, z / 8) - gully * (5 + 0.24 * q.d); let y = h;
    if (e > 0) { const lean = mix(1.75, 0.8, ss(-0.25, 0.45, bay)) * mix(1, 0.8, open), warp = 2.4 * noise(x / 75, z / 75 + side) + 0.014 * (z + 6600), raw = road + lean * e + 1.6 * noise(x / 13 + 2, z / 13), n = (raw + warp) / BED, b = Math.floor(n), f = n - b, back = 0.16 * noise(b * 3.7 + m / 23, b * 1.9 + side * 5);
      const wall = Math.max(road + 0.12 * Math.min(e, 6), BED * (b + 0.14 * f + 0.86 * ss(0.28 + back, 0.6 + back, f)) - warp), k = Math.min(7, Math.max(0.05, 0.4 * (h - road))), d = h - wall; y = d > k ? wall : d < -k ? h : h - (d + k) ** 2 / (4 * k); }   // the brink is worn round, not cut
    else y = Math.min(h, road);
    const c0 = Math.cos(BRIDGE.way * Math.PI / 180), s0 = Math.sin(BRIDGE.way * Math.PI / 180), u = Math.abs((x - BRIDGE.x) * c0 + (z - BRIDGE.z) * s0), v = Math.abs((z - BRIDGE.z) * c0 - (x - BRIDGE.x) * s0); if (v < 34) y = Math.max(y, h - 1.5 * Math.max(0, BRIDGE.ends + 2.5 * noise(x / 16, z / 16) - u) - 60 * ss(13, 34, v));   // no bay eats the ground the bridge's ends lie on
    return Math.max(y, road - 0.45 * Math.max(0, e)); }   // and where the ground lies lower than the road, a bank carries it
  // the lorries' ramp at the pits
  const ramp = (x, z, h) => { const [a, b] = PITS.own(x, z); return Math.abs(a - RAMP.x) > RAMP.half || b < RAMP.in || b > RAMP.z1 ? h : Math.min(h, START.y - RAMP.sink - RAMP.deep * Math.min(1, (RAMP.z1 - b) / (RAMP.z1 - RAMP.foot), (b - RAMP.in) / (RAMP.low - RAMP.in))); };
  const late = (x, z, h) => { const l = lap(x, z, h, true); return ramp(x, z, dive(x, z, l ? l.y : h)); };
  const EDGES = ROAD.p.flatMap(([x, z], i) => { if (i % 3 || i === LAST || Math.abs(ROAD.s[i] - UNDER) < 330 || onArch(ROAD.s[i])) return []; const a = ROAD.p[Math.max(0, i - 1)], b = ROAD.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; return [-ROAD.w[i] / 2, -4, 0, 4, ROAD.w[i] / 2, ...(ROAD.crest[i] ? [16.5 * Math.sign(ROAD.lean[i])] : [])].map((v) => [x + nx * v, z + nz * v]); });
  const DUG = [RAMP.in, -65, -42, RAMP.low, 3, RAMP.foot, 45, 70, RAMP.z1].flatMap((b) => [-1, 0, 1].map((k) => PITS.world(RAMP.x + k * RAMP.half, b)));
  const CUT = DIVE.filter((_, i) => i % 2 === 0), NEAR = [[-2620, -6500], [-2900, -6500], [-2620, -6720]];   // NEAR: the lip beside the cutting, for the 5 m grid
  return { top, valley, lap, late, LAP, ARCH: NEEDLE, HOLLOWS, CUT, NEAR, RAMP: DUG, EDGES };
};
