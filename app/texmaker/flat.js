// flat.js: the picture seen flat, repeating on every side, and where the pointer is in it.
//
//   const flat = createFlat(canvas)
//   flat.fit()  flat.zoomAt(X, Y, times)  flat.actual()  flat.pan(dX, dY)  flat.resize()      X, Y are CSS pixels in the canvas
//   flat.toPic(X, Y) → [x, y] in the picture, going on past its edges (the engine folds them back)     flat.toScreen(x, y)
//   flat.shown()     → the rect of the picture that is on screen, for the engine to make first
//   flat.draw({ source, over })  source: a canvas with the picture's pixels; over(ctx, flat) draws tools and outlines on top
//
// AHEAD IS UP. A road's texture runs along the drive from its first row and across from right to left (src/texture/mapping.js), so as stored it is the road from above
// turned half round. It is shown turned back: what is up here is ahead of the car and what is left is left. Only the showing turns; the file is as ever.
'use strict';

const LEAST = 0.05, MOST = 32;

function createFlat(canvas) {
  const ctx = canvas.getContext('2d'), v = { z: 1, cx: 512, cy: 512, w: 1024, h: 1024, W: 1, H: 1, dpr: 1, repeats: true };
  const clampZ = (z) => Math.min(MOST, Math.max(LEAST, z));
  const flat = {
    view: v,
    get zoom() { return v.z; }, get repeats() { return v.repeats; }, set repeats(on) { v.repeats = !!on; },
    picture(w, h) { if (w === v.w && h === v.h) return false; v.w = w; v.h = h; return true; },
    resize() {
      const r = canvas.getBoundingClientRect(), dpr = (canvas.ownerDocument.defaultView.devicePixelRatio || 1), W = Math.max(1, Math.round(r.width * dpr)), H = Math.max(1, Math.round(r.height * dpr));
      v.W = r.width || 1; v.H = r.height || 1; v.dpr = dpr; if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; return true; } return false;
    },
    fit() { v.z = clampZ(Math.min(v.W / v.w, v.H / v.h) * 0.72); v.cx = v.w / 2; v.cy = v.h / 2; },   // some of the repeats beside it stay in sight
    actual() { v.z = 1; },
    toPic: (X, Y) => [v.cx - (X - v.W / 2) / v.z, v.cy - (Y - v.H / 2) / v.z],
    toScreen: (x, y) => [v.W / 2 - (x - v.cx) * v.z, v.H / 2 - (y - v.cy) * v.z],
    zoomAt(X, Y, times) {
      const [x, y] = flat.toPic(X, Y); v.z = clampZ(v.z * times); v.cx = x + (X - v.W / 2) / v.z; v.cy = y + (Y - v.H / 2) / v.z; flat.home();
    },
    pan(dX, dY) { v.cx += dX / v.z; v.cy += dY / v.z; flat.home(); },
    /** It repeats, so going round once is where one was: the middle stays within the picture. */
    home() {
      if (!v.repeats) { v.cx = Math.min(v.w, Math.max(0, v.cx)); v.cy = Math.min(v.h, Math.max(0, v.cy)); return; }
      v.cx = ((v.cx % v.w) + v.w) % v.w; v.cy = ((v.cy % v.h) + v.h) % v.h;
    },
    shown() {
      const [x1, y1] = flat.toPic(0, 0), [x0, y0] = flat.toPic(v.W, v.H);
      return x0 < 0 || y0 < 0 || x1 > v.w || y1 > v.h ? { x0: 0, y0: 0, x1: v.w, y1: v.h } : { x0: Math.floor(x0), y0: Math.floor(y0), x1: Math.ceil(x1), y1: Math.ceil(y1) };
    },
    draw({ source, over = null, colours }) {
      const d = v.dpr; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = colours.back; ctx.fillRect(0, 0, canvas.width, canvas.height);
      const [x1, y1] = flat.toPic(0, 0), [x0, y0] = flat.toPic(v.W, v.H), i0 = v.repeats ? Math.floor(x0 / v.w) : 0, i1 = v.repeats ? Math.ceil(x1 / v.w) : 1, j0 = v.repeats ? Math.floor(y0 / v.h) : 0, j1 = v.repeats ? Math.ceil(y1 / v.h) : 1;
      ctx.imageSmoothingEnabled = v.z * d < 3; ctx.imageSmoothingQuality = 'high';
      // whole device pixels for every edge, so that two repeats meet with no line between them
      const X = (i) => Math.round(flat.toScreen(i * v.w, 0)[0] * d), Y = (j) => Math.round(flat.toScreen(0, j * v.h)[1] * d);
      if (!v.checks || v.checksOf !== colours.check) { const c = canvas.ownerDocument.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); g.fillStyle = colours.back; g.fillRect(0, 0, 16, 16); g.fillStyle = colours.check; g.fillRect(0, 0, 8, 8); g.fillRect(8, 8, 8, 8); v.checks = ctx.createPattern(c, 'repeat'); v.checksOf = colours.check; }
      ctx.fillStyle = v.checks; ctx.fillRect(X(i1), Y(j1), X(i0) - X(i1), Y(j0) - Y(j1));
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const r = X(i), b = Y(j); ctx.setTransform(-1, 0, 0, -1, r, b); ctx.drawImage(source, 0, 0, r - X(i + 1), b - Y(j + 1)); }
      ctx.setTransform(d, 0, 0, d, 0, 0);
      if (v.repeats && (i1 - i0 > 1 || j1 - j0 > 1)) { ctx.strokeStyle = colours.edge; ctx.lineWidth = 1; ctx.strokeRect(X(1) / d + 0.5, Y(1) / d + 0.5, (X(0) - X(1)) / d - 1, (Y(0) - Y(1)) / d - 1); }   // the one that is the file
      if (over) over(ctx, flat);
    },
  };
  return flat;
}

module.exports = { createFlat };
