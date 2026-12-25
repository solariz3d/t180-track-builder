// app/home/world/roadside/ring/meet.js: THE SOFT DARK WHERE THINGS MEET. At a wall's foot, where the loop goes into its pool, in the corner of its road and its lips and under each
// car, a point sees less of the sky. How much is worked out once, from the shapes themselves, and kept with the mesh as its second number (marble.js aStone, loop.js aFlow).
//
//   solids({ land, foot, frame })     how far a point is from the nearest stone or hedge, m, and how high the ground or the water lies under it
//   openTo(place, arrays, { at })     generator: writes each point's share of the sky into arrays.extra, second number (or the one named by at); a frame may pass between two steps
//   underCar(arrays) -> (p) -> share  what a car in the loop leaves of the sky to a point of the road over it: each piece of its underside by the angle it fills
//   dimOn(P)                          TSL, the same for what has no points of its own to keep it: the road, the sand and the kerbs beside the walls, and under the loop
//
// It goes by the sky alone: the sun has its own shadow. Pure but for dimOn.
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { DRIVE } from '../../outside/network.js';
import { RING, EDGE, LEVEL, frameOf, local } from './marble.js';
import { PLAN } from './pools.js';
import { KEEP } from './beds.js';

const { hypot, max, min, abs, sin, cos, atan2, PI, sqrt } = Math, HALF = DRIVE.fountain.half, THICK = 0.9, HEDGE = { half: 0.45, top: 0.8, from: 246.5 };
const REACH = [0.12, 0.3, 0.7, 1.5], LEAST = 0.22;   // m: how far out it is looked, each step with the same weight; and the least that is left: some light comes back from the stone itself
// the ways it is looked: a turn round the point's own direction at two tilts, and straight out. [out, one side, other side, weight]
const WAYS = [[1, 0, 0, 0.16], ...[0, 1, 2, 3].map((k) => [cos(0.62), sin(0.62) * cos(k * PI / 2), sin(0.62) * sin(k * PI / 2), 0.13]), ...[0, 1, 2, 3].map((k) => [cos(1.12), sin(1.12) * cos((k + 0.5) * PI / 2), sin(1.12) * sin((k + 0.5) * PI / 2), 0.08])];
const box = (a, b) => (a > 0 && b > 0 ? hypot(a, b) : max(a, b)), slab = (x, a, b) => max(a - x, x - b);

export function solids({ land = null, foot = null, frame = frameOf() } = {}) {
  const { at, r, wall, step, long: L } = PLAN, R = r + wall, end = sqrt(R * R - HALF * HALF), w = L.wall;
  const loop = (x, y, v) => { const q = hypot(v, y - RING.up), a = abs(x); if (q < RING.r - 2.5 || q > RING.back + 2.5) return max(RING.r - q, q - RING.back); const out = RING.out + (RING.back - RING.out) * cos(PI * min(a, EDGE.d) / (2 * EDGE.d)) ** 2; return min(box(slab(q, RING.r, out), a - EDGE.d), hypot(q - EDGE.r, a - EDGE.d) - EDGE.tube); };
  const walls = (d, y, v) => { const x = d - at, a = abs(v), c = hypot(x, v); let n = box(max(slab(a, HALF - THICK, HALF), abs(x) - end), y - LEVEL.wall);
    n = min(n, box(max(slab(c, r, R), HALF - a), y - LEVEL.wall), box(max(slab(c, R, R + step), HALF - a), y - 0.5));
    if (d > L.from - 4 && d < L.to + 4) { const along = slab(d, L.from - w, L.to + w), top = y - LEVEL.low; n = min(n, box(max(slab(a, L.v0 - L.ledge, L.v0), along), top), box(max(slab(a, L.v1, L.v1 + w), along), top), box(max(slab(a, L.v0 - L.ledge, L.v1 + w), min(slab(d, L.from - w, L.from), slab(d, L.to, L.to + w))), top));
      n = min(n, box(max(slab(a, KEEP.bed[0] - HEDGE.half, KEEP.bed[0] + HEDGE.half), slab(d, HEDGE.from, KEEP.to)), y - HEDGE.top)); }
    return n; };
  const hub = (d, y, v) => { if (!foot) return 9; const c = hypot(d, v), open = (foot.gap - abs(atan2(v, d))) * c - foot.wall; return box(max(min(slab(c, foot.r0 - foot.wall, foot.r0), slab(c, foot.r1, foot.r1 + foot.wall)), open), y - 0.55); };
  const near = (d, y, v) => (d < 120 ? hub(d, y, v) : min(loop(d - at, y, v), walls(d, y, v)));
  const floor = (d, v) => { const a = abs(v), c = hypot(d - at, v), h = hypot(d, v); if (c < r && a > HALF) return LEVEL.water; if (a > L.v0 && a < L.v1 && d > L.from && d < L.to) return LEVEL.water; if (foot && h > foot.r0 && h < foot.r1 && abs(atan2(v, d)) > foot.gap) return LEVEL.water;
    if (a < HALF && d > 60) return LEVEL.road; if (!land) return 0; const [x, , z] = frame.place([d, 0, v]); return land.at(x, z); };
  return { near, floor, frame };
}
/** the share of the sky, 0 to 1, that is left to a point of a face: p and n in the drive's own frame [out from the hub, up, across] */
export function shareAt({ near, floor }, p, n) {
  const low = floor(p[0] + n[0] * 0.35, p[2] + n[2] * 0.35), y0 = max(p[1], low), own = min(0, near(p[0], y0, p[2])), s = abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [0, n[2], -n[1]], l = hypot(...s), a = s.map((x) => x / l), b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
  let shut = 0; for (const [o, i, j, weight] of WAYS) { const g = [0, 1, 2].map((k) => n[k] * o + a[k] * i + b[k] * j);
    for (const h of REACH) { const y = y0 + g[1] * h, free = h * o; shut += weight / REACH.length * min(1, max(0, free - min(near(p[0] + g[0] * h, y, p[2] + g[2] * h) - own, y - low)) / free); } }
  return max(LEAST, 1 - shut);
}
export function* openTo(place, A, { at = 1, times = false, every = 250 } = {}) {
  const { along: [e, f], across: [g, h] } = place.frame, P = A.position, N = A.normal;
  for (let i = 0, k = 0; i < P.length; i += 3, k++) { const j = k * A.size + at, s = shareAt(place, [P[i] * e + P[i + 2] * f, P[i + 1], P[i] * g + P[i + 2] * h], [N[i] * e + N[i + 2] * f, N[i + 1], N[i] * g + N[i + 2] * h]); A.extra[j] = times ? A.extra[j] * s : s; if (k % every === every - 1) yield; }
  return A;
}

