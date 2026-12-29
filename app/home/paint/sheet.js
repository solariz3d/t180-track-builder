// app/home/paint/sheet.js: PAINTING BY HAND. A clear sheet lies on the body (world/painting.js sheet), the brush paints on it, and what was painted is a graphic like any other.
//   const s = createSheet({ doc, D })
//   s.lay(P, lie, w, h, film)      a new sheet there, w by h metres; film: a stencil's (designs.js filmOf), painted through its hole. A promise: it lies there a moment later (now().ready)
//   s.begin(x, y, { colour, size, rub }) -> true if the point of the window is on it      s.to(points) -> the first of them that is not, or null      s.end() -> was anything painted
//   s.kept() -> a promise of what is on it as a graphic of its own, { design, lie }, or null: only as large as its paint, and lying where that was painted, not where the sheet's middle is
//   s.show(design) the sheet as that graphic had it, after a step back      s.around(on) the stencil's other half is painted      s.off(P)      s.now() -> { lie, w, h, film, id, dot } or null; id is the caller's
// What is painted is kept apart from what is seen: through a stencil one sees its film too, and that is no part of the graphic.
'use strict';
const SIDE = 2048, SMOOTH = 0.35;   // points along the longer side; how far a spot is drawn back toward the last, so a quick hand makes a curve and not a row of corners

