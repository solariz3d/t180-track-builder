// select.js: which part of the picture the brush, a fill and a new mask act on. A selection is a 1-channel sheet, 0 to 255 a pixel;
// null is no selection, and everything can be painted.
//
//   mode   'new', 'add', 'cut' (take away) or 'both' (only where old and new meet)
'use strict';

const S = require('./tiles.js'), P = require('./path.js');
const { bad } = require('./errors.js');
const { checkDoc, outlineSpec } = require('./schema.js');
const { pixelsOf, make, whole } = require('./render.js');
const { blur, reach } = require('./adjust.js');
const { layerOf } = require('./doc.js');

const MODES = { new: null, add: (a, b) => (a > b ? a : b), cut: (a, b) => (a < 255 - b ? a : 255 - b), both: (a, b) => (a < b ? a : b) };
const set = (doc, selection) => checkDoc({ ...doc, selection });
function combine(doc, s, mode) {
  if (!Object.hasOwn(MODES, mode)) bad('BAD_PARAM', `a selection: no mode "${mode}" (${Object.keys(MODES).join(', ')})`);
  if (mode === 'new') return set(doc, s);
  const f = MODES[mode], a = doc.selection || S.emptySheet(1, mode === 'add' ? 0 : 255), base = f(a.base, s.base), tiles = new Map();
  S.eachTile(whole(doc), (key) => {
    const p = a.tiles.get(key) || (a.base ? S.FULL : S.NONE), q = s.tiles.get(key) || (s.base ? S.FULL : S.NONE), t = new Uint8Array(S.T * S.T); for (let i = 0; i < t.length; i++) t[i] = f(p[i], q[i]);
    S.put(tiles, key, t, 1, base);
  });
  return set(doc, S.sheet(1, base, tiles));
}
function perTile(doc, fn) { const tiles = new Map(); S.eachTile(whole(doc), (key, r) => { const b = fn(r); if (b) { const t = new Uint8Array(S.T * S.T), w = r.x1 - r.x0; for (let y = 0; y < r.y1 - r.y0; y++) t.set(b.subarray(y * w, (y + 1) * w), y * S.T); S.put(tiles, key, t, 1, 0); } }); return S.sheet(1, 0, tiles); }

