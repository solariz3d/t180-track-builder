// app/home/world/outside/eastlink_line.js: THE ROAD TO THE EAST CLIMB, from the ring's east side to the foot of the climb (outside/eastrim_line.js). Over the open
// floor, through the gap in the rock by the side canyon's narrows, along the flat north of the solar farm, and round in one hairpin on to the climb. Pure.
//
//   eastlinkLine({ layRoad, from, to }) -> what layRoad gives (outside/roadline.js)     from: the ring's middle where the road leaves it; to: the climb's line, { p, y }: the
//                     road ends on its first point, in its direction, at its height and at its grade, so no edge shows where the climb begins
// The flat ground outside the hairpin, x under -3475 and z 1600 to 1740, is left free: the way into the bowl of cliffs behind it, and its car park, belong there.

// where the straights would meet, and each bend's radius
const CORNERS = [[-1650, 671, 400], [-1848, 694, 100], [-2137, 930, 110], [-2217, 1068, 100], [-2216, 1186, 75], [-2434, 1334, 160], [-2546, 1374, 150], [-2782, 1572, 150], [-2935, 1594, 400], [-3270, 1594, 400], [-3466, 1576, 27], [-3466, 1667, 27]];
const IN = 55, RISE = 8;   // m before the climb's first point: where the hairpin's way out comes on to the climb's own direction; where the ground's grade gives way to the climb's
// a low bank over the ground, a crest in the gap, and level through the hairpin
const HEIGHTS = [[90, 5.6, 80], [270, 6.3, 80], [450, 5.7, 80], [630, 6.1, 80], [810, 7.2, 80], [960, 7.4, 80], [1100, 6.2, 80], [1215, 13.2, 110], [1340, 7.2, 90], [1500, 4.8, 80], [1680, 4.4, 80], [1860, 5.6, 80], [2060, 5, 80], [2230, 9.2, 80], [2330, 10.3, 60], [2450, 10.4, 60]];

export function eastlinkLine({ layRoad, from, to }) {
  const [a, b] = to.p, l = Math.hypot(b[0] - a[0], b[1] - a[1]), dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], grade = (to.y[1] - to.y[0]) / l;
  const corners = [from, ...CORNERS, [a[0] - IN * dir[0], a[1] - IN * dir[1], 90], [...a]], all = layRoad({ corners, heights: [[0, 0], ['end', 0]] }).s.at(-1);
  return layRoad({ corners, heights: [[0, 5.3], ...HEIGHTS, [all - 70, 7.4, 50], [all - RISE, to.y[0] - RISE * grade, 2 * RISE], ['end', to.y[0]]] });
}
