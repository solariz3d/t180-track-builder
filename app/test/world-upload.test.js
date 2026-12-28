// world-upload.test.js: node --test app/test/world-upload.test.js. Pictures sent to the card a piece a frame (app/home/world/upload.js), on three's own
// textures. The card and the browser's frames are the boundary, so they are fakes here: hub() keeps the state three keeps for a texture (its rules
// copied from Textures.updateTexture and WebGPUTextureUtils.createTexture, vendor/three/build/three.webgpu.js), and turn() runs one frame.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
let THREE, U;
test.before(async () => { THREE = await import('../vendor/three/build/three.core.js'); U = await import('../home/world/upload.js'); });

function hub({ webgpu = true, budget = 8192, refuse = () => false } = {}) {
  let waiting = [], n = 0; const writes = [], copies = [], whole = [], mips = [], cards = [], own = new WeakMap(), back = new WeakMap();
  const of = (map, k) => { if (!map.has(k)) map.set(k, {}); return map.get(k); };
  const backend = { isWebGPUBackend: webgpu, get: (t) => of(back, t), generateMipmaps: (t) => mips.push({ t, after: writes.length }),
    device: { queue: { writeTexture(to, data, layout, size) { if (refuse(to, n)) throw new Error('the card refused'); assert.ok(!to.texture.freed, 'written to a freed texture');
      writes.push({ frame: n, card: to.texture, level: to.mipLevel, y: to.origin.y, data: data.slice(), layout: { ...layout }, size: { ...size } }); },
      copyExternalImageToTexture(from, to, size) { assert.ok(!to.texture.freed); copies.push({ frame: n, source: from.source, from: from.origin.y, y: to.origin.y, size: { ...size } }); } } } };
  const renderer = { backend, initTexture(t) {
    const d = of(own, t); if (d.initialized && d.version === t.version) return;
    if (t.version > 0) {
      if (!d.made) { const b = of(back, t); b.initialized = true; b.texture = { of: t, freed: false }; cards.push(b.texture); d.made = true; }
      if (t.source.dataReady) whole.push({ t, frame: n });
      if (t.generateMipmaps && !t.mipmaps.length && t.mipmapsAutoUpdate) mips.push({ t, after: writes.length });
      if (t.onUpdate) t.onUpdate(t);
    }
    if (!d.initialized) { d.initialized = true; const off = () => { t.removeEventListener('dispose', off); of(back, t).texture.freed = true; own.delete(t); back.delete(t); }; t.addEventListener('dispose', off); }
    d.version = t.version; } };
  const settled = () => new Promise((r) => setImmediate(r));   // every promise answered so far has been heard
  return { renderer, writes, copies, whole, mips, cards, settled, waiting: () => waiting.length,
    sender: U.createSender({ renderer, frame: (f) => waiting.push(f), budget }),
    async turn() { n++; const run = waiting; waiting = []; for (const f of run) f(); await settled(); return writes.filter((w) => w.frame === n); },
    async all(cap = 500) { while (waiting.length) { assert.ok(cap-- > 0, 'it never ends'); await this.turn(); } } };
}
const FORMATS = { bc1: ['RGBA_S3TC_DXT1_Format', 4, 8], bc2: ['RGBA_S3TC_DXT3_Format', 4, 16], bc3: ['RGBA_S3TC_DXT5_Format', 4, 16], bc7: ['RGBA_BPTC_Format', 4, 16], rgba8: ['RGBAFormat', 1, 4] };
const bytes = (n, seed) => Uint8Array.from({ length: n }, (_, i) => (Math.imul(i + seed, 2654435761) >>> 24));
const levelsOf = (kind, w, h, one) => { const [, side, size] = FORMATS[kind], out = [];
  for (let k = 0; ; k++) { const width = Math.max(1, w >> k), height = Math.max(1, h >> k); out.push({ width, height, data: bytes(Math.ceil(width / side) * Math.ceil(height / side) * size, k * 7 + 1) }); if (one || (width === 1 && height === 1)) return out; } };
