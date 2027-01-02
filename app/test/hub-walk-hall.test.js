// hub-walk-hall.test.js: node --test app/test/hub-walk-hall.test.js. The way on foot from a car of the hub over the bridge to the hall behind it, up to the stage, round it and home.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

test('he walks from a car over the bridge, round the stage and back to his car, and is never dropped, stopped or put back', async () => {
  const im = (f) => import(`../home/world/${f}`), [{ hubSizes }, F, H, { createWalker }, { protosPlan, place }, { stageSolids }, { poolSolids }] = await Promise.all(['hub/sizes.js', 'walk/feet.js', 'walk/hall.js', 'walk/walker.js', 'areas/protos/plan.js', 'areas/protos/stage_plan.js', 'roadside/ring/index.js'].map(im));
  for (const [N, cars] of [[14, 3], [15, 9], [42, 1]]) {
    const S = hubSizes(N), P = protosPlan({ edge: S.gate.r1, back: S.back.a, cars }), home = F.standAt(S, 0), what = `${N} cars, ${cars} in the hall`;
    const w = createWalker([...F.hubSolids(S), ...poolSolids(S.gate.r1), ...H.hallSolids(P, S), ...stageSolids(P)], { back: home, bound: H.boundsOf(F.BOUND, P) }); w.spawn(home);
    const a0 = Math.atan2(home.z, home.x), da = Math.atan2(Math.sin(P.a - a0), Math.cos(P.a - a0)), on = (x, z = 0) => place(P, x, z), round = (i) => on(8.6 * Math.cos(Math.PI + i * Math.PI / 6), 8.6 * Math.sin(Math.PI + i * Math.PI / 6));
    const out = [...Array.from({ length: 25 }, (_, i) => [S.loop.rc * Math.cos(a0 + da * i / 24), S.loop.rc * Math.sin(a0 + da * i / 24)]), on(S.edge - 2 - P.c), on(-P.floorR - 2), on(-8.6)], way = [...out, ...Array.from({ length: 11 }, (_, i) => round(i + 1)), ...[...out].reverse(), [home.x, home.z]];
    way.forEach(([x, z], k) => { for (let i = 0; ; i++) { const s = w.state(), d = Math.hypot(x - s.x, z - s.z); if (d < 0.5) break; assert.ok(i < 240 * 30, `${what}: stopped before point ${k}, ${Math.hypot(s.x, s.z).toFixed(1)} m out, ${s.y.toFixed(2)} high`);
      w.tick({ wx: (x - s.x) / d, wz: (z - s.z) / d, forward: true }); const e = w.state(); assert.ok(Math.hypot(e.x - s.x, e.z - s.z) < 1, `${what}: put back on the way to point ${k}`); if (k === 27) assert.ok(e.y > P.top - 0.01, `${what}: dropped to ${e.y.toFixed(2)} on the hall's floor`); } });
  }
});
