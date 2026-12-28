// blend.js: how a layer's colour meets what is under it. The formulas are the W3C's, "Compositing and Blending Level 1"
// (https://www.w3.org/TR/compositing-1/, 21 March 2024), sections 5, 6 and 10:
//   the blend, only as far as there is something under it:  Cs' = (1 − αb)·Cs + αb·B(Cb, Cs)
//   then the layer over it:                                 αo·Co = αs·Cs' + (1 − αs)·αb·Cb,   αo = αs + αb·(1 − αs)
// `add` is not in that text: min(1, Cb + Cs), which the texture maker has and light needs.
//
// EACH LAYER ENDS IN 8 BITS, before the next one. So a stack taken up again from a kept half way gives the same bytes as one
// made from the ground up, and it does not matter which part of the picture is made first.
'use strict';

const hard = (b, s) => (s <= 0.5 ? b * 2 * s : b + (2 * s - 1) - b * (2 * s - 1));
const soft = (b, s) => (s <= 0.5 ? b - (1 - 2 * s) * b * (1 - b) : b + (2 * s - 1) * ((b <= 0.25 ? ((16 * b - 12) * b + 4) * b : Math.sqrt(b)) - b));
const EACH = {
  multiply: (b, s) => b * s,
  screen: (b, s) => b + s - b * s,
  overlay: (b, s) => hard(s, b),
  darken: (b, s) => (b < s ? b : s),
  lighten: (b, s) => (b > s ? b : s),
  'color-dodge': (b, s) => (b === 0 ? 0 : s >= 1 ? 1 : Math.min(1, b / (1 - s))),
  'color-burn': (b, s) => (b >= 1 ? 1 : s === 0 ? 0 : 1 - Math.min(1, (1 - b) / s)),
  'hard-light': hard,
  'soft-light': soft,
  difference: (b, s) => (b > s ? b - s : s - b),
  exclusion: (b, s) => b + s - 2 * b * s,
  add: (b, s) => Math.min(1, b + s),
};
const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
const sat = (c) => Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]);
function setLum(c, l) {
  const d = l - lum(c), o = [c[0] + d, c[1] + d, c[2] + d], L = lum(o), n = Math.min(o[0], o[1], o[2]), x = Math.max(o[0], o[1], o[2]);
  for (let i = 0; i < 3; i++) { if (n < 0) o[i] = L + ((o[i] - L) * L) / (L - n); if (x > 1) o[i] = L + ((o[i] - L) * (1 - L)) / (x - L); }
  return o;
}
function setSat(c, s) { const n = Math.min(c[0], c[1], c[2]), x = Math.max(c[0], c[1], c[2]); return x > n ? [((c[0] - n) * s) / (x - n), ((c[1] - n) * s) / (x - n), ((c[2] - n) * s) / (x - n)] : [0, 0, 0]; }
const WHOLE = {
  hue: (b, s) => setLum(setSat(s, sat(b)), lum(b)),
  saturation: (b, s) => setLum(setSat(b, sat(s)), lum(b)),
  color: (b, s) => setLum(s, lum(b)),
  luminosity: (b, s) => setLum(b, lum(s)),
};
const BLENDS = Object.freeze(['normal', ...Object.keys(EACH), ...Object.keys(WHOLE)]);

const byte = (x) => (x <= 0 ? 0 : x >= 1 ? 255 : (x * 255 + 0.5) | 0);
/** Lay `src` over `buf` (both 8-bit RGBA of one size), in place. `mask` is null or one byte a pixel. */
function over(buf, src, mask, opacity, mode) {
  const each = EACH[mode], whole = WHOLE[mode], n = buf.length, k0 = opacity / 255;
  for (let i = 0, m = 0; i < n; i += 4, m++) {
    const sa = src[i + 3]; if (!sa && buf[i + 3]) continue;
    const as = mask ? (sa * k0 * mask[m]) / 255 : sa * k0, ba = buf[i + 3];
    if (ba === 0) { buf[i] = src[i]; buf[i + 1] = src[i + 1]; buf[i + 2] = src[i + 2]; buf[i + 3] = (as * 255 + 0.5) | 0; continue; }   // nothing under it: the layer's own bytes
    if (as === 0) continue;
    if (!each && !whole) {
      if (as === 1) { buf[i] = src[i]; buf[i + 1] = src[i + 1]; buf[i + 2] = src[i + 2]; buf[i + 3] = 255; continue; }
      if (ba === 255) {
        buf[i] = (buf[i] + (src[i] - buf[i]) * as + 0.5) | 0; buf[i + 1] = (buf[i + 1] + (src[i + 1] - buf[i + 1]) * as + 0.5) | 0; buf[i + 2] = (buf[i + 2] + (src[i + 2] - buf[i + 2]) * as + 0.5) | 0; continue;
      }
    }
    const ab = ba / 255, ao = as + ab - as * ab, under = (ab * (1 - as)) / ao, top = as / ao;
    if (whole) {
      const b = [buf[i] / 255, buf[i + 1] / 255, buf[i + 2] / 255], s = [src[i] / 255, src[i + 1] / 255, src[i + 2] / 255], c = whole(b, s);
      for (let j = 0; j < 3; j++) buf[i + j] = byte(top * ((1 - ab) * s[j] + ab * c[j]) + under * b[j]);
    } else for (let j = 0; j < 3; j++) {
      const b = buf[i + j] / 255, s = src[i + j] / 255;
      buf[i + j] = byte(top * (each ? (1 - ab) * s + ab * each(b, s) : s) + under * b);
    }
    buf[i + 3] = byte(ao);
  }
}
/** Go from `buf` part of the way to `to`, in place: how far is the opacity times the mask. For groups that let through, and adjustments. */
function towards(buf, to, mask, opacity) {
  for (let i = 0, m = 0; i < buf.length; i += 4, m++) {
    const k = mask ? (opacity * mask[m]) / 255 : opacity; if (k === 0) continue;
    if (k === 1) { buf[i] = to[i]; buf[i + 1] = to[i + 1]; buf[i + 2] = to[i + 2]; buf[i + 3] = to[i + 3]; continue; }
    const a0 = buf[i + 3] * (1 - k), a1 = to[i + 3] * k, a = a0 + a1;
    if (a > 0) for (let j = 0; j < 3; j++) buf[i + j] = ((buf[i + j] * a0 + to[i + j] * a1) / a + 0.5) | 0;
    buf[i + 3] = (a + 0.5) | 0;
  }
}

module.exports = { BLENDS, over, towards };
