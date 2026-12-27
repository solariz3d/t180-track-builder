'use strict';
// The heat of the day (app/home/world/hub/heat.js, hub/mist.js, outside/shimmer.js): what cannot be seen by looking. node --test app/test/hub-heat.test.js
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url');
const at = (p) => import(pathToFileURL(path.join(__dirname, '../home/world', p)));
const day = (h, m, month = 0) => new Date(2026, month, 15, h, m);

test('the heat is there from 11:00 to 17:00 and at no other hour, in winter as in summer', async () => {
  const { heatAt } = await at('hub/heat.js');
  for (const month of [0, 6]) {
    for (const [h, m] of [[0, 0], [10, 59], [11, 0], [17, 0], [17, 1], [23, 59]]) assert.equal(heatAt(day(h, m, month)), 0, `${h}:${m}`);
    for (const [h, m] of [[11, 12], [14, 0], [16, 48]]) assert.equal(heatAt(day(h, m, month)), 1, `${h}:${m}`); }
});
test('the heat comes in and goes out little by little', async () => {
  const { heatAt } = await at('hub/heat.js'); for (const d of [day(11, 6), day(16, 54)]) assert.equal(heatAt(d), 0.5);
});
test('a clock that is no date is refused', async () => {
  const { heatAt } = await at('hub/heat.js'); assert.throws(() => heatAt(new Date('no')), /not a date/);
});
test('the air is hot over flat ground, not over a slope, and not round the hub', async () => {
  const { hotGround } = await at('outside/shimmer.js'), { HALF } = await at('outside/land.js');
  const cell = 960, N = 2 * HALF / cell + 1, H = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = i > N - 5 ? (i - N + 5) * cell * 0.3 : 0;
  const v = hotGround({ H, N, cell }, 150), hot = (i, j) => v[2 * (j * N + i) + 1], mid = (N - 1) / 2;
  assert.equal(hot(2, 2), 1); assert.equal(hot(N - 3, 2), 0); assert.equal(hot(mid, mid), 0); assert.equal(v[2 * (2 * N + N - 1)], H[2 * N + N - 1]);
});
test('every nozzle hangs outside the ring, whatever the number of cars, and the mist ends over the roof', async () => {
  const { nozzles, LOW } = await at('hub/mist.js'), { hubSizes } = await at('hub/sizes.js');
  for (const n of [1, 14, 40]) { const S = hubSizes(n), all = nozzles(S); assert.ok(all.length > 20);
    for (const [x, y, z] of all) { assert.ok(Math.hypot(x, z) > S.ring.r1); assert.ok(y > S.ring.y0 && y < S.ring.y0 + S.ring.h); } assert.ok(LOW > S.deckY + 1.4); }
});
