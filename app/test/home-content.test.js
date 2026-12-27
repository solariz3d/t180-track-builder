// The hub's Content page, its state (app/home/content/state.js): node --test app/test/home-content.test.js
// What nobody can see by looking: that nothing is left out in silence, that a late answer never lands on another item, and that the builder's folders lead back
// to its saved tracks. The page itself is looked at; the reads are held by src-tauri/src/content.rs's own tests.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createContentController, folderOf, savedFor } = require('../home/content/state.js');
const { folderName } = require('../../src/export/fromwords.js');

const HUB_CAR = { id: 't180_a', name: 'A', skins: [], active: { id: 't180_a_active', name: 'A Active' } };
function hub() {
  const state = { cars: [HUB_CAR], protos: [], novices: [], tracks: [{ id: 't180b_mine', name: 'Mine', layouts: [{ id: null }] }], choice: { track: 't180b_mine' }, scan: {} };
  return { state, findCar: (id) => (id === HUB_CAR.id ? HUB_CAR : id === HUB_CAR.active.id ? HUB_CAR.active : null), driven: () => ({ car: 't180_a', skin: null }) };
}
const row = (id, kind, more) => ({ id, name: id, brand: null, kind, trouble: null, ...more });
const LIST = { cars: [row('zed', 'other'), row('t180_a', 't180'), row('empty', 'other', { name: null, trouble: 'Its folder is empty.' }), row('old_proto', 'proto')], tracks: [row('t180b_mine', 't180', { ours: true, layouts: 1 })] };
const answers = (over = {}) => async (cmd, a) => { const f = { content_list: () => LIST, content_car: () => ({ id: a.id, skins: [] }), content_track: () => ({ id: a.id, ours: true, layouts: [] }), list_tracks: () => ['eq-Mine', 'an old word track'], ...over }[cmd]; if (!f) throw new Error(`no ${cmd}`); return f(a); };
const shown = (c) => c.rows().map((r) => (r.head ? `# ${r.head} ${r.count}` : r.item.id));

test('the list opens on the T-180s, says how many there are in all, and Show all has every one', async () => {
  const c = createContentController({ invoke: answers(), home: hub() }); await c.open();
  assert.deepEqual(shown(c), ['# T-180 1', 't180_a', '# Protos 1', 'old_proto']);
  assert.deepEqual(c.count(), { shown: 2, total: 4 });
  c.setAll(true);
  assert.deepEqual(shown(c), ['# T-180 1', 't180_a', '# Protos 1', 'old_proto', '# Everything else 2', 'empty', 'zed']);
});
test('a search finds a car that the switch hides', async () => {
  const c = createContentController({ invoke: answers(), home: hub() }); await c.open();
  c.setFind(' ZE ');
  assert.deepEqual(shown(c), ['# Everything else 1', 'zed']);
});
test('before the whole list is there, and where it cannot be read, the list is what the hub knows, and the failure is said', async () => {
  const c = createContentController({ invoke: answers({ content_list: () => { throw new Error('the disk is gone'); } }), home: hub() });
  assert.deepEqual(shown(c), ['# T-180 2', 't180_a', 't180_a_active']);
  await c.open();
  assert.deepEqual(shown(c), ['# T-180 2', 't180_a', 't180_a_active']);
  assert.equal(c.state.list.error, 'the disk is gone');
});
test('an entry without a folder is a failure that is said, never a shorter list', async () => {
  const c = createContentController({ invoke: answers({ content_list: () => ({ cars: [row('zed', 'other'), {}], tracks: [] }) }), home: hub() }); await c.open();
  assert.equal(c.state.list.status, 'error');
});
test('a page that comes late does not take the place of the one chosen since', async () => {
  const waits = {}, c = createContentController({ invoke: answers({ content_car: (a) => new Promise((ok) => { waits[a.id] = () => ok({ id: a.id, skins: [] }); }) }), home: hub() });
  const opened = c.open(); await new Promise((r) => setImmediate(r)); c.setAll(true);
  c.pick('zed'); c.pick('empty'); waits.empty(); waits.zed(); await new Promise((r) => setImmediate(r));
  assert.equal(c.page().data.id, 'empty');
  waits.t180_a(); await opened;
});
test('a chosen car that is gone at the next read is let go of', async () => {
  let list = LIST; const c = createContentController({ invoke: answers({ content_list: () => list }), home: hub() }); await c.open(); c.setAll(true); await c.pick('zed');
  list = { ...LIST, cars: LIST.cars.filter((x) => x.id !== 'zed') }; await c.open();
  assert.equal(c.at(), 't180_a');
});
test('the keys go through what is shown and stop at both ends', async () => {
  const c = createContentController({ invoke: answers(), home: hub() }); await c.open();
  await c.step(1); assert.equal(c.at(), 'old_proto'); await c.step(1); assert.equal(c.at(), 'old_proto'); await c.step(-9); assert.equal(c.at(), 't180_a');
});
test('a folder the builder wrote leads back to the saved track, its test export too', async () => {
  for (const n of ['Mine', 'My  Long-Track_2', 'x'.repeat(60), '---', '']) assert.equal(folderOf(n), folderName({ name: n }), JSON.stringify(n));
  assert.deepEqual(savedFor('t180b_mine_test', ['Mine', 'Other']), ['Mine']);
  const c = createContentController({ invoke: answers(), home: hub() }); await c.setPart('tracks');
  assert.deepEqual(c.builderNames(), ['Mine']);
});
