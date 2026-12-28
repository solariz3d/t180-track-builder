// path.js: outlines → how much of each pixel they cover. Shapes, letters, the edge of a placed picture and a drawn selection
// all go this one way.
//
// A CONTOUR is a flat list [x, y, x, y, …], closed by itself. Several overlapping contours count as one area by the non-zero rule.
// A pixel is cut into 16 lines; along each line the covered length is exact. What a pixel gets does not depend on which
// rect it is made in.
'use strict';

const { sincos } = require('./num.js');
const SUB = 16;

/** place → [a, b, c, d, e, f]: (u, v) of the thing itself, y down, its middle at 0, goes to (a·u + c·v + e, b·u + d·v + f). */
function matrixOf(p) {
  const [s, c] = sincos(p.angle);
  return [c * p.scaleX, s * p.scaleX, (c * p.skew - s) * p.scaleY, (s * p.skew + c) * p.scaleY, p.x, p.y];
}
const invert = ([a, b, c, d, e, f]) => { const k = a * d - b * c; return [d / k, -b / k, -c / k, a / k, (c * f - d * e) / k, (b * e - a * f) / k]; };
const move = (contours, m) => contours.map((q) => { const o = new Array(q.length); for (let i = 0; i < q.length; i += 2) { o[i] = m[0] * q[i] + m[2] * q[i + 1] + m[4]; o[i + 1] = m[1] * q[i] + m[3] * q[i + 1] + m[5]; } return o; });

function boxOf(contours) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const q of contours) for (let i = 0; i < q.length; i += 2) { if (q[i] < x0) x0 = q[i]; if (q[i] > x1) x1 = q[i]; if (q[i + 1] < y0) y0 = q[i + 1]; if (q[i + 1] > y1) y1 = q[i + 1]; }
  return x0 <= x1 ? { x0: Math.floor(x0), y0: Math.floor(y0), x1: Math.ceil(x1), y1: Math.ceil(y1) } : null;
}

const round = (r) => Math.max(12, Math.min(720, Math.ceil(10 * Math.sqrt(r))));   // sides of a circle: under 0.05 px off
function ellipse(rx, ry, sides) { const n = sides || round(Math.max(rx, ry)), o = []; for (let i = 0; i < n; i++) { const [s, c] = sincos((360 * i) / n); o.push(rx * c, ry * s); } return o; }
/** The outline of a plain shape about its own middle. `px` is about how many pixels one unit of it becomes. */
function outline(l, px = 1) {
  const w = l.w / 2, h = l.h / 2;
  switch (l.shape) {
    case 'rect': {
      const r = Math.min(l.radius, w, h); if (r <= 0) return [[-w, -h, w, -h, w, h, -w, h]];
      const n = Math.ceil(round(r * px) / 4), o = [];
      [[w - r, -h + r, -90], [w - r, h - r, 0], [-w + r, h - r, 90], [-w + r, -h + r, 180]].forEach(([cx, cy, from]) => { for (let i = 0; i <= n; i++) { const [s, c] = sincos(from + (90 * i) / n); o.push(cx + r * c, cy + r * s); } });
      return [o];
    }
    case 'ellipse': return [ellipse(w, h, round(Math.max(w, h) * px))];
    case 'polygon': case 'star': {
      const n = l.shape === 'star' ? l.sides * 2 : l.sides, o = [];
      for (let i = 0; i < n; i++) { const [s, c] = sincos((360 * i) / n - 90), k = l.shape === 'star' && i % 2 ? l.inner : 1; o.push(w * k * c, h * k * s); }
      return [o];
    }
    case 'free': return [l.points.slice()];
    default: throw new Error(`path: no shape ${l.shape}`);
  }
}
/** The band of `width` along the contours, half on each side, with round corners: many small areas, all turned one way. */
function band(contours, width, px = 1) {
  const r = width / 2, out = []; if (!(r > 0)) return out;
  const dot = ellipse(r, r, Math.min(32, round(r * px)));
  for (const q of contours) for (let i = 0; i < q.length; i += 2) {
    const x = q[i], y = q[i + 1], j = (i + 2) % q.length, dx = q[j] - x, dy = q[j + 1] - y, l = Math.sqrt(dx * dx + dy * dy);
    out.push(dot.map((v, k) => v + (k % 2 ? y : x)));
    if (l > 0) { const nx = (dy / l) * r, ny = (-dx / l) * r; out.push([x + nx, y + ny, x + dx + nx, y + dy + ny, x + dx - nx, y + dy - ny, x - nx, y - ny]); }
  }
  return out;
}

/** One byte a pixel of the rect: how much of it the contours cover. */
function cover(contours, r) {
  const w = r.x1 - r.x0, h = r.y1 - r.y0, out = new Uint8Array(w * h), edges = [];
  for (const q of contours) for (let i = 0; i < q.length; i += 2) {
    const j = (i + 2) % q.length, y0 = q[i + 1], y1 = q[j + 1]; if (y0 === y1 || Math.max(y0, y1) <= r.y0 || Math.min(y0, y1) >= r.y1) continue;
    edges.push(y0 < y1 ? { x: q[i], y0, y1, s: (q[j] - q[i]) / (y1 - y0), d: 1 } : { x: q[j], y0: y1, y1: y0, s: (q[i] - q[j]) / (y0 - y1), d: -1 });
  }
  edges.sort((a, b) => a.y0 - b.y0);
  const part = new Float64Array(w + 1), run = new Int32Array(w + 2); let next = 0, live = [];
  for (let y = r.y0; y < r.y1; y++) {
    while (next < edges.length && edges[next].y0 < y + 1) live.push(edges[next++]);
    live = live.filter((e) => e.y1 > y); if (!live.length) continue;
    let any = false;
    for (let s = 0; s < SUB; s++) {
      const yy = y + (s + 0.5) / SUB, xs = [];
      for (const e of live) if (e.y0 <= yy && yy < e.y1) xs.push([e.x + (yy - e.y0) * e.s, e.d]);
      xs.sort((a, b) => a[0] - b[0]);
      for (let i = 0, wind = 0, from = 0; i < xs.length; i++) {
        if (wind === 0) from = xs[i][0];
        wind += xs[i][1];
        if (wind !== 0) continue;
        const a = Math.max(from, r.x0) - r.x0, b = Math.min(xs[i][0], r.x1) - r.x0; if (!(a < b)) continue;
        any = true;
        const ia = Math.floor(a), ib = Math.floor(b);
        if (ia === ib) part[ia] += b - a; else { part[ia] += ia + 1 - a; part[ib] += b - ib; run[ia + 1]++; run[ib]--; }
      }
    }
    if (!any) continue;
    for (let x = 0, k = 0, o = (y - r.y0) * w; x < w; x++) { k += run[x]; out[o + x] = Math.min(255, Math.round(((k + part[x]) / SUB) * 255)); }
    part.fill(0); run.fill(0);
  }
  return out;
}

module.exports = { matrixOf, invert, move, boxOf, outline, band, cover };
