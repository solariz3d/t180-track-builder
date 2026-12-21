// measure.js: the test piece measured from its exported mesh, never from the script that made it.
//   checkTestpiece(scene) -> { findings: [{ rule, message }], figures }   the parking-ramp rule read off a FLAT scene (after src/export/acready.js
//                                                                        flattenForAc: world space, the game's names), one finding per breach
//   clearance(scene, opts) -> rows                                        the room under the car at every seam (clearance.js prints them)
//
// THE RULE (RULE below), each line a finding when broken:
//   grade        a centre-line grade over 12%, anywhere on a route (the ramp; the helix with its two transitions);
//   transition   the centre-line grade changing by more than 6% within one wheelbase (3.43 m). That is "a transition at half the grade" as the car
//                meets it: a 13% ramp on 6% transitions breaks it, a 7% transition breaks it, and so does a 6% transition too short to hold the car;
//   radius       the helix's inside edge nearer its axis than 5.5 m, at the middle of a chord as well as at its ends;
//   lane         a lane narrower than 6.9 m between its edges, anywhere along it;
//   gap          an open edge of a road surface with neither another road surface nor a wall on it, or a centre line with no road under it;
//   names        a mesh that is neither road nor wall by the game's prefix, or a part of the piece missing;
//   frame        not Y up with the ground at 0: the pad off y = 0, anything below it, a road triangle facing down.
//
// HOW IT READS THE MESH. A road is what the game drives on (src/export/markers.js isDrivable), a wall is <digit>WALL. The surface under a point is the
// HIGHEST road triangle over it (the ramp lies on the pad; the car is on the upper one). A straight lane's direction is its own uphill (the area-weighted
// gradient of its triangles), its centre line the middle of its extent across that; the helix turns about the vertical axis through the origin, which
// is the building's centre in the world frame, and its centre line is the arc midway between its inside and outside vertices. The centre line is then
// walked in small steps over the whole road, 5 m of the flat before and after included, and the grade is each step's rise over its run.
'use strict';
const { isDrivable } = require('../../src/export/markers.js');

const RULE = Object.freeze({ gradeMax: 0.12, kinkMax: 0.06, wheelbaseM: 3.43, insideRadiusM: 5.5, laneM: 6.9 });
// The piece is drawn AT the rule, so a grade is compared with a hair of slack. Between two rows of the helix the surface is a flat triangle, and along
// the centre arc its grade runs from row/sin(row) to row/tan(row) of the true one: +11 to -23 parts in 100,000 on 1.5° rows, so 12% reads as up to
// 12.0014%. float32 heights add less. 0.0001 (0.01% of grade) is seven times that, and a hundredth of the 1% a 13% ramp is over by.
const GRADE_SLACK = 1e-4;
const WELD_M = 1e-3;      // two vertices this close are one (two meshes that meet carry their own copies of a seam's row)
const ON_M = 2e-3;        // a point this close to a surface is on it
const STEP_M = 0.1, RUNOUT_M = 5, EDGE_STEP_M = 0.25;
const ROUTES = Object.freeze({
  ramp: [{ mesh: '1ROAD_ramp', kind: 'straight' }],
  helix: [{ mesh: '1ROAD_helix_entry', kind: 'straight' }, { mesh: '1ROAD_helix', kind: 'arc' }, { mesh: '1ROAD_helix_exit', kind: 'straight' }],
});
const PAD = '1ROAD_pad';

const classOf = (name) => (isDrivable(name) ? 'road' : /^\d+WALL/i.test(name || '') ? 'wall' : 'drawn');
const meshesOf = (scene) => scene.root.children.filter((n) => n.type === 'mesh');

/** A mesh's triangles as flat numbers with their box: [ax, ay, az, bx, by, bz, cx, cy, cz, minX, maxX, minY, maxY, minZ, maxZ]. */
function trisOf(mesh) {
  const P = mesh.positions, I = mesh.indices, out = [];
  for (let t = 0; t < I.length; t += 3) {
    const a = 3 * I[t], b = 3 * I[t + 1], c = 3 * I[t + 2];
    out.push([P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], P[c], P[c + 1], P[c + 2],
      Math.min(P[a], P[b], P[c]), Math.max(P[a], P[b], P[c]), Math.min(P[a + 1], P[b + 1], P[c + 1]), Math.max(P[a + 1], P[b + 1], P[c + 1]), Math.min(P[a + 2], P[b + 2], P[c + 2]), Math.max(P[a + 2], P[b + 2], P[c + 2])]);
  }
  return out;
}

