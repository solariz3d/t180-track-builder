'use strict';
// hub-draws.test.js: node --test app/test/hub-draws.test.js. What the hub leaves out of its count of draws without a change to the picture: land tiles that follow on each other
// (outside/landdraw.js), patches of plants with nothing to show (hub/garden_wild.js), the lamps of dark bays (hub/bays_dark.js), and far cars in the discs' mirror (farcars.js).
const test = require('node:test'), assert = require('node:assert/strict'), { landBytes } = require('./landfile.js');
let THREE, LD, LAND, land, G, S, P;
test.before(async () => { globalThis.self = globalThis; THREE = await import('../vendor/three/build/three.webgpu.js'); LD = await import('../home/world/outside/landdraw.js'); LAND = await import('../home/world/outside/land.js'); G = await import('../home/world/hub/garden_wild.js'); S = await import('../home/world/outside/scatter.js'); P = await import('../home/world/outside/plant.js'); land = LAND.parseLand(landBytes()); });

const eyeAt = (x, y, z, to) => { const c = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 9000); c.position.set(x, y, z); c.lookAt(...to); c.updateMatrixWorld(true); return c; };
// every triangle that is shown, by its three corners in the world, and how often
// (a triangle's name is a number of 52 bits made of its nine figures in centimetres: names made of text took most of a minute)
const shownOf = (group) => { const m = new Map(); let draws = 0; for (const o of group.children) { if (!o.visible) continue; draws++; const { index, attributes: { position: p }, drawRange: r } = o.geometry, to = Math.min(index.count, r.start + r.count);
  for (let i = r.start; i < to; i += 3) { let a = 17, b = 91; for (let j = 0; j < 3; j++) { const q = 3 * index.array[i + j]; for (const c of [p.array[q] + o.position.x, p.array[q + 1] + o.position.y, p.array[q + 2] + o.position.z]) { const n = Math.round(c * 100); a = Math.imul(a ^ n, 0x01000193) ^ (a >>> 15); b = Math.imul(b + n, 0x5bd1e995) ^ (b >>> 13); } } const k = (a >>> 0) * 1048576 + ((b >>> 0) & 1048575); m.set(k, (m.get(k) || 0) + 1); } } return { m, draws }; };
const few = () => { const near = land.tiles.filter((t) => t.step < 5 && Math.hypot(t.x0, t.z0) < 2600); return { tiles: near, meshOf: (t) => land.meshOf(t), at: land.at }; };
const drawn = () => { const mat = new THREE.MeshBasicNodeMaterial(); return LD.drawTiles({ land: few(), mat, mouthMat: mat, mouths: [] }); };

test('land tiles drawn in runs show the very triangles they show one by one, each once, in far fewer draws', () => {
  const runs = drawn(), one = drawn(); one.group.userData.singly();
  for (const [x, z] of [[30, 20], [900, -400], [-1500, 1500], [30, 20]]) { const eye = new THREE.Vector3(x, 2, z); runs.look(eye); one.look(eye); const a = shownOf(runs.group), b = shownOf(one.group);
    assert.ok([...a.m.values()].every((n) => n === 1), 'a triangle is drawn twice'); assert.equal(a.m.size, b.m.size); for (const k of b.m.keys()) assert.ok(a.m.has(k), `${k} is not drawn`); assert.ok(a.draws < b.draws * 0.8, `${a.draws} draws for ${b.draws}`); }
  assert.ok(!one.group.children.some((o) => o.visible && /-run-/.test(o.name)), 'a run is left for a page that takes single tiles'); runs.dispose(); one.dispose();
});

test('a run of land tiles is culled by a ball that holds all of it', () => {
  const d = drawn(); d.look(new THREE.Vector3(900, 2, -400)); const v = new THREE.Vector3(), runs = d.group.children.filter((o) => o.visible && /-run-/.test(o.name)); assert.ok(runs.length > 2);
  for (const { geometry: g } of runs) for (let i = g.drawRange.start; i < g.drawRange.start + g.drawRange.count; i++) assert.ok(g.boundingSphere.distanceToPoint(v.fromBufferAttribute(g.attributes.position, g.index.getX(i))) < 0.01);
  d.dispose();
});

