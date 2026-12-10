// app/home/world/ddstex.js: THE WORLD's TEXTURE PATH (L319 A). A car's textures are DDS, read at run time from the player's own AC folder (inside its kn5,
// or a skin's file of the same name); this reads one as it is stored and says how it goes to the GPU. node --test app/test/world-dds.test.js
//
// BLOCK-COMPRESSED STAYS COMPRESSED (the plan, item 2; the D707 ring measured 3,155 MB of textures and 4.4 GB of GPU memory with every DDS decoded to
// RGBA8): BC1 (DXT1), BC2 (DXT3) and BC3 (DXT5) are uploaded as their own blocks, every mip level the file holds, through WebGPU's
// `texture-compression-bc`. Only where the adapter lacks BC, or the texture's sides are not whole 4x4 blocks (WebGPU refuses those), is level 0 decoded
// to RGBA8 here, and the GPU makes the mips. An uncompressed file (32-bit with masks, as the builder's src/texture/dds.js writes, or 24-bit) is read
// to RGBA8 with its own mips.
//
// FORMAT (Microsoft, "DDS_HEADER", "DDS_PIXELFORMAT" and "Block Compression (Direct3D 10)"; the same reading as the D707 prototype's decoder): the magic
// "DDS ", a 124-byte header (height at 12, width at 16, mip count at 28 when flag 0x20000, the pixel format at 76: flags at 80, FourCC at 84, bit
// count at 88, masks at 92), then each level, largest first, a level of w x h taking ceil(w/4) * ceil(h/4) blocks. DX10 headers (BC4-7) are refused:
// AC's cars do not use them (D707: every car texture on D read as DXT1, DXT5 or uncompressed), and a refusal names the file's format.
//
//   readDds(bytes) -> { format: 'bc1'|'bc2'|'bc3'|'rgba8', width, height, mips: [{ width, height, data }], note }   (throws DdsError)
//   decodeBc(format, width, height, blocks) -> RGBA8 (Uint8Array)
//   plan(tex, { bc }) -> { upload: 'compressed'|'rgba8', format, mips, bytes, why }: what goes to the GPU
(function () {
'use strict';

class DdsError extends Error { constructor(m) { super(m); this.name = 'DdsError'; } }
const BLOCK = { bc1: 8, bc2: 16, bc3: 16 };
const FOURCC = { DXT1: 'bc1', DXT3: 'bc2', DXT5: 'bc3' };
const MAX_SIDE = 16384;

function readDds(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b.length < 128 || String.fromCharCode(b[0], b[1], b[2], b[3]) !== 'DDS ') throw new DdsError('not a DDS file (no "DDS " magic and 124-byte header)');
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), u32 = (o) => v.getUint32(o, true);
  const flags = u32(8), height = u32(12), width = u32(16), pfFlags = u32(80), bits = u32(88);
  if (!width || !height || width > MAX_SIDE || height > MAX_SIDE) throw new DdsError(`a DDS of size ${width}x${height} (1 to ${MAX_SIDE} a side)`);
  const claimed = flags & 0x20000 ? Math.max(1, u32(28)) : 1;
  const cc = pfFlags & 0x4 ? String.fromCharCode(b[84], b[85], b[86], b[87]) : null;
  let format, levelBytes;
  if (cc) {
    format = FOURCC[cc];
    if (!format) throw new DdsError(`a DDS in ${JSON.stringify(cc)}, which the world does not read (DXT1, DXT3, DXT5 or uncompressed)`);
    levelBytes = (w, h) => Math.ceil(w / 4) * Math.ceil(h / 4) * BLOCK[format];
  } else if (bits === 32 || bits === 24) {
    format = 'rgba8'; levelBytes = (w, h) => w * h * (bits / 8);
  } else throw new DdsError(`a ${bits}-bit uncompressed DDS, which the world does not read (24 or 32)`);
  const masks = [u32(92), u32(96), u32(100), pfFlags & 0x1 ? u32(104) : 0];
  const mips = []; let o = 128, w = width, h = height;
  for (let i = 0; i < claimed; i++) {
    const n = levelBytes(w, h);
    if (o + n > b.length) { if (i === 0) throw new DdsError(`the file ends inside level 0 (${b.length - o} of ${n} bytes)`); break; }
    const raw = b.subarray(o, o + n);
    mips.push({ width: w, height: h, data: format === 'rgba8' ? unmask(raw, w * h, bits, masks) : raw });
    o += n; w = Math.max(1, w >> 1); h = Math.max(1, h >> 1);
  }
  const note = mips.length < claimed ? `${claimed} mip levels claimed, ${mips.length} present` : '';
  return { format, width, height, mips, note };
}

