// app/home/world/outside/sky.js: THE DESERT'S SKY AND LIGHT FOR A SUN HEIGHT. Pure (no GPU), so node can check it; desert.js turns it into uniforms.
//
//   TODS     three set times for stills and checks: noon (22 deg, mid December at latitude 45), dusk (3 deg), night (-15 deg)
//   skyAt(el, moon = 1)  the outside's light for a sun height in degrees: night at or below -8, dusk at 3, noon at or above 20, a straight blend between
//            (so the world follows the hub's clock as the room does, with no jump at a re-bake)
//            moon: how much of a full, high moon there is (keyAt's `full`), 0 to 1. The set times hold for 1; with less the stars' own light comes up (STARS)
//   keyAt(light)  the one light that throws shadows, for daylight.js lightAt(date): { dir, col, moon, full }. The sun while it is up; well after sunset the moon,
//            as strong as its phase and height make it. col is the light on a face square to it, colour and strength in one; the change from one to the
//            other falls where both are dark, so nothing jumps
//   airNodes(TSL, U)  the same air as shader nodes, for whatever draws in it (desert.js, ../kit/light.js, ../hub/sun.js): U the uniforms skyAt is written to, TSL
//            three's own, handed in so this file stays free of it. U.toSun is the light's direction, the moon's after dark; U.toSky, where given, the true sun's:
//            the sky glows where the sun went down and not round the moon. { glow(d), hor(d), amb(N, s) }:
//              hor   the colour the far air has in a direction, the sun's glow in it, so haze and sky meet without a line; glow is that share alone
//              amb   all the light on a surface but the sun's own, for a normal and s = vec2(sun, open sky), each 0..1: the sky from above, the lit ground from
//                    below, and where rock hides the sky, what the sunlit rock across the way throws back. One rule for land and buildings
//
// Each entry: zen, hor, horSun (the sky's zenith, its horizon, and its horizon toward the sun), glow and disc (the sun's glow and disc), fogK (the fog
// per m), oSun (the sun's strength on the ground), oAmb (the sky's light), cLit and cShade (the clouds' lit and shaded colour), night (0 day to 1 night).
export const TODS = {
  noon: { el: 22, zen: [0.13, 0.27, 0.62], hor: [0.55, 0.65, 0.8], horSun: [0.85, 0.82, 0.76], glow: [1, 0.92, 0.8], disc: 30, fogK: 0.00032,
    oSun: 3.4, oAmb: [0.42, 0.48, 0.58], cLit: [1.05, 1.03, 1.0], cShade: [0.52, 0.58, 0.7], night: 0 },
  dusk: { el: 3, zen: [0.06, 0.1, 0.25], hor: [0.32, 0.28, 0.4], horSun: [1.0, 0.42, 0.16], glow: [1, 0.5, 0.22], disc: 22, fogK: 0.00038,
    oSun: 2.7, oAmb: [0.2, 0.19, 0.27], cLit: [1.1, 0.55, 0.3], cShade: [0.24, 0.2, 0.3], night: 0.45 },
  night: { el: -15, zen: [0.0025, 0.004, 0.011], hor: [0.0045, 0.008, 0.019], horSun: [0.0045, 0.008, 0.019], glow: [0, 0, 0], disc: 0, fogK: 0.00036,
    oSun: 0, oAmb: [0.005, 0.009, 0.020], cLit: [0, 0, 0], cShade: [0, 0, 0], night: 1 },
};
export const ANCHORS = [[-8, 'night'], [3, 'dusk'], [20, 'noon']];   // deg: where each set time holds exactly
const FIELDS = ['zen', 'hor', 'horSun', 'glow', 'disc', 'fogK', 'oSun', 'oAmb', 'cLit', 'cShade', 'night'];
// the sun's colour on the ground for a height: warm and low, pale and high (its strength is oSun)
export const SUN_LOW = [1.0, 0.5, 0.24], SUN_HIGH = [1.0, 0.9, 0.78];

