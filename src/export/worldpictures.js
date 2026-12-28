// worldpictures.js: A DDS A QUARTER THE SIZE, for a picture that would otherwise lie on the graphics card at four bytes a dot. Dependency-free.
//
//   packDds(bytes, { most })   an uncompressed DDS of dds.js -> { bytes, rms, worst }: the same picture and all its smaller copies in BC7, a byte a dot; rms and worst: how far a value is off, of 255, over the full-size
//                              copy. bytes is null where rms is over `most`: such a picture is better left as it is
//   packDds(bytes, { fine: true })   the same with every way BC7 has (bc7.js): some thirty times as slow, and good for what goes four ways at once: relief maps, masks
//   unpackBlock(b, o)          one block back as 64 values, r g b a (for the tests, and for the rms)
//
// Microsoft, "BC7 Format" and "BC7 Format Mode Reference" (Direct3D 11): 16 bytes hold 4 x 4 dots. Only mode 6 is written: one line through the block's colours, its two ends of 7 bits a channel and one more that the four
// share, and 16 steps between them. It suits a picture whose neighbours differ mostly in how bright they are, as ground does; four channels that go their own ways it holds badly, and the rms says so.
'use strict';
const { TextureError } = require('../texture/errors.js'), FINE = require('./bc7.js');
const STEPS = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64], BGRA = 0x00ff0000, BC7_UNORM = 98;
const D = new Float64Array(64), lo = new Float64Array(4), hi = new Float64Array(4), E = new Int32Array(8), TRY = new Int32Array(8), AT = new Uint8Array(16), BEST = new Uint8Array(16), PAL = new Int32Array(64);

// the ends as they can be written, and the nearest step for each dot; how far off that is
function fit(e0, e1) {
  for (const [end, o] of [[e0, 0], [e1, 4]]) { let least = Infinity, bit = 0; for (let p = 0; p < 2; p++) { let off = 0; for (let c = 0; c < 4; c++) { const q = Math.min(127, Math.max(0, Math.round((end[c] - p) / 2))); off += (2 * q + p - end[c]) ** 2; } if (off < least) { least = off; bit = p; } } for (let c = 0; c < 4; c++) TRY[o + c] = 2 * Math.min(127, Math.max(0, Math.round((end[c] - bit) / 2))) + bit; }
  for (let s = 0; s < 16; s++) for (let c = 0; c < 4; c++) PAL[4 * s + c] = ((64 - STEPS[s]) * TRY[c] + STEPS[s] * TRY[4 + c] + 32) >> 6;
  const d0 = TRY[4] - TRY[0], d1 = TRY[5] - TRY[1], d2 = TRY[6] - TRY[2], d3 = TRY[7] - TRY[3], dd = d0 * d0 + d1 * d1 + d2 * d2 + d3 * d3; let sum = 0;
  for (let i = 0; i < 16; i++) { const o = 4 * i, along = dd ? 15 * ((D[o] - TRY[0]) * d0 + (D[o + 1] - TRY[1]) * d1 + (D[o + 2] - TRY[2]) * d2 + (D[o + 3] - TRY[3]) * d3) / dd : 0, mid = Math.min(15, Math.max(0, Math.round(along))); let least = Infinity;
    for (let s = Math.max(0, mid - 1); s <= Math.min(15, mid + 1); s++) { const off = (D[o] - PAL[4 * s]) ** 2 + (D[o + 1] - PAL[4 * s + 1]) ** 2 + (D[o + 2] - PAL[4 * s + 2]) ** 2 + (D[o + 3] - PAL[4 * s + 3]) ** 2; if (off < least) { least = off; AT[i] = s; } } sum += least; }
  return sum;
}
const C = new Float64Array(16), mean = new Float64Array(4), axis = new Float64Array(4), turn = new Float64Array(4);
// D's 16 dots -> a block at out[o]; gives back how far off it is, squared and summed
function block(out, o) {
  mean.fill(0); C.fill(0); for (let i = 0; i < 64; i++) mean[i & 3] += D[i] / 16; for (let i = 0; i < 64; i += 4) for (let a = 0; a < 4; a++) for (let b = a; b < 4; b++) C[4 * a + b] += (D[i + a] - mean[a]) * (D[i + b] - mean[b]); for (let a = 1; a < 4; a++) for (let b = 0; b < a; b++) C[4 * a + b] = C[4 * b + a];
  let most = 0; for (let c = 1; c < 4; c++) if (C[5 * c] > C[5 * most]) most = c; for (let c = 0; c < 4; c++) axis[c] = C[4 * most + c];   // the line they lie along
  for (let k = 0; k < 6; k++) { let l = 0; for (let a = 0; a < 4; a++) { turn[a] = 0; for (let b = 0; b < 4; b++) turn[a] += C[4 * a + b] * axis[b]; l += turn[a] * turn[a]; } l = Math.sqrt(l); if (!(l > 0)) break; for (let a = 0; a < 4; a++) axis[a] = turn[a] / l; }
  const l = Math.hypot(axis[0], axis[1], axis[2], axis[3]); let from = 0, to = 0; if (l > 0) { from = Infinity; to = -Infinity; for (let c = 0; c < 4; c++) axis[c] /= l; for (let i = 0; i < 64; i += 4) { let t = 0; for (let c = 0; c < 4; c++) t += (D[i + c] - mean[c]) * axis[c]; if (t < from) from = t; if (t > to) to = t; } }
  for (let c = 0; c < 4; c++) { lo[c] = mean[c] + from * axis[c]; hi[c] = mean[c] + to * axis[c]; }
  let least = fit(lo, hi); E.set(TRY); BEST.set(AT);
  for (let k = 0; k < 2 && least > 0; k++) { let aa = 0, ab = 0, bb = 0; const ax = [0, 0, 0, 0], bx = [0, 0, 0, 0]; for (let i = 0; i < 16; i++) { const b = STEPS[BEST[i]] / 64, a = 1 - b; aa += a * a; ab += a * b; bb += b * b; for (let c = 0; c < 4; c++) { ax[c] += a * D[4 * i + c]; bx[c] += b * D[4 * i + c]; } }   // the two ends that suit these steps best
    const det = aa * bb - ab * ab; if (Math.abs(det) < 1e-9) break; for (let c = 0; c < 4; c++) { lo[c] = Math.min(255, Math.max(0, (ax[c] * bb - bx[c] * ab) / det)); hi[c] = Math.min(255, Math.max(0, (bx[c] * aa - ax[c] * ab) / det)); } const off = fit(lo, hi); if (off >= least) break; least = off; E.set(TRY); BEST.set(AT); }
  if (BEST[0] > 7) { for (let c = 0; c < 4; c++) { const t = E[c]; E[c] = E[4 + c]; E[4 + c] = t; } for (let i = 0; i < 16; i++) BEST[i] = 15 - BEST[i]; }   // the first dot's step is written without its highest bit
  let bit = 0; const put = (v, n) => { for (let k = 0; k < n; k++, bit++) if ((v >> k) & 1) out[o + (bit >> 3)] |= 1 << (bit & 7); }; put(64, 7); for (let c = 0; c < 4; c++) { put(E[c] >> 1, 7); put(E[4 + c] >> 1, 7); } put(E[0] & 1, 1); put(E[4] & 1, 1); for (let i = 0; i < 16; i++) put(BEST[i], i ? 4 : 3);
  return least;
}
function unpackBlock(b, o) {
  let bit = 0; const get = (n) => { let v = 0; for (let k = 0; k < n; k++, bit++) v |= ((b[o + (bit >> 3)] >> (bit & 7)) & 1) << k; return v; }; if (get(7) !== 64) throw new TextureError('BAD_IMAGE', 'BC7: a block that is not of mode 6');
  const e = Array.from({ length: 8 }, () => get(7)), p = [get(1), get(1)], out = new Uint8Array(64); for (let i = 0; i < 16; i++) { const w = STEPS[get(i ? 4 : 3)]; for (let c = 0; c < 4; c++) out[4 * i + c] = ((64 - w) * (2 * e[2 * c] + p[0]) + w * (2 * e[2 * c + 1] + p[1]) + 32) >> 6; } return out;
}

