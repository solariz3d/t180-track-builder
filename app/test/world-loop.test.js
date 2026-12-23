// world-loop.test.js: node --test app/test/world-loop.test.js. The world's frame loop (app/home/world/loop.js, L322 A): it asks the browser for frames
// while the world shows, and for none while a mode covers it; back, the first frame moves the world by the time since the show, never by the pause.
// The browser's frame clock is the boundary, so it is a fake here: raf queues a callback, flush() runs the queued ones at a given time.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createFrameLoop, holdClock, MAX_DT } = require('../home/world/loop.js');

function browser() {
  let next = 1, clock = 0; const queued = new Map(), cancelled = [];
  return {
    raf: (f) => { const id = next++; queued.set(id, f); return id; },
    caf: (id) => { cancelled.push(id); queued.delete(id); },
    now: () => clock,
    at(ms) { clock = ms; },
    // one browser frame at `ms`: the callbacks asked before it run, each once
    flush(ms) { clock = ms; const run = [...queued.values()]; queued.clear(); for (const f of run) f(ms); return run.length; },
    queued: () => queued.size, cancelled,
  };
}
const made = (b, extra = {}) => { const dts = []; const loop = createFrameLoop({ raf: b.raf, caf: b.caf, now: b.now, frame: (dt) => dts.push(dt), ...extra }); return { loop, dts }; };
const near = (a, e) => assert.ok(Math.abs(a - e) < 1e-9, `${a} is not ${e}`);

test('shown: start asks for one frame, and each frame asks for the next with the time since the last', () => {
  const b = browser(), { loop, dts } = made(b);
  b.at(1000); loop.start();
  assert.equal(b.queued(), 1);
  b.flush(1007); b.flush(1014); b.flush(1021);
  assert.equal(dts.length, 3); near(dts[0], 0.007); near(dts[1], 0.007); near(dts[2], 0.007);
  assert.equal(b.queued(), 1, 'one frame asked at a time');
  assert.deepEqual(loop.state(), { running: true, shown: true, asked: true, frames: 3, lastDt: dts[2] });
});

test('covered: show(false) takes back the frame already asked for, and no frame is asked or drawn while hidden', () => {
  const b = browser(), { loop, dts } = made(b);
  b.at(0); loop.start(); b.flush(7);
  loop.show(false);
  assert.equal(b.queued(), 0, 'the asked frame was cancelled');
  assert.equal(b.cancelled.length, 1);
  for (let t = 14; t < 5000; t += 7) assert.equal(b.flush(t), 0, `nothing ran at ${t} ms`);
  assert.equal(dts.length, 1);
  assert.equal(loop.state().asked, false);
});

test('back: show(true) asks for the next frame at once, and that frame moves the world by the time since the show, not by the pause', () => {
  const b = browser(), { loop, dts } = made(b);
  b.at(0); loop.start(); b.flush(7);
  loop.show(false); b.at(60000);                 // a minute under a mode
  loop.show(true);
  assert.equal(b.queued(), 1, 'asked at once: the first frame after the show draws');
  b.flush(60007);
  near(dts[1], 0.007);
  b.flush(60014); near(dts[2], 0.007);
});

test('a frame time from before the show (the browser\'s frame already begun) is a step of 0, never negative', () => {
  const b = browser(), { loop, dts } = made(b);
  b.at(0); loop.start(); b.flush(7); loop.show(false);
  b.at(500); loop.show(true); b.flush(498);
  assert.equal(dts[1], 0);
});

test('a slow frame moves the world MAX_DT at most, as before the pause existed', () => {
  const b = browser(), { loop, dts } = made(b);
  b.at(0); loop.start(); b.flush(900);
  assert.equal(dts[0], MAX_DT);
  assert.equal(MAX_DT, 0.1);
});

test('show(true) twice, or while a frame is already asked, asks no second frame and keeps the clock', () => {
  const b = browser(), { loop, dts } = made(b);
  b.at(0); loop.start(); b.flush(7);
  b.at(10); loop.show(true); loop.show(true);
  assert.equal(b.queued(), 1);
  b.flush(14); near(dts[1], 0.007);
});

