// app/home/world/roadside/broken.js: THE BROKEN ROCK BESIDE A ROAD THAT WAS CUT THROUGH IT. For a road with rough: true, whose places rough.js shares out; the form it
// hands on is told in rail.js. All of it but the lookout's wall is mat 'land', so it wears the hill's own rock and sand and is drawn with the ground laid behind the walls.
//
//   make(line, spots, tools)  { strips, copies }
//     the hill's rock comes down to the ditch, near round a nose and far in a bay, broken along its joints      the outer rock left standing at the drop
//     stones: what has come to rest in the bays, the rows of blocks in a rail's place, the lookout's few big ones      the lookout: a low wall at the drop, ground worn by tyres
// A piece may carry `cover`, four bytes a point as the land's own has: how pale, how dark with wear.
import { stripping, inSteps, whole } from './lay.js';
import { RAIL } from './place.js';
import { rock, fromTop } from './wall.js';
import { dice, noise, seedOf, hollow, MOUTH, TAIL } from './rough.js';
import { rockShape } from '../hub/garden_wild_grow.js';
import { rng } from '../outside/scatter.js';

const STEP = 0.95, FAR = 6, AFAR = 400, JOINT = 2.3, NEAR = 1.05, BAY = 4.5, TALL = 3.3, ROOM = 2.3, WALL = 0.72, THICK = 0.5, KNEE = 0.5;   // m: between two rows of rock, near and from afar; far from here; from joint to joint; the rock's foot from the tar at the nearest and in a bay; its cut face at the tallest; how far it keeps from a lamp; the lookout's wall, its height and its top across; what guards a drop is never lower than this over the road's edge
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// rows of points to flat faces: rock breaks along planes, so no two faces share a normal. rows: [{ s, v: [m across], p: [[x, y, z]] }], as many points in each. In steps, as all here is
function* facing(rows, side) {
  const m = rows[0].p.length, n = (rows.length - 1) * (m - 1) * 6, position = new Float32Array(3 * n), normal = new Float32Array(3 * n), sv = new Float32Array(2 * n); let o = 0;
  const tri = (...t) => { const [a, b, c] = t.map((q) => q[0]), u = b.map((e, k) => e - a[k]), w = c.map((e, k) => e - a[k]), N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...N) || 1; for (const [p, s, v] of t) { position.set(p, 3 * o); normal.set(N.map((e) => e / l), 3 * o); sv.set([s, v], 2 * o); o++; } };
  for (let i = 0; i + 1 < rows.length; i++) { if (i % 12 === 11) yield 'the rock\'s faces'; for (let q = 0; q + 1 < m; q++) { const P = (r, k) => [rows[r].p[k], rows[r].s, rows[r].v[k]], a = P(i, q), b = P(i, q + 1), c = P(i + 1, q), d = P(i + 1, q + 1); if (side > 0) { tri(a, b, c); tri(b, d, c); } else { tri(a, c, b); tri(b, c, d); } } }
  return { position, normal, sv, index: Uint32Array.from({ length: n }, (_, i) => i) };
}

