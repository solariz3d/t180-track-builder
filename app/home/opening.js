// app/home/opening.js: HOW THE HUB OPENED, WRITTEN DOWN from the page's first moment (loaded first in its head). The world's own record (world/walk/record.js) begins once the hub is drawn, so a
// picture that stood still before that was in no log. node --test app/test/home-opening.test.js
//
// Two lines go to the same log (append_input_log): one when the hub shows, one UNTIL ms after the page began. Each: { opening, ms (since the page began), hub (when it showed, ms),
//   stops: the longest waits between two of the page's frames, longest first: { at, ms, what: [[where, ms], ...] } }
// what: the scripts that ran in that wait, as the browser names them (long-animation-frame: only frames of 50 ms and more); none: the page did nothing the browser names, so the wait was another's.
// intro: the same of the intro's own thread (intro/worker.js), which is what one sees: { frames, stop, at }.
//
//   createOpening({ write(text), now, stamp?, until? }) -> { frame(t), long({ at, ms, what }), shown(intro, at), end() }     pure: no page
(function (root) {
'use strict';
const KEEP = 12, LEAST = 25, UNTIL = 90000;   // so many stops in a line; ms: a shorter wait is no stop; ms: how long after the page began

function createOpening({ write, now, stamp = () => new Date().toISOString(), until = UNTIL, onError = (e) => console.warn(`the opening's record: ${(e && e.message) || e}`) } = {}) {
  if (typeof write !== 'function' || typeof now !== 'function') throw new Error('OPENING: needs write() and now()');
  let last = 0, stops = [], longs = [], hub = null, over = false;   // the first wait is from the page's own beginning
  const r = Math.round;
  // the names come after the frame they belong to, so they are put to the waits only when a line is written
  const told = (s) => { const by = new Map(); for (const l of longs) { if (l.at + l.ms <= s.at || l.at >= s.at + s.ms) continue; for (const [w, ms] of l.what) by.set(w, (by.get(w) || 0) + ms); }
    return { at: r(s.at), ms: r(s.ms), what: [...by].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([w, ms]) => [w, r(ms)]) }; };
  const line = (what, more = {}) => { const list = stops.slice().sort((a, b) => b.ms - a.ms).slice(0, KEEP).map(told); stops = []; longs = [];
    try { Promise.resolve(write(`${JSON.stringify({ time: stamp(), opening: what, ms: r(now()), hub: hub === null ? null : r(hub), ...more, stops: list })}\n`)).catch(onError); } catch (e) { onError(e); } };
  const end = () => { if (over) return; over = true; line(hub === null ? 'the hub has not shown' : 'after it showed'); };
  return {
    frame(t) { if (over) return; if (t - last >= LEAST) { stops.push({ at: last, ms: t - last }); if (stops.length > 400) stops = stops.sort((a, b) => b.ms - a.ms).slice(0, KEEP); } last = t; if (t >= until) end(); },
    long(l) { if (!over && longs.length < 2000) longs.push(l); },
    shown(intro = null, at = now()) { if (over || hub !== null) return; hub = at; line('until it showed', intro ? { intro } : {}); },
    end, over: () => over,
  };
}

if (typeof module !== 'undefined' && module.exports) { module.exports = { createOpening, LEAST, KEEP, UNTIL }; return; }
const native = () => root.__TAURI__ && root.__TAURI__.core;
const rec = root.T180Opening = createOpening({ now: () => performance.now(), write: (text) => { if (root.__openingLines) root.__openingLines.push(text); return native() ? native().invoke('append_input_log', { text }) : null; } });
const beat = () => { rec.frame(performance.now()); if (!rec.over()) requestAnimationFrame(beat); }; requestAnimationFrame(beat);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') rec.end(); });   // a hidden page is given no frames: that is no stop
try {
  const file = (s) => String(s || '').replace(/^.*\/app\//, '').replace(/[?#].*$/, '');
  new PerformanceObserver((l) => { for (const e of l.getEntries()) rec.long({ at: e.startTime, ms: e.duration,
    what: e.scripts.map((s) => [`${file(s.sourceURL) || s.invoker || s.invokerType}${s.sourceFunctionName ? ` ${s.sourceFunctionName}` : ''}${s.sourceCharPosition > 0 ? ` @${s.sourceCharPosition}` : ''}`, s.duration]) }); }).observe({ type: 'long-animation-frame', buffered: true });
} catch (e) { /* a browser without it: the waits are kept, without names */ }
})(typeof window !== 'undefined' ? window : globalThis);
