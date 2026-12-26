// app/home/world/areas/cliffs/ground.js: WHERE PEOPLE WALK. The sand before the homes is the land's own; this only leans on it: every layer multiplies the light already there by
// what a dip in it would do (its slope to the sun, the sky it loses), so the land's grain and colour stay and nothing has an edge.
//
//   buildGround({ ctx, place, at })  -> { group, dispose }      at(x, z): the ground's height, own metres
//     WALKS   the ways, own metres: [points, half the width, how worn 0..1]; a print is a foot 0.3 m long, two to a stride
import { noise3 } from '../cave/rock.js';
export const WALKS = [
  [[[-10.6, 2.2], [-9.2, 6], [-8.8, 12], [-9.4, 18.4]], 0.75, 1],                            // the stair's foot, down the pool's end
  [[[-9.4, 5], [-6.6, 1.5], [-5.6, -4], [-6, -12], [-8, -22]], 0.9, 0.95],                 // into the gap, and the way behind
  [[[-9.2, 13], [-5, 10], [3, 5.4], [14, 1.6], [27, -1], [41, -1.4]], 0.7, 0.75],          // along the foot of the old village
  [[[-27.5, 18], [-25, 21], [-17, 24], [-7, 27.5], [1, 33], [5, 40], [5.5, 52]], 0.8, 0.95],   // from the crossing out to where people stop and look back
  [[[-9.4, 17], [-7, 22], [-3.4, 29]], 0.65, 0.8], [[[-46, 5], [-46, 12], [-45, 18], [-52, 25], [-68, 29]], 0.8, 0.7],
];
const LONE = [ // a few who left the paths: [points, how fresh]
  [[[4, 38], [11, 33], [19, 26], [24, 17], [27, 6]], 0.95], [[[2, 41], [-6, 37], [-15, 33], [-24, 29], [-36, 22]], 0.8], [[[7, 41], [15, 38.5], [26, 35], [40, 27], [55, 19], [70, 15]], 0.9],
  [[[70, 13.4], [58, 14.6], [44, 13], [30, 10], [14, 9.4], [2, 9], [-7, 11]], 0.9], [[[61.5, 17.6], [52, 11], [44, 5], [40, 0]], 0.95], [[[-3, 30], [3, 22], [9, 13], [12, 4]], 0.7],
];

