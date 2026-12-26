// core_environment.test.js: node --test test/core_environment.test.js. WHAT A SAVED TRACK REMEMBERS of an environment somebody brought in: its word (`world`), and its name and the file's sha
// (`environment`, src/core/document.js). A track without one is written as it always was.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/core/document.js');
const { createCoreShell } = require('../app/core/coreshell.js');
const SHA = 'ab'.repeat(32), WORLD = `own-${SHA.slice(0, 28)}`, ENV = { name: 'Green Valley', sha: SHA };
const OLD = `{\n  "schema": "t180b.core/3",\n  "generator": "x",\n  "name": "t",\n  "closed": false,\n  "start": {"pos":[0,0,0],"heading":0,"pitch":0},\n  "nextId": 1,\n  "pieces": []\n}\n`;

test('a track remembers its environment by name and by the file, written and read back', () => {
  const t = D.serialize(D.createDoc('t', { world: WORLD, environment: ENV }));
  assert.deepEqual(JSON.parse(t).environment, ENV); assert.deepEqual(D.parse(t).environment, ENV); assert.equal(D.parse(t).world, WORLD); assert.equal(D.serialize(D.parse(t)), t);
});
test('a track without one is written without a word of it', () => {
  for (const w of [null, 'desert']) assert.equal(/environment/.test(D.serialize(D.createDoc('t', { world: w }))), false);
});
test('an environment that is not a name and a sha is left out, and the track opens', () => {
  const o = JSON.parse(D.serialize(D.createDoc('t', { world: WORLD, environment: ENV })));
  for (const bad of [null, 7, 'x', {}, { name: 'a' }, { name: '', sha: SHA }, { name: 'a', sha: 'zz' }, { name: 'x'.repeat(61), sha: SHA }, { name: 'a\nb', sha: SHA }]) assert.equal('environment' in D.parse(JSON.stringify({ ...o, environment: bad })), false, JSON.stringify(bad));
});
test('moving the start and undoing it keep the environment', async () => {
  const s = await createCoreShell(); s.newDoc('untitled', WORLD, ENV); s.setStart({ pos: [1, 2, 3], heading: 1 }); assert.deepEqual(s.getState().history.present.environment, ENV); s.undo(); assert.deepEqual(s.getState().history.present.environment, ENV);
});
test('an environment brought in while the builder is open is shown from then on', async () => {
  const here = []; const s = await createCoreShell({ worlds: here }); s.newDoc('untitled', WORLD, ENV); assert.equal(s.worldHere(), null); here.push(WORLD); assert.equal(s.worldHere(), WORLD);
});
