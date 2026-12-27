// app/home/intro/worker.js: THE INTRO'S OWN THREAD. The hub's load keeps the page's thread busy for whole seconds; this one only draws, so the car drives on meanwhile.
//   in    { canvas, W, H, dpr, C }   once: the canvas handed over (transferControlToOffscreen)      { W, H, dpr }   its size changed      { end: true }   the last word
//   out   { drew: true }   its first frame      { frames, stop, at }   to `end`: how many it drew, its longest wait between two (ms), and when that was (ms since it began)
'use strict';
importScripts('draw.js');
let cv = null, g = null, size = null, C = null, t0 = null, last = 0, frames = 0, stop = 0, at = 0, raf = 0, ready = 0;
const fit = () => { const w = Math.round(size.W * size.dpr), h = Math.round(size.H * size.dpr); if (!w || !h) return false; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } return true; };
const step = (t) => {
  if (ready < 2) { ready++; if (fit()) T180IntroDraw.frame(g, { ...size, el: 0, C }); raf = requestAnimationFrame(step); return; }   // the first pictures take a third of a second to make ready (every colour and shape is new): that is done under the bare ground, before the clock starts
  if (t0 === null) { t0 = last = t; postMessage({ drew: true }); }
  if (t - last > stop) { stop = t - last; at = t - t0; }
  last = t; frames++;
  if (fit()) T180IntroDraw.frame(g, { ...size, el: t - t0, C });
  raf = requestAnimationFrame(step);
};
onmessage = ({ data: d }) => {
  if (d.end) { cancelAnimationFrame(raf); postMessage({ frames, stop: Math.round(stop), at: Math.round(at) }); close(); return; }
  size = { W: d.W, H: d.H, dpr: d.dpr };
  if (!d.canvas) return;
  cv = d.canvas; C = d.C; g = cv.getContext('2d'); raf = requestAnimationFrame(step);
};
