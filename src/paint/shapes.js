// shapes.js: THE OUTLINES OF OUR OWN SHAPES, LETTERS AND NUMBERS, once, as data. What lies on a car is cut from them (sticker.js), and the small pictures of the tools are drawn from them.
//
//   SHAPES [{ id, name, wide }] · NUMBERS, LETTERS [[id, name]]            what there is to choose from
//   wideOf(design, font) -> how wide it is for its height                  (a picture's is its own: ask the picture)
//   outlinesOf(design, font, size) -> [{ colour, contours, band }]         what is drawn, the lowest first; contours: [[x, y, x, y, ...]] from 0 to 1, y DOWN, as in a picture; fill them
//                                                                          even-odd. band: they come two and two, an outer and an inner with as many points. size: its longer side in metres,
//                                                                          for how fine a curve has to be
//   piecesOf(inks) -> the same with pieces, flat convex ones, in place of contours
//   design: { kind: 'shape' | 'text' | 'number', design, text, colour }    font: letters.js readFont's, of the bold face the program writes in
'use strict';
const { PaintError } = require('./errors.js');
const FINE = 0.00004;   // m a curve may stand off its true line
const rect = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y + h];
const round = (cx, cy, rx, ry, n) => { const o = []; for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; o.push(cx + rx * Math.cos(a), cy + ry * Math.sin(a)); } return o; };
const stepsFor = (r) => Math.max(20, Math.min(360, 4 * Math.ceil(Math.PI / Math.sqrt(2 * FINE / Math.max(r, 0.001)) / 4)));
const curve = (p, n) => { const o = []; for (let i = 0; i < n; i++) { const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; o.push(a * p[0] + b * p[2] + c * p[4] + d * p[6], a * p[1] + b * p[3] + c * p[5] + d * p[7]); } return o; };

const SHAPES = [
  ['stripe', 'Stripe', 6, () => [[0.03, 0.04, 1, 0.04, 0.97, 0.96, 0, 0.96]]],
  ['two', 'Two stripes', 4, () => [[0.04, 0.02, 1, 0.02, 0.978, 0.54, 0.018, 0.54], [0.012, 0.7, 0.972, 0.7, 0.96, 0.98, 0, 0.98]]],
  ['wedge', 'Wedge', 4, () => [[0, 0.02, 1, 0.42, 1, 0.58, 0.06, 0.98, 0.16, 0.5]]],
  ['sweep', 'Sweep', 3.4, (s) => { const n = Math.max(16, Math.min(90, Math.round(stepsFor(s) / 4))); return [[...curve([0, 0.96, 0.35, 0.9, 0.6, 0.5, 1, 0.03], n), ...curve([1, 0.03, 0.72, 0.72, 0.45, 0.98, 0, 0.96], n)]]; }],
  ['bolt', 'Bolt', 2.6, () => [[0, 0.66, 0.46, 0.06, 0.42, 0.42, 1, 0.3, 0.5, 0.96, 0.56, 0.58]]],
  ['chevrons', 'Chevrons', 2.4, () => [0, 1, 2, 3].map((k) => { const x = k * 0.22; return [x, 0.02, x + 0.13, 0.02, x + 0.33, 0.5, x + 0.13, 0.98, x, 0.98, x + 0.2, 0.5]; })],
  ['checks', 'Checks', 3, () => { const o = []; for (let y = 0; y < 4; y++) for (let x = 0; x < 12; x++) if ((x + y) % 2 === 0) { const s = 1 - Math.max(0, x - 6) / 7; o.push(rect((x + (1 - s) / 2) / 12, (y + (1 - s) / 2) / 4, s / 12, s / 4)); } return o; }],
  ['fade', 'Dots', 3, (s) => { const o = []; for (let y = 0; y < 9; y++) for (let x = 0; x < 27; x++) { const r = 0.62 * (1 - x / 27); o.push(round((x + (y % 2 ? 1 : 0.5)) / 27.5, (y + 0.5) / 9, r / 27, r / 9, Math.min(48, stepsFor(s * r / 27)))); } return o; }],
  ['disc', 'Disc', 1, (s) => [round(0.5, 0.5, 0.48, 0.48, stepsFor(s / 2))]],
  ['ring', 'Ring', 1, (s) => { const n = stepsFor(s / 2); return Object.assign([round(0.5, 0.5, 0.48, 0.48, n), round(0.5, 0.5, 0.38, 0.38, n)], { band: true }); }],
  ['star', 'Star', 1, () => [Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.2 : 0.49; return [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)]; }).flat()]],
  ['block', 'Block', 1.6, () => [rect(0.01, 0.01, 0.98, 0.98)]],
].map(([id, name, wide, outline]) => ({ id, name, wide, outline }));
const NUMBERS = [['roundel', 'On a disc'], ['plain', 'Plain'], ['slant', 'Slanted'], ['box', 'On a plate']];
const LETTERS = [['plain', 'Plain'], ['slant', 'Slanted'], ['wide', 'Wide'], ['line', 'Outline']];
const LIGHT = '#f5f2ea', DARK = '#12131c';
const dark = (c) => { const v = parseInt(c.slice(1), 16); return ((v >> 16) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11) < 120; };

