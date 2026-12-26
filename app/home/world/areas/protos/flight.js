// app/home/world/areas/protos/flight.js: THE CAMERA'S WAY FROM A CAR OF THE HUB TO A CAR OF THE SMALL PLACE BEHIND IT, and back. Plain numbers, no three.js and no page: node can fly it.
// One sweep, as when the hub changes car: round inside the hub close past the noses, out at the back, over the bridge, and into a slow turn round the plate. The way is made for the car it starts from,
// by hub/sizes.js and plan.js, and is the tightest line there is between the cars and what stands outside them.
//
//   const F = createFlight({ S, P, fov, reduced, glide })     S: hubSizes(N), P: protosPlan(...), or beginners(S) for the one plate inside the hub; fov: the hub camera's own; reduced() -> bool: it cuts instead; glide: the hub's own { T1, ARC_REF, T_EXP } (themes/og.js GLIDE)
//     F.to(i, k)       from car i of the hub to plate k. On the way back it turns where it is; with the camera at another plate it goes over to k
//     F.home(i) -> car  back to car i. On the way there it turns where it is. The car it comes back to: another than i where it was still among the cars, and then the hub's own glide goes on from there
//     F.cut()          the hub's own camera has it at once
//     F.drag(rad)      the turn round a plate moved by hand
//     F.frame(dt) -> { pos, target, fov } or null: null when the hub's own camera has it
//     F.state() -> { at: 'hub' | 'out' | 'there' | 'back', i, k, hall, s, long, speed }     hall: it is where the place cannot be made out
//   routeOf(S, P, { i, k, turn }) -> { long, T, line, pose(u, g), ... }  one way in one piece; u how far on it is, 0 at the hub's car: the share of the time T it would take by the hub's own glide
//
// ONE CURVE. Its time goes by its length as the hub's glide has it, and so does its speed, up to the middle. From there each way has a slowing of its own (landings): it sets in gently, is hardest early on
// and dies away to nothing, for the hub's own end, hard to the last moment, is a jolt on a way seven times as long. At the plate it goes over into the pace of the turn, at home into rest. The eye follows one point, which leaves the car, runs ahead along the way and comes to rest on the car it goes to. Back is the same way the other way, as quick.
import { toWorld, frameAt, CAM_LOCAL, TARGET_LOCAL } from '../../ringlayout.js';
import { R as PLACE_R, liftAt, place } from './plan.js';
import { noviceSpot, GAP } from '../../hub/novice_plan.js';

const TAU = 2 * Math.PI, STEP = 0.25, STAND = 0.16;   // m between the points of a way; a plate's top over the floor
// past: m outside the ring of cars, where it goes round; exit: m outside it on the bridge's line, where it turns out; low: the eye's height there; wide: degrees the view opens by at its quickest; ahead: m the eye looks ahead
const WAY = { past: 4.7, exit: 11.5, bend: 11, low: 1.3, wide: 14, ahead: 24 };
export const TURN = { r: 6.5, eye: 1.3, look: 0.55, fov: 40, rate: 0.085, swing: 0.7, whole: 6 };   // round a plate: m from its middle, the eye and what it looks at over its top, degrees tall, rad/s; past `whole` plates they stand too close to go all the way round, and it swings this far to each side
const GLIDE = { T1: 1.9, ARC_REF: 28.52, T_EXP: 0.5 }, SOFT = 2.7, BACK = 0.8, ROUND = 1.7, N = 240, FIRST = 0.62, LASTLY = 0.62, REST = 0.3;   // how long and faint the end of the slowing is (2: even on both sides; more: a longer tail); s to turn back on the way, and for the eye to come round with it; the moments a way is kept at; the shares of the time in which the eye leaves what it looked at, and comes to what it goes to; the last share, in which its softening goes out
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)), mix = (a, b, t) => a + (b - a) * t, near = (a) => Math.atan2(Math.sin(a), Math.cos(a)), polar = (a, r) => [r * Math.cos(a), r * Math.sin(a)];

