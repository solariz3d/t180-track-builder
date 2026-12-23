// hub-green-far.test.js: node --test app/test/hub-green-far.test.js. A plant of many leaves in one shape, stood many times, thinned by the one rule
// (app/home/world/kit/green.js, and the `thin` option of the kit's makeMany).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
let G, T, P, THREE;
test.before(async () => { globalThis.self = globalThis; THREE = await import('../vendor/three/build/three.webgpu.js'); G = await import('../home/world/kit/green.js'); T = await import('../home/world/kit/thin.js'); P = await import('../home/world/kit/place.js'); });

// a strip of n blades along x, each one triangle; indexed or not
const strip = (n, indexed) => { const p = [], ix = []; for (let i = 0; i < n; i++) { p.push(i, 0, -0.1, i, 0, 0.1, i, 1, 0); ix.push(i * 3, i * 3 + 1, i * 3 + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.filter((_, k) => k % 3 !== 2), 2)); if (indexed) g.setIndex(ix); return g; };
const middles = (g) => { const p = g.attributes.position, out = []; for (let i = 0; i < p.count; i += 3) out.push([0, 1, 2].map((k) => (p.getComponent(i, k) + p.getComponent(i + 1, k) + p.getComponent(i + 2, k)) / 3)); return out; };
const eye = (x, y = 0, z = 0) => { const c = new THREE.PerspectiveCamera(); c.position.set(x, y, z); c.updateMatrixWorld(); return c; };
const mat = () => new THREE.MeshBasicNodeMaterial();

test('every triangle of the plant is a leaf once, whether the shape had an index or not', () => {
  for (const indexed of [false, true]) { const src = strip(200, indexed), g = G.leafed(src), xs = middles(g).map((c) => Math.round(c[0])).sort((a, b) => a - b);
    assert.equal(g.userData.leaves, 200); assert.equal(g.index, null); assert.deepEqual(xs, Array.from({ length: 200 }, (_, i) => i)); assert.equal(g.attributes.uv.count, 600); } });

test('a leaf knows its own middle and its place in the order', () => {
  const g = G.leafed(strip(50, true)), a = g.attributes.aLeafAt, mid = middles(g);
  for (let i = 0; i < 50; i++) for (let k = 0; k < 3; k++) { const v = i * 3 + k; assert.ok(Math.hypot(a.getX(v) - mid[i][0], a.getY(v) - mid[i][1], a.getZ(v) - mid[i][2]) < 1e-5); assert.ok(Math.abs(a.getW(v) - (i + 0.5) / 50) < 1e-6); } });

test('the order is shuffled: any first tenth is a fair sample of the whole plant', () => {
  const g = G.leafed(strip(2000, false)), x = middles(g).map((c) => c[0]), mean = (l) => l.reduce((s, v) => s + v, 0) / l.length;
  for (let from = 0; from < 2000; from += 200) assert.ok(Math.abs(mean(x.slice(from, from + 200)) - 999.5) < 150, `leaves ${from} to ${from + 200} stand at ${mean(x.slice(from, from + 200))} on average`); });

test('the same shape is made into leaves once', () => { const src = strip(10, false); assert.equal(G.leafed(src), G.leafed(src)); });

test('a shape with no triangle is refused', () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([], 3)); assert.throws(() => G.leafed(g), /no triangle/); });

test('a trunk at the head of the shape stays first, whole and unshuffled, and only the leaves thin', () => {
  const g = G.leafed(strip(100, false), { wood: 10 }), a = g.attributes.aLeafAt, x = middles(g).map((c) => Math.round(c[0]));
  assert.deepEqual(x.slice(0, 10), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]); for (let i = 0; i < 10; i++) assert.equal(a.getW(i * 3), -1); assert.ok(Math.abs(a.getW(30) - 0.5 / 90) < 1e-6); assert.equal(g.userData.leaves, 90);
  assert.equal(G.leavesAt(g, 50), 100); assert.equal(G.leavesAt(g, 5000), 10 + T.countAt(90, 5000)); assert.throws(() => G.leafed(strip(5, false), { wood: 5 }), /wood/); });

