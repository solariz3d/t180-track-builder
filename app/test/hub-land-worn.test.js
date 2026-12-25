// hub-land-worn.test.js: node --test app/test/hub-land-worn.test.js. The rock's thin blades taken off before the land is baked (tools/land/worn.cjs), on small lands made here.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { wear } = require('../../tools/land/worn.cjs');
const N = 61, land = (f) => Float32Array.from({ length: N * N }, (_, k) => f((k % N) * 5, Math.floor(k / N) * 5)), at = (H, x, z) => H[Math.round(z / 5) * N + Math.round(x / 5)];

test('a blade ten metres thick falls to the ground it stands on', () => {
  const r = wear(land((x) => (Math.abs(x - 150) <= 5 ? 60 : 0)), N); assert.ok(Math.max(...r.H) < 0.01, `${Math.max(...r.H)} m of it stands`); assert.ok(r.taken > 100 && r.most > 59);
});
test('a lone point falls', () => { const r = wear(land((x, z) => (x === 150 && z === 150 ? 40 : 3)), N); assert.ok(at(r.H, 150, 150) < 3.01); });
test('a row of teeth on a mesa\'s edge goes and the mesa stays to the centimetre', () => {
  const r = wear(land((x, z) => (x >= 150 ? 80 : 0) + (x === 150 && z % 20 === 0 ? 30 : 0)), N); for (let z = 20; z <= 280; z += 5) { assert.ok(at(r.H, 150, z) < 80.01, `${at(r.H, 150, z)} at ${z}`); assert.equal(at(r.H, 200, z), 80); assert.equal(at(r.H, 145, z), 0); }
});
test('a cliff keeps its edge and a crack in it its depth', () => {
  const H = land((x, z) => (x >= 150 && Math.abs(z - 150) > 5 ? 100 : 0)), r = wear(H, N); assert.equal(at(r.H, 150, 60), 100); assert.equal(at(r.H, 145, 60), 0); assert.equal(at(r.H, 200, 150), 0);
});
test('a tower with a body stays as tall as it was', () => { const H = land((x, z) => (Math.hypot(x - 150, z - 150) <= 20 ? 90 : 0)), r = wear(H, N); assert.equal(at(r.H, 150, 150), 90); });
test('the grain of the rock stays: what stands out by a metre is not touched', () => { const H = land((x, z) => ((x + z) % 10 ? 50 : 51)), r = wear(H, N); assert.deepEqual([...r.H], [...H]); });
test('where it may not work nothing moves, to the last digit', () => {
  const H = land((x) => (Math.abs(x - 150) <= 5 ? 60 : 0)), r = wear(H, N, { may: (i, j) => (j > 30 ? 1 : 0) }); for (let j = 0; j <= 30; j++) for (let i = 0; i < N; i++) assert.equal(r.H[j * N + i], H[j * N + i]); assert.ok(at(r.H, 150, 250) < 0.01);
});
test('nothing is ever raised, and the land it was given is left as it was', () => {
  const H = land((x, z) => 40 * Math.sin(x / 7) * Math.cos(z / 9) + 60), was = Float32Array.from(H), r = wear(H, N); assert.deepEqual([...H], [...was]); for (let k = 0; k < N * N; k++) assert.ok(r.H[k] <= H[k]);
});
test('heights that do not make a square are refused', () => { assert.throws(() => wear(new Float32Array(10), 3), /not 3 x 3/); assert.throws(() => wear(new Float32Array(0), 0)); assert.throws(() => wear(new Float32Array(9), 3, { cell: 0 }), /some way apart/); });
