// hub-pack-list.test.js: node --test app/test/hub-pack-list.test.js. THE ONE LIST of what stands where (app/home/world/kit/list.js) and its two readers (pack.js, kit.list() and
// kit.join()): a copy stands on the same spot, turned and sized the same and in the same shade, whichever of them draws it.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { openSolids } = require('./world-solids.test.js');
let L, P, G, KIT, THREE, kit;
test.before(async () => { ({ THREE } = await openSolids()); L = await import('../home/world/kit/list.js'); P = await import('../home/world/kit/pack.js'); G = await import('../home/world/kit/green.js'); KIT = await import('../home/world/kit/index.js');
  kit = await KIT.openKit({ renderer: {}, toSun: new THREE.Vector3(0, 1, 0) }); });
const near = (a, b, e, what) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < e, `${what}: ${a} against ${b}`));

// a master with no two sides alike, so that a wrong turn, flip or size shows
const wedge = (flip = false) => { const g = new THREE.BufferGeometry(), k = flip ? -1 : 1, v = [[0, 0, 0], [k * 2, 0, 0], [0, 3, 0], [0, 0, 5]]; g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3));
  const f = [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]]; g.setIndex(f.flatMap((t) => (flip ? [t[0], t[2], t[1]] : t))); return g.toNonIndexed(); };
const part = (name = 'rock', surface = 'concrete', flip) => KIT.partOf(name, [{ geometry: KIT.geo(wedge(flip), { box: true }), surface }]);
const PLACES = [{ x: 10, y: 1, z: -4, yaw: 0.7, scale: 1.3, tone: 9 }, { x: 300, z: 20, turn: new_q(0.4, -1.1, 0.2), size: [1, 2, 0.5] }, { x: 12, y: -2, z: 8, yaw: -2, tone: 4 }];
function new_q(a, b, c) { const l = Math.hypot(1, a, b, c); return [a / l, b / l, c / l, 1 / l]; }

// where each reader puts each corner of each copy, in the world's metres: a map from the copy's tone to its corners in the master's order
const asList = (rows, p = part()) => { const im = P.standRows(rows, G.joined([{ geometry: p.prims[0].geometry, leaf: false, skin: [1, 1, 1, 0] }]), new THREE.MeshBasicNodeMaterial(), {}), out = new Map(), M = new THREE.Matrix4(), a = im.geometry.attributes; im.updateMatrixWorld(true);
  for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, M); M.premultiply(im.matrixWorld); out.set(a.aTone.getX(i), Array.from({ length: a.position.count }, (_, v) => new THREE.Vector3().fromBufferAttribute(a.position, v).applyMatrix4(M).toArray())); } return out; };
const asJoined = (rows, p = part()) => { const g = P.joinRows(rows, { rock: { part: p, dress: () => new THREE.MeshBasicNodeMaterial() } }).children[0].geometry, a = g.attributes, out = new Map(); for (let k = 0; k < g.index.count; k++) { const v = g.index.getX(k), t = a.aTone.getX(v); if (!out.has(t)) out.set(t, []); out.get(t).push(new THREE.Vector3().fromBufferAttribute(a.position, v).toArray()); } return out; };
const same = (a, b) => { assert.deepEqual([...a.keys()].sort(), [...b.keys()].sort()); for (const [t, pts] of a) { assert.equal(pts.length, b.get(t).length); pts.forEach((p, i) => near(p, b.get(t)[i], 1e-3, `tone ${t}, corner ${i}`)); } };

test('the same places give the same list twice, and it is whole again after JSON', () => { const a = L.listOf({ rock: PLACES }), b = L.listOf({ rock: PLACES }); assert.deepEqual(a, b); assert.deepEqual(JSON.parse(JSON.stringify(a)), a); });

test('a copy drawn as a list stands where kit.many() has always put it', () => { const places = PLACES.map(({ turn, size, ...p }, i) => ({ ...p, x: p.x + 50, z: p.z + 50, tone: i })), was = KIT.makeMany(part(), null, places, { dress: () => new THREE.MeshBasicNodeMaterial(), tile: 1e6 }), im = was.children[0].children[0], M = new THREE.Matrix4(); was.updateMatrixWorld(true);
  const rows = L.listOf({ rock: places }).rows; rows.forEach((r, i) => { im.getMatrixAt(i, M); near(L.matrixOf(r), M.premultiply(im.matrixWorld).elements, 1e-4, `copy ${i}`); }); });

