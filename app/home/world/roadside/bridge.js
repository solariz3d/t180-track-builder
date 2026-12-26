// app/home/world/roadside/bridge.js: THE BRIDGES, one for every stretch of a road that crosses water: a slab on piers, or arches where the road has a hump of its own.
// Pure: plain arrays, in the world's metres. The tar is not made here (outside/landdraw.js draws it at the deck's height).
//
//   make(line, spots, { river }) -> { strips, copies }     line: lay.js layLine. copies is empty: no two piers are alike
//     a strip: { part, mat: 'concrete', level: 'near' | 'far', lift, bridge, position, normal, uv, sv, index }
//       lift     true for what stands over the tar and has to be raised toward the eye with it (landdraw.js roadLift); false for the body, or the tar would sink into it
//       level    draw the one or the other, changing at CHANGE metres
//   planOf(line, bridge, river)   where it stands, before any shape: { arched, from, to, seats: [a, b], deep, piers: [{ s, ... }], arches: [{ s }] }
//     seats    metres along where the bank has fallen away under the slab: from there on it is free, and before it the bridge is a block in the bank
//
// Its parapet's face stands where a rail's does (place.js OUT), so a rail runs on into it. No pier stands in the middle third of the water, and each lies with the
// river and not square to the road, so the water runs past it.
import { RIVER } from '../outside/network.js';
import { stripping, whole, JUST } from './lay.js';
import { OUT } from './place.js';

export const CHANGE = 400;                                                     // m from the eye
export const SLAB = { deep: 0.9, share: 22, over: 0.95, top: 0.8, span: 15, alone: 21, pier: 1 };    // m: its least depth, and one metre more for each `share` of its longest span; how far it stands out past the tar; its parapet; the most between piers; the most with no pier at all; a pier's thickness
export const ARCH = { every: 15.5, open: 6.6, crown: 0.95, top: 1.12, over: 0.85 };   // m: from arch to arch; half its opening; the stone over it; the coping's top; the wall's outer face
export const UNDER = 0.03, SUNK = 0.6;                                         // m: the deck under the tar; how far a foot goes into the land
const LOW = -1.1;                                                              // m: how far down a parapet goes from afar, where it is raised from 0.3 m to 1.1 and its body is not
const KEEP = 1 / 3, SEAT = 0.5, CLEAR = 4, BED = 0.6, SKEW = 1.2;                          // the share of the water kept free; m: room under a slab where its seat stands; dry land past the water before the arches end; a pier's room beside that share; metres along the road a pier may slant for each metre across

const lerp = (a, b, u) => a + (b - a) * u;
// the river by a place: how far out from its middle the place is, 1 at the water's edge, and the way it runs
function riverBy(river, x, z) {
  let off = Infinity, most = Infinity, share = Infinity, way = null; const { p, half } = river;
  for (let i = 1; i < p.length; i++) { const [ax, , az] = p[i - 1], [bx, , bz] = p[i], dx = bx - ax, dz = bz - az, u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), ex = x - ax - dx * u, ez = z - az - dz * u; if (ex * ex + ez * ez > most) continue; const d = Math.hypot(ex, ez); if (d < off) { off = d; most = d * d * JUST; share = d / lerp(half[i - 1], half[i], u); way = [dx, dz]; } }
  return { share, way };
}
const flat = (line, s, v) => { const [x, , z] = line.point(s, 0, v, 0, 'level'); return [x, z]; };
const lowest = (line, s, w) => Math.min(...[-1, -0.5, 0, 0.5, 1].map((k) => line.ground(s, k * w)));
const highest = (line, s, w) => Math.max(...[-1, -0.5, 0, 0.5, 1].map((k) => line.ground(s, k * w)));

