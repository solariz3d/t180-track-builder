// app/home/world/areas/grandstand/rock.js: ROCK THAT MATCHES THE LAND, for shapes the land's height sheet cannot hold: a face with rooms cut in it, a far butte.
//   noise(x, y, z)                       smooth, -1 to 1
//   sheet(THREE, nu, nv, at, skip)       a surface from at(i, j) -> [x, y, z], triangles left out where skip(i, j) says so
//   rockMaterial(ctx, { pale, coarse, lamps })  the land's beds by height, its streaks and joints, in the land's own light and air. pale: 0..1 how freshly cut
//                                        where the desert hands on its skin (ctx.light.skin) and it is not coarse, that is the rock
//   plain(ctx, node, opts)               a material whose colour node is already lit
import { leanAt } from '../../outside/grounds.js';
const hash = (i, j, k) => { let t = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1440662683); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
const ease = (t) => t * t * (3 - 2 * t), mixN = (a, b, t) => a + (b - a) * t;
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = ease(x - i), v = ease(y - j), w = ease(z - k), h = (a, b, c) => hash(i + a, j + b, k + c), l = (b, c) => mixN(h(0, b, c), h(1, b, c), u);
  return 2 * mixN(mixN(l(0, 0), l(1, 0), v), mixN(l(0, 1), l(1, 1), v), w) - 1;
}

export function sheet(THREE, nu, nv, at, skip = null) {
  const pos = [], ix = [], W = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at(i, j));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (skip && skip(i, j)) continue; const a = j * W + i; ix.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

export function plain(ctx, node, { transparent = false, alpha = null, offset = 0 } = {}) {
  const m = new ctx.THREE.MeshBasicNodeMaterial(); m.setupEnvironment = () => null; m.colorNode = node; m.fog = false;
  if (alpha) m.opacityNode = alpha; if (transparent) { m.transparent = true; m.depthWrite = false; } if (offset) { m.polygonOffset = true; m.polygonOffsetFactor = -offset; m.polygonOffsetUnits = -offset; }
  return m;
}

export function rockMaterial(ctx, { pale = 0, coarse = false, lamps = null, lampTop = null } = {}) {   // lamps: a place's shadow (kit/shadow.js), whose lamps light it after dark; lampTop: [from, to] m in the world, where that light runs out, below the edge of the piece
  if (!coarse && ctx.light.skin) return landRock(ctx, pale, lamps, lampTop);
  const { vec3, float, mix, smoothstep, mx_noise_float, positionWorld: P, normalWorld, cameraPosition, length, normalize } = ctx.TSL, L = ctx.light, N = normalize(normalWorld);
  const near = smoothstep(420, 40, length(P.sub(cameraPosition))), n = (x, y, z) => mx_noise_float(vec3(x, y, z)), y = P.y.add(n(P.x.mul(0.006), 2, P.z.mul(0.006)).mul(5)).add(n(P.x.mul(0.03), 4, P.z.mul(0.03)));
  const thick = n(0.5, y.mul(0.062), 0.5), thin = n(7.5, y.mul(0.26), 0.5), fine = n(3.5, y.mul(0.95), 0.5), steep = smoothstep(0.75, 0.35, N.y);
  let rock = mix(vec3(0.43, 0.165, 0.09), vec3(0.60, 0.275, 0.155), smoothstep(-0.55, 0.55, thick.add(thin.mul(0.3)))); rock = mix(rock, vec3(0.70, 0.445, 0.30), smoothstep(0.2, 0.5, thin.mul(0.7).add(thick.mul(0.4))).mul(0.45));
  rock = mix(rock, vec3(0.66, 0.37, 0.235), float(pale)).mul(fine.mul(0.15).add(1)).mul(n(P.x.mul(0.041), P.y.mul(0.0015), P.z.mul(0.041)).mul(0.24).mul(steep).add(1));
  const streak = smoothstep(0.08, 0.6, n(P.x.mul(0.09), P.y.mul(0.007), P.z.mul(0.09))).mul(steep); rock = rock.mul(float(1).sub(streak.mul(0.42)));
  if (!coarse) rock = rock.mul(mx_noise_float(P.mul(vec3(0.9, 2.6, 0.9))).mul(0.2).add(mx_noise_float(P.mul(vec3(4.1, 9, 4.1))).mul(0.16)).mul(near).add(1));
  const alb = mix(mix(vec3(0.56, 0.31, 0.19), vec3(0.64, 0.37, 0.22), n(P.x.mul(0.1), P.y.mul(0.1), P.z.mul(0.1)).mul(0.5).add(0.5)).mul(leanAt(P)), rock, smoothstep(0.86, 0.62, N.y));
  return plain(ctx, L.fog((L.onLand || L.lit)(alb, normalize(N.add(vec3(0, thin.mul(0.4).add(fine.mul(0.4)).mul(steep), 0))), P), P));
}

// the land's own skin (outside/landskin.js), so the two rocks are one where they meet; fresh-cut rock is a little lighter and less red
function landRock(ctx, pale, lamps, lampTop) {
  const { Fn, vec2, vec3, mix, positionWorld: P, normalWorld, normalize } = ctx.TSL, L = ctx.light;
  return plain(ctx, Fn(() => { const k = L.skin(P, normalize(normalWorld), vec2(0, 0)), cut = mix(vec3(1), vec3(1.16, 1.26, 1.3), pale), alb = k.alb.mul(k.ao).mul(cut), c = L.lit(alb, k.N, P); return L.fog(lamps ? c.add(lamps.lampsOn(P, k.N, L.U).mul(alb).mul(lampTop ? ctx.TSL.smoothstep(lampTop[1], lampTop[0], P.y) : 1)) : c, P); })());
}
