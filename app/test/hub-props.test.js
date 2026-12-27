// hub-props.test.js: node --test app/test/hub-props.test.js
// THE THINGS PEOPLE LEFT IN THE DESERT (app/home/world/props/): whatever a place asks for stands there, the ones made in Blender too: their nodes are in their files, near and light, in the paint that was asked for.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), url = require('url');
const { readGlb } = require('../../tools/hub-assets.cjs');
const WORLD = path.join(__dirname, '../home/world'), at = (f) => import(url.pathToFileURL(path.join(WORLD, f)).href);
const WAYS = [{}, { open: true }, { lying: true }, { standing: true }, { paint: 'teal' }];
const stood = async (name, o) => { const { PROPS, Works, rnd } = await at('props/index.js'), w = new Works(); w.stands = []; PROPS[name].make(w, { ...o, seed: 1, r: rnd(1) }); return w; };

test('every thing puts something down, whichever way it is asked for', async () => {
  const { PROPS } = await at('props/index.js'); for (const name of Object.keys(PROPS)) for (const o of WAYS) { const w = await stood(name, o); assert.ok(w.of.size + w.stands.length > 0, `${name} ${JSON.stringify(o)}`); }
});
test('what is stood from a file is in that file, its light shape beside it and its two pictures', async () => {
  const { PROPS } = await at('props/index.js'), names = new Map(); for (const name of Object.keys(PROPS)) for (const o of WAYS) for (const { set, node } of (await stood(name, o)).stands) {
    if (!names.has(set.file)) names.set(set.file, readGlb(fs.readFileSync(path.join(WORLD, 'assets', set.file))).json.nodes.map((n) => n.name)); for (const n of [node, `${node}_far`]) assert.ok(names.get(set.file).includes(n), `${name}: ${n} in ${set.file}`);
    for (const k of ['c', 'n']) assert.ok(fs.existsSync(path.join(WORLD, 'assets', `${set.sheet}_${k}.dds`)), `${set.sheet}_${k}.dds`); }
  assert.ok(names.size > 0);
});
test('every shape the breakers\' yard stands is in its file, its light shape beside it', async () => {
  const { Works } = await at('props/index.js'), { yard } = await at('areas/breakers/index.js'), w = new Works(); w.stands = []; w.ground = () => 0; await yard(w, w.ground, {}); const files = new Map(); assert.ok(w.stands.some((q) => q.set.file === 'props_yard/yard.glb'));
  for (const { set, node } of w.stands) { if (!files.has(set.file)) files.set(set.file, new Set(readGlb(fs.readFileSync(path.join(WORLD, 'assets', set.file))).json.nodes.map((n) => n.name))); for (const n of [node, `${node}_far`]) assert.ok(files.get(set.file).has(n), `${n} in ${set.file}`); }
});
test('a thing keeps the size its row states, to a hand\'s width', async () => {
  const { PROPS } = await at('props/index.js'); for (const name of ['barrel', 'tyre', 'crate', 'chair', 'table', 'engine', 'rim', 'jerrycan']) { const lo = [9, 9, 9], hi = [-9, -9, -9];
    for (const { set, node } of (await stood(name, {})).stands) { const { json } = readGlb(fs.readFileSync(path.join(WORLD, 'assets', set.file))), n = json.nodes.find((q) => q.name === node); for (const p of json.meshes[n.mesh].primitives) { const a = json.accessors[p.attributes.POSITION]; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], a.min[i]); hi[i] = Math.max(hi[i], a.max[i]); } } }
    PROPS[name].size.forEach((s, i) => assert.ok(Math.abs(hi[i] - lo[i] - s) < 0.1, `${name}: ${(hi[i] - lo[i]).toFixed(2)} m one way, ${s} in its row`)); assert.ok(Math.abs(lo[1]) < 0.03, `${name} has its foot at ${lo[1]}`); }
});
test('a paint is said as it was asked for, and a thing with no paint keeps the sheet\'s own colours', async () => {
  const { paintOf } = await at('props/made.js'), THREE = await at('../../vendor/three/build/three.webgpu.js'), m = new THREE.Matrix4(); assert.equal(paintOf(null, 4, m)[3], 0); assert.equal(paintOf([0.5, 0.2, 0.1], 4, m)[3], 4);
  assert.deepEqual((await stood('barrel', { paint: 'teal' })).stands.map((q) => q.paint), ['old teal', 'old teal']); assert.deepEqual((await stood('barrel', { paint: 'teal', open: true })).stands.map((q) => q.node), ['barrel']);
});
test('a heap stands each of its copies where its place is, turned with it', async () => {
  const { byNode } = await at('props/made.js'), THREE = await at('../../vendor/three/build/three.webgpu.js'), { stands } = await stood('tyre', { mid: true }), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
  const [{ copies }] = byNode(stands, [[5, 1, 2], [7, 2, 3]].map((p) => new THREE.Matrix4().compose(new THREE.Vector3(...p), q, new THREE.Vector3(1, 1, 1)))); assert.equal(copies.length, 2); const p = new THREE.Vector3(0, 0.105, 0).applyMatrix4(copies[1].m); assert.ok(p.distanceTo(new THREE.Vector3(7, 2, 3)) < 1e-6);
});
test('a place that makes itself has its things in full near by, and light in plain paint among its far shapes', async () => {
  const { PROPS, Works, rnd, standing } = await at('props/index.js'), THREE = await at('../../vendor/three/build/three.webgpu.js'), w = new Works({ plain: true }); w.stands = []; for (const n of ['pump', 'oldpump']) PROPS[n].make(w, { paint: 'old red', seed: 1, r: rnd(1) });
  const shape = (name) => ({ name, tris: 100, prims: [{ surface: 'sheet', geometry: new THREE.BoxGeometry() }] }), names = ['pump', 'pump_far', 'pump_old', 'pump_old_far'], kit = { load: async () => Object.fromEntries(names.map((n) => [n, shape(n)])), baked: (part, copies, o) => { const g = new THREE.Group(); g.userData = { near: part.name, far: o.far.name, copies: copies.length }; return g; } };
  const stood = await standing(w, kit); assert.deepEqual([...stood.near({}, 'here')].map((g) => g.userData), [{ near: 'pump', far: 'pump_far', copies: 1 }, { near: 'pump_old', far: 'pump_old_far', copies: 1 }]); assert.equal(stood.tris, 200);
  assert.ok(w.away.has('red'), 'the old pump is plain red from afar: a stop has no "old red"'); assert.ok(w.away.has('enamel'), 'the other is white from afar, though its cap is red');
});
test('two places\' things from one sheet share a graph', async () => {
  const THREE = await at('../../vendor/three/build/three.webgpu.js'), [S, W, L, Sh] = await Promise.all(['surface', 'worn', 'light', 'shadow'].map((f) => at(`kit/${f}.js`))), was = globalThis.fetch; globalThis.fetch = () => new Promise(() => {});
  try { const rows = W.openShadowRows({ readAt: Sh.readAt, readLamps: Sh.readLamps }), table = JSON.parse(fs.readFileSync(path.join(WORLD, 'assets/kit/surfaces.json'), 'utf8')), s = S.makeSurfaces({ base: 'http://x/kit/', table, light: L.makeLight({ toSun: new THREE.Vector3(0, 1, 0) }), shadows: rows });
    const place = (x) => { const q = Sh.makeShadow({ center: [x, 0, 0], radius: 20 }); rows.enter(q); return q; }, a = s.baked('props_small/small', { shadow: place(1) }), b = s.baked('props_small/small', { shadow: place(2) }); assert.notEqual(a, b); assert.equal(a.customProgramCacheKey(), b.customProgramCacheKey()); assert.throws(() => s.baked('../x')); } finally { globalThis.fetch = was; }
});
