// home-world-pause.test.js: node --test app/test/home-world-pause.test.js
// THE WORLD PAUSES UNDER A MODE (L322 A): the hub's page (app/home/index.html, page.js) tells the world whether it shows, through the world contract's
// show(on): true on the Drive tab with no mode over it, false under Media, Settings and the Textures mode, and true again when Drive shows. What the
// world does with the word is app/test/world-loop.test.js's. The whole page runs in HEADLESS Chrome (never a window; --mute-audio through the shared
// launcher; the page titled zz-headless-test) on demo.js's stand-in answers and its stand-in world, which keeps every word it was given. Skipped,
// with the reason, where there is no Chrome.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path');
const { chromePath, launchChrome } = require('./soundrender.js');

const REPO = path.join(__dirname, '..', '..');
const CHROME = chromePath();
const skip = CHROME ? false : 'no Chrome here (set CHROME_PATH): the hub page is tested in headless Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml' };

let srv, ch, ws, dir, base, send, ev, errors = [], loads = 0;   // loads: each load its own address, so a load that changes only the hash still reloads
test.before(async () => {
  if (skip) return;
  srv = http.createServer((q, s) => {
    const p = path.normalize(path.join(REPO, decodeURIComponent(q.url.split('?')[0])));
    if (!p.startsWith(REPO)) { s.writeHead(403); s.end(); return; }
    fs.readFile(p, (e, b) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); s.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}/app/home/index.html`;
  let tgt; ({ ch, dir, tgt } = await launchChrome(CHROME, ['--hide-scrollbars', '--window-size=1400,860'], 't180wp-'));
  ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('the DevTools socket failed')); });
  let id = 0; const pend = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text); };
  send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  ev = async (expr) => { const d = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true }); if (!d.result || d.result.exceptionDetails) throw new Error(`page: ${JSON.stringify(d.result ? d.result.exceptionDetails : d).slice(0, 500)}`); return d.result.result.value; };
  await send('Runtime.enable'); await send('Page.enable');
});
test.after(async () => { try { ws && ws.close(); } catch (e) { /* closing */ } if (ch) ch.kill(); if (srv) srv.close(); await sleep(300); try { dir && fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Chrome may hold it */ } });

/** the hub on demo.js's answers with its stand-in world, at `hash`, scanned */
async function load(hash = 'drive') {
  errors = [];
  await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 860, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${base}?demo=ok&world=0&load=${++loads}#${hash}` });
  for (let i = 0; i < 100; i++) { await sleep(100); try { if (await ev("return !!(window.__home && window.__home.state.scan.status === 'done' && window.__world)")) break; } catch (e) { /* loading */ } }
  await ev("document.title = 'zz-headless-test'; return true;");
}
const words = () => ev('return window.__world.shows.slice();');
const last = async () => { const w = await words(); return w[w.length - 1]; };
const press = (tab) => ev(`document.querySelector('.tab[data-tab="${tab}"]').click(); return true;`);
async function until(expr, what) { for (let i = 0; i < 50; i++) { if (await ev(`return !!(${expr});`)) return; await sleep(100); } throw new Error(`timed out waiting for ${what}`); }

test('the tabs: the world shows on Drive and is told it does not under Media and Settings, and shows again back on Drive', { skip }, async () => {
  await load('drive');
  assert.equal(await last(), true, 'opened on Drive: shown');
  await press('media'); assert.equal(await last(), false, 'Media covers it');
  await press('settings'); assert.equal(await last(), false, 'Settings covers it');
  await press('drive'); assert.equal(await last(), true, 'back on Drive: shown');
  assert.deepEqual(errors, []);
});

test('the hub opened on another tab tells the world at once that it does not show', { skip }, async () => {
  await load('settings');
  assert.deepEqual(await words(), [false]);
  await press('drive'); assert.equal(await last(), true);
});

test('the Textures mode: entering it tells the world it does not show (the tab under it is still Drive), and ‹ HUB back shows it', { skip }, async () => {
  await load('drive');
  await press('textures');
  await until("document.body.dataset.mode === 'textures'", 'the Textures mode');
  assert.equal(await ev('return document.body.dataset.tab;'), 'drive', 'a mode, not a tab: the Drive tab stays under it');
  assert.equal(await last(), false, 'Textures covers it');
  await ev("document.getElementById('hub-slab').click(); return true;");
  await until('!document.body.dataset.mode', 'the hub back');
  assert.equal(await last(), true, 'back from Textures: shown');
  assert.deepEqual(errors, []);
});
