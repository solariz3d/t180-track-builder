// app/home/world/outside/down_line.js: THE SOUTH FACE, the road between the south loop and the east mesa's rim, and the flat road to its foot. Laid from the foot up.
// The wall is 420 m high and stands in terraces near 40, 190 and 300 m, so the road takes its length from them. Round the foot of the promontory and in round the bay
// under its walls; under the neck of the peninsula that closes the bay; once round that peninsula's cliffs, round its tip and its southern spur, and up on to the neck, now
// 95 m over the place where it passed below; south along the lower terrace east of the bay, one open turn at its end, and back north on the terrace above; round the back
// wall of the amphitheatre; and up a gully through the rim on to the top. One hairpin: every other change of direction goes round a nose or a bay. Pure.
//
//   roads({ curve, even, runs, highLine, MEETS }) -> [the way to it, the climb]     for outside/network.js; the kit is high_line.js's own
//   FACE_MOUTHS     their rows for hub/roads_joins.js MOUTHS       FACE_RANKS   for roadside/ring/ranks.js RANKS
// The way to it leaves the south loop square, on the loop's middle and at its height, crosses the river on a bridge (network.js finds it), passes the north-east end
// of the low rock beyond the river, and goes round the foot of the tower of rock that stands on the floor, the tower inside the bend and never touched. It ends on the
// climb's first point, in its direction, at its height and at its grade, and names it (into), so no edge shows where the climb begins.
import { layRoad } from './roadline.js';
import { LOOP, fast } from './loop_line.js';
import { roadWide } from './widths.js';

// where the climb ends on the rim's road: the place, its height, and the way it is going as it arrives. It is laid level on that line from LEVEL metres before; the
// kit softens a change of grade over some 50 m, so the last 30 m come out level
const TOP = [-4825.5, -2907.7, 429.2], AHEAD = [0.79, 0.61], LEVEL = 60;
const FOOT = 7;   // m: the climb's first height, a low bank over the floor. The two heights in VIA stand at the two ends of the one hairpin: 5 % round it, as the kit eases only bends under 40 m
const FAN = [[0, 1], [5, 1], [9, 0]];   // by the number of a place in VIA: over the floor, round the promontory's foot, its bank runs out as a fan

const VIA = [
  [-4837, -3504, FOOT], [-4849, -3477], [-4878, -3450], [-4916, -3439], [-4956, -3441], [-4996, -3444], [-5036, -3445], [-5075, -3440], [-5113, -3427], [-5149, -3409],   // round the promontory's foot
  [-5184, -3390], [-5220, -3373], [-5257, -3357], [-5295, -3345], [-5335, -3339], [-5374, -3333], [-5411, -3319], [-5444, -3296], [-5480, -3280], [-5520, -3284],   // in round the bay, under its north wall
  [-5552, -3306], [-5570, -3341], [-5574, -3381], [-5567, -3420], [-5548, -3455], [-5515, -3477], [-5476, -3487], [-5438, -3496], [-5401, -3513], [-5373, -3541],   // down the bay's east side, and under the neck
  [-5345, -3569], [-5307, -3580], [-5267, -3578], [-5228, -3583], [-5193, -3601], [-5170, -3633], [-5177, -3670], [-5212, -3688], [-5252, -3693], [-5291, -3702],   // the peninsula's north cliff, and round its tip
  [-5328, -3717], [-5363, -3736], [-5395, -3760], [-5422, -3790], [-5446, -3822], [-5479, -3843], [-5515, -3832], [-5530, -3796], [-5522, -3758], [-5502, -3723],   // its south cliff, and round the southern spur
  [-5485, -3687], [-5482, -3648], [-5500, -3612], [-5528, -3584], [-5554, -3554], [-5576, -3520], [-5605, -3493], [-5643, -3482], [-5683, -3481], [-5722, -3484],   // its east cliff, and up on to the neck
  [-5752, -3501], [-5772, -3535], [-5782, -3574], [-5785, -3614], [-5787, -3654], [-5790, -3694], [-5797, -3733], [-5808, -3772], [-5820, -3810], [-5831, -3848],   // south along the lower terrace
  [-5838, -3888, 249.5], [-5856, -3922], [-5893, -3932], [-5922, -3906], [-5928, -3867, 257.5], [-5917, -3829], [-5898, -3794], [-5880, -3758], [-5867, -3720], [-5861, -3681],   // the turn at its end, and back on the terrace above
  [-5859, -3641], [-5859, -3601], [-5857, -3561], [-5850, -3521], [-5838, -3483], [-5820, -3448], [-5795, -3417], [-5765, -3390], [-5735, -3364], [-5707, -3335],
  [-5683, -3303], [-5658, -3272], [-5627, -3246], [-5595, -3224], [-5569, -3194], [-5563, -3155], [-5571, -3115], [-5573, -3076], [-5558, -3040], [-5529, -3012],   // the amphitheatre's east wall
  [-5496, -2989], [-5459, -2974], [-5420, -2975], [-5384, -2993], [-5352, -3017], [-5318, -3038], [-5280, -3051], [-5241, -3057], [-5202, -3065], [-5165, -3082],   // and its back wall
  [-5135, -3108], [-5112, -3141], [-5090, -3174], [-5058, -3197], [-5020, -3192], [-4991, -3164], [-4979, -3127], [-4984, -3087], [-4992, -3048], [-4987, -3008],   // round the nose, and up the gully
  [-4964, -2976], [-4929, -2956],   // over the top
];

