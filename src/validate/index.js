// validate/index.js: validation from the data (ARCHITECTURE.md §4, :67-89; docs/INTERFACES.md §3).
//
//   validate(path, segments, opts) -> { speed, lines, red, amber, info, jumps, lap, notChecked }
//
// `path` is buildPath output (samples with s, seg, pos, T, L, U, kvec); `segments` is resolve output (kind,
// word, speed, profile). Pure and deterministic: no clock, no randomness, no I/O.
//
// THE LOAD, per lateral line u (ARCHITECTURE.md:68-69). A profile point sits at o(u) = X·L + Y·U from the centre
// (src/geom/profile.js offsetAt). With a rotation-minimising frame, that line's tangent is T·(1 − κ⃗·o), so moving along it
// at speed v the acceleration is  a = v²·κ⃗ / (1 − κ⃗·o) + (dv/dt)·T,  and the specific force the car feels is
//   f = a − g⃗ = v²·κ⃗ / (1 − κ⃗·o) + a_T·T + g·ŷ      (the "v²κN − g" of :68, with the lateral line's own κ)
// projected on the surface frame there: fN on the drivable-side normal n(u) (src/geom/profile.js normalAt: into the
// surface when positive), fLat across the surface (+ toward larger u), fAlong on T. A car at rest on a flat road reads
// fN = 1 g, the calibration FINDINGS.md:31-32 states. 1 − κ⃗·o ≤ 0 is the fold (ARCHITECTURE.md:57): no load is taken
// there, the fold is red.
// inferred: the roll RATE's contribution (the line swinging about T as φ changes) is left out; it is second order next to
// v²κ on any roll a road can drive.
'use strict';
const { G, MACH6, kmh, accelAt } = require('./limits.js');
const { checkJump } = require('./jumps.js');
const P = require('../geom/profile.js');

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const DEG = Math.PI / 180;
const { rayGaps } = require('./raygap.js');
const { passClearance, CAR_MARGIN_M } = require('./passclear.js');

// THE ROLL RATE: the angle between the surface normal U at s − 10 m and at s + 10 m, both projected onto the plane normal to T(s), over the 20 m chord (°/m).
// The bar is MEASURED, not derived: RED above 1.2144°/m (the maximum over the whole track B lap, 8,585 windows, a lap the user says "flows so smooth … at max speed"),
// AMBER above 0.9338°/m (the maximum over its inverted words alone, 175 windows). It is read at a 20 m chord because the 4 m chord of that read is facet noise (4.26°/m on plain road).
// A full 360° of bank passes the bar only over about 450 m (amber until 600 m); over 300 m it is red (1.8°/m).
const ROLL_RED_DEG_M = 1.2144, ROLL_AMBER_DEG_M = 0.9338, ROLL_CHORD_M = 20;
// a CLOSED tube narrower than this cannot hold the chase camera's eye: the eye is 3 m up the road's U, the ceiling of a circle of circumference w is 2R = w/π above the floor, and the margin is 0.1 m (the eye inside R − 0.1 of the axis), so w/π must exceed 3.1: w > 9.74 m (3π = 9.43 would put the eye ON the ceiling, a figure once used here and corrected). REFUSED by name.
const TUBE_MIN_W = 9.74;
// the cap on the total edge angle of a non-tube edge piece (CUP_MAX, document.js), and of an open tube with an edge (t/2 + e)
const EDGE_CAP_DEG = 150, TUBE_EDGE_CAP_DEG = 180;
// BANK, CUP AND EDGE STACKED (the user, 2026-10-25, on TEST 10: the car "clips and becomes unstable at higher speeds and Gs into the curve, without the side flip
// ups it didnt happen", so warn where "banking, plus cupping, plus extra banking with the side values" stack). AMBER, never red: nothing is refused or changed.
// THE MEASURE is the cross-slope change under the car: the most the road's angle across it changes over STACK_CAR_W_M (the Mach 6's collider box is 2.0 m
// wide), read on the side the bank raises, over that side's outer half, where the car is carried at speed and load. On TEST 10
// it reads 13.9-19.0° on his stacked turns and at most 4.3° on the same turns with the edges at 0 (which rode fine); STACK_CURL_DEG sits between, a judgment, not a measurement.
// The roll the car sits in was not chosen: his bank of 60° alone with the edges at 0 (s 2200-2300) reads the same 60° as his stacked turn at s 3850-4600.
// IT IS A STACK only where all three are there at the station: the bank raises that side by STACK_MIN_DEG or more; the road's own cup rises there (its angle at half the
// half-width, inside every edge zone since an edge starts at 0.5 of the half-width or further out, document.js S_MIN, is STACK_MIN_DEG or more); and the edge lifts that
// rim: no cross-section without an edge has a rim angle more than 2.83 times its angle at half the half-width (the half-pipe cup's shape, the steepest; checked over every
// family, width 6-40 m, cup 1-150°, r 0.5-10 and the tube), so a rim past STACK_RIM_RATIO times it carries an edge. Tubes are left out (the car rides inside one).
const STACK_CAR_W_M = 2.0, STACK_CURL_DEG = 8, STACK_MIN_DEG = 1, STACK_RIM_RATIO = 3;
/** The cross-slope change (°) over the car's width on side sg (+1 left, −1 right) of normalized edge profile pr, or 0 where cup or edge is missing on that side. */
function stackCurl(pr, sg) {
  const h = sg > 0 ? pr.u[pr.u.length - 1] : -pr.u[0]; if (!(h > 0)) return 0;
  const psi = (a) => P.psiAt(pr, sg * a) / DEG, mid = psi(h / 2);
  if (!(mid >= STACK_MIN_DEG) || !(psi(h) > STACK_RIM_RATIO * mid)) return 0;
  // ψ is linear between knots, so the change over a window is largest with one of its ends on a knot (or at the zone's ends)
  const W = Math.min(STACK_CAR_W_M, h / 2), xs = [h / 2, h - W];
  for (const u of pr.u) { const a = sg * u; if (a > h / 2 && a < h) xs.push(a, a - W); }
  let worst = 0;
  for (const x of xs) if (x >= h / 2 - 1e-9 && x <= h - W + 1e-9) worst = Math.max(worst, Math.abs(psi(x + W) - psi(x)));
  return worst;
}
/** The roll rate (°/m) at each road station that has a station 10 m each side on road; closed paths wrap at their length. [{ i, s, rate }] */
function rollRates(S, isRoad, closed, L) {
  const n = S.length, s0 = S[0].s, half = ROLL_CHORD_M / 2, out = [];
  const find = (x) => {   // the station index j with S[j].s <= x <= S[j+1].s, or -1 outside an open path
    if (closed) x = ((x - s0) % L + L) % L + s0;
    if (x < s0 - 1e-9 || x > S[n - 1].s + 1e-9) return null;
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m].s <= x) lo = m; else hi = m; }
    return { j: lo, x };
  };
  const normalAt = (x) => {
    const f = find(x); if (!f) return null;
    const a = S[f.j], b = S[Math.min(n - 1, f.j + 1)];
    if (!isRoad(f.j) || !isRoad(Math.min(n - 1, f.j + 1))) return null;
    const t = b.s > a.s ? (f.x - a.s) / (b.s - a.s) : 0, U = [0, 1, 2].map((k) => a.U[k] + (b.U[k] - a.U[k]) * t), l = len(U);
    return l > 0 ? mul(U, 1 / l) : null;
  };
  for (let i = 0; i < n; i++) {
    if (!isRoad(i)) continue;
    const p = S[i], ua = normalAt(p.s - half), ub = normalAt(p.s + half); if (!ua || !ub) continue;
    const pa = sub(ua, mul(p.T, dot(ua, p.T))), pb = sub(ub, mul(p.T, dot(ub, p.T))), c = len([pa[1] * pb[2] - pa[2] * pb[1], pa[2] * pb[0] - pa[0] * pb[2], pa[0] * pb[1] - pa[1] * pb[0]]);
    out.push({ i, s: p.s, rate: Math.atan2(c, dot(pa, pb)) / DEG / ROLL_CHORD_M });
  }
  return out;
}

/**
 * the loads held. For each station the hardest line's load (the centre line and the hardest other line are all that leanLines keeps; with every line kept it is the same maximum);
 * a run of consecutive road stations over car.sustainedG that lasts more than car.sustainedS seconds at the speed model's speeds is amber at every station of it. Read from the whole
 * track on every call, as the roll rate is, so revalidate equals validate. On a closed lap (wrapL, its length, > 0) a run wraps the lap's seam; a run ends at a gap in the road.
 */
function sustainedLoad(rawLines, S, v, isRoad, car, end, wrapL = 0) {
  const out = [];
  if (!v || !(car.sustainedG > 0) || !(car.sustainedS > 0)) return out;
  const hardest = new Map();
  for (const { i, line } of rawLines) { if (i >= end) continue; const h = hardest.get(i); if (!h || line.fN_g > h.fN_g) hardest.set(i, line); }
  const hot = (i) => { const h = hardest.get(i); return !!h && isRoad(i) && h.fN_g > car.sustainedG; };
  let first = 0;   // a closed lap starts the walk at a quiet station, so a run across the seam is one run
  if (wrapL > 0) { while (first < end && hot(first)) first++; if (first === end) first = 0; }
  let run = [], dur = 0;
  const close = () => { if (run.length && dur > car.sustainedS) for (const r of run) out.push({ s: r.s, u: r.u, reason: 'load-sustained', worst: r.fN_g }); run = []; dur = 0; };
  for (let j = 0; j < end; j++) {
    const i = (first + j) % end;
    if (!hot(i)) { close(); continue; }
    if (run.length) { const p = (i + end - 1) % end, va = (v[p] + v[i]) / 2, ds = i > 0 ? S[i].s - S[p].s : S[0].s + wrapL - S[p].s; dur += va > 0 ? ds / va : Infinity; }
    run.push(hardest.get(i));
  }
  close();
  return out;
}

