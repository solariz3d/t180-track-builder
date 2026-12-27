// app/home/world/outside/westhigh_line.js: THE WEST RIM, on from the end of the west climb (westrim_line.js): up to the rim, along it, and down to the gooseneck. Pure.
// The heights in the far west lie in three steps, 196, 315 and 435 m, with a wall between any two. The road takes no wall straight:
//   UP      from the bench by three big round bends, each some 130 m across, in a bowl the rock has fallen out of, and out of it by a draw on to the top
//   RIM     along the top to the brink in the south; back under itself on a ledge down to the middle step; over that and up again on the scree at the next wall; through a gap to the
//           highest ground, down past the head of a side canyon with the dry lake under it and off by a spur; and up the face of the last knoll
//   DOWN    round the canyon under the knoll, along its walls: round its head on the upper ledge, back lower down, out to the nose over the gooseneck, in again and round, and out along its floor
//
//   roads(kit) -> [road]     one road of outside/network.js, with `rock`, what tools/land/highrock.cjs does to the ground before the road is cut in it. kit: high_line.js's own,
//                            WESTRIM, the west climb's line, where this road begins, and GOOSE, the gooseneck's, where it ends
import { roadWide } from './widths.js';
const UP = [
  [4686, -502.5], [4680, -521], [4685, -542, 199], [4703, -559], [4729, -562], [4751, -547, 203], [4761, -516],
  [4765, -440], [4791, -360], [4808, -275], [4799, -185], [4803, -100], [4820, -36], [4850, 6], [4890, 20], [4927, 4], [4951, -38],
  [4962, -110], [4974, -200], [4954, -300], [4957, -400], [4982, -500], [4965, -600], [4971, -690], [4996, -750], [5036, -783], [5078, -772], [5101, -733], [5100, -680],
  [5090, -600], [5060, -520], [5057, -440], [5045, -370], [5063, -315], [5094, -281], [5134, -274], [5171, -295], [5195, -342], [5206, -410],
  [5218, -520], [5199, -620], [5237, -705], [5291, -783], [5359, -863], [5405, -944, 433], [5418, -1026, 437]];
const RIM = [
  // rolling, in from the edge and out to it
  [5404, -1115], [5366, -1225, 428], [5340, -1330], [5316, -1430, 431], [5292, -1537, 431],
  // down in a draw to the brink, round, and back under itself on the ledge
  [5270, -1654], [5240, -1737], [5200, -1825], [5172, -1905], [5130, -1972], [5050, -2005], [4940, -2020], [4850, -2036], [4790, -2060], [4752, -2100], [4762, -2143], [4810, -2164], [4910, -2178], [5020, -2182], [5110, -2194], [5160, -2235], [5160, -2300], [5111, -2368, 315],
  // over the middle step
  [5025, -2433, 319], [4923, -2497, 312], [4810, -2541, 320], [4725, -2560], [4682, -2595], [4697, -2642],
  // up on the scree
  [4785, -2696], [4868, -2745], [4940, -2805], [4996, -2880], [5030, -2965], [5034, -3040], [5008, -3108], [4940, -3176], [4846, -3232], [4756, -3246], [4643, -3230], [4560, -3225], [4443, -3247, 438],
  // the highest, and down past the side canyon's head
  [4340, -3290, 441], [4270, -3368], [4231, -3450], [4210, -3535], [4155, -3597], [4070, -3645], [3985, -3692], [3910, -3758], [3843, -3800], [3808, -3850], [3793, -3915], [3797, -3994], [3818, -4065], [3869, -4134], [3933, -4197], [3992, -4262, 332], [4040, -4322, 331]];
const DOWN = [
  // up the last knoll by a cleft, and down round the canyon's head on its upper ledge
  [4062, -4385], [4048, -4450], [4014, -4516], [3964, -4580, 355], [3912, -4640, 360], [3880, -4690, 359], [3866, -4735], [3866, -4780], [3872, -4826], [3878, -4870], [3876, -4913], [3863, -4951], [3841, -4983], [3811, -5006], [3780, -5015], [3751, -5007], [3734, -4982],
  // back, lower down, along the wall under that ledge to the nose
  [3729, -4945], [3729, -4902], [3725, -4855], [3707, -4809], [3681, -4772], [3656, -4734], [3625, -4700], [3585, -4676], [3545, -4650], [3508, -4625], [3470, -4599], [3428, -4583], [3386, -4571], [3347, -4554], [3309, -4530], [3266, -4511], [3225, -4490], [3194, -4460], [3170, -4420], [3147, -4380], [3125, -4341], [3112, -4303],
  // round on the nose, over the gooseneck, and in again along the lower wall
  [3096, -4276], [3070, -4270], [3053, -4290], [3056, -4327], [3075, -4367], [3098, -4401], [3126, -4435], [3153, -4467.5], [3182.8, -4501.3], [3211.5, -4542], [3236, -4574], [3266, -4600], [3301, -4615], [3346, -4623], [3390, -4632], [3435, -4651], [3474, -4680], [3503, -4714], [3529, -4749], [3553, -4786], [3582, -4822], [3605, -4862], [3616, -4906], [3611, -4952], [3587, -4990], [3546, -5010], [3497, -5016], [3451, -5009], [3409, -4994], [3366, -4976], [3326, -4959], [3282, -4942], [3243, -4919], [3207, -4891], [3168, -4866], [3130, -4840],
  // the last turn, on the scree in the corner, and round once more at the foot of the walls and out over the floor
  [3104, -4808], [3102, -4776], [3126, -4756], [3156, -4769], [3182, -4806], [3232, -4852], [3290, -4888], [3350, -4914], [3410, -4929], [3465, -4929], [3509, -4908], [3530.5, -4869.5], [3518, -4830.5], [3482.5, -4799], [3458, -4767], [3422, -4746], [3384, -4728], [3344, -4711], [3300, -4695], [3258, -4677], [3218, -4653], [3180, -4628], [3142, -4606], [3100, -4589], [3035, -4575]];

