// worldcut.js: A TILE OF THE LAND WITH THE FEWEST POINTS FOR THE SAME SHAPE. It begins with the points its edges need and puts in, one after another, the point of the land that lies farthest from what there is, until
// every point is within the bound. The triangles between them are the roundest there are (Delaunay). Right triangles halved needed two to five times as many for the same bound: a point kept on one ridge kept
// a whole fan of others round it, up to the tile's edge.
//
//   freeCut(g, bound)      -> { index: Uint16Array, edges: [z0, z1, x0, x1] }     index: the tile's triangles, seen from above the way land.js winds them; edges: the numbers of the points kept along each edge, in order
//     g      { T, step, h, nx, nz, sky, road, yard }     T squares a side, `step` m each; at every point its height, its normal's level parts, how much of the sky it sees (0 to 1); road, yard: Uint8Array or null, the points that lie under one
//     bound  { off, road, level, sky }                   m; m; m; share: see overOf
//   overOf(g, bound, index) -> { shape, turn, sky, road, yard, at }     how far those triangles lie from the land at the worst point of all, each as a share of what it may be: over 1 is too far. For checks: the cut holds itself to the same
//
// WHAT A TRIANGLE MAY NOT DO, at any point of the land under it and wherever a side of it crosses a line between two of them (a side that runs askew over a cliff's edge would cut it off there, and no point of the land would tell):   shape   lie farther from the land than `off`, square to its face     turn   differ from the way the land looks there by more than TURN x off over its longest side
// (what a slope is lit by, so that a wide face may turn less than a small one. At 5 the level tops of the mesas looked crumpled from afar; at this the light is nowhere farther off than the halved squares had it)     sky   differ from the soft dark there by more than `sky`     road, yard   lie higher or lower than `road` or `level` where one lies on it
// THE EDGES are cut first, each by its own points alone, so two tiles of one size that meet keep the same ones and close without a gap. Tiles of two sizes, and two copies, have their skirts for that.
'use strict';
const { halves } = require('./worldwalls.js');
const TURN = 2.5, ways = new Map();

// which way the land's walls are painted across each square (worldwalls.js halves): where both ways are as good, a crease drawn the other way would show a face the painter never saw
function wayAcross(T) {
  if (ways.has(T)) return ways.get(T); const V = T + 1, out = new Uint8Array(T * T), I = halves(T);
  for (let k = 0; k < I.length; k += 3) { const x = [0, 1, 2].map((q) => I[k + q] % V), y = [0, 1, 2].map((q) => Math.floor(I[k + q] / V)), i = Math.min(...x), j = Math.min(...y), has = (a, b) => [0, 1, 2].some((q) => x[q] === i + a && y[q] === j + b); out[j * T + i] = has(0, 0) && has(1, 1) ? 1 : 0; }   // 1: from the corner nearest 0, 0 to the one across
  ways.set(T, out); return out;
}

// calls each(point, shape, turn, sky, higher) for every point of the land in a triangle, its own corners left out. turn: in metres, as `off` is
function under({ T, step, h, nx, nz, sky }, a, b, c, each) {
  const V = T + 1, ax = a % V, ay = (a / V) | 0, bx = b % V, by = (b / V) | 0, cx = c % V, cy = (c / V) | 0, d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (!d) return;
  const gx = ((h[b] - h[a]) * (cy - ay) - (h[c] - h[a]) * (by - ay)) / d / step, gz = ((h[c] - h[a]) * (bx - ax) - (h[b] - h[a]) * (cx - ax)) / d / step, flat = 1 / Math.hypot(1, gx, gz), long = Math.max(Math.hypot(ax - bx, ay - by), Math.hypot(bx - cx, by - cy), Math.hypot(cx - ax, cy - ay)) * step / TURN;
  const y0 = Math.min(ay, by, cy), y1 = Math.max(ay, by, cy), x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const v = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / d, w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / d, u = 1 - v - w; if (u < -1e-9 || v < -1e-9 || w < -1e-9) continue; const p = y * V + x; if (p === a || p === b || p === c) continue;
    const up = u * h[a] + v * h[b] + w * h[c] - h[p]; each(p, Math.abs(up) * flat, Math.hypot(u * nx[a] + v * nx[b] + w * nx[c] - nx[p], u * nz[a] + v * nz[b] + w * nz[c] - nz[p]) * long, Math.abs(u * sky[a] + v * sky[b] + w * sky[c] - sky[p]), Math.abs(up)); }
}

