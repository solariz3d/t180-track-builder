// app/home/world/roadside/rail.js: THE RAIL where the land falls away beside a road: a pressed steel beam on posts. Pure, like lay.js, whose line it is made from.
//
//   make(line, spots, { strip, copies }) -> { strips, copies }, the form every piece beside a road is handed on in:
//     strips  [{ name, mat, seen, side, both?, tint?, parts }]   parts: what lay.js strip() gives. mat: 'concrete', 'steel' or 'stone'. seen: from and to how many metres
//             from the eye it is drawn. both: it is seen from behind too. tint: 0 to 1, how much darker than its material
//     copies  [{ name, mat, seen, model: { position, normal, index }, at: [{ x, y, z, yaw, tall }] }]   y: where the model's own 0 goes; tall: its stretch in height
// The beam runs to a bridge's very end. Where the danger is over its last metres go down into the ground; where the land still falls it stops at a closed end.
// A road with a kerb has one only where the land falls: before its bridge the kerb and the bridge's own parapet are enough.
// A wall above the road (wall.js) is a guard itself: no rail stands in front of one.
import { stripping, copying, inSteps, whole as through } from './lay.js';
import { OUT, RAIL } from './place.js';
import { hasKerb } from './kerb.js';
import { rock, STONE } from './wall.js';

const TOP = 0.8, DEEP = 0.35, POSTS = 4, SUNK = 0.3, DOWN = 6, AFAR = 200, STEP = 6, LAP = 3;   // m: the beam's top over the road's edge; its depth; between posts; a post's foot under the land; how long an end takes to go down; far from here; between the far beam's rows; how far a rail runs on beside a wall
// the beam across, from its lower lip up the face the road sees and down its back: metres behind the front, and up from its lower lip
const BEAM = [[0.04, 0], [0, 0.04], [0, 0.1], [0.055, 0.155], [0.055, 0.195], [0, 0.25], [0, 0.31], [0.04, 0.35], [0.085, 0.175]];

// the runs of a rail less what a wall above the road already guards. The two pass each other by LAP, and a stub is left only where the land falls beside it
function bare(line, spots, walls) {
  const L = line.length, falls = ({ side, from, to }) => line.stations.some((q) => (line.closed ? [0, L] : [0]).some((t) => q.s + t >= from && q.s + t <= to) && q.drop[side < 0 ? 1 : 0][1] > RAIL.fall);
  return spots.rails.flatMap((run) => { let left = [run]; for (const w of walls) if (w.side === run.side) for (const t of line.closed ? [-L, 0, L] : [0]) { const a = w.from + t + LAP, b = w.to + t - LAP; left = left.flatMap((r) => (b <= r.from || a >= r.to ? [r] : [{ ...r, to: a }, { ...r, from: b }].filter((q) => q.to - q.from > 0.5))); }
    return left.filter((r) => r === run || r.to - r.from >= STONE.short || falls(r)).map((r) => (r.from >= L ? { ...r, from: r.from - L, to: r.to - L } : r)); });
}