function createSheet({ doc, D }) {
  const make = (w, h) => { const c = doc.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return { c, g }; };
  let S = null, pen = null;   // S.places: where on the sheet each picture of it that was kept lies
  function hole() { const m = make(S.W, S.H), g = m.g; if (S.around) { g.fillStyle = '#fff'; g.fillRect(0, 0, S.W, S.H); g.globalCompositeOperation = 'destination-out'; } g.drawImage(S.film.hole, 0, 0, S.W, S.H); S.mask = m; const f = make(S.W, S.H); f.g.fillStyle = S.film.colour || D.FILM.colour; f.g.fillRect(0, 0, S.W, S.H); f.g.globalCompositeOperation = 'destination-out'; f.g.drawImage(m.c, 0, 0); S.veil = f; }
  function lay(P, lie, w, h, film = null) {
    const k = SIDE / Math.max(w, h), W = Math.max(4, Math.round(w * k)), H = Math.max(4, Math.round(h * k)); pen = null;
    S = { P, lie, w, h, W, H, film, around: false, id: null, src: '', dot: 1 / k, base: make(W, H), stroke: make(W, H), kept: make(W, H), seen: null, mask: null, veil: null, cut: null, laid: null, places: new Map() }; if (film) { S.seen = make(W, H); S.cut = make(W, H); hole(); } else S.seen = S.kept;
    seen(0, 0, W, H, true); const s = S; s.ready = false; return Promise.resolve(P.sheet(lie, w, h, s.seen.c)).then((laid) => { if (S !== s) return; s.laid = laid; s.ready = true; P.touch(s.seen.c, 0, 0, W, H); });
  }
  /** What is kept and what is seen, afresh in one square: what stood before the stroke, the stroke laid on it or rubbed out of it, through the hole; and the film under that. */
  function seen(x, y, w, h, quiet) {
    const put = (to, from, mode) => { to.g.globalCompositeOperation = mode; to.g.drawImage(from.c, x, y, w, h, x, y, w, h); to.g.globalCompositeOperation = 'source-over'; }, fresh = (to) => to.g.clearRect(x, y, w, h), only = (to, f) => { to.g.save(); to.g.beginPath(); to.g.rect(x, y, w, h); to.g.clip(); f(); to.g.restore(); };
    let stroke = S.stroke; if (S.film) { stroke = S.cut; only(stroke, () => { fresh(stroke); put(stroke, S.stroke, 'source-over'); put(stroke, S.mask, 'destination-in'); }); }
    only(S.kept, () => { fresh(S.kept); put(S.kept, S.base, 'source-over'); put(S.kept, stroke, pen && pen.rub ? 'destination-out' : 'source-over'); });
    if (S.film) only(S.seen, () => { fresh(S.seen); put(S.seen, S.veil, 'source-over'); put(S.seen, S.kept, 'source-over'); }); if (!quiet && S.ready) S.P.touch(S.seen.c, x, y, w, h);
  }
  const all = (to, from) => { to.g.clearRect(0, 0, S.W, S.H); if (from) to.g.drawImage(from.c, 0, 0); };
  const on = (x, y) => { const q = S && S.ready && S.P.onSheet(x, y); return q ? [q[0] * S.W, q[1] * S.H] : null; };
  function dab(a, b) {
    const t = D.strokeOn(S.stroke.g, pen.rub ? '#ffffff' : pen.colour, pen.r, a, b);
    const x0 = Math.max(0, Math.floor(t[0])), y0 = Math.max(0, Math.floor(t[1])), x1 = Math.min(S.W, Math.ceil(t[2])), y1 = Math.min(S.H, Math.ceil(t[3])); if (x1 <= x0 || y1 <= y0) return; pen.did = true; seen(x0, y0, x1 - x0, y1 - y0);
  }
  function begin(x, y, { colour, size, rub = false }) { const q = on(x, y); if (!q) return false; all(S.base, S.kept); all(S.stroke); pen = { colour, rub, r: Math.max(0.75, size / 2 / S.dot), last: q, did: false }; dab(q, q); return true; }
  function to(points) {
    for (const p of points) { const q = on(...p); if (!q) return p; const s = Math.min(SMOOTH, pen.r / (Math.hypot(q[0] - pen.last[0], q[1] - pen.last[1]) + 1e-6)), m = [q[0] + (pen.last[0] - q[0]) * s, q[1] + (pen.last[1] - q[1]) * s]; dab(pen.last, m); pen.last = m; } return null; }
  function end() { if (!pen) return false; const did = pen.did; all(S.base, S.kept); all(S.stroke); pen = null; return did; }
  /** The square that holds all that is painted, or null: found on the points themselves, for what was rubbed out counts no more. */
  function painted() {
    const d = new Uint32Array(S.kept.g.getImageData(0, 0, S.W, S.H).data.buffer), W = S.W, H = S.H; let x0 = W, x1 = -1, y0 = H, y1 = -1;
    for (let y = 0; y < H; y++) { const r = y * W; let a = 0; while (a < W && !(d[r + a] >>> 24)) a++; if (a === W) continue; let b = W - 1; while (!(d[r + b] >>> 24)) b--; if (a < x0) x0 = a; if (b > x1) x1 = b; if (y < y0) y0 = y; y1 = y; }
    return x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1];
  }
  /** The body under a place on the sheet (0 to 1, from the upper left): { u, v, at, n, up }; where the sheet has a gap there, the nearest place that lies on something. */
  function under(s, u, v) {
    let best = null; const from = s.lie.at;
    for (const { positions: p, normals: m, uvs: q, indices: I } of s.laid.parts) for (let i = 0; i < I.length; i += 3) {
      const [a, b, c] = [I[i], I[i + 1], I[i + 2]], x1 = q[2 * b] - q[2 * a], y1 = q[2 * b + 1] - q[2 * a + 1], x2 = q[2 * c] - q[2 * a], y2 = q[2 * c + 1] - q[2 * a + 1], d = x1 * y2 - x2 * y1; if (Math.abs(d) < 1e-14) continue;
      const x = u - q[2 * a], y = v - q[2 * a + 1]; let s1 = (x * y2 - x2 * y) / d, s2 = (x1 * y - x * y1) / d; if (s1 < -1e-6 || s2 < -1e-6 || s1 + s2 > 1 + 1e-6) s1 = s2 = 1 / 3; const w = [1 - s1 - s2, s1, s2], mix = (of, k, n) => w[0] * of[n * a + k] + w[1] * of[n * b + k] + w[2] * of[n * c + k];
      const U = mix(q, 0, 2), V = mix(q, 1, 2), at = [0, 1, 2].map((k) => mix(p, k, 3)), far = Math.hypot((U - u) * s.w, (V - v) * s.h) * 1000 + Math.hypot(at[0] - from[0], at[1] - from[1], at[2] - from[2]);   // (the same place on the car's other side is farther off)
      if (best && far >= best.far) continue; best = { far, u: U, v: V, at, n: [0, 1, 2].map((k) => mix(m, k, 3)), up: [0, 1, 2].map((k) => -(x1 * (p[3 * c + k] - p[3 * a + k]) - x2 * (p[3 * b + k] - p[3 * a + k])) / d) };
    } return best; }
  const one = (a) => { const l = Math.hypot(...a) || 1; return a.map((k) => k / l); };
  async function kept() {
    const s = S, b = painted(); if (!b) return null; const o = under(s, (b[0] + b[2]) / 2 / s.W, (b[1] + b[3]) / 2 / s.H); if (!o) return null; const mx = o.u * s.W, my = o.v * s.H, hx = Math.ceil(Math.max(mx - b[0], b[2] - mx)) + 1, hy = Math.ceil(Math.max(my - b[1], b[3] - my)) + 1, c = make(2 * hx, 2 * hy);
    c.g.drawImage(s.kept.c, hx - mx, hy - my); const box = [(mx - hx) / s.W, (my - hy) / s.H, (mx + hx) / s.W, (my + hy) / s.H], n = one(o.n), up = one(o.up.map((k, i) => k - n[i] * (o.up[0] * n[0] + o.up[1] * n[1] + o.up[2] * n[2])));
    const blob = await new Promise((r) => c.c.toBlob(r, 'image/png')); if (!blob) throw new Error('What was painted could not be kept.');
    s.src = await new Promise((res, rej) => { const f = new doc.defaultView.FileReader(); f.onerror = () => rej(new Error('What was painted could not be kept.')); f.onload = () => res(f.result); f.readAsDataURL(blob); }); await D.imageOf(s.src);
    s.places.set(s.src, box); return { design: { kind: 'brush', name: '', design: '', text: '', colour: '#ffffff', src: s.src, w: 2 * hx * s.dot, h: 2 * hy * s.dot, finish: null }, lie: { ...s.lie, at: o.at, n, up, turn: 0, sx: Math.sign(s.lie.sx * s.lie.sy), sy: 1 } };
  }
  async function show(d) {
    const s = S; if (!s || (d ? d.src : '') === s.src) return; const i = d && d.src ? await D.imageOf(d.src) : null; if (S !== s) return; s.src = d ? d.src : ''; all(s.base); all(s.stroke);
    const b = i && s.places.get(d.src); if (b) { s.base.g.drawImage(i, b[0] * s.W, b[1] * s.H, (b[2] - b[0]) * s.W, (b[3] - b[1]) * s.H); } seen(0, 0, s.W, s.H);
  }
  return { lay, begin, to, end, kept, show, on: (x, y) => !!on(x, y), painting: () => !!pen, now: () => S, off(P) { if (S && P) P.sheet(null); S = pen = null; },
    /** From here on the other side of the stencil's edge is painted; what is there already stays as it is. */
    around(yes) { if (!S || !S.film || S.around === yes) return; S.around = yes; hole(); seen(0, 0, S.W, S.H); } };
}
module.exports = { createSheet, SIDE };
