// leasttime.js: a least-time line across the road's width, written beside the racing line as ai/t180_time_line.csv (D691 P1c).
//
//   timeLine(path, segments, opts) -> { u, rows, infeasible, jumps, car, samples, lapS, startLapS, startFrom, evals, marginM }
//   timeLineOn(path, segments, S, stations, opts) -> the same but marginM (over given stations: a surface that is not the builder's, for calibration)
//   lapOf(path, segments, S, stations, u, opts) -> { lapS, bad }       (one line's time, by the same evaluator)
//
// WHY. The racing line (racingline.js) turns least in the road's plane, and that is not the least time: on a cupped lap the wall's own curve
// carries a car round, which a cost of the turn does not count, so the least-turn line on F2 laps in 14.00 s and the centreline in 13.13 s
// (D691 P1b). This line is searched for its TIME, as the speed profile reads it.
//
// THE TIME of a line u (offsets across the road, as racingline.js's: arc length along the cross-section, + left): the line's samples as
// racingline.js profileOn builds them (its points on the surface, its tangent and curvature from its points, the surface's normal), the holds and
// the braking and thrust passes of speedprofile.js (holdsOf, drive: the profile's own code, not a copy) with each step the line's own length,
// and the lap the sum over steps of the step over the mean of its two ends' speeds (0.1 m/s at least). A line is better when it has no more
// stations the car cannot drive (no speed holds, or the floor out of reach) and a shorter lap: the first, so the search never buys time by
// leaving the car nothing that holds (holdAt then gives a least-bad speed, which can be fast).
//
// THE SEARCH, coarse to fine: from the best of three starts (the racing line, the least-grip-demand line of racingline.js solveLine with
// gripMu the car's mu, and the centreline), for each level (a hat of half-width H metres, a step of D
// metres), for each control every H metres along the road, the line is pushed by D times the hat (1 at the control, 0 at H either side), left,
// then right, kept while it is better (at most PUSH times one way); SWEEPS passes per level. Only the stations a push moves (and the two either
// side, whose tangent and curvature read them) are rebuilt; the passes run over the whole road each time, so the time is the lap's. Pinned
// stations (racingline.js stationsOf: jumps) never move, and each offset stays inside the road's edges less the margin. A fixed number of tries,
// never a clock, so an export's bytes do not depend on the machine.
'use strict';
const RL = require('./racingline.js'), SP = require('./speedprofile.js'), { kmh } = require('../validate/limits.js');

const LEVELS = Object.freeze([{ h: 160, d: 1 }, { h: 80, d: 0.5 }, { h: 40, d: 0.25 }, { h: 20, d: 0.1 }]);
const SWEEPS = 2, PUSH = 4, MIN_MPS = 0.1, BETTER_S = 1e-6;
const FILE = 't180_time_line.csv';   // written as ai/t180_time_line.csv, beside ai/t180_racing_line.csv

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 0 ? mul(a, 1 / l) : [0, 0, 0]; };

