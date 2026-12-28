// home-mapin.test.js: node --test app/test/home-mapin.test.js
// The Settings page's Map and graphics tab (app/home/settings/mapin.js), with a stand-in invoke that records every call: no file is read or written.
// The rule it holds: nothing of a player's changes without his click. A map waits for its yes, a cancel sends nothing, the very same version asks again,
// and a graphics profile goes on and off by one click each.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createMapController, askWords, STEPS } = require('../home/settings/mapin.js');

const KEPT = { id: 't180b_desert__2026-12-28_140000', name: 'The Desert', version: '1', bytes: 6e9, added: 2 };
function stand({ fail = {}, taken = false } = {}) {
  const calls = []; let on = null;
  const LAID = { name: 'The Desert', version: '2', folder: 't180b_desert', files: 3, bytes: 6e9, on_drive: 3e9, packed: 2, to_pack: 2, kept: KEPT.id, added: 1, seconds: 80 };
  const answers = {
    map_state: () => ({ root: 'x', stands: [{ folder: 't180b_desert', name: 'The Desert', version: '1', bytes: 6e9 }], kept: [KEPT], source: '', healed: false }),
    map_progress: () => ({ busy: false, step: '', done: 0, total: 0 }),
    map_pick: () => ({ file: 'C:\\p.zip', name: 'The Desert', version: '2', folder: 't180b_desert', bytes: 6e9, package: 3e9 }),
    map_lay: (a) => { if (taken && !a.again) throw new Error('stands: 2'); return LAID; },
    map_look: () => ({ format: 1, name: 'The Desert', version: '3', url: 'https://a/b.zip', bytes: 3e9, sha256: 'ab' }),
    map_fetch: () => ({ ...LAID, version: '3' }),
    map_put_back: () => null, map_remove_kept: () => null, map_source_set: (a) => a.url,
    graphics_state: () => ({ on, changed: [], patch: 4302, profiles: [{ id: 'base', name: 'Base', words: 'w', values: 2, why_not: null }, { id: 'full', name: 'Full', words: 'w', values: 9, why_not: null }] }),
    graphics_on: (a) => { on = a.id; return { profile: a.id, files: ['cfg/video.ini'], values: 2 }; },
    graphics_off: () => { const p = on; on = null; return { profile: p, changed: [] }; },
  };
  const invoke = async (cmd, args) => { calls.push([cmd, args]); if (fail[cmd]) throw new Error(fail[cmd]); return answers[cmd](args); };
  const m = createMapController({ invoke, now: () => new Date(2026, 11, 28, 14, 5, 6), wait: () => new Promise((r) => setImmediate(r)), onGraphics: () => calls.push(['read again']) });
  return { m, calls, sent: () => calls.filter(([c]) => !/_(state|progress|pick|look)$/.test(c)) };
}

test('opening the page only reads', async () => {
  const { m, sent } = stand(); await m.load();
  assert.equal(m.state.status, 'ready'); assert.deepEqual(sent(), []);
});

test('a picked package is laid in only after its yes, and the ask names the map that stands there', async () => {
  const { m, sent } = stand(); await m.load(); await m.pick();
  assert.match(askWords(m.state.ask, m.state.map)[0], /“The Desert” 1 stands there now; it is kept/);
  m.cancel(); await m.confirm(); assert.deepEqual(sent(), [], 'cancelled: nothing sent');
  await m.pick(); await m.confirm();
  assert.deepEqual(sent(), [['map_lay', { file: 'C:\\p.zip', again: false, stamp: '2026-12-28_140506' }]]);
  assert.match(m.state.note, /takes 3\.0 GB on the drive.*old map is kept below, with 1 file in it/);
  assert.equal(m.state.busy, false);
});

test('the same version is laid in again only after a second yes', async () => {
  const { m, sent } = stand({ taken: true }); await m.load(); await m.pick(); await m.confirm();
  assert.equal(m.state.ask.again, true); assert.equal(m.state.bad, false);
  await m.confirm(); assert.deepEqual(sent().map(([, a]) => a.again), [false, true]);
});

test('an address is looked at first, and what is fetched is the very package that was shown', async () => {
  const { m, sent } = stand(); await m.load(); await m.look();
  assert.deepEqual(sent(), []); await m.confirm();
  assert.deepEqual(sent(), [['map_fetch', { sha256: 'ab', again: false, stamp: '2026-12-28_140506' }]]);
});

test('a kept map is removed or put back only after its yes, and the ask tells of the player\'s own files in it', async () => {
  const { m, sent } = stand(); await m.load(); m.askRemove(KEPT.id);
  assert.match(askWords(m.state.ask, m.state.map)[0], /2 files in it were added or changed by you/); assert.deepEqual(sent(), []);
  await m.confirm(); m.askBack(KEPT.id); await m.confirm();
  assert.deepEqual(sent().map(([c, a]) => [c, a.id]), [['map_remove_kept', KEPT.id], ['map_put_back', KEPT.id]]);
});

test('a refusal is said, and the page can go on', async () => {
  const { m } = stand({ fail: { map_lay: 'not enough room' } }); await m.load(); await m.pick(); await m.confirm();
  assert.deepEqual([m.state.note, m.state.bad, m.state.busy, m.state.ask], ['not enough room', true, false, null]);
});

test('a graphics profile goes on by one click and off by one click', async () => {
  const { m, sent } = stand(); await m.load(); await m.graphics('full');
  assert.equal(m.state.gfx.on, 'full'); await m.graphics('full'); assert.equal(m.state.gfx.on, null);
  assert.deepEqual(sent().map(([c]) => c), ['graphics_on', 'read again', 'graphics_off', 'read again']);
});

test('the steps the page counts are the ones the native side names', () => {
  const rs = require('fs').readFileSync(require('path').join(__dirname, '../../src-tauri/src/mapin.rs'), 'utf8');
  for (const s of STEPS) assert.ok(rs.includes(`far.at("${s}"`), s);
});

test('the page says that the profiles are not timed for as long as no value has its ms, and no longer', () => {
  const { profiles } = require('../home/settings/graphics_profiles.json'), timed = profiles.some((p) => p.set.some((v) => v.ms !== null));
  assert.equal(!!require('../home/settings/mapin.js').UNTIMED, !timed);
});
