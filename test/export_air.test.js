'use strict';
const test = require('node:test'), assert = require('node:assert'), path = require('node:path'), { pathToFileURL } = require('node:url');
const T = require('../src/export/air/table.js'), WORLD = path.join(__dirname, '../app/home/world');
const sky = () => import(pathToFileURL(path.join(WORLD, 'outside/sky.js')).href);

test('the table gives the hub\'s own sky back at any height of the sun', async () => {
  const S = await sky(), air = T.airOf(S);
  for (const el of [-40, -15, -11.3, -8, -7.9, -1.01, 0, 2.99, 3, 3.26, 11.1, 19.99, 20, 21.6, 68]) { const want = S.skyAt(el), got = T.at(air, el);
    for (const f of Object.keys(T.FIELDS)) [].concat(want[f]).forEach((v, i) => assert.ok(Math.abs([].concat(got[f])[i] - v) < 1e-9, `${f} at ${el}: ${[].concat(got[f])[i]} for ${v}`)); }
});
test('a sky with a field missing is refused, not written as nothing', async () => {
  const S = await sky(); assert.throws(() => T.airOf({ skyAt: (el) => ({ ...S.skyAt(el), hor: undefined }) }), /no hor/);
});
test('a height that is no number is refused', async () => { const air = T.airOf(await sky()); assert.throws(() => T.at(air, NaN), /not a height/); });
test('a number is read out of a page\'s file by its name', () => {
  assert.strictEqual(T.numbersIn('export const HAZE_H = 620, HAZE = 0.52;   // m', 'HAZE_H'), 620);
  assert.strictEqual(T.numbersIn('export const HAZE_H = 620, HAZE = 0.52;   // m', 'HAZE'), 0.52);
  assert.deepStrictEqual(T.numbersIn('const D = { high: 30, sand: [0.66, 0.43, 0.27], near: 250 };', 'sand'), [0.66, 0.43, 0.27]);
});
test('a name that is missing, or said twice, stops the writing', () => {
  assert.throws(() => T.numbersIn('const A = 1;', 'B'), /0 times/); assert.throws(() => T.numbersIn('A = 1; A = 2;', 'A'), /2 times/);
});
test('what goes into the script is Lua', () => {
  assert.strictEqual(T.luaOf({ a: [1, 2.5], b: 'it\'s', c: true }), "{ a = {1, 2.5}, b = 'it\\'s', c = true }");
  assert.throws(() => T.luaOf([NaN]), /cannot be written/); assert.throws(() => T.luaOf({ 'a b': 1 }), /no name/);
});
test('the style is whole, and every number in it is one', async () => {
  const { gather, styleOf } = require('../src/export/air/style.js'), files = styleOf(await gather());
  assert.deepStrictEqual(files.map((f) => f.name), ['weather.lua', 'air.lua', 'sky.fx', 'haze.fx', 'tone.fx', 'manifest.ini']);
  for (const f of files) assert.doesNotMatch(f.data, /undefined|NaN|\[object/, f.name);
});