test('a shape made in code says how much of it is trunk where it is made, and the limbs after the trunk thin as leaves do', () => {
  const src = strip(40, true); src.userData.wood = 6; const g = G.leafed(src), a = g.attributes.aLeafAt;
  assert.equal(g.userData.wood, 6); assert.equal(g.userData.leaves, 34); assert.equal(a.getW(15), -1); assert.ok(a.getW(18) > 0); assert.equal(G.leavesAt(g, 5000), 6 + T.countAt(34, 5000)); });

test('a pipeline takes eight vertex buffers: a leafed plant and its places need three', () => {
  const src = strip(30, false); src.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(270), 3)); src.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(360), 4));
  const im = G.manyLeafed(G.leafed(src), mat(), [new THREE.Matrix4()]), buffers = new Set(Object.values(im.geometry.attributes).map((a) => a.data || a)); assert.equal(buffers.size + 1, 3); });

test('the shader is given each plant\'s own matrix, so a leaf\'s middle stands where the plant stands', () => {
  const g = G.leafed(strip(20, false)), M = new THREE.Matrix4().compose(new THREE.Vector3(30, 2, -7), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 1.1, -0.3)), new THREE.Vector3(1.7, 1.7, 1.7));
  const im = G.manyLeafed(g, mat(), [new THREE.Matrix4(), M]), q = im.geometry.attributes, col = (k) => new THREE.Vector3().fromBufferAttribute(q[k], 1), at = new THREE.Vector3(q.aPlantX.getW(1), q.aPlantY.getW(1), q.aPlantZ.getW(1));
  for (const c of middles(g)) { const want = new THREE.Vector3(...c).applyMatrix4(M), got = col('aPlantX').multiplyScalar(c[0]).add(col('aPlantY').multiplyScalar(c[1])).add(col('aPlantZ').multiplyScalar(c[2])).add(at); assert.ok(want.distanceTo(got) < 1e-4); } });

test('every leaf knows the way to the middle of its plant, and how large it is beside the plant, so a grown one can be drawn in', () => {
  const g = G.leafed(strip(60, false)), a = g.attributes.aLeafIn, mid = middles(g), M = g.userData.middle, mean = [0, 1, 2].map((k) => mid.reduce((s, c) => s + c[k], 0) / mid.length);
  assert.ok(Math.hypot(M[0] - mean[0], M[1] - mean[1], M[2] - mean[2]) < 1e-4);
  for (let i = 0; i < 60; i++) for (let k = 0; k < 3; k++) { const v = i * 3 + k; assert.ok(Math.hypot(mid[i][0] + a.getX(v) - M[0], mid[i][1] + a.getY(v) - M[1], mid[i][2] + a.getZ(v) - M[2]) < 1e-4); assert.ok(a.getW(v) > 0 && a.getW(v) <= 1); }
  const wooded = G.leafed(strip(30, true), { wood: 4 }).attributes.aLeafIn; for (let v = 0; v < 12; v++) assert.equal(Math.abs(wooded.getX(v)) + Math.abs(wooded.getY(v)) + Math.abs(wooded.getZ(v)) + wooded.getW(v), 0); });

test('near, every triangle is drawn; far, as many as the rule leaves the nearest plant; and it is whole again after each draw', () => {
  const g = G.leafed(strip(400, false)), im = G.manyLeafed(g, mat(), [new THREE.Matrix4(), new THREE.Matrix4().makeTranslation(0, 0, 40)]), drawn = (c) => { im.onBeforeRender(null, null, c); return im.geometry.drawRange.count / 3; };
  assert.equal(drawn(eye(200, 0, 100)), 400); const far = drawn(eye(200, 0, 900)); assert.ok(far < 60 && far >= 400 * T.LEAST, `${far} of 400 at 900 m`);
  let was = 400; for (let z = 150; z < 1500; z += 1) { const n = drawn(eye(200, 0, z)); assert.ok(n <= was && was - n <= 8, `${was} to ${n} at ${z} m`); was = n; }   // fewer little by little: a metre further off takes at most one leaf in fifty
  im.onAfterRender(); assert.equal(im.geometry.drawRange.count, Infinity); });

