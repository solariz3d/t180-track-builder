// softcanvas.js: the few Canvas2D calls src/export/lightmap.js's painter makes for a road (no car), drawn in plain JS, so the
// export can run that painter where there is no canvas (node, and the app's export worker). Dependency-free.
//
//   const c = new SoftCanvas(w, h), g = c.getContext('2d');   ... LightMap.paint(g, plan, { ratio, canvas: (w, h) => new SoftCanvas(w, h) })
//   c.rgba8()  -> Buffer of w × h × 4 bytes, straight (not premultiplied) alpha, the shape src/export/trackfiles.js encodePng takes
//
// What it draws: a path of lines (moveTo, lineTo, closePath, arc) stroked with round joins and a round or butt cap, fillRect,
// and drawImage of another SoftCanvas at a whole-pixel place; composited source-over, destination-out, destination-in or lighter.
// Edges are antialiased by coverage: a pixel's share of a stroke is its centre's distance inside the stroke's edge, plus half
// a pixel, clamped to 0..1 (lightthumb.js draws at twice the size and halves it, which smooths what that leaves). A path
// stroked once is ONE shape, as on a canvas: where its own pieces overlap the colour is laid once (coverage is the most of
// them, not their sum). Anything else the painter could ask for (a fill of a path, a gradient, a shadow, a transform that is
// not a scale and a move) is refused by name: a drawing that silently left something out would export wrong.
'use strict';

class SoftCanvasError extends Error { constructor(msg) { super(`softcanvas: ${msg}`); this.name = 'SoftCanvasError'; } }

/** A CSS colour the painter uses: '#rgb', '#rrggbb', 'rgb(r,g,b)', 'rgba(r,g,b,a)', 'transparent' -> [r, g, b, a], each 0..1. */
function parseColour(s) {
  if (typeof s !== 'string') throw new SoftCanvasError(`a colour must be text, got ${typeof s}`);
  const t = s.trim().toLowerCase();
  if (t === 'transparent') return [0, 0, 0, 0];
  let m = /^#([0-9a-f]{3})$/.exec(t);
  if (m) return [...m[1]].map((h) => parseInt(h + h, 16) / 255).concat(1);
  m = /^#([0-9a-f]{6})$/.exec(t);
  if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255).concat(1);
  m = /^rgba?\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*(?:,\s*([-\d.]+)\s*)?\)$/.exec(t);
  if (m) {
    const v = [m[1], m[2], m[3]].map((x) => Math.max(0, Math.min(255, Number(x))) / 255), a = m[4] === undefined ? 1 : Math.max(0, Math.min(1, Number(m[4])));
    if (v.some((x) => !Number.isFinite(x)) || !Number.isFinite(a)) throw new SoftCanvasError(`not a colour: ${s}`);
    return [...v, a];
  }
  throw new SoftCanvasError(`a colour it cannot read: ${s}`);
}

const OPS = new Set(['source-over', 'destination-out', 'destination-in', 'lighter']);
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

class SoftCanvas {
  constructor(width, height) {
    if (!(Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0)) throw new SoftCanvasError(`the size must be whole positive pixels, got ${width}x${height}`);
    this.width = width; this.height = height;
    this.data = new Float32Array(width * height * 4);   // premultiplied r, g, b, a, each 0..1
    this._ctx = null;
  }
  getContext(kind) {
    if (kind !== '2d') throw new SoftCanvasError(`only a '2d' context, not ${kind}`);
    return this._ctx || (this._ctx = new SoftContext(this));
  }
  /** The pixels as 8-bit straight-alpha RGBA. */
  rgba8() {
    const d = this.data, out = Buffer.alloc(this.width * this.height * 4);
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a <= 0) continue;
      out[i] = Math.round(clamp01(d[i] / a) * 255); out[i + 1] = Math.round(clamp01(d[i + 1] / a) * 255); out[i + 2] = Math.round(clamp01(d[i + 2] / a) * 255);
      out[i + 3] = Math.round(clamp01(a) * 255);
    }
    return out;
  }
  /** This canvas shrunk by a whole factor f, each output pixel the mean of its f × f block (in premultiplied colour, so edges do not darken). */
  shrink(f) {
    if (!(Number.isInteger(f) && f >= 1) || this.width % f || this.height % f) throw new SoftCanvasError(`cannot shrink ${this.width}x${this.height} by ${f}`);
    const o = new SoftCanvas(this.width / f, this.height / f), s = this.data, d = o.data, W = this.width, n = f * f;
    for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) {
      const j = (y * o.width + x) * 4;
      for (let dy = 0; dy < f; dy++) for (let dx = 0; dx < f; dx++) { const i = ((y * f + dy) * W + x * f + dx) * 4; d[j] += s[i]; d[j + 1] += s[i + 1]; d[j + 2] += s[i + 2]; d[j + 3] += s[i + 3]; }
      d[j] /= n; d[j + 1] /= n; d[j + 2] /= n; d[j + 3] /= n;
    }
    return o;
  }
}

