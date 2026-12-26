// hub-well.test.js: node --test app/test/hub-well.test.js
// THE WELL'S SUMS (app/home/world/areas/well/): the pit is only ever dug, a car can get down into it, and its small roads lie where the large ones do.
const test = require('node:test');
const assert = require('node:assert/strict');
const { cut, along, IN, WALL, FLOOR, DOWN, UNDER, AT } = require('../home/world/areas/well/sums.js');
const { ribbons } = require('../home/world/areas/well/ribbons.js');
const { BESIDE } = require('../home/world/areas/plan.js');
const on = (way, a, b = 0) => [a * Math.cos(way) - b * Math.sin(way), a * Math.sin(way) + b * Math.cos(way)];

test('the pit is where the plan has it', () => assert.deepEqual([BESIDE.well.x, BESIDE.well.z], AT));
test('it only digs: nowhere is the ground higher than it was', () => { for (let x = -450; x <= 450; x += 7) for (let z = -450; z <= 450; z += 7) for (const h of [-20, 7, 60]) assert.ok(cut(x, z, h) <= h, `${x},${z}`); });
test('far from it the ground is as it was', () => assert.strictEqual(cut(300, 300, 7), 7));
test('all round the small desert runs a level way as wide as a car needs', () => { for (let a = 0; a < 360; a += 3) { const t = a * Math.PI / 180, at = (r) => [r * Math.cos(t), r * Math.sin(t)]; for (const r of [IN + 8.5, WALL - 0.2]) { const p = at(r); assert.strictEqual(cut(p[0], p[1], 7), FLOOR, `${a} deg at ${r} m`); } } });
test('the way down is no steeper than 8 in 100 and comes out on the valley\'s floor', () => { let was = FLOOR; for (let a = WALL; a <= 270; a++) { const p = on(DOWN.way, a), y = cut(p[0], p[1], 7); assert.ok(y - was <= DOWN.grade + 1e-9 && y >= was, `metre ${a}`); was = y; } assert.strictEqual(was, 7); });
test('under the small desert one can stand in the passage, all the way to the middle', () => { for (let a = 0; a <= UNDER.foot; a++) { const p = on(UNDER.way, a); assert.ok(FLOOR - 0.2 - UNDER.floor >= 2.2 && cut(p[0], p[1], 7) < UNDER.floor, `metre ${a}`); } assert.ok(along(UNDER.way, ...on(UNDER.way, 10, 3))[1] > 2.9); });

const road = (n, x = 0, paved = true) => ({ half: 4, paved, rows: Array.from({ length: n }, (_, i) => ({ x, y: 5 + i, z: i * 2.5, tx: 0, tz: 1 })) });
test('a small road runs down the middle of the large one, to its very end', () => { const { mid, side, index } = ribbons([road(6, 100)]), n = mid.length / 3; assert.deepEqual([...mid.slice(0, 3)], [100, 5, 0]); assert.deepEqual([...mid.slice(-3)], [100, 10, 12.5]); assert.deepEqual([...side.slice(0, 4)].map((v) => v + 0), [1, 0, 4, 1]); assert.ok(index.every((i) => i < n)); });
test('two roads are not joined by a ribbon of their own', () => assert.strictEqual(ribbons([road(5), road(5, 900)]).index.length, 2 * ribbons([road(5)]).index.length));
test('a road of packed earth is told from a paved one', () => assert.strictEqual(ribbons([road(4, 0, false)]).side[3], 0));

