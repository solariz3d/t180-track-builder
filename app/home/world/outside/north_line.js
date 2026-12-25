// app/home/world/outside/north_line.js: THE NORTH RIM, from the floor of the way into the north side canyon up to the high mesa, round the outer rim of the north-east
// heights, and along under the brink to the corner on top, where the east rim goes on. Pure.
// It climbs along the foot of the wall on its east side, round the nose and up the canyon on rock that has come down there, turns in the canyon's head on a fall, and comes
// back above itself on the terraces of the same wall. Round the west nose it goes on to a shelf where a tongue of the mesa has gone, turns under the tall block and comes
// out on the mesa's top. It goes down the mesa's east wall to the rim, which it keeps to, well in from the outer drop; then along the wall of the next mesas on a ledge under
// their brink, always up, until it comes over it and runs into the east rim.
//
//   roads(kit) -> [road]     one road of outside/network.js, with `rock`, what tools/land/highrock.cjs does to the ground before the road is cut in it. kit: high_line.js's own,
//                            and MEETS
// Up to [-2100, 4100] the line and its heights are fixed: the way in and the north descent both come on to it there.
import { START } from './eastedge_line.js';

export function roads({ curve, even, runs, highLine, part, MEETS }) {
  const [mx, mz, my] = MEETS.mesa;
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
    [-3910, 4030], [-3965, 4078], [-4020, 4096], [-4085, 4040, 320], [-4165, 3965], [-4258, 3952], [-4342, 3958], [-4376, 3910], [-4350, 3820], [-4304, 3710, 320.8], [-4322, 3605, 320.9], [-4365, 3568, 321], [-4411, 3536, 321],
    // under the brink of the next mesas, higher all the way, and over it to the corner
    [-4415.5, 3516.5, 320.3], [-4417.2, 3496.6, 319.1], [-4413.7, 3466.9, 317.5], [-4405.3, 3438.2, 316.5], [-4384.1, 3393, 317.4], [-4353.3, 3341.5, 321.6], [-4323.6, 3301.4, 325.6], [-4278.2, 3248.1, 331.2],
    [-4261.4, 3223.3, 333.6], [-4253.3, 3205.1, 335.2], [-4248.4, 3185.8, 336.8], [-4247.1, 3155.9, 339.2], [-4256.7, 3086.6, 344.8], [-4259.2, 3046.8, 348], [-4254.3, 2987, 352.8], [-4248.9, 2917.3, 358.4],
    [-4245.5, 2857.5, 363.2], [-4239.5, 2828.1, 365.6], [-4228.8, 2800.2, 368], [-4213.6, 2774.4, 370.4], [-4182.5, 2735.3, 374.4], [-4134.1, 2684.8, 380], [-4082.6, 2637.5, 385.6], [-4042.3, 2608.1, 389.6],
    [-4007, 2589.4, 392.8], [-3978.7, 2579.4, 395.2], [-3939.5, 2572.1, 398.4], [-3869.7, 2567.6, 404], [-3830.2, 2561.9, 407.2], [-3792.1, 2549.8, 410.4], [-3738.4, 2523.2, 415.2], [-3693.4, 2501.5, 419.2],
    [-3646, 2485.9, 423.2], [-3588.3, 2469.5, 426.8], [-3561.1, 2457.1, 427.8], [-3544.8, 2445.5, 428.3], [-3531.3, 2430.9, 429],
    MEETS.corner];
  const line = part(highLine({ via: [...via, ...START] }, { curve, even, runs }), via[0], MEETS.corner, runs);   // the east rim goes on in the same curve
  return [{ name: 'the north rim', kind: 'paved', w: 8.6, wall: true, dark: true, rough: true, ...line,
    rock: { over: [1.8, 30, 6],
      // gone: the bench between the first two bends, a spur at the second, the tongue, and the block's north side
      takes: [{ y: 226, poly: [[-2640, 4275], [-2700, 4225], [-2800, 4205], [-2870, 4195], [-2860, 4275], [-2700, 4290]] },
        { y: 292, poly: [[-2415, 4345], [-2525, 4345], [-2530, 4295], [-2420, 4290]] },
        { y: 342, poly: [[-2200, 4250], [-2195, 3990], [-2165, 3845], [-2290, 3840], [-2305, 3930], [-2345, 4040], [-2370, 4130], [-2330, 4200], [-2270, 4235]] },
        { y: 428, poly: [[-2370, 3990], [-2480, 3985], [-2600, 4000], [-2740, 4030], [-2760, 4070], [-2560, 4090], [-2540, 4170], [-2460, 4200], [-2380, 4170]] }],
      // fallen: in the canyon's head, along the foot of the wall under the lower leg, and on the terrace between the bends
      heaps: [{ edge: [[-3345, 4300, 160], [-3322, 4200, 172], [-3290, 4115, 180], [-3190, 4142, 185], [-3080, 4152, 190], [-3030, 4182, 192], [-2960, 4225, 194]], slope: 0.65 },
        { edge: [[-2875, 4295, 140], [-2790, 4345, 132], [-2700, 4348, 124], [-2640, 4352, 118], [-2575, 4382, 110], [-2515, 4408, 102], [-2420, 4438, 95], [-2340, 4452, 89], [-2288, 4438, 85], [-2245, 4395, 76], [-2200, 4310, 65], [-2155, 4220, 55]], slope: 0.8, behind: 20 },
        { edge: [[-2700, 4258, 232], [-2610, 4300, 244], [-2555, 4338, 250], [-2522, 4344, 254]], slope: 1.3 }] } }];
}
