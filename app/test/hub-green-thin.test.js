// hub-green-thin.test.js: node --test app/test/hub-green-thin.test.js. The one rule by which green thins with the distance (app/home/world/kit/thin.js).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
let T, THREE;
test.before(async () => { globalThis.self = globalThis; T = await import('../home/world/kit/thin.js'); THREE = await import('../vendor/three/build/three.webgpu.js'); });
const N = 4000, ranks = Array.from({ length: N }, (_, i) => (i + 0.5) / N), far = Array.from({ length: 600 }, (_, i) => i * 2);   // 0 to 1198 m

test('every leaf stands whole up to 160 m', () => { for (const d of [0, 55, 100, 159.9, 160]) { assert.equal(T.countAt(N, d), N); for (const u of ranks) assert.equal(T.sizeAt(d, u), 1); } });

test('those left cover as much as all of them did, at every distance', () => { for (const d of far) { const sum = ranks.reduce((a, u) => a + T.sizeAt(d, u) ** 2, 0) / N; assert.ok(Math.abs(sum - 1) < 0.01, `${d} m: ${sum}`); } });

test('no leaf past the count has a size, and the last one drawn has nearly none', () => { for (const d of far) { const n = T.countAt(N, d); for (let i = n; i < N; i++) assert.equal(T.sizeAt(d, ranks[i]), 0, `${d} m, leaf ${i}`); if (n < N) assert.ok(T.sizeAt(d, ranks[n - 1]) < 0.15 * T.sizeAt(d, ranks[0]), `${d} m`); } });

test('nothing steps: 0.1 m further off changes no leaf by more than a tenth of itself, and the count by no more than one in 500', () => {
  for (let d = 150; d < 700; d += 0.1) { assert.ok(Math.abs(T.countAt(N, d) - T.countAt(N, d + 0.1)) <= N / 500, `${d} m`); for (const u of [0.01, 0.2, 0.5, 0.8, 0.999]) { const a = T.sizeAt(d, u) ** 2, b = T.sizeAt(d + 0.1, u) ** 2; assert.ok(Math.abs(a - b) < 0.1, `${d} m, rank ${u}: ${a} to ${b}`); } } });

test('a mesh draws by the nearest of its leaves, for each camera, and comes back whole', () => {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicNodeMaterial(), 100), M = new THREE.Matrix4(); for (let i = 0; i < 100; i++) m.setMatrixAt(i, M.makeTranslation(i % 10, 0, 0));
  T.thinDraws(m); const see = (x) => { const c = new THREE.PerspectiveCamera(); c.position.set(x, 0, 0); c.updateMatrixWorld(); m.onBeforeRender(null, null, c); return m.count; };
  assert.equal(see(165), 100); assert.equal(see(330), T.countAt(100, 330 - 4.5 - m.geometry.boundingSphere.radius)); assert.ok(see(330) < 40); assert.equal(see(0), 100); });
