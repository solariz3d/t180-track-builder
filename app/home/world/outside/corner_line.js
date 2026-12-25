// app/home/world/outside/corner_line.js: UP TO THE CORNER, from the top of the east climb to the place on the mesa's top where the north rim comes in and the east rim goes on. Pure.
// East along the bench, past the spur road's end, to the pass; round there, where the ground is level, and back above itself along the mesa's north wall; in behind the two needles and south along
// the west wall on its middle bench; round the tip on to the south wall, over the solar panels, as far as that bench goes, and back over it; north along the brink, and round to the corner. It
// goes once round the mesa's end and lies nowhere on one wall with more than one other leg of its own.
//
//   roads(kit) -> [road]     one road of outside/network.js, with `rock`, what tools/land/highrock.cjs does to the ground before the road is cut in it. kit: high_line.js's own, MEETS, and
//                            EASTRIM, the east climb's line, whose last point is this road's first
const VIA = [   // from the pass on
  [-3850, 2703.2], [-3869.6, 2707.2], [-3909.4, 2710.1], [-3929.4, 2708.8], [-3948.9, 2704.4], [-3967, 2696.2], [-3980.8, 2682], [-3983.5, 2672.3],
  [-3984.3, 2662.7], [-3981.3, 2653.2], [-3976.4, 2644.8], [-3969.3, 2637.9], [-3961.1, 2632.5], [-3951.8, 2628.8], [-3942.1, 2626.3], [-3922.3, 2624.6],
  [-3862.3, 2624.9], [-3792.3, 2621.5], [-3722.8, 2613.4], [-3653.6, 2602.8], [-3614.7, 2593.8], [-3586.4, 2583.9], [-3540.1, 2565.1], [-3483.9, 2544.1],
  [-3418.5, 2519.1], [-3409.4, 2515], [-3392.7, 2504.1], [-3379.5, 2489.1], [-3370.6, 2471.3], [-3365.5, 2452], [-3363.7, 2432.1], [-3365.1, 2412.2],
  [-3371.6, 2372.8], [-3371.5, 2352.8], [-3366.8, 2313.1], [-3366.1, 2293.1], [-3369.2, 2263.3], [-3373.4, 2243.7], [-3379.3, 2224.7], [-3399.8, 2168.3],
  [-3410.4, 2140.2], [-3420.1, 2122.7], [-3443.2, 2090.1], [-3462.9, 2067.5], [-3477.4, 2053.7], [-3493.1, 2041.3], [-3518.3, 2025.2], [-3536.9, 2017.8],
  [-3556.6, 2014.5], [-3576.6, 2015.5], [-3595.5, 2021.9], [-3620.7, 2038.2], [-3637.7, 2048.7], [-3646.4, 2053.6], [-3665.5, 2059.5], [-3685.2, 2062.8],
  [-3715.2, 2064.5], [-3745.2, 2063.8], [-3776, 2063.8], [-3783.4, 2064.8], [-3790.4, 2067.6], [-3796.3, 2072.2], [-3800.8, 2078.1], [-3803.7, 2085],
  [-3804.7, 2092.4], [-3803.7, 2099.9], [-3800.8, 2106.8], [-3796.3, 2112.7], [-3790.4, 2117.3], [-3783.4, 2120.1], [-3776, 2121.1], [-3742.7, 2121.1],
  [-3723.2, 2116.7], [-3656.5, 2095.6], [-3588.9, 2077.6], [-3569.1, 2074.6], [-3559.2, 2074.1], [-3539.3, 2075.8], [-3520.2, 2081.4], [-3502.7, 2091],
  [-3487.4, 2103.8], [-3474.8, 2119.2], [-3465.3, 2136.7], [-3459.1, 2155.7], [-3455.7, 2175.4], [-3453.1, 2225.3], [-3454, 2275.3], [-3457.7, 2325.1],
  [-3463.2, 2374.8], [-3463.8, 2384.8], [-3458, 2410], [-3460.1, 2420.7], [-3466.2, 2429.8], [-3475.3, 2435.9], [-3486, 2438], [-3496.7, 2435.9],
  [-3505.8, 2429.8, 430.2], [-3511.9, 2420.7],
];
const STOP = [[-3370, 2270], [-3600, 2025]];   // room to stop: on the middle bench over the east climb, and over the panels

export function roads({ curve, even, runs, highLine, MEETS, EASTRIM, ROADS }) {
  const [tx, tz, ty] = MEETS.spurTop, foot = EASTRIM.p.at(-1), top = EASTRIM.y.at(-1), rim = ROADS.find((r) => r.name === 'the north rim');
  const via = [[foot[0], foot[1], top], [-3202.2, 2560], [-3205.5, 2590, top + 0.2], [-3228, 2630], [-3290, 2622], [-3390, 2616, 200], [-3480, 2608], [-3540, 2616], [-3595, 2636], [-3650, 2655, ty - 1.9], [tx, tz, ty], [-3765, 2673, ty + 4.3], ...VIA, MEETS.corner];
  return [{ name: 'up to the corner', kind: 'paved', w: 8.6, wall: true, dark: true, rough: true, ...highLine({ via, wide: STOP.map((at) => VIA.reduce((b, v, i) => (Math.hypot(v[0] - at[0], v[1] - at[1]) < Math.hypot(VIA[b][0] - at[0], VIA[b][1] - at[1]) ? i : b), 0) + 12).flatMap((k) => [[k - 1, 0], [k, 3], [k + 1, 0]]), easy: 1, joins: rim ? [{ road: rim, end: 1, bed: 30 }] : [] }, { curve, even, runs }),
    rock: { over: [2.7, 30, 9], face: [3.2, 2.4, 1.5, 1.9],   // as the east rim's
      // gone: the ridge round the pass, and what stood on the bench
      takes: [{ y: 238, wall: 1.5, poly: [[-3790, 2692], [-3840, 2694], [-3915, 2652], [-3985, 2672], [-4000, 2745], [-3860, 2755], [-3800, 2800], [-3775, 2780]] },
        { y: 217, wall: 1.8, poly: [[-3692, 2674], [-3640, 2664], [-3590, 2647], [-3552, 2636], [-3556, 2680], [-3620, 2692], [-3690, 2712]] }] } }];
}
