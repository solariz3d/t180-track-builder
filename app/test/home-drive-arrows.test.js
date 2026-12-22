// home-drive-arrows.test.js: node --test app/test/home-drive-arrows.test.js
// STEPPING THE CAR ON DRIVE. The two arrow buttons either side of the car (L328) were REMOVED at his word, 2026-12-12 15:52: "remove the little arrows
// that let you click let and right, dont like em". The ← → keys stay, and so do the list and the right-drag. The Drive mode layer (app/home/drive/layer.js,
// drive.css) on demo.js's stand-in answers in HEADLESS Chrome (never a window; --mute-audio through the shared launcher; the page titled zz-headless-test),
// served from this checkout. Rows 2 to 4 run the REAL world (world.js) on a ring of one small car the builder's own kn5 writer makes (no car file is used),
// its frames ticked by hand so a glide's time is GLIDE's and not the machine's; they are skipped, with the reason, where the world cannot start (no WebGPU or
// WebGL 2). Skipped, with the reason, where there is no Chrome. Rows:
//   1  no arrow buttons on Drive, in any session, with the first run's welcome and without
//   2  the world: → glides for GLIDE's one-slot time (not a cut)
//   3  the world: a second → mid-glide retargets (the camera never stops at the first car, lands on the second, and moves no more: nothing queued); under
//      reduced motion a key cuts (the camera is at the next car on the first frame)
//   4  the world (L342, his 02:38): → brings the car standing to the RIGHT on screen, ← the one on the left, as the world's own camera shows them
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path');
const { chromePath, launchChrome } = require('./soundrender.js');
const { writeKn5 } = require('../../src/export/kn5write.js');

const REPO = path.join(__dirname, '..', '..');
const CHROME = chromePath();
const skip = CHROME ? false : 'no Chrome here (set CHROME_PATH): the Drive layer is tested in headless Chrome';
const FRAME = 1 / 60;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json' };

// one small car: a box on the turntable, one material, no textures (a car's shape only matters to the ring as something to stand there)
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

// the hub's frame, as app/home/index.html lays it out, with the mode mounted on demo.js's answers; &world=1 puts the real world in the slot (page.js's
// place for it), on the box car for every car the scan found; &cars=<n> keeps the scan's first n cars
const PAGE = `<!doctype html><html lang="en" data-theme="hub"><head><meta charset="utf-8"><title>zz-headless-test</title>
<link rel="stylesheet" href="/app/lib/tokens.css"><link rel="stylesheet" href="/app/lib/chrome.css"><link rel="stylesheet" href="/app/home/home.css">
<link rel="stylesheet" href="/app/home/drive/drive.css"><link rel="stylesheet" href="/app/themes/hub.css">
<style>*, *::before, *::after { transition: none !important; animation: none !important; }</style></head>
<body data-tab="drive"><header><h1>T-180 HUB</h1></header><main id="stage"><section class="page on" data-tab="drive" id="drive-page"></section></main>
<script src="/app/home/controller.js"></script><script src="/app/home/demo.js"></script>
<script src="/app/home/drive/session.js"></script><script src="/app/home/drive/layer.js"></script>
<script>
const q = new URL(location.href).searchParams;
const base = window.T180HomeDemo('ok');
const invoke = async (cmd, args) => {
  if (cmd === 'world_car') return { kn5: args.path + '\\\\box.kn5', skins: {} };
  if (cmd === 'world_read') return (await fetch('/__car.kn5')).arrayBuffer();
  const r = await base.invoke(cmd, args);
  return cmd === 'home_scan' && q.get('cars') ? { ...r, cars: r.cars.slice(0, +q.get('cars')) } : r;
};
const store = { m: new Map(q.get('saved') ? [['t180.home.v1', '{}']] : []), getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }, setItem(k, v) { this.m.set(k, String(v)); } };
const home = window.__home = window.T180Home.createHomeController({ invoke, store });
const page = document.getElementById('drive-page');
let slot = null;
if (q.get('world')) { slot = document.createElement('div'); slot.id = 'drive-world'; slot.dataset.layer = 'world'; slot.dataset.placeholder = 'false'; page.append(slot); }
window.__mode = window.T180DriveLayer.mount(page, { home, invoke, store, world: slot });
window.__ready = home.scan().then(() => { home.setMode(q.get('mode') || 'practice'); return true; });
window.__live = false;
if (slot) window.__world = import('/app/home/world/world.js').then(async (m) => {
  const el = document.createElement('t180-world'); slot.append(el);
  try { await el.connect({ home, invoke, active: () => window.__live }); } catch (e) { return { failed: (e && e.message) || String(e) }; }
  window.__W = el.W; window.__GLIDE = m.GLIDE; return { ok: true };
});
// n frames of dt by hand (the loop draws none while __live is false): the camera's azimuth round the ring and whether it moved, each frame
window.__frames = (n, dt) => { const out = []; for (let k = 0; k < n; k++) { const p0 = window.__W.camera.position.clone(); window.__W.tick(dt); const p = window.__W.camera.position;
  out.push({ az: Math.atan2(p.z, p.x), moved: p.distanceTo(p0) > 1e-7 }); } return out; };
</script></body></html>`;

