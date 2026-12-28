// app/home/intro/road.js: THE ROAD OF THE INTRO, from what the builder's core wrote down (track.js, made by tools/intro/make_track.js), and THE DRIVE on it. Pure: no page, no GPU.
//
// The stretch is laid end to end for ever: at(s) takes any distance. Its cross-section is the builder's cup (src/core/adapter.js cupProfile, the bowl): the surface has turned by
// c times SHAPE at a share of its half width, and stands straight in its last quarter.
//   at(s) -> { P, L, U, T, w, c }      the road's middle at s metres, its left, up and forward, width and cup (radians)
//   on(s, v) -> { P, N, T }            the surface v metres from the middle along it, left +: the point, the way it faces, forward
//   section(v, w, c) -> [x, y, psi]    the cross-section: across, up, and how far it has turned there
//   drive(t) -> { s, v, slip, bend }   the car at t seconds: how far along, how high up the wall, how far its body is turned off its way, how hard the road bends (left +)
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

// ---- the drive, worked out once, HZ times a second ----
const HZ = 120, TIME = 64, SPEED = 62, FROM = 158, SLIDE = 52 * Math.PI / 180, ROUND = 1 / 74;   // TIME: s, a little more than the intro may last; FROM: where it begins, high in the first bend; ROUND: the bend that counts as a whole one
const bendAt = (s) => { const a = at(s - 3).T, b = at(s + 3).T; let d = Math.atan2(b[0], b[2]) - Math.atan2(a[0], a[2]); d = Math.atan2(Math.sin(d), Math.cos(d)); return clamp(d / 6 / ROUND, -1.2, 1.2); };
let trip = null;
function tripOf() {
  if (trip) return trip; const n = HZ * TIME + 1, dt = 1 / HZ, T = { v: new Float32Array(n), slip: new Float32Array(n), bend: new Float32Array(n) };
  let v = -5.6, k = 1, slip = 0.95, turn = 0;
  for (let i = -90; i < n; i++) {
    const s = FROM + SPEED * i * dt, now = bendAt(s), ahead = bendAt(s + 11);   // the body goes before the road does
    if (i >= 0) { T.v[i] = v; T.slip[i] = slip; T.bend[i] = k; }
    k = now; v += (-now * 6.1 - v) * (1 - Math.exp(-dt * 5)); turn += ((Math.sign(ahead) * Math.abs(ahead) ** 1.25 * SLIDE - slip) * 44 - turn * 8) * dt; slip += turn * dt;   // a heavy tail: it comes late and swings past
  }
  return (trip = T);
}
const read = (a, t) => { const f = clamp(t, 0, TIME) * HZ, i = Math.min(a.length - 2, Math.floor(f)); return a[i] + (a[i + 1] - a[i]) * (f - i); };
const drive = (t) => { const T = tripOf(); return { s: FROM + SPEED * t, v: read(T.v, t), slip: read(T.slip, t), bend: read(T.bend, t) }; };

const api = { at, on, section, drive, bendAt, LONG, STEP, ON, SPEED, SLIDE, TIME, cross, unit };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.T180IntroRoad = api;
})(typeof self !== 'undefined' ? self : this);
