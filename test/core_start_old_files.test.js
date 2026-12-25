// core_start_old_files.test.js: node --test test/core_start_old_files.test.js. A TRACK WITH NO WORLD READS AND SAVES TO THE BYTE AS IT DID before a track could remember its world.
// The hashes below were taken from the builder as it was then (the generator's own version left out). Every document here is made up.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const D = require('../src/core/document.js');
const E = require('../src/core/extend.js');

const sha = (t) => crypto.createHash('sha256').update(t.split(D.createDoc('x').generator).join('G')).digest('hex').slice(0, 16);
const road = (d, o) => E.extend(d, { length: 120, ...o });
const DOCS = {
  empty: () => D.createDoc('untitled'),
  'empty, begun elsewhere': () => D.createDoc('far', { start: { pos: [12.34567, -3, 900.00004], heading: 1.23456789, pitch: -0.05 } }),
  'three pieces': () => road(road(road(D.createDoc('three'), {}), { targets: { kh: 0.004 } }), { targets: { kh: 0, w: 40 } }),
  'a jump': () => { let d = road(D.createDoc('jump'), {}); d = D.appendPiece(d, D.flightPiece(D.LANDING_DEFAULT)); return D.appendPiece(d, D.roadPiece({ length: 60, from: null, channels: { kh: () => 0, kv: () => 0, phi: () => 0, w: () => 31, r: () => 2.993 } })); },
  settings: () => D.setUndersideDepth(D.setEdgeApronSlope(D.setEdgeApron(D.setSpawns(road(D.createDoc('set'), {}), { line: { along: 60 }, grid: { count: 4, rowGapM: 10, colGapM: 6 } }), 4), 20), 2),
};
const PINS = {
  empty: '1a8a755598f86d52', 'empty, begun elsewhere': 'bfbb16fe8ff33555', 'three pieces': '8b0f248db48e650b', 'a jump': '530f8ded8c578046', settings: 'b88ff47684037d0c',
  'core/1': '7f788929e6654369', 'core/2': '7f788929e6654369', 'core/3': '7f788929e6654369',
};
for (const [name, make] of Object.entries(DOCS)) test(`old files: ${name}`, () => {
  const text = D.serialize(make());
  assert.equal(sha(text), PINS[name], 'saved as it was');
  assert.equal(D.serialize(D.parse(text)), text, 'read and saved again, the same bytes');
});
for (const n of [1, 2, 3]) test(`old files: a core/${n} file still opens, at its own start`, () => {
  const o = JSON.parse(D.serialize(DOCS['three pieces']())); o.schema = `t180b.core/${n}`; o.start = { pos: [5, 6, 7], heading: 0.5, pitch: 0.01 };
  const text = D.serialize(D.parse(JSON.stringify(o)));
  assert.equal(sha(text), PINS[`core/${n}`]);
});
