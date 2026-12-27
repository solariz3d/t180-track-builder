// app/home/world/lost.js: THE HUB COMES BACK FROM A LOST GRAPHICS DEVICE. The driver starts again, the card is taken away, Windows ends a drawing that took too long: what the device held is gone for good, and the renderer
// draws nothing any more while the page lives on. So the world is thrown away and another is built. This file is the rule alone: when, how often, and when to stop. No page, no GPU. node --test app/test/world-lost.test.js
//
//   const back = createReturn({ build, card, may, giveUp, stands })
//     build() -> Promise    a new world; resolved once it stands, rejected when it could not open
//     card() -> Promise     whether the browser has a graphics card to give (the renderer would take the slow way without one and say nothing)
//     may()                 whether it may be built now: not while the window is hidden, and not while a race has the card
//     giveUp()              the tries are used up: the page says so and offers a button
//     stands({ tries, ms }) the hub is there again: by which try, and how long after the loss
//   back.lost()   the device was lost, of a standing world or of one still opening
//   back.look()   something changed that may() reads: look again
//   back.again()  he asked for it: all the tries anew
//   back.drop()   a world is being built by another way: nothing is owed
(function () {
'use strict';

const BOUNDS = Object.freeze({
  tries: 3,        // in a row, then the button
  wait: 300,       // ms before the first try: the driver needs a moment, and a loss seldom comes alone
  more: 2000,      // ms more before each further one
  steady: 60000,   // ms a hub must have stood for the next loss to be a new one and not the same trouble
});

function createReturn({ build, card, may = () => true, giveUp, stands = () => {}, bounds = BOUNDS, now = () => performance.now(), after = (f, ms) => setTimeout(f, ms), cancel = (id) => clearTimeout(id) }) {
  for (const [k, f] of Object.entries({ build, card, may, giveUp, stands })) if (typeof f !== 'function') throw new Error(`WORLD_LOST: needs ${k}()`);
  let run = 0, tries = 0, lostAt = 0, stoodAt = null, owed = false, busy = false, over = false, timer = null;   // run: which try is the living one; what an older one says is not heard
  const clear = () => { cancel(timer); timer = null; };
  const plan = () => {
    clear(); owed = true; busy = false; run++;
    if (tries >= bounds.tries) { owed = false; over = true; giveUp(); return; }
    timer = after(() => { timer = null; step(); }, bounds.wait + tries * bounds.more);
  };
  const step = async () => {
    if (!owed || busy || timer !== null || !may()) return;   // (look() asks again)
    const mine = run; busy = true;
    let has = false; try { has = !!(await card()); } catch (e) { has = false; }
    if (mine !== run) return;
    if (!may()) { busy = false; return; }
    tries++;
    if (!has) { plan(); return; }
    try { await build(); } catch (e) { if (mine === run) plan(); return; }
    if (mine !== run) return;
    owed = busy = false; stoodAt = now(); stands({ tries, ms: Math.round(stoodAt - lostAt) });
  };
  return {
    lost() {
      if (over) return;
      if (stoodAt !== null && now() - stoodAt >= bounds.steady) tries = 0;
      if (!owed) lostAt = now();   // (lost again while it opened: the wait goes on from the first)
      stoodAt = null; plan();
    },
    look() { step(); },
    again() { over = false; tries = 0; stoodAt = null; lostAt = now(); plan(); },
    drop() { clear(); run++; owed = busy = over = false; tries = 0; stoodAt = null; },
  };
}

const api = { createReturn, BOUNDS };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180WorldLost = api;
})();
