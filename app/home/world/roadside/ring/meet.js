// app/home/world/roadside/ring/meet.js: THE SOFT DARK WHERE THINGS MEET. At a wall's foot, where the loop goes into its pool, in the corner of its road and its lips and under each
// car, a point sees less of the sky. How much is worked out once, from the shapes themselves, and kept with the mesh as its second number (marble.js aStone, loop.js aFlow).
//
//   solids({ land, foot, frame })     how far a point is from the nearest stone or hedge, m, and how high the ground or the water lies under it
//   openTo(place, arrays, { at })     generator: writes each point's share of the sky into arrays.extra, second number (or the one named by at); a frame may pass between two steps
//   underCar(arrays) -> (p) -> share  what a car in the loop leaves of the sky to a point of the road over it: each piece of its underside by the angle it fills
//   underCarSteps(arrays)             the same as a generator, a few of the car's faces a step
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
export const shareAt = (place, p, n) => share(place, p[0], p[1], p[2], n[0], n[1], n[2]);
// Most points have nothing near them: where the nearest thing is further than twice a step, no way out by that step can meet it, and it is not looked (near() falls by no more than the way
// gone, but where it goes over from the loop's plain sum to its full one, and there by the lip that stands 0.55 m in from the road: OVER). It is asked a million times a car, so no list is made here
const OVER = 0.6;
function share({ near, floor }, px, py, pz, nx, ny, nz) {
  const low = floor(px + nx * 0.35, pz + nz * 0.35), y0 = max(py, low), here = near(px, y0, pz), own = min(0, here), free0 = min(here - OVER, y0 - low); if (free0 >= 2 * REACH[REACH.length - 1]) return 1;
  const up = abs(ny) < 0.9, sx = up ? nz : 0, sy = up ? 0 : nz, sz = up ? -nx : -ny, l = hypot(sx, sy, sz), ax = sx / l, ay = sy / l, az = sz / l, bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax;
  let shut = 0; for (let w = 0; w < WAYS.length; w++) { const [o, i, j, weight] = WAYS[w], gx = nx * o + ax * i + bx * j, gy = ny * o + ay * i + by * j, gz = nz * o + az * i + bz * j;
    for (let q = 0; q < REACH.length; q++) { const h = REACH[q]; if (free0 >= 2 * h) continue; const y = y0 + gy * h, free = h * o; shut += weight / REACH.length * min(1, max(0, free - min(near(px + gx * h, y, pz + gz * h) - own, y - low)) / free); } }
  return max(LEAST, 1 - shut);
}
export function* openTo(place, A, { at = 1, times = false, every = 250 } = {}) {
  const { along: [e, f], across: [g, h] } = place.frame, P = A.position, N = A.normal;
  for (let i = 0, k = 0; i < P.length; i += 3, k++) { const j = k * A.size + at, s = share(place, P[i] * e + P[i + 2] * f, P[i + 1], P[i] * g + P[i + 2] * h, N[i] * e + N[i + 2] * f, N[i + 1], N[i] * g + N[i + 2] * h); A.extra[j] = times ? A.extra[j] * s : s; if (k % every === every - 1) yield; }
  return A;
}

// ---- a car over the loop's road: its underside in squares, each as far from the road as its nearest point ----
const CELL = 0.3, ROW = 65536;   // ROW: a square's number is its place round the loop times this, and its place along the drive
export function underCar(A, frame = frameOf()) { const steps = underCarSteps(A, frame); for (;;) { const s = steps.next(); if (s.done) return s.value; } }
export function* underCarSteps(A, frame = frameOf(), { every = 150 } = {}) {
  const { along: [e, f], across: [g, h] } = frame, P = A.position, I = A.index, of = new Map(), S = [], D = [], U = [];   // of: a square's number -> its row in S, D, U: its middle, and how far from the road
  for (let t = 0, n = 0; t < I.length; t += 3, n++) { const a = 3 * I[t], b = 3 * I[t + 1], c = 3 * I[t + 2], x = P[a], y = P[a + 1], z = P[a + 2], ux = P[b] - x, uy = P[b + 1] - y, uz = P[b + 2] - z, wx = P[c] - x, wy = P[c + 1] - y, wz = P[c + 2] - z, m = Math.ceil(max(hypot(ux, uy, uz), hypot(wx, wy, wz), hypot(ux - wx, uy - wy, uz - wz)) / (0.7 * CELL));   // the whole face, not its corners alone
    for (let i = 0; i <= m; i++) for (let j = 0; i + j <= m; j++) { const X = x + (ux * i + wx * j) / m, Z = z + (uz * i + wz * j) / m, v = X * g + Z * h, q = y + (uy * i + wy * j) / m - RING.up, s = Math.floor(atan2(q, v) * RING.r / CELL), d = Math.floor((X * e + Z * f - PLAN.at) / CELL), up = RING.r - hypot(v, q), k = s * ROW + d, at = of.get(k);
      if (at === undefined) { of.set(k, S.length); S.push((s + 0.5) * CELL); D.push((d + 0.5) * CELL); U.push(max(up, 0.12)); } else if (up < U[at]) U[at] = max(up, 0.12); }
    if (n % every === every - 1) yield; }
  let s0 = Infinity, s1 = -Infinity, d0 = Infinity, d1 = -Infinity; for (let i = 0; i < S.length; i++) { s0 = min(s0, S[i]); s1 = max(s1, S[i]); d0 = min(d0, D[i]); d1 = max(d1, D[i]); }
  return (Q, i) => { const X = Q[i], Z = Q[i + 2], v = X * g + Z * h, s = atan2(Q[i + 1] - RING.up, v) * RING.r, d = X * e + Z * f - PLAN.at; if (s < s0 - 3 || s > s1 + 3 || d < d0 - 3 || d > d1 + 3) return 1;
    let shut = 0; for (let k = 0; k < S.length; k++) { const a = S[k] - s, b = D[k] - d, q = U[k] * U[k], w = q + a * a + b * b; shut += q * CELL * CELL / (PI * w * w); } return max(LEAST, 1 - min(1, shut)); };
}

// ---- for the road, the kerbs and the ground: outside the walls, and under the loop, which fills a share of the sky over the drive ----
export function dimOn(P) {
  const { float, vec2, length } = TSL, q = local(P), a = q.z.abs(), c = length(q.xz), { r, wall, step, long: L } = PLAN, R = r + wall + step, end = sqrt((r + wall) ** 2 - HALF ** 2), mid = (L.from + L.to) / 2 - PLAN.at, half = (L.to - L.from) / 2 + L.wall;
  const out = (x, y) => length(vec2(x.max(0), y.max(0))), far = out(float(HALF - THICK).sub(a), q.x.abs().sub(end)).min(out(c.sub(R), float(HALF - THICK).sub(a))).min(out(float((L.v1 + L.wall - L.v0 + L.ledge) / -2).add(a.sub((L.v0 - L.ledge + L.v1 + L.wall) / 2).abs()), q.x.sub(mid).abs().sub(half)));
  const foot = float(1).sub(TSL.exp(far.mul(-1 / 0.42)).mul(0.58)), g = (t) => t.div(TSL.sqrt(t.mul(t).add(27 * 27))), over = float(1).sub(g(q.x.add(EDGE.wide)).sub(g(q.x.sub(EDGE.wide))).mul(0.5).mul(TSL.smoothstep(24, 12, a)));
  return TSL.mix(foot.mul(over), float(1), TSL.smoothstep(150, 170, q.x.abs().max(a.mul(3))));
}
