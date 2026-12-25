// The building's depth laid down before its paint (home/world/hub/depth_first.js): which things it takes, what it lays down for them, and what it will not take.
const { test } = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url');
const at = (p) => import(pathToFileURL(path.join(__dirname, '..', p)).href);
const load = async () => ({ THREE: await at('vendor/three/build/three.webgpu.js'), ...(await at('home/world/hub/depth_first.js')) });
const solid = (THREE, over = {}) => { const o = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, ...over })); o.name = 'a wall'; o.userData.hides = true; return o; };

test('only what wears the mark is laid down first', async () => {
  const { THREE, depthFirst } = await load(), g = new THREE.Group(), a = solid(THREE), b = solid(THREE); b.userData.hides = false; g.add(a, b);
  assert.equal(depthFirst([g]).count, 1); assert.equal(a.children.length, 1); assert.equal(b.children.length, 0);
});

test('what is laid down is the same shape from the same sides, without colour, behind the face and before every other thing', async () => {
  const { THREE, depthFirst, FIRST } = await load(), a = solid(THREE); depthFirst([a]); const d = a.children[0], m = d.material;
  assert.equal(d.geometry, a.geometry);
  assert.deepEqual([m.side, m.colorWrite, m.depthWrite, m.polygonOffset, m.polygonOffsetFactor > 0, m.polygonOffsetUnits > 0, d.renderOrder], [a.material.side, false, true, true, true, true, FIRST]);
});

test('many of one shape are laid down from the very same places', async () => {
  const { THREE, depthFirst } = await load(), o = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicNodeMaterial(), 5); o.computeBoundingSphere(); o.userData.hides = true; depthFirst([o]); const d = o.children[0];
  assert.deepEqual([d.isInstancedMesh, d.count, d.instanceMatrix === o.instanceMatrix, d.boundingSphere === o.boundingSphere], [true, 5, true, true]);
});

for (const [what, over] of [['seen through', { transparent: true }], ['cut by its alpha', { alphaTest: 0.5 }], ['cut by its samples', { alphaToCoverage: true }], ['without a depth of its own', { depthWrite: false }], ['drawn nearer than it is', { polygonOffset: true }]])
  test(`a marked thing that is ${what} is refused aloud`, async () => { const { THREE, depthFirst } = await load(); assert.throws(() => depthFirst([solid(THREE, over)]), /a wall cannot be laid down first/); });

test('it can be put off and on, and leaves the solids as they were', async () => {
  const { THREE, depthFirst } = await load(), a = solid(THREE), first = depthFirst([a]), d = a.children[0];
  first.on(false); assert.equal(d.visible, false); first.on(true); assert.equal(d.visible, true); first.dispose(); assert.equal(a.children.length, 0);
});
