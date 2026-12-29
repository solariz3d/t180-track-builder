// home-textures.test.js: node --test app/test/home-textures.test.js. The hub's TEXTURES mode (app/home/textures/mode.js): the texture maker entered from the hub's
// Textures tab and left by its ‹ HUB slab with the builder's own leave question, through the REAL app/closer.js and app/home/nav.js makeLeave, over the real session and files
// (app/texmaker/files.js) with a stand-in for the page that is drawn. Stated first:
//   · it opens on the texture open last; else on the one text kept from before textures were files, made a file now; else on a new asphalt in its layers;
//   · the kept text itself is never touched, is made a file once, and gives the same bytes; one that cannot be read is said;
//   · nothing unsaved: ‹ HUB goes back at once, with no question;
//   · unsaved work asks "Save before leaving?": Cancel stays, Don't save goes and keeps nothing, Save keeps it and goes, and the next visit opens on it;
//     a save that is refused stays;
//   · the window's X asks only while the mode holds unsaved work;
//   · the page: the Textures tab enters the mode as Build opens the builder; no Textures "next" panel is left; the X's handler is given the mode's question.
// AMENDED: the rules changed: a texture was one text in the page's storage and is now a file among many
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sameBytes, sameThing } = require('../../test/same.js');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const closer = require('../closer.js');
const nav = require('../home/nav.js');
const { mountTexturesMode, LAST_KEY } = require('../home/textures/mode.js');
const F = require('../texmaker/files.js');
const K = require('../../src/texmaker/keep.js');
const L = require('../../src/layers/index.js');
const T = require('../../src/texmaker/index.js');

const HOME = path.join(__dirname, '..', 'home');
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');
const memStore = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } }; };
const pack = async (b) => new Uint8Array(zlib.deflateSync(b)), LANES = T.serialize(T.PRESETS.lanes);

/** The mode over the real session; `answers` is what the person presses when asked, in order; `refuse`: the disk takes no save. */
function setup({ store = memStore(), files = new Map(), answers = [], refuse = false } = {}) {
  const asked = [], modes = [], S = { refuse };
  const el = () => ({ children: [], listeners: {}, textContent: '', hidden: false, disabled: false, className: '', setAttribute() {}, append(...k) { this.children.push(...k); }, replaceChildren(...k) { this.children = k; }, addEventListener(t, f) { this.listeners[t] = f; } });
  const layer = el(), slab = el(), doc = { createElement: el, defaultView: {} }; layer.hidden = slab.hidden = true;
  const invoke = async (cmd, a, o) => {
    if (cmd === 'textures_list') return [...files].map(([name, b]) => ({ name, saved_at: 1, size: b.length }));
    if (cmd === 'texture_read') { if (!files.has(a.name)) throw new Error('there is no such texture'); return files.get(a.name).slice().buffer; }
    if (cmd === 'texture_save') { if (S.refuse) throw new Error('the disk is full'); const n = o.headers['T180-Name']; if (files.has(n) && o.headers['T180-Replace'] !== '1') throw new Error('already exists'); files.set(n, a); return null; }
    throw new Error(`unexpected ${cmd}`);
  };
  const maker = { mount: (host, o) => ({ changed() {}, unmount() {}, async save() { try { store.setItem(LAST_KEY, await o.session.save()); return true; } catch (e) { return false; } } }) };
  const loadCjs = async (p) => (p === 'app/texmaker/index.js' ? { ...F, ...maker } : { askChoice: async (d, q) => { asked.push(q); return answers.shift(); } });
  const mode = mountTexturesMode({ doc, layer, slab, setMode: (m) => modes.push(m), loadCjs, nav, closer, store, invoke, pack, log: () => {} });
  return { S, layer, slab, mode, store, files, asked, modes, note: () => layer.children[0], press: () => slab.listeners.click(), paint: () => mode.session.ed.add({ type: 'fill', colour: '#ff0000' }) };
}

