// app/home/intro/road.js: THE ROAD OF THE INTRO, from what the builder's core wrote down (track.js, made by tools/intro/make_track.js), and THE DRIVE on it. Pure: no page, no GPU.
//
// The stretch is laid end to end for ever: at(s) takes any distance. Its cross-section is the builder's cup (src/core/adapter.js cupProfile, the bowl): the surface has turned by
// c times SHAPE at a share of its half width, and stands straight in its last quarter.
//   at(s) -> { P, L, U, T, w, c }      the road's middle at s metres, its left, up and forward, width and cup (radians)
//   on(s, v) -> { P, N, T }            the surface v metres from the middle along it, left +: the point, the way it faces, forward
//   section(v, w, c) -> [x, y, psi]    the cross-section: across, up, and how far it has turned there
//   driver({ feet, steer }) -> drive(t)    the car at t seconds, on the line planned for it: below
(function (root) {
'use strict';
const track = typeof module !== 'undefined' && module.exports ? require('./track.js') : root.T180IntroTrack;
const bytes = (s) => { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < b.length; i++) b[i] = t.charCodeAt(i); return b; };
const F = new Float32Array(bytes(track.data).buffer), N = track.n, LONG = track.length, STEP = LONG / (N - 1), ROW = 11;
const ON = [0, 1, 2].map((i) => F[(N - 1) * ROW + i] - F[i]);   // how far on each stretch lies from the one before
const SHAPE = [0, 0.17419, 0.55484, 1, 1];   // (app/test/home-intro-road.test.js holds them to the core)
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

function at(s) {
  const lap = Math.floor(s / LONG), f = clamp((s - lap * LONG) / STEP, 0, N - 1 - 1e-6), i = Math.floor(f), u = f - i, a = i * ROW, b = a + ROW, get = (k) => F[a + k] + (F[b + k] - F[a + k]) * u;
  const L = unit([get(3), get(4), get(5)]), U0 = [get(6), get(7), get(8)], T = unit(cross(L, U0));
  return { P: [0, 1, 2].map((k) => get(k) + lap * ON[k]), L, U: cross(T, L), T, w: get(9), c: get(10) };
}
function section(v, w, c) {
  const h = w / 2, m = Math.min(Math.abs(v), h), q = h / 4, sg = v < 0 ? -1 : 1; let x = 0, y = 0, psi = 0;
  for (let i = 0; i < 4 && m > i * q; i++) { const len = Math.min(q, m - i * q), a = c * SHAPE[i], b = a + c * (SHAPE[i + 1] - SHAPE[i]) * len / q; for (let k = 0; k < 4; k++) { const p = a + (b - a) * (k + 0.5) / 4; x += Math.cos(p) * len / 4; y += Math.sin(p) * len / 4; } psi = b; }
  return [sg * x, y, sg * psi];
}
function on(s, v) {
  const r = at(s), [x, y, psi] = section(v, r.w, r.c), cs = Math.cos(psi), sn = Math.sin(psi);
  return { P: r.P.map((p, k) => p + r.L[k] * x + r.U[k] * y), N: r.U.map((u, k) => u * cs - r.L[k] * sn), T: r.T };
}

// ---- the line, planned over the whole stretch ----
// High on the outside wall where the road bends, the higher the harder it bends, and through the bottom where it goes over from one bend to the next. The height wanted at each place is spread over PLAN metres both ways,
// so the car is on its way up before the bend is there. LINE: m, from the road's edge to the inner side of the white line; no tyre goes past it.
const HZ = 120, TIME = 64, SPEED = 62, FROM = 158, SLIDE = 52 * Math.PI / 180, ROUND = 1 / 74, HARD = 1.12, PLAN = 20, LINE = 1.65, TYRE = 0.2;   // TIME: s, a little more than the intro may last; FROM: where it begins, high in the first bend; ROUND: the bend that counts as a whole one; HARD: the hardest there is on this road; TYRE: m, half a tyre's width
const dotp = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const bendAt = (s) => { const a = at(s - 3).T, b = at(s + 3).T; let d = Math.atan2(b[0], b[2]) - Math.atan2(a[0], a[2]); d = Math.atan2(Math.sin(d), Math.cos(d)); return clamp(d / 6 / ROUND, -1.2, 1.2); };
/** The line for a car whose farthest tyre stands `reach` m from its middle: s -> metres up the wall, left +. */
function lineFor(reach) {
  const n = N - 1, want = Float64Array.from({ length: n }, (_, i) => { const b = bendAt(i * STEP), k = Math.min(1, Math.abs(b) / HARD); return -Math.sign(b) * k ** 0.6 * (at(i * STEP).w / 2 - LINE - reach); }), v = new Float64Array(n), m = Math.ceil(PLAN * 3 / STEP);
  let sum = 0; const w = Array.from({ length: 2 * m + 1 }, (_, j) => { const e = Math.exp(-0.5 * ((j - m) * STEP / PLAN) ** 2); sum += e; return e; }); for (let i = 0; i < n; i++) for (let j = -m; j <= m; j++) v[i] += want[(i + j + n) % n] * w[j + m] / sum;
  return (s) => { const f = ((s % LONG) + LONG) % LONG / STEP, i = Math.floor(f), u = f - i, p = (k) => v[(i + k + n) % n], [a, b, c, d] = [p(-1), p(0), p(1), p(2)]; return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))); };
}

