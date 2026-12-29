// layers.test.js: node --test test/layers.test.js: the layer engine, src/layers (LAYERS_DIR: a copy of it, for the mutation run).
//
// WHAT THIS HOLDS, and what would show it wrong:
//   · ONLY WHAT CHANGED IS MADE ANEW, and it is the same as making it all: after each of many random edits the view's bytes are those
//     of the picture made from the ground up. A rect told too small, or a kept part used too long, differs somewhere.
//   · UNDO GIVES BACK EVERYTHING: every state on the way back, and forward again, has the bytes it had.
//   · A SAVED FILE OPENS THE SAME, today's file too (kept in this test); a broken or newer one is refused with its reason.
//   · THE BLENDS are the W3C's formulas, against values worked out by hand from the text.
//   · A PICTURE THAT REPEATS has no edge: painting, blurring and placing across it is the same as away from it.
//   · A KEPT TEXTURE goes through as one layer without one byte changed.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sameThing, otherThing } = require('./same.js');
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const DIR = process.env.LAYERS_DIR || path.join(__dirname, '..', 'src', 'layers');
const L = require(DIR), T = require(path.join(DIR, '..', 'texmaker')), { crc32 } = require(path.join(DIR, '..', 'texture', 'png.js'));

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex').slice(0, 16);
const same = (a, b, what) => { if (Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.length), Buffer.from(b.buffer, b.byteOffset, b.length))) { let n = 0, at = -1; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { n++; if (at < 0) at = i; } assert.fail(`${what}: ${n} bytes differ, the first at ${at} (${a[at]}, ${b[at]})`); } };
const near = (a, b, by, what) => { assert.equal(a.length, b.length, what); for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > by) assert.fail(`${what}: byte ${i} is ${a[i]}, not ${b[i]} (±${by})`); };
const px = (doc, x, y) => [...L.pixelsOf(doc, { x0: x, y0: y, x1: x + 1, y1: y + 1 })];
const refused = (fn, code, what) => assert.throws(fn, (e) => (assert.equal(e.name, 'LayerError', `${what}: ${e.stack}`), assert.equal(e.code, code, `${what}: ${e.message}`), true), what);
function dice(seed) { let s = seed >>> 0; const r = () => { s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; let h = s; h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }; r.int = (a, b) => a + Math.floor(r() * (b - a + 1)); r.of = (list) => list[r.int(0, list.length - 1)]; return r; }
const noise = (w, h, seed) => { const r = dice(seed), b = new Uint8Array(w * h * 4); for (let i = 0; i < b.length; i++) b[i] = r.int(0, 255); return b; };
/** A font of two letters: "A" a square, "o" a round (curved) one with a hole. Written as a .ttf, table by table. */
function font() {
  const u16 = (...v) => v.flatMap((x) => [(x >> 8) & 255, x & 255]), u32 = (...v) => v.flatMap((x) => [(x >>> 24) & 255, (x >>> 16) & 255, (x >>> 8) & 255, x & 255]);
  const glyph = (contours) => { const ends = []; let n = 0; const all = contours.flat(); for (const c of contours) ends.push((n += c.length) - 1); let x = 0, y = 0; const fl = [], xs = [], ys = []; for (const p of all) { fl.push(p[2]); xs.push(...u16(p[0] - x)); ys.push(...u16(p[1] - y)); [x, y] = p; } const b = [...u16(contours.length, 0, 0, 1000, 1000), ...u16(...ends), ...u16(0), ...fl, ...xs, ...ys]; while (b.length % 4) b.push(0); return b; };
  const A = glyph([[[100, 0, 1], [100, 700, 1], [800, 700, 1], [800, 0, 1]]]);
  const ring = (r, turn) => { const p = [[r, 0, 1], [r, r, 0], [0, r, 1], [-r, r, 0], [-r, 0, 1], [-r, -r, 0], [0, -r, 1], [r, -r, 0]].map(([x, y, on]) => [x + 450, y + 350, on]); return turn ? p.reverse() : p; };
  const o = glyph([ring(350, false), ring(150, true)]);
  const tables = { cmap: [...u16(0, 1, 3, 1), ...u32(12), ...u16(4, 40, 0, 6, 0, 0, 0), ...u16(65, 111, 0xffff), ...u16(0), ...u16(65, 111, 0xffff), ...u16((1 - 65) & 0xffff, (2 - 111) & 0xffff, 1), ...u16(0, 0, 0)],
    glyf: [...A, ...o], head: [...u32(0x10000, 0, 0, 0x5f0f3cf5), ...u16(0, 1000), ...new Array(16).fill(0), ...u16(0, 0, 1000, 1000, 0, 8, 2, 1, 0)], hhea: [...u32(0x10000), ...u16(800, -200, 0, 900), ...new Array(22).fill(0), ...u16(3)],
    hmtx: u16(500, 0, 900, 0, 900, 0), loca: u32(0, 0, A.length, A.length + o.length), maxp: [...u32(0x10000), ...u16(3)] };
  const names = Object.keys(tables), dir = [], body = []; let at = 12 + names.length * 16;
  for (const n of names) { const b = tables[n].slice(); while (b.length % 4) b.push(0); dir.push(...[...n].map((c) => c.charCodeAt(0)), ...u32(0, at, tables[n].length)); body.push(...b); at += b.length; }
  return new Uint8Array([...u32(0x10000), ...u16(names.length, 0, 0, 0), ...dir, ...body]);
}
const FONT = L.readFont(font(), 'Two letters');
const text = (s, o = {}) => ({ type: 'text', text: s, font: L.lettersFor(s, FONT), ...o });
const STRIPES = { texmaker: 1, name: 'S', base: '#203040', layers: [{ type: 'stripes', count: 3, colour: '#ff8000', amount: 0.7 }] };
const GRADIENT = { texmaker: 1, name: 'G', layers: [{ type: 'gradient', mode: 'smooth', amount: 0.6, stops: [{ at: 0, colour: '#ff0000' }, { at: 0.6, colour: '#0040ff80' }] }] };

