// app/home/paint/designs.js: the plain shapes, letters and numbers of our own, each drawn into a square picture (what is outside a shape stays clear), however wide it is on the car.
//   a design: { kind: 'shape' | 'text' | 'number' | 'picture' | 'brush' | 'group', name, design, text, colour, src, w, h, finish, layers }     src: a picture of his own, as a data: address; w, h: metres, as it
//   lies flat; box, of a brushed one: the piece of that its picture covers; layers, of a group: [{ x, y, turn, sx, sy, mirror, design }], the lowest first, in the group's own metres
//   make(spec, size) a design of that size · wideOf(d) how wide it is for its height · drawLayer(d, canvas) · drawFlat(ctx, d, k) the same with all that lies in it, k points a metre, about 0,0 · flatOf(d, most) that as a
//   canvas of its own · filmOf(d, most) a stencil: the film with the hole, and the hole alone · ready(d) its pictures read · thumb(d, w, h) a small picture of it · imageOf(src) a picture read, kept · strokeOn(ctx, …) the brush
'use strict';
const FILM = { edge: 0.18, colour: 'rgba(120, 170, 255, .45)' };   // of the longer side; a clear blue, as such films are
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
  if (l.kind === 'shape') return SHAPES.find((s) => s.id === l.design).wide; if (l.kind === 'group') return l.w / l.h; if (l.kind === 'picture' || l.kind === 'brush') { const q = pictures.get(l.src); return q ? q.width / q.height : l.w && l.h ? l.w / l.h : 1; } if (l.kind === 'number' && l.design === 'roundel') return 1;
  probe.font = `700 100px ${FACE}`; const w = probe.measureText(l.text || ' ').width + (l.design === 'wide' ? 26 * (l.text || ' ').length : 0); return Math.max(0.35, (w + (l.design === 'plain' || l.design === 'line' || l.design === 'wide' ? 8 : 34)) / 84);
}
/** its picture, whole, in a square canvas */
function drawLayer(l, c) {
  const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, Z, Z); g.fillStyle = g.strokeStyle = l.colour || '#ffffff';
  if (l.kind === 'brush' && !l.src) { g.beginPath(); g.arc(Z / 2, Z / 2, Z * 0.34, 0, 7); g.fill(); return c; }   // (for the list: the paint itself is on the car)
  if (l.kind === 'picture' || l.kind === 'brush') { const q = pictures.get(l.src); if (q) { g.imageSmoothingQuality = 'high'; g.drawImage(q, 0, 0, Z, Z); } return c; }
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
/** A design of its own size: `size` is the side of a square as large. */
function make(spec, size) { const d = { name: '', design: '', text: '', colour: '#ffffff', src: '', finish: null, ...spec }, k = Math.sqrt(wideOf(d)); return { ...d, w: size * k, h: size / k }; }
const drawn = new Map();
/** One design's picture, drawn once for each look of it. */
function pictureOf(d) { const key = [d.kind, d.design, d.text, d.colour, d.src].join('|'); let c = drawn.get(key); if (!c) { c = drawLayer(d, Object.assign(document.createElement('canvas'), { width: Z, height: Z })); drawn.set(key, c); if (drawn.size > 24) drawn.delete(drawn.keys().next().value); } return c; }
function drawFlat(g, d, k) {
  if (d.kind !== 'group') { const b = d.box || [0, 0, 1, 1]; return void g.drawImage(pictureOf(d), (b[0] - 0.5) * d.w * k, (b[1] - 0.5) * d.h * k, (b[2] - b[0]) * d.w * k, (b[3] - b[1]) * d.h * k); }
  for (const l of d.layers) { g.save(); g.translate(l.x * k, -l.y * k); g.rotate(-l.turn); g.scale(l.sx * (l.mirror ? -1 : 1), l.sy); drawFlat(g, l.design, k); g.restore(); }
}
function flatOf(d, most) { const k = most / Math.max(d.w, d.h), c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(d.w * k)), height: Math.max(1, Math.round(d.h * k)) }), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.translate(c.width / 2, c.height / 2); drawFlat(g, d, k); return c; }
const srcsOf = (d) => (d.kind === 'group' ? d.layers.flatMap((l) => srcsOf(l.design)) : d.src ? [d.src] : []);
const ready = (d) => Promise.all(srcsOf(d).map(imageOf));
/** A stencil of a design: the film, larger than the hole all round, and the hole alone; both cover w by h metres. */
function filmOf(d, most) {
  const edge = FILM.edge * Math.max(d.w, d.h), w = d.w + 2 * edge, h = d.h + 2 * edge, k = most / Math.max(w, h), side = () => { const c = Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(h * k) }), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; return [c, g]; };
  const [hole, a] = side(); a.translate(hole.width / 2, hole.height / 2); drawFlat(a, d, k); const [film, b] = side(); b.fillStyle = FILM.colour; b.fillRect(0, 0, film.width, film.height); b.globalCompositeOperation = 'destination-out'; b.drawImage(hole, 0, 0); return { film, hole, w, h };
}
/** a small picture of a design for a button or the list */
function thumb(l, w, h) {
  if (l.w && l.h) { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.translate(w, h); drawFlat(g, l, Math.min(w * 1.76 / l.w, h * 1.6 / l.h)); return c; }
  const big = drawLayer(l, Object.assign(document.createElement('canvas'), { width: Z, height: Z })), c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'), wide = l.kind === 'brush' ? 1 : wideOf(l), k = Math.min(c.width * 0.86 / wide, c.height * 0.72); g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, Z, Z, (c.width - k * wide) / 2, (c.height - k) / 2, k * wide, k); return c; }
module.exports = { SHAPES, NUMBERS, LETTERS, SIDE: Z, FILM, make, wideOf, drawLayer, drawFlat, flatOf, filmOf, ready, strokeOn, imageOf, thumb };
