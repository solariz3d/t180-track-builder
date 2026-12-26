// app/home/world/roadside/place.js: WHERE EACH PIECE BESIDE A ROAD GOES, read off the road's line (lay.js) and the land beside it, so a new land needs no hand
// work. Pure. Gaps, junctions, bridges and the metres added at the ends are settled here, once: whoever builds a piece takes its runs and places as they are.
//
//   places(line) -> { rails, walls, below, nets, lamps, boards, markers, signs }
//     runs, [{ side, from, to }] in metres along (past the length where a closed line's run crosses its seam):
//       rails   the land falls away, or a bridge comes      walls   the land rises: cut rock to hold back. Low ones only where the network asks for a wall; never by a dirt track
//       nets    rock over the tallest wall                  below   the bed itself has to be held up; where no wall is asked for, only over a real drop, not a bank of sand
//     single things, [{ s, side }]:
//       lamps   each on a drawn row     boards   the outside of a hairpin     markers   both edges, but none before a wall, where the gutter runs     signs   with text: the road that meets this one
//   OUT                     how far out from the tar's edge each piece stands
//   wallTop(line, s, side)  m over the tar's edge the wall must reach, not cut off at WALL.most
//   dressOf(line, spots, roads)    four numbers a drawn row, for drawRoads' dress: which middle line (0 none, 1 broken, 2 double), metres to the nearest lamp, bend, lamp's side. roads: all there
//                           are, for the line looks across a joint into the road that goes on (onward.js); left out, the road is alone
//   pool(ds, dv, h)         a lamp's light on the road, 1 under it: ds metres along to it, dv across to its head, h its height. The shader works out the same sum
export const OUT = { rail: 0.5, post: 0.62, marker: 0.62, sign: 1.3, board: 1.3, lamp: 1.45, wall: 1.7, net: 1.7, below: 2.2 };
export const RAIL = { fall: 2, more: 20, gap: 24, bridge: 20 };          // m: a fall that needs one (within 12 m); how far it runs on; gaps closed; how far before a bridge
export const WALL = { rise: 0.4, bank: 1.5, near: 4, over: 0.3, behind: 3, most: 4, gap: 12 };   // m: a rise that needs one on a road with wall: true (within 8 m), and on any other paved one (bank, within near); how far over the land its top stands, looking this far behind it; its tallest
export const LAMP = { every: 36, height: 7.6, arm: 2.5, clear: 6 };      // m: clear of a junction, and no further than this on to a bridge
import { whole } from './lay.js';
import { hasKerb } from './kerb.js';
import { sharing } from './rough.js';
import { DOUBLE, middleAt } from './onward.js';
const HAIRPIN = 61, BOARD = 12, SIGN = 10, FALL = 1.5, SAND = 3;   // SAND, m: a bank that falls no more than this in 8 m stands by itself

const K = (side) => (side < 0 ? 1 : 0);   // a pair's place for a side

// runs of stations where need() holds, never through one that is blocked: gaps shorter than `gap` closed, `more` metres added at each end
function* runsOf(line, side, need, blocked, { gap = 0, more = 0 }) {
  const st = line.closed ? line.stations.slice(0, -1) : line.stations, n = st.length, L = line.length, stop = st.map((q) => blocked(q)), on = []; for (let i = 0; i < n; i++) { if (i % 64 === 63) yield 'where a road needs a rail or a wall'; on.push(!stop[i] && need(st[i])); }
  const next = (i, d) => { const j = i + d; return line.closed ? (j + n) % n : j < 0 || j >= n ? -1 : j; }, far = (i, j) => { const d = Math.abs(st[i].s - st[j].s); return line.closed ? Math.min(d, L - d) : d; };
  const close = () => { for (let i = 0; i < n; i++) { if (!on[i]) continue; const between = []; let j = next(i, 1), run = 0, last = i; while (j >= 0 && j !== i && !on[j] && !stop[j] && run < gap) { between.push(j); run += far(last, j); last = j; j = next(j, 1); } if (j >= 0 && j !== i && on[j] && run + far(last, j) < gap) for (const k of between) on[k] = true; } };
  close(); if (more) { const add = []; for (let i = 0; i < n; i++) if (on[i]) for (const d of [-1, 1]) { let j = next(i, d), run = 0, last = i; while (j >= 0 && !on[j] && !stop[j] && run < more) { run += far(last, j); add.push(j); last = j; j = next(j, d); } } for (const j of add) on[j] = true; close(); }
  if (line.closed && on.every(Boolean)) return [{ side, from: 0, to: L }];
  const out = [], first = line.closed ? on.indexOf(false) : 0; if (first < 0) return out;
  for (let c = 0, open = null; c <= n; c++) { const i = line.closed ? (first + c) % n : c, s = c < n ? st[i].s + (line.closed && first + c >= n ? L : 0) : 0; if (c < n && on[i]) { if (!open) open = { side, from: s, to: s }; open.to = s; } else if (open) { if (open.to > open.from) out.push(open); open = null; } }
  return out.map((r) => (r.from >= L ? { ...r, from: r.from - L, to: r.to - L } : r));
}

