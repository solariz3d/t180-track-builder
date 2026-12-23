// app/home/world/areas/base/ground.js: WHAT IS LAID AND PAINTED ON THE LAKE: the runway, its taxiways and apron, the road, two strips marked in black oil on the
// clay, and the pale scuffs of everything that has turned there. Flat ribbons a hand's breadth over the land, drawn by their own metres along and across.
//   RUNWAY { x0, x1, z, w }     ROAD, STRIPS       the area's own metres (plan.js)
//   buildGround(ctx) -> { group, tris }
import { plain } from '../grandstand/rock.js';

export const RUNWAY = { x0: -1300, x1: 1300, z: 40, w: 50 };
export const ROAD = [[-120, 668], [-120, 560], [-120, 420], [-122, 200], [-122, 70], [-122, -60], [-126, -220], [-110, -330], [-96, -392]];
export const STRIPS = [{ x: 330, z: 330, len: 1500, w: 91, turn: 7 }, { x: -640, z: 340, len: 1050, w: 91, turn: -16 }];
const TAXI = [[[60, -398], [60, 20]], [[-1240, 20], [-1240, -120], [-1180, -190], [-1060, -210], [-330, -214], [60, -214]], [[60, -214], [500, -214], [1060, -210], [1180, -190], [1240, -120], [1240, 20]]];
const SCUFFS = [[[900, 60], [700, 120], [420, 150], [120, 260], [60, 420], [220, 500], [420, 440], [430, 300], [300, 190], [120, 150], [-60, 130]], [[-1200, 90], [-900, 170], [-560, 190], [-300, 330], [-420, 470], [-640, 450], [-700, 320], [-560, 230]], [[1290, 40], [1330, 160], [1250, 330], [1000, 420], [640, 400]], [[180, -300], [330, -170], [560, -110], [900, -100], [1180, -60]], [[-300, -330], [-460, -150], [-820, -90], [-1100, -60]]];

const smooth = (p, step) => { const g = (i) => p[Math.max(0, Math.min(p.length - 1, i))], out = []; for (let i = 0; i + 1 < p.length; i++) { const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)], n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); } } out.push(p[p.length - 1]); return out; };

