// hub-land-clear.test.js: node --test app/test/hub-land-clear.test.js. A LAND THAT LIES OVER TAR IS NAMED before it is kept (tools/land/clear.cjs): silent on a land that is right,
// loud with a hill heaped on any one road, way, flat or yard. The land is the baked one, with the drift track's bowl laid as its own file has it.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { openedLand } = require('./landfile.js'), { mouthsHere } = require('../home/world/outside/ground.js'), D = require('../home/world/outside/drift_line.js'), NET = require('../home/world/outside/network.js');
const FILE = require.resolve('../../tools/land/clear.cjs'), C = require(FILE), baked = openedLand(mouthsHere());
const X = D.WAYS.flatMap((W) => W.p.map((q) => q[0])), Z = D.WAYS.flatMap((W) => W.p.map((q) => q[1])), BOX = [Math.min(...X) - 20, Math.max(...X) + 20, Math.min(...Z) - 20, Math.max(...Z) + 20], bowl = new Map();   // the bowl's heights are kept: they are dear
const right = (x, z) => { if (x < BOX[0] || x > BOX[1] || z < BOX[2] || z > BOX[3]) return baked.at(x, z); const k = `${x},${z}`; let h = bowl.get(k); if (h === undefined) { const g = D.groundAt(x, z); h = g && g.e < 3 ? g.y - 0.25 : baked.at(x, z); bowl.set(k, h); } return h; };
const heaped = (at, high = 20, r = 30) => (x, z) => { let h = right(x, z); for (const q of at) if (Math.abs(x - q.x) < r && Math.abs(z - q.z) < r) h += high * Math.max(0, 1 - Math.hypot(x - q.x, z - q.z) / r); return h; };

test('a land that is right is met with silence', () => { assert.deepEqual(C.clear(right), []); });

// all of a kind on one land, each under its own hill: one land for each way would be a hundred lands
for (const k of C.KINDS) test(`${k.what}: a hill on the middle of any way is named, with its place and its depth`, () => {
  const ways = new Map(); for (const q of k.places()) { if (!ways.has(q.way)) ways.set(q.way, []); ways.get(q.way).push(q); } assert.ok(ways.size);
  const on = [...ways].map(([way, list]) => ({ way, ...list[Math.floor(list.length / 2)] })), found = C.clear(heaped(on));
  for (const q of on) { const f = found.find((v) => v.what === k.what && v.way === q.way && Math.hypot(v.x - q.x, v.z - q.z) < 12); assert.ok(f, `${q.way}: a hill at ${q.x.toFixed(0)}, ${q.z.toFixed(0)} went unseen`); const long = Math.max(...ways.get(q.way).map((e) => e.metre)); assert.ok(f.deep > (k.what === 'road on the land' ? Math.min(5, long / 2 * (20 / 30 - 0.25)) : 5), `${q.way}: ${f.deep} m`); }   // a way shorter than the hill is wide is carried up on it, so at its middle it is under by what the hill climbs from its end and it may not
});

test('a heap on one edge of the tar only is named too', () => {
  const W = D.WAYS[0], i = 400, [a, b] = [W.p[i], W.p[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), v = W.half[i], q = { x: a[0] - (b[1] - a[1]) / l * v, z: a[1] + (b[0] - a[0]) / l * v };
  const found = C.clear(heaped([q], 2, 4)); assert.ok(found.length && found.every((f) => f.way === W.name), JSON.stringify(found.slice(0, 2)));
});

test('a road added to the network is looked at with no word more', () => {
  const p = [[0, 700], [60, 700]], R = { name: 'one more', kind: 'paved', w: 8, p, y: p.map(([x, z]) => right(x, z) - 3) }; NET.ROADS.push(R); delete require.cache[FILE];
  try { assert.ok(require(FILE).clear(right).some((f) => f.way === R.name)); } finally { NET.ROADS.pop(); delete require.cache[FILE]; }
});

test('a land with a hole in its numbers is an error, not a clear road', () => { assert.throws(() => C.clear(() => NaN), /no height/); });