// straight legs with each corner [x, z, r] rounded, cut r metres before and after it
function rounded(pts) {
  const out = [pts[0].slice(0, 2)]; for (let i = 1; i + 1 < pts.length; i++) { const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), cut = Math.min(b[2] ?? 3, lu * 0.5, lv * 0.5);
    const p = [b[0] + u[0] / lu * cut, b[1] + u[1] / lu * cut], q = [b[0] + v[0] / lv * cut, b[1] + v[1] / lv * cut]; for (let j = 0; j <= 12; j++) { const t = j / 12, w = 1 - t; out.push([w * w * p[0] + 2 * w * t * b[0] + t * t * q[0], w * w * p[1] + 2 * w * t * b[1] + t * t * q[1]]); } }
  out.push(pts[pts.length - 1].slice(0, 2)); return out;
}
const lengths = (pts) => { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return s; };
function evenly(pts, step = STEP) {   // the same line, a point every `step` or a little less; both its ends kept
  const s = lengths(pts), L = s[s.length - 1], n = Math.max(2, Math.ceil(L / step)), out = []; let j = 0; for (let i = 0; i <= n; i++) { const d = L * i / n; while (j < s.length - 2 && s[j + 1] < d) j++; const t = s[j + 1] > s[j] ? (d - s[j]) / (s[j + 1] - s[j]) : 0; out.push([mix(pts[j][0], pts[j + 1][0], t), mix(pts[j][1], pts[j + 1][1], t)]); }
  return out;
}
// a row of numbers made soft over `wide` of its places; past an end it goes on as it came, so an end stays where it is
function soft(row, wide) {
  const n = row.length, m = Math.min(n - 1, Math.ceil(wide * 2.5)), w = Array.from({ length: m + 1 }, (_, k) => Math.exp(-0.5 * (k / wide) ** 2)), all = w.reduce((a, b, k) => a + (k ? 2 * b : b), 0);
  const at = (i) => (i < 0 ? 2 * row[0] - row[-i] : i >= n ? 2 * row[n - 1] - row[2 * (n - 1) - i] : row[i]);
  return row.map((_, i) => { let v = w[0] * row[i]; for (let k = 1; k <= m; k++) v += w[k] * (at(i - k) + at(i + k)); return v / all; });
}
const unrolled = (row) => { const out = [row[0]]; for (let i = 1; i < row.length; i++) out.push(out[i - 1] + near(row[i] - out[i - 1])); return out; };
const read = (row, u) => { const f = Math.max(0, Math.min(1, u)) * (row.length - 1), i = Math.min(row.length - 2, Math.floor(f)); return mix(row[i], row[i + 1], f - i); };

// where the hub's own camera stands at car i, and what it looks at
export const hubPose = (S, i) => { const f = frameAt(S.bays[i], S.N, S.rr); return { pos: toWorld(f, CAM_LOCAL), target: toWorld(f, TARGET_LOCAL) }; };
// the camera on its turn round plate k, at the angle a, in the place's own metres
// THE BEGINNERS' PLATE as a place of its own: one plate, in the hub's own metres, looked at from the ring's side of it. The way there: round outside the noses as for the protos, in between the first bay and the
// one beside it, and past the blades
export function beginners(S) { const q = noviceSpot(S); return { in: true, bays: [{ x: q.x, z: q.z }], a: 0, c: 0, top: q.top - STAND, middle: q.a, spot: q }; }
const eyeAt = (P, k, a) => { const b = P.bays[k]; return [b.x + TURN.r * Math.cos(a), b.z + TURN.r * Math.sin(a)]; };
const middle = (P, k) => P.in ? P.middle : Math.atan2(-P.bays[k].z, -P.bays[k].x);   // from plate k towards the place's middle
const swingOf = (P) => (P.in ? P.spot.swing : TURN.swing), whole = (P) => !P.in && P.bays.length <= TURN.whole;
export function turnPose(P, k, a) { const [x, z] = eyeAt(P, k, a), p = place(P, x, z), b = P.bays[k], t = place(P, b.x, b.z), y = P.top + STAND; return { pos: [p[0], y + TURN.eye, p[1]], target: [t[0], y + TURN.look, t[1]], fov: TURN.fov }; }

