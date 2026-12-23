// hub-water.test.js: node --test app/test/hub-water.test.js. Where the dam's channels run and where the farms' walls stand (app/home/world/areas/dam/channels.js,
// farms/lines.js), read against the baked ground. How the dam, the aqueduct and the farms look is seen in stills.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const P = require('../home/world/areas/plan.js'), L = require('../home/world/outside/land.js'), C = require('../home/world/areas/dam/channels.js'), F = require('../home/world/areas/farms/lines.js');
const file = fs.readFileSync(path.join(__dirname, '../home/world/outside/land.bin')), land = L.parseLand(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
const own = (p) => (x, z) => land.at(...P.toWorld(p, x, z)) - p.y, dam = P.AREAS.dam, farms = P.AREAS.farms, T = farms.terraces;

test('the high channels fall all the way, clear of the ground, and end over the top step', () => {
  const g = own(dam); for (const { side, path: p } of C.highChannels({ ground: g, y0: 54.4, from: 188 })) {
    for (let i = 1; i < p.length; i++) assert.ok(p[i][1] <= p[i - 1][1]); for (const [x, y, z] of p.slice(1, -3)) assert.ok(y - g(x, z) > 2, `${(y - g(x, z)).toFixed(1)} m at ${x.toFixed(0)}, ${z}`);
    const [x, y, z] = p[p.length - 1], top = land.at(...P.toWorld(farms, side * Math.abs(x), z - C.TO_FARMS)); assert.ok(y + dam.y > top, `${(y + dam.y).toFixed(1)} m over ${top.toFixed(1)}`); }
});

test('the farms\' centre is as far down the canyon from the dam as the channels take it to be', () => { const [x, z] = P.toLocal(dam, farms.x, farms.z); assert.ok(Math.abs(x) < 0.5 && Math.abs(z - C.TO_FARMS) < 0.5); });

const lines = F.stepLines({ T, ground: own(farms) });
test('every step has a wall the whole length, each farther out than the last, with a field between', () => {
  for (const side of lines.x) { assert.equal(side.length, T.steps); for (let n = 0; n < T.steps; n++) for (let k = 0; k < lines.zs.length; k++) { assert.ok(Number.isFinite(side[n][k])); if (n) assert.ok(side[n][k] - side[n - 1][k] > 9, `step ${n} at ${lines.zs[k]}: ${(side[n][k] - side[n - 1][k]).toFixed(1)} m`); } }
});

test('each wall stands on the field before it, at the foot of the cut', () => {
  const g = own(farms); let bad = 0, all = 0; lines.x.forEach((side, s) => side.forEach((row, n) => row.forEach((x, k) => { all++; const y = g((s ? 1 : -1) * (x - 1), lines.zs[k]) - F.axis(lines.zs[k]) - T.rise * n; if (Math.abs(y) > 1.2) bad++; }))); assert.ok(bad / all < 0.04, `${bad} of ${all} feet off the ground`);
});

test('ground without the terraces is refused, not built on', () => { assert.throws(() => F.stepLines({ T, ground: () => 0 }), /no edge anywhere/); });

test('plots fill a step from end to end without overlapping, whatever the seed', () => {
  for (const seed of [1, 2, 3]) { let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, p = F.plots(rnd, -100, 100); for (let i = 1; i < p.length; i++) assert.ok(p[i].z0 > p[i - 1].z1); assert.ok(p[0].z0 < -98 && p[p.length - 1].z1 > 85); assert.ok(p.every((q) => F.CROPS.includes(q.crop))); }
});

test('the land stays under the beds between the walls, and is up behind them', () => {
  const g = own(farms); lines.x.forEach((side, s) => side.forEach((row, n) => { let through = 0, hollow = 0; row.forEach((x, k) => { const b = F.axis(lines.zs[k]) + T.rise * n, at = (d) => g((s ? 1 : -1) * (x + d), lines.zs[k]) - b; if (Math.max(at(0.8), at(1.8), at(2.8)) > 2.3) through++; if (at(F.BED + F.BACK) < T.rise - 0.5) hollow++; });
    assert.ok(through <= 1 && hollow <= 1, `side ${s} step ${n}: through ${through}, hollow ${hollow} of ${row.length}`); }));
});

test('a sheet is drawn from the side its normal points to, flipped or not', () => {
  const { Mesher } = require('../home/world/areas/aqueduct/mesh.js'); for (const flip of [false, true]) { const m = new Mesher(); m.sheet('concrete', 1, 1, (i, j) => ({ p: [0, j, i] }), flip); const s = m.set('concrete'), at = (k) => s.p.slice(k * 3, k * 3 + 3), [a, b, c] = s.ix.slice(0, 3).map(at), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), nx = u[1] * w[2] - u[2] * w[1];
    assert.ok(nx * s.n[0] > 0); assert.equal(Math.sign(nx), flip ? 1 : -1); }   // along +z and up: it looks to -x, and to +x when flipped. The farms' +x flank looks to -x, unflipped
});

test('nothing of the aqueduct stands between the hub and the dam', () => {
  const { AQUEDUCT } = require('../home/world/areas/links.js'), half = Math.atan2(dam.footprint.w / 2, dam.dist) * 180 / Math.PI + 1; for (const [x, , z] of AQUEDUCT.p) { const r = Math.hypot(x, z); if (r > 700) continue; const off = Math.abs(Math.atan2(z, x) * 180 / Math.PI - dam.bearing), wide = Math.atan2(5, r) * 180 / Math.PI; assert.ok(off - wide > half, `${off.toFixed(1)} degrees off at ${r.toFixed(0)} m; ${(half + wide).toFixed(1)} needed`); }
});
