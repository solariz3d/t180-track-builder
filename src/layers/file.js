// file.js: a picture with its layers as one file, and back.
//
//   save(doc) → the bytes        the same picture always gives the same bytes; the selection and the history are not in them
//   open(bytes) → the picture    or a LayerError that says why not. Everything is read and checked before anything is given back.
//
// THE FILE: "T180LAYR", version (u32), length of the list (u32), the list as JSON, the packed pixels one after another, and
// the CRC-32 of all of that (u32); numbers low byte first. In the list, pixels are numbers of a packed run; a run is kept once
// however many layers use it. Colours are packed as runs, small differences and colours seen lately, masks as runs of equal bytes.
// Nothing is lost: what comes out is, to the byte, what went in.
//
// A NEWER FILE IS REFUSED, not guessed at. When something is added to a layer that an older engine would not know, VERSION goes up,
// and `open` here must still take every version before it. Version 2 has layers with bytes of the page's own; a picture without one is still written as version 1.
'use strict';

const { LayerError, bad } = require('./errors.js');
const { T, FULL, NONE, sheet, isAll } = require('./tiles.js');
const { checkDoc, every, MAX } = require('./schema.js');
const { crc32 } = require('../texture/png.js');

const MAGIC = 'T180LAYR', VERSION = 2, HEAD = 16;

// ── packing ──
function bytesOut(n) { let b = new Uint8Array(n), o = 0; return { put(v) { if (o === b.length) { const c = new Uint8Array(b.length * 2); c.set(b); b = c; } b[o++] = v; }, done: () => b.slice(0, o) }; }
const spot = (r, g, b, a) => (r * 3 + g * 5 + b * 7 + a * 11) & 63;
/** Colours: 00 seen lately · 01 a small step · 10 a middle step · 11 a run of the same · fe a new colour · ff with its alpha. */
function packColour(p) {
  const out = bytesOut(4096), seen = new Uint32Array(64), px = new Uint32Array(p.buffer, p.byteOffset, p.length >> 2); let r = 0, g = 0, b = 0, a = 255, last = 0, run = 0; const first = new Uint8Array([0, 0, 0, 255]); last = new Uint32Array(first.buffer)[0];
  for (let i = 0; i < px.length; i++) {
    const v = px[i];
    if (v === last) { if (++run === 62) { out.put(0xc0 | 61); run = 0; } continue; }
    if (run) { out.put(0xc0 | (run - 1)); run = 0; }
    const R = p[i * 4], G = p[i * 4 + 1], B = p[i * 4 + 2], A = p[i * 4 + 3], k = spot(R, G, B, A);
    if (seen[k] === v) out.put(k);
    else {
      seen[k] = v;
      if (A !== a) { out.put(0xff); out.put(R); out.put(G); out.put(B); out.put(A); } else {
        const dr = ((R - r + 128) & 255) - 128, dg = ((G - g + 128) & 255) - 128, db = ((B - b + 128) & 255) - 128, x = dr - dg, y = db - dg;
        if (dr >= -2 && dr < 2 && dg >= -2 && dg < 2 && db >= -2 && db < 2) out.put(0x40 | ((dr + 2) << 4) | ((dg + 2) << 2) | (db + 2));
        else if (dg >= -32 && dg < 32 && x >= -8 && x < 8 && y >= -8 && y < 8) { out.put(0x80 | (dg + 32)); out.put(((x + 8) << 4) | (y + 8)); }
        else { out.put(0xfe); out.put(R); out.put(G); out.put(B); }
      }
    }
    last = v; r = R; g = G; b = B; a = A;
  }
  if (run) out.put(0xc0 | (run - 1));
  return out.done();
}
const broken = () => bad('BAD_FILE', 'the file is broken: its pixels do not fit');
function openColour(s, pixels) {
  const out = new Uint8Array(pixels * 4), seen = new Uint8Array(256), n = s.length; let r = 0, g = 0, b = 0, a = 255, i = 0, o = 0;
  while (o < out.length) {
    if (i >= n) broken(); const v = s[i++]; let run = 1;
    if (v === 0xff) { if (i + 4 > n) broken(); r = s[i++]; g = s[i++]; b = s[i++]; a = s[i++]; }
    else if (v === 0xfe) { if (i + 3 > n) broken(); r = s[i++]; g = s[i++]; b = s[i++]; }
    else if (v >= 0xc0) { run = (v & 63) + 1; if (o + run * 4 > out.length) broken(); }
    else if (v >= 0x80) { if (i >= n) broken(); const w = s[i++], dg = (v & 63) - 32; r = (r + dg + (w >> 4) - 8) & 255; g = (g + dg) & 255; b = (b + dg + (w & 15) - 8) & 255; }
    else if (v >= 0x40) { r = (r + ((v >> 4) & 3) - 2) & 255; g = (g + ((v >> 2) & 3) - 2) & 255; b = (b + (v & 3) - 2) & 255; }
    else { r = seen[v * 4]; g = seen[v * 4 + 1]; b = seen[v * 4 + 2]; a = seen[v * 4 + 3]; }
    if (v < 0xc0 || v >= 0xfe) { const k = spot(r, g, b, a) * 4; seen[k] = r; seen[k + 1] = g; seen[k + 2] = b; seen[k + 3] = a; }
    for (; run > 0; run--) { out[o++] = r; out[o++] = g; out[o++] = b; out[o++] = a; }
  }
  if (i !== n) broken(); return out;
}
/** Masks: n < 128: n + 1 bytes as they are; else the next byte n − 125 times (3 to 130). */
function packMask(p) {
  const out = bytesOut(1024); let i = 0, from = 0;
  const loose = (to) => { while (from < to) { const n = Math.min(128, to - from); out.put(n - 1); for (let j = 0; j < n; j++) out.put(p[from + j]); from += n; } };
  while (i < p.length) { let n = 1; while (n < 130 && i + n < p.length && p[i + n] === p[i]) n++; if (n >= 3) { loose(i); out.put(n + 125); out.put(p[i]); i += n; from = i; } else i += n; }
  loose(i); return out.done();
}
function openMask(s, size) {
  const out = new Uint8Array(size); let i = 0, o = 0;
  while (o < size) { if (i + 1 >= s.length) broken(); const v = s[i++]; if (v < 128) { if (i + v + 1 > s.length || o + v + 1 > size) broken(); for (let j = 0; j <= v; j++) out[o++] = s[i++]; } else { const n = v - 125, x = s[i++]; if (o + n > size) broken(); out.fill(x, o, o + n); o += n; } }
  if (i !== s.length) broken(); return out;
}

