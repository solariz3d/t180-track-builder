// app/home/world/hub/sun.js: THE SUN IN THE ROOM. Where the PC's clock puts it, what it lights, the air it lights on the way, and the light on a surface.
//
//   createSun(ctx, S, solids)   S the room's sizes (solar_carpark.js roomSizes); solids what the maps are baked from, seen from above:
//                               { cols [x, z], fins [x, z, runs along x], trees [x, z], tTrees Vector3, planters [x, z, half x, half z, turn], L the leaves,
//                               WELL the well bed's radius }
//
// What it returns, for any part of the hub that shades itself (all TSL nodes; a moving sun changes their values and never a shader):
//   toSun        the direction toward the sun (vec3)            sunCol     the sun's colour now, black when it is down (vec3)
//   uAmb         the sky light in the core (float)              uFill      the leaves' share of the room's fill (float)
//   uDay         1 by day, 0 by night (float)                   uSunUp     1 while the sun is up (float)
//   sunVis(P, plants = true)    0..1, whether P is in the sun: inside this room only. It is 0 above the opening's top (EDGE_B, 6.5 m), so a surface
//                               outside or on the roof needs a test of its own
//   air(P)       the light the air scatters between the eye and P (add it last)
//   skyLight(P, N), bounce(P, N), aoAt(P)   the sky's share, the sunlit floor's warm share, and the dark at the foot of things
//   facing(P)    the surface's normal, turned to the eye        lightOf(albedo, P, N)   all of the light on a surface but the air
//   haze(col, P) the room's fade with distance                  shade(albedo(P, N), withAir = true)   a whole colorNode
//   mapUV(P), visTex   the floor map (r the sun, g the floor's AO, b the bounce, a the planters' low shade)
// and, for the room itself: start(), backdrop(), follow(desert), desertSun(), apply(), keep(), carLight(i), clock(), sunTo(), rebake(), info(), digest(), baked(), bayVis().
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import '../themes/daylight.js';      // self.T180Daylight
import '../themes/solar_bake.js';    // self.T180SolarBake
import { frameAt, slotPhi } from '../ringlayout.js';
const { Fn, Loop, uniform, float, vec2, vec3, cameraPosition, normalize, normalWorld, positionWorld, dot, abs, fract, floor, length,
  smoothstep, mix, pow, texture, hash, atan, positionWorldDirection, exp, max, min, select, screenCoordinate,
  interleavedGradientNoise, step } = TSL;

// daylight.js lightAt puts the sun where the PC's clock says; OLD_SUN is the fixed low sun of the first build, for W.solar.sunTo's pixel compare
export const OLD_SUN = [0.41, -0.19, 0.89];
const SUN_HI = [1.0, 0.94, 0.86];                     // the sun's colour high in the sky (SUN_COL is its colour low)
const REBAKE_MS = 12 * 60 * 1000, FADE_S = 2, FADE_STEPS = 12;   // a re-bake every 12 min (the sun moves about 3 deg); its crossfade: FADE_S, in FADE_STEPS uploads
const NIGHT_AMB = 0.2, NIGHT_FILL = 0.12, NIGHT_ENV = 0.3, NIGHT_HAZE = 0.15, NIGHT_EV = 1.0;   // at night, the share kept of: the room's sky light, the
                                                      // leaves' fill, the environment, the haze; and the exposure raised NIGHT_EV stops
