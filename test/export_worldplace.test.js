// export_worldplace.test.js: the hub's places as plain meshes (src/export/worldplace.js): joined, cut, wound the right way, and one real place near and far.
const test = require('node:test');
const assert = require('node:assert/strict');
const { openPlace, meshesOf, paletteOf, openWorld, drawsOf, piecesOf } = require('../src/export/worldplace.js');
const { validateScene } = require('../src/export/scene.js');

const PLACE = 'base', SLACK = 30;   // m: how far the far version may reach past the near one

const tri = (m, t) => [0, 1, 2].map((k) => { const v = 3 * m.indices[3 * t + k]; return [m.positions[v], m.positions[v + 1], m.positions[v + 2]]; });
const face = ([a, b, c]) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]); return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; };
const count = (l) => l.reduce((s, m) => s + m.indices.length / 3, 0);
const area = (l) => l.reduce((s, m) => { for (let t = 0; t < m.indices.length / 3; t++) s += Math.hypot(...face(tri(m, t))) / 2; return s; }, 0);
const name = (m, t) => tri(m, t).map((p) => p.join(',')).sort().join(' ');
const names = (l) => l.flatMap((m) => Array.from({ length: m.indices.length / 3 }, (_, t) => name(m, t))).sort();
const boxOf = (l) => { const lo = [Infinity, Infinity, Infinity], hi = lo.map((v) => -v); for (const m of l) for (let i = 0; i < m.positions.length; i++) { lo[i % 3] = Math.min(lo[i % 3], m.positions[i]); hi[i % 3] = Math.max(hi[i % 3], m.positions[i]); } return { lo, hi }; };
// how many triangles look away from their own normals, and how many were asked
const against = (l) => { let bad = 0, all = 0; for (const m of l) for (let t = 0; t < m.indices.length / 3; t++) { const f = face(tri(m, t)); let s = 0; for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) s += f[c] * m.normals[3 * m.indices[3 * t + k] + c]; all++; if (s < 0) bad++; } return { bad, all }; };

// a bumpy sheet of n x n squares, one metre each, its corner at x0, z0
function sheet(n, x0 = 0, z0 = 0, materialKey = 'sand') {
  const w = n + 1, positions = new Float32Array(3 * w * w), normals = new Float32Array(3 * w * w), uvs = new Float32Array(2 * w * w), ix = [];
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const v = j * w + i; positions.set([x0 + i, Math.sin(i * 1.7 + j) * 0.2, z0 + j], 3 * v); normals.set([0, 1, 0], 3 * v); uvs.set([i, j], 2 * v); if (i < n && j < n) ix.push(v, v + w, v + 1, v + 1, v + w, v + w + 1); }
  return { positions, normals, uvs, indices: Uint32Array.from(ix), materialKey, what: 'a sheet' };
}
const sceneOf = (meshes) => { const keys = [...new Set(meshes.map((m) => m.materialKey))]; return { textures: [], materials: keys.map((k) => ({ name: k, shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0, props: [], samplers: [] })),
  root: { type: 'dummy', name: 'root', matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], children: meshes.map((m, i) => ({ type: 'mesh', name: `m${i}`, material: keys.indexOf(m.materialKey), positions: m.positions, normals: m.normals, uvs: m.uvs, indices: m.indices, castShadows: false, visible: true, transparent: false, renderable: true })) } }; };

test('what is joined for past a distance is in the far version alone, what stands always is in both', async () => { const W = await openWorld(), { THREE } = W, g = new THREE.BufferGeometry(), at = (x) => [x, 0, 0, x + 1, 0, 0, x, 1, 0], group = new THREE.Group(); g.setAttribute('position', new THREE.Float32BufferAttribute([...at(0), ...at(10)], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill([0, 0, 1]).flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2));
  g.setAttribute('aHome', new THREE.Float32BufferAttribute([...Array(3).fill([0, 0, 0, 0]).flat(), ...Array(3).fill([10, 0, 0, 220]).flat()], 4)); group.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ name: 'steel' })));
  const xs = (o) => piecesOf(drawsOf(W, group, { name: 'made up', ...o })).flatMap((p) => [...p.indices].map((i) => p.positions[3 * i])).filter((x, i) => i % 3 === 0); assert.deepEqual(xs({}), [0]); assert.deepEqual(xs({ far: true, d: 700 }).sort((a, b) => a - b), [0, 10]); });
