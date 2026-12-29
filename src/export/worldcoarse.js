// worldcoarse.js: WHAT IS SEEN FROM SO FAR THAT A METRE IS HALF A DOT, with fewer triangles and the same look: pieces in (worldplace.js piecesOf), pieces out.
//   coarser(piece, { cell, crowd, thing, flat }) -> piece, or null where nothing is left. cell: m, points nearer to each other than about that become one. thing: m, how long a thing may be and still become a card; asked for, the card
//                                             lies the way the thing mostly faces (a tilted panel, a roof), not always upright.
//                                             flat: m, what is no thicker than this, and fills the card it would be, is that card however long it is (a tracker's panel, a slab) Every point kept is one of the old, so its uv, track numbers and leaf stay true
// By things that hang together, each looked at for itself:
//   a small one, no more than `crowd` across, among many like it (leaves, tyres, stones): of every FEWER one stays and is made so much larger that all together cover what they did. Few of them stay as they are
//   one of up to THING m (a length of fence, a barrier) that has no fewer points to give is a card, as long as it was and as high as what one sees of it: a quarter of its faces, the mean over all sides of a round bar
//   a larger one is given fewer points; where that would cost it more than LOSS of its faces (a mast, a rail: thinner than a cell) it stays as it is, for from afar it would be gone
'use strict';
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const SIDES = 2, FULL = 0.8, BOARD = 6, FEWER = 4, NEAR = 12, LOSS = 0.25, THING = 4.5, CARD = 8, LEAF = 3, OWN = ['lap', 'wear', 'homeL', 'homeT', 'hue'];   // OWN: what a point carries, four numbers each. NEAR: m, the square in which small things are counted together. FULL: the share of its card a flat thing has to fill; BOARD: m, how wide it may be, for a card has the colour of one point and a yard or a field has a picture. CARD, SIDES: a thing of no more triangles is no dearer than a card, an upright one and one that lies as it faces. LEAF: m, what is a small one among leaves