// uncompressed texels through their channel masks to RGBA8 (alpha 255 where the file has no alpha mask)
function unmask(raw, n, bits, masks) {
  const out = new Uint8Array(n * 4), step = bits / 8;
  // the common case (every T-180 car file read on D, L319: A8R8G8B8): each mask is one whole byte or none, so a texel's channels are its bytes
  // reordered, with no scaling. Measured on D's cars: the general loop below took 185-204 ms of the page's thread for a large car's textures.
  const at = masks.map((m) => [0xff, 0xff00, 0xff0000, 0xff000000].indexOf(m >>> 0));
  if (masks.every((m, c) => m === 0 || (at[c] >= 0 && at[c] < step))) {
    const [r, g, b, a] = at;
    for (let i = 0, p = 0, q = 0; i < n; i++, p += step, q += 4) { out[q] = r < 0 ? 255 : raw[p + r]; out[q + 1] = g < 0 ? 255 : raw[p + g]; out[q + 2] = b < 0 ? 255 : raw[p + b]; out[q + 3] = a < 0 ? 255 : raw[p + a]; }
    return out;
  }
  const shift = masks.map((m) => (m ? 31 - Math.clz32(m & -m) : 0)), scale = masks.map((m, i) => (m ? 255 / (m >>> shift[i]) : 0));
  for (let i = 0, p = 0; i < n; i++, p += step) {
    const x = (raw[p] | (raw[p + 1] << 8) | (raw[p + 2] << 16) | (step === 4 ? raw[p + 3] << 24 : 0)) >>> 0;
    for (let c = 0; c < 4; c++) out[i * 4 + c] = masks[c] ? Math.round(((x & masks[c]) >>> shift[c]) * scale[c]) : 255;
  }
  return out;
}

// BC1/BC2/BC3 blocks to RGBA8 (the fallback where the adapter has no BC)
function decodeBc(format, width, height, blocks) {
  const bs = BLOCK[format]; if (!bs) throw new DdsError(`no BC decoder for ${format}`);
  const bw = Math.ceil(width / 4), bh = Math.ceil(height / 4);
  if (blocks.length < bw * bh * bs) throw new DdsError(`${blocks.length} bytes for ${bw * bh} blocks of ${bs}`);
  const out = new Uint8Array(width * height * 4);
  const c565 = (c) => [((c >> 11) & 31) * 255 / 31, ((c >> 5) & 63) * 255 / 63, (c & 31) * 255 / 31];
  const pal = [null, null, null, null], alpha = new Uint8Array(16);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    const p = (by * bw + bx) * bs, cp = format === 'bc1' ? p : p + 8;
    const c0 = blocks[cp] | (blocks[cp + 1] << 8), c1 = blocks[cp + 2] | (blocks[cp + 3] << 8);
    const bits = (blocks[cp + 4] | (blocks[cp + 5] << 8) | (blocks[cp + 6] << 16) | (blocks[cp + 7] << 24)) >>> 0;
    const A = c565(c0), B = c565(c1); pal[0] = A; pal[1] = B;
    const four = c0 > c1 || format !== 'bc1';
    if (four) { pal[2] = A.map((x, i) => (2 * x + B[i]) / 3); pal[3] = A.map((x, i) => (x + 2 * B[i]) / 3); }
    else { pal[2] = A.map((x, i) => (x + B[i]) / 2); pal[3] = [0, 0, 0]; }
    if (format === 'bc3') {
      const a0 = blocks[p], a1 = blocks[p + 1], ap = [a0, a1];
      if (a0 > a1) for (let k = 1; k < 7; k++) ap.push(((7 - k) * a0 + k * a1) / 7); else { for (let k = 1; k < 5; k++) ap.push(((5 - k) * a0 + k * a1) / 5); ap.push(0, 255); }
      let lo = blocks[p + 2] | (blocks[p + 3] << 8) | (blocks[p + 4] << 16), hi = blocks[p + 5] | (blocks[p + 6] << 8) | (blocks[p + 7] << 16);
      for (let k = 0; k < 8; k++) { alpha[k] = Math.round(ap[lo & 7]); lo >>= 3; }
      for (let k = 8; k < 16; k++) { alpha[k] = Math.round(ap[hi & 7]); hi >>= 3; }
    } else if (format === 'bc2') for (let k = 0; k < 16; k++) alpha[k] = ((blocks[p + (k >> 1)] >> ((k & 1) * 4)) & 15) * 17;
    for (let k = 0; k < 16; k++) {
      const x = bx * 4 + (k & 3), y = by * 4 + (k >> 2); if (x >= width || y >= height) continue;
      const ci = (bits >>> (2 * k)) & 3, c = pal[ci], q = (y * width + x) * 4;
      out[q] = Math.round(c[0]); out[q + 1] = Math.round(c[1]); out[q + 2] = Math.round(c[2]);
      out[q + 3] = format === 'bc1' ? (!four && ci === 3 ? 0 : 255) : alpha[k];
    }
  }
  return out;
}

// what goes to the GPU: the stored blocks where it can, else level 0 decoded (the GPU then makes the mips)
function plan(tex, { bc }) {
  const sum = (mips) => mips.reduce((s, m) => s + m.data.length, 0);
  if (tex.format === 'rgba8') return { upload: 'rgba8', format: 'rgba8', mips: tex.mips, bytes: sum(tex.mips), why: 'stored uncompressed' };
  const whole = tex.width % 4 === 0 && tex.height % 4 === 0;
  if (bc && whole) return { upload: 'compressed', format: tex.format, mips: tex.mips, bytes: sum(tex.mips), why: 'stored block-compressed; the adapter has BC' };
  const m0 = tex.mips[0], mips = [{ width: m0.width, height: m0.height, data: decodeBc(tex.format, m0.width, m0.height, m0.data) }];
  return { upload: 'rgba8', format: 'rgba8', mips, bytes: sum(mips), why: !whole ? `decoded: ${tex.width}x${tex.height} is not whole 4x4 blocks` : 'decoded: the adapter has no BC' };
}

const api = { readDds, decodeBc, plan, DdsError, BLOCK };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof self !== 'undefined') self.T180WorldDds = api;   // the page (self is its window) and the world's worker
})();
