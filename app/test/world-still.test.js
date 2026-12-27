// world-still.test.js: node --test app/test/world-still.test.js. Still things left alone (app/home/world/still.js) and the areas' loader that
// freezes a place as it comes in (app/home/world/areas/index.js), on three's own objects with no DOM and no GPU: what is frozen is passed by,
// what moves is never frozen, and a thing added or moved later stands right.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
let THREE, S, A;
test.before(async () => { THREE = await import('../vendor/three/build/three.core.js'); S = await import('../home/world/still.js'); A = await import('../home/world/areas/index.js'); });

const at = (o) => { const e = o.matrixWorld.elements; return [e[12], e[13], e[14]].map((x) => +x.toFixed(6)); };
// a scene with a group of n boxes at (10, 0, 0), each child k at local x = k
const world = (n = 3) => { const scene = new THREE.Scene(), g = new THREE.Group(); g.name = 'place'; g.position.set(10, 0, 0);
  for (let k = 0; k < n; k++) { const m = new THREE.Mesh(); m.name = 'box' + k; m.position.x = k; g.add(m); } scene.add(g); return { scene, g }; };
const frame = (scene) => scene.updateMatrixWorld();   // what three does at the head of every drawing of the scene
// how many objects the walk works out in one frame: every one whose own walk is entered
const walked = (scene) => { let n = 0; const seen = []; scene.traverse((o) => { const own = Object.prototype.hasOwnProperty.call(o, 'updateMatrixWorld') ? o.updateMatrixWorld : null, base = own || Object.getPrototypeOf(o).updateMatrixWorld;
    seen.push([o, own]); o.updateMatrixWorld = function (f) { if (!own) n++; return base.call(this, f); }; });
  frame(scene); for (const [o, own] of seen) { if (own) o.updateMatrixWorld = own; else delete o.updateMatrixWorld; } return n; };

test('a frozen group stands where it stood, and the walk passes it and all under it by', () => {
  const { scene, g } = world(); frame(scene); const before = walked(scene);
  S.freeze(g);
  assert.deepEqual(at(g.children[2]), [12, 0, 0]); assert.equal(before, 5); assert.equal(walked(scene), 1);
});

test('a group that sleeps while hidden is passed by with all under it, and stands right in the frame that shows it, whatever moved meanwhile', () => {
  const { scene, g } = world(); g.children[2].matrixAutoUpdate = false; g.children[2].updateMatrix(); S.sleeps(g); frame(scene); assert.deepEqual(at(g.children[1]), [11, 0, 0]);
  g.visible = false; assert.equal(walked(scene), 1);
  g.children[1].position.y = 5; g.position.x = 20; frame(scene); assert.deepEqual(at(g.children[1]), [11, 0, 0]);
  g.visible = true; frame(scene); assert.deepEqual(at(g.children[1]), [21, 5, 0]); assert.deepEqual(at(g.children[2]), [22, 0, 0]);
  g.children[1].position.y = 6; frame(scene); assert.deepEqual(at(g.children[1]), [21, 6, 0]);
});

test('a frozen thing that is moved stays where it stood until it is told to stand, and then stands right', () => {
  const { scene, g } = world(); S.freeze(g);
  g.children[1].position.y = 5; frame(scene); assert.deepEqual(at(g.children[1]), [11, 0, 0]);
  S.stand(g.children[1]); assert.deepEqual(at(g.children[1]), [11, 5, 0]); assert.ok(S.frozen(g));
});

test('a thing added under a frozen group and worked out by whoever adds it stands right, and stays right through later frames', () => {
  const { scene, g } = world(); S.freeze(g);
  const late = new THREE.Mesh(); late.position.set(0, 2, 0); g.add(late); late.updateMatrixWorld(true);
  frame(scene); frame(scene); assert.deepEqual(at(late), [10, 2, 0]);
});

test('watch finds a child added to a frozen holder with no word from the adder, and works it out', () => {
  const { scene, g } = world(); S.freeze(g);
  const late = new THREE.Mesh(); late.position.set(0, 3, 0); g.add(late); frame(scene);
  assert.deepEqual(at(late), [0, 0, 0]); assert.equal(S.watch(g), 1); assert.deepEqual(at(late), [10, 3, 0]); assert.equal(S.watch(g), 0);
});

test('a mover is never frozen: it moves each frame, with all under it, and what holds it is left to the walk', () => {
  const { scene, g } = world(4), arm = g.children[1], hand = new THREE.Mesh(); hand.position.x = 1; arm.add(hand);
  const done = S.freezeBut(g, (o) => o.name === 'box1');
  assert.deepEqual(done.map((o) => o.name).sort(), ['box0', 'box2', 'box3']); assert.ok(!S.frozen(g) && !S.frozen(arm) && !S.frozen(hand));
  for (let k = 1; k <= 3; k++) { arm.position.y = k; frame(scene); assert.deepEqual(at(arm), [11, k, 0]); assert.deepEqual(at(hand), [12, k, 0]); }
});

