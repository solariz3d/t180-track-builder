// app/home/world/areas/protos/shapes.js: THE SHAPES of the protos' hub, made in code. Every one is a geometry of loose triangles with position, normal, uv (metres on the face) and
// color (r how much sky it sees, g worn edge, b stain, the kit's masks), ready for kit partOf(). They lie along the plan's line: x out from a middle, z across, y up.
//
//   ringOf(profile, n, a0, a1)   a profile [[r, y], ...] swept round the middle, sharp at its corners, with ends where it is not a whole turn
//   slabs(r0, r1, y, n, joint, seed, skip)    a ring of paving stones, each a little higher or lower, in steps
//   post(h, outline)             a pillar: outline(t) -> [inner, outer, half] at the share t of its height
//   beamOf(profile, wide, thin)   a rib along x, narrower toward the middle
//   blade({ r0, r1, y0, y1, half })   a sun panel lying along x, wider outward (half(r)), rising from y0 to y1: { glass, frame }
//   greens(rows)                 leaves as hub/garden_leaf.js grows them, rows of numbers: { deep, pale }, each leaf two triangles folded along its middle. Made in steps (a function*): it hands them back when it is done
//   bridge(P)                    the bridge: { deck, sides, line, sill } sill: a strip of metal where it begins; line: the light under its parapets' lip
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { liftAt } from './plan.js';

const TAU = 2 * Math.PI, V = (p) => new THREE.Vector3(...p);
export const some = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + 11.3) * 43758.5453; return s - Math.floor(s); };
// loose triangles, the uv laid on by the way each triangle faces, so none is drawn out where a rounded block turns its corner
const whole = (steps) => { let s; while (!(s = steps.next()).done); return s.value; }, SOME = 1500;   // corners between two stops of what is made in steps
function* done(g, mask = null) {
  if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), col = new Float32Array(p.count * 4), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) { if (i % SOME === SOME - 3) yield; a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); b.sub(a).cross(c.sub(a)); const ax = Math.abs(b.x), ay = Math.abs(b.y), az = Math.abs(b.z);
    for (let k = i; k < i + 3; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); uv.set(ay >= ax && ay >= az ? [x, -z] : ax >= az ? [z, y] : [x, y], k * 2); col.set([...(mask ? mask(x, y, z, n.getY(k)) : [1, 0, 0]), 1], k * 4); } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); return g;
}
/** put down: turned by ry, leaned by rz (along x) and rx, then moved */
export const lay = (g, x, y, z, { ry = 0, rx = 0, rz = 0 } = {}) => g.applyMatrix4(new THREE.Matrix4().compose(V([x, y, z]), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V([1, 1, 1])));

// a heap of flat pieces
class Heap { constructor() { this.p = []; this.n = []; }
  quad(a, b, c, d, n) { for (const [q, m] of [[a, n[0]], [b, n[1]], [c, n[2]], [a, n[0]], [c, n[2]], [d, n[3]]]) { this.p.push(...q); this.n.push(...m); } }
  tri(a, b, c, n) { for (const q of [a, b, c]) { this.p.push(...q); this.n.push(...n); } }
  geometry(mask) { return whole(this.making(mask)); }
  * making(mask) { // in steps: every triangle wound the way its normal looks
    for (let i = 0; i < this.p.length; i += 9) { if (i % (3 * SOME) === 3 * SOME - 9) yield; const P = this.p, a = V(P.slice(i, i + 3)), b = V(P.slice(i + 3, i + 6)), c = V(P.slice(i + 6, i + 9)); if (b.clone().sub(a).cross(c.clone().sub(a)).dot(V(this.n.slice(i, i + 3))) < 0) for (let k = 0; k < 3; k++) for (const L of [this.p, this.n]) [L[i + 3 + k], L[i + 6 + k]] = [L[i + 6 + k], L[i + 3 + k]]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); yield; return yield* done(g, mask); } }

