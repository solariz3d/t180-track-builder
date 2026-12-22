// app/home/world/hub/materials.js: WHAT THE HUB IS MADE OF. createMaterials(sun) -> mats, the one object every part of the hub is given.
//
// Ready materials (each call makes a new one; share it between meshes that look the same):
//   mats.concreteMat(uvOf, k = 1, withAir = true)   board-formed concrete. uvOf(P, N) -> [along, up] in metres; mats.byFace is the one for upright walls;
//                                                   k scales its brightness
//   mats.columnMat()      the same concrete with the worn painted guard band at the foot
//   mats.soffitMat(hole)  ply-formed concrete for a ceiling, cut away inside radius hole (0: no hole)
//   mats.steelMat()       dark painted steel
//   mats.soilMat()        planter soil
//   mats.barkMat()        trunks and branches
//   mats.mat(albedo(P, N), withAir = true)          any colour of your own under the room's light
//   mats.basic()          a bare double-sided material: set its colorNode, and light it yourself
// Patterns, as nodes that return a colour (u, v in metres):
//   mats.concrete(u, v)   boards 0.3 m, grain, tie-holes, streaks          mats.formply(u, v)   2.4 x 1.2 m plywood sheets, seams, cone holes
// The light they stand in, straight from sun.js (what each is: its header):
//   mats.sun              all of it; and by name: toSun, sunCol, uAmb, uDay, uSunUp, haze(col, P)
// The room's light (mat, concreteMat and the rest) is for surfaces under the soffit: sun.js sunVis is 0 above 6.5 m. On the roof and outside, use basic()
// with concrete(), toSun, sunCol, uAmb, uDay and haze().
// strip(geometry)         one set of attributes (position, normal; no index), so any geometries can be merged
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { fallTo } from './sun.js';
const { Fn, If, Discard, float, vec2, vec3, positionWorld, abs, fract, floor, length, smoothstep, mix, hash, mx_noise_float, min, select, step } = TSL;

export const strip = (g) => { g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals(); return g; };   // one attribute set for a merge

