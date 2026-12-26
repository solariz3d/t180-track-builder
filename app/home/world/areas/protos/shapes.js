// app/home/world/areas/protos/shapes.js: THE SHAPES of the protos' hub, made in code. Every one is a geometry of loose triangles with position, normal, uv (metres on the face) and
// color (r how much sky it sees, g worn edge, b stain, the kit's masks), ready for kit partOf(). They lie along the plan's line: x out from a middle, z across, y up.
//
//   stone(w, h, d, seed, { taper, round, rough, low })   a rough block, its foot at y 0; low: where the top has broken off, slanting (m)
//   ringOf(profile, n, a0, a1)   a profile [[r, y], ...] swept round the middle, sharp at its corners, with ends where it is not a whole turn
//   slabs(r0, r1, y, n, joint, seed, skip)    a ring of paving stones, each a little higher or lower
//   post(h, outline)             a pillar: outline(t) -> [inner, outer, half] at the share t of its height
//   bridge(P)                    the bridge: { deck, sides, line } line: the light under its parapets' lip
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { mergeVertices } from '../../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { liftAt } from './plan.js';

const TAU = 2 * Math.PI, V = (p) => new THREE.Vector3(...p);
export const some = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + 11.3) * 43758.5453; return s - Math.floor(s); };
const cell = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), e = (t) => t * t * (3 - 2 * t), u = e(x - i), v = e(y - j), w = e(z - k), m = (a, b, t) => a + (b - a) * t;
  return 2 * m(m(m(cell(i, j, k), cell(i + 1, j, k), u), m(cell(i, j + 1, k), cell(i + 1, j + 1, k), u), v), m(m(cell(i, j, k + 1), cell(i + 1, j, k + 1), u), m(cell(i, j + 1, k + 1), cell(i + 1, j + 1, k + 1), u), v), w) - 1; }

// loose triangles, the uv laid on by the way each triangle faces, so none is drawn out where a rounded block turns its corner
function done(g, mask = null) {
  if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), col = new Float32Array(p.count * 4), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); b.sub(a).cross(c.sub(a)); const ax = Math.abs(b.x), ay = Math.abs(b.y), az = Math.abs(b.z);
    for (let k = i; k < i + 3; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); uv.set(ay >= ax && ay >= az ? [x, -z] : ax >= az ? [z, y] : [x, y], k * 2); col.set([...(mask ? mask(x, y, z, n.getY(k)) : [1, 0, 0]), 1], k * 4); } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); return g;
}
/** put down: turned by ry, leaned by rz (along x) and rx, then moved */
export const lay = (g, x, y, z, { ry = 0, rx = 0, rz = 0 } = {}) => g.applyMatrix4(new THREE.Matrix4().compose(V([x, y, z]), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V([1, 1, 1])));

