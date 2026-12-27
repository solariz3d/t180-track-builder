// worldwalls.js: WHERE EACH STEEP FACE OF THE LAND FINDS ITS COLOUR. The lower half of a sheet (worldland.js) is the steep faces, seen from the side. Two cliffs that look the same way, one behind the other, would
// lie on the same dots there and wear each other's light. So the steep faces are parted into PIECES, each of which covers no place of its own twice, and the pieces are laid beside each other.
//
//   wallsOf(land, sheet, k, wallNy)  -> walls, kept with the land: { count, cuts, used, place(n, a, b, c) }. sheet: { x0, z0, wide, deep } in m; k: which; used: the share of the half that is taken
//     place(n, a, b, c)       n: the way a face looks, a b c: its corners -> { id, alongZ, back, du, dv }, or null where the land has no steep place near by that looks that way (a coarse copy only: it then wears the ground's).
//                             A corner's dot lies at (w + du, y + dv) metres of the sheet, w: its z when alongZ, else its x, and the other way round when back
//
// A piece is moved by whole repeats of the rock's scan (UNIT), so the grain runs on from one piece into the next, and the painted colour is asked by the place in the world: where two pieces meet both show the same rock.
//   halves(n)                          the triangles of a tile of n x n squares, each square cut the way the copies cut it (worldland.js thinned), with every point kept. The hub's own indexFor(1) cuts some the other way, and in a crease the
//                                      two make other faces: the steep ones are laid out and painted this way, as they are drawn
// The pieces are found on the land's finest faces alone, so every program that opens the same land lays them the same way: the one that paints and the one that writes must agree.
'use strict';
const { REPEAT } = require('./worldskin.js');
const UNIT = REPEAT.cliff, FIT = 4, BIT = UNIT / FIT, CELL = 10, FREE = 2, NEAR = 3;   // m; CELL: the plan is walked in squares so wide; FREE: units left empty between two pieces; NEAR: squares round a coarse face in which its piece is looked for
const TRIES = [[2000, 0], [2000, 0.3], [2000, 0.4], [2000, 0.5], [500, 0.25], [500, 0.35], [1000, 0.3], [8000, 0.3]];   // [big, thin], one after another until all fits: on a crowded sheet a piece of more than `big` squares that fills less than the share `thin` of the box round it is cut in two before it is laid: the long thin ones waste the room. Near the limit it is chance which one fits, so there are several; a sheet keeps the first that does, so add only at the end
const LEAN = 0.7;   // a face this near to looking both ways may be laid either way: no metre on it is then drawn more than half as long again
const BESIDE = 1;   // squares: rock no further behind other rock than this is the same cliff, and may share a dot with it
const WAYS = [[true, false], [true, true], [false, false], [false, true]];   // alongZ, back

const made = new WeakMap();
function wallsOf(land, sheet, k, wallNy) {
  let l = made.get(land); if (!l) made.set(land, l = []); return l[k] || (l[k] = layOut(land, sheet, wallNy));
}
function wayOf(n) { const alongZ = Math.abs(n[0]) > Math.abs(n[2]); return alongZ ? (n[0] > 0 ? 1 : 0) : n[2] < 0 ? 3 : 2; }

const cutUp = new Map();
function halves(n) {
  if (cutUp.has(n)) return cutUp.get(n); const V = n + 1, out = [];
  const go = (ax, ay, bx, by, cx, cy) => { if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1) { const mx = (ax + bx) >> 1, my = (ay + by) >> 1; go(cx, cy, ax, ay, mx, my); go(bx, by, cx, cy, mx, my); return; } out.push(ay * V + ax, by * V + bx, cy * V + cx); };
  go(0, 0, n, n, n, 0); go(n, n, 0, 0, 0, n); const l = Uint16Array.from(out); cutUp.set(n, l); return l;
}

