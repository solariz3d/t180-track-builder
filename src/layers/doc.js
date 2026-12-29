// doc.js: a picture and what can be done to its layers. Every function takes a picture and gives a new one (or the same one,
// when nothing changes); none writes what it is given. History, view and file all rest on that.
//
// A NEW LAYER goes to the top, or where `at` says: { into: a group's id, above: a layer's id, index: 0 is the lowest }.
'use strict';

const { bad } = require('./errors.js');
const S = require('./tiles.js');
const { layer, checkDoc, every, colour } = require('./schema.js');
const { make, whole, outlinesOf, pixelsOf, sourceOf } = require('./render.js');
const { lettersFor } = require('./letters.js');

const createDoc = (o) => checkDoc({ layers: [], ...o });
const with_ = (doc, o) => checkDoc({ ...doc, ...o });

/** The layer with this id, and the list it stands in: { layer, list, index, group }. */
function find(doc, id) {
  const look = (list, group) => { for (let i = 0; i < list.length; i++) { if (list[i].id === id) return { layer: list[i], list, index: i, group }; if (list[i].layers) { const f = look(list[i].layers, list[i]); if (f) return f; } } return null; };
  return look(doc.layers, null) || bad('NO_LAYER', `no layer ${id}`);
}
const layerOf = (doc, id) => find(doc, id).layer;
/** The picture with the list that holds a group's layers (null: the picture's own) replaced by fn(list). */
function relist(doc, groupId, fn) {
  const go = (list) => Object.freeze(list.map((l) => (l.id === groupId ? layer({ ...l, layers: fn(l.layers) }, doc) : l.layers && hasIn(l, groupId) ? layer({ ...l, layers: go(l.layers) }, doc) : l)));
  return with_(doc, { layers: groupId === null ? Object.freeze(fn(doc.layers)) : go(doc.layers) });
}
const hasIn = (l, id) => { let has = false; every([l], (c) => { if (c.id === id) has = true; }); return has; };
const listOf = (doc, f, fn) => relist(doc, f.group ? f.group.id : null, fn);
const swap = (doc, id, ...now) => { const f = find(doc, id); return listOf(doc, f, (list) => list.flatMap((l) => (l.id === id ? now : [l]))); };

/** New ids for a layer and all within it. */
function numbered(l, doc) { let n = doc.next; const go = (c) => { const o = { ...c, id: `L${n++}` }; if (c.layers) o.layers = c.layers.map(go); return o; }; const o = go(l); return [layer(o, doc), n]; }
function putIn(doc, l, at = {}) {
  let group = null, index = Infinity;
  if (at.above !== undefined) { const f = find(doc, at.above); group = f.group; index = f.index + 1; } else {
    if (at.into) { group = layerOf(doc, at.into); if (group.type !== 'group') bad('WRONG_KIND', `${at.into} is no group`); }
    if (at.index !== undefined) index = at.index;
  }
  return relist(doc, group ? group.id : null, (list) => { const i = Math.max(0, Math.min(list.length, index)); return [...list.slice(0, i), l, ...list.slice(i)]; });
}
/** Add a layer from its values (schema.js); its id is `L${doc.next}` of the picture given. */
function add(doc, spec, at) { const [l, next] = numbered(spec, doc); return putIn(with_(doc, { next }), l, at); }
function remove(doc, id) { const f = find(doc, id); return listOf(doc, f, (list) => list.filter((l) => l !== f.layer)); }
function moveTo(doc, id, at) {
  const f = find(doc, id), goal = at && (at.into || at.above);
  if (goal && hasIn(f.layer, goal)) { if (goal === id && at.above) return doc; bad('WRONG_KIND', `${id} cannot go into itself`); }
  return putIn(remove(doc, id), f.layer, at);
}
/** Change some of a layer's values. Of `place` and `stroke` only the values named change. */
function change(doc, id, values) {
  const l = layerOf(doc, id), o = { ...l, ...values };
  for (const k of ['id', 'type', 'layers', 'sheet', 'adjust']) if (values[k] !== undefined && values[k] !== l[k]) bad('WRONG_KIND', `${id}: "${k}" cannot be changed so`);
  for (const k of ['place', 'stroke']) if (values[k] && l[k]) o[k] = { ...l[k], ...values[k] };
  if (Object.keys(o).every((k) => o[k] === l[k])) return doc;
  return swap(doc, id, layer(o, doc));
}
/** Another text, with the outlines it needs; the font only for letters the layer has not got. */
function retext(doc, id, text, font) { const l = layerOf(doc, id); if (l.type !== 'text') bad('WRONG_KIND', `${id} is no text`); return change(doc, id, { text, font: lettersFor(text, font, l.font) }); }
function duplicate(doc, id) { const l = layerOf(doc, id), [c, next] = numbered(l, doc); return putIn(with_(doc, { next }), c, { above: id }); }
/** Put layers of one list into a new group, where the topmost of them was. */
function group(doc, ids, values = {}) {
  const f = ids.map((id) => find(doc, id)); if (!f.length || f.some((x) => x.list !== f[0].list)) bad('WRONG_KIND', 'only layers that lie beside one another go into one group');
  const g = layer({ ...values, type: 'group', id: `L${doc.next}`, layers: f[0].list.filter((l) => ids.includes(l.id)) }, doc), top = Math.max(...f.map((x) => x.index)), under = f[0].list.slice(0, top).filter((l) => !ids.includes(l.id)).length;
  return listOf(with_(doc, { next: doc.next + 1 }), f[0], (list) => { const rest = list.filter((l) => !ids.includes(l.id)); return [...rest.slice(0, under), g, ...rest.slice(under)]; });
}
function ungroup(doc, id) { const l = layerOf(doc, id); if (l.type !== 'group') bad('WRONG_KIND', `${id} is no group`); return swap(doc, id, ...l.layers); }

