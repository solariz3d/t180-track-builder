// letters.js: a font's letters as outlines, and a text set with them.
//
// A TEXT LAYER CARRIES THE OUTLINES OF ITS OWN LETTERS. It opens and looks the same where the font is not installed, was changed, or
// is drawn otherwise. The font is needed once more only to type a letter the layer does not have yet.
//
// readFont takes TrueType outlines (.ttf). Not read: letters as curves of the other kind (most .otf), packed web fonts
// (.woff, .woff2), and the font's table of closer pairs (kerning): `spacing` moves all letters alike.
'use strict';

const { bad } = require('./errors.js');

/** The bytes of a .ttf → { name, units, up, down, glyph(code point) → { w, c } | null }; `c`: contours of [x, y, on the curve, …], y up. */
function readFont(bytes, name) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), v = new DataView(b.buffer, b.byteOffset, b.length);
  const tables = {};
  const need = (t) => tables[t] || bad('BAD_FONT', `${name}: no table "${t}"`);
  try {
    const kind = v.getUint32(0); if (kind !== 0x00010000 && kind !== 0x74727565) bad('BAD_FONT', `${name}: not a TrueType font (.ttf)`);
    for (let i = 0, n = v.getUint16(4); i < n; i++) { const o = 12 + i * 16; tables[String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3])] = v.getUint32(o + 8); }
    const head = need('head'), hhea = need('hhea'), hmtx = need('hmtx'), loca = need('loca'), glyf = need('glyf'), cmap = need('cmap'), glyphs = v.getUint16(need('maxp') + 4);
    const units = v.getUint16(head + 18), long = v.getInt16(head + 50) === 1, metrics = v.getUint16(hhea + 34);
    if (!units || !metrics) bad('BAD_FONT', `${name}: no size of its letters`);
    let map = 0, format = 0;
    for (let i = 0, n = v.getUint16(cmap + 2); i < n; i++) {
      const p = v.getUint16(cmap + 4 + i * 8), at = cmap + v.getUint32(cmap + 8 + i * 8), f = v.getUint16(at);
      if ((p === 0 || p === 3) && (f === 12 || (f === 4 && format !== 12))) { map = at; format = f; }
    }
    if (!map) bad('BAD_FONT', `${name}: no list of its letters this reader takes`);
    const indexOf = (code) => {
      if (format === 12) { for (let i = 0, n = v.getUint32(map + 12); i < n; i++) { const o = map + 16 + i * 12, a = v.getUint32(o); if (code >= a && code <= v.getUint32(o + 4)) return v.getUint32(o + 8) + code - a; } return 0; }
      const n = v.getUint16(map + 6) / 2, ends = map + 14, starts = ends + n * 2 + 2, deltas = starts + n * 2, offs = deltas + n * 2;
      for (let i = 0; i < n; i++) if (code <= v.getUint16(ends + i * 2)) {
        const a = v.getUint16(starts + i * 2); if (code < a) return 0;
        const d = v.getUint16(deltas + i * 2), o = v.getUint16(offs + i * 2); if (!o) return (code + d) & 0xffff;
        const g = v.getUint16(offs + i * 2 + o + (code - a) * 2); return g ? (g + d) & 0xffff : 0;
      }
      return 0;
    };
    const contours = (g, deep) => {
      if (g >= glyphs || deep > 6) bad('BAD_FONT', `${name}: a broken letter`);
      const at = (i) => (long ? v.getUint32(loca + i * 4) : v.getUint16(loca + i * 2) * 2);
      if (at(g) === at(g + 1)) return [];
      let o = glyf + at(g); const n = v.getInt16(o); o += 10;
      if (n < 0) {
        const out = [];
        for (let more = true; more;) {
          const flags = v.getUint16(o), part = v.getUint16(o + 2), f = (k) => v.getInt16(k) / 16384; o += 4; let dx = 0, dy = 0, m = [1, 0, 0, 1];
          if (flags & 1) { if (flags & 2) { dx = v.getInt16(o); dy = v.getInt16(o + 2); } o += 4; } else { if (flags & 2) { dx = v.getInt8(o); dy = v.getInt8(o + 1); } o += 2; }
          if (flags & 8) { m = [f(o), 0, 0, f(o)]; o += 2; } else if (flags & 0x40) { m = [f(o), 0, 0, f(o + 2)]; o += 4; } else if (flags & 0x80) { m = [f(o), f(o + 2), f(o + 4), f(o + 6)]; o += 8; }
          for (const c of contours(part, deep + 1)) { const q = []; for (let i = 0; i < c.length; i += 3) q.push(m[0] * c[i] + m[2] * c[i + 1] + dx, m[1] * c[i] + m[3] * c[i + 1] + dy, c[i + 2]); out.push(q); }
          more = (flags & 0x20) !== 0;
        }
        return out;
      }
      const ends = []; for (let i = 0; i < n; i++, o += 2) ends.push(v.getUint16(o));
      const count = n ? ends[n - 1] + 1 : 0, flags = []; o += 2 + v.getUint16(o);
      while (flags.length < count) { const f = b[o++]; flags.push(f); if (f & 8) for (let k = b[o++]; k > 0; k--) flags.push(f); }
      const line = (short, same) => { let p = 0; return flags.slice(0, count).map((f) => { if (f & short) p += f & same ? b[o++] : -b[o++]; else if (!(f & same)) { p += v.getInt16(o); o += 2; } return p; }); };
      const xs = line(2, 16), ys = line(4, 32), out = [];
      for (let i = 0, k = 0; i < n; i++) { const q = []; for (; k <= ends[i]; k++) q.push(xs[k], ys[k], flags[k] & 1); if (q.length) out.push(q); }
      return out;
    };
    const safe = (fn) => { try { return fn(); } catch (e) { if (e instanceof RangeError) bad('BAD_FONT', `${name}: cut short`); throw e; } };
    return Object.freeze({
      name, units, up: v.getInt16(hhea + 4), down: -v.getInt16(hhea + 6),
      glyph: (code) => safe(() => { const g = indexOf(code); return g ? { w: v.getUint16(hmtx + Math.min(g, metrics - 1) * 4), c: contours(g, 0) } : null; }),
    });
  } catch (e) { if (e instanceof RangeError) bad('BAD_FONT', `${name}: cut short`); throw e; }
}

