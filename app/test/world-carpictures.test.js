// world-carpictures.test.js: node --test app/test/world-carpictures.test.js. What nobody sees by looking: which of a car's pictures the world's worker brings (app/home/world/parse-worker.js),
// that the small ones for the intro come from there, and which materials the turntables' mirror may take without a compile (themes/og.js shaderKey). The car is made here; no car file is used.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const { writeKn5 } = require('../../src/export/kn5write.js');
const W = path.join(__dirname, '../home/world');

const dds = (side, fill) => { const b = Buffer.alloc(128 + side * side * 4, fill), u = (o, v) => b.writeUInt32LE(v >>> 0, o); b.fill(0, 0, 128); b.write('DDS ', 0, 'latin1'); u(4, 124); u(12, side); u(16, side); u(76, 32); u(80, 0x41); u(88, 32); u(92, 0xff0000); u(96, 0xff00); u(100, 0xff); u(104, 0xff000000); return b; };
const bytes = (buf) => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
function car() {
  const mat = (name, texture) => ({ name, shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0, props: [], samplers: [{ name: 'txDiffuse', slot: 0, texture }] });
  const mesh = (name, material) => ({ type: 'mesh', name, material, positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1]), normals: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), uvs: new Float32Array(6), indices: new Uint16Array([0, 1, 2]), castShadows: true, visible: true, transparent: false, renderable: true });
  return bytes(writeKn5({ textures: [{ name: 'Paint.dds', data: dds(8, 90) }, { name: 'seat.dds', data: dds(4, 40) }], materials: [mat('body', 'Paint.dds'), mat('seat', 'seat.dds')],
    root: { type: 'dummy', name: 'car', matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], children: [mesh('body', 0), mesh('seat', 1)] } }));
}
// the worker as the page starts it, its global stood in for; what it lays by is kept in `kept`
function worker() {
  const waits = new Map(), kept = [], self = { postMessage: (m) => { waits.get(m.id)(m); waits.delete(m.id); } }; self.self = self; let n = 0;
  const run = (f) => vm.runInThisContext(`(function (self, importScripts, module, require) {${fs.readFileSync(path.join(W, f), 'utf8')}\n})`, { filename: f })(self, (...l) => l.forEach(run), undefined, undefined);
  run('parse-worker.js');
  self.T180IntroKeep.putShape = async (r) => { kept.push(['shape', r]); }; self.T180IntroKeep.putSkin = async (...a) => { kept.push(['skin', ...a]); };
  return { kept, ask: (m) => new Promise((res) => { const id = ++n; waits.set(id, res); self.onmessage({ data: { id, bc: true, ...m } }); }) };
}
const names = (a) => a.car.textures.map((t) => t.name);

test('a picture all the skins cover is left in the file, and the answer says which', async () => {
  const a = await worker().ask({ kind: 'car', bytes: car(), spare: ['paint.dds', 'not_in_the_car.dds'] });
  assert.equal(a.ok, true, a.message); assert.deepEqual(names(a), ['seat.dds']); assert.deepEqual(a.car.spared, ['paint.dds']);
});
test('with no skin to cover them, all of the pictures come', async () => { const a = await worker().ask({ kind: 'car', bytes: car() }); assert.deepEqual(names(a), ['Paint.dds', 'seat.dds']); assert.deepEqual(a.car.spared, []); });
test('a picture left behind can be asked for alone', async () => { const a = await worker().ask({ kind: 'car', bytes: car(), only: ['paint.dds'] }); assert.deepEqual(names(a), ['Paint.dds']); assert.equal(a.car.groups, undefined); });
test('the intro\'s copy has the pictures that were left behind', async () => { const w = worker(); await w.ask({ kind: 'car', bytes: car(), spare: ['paint.dds'], keep: 'a_car' }); assert.deepEqual(Object.keys(w.kept[0][1].pics).sort(), ['paint.dds', 'seat.dds']); });
test('a skin\'s picture brings its small one only when it is asked for', async () => {
  const w = worker(), a = await w.ask({ kind: 'tex', bytes: bytes(dds(1024, 90)), light: true }); assert.equal(a.light.mips[0].width, 512); assert.equal(a.plan.mips[0].width, 1024);
  assert.equal((await w.ask({ kind: 'tex', bytes: bytes(dds(8, 90)) })).light, undefined);
});
test('a failure of a later answer is told, and the worker goes on', async () => { const w = worker(); assert.equal((await w.ask({ kind: 'image', bytes: new ArrayBuffer(4) })).ok, false); assert.equal((await w.ask({ kind: 'skin', car: 'a', skin: 'b', pics: {} })).ok, true); assert.deepEqual(w.kept.map((k) => k[0]), ['skin']); });

test('two sets of a car\'s pictures have one shader; another blend, cut, number of pictures or way to sample has not', async () => {
  const THREE = await import(pathToFileURL(path.join(W, '../../vendor/three/build/three.webgpu.js'))), { shaderKey } = await import(pathToFileURL(path.join(W, 'themes/og.js')));
  const geo = new THREE.BoxGeometry(), pic = (side) => { const t = new THREE.DataTexture(new Uint8Array(side * side * 4), side, side); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const of = (side, more = {}) => shaderKey(geo, new THREE.MeshPhysicalMaterial({ map: pic(side), roughness: 0.4, clearcoat: 1, ...more })), one = of(4);
  assert.equal(of(8), one); assert.equal(of(8, { roughness: 0.7 }), one);
  const far = pic(4); far.minFilter = THREE.LinearMipmapLinearFilter;
  for (const more of [{ transparent: true }, { alphaTest: 0.5 }, { normalMap: pic(4) }, { map: far }, { clearcoat: 0 }, { side: THREE.DoubleSide }]) assert.notEqual(of(4, more), one, JSON.stringify(Object.keys(more)));
});