/** A picture of few colours, small steps and noise by turns: every way the file packs pixels. */
function drawing(w, h) { const b = noise(w, h, 5), few = [[200, 30, 10, 255], [13, 77, 201, 255], [250, 240, 9, 90]]; for (let i = 0; i < w * h; i++) { const y = Math.floor(i / w) % 3; if (y === 0) b.set(few[(i * 7) % 5 % 3], i * 4); if (y === 1) b.set([i % w, 40 + (i % w) * 3, 90 + ((i % w) >> 1), 255], i * 4); } return b; }
/** One of everything, small: the picture the file tests use. */
function everything(wrap = true) {
  const ed = L.createEditor(L.createDoc({ width: 300, height: 270, wrap, name: 'One of each', data: { car: 1, parts: ['a'] } }));
  ed.add({ type: 'made', texture: STRIPES }); ed.add({ type: 'fill', colour: '#3060ff80', blend: 'overlay' });
  ed.add({ type: 'shape', shape: 'star', w: 120, h: 90, stroke: { colour: '#000000', width: 3 }, place: { x: 290, y: 40, angle: 20, skew: 0.3 } });
  ed.add({ type: 'picture', picture: { width: 40, height: 30, rgba: drawing(40, 30) }, place: { x: 80, y: 90, scaleX: 1.7, scaleY: 0.4, angle: -33 }, opacity: 0.8 });
  ed.add(text('Ao\nA', { size: 60, colour: '#ffee00', stroke: { colour: '#102030', width: 4 }, place: { x: 150, y: 150, angle: 8 }, data: { note: 'é ✓' } }));
  ed.add({ type: 'pixels', blend: 'soft-light' }); const s = ed.stroke('L6', { size: 30, hardness: 0.3, colour: '#35f761', opacity: 0.7 }); s.to(20, 260); s.to(200, 200, 0.5); s.to(310, 20); s.end();
  ed.selectShape({ shape: 'ellipse', w: 150, h: 120, place: { x: 150, y: 130 } }); ed.feather(6); ed.addMask('L5', 'selection'); ed.selectNone();
  ed.group(['L3', 'L4'], { name: 'Two' }); ed.add({ type: 'adjust', adjust: 'blur', size: 2 }, { into: 'L7' }); ed.add({ type: 'adjust', adjust: 'hue', hue: 30, saturation: -20 }); ed.add({ type: 'adjust', adjust: 'levels', gamma: 1.3, black: 10, opacity: 0.5 });
  return ed;
}

// ── blends ──
test('blend: each mode gives the value the written formula gives', () => {
  // backdrop 0.2, 0.6, 0.8 (51, 153, 204) and source 0.6, 0.2, 0.4 (153, 51, 102), both opaque; worked out by hand from the text
  const want = { normal: [153, 51, 102], multiply: [30.6, 30.6, 81.6], screen: [173.4, 173.4, 224.4], overlay: [61.2, 91.8, 193.8], darken: [51, 51, 102], lighten: [153, 153, 204],
    'color-dodge': [127.5, 191.25, 255], 'color-burn': [0, 0, 127.5], 'hard-light': [91.8, 61.2, 163.2], 'soft-light': [63.65, 116.28, 195.84], difference: [102, 102, 102], exclusion: [142.8, 142.8, 142.8], add: [204, 204, 255],
    // the four whole-colour modes: Lum(b) 0.502, Sat(b) 0.6; Lum(s) 0.342, Sat(s) 0.4
    hue: [226.7, 73.7, 150.2], saturation: [76.67, 144.67, 178.67], color: [193.8, 91.8, 142.8], luminosity: [10.2, 112.2, 163.2] };
  assert.deepEqual(L.BLENDS.slice().sort(), Object.keys(want).sort());
  for (const mode of L.BLENDS) { const d = L.add(L.add(L.createDoc({ width: 1, height: 1 }), { type: 'fill', colour: '#3399cc' }), { type: 'fill', colour: '#993366', blend: mode }); near(px(d, 0, 0).slice(0, 3), want[mode], 0.6, mode); }
});
test('blend: a colour that would leave the range is drawn back towards its own grey', () => {
  // red (Lum 0.3) lifted to the light of a middle grey (0.502): 1.202, 0.202, 0.202, drawn back by 0.498 / 0.7
  near(px(L.add(L.add(L.createDoc({ width: 1, height: 1 }), { type: 'fill', colour: '#ff0000' }), { type: 'fill', colour: '#808080', blend: 'luminosity' }), 0, 0).slice(0, 3), [255, 73.6, 73.6], 0.6, 'luminosity');
});
test('blend: dodge and burn at the ends take the formula\'s own order', () => {
  const at = (b, s, blend) => px(L.add(L.add(L.createDoc({ width: 1, height: 1 }), { type: 'fill', colour: b }), { type: 'fill', colour: s, blend }), 0, 0)[0];
  assert.deepEqual([at('#000000', '#ffffff', 'color-dodge'), at('#010101', '#ffffff', 'color-dodge'), at('#ffffff', '#000000', 'color-burn'), at('#fefefe', '#000000', 'color-burn')], [0, 255, 255, 0]);
});
test('blend: half clear over half clear weighs colour and alpha as section 5 and 6 say', () => {
  const d = (blend) => px(L.add(L.add(L.createDoc({ width: 1, height: 1 }), { type: 'fill', colour: '#ff000080' }), { type: 'fill', colour: '#0000ff80', blend }), 0, 0), a = 128 / 255, ao = a + a - a * a;
  near(d('normal'), [((a * (1 - a)) / ao) * 255, 0, (a / ao) * 255, ao * 255], 0.6, 'normal');
  near(d('multiply'), [((a * (1 - a)) / ao) * 255, 0, ((a * (1 - a)) / ao) * 255, ao * 255], 0.6, 'multiply');
});
test('groups: one that lets through looks as if it were not there; any other blend is made alone first', () => {
  const ed = L.createEditor(L.createDoc({ width: 8, height: 8 })); ed.add({ type: 'fill', colour: '#808080' }); ed.add({ type: 'fill', colour: '#ff4000', blend: 'multiply' }); ed.add({ type: 'adjust', adjust: 'hue', hue: 90 });
  const flat = px(ed.doc, 0, 0); ed.group(['L2', 'L3']); assert.deepEqual(px(ed.doc, 0, 0), flat);
  ed.change('L4', { blend: 'normal' }); assert.notDeepEqual(px(ed.doc, 0, 0), flat);
  ed.change('L4', { blend: 'through', opacity: 0 }); assert.deepEqual(px(ed.doc, 0, 0), [128, 128, 128, 255]);
  ed.ungroup('L4'); assert.deepEqual(ed.doc.layers.map((l) => l.id), ['L1', 'L2', 'L3']);
});

