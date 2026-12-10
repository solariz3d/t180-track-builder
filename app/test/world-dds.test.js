// world-dds.test.js: node --test app/test/world-dds.test.js. The world's texture path (app/home/world/ddstex.js, L319 A): a car's DDS goes to the GPU
// block-compressed as it is stored (BC1/BC2/BC3), and is decoded to RGBA8 only where the adapter has no BC or the size is not whole blocks.
// The DDS files here are written by the test itself (a 4x4 BC1 block of known colours, and the builder's own uncompressed writer): no car file.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readDds, decodeBc, plan, DdsError } = require('../home/world/ddstex.js');
const { encodeDds } = require('../../src/texture/dds.js');

// a DDS header (124 bytes after the magic): height, width, mip count, and a FourCC pixel format
function dds({ w, h, fourCC = null, mips = 1, bits = 0, masks = [0, 0, 0, 0], data }) {
  const head = Buffer.alloc(128);
  head.write('DDS ', 0, 'latin1');
  head.writeUInt32LE(124, 4);
  head.writeUInt32LE(0x1 | 0x2 | 0x4 | 0x1000 | (mips > 1 ? 0x20000 : 0), 8);
  head.writeUInt32LE(h, 12); head.writeUInt32LE(w, 16); head.writeUInt32LE(mips, 28);
  head.writeUInt32LE(32, 76);
  if (fourCC) { head.writeUInt32LE(0x4, 80); head.write(fourCC, 84, 'latin1'); }
  else { head.writeUInt32LE(0x40 | (masks[3] ? 0x1 : 0), 80); head.writeUInt32LE(bits, 88); masks.forEach((m, i) => head.writeUInt32LE(m >>> 0, 92 + i * 4)); }
  return new Uint8Array(Buffer.concat([head, Buffer.from(data)]));
}
// one BC1 block: colour 0 pure red (565 0xF800), colour 1 pure blue (0x001F), c0 > c1 so four opaque colours; texel k takes index k % 4
const RED = 0xf800, BLUE = 0x001f;
const bc1Block = () => { const b = Buffer.alloc(8); b.writeUInt16LE(RED, 0); b.writeUInt16LE(BLUE, 2); let bits = 0; for (let k = 0; k < 16; k++) bits |= (k % 4) << (2 * k); b.writeUInt32LE(bits >>> 0, 4); return b; };

test('a BC1 file is read as stored: its format, size and every mip level, with no texel decoded', () => {
  // 8x8 with 4 levels: 8x8 = 4 blocks, 4x4 = 1, 2x2 = 1, 1x1 = 1 (a level under 4 texels still takes one whole block)
  const data = Buffer.concat(Array.from({ length: 7 }, bc1Block));
  const t = readDds(dds({ w: 8, h: 8, fourCC: 'DXT1', mips: 4, data }));
  assert.equal(t.format, 'bc1');
  assert.deepEqual([t.width, t.height], [8, 8]);
  assert.deepEqual(t.mips.map((m) => [m.width, m.height, m.data.length]), [[8, 8, 32], [4, 4, 8], [2, 2, 8], [1, 1, 8]]);
  assert.deepEqual([...t.mips[1].data], [...bc1Block()]);
});

test('DXT3 and DXT5 are BC2 and BC3, 16 bytes a block', () => {
  for (const [cc, f] of [['DXT3', 'bc2'], ['DXT5', 'bc3']]) {
    const t = readDds(dds({ w: 4, h: 4, fourCC: cc, data: Buffer.alloc(16) }));
    assert.equal(t.format, f); assert.equal(t.mips[0].data.length, 16);
  }
});

test('a BC1 block decodes to its four colours, red to blue in thirds', () => {
  const rgba = decodeBc('bc1', 4, 4, bc1Block());
  const px = (k) => [...rgba.subarray(k * 4, k * 4 + 4)];
  assert.deepEqual(px(0), [255, 0, 0, 255]);
  assert.deepEqual(px(1), [0, 0, 255, 255]);
  assert.deepEqual(px(2), [170, 0, 85, 255]);
  assert.deepEqual(px(3), [85, 0, 170, 255]);
  assert.deepEqual(px(15), [85, 0, 170, 255]);
});