// the steep faces by the square of the plan their middle stands in, for each way: square -> the units they cover, seen from the side
function squares(land, { x0, z0, wide, deep }, wallNy) {
  const at = WAYS.map(() => new Map()), cols = Math.round(wide / CELL), index = halves(land.TILE_N), top = (land.TILE_N + 1) ** 2;
  for (const t of land.tiles) {
    if (t.x0 >= x0 + wide || t.x0 + t.size <= x0 || t.z0 >= z0 + deep || t.z0 + t.size <= z0) continue; const P = land.meshOf(t).position;
    for (let i = 0; i < index.length; i += 3) {
      const a = 3 * index[i], b = 3 * index[i + 1], c = 3 * index[i + 2]; if (index[i] >= top || index[i + 1] >= top || index[i + 2] >= top) continue;
      const e0 = P[b] - P[a], e1 = P[b + 1] - P[a + 1], e2 = P[b + 2] - P[a + 2], f0 = P[c] - P[a], f1 = P[c + 1] - P[a + 1], f2 = P[c + 2] - P[a + 2], nx = e1 * f2 - e2 * f1, ny = e2 * f0 - e0 * f2, nz = e0 * f1 - e1 * f0, long = Math.hypot(nx, ny, nz); if (!(long > 0) || ny / long >= wallNy) continue;
      const mx = (P[a] + P[b] + P[c]) / 3 + t.x0 - x0, mz = (P[a + 2] + P[b + 2] + P[c + 2]) / 3 + t.z0 - z0; if (mx < 0 || mx >= wide || mz < 0 || mz >= deep) continue;
      const way = wayOf([nx, ny, nz]), [alongZ, back] = WAYS[way], key = Math.floor(mz / CELL) * cols + Math.floor(mx / CELL), o = alongZ ? 2 : 0, from = alongZ ? t.z0 : t.x0, s = back ? -1 : 1, w = [a, b, c].map((q) => s * (P[q + o] + from)), y = [P[a + 1], P[b + 1], P[c + 1]];
      let units = at[way].get(key); if (!units) at[way].set(key, units = new Set());
      const r0 = Math.floor(Math.min(y[0], y[1], y[2]) / BIT), r1 = Math.floor(Math.max(y[0], y[1], y[2]) / BIT);
      // row by row, from where the face is leftmost in the row to where it is rightmost
      for (let r = r0; r <= r1; r++) { let lo = Infinity, hi = -Infinity; const u0 = r * BIT, u1 = u0 + BIT; for (let e = 0; e < 3; e++) { const g = (e + 1) % 3, ya = y[e], yb = y[g], wa = w[e], wb = w[g]; if (ya >= u0 && ya <= u1) { if (wa < lo) lo = wa; if (wa > hi) hi = wa; } for (const v of [u0, u1]) if ((ya - v) * (yb - v) < 0) { const x = wa + (wb - wa) * (v - ya) / (yb - ya); if (x < lo) lo = x; if (x > hi) hi = x; } }
        for (let q = Math.floor(lo / BIT), end = Math.floor(hi / BIT); q <= end; q++) units.add(q * 4096 + r + 2048); }
    } }
  return { at, cols, rows: Math.round(deep / CELL) };
}

