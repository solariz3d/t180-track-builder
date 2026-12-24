// app/home/world/areas/circuit/ribbon.js: THE SHAPE OF THE RACE CIRCUIT'S TAR, in one strip from the start line round to the start line, over the bridge and through the pits like everywhere else: no seam, no lip.
// Its line, heights, widths and lean are outside/circuit_line.js's. Sums only, no three: node reads it for the checks.
//
//   racingLine(Q)      -> how far right of the middle a car drives, one for each point of the lap: from the outside of a bend to its inside and out again, the way that bends least
//   await wearOf(Q, rest)   -> { line, rubber, brake, kerb: [left, right] }, one of each a point. rubber 0..1: how black the driven line is; brake 0..1: where cars brake hard and leave streaks; kerb 0..1: how much of
//                      a kerb stands on that side: inside of every bend, and outside where a car runs out of one
//   lengths(Q, wear)   -> [{ from, to, pits, pos, nor, lap, wear, index, middle, radius }]   the strip in pieces of some EACH metres. pits: it lies in the pits' own place (areas/circuit_pits), which lays it itself while one is near
//                      lap: [metres right of the middle, metre of the lap, half the tar's width there, the driven line]; wear: [rubber, brake, kerb, 0 on the tar or 1 beside it]
//
// ACROSS, from the middle out: the tar, leaning or crowned; a kerb KERB m wide where one stands, else a verge as wide; then a skirt that runs down under the ground. On the bridge the tar goes on to the walls, and in
// the pits it ends at the pits' own verges.
import { tarAt } from '../../outside/circuit_line.js';

