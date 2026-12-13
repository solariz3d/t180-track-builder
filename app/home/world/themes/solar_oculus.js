// app/home/world/themes/solar_oculus.js (L362 O, a showroom CONCEPT, not for landing: exo_memory/loop/plan_showroom_concepts_2026-12-13.md, pane O):
// THE OCULUS CONSERVATORY (the Pantheon's one opening, the Barbican's terraced green). The showroom ring as it is (og.js: the turntables, the slot
// records, the glide, the chosen slot's fixtures and its one light set, the SSR post), closed in a board-formed concrete drum under a coffered dome
// with ONE oculus over the ring's centre. The sun comes through it as one slanting shaft and lands as a disc on the floor inside the ring; the disc
// walks slowly round (SUN.SWEEP), so the room is a sundial. Terraced balconies step up the drum, their parapet planters spilling vines, tree ferns
// standing on them; a fern canopy hangs on a ring round the oculus, lit from above.
//
// The bay light wins: the chosen slot keeps og's bars, blades and floor pool; every other car and deck falls to the room's environment, which is
// made here (a dark concrete room with the oculus bright at its top), not the look's open sky. The sun is the accent: its disc and its shaft, its
// warm bounce on the concrete near the disc, and the oculus's glint in the paint.
//
// Everything is procedural (concrete, coffers, leaves, fronds): no picture is read but og's own floor pool (bake/<look>_pool.png, the lit slot's
// fixtures on the floor). The room's surfaces are unlit-by-lights (basic) materials with this file's own light (roomLight): the slot's light set
// never reaches them, so they cost no area-light shading. The floor is the one lit surface (the set's sheen round the deck, as og's LIT_FLOOR).
//
// THE INTERFACE: og's (load, build(ctx) -> the world); build calls og.build and adds the room; the world returned is og's with tick wrapped.
// W.oculus, for the measuring surface: { disc(rad) sets the disc's angle round the ring, at() its angle, dims, deckDim }.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { float, vec2, vec3, uniform, positionWorld, normalWorld, cameraPosition, normalView, positionViewDirection, abs, dot, smoothstep, mix, fract, floor,
  length, max, min, atan, sqrt, texture, instanceIndex, pmremTexture, uv, sin, pow, vec4, exp, fog, densityFogFactor } from '../../../vendor/three/build/three.tsl.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import * as og from './og.js';
import { ringRadius, frameAt, toWorld, slotPhi, CAM_LOCAL } from '../ringlayout.js';
const HERE = (p) => new URL(p, import.meta.url).href;

// ---- the room's sizes, from the ring's (every one a named constant; the ring of 16 gives the numbers in brackets) ----
export const ROOM = {
  DRUM_PAD: 9,          // m the drum stands beyond the cameras' circle [55 m radius]
  DRUM_H: 0.53,         // the drum's top, x the ring's radius, at least 12 m [19 m]
  OCULUS_H: 0.95,       // the oculus's height, x the ring's radius, at least 20 m [34 m]
  OCULUS_R: 0.09,       // the oculus's radius, x the ring's radius, at least 2.2 m [3.2 m]
  TIERS: [[0.29, 4.4], [0.55, 3.1], [0.81, 1.8]],   // the balconies: height (x the drum's) and depth in from the drum (m): terraced, stepping back as they rise
  PARAPET: 1.1,         // m, the parapet planters' height
};
export const SUN = {
  PATH: 0.78,           // the disc's distance from the centre, x the ring's radius: inside the ring, clear of the decks [28 m]
  LEAD: 0.24,           // rad round the ring from the chosen slot at the open: the disc beside the chosen car, the shaft across the view
  SWEEP: 0.25,          // deg/s the disc walks round (a full turn in 24 min)
  E: 3.4,               // the disc's irradiance (x the floor's albedo)
  COL: [1.0, 0.8, 0.56],// warm
  BEAM: 0.2,            // the shaft's additive strength at its thickest
  BOUNCE: 48,           // the disc's warm bounce onto the room (fake GI: a gain over the disc's own falloff; the addendum's BOUNCE)
  SKY: 11,              // the oculus's sky onto the room (gain)
  SKY_COL: [0.62, 0.72, 0.9],
  AMB: 0.055,           // the room's ambient (the concrete's own grey)
  COVE: 0.09,           // the soft glow above each balcony slab
};
export const HAZE = { COL: [0.05, 0.045, 0.04], DENSITY: 0.0055, HEIGHT: 16 };   // a faint height fog (the addendum's HAZE, with the additive shaft): thicker low, gone by the dome
export const ENV_INTENSITY = 1.0;   // the room environment's strength on the cars (og: the look's sky at 0.6)
export const ENV_AT = [0, 3, 0], ENV_SIZE = 256;   // where and how fine the room's environment is captured
export const DECK_DIM = 0.45;       // og's decks carry the look's open sky; in the closed room they are dimmed to it

