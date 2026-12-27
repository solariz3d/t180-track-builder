// app/home/world/outside/town_line.js: THE TOWN AT THE TOP OF THE RING, its streets as lines: a thick road from the ring, through the town and on to the river road; off it three
// streets and four that cross them, a crescent, two roads that curl away west to a place each, and a lane out to the ring in the east. Pure; network.js asks for all of it.
//
//   SITE              where the grid lies: { x, z, heading, w, d, y, slope, blend }, one tilted plane, so the lots are level enough to build on and the land needs no finer tiles
//   at(s, d)          a place in the town -> [x, z] in the world. s metres east of the main street's middle (west is less than 0), d metres north of front street
//   floor(x, z)       how high the ground of the town lies over SITE's middle, own frame: the tilted plane, but level across the main street and its pavements, as that street's bed is cut
//   LONG, CROSS       d of the three long streets, s of the four that cross them; MAIN: the main street's two ends (d), half its tar, how deep its slanted parking is, and how far from an end its kerbs begin to swing out to that width, and over how much, m
//   townRoads({ rimAt, bank })    the roads, for network.js ROADS. rimAt(bearing): the ring there; bank: the points of the road up the river
//   ENDS              what the two roads west run to: { tower, round }: [x, z] and the radius of the way round it
//   TOWN_RANKS        their rows for roadside/ring/ranks.js; first in it runs on where two meet
//   TOWN_MOUTHS       their rows for hub/roads_joins.js MOUTHS: every corner rounded
// None of them leans: a street does not. calm: no reflector posts or turn boards (roadside/place.js), dark: no lamps
import { layRoad } from './roadline.js';
import { roadWide } from './widths.js';

const BEARING = 66, a = BEARING * Math.PI / 180, N = [Math.cos(a), Math.sin(a)], E = [-N[1], N[0]], O = [92, 1062];   // the way the main street runs north; the way the long streets run east; where front street leaves it
export const at = (s, d) => [O[0] + s * E[0] + d * N[0], O[1] + s * E[1] + d * N[1]];
export const LONG = { front: 0, middle: 100, back: 200 }, CROSS = [100, 200, 300, 400], MAIN = { from: -40, to: 226, half: 9.2, park: 5.7, swing: [4, 7] };
const MID = [204, 93];   // the grid's middle
export const SITE = { name: 'top town', ...(([x, z]) => ({ x, z }))(at(...MID)), heading: BEARING, w: 532, d: 278, y: 2.82, slope: [-0.0127, -0.0016], blend: 30 };
export const own = (s, d) => [MID[0] - s, d - MID[1]];   // the same place in the site's own frame (areas/plan.js): +z north, +x west
const LEVEL = [13.4, 19.5];   // m out from the main street's middle: so far its bed is level across, and from there on the plane again
export const floor = (x, z) => { const s = MID[0] - x, t = Math.min(1, Math.max(0, (Math.abs(s) - LEVEL[0]) / (LEVEL[1] - LEVEL[0]))); return SITE.slope[0] * (x + s * (1 - t * t * (3 - 2 * t))) + SITE.slope[1] * z; };
export const PLACE = { name: 'town_streets', x: SITE.x, z: SITE.z, y: SITE.y, heading: SITE.heading, footprint: { r: 480 }, swap: 640 };   // its row for areas/index.js, whose loader stands it there
export const ENDS = { tower: { at: [458, 1345], r: 15.5 }, round: { at: at(-165, -36), r: 15.5 } };

const polar = (deg, r) => [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180)], line = (corners, step = 4) => layRoad({ corners, heights: [[0, 0], ['end', 0]], step }).p;
const toward = ([x, z], [u, w], r) => { const l = Math.hypot(u - x, w - z); return [x + (u - x) / l * r, z + (w - z) / l * r]; }, ring = ({ at: [x, z], r }) => { const n = Math.ceil(2 * Math.PI * r / 2.5); return Array.from({ length: n + 1 }, (_, i) => { const t = (i % n) / n * 2 * Math.PI; return [x + r * Math.cos(t), z + r * Math.sin(t)]; }); };
const JOIN = 0.02;    // m: and where one runs on into another in the same line it stops this far short of it: any nearer and it would count as lying under it, and give way
const LONGER = 14;    // m: the main street's points. A road's last piece ends square and every other one round, half its width past its own end: on a street this wide with points 4 m apart that lay over the next road's first metres
const WALKED = { swept: [34, 0] };   // m from its first end, and from its last: a pavement runs beside it there, so no sand lies on it and no post stands by it
const ASIDE = 0.8;   // m: a street stops this far short of the middle of the one it runs into, so two that come in opposite each other end on that one and not on each other

