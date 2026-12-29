// home-world-light.test.js: node --test app/test/home-world-light.test.js
// THE WORLD'S LIGHT SET AND ITS SSR (L338; brief t180_home_launcher.md :354-356, his 01:28: "the highest one should still look the best, but not max out
// 100 of the gpu"): the world (app/home/world/world.js) draws E's L334 Medium light set at the look of today's High, and traces SSR only where the frame
// uses it. The REAL world on a ring of one small car the builder's own kn5 writer makes (no car file is used), in HEADLESS Chrome (never a window;
// --mute-audio through the shared launcher; the page titled zz-headless-test), served from this checkout, its frames ticked by hand. Skipped, with the
// reason, where there is no Chrome or where the world cannot start (no WebGPU or WebGL 2). Rows:
//   1  the light set is the 2 bars and the 2 blades: the 4 ring quads cast no light (their glow stays)
//   2  the set reaches only the lit slot (the chosen car's): its car and its deck take it, and the floor (LIT_FLOOR); every other car, deck and fixture
//      takes the sky alone
//   3  the set moves with the choice: after a glide only the new car and its deck take it; under reduced motion, on the first frame
//   4  SSR is traced only where the frame mixes it in (the clearcoat's Fresnel: the turntable tops, the cars' paint): nothing elsewhere, and the
//      turntable top still reflects
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path');
const { chromePath, launchChrome } = require('./soundrender.js');
const { writeKn5 } = require('../../src/export/kn5write.js');

const REPO = path.join(__dirname, '..', '..');
const CHROME = chromePath();
const skip = CHROME ? false : 'no Chrome here (set CHROME_PATH): the world is tested in headless Chrome';
const FRAME = 1 / 60;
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

// the world alone, full window, on demo.js's scan (every car the box car), in the hub's look
const PAGE = `<!doctype html><html lang="en" data-theme="hub"><head><meta charset="utf-8"><title>zz-headless-test</title>
<style>html, body { margin: 0; height: 100%; background: #000; } #slot { position: fixed; inset: 0; } t180-world { display: block; width: 100%; height: 100%; }</style></head>
<body data-tab="drive"><div id="slot"></div>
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
window.__world = home.scan().then(() => import('/app/home/world/world.js')).then(async (m) => {
  const el = document.createElement('t180-world'); document.getElementById('slot').append(el);
  try { await el.connect({ home, invoke, active: () => false }); } catch (e) { return { failed: (e && e.message) || String(e) }; }
  window.__W = el.W; window.__GLIDE = m.GLIDE; await el.W.restDone; return { ok: true };
});
window.__frames = (n, dt) => { for (let k = 0; k < n; k++) window.__W.tick(dt); return true; };
</script></body></html>`;