// calls each(p, q, off, up) for every line between two neighbouring points of the land that the side a - b crosses: how far apart the two lie there, square to that line, and straight up. All is
// straight from one such line to the next, so nowhere is a side farther off than at one of these
function* crossings({ T, h, step }, way, a, b) {
  const V = T + 1, ax = a % V, ay = (a / V) | 0, dx = b % V - ax, dy = ((b / V) | 0) - ay, dh = h[b] - h[a], at = (t, p, q, s, long) => { const land = h[p] + (h[q] - h[p]) * s, up = Math.abs(h[a] + dh * t - land); return [p, q, up * long / Math.hypot(long, h[q] - h[p]), up]; }, span = (from, d) => (d > 0 ? [from + 1, from + d - 1] : [from + d + 1, from - 1]);
  if (dx) for (let [x, end] = span(ax, dx); x <= end; x++) { const t = (x - ax) / dx, y = ay + dy * t, j = Math.floor(y + 1e-9), s = y - j; if (s > 1e-9) yield at(t, j * V + x, (j + 1) * V + x, s, step); }
  if (dy) for (let [y, end] = span(ay, dy); y <= end; y++) { const t = (y - ay) / dy, x = ax + dx * t, i = Math.floor(x + 1e-9), s = x - i; if (s > 1e-9) yield at(t, y * V + i, y * V + i + 1, s, step); }
  for (const w of [1, 0]) { const from = w ? ax - ay : ax + ay, d = w ? dx - dy : dx + dy; if (!d) continue; for (let [k, end] = span(from, d); k <= end; k++) { const t = (k - from) / d, x = ax + dx * t, y = ay + dy * t, i = Math.floor(x + 1e-9), j = Math.floor(y + 1e-9), s = x - i; if (s < 1e-9 || way[j * T + i] !== w) continue; yield w ? at(t, j * V + i, (j + 1) * V + i + 1, s, step * Math.SQRT2) : at(t, (j + 1) * V + i, j * V + i + 1, s, step * Math.SQRT2); } }
}

// the points one edge needs, by themselves: q -> the point's number, for q 0 to T
function edgeCut({ T, step, h, nx, nz, sky, road, yard }, bound, at) {
  const kept = [0, T], open = [[0, T]];
  while (open.length) { const [i, j] = open.pop(), a = at(i), b = at(j), long = (j - i) * step / TURN; let worst = 1, where = -1;
    for (let q = i + 1; q < j; q++) { const p = at(q), t = (q - i) / (j - i), s = 1 - t, up = Math.abs(s * h[a] + t * h[b] - h[p]), e = Math.max(up / bound.off, Math.hypot(s * nx[a] + t * nx[b] - nx[p], s * nz[a] + t * nz[b] - nz[p]) * long / bound.off, Math.abs(s * sky[a] + t * sky[b] - sky[p]) / bound.sky, road && road[p] ? up / bound.road : 0, yard && yard[p] ? up / bound.level : 0); if (e > worst) { worst = e; where = q; } }
    if (where >= 0) { kept.push(where); open.push([i, where], [where, j]); } }
  return kept.sort((a, b) => a - b).map(at);
}