// the flat road, from the south loop: where its straights would meet and each bend's radius. The second lies past the north-east end of the low rock by the river, so
// the road goes round that and not over it. The third is the bend round the tower, a circle of 166 m round its middle, (-4490, -3800): in from the north-west, round
// its south foot and north along its east foot. The last two before the climb are a short S, as tight as the 140 m between the tower's foot and the promontory's allow.
// The climb's own corner comes after these, IN m before its first point and on its direction
const AT = [-3607, -3671], IN = 70, RISE = 8, CORNERS = [[-3777, -3587, 120], [-4130, -3520, 150], [-4621, -4343, 166], [-4672, -3565, 50]];
// its heights, metres along and the height there: down into the river's valley to a level bridge 7 m over the water, and a low bank over the floor from there on
const HEIGHTS = [[60, 3.9, 40], [140, -0.4, 40], [192, -0.4, 40], [300, 5.4, 60], [400, 6.7, 80], [550, 6.8, 80], [700, 6.3, 80], [820, 6.8, 80], [950, 6.2, 80], [1100, 4.2, 100], [1250, 5.9, 100], [1450, 5.5, 100], [1600, 6.7, 80], [1720, 6, 60]];
const VALLEY = { kind: 'paved', w: roadWide(8), shoulder: 0.7, gravel: 1.2, dark: true, grid: 5 };

export function roads({ curve, even, runs, highLine, MEETS }) {
  const top = (MEETS && MEETS.downTop) || TOP, before = (d) => [top[0] - d * AHEAD[0], top[1] - d * AHEAD[1]];
  const climb = highLine({ via: [...VIA, [...before(LEVEL), top[2]], before(LEVEL / 2), top], fan: FAN }, { curve, even, runs });
  const loop = fast(layRoad(LOOP)), i = loop.p.reduce((b, q, k) => (Math.hypot(q[0] - AT[0], q[1] - AT[1]) < Math.hypot(loop.p[b][0] - AT[0], loop.p[b][1] - AT[1]) ? k : b), 0);
  const [a, b] = climb.p, l = Math.hypot(b[0] - a[0], b[1] - a[1]), dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], grade = (climb.y[1] - climb.y[0]) / l;
  const corners = [loop.p[i], ...CORNERS, [a[0] - IN * dir[0], a[1] - IN * dir[1], 50], [...a]], all = layRoad({ corners, heights: [[0, 0], ['end', 0]] }).s.at(-1);
  const way = layRoad({ corners, heights: [[0, loop.y[i]], [20, loop.y[i], 20], ...HEIGHTS, [all - RISE, climb.y[0] - RISE * grade, 2 * RISE], ['end', climb.y[0]]] });
  return [{ name: 'to the south face', ...VALLEY, runsOn: true, into: 'the south face', ...way },
    { name: 'the south face', kind: 'paved', w: roadWide(8.6), wall: true, dark: true, rough: true, ...climb, rock: { heaps: [], takes: [], face: [16, 4], over: [5, 30, 9] } }];   // its cuts are cliffs: 12 to 20 m upright, and 5 up to 1 over that before the rain wears them. What shuts the open top behind them is tools/land/hogback.cjs
}
export const FACE_MOUTHS = [{ road: 'to the south face', r: 12 }, { road: 'the south face', r: 8 }];
export const FACE_RANKS = { 'to the south face': [[0, 1.15], [300, 1.4], [1500, 2]], 'the south face': [[0, 2], [400, 2], [2300, 2.4]] };