// ---- a car over the loop's road: its underside in squares, each as far from the road as its nearest point ----
const CELL = 0.3;
export function underCar(A, frame = frameOf()) {
  const at = new Map(), { along: [e, f], across: [g, h] } = frame, round = (P, i = 0) => { const d = P[i] * e + P[i + 2] * f - PLAN.at, v = P[i] * g + P[i + 2] * h, y = P[i + 1] - RING.up; return [Math.atan2(y, v) * RING.r, d, RING.r - hypot(v, y)]; };
  const put = (p) => { const [s, d, up] = round(p), k = `${Math.floor(s / CELL)},${Math.floor(d / CELL)}`, was = at.get(k); if (was === undefined || up < was) at.set(k, max(up, 0.12)); };
  for (let t = 0; t < A.index.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => { const i = 3 * A.index[t + k]; return [A.position[i], A.position[i + 1], A.position[i + 2]]; }), u = b.map((x, k) => x - a[k]), w = c.map((x, k) => x - a[k]), m = Math.ceil(max(hypot(...u), hypot(...w), hypot(...u.map((x, k) => x - w[k]))) / (0.7 * CELL));   // the whole face, not its corners alone
    for (let i = 0; i <= m; i++) for (let j = 0; i + j <= m; j++) put(a.map((x, k) => x + (u[k] * i + w[k] * j) / m)); }
  const cells = [...at].map(([k, up]) => [...k.split(',').map((x) => (+x + 0.5) * CELL), up]); let lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; for (const c of cells) for (const k of [0, 1]) { lo[k] = min(lo[k], c[k]); hi[k] = max(hi[k], c[k]); }
  return (P, i) => { const [s, d] = round(P, i); if (s < lo[0] - 3 || s > hi[0] + 3 || d < lo[1] - 3 || d > hi[1] + 3) return 1; let shut = 0; for (const [a, b, up] of cells) { const q = up * up, w = q + (a - s) ** 2 + (b - d) ** 2; shut += q * CELL * CELL / (PI * w * w); } return max(LEAST, 1 - min(1, shut)); };
}

// ---- for the road, the kerbs and the ground: outside the walls, and under the loop, which fills a share of the sky over the drive ----
export function dimOn(P) {
  const { float, vec2, length } = TSL, q = local(P), a = q.z.abs(), c = length(q.xz), { r, wall, step, long: L } = PLAN, R = r + wall + step, end = sqrt((r + wall) ** 2 - HALF ** 2), mid = (L.from + L.to) / 2 - PLAN.at, half = (L.to - L.from) / 2 + L.wall;
  const out = (x, y) => length(vec2(x.max(0), y.max(0))), far = out(float(HALF - THICK).sub(a), q.x.abs().sub(end)).min(out(c.sub(R), float(HALF - THICK).sub(a))).min(out(float((L.v1 + L.wall - L.v0 + L.ledge) / -2).add(a.sub((L.v0 - L.ledge + L.v1 + L.wall) / 2).abs()), q.x.sub(mid).abs().sub(half)));
  const foot = float(1).sub(TSL.exp(far.mul(-1 / 0.42)).mul(0.58)), g = (t) => t.div(TSL.sqrt(t.mul(t).add(27 * 27))), over = float(1).sub(g(q.x.add(EDGE.wide)).sub(g(q.x.sub(EDGE.wide))).mul(0.5).mul(TSL.smoothstep(24, 12, a)));
  return TSL.mix(foot.mul(over), float(1), TSL.smoothstep(150, 170, q.x.abs().max(a.mul(3))));
}