export const lens = og.lens;
export const load = og.load;

// ---- procedural helpers (TSL) ----
const hash = (p) => { const p3 = fract(vec3(p.x, p.y, p.x).mul(0.1031)), q = p3.add(dot(p3, p3.yzx.add(33.33))); return fract(q.x.add(q.y).mul(q.z)); };
const vnoise = (p) => { const i = floor(p), f = fract(p), u = f.mul(f).mul(f.mul(-2).add(3));
  return mix(mix(hash(i), hash(i.add(vec2(1, 0))), u.x), mix(hash(i.add(vec2(0, 1))), hash(i.add(vec2(1, 1))), u.x), u.y); };
const edge = (x, period) => float(0.5).sub(abs(fract(x.div(period)).sub(0.5))).mul(period);   // m to the nearest line of a grid of `period` m
function inward(geo) {   // a surface seen from inside: normals in, triangles turned (so FrontSide and normalWorld both hold)
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.normal, p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  for (let i = 0; i < p.count; i += 3) for (const a of [p, n, u]) { if (!a) continue; const s = a.itemSize, t = a.array; for (let k = 0; k < s; k++) { const x = t[(i + 1) * s + k]; t[(i + 1) * s + k] = t[(i + 2) * s + k]; t[(i + 2) * s + k] = x; } }
  return g;
}

