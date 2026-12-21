// hub.test.js: the hub's drive mesh, read back from its own .glb (no Blender): node --test blender/hub/hub.test.js
// HUB_GRADE=0.13 lays the fixture itself too steep, so the rule's rows can be seen red.
// The combined file (the drive mesh and Blender's walls, columns and soffits) is checked by build_hub.js, which needs Blender; these rows are what node
// alone can ask, and the faults a check must not let through.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const { buildDrive, toGlbBytes, deckMesh, holeLoop, squareLoop, wellBearings, uniqueVerts } = require('./drive.js');
const { readHub, checkHub, helixReads, surface, LIMITS } = require('./check.js');
const { layout, spokeClearM, ringRadius, RING, LANE } = require('./layout.js');
const { drivePairs } = require('./build_hub.js');

const GRADE = process.env.HUB_GRADE ? Number(process.env.HUB_GRADE) : undefined;
const built = buildDrive(GRADE === undefined ? {} : { grade: GRADE });
const meshes = readHub(toGlbBytes(built.scene));
const L = built.layout;
const read = checkHub(meshes, L, {});
const H = read.figures.helix;
const roadOnly = (r) => r.failures.filter((x) => !/^Must 14/.test(x));   // the drive mesh alone has no columns: Must 14 is the combined file's

test('the ring rules copied into layout.js are ringlayout.js\'s own', async () => {
  const rl = await import(pathToFileURL(path.join(__dirname, '../../app/home/world/ringlayout.js')).href);
  assert.deepEqual([RING.spacing, RING.ttR, RING.camLocal], [rl.SPACING, rl.R, rl.CAM_LOCAL]);
  assert.equal(ringRadius(14), rl.ringRadius(14));
});

test('the mesher reports no fold anywhere on the drive mesh', () => { assert.deepEqual(built.folds, []); });

test('every road triangle faces up', () => {
  let down = 0;
  for (const m of meshes) for (let t = 0; t < m.I.length; t += 3) { const a = 3 * m.I[t], b = 3 * m.I[t + 1], c = 3 * m.I[t + 2], P = m.P; if ((P[b + 2] - P[a + 2]) * (P[c] - P[a]) - (P[b] - P[a]) * (P[c + 2] - P[a + 2]) <= 0) down++; }
  assert.equal(down, 0);
});

test('the helix\'s centre line is a vertex row the whole way up', () => { assert.ok(H.centreRowVertices > 1000, `${H.centreRowVertices} vertices on the centre row`); });

test('the helix holds 12% at most on its centre line, over a 1 m chord', () => { assert.ok(H.gradeChord1m <= LIMITS.grade + LIMITS.slack, `${(H.gradeChord1m * 100).toFixed(4)}%`); });

test('the helix holds 12% at most vertex to vertex along its centre row', () => { assert.ok(H.gradeVertexToVertex <= LIMITS.grade + LIMITS.slack, `${(H.gradeVertexToVertex * 100).toFixed(4)}%`); });

test('the helix does reach 12% (a ramp laid shallower would be a different building)', () => { assert.ok(H.gradeChord1m >= 0.1199, `${(H.gradeChord1m * 100).toFixed(4)}%`); });

test('the grade changes by at most 6% within one wheelbase', () => { assert.ok(H.kinkInWheelbase <= LIMITS.kink + LIMITS.slack, `${(H.kinkInWheelbase * 100).toFixed(4)}% at ${H.kinkAtM} m`); });

test('each floor holds the half grade between its curves, going up and coming down', () => {
  assert.equal(H.heldHalfGradeM.length, 2 * (L.levels.length - 1));
  for (const m of H.heldHalfGradeM) assert.ok(m >= 2.9, `${m} m`);
});

test('the inside edge stays 5.5 m or more from the axis, at its chord middles too', () => { assert.ok(H.insideRadiusChordMidM >= LIMITS.insideM, `${H.insideRadiusChordMidM} m`); });

test('the lane is 6.9 m or more at its narrowest', () => { assert.ok(H.laneNarrowestM >= LIMITS.laneM, `${H.laneNarrowestM} m`); });

test('the helix stays on its axis to a tenth of a millimetre', () => { assert.ok(H.centreDriftM < 1e-4, `${H.centreDriftM * 1000} mm`); });

test('one turn a floor: every floor\'s landing stands over the one below, a floor apart', () => {
  for (const lv of L.levels) { assert.ok(Math.abs(lv.mouth.lo - L.levels[0].mouth.lo) < 1e-5, `${lv.name} lo`); assert.ok(Math.abs(lv.mouth.hi - L.levels[0].mouth.hi) < 1e-5, `${lv.name} hi`); }
  for (const f of read.figures.room.floorToFloorM) assert.ok(Math.abs(f - 7.85) < 1e-5, `${f} m`);
});

