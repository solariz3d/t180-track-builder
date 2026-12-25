// app/home/world/outside/north_line.js: THE NORTH RIM, from the floor of the way into the north side canyon up to the high mesa, round the outer rim of the north-east
// heights and down to the top of the east climb. Pure.
// It climbs along the foot of the wall on its east side, round the nose and up the canyon on rock that has come down there, turns in the canyon's head on a fall, and comes
// back above itself on the terraces of the same wall. Round the west nose it goes on to a shelf where a tongue of the mesa has gone, turns under the tall block and comes
// out on the mesa's top. It goes down the mesa's east wall to the rim, which it keeps to, well in from the outer drop; then along the canyon wall under the
// rim, through the ridge by a pass that lies open to the north, and along the bench until it meets the east climb head on, level.
//
//   roads(kit) -> [road]     one road of outside/network.js, with `rock`, what tools/land/highrock.cjs does to the ground before the road is cut in it. kit: high_line.js's own,
//                            MEETS, and EASTRIM, the east climb's line, whose last point is this road's last
// Up to [-2100, 4100] the line and its heights are fixed: the way in and the north descent both come on to it there.
export function roads({ curve, even, runs, highLine, MEETS, EASTRIM }) {
  const [mx, mz, my] = MEETS.mesa, [sx, sz, sy] = MEETS.saddle, [tx, tz, ty] = MEETS.spurTop, end = EASTRIM.p.at(-1), top = EASTRIM.y.at(-1);
  const via = [
    // up the way in and the canyon (gentle where the north descent comes on to it, and again where the spur road does: a road that comes in square cannot lean with a steep one), on the fall at the wall's foot
    [-1845, 3680, 5], [-1853.3, 3698.2, 5.2], [-1870, 3735], [-1895, 3775], [-1945, 3828, 18.6], [-1995, 3905, 21.4], [-2028, 4000], [-2085, 4100], [-2131, 4203], [-2182, 4310], [-2228, 4400], [-2272, 4458], [-2335, 4478], [-2400, 4465], [-2455, 4448], [-2515, 4441], [-2577, 4418], [-2640, 4381], [-2700, 4372], [-2765, 4376], [-2832, 4378], [-2890, 4344], [-2943, 4295], [-3000, 4252], [-3070, 4224], [-3150, 4210], [-3215, 4211],
    // the turn in the canyon's head
    [-3258, 4200], [-3274, 4170], [-3254, 4141], [-3210, 4130],
    // back along the terraces, with two bends
    [-3150, 4130], [-3080, 4140], [-3020, 4166], [-2958, 4204], [-2894, 4250], [-2828, 4290], [-2778, 4309], [-2746, 4304], [-2733, 4283], [-2746, 4263], [-2780, 4256], [-2828, 4247], [-2858, 4239], [-2873, 4214], [-2857, 4190], [-2826, 4187], [-2800, 4205], [-2740, 4232], [-2670, 4262], [-2608, 4302], [-2560, 4345], [-2526, 4350], [-2505, 4328], [-2498, 4300], [-2468, 4290], [-2425, 4318], [-2350, 4350], [-2280, 4305], [-2230, 4235], [-2212, 4120],
    // the shelf, the S under the block, and out on to the mesa
    [-2188, 4000], [-2182, 3920], [-2212, 3882, 332], [-2262, 3915], [-2310, 4000], [-2350, 4085], [-2398, 4160], [-2450, 4178, 366], [-2475, 4120], [-2443, 4040], [-2480, 3985], [-2580, 3995], [-2720, 4027, 397], [-2810, 3992], [-2870, 3945], [-2955, 3928], [-2995, 3868], [mx, mz, my],
    // over the mesa and down its east wall
    [-3100, 3804, 402], [-3220, 3808], [-3370, 3834, 424], [-3440, 3868], [-3488, 3950, 424], [-3492, 4070, 418], [-3520, 4180], [-3600, 4217], [-3700, 4185], [-3788, 4115], [-3800, 4040], [-3765, 3970], [-3720, 3900], [-3714, 3852], [-3750, 3826], [-3800, 3870], [-3850, 3965],
    // the outer rim
    [-3910, 4030], [-3965, 4078], [-4020, 4096], [-4085, 4040, 320], [-4165, 3965], [-4258, 3952], [-4342, 3958], [-4376, 3910], [-4350, 3820], [-4304, 3710], [-4322, 3605], [-4430, 3512, 321], [-4390, 3400], [-4290, 3300],
    // under the rim, and the pass
    [-4220, 3213], [-4208, 3130], [-4195, 3020], [-4175, 2930], [-4162, 2840], [-4105, 2738], [sx, sz, sy], [-3910, 2637], [-3835, 2680], [-3765, 2672, ty + 1.7], [tx, tz, ty],
    // the bench
    [-3650, 2655, ty - 1.9], [-3595, 2636], [-3540, 2616], [-3480, 2608], [-3390, 2616, 200], [-3290, 2622], [-3228, 2630], [-3205.5, 2590, top + 0.2], [-3202.2, 2560], [end[0], end[1], top]];
  return [{ name: 'the north rim', kind: 'paved', w: 8.6, wall: true, dark: true, rough: true, ...highLine({ via }, { curve, even, runs }),
    rock: { over: [1.8, 30, 6],
      // gone: the bench between the first two bends, a spur at the second, the tongue, the block's north side, and the ridge north and west of the pass
      takes: [{ y: 226, poly: [[-2640, 4275], [-2700, 4225], [-2800, 4205], [-2870, 4195], [-2860, 4275], [-2700, 4290]] },
        { y: 292, poly: [[-2415, 4345], [-2525, 4345], [-2530, 4295], [-2420, 4290]] },
        { y: 342, poly: [[-2200, 4250], [-2195, 3990], [-2165, 3845], [-2290, 3840], [-2305, 3930], [-2345, 4040], [-2370, 4130], [-2330, 4200], [-2270, 4235]] },
        { y: 428, poly: [[-2370, 3990], [-2480, 3985], [-2600, 4000], [-2740, 4030], [-2760, 4070], [-2560, 4090], [-2540, 4170], [-2460, 4200], [-2380, 4170]] },
        { y: 238, wall: 1.5, poly: [[-3790, 2692], [-3840, 2694], [-3915, 2652], [-3985, 2672], [-4000, 2745], [-3860, 2755], [-3800, 2800], [-3775, 2780]] },
        { y: 217, wall: 1.8, poly: [[-3692, 2674], [-3640, 2664], [-3590, 2647], [-3552, 2636], [-3556, 2680], [-3620, 2692], [-3690, 2712]] }],
      // fallen: in the canyon's head, along the foot of the wall under the lower leg, and on the terrace between the bends
      heaps: [{ edge: [[-3345, 4300, 160], [-3322, 4200, 172], [-3290, 4115, 180], [-3190, 4142, 185], [-3080, 4152, 190], [-3030, 4182, 192], [-2960, 4225, 194]], slope: 0.65 },
        { edge: [[-2875, 4295, 140], [-2790, 4345, 132], [-2700, 4348, 124], [-2640, 4352, 118], [-2575, 4382, 110], [-2515, 4408, 102], [-2420, 4438, 95], [-2340, 4452, 89], [-2288, 4438, 85], [-2245, 4395, 76], [-2200, 4310, 65], [-2155, 4220, 55]], slope: 0.8, behind: 20 },
        { edge: [[-2700, 4258, 232], [-2610, 4300, 244], [-2555, 4338, 250], [-2522, 4344, 254]], slope: 1.3 }] } }];
}