let srv, ch, ws, dir, base, send, ev, errors = [], loads = 0;
test.before(async () => {
  if (skip) return;
  srv = http.createServer((q, s) => {
    const url = q.url.split('?')[0];
    if (url === '/__arrows.html') { s.writeHead(200, { 'content-type': 'text/html' }); s.end(PAGE); return; }
    if (url === '/__car.kn5') { s.writeHead(200, { 'content-type': 'application/octet-stream' }); s.end(CAR); return; }
    const p = path.normalize(path.join(REPO, decodeURIComponent(url)));
    if (!p.startsWith(REPO)) { s.writeHead(403); s.end(); return; }
    fs.readFile(p, (e, b) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); s.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}/__arrows.html`;
  let tgt; ({ ch, dir, tgt } = await launchChrome(CHROME, ['--hide-scrollbars', '--window-size=1400,860', '--enable-unsafe-webgpu'], 't180ar-'));
  ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('the DevTools socket failed')); });
  let id = 0; const pend = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text); };
  send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  ev = async (expr) => { const d = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true }); if (!d.result || d.result.exceptionDetails) throw new Error(`page: ${JSON.stringify(d.result ? d.result.exceptionDetails : d).slice(0, 500)}`); return d.result.result.value; };
  await send('Runtime.enable'); await send('Page.enable');
});
test.after(async () => { try { ws && ws.close(); } catch (e) { /* closing */ } if (ch) ch.kill(); if (srv) srv.close(); await sleep(300); try { dir && fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Chrome may hold it */ } });

/** the Drive page at w x h, scanned; `extra` is more of the query (&saved=1, &cars=1, &world=1, &mode=race); `reduce` emulates prefers-reduced-motion */
async function load(w, h, extra = '', reduce = false) {
  errors = [];
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' }] });
  await send('Page.navigate', { url: `${base}?load=${++loads}${extra}` });
  for (let i = 0; i < 100; i++) { await sleep(100); try { if (await ev('return !!(window.__ready && await window.__ready);')) break; } catch (e) { /* loading */ } }
  await sleep(300);
  await ev("document.title = 'zz-headless-test'; return true;");
}
const chosen = () => ev('return window.__home.state.choice.car;');
const cars = () => ev('return window.__home.state.cars.map((c) => c.id);');

const key = (k) => ev(`window.__live = true; document.dispatchEvent(new KeyboardEvent('keydown', { key: '${k}', bubbles: true })); window.__live = false; return true;`);

test('row 1: no arrow buttons on Drive, in any session, with the welcome and without (removed at his word, 2026-12-12)', { skip }, async () => {
  for (const mode of ['practice', 'hotlap', 'race']) for (const saved of ['', '&saved=1']) {
    await load(1400, 860, `&mode=${mode}${saved}`);
    assert.equal(await ev(`return document.querySelectorAll('[data-k="car-prev"], [data-k="car-next"], .dm-step').length;`), 0, `${mode}${saved ? ' saved' : ' first run'}: no arrows`);
    assert.deepEqual(errors, [], `${mode}: no page errors`);
  }
});

// ---- the world (rows 2 to 4): the real world.js, its frames ticked by hand ----
let worldWhy = null;
async function loadWorld(reduce = false) {
  await load(1400, 860, '&saved=1&world=1', reduce);
  const r = await ev('return await window.__world;');
  if (!r || !r.ok) { worldWhy = `the world did not start here: ${r ? r.failed : 'no answer'}`; return false; }
  await ev(`window.__home.selectCar(window.__home.state.cars[0].id); window.__frames(240, ${FRAME}); return true;`);   // at rest on the first car
  return true;
}
const STEP = (n) => (2 * Math.PI) / n;
// the glide's own law for a turn of so many slots on the ring as it stands (og.js go: the time follows the camera's path when the law is 'arc')
const glideTime = async (G, n, slots) => (G.LAW !== 'arc' ? G.T1 + G.T_PER_SLOT * (slots - 1) : Math.min(G.T_MAX, G.T1 * Math.pow(slots * STEP(n) * await ev(`const p = window.__W.camera.position; return Math.hypot(p.x, p.z);`) / G.ARC_REF, G.T_EXP)));
const turned = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
const lastMove = (fr) => { let k = -1; fr.forEach((f, i) => { if (f.moved) k = i; }); return k; };   // the index of the last frame the camera moved in

test('row 2: the world: → glides for GLIDE\'s one-slot time, not a cut', { skip }, async (t) => {
  if (!(await loadWorld())) { t.skip(worldWhy); return; }
  const G = await ev('return window.__GLIDE;'), n = (await cars()).length, T = await glideTime(G, n, 1);
  for (const how of ['key']) {
    const az0 = await ev(`return window.__frames(1, ${FRAME})[0].az;`);
    await key('ArrowRight');
    assert.equal(await chosen(), (await cars())[n - 1], `${how}: the car standing to the right is chosen`);
    const fr = await ev(`return window.__frames(${Math.ceil((T + 1) / FRAME)}, ${FRAME});`);
    const end = (lastMove(fr) + 1) * FRAME;
    assert.ok(Math.abs(end - T) <= 2 * FRAME, `${how}: the camera moved for ${end.toFixed(3)} s, GLIDE's time for this ring is ${T.toFixed(3)} s`);
    const half = fr[Math.round(T / 2 / FRAME)].az;
    assert.ok(Math.abs(turned(az0, half)) > 0.05 * STEP(n) && Math.abs(turned(half, fr[fr.length - 1].az)) > 0.05 * STEP(n), `${how}: half way through it is between the cars, not cut`);
    assert.ok(Math.abs(Math.abs(turned(az0, fr[fr.length - 1].az)) - STEP(n)) < 1e-3, `${how}: it lands one slot on`);
  }
  assert.deepEqual(errors, []);
});

