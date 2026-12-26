// app/home/world/areas/aqueduct/cast.js: WHAT THE WATERWORKS ARE MADE OF, CLOSE TO: concrete cast against panels, the sand that has blown against it, and the
// marks of wheels. The kit's `concrete` is a scan of concrete poured against boards: right for a wall seen across a canyon, timber when it is a pier at arm's length.
//
//   const cast = await castOf({ kit, THREE, TSL, light, rest })    light: the desert's own (ctx.light), so sand lies in the light the land has
//     cast.concrete({ tint, shadow, wet })   panels 1.2 m wide and 2.4 m high, a pour line at every lift, tie holes, runs of old rain under a lip. uv in metres:
//                                      v counts up from the ground on what stands on it, and from LIFT (a whole number of lifts far from it) on what hangs from a
//                                      lip. Masks: r open sky, g worn or limed, b damp, and alpha how far under the nearest lip (LIP metres is 0; none is 1).
//                                      wet: (P) => vec3(wet, limed, under water), each 0..1, for a place that has its own water
//     cast.sand({ shadow })            a drift lying on the land in the land's own colour. r shade at its foot, g limed crust, b damp, alpha where it is
//     cast.tracks({ shadow })          wheel marks: uv.x metres from the middle of the track, uv.y metres along it, alpha how worn
//     cast.grain                       the noises, scans and line drawing it is made with, for a material of the same family (../dam/wall.js)
//     dressIn(object, 'concrete', material, order)   puts a material on one named surface of what kit.one() gave, on its near version only
import { grainOf, fetchDds } from '../../kit/surface.js';
import { askFor } from '../../again.js';
import { leanAt } from '../../outside/grounds.js';

export const LIFT = 120, LIP = 25, PANEL = [1.2, 2.4];
const KIT = new URL('../../assets/kit/', import.meta.url), LIME = [0.66, 0.62, 0.55], SOIL = [0.44, 0.265, 0.165];

// sand and tracks are drawn over the kit's shadow on the land (S.ground is 1, S.pools 2) and take the shadow themselves: under it, a bank would wear the shadow of the ground behind it
export const OVER = { sand: 1.4, tracks: 1.5 };
export function dressIn(o, surface, material, order = 0) { (o.isLOD ? o.levels[0].object : o).traverse((m) => { if (m.isMesh && m.name.endsWith(`-${surface}`)) { m.material = material; if (order) { m.renderOrder = order; m.userData.noShadow = true; } } }); return o; }

// four seamless noises in one small picture, coarse to fine: r 5, g 11, b 29 and a 64 lumps to the side
async function noiseOf(THREE, rest) {
  const S = 256, d = new Uint8Array(S * S * 4), h = (i, j, s) => { let t = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 982451653); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }, f = (t) => t * t * (3 - 2 * t);
  for (const [c, [per, seed]] of [[5, 3], [11, 19], [29, 31], [64, 47]].entries()) { const v = new Float32Array(S * S); let lo = 1e9, hi = -1e9;
    for (let o = 0, n = per, amp = 1; o < 3 && n <= 128; o++, n *= 2, amp *= 0.5) for (let y = 0; y < S; y++) { if (y % 32 === 0) await rest(); const gy = y / S * n, j = Math.floor(gy), b = f(gy - j), j1 = (j + 1) % n; for (let x = 0; x < S; x++) { const gx = x / S * n, i = Math.floor(gx), a = f(gx - i), i1 = (i + 1) % n; v[y * S + x] += amp * ((h(i, j, seed + o) * (1 - a) + h(i1, j, seed + o) * a) * (1 - b) + (h(i, j1, seed + o) * (1 - a) + h(i1, j1, seed + o) * a) * b); } }
    for (const q of v) { if (q < lo) lo = q; if (q > hi) hi = q; } for (let i = 0; i < v.length; i++) d[i * 4 + c] = Math.round((v[i] - lo) / (hi - lo) * 255); }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }

