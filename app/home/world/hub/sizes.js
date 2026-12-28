// app/home/world/hub/sizes.js: THE HUB'S SIZES, every number two of its parts share, for a ring of any number of cars. No three.js and no DOM, so node can
// check it: node --test app/test/hub-sizes.test.js holds it to its rules (nothing stands in a lane, a bay or a blade).
//
//   const S = hubSizes(N)      N the number of cars, a whole number from 1 up
//
// Metres; y up; angles in radians from +x toward +z (atan2(z, x)). "Along" the ring means the way the angle grows: the loop and the spiral both run that way.
//
// THE DRIVE: straight in from the desert through the gate (GATE_A), left on to the loop outside the cars, round to the way in (the widest gap between two
// bays, across the ring from the gate), an S-bend between those bays to the spiral's foot, one turn up it, and off it on one wider circle into the lane round the open roof.
//
// THE PARTS. shell.js, roof.js and roads.js each export
//     build(ctx, S, mats) -> { group, footprints, dispose }
//   ctx          what the world gives its theme (scene, camera, N, W, ...). A part adds nothing to the scene: it returns its group, and the caller adds it
//   S            hubSizes(N), shared: read it, never write to it
//   mats         { mat(alb, withAir), concreteMat(uvOf, k, withAir), basic(), concrete(u, v), steel, haze(col, P), toSun, sunCol, uAmb, uDay, uSunUp }: the
//                room's materials and sun, under the names materials.js and sun.js give them
//   footprints   the solid things seen from above, for the sun's maps. Each has y0 and y1 (its bottom and top) and is one of
//                  { kind: 'disc', x, z, r }          { kind: 'ring', r0, r1 [, a0, a1] }          (no a0, a1: the whole circle)
//                  { kind: 'box', x, z, hr, ht, a }   hr half its size along the radius at angle a, ht half its size across it
//                  { kind: 'panel', a, r0, r1, half } half the angle it covers
//   dispose()    frees the part's geometry, and any material or texture it made itself (never one from mats)
//   A part may return more, listed in its own header.
//
// WHO DRAWS WHAT AT THE ROOF
//   roof.js      the roof's whole top surface at deckY, from the opening (openR) to the rim's wall (edgeR), and the lane painted on it
//   roads.js     the spiral to its end, and the landing: the piece inside the opening, spiral.landing.outline. From the opening's edge the lane lies ON the
//                roof's surface, as the loop lies on the floor, to where it joins the lane round the roof
//   shell.js     the slab's underside and the opening's lip, the lower ring with its wall, the rim. No top face between openR and edgeR
//   The opening's own wall and rail (roof.js) leave landingArc(r0, r1) clear: the angles in which the lane off the spiral crosses the band r0..r1.
//
// WHERE THE FIRST FIGURES DID NOT CLOSE
//   The bays: evenly spaced up to 8 cars. From 9 the way in needs more than an even share, so its two bays stand further apart and the rest share what is left
//   evenly. From 13 the circle grows until the rest keep PITCH. So a bay's angle is bays[i]; it is no longer 2 pi i / N.
//   The way in: no column fits between the blades there. A pair stands just inside them (`mouth`), one each side of the lane.
//   Columns: with few cars there are more columns than gaps, so the ceiling is carried all round. With many, the ring stands far from the spiral, and a third
//   ring of columns (`well`) carries the opening's edge.
import { WALL, ROW_IN, ROW_OUT, STALL_L } from './roof_plan.js';
export const TAU = 2 * Math.PI;
export const wrap = (a) => ((a % TAU) + TAU) % TAU;

export const GATE_A = 105 * Math.PI / 180;       // the gate's angle: the path in the land is built to it
export const RR_MIN = 30, PITCH = 14;            // the ring of cars is never smaller; m along it from bay to bay where the way in is not between them
// a bay, from its car's place: how far in and to each side its two blades stand, the circle a blade's foot fits in, and the bay's own floor (its ring of light)
export const BAY = { bladeIn: 6.2, bladeSide: 5.2, foot: 0.43, floorR: 4.85 };
export const COL_R = 0.525;                      // a column's plan stays inside this circle, up to HEAD
export const KERB = 0.25, HEAD = 4.5;            // a kerb or wall beside a lane; the clear height over a lane
const EDGE_OUT = 18, IN_R = 6.8, OUT_R = 14.9;   // from the ring of cars: the slab's edge out; the inner columns in; the outer columns out
const TURN_R = 8;                                // the centre line's radius in every turn off or on to the loop
const GAP = 0.05;                                // the least air between a kerb and a blade's foot

