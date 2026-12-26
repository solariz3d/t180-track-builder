// own-environment-page.test.js: node --test app/test/own-environment-page.test.js   (headless Chrome with WebGPU, under a minute)
// SOMEBODY BRINGS A SCENE IN, on the real page (app/index.html) with a stand-in for the app's native side that keeps files in memory: a good file gets a row, stands under the track and is there again
// when the saved track is opened; a bad one leaves everything as it was and says why.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path');
const { chromePath, launchChrome, connect } = require('./soundrender.js');
const { glbOf, valley, plate } = require('./fixtures/own-environment.js');
const CHROME = chromePath(), REPO = path.join(__dirname, '..', '..'), skip = CHROME ? false : 'no Chrome here (set CHROME_PATH): the page is opened in headless Chrome', sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css' };
const CSP = Object.entries(JSON.parse(fs.readFileSync(path.join(REPO, 'src-tauri', 'tauri.conf.json'), 'utf8')).app.security.csp).map(([k, v]) => `${k} ${v}`).join('; ').replace("script-src 'self'", "script-src 'self' 'unsafe-inline'").replace(/'sha256-[^']+'/, '');
const outside = plate(); outside.json.images = [{ uri: 'stolen.png' }];
const FILES = { good: glbOf(valley()), broken: glbOf(valley()).slice(0, 5000), outside: glbOf(outside) };

let srv, ch, ws, dir, base, send, asked = [];
const ev = async (expr) => { const d = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true }); if (!d.result || d.result.exceptionDetails) throw new Error(`page: ${JSON.stringify(d).slice(0, 400)}`); return d.result.result.value; };
const until = async (expr, what) => { for (let i = 0; i < 150; i++) { try { const v = await ev(expr); if (v) return v; } catch (e) { /* loading */ } await sleep(200); } throw new Error(`waited 30 s for ${what}`); };
const standIn = () => { const kept = () => JSON.parse(sessionStorage.getItem('kept') || '{}'), put = (k, v) => { const a = kept(); if (v === null) delete a[k]; else a[k] = v; sessionStorage.setItem('kept', JSON.stringify(a)); };
  let incoming = null; const file = async (n) => new Uint8Array(await (await fetch(`/files/${n}`)).arrayBuffer());
  const does = { list_tracks: () => Object.keys(kept()).filter((k) => k.startsWith('t/')).map((k) => k.slice(2)), save_track: (a) => put(`t/${a.name}`, a.text), open_track: (a) => kept()[`t/${a.name}`], list_pieces: () => [], list_track_backups: () => [], environments_here: () => [],
    own_environments: () => Object.keys(kept()).filter((k) => k.startsWith('e/')).map((k) => kept()[k]), environment_pick: () => { const n = sessionStorage.getItem('next'); incoming = n; return n ? { name: n === 'good' ? 'My_Green Valley' : n, size: 1 } : null; }, environment_drop: () => { incoming = null; },
    environment_read: async (a) => { const b = await file(a.world ? kept()[`f/${a.world}/${a.file}`] : incoming), part = b.slice(a.from, a.from + a.len), out = new Uint8Array(16 + part.length); new DataView(out.buffer).setBigUint64(8, BigInt(b.length), true); out.set(part, 16); return out.buffer; },
    environment_keep: (a) => { put(`e/${a.world}`, a.about); const p = JSON.parse(a.about).pieces[0]; if (p) { put(`f/${a.world}/${p.file}`, incoming); incoming = null; } }, environment_add: (a) => { put(`f/${a.world}/${a.file}`, incoming); incoming = null; }, environment_write: (a) => put(`e/${a.world}`, a.about), environment_rename: (a) => { const v = JSON.parse(kept()[`e/${a.world}`]); v.name = a.name; put(`e/${a.world}`, JSON.stringify(v)); }, environment_remove: (a) => { put(`e/${a.world}`, null); } };
  window.__TAURI__ = { core: { invoke: async (c, a) => { const r = does[c] ? await does[c](a || {}) : null; return r === undefined ? null : r; } } }; };
