// layout.js: the four-level hub's plan as numbers, in the one world frame (metres, Y up, the origin at the hub's centre at ground level). No mesh here.
//   layout(opts) -> { ...the figures below, slots, columns, spoke }   every other file of blender/hub reads its sizes from this one object
//
// WHERE THE NUMBERS COME FROM.
//   · The room's section, today's (app/home/world/themes/solar_carpark.js:48-51, :63): the soffit 7.4 m over the floor, the beams' underside 6.5 m, the
//     slab 0.45 m, so floor to floor 7.85 m; the parapet 1.1 m; a column 1.05 m square; facade fins 0.6 × 1.6 m at about 5.3 m. These are a starting size.
//   · The ring of bays (app/home/world/ringlayout.js): SPACING 14 m along the circle between slot centres, the turntable's radius 3.6 m and its floor ring
//     1.2 m beyond it; a slot's camera stands OUTSIDE the ring (frameAt turns its camera side outward), so its two light blades stand INSIDE it, 6.2 m in
//     toward the centre and 5.2 m to each side (buildSlot). Copied, not imported (ringlayout.js is an ES module of the hub); the test reads both and
//     compares.
//   · The drive lanes (the parking rule): a 6.9 m lane, an inside radius of at least 5.5 m, at most 12% on the centre line, each change of grade through a
//     stretch at half the grade. Laid 1 mm over the width so a chord's middle still meets it.
//
// THE SHAPE.
//   · A helix in a central well, ONE TURN A FLOOR: every floor's mouth stands at the same bearing, over the one below, and every lane has a full floor's
//     height over it. A turn at 12% is too short to climb a floor in today's well (outer face 13.75 m): 2π × 10.05 m × 12% is 7.58 m, under 7.85 m. So
//     the well grows to fit the turn (centreRadius below), and that is a finding, not a squeeze.
//   · The ring of N bays on L3, with ONE GAP WIDENED for the spoke from the helix's mouth to the ring road. The other gaps keep SPACING; the ring's radius is
//     the least that clears the spoke's corridor of the two neighbouring bays' turntables and blades (spokeRadius).
//   · The ring road on L3: a drivable circle outside the bays. Columns stand on rings clear of every lane, never on a square grid.
//   · The mouth's bearing: the spoke's, between slot 6 and slot 7, so slot 0 stays at +z (the hub's first bay, nearest the camera's side).
'use strict';

const ROOM = Object.freeze({ ftf: 7.85, ceil: 7.4, beamUnder: 6.5, slab: 0.45, parapet: 1.1, colW: 1.05, fin: Object.freeze({ w: 0.6, d: 1.6, pitch: 5.3 }) });
const RING = Object.freeze({ spacing: 14, ttR: 3.6, floorRingR: 3.6 + 1.2 + 0.045, camLocal: Object.freeze([5.6 * 1.05, 1.7, 5.6 * 1.45]), bladeIn: 6.2, bladeSide: 5.2, bladeReach: 0.45 });
const LANE = Object.freeze({ widthM: 6.901, insideMinM: 5.501, grade: 0.12, roundM: 1, transM: 4.0, landingM: 12, shoulderM: 1.0, wallT: 0.3 });
const CURVE_PIECES = 8;
const DEFAULTS = Object.freeze({ N: 14, levels: Object.freeze(['P1', 'P2', 'L3', 'ROOF']), ringRoadGapM: 7.0, edgeOutM: 20, pitM: 40, colClearM: 1.5, headM: 3.0, wellStepDeg: 0.5 });

class LayoutError extends Error {
  constructor(code, message) { super(`${code}: ${message}`); this.name = 'LayoutError'; this.code = code; }
}
const fail = (code, message) => { throw new LayoutError(code, message); };

const ringRadius = (n) => (n <= 1 ? 0 : Math.max((RING.spacing * n) / (2 * Math.PI), RING.spacing / (2 * Math.sin(Math.PI / n))));
const wrap = (a) => { const t = 2 * Math.PI; return ((a % t) + t) % t; };

