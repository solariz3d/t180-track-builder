// app/home/world/stickerroll.js: A LAID GRAPHIC AS A SHEET THAT IS ROLLED ON OR TORN OFF, from its top to its foot. The sums alone, in the car's own metres: no page, no card. stickerfeel.js draws it.
//
//   sheetOf(parts, { up, hit, eye }) -> sheet | null       parts: [{ positions, normals, uvs, indices, of }], as they lie, the lowest first; of: which graphic it is a part of, for their uvs are one sheet's; up: which way is up for whoever looks, eye: where they are; hit(eye, dir) -> { at, n, far } | null, the body (wrap.js)
//        sheet.parts     the same, cut across into ROWS strips so that they can bend: { positions, normals, uvs, indices }, positions as they lie; null where it is too much to bend (MOST corners)
//        sheet.high      how long it is from top to foot along the body, m       .size: what its movement is measured by       .mid, .n: its middle and the way it faces there
//   bent(sheet, move, k, { positions, normals })      part k of it as `move` has it, written into these
//   laying(sheet, t), tearing(sheet, t, floor) -> move, or null when it is over       t: seconds of its own time
//   together(list) -> [[i, ...], ...]                 which of several graphics ({ box, n }) move as one sheet: those that lie on or beside each other and face one way
//
// EVERY ROW OF IT MOVES AS ONE STIFF PIECE. Down its middle runs one line along the body; each corner knows where on that line its row crosses it and how it stands to the line there, and
// that never changes. To bend the sheet is to bend the line. So nothing is pulled out of shape however the body curves, and a row that lies is exactly where it was laid: there is no jump at the end.
// IN THE AIR IT IS FLAT. What lies has every edge and hollow of the body in it; what hangs free has none, and takes them on only as the roll comes to it (SOFT of its length before). Where a corner is on the flat
// sheet is told by the graphic's own uvs, measured in metres on the body.
const ROWS = 60, TABLE = 240, MOST = 60000, AIR = 0.06, SOFT = 0.3, PER = 9, LIFT = 0.0006;   // strips; the line's own steps; corners; m over the body that the line is felt for from; numbers a corner; m between two parts of a sheet that is flat
export const LAY = 0.74, RIP = 0.56;                       // s
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (x) => x * x * (3 - 2 * x), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const l = Math.hypot(...v); return l > 1e-9 ? v.map((x) => x / l) : null; };

