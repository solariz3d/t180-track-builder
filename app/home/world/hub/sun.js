// app/home/world/hub/sun.js: THE ONE SUN, for the hub, the land and every place on it: where the PC's clock puts it, what it lights, the air it lights on the
// way, and the light on a surface. After dark the same names carry the moon.
//
//   createSun(ctx, S)      S the hub's sizes (sizes.js)
//
// FOR ANY PART OR PLACE THAT SHADES ITSELF (all TSL nodes; a moving sun changes their values and never a shader):
//   toSun        the direction toward the sun, or toward the moon once it is the light (vec3)
//   sunCol       its light, a quarter of what falls on a face square to it: multiply by SUN_I (vec3; black when neither is up)
//   uAmb         the open sky's light over SKY (float)          uDay       1 by day, 0 by night (float)          uSunUp     1 while the sun itself is up (float)
//   haze(col, P) a colour as it is seen from the eye: the room's own pale air where the way runs inside, the desert's outside (its colour the horizon's)
//   sunAt(P, N)  0..1, how much of the sun reaches P past the building, its pillars, ribs, leaves and panels. N, the surface's normal, may be left out in the air
//   lightOf(albedo, P, N)   ALL of the light on a surface but the air: right in the room, on the roof, under either ring and outside
// and for the room's own surfaces:
//   uFill        the leaves' share of the room's fill (float)   sunVis(P, plants = true)   sunAt without a normal; plants false: for a leaf, which would shade itself
//   air(P)       the light the room's air scatters between the eye and P (add it last)
//   skyLight(P, N), bounce(P, N), aoAt(P), aoMap(P)   the sky's share, the sunlit floor's warm share, the dark at the foot of things (aoMap: the floor's map itself)
//   RING         the night ring, a line of light over the whole circle of cars (bays.js hangs it): { y, half, ringLit(col) its glass, ringOn(P, N) what it lays on a surface
//                (skyLight has it in already), ringEnv() the same for a material that takes an environment: its line in the paint }
//   spillOn(P, N) what that ring lays on the desert outside, out between the pillars: for ground the building does not shade itself (outside/desert.js hubLight)
//   openAt(P)    0..1, the share of the open sky P sees         facing(P)  the surface's normal, turned to the eye
//   shade(albedo(P, N), withAir = true)   a whole colorNode
// For the room itself: cast(object, footprints), start(), follow(desert), desertSun(), moonOn(sky), groundShadow(y, r), apply(), keep(), carLight(i), clock(), sunTo(), rebake(),
// info(), digest(), bayVis(), dispose().
//
// NOTHING STEPS IN AN IDLE SHOT (shotnow.js): the clock is followed at the cuts. The building's next picture is taken out of sight during a shot and shown at the next cut; the places' are taken
// while they are not in view (kit/shadow.js due); the land's shadow runs from one to the next and never steps (outside/landdraw.js makeShade).
// THE SHADOW is one picture of the building from the sun (sun_shadow.js), taken again when the sun has moved REDRAW degrees. From it a small picture of the
// floor is made (field): how much sun falls round each place, blurred for the bounce, and near it for the bays' cars.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import '../themes/daylight.js';      // self.T180Daylight
import { skyAt, keyAt, airNodes, MOON } from '../outside/sky.js';
import { HAZE_H, HAZE, HUB_FAR } from '../outside/desert.js';   // the land's own air, so the building fades no faster than the sand it stands on
import { makeSunShadow } from './sun_shadow.js';
import { watcher } from '../kit/shadow.js';
import { shot } from '../shotnow.js';
const { Fn, Loop, uniform, float, vec2, vec3, vec4, uv, cameraPosition, normalize, normalWorld, positionWorld, positionWorldDirection, dot, length, sqrt,
  smoothstep, mix, pow, texture, exp, max, min, select, screenCoordinate, interleavedGradientNoise, step, cos, sin, abs, atan, fract, round, If } = TSL;

export const OLD_SUN = [0.41, -0.19, 0.89];            // the fixed low sun of the first build, for W.solar.sunTo
export const SUN_I = 4.0, SKY = 0.4 / 0.095;           // the light on a face square to the sun, over sunCol; the open sky's light, over uAmb
const REDRAW = 0.1;                                    // deg: how far the sun moves before its shadows are taken again (about 24 s)
const TICK = 10000, SHORT = 4000, HELD = 60000;        // ms: how often the light follows the clock; at a cut, no sooner than this after the last time; a shot longer than this is held, and the light goes on in it
const NIGHT_AMB = 0.2, NIGHT_FILL = 0.3, NIGHT_ENV = 0.3, NIGHT_HAZE = 0.15, NIGHT_EV = 1.0;   // at night, the share kept of: the room's sky light, the
                                                       // leaves' fill, the environment, the haze; and the exposure raised NIGHT_EV stops