class SoftContext {
  constructor(canvas) {
    this.canvas = canvas;
    this._s = { m: [1, 0, 0, 1, 0, 0], strokeStyle: '#000', fillStyle: '#000', lineWidth: 1, lineJoin: 'miter', lineCap: 'butt', globalCompositeOperation: 'source-over', shadowBlur: 0, shadowColor: 'transparent' };
    this._stack = [];
    this._subs = []; this._cur = null;
  }
  // the state the painter sets, as properties
  get strokeStyle() { return this._s.strokeStyle; } set strokeStyle(v) { if (typeof v !== 'string') throw new SoftCanvasError('a stroke style must be a colour (no gradient or pattern)'); this._s.strokeStyle = v; }
  get fillStyle() { return this._s.fillStyle; } set fillStyle(v) { if (typeof v !== 'string') throw new SoftCanvasError('a fill style must be a colour (no gradient or pattern)'); this._s.fillStyle = v; }
  get lineWidth() { return this._s.lineWidth; } set lineWidth(v) { if (Number.isFinite(v) && v > 0) this._s.lineWidth = v; }
  get lineJoin() { return this._s.lineJoin; } set lineJoin(v) { this._s.lineJoin = v; }
  get lineCap() { return this._s.lineCap; } set lineCap(v) { this._s.lineCap = v; }
  get globalCompositeOperation() { return this._s.globalCompositeOperation; }
  set globalCompositeOperation(v) { if (!OPS.has(v)) throw new SoftCanvasError(`compositing '${v}' is not drawn here`); this._s.globalCompositeOperation = v; }
  get shadowBlur() { return this._s.shadowBlur; } set shadowBlur(v) { this._s.shadowBlur = v; }
  get shadowColor() { return this._s.shadowColor; } set shadowColor(v) { this._s.shadowColor = v; }

  save() { this._stack.push({ ...this._s, m: this._s.m.slice() }); }
  restore() { if (this._stack.length) this._s = this._stack.pop(); }
  setTransform(a, b, c, d, e, f) {
    if (b !== 0 || c !== 0 || a !== d || !(a > 0)) throw new SoftCanvasError(`only an even scale and a move, got (${a}, ${b}, ${c}, ${d})`);
    this._s.m = [a, 0, 0, d, e, f];
  }
  _pt(x, y) { const m = this._s.m; return [m[0] * x + m[4], m[3] * y + m[5]]; }

  beginPath() { this._subs = []; this._cur = null; }
  moveTo(x, y) { this._cur = { pts: [this._pt(x, y)], closed: false }; this._subs.push(this._cur); }
  lineTo(x, y) { if (!this._cur) return this.moveTo(x, y); this._cur.pts.push(this._pt(x, y)); }
  closePath() { if (this._cur) { this._cur.closed = true; const p = this._cur.pts[0]; this._cur = { pts: [p.slice()], closed: false }; this._subs.push(this._cur); } }
  arc(cx, cy, r, a0, a1, ccw) {
    if (ccw) throw new SoftCanvasError('an anticlockwise arc is not drawn here');
    const span = Math.min(Math.PI * 2, Math.max(0, a1 - a0)), n = Math.max(16, Math.ceil(r * this._s.m[0] * span));
    for (let i = 0; i <= n; i++) { const a = a0 + span * i / n, x = cx + r * Math.cos(a), y = cy + r * Math.sin(a); if (i === 0 && !this._cur) this.moveTo(x, y); else this.lineTo(x, y); }
  }

  _noShadow() { if (this._s.shadowBlur > 0 && parseColour(this._s.shadowColor)[3] > 0) throw new SoftCanvasError('a shadow is not drawn here'); }

