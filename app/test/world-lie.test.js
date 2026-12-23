// world-lie.test.js: node --test app/test/world-lie.test.js. WHAT IS LAID ON THE LAND LIES OVER IT: the places' shadows and lamplight, the ground dressed round a
// piece, the roads. Each is a sheet of its own, drawn with a depth offset. The offset fades close to the eye, so a sheet the land stands over is cut off there
// along a straight line that moves with the camera.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { openSolids } = require('./world-solids.test.js');
const SHEET = /kit-(shadow-on-land|lamps-on-land|apron-)/, ROAD_LIFT = 0.04;   // m: what roadLift gives a road close to the eye
let W, D, A; test.before(async () => { W = await openSolids(); D = await import('../home/world/outside/landdraw.js'); A = await import('../home/world/areas/links.js'); });

// the share of a shape's own points, 15 to a triangle, that the land covers by more than a millimetre. A triangle with a corner deep in the land
// has run into a rock face (a level yard at its foot), and in a room in the rock the floor is not the land's: neither counts
function covered(g, m, lift = 0) {
  const p = g.attributes.position, ix = g.index, P = [0, 1, 2].map(() => new W.THREE.Vector3()), N = 5; let all = 0, under = 0, worst = 0;
  for (let t = 0; t < ix.count; t += 3) { P.forEach((v, k) => { v.fromBufferAttribute(p, ix.getX(t + k)); if (m) v.applyMatrix4(m); }); if (P.some((v) => W.land.at(v.x, v.z) - v.y > 0.3)) continue;
    for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) { const u = (i + 1 / 3) / N, v = (j + 1 / 3) / N, w = 1 - u - v, at = (k) => P[0][k] * w + P[1][k] * u + P[2][k] * v, x = at('x'), z = at('z'), y = W.land.at(x, z); if (W.land.floorAt(x, z) !== y) continue; all++; const d = y - at('y') - lift; if (d > 0.001) { under++; worst = Math.max(worst, d); } } }
  return { share: under / all, worst };
}

for (const name of ['dam', 'farms', 'nuclear', 'lines', 'base', 'grandstand', 'solarfarm', 'solartower']) test(`the light and shade laid round the ${name} are nowhere under the land`, async () => {
  const sheets = (await W.area(name)).filter((q) => SHEET.test(q.what)); assert.ok(sheets.length, 'no sheet found: has its name changed?');
  for (const q of sheets) { const { share, worst } = covered(q.g, q.m); assert.ok(share < 0.002, `${q.what}: ${(100 * share).toFixed(1)} % of it is under the land, by up to ${(1000 * worst).toFixed(0)} mm`); }
});

test('no road goes under the land between its own points', () => {
  const roads = D.drawRoads({ land: W.land, roads: A.ROADS, mat: null }).children; assert.ok(roads.length);
  for (const o of roads) { const { share, worst } = covered(o.geometry, null, ROAD_LIFT); assert.ok(share < 0.002, `${o.name}: ${(100 * share).toFixed(1)} % of it is under the land, by up to ${(1000 * worst).toFixed(0)} mm`); }
});
