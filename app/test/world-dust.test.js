'use strict';
// world-dust.test.js: node --test app/test/world-dust.test.js. The dust low over the ground (app/home/world/outside/dust.js): that its drift is no reading of the shaders' clock, which nobody can see by looking.
const test = require('node:test'), assert = require('node:assert/strict');
let THREE, TSL, D;
test.before(async () => { globalThis.self = globalThis; THREE = await import('../vendor/three/build/three.webgpu.js'); TSL = await import('../vendor/three/build/three.tsl.js'); D = await import('../home/world/outside/dust.js'); });

const open = () => { const U = { toSky: TSL.uniform(new THREE.Vector3(0, 1, 0)), sunCol: TSL.uniform(new THREE.Color()), oSun: TSL.uniform(1), oAmb: TSL.uniform(new THREE.Color()) }; return D.openDust({ U, pics: { noise: new THREE.Texture() } }); };

test('the dust goes with the wind by a number the page sets, far too slow to count as moving', () => {
  const dust = open(); dust.tick(0); assert.deepEqual(dust.info(), [0, 0]); dust.tick(10); const [x, z] = dust.info();
  assert.ok(Math.abs(x * D.DUST.size - 10 * D.DUST.wind[0]) < 1e-9 && Math.abs(z * D.DUST.size - 10 * D.DUST.wind[1]) < 1e-9); assert.ok(Math.hypot(x, z) / 10 < 0.02, 'more than a fiftieth of a patch a second');
});

test('no part of it reads the shaders\' clock: a thing standing in dust still counts as standing still', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../home/world/outside/dust.js'), 'utf8').replace(/\/\/.*$/gm, ''); assert.doesNotMatch(src, /\btime\b/); assert.match(src, /way = uniform\(/);
});
