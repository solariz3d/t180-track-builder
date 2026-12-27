// export_worldpits.test.js: node --test test/export_worldpits.test.js. The world's pits and starts as markers in its file (src/export/worldpits.js): each stands on what holds a car up there, and the check sees every way it can be wrong.
const test = require('node:test'), assert = require('node:assert/strict');
const { placed, gridOf, pitFaults, HIGH, surfaces, pageOf } = require('../src/export/worldpits.js'), { checkMarkers } = require('../src/export/markers.js');
const quad = (name, x0, x1, z0, z1, y) => ({ type: 'mesh', name, positions: Float32Array.from([x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0]), indices: Uint32Array.from([0, 1, 2, 0, 2, 3]) });
const wall = (x, z0, z1, y0, y1) => ({ type: 'mesh', name: '1WALL_a_0', positions: Float32Array.from([x, y0, z0, x, y0, z1, x, y1, z1, x, y1, z0]), indices: Uint32Array.from([0, 1, 2, 0, 2, 3]) });
const FLOOR = quad('1ROAD_a_0', -30, 30, -30, 30, 2), pit = (n, x, z, more = {}) => ({ n, place: 'here', x, y: 2, z, heading: 0, ...more }), land = () => -50, stood = (pits, hits = [FLOOR], at = land) => placed(pits, { hits, at }), clean = (d) => d.matrix.slice(12, 15);

test('a pit stands over the floor it belongs to, not over the roof above or the land below', () => { const [d] = stood([pit(0, 0, 0)], [quad('1ROAD_r_0', -30, 30, -30, 30, 7), FLOOR], () => 1); assert.deepEqual(clean(d), [0, 2 + HIGH, 0]); });
test('where a store is not built yet its pit stands on the land under it', () => { const [d] = stood([pit(0, 0, 0)], [], () => 1.1); assert.ok(Math.abs(d.matrix[13] - 1.1 - HIGH) < 1e-9); });
test('a pit with no floor is an error that names its place', () => assert.throws(() => stood([pit(3, 90, 0)]), /pit 3, at here, has no floor/));
test('its nose points the way the table says', () => { const [d] = stood([pit(0, 0, 0, { heading: 90 })]); assert.ok(Math.abs(d.matrix[8]) < 1e-9 && Math.abs(d.matrix[10] - 1) < 1e-9); });
test('two cars side by side on a floor have nothing wrong with them', () => assert.deepEqual(pitFaults(stood([pit(0, 0, 0), pit(1, 0, 4)]), [FLOOR]), []));
test('the check sees a car in a wall, half off its floor, under it, on another, and a number left out', () => {
  const at = stood([pit(0, 0, 0)]), says = (d, meshes, re) => assert.ok(pitFaults(d, meshes).some((t) => re.test(t)), `${re}: ${pitFaults(d, meshes)}`);
  says(at, [FLOOR, wall(1, -40, 40, 0, 9)], /stands in a wall/); assert.deepEqual(pitFaults(at, [FLOOR, wall(1, -40, 40, 2, 2.2)]), [], 'a kerb is no wall'); assert.deepEqual(pitFaults(at, [FLOOR, wall(9, -40, 40, 0, 9)]), []);
  says(at, [quad('1ROAD_a_0', -30, 1, -30, 30, 2)], /no floor under a part/); says(at.map((d) => ({ ...d, matrix: d.matrix.map((v, i) => (i === 13 ? v - 1 : v)) })), [FLOOR], /no floor/); says(stood([pit(0, 0, 0), pit(1, 0, 3)]), [FLOOR], /stand 0\.33 m/); says(stood([pit(0, 0, 0), pit(2, 0, 9)]), [FLOOR], /where AC_PIT_1 belongs/); says([], [FLOOR], /no pits/);
});
test('the grid is four abreast from the pole back, and the markers\' own check takes it with a gate before it', () => {
  const drive = (d) => ({ x: d, y: 2, z: 0, ux: 1, uz: 0 }), g = gridOf(drive, 55), gate = (n, z) => ({ type: 'dummy', name: n, matrix: [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 345, 3.5, z, 1], children: [] }), road = quad('1ROAD_a_0', 0, 400, -30, 30, 2);
  assert.equal(g.length, 55); assert.equal(new Set(g.map((d) => clean(d).join())).size, 55); const r = checkMarkers({ root: { type: 'dummy', name: 'r', matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], children: [...g, gate('AC_TIME_0_L', -3.4), gate('AC_TIME_0_R', 3.4), ...placed([pit(0, 50, 0), pit(1, 60, 0)], { hits: [road], at: land }), road] } }, { expectedPits: 2 });
  assert.deepEqual(r.checks.flatMap((c) => c.problems), []);
});
test('the track\'s settings let its script and an app move a car, and its page counts the pits', () => {
  const ini = surfaces(), block = ini.split('[_SCRIPTING_PHYSICS]')[1]; assert.match(block, /^ALLOW_TRACK_SCRIPTS=1$/m); assert.match(block, /^ALLOW_APPS=1$/m); assert.match(ini.split('[SURFACE_1]')[0], /^WAV_PITCH=extended-0\s*$/m);
  assert.equal(pageOf(stood([pit(0, 0, 0), pit(1, 0, 4), pit(2, 0, 8)])).pitboxes, '3');
});