/** The height of the highest triangle over the plan point (x, z); null when none is. */
function heightAt(tris, x, z) {
  let best = null;
  for (const t of tris) {
    if (x < t[9] - 1e-9 || x > t[10] + 1e-9 || z < t[13] - 1e-9 || z > t[14] + 1e-9) continue;
    const d = (t[5] - t[8]) * (t[0] - t[6]) + (t[6] - t[3]) * (t[2] - t[8]);
    if (Math.abs(d) < 1e-12) continue;   // a triangle on edge in plan (a wall's face) is over nothing
    const l1 = ((t[5] - t[8]) * (x - t[6]) + (t[6] - t[3]) * (z - t[8])) / d, l2 = ((t[8] - t[2]) * (x - t[6]) + (t[0] - t[6]) * (z - t[8])) / d, l3 = 1 - l1 - l2;
    if (l1 < -1e-9 || l2 < -1e-9 || l3 < -1e-9) continue;
    const y = l1 * t[1] + l2 * t[4] + l3 * t[7];
    if (best === null || y > best) best = y;
  }
  return best;
}

/** heightAt over many triangles, as a function (x, z) -> height or null: the triangles sorted into plan cells once, so a point asks only its own cell. */
function surfaceOf(tris, cell = 2) {
  const grid = new Map();
  for (const t of tris) for (let i = Math.floor(t[9] / cell); i <= Math.floor(t[10] / cell); i++) for (let k = Math.floor(t[13] / cell); k <= Math.floor(t[14] / cell); k++) {
    const key = `${i},${k}`; let L = grid.get(key); if (!L) grid.set(key, (L = [])); L.push(t);
  }
  return (x, z) => heightAt(grid.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`) || [], x, z);
}

/** The distance from p to the triangle (Ericson, Real-Time Collision Detection §5.1.5: the closest point, then its distance). */
function distToTri(p, t) {
  const sub = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const a = [t[0], t[1], t[2]], b = [t[3], t[4], t[5]], c = [t[6], t[7], t[8]], at = (q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const mix = (u, v, k) => [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k, u[2] + (v[2] - u[2]) * k];
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return at(a);
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return at(b);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return at(mix(a, b, d1 / (d1 - d3)));
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return at(c);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return at(mix(a, c, d2 / (d2 - d6)));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return at(mix(b, c, (d4 - d3) / ((d4 - d3) + (d5 - d6))));
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
  return at([a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w]);
}
const near = (p, t) => p[0] >= t[9] - ON_M && p[0] <= t[10] + ON_M && p[1] >= t[11] - ON_M && p[1] <= t[12] + ON_M && p[2] >= t[13] - ON_M && p[2] <= t[14] + ON_M && distToTri(p, t) <= ON_M;

/**
 * The meshes' vertices welded by place (WELD_M) and the edges only one triangle has: [{ p, q, mesh, tri }], p and q the edge's two ends, `tri` the
 * index of its triangle in the list `tris` (all the meshes' triangles, in order), which is returned too.
 */
function openEdges(meshes) {
  const cell = 2 * WELD_M, grid = new Map(), pts = [], tris = [], edges = new Map();
  const idOf = (x, y, z) => {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) for (const id of grid.get(`${cx + i},${cy + j},${cz + k}`) || []) {
      const q = pts[id]; if (Math.hypot(q[0] - x, q[1] - y, q[2] - z) <= WELD_M) return id;
    }
    const key = `${cx},${cy},${cz}`; if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(pts.length); pts.push([x, y, z]);
    return pts.length - 1;
  };
  for (const m of meshes) {
    const P = m.positions, I = m.indices, own = trisOf(m);
    for (let t = 0; t < I.length; t += 3) {
      const v = [0, 1, 2].map((k) => idOf(P[3 * I[t + k]], P[3 * I[t + k] + 1], P[3 * I[t + k] + 2]));
      const ti = tris.length; tris.push(own[t / 3]);
      for (const [a, b] of [[v[0], v[1]], [v[1], v[2]], [v[2], v[0]]]) {
        if (a === b) continue;   // a triangle with two corners in one place has no edge there
        const key = a < b ? `${a},${b}` : `${b},${a}`, e = edges.get(key);
        if (e) e.n++; else edges.set(key, { n: 1, p: pts[a], q: pts[b], mesh: m.name, tri: ti });
      }
    }
  }
  return { tris, edges: [...edges.values()].filter((e) => e.n === 1) };
}

/** A straight lane: its uphill direction u and the direction across w (plan, unit), its ends s0 and s1 along u, its middle tc across, its narrowest width. */
function straightLane(mesh) {
  let gx = 0, gz = 0;
  for (const t of trisOf(mesh)) {
    const e1 = [t[3] - t[0], t[4] - t[1], t[5] - t[2]], e2 = [t[6] - t[0], t[7] - t[1], t[8] - t[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (Math.abs(n[1]) < 1e-12) continue;
    gx += (-n[0] / n[1]) * Math.abs(n[1]) / 2; gz += (-n[2] / n[1]) * Math.abs(n[1]) / 2;   // the triangle's uphill gradient, weighed by its plan area
  }
  const g = Math.hypot(gx, gz);
  if (!(g > 1e-9)) return null;   // a level sheet has no uphill
  const u = [gx / g, gz / g], w = [-u[1], u[0]], P = mesh.positions;
  let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
  for (let i = 0; i < P.length; i += 3) { const s = P[i] * u[0] + P[i + 2] * u[1], t = P[i] * w[0] + P[i + 2] * w[1]; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
  // the narrowest width: the lane's own open edges cut by lines across it
  const { edges } = openEdges([mesh]);
  let lane = Infinity;
  const n = Math.max(1, Math.ceil((s1 - s0) / 0.05));
  for (let i = 0; i < n; i++) {
    const s = s0 + (s1 - s0) * (i + 0.5) / n; let lo = Infinity, hi = -Infinity;
    for (const e of edges) {
      const sa = e.p[0] * u[0] + e.p[2] * u[1], sb = e.q[0] * u[0] + e.q[2] * u[1];
      if ((sa - s) * (sb - s) > 0 || sa === sb) continue;
      const k = (s - sa) / (sb - sa), t = (e.p[0] + (e.q[0] - e.p[0]) * k) * w[0] + (e.p[2] + (e.q[2] - e.p[2]) * k) * w[1];
      lo = Math.min(lo, t); hi = Math.max(hi, t);
    }
    lane = Math.min(lane, hi - lo);
  }
  const tc = (t0 + t1) / 2, steps = Math.max(1, Math.ceil((s1 - s0) / STEP_M)), points = [];
  for (let i = 0; i <= steps; i++) { const s = s0 + (s1 - s0) * i / steps; points.push([s * u[0] + tc * w[0], s * u[1] + tc * w[1]]); }
  return { u, w, s0, s1, tc, laneM: lane, points };
}

/** The helix's turn about the origin's vertical axis: its inside radius (edges' middles included), its narrowest lane, its centre line, low end first. */
function arcLane(mesh) {
  const P = mesh.positions, own = trisOf(mesh);
  let rIn = Infinity, rOut = -Infinity, f0 = Infinity, f1 = -Infinity;
  for (let i = 0; i < P.length; i += 3) { const r = Math.hypot(P[i], P[i + 2]), f = Math.atan2(P[i + 2], P[i]); rIn = Math.min(rIn, r); rOut = Math.max(rOut, r); f0 = Math.min(f0, f); f1 = Math.max(f1, f); }
  if (!(f1 - f0 < Math.PI)) return null;   // read as a part of a turn that does not cross the angle's own seam at ±180°
  const { edges } = openEdges([mesh]);
  let inside = Infinity;
  for (const e of edges) {
    const dx = e.q[0] - e.p[0], dz = e.q[2] - e.p[2], L = dx * dx + dz * dz, k = L ? Math.max(0, Math.min(1, -(e.p[0] * dx + e.p[2] * dz) / L)) : 0;
    inside = Math.min(inside, Math.hypot(e.p[0] + dx * k, e.p[2] + dz * k));
  }
  // the lane along a ray from the axis: the farthest and the nearest of the open edges it cuts
  const angles = [];
  for (let i = 0; i < 2000; i++) angles.push(f0 + (f1 - f0) * (i + 0.5) / 2000);
  for (const e of edges) { const a = Math.atan2(e.p[2], e.p[0]), b = Math.atan2(e.q[2], e.q[0]); if (Math.abs(a - b) > 1e-6) angles.push((a + b) / 2); }   // every chord's middle, where the lane is narrowest
  let lane = Infinity;
  for (const f of angles) {
    const d = [Math.cos(f), Math.sin(f)]; let lo = Infinity, hi = -Infinity;
    for (const e of edges) {
      const ex = e.q[0] - e.p[0], ez = e.q[2] - e.p[2], den = d[0] * ez - d[1] * ex;
      if (Math.abs(den) < 1e-12) continue;
      const t = (e.p[0] * ez - e.p[2] * ex) / den, v = (e.p[0] * d[1] - e.p[2] * d[0]) / den;
      if (t <= 0 || v < -1e-9 || v > 1 + 1e-9) continue;
      lo = Math.min(lo, t); hi = Math.max(hi, t);
    }
    lane = Math.min(lane, hi - lo);
  }
  const rc = (rIn + rOut) / 2, steps = Math.max(1, Math.ceil((f1 - f0) * rc / (STEP_M / 2))), points = [];
  for (let i = 0; i <= steps; i++) { const f = i === 0 ? f0 : i === steps ? f1 : f0 + (f1 - f0) * i / steps; points.push([rc * Math.cos(f), rc * Math.sin(f)]); }
  const ya = heightAt(own, points[0][0], points[0][1]), yb = heightAt(own, points[steps][0], points[steps][1]);
  if (ya !== null && yb !== null && ya > yb) points.reverse();
  // the same rise over a shorter arc: the grade along the inside edge is the centre line's times rc / rIn, and the outside edge's is gentler
  const rise = ya !== null && yb !== null ? Math.abs(yb - ya) : NaN;
  return { rIn, rOut, rc, insideM: inside, laneM: lane, points, turnDeg: (f1 - f0) * 180 / Math.PI, insideGrade: rise / (rIn * (f1 - f0)), outsideGrade: rise / (rOut * (f1 - f0)) };
}

/**
 * A route's centre line walked over the road: { profile: [{ x, z, s, y }], grades: [{ s, g }], maxGrade, kink: { change, s0, s1 }, seams, breaks, holes }.
 * `seams` are the places the grade changes: [{ s, before, after }]. `breaks` are joins where two lanes' centre lines do not meet; `holes` are points of
 * the centre line with no road under them. `road` is the whole road's surface (surfaceOf).
 */
function walkRoute(parts, road) {
  const pts = [], breaks = [];
  for (const p of parts) {
    if (pts.length) { const a = pts[pts.length - 1], b = p.lane.points[0], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d > 5 * WELD_M) breaks.push({ before: p.mesh, m: d }); }
    pts.push(...p.lane.points);
  }
  const dir = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
  const n = Math.round(RUNOUT_M / STEP_M), head = dir(pts[1], pts[0]), tail = dir(pts[pts.length - 2], pts[pts.length - 1]), first = pts[0], last = pts[pts.length - 1];
  const line = [];
  for (let i = n; i >= 1; i--) line.push([first[0] + head[0] * STEP_M * i, first[1] + head[1] * STEP_M * i]);
  line.push(...pts);
  for (let i = 1; i <= n; i++) line.push([last[0] + tail[0] * STEP_M * i, last[1] + tail[1] * STEP_M * i]);
  const profile = [], holes = []; let s = 0;
  for (const q of line) {
    const prev = profile[profile.length - 1], step = prev ? Math.hypot(q[0] - prev.x, q[1] - prev.z) : 0;
    if (prev && step < 1e-6) continue;   // two lanes' centre lines share the point where they meet
    const y = road(q[0], q[1]);
    if (y === null) { holes.push({ x: q[0], z: q[1] }); continue; }
    s += step; profile.push({ x: q[0], z: q[1], s, y });
  }
  const grades = [];
  for (let i = 1; i < profile.length; i++) grades.push({ s: (profile[i].s + profile[i - 1].s) / 2, g: (profile[i].y - profile[i - 1].y) / (profile[i].s - profile[i - 1].s) });
  let maxGrade = 0; const kink = { change: 0, s0: 0, s1: 0 };
  for (let i = 0; i < grades.length; i++) {
    maxGrade = Math.max(maxGrade, Math.abs(grades[i].g));
    for (let j = i + 1; j < grades.length && grades[j].s - grades[i].s <= RULE.wheelbaseM; j++) {
      const c = Math.abs(grades[j].g - grades[i].g); if (c > kink.change) { kink.change = c; kink.s0 = grades[i].s; kink.s1 = grades[j].s; }
    }
  }
  // the seams: runs of steps whose grade differs from the step before, each run one seam
  const seams = []; let run = null;
  for (let i = 1; i < grades.length; i++) {
    if (Math.abs(grades[i].g - grades[i - 1].g) > 1e-3) { if (!run) run = { from: i - 1, to: i }; else run.to = i; }
    else if (run && grades[i].s - grades[run.to].s > 3 * STEP_M) { seams.push(run); run = null; }
  }
  if (run) seams.push(run);
  return { profile, grades, maxGrade, kink, breaks, holes,
    seams: seams.map((r) => ({ s: (grades[r.from].s + grades[r.to].s) / 2, before: grades[r.from].g, after: grades[r.to].g })) };
}

function checkTestpiece(scene) {
  const findings = [], say = (rule, message) => findings.push({ rule, message });
  const meshes = meshesOf(scene), byName = new Map(meshes.map((m) => [m.name, m]));
  const roads = meshes.filter((m) => classOf(m.name) === 'road'), walls = meshes.filter((m) => classOf(m.name) === 'wall');
  const pct = (g) => `${(g * 100).toFixed(2)}%`, m3 = (x) => `${x.toFixed(3)} m`;
  for (const m of meshes) if (classOf(m.name) === 'drawn') say('names', `mesh ${m.name} is neither a road (1ROAD_…) nor a wall (1WALL_…)`);
  const figures = { meshes: { road: roads.map((m) => m.name), wall: walls.map((m) => m.name) }, lanes: {}, routes: {} };

  // the frame: Y up, the ground at 0, the origin on the pad, every road triangle facing up
  const road = roads.flatMap(trisOf);
  let low = Infinity, down = 0;
  for (const m of meshes) for (let i = 1; i < m.positions.length; i += 3) low = Math.min(low, m.positions[i]);
  for (const t of road) if ((t[5] - t[2]) * (t[6] - t[0]) - (t[3] - t[0]) * (t[8] - t[2]) <= 0) down++;   // the normal's y: (b - a) × (c - a)
  figures.lowestM = low;
  if (low < -1e-6) say('frame', `the piece goes ${m3(-low)} below the ground (y = 0)`);
  if (down) say('frame', `${down} road triangle(s) do not face up (+Y)`);
  const pad = byName.get(PAD);
  if (!pad) say('names', `the pad (${PAD}) is missing`);
  else {
    let off = 0; for (let i = 1; i < pad.positions.length; i += 3) off = Math.max(off, Math.abs(pad.positions[i]));
    if (off > 1e-6) say('frame', `the pad is ${m3(off)} off the ground (y = 0)`);
    if (heightAt(trisOf(pad), 0, 0) === null) say('frame', 'the origin is not on the pad');
  }

  // the lanes and the routes
  for (const [route, parts] of Object.entries(ROUTES)) {
    const got = [];
    for (const p of parts) {
      const mesh = byName.get(p.mesh);
      if (!mesh) { say('names', `${p.mesh}, a part of the ${route}, is missing`); continue; }
      const lane = p.kind === 'arc' ? arcLane(mesh) : straightLane(mesh);
      if (!lane) { say('gap', `${p.mesh} cannot be read as a ${p.kind === 'arc' ? 'part of a turn about the origin' : 'straight lane with an uphill'}`); continue; }
      figures.lanes[p.mesh] = p.kind === 'arc' ? { kind: 'arc', laneM: lane.laneM, insideM: lane.insideM, centreM: lane.rc, turnDeg: lane.turnDeg, insideGrade: lane.insideGrade, outsideGrade: lane.outsideGrade } : { kind: 'straight', laneM: lane.laneM, u: lane.u, s0: lane.s0, s1: lane.s1, lengthM: lane.s1 - lane.s0 };
      if (!(lane.laneM >= RULE.laneM)) say('lane', `${p.mesh} is ${m3(lane.laneM)} wide at its narrowest, under ${RULE.laneM} m`);
      if (p.kind === 'arc' && !(lane.insideM >= RULE.insideRadiusM)) say('radius', `${p.mesh}'s inside edge comes within ${m3(lane.insideM)} of the axis, under ${RULE.insideRadiusM} m`);
      got.push({ mesh: p.mesh, lane });
    }
    if (got.length !== parts.length) continue;
    const r = walkRoute(got, surfaceOf(road));
    figures.routes[route] = { lengthM: r.profile.length ? r.profile[r.profile.length - 1].s : 0, riseM: r.profile.length ? r.profile[r.profile.length - 1].y - r.profile[0].y : 0, maxGrade: r.maxGrade, kink: r.kink, seams: r.seams, profile: r.profile };
    for (const b of r.breaks) say('gap', `the ${route}'s centre line breaks by ${m3(b.m)} where ${b.before} begins`);
    if (r.holes.length) say('gap', `the ${route}'s centre line has no road under it at ${r.holes.length} point(s), the first at x ${r.holes[0].x.toFixed(2)}, z ${r.holes[0].z.toFixed(2)}`);
    if (r.maxGrade > RULE.gradeMax + GRADE_SLACK) say('grade', `the ${route}'s centre line reaches ${pct(r.maxGrade)}, over ${pct(RULE.gradeMax)}`);
    if (r.kink.change > RULE.kinkMax + GRADE_SLACK) say('transition', `the ${route}'s grade changes by ${pct(r.kink.change)} within one wheelbase (${RULE.wheelbaseM} m), between ${r.kink.s0.toFixed(1)} and ${r.kink.s1.toFixed(1)} m along it, over ${pct(RULE.kinkMax)}`);
  }

  // the gaps: every open edge of the road, point by point, lies on another road surface or has a wall on it
  const { tris, edges } = openEdges(roads), wall = walls.flatMap(trisOf);
  const open = new Map(); let openM = 0, edgeM = 0;
  for (const e of edges) {
    const L = Math.hypot(e.q[0] - e.p[0], e.q[1] - e.p[1], e.q[2] - e.p[2]), n = Math.max(1, Math.ceil(L / EDGE_STEP_M));
    edgeM += L;
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n, p = [e.p[0] + (e.q[0] - e.p[0]) * k, e.p[1] + (e.q[1] - e.p[1]) * k, e.p[2] + (e.q[2] - e.p[2]) * k];
      let held = wall.some((t) => near(p, t));
      for (let t = 0; t < tris.length && !held; t++) held = t !== e.tri && near(p, tris[t]);
      if (!held) { openM += L / n; if (!open.has(e.mesh)) open.set(e.mesh, p); }
    }
  }
  figures.edges = { openEdgeM: edgeM, unguardedM: openM };
  for (const [name, p] of open) say('gap', `${name} has an open edge with no road and no wall on it, at x ${p[0].toFixed(2)}, y ${p[1].toFixed(2)}, z ${p[2].toFixed(2)}`);
  return { findings, figures };
}