test('row 3: the world: a second → mid-glide retargets and nothing queues; under reduced motion a key cuts', { skip }, async (t) => {
  if (!(await loadWorld())) { t.skip(worldWhy); return; }
  const G = await ev('return window.__GLIDE;'), ids = await cars(), n = ids.length, two = await glideTime(G, n, 2);
  const az0 = await ev(`return window.__frames(1, ${FRAME})[0].az;`);
  await key('ArrowRight');
  const a = await ev(`return window.__frames(${Math.round(0.3 * G.T1 / FRAME)}, ${FRAME});`);
  await key('ArrowRight');
  assert.equal(await chosen(), ids[n - 2], 'the second → chose the car after that one');
  const b = await ev(`return window.__frames(${Math.ceil((G.T_MAX + 2) / FRAME)}, ${FRAME});`), stop = lastMove(b);
  assert.ok(a.every((f) => f.moved) && b.slice(0, stop + 1).every((f) => f.moved), 'the camera never stops between the two keys and the landing');
  // L365 E (amended, the rule changed: his 02:30, the glide's time is set by the camera's arc, og.js GLIDE_SETS): the two-slot time is the glide's own
  // law's for this ring (glideTime)
  assert.ok((stop + 1) * FRAME <= Math.min(G.T_MAX, two) + 2 * FRAME, `it lands within the two-slot time after the second key (${((stop + 1) * FRAME).toFixed(3)} s)`);
  assert.ok(Math.abs(Math.abs(turned(az0, b[b.length - 1].az)) - 2 * STEP(n)) < 1e-3, 'it lands two slots on, at the second car');
  assert.ok(b.length - stop > 60, 'and moves no more for a second after: nothing was queued');

  if (!(await loadWorld(true))) { t.skip(worldWhy); return; }
  const r0 = await ev(`return window.__frames(1, ${FRAME})[0].az;`);
  await key('ArrowRight');
  const c = await ev(`return window.__frames(30, ${FRAME});`);
  assert.ok(Math.abs(Math.abs(turned(r0, c[0].az)) - STEP(n)) < 1e-3, 'reduced motion: the camera is at the next car on the first frame');
  assert.ok(c.slice(1).every((f) => !f.moved), 'reduced motion: and does not move after it');
  assert.deepEqual(errors, []);
});

test('row 4: the world: → brings the car standing to the right on screen, ← the one on the left', { skip }, async (t) => {
  if (!(await loadWorld())) { t.skip(worldWhy); return; }
  const ids = await cars();
  // the chosen car's two neighbours, each projected through the world's own camera at rest: which one stands right of the centre and which left
  const sides = () => ev(`const R = await import('/app/home/world/ringlayout.js'), W = window.__W, n = W.n, c = W.chosen();
    const x = (i) => { const f = R.frameAt(R.slotPhi(i, n, W.bays), n, W.ringR); return W.camera.position.clone().set(f.x, 1, f.z).project(W.camera).x; };
    const a = (c + 1) % n, b = (c - 1 + n) % n; return x(a) > x(b) ? { right: a, left: b, xr: x(a), xl: x(b) } : { right: b, left: a, xr: x(b), xl: x(a) };`);
  for (const [how, k, want] of [['key', 'ArrowRight', 'right'], ['key', 'ArrowLeft', 'left']]) {
    await ev(`window.__home.selectCar(${JSON.stringify(ids[2])}); window.__frames(240, ${FRAME}); return true;`);   // at rest on the third car
    const s = await sides();
    assert.ok(s.xr > 0 && s.xl < 0, `the neighbours stand either side of the centre (${s.xl.toFixed(2)}, ${s.xr.toFixed(2)})`);
    await key(k);
    assert.equal(await chosen(), ids[s[want]], `${how} ${k}: the car standing to the ${want} on screen`);
  }
  assert.deepEqual(errors, []);
});
