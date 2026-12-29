// paint_stickers.test.js: node --test test/paint_stickers.test.js. The graphics of a skin as the game wears them (src/paint/skin/stickers.js): the model is read back by the hub's own reader.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { modelFor, blockFor, blockOf, withStickers, fitted } = require('../src/paint/skin/stickers.js'), { filesOf, PREVIEW } = require('../src/paint/skin/index.js'), { readCar } = require('../app/home/world/kn5car.js'), { decodeDds } = require('../src/lookmatch/dds.js');
const { encodeJpeg } = require('./texture_jpeg_encoder.js');

const part = (more = {}, z = 0) => ({ finish: null, colour: '#ff0000', picture: null, level: 0, positions: Float32Array.from([1, 0, z, 1, 0, z + 1, 1, 1, z + 1, 1, 1, z]), normals: Float32Array.from([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0]), uvs: Float32Array.from([0, 1, 1, 1, 1, 0, 0, 0]), indices: Uint16Array.from([0, 1, 2, 0, 2, 3]), ...more });
const one = (p, pictures = {}) => ({ levels: 1, parts: [].concat(p), pictures }), photo = { width: 16, height: 16, rgba: new Uint8Array(1024).map((_, i) => (i % 4 === 3 ? 255 : (i >> 6) * 16)) };   // black above, light below
const back = async (g) => { const m = await modelFor(g); return { ...m, car: readCar(m.bytes) }; }, near = (a, b, by) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= by, `${a} is not ${b}`));
/** the colour the game finds at a corner */
const colourAt = (car, mesh, i) => { const s = car.materials[mesh.material].samplers.find((q) => q.name === 'txDiffuse'), t = decodeDds(car.textures.find((q) => q.name === s.texture).bytes), fr = (v) => v - Math.floor(v), x = Math.floor(fr(mesh.uvs[2 * i]) * t.width), y = Math.floor(fr(mesh.uvs[2 * i + 1]) * t.height); return [...t.rgba.subarray(4 * (y * t.width + x), 4 * (y * t.width + x) + 3)]; };

test('all of one finish is one mesh, whatever its colours, and each corner has its own colour', async () => {
  const cs = ['#ff0000', '#00ff00', '#123456', '#ffffff', '#000000'], { car, looks } = await back(cs.map((colour, i) => one(part({ colour, finish: 'chrome' }, 3 * i)))); assert.deepEqual(car.meshes.map((m) => m.name), ['T180_STICKER_chrome_1']); assert.deepEqual(looks, [{ pieces: ['T180_STICKER_chrome_1'], slot: 'txDiffuse', finish: 'chrome', white: true }]);
  const m = car.meshes[0]; assert.equal(m.positions.length, 60); for (let i = 0; i < 20; i++) { const c = cs[Math.floor(m.positions[3 * i + 2] / 3)]; near(colourAt(car, m, i), [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)), 6); }
});
test('the triangles are where they were laid, and a photograph stands the right way up', async () => {
  const { car } = await back([one(part({ colour: null, picture: 'p0' }), { p0: photo })]), m = car.meshes[0], p = part(); assert.deepEqual([...m.positions], [...p.positions]); assert.deepEqual([...m.indices], [...p.indices]); assert.equal(car.materials[0].alphaBlend, 1); assert.equal(m.name, 'T180_STICKER_plain_1');
  const v = (y) => [...Array(4).keys()].filter((i) => m.positions[3 * i + 1] === y).map((i) => m.uvs[2 * i + 1])[0], t = decodeDds(car.textures[0].bytes); assert.ok(v(0) > v(1), 'the first row of a picture is at v = 0, and belongs on top'); assert.ok(t.rgba[0] < 20 && t.rgba[4 * 16 * 15] > 220);
});
test('a graphic over another is lifted over it, one beside it is not', async () => {
  const { car } = await back([one(part({ finish: 'gloss' })), one(part({ finish: 'matte' })), one(part({ finish: 'pearl' }, 3))]), x = (k) => car.meshes.find((m) => m.name.includes(k)).positions[0]; assert.equal(x('gloss'), 1); assert.ok(x('matte') > 1.0003 && x('matte') < 1.001); assert.equal(x('pearl'), 1);
});
test('more corners than a mesh may have go into a second one, and none is lost', async () => {
  const n = 30000, positions = new Float32Array(9 * n), normals = new Float32Array(9 * n), indices = new Uint32Array(3 * n); for (let t = 0; t < n; t++) { positions.set([1, t, 0, 1, t, 1, 1, t + 0.5, 0], 9 * t); normals.set([1, 0, 0, 1, 0, 0, 1, 0, 0], 9 * t); indices.set([3 * t, 3 * t + 1, 3 * t + 2], 3 * t); }
  const { car } = await back([one(part({ positions, normals, uvs: new Float32Array(6 * n), indices }))]); assert.equal(car.meshes.length, 2); assert.ok(car.meshes.every((m) => m.positions.length / 3 <= 65535)); assert.equal(car.meshes.reduce((k, m) => k + m.indices.length, 0), 3 * n); assert.equal(new Set(car.meshes.map((m) => m.name)).size, 2);
});
test('what is clear in a picture takes the colour beside it, so no dark line stands round its edge, at any size', () => {
  const W = 24, img = { width: W, height: W, rgba: new Uint8Array(4 * W * W) }; for (let y = 8; y < 16; y++) for (let x = 8; x < 16; x++) img.rgba.set([200, 40, 10, 255], 4 * (y * W + x));
  const f = fitted(img); assert.ok([16, 32].includes(f.width)); for (let i = 0; i < f.rgba.length; i += 4) near([...f.rgba.subarray(i, i + 3)], [200, 40, 10], 2); assert.equal(f.rgba[3], 0);
});

