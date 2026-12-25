// app/home/world/roadside/wall.js: THE STONE WALLS of a road cut into a hillside: one above it that holds the rock back, and one below it that holds the road's own bed.
// Pure; the form it hands on is told in rail.js. Two things more: mat 'land' is ground, to be drawn as the land is, and a copy may have a tint as a strip has.
// A wall's uv are metres along and metres up from its top edge, less than 0 below it: its top course follows the road, whatever its foot does.
//
//   make(line, spots, tools)  { strips, copies }
//   rock(line, spots)         steps: { nets, walls }, what netted and above give. rail.js, net.js and make all ask for it: tools.rock where it is at hand
//   above(line, spots)        [{ side, from, to, top(s) }]   the walls above the road as they are built; top: m over the tar's edge. net.js hangs from it
//   built(line, run, ok)      the parts of a run, metres along, where ok(s) holds: short gaps closed, but none where it says null, and nothing shorter than a wall anyone would build
//   netted(line, spots)       the runs of rock under a net, in the same way
// The land's grid is far coarser than a wall, so its top is taken from the highest land behind it and evened out along the road, and ground is laid from its top to the hill.
// Below the road the land runs on level for a metre or two before it drops: the wall stands out where it has dropped, and the bed is made up level behind it.
import { stripping, inSteps, whole } from './lay.js';
import { OUT, WALL, wallTop } from './place.js';

export const STONE = { low: 0.5, short: 12, gap: 16, lean: 0.1, thick: 0.45, below: 5, drop: 0.7 };   // m: the lowest wall above; the shortest; gaps closed; how far it leans, a metre up; its top across; how far out the one below stands, and its least drop
const HOLDS = 4.7;   // m: the tallest wall beside a road through rough rock
export const HUNG = 4;   // m of a wall: over less than that no net is hung (net.js), so the wall holds its rock alone
const LIP = 0.05, CAP = 0.18, FOOT = 0.5, DEEP = 1.5, EVEN = 5, END = 0.05, EASE = 1.5, AFAR = 400, STEP = 6, HOLES = 3, CLOSE = 60, ROCK = 5, ROOM = 6.5;   // m: the top course's overhang and its depth; how deep a wall goes into the land above the road, and how deep on the steep bank below it and from afar, where its foot runs straight over what lies between two rows; how far each way its top is evened; the thickness of an end; how long the ground takes to go down there; far from here; between far rows; between drain holes; how near they are drawn; how far rock rises over a wall to need a net; how far a net stays from other tar

export const built = (...a) => whole(building(...a));
function* building(line, { side, from, to }, ok) {
  const n = Math.max(1, Math.round(to - from)), at = Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n), out = [];
  let shut = true, k = 0; for (const s of at) { if (++k % 8 === 0) yield 'where a wall stands'; const yes = ok(s); if (yes === null) shut = true; if (!yes) continue; const last = out[out.length - 1], on = !shut; shut = false; if (on && s - last.to < STONE.gap) last.to = s; else out.push({ side, from: s, to: s }); }
  return out.filter((r) => r.to - r.from >= STONE.short);
}
export const netted = (line, spots) => whole(netting(line, spots));
function* netting(line, { nets }) { const out = []; for (const r of [...nets].sort((a, b) => b.side - a.side || a.from - b.from)) { const last = out[out.length - 1]; if (last && last.side === r.side && r.from - last.to < 2 * STONE.gap) last.to = r.to; else out.push({ ...r }); }
  // rock, not a thin ridge with the sky behind it: it goes on up over the wall, and does so a little way along to both sides too
  const high = (s, side) => { const e = line.point(s, side, 0)[1], most = roomAt(line, s, side); for (let o = OUT.net; o <= most; o += 0.5) if (line.point(s, side, o, 0, 'land')[1] - e > WALL.most + ROCK) return true; return false; };
  const runs = []; for (const r of out) runs.push(...yield* building(line, r, (s) => [-6, -3, 0, 3, 6].every((d) => high(line.closed ? (s + d + line.length) % line.length : Math.min(line.length, Math.max(0, s + d)), r.side)))); return runs; }
// how far out from the tar a net may reach: clear of other tar, and of where a turn folds
export const roomAt = (line, s, side) => { const q = line.at(s), k = side < 0 ? 1 : 0; return Math.min(14, q.reach[k] - 0.5, q.clear[k] - ROOM); };