// the profile runs so that its outside is on its left: up the outer face, in over the top, down the inner face
function sweep(H, prof, n, a0, a1) {
  const at = ([r, y], a) => [r * Math.cos(a), y, r * Math.sin(a)];
  for (let j = 0; j + 1 < prof.length; j++) { const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], l = Math.hypot(r1 - r0, y1 - y0); if (l < 1e-6) continue; const nr = (y1 - y0) / l, ny = (r0 - r1) / l, N = (a) => [nr * Math.cos(a), ny, nr * Math.sin(a)];
    for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n; H.quad(at(prof[j], a), at(prof[j], b), at(prof[j + 1], b), at(prof[j + 1], a), [N(a), N(b), N(b), N(a)]); } }
  if (a1 - a0 < TAU - 1e-6) for (const [a, s] of [[a0, 1], [a1, -1]]) for (const f of THREE.ShapeUtils.triangulateShape(prof.map(([r, y]) => new THREE.Vector2(r, y)), [])) H.tri(...f.map((k) => at(prof[k], a)), [s * Math.sin(a), 0, -s * Math.cos(a)]);
}
export const ringOf = (prof, n, a0 = 0, a1 = TAU, mask = null) => { const H = new Heap(); sweep(H, prof, n, a0, a1); return H.geometry(mask); };
/** the same ring, made in steps: for a large one */
export function* ringIn(prof, n, a0 = 0, a1 = TAU, mask = null) { const H = new Heap(); sweep(H, prof, n, a0, a1); yield; return yield* H.making(mask); }

export function* slabs(r0, r1, y, n, seed, { joint = 0.03, wander = 0.012, turn = 0 } = {}) {
  const H = new Heap(), c = 0.018; for (let i = 0; i < n; i++) { if (i % 3 === 2) yield; const a = turn + TAU * i / n, b = turn + TAU * (i + 1) / n, top = y + wander * (some(i, seed) - 0.5) * 2, j = joint / 2, m = Math.max(2, Math.ceil((b - a) * r1 / 1.1));
    // its sides run beside the joints and not to the middle, so a joint is as wide at both ends
    const rows = [[r0 + j, top - 0.1, 0], [r0 + j, top - c, 0], [r0 + j + c, top, c], [r1 - j - c, top, c], [r1 - j, top - c, 0], [r1 - j, top - 0.1, 0]], at = ([r, h, e], t) => { const w = (j + e) / r, q = a + w + (b - a - 2 * w) * t; return [r * Math.cos(q), h, r * Math.sin(q)]; };
    for (let k = 0; k + 1 < rows.length; k++) for (let q = 0; q < m; q++) { const A = at(rows[k], q / m), B = at(rows[k], (q + 1) / m), C = at(rows[k + 1], (q + 1) / m), D = at(rows[k + 1], q / m), u = V(C).sub(V(A)).cross(V(D).sub(V(B))).normalize(); if (k === 2 && u.y < 0 || k < 2 && u.x * A[0] + u.z * A[2] > 0 || k > 2 && u.x * A[0] + u.z * A[2] < 0) u.negate(); H.quad(A, B, C, D, Array(4).fill(u.toArray())); } }
  yield; return yield* H.making();
}

export function post(h, outline, levels = 26) {
  const H = new Heap(), ring = (t) => { const [a, b, w] = outline(t), c = Math.min(0.07, w * 0.3), y = -0.2 + (h + 0.2) * t; return [[a + c, -w], [b - c, -w], [b, -w + c], [b, w - c], [b - c, w], [a + c, w], [a, w - c], [a, -w + c]].map(([x, z]) => [x, y, z]); };
  const R = Array.from({ length: levels + 1 }, (_, i) => ring(i / levels)), mid = R.map((q) => (q[0][0] + q[1][0]) / 2);
  const faces = R.slice(1).map((q, i) => q.map((_, j) => { const e = (j + 1) % 8, u = V(R[i][e]).sub(V(R[i][j])).cross(V(q[j]).sub(V(R[i][j]))).normalize(), m = V(R[i][j]).add(V(R[i][e])).multiplyScalar(0.5); return u.x * (m.x - mid[i]) + u.z * m.z < 0 ? u.negate() : u; }));
  const nAt = (i, j) => { const a = faces[Math.max(0, i - 1)][j], b = faces[Math.min(levels - 1, i)][j]; return a.clone().add(b).normalize().toArray(); };
  for (let i = 0; i < levels; i++) for (let j = 0; j < 8; j++) { const e = (j + 1) % 8; H.quad(R[i][j], R[i][e], R[i + 1][e], R[i + 1][j], [nAt(i, j), nAt(i, j), nAt(i + 1, j), nAt(i + 1, j)]); }
  return H.geometry((x, y) => [0.6 + 0.4 * Math.min(1, y / 1.5), 0, 0]);
}