// ── the room under the car ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// The car as the piece meets it: four wheels as points at the wheelbase and track, a plane through where they stand, and the surface's height above
// that plane under a footprint. `box` is the car's underbody collider, `body` the whole car as drawn.
const CAR = Object.freeze({ wheelbaseM: 3.43, trackM: 1.8, box: { lengthM: 3.0, widthM: 2.0 }, body: { lengthM: 5.60, widthM: 2.36 } });

/** The surface's most height above (+) the wheels' plane under each footprint, the car's middle at profile distance s, turned `yawDeg` off the route.
 *  `road` is the whole road's surface (surfaceOf). Null where a wheel has no road under it. */
function carOver(route, road, s, yawDeg = 0) {
  const P = route.profile; let i = 1; while (i < P.length - 1 && P[i].s < s) i++;
  const a = P[i - 1], b = P[i], k = (s - a.s) / (b.s - a.s), cx = a.x + (b.x - a.x) * k, cz = a.z + (b.z - a.z) * k, L = Math.hypot(b.x - a.x, b.z - a.z);
  const yaw = yawDeg * Math.PI / 180, tx = (b.x - a.x) / L, tz = (b.z - a.z) / L;
  const f = [tx * Math.cos(yaw) - tz * Math.sin(yaw), tx * Math.sin(yaw) + tz * Math.cos(yaw)], l = [-f[1], f[0]];
  const at = (lon, lat) => { const x = cx + f[0] * lon + l[0] * lat, z = cz + f[1] * lon + l[1] * lat; return { lon, lat, y: road(x, z) }; };
  let cos = 1, plane = null;
  for (let pass = 0; pass < 2; pass++) {   // the wheels stand a wheelbase apart ALONG the slope: the second pass shortens their plan distance by it
    const w = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([p, q]) => at(p * CAR.wheelbaseM / 2 * cos, q * CAR.trackM / 2));
    if (w.some((q) => q.y === null)) return null;
    // least squares y = A·lon + B·lat + C through the four (the wheels are symmetric about the middle, so the three decouple)
    const A = w.reduce((t, q) => t + q.y * q.lon, 0) / w.reduce((t, q) => t + q.lon * q.lon, 0), B = w.reduce((t, q) => t + q.y * q.lat, 0) / w.reduce((t, q) => t + q.lat * q.lat, 0), C = w.reduce((t, q) => t + q.y, 0) / 4;
    plane = { A, B, C }; cos = 1 / Math.hypot(1, A);
  }
  const tilt = 1 / Math.hypot(1, plane.A, plane.B), out = {};
  for (const [name, fp] of [['box', CAR.box], ['body', CAR.body]]) {
    let most = -Infinity;
    const nl = Math.round(fp.lengthM / 0.2), nw = Math.round(fp.widthM / 0.2);
    for (let p = 0; p <= nl; p++) for (let q = 0; q <= nw; q++) {
      const g = at((-fp.lengthM / 2 + fp.lengthM * p / nl) * cos, -fp.widthM / 2 + fp.widthM * q / nw);
      if (g.y === null) continue;   // past the road's edge: nothing rises there
      most = Math.max(most, (g.y - (plane.A * g.lon + plane.B * g.lat + plane.C)) * tilt);
    }
    out[name] = most;
  }
  return out;
}