test.before(async () => {
  if (skip) return;
  srv = http.createServer((q, s) => { const url = decodeURIComponent(q.url.split('?')[0]), f = /^\/files\/(\w+)$/.exec(url), p = path.normalize(path.join(REPO, url)); asked.push(url);
    if (f) { s.writeHead(200, { 'content-type': 'application/octet-stream' }); s.end(Buffer.from(FILES[f[1]])); return; } if (!p.startsWith(REPO)) { s.writeHead(403); s.end(); return; }
    fs.readFile(p, (e, b) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store', 'content-security-policy': CSP }); s.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}`;
  let tgt; ({ ch, dir, tgt } = await launchChrome(CHROME, ['--window-size=1200,800', '--enable-unsafe-webgpu', '--mute-audio'], 't180oe-')); ({ ws, send } = await connect(tgt.webSocketDebuggerUrl));
  await send('Runtime.enable'); await send('Page.enable'); await send('Page.addScriptToEvaluateOnNewDocument', { source: `document.title = 'zz-headless-test'; (${standIn})();` });
});
test.after(async () => { try { ws && ws.close(); } catch (e) { /* closing */ } if (ch) ch.kill(); if (srv) srv.close(); await sleep(300); try { dir && fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Chrome lets go late */ } });
const open = async () => { await send('Page.navigate', { url: `${base}/app/index.html?new=1` }); await until("return !!document.querySelector('.env-add');", 'the list'); };
const add = async (n) => { await ev(`sessionStorage.setItem('next', '${n}'); document.querySelector('.env-add').click();`); };
const names = "[...document.querySelectorAll('.env .env-name')].map((e) => e.textContent)", word = "document.querySelector('.env-word').textContent";

test('a broken file leaves the list as it was, with a line that says what to do', { skip }, async () => {
  await open(); await add('broken'); assert.match(await until(`const t = ${word}; return /again/.test(t) && t;`, 'the line'), /cut short.*Export it from Blender again/); assert.deepEqual(await ev(`return ${names};`), ['Empty', 'Add environment']);
});
test('a file that points outside itself is refused, and nothing is asked for there', { skip }, async () => {
  asked = []; await add('outside'); await until(`return /nothing outside it/.test(${word});`, 'the line'); assert.equal(asked.some((u) => /stolen/.test(u)), false);
});
test('a good file gets a row with its name, its size and a picture of itself', { skip }, async () => {
  await add('good'); await until("return document.querySelectorAll('.env-item').length === 2;", 'the row'); assert.deepEqual(await ev(`return ${names};`), ['Empty', 'My Green Valley', 'Add environment']);
  assert.match(await ev("return document.querySelector('.env-item.on .env-says').textContent;"), /^1\.2 km across, 12,836 triangles\.$/); assert.ok(await ev("return document.querySelector('.env-item.on img').src.startsWith('data:image/jpeg') && document.querySelector('.env-item.on img').src.length > 8000;"));
});
test('the same file again is known', { skip }, async () => { await add('good'); await until(`return /here already/.test(${word});`, 'the line'); assert.equal(await ev("return document.querySelectorAll('.env-item').length;"), 2); });
test('picked, it stands under the new track and one can click its ground', { skip }, async () => {
  await ev("document.querySelector('.env-item.on .env-row').click();"); await until("return document.querySelectorAll('.preview-world').length === 1 && !!document.querySelector('.start-line');", 'the environment');
  assert.match(await ev("return document.querySelector('.start-line').textContent;"), /Click the ground/);
});
test('the saved track opens in it again after the builder is closed, and says so in a line once it is removed', { skip }, async () => {
  await ev("document.querySelector('#name').value = 'mine'; document.querySelector('#save').click();"); await until(`const k = JSON.parse(sessionStorage.getItem('kept')), t = Object.keys(k).filter((n) => n.startsWith('t/')).map((n) => JSON.parse(k[n]))[0]; return !!t && /^own-/.test(t.world) && t.environment.name === 'My Green Valley';`, 'the save');
  const openIt = async () => { await ev("document.querySelector('.env-row').click(); document.querySelector('#m-file').open = true; document.querySelector('#open .menu-list-head').click();"); await until("const r = document.querySelector('#open .menu-row'); if (r) r.click(); return !!r;", 'the saved track'); };
  await open(); await openIt(); await until("return document.querySelectorAll('.preview-world').length === 1 && !!document.querySelector('.start-line');", 'the environment again');
  await ev("document.querySelector('#new').click();"); await ev("[...document.querySelectorAll('.env-item')].pop().querySelector('.env-row').dispatchEvent(new PointerEvent('pointerenter')); [...document.querySelectorAll('.env-item.on .env-tools button')].pop().click();"); assert.match(await until("const t = document.querySelector('.env-item.on .env-tools .env-says'); return t && t.textContent;", 'the question'), /One saved track lies in it/);
  await ev("document.querySelector('.env-item.on .env-tools button').click();"); await until("return document.querySelectorAll('.env-item').length === 1;", 'the row to go');
  assert.match(await ev("return document.querySelector('.env-away').textContent;"), /drawn in My Green Valley, which is not on this PC/); assert.equal(await ev("return document.querySelectorAll('.preview-world').length;"), 0);
});