const SRC = Object.freeze({
  'gap-in-road': 'a gap in the road mesh: the car can fall through it',
  'missing-soft-collision': 'the T-180 needs the soft-collision block on its road surfaces',
  fold: 'a road surface that folds over itself (flipped road pieces)',
  'self-intersection': 'a road surface that passes through another',
  'stacked-within-2m': 'roads stacked closer than 2 m',
  'low-overhead': 'less than 1 m of room under another road',
  'near-touch': 'two passes whose edges come within 1 m, side by side; information',
  'wall-ride-from-wall-object': 'a wall-ride built on a wall object',
  'steep-without-raycast': 'surfaces this steep need CSP\'s wall raycasting (community-reported)',
  'load-above-proven': 'more load than any track has been measured to hold',
  'load-sustained': 'a recorded run: 56-62 g held for about 2 s; seven passes held, one went through the road',
  'seam-past-envelope': 'a seam sharper than any measured on real tracks',
  'on-the-stops': 'measured: the suspension reaches its stops from about 25 g (an earlier reading gave about 20 g); past it a step or a gap reaches the chassis',
  'load-on-the-chassis': 'measured: the car\'s body reaches the road mesh at about 47 g, and the line\'s load read 6.2-9.2 g low at the peaks, so 40 g is predicted; 63 g has held for about 7 s on a continuous soft road, and 62 g went through the road once',
  'wall-swerve': 'a measured run: an 85° wall at 819 km/h, the climb going from −5.05° to 0° over 100 m, swerved the car 3.16 g sideways while its load into the road fell to −1.67 g, and it recovered; the bar is 3 g sideways, and the 1 g into the road is inferred',
  'head-in-the-air': 'a hole: the open end is the flight of a jump, over no road',
  'landing-misses-zone': 'the landing ramp should catch both landings; a warning, because jumps are tuned by driving them',
  'downforce-ray-gap': 'a gap in the road mesh: the car\'s downforce is one ray to the road, 1 m ahead of it, so a gap under it takes all the downforce',
  'joint-step': 'a step in the road mesh is a gap: a lap seam or a cup joint that steps more than 1 mm is red',
  'bank-cup-edge': 'a test drive: bank, cup and edge stacked rode rough at speed, and the same turns without the edges did not; the cross-slope change over the car\'s 2 m on the raised side passes 8° where all three stack',
  'roll-rate': 'the roll rate over a 20 m chord, against the fastest roll a measured lap rode (red 1.2144°/m, amber 0.9338°/m)',
  'tube-too-narrow': 'a closed tube narrower than 9.74 m cannot hold the chase camera (its 3 m eye, plus a 0.1 m margin, must fit under the ceiling 2R = w/π)',
  'edge-past-cap': 'the total edge angle of an edge piece is capped at 150° (180° on an open tube): past it the walls of a bowl touch',
  'leaves-surface': 'the load on the centreline is below zero: the car leaves the road; an open track is checked here, a closed one in the lap proof',
  'holds-above': 'the centreline faces the ground here and holds the car only above this speed (km/h), from fN(v) = (κ⃗·n)v²/(1 − κ⃗·o) + g(n·ŷ)',
  'no-speed-holds': 'the centreline faces the ground and nothing curves it toward the car, so no speed holds the car on it',
  'pass-clearance': `a road passing over another must keep its underside ${CAR_MARGIN_M} m over the lower road and its apron: the car's box rode up to 2.42 m over its road on a measured lap, and the camera behind the car has its eye 3 m up`,
  'jump-gap-not-forward': 'a jump check needs a gap: here the landing lip is not ahead of the take-off lip, so there is no flight to check; a warning on the free jump, because the landing was placed there',
});

// THE DOWNFORCE STEP a jump carries (R1, research §4): the car's downforce is a ray 1 m ahead of it, so it goes to zero
// the moment the ray passes the take-off lip, and comes back IN ONE STEP when the ray finds the landing, not gradually.
// The landing should expect that step, not only the fall. Its size is not given: the research's figure (about 2.4 g at
// 100 m/s) rests on UNVERIFIED arithmetic (the script's speed unit), so only the fact and its source are carried.
const DOWNFORCE_STEP = (car) => ({ aheadM: car.downforceRay.aheadM, note: `the downforce drops to zero as the car's downforce ray, ${car.downforceRay.aheadM} m ahead, passes the lip, and returns in one step when it finds the landing (docs/research/04_ac_physics_drivability.md §4)` });
/** segment j is the equation core's FLIGHT (src/core/adapter.js): word 'core', part 'gap', carrying its pose (to), followed by road (the landing the user placed). */
const isCoreFlight = (segments, j) => { const g = segments[j], n = segments[j + 1]; return g.word === 'core' && g.part === 'gap' && !!g.to && !!n && n.kind === 'road'; };   // g.to: the adapter writes a flight's pose on its gap (a planted hole has none)

// WHAT DEPENDS ON A FROZEN SEGMENT ALONE IS COMPUTED ONCE (2026-10-12, the user: "a solid lag when putting the pieces down"). The window's shell
// reuses an unchanged piece's segments FROZEN (src/core/adapter.js toSegments `cache`), and on his 6 km track the checker spent about 4 of every
// placement's seconds recomputing, for every segment, what only its cross-section decides: its normalized profile, the per-u constants (constOf),
// the lateral points of the stacked check (latOf), and a cup blend's profile at a station. Each is now remembered per frozen segment (or per the
// frozen profile made from one), and frozen itself, so a reader that writes to a shared one throws (except the packed figures, a Float64Array JavaScript cannot freeze; the object holding it is). A segment that is not frozen (every other
// caller's) is computed every time, exactly as before. The arithmetic is the same calls on the same inputs, so every figure is bit-identical.
const deepFreeze = (o) => { if (o && typeof o === 'object' && !ArrayBuffer.isView(o) && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) deepFreeze(o[k]); } return o; };
const normMemo = new WeakMap(), constMemo = new WeakMap(), latMemo = new WeakMap(), blendMemo = new WeakMap();
const CW = 8;   // figures per u in constOf's packed array (core below)
/** Look up f(key) in memo when key is frozen, else compute it. */
const remembered = (memo, key, f) => { if (!Object.isFrozen(key)) return f(); let v = memo.get(key); if (v === undefined) { v = deepFreeze(f()); memo.set(key, v); } return v; };
function segProfiles(segments) {
  return segments.map((g) => (g.kind === 'gap' ? null : remembered(normMemo, g, () => P.normalize(g.profile))));
}

/**
 * v(s) per sample (INTERFACES §3 `speed`), in this order:
 *   1. DESIGN: every road word has a speed, its own or, where it has none, opts.designSpeed (m/s; the app's picker,
 *      defaulting to MACH6.designSpeedKmh, FINDINGS.md:476).
 *   2. LAPSIM, the ghost lap: full thrust from car.accel (the measured table, FINDINGS.md:494). With the DEFAULT car it
 *      runs only on a CLOSED loop: a lap from a standing start on a half-built open track is not a lap, and a load
 *      from it would be claimed without anyone having asked for a speed. A caller that passes its own opts.car.accel
 *      asks for the ghost explicitly, and gets it on an open path too (as before 2026-09-27).
 *   3. NONE: no loads are claimed.
 */
function speedProfile(path, segments, car, opts) {
  const S = path.samples, n = S.length;
  const road = segments.filter((g) => g.kind !== 'gap');
  // the user: "it should always be maxed out": opts.fullSpeed fills an OPEN track at the lap sim's cap; a closed one falls through
  // to its ghost lap below, the speed the export judges it at. An explicit opts.designSpeed still wins
  const fill = Number.isFinite(opts.designSpeed) && opts.designSpeed > 0 ? opts.designSpeed : opts.fullSpeed === true && !path.closed ? kmh(car.vmaxKmh) : null;
  const own = (g) => (Number.isFinite(g.speed) && g.speed > 0 ? g.speed : fill);
  if (road.length && road.every((g) => own(g) != null)) {
    const v = S.map((p) => { const g = segments[p.seg]; return g.kind === 'gap' ? null : own(g); });
    for (let i = 0; i < n; i++) if (v[i] == null) v[i] = i ? v[i - 1] : own(road[0]);   // flight carries its speed
    return { from: 'design', v };
  }
  const asked = !!(opts.car && opts.car.accel != null);
  if (!Number.isFinite(accelAt(car, 0)) || !(path.closed || asked)) return { from: 'none', v: null };
  // The ghost point-mass lap (ARCHITECTURE.md:88-89): full thrust at accelAt(car, v), gravity along T, capped at vmax;
  // the flight over a gap keeps its speed. A closed loop runs three laps so the start speed is the carried one.
  const vmax = kmh(car.vmaxKmh);
  const v = new Array(n).fill(0);
  let cur = Number.isFinite(opts.startSpeed) ? opts.startSpeed : 0;
  for (let lap = 0; lap < (path.closed ? 3 : 1); lap++) {
    for (let i = 0; i < n; i++) {
      if (i || lap) {
        const a = S[i ? i - 1 : n - 1], b = S[i], ds = i ? b.s - a.s : 0;
        if (segments[b.seg].kind !== 'gap' && ds > 0) {
          const along = accelAt(car, cur) - G * (a.T[1] + b.T[1]) / 2;
          cur = Math.sqrt(Math.max(0, cur * cur + 2 * along * ds));
          if (cur > vmax) cur = vmax;
        }
      }
      v[i] = cur;
    }
  }
  return { from: 'lapsim', v };
}

