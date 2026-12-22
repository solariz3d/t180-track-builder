// app/home/world/hub/roof_light.js: THE LIGHT ABOVE THE SLAB, and the concrete, steel and timber that stand in it.
//
//   roofLight(plan, mats) -> { sunOn(P), light(albedo, P, N), mat(albedo(P, N)), cast(k), grain(uv, amount), steel, soil, timber, LAMP, night, arcOf(P) }
//     plan   roof_plan.js roofPlan(S)          mats   the room's (sizes.js says what is in it)
//     grain  a real slab's own grain at uv (metres), near 1: from mats.scan.concrete(uv), a scanned picture over its mean, when the caller has one
//     mat    a whole material for anything on the roof, or outside the building at any height: a planter, a trunk, the lower ring
//
// The room's own sun test asks whether a ray leaves by the open sides under the slab, so everything over the slab fails it. This one is worked from the
// roof's shapes themselves, no map: the ring, its pillars, the panels. Nor is the room's haze used: at 0.005 a metre it is made for a room, and greys half
// the building away for an eye 150 m off, where the desert's own air takes a twentieth.
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { TAU } from './roof_plan.js';
const { Fn, float, vec2, vec3, positionWorld, normalWorld, cameraPosition, normalize, dot, abs, floor, fract, length, smoothstep, mix, max, step, select, sqrt, atan, hash, mx_noise_float, pow, fwidth } = TSL;
export const SAND = [0.46, 0.27, 0.17];               // the desert's dust, blown into the corners
export const SUN_I = 4.0, SKY = 0.4 / 0.095;          // as the room's: the sun on a face square to it; the open sky's light over the core's
export const fallTo = (a, b, x) => float(1).sub(smoothstep(a, b, x));

// whether P is in the sun: its ray to the sun against the ring (a flat hoop, met at three heights), the pillars (a circle of short walls) and the panels
export function sunTest(plan, toSun) {
  const { ring: R, panels: V } = plan, up = max(toSun.y, 0.02), dir = vec2(toSun.x, toSun.z).div(up);   // metres along the ground for each metre up
  const n = R.n, st = TAU / n, cell = TAU / V.n;
  return Fn(([P]) => {
    const hit = (y) => vec2(P.x, P.z).add(dir.mul(max(y.sub(P.y), 0)));
    let v = float(1);
    const band = (y) => { const q = length(hit(float(y))), soft = float(0.03).add(max(float(y).sub(P.y), 0).mul(0.012)); return smoothstep(soft.negate(), soft, q.sub(R.r0)).mul(fallTo(soft.negate(), soft, q.sub(R.r1))).mul(step(P.y.add(0.02), y)); };
    v = v.mul(float(1).sub(max(max(band(R.y0 + 0.1), band(R.y0 + 0.8)), band(R.y0 + R.h).mul(smoothstep(R.r1 - 0.9, R.r1 - 0.4, length(hit(float(R.y0 + R.h))))))));
    // the pillars: where the ray's track over the ground crosses their circle, and how high it is there
    const hl = max(length(dir), 1e-4), d = dir.div(hl), p2 = vec2(P.x, P.z), b = dot(p2, d), disc = b.mul(b).sub(dot(p2, p2)).add(R.pillarR * R.pillarR), root = sqrt(max(disc, 0));
    const pier = (s) => { const q = p2.add(d.mul(s)), a = atan(q.y, q.x), y = P.y.add(s.div(hl)), er = q.div(R.pillarR), cr = max(abs(dot(d, er)), 0.15), ct = abs(d.x.mul(er.y).sub(d.y.mul(er.x)));
      const t = y.sub(plan.deckY).div(R.y0 - plan.deckY).clamp(0, 1), half = float(0.85).add(pow(max(t.sub(0.22), 0).div(0.78), float(2.8)).mul(2.6));
      const off = abs(fract(a.sub(R.a0).div(st).add(0.5)).sub(0.5)).mul(st * R.pillarR), w = float(0.27).add(half.mul(ct).div(cr)), soft = float(0.03).add(s.mul(0.008));
      return fallTo(w.sub(soft), w.add(soft), off).mul(step(0.05, s)).mul(step(y, R.y0)).mul(step(0, disc)); };
    v = v.mul(float(1).sub(max(pier(root.sub(b)), pier(root.negate().sub(b)))));
    // the panels: their height at the radius where the ray meets them, found in two goes
    const yAt = (r) => r.sub(V.r0).div(V.r1 - V.r0).clamp(0, 1).mul(V.tilt).add(V.y), q1 = hit(float(V.y + V.tilt / 2)), y2 = yAt(length(q1)), q = hit(y2), r = length(q);
    const off = abs(fract(atan(q.y, q.x).div(cell)).sub(0.5)).mul(cell).mul(r), w = r.mul(cell * V.cover / 2), soft = float(0.03).add(max(y2.sub(P.y), 0).mul(0.008));
    v = v.mul(float(1).sub(fallTo(w.sub(soft), w.add(soft), off).mul(smoothstep(V.r0 - 0.05, V.r0 + 0.05, r)).mul(fallTo(V.r1 - 0.05, V.r1 + 0.05, r)).mul(step(P.y.add(0.1), y2))));
    return v;
  });
}

