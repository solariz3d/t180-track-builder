// home-world-ringlight.test.js: node --test app/test/home-world-ringlight.test.js
// THE OLD SLOT GOES DARK (reported on 0.5.0: after a car change, the car left behind still showed its ring lit, in the background). After a car
// change from slot a to slot b, every fixture of slot a draws dark: the test reads it from the PICTURE, not from the materials' numbers, because the numbers
// were right while the picture was wrong. three's material observer (vendor three.tsl.js, NodeMaterialObserver.equals) keeps one snapshot of a material's values and skips it while the mesh's world matrix changes, so a turntable's rim that turned with the chosen car
// kept its lit value on the GPU when it stopped turning and went dark in the same frame (the second change, whose fade-out is skipped).
// The whole hub page runs in HEADLESS Chrome (never a window) on demo.js's stand-in answers with the REAL world (no &world=): demo's cars cannot be
// read, so the slots stand empty and the fixtures are all there is to see. Two changes, s -> a -> b, b three slots on, so slot a stands in the
// background; the slot mirrored across b, never lit, is the same distance away at the same angle, and is the measure of dark.
// Skipped, with the reason, where there is no Chrome or the world cannot start (no WebGPU or WebGL 2).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path');
const { chromePath, launchChrome } = require('./soundrender.js');
const { decode } = require('./png.js');

const REPO = path.join(__dirname, '..', '..');
const CHROME = chromePath();
const skip = CHROME ? false : 'no Chrome here (set CHROME_PATH): the hub page is tested in headless Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml' };
const W_PX = 1400, H_PX = 860;
// how much brighter than the never-lit slot the old slot may draw (0-255 luma): the same fixtures, dark, at mirrored places measure within a few
// steps of each other; a fixture left lit measures far above (the rim on bb49977: 217 against 52)
const DARK_MARGIN = 20;

let srv, ch, ws, dir, base, send, ev, errors = [], logged = [];
test.before(async () => {
  if (skip) return;
  srv = http.createServer((q, s) => {
    const p = path.normalize(path.join(REPO, decodeURIComponent(q.url.split('?')[0])));
    if (!p.startsWith(REPO)) { s.writeHead(403); s.end(); return; }
    fs.readFile(p, (e, b) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); s.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}/app/home/index.html`;
  let tgt; ({ ch, dir, tgt } = await launchChrome(CHROME, ['--hide-scrollbars', `--window-size=${W_PX},${H_PX}`, '--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=d3d11'], 't180wr-'));
  ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('the DevTools socket failed')); });
  let id = 0; const pend = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text);
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') logged.push(d.params.args.map((a) => a.value || a.description || '').join(' ')); };
  send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  ev = async (expr) => { const d = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true }); if (!d.result || d.result.exceptionDetails) throw new Error(`page: ${JSON.stringify(d.result ? d.result.exceptionDetails : d).slice(0, 500)}`); return d.result.result.value; };
  await send('Runtime.enable'); await send('Page.enable');
});
test.after(async () => { try { ws && ws.close(); } catch (e) { /* closing */ } if (ch) ch.kill(); if (srv) srv.close(); await sleep(300); try { dir && fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Chrome may hold it */ } });

async function until(expr, what, tries = 100, gap = 100) { for (let i = 0; i < tries; i++) { if (await ev(`return !!(${expr});`)) return; await sleep(gap); } throw new Error(`timed out waiting for ${what}`); }
// the hub chooses car i as its panel does (home.selectCar), then waits for the glide and its lights to settle
const choose = async (i) => { await ev(`window.__home.selectCar(window.__home.state.cars[${i}].id); return true;`);
  await until(`(() => { const W = document.querySelector('t180-world').W; return W.chosen() === ${i} && !W.moving(); })()`, `the glide to slot ${i}`); await sleep(300); };
// the brightest pixel (luma) in a box round slot k's turntable, where the page draws it now (the world's own place on the page added: it starts under the tabs)
async function brightest(k) {
  const c = await ev(`const L = await import('/app/home/world/ringlayout.js'), W = document.querySelector('t180-world').W, f = L.frameAt(L.slotPhi(${k}, W.n), W.n);
    const v = new (W.camera.position.constructor)(f.x, 0, f.z); v.project(W.camera); const [w, h] = W.size, r = document.querySelector('t180-world').getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * w, y: r.top + (1 - v.y) / 2 * h, inFront: v.z < 1, w: innerWidth, h: innerHeight };`);
  const hw = Math.round(c.w * 0.1), hh = Math.round(c.h * 0.02), x0 = Math.round(c.x) - hw, y0 = Math.round(c.y) - hh;
  assert.ok(c.inFront && x0 >= 0 && y0 >= 0 && x0 + 2 * hw < c.w && y0 + 2 * hh < c.h, `slot ${k}'s turntable is in the picture (${JSON.stringify(c)})`);
  const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: x0, y: y0, width: 2 * hw, height: 2 * hh, scale: 1 } });
  const img = decode(Buffer.from(shot.result.data, 'base64')); let max = 0;
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) { const [r, g, b] = img.px(x, y); max = Math.max(max, 0.2126 * r + 0.7152 * g + 0.0722 * b); }
  return Math.round(max);
}

test('after a car change the old slot draws as dark as a slot never lit: no fixture of it is left on (the turntable rim, the floor ring, the pool)', { skip }, async (t) => {
  await send('Emulation.setDeviceMetricsOverride', { width: W_PX, height: H_PX, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${base}?demo=ok#drive` });
  for (let i = 0; i < 300; i++) {
    await sleep(200);
    let st = null; try { st = await ev("const el = document.querySelector('t180-world'); return { ready: !!(el && el.W && el.W.firstFrameMs != null) };"); } catch (e) { /* loading */ }
    if (st && st.ready) break;
    const failed = logged.find((l) => /the world did not start/.test(l)); if (failed) { t.skip(`the world cannot start here: ${failed}`); return; }
    if (i === 299) throw new Error('the world drew no first frame in 60 s');
  }
  await ev("document.title = 'zz-headless-test'; return true;");
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16 });   // the intro ends at a key once both loads are done
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16 });
  await until("!document.getElementById('intro')", 'the intro to end', 100, 100);
  const { n, s } = await ev("const W = document.querySelector('t180-world').W; await W.restDone; return { n: W.n, s: W.chosen() };");
  assert.ok(n >= 7, `the demo's ring has its 7 slots (${n})`);
  const a = (s + 2) % n, b = (a + 3) % n, never = ((2 * b - a) % n + n) % n;   // never: mirrored across b, so neither s, a nor b
  await choose(a);   // the first change: s goes dark
  await choose(b);   // the second: a goes dark, and stands in the background
  const old = await brightest(a), dark = await brightest(never);
  assert.ok(old <= dark + DARK_MARGIN, `slot ${a}, left for slot ${b}, draws at ${old} where slot ${never}, never lit, draws at ${dark}: a fixture of the old slot is still on`);
  assert.deepEqual(errors, []);
});
