// app/home/paint/exact.js: THE EXACT DRAG, the track builder's own (app/core/handles.js: scrubGain), for whatever in Paint is a number: a slow hand is one small step a pixel, a quick one goes
// with the hand, eased between. Shift: always the small step. Ctrl: round numbers.
//   makeValue({ value, step, per, snap, min, max }) -> { move(px, speed, { shift, ctrl }) -> the value now }      per: what a pixel is worth to a quick hand; speed in pixels a millisecond
//   makeHand({ win, now }) -> { start(e), feed(e) -> { dx, dy, speed }, stop([x, y]), busy() }      the pointer's way since the last event; the hidden cursor is put back where it was grabbed, by the
//                                native window, before it runs out of screen. No pointer lock: the browser would lay a notice over the page (handles.js has that history)
'use strict';
const { scrubGain, SPEED_SLOW } = require('../../core/handles.js');

const LIKE = 'bank', LOW = scrubGain(LIKE, SPEED_SLOW);   // its easing, from any kind of its own: 0 at a slow hand, 1 at a quick one
const share = (speed) => (scrubGain(LIKE, speed) - LOW) / (1 - LOW);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const HAND = { back: 120, wait: 250, misses: 3, window: 60 };   // px from the grab, ms, times, ms

function makeValue({ value, step, per, snap, min = -Infinity, max = Infinity }) {
  let raw = value;
  return { move(px, speed, { shift = false, ctrl = false } = {}) {
    const quick = Math.max(step, per), rate = shift ? step : ctrl ? quick : step + (quick - step) * share(speed); raw = clamp(raw + px * rate, min, max);
    const to = ctrl ? snap : step; return clamp(+(Math.round(raw / to) * to).toFixed(6), min, max);
  } };
}

function makeHand({ win, now = () => win.performance.now() }) {
  let h = null; const native = () => { const T = win.__TAURI__, w = T && T.window && T.window.getCurrentWindow && T.window.getCurrentWindow(), P = T && T.dpi && T.dpi.LogicalPosition; return w && w.setCursorPosition && P ? { w, P } : null; };
  const put = (g, n) => { const no = (err) => { g.misses = HAND.misses; console.warn('paint: the cursor could not be put back:', err && err.message ? err.message : err); }; try { const r = n.w.setCursorPosition(new n.P(g.x0, g.y0)); if (r && typeof r.catch === 'function') r.catch(no); } catch (err) { no(err); } };
  return {
    busy: () => !!h,
    start(e) { h = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, trail: [{ at: 0, t: now() }], way: 0, sent: null, misses: 0, moved: false }; },
    feed(e) {
      if (!h) return { dx: 0, dy: 0, speed: 0 }; const x = e.clientX, y = e.clientY, t = now(); let fx = h.x, fy = h.y;
      if (h.sent && Math.hypot(x - h.x0, y - h.y0) < Math.hypot(x - h.sent.x, y - h.sent.y)) { fx = h.x0; fy = h.y0; h.sent = null; h.misses = 0; }   // it is back: from here on it goes from the grab
      const dx = x - fx, dy = y - fy; h.x = x; h.y = y; h.moved = h.moved || !!(dx || dy); h.way += Math.hypot(dx, dy); h.trail.push({ at: h.way, t }); while (h.trail.length > 2 && t - h.trail[1].t >= HAND.window) h.trail.shift();
      if (h.sent ? t > h.sent.until : Math.hypot(x - h.x0, y - h.y0) >= HAND.back) { const n = h.misses < HAND.misses ? native() : null; if (n) { h.misses += h.sent ? 1 : 0; h.sent = { x: h.sent ? h.sent.x : x, y: h.sent ? h.sent.y : y, until: t + HAND.wait }; put(h, n); } }
      return { dx, dy, speed: (h.way - h.trail[0].at) / Math.max(1, t - h.trail[0].t) };
    },
    stop(to = null) { const g = h; h = null; if (g && g.moved) { const n = native(); if (n) put(to ? { ...g, x0: to[0], y0: to[1] } : g, n); } },   // to: where the cursor comes out again, if not where it went in
  };
}
module.exports = { makeValue, makeHand, share };
