// home-windows.test.js: node --test app/test/home-windows.test.js. ONE WINDOW for the hub and the builder (L315 addendum 2): the app's one window opens on the
// hub, Build navigates it to the builder, and the builder's HUB slab navigates it back after the builder's own unsaved-work question (app/home/nav.js makeLeave
// over the REAL app/closer.js). Also: the hub's page loads only the app's own files, wears the builder's looks (its tokens are index.html's, and its look is
// read as boot.js says), and keeps the car slot (addendum 1).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const closer = require('../closer.js');
const { toBuilder, makeLeave, BUILDER_FROM_HUB, HUB_FROM_BUILDER } = require('../home/nav.js');
const { mountBar } = require('../menubar/menubar.js');
const { settingsItems } = require('../menubar/items.js');
const TH = require('../lib/theme.js');

const ROOT = path.join(__dirname, '..', '..');
const APP = path.join(ROOT, 'app');
const HOME = path.join(APP, 'home');
const conf = JSON.parse(fs.readFileSync(path.join(ROOT, 'src-tauri', 'tauri.conf.json'), 'utf8'));
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');

test('one window: the app declares the one window `main`, and it opens on the hub', () => {
  const w = conf.app.windows;
  assert.deepEqual(w.map((x) => x.label), ['main']);
  assert.equal(w[0].url, 'app/home/index.html');
  // AMENDED: the rule changed: the config names the window and the program makes it, once, as it starts, for its browser switches are decided at each start (store.rs)
  assert.equal(w[0].create, false, 'made by the program and not a second time by the config');
  const lib = read(ROOT, 'src-tauri', 'src', 'lib.rs'), store = read(ROOT, 'src-tauri', 'src', 'store.rs'), rust = fs.readdirSync(path.join(ROOT, 'src-tauri', 'src')).filter((x) => /\.rs$/.test(x)).map((x) => read(ROOT, 'src-tauri', 'src', x)).join('\n');
  assert.match(lib, /\.setup\(\|app\| \{\s*let w = store::open_window\(/, 'and it is made as the program starts');
  assert.equal(rust.split('WebviewWindowBuilder::').length - 1, 1, 'one place makes a window'); assert.match(store, /find\(\|w\| w\.label == "main"\)/);
  assert.ok(fs.existsSync(path.join(ROOT, w[0].url)));
  const caps = fs.readdirSync(path.join(ROOT, 'src-tauri', 'capabilities')).map((f) => JSON.parse(read(ROOT, 'src-tauri', 'capabilities', f)));
  assert.deepEqual(caps.flatMap((c) => c.windows).sort(), ['main'], 'every capability names the one window');
  assert.ok(!caps.some((c) => c.permissions.includes('core:webview:allow-create-webview-window')), 'nothing may make a second window');
});

test('the two pages name each other in the same window: the hub\'s Build goes to app/index.html, the HUB slab to app/home/index.html', () => {
  // AMENDED: the hub's Build now opens the builder on the question where the new track is built (app/core/environments.js)
  assert.equal(path.posix.join('app/home', BUILDER_FROM_HUB), 'app/index.html?new=1');
  assert.equal(path.posix.join('app', HUB_FROM_BUILDER), 'app/home/index.html');
  // AMENDED (L361): the rule changed: Build REPLACES the hub's page, so the builder has no page behind it for a history step back to reach unasked
  const went = [], added = []; toBuilder({ replace: (u) => went.push(u), assign: (u) => added.push(u) });
  assert.deepEqual([went, added], [[BUILDER_FROM_HUB], []]);
  assert.throws(() => toBuilder(null), /NAV_LOCATION/);
});

// the builder's leave, driven through the real close handler: answers in, navigations and saves out
function leaveWith({ answer = null, saved = true, askThrows = false, saveThrows = false } = {}) {
  const log = { went: 0, saves: 0, cleanups: 0, asks: 0 };
  const leave = makeLeave(closer, {
    go: () => { log.went++; },
    ask: async () => { log.asks++; if (askThrows) throw new Error('no dialog'); return answer; },
    save: async () => { log.saves++; if (saveThrows) throw new Error('disk'); return saved; },
    cleanup: async () => { log.cleanups++; },
    log: () => {},
  });
  return { leave, log };
}

test('leaving the builder with nothing unsaved goes to the hub, after the builder\'s cleanup', async () => {
  const { leave, log } = leaveWith({ answer: null });
  assert.equal(await leave(), true);
  assert.deepEqual(log, { went: 1, saves: 0, cleanups: 1, asks: 1 });
});

test('unsaved work: Cancel stays put, and nothing is saved or cleaned up', async () => {
  const { leave, log } = leaveWith({ answer: 'cancel' });
  assert.equal(await leave(), false);
  assert.deepEqual(log, { went: 0, saves: 0, cleanups: 0, asks: 1 });
});

test('unsaved work: Save goes once saved, and stays when the save did not happen (no name yet) or failed', async () => {
  const ok = leaveWith({ answer: 'save', saved: true });
  assert.equal(await ok.leave(), true); assert.deepEqual([ok.log.saves, ok.log.went], [1, 1]);
  const no = leaveWith({ answer: 'save', saved: false });
  assert.equal(await no.leave(), false); assert.deepEqual([no.log.saves, no.log.went, no.log.cleanups], [1, 0, 0]);
  const bad = leaveWith({ answer: 'save', saveThrows: true });
  assert.equal(await bad.leave(), false); assert.equal(bad.log.went, 0);
});

test('unsaved work: Don\'t save goes, through the same cleanup the X runs (which keeps the autosave for recovery)', async () => {
  const { leave, log } = leaveWith({ answer: 'discard' });
  assert.equal(await leave(), true);
  assert.deepEqual([log.saves, log.cleanups, log.went], [0, 1, 1]);
});

test('a question that cannot be asked goes, as the X does; a second press while the question is open is ignored', async () => {
  const t = leaveWith({ askThrows: true });
  assert.equal(await t.leave(), true);
  let answer; const log = { went: 0, asks: 0 };
  const leave = makeLeave(closer, { go: () => { log.went++; }, ask: () => { log.asks++; return new Promise((r) => { answer = r; }); }, log: () => {} });
  const first = leave(), second = await leave();
  assert.equal(second, false); assert.equal(log.asks, 1);
  answer('cancel'); assert.equal(await first, false); assert.equal(log.went, 0);
  assert.throws(() => makeLeave(closer, {}), /NAV_GO/);
  assert.throws(() => makeLeave(null, { go() {} }), /NAV_CLOSER/);
});

// a stand-in document for the menubar: enough for mountBar to place and wire the slab
function fakeDoc() {
  const listeners = {};
  const node = (tag) => ({ tag, id: '', type: '', textContent: '', title: '', disabled: false, ev: {}, attrs: {}, parentNode: null, setAttribute(k, v) { this.attrs[k] = String(v); },
    addEventListener(k, f) { (this.ev[k] = this.ev[k] || []).push(f); }, removeEventListener(k, f) { this.ev[k] = (this.ev[k] || []).filter((x) => x !== f); },
    remove() { if (this.parentNode) this.parentNode.kids = this.parentNode.kids.filter((x) => x !== this); this.parentNode = null; } });
  const bar = { kids: [], get firstChild() { return bar.kids[0] || null; }, insertBefore(n, ref) { n.parentNode = bar; bar.kids.splice(ref ? bar.kids.indexOf(ref) : bar.kids.length, 0, n); } };
  const h1 = node('h1'); h1.parentNode = bar; bar.kids.push(h1);   // the wordmark, the bar's first child before the slab
  const details = Object.assign(node('details'), { open: false }); details.parentNode = bar; bar.kids.push(details);
  return { doc: { createElement: node, addEventListener(k, f) { listeners[k] = f; }, removeEventListener(k) { delete listeners[k]; } }, bar, h1, details };
}

test('the builder\'s menubar puts a HUB slab first in the bar, before the wordmark, when the page gives toHub, and its click runs it; with no toHub there is none', async () => {
  const a = fakeDoc(); let asked = 0;
  const m = mountBar(a.doc, [{ details: a.details }], { toHub: async () => { asked++; } });
  const slab = a.bar.kids[0];
  assert.equal(slab.id, 'hub-slab'); assert.equal(slab.textContent, 'HUB'); assert.equal(slab.attrs['aria-label'], 'Back to the T-180 HUB');
  assert.deepEqual(a.bar.kids, [slab, a.h1, a.details], 'at the far left, before the wordmark (addendum 5: before the first menu it read as mid-bar)');
  await slab.ev.click[0]();
  assert.equal(asked, 1); assert.equal(slab.disabled, false, 'free again after the question');
  m.unmount(); assert.equal(a.bar.kids.includes(slab), false, 'unmounted with the bar');
  const b = fakeDoc(); mountBar(b.doc, [{ details: b.details }], {});
  assert.deepEqual(b.bar.kids, [b.h1, b.details]);
});

// AMENDED (L315 addendum 9, P's live run): ‹ HUB closes nothing, so its question is leaveAsk, "Save before leaving?", with closeAsk's answers and the same
// save; the X keeps closeAsk, "Save before closing?"
test('the builder\'s page builds toHub from nav.js over its own leaving question, its save and cleanup, and hands it to the menubar; the X keeps its closing question', () => {
  const html = read(APP, 'index.html');
  // AMENDED (L361): the rule changed: ‹ HUB REPLACES the builder's page (no page left behind it, nav.js), so its go is location.replace
  // AMENDED: the rule changed: a builder that lies inside the hub's page (builderframe.js) is taken away by it; only one opened by itself goes to the hub's page
  assert.match(html, /NAV\.makeLeave\(CL, \{ go: \(\) => \(inHub \? inHub\.leave\(\) : location\.replace\(NAV\.HUB_FROM_BUILDER\)\), ask: leaveAsk, save: closeSave, cleanup:/);
  assert.match(html, /installCloseHandler\(win, \(\) => closeCleanup, \{ ask: closeAsk, save: closeSave \}\)/, 'the X asks closeAsk');
  const body = (name) => { const i = html.indexOf(`const ${name} = async () => {`); assert.ok(i > 0, `${name} is on the page`); return html.slice(i, html.indexOf('\n  };', i)); };
  assert.match(body('closeAsk'), /title: 'Save before closing\?'/);
  assert.match(body('leaveAsk'), /title: 'Save before leaving\?'/);
  assert.doesNotMatch(body('leaveAsk'), /closing/, 'leaving the builder names no closing');
  const answers = (b) => (/buttons: (\[[^\]]*\])/.exec(b) || [])[1];
  assert.equal(answers(body('leaveAsk')), answers(body('closeAsk')), 'the same three answers, so closer.js reads them alike');
  assert.match(html, /say: \(t\) => \{ status\.textContent = t; \}, toHub,/);
});

test('the hub\'s page loads only the app\'s own files, with no inline script, and every file it names is there', () => {
  const html = read(HOME, 'index.html');
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length >= 5);
  for (const [, attrs, body] of scripts) {
    assert.equal(body.trim(), '', 'no inline script: the policy allows scripts from the app only');
    const src = /src="([^"]+)"/.exec(attrs)[1];
    assert.ok(!/^[a-z]+:/i.test(src), `a script from elsewhere: ${src}`);
    assert.ok(fs.existsSync(path.join(HOME, src)), `missing: ${src}`);
  }
  // a data: address carries its own bytes and names no file (the page's empty icon); any other link is a file and has to be there
  for (const [, href] of html.matchAll(/<link[^>]+href="([^"]+)"/g)) if (!/^data:/i.test(href)) assert.ok(fs.existsSync(path.join(HOME, href)), `missing: ${href}`);
  assert.ok(html.indexOf('src="boot.js"') < html.indexOf('<body'), 'the look is set in the head, before the first paint');
});

// AMENDED (L315 addendum 6, ruled 2026-12-09: one copy, not two kept equal): the hub carried a copy of the builder's :root, held equal here; both pages
// now link the one copy, app/lib/tokens.css, and the builder's shared controls, app/lib/chrome.css (design-tokens.test.js holds what the hub may add)
test('the hub wears every look the builder has, and both pages link the one copy of the tokens and controls, first, then their own rules, then the skins', () => {
  const linksOf = (html) => [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">|<style>/g)].map((m) => m[1] || '<style>');
  const hub = linksOf(read(HOME, 'index.html')), builder = linksOf(read(APP, 'index.html'));
  for (const look of TH.LOOKS) assert.ok(hub.includes(`../themes/${look}.css`), `the hub links ${look}.css`);
  // AMENDED (D707, pane E): the hub's own layout is now two files, home.css and its Settings page's settings/settings.css (L318); both stay
  // before the skins, so the skins still outrank the page
  // AMENDED (L318 landing, pane P): the Drive mode layer's drive/drive.css (L318 C) is the hub's third layout file, linked after home.css as its
  // header says; all three stay before the skins
  // AMENDED (L321, pane A): the Textures mode's textures/textures.css (app/home/textures/mode.js) is the hub's fourth layout file; all four stay before the skins
  // AMENDED: the Paint mode's paint/paint.css (app/home/paint/mode.js) is the fifth layout file, and the Content page's content/content.css (app/home/content/page.js) the sixth; all six stay before the skins
  assert.deepEqual(hub.slice(0, 8), ['../lib/tokens.css', '../lib/chrome.css', 'home.css', 'drive/drive.css', 'settings/settings.css', 'textures/textures.css', 'content/content.css', 'paint/paint.css'], 'the hub: the tokens, the controls, then its own layout');
  assert.ok(hub.slice(8).every((h) => h.startsWith('../themes/')), 'then the skins, which outrank the page');
  assert.deepEqual(builder.slice(0, 3), ['lib/tokens.css', 'lib/chrome.css', '<style>'], 'the builder: the same two files before its own <style>');
  assert.ok(builder.slice(3).every((h) => h.startsWith('themes/')), 'then the skins');
  assert.doesNotMatch(read(HOME, 'home.css'), /:root\s*\{/, 'the hub defines no tokens');
});

// --tex's url() resolves against the stylesheet that USES var(--tex) (measured, L315): tokens.css's ../themes/ is right from app/lib and app/home, and
// wrong from app/index.html's own <style>, so the builder's <style> uses no var(--tex); a use there would draw no tile in SIGIL (texture-page row 1 sees it)
test('the builder\'s own <style> uses no var(--tex): the tile resolves only from app/lib and app/home', () => {
  const style = /<style>([\s\S]*?)<\/style>/.exec(read(APP, 'index.html'))[1].replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(style, /var\(--tex\)/);
  assert.match(read(APP, 'lib/tokens.css'), /--tex: url\(\.\.\/themes\/tex\/sigil\.png\)/);
  assert.match(read(APP, 'lib/chrome.css'), /#left \{ background: var\(--tex\), /, 'the side panel\'s tiled ground is in chrome.css');
});

function boot(saved) {
  const attrs = {};
  const win = { localStorage: { getItem: (k) => (k === 't180.settings.theme' ? saved : null) },
    document: { documentElement: { setAttribute: (k, v) => { attrs[k] = v; }, removeAttribute: (k) => { delete attrs[k]; } } } };
  vm.runInNewContext(read(HOME, 'boot.js'), { window: win });
  return attrs['data-theme'] || null;
}
test('the hub wears its own look unless a look is chosen by name: a chosen look as named, sigil none; Random, nothing saved or unreadable text the hub\'s', () => {
  assert.equal(boot(null), 'hub');
  assert.equal(boot('"music"'), 'hub');
  assert.equal(boot('not json'), 'hub');
  assert.equal(boot('"neon"'), 'hub');
  for (const look of TH.LOOKS) assert.equal(boot(JSON.stringify(look)), look);
  assert.equal(boot('"sigil"'), null);
  assert.equal(new Set(TH.CHOICES.filter((c) => c !== 'music' && c !== 'sigil')).size, TH.LOOKS.length, 'boot.js knows every look the builder can save');
});
test('the hub offers the builder\'s themes: the same names in the same order as the builder\'s Settings ▸ Theme', () => {
  const win = { localStorage: { getItem: () => null }, document: { documentElement: { setAttribute() {}, removeAttribute() {} } } };
  vm.runInNewContext(read(APP, 'lib/tapename.js'), { window: win });   // AMENDED: what tape is called stands in a file of its own, which the page loads before boot.js
  vm.runInNewContext(read(HOME, 'boot.js'), { window: win });
  const menu = settingsItems({ settings: { get: (k, d) => d, set() {} } }), at = menu.findIndex((it) => it.section === 'Theme');
  const rows = menu.slice(at + 1, at + 1 + menu.slice(at + 1).findIndex((it) => it.section));
  assert.equal(rows.length, TH.CHOICES.length, 'the menu\'s Theme section was found whole');
  assert.deepEqual(Array.from(win.T180HubLook.NAMES).map((n) => n[1]), rows.map((it) => it.label));
  assert.deepEqual(Array.from(win.T180HubLook.NAMES).map((n) => n[0]).sort(), [...TH.CHOICES].sort());
});
test('a theme chosen in the hub where storage is blocked is worn for the session, and says it was not saved', () => {
  const attrs = {}, blocked = () => { throw new Error('blocked'); };
  const win = { localStorage: { getItem: blocked, setItem: blocked }, document: { documentElement: { setAttribute: (k, v) => { attrs[k] = v; }, removeAttribute: (k) => { delete attrs[k]; } } } };
  vm.runInNewContext(read(HOME, 'boot.js'), { window: win });
  assert.equal(win.T180HubLook.choose('glass'), false);
  assert.deepEqual([attrs['data-theme'], win.T180HubLook.saved()], ['glass', 'glass']);
  assert.throws(() => win.T180HubLook.choose('neon'), /HUB_THEME/);
  assert.equal(attrs['data-theme'], 'glass', 'a name that is no theme changes nothing');
});

// AMENDED (addendum 5): the r2 layout makes the car large, side by side with the track, so the slot is no longer 480 x 270: it fills its card's picture frame,
// its size the layout's and never its content's (contain: strict), so L316's canvas can replace the still without moving anything
// AMENDED (L318 landing, pane P; C's hand-back §4.3): the Drive page is the mode layer over the world (his 07:13, 11:09), so the slot is no longer #car-stage
// in a card's frame: it is drive/layer.js's world slot, #drive-world, put into the Drive page at mount, with the same rule (its size the layout's, contain: strict)
test('the world slot is one element with its own id (the world goes there), sized by the layout and never by its content, with no context menu on it', () => {
  const html = read(HOME, 'index.html'), layer = read(HOME, 'drive/layer.js'), css = read(HOME, 'drive/drive.css');
  assert.doesNotMatch(html, /id="car-stage"/, 'no second slot left in the page');
  assert.match(html, /<section class="page" data-tab="drive"><div class="streak"><\/div><\/section>/, 'the Drive page is empty until the layer mounts');
  assert.match(read(HOME, 'page.js'), /T180DriveLayer\.mount\(\$\('\.page\[data-tab="drive"\]'\)/, 'page.js mounts the layer on the Drive page');
  assert.match(layer, /slot\.id = 'drive-world';/);
  assert.match(css, /\.dm-world \{ position: absolute; inset: 0; contain: strict;/);
  assert.match(layer, /slot\.addEventListener\('contextmenu', noMenu\)/);
});

// ---- addendum 10 (his 06:41: "it should auto open the moment you click builder") ----
test('the hub\'s Build tab opens the builder at once: no Build page and no button in between; Paint and Textures are modes, no pages', () => {
  const html = read(HOME, 'index.html'), page = read(HOME, 'page.js');
  assert.match(html, /<button class="tab" role="tab" data-tab="build"/, 'the tab is there');
  assert.doesNotMatch(html, /<section class="page" data-tab="build"/, 'no Build page');
  assert.doesNotMatch(html, /id="open-builder"/, 'no Open the Track Builder button to press');
  assert.match(page, /const OPENS = \{ build: \(\) => openBuilder\(\), textures: \(\) => openTextures\(\), paint: \(\) => openPaint\(\) \};/);   // L321: Textures opens its mode the same way (home-textures.test.js)
  assert.match(page, /t\.onclick = \(\) => \(OPENS\[t\.dataset\.tab\] \? OPENS\[t\.dataset\.tab\]\(\) : go\(t\.dataset\.tab\)\)/);
  // AMENDED: the rule changed: Build no longer goes to another page, which threw the hub's world away; the builder's page is laid over the hub (builderframe.js)
  assert.match(page, /function openBuilder\(\) \{\r?\n  try \{ builder = builder \|\| H\.createBuilderFrame\(\{ doc: document, src: H\.BUILDER_FROM_HUB,/, 'through builderframe.js');
  // AMENDED: the rule changed: Paint had a "next" panel until it existed; now its tab opens the mode over the hub's world (paint/mode.js)
  assert.doesNotMatch(html, /<section class="page" data-tab="paint"/); assert.match(html, /<section id="paint-mode" hidden /);
  assert.doesNotMatch(page, /const ORDER = \[[^\]]*'build'/, 'build is no page, so an address ending #build opens Drive, never the builder');
});
