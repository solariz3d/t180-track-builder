// app/home/world/outside/eastlink_line.js: THE ROAD TO THE EAST CLIMB, from the ring's east side to the foot of the climb (outside/eastrim_line.js). Over the open
// floor, through the gap in the rock by the side canyon's narrows, along the flat north of the solar farm, and round in one hairpin on to the climb. Pure.
//
//   eastlinkLine({ layRoad, from, to }) -> what layRoad gives (outside/roadline.js)     from: the ring's middle where the road leaves it; to: the climb's line, { p, y }: the
//                     road ends on its first point, in its direction, at its height and at its grade, and names it (into), so no edge shows where the climb begins
// The flat ground outside the hairpin, x under -3475 and z 1600 to 1740, is left free: the way into the bowl of cliffs behind it, and its car park, belong there.

// where the straights would meet, and each bend's radius. The first lies square out from the ring: at a slant the rows across this road would cut through the edge of the ring's leaning tar
const CORNERS = [[-1432.266, 632.256, 40], [-1650, 671, 400], [-1848, 694, 100], [-2137, 930, 110], [-2217, 1068, 100], [-2216, 1186, 75], [-2434, 1334, 160], [-2546, 1374, 150], [-2782, 1572, 150], [-2935, 1594, 400], [-3270, 1594, 400], [-3466, 1576, 27], [-3466, 1667, 27]];
const IN = 55, RISE = 8;   // m before the climb's first point: where the hairpin's way out comes on to the climb's own direction; where the ground's grade gives way to the climb's
// a low bank over the ground, a crest in the gap, and level through the hairpin
const HEIGHTS = [[90, 5.6, 80], [274, 6.3, 80], [454, 5.7, 80], [634, 6.1, 80], [814, 7.2, 80], [964, 7.4, 80], [1104, 6.2, 80], [1219, 13.2, 110], [1344, 7.2, 90], [1504, 4.8, 80], [1684, 4.4, 80], [1864, 5.6, 80], [2064, 5, 80], [2234, 9.2, 80], [2334, 10.3, 60], [2454, 10.4, 60]];

export function eastlinkLine({ layRoad, from, to }) {
  const [a, b] = to.p, l = Math.hypot(b[0] - a[0], b[1] - a[1]), dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], grade = (to.y[1] - to.y[0]) / l;
  const corners = [from, ...CORNERS, [a[0] - IN * dir[0], a[1] - IN * dir[1], 90], [...a]], all = layRoad({ corners, heights: [[0, 0], ['end', 0]] }).s.at(-1);
  return { into: 'the east climb', ...layRoad({ corners, heights: [[0, 5.3], ...HEIGHTS, [all - 70, 7.4, 50], [all - RISE, to.y[0] - RISE * grade, 2 * RISE], ['end', to.y[0]]] }) };
}