// where the bed is wider, for the view: over the edge of the heights, on the ledge under the brink, on the scree and on the nose over the gooseneck a car's width more; over the dry
// lake a place to stop (roadside/rough.js knows one on a road, where this is over 1)
const WIDE = [[5340, -1330, 1], [5110, -2194, 1], [5030, -2965, 1], [3985, -3692, 2], [3910, -3758, 2], [3070, -4270, 1]];

// what the rock does: BOWL, the outline of the hollow the three round bends lie in, and heights along the brink before it; BRINK, that of the ledges where the road turns back under itself
const BOWL = [[4700, -585], [4735, -520], [4756, -440], [4760, -300], [4742, -200], [4695, -130], [4682, -70], [4642, -20], [4615, 45], [4680, 72], [4800, 78], [4900, 72], [4980, 30], [5008, -60], [5008, -180], [5050, -238], [5130, -230], [5200, -262], [5240, -330], [5246, -430], [5250, -540], [5250, -640], [5295, -725], [5350, -790], [5425, -900], [5438, -985], [5390, -985], [5330, -890], [5240, -800], [5165, -760], [5110, -815], [5040, -828], [4975, -800], [4940, -720], [4930, -620], [4850, -590], [4770, -580]];
const BEFORE = [[4690, -65, 224], [4660, -5, 230], [4702, -125, 217], [4748, -200, 213], [4640, 38, 234], [4700, 40, 240], [4764, -300, 211], [4760, 45, 244]];
// ledges and outcrops where a car could climb out of the road's own ground: each one's upper edge, with its height, and drawn on the 5 m grid, for on a coarser one they are no step. The rest of what holds a car in lies far below the road (tools/land/hogback.cjs)
const LEDGE = [[5404, -600, 484], [5358, -616, 487], [5300, -632, 482], [5238, -643, 478]], KNOBS = [[[4154, -3890, 471], [4176, -3936, 460], [4160, -3982, 460]], [[4492, -3494, 493], [4512, -3478, 495], [4540, -3472, 489], [4563, -3471, 487], [4574, -3492, 475], [4582, -3520, 473]], [[4265, -4055, 383], [4276, -4070, 380], [4290, -4100, 366], [4290, -4126, 366]], [[4486, -3496, 491], [4450, -3482, 489], [4433, -3520, 489]],
  [[4172, -3832, 501], [4153, -3866, 500], [4158, -3892, 497]], [[5190, -232, 461], [5164, -213, 461], [5138, -218, 457]], [[4214, -3744, 489], [4188, -3806, 492]], [[4300, -3656, 499], [4292, -3672, 500], [4294, -3690, 500], [4240, -3728, 489], [4226, -3752, 486]], [[4356, -3588, 492], [4334, -3602, 492], [4320, -3640, 492], [4302, -3646, 490]], [[4634, -3520, 487], [4602, -3498, 492], [4584, -3507, 485]], [[4448, -3530, 490], [4430, -3527, 491], [4398, -3576, 490]],
  [[5150, -3100, 475], [5134, -3090, 471], [5114, -3086, 465]], [[5254, -376, 471], [5282, -400, 471]], [[4390, -3594, 491], [4383, -3573, 492], [4350, -3580, 490]], [[5250, -430, 480], [5272, -446, 487], [5292, -479, 486], [5284, -512, 492], [5268, -540, 485]]];
const BRINK = [[5122, -1990], [5085, -2062], [5108, -2132], [5095, -2201], [4910, -2194], [4800, -2180], [4742, -2155], [4732, -2098], [4775, -2042], [4850, -2018], [4940, -2002], [5050, -1985]];