export const EACH = 250, KERB = 1.2, SKIRT = 3.4, HIGH = 0.055;   // m
const CAR = 1.5;   // m: a car's middle keeps so far from the edge of the tar
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const ways = (Q) => { const n = Q.p.length - 1, at = (i) => ((i % n) + n) % n; return Q.p.slice(0, n).map((_, i) => { const a = Q.p[at(i - 1)], b = Q.p[at(i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }); };

// the way that bends least within the tar's edges: first on every eighth point, then finer, so a long straight bend is found as fast as a short one
export function racingLine(Q) {
  const n = Q.p.length - 1, T = ways(Q), o = new Float64Array(n);
  for (const [k, times] of [[8, 420], [4, 260], [2, 140], [1, 60]]) {
    const ix = []; for (let i = 0; i < n; i += k) ix.push(i); if (n - ix[ix.length - 1] < k / 2) ix.pop(); const m = ix.length, X = new Float64Array(m), Z = new Float64Array(m), place = (j) => { const i = ix[j]; X[j] = Q.p[i][0] - T[i][1] * o[i]; Z[j] = Q.p[i][1] + T[i][0] * o[i]; }; for (let j = 0; j < m; j++) place(j);
    const w = (j) => (j < 0 ? j + m : j >= m ? j - m : j);
    for (let t = 0; t < times; t++) for (let j = 0; j < m; j++) { const a = w(j - 2), b = w(j - 1), c = w(j + 1), d = w(j + 2), i = ix[j], gx = X[a] - 4 * X[b] + 6 * X[j] - 4 * X[c] + X[d], gz = Z[a] - 4 * Z[b] + 6 * Z[j] - 4 * Z[c] + Z[d], most = Q.w[i] / 2 - CAR; o[i] = Math.max(-most, Math.min(most, o[i] - 1.4 * (-T[i][1] * gx + T[i][0] * gz) / 6)); place(j); }
    for (let j = 0; j < m; j++) { const a = ix[j], b = j + 1 < m ? ix[j + 1] : n; for (let i = a + 1; i < b; i++) o[i] = o[a] + (o[ix[(j + 1) % m]] - o[a]) * (i - a) / (b - a); }
  }
  return o;
}

export async function wearOf(Q, rest = async () => {}) {
  const n = Q.p.length - 1, all = Q.s[n], at = (i) => ((i % n) + n) % n, line = racingLine(Q); await rest(); const T = ways(Q), step = (i) => Q.s[at(i) + 1] - Q.s[at(i)];
  // how fast a quick car goes there, m/s: what the driven line's own bend allows, then no faster than it can still brake for the next, and no faster than it can have got
  const X = (i) => { const k = at(i); return [Q.p[k][0] - T[k][1] * line[k], Q.p[k][1] + T[k][0] * line[k]]; }, fast = Array.from({ length: n }, (_, i) => { const [a, b, c] = [X(i - 2), X(i), X(i + 2)], ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1], l = Math.hypot(ux, uz), m = Math.hypot(vx, vz), turn = Math.abs(ux * vz - uz * vx) / (l * m) / ((l + m) / 2); return Math.min(82, Math.sqrt(17 / Math.max(turn, 1e-5))); });
  const v = [...fast]; for (let t = 0; t < 2; t++) for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[at(i + 1)] ** 2 + 2 * 13 * step(i))); const braked = [...v]; for (let t = 0; t < 2; t++) for (let i = 0; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[at(i - 1)] ** 2 + 2 * 6 * step(i - 1)));
  const soft = (a, r) => a.map((_, i) => { let s = 0, w = 0; for (let k = -r; k <= r; k++) { const g = r + 1 - Math.abs(k); s += g * a[at(i + k)]; w += g; } return s / w; });
  const brake = soft(v.map((q, i) => (q > v[at(i + 1)] + 0.25 && Math.abs(q - braked[i]) < 0.6 ? 1 : 0)), 3), bent = soft(v.map((q, i) => Math.min(1, Math.abs(Q.bend[i]) * 90)), 5), rubber = brake.map((b, i) => Math.min(1, 0.38 + 0.5 * b + 0.45 * bent[i])); await rest();
  // the kerbs. A bend: neighbours that turn one way, tighter than 260 m
  const kerb = [new Float64Array(n), new Float64Array(n)], put = (side, a, b) => { for (let i = a; i <= b; i++) kerb[side][at(i)] = 1; };
  for (let i = 0; i < n; i++) { if (Math.abs(Q.bend[i]) < 1 / 260 || Math.abs(Q.bend[at(i - 1)]) >= 1 / 260 && Math.sign(Q.bend[at(i - 1)]) === Math.sign(Q.bend[i])) continue; const way = Math.sign(Q.bend[i]); let j = i; while (j < i + n && Math.abs(Q.bend[at(j + 1)]) >= 1 / 260 && Math.sign(Q.bend[at(j + 1)]) === way) j++;
    const inside = way > 0 ? 1 : 0; put(inside, i, j); const near = (k) => Q.w[at(k)] / 2 - CAR + way * line[at(k)] < 1.1; let a = Math.max(i, j - 4); while (a < j + 14 && !near(a)) a++; let b = a; while (b < a + 13 && near(b + 1)) b++; if (b > a + 2) put(1 - inside, a, b); }
  for (const k of [0, 1]) { const soften = soft([...kerb[k]], 1); for (let i = 0; i < n; i++) { const s = Q.s[i], bare = Q.pits.some(([a, b]) => s > a - 14 && s < b + 14) || (s > Q.deck.from - 10 && s < Q.deck.to + 10); kerb[k][i] = bare ? 0 : soften[i]; } }
  const shut = (a) => { const r = [...a]; r.push(r[0]); return r; };
  return { line: shut(line), rubber: shut(rubber), brake: shut(brake), kerb: kerb.map(shut) };
}

