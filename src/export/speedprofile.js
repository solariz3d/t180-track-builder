// speedprofile.js: THE SPEED PROFILE for an AI that drives a T-180, written beside the AI line as ai/t180_profile.csv (D691 P1).
// The car's own AI cannot hold a per-metre speed from the line (it reads the line's flat-plane turn and caps at 600 km/h), so the
// builder writes, per metre of the road it exported, the speed to drive, the least speed that keeps the car on the road (the FLOOR)
// and the most it can hold (the CEILING). A local AI (P3) reads it; AC itself ignores the file.
//
//   speedProfile(path, segments, { closed, car }) -> { rows, infeasible, jumps, car }
//   encodeProfile(profile)                         -> the CSV bytes (Buffer)
//   holdAt(st, car)                                -> { floor, ceiling, holds } at one station (m/s)
//
// THE SHAPE (a ceiling per point, then a backward braking pass and a forward acceleration pass) is the one circuit AIs use
// (Simplix/TORCS, read and re-derived for the builder in exo_memory/handback/p-d690-r7-P_2026-12-02.md §3; that code is GPL and
// none of it is here). What a circuit AI never needs, and a T-180 does, is the FLOOR: on a road that faces the ground or stands
// past vertical, only speed holds the car on, so below some speed it falls.
//
// THE MECHANICS, at a station with the road's frame T (along), L (left), U (the road's up) and κ⃗ = dT/ds, for the car on the
// centreline at speed v, per unit mass (G = 9.81, d = the scripted downforce per m/s over the mass):
//   the road must push   N = κn·v² + d·v + g·Uy        (κn = κ⃗·U: the road curving toward the car presses it on)
//   and hold sideways    F = κl·v² + g·Ly              (κl = κ⃗·L: the turn in the road's own plane; Ly: the bank's share of gravity)
//   the car holds where  N ≥ 0 and μ·N ≥ |F|.
// The set of such v is read off a scan from 0 to the car's top speed (0.5 m/s apart, each edge bisected to 1 mm/s). The CEILING
// is the top of the highest stretch of speeds that hold, the FLOOR the bottom of that same stretch: a car going fast enough to
// hold at the top of a loop is in that stretch, and a slower stretch below it (if any) is not one the car can pass through.
// No speed holds: the station is INFEASIBLE (floor above ceiling, in the words of the plan), and it is named in the export.
// With no downforce at the top of a loop of radius r (κn = 1/r, Uy = −1) the floor is sqrt(g·r), the textbook case.
// Downforce: limits.js MACH6.downforce (linear in speed, along the car's up axis); a squared part from the stock wings is not
// sized (exo_memory/research/t180_car_how_it_works_2026-11-27.md:214-215) and is not counted, so the ceiling errs low there.
//
// THE PASSES. Backward (braking): a station's speed is at most what the next one allows plus what the car can shed over the
// step, sqrt(v'² + 2·b·ds), with b = min(the brakes' cap, the grip left after the turn, sqrt((μN)² − F²)) + g·Ty. Forward
// (thrust): at most sqrt(v² + 2·a·ds), a = k·accelAt(MACH6, v) − g·Ty: a jet, so not limited by the tyres. A closed lap runs
// each pass twice around, so the start carries the lap's own speed; an open one starts at rest. In the air nothing changes the
// speed (validate/index.js speedProfile carries it the same way).
//
// THE JUMP WINDOW. At each take-off lip, the speeds whose flight both clears the landing lip at the heavier measured fall and
// comes down on the landing road (150 m of it, validation's search) at the lighter one: validate/jumps.js checkJump, called and
// not copied, the take-off and the landing found as validation finds them. The window's top is the ceiling at the lip and its
// bottom the floor there. A free flight is placed by the person and tuned by driving: the window is a guide, never a red.
// The car is a point, as in jumps.js; its drag in the air is not modelled beyond the measured fall range.
//
// THE FILE. One row per metre of the lap (s = 0, 1, 2, ...), each read off the export's path samples (2 m apart) by linear
// interpolation: s_m, the position x, y, z (the kn5's own coordinates, as the AI line's), speed_kmh, floor_kmh, ceiling_kmh,
// air (1 over a jump's flight) and holds (0 where no speed holds or the speed before cannot reach the floor).
'use strict';

const { G, MACH6, kmh, accelAt } = require('../validate/limits.js');
const { checkJump } = require('../validate/jumps.js');

