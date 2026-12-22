// app/home/world/themes/solar_carpark.js: THE SHOWROOM (world.js WORLDS 'og'), one world of <t180-world> (world.js): an open concrete car park, planted, with the
// desert round it. This file is the world's entry: the room's sizes, its structure (soffit, beams, columns, edges, the ramp), and the order in which the
// parts are put together. The parts are in ../hub/:
//   materials.js  concrete, steel, soil and the rest, under plain names        sun.js     the sun by the clock, its maps, the air, the light on a surface
//   garden.js     planters, trees, leaves, vines                                floor.js   the floor
//   bays.js       the fixtures round each car
// THE RING'S WORKINGS ARE og.js's, by import: og.build makes the turntables, the fixtures, the one bay light set, the glide and the SSR post, and this world
// is built round it; og still switches the bays' lights. All made in code (no downloaded model, picture or texture).
// THE PAINT REFLECTS THE ROOM: its environment is one capture of this room from inside, taken at the open, at ENV; its share follows the day.
// W.solar (the measuring surface, for the stills): view('wide' | 'close' | null) moves the camera off the glide's place; info() the room's sizes and its
// sky; clock(date | null) sets the clock by hand (also ?solarClock=<date> at the open) and bakes at once; rebake() makes the worker's bake and crossfade now;
// sunTo([x, y, z] | null) sets the sun's travel by hand (the old fixed sun, for a pixel compare); digest() a hash of the sun's maps.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import * as og from './og.js';
import { buildDesert } from '../outside/desert.js';   // the world round the hub
import { createSun } from '../hub/sun.js';
import { createMaterials, strip } from '../hub/materials.js';
import { plant, SAMPLES } from '../hub/garden.js';
import { dressBays } from '../hub/bays.js';
import { layFloor } from '../hub/floor.js';
import { ringRadius, frameAt, slotPhi, toWorld, CAM_LOCAL, TARGET_LOCAL } from '../ringlayout.js';
const { atan, length, vec4 } = TSL;
export { OLD_SUN } from '../hub/sun.js';

export const lens = { ...og.lens, far: 12000 };   // far enough for the desert's mesas (6.4 km) and its ground's edge (9 km)
export const load = og.load;

// ---- the constants ----
const EDGE_OUT = 18;                                   // m from the ring's circle to the slab's open edge
const CEIL = 7.4, EDGE_B = 6.5, SLAB_T = 0.45;         // m: the soffit; the bottom of the edge and grid beams (the opening's top); the slab
const PAR_H = 1.1, COL_W = 1.05;                      // m: the parapet's top; a column's width (the column grid, GRID, is the slab's: build)
const FIN_W = 0.6, FIN_D = 1.6, FIN_PITCH = 5.3;       // m: the facade fins, across, deep, and their pitch (rounded to fit an edge)
const FTF = CEIL + SLAB_T;                             // m: floor to floor
// THE RAMP A CAR COULD DRIVE (by parking-structure guides: inside radius at least 5.5 m, a one-way lane at least 4.57 m, at most 12 %, transitions where
// it meets a floor). One turn a floor, a lane of RAMP_LANE between a kerb wall inside and the upstand outside, its centre line at RAMP_RC, RAMP_T m at half
// the grade where it leaves and meets each floor, so the grade between is FTF / (2 pi RAMP_RC - RAMP_T) = 11.76 % at the centre line.
// W.solar.info().ramp reads these back from the deck's own vertices.
const RAMP_RC = 11.2, RAMP_LANE = 4.6, RAMP_T = 3.6, RAMP_UP = 0.25;   // m: the centre line's radius; the lane; each transition along the centre line; the walls' thickness
const RING_MIN = 21.75;                                // m: the ring at least this wide, so the ramp, its piers and a walk stand inside it (ringRadius(7) is 16.13)

