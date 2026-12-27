// app/home/paint/designs.js: the plain shapes, letters and numbers of our own, each drawn into a square picture (what is outside a shape stays clear), however wide it is on the car.
//   a design: { kind: 'shape' | 'text' | 'number' | 'picture' | 'brush', design, text, colour, src }     src: a picture of his own, as a data: address
//   wideOf(d) how wide it is for its height · drawLayer(d, canvas) · thumb(d, w, h) a small picture of it · imageOf(src) a picture read, kept · strokeOn(ctx, …) the brush
'use strict';
const Z = 1024, SOFT = 0.25, STEP = 0.2, FACE = '"Barlow Condensed", Bahnschrift, sans-serif';
const poly = (g, p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x * Z, y * Z) : g.moveTo(x * Z, y * Z))); g.closePath(); g.fill(); };
const star = (g, n, r0, r1) => poly(g, Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / n, r = i % 2 ? r1 : r0; return [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)]; }));
const SHAPES = [
  ['stripe', 'Stripe', 6, (g) => poly(g, [[0.03, 0.04], [1, 0.04], [0.97, 0.96], [0, 0.96]])],
  ['two', 'Two stripes', 4, (g) => { poly(g, [[0.04, 0.02], [1, 0.02], [0.978, 0.54], [0.018, 0.54]]); poly(g, [[0.012, 0.7], [0.972, 0.7], [0.96, 0.98], [0, 0.98]]); }],
  ['wedge', 'Wedge', 4, (g) => poly(g, [[0, 0.02], [1, 0.42], [1, 0.58], [0.06, 0.98], [0.16, 0.5]])],
  ['sweep', 'Sweep', 3.4, (g) => { g.beginPath(); g.moveTo(0, Z * 0.96); g.bezierCurveTo(Z * 0.35, Z * 0.9, Z * 0.6, Z * 0.5, Z, Z * 0.03); g.bezierCurveTo(Z * 0.72, Z * 0.72, Z * 0.45, Z * 0.98, 0, Z * 0.96); g.fill(); }],
  ['bolt', 'Bolt', 2.6, (g) => poly(g, [[0, 0.66], [0.46, 0.06], [0.42, 0.42], [1, 0.3], [0.5, 0.96], [0.56, 0.58]])],
  ['chevrons', 'Chevrons', 2.4, (g) => { for (let k = 0; k < 4; k++) { const x = k * 0.22; poly(g, [[x, 0.02], [x + 0.13, 0.02], [x + 0.33, 0.5], [x + 0.13, 0.98], [x, 0.98], [x + 0.2, 0.5]]); } }],
  ['checks', 'Checks', 3, (g) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 12; x++) if ((x + y) % 2 === 0) { const s = 1 - Math.max(0, x - 6) / 7; g.fillRect((x + (1 - s) / 2) / 12 * Z, (y + (1 - s) / 2) / 4 * Z, s / 12 * Z, s / 4 * Z); } }],
  ['fade', 'Dots', 3, (g) => { for (let y = 0; y < 9; y++) for (let x = 0; x < 27; x++) { const r = 0.62 * (1 - x / 27); g.beginPath(); g.ellipse((x + (y % 2 ? 1 : 0.5)) / 27.5 * Z, (y + 0.5) / 9 * Z, r / 27 * Z, r / 9 * Z, 0, 0, 7); g.fill(); } }],
  ['disc', 'Disc', 1, (g) => { g.beginPath(); g.arc(Z / 2, Z / 2, Z * 0.48, 0, 7); g.fill(); }],
  ['ring', 'Ring', 1, (g) => { g.beginPath(); g.arc(Z / 2, Z / 2, Z * 0.48, 0, 7); g.arc(Z / 2, Z / 2, Z * 0.38, 0, 7, true); g.fill(); }],
  ['star', 'Star', 1, (g) => star(g, 5, 0.49, 0.2)],
  ['block', 'Block', 1.6, (g) => g.fillRect(Z * 0.01, Z * 0.01, Z * 0.98, Z * 0.98)],
].map(([id, name, wide, draw]) => ({ id, name, wide, draw }));
const NUMBERS = [['roundel', 'On a disc'], ['plain', 'Plain'], ['slant', 'Slanted'], ['box', 'On a plate']];
const LETTERS = [['plain', 'Plain'], ['slant', 'Slanted'], ['wide', 'Wide'], ['line', 'Outline']];
const probe = document.createElement('canvas').getContext('2d');
const dark = (c) => { const v = parseInt(c.slice(1), 16); return ((v >> 16) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11) < 120; };
/** how wide a layer's picture is for its height */
function wideOf(l) {
  if (l.kind === 'shape') return SHAPES.find((s) => s.id === l.design).wide; if (l.kind === 'picture') { const q = pictures.get(l.src); return q ? q.width / q.height : 1; } if (l.kind === 'number' && l.design === 'roundel') return 1;
  probe.font = `700 100px ${FACE}`; const w = probe.measureText(l.text || ' ').width + (l.design === 'wide' ? 26 * (l.text || ' ').length : 0); return Math.max(0.35, (w + (l.design === 'plain' || l.design === 'line' || l.design === 'wide' ? 8 : 34)) / 84);
}
/** its picture, whole, in a square canvas */
function drawLayer(l, c) {
  const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, Z, Z); g.fillStyle = g.strokeStyle = l.colour || '#ffffff';
  if (l.kind === 'brush') { g.beginPath(); g.arc(Z / 2, Z / 2, Z * 0.34, 0, 7); g.fill(); return c; }   // (for the list: the paint itself is on the car)
  if (l.kind === 'picture') { const q = pictures.get(l.src); if (q) { g.imageSmoothingQuality = 'high'; g.drawImage(q, 0, 0, Z, Z); } return c; }
  if (l.kind === 'shape') { SHAPES.find((s) => s.id === l.design).draw(g); return c; }
  const wide = wideOf(l), H = 100, W = H * wide * 1; g.scale(Z / W, Z / H);
  const ink = dark(l.colour) ? '#f5f2ea' : '#12131c', on = l.kind === 'number' && (l.design === 'roundel' || l.design === 'box');
  if (on && l.design === 'roundel') { g.beginPath(); g.arc(50, 50, 48, 0, 7); g.fill(); g.fillStyle = ink; } if (on && l.design === 'box') { g.fillRect(1, 1, W - 2, H - 2); g.fillStyle = ink; }
  const px = on ? (l.design === 'roundel' ? (l.text.length > 2 ? 48 : 70) : 100) : 119; g.font = `700 ${px}px ${FACE}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; if (l.design === 'wide' && 'letterSpacing' in g) g.letterSpacing = '26px'; else if ('letterSpacing' in g) g.letterSpacing = '0px';
  g.translate(W / 2 + (l.design === 'wide' ? 13 : 0), 50 + px * 0.35); if (l.design === 'slant') g.transform(1, 0, -0.2126, 1, px * 0.075, 0);
  if (l.design === 'line') { g.lineWidth = 5; g.lineJoin = 'round'; g.strokeText(l.text, 0, 0, W - 8); } else g.fillText(l.text, 0, 0, W - 4); return c;
}
/** The brush from one spot to the next on a canvas; -> the box it touched. */
function strokeOn(g, colour, r, [a, b], [x, y]) {
  const n = Math.max(1, Math.ceil(Math.hypot(x - a, y - b) / Math.max(0.5, r * STEP)));
  for (let k = a === x && b === y ? 1 : 0; k <= n; k++) { const X = a + (x - a) * k / n, Y = b + (y - b) * k / n, q = g.createRadialGradient(X, Y, r * (1 - SOFT), X, Y, r); q.addColorStop(0, colour); q.addColorStop(1, colour + '00'); g.fillStyle = q; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); }
  return [Math.min(a, x) - r - 1, Math.min(b, y) - r - 1, Math.max(a, x) + r + 1, Math.max(b, y) + r + 1];
}
const pictures = new Map();
function imageOf(src) { if (pictures.has(src)) return Promise.resolve(pictures.get(src)); return new Promise((res, rej) => { const i = new Image(); i.onload = () => { pictures.set(src, i); res(i); }; i.onerror = () => rej(new Error('That picture could not be read.')); i.src = src; }); }
/** a small picture of a design for a button or the list */
function thumb(l, w, h) { const big = drawLayer(l, Object.assign(document.createElement('canvas'), { width: Z, height: Z })), c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'), wide = l.kind === 'brush' ? 1 : wideOf(l), k = Math.min(c.width * 0.86 / wide, c.height * 0.72); g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, Z, Z, (c.width - k * wide) / 2, (c.height - k) / 2, k * wide, k); return c; }
module.exports = { SHAPES, NUMBERS, LETTERS, SIDE: Z, wideOf, drawLayer, strokeOn, imageOf, thumb };
