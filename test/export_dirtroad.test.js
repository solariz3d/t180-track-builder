// export_dirtroad.test.js: node --test test/export_dirtroad.test.js. A dirt road takes a dug track from a spinning wheel and tar a black one, and it grips as it did (src/export/dirtroad.js, worldwrite.js drivenRoads).
const test = require('node:test'), assert = require('node:assert/strict');
const { KEY, dirtSurface, withDirt } = require('../src/export/dirtroad.js'), { gripSurface } = require('../src/export/gripkeys.js'), { withDesert } = require('../src/export/desertground.js'), { hitMeshes, drivenRoads } = require('../src/export/worldwrite.js');
const keys = (ini) => Object.fromEntries([...ini.matchAll(/^([A-Z_]+)=(.*)$/gm)].map((m) => [m[1], m[2].trim()]));

// the game's own sum (acs.exe, Tyre::stepDirtyLevel): a wheel takes up DIRT_ADDITIVE x 0.03 a metre, 5 at most, and grips by a twentieth less for each
const lost = (additive, metres) => Math.min(5, additive * 0.03 * metres) * 0.05;
test('a dirt road grips as the game\'s ROAD does: every figure is ROAD\'s, and its dust takes less than a thousandth in 100 km', () => {
  const own = keys(dirtSurface(4)), road = keys(gripSurface(99, 4)); road.FRICTION = '1'; const { KEY: k, DIRT_ADDITIVE: dust, _EXT_SURFACE_TYPE: type, ...rest } = own, { KEY: _, DIRT_ADDITIVE: none, ...was } = road;
  assert.deepEqual(rest, was); assert.equal(k, KEY); assert.equal(none, '0'); assert.ok(lost(+dust, 1e5) < 1e-3, `${lost(+dust, 1e5)}`); assert.ok(lost(1, 1e5) > 0.2, 'the sum would show a dust that costs grip');
  assert.ok(+dust > 0, 'the shaders patch calls nothing dirt whose dust is 0, whatever its type'); assert.equal(type, 'GRAVEL'); });

const strip = (x, over = {}) => ({ data: { road: 'r' }, attributes: { position: [Float32Array.from([x, 0, 0, x, 0, 9, x + 4, 0, 0]), 3], normal: [Float32Array.from([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3], aRoad: [Float32Array.from([-2, 0, 2, 9, -2, 9, 2, 9, 2, 0, 2, 9]), 4] }, index: Uint32Array.from([0, 1, 2]), ...over });
test('dirt is written as dirt and tar as tar, and the sand beside either is no tar', () => {
  const all = [{ lengths: [strip(0)] }, { lengths: [strip(10)] }]; all.verge = [{ lengths: [strip(20)] }, { lengths: [strip(30)] }]; const at = {}; for (const m of drivenRoads(all)) for (let i = 0; i < m.positions.length; i += 3) { const x = 10 * Math.floor(m.positions[i] / 10); (at[x] = at[x] || new Set()).add(/^1([A-Z]+)_/.exec(m.name)[1]); }
  assert.deepEqual(Object.fromEntries(Object.entries(at).map(([x, s]) => [x, [...s]])), { 0: ['DIRT'], 10: ['ROAD'], 20: ['DIRT'], 30: ['DIRT'] });
  const way = (materialKey) => hitMeshes('a', [{ positions: Float32Array.from([0, 0, 0, 0, 0, 1, 1, 0, 0]), normals: new Float32Array(9), uvs: new Float32Array(6), indices: Uint32Array.from([0, 1, 2]), materialKey, what: '' }]).map((m) => m.name); assert.deepEqual(way('solarfarm-way'), ['1DIRT_a_0']); assert.deepEqual(way('road-tar'), ['1ROAD_a_0']); });
test('a track\'s surfaces take it beside the desert, once', () => { const ini = withDirt(withDesert('')); assert.match(ini, /^\[SURFACE_1\]$/m); assert.throws(() => withDirt(ini), /already/); });
