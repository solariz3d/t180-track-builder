'use strict';
// app/home/world/roadside/index.js hold: what stands beside the roads is not drawn before it may be seen, a square of the land at a time.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const at = (p) => import(pathToFileURL(path.join(__dirname, '..', p)).href);

test('a square\'s things stay out of the picture until they are let in, and those of another square are not let in with them', async () => {
  const THREE = await at('vendor/three/build/three.webgpu.js'), I = await at('home/world/roadside/index.js');
  const thing = (x) => { const n = 3; return { position: new Float32Array([x, 0, 100, x + 1, 0, 100, x, 1, 100]), normal: new Float32Array(3 * n), uv: new Float32Array(2 * n), aLamp: new Float32Array(4 * n), aMark: new Float32Array(4 * n), index: new Uint32Array([0, 1, 2]) }; };
  const it = I.stand({ bags: [400, 800].map((x, i) => ({ mat: 'stone', level: 'near', key: i, list: [thing(x)] })), halos: [] }, { stone: new THREE.MeshBasicMaterial(), halo: new THREE.MeshBasicMaterial() });
  const waits = [], shown = () => it.group.children.filter((o) => o.visible).length, eye = new THREE.Vector3(600, 0, 100);
  it.hold((ball, show) => waits.push({ ball, show })); it.look(eye); assert.equal(shown(), 0); assert.ok(it.holds(eye, 300)); assert.equal(waits.length, 2);
  const [first] = waits.sort((a, b) => a.ball.x - b.ball.x); assert.ok(Math.abs(first.ball.x - 400) < 2 && first.ball.r < 2, 'it is asked for by where its things are');
  first.show(); it.look(eye); assert.equal(shown(), 1); waits[1].show(); it.look(eye); assert.equal(shown(), 2); assert.ok(!it.holds(eye, 300));
});
