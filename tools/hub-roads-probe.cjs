// hub-roads-probe.cjs: node tools/hub-roads-probe.cjs [N ...]. The hub's drive (off the loop, the S-bend, the spiral, the landing) laid through the
// builder's own path and mesh code, from hub/sizes.js: does it fold, where does it end, how steep is it? app/test/hub-roads.test.js reads the same lay.
'use strict';
const path = require('path'), { pathToFileURL } = require('url');
const { buildPath } = require('../src/geom/path.js');
const { buildMesh } = require('../src/geom/mesh.js');

/** The drive's centre line as the builder's segments: { segs, start: [x, z], heading } from the loop's centre line to its end, on the roof's lane. */
function segments(S) {
  const W = S.spiral.width, prof = { font: 'flat', u: [-W / 2, 0, W / 2], psi: [0, 0, 0], material: 'ROAD' }, segs = [], rc = S.spiral.rc;
  const push = (length, k0, k1 = k0, kp = 0) => segs.push({ id: 's' + segs.length, kind: 'road', length, k0, k1, kp0: kp, kp1: kp, profile: prof });
  const [off, straight, on] = S.wayIn.path, arcLen = (a) => a.r * Math.abs(a.a1 - a.a0);
  // seen from above with x to the right and z down, the drive turns the way the angle grows, which is a turn to the RIGHT in the builder's frame (+k is left)
  push(arcLen(off), -1 / off.r); push(Math.hypot(straight.x1 - straight.x0, straight.z1 - straight.z0), 0); push(arcLen(on), 1 / on.r);
  const s0 = (S.wayIn.footA - S.spiral.a0) * rc, s1 = (S.spiral.landing.a - S.spiral.a0) * rc, turn = S.spiral.turn, y = S.spiral.y;
  const g = (s) => Math.atan((y(s + 1e-5) - y(s - 1e-5)) / 2e-5), { before: b, after: c } = S.spiral;
  const cuts = [s0, -b, ...Array.from({ length: 16 }, (_, i) => -b + (b + c) * (i + 1) / 16), ...Array.from({ length: 17 }, (_, i) => turn - c + (b + c) * i / 16), s1];
  for (let i = 0; i + 1 < cuts.length; i++) { const p = g(cuts[i]), q = g(cuts[i + 1]), plan = cuts[i + 1] - cuts[i]; if (plan < 1e-9) continue;
    const L = plan / (Math.abs(q - p) < 1e-9 ? Math.cos(p) : (Math.sin(q) - Math.sin(p)) / (q - p)); push(L, -Math.cos(p) / rc, -Math.cos(q) / rc, (q - p) / L); }
  const l = S.spiral.landing.path[0]; push(arcLen(l), -1 / l.r);
  const a = off.a0, start = [off.x + off.r * Math.cos(a), off.z + off.r * Math.sin(a)];
  return { segs, start, heading: a + Math.PI / 2 };
}
/** The same drive laid: the path's samples in the hub's own axes, the mesh's fold list, the least fold margin. */
function lay(S) {
  const { segs, start, heading } = segments(S), P = buildPath(segs, { step: 0.25 }), m = buildMesh(P, segs, { chordErr: 0.001, maxAcross: 0.9 });
  // the builder starts at the origin going +z with left = +x: turned so +z lies along the heading and right lies the way the angle grows
  const f = [Math.cos(heading), Math.sin(heading)], o = P.samples[0].pos, right = [-f[1], f[0]];
  const at = P.samples.map((q) => { const F = q.pos[2] - o[2], R = -(q.pos[0] - o[0]); return [start[0] + f[0] * F + right[0] * R, q.pos[1] - o[1], start[1] + f[1] * F + right[1] * R]; });
  let margin = Infinity; const h = S.spiral.width / 2;
  for (const q of P.samples) { const c = q.kvec[0] * q.L[0] + q.kvec[1] * q.L[1] + q.kvec[2] * q.L[2]; margin = Math.min(margin, 1 - Math.abs(c) * h); }
  return { at, folds: m.folds, margin, grade: Math.max(...P.samples.map((q) => Math.tan(Math.asin(q.T[1])))) };
}
if (require.main === module) import(pathToFileURL(path.join(__dirname, '../app/home/world/hub/sizes.js'))).then(({ hubSizes }) => {
  for (const N of (process.argv.slice(2).length ? process.argv.slice(2).map(Number) : [1, 2, 7, 14, 18, 24, 40])) {
    const S = hubSizes(N), r = lay(S), e = r.at[r.at.length - 1], l = S.spiral.landing, [x1, z1] = l.point(Math.PI, 0);
    console.log(`N ${N}: folds ${r.folds.length}, least margin ${r.margin.toFixed(3)}, steepest ${(100 * r.grade).toFixed(3)} %, ends ${(1000 * Math.hypot(e[0] - x1, e[2] - z1)).toFixed(2)} mm off in plan, ${(1000 * (e[1] - S.deckY)).toFixed(2)} mm in height, ${r.at.length} stations`);
  }
});
module.exports = { segments, lay };
