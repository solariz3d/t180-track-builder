// hub-green-list.test.js: node --test app/test/hub-green-list.test.js. A plant that repeats as ONE LIST: its trunk and every kind of its leaves in one shape,
// every spot it stands in one draw (app/home/world/kit/green.js joined() and listLeafed(), place.js makeList()).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
let G, T, P, THREE;
test.before(async () => { globalThis.self = globalThis; THREE = await import('../vendor/three/build/three.webgpu.js'); G = await import('../home/world/kit/green.js'); T = await import('../home/world/kit/thin.js'); P = await import('../home/world/kit/place.js'); });

const strip = (n, indexed = false) => { const p = [], ix = []; for (let i = 0; i < n; i++) { p.push(i, 0, -0.1, i, 0, 0.1, i, 1, 0); ix.push(i * 3, i * 3 + 1, i * 3 + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (indexed) g.setIndex(ix); return g; };
const palm = () => ({ name: 'palm', prims: [{ geometry: strip(12, true), surface: 'bark' }, { geometry: strip(170), surface: 'leaf' }, { geometry: strip(33), surface: 'straw' }] });
const SKINS = [{ of: ['bark'], colour: () => [1, 1, 1] }, { of: ['leaf', 'straw'], colour: (s) => (s === 'leaf' ? [1, 1, 1] : [3, 2, 1]) }], isLeaf = (s) => s !== 'bark';
const list = (places, tile = 100) => P.makeList(palm(), places, { material: new THREE.MeshBasicNodeMaterial(), skins: SKINS, isLeaf, tile, full: T.FULL });
const eye = (x, y = 0, z = 0) => { const c = new THREE.PerspectiveCamera(); c.position.set(x, y, z); c.updateMatrixWorld(); return c; };
const drawn = (im, c) => { im.updateMatrixWorld(true); im.onBeforeRender(null, null, c); const n = im.geometry.drawRange.count / 3; im.onAfterRender(); return n; };

test('all of the plant is in the one shape, its trunk first', () => {
  const g = list([{ x: 0, z: 0 }]).geometry, a = g.attributes.aLeafAt; assert.equal(g.attributes.position.count, 3 * 215); assert.equal(g.userData.wood, 12);
  for (let i = 0; i < 215; i++) assert.equal(a.getW(i * 3) < 0, i < 12, `triangle ${i}`); });

test('no leaf still due at a distance is past the end of what is drawn', () => {
  const im = list([{ x: 0, z: 0 }]), a = im.geometry.attributes.aLeafAt; for (const d of [100, 170, 300, 640, 5000]) { const n = drawn(im, eye(0, 0, d)); for (let i = n; i < 215; i++) assert.equal(T.sizeAt(d, a.getW(i * 3)), 0, `triangle ${i} at ${d} m`); } });

test('far off, only the trunk and a few leaves are drawn', () => { assert.equal(drawn(list([{ x: 0, z: 0 }]), eye(0, 0, 9000)), 12 + T.countAt(170, 9000) + T.countAt(33, 9000)); });

test('the nearest plant decides, wherever in the list it stands, and not the middle of them all', () => {
  const im = list([{ x: 0, z: 0 }, { x: 3000, z: 0 }]); assert.equal(drawn(im, eye(3000, 0, 60)), 215); assert.ok(drawn(im, eye(1500, 0, 0)) < 60, 'between two far plants nearly nothing is due'); });

test('each plant keeps the number it had in its own tile, which is what its shade goes by', () => {
  const g = list([{ x: 10, z: 10 }, { x: 250, z: 10 }, { x: 20, z: 10 }, { x: 260, z: 10 }]).geometry; assert.deepEqual([...g.attributes.aTone.array], [0, 1, 0, 1]); });

test('a leaf wears its own surface\'s colour and skin', () => {
  const s = list([{ x: 0, z: 0 }]).geometry.attributes.aSkin, seen = new Map(); for (let i = 0; i < s.count; i += 3) { const k = [s.getX(i), s.getY(i), s.getZ(i), s.getW(i)].join(); seen.set(k, (seen.get(k) || 0) + 1); }
  assert.deepEqual([...seen].sort(), [['1,1,1,0', 12], ['1,1,1,1', 170], ['3,2,1,1', 33]]); });

test('every plant stands where it was put', () => { const at = [{ x: 0, z: 0 }, { x: 900, y: 4, z: -70 }], im = list(at), m = new THREE.Matrix4(), v = new THREE.Vector3(); im.updateMatrixWorld(true);
  at.forEach((p, i) => { im.getMatrixAt(i, m); v.setFromMatrixPosition(m).applyMatrix4(im.matrixWorld); assert.ok(v.distanceTo(new THREE.Vector3(p.x, p.y || 0, p.z)) < 1e-3); }); });

test('a surface with no skin is refused', () => { assert.throws(() => P.makeList({ name: 'x', prims: [{ geometry: strip(3), surface: 'glass' }] }, [{ x: 0, z: 0 }], { material: new THREE.MeshBasicNodeMaterial(), skins: SKINS, isLeaf, full: T.FULL }), /no skin/); });
