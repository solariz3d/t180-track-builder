// hub-land-stands.test.js: node --test app/test/hub-land-stands.test.js. A ROAD LEFT IN THE AIR IS NAMED (tools/land/stands.cjs): the ground taken from under one road on the rim is told with its
// place and its metres, and a land that did not move is met with silence.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { openedLand } = require('./landfile.js'), NET = require('../home/world/outside/network.js'), S = require('../../tools/land/stands.cjs'), land = openedLand(), same = (x, z) => land.at(x, z);

test('the ground taken from under one rim road is named, with its place and how far it went; the same land is met with silence', () => {
  assert.deepEqual(S.stands(same, same), []);
  const R = NET.ROADS.find((r) => r.name === 'the north rim'), [x, z] = R.p[Math.floor(R.p.length / 2)], gone = (u, v) => same(u, v) - (Math.hypot(u - x, v - z) < 20 ? 12 : 0), found = S.stands(same, gone), f = found.find((q) => q.what === 'road' && q.way === R.name);
  assert.ok(f, JSON.stringify(found.slice(0, 3))); assert.ok(Math.abs(f.moved + 12) < 1e-6, `${f.moved} m`); assert.ok(Math.hypot(f.x - x, f.z - z) < 20); assert.ok(f.to - f.from > 30 && f.to - f.from < 45, `${f.from} to ${f.to}`);
  assert.ok(found.every((q) => Math.hypot(q.x - x, q.z - z) < 20), 'nothing is named where nothing moved');
});
