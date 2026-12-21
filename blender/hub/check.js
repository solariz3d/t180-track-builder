// check.js: the hub read back from its exported .glb, never from the numbers that made it.
//   node blender/hub/check.js --glb <hub.glb> --layout <layout.json> [--drive <drive.glb>] [--piece-rule <dir>]   prints the figures, writes nothing, exits 1 on a failure
//   readHub(bytes) -> [{ name, P: Float64Array (world x, y, z), I: Uint32Array }]                       every mesh, its node's transform applied
//   checkHub(meshes, layout, { drive, aRule }) -> { ok, failures: [string], figures }
//
// WHAT IT READS (each figure from the file's vertices):
//   Must 10, the helix: its centre line is the vertex row at the centre radius. The grade is read two ways, vertex to vertex along that row and over a
//            1 m chord (a facet off the row carries a neighbouring row's grade); the change of grade within one wheelbase (3.43 m); the stretches held at
//            half and full grade; the inside radius at the inside edge's chord middles; the lane at its narrowest; the centre's drift off the axis; the
//            rise of the road into the car's underbody box and body between its four wheels, at every station of the centre line (the box 3.0 × 2.0 m,
//            the body 5.60 × 2.36 m, the wheels 3.43 × 1.8 m).
//   Must 13, the room: floor to floor from the landings; the soffit, the beams' underside and the parapet from the meshes' heights; the slab's half-width.
//   Must 14, the columns: every column's top lies inside a head's underside at the same height, across its whole width.
//   Must 15, the ring road and the spoke: the ring road's edges and width; nothing drawn or walled stands in the spoke's corridor, the ring road, the
//            well or the pit road; every bay reaches the pit road's end over road triangles that share edges (a crack splits them).
//   Must 9, the names: every mesh is road (src/export/markers.js isDrivable), wall (<digit>WALL) or drawn only (hub_).
//   The drive mesh came through Blender unchanged: each 1ROAD_ mesh's triangles, as float32 positions, are drive.glb's.
//   Seam-a: the test piece's rule (blender/testpiece/measure.js, given with --piece-rule as a folder holding it and its imports), unedited, on
//            the same file: its `gap` and `frame` findings must be none. Its other findings name the test piece's own parts and are listed, not judged.
'use strict';
const fs = require('fs'), path = require('path');
const { readGlb } = require('../../test/glb_read.js');
const { isDrivable } = require('../../src/export/markers.js');

const WB = 3.43, TRACK = 1.8, BOX = [3.0, 2.0], BODY = [5.60, 2.36];
const LIMITS = Object.freeze({ grade: 0.12, kink: 0.06, slack: 1e-4, insideM: 5.5, laneM: 6.9, seamM: 1e-3, weldM: 1e-3 });
const NEAR_M = 1.0;   // a road surface within this of the car's height is the one under it (the floors stand 7.85 m apart)
const TAU = 2 * Math.PI, wrap = (a) => ((a % TAU) + TAU) % TAU;

/** A 4×4 column-major matrix from a glTF node. */
function nodeMatrix(n) {
  if (n.matrix) return n.matrix.slice();
  const [tx, ty, tz] = n.translation || [0, 0, 0], [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1];
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
}
const mulM = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

function readHub(bytes) {
  const g = readGlb(bytes), J = g.json, out = [];
  const walk = (i, M) => {
    const n = J.nodes[i], W = mulM(M, nodeMatrix(n));
    if (n.mesh !== undefined) J.meshes[n.mesh].primitives.forEach((pr, k) => {
      if (pr.mode !== undefined && pr.mode !== 4) return;
      const p = g.accessor(pr.attributes.POSITION), I = pr.indices !== undefined ? Uint32Array.from(g.accessor(pr.indices)) : Uint32Array.from({ length: p.length / 3 }, (_, q) => q);
      const P = new Float64Array(p.length);
      for (let v = 0; v < p.length; v += 3) for (let r = 0; r < 3; r++) P[v + r] = W[r] * p[v] + W[4 + r] * p[v + 1] + W[8 + r] * p[v + 2] + W[12 + r];
      out.push({ name: k ? `${n.name}_${k}` : n.name, P, I, raw: p });
    });
    for (const c of n.children || []) walk(c, W);
  };
  const roots = J.scenes ? J.scenes[J.scene || 0].nodes : J.nodes.map((_, i) => i);
  for (const r of roots) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  return out;
}

