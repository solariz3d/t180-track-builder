// app/home/world/outside/westrim_line.js: THE WEST CLIMB, the mountain first and then the road where the mountain lets it. The canyon in the far west ends
// between sheer walls, 190 m from its floor to the bench that runs round them: no road can be laid on that. So a FALL OF ROCK lies against the walls at the
// canyon's end, from the bench promontory in the north round the corner to the west wall, and runs out over the floor at 36 degrees; the road is the line a
// car can keep on that slope. Pure. tools/land/westrim.cjs heaps the rock, tools/hub-land.cjs bakes it.
//
//   ROCKFALL          { top, slope, runout, edge }: the fall's upper edge [[x, z], ...] from north to south, lying against the walls, the height it stands at
//                     there, and how much it falls for each metre away from that edge: slope between the walls, runout where it has spread in the open
//   rockfallAt(x, z)  how high the fallen rock stands at a place, before its roughness: level behind the edge, falling in front of it, with noses and gullies
//                     that run down it. Far below any ground where it has run out, so the higher of the two is the land
//   WEST              the road's ends: start, the point on the canyon's floor it leaves from, and foot, its height there; ledge, the height it ends at, on
//                     the bench of the west wall; turn, a hairpin's radius, m
//   westLine({ curve, even, runs }) -> { p, y, bend, lean, fan, top, hold, turn }   as stackLine gives them (outside/stack_line.js); turn is
//                     over 1 where the bed is a place to stop
import { stackLine } from './stack_line.js';
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const ROCKFALL = { top: 189, slope: Math.tan(36 * Math.PI / 180), runout: Math.tan(30 * Math.PI / 180), edge: [[4500, 95], [4570, -40], [4618, -163], [4690, -305]] };
export const WEST = { turn: 24, start: [4272, 315], foot: 7, ledge: 196.6 };

