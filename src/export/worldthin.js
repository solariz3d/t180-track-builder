// worldthin.js: WHAT A CAR HITS, THE SAME SURFACE WITH FEWER TRIANGLES. Nobody sees it, so nothing of it is there for the eye: a corner may go wherever the surface without it lies as it lay.
//
//   thinned(kinds, { bounds, said })   kinds: [[kind, [piece]], ...] of one thing, floors and walls (a kind that begins 1WALL is wall) -> the same, each piece with fewer triangles, and with no normals or pictures of its own. Every
//                                      corner left stands where it stood: none is moved and none is new. said: an object that is told { before, after }: triangles
//   BOUNDS                             how far the surface may come to lie from where it was, m, and how much a face may turn: see there
//
// How: one corner after the other is drawn into a neighbour of its own, if every corner that ever stood there still lies within the bound of the faces that take its place (each that is gone is kept with the
// face nearest to it, and asked again every time), if no face turns further than it may from how it FIRST lay, and if nothing is torn: an open edge, and an edge where a floor meets a wall, stays that line
// within EDGE. Floors and walls are thinned as one shape, so no gap opens between them. Then what is stuck to something larger, within the bound all over (a bolt, a trim), goes, and what is smaller than the bound every way.
'use strict';
// road   a floor a wheel can run over: 1 mm, and one part in 600 of slope. At 100 m/s, about the fastest these cars go, a slope that changes by so much sends a wheel up at 0.17 m/s, as a drop of 1.5 mm does: both are less than a tyre gives
// top    a floor shorter than `small` both ways, about what a wheel is high: a post's top, a stone's; a slab of paving is larger and is road.   wall: what is run into.   edge: how straight a road's open edge, or its rim at a wall, must be for a corner in it to go
// turn   the cosine of how far a wall's or a top's face may turn.   rubber, stiff: wall and turn for stacked tyres: a tyre gives more than that under a car, and stays as round as it was
// speck  what is shorter than this every way is not hit at all: twice the wall's bound
const BOUNDS = { road: 0.001, slope: 1 / 600, top: 0.02, wall: 0.03, turn: 0.5, edge: 0.0002, small: 0.7, rubber: 0.08, stiff: 0.955, speck: 0.06 }, TYRES = /tyrepack/, NONE = -1, FULL = 8000, UP = 0.7;   // UP: how level a face must be to be a floor, as worldwrite.js has it