const edgesOf = (T) => { const V = T + 1; return [(q) => q, (q) => T * V + q, (q) => q * V, (q) => q * V + T]; };
function freeCut(g, bound) {
  const { T, road, yard } = g, V = T + 1, edges = edgesOf(T).map((at) => edgeCut(g, bound, at));
  const X = (p) => p % V, Y = (p) => (p / V) | 0, way = wayAcross(T), kept = new Uint8Array(V * V);
  // the triangles: P their corners, N the triangle across the side from each corner to the next (-1: the tile ends there), worst and where: their worst point; and all of them in a heap, the worst on top
  const P = [], N = [], worst = [], where = [], heap = [], spot = []; let count = 0;
  const swap = (i, j) => { const a = heap[i], b = heap[j]; heap[i] = b; heap[j] = a; spot[b] = i; spot[a] = j; };
  const settle = (k) => { let i = spot[k]; while (i > 0) { const p = (i - 1) >> 1; if (worst[heap[p]] >= worst[heap[i]]) break; swap(i, p); i = p; } for (;;) { const l = 2 * i + 1; let m = i; if (l < heap.length && worst[heap[l]] > worst[heap[m]]) m = l; if (l + 1 < heap.length && worst[heap[l + 1]] > worst[heap[m]]) m = l + 1; if (m === i) return; swap(i, m); i = m; } };
  const put = (k, a, b, c, ab, bc, ca) => { const o = 3 * k; P[o] = a; P[o + 1] = b; P[o + 2] = c; N[o] = ab; N[o + 1] = bc; N[o + 2] = ca; };
  const relink = (k, was, is) => { if (k >= 0) for (let q = 3 * k; q < 3 * k + 3; q++) if (N[q] === was) { N[q] = is; return; } };
  // the worst point of a triangle: what overOf asks one by one, here in one go, for it is asked some hundred thousand times a tile. A side's own lines are walked only where it is more than one step of the land (across a single square it can lie the wrong way too)
  const { h, nx, nz, sky, step } = g, perOff = 1 / bound.off, perSky = 1 / bound.sky, perRoad = 1 / bound.road, perYard = 1 / bound.level; let most = 0, spotted = -1;
  const line = (p, q, t, s, ha, dh, long) => { const rise = h[q] - h[p], up = Math.abs(ha + dh * t - h[p] - rise * s); let e = up * perOff * long / Math.sqrt(long * long + rise * rise); if (road && (road[p] || road[q])) e = Math.max(e, up * perRoad); if (yard && (yard[p] || yard[q])) e = Math.max(e, up * perYard); if (e > most) { const o = !kept[p] ? p : !kept[q] ? q : -1; if (o >= 0) { most = e; spotted = o; } } };
  function side(a, b) {
    const ax = a % V, ay = (a / V) | 0, dx = b % V - ax, dy = ((b / V) | 0) - ay; if (Math.abs(dx) + Math.abs(dy) < 2) return; const ha = h[a], dh = h[b] - ha;
    if (dx) for (let x = dx > 0 ? ax + 1 : ax + dx + 1, end = dx > 0 ? ax + dx : ax; x < end; x++) { const t = (x - ax) / dx, y = ay + dy * t, j = Math.floor(y + 1e-9), f = y - j; if (f > 1e-9) line(j * V + x, (j + 1) * V + x, t, f, ha, dh, step); }
    if (dy) for (let y = dy > 0 ? ay + 1 : ay + dy + 1, end = dy > 0 ? ay + dy : ay; y < end; y++) { const t = (y - ay) / dy, x = ax + dx * t, i = Math.floor(x + 1e-9), f = x - i; if (f > 1e-9) line(y * V + i, y * V + i + 1, t, f, ha, dh, step); }
    for (let w = 0; w < 2; w++) { const from = w ? ax - ay : ax + ay, d = w ? dx - dy : dx + dy; if (d) for (let k = d > 0 ? from + 1 : from + d + 1, end = d > 0 ? from + d : from; k < end; k++) { const t = (k - from) / d, x = ax + dx * t, y = ay + dy * t, i = Math.floor(x + 1e-9), j = Math.floor(y + 1e-9), f = x - i; if (f < 1e-9 || way[j * T + i] !== w) continue; if (w) line(j * V + i, (j + 1) * V + i + 1, t, f, ha, dh, step * Math.SQRT2); else line((j + 1) * V + i, j * V + i + 1, t, f, ha, dh, step * Math.SQRT2); } }
  }
  function measure(k) {
    const a = P[3 * k], b = P[3 * k + 1], c = P[3 * k + 2], ax = a % V, ay = (a / V) | 0, bx = b % V - ax, by = ((b / V) | 0) - ay, cx = c % V - ax, cy = ((c / V) | 0) - ay, d = bx * cy - cx * by; most = 0; spotted = -1;
    if (d) { const lay = (A) => { const e = A[b] - A[a], f = A[c] - A[a]; return [(e * cy - f * by) / d, (f * bx - e * cx) / d]; }, [hx, hy] = lay(h), [px, py] = lay(nx), [qx, qy] = lay(nz), [sx, sy] = lay(sky), flat = perOff / Math.sqrt(1 + (hx * hx + hy * hy) / step / step), far = Math.max(bx * bx + by * by, cx * cx + cy * cy, (bx - cx) ** 2 + (by - cy) ** 2) * (step / TURN * perOff) ** 2;
      for (let y = Math.min(0, by, cy), y1 = Math.max(0, by, cy); y <= y1; y++) { let lo = Infinity, hi = -Infinity; const cut = (x0, y0, x1, y1) => { if (y0 === y1) { if (y === y0) { lo = Math.min(lo, x0, x1); hi = Math.max(hi, x0, x1); } return; } if (y < Math.min(y0, y1) || y > Math.max(y0, y1)) return; const x = x0 + (y - y0) * (x1 - x0) / (y1 - y0); if (x < lo) lo = x; if (x > hi) hi = x; }; cut(0, 0, bx, by); cut(bx, by, cx, cy); cut(cx, cy, 0, 0);
        for (let x = Math.ceil(lo - 1e-9), x1 = Math.floor(hi + 1e-9); x <= x1; x++) { const p = (ay + y) * V + ax + x; if (p === a || p === b || p === c) continue; const rim = ax + x === 0 || ax + x === T || ay + y === 0 || ay + y === T, up = Math.abs(h[a] + hx * x + hy * y - h[p]); let e = Math.max(up * flat, Math.abs(sky[a] + sx * x + sy * y - sky[p]) * perSky); if (road && road[p]) e = Math.max(e, up * perRoad); if (yard && yard[p]) e = Math.max(e, up * perYard); const u = nx[a] + px * x + py * y - nx[p], w = nz[a] + qx * x + qy * y - nz[p], turn = (u * u + w * w) * far; if (!rim && turn > e * e) e = Math.sqrt(turn); if (e > most) { most = e; spotted = p; } } }
      side(a, b); side(b, c); side(c, a); }
    worst[k] = most; where[k] = spotted; if (spot[k] === undefined) { spot[k] = heap.length; heap.push(k); } settle(k);
  }
  const cross = (a, b, c) => (X(b) - X(a)) * (Y(c) - Y(a)) - (X(c) - X(a)) * (Y(b) - Y(a)), within = (a, b, c, d) => { const x = X(d), y = Y(d), A = X(a) - x, B = Y(a) - y, C = X(b) - x, D = Y(b) - y, E = X(c) - x, F = Y(c) - y; return (A * A + B * B) * (C * F - E * D) - (C * C + D * D) * (A * F - E * B) + (E * E + F * F) * (A * D - C * B); };
  put(0, 0, T * V, T * V + T, -1, -1, 1); put(1, 0, T * V + T, T, 0, -1, -1); count = 2; for (const p of [0, T, T * V, T * V + T]) kept[p] = 1; const turned = Math.sign(cross(0, T * V, T * V + T)), dirty = new Set();
  // after a point went in: where the triangle across a side is less round with it than without, the side is laid the other way
  function round(from, p) { const open = [from]; while (open.length) { const x = open.pop(); let q = 0; while (q < 3 && P[3 * x + q] !== p) q++; if (q === 3) continue; const e = (q + 1) % 3, y = N[3 * x + e]; if (y < 0) continue; const a = P[3 * x + e], b = P[3 * x + (e + 1) % 3]; let r = 0; while (N[3 * y + r] !== x) r++; const d = P[3 * y + (r + 2) % 3]; if (within(p, a, b, d) * turned <= 0) continue;
    const pa = N[3 * x + q], bp = N[3 * x + (q + 2) % 3], ad = N[3 * y + (r + 1) % 3], db = N[3 * y + (r + 2) % 3]; put(x, p, a, d, pa, ad, y); put(y, p, d, b, x, db, bp); relink(ad, y, x); relink(bp, x, y); dirty.add(x).add(y); open.push(x, y); } }
  // the triangle a point lies in, or on the side of: from one near by, over each side it lies beyond
  const holding = (k, p) => { for (;;) { let q = 0; while (q < 3 && (N[3 * k + q] < 0 || cross(P[3 * k + q], P[3 * k + (q + 1) % 3], p) * turned >= 0)) q++; if (q === 3) return k; k = N[3 * k + q]; } };
  function add(asked, p, look = true) {
    const k = holding(asked, p); kept[p] = 1; const o = 3 * k, c = [P[o], P[o + 1], P[o + 2]], n = [N[o], N[o + 1], N[o + 2]], on = [0, 1, 2].findIndex((q) => cross(c[q], c[(q + 1) % 3], p) === 0), all = [k]; dirty.clear();
    if (on < 0) { const y = count++, z = count++; put(k, c[0], c[1], p, n[0], y, z); put(y, c[1], c[2], p, n[1], z, k); put(z, c[2], c[0], p, n[2], k, y); relink(n[1], k, y); relink(n[2], k, z); all.push(y, z); }
    else { const u = c[on], v = c[(on + 1) % 3], w = c[(on + 2) % 3], far = n[on], vw = n[(on + 1) % 3], wu = n[(on + 2) % 3], y = count++; all.push(y);
      if (far < 0) { put(k, u, p, w, -1, y, wu); put(y, p, v, w, -1, vw, k); } else { let r = 0; while (N[3 * far + r] !== k) r++; const d = P[3 * far + (r + 2) % 3], ud = N[3 * far + (r + 1) % 3], dv = N[3 * far + (r + 2) % 3], z = count++; put(k, u, p, w, far, y, wu); put(y, p, v, w, z, vw, k); put(far, p, u, d, k, ud, z); put(z, v, p, d, y, far, dv); relink(dv, far, z); all.push(far, z); }
      relink(vw, k, y); }
    for (const q of all) dirty.add(q); for (const q of all) round(q, p); if (!look) return; dirty.add(asked); for (const q of dirty) measure(q);
  }
  // what the edges need goes in before all else, along each edge in turn, and is not weighed till all of it is there. Any other point on an edge was found not to be needed, till a side that crosses a line from it asks for it: then the edge is weighed again beside it, all but its light, which edgeCut has seen to
  for (const l of edges) for (const p of l) if (!kept[p]) add(count - 1, p, false); for (let k = 0; k < count; k++) measure(k);
  while (worst[heap[0]] > 1) { const k = heap[0]; if (kept[where[k]]) measure(k); else add(k, where[k]); }   // (a side's point may have gone in since, by way of another triangle: then it looks again)
  const index = Uint16Array.from({ length: 3 * count }, (_, i) => P[i]); across(index, T); return { index, edges: edgesOf(T).map((at) => Array.from({ length: V }, (_, q) => at(q)).filter((p) => kept[p])) };
}