// ── the part that changed, undo, the file: over many random edits ──
function randomEdit(ed, r) {
  const { width: W, height: H } = ed.doc, all = []; const go = (list) => list.forEach((l) => { all.push(l); if (l.layers) go(l.layers); }); go(ed.doc.layers);
  const l = all.length ? r.of(all) : null, place = () => ({ x: r.int(-30, W + 30), y: r.int(-30, H + 30), scaleX: r.of([1, 0.5, -1.3]), angle: r.int(0, 359), skew: r.of([0, 0.4]) }), hex = () => `#${[0, 0, 0].map(() => r.int(0, 255).toString(16).padStart(2, '0')).join('')}${r.of(['', '80', 'e0'])}`;
  const what = all.length < 4 ? r.of(['shape', 'pixels', 'fill']) : r.of(['shape', 'text', 'picture', 'pixels', 'adjust', 'made', 'stroke', 'stroke', 'stroke', 'stroke', 'look', 'look', 'place', 'place', 'order', 'group', 'mask', 'select', 'fillsel', 'remove', 'blurs', 'shift', 'setPixels', 'merge']);
  const spots = { above: l && l.id }, at = l ? r.of([undefined, spots, { index: 0 }]) : undefined;
  switch (what) {
    case 'shape': ed.add({ type: 'shape', shape: r.of(['rect', 'ellipse', 'star', 'polygon']), w: r.int(5, 200), h: r.int(5, 120), radius: r.int(0, 20), colour: r.of([hex(), hex(), null]), stroke: r.of([null, { colour: hex(), width: r.int(1, 9) }]), blend: r.of(L.BLENDS), place: place() }, at); break;
    case 'text': ed.add(text(r.of(['A', 'oA', 'Ao\no']), { size: r.int(10, 150), colour: hex(), place: place() }), at); break;
    case 'picture': ed.add({ type: 'picture', picture: { width: 33, height: 20, rgba: noise(33, 20, r.int(1, 99)) }, place: { ...place(), scaleY: r.of([0.2, 1, 4]) }, opacity: r.of([1, 0.4]) }, at); break;
    case 'pixels': ed.add({ type: 'pixels', blend: r.of(L.BLENDS) }, at); break;
    case 'fill': ed.add({ type: 'fill', colour: hex(), blend: r.of(L.BLENDS) }, at); break;
    case 'made': ed.add({ type: 'made', texture: r.of([STRIPES, GRADIENT]), cut: r.of([true, false]), opacity: 0.5 }, at); break;
    case 'adjust': ed.add(r.of([{ type: 'adjust', adjust: 'hue', hue: r.int(-90, 90) }, { type: 'adjust', adjust: 'levels', gamma: 1.6 }, { type: 'adjust', adjust: 'blur', size: r.int(1, 5), opacity: r.of([1, 0.5]) }]), at); break;
    case 'stroke': { const p = all.find((x) => x.type === 'pixels'), m = all.find((x) => x.mask); if (!p) return; const mask = m && r() < 0.3, s = ed.stroke(mask ? m.id : p.id, { on: mask ? 'mask' : 'pixels', value: r.of([0, 255]), size: r.int(1, 60), hardness: r(), colour: hex(), opacity: r.of([1, 0.5]), erase: r() < 0.25 }); for (let i = 0; i < 3; i++) s.to(r.int(-20, W + 20), r.int(-20, H + 20), r()); s.end(); break; }
    case 'look': ed.change(l.id, r.of([{ opacity: r() }, { visible: !l.visible }, l.type === 'adjust' || l.type === 'group' ? { opacity: 1 } : { blend: r.of(L.BLENDS) }])); break;
    case 'place': if (l.place) ed.change(l.id, { place: place() }); break;
    case 'order': ed.move(l.id, r.of([{ index: 0 }, {}, { index: 1 }])); break;
    case 'group': { const top = ed.doc.layers; if (top.length > 2) ed.group([top[0].id, top[2].id], { blend: r.of(['through', 'normal', 'multiply']), opacity: r.of([1, 0.6]) }); break; }
    case 'mask': if (l.mask) r.of([() => ed.dropMask(l.id), () => ed.setMask(l.id, !l.mask.on)])(); else ed.addMask(l.id, r.of(['full', 'empty', 'selection'])); break;
    case 'select': r.of([() => ed.selectShape({ shape: 'ellipse', w: r.int(10, 200), h: r.int(10, 200), place: { x: r.int(0, W), y: r.int(0, H) } }, r.of(['new', 'add', 'cut', 'both'])), () => ed.selectInverse(), () => ed.selectNone(), () => ed.feather(3), () => ed.selectColour(r.int(0, W - 1), r.int(0, H - 1), { tolerance: 60 })])(); break;
    case 'fillsel': { const p = all.find((x) => x.type === 'pixels'); if (p) ed.fill(p.id, { colour: hex(), erase: r() < 0.3 }); break; }
    case 'remove': ed.remove(l.id); break;
    case 'blurs': { const b = all.find((x) => x.adjust === 'blur'); if (b) ed.change(b.id, { size: r.int(0, 6) }); break; }
    case 'shift': if (l.type === 'pixels') ed.shift(l.id, r.int(-300, 300), r.int(-300, 300)); break;
    case 'setPixels': if (l.type === 'pixels') ed.setPixels(l.id, noise(50, 40, r.int(1, 99)), { rect: { x0: 230, y0: 230, x1: 280, y1: 270 }, data: { n: r.int(1, 9) } }); break;
    case 'merge': { const i = ed.doc.layers.indexOf(l); if (i > 0 && ed.doc.layers[i - 1].type !== 'adjust') ed.mergeDown(l.id); break; }
  }
}
for (const [wrap, seed] of [[true, 11], [false, 12], [true, 13], [false, 14]]) {
  test(`view, undo and file: 45 random edits, ${wrap ? 'repeating' : 'with edges'} (${seed})`, () => {
    const r = dice(seed), ed = L.createEditor(L.createDoc({ width: 290, height: 275, wrap })), view = L.createView(), seen = [sha(L.pixelsOf(ed.doc))]; view.update(ed.doc);
    for (let k = 0; k < 45; k++) {
      randomEdit(ed, r); const all = ed.doc.layers, active = all.length && r() < 0.7 ? r.of(all).id : null, made = L.pixelsOf(ed.doc);
      let v = view.update(ed.doc, { active, budget: r() < 0.3 ? 0 : Infinity, first: { x0: 260, y0: 260, x1: 290, y1: 275 } }); for (let n = 0; v.left; n++) { assert.ok(n < 9, 'a budget of nothing still makes one part a time'); v = view.update(ed.doc, { active, budget: 0 }); }
      same(v.rgba, made, `edit ${k}, ${ed.steps[ed.at].name}`); seen[ed.at] = sha(made);
      if (k % 9 === 8) { const f = L.save(ed.doc), d = L.open(f); same(L.pixelsOf(d), made, `the file after edit ${k}`); same(L.save(d), f, 'saved again'); }
    }
    const end = ed.at; assert.ok(end > 25, `only ${end} edits did anything`);
    while (ed.undo()) same(view.update(ed.doc).rgba, L.pixelsOf(ed.doc), `back at ${ed.at}`), assert.equal(sha(L.pixelsOf(ed.doc)), seen[ed.at], `back at step ${ed.at}`);
    assert.equal(ed.at, 0); ed.goTo(end); assert.equal(sha(L.pixelsOf(ed.doc)), seen[end], 'forward again');
  });
}
test('view: a change under a blur is made anew as far as the blur carries it, over the edge too', () => {
  for (const wrap of [true, false]) {
    const ed = L.createEditor(L.createDoc({ width: 300, height: 300, wrap })), view = L.createView(); ed.add({ type: 'fill', colour: '#ffffff' }); ed.add({ type: 'pixels' }); ed.add({ type: 'adjust', adjust: 'blur', size: 8 }); view.update(ed.doc);
    const s = ed.stroke('L2', { size: 14, hardness: 1 }); s.to(4, 150); same(view.update(ed.doc, { active: 'L2' }).rgba, L.pixelsOf(ed.doc), 'the first dab'); s.to(150, 256); same(view.update(ed.doc, { active: 'L2' }).rgba, L.pixelsOf(ed.doc), 'on'); s.end();
  }
});
test('view: a small dab makes only a small part anew', () => {
  const ed = L.createEditor(L.createDoc({ width: 1024, height: 1024 })), view = L.createView(); ed.add({ type: 'fill', colour: '#445566' }); ed.add({ type: 'pixels' }); view.update(ed.doc);
  const s = ed.stroke('L2', { size: 20 }); s.to(256, 600); const { dirty } = view.update(ed.doc, { active: 'L2' }), n = dirty.reduce((a, q) => a + (q.x1 - q.x0) * (q.y1 - q.y0), 0);
  assert.ok(n > 0 && n <= 22 * 22, `${n} pixels made anew for a dab of 20`); assert.equal(view.update(ed.doc).dirty.length, 0, 'the same state again makes nothing');
});

