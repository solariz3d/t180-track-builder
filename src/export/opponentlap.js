// opponentlap.js: DOES THE CAR MAKER'S OWN OPPONENT GET ROUND ON THIS LINE? Nothing is started: its driving rule, read from the mod's published source (the opponent script of v0.13.0),
// is worked out over a line and the road under it.
//
//   lapOf(road, line, { skill, hold, luck })  -> { round, time, top, off: [{ at, over }], flights: [{ at, long, high }], stood }
//       road   { p: [[x, z]], y, lean, w, tar(i, v) }: closed, evenly spaced, every list one entry a point, the last point not the first once more. tar(i, v): how high the road is v m to the right of its middle
//       line   { x, y, z, left, right, up }: the driving line's points and how far the road's edges are to its left and right, as ai/fast_lane.ai holds them. up, if given: the road's own up at each point [x, y, z];
//              a bend then counts along the banked road, as their rule has it. Without it the road is taken as level across
//       skill  -1 weakest to 1 strongest: moves every trait to that end of its range       luck: the seed of the wandering from side to side
//       hold   m/s2 the car is pressed to the road at 100 m/s, growing with its speed. Not the car's own figure: a lower one, which every car has to spare
//       watch  (metre, m to the right of the road's middle, m/s, height) at every step
//       off    where its middle left the road, and by how much; the lap is `round` when it came back to the start with none, and flew nowhere higher than BACK
//
// WHAT THE RULE IS: it aims at the middle between the line's two side distances, but takes its speed from how the LINE bends, looking as far ahead as it needs to brake. It knows nothing of crests, gaps, walls or other
// cars. In the air nothing steers it. So a line may slow it before a crest by bending more than the road does, while the aim stays in the road's middle.
'use strict';

const G = 9.81, TOP = 1000 / 3.6, BACK = 2;   // BACK: from that height on it no longer counts itself on the road
const TRAITS = { accel: [18, 3], brake: [27.5, 5], corner: [65, 7.5], eager: [2.5, 0.5], centre: [1, 0.2], preview: [0.25, 0.05], wander: [0.4, 0.2] };
const EDGE = { from: 2, rate: 10 }, WANDER = { radius: 100, length: 200 }, SIDE = 80, STEP = 1 / 200;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

/** The line as they read it: a place at a metre, and how it bends there, sideways to the road, measured over the step they use. */
function reader(line) {
  const n = line.x.length, s = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; s[i + 1] = s[i] + Math.hypot(line.x[j] - line.x[i], line.y[j] - line.y[i], line.z[j] - line.z[i]); }
  const all = s[n], each = all / n;
  const find = (m) => { m = ((m % all) + all) % all; let i = Math.min(n - 1, Math.floor(m / each)); while (s[i] > m) i--; while (s[i + 1] <= m && i < n - 1) i++; return [i, (m - s[i]) / (s[i + 1] - s[i])]; };
  const at = (m) => { const [i, u] = find(m), j = (i + 1) % n; return [line.x[i] + (line.x[j] - line.x[i]) * u, line.y[i] + (line.y[j] - line.y[i]) * u, line.z[i] + (line.z[j] - line.z[i]) * u]; };
  const turn = (m, step) => { const a = at(m - step), b = at(m), c = at(m + step), f = unit(c[0] - b[0], c[1] - b[1], c[2] - b[2]), g = unit(b[0] - a[0], b[1] - a[1], b[2] - a[2]); return [(f[0] - g[0]) / step, (f[1] - g[1]) / step, (f[2] - g[2]) / step, f, g]; };
  const bendAt = (m) => { const far = turn(m, 75), step = clamp(0.15 / Math.max(Math.hypot(far[0], far[1], far[2]), 1e-6), 5, 50), t = turn(m, step), [dx, , dz] = unit(t[3][0] + t[4][0], 0, t[3][2] + t[4][2]); if (!line.up) return t[0] * -dz + t[2] * dx; const [i, u] = find(((m % all) + all) % all), a = line.up[i], b = line.up[(i + 1) % n], q = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * u), e = unit(t[3][0] + t[4][0], t[3][1] + t[4][1], t[3][2] + t[4][2]), S = unit(e[1] * q[2] - e[2] * q[1], e[2] * q[0] - e[0] * q[2], e[0] * q[1] - e[1] * q[0]); return t[0] * S[0] + t[1] * S[1] + t[2] * S[2]; };   // + to the right
  const bends = Float64Array.from({ length: Math.ceil(all) }, (_, m) => bendAt(m)), side = (m) => { const [i, u] = find(m), j = (i + 1) % n; return [line.left[i] + (line.left[j] - line.left[i]) * u, line.right[i] + (line.right[j] - line.right[i]) * u]; };
  return { all, at, side, bend: (m) => bends[Math.floor(((m % all) + all) % all) % bends.length] };
}

