// world-idleclear-hub.test.js: node --test app/test/world-idleclear-hub.test.js. No idle camera in or near the hub inside a wall, a
// leaf, a lamp or a car, through its whole move, against the real triangles of the building (world-solids.test.js builds it with its own builders), for small rooms and
// large, every bay chosen, and a sun or a moon on any side. The land and the areas: world-idleclear-land.test.js. The table and the car shots: world-idleshots.test.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { openSolids } = require('./world-solids.test.js');
const { poseOf, measuresOf } = require('../home/world/idleplace.js');
const T = require('../home/world/idleshots.js');

let W, hubSizes, frameAt, toWorld; const CLEAR = 0.3, THICK = 4;   // m of air round a camera; m: the hub's concrete is nowhere thicker, so a camera that meets something nearer than this nearly every way it looks stands in it
test.before(async () => { W = await openSolids(); ({ hubSizes } = await import('../home/world/hub/sizes.js')); ({ frameAt, toWorld } = await import('../home/world/ringlayout.js')); });
const infoOf = (S, trees) => ({ rr: S.rr, edge: S.edge, gate: S.gate.a, back: S.back.a, gapStep: S.lower.step, trees, cols: S.ribs.filter((r) => r.on.length).map((r) => r.a), ramp: { rc: S.spiral.rc, rout: S.spiral.r1, a0: S.spiral.a0, rise: S.deckY } });
const uses = (s, ref) => [...s.cam, ...s.look].some((p) => p[0] === ref), SUNS = Array.from({ length: 24 }, (_, i) => i * Math.PI / 12 - Math.PI), NOON = -Math.PI / 2;
// the camera's places through a move, no two further apart than the air it is owed; every way the shot can stand: from each bay, for a sun on any side
const pathOf = (s, ctx, m) => { const a = poseOf(s, 0, ctx, m).pos, b = poseOf(s, 0.5, ctx, m).pos, c = poseOf(s, 1, ctx, m).pos, L = Math.hypot(...a.map((x, i) => x - b[i])) + Math.hypot(...b.map((x, i) => x - c[i])), n = Math.max(4, Math.ceil(L / (1.6 * CLEAR))); return Array.from({ length: n + 1 }, (_, k) => poseOf(s, k / n, ctx, m)); };
const waysOf = (s, S) => { const bays = uses(s, 'bay') || uses(s, 'across') || uses(s, 'col') ? S.bays : [S.bays[0]], suns = uses(s, 'sun') ? SUNS : [NOON]; return bays.flatMap((bay) => suns.map((sun) => ({ bay, sun }))); };
const said = (list) => assert.deepEqual([...new Set(list)].slice(0, 20), []);

for (const n of [1, 2, 7, 14, 24]) test(`no camera in the hub comes within ${CLEAR} m of its concrete, its roof, its roads or a leaf, a bay's mast or lamps, or a car that turns (${n} cars, every bay, a sun on any side)`, async () => {
  const S = hubSizes(n), solid = await W.hub(n), m = measuresOf(infoOf(S, solid.trees)), bad = [], pts = [], who = [], mast = (a, s) => { const k = Math.hypot(1.05, 1.45), c = [-1.05 / k, -1.45 / k]; return toWorld(frameAt(a, n, S.rr), [6.2 * c[0] - s * c[1], 0, 6.2 * c[1] + s * c[0]]); };
  const masts = S.bays.flatMap((a) => [-5.2, 5.2].map((s) => mast(a, s)));
  for (const s of T.SHOTS.filter((q) => q.family !== 'car' && !(q.least > n))) for (const ctx of waysOf(s, S)) for (const { pos } of pathOf(s, ctx, m)) { const r = Math.hypot(pos[0], pos[2]); if (r > S.lower.r1 + 60) continue; pts.push(pos); who.push(s.name);
    if (pos[1] < S.deckY - 0.5) { for (const a of S.bays) { const d = Math.hypot(pos[0] - S.rr * Math.cos(a), pos[2] - S.rr * Math.sin(a)); if (pos[1] < 2 && d < 3.4 + CLEAR) bad.push(`${s.name}: ${d.toFixed(2)} m from the middle of a car that turns`); if (pos[1] > 3 && d < 3.8) bad.push(`${s.name}: among a bay's lamps`); }
      for (const q of masts) if (Math.hypot(pos[0] - q[0], pos[2] - q[2]) < 0.25 + CLEAR) bad.push(`${s.name}: against a bay's mast`); if (Math.hypot(r - S.rr, pos[1] - 3.9) < 0.1 + CLEAR) bad.push(`${s.name}: against the line of light`); } }
  assert.ok(pts.length > 100); W.nearest(solid, pts, CLEAR).forEach((q, i) => { if (q.d < CLEAR) bad.push(`${who[i]}: ${q.d.toFixed(2)} m from ${q.what}`); });
  const first = [...new Set(who)].map((w) => who.indexOf(w)); W.within(solid.filter((q) => !/leaves/.test(q.what)), first.map((i) => pts[i]), THICK).forEach((w, i) => { if (w) bad.push(`${who[first[i]]}: starts inside ${w}`); });
  said(bad);
});
