// app/home/world/hub/garden.js: THE GREEN: planters, small trees, shrubs, grass and vines, every leaf an instance.
//
//   const g = plant(ctx, S, cols)   places everything (no material yet: the sun's maps are baked from the leaves first). S the room's sizes, cols the
//                                   columns [x, z]. One seeded random runs through it in order, so a change early in it moves every leaf after it.
//     g.L                           a row per leaf (its fields: below); g.trees, g.tTrees, g.planters, g.wellTrees, g.WELL, g.WH where the solid parts stand
//   g.buildBeds(room, mats)         soil, planter boxes, trunks
//   g.buildWell(room, mats)         the soil of the bed inside the ramp (its wall is the ramp's)
//   g.buildLeaves(room, mats)       the leaves
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { frameAt, slotPhi, toWorld, CAM_LOCAL } from '../ringlayout.js';
import { fallTo, SUN_I } from './sun.js';
import { strip } from './materials.js';
const { Fn, If, Discard, float, vec2, vec3, uv, positionWorld, cameraPosition, normalize, dot, abs, fract, sin, length,
  smoothstep, mix, pow, hash, max, min, select, attribute, step, fwidth } = TSL;

// Against shimmer: the scene pass drawn with SAMPLES samples (world.js reads the theme's `samples`), so the leaves' cut
// is alpha-to-coverage (no hard Discard edge to crawl in a glide) and the room's thin geometry (fins, rods, rails, masts) is anti-aliased with it.
// 0 is the old hard cut, the leaves' detail still faded by size.
export const SAMPLES = 4;
const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export function plant(ctx, S, cols) {
  const { N } = ctx, { rr, HALF, S2, GRID, RI, HR, helix, a0R, rampY, nFin, finP, EDGES, onEdges, CEIL, EDGE_B, PAR_H, COL_W, RAMP_UP } = S;
  const r = rng(29);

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

  // ---- the green brought inward. Planters between neighbouring outer columns, clear of every bay's camera; green trailing off the ramp's rail ----
  const cams = Array.from({ length: N }, (_, i) => toWorld(frameAt(slotPhi(i, N), N, rr), CAM_LOCAL));
  const boxGap = (qx, qz, x, z, ax, az) => Math.hypot(Math.max(0, Math.abs(qx - x) - ax), Math.max(0, Math.abs(qz - z) - az));
  const planters = [];   // [x, z, half along x, half along z]
  { const key = (x, z) => `${x.toFixed(2)},${z.toFixed(2)}`, have = new Set(cols.map(([x, z]) => key(x, z)));
    for (const [x, z] of cols) for (const [dx, dz] of [[GRID, 0], [0, GRID]]) {
      if (!have.has(key(x + dx, z + dz))) continue;
      const cx = x + dx / 2, cz = z + dz / 2, ax = dx ? (GRID - COL_W) / 2 - 0.35 : 0.55, az = dz ? (GRID - COL_W) / 2 - 0.35 : 0.55;
      if (cams.every(([qx, , qz]) => boxGap(qx, qz, cx, cz, ax, az) > 1.2)) planters.push([cx, cz, ax, az]);
    }
    // the ring between the bays planted (19.5 m of floor between bays at rr 21.75): a long low planter on the circle midway between each two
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
  // THE WELL inside the ramp planted, the green at the room's centre: a round raised bed, shrubs and grass round its lip with green trailing over it, four small trees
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

  // ---- the beds and the wood ----
  const buildBeds = (room, mats) => {
    const soil = new THREE.PlaneGeometry(S2, 1.3).rotateX(-Math.PI / 2).translate(0, SOIL, 0.85);
    room.add(new THREE.Mesh(onEdges(soil), mats.soilMat()));
    const boxes = trees.map(([x, z]) => new THREE.BoxGeometry(2.6, 0.9, 2.6).translate(x, 0.45, z).toNonIndexed())
      .concat(planters.map(([x, z, ax, az, rot = 0]) => new THREE.BoxGeometry(2 * ax, PLH, 2 * az).rotateY(rot).translate(x, PLH / 2, z).toNonIndexed()));
    if (planters.length) room.add(new THREE.Mesh(mergeGeometries(planters.map(([x, z, ax, az, rot = 0]) => strip(new THREE.PlaneGeometry(2 * ax - 0.24, 2 * az - 0.24).rotateX(-Math.PI / 2).rotateY(rot).translate(x, PLH + 0.004, z))), false), mats.soilMat()));
    room.add(new THREE.Mesh(mergeGeometries(boxes, false), mats.concreteMat(mats.byFace)));
    const trunks = [];
    for (const p of tTrees) { trunks.push(new THREE.CylinderGeometry(0.06, 0.11, 3.1, 8).translate(p.x, SOIL + 1.55, p.z).toNonIndexed());
      for (let b = 0; b < 2; b++) trunks.push(new THREE.CylinderGeometry(0.03, 0.05, 1.2, 6).translate(0, 0.6, 0).rotateZ(0.6).rotateY(b * 2.6 + p.x).translate(p.x, 2.2 + b * 0.4, p.z).toNonIndexed()); }
    for (const [x, z, y0 = 0.9] of [...trees, ...wellTrees]) { trunks.push(new THREE.CylinderGeometry(0.09, 0.16, 4.2, 10).translate(x, 2.1 + y0, z).toNonIndexed());   // (y0: the bed's top)
      for (let b = 0; b < 3; b++) { const a = b * 2.1; trunks.push(new THREE.CylinderGeometry(0.04, 0.07, 1.6, 7).translate(0, 0.8, 0).rotateZ(0.7).rotateY(a).translate(x, 2.5 + y0 + b * 0.35, z).toNonIndexed()); } }
    room.add(new THREE.Mesh(mergeGeometries(trunks, false), mats.barkMat())); };
  const buildWell = (room, mats) => room.add(new THREE.Mesh(new THREE.CircleGeometry(WELL - 0.25, 96).rotateX(-Math.PI / 2).translate(0, WH - 0.06, 0), mats.soilMat()));   // its soil, as the planters'

  // ---- the leaves: one instanced card each, cut to its kind's outline in the shader ----
  const buildLeaves = (room, mats) => { const { sun, basic } = mats, { sunVis, facing, haze, skyLight, bounce, sunCol, toSun, uFill } = sun;
    const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), n = L.length, at = new Float32Array(n * 4);
    const im = new THREE.InstancedMesh(geo, basic(), n), M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3();
    L.forEach((l, i) => { Z.set(l[3], l[4], l[5]); Y.set(l[6], l[7], l[8]).addScaledVector(Z, -Y.set(l[6], l[7], l[8]).dot(Z)); if (Y.lengthSq() < 1e-6) Y.set(0, 1, 0).cross(Z); Y.normalize();
      X.crossVectors(Y, Z).normalize(); M.makeBasis(X.multiplyScalar(l[9]), Y.multiplyScalar(l[10]), Z).setPosition(P.set(l[0], l[1], l[2])); im.setMatrixAt(i, M);
      at.set([l[11], l[12], Math.min(1, l[13]), r()], i * 4); });
    geo.setAttribute('aLeaf', new THREE.InstancedBufferAttribute(at, 4));
    // the cut: > 0 inside the kind's outline and outside its bite (the teeth and the bite fade below what a pixel can show, by the leaf's length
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
    // without the division a small leaf, mostly card edge, was thinned twice, lighter than its 2x-supersampled picture)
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
      return haze(alb.mul(skyLight(P, Nn).mul(1.4).add(bounce(P, Nn)).add(vec3(0.5, 0.55, 0.5).mul(uFill)).mul(ao)).add(sunL).add(sheen), P);   // (+ the room's fill: a leaf in the core's shade still reads green)
    })();
    im.frustumCulled = false; room.add(im); };
  return { L, trees, tTrees, planters, wellTrees, WELL, WH, buildBeds, buildWell, buildLeaves };
}
