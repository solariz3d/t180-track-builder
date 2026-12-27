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