const packed = (kind = 'bc7', w = 128, h = 128, one = false) => { const t = new THREE.CompressedTexture(levelsOf(kind, w, h, one), w, h, THREE[FORMATS[kind][0]]); t.needsUpdate = true; return t; };
const plain = (w = 64, h = 64) => { const t = new THREE.DataTexture(bytes(w * h * 4, 3), w, h, THREE.RGBAFormat, THREE.UnsignedByteType); t.generateMipmaps = true; t.needsUpdate = true; return t; };
const heard = (ask) => { const h = { how: null }; ask.done.then((r) => { h.how = r.dropped ? 'dropped' : 'whole'; }, (e) => { h.how = 'failed'; h.error = e; }); return h; };
const sum = (ws) => ws.reduce((n, w) => n + w.data.length, 0);

test('an ask is not answered before the last piece of its last picture is up, and is answered in that frame', async () => {
  const H = hub(), a = packed(), b = packed('bc1'), total = sum(a.mipmaps) + sum(b.mipmaps), h = heard(H.sender.send([a, b]));
  let sent = 0, frames = 0;
  while (sent < total) { await H.settled(); assert.equal(h.how, null, `answered at ${sent} of ${total} bytes`); const now = sum(await H.turn()); assert.ok(now > 0); sent += now; frames++; }
  assert.equal(sent, total); assert.equal(h.how, 'whole'); assert.ok(frames > 2); assert.equal(H.waiting(), 0);
});

test('no frame sends more than the budget', async () => {
  const H = hub({ budget: 5000 }); H.sender.send([packed(), packed('bc1'), plain()]);
  while (H.waiting()) assert.ok(sum(await H.turn()) <= 5000);
  assert.ok(H.writes.length > 5);
});

test('a row larger than the budget goes alone, one row a frame', async () => {
  const H = hub({ budget: 100 }), t = packed('bc7', 64, 16, true); H.sender.send([t]);
  for (let r = 0; r < 4; r++) { const ws = await H.turn(); assert.deepEqual(ws.map((w) => [w.y, w.size.height, w.data.length]), [[r * 4, 4, 256]]); }
});

test('a level smaller than the budget goes whole', () => {
  const ps = U.piecesOf('bc7', levelsOf('bc7', 128, 128), 8192);   // 16384 bytes, then 4096 and down
  assert.deepEqual(ps.filter((p) => p.level === 0).map((p) => p.bytes), [8192, 8192]);
  assert.deepEqual(ps.filter((p) => p.level > 0).map((p) => p.level), [1, 2, 3, 4, 5, 6, 7]);
});

for (const kind of Object.keys(FORMATS)) test(`${kind}: every byte of every level is sent once, in rows that fit the format`, async () => {
  const [, side, size] = FORMATS[kind], w = side === 4 ? 60 : 37, h = side === 4 ? 36 : 23, H = hub({ budget: 300 }), levels = levelsOf(kind, w, h);
  let t; if (side === 4) t = packed(kind, w, h); else { t = plain(w, h); t.mipmaps = levels; }
  H.sender.send([t]); await H.all();
  const got = levels.map((l) => ({ data: new Uint8Array(l.data.length), times: new Uint8Array(l.data.length) }));
  for (const x of H.writes) { const l = levels[x.level], across = Math.ceil(l.width / side), rows = x.size.height / side;
    assert.equal(x.layout.bytesPerRow, across * size); assert.equal(x.size.width, across * side); assert.equal(x.y % side, 0); assert.ok(Number.isInteger(rows));
    assert.equal(x.layout.rowsPerImage, rows); assert.equal(x.data.length, rows * across * size);
    const from = x.y / side * across * size; got[x.level].data.set(x.data, from); for (let i = 0; i < x.data.length; i++) got[x.level].times[from + i]++; }
  levels.forEach((l, k) => { assert.deepEqual(got[k].data, l.data, `level ${k}`); assert.ok(got[k].times.every((n) => n === 1), `level ${k} once`); });
});

