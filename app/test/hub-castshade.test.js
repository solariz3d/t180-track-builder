// hub-castshade.test.js: node --test app/test/hub-castshade.test.js. The shadows of thin things (app/home/world/roadside/castshade.js) where nothing can be drawn: the exporter builds the hub's world with a renderer that has no card behind it.
const test = require('node:test'), assert = require('node:assert/strict');

const CAST = [0, 0, 0, 0.05, 0, 3, 0, 0, 0, 0], open = async () => { const THREE = await import('../vendor/three/build/three.webgpu.js'), { openCasts } = await import('../home/world/roadside/castshade.js'); const casts = openCasts({ sun: new THREE.Vector3(0.3, 0.9, 0.3).normalize(), night: 0 }); casts.fill([CAST]); return { THREE, casts }; };

for (const [what, renderer] of [['has no backend', { backend: null }], ['draws with WebGL', { backend: { isWebGPUBackend: false } }]]) test(`a renderer that ${what} is asked for no picture`, async () => { const { THREE, casts } = await open(); assert.doesNotThrow(() => casts.look(new THREE.Vector3(0, 2, 0), renderer)); assert.ok(casts.whole()); casts.dispose(); });
test('a card that can draw it is asked for the picture', async () => { const { THREE, casts } = await open(); casts.look(new THREE.Vector3(0, 2, 0), { backend: { isWebGPUBackend: true } }); assert.ok(!casts.whole()); casts.dispose(); });
