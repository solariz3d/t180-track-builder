// app/home/world/walk/feet.js: WHAT A BODY STANDS ON AND BUMPS INTO IN THE HUB, as plain shapes made from the hub's own sizes (hub/sizes.js), for a ring of any
// number of cars. No three.js and no DOM, and never read from the drawn triangles: app/test/hub-walk-feet.test.js holds the shapes to the drawn hub.
//
//   hubSolids(S, opts) -> [solid]     everything but the cars. S: hubSizes(N). opts.road: roadShape(S), if the caller has it already
//   carSolid(x, z, rotY, len, wid)    a car, as a box nobody stands on. rotY as three.js turns about y, the length along the car's own z
//   standAt(S, i) -> { x, y, z, face }   beside car i, on its camera's side, just off the plinth. face: the angle (atan2(z, x)) that looks at the car
//   BOUND                             m from the middle: past it a body is put back beside its car
//   planterRows(S)                    the floor's planters, [{ a, R, hl }], as garden.js lays them
//
// A SOLID. Metres, y up, the hub's middle at 0, 0; angles atan2(z, x). Its top is a floor, its underside a ceiling, its sides a wall:
//   { kind: 'disc', name, x, z, r, y0, y1 }
//   { kind: 'ring', name, r0, r1, y0, y1 [, a0, sweep] }     about the middle; y0 and y1 may be functions of t, the radians from a0 (0..sweep)
//   { kind: 'box', name, x, z, hx, hz, a, y0, y1 }           hx its half size along the angle a, hz across it
//   stand: false                                              its top is no floor: a body coming down on it is pushed out at its side
//
// LEFT OUT: the upper ring and the panels (out of reach from the deck), the light bars and the ring of light hung over the cars, the blades' foot plates (4 cm), the sand drifted
// against the walls, a pillar's opening head, bushes and vines, and every tree whose place is drawn by lot (garden.js).
import { TAU, wrap, BAY } from '../hub/sizes.js';
import { roofPlan, WALL_H as BED_H, inArc } from '../hub/roof_plan.js';
import { speakerSpots, CAB } from '../hub/speakers_plan.js';
import { roadShape, FALL, LIE, SLAB, KERB_H, FLUSH, WALL_H, RAIL_UP } from '../hub/roads_shape.js';
import { R as DECK_R, H as DECK_H, frameAt, toWorld, CAM_LOCAL } from '../ringlayout.js';

export const BOUND = 126;
const DOWN = -5;                                 // m: how far down the ground reaches
const POOL_DEEP = 0.12;                          // m: the pool's floor under its water: nothing is drawn there. The way out is under a step

