// app/home/world/roadside/onward.js: WHERE ONE ROAD GOES ON INTO THE NEXT, told from the lines alone, so that the paint runs over the joint as if there were none. Pure: a road laid tomorrow gets
// it by itself. Three things follow from it, and every road asks the same: which middle line (middleAt, for place.js), where its dashes fall (dashOf) and how wide it is painted (ranks.js)
//
//   onwardOf(roads) -> (name) => [first, last]     for each end of a road null, or { all, to }
//     all    [{ road, end }]    every road that ends there, this one too, and what an area lays on from there (network.js onto)
//     to     [{ road, end }]    those it goes on into: on in its own way, not back the way it came. The straightest first
//   middleAt(road, roads)       (s, bent) -> 2 a double line, 1 a broken one, at s metres along. bent: the places, m along, where this road itself bends under DOUBLE. By a joint the bends of every
//                               road there count, told the same way for each, so all of them say the same at it. It changes between two dashes. And before a stop line, or a line across (network.js bar), it is double for SOLID metres
//   bendsOf(road)               those places, for a road that has no line laid for it (roadside/lay.js)
//   dashOf(length)              what DASH.every is multiplied by on a road so long: a whole number of dashes goes into it, so it begins and ends in the middle of one, and two halves make a whole at every joint
import { MEETS } from '../hub/roads_meets.js';
import { DASH } from './ring/kept.js';

export const DOUBLE = 60, EITHER = 30;    // m: a bend under this has a double line, and so far before and after it
const TOUCH = 0.1, ONWARD = -0.9, SOLID = 60, WINDOW = 12, REACH = EITHER + DASH.every / 2 + 1;   // m between two ends that are one place; the cosine between two ways out of it, under which one goes on into the other; how far before the road it stops at; a bend is the mean over so much each way, as in lay.js; the farthest a bend has a say

const lineOf = (road) => { const s = [0], turn = []; for (let i = 1; i < road.p.length; i++) { const [ax, az] = road.p[i - 1], [bx, bz] = road.p[i]; s.push(s[i - 1] + Math.hypot(bx - ax, bz - az)); const a = Math.atan2(bz - az, bx - ax), was = i > 1 ? turn[i - 2] : a; turn.push(was + Math.atan2(Math.sin(a - was), Math.cos(a - was))); } return { s, turn, length: s[s.length - 1] }; };
// which way the road runs, from the middle of one piece to the middle of the next
const wayAt = ({ s, turn }, d) => { const mid = (i) => (s[i] + s[i + 1]) / 2; if (d <= mid(0)) return turn[0]; for (let i = 1; i < turn.length; i++) if (d <= mid(i)) return turn[i - 1] + (turn[i] - turn[i - 1]) * (d - mid(i - 1)) / (mid(i) - mid(i - 1)); return turn[turn.length - 1]; };

const told = new WeakMap(), kept = (roads) => { if (told.has(roads)) return told.get(roads);
  const ends = roads.flatMap((r) => (r.onto ? [r, r.onto] : [r])).filter((r) => r.kind === 'paved' && !r.closed && r.p.length > 1).flatMap((road) => [0, 1].map((end) => { const n = road.p.length, q = road.p[end ? n - 1 : 0], b = road.p[end ? n - 2 : 1], l = Math.hypot(q[0] - b[0], q[1] - b[1]); return { road, end, q, out: [(q[0] - b[0]) / l, (q[1] - b[1]) / l] }; }));
  const by = new Map(); for (const a of ends) { const all = ends.filter((b) => Math.hypot(a.q[0] - b.q[0], a.q[1] - b.q[1]) < TOUCH), cos = (b) => a.out[0] * b.out[0] + a.out[1] * b.out[1], to = all.filter((b) => b.road !== a.road && cos(b) < ONWARD).sort((b, c) => cos(b) - cos(c)), short = ({ road, end }) => ({ road, end });
    if (!by.has(a.road.name)) by.set(a.road.name, [null, null]); if (to.length) by.get(a.road.name)[a.end] = { all: all.map(short), to: to.map(short) }; }
  const it = { of: (name) => by.get(name) || [null, null], bends: new Map() }; told.set(roads, it); return it; };
export const onwardOf = (roads) => kept(roads).of;

// how far from an end of a road each bend under DOUBLE is, by the metre, no further than one has a say at the end itself
const bendAt = (L, s) => { const a = Math.max(0, s - WINDOW), b = Math.min(L.length, s + WINDOW); return (wayAt(L, b) - wayAt(L, a)) / (b - a); };
export const bendsOf = (road) => { const L = lineOf(road), out = []; for (let s = 0; s <= L.length; s += 2) if (Math.abs(bendAt(L, s)) > 1 / DOUBLE) out.push(s); return out; };
const bendsBy = ({ bends }, { road, end }) => { const key = `${road.name} ${end}`; if (!bends.has(key)) { const L = lineOf(road), out = []; for (let d = 0; d <= Math.min(REACH, L.length); d++) if (Math.abs(bendAt(L, end ? L.length - d : d)) > 1 / DOUBLE) out.push(d); bends.set(key, out); } return bends.get(key); };

const SHORT = 24;   // m: a way in no longer than this has no middle line: there is room for one dash, and it looks like a mistake
export function middleAt(road, roads, bent) {
  if (!road.closed && lineOf(road).length < SHORT) return () => 0;
  const all = kept(roads), ends = all.of(road.name), { length } = lineOf(road), at = (end, d) => (end ? length - d : d); let near = [...bent];
  [0, 1].forEach((end) => { if (!ends[end]) return; near = near.filter((s) => Math.abs(s - at(end, 0)) > REACH);
    for (const other of ends[end].all) for (const d of bendsBy(all, other)) near.push(at(end, other.road === road ? d : -d)); });
  for (const m of [...MEETS, ...(road.bar ? [{ road: road.name, end: 1 }] : [])]) if (m.road === road.name) for (let d = 0; d <= SOLID - EITHER; d += 10) near.push(at(m.end, d));
  const gap = (s, t) => { const d = Math.abs(s - t); return road.closed ? Math.min(d, length - d) : d; };
  // told for a dash and the gap round it as one, so that the line changes half way between two dashes and never within one
  const cell = DASH.every * dashOf(length); return (s) => { const mid = Math.round(s / cell) * cell; return near.some((t) => gap(mid, t) <= EITHER + cell / 2) ? 2 : 1; };
}

export const dashOf = (length) => length / DASH.every / Math.max(1, Math.round(length / DASH.every));
