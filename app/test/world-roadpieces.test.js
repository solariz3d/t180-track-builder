'use strict';
// world-roadpieces.test.js: node --test app/test/world-roadpieces.test.js. All roads in a few pieces (app/home/world/outside/landdraw.js joinRoads), held to the finished land's own roads:
// every triangle once, who lies over whom as it was, and nothing in the picture left out of what a piece draws.
const test = require('node:test'), assert = require('node:assert/strict');
let THREE, LD, M, land, made = null;
test.before(async () => { globalThis.self = globalThis; THREE = await import('../vendor/three/build/three.webgpu.js'); LD = await import('../home/world/outside/landdraw.js'); M = await import('../home/world/outside/made.js'); land = require('./landfile.js').openedLand(); });
const paint = (order) => 0.95 + 0.5 * (order - 0.05);   // desert.js: over a place's ground, under its shadows
const kept = () => { if (!made) { const beds = new Map(); made = [M.wildOf({ land, seed: 51, keep: 90, beds }).earth, M.tarOf({ land, beds }).paved]; } return made; };
const groups = () => kept().map(({ beds, lengths }, k) => { const g = LD.roadsKept({ beds, lengths: lengths.map((l) => ({ ...l })) }, new THREE.MeshBasicMaterial({ name: k ? 'tar' : 'earth' })).group; g.children.forEach((o) => { o.renderOrder = paint(o.renderOrder); }); return g; });
const name = (P, a, b, c) => [a, b, c].map((i) => `${Math.round(P[3 * i] * 100)} ${Math.round(P[3 * i + 1] * 100)} ${Math.round(P[3 * i + 2] * 100)}`).join('|');
const joined = () => { const g = groups(), j = LD.joinRoads(g); for (const _ of j.steps()); return { g, j, pieces: g.flatMap((q) => q.children).sort((a, b) => a.renderOrder - b.renderOrder) }; };

test('all roads are a few pieces, and a road that is added later needs no word about it', (t) => {
  const { pieces, j } = joined(); t.diagnostic(`${kept().reduce((n, k) => n + k.lengths.length, 0)} lengths in ${pieces.length} pieces`); assert.ok(pieces.length < 24, `${pieces.length} pieces`); assert.ok(pieces.every((o) => /-far-/.test(o.name) && o.geometry.attributes.position.count <= 65535)); j.dispose();
});

test('every triangle of every road is drawn once, in its own material', () => {
  const all = groups(), want = all.map((g) => { const m = new Map(); for (const { geometry: q } of g.children) for (let i = 0; i < q.index.count; i += 3) { const k = name(q.attributes.position.array, q.index.array[i], q.index.array[i + 1], q.index.array[i + 2]); m.set(k, (m.get(k) || 0) + 1); } return m; });
  const { g, j } = joined(); g.forEach((group, k) => { const m = want[k]; for (const { geometry: q } of group.children) for (let i = 0; i < q.index.count; i += 3) { const n = name(q.attributes.position.array, q.index.array[i], q.index.array[i + 1], q.index.array[i + 2]), c = m.get(n); assert.ok(c, `${n} is drawn too often or is no road's`); if (c === 1) m.delete(n); else m.set(n, c - 1); } assert.equal(m.size, 0, 'triangles are missing'); }); j.dispose();
});

test('where two roads lie on each other the one that was painted last still is, and nothing painted between two of them changes its place', () => {
  const lengths = groups().flatMap((group) => group.children.map((o) => ({ group, order: o.renderOrder, points: o.geometry.attributes.position.count, position: o.geometry.attributes.position.array, index: o.geometry.index.array })));
  const it = LD.roadPieces(lengths); let s; while (!(s = it.next()).done); const pieces = s.value, turn = new Map(); let n = 0; for (const p of pieces) for (const i of p.list) turn.set(i, [n++, p]); assert.equal(turn.size, lengths.length);
  assert.ok(pieces.every((p, i) => !i || p.order > pieces[i - 1].order), 'two pieces have no order between them');
  const squares = new Map(), C = 4; lengths.forEach(({ position: P, index: ix }, i) => { for (let t = 0; t < ix.length; t += 3) { const X = [0, 1, 2].map((q) => P[3 * ix[t + q]]), Z = [0, 1, 2].map((q) => P[3 * ix[t + q] + 2]); for (let x = Math.floor(Math.min(...X) / C); x <= Math.floor(Math.max(...X) / C); x++) for (let z = Math.floor(Math.min(...Z) / C); z <= Math.floor(Math.max(...Z) / C); z++) { const k = `${x} ${z}`; if (!squares.has(k)) squares.set(k, new Set()); squares.get(k).add(i); } } });
  let met = 0; for (const l of squares.values()) for (const a of l) for (const b of l) if (lengths[a].order < lengths[b].order) { met++; assert.ok(turn.get(a)[0] < turn.get(b)[0], `length ${a} lies over ${b}`); } assert.ok(met > 100, `only ${met} places where roads meet`);
  for (const [i, [, p]] of turn) for (const between of [0.5, 0.9]) assert.equal(lengths[i].order >= between, p.order >= between, `length ${i} goes to the other side of ${between}`);
});

test('a road laid over tar that is painted after it comes into a piece of its own', () => {
  const strip = (order, group, x) => ({ order, group, points: 3, position: new Float32Array([x, 0, 0, x + 5, 0, 0, x, 0, 5]), index: [0, 1, 2] }), run = (l) => { const it = LD.roadPieces(l); let s; while (!(s = it.next()).done); return s.value.map((p) => p.list); };
  assert.deepEqual(run([strip(0.1, 'earth', 0), strip(0.2, 'tar', 0), strip(0.3, 'earth', 900)]), [[0, 2], [1]]); assert.deepEqual(run([strip(0.1, 'earth', 0), strip(0.2, 'tar', 0), strip(0.3, 'earth', 0)]), [[0], [1], [2]]); assert.deepEqual(run([]), []);
});

test('whatever of a road is in a camera\'s picture is in what the piece draws, lifted as far as it can be', () => {
  const { pieces, j } = joined(), seen = new THREE.Frustum(), v = new THREE.Vector3(); let all = 0, drawn = 0;
  for (const [at, to, fov] of [[[0, 1.7, 40], [0, 2, 0], 30], [[900, 60, 900], [0, 0, 0], 30], [[-1500, 200, 1500], [-2500, 0, 2500], 12], [[0, 3000, 0], [1, 0, 0], 60]]) { const c = new THREE.PerspectiveCamera(fov, 16 / 9, 0.1, 12000); c.position.set(...at); c.lookAt(...to); c.updateMatrixWorld(true); seen.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), c.coordinateSystem);
    for (const o of pieces) { o.onBeforeRender(null, null, c); const { index, attributes: { position: p }, drawRange: r } = o.geometry; all += index.count; drawn += r.count; for (let i = 0; i < index.count; i += 7) { v.fromBufferAttribute(p, index.getX(i)); v.y += v.distanceTo(c.position) * 0.0006 + 0.04; if (seen.containsPoint(v)) assert.ok(i >= r.start && i < r.start + r.count, `${o.name}: a point in the picture is not drawn`); } } }
  assert.ok(drawn < 0.8 * all, `${drawn} of ${all} drawn`); j.dispose();
});