// ---- letters: a line of them in a box 100 high ----
const SPREAD = 26, LINE = 5, LEAN = 0.2126;
const need = (font) => font || (() => { throw new PaintError('NO_FONT', 'letters need the font they are written in'); })();
const glyphOf = (font, ch) => font.glyph(ch.codePointAt(0)) || (ch.toUpperCase() !== ch && font.glyph(ch.toUpperCase().codePointAt(0))) || font.glyph(63) || { w: font.units / 2, c: [] };   // a letter the face has not got is a question mark
const across = (font, text, px, spread) => { let w = 0; for (const ch of text) w += glyphOf(font, ch).w * px / font.units + spread; return w; };
const isOn = (d) => d.kind === 'number' && (d.design === 'roundel' || d.design === 'box');
function wideOf(d, font) {
  if (d.kind === 'shape') return shapeOf(d).wide; if (d.kind === 'number' && d.design === 'roundel') return 1; if (d.kind !== 'text' && d.kind !== 'number') return d.w / d.h || 1;
  const t = d.text || ' ', w = across(need(font), t, 100, 0) + (d.design === 'wide' ? SPREAD * [...t].length : 0); return Math.max(0.35, (w + (d.design === 'plain' || d.design === 'line' || d.design === 'wide' ? 8 : 34)) / 84);
}
const shapeOf = (d) => SHAPES.find((s) => s.id === d.design) || (() => { throw new PaintError('BAD_DESIGN', `there is no shape ${d.design}`); })();
/** A font's curve, on- and off-curve points, as straight pieces. */
function straight(c, n) {
  const p = []; for (let i = 0; i < c.length; i += 3) { const q = p[p.length - 1]; if (q && !q[2] && !c[i + 2]) p.push([(q[0] + c[i]) / 2, (q[1] + c[i + 1]) / 2, 1]); p.push([c[i], c[i + 1], c[i + 2]]); }
  if (p.length < 2) return []; const f = p[0], z = p[p.length - 1]; if (!f[2] && !z[2]) p.push([(f[0] + z[0]) / 2, (f[1] + z[1]) / 2, 1]); const s = p.findIndex((q) => q[2]), o = [], at = (i) => p[(s + i + p.length) % p.length];
  for (let i = 0; i < p.length; i++) { const q = at(i); if (q[2]) { o.push(q[0], q[1]); continue; } const a = at(i - 1), d = at(i + 1); for (let k = 1; k < n; k++) { const t = k / n, u = 1 - t; o.push(u * u * a[0] + 2 * u * t * q[0] + t * t * d[0], u * u * a[1] + 2 * u * t * q[1] + t * t * d[1]); } }
  const r = []; for (let i = 0; i < o.length; i += 2) { const k = r.length; if (k && Math.hypot(o[i] - r[k - 2], o[i + 1] - r[k - 1]) < 1e-6) continue; r.push(o[i], o[i + 1]); } if (r.length > 4 && Math.hypot(r[0] - r[r.length - 2], r[1] - r[r.length - 1]) < 1e-6) r.length -= 2; return r;
}
/** The two edges of a pen of this width drawn along a contour. */
function pen(c, half) {
  const n = c.length / 2, a = [], b = []; for (let i = 0; i < n; i++) { const p = 2 * ((i + n - 1) % n), q = 2 * i, s = 2 * ((i + 1) % n), l0 = Math.hypot(c[q] - c[p], c[q + 1] - c[p + 1]), l1 = Math.hypot(c[s] - c[q], c[s + 1] - c[q + 1]), x0 = (c[q + 1] - c[p + 1]) / l0, y0 = (c[p] - c[q]) / l0, x1 = (c[s + 1] - c[q + 1]) / l1, y1 = (c[q] - c[s]) / l1; let x = x0 + x1, y = y0 + y1; const d = Math.max(0.5, (x * x + y * y) / 2); x *= half / d; y *= half / d; a.push(c[q] + x, c[q + 1] + y); b.push(c[q] - x, c[q + 1] - y); }
  return [a, b];
}
function letters(d, font, size) {
  need(font); const wide = wideOf(d, font), W = 100 * wide, on = isOn(d), text = d.text || '', px = on ? (d.design === 'roundel' ? ([...text].length > 2 ? 48 : 70) : 100) : 119, spread = d.design === 'wide' ? SPREAD : 0, out = [], ink = on ? (dark(d.colour) ? LIGHT : DARK) : d.colour;
  if (on) out.push({ colour: d.colour, contours: [d.design === 'roundel' ? round(0.5, 0.5, 0.48, 0.48, stepsFor(size / 2)) : rect(1 / W, 0.01, 1 - 2 / W, 0.98)] });
  const all = across(font, text, px, spread), most = W - (d.design === 'line' ? 8 : 4), k = px / font.units, tight = Math.min(1, most / Math.max(all, 1)), n = Math.max(3, Math.min(12, Math.round(stepsFor(size / wide * 0.2) / 8))), contours = [], base = 50 + px * 0.35, mid = W / 2 + (d.design === 'wide' ? 13 : 0); let x = -all / 2;
  for (const ch of text) { const g = glyphOf(font, ch); for (const c of g.c) { const q = straight(c, n); if (q.length < 6) continue; for (let i = 0; i < q.length; i += 2) { const gx = (x + q[i] * k) * tight, gy = -q[i + 1] * k; q[i] = mid + gx + (d.design === 'slant' ? -LEAN * gy - LEAN * px * 0.35 : 0); q[i + 1] = base + gy; } for (const e of d.design === 'line' ? pen(q, LINE / 2) : [q]) contours.push(e.map((v, i) => (i % 2 ? v / 100 : v / W))); } x += g.w * k + spread; }
  out.push({ colour: ink, contours, ...(d.design === 'line' ? { band: true } : {}) }); return out;
}
function outlinesOf(d, font, size = 1) {
  if (d.kind === 'shape') { const c = shapeOf(d).outline(size); return [{ colour: d.colour, contours: [...c], ...(c.band ? { band: true } : {}) }]; }
  if (d.kind === 'text' || d.kind === 'number') return letters(d, font, size); throw new PaintError('BAD_DESIGN', `a ${d.kind} has no outline`);
}

