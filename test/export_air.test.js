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
  assert.deepStrictEqual(files.map((f) => f.name), ['weather.lua', 'air.lua', 'sky.fx', 'haze.fx', 'tone.fx', 'manifest.ini', 'stars.dds', 'milkyway.dds', 'soft.dds', 'credits.txt']);
  for (const f of files) if (!Buffer.isBuffer(f.data)) assert.doesNotMatch(f.data, /undefined|NaN|\[object/, f.name);
});
test('every star is found from the cell it stands in, and from the four about any place near it', async () => {
  const { fieldOf, SIDE, WIDE } = require('../src/export/air/starfield.js'), stars = await import('../app/home/world/outside/stars.js'), bytes = require('node:fs').readFileSync(require('node:path').join(__dirname, '../app/home/world/assets/sky/stars.bin'));
  const F = fieldOf(stars, bytes), px = new Float32Array(new Uint8Array(F.data.subarray(148)).buffer), S = stars.readStars(new Uint8Array(bytes)); let lost = 0;
  assert.strictEqual(px.length, F.width * F.height * 4);
  for (let i = 0; i < S.n; i++) { const d = [...S.dir.subarray(3 * i, 3 * i + 3)], k = [0, 1, 2].reduce((a, b) => (Math.abs(d[b]) > Math.abs(d[a]) ? b : a)), side = 2 * k + (d[k] > 0 ? 0 : 1), [a, b] = [0, 1, 2].filter((q) => q !== k);
    for (const [u, v] of [[0.002, 0.002], [-0.002, 0.002], [0.002, -0.002], [-0.002, -0.002]]) { const X = Math.floor(((d[a] / Math.abs(d[k]) + u) * 0.5 + 0.5) * SIDE + 0.5), Y = Math.floor(((d[b] / Math.abs(d[k]) + v) * 0.5 + 0.5) * SIDE + 0.5); let seen = 0; if (X < 0 || Y < 0 || X > SIDE || Y > SIDE) continue;
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const at = 4 * ((Y + y) * WIDE + side * (SIDE + 2) + X + x); for (let n = 0; n < px[at + 1]; n++) { const s = 8 * (px[at] + n); if (px[s] === S.dir[3 * i] && px[s + 1] === S.dir[3 * i + 1] && px[s + 2] === S.dir[3 * i + 2]) seen++; } }
      if (seen !== 1) lost++; } }
  assert.strictEqual(lost, 0);
});

// the patch's own sum, as it is in its shaders in linear colour: (picture x factor x 4.444) to the power 2.2, times the light. A surface of the hub's world must come out with the hub's light on it, no more and no less
test('a surface of the hub\'s world gets the hub\'s own light through the game\'s sum', async () => {
  const { gather, styleOf } = require('../src/export/air/style.js'), { openLook } = require('../src/export/look/index.js'), lua = styleOf(await gather()).find((q) => q.name === 'air.lua').data, num = (k) => Number(new RegExp(`\\b${k} = ([\\d.]+)`).exec(lua)[1]), look = openLook(); look.wear('plain', [0.5, 0.5, 0.5]);
  const m = look.materials().find((q) => q.name === 'look_plain'), of = (k) => m.props.find((p) => p.name === k).value[0], half = 0.5;   // its colour is laid under a scan whose mean is a half, here as everywhere
  for (const [k, by] of [['ksDiffuse', 'diffuse'], ['ksAmbient', 'ambient']]) assert.ok(Math.abs((half * of(k) * 4.444445) ** 2.2 / num(by) - 1) < 1e-3, k);
});

test('the ground under a street lamp has the hub\'s light, and a lamp\'s colour stays the hub\'s through the power', async () => {
  const { gather, styleOf } = require('../src/export/air/style.js'), { openLook } = require('../src/export/look/index.js'), { litBy, WORLD: WORN } = require('../src/export/look/rules.js'), S = styleOf(await gather()), lamps = Number(/GLOW_DAY = ([\d.]+),/.exec(S.find((q) => q.name === 'weather.lua').data)[1]), strong = Number(/lampPower = ([\d.]+)/.exec(S.find((q) => q.name === 'air.lua').data)[1]);
  const ini = openLook().ini({ lamps: [{ at: [0, 7.6, 0], power: 1 }] }), back = Number(/^LIT_MULT = (\S+)/m.exec(ini)[1]), c = /COLOR = (.+)\r/.exec(ini)[1].split(',').map(Number), fall = ((1 - 7.6 / 24) / 0.9) ** 2, given = c.slice(0, 3).map((v) => (v * c[3]) ** 2.2 * lamps * strong * fall * back * litBy(WORN.diffuse));
  [1, 0.66, 0.33].forEach((v, i) => assert.ok(Math.abs(given[i] / (2.6 * v) - 1) < 0.03, `${given}`));
});