/** The slots' bearings at ring radius rr with one widened gap: slots 0..h at π/2 + kδ, the rest at π/2 − (N − k)δ; the gap's bisector, and its width in radians. */
function slotsAt(N, rr) {
  const d = RING.spacing / rr, h = Math.ceil(N / 2) - 1, phi = [];
  for (let k = 0; k < N; k++) phi.push(wrap(k <= h ? Math.PI / 2 + k * d : Math.PI / 2 - (N - k) * d));
  const gap = 2 * Math.PI - (N - 1) * d;
  if (!(gap > d)) fail('RING', `at radius ${rr} m the ${N} slots leave no gap wider than the others`);
  return { phi, delta: d, gap, spoke: wrap(Math.PI / 2 + h * d + gap / 2), h };
}

/** A slot's fixtures that could stand in a corridor, in plan: the turntable's floor ring (a disc) and its two blades (discs of bladeReach), world x, z. */
function slotObstacles(phi, rr) {
  const out = Math.atan2(RING.camLocal[2], RING.camLocal[0]), rot = out - phi, c = Math.cos(rot), s = Math.sin(rot);
  const fx = -RING.camLocal[0], fz = -RING.camLocal[2], fl = Math.hypot(fx, fz), F = [fx / fl, fz / fl], Rt = [-F[1], F[0]];   // camFwd; camRight = camFwd × up
  const cx = rr * Math.cos(phi), cz = rr * Math.sin(phi), toW = (p) => [cx + p[0] * c + p[1] * s, cz - p[0] * s + p[1] * c];
  const blades = [-1, 1].map((sd) => ({ at: toW([F[0] * RING.bladeIn + Rt[0] * sd * RING.bladeSide, F[1] * RING.bladeIn + Rt[1] * sd * RING.bladeSide]), r: RING.bladeReach }));
  return [{ at: [cx, cz], r: RING.floorRingR }, ...blades];
}

/** The least clear distance from the spoke's centre line (a ray from the origin at bearing `spoke`) to any fixture of the slots beside the gap. */
function spokeClearM(N, rr) {
  const S = slotsAt(N, rr), u = [Math.cos(S.spoke), Math.sin(S.spoke)];
  let least = Infinity;
  for (const k of [S.h, (S.h + 1) % N]) for (const o of slotObstacles(S.phi[k], rr)) {
    const along = o.at[0] * u[0] + o.at[1] * u[1], perp = Math.abs(-o.at[0] * u[1] + o.at[1] * u[0]);
    if (along > 0) least = Math.min(least, perp - o.r);
  }
  return least;
}

/** The least ring radius, from ringRadius(N) up, at which the spoke's corridor (half the lane and a shoulder each side) clears the gap's two slots; 1 cm steps. */
function spokeRadius(N, halfM) {
  const r0 = ringRadius(N);
  if (spokeClearM(N, r0) >= halfM) return { rr: r0, grewM: 0 };
  let lo = r0, hi = r0 + 1;
  while (spokeClearM(N, hi) < halfM) { hi += 1; if (hi > r0 + 60) fail('RING', `no ring radius within 60 m of ${r0} clears a ${2 * halfM} m spoke`); }
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (spokeClearM(N, m) >= halfM) hi = m; else lo = m; }
  const rr = Math.ceil(hi * 100) / 100;
  return { rr, grewM: rr - r0 };
}

/** One floor of the helix as path segments, from the start of its landing to the start of the next floor's: the landing, the way up to the full grade (a curve,
 * the half grade held, a curve), the full grade held for H, and the way down. Index FULL_AT is the full-grade stretch. */
