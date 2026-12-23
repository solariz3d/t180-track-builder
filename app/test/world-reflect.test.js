// world-reflect.test.js: node --test app/test/world-reflect.test.js
// THE TURNTABLE MIRROR (app/home/world/themes/og.js MIRROR): the chosen car is mirrored in the top of its turntable whichever way it faces, since
// the mirror is a planar reflector of the deck's plane and not a screen-space trace (which lost the car end-on to the camera). The REAL world (the
// Showroom: the car park on og's decks) on a ring of one red box car the builder's own kn5 writer makes (no car file is used), in HEADLESS Chrome
// (never a window; --mute-audio through the shared launcher; the page titled zz-headless-test), served from this checkout, its frames ticked and drawn
// by hand under reduced motion (so the car's slow turn never moves it between shots). Skipped, with the reason, where there is no Chrome or where the
// world cannot start (no WebGPU or WebGL 2). The Showroom's sun is set to a fixed noon. Rows:
//   1  every car the load placed is in the mirror, made ready ahead: none waits and none failed, and the mirror has drawn
//   2  facing the camera, the car shows red in the deck in front of it (the frame with the car, against the same frame with every car hidden)
//   3  facing away, the same
//   4  side-on, the same
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const { chromePath, launchChrome } = require('./soundrender.js');
const { writeKn5 } = require('../../src/export/kn5write.js');

const REPO = path.join(__dirname, '..', '..');
const CHROME = chromePath();
const skip = CHROME ? false : 'no Chrome here (set CHROME_PATH): the world is tested in headless Chrome';
const FRAME = 1 / 60, W_CSS = 1400, H_CSS = 860;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
// the deck in front of the car must read this much redder with the car than without it (mean of R - (G + B) / 2 over the strip, 0-255): the
// red car's own reflection. Measured on the world before the mirror: 0.28 facing, 0.29 away, 1.13 side-on (the screen-space trace's band alone);
// with the mirror: 3.69, 3.67 and 12.52
const MIN_RED = 2;

// a PNG of one colour (8-bit RGB), for the car's diffuse picture
function solidPng(rgb, n = 8) {
  const raw = Buffer.alloc(n * (n * 3 + 1));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) rgb.forEach((c, k) => { raw[y * (n * 3 + 1) + 1 + x * 3 + k] = c; });
  const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ~c >>> 0; };
  const chunk = (ty, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(ty), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(n, 0); ih.writeUInt32BE(n, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
// one small car: a red box on the turntable, longer than wide
function boxCar() {
  const P = [], N = [], UV = [], I = [];
  const face = (n, corners) => { const v = P.length / 3; for (const c of corners) { P.push(...c); N.push(...n); } UV.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(v, v + 1, v + 2, v, v + 2, v + 3); };
  const [x, y, z] = [0.9, 1.1, 2.1];
  face([0, 1, 0], [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]]);
  face([0, 0, 1], [[-x, 0.1, z], [x, 0.1, z], [x, y, z], [-x, y, z]]);
  face([0, 0, -1], [[x, 0.1, -z], [-x, 0.1, -z], [-x, y, -z], [x, y, -z]]);
  face([1, 0, 0], [[x, 0.1, z], [x, 0.1, -z], [x, y, -z], [x, y, z]]);
  face([-1, 0, 0], [[-x, 0.1, -z], [-x, 0.1, z], [-x, y, z], [-x, y, -z]]);
  return writeKn5({ textures: [{ name: 'red.png', data: solidPng([230, 20, 20]) }],
    materials: [{ name: 'body', shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0, props: [], samplers: [{ name: 'txDiffuse', slot: 0, texture: 'red.png' }] }],
    root: { type: 'dummy', name: 'car', matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], children: [
      { type: 'mesh', name: 'body', material: 0, positions: new Float32Array(P), normals: new Float32Array(N), uvs: new Float32Array(UV), indices: new Uint16Array(I),
        castShadows: true, visible: true, transparent: false, renderable: true }] } });
}
const CAR = boxCar();

