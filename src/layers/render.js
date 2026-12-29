// render.js: a picture's layers → its pixels, and of those only what changed.
//
//   pixelsOf(doc, rect?)   the bytes of the whole picture, or of a rect inside it
//   createView()           keeps the last picture made; update(doc) makes anew only where the new state differs from it
//
// A stack is made for any rect by itself, 8 bits after each layer (blend.js), so the parts fit without a seam. Only a blur needs
// more than its own rect: it asks for what is under it a little wider, over the edge too where the picture repeats.
'use strict';

const S = require('./tiles.js'), P = require('./path.js');
const { over, towards } = require('./blend.js');
const { setText } = require('./letters.js');
const adjust = require('./adjust.js');
const { every } = require('./schema.js');
const maker = require('../texmaker/index.js');

const bytes = (hex) => [1, 3, 5, 7].map((i) => parseInt(hex.slice(i, i + 2), 16));
const size = (r) => (r.x1 - r.x0) * (r.y1 - r.y0);
const whole = (doc) => ({ x0: 0, y0: 0, x1: doc.width, y1: doc.height });

// ── what a thing with a place looks like ──
const drawn = new WeakMap();   // a layer → its outlines in the picture: { fill, band, box }
function outlinesOf(l) {
  let o = drawn.get(l); if (o) return o;
  const m = P.matrixOf(l.place), px = Math.max(Math.abs(l.place.scaleX), Math.abs(l.place.scaleY));
  const own = l.type === 'text' ? setText(l, px).contours : l.type === 'picture' ? P.outline({ shape: 'rect', w: l.picture.width, h: l.picture.height, radius: 0 }) : P.outline(l, px);
  const fill = P.move(own, m), band = l.stroke ? P.move(P.band(own, l.stroke.width * (l.colour ? 2 : 1), px), m) : [];
  const boxed = (list) => list.map((c) => ({ c, box: P.boxOf([c]) }));
  drawn.set(l, o = { fill: boxed(fill), band: boxed(band), box: P.boxOf(fill.concat(band)) });
  return o;
}
/** How far each copy of a thing is moved so that it meets the rect: just itself, or every turn of a picture that repeats. */
function copies(box, r, doc) {
  if (!box) return [];
  if (!doc.wrap) return S.meet(box, r) ? [[0, 0]] : [];
  const out = [], { width: W, height: H } = doc;
  for (let j = Math.floor((r.y0 - box.y1) / H) + 1; box.y0 + j * H < r.y1; j++) for (let i = Math.floor((r.x0 - box.x1) / W) + 1; box.x0 + i * W < r.x1; i++) out.push([i * W, j * H]);
  return out;
}
/** The contours of every copy that reach into the rect. One that is closed and lies beside it cannot change it. */
function shifted(contours, at, r) {
  const out = [];
  for (const [x, y] of at) { const q = { x0: r.x0 - x, y0: r.y0 - y, x1: r.x1 - x, y1: r.y1 - y }; for (const { c, box } of contours) if (S.meet(box, q)) out.push(x || y ? c.map((v, i) => v + (i % 2 ? y : x)) : c); }
  return out;
}
function painted(contours, r, hex, under) {   // a coverage in one colour, over `under` or on its own
  const [cr, cg, cb, ca] = bytes(hex), k = P.cover(contours, r), src = new Uint8Array(k.length * 4);
  for (let i = 0, o = 0; i < k.length; i++, o += 4) if (k[i]) { src[o] = cr; src[o + 1] = cg; src[o + 2] = cb; src[o + 3] = (ca * k[i] + 127) / 255 | 0; }
  if (!under) return src; over(under, src, null, 1, 'normal'); return under;
}