test('a mesh cut to the count for a distance shows, from there on out, all that the whole plant would: no leaf past the count has any size', () => {
  const g = G.leafed(strip(120, false), { wood: 0 }), a = g.attributes.aLeafAt;
  for (const at of [300, 640]) { const n = G.leavesAt(g, at); assert.ok(n > 0 && n < 120, `${n} of 120 at ${at} m`);
    for (let i = n; i < 120; i++) for (const d of [at, at + 0.01, at * 1.5, at * 4]) assert.equal(T.sizeAt(d, a.getW(i * 3)), 0, `leaf ${i} at ${d} m`);
    assert.ok(T.sizeAt(at, a.getW((n - 2) * 3)) > 0, 'and the count is not short: the last but one still has a size'); } });

test('a tile is not culled while a grown leaf of it can still be in view', () => {
  const g = G.leafed(strip(40, false)), plain = new THREE.InstancedMesh(g, mat(), 1); plain.setMatrixAt(0, new THREE.Matrix4()); plain.computeBoundingSphere();
  assert.ok(G.manyLeafed(g, mat(), [new THREE.Matrix4()]).boundingSphere.radius >= plain.boundingSphere.radius + g.userData.reach * 3 - 1e-6); });

const part = (name, prims) => ({ name, prims, tris: 0 }), places = [{ x: 0, y: 0, z: 0 }, { x: 5, y: 0, z: 3 }, { x: 400, y: 0, z: 0 }];
const lodsOf = (o) => { const l = []; o.traverse((q) => { if (q.isLOD) l.push(q); }); return l; }, meshesOf = (o) => { const l = []; o.traverse((q) => { if (q.isInstancedMesh) l.push(q); }); return l; };

test('a tree\'s leaves thin and have no far version, while its wood keeps its near and far', () => {
  const tree = part('tree', [{ geometry: strip(6, false), surface: 'bark' }, { geometry: strip(90, false), surface: 'leaf' }]), far = part('tree_far', [{ geometry: strip(2, false), surface: 'bark' }, { geometry: strip(9, false), surface: 'leaf' }]);
  const o = P.makeMany(tree, far, places, { dress: mat, at: 170, tile: 160, thin: { on: (s) => s === 'leaf', dress: mat, full: T.FULL } }), lods = lodsOf(o);
  assert.equal(lods.length, 2); for (const l of lods) { assert.deepEqual(l.levels.map((v) => v.distance), [0, 170]); assert.deepEqual(meshesOf(l).map((m) => m.name), ['tree-bark', 'tree_far-bark']); }
  const leaves = meshesOf(o).filter((m) => m.name === 'tree-leaf'); assert.equal(leaves.length, 2); assert.deepEqual(leaves.map((m) => m.count).sort(), [1, 2]);
  for (const m of leaves) { assert.equal(m.parent.isLOD, undefined); assert.equal(m.geometry.userData.leaves, 90); } });

test('a plant that is all leaves has no near and far at all', () => {
  const o = P.makeMany(part('tuft', [{ geometry: strip(64, false), surface: 'painted' }]), part('tuft_far', [{ geometry: strip(20, false), surface: 'painted' }]), places, { dress: mat, at: 45, tile: 40, thin: { on: () => true, dress: mat, full: T.FULL } });
  assert.equal(lodsOf(o).length, 0); assert.deepEqual(meshesOf(o).map((m) => m.geometry.userData.leaves), [64, 64]); });

test('without `thin` a piece is built as before: a near and a far to each tile, the same matrices', () => {
  const post = part('post', [{ geometry: strip(4, false), surface: 'steel' }]), far = part('post_far', [{ geometry: strip(1, false), surface: 'steel' }]), o = P.makeMany(post, far, places, { dress: mat, at: 80, tile: 160 });
  assert.equal(lodsOf(o).length, 2); assert.equal(meshesOf(o).length, 4); const first = o.children[0], M = new THREE.Matrix4(), v = new THREE.Vector3(); meshesOf(first)[0].getMatrixAt(1, M);
  assert.ok(v.setFromMatrixPosition(M).add(first.position).distanceTo(new THREE.Vector3(5, 0, 3)) < 1e-5); assert.equal(meshesOf(first)[0].geometry.drawRange.count, Infinity); });
