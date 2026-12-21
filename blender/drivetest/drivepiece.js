// drivepiece.js: the drivable test piece laid by the builder's own geometry (src/geom buildPath + buildMesh), with no Blender.
//   buildDrivepiece({ grade = 0.12, roundM = 1, lane })       -> { scene, routes, margins, folds, design }
//   toGlbBytes(scene)                                         -> the .glb the test reads (src/export/gltf.js toGlb, the builder's own writer)
//
// THE PIECE is the one blender/testpiece/build_testpiece.py models by hand: a flat pad with a straight ramp and a quarter of the centre helix, each
// reached over a half-grade transition and ending on a level landing, with the same part names, so blender/testpiece/measure.js reads both by one rule.
//
// WHAT THE GEOMETRY LAYS, AND WHAT IT CANNOT. A route is a list of src/geom segments: a length, a yaw curvature k (about world up) and a pitch
// curvature kp, each constant or ramped along the segment, and one cross-section swept along it (src/geom/path.js CURVE MODEL).
//   · Pitch is continuous from one segment to the next, so a CREASE cannot be laid: where the hand-made piece folds from the flat to 6% and from 6% to
//     12%, this one turns through `roundM` metres of constant pitch curvature. The four grade changes of a route are each one such curve. Each starts at
//     the hand-made piece's crease going up and ends at it coming down, so a half-grade stretch and the curve from the flat take TRANS_M of plan.
//   · The helix is a constant yaw curvature at a constant pitch: an exact helix about a vertical axis, level across (the frame's left is horizontal).
//     Yaw curvature is per metre of the centre line's own length, so the plan radius is cos(pitch) / k. The turn is at the full grade for its whole
//     quarter: the curve up to it ends on its first row and the curve down from it starts on its last, both on the straights, so each straight is
//     TRANS_M and one curve long. (A curve laid inside the turn would need k to follow cos(pitch), and k can only run straight between a segment's ends.)
//   · A landing is the lane itself carried on level: it starts on the ramp's last station row, so no joint can be built open (src/geom/mesh.js SEAMS).
//   · The pad is one straight, level, 70 m wide segment: a rectangle is a cross-section swept along a straight line.
//
// THE MESH SETTINGS ARE NOT THE BUILDER'S DEFAULTS, on purpose (LANE_MESH). buildMesh's defaults (a 2 cm chord error, a vertex every metre across) are sized
// from race tracks. On a 9 m turn they give rows about 6° apart, with a 6.9 m lane cut 7 quads across so its centre line lies inside a quad. A 1 mm chord
// error keeps every station (0.25 m, 1.6° of the turn), and 0.9 m across cuts the lane 8 quads, so the centre line is a vertex row.
//
// THE TURN'S TWO END ROWS ARE SNAPPED onto their axes (SNAP_M). The rows are radial to float32's last place (the mesher keeps each piece in its own
// frame as float32), and measure.js finds the turn's ends from its outermost vertex, so it wants an end row radial to a nanometre. The snap moves no vertex
// more than SNAP_M and refuses if one would need more; the most it moved is in the result (design.snapM).
//
// THE WALLS are not the builder's: its cross-section is one drivable surface, and a wall here must be a wall to the game (a <digit>WALL name). They are
// raised from the finished road's own open edges, from the ground to WALL_H above the edge, on the edge's own vertices, so a wall and its road cannot part.
'use strict';
const { buildPath } = require('../../src/geom/path.js');
const { buildMesh, vertex } = require('../../src/geom/mesh.js');
const { normalize } = require('../../src/geom/profile.js');
const { flattenForAc } = require('../../src/export/acready.js');
const { toGlb } = require('../../src/export/gltf.js');

