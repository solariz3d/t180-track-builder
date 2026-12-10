// home-profiles.test.js: node --test app/test/home-profiles.test.js
// The Settings page's profiles (app/home/settings/profiles.js), with a stand-in invoke that records every call: no file is read or written.
// The rows hold the order's rule, NEVER OVER ONE OF HIS WITHOUT THE SAVE | CANCEL ASK: a save that meets a profile of that name sends overwrite only
// after Save, never after Cancel; and a load, which replaces AC's files, waits for its Load.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createProfilesController, card, LOCKED, stampOf } = require('../home/settings/profiles.js');

const NOW = () => new Date(2026, 11, 10, 1, 40, 5);
function stand({ taken = [], fail = {} } = {}) {
  const calls = [];
  const lists = { video: [{ name: 'Night', file: 'Night.cmpreset' }], audio: [], controls: [{ name: 'Wheel', file: 'Wheel.ini' }],
    assists: [{ name: 'Long run', file: 'Long run.cmpreset' }] };
  async function invoke(cmd, args) {
    calls.push({ cmd, args });
    if (fail[cmd]) throw new Error(fail[cmd]);
    if (cmd === 'profiles_list') return lists[args.kind];
    if (cmd === 'profiles_save') {
      if (taken.includes(args.name.toLowerCase()) && !args.overwrite) throw new Error(`exists: ${args.name}`);
      return { file: `x\\${args.name}`, backup: args.overwrite ? 'x.bak-t180h-1' : null, also: [] };
    }
    if (cmd === 'profiles_load') {
      if (args.kind === 'assists') return { written: [], unchanged: [], assists: { ...LOCKED, Abs: 2, TyreWear: 0.75, FuelConsumption: 1.5 } };
      return { written: [{ file: 'cfg/video.ini', backup: 'b' }], unchanged: ['cfg/oculus.ini'], assists: null };
    }
    throw new Error(`no stand-in for ${cmd}`);
  }
  return { invoke, calls, writes: () => calls.filter((c) => c.cmd !== 'profiles_list') };
}

test('a new name is saved at once, with a stamp profiles.rs accepts and no assist values for video', async () => {
  const s = stand();
  const p = createProfilesController({ invoke: s.invoke, now: NOW });
  p.setDraft('video', '  Race night  ');
  await p.save('video');
  assert.deepEqual(s.writes(), [{ cmd: 'profiles_save', args: { kind: 'video', name: 'Race night', overwrite: false, stamp: '2026-12-10_014005', fuel: null, tyre: null } }]);
  assert.match(p.state.note, /Saved “Race night”/);
  assert.equal(p.draft('video'), '', 'the field is cleared after a save');
});

test('a taken name stops at the ask; Cancel sends nothing more', async () => {
  const s = stand({ taken: ['night'] });
  const p = createProfilesController({ invoke: s.invoke, now: NOW });
  p.setDraft('video', 'Night');
  await p.save('video');
  assert.deepEqual(p.state.ask, { type: 'overwrite', kind: 'video', name: 'Night' });
  assert.match(p.state.note, /is there already\. Save over it\?/);
  p.cancel();
  assert.equal(p.state.ask, null);
  assert.equal(p.state.note, 'Nothing was changed.');
  await p.confirm();   // no ask is open: nothing is sent
  assert.equal(s.writes().filter((c) => c.args.overwrite).length, 0, 'no overwrite was ever sent');
});

test('a taken name is saved over only after Save', async () => {
  const s = stand({ taken: ['night'] });
  const p = createProfilesController({ invoke: s.invoke, now: NOW });
  p.setDraft('video', 'Night');
  await p.save('video');
  assert.equal(s.writes().length, 1);
  await p.confirm();
  const w = s.writes();
  assert.equal(w.length, 2);
  assert.deepEqual([w[0].args.overwrite, w[1].args.overwrite], [false, true]);
  assert.match(p.state.note, /kept beside it/);
  assert.equal(p.state.ask, null);
});