// ── the file ──
const TODAY = path.join(__dirname, 'layers_v1.t180layers.json');
test('file: today\'s file still opens to the same picture, and is written the same again', () => {
  const kept = JSON.parse(fs.readFileSync(TODAY, 'utf8')), bytes = new Uint8Array(Buffer.from(kept.file, 'base64')), doc = L.open(bytes);
  assert.equal(sha(L.pixelsOf(doc)), kept.pixels, 'the pixels'); assert.equal(doc.name, 'One of each'); assert.deepEqual(JSON.parse(JSON.stringify(doc.data)), { car: 1, parts: ['a'] }); assert.equal(doc.layers.length, 7);
  same(L.save(doc), bytes, 'the bytes');
});
test('file: every value of every layer comes back', () => {
  const plain = (d) => JSON.parse(JSON.stringify(d, (k, v) => (v instanceof Map ? [...v].sort((a, b) => a[0] - b[0]).map(([key, t]) => [key, sha(t)]) : v instanceof Uint8Array ? sha(v) : v)));
  const d = everything().doc; assert.deepEqual(plain(L.open(L.save(d))), plain(d));
});
test('file: cut short or changed anywhere, it is refused as broken', () => {
  const f = L.save(everything().doc), r = dice(3);
  for (const n of [0, 5, 15, 16, 40, f.length >> 1, f.length - 1]) refused(() => L.open(f.slice(0, n)), 'BAD_FILE', `cut at ${n}`);
  for (let k = 0; k < 60; k++) { const g = f.slice(), i = k < 8 ? k : r.int(12, f.length - 1); g[i] ^= 1 << r.int(0, 7); refused(() => L.open(g), 'BAD_FILE', `byte ${i} changed`); }
  refused(() => L.open('text'), 'BAD_FILE', 'no bytes'); refused(() => L.open(new Uint8Array(5000)), 'BAD_FILE', 'zeros');
});
/** The file with its list changed by hand and its sum made right again: whole, but not what an engine writes. */
function forged(f, fn, runs = (b) => b) {
  const v = new DataView(f.buffer, f.byteOffset), n = v.getUint32(12, true), list = JSON.parse(Buffer.from(f.slice(16, 16 + n))); fn(list); const t = Buffer.from(JSON.stringify(list)), body = runs(f.slice(16 + n, f.length - 4)), o = new Uint8Array(16 + t.length + body.length + 4), w = new DataView(o.buffer);
  o.set(f.slice(0, 12)); w.setUint32(12, t.length, true); o.set(t, 16); o.set(body, 16 + t.length); w.setUint32(o.length - 4, crc32(o, 0, o.length - 4), true); return o;
}
test('file: a newer version is refused as newer, before anything else in it is looked at', () => {
  const f = L.save(everything().doc); assert.equal(f[8], 1); f[8] = 3; refused(() => L.open(f), 'BAD_VERSION', 'version 3'); f[8] = 0; refused(() => L.open(f), 'BAD_FILE', 'version 0');
});
test('file: whole by its sum but holding what no engine wrote, it is refused and nothing is half opened', () => {
  const f = L.save(everything().doc); L.open(forged(f, () => {}));
  const wrong = { 'a value no layer has': (d) => { d.layers[0].glow = 1; }, 'a value the picture has not': (d) => { d.mode = 1; }, 'an opacity of 2': (d) => { d.layers[1].opacity = 2; }, 'no such type': (d) => { d.layers[1].type = 'fog'; }, 'two of one id': (d) => { d.layers[1].id = d.layers[0].id; }, 'an id past the next': (d) => { d.next = 2; },
    'a size of nothing': (d) => { d.width = 0; }, 'too large': (d) => { d.height = 9000; }, 'a smaller picture than its tiles': (d) => { d.width = 200; }, 'a pixel run that is not there': (d) => { d.layers[4].sheet.tiles[0][1] = 99; }, 'a tile twice': (d) => { d.layers[4].sheet.tiles[1][0] = d.layers[4].sheet.tiles[0][0]; },
    'a run of another length': (d) => { d.runs[0]--; d.runs[1]++; }, 'layers no list': (d) => { d.layers = {}; }, 'no layers': (d) => { delete d.layers; }, 'a letter gone': (d) => { delete d.layers.find((l) => l.type === 'text').font.glyphs.A; }, 'a picture of another size': (d) => { d.layers.find((l) => l.layers).layers.find((l) => l.picture).picture.width = 41; }, 'a texture no maker reads': (d) => { d.layers[0].texture = '{}'; } };
  for (const [what, fn] of Object.entries(wrong)) refused(() => L.open(forged(f, fn)), 'BAD_FILE', what);
  refused(() => L.open(forged(f, () => {}, (b) => b.slice(0, -1))), 'BAD_FILE', 'pixels missing');
});
test('file: packing loses nothing, for flat, soft, noisy and clear pixels', () => {
  const n = 256 * 256, r = dice(8), soft = new Uint8Array(n * 4).map((_, i) => ((i >> 2) % 256) * (i % 4 === 3 ? 1 : 0.5) + (i >> 10)), wild = noise(256, 256, 4), few = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const c = r.int(0, 3); few.set([c * 80, 10, c, c ? 255 : 0], i * 4); }
  const steps = new Uint8Array(n * 4).fill(255); for (let i = 1; i < n; i++) for (let c = 0; c < 3; c++) steps[i * 4 + c] = steps[i * 4 - 4 + c] + r.int(-4, 4) * (i & 1 ? 1 : 6);   // the ends of every kind of step
  const { packColour, openColour, packMask, openMask } = require(path.join(DIR, 'file.js'));
  for (const [what, b] of Object.entries({ flat: new Uint8Array(n * 4).fill(7), clear: new Uint8Array(n * 4), soft, wild, few, steps })) { same(openColour(packColour(b), n), b, what); same(openMask(packMask(b.slice(0, n)), n), b.slice(0, n), `${what}, as a mask`); }
});

