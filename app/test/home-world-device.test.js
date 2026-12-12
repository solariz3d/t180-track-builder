// home-world-device.test.js: node --test app/test/home-world-device.test.js
// THE PAGE'S ONE GPU DEVICE (L360, app/home/world/device.js): every world the page makes draws with the same GPUDevice, and a world's dispose leaves it
// alive, so a World switch or a race's return no longer makes and destroys a device each time (hand-back p-l354-pick-C_2026-12-12.md: about 32 MiB
// stayed in the browser's GPU process per device made). The REAL world on a ring of one small car the builder's own kn5 writer makes (no car file is
// used), in HEADLESS Chrome (never a window; --mute-audio through the shared launcher; the page titled zz-headless-test), served from this checkout.
// Skipped, with the reason, where there is no Chrome or the world cannot start (no WebGPU). Rows:
//   1  two worlds one after the other draw with one device: the first's dispose leaves it alive and usable, and the second draws its first frame on it
//   2  a lost device is never handed out again: the next world asks for a new one and draws on it
//   3  no WebGPU (navigator.gpu absent): pageDevice() is null, so the renderer makes its own way as before
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path');
const { chromePath, launchChrome } = require('./soundrender.js');
const { writeKn5 } = require('../../src/export/kn5write.js');

const REPO = path.join(__dirname, '..', '..');
const CHROME = chromePath();
const skip = CHROME ? false : 'no Chrome here (set CHROME_PATH): the world is tested in headless Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };

// one small car: a box on the turntable, one material, no textures
function boxCar() {
  const P = [], N = [], UV = [], I = [];
  const face = (n, corners) => { const v = P.length / 3; for (const c of corners) { P.push(...c); N.push(...n); } UV.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(v, v + 1, v + 2, v, v + 2, v + 3); };
  const [x, y, z] = [0.9, 1.1, 2.1];
  face([0, 1, 0], [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]]);
  face([0, 0, 1], [[-x, 0.1, z], [x, 0.1, z], [x, y, z], [-x, y, z]]);
  face([0, 0, -1], [[x, 0.1, -z], [-x, 0.1, -z], [-x, y, -z], [x, y, -z]]);
  face([1, 0, 0], [[x, 0.1, z], [x, 0.1, -z], [x, y, -z], [x, y, z]]);
  face([-1, 0, 0], [[-x, 0.1, -z], [-x, 0.1, z], [-x, y, z], [-x, y, -z]]);
  return writeKn5({ textures: [], materials: [{ name: 'body', shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0, props: [], samplers: [] }],
    root: { type: 'dummy', name: 'car', matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], children: [
      { type: 'mesh', name: 'body', material: 0, positions: new Float32Array(P), normals: new Float32Array(N), uvs: new Float32Array(UV), indices: new Uint16Array(I),
        castShadows: true, visible: true, transparent: false, renderable: true }] } });
}
const CAR = boxCar();

// the world alone, full window, on demo.js's scan (every car the box car): __make() connects a new world and waits for its first frame, __drop(el)
// disposes it and takes it out as page.js does; &nogpu=1 takes navigator.gpu away before anything runs
const PAGE = `<!doctype html><html lang="en" data-theme="hub"><head><meta charset="utf-8"><title>zz-headless-test</title>
<style>html, body { margin: 0; height: 100%; background: #000; } #slot { position: fixed; inset: 0; } t180-world { display: block; width: 100%; height: 100%; }</style></head>
<body data-tab="drive"><div id="slot"></div>
<script>if (new URL(location.href).searchParams.get('nogpu')) Object.defineProperty(Navigator.prototype, 'gpu', { configurable: true, get: () => undefined });</script>
<script src="/app/home/controller.js"></script><script src="/app/home/demo.js"></script>
<script>
const base = window.T180HomeDemo('ok');
const invoke = async (cmd, args) => {
  if (cmd === 'world_car') return { kn5: args.path + '\\\\box.kn5', skins: {} };
  if (cmd === 'world_read') return (await fetch('/__car.kn5')).arrayBuffer();
  return base.invoke(cmd, args);
};
const store = { m: new Map([['t180.home.v1', '{}']]), getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }, setItem(k, v) { this.m.set(k, String(v)); } };
const home = window.__home = window.T180Home.createHomeController({ invoke, store });
window.__boot = home.scan().then(() => Promise.all([import('/app/home/world/world.js'), import('/app/home/world/device.js')])).then(([, d]) => { window.__dev = d; return true; });
window.__make = async () => { const el = document.createElement('t180-world'); document.getElementById('slot').append(el);
  try { await el.connect({ home, invoke, active: () => false }); } catch (e) { return { failed: (e && e.message) || String(e) }; } window.__el = el; return { ok: true }; };
window.__drop = () => { const el = window.__el; el.dispose(); el.remove(); window.__el = null; return true; };
</script></body></html>`;

