// worldcover.js: WHAT LIES RIGHT BEHIND SOMETHING ELSE IS TAKEN OUT. A painted board a finger's breadth before a brick wall, letters on their board: the hub tells such faces apart at any distance. The game's depth is
// coarse far off (with a near plane at 0.1 m two faces 1 cm apart are one from some 130 m on), so there the wall and the board show by turns as one drives past. Nobody ever sees the wall there, so it goes.
//
//   uncovered(pieces, { gap }) -> pieces     a place's pieces (worldplace.js), all of one version. Where a face of one piece covers a face of another that looks the same way, `gap` metres behind it or less, the covered part is cut out of
//                                           the one behind. Pieces with nothing to cut come back as they were
//   countOf(before, after)    -> { faces, area }   how many triangles more, and how many square metres were taken out
//
// WHAT IS LEFT. A rim of RIM metres under the edge of what covers: narrower than a dot of the picture where the two could change places. A plate that stands free before its wall hides less of it from the side: there the rim is LEAN times
// the gap. Of two faces in one plane the smaller one is kept, as the one put on last; that goes for two of one material as well (the bars of a letter), for each has its own grain and shade. Nothing see-through covers anything, and what is seen from both sides is never cut.
'use strict';
const GAP = 0.12, RIM = 0.004, LEAN = 2.5, SAME = 0.0003, SMALL = 0.05, LEAST = 0.05, SEEN = 6.5, CELL = 2, LEVEL = 0.9995, MOST = 600;   // m; m; times; m: one plane; m2: what is smaller covers nothing worth a cut; the same; m2 for each metre of gap: at the distance where that gap is lost, four dots of a screen; m; how parallel; parts one triangle may fall into
const CARRIED = ['positions', 'normals', 'uvs', 'lap', 'wear', 'homeL', 'homeT', 'hue'];
const solid = (p) => !p.clear && !/\+clear/.test(p.materialKey) && !p.leafy && p.leafCut === undefined && !p.mark && !p.sheet && !(p.print && p.print.cut) && p.is !== 'water' && p.materialKey !== 'water';

const near = (v) => Math.round(v * 1000), minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const joiner = () => { const up = []; const top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; return { add: () => up.push(up.length) - 1, top, join: (a, b) => { a = top(a); b = top(b); if (a !== b) up[b] = a; } }; };
const areaOf = (q) => { let s = 0; for (let i = 1; i + 1 < q.length; i++) s += (q[i][0] - q[0][0]) * (q[i + 1][1] - q[0][1]) - (q[i + 1][0] - q[0][0]) * (q[i][1] - q[0][1]); return s / 2; };
// what of a polygon lies to the left of the line a -> b, `off` metres farther in
function leftOf(q, a, b, off = 0) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!(l > 1e-9)) return q; const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, d = (p) => (p[0] - a[0]) * nx + (p[1] - a[1]) * ny - off, out = [];
  for (let i = 0; i < q.length; i++) { const p = q[i], r = q[(i + 1) % q.length], e = d(p), f = d(r); if (e >= 0) out.push(p); if ((e > 0 && f < 0) || (e < 0 && f > 0)) { const t = e / (e - f); out.push(p.map((v, k) => v + (r[k] - v) * t)); } } return out.length > 2 ? out : [];
}
const drawnIn = (q, off) => { let out = q; for (let i = 0; i < q.length && out.length; i++) out = leftOf(out, q[i], q[(i + 1) % q.length], off); return out; };
// a polygon less a convex one: the parts outside it
function less(q, hole) {
  const out = []; let left = q; for (let i = 0; i < hole.length && left.length; i++) { const a = hole[i], b = hole[(i + 1) % hole.length], away = leftOf(left, b, a); if (away.length && Math.abs(areaOf(away)) > 1e-7) out.push(away); left = leftOf(left, a, b); }
  return left.length && Math.abs(areaOf(left)) > 1e-7 ? out : null;   // null: they do not meet
}

