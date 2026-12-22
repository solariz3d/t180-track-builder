// hub-garden.test.js: node --test app/test/hub-garden.test.js. The green of the round hub (app/home/world/hub/garden_round.js), leaf by leaf: none reaches into a
// lane or stands between a bay's camera and its car, none floats, and the solid beds keep out of the lanes and the bays too.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const NS = [1, 7, 13, 14, 18], TAU = 2 * Math.PI, made = new Map();
let Z, A, L;
test.before(async () => { globalThis.self = globalThis; Z = await import('../home/world/hub/sizes.js'); A = await import('../home/world/hub/garden_round.js'); L = await import('../home/world/ringlayout.js'); });
const each = (f) => { for (const n of NS) { if (!made.has(n)) { const S = Z.hubSizes(n); made.set(n, [A.greenRound({ N: n }, S), S]); } f(...made.get(n), n); } };
const leaves = function* (g) { for (const [name, rows] of g.groups) for (const l of rows) { const t = Math.hypot(l[6], l[7], l[8]) || 1; yield [name, l[0], l[1], l[2]]; yield [name, l[0] + l[6] / t * l[10] * 0.8, l[1] + l[7] / t * l[10] * 0.8, l[2] + l[8] / t * l[10] * 0.8]; } };   // a leaf's foot and most of the way to its tip

// how deep the point is inside a lane a car drives (0: outside every one). A mirror's width in from the lane's edge counts as the lane
function inLane(S) {
  const P = S.spiral, lanes = [S.wayIn.path, S.gate.path, S.gate.wayOut].map((p, i) => ({ half: i ? S.gate.pathHalf : S.wayIn.half, pts: Z.laneAt(p, 0.5) })), top = 4.5;
  return (x, y, z) => { const r = Math.hypot(x, z);
    if (y > 0.05 && y < top) { if (r > S.loop.r0 && r < S.loop.r1) return 'the loop'; if (r < 135) for (const l of lanes) for (const p of l.pts) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < l.half ** 2 - 0.08) return 'the way in or the gate'; }
    if (Math.abs(r - P.rc) < P.width / 2 - 0.12) { const a = Z.wrap(Math.atan2(z, x) - P.a0), h = P.y(a * P.rc); if (y > h + 0.05 && y < h + top && !(h < 0.05 && y > S.ceil - 1)) return 'the spiral'; }
    if (y > S.deckY + 0.05 && y < S.deckY + top) { const d = Math.atan2(z, x) - P.landing.a, side = r * Math.cos(d) - P.rc, along = r * Math.sin(d); if (along > 0 && along < 14 && Math.abs(side) < P.width / 2 - 0.12) return 'the landing'; }
    return null; };
}

test('no leaf reaches into a lane', () => each((g, S, n) => { const at = inLane(S), bad = new Map(); for (const [name, x, y, z] of leaves(g)) { const w = at(x, y, z); if (w) { const k = `${name} in ${w}`; bad.set(k, (bad.get(k) || 0) + 1); } }
  assert.equal(bad.size, 0, `${n} cars: ${JSON.stringify([...bad])}`); }));

test('no leaf stands between a bay\'s camera and its car', () => each((g, S, n) => {
  const lines = S.bays.map((a) => { const f = L.frameAt(a, n, S.rr); return [L.toWorld(f, L.CAM_LOCAL), L.toWorld(f, L.TARGET_LOCAL)]; });
  let bad = 0; for (const [, x, y, z] of leaves(g)) { if (y > 3) continue; for (const [c, t] of lines) { const d = [t[0] - c[0], t[1] - c[1], t[2] - c[2]], l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, u = Math.max(0, Math.min(1, ((x - c[0]) * d[0] + (y - c[1]) * d[1] + (z - c[2]) * d[2]) / l2));
    if (Math.hypot(x - c[0] - u * d[0], y - c[1] - u * d[1], z - c[2] - u * d[2]) < 0.6 + 1.8 * u) bad++; } }
  assert.equal(bad, 0, `${n} cars: ${bad} leaves`); }));

test('a planter keeps out of the lanes, off the bays and off every column', () => each((g, S, n) => { const at = inLane(S);
  for (const q of g.planters) for (let i = -10; i <= 10; i++) for (const o of [-0.55, 0, 0.55]) { const a = q.a + i / 10 * q.hl / q.R, r = q.R + o, x = r * Math.cos(a), z = r * Math.sin(a);
    assert.equal(at(x, 0.4, z), null, `${n}: a planter`); for (const b of S.bays) assert.ok(Math.hypot(x - S.rr * Math.cos(b), z - S.rr * Math.sin(b)) > 4.85, `${n}: a planter on a bay's floor`);
    for (const c of S.columns) assert.ok(Math.hypot(x - c.x, z - c.z) > 0.5, `${n}: a planter in a column`); } }));

test('the well\'s bed stands clear of the spiral above it', () => each((g, S, n) => assert.ok(A.WELL.out < S.spiral.r0 - S.spiral.wallT - 0.5, `${n}`)));

test('both rings are green all the way round: no stretch of 9 m without a leaf', () => each((g, S, n) => { for (const [zone, R] of [['rim', S.lower.r1], ['ring', S.ring.r1]]) { const m = Math.floor(TAU * R / 9), seen = new Set();
  for (const [name, rows] of g.groups) if (name.startsWith(zone + '-')) for (const l of rows) seen.add(Math.floor(Z.wrap(Math.atan2(l[2], l[0])) / TAU * m)); assert.equal(seen.size, m, `${n}: ${zone} ${seen.size} of ${m}`); } }));

test('the green thins from the wall to the sand', () => each((g, S, n) => { const near = [0, 0, 0], R0 = S.lower.foot[1]; for (const [name, rows] of g.groups) if (name.startsWith('sand')) for (const l of rows) near[Math.min(2, Math.floor((Math.hypot(l[0], l[2]) - R0) / 9))]++;
  assert.ok(near[0] > 1.8 * near[1] && near[1] > near[2] && near[2] > 0, `${n}: ${near}`); }));

test('the same count of cars grows the same garden', () => { const a = A.greenRound({ N: 7 }, Z.hubSizes(7)), b = A.greenRound({ N: 7 }, Z.hubSizes(7)); assert.equal(a.count, b.count); assert.deepEqual([...a.groups.values()][3][10], [...b.groups.values()][3][10]); });

test('a bed the parts do not give is named', () => assert.throws(() => A.greenRound({ N: 7 }, Z.hubSizes(7), []), /ground/));
