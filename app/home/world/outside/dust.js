// app/home/world/outside/dust.js: DUST LOW OVER THE GROUND, the sand's own colour, in wide patches that creep with the wind; the buttes stand clear out of it.
//
//   openDust({ U, pics })   { over(c, P), sky(c, d), plain, share(P), tick(s), info() }
//     over    a colour seen through the dust between the eye and P; sky the same for a direction in which nothing stands
//     plain   how much of the plain haze is left where there is dust; share: how much the dust hides, 0 to 1
//     tick    once a frame, the seconds since the page began: the patches' way with the wind
//
// THE DUST IS A SUM AND NOT A MARCH: it thins with height by a power of e, so what lies between two heights has a plain form. It takes one tap of the land's own noise, and only past `near`.
// ITS WAY IS A NUMBER THE PAGE SETS and not the shaders' clock: this air is in the shader of everything outside, and what reads the clock counts as moving wherever the hub asks what stands still.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
const { Fn, If, float, vec3, uniform, cameraPosition, normalize, length, dot, exp, pow, mix, min, abs, select, smoothstep, texture } = TSL;

export const DUST = { high: 30, thick: 0.00030, near: 250, plain: 0.55, sand: [0.66, 0.43, 0.27], size: 2900, wind: [7, 3], far: 6500 };   // m it thins over; per m at the ground; none nearer; the plain haze left; its colour; a patch, m; m/s; how far the open way counts

export function openDust({ U, pics }) {
  const S = vec3(U.toSky), sun = vec3(U.sunCol).mul(U.oSun), way = uniform(new THREE.Vector2()).setGroup(TSL.renderGroup);   // way: how far the patches have gone, in patches
  const patch = (q) => { const n = texture(pics.noise, q.div(DUST.size).sub(way)).level(0); return smoothstep(0.36, 0.66, n.g.mul(0.65).add(n.r.mul(0.35))).mul(1.5).add(0.30); };
  const colour = (d) => { const c = dot(d, S).max(0); return vec3(...DUST.sand).mul(vec3(U.oAmb).mul(0.85).add(sun.mul(float(0.13).add(pow(c, float(6)).mul(0.42))))); };
  const toward = (d) => pow(dot(d, S).mul(0.5).add(0.5), float(3)).mul(0.9).add(0.65);   // thicker toward the sun
  const share = Fn(([P]) => { const v = P.sub(cameraPosition).toVar(), far = length(v).toVar(), k = float(0).toVar();
    If(far.greaterThan(DUST.near), () => { const y0 = cameraPosition.y.max(-15).div(DUST.high), y1 = P.y.max(-15).div(DUST.high), dy = y1.sub(y0).toVar(), flat = abs(dy).lessThan(0.01), s = select(flat, exp(y0.negate()), exp(y0.negate()).sub(exp(y1.negate())).div(select(flat, float(1), dy)));
      k.assign(float(1).sub(exp(s.mul(far.sub(DUST.near)).mul(-DUST.thick).mul(patch(P.xz)).mul(toward(v.div(far)))))); });
    return k; });
  const over = (c, P) => mix(c, colour(normalize(P.sub(cameraPosition))), share(P));
  const sky = (c, d) => { const far = min(float(DUST.high).div(d.y.max(0.0005)), float(DUST.far)), k = float(1).sub(exp(far.mul(exp(cameraPosition.y.max(-15).div(-DUST.high))).mul(-DUST.thick).mul(toward(d)))); return mix(c, colour(d), k); };
  const tick = (s) => { way.value.set(...DUST.wind.map((v) => v * s / DUST.size)); };   // (after a day it is some 200 patches, which the card's numbers still hold to a few centimetres)
  return { over, sky, share, plain: DUST.plain, tick, info: () => way.value.toArray() };
}
