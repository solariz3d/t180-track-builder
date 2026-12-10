// home-replays.test.js: node --test app/test/home-replays.test.js. Media ▸ Replays' controller (app/home/media/replays.js, L320): what each button
// asks the native side for, that one action runs at a time, and that a refusal's words reach the page. The files themselves are replays.rs's, proved
// in its own tests (cargo test --lib replays::); here the native side is a stand-in that records the calls.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createReplaysController, isAutosave, sizeText } = require('../home/media/replays.js');

const LIST = [
  { name: 'auto', path: 'R\\temp\\auto.acreplay', category: 'temp', mtime: 2, size: 10 },
  { name: 'kept', path: 'R\\kept.acreplay', category: null, mtime: 1, size: 20 },
];
function native(answers = {}) {
  const calls = [];
  const invoke = (cmd, args) => {
    calls.push(args === undefined ? [cmd] : [cmd, args]);
    const a = answers[cmd];
    if (a instanceof Error) return Promise.reject(a);
    if (typeof a === 'function') return a(args);
    return Promise.resolve(a === undefined ? (cmd === 'replays_list' ? LIST : null) : a);
  };
  return { invoke, calls };
}

test('refresh reads the list; a failed read says why and keeps what was listed', async () => {
  const n = native();
  const c = createReplaysController({ invoke: n.invoke });
  assert.equal((await c.refresh()).status, 'done');
  assert.deepEqual(c.state.list, LIST);
  const m = native({ replays_list: new Error('no Documents folder') });
  const d = createReplaysController({ invoke: m.invoke });
  await d.refresh();
  assert.deepEqual([d.state.status, d.state.error, d.state.list], ['error', 'no Documents folder', []]);
  const bad = createReplaysController({ invoke: native({ replays_list: { not: 'a list' } }).invoke });
  assert.equal((await bad.refresh()).status, 'error');
});

test('Keep replay asks replay_keep for that path, then reads the list again', async () => {
  const n = native();
  const c = createReplaysController({ invoke: n.invoke });
  await c.refresh();
  n.calls.length = 0;
  await c.keep(LIST[0].path);
  assert.deepEqual(n.calls, [['replay_keep', { path: LIST[0].path }], ['replays_list']]);
  assert.equal(c.state.note.ok, true);
  assert.match(c.state.note.text, /“auto” is kept/);
});

test('Rename sends the name as typed; a refusal\'s words are the note, and the list is read again', async () => {
  const n = native({ replay_rename: new Error('refused: a replay\'s name cannot hold \'[\'') });
  const c = createReplaysController({ invoke: n.invoke });
  await c.refresh();
  n.calls.length = 0;
  await c.rename(LIST[1].path, ' lap [2] ');
  assert.deepEqual(n.calls, [['replay_rename', { path: LIST[1].path, name: ' lap [2] ' }], ['replays_list']]);
  assert.deepEqual(c.state.note, { ok: false, text: 'refused: a replay\'s name cannot hold \'[\'' });
  assert.equal(c.state.busy, null);
});

test('Delete asks replay_delete and reads the list again; Play and Show do not re-read', async () => {
  const n = native();
  const c = createReplaysController({ invoke: n.invoke });
  await c.refresh();
  n.calls.length = 0;
  await c.remove(LIST[0].path);
  await c.play(LIST[1].path);
  await c.show(LIST[1].path);
  assert.deepEqual(n.calls, [['replay_delete', { path: LIST[0].path }], ['replays_list'], ['replay_play', { path: LIST[1].path }], ['replay_show', { path: LIST[1].path }]]);
  assert.match(c.state.note.text, /^$/);
});

test('one action at a time: a second while one runs is refused in words and never sent', async () => {
  let release;
  const n = native({ replay_delete: () => new Promise((r) => { release = r; }) });
  const c = createReplaysController({ invoke: n.invoke });
  await c.refresh();
  n.calls.length = 0;
  const first = c.remove(LIST[0].path);
  assert.equal(c.state.busy, LIST[0].path);
  await c.keep(LIST[0].path);
  await c.rename(LIST[1].path, 'x');
  assert.deepEqual(n.calls, [['replay_delete', { path: LIST[0].path }]]);
  assert.equal(c.state.note.ok, false);
  release(null);
  await first;
  assert.equal(c.state.busy, null);
});

test('an action with no path is refused in words and never sent', async () => {
  const n = native();
  const c = createReplaysController({ invoke: n.invoke });
  for (const p of [undefined, null, '', 3]) await c.keep(p);
  assert.deepEqual(n.calls, []);
  assert.equal(c.state.note.text, 'No replay was chosen.');
});

test('an autosave is a replay in "temp", in any case; nothing else is', () => {
  assert.deepEqual([{ category: 'temp' }, { category: 'TEMP' }, { category: 'Temp' }].map(isAutosave), [true, true, true]);
  assert.deepEqual([{ category: null }, { category: 'league' }, { category: 'temporary' }, {}, null].map(isAutosave), [false, false, false, false, false]);
});

test('sizes read as KB, MB and GB; no size gives no words', () => {
  assert.deepEqual([0, 512, 2048, 41.3 * 1048576, 3 * 1073741824, undefined, -1].map(sizeText), ['1 KB', '1 KB', '2 KB', '41.3 MB', '3.0 GB', '', '']);
});

test('the controller needs the native side', () => {
  assert.throws(() => createReplaysController({}), /REPLAYS/);
});
