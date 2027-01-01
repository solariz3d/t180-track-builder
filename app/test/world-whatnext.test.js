'use strict';
// app/home/world/areas/whatnext.js: the place that is made next is the one the eye would miss first.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const at = (p) => import(pathToFileURL(path.join(__dirname, '..', p)).href);

const flat = () => 0, place = (x, z, more = {}) => ({ x, y: 0, z, footprint: { r: 50 }, ...more });
const eye = async (x, z, turn) => { const THREE = await at('vendor/three/build/three.webgpu.js'), c = new THREE.PerspectiveCamera(); c.position.set(x, 2, z); c.rotation.set(0, turn * Math.PI / 180, 0); c.updateMatrixWorld(true); return c; };   // turn 0 looks along -z, 90 along -x

test('what the eye is turned to comes first, and turning changes it', async () => {
  const { createNext } = await at('home/world/areas/whatnext.js'), next = createNext({ at: flat, plan: { north: place(0, -2000), west: place(-2000, 0), south: place(0, 2000) } }), all = ['south', 'west', 'north'];
  assert.equal(next.pick(all, await eye(0, 0, 0)), 'north'); assert.equal(next.pick(all, await eye(0, 0, 90)), 'west'); assert.equal(next.pick(all, await eye(0, 0, 180)), 'south');
  assert.equal(next.pick(['south', 'west'], await eye(0, 0, 0)), 'west', 'nothing before it: the one it would come to first');
});
test('of places the eye is turned to alike, the fixed list decides', async () => {
  const { createNext } = await at('home/world/areas/whatnext.js'), next = createNext({ at: flat, plan: { a: place(100, -2000), b: place(0, -2000) } });
  assert.equal(next.pick(['a', 'b'], await eye(0, 0, 0)), 'a'); assert.equal(next.pick(['b', 'a'], await eye(0, 0, 0)), 'b');
});
test('from the hub, what a wall of rock hides comes after all that shows, also when he looks its way', async () => {
  const { createNext } = await at('home/world/areas/whatnext.js'), wall = (x, z) => (z < -900 && z > -1100 ? 300 : 0), next = createNext({ at: wall, plan: { behind: place(0, -2000), open: place(0, 2000) } });
  await next.learn(['behind', 'open']); assert.deepEqual(next.hidden(), ['behind']); assert.equal(next.pick(['behind', 'open'], await eye(0, 0, 0)), 'open');
  assert.equal(next.pick(['open', 'behind'], await eye(0, -1500, 0)), 'behind', 'out in the land the hub\'s view counts for nothing');
});
test('the place the eye stands at comes before what it looks at', async () => {
  const { createNext } = await at('home/world/areas/whatnext.js'), next = createNext({ at: flat, plan: { far: place(3000, -2000), here: place(3000, 300, { swap: 400 }) } });
  assert.equal(next.pick(['far', 'here'], await eye(3000, 0, 0)), 'here');
});
test('of the real places only the one behind the hub is taken to stand at it, and comes first; the lines, which run everywhere, wait their turn in the list', async () => {
  const { createNext } = await at('home/world/areas/whatnext.js'), P = await at('home/world/areas/plan.js'), I = await at('home/world/areas/index.js'), plan = { ...P.AREAS, ...P.BESIDE }, next = createNext({ at: flat, plan });
  for (const turn of [0, 45, 90, 135, 180, 225, 270, 315]) { assert.equal(next.pick(I.ORDER, await eye(0, 0, turn)), 'protos'); const first = next.pick(I.ORDER.filter((n) => n !== 'protos'), await eye(0, 0, turn)); assert.notEqual(first, 'circuit'); const p = plan[first], g = turn * Math.PI / 180; if (first !== 'lines') assert.ok(-p.x * Math.sin(g) - p.z * Math.cos(g) > 0, `${first} is behind an eye turned ${turn}`); }
});
test('with no eye to ask, or one that looks straight down, it is the fixed list', async () => {
  const { createNext } = await at('home/world/areas/whatnext.js'), next = createNext({ at: flat, plan: { a: place(0, 2000), b: place(0, -2000) } });
  assert.equal(next.pick(['a', 'b'], null), 'a'); const c = await eye(0, 0, 0); c.rotation.set(-Math.PI / 2, 0, 0); c.updateMatrixWorld(true); assert.equal(next.pick(['a', 'b'], c), 'a');
});
test('the loader makes whichever it is told to make next, each once', async () => {
  const I = await at('home/world/areas/index.js'), THREE = await at('vendor/three/build/three.webgpu.js'), made = [], names = ['a', 'b', 'c'];
  const h = I.loadAreas({ ctx: { THREE, sun: () => ({}), breathe: async () => {}, others: {} }, parent: new THREE.Group(), compile: async () => {}, order: names, plan: Object.fromEntries(names.map((n) => [n, { ...place(0, 0), heading: 90 }])),
    modules: Object.fromEntries(names.map((n) => [n, async () => ({ build: async () => { made.push(n); return { group: new THREE.Group() }; } })])), next: (left) => left[left.length - 1] });
  await h.done; assert.deepEqual(made, ['c', 'b', 'a']); assert.deepEqual(Object.keys(h.areas).sort(), names); assert.deepEqual(names, ['a', 'b', 'c'], 'the list it was given is left as it was');
});
test('the round place behind the hub, told where it really stands, comes after the dam the eye is turned to, and first for an eye turned to it', async () => {
  const { createNext } = await at('home/world/areas/whatnext.js'), P = await at('home/world/areas/plan.js'), I = await at('home/world/areas/index.js'), plan = { ...P.AREAS, ...P.BESIDE }, dam = plan.dam, d = Math.hypot(dam.x, dam.z), back = { x: -dam.x / d * 98, z: -dam.z / d * 98, r: 25 };
  const next = createNext({ at: flat, plan, stands: { protos: back } }), to = (x, z) => Math.atan2(-x, -z) * 180 / Math.PI;
  const first = next.pick(I.ORDER, await eye(0, 0, to(dam.x, dam.z))); assert.equal(first, 'dam'); assert.equal(next.pick(I.ORDER, await eye(0, 0, to(back.x, back.z))), 'protos');
});
test('at a car out on the hub\'s rim, the dam it faces comes before the terraces behind, near as they are', async () => {
  const { createNext } = await at('home/world/areas/whatnext.js'), P = await at('home/world/areas/plan.js'), I = await at('home/world/areas/index.js'), plan = { ...P.AREAS, ...P.BESIDE }, x = -28.5, z = -31.7, t = plan.round_terraces;
  assert.ok(Math.hypot(t.x - x, t.z - z) < t.swap, 'near enough for their close version'); const next = createNext({ at: flat, plan, stands: { protos: { x: -90, z: 40, r: 25 } } });
  assert.equal(next.pick(I.ORDER, await eye(x, z, Math.atan2(-(plan.dam.x - x), -(plan.dam.z - z)) * 180 / Math.PI)), 'dam');
});
