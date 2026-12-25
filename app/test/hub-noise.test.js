// hub-noise.test.js: node --test app/test/hub-noise.test.js. The picture every concrete face reads its noise from (app/home/world/hub/noise.js): a wrong cell would be a pattern that
// jumps at a line, somewhere in the hub, in some light.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
globalThis.self = globalThis; const N = require('../home/world/hub/noise.js');

// Bob Jenkins' last mixing written out again, in whole numbers of any size
function told(x, y, z) { const M = 0xffffffffn, u = (v) => BigInt.asUintN(32, BigInt(v)), rot = (v, k) => ((v << k) | (v >> (32n - k))) & M, seed = u(0xdeadbeef + 12 + 13); let a = (seed + u(x)) & M, b = (seed + u(y)) & M, c = (seed + u(z)) & M;
  const step = (p, q, k) => u((p ^ q) - rot(q, k)); c = step(c, b, 14n); a = step(a, c, 11n); b = step(b, a, 25n); c = step(c, b, 16n); a = step(a, c, 4n); b = step(b, a, 14n); c = step(c, b, 24n); return Number(c & 15n); }
const cells = N.cellNumbers(), at = (x, y, z) => { const m = N.SIZE - 1; return cells[(x & m) + (y & m) * N.SIZE + (z & m) * N.SIZE * N.SIZE]; }, corner = (cell, k) => (cell >>> (4 * k)) & 15;

test('each corner has the slope three deals it, below nought too', () => {
  for (const [x, y, z] of [[0, 0, 0], [-1, -1, -1], [5, -7, 11], [N.LOW, N.LOW, N.LOW], [N.LOW + N.SIZE - 2, 3, -20], [68, 1, 2]]) for (let k = 0; k < 8; k++) assert.equal(corner(at(x, y, z), k), told(x + (k & 1), y + ((k >> 1) & 1), z + (k >> 2)), `${x},${y},${z} corner ${k}`);
});
test('two cells side by side agree on the corners they share, where the picture goes round too', () => {
  const low = N.LOW, high = N.LOW + N.SIZE - 1; for (const x of [low, -1, 0, high]) for (const y of [low, 3, high]) for (const z of [low, 0, high]) { const c = at(x, y, z);
    for (const k of [0, 2, 4, 6]) assert.equal(corner(c, k + 1), corner(at(x + 1, y, z), k)); for (const k of [0, 1, 4, 5]) assert.equal(corner(c, k + 2), corner(at(x, y + 1, z), k)); for (const k of [0, 1, 2, 3]) assert.equal(corner(c, k + 4), corner(at(x, y, z + 1), k)); }
});
