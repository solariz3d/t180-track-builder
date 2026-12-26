'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
// a clock, frames of 6 ms and a page that runs one task after another: what a chain does takes the time it says
async function rig(room, least) {
  const { createTurns } = await import('../home/world/outside/turns.js'); let now = 0, frameNo = 0, due = null; const tasks = [], log = [];
  const turns = createTurns({ frame: (f) => { due = f; }, after: (f) => tasks.push(f), now: () => now, room: () => room, ...(least ? { least: () => least } : {}) });
  const settle = () => new Promise((r) => setImmediate(r));
  const chain = async (name, ms, times) => { for (let i = 0; i < times; i++) { await turns.next(); log.push([frameNo, name]); now += ms; } };
  const run = async (frames, late = 0) => { for (let k = 0; k < frames; k++) { frameNo++; now = Math.max(now, frameNo * 6); const f = due; due = null; if (f) f(now - late); while (tasks.length) { tasks.shift()(); await settle(); } } };
  return { turns, chain, run, log, settle };
}
const per = (log) => log.reduce((m, [f, n]) => { (m[f] = m[f] || []).push(n); return m; }, {});
test('long pieces of different chains fall in different frames', async () => { const r = await rig(3); for (const n of 'abc') r.chain(n, 4, 1); await r.run(3); assert.deepEqual(per(r.log), { 1: ['a'], 2: ['b'], 3: ['c'] }); });
test('short pieces share a frame until its room is used', async () => { const r = await rig(3); for (const n of 'abcde') r.chain(n, 1, 1); await r.run(2); assert.deepEqual(per(r.log), { 1: ['a', 'b', 'c'], 2: ['d', 'e'] }); });
test('a frame that begins with no room left still lets one go', async () => { const r = await rig(3); r.chain('a', 1, 2); r.chain('b', 1, 1); await r.run(3, 50); assert.deepEqual(per(r.log), { 1: ['a'], 2: ['b'], 3: ['a'] }); });
test('a late frame lets short pieces go until the least work of a frame is done, and no more', async () => { const r = await rig(3, 1.5); r.chain('a', 0.5, 5); await r.run(2, 50); assert.deepEqual(per(r.log), { 1: ['a', 'a', 'a'], 2: ['a', 'a'] }); });
test('a late frame puts nothing on top of a piece that is the least work by itself', async () => { const r = await rig(3, 1.5); for (const n of 'ab') r.chain(n, 2, 1); await r.run(2, 50); assert.deepEqual(per(r.log), { 1: ['a'], 2: ['b'] }); });
test('who asks again waits behind those already waiting', async () => { const r = await rig(1); r.chain('a', 2, 2); r.chain('b', 2, 1); await r.run(3); assert.deepEqual(r.log.map((x) => x[1]), ['a', 'b', 'a']); });
test('with nobody waiting no frame is asked for', async () => { const r = await rig(3); await r.run(2); assert.equal(r.turns.waiting(), 0); r.chain('a', 1, 1); await r.run(1); assert.deepEqual(r.log, [[3, 'a']]); });
test('it says what it needs', async () => { const { createTurns } = await import('../home/world/outside/turns.js'); assert.throws(() => createTurns({ frame() {}, after() {}, now() {} }), /needs room/); });
test('where something turns before the eye a frame with no room left is let go by, twice on end and no more', async () => {
  const { createTurns } = await import('../home/world/outside/turns.js'); let now = 0, due = null, f = 0, room = 2; const tasks = [], log = [], turns = createTurns({ frame: (g) => { due = g; }, after: (g) => tasks.push(g), now: () => now, room: () => room, misses: () => 2 });
  (async () => { for (;;) { await turns.next(); log.push(f); now += 0.5; } })(); const run = async (drawing) => { f++; now = f * 3; const t = now, g = due; due = null; now += drawing; g(t); while (tasks.length) { tasks.shift()(); await new Promise((r) => setImmediate(r)); } };
  for (let k = 0; k < 7; k++) await run(2.5); assert.deepEqual(log, [3, 6]); room = 2; await run(1); assert.deepEqual(log, [3, 6, 8, 8]);
});
test('the screen\'s own step is found though most frames come late', async () => { const { createStep } = await import('../home/world/outside/turns.js'), s = createStep(); let t = 0; for (let i = 0; i < 80; i++) { t += 2.77 * (i % 7 ? 2 + i % 3 : 1); s.saw(t); } assert.ok(Math.abs(s.ms() - 2.77) < 0.05, `${s.ms()}`); });
