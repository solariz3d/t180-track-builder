// sticker-hang.test.js: node --test app/test/sticker-hang.test.js
// The graphics hung on a parked car (app/home/world/carstickers.js createHang) are shown once their shaders are made. Paint keeps its own on the car till then, and asks whole() when that is. No browser.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), { pathToFileURL } = require('url');
const at = (f) => import(pathToFileURL(path.join(__dirname, '..', f)).href);
const settled = async (p) => { let yes = false; p.then(() => { yes = true; }); for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); return yes; };

async function bay(ready) {
  const THREE = await at('vendor/three/build/three.webgpu.js'), { createHang } = await at('home/world/carstickers.js'), hang = createHang({ ready });
  const placed = new THREE.Group(), turn = new THREE.Group(); placed.add(new THREE.Mesh()); turn.add(placed); const set = () => ({ marks: [{ geometry: new THREE.BufferGeometry(), material: new THREE.Material(), order: 20 }] });
  return { hang, sl: { placed, turn, marks: null }, set };
}

test('a car is whole when its graphics can be shown, and not before', async () => {
  let made; const { hang, sl, set } = await bay(() => new Promise((r) => { made = r; })); hang.hang(sl, set()); const whole = hang.whole(sl);
  hang.step([sl]); assert.equal(await settled(whole), false); assert.equal(sl.marks.group.visible, false);
  made(); assert.equal(await settled(whole), true); hang.step([sl]); assert.equal(sl.marks.group.visible, true);
});
test('another skin put on meanwhile ends the wait for the one before', async () => {
  const { hang, sl, set } = await bay(() => new Promise(() => {})); hang.hang(sl, set()); const whole = hang.whole(sl); hang.hang(sl, { marks: [] }); assert.equal(await settled(whole), true);
});
test('a car without graphics is whole at once, and one whose shaders could not be made is not waited for', async () => {
  const { hang, sl, set } = await bay(() => Promise.reject(new Error('no'))); assert.equal(await settled(hang.whole(sl)), true); hang.hang(sl, set()); assert.equal(await settled(hang.whole(sl)), true);
});
