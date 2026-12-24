// app/home/world/outside/eastrim_line.js: THE EAST CLIMB, up the outer west face of the mesa that stands north of the solar farm. That face is sheer, 190 m from
// the valley's floor to the bench that runs along it, so a FALL OF ROCK lies against it, from the mesa's south tip north to where the bench is widest, and runs out
// over the floor at 36 degrees; the road is the line a car can keep on that slope, with the panels below it all the way. It leaves the flat ground at the farm's
// north edge and ends on the bench, heading for the level ridge behind it. Pure. tools/land/eastrim.cjs heaps the rock, tools/hub-land.cjs bakes it.
//
//   EASTFALL          { top, slope, edge, box }: the fall's upper edge [[x, z], ...] from south to north, lying against the face, the height it stands at there,
//                     how much it falls for each metre away from that edge, and the box [x0, x1, z0, z1] outside which there is none of it
//   eastfallAt(x, z)  how high the fallen rock stands at a place, before its roughness: level behind the edge, falling in front of it, with noses and gullies
//                     that run down it. Far below any ground where it has run out, so the higher of the two is the land
//   EASTCLIMB         the road's ends: start, the point on the flat it leaves from, and foot, its height there; ledge, the height it ends at, on the bench;
//                     turn, a hairpin's radius, m
//   eastLine({ curve, even, runs }) -> { p, y, bend, lean, fan, top, hold, turn }   as stackLine gives them (outside/stack_line.js); turn is over 1 where the bed
//                     is a place to stop
import { stackLine } from './stack_line.js';
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const EASTFALL = { top: 191, slope: Math.tan(36 * Math.PI / 180), edge: [[-3350, 1950], [-3262, 2215], [-3232, 2345], [-3190, 2470]], box: [-3480, -2880, 1590, 2640] };
export const EASTCLIMB = { turn: 24, start: [-3330, 1688], foot: 6.7, ledge: 196 };

// the nearest point of the edge: how far, how many metres along the edge it lies (running on past both ends, so the noses go on round them), and 1 behind the edge
// (the west climb's has high walls behind its whole line, this one has a canyon's floor north of it and the farm's flat south of it)
function nearest(x, z) {
  const E = EASTFALL.edge, n = E.length - 1; let best = 1e9, along = 0, behind = 1, run = 0;
  for (let i = 0; i < n; i++) { const a = E[i], b = E[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), raw = ((x - a[0]) * dx + (z - a[1]) * dz) / (l * l), t = Math.min(1, Math.max(0, raw)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
    // past either end there is no behind: the fall goes on round the end as a cone, or the level top would stand as a slab on whatever low ground lies there
    if (d < best) { const past = (i === 0 && raw < 0) || (i === n - 1 && raw > 1); best = d; along = run + (past ? raw : t) * l; behind = !past && dx * (z - a[1]) - dz * (x - a[0]) > 0 ? 1 : -1; } run += l; }
  return [best, along, behind];
}
export function eastfallAt(x, z) {
  const B = EASTFALL.box; if (x < B[0] || x > B[1] || z < B[2] || z > B[3]) return -1e9; const [d, s, behind] = nearest(x, z), nose = Math.sin(s / 62 - 1.25) + 0.6 * Math.sin(s / 27 - 0.83);
  // two noses and the gullies between them, deeper further down; at the edge itself they are still there, so the edge is no ruled line
  return behind > 0 ? EASTFALL.top + 4.5 * nose : EASTFALL.top - EASTFALL.slope * d + Math.max(4.5, Math.min(9, 0.06 * d)) * nose;
}

// THE LEGS are walked, not drawn (as the west climb's are, outside/westrim_line.js): each keeps to the line on the fall that stands at the road's own height, so it
// goes out round every nose and in at every gully, and no two of them lie side by side. At a hairpin the road cannot stay on the slope, so for EASE metres before
// one it rides out on to built rock, RIDE m over the fall at the turn's outer end, and after it comes out of a cut as deep.
const GRADE = 8.25, BENDS = 6, STEP = 20, EASE = 120, RIDE = (EASTCLIMB.turn - 2.8) * EASTFALL.slope;   // per cent on a leg and in a turn; m between the points walked
const grad = (x, z) => [(eastfallAt(x + 1, z) - eastfallAt(x - 1, z)) / 2, (eastfallAt(x, z + 1) - eastfallAt(x, z - 1)) / 2];
// way: 1 south or -1 north along the face; long: metres; before, after: how far the road stands under the fall where a hairpin has let it go, over it where the next takes it up (0: no hairpin there)
function walk(from, y0, way, long, before, after) {
  const via = [], hold = []; let [x, z] = from, y = y0, s = 0;
  for (;;) { const lift = after * ss(long - EASE, long - 30, s) - before * (1 - ss(30, EASE, s));
    // on to the line at that height, straight up or down the fall; never by a leap, and not at all on the level ground behind the edge
    for (let k = 0; k < 6; k++) { const g = grad(x, z), m = g[0] * g[0] + g[1] * g[1]; if (m < 0.04) break; const e = Math.min(6, Math.max(-6, y - lift - eastfallAt(x, z))); x += g[0] * e / m; z += g[1] * e / m; }
    via.push([x, z]); hold.push(Math.min(1, Math.abs(lift) / 5)); if (s >= long - 1e-6) break;
    const g = grad(x, z), l = Math.hypot(g[0], g[1]) || 1, d = Math.min(STEP, long - s); x += way * -g[1] / l * d; z += way * g[0] / l * d; y += GRADE / 100 * d; s += d; }
  return { via, hold, y, end: [x, z] };
}
// where the next leg begins: a hairpin's width straight up the fall from where this one ends; and the height the turn has gained
const above = (leg) => { const g = grad(...leg.end), m = Math.hypot(g[0], g[1]); return [leg.end[0] + 2 * EASTCLIMB.turn * g[0] / m, leg.end[1] + 2 * EASTCLIMB.turn * g[1] / m]; }, gain = BENDS / 100 * Math.PI * EASTCLIMB.turn;
const next = (leg, way, long, after) => { const from = above(leg), y = leg.y + gain; return walk(from, y, way, long, eastfallAt(...from) - y, after); };
// three legs and two turns: from the flat south of the mesa's tip round the fall's foot and north along it; back south across its middle, round its south end
// with the panels in front; and north again under its edge to the bench. Then the bench itself, as the rock left it: room for four cars side by side where the
// drop is, and the road's end faces the ridge, so the way on can be laid from it
const first = walk(EASTCLIMB.start, EASTCLIMB.foot, -1, 870, 0, RIDE), second = next(first, 1, 650, RIDE), third = next(second, -1, 560, 0);
const BENCH = [[-3190, 2494], [-3197, 2518], [-3200, 2540]];
const LEGS = [
  { grade: GRADE, hold: first.hold, via: first.via },
  { grade: GRADE, hold: second.hold, via: second.via },
  { grade: [...third.via.map(() => GRADE), 6, 3, 0], hold: [...third.hold, 1, 1, 1], wide: [...third.via.map(() => 0), 2, 4, 2], via: [...third.via, ...BENCH] },
];

export const eastLine = (kit) => stackLine({ legs: LEGS, place: (x, z) => [x, z], turn: EASTCLIMB.turn, foot: EASTCLIMB.foot, top: EASTCLIMB.ledge, bends: BENDS, free: true }, kit);
