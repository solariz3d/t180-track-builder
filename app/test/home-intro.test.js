// home-intro.test.js: node --test app/test/home-intro.test.js
// THE HUB'S INTRO's timing (app/home/intro/intro.js settle, L319 C): it ends when the load is done, never hides an unbounded load (the cap), and a
// skip ends it at once. What it draws is seen by looking (the hand-back's pictures); how long it covers a load is not, so it is held here. No DOM.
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

test('the cap is a real bound by default: a few seconds, not unbounded', () => {
  assert.ok(Number.isFinite(CAP_MS) && CAP_MS > 0 && CAP_MS <= 6000, `CAP_MS ${CAP_MS}`);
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