// ── history ──
test('history: the limit holds, the oldest steps go first, and the last step can always be taken back', () => {
  const tile = 256 * 256 * 4, ed = L.createEditor(L.createDoc({ width: 512, height: 512 }), { historyBytes: tile * 6 }); ed.add({ type: 'pixels' });
  const states = []; for (let k = 0; k < 20; k++) { ed.setPixels('L1', noise(10, 10, k), { rect: { x0: 5, y0: 5, x1: 15, y1: 15 } }); states.push(sha(L.pixelsOf(ed.doc))); assert.ok(ed.historyBytes <= tile * 6, `${ed.historyBytes} bytes held`); }
  assert.ok(ed.at >= 4 && ed.at <= 6, `${ed.at} steps kept of 21`); let n = 19; while (ed.undo()) assert.equal(sha(L.pixelsOf(ed.doc)), states[--n]);
  const one = L.createEditor(L.createDoc({ width: 512, height: 512 }), { historyBytes: 0 }); one.add({ type: 'pixels' }); one.setPixels('L1', noise(512, 512, 1)); const was = sha(L.pixelsOf(one.doc)); one.setPixels('L1', noise(512, 512, 2)); assert.ok(one.undo()); assert.equal(sha(L.pixelsOf(one.doc)), was);
});
test('history: a step costs only what it touched, and a step after an undo drops what lay ahead', () => {
  const ed = L.createEditor(L.createDoc({ width: 2048, height: 2048 })); ed.add({ type: 'pixels' }); ed.setPixels('L1', noise(2048, 2048, 1)); const h = ed.historyBytes;
  const s = ed.stroke('L1', { size: 10 }); s.to(100, 100); s.to(140, 100); s.end(); assert.ok(ed.historyBytes - h < 300000, `${ed.historyBytes - h} bytes for one small stroke`);
  ed.undo(); ed.undo(); ed.add({ type: 'fill' }); assert.equal(ed.redo(), false); assert.deepEqual(ed.steps.map((x) => x.name), ['Open', 'New layer', 'New layer']); assert.ok(ed.historyBytes < 10000, 'the bytes of what was dropped are let go');
});
test('history: one drag of a slider is one step', () => {
  const ed = L.createEditor(L.createDoc({ width: 8, height: 8 })); ed.add({ type: 'fill' }); for (let k = 9; k > 2; k--) ed.joined('opacity L1', (d) => L.change(d, 'L1', { opacity: k / 10 }), 'Opacity');
  assert.equal(ed.at, 2); ed.joined(); ed.joined('opacity L1', (d) => L.change(d, 'L1', { opacity: 0.1 })); assert.equal(ed.at, 3); ed.undo(); assert.equal(ed.doc.layers[0].opacity, 0.3); ed.undo(); assert.equal(ed.doc.layers[0].opacity, 1);
});
test('history: while the brush is down nothing else is done; a stroke let go of leaves no trace', () => {
  const ed = L.createEditor(L.createDoc({ width: 64, height: 64 })); ed.add({ type: 'pixels' }); const was = ed.doc, s = ed.stroke('L1', { size: 9 }); s.to(30, 30);
  refused(() => ed.undo(), 'BUSY', 'undo'); refused(() => ed.add({ type: 'fill' }), 'BUSY', 'add'); otherThing(ed.doc, was); s.cancel(); sameThing(ed.doc, was); assert.equal(ed.at, 1); refused(() => s.to(1, 1), 'BUSY', 'the old stroke');
});

