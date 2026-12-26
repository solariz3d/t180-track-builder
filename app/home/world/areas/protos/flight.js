// app/home/world/areas/protos/flight.js: THE CAMERA'S WAY FROM A CAR OF THE HUB TO A CAR OF THE SMALL PLACE BEHIND IT, and back. Plain numbers, no three.js and no page: node can fly it.
// Low through the hub past the cars that stand on the way, out at the back, over the bridge, and into a slow turn round the plate. The way is made for the car it starts from, by hub/sizes.js and plan.js.
//
//   const F = createFlight({ S, P, fov, reduced, way })     S: hubSizes(N), P: protosPlan(...), fov: the hub camera's own; reduced() -> bool: it cuts instead. way: 'noses' | 'ring' (WAYS)
//     F.to(i, k)       from car i of the hub to plate k. On the way back it turns where it is; with the camera at another plate it goes over to k
//     F.home(i) -> car  back to car i. On the way there it turns where it is. The car it comes back to: another than i where it was still among the cars, and then the hub's own glide goes on from there
//     F.cut()          the hub's own camera has it at once
//     F.drag(rad)      the turn round a plate moved by hand
//     F.frame(dt, ready = true) -> { pos, target, fov, roll } or null: null when the hub's own camera has it. While ready is false (the cars there do not all stand yet) it goes slowly among the hub's and does not come where their place is in sight
//     F.state() -> { at: 'hub' | 'out' | 'there' | 'back', i, k, s, long, speed }
//   routeOf(S, P, { i, k, way, turn }) -> { long, at(s), hub, ... }  one way in one piece, s metres from the hub's car
//
// ONE BREATH: its speed is written on the way itself (paceOf): from nothing, past the cars, quickest over the bridge, down to the pace of the turn; and never faster than a bend allows. Turning
// back runs the same way the other way, so nothing it meets is new. The eye looks where the way goes a moment later, and is drawn to each car as it goes by.
import { toWorld, frameAt, CAM_LOCAL, TARGET_LOCAL } from '../../ringlayout.js';
import { CARS_R, BAY_R, R as PLACE_R, liftAt, place } from './plan.js';

const TAU = 2 * Math.PI, STEP = 0.25, STAND = 0.16;   // m between the points of a way; a plate's top over the floor
// past: m from the ring of cars, + outside; low: the eye's height by the cars; pace: m/s by the cars and over the bridge; hold: how much a car draws the eye; bank: rad in the sharpest bend; wide: the view on the way, degrees tall
export const WAYS = {
  noses: { past: 5.6, low: 1.15, pace: [9.5, 18], hold: 0.95, bank: 0, wide: 50 },
  ring: { past: -4.45, low: 1.0, pace: [9, 20], hold: 0.7, bank: 0.05, wide: 56 },
};
export const TURN = { r: 6.5, eye: 1.3, look: 0.55, fov: 40, rate: 0.085, swing: 0.7, whole: 6 };   // round a plate: m from its middle, the eye and what it looks at over its top, degrees tall, rad/s; past `whole` plates they stand too close to go all the way round, and it swings this far to each side
const BEND = 9, EASE = 1.1, BACK = 2, ROUND = 2.8, LOOK = 2;   // m/s2 sideways in a bend; s to be off, to turn back on the way, and for the eye to come round with it; rad/s the view turns at most
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)), mix = (a, b, t) => a + (b - a) * t, near = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// a corner of straight legs rounded: [x, z] points, each corner cut by its own radius
function rounded(pts) {
  const out = [pts[0].slice(0, 2)]; for (let i = 1; i + 1 < pts.length; i++) { const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), cut = Math.min(b[2] ?? 3, lu * 0.5, lv * 0.5);
    const p = [b[0] + u[0] / lu * cut, b[1] + u[1] / lu * cut], q = [b[0] + v[0] / lv * cut, b[1] + v[1] / lv * cut]; for (let j = 0; j <= 12; j++) { const t = j / 12, w = 1 - t; out.push([w * w * p[0] + 2 * w * t * b[0] + t * t * q[0], w * w * p[1] + 2 * w * t * b[1] + t * t * q[1]]); } }
  out.push(pts[pts.length - 1].slice(0, 2)); return out;
}
function evenly(pts, step = STEP) {   // the same line, a point every `step` or a little less; both its ends kept
  const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = s[s.length - 1], n = Math.max(2, Math.ceil(L / step)), out = []; let j = 0; for (let i = 0; i <= n; i++) { const d = L * i / n; while (j < s.length - 2 && s[j + 1] < d) j++; const t = s[j + 1] > s[j] ? (d - s[j]) / (s[j + 1] - s[j]) : 0; out.push([mix(pts[j][0], pts[j + 1][0], t), mix(pts[j][1], pts[j + 1][1], t)]); }
  return out;
}
// a row of numbers made soft over `wide` of its places; past an end it goes on as it came, so an end stays where it is
function soft(row, wide) {
  const n = row.length, m = Math.min(n - 1, Math.ceil(wide * 2.5)), w = Array.from({ length: m + 1 }, (_, k) => Math.exp(-0.5 * (k / wide) ** 2)), all = w.reduce((a, b, k) => a + (k ? 2 * b : b), 0);
  const at = (i) => (i < 0 ? 2 * row[0] - row[-i] : i >= n ? 2 * row[n - 1] - row[2 * (n - 1) - i] : row[i]);
  return row.map((_, i) => { let v = w[0] * row[i]; for (let k = 1; k <= m; k++) v += w[k] * (at(i - k) + at(i + k)); return v / all; });
}
const unrolled = (row) => { const out = [row[0]]; for (let i = 1; i < row.length; i++) out.push(out[i - 1] + near(row[i] - out[i - 1])); return out; };

