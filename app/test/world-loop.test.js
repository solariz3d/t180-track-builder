// world-loop.test.js: node --test app/test/world-loop.test.js. The world's frame loop (app/home/world/loop.js, L322 A): it asks the browser for frames
// while the world shows, and for none while a mode covers it; back, the first frame moves the world by the time since the show, never by the pause.
// The browser's frame clock is the boundary, so it is a fake here: raf queues a callback, flush() runs the queued ones at a given time.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createFrameLoop, createGap, holdClock, MAX_DT, GAP_WHOLE } = require('../home/world/loop.js');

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

// ---- a stop is not made up: the world's steps (ms) for a run of gaps between frames (ms) ----
const steps = (gaps, g = createGap()) => gaps.map((x) => g.step(x));
const rep = (n, f) => Array.from({ length: n }, (_, i) => (typeof f === 'function' ? f(i) : f));

test('gaps: frames move the world by their own gap, even or not, once the usual frame is known, on a 60, 144, 240 and 360 Hz screen', () => {
  // (in the first frames a gap of three steps after frames of one is over two usual frames, and is cut)
  for (const hz of [60, 144, 240, 360]) { const s = 1000 / hz, gaps = rep(600, (i) => [1, 2, 2, 3, 2, 2, 1, 2, 2, 3][i % 10] * s);
    assert.deepEqual(steps(gaps).slice(100), gaps.slice(100), `${hz} Hz`); }
});

test('gaps: a stop moves the world by two usual frames at most, or by GAP_WHOLE where that is more, and the frames after it by their own gap', () => {
  for (const [gap, stop, most] of [[5.5, 150, GAP_WHOLE], [5.5, 40, GAP_WHOLE], [12.5, 110, 25], [1000 / 60, 300, 2000 / 60]]) {
    const got = steps([...rep(300, gap), stop, ...rep(300, gap)]);
    near(got[300], most); for (const s of got.slice(301)) near(s, gap);
  }
});

test('gaps: a late frame is no stop: a gap up to two usual frames, and any gap up to GAP_WHOLE, moves the world by itself', () => {
  near(steps([...rep(300, 5.5), 16])[300], 16); near(steps([...rep(300, 12.5), 24.9])[300], 24.9); near(steps([...rep(300, 12.5), 25.1])[300], 25);
});

test('gaps: a machine that makes 20 frames a second is not taken for one that stops, from its first frame or after quick ones', () => {
  for (const before of [[], rep(300, 5.5)]) { const got = steps([...before, ...rep(60, 50)]); near(got.at(-1), 50); assert.ok(got.slice(before.length).filter((s) => s < 50).length < 30, 'within thirty frames'); }
});

test('gaps: through the loop, a pause under a mode is no stop to cut short later: the frame after it moves the world by the time since the show', () => {
  const b = browser(), { loop, dts } = made(b); let t = 0;
  b.at(0); loop.start(); for (let i = 0; i < 300; i++) { t += 5.5; b.flush(t); }
  loop.show(false); b.at(t + 60000); loop.show(true); t += 60000 + 5.5; b.flush(t); near(dts.at(-1), 0.0055);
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

test('a frame is told the whole gap beside its step, so what turns by the clock loses nothing to a stop', () => {
  let at = 0, ask = null; const got = [], loop = createFrameLoop({ raf: (g) => { ask = g; return 1; }, caf: () => {}, now: () => at, frame: (dt, gap) => got.push([dt, gap]) });
  loop.start(); const next = (ms) => { at += ms; const g = ask; ask = null; g(at); }; for (let i = 0; i < 100; i++) next(3); next(90);
  const [dt, gap] = got.at(-1); assert.ok(dt < 0.02, `the world goes ${dt} s`); assert.ok(Math.abs(gap - 0.09) < 1e-9, `the clock ${gap} s`);
  assert.ok(Math.abs(got.reduce((a, q) => a + q[1], 0) - 0.39) < 1e-9);
});