test('both readers put every corner of a copy on the same spot, turned and sized the same', () => { const { rows } = L.listOf({ rock: PLACES }); same(asList(rows), asJoined(rows)); });

test('a tone never changes when copies are skipped, in either reader', () => { const { rows } = L.listOf({ rock: Array.from({ length: 12 }, (_, i) => ({ x: i * 7, z: 3, tone: i + 20 })) }), left = rows.filter((_, i) => i % 3 === 1);
  for (const read of [asList, asJoined]) { const all = read(rows), some = read(left); assert.equal(some.size, 4); for (const [t, pts] of some) near(pts[0], all.get(t)[0], 1e-3, `tone ${t}`); } });

test('with no tone given a copy has the number it has in its square, which is the shade kit.many() gives it', () => { const t = (tile) => L.listOf({ rock: { places: [{ x: 10, z: 10 }, { x: 250, z: 10 }, { x: 20, z: 10 }, { x: 260, z: 10 }], tile } }).rows.map((r) => r.tone); assert.deepEqual(t(100), [0, 0, 1, 1]); assert.deepEqual(t(1000), [0, 1, 2, 3]); });

test('a mirrored copy is refused, by size or by matrix, unless its master is a mirrored one', () => { const M = new THREE.Matrix4().makeScale(1, 1, -1); assert.throws(() => L.listOf({ rock: [{ x: 0, z: 0 }, { x: 1, z: 0, size: [-1, 1, 1] }] }), /rock 1 is mirrored.*inside out/); assert.throws(() => L.listOf({ rock: [M] }), /rock 0 is mirrored/); });

test('a mirrored copy on a mirrored master stands where the flipped one would have, its faces outward', () => { for (const s of [[-1, 2, 3], [1, -2, 3], [1, 2, -3], [-1, -2, -3]]) for (const bySize of [false, true]) { const turn = new_q(0.3, 0.8, -0.5), M = new THREE.Matrix4().compose(new THREE.Vector3(5, 6, 7), new THREE.Quaternion(...turn), new THREE.Vector3(...s)), { rows } = L.listOf({ rock: { places: [bySize ? { x: 5, y: 6, z: 7, turn, size: s } : M], mirrored: true } });
  assert.ok(P.matrix4Of(rows[0]).determinant() > 0); const want = wedge().attributes.position, got = asJoined(rows, part('rock', 'concrete', true)).get(0), key = (p) => p.map((v) => v.toFixed(3)).join(), W = Array.from({ length: want.count }, (_, i) => key(new THREE.Vector3().fromBufferAttribute(want, i).applyMatrix4(M).toArray())); assert.deepEqual(got.map(key).sort(), W.sort(), `flipped ${s}`); } });

test('a wall that rises along itself keeps its ends upright and its next length joins it', () => { const [a, b] = L.listOf({ wall: [{ x: 0, y: 0, z: 0, yaw: 0.5, rise: 0.1, size: [3, 1, 1] }, { x: 3 * Math.cos(0.5), y: 0.3, z: -3 * Math.sin(0.5), yaw: 0.5, rise: 0.1 }] }).rows.map((r) => P.matrix4Of(r)); near(new THREE.Vector3(1, 0, 0).applyMatrix4(a).toArray(), [b.elements[12], b.elements[13], b.elements[14]], 1e-9, 'the join'); near([a.elements[4], a.elements[5], a.elements[6]], [0, 1, 0], 1e-9, 'upright'); });

test('a number that is not finite is refused, and the row is named', () => { for (const [p, what] of [[{ x: NaN, z: 0 }, /row 1 \(rock\): at/], [{ x: 0 }, /row 1 \(rock\): at/], [{ x: 0, z: 0, yaw: Infinity }, /row 1 \(rock\): turn/], [{ x: 0, z: 0, scale: 0 }, /row 1 \(rock\): its size/], [{ x: 0, z: 0, tone: NaN }, /row 1 \(rock\): its tone/]]) assert.throws(() => L.listOf({ rock: [{ x: 0, z: 0 }, p] }), what); assert.throws(() => L.listOf({ rock: [new THREE.Matrix4().makeTranslation(NaN, 0, 0)] }), /rock 0.*not finite/); });

test('a master that is missing is refused by name, by the list and by both readers', () => { const l = L.listOf({ rock: [{ x: 0, z: 0 }], post: [{ x: 1, z: 0 }] }); assert.throws(() => L.checked({ masters: { rock: {} }, rows: l.rows }), /row 1 \(post\) is of no master/); for (const f of ['list', 'join']) assert.throws(() => kit[f](l, { rock: { part: part() } }), /no shape for "post"/, f); });