test('hidden before the start (the page said so before the world loaded): no frame until it shows', () => {
  const b = browser(), { loop, dts } = made(b);
  loop.show(false); b.at(0); loop.start();
  assert.equal(b.queued(), 0);
  b.flush(7); assert.equal(dts.length, 0);
  b.at(20); loop.show(true); b.flush(27);
  assert.equal(dts.length, 1); near(dts[0], 0.007);
});

test('not started: show(true) asks nothing; stop ends the loop, and a show after it asks nothing', () => {
  const b = browser(), { loop } = made(b);
  loop.show(true); assert.equal(b.queued(), 0);
  b.at(0); loop.start(); b.flush(7);
  loop.stop(); assert.equal(b.queued(), 0);
  loop.show(true); assert.equal(b.queued(), 0);
  assert.equal(loop.state().running, false);
});

test('an element taken out of the page (alive() false) ends the loop at its next frame, drawing nothing', () => {
  const b = browser(); let on = true; const { loop, dts } = made(b, { alive: () => on });
  b.at(0); loop.start(); b.flush(7);
  on = false; b.flush(14);
  assert.equal(dts.length, 1); assert.equal(b.queued(), 0);
});

test('a frame that throws ends the loop (as the world\'s own loop did): the error is not swallowed', () => {
  const b = browser(), loop = createFrameLoop({ raf: b.raf, caf: b.caf, now: b.now, frame: () => { throw new Error('a frame broke'); } });
  b.at(0); loop.start();
  assert.throws(() => b.flush(7), /a frame broke/);
  assert.equal(b.queued(), 0);
});

test('the loop refuses what it needs and was not given, by name', () => {
  const b = browser(), ok = { raf: b.raf, caf: b.caf, now: b.now, frame: () => {} };
  for (const k of ['raf', 'caf', 'now', 'frame']) assert.throws(() => createFrameLoop({ ...ok, [k]: undefined }), new RegExp(`WORLD_LOOP: needs ${k}\\(\\)`));
  assert.throws(() => createFrameLoop({ ...ok, alive: 'yes' }), /WORLD_LOOP: needs alive\(\)/);
  assert.throws(() => createFrameLoop(), /WORLD_LOOP: needs raf\(\)/);
});

// ---- the even step: a screen of `refresh` ms, whose callback waits while a frame of cost(ms) is being made ----
function screen(refresh) {
  const b = browser(), draws = [], steps = []; let t = 0, busy = 0, cost = () => 0, whole = false;
  const loop = createFrameLoop({ raf: b.raf, caf: b.caf, now: b.now, frame: () => { if (!whole) return false; draws.push(t); busy = t + cost(t, draws.length); return true; } });
  loop.start();
  return { loop, draws, steps, run(ms, c) { if (c) { cost = c; whole = true; } for (const end = t + ms; t < end;) { t += refresh; if (t >= busy) b.flush(t); if (steps.at(-1) !== loop.pace().step) steps.push(loop.pace().step); } },
    // n callbacks, each only on every `every`th refresh
    skip(n, every) { for (let i = 0; i < n; i++) { t += every * refresh; if (t >= busy) b.flush(t); } },
    // the gaps between draws of the last `ms`, in refreshes
    gaps: (ms) => { const d = draws.filter((x) => x > t - ms); return d.slice(1).map((x, i) => Math.round((x - d[i]) / refresh)); } };
}
const wobble = (lo, hi) => (t, n) => lo + (hi - lo) * ((n * 0.618034) % 1);

test('even step: frames that fall now on the third refresh, now on the fourth are all drawn on the fourth', () => {
  const s = screen(1000 / 360); s.run(1000); s.run(10000, wobble(7.5, 10.5));
  assert.deepEqual([...new Set(s.gaps(5000))], [4]);
  assert.deepEqual(s.steps, [1, 4], 'one change');
});