// the piece from a point E on a line to the turn round plate k, met along it: where they touch, going round by `way` (1: the angle grows)
function touch(P, k, E, way) { const b = P.bays[k], dx = E[0] - b.x, dz = E[1] - b.z, d = Math.hypot(dx, dz); return Math.atan2(dz, dx) + way * Math.acos(Math.min(1, TURN.r / d)); }
const arc = (P, k, a0, a1) => { const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) * TURN.r / 0.2)); return Array.from({ length: n + 1 }, (_, j) => eyeAt(P, k, a0 + (a1 - a0) * j / n)); };
// plates that stand close: the eye comes to the middle side of one along its turn, and leaves from wherever on it. slant: the side it comes from
const slant = (P, k, from) => { const m = middle(P, k), e = eyeAt(P, k, m); return Math.sign((from[0] - e[0]) * Math.sin(m) - (from[1] - e[1]) * Math.cos(m)) || 1; };
const ahead = (P, k, from, a = null) => { const m = middle(P, k), e = eyeAt(P, k, m), w = slant(P, k, from), c = Math.cos(m), n = Math.sin(m), pre = [e[0] + w * 3 * n + 1.1 * c, e[1] - w * 3 * c + 1.1 * n, 3]; return a === null ? [pre, e] : [[e[0] + 2.5 * c, e[1] + 2.5 * n, 3], eyeAt(P, k, a)]; };

// from the end of the bridge to the plate. turn: null for one who comes, who settles a little way into the turn; else { a, way } where the camera is on it now
const DOOR = -16;   // m from the place's middle: until here every way is the same
function inside(P, k, turn) {
  const E = [DOOR, 0], b = P.bays[k], side = Math.abs(b.z) > 0.5 ? Math.sign(b.z) : 1; let way = side, a0 = touch(P, k, E, way), a1;
  if (!whole(P)) return { pts: rounded([E, ...ahead(P, k, E, turn ? turn.a : null)]), way: turn ? turn.way : slant(P, k, E), a: turn ? turn.a : middle(P, k) };
  if (!turn) a1 = a0 + way * 0.5;
  else { a1 = turn.a; const best = [1, -1].map((w) => { const t = touch(P, k, E, w), by = w * (((w * (a1 - t)) % TAU + TAU) % TAU); return { w, t, by }; }).sort((p, q) => Math.abs(p.by) - Math.abs(q.by))[0]; way = best.w; a0 = best.t; a1 = a0 + best.by; }
  return { pts: [E, ...arc(P, k, a0, a1)], way, a: a1 };
}

// the time of a way. span(u): the share of its length at the share u of its time T; last: m/s at the far end. Up to its middle it goes by span; from there on the speed falls from what it is to the
// end's by y^p (1 + p (1 - y)), y the share of the slowing still to come: no jerk where it begins, none where it ends
//   after(u, up, dt) -> u     where it is dt later, up the way or down it, or null: it has arrived        pace(u, up)   m/s        times: [down, up], s
function landings({ span, long, T, last }) {
  const half = span(0.5) * long, v0 = (span(0.501) - span(0.499)) * long / (0.002 * T), find = (f, v) => { let a = 0, b = 1; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (f(m) < v) a = m; else b = m; } return (a + b) / 2; };
  const ways = [[half, 0], [long - half, last]].map(([left, end]) => { const fall = (v0 - end), S = left / (end + fall * 2 / (SOFT + 2)); return { S, all: T / 2 + S, left: (y) => S * (end * y + fall * (y ** (SOFT + 1) - SOFT / (SOFT + 2) * y ** (SOFT + 2))), pace: (y) => end + fall * y ** SOFT * (1 + SOFT * (1 - y)) }; });
  const toGo = (u, up) => (up ? 1 - span(u) : span(u)) * long, share = (u, up) => find(ways[+up].left, toGo(u, up)), first = (u, up) => (up ? u <= 0.5 : u >= 0.5);
  return { times: ways.map((w) => w.all),
    pace: (u, up) => (first(u, up) ? (span(Math.min(1, u + 1e-3)) - span(Math.max(0, u - 1e-3))) * long / T / (Math.min(1, u + 1e-3) - Math.max(0, u - 1e-3)) : ways[+up].pace(share(u, up))),
    after(u, up, dt) { const w = ways[+up], t = (first(u, up) ? (up ? u : 1 - u) * T : T / 2 + (1 - share(u, up)) * w.S) + dt; if (t >= w.all) return null; if (t <= T / 2) return up ? t / T : 1 - t / T;
      const d = w.left(1 - (t - T / 2) / w.S) / long; return up ? find(span, 1 - d) : find(span, d); } };
}

