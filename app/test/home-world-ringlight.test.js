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
// THE PAGE'S CLOCK begins at NOON: the hub's light follows the time of day, and the two slots compared stand on two sides of the ring. With neither of them ever lit they drew 8 steps
// apart at noon, 95 at 15:24 on a December day and 96 at 21:00, so the row was red or green by the hour it was run at
const NOON = "{ const R = Date, off = new R('2026-12-25T12:00:00') - R.now(); window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } }; }";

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
  // L361: every draw to the canvas (three takes the canvas's texture once a frame it draws there), and the moment the world's load is whole (its rest,
  // sharp set and warm settled: the promises the core sets on W the turn it is ready), timed on the page's clock
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `${NOON} window.__draws = []; window.__wholeAt = null;
    if (window.GPUCanvasContext) { const o = GPUCanvasContext.prototype.getCurrentTexture; GPUCanvasContext.prototype.getCurrentTexture = function () { window.__draws.push(performance.now()); return o.apply(this, arguments); }; }
    const watch = () => { const W = document.querySelector('t180-world') && document.querySelector('t180-world').W;
      if (W && W.looksWarm) Promise.all([W.restDone, W.sharpDone, W.looksWarm].map((p) => Promise.resolve(p).catch(() => null))).then(() => { window.__wholeAt = performance.now(); });
      else requestAnimationFrame(watch); };
    requestAnimationFrame(watch);` });
});
test.after(async () => { try { ws && ws.close(); } catch (e) { /* closing */ } if (ch) ch.kill(); if (srv) srv.close(); await sleep(300); try { dir && fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Chrome may hold it */ } });

async function until(expr, what, tries = 100, gap = 100) { for (let i = 0; i < tries; i++) { if (await ev(`return !!(${expr});`)) return; await sleep(gap); } throw new Error(`timed out waiting for ${what}`); }
// the hub chooses car i as its panel does (home.selectCar), then waits for the glide and its lights to settle
const choose = async (i) => { await ev(`window.__home.selectCar(window.__home.state.cars[${i}].id); return true;`);
  await until(`(() => { const W = document.querySelector('t180-world').W; return W.chosen() === ${i} && !W.moving(); })()`, `the glide to slot ${i}`); await sleep(300); };
// the brightest pixel (luma) in a box round slot k's turntable, where the page draws it now (the world's own place on the page added: it starts under the tabs)
async function brightest(k) {
  const c = await ev(`const L = await import('/app/home/world/ringlayout.js'), W = document.querySelector('t180-world').W, f = L.frameAt(L.slotPhi(${k}, W.n, W.bays), W.n, W.ringR);
    const v = new (W.camera.position.constructor)(f.x, 0, f.z); v.project(W.camera); const [w, h] = W.size, r = document.querySelector('t180-world').getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * w, y: r.top + (1 - v.y) / 2 * h, inFront: v.z < 1, w: innerWidth, h: innerHeight };`);
  const hw = Math.round(c.w * 0.1), hh = Math.round(c.h * 0.02), x0 = Math.round(c.x) - hw, y0 = Math.round(c.y) - hh;
  assert.ok(c.inFront && x0 >= 0 && y0 >= 0 && x0 + 2 * hw < c.w && y0 + 2 * hh < c.h, `slot ${k}'s turntable is in the picture (${JSON.stringify(c)})`);
  const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: x0, y: y0, width: 2 * hw, height: 2 * hh, scale: 1 } });
  const img = decode(Buffer.from(shot.result.data, 'base64')); let max = 0;
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) { const [r, g, b] = img.px(x, y); max = Math.max(max, 0.2126 * r + 0.7152 * g + 0.0722 * b); }
  return Math.round(max);
}