// THE CAR, for the profile. Every number with its source (the label rule of limits.js). Three are FITTED offline (D691 P1) to his clean lap of
// 144.828 s on one of his own builder tracks (25,764 rows, one a metre), each so the profile stands at or above him; the fit, its method and its
// per-metre gap are in exo_memory/handback/p-d691-p1-A_2026-12-02.md. Fitted on one track and one driver: a starting point, not a measurement of the car.
const PROFILE_CAR = Object.freeze({
  // the tyres' grip: the least that holds his speed on 99 % of his rows at the installed downforce below, read at HIS place across the road (the
  // builder's own cross-section, as validation reads a line at an offset): 2.196. The rest are a few short stretches (inferred: in the air off crests).
  // An independent read off his own trajectory's curvature gives 1.505 for the same 99 %. The stock lateral curve reads 2.0 at 1 kN and 1.2 from
  // 35 kN (tire_lat_curve.lut, exo_memory/research/t180_car_how_it_works_2026-11-27.md:114), and the stock wings' squared downforce is not counted
  mu: 2.2,
  // the scripted downforce, N per m/s, and the mass it acts on: limits.js MACH6.downforce (the installed car)
  dfNPerMps: MACH6.downforce.nPerMps,
  massKg: MACH6.downforce.massKg,
  // a factor on limits.js MACH6.accel (the lap sim's full-thrust table, FINDINGS.md §3d): his full-gas acceleration over the table's, p99: 1.197.
  // Below 800 km/h his p95 per 100 km/h band meets or passes the table; above it the table's held 11.5 m/s² is more than he had (p95 8.1, then 4.2),
  // so the profile reaches its top speed sooner than he does
  thrustK: 1.2,
  // the cap on braking, m/s²: his braking rows' deceleration less gravity's share, p99: 79.0 (max 82.1). The brakes' torque read as a stop (brakes.ini
  // MAX_TORQUE 5500 at a tyre radius of 0.395 m, the research note :89 and :113: 16.4 m/s² for the car, 65.5 for each wheel) is below what he did:
  // with the downforce the tyres, not the brakes, set it
  brakeMps2: 79,
  // the top speed: limits.js MACH6.vmaxKmh
  vmaxKmh: MACH6.vmaxKmh,
});

const SCAN_MPS = 0.5, EDGE_MPS = 1e-3, LANDING_SEARCH_M = 150;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The carried numbers of one station: { kl, kn, Uy, Ly, Ty } from a path sample. */
function frameOf(sm) {
  return { kl: dot(sm.kvec, sm.L), kn: dot(sm.kvec, sm.U), Uy: sm.U[1], Ly: sm.L[1], Ty: sm.T[1] };
}

/** How much the car holds by at speed v (≥ 0 holds): the least of the push N and the grip left μN − |F|, per unit mass. */
function margin(st, car, v) {
  const d = car.dfNPerMps / car.massKg, N = st.kn * v * v + d * v + G * st.Uy, F = st.kl * v * v + G * st.Ly;
  return Math.min(N, car.mu * N - Math.abs(F));
}

/** The floor and the ceiling (m/s) at one station: the bottom and top of the highest stretch of speeds that hold. */
function holdAt(st, car = PROFILE_CAR) {
  const vcap = kmh(car.vmaxKmh), ok = (v) => margin(st, car, v) >= 0;
  const edge = (lo, hi) => { const want = ok(hi); while (hi - lo > EDGE_MPS) { const m = (lo + hi) / 2; if (ok(m) === want) hi = m; else lo = m; } return want ? hi : lo; };
  // from the top down: the highest speed that holds, then the bottom of its stretch
  let v = vcap;
  if (!ok(v)) {
    let lo = null;
    for (let x = vcap - SCAN_MPS; x > -1e-9; x -= SCAN_MPS) { const y = Math.max(0, x); if (ok(y)) { lo = y; break; } }
    if (lo === null) {
      // nothing holds: the least-bad speed, for the row's speed; floor above ceiling marks it
      let best = 0, bm = -Infinity; for (let x = 0; x <= vcap + 1e-9; x += SCAN_MPS) { const m = margin(st, car, Math.min(x, vcap)); if (m > bm) { bm = m; best = Math.min(x, vcap); } }
      return { floor: best, ceiling: best, holds: false };
    }
    v = edge(lo, Math.min(vcap, lo + SCAN_MPS));   // the top edge: ok at lo, not at lo + step
  }
  let floor = 0;
  for (let x = v - SCAN_MPS; ; x -= SCAN_MPS) {
    if (x <= 0) { floor = ok(0) ? 0 : edge(0, Math.min(v, x + SCAN_MPS)); break; }
    if (!ok(x)) { floor = edge(x, x + SCAN_MPS); break; }
  }
  return { floor, ceiling: v, holds: true };
}