/** Group point findings into ranges along s: same reason, consecutive stations. */
/**
 * the edges whose downforce-ray probe met another pass of the road (src/validate/raygap.js opts.near), within car.nearEdgeM, as INFORMATION 'near-touch':
 * one finding per place (edges within ranges()'s merge distance of each other), worst = the CLOSEST edge there in metres (ranges() keeps the largest worst,
 * which for a distance would be the farthest), u at that edge.
 */
function nearTouches(list, car, step, live) {
  const out = [];
  for (const e of list.filter((x) => x.s != null && x.edgeM <= car.nearEdgeM && live(x.s)).sort((a, b) => a.s - b.s)) {
    const last = out[out.length - 1];
    if (last && e.s - last.s1 <= step * 1.5 + 1e-9) { last.s1 = e.s; if (e.edgeM < last.worst) { last.worst = e.edgeM; last.u = e.u; } } else out.push({ s: e.s, s1: e.s, u: e.u, reason: 'near-touch', worst: e.edgeM });
  }
  return out;
}

function ranges(list, step) {
  const out = [];
  // a total order (reason, s, u), so the ranges do not depend on the order findings were produced in
  const uu = (x) => (x.u == null ? -Infinity : x.u);
  for (const f of list.slice().sort((a, b) => (a.reason < b.reason ? -1 : a.reason > b.reason ? 1 : a.s - b.s || uu(a) - uu(b)))) {
    const last = out[out.length - 1];
    const s1 = f.s1 == null ? f.s : f.s1;
    if (last && last.reason === f.reason && f.s - last.s1 <= step * 1.5 + 1e-9) { last.s1 = Math.max(last.s1, s1); if (f.worst != null && (last.worst == null || f.worst > last.worst)) { last.worst = f.worst; last.u = f.u; } }
    else out.push({ s0: f.s, s1, u: f.u == null ? null : f.u, reason: f.reason, source: SRC[f.reason], worst: f.worst == null ? null : f.worst });
  }
  return out;
}

