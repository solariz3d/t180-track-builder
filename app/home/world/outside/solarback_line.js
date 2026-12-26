// app/home/world/outside/solarback_line.js: THE EAST VALLEY AND THE ROADS BEHIND THE SOLAR FARM. The valley's road leaves the mountain road before that one's turns,
// goes north up a side canyon, through the rock at its end by a notch with a crest in it, and round to the farm's gate. The road behind the farm leaves it where it turns north, keeps along the
// farm's south side and goes down the long canyon to its end; two arms go off it into the canyon's own arms, and from the second the shelf road climbs to the rim (shelf_line.js). Pure.
//
//   roads(kit) -> [road, ...]     rows for network.js; kit: { layRoad, ROADS }, floor_line.js floorRoads
//   RANKS, MOUTHS                 their rows for roadside/ring/ranks.js and hub/roads_joins.js
import { floorRoads, ranksOf, mouthsOf } from './floor_line.js';

const PLANS = [
  { name: 'the east valley',
    corners: [['the mountain road', -2085, -531], [-2142, -533, 90], [-2296, -478, 95], [-2352, -368, 160], [-2398, -262, 200], [-2452, -146, 62], [-2660, -146, 180], [-2880, -72, 260], [-3032, 92, 120], [-3010, 330, 300], [-3052, 540, 220], ['to the solar farm', -3030, 700]],
    heights: [[0, 20.82, 60], [255, 6, 70], [353, 6.17, 60], [423, 6.98, 60], [494, 6.87, 60], [565, 9, 60], [650, 13.2, 90], [735, 7.4, 60], [776, 6.23, 60], [846, 6.12, 60], [917, 6.53, 60], [987, 8.04, 60], [1058, 6.14, 60], [1128, 5.98, 60], [1199, 5.67, 60], [1270, 6.07, 60], [1340, 6.9, 60], [1411, 7.18, 60], [1481, 6.79, 60], [1552, 8.23, 60], [1622, 9.59, 60], [1693, 10.41, 60], [1763, 10.71, 60], ['end', 9.65]] },
  { name: 'behind the solar farm', turn: 16,
    corners: [['the east valley', -3018, 60], [-3078, -215, 130], [-3300, -262, 270], [-3600, -232, 300], [-3800, -172, 230], [-4010, -215, 130], [-4110, -480, 240], [-4120, -650, 220], [-4058, -855, 260], [-4035, -1060, 300], [-4080, -1250, 260], [-4116, -1412, 240], [-4098, -1600, 280], [-4128, -1800, 400], [-4140, -1888]],
    heights: [[0, 5.74, 60], [69, 4.81, 60], [139, 3.92, 60], [208, 4.26, 60], [278, 4.82, 60], [347, 5.28, 60], [417, 5.44, 60], [486, 4.75, 60], [556, 4.32, 60], [625, 3.64, 60], [695, 3.86, 60], [764, 4.86, 60], [834, 6.13, 60], [903, 6.1, 60], [973, 4.37, 60], [1042, 3.39, 60], [1111, 3.97, 60], [1181, 4.16, 60], [1250, 5.51, 60], [1320, 6.16, 60], [1389, 5.7, 60], [1459, 5.74, 60], [1528, 5.2, 60], [1598, 5.3, 60], [1667, 5.45, 60], [1737, 5.75, 60], [1806, 5.4, 60], [1876, 4.92, 60], [1945, 5, 60], [2015, 5.41, 60], [2084, 6.32, 60], [2153, 6.6, 60], [2223, 6.23, 60], [2292, 5.84, 60], [2362, 4.8, 60], [2431, 5.33, 60], [2501, 7.25, 60], [2570, 6.43, 60], [2640, 6.02, 60], [2709, 5.69, 60], [2779, 5.52, 60], [2848, 5.68, 60], ['end', 6.87]] },
  { name: 'behind the solar farm, west arm', w: 7, turn: 16,
    corners: [['behind the solar farm', -4074, -790], [-3905, -865, 150], [-3770, -1000, 170], [-3610, -1095, 170], [-3500, -1235, 140], [-3446, -1286]],
    heights: [[0, 5.39, 60], [68, 4.97, 60], [136, 5.07, 60], [204, 5.41, 60], [272, 5.18, 60], [339, 5.41, 60], [407, 6, 60], [475, 6.48, 60], [543, 6.61, 60], [611, 7.13, 60], [679, 7.35, 60], [747, 7.57, 60], ['end', 7.8]] },
  { name: 'behind the solar farm, east arm', w: 7, turn: 16,
    corners: [['behind the solar farm', -4066, -1186], [-4190, -1250, 120], [-4335, -1400, 260], [-4430, -1520, 400], [-4555, -1618, 260], [-4690, -1700, 260], [-4738, -1752]],
    heights: [[0, 6.31, 60], [68, 6.35, 60], [137, 5.71, 60], [205, 4.28, 60], [273, 4.86, 60], [341, 6.01, 60], [410, 5.97, 60], [478, 6.15, 60], [546, 5.77, 60], [615, 5.66, 60], [683, 5.79, 60], [751, 6.32, 60], [820, 6.49, 60], ['end', 5.52]] },
];
// the valley's tar stops short of the farm's earth road, cut straight with a line across: tar that ran out over loose earth had half a corner's paint on it
const SHORT = 2;   // points
export const roads = (kit) => floorRoads(PLANS, kit).map((r) => (r.name === 'the east valley' ? { ...r, ...Object.fromEntries(Object.entries(r).filter(([, v]) => Array.isArray(v) && v.length === r.p.length).map(([k, v]) => [k, v.slice(0, -SHORT)])), runsOn: true, bar: true } : r));
export const RANKS = ranksOf(PLANS, { 'the east valley': [[0, 1.4], [900, 1.8]], 'behind the solar farm': [[0, 1.7], [1500, 2.2]] }), MOUTHS = mouthsOf(PLANS);