export async function castOf({ kit, THREE, TSL, light: air, rest = async () => {} }) {
  const { Fn, float, vec2, vec3, uv, attribute, texture, positionWorld, normalWorld, normalize, smoothstep, mix, fract, floor, fwidth, hash, length, exp, sign, dot, cross, dFdx, dFdy, inverseSqrt, max, mx_noise_float, cameraPosition } = TSL, light = kit.light;
  const r = await askFor(new URL('surfaces.json', KIT)); if (!r.ok) throw new Error(`cast: surfaces.json answered ${r.status}`); const table = await r.json(), plaster = grainOf({ base: KIT, table, name: 'adobe' }), grit = grainOf({ base: KIT, table, name: 'asphalt' }), sandy = grainOf({ base: KIT, table, name: 'sand' }); const slope = async () => { const d = await fetchDds(new URL('sand_n.dds', KIT), false), t = new THREE.CompressedTexture(d.mips, d.w, d.h, d.format); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.generateMipmaps = false; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; }, [grains] = await Promise.all([slope(), plaster.ready, grit.ready, sandy.ready]);
  if (kit.send) await kit.send([plaster.pic, grit.pic, sandy.pic, grains]);
  const tex = await noiseOf(THREE, rest), nz = (p) => texture(tex, p), owned = [plaster, grit, sandy, tex, grains], grey = (c) => dot(c, vec3(0.33, 0.4, 0.27)), basic = (name, o) => { const m = new THREE.MeshBasicNodeMaterial(o); m.name = name; m.setupEnvironment = () => null; owned.push(m); return m; };
  // how far a metre value is from the nearest whole number of steps; a line of half width w there, no thinner than a pixel but fainter for it
  const off = (x, step) => fract(x.div(step).sub(0.5)).sub(0.5).abs().mul(step), line = (d, w, px) => smoothstep(float(w).add(px), float(w).mul(0.3), d).mul(float(w).mul(1.6).div(px.max(1e-5)).min(1));
  // which way a surface's own u runs in the world
  const along = (P, Ng, U) => { const p1 = dFdx(P), p2 = dFdy(P), u1 = dFdx(U.x), u2 = dFdy(U.x), s = sign(dot(cross(p1, p2), Ng)), T = cross(p2, Ng).mul(u1).add(cross(Ng, p1).mul(u2)).mul(s); return T.mul(inverseSqrt(dot(T, T).max(1e-20))); };
  const land = (P) => mix(vec3(0.55, 0.255, 0.135), vec3(0.70, 0.405, 0.24), mx_noise_float(vec3(P.xz.mul(0.004), 1)).mul(0.5).add(0.5)).mul(leanAt(P)).mul(mix(vec3(1), sandy.at(vec2(P.x, P.z.negate())), smoothstep(75, 18, length(P.sub(cameraPosition))).mul(0.7)));   // the bare land's own colour and grain, as outside/landskin.js lays them
  const ripples = (P) => { const n = texture(grains, vec2(P.x, P.z).div(3)), k = smoothstep(75, 18, length(P.sub(cameraPosition))).mul(0.42); return vec3(n.a.mul(2).sub(1).mul(k), 0, n.g.mul(2).sub(1).mul(k).negate()); };

  const onLand = (S, alb, N, P) => { const s = air.shadeOf(P); let k = float(1); if (S) k = mix(float(1), S.at(P, normalize(normalWorld)), smoothstep(S.radius, S.radius * 0.8, length(P.xz.sub(vec2(S.center.x, S.center.z))))); return air.lit(alb, N, P, vec2(s.x.mul(k), s.y)); };
  const concrete = ({ tint = [1, 1, 1], shadow = null, wet = null } = {}) => { const m = basic('cast-concrete'); m.colorNode = Fn(() => {
    const P = positionWorld, Ng = normalize(normalWorld), U = uv(), M = attribute('color', 'vec4'), px = fwidth(U).max(1e-5), [W, H] = PANEL, wall = smoothstep(0.8, 0.45, Ng.y.abs()), under = smoothstep(-0.2, -0.6, Ng.y);
    const big = nz(U.div(vec2(31, 23))), mid = nz(U.div(4.7).add(0.37)), fine = nz(U.div(0.83).add(0.11)), hung = smoothstep(LIFT / 2, LIFT / 2 + 1, U.y);
    // each panel and each lift came out its own grey
    const cell = floor(U.div(vec2(W, H))), one = hash(cell.x.add(512).mul(97).add(cell.y.add(512).mul(1031))), lift = hash(cell.y.add(700));
    let alb = vec3(0.32, 0.285, 0.24).mul(vec3(...tint)).mul(mix(float(1), grey(plaster.at(U.div(1.35))), 0.75)).mul(mix(float(1), grey(grit.at(U)), 0.6));
    alb = alb.mul(big.g.sub(0.5).mul(0.30).add(1)).mul(mid.r.sub(0.5).mul(0.20).add(1)).mul(one.sub(0.5).mul(0.13).add(1)).mul(lift.sub(0.5).mul(0.10).add(1));
    // the pour line wanders a finger's width; under it the next lift has bled, over it is a pale lip; between panels a hair of a groove
    const v = U.y.add(fine.g.sub(0.5).mul(0.035)), dv = off(v, H), du = off(U.x, W), pour = line(dv, 0.011, px.y), seam = line(du, 0.005, px.x), low = fract(v.div(H)).mul(H), high = float(H).sub(low);
    const face = wall.max(under), bleed = exp(high.mul(-7)).mul(smoothstep(0.35, 0.75, nz(vec2(U.x.div(1.9), cell.y.mul(0.31))).b)), laitance = exp(low.mul(-16)).mul(mid.b);
    alb = alb.mul(float(1).sub(bleed.mul(0.22).mul(face))).mul(laitance.mul(0.10).mul(face).add(1)).mul(float(1).sub(exp(du.mul(-22)).mul(0.07).mul(face)));
    alb = alb.mul(float(1).sub(pour.mul(0.50).mul(face))).mul(float(1).sub(seam.mul(0.40).mul(face)));
    // the ties' holes, two across a panel and two up it, a rusty tear under a few; and the pin holes air left
    const t = vec2(fract(U.x.div(0.6)).sub(0.5).mul(0.6), fract(U.y.div(1.2)).sub(0.5).mul(1.2)), tp = px.x.max(px.y), td = length(t), which = hash(floor(U.x.div(0.6)).add(900).mul(53).add(floor(U.y.div(1.2)).add(900).mul(877)));
    const hole = smoothstep(float(0.015).add(tp), 0.008, td).mul(float(0.024).div(tp).min(1).pow(2)), ring = smoothstep(float(0.030).add(tp), 0.014, td).mul(float(0.036).div(tp).min(1).pow(2));
    const tear = smoothstep(0.020, 0.004, t.x.add(fine.r.sub(0.5).mul(0.012)).abs()).mul(smoothstep(-0.34, -0.02, t.y)).mul(smoothstep(0.01, -0.01, t.y)).mul(smoothstep(0.72, 0.80, which)).mul(float(0.012).div(tp).min(1)), pin = smoothstep(0.80, 0.90, nz(U.div(0.41)).a).mul(smoothstep(0.35, 0.65, mid.g)).mul(float(0.0022).div(tp).min(1));
    alb = alb.mul(float(1).sub(ring.mul(0.20).mul(face))).mul(float(1).sub(hole.mul(0.62).mul(face))).mul(float(1).sub(pin.mul(0.38).mul(face))); alb = mix(alb, vec3(0.20, 0.105, 0.06), tear.mul(0.55).mul(wall));
    alb = alb.mul(smoothstep(0.3, 1, M.g.add(fine.b.sub(0.5).mul(0.7))).mul(0.16).add(1));   // worn edges, paler
    // runs down from the lip: dark ones of every length, some limed white. Narrow, and each its own
    const D = M.a.mul(LIP), has = smoothstep(0.985, 0.95, M.a).mul(wall), c1 = nz(vec2(U.x.div(9.7), D.mul(0.006).add(0.2))), c2 = nz(vec2(U.x.div(2.9), D.mul(0.012).add(0.6))), reach = c1.g.mul(c1.g).mul(5.2).add(c2.g.mul(1.1)).add(0.12);
    const run = smoothstep(reach, reach.mul(0.25), D).mul(smoothstep(0.50, 0.74, c2.b.mul(0.62).add(c1.a.mul(0.38)))).mul(smoothstep(0, 1.3, D).mul(0.65).add(0.35)).mul(has), white = smoothstep(reach.mul(1.2), 0, D).mul(smoothstep(0.66, 0.80, nz(vec2(U.x.div(4.3), D.mul(0.01).add(0.9))).b)).mul(has);
    alb = mix(alb, alb.mul(vec3(0.44, 0.42, 0.40)), run.mul(0.62)); alb = mix(alb, vec3(...LIME), white.mul(0.42));
    // damp, its edge drawn by the grain, with a tide of lime where it dries
    const ragged = M.b.add(nz(vec2(U.x.div(3.4), U.y.div(37))).b.sub(0.5).mul(0.62)).add(mid.g.sub(0.5).mul(0.24)).add(fine.g.sub(0.5).mul(0.05)); let damp = smoothstep(0.50, 0.86, ragged).mul(0.9), lime = smoothstep(0.36, 0.50, ragged).mul(smoothstep(0.66, 0.54, ragged)).mul(0.55).mul(M.b.min(0.6).div(0.6));
    let rough = float(0.88), sunk = float(0); if (wet) { const w = wet(P, fine, mid); damp = damp.max(w.x); lime = lime.max(w.y); sunk = w.z; }
    alb = mix(alb, vec3(...LIME), lime.mul(0.6).mul(float(1).sub(damp))); alb = alb.mul(mix(vec3(1), vec3(0.40, 0.375, 0.34), damp)); alb = mix(alb, vec3(0.045, 0.05, 0.032), sunk.mul(0.75)); rough = mix(rough, float(0.34), damp.mul(0.8));
    // the ground's own colour thrown up the foot by rain, and lying on what looks up
    const foot = smoothstep(mid.r.mul(1.5).add(0.25), 0, U.y.max(0)).mul(wall).mul(float(1).sub(hung)), top = smoothstep(0.6, 0.95, Ng.y).mul(smoothstep(0.30, 0.72, mid.g.mul(0.7).add(fine.r.mul(0.3))));
    alb = mix(alb, vec3(...SOIL), foot.mul(0.45).add(top.mul(0.42)).mul(float(1).sub(damp.mul(0.75))));
    const N = normalize(Ng.add(along(P, Ng, U).mul(fine.b.sub(0.5).mul(0.05).add(sign(fract(U.x.div(W).sub(0.5)).sub(0.5)).mul(seam).mul(0.35))).mul(face)));
    const c = light.lit({ P, N, alb, rough, ao: M.r.mul(float(1).sub(hole.mul(0.5).mul(face))), shadow: shadow ? shadow.at(P, Ng) : float(1) }).add(shadow ? shadow.lampsOn(P, N, light.U).mul(alb) : vec3(0)); return light.fog(c, P); })(); return m; };

  const over = (name, factor) => basic(name, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: factor, polygonOffsetUnits: 2 * factor });
  const sand = ({ shadow = null } = {}) => { const m = over('cast-sand', -1), body = () => { const P = positionWorld, M = attribute('color', 'vec4'), q = P.xz, a = nz(q.div(7.3)), b = nz(q.div(1.9).add(0.4)), n = a.g.mul(0.6).add(b.b.mul(0.4)); return { P, M, q, a, b, n }; };
    m.colorNode = Fn(() => { const { P, M, q, a, b, n } = body(), N = normalize(normalWorld.add(ripples(P))); let alb = land(P).mul(a.r.sub(0.5).mul(0.10).add(1)), k = M.b.add(n.sub(0.5).mul(0.6)).mul(smoothstep(0, 0.08, M.b)); const damp = smoothstep(0.30, 0.78, k), crust = smoothstep(0.12, 0.32, k).mul(smoothstep(0.52, 0.34, k)).max(smoothstep(0.42, 0.80, M.g.add(b.g.sub(0.5).mul(0.8))));
      alb = mix(alb, vec3(0.62, 0.50, 0.40), crust.mul(0.30)); alb = alb.mul(mix(vec3(1), vec3(0.56, 0.53, 0.52), damp));
      return light.fog(onLand(shadow, alb, N, P).mul(M.r.mul(0.6).add(0.4)), P); })();
    m.opacityNode = Fn(() => { const { M, n } = body(); return smoothstep(0.10, 0.62, M.a.add(n.sub(0.5).mul(0.55))).mul(smoothstep(0, 0.12, M.a)); })(); return m; };

  // two ruts pressed into the sand, a low pale ridge thrown up each side, the tread in them close to
  const tracks = ({ shadow = null } = {}) => { const m = over('cast-tracks', -1.5), shape = () => { const U = uv(), M = attribute('color', 'vec4'), px = fwidth(U).max(1e-5), g = nz(vec2(U.x.div(3.1).add(0.3), U.y.div(17))), f = nz(U.div(1.3)), s = U.x.add(g.g.sub(0.5).mul(0.08)), d = s.abs().sub(0.84), rut = smoothstep(0.19, 0.09, d.abs()), ridge = smoothstep(0.12, 0, d.abs().sub(0.25).abs()), worn = smoothstep(0.22, 0.60, M.a.mul(0.75).add(g.b.mul(0.35)).add(f.g.sub(0.5).mul(0.35))).mul(smoothstep(0, 0.15, M.a)); return { U, M, px, f, s, d, rut, ridge, worn }; };
    m.colorNode = Fn(() => { const { U, px, f, s, d, rut, ridge } = shape(), P = positionWorld, Ng = normalize(normalWorld), near = float(0.03).div(px.y).min(1), bar = smoothstep(0.35, 0.65, fract(U.y.add(d.abs().mul(0.7)).div(0.115)).sub(0.5).abs().mul(2)), side = sign(s).mul(sign(d)), T = along(P, Ng, U);
      const lean = side.mul(smoothstep(0.07, 0.15, d.abs()).mul(smoothstep(0.27, 0.19, d.abs())).mul(-0.42).add(smoothstep(0.25, 0.31, d.abs()).mul(smoothstep(0.42, 0.33, d.abs())).mul(0.26))), N = normalize(Ng.add(ripples(P).mul(rut.oneMinus())).add(T.mul(lean)).add(cross(T, Ng).mul(bar.sub(0.5).mul(0.22).mul(rut).mul(near))));
      const alb = land(P).mul(float(1).sub(rut.mul(0.11)).add(ridge.mul(0.10))).mul(float(1).sub(bar.mul(rut).mul(near).mul(0.12))).mul(f.b.sub(0.5).mul(0.12).add(1)); return light.fog(onLand(shadow, alb, N, P).mul(float(1).sub(rut.mul(0.16))), P); })();
    m.opacityNode = Fn(() => { const { s, rut, ridge, worn } = shape(); return rut.mul(0.9).max(ridge.mul(0.5)).max(smoothstep(1.75, 0.9, s.abs()).mul(0.34)).mul(worn); })(); return m; };

  return { concrete, sand, tracks, grain: { nz, plaster, grit, line, off }, dispose() { owned.forEach((o) => o.dispose()); } };
}