const small = new WeakMap();   // a picture → itself and its halves, for drawing it smaller
function halves(p) {
  let list = small.get(p); if (!list) small.set(p, list = [p]);
  return (n) => {
    while (list.length <= n && (list[list.length - 1].width > 1 || list[list.length - 1].height > 1)) {
      const q = list[list.length - 1], w = Math.max(1, q.width >> 1), h = Math.max(1, q.height >> 1), o = new Uint8Array(w * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const xa = Math.floor((x * q.width) / w), xb = Math.max(xa + 1, Math.floor(((x + 1) * q.width) / w)), ya = Math.floor((y * q.height) / h), yb = Math.max(ya + 1, Math.floor(((y + 1) * q.height) / h));
        let R = 0, G = 0, B = 0, A = 0, m = 0;
        for (let j = ya; j < yb; j++) for (let i = xa; i < xb; i++) { const k = (j * q.width + i) * 4, a = q.rgba[k + 3]; R += q.rgba[k] * a; G += q.rgba[k + 1] * a; B += q.rgba[k + 2] * a; A += a; m++; }
        const d = (y * w + x) * 4; if (A) { o[d] = Math.round(R / A); o[d + 1] = Math.round(G / A); o[d + 2] = Math.round(B / A); o[d + 3] = Math.round(A / m); }
      }
      list.push({ width: w, height: h, rgba: o });
    }
    return list[Math.min(n, list.length - 1)];
  };
}
function pictureIn(l, r, dx, dy, edge) {
  const m = P.matrixOf(l.place), inv = P.invert(m), p = l.picture, src = new Uint8Array(size(r) * 4), k = P.cover(edge, r);
  let n = 0; for (let s = Math.sqrt(inv[0] * inv[0] + inv[1] * inv[1]), t = Math.sqrt(inv[2] * inv[2] + inv[3] * inv[3]), g = Math.max(s, t); g > 1.5; g /= 2) n++;
  const q = halves(p)(n), fx = q.width / p.width, fy = q.height / p.height, W = q.width, H = q.height, b = q.rgba;
  for (let y = r.y0, i = 0, o = 0; y < r.y1; y++) for (let x = r.x0; x < r.x1; x++, i++, o += 4) {
    if (!k[i]) continue;
    const X = x + 0.5 - dx, Y = y + 0.5 - dy, u = (inv[0] * X + inv[2] * Y + inv[4] + p.width / 2) * fx - 0.5, v = (inv[1] * X + inv[3] * Y + inv[5] + p.height / 2) * fy - 0.5;
    const iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv, xa = iu < 0 ? 0 : iu >= W ? W - 1 : iu, xb = iu + 1 < 0 ? 0 : iu + 1 >= W ? W - 1 : iu + 1, ya = (iv < 0 ? 0 : iv >= H ? H - 1 : iv) * W, yb = (iv + 1 < 0 ? 0 : iv + 1 >= H ? H - 1 : iv + 1) * W;
    const c = [(ya + xa) * 4, (ya + xb) * 4, (yb + xa) * 4, (yb + xb) * 4], w = [(1 - fu) * (1 - fv), fu * (1 - fv), (1 - fu) * fv, fu * fv];
    let R = 0, G = 0, B = 0, A = 0; for (let j = 0; j < 4; j++) { const a = w[j] * b[c[j] + 3]; R += a * b[c[j]]; G += a * b[c[j] + 1]; B += a * b[c[j] + 2]; A += a; }
    if (A > 0) { src[o] = Math.round(R / A); src[o + 1] = Math.round(G / A); src[o + 2] = Math.round(B / A); src[o + 3] = Math.round((A * k[i]) / 255); }
  }
  return src;
}

// ── the texture maker's layer: made whole, for its maker makes no parts; the last few are kept ──
const made = new Map(), MADE_BYTES = 256 * 1024 * 1024;
function madeOf(l, doc) {
  const key = `${doc.width} ${doc.height} ${l.cut} ${l.texture}`; let b = made.get(key);
  if (b) { made.delete(key); made.set(key, b); return b; }
  if (!l.cut) b = maker.makeTexture(l.texture, doc.width, doc.height).rgba;
  else {
    // `cut`: laid over nothing, in its own colour with no alpha, a layer leaves that colour and its own amount in the alpha. A gradient has many
    // colours: over clear black they come out times their alpha, and are divided by it again; its amount is put on after, to keep all 8 bits.
    // A glow is light and has no blend: made over black it is just what it adds, whole wherever there is any (lay it with `add`). Taken times an alpha, light that
    // is brighter than white in the middle would come out too dim.
    const t = JSON.parse(l.texture), one = t.layers[0], many = one.type === 'gradient', amount = many ? one.amount : 1;
    if (one.type === 'glow') {
      b = maker.makeTexture({ ...t, base: '#000000ff' }, doc.width, doc.height).rgba;
      for (let i = 0; i < b.length; i += 4) b[i + 3] = b[i] || b[i + 1] || b[i + 2] ? 255 : 0;
    } else b = maker.makeTexture({ ...t, base: many ? '#00000000' : `${one.colour.slice(0, 7)}00`, layers: [{ ...one, blend: 'over', ...(many ? { amount: 1 } : {}) }] }, doc.width, doc.height).rgba;
    if (many) for (let i = 0; i < b.length; i += 4) { const a = b[i + 3]; if (a) { for (let j = 0; j < 3; j++) b[i + j] = Math.min(255, Math.round((b[i + j] * 255) / a)); b[i + 3] = Math.round(a * amount); } }
  }
  made.set(key, b);
  let sum = 0; for (const v of made.values()) sum += v.length;
  for (const k of made.keys()) { if (sum <= MADE_BYTES || k === key) break; sum -= made.get(k).length; made.delete(k); }
  return b;
}

