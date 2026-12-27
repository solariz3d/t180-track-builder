// export_worldwind.test.js: node --test test/export_worldwind.test.js. What grows moves in the game's wind (src/export/look/wind.js), and nothing else does.
const test = require('node:test'), assert = require('node:assert/strict');
const WIND = require('../src/export/look/wind.js'), { openLook } = require('../src/export/look/index.js'), { ddsLevel } = require('../src/texture/dds.js'), { piecesOf } = require('../src/export/worldplace.js');
const leafOf = (look, is, wood) => WIND.wear(look, 'place_x', is, look.wear('leaf', [0.1, 0.2, 0.05]).name, wood), of = (look, name) => look.materials().find((m) => m.name === name), mesh = (material, lodIn) => ({ name: 'm', material, lodIn });

test('a plant\'s leaves wear the shader the patch moves', () => { const look = openLook(); assert.equal(of(look, leafOf(look, 'farm-leaf')).shader, 'ksGrass'); });
test('its wood does not', () => { const look = openLook(); assert.equal(of(look, leafOf(look, 'plant', true)).shader, 'ksPerPixel'); });
test('what hangs, and what is only painted green, stands', () => { for (const is of ['dam-beard', 'dam-beards', 'town-green', 'side-sheet-green']) { const look = openLook(); assert.equal(leafOf(look, is), 'look_leaf', is); } });
test('the moving leaves\' picture has no holes, or every plant would be gone', () => { const look = openLook(); leafOf(look, 'plant'); WIND.settle(look, 'place_x', []); const pic = look.textures().find((t) => t.name === 'place_x_leaves.dds'); assert.ok(pic);
  for (const level of [0, 3, 6]) { const { rgba } = ddsLevel(pic.data, level); for (let i = 3; i < rgba.length; i += 4) assert.equal(rgba[i], 255, `level ${level}`); } });
test('it has the light of the leaf that stands', () => { const look = openLook(), m = of(look, leafOf(look, 'plant')), was = of(look, 'look_leaf'), value = (q, k) => q.props.find((p) => p.name === k).value; for (const k of ['ksAmbient', 'ksDiffuse', 'ksSpecular']) assert.deepEqual(value(m, k), value(was, k)); });
test('a copy that comes in far off stands', () => { const look = openLook(), moves = leafOf(look, 'plant'), [near, far] = WIND.settle(look, 'place_x', [mesh(moves, 0), mesh(moves, WIND.STILL)]); assert.equal(near.material, moves); assert.equal(far.material, 'look_leaf'); });
test('a leaf nobody made a material for is an error', () => { assert.throws(() => WIND.wear(openLook(), 'place_x', 'plant', 'look_leaf'), /nothing wears/); });
test('wood and leaf in one shape come out as two pieces, no triangle lost', () => {
  const at = [{ elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 5, 0, 0, 1], determinant: () => 1, clone() { return this; }, invert() { return this; }, transpose() { return { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }; } }];
  const pos = Float32Array.from({ length: 27 }, (_, i) => (i * 7) % 5), nor = Float32Array.from({ length: 27 }, (_, i) => (i % 3 === 1 ? 1 : 0)), draw = (shape, is) => piecesOf([{ shape: { pos, nor, uv: new Float32Array(18), ix: Uint32Array.from({ length: 9 }, (_, i) => i), tris: 3, wood: 0, ...shape }, runs: [{ at, pick: null, key: 'named-335522+both', is }], what: 'x' }]).map((p) => [!!p.wood, p.indices.length / 3]);
  assert.deepEqual(draw({ wood: 1 }, 'plant'), [[true, 1], [false, 2]]); assert.deepEqual(draw({}, 'plant'), [[false, 3]]);
  assert.deepEqual(draw({ uv: Float32Array.from([-1.2, 0, -1.4, 0, -1.6, 0, -0.75, 0, -0.75, 0, -0.75, 0, 0.2, 0, 0.3, 0, 0.4, 0]) }, 'farm-leaf'), [[true, 1], [false, 2]]);
  assert.deepEqual(draw({ wood: 1, uv: Float32Array.from([-100, 0, -100, 0, -100, 0, -300, 0, -300, 0, -300, 0, 0.2, 0, 0.3, 0, 0.4, 0]) }, 'farm-leaf'), [[true, 2], [false, 1]], 'a limb past the trunk'); });
