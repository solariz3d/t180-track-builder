// smoke.js — THE TYRE SPRAY (L361 ripples, C): water thrown off each tyre in a slide, in the billows' place. His 03:24 (12-13): "hmmm, what if we replace
// the smoke, for tire wakes since i realized smoke on water doesnt make sense". The particle system is the billows' (Black Box's, L361 smoke: the pool,
// the fixed step, the gate, the billboards in the shown car's echo group, the twin under the water); the physics and the look are new:
//   - each tyre in a slide throws water: a rooster tail off the rears (up and back, the car leaving it behind), a lighter fan off the fronts, both
//     pushed out by the slide's own sideways travel; real gravity (G), so every drop arcs and falls back, under a second's flight
//   - two kinds: drops (small and quick, each drawn as a streak along its motion over a frame, SHUTTER) and mist, the finest (larger, faint, slowed
//     by the air and barely falling, its edge carved by the baked noise)
//   - white and pale blue: brighter where it faces the light above (from below in the water's image), blue where it turns away
//   - where a drop lands it rings the water: one tyre's landings over SPLASH_WIN make one ring at a landing point, kept on the car (m.splash: [x, z,
//     age, strength] in the water), and reflection.js wakeAt rings the floor there with Dreamride's packet, on top of the tyre ripples
//   - SUBTLE (his 03:12, "the smoke still needs to be tuned down like a shit ton"): the recursive trail and the red tyre streaks stay the prominent ones
//   - the gate, the billows' carried: Black Box's ui/carrender.js:279-281, none under 9 deg of slip, all of it by 23 deg (SMOKE_ON, SMOKE_RANGE), on
//     each wheel's angle off its own travel (wheelsteer.js slip), and Black Box's speed curve read at SHOWN_KMH
//   - a fixed 60 Hz step with at most four catch-up steps, so the cost does not grow with the screen's rate
// The drops live in the water (the travel's frame, mirror.js tv): drawn in the shown car's echo group at their place less the travel, so they stand where
// they were thrown as the car goes on. A twin under the water draws their image. The export keeps the billows' name, which mirror.js imports.
//
// billowsPiece({ THREE, TSL, uP, KEY, HAZE, TOP }) -> { step(dt, rec, m, past, tv, capturing), show(v), info(), dispose() }
//   step: once a frame from mirror.js tick, for the car shown (m = rec.mir); past(rec, ago, o) is mirror.js's pose reader; it sets m.splash

let latest = null;   // the piece last made, for a bench to read (current())
export const current = () => (latest ? latest.info() : null);
export const COVER_FAR = 64;   // m: the farthest puff distance the cover carries (refl.r, below; mirror.js reads it back)
export const SMOKE_ON = 9, SMOKE_RANGE = 14;   // deg (Black Box ui/carrender.js:279-280)
export const speedFac = (kmh) => (kmh <= 100 ? 0.10 * (kmh / 100) : kmh <= 200 ? 0.10 + 0.40 * (kmh - 100) / 100 : kmh <= 400 ? 0.50 + 0.50 * (kmh - 200) / 200 : 1.0);   // Black Box smokesim.js smokeStep
export const intensity = (slipDeg) => Math.max(0, Math.min(1, (slipDeg - SMOKE_ON) / SMOKE_RANGE));

const CAP = 700, SIM_STEP = 1 / 60, SIM_MAX_CATCHUP = 4, G = 9.81;   // drops kept; s; m/s^2
const F = 16;   // floats a drop: x y z vx vy vz drag fall age life size baseA seed kind wheel (spare)
const RATE = [1.4, 4.5], MIST = 0.3;   // drops a 60 Hz step at a full slide (front, rear: the rooster tail); the share thrown as mist
const SPLASH_N = 24, SPLASH_LIFE = 0.9, SPLASH_WIN = [0.24, 0.12];   // rings kept a car (reflection.js reads as many); s a ring lives; s of one tyre's landings a ring (front, rear)
const BLUE = [0.62, 0.78, 0.92], GAIN = 1.0, SHUTTER = 1 / 60;   // the turned-away side's hue; the alpha's scale; s a drop's streak covers
const SHOWN_KMH = 240;   // the speed Black Box's curve is read at: the hub's 20-35 m/s is its display pace, not the speed the car stands for

