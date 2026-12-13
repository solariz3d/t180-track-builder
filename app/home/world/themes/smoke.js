// smoke.js — THE BILLOWS (L361 smoke, C): Black Box's tyre smoke, ported whole to TSL, beside the lit streaks (mirror.js smokeOf/smokeStep, train 16),
// which stay as they are. His 18:54: "blackbox also had smoke but idk how much we could yoink"; his 18:56: "keep the lit streaks and add the new smoke too
// it looks sick". Black Box is his own project, so the design comes across as it is (blackbox/ui/smokesim.js, ui/glcore.js progSmoke, CHANGELOG 2026-07-22
// "well-lit soft particles, not raymarching"):
//   - soft camera-facing billboards; each samples a baked domain-warped fbm (bakeSmokeNoise: 256², three octaves, warped) in two rotated, scrolling UV
//     layers that move over its life, so every puff churns and its edge is carved by the noise
//   - motion: a baked 24³ curl-noise field (bakeCurl, Bridson 2007), relaxed into each puff's velocity, with buoyancy and drag; a fresh puff inherits
//     0.62 of its wheel's velocity (it stays round the tyre, then trails), plus a swirl round the wheel
//   - build-up: each wheel's slide accumulates (SLIDE_GAIN, SLIDE_TAU, SLIDE_MAX), so a held slide smokes more and fatter, and a ground haze lingers
//   - shading: half-Lambert against the key (from above here; from below in the water's image) plus a hemisphere ambient and the puff's own lower-half
//     shadow; premultiplied alpha, so no dark fringes; a soft fade where a puff meets the floor and the car (the scene's depth)
//   - the gate, the billows' only: Black Box's ui/carrender.js:279-281, none under 9° of slip, all of it by 23° (SMOKE_ON, SMOKE_RANGE), on each wheel's
//     angle off its own travel (wheelsteer.js slip)
//   - a fixed 60 Hz step with at most four catch-up steps (smokeStepAndDraw), so the cost does not grow with the screen's rate
// Left out, as ordered: the track collider (the floor here is the plane y = 0), the shared air grid (the air is still; the curl alone stirs it), the far
// cascades. Black Box's speed curve comes too (speedFac: 100 km/h about 10 %, 200 about 50 %, 400 and over all of it), read at SHOWN_KMH: without it this
// car's held slide filled the frame with smoke, and at the hub's own 20 m/s it gave none.
// The puffs live in the water (the travel's frame, mirror.js tv): drawn in the shown car's echo group at their place less the travel, so they stand where
// they were made as the car goes on. A twin under the water draws their image.
//
// billowsPiece({ THREE, TSL, uP, KEY, HAZE, TOP }) -> { step(dt, rec, m, past, tv, capturing), show(v), info(), dispose() }
//   step: once a frame from mirror.js tick, for the car shown (m = rec.mir); past(rec, ago, o) is mirror.js's pose reader

let latest = null;   // the piece last made, for a bench to read (current())
export const current = () => (latest ? latest.info() : null);
export const SMOKE_ON = 9, SMOKE_RANGE = 14;   // deg (Black Box ui/carrender.js:279-280)
export const speedFac = (kmh) => (kmh <= 100 ? 0.10 * (kmh / 100) : kmh <= 200 ? 0.10 + 0.40 * (kmh - 100) / 100 : kmh <= 400 ? 0.50 + 0.50 * (kmh - 200) / 200 : 1.0);   // Black Box smokesim.js smokeStep
export const intensity = (slipDeg) => Math.max(0, Math.min(1, (slipDeg - SMOKE_ON) / SMOKE_RANGE));

