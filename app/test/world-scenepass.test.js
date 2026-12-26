'use strict';
// app/home/world/scenepass.js: what is compiled for the pass before its first frame is what that frame draws with.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const at = (p) => import(pathToFileURL(path.join(__dirname, '..', p)).href);

test('the pass has the depth its frame will have from the moment it is made, so nothing compiled for it is made twice', async () => {
  const THREE = await at('vendor/three/build/three.webgpu.js'), { makeScenePass } = await at('home/world/scenepass.js'), { DEPTH } = await at('home/world/depth.js');
  const p = makeScenePass(new THREE.Scene(), new THREE.PerspectiveCamera(), 4), told = () => [p.renderTarget.depthTexture.type, p.renderTarget.texture.type], made = told();
  p.setup({ renderer: { samples: 4, getOutputBufferType: () => THREE.HalfFloatType, reversedDepthBuffer: DEPTH.reversedDepthBuffer } });   // what three does as the first frame is drawn
  assert.deepEqual(made, told());
});