function floorSegments(rc, H, profile) {
  const pH = Math.atan(LANE.grade / 2), pG = Math.atan(LANE.grade), R = LANE.roundM;
  const planOf = (a, b) => R * (Math.sin(b) - Math.sin(a)) / (b - a), x1 = planOf(0, pH), halfM = (LANE.transM - x1) / Math.cos(pH);
  const k = (p) => Math.cos(p) / rc;
  // a curve of grade on the turn: its yaw curvature must follow cos(pitch) / rc to stay on the circle, and a segment can only ramp it straight, so each
  // curve is CURVE_PIECES segments, exact at their ends (one straight ramp over a whole 1 m curve moved the turn's centre 0.3 mm a curve, 2.4 mm by the roof)
  const curve = (a, b) => Array.from({ length: CURVE_PIECES }, (_, i) => { const pa = a + (b - a) * i / CURVE_PIECES, pb = a + (b - a) * (i + 1) / CURVE_PIECES;
    return { id: 'helix', kind: 'road', length: R / CURVE_PIECES, kp0: (b - a) / R, kp1: (b - a) / R, k0: k(pa), k1: k(pb), profile }; });
  const held = (p, length) => ({ id: 'helix', kind: 'road', length, k0: k(p), k1: k(p), profile });
  return [held(0, LANE.landingM), ...curve(0, pH), held(pH, halfM), ...curve(pH, pG), held(pG, H), ...curve(pG, pH), held(pH, halfM), ...curve(pH, 0)];
}

/** The helix's size for one turn a floor: the full-grade stretch H that climbs exactly ftf, and the centre radius whose turn is exactly 2π. */
function helixSize(ftf) {
  const pH = Math.atan(LANE.grade / 2), pG = Math.atan(LANE.grade), R = LANE.roundM;
  const rise = (a, b, l) => (Math.abs(b - a) < 1e-15 ? l * Math.sin(a) : l * (Math.cos(a) - Math.cos(b)) / (b - a));
  const halfM = (LANE.transM - R * (Math.sin(pH) / pH)) / Math.cos(pH);
  const trans = 2 * (rise(0, pH, R) + halfM * Math.sin(pH) + rise(pH, pG, R));
  const H = (ftf - trans) / Math.sin(pG);
  if (!(H > 0)) fail('HELIX', `the transitions alone climb ${trans} m, more than a floor`);
  // the turn: each segment turns Σ length · (k0 + k1) / 2 with k = cos(p) / rc, so rc = Σ length · (cos p0 + cos p1) / 2 / 2π
  const segs = floorSegments(1, H, null);
  const sum = segs.reduce((t, g) => t + g.length * (g.k0 + g.k1) / 2, 0);
  return { H, centreRadiusM: sum / (2 * Math.PI), floorLengthM: segs.reduce((t, g) => t + g.length, 0), halfM };
}

