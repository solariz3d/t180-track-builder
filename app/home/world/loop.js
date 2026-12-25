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
// THE EVEN STEP (createEven): a frame does not move the world by the gap since the frame before it. Frames come now two steps of the screen apart, now
// three, and a late one is followed by an early one; moved by its own gap, each late frame shows as a hang and then a catch-up, back and then forth.
// Each frame moves the world by the mean of the gaps lately instead (those of about the last EVEN_MS, the newest counting most), so the steps are
// even and the time is still all handed on: frames two and three steps apart by turns move the world within about 1 % of each other on a 360 Hz
// screen. A STOP IS NOT MADE UP: a gap longer than two even steps (and than GAP_WHOLE) counts for no more than that, so the frame after a stop moves
// the world one step, a little longer, and none after it moves it less: no jump and no crawl. The stop itself no clock can hide. A rate that really
// changes is followed in about half a second, and a machine that makes few frames a second is not taken for one that stops.
//
//   const loop = createFrameLoop({ raf, caf, now, frame, alive })   raf/caf the browser's requestAnimationFrame/cancelAnimationFrame, now() in ms,
//                                                                    frame(dt) one frame (dt in s, 0..MAX_DT), alive() false ends the loop
//   loop.start()  loop.stop()  loop.show(on)  loop.state() -> { running, shown, asked, frames, lastDt }
//   const even = createEven()            even.step(gap) -> the world's step (ms) for a frame that came gap ms after the one before it
//   const clock = holdClock(nodeFrame)   clock.tick(dt) once a frame, before it is drawn
(function () {
'use strict';

const MAX_DT = 0.1;     // s: the longest step a frame takes
const EVEN_MS = 150;    // ms: about how long the mean of the gaps is taken over
const GAP_WHOLE = 17;   // ms: a gap up to this always counts whole (a 60 Hz screen's own step), however short the frames were before it

function createEven() {
  let even = 0;   // ms: the step last given; 0 until a frame has come
  return {
    step(gap) {
      if (!(gap > 0)) return 0;
      const g = Math.min(gap, Math.max(2 * even, GAP_WHOLE));
      // the share a new gap has in the mean goes by the step, so the mean is over about EVEN_MS at any rate; never under 1 in 32 nor over 1 in 3
      even = even ? even + (g - even) * Math.min(1 / 3, Math.max(1 / 32, even / EVEN_MS)) : g;
      return even;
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
  const even = createEven();
  const ask = () => { if (!id && running && shown) { last = now(); id = raf(step); } };
  function step(t) {
    id = 0;
    if (!running || !shown || !alive()) return;
    const dt = Math.min(MAX_DT, even.step(t - last) / 1000); last = t;
    frames++; lastDt = dt;
    frame(dt);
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

const api = { createFrameLoop, createEven, holdClock, MAX_DT, EVEN_MS, GAP_WHOLE };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180WorldLoop = api;
})();
