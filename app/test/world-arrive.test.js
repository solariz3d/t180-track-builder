'use strict';
// app/home/world/areas/arrive.js: a place that is ready is shown while the eye does not see it.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const at = (p) => import(pathToFileURL(path.join(__dirname, '..', p)).href);

const set = async () => { const THREE = await at('vendor/three/build/three.webgpu.js'), A = await at('home/world/areas/arrive.js'), c = { t: 0 }, camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 20000), shown = [], arrive = A.createArrivals({ now: () => c.t });
  const eye = (x, z, turn) => { camera.position.set(x, 2, z); camera.rotation.set(0, turn * Math.PI / 180, 0); camera.updateMatrixWorld(true); camera.updateProjectionMatrix(); arrive.look(camera); }, place = (name, x, z, r = 50, near = 0) => arrive.wait({ x, y: 0, z, r, near, show: () => shown.push(name) });   // turn 0 looks along -z
  return { A, THREE, camera, c, arrive, eye, place, shown }; };

test('a place before the eye waits, and is shown once the eye has turned from it', async () => {
  const { eye, place, shown } = await set(); eye(0, 0, 0); place('dam', 0, -1000); for (let i = 0; i < 20; i++) eye(0, 0, 0); assert.deepEqual(shown, []);
  for (let a = 0; a <= 90 && !shown.length; a++) { eye(0, 0, a); if (a < 30) assert.deepEqual(shown, [], `still in the picture at ${a} degrees`); } assert.deepEqual(shown, ['dam']);
});
test('what lies outside the picture comes at once, one a frame, the oldest first', async () => {
  const { eye, place, shown, arrive } = await set(); eye(0, 0, 0); place('a', 0, 900); place('b', 3000, 0); eye(0, 0, 0); assert.deepEqual(shown, ['a']); eye(0, 0, 0); assert.deepEqual(shown, ['a', 'b']); eye(0, 0, 0); assert.equal(arrive.waiting(), 0); assert.equal(shown.length, 2);
});
test('at a cut everything that waits is there in the new picture', async () => {
  const { eye, place, shown } = await set(); eye(0, 0, 0); place('a', 0, -900); place('b', 40, -900); eye(0, 0, 0); assert.deepEqual(shown, []); eye(300, -200, 10); assert.deepEqual(shown, ['a', 'b']);
});
test('an eye that rests on it gets it in the end; one that flies there, sooner, and at once when it is close', async () => {
  const { A, eye, place, shown, c } = await set(); eye(0, 0, 0); place('rest', 0, -5000); c.t = A.REST - 1; eye(0, 0, 0); assert.deepEqual(shown, []); c.t = A.REST + 1; eye(0, 0, 0); assert.deepEqual(shown, ['rest']);
  place('fly', 0, -5000); place('close', 0, -500, 50, 450); for (let z = 0; z >= -100; z -= 4) eye(0, z, 0); assert.deepEqual(shown, ['rest', 'close']); c.t += A.AWAY + 1; eye(0, -104, 0); assert.deepEqual(shown, ['rest', 'close', 'fly']);
});
test('what the eye stands in comes while it turns', async () => {
  const { eye, place, shown } = await set(); eye(0, 0, 0); place('lines', 0, 0, 9000); eye(0, 0, 0); assert.deepEqual(shown, []); eye(0, 0, 1); assert.deepEqual(shown, ['lines']);
});
test('outside says what three\'s own cut says, but for a rim of a few hundredths', async () => {
  const { A, THREE, camera } = await set(), f = new THREE.Frustum(), M = new THREE.Matrix4(); let far = 0, both = 0;
  for (let i = 0; i < 4000; i++) { const u = (k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }; camera.position.set(u(1) * 40, u(2) * 9, u(3) * 40); camera.rotation.set(u(4) - 0.5, u(5) * 7, 0); camera.updateMatrixWorld(true); camera.updateProjectionMatrix();
    const s = new THREE.Sphere(new THREE.Vector3((u(6) - 0.5) * 6000, u(7) * 300, (u(8) - 0.5) * 6000), 20 + u(9) * 300); f.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    const mine = A.outside({ ...s.center, r: s.radius }, camera.matrixWorldInverse.elements, camera.projectionMatrix.elements); if (mine) { assert.equal(f.intersectsSphere(s), false, `ball ${i} is in the picture`); both++; } else if (!f.intersectsSphere(s)) far++; }
  assert.ok(both > 2000 && far < 80, `${both} outside, ${far} missed`);
});
test('an eye that already stands beside a place when it is ready gets it at once', async () => {
  const { eye, place, shown } = await set(); eye(0, 0, 0); eye(0, 0, 0); place('station', 0, -70, 65, 420); eye(0, 0, 0); assert.deepEqual(shown, ['station']);
});

