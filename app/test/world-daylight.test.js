// world-daylight.test.js: node --test app/test/world-daylight.test.js. The car park's sun and moon by his clock (app/home/world/themes/daylight.js, L365 O,
// his 00:32: "day and night cycle for showroom depending on users time"): only the local clock and the date are read, the latitude is a constant.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { LAT, lightAt, moonAge } = require('../home/world/themes/daylight.js');

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} not within ${tol} of ${b}`);

test('noon in mid-December: the sun stands in the south at 90 - LAT - 23.2 deg, and it is day', () => {
  const l = lightAt(new Date(2026, 11, 14, 12, 0));
  near(l.elev, 90 - LAT - 23.2, 0.5, 'elevation');
  near(l.az, 0, 0.5, 'azimuth from south');
  near(l.toSun[0], 0, 0.01, 'x (east-west)'); assert.ok(l.toSun[2] < -0.9, 'the south is -z');
  assert.equal(l.day, 1);
});

test('the morning sun is in the east (-x), the afternoon sun in the west (+x)', () => {
  assert.ok(lightAt(new Date(2026, 5, 21, 8, 0)).toSun[0] < 0);
  assert.ok(lightAt(new Date(2026, 5, 21, 16, 0)).toSun[0] > 0);
});

test('midnight is night: the sun far under the horizon, day 0', () => {
  const l = lightAt(new Date(2026, 11, 14, 0, 0));
  assert.ok(l.elev < -30, `elevation ${l.elev}`);
  assert.equal(l.day, 0); assert.equal(l.sunUp, 0);
});

test('dusk sits between: in December at 45 N, 16:30 is twilight (0 < day < 1)', () => {
  const l = lightAt(new Date(2026, 11, 14, 16, 30));
  assert.ok(l.day > 0 && l.day < 1, `day ${l.day} at elevation ${l.elev}`);
});

test('the moon\'s age: full at two known full moons, new at the epoch', () => {
  near(moonAge(new Date(Date.UTC(2000, 0, 21, 4, 40))), 0.5, 0.03, 'full moon 2000-01-21');
  near(moonAge(new Date(Date.UTC(2024, 0, 25, 17, 54))), 0.5, 0.03, 'full moon 2024-01-25');
  const a = moonAge(new Date(Date.UTC(2000, 0, 6, 14, 24))); assert.ok(a < 0.01 || a > 0.99, `age ${a}`);
});

test('a full moon stands opposite the sun: high at midnight', () => {
  const full = new Date(2024, 0, 25, 23, 0), l = lightAt(full);
  assert.ok(l.moon.illum > 0.97, `illum ${l.moon.illum}`);
  assert.ok(l.moon.elev > 30, `moon elevation ${l.moon.elev}`);
});

test('a date that is not a date throws, loudly', () => {
  assert.throws(() => lightAt(new Date('not a date')), /daylight: not a date/);
  assert.throws(() => lightAt('2026-12-14'), /daylight: not a date/);
});
