'use strict';
// node --test app/test/world-shade.test.js: SHADOWS CREEP. The land's shadow as the card holds it, frame by frame, while the sun takes a step; and when a place's own picture may be taken again.
const test = require('node:test'), assert = require('node:assert/strict');
const { openedLand } = require('./landfile.js');

// what a point reads: the two heights in the card's picture, and how far it has gone from the one to the other. The weight is the one uniform in the shade's own node
function rig(THREE, LD) {
  const land = openedLand(), real = performance.now, sent = { rows: 0, most: 0, when: [] }; let now = 1000, card = null; performance.now = () => now;
  const shade = LD.makeShade(land), tex = shade.tex, N = tex.image.width, row = N * 4;
  const upload = () => { card = tex.image.data.slice(); };
  const renderer = { backend: { isWebGPUBackend: true, get: () => ({ initialized: !!card, texture: {} }), device: { queue: { writeTexture: (into, data, lay, size) => { card.set(data, into.origin.y * row); sent.rows += size.height; sent.most = Math.max(sent.most, data.byteLength); sent.when.push([now, data.byteLength]); assert.equal(lay.bytesPerRow, row * 2); } } } } };
  const f = THREE.DataUtils.fromHalfFloat, read = () => { const w = shade.way(), out = new Float64Array(N * N / 16 | 0); for (let i = 0; i < out.length; i++) { const q = i * 16 * 4; out[i] = f(card[q]) * (1 - w) + f(card[q + 2]) * w; } return out; };
  return { shade, renderer, upload, read, sent, tick: (ms) => { now += ms; shade.step(renderer); }, end: () => { performance.now = real; shade.dispose(); } };
}
const far = (a, b) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);
const sun = (THREE, az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); };

test('as the sun takes a step the land\'s shadow goes to its new place a little every frame, and arrives', async () => {
  const THREE = await import('../vendor/three/build/three.webgpu.js'), LD = await import('../home/world/outside/landdraw.js'), R = rig(THREE, LD);
  try {
    R.shade.setSun(sun(THREE, 40, 15), true); R.upload(); const from = R.read();
    R.shade.setSun(sun(THREE, 40.3, 15.2)); let was = from, most = 0, frames = 0, still = 0;
    while (still < 60 && frames < 5000) { R.tick(16); frames++; const is = R.read(), d = far(is, was); most = Math.max(most, d); still = d === 0 && frames > 400 ? still + 1 : 0; was = is; }
    const S = rig(THREE, LD); let want; try { S.shade.setSun(sun(THREE, 40.3, 15.2), true); S.upload(); want = S.read(); } finally { S.end(); }
    assert.ok(far(from, want) > 1, 'the step is one that shows'); assert.ok(far(was, want) < 0.1, `it arrived: ${far(was, want)} m off`);
    assert.ok(most < far(from, want) / 100, `the largest change in a frame is ${most} m, of ${far(from, want)}`);
    assert.ok(R.sent.most <= 394e3, `${R.sent.most} bytes in one frame`);
  } finally { R.end(); }
});

test('a sun that steps again before the last step has run out makes no jump either', async () => {
  const THREE = await import('../vendor/three/build/three.webgpu.js'), LD = await import('../home/world/outside/landdraw.js'), R = rig(THREE, LD);
  try {
    R.shade.setSun(sun(THREE, 40, 15), true); R.upload(); let was = R.read(), most = 0;
    for (let k = 0; k < 6; k++) { R.shade.setSun(sun(THREE, 40 + 0.1 * (k + 1), 15)); for (let i = 0; i < 150; i++) { R.tick(16); const is = R.read(); most = Math.max(most, far(is, was)); was = is; } }
    assert.ok(most > 0 && most < 1, `${most} m in one frame`);
  } finally { R.end(); }
});

// the browser takes some 7 MB in a fifth of a second and then holds the page until the card has caught up: frames of 20 to 35 ms at each step of the sun
test('the new shadow goes to the card evenly, at 300 frames a second as at 60, and is there well before the sun\'s next step', async () => {
  const THREE = await import('../vendor/three/build/three.webgpu.js'), LD = await import('../home/world/outside/landdraw.js');
  for (const ms of [3, 16]) { const R = rig(THREE, LD); try { R.shade.setSun(sun(THREE, 40, 15), true); R.upload(); R.shade.setSun(sun(THREE, 40.3, 15.2)); const N = R.shade.tex.image.width;
    for (let i = 0; i * ms < 3000; i++) R.tick(ms);
    const w = R.sent.when, most = Math.max(...w.map(([t]) => w.reduce((s, [u, n]) => s + (u >= t && u < t + 200 ? n : 0), 0)));
    assert.equal(R.sent.rows, N, `every row, once, in 3 s of frames of ${ms} ms`); assert.ok(most <= 3e6, `${most} bytes within 200 ms, in frames of ${ms} ms`); } finally { R.end(); } }
});

test('a place\'s picture is taken again by the clock outside an idle shot, and in one only where it is not seen or just after a cut', async () => {
  const { due } = await import('../home/world/kit/shadow.js'), yes = () => true, no = () => false;
  assert.equal(due(0.1, { shot: false, seen: yes, cut: 0 }), false); assert.equal(due(0.2, { shot: false, seen: yes, cut: 1e6 }), true);
  assert.equal(due(0.2, { shot: true, seen: yes, cut: 0 }), false); assert.equal(due(0.2, { shot: true, seen: no, cut: 5000 }), true); assert.equal(due(0.1, { shot: true, seen: no, cut: 0 }), false);
  assert.equal(due(1.2, { shot: true, seen: yes, cut: 200 }), true); assert.equal(due(1.2, { shot: true, seen: yes, cut: 5000 }), false);
});

test('a picture is seen where the camera looks at it, and not beside, behind or without one', async () => {
  const THREE = await import('../vendor/three/build/three.webgpu.js'), { makeShadow, watcher } = await import('../home/world/kit/shadow.js');
  const S = makeShadow({ center: [0, 0, 0], radius: 50, size: 256 }), cam = new THREE.PerspectiveCamera(20, 16 / 9, 0.1, 12000), look = (x, z, tx, tz) => { cam.position.set(x, 0, z); cam.lookAt(tx, 0, tz); cam.updateMatrixWorld(true); return S.seen(); };
  try { assert.equal(S.seen(), true, 'no camera is known: it may be'); watcher.camera = cam;
    assert.equal(look(0, 1000, 0, 0), true); assert.equal(look(0, 1000, 0, 2000), false, 'behind'); assert.equal(look(0, 1000, 1000, 0), false, 'beside'); assert.equal(look(0, 1000, 200, 0), true, 'its edge comes in'); assert.equal(look(10, 0, 500, 0), true, 'the eye stands in it'); }
  finally { watcher.camera = null; S.dispose(); }
});