// where the hub's own camera stands at car i, and what it looks at
export const hubPose = (S, i) => { const f = frameAt(S.bays[i], S.N, S.rr); return { pos: toWorld(f, CAM_LOCAL), target: toWorld(f, TARGET_LOCAL) }; };
// the camera on its turn round plate k, at the angle a, in the place's own metres
const eyeAt = (P, k, a) => { const b = P.bays[k]; return [b.x + TURN.r * Math.cos(a), b.z + TURN.r * Math.sin(a)]; };
const middle = (P, k) => Math.atan2(-P.bays[k].z, -P.bays[k].x);   // from plate k towards the place's middle
const whole = (P) => P.bays.length <= TURN.whole;
export function turnPose(P, k, a) { const [x, z] = eyeAt(P, k, a), p = place(P, x, z), b = P.bays[k], t = place(P, b.x, b.z), y = P.top + STAND; return { pos: [p[0], y + TURN.eye, p[1]], target: [t[0], y + TURN.look, t[1]], fov: TURN.fov }; }

// the piece from a point E on a line to the turn round plate k, met along it: where they touch, going round by `way` (1: the angle grows)
function touch(P, k, E, way) { const b = P.bays[k], dx = E[0] - b.x, dz = E[1] - b.z, d = Math.hypot(dx, dz); return Math.atan2(dz, dx) + way * Math.acos(Math.min(1, TURN.r / d)); }
const arc = (P, k, a0, a1) => { const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) * TURN.r / 0.2)); return Array.from({ length: n + 1 }, (_, j) => eyeAt(P, k, a0 + (a1 - a0) * j / n)); };

// from the end of the bridge to the plate. turn: null for one who comes, who settles a little way into the turn; else { a, way } where the camera is on it now
// plates that stand close: the eye comes to the middle side of one along its turn, and leaves from wherever on it. slant: the side it comes from
const slant = (P, k, from) => { const m = middle(P, k), e = eyeAt(P, k, m); return Math.sign(-(from[0] - e[0]) * -Math.sin(m) - (from[1] - e[1]) * Math.cos(m)) || 1; };
const ahead = (P, k, from, a = null) => { const m = middle(P, k), e = eyeAt(P, k, m), w = slant(P, k, from), c = Math.cos(m), n = Math.sin(m), pre = [e[0] + w * 3 * n + 1.1 * c, e[1] - w * 3 * c + 1.1 * n, 3]; return a === null ? [pre, e] : [[e[0] + 2.5 * c, e[1] + 2.5 * n, 3], eyeAt(P, k, a)]; };
const DOOR = -16;   // m from the place's middle: until here every way is the same
function inside(P, k, turn) {
  const E = [DOOR, 0], b = P.bays[k], side = Math.abs(b.z) > 0.5 ? Math.sign(b.z) : 1; let way = side, a0 = touch(P, k, E, way), a1;
  if (!whole(P)) return { pts: rounded([E, ...ahead(P, k, E, turn ? turn.a : null)]), way: turn ? turn.way : slant(P, k, E), a: turn ? turn.a : middle(P, k) };
  if (!turn) a1 = a0 + way * 0.5;
  else { a1 = turn.a; const ways = [1, -1].map((w) => { const t = touch(P, k, E, w), by = w * (((w * (a1 - t)) % TAU + TAU) % TAU); return { w, t, by }; }), best = ways.sort((p, q) => Math.abs(p.by) - Math.abs(q.by))[0]; way = best.w; a0 = best.t; a1 = a0 + best.by; }
  return { pts: [E, ...arc(P, k, a0, a1)], way, a: a1 };
}

