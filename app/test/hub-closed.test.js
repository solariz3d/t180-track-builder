'use strict';
// The canyon is closed: from the hub, over all ground a car can climb, nobody comes to the end of the land. A floor added later, a side canyon cut a little too long or a wall
// worn down by the rain opens a way out that no one sees from inside, so the whole land is flooded here, on the finished file.
const { test } = require('node:test'), assert = require('node:assert/strict');
const L = require('../home/world/outside/land.js'), land = require('./landfile.js').openedLand();
const CELL = 8, HALF = L.HALF - 40, N = Math.floor(2 * HALF / CELL) + 1, CLIMB = 1;   // 1 up to 1 across: 45 degrees, more than any car here climbs. Down one may always go
const H = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = land.at(i * CELL - HALF, j * CELL - HALF);
// the first place on the edge that is reached, or null; ground(x, z, h) may change a height
function wayOut(ground = (x, z, h) => h) {
  const at = (k) => ground((k % N) * CELL - HALF, Math.floor(k / N) * CELL - HALF, H[k]), seen = new Uint8Array(N * N), queue = new Int32Array(N * N), mid = Math.round(HALF / CELL), start = mid * N + mid; let a = 0, b = 1; queue[0] = start; seen[start] = 1;
  while (a < b) { const k = queue[a++], i = k % N, j = Math.floor(k / N); if (i === 0 || j === 0 || i === N - 1 || j === N - 1) return [i * CELL - HALF, j * CELL - HALF]; const h = at(k); for (const d of [1, -1, N, -N]) if (!seen[k + d] && at(k + d) - h <= CLIMB * CELL) { seen[k + d] = 1; queue[b++] = k + d; } }
  return null;
}
test('no car gets out of the canyon', () => { assert.equal(wayOut(), null); });
test('one gap cut through its wall is found', () => {
  // a lane 60 m wide, level, from the south floor straight out through the great wall
  const out = wayOut((x, z, h) => (Math.abs(x + 2500) < 30 && z < -6000 ? Math.min(h, 5) : h)); assert.ok(out, 'the lane was not found');
});