/** The deceleration the car has at speed v (m/s², positive), before gravity: the brakes' cap or the grip the turn leaves. */
function brakeAt(st, car, v) {
  const d = car.dfNPerMps / car.massKg, N = st.kn * v * v + d * v + G * st.Uy, F = st.kl * v * v + G * st.Ly, grip = car.mu * N;
  return Math.min(car.brakeMps2, grip > Math.abs(F) ? Math.sqrt(grip * grip - F * F) : 0);
}

/**
 * The stations (path samples, a closed lap's return to s = 0 dropped), which are road, and each jump's window at its lip.
 * Take-off and landing as validate/index.js finds them: the lip is the road station at the gap's start, the landing the first
 * road station at its end, the gap measured along the lip's heading.
 */
function jumpWindows(S, isRoad, segments, s0, car) {
  const out = [], vcap = kmh(car.vmaxKmh);
  let a = s0;
  segments.forEach((g) => {
    const gs = a; a += g.length;
    if (g.kind !== 'gap') return;
    let take = -1, land = -1;
    // the lip is the station AT the gap's start (buildPath gives that boundary to the flight, so it is tagged 'gap'; validation takes the same one)
    for (let i = 0; i < S.length; i++) { if (take < 0 || Math.abs(S[i].s - gs) < Math.abs(S[take].s - gs)) take = i; if (land < 0 && isRoad(i) && S[i].s >= gs + g.length - 1e-6) land = i; }
    if (take >= 0 && Math.abs(S[take].s - gs) > 1e-6 && !isRoad(take)) take = -1;
    if (take < 0 || land < 0) { out.push({ s: gs, s1: gs + g.length, take, land, min: null, max: null, why: 'no take-off or no landing road' }); return; }
    const A = S[take], hl = Math.hypot(A.T[0], A.T[2]), axis = hl > 0 ? [A.T[0] / hl, 0, A.T[2] / hl] : [0, 0, 1];
    const x = (p) => (p[0] - A.pos[0]) * axis[0] + (p[2] - A.pos[2]) * axis[2];
    const D = x(S[land].pos), dh = S[land].pos[1] - A.pos[1], theta = Math.asin(Math.max(-1, Math.min(1, A.T[1])));
    if (!(D > 0)) { out.push({ s: gs, s1: gs + g.length, take, land, min: null, max: null, why: 'the landing is not ahead of the lip' }); return; }
    const landingRoad = [];
    for (let i = land; i < S.length && isRoad(i) && S[i].s - S[land].s <= LANDING_SEARCH_M; i++) landingRoad.push({ x: x(S[i].pos), y: S[i].pos[1] - A.pos[1] });
    const caught = (v) => checkJump({ D, dh, thetaRad: theta, v, landingRoad }).landings.every((L) => L.caught);
    const min = checkJump({ D, dh, thetaRad: theta, v: null, landingRoad }).minSpeed;
    if (!Number.isFinite(min) || min > vcap) { out.push({ s: gs, s1: gs + g.length, take, land, min: Number.isFinite(min) ? min : null, max: null, why: 'no take-off speed clears the landing' }); return; }
    let max = vcap;
    if (!caught(vcap)) { let lo = min, hi = vcap; if (!caught(lo)) lo = min * (1 + 1e-9); while (hi - lo > EDGE_MPS) { const m = (lo + hi) / 2; if (caught(m)) lo = m; else hi = m; } max = lo; }
    out.push({ s: gs, s1: gs + g.length, take, land, min, max: caught(max) ? max : null, why: caught(max) ? null : 'no take-off speed lands on the landing road' });
  });
  return out;
}

/**
 * Each station's frame and hold, a jump's window replacing its lip's: speedProfile's first half, open so leasttime.js reads the same holds.
 * S the stations (a closed lap's return to s = 0 dropped), s0 the path's first s, car a whole car. Returns { st, hold, jumps, isRoad }.
 */