/** For every seam of every route: the most the surface rises toward the car as it passes over the seam, for each footprint. Metres; negative falls away. */
function clearance(scene, { yaws = { ramp: [0], helix: [0, 30, 60] } } = {}) {
  const { figures } = checkTestpiece(scene), road = surfaceOf(meshesOf(scene).filter((m) => classOf(m.name) === 'road').flatMap(trisOf)), rows = [];
  const reach = CAR.body.lengthM / 2 + 0.5;   // the car's middle from half a car before the seam to half a car past it
  for (const [name, route] of Object.entries(figures.routes)) for (const seam of route.seams) for (const yaw of yaws[name] || [0]) {
    const row = { route: name, s: seam.s, before: seam.before, after: seam.after, kind: seam.after < seam.before ? 'crest' : 'dip', yawDeg: yaw, box: -Infinity, body: -Infinity };
    for (let s = Math.max(0.01, seam.s - reach); s <= Math.min(route.lengthM - 0.01, seam.s + reach); s += 0.05) {
      const c = carOver(route, road, s, yaw); if (!c) continue;
      row.box = Math.max(row.box, c.box); row.body = Math.max(row.body, c.body);
    }
    rows.push(row);
  }
  return rows;
}

module.exports = { checkTestpiece, clearance, carOver, heightAt, surfaceOf, trisOf, classOf, meshesOf, RULE, ROUTES, CAR, GRADE_SLACK };