/** The time of lines over one set of stations: rebuilt where a line moves, timed by speedprofile.js's passes. */
function evaluator(path, segments, S, stations, car) {
  const closed = !!path.closed, n = S.length, vcap = kmh(car.vmaxKmh);
  const nb = (i, d) => { const j = i + d; return j >= 0 && j < n ? j : closed ? (j + n) % n : i; };
  const free = stations.map((s) => !(s.pin || !s.at));
  const u = new Float64Array(n), P = new Array(n), Nv = new Array(n), T = new Array(n), step = new Float64Array(n), samples = new Array(n);
  // as racingline.js profileOn: a pinned station is the path's own sample; elsewhere the point and normal at u, a tangent from the neighbours' points
  const pointAt = (i) => { if (!free[i]) { P[i] = S[i].pos; return; } const a = stations[i].at(u[i]); P[i] = a.p; Nv[i] = a.n; };
  const tangentAt = (i) => { T[i] = unit(sub(P[nb(i, 1)], P[nb(i, -1)])); };
  const stepAt = (i) => { const k = nb(i, 1); step[i] = k === i ? 0 : Math.hypot(...sub(P[k], P[i])); };
  const sampleAt = (i) => {
    if (!free[i]) { samples[i] = S[i]; return; }
    const a = nb(i, -1), c = nb(i, 1), arc = (a === i ? 0 : step[a]) + (c === i ? 0 : step[i]);
    const nv = Nv[i], Ti = T[i], U = unit(sub(nv, mul(Ti, dot(nv, Ti)))), Lv = cross(U, Ti);
    samples[i] = { s: S[i].s, seg: S[i].seg, pos: P[i], T: Ti, U, L: Lv, kvec: arc > 0 ? mul(sub(T[c], T[a]), 1 / arc) : [0, 0, 0] };
  };
  let H = null, lips = null, touch = null;
  const holdOf = (i) => { H.st[i] = SP.frameOf(samples[i]); if (lips.has(i)) return; H.hold[i] = touch(i) ? SP.holdAt(H.st[i], car) : { floor: 0, ceiling: vcap, holds: true }; };
  const all = (f) => { for (let i = 0; i < n; i++) f(i); };
  function full(uu) {
    u.set(uu); all(pointAt); all(tangentAt); all(stepAt); all(sampleAt);
    H = SP.holdsOf(samples, segments, S[0].s, closed, car);
    lips = new Set(H.jumps.filter((j) => j.take >= 0).map((j) => j.take));
    touch = (i) => H.isRoad(i) || H.isRoad(i ? i - 1 : closed ? n - 1 : i);
  }
  // the stations within `d` of a set (walking the neighbours, wrapping on a closed lap), in order, each once
  const around = (idx, d) => { const seen = new Set(); for (const i of idx) for (let k = -d; k <= d; k++) seen.add(nb(i, k)); return [...seen]; };
  /** Moves the stations idx to their new offsets (uNew, the same order) and rebuilds what reads them; returns what to put back. */
  function move(idx, uNew) {
    const t1 = around(idx, 1), t2 = around(idx, 2);
    const keep = { idx, u: idx.map((i) => u[i]), P: idx.map((i) => [P[i], Nv[i]]), T: t1.map((i) => T[i]), step: t1.map((i) => step[i]), t1, t2,
      smp: t2.map((i) => samples[i]), st: t2.map((i) => H.st[i]), hold: t2.map((i) => H.hold[i]) };
    idx.forEach((i, k) => { u[i] = uNew[k]; pointAt(i); });
    t1.forEach(tangentAt); t1.forEach(stepAt); t2.forEach(sampleAt); t2.forEach(holdOf);
    return keep;
  }
  function undo(k) {
    k.idx.forEach((i, m) => { u[i] = k.u[m]; [P[i], Nv[i]] = k.P[m]; });
    k.t1.forEach((i, m) => { T[i] = k.T[m]; step[i] = k.step[m]; });
    k.t2.forEach((i, m) => { samples[i] = k.smp[m]; H.st[i] = k.st[m]; H.hold[i] = k.hold[m]; });
  }
  /** The lap and the count of stations the car cannot drive, on the line as it stands. */
  function time() {
    const v = SP.drive(H.st, H.hold, H.isRoad, closed, (i) => step[i], car);
    let lap = 0, bad = 0;
    for (let i = 0; i < n; i++) {
      if (!H.hold[i].holds || v[i] < H.hold[i].floor - 1e-3) bad++;
      const k = nb(i, 1); if (k !== i && (closed || i < n - 1)) lap += step[i] / Math.max(MIN_MPS, (v[i] + v[k]) / 2);
    }
    return { lapS: lap, bad };
  }
  return { full, move, undo, time, u, free, n, samples, step };
}

const better = (a, b) => a.bad < b.bad || (a.bad === b.bad && a.lapS < b.lapS - BETTER_S);