export function hubSizes(N) {
  if (!Number.isInteger(N) || N < 1) throw new Error(`hubSizes: the number of cars must be a whole number from 1 up (${N})`);
  const ceil = 7.4, slabT = 0.45, deckY = ceil + slabT, sand = -0.05, flatR = 130;

  // ---- the spiral: one turn, each end one smooth curve from `before` outside the turn to `after` inside it; the grade between is `grade` ----
  const rc = 16.2, width = 6.9, turn = TAU * rc, before = 1.8, after = 5.4, grade = deckY / (turn - (after - before));
  const half = width / 2, wallR = rc + half + KERB, openR = 20;
  // the lane's height s m along the centre line from the turn's start (below 0 it is the floor, past the turn the roof)
  const spiralY = (s) => { const up = (u) => (u <= -before ? 0 : u >= after ? grade * (u - (after - before) / 2) : grade * (u + before) ** 2 / (2 * (after + before)));
    return s < turn / 2 ? up(s) : deckY - up(turn - s); };

  // ---- the ring: the way in's two bays far enough apart for the lane between their blades, the others at least PITCH apart ----
  const wayHalf = half + KERB, wayW = 2 * wayHalf;
  const gapAt = (r) => { const need = wayHalf + BAY.foot + GAP, q = Math.hypot(r - BAY.bladeIn, BAY.bladeSide);   // a foot at angle d from the lane's line stands q sin(d - its own angle) off it
    return 2 * (Math.asin(need / q) + Math.atan2(BAY.bladeSide, r - BAY.bladeIn)); };
  let rr = RR_MIN;
  if (gapAt(rr) + (N - 1) * PITCH / rr > TAU) { let lo = rr, hi = rr + N * PITCH;
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (gapAt(m) + (N - 1) * PITCH / m > TAU) lo = m; else hi = m; } rr = hi; }
  const gap = Math.max(gapAt(rr), TAU / N), step = N > 1 ? (TAU - gap) / (N - 1) : TAU;
  const first = Math.floor((N - 1) / 2);         // the bays before the way in, after bay 0, which stands on the gate's line
  const bays = Array.from({ length: N }, (_, i) => GATE_A + (i <= first ? i * step : gap + (i - 1) * step));
  const wayA = GATE_A + first * step + gap / 2;  // the way in's own line, through the centre

  // ---- the lanes: each { half, path }, half its width without kerbs, path the centre line in pieces (laneAt walks it) ----
  const loop = { r0: rr + 5.4, r1: rr + 13.2 }; loop.rc = (loop.r0 + loop.r1) / 2; loop.width = loop.r1 - loop.r0;
  const at = (a, along, across) => [along * Math.cos(a) - across * Math.sin(a), along * Math.sin(a) + across * Math.cos(a)];   // along the line at angle a, and across it (+ the way the angle grows)
  const arc = (c, r, a0, a1) => ({ kind: 'arc', x: c[0], z: c[1], r, a0, a1 }), line = (p, q) => ({ kind: 'line', x0: p[0], z0: p[1], x1: q[0], z1: q[1] });
  // the S-bend: off the loop, straight between the bays on the line wayA, on to the spiral's circle
  const inTo = Math.sqrt((rc + TURN_R) ** 2 - TURN_R ** 2), inFrom = Math.sqrt((loop.rc - TURN_R) ** 2 - TURN_R ** 2);
  const offLoop = wayA - Math.asin(TURN_R / (loop.rc - TURN_R)), footA = wayA + Math.asin(TURN_R / (rc + TURN_R));
  const wayIn = { a: wayA, half, loopA: offLoop, footA, straight: [inFrom, inTo], path: [
    arc(at(wayA, inFrom, -TURN_R), TURN_R, offLoop, wayA + Math.PI / 2),
    line(at(wayA, inFrom, 0), at(wayA, inTo, 0)),
    arc(at(wayA, inTo, TURN_R), TURN_R, wayA - Math.PI / 2, footA - Math.PI)] };
  // the spiral starts a little past the S-bend, so its smooth end lies on the circle; it ends one turn on, straight above
  const flat = before + 0.2, a0 = footA + flat / rc, a1 = a0 + TAU, aL = a1 + flat / rc;
  // the way off it goes on turning the same way, on one wider circle: it touches the spiral's at aL and, half a turn on, the roof's lane beside the inner
  // bays, or, in a ring too small for those, just inside the outer ones. So it unwinds with no corner and no straight. lane0: the lane's inner edge there;
  // d below: metres outside the way's middle, less than 0 inside it
  const pillarR = rr + EDGE_OUT - 6.5, lane0 = Math.min(openR + WALL + ROW_IN + STALL_L, pillarR - ROW_OUT - STALL_L - 0.05 - width - 0.1), offR = (rc + lane0 + 0.1 + half) / 2, apart = offR - rc, offC = at(aL, -apart, 0);
  const offP = (w, d) => [offC[0] + (offR + d) * Math.cos(aL + w), offC[1] + (offR + d) * Math.sin(aL + w)];              // the point at the turn w round its own centre
  const turnAt = (d, r) => { const q = offR + d; return Math.acos(Math.max(-1, Math.min(1, (q * q + apart * apart - r * r) / (2 * q * apart)))); };   // the turn at which it is r from the hub's centre
  const angleAt = (d, r) => { const w = turnAt(d, r), q = offR + d; return aL + Math.atan2(q * Math.sin(w), q * Math.cos(w) - apart); };                // the angle, seen from there
  const landingArc = (r0, r1, pad = 0) => [angleAt(wayHalf, r0) - pad, angleAt(-wayHalf, r1) + pad];
  const cross = landingArc(openR, openR), nA = 16, side = (d) => Array.from({ length: nA + 1 }, (_, i) => offP(turnAt(d, openR) * i / nA, d));
  const outline = [...side(-wayHalf), ...Array.from({ length: nA - 1 }, (_, i) => { const a = cross[1] + (cross[0] - cross[1]) * (i + 1) / nA; return [openR * Math.cos(a), openR * Math.sin(a)]; }), ...side(wayHalf).reverse()];
  const spiral = { rc, width, r0: rc - half, r1: rc + half, wallR, wallT: KERB, a0, a1, turn, before, after, grade, y: spiralY,
    landing: { a: aL, y: deckY, outline, path: [arc(offC, offR, aL, aL + Math.PI)], r: offR, length: Math.PI * offR, lane0, point: offP, turnAt, angleAt,
      from: (x, z) => [Math.hypot(x - offC[0], z - offC[1]) - offR, wrap(Math.atan2(z - offC[1], x - offC[0]) - aL) * offR] } };   // a point's metres outside the way's middle, and along it

  // ---- the lower ring, its pillars and the gate, which takes the place of a whole number of them: the piers stand where two pillars would ----
  const edge = rr + EDGE_OUT;
  const lower = { r0: edge - 2, r1: edge + 7, y0: deckY - 1.1, h: 2.4, pillarR: edge + 3.55, foot: [edge + 2.6, edge + 4.5] };
  const gate = { a: GATE_A, clear: 14, pierW: 1.5, r0: edge - 1.5, r1: lower.r1 + 1.2, lintelY0: deckY - 1.7, y1: deckY + 2, path: null, pathHalf: 3.6 };
  gate.mouthHalf = gate.clear / 2 - 0.12;                                    // half of what is paved between the piers: as wide as the drive outside, with room for a kerb that stands out from their feet. pathHalf: the lane one drives along the middle of it
  gate.pierAt = gate.clear / 2 + gate.pierW / 2;                             // a pier's middle, across from the gate's line; its sides run along that line
  lower.n = 2 * Math.round(TAU * lower.pillarR / (gate.pierAt / 1.5) / 2);  // even, so the ring is the same on both sides of the gate
  lower.step = TAU / lower.n;
  // THE WAY OUT AT THE BACK, on the way in's own line, so that one drives straight from the bays over the bridge (areas/protos): the pillars that would stand near it give way to one on
  // each side, and the low wall with the planting is open there. half: the bridge's lane; pillarAt, wallAt: from its line to the pillars' middle and to the wall's end
  const back = { a: wayA, half: 3.6, pillarAt: 5.7, wallAt: 4.35 };
  lower.pillars = Array.from({ length: lower.n - 4 }, (_, i) => GATE_A + (i + 2.5) * lower.step).filter((a) => Math.abs(a - wayA) * lower.pillarR > back.pillarAt + 1.6);
  lower.pillars.push(...[-1, 1].map((s) => wayA + s * back.pillarAt / lower.pillarR)); lower.pillars.sort((p, q) => p - q);
  const gateTo = Math.sqrt((loop.rc + TURN_R) ** 2 - TURN_R ** 2), onLoop = Math.asin(TURN_R / (loop.rc + TURN_R));
  gate.path = [line(at(GATE_A, flatR, 0), at(GATE_A, gateTo, 0)), arc(at(GATE_A, gateTo, TURN_R), TURN_R, GATE_A - Math.PI / 2, GATE_A + onLoop - Math.PI)];
  gate.wayOut = [arc(at(GATE_A, gateTo, -TURN_R), TURN_R, GATE_A - onLoop + Math.PI, GATE_A + Math.PI / 2), line(at(GATE_A, gateTo, 0), at(GATE_A, flatR, 0))];
  gate.loopA = GATE_A + onLoop;

  // ---- the columns: midway between bays, more of them where the bays stand far apart, and the pair at the way in ----
  const mouthAlong = rr - 8.7, mouthAcross = wayHalf + COL_R + 0.475, mouthD = Math.atan2(mouthAcross, mouthAlong), mouthR = Math.hypot(mouthAlong, mouthAcross);
  const pitchA = PITCH / rr, ribsA = [];
  for (let i = 0; i < N; i++) { const wide = i === first; if (wide) continue;
    const k = Math.max(1, Math.floor(step / (0.95 * pitchA))); for (let j = 0; j < k; j++) ribsA.push({ a: bays[i] + (j + 0.5) * step / k, mouth: false }); }
  { const room = gap / 2 - mouthD, k = Math.max(0, Math.round(room / pitchA - 0.5)), s = room / (k + 0.5);   // each side of the way in, from the bay to the pair
    for (const side of [-1, 1]) { for (let j = 0; j < k; j++) ribsA.push({ a: wayA + side * (gap / 2 - (j + 0.5) * s), mouth: false }); ribsA.push({ a: wayA + side * mouthD, mouth: true }); } }
  for (const q of ribsA) q.a = GATE_A + wrap(q.a - GATE_A);
  ribsA.sort((p, q) => p.a - q.a);
  const innerR = rr - IN_R, outerR = rr + OUT_R, columns = [], put = (ring, r, a) => columns.push({ ring, r, a, x: r * Math.cos(a), z: r * Math.sin(a) });
  // a rib runs from the opening's edge to the lower ring; `on` lists the radii of its columns. The lesser ribs (no column) lie midway between two that have them
  const ribs = [];
  ribsA.forEach(({ a, mouth }, i) => { const on = [mouth ? mouthR : innerR, outerR]; put(mouth ? 'mouth' : 'inner', on[0], a); put('outer', outerR, a);
    const next = i + 1 < ribsA.length ? ribsA[i + 1].a : ribsA[0].a + TAU;
    ribs.push({ a, on }, { a: (a + next) / 2, on: [] }); });
  if (innerR - openR > 9) { const r = openR + 2.2, d = Math.asin(mouthAcross / r), n = Math.round((TAU - 2 * d) * r / 11);
    for (let i = 0; i <= n; i++) put('well', r, wayA + d + (TAU - 2 * d) * i / n); }

  // ---- the upper ring: set back from the lower one, a storey over the roof, a pillar to every second one below. roof.js reads it under `ring` ----
  const ring = { r0: edge - 12, r1: edge - 3, y0: 2 * deckY - 2.4, h: 2, pillarR, n: lower.n / 2, a0: GATE_A + lower.step };

  return { N, floor: 0, ceil, slabT, deckY, sand, flatR,
    rr, bays, bayStep: step, gap,                                            // bay i stands at angle bays[i] on the circle rr
    loop, wayIn, spiral, gate, back,
    openR, edge, edgeR: lower.r1 - 2.2,                                      // the opening; the room's edge (idle cameras, the floor); where the roof's top meets the rim's wall
    landing: landingArc(openR, openR + 1.6, 0.01), landingArc,               // [from, to]: the part of the opening's edge, and of a wall 1.6 m wide round it, left clear
    colR: COL_R, columns, ribs, lower, ring };
}

// points along a lane's centre line, no more than ds apart: [x, z, the heading's angle]
export function laneAt(path, ds = 0.25) {
  const out = [];
  for (const p of path) {
    const L = p.kind === 'arc' ? p.r * Math.abs(p.a1 - p.a0) : Math.hypot(p.x1 - p.x0, p.z1 - p.z0), n = Math.max(1, Math.ceil(L / ds));
    for (let i = 0; i <= n; i++) { const t = i / n;
      if (p.kind === 'arc') { const a = p.a0 + (p.a1 - p.a0) * t; out.push([p.x + p.r * Math.cos(a), p.z + p.r * Math.sin(a), a + Math.sign(p.a1 - p.a0) * Math.PI / 2]); }
      else out.push([p.x0 + (p.x1 - p.x0) * t, p.z0 + (p.z1 - p.z0) * t, Math.atan2(p.z1 - p.z0, p.x1 - p.x0)]); }
  }
  return out;
}
