// comeback.test.js: node --test app/test/comeback.test.js. What the hub takes with it when the program begins itself again (app/home/comeback.js).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { write, read } = require('../home/comeback.js');
const all = { lostAt: 1000, tab: 'settings', over: 'builder', track: 'My "track"', stood: { foot: { at: { x: 1.5, y: 0, z: -3, face: 2 } }, fly: null }, proto: { car: 'a', skin: 'b' }, song: { name: 'ä song.mp3', s: 61.2 } };

test('what is written is read again whole', () => { assert.deepEqual(read(write(all), 2000), all); });
test('nothing, or what is no text of ours, is no return', () => { for (const t of [undefined, null, '', '{', 'null', '[]', '{}', '7']) assert.equal(read(t, 2000), null, String(t)); });
test('a loss of long ago is no return', () => { assert.equal(read(write(all), 1000 + 6 * 60 * 1000), null); });
test('a spoilt part is left out and the rest still counts', () => {
  const r = read(JSON.stringify({ ...all, tab: 'elsewhere', over: 'x', stood: { foot: { at: { x: 'a' } }, fly: { eye: [1, 2], target: [1, 2, 3] } }, song: { name: 'a.mp3', s: -4 } }), 2000);
  assert.deepEqual(r, { ...all, tab: 'drive', over: null, stood: null, song: { name: 'a.mp3', s: 0 } });
});
test('a place that is no place is not stood at', () => { assert.equal(read(JSON.stringify({ ...all, stood: { foot: { at: { x: 1, y: 1e9, z: 0, face: 0 } } } }), 2000).stood, null); });