// a PNG decoder for Chrome's screenshots: 8-bit RGB or RGBA, not interlaced -> { w, h, bpp, px }
function png(buf) {
  let o = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (o < buf.length) { const len = buf.readUInt32BE(o), type = buf.toString('ascii', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || d[12] !== 0) throw new Error('png: not 8-bit / interlaced'); ct = d[9]; }
    else if (type === 'IDAT') idat.push(d); else if (type === 'IEND') break; o += 12 + len; }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : 0; if (!bpp) throw new Error(`png: colour type ${ct}`);
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
    for (let x = 0; x < stride; x++) { const a = x >= bpp ? px[dst + x - bpp] : 0, b = y ? px[dst - stride + x] : 0, c = x >= bpp && y ? px[dst - stride + x - bpp] : 0, v = raw[src + x];
      let p; switch (f) { case 0: p = v; break; case 1: p = v + a; break; case 2: p = v + b; break; case 3: p = v + ((a + b) >> 1); break;
        case 4: { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); p = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); break; }
        default: throw new Error(`png: filter ${f}`); }
      px[dst + x] = p & 255; } }
  return { w, h, bpp, px };
}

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
  window.__W = el.W; await el.W.restDone; if (el.W.looksWarm) await el.W.looksWarm; return { ok: true };
});
window.__frames = (n, dt) => { for (let k = 0; k < n; k++) window.__W.tick(dt); return true; };
// the chosen car's meshes, and its screen box and its mirror image's (y -> 2 x the deck top - y), each as [x0, y0, x1, y1] in 0..1 of the view
window.__carBox = async () => {
  const THREE = await import('/app/vendor/three/build/three.webgpu.js'), W = window.__W, cam = W.camera, cp = new THREE.Vector3(); W.scene.updateMatrixWorld(true); cam.updateMatrixWorld(); cam.getWorldPosition(cp);
  let best = null, bd = 1e9; W.scene.traverse((o) => { if (o.isMesh && o.visible && 'mat' in o.userData) { const d = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).distanceTo(cp); if (d < bd) { bd = d; best = o; } } });
  if (!best) return null;
  // the car's own box, turned as the car is: a box along the world's axes round a car in a bay that is not square to them takes in bare deck beside it
  best.geometry.computeBoundingBox(); const L = best.geometry.boundingBox, at = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(best.matrixWorld);
  const y0 = at(L.min.x, L.min.y, L.min.z).y, rect = (mir) => { const xs = [], ys = []; for (const x of [L.min.x, L.max.x]) for (const y of [L.min.y, L.max.y]) for (const z of [L.min.z, L.max.z]) {
    const v = at(x, y, z); if (mir) v.y = 2 * y0 - v.y; v.project(cam); xs.push((v.x + 1) / 2); ys.push((1 - v.y) / 2); } return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  return { car: rect(false), mirror: rect(true) };
};
// turn the chosen car so its +z points at the camera, then by rel (radians) more
window.__face = async (rel) => {
  const THREE = await import('/app/vendor/three/build/three.webgpu.js'), W = window.__W, cp = new THREE.Vector3(); W.camera.getWorldPosition(cp);
  W.turn(0); window.__frames(1, ${FRAME}); W.scene.updateMatrixWorld(true);
  let near = null, nd = 1e9; W.scene.traverse((o) => { if (o.isMesh && 'mat' in o.userData) { const p = new THREE.Vector3(); o.getWorldPosition(p); const d = p.distanceTo(cp); if (d < nd) { nd = d; near = o; } } });
  const q = new THREE.Quaternion(); near.parent.getWorldQuaternion(q); const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q), c = new THREE.Vector3(); near.parent.getWorldPosition(c);
  const off = Math.atan2(cp.x - c.x, cp.z - c.z) - Math.atan2(f.x, f.z); W.turn(off + rel); window.__frames(2, ${FRAME}); return true;
};
window.__cars = (on) => { window.__W.scene.traverse((o) => { if (o.isMesh && 'mat' in o.userData) o.visible = on; }); return true; };
</script></body></html>`;

let srv, ch, ws, dir, base, send, ev, errors = [], loads = 0, worldWhy = null;
test.before(async () => {
  if (skip) return;
  srv = http.createServer((q, s) => {
    const url = q.url.split('?')[0];
    if (url === '/__reflect.html') { s.writeHead(200, { 'content-type': 'text/html' }); s.end(PAGE); return; }
    if (url === '/__car.kn5') { s.writeHead(200, { 'content-type': 'application/octet-stream' }); s.end(CAR); return; }
    const p = path.normalize(path.join(REPO, decodeURIComponent(url)));
    if (!p.startsWith(REPO)) { s.writeHead(403); s.end(); return; }
    fs.readFile(p, (e, b) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); s.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}/__reflect.html`;
  let tgt; ({ ch, dir, tgt } = await launchChrome(CHROME, ['--hide-scrollbars', `--window-size=${W_CSS},${H_CSS}`, '--enable-unsafe-webgpu'], 't180wr-'));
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

