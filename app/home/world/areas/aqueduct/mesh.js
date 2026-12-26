// app/home/world/areas/aqueduct/mesh.js: SHAPES MADE IN CODE for the dam, the aqueduct and the farms, ready for the kit's surfaces: uv in metres (v up a wall),
// normals, and the wear masks in the vertex colour (r open sky, g worn edge, b stain; a is 1 unless given, and only cast.js reads it). A Mesher gathers quads per surface name and gives one part.
//
//   const m = new Mesher();  m.quad('concrete', a, b, c, d, { r, g, b })            a, b, c, d anticlockwise seen from outside; masks one for all or four
//   m.sheet('concrete', nu, nv, (i, j) => ({ p: [x, y, z], u, v, r, g, b }), flip)  a grid, smooth
//   m.box('concrete', [cx, cy, cz], [w, h, d], { yaw, r, skip: 'b' (no bottom) })    a box with a worn line along its edges
//   m.sweep(name, path, section, { closed, v0, r, g, b })                            a section [[side, up], ...] carried along [[x, y, z], ...], hard-edged. Side + is
//     to the left of travel seen from above in this frame (path x cross up); list it up the - side, over the top, down the + side. A mask is one number, one a side of the section, or (side, point of the path) => number
//   const rest = pace(ctx.breathe);  await rest()   between pieces of a long build: hands the frame back once five milliseconds are used, or the loader's own slice (breathe.spell) where that is shorter, and is free before that
//   m.flat(centre) -> the same as bare arrays, and partFrom(kit, name, flat) -> the part
//   m.part(kit, name, centre) -> a part for kit.one / kit.many      m.middle() -> [x, z]      m.tris
import { partOf } from '../../kit/index.js';