// SAND BLOWN AGAINST WHAT STANDS: a skirt round a rectangle, high at one side and nearly gone at another, its rim lying on the land.
//   skirt(mesher, { x, z, w, d, yaw, high, reach, ground, rnd, damp, base, over })   high m at most against the wall; ground (x, z) => y; damp (a, b) => 0..1, metres from the
//   middle of the rectangle, across it and along it; over: how far it lies in over the top of a low footing; grain: metres between its points; swept (a, b) => 0..1: where feet or a broom keep it off
export function skirt(m, { x, z, w, d, yaw = 0, high = 0.7, reach = 4, ground, rnd, damp = null, over = 0, grain = 1.2, swept = null }) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (a, b) => [x + a * c + b * s, z - a * s + b * c], pts = [], X = w / 2, Z = d / 2, walk = [[-X, Z, 1, 0, w, 0, 1], [X, Z, 0, -1, d, 1, 0], [X, -Z, -1, 0, w, 0, -1], [-X, -Z, 0, 1, d, -1, 0]];
  for (const [a, b, dx, dz, l, nx, nz] of walk) { const n = Math.max(2, Math.round(l / grain)); for (let i = 0; i < n; i++) { const t = i / n * l; pts.push([a + dx * t, b + dz * t, nx, nz, !i]); } }
  // a corner looks out along its diagonal
  pts.forEach((p) => { if (p[4]) { p[2] = Math.sign(p[0]) * 0.707; p[3] = Math.sign(p[1]) * 0.707; } });
  const N = pts.length, k1 = rnd() * 6.3, k2 = rnd() * 6.3, wind = rnd() * 0.5, bank = pts.map(([a, b], i) => { const t = i / N * 2 * Math.PI; return Math.max(0.06, Math.min(1, 0.42 + 0.42 * Math.cos(t - 0.8 - wind) + 0.20 * Math.sin(2 * t + k1) + 0.09 * Math.sin(5 * t + k2))) * (swept ? 1 - swept(a, b) : 1); }), rings = [...(over ? [-over] : []), 0, 0.10, 0.28, 0.55, 1];
  m.sheet('drift', N, rings.length - 1, (i, j) => { const [a, b, nx, nz] = pts[i % N], q = rings[j], out = q < 0 ? q : q * reach * (0.55 + 0.6 * bank[i % N]), A = a + nx * out, B = b + nz * out, [wx, wz] = P(A, B), e = Math.max(0, q), rise = high * bank[i % N] * Math.pow(1 - e, 2.1), h = q < 0 ? high * bank[i % N] - 0.10 : rise;
    return { p: [wx, ground(wx, wz) + 0.03 + h, wz], u: wx, v: -wz, r: 0.50 + 0.5 * smoothT(0, 0.45, e), g: 0, b: damp ? damp(A, B) : 0, a: 1 - Math.pow(e, 1.6) }; }, true);
  return m; }
const smoothT = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
