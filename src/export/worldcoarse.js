// worldcoarse.js: WHAT IS SEEN FROM SO FAR THAT A METRE IS HALF A DOT, with fewer triangles and the same look: pieces in (worldplace.js piecesOf), pieces out.
//   coarser(piece, { cell, crowd }) -> piece, or null where nothing is left. cell: m, points nearer to each other than about that become one. Every point kept is one of the old, so its uv, track numbers and leaf stay true
// By things that hang together, each looked at for itself:
//   a small one, no more than `crowd` across, among many like it (leaves, tyres, stones): of every FEWER one stays and is made so much larger that all together cover what they did. Few of them stay as they are
//   one of up to THING m (a length of fence, a barrier) that has no fewer points to give is a card, as long as it was and as high as what one sees of it: a quarter of its faces, the mean over all sides of a round bar
//   a larger one is given fewer points; where that would cost it more than LOSS of its faces (a mast, a rail: thinner than a cell) it stays as it is, for from afar it would be gone
'use strict';
const FEWER = 4, NEAR = 12, LOSS = 0.25, THING = 4.5, CARD = 8, LEAF = 3, OWN = ['lap', 'wear', 'homeL', 'homeT', 'hue'];   // OWN: what a point carries, four numbers each. NEAR: m, the square in which small things are counted together. CARD: a thing of no more triangles is no dearer than a card. LEAF: m, what is a small one among leaves

