// app/home/world/roadside/gutter.js: THE GUTTER at the foot of the cut rock: a shallow concrete dish with a lip, and a grate over a cross drain every so often. Pure;
// the form it hands on is told in rail.js.
//
//   make(line, spots, tools)  { strips, copies }
// Only on a road the network cuts into rock (wall: true), and there along every wall above it where the road falls enough for water to run. It lies on the ground beside the tar as that is drawn: the land's own grid
// is too coarse for a dish sunk into it. It falls as the road falls. Its ends run out into the ground; it never crosses a bridge.
import { stripping, inSteps, whole as through } from './lay.js';

export const DISH = { wide: 0.5, lip: 0.1, foot: 0.02, low: 0.28, drain: 60, falls: 0.01 };   // m: across; its lip over the road's edge; the dish over the ground; where across the water runs; between two grates; and the least a road falls, a metre, to have one
const OUTRUN = 1.5, AFAR = 400, CLOSE = 60, BARS = 7;

export const make = (...a) => through(making(...a));
export function* making(line, { walls }, tools = {}) {
  const strip = inSteps(tools.strip, stripping), strips = [], L = line.length; if (!line.road.wall) return { strips, copies: [] };
  const wet = walls.flatMap(({ side, from, to }) => { const out = []; let run = null; for (const t of line.closed ? [0, L] : [0]) for (const q of line.stations) { const s = q.s + t; if (s < from - 1e-6 || s > to + 1e-6) continue; const way = Math.abs(q.grade) < DISH.falls ? 0 : Math.sign(q.grade); if (run && run.way !== way) run = null; if (way && !run) out.push(run = { side, way, from: s, to: s }); if (run) run.to = s; } return out; });
  for (const { side, from, to } of wet) {
    if (to - from < 2 * OUTRUN + 1) continue; const whole = line.closed && to - from > L - 1e-6;
    const ground = (st, out) => line.height(st.s, side * (st.half + out)) - line.point(st.s, side, 0)[1], along = (s) => (s >= from - 1e-6 ? s : s + L), full = (s) => (whole ? 1 : Math.min(1, (along(s) - from) / OUTRUN, (to - along(s)) / OUTRUN));
    const dish = (st) => { const k = full(st.s), up = (o, h) => { const g = ground(st, o); return [o, g + (h - g) * k - 0.03 * (1 - k)]; }, on = (o) => up(o, ground(st, o) + DISH.foot); return [on(0), on(0.14), on(DISH.low), up(0.4, DISH.lip), up(DISH.wide, DISH.lip), [DISH.wide, -0.2, 'land']]; };
    const cuts = whole ? [from, to] : [from, from + OUTRUN, to - OUTRUN, to], parts = []; for (let i = 0; i + 1 < cuts.length; i++) { const off = cuts[i] <= L ? 0 : L; parts.push(...yield* strip(line, cuts[i] - off, cuts[i + 1] - off, dish, { side })); } strips.push({ name: 'gutter', mat: 'concrete', seen: [0, AFAR], side, parts });
    // a grate: a dark plate in the dish and bars across it, each its own short strip, so it lies as the road lies
    const dark = [], bars = [], flat = (over) => (st) => [0.09, 0.31].map((o) => { const g = ground(st, o); return [o, g + DISH.foot + over + (o > DISH.low ? (DISH.lip - g - DISH.foot) * (o - DISH.low) / (0.4 - DISH.low) : 0)]; });
    for (let s = from + DISH.drain / 2; s < to - 3; s += DISH.drain) { const c = s > L ? s - L : s; if (c < 1 || c > L - 1) continue; yield 'a grate'; dark.push(...yield* strip(line, c - 0.35, c + 0.35, flat(0.006), { side })); for (let i = 0; i < BARS; i++) { const m = c + (i - (BARS - 1) / 2) * 0.1; bars.push(...yield* strip(line, m - 0.02, m + 0.02, flat(0.014), { side })); } }
    if (dark.length) strips.push({ name: 'grate', mat: 'steel', tint: 0.9, seen: [0, CLOSE], side, parts: dark }, { name: 'grate bars', mat: 'steel', tint: 0.4, seen: [0, CLOSE], side, parts: bars });
  }
  return { strips, copies: [] };
}
