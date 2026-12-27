// tiles.js: pixels in squares of 256, shared between one state of a picture and the next.
//
// A SHEET is { ch, base, tiles }: 4 channels (red, green, blue, alpha, NOT multiplied by the alpha) or 1 (a mask or a
// selection), and a Map from a tile's key to its bytes. A tile that is not in the map is `base` everywhere (0, or 255 for a mask).
//
// A SHEET AND ITS TILES ARE NEVER WRITTEN AFTER THEY ARE MADE. An edit copies the tiles it touches and shares the rest. The undo,
// "only what changed is made anew" and the memory count all stand on that: two states differ exactly where their tiles are
// not the same object.
//
// A RECT is { x0, y0, x1, y1 } in whole pixels, x1 and y1 outside it.
'use strict';

const T = 256, COLS = 64;
const keyOf = (tx, ty) => ty * COLS + tx, txOf = (key) => key % COLS, tyOf = (key) => Math.floor(key / COLS);
/** One tile shared by every mask that is full (or empty) there. */
const FULL = new Uint8Array(T * T).fill(255), NONE = new Uint8Array(T * T);

const sheet = (ch, base, tiles) => Object.freeze({ ch, base, tiles });
const emptySheet = (ch, base = 0) => sheet(ch, base, new Map());
const tileBox = (key, W, H) => { const x0 = txOf(key) * T, y0 = tyOf(key) * T; return { x0, y0, x1: Math.min(W, x0 + T), y1: Math.min(H, y0 + T) }; };
const meet = (a, b) => { const r = { x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) }; return r.x0 < r.x1 && r.y0 < r.y1 ? r : null; };
const join = (a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });
const grow = (r, n) => ({ x0: r.x0 - n, y0: r.y0 - n, x1: r.x1 + n, y1: r.y1 + n });

/**
 * A rect that may reach over the picture's edge, as pieces inside it: { x0, y0, x1, y1, ox, oy }, where (x, y) of the picture
 * stands at (x + ox, y + oy) of the rect given. A picture that repeats (`wrap`) carries on at the other side; else it is cut.
 */
function pieces(r, doc) {
  const { width: W, height: H } = doc, out = [];
  if (!doc.wrap) { const m = meet(r, { x0: 0, y0: 0, x1: W, y1: H }); return m ? [{ ...m, ox: 0, oy: 0 }] : []; }
  for (let j = Math.floor(r.y0 / H); j * H < r.y1; j++) for (let i = Math.floor(r.x0 / W); i * W < r.x1; i++) {
    const m = meet(r, { x0: i * W, y0: j * H, x1: (i + 1) * W, y1: (j + 1) * H });
    if (m) out.push({ x0: m.x0 - i * W, y0: m.y0 - j * H, x1: m.x1 - i * W, y1: m.y1 - j * H, ox: i * W, oy: j * H });
  }
  return out;
}
/** Every tile a rect inside the picture touches: fn(key, the part of the rect in that tile). */
function eachTile(r, fn) {
  for (let ty = Math.floor(r.y0 / T); ty * T < r.y1; ty++) for (let tx = Math.floor(r.x0 / T); tx * T < r.x1; tx++) {
    fn(keyOf(tx, ty), { x0: Math.max(r.x0, tx * T), y0: Math.max(r.y0, ty * T), x1: Math.min(r.x1, tx * T + T), y1: Math.min(r.y1, ty * T + T) });
  }
}

