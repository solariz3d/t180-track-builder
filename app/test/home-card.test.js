// home-card.test.js: node --test app/test/home-card.test.js. An opening without the graphics card (app/home/card.js). The browser's answer and the program are the boundary, so they are stand-ins here.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createCard } = require('../home/card.js');

function bench({ adapter = async () => null, webgl = () => null, again = async () => true, brought = null } = {}) {
  const asked = [], errors = [], handed = [];
  const card = createCard({ adapter, webgl, brought, again: (a, back) => { asked.push(a); handed.push(back); return again(a); }, onError: (e) => errors.push(e.message) });
  return { card, asked, errors, handed };
}

test('an opening with the card leaves the program alone', async () => {
  const b = bench({ adapter: async () => ({}) });
  assert.equal(await b.card.look(), true); assert.deepEqual(b.asked, []); assert.equal(b.card.missing, false);
});
test('a machine that draws with WebGL alone has a card', async () => {
  const b = bench({ webgl: () => ({}) });
  assert.equal(await b.card.look(), true); assert.deepEqual(b.asked, []);
});
test('an opening without the card has the program start again, unasked', async () => {
  const b = bench();
  assert.equal(await b.card.look(), 'leaving'); assert.deepEqual(b.asked, [false]); assert.equal(b.card.missing, true);
});
test('a card that answers with an error is no card', async () => {
  const b = bench({ adapter: async () => { throw new Error('gone'); }, webgl: () => { throw new Error('gone'); } });
  assert.equal(await b.card.has(), false);
});
test('a program whose tries are used up says so, and the page stays', async () => {
  const b = bench({ again: async () => false });
  assert.equal(await b.card.look(), false);
});
test('a program that cannot start again is told of, and the page stays', async () => {
  const b = bench({ again: async () => { throw new Error('no such command'); } });
  assert.equal(await b.card.look(), false); assert.deepEqual(b.errors, ['no such command']);
});
test('two that ask while the program is leaving are one', async () => {
  const b = bench(); await Promise.all([b.card.look(), b.card.openAgain(), b.card.openAgain()]);
  assert.deepEqual(b.asked, [false]);
});
test('after a refusal the button asks anew', async () => {
  let n = 0; const b = bench({ again: async () => ++n > 1 });
  await b.card.look(); assert.equal(await b.card.openAgain(true), true); assert.deepEqual(b.asked, [false, true]);
});
test('a card lost after the first question is missed at the second', async () => {
  let there = true; const b = bench({ adapter: async () => (there ? {} : null) });
  assert.equal(await b.card.look(), true); there = false; assert.equal(await b.card.look(), 'leaving'); assert.deepEqual(b.asked, [false]);
});
test('a return that comes up without the card hands on what it was to come back to', async () => {
  const b = bench({ brought: 'his place' }); await b.card.look(); assert.deepEqual(b.handed, ['his place']);
  const c = bench({ brought: 'his place' }); await c.card.openAgain(true, 'a newer place'); assert.deepEqual(c.handed, ['a newer place']);
});