// the room's sizes for n cars, given to every part as S
function roomSizes(N) {
  const rr = Math.max(ringRadius(N), RING_MIN);   // the ring wider than og's spacing rule, never narrower (more cars still spread by the rule)
  const HALF = rr + EDGE_OUT, S2 = 2 * HALF, GRID = (HALF - 7.1) / 2.5;   // GRID: the column grid grown with the slab, its outer row ~7 m in from the edge as before (10.8 m at rr 16.13)
  const RI = RAMP_RC - RAMP_LANE / 2, RO = RAMP_RC + RAMP_LANE / 2 + RAMP_UP, HR = RO, helix = rr - RO >= 6;   // the lane's inside edge; the upstand's outer face
  const a0R = -Math.PI / 2, LT = 2 * Math.PI * RAMP_RC, GR = FTF / (LT - RAMP_T);   // the ramp's start angle; one turn along its centre line; the grade between transitions
  const rampY = (a) => { const s = (a - a0R) * RAMP_RC, k = Math.floor(s / LT), u = s - k * LT, t = RAMP_T;   // the deck's height at angle a: half grade for t m off each floor
    return k * FTF + (u < t ? GR / 2 * u : u < LT - t ? GR / 2 * t + GR * (u - t) : FTF - GR / 2 * (LT - u)); };
  // the edges: a frame per side (X along the edge, Y up, Z inward from the edge line)
  const EDGES = [[-1, 0, 0, 0, 0, 1], [1, 0, 0, 0, 0, -1], [0, 0, -1, -1, 0, 0], [0, 0, 1, 1, 0, 0]].map(([ox, oy, oz, tx, ty, tz]) => {
    const o = new THREE.Vector3(ox, oy, oz), t = new THREE.Vector3(tx, ty, tz);
    return new THREE.Matrix4().makeBasis(t, new THREE.Vector3(0, 1, 0), o.clone().negate()).setPosition(o.clone().multiplyScalar(HALF));
  });
  const onEdges = (geo) => mergeGeometries(EDGES.map((M) => geo.clone().applyMatrix4(M)), false);
  const nFin = Math.max(2, Math.round(S2 / FIN_PITCH)), finP = S2 / nFin;
  const hole = helix ? HR + 0.7 : 0;   // the soffit's, over the ramp
  return { rr, HALF, S2, GRID, RI, RO, HR, helix, a0R, rampY, EDGES, onEdges, nFin, finP, hole, CEIL, EDGE_B, SLAB_T, PAR_H, COL_W, FIN_W, FIN_D, FTF, RAMP_UP };
}

