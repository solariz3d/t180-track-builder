// brush.js: a stroke of the brush, on a painted layer or a mask.
//
// While the brush is down its dabs gather in a cover of their own (how much, a pixel), and each touched part is made again from
// what stood there BEFORE the stroke. So a stroke that crosses itself gets no darker than its opacity, and it comes out the
// same however many steps the pointer took. `flow` is how much one dab adds, `opacity` where the whole stroke ends.
'use strict';

const S = require('./tiles.js');
const { bad } = require('./errors.js');
const { colour, num } = require('./schema.js');

/** One pixel: colour c over what `from` holds there, by k (0..1); written to b. */
function mix(b, o, from, c, k) {
  const a = from[o + 3] / 255, ao = k + a - k * a; if (ao <= 0) return;
  const top = k / ao; for (let j = 0; j < 3; j++) b[o + j] = (from[o + j] + (c[j] - from[o + j]) * top + 0.5) | 0;
  b[o + 3] = (ao * 255 + 0.5) | 0;
}
function wipe(b, o, from, k) { const a = (from[o + 3] * (1 - k) + 0.5) | 0; b[o + 3] = a; for (let j = 0; j < 3; j++) b[o + j] = a ? from[o + j] : 0; }
const shade = (b, i, from, value, k) => { b[i] = (from + (value - from) * k + 0.5) | 0; };

/**
 * createStroke(doc, layer's id, { on, colour, value, erase, size, hardness, opacity, flow, spacing, pressure })
 *   .to(x, y, pressure = 1) → the picture with the stroke so far (the first call sets the brush down)
 *   .doc                    → the same, without moving
 * `on` 'mask' paints with `value` (0 hides, 255 shows). `spacing` is in brush sizes. With `pressure` false the size stays.
 */
function createStroke(doc, id, o = {}) {
  const t = require('./doc.js').surface(doc, id, o.on), mask = t.sheet.ch === 1, get = (k, lo, hi, def) => num(lo, hi)(o[k] === undefined ? def : o[k], `the brush's ${k}`);
  for (const k of Object.keys(o)) if (!['on', 'colour', 'value', 'erase', 'size', 'hardness', 'opacity', 'flow', 'spacing', 'pressure'].includes(k)) bad('BAD_PARAM', `the brush has no "${k}"`);
  const size = get('size', 0.5, 4096, 20), hardness = get('hardness', 0, 1, 0.8), opacity = get('opacity', 0, 1, 1), flow = get('flow', 0, 1, 1), spacing = get('spacing', 0.01, 10, 0.12), value = Math.round(get('value', 0, 255, 0));
  const c = [1, 3, 5, 7].map((i) => parseInt(colour(o.colour === undefined ? '#000000ff' : o.colour, "the brush's colour").slice(i, i + 2), 16)), strength = opacity * (mask || o.erase ? 1 : c[3] / 255);
  const sel = doc.selection, before = t.sheet, cover = new Map(), empty = new Uint8Array(S.T * S.T * before.ch).fill(before.base); let now = doc, sheet = before, last = null, rest = 0;

  function dab(x, y, d, touched) {
    const r = d / 2, r1 = r + 0.5, box = { x0: Math.floor(x - r1), y0: Math.floor(y - r1), x1: Math.ceil(x + r1), y1: Math.ceil(y + r1) }, hard = r * hardness, soft = r - hard;
    for (const p of S.pieces(box, doc)) S.eachTile(p, (key, q) => {
      if (sel && !sel.tiles.has(key) && !sel.base) return;
      let k = cover.get(key); if (!k) cover.set(key, k = new Float32Array(S.T * S.T));
      const tx = S.txOf(key) * S.T, ty = S.tyOf(key) * S.T;
      for (let j = q.y0; j < q.y1; j++) {
        const dy = j + p.oy + 0.5 - y, row = (j - ty) * S.T - tx;
        for (let i = q.x0; i < q.x1; i++) {
          const dx = i + p.ox + 0.5 - x, far = Math.sqrt(dx * dx + dy * dy); if (far >= r1) continue;
          let v = far <= r - 0.5 ? 1 : r1 - far;
          if (far > hard && soft > 0) { const s = Math.max(0, (r - far) / soft); v = Math.min(v, s * s * (3 - 2 * s)); }
          k[row + i] += (1 - k[row + i]) * v * flow;
        }
      }
      const had = touched.get(key); touched.set(key, had ? S.join(had, q) : q);
    });
  }
  function lay(touched) {
    const tiles = new Map(sheet.tiles);
    for (const [key, q] of touched) {
      const b = S.copyTile(sheet, key), from = before.tiles.get(key) || empty, k = cover.get(key), s = sel ? sel.tiles.get(key) || S.FULL : null, tx = S.txOf(key) * S.T, ty = S.tyOf(key) * S.T;
      for (let y = q.y0 - ty; y < q.y1 - ty; y++) for (let x = q.x0 - tx, i = y * S.T + x; x < q.x1 - tx; x++, i++) {
        if (!k[i]) continue; const a = k[i] * strength * (s ? s[i] / 255 : 1);
        if (mask) shade(b, i, from[i], value, a); else if (o.erase) wipe(b, i * 4, from, a); else if (a > 0) mix(b, i * 4, from, c, a);
      }
      S.put(tiles, key, b, before.ch, before.base);
    }
    sheet = S.sheet(before.ch, before.base, tiles); now = t.put(now, sheet);
  }
  return {
    get doc() { return now; },
    to(x, y, pressure = 1) {
      num(-1e5, 1e5)(x, 'the brush at x'); num(-1e5, 1e5)(y, 'the brush at y'); num(0, 1)(pressure, 'the pressure');
      const at = (p) => Math.max(0.5, size * (o.pressure === false ? 1 : p)), touched = new Map();
      if (!last) { dab(x, y, at(pressure), touched); rest = 0; } else {
        const dx = x - last.x, dy = y - last.y, len = Math.sqrt(dx * dx + dy * dy); let done = 0;
        for (;;) {
          const f = len ? done / len : 1, step = Math.max(0.5, spacing * at(last.p + (pressure - last.p) * f)) - rest;
          if (done + step > len) { rest += len - done; break; }
          done += step; rest = 0; const g = done / len; dab(last.x + dx * g, last.y + dy * g, at(last.p + (pressure - last.p) * g), touched);
        }
      }
      last = { x, y, p: pressure }; if (touched.size) lay(touched);
      return now;
    },
  };
}

module.exports = { createStroke, mix, wipe, shade };