/** a rib: a profile [[r, y], ...] standing along x, half as thick as given at its first point and at its smallest r */
export function beamOf(prof, wide, thin) {
  const H = new Heap(), rs = prof.map((q) => q[0]), a = Math.min(...rs), b = Math.max(...rs), half = (r) => thin + (wide - thin) * (r - a) / (b - a), at = ([r, y], s) => [r, y, s * half(r)], mid = [rs.reduce((p, q) => p + q) / rs.length, prof.reduce((p, q) => p + q[1], 0) / prof.length];
  for (let i = 0; i < prof.length; i++) { const p = prof[i], q = prof[(i + 1) % prof.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); let u = [(q[1] - p[1]) / l, (p[0] - q[0]) / l, 0]; if (u[0] * ((p[0] + q[0]) / 2 - mid[0]) + u[1] * ((p[1] + q[1]) / 2 - mid[1]) < 0) u = [-u[0], -u[1], 0]; H.quad(at(p, -1), at(q, -1), at(q, 1), at(p, 1), Array(4).fill(u)); }
  for (const s of [-1, 1]) for (const f of THREE.ShapeUtils.triangulateShape(prof.map(([r, y]) => new THREE.Vector2(r, y)), [])) H.tri(...f.map((k) => at(prof[k], s)), [0, 0, s]);
  return H.geometry((x, y, z, up) => [up < -0.5 ? 0.75 : 0.9, 0, 0]);
}

export function blade({ r0, r1, y0, y1, half, thick = 0.06 }) {
  const G = new Heap(), F = new Heap(), y = (r) => y0 + (y1 - y0) * (r - r0) / (r1 - r0), l = Math.hypot(r1 - r0, y1 - y0), up = [-(y1 - y0) / l, (r1 - r0) / l, 0], down = up.map((q) => -q), P = (r, s, h) => [r, y(r) + h, s * half(r)], four = (n) => Array(4).fill(n);
  G.quad(P(r0, -1, thick), P(r0, 1, thick), P(r1, 1, thick), P(r1, -1, thick), four(up)); F.quad(P(r0, -1, 0), P(r0, 1, 0), P(r1, 1, 0), P(r1, -1, 0), four(down));
  for (const s of [-1, 1]) F.quad(P(r0, s, 0), P(r1, s, 0), P(r1, s, thick), P(r0, s, thick), four([0, 0, s])); for (const [r, n] of [[r0, -1], [r1, 1]]) F.quad(P(r, -1, 0), P(r, 1, 0), P(r, 1, thick), P(r, -1, thick), four([n, 0, 0]));
  // the bars between its modules, and its two long edges
  const n = Math.round((r1 - r0) / 1.05), h = thick + 0.012, bar = (a, b, s0, s1) => F.quad([a, y(a) + h, s0(a)], [b, y(b) + h, s0(b)], [b, y(b) + h, s1(b)], [a, y(a) + h, s1(a)], four(up));
  for (let i = 0; i <= n; i++) { const c = r0 + 0.03 + (r1 - r0 - 0.06) * i / n; bar(c - 0.03, c + 0.03, (r) => -half(r), half); } for (const s of [-1, 1]) bar(r0, r1, (r) => s * half(r), (r) => s * (half(r) - 0.06)); bar(r0, r1, () => -0.025, () => 0.025);
  return { glass: G.geometry(), frame: F.geometry() };
}

export function* greens(rows) {
  const H = { deep: new Heap(), pale: new Heap() }, X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  let k = 0; for (const l of rows) { if (++k % 96 === 0) yield; const h = l[12] > 0.62 ? H.pale : H.deep; Z.set(l[3], l[4], l[5]); if (Z.y < 0) Z.negate(); Y.set(l[6], l[7], l[8]).addScaledVector(Z, -Y.dot(Z)); if (Y.lengthSq() < 1e-6) Y.set(0, 1, 0).cross(Z); Y.normalize(); X.crossVectors(Y, Z).normalize();
    const at = (a, b, c) => [0, 1, 2].map((k) => l[k] + X.getComponent(k) * a * l[9] + Y.getComponent(k) * b * l[10] + Z.getComponent(k) * c * l[9]), root = at(0, 0, 0), tip = at(0, 1, 0), n = (s) => [Z.x + s * 0.35 * X.x, Z.y + s * 0.35 * X.y + 0.25, Z.z + s * 0.35 * X.z];
    for (const s of [-1, 1]) h.p.push(...(s > 0 ? [...root, ...at(0.5, 0.45, -0.12), ...tip] : [...root, ...tip, ...at(-0.5, 0.45, -0.12)])), h.n.push(...n(s), ...n(s), ...n(s)); }
  yield; for (const h of Object.values(H)) for (let i = 0; i < h.n.length; i += 3) { if (i % 6000 === 5997) yield; const q = Math.hypot(h.n[i], h.n[i + 1], h.n[i + 2]); for (let k = 0; k < 3; k++) h.n[i + k] /= q; }
  yield; const deep = yield* H.deep.making(); yield; return { deep, pale: yield* H.pale.making() };
}

