// texture-files.test.js: node --test test/texture-files.test.js. A texture as a file (src/texmaker/keep.js) and a made text taken apart (split.js).
// Stated first:
//   · a kept text opens and gives the bytes it gave before there were files: the pins below were taken from the maker and the slot before this code was written;
//   · that holds all the way down to the DDS the export writes, for the text in a track's slot and for the same text saved as a file and put in the slot;
//   · a file is a PNG any program shows, with its layers inside; it opens again to the same picture and the same layers; a plain PNG or JPG opens as one layer;
//   · a file that is cut short or changed is refused with a reason, and nothing is given back;
//   · a text taken apart into layers looks the same to within 2 of 255.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sameBytes } = require('./same.js');
const zlib = require('zlib');
const { createHash } = require('crypto');
const TM = require('../src/texmaker/index.js');
const L = require('../src/layers/index.js');
const T = require('../src/texture/index.js');
const K = require('../src/texmaker/keep.js');
const { split } = require('../src/texmaker/split.js');
const { encodePng, decodePng } = require('../src/texture/png.js');

const sha = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);
const pack = async (b) => new Uint8Array(zlib.deflateSync(b));
const slot = (floor, assets = {}) => T.buildTextureSet({ words: [{ id: 'w1', word: 'straight', font: 'flat', textures: { floor } }] }, assets).textures[0];
const texts = Object.keys(TM.PRESETS).map((k) => [k, TM.serialize(TM.PRESETS[k])]);
// [the text, its pixels at 256, its name in a track, its DDS], as they were before textures were files
const PINS = {
  asphalt: ['246d80b93c90463a', '70d21d2932ac2589', 'made-993b5297d4ad20a5-256', 'cfe413a96531815d'],
  rainbow: ['c04bbb425244eb10', '98f5c2fd3dd6e59e', 'made-e5a3e494b0a01e5d-256', '338d16584162780c'],
  lanes: ['24504680a893629d', '71150d0142523c63', 'made-e3876bd5f1ef3eb1-256', '533e170363871cc2'],
  'neon-night': ['cd10184a41b72973', '255dc5c5faf845f3', 'made-65115d4ad5702c65-256', '7bb1e0a01a3b812c'],
};

test('a track that holds a made text gives the DDS it always gave', () => {
  assert.deepEqual(texts.map(([k]) => k), Object.keys(PINS));
  for (const [k, text] of texts) { const s = slot({ make: text, size: 256 }); assert.deepEqual([sha(text), sha(TM.makeTexture(text, 256, 256).rgba), s.name, sha(s.dds)], PINS[k], k); }
});
test('a kept text opens as one untouched layer: the same text again, and the same pixels', () => {
  for (const [k, text] of texts) { const doc = K.fromText(text, { size: 256 }); assert.equal(K.textOf(doc), text, k); assert.equal(sha(L.pixelsOf(doc)), PINS[k][1], k); assert.equal(doc.wrap, true); }
});
test('a kept text saved as a file and put on a road gives the DDS the text itself gave', async () => {
  for (const [k, text] of texts) { const bytes = await K.toFile(K.fromText(text, { size: 256 }), pack); assert.equal(sha(slot({ texture: 'mine' }, { mine: { bytes } }).dds), PINS[k][3], k); }
});
test('a file opens again to the same layers, and shows the same picture to a program that knows nothing of them', async () => {
  let doc = L.createDoc({ width: 128, height: 128, wrap: true, name: 'Kerb 1' });
  doc = L.add(doc, { type: 'fill', colour: '#203040ff' }); doc = L.add(doc, { type: 'pixels' }); doc = L.addMask(doc, 'L2');
  const s = L.createStroke(doc, 'L2', { size: 30, colour: '#ff800080' }); s.to(120, 60); s.to(140, 70); doc = s.doc;
  const bytes = await K.toFile(doc, pack), again = K.openFile(bytes, 'Kerb 1');
  sameBytes(L.save(again), L.save(doc), 'the layers'); sameBytes(decodePng(bytes).rgba, L.pixelsOf(doc), 'the picture');
});
test('a clear pixel keeps its colour in the file', async () => {
  let doc = L.createDoc({ width: 16, height: 16, wrap: true }); doc = L.add(doc, { type: 'pixels' });
  doc = L.setPixels(doc, 'L1', new Uint8Array(1024).map((_, i) => (i % 4 === 3 ? 0 : 77)));
  sameBytes(decodePng(await K.toFile(doc, pack)).rgba, L.pixelsOf(doc));
});
test('a plain picture of a road\'s size opens to its own bytes; another size is laid over the nearest one', () => {
  const pic = (w, h) => ({ width: w, height: h, rgba: new Uint8Array(w * h * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 7) & 255)) });
  const p = pic(64, 64), png = (q) => encodePng(q, zlib.deflateSync), doc = K.openFile(png(p), 'plain');
  sameBytes(L.pixelsOf(doc), p.rgba); assert.equal(doc.wrap, true); assert.equal(doc.name, 'plain');
  const odd = K.openFile(png(pic(100, 60)), 'odd'); assert.deepEqual([odd.width, odd.height, odd.layers[0].type], [128, 128, 'picture']);
});
test('a file cut short, changed inside, or no picture at all is refused with a reason', async () => {
  const bytes = await K.toFile(K.fromText(texts[0][1], { size: 32 }), pack), code = (b) => { try { K.openFile(b, 'x'); } catch (e) { return e.name; } return 'opened'; };
  const changed = bytes.slice(); changed[60] ^= 1;
  assert.deepEqual([code(bytes.slice(0, bytes.length - 20)), code(changed), code(new Uint8Array(0)), code(new TextEncoder().encode('{"a":1}'))], ['TextureError', 'TextureError', 'TextureError', 'TextureError']);
});
test('a text that the maker refuses gives no picture', () => { assert.throws(() => K.fromText('{nope', { size: 64 }), { name: 'TexmakerError' }); });
test('textOf says there is no text once anything else is in the picture', () => {
  const doc = K.fromText(texts[0][1], { size: 32 });
  assert.equal(K.textOf(L.add(doc, { type: 'fill' })), null); assert.equal(K.textOf(L.change(doc, 'L1', { opacity: 0.5 })), null); assert.equal(K.textOf(L.createDoc({ width: 32, height: 32 })), null);
});
test('taken apart into layers, every preset looks the same to within 2 of 255, and has more than one layer', () => {
  for (const [k, text] of texts) {
    const one = K.fromText(text, { size: 128 }), many = split(one, 'L1'), a = L.pixelsOf(one), b = L.pixelsOf(many); let worst = 0; for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i] - b[i]));
    assert.ok(worst <= 2, `${k}: ${worst}`); let n = 0; const count = (list) => list.forEach((l) => { n++; if (l.layers) count(l.layers); }); count(many.layers); assert.ok(n > 2, `${k}: ${n} layers`);
  }
});
test('a name for a road\'s slot is one the track can write, whatever the texture is called', () => {
  const { NAME_RE } = require('../src/doc/textures.js');
  for (const n of ['Kerb 1', 'ÅÄÖ', '___', 'x'.repeat(64), '-a']) assert.match(K.slotName(n), NAME_RE, n);
  assert.notEqual(K.slotName('Kerb 1'), K.slotName('kerb-1'));
});
