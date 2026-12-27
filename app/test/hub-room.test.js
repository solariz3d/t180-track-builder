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
    assert.equal(f.mrt, frame.getMRT(), 'the very same list, or three makes every thing ready once more for each');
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

test('what the capture will ask for is rehearsed a few things at a time, the page let go between, and every light is there each time', async () => {
  const THREE = await at('vendor/three/build/three.webgpu.js'), { createRoomCapture } = await at('home/world/hub/room.js');
  const R = listener(THREE), scene = new THREE.Scene(), lamp = new THREE.PointLight(), away = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()), shut = new THREE.Group(), g = new THREE.BufferGeometry(); shut.visible = false; shut.add(away); scene.add(lamp, shut);
  const things = Array.from({ length: 30 }, () => new THREE.Mesh(g, new THREE.MeshBasicMaterial())); scene.add(...things); const twin = new THREE.Mesh(g, things[0].material); scene.add(twin);
  const seen = []; R.rehearseAsync = async (f) => { f(); }; R.render = (s, c) => { const t = performance.now(); while (performance.now() - t < 5); seen.push(s.children.filter((o) => o.layers.test(c.layers))); };   // 5 ms a turn: neither quick nor slow
  let turns = 0; const room = createRoomCapture({ renderer: R, scene, samples: 4, position: new THREE.Vector3() }); await room.rehearse(async () => { turns++; });
  const all = seen.flat().filter((o) => o.isMesh); assert.equal(new Set(all).size, 31); assert.equal(all.length, 31, 'each once'); assert.ok(!all.includes(away), 'nothing that is not shown');
  assert.ok(seen.every((l) => l.includes(lamp))); assert.ok(turns >= 2 && turns === seen.length, `${turns} turns`);
  assert.ok([...things, twin, lamp].every((o) => o.layers.mask === 1 && o.frustumCulled), 'all as it was'); assert.deepEqual([R.target, R.mrt, R._callDepth], [null, null, -1]);
});

test('a few things written ahead are those and the lights alone, and it says when they are made', async () => {
  const THREE = await at('vendor/three/build/three.webgpu.js'), { createRoomCapture } = await at('home/world/hub/room.js');
  const R = listener(THREE), scene = new THREE.Scene(), lamp = new THREE.PointLight(), g = new THREE.BufferGeometry(), slow = new THREE.Mesh(g, new THREE.MeshBasicMaterial()), other = new THREE.Mesh(g, new THREE.MeshBasicMaterial()), box = new THREE.Group(); box.add(slow); scene.add(lamp, box, other);
  let finish; const seen = []; R.rehearseAsync = (f) => { f(); return new Promise((r) => { finish = r; }); }; R.render = (s, c) => { s.traverse((o) => { if (o !== s && o.layers.test(c.layers)) seen.push(o); }); };
  const room = createRoomCapture({ renderer: R, scene, samples: 4, position: new THREE.Vector3() }), { made } = await room.write(async () => {}, [box]); let done = false; made.then(() => { done = true; });
  assert.deepEqual(seen.filter((o) => !o.isGroup), [lamp, slow]); await new Promise((r) => setTimeout(r, 5)); assert.equal(done, false, 'written, and still being made'); finish(); await made; assert.equal(done, true);
});