/** The line down the middle: flat in the plane of up and out; lean: its angle at c. y, z, a (its angle) at every `step` from `from` on; found by feeling along the body both ways from the middle. */
function lineOf(c, U, N, hit, spots, long, lean) {
  const step = Math.max(long / 48, 0.0004), at = (y, z) => [0, 1, 2].map((k) => c[k] + U[k] * y + N[k] * z), air = Math.min(AIR, 6 * step);
  const walk = (way) => { const out = []; let y = 0, z = 0, a = lean;
    for (let i = 0; i < 140; i++) {
      const T = [Math.cos(a) * way, Math.sin(a) * way]; let far = -Infinity; for (let k = 0; k < spots.length; k += 2) far = Math.max(far, (spots[k] - y) * T[0] + (spots[k + 1] - z) * T[1]); if (far <= 0 || i * step > 2.4 * long) break;
      let gy = y + T[0] * step, gz = z + T[1] * step; const n = [-Math.sin(a), Math.cos(a)], h = hit(at(gy + n[0] * air, gz + n[1] * air), [0, 1, 2].map((k) => -(U[k] * n[0] + N[k] * n[1])));
      if (h && Math.abs(h.far - air) < 0.9 * step) { gy += n[0] * (air - h.far); gz += n[1] * (air - h.far); }   // (a gap, a vent, the body's end: straight on)
      const b = Math.atan2((gz - z) * way, (gy - y) * way), d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); a += 0.6 * d; y = gy; z = gz; out.push([y, z]);
    } return out; };
  let line = [...walk(-1).reverse(), [0, 0], ...walk(1)]; while (line.length < 3) line = [[line[0][0] - step, line[0][1]], ...line, [line[line.length - 1][0] + step, line[line.length - 1][1]]];
  for (let r = 0; r < 4; r++) line = line.map((p, i) => (i && i < line.length - 1 ? [0, 1].map((k) => (line[i - 1][k] + 2 * p[k] + line[i + 1][k]) / 4) : p));   // a rivet is no bend
  const n = line.length, mid = Math.min(n - 1, Math.max(0, line.findIndex((p) => p[0] >= 0))), y = new Float64Array(n), z = new Float64Array(n), a = new Float64Array(n), s = new Float64Array(n); let was = 0;
  for (let i = 0; i < n; i++) { const p = line[Math.max(0, i - 1)], q = line[Math.min(n - 1, i + 1)], b = Math.atan2(q[1] - p[1], q[0] - p[0]); was = i ? was + Math.atan2(Math.sin(b - was), Math.cos(b - was)) : b; y[i] = line[i][0]; z[i] = line[i][1]; a[i] = was; s[i] = i ? s[i - 1] + Math.hypot(y[i] - y[i - 1], z[i] - z[i - 1]) : 0; }
  return { n, y, z, a, s, mid: s[mid] };
}
/** The line at s along it; past its ends straight on. */
function on(L, s, o) {
  let i = 0, j = L.n - 1; while (j - i > 1) { const m = (i + j) >> 1; if (L.s[m] <= s) i = m; else j = m; } const w = (s - L.s[i]) / (L.s[j] - L.s[i] || 1), k = clamp(w), a = L.a[i] + (L.a[j] - L.a[i]) * k, past = s < L.s[0] ? s - L.s[0] : s > L.s[L.n - 1] ? s - L.s[L.n - 1] : 0;
  o[0] = L.y[i] + (L.y[j] - L.y[i]) * k + Math.cos(a) * past; o[1] = L.z[i] + (L.z[j] - L.z[i]) * k + Math.sin(a) * past; o[2] = a; return o;
}
/** Where on the line the row of (y, z) crosses it, looked for from step `i` on; -> [i, s]. */
function rowAt(L, y, z, i, o) {
  const f = (k) => (y - L.y[k]) * Math.cos(L.a[k]) + (z - L.z[k]) * Math.sin(L.a[k]); let v = f(i); while (v >= 0 && i < L.n - 1) { const w = f(i + 1); if (w < 0) break; i++; v = w; } while (v < 0 && i > 0) v = f(--i);
  if (i === L.n - 1) { o[0] = i; o[1] = L.s[i] + v; return o; } if (v < 0) { o[0] = 0; o[1] = L.s[0] + v; return o; } const w = f(i + 1); o[0] = i; o[1] = L.s[i] + (w < 0 ? v / (v - w) : 1) * (L.s[i + 1] - L.s[i]); return o;
}

/** A part's triangles cut wherever one crosses a line between two strips; at(k): how far along each corner is. The corners a cut makes are shared, so nothing opens. */
function strips(p, along, wide) {
  const n = p.positions.length / 3, P = Array.from(p.positions), N = Array.from(p.normals), T = Array.from(p.uvs), S = Array.from(along), I = [], made = new Map(), J = p.indices, big = 2 * MOST;
  const between = (a, b, cut) => { if (a > b) [a, b] = [b, a]; const key = (a * big + b) * 256 + cut, had = made.get(key); if (had !== undefined) return had; const k = (cut * wide - S[a]) / (S[b] - S[a]), id = S.length; for (const [A, per] of [[P, 3], [N, 3], [T, 2]]) for (let q = 0; q < per; q++) A.push(A[per * a + q] + (A[per * b + q] - A[per * a + q]) * k); S.push(cut * wide); made.set(key, id); return id; };
  const fan = (g) => { for (let q = 2; q < g.length; q++) if (g[0] !== g[q - 1] && g[q - 1] !== g[q] && g[0] !== g[q]) I.push(g[0], g[q - 1], g[q]); };
  for (let t = 0; t < J.length; t += 3) {
    const a0 = J[t], b0 = J[t + 1], c0 = J[t + 2], lo = Math.min(S[a0], S[b0], S[c0]), hi = Math.max(S[a0], S[b0], S[c0]); if (Math.floor(lo / wide) === Math.floor(hi / wide)) { I.push(a0, b0, c0); continue; }   // most of a fine body's: in one strip as they are
    let rest = [a0, b0, c0];
    for (let cut = Math.floor(lo / wide) + 1; cut * wide < hi - 1e-9 && rest.length > 2; cut++) { const line = cut * wide, below = [], above = []; if (line - lo < 1e-9) continue;
      for (let q = 0; q < rest.length; q++) { const a = rest[q], b = rest[(q + 1) % rest.length], da = S[a] - line, db = S[b] - line; if (da <= 1e-9) below.push(a); if (da >= -1e-9) above.push(a); if ((da < -1e-9 && db > 1e-9) || (da > 1e-9 && db < -1e-9)) { const m = between(a, b, cut); below.push(m); above.push(m); } }
      fan(below); rest = above; if (S.length > MOST) return null; }
    fan(rest);
  }
  return S.length > MOST ? null : { n: S.length, was: n, positions: Float32Array.from(P), normals: Float32Array.from(N), uvs: Float32Array.from(T), indices: Uint32Array.from(I) };
}

