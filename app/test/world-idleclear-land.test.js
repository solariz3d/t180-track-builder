// world-idleclear-land.test.js: node --test app/test/world-idleclear-land.test.js. No idle camera out on the land inside a rock, a wall,
// a tree or the ground, through its whole move, against the real triangles of the nine areas (world-solids.js builds them with their own builders); the hub in clear
// sight behind every shot of the world; and each shot's `needs` the areas it shows near to. Inside the hub: world-idleclear-hub.test.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { openSolids } = require('./world-solids.js');
const { poseOf, measuresOf } = require('../home/world/idleplace.js');
const T = require('../home/world/idleshots.js');

let W, hubSizes, P; const CLEAR = 1;   // m of air round a camera
test.before(async () => { W = await openSolids(); ({ hubSizes } = await import('../home/world/hub/sizes.js')); P = await import('../home/world/areas/plan.js'); });
const infoOf = (S, trees) => ({ rr: S.rr, edge: S.edge, gate: S.gate.a, gapStep: S.lower.step, trees, cols: S.ribs.filter((r) => r.on.length).map((r) => r.a), ramp: { rc: S.spiral.rc, rout: S.spiral.r1, a0: S.spiral.a0, rise: S.deckY } });
const uses = (s, ref) => [...s.cam, ...s.look].some((p) => p[0] === ref), SUNS = Array.from({ length: 24 }, (_, i) => i * Math.PI / 12 - Math.PI), NOON = -Math.PI / 2;
// the camera's places through a move, no two further apart than the air it is owed; every way the shot can stand: from each bay, for a sun on any side
const pathOf = (s, ctx, m) => { const a = poseOf(s, 0, ctx, m).pos, b = poseOf(s, 0.5, ctx, m).pos, c = poseOf(s, 1, ctx, m).pos, L = Math.hypot(...a.map((x, i) => x - b[i])) + Math.hypot(...b.map((x, i) => x - c[i])), n = Math.max(4, Math.ceil(L / (1.6 * CLEAR))); return Array.from({ length: n + 1 }, (_, k) => poseOf(s, k / n, ctx, m)); };
const waysOf = (s, S) => { const bays = uses(s, 'bay') || uses(s, 'across') || uses(s, 'col') ? S.bays : [S.bays[0]], suns = uses(s, 'sun') ? SUNS : [NOON]; return bays.flatMap((bay) => suns.map((sun) => ({ bay, sun }))); };
const said = (list) => assert.deepEqual([...new Set(list)].slice(0, 20), []);

test('the check knows a wall from the air beside it: a camera put inside a thing of each area is found, one beside it is not', async () => {
  const at = (n, x, y, z) => { const [a, b] = P.toWorld(P.AREAS[n], x, z); return [a, P.AREAS[n].y + y, b]; };
  for (const [n, inside, beside] of [['dam', [0, 60, -58], [0, 60, -30]], ['solartower', [0, 60, 0], [40, 60, 0]], ['nuclear', [0, 20, 0], [0, 90, 0]], ['base', [-214, 8, -292], [-214, 90, -292]]]) { const a = await W.area(n); assert.ok(W.within(a, [at(n, ...inside)])[0], `${n}: a point in its concrete is taken for air`); assert.equal(W.within(a, [at(n, ...beside)])[0], null, `${n}: open air is taken for concrete`); }
  // and at the face of a thing in every area, whatever it is made of
  for (const n of W.names) { const a = await W.area(n), q = a.find((x) => x.g.attributes.position.count > 20 && x.r > 1), p = q.g.attributes.position, v = new W.THREE.Vector3().fromBufferAttribute(p, 0).applyMatrix4(q.m); assert.ok(W.nearest(a, [[v.x, v.y + 0.1, v.z]], 1)[0].d <= 0.1 + 1e-6, n); }
});

