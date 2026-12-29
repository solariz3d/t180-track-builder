// schema.js: what a picture and its layers are, and the one check every one of them passes: made by hand, changed by an edit
// or read from a file.
//
// A PICTURE (doc) is frozen: { width, height, wrap, name, data, next, layers, selection }.
//   wrap       it repeats: brush, blur and shapes carry on at the other side
//   layers     from the bottom up; `selection` null (everything) or a 1-channel sheet
//   data       any plain JSON of the page's own, kept and saved with it (a layer has the same)
// A LAYER is frozen: { id, type, name, visible, opacity 0..1, blend, mask: null | { on, sheet }, data, … } and by its type:
//   pixels     { sheet }                               painted by the brush, or written whole (setPixels)
//   fill       { colour }                              one colour everywhere
//   shape      { shape, w, h, radius, sides, inner, points, colour, stroke, place }   shape: rect, ellipse, polygon, star, free
//   text       { text, font, size, spacing, line, align, colour, stroke, place }      font: from lettersFor (letters.js)
//   picture    { picture: { width, height, rgba }, place }
//   made       { texture, cut }                        a texture maker's text; `cut`: only what its one layer adds, without the base
//   adjust     { adjust: levels | hue | blur, … }      acts on what is under it in its group
//   own        { bytes: { name: Uint8Array } }         something of the page's own that has its place among the layers and puts nothing into the picture
//   group      { layers }                              blend `through`: its layers meet what is under the group; any other: made alone first
// A colour is '#rrggbbaa'. `stroke` is null or { colour, width }: beside a fill it lies outside the edge and is `width` wide; with
// colour null (no fill) it is centred on the edge. `place`: { x, y, scaleX, scaleY, angle, skew }, the middle of the thing in the picture.
'use strict';

const { LayerError, bad } = require('./errors.js');
const { T, sheet, emptySheet, keyOf } = require('./tiles.js');
const { BLENDS } = require('./blend.js');
const maker = require('../texmaker/index.js');

const MAX = Object.freeze({ side: 8192, layers: 500, deep: 8, text: 2000, points: 4000, blur: 100, data: 1 << 20, own: 1 << 28 });
const say = (v) => { const s = JSON.stringify(v); return s === undefined ? String(v) : s.length > 60 ? `${s.slice(0, 60)}…` : s; };

const num = (lo, hi) => (v, at) => (typeof v === 'number' && v >= lo && v <= hi ? v + 0 || 0 : bad('BAD_PARAM', `${at}: ${say(v)} is not a number from ${lo} to ${hi}`));
const int = (lo, hi) => (v, at) => (Number.isInteger(v) && v >= lo && v <= hi ? v || 0 : bad('BAD_PARAM', `${at}: ${say(v)} is not a whole number from ${lo} to ${hi}`));
const flag = (v, at) => (typeof v === 'boolean' ? v : bad('BAD_PARAM', `${at}: ${say(v)} is not true or false`));
const one = (list) => (v, at) => (list.includes(v) ? v : bad('BAD_PARAM', `${at}: ${say(v)} is not one of ${list.join(', ')}`));
const words = (max) => (v, at) => (typeof v === 'string' && v.length <= max ? v : bad('BAD_PARAM', `${at}: ${say(v)} is not a text of at most ${max} letters`));
const colour = (v, at) => (typeof v === 'string' && /^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(v) ? (v.length === 7 ? `${v}ff` : v).toLowerCase() : bad('BAD_PARAM', `${at}: ${say(v)} is not a colour (#rrggbb or #rrggbbaa)`));
const orNull = (fn) => (v, at) => (v === null ? null : fn(v, at));
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
function shapeOf(keys) {   // an object with just these keys: { key: [check, default] }; a default of undefined must be given
  return (v, at) => {
    if (!isObject(v)) bad('BAD_PARAM', `${at}: ${say(v)} is not a set of values`);
    for (const k of Object.keys(v)) if (!Object.hasOwn(keys, k)) bad('BAD_PARAM', `${at}: no value "${k}"`);
    const o = {}; for (const k of Object.keys(keys)) { const [check, def] = keys[k]; o[k] = check(v[k] === undefined ? def : v[k], `${at}.${k}`); }
    return Object.freeze(o);
  };
}
const scale = (v, at) => { num(-10000, 10000)(v, at); return Math.abs(v) >= 0.0001 ? v : bad('BAD_PARAM', `${at}: a size of nothing`); };
const place = shapeOf({ x: [num(-1e5, 1e5)], y: [num(-1e5, 1e5)], scaleX: [scale, 1], scaleY: [scale, 1], angle: [num(-1e6, 1e6), 0], skew: [num(-20, 20), 0] });
const stroke = orNull(shapeOf({ colour: [colour, '#000000ff'], width: [num(0.01, 4096), 4] }));
function points(v, at) {
  if (!Array.isArray(v) || v.length % 2 || v.length > MAX.points * 2) bad('BAD_PARAM', `${at}: not a list x, y, x, y, … of at most ${MAX.points} points`);
  return Object.freeze(v.map((x, i) => num(-1e5, 1e5)(x, `${at}[${i}]`)));
}
function frozen(v) { if (v && typeof v === 'object') { Object.values(v).forEach(frozen); Object.freeze(v); } return v; }
function data(v, at) {
  if (v === null || v === undefined) return null;
  let s; try { s = JSON.stringify(v); } catch (e) { bad('BAD_PARAM', `${at}: not plain data (${e.message})`); }
  if (s === undefined) bad('BAD_PARAM', `${at}: not plain data`);
  if (s.length > MAX.data) bad('BAD_PARAM', `${at}: ${s.length} letters of data; at most ${MAX.data}`);
  return Object.isFrozen(v) && kept.has(v) ? v : keep(frozen(JSON.parse(s)));
}
// Things already checked and frozen here go through again as the same object: two states then share them, and a comparison is one ===.
const kept = new WeakSet(), keep = (v) => { if (v && typeof v === 'object') kept.add(v); return v; };
const fits = new WeakMap(), sizeOf = (doc) => doc.width * 65536 + doc.height;   // a layer checked before, and for which size of picture

