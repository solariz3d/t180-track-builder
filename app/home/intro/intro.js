// app/home/intro/intro.js: THE HUB'S INTRO: SIDEWAYS (draw.js). A car goes through the bends of a night road with its tail hung out; as it leaves the first of them it snaps straight and the name swings in, and
// it drives on from bend to bend while the hub loads. It covers the stage while the hub's first loads run, the WHOLE of them (whole(): the first scan, the world ready, every car placed and the chosen
// car and its neighbours in their full pictures, so the streaming and its hitch happen under it, never in view):
//   - it ENDS WHEN THE LOAD IS DONE, but NOT BEFORE MIN_MS (the first bend and the name play out); a load already done when it starts
//     (within QUICK_MS) shows nothing: it is removed before a fade, so a ready hub never flashes it;
//   - it is SKIPPABLE: a click anywhere or any key ends it at once, and the loads go on behind; not at the hub's own opening (skippable: false), where
//     there is no world to skip to yet, and the click that brings the window to the front would uncover the menus over nothing;
//   - it RESPECTS REDUCED MOTION: with the system's reduced motion, or the hub's Racing FX switched off, it is one still frame and no fade;
//   - it NEVER HIDES AN UNBOUNDED LOAD: at CAP_MS it ends whatever the load is doing, and the page shows what it has (the world slot's
//     placeholder until the world is ready, page.js). It is silent: the hub plays no sound of its own.
// WHO DRAWS IT: a thread of its own (worker.js, draw.js), for the load it covers holds the page's own thread for whole seconds, and a car that stands still says the hub has frozen. The name
// is text whose coming up the browser runs by itself once it is begun. The page draws only the still frame, and all of it where the canvas cannot be handed over.
// It names no colour: the canvas takes the look's --bg, --text, --dim, --accent and --warn and the --display font from hidden spans home.css colours.
//
//   const s = T180Intro.settle(until, { cap, min })   the timing alone (no DOM; node tests it): s.done -> { how: 'loaded'|'failed'|'cap'|'skipped', ms, error }
//                                                and s.skip(); `until` is a promise (or a value, which is a load already done)
//   T180Intro.whole({ scanned, ready, el })   the hub's whole load as one promise (el is the t180-world element, whose W carries restDone and sharpDone)
//   const i = T180Intro.play(host, { until, cap, still })   the intro over `host` (the stage): i.done as above (and drawn: a promise of { frames, stop, at }, how evenly its thread drew; null where the page drew it), i.skip(), i.el (removed when done)
(function () {
'use strict';
const Draw = typeof module !== 'undefined' && module.exports ? require('./draw.js') : typeof window !== 'undefined' && window.T180IntroDraw || { RESOLVE_MS: 1100, LAP_MS: 1400 };   // (settle alone needs no drawing)
const { RESOLVE_MS, LAP_MS } = Draw, HERE = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src : '';
const MIN_MS = RESOLVE_MS + LAP_MS;   // L330: the shortest it plays when it plays at all: the first bend (the name is in its place at its end) and a breath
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

function play(host, { until, cap = CAP_MS, still = false, min = still ? 0 : MIN_MS, skippable = true } = {}) {   // a still frame has no lap to play out: no minimum
  if (!host || !host.ownerDocument) throw new Error('INTRO_HOST: play(host) takes the element the intro covers');
  const doc = host.ownerDocument, win = doc.defaultView;
  const s = settle(until, { cap, min });
  const box = doc.createElement('div');
  box.className = 'intro'; box.id = 'intro';
  box.setAttribute('role', 'status'); box.setAttribute('aria-label', skippable ? 'The hub is loading. A click or any key skips this.' : 'The hub is loading.');
  if (skippable) box.title = 'click or press a key to skip'; else box.style.cursor = 'default';
  let cv = doc.createElement('canvas');
  const name = doc.createElement('span'), rest = doc.createElement('b'); name.className = 'intro-name'; name.append('T-180', rest); rest.append('  HUB');
  box.append(cv, name);
  const ink = {};
  for (const k of ['bg', 'text', 'dim', 'accent', 'warm']) { const i = doc.createElement('i'); i.className = `ink ${k}`; if (k === 'warm') i.style.color = 'var(--warn, var(--accent))'; box.append(i); ink[k] = i; }
  host.append(box);

  const css = (k) => win.getComputedStyle(ink[k]);
  const C = { bg: css('bg').color, text: css('text').color, dim: css('dim').color, accent: css('accent').color, warm: css('warm').color, font: css('text').fontFamily };
  name.style.color = Draw.onSky(C);   // (the sky is a night one in a light look too)
  const sizeOf = () => ({ W: cv.clientWidth, H: cv.clientHeight, dpr: win.devicePixelRatio || 1 });
  let raf = 0, t0 = null, worker = null, g = null, watch = null, told = null, over = false;
  // the name stands in the sky over the car, and comes in as the car leaves the first bend: thrown wide and leaning, a little past its place, then straight. The browser runs it by itself once it is begun
  Object.assign(name.style, { top: '13%', fontSize: 'clamp(34px, 5.4vw, 92px)', lineHeight: '1.1', letterSpacing: '.2em', textIndent: '.2em', willChange: 'transform, opacity' });
  if (!still) name.animate([{ opacity: 0, transform: 'translateX(46vw) skewX(-52deg)' }, { opacity: 0, transform: 'translateX(46vw) skewX(-52deg)', offset: 0.7, easing: 'cubic-bezier(.12, .7, .3, 1)' }, { opacity: 1, transform: 'translateX(-1.6vw) skewX(11deg)', offset: 0.9, easing: 'ease-in-out' }, { opacity: 1, transform: 'none' }], { duration: RESOLVE_MS, fill: 'backwards' });

  function draw(el) {
    const { W, H, dpr } = sizeOf(); if (!W || !H || !g) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    Draw.frame(g, { W, H, dpr, el, still, C });
  }
  const frame = (ts) => { if (t0 === null) t0 = ts; draw(ts - t0); raf = win.requestAnimationFrame(frame); };
  // the still frame is the same picture, one moment of it, once a car is read; where the card cannot, the flat road's
  async function drawStill() {
    let scene = null; const { W, H, dpr } = sizeOf(); cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(H * dpr));
    try { if (win.T180IntroScene) { const [car, steer] = await Promise.all([win.T180IntroKeep.pick().catch(() => null), import('../world/themes/wheelsteer.js')]); if (over) return; scene = win.T180IntroScene.open(cv, C, { car, steer }); if (scene) return scene.frame({ el: 0, still: true }); } } catch (e) { console.error(`the intro's road was not drawn: ${e && e.message}`); }
    if (!scene) g = cv.getContext('2d'); if (g) draw(0);
  }
  // a card that began and could not go on has spent its canvas: the flat road is drawn on a new one, here
  const flat = () => { const next = cv.cloneNode(); cv.replaceWith(next); cv = next; watch.disconnect(); worker.terminate(); worker = null; g = cv.getContext('2d'); raf = win.requestAnimationFrame(frame); };
  if (!still && HERE && win.Worker && cv.transferControlToOffscreen) {
    worker = new win.Worker(new URL('worker.js', HERE).href); worker.onerror = (e) => console.error(`the intro's own thread stopped: ${e && e.message}`); worker.onmessage = ({ data }) => { if (data.flat) flat(); else if (data.drew) box.dataset.car = data.car || 'ours'; };
    const off = cv.transferControlToOffscreen(); worker.postMessage({ canvas: off, C, ...sizeOf() }, [off]);
    watch = new win.ResizeObserver(() => worker.postMessage(sizeOf())); watch.observe(cv);
  } else if (still) drawStill(); else { g = cv.getContext('2d'); raf = win.requestAnimationFrame(frame); }
  // the worker's last word: how evenly it drew. It has a moment to say it, and is ended either way
  const endWorker = () => (told = told || new Promise((r) => { if (!worker) return r(null); watch.disconnect(); const over = (v) => { worker.terminate(); r(v); }, late = win.setTimeout(() => over(null), 1000);
    worker.onmessage = ({ data }) => { if (data.frames === undefined) return; win.clearTimeout(late); over(data); }; worker.postMessage({ end: true }); }));

  // a click anywhere or any key skips it; the key is the intro's while it is up (Ctrl+G would otherwise press DRIVE under it)
  const onKey = (e) => { e.preventDefault(); e.stopPropagation(); if (skippable) s.skip(); };
  const onPress = () => { if (skippable) s.skip(); };
  doc.addEventListener('keydown', onKey, true);
  doc.addEventListener('pointerdown', onPress, true);

  const done = s.done.then((r) => {
    over = true; if (raf) win.cancelAnimationFrame(raf);
    doc.removeEventListener('keydown', onKey, true);
    doc.removeEventListener('pointerdown', onPress, true);
    box.dataset.how = r.how;
    if (still || r.ms < QUICK_MS) { box.remove(); r.drawn = endWorker(); }
    else { box.classList.add('out'); r.drawn = new Promise((ok) => win.setTimeout(() => { box.remove(); endWorker().then(ok); }, FADE_MS + 40)); }   // (it draws on under the fade)
    return r;
  });
  return { done, skip: s.skip, el: box };
}

const api = { settle, whole, play, CAP_MS, MIN_MS, RESOLVE_MS, LAP_MS, FADE_MS, QUICK_MS, WHOLE_ON_L_MS, SLOW_PC };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180Intro = api;
})();
