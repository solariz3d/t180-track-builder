// app/home/world/outside/plantgap_line.js: THE TWO ROADS BEHIND THE POWER PLANT, into the side canyon south of the road to the west climb. The first passes the old race's hut and
// its posts on their east side, cuts a nose of rock, keeps to the canyon's east wall through the narrows and turns into the bowl at its end; the second leaves it half way, over the wide floor to the
// west. Both end in a round. Pure.
//
//   roads(kit) -> [road, ...]     rows for network.js; kit: { layRoad, ROADS }, floor_line.js floorRoads
//   RANKS, MOUTHS                 their rows for roadside/ring/ranks.js and hub/roads_joins.js
import { floorRoads, ranksOf, mouthsOf } from './floor_line.js';

const PLANS = [
  { name: 'behind the power plant', turn: 17,
    corners: [['to the west climb', 3106, 473], [3082, 436, 60], [3100, 325, 200], [3111, 60, 400], [3098, -120, 260], [3022, -325, 150], [3018, -452, 105], [3082, -540, 62], [3150, -568]],
    heights: [[0, 6.59, 60], [70, 5.09, 60], [141, 5.84, 60], [211, 8.46, 60], [282, 6.46, 60], [352, 6.73, 60], [422, 7.01, 60], [493, 6.72, 60], [563, 6.55, 60], [634, 6.08, 60], [704, 6.02, 60], [774, 5.99, 60], [845, 6.06, 60], [915, 6.56, 60], [985, 6.15, 60], [1056, 6.33, 60], ['end', 5.68]] },
  { name: 'behind the power plant, west arm', w: 7, turn: 16,
    corners: [['behind the power plant', 3108, 28], [3168, -40, 90], [3262, -92, 160], [3345, -168, 130], [3388, -196]],
    heights: [[0, 6.87, 60], [72, 6.67, 60], [144, 6.12, 60], [216, 4.93, 60], [289, 4.65, 60], ['end', 3.95]] },
];
export const roads = (kit) => floorRoads(PLANS, kit);
export const RANKS = ranksOf(PLANS), MOUTHS = mouthsOf(PLANS);