// ---- the mist's noise (Black Box smokesim.js:61-86, as written) ----
function h2(ix, iy, P) { ix = ((ix % P) + P) % P; iy = ((iy % P) + P) % P; const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453; return n - Math.floor(n); }
function vn2(x, y, P) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h2(xi, yi, P), b = h2(xi + 1, yi, P), c = h2(xi, yi + 1, P), d = h2(xi + 1, yi + 1, P), p = a + (b - a) * u; return p + ((c + (d - c) * u) - p) * v; }
function fbm2(x, y) { let t = 0, amp = 0.5, fr = 4; for (let o = 0; o < 3; o++) { t += amp * vn2(x * fr, y * fr, fr); fr *= 2; amp *= 0.5; } return t; }
function warp2(x, y) { const qx = fbm2(x, y), qy = fbm2(x + 0.53, y + 0.13); return fbm2(x + 0.8 * qx, y + 0.8 * qy); }
export function bakeNoise(S = 256) { const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = Math.max(0, Math.min(255, Math.round(warp2(x / S, y / S) * 255))), o = (y * S + x) * 4; d[o] = d[o + 1] = d[o + 2] = v; d[o + 3] = 255; }
  return d; }

export function billowsPiece({ THREE, TSL, uP, KEY, HAZE, TOP }) {
  if (!THREE || !TSL || !uP) throw new Error('SPRAY: THREE, TSL and the presence uniform are needed');
  const { Fn, vec2, vec3, vec4, float, pow, max, length, smoothstep, mix, sqrt, abs, normalize, dot, cross, select, positionGeometry, positionWorld,
    modelWorldMatrix, modelWorldMatrixInverse, cameraWorldMatrix, cameraFar, cameraNear, linearDepth, viewportLinearDepth, instancedDynamicBufferAttribute, texture, mrt, If, Discard } = TSL;
  const t0 = performance.now(), nTex = new THREE.DataTexture(bakeNoise(), 256, 256, THREE.RGBAFormat);
  nTex.wrapS = nTex.wrapT = THREE.RepeatWrapping; nTex.magFilter = nTex.minFilter = THREE.LinearFilter; nTex.needsUpdate = true;
  const bakeMs = performance.now() - t0;
  const P = new Float32Array(CAP * F), prevW = new Float32Array(8), PS = new Array(8).fill(0);
  const win = [0, 1, 2, 3].map(() => ({ t: 0, n: 0, x: 0, z: 0 }));   // each tyre's landings since its last ring: how many, and one of them
  let rings = [], lastTv = null, n = 0, simAccum = 0, owner = null, havePrev = false, made = 0, landed = 0, rnd = 0x51f3c2a7;
  const rand = () => { rnd ^= rnd << 13; rnd ^= rnd >>> 17; rnd ^= rnd << 5; return (rnd >>> 0) / 4294967296; };

  // ---- the billboards: one instanced quad a drop; aC = centre (the echo group's frame) and size, aB = alpha, seed, life 0..1, kind (0 drop, 1 mist),
  // aV = its motion past the car (the echo group's frame), along which a drop is drawn as a streak ----
  const geo = new THREE.PlaneGeometry(2, 2), mk = () => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const aC = mk(), aB = mk(), aV = mk(), iC = instancedDynamicBufferAttribute(aC), iB = instancedDynamicBufferAttribute(aB), iV = instancedDynamicBufferAttribute(aV);
  const camR = cameraWorldMatrix.element(0).xyz, camU = cameraWorldMatrix.element(1).xyz, camB = cameraWorldMatrix.element(2).xyz;   // right, up, toward the eye
  const corner = positionGeometry.xy;
  const mat = (sgn) => {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide });   // premultiplied: three multiplies the colour by its alpha once at the output and blends ONE, ONE_MINUS_SRC_ALPHA
    // the quad faces the eye, its long side along the drop's motion across the eye (a frame's worth, SHUTTER; mist is not streaked), carried into the
    // group's frame (the twin's flip is in it)
    const vW = modelWorldMatrix.mul(vec4(iV.xyz, 0)).xyz, vS = vW.sub(camB.mul(dot(vW, camB))), sl = length(vS);
    const ax = select(sl.greaterThan(1e-3), vS.div(sl.max(1e-3)), camR), ay = normalize(cross(camB, ax)), half = iC.w, len = half.add(sl.mul(SHUTTER * 0.5).mul(float(1).sub(iB.w)));
    m.positionNode = iC.xyz.add(modelWorldMatrixInverse.mul(vec4(ax.mul(corner.x.mul(len)).add(ay.mul(corner.y.mul(half))), 0)).xyz);
    const shade = Fn(() => {
      const r = length(corner), seed = iB.y, life = iB.z, kind = iB.w;
      const drop = smoothstep(1.0, 0.15, r);   // a bead, soft at its rim
      const q = corner.mul(0.5).add(0.5).add(seed.mul(7)).add(vec2(0.03, -0.1).mul(life)), nz = texture(nTex, q).r;
      const e0 = smoothstep(1.0, 0.0, r.add(float(0.5).sub(nz).mul(0.5))), mist = e0.mul(e0).mul(float(0.5).add(nz.mul(0.5)));   // the mist: a faint blob, its rim carved
      const dens = mix(drop, mist, kind);
      const N = normalize(camR.mul(corner.x).add(camU.mul(corner.y)).add(camB.mul(sqrt(max(float(1).sub(r.mul(r)), 0)))));
      const lit = pow(N.y.mul(sgn).mul(0.5).add(0.5), 1.6);   // toward the sky above (below, in the image)
      const col = mix(vec3(...BLUE).mul(0.82), vec3(...KEY).mul(1.12), lit);
      const floorFade = smoothstep(0.0, 0.06, abs(positionWorld.y));   // where it meets the water
      const soft = viewportLinearDepth.sub(linearDepth()).mul(cameraFar.sub(cameraNear)).div(0.4).clamp(0, 1);   // where it meets the car
      const a = dens.clamp(0, 1).mul(iB.x).mul(GAIN).min(1).mul(floorFade).mul(soft).mul(uP);
      If(a.lessThan(0.03), () => { Discard(); });
      return vec4(col, a);
    })();
    m.colorNode = shade.rgb; m.opacityNode = shade.a; m.lights = false; m.fog = false;
    // the scene pass's other targets take no blending (three r187: only 'output' blends); refl.b is set to 1 by every fragment kept, the cover, so
    // MIRROR's trail is not laid over the spray (as the billows did: the L361 billow find). refl.r carries how far the drop stands from the eye, over
    // COVER_FAR (L361 streaks, A): the trail's tyre streak shows where it stands in front of the spray, and the spray behind it no longer wipes it
    // (mirror.js feedback). 8 bits: a quarter metre a step
    m.mrtNode = mrt({ normal: vec4(0, 0, 0, 0), metalrough: vec4(0, 0, 0, 0), refl: vec4(length(positionWorld.sub(TSL.cameraPosition)).div(COVER_FAR).clamp(0, 1), 1, 1, 1) }); return m; };
  const mUp = mat(1), mDn = mat(-1);
  const up = new THREE.InstancedMesh(geo, mUp, CAP), dn = new THREE.InstancedMesh(geo, mDn, CAP), twin = new THREE.Group(); twin.scale.y = -1; twin.add(dn);
  for (const im of [up, dn]) { im.frustumCulled = false; im.count = 0; }
  up.renderOrder = 12; dn.renderOrder = 2;   // as the streaks: above the floor, and under it

  function oldest() { let b = 0, bt = -1; for (let j = 0; j < n; j++) { const o = j * F, tt = P[o + 8] / P[o + 9]; if (tt > bt) { bt = tt; b = j; } } return b; }
  const put = (x, y, z, vx, vy, vz, mist, k, it) => { const o = (n < CAP ? n++ : oldest()) * F;   // full: the oldest gives way, so a drop is always thrown at the tyre
    P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = vx; P[o + 4] = vy; P[o + 5] = vz;
    P[o + 6] = mist ? 2.4 : 0.3; P[o + 7] = mist ? 0.12 : 1; P[o + 8] = 0; P[o + 9] = mist ? 0.5 + rand() * 0.5 : 1.6;   // drag /s; share of G; age; life (a drop ends where it lands)
    P[o + 10] = mist ? 0.16 + rand() * 0.18 : 0.03 + rand() * 0.03; P[o + 11] = mist ? 0.05 + 0.06 * it : 0.4 + 0.3 * it; P[o + 12] = rand(); P[o + 13] = mist ? 1 : 0; P[o + 14] = k; };
  // one tyre, one step: drops thrown along its path since the last step; v its travel over the water, f the car's long axis there
  function emit(k, it, cur, prev, v, f, rear) {
    const rate = it * RATE[rear ? 1 : 0]; let c = Math.floor(rate); if (rand() < rate - c) c++; if (!c) return;
    const sp = Math.hypot(v[0], v[1]), ux = sp > 1e-3 ? v[0] / sp : f[0], uz = sp > 1e-3 ? v[1] / sp : f[1];
    const vf = v[0] * f[0] + v[1] * f[1], lx = v[0] - vf * f[0], lz = v[1] - vf * f[1];   // its speed along the car, and the slide across it
    const j = () => (rand() - 0.5) * 2;
    for (let e = 0; e < c; e++) { const t = 1 - rand(), bx = prev[0] + (cur[0] - prev[0]) * t, bz = prev[1] + (cur[1] - prev[1]) * t, mist = rand() < MIST, back = rear ? 0.35 : 0.2;
      const carry = 0.25 + 0.25 * rand(), side = 0.45 + 0.4 * rand(), upv = (rear ? 2.0 + 2.6 * rand() : 1.0 + 1.3 * rand()) * (0.6 + 0.4 * it);
      put(bx - ux * back + j() * 0.1, 0.06 + rand() * 0.18, bz - uz * back + j() * 0.1, vf * carry * f[0] + lx * side + j() * 0.7, upv, vf * carry * f[1] + lz * side + j() * 0.7, mist, k, it); }
  }
  function land(k, x, z) { const w = win[k]; w.n++; if (rand() * w.n < 1) { w.x = x; w.z = z; } landed++; }   // one of the landings, each as likely
  function sim(dt, cur, slipDeg, vel, f) {
    for (let j = n - 1; j >= 0; j--) { const o = j * F; P[o + 8] += dt;
      const kill = () => { n--; if (j !== n) P.copyWithin(o, n * F, n * F + F); };
      if (P[o + 8] >= P[o + 9]) { kill(); continue; }
      const d = 1 - P[o + 6] * dt; P[o + 3] *= d; P[o + 5] *= d; P[o + 4] = P[o + 4] * d - G * P[o + 7] * dt;
      P[o] += P[o + 3] * dt; P[o + 1] += P[o + 4] * dt; P[o + 2] += P[o + 5] * dt;
      if (P[o + 1] <= 0) { if (P[o + 13] === 0) land(P[o + 14], P[o], P[o + 2]); kill(); } }   // the water: the plane y = 0
    for (const r of rings) r[2] += dt;
    rings = rings.filter((r) => r[2] < SPLASH_LIFE);
    for (let k = 0; k < 4; k++) { const w = win[k]; w.t += dt;
      if (w.t >= SPLASH_WIN[cur[k] && cur[k][2] ? 1 : 0]) { if (w.n) { if (rings.length >= SPLASH_N) rings.shift(); rings.push([w.x, w.z, 0, Math.min(1, w.n / 10)]); } w.t = 0; w.n = 0; } }
    for (let k = 0; k < 4; k++) { if (!cur[k] || !vel[k]) continue;
      const it = intensity(slipDeg[k]) * speedFac(SHOWN_KMH), p = havePrev ? [prevW[k * 2], prevW[k * 2 + 1]] : cur[k];
      if (it > 0.02) emit(k, it, cur[k], p, vel[k], f, cur[k][2]); }
  }
  function step(dt, rec, m, past, tv, capturing) {
    if (!m || !m.cs || !m.echo || !rec || !rec.trail || rec.trail.length < 1) { up.count = dn.count = 0; return; }
    if (owner !== m) { if (owner) owner.splash = null; owner = m; n = 0; rings = []; win.forEach((w) => { w.t = w.n = 0; }); havePrev = false; simAccum = 0; lastTv = null; m.echo.add(up); m.echo.add(twin); }   // another car shown: its own spray
    past(rec, 0, PS); const c = Math.cos(PS[0]), s = Math.sin(PS[0]), f = [s, c], cur = [], slipDeg = [];
    m.cs.C.forEach((cc, q) => { if (!cc.from || !m.rs[q]) { cur[q] = null; return; } const w = m.rs[q];
      cur[q] = [tv.x + w[0] * c + w[1] * s, tv.z - w[0] * s + w[1] * c, w[1] * (m.fwd || 1) < 0];   // where its patch is in the water; is it a rear
      slipDeg[q] = (m.slips[q] || 0) * 180 / Math.PI; });
    for (let k = 0; k < 4; k++) if (cur[k] && havePrev && Math.hypot(cur[k][0] - prevW[k * 2], cur[k][1] - prevW[k * 2 + 1]) > 5) { n = 0; rings = []; havePrev = false; }   // a jump: start clean
    const cv = [0, 0];
    if (dt > 0) { simAccum += dt; let steps = 0;
      if (lastTv) { cv[0] = (tv.x - lastTv[0]) / dt; cv[1] = (tv.z - lastTv[1]) / dt; }   // the car's own travel this frame
      // each tyre's travel this frame, and its positions split over the sim's steps, so each step's drops are thrown along the path since the last
      const vel = [], from = [], to = cur;
      for (let k = 0; k < 4; k++) { from[k] = cur[k] ? (havePrev ? [prevW[k * 2], prevW[k * 2 + 1], cur[k][2]] : cur[k]) : null;
        vel[k] = cur[k] && havePrev ? [(cur[k][0] - from[k][0]) / dt, (cur[k][1] - from[k][1]) / dt] : null; }
      const total = Math.min(simAccum, SIM_STEP * SIM_MAX_CATCHUP); let done = 0;
      while (simAccum >= SIM_STEP && steps < SIM_MAX_CATCHUP) { done += SIM_STEP; const fr = Math.min(1, done / Math.max(total, 1e-6)), at = [];
        for (let k = 0; k < 4; k++) at[k] = to[k] ? [from[k][0] + (to[k][0] - from[k][0]) * fr, from[k][1] + (to[k][1] - from[k][1]) * fr, to[k][2]] : null;
        sim(SIM_STEP, at, slipDeg, vel, f); for (let k = 0; k < 4; k++) if (at[k]) { prevW[k * 2] = at[k][0]; prevW[k * 2 + 1] = at[k][1]; } havePrev = true;
        simAccum -= SIM_STEP; steps++; }
      if (steps >= SIM_MAX_CATCHUP) simAccum = 0; }
    made++; lastTv = [tv.x, tv.z]; m.splash = rings;
    // the draw: each drop where it is in the water less the travel (the echo group's frame), its motion past the car for its streak
    const A = aC.array, B = aB.array, V = aV.array;
    for (let j = 0; j < n; j++) { const o = j * F, tt = P[o + 8] / P[o + 9], mist = P[o + 13] === 1;
      const av = mist ? Math.min(1, tt / 0.12) * (1 - tt * tt) : Math.min(1, tt / 0.04);
      A.set([P[o] - tv.x, P[o + 1], P[o + 2] - tv.z, P[o + 10] * (mist ? 1 + tt * 1.5 : 1)], j * 4); B.set([av * P[o + 11], P[o + 12], tt, mist ? 1 : 0], j * 4);
      V.set([P[o + 3] - cv[0], P[o + 4], P[o + 5] - cv[1], 0], j * 4); }
    aC.needsUpdate = aB.needsUpdate = aV.needsUpdate = true; up.count = dn.count = n; up.visible = dn.visible = !capturing;
    if (!capturing) latest = piece;   // L361 two sets: the bench reads the piece last stepped (mirror.js steps the car shown last), not the last made
  }
  // L361 two sets: an env capture hides every set, a piece parked empty too (mirror.js cullAll), and shows it again after, so the compile still finds it
  const show = (v) => { up.visible = dn.visible = v; };
  const piece = { step, show, info: () => { let mist = 0; for (let j = 0; j < n; j++) if (P[j * F + 13] === 1) mist++;
      return { puffs: n, drops: n - mist, mist, rings: rings.length, landed, cap: CAP, bakeMs: +bakeMs.toFixed(1), frames: made }; },
    dispose() { up.removeFromParent(); twin.removeFromParent(); geo.dispose(); mUp.dispose(); mDn.dispose(); nTex.dispose(); if (owner) owner.splash = null; if (latest === piece) latest = null; } };
  latest = piece; return piece;
}
