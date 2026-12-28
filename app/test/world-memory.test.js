'use strict';
// world-memory.test.js: node --test app/test/world-memory.test.js. What the hub's page no longer holds: a shape's numbers once the card has them (app/home/world/letgo.js), and what stands beside the roads until the
// eye comes near (roadside/index.js, outside/made_ask.js).
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), { pathToFileURL } = require('url');
const at = (p) => import(pathToFileURL(path.join(__dirname, '..', p)).href), turn = () => new Promise((r) => setTimeout(r, 0));
const quietly = async (f) => { const was = [console.warn, console.error], said = []; console.warn = console.error = (m) => said.push(String(m)); try { return [await f(), said]; } finally { [console.warn, console.error] = was; } };
// a card that has what it was given
const card = () => { const has = new Map(); return { has, renderer: { backend: { has: (a) => has.has(a), get: (a) => has.get(a) } }, take: (g) => { for (const a of [...Object.values(g.attributes), g.index]) if (a) has.set(a.isInterleavedBufferAttribute ? a.data : a, { buffer: {} }); } }; };
const N = 2000, bag = (x, mat = 'stone', level = 'near') => { const position = new Float32Array(3 * N), index = new Uint32Array(N); for (let i = 0; i < N; i++) { position.set([x + (i % 7), i % 5, 100 + (i % 3)], 3 * i); index[i] = (i * 7) % N; } return { mat, level, key: 0, list: [{ position, normal: new Float32Array(3 * N).fill(1), uv: new Float32Array(2 * N), aLamp: new Float32Array(4 * N), aMark: new Float32Array(4 * N), index }] }; };
const slim = async (b) => { const { slimmed } = await at('home/world/roadside/index.js'); return { ...b, list: [slimmed(b.list[0])], joined: true, slim: true }; };

// ---- letgo.js ----
test('a shape given free is emptied once the card has it, and not before', async () => {
  const THREE = await at('vendor/three/build/three.webgpu.js'), { createLetGo, mayGo } = await at('home/world/letgo.js'), c = card(), go = createLetGo({ renderer: c.renderer, roots: () => [] }), g = new THREE.SphereGeometry(1, 40, 40), own = new THREE.SphereGeometry(1, 40, 40), n = g.attributes.position.count;
  mayGo(g); c.take(own); go.sweep(); assert.equal(g.attributes.position.array.length, 3 * n); c.take(g); assert.ok(go.sweep() > 4096); assert.equal(g.attributes.position.array.length, 0); assert.equal(g.attributes.position.count, n); assert.equal(own.attributes.position.array.length, 3 * n, 'one nobody gave free stays');
});
test('two shapes with their numbers in one buffer are both still known by the table of what is hidden', async () => {
  const THREE = await at('vendor/three/build/three.webgpu.js'), { createLetGo, mayGo } = await at('home/world/letgo.js'), { wordOf } = await at('home/world/outside/seen.js'), c = card(), go = createLetGo({ renderer: c.renderer, roots: () => [] }), data = new THREE.InterleavedBuffer(Float32Array.from({ length: 9000 }, (_, i) => Math.sin(i) * 50), 3);
  const pieces = [0, 1].map((i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.InterleavedBufferAttribute(data, 3, 0)); const m = new THREE.Mesh(g); m.name = `p${i}`; m.updateMatrixWorld(); mayGo(g); return m; }), was = pieces.map(wordOf); c.take(pieces[0].geometry); go.sweep(); assert.equal(data.array.length, 0); assert.ok(was[0] && was[0] !== was[1]); assert.deepEqual(pieces.map(wordOf), was);
});
test('what a shape has for each copy stays, unless its maker gives that too', async () => {
  const THREE = await at('vendor/three/build/three.webgpu.js'), { createLetGo, mayGo } = await at('home/world/letgo.js'), c = card(), go = createLetGo({ renderer: c.renderer, roots: () => [] }), make = (o) => { const g = new THREE.SphereGeometry(1, 40, 40); g.setAttribute('aSeat', new THREE.InstancedBufferAttribute(new Float32Array(8000), 4)); c.take(mayGo(g, o)); return g; };
  const a = make(), b = make({ instanced: true }); go.sweep(); assert.deepEqual([a, b].map((g) => g.attributes.aSeat.array.length), [8000, 0]);
});

