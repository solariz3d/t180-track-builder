// world-loop.test.js: node --test app/test/world-loop.test.js. The world's frame loop (app/home/world/loop.js, L322 A): it asks the browser for frames
// while the world shows, and for none while a mode covers it; back, the first frame moves the world by the time since the show, never by the pause.
// The browser's frame clock is the boundary, so it is a fake here: raf queues a callback, flush() runs the queued ones at a given time.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createFrameLoop, createEven, holdClock, MAX_DT, GAP_WHOLE } = require('../home/world/loop.js');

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

test('a frame that comes after a stop moves the world one frame\'s worth, not the stop, and never more than MAX_DT', () => {
  const b = browser(), { loop, dts } = made(b);
  b.at(0); loop.start(); b.flush(900);
  near(dts[0], GAP_WHOLE / 1000);
  assert.ok(dts[0] <= MAX_DT); assert.equal(MAX_DT, 0.1);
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

// ---- the even step: the world's steps (ms) for a run of gaps between frames (ms) ----
const steps = (gaps, even = createEven()) => gaps.map((g) => even.step(g));
const rep = (n, f) => Array.from({ length: n }, (_, i) => (typeof f === 'function' ? f(i) : f));
const sum = (a) => a.reduce((s, x) => s + x, 0);
const spread = (a) => (Math.max(...a) - Math.min(...a)) / (sum(a) / a.length);   // the longest step over the shortest, as a share of the mean
const SCREENS = [60, 144, 240, 360];

test('even step: frames that come evenly move the world by their gap, on a 60, 144, 240 and 360 Hz screen, and from the first one where they fit GAP_WHOLE', () => {
  // (a first gap over GAP_WHOLE could be a stop: the step grows to it)
  for (const hz of SCREENS) for (const n of [1, 2, 3]) { const gap = n * 1000 / hz, got = steps(rep(200, gap)); near(got.at(-1), gap); if (gap <= GAP_WHOLE) for (const s of got) near(s, gap); }
});

test('even step: frames two and three steps of the screen apart by turns move the world nearly alike, and by all of the time', () => {
  // (the share a gap has in the mean grows with the step, so a long gap is let go of a little sooner than a short one: at 20 to 30 frames a second
  // the world's time runs 0.8 % behind the clock's, at 120 to 180 under 0.1 %)
  for (const [hz, most, slow] of [[360, 0.02, 0.002], [240, 0.02, 0.002], [144, 0.04, 0.005], [60, 0.08, 0.01]]) {
    const gaps = rep(2000, (i) => (i % 2 ? 3 : 2) * 1000 / hz), got = steps(gaps);
    assert.ok(spread(got.slice(200)) < most, `${hz} Hz: steps ${(spread(got.slice(200)) * 100).toFixed(1)} % apart (by the gap itself: 40 %)`);
    // (after the first frames: the step sets off at the first gap and grows to the mean)
    const off = sum(got.slice(200)) / sum(gaps.slice(200)) - 1;
    assert.ok(Math.abs(off) < slow, `${hz} Hz: the world's time is ${(off * 100).toFixed(2)} % off the clock's`);
  }
});

test('even step: a late frame and the early one after it, among frames of two steps, leave the steps within 3 % of each other', () => {
  const s = 1000 / 360, gaps = rep(2000, (i) => [2, 2, 2, 3, 1, 2, 2, 3, 1, 2][i % 10] * s), got = steps(gaps);
  assert.ok(spread(got.slice(200)) < 0.03, `${(spread(got.slice(200)) * 100).toFixed(1)} %`);
  assert.ok(Math.abs(sum(got) / sum(gaps) - 1) < 0.005);
});

test('even step: a stop is not made up: the frame after it moves the world one step, a little longer, and none after it moves it less', () => {
  for (const [gap, stop, most] of [[5.5, 150, 1.1], [5.5, 40, 1.1], [1000 / 240 * 3, 110, 1.1], [1000 / 60, 300, 1.15]]) {
    const got = steps([...rep(300, gap), stop, ...rep(300, gap)]), after = got.slice(300);
    assert.ok(after[0] <= most * gap, `${gap} ms frames, a stop of ${stop}: the next frame moves ${after[0].toFixed(2)} ms`);
    assert.ok(Math.min(...after) >= gap - 1e-9, 'no frame crawls after it');
    assert.ok(sum(after) <= 301 * gap + 2 * Math.max(gap, GAP_WHOLE) && sum(after) < 300 * gap + stop, 'the stop is left out of the world\'s time');
  }
});

test('even step: a rate that really changes is followed to 5 % within 0.6 s, slower or quicker, and never past it', () => {
  for (const [from, to] of [[5.5, 11], [11, 5.5], [1000 / 240, 3000 / 240], [1000 / 60, 2000 / 60]]) {
    const got = steps([...rep(300, from), ...rep(Math.ceil(600 / to), to)]);
    assert.ok(Math.abs(got.at(-1) / to - 1) < 0.05, `${from} to ${to} ms: ${got.at(-1).toFixed(2)} after 0.6 s`);
    const turn = got.slice(299); for (let i = 1; i < turn.length; i++) assert.ok((turn[i] - turn[i - 1]) * (to - from) >= -1e-9 && (turn[i] - to) * (to - from) <= 1e-9, 'it goes one way only, and not past the new rate');
  }
});

test('even step: a machine that makes 20 frames a second is not taken for one that stops, from its first frame or after quick ones', () => {
  for (const before of [[], rep(300, 5.5)]) { const got = steps([...before, ...rep(60, 50)]); assert.ok(Math.abs(got.at(-1) / 50 - 1) < 0.03, `${got.at(-1).toFixed(1)} ms after 3 s`); }
});

test('even step: through the loop, uneven frames move the world evenly, and a pause under a mode leaves the step as it was', () => {
  const b = browser(), { loop, dts } = made(b); let t = 0;
  b.at(0); loop.start();
  for (let i = 0; i < 600; i++) { t += (i % 2 ? 3 : 2) * 1000 / 360; b.flush(t); }
  const was = dts.at(-1); assert.ok(spread(dts.slice(200)) < 0.02);
  loop.show(false); b.at(t + 60000); loop.show(true); t += 60000 + 2000 / 360; b.flush(t);
  assert.ok(Math.abs(dts.at(-1) / was - 1) < 0.02, `after the pause ${dts.at(-1)}, before it ${was}`);
});

test('one clock: over uneven frames three\'s time is where the world is while the frame is drawn, not a frame behind', async () => {
  const { NodeFrame } = await import('../vendor/three/build/three.webgpu.js');
  const frame = new NodeFrame(), clock = holdClock(frame), b = browser(); let world = 0;
  const own = () => { frame.update(); b.raf(own); }; b.raf(own);   // three's own frame callback, asked for first
  const loop = createFrameLoop({ raf: b.raf, caf: b.caf, now: b.now, frame: (dt) => { world += dt; clock.tick(dt); near(frame.time, world); near(frame.deltaTime, dt); } });
  loop.start(); let t = 0; for (const gap of [7, 3, 12, 2.8, 40, 5, 300, 7]) { t += gap; b.flush(t); near(frame.time, world); }
  // (the two stops among those gaps are not made up, so the world moved less than the clock)
  assert.ok(world > 0.05); assert.equal(frame.frameId, 8, 'three still counts its frames');
});

test('one clock: a three that keeps its clock elsewhere is refused, not left on its own time', () => {
  assert.throws(() => holdClock(undefined), /WORLD_LOOP: three keeps its clock somewhere else/);
});