export const make = (...a) => through(making(...a));
export function* making(line, spots, tools = {}) {
  const strip = inSteps(tools.strip, stripping), copies = inSteps(tools.copies, copying), { walls } = tools.rock || (yield* rock(line, spots));
  const strips = [], posts = [], ends = [], L = line.length;
  for (const { side, from: a, to: b } of bare(line, spots, walls)) { yield 'where a rail runs';
    const k = side < 0 ? 1 : 0; if (hasKerb(line.road) && !line.stations.some((q) => (line.closed ? [0, L] : [0]).some((t) => q.s + t >= a && q.s + t <= b) && q.drop[k][1] > RAIL.fall)) continue;
    const whole = line.closed && b - a > L - 1e-6, turns = line.closed ? [0, L] : [0];
    // to a bridge's own end, not to the last row before it
    const deck = (s, way) => { for (const d of line.bridges) for (const t of turns) { const e = (way > 0 ? d.from : d.to) + t, off = (e - s) * way; if (off > -1e-6 && off < 4) return e; } return null; };
    const d0 = whole ? null : deck(a, -1), d1 = whole ? null : deck(b, 1), from = d0 ?? a, to = d1 ?? b, falls = (s0, s1) => { for (let s = s0; s <= s1; s += 1) if (line.at(s).drop[k][1] > RAIL.fall) return true; return false; };
    const long = to - from > 2 * DOWN + POSTS, sinks = [!whole && d0 === null && long && !falls(from, from + DOWN), !whole && d1 === null && long && !falls(to - DOWN, to)];
    const along = (s) => (s >= from - 1e-6 ? s : s + L), land = (s, out) => line.point(s, side, out, 0, 'land')[1] - line.point(s, side, 0)[1];
    const sink = (s) => { const d = Math.min(sinks[0] ? along(s) - from : DOWN, sinks[1] ? to - along(s) : DOWN), t = 1 - Math.min(1, Math.max(0, d / DOWN)); return t ? t * t * (3 - 2 * t) * (land(s, OUT.rail) - 0.03 - TOP) : 0; };   // how far the beam has gone down here
    const near = (st) => { const y = TOP - DEEP + sink(st.s); return BEAM.map(([o, u]) => [OUT.rail + o, y + u]); }, far = (st) => { const y = sink(st.s); return [[OUT.rail, TOP - DEEP + y], [OUT.rail, TOP + y]]; };
    strips.push({ name: 'rail', mat: 'steel', seen: [0, AFAR], side, parts: yield* strip(line, from, to, near, { side, close: true }) }, { name: 'rail, far', mat: 'steel', seen: [AFAR, Infinity], side, both: true, parts: yield* strip(line, from, to, far, { side, every: STEP }) });
    const n = Math.max(1, Math.round((to - from) / POSTS)), inset = whole ? 0 : 0.3, step = (to - from - 2 * inset) / n;
    for (const c of yield* copies(line, from, to, step, OUT.post, { side, phase: inset })) { const top = c.edge + TOP - 0.02 + sink(c.station.s); if (top - c.foot > 0.3) posts.push({ x: c.x, y: c.foot - SUNK, z: c.z, yaw: c.yaw, tall: top - c.foot + SUNK }); }
    if (!whole) [[from + 0.05, 0], [to - 0.05, 1]].forEach(([s, e]) => { if (sinks[e]) return; const [x, y, z] = line.point(s, side, OUT.rail + 0.04), [x1, , z1] = line.point(s, side, OUT.rail + 1.04); ends.push({ x, y: y + TOP - DEEP, z, yaw: Math.atan2(z - z1, x1 - x), tall: 1 }); });
  }
  const list = []; if (posts.length) list.push({ name: 'rail post', mat: 'steel', seen: [0, AFAR], model: POST, at: posts }); if (ends.length) list.push({ name: 'rail end', mat: 'steel', seen: [0, AFAR], model: END, at: ends });
  return { strips, copies: list };
}

// a post 1 m high, to be stretched, and the plate a beam ends in
const POST = (() => { const n = 8, r = 0.057, position = [], normal = [], index = []; for (const y of [0, 1]) for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; position.push(r * Math.cos(a), y, r * Math.sin(a)); normal.push(Math.cos(a), 0, Math.sin(a)); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; index.push(i, n + i, j, j, n + i, n + j); } for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; position.push(r * Math.cos(a), 1, r * Math.sin(a)); normal.push(0, 1, 0); } for (let i = 1; i + 1 < n; i++) index.push(2 * n, 2 * n + i + 1, 2 * n + i);
  return { position: new Float32Array(position), normal: new Float32Array(normal), index: new Uint16Array(index) }; })();
const END = (() => { const half = [0.055, 0.185, 0.05], position = [], normal = [], index = []; for (let a = 0; a < 3; a++) for (const e of [1, -1]) { const b = (a + 1) % 3, c = (a + 2) % 3, v = position.length / 3; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const w = [0, 0, 0]; w[a] = e * half[a]; w[b] = p * half[b]; w[c] = q * half[c]; position.push(w[0], w[1] + DEEP / 2, w[2]); const m = [0, 0, 0]; m[a] = e; normal.push(...m); } index.push(...(e > 0 ? [v, v + 1, v + 2, v, v + 2, v + 3] : [v, v + 2, v + 1, v, v + 3, v + 2])); }
  return { position: new Float32Array(position), normal: new Float32Array(normal), index: new Uint16Array(index) }; })();
