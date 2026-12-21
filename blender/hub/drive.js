// drive.js: every surface a wheel touches in the hub, laid by the builder's own geometry (src/geom buildPath + buildMesh), in node, with no Blender.
//   buildDrive(opts) -> { scene, layout, parts: { name -> mesh }, folds, loops }   the drive scene, flat, world space, named for the game's physics
//   toGlbBytes(scene) -> the .glb Blender imports read-only and builds around
//
// WHAT IS A ROUTE, WHAT IS A DECK (as the builder-laid test piece, blender/drivetest, found them):
//   · The helix (1ROAD_spiral) is one path from P1 to the roof: a level landing at each floor, then a curve to half grade, the half-grade stretch, a curve
//     to the full grade, the full grade, and the same down to the next landing. One turn a floor, so the landings stack (layout.js).
//   · The ring road (1ROAD_ringroad) is one closed level path round the bays on L3.
//   · The pit road (1ROAD_pitroad) is one straight level path out of P1's south edge, on the spoke's line.
//   · A DECK is not a ribbon: it is an area with a hole (the well) and, on L3, a road through it. Each deck is one flat mesh made here whose boundary IS the
//     routes' own vertices where it meets them (the landing's outside edge at the mouth, the ring road's two edges, the pit road's first row), so no
//     joint between a deck and a route can be built open. Elsewhere its boundary lies on a wall's face: the well's outside face (a circle at the
//     layout's wellFaceM, at the same bearings the well's wall is cut at) and the parapets' inside faces (the square at the slab's half-width).
//   · A deck is triangulated by zipping its inner loop to its outer loop by bearing (both loops star-shaped about the origin), and refused unless its
//     triangles' area is the loops' area difference (no fold, no overlap) and every triangle faces up.
//
// THE MESH SETTINGS are the builder-laid test piece's, not the builder's defaults: a 1 mm chord error and stations offered every 0.25 m keep the rows about
// 1° apart round the turn, and 0.9 m across cuts the 6.901 m lane into 8 quads, so the centre line is a vertex row.
'use strict';
const { buildPath } = require('../../src/geom/path.js');
const { buildMesh } = require('../../src/geom/mesh.js');
const { flattenForAc } = require('../../src/export/acready.js');
const { toGlb } = require('../../src/export/gltf.js');
const { layout: makeLayout, floorSegments, LANE, FULL_AT, CURVE_PIECES } = require('./layout.js');