test('a load waits for its Load, then tells the page to re-read', async () => {
  const s = stand();
  const loaded = [];
  const p = createProfilesController({ invoke: s.invoke, now: NOW, onLoaded: (k) => loaded.push(k) });
  await p.refresh('video');
  assert.equal(p.state.chosen.video, 'Night.cmpreset', 'the first profile is chosen');
  await p.load('video');
  assert.equal(s.writes().length, 0, 'nothing sent before the answer');
  assert.match(p.state.note, /^Load “Night”\? It replaces cfg\\video\.ini/);
  p.cancel();
  assert.equal(s.writes().length, 0);
  await p.load('video');
  await p.confirm();
  assert.deepEqual(s.writes().map((c) => c.args), [{ kind: 'video', file: 'Night.cmpreset', stamp: '2026-12-10_014005' }]);
  assert.deepEqual(loaded, ['video']);
  assert.match(p.state.note, /wrote cfg\/video\.ini/);
});

test('an assists profile carries the hub\'s fuel and tyre wear, and reading one asks nothing and names what T-180 keeps locked', async () => {
  const s = stand();
  const p = createProfilesController({ invoke: s.invoke, now: NOW, assistsNow: () => ({ fuel: 1.5, tyre: 0.75 }) });
  p.setDraft('assists', 'Long run 2');
  await p.save('assists');
  assert.deepEqual([s.writes()[0].args.fuel, s.writes()[0].args.tyre], [1.5, 0.75]);
  await p.refresh('assists');
  await p.load('assists');
  assert.equal(p.state.ask, null);
  assert.deepEqual(p.state.assists, { name: 'Long run', fuel: 1.5, tyre: 0.75, differs: ['Abs'] });
});

test('an error is shown as it came, the ask closes, and one action runs at a time', async () => {
  const s = stand({ fail: { profiles_save: 'refused: a name cannot hold "/"' } });
  const p = createProfilesController({ invoke: s.invoke, now: NOW });
  p.setDraft('video', 'a/b');
  const first = p.save('video');
  await p.save('video');
  assert.equal(p.state.note, 'Wait for the last action to finish.');
  await first;
  assert.equal(p.state.note, 'refused: a name cannot hold "/"');
  assert.equal(p.state.bad, true);
  assert.equal(s.writes().length, 1);
  p.setDraft('video', '   ');
  await p.save('video');
  assert.equal(s.writes().length, 1, 'an empty name sends nothing');
});

test('the card asks Save | Cancel in its own place and is disabled with its reason', () => {
  const s = stand({ taken: ['night'] });
  const p = createProfilesController({ invoke: s.invoke, now: NOW });
  // a tiny h() over plain objects: enough to read what the card would draw
  const h = (tag, attrs, ...kids) => ({ tag, attrs: attrs || {}, kids: kids.flat().filter((k) => k != null && k !== false) });
  const text = (n) => (typeof n === 'string' ? n : n.kids.map(text).join(' '));
  const find = (n, pred, out = []) => { if (typeof n !== 'string') { if (pred(n)) out.push(n); n.kids.forEach((k) => find(k, pred, out)); } return out; };
  const off = card(p, 'video', { h, why: 'Save or undo the changes on this page first.' });
  assert.ok(find(off, (n) => n.tag === 'button').every((b) => b.attrs.disabled), 'every button off');
  assert.match(text(off), /Save or undo the changes/);
  return (async () => {
    p.setDraft('video', 'Night');
    await p.save('video');
    const c = card(p, 'video', { h });
    const ask = find(c, (n) => n.attrs.role === 'alertdialog');
    assert.equal(ask.length, 1);
    assert.deepEqual(find(ask[0], (n) => n.tag === 'button').map(text), ['Save', 'Cancel']);
    assert.equal(find(card(p, 'audio', { h }), (n) => n.attrs.role === 'alertdialog').length, 0, 'the ask is on the video card only');
  })();
});

test('the stamp is local time in the one form profiles.rs accepts', () => {
  assert.equal(stampOf(new Date(2026, 0, 2, 3, 4, 5)), '2026-01-02_030405');
});
