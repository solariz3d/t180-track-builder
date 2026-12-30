// app/home/world/lost.js: THE HUB COMES BACK FROM A LOST GRAPHICS DEVICE. The driver starts again, the card is taken away, Windows ends a drawing that took too long: what the device held is gone for good, and the renderer
// draws nothing any more while the page lives on. So the world is thrown away and another is built. This file is the rule alone: when, how often, and when to stop. No page, no GPU. node --test app/test/world-lost.test.js
//
// WHERE THE BROWSER ITSELF LOST THE CARD, no world can be built in this page or any other of it: it is asked twice, and then the program begins itself again (anew). The same where the page's own tries are used up.
//
//   const back = createReturn({ build, card, may, anew, mayGo, giveUp, stands })
//     build() -> Promise    a new world; resolved once it stands, rejected when it could not open
//     card() -> Promise     whether the browser has a graphics card to give (the renderer would take the slow way without one and say nothing)
//     may()                 whether it may be built now: not while the window is hidden, and not while a race has the card
//     anew({ fresh }) -> Promise<boolean>   the program begins itself again: true when it does, and then nothing more happens here. fresh: the hub had stood long enough for this loss to be a new one
//     mayGo()               whether it may do so now: not while a race is out. A hidden window or a builder over the hub does not hold it, for without a card they are as dead as the hub
//     giveUp()              nothing helped: the page says so and offers a button
//     stands({ tries, ms }) the hub is there again: by which try, and how long after the loss
//   dark(host, done, fade)   the cover meanwhile: plain, as dark as the window's own ground, over `host` until `done` (a promise) settles either way, then fading for `fade` ms. No opening is played over a hub that comes back. -> a promise, resolved when it is gone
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
  asks: 2,         // times in a row the browser has no card before the program goes
  ask: 150,        // ms between the two
  steady: 60000,   // ms a hub must have stood for the next loss to be a new one and not the same trouble
});

function createReturn({ build, card, may = () => true, anew = async () => false, mayGo = () => true, giveUp, stands = () => {}, bounds = BOUNDS, now = () => performance.now(), after = (f, ms) => setTimeout(f, ms), cancel = (id) => clearTimeout(id) }) {
  for (const [k, f] of Object.entries({ build, card, may, anew, mayGo, giveUp, stands })) if (typeof f !== 'function') throw new Error(`WORLD_LOST: needs ${k}()`);
  let run = 0, tries = 0, lostAt = 0, stoodAt = null, none = 0, fresh = true, owed = false, busy = false, over = false, timer = null;   // run: which try is the living one; what an older one says is not heard
  const clear = () => { cancel(timer); timer = null; };
  const plan = () => {
    clear(); owed = true; busy = false; run++; none = 0;
    if (tries >= bounds.tries) { leave(run); return; }
    timer = after(() => { timer = null; step(); }, bounds.wait + tries * bounds.more);
  };
  const leave = async (mine) => {
    if (!mayGo()) { busy = false; return; }   // (look() asks again)
    busy = true; let gone = false; try { gone = (await anew({ fresh })) === true; } catch (e) { gone = false; }
    if (mine !== run || gone) return;
    owed = busy = false; over = true; giveUp();
  };
  const step = async () => {
    if (!owed || busy || timer !== null) return;   // (look() asks again)
    if (tries >= bounds.tries) { leave(run); return; }
    const mine = run; busy = true;
    let has = false; try { has = !!(await card()); } catch (e) { has = false; }
    if (mine !== run) return;
    if (!has) { if (++none >= bounds.asks) { leave(mine); return; } busy = false; timer = after(() => { timer = null; step(); }, bounds.ask); return; }
    none = 0;
    if (!may()) { busy = false; return; }
    tries++;
    try { await build(); } catch (e) { if (mine === run) plan(); return; }
    if (mine !== run) return;
    owed = busy = false; stoodAt = now(); stands({ tries, ms: Math.round(stoodAt - lostAt) });
  };
  return {
    lost() {
      if (over) return;
      if (stoodAt !== null && now() - stoodAt >= bounds.steady) tries = 0;
      if (!owed) { lostAt = now(); fresh = lostAt - (stoodAt === null ? 0 : stoodAt) >= bounds.steady; }   // (lost again while it opened: the wait goes on from the first)
      stoodAt = null; plan();
    },
    look() { step(); },
    again() { over = false; tries = 0; stoodAt = null; lostAt = now(); plan(); },
    drop() { clear(); run++; owed = busy = over = false; tries = 0; stoodAt = null; },
  };
}

function dark(host, done, fade = 600) {
  const doc = host.ownerDocument, win = doc.defaultView, box = doc.createElement('div'); box.className = 'hub-dark'; box.setAttribute('role', 'status'); box.setAttribute('aria-label', 'The hub is coming back.');
  box.style.cssText = `position:absolute;inset:0;z-index:40;background:#060606;opacity:1;transition:opacity ${fade}ms ease-out`; host.append(box);
  const hold = (e) => { e.preventDefault(); e.stopPropagation(); }; doc.addEventListener('keydown', hold, true);   // (a key would reach the menu under it)
  return Promise.resolve(done).catch(() => null).then(() => { doc.removeEventListener('keydown', hold, true); box.style.opacity = '0'; box.style.pointerEvents = 'none'; return new Promise((r) => win.setTimeout(() => { box.remove(); r(); }, fade)); });
}

const api = { createReturn, dark, BOUNDS };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180WorldLost = api;
})();