// one row for every point of the lap, and more between them where it bends hard, on the curve through the points, so a hairpin's edge is round
function rowsOf(Q, wear) {
  const n = Q.p.length - 1, T = [...ways(Q)]; T.push(T[0]); const rows = [];
  for (let i = 0; i < n; i++) { const l = Q.s[i + 1] - Q.s[i], bend = Math.max(Math.abs(Q.bend[i]), Math.abs(Q.bend[i + 1])), m = bend > 1 / 60 ? 4 : bend > 1 / 160 ? 2 : 1;
    for (let k = 0; k < m; k++) { const t = k / m, u = 1 - t, a = (1 + 2 * t) * u * u, b = t * u * u * l, c = t * t * (3 - 2 * t), d = -t * t * u * l, on = (A) => A[i] * u + A[i + 1] * t, x = [0, 1].map((q) => a * Q.p[i][q] + b * T[i][q] + c * Q.p[i + 1][q] + d * T[i + 1][q]), h = Math.hypot(T[i][0] * u + T[i + 1][0] * t, T[i][1] * u + T[i + 1][1] * t);
      rows.push({ s: Q.s[i] + l * t, x: x[0], z: x[1], tx: (T[i][0] * u + T[i + 1][0] * t) / h, tz: (T[i][1] * u + T[i + 1][1] * t) / h, half: on(Q.w) / 2, line: on(wear.line), rubber: on(wear.rubber), brake: on(wear.brake), kerb: wear.kerb.map(on), top: (v) => tarAt(Q, i, v) * u + tarAt(Q, i + 1, v) * t }); } }
  rows.push({ ...rows[0], s: Q.s[n] }); return rows;
}
export function lengths(Q, wear) {
  const rows = rowsOf(Q, wear), out = [], { deck: D } = Q, inPits = (s) => Q.pits.some(([a, b]) => s >= a - 1e-6 && s <= b + 1e-6), cuts = [0]; let last = 0;
  // a piece ends every EACH metres, and where the pits' place begins and ends
  rows.forEach((r, i) => { if (!i) return; const edge = Q.pits.flat().some((c) => rows[i - 1].s < c && r.s >= c); if (i === rows.length - 1 || edge || r.s - rows[last].s >= EACH) { cuts.push(i); last = i; } });
  for (let c = 0; c + 1 < cuts.length; c++) { const part = rows.slice(cuts[c], cuts[c + 1] + 1), pits = inPits((part[0].s + part[part.length - 1].s) / 2), N = 9, pos = new Float32Array(part.length * N * 3), nor = new Float32Array(part.length * N * 3), lap = new Float32Array(part.length * N * 4), worn = new Float32Array(part.length * N * 4), index = [];
    // three points on the tar, three to each side of it. Those beside it that would lie on a deck or on the pits' verge lie at the tar's own edge
    const across = (r) => { const h = r.half, deck = r.s > D.from && r.s < D.to, none = pits || deck, end = deck ? D.wall : h, side = (g) => { const k = r.kerb[g > 0 ? 1 : 0], y = r.top(g * end), rise = HIGH * ss(0, 0.5, k) - 0.05 * (1 - ss(0, 0.5, k)); return none ? [[g * end, y], [g * end, y], [g * end, y]] : [[g * h, y], [g * (h + KERB), y + rise], [g * (h + SKIRT), y - 0.5]]; }, [a, b] = [side(-1), side(1)]; return [a[2], a[1], a[0], [-end, r.top(-end)], [0, r.top(0)], [end, r.top(end)], b[0], b[1], b[2]]; };
    const cross = part.map(across); part.forEach((r, i) => { const before = part[Math.max(0, i - 1)], after = part[Math.min(part.length - 1, i + 1)], up = (after.top(0) - before.top(0)) / Math.max(1e-3, after.s - before.s);
      cross[i].forEach(([v, y], q) => { const o = i * N + q; pos.set([r.x - r.tz * v, y, r.z + r.tx * v], 3 * o); const [a, b] = q === 4 ? [3, 5] : q === 0 || q === 3 || q === 6 ? [q, q + 1] : q === 2 || q === 5 || q === 8 ? [q - 1, q] : [q - 1, q + 1], w = cross[i][b][0] - cross[i][a][0], slope = Math.abs(w) > 1e-4 ? (cross[i][b][1] - cross[i][a][1]) / w : 0, m = [slope * r.tz - up * r.tx, 1, -slope * r.tx - up * r.tz], l = Math.hypot(...m);
        nor.set(m.map((c) => c / l), 3 * o); lap.set([v, r.s, r.half, r.line], 4 * o); worn.set([r.rubber, r.brake, q < 3 ? r.kerb[0] : q > 5 ? r.kerb[1] : 0, q < 3 || q > 5 ? 1 : 0], 4 * o); });
      if (i) for (const q of [0, 1, 3, 4, 6, 7]) { const a = (i - 1) * N + q, b = a + 1, c = a + N, d = c + 1; index.push(a, b, c, b, d, c); } });
    const mid = part[part.length >> 1], middle = [mid.x, mid.top(0), mid.z], radius = Math.max(...part.map((r) => Math.hypot(r.x - middle[0], r.top(0) - middle[1], r.z - middle[2]))) + 12; out.push({ from: part[0].s, to: part[part.length - 1].s, pits, pos, nor, lap, wear: worn, index, middle, radius }); }
  return out;
}