// squares that touch, as long as none lies behind another of the same piece: { way, squares, units }
function pieces({ at, cols, rows }) {
  const out = [];
  at.forEach((map, way) => { const left = new Set(map.keys()), [alongZ] = WAYS[way], depth = (key) => (alongZ ? key % cols : Math.floor(key / cols));
    for (const first of map.keys()) { if (!left.has(first)) continue; const own = [], taken = new Map(), asked = [first], seen = new Set(asked);
      for (let o = 0; o < asked.length; o++) { const key = asked[o], d = depth(key), units = map.get(key); let free = true;
        for (const u of units) { const t = taken.get(u); if (t && (d - t[0] > BESIDE || t[1] - d > BESIDE)) { free = false; break; } } if (!free) continue;
        left.delete(key); own.push(key); for (const u of units) { const t = taken.get(u); if (!t) taken.set(u, [d, d]); else { if (d < t[0]) t[0] = d; if (d > t[1]) t[1] = d; } }
        const i = key % cols, j = Math.floor(key / cols); for (let b = Math.max(0, j - 1); b <= Math.min(rows - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(cols - 1, i + 1); a++) { const q = b * cols + a; if (left.has(q) && !seen.has(q)) { seen.add(q); asked.push(q); } } }
      out.push({ way, squares: own, units: [...taken.keys()] }); } });
  return out;
}

// a piece as the packing asks for it: its squares seen from the side, from its own corner. It keeps its place within a repeat, and a repeat is kept free below it and to its left for what is left empty round it
function shaped(p) {
  const n = p.units.length, c = new Int32Array(n), r = new Int32Array(n); let c0 = Infinity, c1 = -Infinity, r0 = Infinity, r1 = -Infinity;
  for (let i = 0; i < n; i++) { const u = p.units[i]; c[i] = Math.floor(u / 4096); r[i] = u - c[i] * 4096 - 2048; if (c[i] < c0) c0 = c[i]; if (c[i] > c1) c1 = c[i]; if (r[i] < r0) r0 = r[i]; if (r[i] > r1) r1 = r[i]; }
  c0 = Math.floor(c0 / FIT) * FIT - FIT; r0 = Math.floor(r0 / FIT) * FIT - FIT; for (let i = 0; i < n; i++) { c[i] -= c0; r[i] -= r0; } return { ...p, c, r, c0, r0, size: n, w: Math.floor((c1 + FREE - c0) / FIT) + 1, h: Math.floor((r1 + FREE - r0) / FIT) + 1 };
}
// in two halves along its length, or, where it is one square long, along its depth
function halved(p, { at, cols }) {
  const alongZ = WAYS[p.way][0], i = (q) => q % cols, j = (q) => Math.floor(q / cols), by = (f) => { const l = p.squares.map(f), lo = l.reduce((a, b) => Math.min(a, b)), hi = l.reduce((a, b) => Math.max(a, b)); return hi > lo ? { f, mid: (lo + hi) / 2 } : null; }, cut = by(alongZ ? j : i) || by(alongZ ? i : j); if (!cut) return null;
  return [true, false].map((low) => { const own = p.squares.filter((q) => cut.f(q) <= cut.mid === low), units = new Set(); for (const q of own) for (const u of at[p.way].get(q)) units.add(u); return shaped({ way: p.way, squares: own, units: [...units] }); });
}

// the pieces beside each other, the largest first, each at the first spot from below where it and FREE round it is free. One for which no spot is left is cut in two; null where that does not help either. Sixteen of its squares, a repeat of the scan each way, are asked at once
function layOut(land, sheet, wallNy) { const S = squares(land, sheet, wallNy); for (const [big, thin] of TRIES) { const l = laid(S, sheet, big, thin); if (l) return l; } throw new Error(`worldwalls: the steep faces of the sheet at ${sheet.x0}, ${sheet.z0} do not fit on its lower half`); }
function laid(S, sheet, big, thin) {
  const W = Math.floor(sheet.wide / UNIT), H = Math.floor(sheet.deep / UNIT), room = new Uint16Array(W * H), owner = new Int32Array(W * H * FIT * FIT).fill(-1), hints = new Map(), all = []; let used = 0, cuts = 0;
  const larger = (a, b) => b.size - a.size || a.way - b.way || a.squares[0] - b.squares[0], line = pieces(S).map(shaped).sort(larger);
  const queue = (two, at) => { for (const q of two) { let lo = at + 1, hi = line.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (larger(line[mid], q) <= 0) lo = mid + 1; else hi = mid; } line.splice(lo, 0, q); } };
  const spotFor = (p, keys, bits, from) => { const n = keys.length; for (let y = Math.floor(from / W), x = from % W; y + p.h <= H; y++, x = 0) for (const end = W - p.w; x <= end; x++) { const o = y * W + x; let k = 0; while (k < n && !(room[o + keys[k]] & bits[k])) k++; if (k === n) return o; } return -1; };
  for (let at = 0; at < line.length; at++) { const p = line[at], m = new Map(), n0 = p.size; line[at] = null; if (n0 > big && n0 < thin * p.w * p.h * FIT * FIT) { const two = halved(p, S); if (two) { cuts++; queue(two, at); continue; } } for (let i = 0; i < n0; i++) { const key = (p.r[i] >> 2) * W + (p.c[i] >> 2); m.set(key, (m.get(key) || 0) | (1 << ((p.r[i] & 3) * 4 + (p.c[i] & 3)))); }
    // (asked in an order that jumps about in it, so that a spot that is taken is soon known)
    const list = [...m], n = list.length, keys = new Int32Array(n), bits = new Uint16Array(n); let step = Math.max(1, Math.round(n * 0.618)); const gcd = (a, b) => (b ? gcd(b, a % b) : a); while (gcd(step, n) !== 1) step++; for (let k = 0; k < n; k++) [keys[k], bits[k]] = list[(k * step) % n];
    const like = `${Math.min(p.w, 12)},${Math.min(p.h, 12)},${Math.floor(Math.log2(n0) * 2)}`, from = hints.get(like) || 0; let spot = spotFor(p, keys, bits, from); if (spot < 0 && from) spot = spotFor(p, keys, bits, 0);
    if (spot < 0) { const two = halved(p, S); if (!two) return null; cuts++; queue(two, at); continue; }
    hints.set(like, spot); const x = spot % W, y = Math.floor(spot / W), id = all.length; for (let i = 0; i < n0; i++) { const c = x * FIT + p.c[i], r = y * FIT + p.r[i]; owner[r * W * FIT + c] = id; for (let b = r - FREE; b <= r + FREE; b++) for (let a = c - FREE; a <= c + FREE; a++) room[(b >> 2) * W + (a >> 2)] |= 1 << ((b & 3) * 4 + (a & 3)); } used += n0;
    all.push({ id, way: p.way, squares: p.squares, du: x * UNIT - p.c0 * BIT, dv: y * UNIT - p.r0 * BIT }); }
  const own = WAYS.map(() => new Map()); for (const p of all) for (const q of p.squares) own[p.way].set(q, p);

  // how much of a face lies on its piece's own dots: asked at its corners' and its sides' middles, drawn in a little
  const share = (p, way, F) => { const [alongZ, back] = WAYS[way], m = [0, 1, 2].map((v) => (F[0][v] + F[1][v] + F[2][v]) / 3); let on = 0; const ask = [m, ...F, ...[[0, 1], [1, 2], [2, 0]].map(([i, j]) => F[i].map((v, c) => (v + F[j][c]) / 2))];
    for (const q of ask) { const [x, y, z] = q.map((v, c) => v + (m[c] - v) * 0.02), w = alongZ ? z : x, c = Math.floor(((back ? -w : w) + p.du) / BIT), r = Math.floor((y + p.dv) / BIT); if (c >= 0 && c < W * FIT && r >= 0 && r < H * FIT && owner[r * W * FIT + c] === p.id) on++; } return on / ask.length; };
  const told = (p) => { const [alongZ, back] = WAYS[p.way]; return p.told || (p.told = { id: p.id, alongZ, back, du: p.du, dv: p.dv }); };
  function place(n, a, b, c) {
    const i = Math.floor(((a[0] + b[0] + c[0]) / 3 - sheet.x0) / CELL), j = Math.floor(((a[2] + b[2] + c[2]) / 3 - sheet.z0) / CELL), way = wayOf(n), F = [a, b, c], here = own[way].get(j * S.cols + i); if (here && share(here, way, F) === 1) return told(here);
    // a coarse copy's face: the piece near by that has the most of it, and where there is none the way it looks, one the other way it leans
    let best = null, most = 0; const lean = Math.min(Math.abs(n[0]), Math.abs(n[2])) / Math.max(Math.abs(n[0]), Math.abs(n[2])); for (const v of [way, ...(lean > LEAN ? [way < 2 ? (n[2] < 0 ? 3 : 2) : n[0] > 0 ? 1 : 0] : [])]) { if (v !== way && most > 0) break; const asked = new Set(); for (let ring = 0; ring <= NEAR; ring++) for (let q = -ring; q <= ring; q++) for (let s = -ring; s <= ring; s++) { if (Math.max(Math.abs(q), Math.abs(s)) !== ring || i + s < 0 || i + s >= S.cols) continue; const p = own[v].get((j + q) * S.cols + i + s); if (!p || asked.has(p)) continue; asked.add(p); const on = share(p, v, F); if (on > most + 1e-9) { most = on; best = p; } } }
    return best && told(best);
  }
  return { count: all.length, cuts, used: used / owner.length, place };
}

module.exports = { wallsOf, halves, UNIT };