// the outline of triangles that lie in one plane and hang together, where it is convex; else each for itself
function outlines(tris) {
  if (tris.length === 1) return tris; const at = new Map(), id = (p) => { const k = `${near(p[0])},${near(p[1])}`; if (!at.has(k)) at.set(k, p); return k; }, edges = new Map();
  for (const t of tris) for (let i = 0; i < 3; i++) { const a = id(t[i]), b = id(t[(i + 1) % 3]); if (edges.has(`${b}|${a}`)) edges.delete(`${b}|${a}`); else edges.set(`${a}|${b}`, [a, b]); }
  const next = new Map(); for (const [a, b] of edges.values()) { if (next.has(a)) return tris; next.set(a, b); } if (!next.size) return tris;
  const from = next.keys().next().value, loop = [from]; for (let k = next.get(from); k !== from; k = next.get(k)) { if (k === undefined || loop.length > next.size) return tris; loop.push(k); } if (loop.length !== next.size) return tris;
  const q = loop.map((k) => at.get(k)); for (let i = 0; i < q.length; i++) { const [a, b, c] = [q[i], q[(i + 1) % q.length], q[(i + 2) % q.length]]; if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < -1e-6) return tris; } return [q];
}

// every triangle with its plane; and of each piece which hang together
function facesOf(pieces) {
  const faces = [], floor = new Map(); pieces.forEach((p, i) => { const { positions: P, indices: I } = p, ids = new Map(), J = joiner(), of = (v) => { const k = `${near(P[3 * v])},${near(P[3 * v + 1])},${near(P[3 * v + 2])}`; let n = ids.get(k); if (n === undefined) ids.set(k, n = J.add()); return n; }, own = [];
    for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], pts = v.map((q) => [P[3 * q], P[3 * q + 1], P[3 * q + 2]]), n = cross(minus(pts[1], pts[0]), minus(pts[2], pts[0])), l = Math.hypot(...n), ids3 = v.map(of); J.join(ids3[0], ids3[1]); J.join(ids3[0], ids3[2]); if (!(l > 1e-9)) continue; const N = n.map((q) => q / l); own.push({ i, t, pts, n: N, d: dot(N, pts[0]), area: l / 2, body: ids3[0] }); }
    for (const f of own) { f.body = `${i}:${J.top(f.body)}`; faces.push(f); } });
  return { faces, floor };
}

// how far a body goes behind a plane: deepest(faces, gap) -> (n, d) -> metres, right to `gap`; what goes deeper only says so. A rock is one body of a hundred thousand planes, and all its points for each of them took
// minutes a place: they lie in boxes in boxes here, and a box that is not behind is not opened
const LEAF = 24;
function deepest(faces, gap) {
  let P = null, order = null, root = null;
  const box = (from, to) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = from; i < to; i++) for (let k = 0; k < 3; k++) { const v = P[3 * order[i] + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } return { from, to, lo, hi, parts: null }; };
  const split = (b) => { const wide = [0, 1, 2].map((k) => b.hi[k] - b.lo[k]), k = wide.indexOf(Math.max(...wide)), at = (b.lo[k] + b.hi[k]) / 2; let i = b.from, j = b.to - 1; while (i <= j) { if (P[3 * order[i] + k] < at) i++; else { const t = order[i]; order[i] = order[j]; order[j--] = t; } } return i > b.from && i < b.to ? [box(b.from, i), box(i, b.to)] : null; };
  const build = () => { P = new Float64Array(9 * faces.length); let o = 0; for (const f of faces) for (const q of f.pts) for (let k = 0; k < 3; k++) P[o++] = q[k]; order = Uint32Array.from({ length: 3 * faces.length }, (_, i) => i); root = box(0, order.length); const open = [root]; while (open.length) { const b = open.pop(); if (b.to - b.from > LEAF && (b.parts = split(b))) open.push(...b.parts); } };
  const least = (b, n, d) => (n[0] > 0 ? b.lo[0] : b.hi[0]) * n[0] + (n[1] > 0 ? b.lo[1] : b.hi[1]) * n[1] + (n[2] > 0 ? b.lo[2] : b.hi[2]) * n[2] - d - 1e-9;   // (a hair lower than any point in it, for the rounding)
  return (n, d) => { if (!root) build(); let deep = 0; const open = [[root, least(root, n, d)]];
    while (open.length && deep > -gap) { const [b, low] = open.pop(); if (low >= deep) continue; if (b.parts) { const [x, y] = b.parts.map((q) => [q, least(q, n, d)]); if (x[1] < y[1]) open.push(y, x); else open.push(x, y); continue; } for (let i = b.from; i < b.to; i++) { const o = 3 * order[i], v = n[0] * P[o] + n[1] * P[o + 1] + n[2] * P[o + 2] - d; if (v < deep) deep = v; } }
    return -deep; };
}