export function wallTop(line, s, side) { const edge = line.point(s, side, 0)[1]; let top = -Infinity; for (let o = 0; o <= WALL.behind + 1e-9; o += 0.25) top = Math.max(top, line.point(s, side, OUT.wall + o, 0, 'land')[1]); return top + WALL.over - edge; }

export const places = (line) => whole(placing(line));
export function* placing(line) {   // (where a pavement runs beside a road, network.js swept, no post of its own stands by it)
  const { road, stations, length: L, closed, bridges, meets } = line, paved = road.kind === 'paved', once = closed ? stations.slice(0, -1) : stations, rails = [], walls = [], nets = [], below = [];
  const apart = (a, b) => { const d = Math.abs(a - b); return closed ? Math.min(d % L, L - (d % L)) : d; }, within = (s, r, m) => [0, closed ? L : 0, closed ? -L : 0].some((k) => s + k > r.from - m && s + k < r.to + m);
  const nearest = (s) => { const d = closed ? ((s % L) + L) % L : s; return once.reduce((b, q) => (apart(q.s, d) < apart(b.s, d) ? q : b)); };
  const comes = (q) => bridges.some((b) => !q.bridge && within(q.s, b, RAIL.bridge));
  for (const side of [1, -1]) { const k = K(side), shut = (q) => !!q.bridge || !q.open[k], tops = new Map(), rises = (q) => (road.wall ? q.rise[k][0] > WALL.rise : paved && banks(q)), banks = (q) => { for (let o = 0; o <= WALL.near; o += 0.5) if (line.ground(q.s, side * (q.half + o)) - q.edge[k] > WALL.bank) return true; return false; }, top = (q) => { if (!tops.has(q)) tops.set(q, wallTop(line, q.s, side)); return tops.get(q); };
    rails.push(...yield* runsOf(line, side, (q) => q.drop[k][1] > RAIL.fall || comes(q), shut, RAIL));
    walls.push(...yield* runsOf(line, side, rises, shut, WALL)); nets.push(...yield* runsOf(line, side, (q) => rises(q) && top(q) > WALL.most, shut, WALL));
    below.push(...yield* runsOf(line, side, (q) => { const bed = line.ground(q.s, side * (q.half + OUT.below)); const falls = (o) => bed - line.ground(q.s, side * (q.half + OUT.below + o)); return [1, 2, 3].some((o) => falls(o) > FALL) && (road.wall || falls(8) > SAND); }, shut, WALL)); }

  // signs first: nothing else may stand where one does. The drive and its circles name nothing of one another, and their kerb does for the markers. The road that runs on names the one that joins it; seen on the right, from before the junction, or from past it
  const signs = [], named = [], kerbed = hasKerb(road); for (const m of meets) { if (kerbed && hasKerb(m.road)) continue; if (!closed && (m.from < 1e-6 || m.to > L - 1e-6)) continue; if (named.some((q) => q.road === m.road && apart(q.s, m.s) < 30)) continue; named.push(m);
    for (const [s, side] of [[m.from - SIGN, 1], [m.to + SIGN, -1]]) { if (!closed && (s < 0 || s > L)) continue; const q = nearest(s); if (q.bridge || !q.open[K(side)] || meets.some((o) => o.side === side && within(q.s, o, 3))) continue; signs.push({ s: q.s, side, text: m.road.name }); break; } }

  // a lamp every so often, the step made to fit the road; on the outer side in a turn, and on a straight where the last one was
  const lamps = []; if (kerbed && !closed) { /* the drive's lamps are in its kerbs (ring/kept.js): a post would stand before the loop */ } else if (road.dark === true) { /* headlights and the posts' reflectors are all it has */ } else if (paved) { const n = Math.max(1, Math.round(L / LAMP.every)), step = L / n; let side = 1; for (let i = 0; i < n; i++) { if (i % 8 === 7) yield 'the lamps\' places'; if ((i + 0.5) * step > (road.dark || Infinity)) break; const q = nearest((i + 0.5) * step); if (Math.abs(q.bend) > 1 / 300) side = -Math.sign(q.bend);
    if (q.bridge && q.s - q.bridge.from > LAMP.clear && q.bridge.to - q.s > LAMP.clear) continue; if (meets.some((m) => within(q.s, m, LAMP.clear))) continue; const put = [side, -side].find((e) => q.open[K(e)]); if (put) lamps.push({ s: q.s, side: put }); } }
  else for (const m of meets) { if (m.road.kind !== 'paved' || lamps.some((l) => apart(l.s, m.s) < LAMP.every)) continue; for (const s of [m.to + LAMP.clear + 3, m.from - LAMP.clear - 3]) { if (!closed && (s < 0 || s > L)) continue; const q = nearest(s); if (q.bridge || !q.open[K(m.side)] || meets.some((o) => within(q.s, o, LAMP.clear))) continue; lamps.push({ s: q.s, side: m.side }); break; } }

  // (a road that is calm, a street of a town, has neither boards nor markers) the boards of a hairpin: a turn under HAIRPIN that comes round by a sixth of a circle or more. Going round a ring is no surprise, so a closed road has none
  const boards = [], turns = []; if (!closed && !road.calm) { let run = null; for (const q of stations) { const sharp = Math.abs(q.bend) > 1 / HAIRPIN, e = Math.sign(q.bend); if (run && (!sharp || e !== run.e)) { turns.push(run); run = null; } if (sharp) { if (!run) run = { e, from: q.s, to: q.s, sum: 0 }; run.sum += Math.abs(q.bend) * (q.s - run.to); run.to = q.s; } } if (run) turns.push(run); }
  const hard = turns.filter((t) => t.sum > Math.PI / 3); for (const t of hard) { const side = -t.e, n = Math.max(1, Math.round((t.to - t.from) / BOARD)); yield 'the boards\' places'; for (let i = 0; i <= n; i++) { const q = nearest(t.from + (t.to - t.from) * i / n); if (!q.bridge && q.open[K(side)]) boards.push({ s: q.s, side }); } }

  // markers close up as a road turns, 6 m to 80 m apart, and leave the place to a board
  const [bare0, bare1] = road.swept || [0, 0], markers = []; if (!kerbed && !road.calm) for (const side of [1, -1]) { const list = []; let at = 0; for (const q of once) { if (++at % 128 === 0) yield 'the markers\' places'; const R = 1 / Math.max(1e-6, Math.abs(q.bend)), gap = Math.min(80, Math.max(6, 1.66 * Math.sqrt(Math.max(0, R - 15)))); if (list.length && (q.s - list[list.length - 1] < gap - 1e-6 || (closed && L - q.s + list[0] < 0.6 * gap))) continue;
    if (q.s < bare0 || q.s > L - bare1 || q.bridge || !q.open[K(side)] || walls.some((w) => w.side === side && within(q.s, w, 1)) || boards.some((b) => b.side === side && apart(b.s, q.s) < 3) || signs.some((b) => b.side === side && apart(b.s, q.s) < 2) || lamps.some((b) => b.side === side && apart(b.s, q.s) < 1)) continue; list.push(q.s); markers.push({ s: q.s, side }); } }
  const spots = { rails, walls, below, nets, lamps, boards, markers, signs }; return road.rough ? yield* sharing(line, spots) : spots;   // rough: the rock guards the road where it can (rough.js)
}

export const pool = (ds, dv, h = LAMP.height) => h ** 3 / (h * h + ds * ds + dv * dv) ** 1.5;
// where a lamp's head hangs, metres across
export const headAt = (half, side) => side * (half + OUT.lamp - LAMP.arm);
export const dressOf = (...a) => whole(dressing(...a));
export function* dressing(line, { lamps }, roads = [line.road]) {
  const { stations, closed, length: L, road } = line, out = new Float32Array(stations.length * 4), middle = middleAt(road, roads, stations.filter((q) => Math.abs(q.bend) > 1 / DOUBLE).map((q) => q.s)), apart = (a, b) => { const d = Math.abs(a - b); return closed ? Math.min(d, L - d) : d; };
  for (let i = 0; i < stations.length; i++) { if (i % 32 === 31) yield 'a road\'s dress'; const q = stations[i]; let ds = 1000, side = 0; for (const l of lamps) { const d = apart(l.s, q.s); if (d < ds) { ds = d; side = l.side; } } out.set([road.kind !== 'paved' ? 0 : middle(q.s), ds, q.bend, side], 4 * i); }
  return out;
}
