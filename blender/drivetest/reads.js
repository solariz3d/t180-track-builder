// reads.js: three reads of the exported piece that blender/testpiece/measure.js does not make, each from the mesh and never from the script's numbers.
//   chordGrade(profile, chordM)   -> { max, at }       the steepest grade between two points of a walked centre line `chordM` apart along it
//   rowsAcross(mesh)              -> { radii, centreM, nearestM, offM }   a turn's vertex rows by their radius about the axis (rows nearer than 1 mm are one), and how far the centre line is from one
//   stretches(route, levels)      -> [{ grade, fromM, toM, lengthM }]     the runs of a route's walked centre line that hold one of the given grades
//
// WHY A CHORD. measure.js reads the grade over 5 to 10 cm steps of the centre line. Across a turn, the surface between two rows is flat triangles, and a
// triangle carries the grade of the row its long edge lies on: read on a vertex row that is the row's own grade, read inside a quad it is the grade of
// the neighbouring row, a different radius. Over a metre the triangles average out. So the step read is honest only where the centre line is a vertex
// row; rowsAcross says whether it is, and chordGrade is the read that does not depend on it.
'use strict';

/** The steepest rise over run between two points of the profile ([{ s, y }], ascending s) at least `chordM` apart, each start paired with the first point that far on. */
function chordGrade(profile, chordM = 1) {
  if (!Array.isArray(profile) || profile.length < 2) throw new Error('chordGrade: needs a walked centre line of at least two points');
  if (!(chordM > 0)) throw new Error(`chordGrade: the chord must be a positive length, got ${chordM}`);
  let max = 0, at = null, j = 0;
  for (let i = 0; i < profile.length; i++) {
    while (j < profile.length && profile[j].s - profile[i].s < chordM) j++;
    if (j >= profile.length) break;
    const g = Math.abs(profile[j].y - profile[i].y) / (profile[j].s - profile[i].s);
    if (g > max) { max = g; at = profile[i].s; }
  }
  if (at === null) throw new Error(`chordGrade: the centre line is shorter than the ${chordM} m chord`);
  return { max, at };
}

/** A turn about the origin's vertical axis: the radii its vertices stand at (to 0.1 mm), the centre line's (midway between the least and the most), and the nearest row to it. */
function rowsAcross(mesh) {
  const P = mesh.positions, seen = new Map();
  for (let i = 0; i < P.length; i += 3) { const r = Math.hypot(P[i], P[i + 2]); seen.set(Math.round(r * 1e6), r); }
  const radii = [];   // one radius a row: the vertices of a row stand within float32's last place of each other, rows stand decimetres apart
  for (const r of [...seen.values()].sort((a, b) => a - b)) if (!radii.length || r - radii[radii.length - 1] > 1e-3) radii.push(r);
  if (radii.length < 2) throw new Error(`rowsAcross: ${mesh.name} has ${radii.length} row(s) across; a turn needs two`);
  const centreM = (radii[0] + radii[radii.length - 1]) / 2, nearestM = radii.reduce((a, r) => (Math.abs(r - centreM) < Math.abs(a - centreM) ? r : a), radii[0]);
  return { radii, centreM, nearestM, offM: Math.abs(nearestM - centreM) };
}

/** The runs of a route's walked centre line whose step grade stays within `tol` of one of `levels`: where each starts and ends along the line, and its length. */
function stretches(route, levels, tol = 1e-4) {
  const P = route.profile, out = []; let run = null;
  for (let i = 1; i < P.length; i++) {
    const g = (P[i].y - P[i - 1].y) / (P[i].s - P[i - 1].s), level = levels.find((l) => Math.abs(g - l) <= tol);
    if (run && level === run.grade) { run.toM = P[i].s; continue; }
    if (run) { out.push(run); run = null; }
    if (level !== undefined) run = { grade: level, fromM: P[i - 1].s, toM: P[i].s };
  }
  if (run) out.push(run);
  return out.map((r) => ({ ...r, lengthM: r.toM - r.fromM }));
}

module.exports = { chordGrade, rowsAcross, stretches };