// ── the brush ──
test('brush: a stroke that crosses itself gets no darker than its opacity', () => {
  const ed = L.createEditor(L.createDoc({ width: 100, height: 100 })); ed.add({ type: 'pixels' }); const s = ed.stroke('L1', { size: 20, hardness: 1, opacity: 0.5, colour: '#ff0000' }); s.to(10, 50); s.to(90, 50); s.to(50, 10); s.to(50, 90); s.to(10, 50); s.end();
  assert.deepEqual(px(ed.doc, 50, 50), [255, 0, 0, 128]); const b = L.pixelsOf(ed.doc); for (let i = 3; i < b.length; i += 4) assert.ok(b[i] <= 128);
});
test('brush: it comes out the same in one long move or in many short ones', () => {
  const go = (n) => { const ed = L.createEditor(L.createDoc({ width: 300, height: 100 })); ed.add({ type: 'pixels' }); const s = ed.stroke('L1', { size: 24, hardness: 0.2, flow: 0.4 }); for (let i = 0; i <= n; i++) s.to(20 + (260 * i) / n, 30 + (40 * i) / n); s.end(); return L.pixelsOf(ed.doc); };
  near(go(1), go(37), 1, 'one move against 37');
});
test('brush: only where the selection lets it, by as much as it lets it', () => {
  const ed = L.createEditor(L.createDoc({ width: 100, height: 60 })); ed.add({ type: 'pixels' }); ed.selectShape({ shape: 'rect', w: 50.5, h: 60, place: { x: 25.25, y: 30 } }); const s = ed.stroke('L1', { size: 30, hardness: 1 }); s.to(10, 30); s.to(90, 30); s.end();
  assert.deepEqual([49, 50, 51].map((x) => px(ed.doc, x, 30)[3]), [255, 128, 0]);
});
test('brush: on a mask it hides and shows; a layer without pixels or mask refuses it', () => {
  const ed = L.createEditor(L.createDoc({ width: 40, height: 40 })); ed.add({ type: 'fill', colour: '#ffffff' }); refused(() => ed.stroke('L1', {}), 'WRONG_KIND', 'pixels of a fill'); refused(() => ed.stroke('L1', { on: 'mask' }), 'WRONG_KIND', 'no mask');
  ed.addMask('L1'); const s = ed.stroke('L1', { on: 'mask', value: 0, size: 10, hardness: 1 }); s.to(20, 20); s.end(); assert.equal(px(ed.doc, 20, 20)[3], 0); assert.equal(px(ed.doc, 2, 2)[3], 255); ed.setMask('L1', false); assert.equal(px(ed.doc, 20, 20)[3], 255);
});

// ── a picture that repeats ──
test('repeat: painted, placed and blurred across the edge it is the same as in the middle, moved', () => {
  const W = 280, H = 264, at = (x, y) => {
    const ed = L.createEditor(L.createDoc({ width: W, height: H, wrap: true })); ed.add({ type: 'fill', colour: '#204060' });
    ed.add({ type: 'shape', shape: 'star', w: 90, h: 70, colour: '#ffcc00', stroke: { colour: '#000000', width: 4 }, place: { x, y, angle: 15 } }); ed.add({ type: 'picture', picture: { width: 20, height: 20, rgba: noise(20, 20, 2) }, place: { x: x + 20, y: y - 10, scaleX: 2, scaleY: 2, angle: 40 } });
    ed.add({ type: 'pixels' }); const s = ed.stroke('L4', { size: 26, hardness: 0.4, colour: '#ff2060' }); s.to(x - 40, y - 20); s.to(x + 30, y + 40); s.end(); ed.add({ type: 'adjust', adjust: 'blur', size: 7 }); return L.pixelsOf(ed.doc);
  };
  const mid = at(140, 132), edge = at(0, 0), moved = new Uint8Array(mid.length); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) moved.set(mid.subarray((y * W + x) * 4, (y * W + x) * 4 + 4), (((y + 132) % H) * W + ((x + 140) % W)) * 4);
  near(edge, moved, 1, 'across the edge');
});
test('blur: a flat picture stays as it is to its edges, and a dot keeps its weight and its colour', () => {
  for (const wrap of [true, false]) { const b = L.pixelsOf(L.add(L.add(L.createDoc({ width: 50, height: 40, wrap }), { type: 'fill', colour: '#6496c8' }), { type: 'adjust', adjust: 'blur', size: 9 })); for (let i = 0; i < b.length; i += 4) assert.deepEqual([...b.subarray(i, i + 4)], [100, 150, 200, 255]); }
  const ed = L.createEditor(L.createDoc({ width: 60, height: 60 })); ed.add({ type: 'pixels' }); ed.setPixels('L1', new Uint8Array(100).map((_, i) => [250, 100, 0, 160][i % 4]), { rect: { x0: 28, y0: 28, x1: 33, y1: 33 } }); ed.add({ type: 'adjust', adjust: 'blur', size: 3 });
  const b = L.pixelsOf(ed.doc); let sum = 0; for (let i = 0; i < b.length; i += 4) { sum += b[i + 3]; if (b[i + 3] > 8) near([...b.subarray(i, i + 3)], [250, 100, 0], 16, 'no dark comes in from the clear part'); } assert.ok(Math.abs(sum / 4000 - 1) < 0.03, `the weight is ${sum / 4000} of what it was`);
});