// his 00:47 (12-13): "needs to be a lot more smoke on increased angle, like BILLOWING": a bigger pool, more and fatter, denser, longer-lived puffs as the angle grows
// his 03:12 (12-13): subtle, never over the recursive trail and the tyre streaks: CAP 1600 -> 600, rate x0.4, SIZE 0.75 -> 0.5, growth 2.1 -> 1.3, rise 3.0 -> 1.6, life 2.4-4.2 -> 1.6-2.8 s
const CAP = 600, SIM_STEP = 1 / 60, SIM_MAX_CATCHUP = 4;
const CURL_G = 24, CURL_FREQ = 0.35, CURL_STR = 1.7, AIR_TURB = 0.35, WIND = [0.25, 0, 0.10];
const SLIDE_GAIN = 3.0, SLIDE_TAU = 0.5, SLIDE_MAX = 2.5, INH = 0.62;
const F = 16;   // floats a puff: x y z vx vy vz buoy drag curl relax age life size0 baseA seed (spare)
// GAIN 14 -> 7 -> 4 (his 02:50: "still a little too thick, it stops you from seeing the trail of cars behind")
// GAIN 14 -> 7 and a life of 2.4-4.2 s (was 3.4-6): his 01:33
const LEVEL = 0.78, SHADOW = 0.3, GAIN = 4, SIZE = 0.5;   // LEVEL, SHADOW: a puff's lit top and its underside, of the sky's own top and haze; SIZE: the hub's camera stands nearer the car than Black Box's chase camera, so its puffs are drawn smaller to stay puffs
const SHOWN_KMH = 240;   // the speed Black Box's curve is read at: the hub's 20-35 m/s is its display pace, not the speed the car stands for (at 20 m/s the curve gave 7 %, and no smoke showed)   // Black Box lit into an HDR buffer under ACES and fused overlapping puffs in a density pass (not ported); this world is brighter and white: its lit colour scaled to sit beside the streaks, and each puff's alpha raised so the cloud reads without the fusing pass

// ---- the baked assets (Black Box smokesim.js:61-110, as written) ----
function h2(ix, iy, P) { ix = ((ix % P) + P) % P; iy = ((iy % P) + P) % P; const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453; return n - Math.floor(n); }
function vn2(x, y, P) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h2(xi, yi, P), b = h2(xi + 1, yi, P), c = h2(xi, yi + 1, P), d = h2(xi + 1, yi + 1, P), p = a + (b - a) * u; return p + ((c + (d - c) * u) - p) * v; }
function fbm2(x, y) { let t = 0, amp = 0.5, fr = 4; for (let o = 0; o < 3; o++) { t += amp * vn2(x * fr, y * fr, fr); fr *= 2; amp *= 0.5; } return t; }
function warp2(x, y) { const qx = fbm2(x, y), qy = fbm2(x + 0.53, y + 0.13); return fbm2(x + 0.8 * qx, y + 0.8 * qy); }
export function bakeNoise(S = 256) { const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = Math.max(0, Math.min(255, Math.round(warp2(x / S, y / S) * 255))), o = (y * S + x) * 4; d[o] = d[o + 1] = d[o + 2] = v; d[o + 3] = 255; }
  return d; }
function h3(ix, iy, iz) { const n = Math.sin(ix * 127.1 + iy * 311.7 + iz * 74.7) * 43758.5453; return n - Math.floor(n); }
function vn3(x, y, z) { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf), c = (dx, dy, dz) => h3(xi + dx, yi + dy, zi + dz);
  const x00 = c(0, 0, 0) + (c(1, 0, 0) - c(0, 0, 0)) * u, x10 = c(0, 1, 0) + (c(1, 1, 0) - c(0, 1, 0)) * u, x01 = c(0, 0, 1) + (c(1, 0, 1) - c(0, 0, 1)) * u, x11 = c(0, 1, 1) + (c(1, 1, 1) - c(0, 1, 1)) * u;
  const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v; return y0 + (y1 - y0) * w; }
export function bakeCurl() { const G = CURL_G, e = 0.01, inv = 1 / (2 * e), f = new Float32Array(G * G * G * 3), psi = (x, y, z, s) => vn3(x + s * 17.3, y + s * 7.1, z + s * 23.9);
  for (let zi = 0; zi < G; zi++) for (let yi = 0; yi < G; yi++) for (let xi = 0; xi < G; xi++) { const x = xi / G * 4, y = yi / G * 4, z = zi / G * 4, o = (zi * G * G + yi * G + xi) * 3;
    f[o] = ((psi(x, y + e, z, 2) - psi(x, y - e, z, 2)) - (psi(x, y, z + e, 1) - psi(x, y, z - e, 1))) * inv;
    f[o + 1] = ((psi(x, y, z + e, 0) - psi(x, y, z - e, 0)) - (psi(x + e, y, z, 2) - psi(x - e, y, z, 2))) * inv;
    f[o + 2] = ((psi(x + e, y, z, 1) - psi(x - e, y, z, 1)) - (psi(x, y + e, z, 0) - psi(x, y - e, z, 0))) * inv; }
  return f; }
