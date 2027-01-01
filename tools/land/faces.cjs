'use strict';
// tools/land/faces.cjs: THE FACES OF THE ROCK, for tools/hub-land.cjs. Sandstone breaks along straight joints, so a cliff is flat panels that meet in corners, each set back by another amount, and
// no two beds break in the same places. Smooth noise in their stead gives a hung curtain, and the same noise for every bed gives ribs from foot to rim.
//
//   facet(f, size)        f(x, z) told by flat triangles between its values on a lattice laid along the joints: a wall that follows it is made of planes. size: m between two values
//   panel(k, x, z)        metres the face of bed k (0 the lowest) is set back here, less than 0 where it stands out
//   outer(edge, half)     edge(x, z), less than 0 on the plateau -> (x, z) => metres behind the foot of the plateau's outer wall, as the ledges want them: rubble first, then the cliffs, steeper than elsewhere
//   depthOf(dist, half)   (x, z) => m inside the plateau's edge, as measured
//   room(points)          points: [[x, z, m from there to the foot]], of a road that runs along the edge: (x, z) => how many times steeper the outer wall has to stand near it to be full height where the road's ground begins (1: as elsewhere)
//   held({ N, cell, half, lines, places })   how much of each point keeps the shape it had, 0 to 1, so nothing that stands on the rock or is cut in it moves.
//                         lines: [{ p: [[x, z], ...], near, far }]: all of it within `near` m, none past `far`. places: [{ x, z, reach, outside: (x, z) => m, near, far }]
const ALONG = 23 * Math.PI / 180, C = Math.cos(ALONG), S = Math.sin(ALONG);   // the way the joints run; the second set stands square to the first
// m, the lowest bed and then those over it: a block before it is split; narrower than this it is not split again; narrower than this it may stay whole. Rock splits about as far apart as its bed is thick:
// the lowest cliff is some 130 m high and the others 100, and panels half as wide stood on it in a row like organ pipes
const WIDTHS = [[520, 110, 260], [420, 80, 200]];
const OUT = 9, BACK = 20, LEAN = 0.2, SLOT = 9, DEEP = 20, EASE = 3, JOINED = 44;   // m a panel stands out or in; m more for one in six that has lost a slab; how far its face turns from the wall's line; a split between two: its width and depth; m over which a corner is drawn; m a higher bed comes forward where it has kept its edge and one cliff runs through two beds, or every ledge would go all the way round
const FOOT = 80, RUBBLE = 80, STEEP = 1.7, GRID = 20, WHOLE = 205, NEAR = 300, MOST = 3.2;   // m the foot stands outside the plateau's edge: where it always stood, for what shuts the land stands close before it (hogback.cjs); m of rubble; how much steeper the cliffs over it stand; m between two points of the distance to the edge; m from the foot to where the wall is as a rule full height; how far from a road along the edge its wall still answers to it; the most times steeper

