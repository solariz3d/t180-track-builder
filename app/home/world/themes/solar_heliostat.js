// app/home/world/themes/solar_heliostat.js (L362 E, a showroom CONCEPT, not for landing; exo_memory/loop/plan_showroom_concepts_2026-12-13.md): THE HELIOSTAT
// ATRIUM. His 07:41, 12-13: "There should be an element of natural light coming from the sun, sun shafts and beams that illuminate parts of the show room,
// but as you move around, there is also the dedicated lights for each bay"; his 17:15: "lets do it". After One Central Park's heliostat and the Salk's
// warm concrete: a closed board-formed concrete drum round the ring, warm pinkish, on a travertine floor, with living walls. The sun comes in at ONE
// opening, a skylight slot in the roof, as a shaft onto a mirror array hung under a cantilever over the ring's centre; the mirrors turn to send it on as
// a second beam onto the bay the camera is at. As the camera glides, the mirrors re-aim with it: the sun chooses the car.
//
// THE RING IS OG'S (themes/og.js, by import): the turntables, the fixtures, the one bay light set, the glide, the post. This file builds og's world and
// adds the room over it: og's ground is hidden (its floor here is the travertine), the environment is the room's own (one capture at build), and og's
// tick is wrapped to aim the mirrors. The bay light wins: og's bars and blades light the car as they do in og (their cables and housings give way to
// concrete pergolas, PERGOLA), and the sun is a warm accent (SUN.spot) on the car.
// Everything is made in code: no texture, model or plant is downloaded.
//
//   world: 'solar_heliostat' (world.js WORLDS, entry.js WORLDS_BUILT). The interface is og's (og.js header).
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { vec2, vec3, vec4, float, uniform, mrt, mix, smoothstep, clamp, max, min, abs, pow, exp, fract, floor, sin, length, dot, mx_noise_float, positionWorld,
  positionLocal, positionView, normalView, positionViewDirection, normalWorld, normalize, faceDirection, cameraPosition, uv, pmremTexture, color, fog } from '../../../vendor/three/build/three.tsl.js';
import * as og from './og.js';
import { ringRadius, H as DECK, R as DECK_R } from '../ringlayout.js';

export const lens = og.lens;
export const load = og.load;

// the room: the drum's radius past the ring, its height; the skylight slot, the array and its cantilever (m)
export const ROOM = { past: 16, height: 16, fins: 28, finW: 1.1, finD: 0.9 };
// the sun: from azimuth AZ (rad, round the ring, 0 = +x) at elevation EL; its colour (linear), the shaft's and the beam's brightness, the floor patch's
export const SUN = { az: 2.35, el: 0.96, col: [1.0, 0.74, 0.48], shaft: 0.11, beam: 0.16, patch: 2.4, spot: 900, spotAngle: 0.2 };
// the array: hung at Y under the cantilever's tip, R across, its mirrors' size; the beam's lag behind the camera's angle (s)
export const ARRAY = { y: 8.6, r: 2.6, w: 0.62, h: 0.42, lag: 0.35 };
// the ambient the room's surfaces show (the room is dark so the openings read), and the green
export const AMBIENT = { wall: 0.055, floor: 0.05, sky: 0.10 };
// the addendum's terms (the chair, 23:38Z, from his 17:36 link): HAZE a faint height fog (density per m, its height scale, how much); CONTACT a dark blob
// under each car on its deck (its reach past the car's footprint, its darkness); BOUNCE the sun's patch lighting the room and the car's underside warm
export const HAZE = { density: 0.012, height: 4.5, amount: 0.55, col: [0.10, 0.075, 0.06] };
// CONTACT is OFF (on: false): og's deck already darkens under the car (its footprint AO, og.js deckFor), and a blob over it, drawn after the deck, replaces the deck's
// reflection inputs (the scene pass's attachments are written, not blended) in its whole quad: the hs2 stills showed its square
export const CONTACT = { on: false, reach: [1.3, 1.18], dark: 0.72 };
export const BOUNCE = { floor: 0.16, light: 6, reach: 9 };
// the planted panels: how many round the drum, each W wide and H high from Y0, and its plants (clumps) per square metre
export const GREEN = { panels: 14, w: 6.4, h: 7.6, y0: 0.7, clumps: 5.2, light: 3.2 };   // w is the most: a panel is held between two fins (see the panels)
// THE RING IS FREE (the chair's 01:27Z, his 19:26): over each bay a cast-concrete pergola, two beams each on one pier, carries the bay's two light strips, cantilevered from one pier at the bay's far end,
// where og hung them on 12 m cables; PIER and BEAM their sections (m), the beams' depth below the strips' housings
export const PERGOLA = { pier: 0.34, beamW: 0.5, beamD: 0.42, past: 0.45 };

