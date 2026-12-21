// blender_drivetest_geometry.test.js: node --test test/blender_drivetest_geometry.test.js   (no Blender and no game: the piece is laid in node)
// THE DRIVABLE TEST PIECE, LAID BY THE BUILDER'S OWN GEOMETRY (blender/drivetest/drivepiece.js -> test/fixtures/blender_drivetest/drivetest.glb): the
// piece blender/testpiece models by hand, here as src/geom segments through buildPath and buildMesh. The first 36 rows are the hand-made piece's own
// (test/blender_testpiece_geometry.test.js), read by the same blender/testpiece/measure.js with the same limits, on this fixture; one of them takes a
// different triangle away (it says why). The rows after them are what only a piece laid in node can be asked: that the committed file is what the
// geometry lays today, that the mesher folds nowhere, where the centre line lies against the mesh's rows, and the game's track folder.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { readGlb } = require('./glb_read.js');
const { readKn5 } = require('../tools/kn5.cjs');
const { validateScene } = require('../src/export/scene.js');
const { flattenForAc, ensureDiffuse } = require('../src/export/acready.js');
const { writeKn5 } = require('../src/export/kn5write.js');
const { sceneFromGlb } = require('../blender/testpiece/glbscene.js');
const { checkTestpiece, classOf, meshesOf, surfaceOf, trisOf, RULE, GRADE_SLACK } = require('../blender/testpiece/measure.js');
const { buildDrivepiece, toGlbBytes } = require('../blender/drivetest/drivepiece.js');
const { writeAcFolder, KN5 } = require('../blender/drivetest/build_drivetest.js');
const { chordGrade, rowsAcross } = require('../blender/drivetest/reads.js');

const FIXTURE = path.join(__dirname, 'fixtures', 'blender_drivetest', 'drivetest.glb');
const bytes = fs.readFileSync(FIXTURE);
const flat = flattenForAc(sceneFromGlb(bytes));
const { findings, figures } = checkTestpiece(flat);
const rulesOf = (scene) => [...new Set(checkTestpiece(scene).findings.map((f) => f.rule))].sort();
const said = (rule) => findings.filter((f) => f.rule === rule).map((f) => f.message);

/** A copy of the flat scene with the named mesh changed: `fn(mesh)` returns the fields to replace (its positions are a fresh copy to write into). */
function changed(name, fn) {
  const children = flat.root.children.map((n) => (n.name === name ? { ...n, ...fn({ ...n, positions: Float32Array.from(n.positions) }) } : n));
  assert.ok(children.some((n, i) => n !== flat.root.children[i]), `the fixture has no mesh ${name} to change`);
  return { ...flat, root: { ...flat.root, children } };
}
/** `changed` over several meshes in turn. */
const changedAll = (names, fn) => names.reduce((scene, name) => {
  const children = scene.root.children.map((n) => (n.name === name ? { ...n, ...fn({ ...n, positions: Float32Array.from(n.positions) }) } : n));
  return { ...scene, root: { ...scene.root, children } };
}, flat);

// ── the file ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('the fixture is a glTF binary the strict reader accepts', () => {
  assert.doesNotThrow(() => readGlb(bytes));
});

test('the fixture stays small: under 256 KB', () => {
  assert.ok(bytes.length < 256 * 1024, `${bytes.length} bytes`);
});

test('the scene read from the fixture is one the kn5 writer takes', () => {
  assert.doesNotThrow(() => validateScene(sceneFromGlb(bytes)));
});

test('the two readers agree on every mesh: the same names and the same positions', () => {
  const g = readGlb(bytes), strict = new Map();
  for (const n of g.nodes) if (n.mesh !== undefined) strict.set(n.name, Array.from(g.accessor(g.meshes[n.mesh].primitives[0].attributes.POSITION)));
  const ours = new Map(meshesOf(flat).map((m) => [m.name, Array.from(m.positions)]));
  assert.deepEqual(ours, strict);
});

test('every mesh is a road or a wall by the game\'s prefix, and none is neither', () => {
  assert.deepEqual(meshesOf(flat).map((m) => classOf(m.name)).filter((c) => c === 'drawn'), []);
});