// ── the core: raw findings from station `from` on, merged with what is carried ──────────────────────────────────────
// Every station-level finding is tagged with its station index, every segment-level red with its segment, and every
// stacked hit with both of its stations, so `revalidate` can carry what an append cannot have changed and recompute the
// rest. `validate` is the core run from station 0 with nothing carried, so the two cannot drift apart.
//
// LOOK-BACK, per check (docs/INTERFACES.md §4 asks each to be stated):
//   · loads, amber, info    1 station: a station's along-track term reads its neighbours' speeds
//   · seams, holes          1 station: they compare a station with the next
//   · folds                 0: local to the station
//   · segment-level reds    the segment of the look-back station, i.e. the word before the change: an open head's gap
//                           is exempt, and stops being the head on an append
//   · stacked-within-2m     every changed station is checked against every station, old and new, that can hold a
//                           surface point within 2 m of its own: a SPATIAL reach of r_i + r_j + 2 m around it (r the
//                           station's half-section, at most 15.9 m for the built-in words, the bowl; so ≤ 33.8 m), at
//                           ANY s, since a new piece can land on road laid kilometres earlier. A hit marks both stations,
//                           so an old road that a new piece lands on is reported too (in info); an old station whose deepest stack
//                           was on a changed one is re-derived. The work is the stations near the changed ones, not the
//                           track (stacked() below)
//   · jumps                 recomputed whole: a jump's landing depends on road up to its landing search after its flight
//                           (150 m, or the jump's own landing ramp when that is longer), so a word placed within that of
//                           an earlier jump can change it; jumps are few, and each costs at most its landing search
//   · self-intersection     not computed here: it is buildMesh's (BVH between cells), passed in as opts.folds
//   · the speed             v(s) is O(stations) per call (a design speed per word, or the closed loop's ghost lap)
//   · the lap               only on a closed path, and closing re-validates everything (C spreads the closing twist
//                           along the whole loop, so every frame changes: docs/INTERFACES.md §4). opts.lap === false
//                           defers its proof (a drag tick); lapOf() gives it afterwards
// DOWNSTREAM of a sculpt every station is recomputed, per station: a sculpt moves what follows it (rigid re-placement
// turns and shifts it about world up), and a full validate of the moved path reads the moved coordinates, so carrying the
// old figures would differ from it in rounding. Per station this is cheap (the profile's constants are per segment);
// what made a sculpt cost seconds was the stacking check measuring every surface point of the whole track.
function core(path, segments, opts, from, carried, upto) {
  if (!path || !Array.isArray(path.samples) || !Array.isArray(segments)) throw new Error('validate: needs a path with samples and the segments');
  const car = { ...MACH6, ...(opts.car || {}) };
  const S = path.samples, n = S.length;
  if (n < 2) throw new Error('validate: the path needs at least two samples');
  // THE WINDOW (drag budget): stations from `end` on are PENDING, not checked. `end` is n unless the caller bounds
  // it (revalidate's opts.uptoS); the result says where the pending stretch starts (pendingFrom), so no one reads it as clean
  const end = upto === undefined ? n : Math.max(Math.min(from, n), Math.min(n, upto));
  const profiles = segProfiles(segments);
  const step = (S[n - 1].s - S[0].s) / (n - 1);
  const isRoad = (i) => segments[S[i].seg].kind !== 'gap';
  const sp = speedProfile(path, segments, car, opts);
  const raw = { lines: [], pts: [], segReds: [], stacked: new Map(), speedFrom: sp.from, designSpeed: opts.designSpeed }, rederive = new Set();
  if (carried) {
    for (const l of carried.lines) if (l.i < from) raw.lines.push(l);
    for (const p of carried.pts) if (p.i < from) raw.pts.push(p);
    // segment reds are recomputed from THIS run's fromSeg on (below), so the ones before it are carried. It read carried.fromSeg, the PREVIOUS
    // run's cut (0 after a full validate), and the second revalidate in a row dropped every segment red before the head (2026-10-13)
    const cutSeg = S[Math.min(from, n - 1)].seg;
    for (const r of carried.segReds) if (r.j < cutSeg) raw.segReds.push(r);
    // a carried stack stays only if BOTH its station and its deepest partner lie before the cut; a station whose deepest
    // partner was in the changed part is re-queried against every point (an edit can remove what it was stacked on).
    // the same for the partner that set its least room overhead (lowP) and the one that set its clip (clipP): mark() only lowers `low` and only
    // sets `clip`, so carried whole they outlived a road that had moved away (a low-overhead amber with nothing over the road any more)
    const before = (q) => q === undefined || q < from;
    for (const [k, e] of carried.stacked) { if (e.i >= from) continue; if (e.p < from && before(e.lowP) && before(e.clipP)) raw.stacked.set(k, { ...e }); else rederive.add(e.i); }
  }

  // ── loads per lateral line, folds, seams, holes: stations from `from` on ──
  // What depends only on the profile and u (offset, normal, ψ) is computed once per segment (this loop allocated
  // several vectors per station and line); each station then combines it with its own frame, in the same arithmetic
  // order as the vector helpers above, so every figure is bit-identical to the per-station form it replaced.
  const perSeg = new Map();
  // computed on a frozen copy (P.sealed): a cup blend's profile is made fresh at each station, and read at every one of its u, so offsetAt's running sums
  // apply instead of summing from the centre each time (the same numbers; on a 25 km cup track this was most of the check)
  // PACKED: { n, a } with a = [u, X, Y, nl, nu, sg, cos, sgsin] for each u in turn (CW figures per u), one Float64Array per cross-section. As one
  // object per u, the cup blends' constants kept 483 MB alive on ELYSIUM (13,799 cross-sections); a Float64Array holds the same doubles, so every figure is bit-identical
  const constOf = (prof) => remembered(constMemo, prof, () => { const fp = P.sealed(prof), m = fp.u.length, a = new Float64Array(m * CW);
    for (let k = 0; k < m; k++) { const u = fp.u[k], [X, Y] = P.offsetAt(fp, u), [nl, nu] = P.normalAt(fp, u), psi = P.psiAt(fp, u), sg = u > 0 ? 1 : u < 0 ? -1 : 0, o = k * CW;
      a[o] = u; a[o + 1] = X; a[o + 2] = Y; a[o + 3] = nl; a[o + 4] = nu; a[o + 5] = sg; a[o + 6] = Math.cos(psi); a[o + 7] = sg * Math.sin(psi); }
    return { n: m, a }; });
  const segConst = (j) => {
    let c = perSeg.get(j);
    if (c) return c;
    c = constOf(profiles[j]);
    perSeg.set(j, c); return c;
  };
  // a segment that carries a BLEND (the cup's) has a different cross-section at every station: the blend is evaluated at the station,
  // so the loads, the folds and the steepness read the road as the mesh draws it, not the blend's target for the whole segment
  const segS0 = new Array(segments.length);
  for (let i = 0; i < n; i++) if (segS0[S[i].seg] === undefined) segS0[S[i].seg] = S[i].s;
  const blendConst = (g, d) => {   // a cup blend's constants at distance d into frozen segment g, remembered per (g, d)
    if (!Object.isFrozen(g)) return constOf(P.atSegment(g, d));
    let byD = blendMemo.get(g); if (!byD) { byD = new Map(); blendMemo.set(g, byD); }
    let c = byD.get(d); if (c === undefined) { c = deepFreeze(constOf(P.atSegment(g, d))); byD.set(d, c); }
    return c;
  };
  const constAt = (p) => { const g = segments[p.seg]; return P.readsBlend(g) && g.blend ? blendConst(g, p.s - segS0[p.seg]) : segConst(p.seg); };   // only a cup's blend: a word's font transition is judged at its target, as before
  // the normal n(u) at a station: L·nl + U·nu (add(mul(L, nl), mul(U, nu)))
  const dfPerMps = car.downforce ? car.downforce.nPerMps / car.downforce.massKg : 0;   // m/s² of downforce per m/s of speed (2026-10-15; a car with none: 0)
  const nx = (p, nl, nu) => p.L[0] * nl + p.U[0] * nu, ny = (p, nl, nu) => p.L[1] * nl + p.U[1] * nu, nz = (p, nl, nu) => p.L[2] * nl + p.U[2] * nu;
  for (let i = from; i < end; i++) {
    if (!isRoad(i)) continue;
    const p = S[i], cs = constAt(p), Lv = p.L, Uv = p.U, K = p.kvec, Tv = p.T;
    // the two checks the user's decision added judge the EQUATION CORE's own roads only (word 'core', src/core/adapter.js), as the
    // roll-rate bar does below: the paused piece builder's word documents are not newly judged by them (its S phrase and its starter chain lift off at their
    // own tempo on the centreline, measured and flagged, never judged before)
    const coreRoad = segments[p.seg].word === 'core';
    let aT = 0, centre = null, hardest = null;   // opts.leanLines: the station's two kept lines
    if (sp.v) { const a = S[Math.max(0, i - 1)], b = S[Math.min(n - 1, i + 1)]; const va = sp.v[Math.max(0, i - 1)], vb = sp.v[Math.min(n - 1, i + 1)]; if (b.s > a.s) aT = (vb * vb - va * va) / (2 * (b.s - a.s)); }
    for (let k = 0; k < cs.n; k++) {
      const u = cs.a[k * CW], o = k * CW, cX = cs.a[o + 1], cY = cs.a[o + 2], cnl = cs.a[o + 3], cnu = cs.a[o + 4], csg = cs.a[o + 5], ccos = cs.a[o + 6], csgsin = cs.a[o + 7];
      // steep: the surface's angle to gravity, so a wall's ψ and the whole section's bank both count (ARCHITECTURE.md:87
      // "surfaces above ~50°"); red only for an export without CSP's wall raycasting
      if (opts.csp === false) { const up = Math.max(-1, Math.min(1, ny(p, cnl, cnu))); if (Math.acos(up) > car.steepDeg * DEG + 1e-12) raw.pts.push({ i, kind: 'red', s: p.s, u, reason: 'steep-without-raycast', worst: Math.acos(up) / DEG }); }
      const o0 = Lv[0] * cX + Uv[0] * cY, o1 = Lv[1] * cX + Uv[1] * cY, o2 = Lv[2] * cX + Uv[2] * cY;
      const margin = 1 - (K[0] * o0 + K[1] * o1 + K[2] * o2);
      if (margin <= 0) { raw.pts.push({ i, kind: 'red', s: p.s, u, reason: 'fold', worst: -margin }); continue; }
      // holds-above: on the CENTRELINE, a surface facing the ground (n·ŷ < 0) holds the car only while v²(κ⃗·n)/margin outweighs
      // gravity's pull off it, i.e. above v = sqrt(−g(n·ŷ) / ((κ⃗·n)/margin)) at a steady speed. Information in km/h; red where no speed holds
      // 2026-10-15, THE DOWNFORCE COUNTS (limits.js MACH6.downforce): d·v more presses the car on, so it holds where kn·v² + d·v + g·(n·ŷ) ≥ 0.
      // Curving toward the car (kn > 0) or not at all, there is one speed above which it holds; curving AWAY (kn < 0) it holds only between two
      // speeds, and is red when there are none, or when the lower is past the car's top speed
      if (u === 0 && coreRoad) {
        const nyc = ny(p, cnl, cnu);
        if (nyc < -1e-9) {
          const kn = (K[0] * nx(p, cnl, cnu) + K[1] * nyc + K[2] * nz(p, cnl, cnu)) / margin, gy = G * nyc;   // gy < 0: gravity pulling the car off
          let vHold = null;
          if (kn > 1e-12) vHold = (-dfPerMps + Math.sqrt(dfPerMps * dfPerMps - 4 * kn * gy)) / (2 * kn);
          else if (kn >= -1e-12) vHold = dfPerMps > 0 ? -gy / dfPerMps : null;
          else { const disc = dfPerMps * dfPerMps + 4 * kn * -gy; if (disc >= 0) { const v1 = (dfPerMps - Math.sqrt(disc)) / (2 * -kn); if (v1 <= kmh(car.vmaxKmh)) vHold = v1; } }
          if (vHold !== null) raw.pts.push({ i, kind: 'info', s: p.s, u, reason: 'holds-above', worst: vHold * 3.6 });
          else raw.pts.push({ i, kind: 'red', s: p.s, u, reason: 'no-speed-holds', worst: null });
        }
      }
      if (!sp.v) continue;
      const v = sp.v[i], n0 = nx(p, cnl, cnu), n1 = ny(p, cnl, cnu), n2 = nz(p, cnl, cnu);
      const l0 = csg === 0 ? Lv[0] : Lv[0] * ccos + Uv[0] * csgsin, l1 = csg === 0 ? Lv[1] : Lv[1] * ccos + Uv[1] * csgsin, l2 = csg === 0 ? Lv[2] : Lv[2] * ccos + Uv[2] * csgsin;
      const w = v * v / margin, f0 = (K[0] * w + Tv[0] * aT) + 0, f1 = (K[1] * w + Tv[1] * aT) + G, f2 = (K[2] * w + Tv[2] * aT) + 0;
      const line = { s: p.s, u, fN_g: (f0 * n0 + f1 * n1 + f2 * n2) / G, fLat_g: (f0 * l0 + f1 * l1 + f2 * l2) / G, fAlong_g: (f0 * Tv[0] + f1 * Tv[1] + f2 * Tv[2]) / G, f_g: Math.hypot(f0, f1, f2) / G };
      // 2026-10-15: fHold_g is the load WITH the car's downforce (d·v along the road's normal): what decides whether the car stays on. fN_g, the
      // load the 90 g and 20 g lines judge, is left as it was (limits.js MACH6.downforce says why)
      line.fHold_g = line.fN_g + dfPerMps * v / G;
      // opts.leanLines (2026-10-15, ELYSIUM's Close killed the page: ~2.1 million lines, 650 MB, in each overlap-check worker and in the track checker, which read
      // almost none): only the centreline (the lap proof's line) and the station's hardest-hit line (the load graph's) are kept, pushed after the station's
      // loop below. Every red and amber is still judged on every line here
      if (!opts.leanLines) raw.lines.push({ i, line });
      else if (u === 0) centre = line;
      else if (!hardest || line.fN_g > hardest.fN_g) hardest = line;
      // the centreline lift-off on an OPEN track (a closed one has it in the lap proof below, so it is not counted twice)
      if (!path.closed && coreRoad && u === 0 && line.fHold_g < 0) raw.pts.push({ i, kind: 'red', s: p.s, u, reason: 'leaves-surface', worst: -line.fHold_g });
      if (line.fN_g > car.provenG) raw.pts.push({ i, kind: 'amber', s: p.s, u, reason: 'load-above-proven', worst: line.fN_g });
      else if (line.fN_g >= car.suspensionStopG) raw.pts.push({ i, kind: 'info', s: p.s, u, reason: 'on-the-stops', worst: line.fN_g });
      // at chassisG or more, up to the proven line, the car rides on its chassis: AMBER, a limit known to hold (limits.js)
      if (line.fN_g >= car.chassisG && line.fN_g <= car.provenG) raw.pts.push({ i, kind: 'amber', s: p.s, u, reason: 'load-on-the-chassis', worst: line.fN_g });
      // on a surface tilted past wallSwerve.tiltDeg, the line's curvature in the road's plane (κ⃗·l over the margin, about dθ/ds·sin φ
      // for a climb change on a wall) asks the car sideways; where that is over sideG and the load into the road is under holdG, AMBER, worst the sideways g
      if (car.wallSwerve && n1 < Math.cos(car.wallSwerve.tiltDeg * DEG)) {
        const side = Math.abs(K[0] * l0 + K[1] * l1 + K[2] * l2) * w / G;
        if (side > car.wallSwerve.sideG && line.fN_g < car.wallSwerve.holdG) raw.pts.push({ i, kind: 'amber', s: p.s, u, reason: 'wall-swerve', worst: side });
      }
    }
    if (centre || hardest) for (const line of [centre, hardest].filter(Boolean).sort((a, b) => a.u - b.u)) raw.lines.push({ i, line });   // u order within the station, as the full set
    if (i + 1 < n && isRoad(i + 1) && S[i + 1].seg === p.seg) for (let k = 0; k < cs.n; k++) {
      const q = S[i + 1], o = k * CW, cnl = cs.a[o + 3], cnu = cs.a[o + 4];
      const d = Math.max(-1, Math.min(1, nx(p, cnl, cnu) * nx(q, cnl, cnu) + ny(p, cnl, cnu) * ny(q, cnl, cnu) + nz(p, cnl, cnu) * nz(q, cnl, cnu)));
      const deg = Math.acos(d) / DEG;
      if (deg > car.seamP90Deg) raw.pts.push({ i, kind: 'amber', s: p.s, u: cs.a[k * CW], reason: 'seam-past-envelope', worst: deg });
    }
    // a hole inside a road word: consecutive road stations further apart than their s says
    if (i + 1 < n && isRoad(i + 1) && len(sub(S[i + 1].pos, S[i].pos)) > (S[i + 1].s - S[i].s) * 1.5 + 1e-6) raw.pts.push({ i, kind: 'red', s: S[i].s, u: null, reason: 'gap-in-road' });
  }

  // ── segment-level reds (ARCHITECTURE.md:81-87), from station `from`'s segment on ──
  // from the segment of station `from`: revalidate's one-station look-back already puts that station in the word before
  // the change, so the old head (whose gap exemption ends when it stops being the head) is always re-checked
  const fromSeg = S[Math.min(from, n - 1)].seg, lastSeg = S[n - 1].seg;
  raw.fromSeg = fromSeg;
  // each segment's first and last station, in one pass (this was a scan of every station per segment)
  const firstOf = new Array(segments.length).fill(-1), lastOf = new Array(segments.length).fill(-1);
  for (let i = 0; i < n; i++) { const j = S[i].seg; if (firstOf[j] < 0) firstOf[j] = i; lastOf[j] = i; }
  // a cup's joint (legacy <-> cup, the lap seam) or any joint inside a cup whose curve steps more than 1 mm: red, so
  // the panel never reads "0 red · lap proved" over a cliff. Word documents' joints are unchanged (jointSteps looks only where a cup is).
  const jointStep = new Map(P.jointSteps(segments, path.closed).filter((x) => x.m > 1e-3).map((x) => [x.j, x]));
  segments.forEach((g, j) => {
    if (j < fromSeg) return;
    if (firstOf[j] < 0 || firstOf[j] >= end) return;   // a segment wholly in the pending stretch is not checked yet
    const s0 = S[firstOf[j]].s, s1 = S[lastOf[j]].s;
    if (jointStep.has(j)) raw.segReds.push({ j, s: s0, s1: s0, u: null, reason: 'joint-step', worst: jointStep.get(j).m });
    if (g.kind !== 'gap' && g.profile) {
      const pr = profiles[j], w = pr.u[pr.u.length - 1] - pr.u[0], edgeDeg = Math.max(pr.psi[0], pr.psi[pr.psi.length - 1]) / DEG;
      if (pr.psi[0] >= Math.PI - 1e-6 && pr.psi[pr.psi.length - 1] >= Math.PI - 1e-6 && w < TUBE_MIN_W) raw.segReds.push({ j, s: s0, s1, u: null, reason: 'tube-too-narrow', worst: w });   // a CLOSED tube (both edges at 180°) under the camera's width
      const cap = pr.font === 'edge' ? EDGE_CAP_DEG : pr.font === 'tube-edge' ? TUBE_EDGE_CAP_DEG : null;
      if (cap !== null && edgeDeg > cap + 1e-3) raw.segReds.push({ j, s: s0, s1, u: null, reason: 'edge-past-cap', worst: edgeDeg });
    }
    // a gap that is not a jump is a hole; the open head is exempt (INTERFACES §4: "no 'gap in road' red at the head"). A jump is the word 'jump',
    // or the equation core's FLIGHT: a gap the adapter writes as part 'gap' of word 'core' with its own landing ramp next (src/core/adapter.js
    // toSegments). Its gap is intended; any other gap, the core's included, is still a hole
    if (g.kind === 'gap' && g.word !== 'jump' && !isCoreFlight(segments, j) && !(!path.closed && j === lastSeg)) raw.segReds.push({ j, s: s0, s1, u: null, reason: 'gap-in-road' });
    if (g.kind !== 'gap' && g.word === 'wall-ride' && /^WALL/i.test(profiles[j].material)) raw.segReds.push({ j, s: s0, s1, u: null, reason: 'wall-ride-from-wall-object' });
  });

  stacked(S, isRoad, profiles, path, car, opts, from, raw.stacked, rederive, end);
  raw.end = end;

  // ── whole-track reds that do not depend on stations ──
  const red = [], notChecked = [];
  if (opts.softCollision === false) red.push({ s: S[0].s, s1: S[n - 1].s, u: null, reason: 'missing-soft-collision' });
  if (Array.isArray(opts.folds)) {
    for (const f of opts.folds) if (end === n || f.s < S[end].s) red.push({ s: f.s, u: f.u == null ? null : f.u, reason: f.other ? 'self-intersection' : 'fold', worst: f.margin == null ? null : -f.margin });
  } else notChecked.push('self-intersection: not checked, because the road mesh\'s fold list was not given');
  // gaps in the PHYSICS road the downforce ray can fall into (raygap.js): needs the built road, which the export has
  // measured round a closed lap, and an edge whose probe met only ANOTHER pass is no gap; it is kept as a near-touch, reported in info below
  const nearRaw = [];
  if (Array.isArray(opts.roadMesh)) {
    for (const g of rayGaps(opts.roadMesh, S, car.downforceRay, { lapM: path.closed ? (path.lengthM || (S[n - 1].s - S[0].s)) : null, near: nearRaw })) if (g.s != null && (end === n || g.s < S[end].s)) red.push({ s: g.s, u: g.u, reason: 'downforce-ray-gap', worst: g.widthM });
  } else notChecked.push('downforce-ray-gap: needs the built physics road (src/validate/raygap.js); pass opts.roadMesh');
  for (const p of raw.pts) if (p.kind === 'red') red.push(p);
  for (const r of raw.segReds) red.push(r);
  // THE PASS CLEARANCE (D623, src/validate/passclear.js): a road over another closer than its underside's depth plus CAR_MARGIN_M is RED, worst the metres short. On request
  // (opts.passClearance: the live checker and the builder ask; the export does not, it warns on its own), with the track's apron width (opts.apronM, doc.edgeApronM), its slope (opts.apronSlopeDeg, D680) and the underside's depth (opts.undersideDepthM).
  // A whole-track read like the roll rate, so revalidate equals validate; during a drag's window only the settled stations keep theirs (as the folds above): a settled
  // station under road the drag moved is red at once, never a stale clean (app/test/validate-ui-incval.test.js)
  if (opts.passClearance) {
    for (const f of passClearance(path, segments, { apronM: opts.apronM, slopeDeg: opts.apronSlopeDeg, depthM: opts.undersideDepthM, level: !!opts.apronSlopeLevel })) if (end === n || f.s < S[end].s) red.push({ s: f.s, u: f.u, reason: 'pass-clearance', worst: f.shortM });
  }   // (not asked, it is not listed as unchecked: the export does not ask, and its warnings are the user's words; it warns on the rule itself)
  // the roll rate: a whole-track check read from the path (a station's chord reaches 10 m each side, so it is recomputed every call and revalidate equals validate)
  const rollAmber = [];
  // the core's own segments only (word 'core', src/core/adapter.js): the paused piece builder's word documents are not newly judged by a bar the track B lap measured for the equation core's roads (their lap seams step the roll)
  const isCore = (i) => isRoad(i) && segments[S[i].seg].word === 'core';
  for (const q of rollRates(S, isCore, path.closed, path.lengthM || (S[n - 1].s - S[0].s))) {
    if (q.i >= end) continue;
    if (q.rate > ROLL_RED_DEG_M) red.push({ s: q.s, u: null, reason: 'roll-rate', worst: q.rate });
    else if (q.rate > ROLL_AMBER_DEG_M) rollAmber.push({ s: q.s, u: null, reason: 'roll-rate', worst: q.rate });
  }
  // two passes closer than car.stackedM are INFORMATION, not red. The user, 2026-10-22: "the tracks can be under 2m apart as long as the geometry
  // isnt clipping into eachother". Geometry that clips is red as self-intersection (the mesh's folds, above); the stack is still found and reported in info
  const stackedInfo = [...raw.stacked.values()].map((e) => ({ s: e.s, u: e.u, reason: 'stacked-within-2m', worst: e.worst }));
  // where the stack CLIPS (stacked() below, the gap along the normal changes sign or is zero), it is red as self-intersection, but only where no mesh's folds were
  // given: with them, the mesh's own self-check (bvh.js) is the authority and has already said where the road meets itself
  if (!Array.isArray(opts.folds)) for (const e of raw.stacked.values()) if (e.clip) red.push({ s: e.s, u: e.u, reason: 'self-intersection', worst: null });
  // less than car.overheadM of room under another road (the gap along this road's normal) is AMBER, 'low-overhead', worst the room in metres; a clip is red above
  const overheadAmber = [...raw.stacked.values()].filter((e) => !e.clip && e.low < car.overheadM).map((e) => ({ s: e.s, u: e.u, reason: 'low-overhead', worst: e.low }));
  // bank, cup and edge stacked (stackCurl above), a whole-track read like the roll rate, so revalidate equals validate; worst is the change in degrees, u the raised side's rim
  const stackAmber = [], sinMin = Math.sin(STACK_MIN_DEG * DEG);
  for (let i = 0; i < end; i++) {
    if (!isRoad(i)) continue;
    const p = S[i], sg = p.L[1] >= sinMin ? 1 : p.L[1] <= -sinMin ? -1 : 0; if (!sg) continue;   // L[1] is the sine of the bank, + = left side up
    const g = segments[p.seg], pr = P.readsBlend(g) && g.blend ? P.atSegment(g, p.s - segS0[p.seg]) : profiles[p.seg];   // the cross-section the loads read (constAt)
    if (!pr || pr.font !== 'edge') continue;
    const curl = stackCurl(pr, sg);
    if (curl > STACK_CURL_DEG) stackAmber.push({ s: p.s, u: sg > 0 ? pr.u[pr.u.length - 1] : pr.u[0], reason: 'bank-cup-edge', worst: curl });
  }
  const amber = [...raw.pts.filter((p) => p.kind === 'amber'), ...rollAmber, ...overheadAmber, ...stackAmber, ...sustainedLoad(raw.lines, S, sp.v, isRoad, car, end, path.closed && end === n ? (path.lengthM || (S[n - 1].s - S[0].s)) : 0)], info = [...raw.pts.filter((p) => p.kind === 'info'), ...stackedInfo, ...nearTouches(nearRaw, car, step, (s) => end === n || s < S[end].s)];
  const lines = raw.lines.slice().sort((a, b) => a.i - b.i).map((l) => l.line);   // station order, u order within

  // ── jumps (ARCHITECTURE.md:72-80) ──
  const jumps = [];
  segments.forEach((g, j) => {
    if (g.kind !== 'gap') return;
    const first = firstOf[j]; if (first < 0) return;
    if (first >= end) { jumps.push({ s: S[first].s, id: g.id, pending: true, deferred: true, reason: 'not checked until the drag ends' }); return; }
    let last = first; while (last + 1 < n && S[last + 1].seg === j) last++;
    // THE LIP is the station AT the gap's start, the end of the take-off road. buildPath samples every boundary and
    // gives it to the segment it starts, so there it is the flight's first station, S[first]; a path sampled the other
    // way (the boundary kept by the road before) has it at S[first − 1]. So the lip is whichever of the two sits at the
    // gap's start s. (It used to be always S[first − 1], which on buildPath's paths is one station BEFORE the edge:
    // every jump read one station step too long, a 12 m gap as 13 m at a 1 m step. test/validate_head.test.js pins it.)
    // the gap's start s, from the segment lengths (on paths this is exactly path.starts[j].s). Where segments carry no
    // length it is NaN, and the older rule (the road's last station) stands, right for a path that keeps the boundary on
    // the road before.
    const sGap = S[0].s + segments.slice(0, j).reduce((a, x) => a + x.length, 0);
    const take = first > 0 && !(Math.abs(S[first].s - sGap) < Math.abs(S[first - 1].s - sGap)) ? first - 1 : first, land = last + 1;
    if (first === 0 || land >= n) { jumps.push({ s: S[first].s, id: g.id, pending: true, reason: land >= n ? 'no landing yet (open head)' : 'no take-off road' }); return; }
    const A = S[take], axis = (() => { const h = [A.T[0], 0, A.T[2]], l = len(h); return l > 0 ? mul(h, 1 / l) : [0, 0, 1]; })();
    const x = (p) => dot(sub(p, A.pos), axis), D = x(S[land].pos), dh = S[land].pos[1] - A.pos[1];
    // THE LANDING SEARCH: 150 m of road past the landing lip (opts.landingSearchM), and never less than the jump's OWN
    // landing ramp, the road resolve sized to catch both measured falls at the design speed (resolve.js landingRamp). A
    // search shorter than the ramp read a touchdown ON the ramp as a miss: the measured 81 m jump at 755 km/h comes down
    // about 152 m past the lip, on a 162 m ramp (the ripple; test/validate_jumps.test.js).
    const own = segments[j + 1] && segments[j + 1].part === 'land' && segments[j + 1].id === g.id ? segments[j + 1].length : 0;   // a word jump's own ramp (the core's free jump has none)
    const searchM = Math.max(opts.landingSearchM || 150, own);
    const landingRoad = [];
    for (let i = land; i < n && isRoad(i) && S[i].s - S[land].s <= searchM; i++) landingRoad.push({ x: x(S[i].pos), y: S[i].pos[1] - A.pos[1] });
    const v = sp.v ? sp.v[take] : null;
    // A landing lip NOT AHEAD of the take-off lip (a measured gap ≤ 0: the flight would go straight up or backwards) has
    // no flight to check. It is RED, with that reason, and never a throw: validation runs under the user's hand, and a
    // throw there is a crash path (checkJump threw on it once, and buildExport passed the throw straight through)
    // THE FREE JUMP (the equation core's flight): the user placed the landing and tunes it by driving (the user: "through testing in the game trial
    // and error driving it themselves"), so nothing is computed about where the car lands: no arcs, no landing zone, no reach. Its gap is intended (above).
    // A landing placed BEHIND its take-off is a WARNING, never a red: he put it there
    if (isCoreFlight(segments, j)) {
      jumps.push({ s: A.s, id: g.id, free: true, speed: v, gap: D, climb: dh, rampDeg: Math.asin(Math.max(-1, Math.min(1, A.T[1]))) * 180 / Math.PI, minSpeed: null, landings: [], reachable: true, badGap: !(D > 0) });
      if (!(D > 0)) amber.push({ s: A.s, s1: S[last].s, u: null, reason: 'jump-gap-not-forward', worst: Number.isFinite(D) ? -D : null });
      return;
    }
    if (!(D > 0)) {
      jumps.push({ s: A.s, id: g.id, speed: v, gap: D, climb: dh, rampDeg: Math.asin(Math.max(-1, Math.min(1, A.T[1]))) * 180 / Math.PI, minSpeed: null, landings: [], reachable: false, badGap: true });
      red.push({ s: A.s, s1: S[last].s, u: null, reason: 'jump-gap-not-forward', worst: Number.isFinite(D) ? -D : null });
      return;
    }
    const r = checkJump({ D, dh, thetaRad: Math.asin(Math.max(-1, Math.min(1, A.T[1]))), v, landingRoad, jumpG: car.jumpG, reach: car.reach });
    jumps.push({ s: A.s, id: g.id, speed: v, ...r, downforceStep: DOWNFORCE_STEP(car) });
  });

  // ── the open end and the landings ──
  // An OPEN end must sit on road. A head that is a jump's flight is over nothing: a hole at the head (ARCHITECTURE.md:82).
  // The open-head exemption above is for a gap word that is still being placed; a jump's flight never ends on road by
  // itself, so it is red until a landing is there (the jump word's own landing ramp, or the next word).
  if (end === n && !path.closed && n && segments[lastSeg].kind === 'gap') {
    const first = firstOf[lastSeg];
    red.push({ s: S[first].s, s1: S[n - 1].s, u: null, reason: 'head-in-the-air' });
  }
  // With a known take-off speed, the landing road should catch BOTH landings (ARCHITECTURE.md:75-78; jumps.js). A missed one is AMBER, a WARNING
  // (the user: "the jumps are going to have to be tested by the user through trial and error driving it in assetto themselves"): it never
  // blocks an export or an install. `worst` is the heaviest fall that misses. A gap with NO landing ramp is still red above (gap-in-road, a hole).
  for (const jp of jumps) {
    if (jp.pending || !Number.isFinite(jp.speed)) continue;
    const missed = jp.landings.filter((L) => !L.caught);
    if (missed.length) amber.push({ s: jp.s, s1: jp.s + jp.gap, u: null, reason: 'landing-misses-zone', worst: Math.max(...missed.map((L) => L.g)) });
  }

  // ── the lap (ARCHITECTURE.md:88-89) ──
  // opts.lap === false DEFERS the proof (the lap proof runs on demand or debounced, NEVER on every drag tick):
  // the result says so, and lapOf() gives the proof from the result afterwards, the same as it would have been
  let lap;
  if (!path.closed) lap = { ok: null, reason: 'open' };
  else if (end < n) lap = { ok: null, reason: 'deferred' };
  else if (!sp.v) lap = { ok: null, reason: 'no-speed-model' };
  else if (opts.lap === false) lap = { ok: null, reason: 'deferred' };
  else lap = proveLap(S, isRoad, sp.v, lines, jumps);

  const result = {
    speed: sp.v ? S.map((p, i) => ({ s: p.s, v: sp.v[i], from: sp.from })) : [],
    speedFrom: sp.from,
    lines, red: ranges(red, step), amber: ranges(amber, step), info: ranges(info, step), jumps, lap, notChecked,
    pendingFrom: end < n ? S[end].s : null,
  };
  // the raw findings ride along, NOT enumerable, so a result compares and serialises as the INTERFACES shape alone
  Object.defineProperty(result, '_raw', { value: raw, enumerable: false });
  return result;
}

