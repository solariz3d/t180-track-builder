// app/home/world/outside/corner_line.js: UP TO THE CORNER, from the top of the east climb to the place on the mesa's top where the north rim comes in and the east rim goes on. Pure.
// East along the bench, past the spur road's end, to the pass; round there, where the ground is level, and back above itself along the mesa's north wall; in behind the two needles and south along
// the west wall on its middle bench; round the tip on to the south wall, over the solar panels, as far as that bench goes, and back over it; north along the brink, and round to the corner. It
// goes once round the mesa's end and lies nowhere on one wall with more than one other leg of its own.
//
//   roads(kit) -> [road]     one road of outside/network.js, with `rock`, what tools/land/highrock.cjs does to the ground before the road is cut in it. kit: high_line.js's own, MEETS, and
//                            EASTRIM, the east climb's line, whose last point is this road's first
import { roadWide } from './widths.js';
const VIA = [   // from the pass on
  [-3850, 2703.2], [-3879.5, 2708.8], [-3909.4, 2711.6], [-3929.4, 2710.2], [-3948.9, 2705.8], [-3967.1, 2697.7], [-3981.3, 2683.8], [-3984.6, 2674.3],
  [-3986.1, 2664.8], [-3983.7, 2655.1], [-3979.4, 2646.5], [-3972.3, 2639.3], [-3964.3, 2633.8], [-3955, 2630], [-3945.4, 2627.2], [-3925.6, 2624.9],
  [-3855.5, 2624.6], [-3785.5, 2620.8], [-3716, 2612.5], [-3656.6, 2603.4], [-3617.5, 2594.6], [-3589.1, 2584.9], [-3533.3, 2562.6], [-3477.8, 2539.5],
  [-3423, 2515.6], [-3405.8, 2506.9], [-3397.8, 2501.6], [-3391.2, 2495.4], [-3385.1, 2488.2], [-3376.1, 2471.7], [-3370.8, 2453.5], [-3368.8, 2434.5],
  [-3369.8, 2415.3], [-3376.4, 2375.8], [-3376.6, 2354.9], [-3367.6, 2305.4], [-3366.7, 2285.5], [-3368.8, 2265.6], [-3375.3, 2236.3], [-3399.1, 2170.4],
  [-3409.4, 2142.2], [-3418.9, 2124.6], [-3442, 2091.9], [-3463.3, 2070.8], [-3478.8, 2058.5], [-3494.4, 2046.5], [-3518.7, 2030.4], [-3536.2, 2023.1],
  [-3554.9, 2019.7], [-3573.8, 2020.2], [-3591.6, 2025.5], [-3616.4, 2041.3], [-3633.4, 2052.1], [-3642.6, 2057.4], [-3662.5, 2064], [-3682.8, 2067.5],
  [-3703.2, 2069.3], [-3743.4, 2068.9], [-3774.5, 2068.9], [-3781.3, 2069.8], [-3787.6, 2072.4], [-3792.9, 2076.6], [-3797.1, 2082], [-3799.7, 2088.3],
  [-3800.6, 2095.1], [-3799.7, 2101.9], [-3797.1, 2108.2], [-3792.9, 2113.5], [-3787.6, 2117.7], [-3781.3, 2120.3], [-3774.5, 2121.2], [-3743.5, 2121.2],
  [-3724, 2116.9], [-3657.2, 2095.8], [-3589.5, 2077.7], [-3569.7, 2074.7], [-3559.8, 2074.1], [-3539.9, 2075.7], [-3520.7, 2081.2], [-3503.1, 2090.7],
  [-3487.8, 2103.4], [-3475.1, 2118.8], [-3469.8, 2127.3], [-3461.9, 2145.7], [-3457.2, 2165.1], [-3454.8, 2184.9], [-3453, 2235], [-3454.5, 2285],
  [-3458.8, 2334.8], [-3463.2, 2374.6], [-3463.8, 2384.6], [-3458, 2410], [-3460.1, 2420.7], [-3466.2, 2429.8], [-3475.3, 2435.9], [-3486, 2438],
  [-3496.7, 2435.9], [-3505.8, 2429.8, 430.2], [-3511.9, 2420.7],
];
const WIDER = [[-3370, 2270, 1], [-3600, 2025, 2]];   // a car's width more on the middle bench over the east climb, and a place to stop over the panels (one on a road: eastedge_line.js)

export function roads({ curve, even, runs, highLine, part, MEETS, CORNER_WAY, EASTRIM, ROADS }) {
  const [tx, tz, ty] = MEETS.spurTop, foot = EASTRIM.p.at(-1), top = EASTRIM.y.at(-1), rim = ROADS.find((r) => r.name === 'the north rim');
  const via = [[foot[0], foot[1], top], [-3202.2, 2560], [-3205.5, 2590, top + 0.2], [-3228, 2630], [-3290, 2622], [-3390, 2616, 200], [-3480, 2608], [-3540, 2616], [-3595, 2636], [-3650, 2655, ty - 1.4], [tx, tz, ty], [-3765, 2673, ty + 4], ...VIA, MEETS.corner];
  return [{ name: 'up to the corner', kind: 'paved', w: roadWide(8.6), wall: true, dark: true, rough: true, ...part(highLine({ via, wide: WIDER.flatMap((q) => { const k = 12 + VIA.reduce((b, v, i) => (Math.hypot(v[0] - q[0], v[1] - q[1]) < Math.hypot(VIA[b][0] - q[0], VIA[b][1] - q[1]) ? i : b), 0); return q[2] > 1 ? [[k - 2, 0], [k - 1, q[2]], [k + 1, q[2]], [k + 2, 0]] : [[k - 1, 0], [k, q[2]], [k + 1, 0]]; }), easy: 1, joins: rim ? [{ road: rim, end: 1, bed: 30 }] : [] }, { curve, even, runs }), via[0], MEETS.corner, runs, CORNER_WAY, 40),
    rock: { over: [2.7, 30, 9], face: [3.2, 2.4, 1.5, 1.9],   // as the east rim's
      // gone: the ridge round the pass, and what stood on the bench
      takes: [{ y: 238, wall: 1.5, poly: [[-3790, 2692], [-3840, 2694], [-3915, 2652], [-3985, 2672], [-4000, 2745], [-3860, 2755], [-3800, 2800], [-3775, 2780]] },
        { y: 217, wall: 1.8, poly: [[-3692, 2674], [-3640, 2664], [-3590, 2647], [-3552, 2636], [-3556, 2680], [-3620, 2692], [-3690, 2712]] }] } }];
}