test('the piece has its five road surfaces and both lanes\' parts', () => {
  assert.deepEqual([...figures.meshes.road].sort(), ['1ROAD_helix', '1ROAD_helix_deck', '1ROAD_helix_entry', '1ROAD_helix_exit', '1ROAD_pad', '1ROAD_ramp', '1ROAD_ramp_deck']);
});

test('the kn5 written from the flattened fixture reads back with the same names and the same vertices', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't180b-drivetest-')), file = path.join(dir, 'drivetest.kn5');
  let back;
  try { fs.writeFileSync(file, writeKn5(ensureDiffuse(flat))); back = readKn5(file); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  const plain = (P) => Array.from(P, (v) => v + 0);   // the kn5 reader's matrix product turns a -0 into 0; the two are one place
  assert.deepEqual(back.meshes.map((m) => [m.name, plain(m.pos)]), meshesOf(flat).map((m) => [m.name, plain(m.positions)]));
});

// ── the rule, on the fixture ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('the fixture breaks no rule', () => {
  assert.deepEqual(findings, []);
});

test('the ramp\'s centre line is at most 12%', () => {
  assert.ok(figures.routes.ramp.maxGrade <= RULE.gradeMax + GRADE_SLACK, `${figures.routes.ramp.maxGrade}`);
});

test('the ramp\'s centre line does reach 12%: the piece tests the limit, not something gentler', () => {
  assert.ok(figures.routes.ramp.maxGrade > RULE.gradeMax - GRADE_SLACK, `${figures.routes.ramp.maxGrade}`);
});

test('the helix\'s centre line is at most 12%', () => {
  assert.ok(figures.routes.helix.maxGrade <= RULE.gradeMax + GRADE_SLACK, `${figures.routes.helix.maxGrade}`);
});

test('the helix\'s centre line does reach 12%', () => {
  assert.ok(figures.routes.helix.maxGrade > RULE.gradeMax - GRADE_SLACK, `${figures.routes.helix.maxGrade}`);
});

test('no grade changes by more than 6% within one wheelbase, on either route', () => {
  assert.deepEqual(said('transition'), []);
});

test('each route has four seams: the flat to a transition, to the grade, to a transition, to the flat', () => {
  assert.deepEqual([figures.routes.ramp.seams.length, figures.routes.helix.seams.length], [4, 4]);
});

test('the helix\'s inside radius is at least 5.5 m, at the middles of its edges too', () => {
  assert.ok(figures.lanes['1ROAD_helix'].insideM >= RULE.insideRadiusM, `${figures.lanes['1ROAD_helix'].insideM}`);
});

test('the helix is a quarter turn', () => {
  assert.ok(Math.abs(figures.lanes['1ROAD_helix'].turnDeg - 90) < 1e-3, `${figures.lanes['1ROAD_helix'].turnDeg}`);
});

test('every lane is at least 6.9 m wide at its narrowest', () => {
  const narrow = Object.entries(figures.lanes).filter(([, l]) => !(l.laneM >= RULE.laneM)).map(([name, l]) => `${name} ${l.laneM}`);
  assert.deepEqual(narrow, []);
});

test('no road surface has a gap: every open edge lies on another road surface or has a wall on it', () => {
  assert.equal(figures.edges.unguardedM, 0);
});

test('the frame is Y up with the ground at 0: nothing goes below it', () => {
  assert.ok(figures.lowestM >= -1e-6, `${figures.lowestM}`);
});

// ── the rule, shown to fail ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const RAMP = figures.lanes['1ROAD_ramp'];
/** The ramp and its deck with the ramp's heights redrawn: `profile(d)` is the height d metres up the ramp from its foot; the deck goes to its top. */
function reprofiled(profile) {
  const along = (P, i) => P[i] * RAMP.u[0] + P[i + 2] * RAMP.u[1] - RAMP.s0;
  return changedAll(['1ROAD_ramp', '1ROAD_ramp_deck'], (m) => {
    for (let i = 0; i < m.positions.length; i += 3) m.positions[i + 1] = profile(Math.min(RAMP.lengthM, Math.max(0, along(m.positions, i))));
    return { positions: m.positions };
  });
}

test('a 13% ramp fails on its grade', () => {
  const steep = changedAll(['1ROAD_ramp', '1ROAD_ramp_deck'], (m) => { for (let i = 1; i < m.positions.length; i += 3) m.positions[i] *= 13 / 12; return { positions: m.positions }; });
  assert.ok(rulesOf(steep).includes('grade'), `${rulesOf(steep)}`);
});

