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
//   const loop = createFrameLoop({ raf, caf, now, frame, alive })   raf/caf the browser's requestAnimationFrame/cancelAnimationFrame, now() in ms,
//                                                                    frame(dt) one frame (dt in s, 0..MAX_DT), alive() false ends the loop
//   loop.start()  loop.stop()  loop.show(on)  loop.state() -> { running, shown, asked, frames, lastDt }
//   const clock = holdClock(nodeFrame)   clock.tick(dt) once a frame, before it is drawn
(function () {
'use strict';

const MAX_DT = 0.1;   // s: the longest step a frame takes (a slow frame moves the world 0.1 s at most, as before L322)

function holdClock(nodeFrame) {
  if (!nodeFrame || typeof nodeFrame.update !== 'function') throw new Error('WORLD_LOOP: three keeps its clock somewhere else, so water and steam cannot be given the world\'s time');
  let time = nodeFrame.time || 0, delta = 0;
  nodeFrame.update = function () { this.frameId++; this.time = time; this.deltaTime = delta; };   // called at each pass: a frame's passes share one time
  return { tick(dt) { time += dt; delta = dt; } };
}

function createFrameLoop({ raf, caf, now, frame, alive = () => true } = {}) {
  for (const [k, f] of Object.entries({ raf, caf, now, frame, alive })) if (typeof f !== 'function') throw new Error(`WORLD_LOOP: needs ${k}()`);
  let running = false, shown = true, id = 0, last = 0, frames = 0, lastDt = null;
  const ask = () => { if (!id && running && shown) { last = now(); id = raf(step); } };
  function step(t) {
    id = 0;
    if (!running || !shown || !alive()) return;
    const dt = Math.max(0, Math.min(MAX_DT, (t - last) / 1000)); last = t;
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

const api = { createFrameLoop, holdClock, MAX_DT };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180WorldLoop = api;
})();