// The two-weight form, a(1-t) + bt, lands exactly on a at t = 0 and on b at t = 1; a + (b - a)t does not in floats (1 + (0.45 - 1) is 0.44999999999999996),
// and an anchor must hold its set time exactly.
const mix = (a, b, t) => a * (1 - t) + b * t;
const lerp = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : mix(a, b, t));

// what the open sky gives by night when no moon does, over its light under a full one: an eye without a moon opens to the stars, and the ground is dark blue, not black
export const STARS = [0.006, 0.0155, 0.040];
export function skyAt(el, moon = 1) {
  if (!Number.isFinite(el)) throw new Error(`sky: the sun's height must be a finite number of degrees (${el})`);
  let i = 0; while (i < ANCHORS.length - 1 && el > ANCHORS[i + 1][0]) i++;
  const [e0, k0] = ANCHORS[i], [e1, k1] = ANCHORS[Math.min(i + 1, ANCHORS.length - 1)];
  const t = e1 === e0 ? 0 : Math.min(1, Math.max(0, (el - e0) / (e1 - e0)));
  const out = { el };
  for (const f of FIELDS) out[f] = lerp(TODS[k0][f], TODS[k1][f], t);
  const dark = (1 - moon) * ramp(-1, -8, el); if (dark > 0) out.oAmb = out.oAmb.map((v, i) => v + STARS[i] * dark);
  out.sunCol = lerp(SUN_LOW, SUN_HIGH, Math.min(1, Math.max(0, (el - 3) / 17)));
  return out;
}

export const MOON = [0.052, 0.108, 0.235];   // the full, high moon on a face square to it
const ramp = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function keyAt(l) {
  const full = l.moon.illum * ramp(0, 10, l.moon.elev);
  if (l.elev > -1) { const k = skyAt(l.elev); return { dir: l.toSun, col: k.sunCol.map((c) => c * k.oSun * l.sunUp), moon: false, full }; }
  const s = full * ramp(-1, -8, l.elev);
  return { dir: l.moon.toMoon, col: MOON.map((c) => c * s), moon: true, full };
}

// the light that comes back up from the sand and across from the rock, as shares of what falls on them; SPILL: how much of the ground round a shaded place still lies in the sun
// the thin light that lies along the horizon after sunset: brown while the dusk lasts; by night cold, and darker than moonlit sand, or all far land would fade into something brighter than itself
const DUSK = TODS.dusk.night, VEIL = { dusk: [0.05, 0.035, 0.03], night: [0.002, 0.004, 0.008] };
const GROUND = [0.45, 0.25, 0.145], ROCK = [0.175, 0.108, 0.08], SPILL = 0.26;
export function airNodes({ float, vec3, dot, pow, exp, mix }, U) {
  const C = (k) => vec3(U[k]), toSun = vec3(U.toSun), toSky = vec3(U.toSky || U.toSun);
  const glow = (d) => { const cs = dot(d, toSky).max(0); return C('glow').mul(pow(cs, float(9)).mul(0.55).add(pow(cs, float(90)).mul(1.4))); };
  const plain = (d) => mix(C('hor'), C('horSun'), pow(dot(d, toSky).mul(0.5).add(0.5), float(4))).add(mix(vec3(...VEIL.dusk).mul(float(U.night).min(DUSK)), vec3(...VEIL.night), float(U.night).sub(DUSK).max(0).div(1 - DUSK)).mul(exp(d.y.max(0).mul(-14))));
  const amb = (N, s) => { const sky = C('oAmb').mul(s.y), sun = C('sunCol').mul(U.oSun);
    const floor = vec3(...GROUND).mul(sun.mul(toSun.y.max(0)).mul(mix(float(SPILL), float(1), s.x)).add(sky));
    return mix(floor, sky, N.y.mul(0.5).add(0.5)).add(vec3(...ROCK).mul(sun).mul(float(1).sub(s.y))); };
  return { glow, plain, hor: (d) => plain(d).add(glow(d)), amb };
}
