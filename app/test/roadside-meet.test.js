'use strict';
// The soft dark where the Ring's stones meet each other, the road and the water (home/world/roadside/ring/meet.js), read off the shapes themselves.
const { test } = require('node:test'), assert = require('node:assert/strict');
const T = require('../home/world/roadside/ring/meet.js'), L = require('../home/world/roadside/ring/loop.js'), M = require('../home/world/roadside/ring/marble.js'), P = require('../home/world/roadside/ring/pools.js'), C = require('../home/world/roadside/ring/cars.js'), { plainCar } = require('../home/world/roadside/ring/cars_plain.js');
const at = P.PLAN.at, place = T.solids(), wall = (y) => T.shareAt(place, [at + 20, y, 7], [0, 0, -1]);

test('a wall is darkest at the road and lightens all the way up', () => { const up = [0.03, 0.13, 0.37, 0.9].map(wall); assert.ok(up[0] < 0.35 && up[3] > 0.8, up.join()); assert.deepEqual([...up].sort((a, b) => a - b), up); });
test('stone with nothing near it keeps its whole sky', () => assert.ok(T.shareAt(place, [at, M.RING.up + M.RING.back, 0], [0, 1, 0]) > 0.99));
test('the loop is dark where it goes into its pool', () => { const v = Math.sqrt(M.RING.back ** 2 - (M.LEVEL.water - M.RING.up) ** 2); assert.ok(T.shareAt(place, [at, M.LEVEL.water, v], [0, (M.LEVEL.water - M.RING.up) / M.RING.back, v / M.RING.back]) < 0.4); });
test('a point under the ground is taken for one at its foot, and no share is a hole', () => { const s = T.shareAt(place, [at + 20, -3, 7], [0, 0, -1]); assert.ok(s > 0.1 && s < 0.4, String(s)); });
test('the water in the loop lies in a car\'s shade under it, and not three metres past it', () => { const f = M.frameOf(), car = C.placeCar(L.CARS[0], plainCar()).near, share = T.underCar(car, f), on = (s, d) => { const t = Math.PI / 2 + s / M.RING.r; return share(f.place([at + d, M.RING.up + M.RING.r * Math.sin(t), M.RING.r * Math.cos(t)]), 0); }; assert.ok(on(0, 0) < 0.6, String(on(0, 0))); assert.ok(on(14, 0) > 0.95); });
test('the walls have a row of points a hand over the road', () => { const S = M.newShape(); P.poolStone(S, {}); assert.ok(S.p.some(([d, y, v]) => Math.abs(v - 7) < 1e-6 && Math.abs(d - at) < 20 && y > 0.05 && y < 0.2)); });
