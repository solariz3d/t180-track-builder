// app/home/world/hub/roads_joins.js: WHERE THE CANYON'S ROADS MEET AND STOP: short pieces laid over the gaps areas/links.js leaves, and each road's own ends.
//   JOINS          more roads, as links.js has them: { name, w, kind, p }. They are drawn on the ground as it lies; the ground is not cut for them
//   MOUTHS         [{ road, r }]: roads whose ends open out where they lie on another road's tar: both corners rounded to r metres. Name a road here and it has them. An end that is in
//                  roads_meets.js MEETS has none: there the two roads and their corners are one piece
//   meetsAt(road, end, roads)     the road its first (0) or last (1) point lies on the tar of, or null. One it only runs on into, in the same line, is none
//   mouthOf({ road, bed, end, on, host, r, land, edge })    one mouth, over both roads' edges: { position, normal, index, v, s, share, at }. v: as aRoad's, but told from the rounded
//                  edge, so the edge line and the stones run round the corner; share: 0 where it is the road's, 1 where it is the other's; at: metres along the other
//   mouthsIn(roads)     (x, z) -> whether a mouth's tar lies there or within half a metre: nothing may stand in it
//   markEnds(g)    a group from drawRoads: puts in aRoad.w how many metres a point is from its road's nearer end, so the surface can let it run out there
import { AREAS as A, toWorld } from '../areas/plan.js';
import { curve } from '../areas/links.js';
import { FLATS } from '../outside/network.js';
import { TOWN_MOUTHS } from '../outside/town_line.js';
import { GOOSE_MOUTHS } from '../outside/gooseneck_line.js';
import { GATE_MOUTHS } from '../outside/gates_line.js';
import { GATE_MOUTH as DRIFT_MOUTH } from '../outside/drift_line.js';
import { FACE_MOUTHS } from '../outside/down_line.js';
import { MOUTHS as PLANT } from '../outside/plantgap_line.js';
import { MOUTHS as SOLAR } from '../outside/solarback_line.js';
import { MOUTHS as SHELF } from '../outside/shelf_line.js';
import { MOUTHS as SOUTH } from '../outside/southgap_line.js';
import { meetAt, meetsIn } from './roads_meets.js';
import { yardAt } from './roads_yards.js';
export { openRoads } from './roads_surface.js';

const own = (name, pts) => pts.map(([x, z]) => toWorld(A[name], x, z));
const VISITORS = FLATS.find((f) => f.name === 'visitors');
export const JOINS = [
  // the ground before the solar tower's gate is worn where trucks wait, on both sides of its way out and never over the tar
  { name: 'before the tower gate', w: 11, kind: 'dirt', p: curve(own('solartower', [[60, 1476], [30, 1481], [13, 1482]]), 4) },
  // the two ways in to the filling station on the narrow way, from that road's middle to the kerb of its court
  ...[-31, 31].map((x, k) => ({ name: `visitors, ${k ? 'second' : 'first'} way in`, w: 9, kind: 'paved', dark: true, runsOn: true, p: [45.7, 42, 39, 36, 33, 28.8].map((z) => toWorld(VISITORS, x, z)) })),
  { name: 'before the tower gate, past it', w: 11, kind: 'dirt', p: curve(own('solartower', [[-13, 1481], [-22, 1478], [-34, 1464], [-30, 1448]]), 4) },
];

export const MOUTHS = [{ road: 'the west valley', r: 12 }, { road: 'to the west climb', r: 12 }, { road: 'to the east climb', r: 12 }, { road: 'the tower way', r: 14 }, { road: 'the mountain road', r: 12 }, { road: 'lookout, the way back', r: 8 }, { road: 'over the river', r: 8 }, ...TOWN_MOUTHS, ...GOOSE_MOUTHS, { road: 'the hidden canyon', r: 12 }, { road: 'canyon, first loop', r: 7 }, { road: 'canyon, second loop', r: 7 }, { road: 'the south loop', r: 14 }, ...GATE_MOUTHS, DRIFT_MOUTH,
  { road: 'the north-east road', r: 12 }, { road: 'to the north rim', r: 12 }, { road: 'the spur road', r: 8 }, { road: 'the north descent', r: 8 },
  { road: 'the west rim', r: 12 },
  { road: 'the high canyon', r: 12 }, { road: 'to the spur road', r: 12 }, { road: 'the north-east arm', r: 12 }, { road: 'into the north canyon', r: 8 },
  { road: 'visitors, first way in', r: 5 }, { road: 'visitors, second way in', r: 5 },
  ...PLANT, ...SOLAR, ...SHELF, ...SOUTH, ...FACE_MOUTHS];
