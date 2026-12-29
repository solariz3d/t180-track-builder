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
test('a cut that is freed leaves the points to the car they are lent from', async () => {
  const { T, C } = await load(), m = merged(T), [{ mesh }] = C.cutBy(m, (n) => word[n]); let held = null; mesh.geometry.addEventListener('dispose', (e) => { held = Object.keys(e.target.attributes); });
  C.freeCut(mesh); assert.deepEqual(held, []); assert.ok(m.geometry.attributes.position); let gone = false; m.geometry.addEventListener('dispose', () => { gone = true; }); C.freeCut(m); assert.equal(gone, false);
});
test('a car made whole has its own meshes again, in their order, wearing what the cuts wore', async () => {
  const { T, C } = await load(), a = merged(T), b = merged(T), car = new T.Group(), red = new T.MeshBasicMaterial(); car.add(a, b);
  const cut = C.cutCar(car, (n) => word[n]); assert.equal(car.children.length, 2); cut.put(); assert.equal(car.children.length, 4); assert.throws(() => C.cutCar(car, () => 'x'), /cut already/);
  for (const c of car.children) c.material = red; assert.equal(C.wholeCar(car), true); assert.ok(car.children.length === 2 && car.children[0] === a && car.children[1] === b); assert.equal(a.material, red); assert.equal(C.wholeCar(car), false);
});