function holdsOf(S, segments, s0, closed, car) {
  const n = S.length, isRoad = (i) => segments[S[i].seg].kind !== 'gap', vcap = kmh(car.vmaxKmh);
  // a station TOUCHES the road when it, or the one before it, is road: a boundary sample belongs to the segment it starts, so a lip is tagged 'gap' and
  // still sits on the road's end. A step from j to the next station lies in j's segment: it is driven when j is road, and flown (no change of speed) when not
  const touch = (i) => isRoad(i) || isRoad(i ? i - 1 : closed ? n - 1 : i);
  const st = S.map(frameOf), hold = S.map((sm, i) => (touch(i) ? holdAt(st[i], car) : { floor: 0, ceiling: vcap, holds: true }));
  const jumps = jumpWindows(S, isRoad, segments, s0, car);
  for (const j of jumps) {
    if (j.take < 0) continue;
    // at the lip the car leaves the road, which is the take-off itself: the window REPLACES the lip's hold (a crest's lift-off speed is no ceiling there)
    hold[j.take] = j.min !== null && j.max !== null ? { floor: j.min, ceiling: j.max, holds: true }
      : { floor: hold[j.take].floor, ceiling: hold[j.take].ceiling, holds: false, why: `jump: ${j.why}` };
  }
  return { st, hold, jumps, isRoad };
}

/**
 * The speed at each station: the ceilings, then braking backward into what comes next and thrust forward out of what came before (speedProfile's
 * second half, open so leasttime.js times a line by the same passes). step(i, k): the length driven from station i to the next, k.
 */
function drive(st, hold, isRoad, closed, step, car) {
  const n = hold.length, v = hold.map((h) => h.ceiling);
  const onRoad = (i) => isRoad(i);   // the step leaving station i is driven on the road (above); any other is flown, and keeps the speed
  // backward: braking into what comes next
  for (let lap = 0; lap < (closed ? 2 : 1); lap++) for (let i = n - 1; i >= 0; i--) {
    const k = i + 1 < n ? i + 1 : closed ? 0 : -1;
    if (k < 0) continue;
    const allow = onRoad(i) ? Math.sqrt(v[k] * v[k] + 2 * Math.max(0, brakeAt(st[i], car, v[k]) + G * st[i].Ty) * step(i, k)) : v[k];
    if (allow < v[i]) v[i] = allow;
  }
  // forward: thrust out of what came before; an open track starts at rest
  if (!closed) v[0] = 0;
  let cur = closed ? v[n - 1] : v[0];
  for (let lap = 0; lap < (closed ? 2 : 1); lap++) for (let i = closed ? 0 : 1; i < n; i++) {
    const j = i ? i - 1 : n - 1;
    const next = onRoad(j) ? Math.sqrt(Math.max(0, cur * cur + 2 * (car.thrustK * accelAt(MACH6, cur) - G * (st[j].Ty + st[i].Ty) / 2) * step(j, i))) : cur;
    if (next < v[i]) v[i] = next;
    cur = v[i];
  }
  return v;
}

/**
 * The profile of a built path. `path` is buildPath's (its samples carry s, seg, pos, T, L, U, kvec), lifted as exported; `segments`
 * the same segments. opts.car: PROFILE_CAR by default. Returns { rows, infeasible, jumps, car }: rows per metre (m/s inside),
 * infeasible the stretches where no speed holds or the car cannot reach the floor ({ s0, s1, reason }).
 */
