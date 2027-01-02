// app/home/world/areas/protos/flight.js: THE CAMERA'S WAY FROM A CAR OF THE HUB TO A CAR OF THE SMALL PLACE BEHIND IT, and back. Plain numbers, no three.js and no page: node can fly it.
// One sweep, as when the hub changes car: round inside the hub close past the noses, out at the back, over the bridge, and into a slow turn round the plate, or round the stage in the middle. The way is made for the car it starts from,
// by hub/sizes.js and plan.js, and is the tightest line there is between the cars and what stands outside them.
//
//   const F = createFlight({ S, P, plates, fov, reduced, glide })     S: hubSizes(N), P: protosPlan(...), or that withStage (stage_plan.js); plates: which of P.bays are flown to, in the order they are counted in (all of them); fov: the hub camera's own; reduced() -> bool: it cuts instead; glide: the hub's own { T1, ARC_REF, T_EXP } (themes/og.js GLIDE)
//     F.to(i, k)       from car i of the hub to plate k, or from wherever the eye is on its way
//     F.home(i)        to car i, from wherever the eye is
//     F.saw(pos, dir, fov, dt)   each frame the hub's own camera has it: where that is. A way that begins while it glides goes on from there, as quick as it was
//     F.cut()          the hub's own camera has it at once
//     F.frame(dt) -> { pos, target, fov } or null: null when the hub's own camera has it
//     F.state() -> { at: 'hub' | 'out' | 'there' | 'back', i, k, stage, hall, s, long, speed }     k: the plate; stage: it is the one in the middle; hall: the eye is where the place behind the hub cannot be made out
//   routeOf(S, P, { i, k, turn }) -> { long, T, line, pose(u, g), ... }  one way in one piece; u how far on it is, 0 at the hub's car: the share of the time T it would take by the hub's own glide
//
// ONE CURVE. Its time goes by its length as the hub's glide has it, and so does its speed, up to the middle. From there each way has a slowing of its own (landings): it sets in gently, is hardest early on
// and dies away to nothing, for the hub's own end, hard to the last moment, is a jolt on a way seven times as long. At the plate it goes over into the pace of the turn, at home into rest. The eye follows one point, which leaves the car, runs ahead along the way and comes to rest on the car it goes to. Back is the same way the other way, as quick.
// INSIDE THE PLACE every way goes by two kinds of circle: the one round a proto and the one round the stage, and straight where that is free (within). The two touch on the proto's side toward the middle, so the eye passes from one onto the other without a corner.
// ANOTHER CAR IS PICKED ON THE WAY: a new way is laid from where the eye is (onward), along the same lanes, and what the eye still has of its old speed and turn runs out over the
// first second of it (easeOff). Where that way lies behind it, it first turns back along the line it is on. So whatever is picked and whenever, it is one movement, and it goes by no car that nobody asked for.
import { toWorld, frameAt, CAM_LOCAL, TARGET_LOCAL } from '../../ringlayout.js';
import { R as PLACE_R, CARS_R, liftAt, place } from './plan.js';
import { TOP as STAGE_TOP } from './stage_plan.js';

const TAU = 2 * Math.PI, STEP = 0.25, STAND = 0.16;   // m between the points of a way; a plate's top over the floor
// past: m outside the ring of cars, where it goes round; exit: m outside it on the bridge's line, where it turns out; low: the eye's height there; wide: degrees the view opens by at its quickest; ahead: m the eye looks ahead
const WAY = { past: 4.7, exit: 11.5, bend: 11, low: 1.3, wide: 14, ahead: 24 };
export const TURN = { r: 6.5, eye: 1.3, look: 0.55, fov: 40, rate: 0.085, swing: 0.7, whole: 6 };   // round a plate: m from its middle, the eye and what it looks at over its top, degrees tall, rad/s; past `whole` plates they stand too close to go all the way round, and it swings this far to each side
export const STAGE = { r: CARS_R - TURN.r, eye: 1.15, look: 0.8, fov: 50, rate: 0.085 };   // the same round the stage, from its middle and over its top: on the circle that touches those round the protos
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
const turnOf = (P, k) => (P.bays[k].stage ? STAGE : TURN), upAt = (P, k) => (P.bays[k].stage ? STAGE_TOP + STAGE.eye : STAND + TURN.eye);   // the eye's height there over the place's floor
const eyeAt = (P, k, a) => { const b = P.bays[k], { r } = turnOf(P, k); return [b.x + r * Math.cos(a), b.z + r * Math.sin(a)]; };
const middle = (P, k) => (P.bays[k].stage ? Math.PI : Math.atan2(-P.bays[k].z, -P.bays[k].x));   // from plate k towards the place's middle; from the stage, towards the way in
const whole = (P, k) => !!P.bays[k].stage || P.bays.filter((b) => !b.stage).length <= TURN.whole;
export function turnPose(P, k, a) { const T = turnOf(P, k), [x, z] = eyeAt(P, k, a), p = place(P, x, z), b = P.bays[k], t = place(P, b.x, b.z), y = P.top + upAt(P, k); return { pos: [p[0], y, p[1]], target: [t[0], y - T.eye + T.look, t[1]], fov: T.fov }; }

