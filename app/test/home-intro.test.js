// home-intro.test.js: node --test app/test/home-intro.test.js
// THE HUB'S INTRO's timing (app/home/intro/intro.js settle, L319 C): it ends when the load is done, never hides an unbounded load (the cap), and a
// skip ends it at once. Since L330 it covers the whole load (whole()), and a load done early is held to the minimum. What it draws is seen by looking (the hand-back's pictures); how long it covers a load is not, so it is held here. No DOM.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { settle, CAP_MS } = require('../home/intro/intro.js');

const deferred = () => { let resolve, reject; const p = new Promise((a, b) => { resolve = a; reject = b; }); return { p, resolve, reject }; };
const tick = () => new Promise((r) => setTimeout(r, 0));
// fake timers: the cap fires only when the test says so, and the test can see whether it was cleared
function fakeTimers() {
  const live = new Map(); let n = 0;
  return { live, set: (f, ms) => { live.set(++n, { f, ms }); return n; }, clear: (id) => { live.delete(id); }, fire() { for (const [id, t] of [...live]) { live.delete(id); t.f(); } } };
}

test('the intro ends when the load is done, and not before', async () => {
  const d = deferred(), timers = fakeTimers(), s = settle(d.p, { cap: 5000, timers });
  let r = null; s.done.then((x) => { r = x; });
  await tick(); await tick();
  assert.equal(r, null, 'still up while the load runs');
  d.resolve('ready'); await tick();
  assert.equal(r.how, 'loaded');
  assert.equal(timers.live.size, 0, 'the cap is cleared once the load is done');
});

test('a load that never ends is not hidden: the intro ends at its cap', { timeout: 2000 }, async () => {
  const never = new Promise(() => {}), t0 = Date.now();
  const r = await settle(never, { cap: 40 }).done;
  assert.equal(r.how, 'cap');
  assert.ok(Date.now() - t0 >= 35, `it waited the cap (${Date.now() - t0} ms)`);
  assert.ok(r.ms < 1000, `and not much more (${r.ms} ms)`);
});

// AMENDED L330 (his 2026-12-12 00:46, "the intro is too fast, doesnt even let us get time to load"): the rule changed from "a few seconds, at most 6 s" to
// "long enough to cover the WHOLE load on a slow PC, and still bounded". The floor is a later row's; the bound is a minute, since an opening with
// the desert and fourteen cars took longer than the 15 s it was, and the menus stood over an empty stage.
test('the cap is a real bound by default: past a 30 s load, at most a minute', () => {
  assert.ok(Number.isFinite(CAP_MS) && CAP_MS > 30000 && CAP_MS <= 60000, `CAP_MS ${CAP_MS}`);
});

// ---- L330: the intro covers the whole load, plays out at least its resolve, one full lap and the name, and its cap covers a slow PC ----
const { MIN_MS, RESOLVE_MS, LAP_MS, QUICK_MS, WHOLE_ON_L_MS, SLOW_PC, whole } = require('../home/intro/intro.js');
// a fake clock: now() is the test's, and a timer fires when the clock passes its time
function fakeClock() {
  let t = 0, n = 0; const live = new Map();
  return { live, now: () => t,
    set: (f, ms) => { live.set(++n, { f, at: t + ms }); return n; }, clear: (id) => { live.delete(id); },
    async to(ms) { t = ms; for (const [id, x] of [...live].sort((a, b) => a[1].at - b[1].at)) if (x.at <= t && live.has(id)) { live.delete(id); x.f(); } await tick(); } };
}

test('the minimum is the resolve and one full lap, so the name and a lap always play out', () => {
  assert.equal(MIN_MS, RESOLVE_MS + LAP_MS);
});

test('a load done before the minimum is held until the minimum, then ends as loaded', async () => {
  const d = deferred(), c = fakeClock(), s = settle(d.p, { cap: 15000, timers: c, now: c.now });
  let r = null; s.done.then((x) => { r = x; });
  await c.to(800); d.resolve(); await tick(); await tick();
  assert.equal(r, null, 'the load is done at 800 ms, but the intro holds');
  await c.to(MIN_MS - 1);
  assert.equal(r, null, 'still up 1 ms before the minimum');
  await c.to(MIN_MS);
  assert.deepEqual([r.how, r.ms], ['loaded', MIN_MS]);
  assert.equal(c.live.size, 0, 'no timer left');
});