test('a 7% transition under a 12% ramp fails as a transition, and not on its grade', () => {
  // 7% for the first 4 m, 12% for the next 21 m, then 5% to the same deck height
  const top = 0.07 * 4 + 0.12 * 21, rest = RAMP.lengthM - 25;
  const scene = reprofiled((d) => (d <= 4 ? 0.07 * d : d <= 25 ? 0.28 + 0.12 * (d - 4) : top + 0.05 * (d - 25) * (4 / rest)));
  assert.deepEqual(rulesOf(scene), ['transition']);
});

test('a ramp with no transition at all fails as a transition', () => {
  const scene = reprofiled((d) => 0.12 * d);
  assert.deepEqual(rulesOf(scene), ['transition']);
});

test('a 6% transition shorter than the wheelbase fails as a transition', () => {
  // 6% for 2 m, then 12%: within one 3.43 m wheelbase the car meets the flat and the full grade
  const scene = reprofiled((d) => (d <= 2 ? 0.06 * d : d <= RAMP.lengthM - 2 ? 0.12 + 0.12 * (d - 2) : 0.12 + 0.12 * (RAMP.lengthM - 4) + 0.06 * (d - (RAMP.lengthM - 2))));
  assert.deepEqual(rulesOf(scene), ['transition']);
});

test('a helix whose inside edge is 2 cm nearer the axis fails on its radius', () => {
  const inner = figures.lanes['1ROAD_helix'].centreM - (figures.lanes['1ROAD_helix'].laneM / 2) - 0.5;   // only the inside row is this near the axis
  const scene = changed('1ROAD_helix', (m) => {
    for (let i = 0; i < m.positions.length; i += 3) { const r = Math.hypot(m.positions[i], m.positions[i + 2]); if (r < inner + 0.6) { m.positions[i] *= (r - 0.02) / r; m.positions[i + 2] *= (r - 0.02) / r; } }
    return { positions: m.positions };
  });
  assert.ok(rulesOf(scene).includes('radius'), `${rulesOf(scene)}`);
});

test('a helix whose outside edge is 1 cm nearer the axis fails on its lane', () => {
  const outer = figures.lanes['1ROAD_helix'].centreM + (figures.lanes['1ROAD_helix'].laneM / 2) - 0.1;   // only the outside row is this far out
  const scene = changed('1ROAD_helix', (m) => {
    for (let i = 0; i < m.positions.length; i += 3) { const r = Math.hypot(m.positions[i], m.positions[i + 2]); if (r > outer) { m.positions[i] *= (r - 0.01) / r; m.positions[i + 2] *= (r - 0.01) / r; } }
    return { positions: m.positions };
  });
  assert.ok(rulesOf(scene).includes('lane'), `${rulesOf(scene)}`);
});

test('a ramp with one triangle missing fails as a gap', () => {
  // the triangle is at the lane's edge, so the lane is narrower there too: the gap is the finding asked for.
  // NOT the hand-made piece's triangle: its first one stood 4 m up its ramp. This ramp's first row of triangles is 0.25 m long and rises 0.9 mm off the pad
  // it lies on, so a hole there still has road under it to the rule's 2 mm and is no gap (seen: that copy fails on its lane only). The one taken is half way up.
  const mid = 3 * Math.floor(flat.root.children.find((n) => n.name === '1ROAD_ramp').indices.length / 6);
  const scene = changed('1ROAD_ramp', (m) => ({ indices: Uint16Array.from([...m.indices.slice(0, mid), ...m.indices.slice(mid + 3)]) }));
  assert.ok(rulesOf(scene).includes('gap'), `${rulesOf(scene)}`);
});

test('a deck standing 5 mm off the top of its ramp fails as a gap', () => {
  const scene = changed('1ROAD_ramp_deck', (m) => {
    for (let i = 0; i < m.positions.length; i += 3) { m.positions[i] += 0.005 * RAMP.u[0]; m.positions[i + 2] += 0.005 * RAMP.u[1]; }
    return { positions: m.positions };
  });
  assert.deepEqual(rulesOf(scene), ['gap']);
});