export function createMaterials(sun) {
  const { shade } = sun;
  // ---- board-formed concrete: boards 0.3 m, their seams, grain and tone, tie-holes, a slow mottle, weather streaks ----
  const concrete = Fn(([u, v]) => {
    const bi = floor(v.div(0.3)), fv = fract(v.div(0.3));
    const tone = hash(bi.add(17.0)).mul(0.1).sub(0.05), grain = mx_noise_float(vec3(u.mul(0.9), v.mul(11), bi.mul(1.7))).mul(0.06);
    const mottle = mx_noise_float(vec3(u.mul(0.13), v.mul(0.13), 3.3)).mul(0.14), seam = smoothstep(0.0, 0.06, fv).mul(0.3).add(0.7);
    const streak = mx_noise_float(vec3(u.mul(2.3), v.mul(0.08), 7.1)).mul(0.08);
    const tu = fract(u.div(1.2)).sub(0.5).mul(1.2), tv = fract(v.div(0.9).add(0.5)).sub(0.5).mul(0.9), hole = smoothstep(0.025, 0.045, length(vec2(tu, tv))).mul(0.6).add(0.4);
    return vec3(0.40, 0.385, 0.36).mul(float(1).add(tone).add(grain).add(mottle).sub(streak)).mul(seam).mul(hole);
  });
  // the soffit cast on plywood forms: 2.4 x 1.2 m sheets, each its own tone, their seams with a small lip, cone tie-holes in a 1.2 x 0.6 m grid
  // (a dark core in a paler plug), pale lime bloom bled from the seams, darker damp where water stood, the ply's grain
  const formply = Fn(([u, v]) => {
    const su = u.div(2.4), sv = v.div(1.2), fu = fract(su), fv = fract(sv), id = hash(floor(su).mul(7.3).add(floor(sv).mul(13.1)).add(3.0));
    const e = min(min(fu, float(1).sub(fu)).mul(2.4), min(fv, float(1).sub(fv)).mul(1.2));
    const seam = smoothstep(0.004, 0.016, e).mul(0.4).add(0.6), lip = fallTo(0.016, 0.05, e).mul(0.07);
    const grain = mx_noise_float(vec3(u.mul(0.6), v.mul(9), id.mul(40))).mul(0.05), mottle = mx_noise_float(vec3(u.mul(0.35), v.mul(0.35), 1.9)).mul(0.1);
    const tr = length(vec2(fract(su.mul(2)).sub(0.5).mul(1.2), fract(sv.mul(2)).sub(0.5).mul(0.6)));
    const tie = smoothstep(0.024, 0.032, tr).mul(0.6).add(0.4).mul(float(1).add(fallTo(0.04, 0.055, tr).mul(smoothstep(0.024, 0.032, tr)).mul(0.22)));
    const bloom = fallTo(0.0, 0.3, e).mul(smoothstep(0.5, 0.8, mx_noise_float(vec3(u.mul(0.7), v.mul(0.7), 9.1)).mul(0.5).add(0.5))).mul(0.25);
    const damp = smoothstep(0.55, 0.8, mx_noise_float(vec3(u.mul(0.09), v.mul(0.09), 4.4)).mul(0.5).add(0.5)).mul(0.25);
    return vec3(0.43, 0.415, 0.39).mul(float(1).add(id.mul(0.16).sub(0.08)).add(grain).add(mottle).add(lip).sub(damp)).mul(seam).mul(tie).add(vec3(0.5, 0.49, 0.45).mul(bloom));
  });
  // the room's own light is all in its colour: a basic material otherwise multiplies it by the scene's environment (three's BasicLightingModel, combine
  // MultiplyOperation), which darkened or tinted every surface by whatever the capture saw in its mirror direction
  const basic = () => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.setupEnvironment = () => null; return m; };
  const mat = (alb, withAir = true) => { const m = basic(); m.colorNode = shade(alb, withAir); return m; };
  const concreteMat = (uvOf, k = 1, withAir = true) => mat((P, Nn) => concrete(...uvOf(P, Nn)).mul(k), withAir);
  const byFace = (P, Nn) => [select(abs(Nn.x).greaterThan(abs(Nn.z)), P.z, P.x), P.y];
  // the soffit: ply-formed, open over the ramp
  const soffitMat = (hole) => { const m = mat((P) => formply(P.x, P.z).mul(1.25));
    const cut = m.colorNode;
    m.colorNode = Fn(() => { If(length(positionWorld.xz).lessThan(hole), () => { Discard(); }); return cut; })();
    return m; };
  const band = (P) => smoothstep(0.12, 0.16, P.y).mul(fallTo(0.95, 0.99, P.y)).mul(step(0.5, fract(P.y.add(P.x).add(P.z).mul(1.6))).mul(0.6).add(0.4)).mul(mx_noise_float(vec3(P.xz.mul(4), P.y.mul(5))).mul(0.3).add(0.7));
  const columnMat = () => mat((P, Nn) => { const [u, v] = byFace(P, Nn); return mix(concrete(u, v), vec3(0.42, 0.3, 0.06), band(P).mul(0.8)); });
  const soilMat = () => mat((P) => vec3(0.05, 0.036, 0.024).mul(mx_noise_float(vec3(P.xz.mul(6), 2.0)).mul(0.4).add(0.8)), false);
  const barkMat = () => mat((P) => vec3(0.07, 0.058, 0.045).mul(mx_noise_float(vec3(P.xz.mul(9), P.y.mul(3))).mul(0.3).add(0.85)), false);
  const steelMat = () => mat((P) => vec3(0.2, 0.205, 0.21).mul(mx_noise_float(vec3(P.xz.mul(3), P.y.mul(3))).mul(0.12).add(0.94)), false);
  const { toSun, sunCol, uAmb, uDay, uSunUp, haze } = sun;
  return { concrete, formply, basic, mat, concreteMat, byFace, soffitMat, columnMat, soilMat, barkMat, steelMat, sun, toSun, sunCol, uAmb, uDay, uSunUp, haze };
}