// ── made layers, pictures, shapes, letters ──
test('made: a kept texture goes through as one layer without one byte changed', () => {
  for (const p of [...Object.values(T.PRESETS), { texmaker: 1, name: 'clear', base: '#10203000', layers: [{ type: 'lines', amount: 0.3 }] }]) same(L.pixelsOf(L.add(L.createDoc({ width: 130, height: 300, wrap: true }), { type: 'made', texture: T.serialize(p) })), T.makeTexture(p, 130, 300).rgba, p.name);
});
test('made: cut out of its base and laid over the same colour, one layer looks as the maker makes it', () => {
  for (const t of [STRIPES, { ...GRADIENT, base: '#203040' }]) near(L.pixelsOf(L.add(L.add(L.createDoc({ width: 64, height: 48 }), { type: 'fill', colour: '#203040' }), { type: 'made', cut: true, texture: t })), T.makeTexture(t, 64, 48).rgba, 2, t.name);
  refused(() => L.add(L.createDoc({ width: 9, height: 9 }), { type: 'made', cut: true, texture: { texmaker: 1, name: 'none' } }), 'BAD_PARAM', 'cut out of no layer');
});
test('made: every kind of the maker can be cut out, and laid over its base looks as the maker makes it', () => {
  for (const type of Object.keys(T.LAYERS)) {
    const t = { texmaker: 1, name: type, base: '#203040', layers: [{ type, ...(type === 'panels' ? { tone: 0 } : {}) }] }, blend = type === 'glow' ? 'add' : { over: 'normal' }[T.normalize(t).layers[0].blend] || T.normalize(t).layers[0].blend;
    near(L.pixelsOf(L.add(L.add(L.createDoc({ width: 64, height: 48 }), { type: 'fill', colour: '#203040' }), { type: 'made', cut: true, blend, texture: t })), T.makeTexture(t, 64, 48).rgba, 2, type);
  }
});
test('picture: put down as it is, it is itself; turned a quarter, its pixels are turned', () => {
  const p = noise(20, 12, 9); for (let i = 3; i < p.length; i += 4) p[i] = 255; const d = L.add(L.createDoc({ width: 40, height: 40 }), { type: 'picture', picture: { width: 20, height: 12, rgba: p } });
  same(L.pixelsOf(d, { x0: 10, y0: 14, x1: 30, y1: 26 }), p, 'as it is'); const q = L.change(d, 'L1', { place: { angle: 90 } }); assert.deepEqual(px(q, 25, 10), [...p.subarray(0, 4)], 'the upper left corner is now the upper right'); assert.equal(px(q, 26, 10)[3], 0);
});
test('shapes: they cover the area they should, and a stroke lies outside the fill', () => {
  const area = (o) => { const b = L.pixelsOf(L.add(L.createDoc({ width: 220, height: 220 }), { type: 'shape', ...o })); let n = 0; for (let i = 3; i < b.length; i += 4) n += b[i] / 255; return n; };
  for (const [what, o, want] of [['circle', { shape: 'ellipse', w: 100, h: 100 }, Math.PI * 2500], ['turned rect', { w: 100, h: 60, place: { x: 110, y: 110, angle: 33 } }, 6000], ['leaning rect', { w: 100, h: 60, place: { x: 110, y: 110, skew: 0.5 } }, 6000], ['round corners', { w: 100, h: 60, radius: 20 }, 6000 - (4 - Math.PI) * 400], ['stroke', { w: 100, h: 60, stroke: { width: 10 } }, 6000 + 320 * 10 + Math.PI * 100], ['ring', { shape: 'ellipse', w: 100, h: 100, colour: null, stroke: { width: 10 } }, Math.PI * 1000]]) assert.ok(Math.abs(area(o) / want - 1) < 0.004, `${what}: ${area(o)}, not ${want}`);
});
test('text: its letters stand where they should, with their holes, and need no font to be opened', () => {
  const d = L.add(L.createDoc({ width: 200, height: 120 }), text('Ao', { size: 100, colour: '#ffffff' }));   // the block is 180 × 100: A from 20 to 90, the ring's middle at 145; the foot at y = 90
  assert.deepEqual([[21, 88], [88, 21], [92, 50], [145, 55], [145, 25], [21, 91]].map(([x, y]) => px(d, x, y)[3]), [255, 255, 0, 0, 255, 0]); same(L.pixelsOf(L.open(L.save(d))), L.pixelsOf(d), 'opened without the font');
  refused(() => L.lettersFor('Az', FONT), 'NO_GLYPH', 'a letter the font has not'); assert.equal(L.retext(d, 'L1', 'oo').layers[0].text, 'oo'); refused(() => L.retext(d, 'L1', 'x'), 'NO_GLYPH', 'a new letter without a font');
});
test('text: a broken font is refused by name, wherever it is cut', () => { const f = font(); refused(() => L.readFont(new Uint8Array(40), 'x'), 'BAD_FONT', 'zeros'); for (let n = 0; n < f.length - 40; n += 7) { let g; try { g = L.readFont(f.slice(0, n), 'x'); } catch (e) { assert.equal(e.code, 'BAD_FONT', e.stack); continue; } try { g.glyph(65); g.glyph(111); } catch (e) { assert.equal(e.code, 'BAD_FONT', e.stack); } } });

