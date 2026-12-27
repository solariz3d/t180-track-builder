// app/home/world/hub/materials.js: WHAT THE HUB IS MADE OF. createMaterials(sun) -> mats, the one object every part of the hub is given.
//
// Ready materials (each call makes a new one; share it between meshes that look the same):
//   mats.concreteMat(uvOf, k = 1, withAir = true)   board-formed concrete. uvOf(P, N) -> [along, up] in metres; mats.byFace is the one for upright walls;
//                                                   k scales its brightness
//   mats.steelMat()       dark painted steel
//   mats.soilMat()        planter soil
//   mats.barkMat()        trunks and branches: a scan of bark laid round and along the limb (uv: garden.js bareWood), its cracks standing out of it
//   mats.mat(albedo(P, N), withAir = true)          any colour of your own under the room's light
//   mats.basic()          a bare double-sided material: set its colorNode, and light it yourself
// Patterns, as nodes that return a colour (u, v in metres):
//   mats.concrete(u, v)   the shell's concrete (cast.js), without pours           mats.formply(u, v)   2.4 x 1.2 m plywood sheets, seams, cone holes
// The light they stand in, straight from sun.js (what each is: its header):
//   mats.sun              all of it; and by name: toSun, sunCol, uAmb, uDay, uSunUp, haze(col, P), sunAt(P, N), lightOf(albedo, P, N)
// The room's light (mat, concreteMat and the rest) is right anywhere: under the slab, on the roof, under either ring and outside (sun.js lightOf).
// strip(geometry)         one set of attributes (position, normal; no index), so any geometries can be merged
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { noise as mx_noise_float, only } from './noise.js';   // three's, quicker to compile
import { fallTo } from './sun.js';
import { cast, groove, over } from './cast.js';
import { scan, wears } from './scans.js';
import { sway } from '../kit/wind.js';
const { Fn, dFdx, dFdy, uv, dot, cross, sign, sqrt, max, float, vec2, vec3, abs, fract, floor, length, smoothstep, hash, min, select, positionWorld, normalWorld, normalize } = TSL;

export const strip = (g) => { g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals(); return g; };   // one attribute set for a merge