const JOB = { title: 'A', pictures: [], preview: encodeJpeg({ width: PREVIEW.width, height: PREVIEW.height, rgba: new Uint8Array(4 * PREVIEW.width * PREVIEW.height).fill(90) }, { quality: 50 }), layers: Uint8Array.of(1) }, THEIRS = '[LIGHT_1]\nMESH = a\n';
const save = async (stickers, base = '') => { const f = await filesOf({ ...JOB, stickers, finish: { body: 'gloss' } }, base, { kn5: 'the_car.kn5' }), of = (p) => f.find((q) => q.path === p); return { ini: new TextDecoder().decode(of('skin/ext_config.ini').bytes), model: of('skin/t180_stickers.kn5') }; };
test('a saved skin has the model and hangs it on the car, by the names that are in the model', async () => {
  const { ini, model } = await save([one(part({ finish: 'matte' }))], THEIRS); assert.ok(ini.startsWith(THEIRS)); assert.match(ini, /\[MODEL_REPLACEMENT_\.\.\.\]\nFILE = the_car\.kn5\nINSERT = t180_stickers\.kn5\nINSERT_AFTER = WHEEL_LF\n/); assert.equal(ini.match(/^\[INCLUDE/gm).length, 1);
  const names = [...ini.matchAll(/^MESHES = (.*)$/gm)].map((m) => m[1]); assert.deepEqual(names, readCar(model.bytes).meshes.map((m) => m.name)); assert.match(ini, /Matte\]\nCarPaintMaterial =\nMESHES = T180_STICKER_matte_1\nRESOURCE_1 = txMaps\nRESOURCE_COLOR_1 = 0, 0, 0\n/);
});
test('saved again and again there is one block; with none left it is gone, and where nothing is said it comes along', async () => {
  const a = (await save([one(part({ finish: 'matte' }))], THEIRS)).ini, b = (await save([one(part({ finish: 'chrome' }))], a)).ini; assert.equal(b.match(/MODEL_REPLACEMENT/g).length, 1); assert.doesNotMatch(b, /matte/);
  const none = await save([], b); assert.doesNotMatch(none.ini, /T-180 graphics|MODEL_REPLACEMENT|T180_STICKER/); assert.equal(none.model.bytes.length, 0); assert.ok(none.ini.startsWith(THEIRS)); const kept = await save(undefined, b); assert.equal(blockOf(kept.ini), blockOf(b)); assert.equal(kept.model, undefined);
});
test('another maker\'s model section and everything beside ours stays letter for letter, also where our block is cut short', () => {
  const other = '[MODEL_REPLACEMENT_...]\r\nFILE = the_car.kn5\r\nINSERT = theirs.kn5\r\n', b = blockFor('the_car.kn5', []); assert.equal(withStickers(withStickers(other, b), null), other); assert.equal(withStickers(withStickers(other, b).replace(/; T-180 graphics: to here\n/, ''), null), other);
  for (const bad of ['', '../a.kn5', 'a.kn5\n[X]', 'a,b.kn5', 'a.dds', undefined]) assert.throws(() => blockFor(bad, []), /cannot be named/);
});