function curlAt(f, wx, wy, wz, out) { const G = CURL_G, m = (v) => (((v * CURL_FREQ) % G) + G) % G, gx = m(wx), gy = m(wy), gz = m(wz);
  const x0 = Math.floor(gx), y0 = Math.floor(gy), z0 = Math.floor(gz), xf = gx - x0, yf = gy - y0, zf = gz - z0, x1 = (x0 + 1) % G, y1 = (y0 + 1) % G, z1 = (z0 + 1) % G;
  const at = (xi, yi, zi, c) => f[(zi * G * G + yi * G + xi) * 3 + c], L = (a, b, t) => a + (b - a) * t;
  for (let c = 0; c < 3; c++) out[c] = L(L(L(at(x0, y0, z0, c), at(x1, y0, z0, c), xf), L(at(x0, y1, z0, c), at(x1, y1, z0, c), xf), yf),
    L(L(at(x0, y0, z1, c), at(x1, y0, z1, c), xf), L(at(x0, y1, z1, c), at(x1, y1, z1, c), xf), yf), zf);
  return out; }

export function billowsPiece({ THREE, TSL, uP, KEY, HAZE, TOP }) {
  if (!THREE || !TSL || !uP) throw new Error('BILLOWS: THREE, TSL and the presence uniform are needed');
  const { Fn, vec2, vec3, vec4, float, uniform, sin, cos, pow, max, length, smoothstep, mix, sqrt, abs, normalize, dot, positionGeometry, positionWorld,
    modelWorldMatrixInverse, cameraWorldMatrix, cameraFar, cameraNear, linearDepth, viewportLinearDepth, instancedDynamicBufferAttribute, texture, mrt, If, Discard } = TSL;
  const t0 = performance.now(), curl = bakeCurl(), nTex = new THREE.DataTexture(bakeNoise(), 256, 256, THREE.RGBAFormat);
  nTex.wrapS = nTex.wrapT = THREE.RepeatWrapping; nTex.magFilter = nTex.minFilter = THREE.LinearFilter; nTex.needsUpdate = true;
  const bakeMs = performance.now() - t0;
  const P = new Float32Array(CAP * F), acc = new Float32Array(4), prevW = new Float32Array(8), C3 = [0, 0, 0], PS = new Array(8).fill(0);
  let lastTv = null, n = 0, simAccum = 0, simT = 0, owner = null, havePrev = false, made = 0, rnd = 0x51f3c2a7;
  const rand = () => { rnd ^= rnd << 13; rnd ^= rnd >>> 17; rnd ^= rnd << 5; return (rnd >>> 0) / 4294967296; };

  // ---- the billboards: one instanced quad a puff; aC = centre (the echo group's frame) and size, aB = alpha, seed, life 0..1 ----
  const geo = new THREE.PlaneGeometry(2, 2), aC = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4), aB = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
  aC.setUsage(THREE.DynamicDrawUsage); aB.setUsage(THREE.DynamicDrawUsage);
  const iC = instancedDynamicBufferAttribute(aC), iB = instancedDynamicBufferAttribute(aB);
  const camR = cameraWorldMatrix.element(0).xyz, camU = cameraWorldMatrix.element(1).xyz, camB = cameraWorldMatrix.element(2).xyz;   // right, up, toward the eye
  const corner = positionGeometry.xy;
  const mat = (sgn) => {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide });   // premultiplied: three multiplies the colour by its alpha once at the output and blends ONE, ONE_MINUS_SRC_ALPHA
    // the quad faces the eye: its corners along the camera's right and up, carried into the group's frame (the twin's flip is in it)
    m.positionNode = iC.xyz.add(modelWorldMatrixInverse.mul(vec4(camR.mul(corner.x).add(camU.mul(corner.y)), 0)).xyz.mul(iC.w));
    const shade = Fn(() => {
      const r = length(corner), seed = iB.y, life = iB.z, ang = seed.mul(6.2831), ca = cos(ang), sa = sin(ang);
      const q = corner.mul(0.5).add(0.5), base = vec2(q.x.mul(ca).sub(q.y.mul(sa)), q.x.mul(sa).add(q.y.mul(ca))).add(seed.mul(7));
      const uv1 = base.add(vec2(0.03, -0.12).mul(life)), uv2 = base.mul(1.7).add(vec2(-0.07, 0.05).mul(life)).add(3.1);
      const nz = texture(nTex, uv1).r.mul(0.65).add(texture(nTex, uv2).r.mul(0.35));
      const e0 = smoothstep(1.0, 0.0, r.add(float(0.5).sub(nz).mul(0.35))), edge = e0.mul(e0);   // a soft blob, its rim carved by the noise
      const dens = edge.mul(float(0.6).add(nz.mul(0.4)));
      const N = normalize(camR.mul(corner.x).add(camU.mul(corner.y)).add(camB.mul(sqrt(max(float(1).sub(r.mul(r)), 0)))));
      // L361 billow (his 00:47, "like BILLOWING"): the warm pale colour sat at the white world's own brightness and vanished (the gold trail then took
      // its hue); grey with its own light and shade reads: lit where it faces the sky above (below, in the image), shadowed beneath, darker where thick
      const toSky = N.y.mul(sgn).mul(0.5).add(0.5), high = corner.y.mul(sgn).mul(0.5).add(0.5), lit = pow(max(toSky.mul(0.7).add(high.mul(0.3)), 0), 1.4);
      const col = mix(vec3(...HAZE).mul(SHADOW), vec3(...TOP).mul(LEVEL), lit).mul(float(0.8).add(nz.mul(0.35))).mul(float(1).sub(dens.mul(0.18)));
      const floorFade = smoothstep(0.0, 0.45, abs(positionWorld.y));   // where it meets the water
      const soft = viewportLinearDepth.sub(linearDepth()).mul(cameraFar.sub(cameraNear)).div(0.6).clamp(0, 1);   // where it meets the car
      const a = dens.clamp(0, 1).mul(iB.x).mul(GAIN).min(1).mul(floorFade).mul(soft).mul(uP);
      If(a.lessThan(0.06), () => { Discard(); });   // a thread of smoke no eye sees: dropped, so every fragment left marks the cover the same (below)
      return vec4(col, a);
    })();
    m.colorNode = shade.rgb; m.opacityNode = shade.a; m.lights = false; m.fog = false;
    // the scene pass's other targets (world.js setMRT) take no blending (three r187: only 'output' blends), so the last fragment written wins; this world
    // reads none of them (reflection.js post: output and depth). refl.b, which no surface writes, is set to 1 by every billow fragment kept: the cover,
    // whatever order the puffs are drawn in, so MIRROR's trail is not laid over the smoke (its gold took the smoke's place: the L361 billow find)
    m.mrtNode = mrt({ normal: vec4(0, 0, 0, 0), metalrough: vec4(0, 0, 0, 0), refl: vec4(0, 1, 1, 1) }); return m; };
  const mUp = mat(1), mDn = mat(-1);
  const up = new THREE.InstancedMesh(geo, mUp, CAP), dn = new THREE.InstancedMesh(geo, mDn, CAP), twin = new THREE.Group(); twin.scale.y = -1; twin.add(dn);
  for (const im of [up, dn]) { im.frustumCulled = false; im.count = 0; }
  up.renderOrder = 12; dn.renderOrder = 2;   // as the streaks: above the floor, and under it

  function oldest() { let b = 0, bt = -1; for (let j = 0; j < n; j++) { const o = j * F, tt = P[o + 10] / P[o + 11]; if (tt > bt) { bt = tt; b = j; } } return b; }
  function emit(k, it, build, cur, prev, vx, vz, fill, rearW, swirl) {
    const drive = Math.max(it, build * 0.6); if (drive <= 0.05) return;
    const rate = 0.4 * drive * 1.1 * SIM_STEP * 60 * (0.9 + 0.4 * build) * (1 + 2.5 * it) * rearW; let c = Math.floor(rate); if (rand() < rate - c) c++;
    const put = (x, y, z, wx, wy, wz, buoy, drag, cu, relax, life, size0, baseA) => { const o = (n < CAP ? n++ : oldest()) * F;   // full: the oldest gives way, so a puff is always born at the tyre
      P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = wx; P[o + 4] = wy; P[o + 5] = wz; P[o + 6] = buoy; P[o + 7] = drag; P[o + 8] = cu; P[o + 9] = relax;
      P[o + 10] = 0; P[o + 11] = life; P[o + 12] = size0; P[o + 13] = baseA; P[o + 14] = rand(); };
    for (let e = 0; e < c; e++) { const t = 1 - rand() * fill, bx = prev[0] + (cur[0] - prev[0]) * t, bz = prev[1] + (cur[1] - prev[1]) * t, ang = rand() * 6.283, jr = rand() * 0.08;
      put(bx + Math.cos(ang) * jr, 0.03, bz + Math.sin(ang) * jr, vx - Math.sin(ang) * swirl * 1.5 + Math.cos(ang) * 0.25, 0.5 + rand() * 0.5, vz + Math.cos(ang) * swirl * 1.5 + Math.sin(ang) * 0.25,
        1.6, 0.7, CURL_STR * 0.6, 1.4, 1.6 + rand() * 1.2, (0.38 + it * 1.0) * (1 + 0.7 * build), 0.15 + it * 0.32); }
    if (rand() < (0.06 + 0.18 * build) * rearW) { const t = 1 - rand() * fill, bx = prev[0] + (cur[0] - prev[0]) * t, bz = prev[1] + (cur[1] - prev[1]) * t, ang = rand() * 6.283, jr = rand() * 0.22;
      put(bx + Math.cos(ang) * jr, 0.02, bz + Math.sin(ang) * jr, vx * 0.7 + Math.cos(ang) * 0.25, 0.02, vz * 0.7 + Math.sin(ang) * 0.25, 0.05, 0.9, CURL_STR * 0.4, 0.6, 3.5 + rand() * 2.5, 0.8 + build * 1.2, 0.06); }
  }
  function sim(dt, m, cur, slipDeg, speed) {
    simT += dt;
    for (let j = n - 1; j >= 0; j--) { const o = j * F; P[o + 10] += dt;
      if (P[o + 10] >= P[o + 11]) { n--; if (j !== n) P.copyWithin(o, n * F, n * F + F); continue; }
      const cv = curlAt(curl, P[o] + simT * 0.6, P[o + 1], P[o + 2], C3), cu = P[o + 8] * AIR_TURB, relax = P[o + 9], drag = P[o + 7];
      P[o + 3] += (cv[0] * cu - P[o + 3]) * relax * dt + WIND[0] * dt; P[o + 5] += (cv[2] * cu - P[o + 5]) * relax * dt + WIND[2] * dt;
      P[o + 4] = P[o + 4] * (1 - drag * dt) + (cv[1] * cu * 0.4 + P[o + 6]) * dt; P[o + 3] *= 1 - drag * dt; P[o + 5] *= 1 - drag * dt;
      P[o] += P[o + 3] * dt; P[o + 1] += P[o + 4] * dt; P[o + 2] += P[o + 5] * dt;
      if (P[o + 1] < 0.02) { P[o + 1] = 0.02; if (P[o + 4] < 0) P[o + 4] = 0; } }   // the floor: the plane y = 0 (no collider, as ordered)
    const swirl = 0.8 + Math.min(speed / 20, 1.6);
    for (let k = 0; k < 4; k++) { if (!cur[k]) continue;
      const it = intensity(slipDeg[k]) * speedFac(SHOWN_KMH); acc[k] = Math.min(SLIDE_MAX, Math.max(0, acc[k] + it * SLIDE_GAIN * dt - acc[k] * dt / SLIDE_TAU));
      const c = cur[k], p = havePrev ? [prevW[k * 2], prevW[k * 2 + 1]] : c, vx = havePrev ? (c[0] - p[0]) / dt * INH : 0, vz = havePrev ? (c[1] - p[1]) / dt * INH : 0;
      emit(k, it, acc[k] / SLIDE_MAX, c, p, vx, vz, 1, c[2] ? 1.0 : 0.22, swirl); }
  }
  function step(dt, rec, m, past, tv, capturing) {
    if (!m || !m.cs || !m.echo || !rec || !rec.trail || rec.trail.length < 1) { up.count = dn.count = 0; return; }
    if (owner !== m) { owner = m; n = 0; acc.fill(0); havePrev = false; simAccum = 0; lastTv = null; m.echo.add(up); m.echo.add(twin); }   // another car shown: its own smoke
    past(rec, 0, PS); const c = Math.cos(PS[0]), s = Math.sin(PS[0]), cur = [], slipDeg = [];
    m.cs.C.forEach((cc, q) => { if (!cc.from || !m.rs[q]) { cur[q] = null; return; } const w = m.rs[q];
      cur[q] = [tv.x + w[0] * c + w[1] * s, tv.z - w[0] * s + w[1] * c, w[1] * (m.fwd || 1) < 0];   // where its patch is in the water; is it a rear
      slipDeg[q] = (m.slips[q] || 0) * 180 / Math.PI; });
    for (let k = 0; k < 4; k++) if (cur[k] && havePrev && Math.hypot(cur[k][0] - prevW[k * 2], cur[k][1] - prevW[k * 2 + 1]) > 5) { n = 0; havePrev = false; }   // a jump: start clean
    if (dt > 0) { simAccum += dt; let steps = 0; const speed = lastTv ? Math.hypot(tv.x - lastTv[0], tv.z - lastTv[1]) / dt : 0;   // the car's own speed, from its travel this frame
      // the wheels' positions this frame are split over the sim's steps, so each step's puffs are born along the path since the last
      const from = [], to = cur;
      for (let k = 0; k < 4; k++) from[k] = cur[k] ? (havePrev ? [prevW[k * 2], prevW[k * 2 + 1], cur[k][2]] : cur[k]) : null;
      const total = Math.min(simAccum, SIM_STEP * SIM_MAX_CATCHUP); let done = 0;
      while (simAccum >= SIM_STEP && steps < SIM_MAX_CATCHUP) { done += SIM_STEP; const f = Math.min(1, done / Math.max(total, 1e-6)), at = [];
        for (let k = 0; k < 4; k++) at[k] = to[k] ? [from[k][0] + (to[k][0] - from[k][0]) * f, from[k][1] + (to[k][1] - from[k][1]) * f, to[k][2]] : null;
        sim(SIM_STEP, m, at, slipDeg, speed); for (let k = 0; k < 4; k++) if (at[k]) { prevW[k * 2] = at[k][0]; prevW[k * 2 + 1] = at[k][1]; } havePrev = true;
        simAccum -= SIM_STEP; steps++; }
      if (steps >= SIM_MAX_CATCHUP) simAccum = 0; }
    made++; lastTv = [tv.x, tv.z];
    // the draw: each puff where it is in the water less the travel (the echo group's frame), at Black Box's size and fade
    const A = aC.array, B = aB.array;
    for (let j = 0; j < n; j++) { const o = j * F, tt = P[o + 10] / P[o + 11], av = Math.min(1, tt / 0.07) * Math.pow(1 - tt * tt * (3 - 2 * tt), 1.4);   // his 01:33 (12-13): "a little too thick now and doesnt evaporate naturally quick enough": thins from birth, not held opaque to the end
      A.set([P[o] - tv.x, P[o + 1], P[o + 2] - tv.z, P[o + 12] * (0.5 + P[o + 10] * 1.3) * SIZE], j * 4); B.set([av * P[o + 13], P[o + 14], tt, 0], j * 4); }
    aC.needsUpdate = aB.needsUpdate = true; up.count = dn.count = n; up.visible = dn.visible = !capturing;
    if (!capturing) latest = piece;   // L361 two sets: the bench reads the piece last stepped (mirror.js steps the car shown last), not the last made
  }
  // L361 two sets: an env capture hides every set, a piece parked empty too (mirror.js cullAll), and shows it again after, so the compile still finds it
  const show = (v) => { up.visible = dn.visible = v; };
  const piece = { step, show, info: () => ({ puffs: n, cap: CAP, bakeMs: +bakeMs.toFixed(1), build: [...acc].map((v) => +v.toFixed(2)), frames: made }),
    dispose() { up.removeFromParent(); twin.removeFromParent(); geo.dispose(); mUp.dispose(); mDn.dispose(); nTex.dispose(); if (latest === piece) latest = null; } };
  latest = piece; return piece;
}
