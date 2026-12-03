// racingline.js: a racing line across the road's width, written beside the AI line as ai/t180_racing_line.csv (D691 P1b).
//
//   racingLine(path, segments, opts) -> { u, rows, infeasible, jumps, marginM, car }   (rows per metre, m/s inside, each with its offset u)
//   solveLine(stations, { closed }) -> u[]                                             (the solver alone, on any surface)
//   lineOn(path, segments, S, stations, opts) -> racingLine's result but marginM     (the line and its profile over given stations)
//   encodeRacingLine(line) -> Buffer                                                   (the CSV)
//
// WHY. The AI line (ailine.js) runs down the road's centre, and the speed profile beside it (speedprofile.js) is that line's. A
// fast driver does not drive there: on wide banked and cupped roads he uses the width, and a speed for one line is not a speed for
// another. This file finds a line across the width, then reads the speed profile on IT, so an AI driver has a line and a speed that
// belong together. fast_lane.ai is not changed.
//
// THE LINE: the least curvature in the road's own banked frame. Each station i of the path has an offset u_i across the road: arc
// length along its cross-section (src/geom/profile.js, as the mesh and the AI line read it; + is left), so the point P_i(u_i) lies ON the
// surface, up a cupped wall as well as across a flat. The cost is the sum over stations of (L̂_i · κ⃗_i)² ds, κ⃗_i the line's own
// curvature vector (the non-uniform second difference of P) and L̂_i the surface's left at the line's point (the surface normal crossed
// with the line's tangent): the turn the tyres must hold. The curve the road imposes over crests and through loops (the part along
// the normal) is not the line's to choose, and is not counted. Each u_i stays inside the road's edges less MARGIN_M.
// NOT the least time: riding a cupped wall is carried by the wall's own curve, which this cost does not count, so on a half-pipe lap (F2) the
// line turns less than the centreline and is slower (14.00 s against 13.13 s at the same car; D691 P1b hand-back §0).
// Solved by Gauss-Newton with Levenberg damping: the residual's derivative in u taken numerically (EPS_U, probing inward), the damped banded
// normal system solved exactly (a closed lap's wrap by the Woodbury identity), a step kept only if it lowers the cost, stations at an edge
// that would go further held there (an active set), until no offset moves STOP_M or MAX_ITER steps.
//
// PINNED to the centre (u = 0): every station over a jump's flight, within PIN_JUMP_M before its lip and PIN_AFTER_M after its landing, so the jump windows
// are the centreline's own (speedprofile.js jumpWindows); on a pinned station the line IS the path's own sample.
//
// THE PROFILE on the line: speedprofile.js speedProfile on the line's own samples (its points, its tangent and curvature from its
// points, the surface normal at its points), with each step the line's own length, at the same stations and s as the AI line's
// profile, so the two files' rows are the same metres of road (s_m is the centreline's arc length; offset_m says where across).
'use strict';
const Prof = require('../geom/profile.js');
const { speedProfile, HEADER, LANDING_SEARCH_M } = require('./speedprofile.js');

// THE MARGIN, from each edge to the line: half the car's track (suspensions.ini TRACK=1.8, front and rear) plus half a tyre (tyres.ini
// WIDTH=0.45), 1.125 m from the line to the tyre's outer wall (exo_memory/research/t180_car_how_it_works_2026-11-27.md:113, :121), and
// 0.875 m clear of the edge: 2.0 m
const MARGIN_M = 2.0;
// the stations held at the centre either side of a jump's flight, so the take-off and the landing are the centreline's
const PIN_JUMP_M = 30;
// after a landing the pin runs through the landing road the jump's window is read from (speedprofile.js jumpWindows, LANDING_SEARCH_M: the car flies
// straight from a centre lip, so the road it can land on is the centreline's), then PIN_JUMP_M more to leave the centre. Pinned only PIN_JUMP_M, a
// bent landing road gave the line its own window: on F7 turned, a take-off ceiling of 955.7 km/h where the centreline's is 836.3.
const PIN_AFTER_M = LANDING_SEARCH_M + PIN_JUMP_M;
const MAX_ITER = 200, STOP_M = 1e-6, EPS_U = 1e-5, DAMP0 = 1e-3;
const FILE = 't180_racing_line.csv';
const LINE_HEADER = `${HEADER},offset_m`;

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 0 ? mul(a, 1 / l) : [0, 0, 0]; };