const IDENTITY = Object.freeze([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const LANE_MESH = Object.freeze({ chordErr: 0.001, maxAcross: 0.9 });
const STEP_M = 0.25;
const SQUARE_STEP_M = 1.0;     // the slab's edge sampled this often, so a deck's triangles reach no further than they must
const EDGE_TOL_M = 1e-4;       // a route's vertex this close to an edge radius or line is on it
const LANDING_TOL_M = 1e-4; // a helix vertex this close to a floor's level is on its landing
const BAND_M = 0.6;         // a deck's band of radial quads round the well, out from its face (deckMesh): about as deep as its points are apart
// the loops filling each deck between its inner loop and its outer edge (deckMesh's fill): how many, at what bearing step, and how much closer together
// near the inner loop (power), chosen by the worst triangle's long edge squared over twice its area (about 15, where one loop to the edge gave 200)
const DECK_FILL = Object.freeze({ square: { loops: 16, stepDeg: 0.5, power: 2 }, ringIn: { loops: 10, stepDeg: 0.5, power: 1.8 }, ringOut: { loops: 6, stepDeg: 0.5, power: 1.2 } });
const JAMB_CLEAR = 0.2 * Math.PI / 180;   // the well's circle points kept this far (in bearing) from a jamb, so no sliver stands beside it

class DriveError extends Error {
  constructor(code, message) { super(`${code}: ${message}`); this.name = 'DriveError'; this.code = code; }
}
const fail = (code, message) => { throw new DriveError(code, message); };

const flatProfile = (widthM) => Object.freeze({ font: 'flat', u: Object.freeze([-widthM / 2, 0, widthM / 2]), psi: Object.freeze([0, 0, 0]), material: 'ROAD' });
const TAU = 2 * Math.PI, wrap = (a) => ((a % TAU) + TAU) % TAU;

/** A path meshed and flattened into one world-space mesh named `name`. Returns the mesh, the path and the mesher's folds. */
function route(name, segments, start, opts = {}) {
  const path = buildPath(segments, { step: STEP_M, start, closed: !!opts.closed });
  const mesh = buildMesh(path, segments, opts.mesh || LANE_MESH), flat = flattenForAc(mesh.scene).root.children;
  if (!flat.length) fail('EMPTY', `${name} meshed to nothing`);
  return { name, mesh: joined(name, flat), path, folds: mesh.folds };
}

/** Several world-space meshes as one, their vertices kept as they are. */
function joined(name, list) {
  const nv = list.reduce((t, m) => t + m.positions.length / 3, 0), ni = list.reduce((t, m) => t + m.indices.length, 0);
  if (nv > 65535) fail('TOO_MANY_VERTICES', `${name} would have ${nv} vertices, past a mesh's 65,535`);
  const positions = new Float32Array(nv * 3), normals = new Float32Array(nv * 3), uvs = new Float32Array(nv * 2), indices = new Uint16Array(ni);
  let v = 0, t = 0;
  for (const m of list) {
    positions.set(m.positions, v * 3); normals.set(m.normals, v * 3); uvs.set(m.uvs, v * 2);
    for (let i = 0; i < m.indices.length; i++) indices[t++] = m.indices[i] + v;
    v += m.positions.length / 3;
  }
  return meshOf(name, positions, normals, uvs, indices);
}
const meshOf = (name, positions, normals, uvs, indices) => ({ type: 'mesh', name, material: 0, positions, normals, uvs, indices, castShadows: true, visible: true, transparent: false, renderable: true });

/** The vertices of a mesh, deduplicated by place (a row two cells share is carried twice), as [x, y, z] in float32's own values. */
function uniqueVerts(mesh, keep) {
  const P = mesh.positions, seen = new Map(), out = [];
  for (let i = 0; i < P.length; i += 3) {
    const v = [P[i], P[i + 1], P[i + 2]]; if (keep && !keep(v)) continue;
    const key = `${Math.round(v[0] * 1e5)},${Math.round(v[1] * 1e5)},${Math.round(v[2] * 1e5)}`;
    if (!seen.has(key)) { seen.set(key, true); out.push(v); }
  }
  return out;
}

/** The square of half-width h at height y, sampled every SQUARE_STEP_M, corners included, as [x, y, z]; `skip(x, z)` drops samples (a road's row goes there). */
function squareLoop(h, y, skip) {
  const n = Math.max(2, Math.ceil((2 * h) / SQUARE_STEP_M)), pts = [];
  const sides = [[[h, -h], [h, h]], [[h, h], [-h, h]], [[-h, h], [-h, -h]], [[-h, -h], [h, -h]]];
  for (const [a, b] of sides) for (let i = 0; i < n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; if (!skip || !skip(x, z)) pts.push([x, y, z]); }
  return pts;
}

/**
 * The well's hole at height y, IN ORDER of bearing: the circle of radius rWell at the given bearings, with the mouth [lo, hi] taken by the landing's
 * outside edge `mouth` (its own vertices). Each point carries its bearing `a` and a tie order `t`: at the mouth's start the wall's jamb point comes
 * before the landing's first vertex, at its end after the landing's last, so the loop walks in at one jamb and out at the other.
 */
function holeLoop(rWell, y, bearings, mouth) {
  const ang = (v) => wrap(Math.atan2(v[2], v[0]));
  const M = mouth ? mouth.map((v) => ({ p: [v[0], y, v[2]], a: ang(v), t: 1 })) : [];
  const lo = mouth ? Math.min(...M.map((e) => e.a)) : null, hi = mouth ? Math.max(...M.map((e) => e.a)) : null;
  if (mouth && hi - lo > Math.PI) fail('MOUTH', 'the mouth spans the bearing 0; the hole loop cannot be cut there');
  const pts = [];
  for (const a of bearings) if (!mouth || a < lo - JAMB_CLEAR || a > hi + JAMB_CLEAR) pts.push({ p: [rWell * Math.cos(a), y, rWell * Math.sin(a)], a, t: 0 });
  if (mouth) {
    for (const e of M) if (e.a === hi) e.t = 0;
    pts.push({ p: [rWell * Math.cos(lo), y, rWell * Math.sin(lo)], a: lo, t: 0 }, { p: [rWell * Math.cos(hi), y, rWell * Math.sin(hi)], a: hi, t: 1 }, ...M);
  }
  return pts;
}

/**
 * A deck: the flat area between an inner loop and an outer loop, both star-shaped about the origin, at height y. A loop is given as [x, y, z] points
 * (ordered here by bearing) or as { p, a, t } (bearing and tie order given, as holeLoop gives them).
 * With `bandM`, the inner loop is a well's hole with a mouth: its corner at each jamb is reflex (the deck reaches into the well), and a zip from a far
 * loop would cut across it. So a band of radial quads is laid first, from each hole point out to a circle bandM further out at the same bearing, with
 * each jamb's wall point a vertex of the quads beside it; then that circle, convex, is zipped to the outer loop by bearing.
 * Refused when the triangles' area is not the area between the loops (a fold or an overlap), or a triangle has no area.
 */
function deckMesh(name, inner, outer, y, { bandM, fill } = {}) {
  const by = (pts) => pts.map((q) => (Array.isArray(q) ? { p: q, a: wrap(Math.atan2(q[2], q[0])), t: 0 } : q)).sort((A, B) => A.a - B.a || A.t - B.t);
  const I = by(inner), O = by(outer);
  for (const L of [I, O]) for (let k = 1; k < L.length; k++) if (L[k].a === L[k - 1].a && L[k].t === L[k - 1].t) fail('DECK_LOOP', `${name}: two points of one loop share a bearing with no order between them`);
  const verts = [], idx = (p) => { verts.push(p); return verts.length - 1; }, tris = [];
  for (const e of I) e.i = idx(e.p);
  for (const e of O) e.i = idx(e.p);
  let Z = I;   // the loop zipped to the outer one
  if (bandM) {
    const rOf = (e) => Math.hypot(e.p[0], e.p[2]);
    const mids = new Map();   // bearing -> its point on the band's circle
    const midOf = (e) => { if (!mids.has(e.a)) { const r = Math.max(...I.filter((q) => q.a === e.a).map(rOf)) + bandM; mids.set(e.a, { p: [r * Math.cos(e.a), y, r * Math.sin(e.a)], a: e.a, t: 0, i: idx([r * Math.cos(e.a), y, r * Math.sin(e.a)]) }); } return mids.get(e.a); };
    const jambAbove = (e) => { const w = I.find((q) => q !== e && q.a === e.a && rOf(q) > rOf(e)); return w || null; };   // the wall's jamb point on this point's ray
    for (let k = 0; k < I.length; k++) {
      const h0 = I[k], h1 = I[(k + 1) % I.length];
      if (h0.a === h1.a) continue;   // a jamb: the deck's own edge, along the wall's cut face
      const m0 = midOf(h0), m1 = midOf(h1), w0 = jambAbove(h0), w1 = jambAbove(h1);
      tris.push([h0.i, h1.i, (w1 || m1).i]);
      if (w1) tris.push([h0.i, w1.i, m1.i]);
      if (w0) tris.push([h0.i, m1.i, w0.i], [w0.i, m1.i, m0.i]); else tris.push([h0.i, m1.i, m0.i]);
    }
    Z = [...mids.values()].sort((A, B) => A.a - B.a);
  }
  // the loops between: with `fill` ({ outerAt(a) -> radius of the outer boundary at bearing a, loops, stepDeg }), FILL.loops − 1 loops part way from the
  // circle through the inner loop's farthest point to the outer boundary, each at a bearing every stepDeg, so no triangle is a sliver many metres long
  // (a float32 reader, Blender's or the game's, misplaced a point on a 24 m sliver by 12 to 20 mm here)
  const loops = [Z];
  if (fill) {
    const rC = Math.max(...Z.map((e) => Math.hypot(e.p[0], e.p[2]))), n = Math.round(360 / fill.stepDeg);
    for (let k = 1; k < fill.loops; k++) {
      const t = Math.pow(k / fill.loops, fill.power || 1), L = [];   // power > 1: the loops closer together near the inner loop, where its points stand closest
      for (let q = 0; q < n; q++) { const a2 = (q * TAU) / n, r = rC + t * (fill.outerAt(a2) - rC), p = [r * Math.cos(a2), y, r * Math.sin(a2)]; L.push({ p, a: a2, t: 0, i: idx(p) }); }
      loops.push(L);
    }
  }
  loops.push(O);
  // each pair of loops zipped by bearing, from the start of whichever starts first
  for (let k = 0; k < loops.length - 1; k++) {
    const A = loops[k], B = loops[k + 1], start = Math.min(A[0].a, B[0].a), In = A.map((e) => ({ ...e, u: e.a - start })), Out = B.map((e) => ({ ...e, u: e.a - start }));
    In.push({ ...In[0], u: In[0].u + TAU }); Out.push({ ...Out[0], u: Out[0].u + TAU });
    let i = 0, j = 0;
    while (i < In.length - 1 || j < Out.length - 1) {
      const advI = j >= Out.length - 1 || (i < In.length - 1 && In[i + 1].u <= Out[j + 1].u);
      if (advI) { tris.push([In[i].i, Out[j].i, In[i + 1].i]); i++; } else { tris.push([In[i].i, Out[j].i, Out[j + 1].i]); j++; }
    }
  }
  const positions = new Float32Array(verts.length * 3), normals = new Float32Array(verts.length * 3), uvs = new Float32Array(verts.length * 2);
  verts.forEach((p, k) => { positions.set([p[0], y, p[2]], 3 * k); normals.set([0, 1, 0], 3 * k); uvs.set([p[0] / 10, p[2] / 10], 2 * k); });
  const indices = [], P = positions;
  let area = 0;
  for (const [a, b, c] of tris) {
    const cy = (P[3 * b + 2] - P[3 * a + 2]) * (P[3 * c] - P[3 * a]) - (P[3 * b] - P[3 * a]) * (P[3 * c + 2] - P[3 * a + 2]);   // the normal's y of (b − a) × (c − a)
    if (Math.abs(cy) < 1e-9) fail('DECK_DEGENERATE', `${name} has a triangle of no area`);
    if (cy > 0) indices.push(a, b, c); else indices.push(a, c, b);
    area += Math.abs(cy) / 2;
  }
  const shoelace = (L) => { let s2 = 0; for (let k = 0; k < L.length; k++) { const p = L[k].p, q = L[(k + 1) % L.length].p; s2 += p[0] * q[2] - q[0] * p[2]; } return Math.abs(s2) / 2; };
  const want = shoelace(O) - shoelace(I);
  if (Math.abs(area - want) > 1e-6 * want + 1e-3) fail('DECK_FOLD', `${name}'s triangles cover ${area} m², not the loops' ${want} m²`);
  if (verts.length > 65535) fail('TOO_MANY_VERTICES', `${name} would have ${verts.length} vertices`);
  return { mesh: meshOf(name, positions, normals, uvs, Uint16Array.from(indices)), areaM2: area };
}

/** The bearings the well is cut at: every wellStepDeg, the same list the wall is built from in Blender (layout.json `wellBearings`). */
function wellBearings(stepDeg) { const n = Math.round(360 / stepDeg), out = []; for (let k = 0; k < n; k++) out.push((k * TAU) / n); return out; }

/**
 * The drive scene. `grade` overrides the full grade (0.13 lays it too steep; a test must see that red); `crackM` pulls every deck's well and mouth edge
 * that far outward, opening a crack at the mouth (a test must see that red too).
 */
function buildDrive({ grade, crackM = 0, N, deckFill } = {}) {
  const fl = { ...DECK_FILL, ...(deckFill || {}) };
  const L = makeLayout(N ? { N } : {});
  const H = L.helix, lane = flatProfile(LANE.widthM);
  // the helix: P1's landing first, three floors, the roof's landing
  let floor = floorSegments(H.centreRadiusM, H.fullGradeM, lane);
  if (grade !== undefined) {   // the same floor at another full grade: the curve into it and out of it end at that grade, and the stretch climbs as far
    if (!(grade > 0 && grade < 0.5)) fail('BAD_GRADE', `the grade must be between 0 and 0.5, got ${grade}`);
    const pH = Math.atan(LANE.grade / 2), pG = Math.atan(LANE.grade), pX = Math.atan(grade), rc = H.centreRadiusM, n = CURVE_PIECES, R = LANE.roundM;
    const piece = (a, b, i) => { const pa = a + (b - a) * i / n, pb = a + (b - a) * (i + 1) / n; return { id: 'helix', kind: 'road', length: R / n, kp0: (b - a) / R, kp1: (b - a) / R, k0: Math.cos(pa) / rc, k1: Math.cos(pb) / rc, profile: lane }; };
    floor = floor.map((g, i) => (i > FULL_AT - 1 - n && i < FULL_AT ? piece(pH, pX, i - (FULL_AT - n)) : i === FULL_AT ? { ...g, length: g.length * Math.sin(pG) / Math.sin(pX), k0: Math.cos(pX) / rc, k1: Math.cos(pX) / rc } : i > FULL_AT && i <= FULL_AT + n ? piece(pX, pH, i - FULL_AT - 1) : g));
  }
  const nFloors = L.levels.length - 1, segs = [];
  for (let f = 0; f < nFloors; f++) segs.push(...floor);
  segs.push(floor[0]);
  const th0 = H.startTheta, rc = H.centreRadiusM;
  const helix = route('1ROAD_spiral', segs, { pos: [-rc * Math.cos(th0), 0, rc * Math.sin(th0)], theta: th0, p: 0 });
  // the landings: the helix's level rows at each floor's height; the deck at a floor stands at its landing's own height
  const hv = uniqueVerts(helix.mesh);
  const levels = L.levels.map((lv) => {
    // the landing's rows stand within float32's last places of the level; the first curve off it has risen 1.9 mm by its first station (0.25 m)
    // the landing: the most common height (to 0.1 mm) within 0.5 m of the floor, and every vertex within LANDING_TOL_M of it
    const groups = new Map();
    for (const v of hv) if (Math.abs(v[1] - lv.y) < 0.5) { const k = Math.round(v[1] / LANDING_TOL_M); groups.set(k, (groups.get(k) || 0) + 1); }
    const best = [...groups].sort((A, B) => B[1] - A[1])[0];
    if (!best) fail('LANDING', `no helix vertex within 0.5 m of ${lv.name} (${lv.y} m)`);
    const near = hv.filter((v) => Math.abs(v[1] - best[0] * LANDING_TOL_M) < LANDING_TOL_M);
    if (near.length < 20) fail('LANDING', `no level landing found at ${lv.name} (${lv.y} m): ${near.length} vertices at its most common height`);
    const flatY = Math.fround(near.reduce((t, v) => t + v[1], 0) / near.length), spreadM = Math.max(...near.map((v) => Math.abs(v[1] - flatY)));
    const mouth = near.filter((v) => Math.abs(Math.hypot(v[0], v[2]) - H.outsideM) < EDGE_TOL_M);
    return { ...lv, y: flatY, mouth, spreadM };
  });
  const bearings = wellBearings(L.opts.wellStepDeg), rW = H.wellFaceM + crackM;
  const mouthOf = (lv) => (crackM ? lv.mouth.map((v) => { const r = Math.hypot(v[0], v[2]); return [v[0] * (r + crackM) / r, v[1], v[2] * (r + crackM) / r]; }) : lv.mouth);
  // the routes on the floors
  const ringY = levels[2].y, Rc = L.ringRoad.centreM;
  const ringRoad = route('1ROAD_ringroad', [{ id: 'ringroad', kind: 'road', length: TAU * Rc, k0: 1 / Rc, k1: 1 / Rc, profile: lane }], { pos: [-Rc, ringY, 0], theta: 0, p: 0 }, { closed: true });
  const pit = route('1ROAD_pitroad', [{ id: 'pitroad', kind: 'road', length: L.pit.lengthM, profile: lane }], { pos: [L.pit.x, levels[0].y, L.pit.z0], theta: Math.PI, p: 0 });
  const rv = uniqueVerts(ringRoad.mesh), ringIn = rv.filter((v) => Math.abs(Math.hypot(v[0], v[2]) - L.ringRoad.insideM) < 1e-3), ringOut = rv.filter((v) => Math.abs(Math.hypot(v[0], v[2]) - L.ringRoad.outsideM) < 1e-3);
  const pitRow = uniqueVerts(pit.mesh, (v) => Math.abs(v[2] - L.pit.z0) < EDGE_TOL_M);
  if (pitRow.length < 2) fail('PIT', `the pit road's first row has ${pitRow.length} vertices on the slab's edge`);
  const pitLo = Math.min(...pitRow.map((v) => v[0])), pitHi = Math.max(...pitRow.map((v) => v[0]));
  // the decks
  const h = L.slab.half, decks = [], sq = (a) => h / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));   // the square's edge along a bearing
  for (const lv of levels) {
    const hole = holeLoop(rW, lv.y, bearings, mouthOf(lv));
    if (lv.name === 'L3') {
      decks.push(deckMesh('1ROAD_deck_L3_in', hole, ringIn, lv.y, { bandM: BAND_M, fill: { outerAt: () => L.ringRoad.insideM, ...fl.ringIn } }), deckMesh('1ROAD_deck_L3_out', ringOut, squareLoop(h, lv.y), lv.y, { fill: { outerAt: sq, ...fl.ringOut } }));
    } else if (lv.name === 'P1') {
      const outer = squareLoop(h, lv.y, (x, z) => Math.abs(z + h) < 1e-9 && x > pitLo - 0.5 && x < pitHi + 0.5).concat(pitRow);
      decks.push(deckMesh('1ROAD_deck_P1', hole, outer, lv.y, { bandM: BAND_M, fill: { outerAt: sq, ...fl.square } }));
    } else decks.push(deckMesh(`1ROAD_deck_${lv.name}`, hole, squareLoop(h, lv.y), lv.y, { bandM: BAND_M, fill: { outerAt: sq, ...fl.square } }));
  }
  const parts = [helix, ringRoad, pit].map((r) => r.mesh).concat(decks.map((d) => d.mesh));
  const plain = (name) => ({ name, shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0,
    props: [{ name: 'ksAmbient', value: [0.45] }, { name: 'ksDiffuse', value: [0.55] }, { name: 'ksSpecular', value: [0.15] }, { name: 'ksSpecularEXP', value: [20] }, { name: 'ksEmissive', value: [0, 0, 0] }, { name: 'ksAlphaRef', value: [0] }], samplers: [] });
  const scene = { textures: [], materials: [plain('t180b_road')], root: { type: 'dummy', name: 't180b_hub_drive', matrix: IDENTITY.slice(), children: parts } };
  const ang = (v) => wrap(Math.atan2(v[2], v[0]));
  const helixStart = helix.path.samples[0], helixEnd = helix.path.samples[helix.path.samples.length - 1];
  const out = {
    ...L,
    levels: levels.map((lv) => ({ name: lv.name, y: lv.y, landingSpreadM: lv.spreadM, mouth: { lo: Math.min(...lv.mouth.map(ang)), hi: Math.max(...lv.mouth.map(ang)), n: lv.mouth.length } })),
    wellBearings: bearings,
    helixEnds: { start: { bearing: ang(helixStart.pos), y: helixStart.pos[1] }, end: { bearing: ang(helixEnd.pos), y: helixEnd.pos[1] } },
    pitRow: { lo: pitLo, hi: pitHi },
    decks: decks.map((d) => ({ name: d.mesh.name, areaM2: d.areaM2, vertices: d.mesh.positions.length / 3 })),
    meshes: parts.map((m) => ({ name: m.name, vertices: m.positions.length / 3, triangles: m.indices.length / 3 })),
    meshSettings: { ...LANE_MESH, stepM: STEP_M }, crackM, grade: grade === undefined ? LANE.grade : grade,
  };
  return { scene, layout: out, folds: [helix, ringRoad, pit].flatMap((r) => r.folds.map((f) => ({ route: r.name, ...f }))) };
}

function toGlbBytes(scene) { return toGlb(scene, { name: 't180b_hub_drive' }).glb; }

module.exports = { buildDrive, toGlbBytes, deckMesh, holeLoop, squareLoop, wellBearings, uniqueVerts, DriveError, LANE_MESH, STEP_M };
