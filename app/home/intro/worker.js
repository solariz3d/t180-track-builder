// app/home/intro/worker.js: THE INTRO'S OWN THREAD. The hub's load keeps the page's thread busy for whole seconds; this one only draws, so the car drives on meanwhile.
//   in    { canvas, W, H, dpr, C }   once: the canvas handed over (transferControlToOffscreen)      { W, H, dpr }   its size changed      { end: true }   the last word
//   out   { drew: true, car }   its first frame, and which car it shows (null: our own)      { frames, stop, at }   to `end`: how many it drew, its longest wait between two (ms), and when that was (ms since it began)
// It draws scene.js with one of the player's cars (keep.js); where the card cannot, draw.js on a flat road.
'use strict';
importScripts('draw.js', 'track.js', 'road.js', 'keep.js', 'scene.js');
const PICK_MS = 700;   // the longest it waits for a car to be read; our own drives after that
let cv = null, g = null, scene = null, size = null, C = null, t0 = null, last = 0, frames = 0, stop = 0, at = 0, raf = 0, ready = 0;
const fit = () => { const w = Math.round(size.W * size.dpr), h = Math.round(size.H * size.dpr); if (!w || !h) return false; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } return true; };
const draw = (el) => { if (fit()) { if (scene) scene.frame({ el }); else T180IntroDraw.frame(g, { ...size, el, C }); } };
const step = (t) => {
  if (ready < 2) { ready++; draw(0); raf = requestAnimationFrame(step); return; }   // the first pictures take a third of a second to make ready (every colour and shape is new): that is done under the bare ground, before the clock starts
  if (t0 === null) { t0 = last = t; postMessage({ drew: true, car: scene && scene.id }); }
  if (t - last > stop) { stop = t - last; at = t - t0; }
  last = t; frames++;
  draw(t - t0);
  raf = requestAnimationFrame(step);
};
// how a wheel is turned is the hub's own (one file for both); it is a module, and this is not: it is asked for while the car is read
const steering = import('../world/themes/wheelsteer.js').catch((e) => { console.error(`the intro's wheels stay straight: ${e && e.message}`); return null; });
async function begin() {
  const car = await Promise.race([T180IntroKeep.pick().catch((e) => { console.warn(`the intro shows our own car: ${e && e.message}`); return null; }), new Promise((r) => setTimeout(() => r(null), PICK_MS))]);
  const steer = await steering;
  try { scene = T180IntroScene.open(cv, C, { car, steer }); } catch (e) { console.error(`the intro's road was not drawn: ${e && e.message}`); if (typeof OffscreenCanvas !== 'undefined') { postMessage({ flat: true }); return; } }
  if (!scene) g = cv.getContext('2d'); raf = requestAnimationFrame(step);
}
onmessage = ({ data: d }) => {
  if (d.end) { cancelAnimationFrame(raf); if (scene) scene.close(); postMessage({ frames, stop: Math.round(stop), at: Math.round(at) }); close(); return; }
  size = { W: d.W, H: d.H, dpr: d.dpr };
  if (!d.canvas) return;
  cv = d.canvas; C = d.C; begin();
};
