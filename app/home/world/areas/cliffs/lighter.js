// app/home/world/areas/cliffs/lighter.js: A SHAPE WITH FEWER TRIANGLES. No page, no GPU. node --test app/test/hub-cliffs.test.js
//
// An edge is folded onto one of its own two ends, the cheapest first, until few enough are left. No point is made or moved, so what is left keeps its own shade, wear and
// direction. An edge is cheap where the surface is flat (how far each face it held would then lie off) and where its two ends look the same way (or the light on it changes).
//
//   lighter(THREE, geometry, { tris, look, rim })          -> a new geometry, only the points it uses
//   lighterInSteps(THREE, geometry, options, rest)         the same, awaiting rest() between its pieces
//     tris   how many to leave    look   metres: how much a change of direction weighs against a change of place    rim   how firmly an open border is held
import { whole, inSteps } from '../cave/rock.js';

export const lighter = (THREE, g, o) => whole(steps(THREE, g, o));
export const lighterInSteps = (THREE, g, o, rest) => inSteps(steps(THREE, g, o), rest);

function* steps(THREE, g, { tris, look = 0.3, rim = 4 }) {
  if (!(tris > 0)) throw new Error(`lighter: a number of triangles above 0 (${tris})`);
  const P = g.attributes.position, N = g.attributes.normal, count = P.count, ix = g.index ? Array.from(g.index.array) : Array.from({ length: count }, (_, i) => i), F = ix.length / 3; if (!N) throw new Error('lighter: a geometry with no normals');
  // points in one place are one corner of the shape, whatever each wears
  const at = new Map(), of = new Int32Array(count), X = [], wears = []; for (let i = 0; i < count; i++) { if (i && !(i & 1023)) yield; const p = [P.getX(i), P.getY(i), P.getZ(i)], k = p.map((v) => Math.round(v * 2000)).join(); let c = at.get(k); if (c === undefined) { c = X.push(p) - 1; at.set(k, c); wears.push([]); } of[i] = c; wears[c].push(i); }
  yield;
  const C = X.length, nrm = (i) => [N.getX(i), N.getY(i), N.getZ(i)], faces = Array.from({ length: C }, () => []), Q = new Float64Array(C * 10), size = new Float64Array(C), gone = new Uint8Array(F), V = new Int32Array(ix); let left = 0;
  const cross = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
  const plane = (c, n, p, w) => { const d = -(n[0] * p[0] + n[1] * p[1] + n[2] * p[2]), q = [n[0], n[1], n[2], d]; let k = c * 10; for (let i = 0; i < 4; i++) for (let j = i; j < 4; j++) Q[k++] += w * q[i] * q[j]; };
  const edges = new Map();
  for (let f = 0; f < F; f++) { if (f && !(f & 511)) yield; const c = [0, 1, 2].map((k) => of[V[3 * f + k]]); if (c[0] === c[1] || c[1] === c[2] || c[0] === c[2]) { gone[f] = 1; continue; } left++;
    const n = cross(X[c[0]], X[c[1]], X[c[2]]), l = Math.hypot(...n), u = l ? n.map((v) => v / l) : [0, 0, 0], area = l / 2; c.forEach((v, k) => { faces[v].push(f); plane(v, u, X[v], area / 3); size[v] += area / 3; const b = c[(k + 1) % 3], key = v < b ? v * C + b : b * C + v, e = edges.get(key); if (e) e.n++; else edges.set(key, { a: v, b, u, n: 1 }); }); }
  yield;
  // an open border is held by walls standing on it
  const open = new Uint8Array(C); for (const { a, b, u, n } of edges.values()) if (n === 1) { const e = [0, 1, 2].map((i) => X[b][i] - X[a][i]), l = Math.hypot(...e), w = cross([0, 0, 0], e, u).map((v) => v / (l || 1)); for (const c of [a, b]) { plane(c, w, X[a], rim * l * l / 2); open[c] = 1; } }
  const off = (q, p) => { const [x, y, z] = p, k = q * 10; return Q[k] * x * x + 2 * Q[k + 1] * x * y + 2 * Q[k + 2] * x * z + 2 * Q[k + 3] * x + Q[k + 4] * y * y + 2 * Q[k + 5] * y * z + 2 * Q[k + 6] * y + Q[k + 7] * z * z + 2 * Q[k + 8] * z + Q[k + 9]; };
  const dress = (i, to) => { const n = nrm(i); let best = -2, w = to; for (const j of wears[to]) { const m = nrm(j), d = n[0] * m[0] + n[1] * m[1] + n[2] * m[2]; if (d > best) { best = d; w = j; } } return [w, best]; };
  // from folded onto to: what it costs, or Infinity where a face would turn over or the surface would be pinched
  const cost = (from, to, all = false) => { if (open[from] && !(open[to] && edges.get(from < to ? from * C + to : to * C + from)?.n === 1)) return Infinity;
    let turn = 0; if (all) { const round = new Set(); for (const f of faces[to]) if (!gone[f]) for (let k = 0; k < 3; k++) round.add(of[V[3 * f + k]]); const both = new Set(); for (const f of faces[from]) if (!gone[f]) for (let k = 0; k < 3; k++) { const c = of[V[3 * f + k]]; if (c !== from && c !== to && round.has(c)) both.add(c); } if (both.size > 2) return Infinity;
      for (const f of faces[from]) { if (gone[f]) continue; const c = [0, 1, 2].map((k) => of[V[3 * f + k]]); if (c.includes(to)) continue; const a = cross(...c.map((v) => X[v])), b = cross(...c.map((v) => X[v === from ? to : v])), l = Math.hypot(...a) * Math.hypot(...b); if (!l || (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / l < 0.2) return Infinity; } }
    for (const i of wears[from]) turn = Math.max(turn, 1 - dress(i, to)[1]);
    return Math.max(0, off(from, X[to]) + off(to, X[to])) + size[from] * turn * look * look; };
  // the cheapest first: a heap of [cost, from, to, the two ends' ages when it was worked out]
  const age = new Int32Array(C), H = [], less = (a, b) => a[0] < b[0], push = (e) => { let i = H.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (!less(e, H[p])) break; H[i] = H[p]; i = p; } H[i] = e; };
  const pop = () => { const top = H[0], e = H.pop(); if (H.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && less(H[c + 1], H[c])) c++; if (!less(H[c], e)) break; H[i] = H[c]; i = c; } H[i] = e; } return top; };
  const offer = (a, b) => { const p = cost(a, b), q = cost(b, a), [w, f, t] = p <= q ? [p, a, b] : [q, b, a]; if (w < Infinity) push([w, f, t, age[f], age[t]]); };
  let n = 0; for (const { a, b } of edges.values()) { offer(a, b); if (!(++n & 2047)) yield; }
  for (n = 0; left > tris && H.length;) { const [, from, to, ageF, ageT] = pop(); if (age[from] !== ageF || age[to] !== ageT || cost(from, to, true) === Infinity) continue;
    const near = new Set(); for (const f of faces[from]) { if (gone[f]) continue; const c = [0, 1, 2].map((k) => of[V[3 * f + k]]); if (c.includes(to)) { gone[f] = 1; left--; continue; } for (let k = 0; k < 3; k++) if (c[k] === from) V[3 * f + k] = dress(V[3 * f + k], to)[0]; faces[to].push(f); }
    for (let k = 0; k < 10; k++) Q[to * 10 + k] += Q[from * 10 + k]; size[to] += size[from]; faces[from] = []; age[from]++; age[to]++;
    faces[to] = faces[to].filter((f) => !gone[f]); for (const f of faces[to]) for (let k = 0; k < 3; k++) { const c = of[V[3 * f + k]]; if (c !== to) near.add(c); }
    if (open[to]) for (const c of near) if (open[c]) { let m = 0; for (const f of faces[to]) if ([0, 1, 2].some((k) => of[V[3 * f + k]] === c)) m++; edges.set(to < c ? to * C + c : c * C + to, { n: m }); }
    for (const c of near) offer(to, c); if (!(++n & 255)) yield; }
  const used = new Map(), out = []; for (let f = 0; f < F; f++) if (!gone[f]) for (let k = 0; k < 3; k++) { const v = V[3 * f + k]; if (!used.has(v)) used.set(v, used.size); out.push(used.get(v)); }
  const r = new THREE.BufferGeometry(), from = [...used.keys()], get = ['getX', 'getY', 'getZ', 'getW'];
  for (const [name, a] of Object.entries(g.attributes)) { const d = new Float32Array(from.length * a.itemSize); from.forEach((v, i) => { for (let c = 0; c < a.itemSize; c++) d[i * a.itemSize + c] = a[get[c]](v); }); r.setAttribute(name, new THREE.BufferAttribute(d, a.itemSize)); }
  r.setIndex(out); return r;
}
