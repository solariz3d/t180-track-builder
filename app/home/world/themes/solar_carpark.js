// app/home/world/themes/solar_carpark.js (L362 C, the fifth showroom concept: exo_memory/loop/plan_showroom_concepts_2026-12-13.md; since L365 THE
// SHOWROOM, world.js WORLDS 'og', plan_showroom_carpark_build_2026-12-13.md): THE OPEN CAR PARK, one world of <t180-world> (world.js). His 19:26: "an eco, solarpunk-brutalist open car park sky
// scraper, windows on all sides, but still has heavy brutalism structure". (1111 Lincoln Road's open concrete decks, Preston bus station's curved
// parapets, WOHA's Oasia and Kampung Admiralty for the planting on concrete)
//
// THE RING'S WORKINGS ARE og.js's, by import: og.build makes the turntables, the fixtures, the one bay light set, the glide and the SSR post, and this
// file builds one floor of a parking tower round it. Pass 2 (chair 02:24Z, "THE RING IS FREE"): og's fixtures are hidden and each bay is the car
// park's own (a steel frame of two light bars hung from the soffit, two steel masts carrying the blades, a concrete plinth with a lit groove, a steel
// turntable), lit in its own colour (BAY_BAR, BAY_ACC) by og's own emitter materials and light set, so og still switches them. All made in code (no downloaded model, picture or texture):
//   the deck    a square floor plate open to the sky on every side between deep slabs: a coffered soffit of downstand beams, heavy columns with flared
//               capitals, a curved upstand parapet on every edge with deep fins on it (the "windows"), a helical car ramp a car could drive (L365:
//               RAMP_*, one turn a floor at under 12 %) round a planted well at the centre, rising through a hole in the soffit to the floor above, painted bays near the edges, og's floor re-laid as the deck's concrete
//   the sun     one fixed low sun (SUN, about 11 deg up) raking in SIDEWAYS between the slabs through two open sides. Whether a point is in the sun is
//               worked from where its ray back to the sun crosses the open edge: above the parapet, below the edge beam, past the fins, columns and the
//               ramp (a shadow map baked once from their footprints), and through the planting at the edge (a second map baked from the leaves). The
//               beams in the air are a short ray march of that test from the eye to each surface of the room (the plan's "true volumetric", taken with
//               the one timing row); on the chosen car the sun is a warm directional accent, scaled by whether its bay is in the sun
//   the green   instanced leaves of three kinds (ovate, strap, heart), sized, toned and turned one by one: shrub masses and grass in the parapet troughs,
//               vines spilling over the parapets and hanging from the floor above, small trees in the corners; translucent against the sun. Pass 2:
//               planters between the outer columns (clear of every bay's camera), green trailing off the ramp's rail, moss in the deck's joints
//   beyond      a sky with the sun low in it, and a city of three hazy bands of blocks on the horizon, the land below
// The bay light is og's and wins: the room's environment is its own capture from inside, at ENV, so the paint reflects the soffit and the open sides.
// W.solar (the measuring surface, for the stills): view('wide' | 'close' | null) moves the camera off the glide's place; info() the room's sizes.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import * as og from './og.js';
import { ringRadius, frameAt, slotPhi, toWorld, buildSlot, CAM_LOCAL, TARGET_LOCAL, R as TT_R, H as TT_H } from '../ringlayout.js';
const { Fn, If, Loop, Discard, uniform, float, vec2, vec3, uv, positionWorld, cameraPosition, normalize, normalWorld, dot, abs, fract, floor, sin, length,
  smoothstep, mix, pow, texture, hash, mx_noise_float, atan, positionWorldDirection, exp, max, min, select, attribute, screenCoordinate,
  interleavedGradientNoise, step, positionLocal, fwidth, vec4, lights: lightsOf } = TSL;

export const lens = { ...og.lens };
export const load = og.load;

// ---- the constants ----
const EDGE_OUT = 18;                                   // m from the ring's circle to the slab's open edge
const CEIL = 7.4, EDGE_B = 6.5, SLAB_T = 0.45;         // m: the soffit; the bottom of the edge and grid beams (the opening's top); the slab
const PAR_H = 1.1, COL_W = 1.05;                      // m: the parapet's top; a column's width (the column grid, GRID, is the slab's: build)
const FIN_W = 0.6, FIN_D = 1.6, FIN_PITCH = 5.3;       // m: the facade fins, across, deep, and their pitch (rounded to fit an edge)
const SUN = new THREE.Vector3(0.41, -0.19, 0.89).normalize();   // the sun's travel: about 11 deg up, in through the far (-z) side and a little the -x
const SUN_COL = [1.0, 0.72, 0.44], SUN_I = 4.0, SUN_AIR = 0.022, SUN_CAR = 1.3;   // its colour; on a face square to it; the air's glow per m; the car's accent
const AMB = 0.095, OPEN_GAIN = 3.2, OPEN_L = 9;        // the core's sky light; how much more at an open edge; its fall-off inward (m)
const BOUNCE = 0.5, HAZE_K = 0.005, ENV = 0.7;         // the sunlit floor's warm bounce; the haze per m; the environment's share
const STEPS = 24;                                      // the beams' march
const FTF = CEIL + SLAB_T;                             // m: floor to floor
// L365, THE RAMP A CAR COULD DRIVE (his 00:31: "Too thin and too steep for a car to drive up that"; the plan's "Amended on L" and the local guides it
// cites: inside radius at least 5.5 m, a one-way lane at least 4.57 m, at most 12 %, transitions where it meets a floor). One turn a floor, a lane of
// RAMP_LANE between a kerb wall inside and the upstand outside, its centre line at RAMP_RC, RAMP_T m at half the grade where it leaves and meets each
// floor, so the grade between is FTF / (2 pi RAMP_RC - RAMP_T) = 11.76 % at the centre line (O's read: 10.4 m with no transitions is 12.01 %).
// W.solar.info().ramp reads these back from the deck's own vertices.
const RAMP_RC = 11.2, RAMP_LANE = 4.6, RAMP_T = 3.6, RAMP_UP = 0.25;   // m: the centre line's radius; the lane; each transition along the centre line; the walls' thickness
const RING_MIN = 21.75;                                // m: the ring at least this wide, so the ramp, its piers and a walk stand inside it (ringRadius(7) is 16.13)
const VIS_N = 512, PL_W = 1024, PL_H = 128;            // the shadow map's size; the planting map's, per open edge
// L365 E, the shimmer (his 00:31 go; plan part 2): the scene pass drawn with SAMPLES samples (world.js reads the theme's `samples`), so the leaves' cut
// is alpha-to-coverage (no hard Discard edge to crawl in a glide) and the room's thin geometry (fins, rods, rails, masts) is anti-aliased with it.
// 0 is the old hard cut, the leaves' detail still faded by size.
const SAMPLES = 4;
// a 1-D line of half-width w at signed distance x, box-filtered over the pixel's footprint f (fwidth of x): its coverage, 0..1, so a line thinner
// than a pixel fades instead of popping on and off; past a whole period on one pixel (f over 0.5..1 of the period) it tends to its mean, 2w
const pulse = (x, w, f) => { const h = f.max(1e-5).mul(0.5); return min(x.add(h), w).sub(max(x.sub(h), -w)).max(0).div(h.mul(2)).min(1); };
const BAY_BAR = 0xe6fff2, BAY_ACC = 0x48d6a0;          // pass 2: the bay's own light, a cool tube white over the car, a leaf green on its blades and rings

