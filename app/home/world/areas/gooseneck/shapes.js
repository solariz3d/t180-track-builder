// app/home/world/areas/gooseneck/shapes.js: THREE SHAPES THE STOPS' HANDS (../stops/parts.js) DO NOT HAVE, put down with them: w is a Works, wears what it wears.
//   skin(w, wears, rings, { closed, caps })     a skin over rings of points [[x, y, z], ...], all with as many; it turns its own outside outward
//   loft(w, wears, [[z, half width, underside, top], ...], soft, n)      a body along z through rounded sections; soft 1 an ellipse, less a rounder box
//   wing(w, wears, [[span, leading edge z, chord, thickness, y], ...], up)     a wing through its ribs along x, or standing along y (up: a fin)
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';

const TAU = Math.PI * 2;
export function skin(w, wears, rings, { closed = true, caps = closed } = {}) {
  const n = rings[0].length, p = rings.flat(2), ix = [], mid = rings.map((r) => [0, 1, 2].map((k) => r.reduce((s, q) => s + q[k], 0) / n));
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < (closed ? n : n - 1); j++) { const a = i * n + j, b = i * n + (j + 1) % n; ix.push(a, b, a + n, b, b + n, a + n); }
  // which way it faces: every face against the middle of its own ring
  const v = (i) => p.slice(3 * i, 3 * i + 3); let out = 0; for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [v(ix[i]), v(ix[i + 1]), v(ix[i + 2])], m = mid[Math.floor(ix[i] / n)], e = b.map((q, k) => q - a[k]), f = c.map((q, k) => q - a[k]); out += (e[1] * f[2] - e[2] * f[1]) * (a[0] - m[0]) + (e[2] * f[0] - e[0] * f[2]) * (a[1] - m[1]) + (e[0] * f[1] - e[1] * f[0]) * (a[2] - m[2]); }
  const turn = out < 0; if (turn) for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
  if (caps) for (const [i, last] of [[0, false], [rings.length - 1, true]]) { const c = p.length / 3; p.push(...mid[i], ...rings[i].flat()); for (let j = 0; j < n; j++) { const a = c + 1 + j, b = c + 1 + (j + 1) % n; ix.push(...(last !== turn ? [c, a, b] : [c, b, a])); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return w.put(wears, g);
}
const power = (v, e) => Math.sign(v) * Math.abs(v) ** e;
export const loft = (w, wears, secs, soft = 1, n = 24) => skin(w, wears, secs.map(([z, hw, y0, y1]) => Array.from({ length: n }, (_, j) => { const a = j * TAU / n; return [hw * power(Math.cos(a), soft), (y0 + y1) / 2 + (y1 - y0) / 2 * power(Math.sin(a), soft), z]; })));
// a rib: [share of the chord from the front, share of the thickness over the middle], over the top and back underneath
const RIB = [[0, 0], [0.03, 0.3], [0.12, 0.52], [0.3, 0.62], [0.55, 0.48], [0.8, 0.22], [1, 0.02], [0.8, -0.14], [0.55, -0.28], [0.3, -0.38], [0.12, -0.34], [0.03, -0.2]];
export const wing = (w, wears, ribs, up = false) => skin(w, wears, ribs.map(([s, z, c, t, y = 0]) => RIB.map(([u, v]) => (up ? [v * t, s, z - u * c] : [s, y + v * t, z - u * c]))));
