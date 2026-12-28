// app/home/paint/job.js: THE PAINT MODE'S WORK, with no page and no card: it runs in the mode's worker (worker.js), and in node for its tests.
// It joins what stands ready elsewhere and makes no second one of it: src/paint puts a design where it is seen, src/layers keeps the layers and every step
// back, src/paint/skin writes the folder.
//
//   const job = createJob()
//   job.open({ kn5, own, decoded, layers })   kn5: the model's bytes; own: [{ name, bytes }] the skin's pictures over the model's; decoded: [{ name, width, height, rgba }]
//                                    pictures somebody else took apart; layers: a kept paint job, to go on with it
//                                    -> { need: [{ name, width, height, blocks }] } BC7 pictures, which only the graphics card reads: open again with them decoded
//                                    -> { takes, pictures, parts, state, pieces, base }
//   job.hit(eye, dir)                what the pointer is on: { at, normal, paint, part, picture, uv, far } or null
//   job.pick(eye, dir)               the layer that is seen there, or null
//   job.put({ design, spec, placement | view + hit + size, mirror, id })   a design laid on the car: a new layer, or layer `id` again
//   job.change(id, values) order(id, above) remove(id) base(colour) part(name, { colour, finish }) undo() redo()
//   job.pack() -> { pictures, finish, layers }      what src/paint/skin's save takes (a finish of null: the skin it was opened from had one there)
//   job.saved()                      what stands now is on the disk
// Every edit answers { state, pieces, twice }. pieces: [{ picture, level, x, y, w, h, data }], the squares of the DESIGNS' picture that changed, smaller copies
// and all, colour times alpha: the page writes them to the card. The body's colour and a part's are not in them: they are a number each on the page.
//
// ONE PICTURE FOR THE LAYERS: a car whose body wears two pictures has them one below the other in the engine's one picture, so one step back is one step back.
'use strict';

const P = require('../../../src/paint/index.js'), E = require('../../../src/layers/index.js');
const { decodeImage } = require('../../../src/texture/image.js');
const { readCar, shownPictures } = require('../world/kn5car.js'), { readDds, decodeBc } = require('../world/ddstex.js');

const MAKERS = "Maker's paint", PAINT = /MultiMap/i, SIDE = 256;
const FINISHES = ['gloss', 'matte', 'metallic', 'pearl', 'chrome'];
const isDds = (b) => b.length > 4 && b[0] === 0x44 && b[1] === 0x44 && b[2] === 0x53 && b[3] === 0x20;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

/** A picture's points, or { need } where only the graphics card can take it apart. */
function pointsOf(name, bytes) {
  if (!isDds(bytes)) { const q = decodeImage(bytes); return { width: q.width, height: q.height, rgba: q.rgba }; }
  const d = readDds(bytes), m = d.mips[0];
  if (d.format === 'bc7') return { need: { name, width: m.width, height: m.height, blocks: m.data.slice() } };
  return { width: m.width, height: m.height, rgba: d.format === 'rgba8' ? m.data : decodeBc(d.format, m.width, m.height, m.data) };
}
/** The brightness a part's own picture counts as "the full colour": what nineteen of twenty of its points stay under. */
function fullOf({ rgba }) {
  const n = new Uint32Array(256); let all = 0; const step = Math.max(1, Math.floor(rgba.length / 4 / 65536)) * 4;
  for (let i = 0; i < rgba.length; i += step) { n[Math.round(lum(rgba[i], rgba[i + 1], rgba[i + 2]))]++; all++; }
  let sum = 0; for (let v = 0; v < 256; v++) { sum += n[v]; if (sum >= all * 0.95) return Math.max(8, v); } return 255;
}
/** A colour put on a part keeps the part's own light and dark. The page's shader does the same sum (world/painting.js). */
function tinted({ width, height, rgba }, colour, full) {
  const c = hex(colour), out = new Uint8Array(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) { const k = Math.min(1, lum(rgba[i], rgba[i + 1], rgba[i + 2]) / full); out[i] = Math.round(c[0] * k); out[i + 1] = Math.round(c[1] * k); out[i + 2] = Math.round(c[2] * k); out[i + 3] = rgba[i + 3]; }
  return { width, height, rgba: out };
}
/** As large as the painted picture is to be: each point as it was, so one flat colour stays that colour. */
function grown({ width: w, height: h, rgba }, W, H) {
  if (w === W && h === H) return rgba; const from = new Uint32Array(rgba.buffer.slice(rgba.byteOffset, rgba.byteOffset + rgba.length)), out = new Uint32Array(W * H);
  for (let y = 0; y < H; y++) { const row = Math.floor(y * h / H) * w; for (let x = 0; x < W; x++) out[y * W + x] = from[row + Math.floor(x * w / W)]; }
  return new Uint8Array(out.buffer);
}

