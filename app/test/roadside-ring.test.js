// roadside-ring.test.js: node --test app/test/roadside-ring.test.js
// THE RING OVER THE DRIVE (app/home/world/roadside/ring/), its pools and its jets, as the plain arrays they are drawn from, on the finished land. Each rule returns what is
// wrong, so a fault can be planted and seen named.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const W = path.join(__dirname, '../home/world');
const N = require('../home/world/outside/network.js'), { layLine } = require('../home/world/roadside/lay.js');
const M = require('../home/world/roadside/ring/marble.js'), P = require('../home/world/roadside/ring/pools.js'), J = require('../home/world/roadside/ring/jets.js'), L = require('../home/world/roadside/ring/loop.js');
const land = require('./landfile.js').openedLand();
const F = M.frameOf(), HALF = N.DRIVE.w / 2, HEAD = 4.5, own = (x, z) => [x * F.along[0] + z * F.along[1], x * F.across[0] + z * F.across[1]], made = L.ringArrays({ land });
const points = (m) => Array.from({ length: m.position.length / 3 }, (_, i) => [m.position[3 * i], m.position[3 * i + 1], m.position[3 * i + 2]]);
const triangles = (a) => a.stone.index.length / 3 + a.water.index.length / 3 + a.flow.index.length / 3 + (a.foam ? a.foam.index.length / 3 : 0) + (a.foot ? a.foot.index.length / 3 + a.footWater.index.length / 3 : 0) + Object.values(a.jets || {}).reduce((n, j) => n + 2 * j.count, 0);

// ---- the rules ----
// nothing the fountain is made of stands in the road's width, up to a car's headroom: no corner, and no edge between two corners either side of it
function drive(a) {
  const bad = []; for (const [name, m] of Object.entries(a.near).filter(([n]) => n !== 'jets').concat(Object.entries(a.far).map(([n, m]) => [`${n}, far`, m]))) { const p = points(m), at = p.map(([x, y, z]) => [...own(x, z), y]);
    for (let i = 0; i < m.index.length && bad.length < 9; i += 3) { const q = [0, 1, 2].map((k) => at[m.index[i + k]]), low = Math.min(...q.map((c) => c[2])), v = q.map((c) => c[1]); if (Math.max(...q.map((c) => c[0])) < N.DRIVE.from || low > HEAD || Math.max(...q.map((c) => c[2])) < -0.05) continue; if (Math.min(...v) < HALF - 0.005 && Math.max(...v) > -HALF + 0.005) bad.push(`${name}: ${Math.min(...v.map(Math.abs)).toFixed(2)} m from the middle, ${q[0][0].toFixed(0)} m out`); } }
  return bad;
}
// every drop's whole way, checked at eleven places
function drops(jets, by = 0) {
  const bad = []; for (const [name, j] of Object.entries(jets)) for (let i = 0; i < j.count; i++) { const g = j.go.subarray(3 * i, 3 * i + 3), f = j.from.subarray(3 * i, 3 * i + 3), T = 2 * g[1] / P.G; for (let k = 0; k <= 10; k++) { const t = T * k / 10, [d, v] = own(f[0] + g[0] * t, f[2] + g[2] * t); if (d > N.DRIVE.from && Math.abs(v) - by < N.DRIVE.fountain.half) { bad.push(`${name}: a drop ${Math.abs(v).toFixed(2)} m from the middle`); break; } } }
  return bad;
}
// the drive and the circle are one level where they cross, over the whole width of both
function crossing(raise = 0) {
  const a = N.ROADS.find((r) => r.name === 'the drive'), b = N.ROADS.find((r) => r.name === 'round the fountain'), A = layLine(a, { land }), B = layLine(b, { land }), bad = [];
  for (let k = 0; k < 720; k++) { const s = B.length * k / 720; for (const v of [-4.9, 0, 4.9]) { const [x, , z] = B.point(s, 0, v, 0, 'level'), [d, c] = own(x, z); if (Math.abs(c) > HALF) continue; const step = Math.abs(B.height(s, v) + raise - A.height(d - N.DRIVE.from, c)); if (step > 0.03) bad.push(`${d.toFixed(0)} m out: a step of ${step.toFixed(3)} m`); } }
  return bad;
}
// the water stays on the loop's road until it is in the pool
const held = (flow) => points(flow).filter((p) => p[1] > M.LEVEL.water && !(L.offRoad(p) <= 0.2)).map((p) => `${L.offRoad(p).toFixed(2)} m off the road at ${p[1].toFixed(1)} m`);
// the foam where that water lands lies by the landing: inside the loop, low over the pool, and no nearer the drive than the pool's own edge
const foamed = (foam) => points(foam).map((p) => [p[1], Math.abs(own(p[0], p[2])[1])]).filter(([y, v]) => y > M.LEVEL.water + 2.6 || y < M.LEVEL.water - 0.2 || v > M.RING.r || v < N.DRIVE.fountain.half).map(([y, v]) => `foam ${y.toFixed(1)} m up, ${v.toFixed(1)} m from the middle`);
const CEILING = { near: 60000, far: 6000 }, dear = (a) => ['near', 'far'].filter((k) => triangles(a[k]) > CEILING[k]).map((k) => `${k}: ${triangles(a[k])} triangles`);