function speedProfile(path, segments, opts = {}) {
  if (!path || !Array.isArray(path.samples) || path.samples.length < 2) throw new Error('speedProfile: needs a built path with samples');
  if (!Array.isArray(segments) || !segments.length) throw new Error('speedProfile: needs the path\'s segments');
  const car = { ...PROFILE_CAR, ...(opts.car || {}) };
  for (const k of Object.keys(PROFILE_CAR)) if (!(Number.isFinite(car[k]) && car[k] >= 0)) throw new Error(`speedProfile: the car's ${k} must be a number at or above 0, got ${car[k]}`);
  const closed = !!path.closed, all = path.samples;
  const S = closed && Math.abs(all[all.length - 1].s - path.lengthM) < 1e-6 ? all.slice(0, -1) : all.slice();
  const n = S.length, { st, hold, jumps, isRoad } = holdsOf(S, segments, all[0].s, closed, car);
  const ds = (i, k) => { const d = S[k].s - S[i].s; return d > 0 ? d : d + path.lengthM; };
  // the length of the step from station i to the next, driven: the path's own by s, or opts.stepM[i] where the line driven is not the path's
  // (racingline.js: the racing line's steps across the same stations)
  if (opts.stepM !== undefined && !(Array.isArray(opts.stepM) && opts.stepM.length === n && opts.stepM.every((x) => Number.isFinite(x) && x >= 0))) throw new Error(`speedProfile: stepM must be ${n} lengths at or above 0`);
  const step = opts.stepM ? (i) => opts.stepM[i] : (i, k) => ds(i, k);
  const v = drive(st, hold, isRoad, closed, step, car);
  // the stretches the car cannot drive: no speed holds, or the speed it can have there is under the floor
  const bad = S.map((sm, i) => (!hold[i].holds ? hold[i].why || 'no speed holds the car (floor above ceiling)' : v[i] < hold[i].floor - EDGE_MPS ? 'the car cannot reach the floor here from the road before' : null));
  const infeasible = [];
  for (let i = 0; i < n; i++) {
    if (!bad[i]) continue;
    const r = infeasible[infeasible.length - 1];
    if (r && r.reason === bad[i] && r.last === i - 1) { r.s1 = S[i].s; r.last = i; continue; }
    infeasible.push({ s0: S[i].s, s1: S[i].s, reason: bad[i], last: i });
  }
  // per metre, by linear interpolation between the samples (a closed lap wraps to s = 0)
  // the flights, by the segments' own lengths: a metre is in the air when it lies inside a gap segment
  const flights = []; { let a = S[0].s; for (const g of segments) { if (g.kind === 'gap') flights.push([a, a + g.length]); a += g.length; } }
  const inAir = (s) => flights.some(([a, b]) => s > a + 1e-9 && s < b - 1e-9);
  const s0 = S[0].s, L = closed ? path.lengthM : S[n - 1].s - s0, rows = [];
  let i = 0;
  for (let m = 0; closed ? m < L - 1e-9 : m <= L + 1e-9; m++) {
    const s = s0 + m;
    while (i + 1 < n && S[i + 1].s <= s) i++;
    const k = i + 1 < n ? i + 1 : closed ? 0 : i, span = k === i ? 0 : ds(i, k), t = span > 0 ? Math.min(1, (s - S[i].s) / span) : 0;
    const lerp = (a, b) => a + (b - a) * t, P = S[i].pos, Q = S[k].pos;
    rows.push({ s: m, pos: [lerp(P[0], Q[0]), lerp(P[1], Q[1]), lerp(P[2], Q[2])], v: lerp(v[i], v[k]), floor: lerp(hold[i].floor, hold[k].floor), ceiling: lerp(hold[i].ceiling, hold[k].ceiling), air: inAir(s), holds: !bad[i] && (t === 0 || !bad[k]) });
  }
  return { rows, infeasible: infeasible.map(({ s0: a, s1: b, reason }) => ({ s0: a, s1: b, reason })), jumps: jumps.map(({ s, s1, min, max, why }) => ({ s, s1, min, max, why })), car };
}

const FILE = 't180_profile.csv';   // written as ai/t180_profile.csv, beside ai/fast_lane.ai
const HEADER = 's_m,x,y,z,speed_kmh,floor_kmh,ceiling_kmh,air,holds';
/** The CSV bytes: a header, then one row per metre. Speeds in km/h to 0.1, positions to the millimetre. */
function encodeProfile(profile) {
  if (!profile || !Array.isArray(profile.rows) || !profile.rows.length) throw new Error('encodeProfile: needs a profile with rows');
  const k = (x) => (x * 3.6).toFixed(1), m = (x) => x.toFixed(3);
  const lines = [HEADER];
  for (const r of profile.rows) lines.push(`${r.s},${m(r.pos[0])},${m(r.pos[1])},${m(r.pos[2])},${k(r.v)},${k(r.floor)},${k(r.ceiling)},${r.air ? 1 : 0},${r.holds ? 1 : 0}`);
  return Buffer.from(lines.join('\n') + '\n', 'utf8');
}

module.exports = { speedProfile, encodeProfile, holdAt, holdsOf, drive, frameOf, PROFILE_CAR, HEADER, FILE, LANDING_SEARCH_M };
