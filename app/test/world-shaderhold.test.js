'use strict';
// app/home/world/outside/shaderhold.js: the desert's shaders wait while the eye moves, and never for good.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const load = () => import(pathToFileURL(path.join(__dirname, '..', 'home/world/outside/shaderhold.js')).href);

/** a renderer that writes a shader in stages of these lengths, on a clock of its own: a frame is 5 ms */
function page(stages) {
  const c = { t: 0, frames: 0, at: [], moving: true }, seen = new Map(), R = { compileYieldInterval: 1.5 };
  R._nodes = { get: () => ({}), nodeBuilderCache: seen, getForRenderCacheKey: (ro) => ro,
    getForRenderAsync: async (ro, turn) => { for (const ms of stages) { c.at.push(c.t); c.t += ms; await turn(); } seen.set(ro, 1); return `made ${ro}`; } };
  c.turn = async () => { if (R.compileYieldInterval > 1) return; c.frames++; c.t += 5; };   // three's: nothing yet, as long as the slice is not used up
  return { c, R, turn: c.turn };
}

test('while the eye moves, a heavy stage waits SHARE times what the last one longer than FREE took, never longer than MOST, and the light ones between go on', async () => {
  const { holdShaders } = await load(), { c, R, turn } = page([20, 1, 1, 20, 3, 1, 2]), hold = holdShaders({ renderer: R, moving: () => c.moving, now: () => c.t, share: 10, most: 100 });
  assert.equal(await hold.during(() => R._nodes.getForRenderAsync('a', turn)), 'made a');
  assert.deepEqual(c.at, [0, 20, 21, 122, 142, 145, 176]);   // 20 ms, then 100 of rest and not 200, but only before the next colour stage; a light stage of 3 ms counts, one of 1 does not
  assert.equal(R.compileYieldInterval, 1.5, 'the slice is three\'s own again');
});

test('nothing waits once the eye rests, nor what is written already, nor what is not the desert\'s', async () => {
  const { holdShaders } = await load(), { c, R, turn } = page([20, 5, 5, 10]), hold = holdShaders({ renderer: R, moving: () => c.moving, now: () => c.t, share: 10, most: 100 });
  await R._nodes.getForRenderAsync('his car', turn); assert.equal(c.frames, 0);
  c.moving = false; await hold.during(() => R._nodes.getForRenderAsync('a', turn)); assert.equal(c.frames, 0);
  c.moving = true; const t = c.t; await hold.during(() => R._nodes.getForRenderAsync('a', turn)); assert.equal(c.t, t + 40, 'known: at once');
});

test('closed, three writes as it did', async () => {
  const { holdShaders } = await load(), { R } = page([1]), was = R._nodes.getForRenderAsync, hold = holdShaders({ renderer: R, moving: () => true });
  assert.notEqual(R._nodes.getForRenderAsync, was); hold.close(); assert.equal(R._nodes.getForRenderAsync, was);
});

test('a three that writes its shaders another way is said to be one', async () => { const { holdShaders } = await load(); assert.throws(() => holdShaders({ renderer: {}, moving: () => true }), /another way/); });
test('the share may be a function, asked after each long stage: a shorter wait while only the car turns', async () => {
  const { holdShaders } = await import('../home/world/outside/shaderhold.js'); let now = 0, share = 40; const waits = [];
  const nodes = { get: () => ({}), nodeBuilderCache: new Map(), getForRenderCacheKey: () => 1, async getForRenderAsync(ro, turn) { for (let i = 0; i < 3; i++) { now += i ? 0 : 10; await turn(); } } }, renderer = { _nodes: nodes, compileYieldInterval: 1 };
  const held = holdShaders({ renderer, moving: () => true, now: () => now, share: () => share }), turn = async () => { now += 1; };
  for (const s of [40, 10]) { share = s; await held.during(async () => { await nodes.getForRenderAsync({}, turn); const t = now; await nodes.getForRenderAsync({}, turn); waits.push(now - t); }); }
  assert.ok(waits[0] > 350 && waits[1] < 250 && waits[1] > 60, String(waits)); });

test('told to stop, no heavy stage begins until it may, though the eye rests', async () => {
  const { holdShaders } = await load(), { c, R, turn } = page([20, 1, 1, 20]); let halt = false; const hold = holdShaders({ renderer: R, moving: () => false, now: () => c.t, stop: () => halt && c.t < 500 });
  const going = hold.during(() => R._nodes.getForRenderAsync('a', turn)); halt = true; await going;
  assert.deepEqual(c.at, [0, 20, 21, 502]);
  });

test('an eye that circles while a car is asked for counts as resting, and one that moves by itself does not', async () => {
  const { eyeRest } = await load(); let t = 0; const eye = eyeRest({ long: 500, now: () => t });
  for (t = 1000; t <= 3000; t += 10) eye.saw(true); assert.equal(eye.still(), false, 'it moves');
  for (; t <= 3600; t += 10) eye.saw(true, true); assert.equal(eye.still(), true, 'it circles, and he waits');
  eye.saw(true); assert.equal(eye.still(), false, 'the flight sets off');
  t += 499; assert.equal(eye.still(), false); t += 1; assert.equal(eye.still(), true, 'it has stood for as long as it takes');
});

test('the place he waits for goes into the next compile alone, before all that stood in line first', async () => {
  const { nextOf } = await load(), q = (name, first = false) => ({ name, first }), names = (l) => l.map((x) => x.name);
  const line = [q('road', true), q('dam'), q('farms'), q('protos'), q('cave')];
  assert.deepEqual(names(nextOf(line, { most: 2, wanted: 'protos' })), ['protos']);
  assert.deepEqual(names(nextOf(line, { most: 2, wanted: 'protos' })), ['road'], 'it is not in the line: as ever');
  assert.deepEqual(names(nextOf(line, { most: 2 })), ['dam', 'farms']); assert.deepEqual(names(nextOf(line, { most: 2 })), ['cave']); assert.deepEqual(nextOf(line, { most: 2 }), []);
});
test('a frame with nothing left holds up every shader that is not written yet, the desert\'s or not, before it and between its stages, and the slice is put back as it was', async () => {
  const { holdShaders } = await load(), { c, R, turn } = page([1, 1, 1]); let slice = 1.5; Object.defineProperty(R, 'compileYieldInterval', { configurable: true, enumerable: true, get: () => slice, set: (v) => { slice = v; } });
  const hold = holdShaders({ renderer: R, moving: () => false, now: () => c.t, room: () => c.t >= 12 && c.t !== 13 }); await R._nodes.getForRenderAsync('his car', turn);
  assert.deepEqual(c.at, [15, 16, 17]); slice = 7; assert.equal(R.compileYieldInterval, 7, 'still the getter'); const t = c.t; c.t = 0; await R._nodes.getForRenderAsync('his car', turn); assert.equal(c.t, 0, 'known: at once'); assert.ok(t > 0); hold.close(); });