// the nearest point of the edge: how far, how many metres along the edge it lies (running on past both ends, so the noses go on round them), and 1 behind the edge
function nearest(x, z) {
  const E = ROCKFALL.edge, n = E.length - 1; let best = 1e9, along = 0, behind = 1, run = 0;
  for (let i = 0; i < n; i++) { const a = E[i], b = E[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), raw = ((x - a[0]) * dx + (z - a[1]) * dz) / (l * l), t = Math.min(1, Math.max(0, raw)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
    if (d < best) { best = d; along = run + ((i === 0 && raw < 0) || (i === n - 1 && raw > 1) ? raw : t) * l; behind = dx * (z - a[1]) - dz * (x - a[0]) > 0 ? 1 : -1; } run += l; }
  return [best, along, behind];
}
export function rockfallAt(x, z) {
  if (x < 4100 || x > 4800 || z < -600 || z > 450) return -1e9; const [d, s, behind] = nearest(x, z), nose = Math.sin(s / 62 - 1.25) + 0.6 * Math.sin(s / 27 - 0.83);
  // two noses and the gullies between them, deeper further down (a gully faces the canyon's east wall, where there is least room); at the edge itself they are
  // still there, so the edge is no ruled line
  return behind > 0 ? ROCKFALL.top + 4.5 * nose : ROCKFALL.top - steep(d, s) * d + Math.max(4.5, Math.min(9, 0.06 * d)) * nose;
}
// between the two walls the fall is held to 36 degrees; only round its north end, north of east, where the canyon is open, has it run out further and lies at 30.
// -s / d: how far round that end a place lies, 0 square to the edge and 1 straight on past it
const steep = (d, s) => ROCKFALL.slope + (ROCKFALL.runout - ROCKFALL.slope) * (s < 0 ? ss(0.48, 0.66, -s / (d || 1)) : 0);

// THE LEGS are walked, not drawn: each keeps to the line on the fall that stands at the road's own height, so it goes out round every nose and in at every
// gully and no two of them lie side by side: they part from the turn they share as the slope parts them. At a hairpin the road cannot stay on the slope (over the
// 48 m across a turn the rock rises 32 m, the road under 4), so for EASE metres before one it rides out on to built rock, RIDE m over the fall at the turn's
// outer end, and after it comes out of a cut as deep.
const GRADE = 8.6, BENDS = 6, STEP = 20, EASE = 120, RIDE = [(WEST.turn - 2.8) * ROCKFALL.slope, (WEST.turn - 2.8) * ROCKFALL.runout];   // per cent on a leg and in a turn; m between the points walked; RIDE at the turn in the south, and at the one in the north, where the fall is less steep
const grad = (x, z) => [(rockfallAt(x + 1, z) - rockfallAt(x - 1, z)) / 2, (rockfallAt(x, z + 1) - rockfallAt(x, z - 1)) / 2];
// way: 1 or -1, which way round the fall; long: metres; before, after: how far the road stands under the fall where a hairpin has let it go, over it where the next takes it up (0: no hairpin there)
function walk(from, y0, way, long, before, after) {
  const via = [], hold = []; let [x, z] = from, y = y0, s = 0;
  for (;;) { const lift = after * ss(long - EASE, long - 30, s) - before * (1 - ss(30, EASE, s));
    // on to the line at that height, straight up or down the fall; never by a leap, and not at all on the level ground behind the edge
    for (let k = 0; k < 6; k++) { const g = grad(x, z), m = g[0] * g[0] + g[1] * g[1]; if (m < 0.04) break; const e = Math.min(6, Math.max(-6, y - lift - rockfallAt(x, z))); x += g[0] * e / m; z += g[1] * e / m; }
    via.push([x, z]); hold.push(Math.min(1, Math.abs(lift) / 5)); if (s >= long - 1e-6) break;
    const g = grad(x, z), l = Math.hypot(g[0], g[1]) || 1, d = Math.min(STEP, long - s); x += way * -g[1] / l * d; z += way * g[0] / l * d; y += GRADE / 100 * d; s += d; }
  return { via, hold, y, end: [x, z] };
}
// where the next leg begins: a hairpin's width straight up the fall from where this one ends (a leg's last and first 30 m keep to the fall's own line, so both
// meet the half circle square); and the height the turn has gained. next: that leg walked, starting as far under the fall as that place lies
const above = (leg) => { const g = grad(...leg.end), m = Math.hypot(g[0], g[1]); return [leg.end[0] + 2 * WEST.turn * g[0] / m, leg.end[1] + 2 * WEST.turn * g[1] / m]; }, gain = BENDS / 100 * Math.PI * WEST.turn;
const next = (leg, way, long, after) => { const from = above(leg), y = leg.y + gain; return walk(from, y, way, long, rockfallAt(...from) - y, after); };
// three legs and two turns: round the fall's foot from the north to the west wall, back across its middle to the promontory, and along under its edge to the
// bench. Then the bench itself, as the rock left it: room for four cars side by side where the view is, and a round of ground to turn on at the end
const first = walk(WEST.start, WEST.foot, -1, 870, 0, RIDE[0]), second = next(first, 1, 580, RIDE[1]), third = next(second, -1, 515, 0);
const BENCH = [[4708, -350], [4720, -400], [4714, -452], [4695, -488]];
const LEGS = [
  { grade: GRADE, hold: first.hold, via: first.via },
  { grade: GRADE, hold: second.hold, via: second.via },
  { grade: [...third.via.map(() => GRADE), 7, 5, 2, 0], hold: [...third.hold, 1, 1, 1, 1], wide: [...third.via.map(() => 0), 1, 2, 2, 4], via: [...third.via, ...BENCH] },
];

export const westLine = (kit) => stackLine({ legs: LEGS, place: (x, z) => [x, z], turn: WEST.turn, foot: WEST.foot, top: WEST.ledge, bends: BENDS, free: true }, kit);