function thinned(kinds, { bounds = {}, said = null } = {}) {
  const B = { ...BOUNDS, ...bounds }, list = kinds.flatMap(([kind, l], k) => l.map((p) => ({ p, k, wall: /^1WALL/.test(kind), rubber: TYRES.test(p.what || '') }))); let nT = 0, nV = 0; for (const { p } of list) { nT += p.indices.length / 3; nV += p.indices.length; }
  if (!nT) return kinds;
  // corners at one place are one
  const V = new Uint32Array(3 * nT), of = new Uint32Array(nT), sort = new Uint8Array(nT), wall = new Uint8Array(nT), rubber = new Uint8Array(nT), size = 2 ** Math.ceil(Math.log2(Math.max(4, 1.5 * nV))), head = new Int32Array(size).fill(-1), X = new Float32Array(3 * (nV + 3 * nT) + 3), bits = new Int32Array(X.buffer), chain = new Int32Array(nV); let n = 0, t = 0;
  list.forEach(({ p, k: kind, wall: w, rubber: soft }, q) => { const P = p.positions, own = new Int32Array(P.length / 3).fill(-1);
    for (let i = 0; i < p.indices.length; i += 3, t++) { of[t] = q; sort[t] = kind; wall[t] = w ? 1 : 0; rubber[t] = soft ? 1 : 0; for (let c = 0; c < 3; c++) { const a = p.indices[i + c]; let id = own[a]; if (id < 0) { X[3 * n] = P[3 * a] + 0; X[3 * n + 1] = P[3 * a + 1] + 0; X[3 * n + 2] = P[3 * a + 2] + 0; const o = 3 * n; let h = Math.imul(bits[o], 73856093) ^ Math.imul(bits[o + 1], 19349663) ^ Math.imul(bits[o + 2], 83492791); h = Math.imul(h ^ (h >>> 15), 0x9e3779b1); h = (h ^ (h >>> 13)) & (size - 1); let e = head[h]; while (e >= 0 && (bits[3 * e] !== bits[o] || bits[3 * e + 1] !== bits[o + 1] || bits[3 * e + 2] !== bits[o + 2])) e = chain[e]; if (e < 0) { e = n; chain[n] = head[h]; head[h] = n; n++; } own[a] = id = e; } V[3 * t + c] = id; } } });
  // round each corner its triangles, as a chain of their corners
  const first = new Int32Array(n).fill(-1), next = new Int32Array(3 * nT).fill(-1), dead = new Uint8Array(nT); let left = nT;
  for (let q = 0; q < nT; q++) { const o = 3 * q, a = V[o], b = V[o + 1], c = V[o + 2]; if (a === b || b === c || a === c) { dead[q] = 1; left--; continue; } for (let k = 0; k < 3; k++) { next[o + k] = first[V[o + k]]; first[V[o + k]] = o + k; } }
  const N = new Float32Array(3 * nT), nor = [0, 0, 0], cross = (a, b, c) => { const ax = X[3 * a], ay = X[3 * a + 1], az = X[3 * a + 2], ux = X[3 * b] - ax, uy = X[3 * b + 1] - ay, uz = X[3 * b + 2] - az, vx = X[3 * c] - ax, vy = X[3 * c + 1] - ay, vz = X[3 * c + 2] - az; const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z); if (l > 0) { nor[0] = x / l; nor[1] = y / l; nor[2] = z / l; } return l; };
  for (let q = 0; q < nT; q++) if (!dead[q]) { cross(V[3 * q], V[3 * q + 1], V[3 * q + 2]); N[3 * q] = nor[0]; N[3 * q + 1] = nor[1]; N[3 * q + 2] = nor[2]; }
  // a floor too small to be driven: floors that hang together, and how long they are
  const top = new Uint8Array(nT); { const up = new Int32Array(n), root = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; }; for (let i = 0; i < n; i++) up[i] = i; for (let q = 0; q < nT; q++) if (!dead[q] && !wall[q]) { const r = root(V[3 * q]); up[root(V[3 * q + 1])] = r; up[root(V[3 * q + 2])] = root(r); }
    const lo = new Float32Array(2 * n).fill(Infinity), hi = new Float32Array(2 * n).fill(-Infinity); for (let q = 0; q < nT; q++) if (!dead[q] && !wall[q]) for (let c = 0; c < 3; c++) { const v = V[3 * q + c], r = root(v); for (let k = 0; k < 2; k++) { const x = X[3 * v + 2 * k]; if (x < lo[2 * r + k]) lo[2 * r + k] = x; if (x > hi[2 * r + k]) hi[2 * r + k] = x; } }
    for (let q = 0; q < nT; q++) if (!dead[q] && !wall[q]) { const r = root(V[3 * q]); top[q] = hi[2 * r] - lo[2 * r] < B.small && hi[2 * r + 1] - lo[2 * r + 1] < B.small ? 1 : 0; } }
  const road = (q) => !wall[q] && !top[q], far2 = (q) => { const d = road(q) ? B.road : rubber[q] ? B.rubber : wall[q] ? B.wall : B.top; return d * d; }, turnOf = Math.cos(Math.atan(B.slope)), least = (q) => (road(q) ? turnOf : rubber[q] ? B.stiff : B.turn);
  // the corners that are gone, each with the face nearest to it; edgy: it stood in an edge that has to stay
  // and of a road, from the start, the middle of every edge: between two corners that lie right a longer face can still pass over a dip
  let nX = n; const gone = new Int32Array(nT).fill(-1), after = new Int32Array(n + 3 * nT).fill(-1), edgy = new Uint8Array(n + 3 * nT); for (let q = 0; q < nT; q++) if (!dead[q] && road(q)) for (let c = 0; c < 3; c++) { const a = 3 * V[3 * q + c], b = 3 * V[3 * q + (c + 1) % 3]; if (a > b) continue; for (let k = 0; k < 3; k++) X[3 * nX + k] = (X[a + k] + X[b + k]) / 2; after[nX] = gone[q]; gone[q] = nX++; }
  const rim = new Uint8Array(n);
  const segment2 = (p, a, b) => { const ax = X[3 * a], ay = X[3 * a + 1], az = X[3 * a + 2], ux = X[3 * b] - ax, uy = X[3 * b + 1] - ay, uz = X[3 * b + 2] - az, wx = X[3 * p] - ax, wy = X[3 * p + 1] - ay, wz = X[3 * p + 2] - az, l = ux * ux + uy * uy + uz * uz; let s = l > 0 ? (wx * ux + wy * uy + wz * uz) / l : 0; s = s < 0 ? 0 : s > 1 ? 1 : s; const dx = wx - s * ux, dy = wy - s * uy, dz = wz - s * uz; return dx * dx + dy * dy + dz * dz; };
  const face2 = (p, a, b, c) => { const ax = X[3 * a], ay = X[3 * a + 1], az = X[3 * a + 2], ux = X[3 * b] - ax, uy = X[3 * b + 1] - ay, uz = X[3 * b + 2] - az, vx = X[3 * c] - ax, vy = X[3 * c + 1] - ay, vz = X[3 * c + 2] - az, wx = X[3 * p] - ax, wy = X[3 * p + 1] - ay, wz = X[3 * p + 2] - az;
    const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, wu = wx * ux + wy * uy + wz * uz, wv = wx * vx + wy * vy + wz * vz, d = uu * vv - uv * uv; if (d > 0) { const s = (wu * vv - wv * uv) / d, r = (wv * uu - wu * uv) / d; if (s >= 0 && r >= 0 && s + r <= 1) { const dx = wx - s * ux - r * vx, dy = wy - s * uy - r * vy, dz = wz - s * uz - r * vz; return dx * dx + dy * dy + dz * dz; } }
    return Math.min(segment2(p, a, b), segment2(p, b, c), segment2(p, c, a)); };
  // ---- a corner's ring: its triangles, its neighbours, and by how many triangles of either sort each is held ----
  const MOST = 48, ring = new Int32Array(MOST), rA = new Int32Array(MOST), rB = new Int32Array(MOST), near = new Int32Array(2 * MOST), held = new Int32Array(2 * MOST), firstOf = new Int32Array(2 * MOST), kindOf = new Uint8Array(2 * MOST), mark = new Int32Array(n); let nR = 0, nN = 0, stamp = 0;
  const look = (u) => { nR = 0; nN = 0; for (let h = first[u]; h >= 0; h = next[h]) { const q = (h / 3) | 0; if (nR === MOST) return false; const c = h - 3 * q, a = V[3 * q + (c + 1) % 3], b = V[3 * q + (c + 2) % 3]; ring[nR] = q; rA[nR] = a; rB[nR] = b; nR++;
      for (let e = 0; e < 2; e++) { const v = e ? b : a; let i = 0; while (i < nN && near[i] !== v) i++; if (i === nN) { near[i] = v; held[i] = 0; firstOf[i] = q; kindOf[i] = 0; nN++; } else if (sort[firstOf[i]] !== sort[q]) kindOf[i] = 1; held[i]++; } } return true; };
  // the face nearest to a corner that is gone, of those left when u has gone into v: u's own, and where an open edge is drawn in (all) v's as well, for of u's there may be none near. -> its share of the bound, squared; at: which
  let at = -1; const nearest = (p, v, all) => { let min = Infinity; at = -1; for (let r = 0; r < nR; r++) { if (rA[r] === v || rB[r] === v) continue; const d = face2(p, v, rA[r], rB[r]) / far2(ring[r]); if (d < min) { min = d; at = ring[r]; if (min < 1e-12) return min; } }
    if (all) for (let h = first[v]; h >= 0; h = next[h]) { const q = (h / 3) | 0; let own = false; for (let r = 0; r < nR; r++) if (ring[r] === q) { own = true; break; } if (own) continue; const d = face2(p, V[3 * q], V[3 * q + 1], V[3 * q + 2]) / far2(q); if (d < min) { min = d; at = q; } } return min; };
  const pts = new Int32Array(FULL + 1), to = new Int32Array(FULL + 1); let nP = 0, done = 0;
  // is u to go into v? -> how far off the worst of what stood there then lies, as a share of what it may; or Infinity
  const cost = (u, i, limit, a, b, e2, all) => { const v = near[i]; let worst = 0;
    if (a >= 0) { const o = near[a] === v ? near[b] : near[a]; if (segment2(u, o, v) > e2) return Infinity; for (let k = 0; k < nP; k++) if (edgy[pts[k]] && Math.min(segment2(pts[k], o, u), segment2(pts[k], u, v)) <= e2 && segment2(pts[k], o, v) > e2) return Infinity; }
    // nothing doubled: the two have no other neighbour in common than across the triangles that go
    stamp++; for (let h = first[v]; h >= 0; h = next[h]) { const q = (h / 3) | 0; for (let c = 0; c < 3; c++) mark[V[3 * q + c]] = stamp; } let both = 0; for (let k = 0; k < nN; k++) if (k !== i && mark[near[k]] === stamp) both++; if (both !== held[i]) return Infinity;
    let stay = 0; for (let r = 0; r < nR; r++) { if (rA[r] === v || rB[r] === v) continue; stay++; const q = ring[r]; if (!(cross(v, rA[r], rB[r]) > 1e-9) || nor[0] * N[3 * q] + nor[1] * N[3 * q + 1] + nor[2] * N[3 * q + 2] < least(q)) return Infinity; if (!wall[q] !== nor[1] > UP) return Infinity; }
    if (!stay && !all) return Infinity;
    for (let k = -1; k < nP; k++) { const min = nearest(k < 0 ? u : pts[k], v, all); if (min > limit) return Infinity; if (min > worst) worst = min; }
    return worst; };
  const into = (u, i, all) => { const v = near[i]; let k = 0; pts[nP] = u; for (; k <= nP; k++) { nearest(pts[k], v, all); to[k] = at; }
    for (let r = 0; r < nR; r++) gone[ring[r]] = -1; for (k = 0; k <= nP; k++) { after[pts[k]] = gone[to[k]]; gone[to[k]] = pts[k]; }
    // out of the chains of those that go
    for (let r = 0; r < nR; r++) { const q = ring[r]; if (rA[r] !== v && rB[r] !== v) continue; dead[q] = 1; left--; for (let c = 0; c < 3; c++) { const w = V[3 * q + c]; if (w === u) continue; let h = first[w], was = -1; while (h !== 3 * q + c) { was = h; h = next[h]; } if (was < 0) first[w] = next[h]; else next[was] = next[h]; } }
    let h = first[u]; while (h >= 0) { const then = next[h], q = (h / 3) | 0; if (!dead[q]) { V[h] = v; next[h] = first[v]; first[v] = h; } h = then; } first[u] = -1; done++; };
  for (let u = 0; u < n; u++) if (first[u] >= 0 && look(u)) for (let i = 0; i < nN; i++) if (held[i] === 1) { rim[u] = 1; break; }
  const again = new Uint8Array(n).fill(1);
  for (const share of [0.02, 0.2, 1]) { again.fill(1); for (let pass = 0; pass < 12; pass++) { const was = done; for (let u = 0; u < n; u++) { if (!again[u] || first[u] < 0) continue; again[u] = 0; if (!look(u)) continue;
        // edges that have to stay: open, or between two kinds. One through here is two of them; anything else is a corner of it
        let a = -1, b = -1, many = false, open = true; for (let i = 0; i < nN; i++) { if (held[i] > 2) { many = true; break; } if (held[i] === 1 || kindOf[i]) { if (kindOf[i]) open = false; if (a < 0) a = i; else if (b < 0) b = i; else { many = true; break; } } } if (many || (a >= 0 && b < 0)) continue;
        let e2 = Infinity; for (let r = 0; r < nR; r++) { const d = road(ring[r]) ? B.edge * B.edge : far2(ring[r]); if (d < e2) e2 = d; }
        nP = 0; for (let r = 0; r < nR && nP < FULL; r++) for (let p = gone[ring[r]]; p >= 0 && nP < FULL; p = after[p]) pts[nP++] = p; if (nP >= FULL) continue;
        open = open && a >= 0 && e2 > B.edge * B.edge;   // what is no road may draw its open edge in, as far as its bound lets it
        let best = -1, min = share * share; for (let i = 0; i < nN; i++) { const along = a < 0 || i === a || i === b; if (!along && (!open || rim[near[i]])) continue; const c = cost(u, i, min, along ? a : -1, b, share * share * e2, !along); if (c < min || (c === min && best < 0)) { min = c; best = i; } }
        if (best < 0) continue; if (a >= 0) { if (best === a || best === b) edgy[u] = 1; else rim[near[best]] = 1; } for (let i = 0; i < nN; i++) again[near[i]] = 1; into(u, best, a >= 0 && best !== a && best !== b); } if (done - was < 0.002 * n) break; } }
  loose();
  // ---- what hangs together and is no road: gone if it is a speck, or if all of it lies within its bound of something larger that stays ----
  function loose() {
    const up = new Int32Array(n), root = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; }; for (let i = 0; i < n; i++) up[i] = i; for (let q = 0; q < nT; q++) if (!dead[q]) { const r = root(V[3 * q]); up[root(V[3 * q + 1])] = r; up[root(V[3 * q + 2])] = r; }
    const lo = new Float32Array(3 * n).fill(Infinity), hi = new Float32Array(3 * n).fill(-Infinity), driven = new Uint8Array(n), tail = new Int32Array(n).fill(NONE), prev = new Int32Array(nT).fill(NONE), bodies = [];
    for (let q = 0; q < nT; q++) if (!dead[q]) { const r = root(V[3 * q]); if (tail[r] < 0) bodies.push(r); prev[q] = tail[r]; tail[r] = q; if (road(q)) driven[r] = 1; for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) { const x = X[3 * V[3 * q + c] + k]; if (x < lo[3 * r + k]) lo[3 * r + k] = x; if (x > hi[3 * r + k]) hi[3 * r + k] = x; } }
    const long = (r) => Math.max(hi[3 * r] - lo[3 * r], hi[3 * r + 1] - lo[3 * r + 1], hi[3 * r + 2] - lo[3 * r + 2]), drop = (r) => { for (let q = tail[r]; q >= 0; q = prev[q]) { dead[q] = 1; left--; } };
    const size = new Float32Array(n), ask = (r) => !driven[r] && size[r] < B.small; let list = []; for (const r of bodies) { size[r] = long(r); if (!driven[r] && size[r] < B.speck) { drop(r); if (said && said.told) said.told('speck', r, lo, hi); } else list.push(r); } list = Int32Array.from(list).sort((a, b) => size[b] - size[a] || a - b);
    // the faces that stay, by squares, but only the squares where one of those that are asked has a corner or a middle
    const CELL = 0.25, MASK = 2 ** 22 - 1, wide = Math.max(B.wall, B.top, B.rubber), wanted = new Uint8Array(MASK + 1), about = new Uint8Array(MASK + 1), head = new Int32Array(MASK + 1).fill(NONE); let nodes = new Int32Array(2 ** 20), nN = 0; const cellOf = (x) => Math.floor(x / CELL), slot = (i, j, k) => { let h = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791); h = Math.imul(h ^ (h >>> 15), 0x9e3779b1); return (h ^ (h >>> 13)) & MASK; };
    const spots = function* (r) { for (let q = tail[r]; q >= 0; q = prev[q]) { const [a, b, c] = [3 * V[3 * q], 3 * V[3 * q + 1], 3 * V[3 * q + 2]]; yield [X[a], X[a + 1], X[a + 2], q]; yield [X[b], X[b + 1], X[b + 2], q]; yield [X[c], X[c + 1], X[c + 2], q]; yield [(X[a] + X[b] + X[c]) / 3, (X[a + 1] + X[b + 1] + X[c + 1]) / 3, (X[a + 2] + X[b + 2] + X[c + 2]) / 3, q]; } };
    for (const r of list) if (ask(r)) for (const [x, y, z] of spots(r)) { const i = cellOf(x), j = cellOf(y), k = cellOf(z); wanted[slot(i, j, k)] = 1; about[slot(i >> 4, j >> 4, k >> 4)] = 1; }
    // (about: the same in squares sixteen times as wide, so that a large face is not cut up where nobody asks)
    const any = (l, h) => { const a = l.map((v) => v >> 4), b = h.map((v) => v >> 4); if ((b[0] - a[0] + 1) * (b[1] - a[1] + 1) * (b[2] - a[2] + 1) > 64) return true; for (let i = a[0]; i <= b[0]; i++) for (let j = a[1]; j <= b[1]; j++) for (let k = a[2]; k <= b[2]; k++) if (about[slot(i, j, k)]) return true; return false; };
    const put = (q, a, b, c) => { const l = [0, 1, 2].map((k) => cellOf(Math.min(a[k], b[k], c[k]) - wide)), h = [0, 1, 2].map((k) => cellOf(Math.max(a[k], b[k], c[k]) + wide)); if (!any(l, h)) return; if ((h[0] - l[0] + 1) * (h[1] - l[1] + 1) * (h[2] - l[2] + 1) > 27) { const m = (p, o) => [0, 1, 2].map((k) => (p[k] + o[k]) / 2), d = (p, o) => Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]), ab = d(a, b), bc = d(b, c), ca = d(c, a); if (ab >= bc && ab >= ca) { const o = m(a, b); put(q, a, o, c); put(q, o, b, c); } else if (bc >= ca) { const o = m(b, c); put(q, a, b, o); put(q, a, o, c); } else { const o = m(c, a); put(q, a, b, o); put(q, o, b, c); } return; }
      for (let i = l[0]; i <= h[0]; i++) for (let j = l[1]; j <= h[1]; j++) for (let k = l[2]; k <= h[2]; k++) { const s = slot(i, j, k); if (!wanted[s] || (head[s] >= 0 && nodes[2 * head[s]] === q)) continue; if (2 * nN + 2 > nodes.length) { const more = new Int32Array(2 * nodes.length); more.set(nodes); nodes = more; } nodes[2 * nN] = q; nodes[2 * nN + 1] = head[s]; head[s] = nN++; } };
    const at = (v) => [X[3 * v], X[3 * v + 1], X[3 * v + 2]], P = nX;   // (the spot that is asked stands behind the last one)
    for (const r of list) { if (ask(r)) { let all = true; for (const [x, y, z, q] of spots(r)) { X[3 * P] = x; X[3 * P + 1] = y; X[3 * P + 2] = z; let is = false; const d2 = far2(q); for (let o = head[slot(cellOf(x), cellOf(y), cellOf(z))]; o >= 0 && !is; o = nodes[2 * o + 1]) { const t = nodes[2 * o]; is = face2(P, V[3 * t], V[3 * t + 1], V[3 * t + 2]) <= d2; } if (!is) { all = false; break; } } if (all) { drop(r); if (said && said.told) said.told('stuck', r, lo, hi); continue; } }
      for (let q = tail[r]; q >= 0; q = prev[q]) put(q, at(V[3 * q]), at(V[3 * q + 1]), at(V[3 * q + 2])); }
  }
  // each piece's own triangles that are left, and the points they need
  if (said) { said.before = (said.before || 0) + nT; said.after = (said.after || 0) + left; }
  const parts = list.map(() => []); for (let q = 0; q < nT; q++) if (!dead[q]) parts[of[q]].push(V[3 * q], V[3 * q + 1], V[3 * q + 2]);
  const out = kinds.map(([kind]) => [kind, []]); list.forEach(({ p, k }, q) => { const I = parts[q]; if (!I.length) return; const ids = new Map(), P = [], indices = new Uint32Array(I.length); I.forEach((v, i) => { let id = ids.get(v); if (id === undefined) { ids.set(v, id = P.length / 3); P.push(X[3 * v], X[3 * v + 1], X[3 * v + 2]); } indices[i] = id; }); parts[q] = null; const m = P.length / 3, normals = new Float32Array(3 * m); for (let i = 0; i < m; i++) normals[3 * i + 1] = 1; out[k][1].push({ ...p, positions: Float32Array.from(P), normals, uvs: new Float32Array(2 * m), indices }); });
  return out;
}

module.exports = { UP, thinned, BOUNDS };
