'use strict';
// The soft dark where the Ring's stones meet each other, the road and the water (home/world/roadside/ring/meet.js), read off the shapes themselves.
const { test } = require('node:test'), assert = require('node:assert/strict');
const T = require('../home/world/roadside/ring/meet.js'), L = require('../home/world/roadside/ring/loop.js'), M = require('../home/world/roadside/ring/marble.js'), P = require('../home/world/roadside/ring/pools.js'), C = require('../home/world/roadside/ring/cars.js'), { plainCar } = require('../home/world/roadside/ring/cars_plain.js');
const V = require('../home/world/roadside/ring/under.js');
const at = P.PLAN.at, place = T.solids(), wall = (y) => T.shareAt(place, [at + 20, y, 7], [0, 0, -1]);

test('a wall is darkest at the road and lightens all the way up', () => { const up = [0.03, 0.13, 0.37, 0.9].map(wall); assert.ok(up[0] < 0.35 && up[3] > 0.8, up.join()); assert.deepEqual([...up].sort((a, b) => a - b), up); });
test('stone with nothing near it keeps its whole sky', () => assert.ok(T.shareAt(place, [at, M.RING.up + M.RING.back, 0], [0, 1, 0]) > 0.99));
test('the loop is dark where it goes into its pool', () => { const v = Math.sqrt(M.RING.back ** 2 - (M.LEVEL.water - M.RING.up) ** 2); assert.ok(T.shareAt(place, [at, M.LEVEL.water, v], [0, (M.LEVEL.water - M.RING.up) / M.RING.back, v / M.RING.back]) < 0.4); });
test('a point under the ground is taken for one at its foot, and no share is a hole', () => { const s = T.shareAt(place, [at + 20, -3, 7], [0, 0, -1]); assert.ok(s > 0.1 && s < 0.4, String(s)); });
const shadeOf = (car) => { const steps = V.underCarSteps(car); let s; while (!(s = steps.next()).done); return s.value; }, top = C.placeCar(L.CARS[0], plainCar());
test('the road is darkest under a car and has all its light back some metres off', () => { const s = shadeOf(top.near), at = (x, d) => V.leftAt(s, Math.PI / 2 * M.RING.r + x, d); assert.ok(at(0, 0) < 0.15, String(at(0, 0))); assert.ok(at(14, 0) > 0.99, String(at(14, 0))); });
test('the dark touches every tyre of each of the three cars', () => { for (const spot of L.CARS) { const car = plainCar(), s = shadeOf(C.placeCar(spot, car).near); for (const [x, z] of car.wheels) { const d = x * spot.scale * spot.nose, a = Math.asin(z * spot.scale / M.RING.r) * spot.nose, left = V.leftAt(s, (spot.angle + a) * M.RING.r, d); assert.ok(left < 0.15, `${spot.name} ${x} ${z}: ${left}`); } } });
test('the dark has come to nothing where its picture of a car ends along the road', () => { const s = shadeOf(top.near); for (const r of [0, s.rows - 1]) for (let c = 0; c < s.cols; c++) assert.ok(s.left[r * s.cols + c] > 0.995, `${r} ${c}`); });
test('a car that is not on the loop\'s road is refused', () => assert.throws(() => shadeOf({ ...top.near, position: new Float32Array(top.near.position.length) }), /does not stand/));
test('the walls have a row of points a hand over the road', () => { const S = M.newShape(); P.poolStone(S, {}); assert.ok(S.p.some(([d, y, v]) => Math.abs(v - 7) < 1e-6 && Math.abs(d - at) < 20 && y > 0.05 && y < 0.2)); });