export const planOf = (...a) => whole(planning(...a));
export function* planning(line, b, river = RIVER) {
  const { from, to } = b, arched = !!line.road.y && line.at((from + to) / 2).y - line.at(from).y > 1, y = (s) => line.height(s, 0);
  if (!b.water) throw new Error(`bridge on ${line.road.name} at ${from.toFixed(0)} m: no water under it`);
  if (arched) { const mid = (b.water.from + b.water.to) / 2; let n = Math.ceil((b.water.to - b.water.from + 2 * CLEAR) / ARCH.every); if (n % 2 === 0) n++;   // an odd number, so the middle of the water is under an arch
    const arches = Array.from({ length: n }, (_, i) => ({ s: mid + (i - (n - 1) / 2) * ARCH.every })), seats = [arches[0].s - ARCH.open, arches[n - 1].s + ARCH.open];
    if (seats[0] < from + 1 || seats[1] > to - 1) throw new Error(`bridge on ${line.road.name}: ${n} arches do not go between ${from.toFixed(0)} and ${to.toFixed(0)}`);
    return { arched, from, to, seats, arches, piers: arches.slice(1).map((a) => ({ s: a.s - ARCH.every / 2, thick: ARCH.every - 2 * ARCH.open, wide: line.half + ARCH.over })) }; }
  const free = (s) => highest(line, s, line.half) < y(s) - SLAB.deep - SEAT, mid = (b.water.from + b.water.to) / 2;
  let a = from + 1, c = to - 1; while (a < mid && !free(a)) a += 0.5; while (c > mid && !free(c)) c -= 0.5;
  if (!(c - a > 1)) throw new Error(`bridge on ${line.road.name} at ${from.toFixed(0)} m: the land never falls away under it`);
  // where a pier may not stand: any corner of it in the middle of the water. Between the bank and there, as many as keep the spans short
  const w = pierWide(line), lean = (s) => { const { way } = riverBy(river, ...flat(line, s, 0)), st = line.at(s), over = way[0] * st.n[0] + way[1] * st.n[1], k = (way[0] * st.t[0] + way[1] * st.t[1]) / over; return Math.max(-SKEW, Math.min(SKEW, Number.isFinite(k) ? k : 0)); };
  const wet = (s) => { const k = lean(s), e = (SLAB.pier / 2 + BED) * Math.hypot(1, k); return [-e, 0, e].some((d) => [-1, -0.5, 0, 0.5, 1].some((q) => riverBy(river, ...flat(line, Math.min(to, Math.max(from, s + d + k * q * w)), q * w)).share <= KEEP)); };
  let f = Infinity, t = -Infinity; for (let s = a; s <= c; s += 0.25) { yield 'where a pier may stand'; if (wet(s)) { f = Math.min(f, s); t = Math.max(t, s); } }
  const list = [], fill = (p, q) => { const n = Math.ceil((q - p) / SLAB.span - 1e-9); for (let i = 1; i < n; i++) list.push(p + (q - p) * i / n); };
  if (c - a <= SLAB.alone) { /* one span */ } else if (f > t) fill(a, c); else { f -= 0.25; t += 0.25; if (f - a > 4) { fill(a, f); list.push(f); } if (c - t > 4) { list.push(t); fill(t, c); } }
  const at = [a, ...list.sort((p, q) => p - q), c], long = Math.max(...at.slice(1).map((s, i) => s - at[i]));
  return { arched, from, to, seats: [a, c], deep: Math.max(SLAB.deep, long / SLAB.share), arches: [], piers: list.map((s) => ({ s, thick: SLAB.pier, wide: w, lean: lean(s) })) };
}
const pierWide = (line) => line.half * 0.72;

// ---- shapes that do not run along the road ----
// a body between two outlines of the same number of points, [[x, z], ...] at y0 and y1; sv: where along and across it stands, for the lamps' light
function prism(low, high, y0, y1, s, v, lid = false) {
  const n = low.length, position = [], normal = [], uv = [], index = []; let area = 0, run = 0; low.forEach(([x, z], i) => { const [a, b] = low[(i + 1) % n]; area += x * b - a * z; });
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, P = [[low[i][0], y0, low[i][1]], [low[j][0], y0, low[j][1]], [high[i][0], y1, high[i][1]], [high[j][0], y1, high[j][1]]], u = P[1].map((c, k) => c - P[0][k]), w = P[2].map((c, k) => c - P[0][k]), l = Math.hypot(...u), o = position.length / 3;
    let m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const e = Math.hypot(...m) || 1, g = area > 0 ? -1 : 1; m = m.map((c) => g * c / e);
    P.forEach((q) => { position.push(...q); normal.push(...m); }); uv.push(run, y0, run + l, y0, run, y1, run + l, y1); run += l; index.push(...(g > 0 ? [o, o + 1, o + 2, o + 1, o + 3, o + 2] : [o, o + 2, o + 1, o + 1, o + 2, o + 3])); }
  if (lid) { const o = position.length / 3; high.forEach(([x, z]) => { position.push(x, y1, z); normal.push(0, 1, 0); uv.push(x, z); }); for (let i = 1; i + 1 < n; i++) index.push(...(area > 0 ? [o, o + i + 1, o + i] : [o, o + i, o + i + 1])); }
  const sv = []; for (let i = 0; i < position.length / 3; i++) sv.push(s, v);
  return { position: Float32Array.from(position), normal: Float32Array.from(normal), uv: Float32Array.from(uv), sv: Float32Array.from(sv), index: Uint16Array.from(index) };
}
// a block square to the road: from s0 to s1 along, v0 to v1 across
const block = (line, s0, s1, v0, v1, y0, y1, lid) => { const o = [flat(line, s0, v0), flat(line, s1, v0), flat(line, s1, v1), flat(line, s0, v1)]; return prism(o, o, y0, y1, (s0 + s1) / 2, (v0 + v1) / 2, lid); };
// a blade with round noses, up and down the river: it leans `lean` metres along for each metre across, and reaches `wide` across to each side
function blade(line, s, lean, thick, wide, round) { const l = Math.hypot(1, lean), r = thick / 2, out = []; for (const e of [1, -1]) for (let i = 0; i <= round; i++) { const a = -Math.PI / 2 + Math.PI * i / round, along = r * Math.sin(a) * e, over = e * (wide * l - r + r * Math.cos(a)); out.push(flat(line, s + (along + over * lean) / l, (over - along * lean) / l)); } return out; }

