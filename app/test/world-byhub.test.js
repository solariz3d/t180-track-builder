'use strict';
// app/home/world/areas/byhub.js: a place far off is made only as it shows from the hub, and every eye the hub has stays near enough for that (noclip.js, walk/walker.js).
const { test } = require('node:test'), assert = require('node:assert/strict'), path = require('path'), { pathToFileURL } = require('url');
const at = (p) => import(pathToFileURL(path.join(__dirname, '..', p)).href), B = at('home/world/areas/byhub.js'), T = at('vendor/three/build/three.webgpu.js');
const { stayIn, STAY, createNoclip } = require('../home/world/noclip.js'), { createRig } = require('../camera/cameras.js');
const turn = async (n = 60) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };

test('the flight and the places go by the same numbers', async () => { const { STAY: S } = await B; assert.equal(STAY.r, S.r); assert.equal(STAY.top, S.top); S.to.forEach((v, i) => assert.ok(Math.abs(v - STAY.to[i]) < 0.01)); });
test('the free camera never leaves the hub, however fast and long it flies, and comes back freely', async () => {
  const { nearest } = await B;
  for (const way of [[1, 0, 0], [-1, 0.2, 0], [0, 0, -1], [0.3, 0, 1], [0.01, 1, 0]]) { const nc = createNoclip({ createRig }); nc.enter([0, 2, 0], [way[0], 2 + way[1], way[2]]); nc.wheel(30); let eye;
    for (let i = 0; i < 600; i++) { nc.down('KeyW', { repeat: i > 0, shift: true }); ({ eye } = nc.frame(0.1)); } assert.ok(nearest({ x: eye[0], y: Math.max(0, eye[1]), z: eye[2] }) < 0.02, `${way} -> ${eye}`);
    nc.up('KeyW'); nc.down('KeyS'); const back = nc.frame(0.01).eye; assert.ok(Math.hypot(...back.map((v, i) => v - eye[i])) > 5, 'back in at its full speed'); } });
test('far from the edge a step is left as it is; near it the way out grows slower and never turns round', () => {
  assert.deepEqual(stayIn([0, 2, 0], [30, 5, 0]).map((v) => +v.toFixed(9)), [30, 5, 0]);
  let p = [100, 2, 0], step = Infinity; for (let i = 0; i < 50; i++) { const q = stayIn(p, [p[0] + 5, 2, 0]), d = q[0] - p[0]; assert.ok(d > 0 && d <= step + 1e-9); step = d; p = q; } assert.ok(step < 0.5); });
test('on foot he comes to stand before the bound and is not put back beside his car', async () => {
  const { createWalker } = await at('home/world/walk/walker.js'), w = createWalker([{ kind: 'disc', name: 'floor', x: 0, z: 0, r: 200, y0: -1, y1: 0 }], { back: { x: 0, y: 0, z: 0 }, bound: 126 }); w.spawn({ x: 100, y: 0, z: 0 });
  for (let i = 0; i < 4000; i++) w.tick({ wx: 1, wz: 0, forward: true, sprint: true }); const { x } = w.state(); assert.ok(x > 118 && x < 126, `${x}`); });
test('a shadow picture is as fine as a pixel from the hub, and never finer than it was', async () => { const { shadowSize } = await B;
  assert.equal(shadowSize({ center: [-3215, 4, 1676], radius: 58, size: 2048 }), 256); assert.equal(shadowSize({ center: [0, 0, 100], radius: 50, size: 2048 }), 2048); assert.equal(shadowSize({ center: [0, 0, -9000], radius: 5, size: 64 }), 64); });

const piece = async (z, far = true) => { const THREE = await T, l = new THREE.LOD(), near = new THREE.Mesh(new THREE.BoxGeometry()), away = far ? new THREE.Mesh(new THREE.BoxGeometry()) : new THREE.Group(); l.addLevel(near, 0); l.addLevel(away, 300); l.position.set(0, 0, z); l.updateMatrixWorld(true); return { l, near, away }; };
test('a piece loses its near version only where no eye comes near enough to it', async () => { const { thin } = await B, a = await piece(-2000), b = await piece(-400);
  assert.equal(thin(a.l), 1); assert.equal(a.l.children.length, 1); assert.ok(a.l.children[0] === a.away && a.away.visible); assert.equal(thin(b.l), 0); assert.equal(b.l.children.length, 2); });
test('a piece that has nothing for a far version keeps the near one till its shadow is drawn', async () => { const { thin } = await B, a = await piece(-2000, false); assert.equal(thin(a.l), 0); assert.equal(thin(a.l, { empty: true }), 1); assert.ok(a.l.children.length === 1 && a.l.children[0] === a.away); });

async function world() { const THREE = await T, I = await at('home/world/areas/index.js'), scene = new THREE.Scene(), log = [], row = (z) => ({ x: 0, y: 0, z, heading: 0, swap: 500, footprint: { r: 50 } }); let few = true;
  const h = I.loadAreas({ ctx: { THREE, sun: () => ({}), breathe: async () => {}, others: {} }, parent: scene, compile: async () => {}, order: ['a', 'b'], byHub: () => few, plan: { a: row(-3000), b: row(-300) },
    modules: Object.fromEntries(['a', 'b'].map((n) => [n, async () => ({ build: async () => { log.push(`made ${n}`); return { group: new THREE.Group(), far: new THREE.Group(), near: async () => { log.push(`near ${n}`); return new THREE.Group(); }, dispose: () => log.push(`freed ${n}`) }; } })])) });
  return { h, scene, log, out: () => { few = false; h.whole(); } }; }
test('by the hub nobody waits for the close version of a place far off, and it is never made; one near by has its own', async () => { const { h, log } = await world(); await h.done; assert.equal(h.near('a', true), true); h.near('b', true); h.nearAt([0, 0, -3000], true); await turn(); assert.deepEqual(log, ['made a', 'made b', 'near b']); });
test('when somebody goes out into the land each place is made again, whole, and the first goes as the second comes', async () => { const { h, scene, log, out } = await world(); await h.done; assert.equal(scene.children.length, 2);
  out(); await h.done; assert.equal(scene.children.length, 2); assert.equal(h.near('a', true), false); await turn(); assert.deepEqual(log.filter((l) => / a$/.test(l)), ['made a', 'made a', 'freed a', 'near a']); assert.ok(!h.info().areas.a.few);
  out(); await h.done; assert.equal(log.filter((l) => l === 'made a').length, 2, 'and only once'); });
