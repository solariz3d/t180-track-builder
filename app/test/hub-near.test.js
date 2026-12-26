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

// ---- under an idle shot: the versions are chosen from one still eye (choosing.js) ----
const eyeAt = (THREE, x) => { const c = new THREE.PerspectiveCamera(); c.position.set(x, 3, 0); c.updateMatrixWorld(); return c; };
test('whether every full version an eye would see is in can be asked, and those that are not asked for, before the eye is there', async () => {
  const { Group } = await three(), full = new Group(), f = await flight({ full });
  assert.equal(f.h.nearAt([1000, 3, 0]), true, 'far from it nothing is missing'); assert.equal(f.h.nearAt([60, 3, 0]), false); await turn(); assert.equal(f.h.areas.a.asked, false, 'asking whether is not asking for');
  assert.equal(f.h.nearAt([60, 3, 0], true), false); f.go(); await f.h.settled(); assert.equal(f.h.nearAt([60, 3, 0]), true);
});
test('a full version that could not be made is not waited for', async () => {
  const { Group } = await three(), full = new Group(), was = console.error; console.error = () => {};
  try { const f = await flight({ full, compile: (o) => { if (o === full) throw new Error('no shader'); } }); f.h.nearAt([60, 3, 0], true); f.go(); await f.h.settled(); assert.equal(f.h.nearAt([60, 3, 0]), true); } finally { console.error = was; }
});
test('while the eye to choose by is not the camera that draws, no full version is asked for on the way, and a place is told both', async () => {
  const THREE = await three(), told = [], f = await flight({ full: new THREE.Group(), tick: (dt, o) => told.push([o.camera, o.seen]) }), by = eyeAt(THREE, 60), cam = eyeAt(THREE, 50);
  f.h.tick(1 / 60, by, cam); await turn(); assert.equal(f.h.areas.a.asked, false); assert.deepEqual(told, [[by, cam]]); f.h.tick(1 / 60, cam); assert.equal(f.h.areas.a.asked, true); f.go(); await f.h.settled();
});
test('a piece with two versions keeps the one it has from the still eye, however the camera moves, and goes by the camera again when it is let go', async () => {
  const THREE = await import('../vendor/three/build/three.webgpu.js'), { Lod } = await import('../home/world/kit/place.js'), { holdEye, freeEye } = await import('../home/world/choosing.js');
  const near = new THREE.Group(), l = new Lod(); l.addLevel(near, 0); l.addLevel(new THREE.Group(), 100); l.looks = Infinity; l.updateMatrixWorld();
  const cam = eyeAt(THREE, 150), other = eyeAt(THREE, 50), go = (x) => { cam.position.x = x; cam.updateMatrixWorld(); l.update(cam); return near.visible; };
  assert.equal(go(150), false); holdEye(cam, { pos: [120, 3, 0], dir: [-1, 0, 0], fov: 30 });
  try { for (const x of [110, 90, 40, 5]) assert.equal(go(x), false, `at ${x} m`); l.update(other); assert.equal(near.visible, true, 'another camera chooses by itself'); freeEye(other); assert.equal(go(40), false, 'and does not let go of this one'); } finally { freeEye(cam); }
  assert.equal(go(40), true);
});

test('a place that is ready stays hidden, whatever its own tick does, until it may be seen; it stands right under the desert all the while, and says it is shown only then', async () => {
  const THREE = await three(), A = await import('../home/world/areas/index.js'), scene = new THREE.Scene(), g = new THREE.Group(), part = new THREE.Mesh(new THREE.BoxGeometry(4, 80, 4)); part.position.set(0, 0, 90); part.geometry.computeBoundingSphere(); g.add(part); let said = 0, seenBy = null, waits = null;
  const h = A.loadAreas({ ctx: { THREE, sun: () => ({}), breathe: async () => {}, others: {} }, parent: scene, compile: async () => {}, order: ['a'], plan: { a: place }, arrive: { wait: (q) => { waits = q; } }, modules: { a: async () => ({ build: async () => ({ group: g, shown: () => { said++; }, tick: () => { seenBy = g.visible; g.visible = true; } }) }) } });
  await h.done; const cam = new THREE.PerspectiveCamera(); cam.updateMatrixWorld(); assert.equal(g.visible, false); assert.equal(g.parent, scene); assert.equal(said, 0);
  assert.ok(waits.r > 120 && waits.r < 140 && Math.abs(waits.x - 40) < 1e-6 && waits.near === 100, 'a ball round all of it, its far piece too');
  h.tick(1 / 60, cam); assert.equal(seenBy, true, 'its tick finds it as ever'); assert.equal(g.visible, false); waits.show(); assert.equal(g.visible, true); assert.equal(said, 1); h.tick(1 / 60, cam); assert.equal(g.visible, true);
});

test('a place whose row stands elsewhere than it does waits by the ball it gives itself', async () => {
  const THREE = await three(), A = await import('../home/world/areas/index.js'); let waits = null; const ball = { x: 300, y: 5, z: 0, r: 30 };
  const h = A.loadAreas({ ctx: { THREE, sun: () => ({}), breathe: async () => {}, others: {} }, parent: new THREE.Scene(), compile: async () => {}, order: ['a'], plan: { a: { ...place, x: 0, z: 0, footprint: { r: 400 } } }, arrive: { wait: (q) => { waits = q; } }, modules: { a: async () => ({ build: async () => ({ group: new THREE.Group(), ball }) }) } });
  await h.done; assert.deepEqual([waits.x, waits.y, waits.z, waits.r], [300, 5, 0, 30]);
});
