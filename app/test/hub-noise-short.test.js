'use strict';
// node --test app/test/hub-noise-short.test.js: THE PLACES' NOISE IS THE SHORT ONE. three's own is written out by the card's compiler wherever it is called, and a surface with thirty of them took two seconds to
// build while the picture stood still. Going back to it shows nowhere but in that wait. The texts are written by three's own builder; no card is needed.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), WORLD = path.join(__dirname, '../home/world');
let THREE, TSL, N; test.before(async () => { THREE = await import('../vendor/three/build/three.webgpu.js'); TSL = await import('../vendor/three/build/three.tsl.js'); N = await import('../home/world/noise_short.js'); });
let renderer;   // one for all, as in the hub: three keeps what it wrote for the last surface by the renderer
function textOf(colour) { const material = new THREE.MeshBasicNodeMaterial(); material.colorNode = colour; const mesh = new THREE.Mesh(new THREE.BoxGeometry(), material); renderer = renderer || new THREE.WebGPURenderer({ canvas: { style: {}, addEventListener() {}, width: 1, height: 1 } });
  renderer.hasFeature = () => false; renderer.hasCompatibility = () => true; renderer.backend.device = { features: new Set(), limits: { maxUniformBufferBindingSize: 65536 } }; renderer._bindings = { getSharedBindGroup: (g) => g };
  const b = renderer.backend.createNodeBuilder(mesh, renderer); b.scene = new THREE.Scene(); b.camera = new THREE.PerspectiveCamera(); b.material = material; b.build(); return b.fragmentShader; }
const count = (text, word) => text.split(word).length - 1;

test('every surface holds the noise it calls, the tenth as well as the first, and once however often it asks', () => {
  const S = N.SHORT, P = TSL.positionWorld, surfaces = { shortNoise3: () => S.mx_noise_float(P).add(S.mx_noise_float(P.mul(3), 0.5, 1)), shortNoise2: () => S.mx_noise_float(P.xz).add(S.mx_noise_float(P.xz.mul(7))), shortWorley3: () => S.mx_worley_noise_float(P) };
  for (let round = 0; round < 3; round++) for (const [f, make] of Object.entries(surfaces)) { const text = textOf(TSL.Fn(() => TSL.vec3(make()))()); assert.equal(count(text, 'fn ' + f), 1, f + ', round ' + round); if (f === 'shortNoise3') assert.equal(count(text, 'fn shortNoiseLevel'), 1); } });
test('the cell noise refuses what it was not made for', () => { assert.throws(() => N.mx_worley_noise_float(TSL.positionWorld, 0.5), /noise_short/); });
test('no place outside takes the noise from three itself', () => {
  // (a place that is handed TSL by the desert has the short one in it: only a file that fetches three's own can go back to it)
  const files = ['areas', 'outside', 'roadside'].flatMap((d) => fs.readdirSync(path.join(WORLD, d), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => path.join(WORLD, d, f))), bad = [];
  for (const f of files) { const s = fs.readFileSync(f, 'utf8'); if (/import \* as TSL/.test(s) && (/TSL\.mx_noise_float/.test(s) || /\{[^{}]*\bmx_noise_float\b[^{}]*\} = TSL/.test(s))) bad.push(path.relative(WORLD, f)); }
  assert.ok(files.length > 100); assert.deepEqual(bad, []); });
