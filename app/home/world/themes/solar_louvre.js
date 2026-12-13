// app/home/world/themes/solar_louvre.js (L362 C, the showroom concepts: exo_memory/loop/plan_showroom_concepts_2026-12-13.md; NOT for landing): THE
// LOUVRED CANOPY, one world of <t180-world> (world.js), selected by world: 'solar_louvre'. His 07:41: "an element of natural light coming from the sun,
// sun shafts and beams that illuminate parts of the show room, but as you move around, there is also the dedicated lights for each bay".
// (Marina One's ribbon louvres and terraced green heart, SESC Pompeia's raw concrete, Jewel Changi's rain vortex; research/showroom_solarpunk_brutalism_2026-12-13.md §3.4)
//
// THE RING IS og.js's, by import: og.build makes the turntables, the fixtures, the one bay light set, the glide and the SSR post, unchanged, and this
// file builds the room round it and returns og's world with its tick and place wrapped. What it adds, all made in code (no downloaded model or picture):
//   the shell   a closed drum of board-formed concrete (boards, seams, tie-holes, mottle), its roof a concrete slab with a round opening at the centre
//               and one band of ribbon louvres (fins on a pitch) north of the centre; the room's own light is a low ambient, so the beams read
//   the sun     one fixed direction (SUN), low enough to cross the room. Through the louvres it is combed into parallel sheets of lit air (additive
//               slabs, brighter edge-on, faded at the roof and toward the floor), and lands on the floor as the same stripes; leaves on the canopy
//               (a leaf-gap picture made on a canvas, komorebi) break both. On the chosen car the sun is a warm directional ACCENT under the bay light
//   the green   terraced planters stepping up behind the ring to the wall: concrete treads, terracotta lips, and fans of tropical leaves (instanced
//               cards, the leaf's outline cut in the shader)
//   the rain    a column of rain falling through the roof's opening at the centre into a round pool, lit warm where it crosses the sun's sheets
// The bay light is og's and wins: the room's environment is lowered (ENV), so the paint reflects the bay's bars, not the look's sky.
// W.solar (the measuring surface, for the stills): view('wide' | 'close' | null) moves the camera off the glide's place; info() the room's sizes.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import * as og from './og.js';
import { ringRadius, frameAt, slotPhi, toWorld, CAM_LOCAL, TARGET_LOCAL } from '../ringlayout.js';
const { Fn, If, Discard, uniform, float, vec2, vec3, uv, positionWorld, cameraPosition, normalize, normalWorld, dot, abs, fract, floor, sin, length, smoothstep,
  mix, pow, texture, hash, instanceIndex, mx_noise_float, atan, positionWorldDirection, exp } = TSL;

export const lens = { ...og.lens };
export const load = og.load;

// ---- the constants ----
const ROOM_H = 16, WALL_OUT = 24, AMB = 0.12, ENV = 0.75;            // m roof; m from the ring's circle to the wall; the room's own light; the environment's share
const SUN = new THREE.Vector3(0.42, -0.62, -0.66).normalize();       // the sun's travel (about 38 deg up)
const SUN_COL = [1.0, 0.80, 0.52], SUN_AIR = 0.11, SUN_FLOOR = 1.6, SUN_CAR = 1.4, BOUNCE_CAR = 6;   // its colour; the sheets' glow; on the floor; the car's accent
const BAND = { x0: -24, x1: 8, z0: 9, z1: 21, pitch: 1.0, open: 0.42 };   // the louvre band on the roof (m) and the fins' pitch; the open share of a pitch
const LEAF_SCALE = 9;                                                  // m of roof one leaf-gap picture covers
const RAIN_R = [1.5, 0.95], RAIN_A = 0.45, POOL_R = 3.4, HOLE_R = 3.2;  // the rain's two curtains (m); their glow; the pool; the roof's opening
const HAZE_K = 0.009, BOUNCE = 0.06, PATCH_R = 12;                     // the haze's density per m; the bounce's strength; its reach (m)
const TIERS = 4, TIER_IN = 13, TIER_H = 1.25, GREEN = 2.3;             // planter tiers; m from the ring's circle to the first; m a tier; the leaves' light

