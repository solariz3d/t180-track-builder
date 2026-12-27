// app/home/world/props/tufts.js: DRY GRASS where no wheel and no broom goes: at the foot of walls, round what has not been moved for years. Near only, blades as triangles; what wears the same is one draw a place.
//   tufts(w, ground, [[x, z], ...], r)     a tuft at each spot. ground(x, z): the height there. r: the place's own row of chances (shapes.js rnd), so a place looks the same each time
import * as THREE from '../../../vendor/three/build/three.webgpu.js';

const WEARS = ['trunk', 'trunk', 'straw', 'trunk', 'leaf'];
export function tufts(w, ground, spots, r) {
  w.fine(() => { for (const [x, z] of spots) { const y = ground(x, z), high = 0.2 + 0.5 * r() ** 1.5, n = 22 + Math.floor(r() * 20), wide = 0.06 + 0.17 * r(), p = []; for (let i = 0; i < n; i++) { const a = r() * 6.28, d = wide * Math.sqrt(r()), b = a + (r() - 0.5) * 1.4, h = high * (0.5 + 0.5 * r()), out = h * (0.15 + 0.6 * r()), t = 0.0045 + 0.0045 * r(), X = x + d * Math.cos(a), Z = z + d * Math.sin(a), sx = -Math.sin(b) * t, sz = Math.cos(b) * t, mx = X + Math.cos(b) * out * 0.35, mz = Z + Math.sin(b) * out * 0.35, F = [X - sx, y, Z - sz], G = [X + sx, y, Z + sz], M = [mx - sx * 0.8, y + h * 0.62, mz - sz * 0.8], N = [mx + sx * 0.8, y + h * 0.62, mz + sz * 0.8], T = [X + Math.cos(b) * out, y + h, Z + Math.sin(b) * out]; p.push(F, G, N, F, N, M, M, N, T, G, F, N, N, F, M, N, M, T); }
    w.put(WEARS[Math.floor(r() * WEARS.length)], () => { const g = new THREE.BufferGeometry().setFromPoints(p.map((v) => new THREE.Vector3(...v))), q = new Float32Array(p.length * 3); for (let i = 0; i < p.length; i++) { q[3 * i] = (p[i][0] - x) * 0.8; q[3 * i + 1] = 1; q[3 * i + 2] = (p[i][2] - z) * 0.8; } g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); return g; }); } });
  return w; }
