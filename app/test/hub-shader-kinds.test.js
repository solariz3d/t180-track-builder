'use strict';
// node --test app/test/hub-shader-kinds.test.js: A SURFACE'S NUMBERS ARE NOT WRITTEN INTO ITS SHADER. Two of the kit's materials that differ only in colour, wear, place or lamps give the card the same
// text, so it builds one shader for both. Hundreds of them were built one by one while the places came in. The texts are written by three's own builder; no card is needed.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '../home/world/assets/');
let THREE, light, makeSurfaces, makeShadow, table, sheets, real;
test.before(async () => {
  THREE = await import('../vendor/three/build/three.webgpu.js'); ({ makeSurfaces } = await import('../home/world/kit/surface.js')); ({ makeShadow } = await import('../home/world/kit/shadow.js')); const { makeLight } = await import('../home/world/kit/light.js');
  real = globalThis.fetch; globalThis.fetch = () => new Promise(() => {});   // no picture is needed for a text
  light = makeLight({ toSun: new THREE.Vector3(0.3, 0.8, 0.2) }); table = JSON.parse(fs.readFileSync(path.join(ASSETS, 'kit/surfaces.json'), 'utf8')); sheets = makeSurfaces({ base: new URL('file:///none/'), table, light });
});
test.after(() => { sheets.dispose(); globalThis.fetch = real; });

function textOf(material) {
  const g = new THREE.BoxGeometry(); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(24 * 4).fill(1), 4));
  const renderer = new THREE.WebGPURenderer({ canvas: { style: {}, addEventListener() {}, width: 1, height: 1 } }), mesh = new THREE.Mesh(g, material); renderer.hasFeature = () => false; renderer.hasCompatibility = () => true; renderer.backend.device = { features: new Set(), limits: { maxUniformBufferBindingSize: 65536 } }; renderer._bindings = { getSharedBindGroup: (g) => g };   // what is asked of a card before a text is written
  const b = renderer.backend.createNodeBuilder(mesh, renderer);
  b.scene = new THREE.Scene(); b.camera = new THREE.PerspectiveCamera(); b.material = material; b.build(); return b.vertexShader + '\n=====\n' + b.fragmentShader;
}
const lamps = (n) => Array.from({ length: n }, (_, i) => ({ at: [i, 4, 0], reach: 10 + i, power: 1 + i }));

test('concrete and painted steel, whatever is said of either, are one shader', () => {
  const a = textOf(sheets.surface('concrete')), b = textOf(sheets.surface('painted', { colour: [0.1, 0.4, 0.3], rust: 0, streak: 0, dust: 0, low: [0, 0], emissive: [1, 0, 0], scale: 2 }));
  assert.ok(a.length > 5000, 'a whole text was written'); assert.equal(a, b); });
test('places of another size, with other lamps or none, are one shader', () => {
  const [a, b, c] = [[50, 2048, 12], [330, 1024, 3], [20, 512, 0]].map(([radius, size, n]) => textOf(sheets.surface('concrete', { shadow: makeShadow({ center: [radius, 0, 0], radius, size, lamps: lamps(n) }) })));
  assert.equal(a, b); assert.equal(a, c); });
test('the shadow on the land is one shader for every place, whatever stands on it', () => {
  const S = (r) => makeShadow({ center: [r, 0, 0], radius: r, size: 1024 }), flat = () => 0;
  assert.equal(textOf(S(40).ground(flat, light).material), textOf(S(90).ground(flat, light, { feet: [{ x: 1, z: 2, r: 3 }, { x: 4, z: 5, w: 2, d: 1, yaw: 0.4 }], skip: [{ x: 0, z: 0, w: 4, d: 4 }] }).material)); });
test('a far surface and a near one are two: the test can tell texts apart', () => { assert.notEqual(textOf(sheets.surface('concrete')), textOf(sheets.surface('concrete', { far: true }))); });
test('a number that is not one is refused by name', () => { assert.throws(() => sheets.surface('concrete', { colour: [0.1, undefined, 0.3] }), /numbers are not whole/); });
