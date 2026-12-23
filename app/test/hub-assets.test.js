// hub-assets.test.js: node --test app/test/hub-assets.test.js. What the world ships under app/home/world/assets/: every file has a row saying where it came
// from, its licence is CC0 or our own, nothing the world loads names a web address, and no area nor the whole passes its cap. No Blender needed.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { CAPS, readGlb, writeGlb, packGlb, checkArea, checkAll } = require('../../tools/hub-assets.cjs');
const ROOT = path.join(__dirname, '..', '..'), WORLD = path.join(ROOT, 'app/home/world');

// an area made up in a temp folder: { files: { name: bytes }, rows, caps } -> what checkArea says is wrong
function planted(t, { files = {}, rows, caps = { fileBytes: 1000, videoBytes: 1000 }, manifest } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-assets-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [f, b] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), b);
  fs.writeFileSync(path.join(dir, 'manifest.json'), manifest || JSON.stringify({ area: 'made', caps, files: rows || Object.keys(files).map((file) => ({ file, source: 'tools/blender/made/', licence: 'own', author: 'T-180' })) }));
  return checkArea(dir, 'made').wrong;
}
// one triangle as the exporter writes it: float normals, 16-bit masks
function triangle(extra = {}) {
  const f = (a) => Buffer.from(new Float32Array(a).buffer), pos = f([0, 0, 0, 1, 0, 0, 0, 1, 0]), nor = f([0, 0, 1, 0, 0.6, 0.8, 1, 0, 0]), col = Buffer.from(new Uint16Array([65535, 0, 32768, 65535, 0, 0, 0, 65535, 6554, 0, 0, 65535]).buffer), idx = Buffer.from(new Uint32Array([0, 1, 2]).buffer);
  const parts = [pos, nor, col, idx]; let at = 0; const bufferViews = parts.map((b) => { const v = { buffer: 0, byteOffset: at, byteLength: b.length }; at += b.length; return v; });
  return writeGlb({ asset: { version: '2.0' }, buffers: [{ byteLength: at }], bufferViews, nodes: [{ mesh: 0, name: 'a' }], meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3 }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }, { bufferView: 1, componentType: 5126, count: 3, type: 'VEC3' }, { bufferView: 2, componentType: 5123, normalized: true, count: 3, type: 'VEC4' }, { bufferView: 3, componentType: 5125, count: 3, type: 'SCALAR' }], ...extra }, Buffer.concat(parts));
}

test('everything the world ships has its row, a licence we may use, no web address, and fits its caps', () => {
  const { wrong, areas } = checkAll(); assert.deepEqual(wrong, []); assert.ok(areas.some((a) => a.area === 'kit'));
});
test('the world\'s own code names no web address it could load', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.js$/.test(e.name) ? [path.join(d, e.name)] : []));
  for (const f of [...walk(path.join(WORLD, 'kit')), ...(fs.existsSync(path.join(WORLD, 'areas')) ? walk(path.join(WORLD, 'areas')) : [])]) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /['"`(]\s*(https?:)?\/\/[a-z0-9]/i, f);
});
test('every surface the kit names has its two pictures and its row in the table', () => {
  const names = /NAMES = \[([^\]]+)\]/.exec(fs.readFileSync(path.join(WORLD, 'kit/surface.js'), 'utf8'))[1].match(/[a-z]+/g), table = JSON.parse(fs.readFileSync(path.join(WORLD, 'assets/kit/surfaces.json'), 'utf8'));
  assert.ok(names.length >= 10);
  for (const n of names) { assert.ok(table[n] && table[n].size > 0 && table[n].mean.every((v) => v > 0), `${n} in surfaces.json`); for (const k of ['c', 'n']) assert.ok(fs.existsSync(path.join(WORLD, `assets/kit/${n}_${k}.dds`)), `${n}_${k}.dds`); }
});
test('a clean area has nothing wrong', (t) => assert.deepEqual(planted(t, { files: { 'a.bin': 'x' } }), []));
test('a file with no row is named', (t) => assert.match(planted(t, { files: { 'a.bin': 'x' }, rows: [] }).join(), /a\.bin has no row/));
test('a row with no file is named', (t) => assert.match(planted(t, { rows: [{ file: 'gone.dds', source: 'x', licence: 'own', author: 'y' }] }).join(), /gone\.dds, which is not there/));
test('a licence that is not CC0 or our own is refused', (t) => assert.match(planted(t, { files: { 'a.bin': 'x' }, rows: [{ file: 'a.bin', source: 'https://x', licence: 'CC-BY-4.0', author: 'y' }] }).join(), /its licence is "CC-BY-4\.0"/));
const CREDITED = { file: 'a.bin', source: 'https://www.eso.org/public/images/eso0932a/', licence: 'CC-BY-4.0', author: 'y', credit: 'ESO/S. Brunier', changes: 'made smaller' };
test('a CC-BY-4.0 file passes with its page, its credit, its changes and the credit in README.md', (t) => assert.deepEqual(planted(t, { files: { 'a.bin': 'x' }, rows: [CREDITED] }), []));
for (const [lacks, part] of [['its credit', { credit: undefined }], ['its page', { source: 'somewhere' }], ['what was changed', { changes: undefined }], ['its credit in README.md', { credit: 'somebody README.md does not name' }]])
  test(`a CC-BY-4.0 file without ${lacks} is refused`, (t) => assert.match(planted(t, { files: { 'a.bin': 'x' }, rows: [{ ...CREDITED, ...part }] }).join(), /its licence is "CC-BY-4\.0"/));
