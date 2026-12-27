// kept-world.test.js: node --test app/test/kept-world.test.js
// THE DESERT WORKED OUT ONCE AND KEPT (app/home/world/kept/, outside/made.js): what comes back from the disk is what was put there, a copy that is not whole, not clean or not of this build is never used, and
// a full disk costs nothing but the copy.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), url = require('url'), { execFileSync } = require('child_process');
const W = path.join(__dirname, '../home/world'), { pack, unpack } = require('../home/world/kept/pack.js'), { openStore } = require('../home/world/kept/store.js'), { keyOf, importsOf } = require('../home/world/kept/key.js');

// a folder as the browser's storage has it: what is written shows under its name only once it is closed. room: how many bytes fit
const folder = (room = Infinity) => { const files = new Map(); return { files, getFileHandle: async (name, { create } = {}) => { if (!files.has(name)) { if (!create) throw Object.assign(new Error('none'), { name: 'NotFoundError' }); files.set(name, new Uint8Array(0)); }
  return { getFile: async () => new Blob([files.get(name)]), createWritable: async () => { const all = []; let n = 0; return { write: async (b) => { if ((n += b.length) > room) throw Object.assign(new Error('the disk is full'), { name: 'QuotaExceededError' }); all.push(b.slice()); }, close: async () => { files.set(name, new Uint8Array(Buffer.concat(all))); }, abort: async () => {} }; } }; }, removeEntry: async (name) => { files.delete(name); } }; };
const PARTS = [Uint8Array.of(1, 2, 3), new Uint8Array(1000).fill(7), Uint8Array.of(9)], put = async (dir, key = 'k', parts = PARTS) => { const w = await openStore(dir).write('a', key); for (const p of parts) await w.add(p); return w.done(); };
const quietly = async (f) => { const was = console.warn, said = []; console.warn = (m) => said.push(String(m)); try { return [await f(), said]; } finally { console.warn = was; } };

test('a value comes back as it was, odd numbers, Maps and arrays with it', () => {
  const a = Float32Array.of(1.5, -0, NaN, Infinity), v = { a, again: [a], b: new Uint8Array(0), c: Uint16Array.of(65535), d: Float64Array.of(Math.PI), m: new Map([['x', { y: [1, null, undefined, 'é', true] }]]), n: [Infinity, -Infinity, NaN, -0, 0.1 + 0.2], none: undefined };
  const { value, buffers } = unpack(pack(v)); assert.deepStrictEqual(value, v); assert.equal(value.a, value.again[0]); assert.equal(buffers.length, 4);
});
test('what could not be brought back the same is refused, by its place', () => {
  for (const [v, why] of [[{ a: { b: () => 1 } }, /the value\.a\.b is a function/], [[new Date()], /\[0\] is a Date/], [{ $x: 1 }, /a key \$x/], [{ a: new BigInt64Array(1) }, /BigInt64Array/]]) assert.throws(() => pack(v), why);
});
test('bytes cut short are refused', () => { const b = pack({ a: new Float32Array(9) }); for (const n of [0, 7, 12, b.length - 1]) assert.throws(() => unpack(b.subarray(0, n))); });

test('what was kept is read back part by part', async () => {
  const dir = folder(); assert.equal(await put(dir), true); const got = await openStore(dir).read('a', 'k'); assert.equal(got.count, 3); for (let i = 0; i < 3; i++) assert.deepEqual(await got.part(i), PARTS[i]);
});
test('nothing kept, or no storage at all, is no fault', async () => { const [got, said] = await quietly(async () => [await openStore(folder()).read('a', 'k'), await openStore(null).read('a', 'k'), await openStore(null).write('a', 'k')]); assert.deepEqual([got, said], [[null, null, null], []]); });
test('a copy of another build is not used', async () => { const dir = folder(); await put(dir, 'old'); assert.equal(await openStore(dir).read('a', 'new'), null); await put(dir, 'new'); assert.equal((await openStore(dir).read('a', 'new')).count, 3); });
test('a copy cut short anywhere, or with one byte changed, is not used', async () => {
  const dir = folder(); await put(dir); const whole = dir.files.get('a'); await quietly(async () => {
    for (let n = 0; n < whole.length; n += n > 990 && n < whole.length - 60 ? 1 : 13) { dir.files.set('a', whole.slice(0, n)); assert.equal(await openStore(dir).read('a', 'k'), null, `${n} bytes of it`); }
    for (let at = 0; at < whole.length; at++) { if (at >= whole.length - 36 && at < whole.length - 32) continue; const b = whole.slice(); b[at] ^= 0x10; dir.files.set('a', b); assert.equal(await openStore(dir).read('a', 'k'), null, `byte ${at} changed`); } });   // (four bytes of the tail say nothing)
});
test('a full disk, or a page closed half way, leaves what was there', async () => {
  const dir = folder(); await put(dir, 'old'); const was = dir.files.get('a'), full = { ...dir, getFileHandle: async (n, o) => { const h = await dir.getFileHandle(n, o), small = await folder(500).getFileHandle(n, { create: true }); return { ...h, createWritable: small.createWritable }; } };
  const [ok, said] = await quietly(() => put(full, 'new')); assert.equal(ok, false); assert.match(said.join(), /disk is full/); assert.equal(dir.files.get('a'), was);
  const w = await openStore(dir).write('a', 'new'); await w.add(PARTS[1]); assert.equal((await openStore(dir).read('a', 'old')).count, 3);
});