test('BC1 with colour 0 not above colour 1 has a transparent black fourth colour', () => {
  const b = bc1Block(); b.writeUInt16LE(BLUE, 0); b.writeUInt16LE(RED, 2);
  const rgba = decodeBc('bc1', 4, 4, b);
  assert.deepEqual([...rgba.subarray(8, 12)], [128, 0, 128, 255]);   // the midpoint
  assert.deepEqual([...rgba.subarray(12, 16)], [0, 0, 0, 0]);
});

test('a BC3 block decodes its alpha from the eight-step ramp', () => {
  const b = Buffer.alloc(16); b[0] = 255; b[1] = 0;   // a0 > a1: indices 0 = 255, 1 = 0, 2..7 the six steps between
  b.writeUIntLE(1, 2, 6);   // texel 0 takes index 1 (alpha 0), the rest index 0 (alpha 255)
  b.set(bc1Block(), 8);
  const rgba = decodeBc('bc3', 4, 4, b);
  assert.equal(rgba[3], 0); assert.equal(rgba[7], 255); assert.deepEqual([...rgba.subarray(0, 3)], [255, 0, 0]);
});

test('an uncompressed 32-bit DDS (the builder\'s own writer) is read back texel for texel as RGBA8', () => {
  const rgba = new Uint8Array(4 * 4 * 4).map((_, i) => (i * 37) & 255);
  const t = readDds(new Uint8Array(encodeDds({ width: 4, height: 4, rgba })));
  assert.equal(t.format, 'rgba8');
  assert.deepEqual([...t.mips[0].data], [...rgba]);
  assert.deepEqual(t.mips.map((m) => [m.width, m.height]), [[4, 4], [2, 2], [1, 1]]);
});

test('a 24-bit DDS is read through its masks with alpha 255', () => {
  const t = readDds(dds({ w: 1, h: 1, bits: 24, masks: [0xff0000, 0xff00, 0xff, 0], data: [0x30, 0x20, 0x10] }));
  assert.deepEqual([...t.mips[0].data], [0x10, 0x20, 0x30, 255]);
});

test('the plan keeps BC compressed where the adapter has BC, and decodes level 0 where it does not', () => {
  const t = readDds(dds({ w: 8, h: 8, fourCC: 'DXT1', mips: 4, data: Buffer.concat(Array.from({ length: 7 }, bc1Block)) }));
  const gpu = plan(t, { bc: true });
  assert.equal(gpu.upload, 'compressed'); assert.equal(gpu.format, 'bc1'); assert.equal(gpu.mips.length, 4); assert.equal(gpu.bytes, 56);
  const cpu = plan(t, { bc: false });
  assert.equal(cpu.upload, 'rgba8'); assert.equal(cpu.mips.length, 1); assert.equal(cpu.mips[0].data.length, 8 * 8 * 4); assert.equal(cpu.bytes, 256);
});

test('a BC texture whose sides are not whole blocks is decoded, never uploaded compressed', () => {
  const t = readDds(dds({ w: 6, h: 4, fourCC: 'DXT1', data: Buffer.concat([bc1Block(), bc1Block()]) }));
  const p = plan(t, { bc: true });
  assert.equal(p.upload, 'rgba8'); assert.equal(p.mips[0].data.length, 6 * 4 * 4); assert.match(p.why, /not whole 4x4 blocks/);
});

test('a short file, a missing magic and an unknown format are refused by name', () => {
  assert.throws(() => readDds(dds({ w: 8, h: 8, fourCC: 'DXT1', data: Buffer.alloc(31) })), (e) => e instanceof DdsError && /ends inside level 0/.test(e.message));
  assert.throws(() => readDds(new Uint8Array(8)), (e) => e instanceof DdsError && /not a DDS/.test(e.message));
  assert.throws(() => readDds(dds({ w: 4, h: 4, fourCC: 'DX10', data: Buffer.alloc(36) })), (e) => e instanceof DdsError && /DX10/.test(e.message));
  assert.throws(() => readDds(dds({ w: 0, h: 4, fourCC: 'DXT1', data: Buffer.alloc(8) })), (e) => e instanceof DdsError && /size/.test(e.message));
});