// ---- an eye by the hub, where the old picture can be laid over the land (areas/veil.js) ----
const softly = async () => { const THREE = await at('vendor/three/build/three.webgpu.js'), A = await at('home/world/areas/arrive.js'), c = { t: 0 }, camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 20000), shown = [], did = [], s = { lies: false, yes: null, able: true, over: false };
  const soft = { able: () => s.able, can: () => s.able && !s.lies, lies: () => s.lies, frame() {}, cover(_, yes) { did.push('cover'); s.lies = true; s.yes = yes; }, uncover() { did.push('uncover'); }, drop() { did.push('drop'); s.lies = false; } };
  const arrive = A.createArrivals({ now: () => c.t, soft, within: (x, y, z) => Math.hypot(x, z) < 59, covered: () => s.over });
  const eye = (x, z, turn) => { camera.position.set(x, 2, z); camera.rotation.set(0, turn * Math.PI / 180, 0); camera.updateMatrixWorld(true); camera.updateProjectionMatrix(); arrive.look(camera); }, place = (name, x, z, r = 50, more = {}) => arrive.wait({ x, y: 0, z, r, near: 400, ...more, show: (how) => shown.push(`${name} ${how}`) });
  return { A, c, s, eye, place, shown, did, arrive }; };
test('before an eye at rest by the hub nothing comes, near or all round it, until the old picture lies over the land', async () => {
  const { A, c, s, eye, place, shown, did } = await softly(); eye(0, 0, 0); place('jets', 0, 0, 252); place('lamp', 0, -80); eye(0, 0, 0); assert.deepEqual([shown, did], [[], []]);
  c.t = A.STILL + 1; eye(0, 0, 0); eye(0, 0, 0); assert.deepEqual([shown, did], [[], ['cover']]); s.yes(); for (let i = 0; i < 4; i++) eye(0, 0, 0); assert.deepEqual([shown, did], [['jets soft', 'lamp soft'], ['cover', 'uncover']]);
});
test('an eye that stirs takes the old picture away, and what had not come yet waits again', async () => {
  const { A, c, s, eye, place, shown, did } = await softly(); eye(0, 0, 0); place('jets', 0, 0, 252); c.t = A.STILL + 1; eye(0, 0, 0); s.yes(); eye(0, 0, 1); eye(0, 0, 2); assert.deepEqual([shown, did], [[], ['cover', 'drop']]);
});
test('under the intro, and at a cut, all of it is simply there', async () => {
  const { s, eye, place, shown } = await softly(); s.over = true; eye(0, 0, 0); place('jets', 0, 0, 252); eye(0, 0, 0); assert.deepEqual(shown, ['jets covered']); s.over = false; place('dam', 0, -900); eye(0, 0, 0); eye(30, -20, 40); assert.deepEqual(shown, ['jets covered', 'dam cut']);
});
test('where the old picture cannot be laid, or the eye is out in the land, it is as it always was', async () => {
  const { s, eye, place, shown } = await softly(); s.able = false; eye(0, 0, 0); place('near', 0, -80); eye(0, 0, 0); assert.deepEqual(shown, ['near close']); s.able = true; eye(0, 300, 0); place('out', 0, 0); eye(0, 300, 0); assert.deepEqual(shown, ['near close', 'out close']);
});
