// world-cache.test.js: node --test app/test/world-cache.test.js. The world's preload cache (app/home/world/carcache.js, L319 A): every car and skin the
// world loads is read once, kept for the session, and dropped (its GPU data freed through onDrop) when the AC folder changes or the car leaves the list.
// The reads are mocked at the boundary (the native read of the player's files); nothing here touches a disk.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createCarCache } = require('../home/world/carcache.js');

// a read the test resolves by hand: each call is recorded with its own resolve/reject
function manualRead() {
  const calls = [];
  const read = (kind, car, skin) => new Promise((resolve, reject) => calls.push({ kind, car, skin, resolve, reject }));
  return { read, calls };
}
const tick = () => new Promise((r) => setImmediate(r));

test('two asks for one car share one read, in flight and after', async () => {
  const { read, calls } = manualRead(), c = createCarCache({ read, root: 'C:/AC' });
  const a = c.model('t180_a'), b = c.model('t180_a');
  assert.equal(calls.length, 1); assert.deepEqual([calls[0].kind, calls[0].car], ['model', 't180_a']);
  calls[0].resolve({ id: 'A' });
  assert.equal(await a, await b);
  assert.equal(await c.model('t180_a'), await a);
  assert.equal(calls.length, 1);
  assert.deepEqual(c.stats(), { kept: 1, inFlight: 0, reads: 1, failed: 0 });
});

test('a skin is kept per car and skin, apart from the car', async () => {
  const { read, calls } = manualRead(), c = createCarCache({ read, root: 'C:/AC' });
  const s1 = c.skin('t180_a', 'red'), s2 = c.skin('t180_a', 'blue'), s1b = c.skin('t180_a', 'red'), m = c.model('t180_a');
  assert.deepEqual(calls.map((x) => [x.kind, x.car, x.skin]), [['skin', 't180_a', 'red'], ['skin', 't180_a', 'blue'], ['model', 't180_a', undefined]]);
  calls.forEach((x, i) => x.resolve({ i }));
  assert.equal(await s1, await s1b); assert.notEqual(await s1, await s2); await m;
});

test('a failed read reaches every asker and is not kept: the next ask reads again', async () => {
  const { read, calls } = manualRead(), c = createCarCache({ read, root: 'C:/AC' });
  const a = c.model('t180_a'), b = c.model('t180_a');
  calls[0].reject(new Error('refused: not a file'));
  await assert.rejects(a, /refused: not a file/); await assert.rejects(b, /refused: not a file/);
  assert.deepEqual(c.stats(), { kept: 0, inFlight: 0, reads: 1, failed: 1 });
  const again = c.model('t180_a'); assert.equal(calls.length, 2); calls[1].resolve({ ok: 1 }); assert.deepEqual(await again, { ok: 1 });
});

test('a new AC folder drops everything kept, each value once through onDrop', async () => {
  const { read, calls } = manualRead(), dropped = [];
  const c = createCarCache({ read, root: 'C:/AC', onDrop: (v) => dropped.push(v) });
  const a = c.model('t180_a'), s = c.skin('t180_a', 'red'); calls[0].resolve('A'); calls[1].resolve('S'); await a; await s;
  c.setRoot('D:/Other AC');
  assert.deepEqual(dropped.sort(), ['A', 'S']);
  assert.equal(c.stats().kept, 0);
  c.model('t180_a'); assert.equal(calls.length, 3);   // read again, under the new folder
});

test('the same AC folder again keeps everything', async () => {
  const { read, calls } = manualRead(), dropped = [];
  const c = createCarCache({ read, root: 'C:/AC', onDrop: (v) => dropped.push(v) });
  const a = c.model('t180_a'); calls[0].resolve('A'); await a;
  c.setRoot('C:/AC');
  assert.deepEqual(dropped, []); await c.model('t180_a'); assert.equal(calls.length, 1);
});

test('a read still in flight when the folder changes reaches its asker but is never kept, and is dropped', async () => {
  const { read, calls } = manualRead(), dropped = [];
  const c = createCarCache({ read, root: 'C:/AC', onDrop: (v) => dropped.push(v) });
  const old = c.model('t180_a');
  c.setRoot('D:/Other AC');
  calls[0].resolve('OLD'); assert.equal(await old, 'OLD'); await tick();
  assert.deepEqual(dropped, ['OLD']); assert.equal(c.stats().kept, 0);
  const fresh = c.model('t180_a'); assert.equal(calls.length, 2); calls[1].resolve('NEW'); assert.equal(await fresh, 'NEW');
});

test('keep(list) drops the cars no longer listed, with their skins, and keeps the rest', async () => {
  const { read, calls } = manualRead(), dropped = [];
  const c = createCarCache({ read, root: 'C:/AC', onDrop: (v) => dropped.push(v) });
  const all = [c.model('t180_a'), c.skin('t180_a', 'red'), c.model('t180_b')]; calls.forEach((x, i) => x.resolve(['A', 'Ar', 'B'][i])); await Promise.all(all);
  c.keep(['t180_b']);
  assert.deepEqual(dropped.sort(), ['A', 'Ar']);
  await c.model('t180_b'); assert.equal(calls.length, 3);
});

test('an empty or non-string car or skin id is refused before any read', () => {
  const { read, calls } = manualRead(), c = createCarCache({ read, root: 'C:/AC' });
  for (const bad of ['', null, undefined, 3]) assert.throws(() => c.model(bad), /WORLD_CACHE: a car id/);
  assert.throws(() => c.skin('t180_a', ''), /WORLD_CACHE: a skin id/);
  assert.throws(() => createCarCache({ root: 'C:/AC' }), /WORLD_CACHE: needs read/);
  assert.equal(calls.length, 0);
});