test('a file that claims more mips than it holds keeps the levels it has, and says so', () => {
  const t = readDds(dds({ w: 8, h: 8, fourCC: 'DXT1', mips: 4, data: Buffer.concat(Array.from({ length: 5 }, bc1Block)) }));
  assert.equal(t.mips.length, 2); assert.match(t.note, /4 mip levels claimed, 2 present/);
});

test('32-bit DDS in each byte order, with and without alpha, read as RGBA8; a mask that is not whole bytes is scaled to 0..255', () => {
  const px = [0x11, 0x22, 0x33, 0x44];   // one texel, bytes as stored
  const read = (masks) => [...readDds(dds({ w: 1, h: 1, bits: 32, masks, data: px })).mips[0].data];
  assert.deepEqual(read([0xff0000, 0xff00, 0xff, 0xff000000]), [0x33, 0x22, 0x11, 0x44]);   // A8R8G8B8 (stored B G R A)
  assert.deepEqual(read([0xff, 0xff00, 0xff0000, 0xff000000]), [0x11, 0x22, 0x33, 0x44]);   // A8B8G8R8 (stored R G B A)
  assert.deepEqual(read([0xff0000, 0xff00, 0xff, 0]), [0x33, 0x22, 0x11, 255]);              // X8R8G8B8: no alpha mask, alpha 255
  // A2R10G10B10: 0x44332211 -> r = (x >> 20) & 1023 = 0x343, g = (x >> 10) & 1023 = 0x0c8, b = x & 1023 = 0x211, a = x >>> 30 = 1
  const x = 0x44332211, ch = [[0x3ff00000, 20, 1023], [0xffc00, 10, 1023], [0x3ff, 0, 1023], [0xc0000000, 30, 3]].map(([m, s, mx]) => Math.round((((x & m) >>> s) * 255) / mx));
  assert.deepEqual(read([0x3ff00000, 0xffc00, 0x3ff, 0xc0000000]), ch);
});

test('a large uncompressed level reads the same texels whichever byte order it is stored in', () => {
  const n = 64 * 64, bgra = new Uint8Array(n * 4).map((_, i) => (i * 131 + 7) & 255);
  const t = readDds(dds({ w: 64, h: 64, bits: 32, masks: [0xff0000, 0xff00, 0xff, 0xff000000], data: bgra })).mips[0].data;
  for (let i = 0; i < n; i++) assert.deepEqual([t[i * 4], t[i * 4 + 1], t[i * 4 + 2], t[i * 4 + 3]], [bgra[i * 4 + 2], bgra[i * 4 + 1], bgra[i * 4], bgra[i * 4 + 3]]);
});

// L320: a DX10 header. The 124-byte header with FourCC "DX10", then 20 more bytes: DXGI format at 128, resource dimension at 132 (3 = 2D), misc flag
// at 136 (0x4 = a cube), array size at 140, misc flags 2 at 144; the texels start at 148. Built here, never read from a car file.
function dx10({ w, h, dxgi, mips = 1, dim = 3, misc = 0, array = 1, data, cut = 0 }) {
  const head = Buffer.from(dds({ w, h, fourCC: 'DX10', mips, data: [] }));
  const ext = Buffer.alloc(20);
  ext.writeUInt32LE(dxgi, 0); ext.writeUInt32LE(dim, 4); ext.writeUInt32LE(misc, 8); ext.writeUInt32LE(array, 12);
  const all = Buffer.concat([head, ext, Buffer.from(data)]);
  return new Uint8Array(all.subarray(0, all.length - cut));
}
const bc3Block = () => Buffer.concat([Buffer.from([255, 0, 0, 0, 0, 0, 0, 0]), bc1Block()]);   // alpha 255 everywhere, the BC1 colours