module.exports = function faces({ ss, mix }) {
  const hash = (a, b, c) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 2246822519); return ((h ^ (h >>> 14)) >>> 0) / 4294967296; };

  function facet(f, size) {
    const seen = new Map(), at = (i, j) => { const k = (i + 5000) * 10000 + j + 5000; let v = seen.get(k); if (v === undefined) { const u = i * size, w = j * size; v = f(u * C - w * S, u * S + w * C); seen.set(k, v); } return v; };
    return (x, z) => { const u = (x * C + z * S) / size, w = (z * C - x * S) / size, i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j;
      // the crease runs one way or the other, block by block, or all corners would point alike
      if (hash(i, j, 7) < 0.5) { const p = at(i, j), q = at(i + 1, j + 1); return a > b ? p + (at(i + 1, j) - p) * a + (q - at(i + 1, j)) * b : p + (at(i, j + 1) - p) * b + (q - at(i, j + 1)) * a; }
      const p = at(i + 1, j), q = at(i, j + 1); return a + b < 1 ? at(i, j) + (p - at(i, j)) * a + (q - at(i, j)) * b : at(i + 1, j + 1) + (q - at(i + 1, j + 1)) * (1 - a) + (p - at(i + 1, j + 1)) * (1 - b); };
  }

  function one(k, u, w) {
    const [WIDE, LEAST, OFTEN] = WIDTHS[Math.min(k, 1)];
    const i = Math.floor(u / WIDE), j = Math.floor(w / WIDE); let u0 = i * WIDE, u1 = u0 + WIDE, w0 = j * WIDE, w1 = w0 + WIDE, n = hash(i, j, 11 + k) * 1e9 | 0;
    for (let d = 0; d < 5; d++) { const a = u1 - u0, b = w1 - w0, l = Math.max(a, b); if (l < 2 * LEAST || (l < OFTEN && hash(n, d, 3) < 0.35)) break; const t = 0.34 + 0.32 * hash(n, d, 5); let far; if (a >= b) { const m = u0 + a * t; far = u >= m; if (far) u0 = m; else u1 = m; } else { const m = w0 + b * t; far = w >= m; if (far) w0 = m; else w1 = m; } n = hash(n, d, far ? 17 : 19) * 1e9 | 0; }
    const s = OUT * (2 * hash(n, 1, 1) - 1) + (hash(n, 2, 1) < 0.17 ? BACK : 0) - (k && hash(n, 7, 1) < 0.3 ? JOINED : 0) + LEAN * ((2 * hash(n, 3, 1) - 1) * (u - (u0 + u1) / 2) + (2 * hash(n, 4, 1) - 1) * (w - (w0 + w1) / 2));
    return s + ((u - u0 < SLOT && hash(n, 5, 1) < 0.3) || (w - w0 < SLOT && hash(n, 6, 1) < 0.3) ? DEEP : 0);
  }
  const panel = (k, x, z) => { const u = x * C + z * S + 91 * k, w = z * C - x * S + 57 * k; return 0.28 * one(k, u, w) + 0.18 * (one(k, u - EASE, w) + one(k, u + EASE, w) + one(k, u, w - EASE) + one(k, u, w + EASE)); };

  function outer(edge, half) {
    const M = Math.round(2 * half / GRID) + 1, on = new Uint8Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) on[j * M + i] = edge(i * GRID - half, j * GRID - half) < 0 ? 1 : 0;
    // squares of the distance to the nearest point of a kind: along the rows, then along the columns (Felzenszwalb and Huttenlocher)
    const to = (kind) => { const g = new Float64Array(M * M), FAR = 1e12, line = (get, set) => { const v = new Int32Array(M), z = new Float64Array(M + 1), f = Float64Array.from({ length: M }, (_, q) => get(q)); let k = 0; z[0] = -Infinity; z[1] = Infinity;
      for (let q = 1; q < M; q++) { let s; while ((s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])) <= z[k]) k--; k++; v[k] = q; z[k] = s; z[k + 1] = Infinity; } k = 0; for (let q = 0; q < M; q++) { while (z[k + 1] < q) k++; set(q, (q - v[k]) ** 2 + f[v[k]]); } };
      for (let j = 0; j < M; j++) line((q) => (on[j * M + q] === kind ? 0 : FAR), (q, y) => { g[j * M + q] = y; }); for (let i = 0; i < M; i++) line((q) => g[q * M + i], (q, y) => { g[q * M + i] = y; }); return g; };
    const inn = to(0), off = to(1), dist = new Float32Array(new SharedArrayBuffer(M * M * 4)); for (let k = 0; k < M * M; k++) dist[k] = GRID * (on[k] ? Math.sqrt(inn[k]) - 0.5 : 0.5 - Math.sqrt(off[k]));
    return dist;
  }
  function depthOf(dist, half) { const M = Math.round(2 * half / GRID) + 1; return (x, z) => { const u = Math.min(M - 1.001, Math.max(0, (x + half) / GRID)), w = Math.min(M - 1.001, Math.max(0, (z + half) / GRID)), i = u | 0, j = w | 0, a = u - i, b = w - j, k = j * M + i; return (dist[k] * (1 - a) + dist[k + 1] * a) * (1 - b) + (dist[k + M] * (1 - a) + dist[k + M + 1] * a) * b; }; }
  function room(points) {
    const bins = new Map(), key = (i, j) => i * 4096 + j; for (const q of points) { const i = Math.floor(q[0] / NEAR), j = Math.floor(q[1] / NEAR); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = key(i + a, j + b); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(q); } }
    return (x, z) => { let d = NEAR, m = WHOLE; for (const q of bins.get(key(Math.floor(x / NEAR), Math.floor(z / NEAR))) || []) { const e = Math.hypot(q[0] - x, q[1] - z); if (e < d) { d = e; m = q[2]; } } return 1 + (Math.min(MOST, Math.max(1, WHOLE / Math.max(1, m))) - 1) * ss(NEAR, 0.7 * NEAR, d); };
  }
  // that distance as the ledges want it. dist: what outer gave, which every thread reads; steeper: as room gives it
  function behind(dist, half, steeper = () => 1) {
    const flat = facet(depthOf(dist, half), 90), times = facet(steeper, 60);
    const wall = (x, z) => { const d = (flat(x, z) + FOOT) * times(x, z); return d < RUBBLE ? d : RUBBLE + STEEP * (d - RUBBLE); };
    wall.steep = (x, z) => STEEP * times(x, z);   // how many times steeper its cliffs stand: a set-back has to be told so many times larger, or the steepest walls would be the flattest
    return wall;
  }

  function held({ N, cell, half, lines, places }) {
    const to = new Float32Array(new SharedArrayBuffer(N * N * 4)), box = (x, z, m, each) => { const i0 = Math.max(0, Math.floor((x - m + half) / cell)), i1 = Math.min(N - 1, Math.ceil((x + m + half) / cell)), j0 = Math.max(0, Math.floor((z - m + half) / cell)), j1 = Math.min(N - 1, Math.ceil((z + m + half) / cell)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * N + i; if (to[k] < 1) to[k] = Math.max(to[k], each(i * cell - half, j * cell - half)); } };
    for (const { p, near, far } of lines) p.forEach((a, n) => { const b = p[n + 1] || a, l = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8)); for (let q = 0; q < l; q++) { const x = mix(a[0], b[0], q / l), z = mix(a[1], b[1], q / l); box(x, z, far, (X, Z) => ss(far, near, Math.hypot(X - x, Z - z))); } });
    for (const { x, z, reach, outside, near, far } of places) box(x, z, reach + far, (X, Z) => ss(far, near, outside(X, Z)));
    return to;
  }
  return { FOOT, WHOLE, facet, panel, outer, depthOf, room, behind, held };
};