/** Where a part's corners are on the flat sheet: (a, s) = m uv + t. The sheet's own size from its triangles, which the body only bends; its turn and its place from those near its middle. along: s of each corner */
function flatOf({ positions: P, uvs: T, indices: I }, along, c, U, N, R, L, long) {
  const F = [0, 0, 0], sum = [0, 0, 0, 0], len = [0, 0]; let A = 0, W = 0, x = 0, y = 0;
  for (let t = 0; t < I.length; t += 3) { const i = I[t], j = I[t + 1], k = I[t + 2], u1 = T[2 * j] - T[2 * i], v1 = T[2 * j + 1] - T[2 * i + 1], u2 = T[2 * k] - T[2 * i], v2 = T[2 * k + 1] - T[2 * i + 1], D = u1 * v2 - u2 * v1, w = Math.abs(D); if (w < 1e-10) continue; A += w; on(L, along[i], F); const C = Math.cos(F[2]), S = Math.sin(F[2]), near = w / (1 + ((along[i] - L.mid) / long * 6) ** 2);
    [[v2 / D, -v1 / D], [-u2 / D, u1 / D]].forEach(([p, q], d) => { const g = [0, 1, 2].map((n) => (P[3 * j + n] - P[3 * i + n]) * p + (P[3 * k + n] - P[3 * i + n]) * q); len[d] += w * Math.hypot(...g); sum[2 * d] += near * dot(g, R); sum[2 * d + 1] += near * (dot(g, U) * C + dot(g, N) * S); }); }
  if (!A) return null; const m = [0, 1].flatMap((d) => { const l = Math.hypot(sum[2 * d], sum[2 * d + 1]) || 1; return [sum[2 * d] / l * len[d] / A, sum[2 * d + 1] / l * len[d] / A]; });
  for (let i = 0; i < along.length; i++) { const a = (P[3 * i] - c[0]) * R[0] + (P[3 * i + 1] - c[1]) * R[1] + (P[3 * i + 2] - c[2]) * R[2], s = along[i], w = 1 / (1 + 40 * (a * a + (s - L.mid) ** 2) / (long * long)) ** 2; W += w; x += w * (a - m[0] * T[2 * i] - m[2] * T[2 * i + 1]); y += w * (s - m[1] * T[2 * i] - m[3] * T[2 * i + 1]); }
  return [...m, x / W, y / W];
}

