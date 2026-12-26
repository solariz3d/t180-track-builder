// app/home/world/kit/light.js: THE ONE LIGHT everything outside is drawn with: the sun, the sky, the ground's bounce and the haze, for a sun height.
// Its numbers are the desert's own (outside/sky.js skyAt), so a piece built with the kit stands in the same air as the land under it.
//
//   makeLight({ toSun, uniforms, shadeOf, haze, fog })
//     toSun     a vector toward the sun (needed unless uniforms are given)
//     uniforms  the desert's own set, shared, so one setSun moves both; left out, the kit keeps a set of its own and setSun writes it
//     shadeOf   (P) -> vec2(sun 0..1, open sky 0..1): the land's own shade at a point (the canyon walls'); left out, open ground
//     haze      (P) -> 0..1: the land's own haze between the eye and a point, so a far piece fades with the rock beside it; left out, the kit's own
//     fog       (c, P) -> a colour through all of the land's air, its low dust too, which has a colour of its own (outside/dust.js); left out, the horizon's by haze
//     lamps     (P, N) -> vec3: the street lamps' light there (roadside/street.js), for what stands by a road; left out, none
//     yard      the places' own lamps on the land (outside/yard.js): shadow.js pools() hands its lamps there, and what is laid over the land as part of it asks there; left out, pools() lays a sheet
//   returns { U, setSun(v), sun: Vector3, lit(surface) -> colour, fog(colour, P), skyOf(d), haze(P) -> 0..1 }
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { skyAt, airNodes } from '../outside/sky.js';
const { Fn, float, vec2, vec3, uniform, cameraPosition, normalize, dot, length, smoothstep, mix, pow, exp, max, reflect } = TSL;

export function makeLight({ toSun, uniforms = null, shadeOf = null, haze: landHaze = null, fog: landFog = null, lamps = null, yard = null } = {}) {
  const col = () => uniform(new THREE.Color());
  const U = uniforms || { toSun: uniform(new THREE.Vector3(0, 1, 0)), sunCol: col(), zen: col(), hor: col(), horSun: col(), glow: col(), oAmb: col(),
    fogK: uniform(0), oSun: uniform(0), night: uniform(0) };
  const sun = new THREE.Vector3(0, 1, 0), C = (k) => vec3(U[k]), sunDir = vec3(U.toSun);

  const setSun = (v) => {
    if (!v || ![v.x, v.y, v.z].every(Number.isFinite) || v.lengthSq() === 0) throw new Error('kit light: setSun needs a finite, non-zero vector');
    sun.copy(v).normalize(); if (uniforms) return;
    const k = skyAt(Math.asin(Math.max(-1, Math.min(1, sun.y))) * 180 / Math.PI);
    U.toSun.value.copy(sun);
    for (const f of ['sunCol', 'zen', 'hor', 'horSun', 'glow', 'oAmb']) U[f].value.setRGB(...k[f]);
    for (const f of ['fogK', 'oSun', 'night']) U[f].value = k[f];
  };
  setSun(toSun || U.toSun.value);

  // the sky in a direction, without its clouds: what a surface mirrors
  const air = airNodes(TSL, U), horOf = air.hor;
  const skyOf = (d) => mix(air.plain(d), C('zen'), pow(smoothstep(0.0, 0.55, d.y), float(0.7))).add(C('glow').mul(pow(dot(d, vec3(U.toSky || U.toSun)).max(0), float(9)).mul(0.55)));   // (its hottest core left out: lit() adds the sun's own glint)
  // the haze between the eye and a point, 0 to 1, and a colour seen through it
  const haze = landHaze || ((P) => { const v = P.sub(cameraPosition), hK = exp(max(P.y, cameraPosition.y).max(0).mul(-1 / 260)); return float(1).sub(exp(length(v).mul(U.fogK.negate()).mul(hK))); });
  const fog = landFog || ((c, P) => mix(c, horOf(normalize(P.sub(cameraPosition))), haze(P)));

  // a surface's colour in this light. s: { P, N, alb, rough, ao (0..1), metal (0..1), shadow (0..1, 1 lit) }
  // the sun: Lambert and GGX; the sky from above and the sunlit ground from below as ambient; the sky mirrored by its Fresnel
  const lit = ({ P, N, alb, rough = float(0.9), ao = float(1), metal = float(0), shadow = float(1) }) => {
    const land = shadeOf ? shadeOf(P) : vec2(1, 1), V = normalize(cameraPosition.sub(P)), H = normalize(V.add(sunDir));
    const nl = dot(N, sunDir).max(0), nv = dot(N, V).max(0.02), nh = dot(N, H).max(0), vh = dot(V, H).max(0);
    const sunE = C('sunCol').mul(U.oSun).mul(land.x).mul(shadow), F0 = mix(vec3(0.04), alb, metal), diff = alb.mul(float(1).sub(metal));
    const a = rough.mul(rough).max(0.02), a2 = a.mul(a), q = nh.mul(nh).mul(a2.sub(1)).add(1);
    const D = a2.div(q.mul(q)), k = a.mul(0.5), Vis = float(0.25).div(nl.mul(float(1).sub(k)).add(k).mul(nv.mul(float(1).sub(k)).add(k)));   // the light is stored over pi, so is D
    const spec = F0.add(float(1).sub(F0).mul(pow(float(1).sub(vh), float(5)))).mul(D.mul(Vis)).min(vec3(40));
    // in a piece's own shadow much of the ground close by is in it too, so less comes back up
    const open = vec2(land.x.mul(shadow.mul(0.65).add(0.35)), land.y), amb = air.amb(N, open).mul(ao), below = air.amb(vec3(0, -1, 0), open);
    // the mirrored sky, dulled toward the ambient as the surface roughens (Karis's fit of the split sum)
    const R = reflect(V.negate(), N), env = mix(mix(below, skyOf(R).mul(land.y), smoothstep(-0.1, 0.1, R.y)), amb, rough).mul(ao);
    const r0 = float(1).sub(rough), a004 = r0.mul(r0).min(pow(float(2), nv.mul(-9.28))).mul(r0).add(rough.mul(-0.0275).add(0.0425));
    const A = a004.mul(-1.04).add(rough.mul(-0.572).add(1.04)), B = a004.mul(1.04).add(rough.mul(0.022).sub(0.04));
    return diff.mul(lamps ? amb.add(sunE.mul(nl)).add(lamps(P, N)) : amb.add(sunE.mul(nl))).add(spec.mul(sunE).mul(nl)).add(env.mul(F0.mul(A).add(B.max(0))));
  };
  return { U, yard, sun, setSun, lit, fog, haze, skyOf, shadeOf };
}