export function roofLight(plan, mats) {
  const { ring: R, deckY, wallR } = plan, { toSun, sunCol, uAmb, uDay, concrete, basic } = mats, test = sunTest(plan, toSun), night = float(1).sub(uDay), LAMP = vec3(1.0, 0.78, 0.5);
  // the open sky's light follows the sun's height as the land's does (outside/sky.js), so the building never stands paler than the sand round it
  const skyNow = mix(vec3(0.45), mix(vec3(0.52, 0.46, 0.56), vec3(1), smoothstep(0.05, 0.34, toSun.y)), uDay);
  const facing = (P) => { const N = normalize(normalWorld); return select(dot(N, cameraPosition.sub(P)).greaterThan(0), N, N.negate()); };
  const under = (P) => { const r = length(P.xz); return smoothstep(R.r0 - 3, R.r0 + 2, r).mul(fallTo(R.r1 - 2, R.r1 + 3, r)).mul(step(P.y, R.y0 + 0.05)).mul(step(deckY - 0.05, P.y)); };   // how far under the ring
  // the open sky, the sunlit ground's warm light thrown up, the sun, and after dark the light line under the ring and the one at the planter wall's foot
  const light = (alb, P, N) => {
    const u = under(P), sky = vec3(0.9, 0.96, 1.06).mul(skyNow).mul(uAmb).mul(SKY).mul(N.y.mul(0.3).add(0.7)).mul(float(1).sub(u.mul(0.5)));
    const warm = sunCol.mul(vec3(0.95, 0.72, 0.52)).mul(max(toSun.y, 0)).mul(N.y.mul(-0.5).add(0.5)).mul(0.62);
    const r = length(P.xz), foot = fallTo(0, 3.2, r.sub(wallR)).mul(step(wallR - 0.05, r)).mul(fallTo(0.2, 1.6, P.y.sub(deckY))).mul(step(deckY - 0.05, P.y));
    const line = r.sub(R.r1 - 1.25), up = P.y.sub(deckY).div(R.y0 - deckY).clamp(0, 1), pool = float(0.22).add(line.mul(line).div(mix(14, 3, up)).negate().exp().mul(0.78));   // strongest under the line, wide on the deck, tight at the head
    const lamp = LAMP.mul(u.mul(pool).mul(N.y.mul(0.35).add(0.65)).mul(0.42).add(foot.mul(foot).mul(0.55))).mul(night);
    return alb.mul(sky.add(warm).add(lamp).add(sunCol.mul(SUN_I).mul(dot(N, toSun).max(0)).mul(test(P.add(N.mul(0.06)))))); };
  const mat = (alb) => { const m = basic(); m.colorNode = Fn(() => { const P = positionWorld, N = facing(P); return light(alb(P, N), P, N); })(); return m; };
  // two layings of the scan, turned and scaled apart and mixed by a slow noise, so its repeat does not show
  const grain = (q, amount = 1) => { if (!mats.scan || !mats.scan.concrete) return vec3(1); const k = smoothstep(-0.25, 0.25, mx_noise_float(vec3(q.mul(0.31), 71))), t = vec2(q.x.mul(0.8).sub(q.y.mul(0.6)), q.x.mul(0.6).add(q.y.mul(0.8))).mul(0.73);
    return mix(vec3(1), mix(mats.scan.concrete(q), mats.scan.concrete(t), k), amount); };
  const arcOf = (P) => atan(P.z, P.x).mul(length(P.xz));
  // cast concrete: the pours' joint at every pillar, rain streaks down its sides, lime where water has come through, dust on whatever faces up. Its warmth is the shell's
  const cast = (k = 1) => mat((P, N) => { const flat = step(0.75, abs(N.y)), r = length(P.xz), s = arcOf(P), c = concrete(s, mix(P.y, r, flat)), side = float(1).sub(flat);
    const j = float(0.5).sub(abs(fract(atan(P.z, P.x).sub(R.a0).div(R.step)).sub(0.5))).mul(R.step).mul(r), joint = smoothstep(0.012, 0.03, j).mul(0.45).add(0.55);
    const rain = smoothstep(0.05, 0.6, mx_noise_float(vec3(s.mul(1.7), P.y.mul(0.12), 4.0))).mul(side).mul(0.26), lime = smoothstep(0.35, 0.7, mx_noise_float(vec3(s.mul(3.1), P.y.mul(0.2), 14.0))).mul(side).mul(0.06);
    return mix(c.mul(grain(vec2(s, mix(P.y, r, flat)))).mul(joint).mul(float(1).sub(rain)).add(lime), vec3(...SAND).mul(0.8), max(N.y, 0).mul(0.28)).mul(vec3(1.16, 1.02, 0.88)).mul(k); });
  const steel = mat((P) => vec3(0.2, 0.205, 0.21).mul(mx_noise_float(P.mul(2.6)).mul(0.1).add(0.95)));
  const soil = mat((P) => vec3(0.05, 0.036, 0.024).mul(mx_noise_float(vec3(P.xz.mul(6), 2.0)).mul(0.4).add(0.8)));
  // timber slats round the circle, 95 mm each with a dark gap between; the wood silvers where it is sat on
  const timber = mat((P, N) => { const r = length(P.xz), q = mix(P.y, r, step(0.5, abs(N.y))).div(0.095), id = floor(q), g = fract(q), s = arcOf(P);
    const grain = mx_noise_float(vec3(s.mul(1.3), q.mul(5), id)).mul(0.2), tone = hash(id.add(300)).mul(0.25).add(0.85), grey = mx_noise_float(vec3(s.mul(0.6), id, 6)).mul(0.5).add(0.45);
    return mix(vec3(0.34, 0.19, 0.09), vec3(0.36, 0.32, 0.27), grey).mul(tone.add(grain)).mul(mix(smoothstep(0.03, 0.09, float(0.5).sub(abs(g.sub(0.5)))).mul(0.8).add(0.2), 0.9, smoothstep(0.15, 0.5, fwidth(q)))); });
  return { sunOn: (P) => test(P), light, mat, cast, grain, steel, soil, timber, LAMP, night, facing, arcOf };
}