// smooth over a hollow, sharp where two planes meet: a corner takes the mean of the faces within 32 degrees of its own
function creased(m) { const g = m.toNonIndexed(), ix = m.index.array, p = g.attributes.position, F = [], by = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), N = new Float32Array(p.count * 3), sum = new THREE.Vector3(), cos = Math.cos(32 * Math.PI / 180);
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); const w = b.clone().cross(c); F.push({ w, u: w.clone().normalize() }); for (let k = 0; k < 3; k++) { const v = ix[i + k]; if (!by.has(v)) by.set(v, []); by.get(v).push(i / 3); } }
  for (let i = 0; i < p.count; i++) { const own = F[Math.floor(i / 3)].u; sum.set(0, 0, 0); for (const f of by.get(ix[i])) if (F[f].u.dot(own) > cos) sum.add(F[f].w); sum.normalize().toArray(N, i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g; }

export function stone(w, h, d, seed, { taper = 0.1, round = 16, rough = 1, low = 0, breaks = 7 } = {}) {
  // the planes it has split along: each takes off a corner or an edge, or a shallow flake of a face
  const cuts = Array.from({ length: breaks }, (_, i) => { const a = TAU * some(seed, i + 20), up = (some(seed, i + 40) - 0.35) * 1.5, n = V([Math.cos(a), up, Math.sin(a)]).normalize(), far = Math.abs(n.x) * w / 2 + Math.abs(n.y) * h / 2 + Math.abs(n.z) * d / 2; return { n, at: far * (0.80 + 0.12 * some(seed, i + 60)) }; });
  const step = 0.24, box = new THREE.BoxGeometry(2, 2, 2, Math.ceil(w / step), Math.ceil(h / step), Math.ceil(d / step)); box.deleteAttribute('uv'); box.deleteAttribute('normal');
  const g = mergeVertices(box, 1e-5), p = g.attributes.position, s = seed * 17.3;
  for (let i = 0; i < p.count; i++) { let u = p.getX(i), v = p.getY(i), q = p.getZ(i); const l = (Math.abs(u) ** round + Math.abs(v) ** round + Math.abs(q) ** round) ** (1 / round); u /= l; v /= l; q /= l;
    const t = (v + 1) / 2, thin = 1 - taper * t; let x = u * w / 2 * thin, y = t * h, z = q * d / 2 * thin;
    for (const { n, at } of cuts) { const over = n.x * x + n.y * (y - h / 2) + n.z * z - at; if (over > 0) { x -= n.x * over; y -= n.y * over; z -= n.z * over; } }
    if (low) { const cut = h - low * (0.5 + 0.5 * u) - 0.35 * noise(x * 1.7 + s, 3, z * 1.7); if (y > cut) y = cut + 0.12 * (y - cut); }
    // broad hollows, then the breaks, then the grain a hand would feel
    const f = rough * (0.13 * noise(x * 0.5 + s, y * 0.33, z * 0.5 + s) + 0.07 * noise(x * 1.5, y * 1.1 + s, z * 1.5) - 0.09 * Math.max(0, noise(x * 1.9 + s, y * 1.6, z * 1.9) - 0.25) + 0.03 * noise(x * 4.1 + s, y * 3.3, z * 4.1)), m = Math.hypot(u, v * 0.5, q) || 1;
    p.setXYZ(i, x + f * u / m, y + f * 0.5 * v / m, z + f * q / m); }
  return done(creased(g), (x, y) => [0.55 + 0.45 * Math.min(1, y / 1.4), 0, 0]);
}

// a heap of flat pieces
class Heap { constructor() { this.p = []; this.n = []; }
  quad(a, b, c, d, n) { for (const [q, m] of [[a, n[0]], [b, n[1]], [c, n[2]], [a, n[0]], [c, n[2]], [d, n[3]]]) { this.p.push(...q); this.n.push(...m); } }
  tri(a, b, c, n) { for (const q of [a, b, c]) { this.p.push(...q); this.n.push(...n); } }
  geometry(mask) { // every triangle wound the way its normal looks
    for (let i = 0; i < this.p.length; i += 9) { const P = this.p, a = V(P.slice(i, i + 3)), b = V(P.slice(i + 3, i + 6)), c = V(P.slice(i + 6, i + 9)); if (b.clone().sub(a).cross(c.clone().sub(a)).dot(V(this.n.slice(i, i + 3))) < 0) for (let k = 0; k < 3; k++) for (const L of [this.p, this.n]) [L[i + 3 + k], L[i + 6 + k]] = [L[i + 6 + k], L[i + 3 + k]]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); return done(g, mask); } }

// the profile runs so that its outside is on its left: up the outer face, in over the top, down the inner face
function sweep(H, prof, n, a0, a1) {
  const at = ([r, y], a) => [r * Math.cos(a), y, r * Math.sin(a)];
  for (let j = 0; j + 1 < prof.length; j++) { const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], l = Math.hypot(r1 - r0, y1 - y0); if (l < 1e-6) continue; const nr = (y1 - y0) / l, ny = (r0 - r1) / l, N = (a) => [nr * Math.cos(a), ny, nr * Math.sin(a)];
    for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n; H.quad(at(prof[j], a), at(prof[j], b), at(prof[j + 1], b), at(prof[j + 1], a), [N(a), N(b), N(b), N(a)]); } }
  if (a1 - a0 < TAU - 1e-6) for (const [a, s] of [[a0, 1], [a1, -1]]) for (const f of THREE.ShapeUtils.triangulateShape(prof.map(([r, y]) => new THREE.Vector2(r, y)), [])) H.tri(...f.map((k) => at(prof[k], a)), [s * Math.sin(a), 0, -s * Math.cos(a)]);
}
export const ringOf = (prof, n, a0 = 0, a1 = TAU, mask = null) => { const H = new Heap(); sweep(H, prof, n, a0, a1); return H.geometry(mask); };