test('even step: a screen whose every refresh is made is never held back, a stray long frame included', () => {
  const s = screen(1000 / 144); s.run(1000); s.run(60000, (t, n) => (n % 60 === 0 ? 12 : 5));
  assert.deepEqual(s.steps, [1]);
  assert.ok(s.gaps(5000).filter((g) => g === 1).length > 0.95 * s.gaps(5000).length);
});

test('even step: a turn of the ring past light and heavy stops changes it a few times at most, never to and fro', () => {
  const s = screen(1000 / 240); s.run(1000);
  for (let turn = 0; turn < 3; turn++) for (let stop = 0; stop < 14; stop++) s.run(3000, stop % 5 === 4 ? wobble(13, 16) : wobble(8, 10));
  assert.ok(s.steps.length <= 4, s.steps.join(' ')); assert.deepEqual(s.steps, [...s.steps].sort((a, b) => a - b));
});

test('even step: light again for good, the step comes back down, and a fall that proves wrong makes the next wait longer', () => {
  const s = screen(1000 / 240); s.run(1000); s.run(5000, wobble(8, 10)); assert.equal(s.loop.pace().step, 3);
  s.run(65000, () => 2); assert.equal(s.loop.pace().step, 1);
  s.run(5000, wobble(8, 10)); s.run(65000, () => 2); assert.equal(s.loop.pace().step, 3, 'still held after the first wait');
  s.run(60000, () => 2); assert.equal(s.loop.pace().step, 1);
});

test('even step: frames slower than any step that may be held are drawn as they come, and the step does not flap', () => {
  const s = screen(1000 / 60); s.run(1000); s.run(60000, wobble(40, 60));
  assert.deepEqual(s.steps, [1]);
});

test('even step: callbacks closer than any screen\'s (a bench without the beat) are never held', () => {
  const s = screen(0.5); s.run(1000); s.run(10000, wobble(8, 10));
  assert.deepEqual(s.steps, [1]); assert.equal(s.loop.pace().refresh, null);
});

test('even step: moved to a slower or a quicker screen, it learns the new refresh', () => {
  for (const [from, to] of [[360, 60], [60, 360]]) {
    const b = browser(), loop = createFrameLoop({ raf: b.raf, caf: b.caf, now: b.now, frame: () => drawn }); let t = 0, drawn = false; loop.start();
    const run = (hz, ms) => { for (const end = t + ms; t < end;) { t += 1000 / hz; b.flush(t); } };
    run(from, 1000); drawn = true; run(from, 1000); run(to, 60000);
    const { step, refresh } = loop.pace(); assert.ok(Math.abs(step * refresh - 1000 / to) < 0.5, `${from} to ${to}: ${step} x ${refresh}`);
  }
});

test('even step: a busy stretch that lets refreshes go by between draws is not taken for a slower screen', () => {
  const s = screen(1000 / 240); s.run(1000); s.run(5000, wobble(13, 16)); assert.equal(s.loop.pace().step, 4);
  s.skip(40, 2); assert.equal(s.loop.pace().step, 4); near(s.loop.pace().refresh, 1000 / 240);
});

test('one clock: over uneven frames three\'s time moves exactly as far as the world, and every pass of a frame reads one time', async () => {
  const { NodeFrame } = await import('../vendor/three/build/three.webgpu.js');
  const frame = new NodeFrame(), clock = holdClock(frame), b = browser(); let world = 0;
  const loop = createFrameLoop({ raf: b.raf, caf: b.caf, now: b.now, frame: (dt) => { world += dt; clock.tick(dt); frame.update(); const first = frame.time; for (const until = performance.now() + 1; performance.now() < until;); frame.update(); assert.equal(frame.time, first); } });
  loop.start(); let t = 0; for (const gap of [7, 3, 12, 2.8, 40, 5, 300, 7]) { t += gap; b.flush(t); near(frame.time, world); }
  assert.ok(world > 0.1); assert.equal(frame.frameId, 16, 'each pass still counts');
});

test('one clock: a three that keeps its clock elsewhere is refused, not left on its own time', () => {
  assert.throws(() => holdClock(undefined), /WORLD_LOOP: three keeps its clock somewhere else/);
});
