// texmaker-worn.test.js: node --test app/test/texmaker-worn.test.js. Which texture a track wears in the Track Builder (app/texmaker/worn.js). Stated first:
//   · a track opened wears the texture it was given; one that was given none gets the plain surface back, never the last track's;
//   · a texture chosen on a saved track is kept for it at once; chosen before the first save, it is kept at that save; saved under another name, the copy wears it too;
//   · another surface chosen takes the texture off the track;
//   · a texture that is gone or broken is said, the track gets the plain surface, and what it was given stays written down;
//   · of two tracks opened quickly, the later one's texture is what is worn.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createWorn } = require('../texmaker/worn.js');

function setup({ on = {}, files = { A: 'a', B: 'b' }, slow = {} } = {}) {
  const log = [], said = []; let wearing = null;
  const store = { onTracks: async () => ({ ...on }), putOn: async (t, n) => { if (n) on[t] = n; else delete on[t]; }, list: async () => Object.keys(files).map((name) => ({ name })),
    read: async (n) => { if (slow[n]) await slow[n]; if (!(n in files)) throw new Error(`there is no texture named "${n}"`); return files[n]; } };
  const w = createWorn({ store, wear: (n, b) => { if (b === 'broken') throw new Error('it is no picture'); wearing = n; log.push(n); }, plain: () => { wearing = null; log.push(null); }, say: (t) => said.push(t) });
  let history = {}; const see = (name, { opened = false } = {}) => { if (opened) history = {}; return w.follow({ name, history }); };
  return { w, on, files, said, log, see, edit: (name) => { history = {}; return w.follow({ name, history }); }, wearing: () => wearing };
}
test('a track opened wears what it was given, and the next one does not keep it', async () => {
  const t = setup({ on: { Lap: 'A' } }); await t.see(null); await t.see('Lap', { opened: true }); assert.equal(t.wearing(), 'A');
  await t.see('Other', { opened: true }); assert.equal(t.wearing(), null); assert.deepEqual(t.on, { Lap: 'A' });
});
test('chosen on a saved track it is kept at once; another surface takes it off', async () => {
  const t = setup(); await t.see('Lap', { opened: true }); await t.w.choose('B'); assert.equal(t.wearing(), 'B'); assert.deepEqual(t.on, { Lap: 'B' });
  await t.w.choose(null); assert.deepEqual(t.on, {}); assert.equal(t.w.name, null);
});
test('chosen before the first save it is kept at that save, and a copy under another name wears it too', async () => {
  const t = setup(); await t.see(null); await t.w.choose('A'); assert.deepEqual(t.on, {}); await t.edit(null); await t.see('Lap'); assert.deepEqual(t.on, { Lap: 'A' });
  await t.edit('Lap'); await t.see('Lap 2'); assert.deepEqual(t.on, { Lap: 'A', 'Lap 2': 'A' }); assert.equal(t.wearing(), 'A');
});
test('a plain track saved over the name of one that wore a texture does not take that texture on', async () => {
  const t = setup({ on: { Lap: 'A' } }); await t.see(null); await t.see('Lap'); assert.deepEqual(t.on, {}); assert.equal(t.wearing(), null);
});
test('a new track begins plain', async () => {
  const t = setup({ on: { Lap: 'A' } }); await t.see('Lap', { opened: true }); await t.see(null, { opened: true }); assert.equal(t.wearing(), null); assert.deepEqual(t.on, { Lap: 'A' });
});
test('edits change nothing', async () => { const t = setup({ on: { Lap: 'A' } }); await t.see('Lap', { opened: true }); for (let i = 0; i < 5; i++) await t.edit('Lap'); assert.deepEqual(t.log, ['A']); });
test('a texture that is gone, or is no picture, is said; the track is plain and what it was given stays', async () => {
  for (const files of [{}, { A: 'broken' }]) { const t = setup({ on: { Lap: 'A' }, files }); await t.see('Lap', { opened: true }); assert.equal(t.wearing(), null); assert.match(t.said.join(), /"A"/); assert.deepEqual(t.on, { Lap: 'A' }); }
});
test('of two tracks opened quickly the later one counts', async () => {
  let go; const t = setup({ on: { One: 'A', Two: 'B' }, slow: { A: new Promise((r) => { go = r; }) } }), first = t.see('One', { opened: true }); await new Promise((r) => { setImmediate(r); });
  const second = t.see('Two', { opened: true }); await second; go(); await first; assert.equal(t.wearing(), 'B');
});

test('the builder\'s Road surface menu: a track that wears a kept text saved as a file gives the DDS the text gives, and Asphalt takes it off', async () => {
  const fake = require('./palette-fakedom.js'), restore = fake.install(), prevCE = global.CustomEvent, zlib = require('zlib');
  const TM = require('../../src/texmaker/index.js'), K = require('../../src/texmaker/keep.js'), T = require('../../src/texture/index.js'), { createCoreShell } = require('../core/coreshell.js');
  global.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } };
  Object.defineProperty(fake.Element.prototype, 'classList', { configurable: true, get() { return { toggle: () => {}, add: () => {} }; } });
  fake.Element.prototype.dispatchEvent = function (e) { (this.events = this.events || []).push(e); return true; };
  try {
    const text = TM.serialize(TM.PRESETS.lanes), bytes = await K.toFile(K.fromText(text, { size: 256 }), async (b) => new Uint8Array(zlib.deflateSync(b))), docs = {}, on = { Lap: 'My lanes' };
    const store = { list: async () => [{ name: 'My lanes' }], read: async () => bytes, onTracks: async () => ({ ...on }), putOn: async (t, n) => { if (n) on[t] = n; else delete on[t]; } };
    const shell = await createCoreShell({ brushFn: null, storage: { saveDoc: async (n, t) => { docs[n] = t; }, openDoc: async (n) => docs[n], listDocs: async () => Object.keys(docs) } });
    shell.extend({ length: 100 }); await shell.save('Plain'); await shell.save('Lap'); on.Lap = 'My lanes';
    const { mount } = require('../core/textures.js'), root = document.createElement('section'), ctl = mount(root, shell, { store }); await ctl.mine; const pick = root.children[0].children[1], set = () => root.events[root.events.length - 1].detail.set;
    const as = T.buildTextureSet({ words: [{ id: 'p1', word: 'straight', font: 'flat', textures: { floor: { make: text, size: 256 } } }] }, {}).textures[0].dds;
    assert.deepEqual(set().textures.map((t) => Buffer.compare(Buffer.from(t.dds), Buffer.from(as))), [0]); assert.equal(root.events[root.events.length - 1].detail.kind, 'image', 'and the view draws it, not the plain road');
    assert.equal(pick.value, 'mine:My lanes'); assert.match(root.children[1].textContent, /your texture "My lanes"/);
    await shell.open('Plain'); await ctl.mine; assert.equal(ctl.kind, 'asphalt');
    await shell.open('Lap'); await ctl.mine; assert.equal(ctl.kind, 'image'); pick.value = 'asphalt'; await pick.onchange(); assert.equal(ctl.kind, 'asphalt'); assert.deepEqual(on, {});
  } finally { restore(); global.CustomEvent = prevCE; delete fake.Element.prototype.dispatchEvent; delete fake.Element.prototype.classList; }
});