test('a CC0 file must name its page', (t) => assert.match(planted(t, { files: { 'a.bin': 'x' }, rows: [{ file: 'a.bin', source: 'somewhere', licence: 'CC0-1.0', author: 'y' }] }).join(), /names the page it came from/));
test('a web address inside a loaded file is refused', (t) => assert.match(planted(t, { files: { 'a.json': '{"at":"https://example.com/x.png"}' } }).join(), /holds a web address/));
test('an area over its own cap is refused', (t) => assert.match(planted(t, { files: { 'a.bin': 'x'.repeat(1001) } }).join(), /fileBytes 1001 is over its cap 1000/));
test('an area cannot raise its cap past what an area may ask for', (t) => assert.match(planted(t, { caps: { fileBytes: CAPS.most.fileBytes + 1, videoBytes: 1 } }).join(), /over the \d+ an area may ask for/));
test('a manifest that does not read is said so', (t) => assert.match(planted(t, { manifest: '{' }).join(), /does not read/));
test('a .glb with a picture inside is refused', (t) => { const b = triangle({ images: [{ bufferView: 0, mimeType: 'image/png' }] }); assert.match(planted(t, { files: { 'a.glb': b } }).join(), /carries a picture/); assert.throws(() => packGlb(b), /picture inside/); });
test('packing keeps the shape: positions to the bit, normals to 16 bits, masks to 8', () => {
  const src = triangle(), { json, bin } = readGlb(packGlb(src)), at = (i) => json.bufferViews[json.accessors[i].bufferView].byteOffset;
  assert.ok(bin.subarray(at(0), at(0) + 36).equals(readGlb(src).bin.subarray(0, 36)));
  assert.ok(Math.abs(bin.readInt16LE(at(1) + 8 + 2) / 32767 - 0.6) < 1e-4 && Math.abs(bin.readInt16LE(at(1) + 8 + 4) / 32767 - 0.8) < 1e-4);
  assert.deepEqual([...bin.subarray(at(2), at(2) + 4)], [255, 0, 128, 255]); assert.deepEqual([0, 2, 4].map((o) => bin.readUInt16LE(at(3) + o)), [0, 1, 2]);
  assert.ok(json.extensionsRequired.includes('KHR_mesh_quantization'));
});
test('packing twice changes nothing', () => { const once = packGlb(triangle()); assert.ok(packGlb(once).equals(once)); });
test('a file that is not a .glb is refused, not packed', () => { assert.throws(() => packGlb(Buffer.alloc(0)), /not a \.glb/); assert.throws(() => packGlb(Buffer.from('hello, this is no shape at all')), /not a \.glb/); });
