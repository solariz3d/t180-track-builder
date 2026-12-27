// app/home/builderframe.js: the builder laid over the hub, and what is asked and given back. node --test app/test/builderframe.test.js
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { createBuilderFrame } = require('../home/builderframe.js');
function page() {
  const win = {}, body = { dataset: {}, kids: [], append(k) { this.kids.push(k); }, removeAttribute(n) { if (n === 'data-builder') delete this.dataset.builder; } };
  return { win, body, doc: { defaultView: win, body, createElement: () => ({ style: {}, addEventListener() {}, remove() { body.kids.splice(body.kids.indexOf(this), 1); } }) } };
}
const hubWith = (lend) => ({ ready: Promise.resolve(), W: { lend } });

test('one builder at a time, and none left once it is closed', () => {
  const p = page(), said = [], B = createBuilderFrame({ doc: p.doc, src: 'x', world: () => null, onOpen: () => said.push('open'), onClose: () => said.push('close') });
  B.open(); B.open(); assert.equal(p.body.kids.length, 1); assert.equal(B.isOpen(), true);
  p.win.T180BuilderFrame.leave(); assert.equal(p.body.kids.length, 0); assert.equal(B.isOpen(), false); assert.equal(p.win.T180BuilderFrame, undefined); assert.deepEqual(said, ['open', 'close']);
});
test('the window asks the builder\'s question only while the builder is open', () => {
  const p = page(), B = createBuilderFrame({ doc: p.doc, src: 'x', world: () => null }), q = { ask: () => 'cancel' };
  assert.equal(B.asks, null); B.open(); p.win.T180BuilderFrame.asks(q); assert.equal(B.asks, q); B.close(); assert.equal(B.asks, null);
});
test('the lent world is given back when the builder is closed, before the hub draws again', async () => {
  const p = page(), said = [], B = createBuilderFrame({ doc: p.doc, src: 'x', world: () => hubWith(() => ({ back: () => said.push('back') })), onClose: () => said.push('close') });
  B.open(); (await p.win.T180BuilderFrame.world())({}); B.close(); assert.deepEqual(said, ['back', 'close']);
});
test('a builder closed while it waited for the world gets none', async () => {
  const p = page(), B = createBuilderFrame({ doc: p.doc, src: 'x', world: () => hubWith(() => assert.fail('lent to nobody')) });
  B.open(); const take = await p.win.T180BuilderFrame.world(); B.close(); assert.throws(() => take({}), /closed/);
});
test('a hub with no world, or none to lend, says so', async () => {
  for (const [w, why] of [[null, /no world/], [{ ready: Promise.resolve(), W: {} }, /no desert/]]) { const p = page(), B = createBuilderFrame({ doc: p.doc, src: 'x', world: () => w }); B.open(); await assert.rejects(p.win.T180BuilderFrame.world(), why); }
});