// ── selection, layers, refusals ──
test('selection: add, cut and both; by colour it stops at an edge, or carries on where the picture repeats', () => {
  const has = (d, x) => { const s = L.fill(L.add(d, { type: 'pixels' }), `L${d.next}`, {}); return px(s, x, 5)[3]; }, r = (x, w) => ({ shape: 'rect', w, h: 10, place: { x: x + w / 2, y: 5 } }), d0 = L.createDoc({ width: 40, height: 10 }), d = L.selectShape(d0, r(5, 20));
  const at = (e) => [2, 7, 17, 27].map((x) => (has(e, x) ? 1 : 0)).join(''); assert.equal(at(d), '0110'); assert.equal(at(L.selectShape(d, r(15, 20), 'add')), '0111'); assert.equal(at(L.selectShape(d, r(15, 20), 'cut')), '0100'); assert.equal(at(L.selectShape(d, r(15, 20), 'both')), '0010'); assert.equal(at(L.selectInverse(d)), '1001'); assert.equal(at(L.selectInverse(L.selectInverse(d))), '0110'); assert.equal(at(L.selectNone(d)), '1111');
  const bar = (wrap) => L.selectColour(L.add(L.createDoc({ width: 40, height: 10, wrap }), { type: 'shape', ...r(10, 5) }), 2, 5); assert.deepEqual([2, 12, 30].map((x) => bar(false).selection.tiles.get(0)[5 * 256 + x]), [255, 0, 0]); assert.deepEqual([2, 12, 30].map((x) => bar(true).selection.tiles.get(0)[5 * 256 + x]), [255, 0, 255]);
});
test('layers: turned to pixels, merged or lifted out, the picture looks the same', () => {
  const ed = L.createEditor(L.createDoc({ width: 290, height: 200 })); ed.add({ type: 'fill', colour: '#406080' }); ed.add({ type: 'shape', shape: 'star', opacity: 0.6, blend: 'screen', colour: '#ff8000' }); ed.add(text('A', { opacity: 0.7 })); const was = L.pixelsOf(ed.doc);
  ed.toPixels('L2'); same(L.pixelsOf(ed.doc), was, 'toPixels'); ed.addMask('L3', 'full'); same(L.pixelsOf(ed.doc), was, 'a full mask'); ed.mergeDown('L2'); near(L.pixelsOf(ed.doc), was, 1, 'mergeDown'); ed.selectShape({ shape: 'rect', w: 100, h: 100 }); ed.lift('L1', true); near(L.pixelsOf(ed.doc), was, 1, 'lift'); ed.flatten(); near(L.pixelsOf(ed.doc), was, 1, 'flatten'); assert.equal(ed.doc.layers.length, 1);
});
test('layers: moved, grouped and copied they keep their order and their own ids', () => {
  const ed = L.createEditor(L.createDoc({ width: 9, height: 9 })), ids = (l = ed.doc.layers) => l.map((x) => (x.layers ? `${x.id}(${ids(x.layers)})` : x.id)).join(' '); for (let i = 0; i < 4; i++) ed.add({ type: 'fill' });
  ed.group(['L4', 'L2']); assert.equal(ids(), 'L1 L3 L5(L2 L4)'); ed.move('L1', { into: 'L5', index: 1 }); assert.equal(ids(), 'L3 L5(L2 L1 L4)'); ed.move('L4', { above: 'L3' }); assert.equal(ids(), 'L3 L4 L5(L2 L1)'); ed.duplicate('L5'); assert.equal(ids(), 'L3 L4 L5(L2 L1) L6(L7 L8)');
  refused(() => ed.move('L5', { into: 'L5' }), 'WRONG_KIND', 'into itself'); refused(() => ed.group(['L3', 'L2']), 'WRONG_KIND', 'from two lists'); refused(() => ed.remove('L99'), 'NO_LAYER', 'no such layer'); ed.remove('L5'); assert.equal(ids(), 'L3 L4 L6(L7 L8)');
});
test('refusals: a wrong value is named and changes nothing', () => {
  const ed = L.createEditor(L.createDoc({ width: 30, height: 30 })); ed.add({ type: 'shape' }); const was = ed.doc;
  for (const v of [{ opacity: NaN }, { opacity: -0.1 }, { blend: 'glow' }, { blend: 'through' }, { colour: 'red' }, { place: { scaleX: 0 } }, { place: { x: Infinity } }, { size: 3 }, { name: 5 }]) refused(() => ed.change('L1', v), 'BAD_PARAM', JSON.stringify(v));
  refused(() => ed.change('L1', { type: 'fill' }), 'WRONG_KIND', 'another type'); refused(() => L.createDoc({ width: 0, height: 5 }), 'BAD_SIZE', 'width 0'); refused(() => L.createDoc({ width: 8193, height: 5 }), 'BAD_SIZE', 'too wide'); refused(() => L.createDoc({ width: 2.5, height: 5 }), 'BAD_SIZE', 'half a pixel');
  refused(() => ed.add({ type: 'picture', picture: { width: 2, height: 2, rgba: new Uint8Array(15) } }), 'BAD_SIZE', 'a byte short'); ed.add({ type: 'pixels' }); refused(() => ed.setPixels('L2', new Uint8Array(4), {}), 'BAD_SIZE', 'too few bytes'); refused(() => ed.setPixels('L2', new Uint8Array(4), { rect: { x0: 30, y0: 0, x1: 31, y1: 1 } }), 'BAD_PARAM', 'outside');
  assert.equal(ed.undo(), true); sameThing(ed.doc, was);
});
test('for a page: corners follow the place, and a click finds the topmost thing under it', () => {
  const ed = L.createEditor(L.createDoc({ width: 100, height: 100 })); ed.add({ type: 'fill' }); ed.add({ type: 'shape', w: 20, h: 10, place: { x: 50, y: 50, angle: 90 } }); ed.add({ type: 'adjust', adjust: 'hue' }); near(L.cornersOf(ed.doc.layers[1]).flat(), [55, 40, 55, 60, 45, 60, 45, 40], 1e-9, 'corners');
  ed.group(['L2', 'L3']); assert.equal(L.pick(ed.doc, 50, 42), 'L2'); assert.equal(L.pick(ed.doc, 42, 50), 'L1'); assert.equal(L.pick(ed.doc, -5, 5), null);
});
test('the page\'s own loader runs it, with nothing of node\'s', async () => {
  const { loadCjs } = require('../app/lib/cjs.js'), root = path.join(DIR, '..', '..'), P = await loadCjs('src/layers/index.js', async (p) => fs.readFileSync(path.join(root, p), 'utf8')); same(P.pixelsOf(P.open(L.save(everything().doc))), L.pixelsOf(everything().doc), 'in the page');
});
module.exports = { everything };