export function sheetOf(parts, { up, hit, eye = null }) {
  parts = parts.filter((p) => p.indices.length); const all = parts.reduce((n, p) => n + p.positions.length / 3, 0); if (!all || all > MOST) return null;
  // its middle, and the way it faces there: the spot nearest the mean of it that looks at whoever watches, and what lies round that. The mean of all its faces would point into the car where it runs round a nose
  const mean = [0, 0, 0], lo3 = [Infinity, Infinity, Infinity], hi3 = [-Infinity, -Infinity, -Infinity]; for (const { positions: P } of parts) for (let i = 0; i < P.length; i++) { const v = P[i], q = i % 3; mean[q] += v / all; if (v < lo3[q]) lo3[q] = v; if (v > hi3[q]) hi3[q] = v; } const wide3 = Math.hypot(...hi3.map((v, q) => v - lo3[q])) || 0.001;
  const c = [...mean], face = [0, 0, 0]; let near = Infinity; for (const { positions: P, normals: M } of parts) for (let i = 0; i < P.length; i += 3) { const d = Math.hypot(P[i] - mean[0], P[i + 1] - mean[1], P[i + 2] - mean[2]), to = eye ? [eye[0] - P[i], eye[1] - P[i + 1], eye[2] - P[i + 2]] : M.subarray(i, i + 3), seen = (to[0] * M[i] + to[1] * M[i + 1] + to[2] * M[i + 2]) / (Math.hypot(to[0], to[1], to[2]) || 1), e = d + (seen > 0.15 ? 0 : 2 * wide3); if (e < near) { near = e; c[0] = P[i]; c[1] = P[i + 1]; c[2] = P[i + 2]; for (let q = 0; q < 3; q++) face[q] = M[i + q]; } }
  const first3 = [...face], round = [0, 0, 0]; for (const { positions: P, normals: M } of parts) for (let i = 0; i < P.length; i += 3) { const d = Math.hypot(P[i] - c[0], P[i + 1] - c[1], P[i + 2] - c[2]) / (0.15 * wide3), w = M[i] * first3[0] + M[i + 1] * first3[1] + M[i + 2] * first3[2] > 0.3 ? 1 / (1 + d * d) ** 2 : 0; for (let q = 0; q < 3; q++) round[q] += w * M[i + q]; }
  const M0 = unit(round) || unit(first3); if (!M0) return null;
  // out: square to the plane that lies best through all of it that faces that way, or a long word flies edge-on where the body turns under its middle. What is too narrow to say goes by the way its middle faces
  const Q = [0, 0, 0, 0, 0, 0], g = [0, 0, 0]; let seen3 = 0; const faces = (M, i) => M[i] * M0[0] + M[i + 1] * M0[1] + M[i + 2] * M0[2] > 0.25; for (const { positions: P, normals: M } of parts) for (let i = 0; i < P.length; i += 3) if (faces(M, i)) { seen3++; for (let q = 0; q < 3; q++) g[q] += P[i + q]; } for (let q = 0; q < 3; q++) g[q] /= seen3 || 1;
  for (const { positions: P, normals: M } of parts) for (let i = 0; i < P.length; i += 3) if (faces(M, i)) { const x = P[i] - g[0], y = P[i + 1] - g[1], z = P[i + 2] - g[2]; Q[0] += x * x; Q[1] += y * y; Q[2] += z * z; Q[3] += x * y; Q[4] += x * z; Q[5] += y * z; } const all3 = Q[0] + Q[1] + Q[2] || 1;
  let N = M0; for (let r = 0; r < 60; r++) { const [x, y, z] = N, k = 0.12 * all3 * dot(N, M0); N = unit([all3 * x - (Q[0] * x + Q[3] * y + Q[4] * z) + k * M0[0], all3 * y - (Q[3] * x + Q[1] * y + Q[5] * z) + k * M0[1], all3 * z - (Q[4] * x + Q[5] * y + Q[2] * z) + k * M0[2]]) || M0; } if (dot(N, M0) < 0.5) N = M0;
  const U = unit(up.map((v, k) => v - N[k] * dot(up, N))) || unit([0, 1, 0].map((v, k) => v - N[k] * N[1])) || unit([0, 0, 1].map((v, k) => v - N[k] * N[2])), R = cross(U, N);
  const spots = [], every = Math.max(1, Math.floor(all / 1500)); let lo = Infinity, hi = -Infinity, left = Infinity, right = -Infinity, i = 0;
  for (const { positions: P } of parts) for (let k = 0; k < P.length; k += 3) { const d = [P[k] - c[0], P[k + 1] - c[1], P[k + 2] - c[2]], y = dot(d, U), a = dot(d, R); if (i++ % every === 0) spots.push(y, dot(d, N)); lo = Math.min(lo, y); hi = Math.max(hi, y); left = Math.min(left, a); right = Math.max(right, a); }
  const L = lineOf(c, U, N, hit, spots, Math.max(hi - lo, 0.004), Math.atan2(-dot(M0, U), dot(M0, N))), F = [0, 0, 0], got = [0, 0];
  const alongOf = (P) => { const s = new Float64Array(P.length / 3); got[0] = L.n >> 1; for (let k = 0; k < s.length; k++) { const x = P[3 * k] - c[0], y = P[3 * k + 1] - c[1], z = P[3 * k + 2] - c[2]; rowAt(L, x * U[0] + y * U[1] + z * U[2], x * N[0] + y * N[1] + z * N[2], got[0], got); s[k] = got[1]; } return s; };
  const first = parts.map((p) => alongOf(p.positions)); let foot = Infinity, top = -Infinity; for (const s of first) for (const v of s) { if (v < foot) foot = v; if (v > top) top = v; } const high = Math.max(top - foot, 1e-3);
  const cut = parts.map((p, k) => strips(p, first[k].map((v) => v - foot), high / ROWS)); if (cut.some((q) => !q) || cut.reduce((n, q) => n + q.n, 0) > MOST) return null;
  // each corner against its own row: s along the line, a across, and u, n in the row's own two directions; the same for the way it faces
  const sheets = new Map(); cut.forEach((q, k) => { const of = parts[k].of === undefined ? k : parts[k].of, I = q.indices, T = q.uvs; let area = 0; for (let t = 0; t < I.length; t += 3) area += Math.abs((T[2 * I[t + 1]] - T[2 * I[t]]) * (T[2 * I[t + 2] + 1] - T[2 * I[t] + 1]) - (T[2 * I[t + 2]] - T[2 * I[t]]) * (T[2 * I[t + 1] + 1] - T[2 * I[t] + 1])); q.of = of; q.lift = k * LIFT; const had = sheets.get(of); if (!had || area > had.area) sheets.set(of, { q, area }); });   // (told by the largest part of each)
  for (const sh of sheets.values()) sh.f = flatOf(sh.q, alongOf(sh.q.positions), c, U, N, R, L, Math.max(high, right - left));
  for (const q of cut) { const s = alongOf(q.positions), own = q.own = new Float32Array(PER * q.n), { f } = sheets.get(q.of);
    for (let k = 0; k < q.n; k++) { const x = q.positions[3 * k] - c[0], y = q.positions[3 * k + 1] - c[1], z = q.positions[3 * k + 2] - c[2], X = q.normals[3 * k], Y = q.normals[3 * k + 1], Z = q.normals[3 * k + 2]; on(L, s[k], F); const C = Math.cos(F[2]), D = Math.sin(F[2]), py = x * U[0] + y * U[1] + z * U[2] - F[0], pz = x * N[0] + y * N[1] + z * N[2] - F[1], ny = X * U[0] + Y * U[1] + Z * U[2], nz = X * N[0] + Y * N[1] + Z * N[2];
      const o = PER * k; own[o] = s[k]; own[o + 1] = x * R[0] + y * R[1] + z * R[2]; own[o + 2] = py * C + pz * D; own[o + 3] = pz * C - py * D; own[o + 4] = X * R[0] + Y * R[1] + Z * R[2]; own[o + 5] = ny * C + nz * D; own[o + 6] = nz * C - ny * D; const u = q.uvs[2 * k], v = q.uvs[2 * k + 1]; own[o + 7] = f ? f[0] * u + f[2] * v + f[4] : own[o + 1]; own[o + 8] = f ? f[1] * u + f[3] * v + f[5] : s[k]; } }
  return { parts: cut, L, c, U, N, R, foot, top, high, wide: right - left, mid: c, n: N, size: clamp(Math.sqrt(high * Math.max(right - left, high)), high, 3 * high) / 2, table: new Float64Array(4 * (TABLE + 1)) };
}