const lin = (h) => new THREE.Color(h);   // a hex as linear (three's Color takes sRGB hex to linear)
// (the hs2 stills: refl 0 drew the beams and the blobs BLACK, since og's post multiplies the colour by refl's second channel, its AO; that channel is 1 here)
const ZERO_MRT = () => mrt({ normal: vec4(0, 0, 0, 0), metalrough: vec4(0, 0, 0, 0), refl: vec4(0, 1, 0, 0) });   // an added glow writes nothing to the pass's other outputs (turbine.js)

// board-formed concrete, warm pinkish: horizontal boards (each its own tone), the grain along them, tie-holes on a grid. p: the wall's (along, up) in m
function concrete(p, base) {
  const board = floor(p.y.div(0.28)), tone = mx_noise_float(vec3(board.mul(3.1), 0.5, 7)).mul(0.09);
  const grain = mx_noise_float(vec3(p.x.mul(0.6), p.y.mul(14), 3)).mul(0.035).add(mx_noise_float(vec3(p.x.mul(5), p.y.mul(2), 1)).mul(0.03));
  const seam = smoothstep(0.0, 0.035, abs(fract(p.y.div(0.28)).sub(0.5)).mul(-1).add(0.5)).mul(0.08).add(0.92);
  const tx = fract(p.x.div(1.2)).sub(0.5), ty = fract(p.y.div(0.84).add(0.5)).sub(0.5), hole = smoothstep(0.035, 0.05, length(vec2(tx.mul(1.2), ty.mul(0.84))));
  const stain = mx_noise_float(vec3(p.x.mul(0.15), p.y.mul(0.35), 11)).mul(0.08);
  return base.mul(float(1).add(tone).add(grain).add(stain)).mul(seam).mul(mix(float(0.35), float(1), hole));
}
// travertine: cream with soft bands and pits, laid in 1.8 m slabs
function travertine(p) {
  const band = mx_noise_float(vec3(p.x.mul(0.25), p.y.mul(2.2), 5)).mul(0.07), pit = smoothstep(0.55, 0.7, mx_noise_float(vec3(p.x.mul(9), p.y.mul(9), 2))).mul(0.18);
  const jx = abs(fract(p.x.div(1.8)).sub(0.5)), jy = abs(fract(p.y.div(0.9)).sub(0.5)), joint = smoothstep(0.497, 0.5, max(jx, jy)).mul(0.3);
  return vec3(0.74, 0.64, 0.54).mul(float(1).add(band).sub(pit).sub(joint));
}