test('a DX10 BC3 file (DXGI 76, 77 or 78, the sRGB one his skins use) is read as BC3 from byte 148, every mip level', () => {
  const data = Buffer.concat(Array.from({ length: 6 }, bc3Block));   // 8x8 (4 blocks), 4x4, 2x2
  for (const dxgi of [76, 77, 78]) {
    const t = readDds(dx10({ w: 8, h: 8, dxgi, mips: 3, data }));
    assert.equal(t.format, 'bc3');
    assert.deepEqual(t.mips.map((m) => [m.width, m.height, m.data.length]), [[8, 8, 64], [4, 4, 16], [2, 2, 16]]);
    assert.deepEqual(Buffer.from(t.mips[0].data), data.subarray(0, 64));
  }
});

test('a DX10 BC1 or BC2 file is read as BC1 or BC2', () => {
  for (const [dxgi, format, block] of [[71, 'bc1', bc1Block()], [72, 'bc1', bc1Block()], [74, 'bc2', bc3Block()], [75, 'bc2', bc3Block()]]) {
    const t = readDds(dx10({ w: 4, h: 4, dxgi, data: block }));
    assert.equal(t.format, format);
    assert.deepEqual(Buffer.from(t.mips[0].data), block);
  }
});

test('a DX10 BC7 file (DXGI 98 or 99) is read as BC7, 16 bytes a block, and goes to the GPU compressed where the adapter has BC', () => {
  const data = Buffer.alloc(16 * 4 + 16).map((_, i) => i & 255);   // 8x8 (4 blocks) and 4x4 (1)
  for (const dxgi of [97, 98, 99]) {
    const t = readDds(dx10({ w: 8, h: 8, dxgi, mips: 2, data }));
    assert.equal(t.format, 'bc7');
    assert.deepEqual(t.mips.map((m) => m.data.length), [64, 16]);
    const p = plan(t, { bc: true });
    assert.equal(p.upload, 'compressed'); assert.equal(p.format, 'bc7'); assert.equal(p.bytes, 80);
  }
});

test('BC7 where it cannot go compressed (no BC on the adapter, or not whole blocks) is refused by name, never drawn wrong', () => {
  const t = readDds(dx10({ w: 8, h: 8, dxgi: 98, data: Buffer.alloc(64) }));
  assert.throws(() => plan(t, { bc: false }), (e) => e instanceof DdsError && /BC7/.test(e.message));
  const odd = readDds(dx10({ w: 6, h: 6, dxgi: 98, data: Buffer.alloc(64) }));
  assert.throws(() => plan(odd, { bc: true }), (e) => e instanceof DdsError && /BC7/.test(e.message));
});

test('a DX10 8-bit RGBA or BGRA file is read to RGBA8 in its own byte order; BGRX gets alpha 255', () => {
  const px = [10, 20, 30, 40];
  const one = (dxgi) => Array.from(readDds(dx10({ w: 1, h: 1, dxgi, data: px })).mips[0].data);
  assert.deepEqual(one(28), [10, 20, 30, 40]);   // R8G8B8A8_UNORM
  assert.deepEqual(one(29), [10, 20, 30, 40]);   // its sRGB twin
  assert.deepEqual(one(87), [30, 20, 10, 40]);   // B8G8R8A8_UNORM
  assert.deepEqual(one(91), [30, 20, 10, 40]);   // its sRGB twin
  assert.deepEqual(one(88), [30, 20, 10, 255]);  // B8G8R8X8_UNORM
});

test('a DX10 file the world cannot show is refused by name: another format, a cube, an array, not 2D, or a header cut short', () => {
  const refused = (bytes, re) => assert.throws(() => readDds(bytes), (e) => e instanceof DdsError && re.test(e.message));
  refused(dx10({ w: 4, h: 4, dxgi: 2, data: Buffer.alloc(256) }), /DXGI format 2/);
  refused(dx10({ w: 4, h: 4, dxgi: 98, misc: 0x4, data: Buffer.alloc(96) }), /cube/);
  refused(dx10({ w: 4, h: 4, dxgi: 98, array: 2, data: Buffer.alloc(32) }), /array/);
  refused(dx10({ w: 4, h: 4, dxgi: 98, dim: 4, data: Buffer.alloc(16) }), /2D/);
  refused(dx10({ w: 4, h: 4, dxgi: 98, data: [], cut: 10 }), /DX10 header/);
  refused(dx10({ w: 4, h: 4, dxgi: 98, data: Buffer.alloc(8) }), /level 0/);
});