test('the drive mesh alone breaks no road rule', () => { assert.deepEqual(roadOnly(read), []); });

test('every bay on L3, P2 and the roof reach the pit road\'s end over joined road', () => {
  assert.deepEqual(read.figures.way, { baysReachingThePitRoadEnd: L.ring.N, bays: L.ring.N, roofReaches: true, p2Reaches: true });
});

test('the ring road is a level lane 6.9 m wide outside the bays', () => {
  const R = read.figures.ringRoad;
  assert.ok(R.widthM >= LIMITS.laneM && R.ySpreadM === 0 && R.insideM > L.ring.bayOutM, JSON.stringify(R));
});

test('the spoke\'s corridor clears the gap\'s two bays at the grown ring, and not at the ring of the spacing rule alone', () => {
  assert.ok(spokeClearM(L.ring.N, L.ring.rr) >= L.ring.corridorHalfM);
  assert.ok(spokeClearM(L.ring.N, ringRadius(L.ring.N)) < L.ring.corridorHalfM);
});

test('no column stands in the spoke\'s corridor, the ring road, the well or the pit road', () => {
  const u = [Math.cos(L.ring.spoke), Math.sin(L.ring.spoke)], half = 1.05 / 2;
  for (const c of L.columns) {
    const r = Math.hypot(c.x, c.z), along = c.x * u[0] + c.z * u[1], perp = Math.abs(-c.x * u[1] + c.z * u[0]);
    assert.ok(!(along > 0 && perp < L.ring.corridorHalfM + half), `${c.ring} column in the corridor`);
    assert.ok(r - half * Math.SQRT2 > L.helix.wellFaceM, `${c.ring} column in the well`);
    assert.ok(r + half * Math.SQRT2 < L.ringRoad.insideM || r - half * Math.SQRT2 > L.ringRoad.outsideM, `${c.ring} column on the ring road at ${r.toFixed(2)} m`);
  }
});

test('seam-b declares a join for every edge of every route and deck', () => {
  const ids = drivePairs(L).map((p) => p.id);
  for (const lv of L.levels) for (const k of ['mouth: landing / deck', "deck's hole / well wall", "deck's edge / parapet"]) assert.ok(ids.some((i) => i.startsWith(lv.name) && i.endsWith(k)), `${lv.name} ${k}`);
  for (const k of ['helix outside edge / well wall', 'helix inside edge / core', 'helix start row / cross wall', 'helix end row / cross wall', 'P1 deck / pit road first row', 'pit road sides / pit walls', 'pit road end row / end wall', 'ring road inside edge / L3 inner deck', 'ring road outside edge / L3 outer deck']) assert.ok(ids.includes(k), k);
});

// the faults: each must go red

test('a 13% helix fails on grade and on its transitions', () => {
  const d = buildDrive({ grade: 0.13 }), r = checkHub(readHub(toGlbBytes(d.scene)), d.layout, {});
  assert.ok(r.failures.some((x) => /Must 10 grade/.test(x)) && r.failures.some((x) => /Must 10 transition/.test(x)), r.failures.join('\n'));
});

test('a deck 5 mm off its mouth breaks the way from the bays to the pit road', () => {
  const d = buildDrive({ crackM: 0.005 }), r = checkHub(readHub(toGlbBytes(d.scene)), d.layout, {});
  assert.ok(r.failures.some((x) => /the way is broken/.test(x)), r.failures.join('\n'));
});

test('a deck zipped straight to its mouth without the band folds, and is refused', () => {
  const lv = L.levels[1], hx = built.scene.root.children.find((m) => m.name === '1ROAD_spiral');
  const mouth = uniqueVerts(hx, (v) => Math.abs(v[1] - lv.y) < 1e-4 && Math.abs(Math.hypot(v[0], v[2]) - L.helix.outsideM) < 1e-4);   // a row two cells share is carried twice
  const hole = holeLoop(L.helix.wellFaceM, lv.y, wellBearings(0.5), mouth);
  assert.throws(() => deckMesh('fold', hole, squareLoop(L.slab.half, lv.y), lv.y), /DECK_FOLD|DECK_DEGENERATE/);
  assert.doesNotThrow(() => deckMesh('band', hole, squareLoop(L.slab.half, lv.y), lv.y, { bandM: 2 }));
});

test('the surface under the car is its own floor\'s, never a lane a floor away', () => {
  const lv = L.levels[1], a = (lv.mouth.lo + lv.mouth.hi) / 2, road = surface(meshes.filter((m) => /^1ROAD/.test(m.name))), x = L.helix.centreRadiusM * Math.cos(a), z = L.helix.centreRadiusM * Math.sin(a);
  assert.ok(Math.abs(road(x, z, lv.y) - lv.y) < 1e-3);
  assert.equal(road(x, z, lv.y + 3.5), null);
});