// ---- a line made into a way ----
// pts: [x, z]; y(point): the eye's height; ends: the two poses; law: the hub's glide; last: m/s at the far end, the turn's own
function made({ pts, y, ends, law, wide, last, fine = 30 }) {
  let line = evenly(pts); const n0 = line.length - 1, both = [0, 1].map((k) => { const row = line.map((p) => p[k]), a = soft(row, 12), b = soft(row, 4); return a.map((v, i) => mix(b[i], v, smooth(((n0 - i) * STEP - fine) / 10))); }); line = evenly(both[0].map((x, i) => [x, both[1][i]]));
  const n = line.length - 1, sum = lengths(line), long = sum[n], ys = soft(line.map(y), 20); { const d0 = ends[0].pos[1] - ys[0], d1 = ends[1].pos[1] - ys[n]; for (let i = 0; i <= n; i++) ys[i] += d0 * (1 - smooth(sum[i] / 14)) + d1 * (1 - smooth((long - sum[i]) / 14)); }
  const T = law.T1 * (long / law.ARC_REF) ** law.T_EXP, span = (u) => Math.max(0, Math.min(1, (1 - Math.cos(Math.PI * u)) / 2 + last * T / long * (u ** 3 - u ** 2)));   // the hub's own curve, and at its end the pace of the turn
  const on = (s) => { const q = Math.max(0, Math.min(1, s / long)); return [read(both2[0], q), read(ys, q), read(both2[1], q)]; }, both2 = [0, 1].map((k) => line.map((p) => p[k]));
  const us = Array.from({ length: N + 1 }, (_, i) => i / N), S = us.map((u) => span(u) * long), eye = S.map(on);
  // where it looks: from what the one end looks at round to a point that runs ahead along the way, and from there to what the other end looks at; one turn into the next, by the nearer side
  const looks = (g) => { const [from, to] = g > 0 ? ends : [ends[1], ends[0]], rows = us.map((u, i) => { const v = g > 0 ? u : 1 - u, p = eye[i], q = on(S[i] + g * WAY.ahead); q[1] = p[1] + (q[1] - p[1]) * 0.6 - 0.8; const turn = (t) => { const d = t.map((w, k) => w - p[k]); return [Math.atan2(d[2], d[0]), Math.atan2(d[1], Math.hypot(d[0], d[2]))]; }; return { v, way: turn(q), from: turn(from.target), to: turn(to.target), a: 1 - smooth(v / FIRST), b: smooth((v - 1 + LASTLY) / LASTLY) }; });
    let yaw = unrolled(rows.map((r) => r.way[0])); for (const [e, w] of [['from', 'a'], ['to', 'b']]) { const to = unrolled(rows.map((r) => r[e][0])), at = rows.reduce((q, r, i) => (Math.abs(r[w] - 0.5) < Math.abs(rows[q][w] - 0.5) ? i : q), 0), by = near(to[at] - yaw[at]) - (to[at] - yaw[at]); yaw = yaw.map((v, i) => mix(v, to[i] + by, rows[i][w])); }
    const eased = (row) => { const q = soft(row, 19); return q.map((v, i) => mix(row[i], v, smooth((1 - rows[i].v) / REST))); };   // softened, but for where it arrives: there it looks at what it goes to and nowhere else, and is at rest when the eye is
    return { yaw: eased(yaw), tilt: eased(rows.map((r) => mix(mix(r.way[1], r.from[1], r.a), r.to[1], r.b))) }; };
  const up = looks(1), down = looks(-1), apart = up.yaw.map((v, i) => down.yaw[i] - v), nil = (q) => q - TAU * Math.round(q / TAU), low = apart.map((v) => v - (apart[0] - nil(apart[0]))), high = apart.map((v) => v - (apart[N] - nil(apart[N])));   // how far apart the two looks are, counted from either end, where they are one
  return { long, T, line: line.map((p, i) => [p[0], ys[i], p[1]]), at: (u) => span(u) * long, ...landings({ span, long, T, last }), when: (s) => { let a = 0, b = 1; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (span(m) * long < s) a = m; else b = m; } return (a + b) / 2; },
    pose: (u, g, end = 0) => {   // g: 1 looking up the way, 0 down it; end: the one it goes to, 0 or 1, by which side it turns round
      const p = on(span(u) * long), yaw = read(up.yaw, u) + read(end ? high : low, u) * (1 - g), tilt = mix(read(down.tilt, u), read(up.tilt, u), g), c = Math.cos(tilt);
      return { pos: p, target: [p[0] + Math.cos(yaw) * c, p[1] + Math.sin(tilt), p[2] + Math.sin(yaw) * c], fov: mix(ends[0].fov, ends[1].fov, smooth(u)) + wide * Math.sin(Math.PI * u) ** 2 }; } };
}