function uncovered(pieces, { gap = GAP } = {}) {
  const { faces } = facesOf(pieces), bodies = new Map(); for (const f of faces) { if (!bodies.has(f.body)) bodies.set(f.body, []); bodies.get(f.body).push(f); }
  const turn = (n) => n.map((v) => Math.round(v * 50)).join(), beside = (n) => { const out = new Set(); for (const x of [-0.2, 0.2]) for (const y of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) out.add([n[0] * 50 + x, n[1] * 50 + y, n[2] * 50 + z].map((v) => Math.round(v)).join()); return out; };
  const axes = (n) => { const u = Math.abs(n[1]) > 0.9 ? cross([1, 0, 0], n) : cross([0, 1, 0], n), l = Math.hypot(...u), U = u.map((v) => v / l); return [U, cross(n, U)]; }, cells = (pts, more) => { const lo = [0, 1, 2].map((k) => Math.floor((Math.min(...pts.map((p) => p[k])) - more) / CELL)), hi = [0, 1, 2].map((k) => Math.floor((Math.max(...pts.map((p) => p[k])) + more) / CELL)); return [lo, hi]; };
  // the covers: the plane faces of whatever is solid, as large as they hang together
  const covers = new Map(), put = (key, c) => { if (!covers.has(key)) covers.set(key, []); covers.get(key).push(c); };
  for (const own of bodies.values()) { const p = pieces[own[0].i]; if (!solid(p)) continue; const planes = new Map(), behind = deepest(own, gap); for (const f of own) { const k = `${turn(f.n)}|${Math.round(f.d * 2000)}`; if (!planes.has(k)) planes.set(k, []); planes.get(k).push(f); }
    for (const list of planes.values()) { const area = list.reduce((s, f) => s + f.area, 0); if (area < SMALL) continue; const { n, d } = list[0], [U, V] = axes(n), deep = behind(n, d);
      for (const q of outlines(list.map((f) => f.pts.map((x) => [dot(x, U), dot(x, V)])))) { if (areaOf(q) < SMALL / 4) continue; const c = { i: list[0].i, body: list[0].body, n, d, U, V, q, area, deep }, world = q.map(([a, b]) => [0, 1, 2].map((k) => U[k] * a + V[k] * b + n[k] * d)), [lo, hi] = cells(world, 0), key = turn(n); if ((hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1) > 4000) { put(`${key}|wide`, c); continue; } for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) put(`${key}|${x},${y},${z}`, c); } } }
  const size = new Map(); for (const f of faces) { const k = `${f.body}|${turn(f.n)}|${Math.round(f.d * 2000)}`; f.plane = k; size.set(k, (size.get(k) || 0) + f.area); }
  const cuts = new Map();   // piece -> triangle -> its parts
  for (const f of faces) { const p = pieces[f.i]; if (!solid(p) || p.both || p.print) continue; const [lo, hi] = cells(f.pts, gap), seen = new Set(), over = []; const take = (l) => { for (const c of l || []) { if (seen.has(c) || c.body === f.body) continue; seen.add(c); const like = pieces[c.i].materialKey === p.materialKey; if (dot(c.n, f.n) < LEVEL) continue; const off = Math.max(...f.pts.map((x) => c.d - dot(c.n, x))), least = Math.min(...f.pts.map((x) => c.d - dot(c.n, x))); if (off > gap || least < -SAME || (like && off > SAME) || c.area < Math.max(LEAST, SEEN * off)) continue; if (off <= SAME && !(c.area < size.get(f.plane) || (c.area === size.get(f.plane) && (c.i > f.i || (c.i === f.i && c.body > f.body))))) continue; over.push([c, off]); } };
    const many = (hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1); for (const key of beside(f.n)) { take(covers.get(`${key}|wide`)); if (many < 200000) for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) take(covers.get(`${key}|${x},${y},${z}`)); }
    if (!over.length) continue; let parts = null; const W = f.pts.map((_, k) => [0, 1, 2].map((q) => +(q === k)));
    for (const [c, off] of over) { const hole = drawnIn(c.q, c.deep >= off - SAME ? RIM : Math.max(RIM, LEAN * off)); if (!hole.length || areaOf(hole) < 1e-4) continue; const tri = (parts || [W]).map((q) => q.map((w) => { const x = [0, 1, 2].map((k) => w[0] * f.pts[0][k] + w[1] * f.pts[1][k] + w[2] * f.pts[2][k]); return [dot(x, c.U), dot(x, c.V), ...w]; })); let met = false; const now = []; for (const q of tri) { const r = less(q, hole); if (r === null) now.push(q); else { met = true; now.push(...r); } } if (!met) continue; if (now.length > MOST) break; parts = now.map((q) => q.map((x) => x.slice(2))); }
    if (parts) { if (!cuts.has(f.i)) cuts.set(f.i, new Map()); cuts.get(f.i).set(f.t, parts); } }
  if (!cuts.size) return pieces;
  return pieces.flatMap((p, i) => { const own = cuts.get(i); if (!own) return [p]; const I = p.indices, n = p.positions.length / 3, more = CARRIED.filter((k) => p[k]).map((k) => [k, p[k], p[k].length / n]), add = more.map(() => []), ix = []; let at = n;
    for (let t = 0; t < I.length; t += 3) { const parts = own.get(t); if (!parts) { ix.push(I[t], I[t + 1], I[t + 2]); continue; } for (const q of parts) { for (const w of q) more.forEach(([, a, wide], m) => { for (let c = 0; c < wide; c++) add[m].push(w[0] * a[wide * I[t] + c] + w[1] * a[wide * I[t + 1] + c] + w[2] * a[wide * I[t + 2] + c]); }); for (let k = 2; k < q.length; k++) ix.push(at, at + k - 1, at + k); at += q.length; } }
    if (!ix.length) return []; const out = { ...p, indices: Uint32Array.from(ix) }; more.forEach(([k, a], m) => { const v = new Float32Array(a.length + add[m].length); v.set(a); v.set(add[m], a.length); out[k] = v; }); return [out]; });
}
const sum = (pieces) => { let faces = 0, area = 0; for (const { positions: P, indices: I } of pieces) for (let t = 0; t < I.length; t += 3) { const q = [0, 1, 2].map((k) => [0, 1, 2].map((c) => P[3 * I[t + k] + c])); faces++; area += Math.hypot(...cross(minus(q[1], q[0]), minus(q[2], q[0]))) / 2; } return { faces, area }; };
const countOf = (before, after) => { const a = sum(before), b = sum(after); return { faces: b.faces - a.faces, area: a.area - b.area }; };
module.exports = { uncovered, deepest, countOf, GAP, RIM, CARRIED };
