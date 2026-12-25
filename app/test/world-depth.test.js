// world-depth.test.js: node --test app/test/world-depth.test.js
// THE WORLD'S DEPTH OUTLIVES THE FRAME IT WAS DRAWN IN (app/preview/renderer.js drawWorldDepth). The world is not drawn again while the camera stands, and the canvas that brings
// its depth is empty in the frames after the draw: read then, it says that something stands before every pixel, and the road is gone.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createRenderer } = require('../preview/renderer.js');

const pose = { eye: [3, 4, 5], target: [0, 0, 0], up: [0, 1, 0], fov: 1 };
function drawing() {
  const read = [];
  const gl = new Proxy({ getShaderParameter: () => true, getProgramParameter: () => true, createShader: () => ({}), createProgram: () => ({}), createBuffer: () => ({}), createTexture: () => ({}),
    getUniformLocation: (p, n) => n, getAttribLocation: () => 0, texImage2D: (...a) => { read.push(a[a.length - 1]); } }, { get: (t, k) => (k in t ? t[k] : () => {}) });
  const r = createRenderer(gl);
  return { read, frame: (picture) => r.draw([], pose, { width: 10, height: 10 }, { world: { tiles: [], picture } }) };
}

test('a depth picture is read in the frame it comes in and not in the frames after', () => {
  const { read, frame } = drawing(), canvas = {}, one = { canvas };
  frame(one); frame(one); frame(one);
  assert.deepEqual(read, [canvas]);
});

test('a new picture on the same canvas is read again', () => {
  const { read, frame } = drawing(), canvas = {};
  frame({ canvas }); frame({ canvas });
  assert.equal(read.length, 2);
});
