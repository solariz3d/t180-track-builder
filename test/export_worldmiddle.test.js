// export_worldmiddle.test.js: what the written world shows between near and far is what the hub itself shows from there (src/export/worldplace.js drawsOf `from`, worldwrite.js gardenSteps).
const test = require('node:test'), assert = require('node:assert/strict');
const { openWorld, drawsOf, piecesOf } = require('../src/export/worldplace.js'), { gardenSteps, GARDEN } = require('../src/export/worldwrite.js');
const count = (l) => l.reduce((s, p) => s + p.indices.length / 3, 0), area = (l) => l.reduce((s, { positions: P, indices: I }) => { for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [3 * I[t], 3 * I[t + 1], 3 * I[t + 2]], e = [0, 1, 2].map((k) => P[b + k] - P[a + k]), f = [0, 1, 2].map((k) => P[c + k] - P[a + k]); s += Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) / 2; } return s; }, 0);
const read = async (object, opt) => { const W = await openWorld(); return piecesOf(drawsOf({ ...W, told: () => null }, object, { name: 'made up', ...opt })); };
const boxes = async (n) => { const { THREE } = await openWorld(), g = new THREE.Group(), m = new THREE.MeshBasicMaterial(); m.name = 'k'; for (let i = 0; i < n; i++) { const q = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m); q.name = `box-${i}`; g.add(q); } return g; };

test('of a thing with levels, the one the hub has at that distance is read', async () => {
  const { THREE } = await openWorld(), l = new THREE.LOD(); l.addLevel(await boxes(5), 0); l.addLevel(await boxes(3), 60); l.addLevel(await boxes(1), 400); const g = new THREE.Group(); g.add(l);
  for (const [from, n] of [[59, 5], [60, 3], [399, 3], [400, 1]]) assert.equal(count(await read(g, { from })), 12 * n, `from ${from} m`); assert.equal(count(await read(g, {})), 60); assert.equal(count(await read(g, { far: true })), 12); });

test('what is joined past a distance is there from that distance on and not before', async () => {
  const { THREE } = await openWorld(), g = new THREE.BufferGeometry(), m = new THREE.MeshBasicMaterial(); m.name = 'k'; g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 5, 0, 0, 6, 0, 0, 5, 1, 0], 3)); g.setAttribute('aHome', new THREE.Float32BufferAttribute([0, 1, 2, 3, 4, 5].flatMap((i) => [0, 0, 0, i < 3 ? 0 : 60]), 4));
  const all = new THREE.Group(); all.add(new THREE.Mesh(g, m)); assert.equal(count(await read(all, {})), 1); assert.equal(count(await read(all, { from: 50 })), 1); assert.equal(count(await read(all, { from: 61 })), 2); });

test('fewer leaves are read from farther off, each larger, and together they cover what all of them did', async () => {
  const { THREE } = await openWorld(), N = 4000, geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), im = new THREE.InstancedMesh(geo, m, N), leaf = new Float32Array(4 * N), seat = new Float32Array(4 * N); m.name = 'green'; im.name = 'hub-green-0';
  for (let i = 0; i < N; i++) { const x = i % 50, z = Math.floor(i / 50); im.setMatrixAt(i, new THREE.Matrix4().makeScale(0.2, 0.2, 1).setPosition(x, 3, z)); seat.set([x, 3.1, z, (i + 0.5) / N], 4 * i); } geo.setAttribute('aLeaf', new THREE.InstancedBufferAttribute(leaf, 4)); geo.setAttribute('aSeat', new THREE.InstancedBufferAttribute(seat, 4));
  const g = new THREE.Group(); g.add(im); const whole = await read(g, {}), at = {}; for (const d of [100, 245, 360, 600]) at[d] = await read(g, { from: d });
  assert.equal(count(whole), 2 * N); assert.equal(count(at[100]), 2 * N); assert.ok(count(at[245]) < 0.6 * 2 * N && count(at[360]) < 0.3 * 2 * N && count(at[600]) < 0.1 * 2 * N, `${[245, 360, 600].map((d) => count(at[d]))}`);
  for (const d of [100, 245, 360, 600]) assert.ok(Math.abs(area(at[d]) / area(whole) - 1) < 0.02, `${d} m: ${area(at[d])} of ${area(whole)} m2`);
  // each stays where it grew: about its own middle
  const [p] = at[600], y = [Infinity, -Infinity]; for (let i = 1; i < p.positions.length; i += 3) { y[0] = Math.min(y[0], p.positions[i]); y[1] = Math.max(y[1], p.positions[i]); } assert.ok(Math.abs((y[0] + y[1]) / 2 - 3.1) < 1e-3); });