// the same line with rows where this shape needs them
const rowed = (line, list) => ({ ...line, stations: [...new Set(list)].sort((a, b) => a - b).map((s) => line.at(s)) });

export const make = (...a) => whole(making(...a));
// plans: a Map that keeps each bridge's plan for whoever asks next (bridgeshade.js)
export function* making(line, spots, { river = RIVER, plans = new Map() } = {}) {
  const strips = []; for (const [n, b] of line.bridges.entries()) { if (b.own) continue; const plan = yield* planning(line, b, river); plans.set(b, plan); for (const level of ['near', 'far']) {
    const put = (part, made, lift = false) => { for (const m of [made].flat()) strips.push({ part, mat: 'concrete', level, lift, bridge: n, ...m }); };
    yield* (plan.arched ? arches : slab)(line, plan, level === 'near', put); } }
  return { strips, copies: [] };
}

// the block across each end, END metres along: its face is the slab's own, so the side of the slab begins behind it (two faces in one plane took turns in the picture), and the post on it
// stands PROUD metres out before its front
const END = 0.4, PROUD = 0.04;
const ends = (line, { from, to }, put, over, deep) => { for (const [s, e] of [[from, 1], [to, -1]]) { const w = line.half + over, y = line.height(s, 0); put('end', block(line, ...(e > 0 ? [s, s + END] : [s - END, s]), -w, w, Math.min(y - deep, lowest(line, s, w) - SUNK), y - UNDER)); } };

function* slab(line, plan, near, put) {
  const { from, to, seats, piers, deep: d } = plan, h = line.half, o = SLAB.over, face = OUT.rail, every = near ? 0 : 12, y = (s) => line.height(s, 0);
  put('deck', yield* stripping(line, from, to, [[-h - face, -UNDER], [h + face, -UNDER]], { side: 0, every }));
  for (const side of [1, -1]) {
    put('side', yield* stripping(line, from + END, to - END, near ? [[face, -UNDER], [face + 0.3, -UNDER], [o, -UNDER], [o, -0.45], [o - 0.12, -0.52], [0.1, -d], [-h, -d]] : [[face, -UNDER], [o, -UNDER], [o, -0.45], [0.1, -d], [-h, -d]], { side, every }));
    put('parapet', yield* stripping(line, from, to, near ? [[face, -0.3], [face, SLAB.top - 0.06], [face + 0.05, SLAB.top], [face + 0.27, SLAB.top], [face + 0.32, SLAB.top - 0.06], [face + 0.32, -0.3]] : [[face, LOW], [face, SLAB.top], [face + 0.32, SLAB.top], [face + 0.32, LOW]], { side, every }), true);
    if (near) for (const [a, c] of [[from - PROUD, from + 1.2], [to - 1.2, to + PROUD]]) { const v = [side * (h + face - 0.06), side * (h + face + 0.38)]; put('post', block(line, a, c, Math.min(...v), Math.max(...v), y((a + c) / 2) - 0.3, y((a + c) / 2) + SLAB.top + 0.12, true), true); }
    // in the bank it is a block: its sides go down into the land
    for (const [a, c] of [[from, seats[0]], [seats[1], to]]) put('abutment', yield* stripping(line, a, c, (st) => [[o - 0.2, -0.5], [o - 0.2, Math.min(st.edge[side > 0 ? 0 : 1] - 0.5, line.point(st.s, side, o - 0.2, 0, 'land')[1] - SUNK), 'level']], { side, every })); }
  ends(line, plan, put, o, d);
  for (const [s, e] of [[seats[0], -1], [seats[1], 1]]) { const w = h + o - 0.2, a = Math.min(s, s + e * 0.8), c = Math.max(s, s + e * 0.8); put('abutment', block(line, a, c, -w, w, Math.min(lowest(line, a, w), lowest(line, c, w)) - SUNK, y(s) - d + 0.05)); }
  for (const p of piers) { yield 'a pier'; const foot = Math.min(...[-0.8, 0, 0.8].flatMap((e) => [-1, -0.5, 0, 0.5, 1].map((k) => line.ground(p.s + e * p.thick * Math.hypot(1, p.lean) + p.lean * k * p.wide, k * p.wide)))) - SUNK, top = y(p.s) - d + 0.05, cap = 0.7;
    if (near) { put('pier', prism(blade(line, p.s, p.lean, p.thick * 1.15, p.wide + 0.1, 6), blade(line, p.s, p.lean, p.thick, p.wide, 6), foot, top - cap, p.s, 0)); put('cap', prism(blade(line, p.s, p.lean, p.thick, p.wide, 6), blade(line, p.s, p.lean, p.thick + 0.3, h + 0.2, 6), top - cap, top - 0.25, p.s, 0)); put('cap', prism(blade(line, p.s, p.lean, p.thick + 0.3, h + 0.2, 6), blade(line, p.s, p.lean, p.thick + 0.3, h + 0.2, 6), top - 0.25, top, p.s, 0)); }
    else { const q = blade(line, p.s, p.lean, p.thick, p.wide, 1); put('pier', prism(q, q, foot, top, p.s, 0)); } }
}

