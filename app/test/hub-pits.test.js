// app/test/hub-pits.test.js: THE GAME'S PITS (home/world/pits.js) against the land and what stands on it: at each a car is level, on its floor, clear, with a way out, and a car's room from the next.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { open } = require('./spot-check.js'), CARS = 14;
let places, faults, X, pits;
test.before(async () => { ({ places, faults } = await open()); X = await import('../home/world/pits.js'); pits = X.pitsOf(CARS); });
const box = (p) => { const a = p.heading * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), l = X.CAR.l / 2, w = X.CAR.w / 2; return { axes: [[c, s], [-s, c]], at: [[l, w], [l, -w], [-l, -w], [-l, w]].map(([u, v]) => [p.x + c * u - s * v, p.z + s * u + c * v]) }; };
const gap = (a, b) => { const A = box(a), B = box(b); return Math.max(...[...A.axes, ...B.axes].map(([u, v]) => { const f = (q) => q.at.map(([x, z]) => x * u + z * v), i = f(A), j = f(B); return Math.max(Math.min(...j) - Math.max(...i), Math.min(...i) - Math.max(...j)); })); };

for (const id of ['hub', 'circuit', 'drift', 'longhaul', 'lastgas', 'halo', 'visitors', 'workshop', 'store_north', 'store_south', 'store_east', 'store_west']) test(`${id}: a car stands level, clear and free to leave at every pit`, async () => {
  const own = pits.filter((p) => p.place === id); assert.ok(own.length >= 3, `${own.length} pits`); for (const p of own) assert.deepEqual(await faults({ ...p, id }, [X.CAR.w / 2, X.CAR.l / 2], 0.25), [], `pit ${p.n}`); });
test('the pits are numbered without a gap, 40 and more, the main place\'s own spot is 0 and every place has a clump whose first is its spot', () => {
  assert.deepEqual(pits.map((p) => p.n), pits.map((_, i) => i)); assert.ok(pits.length >= 40, `${pits.length}`); assert.deepEqual([...new Set(pits.map((p) => p.place))], places.map((p) => p.id));
  for (const q of places) { const p = pits.find((r) => r.place === q.id); assert.ok(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 1e-6 && Math.abs(p.heading - q.heading) < 1e-6, q.id); } assert.equal(pits[0].place, places[0].id); assert.ok(places[0].main);
});
test('between any two cars there is a metre, whatever number of cars the hub is built for', () => {
  for (const n of [1, 6, 14, 30]) { const l = X.pitsOf(n); for (const a of l) for (const b of l) if (a.n < b.n && Math.hypot(a.x - b.x, a.z - b.z) < 20) assert.ok(gap(a, b) >= X.AIR, `${n} cars: pits ${a.n} and ${b.n} at ${a.place}: ${gap(a, b).toFixed(2)} m`); }
});
