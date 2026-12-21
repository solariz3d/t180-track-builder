// blender_testpiece_geometry.test.js: node --test test/blender_testpiece_geometry.test.js   (no Blender: it reads the committed export)
// THE DRIVABLE TEST PIECE (blender/testpiece/build_testpiece.py -> test/fixtures/blender_testpiece/testpiece.glb): a ramp with its transitions and a
// quarter of the centre helix on a flat pad, named for the game's physics. The rule it is built to is read off the exported mesh, after the game's own
// flattening (src/export/acready.js flattenForAc), by blender/testpiece/measure.js: a centre-line grade over 12%, a grade change over 6% within one
// wheelbase (a transition), an inside radius under 5.5 m, a lane under 6.9 m and a gap in a road surface each fail. Every one is also shown to fail,
// on a copy of the fixture changed in memory, so the fixture passing is not the checker being blind.
// To rebuild the fixture (needs Blender, see blender/testpiece/README.md); the suite never does.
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
const { checkTestpiece, classOf, meshesOf, RULE, GRADE_SLACK } = require('../blender/testpiece/measure.js');

const FIXTURE = path.join(__dirname, 'fixtures', 'blender_testpiece', 'testpiece.glb');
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't180b-testpiece-')), file = path.join(dir, 'testpiece.kn5');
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
  // the triangle is at the lane's edge, so the lane is narrower there too: the gap is the finding asked for
  const scene = changed('1ROAD_ramp', (m) => ({ indices: m.indices.slice(3) }));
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