/** What a layer puts down in a rect inside the picture, before its opacity, mask and blend; null for nothing. */
function sourceOf(l, r, doc) {
  switch (l.type) {
    case 'pixels': return S.read(l.sheet, r);
    case 'fill': { const c = bytes(l.colour), src = new Uint8Array(size(r) * 4); for (let i = 0; i < src.length; i += 4) { src[i] = c[0]; src[i + 1] = c[1]; src[i + 2] = c[2]; src[i + 3] = c[3]; } return src; }
    case 'shape': case 'text': {
      const o = outlinesOf(l), at = copies(o.box, r, doc); if (!at.length) return null;
      const under = o.band.length ? painted(shifted(o.band, at, r), r, l.stroke.colour, null) : null;
      return l.colour ? painted(shifted(o.fill, at, r), r, l.colour, under) : under;
    }
    case 'picture': {
      const o = outlinesOf(l); let src = null;
      for (const [x, y] of copies(o.box, r, doc)) { const s = pictureIn(l, r, x, y, shifted(o.fill, [[x, y]], r)); if (src) over(src, s, null, 1, 'normal'); else src = s; }
      return src;
    }
    case 'made': { const b = madeOf(l, doc), w = r.x1 - r.x0, src = new Uint8Array(size(r) * 4); for (let y = r.y0; y < r.y1; y++) { const a = (y * doc.width + r.x0) * 4; src.set(b.subarray(a, a + w * 4), (y - r.y0) * w * 4); } return src; }
    case 'group': return stack(l.layers, l.layers.length, r, doc, nothing);
    case 'own': return null;
    default: throw new Error(`render: no layer ${l.type}`);
  }
}

// ── the stack ──
const nothing = (r) => new Uint8Array(size(r) * 4);
const maskOf = (l, r) => (l.mask && l.mask.on ? S.read(l.mask.sheet, r) : null);
const shows = (l) => l.visible && l.opacity > 0;
const spreads = (l) => shows(l) && ((l.type === 'adjust' && l.adjust === 'blur' && l.size > 0) || (l.type === 'group' && l.blend === 'through' && l.layers.some(spreads)));

/** `under(rect inside the picture)` asked for a rect that reaches over the edge: what stands across it, or the edge's own pixels drawn out. */
function wider(under, r, doc) {
  const inside = whole(doc); if (S.meet(r, inside) && r.x0 >= 0 && r.y0 >= 0 && r.x1 <= doc.width && r.y1 <= doc.height) return under(r);
  const w = r.x1 - r.x0, out = new Uint8Array(size(r) * 4), to = new Uint32Array(out.buffer);
  if (doc.wrap) {
    for (const p of S.pieces(r, doc)) { const pw = p.x1 - p.x0, b = under({ x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 }); for (let y = p.y0; y < p.y1; y++) out.set(b.subarray((y - p.y0) * pw * 4, (y - p.y0 + 1) * pw * 4), ((y + p.oy - r.y0) * w + p.x0 + p.ox - r.x0) * 4); }
    return out;
  }
  const m = S.meet(r, inside), b = under(m), from = new Uint32Array(b.buffer, b.byteOffset, b.length >> 2), mw = m.x1 - m.x0;
  for (let y = r.y0, i = 0; y < r.y1; y++) { const row = ((y < m.y0 ? m.y0 : y >= m.y1 ? m.y1 - 1 : y) - m.y0) * mw; for (let x = r.x0; x < r.x1; x++, i++) to[i] = from[row + (x < m.x0 ? m.x0 : x >= m.x1 ? m.x1 - 1 : x) - m.x0]; }
  return out;
}
/** The first `n` of these layers over what `back` gives, for a rect inside the picture. */
function stack(layers, n, r, doc, back) {
  let j = n - 1; while (j >= 0 && !spreads(layers[j])) j--;
  let buf;
  if (j < 0) buf = back(r);
  else {
    const l = layers[j], under = (q) => stack(layers, j, q, doc, back); let to;
    if (l.type === 'group') { buf = under(r); to = stack(l.layers, l.layers.length, r, doc, under); }
    else {
      const R = adjust.reach(l.size), w = r.x1 - r.x0, h = r.y1 - r.y0, wide = wider(under, S.grow(r, R), doc);
      buf = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) { const a = ((y + R) * (w + 2 * R) + R) * 4; buf.set(wide.subarray(a, a + w * 4), y * w * 4); }
      to = adjust.blur(wide, w, h, 4, l.size);
    }
    towards(buf, to, maskOf(l, r), l.opacity);
  }
  for (let i = j + 1; i < n; i++) {
    const l = layers[i]; if (!shows(l)) continue;
    if (l.type === 'adjust') { if (l.adjust === 'blur') continue; const to = buf.slice(); adjust[l.adjust](to, l); towards(buf, to, maskOf(l, r), l.opacity); continue; }
    if (l.type === 'group' && l.blend === 'through') {
      const m = maskOf(l, r), all = !m && l.opacity === 1, base = buf, to = stack(l.layers, l.layers.length, r, doc, () => (all ? base : base.slice()));
      if (all) buf = to; else towards(buf, to, m, l.opacity);
      continue;
    }
    const src = sourceOf(l, r, doc); if (src) over(buf, src, maskOf(l, r), l.opacity, l.blend);
  }
  return buf;
}

