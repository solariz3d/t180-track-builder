// app/home/world/outside/spur_line.js: THE SPUR ROAD, from the floor of the side canyon up round the small mesa that stands in its head, and over the ridge behind it on to the
// way up to the corner. The mesa does the work: the road crosses the canyon's bowl, climbs its west face to the north, turns round a low knoll and comes back above itself, turns twice in
// the gap between the mesa and the ridge, and goes south along the ridge. No two of its legs lie side by side, for each is on another face. Pure.
//
//   roads(kit) -> [road]     one road of outside/network.js, with `rock`, what tools/land/highrock.cjs does to the ground before the road is cut in it. kit: high_line.js's own, and MEETS
//
// It begins nearly level: tools/hub-land.cjs raises no ground close by the end of the flat road it goes on from.
// The ground inside the two loops is taken down to little over the road: left standing it would be a blade of rock a hundred metres high and a few wide.
import { roadWide } from './widths.js';
const KNOLLS = [
  { y: 121, wall: 1.1, poly: [[-3374, 3085], [-3360, 3140], [-3362, 3200], [-3385, 3226], [-3409, 3200], [-3420, 3120], [-3425, 3062], [-3408, 3042]] },
  { y: 190, wall: 1.1, poly: [[-3558, 2992], [-3550, 3012], [-3562, 3031], [-3615, 3031], [-3660, 2990], [-3682, 2925], [-3676, 2900], [-3662, 2935], [-3632, 2968], [-3590, 2984]] },
];

export function roads({ curve, even, runs, highLine, MEETS, ROADS }) {
  const rim = ROADS.find((r) => r.name === 'up to the corner');
  const via = [MEETS.spurFoot, [-3359.6, 2846.1, 5.7], [-3368, 2822], [-3350, 2782], [-3310, 2762], [-3308, 2727], [-3362, 2712], [-3440, 2726], [-3510, 2734], [-3556, 2766], [-3553, 2812], [-3515, 2856], [-3474, 2912], [-3432, 2990], [-3382, 3055], [-3350, 3130], [-3344, 3228], [-3356, 3304], [-3392, 3332], [-3429, 3308], [-3443, 3205],
    [-3440, 3120], [-3455, 3045], [-3500, 2965], [-3552, 2900], [-3610, 2862], [-3662, 2880], [-3655, 2934], [-3580, 2960], [-3522, 2994], [-3528, 3050], [-3585, 3074], [-3655, 3050], [-3700, 2996], [-3714, 2920], [-3694, 2840], [-3672, 2770], [-3682, 2706], MEETS.spurTop];
  return [{ name: 'the spur road', kind: 'paved', w: roadWide(8.6), wall: true, dark: true, rough: true, ...highLine({ via, joins: rim ? [{ road: rim, end: 1 }] : [] }, { curve, even, runs }), rock: { takes: KNOLLS } }];
}