/** The least-time line over given stations: the search above, then the profile read on it (racingline.js profileOn). */
function timeLineOn(path, segments, S, stations, opts = {}) {
  const car = { ...SP.PROFILE_CAR, ...(opts.car || {}) }, closed = !!path.closed, n = S.length;
  for (const k of Object.keys(SP.PROFILE_CAR)) if (!(Number.isFinite(car[k]) && car[k] >= 0)) throw new Error(`timeLine: the car's ${k} must be a number at or above 0, got ${car[k]}`);
  const E = evaluator(path, segments, S, stations, car), clamp = (i, x) => Math.min(stations[i].hi, Math.max(stations[i].lo, x));
  const centre = Float64Array.from(stations, (st, i) => (E.free[i] ? clamp(i, 0) : 0));
  const racing = opts.start ? Float64Array.from(opts.start) : RL.solveLine(stations, { closed });
  if (racing.length !== n) throw new Error(`timeLine: the start must be ${n} offsets, got ${racing.length}`);
  const grip = RL.solveLine(stations, { closed, gripMu: car.mu });
  // the three starts, timed; the search starts from the best (on a tie, the earlier in this list)
  const starts = [['racing line', racing], ['least grip demand', grip], ['centreline', centre]].map(([name, uu]) => { E.full(uu); return { name, uu, t: E.time() }; });
  let best = starts[0]; for (const x of starts.slice(1)) if (better(x.t, best.t)) best = x;
  E.full(best.uu);
  const startFrom = best.name, fromRacing = starts[0].t, fromGrip = starts[1].t, fromCentre = starts[2].t;
  let cur = best.t, evals = 3;
  const start = cur;
  // the stations' distance along the road from each control, for the hat (by s, wrapping on a closed lap)
  const s = S.map((sm) => sm.s - S[0].s), L = closed ? path.lengthM : s[n - 1];
  const within = (c, h) => { const out = []; for (let i = 0; i < n; i++) { if (!E.free[i]) continue; let d = Math.abs(s[i] - c); if (closed) d = Math.min(d, L - d); if (d < h) out.push([i, 0.5 * (1 + Math.cos(Math.PI * d / h))]); } return out; };
  for (const { h, d } of LEVELS) {
    if (!(L > 0)) break;
    const controls = []; for (let c = 0; c < L; c += h) controls.push(c);
    const hats = controls.map((c) => within(c, h)).filter((w) => w.length);
    for (let sweep = 0; sweep < SWEEPS; sweep++) {
      let gained = false;
      for (const w of hats) {
        const idx = w.map(([i]) => i);
        for (const dir of [1, -1]) {
          let pushed = 0;
          while (pushed < PUSH) {
            const uNew = w.map(([i, x]) => clamp(i, E.u[i] + dir * d * x));
            if (uNew.every((x, k) => x === E.u[idx[k]])) break;
            const k = E.move(idx, uNew), t = E.time(); evals++;
            if (better(t, cur)) { cur = t; pushed++; gained = true; } else { E.undo(k); break; }
          }
          if (pushed) break;
        }
      }
      if (!gained) break;
    }
  }
  const u = Float64Array.from(E.u);
  const line = RL.profileOn(path, segments, S, stations, Array.from(u), { car: opts.car });
  return { ...line, u: Array.from(u), lapS: cur.lapS, bad: cur.bad, startLapS: start.lapS, startFrom, racingLapS: fromRacing.lapS, gripLapS: fromGrip.lapS, centreLapS: fromCentre.lapS, evals };
}

/** One line's time over given stations, by the evaluator the search uses (for tests and calibration). */
function lapOf(path, segments, S, stations, u, opts = {}) {
  const car = { ...SP.PROFILE_CAR, ...(opts.car || {}) }, E = evaluator(path, segments, S, stations, car);
  E.full(Float64Array.from(u)); return E.time();
}

/**
 * The least-time line of a built path (buildPath's, lifted as exported) and its segments, with the speed profile read on it. opts.car as
 * speedProfile's; opts.marginM (racingline.js MARGIN_M by default); opts.start: the racing line's offsets, when the caller has them.
 */
function timeLine(path, segments, opts = {}) {
  if (!path || !Array.isArray(path.samples) || path.samples.length < 2) throw new Error('timeLine: needs a built path with samples');
  if (!Array.isArray(segments) || !segments.length) throw new Error('timeLine: needs the path\'s segments');
  const marginM = opts.marginM === undefined ? RL.MARGIN_M : opts.marginM;
  if (!(Number.isFinite(marginM) && marginM >= 0)) throw new Error(`timeLine: the margin must be a number at or above 0, got ${marginM}`);
  const { S, stations } = RL.stationsOf(path, segments, marginM);
  return { ...timeLineOn(path, segments, S, stations, opts), marginM };
}

module.exports = { timeLine, timeLineOn, lapOf, LEVELS, FILE, encodeTimeLine: RL.encodeRacingLine };