const coord = num(-1e6, 1e6);
function font(v, at) {
  if (kept.has(v)) return v;
  if (!isObject(v) || !isObject(v.glyphs)) bad('BAD_PARAM', `${at}: no letters (make them with lettersFor)`);
  for (const k of Object.keys(v)) if (!['name', 'units', 'up', 'down', 'glyphs'].includes(k)) bad('BAD_PARAM', `${at}: no value "${k}"`);
  const glyphs = {};
  for (const ch of Object.keys(v.glyphs).sort()) {
    const g = v.glyphs[ch]; if ([...ch].length !== 1 || !isObject(g) || !Array.isArray(g.c) || Object.keys(g).length !== 2) bad('BAD_PARAM', `${at}: a broken letter ${say(ch)}`);
    glyphs[ch] = { w: num(0, 1e6)(g.w, `${at}.${ch}`), c: g.c.map((c) => (Array.isArray(c) && c.length && c.length % 3 === 0 && c.length <= 60000 ? c.map((x, i) => (i % 3 === 2 ? int(0, 1)(x, at) : coord(x, at))) : bad('BAD_PARAM', `${at}: a broken outline of ${say(ch)}`))) };
  }
  return keep(frozen({ name: words(200)(v.name, `${at}.name`), units: num(1, 1e6)(v.units, `${at}.units`), up: coord(v.up, `${at}.up`), down: coord(v.down, `${at}.down`), glyphs }));
}
const side = (v, at) => (Number.isInteger(v) && v >= 1 && v <= MAX.side ? v : bad('BAD_SIZE', `${at}: ${say(v)} is not a whole number from 1 to ${MAX.side}`));
function picture(v, at) {
  if (kept.has(v)) return v;
  if (!isObject(v)) bad('BAD_PARAM', `${at}: no picture { width, height, rgba }`);
  const width = side(v.width, `${at}.width`), height = side(v.height, `${at}.height`), b = v.rgba;
  if (!(b instanceof Uint8Array || b instanceof Uint8ClampedArray) || b.length !== width * height * 4) bad('BAD_SIZE', `${at}: ${b ? b.length : 0} bytes for ${width} × ${height}`);
  return keep(Object.freeze({ width, height, rgba: new Uint8Array(b) }));   // a copy: the caller may go on using its own
}
function texture(v, at) {
  try { return maker.serialize(typeof v === 'string' ? maker.parse(v) : v); } catch (e) { if (e instanceof maker.TexmakerError) bad('BAD_PARAM', `${at}: ${e.message}`); throw e; }
}
/** A sheet of `ch` channels made by this engine; its tiles inside a picture of W × H. */
function sheetOf(ch) {
  return (v, at, doc) => {
    if (v === undefined) return emptySheet(ch);
    if (!v || v.ch !== ch || !(v.tiles instanceof Map) || (v.base !== 0 && !(ch === 1 && v.base === 255))) bad('BAD_PARAM', `${at}: no sheet of ${ch} channels`);
    const cols = Math.ceil(doc.width / T), rows = Math.ceil(doc.height / T);
    for (const [key, t] of v.tiles) if (!Number.isInteger(key) || key < 0 || key % 64 >= cols || key >= keyOf(0, rows) || !(t instanceof Uint8Array) || t.length !== T * T * ch) bad('BAD_PARAM', `${at}: a tile outside the picture, or of the wrong size`);
    return keep(Object.isFrozen(v) ? v : sheet(ch, v.base, v.tiles));
  };
}
function mask(v, at, doc) {
  if (v === null) return null;
  if (!isObject(v) || Object.keys(v).some((k) => k !== 'on' && k !== 'sheet')) bad('BAD_PARAM', `${at}: no mask { on, sheet }`);
  const s = sheetOf(1)(v.sheet, `${at}.sheet`, doc);
  return kept.has(v) ? v : keep(Object.freeze({ on: flag(v.on === undefined ? true : v.on, `${at}.on`), sheet: s }));
}