const SUN_AIR = 0.025, SUN_CAR = 1.3;                  // the air's glow per m; the car's accent
const AMB = 0.115, OPEN_L = 9;                         // the core's sky light; its fall-off inward from the open side (m)
const BOUNCE = 1.05, HAZE_K = 0.005, ENV = 1.15;       // the sunlit floor's warm bounce; the room's haze per m; the environment's share: a car whose lamps are off has little else by day
const STEPS = 40;                                      // the beams' march
const FIELD = 160, FIELD_TAPS = 72, FIELD_R = 5.2, NEAR_R = 1.7;   // the floor's small picture: texels a side, readings a texel, the blur and the bay's reach (m)
const AO_PER_M = 7.5;                                  // texels a metre of the floor's dark at the foot of things
export const RING = { y: 3.86, half: 0.05, L: 9, col: [1, 0.84, 0.66], car: 1.8, day: 0.9 };   // the night ring: m over the floor, half its width, its brightness once it is dark, how much more of it the cars are given than the room, and the share they keep by day, for the pale soffit over them: a car whose lamps are off was a black shape against the open side
const SPILL = { col: [0.28, 0.224, 0.157], far: 17 };  // the night ring's light on the sand: at the hub's foot, near the ring's own colour; and the metres in which it falls to a third
// THE FOUR PIXELS OF A BLOCK (the card always works on two by two) hand each other what they found: v, or the mean of the four. Only outside a branch
const besideX = TSL.wgslFn('fn hubBesideX( v : f32 ) -> f32 { return dpdxFine( v ); }'), besideY = TSL.wgslFn('fn hubBesideY( v : f32 ) -> f32 { return dpdyFine( v ); }');
const ofFour = (v, at) => { const row = v.add(besideX(v).mul(float(0.5).sub(at.x))).toVar(); return row.add(besideY(row).mul(float(0.5).sub(at.y))); };
// 1 below a, 0 above b
export const fallTo = (a, b, x) => float(1).sub(smoothstep(a, b, x));

