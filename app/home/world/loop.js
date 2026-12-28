// app/home/world/loop.js: THE WORLD's FRAME LOOP (L322 A), the one place that asks the browser for the world's frames.
// node --test app/test/world-loop.test.js
//
// THE PAUSE: while a mode covers the world (Textures, Settings, Media; app/home/page.js says so through entry.js's show()), show(false) cancels the frame
// already asked for and asks for none until show(true): no tick, no draw, and no wake-up of the page's thread for the world at all. show(true) asks for
// the next frame at once, its clock started at the show, so that frame moves nothing by the pause's length (its dt runs from the show, not from the
// last frame before the pause): the world is back within one frame, where it was. A frame that throws is not caught here: the loop ends with it, as
// the world's own loop did before this file.
//
// ONE CLOCK (holdClock): three's own time, which moves water, steam and leaves, ran on performance.now() at each pass of a frame, while the world moves by
// the browser's frame time; it is handed the world's time instead, one for the whole frame.
//
// A STOP IS NOT MADE UP (createGap): a frame moves the world by the gap since the frame before it, which keeps the world's time nearest the clock's.
// Only a stop is cut short: a gap longer than two usual frames (and than GAP_WHOLE) moves the world by no more than that, so the car and the camera
// do not jump by the length of a stop when it ends. The usual frame is the mean of the gaps over about USUAL_MS, the newest counting most, so a
// machine that makes few frames a second is not taken for one that stops. (Moving the world by that mean itself was tried: its steps are even, and
// its time strays twice as far from the clock's, measured in the running hub. It was taken out.)
//
// WHAT TURNS BY THE CLOCK: a frame is handed the whole gap beside its step, and the cars' tables turn by that (world.js). A thing that turns at one rate is followed by the eye, and is looked for where
// it would be by now: cut short at every stop it loses that much each time, and while the places come in that is a turn that sticks.
//
//   const loop = createFrameLoop({ raf, caf, now, frame, alive })   raf/caf the browser's requestAnimationFrame/cancelAnimationFrame, now() in ms,
//                                                                    frame(dt, gap) one frame (dt in s, 0..MAX_DT; gap: s by the clock since the one before), alive() false ends the loop
//   loop.start()  loop.stop()  loop.show(on)  loop.state() -> { running, shown, asked, frames, lastDt }
//   const gaps = createGap()             gaps.step(gap) -> the world's step (ms) for a frame that came gap ms after the one before it
//   const clock = holdClock(nodeFrame)   clock.tick(dt) once a frame, before it is drawn
(function () {
'use strict';

const MAX_DT = 0.1;      // s: the longest step a frame takes
const LONGEST = 1;       // s: and the longest of the clock's own
const USUAL_MS = 150;    // ms: about how long the usual frame is the mean over
const GAP_WHOLE = 17;    // ms: a gap up to this always counts whole (a 60 Hz screen's own step), however short the frames were before it

function createGap() {
  let usual = 0;   // ms: the usual frame; 0 until a frame has come
  return {
    step(gap) {
      if (!(gap > 0)) return 0;
      const g = Math.min(gap, Math.max(2 * usual, GAP_WHOLE));
      // the share a new gap has in the mean goes by the mean, so it is over about USUAL_MS at any rate; never under 1 in 32 nor over 1 in 3
      usual = usual ? usual + (g - usual) * Math.min(1 / 3, Math.max(1 / 32, usual / USUAL_MS)) : g;
      return g;
    },
  };
}

function holdClock(nodeFrame) {
  if (!nodeFrame || typeof nodeFrame.update !== 'function') throw new Error('WORLD_LOOP: three keeps its clock somewhere else, so water and steam cannot be given the world\'s time');
  nodeFrame.update = function () { this.frameId++; };   // three calls it once a browser frame, before the world's own: a time set there would come a frame late
  return { tick(dt) { nodeFrame.time += dt; nodeFrame.deltaTime = dt; } };
}

function createFrameLoop({ raf, caf, now, frame, alive = () => true } = {}) {
  for (const [k, f] of Object.entries({ raf, caf, now, frame, alive })) if (typeof f !== 'function') throw new Error(`WORLD_LOOP: needs ${k}()`);
  let running = false, shown = true, id = 0, last = 0, frames = 0, lastDt = null;
  const gaps = createGap();
  const ask = () => { if (!id && running && shown) { last = now(); id = raf(step); } };
  function step(t) {
    id = 0;
    if (!running || !shown || !alive()) return;
    const dt = Math.min(MAX_DT, gaps.step(t - last) / 1000), before = last; last = t;
    frames++; lastDt = dt;
    frame(dt, Math.min(LONGEST, Math.max(0, t - before) / 1000), t);   // t: the browser's own time of this frame, ms
    if (!id && running && shown) id = raf(step);   // (not ask(): its clock restart is for a start or a show, never between two frames)
  }
  const cancel = () => { if (id) caf(id); id = 0; };
  return {
    start() { running = true; ask(); },
    stop() { running = false; cancel(); },
    show(on) { shown = !!on; if (shown) ask(); else cancel(); },
    state: () => ({ running, shown, asked: !!id, frames, lastDt }),
  };
}

const api = { createFrameLoop, createGap, holdClock, MAX_DT, USUAL_MS, GAP_WHOLE };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180WorldLoop = api;
})();