export function slabs(r0, r1, y, n, seed, { joint = 0.03, wander = 0.012, turn = 0 } = {}) {
  const H = new Heap(), c = 0.018; for (let i = 0; i < n; i++) { const a = turn + TAU * i / n, b = turn + TAU * (i + 1) / n, top = y + wander * (some(i, seed) - 0.5) * 2, j = joint / 2, m = Math.max(2, Math.ceil((b - a) * r1 / 1.1));
    // its sides run beside the joints and not to the middle, so a joint is as wide at both ends
    const rows = [[r0 + j, top - 0.1, 0], [r0 + j, top - c, 0], [r0 + j + c, top, c], [r1 - j - c, top, c], [r1 - j, top - c, 0], [r1 - j, top - 0.1, 0]], at = ([r, h, e], t) => { const w = (j + e) / r, q = a + w + (b - a - 2 * w) * t; return [r * Math.cos(q), h, r * Math.sin(q)]; };
    for (let k = 0; k + 1 < rows.length; k++) for (let q = 0; q < m; q++) { const A = at(rows[k], q / m), B = at(rows[k], (q + 1) / m), C = at(rows[k + 1], (q + 1) / m), D = at(rows[k + 1], q / m), u = V(C).sub(V(A)).cross(V(D).sub(V(B))).normalize(); if (k === 2 && u.y < 0 || k < 2 && u.x * A[0] + u.z * A[2] > 0 || k > 2 && u.x * A[0] + u.z * A[2] < 0) u.negate(); H.quad(A, B, C, D, Array(4).fill(u.toArray())); } }
  return H.geometry();
}

export function post(h, outline, levels = 26) {
  const H = new Heap(), ring = (t) => { const [a, b, w] = outline(t), c = Math.min(0.07, w * 0.3), y = -0.2 + (h + 0.2) * t; return [[a + c, -w], [b - c, -w], [b, -w + c], [b, w - c], [b - c, w], [a + c, w], [a, w - c], [a, -w + c]].map(([x, z]) => [x, y, z]); };
  const R = Array.from({ length: levels + 1 }, (_, i) => ring(i / levels)), mid = R.map((q) => (q[0][0] + q[1][0]) / 2);
  const faces = R.slice(1).map((q, i) => q.map((_, j) => { const e = (j + 1) % 8, u = V(R[i][e]).sub(V(R[i][j])).cross(V(q[j]).sub(V(R[i][j]))).normalize(), m = V(R[i][j]).add(V(R[i][e])).multiplyScalar(0.5); return u.x * (m.x - mid[i]) + u.z * m.z < 0 ? u.negate() : u; }));
  const nAt = (i, j) => { const a = faces[Math.max(0, i - 1)][j], b = faces[Math.min(levels - 1, i)][j]; return a.clone().add(b).normalize().toArray(); };
  for (let i = 0; i < levels; i++) for (let j = 0; j < 8; j++) { const e = (j + 1) % 8; H.quad(R[i][j], R[i][e], R[i + 1][e], R[i + 1][j], [nAt(i, j), nAt(i, j), nAt(i + 1, j), nAt(i + 1, j)]); }
  return H.geometry((x, y) => [0.6 + 0.4 * Math.min(1, y / 1.5), 0, 0]);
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
  const face = (r, y0, y1, n) => D.quad([r, y0, -wide], [r, y0, wide], [r, y1, wide], [r, y1, -wide], Array(4).fill([n, 0, 0])); face(p0, -0.5, y(p0) - B.thick, 1); face(p1, -0.5, y(p1) - B.thick, -1);   // where the solid ends stop at the water
  // the parapets' own two ends
  for (const s of [-1, 1]) for (const [r, n] of [[B.from, -1], [end(0), 1]]) { const h = y(r) + B.high + 0.02 + Math.max(0, P.top - liftAt(P, r)) * 0.28, o = s * (wide + 0.1); S.quad([X(r, s * B.half), -0.5, s * B.half], [X(r, o), -0.5, s * wide], [X(r, o), h, o], [X(r, s * B.half), h, s * B.half], Array(4).fill([n, 0, 0])); }
  return { deck: D.geometry(), sides: S.geometry(), line: G.geometry() };
}