const BARK_RELIEF = 1.5;   // over the scan's own
export function createMaterials(sun) {
  const { shade } = sun;
  // the shell's own concrete (cast.js) for whoever has only metres along and up: no level joints, which would cut across a wall that climbs, but an upright one to every bay
  const concrete = (u, v) => cast(float(u), float(v), positionWorld, normalize(normalWorld), { lift: 0, bay: 5.4 });
  // the soffit cast on plywood forms: 2.4 x 1.2 m sheets, each its own tone, their seams with a small lip, cone tie-holes in a 1.2 x 0.6 m grid
  // (a dark core in a paler plug), pale lime bloom bled from the seams, darker damp where water stood, the ply's grain
  const formply = Fn(([u, v]) => {
    const su = u.div(2.4), sv = v.div(1.2), fu = fract(su), fv = fract(sv), id = hash(floor(su).mul(7.3).add(floor(sv).mul(13.1)).add(3.0));
    const e = min(min(fu, float(1).sub(fu)).mul(2.4), min(fv, float(1).sub(fv)).mul(1.2)).toVar();
    const cut = (x, size, f) => groove(0.004, 0.016, min(x, float(1).sub(x)).mul(size), f), seam = cut(fu, 2.4, over(vec2(u, 0), vec2(1, 0))).mul(cut(fv, 1.2, over(vec2(v, 0), vec2(1, 0)))).mul(0.4).add(0.6), lip = fallTo(0.016, 0.05, e).mul(0.07);
    const grain = mx_noise_float(vec3(u.mul(0.6), v.mul(9), id.mul(40))).mul(0.05), mottle = mx_noise_float(vec3(u.mul(0.35), v.mul(0.35), 1.9)).mul(0.1);
    const tr = length(vec2(fract(su.mul(2)).sub(0.5).mul(1.2), fract(sv.mul(2)).sub(0.5).mul(0.6)));
    const tie = smoothstep(0.024, 0.032, tr).mul(0.6).add(0.4).mul(float(1).add(fallTo(0.04, 0.055, tr).mul(smoothstep(0.024, 0.032, tr)).mul(0.22)));
    const bloom = only(e.lessThan(0.3), () => fallTo(0.0, 0.3, e).mul(smoothstep(0.5, 0.8, mx_noise_float(vec3(u.mul(0.7), v.mul(0.7), 9.1)).mul(0.5).add(0.5))).mul(0.25));
    const damp = smoothstep(0.55, 0.8, mx_noise_float(vec3(u.mul(0.09), v.mul(0.09), 4.4)).mul(0.5).add(0.5)).mul(0.25);
    return vec3(0.43, 0.415, 0.39).mul(float(1).add(id.mul(0.16).sub(0.08)).add(grain).add(mottle).add(lip).sub(damp)).mul(seam).mul(tie).add(vec3(0.5, 0.49, 0.45).mul(bloom));
  });
  // the room's own light is all in its colour: a basic material otherwise multiplies it by the scene's environment (three's BasicLightingModel, combine
  // MultiplyOperation), which darkened or tinted every surface by whatever the capture saw in its mirror direction
  const basic = () => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.setupEnvironment = () => null; return m; };
  const mat = (alb, withAir = true) => { const m = basic(); m.colorNode = shade(alb, withAir); return m; };
  const concreteMat = (uvOf, k = 1, withAir = true) => mat((P, Nn) => concrete(...uvOf(P, Nn)).mul(k), withAir);
  const byFace = (P, Nn) => [select(abs(Nn.x).greaterThan(abs(Nn.z)), P.z, P.x), P.y];
  const soilMat = () => mat((P) => vec3(0.05, 0.036, 0.024).mul(mx_noise_float(vec3(P.xz.mul(6), 2.0)).mul(0.4).add(0.8)), false);
  // BARK. The picture's mean is the brown the wood has from afar, so a tree is one colour at every distance. Its relief turns the surface: way(u) and way(v) are which way each of its two
  // measures runs over the ground, asked of the pixel's own steps
  const barkMat = () => { const m = basic(), bark = scan('bark', 'trees'); wears(m, bark); m.positionNode = TSL.positionLocal.add(sway(TSL.positionLocal, TSL.attribute('aRoot', 'vec4')));   // (its mesh stands at the world's middle, unturned)
    m.colorNode = Fn(() => { const P = positionWorld, N = sun.facing(P).toVar(), q = uv(), px = dFdx(P), py = dFdy(P), dx = dFdx(q).toVar(), dy = dFdy(q).toVar(), a = cross(py, N).toVar(), b = cross(N, px).toVar(), side = sign(dot(px, a));
    const look = bark.read(q, dx, dy), s = look.slope.toVar(), wayU = a.mul(dx.x).add(b.mul(dy.x)), wayV = a.mul(dx.y).add(b.mul(dy.y)), k = side.div(sqrt(max(dot(wayU, wayU), dot(wayV, wayV)).max(1e-20)));
    const Nb = normalize(N.add(wayU.mul(s.x).add(wayV.mul(s.y)).mul(k).mul(BARK_RELIEF))), broad = mx_noise_float(vec3(P.xz.mul(1.1), P.y.mul(0.6))).mul(0.18).add(1);
    return sun.haze(sun.lightOf(vec3(0.07, 0.058, 0.045).mul(0.9).mul(broad).mul(look.rgb), P, Nb), P); })(); return m; };
  const steelMat = () => mat((P) => vec3(0.2, 0.205, 0.21).mul(mx_noise_float(vec3(P.xz.mul(3), P.y.mul(3))).mul(0.12).add(0.94)), false);
  const { toSun, sunCol, uAmb, uDay, uSunUp, haze, sunAt, lightOf } = sun;
  return { concrete, formply, basic, mat, concreteMat, byFace, soilMat, barkMat, steelMat, sun, toSun, sunCol, uAmb, uDay, uSunUp, haze, sunAt, lightOf };
}