// the hub on demo's answers with the real world, its first frame drawn and the intro gone; false (the row skipped, with the reason) where the world cannot start
let loads = 0;   // each load its own address, so a second load of the same page really reloads
async function openHub(t) {
  errors = []; logged = [];
  await send('Emulation.setDeviceMetricsOverride', { width: W_PX, height: H_PX, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${base}?demo=ok&load=${++loads}#drive` });
  for (let i = 0; i < 300; i++) {
    await sleep(200);
    let st = null; try { st = await ev("const el = document.querySelector('t180-world'); return { ready: !!(el && el.W && el.W.firstFrameMs != null) };"); } catch (e) { /* loading */ }
    if (st && st.ready) break;
    const failed = logged.find((l) => /the world did not start/.test(l)); if (failed) { t.skip(`the world cannot start here: ${failed}`); return false; }
    if (i === 299) throw new Error('the world drew no first frame in 60 s');
  }
  await ev("document.title = 'zz-headless-test'; return true;");
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16 });   // the intro ends at a key once both loads are done
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16 });
  await until("!document.getElementById('intro')", 'the intro to end', 100, 100);
  return true;
}

test('the world draws no frame between its first one and the moment its load is whole (the rest, the sharp set and the warm), and draws once it is', { skip }, async (t) => {
  if (!(await openHub(t))) return;
  await until('window.__wholeAt !== null', 'the load to be whole', 150, 100);
  await sleep(500);
  const r = await ev(`const W = document.querySelector('t180-world').W; const at = window.__wholeAt;
    return { webgpu: /webgpu/i.test(W.stats().backend || ''), before: window.__draws.filter((x) => x < at).length, after: window.__draws.filter((x) => x >= at).length };`);
  if (!r.webgpu) { t.skip('the world runs on WebGL 2 here: its draws are not counted through the WebGPU canvas'); return; }
  assert.equal(r.before, 1, `only the first frame is drawn before the load is whole (${JSON.stringify(r)})`);
  assert.ok(r.after > 3, `the world draws once the load is whole (${JSON.stringify(r)})`);
});

test('every material the first glide will need is made ready in the load: the world logs none that failed', { skip }, async (t) => {
  if (!(await openHub(t))) return;
  await ev("await document.querySelector('t180-world').W.restDone; return true;");
  assert.deepEqual(logged.filter((l) => /could not make/.test(l)), []);
});

test('after a car change the old slot draws as dark as a slot never lit: no fixture of it is left on (the turntable rim, the floor ring, the pool)', { skip }, async (t) => {
  if (!(await openHub(t))) return;
  const { n, s } = await ev("const W = document.querySelector('t180-world').W; await W.restDone; return { n: W.n, s: W.chosen() };");
  assert.ok(n >= 7, `the demo's ring has its 7 slots (${n})`);
  const a = (s + 2) % n, b = (a + 3) % n, never = ((2 * b - a) % n + n) % n;   // never: mirrored across b, so neither s, a nor b
  await choose(a);   // the first change: s goes dark
  // the second: a goes dark, and stands in the background. Its first frame is a SLOW one, stepped here with the world's own loop paused: the loop caps
  // a frame at 0.1 s (loop.js MAX_DT), which is GLIDE.LIGHT_OFF, so after a stall (a full skin's upload when a change starts) the old lights go out in
  // the very frame the old turntable stops turning; every frame after it is the loop's 60 a second
  await ev(`const el = document.querySelector('t180-world'), W = el.W; el.show(false);
    for (let k = 0; k < 10; k++) { W.tick(1 / 60); W.render(); await W.done(); }   // slot a lit and turning, drawn
    window.__home.selectCar(window.__home.state.cars[${b}].id); W.tick(0.1); W.render(); await W.done();
    for (let k = 0; k < 600 && W.moving(); k++) { W.tick(1 / 60); W.render(); await W.done(); }
    for (let k = 0; k < 10; k++) { W.tick(1 / 60); W.render(); await W.done(); }
    return W.chosen() === ${b} && !W.moving();`);
  const old = await brightest(a), dark = await brightest(never);
  assert.ok(old <= dark + DARK_MARGIN, `slot ${a}, left for slot ${b}, draws at ${old} where slot ${never}, never lit, draws at ${dark}: a fixture of the old slot is still on`);
  assert.deepEqual(errors, []);
});

