// app/home/world/hub/roof_parts.js: the shapes the roof is put together from. Geometry only, position and normal, no materials.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { TAU } from './roof_plan.js';

// a profile [[r, y], ...] swept round the centre from a0 to a1: smooth round the circle, sharp at every corner of the profile. Capped at its ends if it
// is not a whole turn and the profile is closed
export function revolve(prof, n, a0 = 0, a1 = TAU, closed = true) {
  const pos = [], nor = [], m = prof.length, at = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
  const tri = (p, q) => { pos.push(...p); nor.push(...q); };
  for (let j = 0; j < (closed ? m : m - 1); j++) { const [r0, y0] = prof[j], [r1, y1] = prof[(j + 1) % m], L = Math.hypot(r1 - r0, y1 - y0); if (L < 1e-6) continue;
    const nr = (y1 - y0) / L, ny = -(r1 - r0) / L;   // outward for a profile that runs anticlockwise in (r, y)
    for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n, V = (r, y, t) => { const [x, z] = at(r, t); return [x, y, z]; }, N = (t) => [Math.cos(t) * nr, ny, Math.sin(t) * nr];
      const A = V(r0, y0, a), B = V(r1, y1, a), C = V(r1, y1, b), D = V(r0, y0, b);
      tri(A, N(a)); tri(B, N(a)); tri(C, N(b)); tri(A, N(a)); tri(C, N(b)); tri(D, N(b)); } }
  if (closed && a1 - a0 < TAU - 1e-6) for (const [a, s] of [[a0, -1], [a1, 1]]) { const sh = new THREE.Shape(prof.map(([r, y]) => new THREE.Vector2(r, y))), g = new THREE.ShapeGeometry(sh).toNonIndexed(), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const [x, z] = at(p.getX(k), a); tri([x, p.getY(k), z], [-Math.sin(a) * s, 0, Math.cos(a) * s]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
export const strip = (g) => { g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute('uv'); return g; };

// a pillar, x outward along its own radius, y up from the deck: slim at the foot and leaning out, then opening both ways in one curve until its head carries
// the ring. The same outline as the lower ring's pillars. inX, outX: how far in (negative) and out the head reaches. A recess under the ring, a line of shadow
const NECK = 0.07;
export const pillarOutline = (inX, outX) => (t) => { const k = Math.pow(Math.max(0, (t - 0.22) / 0.78), 2.8), lean = 0.5 * t; return [-0.92 + lean + (inX + 0.42) * k, 0.4 + lean + (outX - 0.9) * k, 0.2 + 0.05 * t + 0.13 * k]; };
export function pillarGeo(h, inX, outX, levels = 36) {
  const f = pillarOutline(inX, outX), loop = (t, y, off = 0) => { let [a, b, w] = f(t); a += off; b -= off; w -= off; const c = Math.min(0.06, w * 0.35); return [[a + c, y, -w], [b - c, y, -w], [b, y, -w + c], [b, y, w - c], [b - c, y, w], [a + c, y, w], [a, y, w - c], [a, y, -w + c]]; };
  const rows = [loop(0, -0.02)]; for (let i = 0; i <= levels; i++) rows.push(loop(i / levels, (h - NECK) * i / levels)); rows.push(loop(1, h - NECK, 0.12), loop(1, h + 0.02, 0.12));
  const pos = []; for (let i = 1; i < rows.length; i++) for (let j = 0; j < 8; j++) { const p = rows[i - 1], q = rows[i], k = (j + 1) % 8; pos.push(...p[j], ...q[j], ...q[k], ...p[j], ...q[k], ...p[k]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

export const around = (geo, mat, angles, r = 0, y = 0) => {   // one instance at each angle, its x along the radius
  const im = new THREE.InstancedMesh(geo, mat, angles.length), M = new THREE.Matrix4(), T = new THREE.Matrix4();
  angles.forEach((a, i) => im.setMatrixAt(i, M.makeRotationY(-a).setPosition(Math.cos(a) * r, y, Math.sin(a) * r)));
  im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); return im; };

// a bar with sloping sides, L metres along z, w0 wide at its foot and w1 at its top
export const kerbBar = (L, w0, w1, h) => { const sh = new THREE.Shape([[-w0 / 2, 0], [w0 / 2, 0], [w0 / 2, h * 0.3], [w1 / 2, h], [-w1 / 2, h], [-w0 / 2, h * 0.3]].map(([x, y]) => new THREE.Vector2(x, y))); return strip(new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }).translate(0, 0, -L / 2)); };

// flat marks on the deck, each built in a frame of its own: at radius r and angle a, `up` metres away from the centre (flip: toward it) and `across` metres
// to the right of whoever reads it. put(r, a, outline) takes a convex outline [[across, up], ...]
export class Marks {
  constructor(y) { this.y = y; this.p = []; }
  put(r, a, outline, flip = false) { const s = flip ? -1 : 1, c = Math.cos(a), n = Math.sin(a), at = ([x, u]) => { const R = r + s * u, t = s * x; return [c * R - n * t, this.y, n * R + c * t]; };
    for (let i = 1; i + 1 < outline.length; i++) this.p.push(...at(outline[0]), ...at(outline[i]), ...at(outline[i + 1])); return this; }
  geometry() { const g = new THREE.BufferGeometry(), n = new Float32Array(this.p.length); for (let i = 1; i < n.length; i += 3) n[i] = 1;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return g; }
}
const SEG = { a: [0, 6, 4, 1], b: [3, 3, 1, 3], c: [3, 0, 1, 3], d: [0, 0, 4, 1], e: [0, 0, 1, 3], f: [0, 3, 1, 3], g: [0, 3, 4, 1] };   // a stencil's strokes on a 4 x 7 grid: x, y, width, height
const DIGIT = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
// the number n, h metres tall, its foot's middle `up` metres from (r, a)
export function number(marks, n, r, a, up, h, flip) { const t = String(n), k = h / 7, w = 4 * k, gap = 1.3 * k, W = t.length * w + (t.length - 1) * gap, cut = 0.13 * k;
  [...t].forEach((d, i) => { const x0 = -W / 2 + i * (w + gap); for (const q of DIGIT[+d]) { const [x, y, sw, sh] = SEG[q];
    marks.put(r, a, [[x0 + x * k + cut, up + y * k + cut], [x0 + (x + sw) * k - cut, up + y * k + cut], [x0 + (x + sw) * k - cut, up + (y + sh) * k - cut], [x0 + x * k + cut, up + (y + sh) * k - cut]], flip); } }); }
// an arrow along the lane, the way the angle grows, L metres long, bent to the circle it lies on
export function arrow(marks, r, a, L) { const n = 6, shaft = L * 0.62, seg = (s0, s1, w0, w1) => { const m = (s0 + s1) / 2, h = (s1 - s0) / 2; marks.put(r, a + m / r, [[-h, -w0], [h, -w1], [h, w1], [-h, w0]]); };
  for (let i = 0; i < n; i++) seg(shaft * i / n, shaft * (i + 1) / n, 0.11, 0.11); seg(shaft, L, 0.42, 0.005); }
