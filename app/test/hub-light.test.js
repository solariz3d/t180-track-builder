'use strict';
// The one light over the hub and its land (outside/sky.js keyAt): node --test app/test/hub-light.test.js
const test = require('node:test'), assert = require('node:assert/strict');
const { lightAt } = require('../home/world/themes/daylight.js');
let K; test.before(async () => { K = await import('../home/world/outside/sky.js'); });
const at = (h, m = 0, day = 21, month = 11) => new Date(2026, month, day, h, m), most = (c) => Math.max(...c), eye = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;   // eye: how bright a light looks, whatever its colour

test('by day the light comes from the sun, as strong and as coloured as the land takes it', () => {
  const l = lightAt(at(12)), k = K.keyAt(l), s = K.skyAt(l.elev);
  assert.equal(k.moon, false); assert.deepEqual(k.dir, l.toSun);
  k.col.forEach((c, i) => assert.ok(Math.abs(c - s.sunCol[i] * s.oSun) < 1e-12));
});
test('deep in a night with a high full moon the light comes from the moon, and is far weaker than the sun', () => {
  const l = lightAt(new Date(2026, 11, 24, 0, 30)), k = K.keyAt(l), noon = K.keyAt(lightAt(at(12)));
  assert.ok(l.moon.illum > 0.95 && l.moon.elev > 40, `the date is not a high full moon: ${l.moon.illum}, ${l.moon.elev}`);
  assert.equal(k.moon, true); assert.deepEqual(k.dir, l.moon.toMoon); assert.ok(most(k.col) > 0.05 && eye(k.col) < eye(noon.col) / 20);
});
test('a night with no moon has no light that throws a shadow', () => {
  const l = lightAt(new Date(2026, 11, 9, 0, 30)); assert.ok(l.moon.illum < 0.05); assert.ok(most(K.keyAt(l).col) < 0.005);
});
test('the light changes hands in the dark: over any evening and morning, no minute jumps in strength, and the direction only turns while it is black', () => {
  const most1 = most(K.keyAt(lightAt(at(12))).col) / 10;   // a minute's change under a tenth of noon: a sunrise takes about half an hour, a jump would take none
  for (const day of [3, 14, 21, 24, 29]) { let was = null;
    for (let m = 0; m < 1440; m++) { const k = K.keyAt(lightAt(at(0, m, day))), v = most(k.col); assert.ok(k.col.every(Number.isFinite));
      if (was) { assert.ok(Math.abs(v - was.v) < most1, `day ${day}, minute ${m}: ${was.v} to ${v}`); if (k.moon !== was.moon) assert.ok(v < 0.002 && was.v < 0.002, `day ${day}, minute ${m}: the light turned at ${v}`); }
      was = { v, moon: k.moon }; } }
});
