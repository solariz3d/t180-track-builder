// app/test/kit-wind.test.js: the one wind that moves what grows (app/home/world/kit/wind.js). node --test app/test/kit-wind.test.js
const test = require('node:test');
const assert = require('node:assert');
const load = () => import('../home/world/kit/wind.js');

test('a gust is between a lull and its full strength everywhere, and comes near both', async () => {
  const { gustOf } = await load(); let lo = 1, hi = 0;
  for (let i = 0; i < 40000; i++) { const g = gustOf((i * 37) % 900 - 450, (i * 91) % 1100 - 550, i * 0.7, [0.6, -0.8]); lo = Math.min(lo, g); hi = Math.max(hi, g); }
  assert.ok(lo >= -1e-9 && hi <= 1 + 1e-9, `${lo} to ${hi}`); assert.ok(lo < 0.1 && hi > 0.9, `${lo} to ${hi}`);
});

test('a gust goes over the land downwind at the wind\'s own pace', async () => {
  const { gustOf, PACE } = await load(), dir = [0.6, -0.8];
  for (const [x, z, t] of [[0, 0, 0], [40, -12, 77], [-300, 210, 3600]]) assert.ok(Math.abs(gustOf(x, z, t, dir) - gustOf(x + dir[0] * PACE * 5, z + dir[1] * PACE * 5, t + 5, dir)) < 1e-6);
});

test('calm still stirs, and more wind moves more', async () => {
  const { strengthOf, CALM } = await load(); assert.equal(strengthOf(0), CALM); assert.ok(CALM > 0);
  for (let v = 0; v < 35; v++) assert.ok(strengthOf(v + 1) > strengthOf(v)); assert.equal(strengthOf(90), strengthOf(35));
});

test('a north wind goes south and an east wind goes west, by the world\'s own compass', async () => {
  const { turnOf } = await load(), near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${a} is not ${b}`));
  near(turnOf(0), [0, -1]); near(turnOf(90), [1, 0]);   // north is +z, west is +x
});

test('a new bearing waits until the wind has lain down', async () => {
  const W = await load(); W.blow({ min: 15, max: 25, from: 0 }); W.settle(); const was = W.now().dir; W.blow({ min: 15, max: 25, from: 180 }); let turnedAt = null, top = 0;
  for (let i = 0; i < 1800; i++) { const before = W.now(); W.step(1 / 60); const after = W.now(); if (turnedAt === null && Math.abs(after.dir[1] - was[1]) > 1e-3) { turnedAt = before.high; } if (turnedAt !== null) top = Math.max(top, after.high); }
  assert.ok(turnedAt !== null && turnedAt < 0.03, `it turned while it blew at ${turnedAt}`); assert.ok(Math.abs(top - W.strengthOf(25) * 1.25) < 1e-3, 'and then it comes back whole');
});

test('a wind that is not a number is refused', async () => { const { blow } = await load(); assert.throws(() => blow({ min: 3, max: NaN, from: 0 }), /max/); });

test('what stands near an eye is moved, what stands far off is held, and a long lens reaches farther', async () => {
  const { blows } = await load(), at = (z, slope) => ({ matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 2, z, 1] }, projectionMatrix: { elements: [1, 0, 0, 0, 0, slope, 0, 0] } }), moves = blows(() => [-3, 0, 0, 1, 3, 4, 0, 1]);
  assert.equal(moves(at(20, 2)), true); assert.equal(moves(at(300, 2)), false); assert.equal(moves(at(300, 12)), true);
  assert.equal(blows(() => [0, 0, 0, 1], { far: 34 })(at(60, 12)), false, 'and not past where a still shape takes over'); assert.equal(blows(() => [])(at(0, 2)), false);
});

test('every leaf and every limb of the hub knows the plant it grows on', async () => {
  const { grower, place } = await import('../home/world/hub/garden_leaf.js'), G = grower(3), M = place(0.7, 20, 1); G.into('a');
  G.tree(M, G.V3(0, 0, 0), { h: 5, spread: 1.5, girth: 0.1, limbs: 4, leaves: 60, size: 0.2 }); const tree = G.groups.get('a').length; G.grass(M, G.V3(1, 0, 0), 5); G.strand(M, [G.V3(0, 2, 0), G.V3(0, 0, 0)], 0, 0.1, 0.1);
  const rows = G.groups.get('a'); assert.ok(rows.every((l) => Array.isArray(l[14]) && l[14].length === 4 && l[14].every(Number.isFinite)));
  assert.ok(rows.slice(0, tree).every((l) => l[14] === G.wood[0].root) && G.wood.every((w) => w.root === G.wood[0].root), 'a tree\'s leaves and wood have one root, or they would part'); assert.ok(rows.at(-1)[14][3] < 0, 'a vine hangs');
});
