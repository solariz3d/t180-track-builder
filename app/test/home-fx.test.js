// home-fx.test.js: node --test app/test/home-fx.test.js. WHEN the hub's racing FX play (app/home/fx/fx.js, L320): a choice sweeps its card only when it
// changes a choice already made, and the tach sweeps only while something loads. Which event fires an FX is not seen by looking at one picture, so it is
// held here; how each FX looks is seen by looking (the hand-back's pictures).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { swept, tachOn } = require('../home/fx/fx.js');

const A = { car: 'car_a', skin: 's1', track: 'trk_a', layout: null };

test('a car or a skin changed sweeps the car card only', () => {
  assert.deepEqual(swept(A, { ...A, car: 'car_b', skin: 's9' }), { car: true, track: false });
  assert.deepEqual(swept(A, { ...A, skin: 's2' }), { car: true, track: false });
});

test('a track or a layout changed sweeps the track card only', () => {
  assert.deepEqual(swept(A, { ...A, track: 'trk_b' }), { car: false, track: true });
  assert.deepEqual(swept(A, { ...A, layout: 'reverse' }), { car: false, track: true });
  assert.deepEqual(swept({ ...A, layout: 'reverse' }, A), { car: false, track: true });
});

test('the same choice again sweeps nothing', () => {
  assert.deepEqual(swept(A, { ...A }), { car: false, track: false });
  assert.deepEqual(swept({ ...A, layout: undefined }, { ...A, layout: null }), { car: false, track: false });
});

test('a choice made from nothing, or taken away, is not an event', () => {
  const none = { car: null, skin: null, track: null, layout: null };
  assert.deepEqual(swept(none, A), { car: false, track: false });
  assert.deepEqual(swept(A, none), { car: false, track: false });
  assert.deepEqual(swept(null, A), { car: false, track: false });
  assert.deepEqual(swept(undefined, undefined), { car: false, track: false });
  assert.deepEqual(swept({ car: '', track: '' }, A), { car: false, track: false });
});

test('the tach sweeps while a scan runs, whatever the world does', () => {
  assert.equal(tachOn({ scanning: true }), true);
  assert.equal(tachOn({ scanning: true, loaded: 24, total: 24, settled: true }), true);
});

test('the tach sweeps while the world still loads cars, and stops when it has them all', () => {
  assert.equal(tachOn({ loaded: 5, total: 24, settled: false }), true);
  assert.equal(tachOn({ loaded: 24, total: 24, settled: false }), false);
  assert.equal(tachOn({ loaded: 30, total: 24, settled: false }), false);
});

test('the tach never sweeps idle: a load that settled short, no load, or nonsense counts', () => {
  assert.equal(tachOn({ loaded: 5, total: 24, settled: true }), false);
  assert.equal(tachOn(), false);
  assert.equal(tachOn({}), false);
  assert.equal(tachOn({ loaded: 0, total: 0, settled: false }), false);
  assert.equal(tachOn({ loaded: NaN, total: 24, settled: false }), false);
  assert.equal(tachOn({ loaded: 3, total: Infinity, settled: false }), false);
});
