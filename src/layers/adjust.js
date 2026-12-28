// adjust.js: what an adjustment layer does to the picture under it: levels, hue and blur.
'use strict';

const { pow } = require('./num.js');

/** One table of 256 for all three colours. */
function levelsTable(l) {
  const t = new Uint8Array(256), span = Math.max(1, l.white - l.black);
  for (let i = 0; i < 256; i++) t[i] = Math.round(Math.max(0, Math.min(255, l.outBlack + (l.outWhite - l.outBlack) * pow((i - l.black) / span, 1 / l.gamma))));
  return t;
}
function levels(buf, l) { const t = levelsTable(l); for (let i = 0; i < buf.length; i += 4) { buf[i] = t[buf[i]]; buf[i + 1] = t[buf[i + 1]]; buf[i + 2] = t[buf[i + 2]]; } }

/** Turn the hue (degrees), more or less colour, lighter or darker (−100 to 100), by hue, saturation and lightness. */
function hue(buf, l) {
  const turn = ((l.hue % 360) + 360) % 360 / 60, ds = l.saturation / 100, dl = l.lightness / 100, chan = (p, q, t) => { t = ((t % 6) + 6) % 6; return t < 1 ? p + (q - p) * t : t < 3 ? q : t < 4 ? p + (q - p) * (4 - t) : p; };
  for (let i = 0; i < buf.length; i += 4) {
    if (!buf[i + 3]) continue;
    const r = buf[i] / 255, g = buf[i + 1] / 255, b = buf[i + 2] / 255, x = Math.max(r, g, b), n = Math.min(r, g, b), d = x - n; let L = (x + n) / 2, h = 0, s = 0;
    if (d > 0) { s = d / (L > 0.5 ? 2 - x - n : x + n); h = x === r ? (g - b) / d + (g < b ? 6 : 0) : x === g ? (b - r) / d + 2 : (r - g) / d + 4; }
    h += turn; s = ds < 0 ? s * (1 + ds) : Math.min(1, s * (1 + ds)); L = dl < 0 ? L * (1 + dl) : L + (1 - L) * dl;
    const q = L < 0.5 ? L * (1 + s) : L + s - L * s, p = 2 * L - q;
    buf[i] = Math.round(chan(p, q, h + 2) * 255); buf[i + 1] = Math.round(chan(p, q, h) * 255); buf[i + 2] = Math.round(chan(p, q, h - 2) * 255);
  }
}

/** How far a blur reaches: three times its size, for it is three running averages one after another. */
const reach = (size) => 3 * size;
/** One line of whole numbers averaged over 2·size + 1, `reach` shorter at each end, left as plain sums: whole numbers stay exact. */
function sums(line, n, size) {
  for (let pass = 0; pass < 3; pass++) {
    let s = 0; const w = 2 * size + 1, m = n - 2 * size; for (let i = 0; i < w; i++) s += line[i];
    for (let i = 0; i < m; i++) { const first = line[i], add = i + w < n ? line[i + w] : 0; line[i] = s; s += add - first; }
    n = m;
  }
}
/**
 * The blur of the middle of a buffer that reaches `reach(size)` further on every side than what is wanted (w × h).
 * Colour counts by its alpha, so nothing dark comes in from an empty part.
 */
function blur(buf, w, h, ch, size) {
  const R = reach(size), W = w + 2 * R, H = h + 2 * R, box = 2 * size + 1, all = box * box * box, line = new Float64Array(Math.max(W, H)), out = new Uint8Array(w * h * ch), mid = [], n = ch === 4 ? 4 : 1;
  for (let c = 0; c < n; c++) {
    const m = new Float64Array(w * H), k = 128 / all;   // kept to a 128th between the two ways, as whole numbers
    for (let y = 0; y < H; y++) {
      for (let x = 0, i = y * W * ch; x < W; x++, i += ch) line[x] = ch === 1 ? buf[i] * 255 : c === 3 ? buf[i + 3] * 255 : buf[i + c] * buf[i + 3];
      sums(line, W, size); for (let x = 0; x < w; x++) m[y * w + x] = Math.round(line[x] * k);
    }
    mid.push(m);
  }
  const res = mid.map((m) => { const o = new Float64Array(w * h); for (let x = 0; x < w; x++) { for (let y = 0; y < H; y++) line[y] = m[y * w + x]; sums(line, H, size); for (let y = 0; y < h; y++) o[y * w + x] = line[y] / all / 128; } return o; });
  if (ch === 1) { for (let i = 0; i < w * h; i++) out[i] = Math.round(res[0][i] / 255); return out; }
  for (let i = 0; i < w * h; i++) { const a = res[3][i] / 255, o = i * 4; if (a > 0) for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, Math.round(res[c][i] / a)); out[o + 3] = Math.round(a); }
  return out;
}

module.exports = { levels, hue, reach, blur };
