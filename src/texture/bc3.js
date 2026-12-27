// bc3.js: 8-bit RGBA -> a PACKED DDS (BC3, "DXT5") with every smaller copy: a byte a dot where dds.js writes four. Dependency-free.
//
//   await packBc3({ width, height, rgba }, { rest, slice, told })  the file's bytes. It works `slice` ms at a time and then waits for `rest()`, so a page
//                    that draws goes on drawing; told(share) says how far it is, 0 to 1. Without `rest` it runs through
//   bc3Size(w, h)    how many bytes that file will have, before any of it is made
//
// FORMAT (Microsoft, "Block Compression", Direct3D 11, BC3): 16 bytes hold 4 x 4 dots. The first eight are the alpha on its own: two ends and eight steps.
// The last eight are the colour: two ends of 5, 6 and 5 bits, and four steps. The alpha of a car's paint is no opacity but a mask the car's shader reads,
// so it must not lean on the colour: that is why this and not the packer of src/export/worldpictures.js, which lays one line through all four.
// Lossy: for paint. A normal map is refused nowhere here, and must not be brought.
//
// The smaller copies are averaged IN LIGHT, not as stored: a thin white stripe on red keeps its brightness from afar. The alpha is averaged as it is.
'use strict';

const { TextureError } = require('./errors.js');
const { MAX_SIDE, mipCount } = require('./dds.js');

const HEAD = 128, BLOCK = 16;
const blocksOf = (w, h) => Math.ceil(w / 4) * Math.ceil(h / 4);
const sidesOf = (W, H) => Array.from({ length: mipCount(W, H) }, (_, k) => [Math.max(1, W >> k), Math.max(1, H >> k)]);

function sizeFault(W, H) {
  if (!(Number.isInteger(W) && Number.isInteger(H) && W > 0 && H > 0)) return new TextureError('BAD_IMAGE', `DDS: ${W}×${H} is not an image size`);
  if (W > MAX_SIDE || H > MAX_SIDE) return new TextureError('TEXTURE_TOO_LARGE', `${W}×${H}: AC takes textures up to ${MAX_SIDE} on a side`);
  if ((W & (W - 1)) || (H & (H - 1)) || W < 4 || H < 4) return new TextureError('BAD_IMAGE', `DDS: ${W}×${H}: a packed picture's sides are 4, 8, 16 and so on`);
  return null;
}

function bc3Size(W, H) {
  const bad = sizeFault(W, H); if (bad) throw bad;
  return HEAD + BLOCK * sidesOf(W, H).reduce((sum, [w, h]) => sum + blocksOf(w, h), 0);
}

// ---- light and back ----
const LIGHT = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const STORED = Uint8Array.from({ length: 4097 }, (_, i) => { const v = i / 4096; return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); });
// so dark that the table's steps are wider than the values': worked out
const store = (v) => (v < 0.02 ? Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)) : STORED[Math.round(v * 4096)]);

/** Rows y0 to y1 of the copy half as large (a side of 1 stays 1). */
function halveRows(from, W, H, to, w, y0, y1) {
  const sx = W > 1 ? 4 : 0, sy = H > 1 ? 4 * W : 0;
  for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) {
    const a = 4 * ((H > 1 ? 2 * y : y) * W + (W > 1 ? 2 * x : x)), b = a + sx, c = a + sy, d = c + sx, o = 4 * (y * w + x);
    for (let k = 0; k < 3; k++) {
      const p = from[a + k], q = from[b + k], r = from[c + k], s = from[d + k];
      to[o + k] = p === q && q === r && r === s ? p : store((LIGHT[p] + LIGHT[q] + LIGHT[r] + LIGHT[s]) / 4);
    }
    to[o + 3] = (from[a + 3] + from[b + 3] + from[c + 3] + from[d + 3] + 2) >> 2;
  }
}

// ---- one block ----
const up5 = (v) => (v << 3) | (v >> 2), up6 = (v) => (v << 2) | (v >> 4);
/** For a value that fills a whole block: the two ends whose step a third of the way comes nearest it, so a flat colour is not off by what 5 or 6 bits hold. */
const flatEnds = (bits, up) => {
  const n = 1 << bits, out = new Uint8Array(512);
  for (let v = 0; v < 256; v++) {
    let least = Infinity;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      const off = Math.abs((2 * up(a) + up(b)) / 3 - v) + Math.abs(up(a) - up(b)) * 0.01;   // of two as near, the ends that lie closer: a card may round its steps its own way
      if (off < least) { least = off; out[2 * v] = a; out[2 * v + 1] = b; }
    }
  }
  return out;
};
let FLAT5 = null, FLAT6 = null;