/** The ghost lap's proof on a closed loop: its time, its slowest speed, and every place the lap would fail. */
// a jump's REACH (a landing the car flies past, or one too deep below the take-off to reach) is a WARNING, `warn`, not a reason the lap fails:
// the user tunes jumps by driving them. The lap still fails (`where`) on a stall, a leave of the surface, or a jump whose landing lip is not ahead.
function proveLap(S, isRoad, v, lines, jumps) {
  const n = S.length, where = [], warn = [];
  let t = 0, minV = Infinity;
  for (let i = 0; i < n; i++) {
    minV = Math.min(minV, v[i]);
    if (i) { const va = (v[i] + v[i - 1]) / 2; t += va > 0 ? (S[i].s - S[i - 1].s) / va : Infinity; }
    if (isRoad(i) && !(v[i] > 0)) where.push({ s: S[i].s, reason: 'stall' });
  }
  for (const l of lines) { const hold = l.fHold_g !== undefined ? l.fHold_g : l.fN_g; if (l.u === 0 && hold < 0) where.push({ s: l.s, reason: 'leaves-surface', fN_g: hold }); }   // with the downforce (2026-10-15)
  for (const jp of jumps) {
    if (jp.pending || jp.free) continue;   // a free jump is the user's to tune by driving; the lap proof says nothing about it
    if (jp.badGap) { where.push({ s: jp.s, reason: 'jump-gap-not-forward', gap: jp.gap }); continue; }
    for (const L of jp.landings) if (!L.caught) warn.push({ s: jp.s, reason: `jump-not-caught-${L.g}g`, speed: jp.speed, minSpeed: L.minSpeed });
    if (!jp.reachable) warn.push({ s: jp.s, reason: 'landing-unreachable' });
  }
  return { ok: where.length === 0, timeS: t, minV, where, warn };
}