export function buildGround(ctx) {
  const { THREE, TSL } = ctx, { vec2, vec3, float, mix, smoothstep, fract, abs, max, fwidth, uv, mx_noise_float, positionWorld: P } = TSL, L = ctx.light, group = new THREE.Group(); let tris = 0;
  const ribbon = (p, w, y, mat, name, order) => { const pos = [], t = [], ix = []; let s = 0; p.forEach((c, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; if (i) s += Math.hypot(c[0] - p[i - 1][0], c[1] - p[i - 1][1]);
      for (const e of [-1, 1]) { pos.push(c[0] + nx * e * w / 2, y, c[1] + nz * e * w / 2); t.push(s, e * w / 2); } if (i) { const k = 2 * i; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); tris += ix.length / 3;
    const m = new THREE.Mesh(g, mat); m.name = name; m.renderOrder = order; group.add(m); return m; };
  const n = (x, y, k) => mx_noise_float(vec3(x, y, k)), xz = P.xz, clay = mix(vec3(0.67, 0.515, 0.385), vec3(0.76, 0.635, 0.505), n(xz.x.mul(0.03), xz.y.mul(0.03), 2).mul(0.5).add(0.5));
  // 1 between a and b, its edges as wide as a pixel
  const band = (x, a, b) => { const w = fwidth(x).max(0.02); return smoothstep(float(a).sub(w), float(a).add(w), x).mul(smoothstep(float(b).add(w), float(b).sub(w), x)); };
  const up = vec3(0, 1, 0), done = (alb, alpha, offset, glow = null) => plain(ctx, L.fog(glow ? L.lit(alb, up, P).add(alb.mul(glow)) : L.lit(alb, up, P), P), { transparent: true, alpha, offset });
  const u = uv().x, v = uv().y, big = n(xz.x.mul(0.05), xz.y.mul(0.05), 5), mid = n(xz.x.mul(0.4), xz.y.mul(0.4), 6).mul(smoothstep(2.2, 0.5, fwidth(xz.x).max(fwidth(xz.y)))), grit = n(xz.x.mul(5), xz.y.mul(5), 7);
  // cracks that run across and along, broken off here and there, sealed with tar; gone where a pixel is wider than they are
  const fine = smoothstep(0.5, 0.05, fwidth(v).max(fwidth(u))), crackAt = (q, w, k) => smoothstep(0.05, 0.015, abs(fract(q.div(w).add(n(xz.x.mul(0.35), xz.y.mul(0.35), k).mul(0.055)).add(n(xz.x.mul(2.1), xz.y.mul(2.1), k).mul(0.006))).sub(0.5)).mul(w)).mul(smoothstep(0.02, 0.2, n(xz.x.mul(0.07), xz.y.mul(0.07), k + 20)));
  const cracked = max(crackAt(u, 23, 11), max(crackAt(v, 9.5, 12), crackAt(u.add(v.mul(0.6)), 41, 13))).mul(fine).mul(0.5), patch = smoothstep(0.42, 0.44, n(TSL.floor(u.div(7.6)).mul(0.77), TSL.floor(v.div(7.6)).mul(0.91), 31)).mul(0.22), ragged = (half, soft) => smoothstep(float(half), float(half).sub(soft), abs(v).add(mid.mul(soft * 0.8)).add(big.mul(soft * 0.6)));
  const blot = n(xz.x.mul(1.3), xz.y.mul(1.3), 14).mul(0.07).add(n(xz.x.mul(17), xz.y.mul(17), 15).mul(0.11).mul(smoothstep(0.12, 0.02, fwidth(v)))).add(1);
  const slab = (cell, dark) => { const j = (q) => { const f = abs(fract(q.div(cell)).sub(0.5)).mul(-1).add(0.5).mul(cell), w = fwidth(q).max(0.02); return smoothstep(w.add(0.03), 0.0, f).mul(smoothstep(1.2, 0.1, w)); }; return max(j(u), j(v)).mul(dark); };
  const dust = (half) => smoothstep(0.1, 0.75, big.mul(0.6).add(mid.mul(0.45)).add(smoothstep(half * 0.62, half, abs(v)).mul(0.55)));

  // the lake's own skin, laid over the land's: clay in plates that curl a little at the rim, giant plates faint under them, salt where water stood last
  const px = fwidth(xz.x).max(fwidth(xz.y)), warp = vec2(n(xz.x.mul(0.9), xz.y.mul(0.9), 41), n(xz.x.mul(0.9), xz.y.mul(0.9), 42)).mul(0.16), sway = vec2(n(xz.x.mul(0.07), xz.y.mul(0.07), 44), n(xz.x.mul(0.07), xz.y.mul(0.07), 45)).mul(0.14), plate = (size, off, bend) => { const d = TSL.mx_worley_noise_vec2(vec2(xz.add(off)).div(size).add(bend)); return d.y.sub(d.x); };
  const small = plate(0.62, 3, warp), giant = plate(27, 7, sway), nearS = smoothstep(0.09, 0.015, px), crack = smoothstep(0.075, 0.015, small).mul(nearS), rimS = smoothstep(0.3, 0.09, small).mul(nearS), crackG = smoothstep(px.div(27).add(0.016), 0.002, giant).mul(smoothstep(2.2, 0.4, px));
  const salt = smoothstep(0.05, 0.7, n(xz.x.mul(0.011), xz.y.mul(0.017), 43).add(mid.mul(0.2))), bed = mix(clay, vec3(0.82, 0.74, 0.645), salt.mul(0.55)).mul(grit.mul(0.06).add(mid.mul(0.06)).add(big.mul(0.05)).add(1)).mul(rimS.mul(0.07).add(1)).mul(float(1).sub(crack.mul(0.52))).mul(float(1).sub(crackG.mul(0.28)));
  const shore = smoothstep(0, 90, float(1350).sub(abs(u.sub(1350))).add(big.mul(34))).mul(smoothstep(0, 70, float(505).sub(abs(v)).add(big.mul(30))));
  ribbon([[-1350, 105], [0, 105], [1350, 105]], 1010, 0.012, done(bed, shore, 1), 'base-lakebed', -1);

  const LEN = RUNWAY.x1 - RUNWAY.x0, e = abs(u.sub(LEN / 2)).mul(-1).add(LEN / 2), av = abs(v), H = RUNWAY.w / 2;   // e: metres from the nearer end
  const white = max(max(band(fract(u.div(61)).mul(61), 0, 36.6).mul(band(av, -1, 0.46)).mul(band(e, 75, 9999)), band(av, H - 2.6, H - 1.7)), max(band(fract(av.div(3.5)).mul(3.5), 0.85, 2.6).mul(band(av, -1, H - 4)).mul(band(e, 9, 55)), band(e, 305, 351).mul(band(av, 5, 11))));
  const rubber = band(e, 230, 760).mul(smoothstep(230, 380, e)).mul(smoothstep(760, 480, e)).mul(smoothstep(11, 2, av)).mul(n(u.mul(0.012), v.mul(2.2), 3).mul(0.5).add(0.75));
  let tar = mix(vec3(0.20, 0.185, 0.17), vec3(0.30, 0.27, 0.24), big.mul(0.5).add(0.5)).mul(grit.mul(0.1).add(mid.mul(0.12)).add(1)).mul(blot).mul(float(1).sub(slab(7.6, 0.4)).sub(cracked).sub(patch)); tar = mix(tar, vec3(0.05), rubber.clamp(0, 1).mul(0.75)); tar = mix(tar, vec3(0.78, 0.75, 0.68), white.mul(smoothstep(-0.55, 0.1, mid.add(grit.mul(0.5)))).mul(0.82)); tar = mix(tar, clay, dust(H).mul(0.7));
  ribbon([[RUNWAY.x0, RUNWAY.z], [0, RUNWAY.z], [RUNWAY.x1, RUNWAY.z]], RUNWAY.w + 3, 0.09, done(tar, ragged(H + 1.2, 0.6), 6), 'base-runway', 3);

  const yellow = band(av, -1, 0.12), poured = mix(vec3(0.44, 0.40, 0.35), vec3(0.54, 0.49, 0.43), big.mul(0.5).add(0.5)).mul(grit.mul(0.07).add(mid.mul(0.09)).add(1)).mul(float(1).sub(slab(6, 0.35)).sub(cracked.mul(0.7)));
  const oil = smoothstep(0.34, 0.62, n(xz.x.mul(0.13), xz.y.mul(0.13), 9)).mul(0.4);
  const taxi = done(mix(mix(poured, vec3(0.62, 0.45, 0.12), yellow.mul(0.7)), clay, dust(9).mul(0.75)), ragged(9.6, 0.5), 5);
  TAXI.forEach((p) => ribbon(smooth(p, 24), 20, 0.07, taxi, 'base-taxiway', 2));
  // the light that falls out through the door left ajar: a fan on the concrete, from the gap (x 37 to 48, z -527) outward
  const out = v.add(66), side = abs(u.sub(292.5)), fan = smoothstep(out.mul(0.42).add(6.5), out.mul(0.2).add(3.5), side).mul(smoothstep(-1.5, 0.5, out)).div(out.max(0).mul(0.055).add(1)).mul(smoothstep(75, 30, out));
  ribbon([[-250, -466], [60, -466], [370, -466]], 136, 0.06, done(mix(poured.mul(float(1).sub(oil)), clay, dust(68).mul(0.6)), ragged(67.4, 1.4), 4, vec3(1, 0.72, 0.42).mul(fan).mul(0.75)), 'base-apron', 1);
  const wheel = smoothstep(0.75, 0.2, abs(av.sub(1.55))).mul(0.18), roadAlb = mix(vec3(0.24, 0.215, 0.19), vec3(0.33, 0.29, 0.25), big.mul(0.5).add(0.5)).mul(grit.mul(0.12).add(1)).mul(float(1).sub(wheel).sub(cracked));
  ribbon(smooth(ROAD, 12), 8, 0.075, done(mix(roadAlb, clay, dust(3.6).mul(0.8)), ragged(3.8, 0.5), 5), 'base-road', 2);
  // the strips on the clay: two black lines of oil and a broken one across each end
  const black = done(vec3(0.075, 0.06, 0.05).mul(grit.mul(0.2).add(1)), ragged(1.5, 0.7).mul(smoothstep(-0.75, -0.2, mid.add(big.mul(0.5)))).mul(0.86), 4);
  for (const s of STRIPS) { const c = Math.cos(s.turn * Math.PI / 180), q = Math.sin(s.turn * Math.PI / 180), at = (a, b) => [s.x + c * a - q * b, s.z + q * a + c * b], h = s.len / 2, k = s.w / 2; for (const b of [-k, k]) ribbon([at(-h, b), at(0, b), at(h, b)], 3.2, 0.05, black, 'base-strip', 1); for (const a of [-h, h]) for (const b of [-30, -10, 10, 30]) ribbon([at(a, b - 6), at(a, b + 6)], 3.2, 0.05, black, 'base-strip', 1); }
  const pair = smoothstep(0.42, 0.12, abs(av.sub(1.1))), scuff = done(clay.mul(0.8), pair.mul(smoothstep(-0.5, 0.3, big.add(mid.mul(0.4)))).mul(0.5), 3);
  for (const p of SCUFFS) for (const d of [0, 3.4, -5.1]) ribbon(smooth(p.map(([x, z], i) => [x + d * (1 + i % 3), z - d * (i % 2 ? 2 : 0.6)]), 10), 3.4, 0.04, scuff, 'base-scuffs', 0);
  return { group, tris };
}
