// app/home/world/areas/drift/ribbon.js: THE SHAPE OF THE DRIFT TRACK'S TAR: every way in pieces some EACH m long, each { pos, nor, lap, wear, side, index, middle, radius, way }, about `from`. Pure: lay_worker.js works it
// out beside the page, node checks it.
//   shapes(from)     all the pieces      lap, wear, side: what the race circuit's tar (areas/circuit/laid.js tarOf) reads at each point
// ONE SURFACE. Where a later way comes to an earlier one its tar is cut along that one's own edge, and the cut's points lie ON that edge, at its height: there is no lip and nothing lies double. Beside the tar goes a verge, and
// a skirt down under the ground, and the verge is a kerb where kerbsOf says so; both stop at any other way's tar, so one verge runs round the outside of a join. No edge line is painted where another way's tar goes on.
import { WAYS, nearest, topOf } from '../../outside/drift_line.js';

const EACH = 160, VERGE = 1.2, SKIRT = 3.4, CELL = 16, WIDE = 1 / 100, HAIR = 1e-7;   // WIDE: a bend tighter than this has a row every 2 m, and so has a way beside an earlier one, else every 4

// THE KERBS of a way, point by point, [left, right]: inside a bend under BEND m, and outside only at the very tightest. A kink of a few metres gets none, two bends close together share one, and none on the ring, which is one bend all round
const KERBED = ['the lap', 'the canyon line', 'the inside line', 'out of the circle', 'the cut'], BEND = 60, TIGHTEST = 34, JOIN = 14, LEAST = 8, LEAD = 5;   // m
export function kerbsOf(W) {
  const n = W.p.length, none = new Uint8Array(n); if (!KERBED.includes(W.name)) return [none, none];
  return [-1, 1].map((g) => { const runs = [], out = new Uint8Array(n);
    W.bend.forEach((b, i) => { if (!(b * g > 1 / BEND || -b * g > 1 / TIGHTEST)) return; const last = runs[runs.length - 1]; if (last && W.s[i] - W.s[last[1]] < JOIN) last[1] = i; else runs.push([i, i]); });
    for (const [a, b] of runs) if (W.s[b] - W.s[a] >= LEAST) W.s.forEach((s, i) => { if (s > W.s[a] - LEAD && s < W.s[b] + LEAD) out[i] = 1; }); return out; });
}
// a way's rows, and beside which of its edges another way's tar lies. off: metres from its edge to an earlier way's tar; there the black that the wheels leave runs out, or it would end in a saw's edge at the cut
function rowsOf(W) {
  const kerb = kerbsOf(W), n = W.p.length, off = W.p.map(([x, z], i) => Math.min(20, ...WAYS.filter((X) => X.rank < W.rank).map((X) => { const q = nearest(X, x, z, 30); return q ? q.e - W.half[i] : 20; }))), at = (i) => (W.closed ? ((i % (n - 1)) + n - 1) % (n - 1) : Math.min(n - 1, Math.max(0, i))), pick = []; for (let i = 0; i < n; i++) if (i % 2 === 0 || i === n - 1 || kerb[0][i] || kerb[1][i] || Math.abs(W.bend[i]) > WIDE || off[i] < 14) pick.push(i);
  return pick.map((i) => { const a = W.p[at(i - 1)], b = W.p[at(i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], h = W.half[i], xz = (v) => [W.p[i][0] - t[1] * v, W.p[i][1] + t[0] * v], open = [-1, 1].map((g) => { const [x, z] = xz(g * (h + 0.6)); return WAYS.some((X) => { if (X === W) return false; const q = nearest(X, x, z, 14); return q && q.e < 0; }); });
    return { s: W.s[i], t, h, xz, open, kerb: [kerb[0][i], kerb[1][i]], line: Math.max(-1, Math.min(1, W.bend[i] * 45)) * (h - 2.6) * 0.6, rubber: (0.35 + 0.5 * Math.min(1, Math.abs(W.bend[i]) * 38)) * Math.min(1, Math.max(0, (off[i] + 2) / 10)) }; });
}
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i].x * q.z - q.x * p[i].z; } return a / 2; };
const between = (a, b, t) => { const o = {}; for (const k in a) o[k] = a[k] + (b[k] - a[k]) * t; return o; };
// what of a polygon lies outside a four-sided piece of another way's tar. Its sides run round, inside to the left; one that is that tar's own edge has the heights of its two ends (own), and a point cut there gets its height from them. Those two come last: what is left by then lies between two of that tar's rows, so no point is cut past the end of the edge that gives its height
function less(poly, Q) {
  const out = []; let rest = poly;
  for (const { a, b, own } of Q.sides) { const d = rest.map((p) => (b[0] - a[0]) * (p.z - a[1]) - (b[1] - a[1]) * (p.x - a[0])), off = [], on = [];
    rest.forEach((p, i) => { const j = (i + 1) % rest.length, q = rest[j]; if (d[i] >= -HAIR) on.push(p); if (d[i] <= HAIR) off.push(p); if ((d[i] > HAIR && d[j] < -HAIR) || (d[i] < -HAIR && d[j] > HAIR)) { const c = between(p, q, d[i] / (d[i] - d[j])); if (own) { const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = Math.min(1, Math.max(0, ((c.x - a[0]) * (b[0] - a[0]) + (c.z - a[1]) * (b[1] - a[1])) / l)); c.y = own[0] + (own[1] - own[0]) * t; } on.push(c); off.push(c); } });
    if (off.length > 2 && Math.abs(area(off)) > 1e-5) out.push(off); if (on.length < 3 || Math.abs(area(on)) < 1e-5) return out; rest = on; }
  return out;
}
const box = (p) => [Math.min(...p.map((q) => q.x)), Math.max(...p.map((q) => q.x)), Math.min(...p.map((q) => q.z)), Math.max(...p.map((q) => q.z))];

