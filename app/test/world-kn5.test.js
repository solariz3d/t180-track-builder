// world-kn5.test.js: node --test app/test/world-kn5.test.js. The world's kn5 reader (app/home/world/kn5car.js, L319 A), which reads a car's kn5 in the
// hub's page (bytes, no Buffer, no fs), checked against the builder's own readers on a kn5 the builder's own writer makes: world positions against
// tools/kn5.cjs readKn5 (exactly), textures and materials against app/preview/kn5look.js readLook (exactly). No car file is used.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { readCar, Kn5Error } = require('../home/world/kn5car.js');
const { writeKn5 } = require('../../src/export/kn5write.js');
const { readKn5 } = require('../../tools/kn5.cjs');
const { readLook } = require('../preview/kn5look.js');

const I16 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const rotY = (deg, t = [0, 0, 0]) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, t[0], t[1], t[2], 1]; };
const mesh = (name, material, P, N, UV, idx, extra = {}) => ({ type: 'mesh', name, material, positions: new Float32Array(P), normals: new Float32Array(N), uvs: new Float32Array(UV),
  indices: new Uint16Array(idx), castShadows: true, visible: true, transparent: false, renderable: true, ...extra });
// a car-shaped little scene: a body under a turned, moved dummy, a glass mesh marked transparent, a hidden mesh, two textures and two materials
function carScene() {
  return {
    textures: [{ name: 'body.dds', data: Buffer.from('DDS fake body') }, { name: 'glass.dds', data: Buffer.from('DDS fake glass!') }],
    materials: [
      { name: 'body', shader: 'ksPerPixelMultiMap', alphaBlend: 0, alphaTested: false, depthMode: 0,
        props: [{ name: 'ksSpecularEXP', value: [40] }, { name: 'ksEmissive', value: [0, 0.5, 1] }], samplers: [{ name: 'txDiffuse', slot: 0, texture: 'body.dds' }] },
      { name: 'glass', shader: 'ksPerPixelAlpha', alphaBlend: 1, alphaTested: true, depthMode: 0, props: [], samplers: [{ name: 'txDiffuse', slot: 0, texture: 'glass.dds' }] },
    ],
    root: { type: 'dummy', name: 'car', matrix: I16.slice(), children: [
      { type: 'dummy', name: 'body_root', matrix: rotY(90, [1, 0.5, -2]), children: [
        mesh('body', 0, [0, 0, 0, 2, 0, 0, 2, 0, -1, 0, 1, -1], [0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1], [0, 0, 1, 0, 1, 0.25, 0, 0.75], [0, 1, 2, 0, 2, 3]),
      ] },
      mesh('glass', 1, [0, 1, 0, 1, 1, 0, 0, 2, 0], [0, 0, 1, 0, 0, 1, 0, 0, 1], [0.1, 0.2, 0.3, 0.4, 0.5, 0.6], [0, 1, 2], { transparent: true }),
      mesh('hidden', 0, [0, 0, 0, 1, 0, 0, 0, 0, 1], [0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 0, 0, 0, 0, 0], [0, 1, 2], { visible: false }),
    ] },
  };
}
const bytesOf = (buf) => new Uint8Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));   // a plain Uint8Array, as the page has
function viaFile(buf, fn) { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'world-kn5-')), f = path.join(d, 'car.kn5'); try { fs.writeFileSync(f, buf); return fn(f); } finally { fs.rmSync(d, { recursive: true, force: true }); } }

test('every mesh\'s world positions equal the builder\'s readKn5, value for value', () => {
  const buf = writeKn5(carScene()), car = readCar(bytesOf(buf)), ref = viaFile(buf, readKn5);
  assert.equal(car.meshes.length, ref.meshes.length);
  car.meshes.forEach((m, i) => { assert.equal(m.name, ref.meshes[i].name); assert.deepEqual([...m.positions], [...ref.meshes[i].pos]); assert.deepEqual([...m.indices], [...ref.meshes[i].idx]); });
});

test('textures and materials equal the builder\'s readLook: names, bytes, shaders, flags, properties, samplers', () => {
  const buf = writeKn5(carScene()), car = readCar(bytesOf(buf)), look = readLook(buf);
  assert.deepEqual(car.textures.map((t) => [t.name, [...t.bytes]]), look.textures.map((t) => [t.name, [...t.bytes]]));
  assert.deepEqual(car.materials, look.materials);
});

test('normals are turned by the dummies (not moved) and unit length; uvs are kept as stored; the flags are read', () => {
  const car = readCar(bytesOf(writeKn5(carScene())));
  const body = car.meshes[0], n = [...body.normals.subarray(6, 9)];   // the third vertex's normal (1,0,0), turned 90 degrees about Y -> (0,0,-1)
  assert.ok(Math.abs(n[0]) < 1e-6 && Math.abs(n[1]) < 1e-6 && Math.abs(n[2] + 1) < 1e-6, `got ${n}`);
  assert.deepEqual([...body.uvs.subarray(0, 4)].map((x) => +x.toFixed(6)), [0, 1, 1, 1]);   // the writer stores 1 - v
  assert.equal(body.material, 0); assert.equal(body.path, '/car/body_root');
  assert.deepEqual(car.meshes.map((m) => [m.name, m.visible, m.transparent]), [['body', true, false], ['glass', true, true], ['hidden', false, false]]);
});

