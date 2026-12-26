// ownground.js: THE GROUND UNDER A CLICK in an environment somebody brought in: his own shapes, every triangle of them. No GPU. It answers as app/core/worldground.js does for the desert, so
// startarrow.js does not know the difference.
//
//   groundOfShapes(shapes, breathe?) -> Promise of { under(x, y, z), hit(ray), stand(x, y, z, heading), lo, hi, triangles }
//     shapes   [{ positions, indices | null, matrix }]     positions: x, y, z in a row; matrix: 16 numbers, column by column, its place in the world
//     breathe  awaited every so often, so a large file is not sorted in one frame
// The triangles are sorted into square columns seen from above. A ray walks from column to column and stops at the first that it meets something in, so its time does not grow with the file.
export const LIFT = 0.3, SIDE = 12, LEAN = 4;   // as worldground.js has them: the road's height over the ground, how far to either side it looks, the most a side may lift it
const MOST = 1024;   // columns a side

export async function groundOfShapes(shapes, breathe = async () => {}) {
  let n = 0; for (const s of shapes) n += Math.floor((s.indices ? s.indices.length : s.positions.length / 3) / 3);
  if (!n) throw new Error('there is nothing to stand on');
  const T = new Float32Array(n * 9), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; let w = 0, since = 0;
  for (const { positions: P, indices: I, matrix: m } of shapes) { const c = Math.floor((I ? I.length : P.length / 3) / 3) * 3;
    for (let k = 0; k < c; k++) { const i = (I ? I[k] : k) * 3, x = P[i], y = P[i + 1], z = P[i + 2];
      for (let a = 0; a < 3; a++) { const v = m[a] * x + m[a + 4] * y + m[a + 8] * z + m[a + 12]; T[w++] = v; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
      if (++since > 3e5) { since = 0; await breathe(); } } }
  if (![...lo, ...hi].every(Number.isFinite)) throw new Error('its shapes have places that are no numbers');
  const wide = Math.max(hi[0] - lo[0], hi[2] - lo[2], 1e-3), cell = wide / Math.max(1, Math.min(MOST, Math.ceil(Math.sqrt(n)))), W = Math.floor((hi[0] - lo[0]) / cell) + 1, H = Math.floor((hi[2] - lo[2]) / cell) + 1;
  const col = (x) => Math.min(W - 1, Math.max(0, Math.floor((x - lo[0]) / cell))), row = (z) => Math.min(H - 1, Math.max(0, Math.floor((z - lo[2]) / cell)));
  const span = (t) => { const o = t * 9; return [col(Math.min(T[o], T[o + 3], T[o + 6])), col(Math.max(T[o], T[o + 3], T[o + 6])), row(Math.min(T[o + 2], T[o + 5], T[o + 8])), row(Math.max(T[o + 2], T[o + 5], T[o + 8]))]; };
  const start = new Uint32Array(W * H + 1); for (let t = 0; t < n; t++) { const [a, b, c, d] = span(t); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) start[j * W + i + 1]++; if (t % 2e5 === 0) await breathe(); }
  for (let i = 0; i < W * H; i++) start[i + 1] += start[i];
  const list = new Uint32Array(start[W * H]), next = start.slice(0, W * H); for (let t = 0; t < n; t++) { const [a, b, c, d] = span(t); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) list[next[j * W + i]++] = t; if (t % 2e5 === 0) await breathe(); }

  // where a ray meets triangle t, from either side: how far along, or Infinity
  const meets = (t, o, d) => { const k = t * 9, ax = T[k], ay = T[k + 1], az = T[k + 2], ux = T[k + 3] - ax, uy = T[k + 4] - ay, uz = T[k + 5] - az, vx = T[k + 6] - ax, vy = T[k + 7] - ay, vz = T[k + 8] - az;
    const px = d[1] * vz - d[2] * vy, py = d[2] * vx - d[0] * vz, pz = d[0] * vy - d[1] * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-12) return Infinity;
    const sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = (sx * px + sy * py + sz * pz) / det; if (u < -1e-6 || u > 1 + 1e-6) return Infinity;
    const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < -1e-6 || u + v > 1 + 1e-6) return Infinity;
    const f = (vx * qx + vy * qy + vz * qz) / det; return f >= 0 ? f : Infinity; };
  const DOWN = [0, -1, 0];
  /** What a thing at (x, y, z) stands over: the highest surface that is not above it (half a metre is let go); under all of them, the lowest; off the edge, its own height. */
  const under = (x, y, z, slack = 0.5) => { if (x < lo[0] || x > hi[0] || z < lo[2] || z > hi[2]) return { y, kind: 'none' };
    const c = row(z) * W + col(x), o = [x, hi[1] + 1, z]; let best = -Infinity, over = Infinity; for (let i = start[c]; i < start[c + 1]; i++) { const f = meets(list[i], o, DOWN); if (f === Infinity) continue; const h = o[1] - f; if (h <= y + slack) best = Math.max(best, h); else over = Math.min(over, h); }
    return best > -Infinity ? { y: best, kind: 'land' } : over < Infinity ? { y: over, kind: 'land' } : { y, kind: 'none' }; };
  const at = (o, d, t) => ({ pos: [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], kind: 'land', t }), hit = ({ origin: o, dir: d }) => {
    let a = 0, b = Infinity; for (let k = 0; k < 3; k++) { if (Math.abs(d[k]) < 1e-12) { if (o[k] < lo[k] - 1e-3 || o[k] > hi[k] + 1e-3) return null; continue; } const s = (lo[k] - 1e-3 - o[k]) / d[k], e = (hi[k] + 1e-3 - o[k]) / d[k]; a = Math.max(a, Math.min(s, e)); b = Math.min(b, Math.max(s, e)); }
    if (a > b) return null;
    let i = col(o[0] + d[0] * a), j = row(o[2] + d[2] * a); const si = d[0] > 0 ? 1 : -1, sj = d[2] > 0 ? 1 : -1, edge = (k, q, s) => (Math.abs(d[k]) < 1e-12 ? Infinity : (lo[k] + (q + (s > 0 ? 1 : 0)) * cell - o[k]) / d[k]);
    for (;;) { const ti = edge(0, i, si), tj = edge(2, j, sj), out = Math.min(ti, tj, b), c = j * W + i; let best = Infinity;
      for (let q = start[c]; q < start[c + 1]; q++) best = Math.min(best, meets(list[q], o, d));
      if (best <= out + 1e-6 * (1 + out)) return at(o, d, best);
      if (out >= b) return best <= b + 1e-3 ? at(o, d, best) : null;
      if (ti <= tj) i += si; else j += sj; if (i < 0 || j < 0 || i >= W || j >= H) return null; } };
  return { under, hit, stand: standOn(under), lo, hi, triangles: n };
}
// the height a road stands at: over what is under it, and over what is a little higher to either side
const standOn = (under) => (x, y, z, heading) => { const g = under(x, y, z).y, lx = Math.cos(heading), lz = -Math.sin(heading); let h = g;
  for (const k of [-SIDE, -SIDE / 2, SIDE / 2, SIDE]) { const s = under(x + k * lx, g + LEAN, z + k * lz); if (s.kind !== 'none' && s.y <= g + LEAN) h = Math.max(h, s.y); }
  return h + LIFT; };