test('a load done after the minimum ends it at once', async () => {
  const d = deferred(), c = fakeClock(), s = settle(d.p, { cap: 15000, timers: c, now: c.now });
  await c.to(MIN_MS + 900); d.resolve();
  const r = await s.done;
  assert.deepEqual([r.how, r.ms], ['loaded', MIN_MS + 900]);
  assert.equal(c.live.size, 0);
});

test('a load already done when the intro starts still shows nothing: it ends at once, under QUICK_MS, never held to the minimum', async () => {
  const c = fakeClock(), r = await settle(Promise.resolve(), { cap: 15000, timers: c, now: c.now }).done;
  assert.deepEqual([r.how, r.ms], ['loaded', 0]);
  assert.ok(QUICK_MS < MIN_MS);
  assert.equal(c.live.size, 0);
});

test('a skip during the minimum ends it at once', async () => {
  const d = deferred(), c = fakeClock(), s = settle(d.p, { cap: 15000, timers: c, now: c.now });
  await c.to(700); d.resolve(); await tick();
  await c.to(900); s.skip();
  const r = await s.done;
  assert.deepEqual([r.how, r.ms], ['skipped', 900]);
  await c.to(MIN_MS); assert.equal((await s.done).how, 'skipped');
});

test('a failed load still ends it at once, minimum or not, with its error', async () => {
  const d = deferred(), c = fakeClock(), s = settle(d.p, { cap: 15000, timers: c, now: c.now });
  await c.to(300); const boom = new Error('no world'); d.reject(boom);
  const r = await s.done;
  assert.deepEqual([r.how, r.ms, r.error], ['failed', 300, boom]);
});

test('the cap covers the whole load on a slow PC: at least SLOW_PC times the whole load measured on L, and above the minimum', () => {
  assert.ok(Number.isFinite(WHOLE_ON_L_MS) && WHOLE_ON_L_MS > 0, `WHOLE_ON_L_MS ${WHOLE_ON_L_MS}`);
  assert.ok(SLOW_PC >= 3, `SLOW_PC ${SLOW_PC}`);
  assert.ok(CAP_MS >= SLOW_PC * WHOLE_ON_L_MS, `CAP_MS ${CAP_MS} against ${SLOW_PC} x ${WHOLE_ON_L_MS}`);
  assert.ok(CAP_MS > MIN_MS);
});

test('a minimum that is not a time of 0 or more is refused loudly', () => {
  for (const min of [-1, NaN, Infinity, '2500', null]) assert.throws(() => settle(Promise.resolve(), { cap: 4000, min }), /INTRO_MIN/, `min ${min}`);
});

// the WIDER until: the first scan, the world ready, AND every car placed (W.restDone) and the chosen car and its neighbours in their full pictures
// (W.sharpDone), so the streaming and its hitch happen under the intro
test('whole() waits for the scan, the world ready, every car placed and the sharp set, not the world ready alone', async () => {
  const scan = deferred(), ready = deferred(), rest = deferred(), sharp = deferred(), el = { W: {} };
  let done = false; whole({ scanned: scan.p, ready: ready.p, el }).then(() => { done = true; });
  scan.resolve(); el.W.restDone = rest.p; el.W.sharpDone = sharp.p; ready.resolve(); await tick(); await tick();
  assert.equal(done, false, 'ready alone does not end it');
  rest.resolve(); await tick(); await tick();
  assert.equal(done, false, 'every car placed, but the sharp set still streaming');
  sharp.resolve(); await tick(); await tick();
  assert.equal(done, true);
});

// L361 (his 18:46: "also lags when first loading in still, needs to be smooth, take longer to load even a few seconds if you have to"): the world's
// warm (W.looksWarm: og's looks; the Reflection Point's env captures and every car's copies compiled) is first-draw work too, so it runs under the intro
test('whole() also waits for the world\'s warm (W.looksWarm), so its captures and compiles happen under the intro', async () => {
  const ready = deferred(), warm = deferred(), el = { W: {} };
  let done = false; whole({ scanned: Promise.resolve(), ready: ready.p, el }).then(() => { done = true; });
  el.W.restDone = Promise.resolve(); el.W.sharpDone = Promise.resolve(); el.W.looksWarm = warm.p; ready.resolve(); await tick(); await tick(); await tick();
  assert.equal(done, false, 'every car placed and the sharp set in, but the warm still running');
  warm.resolve(); await tick(); await tick(); await tick();
  assert.equal(done, true);
  // a warm that fails is a load that ended (the world says its own failure), never one that holds the intro
  done = false; const w2 = { W: { restDone: Promise.resolve(), sharpDone: Promise.resolve(), looksWarm: Promise.reject(new Error('one look')) } };
  await whole({ scanned: Promise.resolve(), ready: Promise.resolve(), el: w2 });
});

