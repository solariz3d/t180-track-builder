// app/home/world/outside/higharm_line.js: THE WAY INTO THE NORTH CANYON, off the high canyon's road on the floor to the canyon's closed head, and on to the north rim's road, which
// passes high over that head. It climbs evenly up the canyon, turns round in the head, and comes back west on the slope under the other road's first leg, which comes down to it:
// where the two are at one height it goes on to it, square. Pure, no imports.
// The rock that has fallen from the other road's walls (north_line.js) is laid after this road is cut, and fills any cut in it deeper than 3 m: so the road goes round that rock's
// foot on its outer side, on the way up and on the way back, and nowhere through it.
//
//   roads({ curve, even, runs, highLine, uTurn, MEETS, ROADS }) -> [road]     as every line file of these heights gives them (outside/high_line.js); ROADS: the rows before it, for
//                     the high canyon's road, which it leaves, and the north rim's, which it comes on to
import { roadWide } from './widths.js';
const FROM = [-2276, 4582, 7.2], AT = [-2826, 4378, 126.7];   // about where it leaves the one and meets the other: the nearest point of that road is the end, and this is the end itself if there is no such row
const HEAD = [-3232.2, 4299.4, 90];   // the canyon's head: the height holds, and the place (-3237, 4297) lies 5 m off, on the outer edge of the bed; nearer to it the fallen rock would lie on the tar
const MID = [-3210.5, 4310], TURN = 24.2;   // the turn in the head, a half circle that goes through HEAD
const ARC = 22.5, LAST = 5;   // m: the radius of the turn on to the north rim, and the straight after it

// the point of a road nearest to a place, with its height, and the way straight out from it, to the side `to` lies on
function square(road, at, to) {
  let q = at, t = null; if (road) { const off = (p) => Math.hypot(p[0] - at[0], p[1] - at[1]); let i = 1; for (let k = 1; k < road.p.length - 1; k++) if (off(road.p[k]) < off(road.p[i])) i = k; const a = road.p[i - 1], b = road.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); q = [...road.p[i], road.y[i]]; t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
  const d = [to[0] - q[0], to[1] - q[1]], l = Math.hypot(...d); let n = t ? [-t[1], t[0]] : [d[0] / l, d[1] / l]; if (n[0] * d[0] + n[1] * d[1] < 0) n = [-n[0], -n[1]];
  return { q, at: (u, v = 0) => [q[0] + u * n[0] - v * n[1], q[1] + u * n[1] + v * n[0]] };   // u m out from it, v m along it
}

const HEAPS = [
  { edge: [[-2925, 4372, 110], [-2890, 4388, 112], [-2862, 4402, 114], [-2835, 4414, 115]], slope: 1.5 },   // under the last of the way back
  { edge: [[-2850, 4463, 51], [-2790, 4471, 46], [-2740, 4481, 41], [-2680, 4498, 35], [-2560, 4535, 25], [-2450, 4552, 17]], slope: 0.8 },   // under the way up
];

export function roads({ curve, even, runs, highLine, ROADS }) {
  const floor = ROADS.find((r) => r.name === 'the high canyon'), rim = ROADS.find((r) => r.name === 'the north rim'), a = square(floor, FROM, [-2450, 4540]), b = square(rim, AT, [AT[0] - 24, AT[1] + 32]);
  const round = (deg) => [MID[0] - TURN * Math.sin(deg * Math.PI / 180), MID[1] + TURN * Math.cos(deg * Math.PI / 180)];
  const via = [a.q, a.at(20), a.at(40), [-2360, 4562], [-2450, 4546], [-2500, 4540], [-2560, 4529], [-2620, 4512], [-2680, 4492], [-2740, 4475], [-2800, 4463], [-2850, 4457], [-2900, 4445], [-2945, 4433], [-2990, 4431], [-3028, 4430], [-3056, 4416], [-3080, 4392], [-3104, 4362], [-3134, 4342], [-3170, 4335],   // up the canyon, round the foot of the fallen rock
    round(0), round(25), round(50), round(75), HEAD, round(140), round(155), round(180),                        // round in the head
    [-3175, 4283], [-3150, 4284], [-3125, 4292], [-3100, 4305], [-3075, 4325], [-3050, 4348], [-3025, 4367], [-3000, 4374], [-2975, 4369], [-2950, 4361], [-2918, 4366], [-2888, 4384],   // back under the other road
    ...[[0.8, 1.6], [0.95, 1.31], [1, 1], [0.924, 0.617], [0.707, 0.293], [0.383, 0.076]].map(([u, v]) => b.at(u * ARC + LAST, v * ARC)), b.at(LAST), b.q];
  const joins = [...(floor ? [{ road: floor, end: 0 }] : []), ...(rim ? [{ road: rim, end: 1 }] : [])];
  return [{ name: 'into the north canyon', kind: 'paved', w: roadWide(8.6), wall: true, dark: true, rough: true, ...highLine({ via, joins }, { curve, even, runs }), rock: { heaps: HEAPS, takes: [] } }];
}
