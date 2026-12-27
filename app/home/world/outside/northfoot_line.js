// app/home/world/outside/northfoot_line.js: THE NORTH DESCENT, from the mesa where it leaves the north rim's road back to that road near its foot, by the valley south of it. It
// starts down at once, on a ledge along the mesa's south rim, comes out round its nose over the ravine on the east side, and follows the wall between the upper and the lower terrace
// east. There it swings round and comes back west along the lower terrace, held up against that wall, turns under itself once, and then has the valley's whole north side to come down
// on: a ledge going west, out round the noses and in at the gullies, far out round the spur at the bay's mouth and in round the bay, and round the foot of the last low nose, to where
// the other road has climbed to it. Pure, no imports.
//
//   roads({ curve, even, runs, highLine, uTurn, MEETS, ROADS }) -> [road]     as every line file of these heights gives them (outside/high_line.js); ROADS: the rows before it, for
//                     the north rim's: this road ends on it, square to it and at its height
import { roadWide } from './widths.js';
const AT = [-1973, 3870, 23.5];   // about where the two roads meet: that road's point nearest to it is the end, and this is the end itself if there is no such row
const ARC = 26;   // m, the radius of the turn there

const via = (uTurn) => [
  [-3055, 3780], [-3100, 3726], [-3175, 3696], [-3250, 3690], [-3325, 3702], [-3385, 3745, 367.8], [-3440, 3778], [-3500, 3774],                 // the south rim, and in behind the nose
  [-3550, 3780], [-3600, 3802], [-3655, 3798], [-3700, 3760], [-3745, 3724], [-3810, 3708], [-3880, 3712], [-3960, 3700], [-4020, 3702],   // round the ravine's head, and along the wall
  [-4056, 3694], [-4070, 3669], [-4054, 3645], [-4015, 3640], [-3950, 3646], [-3880, 3634], [-3800, 3642], [-3710, 3664], [-3620, 3654], [-3530, 3664],   // the bend in the east, and back over the lower terrace
  [-3485, 3656], [-3430, 3646], ...uTurn([-3430, 3646], [-3428, 3592]), [-3428, 3592], [-3480, 3592], [-3532, 3594], ...uTurn([-3532, 3594], [-3532, 3540], -1), [-3532, 3540],   // the hook
  [-3455, 3530], [-3390, 3522], [-3335, 3500], [-3278, 3482], [-3225, 3498], [-3180, 3538], [-3135, 3576], [-3090, 3544], [-3052, 3518], [-3006, 3546], [-2960, 3577], [-2910, 3536], [-2862, 3500], [-2812, 3528], [-2762, 3500], [-2700, 3510], [-2632, 3492], [-2556, 3494], [-2506, 3530], [-2524, 3580], [-2602, 3602],   // the ledge west
  [-2656, 3642], [-2662, 3700], [-2645, 3764], [-2600, 3806], [-2530, 3810], [-2455, 3800], [-2395, 3786], [-2345, 3770], [-2306, 3738], [-2272, 3694], [-2228, 3656],   // in round the bay
  [-2160, 3648], [-2095, 3650], [-2035, 3656], [-1980, 3656], [-1930, 3680], [-1914, 3724], [-1928, 3766],   // round the foot of the low nose, and in beside the other road
];
const HEAPS = [
  { edge: [[-3350, 3575, 120], [-3430, 3590, 130], [-3515, 3600, 100]], slope: 1.3 },      // under the hook
];

// the last places: beside the north rim's road, round a quarter of a circle, and straight on to it, the last of it level
function join(rows) {
  const R = rows.find((r) => r.name === 'the north rim'); let q = AT, n = [-0.87, -0.49];
  if (R) { const off = (p) => Math.hypot(p[0] - AT[0], p[1] - AT[1]); let i = 1; for (let k = 1; k < R.p.length - 1; k++) if (off(R.p[k]) < off(R.p[i])) i = k; const a = R.p[i - 1], b = R.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); q = [...R.p[i], R.y[i]]; n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; if (n[0] > 0) n = [-n[0], -n[1]]; }
  const at = (u, v) => [q[0] + u * n[0] - v * n[1], q[1] + u * n[1] + v * n[0]];   // m back from the join, and m before it along the other road
  return [at(ARC + 20, ARC + 34), at(ARC + 20, ARC), at(0.924 * ARC + 20, 0.617 * ARC), at(0.707 * ARC + 20, 0.293 * ARC), at(0.383 * ARC + 20, 0.076 * ARC), [...at(20, 0), q[2]], q];
}

export function roads({ curve, even, runs, highLine, uTurn, MEETS, ROADS }) {
  const rim = ROADS.find((r) => r.name === 'the north rim');
  return [{ name: 'the north descent', kind: 'paved', w: roadWide(8.6), wall: true, dark: true, rough: true, ...highLine({ via: [MEETS.mesa, ...via(uTurn), ...join(ROADS)], joins: rim ? [{ road: rim, end: 0, bed: 34 }, { road: rim, end: 1 }] : [] }, { curve, even, runs }), rock: { heaps: HEAPS, takes: [] } }];
}