let srv, ch, ws, dir, base, send, ev, errors = [], loads = 0;
test.before(async () => {
  if (skip) return;
  srv = http.createServer((q, s) => {
    const url = q.url.split('?')[0];
    if (url === '/__device.html') { s.writeHead(200, { 'content-type': 'text/html' }); s.end(PAGE); return; }
    if (url === '/__car.kn5') { s.writeHead(200, { 'content-type': 'application/octet-stream' }); s.end(CAR); return; }
    const p = path.normalize(path.join(REPO, decodeURIComponent(url)));
    if (!p.startsWith(REPO)) { s.writeHead(403); s.end(); return; }
    fs.readFile(p, (e, b) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); s.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}/__device.html`;
  let tgt; ({ ch, dir, tgt } = await launchChrome(CHROME, ['--hide-scrollbars', '--window-size=1400,860', '--enable-unsafe-webgpu'], 't180wd-'));
  ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('the DevTools socket failed')); });
  let id = 0; const pend = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text); };
  send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  ev = async (expr) => { const d = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true });
    if (!d.result || d.result.exceptionDetails) throw new Error(`page: ${JSON.stringify(d.result ? d.result.exceptionDetails : d).slice(0, 500)}`); return d.result.result.value; };
  await send('Runtime.enable'); await send('Page.enable');
});
test.after(async () => { try { ws && ws.close(); } catch (e) { /* closing */ } if (ch) ch.kill(); if (srv) srv.close(); await sleep(300); try { dir && fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Chrome may hold it */ } });

async function open(extra = '') {
  errors = [];
  await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 860, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${base}?load=${++loads}${extra}` });
  for (let i = 0; i < 300; i++) { await sleep(100); try { if (await ev('return window.__boot ? await window.__boot : false;')) break; } catch (e) { /* loading */ } }
  await ev("document.title = 'zz-headless-test'; return true;");
}
/** a world made and drawn; false (the row skipped) where the world cannot start here */
async function make(t) {
  const r = await ev('return await window.__make();');
  if (!r.ok) { t.skip(`the world did not start here: ${r.failed}`); return false; }
  return true;
}
// the device the world worn draws with, as a tag kept on it (a GPUDevice is not cloneable out of the page), and whether it is the one device.js holds
const tagOf = () => ev(`const d = window.__el._renderer.backend.device; if (!d.__tag) d.__tag = 'dev' + (window.__tags = (window.__tags || 0) + 1);
  return { tag: d.__tag, held: d === window.__dev.pageDevice.held(), webgpu: window.__el.W.backend === 'webgpu' };`);

test('row 1: two worlds one after the other draw with ONE device; the first one\'s dispose leaves it alive and usable', { skip }, async (t) => {
  await open();
  if (!(await make(t))) return;
  const a = await tagOf();
  if (!a.webgpu) { t.skip('the world fell back to WebGL 2 here: there is no GPU device to share'); return; }
  assert.equal(a.held, true, 'the world draws with the page\'s device');
  await ev('window.__keep = window.__el._renderer.backend.device; window.__lost = null; window.__keep.lost.then((i) => { window.__lost = i.reason || \'lost\'; }); return window.__drop();');
  await sleep(300);
  // alive: not lost, and it still takes work without a validation error
  const alive = await ev(`const d = window.__keep; d.pushErrorScope('validation'); const b = d.createBuffer({ size: 256, usage: GPUBufferUsage.COPY_DST });
    d.queue.writeBuffer(b, 0, new Uint8Array(256)); await d.queue.onSubmittedWorkDone(); const e = await d.popErrorScope(); b.destroy();
    return { lost: window.__lost, error: e ? e.message : null };`);
  assert.deepEqual(alive, { lost: null, error: null });
  assert.ok(await make(t), 'the second world starts');
  const b = await tagOf();
  assert.equal(b.tag, a.tag, 'the second world draws with the first one\'s device');
  assert.equal(await ev('return window.__el.W.firstFrameMs != null;'), true);
  assert.deepEqual(errors, []);
});

test('row 2: a lost device is never handed out again: the next world asks for a new one and draws on it', { skip }, async (t) => {
  await open();
  if (!(await make(t))) return;
  const a = await tagOf();
  if (!a.webgpu) { t.skip('the world fell back to WebGL 2 here'); return; }
  await ev('window.__drop(); window.__dev.pageDevice.held().destroy(); await new Promise((r) => setTimeout(r, 200)); return true;');
  assert.equal(await ev('return window.__dev.pageDevice.held();'), null, 'the lost device is let go');
  assert.ok(await make(t), 'a world after the loss starts');
  const b = await tagOf();
  assert.notEqual(b.tag, a.tag, 'on a new device');
  assert.equal(b.held, true);
  assert.deepEqual(errors, []);
});

test('row 3: with no WebGPU, pageDevice() is null and nothing is held', { skip }, async () => {
  await open('&nogpu=1');
  assert.deepEqual(await ev('const d = await window.__dev.pageDevice(); return [d, window.__dev.pageDevice.held()];'), [null, null]);
  assert.deepEqual(errors, []);
});