test('the drive runs clear through the fountain, near and far', () => assert.deepEqual(drive(made), []));
test('the foam at the loop\'s feet lies low by where the water lands, near and far', () => assert.deepEqual([...foamed(made.near.foam), ...foamed(made.far.foam)], []));
test('foam lifted three metres over its place is named', () => assert.match(foamed({ position: made.near.foam.position.map((x, i) => (i % 3 === 1 ? x + 3 : x)) })[0] || '', /m up/));
test('a pool drawn to the older half width stands on the drive, and is named', () => assert.match(drive(L.ringArrays({ land, half: 5.9 }))[0] || '', /m from the middle/));
test('no drop falls on the drive or its pool walls', () => assert.deepEqual(drops(made.near.jets), []));
test('jets that throw further in are named', () => { const j = P.PLAN.arcs, was = j.in; try { j.in = 8; assert.match(drops({ ring: J.dropsOf(J.jetsOf('ring')) })[0] || '', /a drop/); } finally { j.in = was; } });
test('a car crosses from the circle to the drive without a step', () => assert.deepEqual(crossing(), []));
test('a circle laid 4 cm higher is named', () => assert.match(crossing(0.04)[0] || '', /a step/));
test('the water on the loop never leaves its road before the pool, near and far', () => { for (const a of [made.near, made.far]) assert.deepEqual(held(a.flow), []); });
test('one row of that water dropped a metre is named', () => { const flow = { ...made.near.flow, position: made.near.flow.position.slice() }; for (let k = 0; k < 19; k++) flow.position[3 * (19 * 40 + k) + 1] -= 1; assert.ok(held(flow).length > 0); });
test('the water reaches from the top of the loop into the pool on both sides', () => { for (const s of [-1, 1]) { const y = points(made.near.flow).filter(([x, , z]) => s * own(x, z)[1] >= -1e-3).map((p) => p[1]); assert.ok(Math.max(...y) > M.RING.up + M.RING.r - 0.2 && Math.min(...y) < M.LEVEL.water); } });
test('it is no dearer than its ceiling, round the largest hub too', () => { assert.deepEqual(dear(made), []); assert.deepEqual(dear(L.ringArrays({ land, hubEdge: 98.5 })), []); });
test('twice the drops are over the ceiling', () => { const jets = Object.fromEntries(Object.entries(made.near.jets).map(([k, j]) => [k, { ...j, count: 2 * j.count }])); assert.match(dear({ ...made, near: { ...made.near, jets } })[0] || '', /near/); });
const floating = (raise = 0) => [made.near.stone].flatMap((m) => { const low = new Map(); points(m).forEach(([x, y0, z]) => { const y = y0 + raise; const k = `${x.toFixed(1)},${z.toFixed(1)}`; if (!low.has(k) || low.get(k)[1] > y) low.set(k, [x, y, z]); });
  return [...low.values()].filter(([x, y, z]) => { const [d, v] = own(x, z), a = Math.abs(v), q = P.PLAN.long; return (Math.abs(a - q.v0 + q.wall) < 1e-3 || Math.abs(a - q.v1 - q.wall) < 1e-3) && d > q.from + 0.05 && d < q.to - 0.05 && y > land.at(x, z); }); });
test('the long pools\' walls go into the ground they stand on', () => assert.deepEqual(floating(), []));
test('walls that end half a metre higher are named', () => assert.ok(floating(0.5).length > 0));
test('the hub\'s pool keeps off a larger hub and leaves the gate open', () => { for (const edge of [0, 56.2, 63.2, 98.5]) { const f = P.footOf(edge); assert.ok(f.r0 - f.wall >= edge + 4 - 1e-9 || edge < 57); assert.ok(f.r0 * Math.sin(f.gap) - f.wall > HALF + 0.4 + 1); } });
test('the three cars have air: beside them, to one another and over the drive', () => { const size = { long: 5.6, wide: 2.36, high: 1.27, base: 3.2, under: 0.12 }, r = L.CARS.map((c) => L.carRoom(c, size)); for (const q of r) { assert.ok(q.beside > 1); assert.ok(q.lowest > HEAD + 4); } assert.ok(Math.PI / 2 - 0.34 - r[0].arc / 2 - r[1].arc / 2 > 0.1); });

