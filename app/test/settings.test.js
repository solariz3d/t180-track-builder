// settings.test.js: node --test app/test/settings.test.js
// app/settings.js: the six settings that used to reset at every start are saved. Rows:
//   1  a setting survives a reload (a fresh settings object over the same store), saved as t180.settings.<key> in JSON, and nothing else is written
//   2  nothing saved, or saved text that is not JSON: the fallback
//   3  a store that throws on every read and write (a blocked localStorage), or none at all: nothing throws, and the value lasts the session
//   4  on(key) hears each change of that key once, not a set to the same value, not another key; the function it returns stops it
//   5  an unknown key, or a value that is not a boolean, a finite number or a string, is refused by name
//   6  two copies of the module (app/lib/cjs.js loads a fresh copy per call) share one instance: a set through one is read, and heard, through the other
//   7  theme takes one of its six names (music, aqua, skyline, glass, aurora, sigil); any other value is refused by name, and a saved name nothing knows
//      reads as the fallback
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const S = require('../settings.js');

/** a localStorage stand-in: a Map behind getItem / setItem */
const memStore = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } }; };

test('row 1: a setting survives a reload, saved as t180.settings.<key> in JSON, and nothing else is written', () => {
  const store = memStore();
  store.setItem('t180.sound.muted', '1'); store.setItem('t180.coreLook', 'solid');   // the keys saved before app/settings.js
  const a = S.createSettings(store);
  a.set('turnClimbAs', 'rate'); a.set('gridStep', 45); a.set('mirrorOnInsert', true); a.set('csp', false);
  const b = S.createSettings(store);   // the next start
  assert.equal(b.get('turnClimbAs', 'corner'), 'rate'); assert.equal(b.get('gridStep', 90), 45); assert.equal(b.get('mirrorOnInsert', false), true); assert.equal(b.get('csp', true), false);
  assert.equal(store.getItem('t180.settings.gridStep'), '45'); assert.equal(store.getItem('t180.settings.turnClimbAs'), '"rate"');
  assert.deepEqual([...store.m.keys()].sort(), ['t180.coreLook', 't180.settings.csp', 't180.settings.gridStep', 't180.settings.mirrorOnInsert', 't180.settings.turnClimbAs', 't180.sound.muted']);
  assert.equal(store.getItem('t180.sound.muted'), '1'); assert.equal(store.getItem('t180.coreLook'), 'solid');
  // AMENDED: the rule changed by name: a seventh setting, author (Settings ▸ Author name), joins the six
  // AMENDED: the rule changed by name: an eighth setting, theme (Settings ▸ Theme), joins them; row 7 pins its values
  assert.deepEqual([...S.KEYS].sort(), ['author', 'colourByGrip', 'csp', 'dragHandles', 'gridStep', 'mirrorOnInsert', 'theme', 'turnClimbAs']);
});

test('row 2: nothing saved, or saved text that is not JSON, gives the fallback', () => {
  const store = memStore(), s = S.createSettings(store);
  assert.equal(s.get('dragHandles', true), true); assert.equal(s.get('colourByGrip', false), false);
  store.setItem('t180.settings.gridStep', 'ninety');
  assert.equal(S.createSettings(store).get('gridStep', 90), 90);
});

test('row 3: a store that throws on every read and write, or none at all, throws nothing, and the value lasts the session', () => {
  const blocked = { getItem() { throw new Error('SecurityError: blocked'); }, setItem() { throw new Error('QuotaExceededError'); } };
  for (const store of [blocked, null]) {
    const s = S.createSettings(store);
    assert.equal(s.get('csp', true), true);
    assert.doesNotThrow(() => s.set('csp', false));
    assert.equal(s.get('csp', true), false, 'kept for the session');
  }
  // the shared instance where READING localStorage itself throws (a sandboxed frame)
  const ctx = { module: { exports: {} } }; Object.defineProperty(ctx, 'localStorage', { get() { throw new Error('SecurityError: no storage'); } });
  vm.runInNewContext(`${fs.readFileSync(path.join(__dirname, '..', 'settings.js'), 'utf8')}\n;module.exports`, ctx);
  const M = ctx.module.exports;
  assert.doesNotThrow(() => M.set('gridStep', 15)); assert.equal(M.get('gridStep', 90), 15);
});