// THE FADE: the old slot's lights go down over GLIDE.LIGHT_OFF on EVERY change, not only the first, from the power they
// have; a new choice while they are still going down or still coming up never sends them back up. The world's own loop is paused (show(false)) and the
// frames are stepped here at 120 a second (W.tick), each reading the floor ring's emission of the slot watched (the ring stands still, so its value is the
// GPU's). FADE is the in-page tracer: choose(i) as the panel does, then step until the glide and its lights settle, recording slot w's ring each frame.
const FADE = `const el = document.querySelector('t180-world'), W = el.W, L = await import('/app/home/world/ringlayout.js'), M = await import('/app/home/world/world.js');
  el.show(false); const DT = 1 / 120, P = new (W.camera.position.constructor)();
  const ring = (k) => { const f = L.frameAt(L.slotPhi(k, W.n, W.bays), W.n, W.ringR); let m = null; W.scene.traverse((o) => { if (o.isMesh && o.geometry.type === 'RingGeometry') { o.getWorldPosition(P); if (Math.hypot(P.x - f.x, P.z - f.z) < 1) m = o; } }); return m; };
  const lit = (k) => ring(k).material.emissiveIntensity;
  const pick = (i) => window.__home.selectCar(window.__home.state.cars[i].id);
  const step = (w, until = () => !W.moving(), max = 2000) => { const rows = []; for (let k = 0; k < max; k++) { W.tick(DT); rows.push(lit(w)); if (until()) break; } return rows; };
  const full = L.RADIANCE.ring, frames = Math.ceil(M.GLIDE.LIGHT_OFF / DT);`;
const goneAt = (rows) => rows.findIndex((v) => v <= 1e-9);
const rises = (rows, from) => { let top = from; for (const v of rows) { if (v > top + 1e-9) return v; top = Math.min(top, v); } return null; };

test('every car change fades the old slot out over LIGHT_OFF, the second and later ones too, not in one frame', { skip }, async (t) => {
  if (!(await openHub(t))) return;
  const r = await ev(`${FADE}
    const n = W.n, s = W.chosen(), a = (s + 1) % n, b = (s + 2) % n, c = (s + 3) % n; step(s);
    pick(a); const first = step(s); pick(b); const second = step(a); pick(c); const third = step(b);
    return { full, frames, first, second, third };`);
  for (const [name, rows] of [['first', r.first], ['second', r.second], ['third', r.third]]) {
    assert.ok(rows[0] > 0.5 * r.full, `the ${name} change: one frame after it the old floor ring still shines at ${rows[0]} of ${r.full} (a fade, not a cut)`);
    const g = goneAt(rows);
    assert.ok(g >= r.frames - 1 && g <= r.frames + 1, `the ${name} change: the old floor ring goes out at frame ${g}, LIGHT_OFF is ${r.frames} frames`);
    assert.equal(rises(rows, r.full), null, `the ${name} change: the old floor ring only goes down`);
  }
  assert.deepEqual(errors, []);
});

test('a new choice while the lights are going down or coming up never sends them back up: they go out from where they are', { skip }, async (t) => {
  if (!(await openHub(t))) return;
  const r = await ev(`${FADE}
    const n = W.n, s = W.chosen(), a = (s + 1) % n, b = (s + 2) % n, c = (s + 3) % n, d = (s + 4) % n; step(s);
    pick(a); const before = step(s, () => lit(s) < 0.6 * full); const atFade = lit(s);   // s half-way down
    pick(b); const fadeRows = step(s);                                                    // retarget mid-fade
    pick(c); step(b, () => lit(c) > 0.2 * full && lit(c) < 0.7 * full); const atRise = lit(c);   // c half-way up
    pick(d); const riseRows = step(c);                                                    // retarget mid-rise
    return { full, frames, atFade, fadeRows, atRise, riseRows, before: before.length };`);
  assert.ok(r.atFade > 0 && r.atFade < r.full, `caught mid-fade (${r.atFade})`);
  assert.equal(rises(r.fadeRows, r.atFade), null, `retargeted mid-fade at ${r.atFade}: the old floor ring went back up`);
  assert.ok(r.atRise > 0.2 * r.full && r.atRise < 0.7 * r.full, `caught mid-rise (${r.atRise})`);
  assert.equal(rises(r.riseRows, r.atRise), null, `retargeted mid-rise at ${r.atRise}: the floor ring jumped up instead of going out`);
  const g = goneAt(r.riseRows); assert.ok(g >= 0 && g <= r.frames + 1, `retargeted mid-rise: out at frame ${g}, within LIGHT_OFF (${r.frames} frames)`);
  assert.deepEqual(errors, []);
});