/** The bytes of a rect inside the picture, row by row; null where a 4-channel sheet has nothing at all in it. */
function read(s, r) {
  const w = r.x1 - r.x0, h = r.y1 - r.y0, ch = s.ch; let out = null;
  eachTile(r, (key, p) => {
    const t = s.tiles.get(key); if (!t) return;
    if (!out) { out = new Uint8Array(w * h * ch); if (s.base) out.fill(s.base); }
    const n = (p.x1 - p.x0) * ch;
    for (let y = p.y0; y < p.y1; y++) { const a = ((y % T) * T + (p.x0 % T)) * ch; out.set(t.subarray(a, a + n), ((y - r.y0) * w + p.x0 - r.x0) * ch); }
  });
  if (!out && ch === 1) { out = new Uint8Array(w * h); if (s.base) out.fill(s.base); }
  return out;
}
const isAll = (t, v) => { const w = new Uint32Array(t.buffer, t.byteOffset, t.length >> 2), x = v ? 0xffffffff : 0; for (let i = 0; i < w.length; i++) if (w[i] !== x) return false; return true; };
/** Put a tile into a map of tiles: one that is all `base` is left out, a full or empty mask tile is the shared one. */
function put(tiles, key, t, ch, base) {
  if (isAll(t, base)) tiles.delete(key);
  else if (ch === 1 && t !== FULL && isAll(t, 255)) tiles.set(key, FULL);
  else if (ch === 1 && t !== NONE && isAll(t, 0)) tiles.set(key, NONE);
  else tiles.set(key, t);
}
/** A copy of a sheet's tile, to be written and then `put`. */
function copyTile(s, key) { const t = s.tiles.get(key); if (t) return t.slice(); const n = new Uint8Array(T * T * s.ch); if (s.base) n.fill(s.base); return n; }
/** A new sheet in which fn(tile, part, key) has written the tiles that `r` (inside the picture) touches. */
function edit(s, r, fn) {
  const tiles = new Map(s.tiles);
  eachTile(r, (key, p) => { const t = copyTile(s, key); if (fn(t, p, key) !== false) put(tiles, key, t, s.ch, s.base); });
  return sheet(s.ch, s.base, tiles);
}
/** A new sheet with a rect's bytes put in place of what stood there. */
function write(s, r, bytes) {
  const w = r.x1 - r.x0, ch = s.ch;
  return edit(s, r, (t, p) => {
    for (let y = p.y0; y < p.y1; y++) { const a = ((y - r.y0) * w + p.x0 - r.x0) * ch; t.set(bytes.subarray(a, a + (p.x1 - p.x0) * ch), ((y % T) * T + (p.x0 % T)) * ch); }
  });
}
/** Where two sheets differ, as rects no larger than a tile; `all` when they cannot be told tile by tile. */
function sheetDiff(a, b, all) {
  if (a === b) return [];
  if (a.base !== b.base) return [all];
  const out = [], W = all.x1, H = all.y1, none = a.ch === 1 ? (a.base ? FULL : NONE) : new Uint8Array(T * T * 4);
  for (const key of new Set([...a.tiles.keys(), ...b.tiles.keys()])) {
    const s = a.tiles.get(key) || none, t = b.tiles.get(key) || none; if (s === t) continue;
    let x0 = T, y0 = T, x1 = 0, y1 = 0;
    if (a.ch === 4) {
      const p = new Uint32Array(s.buffer, s.byteOffset, T * T), q = new Uint32Array(t.buffer, t.byteOffset, T * T);
      for (let y = 0, i = 0; y < T; y++) for (let x = 0; x < T; x++, i++) if (p[i] !== q[i]) { if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; y1 = y + 1; }
    } else for (let y = 0, i = 0; y < T; y++) for (let x = 0; x < T; x++, i++) if (s[i] !== t[i]) { if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; y1 = y + 1; }
    const o = tileBox(key, W, H), r = x1 ? meet({ x0: o.x0 + x0, y0: o.y0 + y0, x1: o.x0 + x1, y1: o.y0 + y1 }, all) : null;
    if (r) out.push(r);
  }
  return out;
}

module.exports = { T, COLS, FULL, NONE, keyOf, txOf, tyOf, sheet, emptySheet, tileBox, meet, join, grow, pieces, eachTile, read, isAll, put, copyTile, edit, write, sheetDiff };