function* arches(line, plan, near, put) {
  const { from, to, seats, piers } = plan, h = line.half, o = ARCH.over, face = 0.4, w = h + o, T = ARCH.top, turn = near ? 11 : 4;
  // every foot, a pier's or a bank's, goes under the lowest land there
  const foot = Math.min(...[seats[0], ...piers.flatMap((p) => [p.s - p.thick / 2, p.s + p.thick / 2]), seats[1]].map((s) => lowest(line, s, w))) - SUNK;
  const bow = plan.arches.map((a) => { const crown = line.height(a.s, 0) - ARCH.crown; return { s: a.s, up: (s) => foot + (crown - foot) * Math.sqrt(Math.max(0, 1 - ((s - a.s) / ARCH.open) ** 2)) ** 0.8, rows: Array.from({ length: 2 * turn + 1 }, (_, i) => a.s - ARCH.open * Math.cos(Math.PI * i / 2 / turn)) }; });
  const rows = [from, to, ...bow.flatMap((a) => a.rows)], step = near ? 2.5 : 8; for (let s = from; s < to; s += step) if (!bow.some((a) => Math.abs(s - a.s) < ARCH.open + 0.3)) rows.push(s);
  yield 'a bridge\'s arches'; const own = rowed(line, rows), under = (st, out) => { const a = bow.find((q) => Math.abs(st.s - q.s) <= ARCH.open + 1e-6); if (a) return a.up(st.s); return st.s > seats[0] && st.s < seats[1] ? foot : Math.min(line.point(st.s, Math.sign(out), Math.abs(out) - h, 0, 'land')[1] - SUNK, st.y - 1); };
  put('deck', yield* stripping(own, from, to, [[-h - face, -UNDER], [h + face, -UNDER]], { side: 0 }));
  for (const side of [1, -1]) {
    put('side', yield* stripping(own, from + END, to - END, (st) => { const low = [o, under(st, side * w), 'level']; return near ? [[o, -0.2], [o + 0.1, -0.24], [o + 0.1, -0.44], [o, -0.48], low] : [[o, -0.2], low]; }, { side }));
    put('parapet', yield* stripping(own, from, to, near ? [[face, -0.3], [face, T - 0.19], [face - 0.14, T - 0.19], [face - 0.14, T], [o + 0.14, T], [o + 0.14, T - 0.19], [o, T - 0.19], [o, -0.3]] : [[face, LOW], [face, T], [o, T], [o, LOW]], { side }), true);
    if (near) for (const s of [from + 0.4 - PROUD, ...piers.map((p) => p.s), to - 0.4 + PROUD]) { const y = line.height(s, 0), v = [side * (h + face - 0.1), side * (h + o + 0.1)]; put('post', block(line, s - 0.4, s + 0.4, Math.min(...v), Math.max(...v), y - 0.3, y + T + 0.16, true), true); } }
  for (const a of bow) { put('arch', yield* stripping(rowed(line, a.rows), a.rows[0], a.rows[a.rows.length - 1], (st) => [[w, a.up(st.s), 'level'], [-w, a.up(st.s), 'level']], { side: 0 })); }
  ends(line, plan, put, o, 1);
}