// a seeded random, so every still and every run draws the same room
const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// the canopy's leaves seen from below: white where the sun gets through, dark leaves over it (made on a canvas, tiled)
function leafGaps() {
  const n = 512, cv = new OffscreenCanvas(n, n), g = cv.getContext('2d'), r = rng(7);
  g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.filter = 'blur(2.5px)'; g.fillStyle = '#0a0a0a';
  for (let i = 0; i < 230; i++) {
    const x = r() * n, y = r() * n, a = r() * Math.PI, l = 18 + r() * 40, w = l * (0.3 + r() * 0.25);
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { g.beginPath(); g.ellipse(x + dx, y + dy, l, w, a, 0, 2 * Math.PI); g.fill(); }
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  return t;
}

export async function build(ctx) {
  const { scene, camera, N, chosen, W } = ctx;
  const w = await og.build(ctx);   // the ring, as og draws it
  const rr = ringRadius(N), Rw = rr + WALL_OUT, Y = ROOM_H;
  const PATCH = new THREE.Vector3(-8, Y, 15).addScaledVector(SUN, -Y / SUN.y);   // the band's centre on the roof, down the sun to the floor
  const uT = uniform(0), sunCol = vec3(...SUN_COL), leafTex = leafGaps(), room = new THREE.Group(); scene.add(room);

  // ---- the sun through the louvres: a floor or air point traced back up the sun's ray to the roof, and the light let through there ----
  const roofQ = (P) => { const t = P.y.sub(Y).div(SUN.y); return vec2(P.x.sub(t.mul(SUN.x)), P.z.sub(t.mul(SUN.z))); };
  const fallTo = (a, b, x) => float(1).sub(smoothstep(a, b, x));      // 1 under a, 0 past b
  const leafAt = (q) => texture(leafTex, q.div(LEAF_SCALE)).r;
  const inBand = (q) => smoothstep(BAND.x0, BAND.x0 + 1.5, q.x).mul(fallTo(BAND.x1 - 1.5, BAND.x1, q.x)).mul(smoothstep(BAND.z0, BAND.z0 + 0.6, q.y)).mul(fallTo(BAND.z1 - 0.6, BAND.z1, q.y));
  const sunAt = Fn(([q]) => {
    const g = fract(q.y.sub(BAND.z0).div(BAND.pitch)), h = BAND.open / 2;
    const slit = smoothstep(0.5 - h - 0.05, 0.5 - h + 0.03, g).mul(fallTo(0.5 + h - 0.03, 0.5 + h + 0.05, g));
    return slit.mul(inBand(q)).mul(leafAt(q));
  });

  // ---- board-formed concrete: boards 0.3 m, their seams, grain and tone, a tie-hole every 1.2 m by 0.9 m, a slow mottle ----
  const concrete = Fn(([u, v]) => {
    const bi = floor(v.div(0.3)), fv = fract(v.div(0.3));
    const tone = hash(bi.add(17.0)).mul(0.1).sub(0.05), grain = mx_noise_float(vec3(u.mul(0.9), v.mul(11), bi.mul(1.7))).mul(0.06);
    const mottle = mx_noise_float(vec3(u.mul(0.13), v.mul(0.13), 3.3)).mul(0.12), seam = smoothstep(0.0, 0.06, fv).mul(0.3).add(0.7);
    const tu = fract(u.div(1.2)).sub(0.5).mul(1.2), tv = fract(v.div(0.9).add(0.5)).sub(0.5).mul(0.9), hole = smoothstep(0.025, 0.045, length(vec2(tu, tv))).mul(0.6).add(0.4);
    return vec3(0.40, 0.385, 0.36).mul(float(1).add(tone).add(grain).add(mottle)).mul(seam).mul(hole);
  });
  // HAZE: the room's own surfaces fade toward a dim air colour with distance, more low down, warmer inside the sun's band (the sheets are the shafts)
  const hazeCol = vec3(0.075, 0.072, 0.066);
  const haze = (col, P) => { const d = length(P.sub(cameraPosition)), low = fallTo(0.0, Y, P.y).mul(0.6).add(0.4);
    const f = float(1).sub(exp(d.mul(-HAZE_K))).mul(low), warm = sunCol.mul(inBand(roofQ(P)).mul(0.05));
    return mix(col, hazeCol.add(warm), f); };
  // BOUNCE: the sun's floor patch throws a warm light back up, falling off with distance from its centre (no lightmap)
  const bounce = (P) => { const d = length(P.xz.sub(vec2(PATCH.x, PATCH.z))); return sunCol.mul(BOUNCE).mul(exp(d.mul(d).mul(-1 / (PATCH_R * PATCH_R)))); };
  const basic = (o = {}) => Object.assign(new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), o);
  const additive = () => basic({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });

  // ---- the shell: the drum wall, the roof with its opening and its louvre band, the fins ----
  const wallMat = basic(); wallMat.colorNode = Fn(() => { const P = positionWorld, u = atan(P.z, P.x).mul(Rw);
    return haze(concrete(u, P.y).mul(float(AMB).mul(float(1.6).sub(P.y.div(Y).mul(0.9)))).add(bounce(P).mul(fallTo(0.0, Y, P.y))), P); })();
  room.add(new THREE.Mesh(new THREE.CylinderGeometry(Rw, Rw, Y, 160, 1, true).translate(0, Y / 2, 0), wallMat));
  const roofMat = basic(); roofMat.colorNode = Fn(() => { const P = positionWorld;
    If(length(P.xz).lessThan(HOLE_R).or(inBand(P.xz).greaterThan(0.5)), () => { Discard(); });
    return haze(concrete(P.x, P.z).mul(AMB * 0.55), P); })();
  room.add(new THREE.Mesh(new THREE.CircleGeometry(Rw, 160).rotateX(Math.PI / 2).translate(0, Y, 0), roofMat));
  { const fins = [], nF = Math.round((BAND.z1 - BAND.z0) / BAND.pitch);
    for (let k = 0; k <= nF; k++) fins.push(new THREE.BoxGeometry(BAND.x1 - BAND.x0, 0.7, 0.14).translate((BAND.x0 + BAND.x1) / 2, Y - 0.2, BAND.z0 + k * BAND.pitch));
    const finMat = basic(); finMat.colorNode = Fn(() => haze(concrete(positionWorld.x, positionWorld.y.mul(7)).mul(AMB * 0.5), positionWorld))();
    room.add(new THREE.Mesh(mergeGeometries(fins, false), finMat)); }

  // ---- the sheets of lit air: one slab per gap in the fins, from the roof down the sun's ray to the floor ----
  { const L = -Y / SUN.y, pos = [], uvs = [], idx = [], nS = Math.round((BAND.z1 - BAND.z0) / BAND.pitch);
    for (let k = 0; k < nS; k++) {
      const z = BAND.z0 + (k + 0.5) * BAND.pitch, b = pos.length / 3;
      for (const [x, v] of [[BAND.x0, 0], [BAND.x1, 0], [BAND.x1, 1], [BAND.x0, 1]]) { pos.push(x + SUN.x * L * v, Y + SUN.y * L * v, z + SUN.z * L * v); uvs.push((x - BAND.x0) / (BAND.x1 - BAND.x0), v); }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(idx);
    const nrm = new THREE.Vector3(1, 0, 0).cross(SUN).normalize(), sheetMat = additive();
    sheetMat.colorNode = Fn(() => {
      const P = positionWorld, toC = cameraPosition.sub(P), V = normalize(toC), v = uv().y;
      const edgeOn = float(0.22).div(abs(dot(V, vec3(nrm.x, nrm.y, nrm.z))).max(0.22));   // a sheet's path through the eye's ray: longest edge-on
      const along = smoothstep(0.0, 0.08, v).mul(float(1).sub(v.mul(0.55))), near = smoothstep(1.5, 6.0, length(toC));
      const q = roofQ(P);
      return sunCol.mul(SUN_AIR).mul(leafAt(q)).mul(inBand(q)).mul(along).mul(near).mul(edgeOn);
    })();
    const sheets = new THREE.Mesh(geo, sheetMat); sheets.renderOrder = 10; sheets.frustumCulled = false; room.add(sheets); }

  // ---- the floor (og's): its light kept, a polished concrete's mottle and saw-cut joints laid over it, and the sun's stripes added ----
  let ground = null;
  scene.traverse((o) => { if (o.isMesh && o.geometry.type === 'CircleGeometry' && o.material.alphaMap && o.material.emissiveNode) ground = o; });
  if (!ground) throw new Error('solar_louvre: og\'s floor was not found');
  { const m = ground.material, was = m.emissiveNode;
    m.emissiveNode = Fn(() => { const P = positionWorld, j = fract(P.xz.div(6.0)).sub(0.5).abs().mul(6.0), joint = smoothstep(0.0, 0.035, j.x.min(j.y)).mul(0.25).add(0.75);
      const tone = mx_noise_float(vec3(P.xz.mul(0.18), 1.7)).mul(0.18).add(0.82);
      return was.mul(tone).mul(joint).add(sunCol.mul(sunAt(roofQ(P))).mul(SUN_FLOOR * 0.35).mul(tone)).add(bounce(P).mul(0.6)); })();
    m.needsUpdate = true; }

  // ---- the terraces: concrete treads stepping up to the wall, a terracotta planter lip on each, leaves in each ----
  const Ri = rr + TIER_IN, D = (Rw - 0.4 - Ri) / TIERS;
  { const prof = [new THREE.Vector2(Ri, 0)];
    for (let k = 0; k < TIERS; k++) { const h = (k + 1) * TIER_H; prof.push(new THREE.Vector2(Ri + k * D, h), new THREE.Vector2(Ri + (k + 1) * D, h)); }
    prof.push(new THREE.Vector2(Rw - 0.01, TIERS * TIER_H), new THREE.Vector2(Rw - 0.01, 0));
    const terMat = basic(); terMat.colorNode = Fn(() => { const P = positionWorld, r = length(P.xz), up = abs(normalWorld.y);
      return haze(concrete(atan(P.z, P.x).mul(r), P.y.add(r.mul(0.37))).mul(float(AMB).mul(mix(1.0, 1.7, up))).add(bounce(P)), P); })();
    room.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 200), terMat));
    const lips = [];
    for (let k = 0; k < TIERS; k++) { const r0 = Ri + k * D, h = (k + 1) * TIER_H;
      lips.push(new THREE.LatheGeometry([new THREE.Vector2(r0 - 0.02, h - 0.05), new THREE.Vector2(r0 - 0.02, h + 0.55), new THREE.Vector2(r0 + 0.38, h + 0.55), new THREE.Vector2(r0 + 0.38, h)], 200)); }
    const lipMat = basic(); lipMat.colorNode = Fn(() => { const P = positionWorld, r = length(P.xz), flute = sin(atan(P.z, P.x).mul(r).mul(9)).mul(0.08).add(0.92);
      return haze(vec3(0.52, 0.24, 0.13).mul(flute).mul(AMB * 1.5).mul(mix(1.0, 1.5, abs(normalWorld.y))).add(bounce(P).mul(0.8)), P); })();
    room.add(new THREE.Mesh(mergeGeometries(lips, false), lipMat)); }
  let leafCount = 0; const rainMeshes = [];
  { const fan = [];   // one plant: seven leaves on a fan, each a card 0.5 by 1.4 m from its base
    for (let i = 0; i < 7; i++) fan.push(new THREE.PlaneGeometry(0.5, 1.4).translate(0, 0.7, 0).rotateX(-0.35 - 0.5 * ((i * 3) % 7) / 7).rotateY((i / 7) * 2 * Math.PI + 0.3));
    const geo = mergeGeometries(fan, false), r = rng(11), at = [];
    for (let k = 0; k < TIERS; k++) { const rc = Ri + k * D + D * 0.55, h = (k + 1) * TIER_H, n = Math.floor((2 * Math.PI * rc) / 0.95);
      for (let i = 0; i < n; i++) { const a = ((i + r() * 0.8) / n) * 2 * Math.PI, rad = rc + (r() - 0.5) * D * 0.7, s = (0.7 + r() * r() * 1.9) * (r() < 0.16 ? 2.0 : 1) * (k === TIERS - 1 ? 1.3 : 1);
        at.push([Math.cos(a) * rad, h + 0.4, Math.sin(a) * rad, r() * 2 * Math.PI, s, 1 + r() * 0.5]); } }
    const leafMat = basic(); leafMat.colorNode = Fn(() => {
      const p = uv(), x = p.x.sub(0.5).abs(), y = p.y, half = pow(sin(y.mul(Math.PI)), float(0.7)).mul(0.48);
      If(x.greaterThan(half), () => { Discard(); });
      const hh = hash(instanceIndex.toFloat().add(3.1)), h2 = hash(instanceIndex.toFloat().mul(1.7).add(9.4));
      const base = mix(mix(vec3(0.025, 0.09, 0.03), vec3(0.07, 0.21, 0.05), hh), vec3(0.19, 0.29, 0.06), smoothstep(0.75, 0.95, h2));
      const rib = smoothstep(0.0, 0.035, x).mul(0.3).add(0.7), slit = smoothstep(0.0, 0.08, abs(fract(y.mul(5).add(x.mul(3))).sub(0.5))).mul(0.25).add(0.75);
      return haze(base.mul(rib).mul(slit).mul(float(AMB * GREEN).mul(mix(0.45, 1.5, y)).mul(mix(0.55, 1.35, abs(normalWorld.y)))).add(bounce(positionWorld).mul(0.5)), positionWorld);
    })();
    const im = new THREE.InstancedMesh(geo, leafMat, at.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), YA = new THREE.Vector3(0, 1, 0);
    at.forEach(([x, y, z, a, s, t], i) => { M.compose(P.set(x, y, z), Q.setFromAxisAngle(YA, a), S.set(s, s * t, s)); im.setMatrixAt(i, M); });
    im.frustumCulled = false; room.add(im); leafCount = at.length; }

  // ---- the rain: a pool at the centre, its curb, two curtains of falling drops from the roof's opening, the mist where they land ----
  { const curb = new THREE.LatheGeometry([new THREE.Vector2(POOL_R, 0.02), new THREE.Vector2(POOL_R, 0.4), new THREE.Vector2(POOL_R + 0.35, 0.4), new THREE.Vector2(POOL_R + 0.35, 0)], 120);
    const curbMat = basic(); curbMat.colorNode = Fn(() => concrete(atan(positionWorld.z, positionWorld.x).mul(POOL_R), positionWorld.y.mul(3)).mul(AMB * 1.3))();
    room.add(new THREE.Mesh(curb, curbMat));
    const poolMat = basic(); poolMat.colorNode = Fn(() => { const P = positionWorld, r = length(P.xz);
      const rip = pow(sin(r.mul(9).sub(uT.mul(5))).mul(0.5).add(0.5), float(6)).mul(fallTo(0.5, POOL_R, r).mul(0.7).add(0.3));
      const n = mx_noise_float(vec3(P.xz.mul(2.2), uT.mul(1.3))).mul(0.5).add(0.5);
      return vec3(0.015, 0.025, 0.03).add(vec3(0.5, 0.6, 0.7).mul(rip.mul(n).mul(0.08))).add(sunCol.mul(sunAt(roofQ(P))).mul(0.25)); })();
    room.add(new THREE.Mesh(new THREE.CircleGeometry(POOL_R, 96).rotateX(-Math.PI / 2).translate(0, 0.03, 0), poolMat));
    const rainMat = additive(); rainMat.colorNode = Fn(() => {
      const P = positionWorld, V = normalize(cameraPosition.sub(P)), K = 110, s = atan(P.z, P.x).mul(K / (2 * Math.PI)), col = floor(s), hh = hash(col.add(floor(length(P.xz)).mul(97)));   // per curtain: 0 inner, 1 outer
      const thin = fallTo(0.08, 0.3, fract(s).sub(0.5).abs()), f = fract(P.y.mul(hh.mul(0.1).add(0.16)).add(uT.mul(hh.mul(0.9).add(1.7))).add(hh.mul(13)));
      const drop = smoothstep(0.0, 0.03, f).mul(fallTo(0.05, 0.4, f)), edge = mix(0.45, 1.4, float(1).sub(abs(dot(V, normalWorld))));
      const fade = fallTo(Y - 3, Y, P.y).mul(smoothstep(0.0, 0.6, P.y));
      return vec3(0.55, 0.65, 0.8).mul(RAIN_A).add(sunCol.mul(sunAt(roofQ(P)).mul(2.2))).mul(drop).mul(thin).mul(edge).mul(fade);
    })();
    for (const rad of RAIN_R) { const m = rainMeshes[rainMeshes.push(new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.08, Y, 64, 1, true).translate(0, Y / 2, 0), rainMat)) - 1]; m.renderOrder = 11; room.add(m); }
    const mistMat = additive(); mistMat.colorNode = Fn(() => { const v = uv().y, V = normalize(cameraPosition.sub(positionWorld));
      return vec3(0.6, 0.7, 0.8).mul(0.05).mul(pow(float(1).sub(v), float(2))).mul(mix(0.3, 1.0, float(1).sub(abs(dot(V, normalWorld))))); })();
    const mist = rainMeshes[rainMeshes.push(new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.5, 1.8, 48, 1, true).translate(0, 0.9, 0), mistMat)) - 1]; mist.renderOrder = 12; room.add(mist); }

  // ---- the sun on the car: a warm directional accent (it reaches only what og's light set reaches: the chosen car and its deck, and the floor) ----
  const sun = new THREE.DirectionalLight(new THREE.Color(...SUN_COL), SUN_CAR); sun.position.set(-SUN.x * 60, -SUN.y * 60, -SUN.z * 60); scene.add(sun, sun.target);
  const bl = new THREE.PointLight(new THREE.Color(...SUN_COL), BOUNCE_CAR, 22, 1.5); bl.position.set(PATCH.x, 0.6, PATCH.z); scene.add(bl);   // the bounce, on the chosen car
  // the sky through the roof's openings: a warm daylight, brightest toward the sun (the look's picture is the ring's own, outdoors)
  scene.backgroundNode = Fn(() => { const d = normalize(positionWorldDirection), toSun = dot(d, vec3(-SUN.x, -SUN.y, -SUN.z)).max(0);
    return mix(vec3(0.9, 0.95, 1.05), vec3(1.0, 0.9, 0.7), toSun).mul(float(1.4).add(pow(toSun, float(8)).mul(4))); })();
  // THE PAINT REFLECTS THE ROOM: one capture from inside, above the pool (the rain hidden: the point is inside its curtains), made a PMREM once
  const hid = [...rainMeshes]; scene.traverse((o) => { if (o.isMesh && o.visible && o.material && o.material.mrtNode) hid.push(o); });
  for (const m of hid) m.visible = false;
  const envRT = new THREE.PMREMGenerator(ctx.renderer).fromScene(scene, 0.03, 0.1, 120, { position: new THREE.Vector3(0, 3.0, 0) });
  for (const m of hid) m.visible = true;
  scene.environmentNode = TSL.pmremTexture(envRT.texture);
  scene.environmentIntensity = ENV;   // the room's own capture, under the bay light

  // ---- the stills' views (W.solar), over the glide's place ----
  let view = null;
  W.solar = { view: (m) => { view = m || null; }, info: () => ({ rr: +rr.toFixed(2), wall: +Rw.toFixed(2), roof: Y, leaves: leafCount }) };
  const place = () => {
    w.place(); if (!view) return;
    const f = frameAt(slotPhi(chosen(), N), N), cam = toWorld(f, CAM_LOCAL), tg = toWorld(f, TARGET_LOCAL), d = new THREE.Vector3(cam[0] - tg[0], 0, cam[2] - tg[2]).normalize();
    if (view === 'wide') { camera.position.set(cam[0] + d.x * 5, 10.5, cam[2] + d.z * 5); camera.lookAt(tg[0] * 0.45, 2.8, tg[2] * 0.45); camera.fov = 48; }
    else { camera.position.set(tg[0] + (cam[0] - tg[0]) * 0.42, 2.35, tg[2] + (cam[2] - tg[2]) * 0.42); camera.lookAt(tg[0], 0.55, tg[2]); camera.fov = 32; }
    camera.updateProjectionMatrix();
  };
  const tick = (dt) => { uT.value += dt; w.tick(dt); };
  return { ...w, tick, place };
}
