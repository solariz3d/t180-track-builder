// roadside-stop.test.js: node --test app/test/roadside-stop.test.js
// A PLACE TO STOP ON A ROAD THAT GOES ON (app/home/world/roadside/rough.js): a made-up road with a deep fall on its left from end to end, and one place to stop halfway. Read from the
// places that are handed on: rails, rows of blocks and rock left standing are its guards.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { layLine } = require('../home/world/roadside/lay.js'), { places } = require('../home/world/roadside/place.js');

const LONG = 800, STOP = [380, 450];   // m
function laid(turnAt) {
  const p = Array.from({ length: LONG / 4 + 1 }, (_, i) => [4 * i, 0]), y = p.map(() => 40), road = { name: 'along a drop', kind: 'paved', w: 8.6, wall: true, rough: true, p, y, turn: p.map(([x]) => turnAt(x)) };
  const land = { at: (x, z) => 39.85 - 1.5 * Math.max(0, z - 7), normalAt: () => [0, 1, 0] }, line = layLine(road, { land, roads: [road], bridges: [], river: null }), got = places(line), side = line.point(400, 1, 0)[2] > 0 ? 1 : -1;
  // the share of a stretch that has a guard on the side of the drop
  const share = (a, b) => { const all = [...got.rails, ...got.lips, ...got.rows].filter((r) => r.side === side); let n = 0; for (let s = a; s < b; s++) if (all.some((r) => s >= r.from && s <= r.to)) n++; return n / (b - a); };
  return { stop: got.stop, side, share };
}
const road = laid((x) => (x >= STOP[0] && x <= STOP[1] ? 2 : 0));

test('the place to stop is found, on the side of the drop', () => { assert.ok(road.stop); assert.equal(road.stop.side, road.side); assert.ok(Math.abs(road.stop.from - STOP[0]) < 6 && Math.abs(road.stop.to - STOP[1]) < 6, JSON.stringify(road.stop)); });
test('the drop is guarded up to the place to stop', () => { assert.ok(road.share(20, STOP[0] - 5) > 0.95, `${road.share(20, STOP[0] - 5)}`); });
test('and it is guarded again all the way on from it', () => { assert.ok(road.share(STOP[1] + 5, LONG - 20) > 0.95, `${road.share(STOP[1] + 5, LONG - 20)}`); });
