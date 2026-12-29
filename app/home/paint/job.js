// app/home/paint/job.js: THE PAINT MODE'S WORK, with no page and no card: it runs in the mode's worker (worker.js), and in node for its tests.
// It joins what stands ready elsewhere and makes no second one of it: src/paint puts a design where it is seen, src/layers keeps the layers and every step
// back, src/paint/skin writes the folder.
//
//   const job = createJob()
//   job.open({ kn5, own, decoded, layers })   kn5: the model's bytes; own: [{ name, bytes }] the skin's pictures over the model's; decoded: [{ name, width, height, rgba }]
//                                    pictures somebody else took apart; layers: a kept paint job, to go on with it
//                                    -> { need: [{ name, width, height, blocks }] } BC7 pictures, which only the graphics card reads: open again with them decoded
//                                    -> { takes, pictures, parts, state, pieces, base }
//        parts: src/paint/parts.js's list. A LOOK in it, one material with one picture inside one part, is what takes a colour and a finish, and says here also: takes (a
//        colour can go on it), shines (a finish can), full (the brightness of its picture that counts as the full colour), whole (a colour goes on flat:
//        its picture is one that designs lie on, or black all over, which would swallow any colour; elsewhere the look's own light and dark stay), tone (the middle colour of its picture, '#rrggbb', or null)
//   job.hit(eye, dir)                what the pointer is on: { at, normal, paint, part, thing, look, piece, picture, uv, far } or null; part, thing and look are their keys
//   job.pick(eye, dir)               the layer that is seen there, or null
//   job.put({ design, lie, laid, id })   a graphic laid on the car (src/paint/sticker.js laid it): a new layer, or layer `id` again
//   job.change(ids, { finish, colour, name, shown, design, lie, laid })   of one or several; a list of values: one for each id
//   job.merge(ids, name) apart(id) flatten(id, { design, laid })   several as one row, back again, and as one picture for good
//   job.copy(ids) order(id, above) remove(ids) flat(id)            above: null is the lowest; flat: the design as it goes into the library
//   job.put({ design, spec, placement | view + hit + size, mirror, id })   a design in the body's own picture, as the first Paints did
//   job.base(colour) part(looks' keys, { colour, finish }) undo() redo()
//        base: the whole body's colour; a look of the body with a colour of its own keeps that until base is given again
//   job.pack() -> { pictures, finish, bare, sections, stickers, layers }      what src/paint/skin's save takes (a finish of null: the skin it was opened from had one there)
//   job.saved()                      what stands now is on the disk
// Every edit answers { state, stickers, pieces, twice }. stickers: [{ id, order, levels, parts, pictures } | { id, gone: true }], only those that changed, single graphics also where several are merged;
// order: a number to sort by, the lowest first; it need not be whole, and stays when another graphic comes or goes.
// pieces: [{ picture, level, x, y, w, h, data }], the squares of the DESIGNS' picture that changed, smaller copies
// and all, colour times alpha: the page writes them to the card. The body's colour and a part's are not in them: they are a number each on the page.
//
// HOW A COLOUR GETS INTO THE SKIN. All who wear a picture in one colour: the picture itself, in that colour. Several colours on one picture: on a picture designs lie on, the
// body's goes into it; the other looks, or on any other picture each coloured look, get a section that names their pieces (src/paint/skin/sections.js), with a small picture of
// their own: four points a side for one flat colour. (A colour in numbers is there too; whether the game takes a middle one as a picture's is not known, so none is written.) A finish the same: by the material where all who wear it have the one finish, else by pieces;
// and by pieces as soon as one of them has a section for its colour, so that no piece is named in two of ours: how the game joins two is not known.
//
// A GRAPHIC ON THE CAR (laid.js) is a layer of its own and in no picture of the car. A design of an earlier Paint lies in the body's picture and stays there: it is always under them.
//
// A KEPT JOB is of version 3 where graphics lie on the car, else of version 2, which a hub from before reads: its colours go by look. Version 1 kept them by picture: opened, each goes to every look that wears the picture, so it is seen and saved as it was.
//
// ONE PICTURE FOR THE LAYERS: a car whose body wears two pictures has them one below the other in the engine's one picture, so one step back is one step back.
'use strict';

const P = require('../../../src/paint/index.js'), E = require('../../../src/layers/index.js'), { isLayerFile } = require('../../../src/layers/file.js');
const { decodeImage } = require('../../../src/texture/image.js');
const { carParts } = require('../../../src/paint/parts.js'), { writable } = require('../../../src/paint/skin/sections.js'), { crc32 } = require('../../../src/texture/png.js');
const G = require('./laid.js');
const { readCar, shownPictures } = require('../world/kn5car.js'), { readDds, decodeBc } = require('../world/ddstex.js');