const classOf = (name) => (isDrivable(name) ? 'road' : /^\d+WALL/i.test(name) ? 'wall' : /^hub_/.test(name) ? 'drawn' : 'unknown');
const verts = (m, keep) => { const o = []; for (let i = 0; i < m.P.length; i += 3) { const v = [m.P[i], m.P[i + 1], m.P[i + 2]]; if (!keep || keep(v)) o.push(v); } return o; };
const dedupe = (vs, q = 1e5) => { const s = new Map(); for (const v of vs) s.set(`${Math.round(v[0] * q)},${Math.round(v[1] * q)},${Math.round(v[2] * q)}`, v); return [...s.values()]; };

/** Road triangles in plan cells, and the surface's height at (x, z) nearest a reference height (the helix stacks, so the highest is not the one under the car). */
function surface(meshes, cell = 2) {
  const grid = new Map();
  for (const m of meshes) for (let t = 0; t < m.I.length; t += 3) {
    const a = 3 * m.I[t], b = 3 * m.I[t + 1], c = 3 * m.I[t + 2], P = m.P;
    const T = [P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], P[c], P[c + 1], P[c + 2]];
    const x0 = Math.min(T[0], T[3], T[6]), x1 = Math.max(T[0], T[3], T[6]), z0 = Math.min(T[2], T[5], T[8]), z1 = Math.max(T[2], T[5], T[8]);
    for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++) for (let k = Math.floor(z0 / cell); k <= Math.floor(z1 / cell); k++) { const key = `${i},${k}`; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(T); }
  }
  return (x, z, yRef) => {
    let best = null;
    for (const t of grid.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`) || []) {
      const d = (t[5] - t[8]) * (t[0] - t[6]) + (t[6] - t[3]) * (t[2] - t[8]); if (Math.abs(d) < 1e-12) continue;
      const l1 = ((t[5] - t[8]) * (x - t[6]) + (t[6] - t[3]) * (z - t[8])) / d, l2 = ((t[8] - t[2]) * (x - t[6]) + (t[0] - t[6]) * (z - t[8])) / d, l3 = 1 - l1 - l2;
      if (l1 < -1e-9 || l2 < -1e-9 || l3 < -1e-9) continue;
      const y = l1 * t[1] + l2 * t[4] + l3 * t[7];
      if (Math.abs(y - yRef) > NEAR_M) continue;   // another floor's lane, not the one under the car
      if (best === null || Math.abs(y - yRef) < Math.abs(best - yRef)) best = y;
    }
    return best;
  };
}

/** The helix's rows in the order the road runs: each vertex's progress is its bearing turned from the start, plus whole turns read from its height. */
function ordered(vs, L) {
  const start = L.helixEnds.start.bearing, ftf = L.room.ftf, land = L.lane.landingM / L.helix.centreRadiusM;
  const out = vs.map((v) => {
    const base = wrap(start - wrap(Math.atan2(v[2], v[0])) + 1e-9) - 1e-9, yHat = ftf * Math.min(1, Math.max(0, (base - land) / (TAU - land)));
    const m = Math.round((v[1] - yHat) / ftf);
    return { v, u: base + TAU * m };
  });
  return out.sort((a, b) => a.u - b.u).map((e) => e.v);
}

function helixReads(meshes, L, road) {
  const hx = meshes.find((m) => m.name === '1ROAD_spiral'), H = L.helix, f = {};
  if (!hx) return { failures: ['the helix (1ROAD_spiral) is missing'], figures: {} };
  const centre = ordered(dedupe(verts(hx, (v) => Math.abs(Math.hypot(v[0], v[2]) - H.centreRadiusM) < 2e-3)), L);
  let s = 0; const prof = centre.map((v, i) => { if (i) s += Math.hypot(v[0] - centre[i - 1][0], v[2] - centre[i - 1][2]); return { s, y: v[1], v }; });
  f.centreRowVertices = prof.length; f.lengthPlanM = s; f.riseM = prof[prof.length - 1].y - prof[0].y;
  let step = 0; for (let i = 1; i < prof.length; i++) step = Math.max(step, Math.abs(prof[i].y - prof[i - 1].y) / (prof[i].s - prof[i - 1].s));
  f.gradeVertexToVertex = step;
  let chord = 0, j = 0; for (let i = 0; i < prof.length; i++) { while (j < prof.length && prof[j].s - prof[i].s < 1) j++; if (j >= prof.length) break; chord = Math.max(chord, Math.abs(prof[j].y - prof[i].y) / (prof[j].s - prof[i].s)); }
  f.gradeChord1m = chord;
  const yAt = (q) => { let lo = 0, hi = prof.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (prof[m].s <= q) lo = m; else hi = m; } const a = prof[lo], b = prof[hi]; return a.y + (b.y - a.y) * (q - a.s) / (b.s - a.s || 1); };
  let kink = 0, kinkAt = 0; for (let q = 0; q + 2 * WB <= s; q += 0.05) { const g0 = (yAt(q + WB) - yAt(q)) / WB, g1 = (yAt(q + 2 * WB) - yAt(q + WB)) / WB; if (Math.abs(g1 - g0) > kink) { kink = Math.abs(g1 - g0); kinkAt = q; } }
  f.kinkInWheelbase = kink; f.kinkAtM = kinkAt;
  const held = (lvl) => { const runs = []; let run = null; for (let i = 1; i < prof.length; i++) { const g = (prof[i].y - prof[i - 1].y) / (prof[i].s - prof[i - 1].s); if (Math.abs(g - lvl) <= 2e-4) { if (run) run.to = prof[i].s; else run = { from: prof[i - 1].s, to: prof[i].s }; } else if (run) { runs.push(run.to - run.from); run = null; } } if (run) runs.push(run.to - run.from); return runs; };
  f.heldHalfGradeM = held(L.lane.grade / 2).map((x) => +x.toFixed(3)); f.heldFullGradeM = held(L.lane.grade).map((x) => +x.toFixed(3));
  const inner = ordered(dedupe(verts(hx, (v) => Math.abs(Math.hypot(v[0], v[2]) - H.insideM) < 0.1)), L), outer = ordered(dedupe(verts(hx, (v) => Math.abs(Math.hypot(v[0], v[2]) - H.outsideM) < 0.1)), L);
  const mids = (row) => row.slice(1).map((v, i) => Math.hypot((v[0] + row[i][0]) / 2, (v[2] + row[i][2]) / 2));
  f.insideRadiusChordMidM = Math.min(...mids(inner)); f.insideRadiusVertexM = Math.min(...inner.map((v) => Math.hypot(v[0], v[2])));
  f.laneNarrowestM = Math.min(...mids(outer)) - Math.max(...inner.map((v) => Math.hypot(v[0], v[2])));
  f.centreDriftM = Math.max(...centre.map((v) => Math.abs(Math.hypot(v[0], v[2]) - H.centreRadiusM)));
  // the car between its wheels, at every station of the centre line
  let box = { m: -Infinity }, body = { m: -Infinity };
  for (let i = 2; i < prof.length - 2; i++) {
    const p = prof[i].v, a = prof[i - 2].v, b = prof[i + 2].v, tx = b[0] - a[0], tz = b[2] - a[2], tl = Math.hypot(tx, tz), F = [tx / tl, tz / tl], Lf = [-F[1], F[0]];
    const at = (fa, la) => [p[0] + F[0] * fa + Lf[0] * la, p[2] + F[1] * fa + Lf[1] * la];
    const wheels = [[WB / 2, TRACK / 2], [WB / 2, -TRACK / 2], [-WB / 2, TRACK / 2], [-WB / 2, -TRACK / 2]].map(([fa, la]) => { const [x, z] = at(fa, la); return [fa, la, road(x, z, p[1])]; });
    if (wheels.some((w) => w[2] === null)) continue;
    // the plane through the four wheels, least squares in the car's own frame: y = c0 + c1·f + c2·l (the wheels are symmetric, so it is exact means)
    const c0 = wheels.reduce((t, w) => t + w[2], 0) / 4, c1 = wheels.reduce((t, w) => t + w[0] * w[2], 0) / (4 * (WB / 2) ** 2), c2 = wheels.reduce((t, w) => t + w[1] * w[2], 0) / (4 * (TRACK / 2) ** 2);
    for (const [dims, acc] of [[BOX, box], [BODY, body]]) for (let fa = -dims[0] / 2; fa <= dims[0] / 2 + 1e-9; fa += 0.1) for (let la = -dims[1] / 2; la <= dims[1] / 2 + 1e-9; la += 0.1) {
      const [x, z] = at(fa, la), y = road(x, z, p[1]); if (y === null) continue;
      const rise = y - (c0 + c1 * fa + c2 * la);
      if (rise > acc.m) { acc.m = rise; acc.s = prof[i].s; }
    }
  }
  f.riseIntoBoxMm = +(box.m * 1000).toFixed(1); f.riseIntoBoxAtM = +box.s.toFixed(2); f.riseIntoBodyMm = +(body.m * 1000).toFixed(1); f.riseIntoBodyAtM = +body.s.toFixed(2);
  const failures = [];
  if (f.gradeChord1m > LIMITS.grade + LIMITS.slack) failures.push(`Must 10 grade: the helix's centre line reaches ${(f.gradeChord1m * 100).toFixed(3)}% over 1 m, over 12%`);
  if (f.gradeVertexToVertex > LIMITS.grade + LIMITS.slack) failures.push(`Must 10 grade: the helix's centre row reaches ${(f.gradeVertexToVertex * 100).toFixed(3)}% vertex to vertex, over 12%`);
  if (f.kinkInWheelbase > LIMITS.kink + LIMITS.slack) failures.push(`Must 10 transition: the grade changes ${(f.kinkInWheelbase * 100).toFixed(3)}% within a wheelbase at ${f.kinkAtM.toFixed(1)} m`);
  if (f.insideRadiusChordMidM < LIMITS.insideM) failures.push(`Must 10 radius: the inside edge comes to ${f.insideRadiusChordMidM.toFixed(4)} m`);
  if (f.laneNarrowestM < LIMITS.laneM) failures.push(`Must 10 lane: ${f.laneNarrowestM.toFixed(4)} m at its narrowest`);
  return { failures, figures: f };
}

function checkHub(meshes, L, { drive, aRule, aScene } = {}) {
  const failures = [], figures = {}, by = new Map(meshes.map((m) => [m.name, m]));
  const cls = {}; for (const m of meshes) { const c = classOf(m.name); (cls[c] = cls[c] || []).push(m.name); }
  figures.names = Object.fromEntries(Object.entries(cls).map(([k, v]) => [k, v.length]));
  if (cls.unknown) failures.push(`Must 9 names: ${cls.unknown.join(', ')} is neither road, wall nor drawn`);
  const roads = meshes.filter((m) => classOf(m.name) === 'road'), road = surface(roads);
  // the drive mesh, unchanged
  if (drive) {
    const canon = (m) => { const out = []; for (let t = 0; t < m.I.length; t += 3) out.push([0, 1, 2].map((k) => { const q = 3 * m.I[t + k]; return `${m.raw[q]},${m.raw[q + 1]},${m.raw[q + 2]}`; }).sort().join('|')); return out.sort().join('\n'); };
    const rows = [];
    for (const d of drive) { const h = by.get(d.name); const same = !!h && canon(h) === canon(d); rows.push([d.name, same]); if (!same) failures.push(`the drive mesh ${d.name} did not come through Blender unchanged`); }
    figures.driveUnchanged = Object.fromEntries(rows);
  }
  // Must 10
  const hr = helixReads(meshes, L, road); figures.helix = hr.figures; failures.push(...hr.failures);
  // Must 13: the floors and the section
  const lv = L.levels.map((l) => l.y), ftf = lv.slice(1).map((y, i) => y - lv[i]);
  const ys = (name, fn) => { const m = by.get(name); return m ? fn(...verts(m).map((v) => v[1])) : null; };
  figures.room = { levels: L.levels.map((l) => [l.name, l.y]), floorToFloorM: ftf, parapetTopOverP2M: ys('1WALL_parapet_P2', Math.max) - lv[1],
    beamsUnderOverP2M: ys('hub_heads_P2', Math.min) - lv[1], soffitOverP2M: ys('hub_heads_P2', Math.max) - lv[1], slabHalfM: L.slab.half,
    wellFaceM: L.helix.wellFaceM, ring: L.ring.rr };
  // Must 14: every column's top inside a head's underside at the same height
  // one floor's mesh: a column is its vertices near each other in plan
  const clusters = (m) => { const vs = verts(m), groups = []; for (const v of vs) { let g = groups.find((q) => Math.abs(q.cx - v[0]) < 2.5 && Math.abs(q.cz - v[2]) < 2.5); if (!g) { g = { cx: v[0], cz: v[2], y0: v[1], y1: v[1], vs: [] }; groups.push(g); } g.vs.push(v); g.y0 = Math.min(g.y0, v[1]); g.y1 = Math.max(g.y1, v[1]); } return groups; };
  let columns = 0, met = 0; const misses = [];
  for (const lvName of ['P1', 'P2', 'L3']) {
    const C = by.get(`1WALL_columns_${lvName}`), Hd = by.get(`hub_heads_${lvName}`);
    if (!C || !Hd) { failures.push(`Must 14: ${lvName} has no columns or no heads`); continue; }
    const heads = clusters(Hd).map((g) => { const bot = dedupe(g.vs.filter((v) => Math.abs(v[1] - g.y0) < 1e-4)); const cx = bot.reduce((t, v) => t + v[0], 0) / bot.length, cz = bot.reduce((t, v) => t + v[2], 0) / bot.length; return { y: g.y0, poly: bot.sort((p, q) => Math.atan2(p[2] - cz, p[0] - cx) - Math.atan2(q[2] - cz, q[0] - cx)) }; });
    const inside = (poly, x, z) => poly.every((p, i) => { const q = poly[(i + 1) % poly.length]; return (q[0] - p[0]) * (z - p[2]) - (q[2] - p[2]) * (x - p[0]) >= -1e-4; });
    for (const g of clusters(C)) {
      columns++;
      const top = dedupe(g.vs.filter((v) => Math.abs(v[1] - g.y1) < 1e-4));
      const ok = heads.some((h) => Math.abs(h.y - g.y1) <= 1e-3 && top.every((v) => inside(h.poly, v[0], v[2])));
      if (ok) met++; else misses.push(`${lvName} (${g.cx.toFixed(2)}, ${g.cz.toFixed(2)})`);
    }
  }
  figures.must14 = { columns, topsMeetingAHead: met };
  if (misses.length) failures.push(`Must 14: ${misses.length} column top(s) not inside a head at the same height: ${misses.slice(0, 5).join('; ')}`);
  // Must 15: the ring road, the corridor, the columns clear of every lane, and the way from every bay to the pit road's end
  const rr = by.get('1ROAD_ringroad');
  if (rr) { const r = dedupe(verts(rr)).map((v) => Math.hypot(v[0], v[2])); const ry = dedupe(verts(rr)).map((v) => v[1]); figures.ringRoad = { insideM: Math.min(...r), outsideM: Math.max(...r), widthM: Math.max(...r) - Math.min(...r), ySpreadM: Math.max(...ry) - Math.min(...ry) }; if (figures.ringRoad.widthM < LIMITS.laneM) failures.push(`Must 15: the ring road is ${figures.ringRoad.widthM.toFixed(4)} m wide`); }
  else failures.push('Must 15: the ring road (1ROAD_ringroad) is missing');
  const u = [Math.cos(L.ring.spoke), Math.sin(L.ring.spoke)], perp = (v) => Math.abs(-v[0] * u[1] + v[2] * u[0]), along = (v) => v[0] * u[0] + v[2] * u[1];
  const y3 = L.levels.find((l) => l.name === 'L3').y, y1 = L.levels[0].y;
  // the corridor on L3 runs from the mouth to the ring road; on P1 from the mouth to the slab's edge, where the pit road begins
  const runs = [{ y: y3, to: L.ringRoad.insideM + 0.01 }, { y: y1, to: L.slab.half / Math.abs(u[1]) }];
  let corridor = Infinity; const corridorOf = [];
  for (const m of meshes) {
    const c = classOf(m.name); if (c === 'road' || /^hub_(slab|soffit|heads|helix_under|planters|fins|marker|core_cap)/.test(m.name) || /^1WALL_(well|core)_/.test(m.name) || /^1WALL_parapet/.test(m.name) || m.name === '1WALL_pit') continue;
    for (const run of runs) for (const v of verts(m, (q) => along(q) > L.helix.outsideM && along(q) < run.to && q[1] < run.y + 3 && q[1] > run.y - 0.01)) { const d = perp(v); if (d < corridor) corridor = d; if (d < L.ring.corridorHalfM) corridorOf.push(m.name); }
  }
  figures.spoke = { bearingDeg: L.ring.spoke * 180 / Math.PI, clearFromCentreLineM: corridor, needM: L.ring.corridorHalfM, laneHalfM: L.lane.widthM / 2 };
  if (corridorOf.length) failures.push(`Must 15: ${[...new Set(corridorOf)].join(', ')} stand(s) in the spoke's corridor`);
  let inLane = 0;
  for (const lvName of ['P1', 'P2', 'L3']) { const C = by.get(`1WALL_columns_${lvName}`); if (!C) continue; for (const v of verts(C)) { const r = Math.hypot(v[0], v[2]); if (r < L.helix.wellFaceM || (lvName === 'L3' && r > L.ringRoad.insideM && r < L.ringRoad.outsideM) || (v[2] < -L.slab.half && v[0] > L.pitRow.lo && v[0] < L.pitRow.hi)) inLane++; } }
  // the pit road's own footprint, from the slab's edge to its end wall and up to 3 m: no wall or drawn mesh stands in it
  const zEnd = L.pit.z0 - L.pit.lengthM, inPit = [];
  // a triangle crossing the footprint, not only a vertex in it: a box spanning the road has its corners outside it (the first check missed the planters)
  const box = [L.pitRow.lo + 1e-3, L.pitRow.hi - 1e-3, L.levels[0].y + 1e-3, L.levels[0].y + 3, zEnd + 1e-3, L.pit.z0 - 1e-3];
  for (const m of meshes) {
    if (classOf(m.name) === 'road') continue;
    for (let t = 0; t < m.I.length; t += 3) {
      const q = [0, 1, 2].map((k) => 3 * m.I[t + k]), lo = [0, 1, 2].map((d) => Math.min(...q.map((i) => m.P[i + d]))), hi = [0, 1, 2].map((d) => Math.max(...q.map((i) => m.P[i + d])));
      if (hi[0] > box[0] && lo[0] < box[1] && hi[1] > box[2] && lo[1] < box[3] && hi[2] > box[4] && lo[2] < box[5]) { inPit.push(m.name); break; }
    }
  }
  figures.inPitRoad = inPit;
  if (inPit.length) failures.push(`Must 15: ${inPit.join(', ')} stand(s) on the pit road`);
  figures.columnVerticesInALane = inLane;
  if (inLane) failures.push(`Must 15: ${inLane} column vertices stand in a lane or the well`);
  // the way: road triangles joined where they share an edge (vertices welded at 1 mm)
  const key = (x, y, z) => `${Math.round(x / LIMITS.weldM)},${Math.round(y / LIMITS.weldM)},${Math.round(z / LIMITS.weldM)}`, parent = [], find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const edgeOwner = new Map(), triOf = [];
  for (const m of roads) for (let t = 0; t < m.I.length; t += 3) {
    const id = parent.length; parent.push(id); const ks = [0, 1, 2].map((k) => { const q = 3 * m.I[t + k]; return key(m.P[q], m.P[q + 1], m.P[q + 2]); });
    triOf.push({ m: m.name, c: [0, 1, 2].map((k) => { const q = 3 * m.I[t + k]; return [m.P[q], m.P[q + 1], m.P[q + 2]]; }) });
    for (const [a, b] of [[ks[0], ks[1]], [ks[1], ks[2]], [ks[2], ks[0]]]) { const e = a < b ? `${a}|${b}` : `${b}|${a}`; if (edgeOwner.has(e)) parent[find(id)] = find(edgeOwner.get(e)); else edgeOwner.set(e, id); }
  }
  const triAt = (x, z, yRef, name) => triOf.findIndex((T) => (!name || T.m === name) && Math.abs(T.c[0][1] - yRef) < 0.05 && (() => { const [a, b, c] = T.c, s = (p, q, r) => (q[0] - p[0]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[0] - p[0]); const P = [x, 0, z], d1 = s(a, b, P), d2 = s(b, c, P), d3 = s(c, a, P); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); })());
  const goal = triAt(L.pit.x, L.pit.z0 - L.pit.lengthM + 0.5, L.levels[0].y, '1ROAD_pitroad');
  const reach = L.slots.map((sl) => { const t = triAt(sl.x, sl.z, y3); return t >= 0 && goal >= 0 && find(t) === find(goal); });
  const roofT = triAt(0, -(L.slab.half - 3), L.levels[3].y), p2T = triAt(0, L.slab.half - 3, L.levels[1].y);
  figures.way = { baysReachingThePitRoadEnd: reach.filter(Boolean).length, bays: reach.length, roofReaches: roofT >= 0 && goal >= 0 && find(roofT) === find(goal), p2Reaches: p2T >= 0 && goal >= 0 && find(p2T) === find(goal) };
  if (figures.way.baysReachingThePitRoadEnd !== reach.length || !figures.way.roofReaches || !figures.way.p2Reaches) failures.push(`Must 15: the way is broken: ${JSON.stringify(figures.way)}`);
  // seam-a: the test piece's rule, unedited, on the same file
  if (aScene) {
    const { findings, figures: aFig } = aRule.checkTestpiece(aScene);
    const judged = findings.filter((x) => x.rule === 'gap' || x.rule === 'frame'), other = findings.filter((x) => !(x.rule === 'gap' || x.rule === 'frame'));
    figures.seamA = { openEdgeM: aFig.edges.openEdgeM, unguardedM: aFig.edges.unguardedM, gapAndFrame: judged.map((x) => `${x.rule}: ${x.message}`), notJudged: other.map((x) => `${x.rule}: ${x.message}`) };
    if (judged.length) failures.push(`seam-a: the test piece's rule finds ${judged.length} gap/frame finding(s): ${judged.slice(0, 3).map((x) => x.message).join('; ')}`);
  }
  return { ok: !failures.length, failures, figures };
}

function main(argv) {
  const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
  const glb = arg('--glb'), lay = arg('--layout');
  if (!glb || !lay) throw new Error('usage: check.js --glb <hub.glb> --layout <layout.json> [--drive <drive.glb>] [--piece-rule <dir>]');
  const bytes = fs.readFileSync(glb), L = JSON.parse(fs.readFileSync(lay, 'utf8')), meshes = readHub(bytes);
  const drive = arg('--drive') ? readHub(fs.readFileSync(arg('--drive'))) : undefined;
  let aRule, aScene;
  if (arg('--piece-rule')) {
    const dir = path.resolve(arg('--piece-rule'));
    aRule = require(path.join(dir, 'blender/testpiece/measure.js'));
    const { sceneFromGlb } = require(path.join(dir, 'blender/testpiece/glbscene.js')), { flattenForAc } = require(path.join(dir, 'src/export/acready.js'));
    aScene = flattenForAc(sceneFromGlb(bytes));
  }
  const r = checkHub(meshes, L, { drive, aRule, aScene });
  console.log(JSON.stringify(r, null, 1));
  return r.ok ? 0 : 1;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { readHub, checkHub, helixReads, surface, classOf, LIMITS };
