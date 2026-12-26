// app/home/world/outside/dust.js: DUST LOW OVER THE GROUND, and light standing in the air of one narrow place. A trial: both can be switched off while the page runs.
//
//   openDust({ U, pics })   { over(c, P), sky(c, d), plain, share(P) }
//     over    a colour seen through the dust between the eye and P; sky the same for a direction in which nothing stands
//     plain   how much of the plain haze is left while the dust is there (a node); share: how much the dust hides, 0 to 1
//   openShafts({ U, sunAt, place: [x, z, r] })   (c, P) -> c with the sun's light in the air added, for an eye inside the place and to its edge; else c
//
// THE DUST IS A SUM AND NOT A MARCH: it thins with height by a power of e, so what lies between two heights has a plain form. It takes one tap of the land's own noise, and only past NEAR.
import * as TSL from '../../../vendor/three/build/three.tsl.js';
const { Fn, If, Loop, float, vec2, vec3, uniform, cameraPosition, normalize, length, dot, exp, pow, mix, max, min, abs, select, smoothstep, texture, time, interleavedGradientNoise, screenCoordinate } = TSL;

export const DUST = { high: 30, thick: 0.00030, near: 250, plain: 0.55, sand: [0.66, 0.43, 0.27], size: 2900, wind: [7, 3], far: 6500 };   // m it thins over; per m at the ground; none nearer; the plain haze left; its colour; a patch, m; m/s; how far the open way counts
export const SHAFT = { steps: 24, far: 600, thick: 0.0003 };
const off = (name) => () => (typeof window !== 'undefined' && window.__off && window.__off[name] ? 0 : 1);

export function openDust({ U, pics }) {
  const on = uniform(1).onRenderUpdate(off('dust')), S = vec3(U.toSky), sun = vec3(U.sunCol).mul(U.oSun);
  const patch = (q) => { const n = texture(pics.noise, q.sub(vec2(...DUST.wind).mul(time)).div(DUST.size)).level(0); return smoothstep(0.36, 0.66, n.g.mul(0.65).add(n.r.mul(0.35))).mul(1.5).add(0.30); };
  const colour = (d) => { const c = dot(d, S).max(0); return vec3(...DUST.sand).mul(vec3(U.oAmb).mul(0.85).add(sun.mul(float(0.13).add(pow(c, float(6)).mul(0.42))))); };
  const toward = (d) => pow(dot(d, S).mul(0.5).add(0.5), float(3)).mul(0.9).add(0.65);
  const hidden = Fn(([P]) => { const v = P.sub(cameraPosition).toVar(), way = length(v).toVar(), k = float(0).toVar();
    If(on.greaterThan(0.5).and(way.greaterThan(DUST.near)), () => { const y0 = cameraPosition.y.max(-15).div(DUST.high), y1 = P.y.max(-15).div(DUST.high), dy = y1.sub(y0).toVar(), flat = abs(dy).lessThan(0.01), s = select(flat, exp(y0.negate()), exp(y0.negate()).sub(exp(y1.negate())).div(select(flat, float(1), dy)));
      k.assign(float(1).sub(exp(s.mul(way.sub(DUST.near)).mul(-DUST.thick).mul(patch(P.xz)).mul(toward(v.div(way)))))); });
    return k; });
  const over = (c, P) => mix(c, colour(normalize(P.sub(cameraPosition))), hidden(P));
  const sky = (c, d) => { const way = min(float(DUST.high).div(d.y.max(0.0005)), float(DUST.far)), k = float(1).sub(exp(way.mul(exp(cameraPosition.y.max(-15).div(-DUST.high))).mul(-DUST.thick).mul(toward(d)))).mul(on); return mix(c, colour(d), k); };
  return { over, sky, share: hidden, plain: mix(float(1), float(DUST.plain), on) };
}

export function openShafts({ U, sunAt, place: [x, z, r] }) {
  const on = uniform(1).onRenderUpdate(off('shafts')), S = vec3(U.toSun), sun = vec3(U.sunCol).mul(U.oSun);
  const sum = Fn(([P]) => { const a = float(0).toVar(), here = smoothstep(r, r * 0.8, length(cameraPosition.xz.sub(vec2(x, z)))).mul(on).toVar();
    If(here.greaterThan(0), () => { const v = P.sub(cameraPosition).toVar(), all = length(v).toVar(), d = v.div(all).toVar(), step = min(all, float(SHAFT.far)).div(SHAFT.steps).toVar(), j = interleavedGradientNoise(screenCoordinate).toVar();
      Loop(SHAFT.steps, ({ i }) => { const t = i.toFloat().add(j).mul(step); a.addAssign(sunAt(cameraPosition.add(d.mul(t))).mul(exp(t.mul(-1 / 400)))); });
      const c = dot(d, S).max(0); a.assign(a.mul(step).mul(SHAFT.thick).mul(here).mul(c.mul(0.5).add(pow(c, float(8)).mul(1.8)).add(0.30))); });
    return a; });
  return (c, P) => c.add(sun.mul(vec3(1, 0.86, 0.70)).mul(sum(P)));
}
