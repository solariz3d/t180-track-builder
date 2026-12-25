// environments.test.js: node --test app/test/environments.test.js. Where a new track is built (app/core/environments.js): the rows, and that a track's world is its own. The list on the real
// page is in app/test/preview-world.test.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { ENVIRONMENTS, rowsHere } = require('../core/environments.js');
const { createCoreShell } = require('../core/coreshell.js');
const D = require('../../src/core/document.js');
const APP = path.join(__dirname, '..'), worldOf = (s) => s.getState().history.present.world || null;
const memory = () => { const kept = new Map(); return { kept, storage: { listDocs: async () => [...kept.keys()], saveDoc: async (n, t) => { kept.set(n, t); }, openDoc: async (n) => kept.get(n), saveAutosave: async () => {}, openAutosave: async () => null, clearAutosave: async () => {} } }; };

test('the desert is the first environment and the plain ground the last', () => {
  assert.equal(ENVIRONMENTS[0].world, 'desert'); assert.equal(ENVIRONMENTS[ENVIRONMENTS.length - 1].world, null);
});
test('the desert is offered only where this machine names it, and plain ground everywhere', () => {
  const names = (here) => rowsHere(here).map((e) => e.name);
  for (const none of [undefined, null, [], 'desert', { desert: true }, ['moon']]) assert.deepEqual(names(none), ['Empty'], JSON.stringify(none));
  assert.deepEqual(names(['desert']), ['Desert Hub', 'Empty']);
});
test('every environment has a name, words, a picture on disk, and a world a track can keep', () => {
  for (const e of ENVIRONMENTS) { assert.ok(e.name && e.says); assert.ok(fs.statSync(path.join(APP, e.picture)).size > 10000, e.picture); assert.equal(D.parse(D.serialize(D.createDoc('t', { world: e.world }))).world || null, e.world); }
});
test('a new track lies in the world it is given, whichever the last one lay in', async () => {
  const s = await createCoreShell(); s.newDoc('untitled', 'desert'); assert.equal(worldOf(s), 'desert'); s.newDoc('untitled', null); assert.equal(worldOf(s), null);
});
test('a new track that is given no world lies where the shell was told to begin', async () => {
  const s = await createCoreShell({ world: 'desert' }); s.newDoc(); assert.equal(worldOf(s), 'desert');
});
test('a saved track opens in the world it was drawn in, and one that names none on plain ground', async () => {
  const { storage, kept } = memory(), s = await createCoreShell({ storage });
  s.newDoc('untitled', 'desert'); await s.save('in the desert'); s.newDoc('untitled', null); await s.save('of before'); assert.equal('world' in JSON.parse([...kept.values()][1]), false);
  await s.open('in the desert'); assert.equal(worldOf(s), 'desert'); await s.open('of before'); assert.equal(worldOf(s), null);
});
test('a track from the desert, opened where the desert is off, is shown on plain ground and keeps its world when it is saved', async () => {
  const { storage, kept } = memory(), his = await createCoreShell({ storage, worlds: ['desert'] }); his.newDoc('untitled', 'desert'); await his.save('t'); assert.equal(his.worldHere(), 'desert');
  const s = await createCoreShell({ storage, worlds: [] }); await s.open('t'); assert.equal(s.worldHere(), null);
  kept.clear(); await s.save('t'); assert.equal(JSON.parse([...kept.values()][0]).world, 'desert');
});