const MAKERS = "Maker's paint", PAINT = /MultiMap/i, SIDE = 256, KEPT = 2, NEWEST = 3, BLACK = 2;   // KEPT: how colours are kept; NEWEST: the newest kept job read here
const SMALL = { most: 1024, designs: 2048 };   // the longest side of a look's own small picture; with designs in it
const { FINISHES } = G;
const isDds = (b) => b.length > 4 && b[0] === 0x44 && b[1] === 0x44 && b[2] === 0x53 && b[3] === 0x20;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const hexOf = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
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
  let sum = 0; for (let v = 0; v < 256; v++) { sum += n[v]; if (sum >= all * 0.95) return v > BLACK ? Math.max(8, v) : 0; } return 255;   // 0: black all over
}
/** The middle colour of a picture, from some 4096 of its points: what a look is shown by where it is one of several. */
function toneOf({ rgba }) { const s = [0, 0, 0], step = 4 * Math.max(1, Math.floor(rgba.length / 4 / 4096)); let n = 0; for (let i = 0; i < rgba.length; i += step, n++) for (let c = 0; c < 3; c++) s[c] += rgba[i + c]; return hexOf(s.map((v) => v / n)); }
/** A colour put on a part keeps the part's own light and dark. The page's shader does the same sum (world/painting.js). */
function tinted({ width, height, rgba }, colour, full) {
  const c = hex(colour), out = new Uint8Array(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) { const k = full ? Math.min(1, lum(rgba[i], rgba[i + 1], rgba[i + 2]) / full) : 1; out[i] = Math.round(c[0] * k); out[i + 1] = Math.round(c[1] * k); out[i + 2] = Math.round(c[2] * k); out[i + 3] = rgba[i + 3]; }
  return { width, height, rgba: out };
}
/** As large as the painted picture is to be: each point as it was, so one flat colour stays that colour. */
function grown({ width: w, height: h, rgba }, W, H) {
  if (w === W && h === H) return rgba; const from = new Uint32Array(rgba.buffer.slice(rgba.byteOffset, rgba.byteOffset + rgba.length)), out = new Uint32Array(W * H);
  for (let y = 0; y < H; y++) { const row = Math.floor(y * h / H) * w; for (let x = 0; x < W; x++) out[y * W + x] = from[row + Math.floor(x * w / W)]; }
  return new Uint8Array(out.buffer);
}

/** No longer than `most`, and of sides a card packs (4, 8, 16 …): each point the middle of those it stands for. */
function small({ width: W, height: H, rgba }, most) {
  const side = (n) => { let s = 4; while (2 * s <= Math.min(n, most)) s *= 2; return s; }, w = side(W), h = side(H); if (w === W && h === H) return { width: W, height: H, rgba };
  const out = new Uint8Array(4 * w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.floor(x * W / w), y0 = Math.floor(y * H / h), x1 = Math.max(x0 + 1, Math.floor((x + 1) * W / w)), y1 = Math.max(y0 + 1, Math.floor((y + 1) * H / h)), n = (x1 - x0) * (y1 - y0), s = [0, 0, 0, 0];
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) for (let c = 0; c < 4; c++) s[c] += rgba[4 * (j * W + i) + c];
    for (let c = 0; c < 4; c++) out[4 * (y * w + x) + c] = Math.round(s[c] / n);
  }
  return { width: w, height: h, rgba: out };
}
/** A name of its own for each content, so a skin made from another never finds a different picture under the name it brings along. */
function nameFor({ width, height, rgba }) {
  let a = 0xdeadbeef ^ width, b = 0x41c6ce57 ^ height; for (let i = 0; i < rgba.length; i++) { a = Math.imul(a ^ rgba[i], 2654435761); b = Math.imul(b ^ rgba[i], 1597334677); }
  a ^= b >>> 15; b ^= a >>> 13; return `t180_part_${(a >>> 0).toString(16).padStart(8, '0')}${(b >>> 0).toString(16).padStart(8, '0')}.dds`;
}
const isFlat = (f) => { for (let i = 4; i < f.length; i++) if (f[i] !== f[i - 4]) return false; return true; };
// THE KEPT FILE SAYS WHICH PAINT WROTE IT where the layers' own version stands: 100 times ours, and theirs. A hub from before then says by itself that the file is from a newer version
const versionOf = (b) => new DataView(b.buffer, b.byteOffset, b.length).getUint32(8, true);
function versioned(bytes, version) {
  const b = bytes.slice(), v = new DataView(b.buffer, b.byteOffset, b.length), end = b.length - 4, right = crc32(b, 0, end) === v.getUint32(end, true); v.setUint32(8, version, true); if (right) v.setUint32(end, crc32(b, 0, end), true); return b;   // a broken file stays broken
}
function openKept(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), version = isLayerFile(b) ? versionOf(b) : 0, ours = Math.floor(version / 100);
  if (ours > NEWEST) throw new Error('This skin was painted in a newer T-180 HUB than this one. It opens once this one is updated.');
  const doc = E.open(ours ? versioned(b, version % 100) : b), d = doc.data; if (!d || d.kind !== 't180-paint') throw new Error('these layers are not of the Paint page');
  if (d.v !== 1 && d.v !== KEPT) throw new Error('This skin was painted in a newer T-180 HUB than this one. It opens once this one is updated.'); return doc;
}

