// world-protocars.test.js: node --test app/test/world-protocars.test.js. The cars on the plates behind the hub (app/home/world/protocars.js) where one of them cannot be read: whoever waits for it must be told,
// or the camera waits for ever. No card and no car file: the reads are answered here.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url');
const at = (f) => import(pathToFileURL(path.join(__dirname, '../home', f)).href);

test('a car that cannot be read is told as missed, and the others stand', async (t) => {
  const THREE = await at('../vendor/three/build/three.webgpu.js'), { createProtoCars } = await at('world/protocars.js'); t.mock.method(console, 'error', () => {});
  const model = async (id) => { if (id === 'broken') throw new Error('refused'); return { group: new THREE.Group(), half: [1, 2], high: 1, fwd: 1 }; }, set = { materials: [] };
  const cars = createProtoCars({ renderer: {}, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), list: [{ id: 'broken', skin: 'a' }, { id: 'whole', skin: 'a' }], model, skin: async () => set, full: async () => set, free() {}, send: async () => {}, meshReach() {}, compile: async () => {}, after: Promise.resolve(), far: () => null });
  assert.equal(cars.missed(0), false); await cars.stand([{ x: 0, y: 0, z: 0, yaw: 0 }, { x: 9, y: 0, z: 0, yaw: 0 }]);
  assert.equal(cars.spot(0), null); assert.deepEqual(cars.spot(1), { x: 9, y: 0, z: 0, yaw: 0, len: 4 }, 'where its engine is heard from');
  assert.deepEqual([cars.missed(0), cars.stands(0)], [true, false]); assert.deepEqual([cars.missed(1), cars.stands(1)], [false, true]); cars.dispose();
});