function createJob() {
  let hidden = null;   // a layer that is in his hand just now: not in the picture meanwhile, and no step back
  let car = null, L = null, own = null, sheets = [], maps = [], ed = null, view = null, levels = [], kept = null, waiting = null, W = 0, H = 0, had = new Set();   // had: the parts whose finish the opened skin's own file holds

  // ---- opening ----
  function open(ask) {
    const q = waiting && !ask.kn5 ? { ...waiting, decoded: [...(waiting.decoded || []), ...(ask.decoded || [])] } : ask; waiting = q;
    if (!q.read) q.read = readCar(q.kn5); car = q.read;
    const model = new Map(car.textures.map((t) => [t.name.toLowerCase(), t.bytes])), files = new Map(model), put = new Set(); for (const f of q.own || []) files.set(f.name.toLowerCase(), f.bytes);
    const done = new Map((q.decoded || []).map((d) => [d.name.toLowerCase(), d])), need = []; L = P.layoutOf(car, { shownPictures }); own = new Map();
    for (const { name } of L.pictures) {
      const k = name.toLowerCase(); if (own.has(k)) continue;
      const file = files.get(k); if (!file && !done.has(k)) continue;   // the model names a picture it has not got: nothing to colour there
      const got = done.get(k) || pointsOf(name, file); if (got.need) need.push(got.need); else own.set(k, { ...got, full: 0 });
    }
    if (need.length) return { need };
    waiting = null; car.textures = [];   // (their bytes hold the whole file)
    sheets = []; maps = []; W = 0; H = 0;
    L.pictures.forEach((p, k) => {
      if (!p.takes || !own.has(p.name.toLowerCase())) return; const o = own.get(p.name.toLowerCase()), w = P.sizeFor(o.width), h = P.sizeFor(o.height);
      if (H + h > E.MAX.side) return;   // no car so far; its last picture then keeps the maker's paint
      sheets.push({ picture: k, name: p.name, w, h, y: H }); maps[k] = P.mapOf(L, k, w, h); W = Math.max(W, w); H += h;
    });
    let doc;
    if (q.layers) {
      doc = E.open(q.layers); const d = doc.data; if (!d || d.kind !== 't180-paint' || d.v !== 1) throw new Error('these layers are not of the Paint page');
      if (sheets.length && (doc.width !== W || doc.height !== H)) throw new Error('the car has changed since this skin was painted: its body is laid out in another size now');
      // a part that was recoloured stands in its new colour in the skin's file: back to its one flat colour, or to the model's own picture
      for (const [name, colour] of Object.entries(d.flat || {})) { const o = own.get(name); if (o) { const f = new Uint8Array(o.rgba.length); for (let i = 0; i < f.length; i += 4) f.set(colour, i); own.set(name, { ...o, rgba: f }); put.add(name); } }
      for (const [name, p] of Object.entries(d.parts)) if (p.colour && own.has(name) && !put.has(name) && !sheets.some((s) => s.name.toLowerCase() === name) && model.has(name)) { const m = pointsOf(name, model.get(name)); if (!m.need) { own.set(name, m); put.add(name); } }
      const m = doc.layers.find((l) => l.name === MAKERS && !l.visible);
      if (m) for (const s of sheets) { const px = E.pixelsOf({ ...doc, layers: [{ ...m, visible: true }] }, { x0: 0, y0: s.y, x1: s.w, y1: s.y + s.h }), o = own.get(s.name.toLowerCase()), a = grown(o, s.w, s.h); for (let i = 3; i < px.length; i += 4) px[i] = a[i]; own.set(s.name.toLowerCase(), { width: s.w, height: s.h, rgba: px, full: 0 }); put.add(s.name.toLowerCase()); }
      doc = E.createDoc({ ...doc, layers: doc.layers.filter((l) => l !== m) });
    } else doc = E.createDoc({ width: W || 1, height: H || 1, name: 'Paint', data: { kind: 't180-paint', v: 1, base: null, parts: {} } });
    for (const o of own.values()) o.full = fullOf(o);
    ed = E.createEditor(doc); kept = doc; had = new Set(Object.keys(doc.data.parts).filter((n) => doc.data.parts[n].finish)); view = E.createView();
    levels = sheets.map((s) => { const out = []; for (let w = s.w, h = s.h; ; w = Math.max(1, w >> 1), h = Math.max(1, h >> 1)) { out.push({ w, h, data: new Uint8Array(4 * w * h) }); if (w === 1 && h === 1) return out; } });
    return { takes: sheets.length > 0, pictures: sheets.map(({ picture, name, w, h }) => ({ picture, name, w, h })), parts: partsOf(), ...shown(),
      base: [...put].map((name) => { const o = own.get(name); return { name, width: o.width, height: o.height, rgba: o.rgba.slice() }; }) };   // the pictures the car stood in before it was painted, where the skin's file has others now
  }
  // A PART is a picture of the model and every material that wears it: a colour goes by the picture, so two materials on one picture are one part
  function partsOf() {
    const by = new Map();
    car.materials.forEach((m, i) => { const worn = shownPictures(m), one = worn.find((s) => s.slot === 'txDetail') || worn.find((s) => s.slot === 'txDiffuse'); if (!one || !own.has(one.texture.toLowerCase())) return;
      if (!car.meshes.some((x) => x.visible && x.material === i)) return; const k = one.texture.toLowerCase(); if (!by.has(k)) by.set(k, { name: k, materials: [], body: false, paint: true, full: own.get(k).full }); const p = by.get(k); p.materials.push(m.name); if (!PAINT.test(m.shader)) p.paint = false; });
    for (const s of sheets) { const p = by.get(s.name.toLowerCase()); if (p) p.body = true; }
    if (!sheets.length) { const most = Math.max(0, ...L.pictures.filter((p) => p.paint).map((p) => p.area)); for (const p of L.pictures) if (p.paint && p.area >= Math.max(1, most * 0.3) && by.has(p.name.toLowerCase())) by.get(p.name.toLowerCase()).body = true; }   // no layout: its large painted pictures are the body, for a colour
    if (![...by.values()].some((p) => p.body)) { const q = [...L.pictures].sort((x, y) => y.area - x.area).find((p) => by.has(p.name.toLowerCase())); if (q) by.get(q.name.toLowerCase()).body = true; }   // no picture of the game's paint at all: the largest
    return [...by.values()];
  }

  // ---- what stands, and what of the picture changed ----
  const stateNow = () => ({ layers: ed.doc.layers.map((l) => ({ id: l.id, name: l.name, visible: l.visible, opacity: l.opacity, data: l.data })), base: ed.doc.data.base, parts: ed.doc.data.parts, undo: ed.at > 0, redo: ed.at < ed.steps.length - 1, dirty: ed.doc !== kept });
  function shown(more) {
    const pieces = []; if (sheets.length) { const v = view.update(hidden && ed.doc.layers.some((l) => l.id === hidden) ? E.change(ed.doc, hidden, { visible: false }) : ed.doc); for (const r of v.dirty) sheets.forEach((s, k) => piece(pieces, k, r, v.rgba)); }
    return { state: stateNow(), pieces, ...more };
  }
  function piece(out, k, r, rgba) {
    const s = sheets[k], x0 = r.x0, x1 = Math.min(r.x1, s.w), y0 = Math.max(r.y0, s.y) - s.y, y1 = Math.min(r.y1, s.y + s.h) - s.y; if (x0 >= x1 || y0 >= y1) return;
    const to = levels[k][0]; let some = false;
    for (let y = y0; y < y1; y++) for (let x = x0, i = 4 * ((y + s.y) * W + x0), o = 4 * (y * s.w + x0); x < x1; x++, i += 4, o += 4) {
      const a = rgba[i + 3]; if (a || to.data[o + 3]) some = true; to.data[o] = Math.round(rgba[i] * a / 255); to.data[o + 1] = Math.round(rgba[i + 1] * a / 255); to.data[o + 2] = Math.round(rgba[i + 2] * a / 255); to.data[o + 3] = a; }
    if (!some) return;   // clear before and clear now
    let b = { x0, y0, x1, y1 };
    for (let n = 0; n < levels[k].length; n++) {
      const l = levels[k][n];
      if (n) { const f = levels[k][n - 1]; b = { x0: b.x0 >> 1, y0: b.y0 >> 1, x1: Math.min(l.w, (b.x1 + 1) >> 1) || 1, y1: Math.min(l.h, (b.y1 + 1) >> 1) || 1 };
        for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) { const X = Math.min(f.w - 1, 2 * x), Y = Math.min(f.h - 1, 2 * y), X1 = Math.min(f.w - 1, X + 1), Y1 = Math.min(f.h - 1, Y + 1), p = 4 * (Y * f.w + X), q = 4 * (Y * f.w + X1), u = 4 * (Y1 * f.w + X), v = 4 * (Y1 * f.w + X1), o = 4 * (y * l.w + x); for (let c = 0; c < 4; c++) l.data[o + c] = (f.data[p + c] + f.data[q + c] + f.data[u + c] + f.data[v + c] + 2) >> 2; } }
      const w = b.x1 - b.x0, h = b.y1 - b.y0, data = new Uint8Array(4 * w * h); for (let y = 0; y < h; y++) data.set(l.data.subarray(4 * ((y + b.y0) * l.w + b.x0), 4 * ((y + b.y0) * l.w + b.x1)), 4 * y * w);
      out.push({ picture: sheets[k].picture, level: n, x: b.x0, y: b.y0, w, h, data });
    }
  }

  // ---- what the pointer is on ----
  function hit(eye, dir) { const h = P.hitOf(L, eye, dir); if (!h) return null; const q = h.picture >= 0 ? L.pictures[h.picture] : null; return { ...h, paint: h.paint && !!maps[h.picture], part: q && own.has(q.name.toLowerCase()) ? q.name.toLowerCase() : null }; }
  function pick(eye, dir) {
    const h = hit(eye, dir); if (!h || !h.paint) return null; const s = sheets.find((q) => q.picture === h.picture), fr = (v, n) => Math.min(n - 1, Math.floor((v - Math.floor(v)) * n)), x = fr(h.uv[0], s.w), y = s.y + fr(h.uv[1], s.h), r = { x0: x, y0: y, x1: x + 1, y1: y + 1 };
    for (let i = ed.doc.layers.length - 1; i >= 0; i--) { const l = ed.doc.layers[i], d = l.data; if (!l.visible) continue;
      // a word is taken by its whole frame, the gaps between its letters too; anything else by what of it is there
      if (d && d.reads && d.placement) { if (P.spotIn(d.placement, h.at) || (d.mirror && P.spotIn(P.mirrored(d.placement, true), h.at))) return l.id; } else { const px = E.pixelsOf({ ...ed.doc, layers: [{ ...l, opacity: 1 }] }, r); if (px[3] > 25) return l.id; } }
    return null;
  }

  // ---- edits ----
  /** A design laid afresh as the whole of a painted layer's points. */
  function laid(doc, id, { design, placement, mirror, reads }, data, keep) {
    const got = P.lay(L, maps, P.designOf(design), placement, { mirror, reads }); let d = doc;
    if (!keep) { const l = E.layerOf(d, id); if (l.sheet.tiles.size) d = E.fill({ ...d, selection: null }, id, { erase: true }); }
    for (const p of got.patches) { const s = sheets.find((q) => q.picture === p.picture), rect = { x0: p.x, y0: p.y + s.y, x1: p.x + p.w, y1: p.y + s.y + p.h }; let px = p.data;
      if (keep) { const was = E.pixelsOf({ ...d, layers: [{ ...E.layerOf(d, id), visible: true, opacity: 1 }] }, rect); px = joined(was, p.data); }
      d = E.setPixels(d, id, px, { rect }); }
    return { doc: E.change(d, id, { data }), twice: got.twice, area: got.area, sides: got.sides };
  }
  function joined(under, over) {   // a second stroke over the first, neither multiplied by its alpha
    const out = new Uint8Array(under.length);
    for (let i = 0; i < out.length; i += 4) { const a = over[i + 3] / 255, b = under[i + 3] / 255 * (1 - a), t = a + b; if (!t) continue; for (let c = 0; c < 3; c++) out[i + c] = Math.round((over[i + c] * a + under[i + c] * b) / t); out[i + 3] = Math.round(t * 255); }
    return out;
  }
  function put({ design, spec, name = 'Design', placement, view: eye, hit: at, w, h, turn = 0, flat = false, reach, mirror = false, reads = false, id = null, onto = null, key = null }) {
    if (!sheets.length) throw new Error('this car has no layout for a design');
    const p = placement || P.place(L, eye, at, { w, h, turn, flat, ...(reach ? { reach } : {}) }), data = { ...spec, placement: p, mirror, reads }; let twice = 0, area = 0, sides = 1, mine = id || onto;
    const step = (doc) => { let d = doc; if (!mine) { mine = `L${d.next}`; d = E.add(d, { type: 'pixels', name }); } const g = laid(d, mine, { design, placement: p, mirror, reads }, data, !!onto); twice = g.twice; area = g.area; sides = g.sides; if (!(area > 0) && !id) { mine = onto; return doc; } return g.doc; };   // nothing of it on the paint: no layer, and no step back
    hidden = null; if (key) ed.joined(key, step, name); else ed.edit(name, step);
    return shown({ id: mine, twice, area, sides });
  }
  const PLACES = { moved: (p, a) => P.moved(L, p, a.view, a.hit), sized: (p, a) => P.sized(p, a.w, a.h), turned: (p, a) => P.turned(p, a.by), flat: (p, a) => P.place(L, a.view, a.hit, { w: p.w, h: p.h, flat: a.flat }) };
  /** The same design somewhere else: its placement alone. */
  function placed(p, how, ask) { if (!PLACES[how]) throw new Error(`a design is not ${how}`); return PLACES[how](p, ask); }
  const change = (id, values, key) => { if (key) ed.joined(key, (d) => E.change(d, id, values)); else ed.change(id, values); return shown(); };
  function order(id, above) { if (above) ed.move(id, { above }); else ed.move(id, { index: 0 }); return shown(); }
  const remove = (id) => { ed.remove(id); return shown(); };
  const setData = (fn, key) => { const step = (d) => E.createDoc({ ...d, data: fn(d.data) }); if (key) ed.joined(key, step); else ed.edit('Colour', step); return shown(); };
  const base = (colour, key) => setData((d) => ({ ...d, base: colour }), key);
  function part(names, { colour, finish }, key) {
    if (finish != null && !FINISHES.includes(finish)) throw new Error(`no finish ${finish}`); if (colour != null) hex(colour);
    return setData((d) => { const parts = { ...d.parts }; for (const name of [].concat(names)) { const p = { ...d.parts[name], ...(colour !== undefined ? { colour } : {}), ...(finish !== undefined ? { finish } : {}) }; if (p.colour == null) delete p.colour; if (p.finish == null) delete p.finish; if (Object.keys(p).length) parts[name] = p; else delete parts[name]; } return { ...d, parts }; }, key);
  }

  // ---- the skin ----
  function pack() {
    const doc = ed.doc, pictures = [], finish = {}, parts = partsOf(), { base: colour, parts: worn } = doc.data;
    for (const p of parts) {
      const w = worn[p.name] || {}, o = own.get(p.name), s = sheets.find((q) => q.name.toLowerCase() === p.name), c = p.body ? colour || w.colour : w.colour; if (w.finish || had.has(p.name)) for (const m of p.materials) finish[m] = w.finish || null;
      const name = L.pictures.find((q) => q.name.toLowerCase() === p.name).name;
      if (!s) { if (c) pictures.push({ name, ...tinted(o, c, o.full) }); continue; }
      const over = E.pixelsOf(doc, { x0: 0, y0: s.y, x1: s.w, y1: s.y + s.h }); let some = false; for (let i = 3; i < over.length && !some; i += 4) some = over[i] > 0; if (!some && !c) continue;
      const out = grown(o, s.w, s.h).slice(), f = c && hex(c);
      for (let i = 0; i < out.length; i += 4) { if (f) { out[i] = f[0]; out[i + 1] = f[1]; out[i + 2] = f[2]; } const a = over[i + 3] / 255; if (a) for (let k = 0; k < 3; k++) out[i + k] = Math.round(over[i + k] * a + out[i + k] * (1 - a)); }   // the alpha stays: it is the game's mask for the shine
      pictures.push({ name, width: s.w, height: s.h, rgba: out });
    }
    return { pictures, finish, layers: E.save(whole()) };
  }
  /** The picture as it is kept: the maker's paint goes along, hidden, so that the skin opens again though the one it was made from is gone. */
  function whole() {
    const doc = ed.doc; if (!sheets.length && !Object.keys(doc.data.parts).length && !doc.data.base) return doc; let d = doc; const flat = {};
    for (const [name, o] of own) if (doc.data.parts[name] || (doc.data.base && !sheets.some((s) => s.name.toLowerCase() === name))) { const f = o.rgba; if (isFlat(f)) flat[name] = [...f.subarray(0, 4)]; }
    if (sheets.length) { const id = `L${d.next}`; d = E.add(d, { type: 'pixels', name: MAKERS, visible: false }, { index: 0 });
      for (const s of sheets) { const px = grown(own.get(s.name.toLowerCase()), s.w, s.h).slice(); for (let i = 3; i < px.length; i += 4) px[i] = 255; d = E.setPixels(d, id, px, { rect: { x0: 0, y0: s.y, x1: s.w, y1: s.y + s.h } }); } }
    return E.createDoc({ ...d, data: { ...d.data, flat } });
  }
  const isFlat = (f) => { for (let i = 4; i < f.length; i++) if (f[i] !== f[i - 4]) return false; return true; };
  /** What the pointer is on, and with `lie` { w, h, turn } where a design lies there flat on its panel. */
  function aim(eye, dir, { view: v, lie } = {}) { const h = hit(eye, dir); return { hit: h, placement: h && h.paint && lie ? P.place(L, v, h, { ...lie, flat: true }) : null }; }
  const lift = (id) => { hidden = id; return shown(); };
  /** Everything again, for a card that has nothing of it yet. */
  function all() { view = E.createView(); for (const l of levels) for (const q of l) q.data.fill(0); hidden = null; return shown(); }
  return { open, hit, aim, lift, all, pick, put, placed, change, order, remove, base, part, undo: () => { ed.undo(); return shown(); }, redo: () => { ed.redo(); return shown(); }, pack, saved: () => { kept = ed.doc; return { state: stateNow(), pieces: [] }; }, state: stateNow };
}

module.exports = { createJob, FINISHES, tinted, fullOf, SIDE };