test('data that is a window on a larger buffer is sent from its own start', async () => {
  const H = hub(), t = packed('bc1', 16, 16, true), d = t.mipmaps[0].data, big = new Uint8Array(d.length + 50); big.set(d, 13); t.mipmaps[0].data = big.subarray(13, 13 + d.length);
  H.sender.send([t]); await H.all(); assert.deepEqual(H.writes[0].data, d);
});

test('a dropped ask sends nothing more, is answered as dropped, and what was made for it is freed', async () => {
  const H = hub(), a = packed('bc1', 16, 16), b = packed(), ask = H.sender.send([a, b]), h = heard(ask);
  await H.turn(); await H.turn(); const before = H.writes.length; assert.ok(before > 0);
  ask.drop(); await H.all(); await H.turn();
  assert.equal(H.writes.length, before); assert.equal(h.how, 'dropped'); assert.equal(H.cards.length, 2); assert.ok(H.cards.every((c) => c.freed));
});

test('the same picture asked again after a drop is sent whole again', async () => {
  const H = hub(), t = packed(), first = H.sender.send([t]); await H.turn(); first.drop();
  const from = H.writes.length, h = heard(H.sender.send([t])); await H.all();
  assert.equal(h.how, 'whole'); assert.equal(sum(H.writes.slice(from)), sum(t.mipmaps)); assert.equal(H.cards.length, 2); assert.ok(!H.cards[1].freed);
});

test('a drop leaves the picture another ask waits on, and the one another ask was given', async () => {
  const H = hub(), t = packed(), given = packed('bc1', 16, 16), one = H.sender.send([given, t, packed()]), two = heard(H.sender.send([given])), three = heard(H.sender.send([t]));
  await H.turn(); assert.equal(two.how, 'whole'); one.drop(); await H.all();
  assert.equal(three.how, 'whole'); assert.equal(sum(H.writes), sum(t.mipmaps) + sum(given.mipmaps)); assert.ok(H.cards.every((c) => !c.freed));
});

test('two asks share one budget', async () => {
  const H = hub(), a = heard(H.sender.send([packed()])), b = heard(H.sender.send([packed()]));
  while (H.waiting()) assert.ok(sum(await H.turn()) <= 8192);
  assert.deepEqual([a.how, b.how], ['whole', 'whole']);
});

test('a write that fails rejects its ask, frees its pictures, and leaves the other asks going', async () => {
  let bad; const H = hub({ refuse: (to) => to.texture.of === bad }), good = packed(); bad = packed();
  const a = heard(H.sender.send([packed('bc1', 16, 16), bad])), b = heard(H.sender.send([good])); await H.all();
  assert.equal(a.how, 'failed'); assert.match(a.error.message, /the card refused/); assert.equal(b.how, 'whole');
  for (const c of H.cards) assert.equal(c.freed, c.of !== good);
});

test('a picture with too few bytes is refused before anything is made for it', async () => {
  const H = hub(), t = packed(); t.mipmaps[2].data = t.mipmaps[2].data.subarray(1);
  const h = heard(H.sender.send([t])); await H.all(); assert.equal(h.how, 'failed'); assert.match(h.error.message, /level 2: 1023 bytes, needs 1024/); assert.equal(H.cards.length, 0);
});

test('an empty list is answered at once, with no frame asked', async () => {
  const H = hub(), h = heard(H.sender.send([])); await H.settled(); assert.equal(h.how, 'whole'); assert.equal(H.waiting(), 0);
});

test('three finds the picture on the card at its first draw, and the texture is left as its owner had it', async () => {
  const H = hub(), t = plain(); let told = 0; const onUpdate = t.onUpdate = () => { told++; assert.equal(sum(H.writes), t.image.data.length); };
  H.sender.send([t]); await H.all(); H.renderer.initTexture(t);
  assert.equal(H.whole.length, 0); assert.equal(H.cards.length, 1); assert.equal(told, 1);
  assert.deepEqual([t.source.dataReady, t.mipmapsAutoUpdate, t.onUpdate, t.version], [true, true, onUpdate, 1]);
});

test('a picture already on the card is not sent again, and a drop does not free it', async () => {
  const H = hub(), t = packed('bc1', 16, 16); H.renderer.initTexture(t);
  const ask = H.sender.send([t, packed()]); await H.turn(); ask.drop(); await H.all();
  assert.equal(H.writes.filter((w) => w.card.of === t).length, 0); assert.equal(H.cards.find((c) => c.of === t).freed, false);
});