const PAST = 0.9;   // m: so far past the edge line a mouth's floor counts at the least, or all of it is told it lies on the line and is painted white
const overOf = (on) => PAST + (on.shoulder || 0.35), MEET = 0.6, EASY = 0.06, INNER = 2.05, PAD = 0.5, TURN = 7 * Math.PI / 180;   // m: how far a mouth lies over the other road's tar: past its edge line, wherever that road has it, or the line runs on across the opening; and each corner over the road's middle, or two of them leave a wedge open where the road bends at once; in from the edge no wheel's track begins nearer than this; one row of points to so much of the corner

// the nearest place on a line of { s, x, z }: metres along, metres across (+ to the side (-tz, tx)), metres off, the way it runs. Only the pieces near `by` are asked
function footOn(line, by, reach) {
  const near = [], look = (from, to) => { for (let i = from; i < to; i++) { const a = line[i], b = line[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z); if (l > 1e-9 && Math.hypot(a.x - by[0], a.z - by[1]) < reach + l) near.push([a, l, (b.x - a.x) / l, (b.z - a.z) / l, (b.s - a.s) / l]); } };   // the last: a bend is drawn a little rounder than its points, and s counts from point to point, so that no place lies past a road's end
  const boxes = BOXES.get(line); if (!boxes) look(0, line.length - 1); else for (const q of boxes) if (Math.abs(by[0] - q.x) < q.w + reach && Math.abs(by[1] - q.z) < q.d + reach) look(q.from, q.to);
  return (x, z) => { let best = null; for (const [a, l, tx, tz, k] of near) { const d = Math.min(l, Math.max(0, (x - a.x) * tx + (z - a.z) * tz)), off = Math.hypot(x - a.x - tx * d, z - a.z - tz * d); if (!best || off < best.off) best = { off, s: a.s + d * k, v: (z - a.z) * tx - (x - a.x) * tz, tx, tz }; } return best; };
}
// A road's line, made once and kept with boxes round every PIECES of its pieces: each mouth asks every road whether its end lies there, and gone through point by point that held the hub's first frames
// up for over a tenth of a second. A box: its middle, half its width and depth with the longest piece in it added, and the pieces it holds
const LINES = new WeakMap(), BOXES = new WeakMap(), PIECES = 32;
function lineOf(road) {
  if (LINES.has(road.p)) return LINES.get(road.p); let s = 0; const line = road.p.map(([x, z], i) => { if (i) s += Math.hypot(x - road.p[i - 1][0], z - road.p[i - 1][1]); return { s, x, z }; }), boxes = [];
  for (let from = 0; from + 1 < line.length; from += PIECES) { const to = Math.min(from + PIECES, line.length - 1); let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, long = 0; for (let i = from; i < to; i++) { const q = line[i]; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); long = Math.max(long, line[i + 1].s - q.s); }
    boxes.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: (x1 - x0) / 2 + long + 0.01, d: (z1 - z0) / 2 + long + 0.01, from, to }); }
  LINES.set(road.p, line); BOXES.set(line, boxes); return line;
}
export function meetsAt(road, end, roads) {
  if (road.closed) return null; const e = road.p[end ? road.p.length - 1 : 0], q = road.p[end ? road.p.length - 2 : 1], l = Math.hypot(e[0] - q[0], e[1] - q[1]); let best = null;
  for (const r of roads) { if (r.name === road.name) continue; const f = footOn(lineOf(r), e, r.w)(...e); if (f && f.off < r.w / 2 && Math.abs((e[0] - q[0]) * f.tz - (e[1] - q[1]) * f.tx) > 0.35 * l && (!best || f.off < best.off)) best = { off: f.off, road: r }; } return best && best.road;
}
// a mouth's two corners. Each is a circle of r that touches both edges, c its middle; its tar is the fan of rays from c, from the arc to the road's middle or to overOf inside the
// other road, whichever comes first
function cornersOf(road, own, end, on, other, r) {
  const last = own[own.length - 1], e = end ? last : own[0], over = overOf(on), reach = 4 * r + road.w + on.w, mine = footOn(own, [e.x, e.z], reach), its = footOn(other, [e.x, e.z], reach), h = road.w / 2, H = on.w / 2;
  const past = own.filter((q) => Math.abs(q.s - e.s) >= r), far = past[end ? past.length - 1 : 0]; if (!far) throw new Error(`road ${road.name}: too short for a mouth of ${r} m`); const from = Math.sign(its(far.x, far.z).v);
  const solve = (x, z, a, b) => { for (let k = 0; k < 12; k++) { const m = mine(x, z), t = its(x, z), p = a - m.v, q = b - from * t.v, n = [-m.tz, m.tx], o = [-t.tz * from, t.tx * from], det = n[0] * o[1] - n[1] * o[0]; x += (p * o[1] - q * n[1]) / det; z += (n[0] * q - o[0] * p) / det; } return [x, z]; };
  return [1, -1].map((side) => { const c = solve(e.x, e.z, side * (h + r), H + r), m = mine(...c), t = its(...c), toOwn = [m.tz * side, -m.tx * side], toOther = [t.tz * from, -t.tx * from], heart = solve(e.x, e.z, 0, H - over);
    if (![...c, ...heart].every(Number.isFinite) || Math.abs(m.off - h - r) > 0.1 || Math.abs(t.off - H - r) > 0.1) throw new Error(`road ${road.name}: no corner of ${r} m where it meets ${on.name}`);
    const a0 = Math.atan2(toOwn[1], toOwn[0]), turn = (a) => { const d = a - a0; return d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI; }, sweep = turn(Math.atan2(toOther[1], toOther[0])), U = h + r + MEET, W = Math.max(over + r, (heart[0] - c[0]) * toOther[0] + (heart[1] - c[1]) * toOther[1]), det = toOwn[0] * toOther[1] - toOwn[1] * toOther[0], kink = turn(Math.atan2((toOwn[0] * W - toOther[0] * U) / det, (U * toOther[1] - W * toOwn[1]) / det));   // kink: the ray to where the two limits meet
    const long = (d) => { const u = d[0] * toOwn[0] + d[1] * toOwn[1], w = d[0] * toOther[0] + d[1] * toOther[1]; return Math.min(u > 1e-6 ? U / u : Infinity, w > 1e-6 ? W / w : Infinity); };
    return { c, a0, turn, sweep, kink, long, mine, its, from }; });
}