test('a deck 2 cm above the top of its ramp fails as a gap', () => {
  const scene = changed('1ROAD_ramp_deck', (m) => { for (let i = 1; i < m.positions.length; i += 3) m.positions[i] += 0.02; return { positions: m.positions }; });
  assert.ok(rulesOf(scene).includes('gap'), `${rulesOf(scene)}`);
});

test('a road with its wall taken away fails as a gap', () => {
  const scene = { ...flat, root: { ...flat.root, children: flat.root.children.filter((n) => n.name !== '1WALL_helix') } };
  assert.deepEqual(rulesOf(scene), ['gap']);
});

test('a mesh that lost its physics prefix fails on its name', () => {
  const scene = changed('1WALL_pad', () => ({ name: 'pad_wall' }));
  assert.ok(rulesOf(scene).includes('names'), `${rulesOf(scene)}`);
});

test('a piece with the helix missing fails on its names', () => {
  const scene = { ...flat, root: { ...flat.root, children: flat.root.children.filter((n) => n.name !== '1ROAD_helix') } };
  assert.ok(rulesOf(scene).includes('names'), `${rulesOf(scene)}`);
});

test('a piece sunk 10 cm into the ground fails on its frame', () => {
  const scene = changedAll(meshesOf(flat).map((m) => m.name), (m) => { for (let i = 1; i < m.positions.length; i += 3) m.positions[i] -= 0.1; return { positions: m.positions }; });
  assert.ok(rulesOf(scene).includes('frame'), `${rulesOf(scene)}`);
});

test('a road surface wound face down fails on its frame', () => {
  const scene = changed('1ROAD_ramp_deck', (m) => { const I = Uint16Array.from(m.indices); for (let t = 0; t < I.length; t += 3) { const k = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = k; } return { indices: I }; });
  assert.deepEqual(rulesOf(scene), ['frame']);
});

// ── the reader's refusals ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('an empty file is refused as not a glb', () => {
  assert.throws(() => sceneFromGlb(Buffer.alloc(0)), { name: 'GlbSceneError', code: 'GLB_NOT_GLB' });
});

test('a file cut short is refused', () => {
  assert.throws(() => sceneFromGlb(bytes.subarray(0, bytes.length - 100)), { name: 'GlbSceneError', code: 'GLB_CUT_SHORT' });
});

test('a file of some other kind is refused as not a glb', () => {
  assert.throws(() => sceneFromGlb(Buffer.from('sc6969 this is not a glTF binary at all')), { name: 'GlbSceneError', code: 'GLB_NOT_GLB' });
});

// ── what only a piece laid in node can be asked ───────────────────────────────────────────────────────────────────────────────────────────────
const built = buildDrivepiece();

test('the committed fixture is what the geometry lays today: a fresh build is the same bytes', () => {
  assert.ok(toGlbBytes(built.scene).equals(bytes), 'rebuild it: node blender/drivetest/build_drivetest.js --out test/fixtures/blender_drivetest/drivetest.glb');
});

test('the mesher folds nowhere: no fold is reported on a 5.5 m inside radius under a 6.9 m lane', () => {
  assert.deepEqual(built.folds, []);
});

test('the least fold margin is the helix\'s, at its inside edge, and well above zero', () => {
  const least = Object.entries(built.margins).reduce((a, [id, m]) => (m.margin < a.margin ? { id, ...m } : a), { margin: Infinity });
  assert.equal(least.id, 'helix');
  assert.ok(least.u > 0 && least.margin > 0.5 && least.margin < 0.7, JSON.stringify(least));
});

test('the helix\'s centre line is a vertex row of the mesh, so its grade read over short steps is the row\'s own', () => {
  const rows = rowsAcross(flat.root.children.find((n) => n.name === '1ROAD_helix'));
  assert.ok(rows.offM < 1e-4, `the nearest row is ${rows.offM} m from the centre line; ${rows.radii.length} rows across`);
});

test('read over 1 m chords the helix\'s centre line is at most 12%, and reaches it', () => {
  const g = chordGrade(figures.routes.helix.profile, 1).max;
  assert.ok(g <= RULE.gradeMax + GRADE_SLACK && g > RULE.gradeMax - GRADE_SLACK, `${g}`);
});