/**
 * The lap a result DEFERRED (validate with opts.lap === false), proven now from the result itself: its speeds, lines and
 * jumps are the ones the proof reads, so this equals the lap an undeferred validate gives (tested). Any other lap is
 * returned as it is. O(stations + lines + jumps): no load or stack is recomputed.
 */
function lapOf(path, segments, result) {
  if (!result.lap || result.lap.reason !== 'deferred') return result.lap;
  const S = path.samples, isRoad = (i) => segments[S[i].seg].kind !== 'gap';
  return proveLap(S, isRoad, result.speed.map((x) => x.v), result.lines, result.jumps);
}

/** The station index of opts.uptoS (the first station at or past it), or undefined: no window. */
const uptoOf = (S, opts) => { if (opts.uptoS == null) return undefined; const k = S.findIndex((p) => p.s >= opts.uptoS - 1e-9); return k < 0 ? S.length : k; };

/**
 * validate(path, segments, opts): the whole track. With opts.uptoS, only the stations before it; the rest is PENDING
 * (result.pendingFrom), checked by the next revalidate. With opts.leanLines, result.lines holds at each station only the centreline (u = 0)
 * and the hardest-hit line: the same red, amber, info, lap and load graph (app/validate-ui/graph.js, the highest load per station), for the overlap
 * check (app/core/overlapjob.js) and the track checker's worker (app/validate-ui/checkjob.js), which read nothing else of them.
 */
