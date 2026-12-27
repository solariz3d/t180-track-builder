// app/home/world/pixels.js: THE WORLD's RESOLUTION (L325 A, his 03:41 on 12-10: "it should at least scale to the users display resolution first, then
// we will see if it needs AA"). node --test app/test/world-pixels.test.js
//
// The world draws at the display's device pixel ratio, so on a screen scaled above 100 % it is drawn at the screen's own pixels and not stretched up
// from CSS ones (before L325 it drew at 1). The ratio is capped at RATIO_CAP: the GPU's work grows with the square of the ratio, and past the cap a
// screen above 150 % draws at 1.5 (the cap's cost is measured in handback/p-l325-dpr-A_2026-12-12.md). A change of
// the ratio (the window moved to another monitor, or Windows' scaling changed) is followed: watchRatio hands on the new ratio and the world re-fits.
// SSR runs at half resolution above SSR_HALF_ABOVE real rows (CSS rows times the ratio in use). No anti-aliasing here: that waits on his eyes.
//
//   fit(renderer, { dpr, w, h })   the renderer at ratioFor(dpr) and w x h CSS pixels (its canvas not restyled) -> { ratio, ssr }  (ssr: SSR's scale)
//   ratioFor(dpr)                  the ratio drawn at: dpr capped at RATIO_CAP; 1 when dpr is not a positive finite number
//   watchRatio(win, onChange)      onChange(devicePixelRatio) on each change of it -> stop()
//   whenStill(f, ms)               { again(), stop() }: f once, when again() has not been called for ms. A window's edge being pulled asks for a size at every step, and each
//                                  new size makes every picture the world draws into anew on the card
(function () {
'use strict';

const RATIO_CAP = 1.5;        // the most device pixels per CSS pixel the world draws at. 1.5 is his laptop's 150 % in full; on L (RTX 5070 Ti Laptop)
                              // the turning frame's p95 was 7.0-7.2 ms at 1 (1707 x 1040), 7.9-8.7 ms at 1.5 and 11.3-12.1 ms at 2 (handback/p-l325-dpr-A_2026-12-12.md)
const SSR_HALF_ABOVE = 1080;  // real rows: SSR at half resolution above this (the plan's item 5)

const ratioFor = (dpr, cap = RATIO_CAP) => (typeof dpr === 'number' && Number.isFinite(dpr) && dpr > 0 ? Math.min(dpr, cap) : 1);

function fit(renderer, { dpr, w, h }) {
  const ratio = ratioFor(dpr);
  if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);   // three re-sizes the canvas on each call, so only on a change
  renderer.setSize(w, h, false);
  return { ratio, ssr: h * ratio > SSR_HALF_ABOVE ? 0.5 : 1 };
}

// the browser says a ratio changed only through a resolution query that stops matching, so the query is made again on the new ratio after each change
function watchRatio(win, onChange) {
  let mq = null, stopped = false;
  const fire = () => { if (stopped) return; arm(); onChange(win.devicePixelRatio); };
  const arm = () => { if (mq) mq.removeEventListener('change', fire); mq = win.matchMedia(`(resolution: ${win.devicePixelRatio}dppx)`); mq.addEventListener('change', fire); };
  arm();
  return () => { stopped = true; if (mq) mq.removeEventListener('change', fire); mq = null; };
}

function whenStill(f, ms, { after = (g, t) => setTimeout(g, t), cancel = (id) => clearTimeout(id) } = {}) {
  let timer = null, stopped = false;
  return { again() { if (stopped) return; cancel(timer); timer = after(() => { timer = null; f(); }, ms); }, stop() { stopped = true; cancel(timer); timer = null; } };
}

const api = { RATIO_CAP, SSR_HALF_ABOVE, ratioFor, fit, watchRatio, whenStill };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180WorldPixels = api;
})();