/** The page's own bytes: as colours where that makes them smaller, else as they are: [run, length, how]. */
const packRaw = (b) => { if (b.length % 4 === 0) { const c = packColour(b.byteOffset % 4 ? b.slice() : b); if (c.length < b.length) return c; } return b; };

// ── the file ──
/** The version a picture is written in: the oldest that knows all that is in it. */
function versionFor(doc) { let v = 1; every(doc.layers, (l) => { if (l.type === 'own') v = 2; }); return v; }
function save(doc) {
  const d = checkDoc(doc), runs = [], known = new Map(), keep = (b, pack) => { let i = known.get(b); if (i === undefined) { known.set(b, i = runs.length); runs.push(pack(b)); } return i; };
  const sheetOut = (s) => ({ base: s.base, tiles: [...s.tiles].sort((a, b) => a[0] - b[0]).map(([key, t]) => [key, s.ch === 1 && isAll(t, 255) ? 'full' : s.ch === 1 && isAll(t, 0) ? 'none' : keep(t, s.ch === 1 ? packMask : packColour)]) });
  const layerOut = (l) => {
    const o = { ...l }; if (l.sheet) o.sheet = sheetOut(l.sheet); if (l.mask) o.mask = { on: l.mask.on, sheet: sheetOut(l.mask.sheet) };
    if (l.picture) o.picture = { width: l.picture.width, height: l.picture.height, rgba: keep(l.picture.rgba, packColour) }; if (l.bytes) o.bytes = Object.fromEntries(Object.keys(l.bytes).sort().map((k) => { const b = l.bytes[k], i = keep(b, packRaw); return [k, [i, b.length, runs[i].length < b.length ? 'colour' : 'plain']]; })); if (l.layers) o.layers = l.layers.map(layerOut); return o;
  };
  const list = { width: d.width, height: d.height, wrap: d.wrap, name: d.name, data: d.data, next: d.next, layers: d.layers.map(layerOut) };
  const text = new TextEncoder().encode(JSON.stringify({ ...list, runs: runs.map((r) => r.length) }));
  const out = new Uint8Array(HEAD + text.length + runs.reduce((n, r) => n + r.length, 0) + 4), v = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) out[i] = MAGIC.charCodeAt(i);
  v.setUint32(8, versionFor(d), true); v.setUint32(12, text.length, true); out.set(text, HEAD); let o = HEAD + text.length; for (const r of runs) { out.set(r, o); o += r.length; }
  v.setUint32(o, crc32(out, 0, o), true); return out;
}
const isLayerFile = (b) => b.length >= HEAD && [...MAGIC].every((c, i) => b[i] === c.charCodeAt(0));