test('a patch of plants is left out only where it would draw no leaf or its ring is drawn as one list, comes back for a camera that sees it, and is never left out before its first draw', () => {
  const said = console.error; console.error = () => {}; const group = new THREE.Group(), one = () => 1; let wild;
  try { wild = G.wildPlants({ list: S.scatter({ seed: 51, keep: 90, field: P.plantAt() }), stands: () => true, land: { normalAt: () => [0, 1, 0], at: () => 0 }, yAt: () => 0, light: { U: { toSun: new THREE.Vector3(0, 1, 0) }, lit: one, fog: one, shadeOf: one, skin: one }, basic: () => new THREE.MeshBasicNodeMaterial(), group, tiles: [], geos: [], owned: [] }); } finally { console.error = said; }
  const green = group.children.filter((o) => o.material.name === 'wild-green-far'), isRing = (o) => /-(inner|outer)$/.test(o.name), far = green.filter((o) => !isRing(o)), rings = green.filter(isRing); group.updateMatrixWorld(true);
  const ringOf = (o) => { const [x, , z] = o.geometry.attributes.aSeat.array; return rings.find((q) => q.name === o.name.replace(/\d+$/, Math.hypot(x, z) >= G.RINGS ? 'outer' : 'inner')); }; const a = eyeAt(0, 2, 40, [0, 1, 0]), b = eyeAt(900, 60, 900, [0, 0, 0]);
  wild.look(a); assert.ok(far.every((o) => o.visible), 'left out before it was ever drawn'); for (const o of far) o.onBeforeRender(null, null, a);
  const fr = new THREE.Frustum(), seen = (o, c) => { fr.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), c.coordinateSystem); return fr.intersectsObject(o); };
  assert.ok(rings.length > 10); for (let k = 0; k <= rings.length; k++) { wild.look(a); const come = rings.filter((o) => o.visible); assert.ok(k === rings.length ? !come.length : come.length === 1, 'the lists come one at a time'); for (const o of come) { o.onBeforeRender(null, null, a); assert.equal(o.geometry.drawRange.count, 0, 'its first draw shows nothing'); } }
  for (const c of [a, b, a]) { wild.look(c); let out = 0; const lists = rings.filter((o) => o.visible); if (c === b) assert.ok(lists.length > 5, `${lists.length} lists from outside`); else assert.equal(lists.length, 0, 'from the hub the tiles are the cheaper');
    for (const o of lists) { const of = far.filter((t) => ringOf(t) === o); let most = 0; for (const t of of) { assert.ok(!t.visible, `${t.name} is drawn twice`); if (seen(t, c)) { t.onBeforeRender(null, null, c); most = Math.max(most, t.geometry.drawRange.count); } } o.onBeforeRender(null, null, c); assert.equal(o.count, of.reduce((n, t) => n + t.count, 0)); assert.ok(o.geometry.drawRange.count >= most && most > 0, `${o.name} draws too few leaves`); }
    for (const o of far) if (lists.includes(ringOf(o))) continue; else if (seen(o, c)) { o.onBeforeRender(null, null, c); assert.equal(o.visible, o.geometry.drawRange.count > 0, o.name); if (!o.visible) out++; } else assert.ok(o.visible, 'one outside the picture is left to three'); if (c === a) assert.ok(out > 10, `${out} left out`); }
  // cleared out of its tile, a plant is gone from the list too
  wild.look(b); const list = rings.find((o) => o.visible), t = far.find((o) => ringOf(o) === list), had = list.instanceMatrix.array.filter((_, i) => i % 16 === 5 && list.instanceMatrix.array[i] === 0).length; t.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0)); t.instanceMatrix.needsUpdate = true;
  wild.look(b); assert.equal(list.instanceMatrix.array.filter((_, i) => i % 16 === 5 && list.instanceMatrix.array[i] === 0).length, had + 1);
});