// two triangles that make up one square of the land: across it the way it is painted
function across(I, T) {
  const V = T + 1, way = wayAcross(T), half = new Map();
  for (let k = 0; k < I.length; k += 3) { const x = [I[k] % V, I[k + 1] % V, I[k + 2] % V], y = [I[k], I[k + 1], I[k + 2]].map((p) => Math.floor(p / V)), i = Math.min(...x), j = Math.min(...y); if (Math.max(...x) - i !== 1 || Math.max(...y) - j !== 1) continue; const s = j * T + i; if (!half.has(s)) { half.set(s, k); continue; }
    const a = j * V + i, b = a + 1, c = a + V, d = c + 1, two = way[s] ? [a, c, d, a, d, b] : [a, c, b, b, c, d]; I.set(two.slice(0, 3), half.get(s)); I.set(two.slice(3), k); }
}

function overOf(g, bound, index) {
  const way = wayAcross(g.T), out = { shape: 0, turn: 0, sky: 0, road: 0, yard: 0, at: {} }, say = (k, v, p) => { if (v > out[k]) { out[k] = v; out.at[k] = p; } }, V = g.T + 1;
  for (let i = 0; i < index.length; i += 3) { if (index[i] >= V * V || index[i + 1] >= V * V || index[i + 2] >= V * V) continue; under(g, index[i], index[i + 1], index[i + 2], (p, shape, turn, sky, up) => { say('shape', shape / bound.off, p); say('turn', turn / bound.off, p); say('sky', sky / bound.sky, p); if (g.road && g.road[p]) say('road', up / bound.road, p); if (g.yard && g.yard[p]) say('yard', up / bound.level, p); });
    for (let q = 0; q < 3; q++) for (const [p, r, off, up] of crossings(g, way, index[i + q], index[i + (q + 1) % 3])) { say('shape', off / bound.off, p); if (g.road && (g.road[p] || g.road[r])) say('road', up / bound.road, p); if (g.yard && (g.yard[p] || g.yard[r])) say('yard', up / bound.level, p); } }
  return out;
}

module.exports = { freeCut, overOf };