test('an empty list is an empty group, and one copy is one draw', () => { assert.deepEqual(L.parts([], 3), []); for (const f of ['list', 'join']) { assert.equal(kit[f](L.listOf({ rock: [] }), {}).children.length, 0, f); const one = kit[f](L.listOf({ rock: [{ x: 4, z: 5 }] }), { rock: { part: part(), lists: 3 } }); let n = 0; one.traverse((o) => { if (o.isMesh) n++; }); assert.equal(n, 1, f); } });

test('a list cut by place loses no copy, and each part has its own bound', () => { const places = Array.from({ length: 40 }, (_, i) => ({ x: (i % 5) * 400, z: i })), o = kit.list(L.listOf({ rock: places }), { rock: { part: part(), lists: 3 } }); assert.equal(o.children.length, 3); assert.equal(o.children.reduce((s, m) => s + m.count, 0), 40); for (const m of o.children) assert.ok(m.boundingSphere.radius < 600); });

test('things of many masters that wear one surface are joined into one piece', () => { const o = kit.join(L.listOf({ rock: PLACES, post: PLACES }), { rock: { part: part() }, post: { part: part('post') } }); assert.equal(o.children[0].children.length, 1); });

test('close to, a copy is the near one or the joined one and never both or neither, from the same middle', () => { const l = L.listOf({ rock: { places: [{ x: 10, y: 4, z: 0 }, { x: 40, z: 9 }, { x: 900, z: 0 }], tile: 200 } }), o = kit.join(l, { rock: { part: part(), far: part('rock_far'), at: 120, tile: 200 } }); o.updateMatrixWorld(true);
  const lods = []; o.traverse((q) => { if (q.isLOD) lods.push(q); }); assert.equal(lods.length, 2); const homes = new Set(), h = o.children[1].children[0].geometry.attributes.aHome; for (let i = 0; i < h.count; i++) homes.add([h.getX(i), h.getY(i), h.getZ(i), h.getW(i)].map((v) => v.toFixed(2)).join());
  assert.deepEqual([...homes].sort(), lods.map((q) => [...q.position.toArray(), q.levels[1].distance - 0.05].map((v) => v.toFixed(2)).join()).sort()); assert.equal(lods[0].levels[1].hysteresis, 0); });

test('a material of your own that cannot give way to the near one is refused', () => { assert.throws(() => kit.join(L.listOf({ rock: PLACES }), { rock: { part: part(), far: part(), at: 100, dress: () => new THREE.MeshBasicNodeMaterial() } }), /handedOver/); });

test('the dirt from the ground up goes by a joined copy\'s own height, not by where it stands', () => { const g = P.joinRows(L.listOf({ rock: [{ x: 0, y: 500, z: 0, scale: 2 }] }).rows, { rock: { part: part(), dress: () => new THREE.MeshBasicNodeMaterial() } }).children[0].geometry, y = part().prims[0].geometry.attributes.position; near([...g.attributes.aOwnY.data.array].filter((_, i) => i % 18 === 13), Array.from({ length: y.count }, (_, i) => y.getY(i)), 1e-6, 'height'); });

test('a narrow blade\'s width turns and grows with its copy, and a piece with no blades holds nothing for it', async () => { const { sided } = await import('../home/world/kit/thin.js'), dress = () => new THREE.MeshBasicNodeMaterial(), at = L.listOf({ rock: [{ x: 5, y: 2, z: -3, yaw: Math.PI / 2, scale: 2 }] }).rows, joined = (p) => P.joinRows(at, { rock: { part: p, dress } }).children[0].geometry.attributes;
  const p = part(), g = p.prims[0].geometry, i = [0, 1, 2]; g.attributes.position.array.set([0, 0, 0, 0.2, 0, 0, 0.1, 1, 0]); sided(g, [i]); const a = joined(p); near([0, 1, 2, 3].map((k) => a.aSide.getComponent(1, k)), [0, 0, -0.2, 1], 1e-6, 'half of 0.2 m, turned a quarter and twice as large'); assert.deepEqual(i.map((k) => a.aSide.getW(k)), [-1, 1, 0]); near([a.aSide.getX(3), a.aSide.getY(3), a.aSide.getZ(3)], [0, 0, 0], 1e-9, 'a point of no blade');
  assert.equal(joined(part()).aSide, undefined); });