/** RGBA bytes the size of a rect → a sheet. */
const sheetFrom = (doc, rgba, rect = whole(doc)) => S.write(S.emptySheet(4), rect, rgba);
/** What would be lost if this layer became pixels. */
const holdsOwn = (l) => { let has = false; every([l], (c) => { if (c.type === 'own') has = true; }); return has; };
const plain = (l) => ({ id: l.id, name: l.name, visible: l.visible, opacity: l.opacity, blend: l.blend === 'through' ? 'normal' : l.blend, mask: l.mask, data: l.data });
/** Turn any layer that puts something down into painted pixels; it looks the same (a group that lets through is made alone first). */
function toPixels(doc, id) {
  const l = layerOf(doc, id); if (l.type === 'pixels') return doc; if (l.type === 'adjust') bad('WRONG_KIND', 'an adjustment has no pixels of its own'); if (holdsOwn(l)) bad('WRONG_KIND', `${id} holds something that is not in the picture`);
  const bare = layer({ ...l, visible: true, opacity: 1, mask: null, blend: 'normal' }, doc);
  return swap(doc, id, layer({ ...plain(l), type: 'pixels', sheet: sheetFrom(doc, make([bare], doc)) }, doc));
}
/** A layer and the one under it become one painted layer, which keeps the name and blend of the lower. */
function mergeDown(doc, id) {
  const f = find(doc, id); if (!f.index) bad('WRONG_KIND', `nothing lies under ${id}`);
  const low = f.list[f.index - 1]; if (low.type === 'adjust') bad('WRONG_KIND', 'an adjustment cannot be merged into'); if (holdsOwn(low) || holdsOwn(f.layer)) bad('WRONG_KIND', `${id} or what lies under it is not in the picture`);
  const base = layer({ ...low, visible: true, blend: 'normal' }, doc);
  const one = layer({ ...plain(low), opacity: 1, mask: null, type: 'pixels', sheet: sheetFrom(doc, make([base, f.layer], doc)) }, doc);
  return listOf(doc, f, (list) => list.filter((l) => l !== f.layer).map((l) => (l === low ? one : l)));
}
/** Everything that shows, as one painted layer. */
const flatten = (doc) => { const [l, next] = numbered({ type: 'pixels', sheet: sheetFrom(doc, pixelsOf(doc)) }, doc); return with_(doc, { next, layers: Object.freeze([l]) }); };