export class Mesher {
  constructor() { this.sets = new Map(); this.tris = 0; }
  set(name) { if (!this.sets.has(name)) this.sets.set(name, { p: [], n: [], u: [], c: [], ix: [] }); return this.sets.get(name); }
  quad(name, a, b, c, d, { r = 1, g = 0, b: bl = 0, a: al = 1, uv = null } = {}) {
    const s = this.set(name), o = s.p.length / 3, e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; let l = Math.hypot(...n);
    if (l < 1e-9) { const f = [c[0] - b[0], c[1] - b[1], c[2] - b[2]]; n = [e1[1] * f[2] - e1[2] * f[1], e1[2] * f[0] - e1[0] * f[2], e1[0] * f[1] - e1[1] * f[0]]; l = Math.hypot(...n); if (l < 1e-9) return this; }
    n = n.map((v) => v / l); [a, b, c, d].forEach((q, k) => { s.p.push(...q); s.n.push(...n); s.u.push(...(uv ? uv[k] : lay(q, n))); const at = (m) => (Array.isArray(m) ? m[k] : m); s.c.push(at(r), at(g), at(bl), at(al)); });
    s.ix.push(o, o + 1, o + 2, o, o + 2, o + 3); this.tris += 2; return this; }
  sheet(name, nu, nv, f, flip = false) {
    const s = this.set(name), o = s.p.length / 3, W = nu + 1, P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i, j));
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    P.forEach((q, k) => { const i = k % W, j = (k - i) / W, a = sub(P[j * W + Math.min(nu, i + 1)].p, P[j * W + Math.max(0, i - 1)].p), b = sub(P[Math.min(nv, j + 1) * W + i].p, P[Math.max(0, j - 1) * W + i].p);
      let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = (Math.hypot(...n) || 1) * (flip ? -1 : 1); n = q.n || n.map((v) => v / l); s.p.push(...q.p); s.n.push(...n); s.u.push(...(q.u === undefined ? lay(q.p, n) : [q.u, q.v])); s.c.push(q.r ?? 1, q.g ?? 0, q.b ?? 0, q.a ?? 1); });
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * W + i, b = a + 1, c = a + W, d = c + 1; if (flip) s.ix.push(a, c, b, b, c, d); else s.ix.push(a, b, c, b, d, c); this.tris += 2; } return this; }
  box(name, [cx, cy, cz], [w, h, d], { yaw = 0, r = 1, g = 0.12, b = 0, skip = '', foot = 1 } = {}) {
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c], X = w / 2, Y = h / 2, Z = d / 2, V = (sx, sy, sz) => P(sx * X * (sy < 0 ? foot : 1), sy * Y, sz * Z * (sy < 0 ? foot : 1)), o = { r, g, b };
    const F = { f: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], k: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], r: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], l: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], t: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], b: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] };
    for (const [k, q] of Object.entries(F)) if (!skip.includes(k)) this.quad(name, ...q.map((v) => V(...v)), k === 'b' ? { ...o, r: r * 0.45 } : o); return this; }
  sweep(name, path, section, { r = 1, g = 0.1, b = 0, closed = false, caps = false, v0 = 0 } = {}) {
    let run = 0; const rows = path.map((p, i) => { const a = path[Math.max(0, i - 1)], q = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(q[0] - a[0], q[2] - a[2]) || 1, sx = -(q[2] - a[2]) / l, sz = (q[0] - a[0]) / l; if (i) run += Math.hypot(p[0] - path[i - 1][0], p[2] - path[i - 1][2]); return { s: run, q: section.map(([w, h]) => [p[0] + sx * w, p[1] + h, p[2] + sz * w]) }; });
    const n = section.length, m = closed ? n : n - 1, at = [v0]; for (let k = 0; k < m; k++) at.push(at[k] + Math.hypot(section[(k + 1) % n][0] - section[k][0], section[(k + 1) % n][1] - section[k][1]));
    for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < m; k++) { const A = rows[i], B = rows[i + 1], j = (k + 1) % n, mk = (x) => (typeof x === 'function' ? [x(k, i), x(k, i), x(k, i + 1), x(k, i + 1)] : Array.isArray(x) ? x[k] : x); this.quad(name, A.q[k], A.q[j], B.q[j], B.q[k], { r: mk(r), g: mk(g), b: mk(b), uv: [[A.s, at[k]], [A.s, at[k + 1]], [B.s, at[k + 1]], [B.s, at[k]]] }); }
    if (caps) for (const [row, turn] of [[rows[0], true], [rows[rows.length - 1], false]]) for (let k = 1; k + 1 < n; k++) { const t = [row.q[0], row.q[k], row.q[k + 1]]; if (!turn) t.reverse(); this.quad(name, t[0], t[1], t[2], t[2], { r: 1, g: 0 }); } return this; }
  // centre: [x, z] moved to the part's own origin, so near and far are told apart from where the part stands, not from where its area does
  middle() { let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (const s of this.sets.values()) for (let i = 0; i < s.p.length; i += 3) { a = Math.min(a, s.p[i]); b = Math.max(b, s.p[i]); c = Math.min(c, s.p[i + 2]); d = Math.max(d, s.p[i + 2]); } return [(a + b) / 2, (c + d) / 2]; }
  // the shapes as bare arrays, [[surface, { p, n, u, c, ix }]], which can be kept (kept/tape.js); partFrom() makes the part of them
  flat(centre = null) { if (centre) for (const s of this.sets.values()) for (let i = 0; i < s.p.length; i += 3) { s.p[i] -= centre[0]; s.p[i + 2] -= centre[1]; } return [...this.sets].map(([surface, s]) => [surface, { p: Float32Array.from(s.p), n: Float32Array.from(s.n), u: Float32Array.from(s.u), c: Uint8Array.from(s.c, (v) => Math.max(0, Math.min(255, Math.round(v * 255)))), ix: s.p.length / 3 > 65535 ? Uint32Array.from(s.ix) : Uint16Array.from(s.ix) }]); }
  part(kit, name, centre = null) { return partFrom(kit, name, this.flat(centre)); }
}
export function partFrom({ THREE }, name, flat) { return partOf(name, flat.map(([surface, s]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(s.n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(s.u, 2)); g.setAttribute('color', new THREE.BufferAttribute(s.c, 4, true)); g.setIndex(new THREE.BufferAttribute(s.ix, 1)); return { geometry: g, surface }; })); }
// metres on a face, by the way it looks: along it and up it
function lay(p, n) { const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]); if (ay >= ax && ay >= az) return [p[0], -p[2]]; const l = Math.hypot(n[0], n[2]) || 1; return [(p[0] * n[2] - p[2] * n[0]) / l, p[1]]; }

export const pace = (breathe, ms = 5) => { let from = performance.now(); return async () => { if (performance.now() - from < Math.min(ms, breathe && breathe.spell ? breathe.spell() : ms)) return; if (breathe) await breathe(); from = performance.now(); }; };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// even steps along a line of points [[x, y, z], ...]
export function resample(p, step) { const out = [p[0]]; let need = step; for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]); let at = need; while (at <= l) { const t = at / l; out.push(a.map((v, k) => v + (b[k] - v) * t)); at += step; } need = at - l; } const e = p[p.length - 1], q = out[out.length - 1]; if (Math.hypot(e[0] - q[0], e[2] - q[2]) > step * 0.4) out.push(e); else out[out.length - 1] = e; return out; }
