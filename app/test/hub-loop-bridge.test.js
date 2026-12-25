// hub-loop-bridge.test.js: node --test app/test/hub-loop-bridge.test.js
// THE SOUTH LOOP'S BRIDGE (app/home/world/areas/loop_bridge) stands by numbers written out in areas/plan.js: they are held here to the road they were read from
// (outside/network.js), and the roadside's own plain bridge is not built where it stands.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../home/world/areas/plan.js'), N = require('../home/world/outside/network.js'), { layLine } = require('../home/world/roadside/lay.js'), Bridge = require('../home/world/roadside/bridge.js'), Shade = require('../home/world/roadside/bridgeshade.js');
const { fallAt } = require('../home/world/outside/roadline.js'), Shape = require('../home/world/areas/loop_bridge/shape.js');

const NAME = 'the south loop', place = P.BESIDE.loop_bridge, road = N.ROADS.find((r) => r.name === NAME), crossing = N.BRIDGES.find((b) => b.road === NAME);
// the road at so many metres along: where it is, and the way it runs in degrees
const along = (s) => { const run = N.runs(road.p), i = run.findIndex((v) => v >= s), a = road.p[i - 1], b = road.p[i], t = (s - run[i - 1]) / (run[i] - run[i - 1]); return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, way: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI }; };
const middle = along((crossing.from + crossing.to) / 2);

test('the bridge stands in the middle of the road\'s crossing, at the deck\'s height', () => {
  assert.ok(Math.abs(place.x - middle.x) < 1 && Math.abs(place.z - middle.z) < 1, `${place.x}, ${place.z} for ${middle.x.toFixed(2)}, ${middle.z.toFixed(2)}`); assert.ok(Math.abs(place.y - crossing.deck) < 0.05, `${place.y} for ${crossing.deck.toFixed(3)}`);
});
test('its own +z lies along the road', () => { const [x, z] = P.toWorld(place, 0, 1), way = Math.atan2(z - place.z, x - place.x) * 180 / Math.PI; assert.ok(Math.abs(way - middle.way) < 1, `${way.toFixed(2)} for ${middle.way.toFixed(2)}`); });
test('the crossing is still in the network, and no plain bridge is built there; without `own` one is', () => {
  const land = require('./landfile.js').openedLand(), made = (b) => { const line = layLine(road, { land, bridges: [b] }); return [Bridge.make(line, null).strips.length, Shade.make(line, null, { land }).strips.length]; }, { own, ...plain } = crossing;
  assert.ok(own > 0); assert.deepEqual(made(crossing), [0, 0]); assert.ok(made(plain).every((n) => n > 0));
});
test('the crossing says how far the deck reaches each way, as the shape has it', () => { assert.equal(crossing.own, Shape.sizesOf(place).end); });
test('the level slab lies under the tar from end to end of the deck, at the tar\'s middle and at both its edges', () => {
  const run = N.runs(road.p), mid = (crossing.from + crossing.to) / 2, end = Shape.sizesOf(place).end, over = [];
  for (let s = mid - end; s <= mid + end; s += 2) { const i = run.findIndex((v) => v >= s), t = (s - run[i - 1]) / (run[i] - run[i - 1]), y = road.y[i - 1] + (road.y[i] - road.y[i - 1]) * t, lean = road.lean[i - 1] + (road.lean[i] - road.lean[i - 1]) * t;
    for (const v of [-Shape.TAR / 2, 0, Shape.TAR / 2]) over.push(y + fallAt(lean, v) - (place.y + Shape.SLAB_Y)); }
  assert.ok(Math.min(...over) > 0.05, `the tar ${Math.min(...over).toFixed(3)} m over the slab at its lowest`);
});
test('the bridge stands on a straight with no lean, so its level kerbs run beside the tar', () => {
  const run = N.runs(road.p), mid = (crossing.from + crossing.to) / 2, end = Shape.sizesOf(place).end; assert.ok(road.lean.every((l, i) => Math.abs(run[i] - mid) > end || l === 0));
});
