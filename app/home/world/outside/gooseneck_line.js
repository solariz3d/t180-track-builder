// app/home/world/outside/gooseneck_line.js: THE GOOSENECK, its roads as lines: up out of the airfield's dry lake, through a real gate, down the way south, then on the floor of a canyon
// that folds back on itself like a river's, and out to the south loop; off it a loop to turn round in before the gate, a short arm to a plane, and a loop round an old boat. Pure;
// network.js asks for all of it, areas/gooseneck/ builds what stands along it, tools/land/south.cjs ROADED cuts the canyon.
//
//   gooseneckRoads({ meet })    the roads, for network.js ROADS. meet: the point of the south loop its far end runs into; left out, MEET
//   STOPS                       what stands along it: { gate, boat, plane }, each { at: [x, z], heading (a bearing) }: the gate across the road, facing who comes up it; the boat's and the plane's own nose
//   GOOSE_FLATS                 that ground, for network.js FLATS
//   GOOSE_RANKS, GOOSE_MOUTHS   the rows for roadside/ring/ranks.js and hub/roads_joins.js
//   GOOSE_PLACES                the stops' rows in areas/plan.js BESIDE; ISLAND the middle of the loop before the gate
import { layRoad } from './roadline.js';
import { roadWide } from './widths.js';

const NAME = 'the gooseneck', MEET = [-564.9, -5400.3];
const LINE = {
  // out of the dry lake through its lip and the gate, and from wall to wall down the way south; past the west rim's road the long canyon; then the two tight ones with the wall between
  // them, each one round turn the road swings out before; a fast one round the last fold; and out in long bends, the floor opening all the way
  corners: [[3058, -3318], [2922, -3614, 110], [2818, -3780, 140], [2822, -3925, 135], [2752, -4060, 118], [2806, -4205, 205], [2846, -4330, 190], [2925, -4425, 62], [2962, -4588, 140], [2905, -4712, 124], [2905, -4840, 66],
    [2796, -4930, 58], [2768, -5052, 92], [2665, -5130, 104], [2628, -5262, 144], [2548, -5345, 62], [2540, -5480, 145], [2430, -5590, 80], [2425, -5700, 58], [2270, -5815, 200], [2180, -5925, 194], [1985, -6022, 230],
    [1765, -6040, 215], [1553, -5966, 60], [1790, -5742, 330], [2208, -5567, 55], [1945, -5455, 230], [1398, -5470, 128], [1408, -5740, 260], [1352, -6035, 92], [1030, -6148, 170], [700, -6052, 125], [600, -5915, 100],
    [445, -5835, 200], [300, -5730, 150], [80, -5700, 260], [-180, -5589, 260], [-400, -5552, 130]],
  // level until it is off the airfield's own ground, then a cut up through the lake's lip, 9 in 100, level at the gate; then up on the rubble at each wall and down over the floor between; but down into the two tight ones, so that the whole turn is seen before it comes
  heights: [[0, -12], [41, -12, 22], [252, 6.9, 40], [350, 6.7, 50], [448, 4.4, 60], [524, 5.4, 60], [596, 3.9, 60], [664, 6.7, 60], [740, 4.2, 60], [808, 5.8, 60], [888, 4.7, 60], [964, 6.8, 60], [1028, 5, 50], [1092, 7.6, 55], [1152, 4.6, 50], [1212, 5.4, 50], [1300, 4.8, 60],
    [1384, 7.9, 60], [1440, 6.9, 50], [1504, 9.6, 55], [1568, 8.6, 50], [1628, 10.3, 50], [1700, 9, 55], [1768, 11.4, 50], [1828, 9.2, 50], [1888, 10.8, 50], [1956, 9.2, 50], [2024, 11, 55], [2088, 8.9, 55], [2160, 10.6, 50], [2220, 7.4, 50], [2280, 7.4, 45], [2344, 5.9, 50], [2404, 8.1, 55],
    [2484, 6.1, 60], [2560, 8.4, 45], [2612, 6.9, 45], [2664, 8.5, 50], [2760, 7.4, 70], [2856, 10.2, 60], [2924, 7.8, 55], [2996, 8.8, 60], [3110, 7.2, 90], [3300, 6.7, 90], [3450, 6.1, 90], [3560, 5.7, 60], [3640, 6.1, 60], [3720, 6.3, 80], [3860, 5.8, 90], [4030, 6.7, 90], [4160, 6.4, 80],
    [4240, 5.8, 60], [4310, 5.8, 60], [4468, 8.1, 90], [4612, 7.6, 90], [4792, 6.2, 90], [4980, 10.6, 90], [5100, 8, 80], [5228, 9.2, 70], [5308, 7.8, 60], [5384, 9.4, 60], [5456, 6, 60], [5520, 7.4, 60], [5604, 4.8, 70], [5688, 6.6, 70], [5764, 5.8, 60], [5840, 9, 70], [5956, 7.2, 80],
    [6064, 9.2, 60], [6124, 7, 50], [6188, 8.4, 60], [6276, 6.7, 70], [6360, 9.4, 70], [6440, 6.4, 70], [6532, 8.2, 70], [6620, 6.1, 70], [6712, 8.5, 70], [6820, 5.9, 80], [6932, 7.9, 90], [7071, 5.1, 90], [7215, 5.9, 90], [7327, 5.4, 70], [7435, 7.4, 80], ['end', 6.45]],
};
const flatRoad = (corners, step = 4) => layRoad({ corners, heights: [[0, 0], ['end', 0]], step }).p, round = ([x, z], r) => { const n = Math.ceil(2 * Math.PI * r / 2.5); return Array.from({ length: n + 1 }, (_, i) => { const t = (i % n) / n * 2 * Math.PI; return [x + r * Math.cos(t), z + r * Math.sin(t)]; }); };

