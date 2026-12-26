'use strict';
// tools/land/teeth.cjs: THE SAW ALONG A ROAD'S OWN CUT. A road is cut into the rock last of all, tile by tile; where its cut meets a steep wall's far side it ends in a sharp edge, and an edge that
// runs slantwise over square cells is drawn as a row of teeth against the sky. So beside the roads that ask for it every such edge is rounded off: a point that stands over the mean of those round it comes
// down to that mean, a few times over. A foot of a wall, a hollow and a slope stay as they are, for there the mean lies higher or level.
//
//   trim(tiles, { roads, n, half }) -> { taken, most }     tiles: hub-land.cjs's own, { x0, z0, step, heights }, n quads across, the land from -half to half; their heights are changed. roads: network.js rows,
//                           each with a height for each point. Only rock over a road is taken, from BESIDE to FAR metres off its middle, and only taken away. taken: how many points came down by over 1 m; most: the most, m
const ROUND = 3.5;   // m: how far round a point its mean reaches in the end
const BESIDE = [5, 9], FAR = [75, 50], OVER = [2, 5], CELL = 80;   // m past the tar's edge: none, all; m off the middle: none, all; m over the road: none, all; the squares the roads are looked up in
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

function trim(tiles, { roads, n, half }) {
  const V = n + 1, parts = new Map(), key = (i, j) => i * 4096 + j;
  for (const R of roads) for (let i = 1; i < R.p.length; i++) { const [ax, az] = R.p[i - 1], [bx, bz] = R.p[i], q = { ax, az, dx: bx - ax, dz: bz - az, ya: R.y[i - 1], up: R.y[i] - R.y[i - 1], w: R.w / 2 };
    for (let a = Math.floor((Math.min(ax, bx) - FAR[0]) / CELL); a <= Math.floor((Math.max(ax, bx) + FAR[0]) / CELL); a++) for (let b = Math.floor((Math.min(az, bz) - FAR[0]) / CELL); b <= Math.floor((Math.max(az, bz) + FAR[0]) / CELL); b++) { const k = key(a + 2048, b + 2048); if (!parts.has(k)) parts.set(k, []); parts.get(k).push(q); } }
  const near = (x, z) => parts.get(key(Math.floor(x / CELL) + 2048, Math.floor(z / CELL) + 2048));
  // how much may go at a place: none by any of the roads' beds, whichever leg of them it is
  const may = (x, z, h) => { const list = near(x, z); if (!list) return 0; let bed = 1, far = 0, y = -1e9, best = 1e9; for (const q of list) { const t = Math.min(1, Math.max(0, ((x - q.ax) * q.dx + (z - q.az) * q.dz) / (q.dx * q.dx + q.dz * q.dz || 1))), d = Math.hypot(x - q.ax - q.dx * t, z - q.az - q.dz * t);
    bed = Math.min(bed, ss(q.w + BESIDE[0], q.w + BESIDE[1], d)); far = Math.max(far, ss(FAR[0], FAR[1], d)); if (d < best) { best = d; y = q.ya + q.up * t; } } return bed * far * ss(OVER[0], OVER[1], h - y); };
  const least = Math.min(...tiles.map((t) => t.step)) * n, across = Math.round(2 * half / least), whose = new Array(across * across);
  for (const t of tiles) for (let z = t.z0; z < t.z0 + t.step * n - 1e-6; z += least) for (let x = t.x0; x < t.x0 + t.step * n - 1e-6; x += least) whose[Math.round((z + half) / least) * across + Math.round((x + half) / least)] = t;
  const tileAt = (x, z) => { const i = Math.floor((x + half) / least), j = Math.floor((z + half) / least); return i < 0 || j < 0 || i >= across || j >= across ? undefined : whose[j * across + i]; };
  const on = (t, x, z) => { const u = Math.min(n, Math.max(0, (x - t.x0) / t.step)), v = Math.min(n, Math.max(0, (z - t.z0) / t.step)), i = Math.min(n - 1, Math.floor(u)), j = Math.min(n - 1, Math.floor(v)), a = u - i, b = v - j, k = j * V + i, h = t.heights; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + V] * (1 - a) + h[k + V + 1] * a) * b; };
  const mine = tiles.filter((t) => { for (let z = t.z0; z <= t.z0 + t.step * n; z += CELL / 2) for (let x = t.x0; x <= t.x0 + t.step * n; x += CELL / 2) if (near(x, z)) return true; return false; }), made = []; let taken = 0, most = 0;
  for (const t of mine) { const rounds = Math.max(1, Math.round(2 * (ROUND / t.step) ** 2 / 2)), pad = rounds + 1, N = V + 2 * pad, H = new Float32Array(N * N), lim = 2 * half - 1e-3;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = i - pad, b = j - pad; if (a >= 0 && b >= 0 && a <= n && b <= n) { H[j * N + i] = t.heights[b * V + a]; continue; } const x = Math.min(half - 1e-3, Math.max(-half, t.x0 + a * t.step)), z = Math.min(half - 1e-3, Math.max(-half, t.z0 + b * t.step)); H[j * N + i] = on(tileAt(x, z), x, z); }
    const w = new Float32Array(N * N), out = new Float32Array(V * V); for (let k = 0; k < w.length; k++) w[k] = may(t.x0 + (k % N - pad) * t.step, t.z0 + (Math.floor(k / N) - pad) * t.step, H[k]);
    let h = H; for (let q = 1; q <= rounds; q++) { const to = Float32Array.from(h); for (let j = q; j < N - q; j++) for (let i = q; i < N - q; i++) { const k = j * N + i; if (!w[k]) continue; const mean = (4 * h[k] + 2 * (h[k - 1] + h[k + 1] + h[k - N] + h[k + N]) + h[k - N - 1] + h[k - N + 1] + h[k + N - 1] + h[k + N + 1]) / 16; if (mean < h[k]) to[k] = h[k] + (mean - h[k]) * w[k]; } h = to; }
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { const k = (j + pad) * N + i + pad, d = H[k] - h[k]; out[j * V + i] = h[k]; if (d > 1) taken++; if (d > most) most = d; } made.push(out); }
  mine.forEach((t, k) => { t.heights = made[k]; });
  // a place that two tiles share has one height: the coarser one's, and along its edge what lies on that
  for (const t of [...mine].sort((a, b) => b.step - a.step)) for (let k = 0; k < V; k++) for (const [i, j] of [[k, 0], [k, n], [0, k], [n, k]]) { const x = t.x0 + i * t.step, z = t.z0 + j * t.step; let c = t; for (const a of [-0.01, 0.01]) for (const b of [-0.01, 0.01]) { const o = tileAt(x + a, z + b); if (o && o.step > c.step) c = o; } if (c !== t) t.heights[j * V + i] = on(c, x, z); }
  return { taken, most };
}
module.exports = { trim, BESIDE, FAR };