test('whole() also waits for the world\'s first frames after its load (W.drawnWhole), so their first-draw work happens under the intro', async () => {
  const drawn = deferred(), el = { W: { restDone: Promise.resolve(), sharpDone: Promise.resolve(), looksWarm: Promise.resolve(), drawnWhole: drawn.p } };
  let done = false; whole({ scanned: Promise.resolve(), ready: Promise.resolve(), el }).then(() => { done = true; });
  await tick(); await tick(); await tick();
  assert.equal(done, false, 'the load is whole, but no frame of it drawn yet');
  drawn.resolve(); await tick(); await tick(); await tick();
  assert.equal(done, true);
});

test('whole() fails at once when the world fails or the scan fails, so the intro ends and the placeholder shows', async () => {
  const boom = new Error('no world');
  await assert.rejects(whole({ scanned: Promise.resolve(), ready: Promise.reject(boom), el: null }), /no world/);
  await assert.rejects(whole({ scanned: Promise.reject(new Error('scan')), ready: Promise.resolve(), el: null }), /scan/);
});

test('whole() with no world element (the stub, or a world with no W) ends with the scan and the ready, and a rejected rest never holds it', async () => {
  await whole({ scanned: Promise.resolve(), ready: Promise.resolve(), el: null });
  await whole({ scanned: Promise.resolve(), ready: Promise.resolve(), el: { W: { restDone: Promise.reject(new Error('one car')), sharpDone: undefined } } });
});

test('a load that fails ends the intro at once, with its error, before the cap', async () => {
  const d = deferred(), timers = fakeTimers(), s = settle(d.p, { cap: 5000, timers });
  const boom = new Error('the world did not load');
  d.reject(boom);
  const r = await s.done;
  assert.deepEqual([r.how, r.error], ['failed', boom]);
  assert.equal(timers.live.size, 0);
});

test('a skip ends it at once, and nothing after changes how it ended', async () => {
  const d = deferred(), timers = fakeTimers(), s = settle(d.p, { cap: 5000, timers });
  s.skip();
  const r = await s.done;
  assert.equal(r.how, 'skipped');
  d.resolve(); timers.fire(); s.skip(); await tick();
  assert.equal((await s.done).how, 'skipped');
});

test('a load already done (a value, or a settled promise) ends it before the cap can fire', async () => {
  for (const until of [true, undefined, Promise.resolve(1)]) {
    const timers = fakeTimers(), r = await settle(until, { cap: 5000, timers }).done;
    assert.equal(r.how, 'loaded');
    assert.equal(timers.live.size, 0);
  }
});

test('a cap that is not a time above 0 is refused loudly, never read as no cap', () => {
  for (const cap of [0, -1, NaN, Infinity, '4000', null]) assert.throws(() => settle(Promise.resolve(), { cap }), /INTRO_CAP/, `cap ${cap}`);
});

// a browser's setTimeout throws "Illegal invocation" when called as another object's method; node's does not, so the default cap timer is run here in a
// context whose setTimeout is as strict (the headless check found the intro never ending that way, before this row)
test('the default cap timer is called as a browser calls setTimeout, so the cap fires in a page too', { timeout: 2000 }, async () => {
  const fs = require('fs'), vm = require('vm'), path = require('path');
  const ctx = { window: {}, Promise, Date, clearTimeout: (id) => clearTimeout(id) };
  ctx.setTimeout = function (f, ms) { if (this !== undefined && this !== ctx && this !== ctx.window) throw new TypeError('Illegal invocation'); return setTimeout(f, ms); };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'home', 'intro', 'intro.js'), 'utf8'), ctx);
  const r = await ctx.window.T180Intro.settle(new Promise(() => {}), { cap: 30 }).done;
  assert.equal(r.how, 'cap');
});
