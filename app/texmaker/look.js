// look.js: the small things the maker's page is drawn from: an element, a drawn sign, a layer's small picture.
'use strict';

const L = require('../../src/layers/index.js');
const TM = require('../../src/texmaker/index.js');

/** el(doc, 'button', { class, text, onclick, 'aria-label' }, children) */
function el(doc, tag, attrs = {}, kids = []) {
  const e = doc.createElement(tag), own = {};
  for (const [k, v] of Object.entries(attrs)) { if (v === null || v === undefined || v === false) continue; if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') own[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.filter(Boolean)); Object.assign(e, own); return e;
}

// our own signs, on a 24 × 24 ground, filled
const SIGNS = {
  move: 'M12 1l4 5h-3v5h5V8l5 4-5 4v-3h-5v5h3l-4 5-4-5h3v-5H6v3l-5-4 5-4v3h5V6H8z',
  select: 'M3 3h5v2H5v3H3zM10 3h4v2h-4zM16 3h5v5h-2V5h-3zM3 10h2v4H3zM19 10h2v4h-2zM3 16h2v3h3v2H3zM10 19h4v2h-4zM19 16h2v5h-5v-2h3z',
  lasso: 'M12 3c6 0 10 3 10 7s-4 7-10 7c-1 0-2 0-3-.3-.2 2-1.500 3.800-4 5.300l-1-1.700c1.800-1.100 2.700-2.300 2.900-4.300C4 14.800 2 12.600 2 10c0-4 4-7 10-7zm0 2c-5 0-8 2.300-8 5 0 1.700 1.200 3.200 3.300 4.100C7.900 13 9 12.500 10 13c1 .6.9 1.500.3 2 .5 0 1.100.1 1.700.1 5 0 8-2.400 8-5.100S17 5 12 5z',
  wand: 'M3 19L14 8l2 2L5 21zM17 2l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM8 3l.7 2 2 .7-2 .7L8 8.500l-.7-2.100-2-.7 2-.7zM20 12l.7 2 2 .7-2 .7-.7 2.100-.7-2.100-2-.7 2-.7z',
  brush: 'M21 2c-1-1-9 5-12 9l3.500 3.500C16.500 11 22 3 21 2zM7.800 12.500C4 12 5 17 2 19c4 3 9.500 1.500 9-3z',
  erase: 'M14 3l7 7-9 10H7l-4-4zm-7.500 11.500L4.900 16.100 8 19h3l1.500-1.500z',
  fill: 'M10 2l9 9-8 8-8-8 6-6-1.500-1.500zM5.500 11h11L11 5.500zM20 14c1.500 2.300 2 3.300 2 4.300a2 2 0 0 1-4 0c0-1 .5-2 2-4.300z',
  shape: 'M3 3h11v7.100A6.500 6.500 0 1 1 9.100 14H3zm2 2v7h5.500A6.500 6.500 0 0 1 12 10.500V5z',
  pick: 'M19 2c2 0 3 1.500 3 3 0 1-.5 1.700-1 2.200L18 10l1 1-2 2-1-1-8 8H4l-1 1-1-1 1-1v-4l8-8-1-1 2-2 1 1 2.800-2.800C16.300 2.600 17.500 2 19 2zM12 8.500L5 15.500V18h2.500l7-7z',
  hand: 'M8 11V5a1.500 1.500 0 0 1 3 0v5h.5V3.500a1.500 1.500 0 0 1 3 0V10h.5V5a1.500 1.500 0 0 1 3 0v6h.5V8a1.500 1.500 0 0 1 3 0v7c0 4-2.500 7-7 7-3.500 0-5-1.500-7-4.500L3.500 13C3 12 4.500 10.500 6 12l2 2z',
  zoom: 'M10 2a8 8 0 0 1 6.300 12.900L22 20.600 20.600 22l-5.700-5.700A8 8 0 1 1 10 2zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm-1 2h2v3h3v2h-3v3H9v-3H6V9h3z',
  eye: 'M12 5c5 0 8.500 4 10 7-1.500 3-5 7-10 7S3.500 15 2 12c1.500-3 5-7 10-7zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  folder: 'M2 5h7l2 2h11v12H2z', plus: 'M10.500 4h3v6.500H20v3h-6.500V20h-3v-6.500H4v-3h6.500z', bin: 'M9 3h6l1 2h5v2H3V5h5zM5 9h14l-1 12H6z',
  mask: 'M3 4h18v16H3zm9 3.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9z', adjust: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2v16a8 8 0 0 0 0-16z', made: 'M3 3h8v8H3zM13 13h8v8h-8zM15 5h2v2h-2zM19 5h2v2h-2zM15 9h2v2h-2zM19 9h2v2h-2zM5 15h2v2H5zM9 15h2v2H9zM5 19h2v2H5zM9 19h2v2H9z',
};
function sign(doc, name, size = 22) {
  const NS = 'http://www.w3.org/2000/svg', s = doc.createElementNS(NS, 'svg'), p = doc.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', SIGNS[name]); p.setAttribute('fill', 'currentColor'); p.setAttribute('fill-rule', 'evenodd'); s.append(p); return s;
}

const T = 256, small = new WeakMap();   // a layer, a sheet (both frozen) → its small picture
/** Every so many-th pixel of a painted sheet or a mask, as RGBA. */
function sampled(sheet, w, h, n) {
  const out = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const X = Math.floor(((x + 0.5) * w) / n), Y = Math.floor(((y + 0.5) * h) / n), t = sheet.tiles.get(Math.floor(Y / T) * 64 + Math.floor(X / T)), i = ((Y % T) * T + (X % T)) * sheet.ch, o = (y * n + x) * 4;
    if (sheet.ch === 1) { out[o] = out[o + 1] = out[o + 2] = t ? t[i] : sheet.base; out[o + 3] = 255; } else if (t) for (let k = 0; k < 4; k++) out[o + k] = t[i + k];
  }
  return out;
}
/** A layer alone, n × n, as RGBA; null for one that has no picture of its own. */
function thumbOf(l, doc, n = 40) {
  if (l.type === 'adjust' || l.type === 'group') return null;
  const had = small.get(l); if (had) return had; let b;
  if (l.type === 'pixels') b = sampled(l.sheet, doc.width, doc.height, n);
  else {
    const f = n / doc.width, bare = { ...l, id: 'L1', visible: true, opacity: 1, blend: 'normal', mask: null, data: null };
    if (l.place) bare.place = { ...l.place, x: l.place.x * f, y: l.place.y * f, scaleX: l.place.scaleX * f, scaleY: l.place.scaleY * f };
    b = new Uint8ClampedArray(L.pixelsOf(L.createDoc({ width: n, height: n, wrap: doc.wrap, next: 2, layers: [bare] })));
  }
  small.set(l, b); return b;
}
function maskThumb(l, doc, n = 40) { const s = l.mask.sheet; let b = small.get(s); if (!b) small.set(s, b = sampled(s, doc.width, doc.height, n)); return b; }
/** RGBA → a canvas, turned as the flat picture is (flat.js: ahead is up). */
function smallCanvas(doc, rgba, n = 40, className = 'th') {
  const c = el(doc, 'canvas', { width: n, height: n, class: className, 'aria-hidden': 'true' }), g = c.getContext && c.getContext('2d'); if (g) { const turned = new Uint32Array(rgba.slice().buffer).reverse(); g.putImageData(new doc.defaultView.ImageData(new Uint8ClampedArray(turned.buffer), n, n), 0, 0); }
  return c;
}

module.exports = { el, sign, thumbOf, maskThumb, smallCanvas, sampled, PRESETS: TM.PRESETS };
