// home-textures.test.js: node --test app/test/home-textures.test.js. The hub's TEXTURES mode (L321, app/home/textures/mode.js): the existing texture maker
// (app/texmaker/index.js over src/texmaker) entered from the hub's Textures tab and left by its ‹ HUB slab with the builder's own leave question, through the
// REAL app/closer.js and app/home/nav.js makeLeave. Stated first:
//   · it opens on the kept texture, else the asphalt preset; a kept text the maker cannot read opens the preset, says so, and is not touched;
//   · nothing unsaved: ‹ HUB goes back at once, with no question;
//   · unsaved work asks "Save before leaving?": Cancel stays, Don't save goes and keeps nothing, Save keeps the text and goes, and the next visit opens on it;
//     a save the store refuses stays, and says why;
//   · the window's X asks only while the mode holds unsaved work;
//   · the page: the Textures tab enters the mode as Build opens the builder; no Textures "next" panel is left; the X's handler is given the mode's question.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const closer = require('../closer.js');
const nav = require('../home/nav.js');
const { createTexturesState, mountTexturesMode, KEY, START } = require('../home/textures/mode.js');
const T = require('../../src/texmaker/index.js');

const HOME = path.join(__dirname, '..', 'home');
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');

/** A small stand-in DOM, enough for the mode and the maker's panel: elements with attributes, children, text, value, hidden, disabled and listeners. */
function fakeDom() {
  const win = { ImageData: class { constructor(data, w, h) { this.data = data; this.width = w; this.height = h; } }, CustomEvent: class { constructor(type, o) { this.type = type; this.detail = o.detail; } } };
  const doc = { defaultView: win, dispatchEvent: () => true };
  doc.createElement = (tag) => {
    const e = { tag, attrs: {}, children: [], listeners: {}, textContent: '', value: '', checked: false, hidden: false, disabled: false, className: '', ownerDocument: doc,
      setAttribute(k, v) { this.attrs[k] = v; if (k === 'value') this.value = v; if (k === 'checked') this.checked = true; },
      append(...k) { this.children.push(...k); }, replaceChildren(...k) { this.children = k; },
      addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
      async fire(t) { for (const f of this.listeners[t] || []) await f({ target: this }); },
      getContext: () => ({ putImageData(img) { e.drawn = img; } }) };
    return e;
  };
  return doc;
}
const all = (e, out = []) => { out.push(e); for (const c of e.children || []) if (c && typeof c === 'object') all(c, out); return out; };
const memStore = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } }; };

/** The mode over the real maker, the real closer and nav.js; `answers` is what the person presses when asked, in order (the askdialog's result). */
function setup({ store = memStore(), answers = [] } = {}) {
  const doc = fakeDom(), layer = doc.createElement('section'), slab = doc.createElement('button'), asked = [], modes = [];
  layer.hidden = true; slab.hidden = true;
  const loadCjs = async (p) => {
    if (p === 'app/texmaker/index.js') return require('../texmaker/index.js');
    if (p === 'app/askdialog.js') return { askChoice: async (d, q) => { asked.push(q); return answers.shift(); } };
    throw new Error(`unexpected load ${p}`);
  };
  const mode = mountTexturesMode({ doc, layer, slab, setMode: (m) => modes.push(m), loadCjs, nav, closer, store, log: () => {} });
  const edit = (value) => { const input = all(layer).filter((e) => e.tag === 'input' && e.attrs.type === 'number')[0]; input.value = String(value); return input.fire('change'); };
  const note = () => all(layer).find((e) => e.className === 'tx-note');
  return { doc, layer, slab, mode, store, asked, modes, edit, note };
}

test('state: opens on the kept text, else the preset; unsaved only when the text differs from what it opened on', () => {
  assert.equal(createTexturesState({ store: memStore() }).start(), START);
  assert.equal(createTexturesState({ store: null }).start(), START);
  assert.equal(createTexturesState({ store: memStore({ [KEY]: '  ' }) }).start(), START, 'a blank kept text is nothing kept');
  const kept = T.serialize(T.PRESETS.lanes);
  const s = createTexturesState({ store: memStore({ [KEY]: kept }) });
  assert.equal(s.start(), kept);
  s.begin('a'); assert.equal(s.dirty(), false);
  s.edited('b'); assert.equal(s.dirty(), true);
  s.edited('a'); assert.equal(s.dirty(), false, 'edited back to where it opened: nothing unsaved');
});
test('state: Save keeps the text and clears unsaved; a store that refuses, or none, is a save that did not happen', () => {
  const store = memStore(), s = createTexturesState({ store });
  s.begin('a'); s.edited('b');
  assert.deepEqual(s.save(), { ok: true, message: null }); assert.equal(store.m.get(KEY), 'b'); assert.equal(s.dirty(), false);
  const full = createTexturesState({ store: { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } } });
  full.begin('a'); full.edited('b');
  const r = full.save(); assert.equal(r.ok, false); assert.match(r.message, /not saved: QuotaExceededError/); assert.equal(full.dirty(), true);
  const none = createTexturesState({ store: null }); none.begin('a'); none.edited('b');
  assert.equal(none.save().ok, false); assert.equal(none.dirty(), true);
});