// what f says along a run, made even: never under f where most is asked for, and straight between the metres it was read at
function* evened(run, f, most, even = EVEN) {
  const n = Math.max(1, Math.round(run.to - run.from)), step = (run.to - run.from) / n, clampI = (i) => Math.min(n, Math.max(0, i)), raw = [], w = Math.ceil(even / step); for (let i = 0; i <= n; i++) { if (i % 16 === 15) yield 'a wall\'s top'; raw.push(f(run.from + i * step)); }
  const each = function* (a, g) { const out = []; for (let i = 0; i < a.length; i++) { if (i % 256 === 255) yield 'a wall\'s top made even'; const near = []; for (let j = i - w; j <= i + w; j++) near.push(a[clampI(j)]); out.push(g(near)); } return out; }, mean = (a) => a.reduce((p, q) => p + q, 0) / a.length, v = yield* each(most ? yield* each(raw, (a) => Math.max(...a)) : raw, mean);
  return (s) => { const u = Math.min(n, Math.max(0, (s - run.from) / step)), i = Math.min(n - 1, Math.floor(u)); return v[i] + (v[i + 1] - v[i]) * (u - i); };
}
const alongOf = (line, from) => (s) => (s >= from - 1e-6 ? s : s + line.length);

// a wall's second uv, from its top edge: q is that edge's place in the cross-section, way -1 where the section is told from the top down
export function fromTop(parts, q, way = 1) {
  for (const { uv } of parts) for (let i = 0; i < uv.length;) { let j = i; while (j < uv.length && uv[j] === uv[i]) j += 2; const edge = uv[i + 2 * (q ? 2 * q - 1 : 0) + 1]; for (let k = i; k < j; k += 2) uv[k + 1] = way * (uv[k + 1] - edge); i = j; }
  return parts;
}

export const above = (line, spots) => whole(rock(line, spots)).walls;
export function* rock(line, spots) {
  const nets = yield* netting(line, spots), runs = [], walls = [], { rough } = line.road;
  // through rough rock: what stands behind is read every quarter of a metre, a tooth of it is no wider; and where it is higher than a wall holds, and no net takes over, none is built: the rock stands by itself
  const asked = rough ? (s, side) => Math.max(...[-0.5, -0.25, 0, 0.25, 0.5].map((d) => wallTop(line, Math.min(line.length, Math.max(0, s + d)), side))) + 0.03 : (s, side) => wallTop(line, s, side), over = (s, side) => rough && asked(s, side) > HOLDS && !nets.some((q) => q.side === side && s >= q.from && s <= q.to);
  for (const run of spots.walls) runs.push(...(yield* building(line, run, (s) => (over(s, run.side) ? null : asked(s, run.side) > STONE.low))).filter((r) => !rough || r.to - r.from > STONE.short + 0.5));
  for (const r of runs) { const top = yield* evened(r, (s) => asked(s, r.side), true, rough ? 1.5 : EVEN), held = nets.filter((q) => q.side === r.side && Math.min(q.to, r.to) - Math.max(q.from, r.from) >= HUNG), under = (s) => Math.max(0, ...held.map((q) => 1 - Math.max(0, q.from - s, s - q.to) / EVEN));   // 1 under a net, 0 once clear of it
    walls.push({ ...r, top: (s) => Math.max(STONE.low, top(s) - under(s) * Math.max(0, top(s) - WALL.most)) }); }   // never lower than the lowest wall, also where a gap between two was closed
  return { nets, walls };
}

