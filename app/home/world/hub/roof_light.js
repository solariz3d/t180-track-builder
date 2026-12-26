// app/home/world/hub/roof_light.js: THE LIGHT ABOVE THE SLAB, and the concrete, steel and timber that stand in it.
//
//   roofLight(plan, mats) -> { light(albedo, P, N), mat(albedo(P, N)), cast(k), grain(uv, amount), steel, soil, timber, LAMP, night, arcOf(P) }
//     plan   roof_plan.js roofPlan(S)          mats   the room's (sizes.js says what is in it)
//     grain  a real slab's own grain at uv (metres), near 1: from mats.scan.concrete(uv), a scanned picture over its mean, when the caller has one
//     mat    a whole material for anything on the roof, or outside the building at any height: a planter, a trunk, the lower ring
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { noise as mx_noise_float } from './noise.js';   // three's, quicker to compile
import { TAU } from './roof_plan.js';
import { groove, round, edgeOn, LIP_TOP } from './cast.js';
const { Fn, float, vec2, vec3, positionWorld, normalWorld, cameraPosition, normalize, dot, abs, floor, fract, length, smoothstep, mix, max, step, select, atan, hash, fwidth } = TSL;
export const SAND = [0.46, 0.27, 0.17];               // the desert's dust, blown into the corners
export const SKY = 0.4 / 0.095;                       // as the room's: the open sky's light over the core's (roof.js, what the panels mirror)
export const fallTo = (a, b, x) => float(1).sub(smoothstep(a, b, x));

export function roofLight(plan, mats) {
  const { ring: R, deckY, wallR } = plan, { uDay, concrete, basic } = mats, night = float(1).sub(uDay), LAMP = vec3(1.0, 0.78, 0.5);
  const facing = (P) => { const N = normalize(normalWorld); return select(dot(N, cameraPosition.sub(P)).greaterThan(0), N, N.negate()); };
  const under = (P) => { const r = length(P.xz); return smoothstep(R.r0 - 3, R.r0 + 2, r).mul(fallTo(R.r1 - 2, R.r1 + 3, r)).mul(step(P.y, R.y0 + 0.05)).mul(step(deckY - 0.05, P.y)); };   // how far under the ring
  // the light that is right anywhere (mats.lightOf), and after dark the light line under the ring and the one at the planter wall's foot
  const light = (alb, P, N) => {
    const u = under(P);
    const r = length(P.xz), foot = fallTo(0, 3.2, r.sub(wallR)).mul(step(wallR - 0.05, r)).mul(fallTo(0.2, 1.6, P.y.sub(deckY))).mul(step(deckY - 0.05, P.y));
    const line = r.sub(R.r1 - 1.25), up = P.y.sub(deckY).div(R.y0 - deckY).clamp(0, 1), pool = float(0.22).add(line.mul(line).div(mix(14, 3, up)).negate().exp().mul(0.78));   // strongest under the line, wide on the deck, tight at the head
    const lamp = LAMP.mul(u.mul(pool).mul(N.y.mul(0.35).add(0.65)).mul(0.42).add(foot.mul(foot).mul(0.55))).mul(night);
    return mats.lightOf(alb, P, N).add(alb.mul(lamp)); };
  const mat = (alb, lit = (P, N) => N) => { const m = basic(); m.colorNode = Fn(() => { const P = positionWorld, N = facing(P); return light(alb(P, N), P, lit(P, N)); })(); return m; };
  // two layings of the scan, turned and scaled apart and mixed by a slow noise, so its repeat does not show
  const grain = (q, amount = 1) => { if (!mats.scan || !mats.scan.concrete) return vec3(1); const k = smoothstep(-0.25, 0.25, mx_noise_float(vec3(q.mul(0.31), 71))), t = vec2(q.x.mul(0.8).sub(q.y.mul(0.6)), q.x.mul(0.6).add(q.y.mul(0.8))).mul(0.73);
    return mix(vec3(1), mix(mats.scan.concrete(q), mats.scan.concrete(t), k), amount); };
  const arcOf = (P) => atan(P.z, P.x).mul(length(P.xz));
  // cast concrete: the pours' joint at every pillar, rain streaks down its sides, lime where water has come through, dust on whatever faces up. Its warmth is the shell's
  const cast = (k = 1) => mat((P, N) => { const flat = step(0.75, abs(N.y)), r = length(P.xz), s = arcOf(P), c = concrete(s, mix(P.y, r, flat)), side = float(1).sub(flat);
    const j = float(0.5).sub(abs(fract(atan(P.z, P.x).sub(R.a0).div(R.step)).sub(0.5))).mul(R.step).mul(r), joint = groove(0.012, 0.03, j, round(P)).mul(0.45).add(0.55);
    const rain = smoothstep(0.05, 0.6, mx_noise_float(vec3(s.mul(1.7), P.y.mul(0.12), 4.0))).mul(side).mul(0.26), lime = smoothstep(0.35, 0.7, mx_noise_float(vec3(s.mul(3.1), P.y.mul(0.2), 14.0))).mul(side).mul(0.06);
    return mix(c.mul(grain(vec2(s, mix(P.y, r, flat)))).mul(joint).mul(float(1).sub(rain)).add(lime), vec3(...SAND).mul(0.8), max(N.y, 0).mul(0.28)).mul(vec3(1.42, 1.36, 1.27)).mul(k); }, (P, N) => edgeOn(P, N, LIP_TOP, N.y.greaterThan(0.9).and(P.y.greaterThan(R.y0 + R.h - 0.02))));   // the ring's own top alone: nothing else of it is as high
  const steel = mat((P) => vec3(0.2, 0.205, 0.21).mul(mx_noise_float(P.mul(2.6)).mul(0.1).add(0.95)));
  const soil = mat((P) => vec3(0.05, 0.036, 0.024).mul(mx_noise_float(vec3(P.xz.mul(6), 2.0)).mul(0.4).add(0.8)));
  // timber slats round the circle, 95 mm each with a dark gap between; the wood silvers where it is sat on
  const timber = mat((P, N) => { const r = length(P.xz), q = mix(P.y, r, step(0.5, abs(N.y))).div(0.095), id = floor(q), g = fract(q), s = arcOf(P);
    const grain = mx_noise_float(vec3(s.mul(1.3), q.mul(5), id)).mul(0.2), tone = hash(id.add(300)).mul(0.25).add(0.85), grey = mx_noise_float(vec3(s.mul(0.6), id, 6)).mul(0.5).add(0.45);
    return mix(vec3(0.34, 0.19, 0.09), vec3(0.36, 0.32, 0.27), grey).mul(tone.add(grain)).mul(mix(smoothstep(0.03, 0.09, float(0.5).sub(abs(g.sub(0.5)))).mul(0.8).add(0.2), 0.9, smoothstep(0.15, 0.5, fwidth(q)))); });
  return { light, mat, cast, grain, steel, soil, timber, LAMP, night, facing, arcOf };
}