export function townRoads({ rimAt, bank }) {
  const street = (name, p, more = {}) => ({ name: `town, ${name}`, kind: 'paved', w: 5.5, crosses: true, dark: true, calm: true, p, ...more }), cross = (k, name, from, to) => street(name, line([at(CROSS[k], from), at(CROSS[k], to)]));
  // the thick road's south end comes in square to the river road
  const i = bank.reduce((b, q, k) => (Math.hypot(q[0] - 305, q[1] - 860) < Math.hypot(bank[b][0] - 305, bank[b][1] - 860) ? k : b), 0), P = bank[i], A = bank[i - 1], B = bank[i + 1], l = Math.hypot(B[0] - A[0], B[1] - A[1]), side = [-(B[1] - A[1]) / l, (B[0] - A[0]) / l], east = side[0] < 0 ? side : side.map((v) => -v), in70 = [P[0] + 70 * east[0], P[1] + 70 * east[1]];
  const N0 = LONG.front, N1 = LONG.middle, N2 = LONG.back, m = ASIDE, tower = ENDS.tower, round = ENDS.round, bend = [400, 1352], last = at(-108, -50);
  return [
    { ...street('main street', line([at(0, MAIN.from), at(0, MAIN.to)], LONGER)), w: 2 * MAIN.half, dark: false, kerbs: true, opens: MAIN.swing },
    street('in from the ring', line([rimAt(87.6), [...polar(87.6, 1452), 75], [...at(0, 296), 58], at(0, MAIN.to + JOIN)]), { w: 7, calm: false, swept: [0, 9] }),
    street('out to the river', line([at(0, MAIN.from - JOIN), [...at(0, -125), 55], [...in70, 60], P]), { w: 7, calm: false, swept: [9, 0] }),
    street('front street', line([at(m, N0), at(412, N0)]), WALKED),
    cross(3, 'fourth cross', N0 + m, N2 - m),
    street('middle street', line([at(m, N1), at(CROSS[3] - m, N1)]), { w: 6, ...WALKED }),
    // past the last crossing it comes round as the crescent, back to where middle street ends
    street('back street', line([at(m, N2), [...at(462, N2), 34], [...at(506, 150), 24], [...at(462, N1), 34], at(CROSS[3] + m, N1)]), WALKED),
    cross(0, 'first cross', N0 + m, N1 - m), cross(1, 'second cross', N0 + m, N1 - m), cross(1, 'second cross, north', N1 + m, N2 - m), cross(2, 'third cross', N0 + m, N1 - m), cross(2, 'third cross, north', N1 + m, N2 - m),
    street('lane to the ring', line([at(412 + JOIN, N0), [-352, 1260, 45], [-455, 1236, 26], [-452, 1326, 34], [...polar(111, 1455), 36], rimAt(111)]), { calm: false }),
    street('round the old car', ring(round), { w: 11, closed: true }),
    street('south curl', line([at(-m, N0), [...at(-70, N0), 30], [...last, 22], toward(round.at, last, round.r)]), { calm: false, ...WALKED }),
    street('west curl', line([at(-m, N1), [232, 1109, 45], [318, 1180, 50], [326, 1290, 50], [...bend, 36], toward(tower.at, bend, tower.r)]), { calm: false, ...WALKED }),
    { name: 'town, round the tower', kind: 'dirt', w: 5, crosses: true, closed: true, p: ring(tower) },
  ];
}

// THE ROAD NORTH: from the ring past the town's corner up the open gap, where the hub's old track ran; the track takes over at its far end, in the same line. track: that whole
// line; what comes back is the road, and the track in its two parts, up to the ring and on from the road's end
const NORTH = { name: 'the road north', from: 104.58, corners: [[-479, 1893, 420], [-540, 2080, 420]], onTrack: [2275, 2320] };
export function roadNorth({ rimAt, ring, track, thin, crossings }) {   // thin: how wide the track is
  const cut = crossings(track, ring)[0], on = NORTH.onTrack.map((z) => track.findIndex((q) => q[1] > z)), end = track[on[1]];
  const road = { name: NORTH.name, kind: 'paved', w: roadWide(8), shoulder: 0.7, gravel: 1.2, dark: true, grid: 5, thins: [0, thin], ...layRoad({ corners: [rimAt(NORTH.from), ...NORTH.corners, [...track[on[0]], 420], end], heights: NORTH_HEIGHTS }) };
  return { road, near: [...track.slice(0, cut.i - 1), cut.at], far: track.slice(on[1]) };
}
// begun at the height of the ring's near edge, which its bend lifts, and over that one's bank; then a low bank over the sand
const NORTH_HEIGHTS = [[0, 5.75], [12, 6, 14], [36, 5.75, 24], [80, 5.3, 60], [170, 4.8, 80], [310, 4.5, 80], [420, 5.2, 80], [560, 6, 80], ['end', 6.35]];
export const NORTH_RANK = { [NORTH.name]: [[0, 1], [250, 1.3], [660, 1.8]] };

const GRID = ['fourth cross', 'middle street', 'back street', 'first cross', 'second cross', 'second cross, north', 'third cross', 'third cross, north'];
export const TOWN_RANKS = { ...NORTH_RANK, ...Object.fromEntries([['main street', 1.35], ['in from the ring', [[0, 1], [120, 1.35]]], ['out to the river', [[0, 1.35], [250, 1.1]]], ['front street', 1.35], ...GRID.map((n) => [n, 1.45]), ['lane to the ring', [[0, 1.35], [130, 2], [330, 1.4]]], ['round the old car', 1.5], ['south curl', 1.5], ['west curl', [[0, 1.4], [260, 1.8], [420, 2.6]]]].map(([n, r]) => [`town, ${n}`, r])) };
export const TOWN_MOUTHS = [['in from the ring', 14], ['out to the river', 12], ['lane to the ring', 10], ['front street', 8], ...GRID.map((n) => [n, 7]), ['south curl', 8], ['west curl', 8]].map(([n, r]) => ({ road: `town, ${n}`, r })).concat({ road: NORTH.name, r: 12 });
