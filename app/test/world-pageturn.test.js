'use strict';
// app/home/world/pageturn.js: the page's turn, on one channel for all.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const Own = globalThis.MessageChannel, made = [];
globalThis.MessageChannel = class { constructor() { const c = new Own(); made.push(c); return c; } };
after(() => { for (const c of made) c.port1.close(); globalThis.MessageChannel = Own; });   // (node waits for an open port; a page does not)
const load = () => import(pathToFileURL(path.join(__dirname, '..', 'home/world/pageturn.js')).href);

test('a thousand turns come in the order they were asked, none before what runs now is over, and make one channel', async () => {
  const { afterThis, pageTurn } = await load(), got = [];
  for (let i = 0; i < 1000; i++) afterThis(() => got.push(i));
  assert.equal(got.length, 0); await pageTurn(); assert.deepEqual(got, Array.from({ length: 1000 }, (_, i) => i)); assert.equal(made.length, 1);
});
test('what is asked for within a turn comes in a later one, and what is no function is refused at once', async () => {
  const { afterThis, pageTurn } = await load(), got = [];
  afterThis(() => { afterThis(() => got.push('inner')); got.push('outer'); }); await pageTurn(); assert.deepEqual(got, ['outer']); await pageTurn(); assert.deepEqual(got, ['outer', 'inner']);
  assert.throws(() => afterThis(), /needs a function/);
});
