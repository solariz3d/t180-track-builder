// hub-dam-shape.test.js: node --test app/test/hub-dam-shape.test.js. The bigger dam as shape and sizes (app/home/world/areas/dam/shape.js): it stands in its canyon
// with no gap, its solids are closed, and its sums can take the place of today's. The canyon here is made up, to the dam's own measure. How it looks is seen in pictures.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const S = require('../home/world/areas/dam/shape.js');
const { H, R, half, KEY, FLOOR } = S;

// a canyon made to the dam's own measure: level floor, walls straight from the foot's width to the crest's, going on up. notch: { side, y, deep }: a bite out of a wall
const canyon = ({ wider = 0, notch = null } = {}) => (x, z) => { const a = Math.abs(x) - wider - (notch && Math.sign(x) === notch.side && Math.abs((Math.abs(x) - FLOOR) * H / 122.5 - notch.y) < 45 ? notch.deep : 0); return a <= FLOOR ? 0 : (a - FLOOR) * H / 122.5; };

test('the dam stands in a canyon of its own measure with no gap', () => assert.deepEqual(S.gaps(canyon()), []));
test('a bite out of one wall is found, on that side and at that height', () => { const g = S.gaps(canyon({ notch: { side: 1, y: 150, deep: 30 } })); assert.ok(g.length > 0); const low = 150 - KEY * H / 122.5;   // the buried end stands KEY m further in, where the wall is higher: it meets the bite that much lower
  assert.ok(g.every((q) => q.where === 'east end' && Math.abs(q.y - low) <= 45), JSON.stringify(g[0])); });
test('a canyon wider than the dam reaches is found on both sides', () => { const w = new Set(S.gaps(canyon({ wider: KEY + 3 })).map((q) => q.where)); assert.ok(w.has('west end') && w.has('east end')); });
test('a canyon so narrow that rock hides the face is found', () => assert.ok(S.gaps(canyon({ wider: -40 })).some((q) => /^rock over/.test(q.where))));
test('a hole under the foot and land that is not there are found', () => { assert.ok(S.gaps((x, z) => (Math.hypot(x, z + 60) < 25 ? -30 : canyon()(x, z))).some((q) => q.where === 'under the foot')); assert.ok(S.gaps(() => NaN).length > 100); });

test('every solid is closed, and its faces look outward', () => { for (const s of S.solids()) { assert.ok(s.pos.every(Number.isFinite), s.name); assert.ok(S.volume(s) > 0.1, `${s.name} is inside out or flat`); const e = new Map();
  for (let t = 0; t < s.index.length; t += 3) for (let k = 0; k < 3; k++) { const a = s.index[t + k], b = s.index[t + (k + 1) % 3]; e.set(`${a}>${b}`, (e.get(`${a}>${b}`) || 0) + 1); }
  for (const [k, n] of e) { const [a, b] = k.split('>'); assert.ok(n === 1 && e.get(`${b}>${a}`) === 1, `${s.name} is open at ${k}`); } } });
test('it is about 1.7 times as wide as tall, and the lake stands under its road', () => { assert.ok(Math.abs(2 * half(H) / H - 1.7) < 0.03); assert.ok(S.LAKE < H - 5 && S.LAKE > H - 20); });
test('its downstream face is behind its lake side nowhere, down to the foot and out to the rock', () => { for (let y = 0; y <= H; y += 5) for (let x = 0; x <= half(y) + KEY; x += 5) assert.ok(S.face(x, y) - S.back(x) >= S.thick(y) - 1e-6 || x > 0 && S.face(x, y) > S.back(x), `${x}, ${y}`); });
test('nothing of the power station stands in the rock of the canyon', () => { const w = S.STATION.wing; assert.ok(w.x + w.w / 2 <= FLOOR && w.z1 <= S.PLACE.pads[0].z + S.PLACE.pads[0].d / 2); });
test('its road, its water and its station have the level ground and the pool they are said to stand by', () => { const { pads: [p], basins: [b], water, road, crestEnds } = S.PLACE, on = (q, r) => Math.abs(q.x - r.x) <= r.w / 2 && Math.abs(q.z - r.z) <= r.d / 2;
  assert.ok(on(water, b) && water.y < 0); assert.ok(on(road, p) && !on(road, b)); assert.ok(crestEnds.every((q) => q.y === H && Math.abs(q.x) === half(H) + KEY)); });