/** move: { line: m along from the foot, where it bends; off: what is above that has let go, else what is below hangs free; angle, r: the roll; shift: [x, y, z] of the whole; air: 0..1, how flat the whole of it is, over what each row is by itself; loose: how high the free half of it stands off, m } */
export function bent(S, { line, off, angle, r, shift, air }, k, to) {
  const { L, c, U, N, R, table: W } = S, q = S.parts[k], F = [0, 0, 0], at = S.foot + line, [sx, sy, sz] = shift, still = !sx && !sy && !sz, per = TABLE / S.high, free = SOFT * S.high; on(L, at, F); const y0 = F[0], z0 = F[1], a0 = F[2];
  if (!k) for (let i = 0; i <= TABLE; i++) { const s = S.foot + i / per, d = off ? s - at : at - s; if (d <= 0) { on(L, s, F); W[4 * i] = F[0]; W[4 * i + 1] = F[1]; W[4 * i + 2] = Math.cos(F[2]); W[4 * i + 3] = Math.sin(F[2]); continue; }
    const b = Math.min(d / r, angle), rest = Math.max(0, d - r * angle), go = (r * Math.sin(b) + rest * Math.cos(b)) * (off ? 1 : -1), lift = r * (1 - Math.cos(b)) + rest * Math.sin(b), C = Math.cos(a0), D = Math.sin(a0), a = a0 + (off ? b : -b); W[4 * i] = y0 + C * go - D * lift; W[4 * i + 1] = z0 + D * go + C * lift; W[4 * i + 2] = Math.cos(a); W[4 * i + 3] = Math.sin(a); }
  const P = to.positions, M = to.normals, O = q.own;
  for (let i = 0; i < q.n; i++) { const o = PER * i, p = 3 * i, s0 = O[o]; if (still && (off ? s0 <= at : s0 >= at)) { for (let j = 0; j < 3; j++) { P[p + j] = q.positions[p + j]; M[p + j] = q.normals[p + j]; } continue; }
    const h = clamp((off ? s0 - at : at - s0) / free), e = Math.max(air, h * h * (3 - 2 * h)), l = 1 - e, s = s0 + (O[o + 8] - s0) * e, g = clamp((s - S.foot) * per, 0, TABLE), j = Math.min(TABLE - 1, g | 0), w = g - j, t = 4 * j, y1 = W[t] + (W[t + 4] - W[t]) * w, z1 = W[t + 1] + (W[t + 5] - W[t + 1]) * w, C = W[t + 2] + (W[t + 6] - W[t + 2]) * w, D = W[t + 3] + (W[t + 7] - W[t + 3]) * w;
    const past = (s - S.foot) - g / per, a = O[o + 1] + (O[o + 7] - O[o + 1]) * e, u = O[o + 2] * l + past, v = O[o + 3] * l + q.lift * e, y = y1 + u * C - v * D, z = z1 + u * D + v * C, n1 = O[o + 4] * l, n2 = O[o + 5] * l, n3 = O[o + 6] * l + e, w1 = 1 / (Math.hypot(n1, n2, n3) || 1), na = n1 * w1, ny = (n2 * C - n3 * D) * w1, nz = (n2 * D + n3 * C) * w1;
    P[p] = c[0] + R[0] * a + U[0] * y + N[0] * z + sx; P[p + 1] = c[1] + R[1] * a + U[1] * y + N[1] * z + sy; P[p + 2] = c[2] + R[2] * a + U[2] * y + N[2] * z + sz; M[p] = R[0] * na + U[0] * ny + N[0] * nz; M[p + 1] = R[1] * na + U[1] * ny + N[1] * nz; M[p + 2] = R[2] * na + U[2] * ny + N[2] * nz; }
}

