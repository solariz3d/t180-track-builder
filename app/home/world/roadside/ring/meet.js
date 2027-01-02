// app/home/world/roadside/ring/meet.js: THE SOFT DARK WHERE THINGS MEET. At a wall's foot, where the loop goes into its pool, and in the corner of its road and its
// lips, a point sees less of the sky (under a car: under.js). How much is worked out once, from the shapes themselves, and kept with the mesh as its second number (marble.js aStone, loop.js aFlow).
//
//   solids({ land, foot, frame })     how far a point is from the nearest stone, m, and how high the ground or the water lies under it
//   openTo(place, arrays, { at })     generator: writes each point's share of the sky into arrays.extra, second number (or the one named by at); a frame may pass between two steps
//   dimOn(P)                          TSL, the same for what has no points of its own to keep it: the road, the sand and the kerbs beside the walls, and under the loop
//
// It goes by the sky alone: the sun has its own shadow. Pure but for dimOn.
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { DRIVE } from '../../outside/network.js';
import { RING, EDGE, LEVEL, frameOf, local } from './marble.js';
import { PLAN } from './pools.js';

const { hypot, max, min, abs, sin, cos, atan2, PI, sqrt } = Math, HALF = DRIVE.fountain.half, THICK = 0.9;
const REACH = [0.12, 0.3, 0.7, 1.5], LEAST = 0.22;   // m: how far out it is looked, each step with the same weight; and the least that is left: some light comes back from the stone itself
// the ways it is looked: a turn round the point's own direction at two tilts, and straight out. [out, one side, other side, weight]
const WAYS = [[1, 0, 0, 0.16], ...[0, 1, 2, 3].map((k) => [cos(0.62), sin(0.62) * cos(k * PI / 2), sin(0.62) * sin(k * PI / 2), 0.13]), ...[0, 1, 2, 3].map((k) => [cos(1.12), sin(1.12) * cos((k + 0.5) * PI / 2), sin(1.12) * sin((k + 0.5) * PI / 2), 0.08])];
const box = (a, b) => (a > 0 && b > 0 ? hypot(a, b) : max(a, b)), slab = (x, a, b) => max(a - x, x - b);

export function solids({ land = null, foot = null, frame = frameOf() } = {}) {
  const { at, r, wall, step, long: L } = PLAN, R = r + wall, end = sqrt(R * R - HALF * HALF), w = L.wall;
  const loop = (x, y, v) => { const q = hypot(v, y - RING.up), a = abs(x); if (q < RING.r - 2.5 || q > RING.back + 2.5) return max(RING.r - q, q - RING.back); const out = RING.out + (RING.back - RING.out) * cos(PI * min(a, EDGE.d) / (2 * EDGE.d)) ** 2; return min(box(slab(q, RING.r, out), a - EDGE.d), hypot(q - EDGE.r, a - EDGE.d) - EDGE.tube); };
  const walls = (d, y, v) => { const x = d - at, a = abs(v), c = hypot(x, v); let n = box(max(slab(a, HALF - THICK, HALF), abs(x) - end), y - LEVEL.wall);
    n = min(n, box(max(slab(c, r, R), HALF - a), y - LEVEL.wall), box(max(slab(c, R, R + step), HALF - a), y - 0.5));
    if (d > L.from - 4 && d < L.to + 4) { const along = slab(d, L.from - w, L.to + w), top = y - LEVEL.low; n = min(n, box(max(slab(a, L.v0 - L.ledge, L.v0), along), top), box(max(slab(a, L.v1, L.v1 + w), along), top), box(max(slab(a, L.v0 - L.ledge, L.v1 + w), min(slab(d, L.from - w, L.from), slab(d, L.to, L.to + w))), top)); }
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

// ---- for the road, the kerbs and the ground: outside the walls, and under the loop, which fills a share of the sky over the drive ----
export function dimOn(P) {
  const { float, vec2, length } = TSL, q = local(P), a = q.z.abs(), c = length(q.xz), { r, wall, step, long: L } = PLAN, R = r + wall + step, end = sqrt((r + wall) ** 2 - HALF ** 2), mid = (L.from + L.to) / 2 - PLAN.at, half = (L.to - L.from) / 2 + L.wall;
  const out = (x, y) => length(vec2(x.max(0), y.max(0))), far = out(float(HALF - THICK).sub(a), q.x.abs().sub(end)).min(out(c.sub(R), float(HALF - THICK).sub(a))).min(out(float((L.v1 + L.wall - L.v0 + L.ledge) / -2).add(a.sub((L.v0 - L.ledge + L.v1 + L.wall) / 2).abs()), q.x.sub(mid).abs().sub(half)));
  const foot = float(1).sub(TSL.exp(far.mul(-1 / 0.42)).mul(0.58)), g = (t) => t.div(TSL.sqrt(t.mul(t).add(27 * 27))), over = float(1).sub(g(q.x.add(EDGE.wide)).sub(g(q.x.sub(EDGE.wide))).mul(0.5).mul(TSL.smoothstep(24, 12, a)));
  return TSL.mix(foot.mul(over), float(1), TSL.smoothstep(150, 170, q.x.abs().max(a.mul(3))));
}
