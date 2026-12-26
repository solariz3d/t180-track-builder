// own-environment.test.js: node --test app/test/own-environment.test.js. A scene somebody brings in: what the door refuses and what it lets through (app/core/environmentfile.js), and the ground
// under a click in it (app/preview/ownground.js). On the real page: app/test/own-environment-page.test.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../core/environmentfile.js'), O = require('../core/objects.js');
const { glbOf, sceneOf, plate, PNG } = require('./fixtures/own-environment.js');
const says = (bytes, words) => assert.throws(() => F.inspect(bytes), (e) => { assert.match(e.message, words); return true; });

test('a simple scene comes through, counted', () => { const g = F.inspect(glbOf(plate())); assert.deepEqual([g.triangles, g.objects, g.notes], [2, 1, []]); assert.equal(F.inspect(g.glb).triangles, 2); });
test('a file that is none, is cut short, or is damaged is refused with what to do', () => {
  const good = glbOf(plate()); for (const bad of [new Uint8Array(0), new TextEncoder().encode('this is no scene at all, only words'), good.slice(0, good.length - 9), good.slice(0, 40)]) says(bad, /Export it from Blender again/);
  const hurt = good.slice(); hurt.fill(7, 24, 60); says(hurt, /damaged/);
});
test('a file that points outside itself is refused, for a buffer and for a picture', () => {
  for (const uri of ['https://example.com/a.bin', 'a.bin', 'file:///c:/x', 'data:application/octet-stream;base64,AAAA']) { const j = plate(); j.json.buffers[0].uri = uri; says(glbOf(j), /nothing outside it is opened/); }
  const j = plate(); j.json.images = [{ uri: 'https://example.com/a.png' }]; says(glbOf(j), /nothing outside it is opened/);
});
test('a scene with no surface in it says so', () => { const j = plate(); delete j.json.nodes[0].mesh; says(glbOf(j), /nothing to stand on/); });
test('shapes that reach past the end of the file are refused', () => { const j = plate(); j.json.bufferViews[0].byteLength = 1e6; says(glbOf(j), /cut short/); });
test('a scene of far too many triangles is refused with their number, however small its file is', () => {
  const j = sceneOf([{ positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1]), indices: new Uint16Array(300000) }]), of = (n) => { j.json.nodes = Array.from({ length: n }, () => ({ mesh: 0 })); j.json.scenes[0].nodes = j.json.nodes.map((_, i) => i); return glbOf(j); };
  assert.equal(F.inspect(of(200)).triangles, 2e7); says(of(201), /20\.1 million triangles; the most is 20 million/);
});
test('a count larger than the bytes there are is refused before room is made for it', () => { const j = plate(); j.json.accessors[0].count = 2 ** 27; says(glbOf(j), /damaged/); delete j.json.accessors[0].bufferView; says(glbOf(j), /damaged/); });
test('objects that hang in a ring are refused', () => { const j = plate(); j.json.nodes = [{ mesh: 0, children: [1] }, { children: [0] }]; says(glbOf(j), /tangled/); });
test('a packed file names the switch to turn off', () => { const j = plate(); j.json.extensionsRequired = ['KHR_draco_mesh_compression']; says(glbOf(j), /Compression/); });
test('a picture is measured before it is opened, and one that is far too large is refused', () => {
  const j = plate(PNG(64, 32)); assert.deepEqual(F.inspect(glbOf(j)).pictures, [[64, 32]]); says(glbOf(plate(PNG(60000, 60000))), /60000 x 60000/); says(glbOf(plate(new Uint8Array(40))), /not a PNG/);
});
test('lights, cameras, movements and skins do not come through', () => {
  const j = plate(); Object.assign(j.json, { cameras: [{}], animations: [{}], skins: [{}], extensions: { KHR_lights_punctual: { lights: [{}] } }, extensionsUsed: ['KHR_lights_punctual', 'KHR_materials_unlit'] }); Object.assign(j.json.nodes[0], { camera: 0, skin: 0, extensions: { KHR_lights_punctual: { light: 0 } } });
  const g = F.inspect(glbOf(j)).glb, out = JSON.parse(new TextDecoder().decode(g.subarray(20, 20 + new DataView(g.buffer).getUint32(12, true)))); assert.deepEqual([out.cameras, out.animations, out.skins, out.extensions, out.nodes[0], out.extensionsUsed], [undefined, undefined, undefined, undefined, { mesh: 0 }, ['KHR_materials_unlit']]);
});
test('the same file is the same environment everywhere, and a list of pieces has a stamp of its own', async () => {
  const sha = await F.shaOf(glbOf(plate())), one = F.pieceOf(sha); assert.match(F.idOf(sha), /^own-[0-9a-f]{28}$/); assert.ok(F.isOwn(F.idOf(sha))); assert.equal(await F.stampOf([one]), sha);
  const two = await F.stampOf([one, { ...one, at: [10, 0, 0] }]); assert.match(two, /^[0-9a-f]{64}$/); assert.notEqual(two, sha); assert.notEqual(await F.stampOf([{ ...one, turn: 1 }]), sha);
});