const BLOCK = 256;
function* blocks(r, side = BLOCK) { for (let y = Math.floor(r.y0 / side) * side; y < r.y1; y += side) for (let x = Math.floor(r.x0 / side) * side; x < r.x1; x += side) yield { x0: Math.max(x, r.x0), y0: Math.max(y, r.y0), x1: Math.min(x + side, r.x1), y1: Math.min(y + side, r.y1) }; }
function lay(out, width, ox, oy, b, r) { const w = (r.x1 - r.x0) * 4; for (let y = r.y0; y < r.y1; y++) out.set(b.subarray((y - r.y0) * w, (y - r.y0 + 1) * w), ((y - oy) * width + r.x0 - ox) * 4); }

/** The layers of `layers` alone (over nothing) in a rect. */
function make(layers, doc, rect) {
  const r = rect || whole(doc), out = new Uint8Array(size(r) * 4); if (!layers.length) return out;
  for (const b of blocks(r, blurOf(layers) > 64 ? 1024 : BLOCK)) lay(out, r.x1 - r.x0, r.x0, r.y0, stack(layers, layers.length, b, doc, nothing), b);
  return out;
}
const pixelsOf = (doc, rect) => make(doc.layers, doc, rect);

// ── where two states differ ──
/** Where a layer can put anything down, as rects inside the picture. */
function boundsOf(l, doc) {
  if (l.type === 'pixels') return [...l.sheet.tiles.keys()].map((k) => S.tileBox(k, doc.width, doc.height));
  if (l.type === 'group') return l.layers.flatMap((c) => boundsOf(c, doc));
  if (l.type === 'own') return [];
  if (l.type === 'fill' || l.type === 'made' || l.type === 'adjust') return [whole(doc)];
  const b = outlinesOf(l).box; return b ? S.pieces(b, doc) : [];
}
const LOOK = ['type', 'visible', 'opacity', 'blend'], QUIET = new Set([...LOOK, 'id', 'name', 'data', 'mask', 'layers', 'sheet']);
function layerDiff(a, b, doc) {
  if (a === b || (!shows(a) && !shows(b))) return [];
  const both = () => boundsOf(a, doc).concat(boundsOf(b, doc));
  if (LOOK.some((k) => a[k] !== b[k])) return both();
  const out = [];
  if (a.mask !== b.mask) {
    const on = (l) => l.mask && l.mask.on;
    if (on(a) && on(b)) out.push(...S.sheetDiff(a.mask.sheet, b.mask.sheet, whole(doc))); else if (on(a) || on(b)) return both();
  }
  if (Object.keys(b).some((k) => !QUIET.has(k) && a[k] !== b[k])) return both();
  if (a.type === 'pixels') out.push(...S.sheetDiff(a.sheet, b.sheet, whole(doc)));
  if (a.type === 'group') out.push(...listDiff(a.layers, b.layers, doc));
  return out;
}
function listDiff(a, b, doc) {
  if (a === b) return [];
  let i = 0, j = 0; const n = Math.min(a.length, b.length), out = [];
  while (i < n && a[i].id === b[i].id) out.push(...layerDiff(a[i], b[i++], doc));
  while (j < n - i && a[a.length - 1 - j].id === b[b.length - 1 - j].id) out.push(...layerDiff(a[a.length - 1 - j], b[b.length - 1 - j++], doc));
  for (const l of a.slice(i, a.length - j).concat(b.slice(i, b.length - j))) if (shows(l)) out.push(...boundsOf(l, doc));
  return out;
}
/** How far a change can spread through the blurs of these layers. */
const blurOf = (layers) => { let n = 0; every(layers, (l) => { if (l.type === 'adjust' && l.adjust === 'blur' && shows(l)) n += adjust.reach(l.size); }); return n; };
/** The rects in which two states of a picture may look different. */
function changed(a, b) {
  if (a === b) return [];
  if (a.width !== b.width || a.height !== b.height || a.wrap !== b.wrap) return [whole(b)];
  const out = listDiff(a.layers, b.layers, b), n = Math.max(blurOf(a.layers), blurOf(b.layers));
  return n ? out.flatMap((r) => S.pieces(S.grow(r, n), b)) : out;
}

