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

test('one clock: over uneven frames three\'s time is where the world is while the frame is drawn, not a frame behind', async () => {
  const { NodeFrame } = await import('../vendor/three/build/three.webgpu.js');
  const frame = new NodeFrame(), clock = holdClock(frame), b = browser(); let world = 0;
  const own = () => { frame.update(); b.raf(own); }; b.raf(own);   // three's own frame callback, asked for first
  const loop = createFrameLoop({ raf: b.raf, caf: b.caf, now: b.now, frame: (dt) => { world += dt; clock.tick(dt); near(frame.time, world); near(frame.deltaTime, dt); } });
  loop.start(); let t = 0; for (const gap of [7, 3, 12, 2.8, 40, 5, 300, 7]) { t += gap; b.flush(t); near(frame.time, world); }
  assert.ok(world > 0.1); assert.equal(frame.frameId, 8, 'three still counts its frames');
});

test('one clock: a three that keeps its clock elsewhere is refused, not left on its own time', () => {
  assert.throws(() => holdClock(undefined), /WORLD_LOOP: three keeps its clock somewhere else/);
});