// ---- a line made into a way: its heights, where the eye looks going each way, and its pace ----
// plan: { pts [x, z], y(point, share of the way) , ends: [pose, pose], draw: [{ x, y, z }] what the eye is drawn to, W, fast(x, z) 0..1 }
function made({ pts, y, ends, draw, W, fast, last }) {
  let line = evenly(pts); const xs = soft(line.map((p) => p[0]), 5), zs = soft(line.map((p) => p[1]), 5); line = evenly(xs.map((x, i) => [x, zs[i]]));
  const n = line.length - 1, step = line.reduce((q, p, i) => (i ? q + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0), 0) / n, long = n * step;
  const ys = soft(line.map((p, i) => y(p, i * step, long)), 8); { const d0 = ends[0].pos[1] - ys[0], d1 = ends[1].pos[1] - ys[n]; for (let i = 0; i <= n; i++) ys[i] += d0 * (1 - smooth(i * step / 7)) + d1 * (1 - smooth((n - i) * step / 7)); }
  const P3 = line.map((p, i) => [p[0], ys[i], p[1]]), clamp = (i) => Math.max(0, Math.min(n, i));
  const head = unrolled(line.map((_, i) => { const a = P3[clamp(i - 2)], b = P3[clamp(i + 2)]; return Math.atan2(b[2] - a[2], b[0] - a[0]); })), bend = soft(head.map((_, i) => (head[clamp(i + 4)] - head[clamp(i - 4)]) / ((clamp(i + 4) - clamp(i - 4)) * step)), 6);
  // where it looks, going up the way (g = 1) or down it: at the way a second on, drawn aside by what it passes, and at each end what the camera there looks at
  const turnOf = (pose) => [Math.atan2(pose.target[2] - pose.pos[2], pose.target[0] - pose.pos[0]), Math.atan2(pose.target[1] - pose.pos[1], Math.hypot(pose.target[0] - pose.pos[0], pose.target[2] - pose.pos[2]))];
  const looks = (g) => { const on = Math.round(7 / step), rows = P3.map((p, i) => { const j = i + g * on, q = P3[clamp(j)], over = Math.abs(j - clamp(j)) * step, h = head[clamp(j)] + (g < 0 ? Math.PI : 0); let d = [q[0] + Math.cos(h) * over - p[0], (q[1] - p[1]) * 0.5 - 0.25, q[2] + Math.sin(h) * over - p[2]]; const l = Math.hypot(...d) || 1; d = d.map((v) => v / l);
      for (const c of draw) { const v = [c.x - p[0], c.y - p[1], c.z - p[2]], m = Math.hypot(...v), ahead = (v[0] * d[0] + v[2] * d[2]) / m, k = W.hold * Math.exp(-(((m - 4) / 6.5) ** 2)) * smooth((ahead + 0.55) / 0.9); for (let a = 0; a < 3; a++) d[a] += v[a] / m * k; }
      const e0 = turnOf({ pos: p, target: ends[0].target }), e1 = turnOf({ pos: p, target: ends[1].target }), s = i * step, yaw = Math.atan2(d[2], d[0]), tilt = Math.atan2(d[1], Math.hypot(d[0], d[2])); return { yaw, tilt, e0, e1, w0: 1 - smooth(s / (g > 0 ? 9 : 13)), w1: 1 - smooth((long - s) / Math.min(17, long / 2)) }; });
    // the turn from what an end looks at to where the way goes, by the nearer side as it stands where the two are halfway
    let yaw = unrolled(rows.map((r) => r.yaw)); for (const [e, w] of [['e0', 'w0'], ['e1', 'w1']]) { const to = unrolled(rows.map((r) => r[e][0])), some = rows.map((r) => r[w]), at = some.reduce((q, v, i) => (Math.abs(v - 0.5) < Math.abs(some[q] - 0.5) ? i : q), 0), by = near(to[at] - yaw[at]) - (to[at] - yaw[at]); yaw = yaw.map((v, i) => mix(v, to[i] + by, some[i])); }
    const tilt = rows.map((r) => mix(mix(r.tilt, r.e0[1], r.w0), r.e1[1], r.w1)), end = (row) => { const s = soft(row, 7); return s; }; return { yaw: end(yaw), tilt: end(tilt) }; };
  const up = looks(1), down = looks(-1), apart = up.yaw.map((v, i) => down.yaw[i] - v), nil = (q) => q - TAU * Math.round(q / TAU), low = apart.map((v) => v - (apart[0] - nil(apart[0]))), high = apart.map((v) => v - (apart[n] - nil(apart[n])));   // how far apart the two looks are, counted from either end, where they are one
  const more = Math.max(1, Math.min(1.45, Math.sqrt(long / 95))), [slow, quick] = [W.pace[0] * more, W.pace[1]], first = 0.35, pace = line.map((p, i) => { const s = i * step, want = mix(slow, quick, fast(p)), off = first + 3.9 * s ** (2 / 3), on = last + 2.7 * (long - s) ** (2 / 3), swift = Math.max(...[up, down].map((q) => Math.abs(q.yaw[clamp(i + 1)] - q.yaw[clamp(i - 1)]) / 2 / step)), most = Math.min(Math.sqrt(BEND / Math.max(1e-3, Math.abs(bend[i]))), LOOK / Math.max(1e-3, swift)); return 1 / ((1 / want ** 3 + 1 / off ** 3 + 1 / on ** 3 + 1 / most ** 3) ** (1 / 3)); });
  const v = soft(pace, 6).map((q) => Math.max(0.3, q)), at = (row, s) => { const f = Math.max(0, Math.min(n, s / step)), i = Math.min(n - 1, Math.floor(f)); return mix(row[i], row[i + 1], f - i); };
  const px = P3.map((p) => p[0]), pz = P3.map((p) => p[2]);
  return { long, step, line: P3, pace: (s) => at(v, s), pose: (s, g, share, from = 0) => {   // g: 1 looking up the way, 0 down it; share: how much of its pace it has; from: the end it goes to, 0 or 1, by which side it turns round
    const p = [at(px, s), at(ys, s), at(pz, s)], a = at(up.yaw, s), yaw = a + at(from ? high : low, s) * (1 - g), tilt = mix(at(down.tilt, s), at(up.tilt, s), g), c = Math.cos(tilt), k = Math.min(1, at(v, s) * Math.abs(share) / W.pace[1]);
    return { pos: p, target: [p[0] + Math.cos(yaw) * c, p[1] + Math.sin(tilt), p[2] + Math.sin(yaw) * c], fov: mix(mix(W.wide, ends[0].fov, 1 - smooth(s / 14)), ends[1].fov, 1 - smooth((long - s) / Math.min(16, long / 2))), roll: W.bank * Math.max(-1, Math.min(1, at(bend, s) / 0.12)) * share * k }; } };
}

