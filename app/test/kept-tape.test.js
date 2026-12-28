// kept-tape.test.js: node --test app/test/kept-tape.test.js
// WHAT A PLACE WORKS OUT, KEPT (app/home/world/kept/tape.js): a place read back is the place that was made, corner for corner, and one made from anything else is not used.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), url = require('url');
const W = path.join(__dirname, '../home/world'), at = (f) => import(url.pathToFileURL(path.join(W, f)).href);

// the worker's side in this process: a Map for the disk, the key as the test gives it, and every message copied as a browser copies it
function disk(state = { key: 'a', kept: new Map() }) { const { pack, unpack } = require('../home/world/kept/pack.js'), open = new Map(), port = { state, postMessage(q, move = []) { const d = structuredClone(q, { transfer: move }); if (d.files) return;
  let a = { ok: true }; if (d.open) { const k = state.kept.get(d.open); a = { key: state.key, parts: k && k.key === state.key ? k.parts.map((b) => unpack(b).value) : null }; } else if (d.write) open.set(d.write, { key: d.key, parts: [] }); else if (d.part) open.get(d.part).parts.push(pack(d.q));
  else if (d.done) state.kept.set(d.done, open.get(d.done)); else if (d.drop) state.kept.delete(d.drop); setImmediate(() => port.onmessage({ data: { id: d.id, ...a } })); }, terminate() {} }; return port; }
const arrays = (w) => [w.of, w.away].map((m) => [...m].map(([s, l]) => [s, l.map((g) => Object.entries(g.attributes).map(([k, a]) => [k, a.itemSize, Array.from(a.array)]))]));
const quietly = async (f) => { const was = console.error, said = []; console.error = (m) => said.push(String(m)); try { return [await f(), said]; } finally { console.error = was; } };

const STOPS = [['west', 1], ['town', 1], ['east', 1], ['motel', 1], ['visitors', 0]];
// a stop is set up as the hub does it (areas/stops/index.js): what is made in Blender goes into stands, and stands on the floors laid so far or on the land
const setUp = (w, high) => { w.stands = []; w.floors = []; w.ground = (x, z) => { const f = w.floors.find((q) => Math.abs(x - q.x) <= q.w / 2 && Math.abs(z - q.z) <= q.d / 2); return f ? f.y - 0.045 : high(x, z); }; return w; };
for (const [name, more] of STOPS) test(`the stop "${name}" read back is the one that was made, in every corner`, async () => {
  const { openTapes } = await at('kept/tape.js'), { Works } = await at('areas/stops/parts.js'), { make } = await at(`areas/stops/${name}.js`), fill = more ? (await at(`areas/stops/${name}_more.js`)).more : () => ({}), high = (x, z) => 0.3 * Math.sin(x / 9) * Math.cos(z / 7), state = { key: 'a', kept: new Map() };
  const build = async (tapes) => { const tape = tapes && await tapes.open(name, []), w = setUp(new Works({ plain: !!more, tape }), high); const made = await make(w, high); await fill(w, high); if (tape) await tape.end(); return [[arrays(w), JSON.stringify(w.stands)], made.fine ? arrays(made.fine) : null, tape && tape.kept]; };
  const plain = await build(null), first = await build(openTapes({ ask: disk(state) })), second = await build(openTapes({ ask: disk(state) }));
  assert.equal(first[2], false); assert.equal(second[2], true); assert.ok(plain[0][0][0].length > 3); assert.deepEqual(first.slice(0, 2), plain.slice(0, 2)); assert.deepEqual(second.slice(0, 2), plain.slice(0, 2));
});

test('a tape made from anything else is not used', async () => {
  const { openTapes } = await at('kept/tape.js'), state = { key: 'a', kept: new Map() }, run = async (v) => { const t = await openTapes({ ask: disk(state) }).open('x', []), got = await t.value(() => v); await t.end(); return got; };
  assert.equal(await run(1), 1); assert.equal(await run(2), 1); state.key = 'b'; assert.equal(await run(3), 3); assert.equal(await run(4), 3);
});
test('a value made out of a shape from a file is used only for just that shape', async () => {
  const { openTapes } = await at('kept/tape.js'), state = { key: 'a', kept: new Map() }, run = async (from, v) => { const t = await openTapes({ ask: disk(state) }).open('x', []), got = await t.value(() => v, [from]); await t.end(); return got; };
  const a = Float32Array.of(1, 2, 3), b = Float32Array.of(1, 2, 3.0000002); assert.equal(await run(a, 'a'), 'a'); assert.equal(await run(a, 'no'), 'a'); assert.equal(await run(b, 'b'), 'b'); assert.equal(state.kept.has('x'), false, 'it is begun again');
});
test('one that is asked for more, or for less, than was kept gives what is made, and is begun again', async () => {
  const { openTapes } = await at('kept/tape.js'), state = { key: 'a', kept: new Map() }, run = async (n) => { const t = await openTapes({ ask: disk(state) }).open('x', []), got = []; for (let i = 0; i < n; i++) got.push(await t.value(() => i)); await t.end(); return got; };
  await run(2); const [got, said] = await quietly(() => run(3)); assert.deepEqual(got, [0, 1, 2]); assert.equal(state.kept.has('x'), false); assert.match(said.join(), /begun|made anew/); await run(3); await quietly(() => run(1)); assert.equal(state.kept.has('x'), false);
});
test('with no worker, or one that dies, a place is made as it always was', async () => {
  const { openTapes } = await at('kept/tape.js'), t = await openTapes({ ask: null }).open('x', []); assert.equal(t.kept, false); assert.equal(await t.value(() => 5), 5); await t.end();
  const port = { postMessage() {}, terminate() {} }, tapes = openTapes({ ask: port }), waits = tapes.open('x', []); const [u] = await quietly(async () => { port.onerror(new Error('gone')); return waits; }); assert.equal(u.kept, false); assert.equal(await u.value(() => 6), 6);
});
test('what is written down is the shape as it was, whatever becomes of it after', async () => {
  const THREE = await at('../../vendor/three/build/three.webgpu.js'), { openTapes } = await at('kept/tape.js'), state = { key: 'a', kept: new Map() }, tape = async () => openTapes({ ask: disk(state) }).open('x', []), box = () => { const g = new THREE.BoxGeometry(1, 2, 3).toNonIndexed(); return g; };
  const t = await tape(), g = t.shape(box); g.translate(5, 5, 5); await t.end(); const back = (await tape()).shape(() => assert.fail('it was kept')); assert.deepEqual(Array.from(back.attributes.position.array), Array.from(box().attributes.position.array));
});
