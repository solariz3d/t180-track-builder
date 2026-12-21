// report.js: node blender/drivetest/report.js [file.glb]
// The builder-laid test piece as measured, from the exported mesh (default: the committed fixture) after the game's own flattening, by the hand-made
// piece's own reader (blender/testpiece/measure.js), so the two pieces can be set side by side line for line (node blender/testpiece/clearance.js prints
// the other). Then what the hand-made piece has no counterpart for: each transition read back, the centre line against the mesh's rows with the grade
// read both ways (reads.js), the mesher's fold margin, and two other layings of the same piece built in memory and read the same way:
//   · at the builder's DEFAULT mesh settings (drivepiece.js LANE_MESH says what the fixture changes and why);
//   · with each transition as ONE curve from the flat to the full grade (two 4 m curves end to end, 8 m, with no half-grade stretch between).
// The fold margin and the segment lengths are the build's own figures (said where printed); everything else is read from a .glb.
'use strict';
const fs = require('fs'), path = require('path');
const { sceneFromGlb } = require('../testpiece/glbscene.js');
const { flattenForAc } = require('../../src/export/acready.js');
const { checkTestpiece, clearance, CAR, RULE } = require('../testpiece/measure.js');
const { buildDrivepiece, toGlbBytes } = require('./drivepiece.js');
const { chordGrade, rowsAcross, stretches } = require('./reads.js');

const pct = (g, d = 4) => `${(g * 100).toFixed(d)}%`, mm = (x) => (Number.isFinite(x) ? `${x > 0 ? '+' : ''}${(x * 1000).toFixed(0)}` : 'n/a').padStart(5);
const flatOf = (bytes) => flattenForAc(sceneFromGlb(bytes));
const meshOf = (scene, name) => { const m = scene.root.children.find((n) => n.name === name); if (!m) throw new Error(`report: the piece has no mesh ${name}`); return m; };

/** The widest angle between two neighbouring rows of the turn, in degrees: the rows' own angles about the axis, read from the vertices of its inside edge. */
function rowAngleDeg(mesh) {
  const P = mesh.positions; let rIn = Infinity;
  for (let i = 0; i < P.length; i += 3) rIn = Math.min(rIn, Math.hypot(P[i], P[i + 2]));
  const angles = new Set();
  for (let i = 0; i < P.length; i += 3) if (Math.hypot(P[i], P[i + 2]) < rIn + 1e-3) angles.add(Math.round(Math.atan2(P[i + 2], P[i]) * 1e7) / 1e7);
  const a = [...angles].sort((x, y) => x - y); let most = 0;
  for (let i = 1; i < a.length; i++) most = Math.max(most, a[i] - a[i - 1]);
  return { rows: a.length, mostDeg: most * 180 / Math.PI };
}

