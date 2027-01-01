// vao.js: THE SOFT DARK A POINT CARRIES, in the small file the Shaders Patch reads beside a track: a byte for each point of each mesh.
//
//   writeVao([{ name, positions, open }]) -> Buffer, a .vao-patch. open: Float32Array, the share of the sky's light left at each point, 0 to 1
//   readVao(buffer)                       -> [{ name, type, first: [x, y, z], bytes }]
//   byteOf(open)                          -> 255 x the square root of it. The patch squares it again, and in linear colour, which the look asks for, raises that to 2.2 more: a share of 0.68 comes out as 0.43, 0.84 as 0.68 (seen on far walls in the game)
// The file is a zip of Config.ini and Patch_v5.data. An entry: the name's length, the name, 1, the mesh's first point, how many points, a byte each. (Read off a file the patch itself ships: 2,425 entries to its last byte.)
'use strict';
const zlib = require('node:zlib'), { crc32 } = require('../trackfiles.js');
const byteOf = (open) => { if (!(open >= 0 && open <= 1)) throw new Error(`vao: ${open} is not a share of the light`); return Math.round(255 * Math.sqrt(open)); };
const CONFIG = '[SPLIT_AO]\r\nCOCKPIT_HR=COCKPIT_HR\r\n\r\n';

function dataOf(list) {
  const seen = new Set(), out = [];
  for (const { name, positions, open } of list) {
    if (seen.has(name)) throw new Error(`vao: two meshes are called ${name}; the patch tells them by their names`); seen.add(name);
    const n = positions.length / 3; if (!n || open.length !== n) throw new Error(`vao: ${name} has ${n} points and ${open.length} shares`);
    const nm = Buffer.from(name, 'utf8'), h = Buffer.alloc(4 + nm.length + 20); let o = h.writeInt32LE(nm.length, 0); o += nm.copy(h, o); o = h.writeInt32LE(1, o); for (let k = 0; k < 3; k++) o = h.writeFloatLE(positions[k], o); h.writeInt32LE(n, o);
    out.push(h, Buffer.from(Uint8Array.from(open, byteOf))); }
  if (!out.length) throw new Error('vao: no mesh'); return Buffer.concat(out);
}
function zip(files) {
  const parts = [], central = []; let at = 0;
  for (const [name, data] of files) {
    const nm = Buffer.from(name), packed = zlib.deflateRawSync(data), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt16LE(0x21, 12); h.writeUInt32LE(crc32(data), 14); h.writeUInt32LE(packed.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nm.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 30); c.writeUInt32LE(at, 42); parts.push(h, nm, packed); central.push(c, nm); at += 30 + nm.length + packed.length; }
  const dir = Buffer.concat(central), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16); return Buffer.concat([...parts, dir, end]);
}
const writeVao = (list) => zip([['Config.ini', Buffer.from(CONFIG)], ['Patch_v5.data', dataOf(list)]]);

function readVao(zipped) {
  let o = 0, data = null; while (o + 30 <= zipped.length && zipped.readUInt32LE(o) === 0x04034b50) { const packed = zipped.readUInt32LE(o + 18), n = zipped.readUInt16LE(o + 26), x = zipped.readUInt16LE(o + 28), name = zipped.toString('utf8', o + 30, o + 30 + n), from = o + 30 + n + x; if (name === 'Patch_v5.data') data = zlib.inflateRawSync(zipped.subarray(from, from + packed)); o = from + packed; }
  if (!data) throw new Error('vao: no Patch_v5.data in it'); const out = [];
  for (o = 0; o < data.length;) { const n = data.readInt32LE(o), name = data.toString('utf8', o + 4, o + 4 + n); o += 4 + n; const type = data.readInt32LE(o), first = [4, 8, 12].map((k) => data.readFloatLE(o + k)), c = data.readInt32LE(o + 16); o += 20; if (o + c > data.length) throw new Error(`vao: ${name} runs past the end`); out.push({ name, type, first, bytes: data.subarray(o, o + c) }); o += c; }
  return out;
}
module.exports = { writeVao, readVao, byteOf };
