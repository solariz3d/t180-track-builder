'use strict';
// app/home/world/hub/room.js: the room's picture for the paint is drawn as a frame draws the scene, so the card's compiler makes the shaders once for both.
// Drawn into a target of another make, every material of the room is compiled a second time, and nobody sees it: the opening only takes longer.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const at = (p) => import(pathToFileURL(path.join(__dirname, '..', p)).href);

/** a renderer that draws nothing and keeps what it was asked to draw, into what, and how deep */
function listener(THREE) {
  const R = { coordinateSystem: THREE.WebGPUCoordinateSystem, reversedDepthBuffer: false, autoClear: false, autoClearColor: true, autoClearDepth: true, autoClearStencil: true, _callDepth: -1, xr: { enabled: false }, drawn: [], target: null, face: 0, mrt: null,
    hasInitialized: () => true, getOutputBufferType: () => THREE.HalfFloatType, getClearColor: (c) => c, getRenderTarget: () => R.target, getActiveCubeFace: () => R.face, getActiveMipmapLevel: () => 0, getMRT: () => R.mrt, setMRT: (m) => { R.mrt = m; },
    setRenderTarget: (t, f = 0) => { R.target = t; R.face = f; }, clearDepth: () => {}, clear: () => {},
    render: (scene, camera) => { if (scene.onBeforeRender) scene.onBeforeRender(R, scene, camera); R.drawn.push({ scene, camera, target: R.target, mrt: R.mrt, depth: R._callDepth + 1, clear: R.autoClear }); } };
  return R;
}
const like = (t) => ({ samples: t.samples, attachments: t.textures.map((x) => [x.name, x.type, x.format]), depth: t.depthTexture && t.depthTexture.type });

test('the six faces are drawn into targets of the scene pass\'s own make, as deep as a frame draws it', async () => {
  const THREE = await at('vendor/three/build/three.webgpu.js'), { createRoomCapture } = await at('home/world/hub/room.js'), { makeScenePass } = await at('home/world/scenepass.js');
  const R = listener(THREE), scene = new THREE.Scene(), frame = makeScenePass(scene, new THREE.PerspectiveCamera(), 4); frame.renderTarget.samples = 4;
  const room = createRoomCapture({ renderer: R, scene, samples: 4, position: new THREE.Vector3(1, 2, 3) }); room.take();
  const faces = R.drawn.filter((d) => d.scene === scene);
  assert.equal(faces.length, 6);
  for (const f of faces) {
    assert.deepEqual(like(f.target), like(frame.renderTarget));
    assert.deepEqual(Object.keys(f.mrt.outputNodes), Object.keys(frame.getMRT().outputNodes));
    assert.equal(f.depth, 1); assert.equal(f.clear, true);
    assert.deepEqual(f.camera.getWorldPosition(new THREE.Vector3()).toArray(), [1, 2, 3]);
  }
  const ways = new Set(faces.map((f) => f.camera.getWorldDirection(new THREE.Vector3()).toArray().map(Math.round).join()));
  assert.equal(ways.size, 6, 'six ways to look');
});

test('the capture leaves the renderer as it found it, also when a face cannot be drawn', async () => {
  const THREE = await at('vendor/three/build/three.webgpu.js'), { createRoomCapture } = await at('home/world/hub/room.js');
  const R = listener(THREE), scene = new THREE.Scene(), mine = new THREE.RenderTarget(4, 4), mrt = { mine: true }; R.setRenderTarget(mine); R.setMRT(mrt);
  const room = createRoomCapture({ renderer: R, scene, samples: 4, position: new THREE.Vector3() }), was = [R.target, R.mrt, R._callDepth, R.autoClear];
  const draw = R.render; R.render = (s, c) => { if (s === scene && R.drawn.length === 3) throw new Error('no face'); draw(s, c); };
  assert.throws(() => room.take(), /no face/);
  assert.deepEqual([R.target, R.mrt, R._callDepth, R.autoClear], was);
});