function printPiece(label, scene, { table = true } = {}) {
  const { findings, figures } = checkTestpiece(scene);
  console.log(label);
  console.log(`  meshes: ${figures.meshes.road.length} road, ${figures.meshes.wall.length} wall; lowest point ${figures.lowestM.toFixed(4)} m`);
  for (const [name, l] of Object.entries(figures.lanes)) {
    console.log(l.kind === 'arc'
      ? `  ${name}: a ${l.turnDeg.toFixed(2)}° turn, inside radius ${l.insideM.toFixed(4)} m, lane ${l.laneM.toFixed(4)} m, centre line at ${l.centreM.toFixed(4)} m; the grade along the inside edge ${pct(l.insideGrade, 2)}, along the outside ${pct(l.outsideGrade, 2)}`
      : `  ${name}: ${l.lengthM.toFixed(3)} m long, lane ${l.laneM.toFixed(4)} m`);
  }
  for (const [name, r] of Object.entries(figures.routes)) {
    console.log(`  ${name}: rises ${r.riseM.toFixed(4)} m; centre-line grade at most ${pct(r.maxGrade)} over short steps, ${pct(chordGrade(r.profile, 1).max)} over 1 m chords; the most the grade changes within one wheelbase ${pct(r.kink.change)}`);
    console.log(`    ${r.seams.length} grade change(s) at ${r.seams.map((s) => `${s.s.toFixed(2)} m (${pct(s.before, 1)} > ${pct(s.after, 1)})`).join(', ')}`);
    console.log(`    held grades: ${stretches(r, [RULE.kinkMax, RULE.gradeMax]).map((s) => `${pct(s.grade, 0)} from ${s.fromM.toFixed(2)} to ${s.toM.toFixed(2)} m (${s.lengthM.toFixed(2)} m)`).join(', ') || 'none'}`);
  }
  const helix = meshOf(scene, '1ROAD_helix'), across = rowsAcross(helix), along = rowAngleDeg(helix);
  console.log(`  the helix's rows: ${across.radii.length} across (${across.radii.length - 1} quads) at radii ${across.radii.map((r) => r.toFixed(3)).join(', ')} m; the centre line at ${across.centreM.toFixed(4)} m is ${across.offM < 1e-4 ? 'a vertex row' : `inside a quad, ${across.offM.toFixed(3)} m from the nearest row`}; ${along.rows} rows round the turn, at most ${along.mostDeg.toFixed(2)}° apart`);
  console.log(`  open road edges ${figures.edges.openEdgeM.toFixed(1)} m, of which with no road and no wall on them ${figures.edges.unguardedM.toFixed(2)} m`);
  console.log(findings.length ? `  FINDINGS: ${findings.map((f) => `[${f.rule}] ${f.message}`).join('; ')}` : '  findings: none');
  const rows = clearance(scene);
  if (table) {
    console.log('  route  seam at   grade          kind   drift  box rise  body rise   (mm; rise + is toward the car)');
    for (const r of rows) console.log(`  ${r.route.padEnd(6)} ${r.s.toFixed(1).padStart(5)} m  ${pct(r.before, 1).padStart(6)} >${pct(r.after, 1).padStart(6)}  ${r.kind.padEnd(5)}  ${String(r.yawDeg).padStart(3)}°    ${mm(r.box)}      ${mm(r.body)}`);
  }
  for (const route of Object.keys(figures.routes)) {
    const mine = rows.filter((r) => r.route === route), box = mine.reduce((a, r) => (r.box > a.box ? r : a), mine[0]), body = mine.reduce((a, r) => (r.body > a.body ? r : a), mine[0]);
    if (box) console.log(`  ${route}: most rise under the box ${(box.box * 1000).toFixed(0)} mm (at ${box.s.toFixed(1)} m, ${box.kind}, ${box.yawDeg}° drift); under the body ${(body.body * 1000).toFixed(0)} mm (at ${body.s.toFixed(1)} m, ${body.kind}, ${body.yawDeg}° drift)`);
  }
  console.log('');
}

const file = process.argv[2] || path.join(__dirname, '..', '..', 'test', 'fixtures', 'blender_drivetest', 'drivetest.glb');
const bytes = fs.readFileSync(file);
console.log(`car: wheelbase ${CAR.wheelbaseM} m, track ${CAR.trackM} m; box ${CAR.box.widthM} × ${CAR.box.lengthM} m; body ${CAR.body.widthM} × ${CAR.body.lengthM} m`);
console.log('');
printPiece(`THE FILE: ${file} (${bytes.length} bytes)`, flatOf(bytes));

const built = buildDrivepiece(), d = built.design;
console.log('THE BUILD\'S OWN FIGURES (from buildPath and buildMesh as the piece is laid, not from a file)');
console.log(`  a fresh build is ${toGlbBytes(built.scene).equals(bytes) ? 'the same bytes as the file' : 'NOT the file\'s bytes'}`);
console.log(`  folds reported by the mesher: ${built.folds.length}`);
console.log(`  the least fold margin of each part (1 − curvature · offset; 0 or less is a fold): ${Object.entries(built.margins).map(([id, m]) => `${id} ${m.margin.toFixed(4)}${m.margin < 1 ? ` (at u ${m.u.toFixed(4)} m, + is the left, the turn's inside)` : ''}`).join(', ')}`);
console.log(`  each grade change is a ${d.roundM} m curve (${d.curvePlanM.map((x) => x.toFixed(4)).join(' and ')} m in plan); the half grade is held ${d.halfStretchPlanM.toFixed(4)} m in plan, the full grade ${d.fullStretchPlanM.toFixed(4)} m on the ramp and ${d.arcPlanM.toFixed(4)} m round the turn`);
console.log(`  mesh settings for the lanes: ${JSON.stringify(d.laneMesh)}; stations offered every ${d.stepM} m; the turn's end rows snapped by at most ${(d.snapM * 1e6).toFixed(3)} µm`);
console.log('');

printPiece('THE SAME PIECE AT THE BUILDER\'S DEFAULT MESH SETTINGS (chord error 0.02 m, a vertex every 1 m across), built in memory', flatOf(toGlbBytes(buildDrivepiece({ lane: {} }).scene)), { table: false });
printPiece('THE SAME PIECE WITH EACH TRANSITION AS ONE CURVE FROM THE FLAT TO THE FULL GRADE (two 4 m curves end to end, no half-grade stretch), built in memory', flatOf(toGlbBytes(buildDrivepiece({ roundM: 3.99 }).scene)), { table: false });