export function buildGround({ ctx, place, at }) {
  const { THREE, TSL } = ctx, { Fn, vec2, vec3, float, attribute, uv, positionWorld, fwidth, length, dot, smoothstep, mix, mx_noise_float } = TSL, U = ctx.light.U, group = new THREE.Group(), own = [];
  const spline = (p, gap) => { const c = new THREE.CatmullRomCurve3(p.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'); return c.getSpacedPoints(Math.max(2, Math.round(c.getLength() / gap))).map((q) => [q.x, q.z]); };
  const side = (P, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const mesh = (pos, t, w, ix, colour, name, order) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 4)); g.setIndex(ix);
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }); m.name = name; m.setupEnvironment = () => null; m.fog = false; m.blending = THREE.MultiplyBlending; m.premultipliedAlpha = true; m.colorNode = colour;
    const o = new THREE.Mesh(g, m); o.name = name; o.renderOrder = order; o.userData.noShadow = true; own.push(g, m); group.add(o); };
  // the way to the sun over the ground, in the world and in the place's own frame: a slope matters only as far as it leans that way
  const a = (90 - place.heading) * Math.PI / 180, S2 = vec3(U.toSun).xz, long = length(S2).max(0.02), toW = S2.div(long), to = vec2(toW.x.mul(Math.cos(a)).sub(toW.y.mul(Math.sin(a))), toW.y.mul(Math.cos(a)).add(toW.x.mul(Math.sin(a))));
  // what the light on flat sand becomes where it rises `rise` a metre toward the sun and keeps `open` of the sky
  const lean = (P, rise, open) => { const amb = vec3(U.oAmb).mul(0.85), sun = vec3(U.sunCol).mul(U.oSun).mul(ctx.light.sunAt(P)), S = vec3(U.toSun); return amb.mul(open).add(sun.mul(S.y.sub(rise.mul(long)).max(0).div(rise.mul(rise).add(1).sqrt()))).div(amb.add(sun.mul(S.y.max(0))).max(1e-4)); }, keep = (P, f, k) => mix(vec3(1), f, float(1).sub(ctx.light.haze(P)).mul(k));

  // the ways: a shallow trough, its floor a mess of old prints, its rims soft
  { const pos = [], t = [], w = [], ix = [], C = 6;
    for (const [line, half, worn] of WALKS) { const P = spline(line, 0.8), base = pos.length / 3; P.forEach(([x, z], i) => { const [dx, dz] = side(P, i), end = Math.min(1, i / 4, (P.length - 1 - i) / 7), wide = half * 2.1 * (1 + 0.25 * noise3(i * 0.21, half * 9, 3)); for (let k = 0; k <= C; k++) { const e = (k / C - 0.5) * 2, X = x - dz * e * wide, Zz = z + dx * e * wide; pos.push(X, at(X, Zz) + 0.035, Zz); t.push(e * 2.1, i * 0.8); w.push(worn * end, 0, 0, 0); if (i && k) { const v = base + i * (C + 1) + k, r = v - C - 1; ix.push(r - 1, r, v - 1, r, v, v - 1); } } }); }
    mesh(pos, t, w, ix, Fn(() => { const P = positionWorld, e = uv().x.abs(), k = attribute('aW', 'vec4').x, px = fwidth(P.x).max(fwidth(P.z)), n = mx_noise_float(vec3(P.xz.mul(0.7), 3)), old = (q) => mx_noise_float(vec3(q.mul(3.1), 5)), fine = smoothstep(0.35, 0.08, px), step = px.max(0.05).toVar(), m = old(P.xz).toVar();
      const trod = smoothstep(1.7, 0.25, e.add(n.mul(0.75)).add(m.mul(0.3))).toVar(), rise = old(P.xz.add(toW.mul(step))).sub(m).div(step).mul(0.05).mul(fine).mul(trod);   // the scuffs' slope to the sun
      return TSL.vec4(keep(P, lean(P, rise, float(1).sub(trod.mul(m.mul(0.1).add(0.08)))).mul(mix(vec3(1), vec3(0.87, 0.85, 0.835), trod)).clamp(0.58, 1.3), k), 1); })(), 'cliffs-walks', 0.86); }

  // single prints
  { const pos = [], t = [], w = [], ix = []; let q = 5; const rnd = () => { q = (Math.imul(q, 1103515245) + 12345) >>> 0; return (q >>> 8 & 0xffff) / 65536; };
    const foot = (x, z, dx, dz, left, k) => { if (k < 0.05 || (x > -77 && x < -9.6 && z > 4 && z < 18.1)) return; const L = 0.31, W = 0.22, b = pos.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = x + dx * v * L - dz * u * W, Zz = z + dz * v * L + dx * u * W; pos.push(X, at(X, Zz) + 0.045, Zz); t.push(u * W * left, v * L); w.push(k, left, dx, dz); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    const walk = (line, k, off = 0, turn = 1) => { const P = spline(line, 0.7); if (turn < 0) P.reverse(); P.forEach(([x, z], i) => { const [dx, dz] = side(P, i), s = i % 2 ? 1 : -1, o = off + s * 0.1 + (rnd() - 0.5) * 0.12, c = (rnd() - 0.5) * 0.4 + s * 0.1, ux = dx * Math.cos(c) - dz * Math.sin(c), uz = dz * Math.cos(c) + dx * Math.sin(c); foot(x - dz * o, z + dx * o, ux, uz, s, k * Math.min(1, (i + 1) / 6, (P.length - i) / 9) * (0.3 + 0.7 * rnd())); }); };
    for (const [line, k] of LONE) walk(line, k); for (const [line, half, worn] of WALKS) for (let i = 0; i < 4; i++) walk(line.map(([x, z], j) => [x + (j && j < line.length - 1 ? (rnd() - 0.5) * half : 0), z]), worn * 0.7, (rnd() + rnd() - 1) * half * 1.7, i % 2 ? 1 : -1);
    mesh(pos, t, w, ix, Fn(() => { const P = positionWorld, p = uv(), w = attribute('aW', 'vec4'), k = w.x, d = w.zw, s = vec2(dot(to, vec2(d.y.negate(), d.x)).mul(w.y), dot(to, d)), far = smoothstep(0.09, 0.02, fwidth(p.y).max(fwidth(p.x)));   // gone before a point covers a third of a print: later they broke into dashes that crawled
      // the ball of the foot and the heel, joined; sand pushed up round them
      const e = (p) => { const oval = (c, r) => length(p.sub(vec2(...c)).div(vec2(...r))); return oval([0.005, 0.068], [0.052, 0.082]).min(oval([-0.003, -0.085], [0.04, 0.056])).min(oval([0.011, -0.01], [0.034, 0.085]).add(0.15)); }, inn = (x) => smoothstep(1.6, 0.2, x), h = (x) => inn(x).mul(-0.021).mul(k.mul(0.5).add(0.5)).add(smoothstep(1.1, 1.6, x).mul(smoothstep(2.4, 1.6, x)).mul(0.006));
      const rag = mx_noise_float(vec3(P.xz.mul(17), 2)).mul(0.22), e0 = e(p).add(rag).toVar(), rise = h(e(p.add(s.mul(0.014))).add(rag)).sub(h(e0)).div(0.014); return TSL.vec4(keep(P, lean(P, rise, float(1).sub(inn(e0).mul(0.2))).clamp(0.45, 1.3), k.mul(far)), 1); })(), 'cliffs-prints', 0.88); }
  return { group, dispose() { own.forEach((o) => o.dispose()); } };
}