// from car i to where the way out begins: straight where nothing is between, else along the circle just outside the cars' noses, met and left along it
function hall(S, i) {
  const { rr, bays } = S, to = S.back.a, d = near(bays[i] - to), side = Math.sign(d) || 1, far = Math.abs(d), r0 = rr + Math.hypot(CAM_LOCAL[0], CAM_LOCAL[2]), K = rr + WAY.past, X = rr + WAY.exit, a0 = far - Math.acos(K / r0), a1 = Math.acos(K / X), out = [polar(bays[i], r0)];
  if (a0 > a1) { const n = Math.ceil((a0 - a1) * K / 1.5); for (let j = 0; j <= n; j++) out.push([...polar(to + side * mix(a0, a1, j / n), K), 0.7]); }
  out.push([...polar(to, X), WAY.bend]); return out;
}
const IN = { bend: 9, slow: 1.15 };   // m: how round it turns in between two cars; times the hub's own time, for the corner there
function inTo(S, P, { i, turn, fov, glide }) {
  const { rr, bays } = S, { way, gap } = P.spot, d = near(bays[i] - gap), side = Math.sign(d) || 1, r0 = rr + Math.hypot(CAM_LOCAL[0], CAM_LOCAL[2]), K = rr + WAY.past, a0 = Math.abs(d) - Math.acos(K / r0), pts = [polar(bays[i], r0)];
  if (Math.abs(d) * rr > 1.4 * GAP) { const e = Math.min(a0, IN.bend / rr), n = Math.max(1, Math.ceil((a0 - e) * K / 1.5)); if (a0 > 0) for (let j = a0 - e > 0.01 ? 0 : n; j <= n; j++) pts.push([...polar(gap + side * mix(a0, e, j / n), K), 0.7]); pts.push([...polar(gap, K), IN.bend]); } else pts.push([...polar(gap, rr + 2), 3]);   // from one of the two it stands between it goes straight in
  const to = turn ? turn.a : P.middle; pts.push([...P.spot.via, 4], eyeAt(P, 0, to));
  const R = made({ pts: rounded(pts), y: () => P.top + STAND + TURN.eye, ends: [{ ...hubPose(S, i), fov }, turnPose(P, 0, to)], law: { ...glide, T1: glide.T1 * IN.slow }, wide: WAY.wide * 0.5, last: TURN.rate * TURN.r, fine: 8 });
  return { ...R, i, k: 0, turnWay: turn ? turn.way : way, a: to, gate: Infinity, door: Infinity };
}
export function routeOf(S, P, { i, k, turn = null, fov = 30, glide = GLIDE }) {
  if (!P.bays[k] || S.bays[i] === undefined) throw new Error(`the way to the protos: no car ${i} or no plate ${k}`);
  if (P.in) return inTo(S, P, { i, turn, fov, glide });
  const In = inside(P, k, turn), c = Math.cos(P.a), s = Math.sin(P.a), onLine = (p) => p[0] * c + p[1] * s, pts = [...rounded([...hall(S, i), polar(P.a, P.c + DOOR - 2)]), ...In.pts.map(([x, z]) => place(P, x, z))];
  const y = (p) => { const r = onLine(p), out = Math.hypot(...p) > P.bridge.from; return (out ? liftAt(P, r) : 0) + (out ? mix(WAY.low, STAND + TURN.eye, smooth((r - P.bridge.from) / (P.c - PLACE_R / 2 - P.bridge.from))) : WAY.low); };
  const R = made({ pts, y, ends: [{ ...hubPose(S, i), fov }, turnPose(P, k, In.a)], law: glide, wide: WAY.wide, last: TURN.rate * TURN.r }), where = (r) => { const all = lengths(R.line.map((p) => [p[0], p[2]])); let q = 0; while (q < R.line.length - 1 && !(onLine([R.line[q][0], R.line[q][2]]) >= r)) q++; return all[q]; };
  return { ...R, i, k, turnWay: In.way, a: In.a, gate: where(S.rr + 31), door: where(P.c + DOOR - 8) };   // between gate and door (metres along it) every way is the same line
}
// from the turn round one plate to the turn round another, across the place's middle
export function overOf(P, { k0, a, k, glide = GLIDE }) {
  const e0 = eyeAt(P, k0, middle(P, k0)), e1 = eyeAt(P, k, middle(P, k)), over = [(e0[0] + e1[0]) * 0.36, (e0[1] + e1[1]) * 0.36, 5], m0 = middle(P, k0), d = near(a - m0), SIDE = 1.5;   // from behind the car first round it, till the way across is free
  const pts = rounded([...(Math.abs(d) > SIDE ? arc(P, k0, a, m0 + Math.sign(d) * SIDE).map((p) => [...p, 0.1]) : [eyeAt(P, k0, a)]), over, ...ahead(P, k, over)]).map(([x, z]) => place(P, x, z));
  const R = made({ pts, y: () => P.top + STAND + TURN.eye, ends: [turnPose(P, k0, a), turnPose(P, k, middle(P, k))], law: glide, wide: 0, last: TURN.rate * TURN.r, fine: 1e6 }); return { ...R, i: null, k, turnWay: slant(P, k, over), a: middle(P, k), gate: Infinity, door: -Infinity };
}