function coarser(p, { cell = 0.6, crowd = p.leafy || p.leafCut !== undefined ? LEAF : 1.5 } = {}) {
  if (p.stands) p = { ...p, stands: undefined };   // (what comes out is no longer a list of copies)
  const { positions: P, normals: N, indices: I } = p, n = P.length / 3, nt = I.length / 3; if (!(cell > 0)) throw new Error('worldcoarse: a cell needs a size');
  if (!nt) return null;
  // which points hang together: by a triangle, or by lying at the same place
  const up = Int32Array.from({ length: n }, (_, i) => i), top = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; }, join = (a, b) => { a = top(a); b = top(b); if (a !== b) up[b] = a; }, at = new Map();
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[3 * i] * 500)},${Math.round(P[3 * i + 1] * 500)},${Math.round(P[3 * i + 2] * 500)}`, j = at.get(k); if (j === undefined) at.set(k, i); else join(j, i); } at.clear();
  for (let t = 0; t < I.length; t += 3) { join(I[t], I[t + 1]); join(I[t], I[t + 2]); }
  const parts = new Map(); for (let t = 0; t < nt; t++) { const k = top(I[3 * t]); let q = parts.get(k); if (!q) parts.set(k, q = { tris: [], lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] }); q.tris.push(t); for (let c = 0; c < 3; c++) for (let v = 0; v < 3; v++) { const s = P[3 * I[3 * t + v] + c]; if (s < q.lo[c]) q.lo[c] = s; if (s > q.hi[c]) q.hi[c] = s; } }

  const area = (a, b, c) => { const e = [0, 1, 2].map((k) => P[3 * b + k] - P[3 * a + k]), f = [0, 1, 2].map((k) => P[3 * c + k] - P[3 * a + k]); return Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) / 2; };
  const out = [], grown = [], cards = [], squares = new Map(), keep = (q) => { for (const t of q.tris) out.push(I[3 * t], I[3 * t + 1], I[3 * t + 2]); };
  for (const q of parts.values()) {
    if (Math.hypot(...q.hi.map((v, k) => v - q.lo[k])) <= crowd) { const k = `${Math.floor(q.lo[0] / NEAR)},${Math.floor(q.lo[2] / NEAR)}`; if (!squares.has(k)) squares.set(k, []); squares.get(k).push(q); continue; }
    if (q.tris.length < 3) { keep(q); continue; }
    // one point for a cell and the way it looks: the first that lies there
    const first = new Map(), rep = (v) => { const k = `${Math.floor(P[3 * v] / cell)},${Math.floor(P[3 * v + 1] / cell)},${Math.floor(P[3 * v + 2] / cell)},${Math.round(N[3 * v])},${Math.round(N[3 * v + 1])},${Math.round(N[3 * v + 2])}`; let r = first.get(k); if (r === undefined) first.set(k, r = v); return r; };
    let was = 0, is = 0; const said = new Set(), less = []; for (const t of q.tris) { const v = [I[3 * t], I[3 * t + 1], I[3 * t + 2]]; was += area(...v); const [a, b, c] = v.map(rep); if (a === b || b === c || a === c) continue; const k = [a, b, c].sort((x, y) => x - y).join(); if (said.has(k)) continue; said.add(k); less.push(a, b, c); is += area(a, b, c); }
    const wide = q.hi.map((v, k) => v - q.lo[k]); if (Math.abs(is - was) > LOSS * was || less.length === I.length) { if (Math.hypot(...wide) <= THING && q.tris.length > CARD) cards.push({ q, was }); else keep(q); } else for (const v of less) out.push(v);
  }
  const by = Math.sqrt(FEWER); for (const l of squares.values()) { if (l.length < FEWER) { l.forEach(keep); continue; } const stay = Math.round(l.length / FEWER); for (let i = 0; i < stay; i++) grown.push(l[Math.floor((i + 0.5) * l.length / stay)]); }
  // the points in use, in new arrays; what is made larger grows from its foot
  const id = new Map(), from = [], idx = []; for (const v of out) { let k = id.get(v); if (k === undefined) { id.set(v, k = from.length); from.push([v, null]); } idx.push(k); }
  for (const q of grown) { const own = new Map(), foot = [(q.lo[0] + q.hi[0]) / 2, q.lo[1], (q.lo[2] + q.hi[2]) / 2]; for (const t of q.tris) for (let c = 0; c < 3; c++) { const v = I[3 * t + c]; let k = own.get(v); if (k === undefined) { own.set(v, k = from.length); from.push([v, foot]); } idx.push(k); } }
  const flat = cards.map(({ q, was }) => cardOf(P, I, q, was)); if (!idx.length && !flat.length) return null;
  const pick = (a, w) => { if (!a) return a; const o = new Float32Array(w * from.length); from.forEach(([v], j) => { for (let k = 0; k < w; k++) o[w * j + k] = a[w * v + k]; }); return o; }, positions = pick(P, 3); from.forEach(([, foot], j) => { if (foot) for (let k = 0; k < 3; k++) positions[3 * j + k] = foot[k] + (positions[3 * j + k] - foot[k]) * by; });
  let less = { ...p, positions, normals: pick(N, 3), uvs: pick(p.uvs, 2), indices: Uint32Array.from(idx) }; const more = OWN.filter((k) => p[k]); for (const k of more) less[k] = pick(p[k], 4);
  if (flat.length) { const n0 = from.length, m = n0 + 8 * flat.length, grow = (a, w, get) => { if (!a) return a; const o = new Float32Array(w * m); o.set(a); flat.forEach((c, j) => { for (let i = 0; i < 8; i++) for (let k = 0; k < w; k++) o[w * (n0 + 8 * j + i) + k] = get(c, i, k); }); return o; }, of = (src, w) => (c, i, k) => src[w * c.of + k];
    const indices = new Uint32Array(idx.length + 12 * flat.length); indices.set(idx); flat.forEach((c, j) => { const o = n0 + 8 * j; indices.set([o, o + 1, o + 2, o, o + 2, o + 3, o + 4, o + 6, o + 5, o + 4, o + 7, o + 6], idx.length + 12 * j); });
    less = { ...less, positions: grow(less.positions, 3, (c, i, k) => c.at[i % 4][k]), normals: grow(less.normals, 3, (c, i, k) => (k === 1 ? 0.6 : (i < 4 ? 0.8 : -0.8) * c.out[k])), uvs: grow(less.uvs, 2, of(p.uvs, 2)), indices, ...Object.fromEntries(more.map((k) => [k, grow(less[k], 4, of(p[k], 4))])) }; }
  return less;
}
// the card a thing is seen as from afar: upright, along its longer way over the ground, both its sides
function cardOf(P, I, q, faces) {
  const v = q.tris.flatMap((t) => [I[3 * t], I[3 * t + 1], I[3 * t + 2]]), mid = q.lo.map((s, k) => (s + q.hi[k]) / 2); let xx = 0, xz = 0, zz = 0; for (const i of v) { const x = P[3 * i] - mid[0], z = P[3 * i + 2] - mid[2]; xx += x * x; xz += x * z; zz += z * z; }
  const a = Math.atan2(2 * xz, xx - zz) / 2, u = [Math.cos(a), 0, Math.sin(a)]; let lo = Infinity, hi = -Infinity; for (const i of v) { const s = (P[3 * i] - mid[0]) * u[0] + (P[3 * i + 2] - mid[2]) * u[2]; lo = Math.min(lo, s); hi = Math.max(hi, s); }
  const tall = q.hi[1] - q.lo[1], high = Math.min(tall, faces / 4 / Math.max(hi - lo, 1e-3)), corner = (s, y) => [mid[0] + u[0] * s, mid[1] + y, mid[2] + u[2] * s];
  return { of: v[0], out: [-u[2], 0, u[0]], at: [corner(lo, -high / 2), corner(hi, -high / 2), corner(hi, high / 2), corner(lo, high / 2)] };
}
module.exports = { coarser, FEWER, LOSS };
