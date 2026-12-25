// app/home/world/roadside/rough.js: WHERE A ROAD THROUGH ROCK IS GUARDED AND WHERE THE ROCK DOES IT. Pure. For a road with rough: true in the network (the west
// climb): place.js lays walls and rails from end to end, and this shares them out, so no line of one width runs beside the tar for long.
//
//   share(line, spots) -> spots, with walls and rails cut to where they are needed, and three things more:
//     banks   [{ side, from, to }]   the hill beside the road, end to end: broken.js brings its rock down to the ditch wherever no wall stands
//     lips    [{ side, from, to }]   where the outer rock was left standing at the drop      rows    where a row of blocks stands in the rail's place
//     stop    { side, from, to } or null   the lookout: where the road's own `turn` is over 1 its bed is a place to stop, on the side the land falls
//   sharing(line, spots)    the same in steps (lay.js whole), so the page can hand a frame back between any two; share runs it through at once
//   hollow(line, s, side)   how much the hill beside a place is a gully (up to 1) or a nose (down to -1), read off the road, which goes round both. A fourth, bend(q): who reads many places hands in its own reading of the line's bend
//   noise(seed), dice(seed)  a smooth line of chance along the road, 0 to 1; and one number for one place
// Uphill a wall stands in the gullies, where loose stones gather; round a nose the rock stands by itself. Downhill the outside of a sharp turn always has its rail.
// rough: 'view', a road that is there for what lies below it: no rock is left standing at the drop, rails and rows of blocks take turns, and where its rock is `open` one low rail goes all along.
import { RAIL } from './place.js';
import { whole } from './lay.js';

export const MOUTH = 12, TAIL = 22;   // m: from where a place to stop begins to where its wall does, and from where that ends to the place's own end (broken.js)
const WALLED = 0.3, SHORT = 16, LONG = 52, SHARP = 1 / 36, PART = [26, 62], MOST = 90, STOP = 1;   // the share of a hill with a wall; m: the shortest and the longest wall; a turn a car would leave outward; how long one kind of guard goes on, and a rail at the most; over this `turn` says a place to stop

export const dice = (seed) => (i, j = 0) => { let t = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(seed | 0, 982451653); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
export const noise = (seed) => { const h = dice(seed); return (x) => { const i = Math.floor(x), u = x - i; return h(i) + (h(i + 1) - h(i)) * u * u * (3 - 2 * u); }; };
export const seedOf = (road) => [...road.name].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7);
export function hollow(line, s, side, bend = line.bend) { let sum = 0, n = 0; for (let d = -18; d <= 18; d += 6) { const q = s + d; if (q < 0 || q > line.length) continue; sum += bend ? bend(q) : line.at(q).bend; n++; } return Math.max(-1, Math.min(1, -side * sum / n * 70)); }

export const share = (line, spots) => whole(sharing(line, spots));
export function* sharing(line, spots) {
  const { road, length: L } = line, seed = seedOf(road), d = dice(seed), drift = noise(seed + 5), walls = [], rails = [], lips = [], rows = [], stop = stopAt(line);
  // a metre's seven readings of the bend are its neighbours' too: each place along is asked of the line once
  const seen = new Map(), bend = (q) => { let b = seen.get(q); if (b === undefined) seen.set(q, b = line.bend ? line.bend(q) : line.at(q).bend); return b; };
  const bedded = road.rock && road.rock.beds;   // its cut is the land's own rock right down to the road (tools/land/stack.cjs): no wall is built before it, and broken.js lays no face over it
  if (!bedded) for (const run of spots.walls) { const n = Math.floor(run.to - run.from), score = []; for (let i = 0; i <= n; i++) { if (i % 32 === 31) yield 'where the rock holds a road\'s bank'; const s = run.from + i; score.push(hollow(line, s, run.side, bend) + 1.5 * drift(s / 34 + 90 * run.side) - 0.75); }
    yield 'where the rock holds a road\'s bank'; const least = [...score].sort((a, b) => b - a)[Math.floor(WALLED * n)]; let from = -1; for (let i = 0; i <= n + 1; i++) { const on = i <= n && score[i] > least; if (on && from < 0) from = i; if (from >= 0 && (!on || i - from >= LONG)) { if (i - from >= SHORT) walls.push({ side: run.side, from: run.from + from, to: run.from + i - 1 }); from = on ? -1 : -1; if (on) i += 14; } } }
  const bare = (side, s) => road.rough === 'view' && side > 0 && !!road.open && road.open[Math.round(s / L * (road.open.length - 1))] > 0.5;
  let k = 0; for (const run of spots.rails) { const cuts = stop && stop.side === run.side ? [[run.from, Math.min(run.to, stop.from)], [Math.max(run.from, stop.to - TAIL), run.to]] : [[run.from, run.to]];   // before the place to stop, and on from where its own wall ends
    for (const [a, b] of cuts) for (let s = a, last = '', railed = 0; s < b - 1;) { if (k % 4 === 3) yield 'where a rail guards the drop'; let long = PART[0] + (PART[1] - PART[0]) * d(k, 1); if (b - s - long < PART[0] * 0.7) long = b - s; const to = Math.min(b, s + long); let sharp = false; for (let q = s; q <= to; q += 3) if (line.at(Math.min(L, q)).bend * -run.side > SHARP) sharp = true;
      const one = d(k++, 2), pick = sharp && railed + to - s < MOST ? 'rail' : last === 'rail' ? (one < 0.7 ? 'lip' : 'row') : one < 0.8 ? 'rail' : last === 'lip' ? 'row' : 'lip', kind = bare(run.side, s) || bare(run.side, to) ? 'rail' : pick === 'lip' && road.rough === 'view' ? (last === 'rail' ? 'row' : 'rail') : pick; railed = kind === 'rail' ? railed + to - s : 0; if (road.rough === 'view' && kind === 'rail' && last === 'rail') rails[rails.length - 1].to = to; else (kind === 'rail' ? rails : kind === 'lip' ? lips : rows).push({ side: run.side, from: s, to }); last = kind; s = to; } }
  // the lookout's own wall begins some way in: where a rail ends there and the land beside the tar still falls, it goes on until the land does not, or the wall takes over
  const last = stop && rails.find((r) => r.side === stop.side && Math.abs(r.to - stop.from) < 1e-6), k1 = stop && stop.side < 0 ? 1 : 0;
  if (last) for (const q of line.stations) { if (q.s <= stop.from) continue; if (q.s > stop.from + MOUTH || q.bridge || !q.open[k1] || q.drop[k1][1] <= RAIL.fall) break; last.to = q.s; }
  // no lamp stands where cars turn in
  return { ...spots, walls, rails, lips, rows, banks: spots.walls, stop, lamps: spots.lamps.map((l) => (stop && l.side === stop.side && l.s > stop.from - 4 && l.s < stop.to + 4 ? { ...l, side: -l.side } : l)) };
}
function stopAt(line) {
  const { p, turn } = line.road; if (!turn) return null; let s = 0, from = -1, to = -1; const all = []; for (let i = 0; i < p.length; i++) { if (i) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); all.push(s); }
  for (let i = 0; i < p.length; i++) if (turn[i] > STOP) { if (from < 0) from = all[i]; to = all[i]; } if (from < 0 || to - from < 40) return null; const f = line.length / s; from *= f; to = Math.min(line.length, to * f);
  const low = (side) => { let y = 0; for (let q = from; q <= to; q += 10) y += line.ground(q, side * (line.half + 24)); return y; }; return { side: low(1) < low(-1) ? 1 : -1, from, to };
}
