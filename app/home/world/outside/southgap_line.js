// app/home/world/outside/southgap_line.js: THE TWO ROADS OF THE SOUTH GAP, off the south loop where it runs between two mesas: each goes west into a side canyon and ends in a round. Pure.
//
//   roads(kit) -> [road, ...]     rows for network.js; kit: { layRoad, ROADS }, floor_line.js floorRoads
//   RANKS, MOUTHS                 their rows for roadside/ring/ranks.js and hub/roads_joins.js
import { floorRoads, ranksOf, mouthsOf } from './floor_line.js';

const PLANS = [
  { name: 'the south gap, first arm', w: 7, turn: 16,
    corners: [['the south loop', -720, -4690], [-600, -4712, 200], [-420, -4775, 300], [-160, -4820, 300], [60, -4790, 300], [300, -4780, 300], [470, -4858, 180], [520, -4880]],
    heights: [[0, 6.3, 60], [71, 5.38, 60], [143, 4.52, 60], [214, 4.34, 60], [285, 4.53, 60], [357, 5.13, 60], [428, 5.27, 60], [499, 5.64, 60], [571, 6.02, 60], [642, 5.92, 60], [714, 5.98, 60], [785, 6.85, 60], [856, 7.65, 60], [928, 7.5, 60], [999, 6.82, 60], [1070, 6.2, 60], [1142, 6.17, 60], [1213, 6.77, 60], ['end', 7.36]] },
  { name: 'the south gap, second arm', w: 7, turn: 16,
    corners: [['the south loop', -650, -5243], [-440, -5246, 200], [-280, -5310, 260], [-110, -5400, 400], [40, -5512, 300], [180, -5595, 260], [235, -5618]],
    heights: [[0, 5.79, 60], [72, 5.67, 60], [144, 4.73, 60], [216, 4.5, 60], [287, 4.34, 60], [359, 4.67, 60], [431, 4.9, 60], [503, 4.92, 60], [575, 4.97, 60], [647, 5.68, 60], [719, 6.87, 60], [791, 7.11, 60], [862, 6.61, 60], ['end', 6.19]] },
];
export const roads = (kit) => floorRoads(PLANS, kit);
export const RANKS = ranksOf(PLANS), MOUTHS = mouthsOf(PLANS);