export const SUN_I = 4.0;                              // the sun on a face square to it (the leaves take it too)
const SUN_COL = [1.0, 0.72, 0.44], SUN_AIR = 0.022, SUN_CAR = 1.3;   // its colour; the air's glow per m; the car's accent
const AMB = 0.095, OPEN_GAIN = 3.2, OPEN_L = 9;        // the core's sky light; how much more at an open edge; its fall-off inward (m)
const BOUNCE = 0.5, HAZE_K = 0.005, ENV = 0.7;         // the sunlit floor's warm bounce; the haze per m; the environment's share
const STEPS = 24;                                      // the beams' march
// the maps sized to the room per metre, at the density they had on the first, smaller slab (512 and 1024 over 68.26 m; the bounce grid 64,
// blurred 4 cells): build sets VIS_N, PL_W, BN and BR from S2, each map's width a multiple of 64 and never thinner than that
const VIS_PER_M = 512 / 68.26, PL_PER_M = 1024 / 68.26, PL_H = 128, BOUNCE_M = 68.26 / 64, BOUNCE_R_M = 4 * 68.26 / 64;   // texels a metre; the planting map's rows per edge; a bounce cell; its blur
const dataTex = (u8, w, h) => { const t = new THREE.DataTexture(u8, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; };
// 1 below a, 0 above b
export const fallTo = (a, b, x) => float(1).sub(smoothstep(a, b, x));

export function createSun(ctx, S, solids) {
  const { scene, N } = ctx, { rr, HALF, S2, HR, helix, CEIL, EDGE_B, PAR_H, COL_W, FIN_W, FIN_D } = S, { cols, fins, trees, tTrees, planters, L, WELL } = solids;
  // the clock: the PC's, or the debug override (?solarClock=<date> at the open, W.solar.clock(date) after it) for the stills
  let clockOver = null, sunOver = null;
  { const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('solarClock') : null;
    if (q) { const d = new Date(q); if (!Number.isFinite(d.getTime())) throw new Error(`solarClock: not a date (${q})`); clockOver = d; } }
  const clockNow = () => clockOver || new Date();

  // ---- THE BAKES (solar_bake.js, the maps for any sun): made here at the open for the sun the clock gives; every
  // REBAKE_MS after it in a worker, crossfaded (keep, below). Night needs no sun bake: the floor's AO only ----
  const BAKE = self.T180SolarBake, { lightAt } = self.T180Daylight;
  const leaves = new Float32Array(L.length * 5); L.forEach((l, k) => { leaves[k * 5] = l[0]; leaves[k * 5 + 1] = l[1]; leaves[k * 5 + 2] = l[2]; leaves[k * 5 + 3] = l[9]; leaves[k * 5 + 4] = l[10]; });
  const up64 = (n) => 64 * Math.ceil(n / 64 - 1e-9), VIS_N = up64(S2 * VIS_PER_M), PL_W = up64(S2 * PL_PER_M), BN = Math.ceil(S2 / BOUNCE_M - 1e-9),   // (1e-9: the first slab gives 512, 1024, 64 exactly)
    BR = Math.round(BOUNCE_R_M / (S2 / BN));
  const F = { HALF, S2, VIS_N, PL_W, PL_H, BN, BR, COL_W, FIN_W, FIN_D, PAR_H, EDGE_B, CEIL, helix, HR, WELL, cols, fins, trees, tTrees: tTrees.map((p) => [p.x, p.z]), planters, leaves,
    bays: Array.from({ length: N }, (_, i) => { const f = frameAt(slotPhi(i, N), N, rr); return [f.x, f.z]; }) };
  const aod = BAKE.bakeAO(F);
  const SUN_MIN_ELEV = -1;   // deg: a sun under it lights nothing in the room, so nothing is baked for it
  const travelOf = (l) => (sunOver ? sunOver.clone() : new THREE.Vector3(-l.toSun[0], -l.toSun[1], -l.toSun[2]));
  const sunLit = (l) => !!sunOver || l.elev > SUN_MIN_ELEV;
  let sky = lightAt(clockNow()), travel = travelOf(sky);
  const first = sunLit(sky) ? BAKE.bakeSun(F, BAKE.sunOf(travel), aod) : BAKE.bakeDark(F, aod);
  const visTex = dataTex(first.visU8, VIS_N, VIS_N), plTex = dataTex(first.plU8, PL_W, 2 * PL_H);
  let bayV = first.bayV.slice();

  // ---- the light, in the shaders ----
  // the sun's place and light are uniforms, so a moving sun changes values and never a shader. sunVis's edge test is worked in the room
  // mirrored so the sun travels toward +x and +z (uSx, uSz its signs; uHx, uHz the sizes of its ground direction), as solar_bake.js makes the planting map
  const uHx = uniform(1), uHz = uniform(1), uTanE = uniform(0.2), uSx = uniform(1), uSz = uniform(1), uToSun = uniform(new THREE.Vector3(0, 1, 0)), uToMoon = uniform(new THREE.Vector3(0, 1, 0));
  const uSunCol = uniform(new THREE.Color(...SUN_COL)), uAmb = uniform(AMB), uFill = uniform(1), uHaze = uniform(1), uDay = uniform(1), uSunUp = uniform(1), uMoonI = uniform(0);
  const sunCol = vec3(uSunCol), toSun = vec3(uToSun);
  const mapUV = (P) => P.xz.add(HALF).div(S2);
  // whether a point is in the sun: its ray back to the sun crosses the open edge above the parapet and under the edge beam, past the footprints' shadow
  // and through the planting (plants = false for the leaves themselves, which would shade themselves)
  const sunVis = (P, plants = true) => {
    const mx = P.x.mul(uSx), mz = P.z.mul(uSz), d1 = mx.add(HALF).div(uHx), d2 = mz.add(HALF).div(uHz), onX = d1.lessThan(d2), d = min(d1, d2).max(0), yE = P.y.add(d.mul(uTanE));
    const win = smoothstep(PAR_H, PAR_H + 0.2, yE).mul(fallTo(EDGE_B - 0.12, EDGE_B, yE)).mul(step(max(abs(P.x), abs(P.z)), HALF));
    const t4 = texture(visTex, mapUV(P)).level(0); let v = t4.r.mul(win).mul(mix(t4.a, float(1), smoothstep(0.25, 1.0, P.y)));
    if (plants) { const s = select(onX, mz.sub(d.mul(uHz)), mx.sub(d.mul(uHx)));
      v = v.mul(texture(plTex, vec2(s.add(HALF).div(S2), yE.div(CEIL).clamp(0, 0.999).mul(0.5).add(select(onX, float(0), float(0.5))))).level(0).r); }
    return v;
  };
  // THE BEAMS: the sun's light scattered toward the eye along the ray from the eye to this surface (a march of STEPS, jittered per pixel)
  const air = (P) => {
    const ro = cameraPosition, seg = P.sub(ro), Lr = length(seg), rd = seg.div(Lr), dt = Lr.div(STEPS), j = interleavedGradientNoise(screenCoordinate);
    const acc = float(0).toVar();
    Loop(STEPS, ({ i }) => { acc.addAssign(sunVis(ro.add(rd.mul(i.toFloat().add(j).mul(dt))))); });
    const c = dot(rd, toSun).max(0), phase = float(0.35).add(c.mul(0.6)).add(pow(c, float(6)).mul(1.6));
    return sunCol.mul(acc.mul(dt).mul(SUN_AIR).mul(phase));
  };
  const openAt = (P) => exp(float(HALF).sub(max(abs(P.x), abs(P.z))).max(0).mul(-1 / OPEN_L));   // 1 at an open edge, toward 0 in the core
  const skyLight = (P, Nn) => vec3(0.9, 0.96, 1.06).mul(uAmb).mul(openAt(P).mul(OPEN_GAIN).add(1)).mul(Nn.y.mul(0.1).add(0.9));
  // BOUNCE: the sunlit floor throws a warm light back up (blurred from the shadow map, no lightmap), most onto what faces down
  const bounce = (P, Nn) => sunCol.mul(vec3(0.95, 0.85, 0.75)).mul(BOUNCE).mul(texture(visTex, mapUV(P)).b).mul(Nn.y.mul(-0.35).add(0.65)).mul(fallTo(0, 20, P.y).mul(0.5).add(0.5));
  const aoAt = (P) => mix(texture(visTex, mapUV(P)).g.mul(0.6).add(0.4), float(1), smoothstep(0.0, 1.4, P.y));
  const facing = (P) => { const Nn = normalize(normalWorld); return select(dot(Nn, cameraPosition.sub(P)).greaterThan(0), Nn, Nn.negate()); };
  const lightOf = (alb, P, Nn) => { const vS = sunVis(P.add(Nn.mul(0.15)));
    return alb.mul(skyLight(P, Nn).add(bounce(P, Nn)).mul(aoAt(P)).add(sunCol.mul(SUN_I).mul(dot(Nn, toSun).max(0)).mul(vS))); };
  // HAZE: the room fades toward a pale air with distance, the open air brighter
  const hazeCol = vec3(0.16, 0.165, 0.175).mul(uHaze);
  const haze = (col, P) => mix(col, hazeCol, float(1).sub(exp(length(P.sub(cameraPosition)).mul(-HAZE_K))));
  const shade = (alb, withAir = true) => Fn(() => { const P = positionWorld, Nn = facing(P), c = haze(lightOf(alb(P, Nn), P, Nn), P); return withAir ? c.add(air(P)) : c; })();

  // ---- the sun on the car: a warm directional accent (it reaches only what og's light set reaches), scaled by whether the chosen bay is in the sun ----
  const sun = new THREE.DirectionalLight(new THREE.Color(...SUN_COL), SUN_CAR); scene.add(sun, sun.target);
  // THE SKY APPLIED: the sun's direction (that of the maps shown), its colour by its height, the day's share of the room's light, the exposure
  const applyDir = (t) => { const s = BAKE.sunOf(t); uHx.value = Math.max(1e-4, Math.abs(s.hx)); uHz.value = Math.max(1e-4, Math.abs(s.hz)); uSx.value = s.sx; uSz.value = s.sz; uTanE.value = s.tanE;
    uToSun.value.set(-t.x, -t.y, -t.z).normalize(); sun.position.copy(uToSun.value).multiplyScalar(60); };
  const LOW_COL = new THREE.Color(...SUN_COL);
  let desert = null;   // the world round the hub; built after the room's sky
  const applySky = (l) => { const lo = sunOver ? 1 : l.low, up = sunOver ? 1 : l.sunUp, day = sunOver ? 1 : l.day;
    uSunCol.value.setRGB(...SUN_HI).lerp(LOW_COL, lo).multiplyScalar(up); uSunUp.value = up; uDay.value = day;
    uAmb.value = AMB * (NIGHT_AMB + (1 - NIGHT_AMB) * day); uFill.value = NIGHT_FILL + (1 - NIGHT_FILL) * day; uHaze.value = NIGHT_HAZE + (1 - NIGHT_HAZE) * day;
    uToMoon.value.set(...l.moon.toMoon); uMoonI.value = l.moon.illum;
    scene.environmentIntensity = ENV * (NIGHT_ENV + (1 - NIGHT_ENV) * day); ctx.renderer.toneMappingExposure = Math.pow(2, NIGHT_EV * (1 - day));
    // the desert follows the same clock; here and not in applyDir, which runs every frame of a crossfade (setSun re-aims every mirror)
    if (desert) desert.setSun(sunOver ? sunOver.clone().negate() : new THREE.Vector3(...l.toSun)); };
  // the sun on the car added and the sky applied, for the clock now
  const start = () => { scene.add(sun, sun.target); applyDir(travel); applySky(sky); };
  // the sky and the city beyond: the low sun, a warm haze toward it, three bands of blocks on the horizon, the land below
  const backdrop = () => Fn(() => {
    const d = normalize(positionWorldDirection), el = d.y, cs = dot(d, toSun).max(0), az = atan(d.z, d.x), night = float(1).sub(uDay);
    // by day (the sun's disc only while it is up)
    const hor = mix(vec3(0.42, 0.47, 0.55), vec3(1.0, 0.7, 0.42), pow(cs, float(3)));
    const skyD = mix(hor, vec3(0.2, 0.34, 0.6), smoothstep(0.0, 0.6, el)).mul(0.6).add(vec3(1.0, 0.78, 0.5).mul(pow(cs, float(40)).mul(1.2))).add(vec3(1, 0.92, 0.8).mul(smoothstep(0.99985, 0.99995, cs).mul(40)).mul(uSunUp));
    const band = (C, hmax, base, sd) => { const c0 = floor(az.mul(C / (2 * Math.PI)).add(sd)), c = c0.add(step(c0, float(-0.5)).mul(C)); return pow(hash(c.add(sd * 7)), float(2.2)).mul(hmax).add(base).mul(step(0.22, hash(c.add(sd * 13 + 50)))); };   // the cell wrapped to >= 0: hash reads its seed as a uint, so a negative cell saturated to 0 and the south half's blocks were all one height
    const slate = vec3(0.07, 0.08, 0.09).mul(float(1).sub(cs.mul(0.5)));
    const land = mix(hor.mul(0.75), vec3(0.11, 0.13, 0.1), smoothstep(-0.01, -0.25, el));
    // by night: a dark sky with the city's sodium glow low on it, stars, the moon in its phase; the land's streets and the blocks' windows lit
    const glow = vec3(0.07, 0.045, 0.028).mul(fallTo(0.0, 0.22, el));
    const sc = floor(d.mul(300)).add(301), sid = sc.x.add(floor(hash(sc.y.add(sc.z.mul(613))).mul(16776000))), star = step(0.9975, hash(sid)).mul(hash(sid.add(7)).mul(1.4).add(0.2)).mul(smoothstep(0.04, 0.3, el)).mul(smoothstep(0.3, 0.05, uDay));   // every hash seed here kept >= 0; the stars out after dusk only
    const md = vec3(uToMoon), cm = dot(d, md), SR = 0.021;   // the moon's disc: about 1.2 deg its radius (larger than life, as the eye remembers it)
    const o = d.sub(md.mul(cm)), rho = length(o).div(SR), inDisc = fallTo(0.9, 1.0, rho).mul(step(0, cm));
    const nrm = o.div(SR).sub(md.mul(TSL.sqrt(float(1).sub(rho.mul(rho)).max(0)))), mlit = smoothstep(-0.03, 0.08, dot(nrm, toSun));   // its face toward us, lit where it faces the sun
    const moon = vec3(0.85, 0.88, 0.95).mul(mlit.mul(1.8).add(0.025)).mul(inDisc).add(vec3(0.5, 0.55, 0.7).mul(pow(cm.max(0), float(900)).mul(0.25).mul(uMoonI)));
    const skyN = mix(vec3(0.018, 0.02, 0.03), vec3(0.004, 0.007, 0.02), smoothstep(0.0, 0.5, el)).add(glow).add(vec3(star)).add(moon);
    const landN = vec3(0.01, 0.011, 0.012).add(vec3(1.0, 0.62, 0.3).mul(step(0.993, hash(floor(az.add(Math.PI).mul(900)).add(floor(el.mul(700)).add(800).mul(6007.0))))).mul(0.8).mul(smoothstep(-0.2, -0.01, el)));
    const cityN = (C, rows, sd) => { const u = az.add(Math.PI).mul(C * 5 / (2 * Math.PI)), v = el.mul(rows), cell = floor(u).add(floor(v).add(64).mul(4099.0)).add(sd * 71);
      const lit = step(0.66, hash(cell)).mul(step(0.35, fract(u))).mul(step(0.4, fract(v))).mul(hash(cell.add(5.0)).mul(0.9).add(0.3));
      return vec3(0.012, 0.013, 0.017).add(vec3(1.0, 0.74, 0.42).mul(lit).mul(0.9)); };
    let c = select(el.lessThan(-0.006), mix(landN, land, uDay), mix(skyN, skyD, uDay));
    c = select(el.lessThan(band(420, 0.022, 0.003, 1).sub(0.006)), mix(mix(hor, slate, 0.45), cityN(420, 900, 1), night), c);
    c = select(el.lessThan(band(170, 0.04, 0.0, 2).sub(0.008)), mix(mix(hor, slate, 0.65), cityN(170, 500, 2), night), c);
    c = select(el.lessThan(band(70, 0.055, -0.004, 3).sub(0.01)), mix(mix(hor, slate.mul(vec3(0.9, 1.05, 0.9)), 0.82), cityN(70, 300, 3), night), c);
    return c;
  })();

  // THE CLOCK KEPT: every minute the sky's light follows the clock (values only); every REBAKE_MS the maps are made again in the worker for
  // where the sun is then and crossfaded over FADE_S in FADE_STEPS uploads (each a blend of the two sets), the sun's direction eased with them
  let worker = null, workerReady = null, baking = null, fade = null, lastSky = performance.now(), lastBake = performance.now(), askN = 0;
  const ask = (msg, transfer) => new Promise((res, rej) => { const id = ++askN;
    const on = (e) => { if (e.data.id !== id) return; worker.removeEventListener('message', on); if (e.data.ok) res(e.data); else rej(new Error(e.data.message)); };
    worker.addEventListener('message', on); worker.postMessage({ ...msg, id }, transfer || []); });
  const rebake = () => {
    if (baking) return baking;
    const l = lightAt(clockNow()), t = travelOf(l);
    if (!sunLit(l)) { lastBake = performance.now(); return Promise.resolve(false); }   // night: no sun bake
    if (!worker) { worker = new Worker(new URL('../themes/solar_bake.js', import.meta.url)); worker.addEventListener('error', (e) => console.error(`the car park's bake worker failed: ${e.message}`));
      workerReady = ask({ kind: 'init', F }); ctx.cleanup(() => worker.terminate()); }
    baking = workerReady.then(() => ask({ kind: 'sun', travel: { x: t.x, y: t.y, z: t.z } })).then((r) => new Promise((done) => {
      fade = { start: performance.now(), step: 0, vis0: visTex.image.data.slice(), pl0: plTex.image.data.slice(), vis1: r.visU8, pl1: r.plU8, bay0: bayV.slice(), bay1: r.bayV, dir0: travel.clone(), dir1: t, done }; }))
      .catch((e) => { console.error(`the car park's re-bake failed: ${e && e.message}`); return false; })
      .finally(() => { baking = null; lastBake = performance.now(); });
    return baking;
  };
  const blend = (dst, a, b, u) => { for (let k = 0; k < dst.length; k++) dst[k] = a[k] + (b[k] - a[k]) * u + 0.5; };   // into a Uint8Array, rounded
  const keep = () => {
    const now = performance.now();
    if (fade) {
      const u = Math.min(1, (now - fade.start) / (FADE_S * 1000)), k = Math.floor(u * FADE_STEPS);
      travel = fade.dir0.clone().lerp(fade.dir1, u).normalize(); applyDir(travel); bayV = fade.bay0.map((v, i) => v + (fade.bay1[i] - v) * u);
      if (k > fade.step || u >= 1) { fade.step = k; blend(visTex.image.data, fade.vis0, fade.vis1, k / FADE_STEPS); blend(plTex.image.data, fade.pl0, fade.pl1, k / FADE_STEPS); visTex.needsUpdate = plTex.needsUpdate = true; }
      if (u >= 1) { const d = fade.done; fade = null; d(true); }
    }
    if (now - lastSky > 60000) { lastSky = now; const was = sunLit(sky); sky = lightAt(clockNow()); applySky(sky); if (!was && sunLit(sky) && !clockOver && !sunOver) rebake(); }   // sunrise: its maps at once
    if (!clockOver && !sunOver && !baking && now - lastBake > REBAKE_MS) rebake();
  };
  const skyInfo = () => ({ clock: clockNow().toString(), elev: +sky.elev.toFixed(2), az: +sky.az.toFixed(2), day: +sky.day.toFixed(3), sunUp: +sky.sunUp.toFixed(3),
    moonAge: +sky.moon.age.toFixed(3), moonIllum: +sky.moon.illum.toFixed(3), moonElev: +sky.moon.elev.toFixed(2), ev: sunOver ? 0 : +(NIGHT_EV * (1 - sky.day)).toFixed(2), baked: sunLit(sky) ? 'sun' : 'dark' });
  const setClock = (d) => {   // the debug override: a date (or its text) for the clock, null for the PC's own; the maps made at once on the page, as at the open
    if (d === null || d === undefined) clockOver = null;
    else { const x = d instanceof Date ? d : new Date(d); if (!Number.isFinite(x.getTime())) throw new Error(`W.solar.clock: not a date (${d})`); clockOver = x; }
    if (fade) { const f = fade; fade = null; f.done(false); }
    sky = lightAt(clockNow()); travel = travelOf(sky);
    const r = sunLit(sky) ? BAKE.bakeSun(F, BAKE.sunOf(travel), aod) : BAKE.bakeDark(F, aod);
    visTex.image.data.set(r.visU8); plTex.image.data.set(r.plU8); visTex.needsUpdate = plTex.needsUpdate = true; bayV = r.bayV.slice();
    applyDir(travel); applySky(sky); lastSky = lastBake = performance.now(); return skyInfo(); };
  const sunTo = (t) => { sunOver = t ? new THREE.Vector3(t[0], t[1], t[2]).normalize() : null; return setClock(clockOver); };
  const digest = () => { let h = 2166136261 >>> 0; for (const a of [visTex.image.data, plTex.image.data]) for (let k = 0; k < a.length; k++) h = Math.imul(h ^ a[k], 16777619) >>> 0;   // FNV-1a over the maps shown (the parity check)
      return { maps: h.toString(16), bayV: bayV.map((v) => +v.toFixed(4)), fading: !!fade, baking: !!baking }; };
  const baked = () => ({ half: +F.HALF.toFixed(2), well: +F.WELL.toFixed(2), bayR: F.bays.map(([x, z]) => +Math.hypot(x, z).toFixed(2)), visN: F.VIS_N, plW: F.PL_W, bounceN: F.BN, bounceR: F.BR, helixR: +(F.HR * 0.8).toFixed(2) });   // bake: what the bakes were sized to (the room's own)
  return { toSun, sunCol, uAmb, uFill, uDay, uSunUp, sunVis, air, openAt, skyLight, bounce, aoAt, facing, lightOf, haze, shade, mapUV, visTex,
    start, backdrop, keep, clock: setClock, sunTo, rebake, info: skyInfo, digest, baked, bayVis: () => bayV.map((v) => +v.toFixed(2)),
    apply: () => applySky(sky),
    follow: (d) => { desert = d; },   // the desert, told the sun with every applySky from now on
    desertSun: () => (sunOver ? sunOver.clone().negate() : new THREE.Vector3(...sky.toSun)),
    carLight: (i) => { sun.intensity = SUN_CAR * uSunUp.value * (0.25 + 0.75 * (bayV[i] || 0)); } };
}
