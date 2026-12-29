// paint_skin.test.js: node --test test/paint_skin.test.js. What a saved skin is made of (src/paint/skin/, src/texture/bc3.js). Every picture is made here; no car is read.
// The packed picture is read back by the reader the checker uses for the game's own files (src/lookmatch/dds.js), written before the packer and by another rule.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), zlib = require('node:zlib');
const { packBc3, bc3Size } = require('../src/texture/bc3.js'), { readDdsHeader } = require('../src/texture/dds.js'), { decodeDds } = require('../src/lookmatch/dds.js'), { decodePng } = require('../src/texture/png.js');
const { createSkins, bytesOf, folderFor, filesOf, PREVIEW } = require('../src/paint/skin/index.js'), { iniFor } = require('../src/paint/skin/finish.js');
const { encodeJpeg } = require('./texture_jpeg_encoder.js');

const image = (W, H, f) => { const rgba = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) rgba.set(f(x, y), (y * W + x) * 4); return { width: W, height: H, rgba }; };
const at = (img, x, y) => [...img.rgba.subarray(4 * (y * img.width + x), 4 * (y * img.width + x) + 4)];
const near = (a, b, by, what) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= by, `${what || ''} ${a} is not ${b}`));

test('a flat colour comes back within 2 of 255, whatever it is', async () => {
  for (const c of [[128, 128, 128, 255], [200, 16, 46, 0], [3, 250, 77, 130], [1, 2, 3, 4]]) near(at(decodeDds(await packBc3(image(8, 8, () => c))), 5, 6), c, 2);
});
test('the edge between two colours stays where it was, the right way round and up', async () => {
  const red = [220, 20, 30, 255], white = [250, 250, 250, 255], a = decodeDds(await packBc3(image(16, 8, (x) => (x < 6 ? red : white)))), b = decodeDds(await packBc3(image(16, 8, (x, y) => (y < 3 ? red : white))));   // (two colours to a block of 4 x 4: a third does not fit in one)
  near(at(a, 5, 0), red, 8); near(at(a, 6, 0), white, 8); near(at(a, 0, 7), red, 8); near(at(b, 9, 2), red, 8); near(at(b, 9, 3), white, 8);
});
test('the alpha is a mask of its own: it holds beside any colour, and no colour changes with it', async () => {
  const src = image(16, 16, (x, y) => [40 + 10 * x, 90, 200 - 9 * x, (x + y) % 2 ? 255 : 0]), back = decodeDds(await packBc3(src));
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { assert.equal(at(back, x, y)[3], at(src, x, y)[3]); near(at(back, x, y).slice(0, 3), at(src, x, y).slice(0, 3), 12); }
  const soft = image(4, 4, (x, y) => [9, 9, 9, 40 + 12 * (4 * y + x)]), b = decodeDds(await packBc3(soft)); for (let i = 0; i < 16; i++) assert.ok(Math.abs(b.rgba[4 * i + 3] - soft.rgba[4 * i + 3]) <= 13, `step ${i}`);
});
test('it says it is DXT5 with every smaller copy, and is as long as was said before', async () => {
  for (const [W, H, levels] of [[4, 4, 3], [64, 16, 7], [16, 32, 6]]) { const b = await packBc3(image(W, H, () => [9, 9, 9, 9])), h = readDdsHeader(b); assert.equal(h.fourCC, 'DXT5'); assert.equal(h.mipCount, levels); assert.deepEqual([h.width, h.height], [W, H]); assert.equal(b.length, bc3Size(W, H)); }
  assert.equal(bc3Size(4096, 4096), 22369776);
});
test('a smaller copy is as bright as the picture seen from afar', async () => {
  const b = await packBc3(image(16, 16, (x) => (x % 2 ? [255, 255, 255, 200] : [0, 0, 0, 100]))), small = decodeDds(b, 8); assert.equal(small.width, 8); near(at(small, 3, 3), [188, 188, 188, 150], 2);   // half the light, not half the number
  const thin = decodeDds(await packBc3(image(8, 4, (x) => (x < 4 ? [200, 0, 0, 255] : [0, 0, 200, 255]))), 1); near(at(thin, 0, 0), [148, 0, 148, 255], 3);
});
test('a size no card packs is refused', async () => {
  for (const [w, h] of [[0, 4], [6, 8], [2, 2], [16384, 4], [4.5, 4], [12, 12]]) assert.throws(() => bc3Size(w, h), /DDS|AC takes/);
  await assert.rejects(packBc3({ width: 8, height: 8, rgba: new Uint8Array(8) }), /8 bytes for 8×8/);
});
test('while it packs the page gets its frames, and the file is the same', async () => {
  let t = 0, rests = 0; const told = [], img = image(64, 64, (x, y) => [x * 4, y * 4, 99, 255]);
  const slow = await packBc3(img, { rest: async () => { rests++; }, slice: 3, now: () => (t += 1), told: (s) => told.push(s) });
  assert.ok(rests > 5); assert.equal(told.at(-1), 1); assert.ok(told.every((s, i) => !i || s >= told[i - 1])); assert.deepEqual(slow, await packBc3(img));
});

