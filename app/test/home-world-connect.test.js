// home-world-connect.test.js: node --test app/test/home-world-connect.test.js
// THE WORLD IS NAMED (L353, the cut: exo_memory/loop/plan_hub_themes_2026-12-12.md section 5 item 1): connect({ home, invoke, active, world }) draws the named
// world, 'og' (the showroom ring, app/home/world/themes/og.js) when none is named, and a name with no world is refused AT ONCE, by a thrown
// WORLD_CONNECT, before anything starts (no canvas, no renderer), so the element can still be connected. L361: 'reflection' (the Reflection Point,
// themes/reflection.js) is a world it accepts; world.js imports it, so every row here also loads it. The hub's scan never finishes here, so a
// world that is accepted waits on it and draws nothing: no GPU is needed. In HEADLESS Chrome (never a window), titled zz-headless-test.
// Skipped, with the reason, where there is no Chrome.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path');
const { chromePath, launchChrome, connect } = require('./soundrender.js');

const REPO = path.join(__dirname, '..', '..');
const CHROME = chromePath();
const skip = CHROME ? false : 'no Chrome here (set CHROME_PATH): the world element is tested in headless Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const PAGE = '<!doctype html><meta charset="utf-8"><title>zz-headless-test</title><body></body>';

let srv, ch, dir, b;
const ev = async (body) => {
  const d = await b.send('Runtime.evaluate', { expression: `(async () => { ${body} })()`, awaitPromise: true, returnByValue: true });
  if (!d.result || d.result.exceptionDetails) throw new Error(`page: ${JSON.stringify(d.result && d.result.exceptionDetails && (d.result.exceptionDetails.exception || d.result.exceptionDetails.text))}`);
  return d.result.result.value;
};
// one fresh <t180-world>, connected with the given extra arguments (a JSON object's text); what came back: { threw } or { promise }, and whether a canvas went in
const tryConnect = (extra) => ev(`
  await import('/app/home/world/world.js'); await customElements.whenDefined('t180-world');
  const el = document.createElement('t180-world'); document.body.append(el);
  const home = { state: { scan: { status: 'scanning' }, cars: [], choice: {} }, subscribe: () => () => {} };   // a scan that never finishes
  const invoke = async () => { throw new Error('no native side here'); };
  const r = {};
  try { const p = el.connect({ home, invoke, ...${extra} }); r.promise = p instanceof Promise; } catch (e) { r.threw = e.message; }
  r.canvas = !!el.querySelector('canvas');
  if (r.threw) { try { el.connect({ home, invoke }); r.again = 'connected'; } catch (e) { r.again = e.message; } }
  el.dispose(); el.remove();
  return r;`);

test.before(async () => {
  if (skip) return;
  srv = http.createServer((q, s) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/connect.html') { s.writeHead(200, { 'content-type': 'text/html' }); s.end(PAGE); return; }
    const p = path.normalize(path.join(REPO, u));
    if (!p.startsWith(REPO)) { s.writeHead(403); s.end(); return; }
    fs.readFile(p, (e, buf) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); s.end(buf); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  let tgt; ({ ch, dir, tgt } = await launchChrome(CHROME, ['--hide-scrollbars', '--window-size=800,600'], 't180wc-'));
  b = await connect(tgt.webSocketDebuggerUrl);
  await b.send('Page.enable');
  await b.send('Page.navigate', { url: `http://127.0.0.1:${srv.address().port}/connect.html` });
  for (let i = 0; i < 100; i++) { try { if (await ev('return document.readyState === \'complete\' && document.title === \'zz-headless-test\';')) break; } catch (e) { /* navigating */ } await sleep(100); }
});
test.after(async () => { try { b && b.ws.close(); } catch (e) { /* closing */ } if (ch) ch.kill(); if (srv) srv.close(); await sleep(300); try { dir && fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Chrome may still hold it */ } });

test('a world with no such name is refused at once by WORLD_CONNECT, nothing started, and the element can still connect', { skip }, async () => {
  const r = await tryConnect('{ world: \'nope\' }');
  assert.deepEqual(r, { threw: 'WORLD_CONNECT: no world \'nope\'', canvas: false, again: 'connected' });
});

test('a name on Object.prototype is not a world', { skip }, async () => {
  for (const w of ['toString', 'constructor', '__proto__', 'hasOwnProperty']) {
    const r = await tryConnect(`{ world: ${JSON.stringify(w)} }`);
    assert.equal(r.threw, `WORLD_CONNECT: no world '${w}'`, `world ${w}`);
  }
});

test('og is the world when none is named, and when it is named', { skip }, async () => {
  assert.deepEqual(await tryConnect('{}'), { promise: true, canvas: false });
  assert.deepEqual(await tryConnect('{ world: \'og\' }'), { promise: true, canvas: false });
});

test('the Reflection Point is a world connect accepts (L361)', { skip }, async () => {
  assert.deepEqual(await tryConnect('{ world: \'reflection\' }'), { promise: true, canvas: false });
});