const D = new Uint8Array(64), E = new Float64Array(6), Q = new Int32Array(6), P = new Int32Array(12), AT = new Uint8Array(16), BEST = new Uint8Array(16), KEPT = new Int32Array(6);
const clamp = (v, most) => (v < 0 ? 0 : v > most ? most : v);

/** The ends of E as they can be written, and the nearest of the four steps for each dot; how far off that is, squared and summed. */
function fit() {
  for (let e = 0; e < 6; e += 3) {
    Q[e] = clamp(Math.round(E[e] * 31 / 255), 31); Q[e + 1] = clamp(Math.round(E[e + 1] * 63 / 255), 63); Q[e + 2] = clamp(Math.round(E[e + 2] * 31 / 255), 31);
    P[e] = up5(Q[e]); P[e + 1] = up6(Q[e + 1]); P[e + 2] = up5(Q[e + 2]);
  }
  for (let c = 0; c < 3; c++) { P[6 + c] = (2 * P[c] + P[3 + c]) / 3 | 0; P[9 + c] = (P[c] + 2 * P[3 + c]) / 3 | 0; }
  let sum = 0;
  for (let i = 0; i < 16; i++) {
    const r = D[4 * i], g = D[4 * i + 1], b = D[4 * i + 2]; let least = Infinity, at = 0;
    for (let s = 0; s < 4; s++) { const x = r - P[3 * s], y = g - P[3 * s + 1], z = b - P[3 * s + 2], off = x * x + y * y + z * z; if (off < least) { least = off; at = s; } }
    AT[i] = at; sum += least;
  }
  return sum;
}
const SHARE = [1, 0, 2 / 3, 1 / 3];   // how much of the first end each step holds

function colour(out, o) {
  let flat = true; for (let i = 4; i < 64 && flat; i += 4) flat = D[i] === D[0] && D[i + 1] === D[1] && D[i + 2] === D[2];
  if (flat) {
    if (!FLAT5) { FLAT5 = flatEnds(5, up5); FLAT6 = flatEnds(6, up6); }
    for (let c = 0; c < 3; c++) { const T = c === 1 ? FLAT6 : FLAT5; KEPT[c] = T[2 * D[c]]; KEPT[3 + c] = T[2 * D[c] + 1]; }
    BEST.fill(2);
  } else {
    let mr = 0, mg = 0, mb = 0; for (let i = 0; i < 64; i += 4) { mr += D[i]; mg += D[i + 1]; mb += D[i + 2]; } mr /= 16; mg /= 16; mb /= 16;
    let rr = 0, rg = 0, rb = 0, gg = 0, gb = 0, bb = 0;
    for (let i = 0; i < 64; i += 4) { const r = D[i] - mr, g = D[i + 1] - mg, b = D[i + 2] - mb; rr += r * r; rg += r * g; rb += r * b; gg += g * g; gb += g * b; bb += b * b; }
    let x, y, z; if (rr >= gg && rr >= bb) { x = rr; y = rg; z = rb; } else if (gg >= bb) { x = rg; y = gg; z = gb; } else { x = rb; y = gb; z = bb; }   // the line the colours lie along
    for (let k = 0; k < 4; k++) { const a = rr * x + rg * y + rb * z, b = rg * x + gg * y + gb * z, c = rb * x + gb * y + bb * z, l = Math.sqrt(a * a + b * b + c * c); if (!(l > 0)) break; x = a / l; y = b / l; z = c / l; }
    const l = Math.sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l;
    let from = Infinity, to = -Infinity; for (let i = 0; i < 64; i += 4) { const t = (D[i] - mr) * x + (D[i + 1] - mg) * y + (D[i + 2] - mb) * z; if (t < from) from = t; if (t > to) to = t; }
    E[0] = mr + to * x; E[1] = mg + to * y; E[2] = mb + to * z; E[3] = mr + from * x; E[4] = mg + from * y; E[5] = mb + from * z;
    let least = fit(); KEPT.set(Q); BEST.set(AT);
    for (let k = 0; k < 2 && least > 0; k++) {   // the two ends that suit these steps best
      let aa = 0, ab = 0, b2 = 0, ar = 0, ag = 0, az = 0, br = 0, bg = 0, bz = 0;
      for (let i = 0; i < 16; i++) { const a = SHARE[BEST[i]], b = 1 - a, r = D[4 * i], g = D[4 * i + 1], u = D[4 * i + 2]; aa += a * a; ab += a * b; b2 += b * b; ar += a * r; ag += a * g; az += a * u; br += b * r; bg += b * g; bz += b * u; }
      const det = aa * b2 - ab * ab; if (Math.abs(det) < 1e-9) break;
      E[0] = (ar * b2 - br * ab) / det; E[1] = (ag * b2 - bg * ab) / det; E[2] = (az * b2 - bz * ab) / det; E[3] = (br * aa - ar * ab) / det; E[4] = (bg * aa - ag * ab) / det; E[5] = (bz * aa - az * ab) / det;
      const off = fit(); if (off >= least) break; least = off; KEPT.set(Q); BEST.set(AT);
    }
  }
  let a = (KEPT[0] << 11) | (KEPT[1] << 5) | KEPT[2], b = (KEPT[3] << 11) | (KEPT[4] << 5) | KEPT[5], turn = 0;
  if (a < b) { const t = a; a = b; b = t; turn = 1; }   // the first end the larger: a reader that takes the older formats' rule sees four steps too
  out[o] = a & 255; out[o + 1] = a >> 8; out[o + 2] = b & 255; out[o + 3] = b >> 8;
  for (let y = 0; y < 4; y++) out[o + 4 + y] = (BEST[4 * y] ^ turn) | ((BEST[4 * y + 1] ^ turn) << 2) | ((BEST[4 * y + 2] ^ turn) << 4) | ((BEST[4 * y + 3] ^ turn) << 6);
}