test('dark bays are one mesh, and a bay with any lamp alight shows its own lamps and no copy', async () => {
  const { darkBays } = await import('../home/world/hub/bays_dark.js'), scene = new THREE.Group(), kinds = ['bar', 'blade', 'ring', 'rim'];
  const slots = [0, 1, 2].map((i) => { const sg = new THREE.Group(), mats = Object.fromEntries(kinds.map((k) => [k, new THREE.MeshStandardMaterial({ emissiveIntensity: 0 })])); sg.position.set(10 * i, 0, 0); sg.rotation.y = i; for (const k of kinds) { const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mats[k]); o.position.y = 1; sg.add(o); } const old = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mats.bar); old.visible = false; sg.add(old); scene.add(sg); return { i, sg, mats }; });
  const d = darkBays({ slots, group: scene }), all = scene.children.find((o) => o.name === 'bays-dark'), M = new THREE.Matrix4(), own = (i) => slots[i].sg.children.slice(0, 4).map((o) => o.visible), copy = (i) => { all.getMatrixAt(i, M); return M.elements[0] !== 0 || M.elements[2] !== 0; };
  slots[1].mats.rim.emissiveIntensity = 0.01; d.tick(); assert.equal(d.dark(), 2); assert.deepEqual([0, 1, 2].map(copy), [true, false, true]); assert.deepEqual(own(1), [true, true, true, true]); assert.deepEqual(own(0), [false, false, false, false]);
  slots[1].mats.rim.emissiveIntensity = 0; slots[2].mats.bar.emissiveIntensity = 12; d.tick(); assert.deepEqual([0, 1, 2].map(copy), [true, true, false]); assert.deepEqual(own(2), [true, true, true, true]); assert.ok(slots.every(({ sg }) => sg.children[4].visible === false), 'a fixture that was hidden is shown');
  all.getMatrixAt(1, M); assert.ok(M.elements.every((v, k) => Math.abs(v - slots[1].sg.matrixWorld.elements[k]) < 1e-6)); d.dispose(); assert.ok(!scene.children.includes(all));
  // for the mirror: the dark bars alone, at the very same bays, in no layer until the mirror takes them
  for (const { sg } of slots) sg.children.slice(0, 4).forEach((o) => { o.visible = true; });   // as bays stand when they are built: the first round left the dark ones' own lamps hidden
  const mirrored = [], e = darkBays({ slots, group: scene, mirrored }), [bars] = mirrored, whole = scene.children.find((o) => o.name === 'bays-dark'); assert.equal(mirrored.length, 1); assert.equal(bars.layers.mask, 0); assert.equal(bars.count, 3);
  assert.equal(bars.instanceMatrix, whole.instanceMatrix); assert.equal(bars.geometry.attributes.position.count * 4, whole.geometry.attributes.position.count); e.dispose(); assert.equal(mirrored.length, 0); assert.ok(!scene.children.includes(bars));
});

test('across the ring a car is a light copy in the mirror and whole in the picture; the one on the near disc is whole in both', async () => {
  const { isFar, isFlat, FAR } = await import('../home/world/farcars.js'), px = 1440 / 2 / Math.tan(15 * Math.PI / 180), long = (d) => 5.6 * px / d, top = (d) => 2 * 3.6 * 1.54 / (d * d) * px;
  for (const d of [66, 75]) { assert.equal(isFar(long(d), false), false); assert.equal(isFlat(long(d), top(d), false), true); }
  assert.equal(isFlat(long(10), top(10), false), false); assert.equal(isFlat(FAR.MIRROR * 1.1, 100, false), false); assert.equal(isFlat(FAR.MIRROR * 1.1, 100, true), true, 'at the distance itself it goes back and forth');
});

test('a car wears its copy for as long as one block of it is under the limit on the screen, never inside the ring, and never sooner than under the old length', async () => {
  const { isFar, underOf, FAR } = await import('../home/world/farcars.js'), len = 5.6, hub = 1440 / 2 / Math.tan(15 * Math.PI / 180);
  for (const cell of [0.06, 0.08, 0.105]) { const edge = underOf(len, cell); assert.ok(Math.abs(edge / len * cell - FAR.BLOCK) < 1e-9); assert.equal(isFar(edge * 0.99, false, edge), true); assert.equal(isFar(edge * 1.01, false, edge), false);
    assert.equal(isFar(len * hub / 75, false, edge), false, `across the ring a copy of ${cell} m would be worn`); }
  assert.equal(underOf(len, 1), FAR.PX, 'a coarse copy keeps the old length'); for (const [l, c] of [[0, 0.06], [5, 0], [undefined, 0.06], [5, NaN]]) assert.equal(underOf(l, c), FAR.PX);
});
