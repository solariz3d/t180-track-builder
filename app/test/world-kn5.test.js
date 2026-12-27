// world-kn5.test.js: node --test app/test/world-kn5.test.js. The world's kn5 reader (app/home/world/kn5car.js, L319 A), which reads a car's kn5 in the
// hub's page (bytes, no Buffer, no fs), checked against the builder's own readers on a kn5 the builder's own writer makes: world positions against
// tools/kn5.cjs readKn5 (exactly), textures and materials against app/preview/kn5look.js readLook (exactly). No car file is used.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { readCar, shownPictures, Kn5Error } = require('../home/world/kn5car.js');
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
// ---- L361 (his 16:32): the car's wheel assembly from its own node tree, as AC animates it: under WHEEL_xx spins, under SUSP_xx or HUB_xx steers ----
const { assemblyOf } = require('../home/world/kn5car.js');
const tr = (t) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, t[0], t[1], t[2], 1];
const box = (name, material, P) => mesh(name, material, P.flat(), P.flatMap(() => [0, 1, 0]), P.flatMap(() => [0, 0]), [0, 1, 2]);
// LF: a suspension (moved) holding a wheel (moved again) with a tyre, and a mount of its own; RR: a wheel with no suspension, named in lower case;
// RF: a suspension with nothing under it; LR: no dummy at all. A body mesh at the root
function assemblyScene() {
  return { textures: [], materials: [{ name: 'm', shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0, props: [], samplers: [] }],
    root: { type: 'dummy', name: 'car', matrix: I16.slice(), children: [
      box('body', 0, [[0, 0.5, 0], [1, 0.5, 0], [0, 0.5, 1]]),
      { type: 'dummy', name: 'SUSP_LF', matrix: tr([0.8, 0.4, 1.4]), children: [
        box('mount', 0, [[0, 0.3, 0], [0.1, 0.3, 0], [0, 0.5, 0.1]]),
        { type: 'dummy', name: 'WHEEL_LF', matrix: tr([0.05, 0, 0]), children: [box('tyre', 0, [[0, 0.35, 0], [0, -0.35, 0], [0.1, 0, 0.36]])] } ] },
      { type: 'dummy', name: 'SUSP_RF', matrix: tr([-0.8, 0.4, 1.4]), children: [] },
      { type: 'dummy', name: 'wheel_rr', matrix: tr([-0.8, 0.4, -1.4]), children: [box('tyre_rr', 0, [[0, 0.3, 0], [0, -0.3, 0], [0, 0, 0.3]])] },
    ] } };
}
test('readCar lists every dummy with its world matrix: its own times its parents\'', () => {
  const car = readCar(bytesOf(writeKn5(assemblyScene())));
  const w = car.dummies.find((d) => d.name === 'WHEEL_LF');
  assert.deepEqual(car.dummies.map((d) => d.name), ['car', 'SUSP_LF', 'WHEEL_LF', 'SUSP_RF', 'wheel_rr']);
  assert.equal(w.path, '/car/SUSP_LF');
  assert.deepEqual(w.m.slice(12, 15).map((x) => +x.toFixed(5)), [0.85, 0.4, 1.4]);
});
test('a mesh under a WHEEL_ dummy is that corner\'s wheel, under its SUSP_ only its carrier, elsewhere the body', () => {
  const car = readCar(bytesOf(writeKn5(assemblyScene()))), { tagOf } = assemblyOf(car), by = (n) => tagOf(car.meshes.find((m) => m.name === n));
  assert.equal(by('tyre'), 1, 'LF wheel (1 + 0), though it also hangs under SUSP_LF');
  assert.equal(by('mount'), 5, 'LF carrier (5 + 0)');
  assert.equal(by('tyre_rr'), 4, 'RR wheel (1 + 3), its dummy named in lower case');
  assert.equal(by('body'), 0);
});
test('each corner: the wheel\'s origin, axle and radius, the steer axis through the wheel\'s own centre (the swivel hinge), a missing dummy null', () => {
  const { corners } = assemblyOf(readCar(bytesOf(writeKn5(assemblyScene()))));
  const [lf, rf, lr, rr] = corners, r5 = (a) => a.map((x) => +x.toFixed(5));
  assert.deepEqual(corners.map((c) => c.name), ['LF', 'RF', 'LR', 'RR']);
  assert.deepEqual(r5(lf.wheel.o), [0.85, 0.4, 1.4]); assert.deepEqual(r5(lf.wheel.axis), [1, 0, 0]);
  assert.equal(+lf.wheel.r.toFixed(5), 0.36, 'the farthest vertex from the axle, along it ignored');
  assert.deepEqual([lf.wheel.meshes, lf.wheel.verts, lf.susp.meshes, lf.susp.verts], [1, 3, 1, 3]);
  assert.deepEqual(r5(lf.pivot), [0.85, 0.4, 1.4], 'the steer axis through the wheel\'s centre, though its suspension sits 0.05 m inboard');
  assert.equal(rf.wheel, null); assert.deepEqual([rf.susp.meshes, rf.susp.verts], [0, 0]); assert.equal(rf.pivot, null, 'no WHEEL_ dummy: no steer axis, the corner stays still');
  assert.deepEqual([lr.wheel, lr.susp, lr.pivot], [null, null, null], 'no dummy: nothing');
  assert.equal('hub' in lr, false, 'only WHEEL_ and SUSP_ move, as AC moves them');
  assert.deepEqual(r5(rr.pivot), [-0.8, 0.4, -1.4], 'no carrier: the wheel\'s own origin');
});
// LF: a wheel under its suspension, and a HUB_ dummy holding a part; RF: a suspension holding a part, with no wheel under it
function stillScene() {
  return { textures: [], materials: [{ name: 'm', shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0, props: [], samplers: [] }],
    root: { type: 'dummy', name: 'car', matrix: I16.slice(), children: [
      { type: 'dummy', name: 'SUSP_LF', matrix: tr([0.8, 0.4, 1.4]), children: [
        { type: 'dummy', name: 'WHEEL_LF', matrix: I16.slice(), children: [box('tyre', 0, [[0, 0.35, 0], [0, -0.35, 0], [0.1, 0, 0.36]])] } ] },
      { type: 'dummy', name: 'HUB_LF', matrix: tr([0.8, 0.4, 1.4]), children: [box('hubpart', 0, [[0, 0.1, 0], [0.1, 0.1, 0], [0, 0.2, 0.1]])] },
      { type: 'dummy', name: 'SUSP_RF', matrix: tr([-0.8, 0.4, 1.4]), children: [box('rf_mount', 0, [[0, 0.3, 0], [-0.1, 0.3, 0], [0, 0.5, 0.1]])] },
    ] } };
}
test('a corner with no WHEEL_ dummy stays still: what hangs under its SUSP_ is the body, and so is what hangs under a HUB_', () => {
  const car = readCar(bytesOf(writeKn5(stillScene()))), { tagOf, corners } = assemblyOf(car), by = (n) => tagOf(car.meshes.find((m) => m.name === n));
  assert.equal(by('tyre'), 1, 'LF wheel');
  assert.equal(by('rf_mount'), 0, 'RF has no wheel: its mount does not steer');
  assert.equal(by('hubpart'), 0, 'a HUB_ dummy moves nothing');
  assert.deepEqual([corners[1].wheel, corners[1].pivot], [null, null]);
  assert.deepEqual([corners[1].susp.meshes, corners[1].susp.verts], [0, 0], 'a still corner\'s carrier counts nothing that moves');
});
// L361 shaft (car#14's half-shaft swung out through the body): LF and RF, each a 0.2 m tyre under its SUSP_, and under the SUSP_ a shaft reaching
// 0.35 m inboard past the tyre's inner face, a cover 0.05 m past both faces, and a stub 0.19 m past the inner face; without RF, only LF
function shaftScene(withRF = true) {
  const corner = (s, x) => ({ type: 'dummy', name: `SUSP_${s}`, matrix: tr([x, 0.4, 1.4]), children: [
    { type: 'dummy', name: `WHEEL_${s}`, matrix: I16.slice(), children: [box(`tyre_${s}`, 0, [[-0.1, 0.3, 0], [0.1, -0.3, 0], [0, 0, 0.3]])] },
    box(`shaft_${s}`, 0, [[-0.05 * Math.sign(x), 0, 0], [-0.45 * Math.sign(x), 0.02, 0], [-0.45 * Math.sign(x), 0, 0.02]]),
    box(`cover_${s}`, 0, [[-0.15, 0.2, 0], [0.15, 0.2, 0], [0, 0.3, 0.1]]),
    box(`stub_${s}`, 0, [[0, 0.1, 0], [-0.29 * Math.sign(x), 0.1, 0], [0, 0.15, 0.05]]) ] });
  return { textures: [], materials: [{ name: 'm', shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0, props: [], samplers: [] }],
    root: { type: 'dummy', name: 'car', matrix: I16.slice(), children: withRF ? [corner('LF', 0.8), corner('RF', -0.8)] : [corner('LF', 0.8)] } };
}
test('a SUSP_ part reaching inboard past its tyre\'s inner face by more than the tyre is wide stays on the body; a cover or a shorter part steers', () => {
  const car = readCar(bytesOf(writeKn5(shaftScene()))), { tagOf, corners } = assemblyOf(car), by = (n) => tagOf(car.meshes.find((m) => m.name === n));
  assert.deepEqual(['shaft_LF', 'cover_LF', 'stub_LF', 'tyre_LF'].map(by), [0, 5, 5, 1], 'LF: inboard is -x');
  assert.deepEqual(['shaft_RF', 'cover_RF', 'stub_RF', 'tyre_RF'].map(by), [0, 6, 6, 2], 'RF: inboard is +x');
  assert.deepEqual([corners[0].susp.meshes, corners[0].susp.verts, corners[0].susp.held], [2, 6, 1], 'the held shaft is counted as held, not carried');
  const m = mergeByMaterial(car.meshes, tagOf); assert.equal([...m.groups[0].wheel].filter((t) => t === 0).length, 6, 'the two shafts merge as body');
});
test('with wheels on one side only, inboard is not known, and nothing is held', () => {
  const car = readCar(bytesOf(writeKn5(shaftScene(false)))), { tagOf, corners } = assemblyOf(car);
  assert.equal(tagOf(car.meshes.find((m) => m.name === 'shaft_LF')), 5);
  assert.equal(corners[0].susp.held, 0);
});
test('the merge carries each vertex\'s tag when asked, and only then; a tag that is not a function is refused', () => {
  const car = readCar(bytesOf(writeKn5(assemblyScene()))), { tagOf } = assemblyOf(car), m = mergeByMaterial(car.meshes, tagOf);
  assert.deepEqual([...m.groups[0].wheel], [0, 0, 0, 5, 5, 5, 1, 1, 1, 4, 4, 4]);
  assert.equal(mergeByMaterial(car.meshes).groups[0].wheel, undefined);
  assert.throws(() => mergeByMaterial(car.meshes, 'no'), /tagOf must be a function/);
  assert.throws(() => assemblyOf({ meshes: [] }), /a car from readCar/);
});

// some cars keep their paint in the detail picture, laid once over a grey base that holds only the shade in the corners: with the base alone they stood grey
const painted = (props) => ({ name: 'body', shader: 'ksPerPixelMultiMap', props: Object.entries(props).map(([name, v]) => ({ name, a: [v] })), samplers: [['txDiffuse', 'shade.dds'], ['txNormal', 'flat.dds'], ['txMaps', 'gloss.dds'], ['txDetail', 'paint.dds']].map(([name, texture], slot) => ({ name, slot, texture })) });
const shownBy = (props) => shownPictures(painted(props)).map((p) => p.texture);
test('a paint that lies in the detail picture, once over the whole car, is shown', () => assert.deepEqual(shownBy({ useDetail: 1, detailUVMultiplier: 1 }), ['shade.dds', 'flat.dds', 'paint.dds']));
test('a detail that is off, or a fine grain repeated over the car, is no paint', () => { for (const p of [{ useDetail: 0, detailUVMultiplier: 1 }, { useDetail: 1, detailUVMultiplier: 35 }, {}]) assert.deepEqual(shownBy(p), ['shade.dds', 'flat.dds']); });