function layout(opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  if (!(Number.isInteger(o.N) && o.N >= 3)) fail('N', `the ring needs at least 3 slots, got ${o.N}`);
  const hz = helixSize(ROOM.ftf), rc = hz.centreRadiusM, rIn = rc - LANE.widthM / 2, rOut = rc + LANE.widthM / 2, rWell = rOut + LANE.wallT;
  if (!(rIn >= LANE.insideMinM)) fail('HELIX', `the inside edge ${rIn} m is under ${LANE.insideMinM} m`);
  const corridorHalfM = LANE.widthM / 2 + LANE.shoulderM, ring = spokeRadius(o.N, corridorHalfM), rr = ring.rr, S = slotsAt(o.N, rr);
  const ringIn = rr + o.ringRoadGapM, ringC = ringIn + LANE.widthM / 2, ringOut = ringIn + LANE.widthM, half = rr + o.edgeOutM;
  if (!(ringOut + 2 < half)) fail('EDGE', `the ring road's outer edge ${ringOut} m leaves under 2 m to the slab's edge at ${half} m`);
  // the bays must stand clear of the well's columns and of the ring road
  const bayIn = rr - RING.bladeIn - RING.bladeReach, bayOut = rr + RING.floorRingR;
  const colA = rWell + o.colClearM + ROOM.colW / 2;
  if (!(colA + ROOM.colW / 2 + 1 < bayIn)) fail('RING', `the well's columns at ${colA} m crowd the bays' inner reach at ${bayIn} m`);
  if (!(bayOut < ringIn)) fail('RING', `the bays reach ${bayOut} m, past the ring road's inside edge ${ringIn} m`);
  // the pit road: straight out of P1's south edge, on the spoke's line
  const u = [Math.cos(S.spoke), Math.sin(S.spoke)];
  if (!(u[1] < -0.5)) fail('PIT', `the spoke's bearing ${S.spoke} rad does not meet the south edge`);
  const pitX = -half * u[0] / u[1];
  // columns: rings, never in a lane, a corridor, the well or a bay
  const inCorridor = (x, z, pad) => { const along = x * u[0] + z * u[1], perp = Math.abs(-x * u[1] + z * u[0]); return along > 0 && perp < corridorHalfM + ROOM.colW / 2 + pad; };
  const inPit = (x, z, pad) => z < -half + 1 && Math.abs(x - pitX) < corridorHalfM + ROOM.colW / 2 + pad;
  const columns = [];
  const normalGaps = [];
  for (let k = 0; k < o.N; k++) { const a = S.phi[k], b = S.phi[(k + 1) % o.N]; let m = wrap(a + wrap(b - a) / 2); if (Math.abs(wrap(m - S.spoke + Math.PI) - Math.PI) < 1e-9) continue; normalGaps.push(m); }
  for (const m of normalGaps) { columns.push({ ring: 'well', x: colA * Math.cos(m), z: colA * Math.sin(m), rot: m }); columns.push({ ring: 'bays', x: rr * Math.cos(m), z: rr * Math.sin(m), rot: m }); }
  const rB = ringOut + (half - ringOut) / 2, nB = 2 * o.N;
  for (let k = 0; k < nB; k++) { const m = wrap(S.spoke + (k + 0.5) * 2 * Math.PI / nB), x = rB * Math.cos(m), z = rB * Math.sin(m); if (!inCorridor(x, z, 0.5)) columns.push({ ring: 'outer', x, z, rot: m }); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) columns.push({ ring: 'corner', x: sx * (half - 4), z: sz * (half - 4), rot: Math.PI / 4 });
  for (const c of columns) if (inCorridor(c.x, c.z, 0.5) || inPit(c.x, c.z, 0.5)) fail('COLUMN', `a ${c.ring} column at (${c.x.toFixed(2)}, ${c.z.toFixed(2)}) stands in the spoke's corridor`);
  const slots = S.phi.map((phi, i) => ({ i, phi, x: rr * Math.cos(phi), z: rr * Math.sin(phi), blades: slotObstacles(phi, rr).slice(1).map((b) => b.at) }));
  // Must 12's lopsided marker: on the ground south-east of the slab, clear of the pit road; its long arm along +x
  const marker = { x: 20, y: 0, z: -half - 18 };
  return {
    frame: 'metres, Y up, origin at the hub centre at ground level (Must 12)', room: ROOM, lane: LANE, ringRules: RING, opts: o,
    levels: o.levels.map((name, i) => ({ name, y: i * ROOM.ftf })),
    helix: { centreRadiusM: rc, insideM: rIn, outsideM: rOut, wellFaceM: rWell, fullGradeM: hz.H, floorLengthM: hz.floorLengthM, halfStretchM: hz.halfM, startTheta: Math.PI - S.spoke - LANE.landingM / 2 / rc },
    ring: { N: o.N, rr, ringRadiusN: ringRadius(o.N), grewM: ring.grewM, spoke: S.spoke, gapRad: S.gap, deltaRad: S.delta, corridorHalfM, spokeClearM: spokeClearM(o.N, rr), bayInM: bayIn, bayOutM: bayOut },
    ringRoad: { insideM: ringIn, centreM: ringC, outsideM: ringOut },
    slab: { half, edgeOutM: o.edgeOutM }, pit: { x: pitX, z0: -half, lengthM: o.pitM },
    columns, slots, marker, colRings: { well: colA, bays: rr, outer: rB },
  };
}

const FULL_AT = 1 + CURVE_PIECES + 1 + CURVE_PIECES;
module.exports = { FULL_AT, CURVE_PIECES, layout, slotsAt, slotObstacles, spokeClearM, spokeRadius, helixSize, floorSegments, ringRadius, ROOM, RING, LANE, DEFAULTS, LayoutError };