test('mips the card makes are made once, after the last band', async () => {
  const H = hub({ budget: 4096 }), t = plain(); H.sender.send([t]); await H.all();
  assert.equal(H.writes.length, 4); assert.deepEqual(H.mips.map((m) => m.after), [4]);
});

test('a picture the browser decoded goes through three whole, in a frame with room for it', async () => {
  const H = hub({ budget: 5000 }), t = new THREE.Texture({ width: 64, height: 64 }); t.needsUpdate = true;
  const h = heard(H.sender.send([packed('bc7', 32, 32, true), t])); await H.turn(); assert.equal(H.whole.length, 0);   // 1024 bytes went, and 16384 do not fit beside them
  await H.turn(); assert.deepEqual(H.whole.map((x) => x.t), [t]); assert.equal(h.how, 'whole');
});

test('on the WebGL 2 fallback three sends each picture itself, one a frame', async () => {
  const H = hub({ webgpu: false }), h = heard(H.sender.send([packed(), packed('bc1', 16, 16), plain()])); await H.all();
  assert.deepEqual(H.whole.map((x) => x.frame), [1, 2, 3]); assert.equal(H.writes.length, 0); assert.equal(h.how, 'whole');
});

test('a texture its owner disposes under way drops the ask, and nothing is written to it after', async () => {
  const H = hub(), t = packed(), h = heard(H.sender.send([t])); await H.turn(); const before = H.writes.length;
  t.dispose(); await H.all(); assert.equal(h.how, 'dropped'); assert.equal(H.writes.length, before); assert.ok(H.cards[0].freed);
});

test('the sender disposed drops every ask', async () => {
  const H = hub(), a = heard(H.sender.send([packed()])), b = heard(H.sender.send([packed()])); H.sender.dispose(); await H.all();
  assert.deepEqual([a.how, b.how, H.writes.length], ['dropped', 'dropped', 0]);
});

test('the sender refuses what it needs and was not given, by name', () => {
  const ok = { renderer: { initTexture() {} }, frame() {} };
  assert.throws(() => U.createSender({ ...ok, renderer: null }), /needs a renderer/); assert.throws(() => U.createSender({ ...ok, frame: null }), /needs frame\(\)/);
  assert.throws(() => U.createSender({ ...ok, budget: 0 }), /needs a budget above 0/); assert.throws(() => U.piecesOf('bc9', []), /no format 'bc9'/);
});
// a picture the browser decoded went whole, 67 MB in one call at 4096 a side
test('a picture the browser decoded goes in bands too, every row once, each frame within the budget, and its mips are made after the last', async (t) => {
  const had = globalThis.ImageBitmap; globalThis.ImageBitmap = class { constructor(w, h) { this.width = w; this.height = h; } close() {} }; t.after(() => { globalThis.ImageBitmap = had; });
  const H = hub({ budget: 64 * 4 * 10 }), pic = new THREE.Texture(new globalThis.ImageBitmap(64, 64)); pic.generateMipmaps = true; pic.flipY = false; pic.needsUpdate = true; const h = heard(H.sender.send([pic]));
  await H.turn(); assert.equal(h.how, null); assert.equal(H.mips.length, 0); await H.all(); assert.equal(h.how, 'whole'); assert.equal(H.mips.length, 1); assert.equal(H.whole.length, 0, 'nothing of it by three');
  const rows = []; for (const c of H.copies) { assert.equal(c.source, pic.image); assert.equal(c.from, c.y); assert.equal(c.size.width, 64); for (let y = c.y; y < c.y + c.size.height; y++) rows.push(y); } assert.deepEqual(rows, Array.from({ length: 64 }, (_, i) => i));
  for (const f of new Set(H.copies.map((c) => c.frame))) assert.ok(H.copies.filter((c) => c.frame === f).reduce((k, c) => k + c.size.width * c.size.height * 4, 0) <= 64 * 4 * 10); });
