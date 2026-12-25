'use strict';
// hub-opening.test.js: node --test app/test/hub-opening.test.js. What makes the hub slow to open, kept out: its shaders are compiled before it shows, so a surface
// that writes a very long one, or a kind of thing that writes one for every mesh of it, is waited for. Nothing is drawn or compiled here; the causes are looked for.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const HUB = path.join(__dirname, '..', 'home', 'world', 'hub'), BUFFERS = 8;   // three counts a shape's attributes against this many, and one more for where each copy stands

// the files that take three's own noise, which writes out every corner of its lattice each time it is asked (./noise.js walks them in a loop: the same numbers)
const unrolled = (files) => Object.entries(files).filter(([, s]) => /TSL\s*\.\s*mx_noise_float/.test(s) || [...s.matchAll(/\{([^{}]*)\}\s*=\s*TSL\b/g)].some((m) => /\bmx_noise_float\b/.test(m[1]))).map(([f]) => f);
// the meshes of many copies three would write a shader of their own for: too many attributes, and a material that does not take the copies' places itself
const alone = (meshes, plain) => meshes.filter((m) => m.isInstancedMesh && Object.keys(m.geometry.attributes).length + 1 > BUFFERS && m.material.setupPosition === plain).map((m) => m.name);

test('no surface of the hub takes the noise that is long to compile, and one that does is found', () => {
  const later = ['noise.js', 'sun.js'], files = Object.fromEntries(fs.readdirSync(HUB).filter((f) => f.endsWith('.js') && !later.includes(f)).map((f) => [f, fs.readFileSync(path.join(HUB, f), 'utf8')]));   // sun.js: the sky, still to be changed
  assert.ok(Object.keys(files).length > 10); assert.deepEqual(unrolled(files), []);
  assert.deepEqual(unrolled({ a: 'const { vec3, mx_noise_float } = TSL;', b: 'const n = TSL.mx_noise_float(p);', c: "import { noise as mx_noise_float } from './noise.js';" }), ['a', 'b']);
});

test('the wild plants\' far patches share one shader, however many there are, and the near ones, whose lists change as one moves, are left to three', async () => {
  globalThis.self = globalThis; const said = console.error; console.error = () => {};   // the stones' picture is not fetched here
  try {
    const THREE = await import('../vendor/three/build/three.webgpu.js'), { wildPlants } = await import('../home/world/hub/garden_wild.js'), S = await import('../home/world/outside/scatter.js'), P = await import('../home/world/outside/plant.js');
    const group = new THREE.Group(), one = () => 1; wildPlants({ list: S.scatter({ seed: 51, keep: 90, field: P.plantAt() }), stands: () => true, land: { normalAt: () => [0, 1, 0], at: () => 0 }, yAt: () => 0, light: { U: { toSun: new THREE.Vector3(0, 1, 0) }, lit: one, fog: one, shadeOf: one, skin: one }, basic: () => new THREE.MeshBasicNodeMaterial(), group, tiles: [], geos: [], owned: [] });
    const plain = THREE.MeshBasicNodeMaterial.prototype.setupPosition, green = group.children.filter((m) => /^wild-green/.test(m.material.name)); assert.ok(green.length > 100, `${green.length} patches of plants`);
    const near = green.filter((m) => /^wild-near/.test(m.name)), far = green.filter((m) => !near.includes(m)); assert.ok(far.length > 100 && near.length > 0 && near.length < 20, `${far.length} far, ${near.length} near`);
    assert.deepEqual(alone(group.children.filter((m) => !near.includes(m)), plain), []); assert.equal(new Set(far.map((m) => m.material)).size, 1); assert.ok(near.every((m) => m.material.setupPosition === plain));
  } finally { console.error = said; }
});