// ── a layer's pixels and its mask ──
const pixelsLayer = (doc, id) => { const l = layerOf(doc, id); return l.type === 'pixels' ? l : bad('WRONG_KIND', `${id} is not a painted layer (toPixels makes it one)`); };
const setSheet = (doc, id, sheet) => { const l = pixelsLayer(doc, id); return sheet === l.sheet ? doc : swap(doc, id, layer({ ...l, sheet }, doc)); };
/** Put bytes made elsewhere in place of a rect of a painted layer (the whole of it if no rect is said), and its `data` with them. */
function setPixels(doc, id, rgba, { rect = whole(doc), data } = {}) {
  if (!S.meet(rect, whole(doc)) || rect.x0 < 0 || rect.y0 < 0 || rect.x1 > doc.width || rect.y1 > doc.height || ![rect.x0, rect.y0, rect.x1, rect.y1].every(Number.isInteger)) bad('BAD_PARAM', 'a rect that is not inside the picture');
  if (rgba.length !== (rect.x1 - rect.x0) * (rect.y1 - rect.y0) * 4) bad('BAD_SIZE', `${rgba.length} bytes for ${rect.x1 - rect.x0} × ${rect.y1 - rect.y0}`);
  const l = pixelsLayer(doc, id); return swap(doc, id, layer({ ...l, sheet: S.write(l.sheet, rect, rgba), ...(data === undefined ? {} : { data }) }, doc));
}
/** The sheet a brush or a fill works on, and how to put back a new one. `on`: 'pixels' or 'mask'. */
function surface(doc, id, on = 'pixels') {
  if (on === 'pixels') return { sheet: pixelsLayer(doc, id).sheet, put: (d, s) => setSheet(d, id, s) };
  if (on !== 'mask') bad('BAD_PARAM', `${on}: 'pixels' or 'mask'`);
  const l = layerOf(doc, id); if (!l.mask) bad('WRONG_KIND', `${id} has no mask`);
  return { sheet: l.mask.sheet, put: (d, s) => { const m = layerOf(d, id); return swap(d, id, layer({ ...m, mask: { on: m.mask.on, sheet: s } }, d)); } };
}
/** Fill the selection (or all) of a painted layer with a colour, or of a mask with a value 0–255. `erase` clears instead. */
function fill(doc, id, { on = 'pixels', colour: hex = '#000000ff', value = 0, erase = false } = {}) {
  const t = surface(doc, id, on), c = on === 'mask' ? null : [1, 3, 5, 7].map((i) => parseInt(colour(hex, 'a fill').slice(i, i + 2), 16)), sel = doc.selection;
  if (on === 'mask') { if (!Number.isInteger(value) || value < 0 || value > 255) bad('BAD_PARAM', `a mask's value: ${value} is not 0 to 255`); }
  const { mix, wipe, shade } = require('./brush.js'), full = c && !erase && c[3] === 255 ? new Uint8Array(S.T * S.T * 4) : null; if (full) for (let i = 0; i < full.length; i++) full[i] = c[i & 3];
  const tiles = new Map(t.sheet.tiles);
  S.eachTile(whole(doc), (key) => {
    const s = sel ? sel.tiles.get(key) || (sel.base ? S.FULL : S.NONE) : S.FULL; if (s === S.NONE) return;
    if (s === S.FULL && (erase || full) && c) { if (erase) tiles.delete(key); else tiles.set(key, full); return; }   // one tile shared by all that are full
    const b = S.copyTile(t.sheet, key);
    for (let i = 0; i < S.T * S.T; i++) { const k = s[i] / 255; if (!k) continue; if (!c) shade(b, i, b[i], value, k); else if (erase) wipe(b, i * 4, b, k); else mix(b, i * 4, b, c, k * c[3] / 255); }
    S.put(tiles, key, b, t.sheet.ch, t.sheet.base);
  });
  return t.put(doc, S.sheet(t.sheet.ch, t.sheet.base, tiles));
}
/** Give a layer a mask: 'full' (all shows), 'empty', or from the 'selection'. */
function addMask(doc, id, from = 'full') {
  const l = layerOf(doc, id), sel = doc.selection; if (!['full', 'empty', 'selection'].includes(from)) bad('BAD_PARAM', `a mask from ${from}`);
  return swap(doc, id, layer({ ...l, mask: { on: true, sheet: from === 'selection' && sel ? sel : S.emptySheet(1, from === 'empty' ? 0 : 255) } }, doc));
}
const setMask = (doc, id, on) => { const l = layerOf(doc, id); if (!l.mask) bad('WRONG_KIND', `${id} has no mask`); return l.mask.on === on ? doc : swap(doc, id, layer({ ...l, mask: { on, sheet: l.mask.sheet } }, doc)); };
const dropMask = (doc, id) => { const l = layerOf(doc, id); return l.mask ? swap(doc, id, layer({ ...l, mask: null }, doc)) : doc; };
/** Move a painted layer's pixels by whole pixels; in a picture that repeats, what goes out comes in at the other side. */
function shift(doc, id, dx, dy) {
  if (!Number.isInteger(dx) || !Number.isInteger(dy)) bad('BAD_PARAM', 'pixels move by whole numbers');
  const l = pixelsLayer(doc, id); let out = S.emptySheet(4);
  for (const key of l.sheet.tiles.keys()) { const b = S.tileBox(key, doc.width, doc.height), t = { x0: b.x0 + dx, y0: b.y0 + dy, x1: b.x1 + dx, y1: b.y1 + dy }; for (const p of S.pieces(t, doc)) out = S.write(out, p, S.read(l.sheet, { x0: p.x0 + p.ox - dx, y0: p.y0 + p.oy - dy, x1: p.x1 + p.ox - dx, y1: p.y1 + p.oy - dy }) || new Uint8Array((p.x1 - p.x0) * (p.y1 - p.y0) * 4)); }
  return setSheet(doc, id, out);
}
/** The selected part of a layer as a new painted layer above it; `cut` takes it out of the layer. */
function lift(doc, id, cut = false) {
  const l = layerOf(doc, id), sel = doc.selection || S.emptySheet(1, 255); if (l.type === 'adjust') bad('WRONG_KIND', 'an adjustment has no pixels of its own');
  const from = l.type === 'pixels' ? l.sheet : layerOf(toPixels(doc, id), id).sheet, tiles = new Map();
  for (const [key, t] of from.tiles) { const s = sel.tiles.get(key) || (sel.base ? S.FULL : S.NONE), b = t.slice(); for (let i = 0; i < s.length; i++) { b[i * 4 + 3] = Math.round((b[i * 4 + 3] * s[i]) / 255); if (!b[i * 4 + 3]) b[i * 4] = b[i * 4 + 1] = b[i * 4 + 2] = 0; } S.put(tiles, key, b, 4, 0); }
  return add(cut ? fill(doc, id, { erase: true }) : doc, { type: 'pixels', name: l.name, sheet: S.sheet(4, 0, tiles) }, { above: id });
}