test('every triangle is there once after joining, by material alone and by ground cell', () => {
  const pieces = [sheet(20), sheet(15, -40, 7), sheet(9, 3, 90, 'rock')];
  for (const o of [{}, { cell: 10 }, { cell: 10, limit: 60 }]) { const m = meshesOf(pieces, o); assert.deepEqual(names(m), names(pieces)); assert.ok(Math.abs(area(m) - area(pieces)) < 1e-6 * area(pieces)); }
  assert.equal(meshesOf(pieces).length, 2, 'two materials are two meshes');
});

test('joined by cell, no triangle\'s middle lies outside the cell of its mesh', () => {
  const m = meshesOf([sheet(30, -11, -7)], { cell: 10 }); assert.ok(m.length > 9);
  for (const q of m) assert.equal(new Set(Array.from({ length: q.indices.length / 3 }, (_, t) => [0, 2].map((k) => Math.floor(tri(q, t).reduce((s, p) => s + p[k], 0) / 3 / 10 + 1e-7)).join())).size, 1);
});

test('no mesh is over the limit, and a piece bigger than the limit is split', () => {
  const big = sheet(200); assert.ok(big.positions.length / 3 > 32768);
  const m = meshesOf([big]); assert.equal(m.length, 2); for (const q of m) { assert.ok(q.positions.length / 3 <= 32768); assert.ok(q.indices instanceof Uint16Array); }
  assert.equal(count(m), 80000); for (const q of meshesOf([big], { limit: 100 })) assert.ok(q.positions.length / 3 <= 100);
});

test('nothing in, nothing out', () => {
  assert.deepEqual(meshesOf([]), []); assert.deepEqual(meshesOf([{ ...sheet(1), indices: new Uint32Array(0) }]), []);
});

test('plain colours share one sheet: one mesh, each point read in the middle of its own colour', () => {
  const pieces = [sheet(3), sheet(3, 9, 9, 'rock'), sheet(3, 20, 0, 'odd')], pal = paletteOf({ sand: { colour: [1, 0, 0] }, rock: { colour: [0, 0, 1] }, odd: { colour: 'unknown' } }), m = meshesOf(pieces, { palette: pal });
  assert.deepEqual(m.map((q) => q.materialKey).sort(), ['odd', 'palette']); assert.equal(count(m), count(pieces));
  const q = m.find((k) => k.materialKey === 'palette'); for (let v = 0; v < q.positions.length / 3; v++) { const x = Math.floor(q.uvs[2 * v] * pal.size), y = Math.floor((1 - q.uvs[2 * v + 1]) * pal.size), o = 3 * (y * pal.size + x); assert.deepEqual([...pal.pixels.slice(o, o + 3)], q.positions[3 * v] < 5 ? [255, 0, 0] : [0, 0, 255]); }
});

test('a mirrored instance is wound the way its normals look, and stands where its matrix puts it', async () => {
  const W = await openWorld(), { THREE } = W, g = new THREE.Group(), im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 2, 3), new THREE.MeshBasicNodeMaterial(), 2); im.name = 'box-plain';
  im.setMatrixAt(0, new THREE.Matrix4().makeTranslation(10, 0, 0)); im.setMatrixAt(1, new THREE.Matrix4().makeScale(-1, 1, 1).setPosition(20, 0, 0)); g.add(im); g.position.y = 5;
  const p = piecesOf(drawsOf(W, g)); assert.equal(p.length, 1); assert.equal(count(p), 24); assert.deepEqual(against(p), { bad: 0, all: 24 }); assert.deepEqual(boxOf(p), { lo: [9.5, 4, -1.5], hi: [20.5, 6, 1.5] });
});