// NUMBERS THE HUB'S FILES KEEP TO THEMSELVES, repeated here and nowhere else. Each follows the file named; the test holds most of them to it
export const SAME = {
  floorOut: 0.35,                                                                    // floor.js: the floor's disc past S.edge
  plinth: 1.05, mast: { back: 0.13, half: 0.1, wide: 0.22 },                         // bays.js: pOut past the turntable; a mast behind its blade, half its depth and width
  well: { out: 11.5, wall: 0.24, h: 0.6, pool: [3.3, 6.1], water: 0.42 },            // garden.js WELL
  wellLip: [0.18, 0.22], soilDown: 0.05, lipDown: 0.02,                              // garden.js wood(): the pool's two lips; soil and lips under WELL.h
  tree: { x: 0.4, z: -0.3, r: 0.34, up: 3 },                                         // garden.js: the island's tall tree at its foot (it leans, by lot, above that)
  planter: { half: 0.55, h: 0.8 },                                                   // garden.js PLANTER
  column: 0.4, rib: { y: 6.5, lessY: 6.88, half: 0.24, lessHalf: 0.16 },             // shell_geo.js RIB
  frame: { from: 0.3, to: 0.4, lip: 0.5, lipY: 6.5, beam: [0.7, 0.2], beamY: 6.42, wellHalf: 0.3 },   // shell_geo.js frameGeo: the ribs' ends, the opening's lip, the edge beam
  hoops: [6.95, 0.17, 6.62, 0.24], hoopAt: [-0.6, -6.8, 14.9],                       // shell_geo.js frameGeo: their undersides and half widths; where they run, from S.rr
  bed: { in: 1.2, out: 0.4, lip: 0.22, top: 0.76, soil: 0.63 },                      // shell_geo.js ringGeo and troughs: the wall round the ground's planting
  paving: [0.3, 0.8],                                                                // shell_geo.js ringGeo: from S.edge; past lower.foot[1]
  rim: { from: 0.15, wall: 0.24, wallDown: 0.31, soilDown: 0.42, lip: 0.38 },        // shell_geo.js ringGeo and troughs
  lintel: { half: 0.15, back: 1, in: 0.2, out: 0.72, down: 0.32 },                            // shell_geo.js ringGeo
  pier: { foot: 1.28, under: 6.9 },                                                  // shell_geo.js gateGeo: how far short of its head a pier's foot ends (2.2 m up); its inner part's top
  pillar: { in: 0.92, out: 0.4, lean: 0.5, half: 0.2, swell: 0.05, body: 1.8 },      // shell_geo.js pillarOutline, up to a body's height
  fin: { from: 1.2, splay: 1.7, neck: 0.9, to: 15.6 },                               // roads_shape.js FIN and the fins' loop: the first stands `from` past the solid foot's end
  rise: { in: 0.6, over: 1.5 }, wallRise: { from: 1, over: 7 },                      // roads_shape.js nearIn, wall() and wallH: a kerb's rise on the way in; a wall's on the spiral
  pathKerb: { end: 4, sunk: 0.02, stop: 2, over: 8 }, tube: 0.028,                   // roads_shape.js: the outer edge's kerb running out in the sand; the rail
  stop: { half: 0.055, wide: 0.85, h: 0.11, in: 0.75 }, post: { half: 0.12, wide: 0.2, h: 1.48, out: 0.28 },   // roof.js: a wheel stop's flat top, a charging post
  opening: { lip: 0.2, soilDown: 0.16, rail: [0.08, 0.42] },                         // roof.js: the wall round the opening; its rail, in from its face and over its top
  rake: { r: 0.085, foot: 0.2, in: 1.3, drop: 0.3 },                                 // roof.js: the posts that carry the panels
  terrace: { lip: 0.16, soilDown: 0.12, seat: [0.56, 0.03], seatH: 0.45, seatHalf: 0.82 },   // roof.js: the beds and their benches
};

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const at = (a, along, across) => [along * Math.cos(a) - across * Math.sin(a), along * Math.sin(a) + across * Math.cos(a)];   // along the line at angle a, and across it
const turnTo = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));                                                      // from b to a, -pi..pi

export function planterRows(S) {                 // garden.js greenRound, "the floor: planters": the same sums in the same order
  const { N, rr } = S, R = rr + 14.9, out = [], cams = S.bays.map((phi) => toWorld(frameAt(phi, N, rr), CAM_LOCAL));
  const outer = S.columns.filter((c) => c.ring === 'outer').map((c) => wrap(c.a)).sort((p, q) => p - q), keep = [...S.bays.map((a) => [a, 2.2 / R]), [S.gate.a, 9.5 / R], [S.back.a, (S.back.pillarAt + 0.6) / R]];
  outer.forEach((a, i) => { const b = i + 1 < outer.length ? outer[i + 1] : outer[0] + TAU; let runs = [[a + 0.9 / R, b - 0.9 / R]];
    for (const [k, h] of keep) runs = runs.flatMap(([u, v]) => { const c = k + TAU * Math.round(((u + v) / 2 - k) / TAU); return c + h <= u || c - h >= v ? [[u, v]] : [[u, c - h], [c + h, v]].filter(([p, q]) => q > p); });
    for (const [u, v] of runs) if ((v - u) * R >= 2.2) out.push({ a: (u + v) / 2, R, hl: (v - u) * R / 2 }); });
  if (N > 1) S.bays.forEach((a, i) => { const b = i + 1 < N ? S.bays[i + 1] : S.bays[0] + TAU, m = (a + b) / 2, hl = Math.min(3.2, (b - a) * rr / 2 - 6.6);
    if (hl < 1.2 || Math.abs(turnTo(m, S.wayIn.a)) * rr < hl + 5) return;
    if (cams.every(([x, , z]) => Math.hypot(x - rr * Math.cos(m), z - rr * Math.sin(m)) > hl + 2)) out.push({ a: m, R: rr, hl }); });
  return out;
}