// ---- the key ----
const tree = { 'file:///x/a.js': "import { b } from './b.js';\nconst c = await import('./sub/c.js');", 'file:///x/b.js': 'export const b = 1;', 'file:///x/sub/c.js': "import '../b.js'; export { d } from\n  \"./d.js\";", 'file:///x/sub/d.js': 'export const d = 1;' };
const keyIn = (t, { at = 'file:///x/', data = [['land', Uint8Array.of(1)]], more = { seed: 1 } } = {}) => keyOf({ code: [`${at}a.js`], data, more, get: async (u) => (u.replace(at, 'file:///x/') in t ? new TextEncoder().encode(t[u.replace(at, 'file:///x/')]) : null) });
test('one letter changed in any file the work reads is another key, and the place it stands in is not', async () => {
  const key = await keyIn(tree); assert.equal(await keyIn(tree), key); assert.equal(await keyIn(tree, { at: 'http://y:8/far/off/' }), key);
  for (const f in tree) assert.notEqual(await keyIn({ ...tree, [f]: `${tree[f]} ` }), key, f);
  assert.notEqual(await keyIn(tree, { data: [['land', Uint8Array.of(2)]] }), key); assert.notEqual(await keyIn(tree, { more: { seed: 2 } }), key); await assert.rejects(keyIn({}), /could not be read/);
});
test('every file node loads for the desert\'s sums is one the key reads', async () => {
  const asked = new Set(), get = async (u) => { const p = url.fileURLToPath(u); if (!fs.existsSync(p)) return null; asked.add(path.resolve(p).toLowerCase()); return new Uint8Array(fs.readFileSync(p)); };
  await keyOf({ code: [url.pathToFileURL(path.join(W, 'outside/made_worker.js')).href], get });
  const say = `const m = require('node:module'), all = []; m.registerHooks({ load: (u, c, next) => { all.push(u); return next(u, c); } }); import(${JSON.stringify(url.pathToFileURL(path.join(W, 'outside/made.js')).href)}).then(() => console.log(JSON.stringify(all)));`;
  const loaded = JSON.parse(execFileSync(process.execPath, ['-e', say], { encoding: 'utf8', maxBuffer: 1e8 })).filter((u) => u.startsWith('file:') && u.endsWith('.js')).map((u) => path.resolve(url.fileURLToPath(u)).toLowerCase());
  assert.ok(loaded.length > 50, `${loaded.length} files`); assert.deepEqual(loaded.filter((f) => !asked.has(f)), []);
});
test('one byte changed in any source of the real desert is another desert', async () => {
  const files = new Map(), from = url.pathToFileURL(path.join(W, 'outside/made_worker.js')).href, read = async (u) => { if (!files.has(u)) { const p = url.fileURLToPath(u); files.set(u, fs.existsSync(p) ? new Uint8Array(fs.readFileSync(p)) : null); } return files.get(u); };
  const key = await keyOf({ code: [from], get: read }), all = [...files.keys()].filter((u) => files.get(u)); assert.ok(all.length > 50, `${all.length} files`); assert.ok(all.some((u) => u.endsWith('/landdraw.js')));
  for (const f of all) assert.notEqual(await keyOf({ code: [from], get: async (u) => { const b = await read(u); return u === f ? Uint8Array.from([...b, 32]) : b; } }), key, f);
  // code a worker is given by its address is no import, and the key would not see it. And the built app does not answer a worker that asks for another worker's file: the page starts them all
  for (const u of all) assert.doesNotMatch(new TextDecoder().decode(files.get(u)), /new Worker\(/, u);
});
test('an import is found however it is written', () => assert.deepEqual(importsOf("import a from './a.js';import'./b.js';export*from\"../c.js\";\nimport {\n  d,\n} from './d.js'; await import( './e.js' ); import three from 'three';"), ['./a.js', './b.js', '../c.js', './d.js', './e.js']));

// ---- the second worker, which the page starts ----
const asking = async (start) => { const was = globalThis.Worker, all = []; globalThis.Worker = class { constructor(at) { if (all.length) start(); this.at = String(at); this.told = []; this.ended = false; all.push(this); } postMessage(m) { this.told.push(m); } terminate() { this.ended = true; } };
  try { const { askMade } = require('../home/world/outside/made_ask.js'), asked = askMade(), { port1, port2 } = new MessageChannel(); all[0].onmessage({ data: { beside: port2 } }); port1.close(); return { all, asked }; } finally { globalThis.Worker = was; } };
test('asked for a second worker, the page starts one of the same file and hands it the line', async () => { const { all } = await asking(() => {}); assert.equal(all.length, 2); assert.equal(all[1].at, all[0].at); assert.ok(all[1].told[0].half instanceof MessagePort); });
test('the second worker ends when the first part is told, and when the page stops', async () => {
  const a = await asking(() => {}); a.all[0].onmessage({ data: { first: {}, from: 'made' } }); assert.deepEqual(a.all.map((w) => w.ended), [false, true]);
  const b = await asking(() => {}); b.asked.stop(); assert.deepEqual(b.all.map((w) => w.ended), [true, true]);
});
test('a second worker that does not start is told to the first, which then works alone', async () => {
  const a = await asking(() => { throw new Error('no more threads'); }); assert.deepEqual(a.all[0].told[1], { alone: 'no more threads' }); assert.equal(a.all[0].ended, false);
  const b = await asking(() => {}); b.all[1].onerror({}); assert.deepEqual(b.all[0].told[1], { alone: 'it did not start' }); assert.equal(b.all[0].ended, false);
});

// ---- the desert itself ----
let desert = null; const made = () => { if (!desert) { const Made = require('../home/world/outside/made.js'), land = require('./landfile.js').openedLand(require('../home/world/outside/ground.js').mouthsHere()); desert = { land, Made, ...Made.firstOf({ land, seed: 51, keep: 90 }) }; } return desert; };
test('worked out in two halves that know nothing of each other it is the same, byte for byte', () => {
  const { kept, Made } = made(), { openedLand } = require('./landfile.js'), mouths = () => require('../home/world/outside/ground.js').mouthsHere(), { firstFrom } = require('../home/world/outside/halves.js'), through = (v) => unpack(pack(v)).value;
  const wild = Made.wildOf({ land: openedLand(mouths()), seed: 51, keep: 90 }), { paved } = Made.tarOf({ land: openedLand(mouths()) }), both = firstFrom(through(wild), through({ paved }));
  assert.ok(Buffer.from(pack(both)).equals(Buffer.from(pack(kept))));
});
test('the desert comes back from the disk as it was worked out', () => { const { kept } = made(), back = unpack(pack(kept)).value; assert.deepStrictEqual(Object.keys(back), ['river', 'list', 'tiles', 'roads']); for (const k in kept) assert.deepStrictEqual(back[k], kept[k], k); });
test('worked out twice it is the same, byte for byte', () => { const { kept, land, Made } = made(); assert.ok(Buffer.from(pack(Made.firstOf({ land, seed: 51, keep: 90 }).kept)).equals(Buffer.from(pack(kept)))); });
test('the roads stand up again with every row and point they had', () => {
  const D = require('../home/world/outside/landdraw.js'), { kept } = made(); for (const strip of kept.roads) { const mat = {}, { group, rows } = D.roadsKept(unpack(pack(strip)).value, mat); assert.equal(group.children.length, strip.lengths.length);
    group.children.forEach((o, i) => { const l = strip.lengths[i]; assert.equal(o.material, mat); assert.equal(o.name, l.name); assert.equal(o.renderOrder, l.order); assert.deepStrictEqual(o.userData, l.data); assert.deepStrictEqual(o.geometry.index.array, l.index); for (const k in l.attributes) assert.deepStrictEqual(o.geometry.attributes[k].array, l.attributes[k][0]); });
    for (const [name, c] of strip.beds) { const r = rows.get(name); assert.equal(r.length, c.s.length); assert.equal(r[r.length - 1].s, c.s[c.s.length - 1]); } }
});
