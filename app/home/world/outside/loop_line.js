// app/home/world/outside/loop_line.js: THE SOUTH LOOP'S LINE: the fast road from the ring round the mirror field, out by the south gap, across the open floor of the
// south, round at the far west and back in over the river. Its corners and heights are chosen by hand, as the west valley's are; network.js lays them (roadline.js)
// and names the road. Pure; the ring says where its ends lie.
//
//   LOOP        { corners, heights } for layRoad. Its two ends lie on the ring's tar
//   LOOP_ROAD   how wide it is, and the coarsest grid its ground may lie on
//   fast(road)  the same road with a fast road's lean in place of roadline's
//
// THE BENDS. Round the field: long bends of some 1,150 m with a short straight between, 180 m or more off the fence and the field on the inside, so the mirrors are in
// sight all the way and the tar leans toward them. Three real corners: 200 m out through the south gap, 250 m down to the race circuit, 200 m right round at the far
// west. The rest are 500 to 800 m. The bridge stands in the middle of a straight of 940 m, so it is seen from far off on both sides.
import { ringAt } from './ring_line.js';

const FIRST_Y = 0.99, LAST_Y = 5.25;   // the near edge of the ring's tar where the loop's two ends come to it (it leans at the second)
export const LOOP_ROAD = { w: 12, shoulder: 2.2, gravel: 1.6, dark: true, grid: 10 };   // m: the tar, both its paved shoulders in it (two lanes of 3.8); how wide one is; the stones beyond the tar; dark: no lamps; the coarsest grid its ground may lie on (tools/land/earthwork.cjs)
export const LOOP = {
  // it leaves the ring at the ring's own low, level place west of its river bridge, and comes back to it where the ring is level again
  corners: [ringAt(-90.51), [261, -2059, 1150], [348, -3049, 1150], [-134, -3919, 1150], [-826, -4285, 200], [-522, -5559, 250], [-1019, -5787, 500], [-2357, -5412, 800], [-2826, -5000, 800], [-5084, -4489, 200], [-3814, -4083, 500], [-3120, -2885, 800], [-2978, -2343, 1200], [-2520, -1448, 1150], [-1850, -1107, 1200], ringAt(-140.15)],
  // a low bank over the ground under its middle, each change of grade spread over 240 m; over the river's valley it keeps the level it comes with, so the bridge has no dip.
  // At each end it is level over its last metres, at the ring's own tar there (the ring's ground and 0.15): the ring takes the height of a road that meets it, so a road
  // that came in climbing, or higher than the ring lies, would lift and tilt the ring's tar
  heights: [[0, FIRST_Y], [45, FIRST_Y, 80], [341.5, 7.3, 240], [645.5, 6.6, 240], [949.5, 4.1, 240], [1253.5, 4.4, 240], [1557.5, 5, 240], [1861.5, 4, 240], [2165.5, 4.6, 240], [2469.5, 5.4, 240], [2773.5, 4.8, 240], [3077.5, 5.6, 240], [3381.5, 5.9, 240], [3685.5, 6.5, 240], [3988.5, 5.2, 240], [4292.5, 5.9, 240],
    [4596.5, 6.2, 240], [4900.5, 5.8, 240], [5204.5, 6, 240], [5508.5, 7.1, 240], [5812.5, 5.6, 240], [6116.5, 4.7, 240], [6420.5, 6.8, 240], [6724.5, 5.3, 240], [7028.5, 6.5, 240], [7332.5, 5.4, 240], [7636.5, 6.6, 240], [7940.5, 5.1, 240], [8244.5, 5.2, 240], [8548.5, 6.2, 240], [8852.5, 5.3, 240], [9156.5, 6, 240],
    [9460.5, 5.3, 240], [9764.5, 5.7, 240], [10068.5, 4.4, 240], [10372.5, 5.1, 240], [10676.5, 5.8, 240], [10980.5, 6.5, 240], [11284.5, 5.8, 240], [11587.5, 5.4, 240], [11891.5, 1.3, 240], [12195.5, 1.9, 240], [12499.5, 3.2, 240], [12803.5, 4, 240], [13107.5, 3.1, 240], [13411.5, 4.5, 240], [13715.5, 6.8, 240],
    [14030, LAST_Y, 80], ['end', LAST_Y]],
};

// A FAST ROAD'S LEAN. roadline.js leans a road for a valley road's speed: nothing over 600 m of radius. This one is driven flat out, so it leans in every bend: MOST
// at 1,070 m of radius and under, less above that in step with the bend. A bend eases in, so the lean comes in along the easing with it.
const MOST = 0.07, BY = 75, ROLL = 20, LEVEL = 60;   // the steepest lean; lean for each 1/m of bend; m each way the lean is the mean over; m from an end over which it comes level, to meet another road
export function fast(road) {
  const { s, bend } = road, n = s.length, all = s[n - 1], want = bend.map((b) => -Math.sign(b) * Math.min(MOST, BY * Math.abs(b)));
  const lean = s.map((d, i) => { let sum = 0, w = 0; for (let j = i; j >= 0 && d - s[j] <= ROLL; j--) { const g = 1 - (d - s[j]) / (ROLL + 1); sum += g * want[j]; w += g; } for (let j = i + 1; j < n && s[j] - d <= ROLL; j++) { const g = 1 - (s[j] - d) / (ROLL + 1); sum += g * want[j]; w += g; }
    return sum / w * Math.min(1, d / LEVEL, (all - d) / LEVEL); });
  return { ...road, lean };
}