const lettersOf = (text) => [...new Set([...text])].filter((c) => c !== '\n').sort();
/** What a text layer keeps of a font: its measures and the outlines of just the letters in `text`. `old` serves the letters it already has. */
function lettersFor(text, font, old) {
  const glyphs = {};
  for (const ch of lettersOf(text)) {
    const g = (font && font.glyph(ch.codePointAt(0))) || (old && (!font || old.name === font.name) && old.glyphs[ch]);
    if (!g) bad('NO_GLYPH', `${font ? font.name : old ? old.name : 'no font'}: no letter "${ch}"`);
    glyphs[ch] = g;
  }
  const f = font || old; return { name: f.name, units: f.units, up: f.up, down: f.down, glyphs };
}

/** A contour of on- and off-curve points → straight pieces, `n` to a curve. */
function flat(c, n) {
  const pts = []; for (let i = 0; i < c.length; i += 3) { const p = [c[i], c[i + 1], c[i + 2]], q = pts[pts.length - 1]; if (q && !q[2] && !p[2]) pts.push([(q[0] + p[0]) / 2, (q[1] + p[1]) / 2, 1]); pts.push(p); }
  const f = pts[0], z = pts[pts.length - 1]; if (!f[2] && !z[2]) pts.push([(f[0] + z[0]) / 2, (f[1] + z[1]) / 2, 1]);
  const s = pts.findIndex((p) => p[2]); if (s < 0) return [];
  const o = [], at = (i) => pts[(s + i) % pts.length];
  for (let i = 0; i < pts.length; i++) {
    const p = at(i); if (p[2]) { o.push(p[0], p[1]); continue; }
    const a = at(i - 1 + pts.length), d = at(i + 1);
    for (let k = 1; k < n; k++) { const t = k / n, u = 1 - t; o.push(u * u * a[0] + 2 * u * t * p[0] + t * t * d[0], u * u * a[1] + 2 * u * t * p[1] + t * t * d[1]); }
  }
  return o;
}
/** A text layer's letters as contours about the middle of its block, y down, and the block's size. */
function setText(l, px = 1) {
  const f = l.font, k = l.size / f.units, steps = Math.max(3, Math.min(24, Math.ceil(Math.sqrt(l.size * px) / 1.5))), out = [], lines = l.text.split('\n').map((s) => [...s]);
  const wide = lines.map((s) => s.reduce((n, ch) => n + f.glyphs[ch].w * k + l.spacing, s.length ? -l.spacing : 0)), w = Math.max(0, ...wide), step = l.size * l.line, tall = (f.up + f.down) * k, h = tall + step * (lines.length - 1);
  lines.forEach((s, i) => {
    let x = -w / 2 + (l.align === 'left' ? 0 : l.align === 'right' ? w - wide[i] : (w - wide[i]) / 2); const y = -h / 2 + f.up * k + i * step;
    for (const ch of s) { for (const c of f.glyphs[ch].c) { const q = flat(c, steps); for (let j = 0; j < q.length; j += 2) { q[j] = x + q[j] * k; q[j + 1] = y - q[j + 1] * k; } if (q.length > 4) out.push(q); } x += f.glyphs[ch].w * k + l.spacing; }
  });
  return { contours: out, w, h };
}

module.exports = { readFont, lettersOf, lettersFor, setText };