// ---- beside the roads ----
const road = async (read) => { const THREE = await at('vendor/three/build/three.webgpu.js'), I = await at('home/world/roadside/index.js'), { toldOf } = await at('home/world/outside/made.js'), near = await slim(bag(0)), far = { mat: 'stone', level: 'far', key: 0, joined: true, list: [bag(0).list[0]] }, mats = { stone: new THREE.MeshBasicMaterial(), halo: new THREE.MeshBasicMaterial() };
  const { whole } = await at('home/world/roadside/lay.js'), all = whole(I.standing({ bags: [far, near], halos: [] }, mats)), it = whole(I.standing({ bags: [far], halos: [], later: { list: [toldOf(near)], read: read || (async () => ({ ...near.list[0] })) } }, mats)) /* (stand() looks round at once, and what is near is read) */, find = (s) => s.group.children.find((o) => /near$/.test(o.name)); return { THREE, it, near: find(it), was: find(all), piece: near.list[0] }; };
test('a piece not read yet has the bounds, the size and the word of the whole one, and no numbers', async () => {
  const { near, was } = await road(), { wordOf } = await at('home/world/outside/seen.js'), A = near.geometry, B = was.geometry; for (const o of [near, was]) o.updateMatrixWorld(true);
  assert.deepEqual(A.boundingBox, B.boundingBox); assert.deepEqual(A.boundingSphere, B.boundingSphere); assert.equal(A.index.count, B.index.count); assert.equal(A.index.array.length, 0); assert.deepEqual(Object.keys(A.attributes).sort(), Object.keys(B.attributes).sort());
  for (const k in A.attributes) { assert.equal(A.attributes[k].count, B.attributes[k].count, k); assert.equal(A.attributes[k].array.constructor, B.attributes[k].array.constructor, k); assert.equal(A.attributes[k].normalized, B.attributes[k].normalized, k); assert.equal(A.attributes[k].array.length, 0, k); } assert.ok(wordOf(was)); assert.equal(wordOf(near), wordOf(was));
});
test('it is read before the eye needs it, is seen from afar till it is there, and its numbers are the same', async () => {
  let let_in; const wait = new Promise((r) => { let_in = r; }), R = await road(async () => { await wait; return { ...R.piece }; }), { it, near, was, THREE } = R, eye = (d) => new THREE.Vector3(3, 2, 102 + d);
  it.look(eye(900)); assert.equal(it.deep().out, 1); it.look(eye(500)); assert.equal(it.deep().coming, 1); it.look(eye(100)); assert.equal(near.visible, false); assert.equal(it.whole(), false); assert.ok(it.group.children.some((o) => /far$/.test(o.name) && o.visible), 'seen as from afar meanwhile');
  let_in(); await turn(); it.look(eye(100)); assert.equal(near.visible, true); assert.equal(it.whole(), true); for (const k in was.geometry.attributes) assert.deepEqual(near.geometry.attributes[k].array, was.geometry.attributes[k].array, k); assert.deepEqual(near.geometry.index.array, was.geometry.index.array);
});
test('once the eye has been away for a while it is let go, the card\'s copy with it, and it comes again as the same shape', async () => {
  const { it, near, THREE } = await road(), eye = (d) => new THREE.Vector3(3, 2, 102 + d), g = near.geometry, real = performance.now.bind(performance); let on = 0, freed = 0; g.addEventListener('dispose', () => { freed++; }); performance.now = () => real() + on;
  try { it.look(eye(100)); await turn(); it.look(eye(100)); it.look(eye(2000)); it.look(eye(2000)); assert.equal(it.deep().in, 1, 'not at once'); on = 11000; it.look(eye(2000)); assert.equal(it.deep().out, 1); assert.equal(freed, 1); assert.equal(g.attributes.position.array.length, 0);
    it.look(eye(100)); await turn(); it.look(eye(100)); assert.equal(near.visible, true); assert.equal(near.geometry, g); assert.equal(g.attributes.position.array.length, 3 * N); } finally { performance.now = real; }
});
test('one that cannot be read stays as it is from afar, is said once, and nobody waits for it', async () => {
  const { it, near, THREE } = await road(async () => { throw new Error('spoiled'); }), e = new THREE.Vector3(3, 2, 200), [, said] = await quietly(async () => { it.look(e); await turn(); it.look(e); it.look(e); }); assert.equal(it.deep().lost, 1); assert.equal(near.visible, false); assert.equal(it.whole(), true); assert.equal(said.length, 1); assert.match(said[0], /spoiled/);
});