function coarser(p, { cell = 0.6, crowd = p.leafy || p.leafCut !== undefined ? LEAF : 1.5, thing = 0, flat = 0 } = {}) {
  if (p.stands) p = { ...p, stands: undefined };   // (what comes out is no longer a list of copies)
  const { positions: P, normals: N, indices: I } = p, n = P.length / 3, nt = I.length / 3; if (!(cell > 0)) throw new Error('worldcoarse: a cell needs a size');
  if (!nt) return null;
  // which points hang together: by a triangle, or by lying at the same place
  const up = Int32Array.from({ length: n }, (_, i) => i), top = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; }, join = (a, b) => { a = top(a); b = top(b); if (a !== b) up[b] = a; }, at = new Map();
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[3 * i] * 500)},${Math.round(P[3 * i + 1] * 500)},${Math.round(P[3 * i + 2] * 500)}`, j = at.get(k); if (j === undefined) at.set(k, i); else join(j, i); } at.clear();
  for (let t = 0; t < I.length; t += 3) { join(I[t], I[t + 1]); join(I[t], I[t + 2]); }
  const parts = new Map(); for (let t = 0; t < nt; t++) { const k = top(I[3 * t]); let q = parts.get(k); if (!q) parts.set(k, q = { tris: [], lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] }); q.tris.push(t); for (let c = 0; c < 3; c++) for (let v = 0; v < 3; v++) { const s = P[3 * I[3 * t + v] + c]; if (s < q.lo[c]) q.lo[c] = s; if (s > q.hi[c]) q.hi[c] = s; } }

  const area = (a, b, c) => { const e = [0, 1, 2].map((k) => P[3 * b + k] - P[3 * a + k]), f = [0, 1, 2].map((k) => P[3 * c + k] - P[3 * a + k]); return Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) / 2; };
  const out = [], grown = [], cards = [], slabs = [], squares = new Map(), keep = (q) => { for (const t of q.tris) out.push(I[3 * t], I[3 * t + 1], I[3 * t + 2]); };
  for (const q of parts.values()) {
    if (Math.hypot(...q.hi.map((v, k) => v - q.lo[k])) <= crowd) { const k = `${Math.floor(q.lo[0] / NEAR)},${Math.floor(q.lo[2] / NEAR)}`; if (!squares.has(k)) squares.set(k, []); squares.get(k).push(q); continue; }
    if (q.tris.length < 3) { keep(q); continue; }
    if (flat && q.tris.length > SIDES) { const card = slabOf(P, I, q); if (card.thick <= flat && card.wide <= BOARD && card.full >= FULL && q.tris.length > (card.one ? 2 : 4)) { slabs.push(card); continue; } }
    // one point for a cell and the way it looks: the first that lies there
    const first = new Map(), rep = (v) => { const k = `${Math.floor(P[3 * v] / cell)},${Math.floor(P[3 * v + 1] / cell)},${Math.floor(P[3 * v + 2] / cell)},${Math.round(N[3 * v])},${Math.round(N[3 * v + 1])},${Math.round(N[3 * v + 2])}`; let r = first.get(k); if (r === undefined) first.set(k, r = v); return r; };
    let was = 0, is = 0; const said = new Set(), less = []; for (const t of q.tris) { const v = [I[3 * t], I[3 * t + 1], I[3 * t + 2]]; was += area(...v); const [a, b, c] = v.map(rep); if (a === b || b === c || a === c) continue; const k = [a, b, c].sort((x, y) => x - y).join(); if (said.has(k)) continue; said.add(k); less.push(a, b, c); is += area(a, b, c); }
    const wide = q.hi.map((v, k) => v - q.lo[k]); if (Math.abs(is - was) > LOSS * was || less.length === I.length) { if (Math.hypot(...wide) <= (thing || THING) && q.tris.length > (thing ? SIDES : CARD)) cards.push({ q, was }); else keep(q); } else for (const v of less) out.push(v);
  }
  const by = Math.sqrt(FEWER); for (const l of squares.values()) { if (l.length < FEWER) { l.forEach(keep); continue; } const stay = Math.round(l.length / FEWER); for (let i = 0; i < stay; i++) grown.push(l[Math.floor((i + 0.5) * l.length / stay)]); }
  // the points in use, in new arrays; what is made larger grows from its foot
  const id = new Map(), from = [], idx = []; for (const v of out) { let k = id.get(v); if (k === undefined) { id.set(v, k = from.length); from.push([v, null]); } idx.push(k); }
  for (const q of grown) { const own = new Map(), foot = [(q.lo[0] + q.hi[0]) / 2, q.lo[1], (q.lo[2] + q.hi[2]) / 2]; for (const t of q.tris) for (let c = 0; c < 3; c++) { const v = I[3 * t + c]; let k = own.get(v); if (k === undefined) { own.set(v, k = from.length); from.push([v, foot]); } idx.push(k); } }
  const lain = [...slabs, ...cards.map(({ q, was }) => (thing ? slabOf(P, I, q) : cardOf(P, I, q, was)))]; if (!idx.length && !lain.length) return null;
  const pick = (a, w) => { if (!a) return a; const o = new Float32Array(w * from.length); from.forEach(([v], j) => { for (let k = 0; k < w; k++) o[w * j + k] = a[w * v + k]; }); return o; }, positions = pick(P, 3); from.forEach(([, foot], j) => { if (foot) for (let k = 0; k < 3; k++) positions[3 * j + k] = foot[k] + (positions[3 * j + k] - foot[k]) * by; });
  let less = { ...p, positions, normals: pick(N, 3), uvs: pick(p.uvs, 2), indices: Uint32Array.from(idx) }; const more = OWN.filter((k) => p[k]); for (const k of more) less[k] = pick(p[k], 4);
  if (lain.length) { const n0 = from.length; let m = n0, faces = 0; for (const c of lain) { c.from = m; c.points = c.one ? 4 : 8; m += c.points; c.index = idx.length + 3 * faces; faces += c.points / 2; }
    const grow = (a, w, get) => { if (!a) return a; const o = new Float32Array(w * m); o.set(a); for (const c of lain) for (let i = 0; i < c.points; i++) for (let k = 0; k < w; k++) o[w * (c.from + i) + k] = get(c, i, k); return o; }, of = (src, w) => (c, i, k) => src[w * c.of + k];
    const indices = new Uint32Array(idx.length + 3 * faces); indices.set(idx); for (const { from: o, index, one } of lain) indices.set([o, o + 1, o + 2, o, o + 2, o + 3, ...(one ? [] : [o + 4, o + 6, o + 5, o + 4, o + 7, o + 6])], index);
    less = { ...less, positions: grow(less.positions, 3, (c, i, k) => c.at[i % 4][k]), normals: grow(less.normals, 3, (c, i, k) => c.lit ? (i < 4 ? 1 : -1) * c.lit[k] : (k === 1 ? 0.6 : (i < 4 ? 0.8 : -0.8) * c.out[k])), uvs: grow(less.uvs, 2, of(p.uvs, 2)), indices, ...Object.fromEntries(more.map((k) => [k, grow(less[k], 4, of(p[k], 4))])) }; }
  return less;
}
// the card a thing is seen as from afar: upright, along its longer way over the ground, both its sides
function cardOf(P, I, q, faces) {
  const v = q.tris.flatMap((t) => [I[3 * t], I[3 * t + 1], I[3 * t + 2]]), mid = q.lo.map((s, k) => (s + q.hi[k]) / 2); let xx = 0, xz = 0, zz = 0; for (const i of v) { const x = P[3 * i] - mid[0], z = P[3 * i + 2] - mid[2]; xx += x * x; xz += x * z; zz += z * z; }
  const a = Math.atan2(2 * xz, xx - zz) / 2, u = [Math.cos(a), 0, Math.sin(a)]; let lo = Infinity, hi = -Infinity; for (const i of v) { const s = (P[3 * i] - mid[0]) * u[0] + (P[3 * i + 2] - mid[2]) * u[2]; lo = Math.min(lo, s); hi = Math.max(hi, s); }
  const tall = q.hi[1] - q.lo[1], high = Math.min(tall, faces / 4 / Math.max(hi - lo, 1e-3)), corner = (s, y) => [mid[0] + u[0] * s, mid[1] + y, mid[2] + u[2] * s];
  return { of: v[0], out: [-u[2], 0, u[0]], at: [corner(lo, -high / 2), corner(hi, -high / 2), corner(hi, high / 2), corner(lo, high / 2)] };
}
// the card that lies the way most of a thing's faces do: through its middle, along its longest way in that plane, as wide as makes it cover what is seen of the thing from there
function slabOf(P, I, q) {
  const v = q.tris.flatMap((t) => [I[3 * t], I[3 * t + 1], I[3 * t + 2]]), mid = q.lo.map((s, k) => (s + q.hi[k]) / 2), M = [0, 0, 0, 0, 0, 0, 0, 0, 0], faces = []; for (let t = 0; t < v.length; t += 3) { const [a, b, c] = [3 * v[t], 3 * v[t + 1], 3 * v[t + 2]], e = [0, 1, 2].map((k) => P[b + k] - P[a + k]), f = [0, 1, 2].map((k) => P[c + k] - P[a + k]), n = cross(e, f), l = Math.hypot(...n) || 1; faces.push(n); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[3 * i + j] += n[i] * n[j] / l; }
  let n = [0.31, 0.83, 0.47]; for (let k = 0; k < 40; k++) { const m = [0, 1, 2].map((i) => M[3 * i] * n[0] + M[3 * i + 1] * n[1] + M[3 * i + 2] * n[2]), l = Math.hypot(...m) || 1; n = m.map((w) => w / l); } const way = (f) => f[0] * n[0] + f[1] * n[1] + f[2] * n[2], all = faces.reduce((s, f) => s + Math.abs(way(f)), 0), net = faces.reduce((s, f) => s + way(f), 0), one = Math.abs(net) > 0.8 * all; if (one ? net < 0 : n[1] < 0) n = n.map((w) => -w);   // one: a sheet that is seen from one side only
  // the longest way of its points in that plane
  const x = unit(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n)), z = cross(n, x), at = (i, d) => (P[3 * i] - mid[0]) * d[0] + (P[3 * i + 1] - mid[1]) * d[1] + (P[3 * i + 2] - mid[2]) * d[2]; let xx = 0, xz = 0, zz = 0; for (const i of v) { const a = at(i, x), b = at(i, z); xx += a * a; xz += a * b; zz += b * b; }
  const r = Math.atan2(2 * xz, xx - zz) / 2, u = x.map((w, k) => w * Math.cos(r) + z[k] * Math.sin(r)), w = cross(n, u), ends = (d) => v.reduce(([lo, hi], i) => [Math.min(lo, at(i, d)), Math.max(hi, at(i, d))], [Infinity, -Infinity]), [a, b] = ends(u), [c, d] = ends(w), seen = all / (one ? 2 : 4), wide = Math.min(d - c, seen / Math.max(b - a, 1e-3)), m = (c + d) / 2;
  const corner = (s, t) => mid.map((o, k) => o + u[k] * s + w[k] * t); const deep = ends(n); return { of: v[0], lit: n, one, thick: deep[1] - deep[0], wide: d - c, full: seen / Math.max((b - a) * (d - c), 1e-6), at: [corner(a, m - wide / 2), corner(b, m - wide / 2), corner(b, m + wide / 2), corner(a, m + wide / 2)] };
}
module.exports = { coarser, FEWER, LOSS };