test('the garden\'s steps follow one another without a gap, take leaves alone, and the last stays for good', () => {
  const leaf = { leafCut: 1, indices: new Uint32Array(3) }, wall = { indices: new Uint32Array(3) }, asked = [], steps = gardenSteps([leaf, wall], (from) => { asked.push(from); return [leaf, wall]; });
  assert.deepEqual(asked, GARDEN.less); assert.equal(steps[0].from, 0); for (let i = 1; i < steps.length; i++) assert.equal(steps[i].from, steps[i - 1].to); assert.equal(steps[steps.length - 1].to, 20000); for (const s of steps) assert.deepEqual(s.pieces, [leaf]); });

// ---- a place's own steps ----
const { placeSteps, middlesOf, MIDDLE, stepped } = require('../src/export/worldwrite.js');
const sheet = (wide, n, y = 0) => { const P = [], I = []; for (let i = 0; i < n; i++) { const x = (i / n - 0.5) * wide, z = ((i * 7) % n / n - 0.5) * wide; P.push(x, y, z, x, y, z + 1, x + 1, y, z); I.push(3 * i, 3 * i + 1, 3 * i + 2); } const h = wide / 2; P.push(-h, y, -h, -h, y, 1 - h, 1 - h, y, -h, h, y, h, h, y, h - 1, h - 1, y, h); I.push(...[0, 1, 2, 3, 4, 5].map((k) => 3 * n + k)); return { positions: Float32Array.from(P), normals: Float32Array.from(P, (_, i) => +(i % 3 === 1)), uvs: new Float32Array(P.length / 3 * 2), indices: Uint32Array.from(I), materialKey: 'k', what: 'made up', both: false, clear: false }; };
const some = (n) => [{ indices: new Uint32Array(3 * n) }];

test('a place gets a middle version only where that spares enough, and none by its own swap', () => {
  const at = { 120: some(900000), 300: some(300000) }, ask = (d) => at[d]; assert.deepEqual(middlesOf(some(1000000), ask, 1150).map((m) => m.from), [300]); at[120] = some(500000); assert.deepEqual(middlesOf(some(1000000), ask, 0).map((m) => m.from), [120, 300]);
  assert.deepEqual(middlesOf(some(1000000), ask, 350).map((m) => m.from), [120]); assert.deepEqual(middlesOf(some(1000000), ask, 125), []); assert.deepEqual(middlesOf(some(150000), () => some(60000), 0), [], `under ${MIDDLE.least} spared`); assert.deepEqual(middlesOf(some(1000000), () => [], 0), [], 'nothing at all is no version'); });

test('a place\'s steps leave no distance without a version, near by it is whole, and a narrow one counts from its edge', () => {
  for (const [wide, swap] of [[100, 760], [900, 1150], [2000, 760], [100, 0]]) for (const far of [null, [sheet(wide, 9)]]) { if (!swap && far) continue; const near = [sheet(wide, 40)], steps = placeSteps({ near, middles: [{ from: 120, pieces: [sheet(wide, 20)] }, { from: 300, pieces: [sheet(wide, 10)] }], far, swap, end: 20000, cell: 480, farCell: 960 });
    assert.equal(steps[0].from, 0); assert.equal(steps[0].pieces, near); for (let i = 1; i < steps.length; i++) { assert.equal(steps[i].from, steps[i - 1].to); assert.ok(steps[i].to > steps[i].from); } assert.equal(steps[steps.length - 1].to, 20000); if (wide === 100) assert.ok(steps[1].from >= 120 + 70, `${steps[1].from}`); }
  const near = [sheet(100, 5)]; assert.deepEqual(placeSteps({ near, middles: [], far: null, swap: 0, end: 20000 }), [{ pieces: near, cell: undefined, from: 0, to: 20000, shadows: true }]); });