function validate(path, segments, opts = {}) { return core(path, segments, opts, 0, null, uptoOf(path.samples, opts)); }

/**
 * linesBetween(path, segments, fromS, toS, opts): the load lines (result.lines) at the stations from lap distance fromS to toS, both included, as validate gives
 * them there: the speed profile is the whole track's and each station's loads are its own, so every line is the one a whole validate makes at that station.
 * Lines only: a red or a lap read from part of a track is not the track's. For Even's sentence (app/core/evenwords.js), which reads the centre line's load
 * inside the level's window and nowhere else (D678 repair: three whole validates took 33 s on a 27.6 km lap).
 */
function linesBetween(path, segments, fromS, toS, opts = {}) {
  if (!path || !Array.isArray(path.samples)) throw new Error('validate: needs a path with samples and the segments');
  if (!Number.isFinite(fromS) || !Number.isFinite(toS) || toS < fromS) throw new Error(`validate: linesBetween needs fromS <= toS, got ${fromS} and ${toS}`);
  const S = path.samples, a = S.findIndex((p) => p.s >= fromS - 1e-9), b = S.findIndex((p) => p.s > toS + 1e-9);
  if (a < 0) return [];
  return core(path, segments, { ...opts, lap: false }, a, null, b < 0 ? S.length : b).lines;
}

/**
 * Re-check after the path changed from `fromS` on (an append at the head, or an edit of the word starting there):
 * docs/INTERFACES.md §4 `revalidate(prev, path, segments, fromS, opts)`. Everything before fromS − look-back (above) is
 * carried from `prev`; the rest is recomputed. The result equals `validate(path, segments, opts)` exactly (tested).
 * A full `validate` runs instead when the carried part could have changed: the path is closed (the closing twist moves
 * every frame), `prev` has no raw findings, or the speed model changed (e.g. a word without a design speed was added).
 *
 * THE DRAG WINDOW. opts.uptoS bounds the recheck: stations from it on are PENDING, and
 * result.pendingFrom says where they start. Every station before it is exact: a pending station still has its stacking
 * measured against them. A `prev` that was windowed carries nothing past its pendingFrom, so the next revalidate starts
 * no later than there; revalidate(windowed, …, prev.pendingFrom) with no uptoS finishes the track, equal to a full
 * validate exactly (tested).
 */
function revalidate(prev, path, segments, fromS, opts = {}) {
  if (!prev || !prev._raw || path.closed) return validate(path, segments, opts);
  const S = path.samples;
  // before the edit's cut nothing moved, so the previous pending start still names the same station
  if (prev.pendingFrom != null && prev.pendingFrom < fromS) fromS = prev.pendingFrom;
  let from = S.findIndex((p) => p.s >= fromS - 1e-9);
  if (from < 0) from = S.length - 1;
  from = Math.max(0, from - 1);   // look-back: one station (loads, seams, holes)
  const car = { ...MACH6, ...(opts.car || {}) };
  // a different speed model, or a different design speed from the picker, changes every load: re-validate everything
  if (speedProfile(path, segments, car, opts).from !== prev._raw.speedFrom || opts.designSpeed !== prev._raw.designSpeed) return validate(path, segments, opts);
  return core(path, segments, opts, from, prev._raw, uptoOf(S, opts));
}

/**
 * what this finds is INFORMATION (the result's info), not red: two passes may be closer than 2 m as long as they do not clip.
 * Drivable surfaces stacked within `car.stackedM` (ARCHITECTURE.md:85): surface points of two passes of the road closer
 * than that. Points on the same pass (within `minSeparationM` of s, default 25 m, inferred: well beyond any cross-section
 * and any radius a T-180 drives, FINDINGS.md:39 "about 33–50 m radius at the tightest") are not a stack.
 * Only stations from `from` on (plus the `rederive` stations) are QUERIED, against every station; a hit marks both
 * stations, each keeping its worst (deepest) overlap. With from = 0 that is the whole-track check.
 *
 * THE POINTS are each road station's surface: the profile's u, with points at most 1 m apart laterally between them, at
 * q = pos + L·X + U·Y. Two points of different passes closer than `cell` are a stack. Which pairs are measured (the
 * incremental-validation design) is decided per STATION PAIR first, by two lower bounds on the distance between any
 * point of station i and any point of station j, where r is a station's largest |(X, Y)| (its points lie within r of
 * pos, in the plane through pos normal to T):
 *   · the sphere bound   |pos_j − pos_i| − r_i − r_j
 *   · the plane bound    |T_i·(pos_j − pos_i)| − r_j·sinθ, and the same from j's side   (θ the angle between T_i and T_j:
 *                        i's points have no T_i component, j's have at most r_j·sinθ; this is what rejects the
 *                        same road 25 m on, which the sphere bound cannot)
 * Only a pair both bounds leave under cell (+ SLACK for rounding) has its points measured, with the same arithmetic as
 * the point-by-point check this replaced, so a finding is bit-identical; a pair that is rejected has no point within
 * cell of the other's. Candidates come from a grid over station positions whose cell is 2·r_max + cell, so every pair
 * that can hold a stack is in neighbouring grid cells. The cost is the stations near each queried station, not every
 * surface point of the track (the point grid this replaced was 95% of a full validate at 40 km: 3.1 of 3.3 s).
 */
