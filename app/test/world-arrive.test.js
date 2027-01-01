'use strict';
// app/home/world/areas/arrive.js: a place that is ready is shown while the eye does not see it.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const at = (p) => import(pathToFileURL(path.join(__dirname, '..', p)).href);

const set = async (soft = null) => { const THREE = await at('vendor/three/build/three.webgpu.js'), A = await at('home/world/areas/arrive.js'), c = { t: 0 }, camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 20000), shown = [], hows = [], arrive = A.createArrivals({ now: () => c.t, soft });
  const eye = (x, z, turn) => { camera.position.set(x, 2, z); camera.rotation.set(0, turn * Math.PI / 180, 0); camera.updateMatrixWorld(true); camera.updateProjectionMatrix(); arrive.look(camera); }, place = (name, x, z, r = 50, near = 0) => arrive.wait({ x, y: 0, z, r, near, show: (how) => { shown.push(name); hows.push(how); } });   // turn 0 looks along -z
  return { A, THREE, camera, c, arrive, eye, place, shown, hows }; };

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
// a veil that only says what it was asked: the last picture is laid over the new one, and goes
const veil = () => { const v = { did: [], can: () => true, cover: (yes) => { v.did.push('cover'); v.yes = yes; }, uncover: () => v.did.push('uncover'), drop: () => v.did.push('drop') }; return v; };
test('an eye that rests on a place gets it within a few seconds, under a veil that is lifted only once the place stands', async () => {
  const v = veil(), { A, eye, place, shown, hows, c } = await set(v); eye(0, 0, 0); place('dam', 0, -2000); let n = 0; for (; c.t < 10000 && !v.did.length; n++) { c.t += 16; eye(0, 0, 0); } assert.ok(c.t <= 5000, `asked for after ${c.t} ms`); assert.ok(c.t >= A.SOON);
  eye(0, 0, 0); assert.deepEqual(shown, [], 'nothing comes before the veil lies'); v.yes(); eye(0, 0, 0); assert.deepEqual(shown, ['dam']); assert.deepEqual(hows, ['soft']); assert.deepEqual(v.did, ['cover']); eye(0, 0, 0); assert.deepEqual(v.did, ['cover', 'uncover']);
});
test('no veil is laid while the eye moves, and one that lies is dropped when it begins to', async () => {
  const v = veil(), { eye, place, shown, c } = await set(v); eye(0, 0, 0); place('dam', 0, -2000); for (let i = 0; i < 200; i++) { c.t += 16; eye(0, 0, i % 2 ? 0.05 : 0); } assert.deepEqual(v.did, []);
  for (let i = 0; i < 300 && !v.did.length; i++) { c.t += 16; eye(0, 0, 0); } assert.deepEqual(v.did, ['cover']); eye(0, 0, 0.5); assert.deepEqual(v.did, ['cover', 'drop']); v.yes(); eye(0, 0, 0.5); assert.deepEqual(shown, [], 'it waits again');
});
test('a veil that is never laid holds nothing up: the place comes all the same', async () => {
  const v = veil(), { A, eye, place, shown, c } = await set(v); eye(0, 0, 0); place('dam', 0, -2000); while (c.t < A.REST + 1000 && !shown.length) { c.t += 16; eye(0, 0, 0); } assert.deepEqual(shown, ['dam']); assert.ok(v.did.includes('drop'));
});