/** Many pieces as one ground: [{ ground, at, turn, size }], each `ground` one groundOfShapes made of its file as it came, so to move a piece sorts nothing again. plain: the height of a flat ground under
 *  them all, or null. `skip`: the one that is in the hand, which does not stand on itself. A hit says which `piece` it met, -1 for the plain ground. */
export function groundOfPieces(pieces, plain = null) {
  const P = pieces.map((p) => { const c = Math.cos(p.turn), s = Math.sin(p.turn), back = (x, z) => [(x * c - z * s) / p.size, (x * s + z * c) / p.size]; return { ...p, back, into: ([x, y, z]) => { const [a, b] = back(x - p.at[0], z - p.at[2]); return [a, (y - p.at[1]) / p.size, b]; } }; });
  const hit = (ray, skip = -1) => { const { origin: o, dir: d } = ray; let best = null; const take = (t, piece) => { if (t >= 0 && (!best || t < best.t)) best = { pos: [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], kind: 'land', t, piece }; };
    P.forEach((p, i) => { if (i === skip) return; const [dx, dz] = p.back(d[0], d[2]), h = p.ground.hit({ origin: p.into(o), dir: [dx, d[1] / p.size, dz] }); if (h) take(h.t, i); });
    if (plain !== null && d[1] < 0) { const t = (plain - o[1]) / d[1]; if (t < 20000) take(t, -1); } return best; };
  const under = (x, y, z, slack = 0.5, skip = -1) => { let best = -Infinity, over = Infinity; const see = (h) => { if (h <= y + slack) best = Math.max(best, h); else over = Math.min(over, h); };
    P.forEach((p, i) => { if (i === skip) return; const u = p.ground.under(...p.into([x, y, z]), slack / p.size); if (u.kind !== 'none') see(u.y * p.size + p.at[1]); }); if (plain !== null) see(plain);
    return best > -Infinity ? { y: best, kind: 'land' } : over < Infinity ? { y: over, kind: 'land' } : { y, kind: 'none' }; };
  return { hit, under, stand: standOn(under) };
}