const mixed = ({ R, U, N }, a, u, n) => [0, 1, 2].map((k) => R[k] * a + U[k] * u + N[k] * n);
/** Brought in from above and nearer, set down along its top edge, and rolled down from there. room: how far off whoever looks is; it never comes past them. */
export function laying(S, time, room = Infinity) {
  const t = time / LAY; if (t >= 1) return null; const h = S.high / 2, k = Math.min(S.size, 0.45, 0.14 * room), a = clamp(t / 0.5), e = smooth(clamp((t - 0.44) / 0.56)), w = (1 - a) ** 2.4, down = 1 - smooth(clamp((t - 0.36) / 0.12)), angle = 0.75 * (1 - 0.55 * e), r = 0.38 * h, line = S.high * (1 - e), free = line;
  return { line, off: false, angle, r, shift: mixed(S, 1.2 * k * w, 4.2 * k * w, 3.2 * k * w + 0.38 * Math.min(h, k) * down), air: down, loose: 0.5 * free * Math.sin(angle) + 3.2 * k * w + 0.38 * Math.min(h, k) * down };
}
/** Torn off from the top: what has let go folds back and down over the rest, and once all of it is off it drops, clear of the car, until it is under `floor`. aside: a level direction that leads off the car. */
export function tearing(S, time, floor, aside = [0, 0, 0]) {
  const t = time / RIP, h = S.high / 2, b = clamp(t / 0.72), e = b * b * (0.55 + 0.45 * b), f = Math.max(0, time - 0.66 * RIP), flat = clamp(S.N[1]), shift = [0, 1, 2].map((k) => S.N[k] * (1.1 + 1.6 * Math.min(h, 0.6)) * f + aside[k] * 3.4 * flat * f + S.R[k] * 0.35 * f); shift[1] -= 6.5 * f * f; if (f > 1.2 || S.c[1] + shift[1] + S.high < floor) return null;
  return { line: S.high * (1 - 1.02 * e), off: true, angle: 2.75, r: (0.13 + 0.12 * e) * h, shift, air: smooth(clamp(f / 0.12)), loose: 0.2 * h * e + 0.4 * Math.hypot(...shift) };
}

export function together(list) {
  const near = (a, b) => { const by = 0.12 * Math.max(...[a, b].map(({ box }) => Math.hypot(...box.hi.map((v, k) => v - box.lo[k])))); return dot(a.n, b.n) > 0.2 && [0, 1, 2].every((k) => a.box.lo[k] <= b.box.hi[k] + by && b.box.lo[k] <= a.box.hi[k] + by); };
  const left = new Set(list.keys()), out = []; while (left.size) { const g = [left.values().next().value]; left.delete(g[0]); for (let q = 0; q < g.length; q++) for (const i of [...left]) if (near(list[g[q]], list[i])) { left.delete(i); g.push(i); } out.push(g.sort((a, b) => a - b)); } return out;
}
