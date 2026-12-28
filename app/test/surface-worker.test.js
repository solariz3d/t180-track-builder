// surface-worker.test.js: node --test app/test/surface-worker.test.js. The road's asphalt drawn ahead in a worker (app/core/surfaceworker.js, app/core/textures.js drawAhead).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ROOT = path.join(__dirname, '../..'), { ASPHALT, drawAhead, createCoreTextures } = require('../core/textures.js'), S = require('../../src/texture/set.js');
const text = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

/** A Worker that runs the real script on the real files, each message cloned as a page's is. */
class RealWorker {
  constructor() {
    const self = { location: { href: 'http://x/app/core/surfaceworker.js' }, postMessage: (m) => { const d = structuredClone(m); setImmediate(() => this.onmessage({ data: d })); } };
    const box = vm.createContext(Object.assign(self, { self, console, performance, URL, TextEncoder, TextDecoder, setTimeout, clearTimeout, fetch: async (u) => { const p = new URL(u).pathname.slice(1), f = path.join(ROOT, p); return fs.existsSync(f) ? { ok: true, text: async () => text(p) } : { ok: false, status: 404 }; }, importScripts: () => vm.runInContext(text('app/lib/cjs.js'), box) }));
    vm.runInContext(text('app/core/surfaceworker.js'), box); this.box = box;
  }
  postMessage(m) { this.box.onmessage({ data: structuredClone(m) }); }
  terminate() { this.ended = true; }
}
const road = { segments: () => [{ kind: 'road', id: 'a' }] };

test('a worker that fails, or none, leaves the page to draw the asphalt itself', async () => {
  class Broken { postMessage() { setImmediate(() => this.onerror({ message: 'blocked' })); } terminate() {} }
  assert.equal(await drawAhead({ WorkerCtor: null }), false); assert.equal(await drawAhead({ WorkerCtor: Broken }), false); assert.equal(await drawAhead({ WorkerCtor: class { constructor() { throw new Error('no'); } } }), false);
  assert.equal(S.hasMade(ASPHALT, 1024), false);
});
test('the asphalt from the worker is the page\'s own, byte for byte, and is not asked for twice', async () => {   // (64 a side: this sandbox is some fifty times slower than a worker)
  const size = 64, own = S.makeMade(ASPHALT, size); assert.equal(await drawAhead({ WorkerCtor: RealWorker, size }), true); assert.equal(S.hasMade(ASPHALT, size), true);
  const t = S.buildTextureSet({ words: [{ id: 'a', word: 'straight', font: 'flat', textures: { floor: { make: ASPHALT, size } } }] }).textures[0]; assert.equal(Buffer.compare(Buffer.from(t.dds), Buffer.from(own.dds)), 0);
  assert.equal(await drawAhead({ WorkerCtor: RealWorker, size }), false);
});
test('the first road wears what was drawn ahead, and draws nothing itself', () => {
  const own = S.makeMade(ASPHALT, 1024); S.keepMade(ASPHALT, 1024, own); assert.equal(createCoreTextures(road).current().textures[0].dds, own.dds);
});