// ---- cut into flat convex pieces ----
const turnOf = (c) => { let s = 0; for (let i = 0; i < c.length; i += 2) { const j = (i + 2) % c.length; s += c[i] * c[j + 1] - c[j] * c[i + 1]; } return s; };
const flip = (c) => { const o = []; for (let i = c.length - 2; i >= 0; i -= 2) o.push(c[i], c[i + 1]); return o; };
const convex = (c) => { const n = c.length, s = Math.sign(turnOf(c)); for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, k = (i + 4) % n; if (s * ((c[j] - c[i]) * (c[k + 1] - c[j + 1]) - (c[j + 1] - c[i + 1]) * (c[k] - c[j])) < -1e-9) return false; } return true; };
const inside = (c, x, y) => { let r = false; for (let i = 0, j = c.length - 2; i < c.length; j = i, i += 2) if ((c[i + 1] > y) !== (c[j + 1] > y) && x < (c[j] - c[i]) * (y - c[i + 1]) / (c[j + 1] - c[i + 1]) + c[i]) r = !r; return r; };
/** An outline and its holes as triangles: each hole joined to the outline by the shortest cut that meets nothing, then ear by ear. */
function ears(outer, holes) {
  let c = turnOf(outer) > 0 ? outer.slice() : flip(outer);
  for (const h0 of holes.map((h) => (turnOf(h) > 0 ? flip(h) : h.slice())).sort((a, b) => Math.max(...b.filter((_, i) => i % 2 === 0)) - Math.max(...a.filter((_, i) => i % 2 === 0)))) {
    let m = 0; for (let i = 2; i < h0.length; i += 2) if (h0[i] > h0[m]) m = i; const hx = h0[m], hy = h0[m + 1], order = []; for (let i = 0; i < c.length; i += 2) order.push([Math.hypot(c[i] - hx, c[i + 1] - hy), i]); order.sort((a, b) => a[0] - b[0]);
    const hits = (x, y) => [c, h0].some((e) => { for (let i = 0; i < e.length; i += 2) { const j = (i + 2) % e.length, a = e[i], b = e[i + 1], p = e[j], q = e[j + 1]; if ((a === x && b === y) || (p === x && q === y) || (a === hx && b === hy) || (p === hx && q === hy)) continue; const o = (x0, y0, x1, y1, x2, y2) => (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0); if (o(a, b, p, q, x, y) * o(a, b, p, q, hx, hy) < 0 && o(x, y, hx, hy, a, b) * o(x, y, hx, hy, p, q) < 0) return true; } return false; });
    // (a corner the cut may leave from lies inside the outline's own angle there: one met twice has two angles)
    const opens = (i) => { const n = c.length, p = (i + n - 2) % n, q = (i + 2) % n, o = (ax, ay, bx, by, x, y) => (bx - ax) * (y - ay) - (by - ay) * (x - ax), a = o(c[p], c[p + 1], c[i], c[i + 1], hx, hy), b = o(c[i], c[i + 1], c[q], c[q + 1], hx, hy); return o(c[p], c[p + 1], c[i], c[i + 1], c[q], c[q + 1]) >= 0 ? a > 0 && b > 0 : a > 0 || b > 0; };
    const [, at] = order.find(([, i]) => opens(i) && !hits(c[i], c[i + 1])) || order[0], ring = [...h0.slice(m), ...h0.slice(0, m), h0[m], h0[m + 1]]; c = [...c.slice(0, at + 2), ...ring, ...c.slice(at)];
  }
  const n = c.length / 2, next = Array.from({ length: n }, (_, i) => (i + 1) % n), prev = Array.from({ length: n }, (_, i) => (i + n - 1) % n), out = [], o = (a, b, p) => (c[2 * b] - c[2 * a]) * (c[2 * p + 1] - c[2 * a + 1]) - (c[2 * b + 1] - c[2 * a + 1]) * (c[2 * p] - c[2 * a]);
  const ear = (i) => { const a = prev[i], b = next[i]; if (!(o(a, i, b) > 1e-14)) return false; for (let k = next[b]; k !== a; k = next[k]) { if (o(prev[k], k, next[k]) > 0) continue; if ((c[2 * k] === c[2 * a] && c[2 * k + 1] === c[2 * a + 1]) || (c[2 * k] === c[2 * b] && c[2 * k + 1] === c[2 * b + 1]) || (c[2 * k] === c[2 * i] && c[2 * k + 1] === c[2 * i + 1])) continue; if (o(a, i, k) >= 0 && o(i, b, k) >= 0 && o(b, a, k) >= 0) return false; } return true; };
  let i = 0, left = n, idle = 0; while (left > 2) { const a = prev[i], b = next[i], flat = Math.abs(o(a, i, b)) <= 1e-14; if (flat || ear(i) || idle > left) { if (!flat && o(a, i, b) > 0) out.push([c[2 * a], c[2 * a + 1], c[2 * i], c[2 * i + 1], c[2 * b], c[2 * b + 1]]); next[a] = b; prev[b] = a; left--; idle = 0; i = next[b]; } else { i = b; idle++; } }
  return out;
}
function piecesOf(inks) {
  return inks.map(({ colour, contours, band }) => {
    const pieces = []; if (band) { for (let k = 0; k + 1 < contours.length; k += 2) { const a = contours[k], b = contours[k + 1]; for (let i = 0; i < a.length; i += 2) { const j = (i + 2) % a.length; pieces.push([a[i], a[i + 1], a[j], a[j + 1], b[j], b[j + 1]], [a[i], a[i + 1], b[j], b[j + 1], b[i], b[i + 1]]); } } return { colour, pieces }; }
    const deep = contours.map((c, i) => contours.reduce((n, q, j) => n + (j !== i && inside(q, c[0], c[1]) ? 1 : 0), 0));
    contours.forEach((c, i) => { if (deep[i] % 2) return; const holes = contours.filter((q, j) => deep[j] === deep[i] + 1 && inside(c, q[0], q[1])); if (!holes.length && convex(c)) pieces.push(c); else pieces.push(...ears(c, holes)); }); return { colour, pieces };
  });
}
module.exports = { SHAPES, NUMBERS, LETTERS, wideOf, outlinesOf, piecesOf };