const SLACK = 1e-4;   // m: a pair whose bounds clear the stack distance by less than this is measured anyway
const CLIP_EPS = 0.02;   // m: a gap along the normal within this of zero is one road lying on the other (inferred: well under any road's thickness or a car's)
function stacked(S, isRoad, profiles, path, car, opts, from, out, rederive = new Set(), end = S.length) {
  const cell = car.stackedM, sep = opts.minSeparationM || 25, L = path.lengthM || (S[S.length - 1].s - S[0].s), n = S.length;
  // the lateral points of each segment's profile, with their (X, Y) and the largest |(X, Y)|, once per segment
  const lat = new Map();
  const latOf = (j) => {
    let e = lat.get(j);
    if (e) return e;
    const prof = profiles[j];
    e = remembered(latMemo, prof, () => {
      const us = [];
      for (let k = 0; k < prof.u.length; k++) { us.push(prof.u[k]); if (k + 1 < prof.u.length) { const m = Math.ceil((prof.u[k + 1] - prof.u[k]) / 1); for (let jj = 1; jj < m; jj++) us.push(prof.u[k] + (prof.u[k + 1] - prof.u[k]) * jj / m); } }
      // PACKED: [X0, Y0, X1, Y1, …], one Float64Array; as an [X, Y] array per point the 100 km stadium's 50,034 segments kept 205 MB alive.
      // r folds Math.max over the same hypots in the same order as Math.max(0, ...all), so it is the same number (NaN if any is)
      const xy = new Float64Array(2 * us.length); let r = 0;
      for (let k = 0; k < us.length; k++) { const [X, Y] = P.offsetAt(prof, us[k]); xy[2 * k] = X; xy[2 * k + 1] = Y; r = Math.max(r, Math.hypot(X, Y)); }
      return { us, xy, r };
    });
    lat.set(j, e); return e;
  };
  let rMax = 0;
  // each station's r, whether it is queried, and its s and pos in flat arrays (the pair loop reads them for every candidate)
  const rOf = new Float64Array(n), qd = new Uint8Array(n), sOf = new Float64Array(n), px = new Float64Array(n), py = new Float64Array(n), pz = new Float64Array(n);
  for (let i = 0; i < n; i++) if (isRoad(i)) { rOf[i] = latOf(S[i].seg).r; rMax = Math.max(rMax, rOf[i]); qd[i] = i >= from || rederive.has(i) ? 1 : 0; sOf[i] = S[i].s; px[i] = S[i].pos[0]; py[i] = S[i].pos[1]; pz[i] = S[i].pos[2]; }
  const B = 2 * rMax + cell + SLACK, grid = new Map();
  // an exact integer key per grid cell, counted from the track's own lowest cell (one row of margin each side), so on
  // any track up to ~2^30 cells in its box the key is a small integer, which a Map hashes fastest
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) if (isRoad(i)) for (let d = 0; d < 3; d++) { const c = Math.floor(S[i].pos[d] / B); if (c < lo[d]) lo[d] = c; if (c > hi[d]) hi[d] = c; }
  const NY = hi[1] - lo[1] + 3, NZ = hi[2] - lo[2] + 3;
  const keyOf = (a, b, c) => (a * NY + b) * NZ + c;   // exact while (hi − lo + 3)³ < 2^53: any track on Earth
  const kx = new Int32Array(n), ky = new Int32Array(n), kz = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    if (!isRoad(i)) continue;
    const p = S[i].pos; kx[i] = Math.floor(p[0] / B) - lo[0] + 1; ky[i] = Math.floor(p[1] / B) - lo[1] + 1; kz[i] = Math.floor(p[2] / B) - lo[2] + 1;
    const k = keyOf(kx[i], ky[i], kz[i]), list = grid.get(k);
    if (list) list.push(i); else grid.set(k, [i]);
  }
  // the points of a station, computed only when a pair needs them (q exactly as pos + (L·X + U·Y), per component)
  const ptsCache = new Map();
  const ptsOf = (i) => {
    let q = ptsCache.get(i);
    if (q) return q;
    const { us, xy } = latOf(S[i].seg), { pos, L: l, U: w } = S[i];
    q = us.map((u, k) => { const X = xy[2 * k], Y = xy[2 * k + 1]; return { q: add(pos, add(mul(l, X), mul(w, Y))), s: S[i].s, u, i }; });
    ptsCache.set(i, q); return q;
  };
  // one entry per station: its deepest overlap, the smaller u on a tie, so the answer never depends on visiting order; `clip` is kept if any pair clipped
  const mark = (pt, worst, partner, clip = false, low = Infinity) => {
    if (pt.i >= end) return;   // a pending station keeps no finding: it is checked in full when the window ends
    const k = pt.i, e = out.get(k);
    const eLow = e && e.low !== undefined ? e.low : Infinity, lo = Math.min(low, eLow);   // the least room overhead any pair left this station
    // which partner set that room (the smaller index on a tie) and the largest partner that clipped, so the carry can tell when either has changed
    const lowP = low < eLow || (low === eLow && low < Infinity && (e.lowP === undefined || partner < e.lowP)) ? partner : e ? e.lowP : undefined;
    const clipP = clip ? Math.max(partner, e && e.clipP !== undefined ? e.clipP : -1) : e ? e.clipP : undefined;
    const tags = { ...(lowP !== undefined ? { lowP } : {}), ...(clipP !== undefined ? { clipP } : {}) };
    if (!e || worst > e.worst || (worst === e.worst && pt.u < e.u)) out.set(k, { i: pt.i, s: pt.s, u: pt.u, worst, p: partner, clip: clip || !!(e && e.clip), low: lo, ...tags });
    else if ((clip && !e.clip) || lo < e.low || lowP !== e.lowP || clipP !== e.clipP) out.set(k, { ...e, clip: clip || e.clip, low: lo, ...tags });
  };
  // THE CLIP TEST without a mesh (the live checker and every check that runs validate without the mesh's folds have no self-intersection test, so the stack
  // was their only sign of one road on another). For a pair of stations the stack measures, each point of one is taken over the other's surface: its nearest
  // point there, when it lies within half a station step along the road and not beyond the road's edges; the gap along that surface's normal is then signed.
  // The two roads CLIP where that gap changes sign (one passes through the other) or is within CLIP_EPS of zero (one lies on the other). The normal is the
  // road's own (T × the cross-section's direction at that point), so a cup or a wall is judged against its own surface, not the station's plane.
  const geomCache = new Map();
  const geomOf = (i) => {
    let g = geomCache.get(i);
    if (g) return g;
    const Q = ptsOf(i), T = S[i].T, m = Q.length, nrm = [], acr = [];
    for (let k = 0; k < m; k++) {
      const c = sub(Q[Math.min(m - 1, k + 1)].q, Q[Math.max(0, k - 1)].q), cl = len(c) || 1, cu = mul(c, 1 / cl);
      const nn = [T[1] * cu[2] - T[2] * cu[1], T[2] * cu[0] - T[0] * cu[2], T[0] * cu[1] - T[1] * cu[0]], nl = len(nn) || 1;
      acr.push(cu); nrm.push(mul(nn, 1 / nl));
    }
    const hs = 0.5 * Math.max(i + 1 < n ? S[i + 1].s - S[i].s : 0, i > 0 ? S[i].s - S[i - 1].s : 0) + CLIP_EPS;
    g = { Q, nrm, acr, T, hs }; geomCache.set(i, g); return g;
  };
  /** a row of another road's points (a station's, or one between two stations) over station i's surface, by the sign of their gap along its normal */
  const sides = (i, Bq) => {
    const A = geomOf(i), last = A.Q.length - 1; let pos = false, neg = false, zero = false, room = Infinity;   // room: the least gap above this road
    for (const o of Bq) {
      let best = -1, bd = Infinity;
      for (let k = 0; k <= last; k++) { const d = len(sub(o.q, A.Q[k].q)); if (d < bd) { bd = d; best = k; } }
      if (!(bd < cell)) continue;
      const v = sub(o.q, A.Q[best].q);
      if (Math.abs(dot(v, A.T)) > A.hs) continue;                                                    // not over this station's stretch of road
      const lat = dot(v, A.acr[best]); if ((best === 0 && lat < -CLIP_EPS) || (best === last && lat > CLIP_EPS)) continue;   // beyond the road's edge
      const g = dot(v, A.nrm[best]); if (g > CLIP_EPS) { pos = true; room = Math.min(room, g); } else if (g < -CLIP_EPS) neg = true; else zero = true;
    }
    return { pos, neg, zero, room };
  };
  // ALONG THE ROAD: two roads whose edge strips cross between stations show one sign at every station, so each station is signed together with the rows
  // linearly between it and its neighbours (at a quarter, a half and three quarters of the way, as the mesh's own triangles run between its rows): a sign change
  // among them is the road passing through the other between stations
  const rowsOf = (j) => {
    const rows = [ptsOf(j)];
    for (const k of [j - 1, j + 1]) {
      if (k < 0 || k >= n || !isRoad(k)) continue;
      const A0 = ptsOf(j), B0 = ptsOf(k); if (A0.length !== B0.length) continue;
      for (const t of [0.25, 0.5, 0.75]) rows.push(A0.map((p, m) => ({ q: add(p.q, mul(sub(B0[m].q, p.q), t)) })));
    }
    return rows;
  };
  const around = (i, j) => {
    const r = { pos: false, neg: false, zero: false, room: Infinity };
    for (const row of rowsOf(j)) { const x = sides(i, row); r.pos = r.pos || x.pos; r.neg = r.neg || x.neg; r.zero = r.zero || x.zero; r.room = Math.min(r.room, x.room); }
    return r;
  };
  // the pair's verdict: whether the two roads clip, and the room each has under the other: the least gap ALONG ITS OWN NORMAL to the other's surface over it
  // (the "up" of a car on it), Infinity where the other road is not over it
  const verdictOf = (i, j) => {
    const a = around(i, j), b = around(j, i);
    return { clip: (a.pos && a.neg) || a.zero || (b.pos && b.neg) || b.zero, roomI: a.room, roomJ: b.room };
  };
  const lim = cell + SLACK;
  for (let i = 0; i < n; i++) {
    if (!qd[i]) continue;   // not a road station, or not queried
    const A = S[i], ri = rOf[i], sA = sOf[i], ax = px[i], ay = py[i], az = pz[i];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let d = -1; d <= 1; d++) {
      const list = grid.get(keyOf(kx[i] + a, ky[i] + b, kz[i] + d));
      if (!list) continue;
      for (let t = 0; t < list.length; t++) {
        const j = list[t];
        // a pair of two PENDING stations waits for the window to end; a pending station is still measured against the
        // window and everything before it, so a station that is not pending never shows a stale "clean"
        if (i >= end && j >= end) continue;
        if (qd[j] && j <= i) continue;   // a pair of two queried stations is measured once
        let ds = Math.abs(sOf[j] - sA); if (path.closed) ds = Math.min(ds, L - ds);
        if (ds < sep) continue;
        const rj = rOf[j], dx = px[j] - ax, dy = py[j] - ay, dz = pz[j] - az;
        if (Math.sqrt(dx * dx + dy * dy + dz * dz) - ri - rj >= lim) continue;   // a bound, with SLACK: its rounding does not matter
        const Bj = S[j];
        const c = dot(A.T, Bj.T), sin = Math.sqrt(Math.max(0, 1 - c * c));
        if (Math.abs(A.T[0] * dx + A.T[1] * dy + A.T[2] * dz) - rj * sin >= lim) continue;
        if (Math.abs(Bj.T[0] * dx + Bj.T[1] * dy + Bj.T[2] * dz) - ri * sin >= lim) continue;
        let deep = null;
        for (const pt of ptsOf(i)) for (const o of ptsOf(j)) {
          const dist = len(sub(o.q, pt.q));
          if (dist >= cell) continue;
          mark(pt, cell - dist, o.i); mark(o, cell - dist, pt.i);
          if (!deep || dist < deep.dist) deep = { pt, o, dist };
        }
        if (deep) {   // the clip and the room overhead: each station keeps the least room any pair left it
          const v = verdictOf(i, j);
          if (v.clip || v.roomI < Infinity || v.roomJ < Infinity) { mark(deep.pt, cell - deep.dist, deep.o.i, v.clip, v.roomI); mark(deep.o, cell - deep.dist, deep.pt.i, v.clip, v.roomJ); }
        }
      }
    }
  }
}

module.exports = { validate, revalidate, linesBetween, lapOf, speedProfile, SRC, ROLL_RED_DEG_M, ROLL_AMBER_DEG_M, ROLL_CHORD_M, TUBE_MIN_W, STACK_CURL_DEG, STACK_CAR_W_M, _internal: { ranges, rollRates, sustainedLoad, stackCurl } };