export async function build(ctx) {
  const { renderer, scene, camera, N, NO_LIGHTS, slots, cleanup } = ctx;
  const world = await og.build(ctx);
  const rr = ringRadius(N), RS = rr + ROOM.past, HS = ROOM.height;
  const sunTo = new THREE.Vector3(Math.cos(SUN.az) * Math.cos(SUN.el), Math.sin(SUN.el), Math.sin(SUN.az) * Math.cos(SUN.el));   // toward the sun
  const sunCol = new THREE.Color(...SUN.col);
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const add = (o) => { scene.add(o); return o; };

  // ---- og's ground hidden: the room's floor is this one ----
  scene.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.type === 'CircleGeometry') o.visible = false; });
  scene.backgroundNode = color(0x0b0807);

  // ---- the uniforms the frame moves: the beam's target on the floor, the lit bay, the pool's power ----
  const uT = uniform(new THREE.Vector3(0, 0, rr)), uLit = uniform(new THREE.Vector3(0, 0, rr)), uPool = uniform(1);

  // ---- the floor: travertine, lit by the room's ambient, the lit bay's pool and the sun's patch where the beam lands ----
  const floorMat = keep(new THREE.MeshBasicNodeMaterial());
  { const p = positionWorld.xz, dT = length(p.sub(vec2(uT.x, uT.z))), dL = length(p.sub(vec2(uLit.x, uLit.z)));
    const patch = exp(dT.mul(dT).div(-2 * 2.6 * 2.6)).mul(SUN.patch).add(exp(dT.div(-6)).mul(BOUNCE.floor)), pool = exp(dL.mul(dL).div(-2 * 5.5 * 5.5)).mul(0.55).mul(uPool);
    const sky = exp(length(p.sub(vec2(sunTo.x, sunTo.z).mul(-6))).div(-14)).mul(0.08);   // a little of the shaft's spill round the centre
    floorMat.colorNode = travertine(p).mul(vec3(AMBIENT.floor).add(vec3(...SUN.col).mul(patch.add(sky))).add(vec3(1.0, 0.96, 0.9).mul(pool))); }
  add(new THREE.Mesh(keep(new THREE.CircleGeometry(RS, 160).rotateX(-Math.PI / 2)), floorMat)).position.y = -0.002;

  // ---- the drum: board-formed concrete, warm pinkish; fins round it; the roof with its skylight slot ----
  const wallMat = keep(new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide }));
  const wallBase = vec3(0.60, 0.47, 0.44);
  { const along = uv().x.mul(2 * Math.PI * RS), up = positionWorld.y;
    const lightUp = smoothstep(HS * 0.35, HS, up).mul(AMBIENT.sky);   // the roof's slot lights the drum's top a little
    const dT = length(positionWorld.xz.sub(vec2(uT.x, uT.z))), spill = exp(dT.div(-7)).mul(0.25).mul(smoothstep(6, 0, up));
    wallMat.colorNode = concrete(vec2(along, up), wallBase).mul(vec3(AMBIENT.wall).add(lightUp).add(vec3(...SUN.col).mul(spill))); }
  add(new THREE.Mesh(keep(new THREE.CylinderGeometry(RS, RS, HS, 192, 1, true)), wallMat)).position.y = HS / 2;
  // fins: concrete blades standing off the wall, one mesh for all
  { const fin = keep(new THREE.BoxGeometry(ROOM.finW, HS, ROOM.finD)), finMat = keep(new THREE.MeshBasicNodeMaterial());
    finMat.colorNode = concrete(vec2(positionWorld.x.add(positionWorld.z), positionWorld.y), wallBase.mul(1.05)).mul(vec3(AMBIENT.wall * 1.15).add(smoothstep(HS * 0.4, HS, positionWorld.y).mul(AMBIENT.sky)));
    const fins = new THREE.InstancedMesh(fin, finMat, ROOM.fins), m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let k = 0; k < ROOM.fins; k++) { const a = (2 * Math.PI * (k + 0.5)) / ROOM.fins; q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a + Math.PI / 2);
      m.compose(new THREE.Vector3(Math.cos(a) * (RS - ROOM.finD / 2), HS / 2, Math.sin(a) * (RS - ROOM.finD / 2)), q, new THREE.Vector3(1, 1, 1)); fins.setMatrixAt(k, m); }
    add(fins); }
  // the roof: a dark concrete lid with coffers' shading, and the slot the sun comes through (the slot's place: where the shaft from the array meets the roof)
  const arrayAt = new THREE.Vector3(0, ARRAY.y, 0), slotAt = arrayAt.clone().addScaledVector(sunTo, (HS - ARRAY.y) / sunTo.y);
  { const roofMat = keep(new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })), p = positionWorld.xz;
    const cof = smoothstep(0.42, 0.5, max(abs(fract(p.x.div(3)).sub(0.5)), abs(fract(p.y.div(3)).sub(0.5)))).mul(0.5).add(0.5);
    const near = exp(length(p.sub(vec2(slotAt.x, slotAt.z))).div(-4)).mul(0.35);   // the slot's daylight on the lid round it
    roofMat.colorNode = concrete(p, wallBase.mul(0.8)).mul(cof).mul(vec3(AMBIENT.wall * 0.8).add(vec3(0.9, 0.85, 0.8).mul(near)));
    const roof = add(new THREE.Mesh(keep(new THREE.CircleGeometry(RS, 128).rotateX(Math.PI / 2)), roofMat)); roof.position.y = HS;
    // the slot: the sky seen through it, bright
    const skyMat = keep(new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })); skyMat.colorNode = vec3(1.0, 0.9, 0.75).mul(6); skyMat.fog = false;
    const slot = add(new THREE.Mesh(keep(new THREE.PlaneGeometry(3.2, 7.5).rotateX(Math.PI / 2)), skyMat)); slot.position.set(slotAt.x, HS - 0.01, slotAt.z); slot.rotation.y = -SUN.az; }
  // the cantilever: a deep concrete beam from the drum (on the side away from the sun) to the ring's centre, the array hung under its tip
  { const len = RS - 1, beamMat = keep(new THREE.MeshBasicNodeMaterial());
    beamMat.colorNode = concrete(vec2(positionWorld.x.add(positionWorld.z), positionWorld.y.mul(1.0)), wallBase.mul(0.95)).mul(vec3(AMBIENT.wall * 1.3).add(exp(length(positionWorld.xz).div(-3)).mul(0.5)));
    const beam = add(new THREE.Mesh(keep(new THREE.BoxGeometry(len, 1.6, 2.4)), beamMat)); const away = SUN.az + Math.PI;
    beam.position.set(Math.cos(away) * len / 2, ARRAY.y + 1.6, Math.sin(away) * len / 2); beam.rotation.y = -away;
    const hub = add(new THREE.Mesh(keep(new THREE.CylinderGeometry(ARRAY.r + 0.4, ARRAY.r + 0.6, 0.5, 48)), beamMat)); hub.position.set(0, ARRAY.y + 0.95, 0); }
  // ---- the free ring: og's cables and strip housings give way to a pergola per bay (the strips, their light and their switching are og's, unchanged) ----
  { const pergMat = keep(new THREE.MeshBasicNodeMaterial()), p = positionWorld;
    const dL = length(p.xz.sub(vec2(uLit.x, uLit.z))), pool = exp(dL.mul(dL).div(-2 * 4 * 4)).mul(0.22).mul(uPool).mul(smoothstep(4.2, 0.5, p.y));
    pergMat.colorNode = concrete(vec2(p.x.add(p.z), p.y), wallBase.mul(1.08)).mul(vec3(AMBIENT.wall * 1.4).add(vec3(1.0, 0.96, 0.9).mul(pool)).add(smoothstep(0, -1, normalWorld.y).mul(0.02)));
    const pierG = keep(new THREE.BoxGeometry(PERGOLA.pier, 1, PERGOLA.pier)), beamG = keep(new THREE.BoxGeometry(PERGOLA.beamW, PERGOLA.beamD, 1));
    // og merges every housing into one mesh at build (og.js, "the housings never change"): its cables (y 3.6-15.6) and the strips' shells (3.5-3.63) are cut
    // out of it, every triangle wholly above CUT_Y; the blades' backs (to 3.32) and feet stay. The strips themselves (og's emitters, 0.34 x 6.4 planes) stay
    const CUT_Y = 3.45, bars = [];
    scene.updateMatrixWorld(true);
    for (const o of [...scene.children]) { if (!o.isMesh || !o.geometry || o.geometry.parameters) continue; const g = o.geometry; g.computeBoundingBox();
      if (!(g.boundingBox.max.y > 15 && g.boundingBox.min.y < 0.1)) continue;   // the merged housings: from the floor to the cables' tops
      const pos = g.attributes.position, idx = g.index ? g.index.array : null, n = idx ? idx.length : pos.count, keepI = [];
      for (let t = 0; t < n; t += 3) { const v = [0, 1, 2].map((k) => (idx ? idx[t + k] : t + k)); if (v.every((k) => pos.getY(k) > CUT_Y)) continue; keepI.push(...v); }
      const ng = g.clone(); ng.setIndex(keepI); o.geometry = keep(ng); world.housingCut = (n - keepI.length) / 3; }
    scene.traverse((o) => { const p = o.isMesh && o.geometry && o.geometry.type === 'PlaneGeometry' && o.geometry.parameters;
      if (p && Math.abs(p.width - 0.34) < 1e-6 && Math.abs(p.height - 6.4) < 1e-6) bars.push(o); });
    for (const bar of bars) { const P = bar.parent, x = bar.position.x, top = bar.position.y + 0.125, len = bar.geometry.parameters.height + 0.1 + 2 * PERGOLA.past;
      const b = new THREE.Mesh(beamG, pergMat); b.position.set(x, top + PERGOLA.beamD / 2 - 0.02, 0); P.add(b);
      // one pier each, at the bay's far end (-z; its camera is at +z), clear of the turning deck; the beam cantilevers over the car from it
      const zc = -(DECK_R + 0.15 + PERGOLA.pier / 2), h = top + PERGOLA.beamD, q = new THREE.Mesh(pierG, pergMat); q.scale.y = h; q.position.set(x, h / 2, zc); P.add(q);
      b.scale.z = len / 2 - zc + PERGOLA.pier / 2; b.position.z = (len / 2 + zc - PERGOLA.pier / 2) / 2; }
    world.pergolas = bars.length; }

  // ---- the array: mirrors in a disc under the cantilever's tip, each turned every frame to send the sun to the beam's target ----
  const mirrorPos = [];
  for (let ring = 0, n = 0; ring <= 3; ring++) { const k = ring === 0 ? 1 : ring * 6; for (let j = 0; j < k; j++) { const a = (2 * Math.PI * j) / k + ring * 0.3, r = (ring / 3) * ARRAY.r;
    mirrorPos.push(new THREE.Vector3(Math.cos(a) * r, ARRAY.y + 0.2 - ring * 0.08, Math.sin(a) * r)); n++; } }
  const mirrorMat = keep(new THREE.MeshStandardNodeMaterial({ color: 0xd8cfc4, metalness: 1, roughness: 0.06 }));
  mirrorMat.lightsNode = NO_LIGHTS;
  mirrorMat.emissiveNode = vec3(...SUN.col).mul(pow(max(normalView.y.mul(-1), 0), 0.5).mul(0.9).add(0.15));   // the sun on their faces
  const mirrors = add(new THREE.InstancedMesh(keep(new THREE.BoxGeometry(ARRAY.w, 0.035, ARRAY.h)), mirrorMat, mirrorPos.length));
  mirrors.frustumCulled = false;
  const mm = new THREE.Matrix4(), mq = new THREE.Quaternion(), Yup = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3(), toT = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const aim = (T) => { for (let k = 0; k < mirrorPos.length; k++) { toT.copy(T).sub(mirrorPos[k]).normalize(); nrm.copy(sunTo).add(toT).normalize(); mq.setFromUnitVectors(Yup, nrm);
    mm.compose(mirrorPos[k], mq, one); mirrors.setMatrixAt(k, mm); } mirrors.instanceMatrix.needsUpdate = true; };

  // ---- the beams: the sun's shaft (slot to array) and the mirrors' beam (array to the bay), additive, soft at the edges, fading along, with dust ----
  const beamMat = (gain, rFrom, rTo) => {
    const m = keep(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    const edge = pow(abs(dot(normalView, positionViewDirection)), 1.6), t = positionLocal.y.add(0.5);   // t: 0 at the source, 1 at the far end
    const dust = mx_noise_float(positionWorld.mul(vec3(0.9, 0.35, 0.9))).mul(0.35).add(mx_noise_float(positionWorld.mul(4)).mul(0.12)).add(0.85);
    const ends = smoothstep(0, 0.06, t).mul(smoothstep(1, 0.8, t));
    m.fog = false;
    m.colorNode = vec4(vec3(...SUN.col).mul(edge).mul(dust).mul(ends).mul(gain), 1); m.mrtNode = ZERO_MRT();
    return m; };
  const cone = (rTop, rBot) => keep(new THREE.CylinderGeometry(rTop, rBot, 1, 40, 1, true).rotateX(Math.PI));   // y from +0.5 (source) to -0.5, flipped: source at -0.5
  const shaft = add(new THREE.Mesh(cone(1.5, ARRAY.r + 0.2), beamMat(SUN.shaft))), beam = add(new THREE.Mesh(cone(ARRAY.r * 0.9, 2.6), beamMat(SUN.beam)));
  shaft.frustumCulled = beam.frustumCulled = false; shaft.renderOrder = beam.renderOrder = 11;
  const span = (mesh, from, to) => { const d = new THREE.Vector3().subVectors(to, from), L = d.length(); mesh.position.copy(from).addScaledVector(d, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); mesh.scale.set(1, L, 1); };
  span(shaft, slotAt, arrayAt);

  // ---- the sun on the car: a warm spot from the array onto the beam's target (the accent; og's bay light is the key) ----
  const spot = new THREE.SpotLight(sunCol, SUN.spot, 0, SUN.spotAngle, 0.7, 2); spot.position.copy(arrayAt); add(spot); add(spot.target);
  // BOUNCE: the patch's light thrown back up, a warm point low over it (lights only the lit car: every other material is NO_LIGHTS, og.js)
  const bounce = add(new THREE.PointLight(sunCol, BOUNCE.light, BOUNCE.reach, 2));

  // ---- HAZE: a faint height fog, thickest low and far, so the shafts stand in air (the beams and the sky take none) ----
  { const d = length(positionView), y = max(positionWorld.y, 0), f = float(1).sub(exp(d.mul(-HAZE.density))).mul(exp(y.div(-HAZE.height))).mul(HAZE.amount);
    scene.fogNode = fog(vec3(...HAZE.col), clamp(f, 0, 1)); }

  // ---- CONTACT: a soft dark blob on each deck under its car, turning with it, sized by the car's footprint each frame (slot.half) ----
  const blobMat = keep(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }));
  { const q = uv().sub(0.5).mul(2), e = length(q), a = smoothstep(1, 0.25, e).mul(CONTACT.dark);
    blobMat.colorNode = vec4(0, 0, 0, a); blobMat.mrtNode = ZERO_MRT(); blobMat.fog = false; blobMat.lightsNode = NO_LIGHTS; }
  const blobGeo = keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const blobs = (CONTACT.on ? slots : []).map((sl) => { const b = new THREE.Mesh(blobGeo, blobMat); b.position.y = DECK + 0.004; b.renderOrder = 1; sl.turn.add(b); return b; });
  const sizeBlobs = () => blobs.forEach((b, k) => { const sl = slots[k]; const h = sl.half.value; blobs[k].visible = h.x > 0.05; blobs[k].scale.set(2 * h.x * CONTACT.reach[0], 1, 2 * h.y * CONTACT.reach[1]); });

  // ---- the living walls (the chair's 01:27Z, his 19:26 on the Louvre's: "way too cartoonish"): planted panels on the drum between the fins, made as
  // plants, not a scatter. Each panel is a dark felt substrate with clumps on it, a clump one plant of one of four kinds: a broad glossy leaf
  // (philodendron-like), a narrow one, a fern (fronds of paired pinnae, arching out and down) and a small trailing one, which also hangs in strands
  // from the panel's lower edge. Leaf size varies within a kind (and with the clump's age), tone varies by leaf (olive, deep, blue-green, a yellowed
  // or old one), all darker and less saturated than a picture's green; each leaf is shaded by the sun's patch with its light seen THROUGH it when it is
  // behind the leaf (the translucency), the slot's sky from above, a sheen at grazing, and darker the deeper it sits in its clump and toward the wall
  { let seed = 0x5eed1e5; const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
    // a leaf blade: rows along its length t (0 base .. 1 tip), each row edge-mid-edge; the half-width by shape(t), the edges raised by FOLD (the midrib's
    // fold), the blade curled back by CURL toward the tip. Base at the origin, tip along +y, face toward +z. uv: u across (0.5 the midrib), v along
    const blade = (shape, rows, fold, curl, w) => { const P = [], U = [], I = [];
      for (let r = 0; r <= rows; r++) { const t = r / rows, hw = w * shape(t), y = t, z = curl * t * t;
        P.push(-hw, y, z + fold * hw, 0, y, z, hw, y, z + fold * hw); U.push(0, t, 0.5, t, 1, t); }
      for (let r = 0; r < rows; r++) { const a = 3 * r, b = 3 * (r + 1); I.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return keep(g); };
    // a fern frond: a rachis (a thin strip) with PAIRS of pinnae, each a narrow blade swept toward the tip, shorter toward both ends; arched back by CURL
    const frond = (pairs) => { const P = [], U = [], I = []; const quad = (pts, uvs) => { const o = P.length / 3; for (const p of pts) P.push(...p); U.push(...uvs); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
      const at = (t) => [0, t, 0.35 * t * t];
      for (let k = 0; k < 10; k++) { const a = at(k / 10), b = at((k + 1) / 10); quad([[a[0] - 0.006, a[1], a[2]], [a[0] + 0.006, a[1], a[2]], [b[0] + 0.004, b[1], b[2]], [b[0] - 0.004, b[1], b[2]]], [0.45, 0, 0.55, 0, 0.55, 1, 0.45, 1]); }
      for (let k = 1; k <= pairs; k++) { const t = 0.08 + 0.88 * (k / pairs), L = 0.16 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.7) + 0.02, base = at(t);
        for (const s of [-1, 1]) { const sw = 0.6;   // swept toward the tip
          const tip = [base[0] + s * L * Math.cos(sw * 0.5), base[1] + L * Math.sin(sw), base[2] + 0.02], wd = 0.018 * (L / 0.18) + 0.006;
          quad([base, [base[0] + s * wd * 0.2, base[1] + wd, base[2] + 0.004], tip, [base[0] + s * L * 0.5, base[1] + L * 0.25 - wd * 0.6, base[2] + 0.012]], [0.5, 0, 0.5, 0.2, s < 0 ? 0 : 1, 1, s < 0 ? 0.1 : 0.9, 0.6]); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return keep(g); };
    const KINDS = {
      broad: { geo: blade((t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.85) * (0.82 + 0.18 * Math.min(1, t * 6)), 12, 0.22, -0.28, 0.36), len: [0.34, 0.80], per: [5, 11], spread: 1.25, tone: [0.9, 1.0, 0.8] },
      narrow: { geo: blade((t) => Math.pow(Math.sin(Math.PI * t), 1.3), 10, 0.35, -0.45, 0.11), len: [0.25, 0.55], per: [9, 18], spread: 1.6, tone: [1.0, 1.05, 0.85] },
      fern: { geo: frond(11), len: [0.45, 0.95], per: [8, 15], spread: 2.4, tone: [1.15, 1.2, 0.8] },
      small: { geo: blade((t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.75), 6, 0.15, -0.2, 0.42), len: [0.06, 0.13], per: [26, 50], spread: 0.9, tone: [0.95, 1.0, 0.9] },
    };
    // the leaf tones (linear): olive, deep, blue-green, a yellowed one, an old one; weights
    const TONES = [[[0.050, 0.068, 0.028], 0.42], [[0.026, 0.040, 0.019], 0.26], [[0.032, 0.056, 0.046], 0.17], [[0.088, 0.090, 0.034], 0.10], [[0.078, 0.052, 0.028], 0.05]];
    const tone = () => { let r = rnd(); for (const [c, w] of TONES) { if ((r -= w) <= 0) return c; } return TONES[0][0]; };
    const uPatch = uT;   // the sun's patch on the floor: the light the walls see most
    const leafMat = () => { const m = keep(new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })), p = positionWorld;
      const nf = normalize(normalWorld).mul(faceDirection), V = normalize(cameraPosition.sub(p));
      const toP = vec3(uPatch.x, 0.6, uPatch.z).sub(p), dP = length(toP), Lp = toP.div(dP), fall = exp(dP.div(-16)).mul(SUN.patch * 0.9);
      const diff = max(dot(nf, Lp), 0).mul(fall), through = pow(max(dot(nf, Lp).negate(), 0), 1.5).mul(fall).mul(0.85);
      const sky = nf.y.mul(0.5).add(0.5).mul(smoothstep(HS * 0.2, HS, p.y).mul(AMBIENT.sky * 2.2).add(AMBIENT.wall)).mul(GREEN.light);
      const u = uv(), rib = smoothstep(0.06, 0.0, abs(u.x.sub(0.5))).mul(0.35), edge = smoothstep(0.25, 0.5, abs(u.x.sub(0.5))).mul(0.25);
      const albedo = vec3(1).mul(float(1).add(rib).sub(edge)).mul(mx_noise_float(p.mul(9)).mul(0.18).add(1));
      const sheen = pow(float(1).sub(abs(dot(nf, V))), 4).mul(0.035).mul(fall.add(0.4)).add(pow(max(dot(nf, normalize(Lp.add(V))), 0), 28).mul(fall).mul(0.22));
      m.colorNode = albedo.mul(vec3(...SUN.col).mul(diff).add(vec3(0.95, 1.05, 0.45).mul(through)).add(sky)).add(vec3(0.75, 0.8, 0.85).mul(sheen));
      return m; };
    const inst = {}, mats = {};
    for (const k of Object.keys(KINDS)) inst[k] = [];
    const M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), C = new THREE.Color();
    // a leaf at P (world), pointing along DIR, its face toward FACE (made square to DIR), LEN long; tone T, darkened by DARK
    const put = (k, P, dir, face, len, T, dark) => { Y.copy(dir).normalize(); X.crossVectors(Y, face).normalize(); Z.crossVectors(X, Y).normalize();
      M.makeBasis(X.multiplyScalar(len), Y.clone().multiplyScalar(len), Z.multiplyScalar(len)).setPosition(P);
      const j = 0.8 + rnd() * 0.45, tn = KINDS[k].tone; C.setRGB(T[0] * tn[0] * j * dark, T[1] * tn[1] * j * dark, T[2] * tn[2] * j * dark); inst[k].push([M.clone(), C.clone()]); };
    const felt = keep(new THREE.MeshBasicNodeMaterial());
    { const p = positionWorld; felt.colorNode = vec3(0.010, 0.010, 0.007).mul(mx_noise_float(p.mul(4)).mul(0.35).add(1)).mul(float(1).add(smoothstep(HS * 0.3, HS, p.y).mul(1.5))); }
    const PW = Math.min(GREEN.w, (2 * Math.PI * RS) / ROOM.fins - ROOM.finW - 0.5);   // between two fins, clear of both
    for (let pnl = 0; pnl < GREEN.panels; pnl++) {
      const a0 = (2 * Math.PI * (pnl + 0.5)) / GREEN.panels, halfA = PW / 2 / RS;
      const inward = new THREE.Vector3(-Math.cos(a0), 0, -Math.sin(a0)), along = new THREE.Vector3(-Math.sin(a0), 0, Math.cos(a0));
      const onWall = (s, y, off) => new THREE.Vector3(Math.cos(a0 + s * halfA) * (RS - off), y, Math.sin(a0 + s * halfA) * (RS - off));
      // the felt: the panel's ground, a little narrower than its planting so the leaves spill past its edges
      const fp = new THREE.Mesh(keep(new THREE.PlaneGeometry(PW * 0.96, GREEN.h * 0.96)), felt); fp.position.copy(onWall(0, GREEN.y0 + GREEN.h / 2, 0.1)); fp.lookAt(fp.position.clone().add(inward)); add(fp);
      // the clumps: kinds in drifts (the broad low and mid, ferns high and mid, narrow throughout, small everywhere between), each its own size and age
      const nClumps = Math.round(PW * GREEN.h * GREEN.clumps);
      for (let c = 0; c < nClumps; c++) {
        const s = (rnd() * 2 - 1) * 0.92, h = Math.pow(rnd(), 0.9), y = GREEN.y0 + h * GREEN.h, r = rnd();
        const k = r < 0.30 ? (h < 0.7 ? 'broad' : 'fern') : r < 0.52 ? 'fern' : r < 0.72 ? 'narrow' : 'small';
        const K = KINDS[k], age = 0.55 + rnd() * 0.65, n = Math.round(K.per[0] + rnd() * (K.per[1] - K.per[0])), c0 = onWall(s, y, 0.14 + rnd() * 0.08);
        for (let j = 0; j < n; j++) {
          // each leaf out from the clump's heart at its own angle round it, tilted off the wall, drooping by its length (a fern's arch is in its frond)
          const th = rnd() * 2 * Math.PI, out = 0.25 + rnd() * 0.75, len = (K.len[0] + rnd() * (K.len[1] - K.len[0])) * age;
          const dir = along.clone().multiplyScalar(Math.cos(th)).addScaledVector(new THREE.Vector3(0, 1, 0), Math.sin(th) * 0.8 - 0.25 - (k === 'fern' ? 0.2 : len * 0.6)).addScaledVector(inward, 0.35 + out * 0.9);
          const face = inward.clone().addScaledVector(new THREE.Vector3(0, 1, 0), 0.6).addScaledVector(along, (rnd() - 0.5) * 0.8);
          const P = c0.clone().addScaledVector(along, Math.cos(th) * K.spread * 0.06 * rnd()).addScaledVector(new THREE.Vector3(0, 1, 0), Math.sin(th) * K.spread * 0.05 * rnd());
          put(k, P, dir, face, len, tone(), 0.3 + 0.7 * Math.pow(out, 0.8));
        }
      }
      // trailing strands from the lower edge and from ledges: a stem hanging in a slight curve, small leaves alternating down it
      const nStr = Math.round(PW * 2.6);
      for (let q = 0; q < nStr; q++) {
        const s = (rnd() * 2 - 1) * 0.85, top = GREEN.y0 + (rnd() < 0.7 ? 0.15 : rnd() * GREEN.h * 0.8), L = 0.5 + Math.pow(rnd(), 1.6) * 2.6, sway = (rnd() - 0.5) * 0.5;
        const n = Math.round(L * 22);
        for (let j = 0; j < n; j++) { const t = j / n, P = onWall(s + sway * t * t * 0.12, top - t * L, 0.16 + 0.12 * Math.sin(t * 3) + rnd() * 0.04);
          const side = j % 2 ? 1 : -1, dir = along.clone().multiplyScalar(side * 0.8).addScaledVector(inward, 0.5).addScaledVector(new THREE.Vector3(0, 1, 0), -0.35);
          put('small', P, dir, inward.clone().addScaledVector(new THREE.Vector3(0, 1, 0), 0.4), (0.07 + rnd() * 0.06) * (1 - 0.35 * t), tone(), 0.75); }
      }
    }
    let leafCount = 0;
    for (const k of Object.keys(KINDS)) { const L = inst[k]; if (!L.length) continue; mats[k] = leafMat();
      const im = new THREE.InstancedMesh(KINDS[k].geo, mats[k], L.length); L.forEach(([m, c], j) => { im.setMatrixAt(j, m); im.setColorAt(j, c); }); add(im); leafCount += L.length; }
    world.leafCount = leafCount; }

  // ---- the room's environment: one capture from the ring's centre, made once (the paint reflects the drum and the beams, not og's sky) ----
  aim(uT.value); span(beam, arrayAt, uT.value);
  { const rt = new THREE.CubeRenderTarget(256, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(0.1, 400, rt), pm = new THREE.PMREMGenerator(renderer);
    // the beams are left out of it: their glow writes only the scene pass's attachments, and a cube face has none (the hs2 stills: "structures must have at least one member")
    cc.position.set(0, 1.6, 0); const turns = slots.map((sl) => sl.turn.visible); for (const sl of slots) sl.turn.visible = false; shaft.visible = beam.visible = false;
    scene.add(cc); try { cc.update(renderer, scene); const env = pm.fromCubemap(rt.texture).texture; disposables.push(env); scene.environmentNode = pmremTexture(env); }
    finally { scene.remove(cc); rt.dispose(); pm.dispose(); slots.forEach((sl, k) => { sl.turn.visible = turns[k]; }); shaft.visible = beam.visible = true; }
    scene.environmentIntensity = 0.9; }

  // ---- each frame: the beam's target follows the camera round the ring (a lag, so the mirrors are seen to turn), the mirrors aim at it ----
  let tAng = Math.atan2(camera.position.z, camera.position.x), poolP = 1;
  const T = new THREE.Vector3();
  const tick = (dt) => {
    world.tick(dt);   // the core places the camera after (world.js tick: theme.tick, then theme.place); the target lags it anyway
    const want = Math.atan2(camera.position.z, camera.position.x); let d = want - tAng; d = Math.atan2(Math.sin(d), Math.cos(d));
    tAng += d * (1 - Math.exp(-(dt > 0 ? dt : 0) / ARRAY.lag));
    T.set(Math.cos(tAng) * rr, 0.35, Math.sin(tAng) * rr); uT.value.copy(T); aim(T); span(beam, arrayAt, T); spot.target.position.copy(T); spot.target.updateMatrixWorld(); bounce.position.set(T.x * 0.97, 0.5, T.z * 0.97); sizeBlobs();
    const li = world.lit(); if (li >= 0) { const sl = slots[li]; uLit.value.set(sl.sg.position.x, 0, sl.sg.position.z); }
    poolP += ((world.moving() ? 0 : 1) - poolP) * Math.min(1, (dt > 0 ? dt : 0) * 6); uPool.value = poolP;
  };
  cleanup(() => { for (const b of blobs) b.removeFromParent(); for (const x of disposables) if (x && x.dispose) x.dispose(); });
  return { ...world, tick };
}
