// hub-sound-panel.test.js: node --test app/test/hub-sound-panel.test.js. The rev counter of the car on show: what nobody would see go wrong. The needle stands where the engine is heard,
// not where it is being written; each car's dial is its own; and a bay that holds another version of its car does not start the old one's engine again. No sound is made, no car's file opened.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { faceOf, angleOf } = require('../home/world/sound/panel.js'), { heardAt } = require('../home/world/sound/engine.js'), { makeCars } = require('../home/world/sound/cars.js'), { saysOf } = require('../home/world/sound/start.js'), { heldTo } = require('../home/world/sound/voice.js');

test('the needle stands between the two points that are sounding now, not at the last one written', () => {
  const marks = [[1, 1000, 'cranking'], [1.1, 2000, 'running'], [1.2, 6000, 'running']];
  assert.deepEqual(heardAt(marks, 1), { rpm: 1000, state: 'cranking' }); assert.ok(Math.abs(heardAt(marks, 1.05).rpm - 1500) < 1e-6); assert.equal(heardAt(marks, 1.05).state, 'cranking'); assert.ok(Math.abs(heardAt(marks, 1.15).rpm - 4000) < 1e-6); });
test('before the first point and after the last the needle takes the nearest, and with none it has nothing to show', () => {
  const marks = [[1, 1000, 'cranking'], [1.1, 2000, 'running']]; assert.equal(heardAt(marks, 0).rpm, 1000); assert.equal(heardAt(marks, 9).rpm, 2000); assert.equal(heardAt([], 1), null); });

test('two cars with different limits have different dials, and each limit stands inside its own red', () => {
  const seen = new Set(); for (const top of [600, 6000, 8500, 9200, 10000, 12000, 20000]) { const f = faceOf(top); assert.ok(f.red < top && top < f.end, `${top}: ${JSON.stringify(f)}`); assert.ok(f.end / f.step <= 8, 'few enough numbers to read'); seen.add(`${f.end} ${f.red}`); } assert.equal(seen.size, 7); });
test('a jet\'s dial is marked to its full speed in hundredths, and neither it nor a motor\'s has a red part', () => {
  const jet = faceOf(12000, 'jet'); assert.deepEqual([0, 1, 2, 3, 4, 5].map((k) => Math.round(k * jet.step / jet.unit)), [0, 20, 40, 60, 80, 100]); assert.ok(jet.end > 12000); assert.equal(jet.red, null); assert.equal(faceOf(12000, 'electric').red, null); assert.ok(faceOf(12000, 'piston').red > 0); });
test('a dial needs a limit', () => { for (const top of [0, -1, null, undefined, NaN]) assert.throws(() => faceOf(top), /limit/); });
test('the needle stays on its dial, whatever it is told', () => { const f = faceOf(6000); assert.equal(angleOf(0, f), -120); assert.equal(angleOf(-50, f), -120); assert.equal(angleOf(1e6, f), 120); assert.ok(angleOf(6000, f) < 120); });

const words = (description, torqueCurve) => JSON.stringify({ description, torqueCurve }), SHAFT = 'local config = {\nturbojetType = nil, turboshaftPresent = true, turbines = { rear = { position = vec3(0, 1, -2) } }\n}\nreturn config';
test('the limit is the end of the car\'s own curve, but not of a turbine\'s, and none where it does not say', () => {
  assert.equal(saysOf({ words: words('A V8.', [[0, 100], [5700, 900], [6000, 800]]) }).limit, 6000); const jet = saysOf({ coords: SHAFT, words: words('Jets.', [[500, 8000], [10000, 6000]]) }); assert.equal(jet.kind, 'electric'); assert.equal(jet.limit, 12000);
  for (const w of [null, '', words('A V8.', []), words('A V8.', 'none')]) assert.equal(saysOf({ words: w }).limit, null); });
test('the engine revs to the car\'s limit whether its sound stops short of it or runs past, and to its sound\'s end where the limit is missing or makes no sense', () => {
  const range = { idle: 1800, top: 13000 }; assert.deepEqual(heldTo(range, 6000), { idle: 1800, top: 6000 }); assert.equal(heldTo(range, 20000).top, 20000); for (const none of [null, undefined, 0, 1900, NaN]) assert.equal(heldTo(range, none).top, 13000); });

test('a bay that holds another version of its car by now starts that one, not the engine still running down', async () => {
  let id = 'normal'; const made = [], engine = async (v) => { const e = { v, on: false, gone: false, start: () => { e.on = true; }, run() {}, off: () => { e.on = false; }, press() {}, done: () => false, dispose: () => { e.gone = true; } }; made.push(e); return e; };
  const cars = makeCars({ room: async () => ({ engine, quiet() {}, sleep() {} }), voice: async () => id, name: () => id }); await cars.turn(0); cars.leave(); id = 'active'; await cars.turn(0);
  assert.deepEqual(made.map((e) => [e.v, e.on, e.gone]), [['normal', false, true], ['active', true, false]]); });