export const make = (...a) => whole(making(...a));
export function* making(line, spots, tools = {}) {
  const strips = []; if (!line.road.rough) return { strips, copies: [] };
  const { length: L, half } = line, seed = seedOf(line.road), d = dice(seed + 1), R = rng(seed + 2), wide = noise(seed + 3), mid = noise(seed + 4), small = noise(seed + 6), { walls } = tools.rock || (yield* rock(line, spots)), strip = inSteps(tools.strip, stripping);
  const K = (side) => (side < 0 ? 1 : 0), ground = (s, side, o) => line.ground(s, side * (half + o)) - line.point(s, side, 0)[1], most = (s, side) => { const q = line.at(s); return Math.min(22, q.reach[K(side)] - 0.4, q.clear[K(side)] - 2); };
  const stands = [...spots.lamps, ...spots.boards, ...spots.signs], clear = (s, side, o) => stands.reduce((a, l) => (l.side === side && Math.abs(l.s - s) < 3 ? Math.max(a, o + (ROOM - o) * (1 - ss(1.2, 3, Math.abs(l.s - s)))) : a), o);
  const joint = (s, n) => d(Math.floor(s / JOINT + 0.9 * small(s / 5)), n) - 0.5;
  const put = function* (name, rows, side, far) { if (rows.length > 1) strips.push({ name: far ? `${name}, far` : name, mat: 'land', seen: far ? [AFAR, Infinity] : [0, AFAR], side, parts: [yield* facing(rows, side)] }); };
  const row = (s, side, sec) => { const top = most(s, side), q = sec.map(([o, up]) => [Math.min(o, top), up]); return { s, v: q.map(([o]) => side * (half + o)), p: q.map(([o, up]) => line.point(s, side, o, up)) }; };
  const along = (a, b, step) => { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };
  // rock at a hill's foot is no taller than its hill: over a level top it would run out behind as a loose slab, and its open end stand in the air. Where it does not come to the hill within some metres it is
  // let down to what the hill has near the tar, but never lower than `least`. -> [its height, how far it was let down, 0 to 1]
  const letDown = (s, side, o, h, least) => { const top = most(s, side), from = o; let y = h + 0.95, hill = 0; while (o < top && ground(s, side, o) < y) { o += 0.5; y += 0.17; } const far = ss(5, 14, o - from); if (!far) return [h, 0]; for (let q = 1.5; q < 12; q += 3) hill = Math.max(hill, ground(s, side, q)); return [h - far * Math.max(0, h - Math.max(least, 0.35, hill - 0.2)), far]; };

  // ---- uphill. near: 1 where the rock was cut close by the tar, round a nose; 0 in a bay. Where a wall ends the rock stands over that end, so the wall runs into it
  const nearAt = (s, side) => Math.min(1, Math.max(0, 0.52 - 0.42 * hollow(line, s, side) + 1.5 * (wide(s / 23 + 50 * side) - 0.5) + 0.5 * (mid(s / 8) - 0.5)));
  const toeAt = (s, side) => clear(s, side, BAY - (BAY - NEAR) * nearAt(s, side) + 0.55 * joint(s, 1)), bays = [];
  const bedded = line.road.rock && line.road.rock.beds;   // the land's own rock stands there already: a second face over it would cross it at a flat angle, and lie on it in pale sheets
  for (const run of spots.banks) { if (bedded) { if (run.to - run.from > 6) bays.push([run.from, run.to, run.side]); continue; } const { side } = run, held = walls.filter((w) => w.side === side && w.to > run.from && w.from < run.to).sort((a, b) => a.from - b.from), open = []; let at = run.from; for (const w of held) { if (w.from + 2.5 - at > 6) open.push([at, w.from + 2.5, at > run.from, true]); at = w.to - 2.5; } if (run.to - at > 6) open.push([at, run.to, at > run.from, false]);
    for (const [a, b, wallA, wallB] of open) { yield 'the rock beside a road'; bays.push([a, b, side]);
      const sec = (s) => { const end = Math.min(wallA ? 1 : ss(0, 9, s - a), wallB ? 1 : ss(0, 9, b - s)), by = Math.max(wallA ? 1 - ss(3, 9, s - a) : 0, wallB ? 1 - ss(3, 9, b - s) : 0), w = by > 0 ? held.reduce((t, q) => (Math.min(Math.abs(q.from - s), Math.abs(q.to - s)) < 10 ? Math.max(t, q.top(Math.min(q.to, Math.max(q.from, s)))) : t), 0) : 0;
        const near = nearAt(s, side), toe = toeAt(s, side) + (clear(s, side, 1.15) - toeAt(s, side)) * by, h0 = 0.35 + TALL * near * (0.45 + 0.75 * mid(s / 11 + 30)) + 0.9 * joint(s, 2), [h, low] = letDown(s, side, toe + 3, Math.max(0.15, (h0 + (Math.max(h0, w + 0.45) - h0) * by) * end), by > 0 ? w + 0.15 : 0), k = 0.4 + 0.3 * (joint(s, 3) + 0.5), a1 = 0.12 + 0.1 * h * (0.6 + joint(s, 4)), a2 = a1 + 0.1 + 0.55 * Math.max(0, joint(s, 5)) * Math.min(1, h), a3 = a2 + 0.1 + 0.16 * h * (0.7 + joint(s, 6));
        const back = [toe + a3 + 1 + 0.7 * joint(s, 7), h + (0.4 + 0.5 * joint(s, 8) * Math.min(1, h)) * (1 - 0.7 * low)], over = [back[0] + 1.6, back[1] + (0.55 + 0.5 * joint(s, 9)) * (1 - 0.7 * low)]; let o = over[0], y = over[1]; const top = most(s, side); while (o < top && ground(s, side, o) < y) { o += 0.5; y += 0.17; } if (o >= top) o = Math.min(top, over[0] + 3.5);   // no hill behind it: its own back slope
        return [[toe, -0.7], [toe + a1, k * h], [toe + a2, k * h + 0.9 * (a2 - a1)], [toe + a2 + 0.35 * (a3 - a2) + 0.12 * joint(s + 1.1, 10), k * h + (h - k * h) * 0.55], [toe + a3, h], back, over, [o + 0.4, ground(s, side, Math.min(o + 0.4, top)) - 0.3]]; };
      const rows = []; for (const s of along(a, b, STEP)) { if (rows.length % 8 === 7) yield 'the rock beside a road'; rows.push(row(s, side, sec(s))); } yield* put('broken rock', rows, side); const far = []; for (const s of along(a, b, FAR)) { if (far.length % 8 === 7) yield 'the rock beside a road'; const q = sec(s); far.push(row(s, side, [q[0], q[4], q[7]])); } yield* put('broken rock', far, side, true); } }   // from afar its foot, its crest and where it comes to the hill

  // ---- downhill: rock left standing, a knee to a chest high, with breaks in it, down over the bed's edge to the slope
  for (const { side, from, to } of spots.lips) { yield 'the rock at a drop'; const a = Math.max(0, from - 2), b = Math.min(L, to + 2);
    const sec = (s) => { const end = Math.min(ss(0, 3.5, s - a), ss(0, 3.5, b - s)), body = Math.max(0, wide(s / 9 + 7) * 1.5 - 0.32), h = Math.max(KNEE, 0.2 + 1.05 * Math.min(1, body) + 0.5 * joint(s, 11)) * end - 0.35 * (1 - end), toe = clear(s, side, NEAR + 0.95 * mid(s / 7 + 60) + 0.4 * joint(s, 12)), w = 0.7 + 1.5 * wide(s / 13 + 21) + 0.5 * joint(s, 13), out = toe + w + 2.4 + 1.2 * mid(s / 6), g = ground(s, side, Math.min(out, most(s, side)));
      return [[toe, -0.7], [toe + 0.14 + 0.1 * joint(s, 14), 0.62 * h - 0.05], [toe + 0.42 + 0.2 * joint(s, 15), h], [toe + 0.42 + w, h * (0.8 + 0.3 * joint(s, 16)) - 0.05], [toe + w + 1.1, Math.max(g, -0.3) + 0.3 * h], [out, g - 0.3]]; };
    const rows = []; for (const s of along(a, b, STEP)) { if (rows.length % 16 === 15) yield 'the rock at a drop'; rows.push(row(s, side, sec(s))); } yield* put('rock at the drop', rows, side); const far = []; for (const s of along(a, b, FAR)) { if (far.length % 8 === 7) yield 'the rock at a drop'; const q = sec(s); far.push(row(s, side, [q[0], q[2], q[5]])); } yield* put('rock at the drop', far, side, true); }

  for (const { side, from, to } of [...spots.rails, ...spots.rows]) { yield 'the rubble at a drop'; const sec = (s) => { const end = Math.min(ss(0, 4, s - from), ss(0, 4, to - s)), body = Math.max(0, 1.7 * wide(s / 10 + 33) - 0.45), h = (0.62 * Math.min(1, body) + 0.3 * joint(s, 21)) * end - 0.3 * (1 - end), toe = clear(s, side, 1.75 + 2.1 * mid(s / 9 + 12) + 0.5 * joint(s, 22)), out = Math.max(toe + 2, 5.4 + 1.4 * mid(s / 6 + 5)), g = ground(s, side, Math.min(out, most(s, side)));
      return [[toe, -0.6], [toe + 0.3, 0.75 * h - 0.06], [toe + 0.8 + 0.4 * joint(s, 23), h], [toe + 0.6 * (out - toe) + 0.3, 0.6 * h + 0.35 * Math.max(-1, g) + 0.2 * joint(s, 24)], [out, g - 0.3]]; };
    const rows = []; for (const s of along(from, to, 1.3)) { if (rows.length % 16 === 15) yield 'the rubble at a drop'; rows.push(row(s, side, sec(s))); } yield* put('rubble at the drop', rows, side); }

  // ---- stones, from the desert's own: a few shapes, each set down turned and sized
  const shapes = [], parts = []; yield 'the stones\' shapes'; for (const detail of [0, 1, 2]) { shapes.push(Array.from({ length: 5 }, () => rockShape(R, detail).toNonIndexed().attributes.position.array)); yield 'the stones\' shapes'; }
  const lay = (x, y, z, [w, h, dep], yaw, s, v) => { const A = shapes[Math.max(w, dep) > 1.6 ? 2 : Math.max(w, dep) > 0.45 ? 1 : 0][Math.floor(R() * 5)], c = Math.cos(yaw), e = Math.sin(yaw), n = A.length / 3, position = new Float32Array(3 * n), normal = new Float32Array(3 * n), sv = new Float32Array(2 * n);
    for (let i = 0; i < n; i++) { const a = A[3 * i] * w, b = A[3 * i + 2] * dep; position[3 * i] = x + a * c + b * e; position[3 * i + 1] = y + A[3 * i + 1] * h; position[3 * i + 2] = z - a * e + b * c; sv[2 * i] = s; sv[2 * i + 1] = v; }
    for (let i = 0; i < 3 * n; i += 9) { const P = position, u = [P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]], q = [P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]], N = [u[1] * q[2] - u[2] * q[1], u[2] * q[0] - u[0] * q[2], u[0] * q[1] - u[1] * q[0]], l = Math.hypot(...N) || 1; for (let k = 0; k < 9; k++) normal[i + k] = N[k % 3] / l; }
    parts.push({ position, normal, sv, index: Uint32Array.from({ length: n }, (_, i) => i) }); };
  const stone = (s, side, o, size, turned = R() * 6.3) => { if (s < 0 || s > L || o > most(s, side)) return; const [x, y, z] = line.point(s, side, o, 0, 'land'), k = Array.isArray(size) ? size : [size * (0.8 + 0.5 * R()), size * (0.55 + 0.35 * R()), size * (0.75 + 0.45 * R())]; lay(x, y - 0.03, z, k, turned, s, side * (half + o)); };
  const sizes = () => 0.14 + 0.75 * R() ** 3.2;   // many small, few large
  let tried = 0;   // a frame is handed back by the places tried, not by the stones laid: where few fall, many places pass between two
  for (const [a, b, side] of bays) for (let s = a + 1; s < b - 1; s += 0.9) { if (++tried % 4 === 0) yield 'stones in a bay'; const room = toeAt(s, side), full = ss(1.7, 4, room); if (R() < 0.75 * full) { const z = sizes(); stone(s + R(), side, Math.max(0.55 + z / 2, room - (room - 0.6) * R() ** 2.4), z); } if (R() < 0.05) stone(s, side, room + 3 + 4 * R(), 0.7 + 1.1 * R()); }
  const guard = [...spots.rails, ...spots.rows]; for (const { side, from, to } of guard) for (let s = from; s < to; s += 1.1) { if (++tried % 16 === 0) yield 'stones at a drop'; if (R() < 0.42 * wide(s / 12 + 80)) stone(s, side, 1.3 + 4.2 * R(), sizes()); if (R() < 0.05) stone(s, side, 2.6 + 2.6 * R(), 0.8 + 0.8 * R()); }
  // a row of blocks. One is missing here and there, but never where the land falls: the gap is wide enough for a car. Nor may the row stop short of the rail that goes on from it
  const block = (s, side, r) => { const q = line.at(s), o = 0.95 + 0.22 * r(), low = Math.max(0, -ground(s, side, o)); stone(s, side, o, [1.15 + 0.35 * r(), 0.62 + 0.22 * r() + low, 0.62 + 0.15 * r()], Math.atan2(-q.t[1], q.t[0]) + 0.3 * (r() - 0.5)); }, falls = (s, side) => line.at(s).drop[K(side)][1] > RAIL.fall, even = () => 0.5;
  for (const { side, from, to } of spots.rows) { let last = from; for (let s = from + 1.2; s < to - 0.8; s += 2.2 + 0.7 * R()) { if (++tried % 8 === 0) yield 'a row of blocks'; if (R() < 0.08 && s > from + 3 && s < to - 4) { if (falls(s, side)) { block(s, side, even); last = s; } continue; } block(s, side, R); last = s; } if (to - last > 1.8 && falls(to, side)) block(to - 0.6, side, even); }

  // ---- the lookout: a low wall along the drop with a big block at each end, a few more where the ground runs out, and the ground worn dark where cars turn in
  if (spots.stop) { yield 'the lookout'; const { side, from, to } = spots.stop, a = from + MOUTH, b = to - TAIL, raw = along(a, b, 2).map((s) => { let o = 2; while (o < 18 && ground(s, side, o + 0.5) > -0.75) o += 0.5; return o - 0.4; }), n = raw.length, round = (i) => [Math.max(0, i - 4), Math.min(n, i + 5)], least = raw.map((_, i) => Math.min(...raw.slice(...round(i)))), even = raw.map((_, i) => { const near = least.slice(...round(i)); return near.reduce((p, q) => p + q, 0) / near.length; });   // evened along the road, but nowhere past the brink
    yield 'the lookout'; const read = (A, s) => { const u = Math.min(n - 1.0001, Math.max(0, (s - a) / (b - a) * (n - 1))), i = Math.floor(u); return A[i] + (A[i + 1] - A[i]) * (u - i); }, edge = (s) => read(even, s), foot = along(a, b, 2).map((s) => ground(s, side, edge(s))), level = foot.map((_, i) => { let t = 0, c = 0; for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) { t += foot[j]; c++; } return t / c; });
    yield 'the lookout'; const section = (st) => { const o = edge(st.s), t = read(level, st.s) + WALL + 0.1 * (small(st.s / 1.7) - 0.5); return [[o, -0.4, 'land'], [o + 0.04, t], [o + THICK, t], [o + THICK + 0.05, -1.2, 'land']]; };
    strips.push({ name: 'the lookout\'s wall', mat: 'stone', seen: [0, AFAR], side, parts: fromTop(yield* strip(line, a, b, section, { side }), 1) }, { name: 'the lookout\'s wall, far', mat: 'stone', seen: [AFAR, Infinity], side, parts: fromTop(yield* strip(line, a, b, section, { side, every: FAR }), 1) });
    // where the ground gives way before the wall begins, for the two that stand where cars turn in
    const brink = (s) => { let o = 1.2; while (o < 18 && ground(s, side, o + 0.5) > -0.75) o += 0.5; return o - 0.2; };
    for (const [s, o, z] of [[a - 6.6, brink(a - 6.6), 1.35], [a - 9.4, brink(a - 9.4), 1.6], [a - 0.6, edge(a) + 0.2, 1.7], [a - 3.4, edge(a) - 0.6, 1.1], [b + 0.8, edge(b) + 0.1, 1.9], [b + 4, edge(b) + 0.6, 1.25], [b + 9, edge(b) + 0.9, 1.6], [b + 15, edge(b) + 0.4, 1.35], [(a + b) / 2 + 9, edge((a + b) / 2) - 1.4, 1.2], [a + 13, edge(a + 13) - 1.5, 1.8], [a + 15.6, edge(a + 15) - 1.1, 1.15], [a + 12, edge(a + 12) - 2.9, 0.8]]) stone(s, side, o, [z * 1.15, z * 0.72, z]);
    for (let s = from; s < to; s += 1.6) { if (R() < 0.5) stone(s, -side, 2 + 8 * Math.sqrt(R()), sizes()); if (R() < 0.12) stone(s, -side, 4.5 + 6 * R(), 0.9 + 1.5 * R()); if (R() < 0.75) stone(s, side, Math.max(1, edge(s) * (0.55 + 0.45 * R())), 0.1 + 0.2 * R()); }
    const rows = [], worn = [], wide1 = along(from - 8, to, 1.2), W = 14; for (const s of wide1) { if (rows.length % 16 === 15) yield 'the lookout'; const cols = Array.from({ length: W }, (_, i) => i / (W - 1) * Math.max(3, edge(s) - 0.5)); rows.push({ s, v: cols.map((o) => side * (half + o)), p: cols.map((o) => line.point(s, side, o, 0.05, 'land')) });
      worn.push(cols.map((o) => { const reach = 7.5 * ss(from - 8, from + 14, s) * ss(to, to - 16, s) + 2.6 * (mid(s / 5) - 0.5), arc = Math.abs(((s - from) * 0.33 + o * 1.1 + 1.6 * wide(s / 15)) % 7 - 3.5); return Math.max(0, Math.min(1, ss(reach + 1.6, reach - 2.4, o) * (0.62 + 0.5 * small(s * 0.8 + o * 3.1)) + 0.34 * ss(0.9, 0.3, arc) * ss(11, 7, o))); })); }
    const m = yield* facing(rows, side), cover = new Uint8Array(4 * m.position.length / 3); let q = 0; for (let i = 0; i + 1 < rows.length; i++) for (let c = 0; c + 1 < W; c++) { const A = worn[i][c], B = worn[i][c + 1], C = worn[i + 1][c], D = worn[i + 1][c + 1]; for (const w of side > 0 ? [A, B, C, B, D, C] : [A, C, B, B, C, D]) { cover[4 * q + 1] = Math.round(255 * w); q++; } } m.cover = cover;
    strips.push({ name: 'worn ground', mat: 'land', seen: [0, AFAR], side, parts: [m] }); }
  if (parts.length) strips.push({ name: 'stones', mat: 'land', level: 'close', seen: [0, 200], side: 0, parts });
  return { strips, copies: [] };
}
