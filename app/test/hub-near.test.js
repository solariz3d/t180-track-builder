// hub-near.test.js: node --test app/test/hub-near.test.js. How an area and its full version come in while somebody looks round or flies toward them
// (app/home/world/areas/index.js): everything is compiled first, and no frame draws it before that.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const place = { x: 40, y: 3, z: 0, heading: 90, swap: 100, footprint: { r: 10 } };
const three = () => import('../vendor/three/build/three.core.js'), turn = () => new Promise((r) => setTimeout(r, 0));
// one area whose full version is `full`; its compile waits until go() is called. seen(o): would a frame drawn now draw it?
async function flight({ full, group, compile = () => {}, tick = null }) {
  const THREE = await three(), A = await import('../home/world/areas/index.js'), scene = new THREE.Scene(), g = group || new THREE.Group(), far = new THREE.Group(); let go; const gate = new Promise((r) => { go = r; });
  const h = A.loadAreas({ ctx: { THREE, sun: () => ({}), breathe: async () => {}, others: {} }, parent: scene, compile: async (o) => { compile(o); if (o === full) await gate; }, order: ['a'], plan: { a: place }, modules: { a: async () => ({ build: async () => ({ group: g, far, near: async () => full, tick }) }) } });
  await h.done; const cam = new THREE.PerspectiveCamera(); cam.position.set(40, 3, 20); cam.updateMatrixWorld();
  return { h, g, far, go, tick: () => h.tick(1 / 60, cam), seen: (o) => { let hit = false; scene.traverseVisible((x) => { if (x === o) hit = true; }); return hit; } };
}

test('no frame draws a full version while it is still being compiled, and the far one stays', async () => {
  const { Group, Mesh } = await three(), full = new Group(), part = new Mesh(); full.add(part);
  const f = await flight({ full }); f.tick(); await turn();
  try { for (let k = 0; k < 3; k++) { f.tick(); assert.ok(!f.seen(part), 'drawn half made'); assert.ok(f.seen(f.far), 'a hole where the far one was'); await turn(); } } finally { f.go(); }
  await f.h.settled(); f.tick(); assert.ok(f.seen(part)); assert.ok(!f.seen(f.far));
});

test('a full version is compiled standing where it will be shown', async () => {
  const { Group, Mesh, Vector3 } = await three(), full = new Group(), part = new Mesh(); part.position.set(0, 2, 5); full.add(part); let then = null;
  const at = () => new Vector3().setFromMatrixPosition(part.matrixWorld).toArray().map((v) => Math.round(v * 1e6) / 1e6);
  const f = await flight({ full, compile: (o) => { if (o === full) then = at(); } }); f.go(); f.tick(); await f.h.settled(); f.tick(); f.g.updateMatrixWorld(true);
  assert.deepEqual(then, at()); assert.deepEqual(then.map(Math.round), [40, 5, 5]);
});

test('an area that adds its own full version to its group is held back in the same way', async () => {
  const { Group, Mesh } = await three(), full = new Group(), part = new Mesh(), group = new Group(); full.add(part); full.visible = false; group.add(full);
  const f = await flight({ full, group }); f.tick(); await turn(); f.tick(); const early = f.seen(part); f.go(); await f.h.settled(); f.tick();
  assert.ok(!early, 'drawn half made'); assert.ok(f.seen(part)); assert.equal(group.children.filter((c) => c === full).length, 1);
});

test('what a distance hides is compiled with the rest, and hidden again after', async () => {
  const { Group, Mesh, LOD } = await three(), group = new Group(), lod = new LOD(), close = new Mesh(); lod.addLevel(close, 0); lod.addLevel(new Group(), 900); close.visible = false; group.add(lod); let then = null;
  await flight({ full: new Group(), group, compile: (o) => { if (o === group) then = [close.visible, lod.autoUpdate]; } });
  assert.deepEqual(then, [true, false]); assert.deepEqual([close.visible, lod.autoUpdate], [false, true]);
});

test('a crowd with nobody in it yet is compiled too, and stays hidden', async () => {
  const { Group, Mesh } = await three(), group = new Group(), row = new Mesh(); row.visible = false; group.add(row); let then = null;
  await flight({ full: new Group(), group, compile: (o) => { if (o === group) then = row.visible; } }); assert.equal(then, true); assert.equal(row.visible, false);
});

test('a hub closed while a full version compiles puts nothing of it in the scene', async () => {
  const { Group } = await three(), full = new Group(), f = await flight({ full }); f.tick(); await turn(); f.h.dispose(); f.go(); await turn(); await turn();
  assert.ok(!f.seen(full)); assert.ok(!f.g.children.includes(full));
});