test('a folder name is plain, not one of Windows\' own, and not one that is taken', () => {
  assert.equal(folderFor('  Été Rouge #7! '), 'ete_rouge_7'); assert.equal(folderFor('CON'), 'skin_con'); assert.equal(folderFor('日本'), 'skin'); assert.equal(folderFor('../../x'), 'x');
  assert.equal(folderFor('Red', ['RED', 'red_2']), 'red_3'); assert.ok(folderFor('a'.repeat(300)).length <= 48);
});

test('a finish is a block of the patch\'s own for each kind', () => {
  assert.equal(iniFor({ body: 'matte', wing: 'chrome', nose: 'matte' }), '[INCLUDE: common/materials_carpaint.ini]\n[Material_CarPaint_Matte]\nCarPaintMaterial = body, nose\n\n[Material_CarPaint_Chrome]\nCarPaintMaterial = wing\n');
  assert.equal(iniFor({}), ''); assert.throws(() => iniFor({ body: 'shiny' }), /no finish/); for (const bad of ['a,b', 'a]\n[X', '', 'x;y']) assert.throws(() => iniFor({ [bad]: 'matte' }), /does not go in a list/);
});
test('the finish of the skin it was made from stays, but for the parts that got one here', () => {
  const base = '[INCLUDE: common/materials_carpaint.ini]\r\n[Material_CarPaint]\r\nCarPaintMaterial=body, wing ; both\r\nFlakesK = -0.1\r\n[Material_Glass]\r\nMaterials = glass\r\nFilmIOR = 2.2\r\n';
  assert.equal(iniFor({}, base), base);
  const one = iniFor({ BODY: 'pearl' }, base); assert.match(one, /CarPaintMaterial= wing ; both/); assert.match(one, /FlakesK = -0\.1/); assert.equal(one.match(/INCLUDE/g).length, 1); assert.match(one, /\[Material_CarPaint_Pearl\]\nCarPaintMaterial = BODY/);
  const both = iniFor({ body: 'pearl', wing: 'pearl' }, base); assert.ok(!both.includes('FlakesK')); assert.match(both, /FilmIOR = 2\.2/);
});

test('a finish that was taken off is gone from the file too', () => {
  const was = iniFor({ body: 'pearl', wing: 'chrome' }), now = iniFor({ wing: null }, was); assert.ok(!/wing/i.test(now)); assert.match(now, /Pearl\]\nCarPaintMaterial = body/);
});