export async function build(ctx) {
  const { renderer, scene, N, slots, chosen, looks, W } = ctx;
  const world = await og.build(ctx);

  // ---- the sizes ----
  const rr = ringRadius(N), camR = Math.hypot(...toWorld(frameAt(0, N), CAM_LOCAL).filter((_, k) => k !== 1)) || 10;
  const Rd = camR + ROOM.DRUM_PAD, Hd = Math.max(12, ROOM.DRUM_H * rr), Ho = Math.max(20, ROOM.OCULUS_H * rr), ro = Math.max(2.2, ROOM.OCULUS_R * rr);
  const path = SUN.PATH * rr, elev = Math.atan2(Ho, Math.max(path, 1e-3));
  const tiers = ROOM.TIERS.map(([h, d]) => ({ y: h * Hd, r: Rd - d }));

  // ---- the light every room surface takes (basic materials: no light set reaches them) ----
  const uDisc = uniform(new THREE.Vector2(path, 0)), sunCol = vec3(...SUN.COL), skyCol = vec3(...SUN.SKY_COL);
  const detail = () => float(1).sub(smoothstep(22, 70, length(positionWorld.sub(cameraPosition))));   // fine lines fade with distance (no shimmer)
  const roomLight = (n, extra = float(0)) => {
    const p = positionWorld, q = vec3(uDisc.x, 0, uDisc.y).sub(p), r2 = dot(q, q).add(1), r = sqrt(r2), qn = q.div(r);
    const bounce = sunCol.mul(SUN.E * 0.3 * SUN.BOUNCE * ro * ro).mul(max(dot(n, qn), 0)).mul(p.y.div(r).mul(0.8).add(0.2)).div(r2.add(ro * ro * 4));
    const o = vec3(0, Ho, 0).sub(p), o2 = dot(o, o).add(1), ol = sqrt(o2);
    const sky = skyCol.mul(SUN.SKY * ro * ro).mul(max(dot(n, o.div(ol)), 0)).mul(o.y.div(ol)).div(o2.add(ro * ro * 4));
    let cove = float(0); const rho = length(p.xz);
    for (const t of tiers) { const d = p.y.sub(t.y + ROOM.PARAPET), below = float(1).sub(smoothstep(-0.2, 0, d)); cove = cove.add(float(1).sub(smoothstep(0, 2.6, d).add(below).min(1)).mul(smoothstep(t.r + 0.3, t.r + 0.8, rho))); }   // the planters' uplight on the drum behind each balcony
    return vec3(SUN.AMB * 0.95, SUN.AMB, SUN.AMB * 1.05).mul(n.y.mul(0.25).add(0.75)).add(bounce).add(sky).add(vec3(1.0, 0.9, 0.75).mul(cove.mul(SUN.COVE))).add(extra);
  };

  // ---- the materials ----
  // board-formed concrete: 0.3 m boards (each its own tone), 2.4 m panel reveals and 2.7 m lifts, tie holes on a 0.6 x 0.9 m grid, a mottle
  const boardAlbedo = (u, v) => {
    const k = detail(), tone = hash(vec2(floor(v.div(0.3)), floor(u.div(2.4)))).mul(0.18).add(0.91);
    const groove = mix(float(1), mix(float(0.55), float(1), smoothstep(0.003, 0.011, edge(v, 0.3))), k);
    const reveal = mix(float(0.4), float(1), smoothstep(0.012, 0.035, min(edge(u, 2.4), edge(v, 2.7))));
    const hole = mix(float(1), mix(float(0.25), float(1), smoothstep(0.012, 0.022, length(vec2(edge(u.add(0.3), 0.6), edge(v.add(0.45), 0.9))))), k);
    const mottle = vnoise(vec2(u, v).mul(1.7)).mul(0.5).add(vnoise(vec2(u, v).mul(7.3)).mul(0.5));
    return float(0.36).mul(tone).mul(mottle.mul(0.3).add(0.85)).mul(groove).mul(reveal).mul(hole);
  };
  const arc = () => atan(positionWorld.z, positionWorld.x).mul(length(positionWorld.xz).max(1));
  const concrete = new THREE.MeshBasicNodeMaterial();
  concrete.colorNode = roomLight(normalWorld).mul(boardAlbedo(arc(), positionWorld.y));
  // the dome: coffers (32 round, 5 rows), each stepped in three, lit by the sky through the oculus and the disc's bounce
  const domeMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  { const cu = fract(uv().x.mul(32)), cvRaw = uv().y.mul(6).sub(0.3), cv = fract(cvRaw), inRows = smoothstep(-0.01, 0.01, cvRaw).mul(float(1).sub(smoothstep(4.99, 5.01, cvRaw)));
    const fr = min(min(cu, float(1).sub(cu)), min(cv, float(1).sub(cv))), steps = smoothstep(0.1, 0.11, fr).add(smoothstep(0.19, 0.2, fr)).add(smoothstep(0.28, 0.29, fr));
    const lip = smoothstep(0.1, 0.11, fr).mul(float(1).sub(smoothstep(0.19, 0.2, fr))).mul(cv.lessThan(0.5).select(1.25, 0.8));   // the step facing down catches the floor's light
    const alb = float(0.33).mul(mix(float(1), float(1).sub(steps.mul(0.1)).mul(mix(float(1), lip, 0.6)), inRows)).mul(vnoise(uv().mul(vec2(400, 60))).mul(0.2).add(0.9));
    const a = Rd - ro, b = Ho - Hd, rho = length(positionWorld.xz).max(1e-3), rh = positionWorld.xz.div(rho), gr = rho.sub(ro).div(a * a), gy = positionWorld.y.sub(Hd).div(b * b);
    domeMat.colorNode = roomLight(vec3(rh.x.mul(gr), gy, rh.y.mul(gr)).negate().normalize()).mul(alb); }   // the ellipse's own normal, in (either side drawn: the lathe's winding is not relied on)
  // leaves: a hanging curtain of vine strands (one strand every 0.35 m, each its own length) and a bushy top over each parapet; double-sided, translucent
  const leafCol = (h) => mix(vec3(0.035, 0.085, 0.03), vec3(0.11, 0.2, 0.05), h);
  const vineMat = (len, bushH) => {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, alphaTest: 0.5 });
    const u = arc(), top = uv().y.oneMinus().mul(len), j = floor(u.div(0.35)), x = fract(u.div(0.35)).sub(0.5).mul(0.35);
    const sLen = hash(vec2(j, 7.1)).mul(hash(vec2(j, 3.3))).mul(len - bushH).add(bushH * 0.6);   // most strands short, a few long
    const cell = floor(top.div(0.11)), cy = fract(top.div(0.11)).sub(0.5).mul(0.11), side = fract(cell.mul(0.5)).mul(2).sub(0.5).mul(0.07);
    const leaf = float(1).sub(smoothstep(0.05, 0.075, length(vec2(x.sub(side).sub(hash(vec2(j, cell)).sub(0.5).mul(0.05)), cy.mul(1.3)))));
    const strand = leaf.mul(top.lessThan(sLen).select(1, 0)).mul(top.greaterThan(bushH * 0.35).select(1, 0));
    const bushTop = vnoise(vec2(u.mul(3.1), 0.5)).mul(0.25), clump = vnoise(vec2(u.mul(6), top.mul(6))).mul(0.6).add(vnoise(vec2(u.mul(19), top.mul(19))).mul(0.4));
    const bush = top.greaterThan(bushTop).select(1, 0).mul(top.lessThan(bushH).select(1, 0)).mul(clump.greaterThan(top.div(bushH).mul(0.22).add(0.42)).select(1, 0));   // clumps with gaps, thinning downward
    m.opacityNode = max(strand, bush);
    const n = vec3(positionWorld.x, 0, positionWorld.z).normalize().negate();
    m.colorNode = leafCol(hash(vec2(j, cell))).mul(roomLight(n).add(roomLight(n.negate()).mul(0.5)).mul(1.8));
    return m;
  };
  // a fern frond: a rachis and its pinnae (28 pairs, slanted, tapering), on an arching strip; instanced, each frond its own green
  const frondMat = (glow) => {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, alphaTest: 0.5 });
    const t = uv().y, w = uv().x.sub(0.5).abs().mul(2), wid = pow(sin(t.mul(Math.PI)).max(0), 0.6).mul(t.lessThan(0.08).select(0, 1));
    const s = fract(t.mul(28).add(w.mul(0.9))), pinna = s.lessThan(0.7).select(1, 0).mul(w.lessThan(wid).select(1, 0)), rachis = w.lessThan(0.05).select(1, 0);
    m.opacityNode = max(pinna, rachis);
    const h = hash(vec2(float(instanceIndex), 2.7)), n = normalWorld;
    const lightN = roomLight(n).add(roomLight(n.negate()).mul(0.6));
    m.colorNode = mix(leafCol(h.mul(0.7).add(t.mul(0.3))), vec3(0.05, 0.045, 0.03), rachis.mul(w.lessThan(0.05).select(1, 0))).mul(lightN.mul(1.6).add(glow));
    return m;
  };
  const barkMat = new THREE.MeshBasicNodeMaterial();
  barkMat.colorNode = roomLight(normalWorld).mul(vec3(0.07, 0.05, 0.035).mul(vnoise(vec2(atan(positionWorld.z, positionWorld.x).mul(40), positionWorld.y.mul(14))).mul(0.6).add(0.6)));

  // ---- the shell: the drum, the balconies, the dome, the oculus ----
  const room = new THREE.Group(); room.name = 'oculus room';
  const shellGeos = [inward(new THREE.CylinderGeometry(Rd, Rd, Hd, 160, 1, true).translate(0, Hd / 2, 0))];
  for (const t of tiers) {
    shellGeos.push(inward(new THREE.CylinderGeometry(t.r, t.r, ROOM.PARAPET + 0.45, 160, 1, true).translate(0, t.y + (ROOM.PARAPET - 0.45) / 2, 0)));   // the parapet's face, down over the slab's edge
    shellGeos.push(new THREE.RingGeometry(t.r, Rd, 160, 1).rotateX(Math.PI / 2).translate(0, t.y - 0.45, 0));    // the slab's underside (faces down)
    shellGeos.push(new THREE.RingGeometry(t.r, t.r + 0.35, 160, 1).rotateX(-Math.PI / 2).translate(0, t.y + ROOM.PARAPET, 0));   // the parapet's top
  }
  shellGeos.push(inward(new THREE.CylinderGeometry(ro, ro, 1.4, 64, 1, true).translate(0, Ho + 0.7, 0)));   // the oculus's rim, seen from inside the hole
  room.add(new THREE.Mesh(mergeGeometries(shellGeos.map((g) => (g.index ? g.toNonIndexed() : g)), false), concrete));
  { const pts = []; for (let k = 0; k <= 48; k++) { const a = (k / 48) * Math.PI / 2; pts.push(new THREE.Vector2(ro + (Rd - ro) * Math.cos(a), Hd + (Ho - Hd) * Math.sin(a))); }
    room.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 160), domeMat)); }
  { const plug = new THREE.MeshBasicNodeMaterial(); plug.colorNode = vec3(2.6, 2.45, 2.2);   // the sky in the oculus, blown out as the eye sees it from a dark room
    room.add(new THREE.Mesh(new THREE.CircleGeometry(ro + 0.3, 64).rotateX(Math.PI / 2).translate(0, Ho + 1.35, 0), plug)); }
  // the floor: polished concrete, saw-cut joints every 6 m, lit by og's pool at the lit slot, the room, and the sun's disc
  const look = (() => { const k = document.documentElement.dataset.theme || 'sigil'; return looks[k] ? k : 'hub'; })();
  const pool = await new THREE.TextureLoader().loadAsync(HERE(`../bake/${look}_pool.png`)); pool.colorSpace = THREE.SRGBColorSpace;
  pool.wrapS = pool.wrapT = THREE.ClampToEdgeWrapping; pool.minFilter = THREE.LinearFilter; pool.generateMipmaps = false;
  const rigInv = uniform(new THREE.Matrix4()), power = uniform(0);
  const floorMat = new THREE.MeshStandardNodeMaterial({ color: 0x000000, roughness: 0.55, metalness: 0 });
  { const p = positionWorld, k = detail(), pl = rigInv.mul(vec4(p, 1)), mask = float(1).sub(smoothstep(13.5, 16, max(abs(pl.x), abs(pl.z))));
    const Epool = texture(pool).sample(vec2(pl.x.add(16).div(32), pl.z.negate().add(16).div(32))).rgb.mul(4).mul(mask).mul(power);
    const dDisc = length(p.xz.sub(uDisc)), disc = float(1).sub(smoothstep(ro - 0.14, ro + 0.14, dDisc));
    const joint = mix(float(1), mix(float(0.5), float(1), smoothstep(0.004, 0.012, min(edge(p.x, 6), edge(p.z, 6)))), k);
    const alb = float(0.26).mul(vnoise(p.xz.mul(0.6)).mul(0.25).add(0.85)).mul(hash(floor(p.xz.mul(40))).mul(0.12).mul(k).add(0.94)).mul(joint);
    floorMat.emissiveNode = alb.mul(roomLight(vec3(0, 1, 0)).add(Epool).add(sunCol.mul(disc.mul(SUN.E)))); }
  room.add(new THREE.Mesh(new THREE.CircleGeometry(Rd + 0.5, 192).rotateX(-Math.PI / 2), floorMat));

  // ---- the green ----
  { const vines = [];
    for (const [i, t] of tiers.entries()) { const len = 3.4 + i * 0.6, bush = 0.75;   // from 0.6 m over the parapet's top down over its face
      vines.push(new THREE.Mesh(new THREE.CylinderGeometry(t.r - 0.06, t.r - 0.06, len, 200, 1, true).translate(0, t.y + ROOM.PARAPET + 0.6 - len / 2, 0), vineMat(len, bush))); }
    const cr = ro + 3.2, cy = Ho - 2.6;   // the canopy's ring: hung on cables from the dome round the oculus
    vines.push(new THREE.Mesh(new THREE.CylinderGeometry(cr + 0.9, cr + 0.9, 7, 96, 1, true).translate(0, cy + 0.5 - 3.5, 0), vineMat(7, 0.6)));
    for (const v of vines) room.add(v);
    const ringGeos = [inward(new THREE.CylinderGeometry(cr + 0.95, cr + 0.95, 0.7, 96, 1, true).translate(0, cy + 0.15, 0)), new THREE.CylinderGeometry(cr - 0.95, cr - 0.95, 0.7, 96, 1, true).translate(0, cy + 0.15, 0),
      new THREE.RingGeometry(cr - 0.95, cr + 0.95, 96, 1).rotateX(Math.PI / 2).translate(0, cy - 0.2, 0)];
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * Math.PI, x = Math.cos(a) * cr, z = Math.sin(a) * cr, top = Hd + (Ho - Hd) * Math.sin(Math.acos(Math.min(1, (cr - ro) / (Rd - ro))));
      ringGeos.push(new THREE.CylinderGeometry(0.02, 0.02, top - cy, 4, 1, true).translate(x, (top + cy) / 2, z)); }
    room.add(new THREE.Mesh(mergeGeometries(ringGeos.map((g) => (g.index ? g.toNonIndexed() : g)), false), concrete));
    // the fronds: one strip, arched; each frond an instance (tree ferns on the two lower balconies, and the canopy's ring of drooping fronds)
    const frond = new THREE.PlaneGeometry(1, 1, 1, 14), fp = frond.attributes.position, fu = frond.attributes.uv;
    for (let i = 0; i < fp.count; i++) { const t = fu.getY(i), w = fu.getX(i) - 0.5; fp.setXYZ(i, t, 0.55 * t - 0.85 * t * t, w * 0.42 * (1 - 0.35 * t)); }
    frond.computeVertexNormals();
    const mtx = [], tmp = new THREE.Object3D(), rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    const trunks = [];
    for (const t of tiers.slice(0, 2)) {
      const n = Math.floor((2 * Math.PI * (t.r + 1.4)) / 9);
      for (let k = 0; k < n; k++) {
        const a = ((k + 0.5 * rnd()) / n) * 2 * Math.PI, rad = t.r + 1.2 + rnd() * 0.8, h = 2.2 + rnd() * 1.8, x = Math.cos(a) * rad, z = Math.sin(a) * rad, base = t.y + ROOM.PARAPET * 0.4;
        trunks.push(new THREE.CylinderGeometry(0.12, 0.2, h, 7, 1, true).translate(x, base + h / 2, z));
        const F = 11 + Math.floor(rnd() * 4), L = 2.2 + rnd() * 0.9;
        for (let f = 0; f < F; f++) { tmp.position.set(x, base + h, z); tmp.rotation.set(0, (f / F) * 2 * Math.PI + rnd() * 0.4, 0.15 + rnd() * 0.35, 'YXZ'); tmp.scale.setScalar(L * (0.8 + rnd() * 0.35)); tmp.updateMatrix(); mtx.push(tmp.matrix.clone()); }
      }
    }
    const tierN = mtx.length;
    for (let k = 0; k < 150; k++) { const a = (k / 150) * 2 * Math.PI + rnd() * 0.03, out = k % 3 !== 0, rad = cr + (out ? 0.8 : -0.8);
      tmp.position.set(Math.cos(a) * rad, cy + 0.35, Math.sin(a) * rad); tmp.rotation.set(0, -a + (out ? 0 : Math.PI) + (rnd() - 0.5) * 0.5, -(0.35 + rnd() * 0.5), 'YXZ');
      tmp.scale.setScalar(2.4 + rnd() * 1.6); tmp.updateMatrix(); mtx.push(tmp.matrix.clone()); }
    const fronds = (from, to, glow) => { const im = new THREE.InstancedMesh(frond, frondMat(glow), to - from); for (let i = from; i < to; i++) im.setMatrixAt(i - from, mtx[i]); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; return im; };
    room.add(fronds(0, tierN, vec3(0, 0, 0)), fronds(tierN, mtx.length, vec3(0.012, 0.02, 0.006)));
    room.add(new THREE.Mesh(mergeGeometries(trunks, false), barkMat));
    room.userData.counts = { tierFronds: tierN, canopyFronds: mtx.length - tierN, ferns: trunks.length };
  }

  // ---- the shaft: the oculus's column of light to the disc (an oblique cylinder: every level a circle of the oculus's size), additive ----
  const beamMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide });
  { const thick = abs(dot(normalView, positionViewDirection)), y = positionWorld.y;
    const ends = smoothstep(0, 1.2, y).mul(float(1).sub(smoothstep(Ho - 4, Ho + 1, y)).mul(0.6).add(0.4));
    const motes = vnoise(vec2(atan(positionWorld.z.sub(uDisc.y.mul(float(1).sub(y.div(Ho)))), positionWorld.x.sub(uDisc.x.mul(float(1).sub(y.div(Ho))))).mul(5), y.mul(0.35))).mul(0.35).add(0.75);
    beamMat.colorNode = sunCol.mul(pow(thick, 1.5).mul(SUN.BEAM).mul(ends).mul(motes)); }   // (no mrtNode of its own: the scene pass's refl.g is the post's multiplier on the colour, and a 0 there drew the shaft black)
  const beamGeo = new THREE.CylinderGeometry(ro, ro, Ho, 64, 24, true).translate(0, Ho / 2, 0);
  { const p = beamGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + path * (1 - p.getY(i) / Ho)); beamGeo.computeVertexNormals(); }
  const beam = new THREE.Mesh(beamGeo, beamMat); beam.renderOrder = 5; room.add(beam);
  scene.add(room);

  // ---- og's floor and its open sky go; the decks dimmed to the room ----
  scene.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.type === 'CircleGeometry' && !room.getObjectById(o.id)) o.visible = false; });   // og's ground (its one circle)
  let deckDim = false;
  { const base = slots[0] && slots[0].deck && (slots[0].deck.userData.lit || slots[0].deck.material), da = base && base.colorNode && base.colorNode.aNode;
    if (da && da.isUniformNode && da.value && da.value.isColor) { da.value.multiplyScalar(DECK_DIM); deckDim = true; } }
  // the haze: a faint height fog over every surface but the shaft (additive: fog would tint what it adds)
  scene.fogNode = fog(vec3(...HAZE.COL), densityFogFactor(HAZE.DENSITY).mul(exp(positionWorld.y.div(-HAZE.HEIGHT))));
  beamMat.fog = false;
  // the room's environment, painted (the fallback): dark concrete, a greener band at the balconies, the oculus bright at the top (equirect, top row the zenith)
  { const w = 512, h = 256, cv = new OffscreenCanvas(w, h), g = cv.getContext('2d'), grd = g.createLinearGradient(0, 0, 0, h);
    const elevOf = (y) => ((0.5 - y / h) * 180), rowOf = (deg) => (0.5 - deg / 180) * h;
    grd.addColorStop(0, '#2a2723'); grd.addColorStop(rowOf(40) / h, '#1b1a18'); grd.addColorStop(0.5, '#23211e'); grd.addColorStop(0.52, '#141312'); grd.addColorStop(1, '#0c0b0a');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = '#16210f'; for (const deg of [4, 9, 14]) g.fillRect(0, rowOf(deg + 2), w, 6);
    const ocR = Math.max(3, (Math.atan2(ro, Ho) * 180 / Math.PI) / 180 * h); g.fillStyle = '#fff6e6'; g.fillRect(0, 0, w, ocR);
    void elevOf;
    const tex = new THREE.CanvasTexture(cv); tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer), env = pmrem.fromEquirectangularAsync ? (await pmrem.fromEquirectangularAsync(tex)).texture : pmrem.fromEquirectangular(tex).texture;
    scene.environmentNode = pmremTexture(env); scene.environmentIntensity = ENV_INTENSITY; }
  // THE PAINT REFLECTS THE ROOM (the addendum): the environment captured inside the room, once at the open, from over the ring's centre, with no slot in
  // it (each car would reflect itself); the painted one stays if the capture fails
  let envCaptured = false;
  try {
    const rt = new THREE.CubeRenderTarget(ENV_SIZE, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(0.5, 400, rt); cc.position.set(...ENV_AT);
    const hid = []; for (const sl of slots) if (sl.sg.visible) { sl.sg.visible = false; hid.push(sl.sg); }   // the slots out (cars, decks, fixtures): the room only; and og's decks write
    // only into the scene pass's attachments (their mrtNode), which a cube target has none of (their shader had no output: a WebGPU validation error)
    try { cc.update(renderer, scene); } finally { for (const o of hid) o.visible = true; }
    const pm = new THREE.PMREMGenerator(renderer), env = pm.fromCubemapAsync ? (await pm.fromCubemapAsync(rt.texture)).texture : pm.fromCubemap(rt.texture).texture;
    scene.environmentNode = pmremTexture(env); envCaptured = true;
  } catch (e) { console.error(`the oculus room's environment was not captured (the painted one stays): ${e && e.message}`); }

  // ---- the sun's walk; the floor pool follows og's light set (its bar lights: where and how bright) ----
  let disc = slotPhi(chosen(), N) + SUN.LEAD, frozen = false;
  const bars = []; scene.traverse((o) => { if (o.isRectAreaLight && o.userData.kind === 'bar') bars.push(o); });
  const barI = 12;   // ringlayout.js buildSlot: the bars' I
  const place = () => {
    uDisc.value.set(path * Math.cos(disc), path * Math.sin(disc)); beam.rotation.y = -disc;
    const i = world.lit(); power.value = i >= 0 && bars.length ? bars[0].intensity / barI : 0;
    if (i >= 0) rigInv.value.copy(slots[i].sg.matrixWorld).invert();
  };
  place();
  const tick = (dt) => { world.tick(dt); if (!frozen) disc += (SUN.SWEEP * Math.PI / 180) * dt; place(); };
  W.oculus = { disc: (a) => { disc = a; frozen = true; place(); }, at: () => disc, dims: { rr, camR, Rd, Hd, Ho, ro, path, elevDeg: +(elev * 180 / Math.PI).toFixed(1) }, deckDim, envCaptured, counts: room.userData.counts };
  return { ...world, tick };
}