test('entering: the maker mounts on the asphalt preset, the slab shows and the hub is told the mode', async () => {
  const t = setup();
  await t.mode.enter();
  assert.equal(t.mode.isOpen(), true); assert.equal(t.layer.hidden, false); assert.equal(t.slab.hidden, false); assert.deepEqual(t.modes, ['textures']);
  assert.equal(all(t.layer).find((e) => e.tag === 'textarea').value, T.serialize(T.PRESETS[START]));
  assert.equal(all(t.layer).filter((e) => e.tag === 'li').length, T.PRESETS[START].layers.length);
  await t.mode.enter(); assert.deepEqual(t.modes, ['textures'], 'a second press while open changes nothing');
});
test('nothing unsaved: ‹ HUB goes back at once, with no question, and the hub gets its tabs back', async () => {
  const t = setup();
  await t.mode.enter(); await t.slab.fire('click');
  assert.equal(t.asked.length, 0); assert.equal(t.mode.isOpen(), false); assert.equal(t.layer.hidden, true); assert.equal(t.slab.hidden, true);
  assert.deepEqual(t.modes, ['textures', null]);
});
test('unsaved work: Cancel stays put, with the edit still there and nothing kept', async () => {
  const t = setup({ answers: ['cancel'] });
  await t.mode.enter(); await t.edit(0.5); await t.slab.fire('click');
  assert.equal(t.asked.length, 1); assert.equal(t.asked[0].title, 'Save before leaving?');
  assert.deepEqual(t.asked[0].buttons.map((b) => b.value), ['discard', 'cancel', 'save']);
  assert.equal(t.mode.isOpen(), true); assert.equal(t.mode.state.dirty(), true); assert.equal(t.store.m.has(KEY), false);
});
test('unsaved work: Don\'t save goes back and keeps nothing; the next visit opens on the preset again', async () => {
  const t = setup({ answers: ['discard'] });
  await t.mode.enter(); await t.edit(0.5); await t.slab.fire('click');
  assert.equal(t.mode.isOpen(), false); assert.equal(t.store.m.has(KEY), false);
  await t.mode.enter(); assert.equal(all(t.layer).find((e) => e.tag === 'textarea').value, T.serialize(T.PRESETS[START]));
});
test('unsaved work: Save keeps the text and goes back; the next visit opens on it, with nothing unsaved', async () => {
  const t = setup({ answers: ['save'] });
  await t.mode.enter(); await t.edit(0.5);
  const edited = all(t.layer).find((e) => e.tag === 'textarea').value;
  assert.match(edited, /"amount": 0\.5,/);
  await t.slab.fire('click');
  assert.equal(t.mode.isOpen(), false); assert.equal(t.store.m.get(KEY), edited);
  await t.mode.enter();
  assert.equal(all(t.layer).find((e) => e.tag === 'textarea').value, edited); assert.equal(t.mode.state.dirty(), false);
});
test('a save the store refuses stays in the mode and says why', async () => {
  const store = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } };
  const t = setup({ store, answers: ['save'] });
  await t.mode.enter(); await t.edit(0.5); await t.slab.fire('click');
  assert.equal(t.mode.isOpen(), true); assert.match(t.note().textContent, /^The texture was not saved: QuotaExceededError/); assert.equal(t.note().hidden, false);
});
test('a kept text the maker cannot read opens the preset, says so, and is not touched', async () => {
  const t = setup({ store: memStore({ [KEY]: '{nope' }) });
  await t.mode.enter();
  assert.equal(all(t.layer).find((e) => e.tag === 'textarea').value, T.serialize(T.PRESETS[START]));
  assert.match(t.note().textContent, /^Your kept texture could not be read \(BAD_TEXT: /);
  assert.equal(t.store.m.get(KEY), '{nope'); assert.equal(t.mode.state.dirty(), false);
});
test('the window\'s X asks only while the mode holds unsaved work, and its Save is the mode\'s', async () => {
  const t = setup({ answers: ['cancel'] });
  assert.equal(t.mode.closeAsk(), null, 'closed: the X closes as before'); assert.equal(t.mode.save(), true);
  await t.mode.enter(); assert.equal(await t.mode.closeAsk(), null, 'nothing unsaved');
  await t.edit(0.5); assert.equal(await t.mode.closeAsk(), 'cancel'); assert.equal(t.asked[0].title, 'Save before closing?');
  assert.equal(t.mode.save(), true); assert.equal(t.store.m.has(KEY), true);
});
test('mounting refuses what it needs and was not given, by name', () => {
  const doc = fakeDom(), layer = doc.createElement('section'), slab = doc.createElement('button');
  assert.throws(() => mountTexturesMode({ doc, layer, slab: null, loadCjs: () => {}, nav, closer }), /TEXTURES_MOUNT: .*HUB slab/);
  assert.throws(() => mountTexturesMode({ doc, layer, slab, nav, closer }), /TEXTURES_MOUNT: .*loadCjs/);
  assert.throws(() => mountTexturesMode({ doc, layer, slab, loadCjs: () => {}, nav: {}, closer }), /TEXTURES_MOUNT: .*makeLeave/);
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
  assert.match(page, /T180HubTextures\.mountTexturesMode\(\{ doc: document, layer: \$\('#textures-mode'\), slab: \$\('#hub-slab'\), loadCjs: loadApp, nav: H, closer: \{ makeCloseHandler \}/);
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