/** Bytes of the page's own, by name; each run is copied once and then shared by every state that has it. */
function ownBytes(v, at) {
  if (kept.has(v)) return v; if (!isObject(v)) bad('BAD_PARAM', `${at}: no bytes by name`); const o = {}; let n = 0;
  for (const k of Object.keys(v)) {
    const b = v[k]; if (!/^[\w.:-]{1,80}$/.test(k) || k === '__proto__') bad('BAD_PARAM', `${at}: ${say(k)} is no name for bytes`); if (!(b instanceof Uint8Array) || !b.length) bad('BAD_PARAM', `${at}.${k}: no bytes`);
    n += b.length; if (n > MAX.own) bad('BAD_SIZE', `${at}: more than ${MAX.own} bytes`); o[k] = kept.has(b) ? b : keep(new Uint8Array(b));
  }
  return keep(Object.freeze(o));
}

const middle = (doc) => ({ x: doc.width / 2, y: doc.height / 2 });
const ADJUST = {
  levels: { black: [int(0, 255), 0], white: [int(0, 255), 255], gamma: [num(0.1, 10), 1], outBlack: [int(0, 255), 0], outWhite: [int(0, 255), 255] },
  hue: { hue: [num(-360, 360), 0], saturation: [num(-100, 100), 0], lightness: [num(-100, 100), 0] },
  blur: { size: [int(0, MAX.blur), 4] },
};
const SHAPES = ['rect', 'ellipse', 'polygon', 'star', 'free'];
const drawn = { colour: [orNull(colour), '#ffffffff'], stroke: [stroke, null], place: [place, middle] };
const SHAPE = { shape: [one(SHAPES), 'rect'], w: [num(0, 1e5), 100], h: [num(0, 1e5), 100], radius: [num(0, 1e5), 0], sides: [int(3, 100), 5], inner: [num(0.01, 1), 0.5], points: [points, []] };
const TYPES = {
  pixels: { sheet: [sheetOf(4)] },
  fill: { colour: [colour, '#ffffffff'] },
  shape: { ...SHAPE, ...drawn },
  text: { text: [words(MAX.text), ''], font: [font], size: [num(1, 8192), 100], spacing: [num(-1000, 1000), 0], line: [num(0.1, 10), 1.2], align: [one(['left', 'centre', 'right']), 'centre'], ...drawn },
  picture: { picture: [picture], place: [place, middle] },
  made: { texture: [texture], cut: [flag, false] },
  adjust: { adjust: [one(Object.keys(ADJUST))] },
  own: { bytes: [ownBytes, {}] },
  group: { layers: null },
};
const NAMES = { pixels: 'Paint', fill: 'Colour', shape: 'Shape', text: 'Text', picture: 'Picture', made: 'Made', adjust: 'Adjustment', own: 'Own', group: 'Group' };
const COMMON = ['id', 'type', 'name', 'visible', 'opacity', 'blend', 'mask', 'data'];

