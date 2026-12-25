// core_start_set.test.js: node --test test/core_start_set.test.js. THE TRACK'S START, SET BY HAND, and the WORLD it is drawn in (src/core/document.js setStart, `world`; the shell's
// setStart in app/core/coreshell.js): one undo step, saved and opened again, and moved later with every piece kept.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/core/document.js');
const E = require('../src/core/extend.js');
const { createCoreShell } = require('../app/core/coreshell.js');

const now = (s) => s.getState().history.present;
const three = (d) => { for (let i = 0; i < 3; i++) d = E.extend(d, { length: 120, targets: { kh: i === 1 ? 0.004 : 0 } }); return d; };

const ring = () => ({ ...D.appendPiece(D.createDoc('ring'), D.roadPiece({ length: 200 * Math.PI, channels: { kh: () => 0.01, kv: () => 0, phi: () => 0, w: () => 31, r: () => 2.993 } })), closed: true });   // one round of 100 m radius

test('setStart puts the start where it is told, and the pieces are the same objects', () => {
  const d = three(D.createDoc('t')), e = D.setStart(d, { pos: [100.123456, 20, -300], heading: 1 });
  assert.deepEqual(e.start, { pos: [100.1235, 20, -300], heading: 1, pitch: 0 });
  assert.equal(e.pieces, d.pieces); assert.deepEqual(d.start.pos, [0, 0, 0]);
});
test('setStart keeps what it is not told', () => {
  const d = D.createDoc('t', { start: { pos: [1, 2, 3], heading: 0.5, pitch: 0.1 } });
  assert.deepEqual(D.setStart(d, { heading: 2 }).start, { pos: [1, 2, 3], heading: 2, pitch: 0.1 });
});
test('setStart keeps the heading within half a turn', () => {
  assert.ok(Math.abs(D.setStart(D.createDoc('t'), { heading: 3 * Math.PI / 2 }).start.heading + Math.PI / 2) < 1e-5);
});
test('setStart refuses what is not a place, by name', () => {
  for (const bad of [{ pos: [1, 2] }, { pos: [1, NaN, 3] }, { pos: null }, { heading: Infinity }, { heading: '1' }, { pitch: 2 }]) assert.throws(() => D.setStart(D.createDoc('t'), bad), (e) => e.code === 'BAD_START', JSON.stringify(bad));
});
test('a track remembers its world: written, and read back', () => {
  const t = D.serialize(D.createDoc('t', { world: 'desert' }));
  assert.equal(JSON.parse(t).world, 'desert'); assert.equal(D.parse(t).world, 'desert'); assert.equal(D.serialize(D.parse(t)), t);
});
test('a world this builder does not know is kept, and what is no world word is left out', () => {
  const o = JSON.parse(D.serialize(D.createDoc('t')));
  assert.equal(D.parse(JSON.stringify({ ...o, world: 'moon-2' })).world, 'moon-2');
  for (const w of [null, 7, '', 'Two Words', 'x'.repeat(40), {}]) assert.equal('world' in D.parse(JSON.stringify({ ...o, world: w })), false, JSON.stringify(w));
});
test('the shell moves the start in one undo step, and undo and redo bring it back', async () => {
  const s = await createCoreShell(); s.adopt(three(D.createDoc('t')));
  const before = now(s), n = s.getState().history.past.length; s.setStart({ pos: [50, 6, 70], heading: 0.3 });
  assert.equal(s.getState().history.past.length, n + 1); assert.deepEqual(now(s).start.pos, [50, 6, 70]);
  assert.deepEqual(s.getState().resolved.start, { pos: [50, 6, 70], theta: 0.3, p: 0 }); assert.equal(s.getState().dirty, true);
  s.undo(); assert.equal(now(s), before); s.redo(); assert.deepEqual(now(s).start.pos, [50, 6, 70]);
});
test('the start moves under a closed track too, which stays closed', async () => {
  const s = await createCoreShell(); s.adopt(ring());
  s.setStart({ pos: [5, 0, 5] }); assert.deepEqual(now(s).start.pos, [5, 0, 5]); assert.equal(now(s).closed, true);
});
test('a bad start is said in the message, and nothing changes', async () => {
  const s = await createCoreShell(), d = now(s); s.setStart({ pos: [NaN, 0, 0] });
  assert.equal(now(s), d); assert.match(s.getState().message, /BAD_START/);
});
test('a shell opened in a world makes its new tracks there, and an opened track keeps its own answer', async () => {
  const files = {}, storage = { saveDoc: async (n, t) => { files[n] = t; }, openDoc: async (n) => files[n], listDocs: async () => Object.keys(files) };
  const s = await createCoreShell({ storage, world: 'desert' }); assert.equal(now(s).world, 'desert');
  s.setStart({ pos: [1, 2, 3], heading: 1 }); await s.save('there'); s.newDoc(); assert.equal(now(s).world, 'desert'); assert.deepEqual(now(s).start.pos, [0, 0, 0]);
  const plain = await createCoreShell({ storage }); assert.equal('world' in now(plain), false);
  await plain.open('there'); assert.equal(now(plain).world, 'desert'); assert.deepEqual(now(plain).start, { pos: [1, 2, 3], heading: 1, pitch: 0 });
  s.adopt(D.createDoc('old')); assert.equal('world' in now(s), false);
});