export function mouthOf({ road, bed, end, on, host, r, land, edge }) {
  const h = road.w / 2, H = on.w / 2, g = road.gravel || 0, deep = Math.max(INNER, PAST + (road.shoulder || 0.35), PAST + (on.shoulder || 0.35)), corners = cornersOf(road, bed.rows, end, on, host.rows, r), P = [], N = [], v = [], s = [], share = [], outer = [], index = [];
  const hold = (x, a) => Math.max(-a, Math.min(a, x));
  corners.forEach(({ c, a0, sweep, kink, long, mine, its, from }) => {
    // each road's height carried straight out from its edge, and between the two the nearer edge counts for more: on either edge it is that road's own
    const top = (x, z) => { const m = mine(x, z), t = its(x, z), a = Math.max(0, Math.abs(m.v) - h), b = Math.max(0, from * t.v - H), y = host.height(t.s, hold(t.v, H)); return b === 0 ? y : a === 0 ? bed.height(m.s, m.v) : (bed.height(m.s, hold(m.v, h)) * b + y * a) / (a + b); };
    const n = Math.max(4, Math.ceil(Math.abs(sweep) / TURN)), turns = [...Array.from({ length: n + 1 }, (_, i) => sweep * i / n), kink].sort((a, b) => (a - b) * Math.sign(sweep)), first = v.length;
    for (const t of turns) { const d = [Math.cos(a0 + t), Math.sin(a0 + t)], most = long(d) - r;
      // in from the arc: the strip's outer edge, on the land; the stones' edge; the tar's; as far in as the paint and the wear at the sides go; the ray's end
      for (const into of [-edge, -g, 0, Math.min(deep, most), most]) { const x = c[0] + d[0] * (r + into), z = c[1] + d[1] * (r + into), out = into === -edge, y = out ? land.at(x, z) : top(x, z) + Math.min(0, into) / 10;
        const k = 0.5, no = out ? land.normalAt(x, z, 4) : [top(x - k, z) - top(x + k, z), 2 * k, top(x, z - k) - top(x, z + k)], l = Math.hypot(...no);
        P.push(x, y, z); N.push(no[0] / l, no[1] / l, no[2] / l); v.push(h - Math.min(deep, into)); s.push(mine(x, z).s); share.push(t / sweep); outer.push(into < 0); } }
    const w = 5; for (let i = 0; i + 1 < turns.length; i++) for (let q = 0; q + 1 < w; q++) { const a = first + i * w + q, b = a + 1, e = a + w, f = e + 1; if (sweep < 0) index.push(a, b, e, b, f, e); else index.push(a, e, b, b, e, f); }
  });
  // where the land stands over it, its points are raised by as much, as a road's are. Over the stones only the stones go up: they took the tar's edge with them. And at its two ends the tar lies on
  // the road's own, which has been raised already, or its edge and the white line break off there and go on a hand higher; from there it rises at no more than EASY
  const lift = new Float32Array(v.length); for (let i = 0; i < index.length; i += 3) { const t = [index[i], index[i + 1], index[i + 2]], beside = t.some((j) => outer[j]); let most = 0;
    for (const w of [[1 / 3, 1 / 3, 1 / 3], [0.7, 0.15, 0.15], [0.15, 0.7, 0.15], [0.15, 0.15, 0.7], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]]) { const at = (k) => t.reduce((a, j, q) => a + w[q] * P[3 * j + k], 0); most = Math.max(most, land.at(at(0), at(2)) - at(1)); } for (const j of t) if (!beside || outer[j]) lift[j] = Math.max(lift[j], most); }
  for (let i = 0; i < lift.length; i++) if (!outer[i]) lift[i] = Math.min(lift[i], EASY * r * Math.abs(corners[0].sweep) * Math.min(share[i], 1 - share[i]));
  lift.forEach((d, i) => { P[3 * i + 1] += d; });
  const e = bed.rows[end]; return { position: new Float32Array(P), normal: new Float32Array(N), index, v, s, share, at: corners[0].its(e.x, e.z).s, lift: Math.max(...lift) };
}