// one bend runs into the next: a curve through points changes how tight it is at each of them, all at once. Two rounds of evening out take that away, over a fifth of the bend's own
// radius to each side and no more than 42 m, so a tight turn keeps its size
function eased(p) {
  for (let round = 0; round < 2; round++) {
    const n = p.length, r = p.map((b, i) => { if (!i || i === n - 1) return 1e4; const a = p[Math.max(0, i - 2)], c = p[Math.min(n - 1, i + 2)], area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2; return area < 1e-6 ? 1e4 : Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) * Math.hypot(a[0] - c[0], a[1] - c[1]) / (4 * area); });
    p = p.map((_, i) => { let least = 1e4; for (let j = Math.max(0, i - 8); j <= Math.min(n - 1, i + 8); j++) least = Math.min(least, r[j]); const k = Math.min(i, n - 1 - i, Math.max(1, Math.min(7, Math.round(least / 30)))); let x = 0, z = 0; for (let j = i - k; j <= i + k; j++) { x += p[j][0]; z += p[j][1]; } return [x / (2 * k + 1), z / (2 * k + 1)]; });
  }
  return p;
}

export function roads({ curve, even, runs, highLine, WESTRIM, GOOSE }) {
  const from = WESTRIM.p.at(-1), on = GOOSE.p.reduce((b, q) => (Math.hypot(q[0] - 2952, q[1] + 4571) < Math.hypot(b[0] - 2952, b[1] + 4571) ? q : b));
  const via = [[from[0], from[1], WESTRIM.y.at(-1)], ...UP, ...RIM, ...DOWN, [on[0], on[1], 7]], wide = via.map(([x, z], k) => [k, (WIDE.find((q) => q[0] === x && q[1] === z) || [0, 0, 0])[2]]), road = highLine({ via, wide, joins: [{ road: GOOSE, end: 1, bed: 8 }] }, { curve: (v, step) => eased(curve(v, step)), even, runs });
  const { p, y } = road, n = p.length, at = ([x, z]) => p.reduce((b, q, i) => (Math.hypot(q[0] - x, q[1] - z) < Math.hypot(p[b][0] - x, p[b][1] - z) ? i : b), 0);
  const legs = (a, b) => { const from = at(a), to = at(b); return p.map((q, i) => [q[0], q[1], y[i]]).filter((_, i) => i >= from && i <= to && i % 3 === 0); };   // the ends found once: looked for at every point they took a second and a half of every opening
  // a fall of rock the road lies on: from one place of it to another, falling away on its right (side 1) or its left (-1) past the bed, level behind it for so many metres and then falling
  // the other way too, unless the wall it lies against stands higher there; low: nothing of it past the brink of ground that high
  const under = (a, b, side, behind, low, slope = 0.68, off = 9) => { const edge = []; for (let i = at(a); i <= at(b); i += 8) { const u = p[Math.max(0, i - 2)], v = p[Math.min(n - 1, i + 2)], l = Math.hypot(v[0] - u[0], v[1] - u[1]); edge.push([p[i][0] - (v[1] - u[1]) / l * off * side, p[i][1] + (v[0] - u[0]) / l * off * side, y[i] - 1]); } return { edge: side > 0 ? edge : edge.reverse(), slope, behind, back: slope, low }; };
  return [{ name: 'the west rim', kind: 'paved', w: roadWide(8.6), wall: true, dark: true, rough: true, ...road,
    // a cut beside this road is low and leans back, and its ledge is broken: one drives close under it
    rock: { over: [1.8, 30, 6], face: [3.2, 2.4, 1.5, 1.9],
      heaps: [under([4810, -2164], [5160, -2300], -1, 45, 280), under([4697, -2642], [5034, -3040], 1, 60, 280), under([3808, -3850], [3992, -4262], 1, 18, 290), under([3130, -4840], [3100, -4589], 1, 40, -20),
        { edge: LEDGE, slope: 5, behind: 45, back: 0.5, grid: 5 }, ...KNOBS.map((edge) => ({ edge, slope: 4, behind: 9, back: 4, grid: 5 }))],
      // what would be left standing inside the first bend; and the headland before the dry lake, down to the road, where one stops to look out over it
      takes: [{ y: 385, wall: 2.2, poly: [[3992, -3672], [3940, -3630], [3888, -3636], [3878, -3700], [3904, -3746], [3950, -3710]] },
        // a ledge in the wall behind the bends, as high as the middle step lies everywhere here
        { y: 317, poly: [[4668, 70], [4672, 104], [4790, 120], [4905, 114], [5018, 66], [5052, -50], [5046, -165], [5006, -170], [4985, 25], [4900, 66], [4790, 74]] },
        { y: 202, poly: [[4700, -500], [4752, -496], [4752, -532], [4730, -549], [4708, -546], [4698, -528]] }],
      lays: [{ poly: BOWL, legs: [...legs([4680, -521], [5418, -1026]), ...BEFORE], fall: 5 }, { poly: BRINK, legs: legs([5130, -1972], [5110, -2194]), wall: 2.6, fall: 5 }] } }];
}