const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const strip = (g) => { g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals(); return g; };   // one attribute set for a merge
const blurOf = (cv, px) => { const o = new OffscreenCanvas(cv.width, cv.height), g = o.getContext('2d'); g.filter = `blur(${px}px)`; g.drawImage(cv, 0, 0); return o; };   // one blur over a whole map, so shapes drawn apart leave no seams
const dataTex = (u8, w, h) => { const t = new THREE.DataTexture(u8, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; };

export async function build(ctx) {
  const { scene, camera, N, chosen, W } = ctx;
  const rr = Math.max(ringRadius(N), RING_MIN);   // L365: the ring wider than og's spacing rule, never narrower (more cars still spread by the rule)
  const w = await og.build({ ...ctx, ringR: rr });   // the ring, as og draws it, at this world's radius (og sets W.ringR)
  const HALF = rr + EDGE_OUT, S2 = 2 * HALF, GRID = (HALF - 7.1) / 2.5;   // GRID: the column grid grown with the slab, its outer row ~7 m in from the edge as before (10.8 m at rr 16.13)
  const RI = RAMP_RC - RAMP_LANE / 2, RO = RAMP_RC + RAMP_LANE / 2 + RAMP_UP, HR = RO, helix = rr - RO >= 6;   // the lane's inside edge; the upstand's outer face
  const a0R = -Math.PI / 2, LT = 2 * Math.PI * RAMP_RC, GR = FTF / (LT - RAMP_T);   // the ramp's start angle; one turn along its centre line; the grade between transitions
  const rampY = (a) => { const s = (a - a0R) * RAMP_RC, k = Math.floor(s / LT), u = s - k * LT, t = RAMP_T;   // the deck's height at angle a: half grade for t m off each floor
    return k * FTF + (u < t ? GR / 2 * u : u < LT - t ? GR / 2 * t + GR * (u - t) : FTF - GR / 2 * (LT - u)); };
  const hl = Math.hypot(SUN.x, SUN.z), hx = SUN.x / hl, hz = SUN.z / hl, tanE = -SUN.y / hl;
  const room = new THREE.Group(); scene.add(room);
  const r = rng(29);

  // ---- the edges: a frame per side (X along the edge, Y up, Z inward from the edge line) ----
  const EDGES = [[-1, 0, 0, 0, 0, 1], [1, 0, 0, 0, 0, -1], [0, 0, -1, -1, 0, 0], [0, 0, 1, 1, 0, 0]].map(([ox, oy, oz, tx, ty, tz]) => {
    const o = new THREE.Vector3(ox, oy, oz), t = new THREE.Vector3(tx, ty, tz);
    return new THREE.Matrix4().makeBasis(t, new THREE.Vector3(0, 1, 0), o.clone().negate()).setPosition(o.clone().multiplyScalar(HALF));
  });
  const onEdges = (geo) => mergeGeometries(EDGES.map((M) => geo.clone().applyMatrix4(M)), false);

  // ---- the structure's footprints (for the shadow map and the floor's AO) ----
  const cols = [];
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    const x = (i + (i < 0 ? 0.5 : -0.5)) * GRID, z = (j + (j < 0 ? 0.5 : -0.5)) * GRID; if (!i || !j) continue;
    const rad = Math.hypot(x, z);
    if (Math.max(Math.abs(x), Math.abs(z)) > HALF - 3.5) continue;
    if (rad > rr + 8.5 || (helix && rad < rr - 8.5 && rad > HR + 2)) cols.push([x, z]);
  }
  if (helix && N >= 2) for (let i = 0; i < N; i++) { const a = slotPhi(i, N) + Math.PI / N, rc = HR + 0.7 + COL_W / 2 + 0.15;   // L365: the soffit's hole carried on a column
    cols.push([rc * Math.cos(a), rc * Math.sin(a)]); }                                                                       // midway between each two bays, clear of both
  const nFin = Math.max(2, Math.round(S2 / FIN_PITCH)), finP = S2 / nFin, fins = [];
  for (const M of EDGES) for (let k = 0; k < nFin; k++) { const p = new THREE.Vector3(-HALF + (k + 0.5) * finP, 0, 0).applyMatrix4(M); fins.push([p.x, p.z, Math.abs(M.elements[0]) > 0.5]); }   // [x, z, runs along x]

  // ---- the planting (made first: the planting map is baked from it) ----
  const L = [];   // per leaf: x y z, normal, tip, width, length, kind (0 ovate, 1 strap, 2 heart), tone, ao
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), rnd3 = (k) => V3((r() - 0.5) * k, (r() - 0.5) * k, (r() - 0.5) * k);
  const leaf = (p, n, tip, wd, ln, kind, tone, ao) => { n.normalize(); L.push([p.x, p.y, p.z, n.x, n.y, n.z, tip.x, tip.y, tip.z, wd, ln, kind, tone, ao]); };
  const blob = (M, c, rx, ry, rz, kind, size, count, floorY) => {   // leaves on and in an ellipsoid, thicker toward its skin
    for (let i = 0; i < count; i++) {
      const u = V3(gauss(), gauss(), gauss()).normalize(), f = 0.55 + 0.45 * Math.sqrt(r());
      const p = V3(c.x + u.x * rx * f, c.y + u.y * ry * f, c.z + u.z * rz * f); if (p.y < floorY) continue;
      const ln = size * (0.7 + r() * 0.6), wd = ln * (kind === 2 ? 0.8 + r() * 0.15 : 0.5 + r() * 0.25);
      const ao = (0.3 + 0.7 * (f - 0.55) / 0.45) * (0.75 + 0.25 * u.y);
      leaf(p.applyMatrix4(M), u.clone().add(rnd3(1.4)).add(V3(0, 0.4, 0)).transformDirection(M), u.clone().multiplyScalar(0.8).add(rnd3(1.2)).add(V3(0, 0.25, 0)).transformDirection(M), wd, ln, kind, r(), ao);
    }
  };
  function gauss() { return (r() + r() + r() + r() - 2) * 1.2; }
  const grass = (M, c, n) => { for (let i = 0; i < n; i++) {
    const d = V3((r() - 0.5) * 1.3, 1 + r() * 0.7, (r() - 0.5) * 1.3).normalize(), ln = 0.35 + r() * 0.45;
    const p = V3(c.x + (r() - 0.5) * 0.15, c.y, c.z + (r() - 0.5) * 0.15), nrm = d.clone().cross(V3(r() - 0.5, 0, r() - 0.5)).normalize();
    leaf(p.applyMatrix4(M), nrm.transformDirection(M), d.transformDirection(M), 0.03 + r() * 0.025, ln, 1, 0.3 + r() * 0.7, 0.5 + r() * 0.5); } };
  const strand = (M, pts, kind, size, step) => {   // a vine along a polyline (local), leaves alternating along it, smaller toward its end
    let tot = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const l = pts[i].distanceTo(pts[i - 1]); seg.push(l); tot += l; }
    for (let a = 0, k = 0; a < tot; a += step * (0.7 + r() * 0.6), k++) {
      let s = a, i = 0; while (i < seg.length - 1 && s > seg[i]) s -= seg[i++];
      const p = pts[i].clone().lerp(pts[i + 1], Math.min(1, s / seg[i])), dir = pts[i + 1].clone().sub(pts[i]).normalize();
      const side = V3(dir.z, 0, -dir.x).multiplyScalar(k % 2 ? 1 : -1).add(rnd3(0.6)), ln = size * (1 - 0.5 * a / tot) * (0.75 + r() * 0.5);
      leaf(p.add(side.clone().multiplyScalar(0.05)).applyMatrix4(M), V3(0, 0, k % 3 ? -1 : 1).add(rnd3(1.6)).transformDirection(M), side.add(V3(0, -0.6, 0)).transformDirection(M),
        ln * (kind === 2 ? 0.85 : 0.6), ln, kind, r(), 0.55 + r() * 0.45);
    } };
  const SOIL = 0.72;
  EDGES.forEach((M) => {
    const lush = (s) => 0.55 + 0.45 * Math.sin(s * 0.37 + r() * 0.3) * Math.sin(s * 0.13 + 1.7);   // the planting comes and goes along an edge
    for (let s = -HALF + 1.4; s < HALF - 1.4; s += 1.2 + r() * 0.9) {   // shrub masses and grass in the trough
      if (r() > 0.55 + 0.45 * lush(s)) continue;
      const kind = r() < 0.5 ? 0 : (r() < 0.6 ? 2 : 1), c = V3(s, SOIL + 0.35 + r() * 0.45, 0.85 + (r() - 0.5) * 0.4);
      if (kind === 1) { grass(M, V3(s, SOIL, c.z), 22 + Math.floor(r() * 20)); continue; }
      const nb = 1 + Math.floor(r() * 2.5), size = kind === 2 ? 0.17 + r() * 0.08 : 0.14 + r() * 0.08;
      for (let b = 0; b < nb; b++) { const rx = 0.5 + r() * 0.5, ry = 0.45 + r() * 0.6, rz = 0.32 + r() * 0.25;
        blob(M, V3(c.x + (r() - 0.5) * 0.9, c.y + r() * 0.2, c.z), rx, ry, rz, kind, size, Math.round(60 * rx * ry * 4 / (size * 2.2)), SOIL); }
    }
    for (let s = -HALF + 0.6; s < HALF - 0.6; s += 0.22 + r() * 0.35) {   // vines hanging from the floor above, outside the edge beam
      if (r() > lush(s * 0.8 + 9) + 0.15) continue;
      const len = 0.5 + Math.pow(r(), 1.3) * 3.8, z = -0.2 - r() * 0.25, sw = (r() - 0.5) * 0.4;
      const pts = [V3(s, EDGE_B + 0.35, z)]; for (let k = 1; k <= 5; k++) pts.push(V3(s + sw * k / 5 + (r() - 0.5) * 0.08, EDGE_B + 0.35 - len * k / 5, z - 0.05 * k * r()));
      strand(M, pts, r() < 0.7 ? 2 : 0, 0.13 + r() * 0.05, 0.09);
    }
    for (let s = -HALF + 1; s < HALF - 1; s += 0.45 + r() * 0.6) {   // vines over the parapet, a little way down its outside
      if (r() > lush(s + 3) - 0.2) continue;
      const out = 0.4 + r() * 1.4, pts = [V3(s, SOIL + 0.1, 0.45), V3(s, PAR_H + 0.12, 0.1), V3(s + (r() - 0.5) * 0.2, PAR_H, -0.38), V3(s + (r() - 0.5) * 0.3, PAR_H - out, -0.42 - r() * 0.1)];
      strand(M, pts, r() < 0.6 ? 2 : 0, 0.12 + r() * 0.05, 0.085);
    }
    for (let s = -HALF + 3; s < HALF - 3; s += 2.5 + r() * 4) {   // a few spilling over the trough's inner wall into the room
      if (r() > lush(s + 5)) continue;
      for (let q = 0; q < 3; q++) { const ss = s + (r() - 0.5) * 0.7, down = 0.3 + r() * 0.42;
        strand(M, [V3(ss, SOIL + 0.05, 1.1), V3(ss, SOIL + 0.1, 1.55), V3(ss + (r() - 0.5) * 0.2, SOIL - down, 1.72 + r() * 0.1)], 2, 0.12 + r() * 0.05, 0.08); }
    }
  });
  const tTrees = [];   // small trees standing in the troughs, every two or three fins
  EDGES.forEach((M, e) => { for (let k = 1; k < nFin - 1; k += 2 + (k + e) % 2) { const p = V3(-HALF + k * finP + (r() - 0.5) * 0.6, 0, 0.85); tTrees.push(p.clone().applyMatrix4(M));
    const W2 = new THREE.Matrix4().makeTranslation(p.x, 0, p.z), Mw = M.clone().multiply(W2);
    for (let b = 0; b < 4; b++) { const a = b * 1.7 + r(), rad = b ? 0.55 + r() * 0.4 : 0;
      blob(Mw, V3(Math.cos(a) * rad, 2.7 + r() * 1.3 + (b ? 0 : 0.6), Math.sin(a) * rad * 0.6), 0.7 + r() * 0.35, 0.45 + r() * 0.3, 0.55 + r() * 0.3, 0, 0.15, 190 + Math.floor(r() * 90), 0); } } });
  const trees = [];   // a small tree in a planter box in each corner, under the beams
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = sx * (HALF - 3.6), z = sz * (HALF - 3.6); trees.push([x, z]);
    const I = new THREE.Matrix4().makeTranslation(x, 0, z);
    for (let b = 0; b < 5; b++) { const a = b * 1.3 + r(), rad = b ? 0.7 + r() * 0.5 : 0;
      blob(I, V3(Math.cos(a) * rad, 3.7 + r() * 1.5 + (b ? 0 : 0.8), Math.sin(a) * rad), 0.75 + r() * 0.4, 0.5 + r() * 0.3, 0.75 + r() * 0.4, 0, 0.15, 260 + Math.floor(r() * 120), 0); }
  }

  // ---- PASS 2: the green brought inward. Planters between neighbouring outer columns, clear of every bay's camera; green trailing off the ramp's rail ----
  const cams = Array.from({ length: N }, (_, i) => toWorld(frameAt(slotPhi(i, N), N, rr), CAM_LOCAL));
  const boxGap = (qx, qz, x, z, ax, az) => Math.hypot(Math.max(0, Math.abs(qx - x) - ax), Math.max(0, Math.abs(qz - z) - az));
  const planters = [];   // [x, z, half along x, half along z]
  { const key = (x, z) => `${x.toFixed(2)},${z.toFixed(2)}`, have = new Set(cols.map(([x, z]) => key(x, z)));
    for (const [x, z] of cols) for (const [dx, dz] of [[GRID, 0], [0, GRID]]) {
      if (!have.has(key(x + dx, z + dz))) continue;
      const cx = x + dx / 2, cz = z + dz / 2, ax = dx ? (GRID - COL_W) / 2 - 0.35 : 0.55, az = dz ? (GRID - COL_W) / 2 - 0.35 : 0.55;
      if (cams.every(([qx, , qz]) => boxGap(qx, qz, cx, cz, ax, az) > 1.2)) planters.push([cx, cz, ax, az]);
    }
    // L365: the ring between the bays planted (19.5 m of floor between bays at rr 21.75): a long low planter on the circle midway between each two
    // bays, along it ([.., rot]), its ends clear of the plinths and the bays' masts, and far from every bay's camera
    if (N >= 2) for (let i = 0; i < N; i++) { const a = slotPhi(i, N) + Math.PI / N, cx = rr * Math.cos(a), cz = rr * Math.sin(a), hl = Math.min(3.2, Math.PI * rr / N - 6.6);
      if (hl >= 1.2 && cams.every(([qx, , qz]) => Math.hypot(qx - cx, qz - cz) > hl + 2)) planters.push([cx, cz, hl, 0.55, Math.PI / 2 - a]); } }
  const PLH = 0.8;   // the planters' lip; the soil filled to it
  planters.forEach(([x, z, ax, az, rot = 0], k) => {
    const half = Math.max(ax, az) - 0.35, M = new THREE.Matrix4().makeTranslation(x, 0, z); if (rot || az > ax) M.multiply(new THREE.Matrix4().makeRotationY(rot || Math.PI / 2));
    for (let t = -half; t < half; t += 0.8 + r() * 0.7) {
      const kind = r() < 0.45 ? 0 : (r() < 0.65 ? 2 : 1);
      if (kind === 1) { grass(M, V3(t, PLH, (r() - 0.5) * 0.5), 18 + Math.floor(r() * 14)); continue; }
      const size = kind === 2 ? 0.16 + r() * 0.07 : 0.13 + r() * 0.07, rx = 0.45 + r() * 0.35, ry = 0.35 + r() * 0.45, rz = 0.35 + r() * 0.15;
      blob(M, V3(t + (r() - 0.5) * 0.3, PLH + 0.15 + r() * 0.25, (r() - 0.5) * 0.2), rx, ry, rz, kind, size, Math.round(34 * rx * ry * 4 / (size * 2.2)), PLH);
    }
    for (let t = -half + 0.3; t < half; t += 0.5 + r() * 0.6) for (const side of [-1, 1]) {   // trailing over the planter's lip
      if (r() < 0.55) continue; const zz = side * 0.56, down = 0.25 + r() * 0.45;
      strand(M, [V3(t, PLH + 0.02, side * 0.3), V3(t, PLH + 0.04, zz), V3(t + (r() - 0.5) * 0.15, PLH - down, zz + side * 0.06)], 2, 0.1 + r() * 0.04, 0.075);
    }
    if (!rot && k % 2 === 0 && cams.every(([qx, , qz]) => Math.hypot(qx - x, qz - z) > 4)) {   // a small tree in every other planter (not the ring's: the bays stay in view)
      tTrees.push(V3(x, 0, z)); const Mt = new THREE.Matrix4().makeTranslation(x, 0, z);
      for (let b = 0; b < 4; b++) { const a = b * 1.7 + r(), rad = b ? 0.55 + r() * 0.4 : 0;
        blob(Mt, V3(Math.cos(a) * rad, 2.7 + r() * 1.3 + (b ? 0 : 0.6), Math.sin(a) * rad * 0.8), 0.7 + r() * 0.35, 0.45 + r() * 0.3, 0.55 + r() * 0.3, 0, 0.15, 170 + Math.floor(r() * 80), 0); }
    }
  });
  if (helix) {   // the ramp's rail: low clumps on its cap and strands trailing down its outer face, up to the soffit
    const PH = 1.05, Ro = HR, I0 = new THREE.Matrix4();
    for (let a = a0R + 0.3; ; a += (0.16 + r() * 0.12) * 7.5 / Ro) {
      const yc = rampY(a) + PH; if (yc > CEIL - 0.5) break;
      const c = Math.cos(a), sn = Math.sin(a);
      if (r() < 0.55) blob(I0, V3(c * (Ro - 0.12), yc + 0.18, sn * (Ro - 0.12)), 0.32, 0.22, 0.32, r() < 0.5 ? 0 : 2, 0.1 + r() * 0.03, 70, yc - 0.02);
      for (let q = 1 + Math.floor(r() * 1.6); q > 0; q--) {
        const da = (r() - 0.5) * 0.08, len = Math.min(yc - 0.15, 0.3 + Math.pow(r(), 1.5) * 1.5), cc = Math.cos(a + da), ss = Math.sin(a + da), o = 0.12 + r() * 0.05;
        strand(I0, [V3(cc * (Ro - 0.12), yc + 0.05, ss * (Ro - 0.12)), V3(cc * (Ro + 0.06), yc + 0.02, ss * (Ro + 0.06)), V3(cc * (Ro + 0.1), yc - len * 0.5, ss * (Ro + 0.1)),
          V3(cc * (Ro + o), yc - len, ss * (Ro + o))], r() < 0.6 ? 2 : 0, 0.11 + r() * 0.04, 0.08);
      }
    }
  }
  // L365: THE WELL inside the ramp planted, the green at the room's centre (his 00:31 "bigger for the center piece"; the plan's "the centre deck still
  // reads bare"): a round raised bed, shrubs and grass round its lip with green trailing over it, four small trees
  const WELL = RI - RAMP_UP - 0.9, WH = 0.6, wellTrees = [];   // the bed's outer radius (clear of the piers in the well); its lip
  if (helix) { const I0 = new THREE.Matrix4();
    for (let a = 0; a < 2 * Math.PI; a += (0.9 + r() * 0.5) / WELL) {
      const rad = WELL - 0.6 - r() * 0.5, kind = r() < 0.45 ? 0 : (r() < 0.65 ? 2 : 1), cc = Math.cos(a), ss = Math.sin(a);
      if (kind === 1) grass(I0, V3(cc * rad, WH, ss * rad), 18 + Math.floor(r() * 14));
      else { const size = kind === 2 ? 0.16 + r() * 0.07 : 0.13 + r() * 0.07, rx = 0.45 + r() * 0.35, ry = 0.35 + r() * 0.45;
        blob(I0, V3(cc * rad, WH + 0.15 + r() * 0.25, ss * rad), rx, ry, rx, kind, size, Math.round(34 * rx * ry * 4 / (size * 2.2)), WH); }
      if (r() < 0.5) { const down = 0.2 + r() * 0.35;
        strand(I0, [V3(cc * (WELL - 0.3), WH + 0.02, ss * (WELL - 0.3)), V3(cc * (WELL + 0.02), WH + 0.04, ss * (WELL + 0.02)), V3(cc * (WELL + 0.08), WH - down, ss * (WELL + 0.08))], 2, 0.1 + r() * 0.04, 0.075); }
    }
    for (const [rad, at, up] of [[0, 0, 1.2], [3.7, 0.4, 0], [3.7, 2.5, 0], [3.7, 4.6, 0]]) {
      const x = Math.cos(at) * rad, z = Math.sin(at) * rad, I = new THREE.Matrix4().makeTranslation(x, 0, z); wellTrees.push([x, z, WH]);
      for (let b = 0; b < 5; b++) { const a = b * 1.3 + r(), rb = b ? 0.7 + r() * 0.5 : 0;
        blob(I, V3(Math.cos(a) * rb, 3.4 + up + r() * 1.5 + (b ? 0 : 0.8), Math.sin(a) * rb), 0.75 + r() * 0.4, 0.5 + r() * 0.3, 0.75 + r() * 0.4, 0, 0.15, 240 + Math.floor(r() * 100), WH); }
    }
  }

  // ---- the shadow map (r: past the columns, fins and ramp; g: the floor's AO; b: the sunlit floor, blurred, for the bounce) ----
  const px = (x) => (x + HALF) / S2 * VIS_N;
  const visCv = new OffscreenCanvas(VIS_N, VIS_N), vg = visCv.getContext('2d');
  vg.fillStyle = '#fff'; vg.fillRect(0, 0, VIS_N, VIS_N); vg.fillStyle = '#000';
  const Lsw = 3 * S2;
  const sweep = (pts) => {   // a footprint and its shadow swept down the sun across the floor
    const poly = (q) => { vg.beginPath(); vg.moveTo(px(q[0][0]), px(q[0][1])); for (const p of q.slice(1)) vg.lineTo(px(p[0]), px(p[1])); vg.closePath(); vg.fill(); };
    poly(pts);
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; poly([a, b, [b[0] + hx * Lsw, b[1] + hz * Lsw], [a[0] + hx * Lsw, a[1] + hz * Lsw]]); }
  };
  const rect = (x, z, ax, az, rot = 0) => [[-ax, -az], [ax, -az], [ax, az], [-ax, az]].map(([u, v]) => [x + u * Math.cos(rot) + v * Math.sin(rot), z - u * Math.sin(rot) + v * Math.cos(rot)]);   // turned as rotateY(rot)
  const circ = (x, z, rad) => Array.from({ length: 24 }, (_, i) => [x + rad * Math.cos(i * Math.PI / 12), z + rad * Math.sin(i * Math.PI / 12)]);
  for (const [x, z] of cols) sweep(rect(x, z, COL_W / 2, COL_W / 2));
  for (const [x, z, alongX] of fins) sweep(alongX ? rect(x, z, FIN_W / 2, FIN_D / 2) : rect(x, z, FIN_D / 2, FIN_W / 2));
  if (helix) sweep(circ(0, 0, HR * 0.8));
  for (const [x, z] of trees) sweep(circ(x, z, 0.12));
  for (const p of tTrees) sweep(circ(p.x, p.z, 0.1));
  const lowCv = new OffscreenCanvas(VIS_N, VIS_N), lg = lowCv.getContext('2d');   // pass 2: what stands low (the planters) shades only near the floor (alpha)
  lg.fillStyle = '#fff'; lg.fillRect(0, 0, VIS_N, VIS_N); lg.fillStyle = '#000';
  const sweepLow = (pts, h) => { const Ls = h / tanE, poly = (q) => { lg.beginPath(); lg.moveTo(px(q[0][0]), px(q[0][1])); for (const p of q.slice(1)) lg.lineTo(px(p[0]), px(p[1])); lg.closePath(); lg.fill(); };
    poly(pts); for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; poly([a, b, [b[0] + hx * Ls, b[1] + hz * Ls], [a[0] + hx * Ls, a[1] + hz * Ls]]); } };
  for (const [x, z, ax, az, rot] of planters) sweepLow(rect(x, z, ax, az, rot), 1.3);
  const aoCv = new OffscreenCanvas(VIS_N, VIS_N), ag = aoCv.getContext('2d');
  ag.fillStyle = '#fff'; ag.fillRect(0, 0, VIS_N, VIS_N); ag.fillStyle = '#000';
  const aoPoly = (q) => { ag.beginPath(); ag.moveTo(px(q[0][0]), px(q[0][1])); for (const p of q.slice(1)) ag.lineTo(px(p[0]), px(p[1])); ag.closePath(); ag.fill(); };
  for (const [x, z] of cols) aoPoly(rect(x, z, COL_W / 2 + 0.2, COL_W / 2 + 0.2));
  for (const [x, z] of trees) aoPoly(rect(x, z, 1.5, 1.5));
  for (const [x, z, ax, az, rot] of planters) aoPoly(rect(x, z, ax + 0.3, az + 0.3, rot));
  ag.lineWidth = VIS_N / S2 * 0.5; ag.strokeStyle = '#000'; ag.strokeRect(px(-HALF + 1.6), px(-HALF + 1.6), px(HALF - 1.6) - px(-HALF + 1.6), px(HALF - 1.6) - px(-HALF + 1.6));
  if (helix) { ag.beginPath(); ag.arc(px(0), px(0), HR / S2 * VIS_N + 1, 0, 2 * Math.PI); ag.arc(px(0), px(0), (WELL + 0.4) / S2 * VIS_N, 0, 2 * Math.PI, true);   // under the ramp, not its well
    ag.globalAlpha = 0.6; ag.fill(); ag.globalAlpha = 1; }
  // the planting map: what the leaves at the two sunward edges leave of the opening, by (place along the edge, height where the ray crosses it)
  const plCv = new OffscreenCanvas(PL_W, 2 * PL_H), pg = plCv.getContext('2d');
  pg.fillStyle = '#fff'; pg.fillRect(0, 0, PL_W, 2 * PL_H); pg.fillStyle = '#000'; pg.globalAlpha = 0.45;
  const entry = (x, y, z) => { const d1 = (x + HALF) / hx, d2 = (z + HALF) / hz, onX = d1 < d2, d = Math.min(d1, d2); return { onX, d, s: onX ? z - d * hz : x - d * hx, yE: y + d * tanE }; };
  for (const l of L) { const e = entry(l[0], l[1], l[2]); if (Math.abs(e.d) > 3) continue;
    pg.beginPath(); pg.ellipse((e.s + HALF) / S2 * PL_W, (e.onX ? 0 : PL_H) + e.yE / CEIL * PL_H, Math.max(0.6, l[9] * 0.5 / S2 * PL_W), Math.max(0.6, l[10] * 0.4 / CEIL * PL_H), 0, 0, 2 * Math.PI); pg.fill(); }
  const vis = blurOf(visCv, 0.8).getContext('2d').getImageData(0, 0, VIS_N, VIS_N).data, aod = blurOf(aoCv, 5).getContext('2d').getImageData(0, 0, VIS_N, VIS_N).data;
  const pl = blurOf(plCv, 0.7).getContext('2d').getImageData(0, 0, PL_W, 2 * PL_H).data;
  const low = blurOf(lowCv, 1.5).getContext('2d').getImageData(0, 0, VIS_N, VIS_N).data;
  const bil = (arr, W_, H_, u, v, ch) => { const x = Math.min(W_ - 1.001, Math.max(0, u * W_ - 0.5)), y = Math.min(H_ - 1.001, Math.max(0, v * H_ - 0.5)), i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const at = (a, b) => arr[((b * W_) + a) * 4 + ch] / 255; return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy; };
  const cpuVis = (x, y, z, plants = true) => {   // the shader's sunVis, on the CPU
    const e = entry(x, y, z), d = Math.max(0, e.d), yE = y + d * tanE, win = sm(PAR_H, PAR_H + 0.2, yE) * (1 - sm(EDGE_B - 0.12, EDGE_B, yE));
    if (win <= 0 || Math.max(Math.abs(x), Math.abs(z)) > HALF) return 0;
    const pv = plants ? bil(pl, PL_W, 2 * PL_H, (e.s + HALF) / S2, (Math.min(0.999, Math.max(0, yE / CEIL)) * PL_H + (e.onX ? 0 : PL_H)) / (2 * PL_H), 0) : 1;
    const lo = bil(low, VIS_N, VIS_N, (x + HALF) / S2, (z + HALF) / S2, 0);
    return bil(vis, VIS_N, VIS_N, (x + HALF) / S2, (z + HALF) / S2, 0) * win * pv * (lo + (1 - lo) * sm(0.25, 1.0, y));
  };
  const BN = 64, bArr = new Float32Array(BN * BN);   // the sunlit floor, box-blurred twice over about 4 m
  for (let j = 0; j < BN; j++) for (let i = 0; i < BN; i++) bArr[j * BN + i] = cpuVis(-HALF + (i + 0.5) * S2 / BN, 0.02, -HALF + (j + 0.5) * S2 / BN);
  for (let pass = 0; pass < 2; pass++) for (const horiz of [true, false]) { const src = bArr.slice(), R = 4;
    for (let j = 0; j < BN; j++) for (let i = 0; i < BN; i++) { let s = 0, n = 0; for (let k = -R; k <= R; k++) { const a = horiz ? i + k : i, b = horiz ? j : j + k; if (a < 0 || b < 0 || a >= BN || b >= BN) continue; s += src[b * BN + a]; n++; } bArr[j * BN + i] = s / n; } }
  const visU8 = new Uint8Array(VIS_N * VIS_N * 4);
  for (let j = 0; j < VIS_N; j++) for (let i = 0; i < VIS_N; i++) { const k = (j * VIS_N + i) * 4, u = (i + 0.5) / VIS_N * BN - 0.5, v = (j + 0.5) / VIS_N * BN - 0.5;
    const a = Math.min(BN - 1.001, Math.max(0, u)), b = Math.min(BN - 1.001, Math.max(0, v)), ia = Math.floor(a), ib = Math.floor(b), fa = a - ia, fb = b - ib;
    const bv = (bArr[ib * BN + ia] * (1 - fa) + bArr[ib * BN + ia + 1] * fa) * (1 - fb) + (bArr[(ib + 1) * BN + ia] * (1 - fa) + bArr[(ib + 1) * BN + ia + 1] * fa) * fb;
    visU8[k] = vis[k]; visU8[k + 1] = aod[k]; visU8[k + 2] = Math.round(Math.min(1, bv * 2.5) * 255); visU8[k + 3] = low[k]; }
  const plU8 = new Uint8Array(pl.length); plU8.set(pl); for (let k = 3; k < plU8.length; k += 4) plU8[k] = 255;
  const visTex = dataTex(visU8, VIS_N, VIS_N), plTex = dataTex(plU8, PL_W, 2 * PL_H);

  // ---- the light, in the shaders ----
  const sunCol = vec3(...SUN_COL), toSun = vec3(-SUN.x, -SUN.y, -SUN.z);
  const fallTo = (a, b, x) => float(1).sub(smoothstep(a, b, x));
  const mapUV = (P) => P.xz.add(HALF).div(S2);
  // whether a point is in the sun: its ray back to the sun crosses the open edge above the parapet and under the edge beam, past the footprints' shadow
  // and through the planting (plants = false for the leaves themselves, which would shade themselves)
  const sunVis = (P, plants = true) => {
    const d1 = P.x.add(HALF).div(hx), d2 = P.z.add(HALF).div(hz), onX = d1.lessThan(d2), d = min(d1, d2).max(0), yE = P.y.add(d.mul(tanE));
    const win = smoothstep(PAR_H, PAR_H + 0.2, yE).mul(fallTo(EDGE_B - 0.12, EDGE_B, yE)).mul(step(max(abs(P.x), abs(P.z)), HALF));
    const t4 = texture(visTex, mapUV(P)).level(0); let v = t4.r.mul(win).mul(mix(t4.a, float(1), smoothstep(0.25, 1.0, P.y)));
    if (plants) { const s = select(onX, P.z.sub(d.mul(hz)), P.x.sub(d.mul(hx)));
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
  const skyLight = (P, Nn) => vec3(0.9, 0.96, 1.06).mul(AMB).mul(openAt(P).mul(OPEN_GAIN).add(1)).mul(Nn.y.mul(0.1).add(0.9));
  // BOUNCE: the sunlit floor throws a warm light back up (blurred from the shadow map, no lightmap), most onto what faces down
  const bounce = (P, Nn) => sunCol.mul(vec3(0.95, 0.85, 0.75)).mul(BOUNCE).mul(texture(visTex, mapUV(P)).b).mul(Nn.y.mul(-0.35).add(0.65)).mul(fallTo(0, 20, P.y).mul(0.5).add(0.5));
  const aoAt = (P) => mix(texture(visTex, mapUV(P)).g.mul(0.6).add(0.4), float(1), smoothstep(0.0, 1.4, P.y));
  const facing = (P) => { const Nn = normalize(normalWorld); return select(dot(Nn, cameraPosition.sub(P)).greaterThan(0), Nn, Nn.negate()); };
  const lightOf = (alb, P, Nn) => { const vS = sunVis(P.add(Nn.mul(0.15)));
    return alb.mul(skyLight(P, Nn).add(bounce(P, Nn)).mul(aoAt(P)).add(sunCol.mul(SUN_I).mul(dot(Nn, toSun).max(0)).mul(vS))); };
  // HAZE: the room fades toward a pale air with distance, the open air brighter
  const hazeCol = vec3(0.16, 0.165, 0.175);
  const haze = (col, P) => mix(col, hazeCol, float(1).sub(exp(length(P.sub(cameraPosition)).mul(-HAZE_K))));
  const shade = (alb, withAir = true) => Fn(() => { const P = positionWorld, Nn = facing(P), c = haze(lightOf(alb(P, Nn), P, Nn), P); return withAir ? c.add(air(P)) : c; })();

  // ---- board-formed concrete: boards 0.3 m, their seams, grain and tone, tie-holes, a slow mottle, weather streaks ----
  const concrete = Fn(([u, v]) => {
    const bi = floor(v.div(0.3)), fv = fract(v.div(0.3));
    const tone = hash(bi.add(17.0)).mul(0.1).sub(0.05), grain = mx_noise_float(vec3(u.mul(0.9), v.mul(11), bi.mul(1.7))).mul(0.06);
    const mottle = mx_noise_float(vec3(u.mul(0.13), v.mul(0.13), 3.3)).mul(0.14), seam = smoothstep(0.0, 0.06, fv).mul(0.3).add(0.7);
    const streak = mx_noise_float(vec3(u.mul(2.3), v.mul(0.08), 7.1)).mul(0.08);
    const tu = fract(u.div(1.2)).sub(0.5).mul(1.2), tv = fract(v.div(0.9).add(0.5)).sub(0.5).mul(0.9), hole = smoothstep(0.025, 0.045, length(vec2(tu, tv))).mul(0.6).add(0.4);
    return vec3(0.40, 0.385, 0.36).mul(float(1).add(tone).add(grain).add(mottle).sub(streak)).mul(seam).mul(hole);
  });
  // PASS 2: the soffit cast on plywood forms: 2.4 x 1.2 m sheets, each its own tone, their seams with a small lip, cone tie-holes in a 1.2 x 0.6 m grid
  // (a dark core in a paler plug), pale lime bloom bled from the seams, darker damp where water stood, the ply's grain
  const formply = Fn(([u, v]) => {
    const su = u.div(2.4), sv = v.div(1.2), fu = fract(su), fv = fract(sv), id = hash(floor(su).mul(7.3).add(floor(sv).mul(13.1)).add(3.0));
    const e = min(min(fu, float(1).sub(fu)).mul(2.4), min(fv, float(1).sub(fv)).mul(1.2));
    const seam = smoothstep(0.004, 0.016, e).mul(0.4).add(0.6), lip = fallTo(0.016, 0.05, e).mul(0.07);
    const grain = mx_noise_float(vec3(u.mul(0.6), v.mul(9), id.mul(40))).mul(0.05), mottle = mx_noise_float(vec3(u.mul(0.35), v.mul(0.35), 1.9)).mul(0.1);
    const tr = length(vec2(fract(su.mul(2)).sub(0.5).mul(1.2), fract(sv.mul(2)).sub(0.5).mul(0.6)));
    const tie = smoothstep(0.024, 0.032, tr).mul(0.6).add(0.4).mul(float(1).add(fallTo(0.04, 0.055, tr).mul(smoothstep(0.024, 0.032, tr)).mul(0.22)));
    const bloom = fallTo(0.0, 0.3, e).mul(smoothstep(0.5, 0.8, mx_noise_float(vec3(u.mul(0.7), v.mul(0.7), 9.1)).mul(0.5).add(0.5))).mul(0.25);
    const damp = smoothstep(0.55, 0.8, mx_noise_float(vec3(u.mul(0.09), v.mul(0.09), 4.4)).mul(0.5).add(0.5)).mul(0.25);
    return vec3(0.43, 0.415, 0.39).mul(float(1).add(id.mul(0.16).sub(0.08)).add(grain).add(mottle).add(lip).sub(damp)).mul(seam).mul(tie).add(vec3(0.5, 0.49, 0.45).mul(bloom));
  });
  // the room's own light is all in its colour: a basic material otherwise multiplies it by the scene's environment (three's BasicLightingModel, combine
  // MultiplyOperation), which darkened or tinted every surface by whatever the capture saw in its mirror direction
  const basic = () => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.setupEnvironment = () => null; return m; };
  const mat = (alb, withAir = true) => { const m = basic(); m.colorNode = shade(alb, withAir); return m; };
  const concreteMat = (uvOf, k = 1, withAir = true) => mat((P, Nn) => concrete(...uvOf(P, Nn)).mul(k), withAir);
  const byFace = (P, Nn) => [select(abs(Nn.x).greaterThan(abs(Nn.z)), P.z, P.x), P.y];

  // ---- the soffit and its beams ----
  const hole = helix ? HR + 0.7 : 0;
  { const m = mat((P) => formply(P.x, P.z).mul(1.25));
    const soffit = new THREE.PlaneGeometry(S2 + 1.2, S2 + 1.2, 1, 1).rotateX(Math.PI / 2).translate(0, CEIL, 0), cut = m.colorNode;
    m.colorNode = Fn(() => { If(length(positionWorld.xz).lessThan(hole), () => { Discard(); }); return cut; })();
    room.add(new THREE.Mesh(soffit, m)); }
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
    const band = (P) => smoothstep(0.12, 0.16, P.y).mul(fallTo(0.95, 0.99, P.y)).mul(step(0.5, fract(P.y.add(P.x).add(P.z).mul(1.6))).mul(0.6).add(0.4)).mul(mx_noise_float(vec3(P.xz.mul(4), P.y.mul(5))).mul(0.3).add(0.7));
    room.add(new THREE.Mesh(mergeGeometries(geos.map(strip), false), mat((P, Nn) => { const [u, v] = byFace(P, Nn); return mix(concrete(u, v), vec3(0.42, 0.3, 0.06), band(P).mul(0.8)); }))); }

  // ---- the edges: the curved parapet (Preston), the trough's inner wall and its soil, the fins ----
  { const prof = [[0.3, 0], [0.3, 0.8], [0.22, 1.0], [0.05, PAR_H], [-0.12, PAR_H - 0.03], [-0.25, 0.9], [-0.32, 0.6], [-0.33, 0], [-0.33, -SLAB_T]];
    const pos = [], len = S2 + 0.7;
    for (let i = 0; i < prof.length - 1; i++) { const [z0, y0] = prof[i], [z1, y1] = prof[i + 1];
      pos.push(-len / 2, y0, z0, len / 2, y0, z0, len / 2, y1, z1, -len / 2, y0, z0, len / 2, y1, z1, -len / 2, y1, z1); }
    const pg2 = new THREE.BufferGeometry(); pg2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg2.computeVertexNormals();
    const wall = new THREE.BoxGeometry(S2 - 3.2, 0.78, 0.22).translate(0, 0.39, 1.6).toNonIndexed();
    const finG = new THREE.BoxGeometry(FIN_W, EDGE_B, FIN_D).translate(0, EDGE_B / 2, 0).toNonIndexed(), finGs = [];
    for (let k = 0; k < nFin; k++) finGs.push(finG.clone().translate(-HALF + (k + 0.5) * finP, 0, 0));
    room.add(new THREE.Mesh(onEdges(mergeGeometries([pg2, wall, ...finGs].map(strip), false)), concreteMat(byFace)));
    const soil = new THREE.PlaneGeometry(S2, 1.3).rotateX(-Math.PI / 2).translate(0, SOIL, 0.85);
    room.add(new THREE.Mesh(onEdges(soil), mat((P) => vec3(0.05, 0.036, 0.024).mul(mx_noise_float(vec3(P.xz.mul(6), 2.0)).mul(0.4).add(0.8)), false)));
    const boxes = trees.map(([x, z]) => new THREE.BoxGeometry(2.6, 0.9, 2.6).translate(x, 0.45, z).toNonIndexed())
      .concat(planters.map(([x, z, ax, az, rot = 0]) => new THREE.BoxGeometry(2 * ax, PLH, 2 * az).rotateY(rot).translate(x, PLH / 2, z).toNonIndexed()));
    if (planters.length) room.add(new THREE.Mesh(mergeGeometries(planters.map(([x, z, ax, az, rot = 0]) => strip(new THREE.PlaneGeometry(2 * ax - 0.24, 2 * az - 0.24).rotateX(-Math.PI / 2).rotateY(rot).translate(x, PLH + 0.004, z))), false),
      mat((P) => vec3(0.05, 0.036, 0.024).mul(mx_noise_float(vec3(P.xz.mul(6), 2.0)).mul(0.4).add(0.8)), false)));
    room.add(new THREE.Mesh(mergeGeometries(boxes, false), concreteMat(byFace)));
    const trunks = [];
    for (const p of tTrees) { trunks.push(new THREE.CylinderGeometry(0.06, 0.11, 3.1, 8).translate(p.x, SOIL + 1.55, p.z).toNonIndexed());
      for (let b = 0; b < 2; b++) trunks.push(new THREE.CylinderGeometry(0.03, 0.05, 1.2, 6).translate(0, 0.6, 0).rotateZ(0.6).rotateY(b * 2.6 + p.x).translate(p.x, 2.2 + b * 0.4, p.z).toNonIndexed()); }
    for (const [x, z, y0 = 0.9] of [...trees, ...wellTrees]) { trunks.push(new THREE.CylinderGeometry(0.09, 0.16, 4.2, 10).translate(x, 2.1 + y0, z).toNonIndexed());   // (y0: the bed's top)
      for (let b = 0; b < 3; b++) { const a = b * 2.1; trunks.push(new THREE.CylinderGeometry(0.04, 0.07, 1.6, 7).translate(0, 0.8, 0).rotateZ(0.7).rotateY(a).translate(x, 2.5 + y0 + b * 0.35, z).toNonIndexed()); } }
    room.add(new THREE.Mesh(mergeGeometries(trunks, false), mat((P) => vec3(0.07, 0.058, 0.045).mul(mx_noise_float(vec3(P.xz.mul(9), P.y.mul(3))).mul(0.3).add(0.85)), false))); }

  // ---- the ramp (L365): one turn a floor (rampY), a lane between a kerb wall inside and the upstand outside, round the planted well, up through the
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
    room.add(new THREE.Mesh(new THREE.CircleGeometry(WELL - 0.25, 96).rotateX(-Math.PI / 2).translate(0, WH - 0.06, 0),
      mat((P) => vec3(0.05, 0.036, 0.024).mul(mx_noise_float(vec3(P.xz.mul(6), 2.0)).mul(0.4).add(0.8)), false)));   // its soil, as the planters'
  }

  // ---- PASS 2: the car park's own bays. og's fixtures (posts, bars, blades, floor ring, the housings and their 12 m hangers) hidden; each bay a steel
  // ladder frame of two light bars hung on rods from the soffit, two steel masts carrying its blades, a precast plinth round the turntable with a lit
  // groove, the turntable in turned steel. The emitters wear og's own per-slot materials (og.js slotMats): og's light set still switches them on the
  // chosen bay only; their colour and the light set's are the car park's ----
  const { slots, meshReach } = ctx, litNow = w.lit();
  { let hidden = 0; const shells = [];
    for (const sl of slots) for (const c of sl.sg.children) { let own = false; c.traverse((o) => { if (o.material === sl.mats.bar) own = true; }); if (own) { c.visible = false; hidden++; } }
    scene.traverse((o) => { if (o.isMesh && o.parent === scene && o.material && o.material.isMeshPhysicalMaterial && o.material.metalness === 0.6 && o.material.roughness === 0.45) shells.push(o); });
    if (hidden !== slots.length || shells.length !== 1) throw new Error(`solar_carpark: og's fixtures not as expected (${hidden} slot groups, ${shells.length} housing meshes)`);
    shells[0].visible = false; }
  const barCol = new THREE.Color(BAY_BAR), accCol = new THREE.Color(BAY_ACC), rigL = [];
  scene.traverse((o) => { if (o.isRectAreaLight) { o.color.copy(o.userData.kind === 'bar' ? barCol : accCol); rigL.push(o); } });
  if (!rigL.length) throw new Error('solar_carpark: og\'s bay light set was not found');
  const steel = mat((P) => vec3(0.2, 0.205, 0.21).mul(mx_noise_float(vec3(P.xz.mul(3), P.y.mul(3))).mul(0.12).add(0.94)), false);
  const pIn = TT_R + 0.07, pOut = TT_R + 1.05;
  const plinthGeo = mergeGeometries([new THREE.RingGeometry(pIn, pOut - 0.04, 160, 1).rotateX(-Math.PI / 2).translate(0, TT_H, 0),
    new THREE.CylinderGeometry(pOut - 0.04, pOut, TT_H, 160, 1, true).translate(0, TT_H / 2, 0)].map(strip), false);
  const grooveGeo = new THREE.RingGeometry(pIn + 0.5, pIn + 0.55, 256, 1).rotateX(-Math.PI / 2).translate(0, TT_H + 0.003, 0);
  const plinthMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.75, metalness: 0 });
  { const pl = positionLocal, alb = concrete(atan(pl.z, pl.x).mul(length(pl.xz)), length(pl.xz).add(pl.y)).mul(0.78);
    plinthMat.colorNode = alb; plinthMat.lightsNode = lightsOf(rigL);   // the bay's own light set and nothing else (the sun is in its emissive)
    plinthMat.emissiveNode = Fn(() => { const P = positionWorld; return haze(lightOf(alb, P, normalize(normalWorld)), P); })(); }
  const deckStyle = (m) => {   // the turntable: turned steel, eight plates round a hub, an outer band, its sides dark
    const pl = positionLocal, rad = length(pl.xz), ang = atan(pl.z, pl.x), up = step(0.5, normalWorld.y);
    const a8 = fract(ang.div(2 * Math.PI / 8)), sd = max(min(a8, float(1).sub(a8)).mul(2 * Math.PI / 8).mul(rad), fallTo(0.54, 0.56, rad));
    const line = (d) => smoothstep(0.003, 0.01, d);
    const seams = line(sd).mul(line(abs(rad.sub(TT_R - 0.28)))).mul(line(abs(rad.sub(0.55)))).mul(0.6).add(0.4);
    const turned = mx_noise_float(vec3(rad.mul(60), ang.mul(0.8), 0.5)).mul(0.07).add(mx_noise_float(vec3(pl.xz.mul(0.8), 2.5)).mul(0.06)).add(1);
    const alb = mix(vec3(0.16, 0.165, 0.17), vec3(0.42, 0.43, 0.44).mul(turned).mul(seams), up);
    m.colorNode = alb; m.metalness = 0.8; m.roughness = 0.38; m.clearcoat = 0.25; m.clearcoatRoughness = 0.3;
    m.emissiveNode = Fn(() => { const P = positionWorld; return haze(lightOf(alb.mul(0.45), P, normalize(normalWorld)), P); })();
    m.needsUpdate = true; };
  slots.forEach((sl, i) => { const d = sl.deck; meshReach(d, true); deckStyle(d.material); meshReach(d, false); deckStyle(d.material); meshReach(d, i === litNow); });
  const tmp = buildSlot(THREE, { housing: steel, dark: steel }), bars = tmp.emitters.bars, blades = tmp.emitters.blades;
  const bx = Math.abs(bars[0].position.x), by = bars[0].position.y, frame = [];
  scene.updateMatrixWorld(true);
  for (const sl of slots) {
    const add = (g) => frame.push(strip(g).applyMatrix4(sl.sg.matrixWorld));
    for (const b of bars) add(new THREE.BoxGeometry(0.5, 0.14, 6.7).translate(b.position.x, by + 0.075, 0));   // the bars' channels
    for (const zz of [-2.7, 2.7]) { add(new THREE.BoxGeometry(2 * bx + 1.0, 0.08, 0.12).translate(0, by + 0.19, zz));   // the ladder's rungs, and its rods to the soffit
      for (const xx of [-(bx + 0.45), bx + 0.45]) { add(new THREE.CylinderGeometry(0.014, 0.014, CEIL - by - 0.23, 6).translate(xx, (CEIL + by + 0.23) / 2, zz));
        add(new THREE.BoxGeometry(0.18, 0.03, 0.18).translate(xx, CEIL - 0.015, zz)); } }
    for (const b of blades) { add(new THREE.BoxGeometry(0.44, CEIL, 0.2).translate(0, 0, -0.13).applyQuaternion(b.quaternion).translate(b.position.x, CEIL / 2, b.position.z));   // a mast, floor to soffit
      add(new THREE.BoxGeometry(0.8, 0.04, 0.6).applyQuaternion(b.quaternion).translate(b.position.x, 0.02, b.position.z)); }
    add(new THREE.TorusGeometry(pOut - 0.02, 0.025, 6, 200).rotateX(Math.PI / 2).translate(0, TT_H, 0));   // the plinth's steel edge
    for (const b of [...bars, ...blades]) { const e = new THREE.Mesh(b.geometry, bars.includes(b) ? sl.mats.bar : sl.mats.blade); e.position.copy(b.position); e.quaternion.copy(b.quaternion); sl.sg.add(e); }
    const plinth = new THREE.Mesh(plinthGeo, plinthMat); sl.sg.add(new THREE.Mesh(grooveGeo, sl.mats.ring), plinth);
    sl.reach.push(plinth); meshReach(plinth, sl.i === litNow);   // L365: lit with its slot only (og's L338 rule: the set reaches the lit slot), as the deck
    sl.mats.bar.emissive.copy(barCol); for (const k of ['blade', 'ring', 'rim']) sl.mats[k].emissive.copy(accCol);
  }
  room.add(new THREE.Mesh(mergeGeometries(frame, false), steel));

  // ---- the floor (og's): re-laid as the deck's square, its bay light kept, the concrete, painted bays, the sun and its bounce laid over it ----
  let ground = null;
  scene.traverse((o) => { if (o.isMesh && o.geometry.type === 'CircleGeometry' && o.material.alphaMap && o.material.emissiveNode) ground = o; });
  if (!ground) throw new Error('solar_carpark: og\'s floor was not found');
  { const gR = rr + 60, F = S2 + 0.7, plane = new THREE.PlaneGeometry(F, F, 1, 1), p = plane.attributes.position, u = plane.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) / gR + 1) / 2, (p.getY(i) / gR + 1) / 2);   // og's circle's own uv, so its floor picture keeps its scale
    plane.rotateX(-Math.PI / 2); ground.geometry.dispose(); ground.geometry = plane;
    const m = ground.material; m.alphaMap = null; m.transparent = false;   // (og's floor picture and its grid went: the bay's light set lights the concrete)
    const floorAlb = (P) => {
      const g = fract(P.xz.div(5.4)), jd = min(min(g.x, float(1).sub(g.x)), min(g.y, float(1).sub(g.y))).mul(5.4), joint = smoothstep(0.004, 0.02, jd).mul(0.45).add(0.55);
      const tone = mx_noise_float(vec3(P.xz.mul(0.18), 1.7)).mul(0.18).add(0.82), tyre = mx_noise_float(vec3(P.x.mul(0.25), P.z.mul(0.25), 4.2)).mul(0.5).add(0.5);
      const cell = floor(P.xz.div(5.4)), slab = hash(cell.x.mul(3.1).add(cell.y.mul(17.3)).add(2.0)).mul(0.1).sub(0.05);   // each pour its own tone
      const trowel = mx_noise_float(vec3(P.x.mul(1.6).add(P.z.mul(0.9)), P.z.mul(1.6).sub(P.x.mul(0.9)), 6.1)).mul(0.05), agg = mx_noise_float(vec3(P.xz.mul(9), 8.8)).mul(0.035);
      const stain = smoothstep(0.55, 0.85, mx_noise_float(vec3(P.xz.mul(0.55), 3.9)).mul(0.5).add(0.5)).mul(0.28);   // oil and damp
      const n = float(HALF).sub(max(abs(P.x), abs(P.z))), s = select(abs(P.x).greaterThan(abs(P.z)), P.z, P.x);
      // the stall lines (L365: box-filtered, so the far ones fade into the concrete instead of crawling; a hard step before)
      const sp = s.div(2.6), fs = fwidth(sp), across = mix(pulse(fract(sp).sub(0.5), 0.022, fs), float(0.044), smoothstep(0.5, 1.0, fs));
      const stall = across.mul(smoothstep(1.85, 1.9, n)).mul(fallTo(6.8, 6.85, n)).add(pulse(n.sub(6.85), 0.05, fwidth(n)));
      const corner = step(HALF - 6, min(abs(P.x), abs(P.z)));
      const paint = stall.mul(float(1).sub(corner)).mul(smoothstep(0.35, 0.6, mx_noise_float(vec3(P.xz.mul(1.3), 5.5)).add(0.6)));
      const conc = vec3(0.34, 0.325, 0.3).mul(tone.add(slab).add(trowel).add(agg)).mul(float(1).sub(tyre.mul(0.12)).sub(stain)).mul(joint);
      // MOSS: patchy in the joints, and thicker where the floor is sheltered (the floor's AO: walls, columns, planters)
      const near = float(1).sub(texture(visTex, mapUV(P)).g), mn = mx_noise_float(vec3(P.xz.mul(0.8), 12.3)).mul(0.5).add(0.5), fine = mx_noise_float(vec3(P.xz.mul(7), 2.2)).mul(0.5).add(0.5);
      const inJoint = fallTo(0.015, mn.mul(0.08).add(0.03), jd).mul(smoothstep(0.35, 0.6, mn));
      const moss = max(inJoint, near.mul(1.4).clamp(0, 1).mul(smoothstep(0.3, 0.7, mn.mul(0.7).add(fine.mul(0.3))))).mul(smoothstep(0.25, 0.55, fine));
      return mix(mix(conc, vec3(0.55, 0.53, 0.47), paint.mul(0.75)), mix(vec3(0.03, 0.05, 0.018), vec3(0.075, 0.09, 0.03), fine), moss.mul(0.9)); };
    m.emissiveNode = Fn(() => { const P = positionWorld, Nn = vec3(0, 1, 0);
      return haze(lightOf(floorAlb(P), P, Nn), P).add(air(P)); })();
    m.colorNode = Fn(() => floorAlb(positionWorld))(); m.roughness = 0.78; m.lightsNode = lightsOf(rigL);
    m.needsUpdate = true; }

  // ---- the leaves: one instanced card each, cut to its kind's outline in the shader ----
  { const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), n = L.length, at = new Float32Array(n * 4);
    const im = new THREE.InstancedMesh(geo, basic(), n), M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3();
    L.forEach((l, i) => { Z.set(l[3], l[4], l[5]); Y.set(l[6], l[7], l[8]).addScaledVector(Z, -Y.set(l[6], l[7], l[8]).dot(Z)); if (Y.lengthSq() < 1e-6) Y.set(0, 1, 0).cross(Z); Y.normalize();
      X.crossVectors(Y, Z).normalize(); M.makeBasis(X.multiplyScalar(l[9]), Y.multiplyScalar(l[10]), Z).setPosition(P.set(l[0], l[1], l[2])); im.setMatrixAt(i, M);
      at.set([l[11], l[12], Math.min(1, l[13]), r()], i * 4); });
    geo.setAttribute('aLeaf', new THREE.InstancedBufferAttribute(at, 4));
    // the cut: > 0 inside the kind's outline and outside its bite (L365: the teeth and the bite fade below what a pixel can show, by the leaf's length
    // on screen in pixels); built by both the colour (its Discard) and, with SAMPLES, the opacity (its coverage, alpha-to-coverage)
    const cutOf = () => {
      const a = attribute('aLeaf', 'vec4'), kind = a.x, sd = a.w, p = uv(), x = p.x.sub(0.5).abs().mul(2), y = p.y;
      const px = float(1).div(max(fwidth(y), 1e-5));
      const ov = pow(sin(pow(y, float(0.85)).mul(Math.PI)).max(0), float(0.8));
      const strap = smoothstep(0.0, 0.1, y).mul(float(1).sub(pow(y, float(5))));
      const ht = pow(sin(y.mul(0.85).add(0.15).mul(Math.PI)).max(0), float(0.6)).mul(fallTo(0.0, 0.16, y).mul(0.25).add(1)).mul(smoothstep(0.0, 0.1, y.add(x.mul(0.12))));
      const serr = float(1).sub(abs(sin(y.mul(38).add(sd.mul(20)))).mul(0.07).mul(step(kind, 0.5)).mul(smoothstep(30, 60, px)));
      const wv = select(kind.lessThan(0.5), ov, select(kind.lessThan(1.5), strap, ht)).mul(serr);
      const biteOn = step(0.86, sd).mul(smoothstep(16, 32, px)), bd = length(vec2(x.sub(0.9), y.sub(sd.mul(3).fract().mul(0.6).add(0.2))));
      return min(wv.sub(x), bd.sub(biteOn.mul(0.22)).add(float(1).sub(biteOn)));
    };
    // the pixel's share inside the cut's edge, as a share of the samples the card's own triangle already covers (MSAA counts the card's edge itself:
    // without the division a small leaf, mostly card edge, was thinned twice, lighter than its 2x-supersampled picture in E's L365 clips)
    const cardOf = () => { const p = uv(), x = p.x.sub(0.5).abs().mul(2), y = p.y, e1 = (d) => d.div(fwidth(d).max(1e-5)).add(0.5).clamp(0, 1);
      return e1(float(1).sub(x)).mul(e1(min(y, float(1).sub(y)))).max(0.125); };
    const covOf = (e) => e.div(fwidth(e).max(1e-5)).add(0.5).clamp(0, 1).div(cardOf()).min(1);
    if (SAMPLES) { im.material.alphaToCoverage = true; im.material.opacityNode = Fn(() => covOf(cutOf()))(); }
    im.material.colorNode = Fn(() => {
      const a = attribute('aLeaf', 'vec4'), tone = a.y, ao = a.z, sd = a.w, kind = a.x, p = uv(), x = p.x.sub(0.5).abs().mul(2), y = p.y, e = cutOf();
      If(SAMPLES ? covOf(e).lessThanEqual(0) : e.lessThan(0), () => { Discard(); });
      const P = positionWorld, Nn = facing(P);
      const base = mix(mix(vec3(0.012, 0.03, 0.012), vec3(0.04, 0.062, 0.02), tone), vec3(0.07, 0.06, 0.022), step(0.93, tone).mul(0.7));   // dark, low-saturation greens, a few yellowing
      const blue = select(kind.lessThan(1.5), float(1), float(0.85)), vein = float(1).add(fallTo(0.0, 0.06, x).mul(0.35)).add(fallTo(0.0, 0.03, abs(fract(y.mul(7).add(x.mul(2.2))).sub(0.5))).mul(0.08));
      const alb = base.mul(vein).mul(mix(0.6, 1.0, y)).mul(vec3(1, 1, blue)), vis = sunVis(P, false);
      const dap = smoothstep(0.35, 0.75, ao.add(hash(sd.mul(91)).sub(0.5).mul(0.6)));
      const front = dot(Nn, toSun).max(0), back = dot(Nn, toSun.negate()).max(0);
      const sunL = sunCol.mul(SUN_I).mul(vis).mul(dap).mul(alb.mul(front).add(alb.mul(vec3(2.2, 3.0, 0.9)).add(vec3(0.012, 0.02, 0.0)).mul(back).mul(0.55)));
      const sheen = pow(float(1).sub(abs(dot(Nn, normalize(cameraPosition.sub(P))))), float(4)).mul(0.03);
      return haze(alb.mul(skyLight(P, Nn).mul(1.4).add(bounce(P, Nn)).add(vec3(0.5, 0.55, 0.5)).mul(ao)).add(sunL).add(sheen), P);   // (+ the room's fill: a leaf in the core's shade still reads green)
    })();
    im.frustumCulled = false; room.add(im); }

  // ---- the sun on the car: a warm directional accent (it reaches only what og's light set reaches), scaled by whether the chosen bay is in the sun ----
  const sun = new THREE.DirectionalLight(new THREE.Color(...SUN_COL), SUN_CAR); sun.position.set(-SUN.x * 60, -SUN.y * 60, -SUN.z * 60); scene.add(sun, sun.target);
  const bayVis = (i) => { const f = frameAt(slotPhi(i, N), N, rr); let s = 0; for (const y of [0.4, 0.8, 1.2]) for (const dx of [-1.5, 0, 1.5]) for (const dz of [-1.5, 0, 1.5]) s += cpuVis(f.x + dx, y, f.z + dz); return s / 27; };
  const bayV = Array.from({ length: N }, (_, i) => bayVis(i));
  // the sky and the city beyond: the low sun, a warm haze toward it, three bands of blocks on the horizon, the land below
  scene.backgroundNode = Fn(() => {
    const d = normalize(positionWorldDirection), el = d.y, cs = dot(d, toSun).max(0), az = atan(d.z, d.x);
    const hor = mix(vec3(0.42, 0.47, 0.55), vec3(1.0, 0.7, 0.42), pow(cs, float(3)));
    const sky = mix(hor, vec3(0.2, 0.34, 0.6), smoothstep(0.0, 0.6, el)).mul(0.6).add(vec3(1.0, 0.78, 0.5).mul(pow(cs, float(40)).mul(1.2))).add(vec3(1, 0.92, 0.8).mul(smoothstep(0.99985, 0.99995, cs).mul(40)));
    const band = (C, hmax, base, sd) => { const c = floor(az.mul(C / (2 * Math.PI)).add(sd)); return pow(hash(c.add(sd * 7)), float(2.2)).mul(hmax).add(base).mul(step(0.22, hash(c.add(sd * 13 + 50)))); };
    const slate = vec3(0.07, 0.08, 0.09).mul(float(1).sub(cs.mul(0.5)));
    const land = mix(hor.mul(0.75), vec3(0.11, 0.13, 0.1), smoothstep(-0.01, -0.25, el));
    let c = select(el.lessThan(-0.006), land, sky);
    c = select(el.lessThan(band(420, 0.022, 0.003, 1).sub(0.006)), mix(hor, slate, 0.45), c);
    c = select(el.lessThan(band(170, 0.04, 0.0, 2).sub(0.008)), mix(hor, slate, 0.65), c);
    c = select(el.lessThan(band(70, 0.055, -0.004, 3).sub(0.01)), mix(hor, slate.mul(vec3(0.9, 1.05, 0.9)), 0.82), c);
    return c;
  })();
  // THE PAINT REFLECTS THE ROOM: one capture from inside, between the ring and the ramp near slot 0, made a PMREM once (og's MRT meshes hidden: a
  // material with its own mrtNode cannot draw into the capture's one target)
  const hid = []; scene.traverse((o) => { if (o.isMesh && o.visible && o.material && o.material.mrtNode) hid.push(o); });
  for (const m of hid) m.visible = false;
  const capR = helix ? (HR + rr - 3.6) / 2 : 0;
  const envRT = new THREE.PMREMGenerator(ctx.renderer).fromScene(scene, 0.03, 0.1, 160, { position: new THREE.Vector3(0, 2.5, capR) });
  for (const m of hid) m.visible = true;
  scene.environmentNode = TSL.pmremTexture(envRT.texture);
  scene.environmentIntensity = ENV;

  // ---- the stills' views (W.solar), over the glide's place ----
  let view = null;
  W.solar = { view: (m) => { view = m || null; }, info: () => ({ rr: +rr.toFixed(2), half: +HALF.toFixed(2), cols: cols.length, fins: fins.length, helix: helix ? HR : 0, ramp: rampM, planters: planters.length, leaves: L.length, bayVis: bayV.map((v) => +v.toFixed(2)) }) };
  const place = () => {
    w.place(); const i = chosen(); sun.intensity = SUN_CAR * (0.25 + 0.75 * (bayV[i] || 0));
    if (!view) return;
    const f = frameAt(slotPhi(i, N), N, rr), cam = toWorld(f, CAM_LOCAL), tg = toWorld(f, TARGET_LOCAL), d = new THREE.Vector3(cam[0] - tg[0], 0, cam[2] - tg[2]).normalize();
    if (view === 'wide') { const back = Math.min(6, HALF - 2.5 - Math.hypot(cam[0], cam[2])); camera.position.set(cam[0] + d.x * back, 4.4, cam[2] + d.z * back); camera.lookAt(tg[0] * 0.3 - 5, 2.3, tg[2] * 0.3); camera.fov = 62; }
    else { camera.position.set(tg[0] + (cam[0] - tg[0]) * 0.42, 2.35, tg[2] + (cam[2] - tg[2]) * 0.42); camera.lookAt(tg[0], 0.55, tg[2]); camera.fov = 32; }
    camera.updateProjectionMatrix();
  };
  // L365: the samples the scene pass is drawn with (world.js), and the frame's alpha held at 1 (alpha-to-coverage leaves an edge's resolved alpha
  // under 1, which the page's black would show through)
  return { ...w, place, samples: SAMPLES, post: SAMPLES ? (sp) => vec4(w.post(sp).rgb, 1) : w.post };
}