export const STOPS = { gate: { at: [2950.6, -3551.8], heading: -114.7 }, boat: { at: [1682, -5929], heading: -70 }, plane: { at: [2546, -4424], heading: 116, r: 25, y: 5.6 } };
export const GOOSE_FLATS = [{ name: 'under the plane', x: STOPS.plane.at[0], z: STOPS.plane.at[1], heading: STOPS.plane.heading, w: 58, d: 58, y: STOPS.plane.y, blend: 16 }];
const place = (name, stop, y, r, swap) => ({ name, x: stop.at[0], z: stop.at[1], y, heading: stop.heading, footprint: { r }, swap });
export const GOOSE_PLACES = [place('goose_gate', STOPS.gate, 6.8, 135, 420), place('goose_boat', STOPS.boat, 4.35, 16, 420), place('goose_plane', STOPS.plane, STOPS.plane.y, 24, 480)];   // three stops far apart, so each is a place of its own, near and far by itself
export const ISLAND = [2904, -3616];   // the middle of the loop before the gate, where its board stands

export function gooseneckRoads({ meet = MEET } = {}) {
  const main = { name: NAME, kind: 'paved', w: roadWide(6.5), shoulder: 0.5, gravel: 1, dark: true, grid: 5, ...layRoad({ corners: [...LINE.corners, meet], heights: LINE.heights }) }, on = (x, z) => main.p.reduce((b, q) => (Math.hypot(q[0] - x, q[1] - z) < Math.hypot(b[0] - x, b[1] - z) ? q : b));
  const side = (name, kind, w, p, more = {}) => ({ name: `gooseneck, ${name}`, kind, w, crosses: true, dark: true, calm: true, p, ...more }), { plane } = STOPS, last = [2592, -4338], l = Math.hypot(last[0] - plane.at[0], last[1] - plane.at[1]), rim = plane.at.map((v, k) => v + (last[k] - v) / l * plane.r);
  return [main,
    side('round before the gate', 'paved', 5.5, flatRoad([on(2930, -3597), [2897, -3582, 13], [2874, -3632, 13], on(2905, -3641)])),
    side('round the plane', 'dirt', 5, round(plane.at, plane.r), { closed: true }),
    side('to the plane', 'dirt', 5, flatRoad([on(2764, -4078), [2722, -4098, 24], [2655, -4225, 70], [...last, 60], rim])),
    side('by the boat', 'dirt', 5, flatRoad([on(1614, -5966), [1648, -5964, 14], [1648, -5908, 14], on(1619, -5909)])),
  ];
}
export const GOOSE_RANKS = { [NAME]: 1.3, 'gooseneck, round before the gate': 1.3, 'gooseneck, round the plane': 2.6, 'gooseneck, to the plane': [[0, 1.8], [90, 2.4]], 'gooseneck, by the boat': 2.2 };
export const GOOSE_MOUTHS = [[NAME, 12], ['gooseneck, round before the gate', 8], ['gooseneck, to the plane', 7], ['gooseneck, by the boat', 6]].map(([road, r]) => ({ road, r }));