// ---- the three cars that stand in it (cars_find.js, cars_plain.js, cars_cut.js, cars.js). No test reads an installed car: our plain one stands for them ----
const C = require('../home/world/roadside/ring/cars.js'), { findCars } = require('../home/world/roadside/ring/cars_find.js'), { plainCar } = require('../home/world/roadside/ring/cars_plain.js'), { cutCar, stoneOf } = require('../home/world/roadside/ring/cars_cut.js');
const asShape = (name) => { const a = plainCar().near; return { corners: null, groups: [{ name, shader: '', blend: false, positions: a.position, normals: a.normal, indices: a.index, parts: [{ name: 'body', path: '/car', i0: 0, ni: a.index.length }] }] }; };
const kindsIn = (a) => [...new Set(Array.from({ length: a.index.length }, (_, i) => a.extra[2 * a.index[i]]))];
test('our plain car stands in all three places clear of the road, the kerbs, the drive and the next car', () => assert.deepEqual(C.carFaults(L.CARS.map((spot) => C.placeCar(spot, plainCar()).room)), []));
test('a car whose tyres hang in the air is named', () => { const { room } = C.placeCar(L.CARS[1], plainCar()); assert.match(C.carFaults([{ ...room, tyres: [0, 0, 0.2, 0] }])[0] || '', /^typea: air under a tyre, 0.20 m/); });
test('all four tyres of a placed car touch the road', () => { for (const spot of L.CARS) { const { tyres } = C.placeCar(spot, plainCar()).room; assert.equal(tyres.length, 4); for (const air of tyres) assert.ok(Math.abs(air) < 0.005, `${spot.name}: ${air}`); } });
test('straight, nose or tail would stand in the road; laid along it no point does', () => { const p = C.placeCar(L.CARS[0], plainCar()), out = (A) => { let m = 0; for (let i = 0; i < A.length; i += 3) { const [, v] = own(A[i], A[i + 2]); m = Math.max(m, Math.hypot(v, A[i + 1] - M.RING.up)); } return m; }; assert.ok(out(p.rigid) > M.RING.r + 0.2, `${out(p.rigid)}`); assert.ok(out(p.near.position) < M.RING.r + 1e-3, `${out(p.near.position)}`); });
test('a car is one shape from any distance', () => { const p = C.placeCar(L.CARS[0], plainCar()); assert.equal(p.far, p.near); assert.equal(p.near.index.length, plainCar().near.index.length); });
test('three cars at their most stay under the ceiling', () => assert.ok(3 * C.MOST <= 36000));
test('a car is cut to the count it is given', () => { const c = cutCar(asShape('paint'), { key: null, kinds: M.KIND, tris: 300 }); assert.ok(c.near.index.length / 3 <= 300 && c.near.index.length / 3 > 100, `near ${c.near.index.length / 3}`); });
test('a cut car is in the stone its own name for the paint asks for', () => assert.deepEqual(kindsIn(cutCar(asShape('Some_BodyPaint'), { key: 'typea', kinds: M.KIND, tris: 400 }).near), [M.KIND.blue]));
test('a part named as a shadow is left out, and a car with nothing left is refused', () => { const s = asShape('paint'); s.groups[0].parts[0].name = 'body_shadow'; assert.throws(() => cutCar(s, { kinds: M.KIND }), /nothing of this car is left/); });
test('the blue car is blue by either name its maker has given its paint', () => { for (const name of ['Placeholder_BodyPaint', 'Body_One']) assert.equal(stoneOf('typea', { name }), 'blue'); assert.equal(stoneOf('typea', { name: 'Metal_Accent' }), 'cut'); assert.equal(stoneOf('typea', { name: 'MetalDark' }), 'black'); });
test('glass and tyres are black on every car, whatever its paint', () => { assert.equal(stoneOf('grx', { name: 'Gold' }), 'gold'); assert.equal(stoneOf('mach6', { name: 'lamp', blend: true }), 'black'); assert.equal(stoneOf('typea', { name: 'rubber', shader: 'ksTyres' }), 'black'); assert.equal(stoneOf(null, { name: 'anything' }), 'white'); });
test('the finder takes a folder that ends in the name before a shown name, and says when two fit', () => { const f = findCars([{ id: 'zz', name: 'GRX' }, { id: 'x_t180_grx', name: 'A' }, { id: 'y_t180_mach6', name: 'B' }]); assert.deepEqual(f.grx, { id: 'x_t180_grx', by: 'folder' }); assert.equal(f.mach6.id, 'y_t180_mach6'); assert.equal(f.typea, null); assert.match(f.log.join('\n'), /grx: chose x_t180_grx by folder, 2 matched/); });
test('with no car installed every place is empty, and an active version alone is never taken for two', () => { const none = findCars([]); assert.deepEqual([none.mach6, none.typea, none.grx], [null, null, null]); const one = findCars([{ id: 'a_t180_typea', name: 'Type A', active: { id: 'a_t180_typea_active', name: 'Type A' } }]); assert.equal(one.typea.id, 'a_t180_typea'); assert.equal(one.grx, null); });
