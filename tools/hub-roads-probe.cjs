// hub-roads-probe.cjs (work in progress): node tools/hub-roads-probe.cjs. One turn of the hub's spiral through src/geom's own path and mesh code:
// does it fold, does it climb one floor, and how fast does the grade change within a wheelbase?
// Read so far (centre line 16.2 m, lane 6.9 m, one floor 7.85 m, ends 3.6 m): 0 folds, least margin 0.787, grade 7.995%, inside edge 10.16%.
// Ends as one smooth curve (kind 'one') change the grade 3.73% in a 3.43 m wheelbase, half-grade ends 4.00%, for the same height. The smooth curve is
// the choice; it runs 1.8 m past the turn at each end.
// NEXT, not laid yet: the S-bend from the loop to the spiral's foot (two 8 m centre-line radii by sums, ring of cars at 30 m and at the radii for 14 and 18
// cars); the landing on to the roof; then roads.js, the flat junctions sharing their edge vertices with the ribbons.
'use strict';
const R = '../src/geom/';
const { buildPath } = require(R + 'path.js');
const { buildMesh } = require(R + 'mesh.js');
const LANE = 6.9, FLOOR = 7.85, WB = 3.43;
const prof = (w) => ({ font: 'flat', u: [-w / 2, 0, w / 2], psi: [0, 0, 0], material: 'ROAD' });

// grade changes are [plan centre along the turn, from, to, plan length]; between them the grade holds. A curve inside the turn is cut into short
// pieces, because k runs straight between a piece's ends while a circle in plan needs k = cos(pitch) / rc
function segs(rc, g, e, c, kind) {
  const turn = 2 * Math.PI * rc, G = Math.atan(g), H = Math.atan(g / 2);
  const ch = kind === 'half'
    ? [[0, 0, H, c], [e, H, G, c], [turn - e, G, H, c], [turn, H, 0, c]]
    : [[e / 2, 0, G, 2 * e], [turn - e / 2, G, 0, 2 * e]];
  const out = []; let x = -8, id = 0;
  const push = (plan, a, b) => {
    const cosAvg = Math.abs(b - a) < 1e-12 ? Math.cos(a) : (Math.sin(b) - Math.sin(a)) / (b - a), length = plan / cosAvg;
    out.push({ id: 's' + id++, kind: 'road', length, k0: Math.cos(a) / rc, k1: Math.cos(b) / rc, kp0: (b - a) / length, kp1: (b - a) / length, profile: prof(LANE) });
  };
  for (const [at, a, b, len] of ch) {
    push(at - len / 2 - x, a, a); const n = 8;
    for (let i = 0; i < n; i++) push(len / n, a + (b - a) * i / n, a + (b - a) * (i + 1) / n);
    x = at + len / 2;
  }
  push(turn + 8 - x, 0, 0);
  return out;
}
const riseOf = (...a) => { const s = buildPath(segs(...a), { step: 0.25 }).samples; return s[s.length - 1].pos[1] - s[0].pos[1]; };
function solve(rc, e, c, kind) { let lo = 0.03, hi = 0.2; for (let i = 0; i < 45; i++) { const m = (lo + hi) / 2; riseOf(rc, m, e, c, kind) < FLOOR ? lo = m : hi = m; } return (lo + hi) / 2; }
const p = (x) => (100 * x).toFixed(4) + '%';
if (require.main === module) {
  for (const [rc, e, c, kind] of [[16.2, 3.6, 1, 'half'], [16.2, 3.6, 1, 'one'], [16.2, 4.0, 1, 'half']]) {
    const g = solve(rc, e, c, kind), S = segs(rc, g, e, c, kind), path = buildPath(S, { step: 0.25 }), sm = path.samples;
    const m = buildMesh(path, S, { chordErr: 0.001, maxAcross: 0.9 });
    let least = Infinity, drift = 0; const x0 = sm[0].pos;
    // centre of the turn from the first sample: L is the left of the direction of travel, and the turn is to the left
    const C = [x0[0] + sm[0].L[0] * rc, x0[2] + sm[0].L[2] * rc];
    for (const q of sm) { least = Math.min(least, 1 - (q.kvec[0] * q.L[0] + q.kvec[1] * q.L[1] + q.kvec[2] * q.L[2]) * LANE / 2); drift = Math.max(drift, Math.abs(Math.hypot(q.pos[0] - C[0], q.pos[2] - C[1]) - rc)); }
    const y = [], st = []; let run = 0; sm.forEach((q, i) => { if (i) run += Math.hypot(q.pos[0] - sm[i - 1].pos[0], q.pos[2] - sm[i - 1].pos[2]); st.push(run); y.push(Math.tan(Math.asin(q.T[1]))); });
    let ch = 0, gm = 0; for (let i = 0; i < st.length; i++) { gm = Math.max(gm, y[i]); for (let j = i; j < st.length && st[j] - st[i] <= WB; j++) ch = Math.max(ch, Math.abs(y[j] - y[i])); }
    const folds = (m.report && m.report.folds) || m.folds;
    console.log(JSON.stringify({ rc, end: e, kind, grade: p(g), maxGrade: p(gm), changePerWheelbase: p(ch), insideEdgeGrade: p(g * rc / (rc - LANE / 2)), folds: folds && folds.length, leastMargin: least.toFixed(4), planDriftMm: (drift * 1000).toFixed(4), rise: riseOf(rc, g, e, c, kind).toFixed(6), stations: sm.length, meshKeys: Object.keys(m) }));
  }
}
module.exports = { segs, solve };