const lean = (a, r) => [r * Math.cos(a), r * Math.sin(a)];
// from car i to where the way out begins, in the world's metres; the corners are legs' ends with the radius each is cut by
function hall(S, i, way) {
  const { rr, bays } = S, a0 = bays[i], to = S.back.a, d = near(a0 - to), side = Math.sign(d) || 1, far = Math.abs(d) * rr, W = WAYS[way], at = (m, r) => lean(to + side * m / rr, rr + r), out = [[...at(far, Math.hypot(CAM_LOCAL[0], CAM_LOCAL[2]))]], round = (from, till, r) => { for (let m = from; m > till; m -= 1.5) out.push([...at(m, r), 1]); };
  const gapEdge = 9.5;   // m from the way out's line to the car beside it, with a full ring
  if (way === 'ring' && far > gapEdge + 9) { const c = far - 5.6; out.push([...at(far - 3.4, 6.6), 3], [...at(c, 2.6), 2.5], [...at(c - 0.5, -2.6), 2.5]); round(c - 3.4, 7.5, W.past); out.push([...at(3.6, W.past + 0.5), 2], [...at(0.7, W.past + 4), 3]); }
  else { const r = WAYS.noses.past; if (far > gapEdge + 9) { out.push([...at(far - 5, 7.6), 3]); round(far - 10, 9, r); } else out.push([...at(Math.max(4.4, far * 0.62), 7.2), 3]); out.push([...at(3.6, r + 1.2), 3], [...at(0.8, r + 4.4), 3]); }
  out.push([...lean(to, rr + 15), 3]); return out;
}
export function routeOf(S, P, { i, k, way = 'noses', turn = null, fov = 30 }) {
  const W = WAYS[way]; if (!W) throw new Error(`the way to the protos: no way '${way}'`); if (!P.bays[k] || S.bays[i] === undefined) throw new Error(`the way to the protos: no car ${i} or no plate ${k}`);
  const In = inside(P, k, turn), pts = [...rounded(hall(S, i, way)), ...rounded([lean(P.a, S.rr + 15), lean(P.a, P.c + DOOR - 2)]), ...In.pts.map(([x, z]) => place(P, x, z))];
  const onLine = (p) => { const c = Math.cos(P.a), s = Math.sin(P.a); return p[0] * c + p[1] * s; }, floor = (p) => (Math.hypot(...p) < P.bridge.from ? 0 : liftAt(P, onLine(p)));
  const ends = [{ ...hubPose(S, i), fov }, turnPose(P, k, In.a)], y = (p) => { const r = onLine(p), b = smooth((r - S.edge + 4) / 12); return floor(p) + mix(W.low, mix(1.5, STAND + TURN.eye, smooth((r - P.c + PLACE_R) / 14)), Math.hypot(...p) > S.edge - 4 ? b : 0); };
  const mid = (P.bridge.up + P.c - PLACE_R) / 2, fast = (p) => { const r = Math.hypot(...p); return r < S.rr + 12 ? 0 : Math.exp(-(((onLine(p) - mid) / (onLine(p) < mid ? 17 : 13)) ** 2)); };
  const draw = [...S.bays.filter((_, j) => j !== i).map((a) => ({ x: S.rr * Math.cos(a), y: 0.75, z: S.rr * Math.sin(a) })), ...P.bays.filter((_, j) => j !== k).map((b) => { const [x, z] = place(P, b.x, b.z); return { x, y: P.top + 0.7, z }; })];
  const R = made({ pts, y, ends, draw, W, fast, last: TURN.rate * TURN.r }), door = (() => { let q = 0; while (q < R.line.length - 1 && onLine([R.line[q][0], R.line[q][2]]) < P.c + DOOR - 1.5) q++; return q * R.step; })(), gate = (() => { let q = 0; while (q < R.line.length - 1 && onLine([R.line[q][0], R.line[q][2]]) < S.rr + 17) q++; return q * R.step; })();
  return { ...R, i, k, turnWay: In.way, a: In.a, gate, door };   // between gate and door (metres along it) every way is the same line
}
// from the turn round one plate to the turn round another, across the place's middle
export function overOf(P, { k0, a, k, way = 'noses' }) {
  const b0 = P.bays[k0], b1 = P.bays[k], h = Math.atan2(b1.z - b0.z, b1.x - b0.x), w = Math.sign(near(middle(P, k0) - h)) || 1, off = h + w * Math.PI / 2, from = a + near(off - a), settle = off - w * 0.5;
  const close = !whole(P), e0 = eyeAt(P, k0, middle(P, k0)), e1 = eyeAt(P, k, middle(P, k)), over = [(e0[0] + e1[0]) * 0.36, (e0[1] + e1[1]) * 0.36, 4], end = close ? middle(P, k) : settle;
  const pts = (close ? rounded([eyeAt(P, k0, a), over, ...ahead(P, k, over)]) : [...arc(P, k0, a, from), ...arc(P, k, off, settle)]).map(([x, z]) => place(P, x, z));
  const ends = [turnPose(P, k0, a), turnPose(P, k, end)], R = made({ pts, y: () => P.top + STAND + TURN.eye, ends, draw: [], W: { ...WAYS[way], pace: [6, 6], wide: TURN.fov }, fast: () => 0, last: TURN.rate * TURN.r }); return { ...R, i: null, k, turnWay: close ? slant(P, k, over) : -w, a: end, gate: Infinity, door: -Infinity };
}

