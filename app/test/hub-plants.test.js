'use strict';
// hub-plants.test.js: node --test app/test/hub-plants.test.js. The places' plants (app/home/world/kit/green.js, manyLeafed): however many groups a plant stands in,
// they ask the card for one shader. Nothing is drawn: three's own rule for when it writes a shader for one mesh alone is asked of each group.
const test = require('node:test'), assert = require('node:assert/strict');
let THREE, G; test.before(async () => { globalThis.self = globalThis; THREE = await import('../vendor/three/build/three.webgpu.js'); G = await import('../home/world/kit/green.js'); });
const tuft = () => { const g = new THREE.PlaneGeometry(1, 1, 3, 3); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(16 * 4).fill(1), 4)); return G.leafed(g); };
const stands = (n, x) => Array.from({ length: n }, (_, i) => new THREE.Matrix4().makeTranslation(x + i, 0, 0));
// what three is left to place itself: a mesh of copies with too many attributes for it to share, one shader for each such mesh
const wants = (mesh) => { let left = null; const m = mesh.material, builder = { object: mesh, geometry: mesh.geometry }; m.seen = (b) => { left = b.object; }; m.setupPosition(builder); return left.isInstancedMesh && Object.keys(mesh.geometry.attributes).length + 1 > 8 ? `one for ${mesh.name}` : 'one for all'; };
const surface = () => { class Seen extends THREE.MeshStandardNodeMaterial { setupPosition(b) { this.seen(b); return null; } } return new Seen(); };

test('two groups of one plant, of different size, ask for one shader', () => {
  const m = surface(), groups = [3, 8].map((n, i) => G.manyLeafed(tuft(), m, stands(n, 20 * i), { name: `group ${i}` }));
  assert.deepEqual([...new Set(groups.map(wants))], ['one for all']);
});
test('what else wears the same material is left to three as it was', () => {
  const m = surface(); G.manyLeafed(tuft(), m, stands(2, 0)); const box = new THREE.Mesh(new THREE.BoxGeometry(), m), few = new THREE.InstancedMesh(new THREE.BoxGeometry(), m, 2);
  for (const o of [box, few]) { let got = null; m.seen = (b) => { got = b.object; }; m.setupPosition({ object: o, geometry: o.geometry }); assert.equal(got, o); }
});
test('a material put on the plants after they were made shares its shader too', () => {
  const later = surface(), groups = [3, 8].map((n, i) => G.manyLeafed(tuft(), surface(), stands(n, 20 * i), { name: `group ${i}` })); for (const g of groups) g.material = later;
  assert.deepEqual([...new Set(groups.map(wants))], ['one for all']); assert.equal(groups[0].material, later);
});