test('a short file, a missing magic, an unknown node class and bytes after the tree are refused with where', () => {
  const buf = writeKn5(carScene()), b = bytesOf(buf);
  assert.throws(() => readCar(b.subarray(0, b.length - 30)), (e) => e instanceof Kn5Error && /ends inside/.test(e.message));
  assert.throws(() => readCar(new Uint8Array(12)), (e) => e instanceof Kn5Error && /sc6969/.test(e.message));
  const extra = new Uint8Array(b.length + 3); extra.set(b);
  assert.throws(() => readCar(extra), (e) => e instanceof Kn5Error && /3 bytes after the node tree/.test(e.message));
  // the root node's class is the int32 right after the materials; set it to 3
  const at = findRoot(b), bad = b.slice(); new DataView(bad.buffer).setInt32(at, 3, true);
  assert.throws(() => readCar(bad), (e) => e instanceof Kn5Error && /node class 3/.test(e.message));
});

// the offset of the root node: the first int32 1 followed by the root's name ("car", length 3)
function findRoot(b) { const v = new DataView(b.buffer, b.byteOffset, b.byteLength); for (let o = 6; o < b.length - 11; o++) if (v.getInt32(o, true) === 1 && v.getInt32(o + 4, true) === 3 && String.fromCharCode(b[o + 8], b[o + 9], b[o + 10]) === 'car') return o; throw new Error('no root'); }

// ---- a skin's pictures over the kn5's textures (the world's texture path): AC matches a skin file to a texture by its whole name, case aside ----
const { skinOverrides } = require('../home/world/kn5car.js');
test('a skin picture replaces the kn5 texture of the same name, whatever its case, and keeps its own path', () => {
  const used = new Set(['body_d.dds', 'livery.png']);
  const m = skinOverrides(['C:\\ac\\content\\cars\\x\\skins\\red\\BODY_D.DDS', 'C:/ac/content/cars/x/skins/red/Livery.PNG', 'C:\\ac\\content\\cars\\x\\skins\\red\\preview.jpg'], used);
  assert.deepEqual([...m.entries()], [['body_d.dds', 'C:\\ac\\content\\cars\\x\\skins\\red\\BODY_D.DDS'], ['livery.png', 'C:/ac/content/cars/x/skins/red/Livery.PNG']]);
});
test('a skin picture whose name differs only by its extension, and an empty skin, replace nothing', () => {
  const used = new Set(['body_d.dds']);
  assert.equal(skinOverrides(['C:\\s\\body_d.png', 'C:\\s\\body_d.dds.bak'], used).size, 0);
  assert.equal(skinOverrides([], used).size, 0);
  assert.throws(() => skinOverrides(null, used), /skinOverrides: needs the skin's file list/);
});

// ---- the car's meshes merged by material (one draw a material), off the page's thread in the world's worker ----
const { mergeByMaterial } = require('../home/world/kn5car.js');
const part = (material, pts, visible = true) => ({ material, visible, positions: new Float32Array(pts.flat()), normals: new Float32Array(pts.length * 3).fill(1), uvs: new Float32Array(pts.length * 2).fill(0.5), indices: [0, 1, 2] });
test('meshes of one material become one, each one\'s indices moved past the vertices before it; the bounds are of what is shown', () => {
  const m = mergeByMaterial([part(0, [[0, 0, 0], [1, 0, 0], [0, 1, 0]]), part(1, [[5, 5, 5], [6, 5, 5], [5, 6, 5]]), part(0, [[0, 0, 2], [1, 0, 2], [0, -1, 2]]), part(0, [[99, 99, 99], [99, 99, 99], [99, 99, 99]], false)]);
  assert.deepEqual(m.groups.map((g) => g.material), [0, 1]);
  assert.deepEqual([...m.groups[0].indices], [0, 1, 2, 3, 4, 5]);
  assert.deepEqual([...m.groups[0].positions].slice(9), [0, 0, 2, 1, 0, 2, 0, -1, 2]);
  assert.equal(m.groups[0].normals.length, 18); assert.equal(m.groups[0].uvs.length, 12);
  assert.ok(m.groups[0].indices instanceof Uint32Array);
  assert.deepEqual(m.bounds, { lo: [0, -1, 0], hi: [6, 6, 5] });
});
test('a car with no shown mesh merges to nothing, with no bounds', () => {
  assert.deepEqual(mergeByMaterial([]), { groups: [], bounds: null });
  assert.deepEqual(mergeByMaterial([part(0, [[1, 1, 1], [1, 1, 1], [1, 1, 1]], false)]), { groups: [], bounds: null });
});