test('one real place: its far version is not empty, stands within the near one, and both pass the scene check', async () => {
  const p = await openPlace(PLACE), far = boxOf(p.far), near = boxOf(p.near);
  assert.ok(count(p.far) > 1000, `${count(p.far)} triangles far`); assert.ok(count(p.far) < count(p.near));
  for (let k = 0; k < 3; k++) { assert.ok(far.lo[k] >= near.lo[k] - SLACK && far.hi[k] <= near.hi[k] + SLACK, `axis ${k}: far ${far.lo[k]} to ${far.hi[k]}, near ${near.lo[k]} to ${near.hi[k]}`); assert.ok(p.middle[k] > near.lo[k] - 5 && p.middle[k] < near.hi[k]); }
  for (const side of [p.near, p.far]) { const m = meshesOf(side); assert.equal(count(m), count(side)); validateScene(sceneOf(m)); // the rock behind this place has some 300 faces that lean away from their own smoothed normals in the hub itself: it is held to 2 in 100, all else to 2 in 1000
    for (const [l, most] of [[side.filter((q) => q.what === 'base: base-face'), 0.02], [side.filter((q) => q.what !== 'base: base-face'), 0.002]]) { const a = against(l); assert.ok(a.bad <= most * a.all, `${a.bad} of ${a.all} triangles look away from their normals`); } }
  for (const q of [...p.near, ...p.far]) assert.ok(p.materials[q.materialKey], `${q.materialKey} is not in the table`);
});

test('in the whole world lamp glass is solid and warm and says what it is; lit air, light laid on, and a card that turns to the eye are not written, and are named', async () => {
  const W = await openWorld(), { THREE } = W, g = new THREE.Group(), put = (name, geometry, more = {}) => { const m = new THREE.Mesh(geometry, Object.assign(new THREE.MeshBasicNodeMaterial(), more)); m.name = name; g.add(m); }, box = () => new THREE.BoxGeometry(1, 1, 1);
  put('post-lampglass', box(), { name: 'kit-glow' }); put('plant-steam', box()); put('sheet-glow', box(), { transparent: true, blending: THREE.AdditiveBlending }); put('tower-beacon', new THREE.PlaneGeometry(1, 1));
  const table = {}, leftOut = [], p = piecesOf(drawsOf({ ...W, told: () => null }, g, { table, leftOut })); assert.deepEqual(p.map((q) => [q.what, q.is]), [['post-lampglass', 'lampglass']]); assert.ok(table[p[0].materialKey].colour[0] > table[p[0].materialKey].colour[2]); assert.deepEqual(leftOut.map((q) => q.what).sort(), ['plant-steam', 'sheet-glow', 'tower-beacon']);
  assert.equal(drawsOf(W, g).length, 0, 'the nine places by themselves stay as they were');
});

test('a near list with no mirror in it leaves every mirror of the field its slab', async () => {
  const W = await openWorld(), { THREE } = W, group = new THREE.Group(), geo = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); return g; };
  const many = (name, sizes, numbers) => { const g = geo(); g.setAttribute('aMir', new THREE.InstancedBufferAttribute(new Float32Array(numbers.flatMap((n) => [0, 0, n])), 3)); const o = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), sizes.length); sizes.forEach((s, i) => o.setMatrixAt(i, new THREE.Matrix4().makeScale(s, s, s))); o.name = name; group.add(o); };
  many('heliostats-slabs', [1, 1, 1], [0, 1, 2]); many('heliostat-steel', [0], [2]); const slabs = () => drawsOf(W, group, { name: 'made up', table: {} }).find((d) => /slabs/.test(d.what)).runs[0].at.length;
  assert.equal(slabs(), 3); many('heliostat-plain-steel', [1], [1]); assert.equal(slabs(), 2);
});