export const make = (...a) => whole(making(...a));
export function* making(line, spots, tools = {}) {
  const strip = inSteps(tools.strip, stripping), { walls } = tools.rock || (yield* rock(line, spots));
  const strips = [], holes = [], land = (s, side, o) => line.point(s, side, o, 0, 'land')[1] - line.point(s, side, 0)[1];
  // a wall and its ends: at each end the whole section draws together on one point in the ground, over the thickness of a finger
  const lay = function* (run, name, section, foot, edge) { const { side, from, to } = run, end = (st) => { const p = section(st); return p.map(() => p[foot]); }, cut = function* (a, b, first, last) { const go = alongOf(line, from); return yield* strip(line, a, b, (st) => { const s = go(st.s); return (first && s < a + END / 2) || (last && s > b - END / 2) ? end(st) : section(st); }, { side }); };
    strips.push({ name, mat: 'stone', seen: [0, AFAR], side, parts: fromTop([...yield* cut(from, from + END, true, false), ...yield* strip(line, from + END, to - END, section, { side }), ...yield* cut(to - END, to, false, true)], edge, foot ? -1 : 1) }); };
  const hole = (s, side, out, up, turn) => { const [x, y, z] = line.point(s, side, out, 0, 'level'), [x1, , z1] = line.point(s, side, out + 1, 0, 'level'); holes.push({ x, y: y + line.point(s, side, 0)[1] + up, z, yaw: Math.atan2(z - z1, x1 - x) + turn, tall: 1 }); };
  const drains = function* (run, high, put) { const n = Math.floor((run.to - run.from - 2) / HOLES); for (let i = 0; i <= n; i++) { if (i % 16 === 15) yield 'drain holes'; const s = run.from + 1 + i * HOLES; if (high(s) > 1) put(s); } };

  for (const run of walls) {
    const { side, from, to, top } = run, go = alongOf(line, from), T = (st) => top(go(st.s)), back = (t) => OUT.wall + STONE.lean * t + STONE.thick, face = (t) => [[OUT.wall, -FOOT, 'land'], [OUT.wall + STONE.lean * (t - CAP), t - CAP]];
    yield* lay(run, 'wall', (st) => { const t = T(st), o = OUT.wall + STONE.lean * (t - CAP) - LIP; return [...face(t), [o, t - CAP], [o, t], [back(t), t]]; }, 0, 3);
    // the ground from its top to where the hill comes up through it, or to the land three metres on
    const ground = (st) => { const s = go(st.s), t = T(st), b = back(t), k = Math.min(1, (s - from) / EASE, (to - s) / EASE), reach = OUT.wall + WALL.behind; let o = b + 0.1; while (o < reach && land(s, side, o) < t - 0.05) o += 0.1; const g = Math.min(t - 0.05, land(s, side, o)) - 0.05; return [[b, t - (1 - k) * Math.max(0, t - land(s, side, b) + 0.1)], [o, g]]; };
    strips.push({ name: 'ground over a wall', mat: 'land', seen: [0, AFAR], side, parts: yield* strip(line, from, to, ground, { side }) }, { name: 'wall, far', mat: 'stone', seen: [AFAR, Infinity], side, parts: fromTop(yield* strip(line, from, to, (st) => { const t = T(st); return [[OUT.wall, -DEEP, 'land'], [OUT.wall + STONE.lean * t, t]]; }, { side, every: STEP }), 1) });
    yield* drains(run, top, (s) => { const up = land(s, side, OUT.wall) + 0.3; hole(s, side, OUT.wall + STONE.lean * 0.3, up, Math.PI); });
  }

  if (line.road.kind === 'paved') for (const all of spots.below) {
    const bed = (s) => land(s, all.side, OUT.below), far = STONE.below, high = (s) => Math.max(...[OUT.below, 3, 3.5, 4, far - STONE.thick].map((o) => land(s, all.side, o)));
    for (const run of yield* building(line, all, (s) => (high(s) > bed(s) + 0.2 ? null : bed(s) - land(s, all.side, far) > STONE.drop))) {
      const { side, from, to } = run, go = alongOf(line, from), level = yield* evened(run, high, true), T = (s) => level(s) + 0.1;
      // it leans to the road, so its foot stands further out than its top
      const foot = (s, t) => { let o = far; for (let i = 0; i < 6; i++) o = far + STONE.lean * Math.max(0, t - land(s, side, o) + DEEP); return o; };
      // how much lower the bank lies a little way along, up to the next row
      const dip = (s, o, far) => land(s, side, o) - Math.min(...[-1, -0.5, 0, 0.5, 1].map((k) => land(Math.min(to, Math.max(from, s + k * far)), side, o)));
      yield* lay(run, 'wall below', (st) => { const s = go(st.s), t = T(s), o = foot(s, t); return [[far - STONE.thick, t], [far + LIP, t], [far + LIP, t - CAP], [far + STONE.lean * CAP, t - CAP], [o, -DEEP - dip(s, o, 3), 'land']]; }, 4, 1);
      const ground = (st) => { const s = go(st.s), t = T(s), b = far - STONE.thick, k = Math.min(1, (s - from) / EASE, (to - s) / EASE); let o = b - 0.1; while (o > OUT.below - 0.3 && land(s, side, o) < t - 0.14) o -= 0.1; return [[o, Math.min(land(s, side, o), t - 0.05) - 0.03], [b, t - (1 - k) * Math.max(0, t - land(s, side, b) + 0.1)]]; };
      strips.push({ name: 'ground behind a wall', mat: 'land', seen: [0, AFAR], side, parts: yield* strip(line, from, to, ground, { side }) }, { name: 'wall below, far', mat: 'stone', seen: [AFAR, Infinity], side, parts: fromTop(yield* strip(line, from, to, (st) => { const s = go(st.s), t = T(s); const o = foot(s, t); return [[far, t], [o, -DEEP - dip(s, o, STEP), 'land']]; }, { side, every: STEP }), 0, -1) });
      const tall = (s) => T(s) - land(s, side, foot(s, T(s))); yield* drains(run, tall, (s) => { const t = T(s), h = tall(s) * 0.7; hole(s, side, far + STONE.lean * h, t - h, 0); });
    }
  }
  return { strips, copies: holes.length ? [{ name: 'drain hole', mat: 'steel', tint: 0.8, seen: [0, CLOSE], model: HOLE, at: holes }] : [] };
}

// the end of a drain pipe, looking along +x out of the stone
const HOLE = (() => { const n = 6, r = 0.05, long = 0.05, position = [], normal = [], index = []; for (const x of [-0.05, long]) for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; position.push(x, r * Math.cos(a), r * Math.sin(a)); normal.push(0, Math.cos(a), Math.sin(a)); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; index.push(i, j, n + i, j, n + j, n + i); } for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; position.push(long, r * Math.cos(a), r * Math.sin(a)); normal.push(1, 0, 0); } for (let i = 1; i + 1 < n; i++) index.push(2 * n, 2 * n + i, 2 * n + i + 1);
  return { position: new Float32Array(position), normal: new Float32Array(normal), index: new Uint16Array(index) }; })();