const told = new WeakMap();   // a list of roads is asked about once for each road in it
export function mouthsIn(roads) {
  if (told.has(roads)) return told.get(roads); const all = MOUTHS.flatMap(({ road: name, r }) => { const road = roads.find((q) => q.name === name); return road ? [0, 1].flatMap((end) => { const on = meetAt(name, end) ? null : meetsAt(road, end, roads); return on ? cornersOf(road, lineOf(road), end, on, lineOf(on), r).map((c) => ({ ...c, r })) : []; }) : []; });
  const met = meetsIn(roads), yard = yardAt(FLATS), inside = (x, z) => met(x, z, PAD) || yard(x, z) > -PAD || all.some(({ c, r, a0, turn, sweep, long }) => { const dx = x - c[0], dz = z - c[1], l = Math.hypot(dx, dz); if (l < r - PAD || l > 6 * r) return false; const t = turn(Math.atan2(dz, dx)) / sweep; return t >= 0 && t <= 1 && l <= long([dx / l, dz / l]); });
  told.set(roads, inside); return inside;
}

// (a mouth has no end of its own: rankRoads says so in aRoad.w)
export function markEnds(group) {
  const of = new Map(); for (const m of group.children) { if (m.userData.mouth) continue; const a = m.geometry.attributes.aRoad; let top = of.get(m.name) || 0; for (let i = 0; i < a.count; i++) top = Math.max(top, a.getY(i)); of.set(m.name, top); }
  for (const m of group.children) { if (m.userData.mouth) continue; const a = m.geometry.attributes.aRoad, L = of.get(m.name); for (let i = 0; i < a.count; i++) a.setW(i, Math.min(a.getY(i), L - a.getY(i))); a.needsUpdate = true; }
  return group;
}
