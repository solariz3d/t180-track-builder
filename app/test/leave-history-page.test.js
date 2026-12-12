'use strict';
// LEAVING THE BUILDER BY ANY WAY OUT (L361, packet_l361_history_back_2026-12-12), tested on the real page (app/index.html) in HEADLESS Chrome (never a
// window), served from this checkout. The app's one window opens on the hub, and the hub's Build goes to the builder (app/home/nav.js toBuilder). Until
// L361 both ways kept a history entry, so with a piece placed a history step back (history.back(), the mouse's back button, Alt+Left in the app's
// webview) left the builder for the hub with no question, and the autosave due within its 1.5 s was never written. And ‹ HUB with no changes cleared a
// crash recovery the user had not answered (closeCleanup -> cleanExit).
//
//   1  a history step back after a piece is placed: the builder stays, the piece kept (the window's history holds no other page)
//      (the mouse's back button and Alt+Left are steps back the same way in the app's webview, WebView2's browser keys; headless Chrome sent them
//      by CDP navigates on neither, even with an entry behind, so they are no row here: row 1 is the step they take)
//   2  a crash recovery offered and not answered, ‹ HUB with no changes: the hub opens with no question, and the recovery is still there
//   3  a reload with an edit inside the autosave's 1.5 s: the autosave carries the edit (the page writes it as it goes)
//   4  ‹ HUB with a piece placed asks; Cancel stays; Don't save goes, leaving an autosave with the piece; Save with a name saves and goes
//
// The native side is a stand-in at the boundary: invoke writes and reads the autosave in sessionStorage (it survives the page's own navigations) and
// logs every command, so a row reads what reached the native side across a leave. node --test app/test/leave-history-page.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path');
const { chromePath, launchChrome, connect } = require('./soundrender.js');
const D = require('../../src/core/document.js');

const REPO = path.join(__dirname, '..', '..');
const CHROME = chromePath();
const skip = CHROME ? false : 'no Chrome here (set CHROME_PATH): leaving the builder is tested in headless Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.cjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };

// the native side's stand-in: the autosave kept in sessionStorage as the app keeps it on disk, every command logged
const STAND = `window.__TAURI__ = { core: { invoke: (cmd, a) => {
  const log = JSON.parse(sessionStorage.getItem('t180calls') || '[]'); log.push({ cmd, text: a && typeof a.text === 'string' ? a.text : null, at: location.pathname }); sessionStorage.setItem('t180calls', JSON.stringify(log));
  if (cmd === 'save_autosave') { sessionStorage.setItem('t180auto', a.text); return Promise.resolve(null); }
  if (cmd === 'open_autosave') return Promise.resolve(sessionStorage.getItem('t180auto'));
  if (cmd === 'clear_autosave') { sessionStorage.removeItem('t180auto'); return Promise.resolve(null); }
  if (/^list_/.test(cmd)) return Promise.resolve([]);
  return Promise.resolve(null); } }, event: { listen: () => Promise.resolve(() => {}) } };`;

let srv, ch, ws, dir, origin, send, ev;
test.before(async () => {
  if (skip) return;
  srv = http.createServer((q, s) => {
    const p = path.normalize(path.join(REPO, decodeURIComponent(q.url.split('?')[0])));
    if (!p.startsWith(REPO)) { s.writeHead(403); s.end(); return; }
    fs.readFile(p, (e, b) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); s.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  origin = `http://127.0.0.1:${srv.address().port}`;
  let tgt; ({ ch, dir, tgt } = await launchChrome(CHROME, ['--window-size=1400,860'], 't180leave-'));
  ({ ws, send } = await connect(tgt.webSocketDebuggerUrl));
  ev = async (expr) => { const d = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true }); if (!d.result || d.result.exceptionDetails) throw new Error(`page: ${JSON.stringify(d.result ? d.result.exceptionDetails : d).slice(0, 500)}`); return d.result.result.value; };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 860, deviceScaleFactor: 1, mobile: false });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: STAND });
});
test.after(async () => { try { ws && ws.close(); } catch (e) { /* closing */ } if (ch) ch.kill(); if (srv) srv.close(); await sleep(300); try { dir && fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Chrome may hold it */ } });

const where = async () => { for (let i = 0; i < 20; i++) { try { return await ev('return location.pathname;'); } catch (e) { await sleep(100); } } return null; };
const ready = async () => {
  for (let i = 0; i < 150; i++) { await sleep(200); try { if (await ev("return document.documentElement.dataset.menubar === 'ready';")) break; } catch (e) { /* loading */ } }
  assert.equal(await ev("return document.documentElement.dataset.menubar || 'not mounted';"), 'ready', 'the builder mounted');
  await ev("document.title = 'zz-headless-test'; const b = [...document.querySelectorAll('#guide button')].find((x) => x.textContent.trim() === '✕'); if (b) b.click(); return true;");
};
/** the window as the app has it: the hub is its first and only page (a stand-in at app/home/, so nav.js's own path resolves), then the hub's Build
 *  (nav.js toBuilder, as app/home/page.js calls it), then the builder mounted. `auto` is an autosave left by a crash, or null. */