/** the world at W_CSS x H_CSS under reduced motion, every car placed and made ready, at rest on the first car; false (and worldWhy) where it cannot start */
let loaded = false;
async function loadWorld() {
  if (loaded) return true;
  errors = [];
  await send('Emulation.setDeviceMetricsOverride', { width: W_CSS, height: H_CSS, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await send('Page.navigate', { url: `${base}?load=${++loads}` });
  let r = null;
  for (let i = 0; i < 600 && !r; i++) { await sleep(100); try { r = await ev('return window.__world ? await window.__world : null;'); } catch (e) { /* loading */ } }
  await ev("document.title = 'zz-headless-test'; return true;");
  if (!r || !r.ok) { worldWhy = `the world did not start here: ${r ? r.failed : 'no answer in 60 s'}`; return false; }
  // the sun at a fixed noon (the Showroom's day follows the PC's clock), so every run is lit alike
  await ev(`if (window.__W.solar) window.__W.solar.clock('2026-06-21T12:00:00'); window.__home.selectCar(window.__home.state.cars[0].id); window.__frames(60, ${FRAME}); return true;`);
  loaded = true; return true;
}
const shoot = async () => { await ev('window.__W.render(); await window.__W.done(); window.__W.render(); await window.__W.done(); return true;');
  const d = await send('Page.captureScreenshot', { format: 'png' }); return png(Buffer.from(d.result.data, 'base64')); };
/** the car turned rel (radians) from facing the camera: the deck strip in front of it (inside its mirror image's box, below its own), and how
 *  much redder that strip is with the car than without it */
async function redInFront(rel) {
  await ev(`await window.__face(${rel}); return true;`);
  const box = await ev('return await window.__carBox();');
  assert.ok(box, 'the chosen car was found');
  const withCar = await shoot();
  await ev('return window.__cars(false);'); const noCar = await shoot(); await ev('return window.__cars(true);');
  const { w, h, bpp } = withCar, x0 = Math.max(0, Math.round(box.mirror[0] * w)), x1 = Math.min(w, Math.round(box.mirror[2] * w));
  const y0 = Math.max(0, Math.round(box.car[3] * h) + 2), y1 = Math.min(h, Math.round(box.mirror[3] * h));
  let sum = 0, n = 0;
  const red = (px, i) => px[i] - (px[i + 1] + px[i + 2]) / 2;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * w + x) * bpp; sum += red(withCar.px, i) - red(noCar.px, i); n++; }
  assert.ok(n > 500, `the strip in front of the car is on screen (${n} pixels)`);
  return { red: +(sum / n).toFixed(2), n };
}

test('row 1: every car the load placed is in the mirror, made ready ahead: none waits, none failed, and the mirror has drawn', { skip }, async (t) => {
  if (!(await loadWorld())) { t.skip(worldWhy); return; }
  await shoot();
  const s = await ev('return window.__W.mirror ? window.__W.mirror.state() : null;');
  assert.ok(s, 'the world has a mirror');
  assert.ok(s.cars > 0, 'cars were placed');
  assert.deepEqual({ inMirror: s.inMirror, failed: s.failed, pending: s.pending, drawn: s.drawn }, { inMirror: s.cars, failed: 0, pending: 0, drawn: true });
  assert.deepEqual(errors, []);
});

test('row 2: facing the camera, the car shows in the deck in front of it', { skip }, async (t) => {
  if (!(await loadWorld())) { t.skip(worldWhy); return; }
  const r = await redInFront(0);
  assert.ok(r.red >= MIN_RED, `the deck in front reads ${r.red} redder with the car (at least ${MIN_RED})`);
  assert.deepEqual(errors, []);
});

test('row 3: facing away, the car shows in the deck in front of it', { skip }, async (t) => {
  if (!(await loadWorld())) { t.skip(worldWhy); return; }
  const r = await redInFront(Math.PI);
  assert.ok(r.red >= MIN_RED, `the deck in front reads ${r.red} redder with the car (at least ${MIN_RED})`);
  assert.deepEqual(errors, []);
});

test('row 4: side-on, the car shows in the deck in front of it', { skip }, async (t) => {
  if (!(await loadWorld())) { t.skip(worldWhy); return; }
  const r = await redInFront(Math.PI / 2);
  assert.ok(r.red >= MIN_RED, `the deck in front reads ${r.red} redder with the car (at least ${MIN_RED})`);
  assert.deepEqual(errors, []);
});