// ── for a page's hands ──
/** The four corners of a thing with a place, turned as it is: for handles. [x, y] from its upper left, clockwise. */
function cornersOf(l) {
  if (!l.place) bad('WRONG_KIND', `${l.id} has no place`);
  const P = require('./path.js'), { setText } = require('./letters.js'), b = l.type === 'text' ? setText(l) : l.type === 'picture' ? { w: l.picture.width, h: l.picture.height } : l.shape === 'free' ? null : l;
  const o = b ? { x0: -b.w / 2, y0: -b.h / 2, x1: b.w / 2, y1: b.h / 2 } : P.boxOf([l.points]) || { x0: 0, y0: 0, x1: 0, y1: 0 }, c = P.move([[o.x0, o.y0, o.x1, o.y0, o.x1, o.y1, o.x0, o.y1]], P.matrixOf(l.place))[0];
  return [[c[0], c[1]], [c[2], c[3]], [c[4], c[5]], [c[6], c[7]]];
}
/** The topmost layer that puts something down at a point (a layer in a group, not the group); null for none. */
function pick(doc, x, y) {
  const [p] = S.pieces({ x0: Math.floor(x), y0: Math.floor(y), x1: Math.floor(x) + 1, y1: Math.floor(y) + 1 }, doc); if (!p) return null;
  const shown = (l) => l.visible && l.opacity > 0 && (!l.mask || !l.mask.on || S.read(l.mask.sheet, p)[0] > 0);
  const go = (list) => { for (let i = list.length - 1; i >= 0; i--) { const l = list[i]; if (l.type === 'adjust' || !shown(l)) continue; if (l.layers) { const f = go(l.layers); if (f) return f; continue; } const s = sourceOf(l, p, doc); if (s && s[3]) return l.id; } return null; };
  return go(doc.layers);
}

module.exports = { createDoc, layerOf, find, add, remove, moveTo, change, retext, duplicate, group, ungroup, toPixels, mergeDown, flatten, setPixels, surface, fill, addMask, setMask, dropMask, shift, lift, cornersOf, pick, outlinesOf };