test('row 4: on(key) hears each change of that key once, not a set to the same value, not another key; its return stops it', () => {
  const s = S.createSettings(memStore()), heard = [];
  const off = s.on('dragHandles', (v, k) => heard.push([k, v]));
  s.set('dragHandles', false); s.set('dragHandles', false); s.set('colourByGrip', true); s.set('dragHandles', true);
  assert.deepEqual(heard, [['dragHandles', false], ['dragHandles', true]]);
  off(); s.set('dragHandles', false);
  assert.equal(heard.length, 2);
});

test('row 5: an unknown key, or a value that is not a boolean, a finite number or a string, is refused by name', () => {
  const s = S.createSettings(memStore());
  assert.throws(() => s.get('gridstep', 90), /SETTINGS_KEY: "gridstep"/);
  assert.throws(() => s.set('volume', 1), /SETTINGS_KEY/);
  assert.throws(() => s.on('nope', () => {}), /SETTINGS_KEY/);
  for (const bad of [undefined, null, NaN, Infinity, {}, [], () => {}]) assert.throws(() => s.set('gridStep', bad), /SETTINGS_VALUE/, String(bad));
  assert.throws(() => s.on('csp', 'not a function'), /SETTINGS_LISTENER/);
});

test('row 6: two copies of the module share one instance: a set through one is read, and heard, through the other', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'settings.js'), 'utf8'), store = memStore();
  const page = vm.createContext({ localStorage: store });   // one window, as the webview's: each copy is a fresh module function run in it, as cjs.js runs one
  const copy = () => vm.runInContext(`(function () { const module = { exports: {} }; ${src}\n; return module.exports; })()`, page);
  const one = copy(), two = copy(), heard = [];
  two.on('colourByGrip', (v) => heard.push(v));
  one.set('colourByGrip', true);
  assert.equal(two.get('colourByGrip', false), true); assert.deepEqual(heard, [true]);
  assert.equal(store.getItem('t180.settings.colourByGrip'), 'true');
});

// AMENDED: the rule changed by name: a seventh name, skyline-night (Skyline Night)
test('row 7 (D394): theme takes one of its seven names, saved and read back; any other value is refused by name; a saved name nothing knows gives the fallback', () => {
  const store = memStore(), s = S.createSettings(store);
  // AMENDED: the rule changed by name (L315): Hub, the T-180 HUB's look, is a choice
  assert.deepEqual([...S.CHOICES.theme], ['music', 'aqua', 'skyline', 'skyline-night', 'glass', 'aurora', 'hub', 'tape', 'sigil']);   // AMENDED: tape
  for (const v of S.CHOICES.theme) {
    s.set('theme', v);
    assert.equal(S.createSettings(store).get('theme', 'music'), v, `${v} survives a reload`);
    assert.equal(store.getItem('t180.settings.theme'), JSON.stringify(v));
  }
  for (const bad of ['zzz', '', 'Aqua', 'random', true, 3]) assert.throws(() => s.set('theme', bad), /SETTINGS_VALUE: "theme" is one of music, aqua, skyline, skyline-night, glass, aurora, hub, tape, sigil/, String(bad));   // AMENDED (L315): hub
  assert.equal(s.get('theme', 'music'), 'sigil', 'a refused value changes nothing');
  for (const text of ['"neon"', '42', 'true', 'null', '{"a":1}']) {
    store.setItem('t180.settings.theme', text);
    assert.equal(S.createSettings(store).get('theme', 'music'), 'music', `saved ${text}: the fallback`);
  }
});
