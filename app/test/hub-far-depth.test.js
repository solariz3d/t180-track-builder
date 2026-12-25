// hub-far-depth.test.js: node --test app/test/hub-far-depth.test.js. The hub's depth kept the other way round (home/world/depth.js): the sums that a picture would only show as a mirror gone empty
// or a layer that flickers far off. No card is used.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path'), { pathToFileURL } = require('node:url'), at = (f) => import(pathToFileURL(path.join(__dirname, '..', f)).href);
const load = async () => ({ THREE: await at('vendor/three/build/three.webgpu.js'), ...(await at('home/world/depth.js')) });

const near = 0.1, far = 12000, matrix = (THREE, turned) => new THREE.Matrix4().makePerspective(-0.07, 0.07, 0.04, -0.04, near, far, THREE.WebGPUCoordinateSystem, turned);
// the planes stand between the mirror's eye and what it shows, so the eye is behind each: its last number is under 0
// what three's reflector does to its camera's matrix, for a plane in the eye's own space
const plane = (THREE, M, p) => { const e = M.elements, c = new THREE.Vector4(...p), q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(1 / c.dot(q)); e[2] = c.x; e[6] = c.y; e[10] = c.z; e[14] = c.w; return M; };
const depthOf = (THREE, M, p) => { const v = new THREE.Vector4(...p, 1).applyMatrix4(M); return v.z / v.w; };
const PLANES = [[0, 1, 0, -1.7], [0.2, 0.9, -0.387, -3], [-0.3, 0.5, -0.81, -40]].map(([x, y, z, w]) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l, w]; });

test('a mirror\'s matrix made from a turned one is the ordinary one turned: what was near is near, and the mirror\'s plane still cuts', async () => {
  const { THREE, slanted } = await load(); let seen = 0;
  for (const p of PLANES) { const plain = plane(THREE, matrix(THREE, false), p), turned = plane(THREE, matrix(THREE, true), p); slanted(turned.elements, far);
    for (const z of [-0.5, -3, -12, -80, -900, -9000]) for (const x of [-0.4, 0, 0.5]) for (const y of [-0.3, 0.1, 0.35]) { const P = [x * -z, y * -z, z], a = depthOf(THREE, plain, P), b = depthOf(THREE, turned, P); assert.ok(Math.abs(1 - a - b) < 1e-9 * Math.max(1, Math.abs(a)), `${P}: ${a} and ${b}`); seen++; }
    const on = [0.1, -p[3] / p[1] - (p[0] * 0.1 + p[2] * -2) / p[1], -2]; assert.ok(Math.abs(depthOf(THREE, turned, on) - 1) < 1e-9, 'a point on the mirror is as near as can be'); }
  assert.ok(seen > 100); });
test('without the correction nothing before the mirror is in its picture', async () => { const { THREE } = await load(), M = plane(THREE, matrix(THREE, true), PLANES[0]); for (const P of [[0, 3, -5], [0, 30, -50]]) assert.ok(depthOf(THREE, M, P) < 0); });
test('in a shadow\'s picture the two ways add up to one', async () => { const { THREE } = await load(), of = (turned) => new THREE.Matrix4().makeOrthographic(-9, 9, 9, -9, -4, 300, THREE.WebGPUCoordinateSystem, turned), a = of(false), b = of(true); for (const z of [3, 0, -1, -77, -299]) assert.ok(Math.abs(depthOf(THREE, a, [2, 1, z]) + depthOf(THREE, b, [2, 1, z]) - 1) < 1e-12); });

const renderer = (turned, webgpu = true) => { const asked = []; return { asked, reversedDepthBuffer: turned, backend: { isWebGPUBackend: webgpu, createRenderPipeline(o) { asked.push(o.material.polygonOffsetUnits); if (o.fails) throw new Error('no'); } } }; };
test('a layer is laid further off its face for the hub\'s renderer, and its material keeps its own number', async () => { const { offsetsFor, FINE } = await load(), r = renderer(true), m = { polygonOffset: true, polygonOffsetUnits: -4 }; assert.equal(offsetsFor(r), true); r.backend.createRenderPipeline({ material: m }); assert.deepEqual(r.asked, [-4 * FINE]); assert.equal(m.polygonOffsetUnits, -4);
  assert.throws(() => r.backend.createRenderPipeline({ material: m, fails: true })); assert.equal(m.polygonOffsetUnits, -4, 'also when it fails'); r.backend.createRenderPipeline({ material: { polygonOffset: false, polygonOffsetUnits: 3 } }); assert.equal(r.asked.at(-1), 3); });
test('a renderer that keeps ordinary depth, as the builder\'s preview does, is left alone', async () => { const { offsetsFor, sideOf, THREE } = await load(), r = renderer(false), make = r.backend.createRenderPipeline; assert.equal(offsetsFor(r), false); assert.equal(r.backend.createRenderPipeline, make); assert.equal(offsetsFor(renderer(true, false)), false);
  const d = {}; sideOf(r, d); assert.equal(d.compareFunction, THREE.LessEqualCompare); sideOf(renderer(true), d); assert.equal(d.compareFunction, THREE.GreaterEqualCompare); });
test('a mirror\'s draw puts the scene back as it was, also when the draw fails', async () => { const { mirrorRight, THREE } = await load(), scene = new THREE.Scene(), beat = () => {}; scene.onBeforeRender = beat; const cam = new THREE.PerspectiveCamera(), seen = new THREE.PerspectiveCamera();
  const base = { getVirtualCamera: () => seen, updateBefore(f) { if (f.fails) throw new Error('no'); return 7; } }; mirrorRight(base, { reversedDepthBuffer: true }); assert.equal(base.updateBefore({ scene, camera: cam }), 7); assert.equal(scene.onBeforeRender, beat); assert.throws(() => base.updateBefore({ scene, camera: cam, fails: true })); assert.equal(scene.onBeforeRender, beat); assert.equal(seen.reversedDepth, true); });