/** Check one layer and fill in what is not said. `doc` gives the size (and, for a new layer, the middle it is put at). */
function layer(l, doc, deep = 0) {
  if (!isObject(l)) bad('BAD_PARAM', `a layer: ${say(l)} is not one`);
  if (fits.get(l) === sizeOf(doc)) return l;
  const keys = Object.hasOwn(TYPES, String(l.type)) ? { ...TYPES[l.type] } : bad('BAD_PARAM', `a layer: no type ${say(l.type)} (${Object.keys(TYPES).join(', ')})`);
  if (l.type === 'adjust') { keys.adjust[0](l.adjust, 'an adjustment'); Object.assign(keys, ADJUST[l.adjust]); }
  const at = `${NAMES[l.type]} ${l.id || ''}`.trim();
  for (const k of Object.keys(l)) if (!COMMON.includes(k) && !Object.hasOwn(keys, k)) bad('BAD_PARAM', `${at}: a ${l.type} layer has no "${k}"`);
  const group = l.type === 'group', get = (k, def) => (l[k] === undefined ? def : l[k]);
  const o = {
    id: typeof l.id === 'string' && /^L[1-9]\d{0,8}$/.test(l.id) ? l.id : bad('BAD_PARAM', `${at}: ${say(l.id)} is no layer's id`), type: l.type,
    name: words(200)(get('name', NAMES[l.type]), `${at}.name`), visible: flag(get('visible', true), `${at}.visible`), opacity: num(0, 1)(get('opacity', 1), `${at}.opacity`),
    blend: one(group ? ['through', ...BLENDS] : l.type === 'adjust' ? ['normal'] : BLENDS)(get('blend', group ? 'through' : 'normal'), `${at}.blend`),
    mask: mask(get('mask', null), `${at}.mask`, doc), data: data(l.data, `${at}.data`),
  };
  if (group) {
    if (deep >= MAX.deep) bad('TOO_MANY', `${at}: groups more than ${MAX.deep} deep`);
    if (!Array.isArray(get('layers', []))) bad('BAD_PARAM', `${at}.layers: not a list`);
    o.layers = Object.freeze(get('layers', []).map((c) => layer(c, doc, deep + 1)));
  } else for (const k of Object.keys(keys)) { const [check, def] = keys[k]; o[k] = check(l[k] === undefined ? (typeof def === 'function' ? def(doc) : def) : l[k], `${at}.${k}`, doc); }
  if (l.type === 'text') for (const ch of o.text) if (ch !== '\n' && !Object.hasOwn(o.font.glyphs, ch)) bad('NO_GLYPH', `${at}: "${o.font.name}" has no letter "${ch}" here`);
  if (l.type === 'made' && o.cut && maker.parse(o.texture).layers.length !== 1) bad('BAD_PARAM', `${at}.cut: only for a texture of one layer`);
  Object.freeze(o); fits.set(o, sizeOf(doc)); return o;
}
/** The plain outline a selection is drawn with: a shape's own values, and where. */
const outlineSpec = (v, doc) => { const o = {}, p = {}; for (const k of Object.keys(isObject(v) ? v : bad('BAD_PARAM', `a selection: ${say(v)} is no shape`))) (k === 'place' ? p : o)[k] = v[k]; return { ...shapeOf(SHAPE)(o, 'a selection'), place: place(p.place || middle(doc), 'a selection.place') }; };

const every = (layers, fn, deep = 0) => { for (const l of layers) { fn(l, deep); if (l.layers) every(l.layers, fn, deep + 1); } };
/** Check a whole picture. */
function checkDoc(d) {
  if (!isObject(d)) bad('BAD_PARAM', `a picture: ${say(d)} is not one`);
  if (kept.has(d)) return d;
  for (const k of Object.keys(d)) if (!['width', 'height', 'wrap', 'name', 'data', 'next', 'layers', 'selection'].includes(k)) bad('BAD_PARAM', `the picture has no "${k}"`);
  const o = { width: side(d.width, 'width'), height: side(d.height, 'height'), wrap: flag(d.wrap === undefined ? false : d.wrap, 'wrap'), name: words(200)(d.name === undefined ? 'Untitled' : d.name, 'name'), data: data(d.data, 'data'), next: int(1, 1e9)(d.next === undefined ? 1 : d.next, 'next') };
  if (d.layers !== undefined && !Array.isArray(d.layers)) bad('BAD_PARAM', 'layers: not a list');
  o.layers = Object.isFrozen(d.layers) && d.layers.every((l) => fits.get(l) === sizeOf(o)) ? d.layers : Object.freeze((d.layers || []).map((l) => layer(l, o)));
  o.selection = d.selection === null || d.selection === undefined ? null : sheetOf(1)(d.selection, 'selection', o);
  const ids = new Set(); let n = 0;
  every(o.layers, (l, deep) => {
    n++; if (deep > MAX.deep) bad('TOO_MANY', `groups more than ${MAX.deep} deep`);
    if (ids.has(l.id)) bad('BAD_PARAM', `two layers are ${l.id}`); ids.add(l.id);
    if (Number(l.id.slice(1)) >= o.next) bad('BAD_PARAM', `${l.id} is past the next id, ${o.next}`);
  });
  if (n > MAX.layers) bad('TOO_MANY', `${n} layers; at most ${MAX.layers}`);
  return keep(Object.freeze(o));
}

module.exports = { MAX, SHAPES, TYPES: Object.keys(TYPES), ADJUST: Object.keys(ADJUST), LayerError, layer, checkDoc, outlineSpec, every, colour, num };
