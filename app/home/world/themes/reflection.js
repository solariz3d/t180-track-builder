// app/home/world/themes/reflection.js (L361 A, the port; the chair's order 21:29:49Z): THE REFLECTION POINT, a world of <t180-world> (world.js, the
// core), chosen in Settings > The hub > World. His ruling (the hub's brief, :369): "the hub world IS the Reflection Point"; his pick of
// the three MIRROR variants, 07:24: "i think C is the best?". Carried from B's bench (lighthouse exo_memory/carry/mirror_c_2026-12-12/: reflection.js,
// mirror.js, core.js, rp.html) and written against the core's interface (og.js's header) by the plan's method (plan_hub_themes_2026-12-12.md
// section 5, packet 3: the theme's own files, and the core edited by one hook only: `wear`, below).
//
// His words (the brief :398, 02:51): "a void of light and wispy elegant silky flowing streaks and abstract shapes of an infinite realm, the racing
// ether, the seat of the racing gods beyond time". So the void is LIGHT. Three things are the same at every car:
//   1. THE FLOOR: one mirror of light at y = 0 with one ripple. It is not a reflector pass: what stands under the floor is drawn mirrored (the sky
//      folded at the horizon and rippled, the car as a mirrored twin), and the floor is one blended plane over it: out = under x reflectance + its own.
//   2. THE GOLD AT DEPTH: one gold sun under the mirror, ahead of the camera and below the horizon: a mouth of rings drawing slowly inward.
//   3. ONE KEY FROM ABOVE: the light at the zenith (in the sky and on the paint), one live area light on the car that matches it.
// Three faint depth cues (L361 depth, each its own switch: CUE_FLOOR, CUE_FORMS, CUE_MOTES) give the void a frame of reference without filling it.
// Every car stands in MIRROR (variant C, themes/mirror.js): the walls of glass round it, the place streaming past, the car's past standing behind it.
// The cars stand round one closed line 190 m apart, each looking outward; choosing a car FLIES the camera to it, skimming the water through a
// white-out, the car leaving going down into the water and the car reached rising out of it.
//
// WHAT THE BENCH HAD THAT THIS DOES NOT (each off in C, or a picture switch): the other two pieces (MONUMENT and FRACTAL, parked) and their sky; the
// smoke ribbons (hidden in C while the car travels); SMAA (not vendored in the hub: three's SMAANode is a new file, his call) and bloom (off in C).
//
// THE HOOK (the one change to the core): world.js calls `wear(sl, group)` whenever a car's materials are set (its wear, and the rest stream's
// placement). This world gives each of the car's materials its own copy lit by the key and the gold (the core's light rule is og's), its twin under
// the water, and MIRROR's trail and turning wheels. Those copies are compiled in warm() after the rest of the cars are in, so a flight to a car does
// not build its pipelines in its frame.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { RectAreaLightTexturesLib } from '../../../vendor/three/addons/lights/RectAreaLightTexturesLib.js';
import { CAM_LOCAL, TARGET_LOCAL } from '../ringlayout.js';
import { mirrorPiece } from './mirror.js';
import { turbinePiece } from './turbine.js';   // L361 O: the turbine FX

export const FOV = 30;            // deg, at rest (the hub's own camera on a car: ringlayout.js CAM_LOCAL, TARGET_LOCAL)
export const SEP = 190;           // m between neighbouring cars
export const FLOOR_R = 6000;      // m, the water's radius
export const lens = { fov: FOV, near: 0.1, far: 12000 };

// this world has no looks of its own (the page's data-theme is og's): one light
export async function load() { return {}; }

