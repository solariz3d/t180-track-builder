// app/home/paint/sheet.js: PAINTING BY HAND. A clear sheet lies on the body (world/painting.js sheet), the brush paints on it, and what was painted is a graphic like any other.
//   const s = createSheet({ doc, D })
//   s.lay(P, lie, w, h, film)      a new sheet there, w by h metres; film: a stencil's (designs.js filmOf), painted through its hole. A promise: it lies there a moment later (now().ready)
//   s.begin(x, y, { colour, size, rub }) -> true if the point of the window is on it      s.to(points) -> the first of them that is not, or null      s.end() -> was anything painted
//   s.design() -> a promise of what is on it, { kind: 'brush', src, box, w, h, … }, or null: src is only the painted piece, box where on the sheet it lies (0 to 1, from the top left)
//   s.show(design) the sheet as that design has it, after a step back      s.around(on) the stencil's other half is painted      s.off(P)      s.now() -> { lie, w, h, film, id, dot } or null; id is the caller's
// What is painted is kept apart from what is seen: through a stencil one sees its film too, and that is no part of the graphic.
'use strict';
const SIDE = 2048, SMOOTH = 0.35;   // points along the longer side; how far a spot is drawn back toward the last, so a quick hand makes a curve and not a row of corners

function createSheet({ doc, D }) {
  const make = (w, h) => { const c = doc.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return { c, g }; };
  let S = null, pen = null;
  function hole() { const m = make(S.W, S.H), g = m.g; if (S.around) { g.fillStyle = '#fff'; g.fillRect(0, 0, S.W, S.H); g.globalCompositeOperation = 'destination-out'; } g.drawImage(S.film.hole, 0, 0, S.W, S.H); S.mask = m; const f = make(S.W, S.H); f.g.fillStyle = S.film.colour || D.FILM.colour; f.g.fillRect(0, 0, S.W, S.H); f.g.globalCompositeOperation = 'destination-out'; f.g.drawImage(m.c, 0, 0); S.veil = f; }
  function lay(P, lie, w, h, film = null) {
    const k = SIDE / Math.max(w, h), W = Math.max(4, Math.round(w * k)), H = Math.max(4, Math.round(h * k)); pen = null;
    S = { P, lie, w, h, W, H, film, around: false, id: null, src: '', dot: 1 / k, base: make(W, H), stroke: make(W, H), kept: make(W, H), seen: null, mask: null, veil: null, cut: null }; if (film) { S.seen = make(W, H); S.cut = make(W, H); hole(); } else S.seen = S.kept;
    seen(0, 0, W, H, true); const s = S; s.ready = false; return Promise.resolve(P.sheet(lie, w, h, s.seen.c)).then(() => { if (S !== s) return; s.ready = true; P.touch(s.seen.c, 0, 0, W, H); });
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
  async function design() {
    const s = S, b = painted(); if (!b) return null; const [x0, y0, x1, y1] = b, c = make(x1 - x0, y1 - y0); c.g.drawImage(s.kept.c, x0, y0, x1 - x0, y1 - y0, 0, 0, x1 - x0, y1 - y0);
    const blob = await new Promise((r) => c.c.toBlob(r, 'image/png')); if (!blob) throw new Error('What was painted could not be kept.');
    s.src = await new Promise((res, rej) => { const f = new doc.defaultView.FileReader(); f.onerror = () => rej(new Error('What was painted could not be kept.')); f.onload = () => res(f.result); f.readAsDataURL(blob); }); await D.imageOf(s.src);
    return { kind: 'brush', name: '', design: '', text: '', colour: '#ffffff', src: s.src, w: s.w, h: s.h, finish: null, box: [x0 / s.W, y0 / s.H, x1 / s.W, y1 / s.H] };
  }
  async function show(d) {
    const s = S; if (!s || (d ? d.src : '') === s.src) return; const i = d && d.src ? await D.imageOf(d.src) : null; if (S !== s) return; s.src = d ? d.src : ''; all(s.base); all(s.stroke);
    if (i) { const b = d.box || [0, 0, 1, 1]; s.base.g.drawImage(i, b[0] * s.W, b[1] * s.H, (b[2] - b[0]) * s.W, (b[3] - b[1]) * s.H); } seen(0, 0, s.W, s.H);
  }
  return { lay, begin, to, end, design, show, on: (x, y) => !!on(x, y), painting: () => !!pen, now: () => S, off(P) { if (S && P) P.sheet(null); S = pen = null; },
    /** From here on the other side of the stencil's edge is painted; what is there already stays as it is. */
    around(yes) { if (!S || !S.film || S.around === yes) return; S.around = yes; hole(); seen(0, 0, S.W, S.H); } };
}
module.exports = { createSheet, SIDE };
