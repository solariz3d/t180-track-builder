// preview-world.test.js: node --test app/test/preview-world.test.js   (headless Chrome, under a minute)
// THE LAND UNDER THE ROAD IS BEHIND A SWITCH (app/preview/index.js, ?world=1 in the page's address). The page is the real one (app/index.html), served from this checkout, and
// every file it asks for is written down by the server. Skipped, with the reason, where there is no Chrome (CHROME_PATH or the usual place).
//   1  with the switch off, which is how it ships, no file of the world is asked for: not worldview.js, nothing of app/home/world, nothing of three
//   2  with it on they are, so row 1's list can see them; and whether or not this browser can show the land, the builder itself is up
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path');
const { chromePath, launchChrome, connect } = require('./soundrender.js');

const REPO = path.join(__dirname, '..', '..');
const CHROME = chromePath();
const skip = CHROME ? false : 'no Chrome here (set CHROME_PATH): the page is opened in headless Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css' };
const WORLD = /^\/app\/(home\/world\/|vendor\/three\/|preview\/worldview\.js)/;

let srv, ch, ws, dir, base, send, asked = [];
const ev = async (expr) => { const d = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true }); if (!d.result || d.result.exceptionDetails) throw new Error(`page: ${JSON.stringify(d).slice(0, 400)}`); return d.result.result.value; };
test.before(async () => {
  if (skip) return;
  srv = http.createServer((q, s) => {
    const url = decodeURIComponent(q.url.split('?')[0]), p = path.normalize(path.join(REPO, url)); asked.push(url);
    if (!p.startsWith(REPO)) { s.writeHead(403); s.end(); return; }
    fs.readFile(p, (e, b) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); s.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}`;
  let tgt; ({ ch, dir, tgt } = await launchChrome(CHROME, ['--window-size=1000,700', '--enable-unsafe-webgpu'], 't180pw-'));
  ({ ws, send } = await connect(tgt.webSocketDebuggerUrl));
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "document.title = 'zz-headless-test';" });
});
test.after(async () => { try { ws && ws.close(); } catch (e) { /* closing */ } if (ch) ch.kill(); if (srv) srv.close(); await sleep(300); try { dir && fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Chrome lets go late */ } });

/** open the page, wait until the preview says its view in the HUD, then a little longer; what it asked for */
async function open(query) {
  asked = []; await send('Page.navigate', { url: `${base}/app/index.html${query}` });
  let hud = null;
  for (let i = 0; i < 100 && !hud; i++) { await sleep(200); try { hud = await ev("document.title = 'zz-headless-test'; const h = document.querySelector('.preview-hud'); return h && / view /.test(h.textContent) ? h.textContent : null;"); } catch (e) { /* loading */ } }
  assert.ok(hud, 'the preview came up'); await sleep(2500);
  return asked.slice();
}

test('with the switch off no file of the world is asked for', { skip }, async () => {
  assert.deepEqual((await open('')).filter((u) => WORLD.test(u)), []);
});

test('with the switch on the world is asked for, and the builder is up either way', { skip }, async () => {
  const got = await open('?world=1');
  for (const u of ['/app/preview/worldview.js', '/app/home/world/outside/desert.js']) assert.ok(got.includes(u), `${u} was not asked for`);
  assert.ok(await ev("return document.querySelectorAll('#preview canvas').length > 0 && !!document.querySelector('#palette input');"), 'the builder is not up');
});