/**
 * A view keeps the whole picture's bytes and makes anew only what a new state changes.
 *   update(doc, { active, first, budget }) → { width, height, rgba, dirty, left }
 *     rgba     the view's own bytes, the same array each time: read them, do not write or keep them
 *     dirty    the rects just made anew; left: how many are still to do
 *     active   the layer being worked on: what lies under it is kept, so a hundred layers below cost nothing while painting
 *     budget   milliseconds: stop after so long, and go on at the next update (with the same state or a newer one)
 *     first    a rect to begin with: the part on the screen
 */
function createView({ keepBytes = 128 * 1024 * 1024 } = {}) {
  let last = null, out = null, todo = new Map(), below = { layers: [], tiles: new Map() };
  const slot = (r) => S.keyOf(Math.floor(r.x0 / BLOCK), Math.floor(r.y0 / BLOCK));
  const ask = (r) => { for (const b of blocks(r)) { const k = slot(b), o = todo.get(k); todo.set(k, o ? S.join(o, b) : b); } };
  function backOf(doc, n) {   // the first n layers, from tiles that are kept as long as those layers are the same ones
    if (!n) return nothing;
    const same = below.width === doc.width && below.height === doc.height && below.wrap === doc.wrap && below.layers.length === n && below.layers.every((l, i) => l === doc.layers[i]);
    if (!same) below = { width: doc.width, height: doc.height, wrap: doc.wrap, layers: doc.layers.slice(0, n), tiles: new Map() };
    const { tiles } = below;
    return (r) => {
      const w = r.x1 - r.x0, buf = new Uint8Array(size(r) * 4);
      S.eachTile(r, (key, p) => {
        const box = S.tileBox(key, doc.width, doc.height), bw = box.x1 - box.x0; let t = tiles.get(key);
        if (!t) { if ((tiles.size + 1) * BLOCK * BLOCK * 4 > keepBytes) tiles.clear(); tiles.set(key, t = stack(doc.layers, n, box, doc, nothing)); }
        for (let y = p.y0; y < p.y1; y++) { const a = ((y - box.y0) * bw + p.x0 - box.x0) * 4; buf.set(t.subarray(a, a + (p.x1 - p.x0) * 4), ((y - r.y0) * w + p.x0 - r.x0) * 4); }
      });
      return buf;
    };
  }
  return {
    update(doc, { active = null, first = null, budget = Infinity } = {}) {
      if (!last || last.width !== doc.width || last.height !== doc.height) { out = new Uint8Array(doc.width * doc.height * 4); todo.clear(); ask(whole(doc)); } else for (const r of changed(last, doc)) ask(r);
      last = doc;
      const n = active ? Math.max(0, doc.layers.findIndex((l) => { let has = false; every([l], (c) => { if (c.id === active) has = true; }); return has; })) : 0;
      const back = backOf(doc, n), top = doc.layers.slice(n), t0 = budget === Infinity ? 0 : performance.now(), dirty = [];
      let list = [...todo]; if (first) list = list.filter(([, r]) => S.meet(r, first)).concat(list.filter(([, r]) => !S.meet(r, first)));
      for (const [k, r] of list) {
        if (dirty.length && budget !== Infinity && performance.now() - t0 >= budget) break;
        lay(out, doc.width, 0, 0, stack(top, top.length, r, doc, back), r); todo.delete(k); dirty.push(r);
      }
      return { width: doc.width, height: doc.height, rgba: out, dirty, left: todo.size };
    },
  };
}

module.exports = { pixelsOf, make, changed, createView, outlinesOf, sourceOf, whole, blurOf };