export function createFlight({ S, P, fov = 30, reduced = () => false, glide = GLIDE }) {
  let R = null, at = 'hub', i = 0, k = 0, u = 0, g = 0, gFrom = 0, gTo = 0, gT = 1, look = 1, lookFrom = 1, lookTo = 1, lookT = 1, end = 1, quick = 1, a = 0, round = 0, roundWay = 1, then = null;   // u: its share of the way's time; g: 1 up the way, -1 down it; quick: its pace against the way's own, after a way was changed for another
  const start = (way, up) => { R = way; u = up ? 0 : 1; g = gTo = up ? 1 : -1; gT = lookT = 1; look = lookTo = end = up ? 1 : 0; quick = 1; at = up ? 'out' : 'back'; };
  const turnBack = (up) => { gFrom = g; gTo = up ? 1 : -1; gT = 0; if (lookT === 1) end = up ? 1 : 0; lookFrom = look; lookTo = up ? 1 : 0; lookT = 0; at = up ? 'out' : 'back'; };
  const swap = (way) => { const was = R.pace(u, g > 0) * quick, s = R.at(u) + way.gate - R.gate; R = way; u = R.when(s); quick = Math.max(0.3, Math.min(3, was / Math.max(0.5, R.pace(u, g > 0)))); };   // the same place on another way, at the same speed
  const next = () => { const t = then; then = null; if (t) t(); };
  const settle = () => { at = 'there'; k = R.k; a = R.a; roundWay = R.turnWay; round = 1; R = null; next(); }, land = () => { at = 'hub'; R = null; next(); };
  const swingAt = () => { const d = near(a - middle(P, k)); if (Math.abs(d) > swingOf(P) && Math.sign(d) === roundWay) roundWay = -roundWay; };
  const F = {
    to(from, plate) {
      if (!P.bays[plate] || S.bays[from] === undefined) throw new Error(`the way to the protos: no car ${from} or no plate ${plate}`); then = null;
      if (reduced()) { i = from; k = plate; R = null; at = 'there'; a = P.in ? P.middle : inside(P, k, null).a; round = 0; return; }
      if (at === 'hub') { i = from; k = plate; start(routeOf(S, P, { i, k, fov, glide }), true); return; }
      if (at === 'there') { if (plate !== k) start(overOf(P, { k0: k, a, k: plate, glide }), true); return; }
      if (plate !== R.k) { if (R.i !== null && R.at(u) < R.door) { const q = routeOf(S, P, { i: R.i, k: plate, fov, glide }); if (R.at(u) > R.gate) swap(q); else { const s = R.at(u), was = R.pace(u, g > 0) * quick; R = q; u = R.when(s); quick = Math.max(0.3, Math.min(3, was / Math.max(0.5, R.pace(u, g > 0)))); } k = plate; } else then = () => F.to(i, plate); }
      if (at === 'back') turnBack(true);
    },
    home(to) {
      then = null; if (at === 'hub') return to; if (S.bays[to] === undefined) throw new Error(`the way to the protos: no car ${to}`); if (reduced()) { i = to; land(); return to; }
      if (at === 'there') { i = to; start(routeOf(S, P, { i, k, fov, glide, turn: { a, way: roundWay } }), false); return to; }
      if (R.i === null) { then = () => F.home(to); return to; }   // between two plates: from the one it is going to
      if (to !== R.i && R.at(u) > R.gate) swap(routeOf(S, P, { i: to, k: R.k, fov, glide, turn: { a: R.a, way: R.turnWay } })); i = R.i; if (at === 'out') turnBack(false); return i;
    },
    cut() { then = null; if (at !== 'hub') land(); },
    drag(rad) { if (at === 'there') { a += rad; if (!whole(P)) { const m = middle(P, k); a = m + Math.max(-swingOf(P), Math.min(swingOf(P), near(a - m))); } round = 0; } },
    frame(dt) {
      if (at === 'hub') return null;
      if (at === 'there') { if (!reduced()) { round = Math.min(1, round + dt / 1.5); if (!whole(P)) swingAt(); const m = whole(P) ? 1 : 1 - 0.75 * smooth((Math.abs(near(a - middle(P, k))) - swingOf(P) * 0.6) / (swingOf(P) * 0.4)); a += roundWay * TURN.rate * smooth(round) * m * dt; } return turnPose(P, k, a); }
      if (gT < 1) { gT = Math.min(1, gT + dt / BACK); g = mix(gFrom, gTo, smooth(gT)); } if (lookT < 1) { lookT = Math.min(1, lookT + dt / ROUND); look = mix(lookFrom, lookTo, smooth(lookT)); } quick += (1 - quick) * Math.min(1, dt * 3);
      const next = g ? R.after(u, g > 0, Math.abs(g) * quick * dt) : u; if (next === null) { if (g > 0) { settle(); return F.frame(0); } land(); return null; } u = next;
      return R.pose(u, look, end);
    },
    state: () => ({ at, i, k, hall: at === 'hub' || (!!R && R.i !== null && R.at(u) < R.gate - 20), s: R ? R.at(u) : 0, long: R ? R.long : 0, speed: R ? Math.abs(g) * quick * R.pace(u, g > 0) : 0 }),
  };
  return F;
}