// ---- the copy on the disk ----
test('a piece is read by its number; where it cannot be read back all is worked out again, once, and the disk is not asked any more', async () => {
  const { openKept } = await at('home/world/outside/made_ask.js'), { pack } = await at('home/world/kept/pack.js'), parts = [null, null, ...[5, 6, 7].map((v) => pack({ bags: [{ list: [{ position: Float32Array.of(v) }] }] }))]; let good = true, made = 0, asked = 0;
  const store = { read: async (name, key) => (name === 'desert-sides' && key === 'k' ? { count: 5, part: async (i) => { asked++; if (!good) throw new Error('spoiled'); return parts[i]; } } : null) }, again = async () => { made++; return [5, 6, 7].map((v) => ({ position: Float32Array.of(v) })); };
  const read = await openKept({ key: 'k', from: 2, count: 3, again, store }); for (const i of [2, 0, 1]) assert.equal((await read(i)).position[0], 5 + i);
  await quietly(async () => { good = false; assert.deepEqual((await Promise.all([0, 1, 2].map(read))).map((m) => m.position[0]), [5, 6, 7]); assert.equal(made, 1); const n = asked; assert.equal((await read(1)).position[0], 6); assert.deepEqual([made, asked], [1, n]); });
  assert.equal(await openKept({ key: 'other', from: 2, count: 3, again, store }), null); assert.equal(await openKept({ key: 'k', from: 2, count: 9, again, store }), null, 'a copy with another number of pieces');
});
// the page's side of the worker, with a worker that has two pieces for near by
const asked = async (disk) => { const was = globalThis.Worker, nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), { pack } = await at('home/world/kept/pack.js'), { openStore } = await at('home/world/kept/store.js'), one = (v) => ({ bags: [{ mat: 'stone', level: 'near', key: v, list: [{ position: Float32Array.of(v) }] }] }), said = []; let ended = 0;
  const files = new Map(), folder = { getFileHandle: async (n, { create } = {}) => { if (disk === 'full' && create) throw new Error('the disk is full'); if (!files.has(n)) { if (!create) throw Object.assign(new Error('none'), { name: 'NotFoundError' }); files.set(n, new Uint8Array(0)); } return { getFile: async () => ({ size: files.get(n).length, slice: (a, b) => ({ arrayBuffer: async () => files.get(n).slice(a, b).buffer }) }) /* (as it lies there now) */, createWritable: async () => { const all = []; return { write: async (b) => { all.push(b.slice()); }, close: async () => { files.set(n, new Uint8Array(Buffer.concat(all))); }, abort: async () => {} }; } }; } };
  const keep = async (name, key, parts) => { const w = await openStore(folder).write(name, key); if (!w) return; for (const p of parts) await w.add(p); await w.done(); }; await quietly(() => keep('desert-sides', disk === 'old' ? 'before' : 'k', [pack({ sides: {} }), pack({ bags: [] }), pack(one(1)), pack(one(2))]));
  globalThis.Worker = class { constructor() { setTimeout(() => { this.onmessage({ data: { first: {}, from: 'kept' } }); this.onmessage({ data: { sides: { halos: [] }, now: 1, later: [{ key: 1 }, { key: 2 }], key: 'k', from: 'made' } }); }, 0); this.at = 0; } terminate() { ended++; }
    postMessage(m) { said.push(m.next); if (m.next) setTimeout(() => this.onmessage({ data: m.next === 'now' ? { bags: [{ level: 'far' }], left: 0 } : { bags: [...one(1).bags, ...one(2).bags], left: 0 } }), 0); } };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { storage: { getDirectory: async () => ({ getDirectoryHandle: async () => folder }) } } });
  try { const { askMade } = await at('home/world/outside/made_ask.js'), m = askMade(); return await quietly(async () => { const got = await m.sides(undefined, { kept: disk !== 'unasked' }); if (disk === 'spoiled') { const b = files.get('desert-sides').slice(); b.fill(255, 0, 700); files.set('desert-sides', b); } const pieces = got.later && [(await got.later.read(1)).position[0], (await got.later.read(0)).position[0]]; return { got, said: said.filter(Boolean), pieces, ended }; }); } finally { globalThis.Worker = was; Object.defineProperty(globalThis, 'navigator', nav); } };