function open(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : bad('BAD_FILE', 'no bytes to open');
  if (!isLayerFile(b)) bad('BAD_FILE', 'this is not a picture with layers');
  const v = new DataView(b.buffer, b.byteOffset, b.length), version = v.getUint32(8, true), n = v.getUint32(12, true), end = b.length - 4;
  if (version > VERSION) bad('BAD_VERSION', `the file is from a newer version (${version}; this one reads up to ${VERSION})`);
  if (version < 1 || HEAD + n > end) bad('BAD_FILE', 'the file is broken: it is cut short');
  if (crc32(b, 0, end) !== v.getUint32(end, true)) bad('BAD_FILE', 'the file is broken: it is cut short, or something in it was changed');
  try { return read(b, n, end); } catch (e) {
    if (e instanceof LayerError && e.code === 'BAD_FILE') throw e;
    if (e instanceof LayerError || e instanceof SyntaxError || e instanceof TypeError) bad('BAD_FILE', `the file holds something no version wrote: ${e.message}`);   // whole by its CRC, yet not a picture
    throw e;
  }
}
const openPlain = (s, size) => (s.length === size ? s.slice() : broken());
function read(b, n, end) {
  const { runs, ...list } = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(b.subarray(HEAD, HEAD + n))), at = [], opened = new Map(); let o = HEAD + n;
  if (!Array.isArray(runs) || 'selection' in list) broken();
  for (const len of runs) { if (!Number.isInteger(len) || len < 1 || o + len > end) broken(); at.push(b.subarray(o, o + len)); o += len; } if (o !== end) broken();
  const run = (i, fn, size) => { if (!Number.isInteger(i) || !at[i]) broken(); const had = opened.get(i); if (had) { if (had.fn !== fn || had.size !== size) broken(); return had.out; } const out = fn(at[i], size); opened.set(i, { fn, size, out }); return out; };
  const sheetIn = (s, ch) => {
    const tiles = new Map(); let last = -1; if (Object.keys(s).length !== 2) broken();
    for (const [key, t] of s.tiles) { if (!(key > last)) broken(); last = key; tiles.set(key, ch === 1 && t === 'full' ? FULL : ch === 1 && t === 'none' ? NONE : ch === 1 ? run(t, openMask, T * T) : run(t, openColour, T * T)); }
    return sheet(ch, s.base, tiles);
  };
  const layerIn = (l, deep) => {
    if (deep > MAX.deep) bad('TOO_MANY', 'too many groups in one another');
    const o = { ...l }; if (l.sheet) o.sheet = sheetIn(l.sheet, 4); if (l.mask) o.mask = { ...l.mask, sheet: sheetIn(l.mask.sheet, 1) };
    if (l.picture) { const { width: w, height: h, rgba } = l.picture; if (!(w >= 1 && w <= MAX.side && h >= 1 && h <= MAX.side)) broken(); o.picture = { width: w, height: h, rgba: run(rgba, openColour, w * h) }; }
    if (l.bytes) { o.bytes = {}; for (const [k, v] of Object.entries(l.bytes)) { if (!Array.isArray(v) || v.length !== 3 || !Number.isInteger(v[1]) || v[1] < 1 || v[1] > MAX.own || (v[2] !== 'plain' && (v[2] !== 'colour' || v[1] % 4))) broken(); o.bytes[k] = v[2] === 'colour' ? run(v[0], openColour, v[1] / 4) : run(v[0], openPlain, v[1]); } }
    if (l.layers) o.layers = l.layers.map((c) => layerIn(c, deep + 1)); return o;
  };
  if (list.layers.length > MAX.layers) bad('TOO_MANY', `${list.layers.length} layers`);
  const doc = checkDoc({ ...list, layers: list.layers.map((l) => layerIn(l, 0)) });
  if (opened.size !== at.length) broken(); return doc;
}

module.exports = { save, open, isLayerFile, versionFor, VERSION, packColour, openColour, packMask, openMask };