const IDENTITY = Object.freeze([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const LANE_M = 6.901;        // the clear lane; 6.9 m at the middle of a 1.6° chord of the turn
const R_IN_M = 5.501;        // the turn's inside edge; 5.5 m at the middle of a chord
const TRANS_M = 4.0;         // plan, from where one grade change starts to where the next does: longer than the car's 3.43 m wheelbase
const RAMP_M = 21.0;         // plan, the ramp between its transitions
const DECK_M = 12.0;         // a landing's length
const SNAP_M = 5e-6;         // the most a vertex of the turn's end rows may be moved onto its axis
const STEP_M = 0.25;         // the stations offered to the mesher along a lane
const WALL_H = 1.0, WALL_T = 0.3;
const WELD_M = 1e-4;         // two vertices this close are one place, when the open edges are found
const PAD = Object.freeze({ x0: -80, x1: 30, zc: 5, widthM: 70, cellM: 10 });
const RAMP_START = Object.freeze({ pos: [-46, 0, 21.55], theta: Math.PI / 2 });   // the ramp's foot; it climbs toward +x
const LANE_MESH = Object.freeze({ chordErr: 0.001, maxAcross: 0.9 });
const WALL_OF = Object.freeze({ pad: '1WALL_pad', ramp: '1WALL_ramp', ramp_deck: '1WALL_ramp_deck', helix_entry: '1WALL_helix', helix: '1WALL_helix', helix_exit: '1WALL_helix', helix_deck: '1WALL_helix_deck' });

class DrivepieceError extends Error {
  constructor(code, message) { super(`${code}: ${message}`); this.name = 'DrivepieceError'; this.code = code; }
}
const fail = (code, message) => { throw new DrivepieceError(code, message); };

const flatProfile = (widthM) => Object.freeze({ font: 'flat', u: Object.freeze([-widthM / 2, 0, widthM / 2]), psi: Object.freeze([0, 0, 0]), material: 'ROAD' });

/** The two routes' segments for a centre-line grade and a curve length. `rc` is the turn's centre-line radius in plan. */
function laneSegments(grade, roundM, profile, rc) {
  const pH = Math.atan(grade / 2), pG = Math.atan(grade);
  const planOf = (a, b) => roundM * (Math.sin(b) - Math.sin(a)) / (b - a);   // the plan length of a curve from pitch a to pitch b
  const x1 = planOf(0, pH), x2 = planOf(pH, pG);
  const halfM = (TRANS_M - x1) / Math.cos(pH), fullM = (RAMP_M - 2 * x2) / Math.cos(pG);
  if (!(halfM > 0)) fail('ROUND_TOO_LONG', `a ${roundM} m curve leaves no room in a ${TRANS_M} m transition`);
  if (!(fullM > 0)) fail('ROUND_TOO_LONG', `two ${roundM} m curves leave no room on a ${RAMP_M} m ramp`);
  /** A curve from pitch a to pitch b: one segment of constant pitch curvature. */
  const curve = (id, a, b) => ({ id, kind: 'road', length: roundM, kp0: (b - a) / roundM, kp1: (b - a) / roundM, profile });
  const straight = (id, length) => ({ id, kind: 'road', length, profile });
  const ramp = [curve('ramp', 0, pH), straight('ramp', halfM), curve('ramp', pH, pG), straight('ramp', fullM), curve('ramp', pG, pH), straight('ramp', halfM), curve('ramp', pH, 0), straight('ramp_deck', DECK_M)];
  // the turn: a quarter of yaw at the full grade, k per metre of the centre line's own length
  const kG = Math.cos(pG) / rc, arcM = (Math.PI / 2) / kG;
  const helix = [curve('helix_entry', 0, pH), straight('helix_entry', halfM), curve('helix_entry', pH, pG), { id: 'helix', kind: 'road', length: arcM, k0: kG, k1: kG, profile },
    curve('helix_exit', pG, pH), straight('helix_exit', halfM), curve('helix_exit', pH, 0), straight('helix_deck', DECK_M)];
  return { ramp, helix, entryPlanM: TRANS_M + x2, design: { halfGrade: grade / 2, grade, roundM, curvePlanM: [x1, x2], halfStretchPlanM: TRANS_M - x1, fullStretchPlanM: RAMP_M - 2 * x2, arcM, arcPlanM: arcM * Math.cos(pG) } };
}

/** One route meshed: its parts as flat world-space meshes named 1ROAD_<id>, the mesher's folds, and the least fold margin at every sample and vertex. */
function meshRoute(segments, start, step, meshOpts) {
  const path = buildPath(segments, { step, start: { pos: start.pos.slice(), theta: start.theta, p: 0 } });
  const mesh = buildMesh(path, segments, meshOpts), flat = flattenForAc(mesh.scene).root.children;
  if (flat.length !== mesh.cells.length) fail('CELLS', `the mesh has ${mesh.cells.length} cells and ${flat.length} flattened meshes`);
  const parts = new Map();
  mesh.cells.forEach((cell, i) => { const id = segments[cell.piece].id; if (!parts.has(id)) parts.set(id, []); parts.get(id).push(flat[i]); });
  // the fold margin, as src/geom/mesh.js meshPiece reads it: 1 − kvec·q at every sample of a piece and every vertex across it
  const margins = new Map();
  mesh._state.pieces.forEach((pc, g) => {
    if (!pc) return;
    const P = normalize(segments[g].profile), id = segments[g].id, a = path.segFirst[g], b = g + 1 < path.segFirst.length ? path.segFirst[g + 1] : path.samples.length;
    for (const sm of [...path.samples.slice(a, b), path.segEnd[g]]) for (const u of pc.Us) {
      const q = vertex(sm, P, u).q, margin = 1 - (sm.kvec[0] * q[0] + sm.kvec[1] * q[1] + sm.kvec[2] * q[2]), had = margins.get(id);
      if (!had || margin < had.margin) margins.set(id, { margin, s: sm.s, u });
    }
  });
  const acrossOf = (id) => mesh._state.pieces[segments.findIndex((g) => g.id === id)].Us.slice();
  return { path, segments, parts: [...parts].map(([id, list]) => ({ id, mesh: joined(`1ROAD_${id}`, list) })), folds: mesh.folds, margins, acrossOf, stationS: mesh.stats.stationS,
    pathGrade: path.samples.reduce((m, sm) => Math.max(m, Math.abs(sm.grade)), 0) };
}

/** Several world-space meshes as one, their vertices kept as they are (a row two cells share is carried twice, as the cells carry it). */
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
  return { type: 'mesh', name, material: 0, positions, normals, uvs, indices, castShadows: true, visible: true, transparent: false, renderable: true };
}

/**
 * Walls on the open edges of a group of road meshes that meet (a route's parts, or the pad): [{ name, mesh }]. An edge is open when one triangle has it,
 * the group's vertices taken as one where they coincide. With `onGround`, an open edge lying on the ground (a route's foot, on the pad) gets none.
 * A wall is three faces on each edge: one on the edge itself, facing the road, from the ground to WALL_H above it; one WALL_T behind; the top between.
 */
function wallsOf(parts, { onGround }) {
  const grid = new Map(), pts = [], edges = new Map(), cell = 2 * WELD_M;
  const idOf = (x, y, z) => {   // the vertex already within WELD_M of this place, or a new one (two cells that meet each carry their own copy of the row)
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) for (const id of grid.get(`${cx + i},${cy + j},${cz + k}`) || []) {
      const q = pts[id]; if (Math.hypot(q[0] - x, q[1] - y, q[2] - z) <= WELD_M) return id;
    }
    const key = `${cx},${cy},${cz}`; if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(pts.length); pts.push([x, y, z]);
    return pts.length - 1;
  };
  for (const { id: part, mesh } of parts) {
    const P = mesh.positions, I = mesh.indices;
    for (let t = 0; t < I.length; t += 3) {
      const v = [0, 1, 2].map((k) => idOf(P[3 * I[t + k]], P[3 * I[t + k] + 1], P[3 * I[t + k] + 2]));
      for (const [a, b, c] of [[v[0], v[1], v[2]], [v[1], v[2], v[0]], [v[2], v[0], v[1]]]) {
        if (a === b) continue;
        const key = a < b ? `${a},${b}` : `${b},${a}`, e = edges.get(key);
        if (e) e.n++; else edges.set(key, { n: 1, a, b, c, part });
      }
    }
  }
  const open = [...edges.values()].filter((e) => e.n === 1 && !(onGround && Math.abs(pts[e.a][1]) <= 1e-6 && Math.abs(pts[e.b][1]) <= 1e-6));
  // each edge's direction away from its road, in plan; a vertex's is the mitre of its edges', so the far face keeps WALL_T on both
  const out = new Map();
  for (const e of open) {
    const A = pts[e.a], B = pts[e.b], C = pts[e.c], dx = B[0] - A[0], dz = B[2] - A[2], L = Math.hypot(dx, dz);
    if (!(L > 0)) fail('WALL_EDGE', `an open edge of ${e.part} stands on end; a wall cannot be raised on it`);
    let n = [dz / L, -dx / L];
    if (n[0] * (C[0] - A[0]) + n[1] * (C[2] - A[2]) > 0) n = [-n[0], -n[1]];
    e.out = n;
    for (const v of [e.a, e.b]) { if (!out.has(v)) out.set(v, []); out.get(v).push(n); }
  }
  const back = (v) => {
    const ns = out.get(v);
    if (ns.length === 1) return [ns[0][0] * WALL_T, ns[0][1] * WALL_T];
    const d = 1 + ns[0][0] * ns[1][0] + ns[0][1] * ns[1][1];
    if (!(d > 0.1)) fail('WALL_EDGE', 'two open edges fold back on each other; a wall cannot be mitred there');
    return [(ns[0][0] + ns[1][0]) * WALL_T / d, (ns[0][1] + ns[1][1]) * WALL_T / d];
  };
  const byName = new Map();
  for (const e of open) {
    const name = WALL_OF[e.part];
    if (!name) fail('WALL_NAME', `no wall is named for the part ${e.part}`);
    if (!byName.has(name)) byName.set(name, { pos: [], nor: [], idx: [] });
    const W = byName.get(name), A = pts[e.a], B = pts[e.b], ba = back(e.a), bb = back(e.b);
    const quad = (p, q, r, s, face) => {   // two triangles wound to face along `face`
      const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], w = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
      const nrm = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], flip = nrm[0] * face[0] + nrm[1] * face[1] + nrm[2] * face[2] < 0, base = W.pos.length / 3;
      for (const c of flip ? [p, s, r, q] : [p, q, r, s]) { W.pos.push(c[0], c[1], c[2]); W.nor.push(face[0], face[1], face[2]); }
      W.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    const a0 = [A[0], 0, A[2]], b0 = [B[0], 0, B[2]], aT = [A[0], A[1] + WALL_H, A[2]], bT = [B[0], B[1] + WALL_H, B[2]];
    const c0 = [A[0] + ba[0], 0, A[2] + ba[1]], d0 = [B[0] + bb[0], 0, B[2] + bb[1]], cT = [c0[0], aT[1], c0[2]], dT = [d0[0], bT[1], d0[2]];
    quad(a0, b0, bT, aT, [-e.out[0], 0, -e.out[1]]);
    quad(c0, d0, dT, cT, [e.out[0], 0, e.out[1]]);
    quad(aT, bT, dT, cT, [0, 1, 0]);
  }
  return [...byName].map(([name, W]) => {
    if (W.pos.length / 3 > 65535) fail('TOO_MANY_VERTICES', `${name} would have ${W.pos.length / 3} vertices, past a mesh's 65,535`);
    return { name, mesh: { type: 'mesh', name, material: 1, positions: Float32Array.from(W.pos), normals: Float32Array.from(W.nor), uvs: new Float32Array(W.pos.length / 3 * 2), indices: Uint16Array.from(W.idx), castShadows: true, visible: true, transparent: false, renderable: true } };
  });
}