function alpha(out, o) {
  let lo = 255, hi = 0; for (let i = 3; i < 64; i += 4) { if (D[i] < lo) lo = D[i]; if (D[i] > hi) hi = D[i]; }
  out[o] = hi; out[o + 1] = lo; for (let i = 2; i < 8; i++) out[o + i] = 0; if (hi === lo) return;
  for (let i = 0, bit = 0; i < 16; i++, bit += 3) {
    const s = Math.round(7 * (hi - D[4 * i + 3]) / (hi - lo)), at = s === 0 ? 0 : s === 7 ? 1 : s + 1, k = o + 2 + (bit >> 3), v = at << (bit & 7);   // the ends are steps 0 and 1, the six between them 2 to 7
    out[k] |= v & 255; if (v > 255) out[k + 1] |= v >> 8;
  }
}

/** One row of blocks of a copy w x h, from out[o] on. */
function blockRow(px, w, h, y, out, o) {
  for (let x = 0; x < w; x += 4, o += BLOCK) {
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const p = 4 * (Math.min(h - 1, y + j) * w + Math.min(w - 1, x + i)), d = 4 * (4 * j + i); D[d] = px[p]; D[d + 1] = px[p + 1]; D[d + 2] = px[p + 2]; D[d + 3] = px[p + 3]; }
    alpha(out, o); colour(out, o + 8);
  }
  return o;
}

function header(out, W, H) {
  const dv = new DataView(out.buffer), h = (i, v) => dv.setUint32(4 + 4 * i, v >>> 0, true);
  dv.setUint32(0, 0x20534444, true); h(0, 124); h(1, 0x1 | 0x2 | 0x4 | 0x1000 | 0x20000 | 0x80000);   // CAPS, HEIGHT, WIDTH, PIXELFORMAT, MIPMAPCOUNT, LINEARSIZE
  h(2, H); h(3, W); h(4, BLOCK * blocksOf(W, H)); h(6, mipCount(W, H)); h(18, 32); h(19, 0x4); h(20, 0x35545844);   // FOURCC "DXT5"
  h(26, 0x8 | 0x1000 | 0x400000);   // COMPLEX, TEXTURE, MIPMAP
}

async function packBc3({ width: W, height: H, rgba }, { rest = null, slice = 6, told = null, now = () => performance.now() } = {}) {
  const out = new Uint8Array(bc3Size(W, H));
  if (rgba.length !== 4 * W * H) throw new TextureError('BAD_IMAGE', `DDS: ${rgba.length} bytes for ${W}×${H} RGBA`);
  header(out, W, H);
  let o = HEAD, since = now(), px = rgba;
  const pause = async () => { if (!rest || now() - since < slice) return; if (told) told((o - HEAD) / (out.length - HEAD)); await rest(); since = now(); };
  for (const [k, [w, h]] of sidesOf(W, H).entries()) {
    if (k) { const [pw, ph] = [Math.max(1, W >> (k - 1)), Math.max(1, H >> (k - 1))], less = new Uint8Array(4 * w * h); for (let y = 0; y < h; y += 8) { halveRows(px, pw, ph, less, w, y, Math.min(h, y + 8)); await pause(); } px = less; }
    for (let y = 0; y < h; y += 4) { o = blockRow(px, w, h, y, out, o); await pause(); }
  }
  if (told) told(1);
  return out;
}

module.exports = { packBc3, bc3Size };
