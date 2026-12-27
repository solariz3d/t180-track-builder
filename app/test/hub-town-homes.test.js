// hub-town-homes.test.js: node --test app/test/hub-town-homes.test.js. THE TOWN'S HOUSES (app/home/world/areas/town_streets/row.js, house.js) without a page: what cannot be seen by looking, that they stay as light
// as the whole town needs them to be, whole, and on lots nobody else is given.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../home/world/areas/town_streets/row.js'), H = require('../home/world/areas/town_streets/house.js'), L = require('../home/world/areas/town_streets/lots.js');

const NEAR = 3750, FAR = 170, HOUSES = 56;   // triangles: what a house may take, so that one can stand on every one of the 56 lots
const blocks = Promise.all([0, 1, 2, 3].map((i) => R.blockOf(i)));

test('a house with its yard and its green keeps to its share of the town, close by', async () => {
  const all = (await blocks).reduce((s, b) => s + b.tris.body + b.tris.leaf, 0), each = all / L.HOUSED.size; assert.ok(each < NEAR, `${each.toFixed(0)} triangles a house, ${(each * HOUSES).toFixed(0)} for all`);
});

test('from afar a house keeps to its share', () => {
  let n = 0; const w = { at(x, y, z, turn, fn) { fn(); return this; }, box() { n += 12; return this; }, put(s, g) { const q = typeof g === 'function' ? g() : g; n += (q.index ? q.index.count : q.attributes.position.count) / 3; return this; } }; R.homesFar(w); assert.ok(n / L.HOUSED.size < FAR, `${(n / L.HOUSED.size).toFixed(0)} triangles a house`);
});

test('every point of the row is a number', async () => {
  for (const { body, leaf } of await blocks) for (const g of [body, leaf]) for (const [name, a] of Object.entries(g.attributes)) assert.ok(a.array.every(Number.isFinite), name);
});

test('a house stays on its own lot, its yard walls too', () => {
  for (const n of L.HOUSED) { const { s } = L.LOTS[n - 1], half = (s[1] - s[0]) / 2, m = new H.Skin(); H.house(m, null, { ...R.HOMES[n], half: half - 0.2 }); let wide = 0, front = -Infinity, back = Infinity; for (let i = 0; i < m.p.length; i += 3) { wide = Math.max(wide, Math.abs(m.p[i])); front = Math.max(front, m.p[i + 2]); back = Math.min(back, m.p[i + 2]); }
    assert.ok(wide <= half, `lot ${n} reaches ${wide.toFixed(2)} m from its middle`); assert.ok(front < 1.6 && back > -40, `lot ${n} from ${back.toFixed(1)} to ${front.toFixed(1)}`); }
});

test('no two neighbours have the same roof, colour and porch', () => {
  const list = [...L.HOUSED].sort((a, b) => a - b); for (let i = 1; i < list.length; i++) { const [a, b] = [R.HOMES[list[i - 1]], R.HOMES[list[i]]]; assert.notDeepEqual(a.paint, b.paint, `lots ${list[i - 1]} and ${list[i]}`); assert.ok(a.roof !== b.roof || a.tile !== b.tile || a.porch !== b.porch, `lots ${list[i - 1]} and ${list[i]} have one outline`); }
});
