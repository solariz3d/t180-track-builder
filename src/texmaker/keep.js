// keep.js: a texture as ONE FILE, and the texts kept before there were files.
//
//   fromText(text, { size, name }) → the picture (src/layers) that holds a maker's text whole, as one made layer: same bytes as the text itself gives
//   textOf(doc)                    → that text, while nothing else is in the picture; else null
//   toFile(doc, pack)              → a promise of the file's bytes; pack(bytes) → a promise of them as a zlib stream (the page's own packer, or node's)
//   openFile(bytes, name)          → the picture, or a TextureError / LayerError with a `code` and a sentence to show
//   slotName(name)                 → what a track's slot calls it (src/doc/textures.js NAME_RE)
//
// THE FILE IS A PNG of the finished picture, with the layers (src/layers/file.js) in a chunk of its own. Any program shows it, a track's slot takes it
// as it takes any picture, and picture and layers cannot come apart, as two files could. The chunk is `tlLR`: by the letters' cases a program that does not know
// it may show the picture, and must leave it out when it saves changed pixels, so old layers never come back over a picture changed elsewhere.
// This file stands apart from index.js: src/layers needs the maker, and this needs src/layers.
'use strict';

const maker = require('./index.js');
const L = require('../layers/index.js');
const { encodePng, isPng, crc32 } = require('../texture/png.js');
const { decodeImage } = require('../texture/image.js');
const { TextureError } = require('../texture/errors.js');

const CHUNK = 'tlLR', SIZES = Object.freeze([256, 512, 1024, 2048, 4096]);
const u32 = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
const broken = (why) => { throw new TextureError('BAD_IMAGE', `the file is broken: ${why}`); };

function fromText(text, { size = 1024, name } = {}) {
  const t = maker.parse(text), doc = L.createDoc({ width: size, height: size, wrap: true, name: name || t.name });
  return L.add(doc, { type: 'made', name: t.name, texture: maker.serialize(t) });
}
function textOf(doc) {
  const l = doc.layers[0];
  return doc.layers.length === 1 && l.type === 'made' && !l.cut && l.visible && l.opacity === 1 && l.blend === 'normal' && !(l.mask && l.mask.on) ? l.texture : null;
}

/** The chunks of a PNG, each checked against its CRC: [{ type, at, from, to }]. */
function chunks(b) {
  const out = []; let i = 8;
  for (;;) {
    if (i + 12 > b.length) broken('it is cut short');
    const len = u32(b, i), from = i + 8, to = from + len, type = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
    if (to + 4 > b.length) broken('it is cut short');
    if (crc32(b, i + 4, to) !== u32(b, to)) broken('something in it was changed');
    out.push({ type, at: i, from, to }); if (type === 'IEND') return out; i = to + 4;
  }
}
async function toFile(doc, pack) {
  let raw = null; const { width, height } = doc, shell = encodePng({ width, height, rgba: L.pixelsOf(doc) }, (r) => { raw = r; return new Uint8Array(0); });
  const pixels = await pack(raw), list = chunks(shell), put = (type, data) => {
    const o = new Uint8Array(12 + data.length), v = new DataView(o.buffer); v.setUint32(0, data.length); for (let i = 0; i < 4; i++) o[4 + i] = type.charCodeAt(i);
    o.set(data, 8); v.setUint32(8 + data.length, crc32(o, 4, 8 + data.length)); return o;
  };
  const parts = [shell.subarray(0, 8)];
  for (const c of list) { if (c.type === 'IDAT') parts.push(put(CHUNK, L.save(doc)), put('IDAT', pixels)); else parts.push(shell.subarray(c.at, c.to + 4)); }
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
function openFile(bytes, name = 'Untitled') {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (isPng(b)) { const c = chunks(b).find((x) => x.type === CHUNK); if (c) { const doc = L.open(b.subarray(c.from, c.to)); return doc.name === name || name === 'Untitled' ? doc : L.createDoc({ ...doc, name }); } }
  const p = decodeImage(b), long = Math.max(p.width, p.height), size = SIZES.find((s) => s >= long) || SIZES[SIZES.length - 1], whole = p.width === p.height && (p.width & (p.width - 1)) === 0 && p.width >= 16 && p.width <= 8192;
  if (whole) { const doc = L.add(L.createDoc({ width: p.width, height: p.height, wrap: true, name }), { type: 'pixels', name: 'Picture' }); return L.setPixels(doc, 'L1', p.rgba); }
  const s = [128].concat(SIZES).find((x) => x >= long) || size;
  return L.add(L.createDoc({ width: s, height: s, wrap: true, name }), { type: 'picture', name: 'Picture', picture: { width: p.width, height: p.height, rgba: p.rgba }, place: { x: s / 2, y: s / 2, scaleX: s / p.width, scaleY: s / p.height } });
}

function slotName(name) {
  let h = 0x811c9dc5; for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193) >>> 0;
  const plain = name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^[-_]+|-+$/g, '').slice(0, 48);
  return `${plain || 'texture'}-${h.toString(16).padStart(8, '0')}`;
}

module.exports = { fromText, textOf, toFile, openFile, slotName, SIZES, CHUNK };
