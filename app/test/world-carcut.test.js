// app/test/world-carcut.test.js: a car cut by its pieces (app/home/world/carcut.js)
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), { pathToFileURL } = require('url');
const at = (p) => import(pathToFileURL(path.join(__dirname, '..', p)).href);
const load = async () => ({ T: await at('vendor/three/build/three.webgpu.js'), C: await at('home/world/carcut.js') });

/** Three pieces of two triangles each, merged as the hub's car is. */
function merged(T, material = new T.MeshBasicMaterial()) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(Float32Array.from({ length: 36 }, (_, i) => i), 3)); g.setIndex(new T.BufferAttribute(Uint32Array.from([0, 1, 2, 1, 2, 3, 4, 5, 6, 5, 6, 7, 8, 9, 10, 9, 10, 11]), 1));
  const m = new T.Mesh(g, material); Object.assign(m.userData, { mat: 7, parts: [{ name: 'rim', i0: 0, ni: 6 }, { name: 'grip', i0: 6, ni: 6 }, { name: 'nut', i0: 12, ni: 6 }] }); return m;
}
const word = { grip: 'steering wheel', rim: 'wheels', nut: 'wheels' };

test('a mesh is cut into one a word, and no triangle is lost or drawn twice', async () => {
  const { T, C } = await load(), m = merged(T), cuts = C.cutBy(m, (n) => word[n]);
  assert.deepEqual(cuts.map((c) => [c.word, [...c.mesh.geometry.index.array], c.mesh.userData.parts, c.mesh.userData.mat]), [
    ['wheels', [0, 1, 2, 1, 2, 3, 8, 9, 10, 9, 10, 11], [{ name: 'rim', i0: 0, ni: 6 }, { name: 'nut', i0: 6, ni: 6 }], 7], ['steering wheel', [4, 5, 6, 5, 6, 7], [{ name: 'grip', i0: 0, ni: 6 }], 7]]);
  for (const c of cuts) assert.equal(c.mesh.geometry.attributes.position, m.geometry.attributes.position);
});
test('a piece with no word stays in what is left, and a mesh all of one word is not cut', async () => {
  const { T, C } = await load(), m = merged(T);
  assert.deepEqual(C.cutBy(m, (n) => (n === 'grip' ? 'a' : null)).map((c) => [c.word, c.mesh.userData.parts.map((p) => p.name)]), [['', ['rim', 'nut']], ['a', ['grip']]]);
  for (const [f, w] of [[() => 'a', 'a'], [() => null, '']]) { const [c, more] = C.cutBy(m, f); assert.equal(more, undefined); assert.equal(c.word, w); assert.equal(c.mesh, m); }
});
test('a cut that is freed gives up its own triangles alone: the points stay the car\'s', async () => {
  // three frees what a geometry has when it is disposed of, and what drew it frees the points it no longer has: so the geometry itself must not be told
  const { T, C } = await load(), m = merged(T), [{ mesh }] = C.cutBy(m, (n) => word[n]), g = mesh.geometry, told = [], points = g.attributes.position;
  for (const [name, x] of [['mesh', mesh], ['geometry', g], ['triangles', g.index], ['points', points]]) x.addEventListener('dispose', () => told.push(name));
  C.freeCut(mesh); assert.deepEqual(told, ['mesh', 'triangles']); assert.equal(g.attributes.position, points);
  m.geometry.addEventListener('dispose', () => told.push('car')); m.geometry.index.addEventListener('dispose', () => told.push('car')); C.freeCut(m); assert.equal(told.length, 2);
});
test('a car made whole has its own meshes again, in their order, wearing what the cuts wore', async () => {
  const { T, C } = await load(), a = merged(T), b = merged(T), car = new T.Group(), red = new T.MeshBasicMaterial(); car.add(a, b);
  const cut = C.cutCar(car, (n) => word[n]); assert.equal(car.children.length, 2); cut.put(); assert.equal(car.children.length, 4); assert.throws(() => C.cutCar(car, () => 'x'), /cut already/);
  for (const c of car.children) c.material = red; assert.equal(C.wholeCar(car), true); assert.ok(car.children.length === 2 && car.children[0] === a && car.children[1] === b); assert.equal(a.material, red); assert.equal(C.wholeCar(car), false);
});