// ---- inside the place, in its own metres ----
const SHORT = 2, SPIN = 200 * Math.PI / 180;   // m: a way shorter than this is none (two turns touch, and one can be at the very point where the other begins); rad/s the view may turn on a way by itself
const DOOR = 9 - PLACE_R, SETTLE = 3.25;   // m from the place's middle: until here every way is the same; how far into the turn one who comes settles
const KEEP = 7.2, PAST = 4.7, CORNER = 10;   // m from the middle, where the stage is, and from a proto's middle, that a way keeps; how many metres more it may go to be spared a corner of one radian
const offLine = ([x, z], [ax, az], [bx, bz]) => { const u = bx - ax, w = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * u + (z - az) * w) / (u * u + w * w || 1))); return Math.hypot(ax + u * t - x, az + w * t - z); };
const roundTo = (by, way) => ((way * by) % TAU + TAU) % TAU;   // how far round from 0 to `by`, going round by `way` (1: the angle grows)
const arcOf = (x, z, r, a0, by, r0 = r) => { const n = Math.max(1, Math.ceil(Math.abs(by) * r / 0.25)); return Array.from({ length: n + 1 }, (_, j) => { const a = a0 + by * j / n, q = mix(r0, r, smooth(j * 0.25 / 5)); return [x + q * Math.cos(a), z + q * Math.sin(a)]; }); };   // r0: as far out as it begins
// from a point to a goal: { door } the end of the bridge, or { k, turn } the turn round plate k. turn: null for one who comes, who settles a little way into it; else { a, way } where the camera is on it now. vel: how the eye moves
// -> { pts, way, a }: the shortest way that keeps clear of the stage and the cars and has no sharp corner
function within(P, from, { door = null, k = null, turn = null }, vel = null) {
  const L = STAGE.r, staged = P.bays.some((b) => b.stage), cars = P.bays.filter((b) => !b.stage), goal = door ? null : P.bays[k], all = k !== null && whole(P, k), m = goal ? middle(P, k) : 0, ways = [], add = (pts, way, a) => ways.push({ pts, way: turn ? turn.way : way, a });
  const round = (t, w, r) => w * (turn ? roundTo(turn.a - t, w) : SETTLE / r), point = door || (!all && turn ? eyeAt(P, k, turn.a) : null);
  // straight on from p
  const straight = (head, p) => { if (point) return add([...head, p, point], 1, turn ? turn.a : 0); if (!all) { const e = eyeAt(P, k, m), w = Math.sign((p[0] - e[0]) * Math.sin(m) - (p[1] - e[1]) * Math.cos(m)) || 1, c = Math.cos(m), n = Math.sin(m); return add([...head, p, ...rounded([p, [e[0] + w * 3 * n + 1.1 * c, e[1] - w * 3 * c + 1.1 * n, 3], e])], w, m); }
    const { r } = turnOf(P, k), dx = p[0] - goal.x, dz = p[1] - goal.z; for (const w of [1, -1]) { const t = Math.atan2(dz, dx) + w * Math.acos(Math.min(1, r / Math.hypot(dx, dz))), by = round(t, w, r); add([...head, p, ...arcOf(goal.x, goal.z, r, t, by)], w, t + by); } };
  // on round the middle from the angle a, where it is r0 out
  const lane = (head, a, w, r0 = L) => { if (goal && goal.stage) return; if (point) { const d = Math.hypot(...point), to = Math.atan2(point[1], point[0]) - w * Math.acos(Math.min(1, L / d)); return add([...head, ...arcOf(0, 0, L, a, w * roundTo(to - a, w), r0), point], 1, turn ? turn.a : 0); }
    const line = [...head, ...arcOf(0, 0, L, a, w * roundTo(Math.atan2(goal.z, goal.x) - a, w), r0)]; if (!all) return add(line, -w, m); const by = round(m, -w, TURN.r); add([...line, ...arcOf(goal.x, goal.z, TURN.r, m, by)], -w, m + by); };
  const d = Math.hypot(...from), at = Math.atan2(from[1], from[0]), by = cars.reduce((q, c) => (Math.hypot(from[0] - c.x, from[1] - c.z) < Math.hypot(from[0] - q.x, from[1] - q.z) ? c : q)), r = Math.hypot(from[0] - by.x, from[1] - by.z);
  straight([], from); for (const w of [1, -1]) { const e = at + w * Math.acos(Math.min(1, L / d)); lane(d > L ? [from] : [], e, w, Math.min(d, L)); }
  if (by !== goal && r < TURN.r + 2) { const a = Math.atan2(from[1] - by.z, from[0] - by.x), mid = Math.atan2(-by.z, -by.x); for (const w of [1, -1]) { const full = roundTo(mid - a, w), line = arcOf(by.x, by.z, TURN.r, a, w * full, r); for (let j = 2; j < line.length; j += 2) straight(line.slice(0, j), line[j]); lane(line, Math.atan2(by.z, by.x), -w); } }
  let best = null; for (const q of ways) { if (lengths(q.pts).pop() < SHORT) continue; let cost = 0, near = 0, was = vel; for (let j = 1; j < q.pts.length; j++) { const p = q.pts[j - 1], e = q.pts[j], u = [e[0] - p[0], e[1] - p[1]], l = Math.hypot(...u); if (l < 1e-6) continue; cost += l; if (was) { const turns = Math.abs(Math.atan2(was[0] * u[1] - was[1] * u[0], was[0] * u[0] + was[1] * u[1])); if (turns > 0.3) cost += CORNER * turns; } was = u;
      if (staged) near = Math.max(near, KEEP - offLine([0, 0], p, e)); for (const c of cars) near = Math.max(near, PAST - offLine([c.x, c.z], p, e)); if (best && near > 0.05 && !best.near) break; }
    near = near > 0.05 ? near : 0; if (!best || (near ? best.near > near : best.near || cost < best.cost)) best = { ...q, cost, near }; }
  return best; }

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
// fine, fine0: m before its end and after its beginning in which it keeps closer to its corners. ends[].way: [yaw, tilt] it looks along there, in place of a target. straight: 1: it looks at what it goes to all the way, 0: it looks along the way first
function made(o) {   // a short way on which the view has far to turn is given the time for it
  let R = drawn(o); for (let n = 0; n < 4 && R.spin > SPIN; n++) R = drawn({ ...o, time: R.T * Math.min(2, R.spin / SPIN * 1.01) }); return R;
}
function drawn({ pts, y, ends, law, wide, last, fine = 30, fine0 = -10, straight = 0, time = 0 }) {
  let line = evenly(pts); const n0 = line.length - 1, both = [0, 1].map((k) => { const row = line.map((p) => p[k]), a = soft(row, 12), b = soft(row, 4); return a.map((v, i) => mix(b[i], v, smooth(((n0 - i) * STEP - fine) / 10) * smooth((i * STEP - fine0) / 10))); }); line = evenly(both[0].map((x, i) => [x, both[1][i]]));
  const n = line.length - 1, sum = lengths(line), long = sum[n], ys = soft(line.map(y), 20); { const d0 = ends[0].pos[1] - ys[0], d1 = ends[1].pos[1] - ys[n], by = Math.min(14, long / 2); for (let i = 0; i <= n; i++) ys[i] += d0 * (1 - smooth(sum[i] / by)) + d1 * (1 - smooth((long - sum[i]) / by)); }
  const T = time || law.T1 * (long / law.ARC_REF) ** law.T_EXP, span = (u) => Math.max(0, Math.min(1, (1 - Math.cos(Math.PI * u)) / 2 + last * T / long * (u ** 3 - u ** 2)));   // the hub's own curve, and at its end the pace of the turn
  const on = (s) => { const q = Math.max(0, Math.min(1, s / long)); return [read(both2[0], q), read(ys, q), read(both2[1], q)]; }, both2 = [0, 1].map((k) => line.map((p) => p[k]));
  const us = Array.from({ length: N + 1 }, (_, i) => i / N), S = us.map((u) => span(u) * long), eye = S.map(on);
  // where it looks: from what the one end looks at round to a point that runs ahead along the way, and from there to what the other end looks at; one turn into the next, by the nearer side
  const looks = (g) => { const [from, to] = g > 0 ? ends : [ends[1], ends[0]], rows = us.map((u, i) => { const v = g > 0 ? u : 1 - u, p = eye[i], q = on(S[i] + g * WAY.ahead); q[1] = p[1] + (q[1] - p[1]) * 0.6 - 0.8; const turn = (t) => { const d = t.map((w, k) => w - p[k]); return [Math.atan2(d[2], d[0]), Math.atan2(d[1], Math.hypot(d[0], d[2]))]; }; return { v, way: turn(q), from: from.way || turn(from.target), to: to.way || turn(to.target), a: 1 - smooth(v / FIRST), b: mix(smooth((v - 1 + LASTLY) / LASTLY), 1, straight) }; });
    let yaw = unrolled(rows.map((r) => r.way[0])); for (const [e, w] of [['from', 'a'], ['to', 'b']]) { const to = unrolled(rows.map((r) => r[e][0])), at = rows.reduce((q, r, i) => (Math.abs(r[w] - 0.5) < Math.abs(rows[q][w] - 0.5) ? i : q), 0), by = near(to[at] - yaw[at]) - (to[at] - yaw[at]); yaw = yaw.map((v, i) => mix(v, to[i] + by, rows[i][w])); }
    const eased = (row) => { const q = soft(row, 19); return q.map((v, i) => mix(row[i], v, smooth((1 - rows[i].v) / REST))); };   // softened, but for where it arrives: there it looks at what it goes to and nowhere else, and is at rest when the eye is
    return { yaw: eased(yaw), tilt: eased(rows.map((r) => mix(mix(r.way[1], r.from[1], r.a), r.to[1], r.b))) }; };
  const up = looks(1), down = looks(-1), apart = up.yaw.map((v, i) => down.yaw[i] - v), nil = (q) => q - TAU * Math.round(q / TAU), low = apart.map((v) => v - (apart[0] - nil(apart[0]))), high = apart.map((v) => v - (apart[N] - nil(apart[N])));   // how far apart the two looks are, counted from either end, where they are one
  const spin = up.yaw.reduce((m, v, i) => (i ? Math.max(m, Math.abs(v - up.yaw[i - 1]) * Math.cos(up.tilt[i])) : 0), 0) * N / T;
  return { long, T, spin, line: line.map((p, i) => [p[0], ys[i], p[1]]), at: (u) => span(u) * long, ...landings({ span, long, T, last }), when: (s) => { let a = 0, b = 1; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (span(m) * long < s) a = m; else b = m; } return (a + b) / 2; },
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
const paceOf = (P, k) => turnOf(P, k).rate * turnOf(P, k).r;   // m/s on the turn there
export function routeOf(S, P, { i, k, turn = null, fov = 30, glide = GLIDE }) {
  if (!P.bays[k] || S.bays[i] === undefined) throw new Error(`the way to the protos: no car ${i} or no plate ${k}`);
  const In = within(P, [DOOR, 0], { k, turn }), up = upAt(P, k), c = Math.cos(P.a), s = Math.sin(P.a), onLine = (p) => p[0] * c + p[1] * s, pts = [...rounded([...hall(S, i), polar(P.a, P.c + DOOR - 2)]), ...In.pts.map(([x, z]) => place(P, x, z))];
  const y = (p) => { const r = onLine(p), out = Math.hypot(...p) > P.bridge.from; return (out ? liftAt(P, r) : 0) + (out ? mix(WAY.low, up, smooth((r - P.bridge.from) / (P.c - PLACE_R / 2 - P.bridge.from))) : WAY.low); };
  const R = made({ pts, y, ends: [{ ...hubPose(S, i), fov }, turnPose(P, k, In.a)], law: glide, wide: WAY.wide, last: paceOf(P, k) }), where = (r) => { const all = lengths(R.line.map((p) => [p[0], p[2]])); let q = 0; while (q < R.line.length - 1 && !(onLine([R.line[q][0], R.line[q][2]]) >= r)) q++; return all[q]; };
  return { ...R, i, k, turnWay: In.way, a: In.a, gate: where(S.rr + 31), door: where(P.c + DOOR - 8) };   // between gate and door (metres along it) every way is the same line
}
// from the turn round one plate to the turn round another
export function overOf(P, { k0, a, k, glide = GLIDE }) {
  const In = within(P, eyeAt(P, k0, a), { k }), up = P.top + upAt(P, k), R = made({ pts: In.pts.map(([x, z]) => place(P, x, z)), y: () => up, ends: [turnPose(P, k0, a), turnPose(P, k, In.a)], law: glide, wide: 0, last: paceOf(P, k), fine: 1e6 }); return { ...R, i: null, k, turnWay: In.way, a: In.a, gate: Infinity, door: -Infinity };
}

// ---- from wherever the eye is ----
// along the circle just outside the noses, from one end to another: { a, r } an angle and how far out, { a, r, bend } the corner to the bridge. going: 1 or -1, the way round it moves now
function lane(S, A, B, going = 0) {
  const K = S.rr + WAY.past, off = (E) => Math.acos(Math.min(1, K / E.r)), end = (E) => [...polar(E.a, E.r), E.bend || 0.7];
  let d = near(B.a - A.a); if (going && Math.abs(d) > 2.2 && Math.sign(d) !== going) d += going * TAU;   // nearly as far either way round: on, as it goes
  const side = Math.sign(d) || 1, far = Math.abs(d), a0 = off(A), a1 = far - off(B), out = [];
  if (a1 > a0) { const n = Math.max(1, Math.ceil((a1 - a0) * K / 1.5)); for (let j = 0; j <= n; j++) out.push([...polar(A.a + side * mix(a0, a1, j / n), K), 0.7]); }
  return [end(A), ...out, end(B)];
}
// eye: { pos, way: [yaw, tilt], fov, vel }; to: { car } or { k }. The way's share `from` is where the eye is on it: what lies before that is drawn on behind the eye, as far as the hub's own glide
// would have needed to be as quick as it is there. One that lies behind it begins at rest
export function onward(S, P, { eye, to, fov = 30, glide = GLIDE }) {
  const [x, , z] = eye.pos, here = [x, z], r = Math.hypot(x, z), at = Math.atan2(z, x), v = Math.hypot(eye.vel[0], eye.vel[2]), X = S.rr + WAY.exit, goes = to.k === undefined ? 'car' : 'place';
  const c = Math.cos(P.a), s = Math.sin(P.a), along = (p) => p[0] * c + p[1] * s, own = [along(here) - P.c, z * c - x * s], moves = v > 2 ? [along([eye.vel[0], eye.vel[2]]), eye.vel[2] * c - eye.vel[0] * s] : null, world = (pts) => pts.map((p) => place(P, p[0], p[1])), corner = { a: P.a, r: X, bend: WAY.bend };
  const zone = own[0] > DOOR ? 'place' : along(here) > (goes === 'place' ? X - 4 : X + 2) && Math.abs(own[1]) < 6 ? 'bridge' : 'lane', going = v > 4 ? Math.sign(x * eye.vel[2] - z * eye.vel[0]) : 0, up = goes === 'place' ? upAt(P, to.k) : STAND + TURN.eye;
  let pts, a = null, way = 1, fine = -10, fine0 = zone === 'place' ? 12 : -10;
  if (goes === 'place') { const I = within(P, zone === 'place' ? own : [DOOR, 0], { k: to.k }, zone === 'place' ? moves : null), tail = world(I.pts); a = I.a; way = I.way; fine = zone === 'place' ? 1e6 : 30; if (zone === 'place') fine0 = -10;
    pts = zone === 'place' ? tail : zone === 'bridge' ? [here, ...tail] : [...rounded([...lane(S, { a: at, r }, corner, going), polar(P.a, P.c + DOOR - 2)]), ...tail]; }
  else { const f = hubPose(S, to.car).pos, B = { a: S.bays[to.car], r: Math.hypot(f[0], f[2]) }; const inner = zone === 'place' ? world(within(P, own, { door: [DOOR, 0] }, moves).pts) : []; pts = zone === 'place' ? [...inner.slice(0, -1), ...rounded([inner[inner.length - 2], [...inner[inner.length - 1], 9], ...lane(S, corner, B, going)])] : rounded(zone === 'bridge' ? [here, ...lane(S, corner, B, going)] : lane(S, { a: at, r }, B, going)); }
  const first = pts.find((p) => Math.hypot(p[0] - x, p[1] - z) > 1.5) || pts[pts.length - 1], d0 = Math.hypot(first[0] - x, first[1] - z) || 1, left = lengths(pts).pop(), C = Math.PI ** 2 * glide.ARC_REF / glide.T1 ** 2;   // the hub's glide: speed^2 = C * gone * left / long
  const goesOn = v > 1 && ((first[0] - x) * eye.vel[0] + (first[1] - z) * eye.vel[2]) / (d0 * v) > 0.8, run = goesOn ? Math.max(0.3, v * v < 0.8 * C * left ? Math.min(MOST, v * v * left / (C * left - v * v)) : MOST) : 0, from = run ? [x - eye.vel[0] / v * run, z - eye.vel[2] / v * run] : here; if (run) pts = [from, ...pts];
  const y = (p) => { const o = along(p); return o <= P.bridge.from ? WAY.low : zone === 'place' && goes === 'place' ? P.top + up : liftAt(P, o) + mix(WAY.low, up, smooth((o - P.bridge.from) / (P.c - PLACE_R / 2 - P.bridge.from))); };
  const out = (goes === 'place') !== (zone === 'place'), R = made({ pts, y, ends: [{ pos: [from[0], eye.pos[1], from[1]], way: eye.way, fov: eye.fov }, goes === 'place' ? turnPose(P, to.k, a) : { ...hubPose(S, to.car), fov }], law: glide, wide: out ? WAY.wide : zone === 'place' ? 0 : WAY.wide * 0.5, last: goes === 'place' ? paceOf(P, to.k) : 0, fine, fine0: fine0 + run, straight: 1 - smooth((left - 8) / 25) });
  return { ...R, i: null, car: goes === 'place' ? null : to.car, k: goes === 'place' ? to.k : null, turnWay: way, a, gate: Infinity, door: -Infinity, from: run ? R.when(run) : 0, behind: !goesOn && v > 2 };
}
const MOST = 120;   // m drawn on behind the eye
// what is left of the old motion t s into the new one: x beside it and v quicker than it at the start, both gone after T with no jolt at either end
const easeOff = (x, v, t, T) => { if (t >= T) return 0; const q = t / T, q3 = q * q * q; return x * (1 - q3 * (10 - 15 * q + 6 * q * q)) + v * T * (q - q3 * (6 - 8 * q + 3 * q * q)); };
const OFF = { eye: 0.9, look: 1.3, more: 0.35, most: 4 };   // s; and for the look so much more to a radian it has to come round, and never longer than `most`
const lookOf = (from, to) => { const d = to.map((q, n) => q - from[n]); return [Math.atan2(d[2], d[0]), Math.atan2(d[1], Math.hypot(d[0], d[2]))]; };

export function createFlight({ S, P, plates = P.bays.map((_, n) => n), fov = 30, reduced = () => false, glide = GLIDE }) {
  let R = null, at = 'hub', i = 0, k = 0, u = 0, g = 0, gFrom = 0, gTo = 0, gT = 1, look = 1, lookFrom = 1, lookTo = 1, lookT = 1, end = 1, quick = 1, a = 0, round = 0, roundWay = 1;   // k: which of P.bays; u: its share of the way's time; g: 1 up the way, -1 down it; quick: its pace against the way's own, after a way was changed for another
  let seen = null, off = null, then = null, own = null;   // seen: where the eye is, and how it moves and turns; off: what it still has of the way it left; then: what it goes to once it has turned back; own: the one of P.bays its way was made for
  const see = (pos, way, wide, dt) => { const was = seen, still = { vel: [0, 0, 0], turn: [0, 0], wide: 0 }, vel = was && dt > 0 ? pos.map((q, n) => (q - was.pos[n]) / dt) : null;
    seen = { ...(vel && Math.hypot(...vel) < 150 ? { vel, turn: [near(way[0] - was.way[0]) / dt, (way[1] - was.way[1]) / dt], wide: (wide - was.fov) / dt } : was && !vel ? { vel: was.vel, turn: was.turn, wide: was.wide } : still), pos, way, fov: wide }; };   // (further in a frame than any flight: the picture was cut)
  const start = (way, up) => { R = way; then = null; own = k; u = up ? 0 : 1; g = gTo = up ? 1 : -1; gT = lookT = 1; look = lookTo = end = up ? 1 : 0; quick = 1; at = up ? 'out' : 'back'; };
  const turnBack = (up, looks = true) => { gFrom = g; gTo = up ? 1 : -1; gT = 0; at = up ? 'out' : 'back'; if (!looks) return; if (lookT === 1) end = up ? 1 : 0; lookFrom = look; lookTo = up ? 1 : 0; lookT = 0; };   // looks: it looks the way it came as well
  const goOn = (to, done = false) => { const e = seen, w = onward(S, P, { eye: e, to, fov, glide }), turns = w.behind && R && !done; const there = to.k !== undefined; if (there) k = to.k; else i = to.car;
    if (turns) { if (!then) turnBack(!(gTo > 0), false); then = to; at = there ? 'out' : 'back'; return; }
    start(w, true); at = there ? 'out' : 'back'; u = w.from; if (u > 0) quick = Math.max(0.3, Math.min(3, Math.hypot(...e.vel) / Math.max(0.5, R.pace(u, true))));
    const T = 1 / 240, next = w.after(u, true, quick * T), p = w.pose(u, 1, 1), q = w.pose(next === null ? 1 : next, 1, 1), l = lookOf(p.pos, p.target), m = lookOf(q.pos, q.target);
    const round = near(e.way[0] - l[0]), spin = e.turn[0] - near(m[0] - l[0]) / T, d = Math.abs(round) > 2.4 && round * spin > 0 ? round - Math.sign(round) * TAU : round;   // (nearly half round either way: on, as it turns)
    off = { t: 0, long: OFF.look + Math.abs(d) * OFF.more, pos: e.pos.map((o, n) => [o - p.pos[n], e.vel[n] - (q.pos[n] - p.pos[n]) / T]), way: [[d, spin], [e.way[1] - l[1], e.turn[1] - (m[1] - l[1]) / T]], fov: [e.fov - p.fov, e.wide - (q.fov - p.fov) / T] };
    // what is left of the old turning comes on top of the way's own: where the two together are too quick, it is let out over longer
    const D = 1 / 30, yaws = []; for (let v = u, j = 0; v !== null && j < 180; j++, v = w.after(v, true, D)) { const o = w.pose(v, 1, 1); yaws.push(lookOf(o.pos, o.target)); }
    const most = (long) => { let m = 0; for (let j = 1; j < yaws.length; j++) m = Math.max(m, Math.abs(near(yaws[j][0] - yaws[j - 1][0]) + easeOff(...off.way[0], j * D, long) - easeOff(...off.way[0], (j - 1) * D, long)) * Math.cos(yaws[j][1]) / D); return m; };
    let best = most(off.long); for (let long = off.long * 1.1; best > SPIN && long < OFF.most; long *= 1.1) { const m = most(long); if (m < best) { best = m; off.long = long; } } };
  const settle = () => { at = 'there'; k = R.k; a = R.a; roundWay = R.turnWay; round = 1; R = null; }, land = () => { at = 'hub'; R = off = seen = then = null; };
  const swingAt = () => { const d = near(a - middle(P, k)); if (Math.abs(d) > TURN.swing && Math.sign(d) === roundWay) roundWay = -roundWay; };
  const atHome = (car) => { if (!seen) return true; const h = hubPose(S, car); return Math.hypot(...h.pos.map((q, n) => q - seen.pos[n])) < 0.05 && Math.hypot(...seen.vel) < 0.2; };
  const step = (dt) => {
    if (at === 'there') { if (!reduced()) { round = Math.min(1, round + dt / 1.5); if (!whole(P, k)) swingAt(); const m = whole(P, k) ? 1 : 1 - 0.75 * smooth((Math.abs(near(a - middle(P, k))) - TURN.swing * 0.6) / (TURN.swing * 0.4)); a += roundWay * turnOf(P, k).rate * smooth(round) * m * dt; } return turnPose(P, k, a); }
    if (gT < 1) { gT = Math.min(1, gT + dt / BACK); g = mix(gFrom, gTo, smooth(gT)); } if (lookT < 1) { lookT = Math.min(1, lookT + dt / ROUND); look = mix(lookFrom, lookTo, smooth(lookT)); } quick += (1 - quick) * Math.min(1, dt * 3);
    if (then && Math.abs(g) > 0.6 && Math.sign(g) === gTo) { goOn(then, true); }   // it goes the right way now
    let next = g ? R.after(u, g > 0, Math.abs(g) * quick * dt) : u; if (next === null && gT < 1 && g * gTo < 0) next = g > 0 ? 1 : 0;   // (asked to turn round just as it came in: it waits there till it has)
    if (next === null && then) { goOn(then, true); return R.pose(u, look, end); } if (next === null && off && off.t + dt < off.long) next = g > 0 ? 1 : 0;   // (a short way: what is left of the old motion runs out first)
    if (next === null) { if (R.k !== null && g > 0) { settle(); return step(0); } land(); return null; } u = next;
    return R.pose(u, look, end);
  };
  const F = {
    to(from, plate) {
      const n = plates[plate]; if (n === undefined || S.bays[from] === undefined) throw new Error(`the way to the protos: no car ${from} or no plate ${plate}`);
      if (reduced()) { i = from; k = n; R = off = then = null; at = 'there'; a = within(P, [DOOR, 0], { k }).a; round = 0; return; }
      if (at === 'hub') { if (!atHome(from)) { goOn({ k: n }); return; } i = from; k = n; off = null; start(routeOf(S, P, { i, k, fov, glide }), true); return; }
      if (at === 'there') { if (n !== k) { const k0 = k; k = n; start(overOf(P, { k0, a, k, glide }), true); } return; }
      if (at === 'out' && n === k) return;
      if (R.i !== null && !then && own === n) { turnBack(true); return; }   // back on the very way it came by
      goOn({ k: n });
    },
    home(to) {
      if (at === 'hub') return; if (S.bays[to] === undefined) throw new Error(`the way to the protos: no car ${to}`); if (reduced()) { i = to; land(); return; }
      if (at === 'there') { i = to; start(routeOf(S, P, { i, k, fov, glide, turn: { a, way: roundWay } }), false); return; }
      if (at === 'back' && i === to) return;
      if (R.i === to && !then) { turnBack(false); return; }
      goOn({ car: to });
    },
    cut() { if (at !== 'hub') land(); },
    saw(pos, dir, wide, dt) { if (at === 'hub') see([...pos], lookOf([0, 0, 0], dir), wide, dt); },
    frame(dt) {
      if (at === 'hub') return null; let p = step(dt); if (!p) return null; let way = lookOf(p.pos, p.target);
      if (off) { off.t += dt; const t = off.t; p = { pos: p.pos.map((q, n) => q + easeOff(...off.pos[n], t, OFF.eye)), fov: p.fov + easeOff(...off.fov, t, off.long) }; way = way.map((q, n) => q + easeOff(...off.way[n], t, off.long)); const c = Math.cos(way[1]); p.target = [p.pos[0] + Math.cos(way[0]) * c, p.pos[1] + Math.sin(way[1]), p.pos[2] + Math.sin(way[0]) * c]; if (t >= off.long) off = null; }
      see(p.pos, way, p.fov, dt); return p;
    },
    state: () => ({ at, i, k: plates.indexOf(k), stage: !!P.bays[k].stage, hall: at === 'hub' || (!!R && (R.i !== null ? R.at(u) < R.gate - 20 : Math.hypot(seen.pos[0], seen.pos[2]) < S.rr + WAY.exit)), s: R ? R.at(u) : 0, long: R ? R.long : 0, speed: R ? Math.abs(g) * quick * R.pace(u, g > 0) : 0 }),
  };
  return F;
}
