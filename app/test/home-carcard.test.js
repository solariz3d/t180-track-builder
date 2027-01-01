// A car's own card on the Content page (app/home/content/carcard.js): node --test app/test/home-carcard.test.js
// What nobody can see by looking: that a best lap or a distance that is not there stays the dash, and that without the cards' folder every car keeps the plain page.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { createCards, valuesOf } = require('../home/content/carcard.js');
const { lapText } = require('../home/controller.js');

const of = (stats, track = 'A Track') => { const { best, on, driven } = valuesOf({ stats, track, figures: [], lapText }); return { best, on, driven }; };
const settled = async (read, id, warn = () => {}) => { const cards = createCards({ read, warn }); await new Promise((ok) => { assert.equal(cards.of(id, ok), undefined); }); return cards.of(id, () => assert.fail('it was known')); };

test('no lap on the chosen track is the dash, and no track is named for it', () => {
  for (const stats of [null, {}, { best: null, track_best: { ms: 60000 }, driven_car_m: null }, { best: { ms: 0 } }, { best: { ms: NaN } }]) assert.deepEqual(of(stats), { best: '–', on: '', driven: '–' }, JSON.stringify(stats));
});
test('a lap comes with its track, and a distance without a lap stands by itself', () => {
  assert.deepEqual(of({ best: { ms: 96911 }, driven_car_m: 1234567 }), { best: lapText(96911), on: 'A Track', driven: '1,235 km' });
  assert.deepEqual(of({ best: null, driven_car_m: 1540 }), { best: '–', on: '', driven: '1.5 km' });
});
test('a figure its author left open does not reach a card', () => {
  assert.deepEqual(valuesOf({ figures: [['Power', '900 bhp'], ['Torque', '???'], ['Weight', '---- kg']], lapText }).figures, { Power: '900 bhp' });
});
test('without the folder of cards no car has one, and nothing is said to be wrong', async () => {
  assert.equal(await settled(async () => null, 't180_a', () => assert.fail('a warning')), null);
});
test('a card that cannot be read leaves the plain page, and the reason is said', async () => {
  const said = []; assert.equal(await settled(async (f) => (f === 'cards.json' ? { t180_a: 'a.json' } : null), 't180_a', (m) => said.push(m)), null);
  assert.match(said.join(), /t180_a.*a\.json is not a card/);
});
test('each of the cards\' letters is named by their fonts.css and has its licence text beside it', () => {
  const dir = path.join(__dirname, '..', 'home', 'content', 'fonts'), css = fs.readFileSync(path.join(dir, 'fonts.css'), 'utf8'), files = fs.readdirSync(dir);
  const named = [...css.matchAll(/url\(([\w-]+\.(?:woff2|ttf))\)/g)].map((m) => m[1]), texts = [...css.matchAll(/^ {3}(\S+\.(?:woff2|ttf)).*?\b((?:OFL|APACHE)-[\w-]+\.txt)/gm)];
  assert.deepEqual(files.filter((f) => /\.(woff2|ttf)$/.test(f)).sort(), [...new Set(named)].sort());
  const told = new Map(texts.map((m) => [m[1], m[2]])); for (const f of named) { const t = told.get(f); assert.ok(t && files.includes(t), `${f}: its licence text`); assert.match(fs.readFileSync(path.join(dir, t), 'utf8'), t.startsWith('OFL') ? /SIL OPEN FONT LICENSE Version 1\.1/i : /Apache License\s+Version 2\.0/); }
});