const outside = () => T.SHOTS.filter((s) => s.family === 'hub' || s.family === 'world'), fourteen = async () => { const S = hubSizes(14); return { S, m: measuresOf(infoOf(S, (await W.hub(14)).trees)) }; };
test('no camera out on the land comes within a metre of the ground, of a tree, a bush or a stone, or of anything that stands in an area, through its whole move', async () => {
  const { S, m } = await fourteen(), bad = [], wild = await W.wild(), all = []; assert.ok(wild.length > 30000, `${wild.length} plants and stones`);
  for (const s of outside()) for (const ctx of waysOf(s, S)) { const path = pathOf(s, ctx, m).map((p) => p.pos); for (const [x, y, z] of path) { const up = y - W.land.floorAt(x, z); if (up < 1) bad.push(`${s.name}: ${up.toFixed(1)} m over the ground`); if (up < 15) all.push([s.name, [x, y, z]]); }
    for (const n of W.names) { const a = await W.area(n), mine = a.filter((q) => path.some((p) => Math.hypot(p[0] - q.x, p[1] - q.y, p[2] - q.z) < q.r + 1)); if (!mine.length) continue;
      for (const q of W.nearest(mine, path, 1)) if (q.d < 1) bad.push(`${s.name}: ${q.d.toFixed(2)} m from ${q.what}`); const w = W.within(mine, [path[0]])[0]; if (w) bad.push(`${s.name}: starts inside ${w}`); } }
  W.nearest(wild, all.map((q) => q[1]), 1).forEach((q, i) => { if (q.d < 1) bad.push(`${all[i][0]}: ${q.d.toFixed(2)} m from ${q.what}`); });
  said(bad);
});

// where a point stands in a picture: [across, up], 1 at its edges; null behind the camera
const inPicture = (s, { pos, dir }, q) => { const h = Math.hypot(dir[0], dir[2]), r = [-dir[2] / h, 0, dir[0] / h], u = [-dir[1] * dir[0] / h, h, -dir[1] * dir[2] / h], v = q.map((x, i) => x - pos[i]), z = v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2]; return z <= 0 ? null : [(v[0] * r[0] + v[2] * r[2]) / z * s.lens / 18, (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / z * s.lens / 10.125]; };
const shows = (p) => !!p && Math.abs(p[0]) <= 1 && Math.abs(p[1]) <= 1;
const HUB = [0, 8, 0], hiddenBy = ([x, y, z]) => { const d = Math.hypot(x, z); for (let r = d - 4; r > 130; r -= 4) { const t = r / d; if (W.land.floorAt(x * t, z * t) > HUB[1] + (y - HUB[1]) * t) return r; } return 0; };
// a place the hub cannot be seen from, shown for itself
const ALONE = ['the craft in its cave'];
test('a shot of the hub from outside has the building in it, and a shot of the world has the hub\'s middle in it with no rock between, from the first frame to the last', async () => {
  const { S, m } = await fourteen(), bad = []; let n = 0;
  for (const s of outside()) { if (ALONE.includes(s.name)) continue; if (s.family === 'world') n++;
    for (const ctx of waysOf(s, S)) for (const k of [0, 0.5, 1]) { const pose = poseOf(s, k, ctx, m), rim = Array.from({ length: 24 }, (_, i) => [S.lower.r1 * Math.cos(i * Math.PI / 12), HUB[1], S.lower.r1 * Math.sin(i * Math.PI / 12)]);
      if (s.family === 'hub') { if (![HUB, ...rim].some((q) => shows(inPicture(s, pose, q)))) bad.push(`${s.name}: the hub is out of the picture at ${k}`); continue; }
      if (!shows(inPicture(s, pose, HUB))) bad.push(`${s.name}: the hub is out of the picture at ${k}`); const r = hiddenBy(pose.pos); if (r) bad.push(`${s.name}: the rock hides the hub at ${k}, ${Math.round(r)} m out from it`); } }
  assert.ok(n >= 18, `${n} shots of the world with the hub in them`); said(bad);
});

test('each shot needs the areas whose close version is in its picture, and no other', async () => {
  const { S, m } = await fourteen(), bad = [];
  for (const s of T.SHOTS) { if (s.family === 'car') { if (s.needs.length) bad.push(`${s.name}: a car needs no area`); continue; } const path = [0, 0.25, 0.5, 0.75, 1].map((k) => poseOf(s, k, { bay: S.bays[0], sun: NOON }, m)), want = [];
    for (const n of W.names) { const a = await W.area(n); if (path.some((p) => Math.hypot(...p.pos.map((x, i) => x - a.mid[i])) < a.swap && a.some((q) => shows(inPicture(s, p, [q.x, q.y, q.z]))))) want.push(n); }
    if (want.sort().join() !== [...s.needs].filter((x) => W.names.includes(x)).sort().join()) bad.push(`${s.name}: shows [${want}] near to, and names [${s.needs}]`); }
  said(bad);
});