// a slow wave with no beat, the same for the same seed, about as large as theirs
const wave = (t, seed) => 0.35 * Math.sin(2.1 * t + seed) + 0.25 * Math.sin(3.7 * t + 2.3 * seed) + 0.15 * Math.sin(6.1 * t + 5.1 * seed);

function lapOf(road, line, { skill = 0, hold = 0, luck = 1, watch = null } = {}) {
  const T = Object.fromEntries(Object.entries(TRAITS).map(([k, [base, spread]]) => [k, base + spread * skill])), L = reader(line), n = road.p.length, off = [], flights = [];
  const start = L.at(0), ahead = L.at(4), [tx, , tz] = unit(ahead[0] - start[0], 0, ahead[2] - start[2]);
  let i = 0, m = 0, x = start[0], z = start[2], y = start[1], vx = tx, vy = 0, vz = tz, t = 0, top = 0, still = 0, air = null, out = null, last = 0;
  for (let d = Infinity, k = 0; k < n; k++) { const e = Math.hypot(road.p[k][0] - x, road.p[k][1] - z); if (e < d) { d = e; i = k; } }
  for (; t < 900; t += STEP) {
    // where on the road it is: the piece it is over, how far along and how far to the right of the middle
    let u = 0, ux = 1, uz = 0, long = 1;
    for (let k = 0; k < 40; k++) { const a = road.p[i], b = road.p[(i + 1) % n]; long = Math.hypot(b[0] - a[0], b[1] - a[1]); ux = (b[0] - a[0]) / long; uz = (b[1] - a[1]) / long; u = ((x - a[0]) * ux + (z - a[1]) * uz) / long; if (u > 1) i = (i + 1) % n; else if (u < 0) { const c = road.p[(i - 1 + n) % n]; if (((x - c[0]) * (a[0] - c[0]) + (z - c[1]) * (a[1] - c[1])) / ((a[0] - c[0]) ** 2 + (a[1] - c[1]) ** 2) > 1) break; i = (i - 1 + n) % n; } else break; }
    const j = (i + 1) % n, a = road.p[i], right = (x - a[0]) * -uz + (z - a[1]) * ux, f = clamp(u, 0, 1), half = (road.w[i] + (road.w[j] - road.w[i]) * f) / 2, reachOf = clamp(right, -half, half), high = (k, v) => road.tar(k, v);
    const floor = high(i, reachOf) * (1 - f) + high(j, reachOf) * f, rise = (high(j, reachOf) - high(i, reachOf)) / long, lean = (high(i, clamp(reachOf + 0.5, -half, half)) - high(i, clamp(reachOf - 0.5, -half, half))) / 1;
    const N = unit(-rise * ux + lean * uz, 1, -rise * uz - lean * ux), F = unit(ux, rise, uz), S = unit(-uz, lean, ux);
    let h = (y - floor) * N[1]; const vn = vx * N[0] + vy * N[1] + vz * N[2];
    if (h <= 0) { y = floor; h = 0; if (vn < 0) { vx -= vn * N[0]; vy -= vn * N[1]; vz -= vn * N[2]; } }
    // its progress along the line
    { const q = L.at(m), r = L.at(m + 6), [qx, qy, qz] = unit(r[0] - q[0], r[1] - q[1], r[2] - q[2]); m += (x - q[0]) * qx + (y - q[1]) * qy + (z - q[2]) * qz; }
    const contact = clamp(1 - (h - 0.15) / 0.35, 0, 1), vl = vx * F[0] + vy * F[1] + vz * F[2], vs = vx * S[0] + vy * S[1] + vz * S[2], v = Math.hypot(vl, vs); top = Math.max(top, v);
    if (watch) watch(m, right, v, h);
    if (Math.abs(right) > half && !out) { out = { at: Math.round(m), over: 0 }; off.push(out); } if (out) { out.over = Math.max(out.over, Math.abs(right) - half); if (Math.abs(right) <= half) out = null; if (out && out.over > 40) break; }
    if (h > 0.5) { air = air || { at: Math.round(m), long: 0, high: 0 }; air.long = Math.round(m - air.at); air.high = Math.max(air.high, h); } else if (air) { flights.push(air); air = null; }
    if (m >= L.all) return { round: !off.length && flights.every((q) => q.high < BACK), time: t, top, off, flights, stood: false };
    if (v < 0.5) { still += STEP; if (still > 20) return { round: false, time: t, top, off, flights, stood: true }; } else still = 0;
    if (m > last + 1 || t === 0) last = m;
    let ax = 0, ay = -G, az = 0;
    if (h < BACK) {
      const reach = clamp(v * v / (2 * T.brake), 20, 350), cap = (b) => Math.min(TOP, Math.sqrt(T.corner / Math.max(Math.abs(b), 1e-6))); let allowed = cap(L.bend(m));
      for (let k = 1; k <= 16; k++) { const d = reach * k / 16; allowed = Math.min(allowed, Math.sqrt(cap(L.bend(m + d)) ** 2 + 2 * T.brake * d)); }
      const see = Math.max(v * T.preview, 8); let b = 0; for (let k = 0; k < 4; k++) b += L.bend(m + see * (k + 0.5) / 4) / 4;
      const q = L.at(m), [left, rightOf] = L.side(m), wide = Math.max((left + rightOf) / 2, 1), e = (x - q[0]) * S[0] + (y - q[1]) * S[1] + (z - q[2]) * S[2] - (rightOf - left) / 2;
      const aim = wave(m / WANDER.length * Math.PI, luck * 17.3) * T.wander * wide * clamp(1 - Math.abs(b) * WANDER.radius, 0, 1), past = Math.max(Math.abs(e) - EDGE.from * wide, 0) * Math.sign(e);
      const side = clamp(v * v * b + (-(T.centre * (e - aim) + EDGE.rate * past) - vs) / T.preview, -SIDE, SIDE) * clamp(v / 6, 0, 1) * contact, go = clamp((allowed - vl) * T.eager, -T.brake, T.accel) * contact, press = hold * v / 100 * contact;
      // sideways and along, the pull of the earth is made good by their rule; it is not where the car leaves the road
      const gs = G * S[1] * contact, gf = G * F[1] * contact; ax += S[0] * (side + gs) + F[0] * (go + gf) - N[0] * press; ay += S[1] * (side + gs) + F[1] * (go + gf) - N[1] * press; az += S[2] * (side + gs) + F[2] * (go + gf) - N[2] * press;
    }
    vx += ax * STEP; vy += ay * STEP; vz += az * STEP; x += vx * STEP; y += vy * STEP; z += vz * STEP;
  }
  if (air) flights.push(air);   // given up while it flew
  return { round: false, time: t, top, off, flights, stood: false };
}

module.exports = { lapOf, TRAITS };