/** The turn's end rows put exactly on their axes: the row on +x (z to 0) and the row on −z (x to 0). Returns the most a vertex moved; refuses past SNAP_M. */
function snapTurnEnds(parts) {
  let most = 0;
  for (const { id, mesh } of parts) {
    if (!['helix_entry', 'helix', 'helix_exit'].includes(id)) continue;
    const P = mesh.positions;
    for (let i = 0; i < P.length; i += 3) for (const [axis, on] of [[2, P[i] > 0], [0, P[i + 2] < 0]]) {
      const d = Math.abs(P[i + axis]);
      if (!on || d === 0 || d > 1e-3) continue;   // not on this end row
      if (d > SNAP_M) fail('SNAP', `a vertex of ${id}'s end row is ${d} m off its axis, past the ${SNAP_M} m a snap may move it`);
      most = Math.max(most, d); P[i + axis] = 0;
    }
  }
  return most;
}

/**
 * The piece. `grade` is the centre line's (0.13 builds it too steep, which the test must fail); `roundM` the length of each grade change's curve;
 * `lane` overrides the lanes' mesh settings ({} is the builder's defaults).
 */
function buildDrivepiece({ grade = 0.12, roundM = 1, lane = LANE_MESH } = {}) {
  if (!(Number.isFinite(grade) && grade > 0 && grade < 0.5)) fail('BAD_GRADE', `the grade must be between 0 and 0.5, got ${grade}`);
  if (!(Number.isFinite(roundM) && roundM > 0)) fail('BAD_ROUND', `a grade change's curve must have a positive length, got ${roundM}`);
  const rc = R_IN_M + LANE_M / 2, laneProfile = flatProfile(LANE_M);
  const { ramp, helix, entryPlanM, design } = laneSegments(grade, roundM, laneProfile, rc);
  const routes = {
    pad: meshRoute([{ id: 'pad', kind: 'road', length: PAD.x1 - PAD.x0, profile: flatProfile(PAD.widthM) }], { pos: [PAD.x0, 0, PAD.zc], theta: Math.PI / 2 }, PAD.cellM, { maxAcross: PAD.cellM, maxStep: PAD.cellM }),
    ramp: meshRoute(ramp, RAMP_START, STEP_M, lane),
    helix: meshRoute(helix, { pos: [rc, 0, entryPlanM], theta: Math.PI }, STEP_M, lane),   // the turn's axis is the origin: it enters heading −z and turns left
  };
  const snapM = snapTurnEnds(routes.helix.parts);
  const road = Object.values(routes).flatMap((r) => r.parts), walls = [wallsOf(routes.pad.parts, { onGround: false }), wallsOf(routes.ramp.parts, { onGround: true }), wallsOf(routes.helix.parts, { onGround: true })].flat();
  const plain = (name) => ({ name, shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0,
    props: [{ name: 'ksAmbient', value: [0.45] }, { name: 'ksDiffuse', value: [0.55] }, { name: 'ksSpecular', value: [0.15] }, { name: 'ksSpecularEXP', value: [20] }, { name: 'ksEmissive', value: [0, 0, 0] }, { name: 'ksAlphaRef', value: [0] }], samplers: [] });
  const scene = { textures: [], materials: [plain('t180b_road'), plain('t180b_wall')], root: { type: 'dummy', name: 't180b_drivetest', matrix: IDENTITY.slice(), children: [...road.map((p) => p.mesh), ...walls.map((w) => w.mesh)] } };
  const margins = {}, folds = [];
  for (const [name, r] of Object.entries(routes)) { for (const [id, m] of r.margins) margins[id] = m; folds.push(...r.folds.map((f) => ({ route: name, ...f }))); }
  return { scene, routes, margins, folds, design: { ...design, laneM: LANE_M, insideRadiusM: R_IN_M, centreRadiusM: rc, stepM: STEP_M, laneMesh: { ...lane }, snapM } };
}

/** The scene as the .glb the test reads. */
function toGlbBytes(scene) { return toGlb(scene, { name: 't180b_drivetest' }).glb; }

module.exports = { buildDrivepiece, toGlbBytes, DrivepieceError, LANE_MESH, LANE_M, R_IN_M, TRANS_M, RAMP_M, DECK_M, STEP_M, SNAP_M };