/**
 * Solve A x = b for a symmetric positive-definite A given as a band of width 2 (d0[i] = A[i][i], d1[i] = A[i][i+1], d2[i] = A[i][i+2])
 * plus `corner` entries outside the band ([[j, k, value]], both orders listed), all inside rows {0, 1, n−2, n−1}. Returns x.
 */
function solveBanded(d0, d1, d2, corner, rhs) {
  const n = d0.length, L0 = new Float64Array(n), L1 = new Float64Array(n), L2 = new Float64Array(n);   // L[i][i], L[i][i-1], L[i][i-2]
  for (let i = 0; i < n; i++) {
    const a2 = i >= 2 ? d2[i - 2] : 0, a1 = i >= 1 ? d1[i - 1] : 0;
    if (i >= 2) L2[i] = a2 / L0[i - 2];
    if (i >= 1) L1[i] = (a1 - (i >= 2 ? L2[i] * L1[i - 1] : 0)) / L0[i - 1];
    const s = d0[i] - L1[i] * L1[i] - L2[i] * L2[i];
    if (!(s > 0)) throw new Error('racingLine: the normal system are not positive definite');
    L0[i] = Math.sqrt(s);
  }
  const back = (b) => {
    const y = new Float64Array(n), x = new Float64Array(n);
    for (let i = 0; i < n; i++) y[i] = (b[i] - (i >= 1 ? L1[i] * y[i - 1] : 0) - (i >= 2 ? L2[i] * y[i - 2] : 0)) / L0[i];
    for (let i = n - 1; i >= 0; i--) x[i] = (y[i] - (i + 1 < n ? L1[i + 1] * x[i + 1] : 0) - (i + 2 < n ? L2[i + 2] * x[i + 2] : 0)) / L0[i];
    return x;
  };
  const x0 = back(rhs);
  if (!corner.length) return x0;
  // Woodbury: (A + E K Eᵀ)⁻¹ b = A⁻¹b − Z (I + K Eᵀ Z)⁻¹ K Eᵀ A⁻¹b, Z = A⁻¹E, with E the unit columns of the corner rows
  const idx = [...new Set(corner.flatMap(([j, k]) => [j, k]))].sort((a, b) => a - b), m = idx.length, at = new Map(idx.map((v, i) => [v, i]));
  const K = Array.from({ length: m }, () => new Float64Array(m));
  for (const [j, k, v] of corner) K[at.get(j)][at.get(k)] += v;
  const Z = idx.map((c) => { const e = new Float64Array(n); e[c] = 1; return back(e); });   // Z[c] is column c of A⁻¹E
  const M = Array.from({ length: m }, (_, r) => Float64Array.from({ length: m }, (_, c) => (r === c ? 1 : 0) + idx.reduce((acc, q, t) => acc + K[r][t] * Z[c][q], 0)));
  const kx = Float64Array.from({ length: m }, (_, r) => idx.reduce((acc, q, t) => acc + K[r][t] * x0[q], 0));
  // M y = kx, by Gaussian elimination with partial pivoting (m ≤ 4)
  const A = M.map((row, r) => [...row, kx[r]]);
  for (let c = 0; c < m; c++) {
    let p = c; for (let r = c + 1; r < m; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    if (Math.abs(A[c][c]) < 1e-300) throw new Error('racingLine: the closed lap\'s wrap is singular');
    for (let r = c + 1; r < m; r++) { const f = A[r][c] / A[c][c]; for (let k = c; k <= m; k++) A[r][k] -= f * A[c][k]; }
  }
  const y = new Float64Array(m);
  for (let r = m - 1; r >= 0; r--) { let s = A[r][m]; for (let k = r + 1; k < m; k++) s -= A[r][k] * y[k]; y[r] = s / A[r][r]; }
  const x = Float64Array.from(x0);
  for (let c = 0; c < m; c++) for (let i = 0; i < n; i++) x[i] -= Z[c][i] * y[c];
  return x;
}

/**
 * The least-curvature offsets. stations[i] = { at(u) -> { p, e, n } (the surface point, d p/du and the surface normal) | null over a
 * flight, lo, hi (the offsets allowed), pin (true: u stays 0), p0 (the point at u = 0) }. Returns u (Float64Array).
 * gripMu (leasttime.js, one of its starts): the cost is instead the turn the GRIP must hold, max(0, |L̂ · κ⃗| − gripMu · max(0, Û · κ⃗)): what
 * is left of the turn after the share the surface's own curve carries (a car pressed into a wall at the curve κn is turned by it, up to mu times
 * that push). Unset, the racing line's cost, unchanged.
 */
function solveLine(stations, { closed = false, gripMu } = {}) {
  const n = stations.length;
  if (n < 8) throw new Error(`racingLine: needs at least 8 stations, got ${n}`);
  const fixed = stations.map((s) => !!s.pin || !s.at || !(s.hi > s.lo));
  // the start: the centre, or the nearest allowed offset to it; a pinned station or a flight at 0; a road too narrow for the margin at its middle
  const u = Float64Array.from(stations, (s) => (s.pin || !s.at ? 0 : !(s.hi > s.lo) ? (s.lo + s.hi) / 2 : Math.min(Math.max(0, s.lo), s.hi)));
  const nb = (i, d) => { const j = i + d; return j >= 0 && j < n ? j : closed ? (j + n) % n : -1; };
  const state = (uu) => stations.map((s, i) => (s.at ? s.at(uu[i]) : { p: s.p0, e: [0, 0, 0], n: [0, 1, 0] }));
  // one row's residual: sqrt(ds) times the turn in the surface's plane, L̂ · κ⃗, κ⃗ the non-uniform second difference of the three points.
  // The step lengths and L̂ move with the points, so the derivative is taken of the whole of it (a forward difference of EPS_U), not of the
  // second difference with the steps frozen: frozen, a ring's line is pulled IN, because its points' second difference grows with the radius
  // while the curvature (1/ρ) falls
  const res = (pa, pi, pc, ni) => {
    const h0 = Math.hypot(...sub(pi, pa)), h1 = Math.hypot(...sub(pc, pi));
    if (!(h0 > 1e-9 && h1 > 1e-9)) return null;
    const ca = 2 / (h0 * (h0 + h1)), cc = 2 / (h1 * (h0 + h1)), cb = -(ca + cc), Lh = unit(cross(ni, unit(sub(pc, pa))));
    const kv = add(add(mul(pa, ca), mul(pi, cb)), mul(pc, cc));
    return Math.sqrt((h0 + h1) / 2) * (gripMu === undefined ? dot(Lh, kv) : Math.max(0, Math.abs(dot(Lh, kv)) - gripMu * Math.max(0, dot(ni, kv))));
  };
  // the rows of the cost: one per station with both neighbours, centred on a station with a surface
  const rowsOf = (uu, st) => {
    // the probe goes toward the inside of the allowed span, so it never reads past an edge
    const eps = stations.map((s, i) => (uu[i] + EPS_U <= s.hi ? EPS_U : -EPS_U));
    const plus = stations.map((s, i) => (s.at && !fixed[i] ? s.at(uu[i] + eps[i]) : null)), rows = [];
    for (let i = 0; i < n; i++) {
      const a = nb(i, -1), c = nb(i, 1);
      if (a < 0 || c < 0 || !stations[i].at) continue;
      const r = res(st[a].p, st[i].p, st[c].p, st[i].n);
      if (r === null) continue;
      const d = (q, v) => (v === null ? 0 : (v - r) / eps[q]);
      rows.push({ j: [a, i, c], r, g: [
        plus[a] ? d(a, res(plus[a].p, st[i].p, st[c].p, st[i].n)) : 0,
        plus[i] ? d(i, res(st[a].p, plus[i].p, st[c].p, plus[i].n)) : 0,
        plus[c] ? d(c, res(st[a].p, st[i].p, plus[c].p, st[i].n)) : 0,
      ] });
    }
    return rows;
  };
  const cost = (rows) => rows.reduce((s, x) => s + x.r * x.r, 0);
  // the cost alone, for a trial step: the same residuals as rowsOf, without the probes (a trial that is refused never needs them)
  const costAt = (st) => {
    let J = 0;
    for (let i = 0; i < n; i++) {
      const a = nb(i, -1), c = nb(i, 1);
      if (a < 0 || c < 0 || !stations[i].at) continue;
      const r = res(st[a].p, st[i].p, st[c].p, st[i].n);
      if (r !== null) J += r * r;
    }
    return J;
  };
  let st = state(u), rows = rowsOf(u, st), J = cost(rows);
  let damp = -1;   // set on the first iteration, a multiple (DAMP0) of the mean free diagonal
  for (let it = 0; it < MAX_ITER; it++) {
    // the gradient, to hold a station at an edge it would go past
    const grad = new Float64Array(n);
    for (const x of rows) for (let t = 0; t < 3; t++) grad[x.j[t]] += 2 * x.g[t] * x.r;
    const free = Uint8Array.from({ length: n }, (_, i) => {
      if (fixed[i]) return 0;
      const s = stations[i];
      if (u[i] <= s.lo + 1e-9 && grad[i] > 0) return 0;   // at the right edge, wanting to go further right
      if (u[i] >= s.hi - 1e-9 && grad[i] < 0) return 0;   // at the left edge, wanting to go further left
      return 1;
    });
    const d0 = new Float64Array(n), d1 = new Float64Array(n), d2 = new Float64Array(n), rhs = new Float64Array(n), corner = [];
    for (const x of rows) for (let p = 0; p < 3; p++) {
      const jp = x.j[p]; if (!free[jp]) continue;
      rhs[jp] -= x.g[p] * x.r;
      for (let q = 0; q < 3; q++) {
        const jq = x.j[q]; if (!free[jq]) continue;
        const v = x.g[p] * x.g[q];
        if (jp === jq) d0[jp] += v;
        else if (jq === jp + 1) d1[jp] += v; else if (jq === jp + 2) d2[jp] += v;
        else if (jq === jp - 1 || jq === jp - 2) continue;   // the lower half: the band is symmetric
        else corner.push([jp, jq, v]);
      }
    }
    let mean = 0, nf = 0; for (let i = 0; i < n; i++) if (free[i]) { mean += d0[i]; nf++; }
    if (!nf) break;
    mean /= nf;
    for (let i = 0; i < n; i++) if (!free[i]) { d0[i] = 1; d1[i] = 0; d2[i] = 0; if (i >= 1) d1[i - 1] = 0; if (i >= 2) d2[i - 2] = 0; rhs[i] = 0; }
    if (damp < 0) damp = DAMP0 * mean;
    // the step, kept inside the edges, with Levenberg's damping added to the free diagonal: a step that does not lower the cost is tried again with
    // four times the damping, and one that does lowers it by three. Without it a uniform shift across a straight costs nothing, so the bare
    // Gauss-Newton step there was any size, the edges clipped it, and halving it took 200 iterations of 5 to 9 tries each without converging
    // (a 1,136-station lap still moving 3 cm an iteration at the last); the damping only bounds the step, so the least-curvature line is the same
    let moved = 0, next = null, nst = null, nJ = Infinity;
    for (let tries = 0; tries < 30; tries++) {
      const dd = Float64Array.from(d0, (v, i) => (free[i] ? v + damp : v));
      const delta = solveBanded(dd, d1, d2, corner, rhs);
      next = Float64Array.from(u, (v, i) => (free[i] ? Math.min(stations[i].hi, Math.max(stations[i].lo, v + delta[i])) : v));
      nst = state(next); nJ = costAt(nst);
      if (nJ < J) { damp = Math.max(damp / 3, 1e-12 * mean); break; }
      damp *= 4;
    }
    if (!(nJ < J)) break;
    for (let i = 0; i < n; i++) moved = Math.max(moved, Math.abs(next[i] - u[i]));
    u.set(next); st = nst; rows = rowsOf(u, st); J = cost(rows);
    if (moved < STOP_M) break;
  }
  return u;
}

/** The stations of a built path, its closing sample dropped on a closed lap: each with its cross-section, edges less the margin, and pins. */
function stationsOf(path, segments, marginM) {
  const all = path.samples, closed = !!path.closed;
  const S = closed && Math.abs(all[all.length - 1].s - path.lengthM) < 1e-6 ? all.slice(0, -1) : all.slice();
  const segS0 = []; { let a = all[0].s; for (const g of segments) { segS0.push(a); a += g.length; } }
  const flights = segments.map((g, k) => (g.kind === 'gap' ? [segS0[k] - PIN_JUMP_M, segS0[k] + g.length + PIN_AFTER_M] : null)).filter(Boolean);
  const L = path.lengthM, near = (s) => flights.some(([a, b]) => (s >= a && s <= b) || (closed && (s + L >= a && s + L <= b || s - L >= a && s - L <= b)));
  return { S, stations: S.map((sm) => {
    const g = segments[sm.seg];
    if (g.kind !== 'road') return { at: null, pin: true, p0: sm.pos, lo: 0, hi: 0 };
    // sealed: a frozen copy, so offsetAt adds its running sums (src/geom/profile.js sealed: the same pieces in the same order, bit-identical); unsealed, each
    // call summed every knot from the centre out, 160 s of a 12,525-station lap's racing line
    const P = Prof.sealed(Prof.readAt(g, sm.s - segS0[sm.seg])), lo = P.u[0] + marginM, hi = P.u[P.u.length - 1] - marginM;
    const at = (u) => {
      const [X, Y] = Prof.offsetAt(P, u), [nl, nu] = Prof.normalAt(P, u);
      return { p: add(sm.pos, add(mul(sm.L, X), mul(sm.U, Y))), e: add(mul(sm.L, nu), mul(sm.U, -nl)), n: unit(add(mul(sm.L, nl), mul(sm.U, nu))) };
    };
    // a road narrower than twice the margin: the line keeps to the middle of it
    return hi > lo ? { at, lo, hi, pin: near(sm.s), p0: sm.pos } : { at, lo: (lo + hi) / 2, hi: (lo + hi) / 2, pin: near(sm.s), p0: sm.pos };
  }) };
}

/**
 * The racing line of a built path (buildPath's, lifted as exported) and its segments, with the speed profile read on it.
 * opts.car as speedProfile's; opts.marginM (MARGIN_M by default).
 */
function racingLine(path, segments, opts = {}) {
  if (!path || !Array.isArray(path.samples) || path.samples.length < 2) throw new Error('racingLine: needs a built path with samples');
  if (!Array.isArray(segments) || !segments.length) throw new Error('racingLine: needs the path\'s segments');
  const marginM = opts.marginM === undefined ? MARGIN_M : opts.marginM;
  if (!(Number.isFinite(marginM) && marginM >= 0)) throw new Error(`racingLine: the margin must be a number at or above 0, got ${marginM}`);
  const { S, stations } = stationsOf(path, segments, marginM);
  return { ...lineOn(path, segments, S, stations, opts), marginM };
}

/**
 * The line over given stations (solveLine's) of a path whose samples S they stand on, with the speed profile read on it. racingLine's own
 * work, open so a surface that is not the builder's (a mesh read, for calibration) is solved and read the same way.
 */
function lineOn(path, segments, S, stations, opts = {}) {
  return profileOn(path, segments, S, stations, solveLine(stations, { closed: !!path.closed }), opts);
}

/** Any line u over the stations, with the speed profile read on it: lineOn's second half, open so leasttime.js reads its line the same way. */
function profileOn(path, segments, S, stations, u, opts = {}) {
  const closed = !!path.closed, n = S.length;
  // the line's samples: on a pinned station the path's own; elsewhere its point, the surface's normal, and a tangent and curvature from its points
  const P = stations.map((s, i) => (s.pin || !s.at ? S[i].pos : s.at(u[i]).p));
  const nb = (i, d) => { const j = i + d; return j >= 0 && j < n ? j : closed ? (j + n) % n : i; };
  const T = P.map((_, i) => unit(sub(P[nb(i, 1)], P[nb(i, -1)])));
  const step = P.map((p, i) => { const k = nb(i, 1); return k === i ? 0 : Math.hypot(...sub(P[k], p)); });
  const samples = S.map((sm, i) => {
    if (stations[i].pin || !stations[i].at) return sm;
    const a = nb(i, -1), c = nb(i, 1), arc = (a === i ? 0 : step[a]) + (c === i ? 0 : step[i]);
    const nv = stations[i].at(u[i]).n, Ti = T[i], U = unit(sub(nv, mul(Ti, dot(nv, Ti)))), Lv = cross(U, Ti);
    return { s: sm.s, seg: sm.seg, pos: P[i], T: Ti, U, L: Lv, kvec: arc > 0 ? mul(sub(T[c], T[a]), 1 / arc) : [0, 0, 0] };
  });
  const sp = speedProfile({ samples, closed, lengthM: path.lengthM }, segments, { car: opts.car, stepM: step });
  // each metre's offset, by the same interpolation as the rows (speedprofile.js: linear between the stations, by s)
  let i = 0;
  const rows = sp.rows.map((r) => {
    const s = S[0].s + r.s;
    while (i + 1 < n && S[i + 1].s <= s) i++;
    const k = i + 1 < n ? i + 1 : closed ? 0 : i, span = k === i ? 0 : (S[k].s - S[i].s > 0 ? S[k].s - S[i].s : S[k].s - S[i].s + path.lengthM);
    const t = span > 0 ? Math.min(1, (s - S[i].s) / span) : 0;
    return { ...r, u: u[i] + (u[k] - u[i]) * t };
  });
  return { u, rows, infeasible: sp.infeasible, jumps: sp.jumps, car: sp.car, samples };
}

/** The CSV bytes: the speed profile's columns, then offset_m (metres across the road from its centre, + left), to the millimetre. */
function encodeRacingLine(line) {
  if (!line || !Array.isArray(line.rows) || !line.rows.length) throw new Error('encodeRacingLine: needs a line with rows');
  const k = (x) => (x * 3.6).toFixed(1), m = (x) => x.toFixed(3);
  const lines = [LINE_HEADER];
  for (const r of line.rows) lines.push(`${r.s},${m(r.pos[0])},${m(r.pos[1])},${m(r.pos[2])},${k(r.v)},${k(r.floor)},${k(r.ceiling)},${r.air ? 1 : 0},${r.holds ? 1 : 0},${m(r.u)}`);
  return Buffer.from(lines.join('\n') + '\n', 'utf8');
}

module.exports = { racingLine, lineOn, profileOn, stationsOf, solveLine, encodeRacingLine, MARGIN_M, PIN_JUMP_M, PIN_AFTER_M, FILE, LINE_HEADER };