/** Select a plain shape: { shape, w, h, radius, …, place } as a shape layer has them; 'free' with `points` is the lasso. */
function selectShape(doc, spec, mode = 'new') {
  const l = outlineSpec(spec, doc), c = P.move(P.outline(l, Math.max(Math.abs(l.place.scaleX), Math.abs(l.place.scaleY))), P.matrixOf(l.place)), b = P.boxOf(c), at = b ? S.pieces(b, doc).map((p) => [-p.ox, -p.oy]) : [];
  const all = at.flatMap(([x, y]) => c.map((q) => q.map((v, i) => v + (i % 2 ? y : x)))), boxes = all.map((q) => P.boxOf([q]));
  return combine(doc, perTile(doc, (r) => (boxes.some((q) => S.meet(q, r)) ? P.cover(all, r) : null)), mode);
}
/** Select by colour from a point: up to `tolerance` (0–255, a channel) away, and joined to it unless `everywhere`. `of`: a layer's id, else what shows. */
function selectColour(doc, x, y, { tolerance = 32, everywhere = false, of = null, mode = 'new' } = {}) {
  const { width: W, height: H } = doc; x = Math.floor(x); y = Math.floor(y); if (!(x >= 0 && y >= 0 && x < W && y < H)) bad('BAD_PARAM', 'a point outside the picture');
  const b = of ? make([layerOf(doc, of)], doc) : pixelsOf(doc), o = (y * W + x) * 4, c = [b[o], b[o + 1], b[o + 2], b[o + 3]], got = new Uint8Array(W * H);
  const like = (i) => { const k = i * 4, a = b[k + 3]; return Math.abs(a - c[3]) <= tolerance && ((!a && !c[3]) || (Math.abs(b[k] - c[0]) <= tolerance && Math.abs(b[k + 1] - c[1]) <= tolerance && Math.abs(b[k + 2] - c[2]) <= tolerance)); };
  if (everywhere) { for (let i = 0; i < got.length; i++) if (like(i)) got[i] = 255; } else {
    const todo = [y * W + x]; got[todo[0]] = 255;
    const go = (i) => { if (!got[i] && like(i)) { got[i] = 255; todo.push(i); } };
    while (todo.length) {
      const i = todo.pop(), px = i % W, py = (i - px) / W;
      if (px > 0) go(i - 1); else if (doc.wrap) go(i + W - 1);
      if (px < W - 1) go(i + 1); else if (doc.wrap) go(i - W + 1);
      if (py > 0) go(i - W); else if (doc.wrap) go(i + (H - 1) * W);
      if (py < H - 1) go(i + W); else if (doc.wrap) go(i - (H - 1) * W);
    }
  }
  return combine(doc, perTile(doc, (r) => { const w = r.x1 - r.x0, t = new Uint8Array(w * (r.y1 - r.y0)); for (let j = r.y0; j < r.y1; j++) t.set(got.subarray(j * W + r.x0, j * W + r.x1), (j - r.y0) * w); return t; }), mode);
}
const selectNone = (doc) => (doc.selection ? set(doc, null) : doc);
/** The other part. Of no selection (everything) it is nothing at all. */
function selectInverse(doc) {
  const a = doc.selection || S.emptySheet(1, 255), tiles = new Map(); for (const [key, t] of a.tiles) S.put(tiles, key, t.map((v) => 255 - v), 1, 255 - a.base);
  return set(doc, S.sheet(1, 255 - a.base, tiles));
}
/** Soften the edge by so many pixels. */
function feather(doc, size) {
  if (!Number.isInteger(size) || size < 0 || size > 100) bad('BAD_PARAM', `a soft edge: ${size} is not a whole number from 0 to 100`);
  const a = doc.selection; if (!a || !size) return doc; const R = reach(size), { width: W, height: H } = doc;
  return set(doc, perTile(doc, (r) => {
    const g = S.grow(r, R), w = g.x1 - g.x0, wide = new Uint8Array(w * (g.y1 - g.y0));
    if (doc.wrap) for (const p of S.pieces(g, doc)) { const b = S.read(a, p), pw = p.x1 - p.x0; for (let y = p.y0; y < p.y1; y++) wide.set(b.subarray((y - p.y0) * pw, (y - p.y0 + 1) * pw), (y + p.oy - g.y0) * w + p.x0 + p.ox - g.x0); }
    else { const m = S.meet(g, whole(doc)), b = S.read(a, m), mw = m.x1 - m.x0; for (let y = g.y0, i = 0; y < g.y1; y++) for (let x = g.x0; x < g.x1; x++, i++) wide[i] = b[(Math.max(0, Math.min(H - 1, y)) - m.y0) * mw + Math.max(0, Math.min(W - 1, x)) - m.x0]; }
    return blur(wide, r.x1 - r.x0, r.y1 - r.y0, 1, size);
  }));
}
/** The rect that holds the selection; null when nothing is selected. */
function selectionBox(doc) {
  const s = doc.selection; if (!s) return whole(doc); let o = null;
  S.eachTile(whole(doc), (key, r) => { const t = s.tiles.get(key) || (s.base ? S.FULL : S.NONE); if (t === S.NONE) return; for (let y = r.y0; y < r.y1; y++) for (let x = r.x0; x < r.x1; x++) if (t[(y % S.T) * S.T + (x % S.T)]) { const p = { x0: x, y0: y, x1: x + 1, y1: y + 1 }; o = o ? S.join(o, p) : p; } });
  return o;
}

module.exports = { selectShape, selectColour, selectNone, selectInverse, feather, selectionBox };