test('nothing kept: it opens on a new asphalt in its layers, with nothing unsaved, and tells the hub', async () => {
  const t = setup(); await t.mode.enter();
  assert.equal(t.mode.isOpen(), true); assert.equal(t.layer.hidden, false); assert.equal(t.slab.hidden, false); assert.deepEqual(t.modes, ['textures']);
  assert.ok(t.mode.session.ed.doc.layers.length > 1); assert.equal(t.mode.dirty(), false); assert.equal(t.files.size, 0);
  await t.mode.enter(); assert.deepEqual(t.modes, ['textures'], 'a second press while open changes nothing');
});
test('the text kept from before becomes a file and opens, giving the bytes it gave; the text stays, and it is made a file once', async () => {
  const store = memStore({ [F.OLD_KEY]: LANES }), t = setup({ store }); await t.mode.enter();
  assert.deepEqual([...t.files.keys()], ['My texture']); assert.equal(t.mode.session.name, 'My texture'); assert.equal(t.mode.dirty(), false); assert.equal(store.m.get(F.OLD_KEY), LANES);
  const doc = K.openFile(t.files.get('My texture'), 'My texture'); assert.equal(K.textOf(doc), LANES); sameBytes(L.pixelsOf(doc), T.makeTexture(LANES, 1024, 1024).rgba);
  await t.press(); await t.mode.enter(); assert.equal(t.files.size, 1);
});
test('a kept text does not write over a texture that has its name', async () => {
  const mine = new Uint8Array([1, 2, 3]), t = setup({ store: memStore({ [F.OLD_KEY]: LANES }), files: new Map([['My Texture', mine]]) }); await t.mode.enter();
  assert.deepEqual([...t.files.keys()], ['My Texture', 'My texture 2']); sameThing(t.files.get('My Texture'), mine, 'the file');
});
test('a kept text that cannot be read is said and not touched, and a new asphalt opens', async () => {
  const t = setup({ store: memStore({ [F.OLD_KEY]: '{nope' }) }); await t.mode.enter();
  assert.match(t.note().textContent, /could not be read \(BAD_TEXT/); assert.equal(t.note().hidden, false); assert.equal(t.store.m.get(F.OLD_KEY), '{nope'); assert.equal(t.files.size, 0); assert.ok(t.mode.session.ed);
});
test('a kept text that the disk does not take is said, stays, and is tried again at the next visit', async () => {
  const t = setup({ store: memStore({ [F.OLD_KEY]: LANES }), refuse: true }); await t.mode.enter(); assert.match(t.note().textContent, /disk is full/);
  await t.press(); t.S.refuse = false; await t.mode.enter(); assert.deepEqual([...t.files.keys()], ['My texture']);
});
test('a texture open last that is broken is said and not written over', async () => {
  const bad = new Uint8Array([9, 9, 9]), t = setup({ store: memStore({ [LAST_KEY]: 'Kerb' }), files: new Map([['Kerb', bad]]) }); await t.mode.enter();
  assert.match(t.note().textContent, /"Kerb" could not be opened/); sameThing(t.files.get('Kerb'), bad, 'the file'); assert.equal(t.mode.session.name, null);
});
test('nothing unsaved: ‹ HUB goes back at once, with no question, and the hub gets its tabs back', async () => {
  const t = setup(); await t.mode.enter(); await t.press();
  assert.equal(t.asked.length, 0); assert.equal(t.mode.isOpen(), false); assert.equal(t.layer.hidden, true); assert.equal(t.slab.hidden, true); assert.deepEqual(t.modes, ['textures', null]);
});
test('unsaved work: Cancel stays put, with the edit still there and nothing kept', async () => {
  const t = setup({ answers: ['cancel'] }); await t.mode.enter(); t.paint(); await t.press();
  assert.equal(t.asked[0].title, 'Save before leaving?'); assert.deepEqual(t.asked[0].buttons.map((b) => b.value), ['discard', 'cancel', 'save']); assert.equal(t.mode.isOpen(), true); assert.equal(t.mode.dirty(), true); assert.equal(t.files.size, 0);
});
test('unsaved work: Don\'t save goes back and keeps nothing', async () => {
  const t = setup({ answers: ['discard'] }); await t.mode.enter(); t.paint(); await t.press(); assert.equal(t.mode.isOpen(), false); assert.equal(t.files.size, 0);
});
test('unsaved work: Save keeps it and goes back; the next visit opens on it, with nothing unsaved', async () => {
  const t = setup({ answers: ['save'] }); await t.mode.enter(); t.paint(); const layers = t.mode.session.ed.doc.layers.length; await t.press(); assert.equal(t.mode.isOpen(), false);
  await t.mode.enter(); assert.equal(t.mode.session.name, 'Asphalt'); assert.equal(t.mode.session.ed.doc.layers.length, layers); assert.equal(t.mode.dirty(), false);
});
test('a save that is refused stays in the mode with the work', async () => {
  const t = setup({ answers: ['save'], refuse: true }); await t.mode.enter(); t.paint(); await t.press(); assert.equal(t.mode.isOpen(), true); assert.equal(t.mode.dirty(), true);
});
test('the window\'s X asks only while the mode holds unsaved work, and its Save is the mode\'s', async () => {
  const t = setup({ answers: ['cancel'] }); assert.equal(t.mode.closeAsk(), null, 'closed: the X closes as before'); assert.equal(t.mode.save(), true);
  await t.mode.enter(); assert.equal(await t.mode.closeAsk(), null, 'nothing unsaved');
  t.paint(); assert.equal(await t.mode.closeAsk(), 'cancel'); assert.equal(t.asked[0].title, 'Save before closing?'); assert.equal(await t.mode.save(), true); assert.equal(t.files.size, 1);
});
test('kept for a program that begins itself again: under a name of its own, the file it came from as it was, and the next visit opens on it', async () => {
  const t = setup(); await t.mode.enter(); assert.equal(await t.mode.keep(), null, 'nothing unsaved, nothing kept');
  t.paint(); assert.equal(await t.mode.save(), true); const was = Buffer.from(t.files.get('Asphalt')).toString('hex'); t.paint();
  assert.equal(await t.mode.keep(), 'Asphalt kept'); assert.deepEqual([...t.files.keys()].sort(), ['Asphalt', 'Asphalt kept']); assert.ok(Buffer.from(t.files.get('Asphalt')).toString('hex') === was, 'the file it came from');
  const next = setup({ store: t.store, files: t.files }); await next.mode.enter(); assert.equal(next.mode.session.name, 'Asphalt kept');
});
test('mounting refuses what it needs and was not given, by name', () => {
  const el = () => ({ replaceChildren() {}, addEventListener() {}, setAttribute() {} }), doc = { createElement: el, defaultView: {} }, all = { doc, layer: el(), slab: el(), loadCjs: () => {}, nav, closer, invoke: () => {} };
  for (const [k, v, say] of [['slab', null, /HUB slab/], ['loadCjs', undefined, /loadCjs/], ['nav', {}, /makeLeave/], ['invoke', undefined, /commands/]]) assert.throws(() => mountTexturesMode({ ...all, [k]: v }), say);
});

test('the page: the Textures tab enters the mode as Build opens the builder, no Textures panel is left, and the X is given the mode\'s question', () => {
  const html = read(HOME, 'index.html'), page = read(HOME, 'page.js');
  assert.match(page, /const OPENS = \{ build: \(\) => openBuilder\(\), textures: \(\) => openTextures\(\)[,} ]/);   // AMENDED: Paint is such a mode too now and stands after them
  assert.doesNotMatch(page, /const ORDER = \[[^\]]*'textures'/, 'textures is no page, so an address ending #textures opens Drive');
  assert.doesNotMatch(html, /<section class="page" data-tab="textures"/);
  assert.match(html, /<button class="tab" role="tab" data-tab="textures">Textures<\/button>/);
  assert.match(html, /<button id="hub-slab" type="button" hidden /); assert.match(html, /<section id="textures-mode" hidden /);
  const at = (s) => html.indexOf(s);
  assert.ok(at('src="../closer.js"') < at('src="textures/mode.js"') && at('src="../lib/cjs.js"') < at('src="textures/mode.js"') && at('src="textures/mode.js"') < at('src="page.js"'), 'closer, nav, cjs and the mode load before the page');
  assert.match(page, /T180HubTextures\.mountTexturesMode\(\{ doc: document, layer: \$\('#textures-mode'\), slab: \$\('#hub-slab'\), loadCjs: loadApp, nav: H, closer: \{ makeCloseHandler \}, store, bar: \$\('header'\)/);
});

// AMENDED: the rule changed: while the builder lies over the hub the cleaning up is the builder's, so this asks what the close does, not how it is written
/** page.js's own close lines, run with the real closer: x() presses the window's X and says whether the window went */
function pageClose() {
  const page = read(HOME, 'page.js').replace(/\r\n/g, '\n'), from = page.indexOf('let textures = null;'), to = page.indexOf('try { if (typeof wireTitlebar');
  assert.ok(from > 0 && to > from, 'the close lines stand in page.js');
  let handler = null, gone = 0;
  const win = { onCloseRequested: (h) => { handler = h; return Promise.resolve(() => {}); }, destroy: async () => { gone++; } };
  const set = new Function('win', 'installCloseHandler', `${page.slice(from, to)}\nreturn (t, b) => { textures = t; builder = b; };`)(win, closer.installCloseHandler);
  assert.equal(typeof handler, 'function', 'the page registers its close handler');
  return { set, x: async () => { const was = gone; await handler({ preventDefault() {} }); return gone > was; } };
}
test('the hub\'s X asks the Textures mode\'s own question and saves by its save', async () => {
  const p = pageClose(); let answer = 'cancel', kept = false, saves = 0;
  assert.equal(await p.x(), true, 'Textures never opened: it closes');
  p.set({ closeAsk: async () => answer, save: () => { saves++; return kept; } }, null);
  assert.equal(await p.x(), false, 'Cancel stays'); assert.equal(saves, 0);
  answer = 'save'; assert.equal(await p.x(), false, 'a save that was refused stays'); assert.equal(saves, 1);
  kept = true; assert.equal(await p.x(), true, 'saved: it closes'); assert.equal(saves, 2);
  answer = null; assert.equal(await p.x(), true, 'nothing unsaved: it closes'); assert.equal(saves, 2);
});
test('while the builder lies over the hub the X asks, saves and cleans up by the builder; once it is gone, by Textures again', async () => {
  const p = pageClose(), did = [];
  const textures = { closeAsk: async () => { did.push('textures asks'); return 'cancel'; }, save: () => { did.push('textures saves'); return true; } };
  const asks = { ask: async () => { did.push('builder asks'); return 'save'; }, save: async () => { did.push('builder saves'); return true; }, cleanup: async () => { did.push('builder cleans up'); } };
  p.set(textures, { asks });
  assert.equal(await p.x(), true); assert.deepEqual(did.splice(0), ['builder asks', 'builder saves', 'builder cleans up']);
  p.set(textures, { asks: null });
  assert.equal(await p.x(), false); assert.deepEqual(did, ['textures asks']);
});