// ---- the drive, HZ steps a second, worked out as far as it is asked for ----
//   driver({ feet, steer }) -> drive(t)      feet: [[across, along] of each wheel from the car's middle], front left, front right, rear left, rear right; steer: themes/wheelsteer.js, or null: the wheels stay straight
//   drive(t) -> { s, v, slip, bend, P, N, T, fwd, side, left, yaw, rolled, lift, slid }      P, N: where the car's middle stands and which way is up, by its four feet on the road; T: the way it goes; fwd, side: its own nose and left; slip: how far
//       its body is turned off its way; yaw: where each wheel points, off its nose; rolled: m each has rolled; lift: m each foot stands over that plane, the road being hollow; slid: 0 to 1, the smoke each makes
const FEET = [[0.8, 1.35], [-0.8, 1.35], [0.8, -1.35], [-0.8, -1.35]], BEFORE = 120, WARM = 90, W = 31;   // BEFORE: steps kept from before the first moment, for the spray that is in the air already
function driver({ feet = FEET, steer = null } = {}) {
  const line = lineFor(Math.max(...feet.map(([x, z]) => Math.hypot(x, z))) + TYRE), most = BEFORE + HZ * TIME + 2, F = new Float64Array(most * W), dt = 1 / HZ; let have = 0, slip = 0.95, turn = 0, yaws = null, last = null, rolled = [0, 0, 0, 0];
  function step(i) {
    const s = FROM + SPEED * (i - BEFORE) * dt, v = line(s), ahead = bendAt(s + 11);   // the body goes before the road does
    turn += ((Math.sign(ahead) * Math.abs(ahead) ** 1.25 * SLIDE - slip) * 44 - turn * 8) * dt; slip += turn * dt;   // a heavy tail: it comes late and swings past
    const way = less(on(s + 0.5, line(s + 0.5)).P, on(s - 0.5, line(s - 0.5)).P), speed = Math.hypot(...way) * SPEED, r = at(s); let { P, N } = on(s, v), T, side, fwd, toes;
    for (let k = 0; k < 2; k++) {   // its feet are where its body is turned to, and its body lies on its feet
      const d = dotp(way, N), cs = Math.cos(slip), sn = Math.sin(slip); T = unit(way.map((q, j) => q - N[j] * d)); const left = cross(N, T); fwd = T.map((q, j) => q * cs + left[j] * sn); side = left.map((q, j) => q * cs - T[j] * sn);
      const up = cross(r.T, unit(cross(N, r.T))), over = unit(cross(N, r.T)); toes = feet.map(([x, z]) => { const o = side.map((q, j) => q * x + fwd[j] * z); return on(s + dotp(o, r.T), v + dotp(o, over)).P; });
      N = unit(cross(less(toes[0], toes[3]), less(toes[1], toes[2]))); if (dotp(N, up) < 0) N = N.map((q) => -q); P = [0, 1, 2].map((j) => (toes[0][j] + toes[1][j] + toes[2][j] + toes[3][j]) / 4);
    }
    const omega = last ? dotp(side, less(fwd, last)) / dt : 0, lag = -slip; last = fwd;
    if (steer && i > -WARM) yaws = steer.step(yaws, { speed, fwd: 1, lag, omega, rs: feet, dt });
    feet.forEach((rs, k) => { if (!yaws) { rolled[k] += speed * dt; return; } const t = steer.target({ speed, fwd: 1, lag, omega, r: rs }); rolled[k] += (t.vx * Math.sin(yaws[k]) + t.vz * Math.cos(yaws[k])) * dt; });
    if (i < 0) return; const o = i * W; F.set([s, v, slip, ...P, ...N, ...T, ...fwd, ...(yaws || [0, 0, 0, 0]), ...rolled, ...toes.map((q) => dotp(less(q, P), N)), ...(yaws ? yaws.map((y) => steer.smoke(steer.slip(y))) : [0, 0, 1, 1].map((q) => q * Math.min(1, Math.abs(slip) / 1.5)))], o);
  }
  for (let i = -WARM; i < 0; i++) step(i);
  return (t) => {
    const f = clamp(t * HZ + BEFORE, 0, most - 1.001), i = Math.floor(f), u = f - i; while (have < i + 2) step(have++);
    const a = i * W, get = (k) => F[a + k] + (F[a + W + k] - F[a + k]) * u, v3 = (k) => [get(k), get(k + 1), get(k + 2)], v4 = (k) => [get(k), get(k + 1), get(k + 2), get(k + 3)], N = unit(v3(6)), T = unit(v3(9)), fwd = unit(v3(12)), s = get(0);
    return { s, v: get(1), slip: get(2), bend: bendAt(s), P: v3(3), N, T, left: cross(N, T), fwd, side: cross(N, fwd), yaw: v4(15), rolled: v4(19), lift: v4(23), slid: v4(27) };
  };
}

const api = { at, on, section, driver, lineFor, bendAt, FEET, LINE, TYRE, LONG, STEP, ON, SPEED, SLIDE, TIME, cross, unit };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.T180IntroRoad = api;
})(typeof self !== 'undefined' ? self : this);
