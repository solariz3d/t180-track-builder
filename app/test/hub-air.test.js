// hub-air.test.js: node --test app/test/hub-air.test.js. The cells of lit air the hub's beams are read from (app/home/world/hub/sun_air.js): laid too small, a part of the room that the sun
// reaches would have no beam.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
globalThis.self = globalThis;
const load = async () => ({ A: await import('../home/world/hub/sun_air.js') });
const EDGE = 50, BAND = 57, HIGH = 7, LIGHTS = [[0, 1, 0], [0.4, 0.37, 0.84], [-0.9, 0.05, 0.43], [0.3, 0.9, -0.3], [-0.6, 0.18, -0.78]];

test('wherever in the room light comes from past the band, there is a cell for it', async () => { const { A } = await load(); let seen = 0;
  for (const l of LIGHTS) { const k = Math.hypot(...l), dir = { x: l[0] / k, y: l[1] / k, z: l[2] / k }, p = A.airPlan(dir, HIGH);
    for (let r = 0; r <= EDGE; r += 2) for (let a = 0; a < 6.28; a += 0.1) for (const y of [0, 3, HIGH]) { const c = [r * Math.cos(a) + p.lean[0] * (HIGH - y), r * Math.sin(a) + p.lean[1] * (HIGH - y)]; if (Math.hypot(...c) < BAND) continue; seen++;
      const u = -c[0] * p.toward[1] + c[1] * p.toward[0], v = c[0] * p.toward[0] + c[1] * p.toward[1], past = v - Math.sqrt(Math.max(0, BAND * BAND - u * u)); assert.ok(Math.abs(u) <= EDGE + 1e-6 && past >= -1e-6 && past <= p.far, `${l}: ${u}, ${past} of ${p.far}`); } }
  assert.ok(seen > 1000); });
test('the lean carries a place up along its own ray to the light', async () => { const { A } = await load(); for (const l of LIGHTS) { const k = Math.hypot(...l), p = A.airPlan({ x: l[0] / k, y: l[1] / k, z: l[2] / k }, HIGH);
  assert.ok(Math.abs(p.lean[0] * l[1] - l[0]) < 1e-9 && Math.abs(p.lean[1] * l[1] - l[2]) < 1e-9, `${l}`); assert.ok(Math.abs(Math.hypot(...p.toward) - 1) < 1e-9); } });
test('a room whose opening is wider than itself is refused', async () => { const { A } = await load(); assert.throws(() => A.makeSunAir({ shadow: {}, openR: 60, edge: 50, bandR: 57, height: 7 }), /opening/); });