// the dark at the foot of what stands on the floor, from the parts' footprints seen from above: one blur over the whole map, so shapes drawn apart leave no seams
function bakeAO(prints, half) {
  const n = 64 * Math.ceil(2 * half * AO_PER_M / 64), cv = new OffscreenCanvas(n, n), g = cv.getContext('2d'), k = n / (2 * half), px = (v) => (v + half) * k;
  g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.fillStyle = '#000';
  for (const f of prints) { if (!(f.y0 < 2.4)) continue; g.globalAlpha = 1 - 0.75 * Math.max(0, f.y0) / 2.4; g.beginPath();
    if (f.kind === 'disc') g.arc(px(f.x), px(f.z), (f.r + 0.2) * k, 0, 2 * Math.PI);
    else if (f.kind === 'box') { const c = Math.cos(f.a), s = Math.sin(f.a), a = f.hr + 0.2, b = f.ht + 0.2; [[-a, -b], [a, -b], [a, b], [-a, b]].forEach(([u, v], i) => g[i ? 'lineTo' : 'moveTo'](px(f.x + u * c - v * s), px(f.z + u * s + v * c))); g.closePath(); }
    else if (f.kind === 'ring') { const a0 = f.a0 ?? 0, a1 = f.a1 ?? 2 * Math.PI; g.arc(px(0), px(0), (f.r1 + 0.15) * k, a0, a1); g.arc(px(0), px(0), Math.max(0, f.r0 - 0.15) * k, a1, a0, true); g.closePath(); }
    g.fill(); }
  const o = new OffscreenCanvas(n, n), q = o.getContext('2d'); q.filter = 'blur(5px)'; q.drawImage(cv, 0, 0);
  const d = q.getImageData(0, 0, n, n).data, u8 = new Uint8Array(n * n); for (let i = 0; i < u8.length; i++) u8[i] = d[i * 4];
  const t = new THREE.DataTexture(u8, n, n, THREE.RedFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}

export function createSun(ctx, S) {
  const { scene, renderer, N } = ctx, { edge, openR, ceil, deckY, lower, ring, rr, gate } = S, { lightAt } = self.T180Daylight;
  // the clock: the PC's, or the debug override (?solarClock=<date> at the open, W.solar.clock(date) after it) for the stills
  let clockOver = null, sunOver = ctx.toSun ? ctx.toSun.clone().normalize() : null;   // ctx.toSun: a sun that stands still, for a world with no clock and no cars (stand.js): its lamp, which lights only them, stays out, for one light more has every shader in the scene built again
  { const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('solarClock') : null;
    if (q) { const d = new Date(q); if (!Number.isFinite(d.getTime())) throw new Error(`solarClock: not a date (${q})`); clockOver = d; } }
  const clockNow = () => clockOver || new Date(), el = (v) => Math.asin(Math.max(-1, Math.min(1, v.y))) * 180 / Math.PI;
  const lightNow = () => { const l = lightAt(clockNow()); if (!sunOver) return l; const e = el(sunOver); return { ...l, toSun: sunOver.toArray(), elev: e, day: 1, sunUp: 1 }; };

  // ---- what throws shadow, and the floor's two pictures ----
  const HALF = lower.r1 + 12, shadow = makeSunShadow({ radius: lower.r1 + 2.5, top: 24 }), prints = [];
  const white = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat, THREE.UnsignedByteType); white.needsUpdate = true;
  const aoTex = texture(white), mapUV = (P) => P.xz.add(HALF).div(2 * HALF);
  const fieldRT = new THREE.RenderTarget(FIELD, FIELD, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  const cast = (object, footprints = []) => { shadow.add(object); prints.push(...footprints); };

  // ---- the light, in the shaders ----
  const uToSun = uniform(new THREE.Vector3(0, 1, 0)), uSunCol = uniform(new THREE.Color(0, 0, 0)), uToMoon = uniform(new THREE.Vector3(0, 1, 0)), uMoonI = uniform(0);
  const uAmb = uniform(AMB), uRoom = uniform(AMB), uFill = uniform(1), uHaze = uniform(1), uDay = uniform(1), uSunUp = uniform(1), uNight = uniform(0), uFog = uniform(0), uHor = uniform(new THREE.Color()), uHorSun = uniform(new THREE.Color()), uGlow = uniform(new THREE.Color()), uSky = uniform(new THREE.Vector3(0, 1, 0));
  const sunCol = vec3(uSunCol), toSun = vec3(uToSun), rOf = (P) => length(P.xz);
  // 1 past the building's side or above its slab, 0 in the room; one metre from one to the other
  const outness = (P) => max(smoothstep(edge - 0.6, edge + 0.6, rOf(P)), smoothstep(ceil + 0.15, deckY - 0.05, P.y));
  // on a surface the picture is read only where its light can fall. Not on a face turned from the light, not past HUB_FAR, where the land no longer asks, and not under the closed band of concrete
  // (THE BEAMS, below): light that would have to come through the slab's level between the opening and the lower ring's outer face is no light. With neither sun nor moon up all of it is let through
  const sunAt = (P, Nn = null) => { if (!Nn) return shadow.tap(P);
    return Fn(() => { const nl = dot(Nn, toSun).toVar(), Q = P.add(Nn.mul(float(1).sub(nl.max(0)).mul(0.15).add(0.04))).toVar();   // stepped off the surface, further where the sun grazes it
      const up = max(max(sunCol.x, sunCol.y), sunCol.z).greaterThan(0), r = length(shadow.over(Q, ceil)), rim = shadow.soft.mul(1.5), open = Q.y.greaterThanEqual(ceil).or(r.lessThan(rim.add(openR))).or(r.greaterThan(float(lower.r1).sub(rim)));
      const v = select(up, float(0), float(1)).toVar(); If(up.and(nl.greaterThan(0)).and(open).and(rOf(P).lessThan(HUB_FAR)), () => { v.assign(shadow.at(Q)); }); return v; })(); };
  const sunVis = (P, plants = true) => (plants ? shadow.tap(P) : shadow.tap(P.add(toSun.mul(0.9))));
  // THE BEAMS: the sun's light scattered toward the eye by the room's air along the ray from the eye to this surface (a march of STEPS, jittered per pixel),
  // over the part of the ray that is in the room. Each pixel starts at another part of a step, or the beams would stand in bands; but a pattern fixed to the screen is seen too, as a weave on
  // the concrete. So the four pixels of a block start a quarter of a step apart and share their mean: as if each had walked four times the steps
  // ONLY THE STEPS THE LIGHT CAN REACH ARE TAKEN. The slab and the lower ring are one closed band of concrete from the opening to the ring's outer face (shell_geo.js), so the light on its
  // way to a step comes through the opening or from past that face, or not at all. Where it crosses the slab's level moves evenly along the ray, so the steps under the band are found by a sum,
  // and they are the two runs left out. Their share was nought, so the air is the same light. None is taken either where the ray misses the room, or while neither sun nor moon is up
  const inRoom = (P) => { const o = cameraPosition, d = P.sub(o), a = dot(d.xz, d.xz).max(1e-6), b = dot(o.xz, d.xz), c = dot(o.xz, o.xz).sub(edge * edge), q = b.mul(b).sub(a.mul(c)), s = sqrt(q.max(0));
    let t0 = b.negate().sub(s).div(a).clamp(0, 1), t1 = b.negate().add(s).div(a).clamp(0, 1);
    const dy = select(d.y.abs().lessThan(1e-4), float(1e-4), d.y), y0 = o.y.negate().div(dy), y1 = float(ceil).sub(o.y).div(dy); t0 = max(t0, min(y0, y1).clamp(0, 1)); t1 = min(t1, max(y0, y1).clamp(0, 1));
    return vec2(t0, max(t0, t1).mul(step(0, q)).add(t0.mul(step(q, 0)))); };
  const air = (P) => {
    const ro = cameraPosition, seg = P.sub(ro), Lr = length(seg), rd = seg.div(Lr), t = inRoom(P).toVar(), len = t.y.sub(t.x).mul(Lr), dt = len.div(STEPS), from = t.x.mul(Lr), px = TSL.floor(screenCoordinate.xy), at = px.mod(2).toVar(), j = interleavedGradientNoise(TSL.floor(px.div(2))).add(at.x).add(at.y.mul(2)).div(4).toVar();
    const stepAt = (k) => ro.add(rd.mul(from.add(k.add(j).mul(dt)))), acc = float(0).toVar();
    const a = shadow.over(stepAt(float(0)), ceil).toVar(), d = shadow.over(rd.mul(dt), 0).toVar(), dd = dot(d, d).max(1e-9), ad = dot(a, d), mid = ad.negate().div(dd);   // step k's light crosses the slab's level at a + d k
    const span = (R) => { const h = sqrt(ad.mul(ad).sub(dd.mul(dot(a, a).sub(R.mul(R)))).max(0)).div(dd); return vec2(mid.sub(h), mid.add(h)).clamp(-1, STEPS).toVar(); };   // the steps between which it does so inside a circle; none: one place twice
    const band = span(max(float(lower.r1).sub(shadow.soft), 0)), hole = span(float(openR).add(shadow.soft));
    const d0 = TSL.ceil(band.x).max(0).toVar(), l0 = TSL.ceil(hole.x).max(0).toVar(), d1 = TSL.floor(hole.y).add(1).toVar(), l1 = TSL.floor(band.y).add(1).min(STEPS).toVar();   // dark from d0 to before l0, and from d1 to before l1
    const gap0 = l0.sub(d0).max(0).toVar(), gap1 = l1.sub(d1).max(0).toVar(), lit = max(max(sunCol.x, sunCol.y), sunCol.z).greaterThan(0).and(len.greaterThan(0));
    const n = select(lit, float(STEPS).sub(gap0).sub(gap1), float(0)).toVar();
    const q0 = shadow.spot(stepAt(float(0))).toVar(), dq = shadow.reach(rd.mul(dt)).toVar();   // the ray is as straight in the light's picture as in the room
    Loop({ start: 0, end: n.toInt(), type: 'int', condition: '<' }, ({ i }) => { const k = i.toFloat().toVar(); k.addAssign(select(k.greaterThanEqual(d0), gap0, float(0))); k.addAssign(select(k.greaterThanEqual(d1), gap1, float(0)));
      acc.addAssign(shadow.amid(q0.add(dq.mul(k)))); });
    const c = dot(rd, toSun).max(0), phase = float(0.35).add(c.mul(0.6)).add(pow(c, float(6)).mul(1.6));
    return sunCol.mul(ofFour(acc.mul(dt), at).mul(SUN_AIR).mul(phase));
  };
  // how much of the open sky a point sees: in the room from the open side and, less, down through the opening over the spiral; under either ring part of it
  const openAt = (P) => { const r = rOf(P), side = exp(float(edge).sub(r).max(0).mul(-1 / OPEN_L)), well = exp(r.sub(openR).max(0).mul(-1 / 5)).mul(mix(float(0.42), float(1), smoothstep(1, ceil, P.y)));
    const under = mix(float(0.62), float(1), smoothstep(lower.r1 - 3, lower.r1 + 2.5, r)), low = mix(float(1), under, fallTo(lower.y0, lower.y0 + 0.3, P.y));
    const shade = smoothstep(ring.r0 - 3, ring.r0 + 2, r).mul(fallTo(ring.r1 - 2, ring.r1 + 3, r)).mul(fallTo(ring.y0, ring.y0 + 0.3, P.y)), high = float(1).sub(shade.mul(0.5));
    return mix(mix(max(side, well), low, smoothstep(edge - 0.6, edge + 0.6, r)), high, smoothstep(ceil + 0.15, deckY - 0.05, P.y)); };
  // THE NIGHT RING: as the day goes, one thin line of light over every car. A long line's light falls off with the distance and not its square; the nearest point of it stands for all
  const uRing = uniform(0), uCars = uniform(0), uEnvI = uniform(ENV), ringCol = vec3(...RING.col).mul(RING.L).mul(uRing);
  const ringOn = (P, Nn, col = ringCol) => { const r = rOf(P).max(0.01), v = vec3(P.x.mul(rr).div(r), RING.y, P.z.mul(rr).div(r)).sub(P), d = length(v).max(0.05);
    return col.mul(RING.half * 4 / Math.PI).mul(dot(Nn, v.div(d)).max(0).mul(0.85).add(0.15)).div(d.add(0.3)).mul(float(1).sub(outness(P))); };
  // ITS LIGHT ON THE SAND OUTSIDE: out over the wall of green and between the pillars, each of which lays a bar of dark that is soft and gone some 25 m out; whole through the
  // gate, where none stands. Spent some 90 m out, and past that nothing is worked out. Stronger than so thin a line would throw: a night picture is made of its warm lights
  const spillOn = Fn(([P, Nn]) => { const r = rOf(P).max(0.01), c = vec3(0).toVar();
    If(r.lessThan(lower.r1 + 90).and(uRing.greaterThan(0)), () => { const way = r.sub(lower.pillarR).max(0), u = atan(P.z, P.x).sub(gate.a).div(lower.step), stands = step(1, abs(u.sub(round(u.div(lower.n)).mul(lower.n))));
      const x = abs(fract(u).sub(0.5)).mul(lower.step * lower.pillarR), soft = way.mul(0.06).add(0.15), bar = smoothstep(soft.add(0.6), float(0.6).sub(soft), x).mul(exp(way.mul(-1 / 11))), sill = smoothstep(lower.r1 - 2, lower.r1 + 6, r).mul(0.5).add(0.5);
      const face = Nn.y.max(0).mul(0.7).add(0.3).sub(dot(Nn.xz, P.xz.div(r)).mul(0.6)).max(0);
      c.assign(vec3(...SPILL.col).mul(uRing).mul(exp(r.sub(lower.r1).max(0).mul(-1 / SPILL.far))).mul(fallTo(lower.r1 + 50, lower.r1 + 90, r)).mul(fallTo(6, 40, P.y)).mul(face).mul(mix(float(1), float(1).sub(bar).mul(sill), stands))); });
    return c; });
  const ringEnv = () => Fn((builder) => { const k = builder.context, d = vec3(k.getUV(null, builder)), rough = float(k.getTextureLevel ? k.getTextureLevel(null) : 1), P = positionWorld, t = float(RING.y).sub(P.y).div(d.y.max(0.02));
    const s = rough.mul(t).mul(0.45).add(0.02), x = rOf(P.add(d.mul(t))).sub(rr).div(s.add(RING.half)), line = ringCol.mul(float(RING.half).div(s.add(RING.half))).mul(exp(x.mul(x).negate())).mul(smoothstep(0.02, 0.12, d.y)), all = vec3(...RING.col).mul(RING.L).mul(uCars);
    return mix(line, ringOn(P, d, all), smoothstep(0.4, 0.9, rough)).mul(RING.car).div(uEnvI); })();
  const ringBy = (P, Nn) => Fn(() => { const p = vec3(P).toVar(), n = vec3(Nn).toVar(), c = vec3(0).toVar(); If(uRing.greaterThan(0), () => { c.assign(ringOn(p, n)); }); return c; })();   // by day there is none of it, and none is worked out
  const skyLight = (P, Nn) => { const o = outness(P), up = mix(Nn.y.mul(0.1).add(0.9), Nn.y.mul(0.3).add(0.7), o); return ringBy(P, Nn).add(vec3(0.9, 0.96, 1.06).mul(mix(float(uRoom), float(uAmb), o)).mul(openAt(P).mul(SKY - 1).add(1)).mul(up)); };
  // BOUNCE: the sunlit floor throws a warm light back up, most onto what faces down; outside, the sunlit sand does
  const field = texture(fieldRT.texture), warm = vec3(0.95, 0.82, 0.70), sand = vec3(0.95, 0.83, 0.70);
  const bounce = (P, Nn) => { const o = outness(P), room = warm.mul(BOUNCE).mul(field.sample(mapUV(P)).level(0).r).mul(Nn.y.mul(-0.35).add(0.65)).mul(fallTo(0, 20, P.y).mul(0.5).add(0.5));
    return sunCol.mul(mix(room, sand.mul(toSun.y.max(0)).mul(Nn.y.mul(-0.5).add(0.5)).mul(1.3), o)); };
  const aoMap = (P) => aoTex.sample(mapUV(P)).level(0).r;
  const aoAt = (P) => mix(aoMap(P).mul(0.6).add(0.4), float(1), smoothstep(0.0, 1.4, P.y));
  const facing = (P) => { const Nn = normalize(normalWorld); return select(dot(Nn, cameraPosition.sub(P)).greaterThan(0), Nn, Nn.negate()); };
  const lightOf = (alb, P, Nn) => alb.mul(skyLight(P, Nn).add(bounce(P, Nn)).mul(aoAt(P)).add(sunCol.mul(SUN_I).mul(dot(Nn, toSun).max(0)).mul(sunAt(P, Nn))));
  // HAZE: the room's part of the way fades toward a pale air, the rest toward the horizon's colour as the desert's own does (outside/desert.js fog)
  const hazeCol = vec3(0.16, 0.165, 0.175).mul(uHaze);
  const horizon = airNodes(TSL, { hor: uHor, horSun: uHorSun, glow: uGlow, toSun: uSky, night: uNight }).hor;
  const haze = (col, P) => { const v = P.sub(cameraPosition), L = length(v), t = inRoom(P), room = t.y.sub(t.x).mul(L), hK = exp(max(P.y, cameraPosition.y).max(0).mul(-1 / HAZE_H)).mul(HAZE);
    return mix(mix(col, hazeCol, float(1).sub(exp(room.mul(-HAZE_K)))), horizon(v.div(L.max(1e-3))), float(1).sub(exp(L.sub(room).mul(hK).mul(float(uFog).negate())))); };
  const shade = (alb, withAir = true) => Fn(() => { const P = positionWorld, Nn = facing(P), c = haze(lightOf(alb(P, Nn), P, Nn), P); return withAir ? c.add(air(P)) : c; })();

  // ---- the floor's small picture: how much sun falls round each place (r: over FIELD_R, for the bounce; g: near, at a car's height, for the bays) ----
  const fieldMat = new THREE.NodeMaterial(); fieldMat.fragmentNode = Fn(() => { const q = uv(), c = vec2(q.x, q.y).mul(2 * HALF).sub(HALF), a = float(0).toVar(), b = float(0).toVar();
    Loop(FIELD_TAPS, ({ i }) => { const k = i.toFloat().add(0.5), t = k.mul(2.399963), e = vec2(cos(t), sin(t)).mul(sqrt(k.div(FIELD_TAPS)));
      a.addAssign(shadow.tap(vec3(c.x.add(e.x.mul(FIELD_R)), 0.04, c.y.add(e.y.mul(FIELD_R))))); b.addAssign(shadow.tap(vec3(c.x.add(e.x.mul(NEAR_R)), k.div(FIELD_TAPS).mul(0.8).add(0.4), c.y.add(e.y.mul(NEAR_R))))); });
    return vec4(a.div(FIELD_TAPS), b.div(FIELD_TAPS), 0, 1); })();
  const quad = new THREE.QuadMesh(fieldMat); let bayV = Array.from({ length: N }, () => 0), reading = 0;
  const bayAt = S.bays.map((a) => [rr * Math.cos(a), rr * Math.sin(a)].map((v) => Math.min(FIELD - 1, Math.max(0, Math.floor((v + HALF) / (2 * HALF) * FIELD)))));
  const readBays = async () => { const id = ++reading, d = await renderer.readRenderTargetPixelsAsync(fieldRT, 0, 0, FIELD, FIELD); if (id !== reading) return;
    const wide = Math.round(d.length / FIELD / 4); bayV = bayAt.map(([i, j]) => { const v = d[(j * wide + i) * 4 + 1]; return d instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat(v) : v; }); };

  // ---- the sun on the car: a warm directional accent (it reaches only what og's light set reaches), scaled by whether the chosen bay is in the sun ----
  const sun = new THREE.DirectionalLight(0xffffff, SUN_CAR);
  let sky = lightNow(), key = keyAt(sky), desert = null, drawn = null, lastSky = performance.now();
  const dirNow = () => new THREE.Vector3(...key.dir).normalize();
  // the pictures taken again for the light as it stands; nothing to take when it is dark or lies along the ground
  let aside = null;   // the light's direction in the building's next picture, while that waits for a cut
  let rest = [];   // of a step of the clock: the pictures still to be taken, one a frame (keep)
  const floor = () => { const was = renderer.getRenderTarget(), mrt = renderer.getMRT(); renderer.setRenderTarget(fieldRT); renderer.setMRT(null); try { quad.render(renderer); } finally { renderer.setRenderTarget(was); renderer.setMRT(mrt); } }, take = (d) => { shadow.draw(renderer, d); floor(); };
  // the light's direction and the building's picture for it go together; the floor's small picture is made from that one, and may come a frame later. aim() false: nothing to take
  const show = (d) => { uToSun.value.copy(d); sun.position.copy(d).multiplyScalar(60); drawn = d; }, dark = (d) => d.y < 0.004 || Math.max(...key.col) < 1e-4;
  const aim = () => { const d = dirNow(); aside = null; show(d); if (dark(d)) { bayV = bayV.map(() => 0); return false; } shadow.draw(renderer, d); return true; };
  const redraw = () => { rest = []; return aim() ? lay() : Promise.resolve(); };
  const lay = () => { floor(); return readBays().catch((e) => console.error(`the bays' share of the sun was not read: ${e && e.message}`)); };
  const applySky = (soon = false) => { const day = sky.day, k = skyAt(sky.elev, key.full), glow = Math.max(...key.col) / Math.max(...MOON), lum = (k.oAmb[0] + k.oAmb[1] + k.oAmb[2]) / 3;
    uSunCol.value.setRGB(...key.col).multiplyScalar(1 / SUN_I); uSunUp.value = sky.sunUp; uDay.value = day; uNight.value = k.night;
    uAmb.value = (lum + (key.moon ? 0.016 * glow : 0)) / SKY; uRoom.value = AMB * (NIGHT_AMB + (1 - NIGHT_AMB) * day); uFill.value = NIGHT_FILL + (1 - NIGHT_FILL) * day; uHaze.value = NIGHT_HAZE + (1 - NIGHT_HAZE) * day;
    uFog.value = k.fogK; uHor.value.setRGB(...k.hor); uHorSun.value.setRGB(...k.horSun); uGlow.value.setRGB(...k.glow); uSky.value.set(...sky.toSun); uToMoon.value.set(...sky.moon.toMoon); uMoonI.value = sky.moon.illum;
    const m = Math.max(...key.col, 1e-6); sun.color.setRGB(...key.col.map((c) => c / m)); sun.userData.up = key.moon ? 0.05 * glow : sky.sunUp;
    uRing.value = 1 - day; uCars.value = 1 - day * (1 - RING.day); uEnvI.value = scene.environmentIntensity = ENV * (NIGHT_ENV + (1 - NIGHT_ENV) * day); renderer.toneMappingExposure = Math.pow(2, NIGHT_EV * (1 - day));
    if (desert) desert.setSun(new THREE.Vector3(...sky.toSun), key.moon ? key : null, soon); };   // (the second: the moon, once it is the light)
    // everything that throws shadow is in: the floor's map made, the pictures taken. Their pipelines are built off the frame first
  const start = async () => { watcher.camera = ctx.camera || null; aoTex.value = bakeAO(prints, HALF); if (!ctx.toSun) scene.add(sun, sun.target); applySky();
    await renderer.rehearseAsync(() => take(new THREE.Vector3(0, 1, 0))); await redraw(); };   // rehearsed whatever the hour, or a hub opened in the dark would build them in a frame at sunrise
  // THE CLOCK KEPT, each frame: every 10 s the light follows the clock (values only); the pictures when it has moved REDRAW, each in a frame of its own after that one.
  // In an idle shot: at the cut, where the building's next picture waits already and only has to be copied; the one after it is taken a while later, out of sight
  const moved = (from, by) => !from || from.dot(dirNow()) < Math.cos(by * Math.PI / 180), anew = () => { rest = [() => { if (!aim()) rest = []; }, lay]; };
  const follow = (now) => { lastSky = now; if (clockOver || sunOver) return false; sky = lightNow(); key = keyAt(sky); applySky(true); return true; };
  let cutN = null, cutAt = 0;
  const keep = () => { const now = performance.now();
    if (shot.on && shot.n !== cutN) { cutN = shot.n; cutAt = now; const going = now - lastSky < SHORT ? !(clockOver || sunOver) : follow(now), night = dark(dirNow());
      if (aside && !night && !moved(aside, 1)) { shadow.bring(renderer); show(aside); aside = null; rest = [lay]; }
      else if (going && moved(drawn, night ? REDRAW : 1)) anew();   // none waits that would do: taken now, as outside the shots
      return; }
    if (rest.length) { rest.shift()(); return; }
    if (!shot.on) { cutN = null; if (now - lastSky >= TICK && follow(now) && moved(drawn, REDRAW)) anew(); return; }
    if (now - cutAt >= HELD && now - lastSky >= TICK) { follow(now); return; }
    if (now - cutAt >= 1000 && !clockOver && !sunOver && !dark(dirNow()) && moved(aside || drawn, REDRAW)) { aside = dirNow(); shadow.draw(renderer, aside, true); } };
  const skyInfo = () => ({ clock: clockNow().toString(), elev: +sky.elev.toFixed(2), az: +sky.az.toFixed(2), day: +sky.day.toFixed(3), sunUp: +sky.sunUp.toFixed(3), light: key.moon ? 'moon' : 'sun',
    moonAge: +sky.moon.age.toFixed(3), moonIllum: +sky.moon.illum.toFixed(3), moonElev: +sky.moon.elev.toFixed(2), ev: +(NIGHT_EV * (1 - sky.day)).toFixed(2), shadow: shadow.info() });
  const again = () => { sky = lightNow(); key = keyAt(sky); applySky(); lastSky = performance.now(); return redraw(); };
  const setClock = (d) => {   // the debug override: a date (or its text) for the clock, null for the PC's own; the pictures taken at once
    if (d === null || d === undefined) clockOver = null;
    else { const x = d instanceof Date ? d : new Date(d); if (!Number.isFinite(x.getTime())) throw new Error(`W.solar.clock: not a date (${d})`); clockOver = x; }
    again(); return skyInfo(); };
  const sunTo = (t) => { sunOver = t ? new THREE.Vector3(-t[0], -t[1], -t[2]).normalize() : null; again(); return skyInfo(); };   // t: the sun's travel

  // the moon in its phase over a sky of the caller's (desert.js draws the sun, the clouds and the stars)
  const moonOn = (bg) => Fn(() => { const d = normalize(positionWorldDirection), md = vec3(uToMoon), cm = dot(d, md), SR = 0.012, o = d.sub(md.mul(cm)), rho = length(o).div(SR), disc = fallTo(0.92, 1.0, rho).mul(step(0, cm));
    const n = o.div(SR).sub(md.mul(sqrt(float(1).sub(rho.mul(rho)).max(0)))), lit = smoothstep(-0.03, 0.08, dot(n, vec3(uSky))), up = smoothstep(-0.02, 0.03, d.y).mul(float(1).sub(float(uDay).mul(0.8)));   // its face toward us, lit where it faces the sun
    const seas = TSL.mx_noise_float(n.mul(2.1)).mul(0.22).add(0.9);
    return vec3(bg).add(vec3(0.85, 0.88, 0.95).mul(lit.mul(seas).mul(1.7).add(0.02)).mul(disc).add(vec3(0.42, 0.5, 0.7).mul(pow(cm.max(0), float(1400)).mul(0.22).add(pow(cm.max(0), float(60)).mul(0.02))).mul(uMoonI).mul(float(1).sub(disc))).mul(up)); })();
  // THE BUILDING'S SHADOW ON THE SAND, for ground that does not ask sunAt itself: a flat sheet just over it that keeps the ground's own colour and takes the sun's part away
  const groundShadow = (y, r1 = 170) => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, blending: THREE.MultiplyBlending, premultipliedAlpha: true });
    m.setupEnvironment = () => null; m.colorNode = Fn(() => { const P = positionWorld, sunE = sunCol.mul(SUN_I).mul(toSun.y.max(0)), amb = vec3(0.9, 0.96, 1.06).mul(uAmb).mul(SKY), far = fallTo(r1 * 0.75, r1, rOf(P)), foot = mix(float(0.75), float(1), smoothstep(lower.foot[1], lower.r1 + 5, rOf(P)));
      return mix(vec3(1), amb.div(amb.add(sunE)), float(1).sub(shadow.at(P)).mul(far).mul(uSunUp)).mul(mix(float(1), foot, amb.div(amb.add(sunE)).y.mul(0.8).add(0.2))); })();
    const o = new THREE.Mesh(new THREE.RingGeometry(lower.foot[1] + 0.85, r1, 160, 1).rotateX(-Math.PI / 2).translate(0, y, 0), m); o.name = 'hub-shadow-on-sand'; o.renderOrder = 1; o.userData.noShadow = true; return o; };

  return { toSun, sunCol, uAmb, uFill, uDay, uSunUp, sunAt, sunVis, air, openAt, skyLight, bounce, aoAt, aoMap, facing, lightOf, haze, shade, spillOn, ringEnv, ringLit: (dark) => mix(dark, ringCol, uRing),
    cast, start, keep, moonOn, groundShadow, clock: setClock, sunTo, rebake: () => redraw().then(() => true), info: skyInfo, bayVis: () => bayV.map((v) => +v.toFixed(2)),
    digest: () => ({ dir: uToSun.value.toArray().map((v) => +v.toFixed(5)), bayV: bayV.map((v) => +v.toFixed(4)), draws: shadow.info().draws }),
    apply: () => applySky(), follow: (d) => { desert = d; }, desertSun: () => new THREE.Vector3(...sky.toSun),
    carLight: (i) => { sun.intensity = SUN_CAR * (sun.userData.up || 0) * (0.25 + 0.75 * (bayV[i] || 0)); },
    dispose: () => { shadow.dispose(); fieldRT.dispose(); fieldMat.dispose(); if (aoTex.value !== white) aoTex.value.dispose(); white.dispose(); } };
}
