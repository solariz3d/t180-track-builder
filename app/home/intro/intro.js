// app/home/intro/intro.js: THE HUB'S INTRO (L319 C, plan_l319_world_in_hub_2026-12-09.md). In the spirit of Consonance's signal intro (three
// dissonant waves resolving into one consonant signal, then the name): here three lines resolve into ONE racing line, drawn left to right like a lap
// trace, a light runs along it, and the name comes up under it. It covers the stage while the hub's first loads run, the WHOLE of them since L330 (his
// 2026-12-12 00:46, "the intro is too fast, doesnt even let us get time to load"; whole(): the first scan, the world ready, every car placed and the chosen
// car and its neighbours in their full pictures, so the streaming and its hitch happen under it, never in view):
//   - it ENDS WHEN THE LOAD IS DONE, but NOT BEFORE MIN_MS (the resolve, one full lap and the name play out); a load already done when it starts
//     (within QUICK_MS) shows nothing: it is removed before a fade, so a ready hub never flashes it;
//   - it is SKIPPABLE: a click anywhere or any key ends it at once, and the loads go on behind; not at the hub's own opening (skippable: false), where
//     there is no world to skip to yet, and the click that brings the window to the front would uncover the menus over nothing;
//   - it RESPECTS REDUCED MOTION: with the system's reduced motion, or the hub's Racing FX switched off, it is one still frame and no fade;
//   - it NEVER HIDES AN UNBOUNDED LOAD: at CAP_MS it ends whatever the load is doing, and the page shows what it has (the world slot's
//     placeholder until the world is ready, page.js). It is silent: the hub plays no sound of its own.
// It names no colour: the canvas takes the look's --bg, --text, --dim and --accent and the --display font from hidden spans home.css colours.
//
//   const s = T180Intro.settle(until, { cap, min })   the timing alone (no DOM; node tests it): s.done -> { how: 'loaded'|'failed'|'cap'|'skipped', ms, error }
//                                                and s.skip(); `until` is a promise (or a value, which is a load already done)
//   T180Intro.whole({ scanned, ready, el })   the hub's whole load as one promise (el is the t180-world element, whose W carries restDone and sharpDone)
//   const i = T180Intro.play(host, { until, cap, still })   the intro over `host` (the stage): i.done as above, i.skip(), i.el (removed when done)
(function () {
'use strict';
const RESOLVE_MS = 1100;   // the three lines resolve into one and it is drawn across
const LAP_MS = 1400;       // then a light runs along it, once a lap, until the load is done
const MIN_MS = RESOLVE_MS + LAP_MS;   // L330: the shortest it plays when it plays at all: the resolve (the name is up at its end) and one full lap
// L330: the whole load measured on L (machine L, headless Chrome, the world's own code at bb49977 over L's 7 T-180 cars, from the page's start: world ready
// 2.8-3.7 s, the chosen car's neighbours in their full pictures 3.3-4.5 s, every car placed 3.4-4.6 s; 3 runs, the most 4,637 ms, rounded up). A slow PC is
// taken as SLOW_PC times L (inferred: a weaker GPU compiles and uploads slower, an older disk reads slower; not measured). That was before the desert: an
// opening with fourteen cars drew its world some 22 s after the page began, and a cap of 15 s left the menus standing over an empty stage until then.
// The cap is there for a load that never ends, so it lies well past the longest that does
const WHOLE_ON_L_MS = 4700;
const SLOW_PC = 3;
const CAP_MS = 60000;      // the longest it covers a load
const FADE_MS = 180;       // the fade out (home.css .intro's transition)
const QUICK_MS = 60;       // a load done within this is removed at once, so a ready hub never flashes the intro

function settle(until, { cap = CAP_MS, min = MIN_MS, timers = { set: (f, ms) => setTimeout(f, ms), clear: (id) => clearTimeout(id) }, now = () => Date.now() } = {}) {
  if (!(typeof cap === 'number' && Number.isFinite(cap) && cap > 0)) throw new Error(`INTRO_CAP: the cap is a time in ms above 0, not ${cap}`);
  if (!(typeof min === 'number' && Number.isFinite(min) && min >= 0)) throw new Error(`INTRO_MIN: the minimum is a time in ms of 0 or more, not ${min}`);
  const t0 = now();
  let skip = null;
  const done = new Promise((resolve) => {
    let over = false, timer = null;
    const end = (how, error = null) => { if (over) return; over = true; if (timer !== null) timers.clear(timer); resolve({ how, ms: now() - t0, error }); };
    skip = () => end('skipped');
    timer = timers.set(() => end('cap'), cap);
    // loaded: at once within QUICK_MS (nothing was shown) or after MIN_MS; between, held to MIN_MS (the cap's timer gives way to the hold's)
    const loaded = () => {
      if (over) return;
      const e = now() - t0;
      if (e < QUICK_MS || e >= min) return end('loaded');
      if (timer !== null) timers.clear(timer);
      timer = timers.set(() => end('loaded'), min - e);
    };
    Promise.resolve(until).then(loaded, (e) => end('failed', e));
  });
  return { done, skip };
}

// the hub's whole load: the first scan, the world ready, then every car placed, the sharp set and the world's warm (the world's W, set before ready's
// callbacks run; L361, his 18:46 "take longer to load even a few seconds if you have to": the warm's env captures and compiles are first-draw work, so
// they run under the intro, not in the first seconds after it; and the world's first frames once its load is whole, W.drawnWhole: a world draws none
// before, and its first ones build its per-frame passes' pipelines). A failed scan or world fails it at once (the intro ends, the placeholder shows); a rest
// or a warm that fails is a load that ended, never one that holds the intro
function whole({ scanned, ready, el } = {}) {
  const rest = Promise.resolve(ready).then(() => { const W = el && el.W; return W ? Promise.all([W.restDone, W.sharpDone, W.looksWarm, W.drawnWhole].map((p) => Promise.resolve(p).catch(() => null))) : null; });
  return Promise.all([scanned, rest]);
}

const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// three lines, apart (frequency, phase, offset) at the start and one line at the end, as the signal intro's 1:2:3 waves align
const STARTS = [[1.6, 0.9, -0.55], [2.7, 2.3, 0.15], [3.9, 4.1, 0.6]];
const TARGET = [2.2, 0.4, 0];

function play(host, { until, cap = CAP_MS, still = false, min = still ? 0 : MIN_MS, skippable = true } = {}) {   // a still frame has no lap to play out: no minimum
  if (!host || !host.ownerDocument) throw new Error('INTRO_HOST: play(host) takes the element the intro covers');
  const doc = host.ownerDocument, win = doc.defaultView;
  const s = settle(until, { cap, min });
  const box = doc.createElement('div');
  box.className = 'intro'; box.id = 'intro';
  box.setAttribute('role', 'status'); box.setAttribute('aria-label', skippable ? 'The hub is loading. A click or any key skips this.' : 'The hub is loading.');
  if (skippable) box.title = 'click or press a key to skip'; else box.style.cursor = 'default';
  const cv = doc.createElement('canvas');
  box.append(cv);
  const ink = {};
  for (const k of ['bg', 'text', 'dim', 'accent']) { const i = doc.createElement('i'); i.className = `ink ${k}`; box.append(i); ink[k] = i; }
  host.append(box);

  const css = (k) => win.getComputedStyle(ink[k]);
  const C = { bg: css('bg').color, text: css('text').color, dim: css('dim').color, accent: css('accent').color, font: css('text').fontFamily };
  const g = cv.getContext('2d');
  let raf = 0, t0 = null;

  function draw(el) {
    const dpr = win.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H || !g) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const p = still ? 1 : smooth(el / RESOLVE_MS), y0 = H * 0.44, amp = Math.min(H * 0.09, 40), drift = still ? 0 : el * 0.0004;
    const lines = STARTS.map((a) => a.map((v, k) => v + (TARGET[k] - v) * p));
    const yAt = (l, u) => y0 + (l[2] + 0.75 * Math.sin(2 * Math.PI * l[0] * u + l[1] + drift) + 0.25 * Math.sin(2 * Math.PI * 2 * l[0] * u + l[1] * 1.7)) * amp;
    // the three, fading as they become one
    g.lineWidth = 1; g.strokeStyle = C.dim;
    for (const l of lines) {
      g.globalAlpha = 0.55 * (1 - p) + 0.12;
      g.beginPath(); for (let x = 0; x <= W; x += 3) { const y = yAt(l, x / W); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    }
    // the one line, drawn across as it resolves (the racing line, in the look's accent)
    const one = TARGET, reach = W * (still ? 1 : smooth(el / RESOLVE_MS));
    g.globalAlpha = 1; g.strokeStyle = C.accent; g.lineWidth = 2.2; g.shadowColor = C.accent; g.shadowBlur = 12;
    g.beginPath(); for (let x = 0; x <= reach; x += 2) { const y = yAt(one, x / W); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    // the light running along it, once it is drawn (never in the still frame)
    if (!still && el > RESOLVE_MS) {
      const u = ((el - RESOLVE_MS) % LAP_MS) / LAP_MS, x = u * W;
      g.fillStyle = C.text; g.shadowColor = C.text; g.shadowBlur = 14;
      g.beginPath(); g.arc(x, yAt(one, u), 3.5, 0, Math.PI * 2); g.fill();
    }
    g.shadowBlur = 0;
    // the name, coming up as the line resolves
    g.globalAlpha = still ? 1 : smooth((p - 0.45) / 0.55);
    g.textBaseline = 'alphabetic';
    if ('letterSpacing' in g) g.letterSpacing = '6px';
    g.font = `600 24px ${C.font}`;
    const a = 'T-180', b = '  HUB', wa = g.measureText(a).width, wb = g.measureText(b).width, x0 = (W - wa - wb) / 2, yName = H * 0.44 + amp * 2.4 + 24;
    g.textAlign = 'left'; g.fillStyle = C.text; g.fillText(a, x0, yName); g.fillStyle = C.dim; g.fillText(b, x0 + wa, yName);
    g.globalAlpha = 1;
  }
  const frame = (ts) => { if (t0 === null) t0 = ts; draw(ts - t0); raf = win.requestAnimationFrame(frame); };
  if (still) draw(0); else raf = win.requestAnimationFrame(frame);

  // a click anywhere or any key skips it; the key is the intro's while it is up (Ctrl+G would otherwise press DRIVE under it)
  const onKey = (e) => { e.preventDefault(); e.stopPropagation(); if (skippable) s.skip(); };
  const onPress = () => { if (skippable) s.skip(); };
  doc.addEventListener('keydown', onKey, true);
  doc.addEventListener('pointerdown', onPress, true);

  const done = s.done.then((r) => {
    if (raf) win.cancelAnimationFrame(raf);
    doc.removeEventListener('keydown', onKey, true);
    doc.removeEventListener('pointerdown', onPress, true);
    box.dataset.how = r.how;
    if (still || r.ms < QUICK_MS) box.remove();
    else { box.classList.add('out'); win.setTimeout(() => box.remove(), FADE_MS + 40); }
    return r;
  });
  return { done, skip: s.skip, el: box };
}

const api = { settle, whole, play, CAP_MS, MIN_MS, RESOLVE_MS, LAP_MS, FADE_MS, QUICK_MS, WHOLE_ON_L_MS, SLOW_PC };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180Intro = api;
})();