// ---- the land drawn small (app/home/world/outside/landsmall.js), on a land of two tiles, the one four times as fine as the other ----
const small = import('../home/world/outside/landsmall.js'), V = 129, hill = (x, z) => 40 + 30 * Math.sin(x / 90) * Math.cos(z / 70);
const tile = (x0, z0, step) => { const h = new Float32Array(V * V); for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) h[j * V + i] = hill(x0 + i * step, z0 + j * step); return { x0, z0, step, size: step * 128, h, cover: null, lo: 10, hi: 70 }; };
const land = { tiles: [tile(0, 0, 5), tile(640, 0, 1.25)], at: hill };
test('the small land\'s points are the large one\'s own, never made up', async () => { const { pick } = await small, t = land.tiles[1], p = pick(land, t, 16), n = 9 * 9; for (let i = 0; i < n; i++) assert.ok(Math.abs(p.position[3 * i + 1] - hill(t.x0 + p.position[3 * i], t.z0 + p.position[3 * i + 2])) < 1e-3); });
test('its skirt hangs under every edge', async () => { const { pick } = await small, p = pick(land, land.tiles[0], 4), n = 33 * 33; for (let i = n; i < p.position.length / 3; i++) assert.ok(p.position[3 * i + 1] < hill(p.position[3 * i], p.position[3 * i + 2])); });
test('no triangle names a point that is not there, and all of them face up', async () => { const { pick, trisOf } = await small, p = pick(land, land.tiles[0], 8).position, count = p.length / 3, flat = trisOf(16, false); assert.ok(trisOf(16).every((i) => i < count)); for (let q = 0; q < flat.length; q += 3) { const [a, b, c] = [flat[q], flat[q + 1], flat[q + 2]].map((i) => [p[3 * i], p[3 * i + 2]]); assert.ok((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0); } });
test('the nearer the eye the finer a tile, and never finer than it is', async () => { const { spaceFor } = await small; assert.deepEqual([0, 500, 900, 2000, 9000].map((d) => spaceFor(1.25, d)), [1.25, 2.5, 5, 10, 20]); assert.strictEqual(spaceFor(5, 0), 5); assert.strictEqual(spaceFor(20, 1e9), 20); });

// ---- what is built in it ----
test('steps and stair are ones a person climbs, and the stair ends at the hatch', async () => { const b = await import('../home/world/areas/well/built.js'); assert.ok(b.UP > 0.15 && b.UP < 0.21, `a step up of ${b.UP}`); assert.ok(b.TREAD > 0.26, `a tread of ${b.TREAD}`); assert.ok(Math.abs(b.UP * b.TURNS - (FLOOR - UNDER.floor)) < 1e-9); });
test('where the small desert ends its cut faces outward, from its ground to below its floor', async () => { const { edgeOf } = await small, e = edgeOf(land, 300, -60, 60), P = (i) => e.position.subarray(3 * i, 3 * i + 3); for (let i = 0; i <= 60; i++) { const [x, y, z] = P(2 * i); assert.ok(Math.abs(y - hill(x, z)) < 1e-3 && P(2 * i + 1)[1] === -60); }
  const [a, b, c] = e.index.slice(0, 3).map(P), u = [0, 1, 2].map((k) => b[k] - a[k]), v = [0, 1, 2].map((k) => c[k] - a[k]), nx = u[1] * v[2] - u[2] * v[1], nz = u[0] * v[1] - u[1] * v[0]; assert.ok(nx * a[0] + nz * a[2] > 0); });

// ---- the places in it (app/home/world/areas/well/places.js) ----
const placed = async () => { const T = await import('../vendor/three/build/three.webgpu.js'), { placesOf, twin } = await import('../home/world/areas/well/places.js'), box = new T.BoxGeometry(), mat = new T.MeshBasicMaterial(); const thing = (x, z, name = '') => { const g = new T.Group(), m = new T.Mesh(box, mat); m.name = name; m.position.set(0, 3, 0); g.position.set(x, 5, z); g.add(m); return { group: g }; }; return { T, placesOf, twin, thing, box, mat }; };
test('a place stands in the small desert where it stands in the large one, in the same shapes', async () => { const { T, placesOf, thing, box, mat } = await placed(), p = placesOf({ tower: thing(700, -300) }), eye = new T.Vector3(650, 10, -300); p.look(eye); let m = null; p.group.traverse((o) => { if (o.isMesh) m = o; }); const at = new T.Vector3().setFromMatrixPosition(m.matrixWorld); assert.deepEqual(at.toArray(), [700, 8, -300]); assert.ok(m.geometry === box && m.material === mat); });
test('one that lies past the small desert\'s edge is left out, and one far from the eye is not drawn', async () => { const { T, placesOf, thing } = await placed(), p = placesOf({ out: thing(6900, 0), far: thing(-6000, 0) }); for (let i = 0; i < 4; i++) p.look(new T.Vector3(3000, 5, 0)); assert.strictEqual(p.group.children.length, 1); assert.strictEqual(p.group.children[0].visible, false); });
test('what moves in the large one moves in the small one', async () => { const { T, placesOf, thing } = await placed(), r = thing(0, 500), bob = r.group.children[0]; bob.userData.swings = true; const p = placesOf({ bob: r }), eye = new T.Vector3(0, 5, 400); p.look(eye); bob.position.x = 9; p.look(eye); let m = null; p.group.traverse((o) => { if (o.isMesh) m = o; }); assert.strictEqual(new T.Vector3().setFromMatrixPosition(m.matrixWorld).x, 9); });
test('sand that is worked out from where it lies is not carried over', async () => { const { twin, thing } = await placed(); assert.strictEqual(twin(thing(0, 0, 'pendulum-sand').group), null); });

test('the small land\'s sheet hands the frame back by the time it has used, not for every tile, and is the same sheet either way', async () => {
  const { smallSheet } = await small, many = { tiles: Array.from({ length: 24 }, (_, i) => tile(640 * (i % 6), 640 * Math.floor(i / 6), 5)), at: hill }, run = async (spell) => { let back = 0; const breathe = async () => { back++; }; breathe.spell = () => spell; const m = await smallSheet({ land: many, mat: null, reach: 9000, breathe }); return { back, a: m.geometry.attributes.position.array, ix: m.geometry.index.array }; };
  const never = await run(1e9), always = await run(0); assert.equal(never.back, 0, 'time enough: no frame handed back'); assert.equal(always.back, 24); assert.deepEqual(always.a, never.a); assert.deepEqual(always.ix, never.ix);
});