export async function build(ctx) {
  const { scene, camera, N, chosen, W } = ctx;
  const S = roomSizes(N), { rr, HALF, S2, GRID, RO, RI, HR, helix, a0R, rampY, EDGES, onEdges, nFin, finP, hole } = S;
  const w = await og.build({ ...ctx, ringR: rr });   // the ring, as og draws it, at this world's radius (og sets W.ringR)
  const room = new THREE.Group(); scene.add(room);

  // ---- the structure's footprints (for the shadow map and the floor's AO) ----
  const cols = [];
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    const x = (i + (i < 0 ? 0.5 : -0.5)) * GRID, z = (j + (j < 0 ? 0.5 : -0.5)) * GRID; if (!i || !j) continue;
    const rad = Math.hypot(x, z);
    if (Math.max(Math.abs(x), Math.abs(z)) > HALF - 3.5) continue;
    if (rad > rr + 8.5 || (helix && rad < rr - 8.5 && rad > HR + 2)) cols.push([x, z]);
  }
  if (helix && N >= 2) for (let i = 0; i < N; i++) { const a = slotPhi(i, N) + Math.PI / N, rc = HR + 0.7 + COL_W / 2 + 0.15;   // the soffit's hole carried on a column
    cols.push([rc * Math.cos(a), rc * Math.sin(a)]); }                                                                       // midway between each two bays, clear of both
  const fins = [];
  for (const M of EDGES) for (let k = 0; k < nFin; k++) { const p = new THREE.Vector3(-HALF + (k + 0.5) * finP, 0, 0).applyMatrix4(M); fins.push([p.x, p.z, Math.abs(M.elements[0]) > 0.5]); }   // [x, z, runs along x]

  // ---- the planting is placed first: the sun's maps are baked from it, and every material is lit by the sun ----
  const garden = plant(ctx, S, cols), { WELL, WH } = garden;
  const sun = createSun(ctx, S, { cols, fins, ...garden }), mats = createMaterials(sun), { concreteMat, byFace } = mats;

  // ---- the soffit and its beams ----
  room.add(new THREE.Mesh(new THREE.PlaneGeometry(S2 + 1.2, S2 + 1.2, 1, 1).rotateX(Math.PI / 2).translate(0, CEIL, 0), mats.soffitMat(hole)));
  { const beams = [], lines = [];
    for (let k = -3; k <= 3; k++) if (k) { const c = (k + (k < 0 ? 0.5 : -0.5)) * GRID; if (Math.abs(c) < HALF - 1) lines.push(c); }
    const bw = 0.55, bd = CEIL - EDGE_B;
    for (const c of lines) for (const alongX of [true, false]) {
      const cutH = Math.abs(c) < hole ? Math.sqrt(hole * hole - c * c) : -1, spans = cutH > 0 ? [[-HALF, -cutH], [cutH, HALF]] : [[-HALF, HALF]];
      for (const [a, b] of spans) { const g = new THREE.BoxGeometry(alongX ? b - a : bw, bd, alongX ? bw : b - a).translate(alongX ? (a + b) / 2 : c, EDGE_B + bd / 2, alongX ? c : (a + b) / 2); beams.push(g); }
    }
    beams.push(onEdges(new THREE.BoxGeometry(S2 + 0.8, CEIL + SLAB_T - EDGE_B, 0.45).translate(0, (EDGE_B + CEIL + SLAB_T) / 2, 0.0)));   // the edge beams
    if (helix) beams.push(new THREE.CylinderGeometry(hole, hole, SLAB_T + bd, 96, 1, true).translate(0, EDGE_B + (SLAB_T + bd) / 2, 0));
    room.add(new THREE.Mesh(mergeGeometries(beams.map(strip), false), concreteMat(byFace, 0.9))); }

  // ---- the columns: square shafts with flared capitals, a painted guard band at the foot ----
  { const geos = [], cap = 0.75;
    for (const [x, z] of cols) {
      geos.push(new THREE.BoxGeometry(COL_W, EDGE_B - cap, COL_W).translate(x, (EDGE_B - cap) / 2, z).toNonIndexed());
      geos.push(new THREE.CylinderGeometry(COL_W * 1.25, COL_W * 0.7071, cap, 4, 1).rotateY(Math.PI / 4).translate(x, EDGE_B - cap / 2, z).toNonIndexed());
    }
    room.add(new THREE.Mesh(mergeGeometries(geos.map(strip), false), mats.columnMat())); }

  // ---- the edges: the curved parapet (Preston), the trough's inner wall and its soil, the fins ----
  { const prof = [[0.3, 0], [0.3, 0.8], [0.22, 1.0], [0.05, PAR_H], [-0.12, PAR_H - 0.03], [-0.25, 0.9], [-0.32, 0.6], [-0.33, 0], [-0.33, -SLAB_T]];
    const pos = [], len = S2 + 0.7;
    for (let i = 0; i < prof.length - 1; i++) { const [z0, y0] = prof[i], [z1, y1] = prof[i + 1];
      pos.push(-len / 2, y0, z0, len / 2, y0, z0, len / 2, y1, z1, -len / 2, y0, z0, len / 2, y1, z1, -len / 2, y1, z1); }
    const pg2 = new THREE.BufferGeometry(); pg2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg2.computeVertexNormals();
    const wall = new THREE.BoxGeometry(S2 - 3.2, 0.78, 0.22).translate(0, 0.39, 1.6).toNonIndexed();
    const finG = new THREE.BoxGeometry(FIN_W, EDGE_B, FIN_D).translate(0, EDGE_B / 2, 0).toNonIndexed(), finGs = [];
    for (let k = 0; k < nFin; k++) finGs.push(finG.clone().translate(-HALF + (k + 0.5) * finP, 0, 0));
    room.add(new THREE.Mesh(onEdges(mergeGeometries([pg2, wall, ...finGs].map(strip), false)), concreteMat(byFace))); }
  garden.buildBeds(room, mats);

  // ---- the ramp: one turn a floor (rampY), a lane between a kerb wall inside and the upstand outside, round the planted well, up through the
  // soffit's hole to the floor above (and its soffit, seen through the hole); round piers beside it, in the well and outside the upstand, carry it ----
  let rampM = null;
  if (helix) {
    const turns = 2, segs = 160 * turns, Ri = RI, Rd = RO - RAMP_UP, Ro = RO, Rk = RI - RAMP_UP, T = 0.4, PH = 1.05, pos = [], deck = [];
    const P3 = (a, rad, y) => [Math.cos(a) * rad, y, Math.sin(a) * rad];
    const quad = (p, q, s, t, out = pos) => out.push(...p, ...q, ...s, ...p, ...s, ...t);
    for (let k = 0; k < segs; k++) { const a = a0R + k / segs * turns * 2 * Math.PI, b = a0R + (k + 1) / segs * turns * 2 * Math.PI, ya = rampY(a), yb = rampY(b);
      quad(P3(a, Ri, ya), P3(b, Ri, yb), P3(b, Rd, yb), P3(a, Rd, ya), deck);                     // the deck: the lane, Ri to Rd
      quad(P3(a, Rk, ya - T), P3(b, Rk, yb - T), P3(b, Ro, yb - T), P3(a, Ro, ya - T));          // its underside
      quad(P3(a, Ro, ya - T), P3(b, Ro, yb - T), P3(b, Ro, yb + PH), P3(a, Ro, ya + PH));        // the upstand's outer face
      quad(P3(a, Rd, ya), P3(b, Rd, yb), P3(b, Rd, yb + PH), P3(a, Rd, ya + PH));                // its inner face
      quad(P3(a, Rd, ya + PH), P3(b, Rd, yb + PH), P3(b, Ro, yb + PH), P3(a, Ro, ya + PH));      // its cap
      quad(P3(a, Ri, ya), P3(b, Ri, yb), P3(b, Ri, yb + PH), P3(a, Ri, ya + PH));                // the kerb wall's face to the lane
      quad(P3(a, Rk, ya + PH), P3(b, Rk, yb + PH), P3(b, Ri, yb + PH), P3(a, Ri, ya + PH));      // its cap
      quad(P3(a, Rk, ya - T), P3(b, Rk, yb - T), P3(b, Rk, yb + PH), P3(a, Rk, ya + PH)); }      // its face to the well
    // THE RAMP AS BUILT, read back from the deck's own vertices (each quad: p (a, Ri), q (b, Ri), s (b, Rd)): the lane's radii, and the grade at the
    // centre line and at the inside edge, segment by segment; the transitions are the segments under the grade between
    { let rin = Infinity, rout = 0; for (let k = 0; k < deck.length; k += 3) { const rad = Math.hypot(deck[k], deck[k + 2]); rin = Math.min(rin, rad); rout = Math.max(rout, rad); }
      const rc = (rin + rout) / 2, gr = []; let turn = 0;
      for (let k = 0; k < deck.length; k += 18) { let da = Math.atan2(deck[k + 5], deck[k + 3]) - Math.atan2(deck[k + 2], deck[k]); if (da < -Math.PI) da += 2 * Math.PI; if (da > Math.PI) da -= 2 * Math.PI;
        gr.push((deck[k + 4] - deck[k + 1]) / da); turn += da; }   // rise per radian
      const gMax = Math.max(...gr) / rc, trans = gr.filter((g) => g / rc < gMax - 0.005), arcSeg = (turn / gr.length) * rc;
      rampM = { rc: +rc.toFixed(3), rin: +rin.toFixed(3), rout: +rout.toFixed(3), lane: +(rout - rin).toFixed(3), grade: +(100 * gMax).toFixed(2), gradeIn: +(100 * gMax * rc / rin).toFixed(2),
        gradeTrans: +(100 * gr[0] / rc).toFixed(2), transM: +(trans.length * arcSeg / (2 * turns)).toFixed(2), risePerTurn: +(Math.max(...deck.filter((_, k) => k % 3 === 1)) / turns).toFixed(3), turns }; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.concat(deck), 3)); g.computeVertexNormals();
    const upper = new THREE.CircleGeometry(hole + 3, 64).rotateX(Math.PI / 2).translate(0, FTF + CEIL, 0).toNonIndexed();
    const piers = [];   // ten a side, each up to the top turn's underside beside it
    for (let j = 0; j < 10; j++) { const a = a0R + (j + 0.5) * 2 * Math.PI / 10, h = rampY(a + 2 * Math.PI) - T;
      for (const rad of [Rk - 0.3, Ro + 0.3]) piers.push(new THREE.CylinderGeometry(0.28, 0.3, h, 14, 1, true).translate(Math.cos(a) * rad, h / 2, Math.sin(a) * rad).toNonIndexed()); }
    const bed = [new THREE.CylinderGeometry(WELL, WELL + 0.04, WH, 128, 1, true).translate(0, WH / 2, 0), new THREE.CylinderGeometry(WELL - 0.25, WELL - 0.25, WH, 128, 1, true).translate(0, WH / 2, 0),
      new THREE.RingGeometry(WELL - 0.25, WELL, 128, 1).rotateX(-Math.PI / 2).translate(0, WH, 0)].map((q) => q.toNonIndexed());   // the well's bed: its wall and lip
    room.add(new THREE.Mesh(mergeGeometries([g, upper, ...piers, ...bed].map(strip), false), concreteMat((P) => [atan(P.z, P.x).mul(length(P.xz)), P.y], 0.95)));
    garden.buildWell(room, mats);
  }

  const rigL = dressBays(ctx, S, mats, room, w);   // og's bay lights, in this room's colours
  layFloor(ctx, S, mats, rigL);
  garden.buildLeaves(room, mats);
  sun.start();
  scene.backgroundNode = sun.backdrop();
  // THE DESERT ROUND THE HUB: its sky and far ranges replace the room's (so no moon and no city bands), built before the paint's capture so it is reflected
  const desert = await ctx.timed('desert', () => buildDesert({ scene, toSun: sun.desertSun() }));
  sun.follow(desert);
  ctx.cleanup(() => desert.dispose());
  // THE PAINT REFLECTS THE ROOM: one capture from inside, between the ring and the ramp near slot 0, made a PMREM once (og's MRT meshes hidden: a
  // material with its own mrtNode cannot draw into the capture's one target)
  const hid = []; scene.traverse((o) => { if (o.isMesh && o.visible && o.material && o.material.mrtNode) hid.push(o); });
  for (const m of hid) m.visible = false;
  const capR = helix ? (HR + rr - 3.6) / 2 : 0;
  // The capture is REHEARSED first (vendored three, PATCHES.md patch 1; reflection.js's first captureEnv does the same): its pipelines (every room material
  // drawn into the capture's own target, and the PMREM's) would otherwise build at draw, in one frame of up to 4 s when the GPU's shader cache holds none.
  // Rehearsed, they are built async, off the frame; what the rehearsal drew is discarded and the capture is taken again with every pipeline ready
  const pmrem = new THREE.PMREMGenerator(ctx.renderer), capture = () => pmrem.fromScene(scene, 0.03, 0.1, 160, { position: new THREE.Vector3(0, 2.5, capR) });
  await ctx.timed('room capture', async () => { let dry = null; await ctx.renderer.rehearseAsync(() => { dry = capture(); }); if (dry) dry.dispose(); });
  const envRT = capture();
  for (const m of hid) m.visible = true;
  scene.environmentNode = TSL.pmremTexture(envRT.texture);
  sun.apply();   // the environment's share (ENV by day), the room's light and the exposure, for the sky now

  // ---- the stills' views (W.solar), over the glide's place ----
  let view = null;
  W.solar = { view: (m) => { view = m || null; }, clock: sun.clock, rebake: sun.rebake, sky: sun.info, sunTo: sun.sunTo, digest: sun.digest,
    info: () => ({ rr: +rr.toFixed(2), half: +HALF.toFixed(2), cols: cols.length, fins: fins.length, helix: helix ? HR : 0, ramp: rampM, planters: garden.planters.length, leaves: garden.L.length,
      bake: sun.baked(), bayVis: sun.bayVis(), sky: sun.info() }) };   // bake: what the bakes were sized to (the room's own)
  const place = () => {
    sun.keep();
    w.place(); const i = chosen(); sun.carLight(i);
    if (!view) return;
    const f = frameAt(slotPhi(i, N), N, rr), cam = toWorld(f, CAM_LOCAL), tg = toWorld(f, TARGET_LOCAL), d = new THREE.Vector3(cam[0] - tg[0], 0, cam[2] - tg[2]).normalize();
    if (view === 'wide') { const back = Math.min(6, HALF - 2.5 - Math.hypot(cam[0], cam[2])); camera.position.set(cam[0] + d.x * back, 4.4, cam[2] + d.z * back); camera.lookAt(tg[0] * 0.3 - 5, 2.3, tg[2] * 0.3); camera.fov = 62; }
    else { camera.position.set(tg[0] + (cam[0] - tg[0]) * 0.42, 2.35, tg[2] + (cam[2] - tg[2]) * 0.42); camera.lookAt(tg[0], 0.55, tg[2]); camera.fov = 32; }
    camera.updateProjectionMatrix();
  };
  // the samples the scene pass is drawn with (world.js), and the frame's alpha held at 1 (alpha-to-coverage leaves an edge's resolved alpha
  // under 1, which the page's black would show through)
  return { ...w, place, samples: SAMPLES, post: SAMPLES ? (sp) => vec4(w.post(sp).rgb, 1) : w.post };
}
