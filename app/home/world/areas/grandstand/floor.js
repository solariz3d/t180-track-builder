// app/home/world/areas/grandstand/floor.js: WHAT THE GROUND BEFORE THE STAND REMEMBERS: a gravel service road under the promenade, dark patches where things were
// parked, rubber laid in arcs, sand blown up against the walls. Flat ribbons a hand over the level floor, in the area's own metres; no course is drawn. here(x, z): the ground's height
//   buildFloor(ctx, here) -> { group, tris, dispose }
import { plain } from './rock.js';

const ARCS = [[[-60, 330], [-30, 300], [10, 296], [30, 320], [18, 348], [-16, 352], [-40, 330], [-26, 306], [6, 300]], [[250, 214], [190, 240], [120, 246], [40, 236], [-60, 238]], [[-420, 250], [-330, 226], [-262, 232], [-210, 262], [-120, 268]], [[-196, 196], [-120, 198], [0, 202], [120, 199], [260, 203]], [[330, 300], [372, 330], [352, 372], [306, 362], [304, 318], [340, 302]]];
const SERVICE = [[-300, 190], [-262, 146], [-222, 141], [-168, 141], [0, 141.5], [168, 141], [240, 146], [300, 190]];
const smooth = (p, step) => { const g = (i) => p[Math.max(0, Math.min(p.length - 1, i))], out = []; for (let i = 0; i + 1 < p.length; i++) { const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)], n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); } } out.push(p[p.length - 1]); return out; };

export function buildFloor(ctx, here) {
  const { THREE, TSL } = ctx, { vec3, float, mix, smoothstep, abs, uv, mx_noise_float, positionWorld: P } = TSL, L = ctx.light, group = new THREE.Group(); let tris = 0;
  // the land under it is not quite level near the stand's foot, so each point takes its own height
  const ground = here, ribbon = (p, w, y, mat, name, cols = 1) => { const pos = [], t = [], ix = []; let s = 0; p.forEach((c, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; if (i) s += Math.hypot(c[0] - p[i - 1][0], c[1] - p[i - 1][1]);
      for (let k = 0; k <= cols; k++) { const e = (k / cols - 0.5) * w, x = c[0] + nx * e, z = c[1] + nz * e; pos.push(x, ground(x, z) + y, z); t.push(s, e); if (i && k) { const q = i * (cols + 1) + k, r = q - cols - 1; ix.push(r - 1, r, q - 1, r, q, q - 1); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); tris += ix.length / 3; const m = new THREE.Mesh(g, mat); m.name = name; group.add(m); };
  const n = (f, k) => mx_noise_float(vec3(P.x.mul(f), P.z.mul(f), k)), big = n(0.06, 1), mid = n(0.5, 2), grit = n(6, 3), av = abs(uv().y), up = vec3(0, 1, 0), done = (alb, alpha, offset) => plain(ctx, L.fog(L.lit(alb, up, P), P), { transparent: true, alpha, offset });
  const ruts = smoothstep(0.7, 0.15, abs(av.sub(1.0))), stones = mix(vec3(0.38, 0.30, 0.235), vec3(0.52, 0.41, 0.32), grit.mul(0.6).add(0.5).clamp(0, 1)).mul(float(1).sub(ruts.mul(0.2)));
  ribbon(smooth(SERVICE, 5), 7.4, 0.08, done(stones, smoothstep(3.6, 2.3, av.add(mid.mul(0.7)).add(big.mul(0.5))).mul(0.85), 5), 'stand-service', 4);
  const pair = smoothstep(0.24, 0.1, abs(av.sub(0.82))), rubber = done(vec3(0.17, 0.105, 0.075), pair.mul(smoothstep(-0.35, 0.35, big.add(mid.mul(0.5)))).mul(0.38), 4);
  for (const p of ARCS) for (const d of [0, 2.9, -4.6]) ribbon(smooth(p.map(([x, z], i) => [x + d * (1 + i % 2), z - d * (i % 3 ? 0.8 : 1.6)]), 4), 2.2, 0.05, rubber, 'stand-rubber');
  const blot = done(vec3(0.27, 0.15, 0.09), smoothstep(0.05, 0.6, n(0.22, 7).add(mid.mul(0.3))).mul(smoothstep(6, 2, av)).mul(0.5), 3); ribbon([[-164, 178.5], [0, 178.5], [164, 178.5]], 12, 0.045, blot, 'stand-stains');
  // sand banked along the foot of each wall: a low ridge, its crest against the concrete
  const drift = done(mix(vec3(0.60, 0.34, 0.20), vec3(0.70, 0.43, 0.27), n(0.3, 9).mul(0.5).add(0.5)).mul(grit.mul(0.05).add(1)), smoothstep(0, 0.35, float(1).sub(av.mul(1.15)).add(mid.mul(0.75)).add(big.mul(0.4))), 4);
  for (const [z, s] of [[184.65, 1], [215.35, -1], [128.9, 1]]) { const g = [], t = [], ix = []; let i = 0; for (let x = -165; x <= 165; x += 1.5, i++) { const h = 0.12 + 0.2 * Math.max(0, Math.sin(x * 0.11 + z) + 0.6 * Math.sin(x * 0.37)); const y = ground(x, z); g.push(x, y + h, z - 0.25 * s, x, y + 0.03, z + s * (0.7 + h * 3)); t.push(x, 0, x, 1); if (i) { const k = 2 * i; ix.push(...(s > 0 ? [k - 2, k - 1, k, k - 1, k + 1, k] : [k - 2, k, k - 1, k - 1, k, k + 1])); } }
    if (z > 215) ix.splice(0, ix.length, ...ix.filter((_, q) => { const x = -165 + Math.floor(q / 6) * 1.5; return x < -56 || x > 67; }));
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); b.setIndex(ix); tris += ix.length / 3; const m = new THREE.Mesh(b, drift); m.name = 'stand-drift'; group.add(m); }
  return { group, tris, dispose() { group.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); } };
}
