// app/home/builderframe.js: the builder laid over the hub, and what is asked. node --test app/test/builderframe.test.js
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { createBuilderFrame } = require('../home/builderframe.js');
function page() {
  const win = {}, body = { dataset: {}, kids: [], append(k) { this.kids.push(k); }, removeAttribute(n) { if (n === 'data-builder') delete this.dataset.builder; } };
  return { win, body, doc: { defaultView: win, body, createElement: () => ({ style: {}, addEventListener() {}, remove() { body.kids.splice(body.kids.indexOf(this), 1); } }) } };
}

test('one builder at a time, and none left once it is closed', () => {
  const p = page(), said = [], B = createBuilderFrame({ doc: p.doc, src: 'x', onOpen: () => said.push('open'), onClose: () => said.push('close') });
  B.open(); B.open(); assert.equal(p.body.kids.length, 1); assert.equal(B.isOpen(), true);
  p.win.T180BuilderFrame.leave(); assert.equal(p.body.kids.length, 0); assert.equal(B.isOpen(), false); assert.equal(p.win.T180BuilderFrame, undefined); assert.deepEqual(said, ['open', 'close']);
});
test('the window asks the builder\'s question only while the builder is open', () => {
  const p = page(), B = createBuilderFrame({ doc: p.doc, src: 'x' }), q = { ask: () => 'cancel' };
  assert.equal(B.asks, null); B.open(); p.win.T180BuilderFrame.asks(q); assert.equal(B.asks, q); B.close(); assert.equal(B.asks, null);
});