function packDds(bytes, { most = Infinity, fine = false } = {}) {
  const lay = fine ? FINE.pack : block, back = fine ? FINE.unpack : unpackBlock;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), h = (i) => dv.getUint32(4 + 4 * i, true); if (dv.getUint32(0, true) !== 0x20534444) throw new TextureError('BAD_IMAGE', 'BC7: not a DDS');
  if (h(20) !== 0 || h(21) !== 32 || h(22) !== BGRA) throw new TextureError('BAD_IMAGE', 'BC7: only an uncompressed DDS of 32 bits is packed'); const H = h(2), W = h(3), levels = Math.max(1, h(6)); if (W % 4 || H % 4) throw new TextureError('BAD_IMAGE', `BC7: ${W}×${H} is not a whole number of blocks`);
  const at = Array.from({ length: levels }, (_, k) => [Math.max(1, W >> k), Math.max(1, H >> k)]), blocks = ([w, hh]) => Math.ceil(w / 4) * Math.ceil(hh / 4), out = new Uint8Array(148 + 16 * at.reduce((s, l) => s + blocks(l), 0)), ov = new DataView(out.buffer), o32 = (i, v) => ov.setUint32(4 + 4 * i, v >>> 0, true);
  ov.setUint32(0, 0x20534444, true); o32(0, 124); o32(1, 0x1 | 0x2 | 0x4 | 0x1000 | 0x20000 | 0x80000); o32(2, H); o32(3, W); o32(4, 16 * blocks([W, H])); o32(6, levels); o32(18, 32); o32(19, 0x4); o32(20, 0x30315844); o32(26, 0x8 | 0x1000 | 0x400000); o32(31, BC7_UNORM); o32(32, 3); o32(34, 1);   // LINEARSIZE; "DX10"; then format, 2D, no flags, one picture, no word on its alpha
  let from = 128, to = 148, rms = 0, worst = 0;
  at.forEach(([w, hh], k) => { let sum = 0; for (let y = 0; y < hh; y += 4) for (let x = 0; x < w; x += 4) { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const p = from + 4 * (Math.min(hh - 1, y + j) * w + Math.min(w - 1, x + i)), d = 4 * (4 * j + i); D[d] = bytes[p + 2]; D[d + 1] = bytes[p + 1]; D[d + 2] = bytes[p]; D[d + 3] = bytes[p + 3]; }
      const off = fine ? lay(D, out, to) : lay(out, to); sum += off; if (!k && off > worst * worst) for (const [q, v] of back(out, to).entries()) worst = Math.max(worst, Math.abs(v - D[q])); to += 16; } from += 4 * w * hh; if (!k) rms = Math.sqrt(sum / (4 * w * hh)); });
  return { bytes: rms > most ? null : out, rms, worst };
}
module.exports = { packDds, unpackBlock, BC7_UNORM };