test('what a first opening kept, the page reads a piece at a time, and never asks the worker for it', async () => { const [{ got, said, pieces }] = await asked('good'); assert.deepEqual(said, ['now']); assert.equal(got.bags.length, 1); assert.deepEqual(pieces, [2, 1]); });
test('nothing could be written, or an older hub left its own: all of it comes from the worker, in the page as before', async () => { for (const disk of ['full', 'old']) { const [{ got, said }] = await asked(disk); assert.equal(got.later, null, disk); assert.deepEqual(said, ['now', 'later'], disk); assert.deepEqual(got.bags.map((b) => b.key), [undefined, 1, 2], disk); } });
test('a copy that went bad after the opening: the pieces come all the same', async () => { const [{ pieces, said }] = await asked('spoiled'); assert.deepEqual(pieces, [2, 1]); assert.deepEqual(said, ['now', 'now', 'later']); });
test('the track builder, which does not ask for it, has all of it at once', async () => { const [{ got }] = await asked('unasked'); assert.equal(got.later, null); assert.equal(got.bags.length, 3); });
// ---- who else holds them ----
test('the land\'s shapes are held by the meshes that wear them and by nobody else', async () => {
  const THREE = await at('vendor/three/build/three.webgpu.js'), D = await at('home/world/outside/landdraw.js'), land = require('./landfile.js').openedLand(), some = { tiles: land.tiles.filter((t) => t.step <= 5).slice(0, 40), meshOf: (t) => land.meshOf(t), at: land.at }, mat = new THREE.MeshBasicMaterial();
  require('v8').setFlagsFromString('--expose-gc'); const gc = require('vm').runInNewContext('gc'), refs = [];
  const drawn = (() => { const shapes = D.tileShapes({ land: some, mouths: [] }); for (const b of shapes.blocks) refs.push(new WeakRef(b.P.buffer)); for (const t of shapes.tiles) if (t.shape) refs.push(new WeakRef(t.shape.position.buffer)); return D.drawTiles({ land: some, mat, mouthMat: mat, mouths: [], shapes }); })();
  assert.ok(refs.length > 0); for (const o of drawn.group.children) for (const a of Object.values(o.geometry.attributes)) a.array = new a.array.constructor(0);
  for (let i = 0; i < 5; i++) { await turn(); gc(); } assert.equal(refs.filter((r) => r.deref()).length, 0); drawn.look(new THREE.Vector3(0, 2, 0));
});