test('with no mover under it the whole group is frozen as one', () => {
  const { g } = world(); assert.deepEqual(S.freezeBut(g, () => false), [g]);
});

test('thaw gives a thing back to the walk', () => {
  const { scene, g } = world(); S.freeze(g); S.thaw(g);
  g.children[0].position.z = 4; frame(scene); assert.deepEqual(at(g.children[0]), [10, 0, 4]);
});

test('the switch lets the walk through every frozen thing, and back', () => {
  const { scene, g } = world(); S.freeze(g);
  try { S.still.on(false); g.children[0].position.z = 4; frame(scene); assert.deepEqual(at(g.children[0]), [10, 0, 4]); } finally { S.still.on(true); }
  g.children[0].position.z = 9; frame(scene); assert.deepEqual(at(g.children[0]), [10, 0, 4]);
});

// ---- the areas' loader: a place frozen as it comes in ----
const place = (x) => ({ x, y: 0, z: 0, heading: 0, swap: 100, footprint: { cx: 0, cz: 0 } });
const areaOf = ({ tick = null, near = false, sunny = false } = {}) => { const group = new THREE.Group(), fixed = new THREE.Mesh(), turner = new THREE.Mesh(), dial = new THREE.Mesh(); fixed.position.x = 1; turner.name = 'turner'; group.add(fixed, turner, dial);
  const close = new THREE.Group(), inner = new THREE.Mesh(); inner.position.y = 7; close.add(inner);
  return { group, fixed, turner, dial, inner, footprints: [], tick: tick ? (dt) => { turner.position.y += 1; } : null, ...(near ? { near: async () => close, far: new THREE.Group() } : {}), ...(sunny ? { setSun: (s) => { dial.position.y = s.el; } } : {}), dispose() {} }; };
const loaded = async (made, moves) => { const parent = new THREE.Group(), scene = new THREE.Scene(); scene.add(parent); let el = 10;
  const ctx = { THREE, sun: () => ({ el }), breathe: async () => {}, alive: () => true, others: {} }, plan = Object.fromEntries(Object.keys(made).map((n, k) => [n, place(100 * (k + 1))]));
  const L = A.loadAreas({ ctx, parent, compile: async () => {}, order: Object.keys(made), modules: Object.fromEntries(Object.entries(made).map(([n, r]) => [n, async () => ({ build: async () => r })])), plan, moves });
  await L.done; return { L, scene, sun: (v) => { el = v; L.setSun({ el }); } }; };

test('a place that comes in stands at its own spot and is frozen whole when it has no tick', async () => {
  const quiet = areaOf(), { scene } = await loaded({ quiet }); frame(scene);
  assert.deepEqual(at(quiet.group), [100, 0, 0]); assert.deepEqual(at(quiet.fixed), [100, 0, -1]); assert.ok(S.frozen(quiet.group));   // (the loader turns a place's +z to its heading)
});

test('a place that ticks is left to the walk, and what its tick moves is seen every frame', async () => {
  const busy = areaOf({ tick: true }), { L, scene } = await loaded({ busy }), cam = new THREE.PerspectiveCamera(); cam.updateMatrixWorld();
  assert.ok(!S.frozen(busy.group));
  for (let k = 1; k <= 3; k++) { L.tick(0.01, cam); frame(scene); assert.deepEqual(at(busy.turner), [100, k, 0]); }
});

test('a place that ticks and names its movers is frozen but for them', async () => {
  const busy = areaOf({ tick: true }), { L, scene } = await loaded({ busy }, { busy: (o) => o.name === 'turner' }), cam = new THREE.PerspectiveCamera(); cam.updateMatrixWorld();
  assert.ok(S.frozen(busy.fixed) && !S.frozen(busy.turner) && !S.frozen(busy.group));
  L.tick(0.01, cam); frame(scene); assert.deepEqual(at(busy.turner), [100, 1, 0]);
});

test('a near version that comes in later stands right under a frozen place', async () => {
  const quiet = areaOf({ near: true }), { L, scene } = await loaded({ quiet });
  assert.equal(L.near('quiet', true), false); await L.settled(); frame(scene);
  assert.equal(L.near('quiet'), true); assert.deepEqual(at(quiet.inner), [100, 7, 0]);
});

test('what a frozen place turns to the sun stands right after the sun moves', async () => {
  const quiet = areaOf({ sunny: true }), { scene, sun } = await loaded({ quiet }); frame(scene);
  assert.deepEqual(at(quiet.dial), [100, 10, 0]); sun(35); frame(scene); assert.deepEqual(at(quiet.dial), [100, 35, 0]);
});