test('a press through the opening of a gate means the gate, turned and sized as it stands; beside it, behind it or over it does not', () => {
  const box = { lo: [-24, 0, -2], hi: [24, 18, 2] }, p = { at: [100, 5, -40], turn: Math.PI / 2, size: 2 }, ray = (origin, dir) => ({ origin, dir });   // turned a quarter: 96 m wide along z now, 8 m thick along x
  const t = O.through(p, box, ray([0, 15, -40], [1, 0, 0])); assert.ok(Math.abs(t - 96) < 0.51, `${t}`);
  assert.equal(O.through(p, box, ray([0, 15, 20], [1, 0, 0])), Infinity); assert.equal(O.through(p, box, ray([0, 15, -40], [-1, 0, 0])), Infinity); assert.equal(O.through(p, box, ray([0, 60, -40], [1, 0, 0])), Infinity);
  assert.ok(O.through(p, box, ray([0, 15, 5], [1, 0, 0])) < 100, 'near its end, where one that was not turned would have been missed');
});

const FLAT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], up = (y) => { const m = FLAT.slice(); m[13] = y; return m; };
const quad = (s) => ({ positions: new Float32Array([-s, 0, -s, s, 0, -s, s, 0, s, -s, 0, s]), indices: new Uint16Array([0, 2, 1, 0, 3, 2]) });
test('a click meets the nearest surface: the bridge from above, the ground from under it', async () => {
  const { groundOfShapes } = await import('../preview/ownground.js'), g = await groundOfShapes([{ ...quad(500), matrix: FLAT }, { ...quad(20), matrix: up(30) }]);
  assert.deepEqual(g.hit({ origin: [3, 100, 4], dir: [0, -1, 0] }).pos.map(Math.round), [3, 30, 4]); assert.deepEqual(g.hit({ origin: [3, 20, 4], dir: [0, -1, 0] }).pos.map(Math.round), [3, 0, 4]); assert.equal(g.hit({ origin: [3, 100, 4], dir: [0, 1, 0] }), null);
  assert.equal(g.under(3, 100, 4).y, 30); assert.equal(g.under(3, 10, 4).y, 0); assert.equal(g.under(9000, 10, 4).kind, 'none'); assert.ok(Math.abs(g.stand(3, 0, 4, 0) - 0.3) < 1e-6);
});
test('a slanting ray over many small hills meets what a search through every triangle meets', async () => {
  const { groundOfShapes } = await import('../preview/ownground.js'), n = 60, P = [], I = [], h = (x, z) => 8 * Math.sin(x / 17) * Math.cos(z / 23); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = i * 10 - 300, z = j * 10 - 300; P.push(x, h(x, z), z); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  const s = { positions: new Float32Array(P), indices: new Uint32Array(I), matrix: FLAT }, g = await groundOfShapes([s]), alone = await Promise.all(Array.from({ length: I.length / 3 }, (_, t) => groundOfShapes([{ ...s, indices: new Uint32Array(I.slice(t * 3, t * 3 + 3)) }])));
  for (const [o, d] of [[[-280, 60, -250], [0.8, -0.12, 0.6]], [[250, 25, 200], [-0.7, -0.05, -0.7]], [[0, 90, 290], [0.05, -0.2, -0.97]]]) { const all = alone.map((q) => q.hit({ origin: o, dir: d })).filter(Boolean).map((q) => Math.hypot(...q.pos.map((v, k) => v - o[k]))), got = g.hit({ origin: o, dir: d });
    assert.equal(!!got, all.length > 0); if (got) assert.ok(Math.abs(Math.hypot(...got.pos.map((v, k) => v - o[k])) - Math.min(...all)) < 0.01); }
});