export async function build({ renderer, scene, camera, N, slot, slots, chosen, timed, cleanup, disposed, W, readCoords }) {
  const { Fn, If, uniform, vec2, vec3, vec4, float, positionWorldDirection, positionWorld, positionLocal, cameraPosition, modelWorldMatrix, modelWorldMatrixInverse,
    normalize, reflect, dot, length, exp, pow, sin, cos, log, abs, smoothstep, mix, mx_noise_float, screenUV, lights, pmremTexture, normalWorld, instancedDynamicBufferAttribute, select } = TSL;
  THREE.RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init());   // (og does the same for its own area lights)
  const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

  // ---- the frame of a car: the hub's own camera on it, so the Drive panels sit as they do ----
  const VIEW = (() => { const l = Math.hypot(CAM_LOCAL[0], CAM_LOCAL[2]); return [-CAM_LOCAL[0] / l, -CAM_LOCAL[2] / l]; })();   // camera -> car, on the floor
  const lapR = N <= 1 ? 0 : SEP / (2 * Math.sin(Math.PI / Math.max(2, N)));
  const A_VIEW = Math.atan2(VIEW[1], VIEW[0]);
  // THE LAP: the cars stand round one closed line, each turned so its camera looks OUTWARD (its gold and its far walls lie away from the others)
  const frameOf = (i) => { const phi = (2 * Math.PI * i) / Math.max(1, N) + Math.PI / 2; return { x: lapR * Math.cos(phi), z: lapR * Math.sin(phi), rotY: A_VIEW - phi }; };
  const toWorld = (f, p) => { const c = Math.cos(f.rotY), s = Math.sin(f.rotY); return [f.x + p[0] * c + p[2] * s, p[1], f.z - p[0] * s + p[2] * c]; };
  const frames = Array.from({ length: N }, (_, i) => frameOf(i));

  // ---- the constants ----
  const HZ_IN = 0.004, HZ_OUT = 0.06;                                // no horizon: the floor is all sky below this grazing slope, all its own above that
  const FLOOR_PATINA = 0.22;                                          // CUE_FLOOR: how much a patch darkens the mirror at its deepest
  // L361 depth, his 18:19 ("the water texture on the ground is static and does not move, while the car supposedly is supposed to be traversing it"):
  // the swell was already carried by the travel (uFlow), but at 0.022 it lay under the car's own ring (0.055, reaching 16 m), which stands still
  // round the car, so the water read as static. The swell now leads (0.05, ~5 m across) and the ring is the car's own, smaller and nearer
  const RK = 2.4, RW = 1.3, RA = 0.03, RFALL = 9, AMB = 0.05, AMB_K = 0.2;   // the ripple: rad/m, rad/s, slope at the car, its reach (m), the swell, its rad/m
  // THE WAKE (his 18:41: "there is still no frame of reference, imagine if the t-180 made water physics over the water as it drove"): from the car's
  // own path (its record, rec.trail) the floor carries a Kelvin wake, the V of feathered crests spreading behind at 19.5 deg each side, and a
  // ripple off each tyre (L361 ripples, below). Both are fixed in the water where the car passed, so they stream away behind as the floor moves
  const WAKE = true, WAKE_AGES = [0, 0.12, 0.3, 0.55, 0.85, 1.2, 1.65, 2.2, 2.9, 3.8, 4.9, 6.2, 7.8, 9.6];   // his 00:41: "rendered at slightly further"   // s back along the path: the polyline's points
  const WAKE_A = 0.12, WAKE_K = 2.6, WAKE_FADE = 150, KEL = 19.47 * Math.PI / 180;   // crest slope; rad/m across the crests; m it fades over; the Kelvin half-angle
  const WAKE_LIT = 0.6, WAKE_DIM = 0.6;                                // the shade: a crest lightens, a trough darkens
  // L361 ripples (his 02:53: "the tires floating on top of the water, causing like a little ripple too"; his 02:55: "the water from dreamride ... with how
  // the bass ripples over the water there"): Dreamride's water (dreamride/world/src/water.h, shaders/world.hlsl FloorNormal): its capillary-gravity
  // dispersion (w^2 = g k + (sigma/rho) k^3) at its scale (the wavelength drawn RIP_SCALE times its true one, time slowed RIP_SLOW times and held under
  // RIP_MAX_HZ), its packet (a front at the group velocity, crests at the phase speed, a Gaussian about three crests wide, an e-fold in time, the
  // 1/sqrt(r) of a spreading ring) for the spray's landings, and its pixel fade (a wave under a few pixels fades instead of shimmering)
  const RIP_LAMBDA = 0.5, RIP_SCALE = 90, RIP_SLOW = 4, RIP_MAX_HZ = 10;   // m drawn; water.h bassWaveScale (the void theme's), kBassTimeScale, kBassMaxVisualHz
  const RIP_W = 1.4, RIP_LIT = 0.25;                                     // the packet's width in wavelengths (about three crests); crest shade
  // L361 nested (his 03:37: "but see there is the wake of the car, but then the wheels mini wake in wake lol"): each tyre is its own small moving
  // source, so each lays its own Kelvin V, at the car's angle (Kelvin's 19.5 deg holds at any size and speed), finer and shorter, nested in the car's
  const TW_K = 7.5, TW_A = 0.10, TW_FADE = 9, TW_REACH = 24, TW_APEX = 0.15, TW_LIT = 0.6;    // rad/m across its crests; slope; m it fades over; m drawn; its apex's half-width (a tyre's); crest shade
  const TW_LAMBDA = 2 * Math.PI / TW_K;
  // THE WATER (his 03:36: "we can go ham with the water making it look sick"): the whole floor carries travelling waves, each a train on Dreamride's
  // dispersion at its scale, carried past by the travel (uFlow) as the swell is, each faded where it is under a few pixels. [drawn m, deg, slope]
  const WAVES = [[3.2, 0, 0.022], [2.1, 47, 0.018], [1.45, -38, 0.016], [0.95, 81, 0.013], [0.66, -70, 0.011], [0.45, 24, 0.009]];
  const RIP_SLIDE = 1.2;                                                 // a rear tyre's extra in a slide, by the sine of the slide's angle
  // L361 water (his 04:28: "the water almost looks alright, but its not high enough resolution and the dark sides of the wave look almost too solid
  // black or something like metalicky in a way idk"). The pixel the fades read is now the drawing buffer's own (uPx, each frame: the camera's fov
  // over the buffer's rows; it was fixed at 1080 rows, so at his 1333 every wave faded a fifth early), and a wave is kept down to FADE_PX[1] pixels a
  // wavelength (it was 6). The trains are trochoidal, a sharp crest and a broad trough, as wind water is (CREST_Q; the slope keeps its peak). The
  // slope the reflection sees is capped softly at SLOPE_CAP, so no face turns to the horizon. A trough no longer takes the mirror to black (the
  // shade multiplied both the reflectance and the water's own light, and four tyre V's together took it past zero): it shows the water's deeper body
  // (DEEP) in place of a share of the mirror, at most TROUGH_MAX. The Fresnel is Schlick's fifth power (it was the third), over the mirror's own 0.56
  // Pass 2 (the chair, 10:41Z: the V went quiet, and quiet is the "toned down" he vetoed at 18:58): the V reads by colour and light, not black. The
  // deeper body is darker and bluer and takes more of a trough (TROUGH_MAX); a face tilted toward the eye catches the overhead key (CREST_LIT, the
  // reflected ray's rise toward the zenith over flat water's, so flat water gains nothing); the trochoid crest is sharper (CREST_Q)
  const FADE_PX = [1.5, 4.0], CREST_Q = 2.4, SLOPE_CAP = 0.28, TROUGH_MAX = 0.70, DEEP = [0.10, 0.27, 0.56], CREST_LIT = 1.3;
  const TROUGH_K = 6.0, OWN_DEEP = 0.75;   // pass 2: a trough's depth to its share (it was 2), and the share of the water's own light (the gold) a trough gives to the deep blue
  // L361 chop (his 05:18: "the wakes troughs look too smooth"): the trochoid's troughs are broad and the trough's blue a smooth gradient, where real water
  // carries fine chop on the long waves. Inside the V, most in its troughs and most where the tyre V's cross, short crossing trains ride the wake (each
  // on Dreamride's dispersion, carried by the travel as the trains are, faded under FADE_PX), broken into patches by a slow noise, so a trough
  // breaks the reflection into small facets. Their slope adds to the wake's; their height shades the trough a little either way. [drawn m, deg]
  const CHOP = [[0.88, 63], [0.62, -29], [0.43, 12], [0.31, -75], [0.22, 40]], CHOP_A = 0.06, CHOP_LIT = 0.16, CHOP_IN = 0.6, CHOP_X = 1.0;   // slope each; shade; inside the V; where tyre V's cross
  const CREST_N = (() => { const q = CREST_Q, sn = (Math.sqrt(1 + 4 * q * q) - 1) / (2 * q); return 1 / (Math.sqrt(1 - sn * sn) * Math.exp(q * (sn - 1))); })();   // the trochoid's slope peak, to 1
  const ripOf = (lam) => { const g = 9.81, sr = 0.0728 / 1000, k = 2 * Math.PI * RIP_SCALE / lam, w2 = g * k + sr * k ** 3, w = Math.sqrt(w2);   // true scale
    const nu = Math.min(w / (2 * Math.PI) / RIP_SLOW, RIP_MAX_HZ), gop = k * (g + 3 * sr * k * k) / (2 * w2);   // drawn Hz; group over phase velocity
    return { k: 2 * Math.PI / lam, vp: lam * nu, cg: lam * nu * gop, w: RIP_W * lam }; };   // drawn: rad/m; the crests' and the front's m/s; the packet's m
  const RIP = ripOf(RIP_LAMBDA);
  // L361 sea (his 07:02: "the wave mechanics the dark troughs look too neatly in rows"): six fixed plane trains, and one wavenumber in the V, laid
  // their troughs in straight rows. Each train's phase is now warped by the swell's own slow noise (already there, carried by the travel), a different
  // mix of it per train, so its crests bend: its direction spreads and its wavelength and phase vary along the crest (SEA_WARP, m of displacement at
  // the noise's full swing). Its height is patched by a second slow noise (SEA_K, rad/m), again a different mix per train, SEA_AMP each way about
  // 1, so the mean is kept. The wake's divergent crests and its transverse rows take the same, from a noise fixed in the water (WAKE_NK): their
  // phase warped (WAKE_WARP, rad) and their height patched (WAKE_PATCH each way about 1, so the V keeps its strength). No shade or cap changes
  const SEA_WARP = 1.3, SEA_AMP = 0.8, SEA_K = 0.25, WAKE_NK = 0.3, WAKE_WARP = 3.0, WAKE_PATCH = 0.6;
  const WAVE_T = WAVES.map(([lam, deg, a]) => { const k = 2 * Math.PI / lam, r = deg * Math.PI / 180; return { lam, kx: k * Math.cos(r), kz: k * Math.sin(r), dx: Math.cos(r), dz: Math.sin(r), w: k * ripOf(lam).vp, a }; });   // the trains: rad/m, their direction, rad/s
  const SEA_T = WAVE_T.map((t, i) => { const a = 1.1 + 2.4 * i, b = 0.4 + 1.9 * i; const k = 2 * Math.PI / t.lam; return { wc: k * SEA_WARP * Math.cos(a), ws: k * SEA_WARP * Math.sin(a), ax: Math.cos(b), ay: Math.sin(b) }; });   // L361 sea: rad per unit noise; the patch mix
  // L361 still (his 06:41: "B and yes far water still???"): the far range (mirror.js MOUNTAINS) is mirrored by the background, but just under the
  // horizon the ripples bend the reflected ray by about twice their slope, a few degrees, as tall as the peaks, so the range read only as a band (A,
  // handback p-l361-ray-A §7). In the background's mirror only, the water's own ripples (the ring, the swell, the trains) are calmed toward the
  // horizon: STILL_AT of them at it, all of them again by STILL_DEG below it. The wake, its chop and the tyre V's keep every ripple, and the floor
  // plane and the mirrored car are untouched
  const STILL_AT = 0.15, STILL_DEG = 7;
  const CHOP_T = CHOP.map(([lam, deg], i) => { const k = 2 * Math.PI / lam, r = deg * Math.PI / 180; return { lam, kx: k * Math.cos(r), kz: k * Math.sin(r), dx: Math.cos(r), dz: Math.sin(r), w: k * ripOf(lam).vp, o: 1.3 + 2.1 * i }; });
  // L361 spray (his 03:24, "replace the smoke, for tire wakes"): where a drop of the tyre spray lands (smoke.js, the car's m.splash) the water rings, Dreamride's
  // kick ring out from that point, finer than the tyre's line (a splash reads smaller than the wake) and quicker to die; SPL_N rings at most
  const SPL_LAMBDA = 0.3, SPL_A = 0.04, SPL_DECAY = 0.35, SPL_N = 24, SPL = ripOf(SPL_LAMBDA);
  const CUSP = 35.26 * Math.PI / 180, TRANS = 0.45;                     // the crests' angle to the path at the arms; the transverse crests' share, inside the V
  const GOLD = [1.0, 0.66, 0.16], GOLD_AHEAD = 420, GOLD_SIDE = -95, GOLD_DEPTH = 34, GOLD_SH = 62, GOLD_SV = 30;   // the gold sun: hue, m beyond the car, m aside, m under, its half-sizes
  const KEY = [1.0, 0.975, 0.93];
  // L361 depth (his 18:01: "its hard to tell the car is turning in a void with no frame of reference ... there should be sublt environmental elements
  // that give depth"): three cues, each its own switch, all fainter than the car (the hub's research, reflection_point_hub_2026-12-12.md :141, :201, :295)
  //   CUE_FLOOR: a faint patina in the mirror floor that streams past with the travel, so speed and direction read on the water
  //   CUE_FORMS: a few colossal mirror slabs far out in the fog, standing still in the world, so the travel and the turn show as parallax
  //   CUE_MOTES: sparse dim points of light at many depths drifting past, doubled in the mirror
  // his 18:15: "depth in the air, smoke, particles YES 3": the motes are on; the floor and the forms stay built and off unless he asks
  const CUE_FLOOR = false, CUE_FORMS = false, CUE_MOTES = true;
  const VX = VIEW[0], VZ = VIEW[1], SX = -VZ, SZ = VX;                 // car-local: the view's line, and the line across it
  const along = (a, s, y) => [VX * a + SX * s, y, VZ * a + SZ * s];

  // ---- the uniforms (the flight moves them; at rest they are one car's) ----
  const uT = uniform(0), uCar = uniform(new THREE.Vector3()), uGold = uniform(new THREE.Vector3()), uPulse = uniform(-100), uPulseAmp = uniform(0);
  const uFlash = uniform(0), uShadow = uniform(new THREE.Vector4(1, 2.8, 0, 1)), uMW = uniform(1), uFlow = uniform(new THREE.Vector2());
  const cGold = vec3(...GOLD);
  const uPx = uniform((FOV * Math.PI / 180) / 1080), PXV = new THREE.Vector2();   // L361 water: a pixel's angle (place() sets it from the buffer's rows)

  // ---- the wake: the path as a polyline (points relative to the car, on the floor; s, the metres back along it), the nearest segment found for
  // each floor point, and from it the Kelvin crests and the wheel lines ----
  const NW = WAKE_AGES.length, uWP = WAKE_AGES.map(() => uniform(new THREE.Vector2())), uWS = WAKE_AGES.map((a, k) => uniform(k * 0.001));
  const uWake = uniform(0), uV = uniform(35);
  const uWB = WAKE_AGES.map(() => uniform(new THREE.Vector2(1, 0))), uRW = [0, 1, 2, 3].map(() => uniform(new THREE.Vector3()));
  const uSP = Array.from({ length: SPL_N }, () => uniform(new THREE.Vector4())), uSPR = uniform(0);   // L361 spray: each ring x, z (from the car), age, strength; the reach of all   // L361 ripples: at each point the
  // slide's angle (cos, sin: the heading off the path); each tyre where it sits (x across, z along, from the turn's centre) and whether it is a rear
  const tanK = Math.tan(KEL), cosC = Math.cos(CUSP), sinC = Math.sin(CUSP);
  const wakeAt = Fn(([p]) => {
    const out = vec3(0, 0, 0).toVar();
    const rel = p.sub(uCar.xz);
    If(uWake.greaterThan(0.001).and(length(rel).lessThan(uWS[NW - 1].add(30))), () => {
      const best = float(1e9).toVar(), bs = float(0).toVar(), bd = float(0).toVar(), bT = vec2(0, 1).toVar(), bB = vec2(1, 0).toVar(), bt = float(0).toVar();
      for (let j = 0; j < NW - 1; j++) {
        const a = uWP[j], b = uWP[j + 1], ab = b.sub(a), L2 = dot(ab, ab).max(1e-4), t = dot(rel.sub(a), ab).div(L2).clamp(0, 1), e = rel.sub(a.add(ab.mul(t))), d2 = dot(e, e);
        If(d2.lessThan(best), () => { const T = a.sub(b).div(L2.sqrt()); best.assign(d2); bs.assign(mix(uWS[j], uWS[j + 1], t)); bT.assign(T); bd.assign(dot(e, vec2(T.y.negate(), T.x)));
          bB.assign(mix(uWB[j], uWB[j + 1], t)); bt.assign(mix(float(WAKE_AGES[j]), float(WAKE_AGES[j + 1]), t)); });
      }
      const s = bs, ad = abs(bd), sg = bd.sign(), N = vec2(bT.y.negate(), bT.x).mul(sg);
      // the V: crests parallel to its arms, strongest near them, calm along its middle, gone with the metres behind
      const u = ad.div(s.mul(tanK).add(0.6)), age = exp(s.div(-WAKE_FADE)).mul(uWake);
      const env = smoothstep(0.3, 0.95, u).mul(float(1).sub(smoothstep(1.0, 1.3, u))).mul(smoothstep(0.5, 4.0, s)).mul(age);
      // the divergent crests make the cusp angle with the path, so each arm reads as a row of short feathers; the transverse ones lie across it
      const qn = p.add(uFlow).mul(WAKE_NK), tn = uT.mul(0.04), wn = vec2(mx_noise_float(vec3(qn, tn)), mx_noise_float(vec3(qn.add(23.9), tn.add(4.2))));   // L361 sea
      const ph = ad.mul(cosC).sub(s.mul(sinC)).mul(WAKE_K).add(wn.x.mul(WAKE_WARP)), dv = sin(ph).mul(env).mul(wn.y.mul(WAKE_PATCH).add(1));
      const inV = float(1).sub(smoothstep(0.55, 1.0, u)).mul(smoothstep(1.0, 6.0, s)).mul(age), tr = sin(s.mul(WAKE_K * 0.8).add(wn.y.mul(WAKE_WARP))).mul(inV).mul(TRANS).mul(wn.x.mul(WAKE_PATCH).add(1));
      const crest = dv.add(tr);
      out.addAssign(vec3(N.mul(cosC).sub(bT.mul(sinC)).mul(dv).add(bT.mul(tr).negate()).mul(WAKE_A), crest.mul(select(crest.greaterThan(0), float(WAKE_LIT), float(WAKE_DIM)))));
      // the tyre wakes (L361 nested): each tyre's line is the path offset by where its wheel sits, turned by the slide's angle there (in a slide the rears
      // swing out, so their V's fan wider than the fronts'); along it, the tyre's own V, its apex at the tyre. The slopes add, so where a small V
      // crosses the big one they interfere
      const R = vec2(bT.y, bT.x.negate()), latR = bd.negate(), cb = bB.x, sb = bB.y, T0 = uWP[0].sub(uWP[1]);
      const ahead = select(bs.lessThan(0.01), dot(rel.sub(uWP[0]), T0.div(length(T0).max(1e-3))).max(0), float(0));   // ahead of the turn's centre
      const dc = length(cameraPosition.sub(vec3(p.x, 0, p.y))), fp = dc.mul(uPx).div(abs(cameraPosition.y).div(dc).max(0.05));   // a pixel's length
      const fine = smoothstep(FADE_PX[0], FADE_PX[1], float(TW_LAMBDA).div(fp.max(1e-4))).mul(uWake);
      // the budget (his 03:06, and the water's 1.2 ms): only near the tyres' V's
      const tp = float(0).toVar();   // L361 chop: the tyre V's presence summed (over 1 where two cross)
      If(fine.greaterThan(0.001).and(bs.lessThan(TW_REACH + 2)).and(ad.lessThan(bs.mul(tanK).add(4))), () => {
        const ts = vec2(0, 0).toVar(), th = float(0).toVar();
        for (let q = 0; q < 4; q++) {
          const w = uRW[q], L = w.x.mul(cb).add(w.y.mul(sb)), A = w.y.mul(cb).sub(w.x.mul(sb)), dq = latR.sub(L), aq = abs(dq), sq = bs.add(A).sub(ahead), sp = sq.max(0);
          const uq = aq.div(sp.mul(tanK).add(TW_APEX)), lift = float(1).add(w.z.mul(abs(sb)).mul(RIP_SLIDE)), gone = exp(sp.div(-TW_FADE)).mul(lift);
          const env = smoothstep(0.3, 0.95, uq).mul(float(1).sub(smoothstep(1.0, 1.3, uq))).mul(smoothstep(0.0, 0.6, sq)).mul(gone);
          const ph = aq.mul(cosC).sub(sq.mul(sinC)).mul(TW_K), dv = sin(ph).mul(env);
          const inV = float(1).sub(smoothstep(0.55, 1.0, uq)).mul(smoothstep(0.3, 2.0, sq)).mul(gone), tr = sin(sq.mul(TW_K * 0.8)).mul(inV).mul(TRANS);
          ts.addAssign(R.mul(dq.sign()).mul(cosC).sub(bT.mul(sinC)).mul(dv).sub(bT.mul(tr))); th.addAssign(dv.add(tr)); tp.addAssign(env.add(inV));
        }
        out.addAssign(vec3(ts.mul(TW_A).mul(fine), th.mul(TW_LIT).mul(fine)));
      });
      // L361 chop: inside the big V (more in its troughs) and where tyre V's cross; patches by a slow noise carried with the water
      const tro = float(1).sub(smoothstep(-0.6, 0.0, crest)), inBig = float(1).sub(smoothstep(0.85, 1.25, u)).mul(smoothstep(0.5, 3.0, s)).mul(age);
      const cenv = inBig.mul(CHOP_IN).mul(tro.mul(0.45).add(0.55)).add(smoothstep(0.8, 1.8, tp).mul(CHOP_X).mul(uWake));
      If(cenv.greaterThan(0.002), () => {
        const qc = p.add(uFlow), patch = smoothstep(-0.25, 0.35, mx_noise_float(vec3(qc.mul(0.7), uT.mul(0.15)))).mul(0.65).add(0.35), cs = vec2(0, 0).toVar(), ch = float(0).toVar();
        for (const t of CHOP_T) { const ph = qc.x.mul(t.kx).add(qc.y.mul(t.kz)).sub(uT.mul(t.w)).add(t.o), f = smoothstep(FADE_PX[0], FADE_PX[1], float(t.lam).div(fp.max(1e-4)));
          cs.addAssign(vec2(t.dx, t.dz).mul(cos(ph).mul(f))); ch.addAssign(sin(ph).mul(f)); }
        const ca = cenv.mul(patch);
        out.addAssign(vec3(cs.mul(ca).mul(CHOP_A), ch.mul(ca).mul(CHOP_LIT)));
      });
      // L361 spray: the landings' rings (the budget: only within the farthest ring's reach, and each ring only within its own)
      const fineS = smoothstep(FADE_PX[0], FADE_PX[1], float(SPL_LAMBDA).div(fp.max(1e-4))).mul(uWake);
      If(fineS.greaterThan(0.001).and(length(rel).lessThan(uSPR)), () => {
        const ss = vec2(0, 0).toVar(), sh = float(0).toVar();
        for (let i = 0; i < SPL_N; i++) {
          const c = uSP[i], d = rel.sub(c.xy), r = length(d), ta = c.z;
          If(c.w.greaterThan(0).and(r.lessThan(ta.mul(SPL.cg).add(SPL.w * 3))), () => {
            const sp = r.sub(ta.mul(SPL.cg)), ph = r.sub(ta.mul(SPL.vp)).mul(SPL.k);
            const env = exp(ta.div(-SPL_DECAY)).mul(exp(sp.mul(sp).div(-(SPL.w * SPL.w)))).mul(r.div(SPL_LAMBDA).add(1).inverseSqrt()).mul(c.w);
            ss.addAssign(d.div(r.max(1e-3)).mul(cos(ph).mul(env))); sh.addAssign(sin(ph).mul(env));
          });
        }
        out.addAssign(vec3(ss.mul(SPL_A).mul(fineS), sh.mul(RIP_LIT).mul(fineS)));
      });
    });
    return out;
  });
  const wakeLast = { n: 0 };
  // each frame: the car shown's path, from its record ([t, angle, x, z, travel] in its slot's frame), turned to the floor's frame as uFlow is
  function wakeTick(i, sl, rec) {
    const h = rec && rec.trail; if (!WAKE || !h || h.length < 2) { uWake.value = 0; return; }
    const now = rec.trailT, last = h[h.length - 1], c = Math.cos(sl.sg.rotation.y), sn = Math.sin(sl.sg.rotation.y);
    const e0 = h[0], e1 = h[1], vdt = Math.max(1e-3, e1[0] - e0[0]), vx = (e1[2] - e0[2]) / vdt, vz = (e1[3] - e0[3]) / vdt;
    const m = rec.mir, fw = m ? m.fwd : 1, slide = (e) => { const b = e[1] - (e[4] === null ? e[1] : e[4]); return [fw * Math.cos(b), fw * Math.sin(b)]; };   // L361 ripples: heading - course
    let px = 0, pz = 0, sum = 0;
    WAKE_AGES.forEach((ago, k) => {
      const t = now - ago; let x, z;
      if (t <= e0[0]) { x = e0[2] - vx * (e0[0] - t); z = e0[3] - vz * (e0[0] - t); const b = slide(e0); uWB[k].value.set(b[0], b[1]); }   // before the record began, it went on as it started
      else { let lo = 0, hi = h.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (h[mid][0] > t) hi = mid; else lo = mid; }
        const P = h[lo], Q = h[hi], f = Q[0] === P[0] ? 1 : Math.min(1, (t - P[0]) / (Q[0] - P[0])); x = P[2] + (Q[2] - P[2]) * f; z = P[3] + (Q[3] - P[3]) * f;
        const bp = slide(P), bq = slide(Q); uWB[k].value.set(bp[0] + (bq[0] - bp[0]) * f, bp[1] + (bq[1] - bp[1]) * f); }
      const dx = x - last[2], dz = z - last[3], wx = dx * c + dz * sn, wz = -dx * sn + dz * c;
      if (k > 0) sum += Math.hypot(wx - px, wz - pz); px = wx; pz = wz;
      uWP[k].value.set(wx, wz); uWS[k].value = sum + k * 0.001;
    });
    uWake.value = rec.pres.value; wakeLast.n = h.length;
    uV.value = Math.max(1, sum / WAKE_AGES[NW - 1]);   // the car's speed over the path drawn
    const hx = sl.half.value.x * 0.78, hz = sl.half.value.y * 0.62;   // a car with no corners read: its tyres at its box's
    for (let q = 0; q < 4; q++) { const w = m && m.rs && m.rs[q] ? m.rs[q] : [q % 2 ? -hx : hx, q < 2 ? hz * fw : -hz * fw]; uRW[q].value.set(w[0], w[1], w[1] * fw < 0 ? 1 : 0); }
    const sp = m && m.splash; let reach = 0;   // L361 spray: each landing's ring (smoke.js), in the water; the trail's last point is the car's travel (mirror.js advance)
    for (let i = 0; i < SPL_N; i++) { const r = sp && sp[i]; if (!r) { uSP[i].value.set(0, 0, 0, 0); continue; }
      const dx = r[0] - last[2], dz = r[1] - last[3], wx = dx * c + dz * sn, wz = -dx * sn + dz * c;
      uSP[i].value.set(wx, wz, r[2], r[3]); reach = Math.max(reach, Math.hypot(wx, wz) + SPL.cg * r[2] + SPL.w * 3); }
    uSPR.value = reach; wakeLast.rings = sp ? sp.length : 0;
  }

  // ---- the ripple's slope at a floor point (the one function the sky's mirror, the floor and the mirrored car all read) ----
  const slopeOf = Fn(([p, dist, w, calm]) => {
    const rel = p.sub(uCar.xz), r = length(rel).max(0.001), dirr = rel.div(r);
    const ring = cos(r.mul(RK).sub(uT.mul(RW))).mul(RA).mul(exp(r.div(-RFALL)));
    const pr = r.sub(uPulse), pulse = exp(pr.mul(pr).mul(-0.35)).mul(pr).mul(uPulseAmp);          // the arrival's ring going out
    const q = p.add(uFlow).mul(AMB_K), tt = uT.mul(0.11);                                           // the water streams past a travelling car
    const an = vec2(mx_noise_float(vec3(q, tt)), mx_noise_float(vec3(q.add(31.7), tt.add(9.1)))), amb = an.mul(AMB);   // L361 sea: an also warps the trains
    const fade = float(1).div(dist.mul(0.02).add(1));                                             // far ripples soften: grazing angles magnify them
    // THE WATER (L361): the travelling trains, each its slope where it is over a few pixels
    const fpx = dist.mul(uPx).div(abs(cameraPosition.y).div(dist.max(0.01)).max(0.05)), qw = p.add(uFlow), wav = vec2(0, 0).toVar();
    const sq = qw.mul(SEA_K), sn = vec2(mx_noise_float(vec3(sq.add(17.3), tt.mul(0.7))), mx_noise_float(vec3(sq.sub(41.1), tt.mul(0.7).add(5.3))));   // L361 sea: the height patches
    for (let i = 0; i < WAVE_T.length; i++) { const t = WAVE_T[i], m = SEA_T[i], ph = qw.x.mul(t.kx).add(qw.y.mul(t.kz)).sub(uT.mul(t.w)).add(t.kx * 1.7 + t.kz * 0.9).add(an.x.mul(m.wc)).add(an.y.mul(m.ws));
      const am = sn.x.mul(m.ax).add(sn.y.mul(m.ay)).mul(SEA_AMP).add(1).max(0.15);   // L361 sea
      wav.addAssign(vec2(t.dx, t.dz).mul(cos(ph).mul(exp(sin(ph).sub(1).mul(CREST_Q))).mul(t.a * CREST_N)).mul(am).mul(smoothstep(FADE_PX[0], FADE_PX[1], float(t.lam).div(fpx.max(1e-4))))); }
    const sl = dirr.mul(ring.add(pulse)).add(amb).add(wav).mul(calm).add(w).mul(fade);   // L361 still: calm < 1 only in the background's mirror
    return sl.div(float(1).add(dot(sl, sl).div(SLOPE_CAP * SLOPE_CAP)).sqrt());   // L361 water: the soft cap
  });
  const wakeOf = (p) => (WAKE ? wakeAt(p) : vec3(0, 0, 0));
  const slopeAt = (p, dist, calm) => slopeOf(p, dist, wakeOf(p).xy, calm);

  // ---- the floor: one blended plane. out = under x alpha + own. alpha is the mirror's reflectance; own is the gold and the water's faint body ----
  const floorMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  Object.assign(floorMat, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const floorOut = Fn(() => {
    const P = positionWorld, toCam = cameraPosition.sub(P), dist = length(toCam), V = toCam.div(dist);
    const wk = wakeOf(P.xz), s = slopeOf(P.xz, dist, wk.xy, float(1)), n = normalize(vec3(s.x.negate(), 1, s.y.negate()));
    const fres = pow(float(1).sub(dot(n, V).max(0)), 5), refl = mix(0.56, 1.0, fres);
    // the gold at depth: the eye's ray goes on under the mirror (bent by the ripple) and passes the gold sun
    const bent = normalize(V.negate().add(vec3(s.x, 0, s.y).mul(0.6))), toG = uGold.sub(P), alongG = dot(toG, bent).max(0), miss = toG.sub(bent.mul(alongG));
    const side = normalize(vec3(bent.z.negate(), 0, bent.x)), mh = dot(miss, side), mvv = miss.y;
    const m2 = mh.mul(mh).div(GOLD_SH * GOLD_SH).add(mvv.mul(mvv).div(GOLD_SV * GOLD_SV));
    // THE TUNNEL (the brief :413: "a little frightening"): the gold is a mouth; rings stand in it, closer toward its heart, drawing slowly inward
    const rr = m2.add(1e-4).sqrt(), rings = sin(log(rr.add(0.035)).mul(7.5).add(uT.mul(0.22))).mul(0.5).add(0.5);
    const gm = exp(m2.mul(-0.9)).mul(0.94).add(float(0.14).div(m2.mul(0.3).add(1))).mul(float(1).sub(fres.mul(0.5))).min(0.96);
    const walls = mix(vec3(0.50, 0.24, 0.03), cGold.mul(1.15), pow(rings, 1.5).mul(0.8).add(0.2));
    const goldCol = mix(walls, vec3(1.0, 0.95, 0.78).mul(1.7), exp(m2.mul(-10)));
    // the car's shade on the water (the key is overhead): a soft pool under it, in the car's own turn
    const rel = P.xz.sub(uCar.xz), ca = cos(uShadow.z), sa = sin(uShadow.z), lx = rel.x.mul(ca).sub(rel.y.mul(sa)), lz = rel.x.mul(sa).add(rel.y.mul(ca));
    const e = length(vec2(lx.div(uShadow.x), lz.div(uShadow.y))), sh = float(1).sub(smoothstep(0.35, 1.25, e)).mul(0.5).mul(uShadow.w);
    const body = vec3(0.62, 0.74, 0.92).mul(float(1).sub(refl)).mul(0.9);
    let keep = float(1).sub(sh);
    const wkF = wk.z.mul(float(1).sub(smoothstep(90, 340, dist)));   // the wake's shade, gone where its crests would alias
    const dk = float(1).sub(exp(wkF.min(0).mul(TROUGH_K))).mul(TROUGH_MAX);   // L361 water: a trough's share of the mirror given to the deeper body
    const lit = smoothstep(0.0, 0.22, reflect(V.negate(), n).y.sub(V.y)).mul(CREST_LIT).mul(keep).mul(float(1).sub(gm.mul(0.4)));   // pass 2: a face catching the key
    if (CUE_FLOOR) {   // a patina 4-5 m across, carried by the travel (uFlow, as the ambient swell is), gone by 90 m where it would alias
      const fq = P.xz.add(uFlow).mul(0.21), pat = mx_noise_float(vec3(fq, uT.mul(0.03)));
      keep = keep.mul(float(1).sub(smoothstep(-0.05, 0.5, pat).mul(FLOOR_PATINA).mul(float(1).sub(smoothstep(30, 90, dist)))));
    }
    // L361 depth, his 18:20 ("the orange horizon looks like a solid line, you shouldnnt be able to see a horizon at all"): the gold's wide tail
    // reached the rays just under the horizon toward the light ray, and the sky above has no gold, so the two met in a line. Grazing, the floor
    // is only the sky it mirrors: its own light goes and its reflectance goes to 1 (V.y is the camera's height over the distance)
    const far = float(1).sub(smoothstep(HZ_IN, HZ_OUT, V.y)), gmF = gm.mul(float(1).sub(far));
    return vec4(body.mul(float(1).sub(gmF)).add(goldCol.mul(gmF)).mul(float(1).sub(far)).mul(keep).mul(float(1).sub(dk.mul(OWN_DEEP))).add(vec3(...DEEP).mul(refl.mul(float(1).sub(gmF)).add(gmF.mul(OWN_DEEP)).mul(keep).mul(dk)).mul(float(1).sub(far))).add(vec3(0.97, 0.98, 1.0).mul(wkF.max(0).mul(1.4)).add(vec3(...KEY).mul(lit)).mul(float(1).sub(far))), mix(refl.mul(float(1).sub(gmF)).mul(keep).mul(float(1).sub(dk)), float(1), far));
  })();
  floorMat.colorNode = floorOut.rgb; floorMat.opacityNode = floorOut.a;
  const floorGeo = new THREE.CircleGeometry(FLOOR_R, 96).rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, floorMat); floor.renderOrder = 5; floor.frustumCulled = false; scene.add(floor);

  // ---- the mirrored world's wobble: what stands under the floor sways with the ripple, joined at the waterline ----
  const wobbleAt = Fn(([pl]) => {
    const wp = modelWorldMatrix.mul(vec4(pl, 1)).xyz, depth = wp.y.negate().max(0), r = length(wp.xz.sub(uCar.xz));
    const ph = r.mul(RK).sub(uT.mul(RW)), amp = smoothstep(0.0, 0.6, depth).mul(0.06);
    const ow = vec3(sin(ph.add(depth.mul(8))).mul(amp), 0, cos(ph.mul(0.8).add(depth.mul(6))).mul(amp));
    return pl.add(modelWorldMatrixInverse.mul(vec4(ow, 0)).xyz);
  });
  const wobble = wobbleAt(positionLocal);
  const ABOVE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), BELOW = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);

  // ---- MIRROR's surround (themes/mirror.js); one of its corridors runs to the gold sun ----
  // lit: the one light set below (the tyre smoke takes it, L361 smoke), read when a car is first worn, after it is made
  const GL = along(GOLD_AHEAD, GOLD_SIDE, 0), MIR = mirrorPiece({ THREE, TSL, uT, uFlash, VIEW, GOLD_LOCAL: [GL[0], GL[2]], wM: uMW, ABOVE, renderer, uFlow, lit: () => [LIT_UP, LIT_DN], wobbleAt, slopeAt });   // L361 near: the twin's sway and the floor's slope, for the trail's image in the water
  // the whole background: above the horizon MIRROR's folded sky; below it that sky mirrored in the rippled floor (the floor plane then weighs it)
  scene.backgroundNode = Fn(() => {
    const d = normalize(positionWorldDirection), dir = vec3(d).toVar();
    If(d.y.lessThan(0), () => {
      const tHit = cameraPosition.y.div(d.y.negate().max(1e-4)), P = cameraPosition.xz.add(d.xz.mul(tHit));
      const calm = mix(float(STILL_AT), float(1), smoothstep(0.0, Math.sin(STILL_DEG * Math.PI / 180), d.y.negate()));   // L361 still
      const s = slopeAt(P, tHit, calm), n = normalize(vec3(s.x.negate(), 1, s.y.negate())), r = reflect(d, n);
      dir.assign(normalize(vec3(r.x, abs(r.y).max(0.003), r.z)));
    });
    return MIR.sky(dir);
  })();

  // ---- L361 depth: the forms and the motes (CUE_FORMS, CUE_MOTES). Both stand still in the travelled world (uFlow) round the car shown, and each
  // has its twin under the water (the floor weighs it, as it does the car's) ----
  const cues = new THREE.Group(); scene.add(cues);
  const cueGeos = [], cueMats = [];
  const twinOf = (im) => { const g = new THREE.Group(); g.scale.y = -1; const tw = new THREE.InstancedMesh(im.geometry, im.material, im.count);
    tw.instanceMatrix = im.instanceMatrix; tw.frustumCulled = false; g.add(tw); cues.add(g); return tw; };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), YAX = new THREE.Vector3(0, 1, 0);
  let cueT = 0;
  // the forms: a slab of mirror (the sky behind it, a little darker) fogged into the sky behind it; vis fades a form out before it moves and in after
  const FORM_N = 5, FORM_FOG = 360, FORM_DIM = 0.72;                   // count; m, the fog's e-folding length; the mirror's darkening
  const forms = [], formVis = new THREE.InstancedBufferAttribute(new Float32Array(FORM_N), 1);
  let formIm = null, formTw = null;
  if (CUE_FORMS) {
    const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); cueGeos.push(g);
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); cueMats.push(m);
    const vis = instancedDynamicBufferAttribute(formVis);
    m.colorNode = Fn(() => {
      const toP = positionWorld.sub(cameraPosition), d = length(toP), Vd = toP.div(d), face = abs(dot(normalize(normalWorld), Vd));
      const bg = MIR.sky(normalize(vec3(Vd.x, abs(Vd.y).max(0.003), Vd.z)));   // one read of the sky: two, with a second octave in the floor, put the idle p95 at 7.0 ms
      return bg.mul(mix(float(1), float(FORM_DIM).add(float(1).sub(face).mul(0.12)), exp(d.div(-FORM_FOG)).mul(vis)));   // the sky behind it, darkened; its edges a little less
    })();
    formIm = new THREE.InstancedMesh(g, m, FORM_N); formIm.frustumCulled = false; cues.add(formIm); formTw = twinOf(formIm);
    // [distance m, bearing deg off the view, width, height, depth, yaw]: different distances, spread across the frame
    const seed = [[250, -19, 16, 190, 7, 0.3], [380, 13, 11, 240, 9, 1.1], [520, -7, 22, 280, 6, 2.0], [690, 23, 14, 210, 8, 0.7], [860, 3, 19, 300, 10, 1.6]];
    for (const [d, b, w, h, dp, yaw] of seed) forms.push({ d0: d, b0: b, w, h, dp, yaw, ax: null, az: 0, vis: 1, out: false });
  }
  // the motes: small warm points, added light, fading near the camera and at the edge of the box they wrap in
  // his 00:36 (12-13): "the particles are too big and too far and in between also dont like their color": smaller, nearer, closer together, cool white
  const MOTE_N = 600, MOTE_BOX = 60, MOTE_GAIN = 0.45, MOTE_COL = [0.82, 0.93, 1.0], MOTE_AHEAD = 12;
  const uMoteC = uniform(new THREE.Vector3());
  let moteIm = null, moteTw = null; const motes = [];
  if (CUE_MOTES) {
    const g = new THREE.IcosahedronGeometry(1, 1); cueGeos.push(g);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); cueMats.push(m);
    // L361 ray (A): with MIRROR's shaft, a mote on the gold's bearing catches its light (light scattered forward, toward the eye): warmer and brighter
    const inShaft = () => MIR.shaftOf(normalize(vec3(positionWorld.x.sub(cameraPosition.x), 0, positionWorld.z.sub(cameraPosition.z))));
    m.colorNode = MIR.shaftOf ? mix(vec3(...MOTE_COL), vec3(1.0, 0.85, 0.55), inShaft()) : vec3(...MOTE_COL);
    m.opacityNode = Fn(() => {
      const dc = length(positionWorld.sub(cameraPosition)), e = abs(positionWorld.xz.sub(uMoteC.xz)), edge = e.x.max(e.y);
      const lit = MIR.shaftOf ? inShaft().mul(2.5).add(1) : float(1);
      return smoothstep(2.0, 5.0, dc).mul(float(1).sub(smoothstep(MOTE_BOX * 0.36, MOTE_BOX * 0.49, edge))).mul(float(1).sub(smoothstep(0.0, 0.9, uFlash))).mul(MOTE_GAIN).mul(lit);
    })();
    moteIm = new THREE.InstancedMesh(g, m, MOTE_N); moteIm.frustumCulled = false; moteIm.renderOrder = 7; cues.add(moteIm);
    moteTw = twinOf(moteIm); moteTw.renderOrder = 3;
    let z = 0x2f6b9a1d; const rnd = () => { z ^= z << 13; z ^= z >>> 17; z ^= z << 5; return ((z >>> 0) % 100000) / 100000; };   // fixed, so every still is the same field
    for (let k = 0; k < MOTE_N; k++) { const y = 0.2 + 8 * rnd() ** 1.6;   // more of them low, over the water
      motes.push({ x: rnd() * MOTE_BOX, y, z: rnd() * MOTE_BOX, vx: (rnd() - 0.5) * 0.7, vz: (rnd() - 0.5) * 0.7, bob: rnd() * 6.28, r: 0.018 + 0.03 * rnd() }); }
  }
  const wrap = (v, T) => ((v % T) + T) % T - T / 2;
  // each frame, after MIR.tick has set uFlow for the car shown: dt 0 holds every cue where it is (reduced motion)
  function cueTick(dt, i) {
    if (!formIm && !moteIm) return;
    cueT += dt; const C = carAt(i), fx = uFlow.value.x, fz = uFlow.value.y;
    let vx = C.x - camera.position.x, vz = C.z - camera.position.z; const vl = Math.hypot(vx, vz) || 1; vx /= vl; vz /= vl;   // the view's line on the floor
    if (formIm) {
      const place = (f, d, bdeg) => { const b = bdeg * Math.PI / 180, c = Math.cos(b), s = Math.sin(b); f.ax = fx + (vx * c - vz * s) * d; f.az = fz + (vx * s + vz * c) * d; };
      forms.forEach((f, k) => {
        if (f.ax === null) place(f, f.d0, f.b0);
        let rx = f.ax - fx, rz = f.az - fz; const d = Math.hypot(rx, rz), bear = Math.acos(Math.max(-1, Math.min(1, (rx * vx + rz * vz) / (d || 1)))) * 180 / Math.PI;
        if (!f.out && (d < 150 || d > 1050 || bear > 50)) f.out = true;   // too near, too far, or out of the frame: fade, then stand again far ahead
        if (f.out) { f.vis = Math.max(0, f.vis - dt / 1.5);
          if (f.vis === 0 && dt > 0) { f.out = false; place(f, 480 + 420 * ((k * 0.618 + cueT * 0.37) % 1), ((k * 0.382 + cueT * 0.23) % 1) * 56 - 28); rx = f.ax - fx; rz = f.az - fz; } }
        else f.vis = Math.min(1, f.vis + dt / 4);
        formVis.array[k] = f.vis;
        Q.setFromAxisAngle(YAX, f.yaw); M.compose(P3.set(C.x + rx, 0, C.z + rz), Q, S3.set(f.w, f.h, f.dp)); formIm.setMatrixAt(k, M);
      });
      formIm.instanceMatrix.needsUpdate = true; formVis.needsUpdate = true;
    }
    if (moteIm) {
      const cx = C.x + vx * MOTE_AHEAD, cz = C.z + vz * MOTE_AHEAD; uMoteC.value.set(cx, 0, cz);   // the box sits ahead of the car, where the camera looks
      motes.forEach((o, k) => {
        const x = wrap(o.x + o.vx * cueT - fx - cx, MOTE_BOX), z = wrap(o.z + o.vz * cueT - fz - cz, MOTE_BOX), y = o.y + 0.4 * Math.sin(cueT * 0.3 + o.bob);
        Q.identity(); M.compose(P3.set(cx + x, y, cz + z), Q, S3.set(o.r, o.r, o.r)); moteIm.setMatrixAt(k, M);
      });
      moteIm.instanceMatrix.needsUpdate = true;
    }
  }
  cleanup(() => { scene.remove(cues); for (const g of cueGeos) g.dispose(); for (const m of cueMats) m.dispose(); });

  // ---- the one light set: the key from above and its mirror image (for the twin), the gold's warm light from ahead and under; at the car shown ----
  // L361 two sets (his 01:20, the car left stepping down on the flight's first frame): a second set, rig2, stands at the car being left and fades
  // with it (setPresence), so its light does not go to the car reached at once. Its gold, a directional light, reaches the car reached too, faint
  // and fading out with the car left; its key falls off with distance
  const rig = new THREE.Group(), rig2 = new THREE.Group(); scene.add(rig, rig2);
  const mkKey = (y, rx, p = rig) => { const l = new THREE.RectAreaLight(new THREE.Color(...KEY), 0, 6.5, 10); l.position.set(0, y, 0); l.rotation.x = rx; p.add(l); return l; };
  const key = mkKey(9.5, -Math.PI / 2), keyM = mkKey(-9.5, Math.PI / 2), key2 = mkKey(9.5, -Math.PI / 2, rig2), keyM2 = mkKey(-9.5, Math.PI / 2, rig2);
  const mkGold = (sy, p = rig) => { const l = new THREE.DirectionalLight(new THREE.Color(...GOLD), 0); l.position.set(VX * 40, sy * -9, VZ * 40); const t = new THREE.Object3D(); t.position.set(0, sy * 0.6, 0); p.add(t, l); l.target = t; return l; };
  const gold = mkGold(1), goldM = mkGold(-1), gold2 = mkGold(1, rig2), goldM2 = mkGold(-1, rig2);
  const LIT_UP = lights([key, gold, key2, gold2]), LIT_DN = lights([keyM, goldM, keyM2, goldM2]);
  let rigAt = -1, rig2At = -1;
  const putRig = (g, i) => { const f = frames[i]; g.position.set(f.x, 0, f.z); g.rotation.y = f.rotY; g.updateMatrixWorld(true); };
  const lightRig2 = (v) => { key2.intensity = keyM2.intensity = 7.5 * v; gold2.intensity = goldM2.intensity = 0.35 * v; };
  // keep: the car the set stood at keeps the second set (a flight's start; flown back to the car being left, the car reached takes it in turn)
  const moveRig = (i, keep = false) => { const was = rigAt;
    if (keep && was >= 0 && was !== i) { rig2At = was; putRig(rig2, was); lightRig2(S[was].pres.value); } else if (!keep) { rig2At = -1; lightRig2(0); }
    rigAt = i; putRig(rig, i); };
  const releaseRig2 = () => { rig2At = -1; lightRig2(0); };

  // ---- the slots: the core's records, placed on the lap; this world's own record beside each (S) ----
  const S = [];
  for (let i = 0; i < N; i++) {
    const sl = slot(i, frames[i]), pres = uniform(0), holder = new THREE.Group(); holder.visible = false; sl.sg.add(holder);
    const rec = { i, pres, holder, rise: 0, group: null, baseY: 0, height: 1.3, vars: new Map(), spin: null, twin: null, twinCar: null, compiled: null };
    S.push(rec); MIR.dress(sl, rec);
  }
  const setPresence = (i, v) => { const rec = S[i]; rec.pres.value = v; rec.holder.visible = v > 0.002;
    if (i === rigAt) { key.intensity = keyM.intensity = 7.5 * v; gold.intensity = goldM.intensity = 0.35 * v; }
    if (i === rig2At) lightRig2(v); };
  const setRise = (i, r) => { const rec = S[i]; rec.rise = r; if (!rec.group) return; const y = rec.baseY - (1 - r) * (rec.height + 0.25), on = r > 0.001;
    rec.group.position.y = y; rec.group.visible = on; if (rec.twinCar) { rec.twinCar.position.y = y; rec.twin.visible = on; } };
  const TURB = turbinePiece({ THREE, TSL, uT, readCoords, presOf: (i) => S[i].pres, W });   // L361 O: each car's plumes, from its own car_coordinates.lua

  // ---- THE HOOK: a car's materials were set (world.js wear, and the rest stream's placement). Each material gets this world's copy (lit by the key
  // and the gold, clipped at the water, its wheels turning), and the car its twin under the water; MIRROR's trail is built once a car group ----
  const sourceOf = new WeakMap();   // a copy made here -> the material it was made from (so a copy is never copied again)
  const nodeCopy = (src) => { const m = renderer.library.fromMaterial(src.clone()); if (!m) throw new Error('REFLECTION: no node material for a ' + src.type); return m; };
  const variant = (src, spin) => {
    // L361 mirror2: each copy is a NODE material (made once here by the renderer's own library). A position function on a classic material had its
    // uniforms read only when the material compiled: seen headless, the wheels' roll and steer stood still between compiles (a mount frozen at a tilt,
    // his 16:07), and the twin's sway with them. On a node material they are read every frame
    const up = nodeCopy(src), dn = nodeCopy(src);
    up.lightsNode = LIT_UP; up.clippingPlanes = [ABOVE]; if (spin) up.positionNode = spin(positionLocal);
    dn.lightsNode = LIT_DN; dn.clippingPlanes = [BELOW]; dn.positionNode = spin ? wobbleAt(spin(positionLocal)) : wobble;
    sourceOf.set(up, src); sourceOf.set(dn, src); return { up, dn };
  };
  const heightOf = (group) => { let lo = Infinity, hi = -Infinity; for (const o of group.children) if (o.isMesh) { o.geometry.computeBoundingBox(); lo = Math.min(lo, o.geometry.boundingBox.min.y); hi = Math.max(hi, o.geometry.boundingBox.max.y); } return hi > lo ? hi - lo : 1.3; };
  function wear(sl, group) {
    const rec = S[sl.i]; if (!rec || !group || disposed()) return;
    if (rec.group !== group) { rec.group = group; rec.baseY = group.position.y; rec.height = heightOf(group); }
    const spin = MIR.wear(sl, group, rec), keep = new Map();
    for (const o of group.children) { if (!o.isMesh || !o.material) continue;
      const src = sourceOf.get(o.material) || o.material, had = rec.spin === spin ? rec.vars.get(src) : null, v = keep.get(src) || had || variant(src, spin);
      keep.set(src, v); o.material = v.up; }
    for (const [src, v] of rec.vars) if (keep.get(src) !== v) { v.up.dispose(); v.dn.dispose(); }
    rec.vars = keep; rec.spin = spin; rec.compiled = null;
    // the twin: the car under the water, mirrored, swaying with the ripple, in the car's own turn
    if (rec.twin) rec.twin.removeFromParent();
    const twin = new THREE.Group(), car = new THREE.Group(); twin.scale.y = -1; car.position.copy(group.position); twin.add(car);
    for (const o of group.children) if (o.isMesh && o.material) { const t = new THREE.Mesh(o.geometry, keep.get(sourceOf.get(o.material)).dn); t.position.copy(o.position); t.quaternion.copy(o.quaternion); t.scale.copy(o.scale); t.renderOrder = 1; car.add(t); }
    sl.turn.add(twin); rec.twin = twin; rec.twinCar = car;
    setRise(sl.i, rec.rise);
    TURB.wear(sl, group);   // L361 O
    if (warmed) compileAgain(sl.i);
  }

  // ---- the environment the paint reflects: each car's own place, taken once with no car in it, swapped in the white-out ----
  const pmrem = new THREE.PMREMGenerator(renderer), envNode = pmremTexture(new THREE.Texture()), envs = [];
  scene.environmentNode = envNode; scene.environmentIntensity = 0.62;
  const carAt = (i) => V3(toWorld(frames[i], [0, 0, 0]));
  const goldAt = (i) => V3(toWorld(frames[i], along(GOLD_AHEAD, GOLD_SIDE, -GOLD_DEPTH)));
  function captureEnv(i) {   // synchronous: every change it makes is undone before it returns, so no frame sees it
    const was = { at: attachedTo, frame: MIR.frame(), car: uCar.value.clone(), gold: uGold.value.clone(), vis: S[i].holder.visible, pres: S[i].pres.value };
    const turns = slots.map((sl) => sl.turn.visible); for (const sl of slots) sl.turn.visible = false;
    const cuesWere = cues.visible; cues.visible = false;   // L361 depth: the cues move, so the paint does not keep them
    MIR.cullAll(true); MIR.attach(slots[i], S[i]); S[i].holder.visible = true; S[i].pres.value = 1; uCar.value.copy(carAt(i)); uGold.value.copy(goldAt(i));
    MIR.tick(0, camera, slots[i], S[i]);
    const rt = new THREE.CubeRenderTarget(256, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(0.1, 9000, rt); cc.position.copy(carAt(i)); cc.position.y = 0.9;
    // L362 load: a capture taken while compiles hold the scene pass (world.js inPass) draws with no attachments, then gives the hold's back before it returns
    const rt0 = renderer.getRenderTarget(), m0 = renderer.getMRT(); renderer.setRenderTarget(null); renderer.setMRT(null);
    try { scene.add(cc); cc.update(renderer, scene); envs[i] = pmrem.fromCubemap(rt.texture).texture; }
    finally {
      renderer.setRenderTarget(rt0); renderer.setMRT(m0);
      scene.remove(cc); rt.dispose(); MIR.cullAll(false); cues.visible = cuesWere;
      slots.forEach((sl, k) => { sl.turn.visible = turns[k]; });
      S[i].holder.visible = was.vis; S[i].pres.value = was.pres; uCar.value.copy(was.car); uGold.value.copy(was.gold);
      if (was.at >= 0) { MIR.attach(slots[was.at], S[was.at]); const f = was.frame; MIR.setFrame(f.x, f.y, Math.atan2(f.w, f.z)); }
    }
    return envs[i];
  }

  // ---- the flight (the core wraps i, sets chosen after go, and calls cut instead under reduced motion) ----
  let cur = chosen(), fl = null, attachedTo = -1, floorAt = -1;   // floorAt: the car the floor's shadow and wake stand at (uCar's; it turns at the flight's half)
  const pos = new THREE.Vector3(), tgt = new THREE.Vector3(), vel = new THREE.Vector3(), prev = new THREE.Vector3(); let fov = FOV;
  const SKIM = 0.7;
  const poseOf = (i) => ({ position: V3(toWorld(frames[i], CAM_LOCAL)), target: V3(toWorld(frames[i], TARGET_LOCAL)) });
  const attach = (i, fresh, keep) => { attachedTo = i; MIR.attach(slots[i], S[i], fresh, keep); moveRig(i, keep); S[i].lastAngle = slots[i].angle; };
  function cut(i) {
    MIR.release(); attach(i, true); floorAt = i;
    for (let k = 0; k < N; k++) { setPresence(k, k === i ? 1 : 0); setRise(k, k === i ? 1 : 0); }
    cur = i; fl = null; const p = poseOf(i); pos.copy(p.position); tgt.copy(p.target); vel.set(0, 0, 0); fov = FOV;
    uCar.value.copy(carAt(i)); uGold.value.copy(goldAt(i)); uFlash.value = 0; uPulse.value = -100; uPulseAmp.value = 0;
    if (envs[i]) envNode.value = envs[i];
  }
  function go(i) {
    if (i === cur && !fl) return;
    const B = poseOf(i), A = { position: pos.clone(), target: tgt.clone() }, span = A.position.distanceTo(B.position), dur = Math.min(3.4, Math.max(1.5, 1.0 + span / 80));
    const dir = B.position.clone().sub(A.position).normalize(), k = span > 1 ? Math.max(0, Math.min(2.5, (vel.dot(dir) * dur) / span)) : 0;   // retarget, never queue: the new flight starts at the speed it has along its new line
    const f0 = MIR.frame();
    fl = { A, B, s: 0, dur, k, to: i, gold0: uGold.value.clone(), gold1: goldAt(i), pres0: S.map((r) => r.pres.value), rise0: S.map((r) => r.rise), swapped: false, span,
      frame0: { x: f0.x, z: f0.y, rot: Math.atan2(f0.w, f0.z) }, frame1: frames[i] };
    // L361 switchfx (his 18:43): the car reached wears its FX from the flight's first frame, its past already run (at the slow turn it is given on
    // arrival, turn.js chose), not attached bare at half way with a trail growing from nothing
    // L361 two sets (his 01:20, the FX downgrade on the car left): that car keeps its own set live and fades only with itself (MIR.attach keep); a car
    // flown back to while its set is still live goes on with it, unprimed
    if (attachedTo !== i) { const live = MIR.live(S[i]); attach(i, !live, true); if (!live) MIR.prime(slots[i], S[i], baseTurn(performance.now())); }
    cur = i;
  }
  const ease = (s, k) => k * s + (10 - 6 * k) * s ** 3 + (-15 + 8 * k) * s ** 4 + (6 - 3 * k) * s ** 5;   // a quintic: speed k at the start, no acceleration at either end, rest at the end
  const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const turnTo = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
  function flightTick(dt) {
    if (!fl) return;
    fl.s = Math.min(1, fl.s + dt / fl.dur); const s = fl.s, e = Math.min(1, Math.max(0, ease(s, fl.k)));
    prev.copy(pos);
    pos.lerpVectors(fl.A.position, fl.B.position, e);
    // his 18:21: no dive to the water and no car rising through it ("it was a cool idea, just not executed well"): the camera flies straight to the car
    tgt.lerpVectors(fl.A.target, fl.B.target, sst(0.05, 0.8, e));
    if (dt > 0) vel.copy(pos).sub(prev).divideScalar(dt);
    fov = FOV + 11 * Math.sin(Math.PI * e) * Math.min(1, fl.span / 60);
    // the light: the place left goes down, the white-out, the place reached comes up as the camera lands
    if (!fl.swapped && s >= 0.5) { fl.swapped = true; floorAt = fl.to; uCar.value.copy(carAt(fl.to)); if (envs[fl.to]) envNode.value = envs[fl.to]; }   // the FX were attached at the start (go)
    for (let k = 0; k < N; k++) { const start = fl.pres0[k];
      setPresence(k, k === fl.to ? 1 : start * (1 - sst(0, 0.38, s)));   // his 18:21: the car reached is drawn as normal from the start, never faded in
      setRise(k, k === fl.to ? 1 : fl.rise0[k]); }   // no car sinks into the floor or rises out of it
    // the sky and the walls are read in the frame of the car reached by the white-out's height (the walls are gone between 0.38 and 0.55)
    { const w = sst(0.2, 0.5, s), a = fl.frame0, b = fl.frame1; MIR.setFrame(a.x + (b.x - a.x) * w, a.z + (b.z - a.z) * w, a.rot + turnTo(a.rot, b.rotY) * w); }
    uGold.value.lerpVectors(fl.gold0, fl.gold1, e);
    uFlash.value = 0;   // his 18:21: the white-out covered the crossing through the water, which is gone
    if (s > 0.62) { uPulse.value = (s - 0.62) * fl.dur * 7.5; uPulseAmp.value = 0.09 * (1 - sst(0.62, 1, s)); }
    if (s >= 1) { fl = null; vel.set(0, 0, 0); fov = FOV; uFlash.value = 0; uPulseAmp.value = 0; MIR.release(); releaseRig2(); }   // L361 two sets: the cars left give up their sets, and their light
  }

  // ---- each frame: tick (the core's first call) moves the flight; place (after the core turns the car) puts the camera and streams the place ----
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let pending = 0;
  function tick(dt) { uT.value += dt; flightTick(dt); pending += dt; }
  function place() {
    camera.position.copy(pos); camera.lookAt(tgt);
    if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
    renderer.getDrawingBufferSize(PXV); uPx.value = (camera.fov * Math.PI / 180) / Math.max(1, PXV.y);   // L361 water: the buffer's own rows
    const dt = reduced.matches ? 0 : pending; pending = 0;   // reduced motion: the place does not stream past (the core's own rule for the car's turn)
    const i = attachedTo, sl = slots[i], rec = S[i]; if (!sl) return;
    // L361 two sets: each car being left turns on at the rate it had (the core turns only the car chosen), so its travel, wheels and boost go on
    if (dt > 0) rec.rate = (sl.angle - (rec.lastAngle ?? sl.angle)) / dt; rec.lastAngle = sl.angle;
    const left = MIR.leaving();
    for (const lr of left) { const ls = slots[lr.i]; ls.angle += (lr.rate || 0) * dt; ls.turn.rotation.y = ls.angle; lr.lastAngle = ls.angle; }
    // the floor's shadow and wake are the car's the floor stands at (uCar: the car left until the flight's half), so they fade with that car
    const fi = floorAt >= 0 ? floorAt : i, fs = slots[fi], fr = S[fi];
    uShadow.value.set(fs.half.value.x * 1.25, fs.half.value.y * 1.12, fs.angle + frames[fi].rotY, fr.group ? fr.rise * fr.pres.value : 0);
    MIR.tick(dt, camera, sl, rec);
    cueTick(dt, i);
    if (fi === i || MIR.live(fr)) wakeTick(fi, fs, fr); else uWake.value = 0;
    TURB.tick(dt, slots, [i, ...left.map((lr) => lr.i)]);   // L361 O: the shown car's boost, and each car being left goes on with its own; the others idle
    if (rec.pres.value > 0.002) MIR.feedbackStep(dt, camera, sl);
  }

  // ---- the post: the prism at the frame's edges (the place's fracture), then MIRROR's feedback; Neutral tone mapping ----
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.95;
  let scenePassRef = null;
  function post(scenePass) {
    scenePassRef = scenePass;
    const tex = scenePass.getTextureNode('output'), c = screenUV.sub(0.5), e = smoothstep(0.30, 0.72, length(c.mul(vec2(1.0, 0.62)))), off = c.mul(e).mul(0.011);
    const col = vec4(tex.sample(screenUV.add(off)).r, tex.sample(screenUV).g, tex.sample(screenUV.sub(off)).b, tex.sample(screenUV).a);
    return MIR.feedback(scenePass, col);
  }

  // the pieces a car's copies are drawn as: each a copy sharing its geometry and material, mirrored where it is drawn mirrored (m: under the twin's flip)
  function piecesOf(rec) {
    const out = [];
    for (const v of rec.vars.values()) for (const o of rec.group.children) if (o.isMesh && o.material === v.up) {
      const a = new THREE.Mesh(o.geometry, v.up), b = new THREE.Mesh(o.geometry, v.dn); a.frustumCulled = b.frustumCulled = false; out.push({ o: a, m: false }, { o: b, m: true }); break; }
    // L361 switch (his 00:48: "i swear the first time swapping cars in reflection point, it stutters"): and MIRROR's for this car, its trail's echoes, their
    // smoke and its aura (mirror.js wear: each car's own, its wheels in them), first drawn in the flight's first frame: E's trace, the echoes' build and
    // pipeline in that frame, 264-372 ms on the first switch
    if (rec.mir) { rec.mir.echo.updateMatrixWorld(true);
      const add = (o) => { const c = o.clone(false); c.frustumCulled = false; out.push({ o: c, m: o.matrixWorld.determinant() < 0 }); };
      rec.mir.echo.traverse((o) => { if (o.isMesh && o.material) add(o); }); for (const a of rec.mir.auraMeshes) add(a); }
    return out;
  }
  const groupOf = (pieces) => { const g = new THREE.Group(), tw = new THREE.Group(); tw.scale.y = -1; g.add(tw); for (const p of pieces) (p.m ? tw : g).add(p.o); g.updateMatrixWorld(true); return g; };
  // ---- after the open: every car's place taken (its environment), and every car's copies compiled as the scene pass draws them ----
  const idle = () => new Promise((r) => setTimeout(r, 0));
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  async function compileCar(i) {
    const rec = S[i]; if (!rec.group || rec.compiled === rec.vars || !scenePassRef) return;
    const vars = rec.vars, pieces = piecesOf(rec);
    // the target stays pointed at the scene pass for the whole await, as world.js's compileInPass does: the pipelines read it after an await too (restoring it at
    // the call, L361, built the background's and the echoes' fragments with no output at all: "structures must have at least one member")
    // L362 load: held through the core's count (world.js inPass), so several cars compile at once and beside the core's stream
    const one = (g) => {
      if (W.inPass) return W.inPass(() => renderer.compileAsync(g, camera, scene));
      const rt = renderer.getRenderTarget(), m = renderer.getMRT();
      renderer.setRenderTarget(scenePassRef.renderTarget); renderer.setMRT(scenePassRef.getMRT());
      return renderer.compileAsync(g, camera, scene).finally(() => { renderer.setRenderTarget(rt); renderer.setMRT(m); });
    };
    // L362 defer: one call for the car, queued behind any other (world.js inPass); three's own scheduler yields to a frame inside it on a time budget
    await one(groupOf(pieces)); if (rec.vars === vars) rec.compiled = vars;
  }
  // L361 switch: a car worn again after the warm (a glide sharpens its neighbours, world.js sharpen: their full pictures, new copies) is compiled at
  // once, one at a time, not in the frame that first draws it: E's trace, 20-48 copies built in one frame of the 2nd and 3rd switches, 46-186 ms. A frame
  // drawn while it compiles draws to the canvas (world.js render)
  let warmed = false, again = Promise.resolve();
  const compileAgain = (i) => { again = again.then(async () => { if (!disposed()) await compileCar(i); })
    .catch((e) => console.error(`the Reflection Point could not make car ${i} ready again: ${e && e.message}`)); };
  // L362 load (his 17:22, "it takes a little too long to load the reflection point"): each car is taken as soon as the core has placed it, not after the
  // whole stream, and its copies compile beside the others' (world.js inPass holds the scene pass by count): the captures stay one at a time, between them
  // L362 defer (the chair's 01:28Z, ruled on E's load hand-back section 5): the lift waits only on the cars NEAR the one shown (NEAR either side, as world.js
  // SHARP), and the far cars are warmed after it (farWarm): one at a time, the one nearest the car now shown or flown to first, a frame between its
  // capture and its compile (which three's scheduler slices by time), and no capture under a flight (a capture moves the trail's attachment)
  const NEAR = 1;
  const ringD = (a, b) => { const d = Math.abs(a - b) % N; return Math.min(d, N - d); };
  const warmFail = (i) => (e) => console.error(`the Reflection Point could not make car ${i} ready: ${e && e.message}`);
  const isWarm = (i) => !!envs[i] && !!S[i].compiled && S[i].compiled === S[i].vars;
  let farLeft = null; const farLog = [];
  async function warm() {
    await idle();
    try { await W.sharpDone; } catch (e) { /* the core reports its own failures (world-car-failed); the warm goes on */ }
    let restIn = false; const rest = Promise.resolve(W.restDone).catch(() => null).then(() => { restIn = true; });
    const c0 = cur, order = Array.from({ length: N }, (_, d) => ((c0 + (d % 2 ? (d + 1) / 2 : -d / 2)) % N + N) % N);   // nearest the car shown first
    const near = order.filter((i) => ringD(i, c0) <= NEAR);
    farLeft = new Set(order.filter((i) => ringD(i, c0) > NEAR));
    const taken = new Set(), jobs = [];
    for (;;) {
      const was = restIn;   // read before the pass: a car placed as the stream ends is still taken by this pass
      for (const i of near) {
        if (disposed()) return;
        if (taken.has(i) || (!S[i].group && !was)) continue;
        while (fl && !disposed()) await new Promise((r) => setTimeout(r, 100));   // never under a flight: its frames come first
        taken.add(i);
        try { if (!envs[i]) captureEnv(i); if (i === cur && !fl) envNode.value = envs[i]; jobs.push(compileCar(i).catch(warmFail(i))); }
        catch (e) { warmFail(i)(e); }
        await idle();
      }
      if (was || taken.size === near.length) break;
      await Promise.race([rest, new Promise((r) => setTimeout(r, 50))]);
    }
    await Promise.all(jobs);
    // a car the core wore again while its copies compiled (a sharpen, a version): compiled again, its new copies (compileCar does nothing for one up to date)
    await Promise.all(near.map((i) => (disposed() ? null : compileCar(i).catch(warmFail(i)))));
    warmed = true;
    farWarm(rest).catch((e) => console.error(`the Reflection Point could not warm its far cars: ${e && e.message}`));
  }
  async function farWarm(rest) {
    await Promise.resolve(W.drawnWhole).catch(() => null); await rest;   // after the lift (the intro waits on W.drawnWhole), and every car placed
    while (farLeft.size && !disposed()) {
      let i = -1; for (const k of farLeft) if (i < 0 || ringD(k, cur) < ringD(i, cur)) i = k;   // in glide order: nearest the car now shown, or flown to
      farLeft.delete(i);
      if (!S[i].group || isWarm(i)) continue;
      const t0 = performance.now();
      await nextFrame(); while (fl && !disposed()) await nextFrame();
      if (disposed()) return;
      if (!envs[i]) { const c0 = performance.now(); try { captureEnv(i); } catch (e) { warmFail(i)(e); } farLog.push({ i, capMs: +(performance.now() - c0).toFixed(1) }); }
      await nextFrame();
      await compileCar(i).catch(warmFail(i));
      farLog.push({ i, carMs: +(performance.now() - t0).toFixed(1) });
    }
    // a far car the core wore again meanwhile: compiled again (compileAgain, one at a time, as after the warm)
    for (let i = 0; i < N; i++) if (!disposed() && S[i].group && !isWarm(i) && envs[i]) compileAgain(i);
  }

  cut(cur);
  // L361 three (his 01:49, "yes patch it"): the first capture rehearsed (vendored three, PATCHES.md patch 1), so its pipelines (the capture's background and
  // scene, the PMREM's cubemap, ggx and integration: E's whole lap, 587-602 ms in one frame cold) build off the frame. The rehearsal is captureEnv itself, whole
  // and synchronous, so no frame sees its changes; what it drew is discarded and the capture taken again with every pipeline ready
  await timed('env', async () => { await renderer.rehearseAsync(() => captureEnv(cur)); envs[cur].dispose(); envs[cur] = null; captureEnv(cur); envNode.value = envs[cur]; });
  cleanup(() => { pmrem.dispose(); MIR.dispose(); TURB.dispose(); floorGeo.dispose(); floorMat.dispose(); for (const rec of S) for (const v of rec.vars.values()) { v.up.dispose(); v.dn.dispose(); } for (const t of envs) if (t) t.dispose(); });
  W.reflection = { frames, S, mir: MIR, warm: (i) => isWarm(i), far: () => ({ left: farLeft ? farLeft.size : null, log: farLog }), envs: () => envs.filter(Boolean).length, compiled: () => S.filter((r) => r.compiled && r.compiled === r.vars).length, at: () => attachedTo, flight: () => (fl ? +fl.s.toFixed(3) : null), info: () => MIR.info(), flow: () => [+uFlow.value.x.toFixed(2), +uFlow.value.y.toFixed(2)], wake: () => ({ on: +uWake.value.toFixed(2), reach: +uWS[NW - 1].value.toFixed(1), rip: { k: +RIP.k.toFixed(2), vp: +RIP.vp.toFixed(2), cg: +RIP.cg.toFixed(2), v: +uV.value.toFixed(1) }, rec: wakeLast.n, spl: { k: +SPL.k.toFixed(2), vp: +SPL.vp.toFixed(2), cg: +SPL.cg.toFixed(2), rings: wakeLast.rings || 0, reach: +uSPR.value.toFixed(1) } }), cues: { floor: CUE_FLOOR, forms: CUE_FORMS ? FORM_N : 0, motes: CUE_MOTES ? MOTE_N : 0 } };

  // THE CAR WANDERS (his 18:17: "the car only cycles spinning one way, what if it randomly turned the other way every once and a while, or even drove
  // straight for a bit"): the slow turn's rate is a run of spells, each a turn one way, the other way, or straight, for 4 to 11 s, drawn from a seeded
  // sequence so it is the same every run; the turn eases from one spell to the next by its own TAU (turn.js), so there is no snap
  const SPELLS = [0.36, 0, -0.36, 0.22, -0.5, 0, 0.5, -0.22], spell = [];
  let seed = 0x2f6e2b1;
  const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
  const baseTurn = (now) => {
    const t = now / 1000; while (!spell.length || spell[spell.length - 1].end <= t) { const s0 = spell.length ? spell[spell.length - 1].end : t; spell.push({ end: s0 + 4 + 7 * rnd(), rate: SPELLS[Math.floor(rnd() * SPELLS.length)] }); if (spell.length > 64) spell.shift(); }
    for (const s of spell) if (t < s.end) return s.rate; return SPELLS[0];
  };
  return { standHeight: 0, lit: () => cur, go, cut, gliding: () => !!fl, moving: () => !!fl, tick, place, post, resize() {}, setLook() {}, warm, wear, baseTurn };
}