const JPG = encodeJpeg(image(PREVIEW.width, PREVIEW.height, (x) => (x > 250 && x < 770 ? [200, 30, 30, 255] : [20, 20, 200, 255])), { quality: 90 });
const JOB = { car: 'C:/ac/content/cars/a', from: 'plain', title: 'Red "7"', driver: 'He', number: 7, pictures: [{ name: 'body.dds', ...image(16, 16, () => [200, 30, 30, 0]) }], finish: { body: 'matte' }, preview: JPG, layers: Uint8Array.of(1, 2, 3) };
const read = (files, p) => files.find((f) => f.path === p).bytes;
test('what the game asks for is there, by the model\'s names', async () => {
  const files = await filesOf(JOB, ''); assert.deepEqual(files.map((f) => f.path), ['skin/body.dds', 'skin/ext_config.ini', 'skin/ui_skin.json', 'skin/preview.jpg', 'skin/livery.png', 'kept/layers']);
  const ui = JSON.parse(new TextDecoder().decode(read(files, 'skin/ui_skin.json'))); assert.equal(ui.skinname, 'Red "7"'); assert.equal(ui.number, '7');
  const badge = decodePng(read(files, 'skin/livery.png')); assert.deepEqual([badge.width, badge.height], [64, 64]); near(at(badge, 32, 32), [200, 30, 30, 255], 12); near(at(badge, 0, 0), [20, 20, 200, 255], 12);
  assert.equal(zlib.inflateSync(Buffer.from(read(files, 'skin/livery.png')).subarray(41, -16)).length, 64 * 257);   // by another's reader too
  assert.equal(read(files, 'skin/body.dds').length, bytesOf(JOB.pictures));
});
test('a job that is not whole is refused before anything is sent', async () => {
  let sent = 0; const skins = createSkins({ invoke: async () => ({ taken: [], ini: '', files: [] }), sendFiles: async () => { sent++; } }), p = JOB.pictures[0];
  for (const [bad, says] of [[{ title: ' ' }, /needs a name/], [{ pictures: [], finish: {} }, /nothing to save/], [{ layers: null }, /layers/], [{ layers: new Uint8Array(0) }, /layers/], [{ preview: encodeJpeg(image(16, 16, () => [1, 1, 1, 255]), {}) }, /preview is 16×16/],
    [{ pictures: [p, { ...p, name: 'BODY.dds' }] }, /comes twice/], [{ pictures: [{ ...p, name: 'body.tga' }] }, /neither/], [{ pictures: [{ ...p, width: 32 }] }, /is not 32×16/]]) await assert.rejects(skins.save({ ...JOB, ...bad }), says);
  assert.equal(sent, 0);
});
test('Save sends one new folder, named past those that are taken, and says which', async () => {
  const sent = [], skins = createSkins({ invoke: async (cmd, a) => { assert.equal(cmd, 'skin_look'); assert.deepEqual(a, { car: JOB.car, from: 'plain' }); return { taken: ['red_7'], ini: '[X]\nA = 1\n', files: [] }; }, sendFiles: async (_, cmd, head, files) => { sent.push([cmd, head, files.length]); } });
  assert.deepEqual(await skins.save(JOB), { folder: 'red_7_2' }); assert.deepEqual(sent, [['skin_save', { dir: JOB.car, folder: 'red_7_2', from: 'plain' }, 6]]);
});
test('what the skin it was made from had on single pieces comes along; what is taken off does not, though the file is empty then', async () => {
  const { sectionsFor, readSections } = require('../src/paint/skin/sections.js'), old = { pieces: ['Seat.001', 'Seat.002'], slot: 'txDiffuse', colour: null, picture: 't180_part_1.dds', finish: null, white: false }, base = sectionsFor([old]), ini = async (more) => new TextDecoder().decode(read(await filesOf({ ...JOB, finish: {}, ...more }, base), 'skin/ext_config.ini'));
  assert.deepEqual(readSections(await ini({})), [old]); const now = { ...old, pieces: ['Seat.002'], picture: 't180_part_2.dds' }; assert.deepEqual(readSections(await ini({ sections: { put: [now] } })), [{ ...old, pieces: ['Seat.001'] }, now]);
  assert.equal((await ini({ sections: { off: old.pieces } })).trim(), '');
});
