// export_world_lod.test.js: node --test test/export_world_lod.test.js. How near and how far off a mesh is drawn, in the kn5 (src/export/kn5write.js, scene.js):
// written where a scene says it, and a scene that does not say it is written as it always was.
const test = require('node:test'), assert = require('node:assert/strict'), { createHash } = require('node:crypto');
const { writeKn5 } = require('../src/export/kn5write.js');

const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const mesh = (name, more = {}) => ({ type: 'mesh', name, material: 0, positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, -1]), normals: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), uvs: new Float32Array([0, 0, 1, 0, 0, 1]),
  indices: new Uint16Array([0, 1, 2]), castShadows: true, visible: true, transparent: false, renderable: true, ...more });
const scene = (...children) => ({ textures: [], materials: [{ name: 'm', shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0, props: [{ name: 'ksAmbient', value: [0.4] }], samplers: [] }], root: { type: 'dummy', name: 'root', matrix: I, children } });
// a mesh's record ends: lodIn, lodOut, the sphere's four numbers, one byte
const lodOf = (b) => [b.readFloatLE(b.length - 25), b.readFloatLE(b.length - 21)];

test('a mesh that says its distances has them written', () => assert.deepEqual(lodOf(writeKn5(scene(mesh('a', { lodIn: 400, lodOut: 6000 })))), [400, 6000]));
test('a mesh that says nothing is written byte for byte as one that says 0 and 0', () => { const b = writeKn5(scene(mesh('a'))); assert.deepEqual(lodOf(b), [0, 0]); assert.ok(b.equals(writeKn5(scene(mesh('a', { lodIn: 0, lodOut: 0 }))))); });
test('a scene without distances is still the file it was before there were any', () => assert.equal(createHash('sha256').update(writeKn5(scene(mesh('a'), mesh('b')))).digest('hex'), '133109f7d5efa4851af4c62e9c0387ca66185297418bd5a70da54c6a2acc7a8d'));
test('distances that cannot be are refused', () => { for (const bad of [{ lodIn: -1, lodOut: 5 }, { lodIn: 5, lodOut: 5 }, { lodIn: 9, lodOut: 2 }, { lodIn: 5 }, { lodOut: NaN }, { lodIn: 0, lodOut: Infinity }, { lodOut: '9' }]) assert.throws(() => writeKn5(scene(mesh('a', bad))), /BAD_LOD/); });