export function shapes(from) {
  const all = WAYS.map((W) => ({ W, rows: rowsOf(W) })), cells = new Map();
  // every way's tar, in the squares it lies in, for the later ones to be cut by
  for (const { W, rows } of all) { for (const r of rows) r.edge = [-1, 1].map((g) => { const [x, z] = r.xz(g * r.h); return [x, z, topOf(W, x, z)]; });
    for (let i = 0; i + 1 < rows.length; i++) { const [a, b] = [rows[i].edge, rows[i + 1].edge], c = [[a[0], b[0], true], [b[0], b[1]], [b[1], a[1], true], [a[1], a[0]]]; let turn = 0; for (const [p, q] of c) turn += p[0] * q[1] - q[0] * p[1];
      const Q = { rank: W.rank, sides: (turn > 0 ? c : c.map(([p, q, o]) => [q, p, o]).reverse()).map(([p, q, o]) => ({ a: p, b: q, own: o && [p[2], q[2]] })).sort((p, q) => (p.own ? 1 : 0) - (q.own ? 1 : 0)) }, x = [...a, ...b].map((p) => p[0]), z = [...a, ...b].map((p) => p[1]); Q.box = [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)];
      for (let u = Math.floor(Q.box[0] / CELL); u <= Math.floor(Q.box[1] / CELL); u++) for (let v = Math.floor(Q.box[2] / CELL); v <= Math.floor(Q.box[3] / CELL); v++) { const k = u * 10000 + v; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(Q); } } }
  const trim = (poly, by) => { const [x0, x1, z0, z1] = box(poly), seen = new Set(); let parts = [poly]; for (let u = Math.floor(x0 / CELL); u <= Math.floor(x1 / CELL); u++) for (let v = Math.floor(z0 / CELL); v <= Math.floor(z1 / CELL); v++) for (const Q of cells.get(u * 10000 + v) || []) { if (seen.has(Q) || !by(Q) || Q.box[0] > x1 || Q.box[1] < x0 || Q.box[2] > z1 || Q.box[3] < z0) continue; seen.add(Q); parts = parts.flatMap((p) => less(p, Q)); } return parts; };
  return all.flatMap(({ W, rows }) => { const cuts = [0]; rows.forEach((r, i) => { if (i === rows.length - 1 || r.s - rows[cuts[cuts.length - 1]].s >= EACH) if (i) cuts.push(i); }); const out = [];
    // across: from the left, three points beside the tar, the tar's, three beside it
    const row = (r) => { const M = W.rank ? [-1, -0.5, 0, 0.5, 1] : [-1, 0, 1], mark = (v, y, [x, z], side) => ({ x, z, y, v, s: r.s, half: r.h + (r.open[v < 0 ? 0 : 1] && Math.abs(v) >= r.h - 0.01 ? 1 : 0), line: r.line, rubber: r.rubber, beside: side ? 1 : 0, kerb: side ? r.kerb[v < 0 ? 0 : 1] : 0, tx: r.t[0], tz: r.t[1] });
      const tar = M.map((k) => { const p = r.xz(k * r.h); return mark(k * r.h, Math.abs(k) === 1 ? r.edge[k < 0 ? 0 : 1][2] : topOf(W, ...p), p); }), by = [0, 1].map((g) => { const k = g ? 1 : -1, y = r.edge[g][2]; return [[0, 0], [VERGE, -0.05], [SKIRT, -0.5]].map(([o, d]) => mark(k * (r.h + o), y + d, r.xz(k * (r.h + o)), true)); }); return { tar, by }; };
    for (let c = 0; c + 1 < cuts.length; c++) { const part = rows.slice(cuts[c], cuts[c + 1] + 1).map(row), pts = [], index = [], known = new Map();
      const put = (p) => { const k = `${Math.round(p.x * 1e4)},${Math.round(p.z * 1e4)},${Math.round(p.y * 1e4)},${p.beside > 0.5 ? 1 : 0},${Math.round(p.half * 100)}`; let i = known.get(k); if (i === undefined) { known.set(k, i = pts.length); pts.push(p); } return i; };
      const lay = (poly, beside) => { for (const q of trim(poly, (Q) => (beside ? Q.rank !== W.rank : Q.rank < W.rank))) { const up = area(q) < 0 ? q : [...q].reverse(), ix = up.map(put); for (let k = 1; k + 1 < ix.length; k++) if (ix[0] !== ix[k] && ix[k] !== ix[k + 1] && ix[0] !== ix[k + 1]) index.push(ix[0], ix[k], ix[k + 1]); } };
      const strip = (a, b, beside) => { for (let k = 0; k + 1 < a.length; k++) { lay([a[k], a[k + 1], b[k + 1]], beside); lay([a[k], b[k + 1], b[k]], beside); } };
      for (let i = 0; i + 1 < part.length; i++) { strip(part[i].tar, part[i + 1].tar, false); for (const g of [0, 1]) strip(part[i].by[g], part[i + 1].by[g], true); }
      if (!index.length) continue;   // all of it lies in an earlier way's tar
      const n = pts.length, pos = new Float32Array(3 * n), nor = new Float32Array(3 * n), lap = new Float32Array(4 * n), wear = new Float32Array(4 * n), side = new Float32Array(2 * n), G = new Float64Array(3 * n);
      for (let k = 0; k < index.length; k += 3) { const [a, b, d] = [pts[index[k]], pts[index[k + 1]], pts[index[k + 2]]], u = [b.x - a.x, b.y - a.y, b.z - a.z], w = [d.x - a.x, d.y - a.y, d.z - a.z], m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (let q = 0; q < 3; q++) for (let e = 0; e < 3; e++) G[3 * index[k + q] + e] += m[e]; }
      // the tar's light goes by the surface and not by the cut pieces, which are of every shape: how it slopes there, asked half a metre in from the way's edge, where it is still whole
      pts.forEach((p, i) => { if (p.beside > 0.5) return; const o = Math.sign(p.v) * Math.min(Math.abs(p.v), 0.5), x = p.x + p.tz * o, z = p.z - p.tx * o, g = (a, b) => topOf(W, x + a, z + b); G.set([g(-0.25, 0) - g(0.25, 0), 0.5, g(0, -0.25) - g(0, 0.25)], 3 * i); });
      pts.forEach((p, i) => { const l = Math.hypot(G[3 * i], G[3 * i + 1], G[3 * i + 2]) || 1, t = Math.hypot(p.tx, p.tz) || 1; pos.set([p.x - from[0], p.y - from[1], p.z - from[2]], 3 * i); nor.set([G[3 * i] / l, G[3 * i + 1] / l || 1, G[3 * i + 2] / l], 3 * i); lap.set([p.v, p.s, p.half, p.line], 4 * i); wear.set([p.rubber, 0, p.kerb, p.beside], 4 * i); side.set([-p.tz / t, p.tx / t], 2 * i); });
      const [x0, x1, z0, z1] = box(pts), ys = pts.map((p) => p.y), middle = [(x0 + x1) / 2 - from[0], (Math.min(...ys) + Math.max(...ys)) / 2 - from[1], (z0 + z1) / 2 - from[2]]; let radius = 0; for (const p of pts) radius = Math.max(radius, Math.hypot(p.x - from[0] - middle[0], p.y - from[1] - middle[1], p.z - from[2] - middle[2]));
      out.push({ way: W.name, pos, nor, lap, wear, side, index: new Uint32Array(index), middle, radius: radius + 4 }); }
    return out; });
}