export function createFlight({ S, P, fov = 30, reduced = () => false, way = 'noses' }) {
  let R = null, at = 'hub', i = 0, k = 0, s = 0, g = 0, gTo = 0, gT = 0, gFrom = 0, look = 1, a = 0, round = 0, roundWay = 1, then = null, free = 1;   // free: 0 while it waits for the cars it goes to, 1 with nothing to wait for. g: the share of its pace it has, up the way + and down it -; round: how far the turn's own pace has come up
  const drive = (to, over) => { gFrom = g; gTo = to; gT = 0; gLen = over; }; let gLen = EASE, lookT = 1, lookFrom = 1, lookTo = 1, end = 0; const face = (to) => { if (look === 1 || look === 0) end = to; lookFrom = look; lookTo = to; lookT = 0; };
  const settle = () => { at = 'there'; k = R.k; a = R.a; roundWay = R.turnWay; round = 1; R = null; g = 0; const t = then; then = null; if (t) t(); };
  const land = () => { at = 'hub'; R = null; g = 0; const t = then; then = null; if (t) t(); };
  const swingAt = () => { const m = middle(P, k), d = near(a - m); if (Math.abs(d) > TURN.swing && Math.sign(d) === roundWay) roundWay = -roundWay; };
  const F = {
    way: (w) => { if (!WAYS[w]) throw new Error(`the way to the protos: no way '${w}'`); way = w; },
    to(from, plate) {
      if (!P.bays[plate] || S.bays[from] === undefined) throw new Error(`the way to the protos: no car ${from} or no plate ${plate}`); then = null;
      if (reduced()) { i = from; k = plate; R = null; at = 'there'; g = 0; a = inside(P, k, null).a; round = 0; return; }
      if (at === 'hub') { i = from; k = plate; R = routeOf(S, P, { i, k, way, fov }); s = 0; g = 0; look = 1; lookT = 1; free = 1; at = 'out'; drive(1, EASE); return; }
      if (at === 'there') { if (plate === k) return; R = overOf(P, { k0: k, a, k: plate, way }); s = 0; g = 0; look = 1; lookT = 1; at = 'out'; drive(1, EASE); return; }
      if (plate !== R.k) { if (R.i !== null && s < R.door) { const q = routeOf(S, P, { i: R.i, k: plate, way, fov }); s += q.gate - R.gate; R = q; k = plate; } else { then = () => F.to(i, plate); } }
      if (at === 'back') { at = 'out'; drive(1, BACK); face(1); }
    },
    home(to) {
      then = null; if (at === 'hub') return to; if (S.bays[to] === undefined) throw new Error(`the way to the protos: no car ${to}`); if (reduced()) { i = to; land(); return to; }
      if (at === 'there') { i = to; R = routeOf(S, P, { i, k, way, fov, turn: { a, way: roundWay } }); s = R.long; g = 0; look = 0; lookT = 1; end = 0; at = 'back'; drive(-1, EASE); return to; }
      if (R.i === null) { then = () => F.home(to); return to; }   // between two plates: from the one it is going to
      if (to !== R.i && s > R.gate) { const q = routeOf(S, P, { i: to, k: R.k, way, fov, turn: { a: R.a, way: R.turnWay } }); s += q.gate - R.gate; R = q; } i = R.i; if (at === 'out') { at = 'back'; drive(-1, BACK); face(0); } return i;
    },
    cut() { then = null; if (at !== 'hub') land(); },
    drag(rad) { if (at === 'there') { a += rad; if (!whole(P)) { const m = middle(P, k); a = m + Math.max(-TURN.swing, Math.min(TURN.swing, near(a - m))); } round = 0; } },
    frame(dt, ready = true) {
      if (at === 'hub') return null;
      if (at === 'there') { if (!reduced()) { round = Math.min(1, round + dt / 1.5); if (!whole(P)) swingAt(); const m = whole(P) ? 1 : 1 - 0.75 * smooth((Math.abs(near(a - middle(P, k))) - TURN.swing * 0.6) / (TURN.swing * 0.4)); a += roundWay * TURN.rate * smooth(round) * m * dt; } return { ...turnPose(P, k, a), roll: 0 }; }
      gT += dt; g = mix(gFrom, gTo, smooth(gT / gLen)); if (lookT < 1) { lookT = Math.min(1, lookT + dt / ROUND); look = mix(lookFrom, lookTo, smooth(lookT)); }
      if (R.i !== null && at === 'out' && s < R.gate) free = ready ? Math.min(1, free + dt / 1.2) : Math.max(0, free - dt / 0.8); else free = 1;
      const held = Math.min(0.4, smooth((R.gate - 13 - s) / 14)), k1 = mix(held, 1, smooth(free));
      s += g * R.pace(s) * k1 * dt; if (g > 0 && s >= R.long) { settle(); return F.frame(0); } if (g < 0 && s <= 0) { land(); return null; }
      return R.pose(s, look, g * k1, end);
    },
    state: () => ({ at, i, k, hall: at === 'hub' || (!!R && R.i !== null && s < R.gate - 6), s, long: R ? R.long : 0, speed: R ? Math.abs(g) * R.pace(s) : 0 }),
  };
  return F;
}