  stroke() {
    this._noShadow();
    const W = this.canvas.width, H = this.canvas.height, half = this._s.lineWidth * this._s.m[0] / 2, butt = this._s.lineCap === 'butt';
    if (this._s.lineCap !== 'butt' && this._s.lineCap !== 'round') throw new SoftCanvasError(`a '${this._s.lineCap}' cap is not drawn here`);
    if (this._s.lineJoin !== 'round') throw new SoftCanvasError(`a '${this._s.lineJoin}' join is not drawn here (round only)`);
    const segs = [];   // [x0, y0, x1, y1, cutStart, cutEnd]
    for (const sp of this._subs) {
      const P = sp.pts, n = P.length;
      if (n === 1) continue;   // a moveTo alone draws nothing, as on a canvas (closePath leaves one behind)
      const m = sp.closed ? n : n - 1;
      for (let i = 0; i < m; i++) { const a = P[i], b = P[(i + 1) % n]; segs.push([a[0], a[1], b[0], b[1], butt && !sp.closed && i === 0, butt && !sp.closed && i === m - 1]); }
    }
    if (!segs.length) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of segs) { x0 = Math.min(x0, s[0], s[2]); y0 = Math.min(y0, s[1], s[3]); x1 = Math.max(x1, s[0], s[2]); y1 = Math.max(y1, s[1], s[3]); }
    const bx0 = Math.max(0, Math.floor(x0 - half - 1)), by0 = Math.max(0, Math.floor(y0 - half - 1)), bx1 = Math.min(W, Math.ceil(x1 + half + 1)), by1 = Math.min(H, Math.ceil(y1 + half + 1));
    if (bx1 <= bx0 || by1 <= by0) { if (this._s.globalCompositeOperation === 'destination-in') this._composite(null, 0, 0, 0, 0, parseColour(this._s.strokeStyle)); return; }
    const bw = bx1 - bx0, cov = new Float32Array(bw * (by1 - by0));
    for (const [ax, ay, qx, qy, cutA, cutB] of segs) {
      const dx = qx - ax, dy = qy - ay, L2 = dx * dx + dy * dy, L = Math.sqrt(L2);
      const sx0 = Math.max(bx0, Math.floor(Math.min(ax, qx) - half - 1)), sx1 = Math.min(bx1, Math.ceil(Math.max(ax, qx) + half + 1));
      const sy0 = Math.max(by0, Math.floor(Math.min(ay, qy) - half - 1)), sy1 = Math.min(by1, Math.ceil(Math.max(ay, qy) + half + 1));
      for (let y = sy0; y < sy1; y++) for (let x = sx0; x < sx1; x++) {
        const px = x + 0.5 - ax, py = y + 0.5 - ay;
        let c;
        if (L2 === 0) c = half - Math.hypot(px, py) + 0.5;
        else {
          const along = (px * dx + py * dy) / L;              // pixels along the segment from its start
          if ((cutA && along < 0) || (cutB && along > L)) {   // past a butt end: the distance across, cut square at the end
            const across = Math.abs(px * dy - py * dx) / L, past = along < 0 ? -along : along - L;
            c = Math.min(half - across + 0.5, 0.5 - past);
          } else {
            const t = along < 0 ? 0 : along > L ? L : along, ex = px - dx * t / L, ey = py - dy * t / L;
            c = half - Math.hypot(ex, ey) + 0.5;
          }
        }
        if (c > 0) { const k = (y - by0) * bw + (x - bx0), v = c > 1 ? 1 : c; if (v > cov[k]) cov[k] = v; }
      }
    }
    this._composite(cov, bx0, by0, bw, by1 - by0, parseColour(this._s.strokeStyle));
  }

  fill() { throw new SoftCanvasError('a filled path is not drawn here (the road needs strokes and fillRect only)'); }
  createLinearGradient() { throw new SoftCanvasError('a gradient is not drawn here'); }

  fillRect(x, y, w, h) {
    this._noShadow();
    const [ax, ay] = this._pt(x, y), [qx, qy] = this._pt(x + w, y + h);
    const X0 = Math.min(ax, qx), X1 = Math.max(ax, qx), Y0 = Math.min(ay, qy), Y1 = Math.max(ay, qy);
    const bx0 = Math.max(0, Math.floor(X0)), by0 = Math.max(0, Math.floor(Y0)), bx1 = Math.min(this.canvas.width, Math.ceil(X1)), by1 = Math.min(this.canvas.height, Math.ceil(Y1));
    if (bx1 <= bx0 || by1 <= by0) return;
    const bw = bx1 - bx0, cov = new Float32Array(bw * (by1 - by0));
    for (let py = by0; py < by1; py++) for (let px = bx0; px < bx1; px++) {
      const cx = Math.max(0, Math.min(px + 1, X1) - Math.max(px, X0)), cy = Math.max(0, Math.min(py + 1, Y1) - Math.max(py, Y0));
      cov[(py - by0) * bw + (px - bx0)] = cx * cy;
    }
    this._composite(cov, bx0, by0, bw, by1 - by0, parseColour(this._s.fillStyle));
  }

  /** Lay one colour through a coverage mask (cov over the box at bx0, by0, bw × bh; null for none) with the current compositing. */
  _composite(cov, bx0, by0, bw, bh, col) {
    const d = this.canvas.data, W = this.canvas.width, H = this.canvas.height, op = this._s.globalCompositeOperation;
    const at = (x, y) => (cov && x >= bx0 && x < bx0 + bw && y >= by0 && y < by0 + bh ? cov[(y - by0) * bw + (x - bx0)] : 0);
    const [r, g, b, a] = col;
    const xs = op === 'destination-in' ? 0 : bx0, xe = op === 'destination-in' ? W : bx0 + bw, ys = op === 'destination-in' ? 0 : by0, ye = op === 'destination-in' ? H : by0 + bh;
    for (let y = ys; y < ye; y++) for (let x = xs; x < xe; x++) {
      const sa = a * at(x, y), i = (y * W + x) * 4;
      if (sa === 0 && op !== 'destination-in') continue;
      this._blend(d, i, r * sa, g * sa, b * sa, sa, op);
    }
  }

  _blend(d, i, sr, sg, sb, sa, op) {
    if (op === 'source-over') { const k = 1 - sa; d[i] = sr + d[i] * k; d[i + 1] = sg + d[i + 1] * k; d[i + 2] = sb + d[i + 2] * k; d[i + 3] = sa + d[i + 3] * k; }
    else if (op === 'destination-out') { const k = 1 - sa; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; d[i + 3] *= k; }
    else if (op === 'destination-in') { d[i] *= sa; d[i + 1] *= sa; d[i + 2] *= sa; d[i + 3] *= sa; }
    else { d[i] = Math.min(1, d[i] + sr); d[i + 1] = Math.min(1, d[i + 1] + sg); d[i + 2] = Math.min(1, d[i + 2] + sb); d[i + 3] = Math.min(1, d[i + 3] + sa); }   // lighter
  }

  /** drawImage(softCanvas, dx, dy), at a whole-pixel place, with the current compositing (the painter's own use: the transform is then 1, 0, 0, 1, 0, 0). */
  drawImage(img, dx, dy, ...rest) {
    if (rest.length) throw new SoftCanvasError('only drawImage(canvas, dx, dy) is drawn here');
    if (!(img instanceof SoftCanvas)) throw new SoftCanvasError('drawImage takes a SoftCanvas');
    const m = this._s.m;
    if (m[0] !== 1 || m[3] !== 1) throw new SoftCanvasError('drawImage under a scale is not drawn here');
    const X = dx + m[4], Y = dy + m[5];
    if (Math.abs(X - Math.round(X)) > 1e-6 || Math.abs(Y - Math.round(Y)) > 1e-6) throw new SoftCanvasError(`drawImage at a part pixel (${X}, ${Y}) is not drawn here`);
    const ox = Math.round(X), oy = Math.round(Y), W = this.canvas.width, H = this.canvas.height, d = this.canvas.data, s = img.data, op = this._s.globalCompositeOperation;
    const full = op === 'destination-in';
    const ys = full ? 0 : Math.max(0, oy), ye = full ? H : Math.min(H, oy + img.height), xs = full ? 0 : Math.max(0, ox), xe = full ? W : Math.min(W, ox + img.width);
    for (let y = ys; y < ye; y++) for (let x = xs; x < xe; x++) {
      const u = x - ox, v = y - oy, i = (y * W + x) * 4;
      if (u < 0 || v < 0 || u >= img.width || v >= img.height) { if (full) this._blend(d, i, 0, 0, 0, 0, op); continue; }
      const j = (v * img.width + u) * 4;
      if (s[j + 3] === 0 && !full) continue;
      this._blend(d, i, s[j], s[j + 1], s[j + 2], s[j + 3], op);
    }
  }
}

module.exports = { SoftCanvas, SoftCanvasError, parseColour };