let srv, ch, ws, dir, base, send, ev, errors = [], loads = 0, worldWhy = null;
test.before(async () => {
  if (skip) return;
  srv = http.createServer((q, s) => {
    const url = q.url.split('?')[0];
    if (url === '/__light.html') { s.writeHead(200, { 'content-type': 'text/html' }); s.end(PAGE); return; }
    if (url === '/__car.kn5') { s.writeHead(200, { 'content-type': 'application/octet-stream' }); s.end(CAR); return; }
    const p = path.normalize(path.join(REPO, decodeURIComponent(url)));
    if (!p.startsWith(REPO)) { s.writeHead(403); s.end(); return; }
    fs.readFile(p, (e, b) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); s.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}/__light.html`;
  let tgt; ({ ch, dir, tgt } = await launchChrome(CHROME, ['--hide-scrollbars', '--window-size=1400,860', '--enable-unsafe-webgpu'], 't180wl-'));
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

/** the world at 1400 x 860, every car placed, at rest on the first car; false (and worldWhy) where it cannot start */
async function loadWorld(reduce = false) {
  errors = [];
  await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 860, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' }] });
  await send('Page.navigate', { url: `${base}?load=${++loads}` });
  let r = null;
  for (let i = 0; i < 300 && !r; i++) { await sleep(100); try { r = await ev('return window.__world ? await window.__world : null;'); } catch (e) { /* loading */ } }
  await ev("document.title = 'zz-headless-test'; return true;");
  if (!r || !r.ok) { worldWhy = `the world did not start here: ${r ? r.failed : 'no answer in 30 s'}`; return false; }
  await ev(`window.__home.selectCar(window.__home.state.cars[0].id); window.__frames(240, ${FRAME}); return true;`);
  return true;
}
const light = () => ev('return window.__W.light();');
const chosen = () => ev('return window.__W.chosen();');
/** where the set reaches: the slots whose deck takes it, the slots whose car takes it, and every other material that takes it */
const reachOf = (L) => ({ decks: L.reach.flatMap((x, i) => (x.deck ? [i] : [])), cars: L.reach.flatMap((x, i) => (x.car ? [i] : [])), others: L.others });

test('row 1: the light set is the 2 bars and the 2 blades; the 4 ring quads cast no light', { skip }, async (t) => {
  if (!(await loadWorld())) { t.skip(worldWhy); return; }
  const L = await light();
  assert.deepEqual([...L.kinds].sort(), ['bar', 'bar', 'blade', 'blade']);
  assert.deepEqual(errors, []);
});

test('row 2: the set reaches only the lit slot: its car and its deck, and the floor; every other car, deck and fixture takes the sky alone', { skip }, async (t) => {
  if (!(await loadWorld())) { t.skip(worldWhy); return; }
  const L = await light(), c = await chosen(), LIT_FLOOR = await ev('return (await import(\'/app/home/world/world.js\')).LIT_FLOOR;');
  assert.equal(L.floor, LIT_FLOOR, 'the floor takes the set as LIT_FLOOR says');
  assert.ok(L.reach.length >= 3 && L.reach.every((x) => x.placed), `every slot has its car (${L.reach.filter((x) => x.placed).length} of ${L.reach.length})`);
  assert.equal(L.lit, c, 'the lit slot is the chosen car\'s');
  assert.deepEqual(reachOf(L), { decks: [c], cars: [c], others: [] });
  assert.deepEqual(errors, []);
});

test('row 3: the set moves with the choice: after a glide only the new car and its deck take it; under reduced motion on the first frame', { skip }, async (t) => {
  if (!(await loadWorld())) { t.skip(worldWhy); return; }
  const G = await ev('return window.__GLIDE;'), n = (await light()).reach.length;
  await ev('window.__home.selectCar(window.__home.state.cars[1].id); return true;');
  await ev(`return window.__frames(${Math.ceil((G.T_MAX + G.LIGHT_ON + 0.5) / FRAME)}, ${FRAME});`);
  let L = await light();
  assert.equal(await chosen(), 1 % n);
  assert.deepEqual({ lit: L.lit, ...reachOf(L) }, { lit: 1 % n, decks: [1 % n], cars: [1 % n], others: [] }, 'after the glide');
  if (!(await loadWorld(true))) { t.skip(worldWhy); return; }
  await ev('window.__home.selectCar(window.__home.state.cars[2].id); return true;');
  await ev(`return window.__frames(1, ${FRAME});`);
  L = await light();
  assert.deepEqual({ lit: L.lit, ...reachOf(L) }, { lit: 2 % n, decks: [2 % n], cars: [2 % n], others: [] }, 'reduced motion: the first frame');
  assert.deepEqual(errors, []);
});

test('the car flown to wears the skin the hub says is chosen, the first time and on the way back', { skip }, async (t) => {
  if (!(await loadWorld())) { t.skip(worldWhy); return; }
  const flown = async (k) => { await ev(`window.__home.selectCar(window.__home.state.cars[${k}].id); return window.__frames(600, ${FRAME});`); await sleep(500);
    return ev(`window.__frames(60, ${FRAME}); const c = window.__home.state.choice, W = window.__W; return { said: { car: c.car, skin: c.skin }, worn: W.worn()[W.chosen()] };`); };
  await ev("window.__home.selectSkin('skin_2'); return true;");
  let r = await flown(1); assert.equal(r.said.skin, 'skin_2', 'a skin of the same name goes with him to the next car'); assert.deepEqual(r.worn, r.said, 'the first time');
  await ev("window.__home.selectSkin('skin_1'); return true;");
  r = await flown(0); assert.equal(r.said.skin, 'skin_1'); assert.deepEqual(r.worn, r.said, 'on the way back');
  assert.deepEqual(errors, []);
});

test('row 4: SSR is traced only where the frame mixes it in (the clearcoat\'s Fresnel): nothing elsewhere, and the turntable top still mirrors the cars', { skip }, async (t) => {
  if (!(await loadWorld())) { t.skip(worldWhy); return; }
  const r = await ev(`
    const W = window.__W, R = W.renderer, ssr = W.ssr.pass, sp = W.ssr.scene;
    await W.looksWarm; W.tick(1 / 60); W.render(); await W.done();   // (warm: the cars are made ready for the turntables' mirror; a tick puts them in it)
    const rt = sp.renderTarget, k = rt.textures.indexOf(sp.getTexture('refl')), w = rt.width, h = rt.height;
    const refl = await R.readRenderTargetPixelsAsync(rt, 0, 0, w, h, k);
    const srt = ssr._ssrRenderTarget, sw = srt.width, sh = srt.height, out = await R.readRenderTargetPixelsAsync(srt, 0, 0, sw, sh);
    const rc = refl.length / (w * h), oc = out.length / (sw * sh);
    let outside = 0, inside = 0, masked = 0;
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const fx = Math.min(w - 1, Math.floor((x + 0.5) / sw * w)), fy = Math.min(h - 1, Math.floor((y + 0.5) / sh * h));
      const mixedIn = refl[(fy * w + fx) * rc] > 0;
      let any = false; for (let c = 0; c < oc; c++) if (out[(y * sw + x) * oc + c] !== 0) any = true;
      if (!mixedIn) masked++;
      if (any && mixedIn) inside++; else if (any) outside++;
    }
    return { k, size: [w, h], ssrSize: [sw, sh], masked, inside, outside, mirror: W.mirror && W.mirror.state() };`);
  assert.ok(r.k >= 0, 'the scene pass has its refl attachment');
  assert.ok(r.masked > 0.25 * r.ssrSize[0] * r.ssrSize[1], `most of the frame takes no SSR (${r.masked} pixels)`);
  assert.equal(r.outside, 0, `SSR traced nothing outside the clearcoat (${r.outside} pixels)`);
  // the polished top has no clear coat for SSR to trace: what it shows is the planar mirror's (og.js MIRROR; its picture is world-reflect.test.js's)
  assert.ok(r.mirror && r.mirror.drawn, 'the turntables\' mirror is drawn');
  assert.ok(r.mirror.cars > 0 && r.mirror.inMirror === r.mirror.cars, `every mesh of the cars is in it (${r.mirror.inMirror} of ${r.mirror.cars})`);
  assert.deepEqual(errors, []);
});