function createJob() {
  let hidden = null;   // a layer that is in his hand just now: not in the picture meanwhile, and no step back
  let car = null, L = null, own = null, sheets = [], maps = [], ed = null, view = null, levels = [], kept = null, waiting = null, W = 0, H = 0;
  let shownNow = new Map();   // the graphics as the card has them: id -> { layer, order }
  let list = [], looks = new Map(), ends = [], first = null;   // the car's parts; key -> look; the last triangle of each shown piece, and whose it is; what the opened skin was saved from, or null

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
    readLooks(); let doc;
    if (q.layers) {
      doc = openKept(q.layers); const d = doc.data, dyed = d.v === 1 ? [...Object.keys(d.parts).filter((n) => d.parts[n].colour), ...(d.base ? bodyByPicture() : [])] : d.whole || [];
      if (sheets.length && (doc.width !== W || doc.height !== H)) throw new Error('the car has changed since this skin was painted: its body is laid out in another size now');
      // a part that was recoloured stands in its new colour in the skin's file: back to its one flat colour, or to the model's own picture
      for (const [name, colour] of Object.entries(d.flat || {})) { const o = own.get(name); if (o) { const f = new Uint8Array(o.rgba.length); for (let i = 0; i < f.length; i += 4) f.set(colour, i); own.set(name, { ...o, rgba: f }); put.add(name); } }
      for (const name of dyed) if (own.has(name) && !put.has(name) && !sheets.some((s) => s.name.toLowerCase() === name) && model.has(name)) { const m = pointsOf(name, model.get(name)); if (!m.need) { own.set(name, m); put.add(name); } }
      const m = doc.layers.find((l) => l.name === MAKERS && !l.visible);
      if (m) for (const s of sheets) { const px = E.pixelsOf({ ...doc, layers: [{ ...m, visible: true }] }, { x0: 0, y0: s.y, x1: s.w, y1: s.y + s.h }), o = own.get(s.name.toLowerCase()), a = grown(o, s.w, s.h); for (let i = 3; i < px.length; i += 4) px[i] = a[i]; own.set(s.name.toLowerCase(), { width: s.w, height: s.h, rgba: px, full: 0 }); put.add(s.name.toLowerCase()); }
      doc = E.createDoc({ ...doc, layers: doc.layers.filter((l) => l !== m), data: byLook(d) });
    } else doc = E.createDoc({ width: W || 1, height: H || 1, name: 'Paint', data: { kind: 't180-paint', v: KEPT, base: null, parts: {} } });
    for (const o of own.values()) { o.full = fullOf(o); o.tone = toneOf(o); }
    ed = E.createEditor(doc); kept = doc; first = q.layers ? doc : null; view = E.createView(); shownNow = new Map(); hidden = null;
    levels = sheets.map((s) => { const out = []; for (let w = s.w, h = s.h; ; w = Math.max(1, w >> 1), h = Math.max(1, h >> 1)) { out.push({ w, h, data: new Uint8Array(4 * w * h) }); if (w === 1 && h === 1) return out; } });
    return { takes: sheets.length > 0, pictures: sheets.map(({ picture, name, w, h }) => ({ picture, name, w, h })), parts: partsNow(), ...shown(),
      base: [...put].map((name) => { const o = own.get(name); return { name, width: o.width, height: o.height, rgba: o.rgba.slice() }; }) };   // the pictures the car stood in before it was painted, where the skin's file has others now
  }
  // ---- the car's parts, and who wears what ----
  const sheetOf = (name) => sheets.find((s) => s.name.toLowerCase() === name) || null, wearers = (name) => [...looks.values()].filter((l) => l.worn === name);
  function readLooks() {
    list = carParts(car); looks = new Map(); ends = []; const shown = car.meshes.filter((m) => m.visible), count = new Map(), of = new Map(), mats = new Map(car.materials.map((m) => [m.name.toLowerCase(), m]));
    for (const m of shown) count.set(m.name.toLowerCase(), (count.get(m.name.toLowerCase()) || 0) + 1);
    for (const p of list) for (const l of p.looks) {
      const worn = l.picture.toLowerCase(), slot = ((shownPictures(mats.get(l.material.toLowerCase())).find((s) => s.texture.toLowerCase() === worn && s.slot !== 'txNormal')) || { slot: 'txDiffuse' }).slot;
      looks.set(l.key, { ...l, part: p.key, body: p.body, worn: own.has(worn) ? worn : '', slot, white: !mats.get(l.material.toLowerCase()).samplers.some((s) => s.name === 'txMaps' && s.texture), named: l.pieces.every((n) => writable(n) && count.get(n.toLowerCase()) === 1) });
    }
    const all = [...looks.values()]; for (const l of all) { l.takes = !!l.worn && (l.named || wearers(l.worn).length === 1); l.shines = l.named || all.filter((q) => q.material === l.material).length === 1; for (const n of l.pieces) of.set(`${l.material}|${n}`, l); }
    let t = 0; for (const m of shown) { t += m.indices.length / 3; ends.push([t, m.name, of.get(`${car.materials[m.material].name}|${m.name}`)]); }
  }
  const partsNow = () => list.map((p) => ({ ...p, looks: p.looks.map((l) => { const q = looks.get(l.key); return { ...l, takes: q.takes, shines: q.shines, full: q.worn ? own.get(q.worn).full : 0, tone: q.worn ? own.get(q.worn).tone : null, whole: !!q.worn && (!!sheetOf(q.worn) || !own.get(q.worn).full) }; }) }));
  /** The pictures a colour can go on, each with its materials, in the order of the car's materials. */
  function worn() {
    const by = new Map(); car.materials.forEach((m, i) => { const all = shownPictures(m), one = all.find((s) => s.slot === 'txDetail') || all.find((s) => s.slot === 'txDiffuse'); if (!one || !own.has(one.texture.toLowerCase()) || !car.meshes.some((x) => x.visible && x.material === i)) return;
      const k = one.texture.toLowerCase(); if (!by.has(k)) by.set(k, []); if (!by.get(k).includes(m.name)) by.get(k).push(m.name); });
    return by;
  }
  /** Which pictures the body's one colour went on while a colour went by picture: those that take a design, else the large painted ones, else the largest. */
  function bodyByPicture() {
    const has = new Set(worn().keys()), on = new Set(sheets.map((s) => s.name.toLowerCase()).filter((n) => has.has(n))), ps = L.pictures.map((p) => ({ p, k: p.name.toLowerCase() })).filter((q) => has.has(q.k));
    if (!sheets.length) { const most = Math.max(0, ...L.pictures.filter((p) => p.paint).map((p) => p.area)); for (const { p, k } of ps) if (p.paint && p.area >= Math.max(1, most * 0.3)) on.add(k); }
    if (!on.size && ps.length) on.add(ps.sort((x, y) => y.p.area - x.p.area)[0].k); return on;
  }
  /** A kept job's colours and finishes on the looks this car has now. */
  function byLook(d) {
    let was; const all = [...looks.values()], stands = d.looks || {};
    if (d.v === 1) { const body = bodyByPicture(); was = (l) => { const p = d.parts[l.worn] || {}; return { colour: l.worn && !sheetOf(l.worn) && !fullOf(own.get(l.worn)) ? null : (body.has(l.worn) && d.base) || p.colour, finish: p.finish }; }; }
    else if (Object.keys(stands).length === all.length && all.every((l) => stands[l.key] && stands[l.key].join() === l.pieces.join())) return { kind: d.kind, v: KEPT, base: d.base, parts: d.parts };
    else {   // the pieces are told apart otherwise than when it was saved: a look takes what most of its pieces had
      const of = new Map(); for (const [key, pieces] of Object.entries(stands)) for (const n of pieces) of.set(n, key);
      was = (l) => { const votes = new Map(); for (const n of l.pieces) votes.set(of.get(n), (votes.get(of.get(n)) || 0) + 1); const key = [...votes].sort((a, b) => b[1] - a[1])[0][0] || '', p = d.parts[key] || {}; return { colour: p.colour || (key.startsWith('body|') && d.base), finish: p.finish }; };
    }
    const body = all.filter((l) => l.body && l.worn), base = d.base && body.length && body.every((l) => was(l).colour) ? d.base : null, parts = {};   // the body's colour stays one where all of the body had one
    for (const l of all) { if (!l.worn && d.v === 1) continue; const { colour, finish } = was(l), p = { ...(colour && l.worn && !(l.body && colour === base) ? { colour } : {}), ...(finish ? { finish } : {}) }; if (Object.keys(p).length) parts[l.key] = p; }
    return { kind: d.kind, v: KEPT, base, parts };
  }
  const colourOf = (data, l) => (data.parts[l.key] || {}).colour || (l.body && data.base) || null, finishOf = (data, l) => (data.parts[l.key] || {}).finish || null;
  /** The one colour a picture itself is saved in: the body's where designs lie on it, else what all who wear it have. */
  function colourIn(data, name) { const on = wearers(name), body = sheetOf(name) && on.find((l) => l.body); if (body) return colourOf(data, body); const c = colourOf(data, on[0]); return on.every((l) => colourOf(data, l) === c) ? c : null; }
  function finishIn(data, material) { const on = [...looks.values()].filter((l) => l.material === material), f = finishOf(data, on[0]); return on.every((l) => finishOf(data, l) === f) ? f : null; }

  // ---- what stands, and what of the picture changed ----
  const stateNow = () => ({ layers: ed.doc.layers.map(rowOf), base: ed.doc.data.base, parts: ed.doc.data.parts, undo: ed.at > 0, redo: ed.at < ed.steps.length - 1, dirty: ed.doc !== kept });
  const rows = new WeakMap(), isGroup = (l) => l.type === 'group' && !!l.data && !!l.data.merged, isOld = (l) => !isGroup(l) && !G.isLaid(l);
  /** A layer as the page lists it. */
  function rowOf(l) {
    let o = rows.get(l); if (o) return o; const own = G.isLaid(l), g = isGroup(l), d = l.data, flat = own ? G.designOf(l) : g ? (d.lie ? flatDesign(l) : null) : oldDesign(l);
    o = { id: l.id, kind: own ? 'sticker' : g ? 'group' : 'old', name: l.name, design: flat, lie: own || g ? d.lie : null, frame: own || g ? d.frame : null, finish: own ? d.design.finish : null, shown: l.visible, layers: g ? l.layers.map(rowOf) : null, keep: flat ? { ok: true, why: '' } : { ok: false, why: g ? d.why : G.WHY.old }, visible: l.visible, opacity: l.opacity, data: own || g ? null : d };
    rows.set(l, o); return o;
  }
  /** The flat design of several merged: how each lies in it is in its own data. */
  const flatDesign = (l) => ({ kind: 'group', name: l.name, w: l.data.w, h: l.data.h, finish: null, layers: l.layers.filter((c) => c.data.in).map((c) => ({ ...c.data.in, design: isGroup(c) ? flatDesign(c) : G.designOf(c) })) });
  function oldDesign(l) { const d = l.data; if (!d || !d.placement || d.kind === 'brush') return null; const { w, h } = d.placement; try { return G.designChecked({ kind: d.kind, name: l.name, design: d.design, text: d.text, colour: d.colour, src: d.src, w, h, finish: null }); } catch { return null; } }

  /** The graphics that are seen, the lowest first. */
  function laidNow(inHand = false) { const out = [], go = (ls) => { for (const l of ls) { if (!l.visible || (!inHand && hidden && hidden.has(l.id))) continue; if (isGroup(l)) go(l.layers); else if (G.isLaid(l)) out.push(l); } }; go(ed.doc.layers); return out; }
  /** Numbers to sort them by: those they had where these are still in order, so that one more or less changes no other. */
  function numbered(now) {
    const had = now.map((l) => (shownNow.has(l.id) ? shownNow.get(l.id).order : null)), best = [], from = []; let end = -1;   // the longest run that is in order already
    had.forEach((v, i) => { if (v === null) return; best[i] = 1; from[i] = -1; for (let j = 0; j < i; j++) if (had[j] !== null && had[j] < v && best[j] + 1 > best[i]) { best[i] = best[j] + 1; from[i] = j; } if (end < 0 || best[i] > best[end]) end = i; });
    const stays = new Set(); for (let i = end; i >= 0; i = from[i]) stays.add(i); const out = had.map((v, i) => (stays.has(i) ? v : null));
    for (let i = 0; i < out.length; i++) { if (out[i] !== null) continue; let j = i; while (j < out.length && out[j] === null) j++; const lo = i ? out[i - 1] : null, hi = j < out.length ? out[j] : null, n = j - i;
      if (lo !== null && hi !== null && (hi - lo) / (n + 1) < 1e-6) return now.map((_, k) => k + 1);   // no room left between two: all anew
      for (let k = 0; k < n; k++) out[i + k] = lo === null ? (hi === null ? k + 1 : hi - n + k) : hi === null ? lo + k + 1 : lo + (hi - lo) * (k + 1) / (n + 1); }
    return out;
  }
  const sameDress = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);   // the engine hands on a copy of a layer's data when anything in it changes
  function changedStickers() {
    const now = laidNow(), order = numbered(now), next = new Map(), out = [];
    now.forEach((l, i) => { const was = shownNow.get(l.id); next.set(l.id, { layer: l, order: order[i] }); if (was && was.order === order[i] && was.layer.bytes === l.bytes && sameDress(was.layer.data.parts, l.data.parts)) return;
      out.push({ id: l.id, order: order[i], levels: G.levelsOf(l), parts: G.partsOf(l).map(({ ink: _i, ...p }) => ({ ...p, positions: p.positions.slice(), normals: p.normals.slice(), uvs: p.uvs.slice(), indices: p.indices.slice() })), pictures: Object.fromEntries(Object.entries(G.picturesOf(l)).map(([k, p]) => [k, { ...p, rgba: p.rgba.slice() }])) }); });
    for (const id of shownNow.keys()) if (!next.has(id)) out.push({ id, gone: true }); shownNow = next; return out;
  }
  function shown(more) {
    const pieces = []; if (sheets.length) { let d = ed.doc; if (hidden) for (const l of ed.doc.layers) if (hidden.has(l.id) && isOld(l)) d = E.change(d, l.id, { visible: false }); const v = view.update(d); for (const r of v.dirty) sheets.forEach((s, k) => piece(pieces, k, r, v.rgba)); }
    return { state: stateNow(), stickers: changedStickers(), pieces, ...more };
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
  function hit(eye, dir) { const h = P.hitOf(L, eye, dir); if (!h) return null; let a = 0, b = ends.length - 1; while (a < b) { const m = (a + b) >> 1; if (h.triangle < ends[m][0]) b = m; else a = m + 1; } const [, piece, l] = ends[a]; return { ...h, paint: h.paint && !!maps[h.picture], part: l.part, thing: l.thing, look: l.key, piece }; }
  function pick(eye, dir) {
    const h = hit(eye, dir); if (!h || !h.paint) return null; const s = sheets.find((q) => q.picture === h.picture), fr = (v, n) => Math.min(n - 1, Math.floor((v - Math.floor(v)) * n)), x = fr(h.uv[0], s.w), y = s.y + fr(h.uv[1], s.h), r = { x0: x, y0: y, x1: x + 1, y1: y + 1 };
    for (let i = ed.doc.layers.length - 1; i >= 0; i--) { const l = ed.doc.layers[i], d = l.data; if (!l.visible || !isOld(l)) continue;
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
  const ids = (x) => { const all = [...new Set([].concat(x))]; if (!all.length) throw new Error('nothing is chosen'); return all; }, step = (name, fn, key) => { hidden = null; if (key) ed.joined(key, fn, name); else ed.edit(name, fn); };
  /** A graphic with the triangles, and the place, it was laid to now; of several merged each one with its own. */
  function relaid(d, l, { design, lie, laid }) {
    if (G.isLaid(l)) { const own = G.designOf(l), q = G.checked({ design: { ...own, ...design }, lie: { ...l.data.lie, ...lie }, laid }), keep = l.data.in ? { in: l.data.in } : {}; return E.change(d, l.id, G.layerFrom(q.design, q.lie, dressedParts(q), keep)); }
    if (!isGroup(l)) throw new Error('This was painted into the car by an earlier version and stays where it is.'); if (!l.data.lie) throw new Error(l.data.why);
    const q = G.checked({ design: flatDesign(l), lie: { ...l.data.lie, ...lie }, laid }); if (q.laid.parts.some((p) => !p.layer.length)) throw new Error('a merged graphic was laid without saying which of its layers each part is'); return spread(d, l, q.lie, q.laid);
  }
  const dressedParts = (q) => ({ ...q.laid, parts: q.laid.parts.map((p) => ({ ...p, finish: q.design.finish })) });
  function spread(d, l, lie, laid) {
    d = E.change(d, l.id, { data: { ...l.data, lie, frame: laid.frame || G.frameOf(L, lie, l.data.w, l.data.h) } });
    l.layers.forEach((c, i) => { const parts = laid.parts.filter((p) => p.layer[0] === i).map((p) => ({ ...p, layer: p.layer.slice(1) })), at = G.lieOf(L, lie, c.data.in, parts);
      if (isGroup(c)) d = spread(d, c, at, { ...laid, parts, frame: null }); else { const flat = G.designOf(c), q = { design: flat, laid: { ...laid, parts, frame: G.frameOf(L, at, flat.w, flat.h) } }; d = E.change(d, c.id, G.layerFrom(G.designChecked(q.design), at, dressedParts(q), { in: c.data.in })); } });
    return d;
  }
  function laidOn({ design, lie, laid, id = null, key = null, name }) {
    if (id) return change(id, { design, lie, laid, ...(name ? { name } : {}) }, key);
    if (design && design.kind === 'group') return putGroup({ design, lie, laid, name, key });
    const q = G.checked({ design, lie, laid }); if (!q.laid.parts.length) return shown({ id: null, area: 0, twice: 0 });   // nothing of it on the body: no layer, and no step back
    let mine; step(name || q.design.name || 'Graphic', (d) => { mine = `L${d.next}`; return E.add(d, { type: 'own', name: name || q.design.name || 'Graphic', ...G.layerFrom(q.design, q.lie, dressedParts(q)) }); }, key); return shown({ id: mine, area: 1, twice: q.laid.twice });
  }
  /** A merged design from the library, or a copy of one, laid as a whole: it comes as the layers it is made of. */
  function putGroup({ design, lie, laid, name, key }) {
    const q = G.checked({ design, lie, laid }); if (!q.laid.parts.length) return shown({ id: null, area: 0, twice: 0 }); if (q.laid.parts.some((p) => !p.layer.length)) throw new Error('a merged graphic was laid without saying which of its layers each part is');
    const none = { parts: [], pictures: {}, off: 0, worst: 0, twice: 0 }, specOf = (g, at) => ({ type: 'group', id: 'L1', name: g.name || 'Merged', data: { merged: 1, lie: q.lie, frame: null, why: '', w: g.w, h: g.h, ...(at ? { in: at } : {}) },
      layers: g.layers.map(({ design: c, ...pl }) => (c.kind === 'group' ? specOf(c, pl) : { type: 'own', name: c.name || 'Graphic', ...G.layerFrom(c, q.lie, none, { in: pl }), bytes: c.src ? { src: new TextEncoder().encode(c.src) } : {} })) });
    let mine; step(name || q.design.name || 'Graphic', (d) => { mine = `L${d.next}`; const n = E.add(d, specOf({ ...q.design, name: name || q.design.name })); return spread(n, E.layerOf(n, mine), q.lie, q.laid); }, key); return shown({ id: mine, area: 1, twice: q.laid.twice });
  }
  /** One value of a graphic, or of each in a merged one. */
  function dress(d, l, v) {
    if (isGroup(l)) { for (const c of l.layers) d = dress(d, E.layerOf(d, c.id), v); return d; }
    return G.isLaid(l) ? E.change(d, l.id, { data: G.dressed(l.data, v) }) : d;
  }
  function changed1(d, id, v) {
    let l = E.layerOf(d, id); if (v.laid) d = relaid(d, l, v); else if (v.text !== undefined || v.lie || (v.design && typeof v.design === 'object')) throw new Error('a graphic of another shape or place has to be laid again');
    const plain = {}; for (const k of ['name', 'opacity', 'visible']) if (v[k] !== undefined) plain[k] = v[k]; if (v.shown !== undefined) plain.visible = v.shown; if (isOld(l) && v.data !== undefined) plain.data = v.data; if (Object.keys(plain).length) d = E.change(d, id, plain);
    if (v.finish !== undefined || v.colour !== undefined) { l = E.layerOf(d, id); if (isOld(l)) throw new Error('This was painted into the car by an earlier version: it has no colour or finish of its own.'); d = dress(d, l, { finish: v.finish, colour: v.colour }); }
    return d;
  }
  /** Several as one row. Each keeps its own finish, its place and its triangles; where they have a flat shape together, that is worked out here. */
  function merge(which, name = 'Merged') {
    const all = ids(which); if (all.length < 2) throw new Error('Choose two or more to merge.'); let mine;
    step('Merge', (d) => {
      const f = all.map((id) => E.find(d, id)); if (f.some((q) => isOld(q.layer))) throw new Error('One of these was painted into the car by an earlier version. It cannot be merged.'); if (f.some((q) => q.group)) throw new Error('One of these is in a merged graphic already. Take that apart first.');
      mine = `L${d.next}`; const low = d.layers.filter((l) => all.includes(l.id)), flat = G.flatOf(L, low.map((l) => ({ lie: l.data.lie, why: l.data.why, w: isGroup(l) ? l.data.w : l.data.design.w, h: isGroup(l) ? l.data.h : l.data.design.h })));
      low.forEach((l, i) => { const { in: _in, ...data } = l.data; d = E.change(d, l.id, { data: flat.lie ? { ...data, in: flat.at[i] } : data }); });
      return E.group(d, all, { name, data: { merged: 1, lie: flat.lie || null, frame: flat.lie ? G.frameOf(L, flat.lie, flat.w, flat.h) : null, why: flat.why || '', w: flat.w || 0, h: flat.h || 0 } });
    }); return shown({ id: mine });
  }
  function apart(id) {
    let back = []; step('Take apart', (d) => { const g = E.layerOf(d, id); if (!isGroup(g)) throw new Error('This is one graphic. There is nothing to take apart.'); back = g.layers.map((l) => l.id);
      for (const l of g.layers) { const { in: _in, ...data } = l.data; d = E.change(d, l.id, { data, ...(g.visible ? {} : { visible: false }) }); } return E.ungroup(d, id); }); return shown({ ids: back });
  }
  /** A merged one as one picture, for good. */
  function flatten(id, { design, laid, lie }) {
    let mine; step('Flatten', (d) => { const g = E.layerOf(d, id); if (!isGroup(g)) throw new Error('This is one graphic already.'); if (!g.data.lie) throw new Error(g.data.why); if (E.find(d, id).group) throw new Error('This is in a merged graphic. Take that apart first.');
      const q = G.checked({ design, lie: { ...g.data.lie, ...lie }, laid }); if (q.design.kind === 'group') throw new Error('a flattened graphic is one picture'); if (!q.laid.parts.length) throw new Error('nothing of the flattened graphic lies on the body'); mine = `L${d.next}`;
      return E.remove(E.add(d, { type: 'own', name: g.name, visible: g.visible, ...G.layerFrom(q.design, q.lie, dressedParts(q)) }, { above: id }), id); }); return shown({ id: mine });
  }
  function copy(which) { const back = []; step('Copy', (d) => { for (const id of ids(which)) { if (isOld(E.layerOf(d, id))) throw new Error('This was painted into the car by an earlier version. Take the graphic anew from the list.'); back.push(`L${d.next}`); d = E.duplicate(d, id); } return d; }); return shown({ ids: back, id: back[0] }); }
  /** The design of a graphic as it goes into the library: flat, with its stretch in its size, and never its place or bend. */
  function flat(id) {
    const o = rowOf(E.layerOf(ed.doc, id)); if (!o.keep.ok) throw new Error(o.keep.why); const l = o.lie, d = { ...o.design, name: o.name }; if (!l || (l.sx === 1 && l.sy === 1)) return d; const w = d.w * Math.abs(l.sx), h = d.h * Math.abs(l.sy), flip = l.sx * l.sy < 0;
    if (d.kind !== 'group' && !flip) return { ...d, w, h }; return { kind: 'group', name: o.name, w, h, finish: null, layers: [{ x: 0, y: 0, turn: 0, sx: Math.abs(l.sx), sy: Math.abs(l.sy), mirror: flip, design: d }] };
  }
  function put(q) { return q.laid ? laidOn(q) : painted(q); }
  function painted({ design, spec, name = 'Design', placement, view: eye, hit: at, w, h, turn = 0, flat = false, reach, mirror = false, reads = false, id = null, onto = null, key = null }) {
    if (!sheets.length) throw new Error('this car has no layout for a design');
    const p = placement || P.place(L, eye, at, { w, h, turn, flat, ...(reach ? { reach } : {}) }), data = { ...spec, placement: p, mirror, reads }; let twice = 0, area = 0, sides = 1, mine = id || onto;
    const step = (doc) => { let d = doc; if (!mine) { mine = `L${d.next}`; d = E.add(d, { type: 'pixels', name }); } const g = laid(d, mine, { design, placement: p, mirror, reads }, data, !!onto); twice = g.twice; area = g.area; sides = g.sides; if (!(area > 0) && !id) { mine = onto; return doc; } return g.doc; };   // nothing of it on the paint: no layer, and no step back
    hidden = null; if (key) ed.joined(key, step, name); else ed.edit(name, step);
    return shown({ id: mine, twice, area, sides });
  }
  const PLACES = { moved: (p, a) => P.moved(L, p, a.view, a.hit), sized: (p, a) => P.sized(p, a.w, a.h), turned: (p, a) => P.turned(p, a.by), flat: (p, a) => P.place(L, a.view, a.hit, { w: p.w, h: p.h, flat: a.flat }) };
  /** The same design somewhere else: its placement alone. */
  function placed(p, how, ask) { if (!PLACES[how]) throw new Error(`a design is not ${how}`); return PLACES[how](p, ask); }
  function change(which, values, key) { const all = ids(which); if (Array.isArray(values) && values.length !== all.length) throw new Error('not one value for each graphic'); step('Change', (d) => all.reduce((q, id, i) => changed1(q, id, Array.isArray(values) ? values[i] : values), d), key); return shown({ id: all[0] }); }
  /** What an earlier Paint put into the body's picture stays under every graphic: it is so on the car, and the list says it. */
  function order(id, above = null) {
    step('Order', (d) => { const f = E.find(d, id), olds = d.layers.filter(isOld); if (above !== null && E.find(d, above).group !== f.group) throw new Error('A graphic stays in the merged one it belongs to. Take that apart first.');
      if (f.group) return above === null ? E.moveTo(d, id, { into: f.group.id, index: 0 }) : E.moveTo(d, id, { above }); const old = isOld(f.layer);
      if (old && above !== null && !isOld(E.layerOf(d, above))) above = olds.at(-1).id; if (!old && olds.length && (above === null || isOld(E.layerOf(d, above)))) above = olds.at(-1).id; return above === null ? E.moveTo(d, id, { index: 0 }) : E.moveTo(d, id, { above }); }); return shown();
  }
  function remove(which) { step('Remove', (d) => { for (const id of ids(which)) { let f = E.find(d, id); while (f.group && f.group.layers.length === 1) f = E.find(d, f.group.id); d = E.remove(d, f.layer.id); } return d; }); return shown(); }
  const setData = (fn, key) => { const step = (d) => E.createDoc({ ...d, data: fn(d.data) }); if (key) ed.joined(key, step); else ed.edit('Colour', step); return shown(); };
  /** The whole body in one colour: what a look of it had of its own goes in the same step. */
  const base = (colour, key) => setData((d) => { const parts = { ...d.parts }; for (const l of looks.values()) if (l.body && parts[l.key]) { const { colour: _c, ...p } = parts[l.key]; if (Object.keys(p).length) parts[l.key] = p; else delete parts[l.key]; } return { ...d, base: colour, parts }; }, key);
  function part(keys, { colour, finish }, key) {
    if (finish != null && !FINISHES.includes(finish)) throw new Error(`no finish ${finish}`); if (colour != null) hex(colour);
    const on = [].concat(keys).map((k) => looks.get(k) || (() => { throw new Error(`the car has no part ${k}`); })()); if (colour != null && !on.some((l) => l.takes)) throw new Error('This part takes no colour: its maker gave it no picture.');
    return setData((d) => { const parts = { ...d.parts }; for (const l of on) { const p = { ...d.parts[l.key], ...(colour !== undefined && l.takes ? { colour } : {}), ...(finish !== undefined && l.shines ? { finish } : {}) }; if (p.colour == null) delete p.colour; if (p.finish == null) delete p.finish; if (Object.keys(p).length) parts[l.key] = p; else delete parts[l.key]; } return { ...d, parts }; }, key);
  }

  // ---- the skin ----
  const designsOn = (doc, s) => { const over = E.pixelsOf(doc, { x0: 0, y0: s.y, x1: s.w, y1: s.y + s.h }); for (let i = 3; i < over.length; i += 4) if (over[i]) return over; return null; };
  /** A body's picture with a colour on it, or none, and the designs over that. The alpha stays: it is the game's mask for the shine. */
  function composed(o, s, colour, over) {
    const out = grown(o, s.w, s.h).slice(), f = colour && hex(colour);
    for (let i = 0; i < out.length; i += 4) { if (f) { out[i] = f[0]; out[i + 1] = f[1]; out[i + 2] = f[2]; } const a = over ? over[i + 3] / 255 : 0; if (a) for (let k = 0; k < 3; k++) out[i + k] = Math.round(over[i + k] * a + out[i + k] * (1 - a)); }
    return { width: s.w, height: s.h, rgba: out };
  }
  function pack() {
    const doc = ed.doc, data = doc.data, pictures = [], finish = {}, put = new Map(), by = worn(), say = (l, more) => put.set(l, { pieces: l.pieces, slot: l.slot, colour: null, picture: null, finish: null, white: l.white, ...put.get(l), ...more });
    for (const k of by.keys()) {
      const o = own.get(k), s = sheetOf(k), c = colourIn(data, k), name = L.pictures.find((q) => q.name.toLowerCase() === k).name, over = s && designsOn(doc, s);
      // the skin it was opened from has this picture in another dress, which would come along: then it is written even as the maker had it
      const back = !c && !over && first && (colourIn(first.data, k) || (s && designsOn(first, s)));
      if (c || over || back) pictures.push({ name, ...(s ? composed(o, s, c, over) : c ? tinted(o, c, o.full) : { width: o.width, height: o.height, rgba: o.rgba }) });
      for (const l of wearers(k)) {
        const q = colourOf(data, l); if (q === c) continue;
        const p = s ? composed(o, s, q, over) : tinted(o, q, o.full), own1 = small(p, isFlat(p.rgba) ? 4 : over ? SMALL.designs : SMALL.most), file = nameFor(own1); if (!pictures.some((z) => z.name === file)) pictures.push({ name: file, ...own1 }); say(l, { picture: file });
      }
    }
    for (const m of new Set([...[...by.values()].flat(), ...[...looks.values()].map((l) => l.material)])) {
      const f = [...put.keys()].some((l) => l.material === m) ? null : finishIn(data, m); if (f) finish[m] = f; else { if (first && finishIn(first.data, m)) finish[m] = null; for (const l of looks.values()) if (l.material === m && finishOf(data, l)) say(l, { finish: finishOf(data, l) }); }
    }
    return { pictures, finish, bare: [...new Set([...looks.values()].filter((l) => l.white).map((l) => l.material))], sections: { put: [...looks.values()].filter((l) => put.has(l)).map((l) => put.get(l)), off: first ? [...looks.values()].flatMap((l) => l.pieces) : [] }, stickers: graphics(), layers: kept_() };
  }
  /** The graphics as the skin's model takes them; [] where the skin it was opened from may have had some; else nothing is said, and what that skin has comes along. */
  function graphics() {
    const on = laidNow(true); if (on.length && !car.dummies.some((d) => /(^|\/)WHEEL_LF$/.test(d.path))) throw new Error('Graphics cannot be saved on this car: its model has no left front wheel to hang them by.');
    return on.length || first ? on.map((l) => ({ levels: G.levelsOf(l), parts: G.partsOf(l), pictures: G.picturesOf(l) })) : undefined;
  }
  function kept_() { const b = E.save(whole()); return versioned(b, 100 * (ed.doc.layers.some((l) => !isOld(l)) ? NEWEST : KEPT) + versionOf(b)); }
  /** The picture as it is kept: the maker's paint goes along, hidden, so that the skin opens again though the one it was made from is gone. */
  function whole() {
    const doc = ed.doc; let d = doc; const flat = {}, dyed = [...worn().keys()].filter((k) => !sheetOf(k) && colourIn(doc.data, k));   // dyed: the pictures the skin's file has in another colour
    for (const name of dyed) { const f = own.get(name).rgba; if (isFlat(f)) flat[name] = [...f.subarray(0, 4)]; }
    if (sheets.length) { const id = `L${d.next}`; d = E.add(d, { type: 'pixels', name: MAKERS, visible: false }, { index: 0 });
      for (const s of sheets) { const px = grown(own.get(s.name.toLowerCase()), s.w, s.h).slice(); for (let i = 3; i < px.length; i += 4) px[i] = 255; d = E.setPixels(d, id, px, { rect: { x0: 0, y0: s.y, x1: s.w, y1: s.y + s.h } }); } }
    return E.createDoc({ ...d, data: { ...d.data, flat, whole: dyed, looks: Object.fromEntries([...looks.values()].map((l) => [l.key, l.pieces])) } });
  }
  /** What the pointer is on, and with `lie` { w, h, turn } where a design lies there flat on its panel. */
  function aim(eye, dir, { view: v, lie } = {}) { const h = hit(eye, dir); return { hit: h, placement: h && h.paint && lie ? P.place(L, v, h, { ...lie, flat: true }) : null }; }
  const lift = (which) => { hidden = which === null || which === undefined ? null : new Set([].concat(which)); return shown(); };
  /** Everything again, for a card that has nothing of it yet. */
  function all() { view = E.createView(); for (const l of levels) for (const q of l) q.data.fill(0); hidden = null; shownNow = new Map(); return shown(); }
  return { open, hit, aim, lift, all, pick, put, placed, change, merge, apart, flatten, copy, flat, order, remove, base, part, undo: () => { hidden = null; ed.undo(); return shown(); }, redo: () => { hidden = null; ed.redo(); return shown(); }, pack, saved: () => { kept = ed.doc; return { state: stateNow(), stickers: [], pieces: [] }; }, state: stateNow };
}

module.exports = { createJob, FINISHES, tinted, fullOf, SIDE };