export function bridge(P) {
  const B = P.bridge, wide = B.half + B.side, D = new Heap(), S = new Heap(), G = new Heap(), end = (v) => P.c - Math.sqrt(P.floorR ** 2 - v * v), [p0, p1] = B.pool, along = [];
  for (let i = 0; i <= 44; i++) along.push(B.from + (end(0) - B.from) * i / 44); along.push(p0, p1); along.sort((a, b) => a - b);
  const vs = [-B.half, -1.8, 0, 1.8, B.half], X = (r, v) => { const t = (r - B.from) / (end(0) - B.from); return B.from + (end(v) - B.from) * t; }, y = (r) => liftAt(P, r) + 0.006, rise = (r) => (liftAt(P, r + 0.05) - liftAt(P, r - 0.05)) / 0.1, nUp = (r) => { const k = rise(r), l = Math.hypot(k, 1); return [-k / l, 1 / l, 0]; };
  const over = (a, b) => a >= p0 - 1e-6 && b <= p1 + 1e-6;   // open under it, over the water
  for (let i = 0; i + 1 < along.length; i++) { const a = along[i], b = along[i + 1]; if (b - a < 1e-6) continue;
    for (let j = 0; j + 1 < vs.length; j++) { const v = vs[j], w = vs[j + 1]; D.quad([X(a, v), y(a), v], [X(b, v), y(b), v], [X(b, w), y(b), w], [X(a, w), y(a), w], [nUp(a), nUp(b), nUp(b), nUp(a)]); }
    if (over(a, b)) D.quad([a, y(a) - B.thick, -wide], [b, y(b) - B.thick, -wide], [b, y(b) - B.thick, wide], [a, y(a) - B.thick, wide], Array(4).fill([0, -1, 0]));
    // the parapets begin where the hub's low wall ends: broad, their inner edge rounded, a lip on the outside with the light under it
    if (b <= B.from + 1e-6) continue; const high = (r) => B.high + 0.02 + Math.max(0, P.top - liftAt(P, r)) * 0.28; for (const s of [-1, 1]) { const low = (r) => (over(a, b) ? y(r) - B.thick : -0.5), prof = (r) => { const h = y(r) + high(r), i0 = s * B.half, o = s * wide; return [[i0, y(r) - 0.02], [i0, h - 0.06], [i0 + s * 0.06, h], [o + s * 0.06, h], [o + s * 0.1, h - 0.04], [o + s * 0.1, h - 0.3], [o, h - 0.3], [o, low(r)]]; }, A = prof(a), C = prof(b), N = [[0, 0, -s], [0, 0.7, -s * 0.7], [0, 1, 0], [0, 0.7, s * 0.7], [0, 0, s], [0, -1, 0], [0, 0, s]];
      for (let j = 0; j < 7; j++) S.quad([X(a, A[j][0]), A[j][1], A[j][0]], [X(b, C[j][0]), C[j][1], C[j][0]], [X(b, C[j + 1][0]), C[j + 1][1], C[j + 1][0]], [X(a, A[j + 1][0]), A[j + 1][1], A[j + 1][0]], Array(4).fill(N[j]));
      const lit = (r) => y(r) + high(r) - 0.305; G.quad([X(a, s * wide), lit(a), s * (wide + 0.02)], [X(b, s * wide), lit(b), s * (wide + 0.02)], [X(b, s * wide), lit(b), s * (wide + 0.075)], [X(a, s * wide), lit(a), s * (wide + 0.075)], Array(4).fill([0, -1, 0])); } }
  const sill = new Heap(), up = Array(4).fill([0, 1, 0]); sill.quad([B.from - 0.09, 0.012, -B.half], [B.from + 0.09, 0.012, -B.half], [B.from + 0.09, 0.012, B.half], [B.from - 0.09, 0.012, B.half], up);   // where the hub's floor gives way to the bridge's stone
  const face = (r, y0, y1, n) => D.quad([r, y0, -wide], [r, y0, wide], [r, y1, wide], [r, y1, -wide], Array(4).fill([n, 0, 0])); face(p0, -0.5, y(p0) - B.thick, 1); face(p1, -0.5, y(p1) - B.thick, -1);   // where the solid ends stop at the water
  // the parapets' own two ends
  for (const s of [-1, 1]) for (const [r, n] of [[B.from, -1], [end(0), 1]]) { const h = y(r) + B.high + 0.02 + Math.max(0, P.top - liftAt(P, r)) * 0.28, o = s * (wide + 0.1); S.quad([X(r, s * B.half), -0.5, s * B.half], [X(r, o), -0.5, s * wide], [X(r, o), h, o], [X(r, s * B.half), h, s * B.half], Array(4).fill([n, 0, 0])); }
  return { deck: D.geometry(), sides: S.geometry(), line: G.geometry(), sill: sill.geometry() };
}