export function hubSolids(S, { road = roadShape(S) } = {}) {
  const { rr, edge, edgeR, openR, deckY, ceil, sand, flatR, loop, wayIn, gate: G, lower: B, spiral: P } = S, plan = roofPlan(S), K = SAME, out = [];
  const add = (q) => { out.push(q); return q; };
  const disc = (name, x, z, r, y0, y1, more) => add({ kind: 'disc', name, x, z, r, y0, y1, ...more });
  const ring = (name, r0, r1, y0, y1, a0, sweep) => add(a0 === undefined ? { kind: 'ring', name, r0, r1, y0, y1 } : { kind: 'ring', name, r0, r1, y0, y1, a0, sweep });
  const box = (name, x, z, hx, hz, a, y0, y1, more) => add({ kind: 'box', name, x, z, hx, hz, a, y0, y1, ...more });
  const out1 = (name, r, a, hx, hz, y0, y1, more) => box(name, r * Math.cos(a), r * Math.sin(a), hx, hz, a, y0, y1, more);                            // a box on the circle r, turned to the radius
  const slab = (name, a, u0, u1, v0, v1, y0, y1) => { const [x, z] = at(a, (u0 + u1) / 2, (v0 + v1) / 2); return box(name, x, z, (u1 - u0) / 2, (v1 - v0) / 2, a, y0, y1); };   // u0..u1 along the line at angle a, v0..v1 across it
  // a kerb on a circle that is not about the middle, as short boxes; top(r): its height r m from the middle
  const bend = (name, cx, cz, r0, r1, a0, a1, top, step) => { const n = Math.ceil(Math.abs(a1 - a0) * r1 / step), d = (a1 - a0) / n;
    for (let i = 0; i < n; i++) { const a = a0 + (i + 0.5) * d, r = (r0 + r1) / 2, x = cx + r * Math.cos(a), z = cz + r * Math.sin(a); box(name, x, z, (r1 - r0) / 2, r * Math.abs(Math.sin(d / 2)), a, DOWN, top(Math.hypot(x, z))); } };

  // ---- the ground, the floor, the way out ----
  disc('sand', 0, 0, flatR, DOWN, sand); disc('floor', 0, 0, edge + K.floorOut, DOWN, 0); ring('paving', edge + K.paving[0], B.foot[1] + K.paving[1], DOWN, 0);
  const pathY = (d) => (sand + LIE) * smooth((d - G.r1 - FALL.from) / FALL.over), falls = G.r1 + FALL.from, lies = Math.min(flatR, falls + FALL.over), h = G.pathHalf;
  slab('path', G.a, loop.r1 - 1, falls, -h, h, DOWN, 0); if (lies < flatR) slab('path', G.a, lies, flatR, -h, h, DOWN, sand + LIE);   // a very big ring's path ends before it is all the way down
  for (let i = 0, d = (lies - falls) / 5; i < 5; i++) slab('path', G.a, falls + i * d, falls + (i + 1) * d, -h, h, DOWN, pathY(falls + (i + 0.5) * d));

  // ---- the kerbs ----
  const kerb = P.wallT, c = road.corners, angleOf = (q) => Math.atan2(q.z, q.x), arcOf = (q) => { const m = Math.atan2(q.rim[1], q.rim[0]); return [m, m + turnTo(Math.atan2(q.lane[1], q.lane[0]), m)]; };
  const gap = (name, r0, r1, y1, [p, q]) => { const a0 = angleOf(q); ring(name, r0, r1, DOWN, y1, a0, wrap(angleOf(p) - a0)); };   // a kerb on the loop, open between the two corners of a mouth
  gap('kerb', loop.r1, loop.r1 + kerb, KERB_H, [c[0], c[1]]); gap('band', loop.r0 - kerb, loop.r0, FLUSH, [c[2], c[3]]);
  const end = G.r1 + FALL.over - K.pathKerb.end, runOut = (r) => pathY(r) - K.pathKerb.sunk + (KERB_H + K.pathKerb.sunk) * smooth((end - K.pathKerb.stop - r) / K.pathKerb.over);
  const inRise = (r) => FLUSH + (KERB_H - FLUSH) * smooth((loop.r0 - K.rise.in - r) / K.rise.over);
  c.forEach((q, i) => { const [a0, a1] = arcOf(q); bend('kerb', q.x, q.z, q.R - kerb, q.R, a0, a1, i < 2 ? () => KERB_H : inRise, i < 2 ? 0.6 : 0.35); });
  const alongOf = (q, a) => q.x * Math.cos(a) + q.z * Math.sin(a);
  for (const s of [-1, 1]) { const v = (half) => (s > 0 ? [half, half + kerb] : [-half - kerb, -half]);
    slab('kerb', G.a, alongOf(c[0], G.a), falls, ...v(h), DOWN, KERB_H);
    for (let d = falls; d < Math.min(flatR, end - K.pathKerb.stop) - 0.5; d++) slab('kerb', G.a, d, d + 1, ...v(h), DOWN, runOut(d + 0.5));
    // the way in: the straight, then the bend on to the spiral's circle
    const from = alongOf(c[2], wayIn.a), to = wayIn.straight[1], n = Math.ceil((from - to) / 0.6), w = wayIn.path[2], r = w.r - s * wayIn.half;
    for (let i = 0; i < n; i++) { const u0 = to + (from - to) * i / n, u1 = to + (from - to) * (i + 1) / n; slab('kerb', wayIn.a, u0, u1, ...v(wayIn.half), DOWN, inRise((u0 + u1) / 2)); }
    bend('kerb', w.x, w.z, s > 0 ? r - kerb : r, s > 0 ? r : r + kerb, w.a0, w.a1, () => KERB_H, 0.6); }

  // ---- the spiral: on a solid foot down to the floor first, then open below. Its lane, walls and rails, the landing at its end ----
  { const s0 = (wayIn.footA - P.a0) * P.rc, s1 = (road.fins[0].a - P.a0) * P.rc - K.fin.from, s2 = (P.landing.a - P.a0) * P.rc, wallH = (s) => KERB_H + (WALL_H - KERB_H) * smooth((s + K.wallRise.from) / K.wallRise.over);
    const rails = K.wallRise.over - K.wallRise.from, mid = kerb / 2, sides = [[P.r0 - kerb, P.r0], [P.r1, P.wallR]];
    const run = (name, r0, r1, from, to, y0, y1) => ring(name, r0, r1, typeof y0 === 'function' ? (t) => y0(from + t * P.rc) : y0, (t) => y1(from + t * P.rc), P.a0 + from / P.rc, (to - from) / P.rc);
    for (const [from, to, y0] of [[s0, s1, DOWN], [s1, s2, (s) => P.y(s) - SLAB]]) { run('spiral', P.r0, P.r1, from, to, y0, P.y);
      for (const [r0, r1] of sides) run('spiral wall', r0, r1, from, to, y0, (s) => P.y(s) + wallH(s)); }
    for (const [r0] of sides) run('spiral rail', r0 + mid - K.tube, r0 + mid + K.tube, rails, s2, (s) => P.y(s) + WALL_H, (s) => P.y(s) + WALL_H + RAIL_UP + K.tube);
    // the landing goes on along its own wider circle: d0..d1 metres outside the lane's middle, from the spiral's end to the turn `to`, in short boxes that leave no gap between them
    const L = P.landing, { x: cx, z: cz } = L.path[0], half = P.width / 2, y0 = deckY - SLAB;
    const curve = (name, d0, d1, to, low, top) => { const n = Math.ceil(to * L.r / 0.8), t = to / n / 2, r0 = (L.r + d0) * Math.cos(t), r1 = L.r + d1; for (let i = 0; i < n; i++) { const a = L.a + (2 * i + 1) * t, r = (r0 + r1) / 2; box(name, cx + r * Math.cos(a), cz + r * Math.sin(a), (r1 - r0) / 2, r1 * Math.tan(t), a, low, top); } };
    curve('landing', -half, half, L.turnAt(-half, openR), y0, deckY);           // past the opening's edge it lies in the deck, at the same height
    // its walls run on over the deck until they stand clear of the planter, as roads_shape.js draws them
    for (const s of [-1, 1]) { const to = L.turnAt(s * (half + kerb), plan.wallR), d = s * (half + mid), wall = [d - mid, d + mid]; curve('landing wall', ...wall, to, y0, deckY + WALL_H); curve('landing rail', d - K.tube, d + K.tube, to, deckY + WALL_H, deckY + WALL_H + RAIL_UP + K.tube); } }
  // the uprights under it: a blade, and the bracket that widens out from its outer side to carry the slab, in steps. High up nobody meets the bracket
  for (const f of road.fins) { out1('upright', f.r, f.a, f.hr, f.ht, DOWN, f.y1); const r1 = f.r + f.hr, neck = Math.max(f.y1 - K.fin.splay, K.fin.neck), m = 6; if (neck > 4) continue;
    for (let i = 0; i < m; i++) { const w = (j) => j / m * Math.PI / 2, r = (j) => r1 + (K.fin.to - r1) * (1 - Math.cos(w(j))); out1('bracket', (r(i) + r(i + 1)) / 2, f.a, (r(i + 1) - r(i)) / 2, f.ht, neck + (f.y1 - neck) * Math.sin(w(i)), f.y1); } }

  // ---- the well inside it: the pool has a floor under its water ----
  { const W = K.well, [p0, p1] = W.pool, soil = W.h - K.soilDown, lip = W.h - K.lipDown;
    disc('pool', 0, 0, p1, DOWN, W.water - POOL_DEEP); disc('well soil', 0, 0, p0 - K.wellLip[0], DOWN, soil); ring('well lip', p0 - K.wellLip[0], p0, DOWN, lip);
    ring('well lip', p1, p1 + K.wellLip[1], DOWN, lip); ring('well soil', p1 + K.wellLip[1], W.out - W.wall, DOWN, soil); ring('well wall', W.out - W.wall, W.out, DOWN, W.h);
    disc('tall tree', K.tree.x, K.tree.z, K.tree.r, DOWN, K.tree.up, { stand: false }); }

  // ---- the hall: bays, columns, planters, and what hangs under the roof ----
  for (const phi of S.bays) { const [x, z] = at(phi, rr, 0); disc('plinth', x, z, DECK_R + K.plinth, DOWN, DECK_H);
    for (const s of [-1, 1]) { const d = Math.atan2(s * BAY.bladeSide, -BAY.bladeIn), q = Math.hypot(BAY.bladeIn, BAY.bladeSide) + K.mast.back, a = phi + d; box('mast', x + q * Math.cos(a), z + q * Math.sin(a), K.mast.half, K.mast.wide, a, DOWN, ceil); } }
  for (const q of S.columns) box('column', q.x, q.z, K.column, K.column, q.a, DOWN, ceil);
  for (const q of planterRows(S)) ring('planter', q.R - K.planter.half, q.R + K.planter.half, DOWN, K.planter.h - 0.02, q.a - q.hl / q.R, 2 * q.hl / q.R);   // between its wall's top and its soil, 5 cm down
  for (const q of speakerSpots(S)) { out1('speaker', q.r, q.a, CAB.deep, CAB.half, DOWN, CAB.h, { stand: false }); out1('speaker foot', q.r, q.a, CAB.deep + CAB.foot.out, CAB.half + CAB.foot.out, DOWN, CAB.foot.h, { stand: false }); }
  { const F = K.frame, r0 = openR + F.from, r1 = edge - F.to; for (const q of S.ribs) { const on = q.on.length > 0; out1('rib', (r0 + r1) / 2, q.a, (r1 - r0) / 2, on ? K.rib.half : K.rib.lessHalf, on ? K.rib.y : K.rib.lessY, ceil); }
    ring('opening lip', openR, openR + F.lip, F.lipY, deckY); ring('edge beam', edge - F.beam[0], edge + F.beam[1], F.beamY, ceil);
    const well = S.columns.find((q) => q.ring === 'well'), [y, w, low, wide] = K.hoops, [cars, inner, outer] = K.hoopAt.map((d) => rr + d), hoop = (r, y0, half) => ring('hoop', r - half, r + half, y0, ceil);
    hoop(cars, y, w); hoop(loop.rc, y, w); hoop(inner, low, wide); hoop(outer, low, wide); if (well) { hoop((inner + well.r) / 2, y, w); hoop(well.r, K.rib.y, F.wellHalf); } }

  // ---- the hall's edge: the ground's bed, the pillars, the gate, the lower ring with its planted rim ----
  { const E = K.bed, w0 = edge - E.in, w1 = edge + E.out, da = Math.asin((G.clear / 2 + G.pierW - 0.1) / w0), db = Math.asin((S.back.wallAt - 0.1) / w0);   // open at the gate and at the back
    for (const [a0, a1] of [[G.a + da, S.back.a - db], [S.back.a + db, G.a + TAU - da]]) { const arc = [a0, a1 - a0]; ring('ground bed', w0, w1, DOWN, E.soil, ...arc); ring('ground wall', w0, w0 + E.lip, DOWN, E.top, ...arc); ring('ground wall', w1 - E.lip, w1, DOWN, E.top, ...arc); }
    // a pillar leans and opens out to its head, where the ring sits on it: up to a body's height it is a box
    const pillar = (R, a, y, tall, foot = y) => { const q = K.pillar, t = q.body / tall, r0 = R - q.in, r1 = R + q.out + q.lean * t; out1('pillar', (r0 + r1) / 2, a, (r1 - r0) / 2, q.half + q.swell * t, foot, y + tall, { stand: false }); };
    for (const a of B.pillars) pillar(B.pillarR, a, 0, B.y0, DOWN);
    for (const a of plan.pillars) pillar(plan.ring.pillarR, a, deckY, plan.ring.y0 - deckY);
    for (const s of [-1, 1]) { const v0 = s * G.pierAt - G.pierW / 2, v1 = v0 + G.pierW; slab('gate pier', G.a, G.r0, G.r1 - K.pier.foot, v0, v1, DOWN, K.pier.under); slab('gate pier', G.a, edgeR, G.r1, v0, v1, K.pier.under, G.y1); }
    const L = K.lintel, dl = Math.asin((G.clear / 2 + L.half) / B.r1); ring('lintel', B.r1 - L.back, B.r1 - L.in, G.lintelY0, B.y0 + 0.1, G.a - dl, 2 * dl); ring('lintel', B.r1 - L.in, B.r1 + L.out, G.lintelY0, G.y1 - L.down, G.a - dl, 2 * dl);
    const M = K.rim, top = B.y0 + B.h; ring('deck edge', edge + M.from, edgeR, B.y0, deckY); ring('rim bed', edgeR, B.r1, B.y0, top - M.soilDown); ring('rim wall', edgeR, edgeR + M.wall, B.y0, top - M.wallDown); ring('rim lip', B.r1 - M.lip, B.r1, B.y0, top); }

  // ---- the roof ----
  ring('deck', openR, edgeR, ceil, deckY);
  { const w = K.opening, y = deckY + BED_H, soil = y - w.soilDown, r1 = plan.wallR, L = P.landing, back = P.width / 2 + kerb, from = (r) => L.angleAt(-back, r), till = (r) => L.angleAt(back, r) + TAU;
    // the lane crosses it at a slant, so both its ends taper along the backs of the lane's walls. Each part of it is a ring where it is whole, and past that short rings as wide as
    // is left there, each a little into the wall it lies against
    const e = L.r - P.rc, atWall = (d, a) => Math.sqrt((L.r + d) ** 2 - (e * Math.sin(a - L.a)) ** 2) - e * Math.cos(a - L.a);     // how far from the middle the back of a wall is, at the angle a
    const ends = (a0, a1, f) => { const n = Math.ceil((a1 - a0) * r1 / 0.25), t = (a1 - a0) / n; for (let i = 0; i < n; i++) f(a0 + i * t, t); };
    const part = (name, r, q, top) => { const a0 = from(q), a1 = till(r), put = (u, v, a, t) => { if (v - u > 0.005) ring(name, u, v, deckY, top, a, t); }; put(r, q, a0, a1 - a0);
      ends(from(r), a0, (a, t) => put(r, Math.min(q, atWall(-back, a + t)), a, t)); ends(a1, till(q), (a, t) => put(Math.max(r, atWall(back, a)), q, a, t)); };
    part('opening wall', openR, openR + w.lip, y); part('opening bed', openR + w.lip, r1 - w.lip, soil); part('opening wall', r1 - w.lip, r1, y);
    const rail = openR + w.rail[0]; ring('opening rail', rail - K.tube, rail + K.tube, y, y + w.rail[1] + K.tube, from(rail), till(rail) - from(rail));
    // the posts that carry the panels lean in over the opening: discs, one over the other, as high as a body reaches
    const V = plan.panels, k = K.rake, foot = y - k.foot, r = openR + plan.wallR, post = r / 2, tall = V.y + (post - k.in - V.r0) / (V.r1 - V.r0) * V.tilt - k.drop - foot, m = 4, up = 0.8;
    V.angles.forEach((q, i) => { if (i % 2 || inArc(q, S.landingArc(post - 0.25, post + 0.25, 0.01))) return; for (let j = 0; j < m; j++) { const [x, z] = at(q, post - k.in * (j + 0.5) * up / tall, 0); disc('panel post', x, z, k.r + k.in * up / tall / 2, foot + j * up, foot + (j + 1) * up, { stand: false }); } }); }
  plan.rows.forEach((w, i) => { for (const a of w.open) out1('wheel stop', i ? w.r0 + K.stop.in : w.r1 - K.stop.in, a, K.stop.half, K.stop.wide, deckY, deckY + K.stop.h); });
  for (const a of plan.posts) out1('charging post', plan.rows[0].r1 + K.post.out, a, K.post.half, K.post.wide, deckY, deckY + K.post.h);
  { const E = plan.terrace, T = K.terrace, y = deckY + E.h, bh = E.half * T.seatHalf;
    for (const a of plan.beds) { const arc = [a - E.half, 2 * E.half]; ring('terrace bed', E.b0, E.b1, deckY, y - T.soilDown, ...arc); ring('terrace wall', E.b0, E.b0 + T.lip, deckY, y, ...arc); ring('terrace wall', E.b1 - T.lip, E.b1, deckY, y, ...arc);
      ring('bench', E.b0 - T.seat[0], E.b0 - T.seat[1], deckY, deckY + T.seatH, a - bh, 2 * bh); } }
  return out;
}

export function carSolid(x, z, rotY, len, wid) {
  if (![x, z, rotY, len, wid].every(Number.isFinite) || !(len > 0 && wid > 0)) throw new TypeError(`carSolid: needs a place, a turn and a size (${x}, ${z}, ${rotY}, ${len}, ${wid})`);
  return { kind: 'box', name: 'car', x, z, hx: len / 2, hz: wid / 2, a: Math.PI / 2 - rotY, y0: 0, y1: 3, stand: false };
}

export function standAt(S, i) {
  const a = S.bays[i]; if (a === undefined) throw new RangeError(`standAt: no car ${i} in a ring of ${S.N}`);
  const [x, z] = at(a, S.rr + 5.3, 0); return { x, y: FLUSH, z, face: turnTo(a + Math.PI, 0) };   // his feet are on the loop's flush band
}
