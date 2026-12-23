// app/home/world/loop.js: THE WORLD's FRAME LOOP (L322 A), the one place that asks the browser for the world's frames.
// node --test app/test/world-loop.test.js
//
// THE PAUSE: while a mode covers the world (Textures, Settings, Media; app/home/page.js says so through entry.js's show()), show(false) cancels the frame
// already asked for and asks for none until show(true): no tick, no draw, and no wake-up of the page's thread for the world at all. show(true) asks for
// the next frame at once, its clock started at the show, so that frame moves nothing by the pause's length (its dt runs from the show, not from the
// last frame before the pause): the world is back within one frame, where it was. A frame that throws is not caught here: the loop ends with it, as
// the world's own loop did before this file.
//
// THE EVEN STEP (createPace): a frame that does not fit the screen's step waits for the next one, so frames that just miss come out now two steps apart,
// now three, and the eye sees the unevenness. When frames keep missing, the loop draws on every second step, or third, or as few more as it takes, and
// lets the callbacks between go by undrawn. The screen's own step is read from callbacks that drew nothing (the load has hundreds); until it is known,
// and where no step up to HOLD_MAX fits, every callback draws. It goes up after two bad seconds together, and down only after a long calm, longer each
// time going down proved wrong: a change of step is itself a stutter.
//
// ONE CLOCK (holdClock): three's own time, which moves water, steam and leaves, ran on performance.now() at each pass; it is handed the world's time.
//
//   const loop = createFrameLoop({ raf, caf, now, frame, alive })   raf/caf the browser's requestAnimationFrame/cancelAnimationFrame, now() in ms,
//                                                                    frame(dt) one frame (dt in s, 0..MAX_DT; false when it drew nothing), alive() false ends the loop
//   loop.start()  loop.stop()  loop.show(on)  loop.state() -> { running, shown, asked, frames, lastDt }
//   loop.pace() -> { step, refresh, drawn, missed, changes }          step 1 draws every refresh; refresh in ms, null until known
//   const clock = holdClock(nodeFrame)   clock.tick(dt) once a frame, before it is drawn
(function () {
'use strict';

const MAX_DT = 0.1;   // s: the longest step a frame takes (a slow frame moves the world 0.1 s at most, as before L322)

const HOLD_MAX = 34;                    // ms: no step longer than this is held (30 frames a second)
const LEAST_REFRESH = 1.5;              // ms: callbacks closer than this come from no screen (a bench without the screen's beat)
const LOOK = 1000, HELD = 20000;        // ms: a look at how frames fit; how long a held step is judged over
const CALM = 60000, CALM_MAX = 480000;  // ms: how long frames must fit a shorter step before it is taken, at first and at most

/** The smallest of the steps these intervals share, or null: at least half of them lie within a tenth of it. */
function beatOf(list) {
  const a = [...list].sort((x, y) => x - y), b = a[a.length >> 2], near = a.filter((x) => Math.abs(x - b) <= 0.1 * b);
  return b >= LEAST_REFRESH && near.length * 2 >= a.length ? near.reduce((s, x) => s + x, 0) / near.length : null;
}

function createPace() {
  let refresh = null, unlike = 0, step = 1, drawn = 0, missed = 0, changes = 0;
  const idle = [], all = [];                               // the last intervals after a callback that drew nothing, and after any
  let look = null, bad = 0, badNeeds = [], held = null, calm = null, calmFor = CALM, fell = -Infinity, gaveUp = -Infinity, clock = 0;
  const steps = (ms) => Math.max(1, Math.round(ms / refresh));
  const fresh = () => ({ ms: 0, n: 0, late: 0, needs: [] });
  const clear = () => { look = fresh(); held = fresh(); calm = fresh(); bad = 0; badNeeds = []; };
  clear();
  const keep = (list, x) => { list.push(x); if (list.length > 16) list.shift(); };
  // the shortest step that this share of the frames fit; null when it is longer than may be held
  const fits = (needs, share) => { const a = [...needs].sort((x, y) => x - y), n = a[Math.min(a.length - 1, Math.floor(share * a.length))]; return n * refresh <= HOLD_MAX ? n : null; };
  const take = (n) => { if (n !== step) { step = n; changes++; } clear(); };
  const up = (needs) => {
    const n = fits(needs, 0.95);
    if (n === null) { if (step > 1) gaveUp = clock; return take(1); }   // too slow for any step: every callback again, and no new try before a calm's length
    if (step === 1 && clock - gaveUp < calmFor) return clear();
    if (clock - fell < 2 * CALM) calmFor = Math.min(CALM_MAX, 2 * calmFor);   // the last way down was wrong
    fell = -Infinity; take(Math.max(n, (step + 1) * refresh <= HOLD_MAX ? step + 1 : step));
  };
  function learn(ms, drew) {
    keep(all, ms); if (!drew) { keep(idle, ms); unlike = refresh !== null && Math.abs(ms - refresh) > 0.15 * refresh ? unlike + 1 : 0; }
    let b = !drew && idle.length >= 8 ? beatOf(idle) : null;
    if (b === null && refresh !== null && all.length === 16) { const a = beatOf(all); if (a !== null && a < 0.7 * refresh) b = a; }   // a quicker screen than the one known
    if (b === null) return;
    if (refresh !== null && Math.abs(b - refresh) <= 0.15 * refresh) { refresh += 0.1 * (b - refresh); return; }
    if (refresh !== null && b > refresh && unlike < 60) return;   // a busy stretch lets refreshes go by: only a slower screen never shows the old one again
    refresh = b; unlike = 0; take(1); calmFor = CALM; idle.length = 0; all.length = 0;
  }
  return {
    /** the time from one callback to the next, and whether the first of them drew */
    callback(ms, drew) { if (!(ms > 0) || ms > 250) return; clock += ms; learn(ms, drew); if (drew && refresh !== null) { const n = steps(ms); look.needs.push(n); } },
    /** is a frame due, this long after the last one drawn? */
    due: (ms) => refresh === null || step === 1 || ms >= (step - 0.5) * refresh,
    /** a frame drawn, this long after the one before it */
    drew(ms) {
      if (refresh === null || !(ms > 0) || ms > 250) return;
      const late = steps(ms) > step; drawn++; if (late) missed++;
      for (const w of [look, held]) { w.ms += ms; w.n++; if (late) w.late++; }
      if (look.ms >= LOOK) {
        if (look.late > 0.05 * look.n) { bad++; badNeeds.push(...look.needs); } else { bad = 0; badNeeds = []; }
        held.needs.push(...look.needs);
        if (look.needs.filter((n) => n >= step).length > Math.max(1, 0.02 * look.n)) calm = fresh(); else { calm.ms += look.ms; calm.needs.push(...look.needs); }
        look = fresh(); if (bad >= 2) return up(badNeeds);
        if (held.ms >= HELD) { if (step > 1 && held.late > 0.01 * held.n) return up(held.needs); held = fresh(); }
        if (step > 1 && calm.ms >= calmFor) { const n = fits(calm.needs, 0.99); if (n !== null && n < step) { fell = clock; return take(n); } calm = fresh(); }
      }
    },
    state: () => ({ step, refresh, drawn, missed, changes }),
  };
}

function holdClock(nodeFrame) {
  if (!nodeFrame || typeof nodeFrame.update !== 'function') throw new Error('WORLD_LOOP: three keeps its clock somewhere else, so water and steam cannot be given the world\'s time');
  let time = nodeFrame.time || 0, delta = 0;
  nodeFrame.update = function () { this.frameId++; this.time = time; this.deltaTime = delta; };   // called at each pass: a frame's passes now share one time
  return { tick(dt) { time += dt; delta = dt; }, time: () => time };
}

function createFrameLoop({ raf, caf, now, frame, alive = () => true } = {}) {
  for (const [k, f] of Object.entries({ raf, caf, now, frame, alive })) if (typeof f !== 'function') throw new Error(`WORLD_LOOP: needs ${k}()`);
  let running = false, shown = true, id = 0, last = 0, frames = 0, lastDt = null, called = null, drew = false, drawnLast = false, began = true;
  const pace = createPace();
  const ask = () => { if (!id && running && shown) { last = now(); called = null; began = true; id = raf(step); } };
  function step(t) {
    id = 0;
    if (!running || !shown || !alive()) return;
    if (called !== null) pace.callback(t - called, drew); called = t;
    if (!began && !pace.due(t - last)) { drew = false; id = raf(step); return; }   // between two steps: nothing moves, nothing is drawn
    const since = t - last, dt = Math.max(0, Math.min(MAX_DT, since / 1000)), was = drawnLast; last = t;
    frames++; lastDt = dt;
    drew = drawnLast = frame(dt) !== false;
    if (!began && was && drew) pace.drew(since); began = false;
    if (!id && running && shown) id = raf(step);   // (not ask(): its clock restart is for a start or a show, never between two frames)
  }
  const cancel = () => { if (id) caf(id); id = 0; };
  return {
    start() { running = true; ask(); },
    stop() { running = false; cancel(); },
    show(on) { shown = !!on; if (shown) ask(); else cancel(); },
    state: () => ({ running, shown, asked: !!id, frames, lastDt }),
    pace: pace.state,
  };
}

const api = { createFrameLoop, createPace, holdClock, MAX_DT };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180WorldLoop = api;
})();