test('from no spot is a square of a place without a version, nor two of equal squares there at once', () => {
  const steps = placeSteps({ near: [sheet(2000, 6000)], middles: [{ from: 120, pieces: [sheet(2000, 3000, 1)] }, { from: 300, pieces: [sheet(2000, 1500, 2)] }], far: [sheet(2000, 400, 3)], swap: 1500, end: 20000, cell: 480, farCell: 960 }), made = stepped('P', steps, { palette: { size: 8, pixels: new Uint8Array(192), at: { k: [0.5, 0.5] } }, bothSides: (p) => p });
  const mid = (m) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; m.positions.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); }); return lo.map((v, k) => (v + hi[k]) / 2); }, all = made.map((m) => ({ step: +/^P_(\d)/.exec(m.name)[1], p: mid(m), m })), squares = new Map(); for (const q of all) if (q.step < 3) { const k = q.p.map((v, i) => (i === 1 ? 0 : Math.floor(v / 240))).join(); if (!squares.has(k)) squares.set(k, []); squares.get(k).push(q); }
  // (a triangle on the very border of a square may have its middle version in the next one: asked is of every square that has all three)
  for (const [k, l] of squares) if (new Set(l.map((q) => q.step)).size < 3) { assert.ok(l.every((q) => q.m.indices.length <= 12), `${k} holds more than a scrap`); squares.delete(k); }
  assert.ok(squares.size > 60); for (let i = 0; i < 300; i++) { const eye = [2200 * Math.cos(i) * i / 300, 2, 2200 * Math.sin(i) * i / 300]; for (const l of squares.values()) { const there = l.filter(({ p, m }) => { const d = Math.hypot(...p.map((v, k) => v - eye[k])); return d >= m.lodIn && d < m.lodOut; }), steps = new Set(there.map((q) => q.step)); assert.ok(steps.size <= 1, `${[...steps]} at once`); if (!steps.size) assert.ok(all.some(({ step, p, m }) => { const d = Math.hypot(...p.map((v, k) => v - eye[k])); return step === 3 && d >= m.lodIn && Math.abs(p[0] - l[0].p[0]) <= 481 && Math.abs(p[2] - l[0].p[2]) <= 481; }), 'a hole'); } } });

test('a desert plant is whole only near the eye, and from there on never fuller than the hub draws it, nor under a third of that', async () => {
  const { PLANT } = require('../src/export/worldwrite.js'), { shareAt } = await import('../app/home/world/kit/thin.js'), one = PLANT.map((s, i) => ({ ...s, pieces: [sheet(1900, 4000, i)], shadows: i === 0 })), made = stepped('W', one, { palette: { size: 8, pixels: new Uint8Array(192), at: { k: [0.5, 0.5] } }, bothSides: (p) => p });
  const first = made.filter((m) => /^W_0/.test(m.name)); assert.ok(Math.max(...first.map((m) => m.lodOut)) <= 300, `whole to ${Math.max(...first.map((m) => m.lodOut))} m`); assert.ok(made.every((m) => m.castShadows === /^W_0/.test(m.name)));
  PLANT.forEach((s, i) => { if (!i) return; const from = Math.min(...made.filter((m) => m.name.startsWith(`W_${i}_`)).map((m) => m.lodIn)), hub = shareAt(from), ours = shareAt(s.d); assert.ok(ours <= hub * 1.05 && ours >= hub / 3, `step ${i}, from ${from} m: ${ours.toFixed(3)} of the leaves, the hub ${hub.toFixed(3)}`); }); });

test('a sheet on the ground lies in a middle version where it lies near by, and is lifted for afar only', () => {
  const ground = { ...sheet(400, 2000, 0), sheet: true, order: 0 }, lighter = { ...sheet(400, 200, 1), sheet: true, order: 0 }, far = { ...sheet(400, 8, 2), sheet: true, order: 0 };
  const steps = placeSteps({ near: [ground], middles: [{ from: 300, pieces: [lighter] }], far: [far], swap: 900, end: 20000, farCell: 960 }); assert.equal(steps.length, 3);
  const faced = (m) => { const P = m.positions, I = m.indices, out = []; for (let t = 0; t < I.length; t += 3) if (new Set([0, 1, 2].map((k) => [0, 1, 2].map((c) => P[3 * I[t + k] + c]).join())).size === 3) out.push(P[3 * I[t] + 1]); return out; };   // (what pins a piece's box has no face)
  const high = (i) => Math.max(...stepped('P', steps, { palette: { size: 8, pixels: new Uint8Array(192), at: { k: [0.5, 0.5] } }, bothSides: (p) => p }).filter((m) => m.name.startsWith(`P_${i}_`)).flatMap(faced));
  const own = (p) => Math.max(...Array.from(p.positions).filter((_, k) => k % 3 === 1)); assert.ok(Math.abs(high(1) - own(lighter) - (high(0) - own(ground))) < 1e-3, `near ${high(0) - own(ground)}, middle ${high(1) - own(lighter)}`); assert.ok(high(2) - own(far) > 0.4, `far ${high(2) - own(far)}`);
});