async function openBuilder(auto = null) {
  await send('Page.navigate', { url: `${origin}/app/home/nav.js` }); await sleep(300);
  await ev(`sessionStorage.clear(); localStorage.clear(); ${auto ? `sessionStorage.setItem('t180auto', ${JSON.stringify(auto)});` : ''} return true;`);
  await send('Page.resetNavigationHistory');
  await ev("const s = document.createElement('script'); s.src = 'nav.js'; await new Promise((r, j) => { s.onload = r; s.onerror = j; document.head.appendChild(s); }); window.T180Home.toBuilder(location); return true;");
  await sleep(300);
  await ready();
  await ev("sessionStorage.setItem('t180calls', '[]'); return true;");
}
const extend = () => ev("const b = [...document.querySelectorAll('#palette button')].find((x) => x.textContent.trim() === 'Extend'); b.click(); await new Promise((r) => setTimeout(r, 200)); return true;");
const asked = () => ev("return /Save before leaving\\?/.test(document.body.innerText);");
const calls = () => ev("return JSON.parse(sessionStorage.getItem('t180calls') || '[]').map((c) => c.cmd);");
const autosave = () => ev("return sessionStorage.getItem('t180auto');");
const piecesIn = (auto) => (auto ? D.parse(JSON.parse(auto).doc).pieces.length : null);
const dirty = () => ev("return /•/.test(document.getElementById('status').textContent);");

test('row 1: a history step back after a piece is placed leaves the builder where it is, the piece kept', { skip }, async () => {
  await openBuilder(); await extend();
  assert.equal(await dirty(), true, 'control: the piece is placed and not saved');
  await ev('history.back(); return true;'); await sleep(1500);
  assert.equal(await where(), '/app/index.html', 'still in the builder');
  assert.equal(await dirty(), true, 'the placed piece is still there, unsaved');
});

test('row 2: ‹ HUB with no changes while a crash recovery is offered goes with no question, and the recovery is still there', { skip }, async () => {
  const { createCoreShell } = require('../core/coreshell.js');
  const s = await createCoreShell({ brushFn: null, autosaveMs: 0 }); s.extend({ length: 150 }); s.extend({ length: 150 });
  const crashed = JSON.stringify({ schema: 1, kind: 'core', name: null, doc: D.serialize(s.getState().history.present) });
  await openBuilder(crashed);
  assert.match(await ev('return document.body.innerText;'), /A track from your last session was not saved/, 'control: the recovery is offered');
  assert.equal(await dirty(), false, 'control: nothing changed in this session');
  await ev("document.getElementById('hub-slab').click(); return true;"); await sleep(1500);
  assert.equal(await where(), '/app/home/index.html', 'the hub opened');
  assert.equal((await calls()).includes('clear_autosave'), false, 'nothing cleared the autosave');
  assert.equal(await autosave(), crashed, 'the crash recovery is still there to offer');
});

test('row 3: a reload inside the autosave\'s 1.5 s keeps the edit in the autosave', { skip }, async () => {
  await openBuilder(); await extend(); await extend();
  await send('Page.reload'); await sleep(300); await ready();
  assert.equal(piecesIn(await autosave()), 2, 'the autosave carries both pieces');
  assert.match(await ev('return document.body.innerText;'), /A track from your last session was not saved[^\n]*2 pieces/, 'and the builder offers them');
});

test('row 4: ‹ HUB with a piece placed asks; Cancel stays; Don\'t save goes with the piece in the autosave; Save with a name saves and goes', { skip }, async () => {
  const hub = async () => { await ev("document.getElementById('hub-slab').click(); return true;"); await sleep(600); };
  const answer = (label) => ev(`const b = [...document.querySelectorAll('.ask-card button')].find((x) => x.textContent.trim() === ${JSON.stringify(label)}); b.click(); return true;`).then(() => sleep(1500));
  await openBuilder(); await extend();
  await hub(); assert.equal(await asked(), true, 'the question shows');
  await answer('Cancel');
  assert.deepEqual([await where(), await dirty()], ['/app/index.html', true], 'Cancel stays, the piece unsaved');
  await hub(); await answer("Don't save");
  assert.equal(await where(), '/app/home/index.html', "Don't save goes to the hub");
  assert.equal(piecesIn(await autosave()), 1, 'leaving an autosave with the piece');
  await openBuilder(); await extend();
  await ev("document.getElementById('name').value = 'kept'; return true;");
  await hub(); await answer('Save');
  assert.equal(await where(), '/app/home/index.html', 'Save goes to the hub');
  assert.ok((await calls()).includes('save_track'), 'once the track was saved');
});
