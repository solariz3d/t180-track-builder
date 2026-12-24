// hub-stars.test.js: node --test app/test/hub-stars.test.js. The stars over the hub (app/home/world/outside/stars.js, assets/sky/stars.bin) stand where the
// sky has them. The places below are the United States Naval Observatory's (aa.usno.navy.mil/api/celnav, 45 N, 0 E): height and bearing from north through
// east, in degrees, without the bending of the air. How they look is seen in stills, not here.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { readStars, skyTurn, LAT } = require('../home/world/outside/stars.js'), daylight = require('../home/world/themes/daylight.js');
const D = Math.PI / 180, bytes = fs.readFileSync(path.join(__dirname, '../home/world/assets/sky/stars.bin')), stars = readStars(bytes);

const EVENING = new Date(2026, 11, 21, 22), SIX_ON = new Date(2026, 11, 22, 4);
//                 magnitude  at 22:00              at 04:00
const NAMED = { Sirius: [-1.46, 17.840, 138.597, 13.836, 228.232], Capella: [0.08, 76.541, 78.803, 41.937, 298.016], Rigel: [0.13, 34.287, 157.681, 6.807, 251.230], Procyon: [0.37, 28.066, 112.904, 39.534, 228.655],
  Betelgeuse: [0.42, 44.941, 137.750, 25.156, 254.449], Aldebaran: [0.86, 60.599, 162.438, 17.665, 276.008], Deneb: [1.25, 19.525, 315.513, 2.122, 14.012], Regulus: [1.4, 6.961, 80.209, 56.800, 176.916], Polaris: [2.0, 45.602, 359.797, 44.852, 359.151] };
const toward = (height, bearing) => [-Math.cos(height * D) * Math.sin(bearing * D), Math.sin(height * D), Math.cos(height * D) * Math.cos(bearing * D)];   // the world's compass: north +z, east -x
// the brightest star within 0.05 deg of a direction, at a date
function starAt(date, height, bearing) {
  const M = skyTurn(date), to = toward(height, bearing), near = Math.cos(0.05 * D);
  for (let i = 0; i < stars.n; i++) { const [x, y, z] = stars.dir.subarray(3 * i, 3 * i + 3); if ([0, 3, 6].reduce((s, r, k) => s + (M[r] * x + M[r + 1] * y + M[r + 2] * z) * to[k], 0) > near) return i; }
  return -1;
}

test('nine named stars stand where the sky has them, and have moved rightly six hours on', () => {
  for (const [name, [mag, h0, b0, h1, b1]] of Object.entries(NAMED)) { const i = starAt(EVENING, h0, b0);
    assert.ok(i >= 0, `${name} is not in its place at 22:00`); assert.ok(Math.abs(stars.mag[i] - mag) < 0.45, `${name} has magnitude ${stars.mag[i].toFixed(2)}`); assert.equal(starAt(SIX_ON, h1, b1), i, `${name} is not in its place at 04:00`); }
});
test('the stars and the sun share one latitude', () => assert.equal(LAT, daylight.LAT));
test('a list that is cut short, empty or something else is refused', () => { for (const b of [new Uint8Array(0), bytes.subarray(0, bytes.length - 1), new Uint8Array(20)]) assert.throws(() => readStars(b), /^Error: stars:/); });
test('a clock that is no date is refused', () => { for (const d of [null, new Date(NaN), 12]) assert.throws(() => skyTurn(d), /not a date/); });