test('a lane laid at the builder\'s default mesh settings has its centre line inside a quad, and the short-step read then breaks the grade rule that the chord read keeps', () => {
  const plain = flattenForAc(sceneFromGlb(toGlbBytes(buildDrivepiece({ lane: {} }).scene))), rows = rowsAcross(plain.root.children.find((n) => n.name === '1ROAD_helix'));
  const r = checkTestpiece(plain);
  assert.ok(rows.offM > 0.4, `${rows.offM}`);
  assert.ok(r.figures.routes.helix.maxGrade > RULE.gradeMax + 0.005, `${r.figures.routes.helix.maxGrade}`);
  assert.ok(chordGrade(r.figures.routes.helix.profile, 1).max <= RULE.gradeMax + 0.001, `${chordGrade(r.figures.routes.helix.profile, 1).max}`);
});

/** The wall vertices standing in a road: over one of the named road meshes with road 5 mm to every side (a wall's face on a road's edge has none on one side). */
function wallsInRoad(scene, roadNames) {
  const road = surfaceOf(meshesOf(scene).filter((m) => roadNames.includes(m.name)).flatMap(trisOf)), inside = [];
  for (const m of meshesOf(scene).filter((n) => classOf(n.name) === 'wall')) for (let i = 0; i < m.positions.length; i += 3) {
    const x = m.positions[i], z = m.positions[i + 2];
    if ([[0.005, 0], [-0.005, 0], [0, 0.005], [0, -0.005]].every(([dx, dz]) => road(x + dx, z + dz) !== null)) inside.push(`${m.name} at x ${x.toFixed(3)}, z ${z.toFixed(3)}`);
  }
  return inside;
}
const LANES = ['1ROAD_ramp', '1ROAD_ramp_deck', '1ROAD_helix_entry', '1ROAD_helix', '1ROAD_helix_exit', '1ROAD_helix_deck'];

test('no wall stands in a lane or on the pad\'s inside: every wall is on a road\'s edge and behind it', () => {
  assert.deepEqual(wallsInRoad(flat, LANES), []);
  const padWall = { ...flat, root: { ...flat.root, children: flat.root.children.filter((n) => n.name === '1ROAD_pad' || n.name === '1WALL_pad') } };
  assert.deepEqual(wallsInRoad(padWall, ['1ROAD_pad']), []);
});

test('a wall moved 0.4 m into its lane is seen standing in it', () => {
  const scene = changed('1WALL_ramp', (m) => { for (let i = 2; i < m.positions.length; i += 3) m.positions[i] += 0.4; return { positions: m.positions }; });
  assert.ok(wallsInRoad(scene, LANES).length > 0);
});

test('the piece is written as a track folder: the kn5 reads back with the piece\'s meshes, beside the folder\'s other files', () => {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 't180b-drivetest-')), 't180b_drivetest');
  let files, back;
  try { files = writeAcFolder(built.scene, dir); back = readKn5(path.join(dir, KN5)); } finally { fs.rmSync(path.dirname(dir), { recursive: true, force: true }); }
  assert.deepEqual(back.meshes.map((m) => m.name), meshesOf(flat).map((m) => m.name));
  assert.deepEqual(files.filter((f) => /surfaces\.ini$|models\.ini$|ui_track\.json$/.test(f)).sort(), ['data/surfaces.ini', 'models.ini', 'ui/ui_track.json']);
});

test('a track folder is never written over one that exists', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't180b-drivetest-'));
  try { assert.throws(() => writeAcFolder(built.scene, dir), /exists already/); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a grade outside 0 to 0.5 is refused', () => {
  for (const grade of [0, -0.12, 0.5, NaN]) assert.throws(() => buildDrivepiece({ grade }), { name: 'DrivepieceError', code: 'BAD_GRADE' });
});

test('a curve too long for its transition is refused, and so is one of no length', () => {
  assert.throws(() => buildDrivepiece({ roundM: 4.5 }), { name: 'DrivepieceError', code: 'ROUND_TOO_LONG' });
  assert.throws(() => buildDrivepiece({ roundM: 0 }), { name: 'DrivepieceError', code: 'BAD_ROUND' });
});

test('a chord longer than the centre line is refused', () => {
  assert.throws(() => chordGrade(figures.routes.ramp.profile, 1000), /shorter than/);
});
