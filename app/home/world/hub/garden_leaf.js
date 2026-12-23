// app/home/world/hub/garden_leaf.js: ONE LEAF AND WHAT IS GROWN FROM IT: shrubs, grass, vines, rosettes, trees, and the material every leaf wears.
//
//   const G = grower(seed)      one seeded random runs through everything it grows, in order
//     G.into(name)              the leaves that follow go to this group (one group is drawn, culled and thinned as one)
//     G.blob, G.grass, G.strand, G.rosette, G.tree   each takes a frame M (place) and works in it: x along the bed, y up, z toward the middle of the room
//     G.groups                  Map name -> rows; a row is one leaf: x y z, normal, tip, width, length, kind (0 ovate, 1 strap, 2 heart), tone (over 1: a dry country's, 1 dark to 2 pale), open (0 deep in the bush, 1 at its skin)
//     G.wood                    the trees' limbs: { a, b, r0, r1 } from a to b, thick to thin
//   place(a, R, y)              the frame standing at angle a, R from the centre, y up
//   leafMaterial(mats, spots)   cut to its outline in the shader, lit by the room's sun and sky from both sides; spots: [{ r, y, k }] the beds (radius, height) with
//                               small lamps in them after dark, k how strong
//   leafMeshes(groups, mat)     a THREE.LOD to each group: every leaf near to, fewer and bigger ones past `far` metres (thinOf: how many, by the group's name)
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { SUN_I, fallTo } from './sun.js';
const { Fn, If, Discard, float, vec2, vec3, uv, positionWorld, cameraPosition, normalize, dot, abs, fract, sin, length, smoothstep, mix, pow, hash, max, min, select, attribute, step, fwidth, atan, mx_noise_float } = TSL;

// Against shimmer: the scene pass is drawn with SAMPLES samples (world.js reads the theme's `samples`), so a leaf's cut is alpha-to-coverage, with no hard
// edge to crawl in a glide. 0 is a hard cut
export const SAMPLES = 4;
// past its distance a group draws one leaf in `one`, `size` times as big: the same cover, near enough. Hanging green is a leaf wide, so it is thinned less, or it
// falls apart into dots; the scrub on the sand is few leaves and long ones, so it is never thinned
export const thinOf = (name) => (name.startsWith('sand') ? null : name.startsWith('drape') ? { one: 3, size: 1.6 } : { one: 4, size: 1.8 });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const place = (a, R, y = 0) => { const c = Math.cos(a), s = Math.sin(a); return new THREE.Matrix4().makeBasis(V3(-s, 0, c), V3(0, 1, 0), V3(-c, 0, -s)).setPosition(R * c, y, R * s); };

export function grower(seed) {
  const r = rng(seed), groups = new Map(), wood = []; let L = null;
  const rnd3 = (k) => V3((r() - 0.5) * k, (r() - 0.5) * k, (r() - 0.5) * k), gauss = () => (r() + r() + r() + r() - 2) * 1.2;
  const into = (name) => { if (!groups.has(name)) groups.set(name, []); L = groups.get(name); };
  const leaf = (p, n, tip, wd, ln, kind, tone, ao) => { n.normalize(); L.push([p.x, p.y, p.z, n.x, n.y, n.z, tip.x, tip.y, tip.z, wd, ln, kind, tone, ao]); };
  // leaves on and in an ellipsoid, thicker toward its skin. tone: [least, most], 0 dark to 1 (over 0.93 a leaf is yellowing)
  const blob = (M, c, rx, ry, rz, kind, size, count, floorY, tone = [0, 1]) => {
    for (let i = 0; i < count; i++) {
      const u = V3(gauss(), gauss(), gauss()).normalize(), f = 0.55 + 0.45 * Math.sqrt(r()), p = V3(c.x + u.x * rx * f, c.y + u.y * ry * f, c.z + u.z * rz * f); if (p.y < floorY) continue;
      const ln = size * (0.7 + r() * 0.6), wd = ln * (kind === 2 ? 0.8 + r() * 0.15 : 0.5 + r() * 0.25), ao = (0.3 + 0.7 * (f - 0.55) / 0.45) * (0.75 + 0.25 * u.y);
      leaf(p.applyMatrix4(M), u.clone().add(rnd3(1.4)).add(V3(0, 0.4, 0)).transformDirection(M), u.clone().multiplyScalar(0.8).add(rnd3(1.2)).add(V3(0, 0.25, 0)).transformDirection(M), wd, ln, kind, tone[0] + r() * (tone[1] - tone[0]), ao); } };
  const grass = (M, c, n, len = 1, tone = [0.3, 1]) => { for (let i = 0; i < n; i++) {
    const d = V3((r() - 0.5) * 1.3, 1 + r() * 0.7, (r() - 0.5) * 1.3).normalize(), ln = (0.35 + r() * 0.45) * len, p = V3(c.x + (r() - 0.5) * 0.15, c.y, c.z + (r() - 0.5) * 0.15), nrm = d.clone().cross(V3(r() - 0.5, 0, r() - 0.5)).normalize();
    leaf(p.applyMatrix4(M), nrm.transformDirection(M), d.transformDirection(M), (0.03 + r() * 0.025) * Math.sqrt(len), ln, 1, tone[0] + r() * (tone[1] - tone[0]), 0.5 + r() * 0.5); } };
  // a vine along a polyline: leaves to either side in twos and threes, a tangle where it leaves the bed, thinning and smaller toward its end
  const strand = (M, pts, kind, size, gap) => {
    let tot = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const l = pts[i].distanceTo(pts[i - 1]); seg.push(l); tot += l; }
    for (let a = 0, k = 0; a < tot; a += gap * (0.7 + r() * 0.6), k++) for (let q = 1 + Math.floor(r() * (2.7 - 1.7 * a / tot)); q > 0; q--) {
      let s = a, i = 0; while (i < seg.length - 1 && s > seg[i]) s -= seg[i++];
      const p = pts[i].clone().lerp(pts[i + 1], Math.min(1, s / seg[i])), dir = pts[i + 1].clone().sub(pts[i]).normalize(), side = V3(dir.z, 0, -dir.x).multiplyScalar(k % 2 ? 1 : -1).add(rnd3(0.6)), ln = size * (1 - 0.5 * a / tot) * (0.75 + r() * 0.5);
      leaf(p.add(side.clone().multiplyScalar(0.03 + r() * (0.1 - 0.06 * a / tot))).applyMatrix4(M), V3(0, 0, k % 3 ? -1 : 1).add(rnd3(1.6)).transformDirection(M), side.add(V3(0, -0.6, 0)).transformDirection(M), ln * (kind === 2 ? 0.85 : 0.6), ln, kind, r(), 0.55 + r() * 0.45); } };
  // a dry country's rosette: stiff blades from one point, the outer ones lying lower
  const rosette = (M, c, n, len, tone = [1, 2]) => { for (let i = 0; i < n; i++) { const a = i * 2.39996 + r() * 0.3, k = Math.sqrt((i + 0.5) / n), up = 1.25 - 1.05 * k, d = V3(Math.cos(a), up, Math.sin(a)).normalize(), across = V3(-Math.sin(a), 0, Math.cos(a));
    leaf(V3(c.x, c.y, c.z).applyMatrix4(M), d.clone().cross(across).add(rnd3(0.2)).transformDirection(M), d.transformDirection(M), len * (0.055 + r() * 0.025), len * (0.75 + r() * 0.4), 1, tone[0] + r() * (tone[1] - tone[0]), 0.55 + 0.45 * k); } };
  // a tree: a leaning trunk that forks, each limb ending in its own cloud of leaves. h: the height of its crown's middle; spread: the crown's radius; sway: how far it may lean, by its height
  const tree = (M, c, { h, spread, girth, limbs, leaves, size, flat = 0.6, tone, sway = 0.16 }) => {
    const limb = (a, b, r0, r1) => { const m = a.clone().lerp(b, 0.5).add(rnd3(a.distanceTo(b) * 0.12)), rm = (r0 + r1) / 2; for (const [p, q, s, t] of [[a, m, r0, rm], [m, b, rm, r1]]) wood.push({ a: p.clone().applyMatrix4(M), b: q.clone().applyMatrix4(M), r0: s, r1: t }); };
    const lean = rnd3(h * sway).setY(0), fork = V3(c.x + lean.x, c.y + h * (0.42 + r() * 0.1), c.z + lean.z); limb(V3(c.x, c.y - 0.1, c.z), fork, girth, girth * 0.68);
    for (let i = 0; i < limbs; i++) { const a = i * 2.39996 + r() * 0.6, k = i ? Math.sqrt(i / limbs) : 0, tip = V3(fork.x + Math.cos(a) * spread * k * 0.8, c.y + h * (1.08 - 0.26 * k * k + (r() - 0.5) * 0.12), fork.z + Math.sin(a) * spread * k * 0.8);
      limb(fork, tip, girth * 0.42, girth * 0.12);
      const R = spread * (0.42 + r() * 0.16); blob(M, tip.add(V3(0, R * 0.2, 0)), R, R * flat, R, 0, size, Math.round(leaves / limbs * (0.8 + r() * 0.4)), c.y, tone); } };
  return { r, into, groups, wood, blob, grass, strand, rosette, tree, V3 };
}

// > 0 inside the kind's outline and outside its bite (teeth and bite fade below what a pixel can show, by the leaf's length on the screen)
const cutOf = () => {
  const a = attribute('aLeaf', 'vec4'), kind = a.x, sd = a.w, p = uv(), x = p.x.sub(0.5).abs().mul(2), y = p.y, px = float(1).div(max(fwidth(y), 1e-5));
  const ov = pow(sin(pow(y, float(0.85)).mul(Math.PI)).max(0), float(0.8)), strap = smoothstep(0.0, 0.1, y).mul(float(1).sub(pow(y, float(5))));
  const ht = pow(sin(y.mul(0.85).add(0.15).mul(Math.PI)).max(0), float(0.6)).mul(fallTo(0.0, 0.16, y).mul(0.25).add(1)).mul(smoothstep(0.0, 0.1, y.add(x.mul(0.12))));
  const serr = float(1).sub(abs(sin(y.mul(38).add(sd.mul(20)))).mul(0.07).mul(step(kind, 0.5)).mul(smoothstep(30, 60, px))), wv = select(kind.lessThan(0.5), ov, select(kind.lessThan(1.5), strap, ht)).mul(serr);
  const biteOn = step(0.86, sd).mul(smoothstep(16, 32, px)), bd = length(vec2(x.sub(0.9), y.sub(sd.mul(3).fract().mul(0.6).add(0.2))));
  return min(wv.sub(x), bd.sub(biteOn.mul(0.22)).add(float(1).sub(biteOn))); };
// the share of a pixel inside the cut's edge, as a share of the samples the card's own triangle already covers (MSAA counts the card's edge itself: without the
// division a small leaf, mostly card edge, would be thinned twice)
const cardOf = () => { const p = uv(), x = p.x.sub(0.5).abs().mul(2), y = p.y, e1 = (d) => d.div(fwidth(d).max(1e-5)).add(0.5).clamp(0, 1); return e1(float(1).sub(x)).mul(e1(min(y, float(1).sub(y)))).max(0.125); };
const covOf = (e) => e.div(fwidth(e).max(1e-5)).add(0.5).clamp(0, 1).div(cardOf()).min(1);
// a leaf's shadow is its oval, not its card (the sun's picture reads userData.shadowCut)
const shadowCut = () => { const p = uv(), x = p.x.sub(0.5).abs().mul(2); return pow(sin(p.y.mul(Math.PI)).max(0), float(0.8)).sub(x); };

export function leafMaterial(mats, spots = []) {
  const { sun, basic } = mats, { sunVis, facing, haze, skyLight, bounce, sunCol, toSun, uFill, uDay } = sun, m = basic();
  if (SAMPLES) { m.alphaToCoverage = true; m.opacityNode = Fn(() => covOf(cutOf()))(); }
  m.colorNode = Fn(() => {
    const a = attribute('aLeaf', 'vec4'), tone = a.y, ao = a.z, sd = a.w, kind = a.x, p = uv(), x = p.x.sub(0.5).abs().mul(2), y = p.y, e = cutOf();
    If(SAMPLES ? covOf(e).lessThanEqual(0) : e.lessThan(0), () => { Discard(); });
    const P = positionWorld, Nn = facing(P);
    const kin = mx_noise_float(vec3(P.x.mul(0.42), P.y.mul(0.5), P.z.mul(0.42))), dusty = mx_noise_float(P.mul(vec3(9, 9, 9))).mul(0.5).add(0.5);   // one bush is olive, the next grey, the next deep green
    const base0 = mix(mix(vec3(0.012, 0.03, 0.012), vec3(0.04, 0.062, 0.02), tone), vec3(0.07, 0.06, 0.022), step(0.93, tone).mul(0.7)), base = mix(base0, vec3(dot(base0, vec3(0.3, 0.6, 0.1))).mul(mix(vec3(1.25, 1.1, 0.55), vec3(0.98, 1.06, 0.86), smoothstep(-0.3, 0.3, kin))), smoothstep(0.05, 0.4, abs(kin)).mul(0.5).add(0.22)),   // dark, low-saturation greens, a few yellowing
      dry = mix(vec3(0.075, 0.088, 0.042), vec3(0.2, 0.2, 0.105), tone.sub(1).clamp(0, 1));   // and the desert's own: grey, pale, half straw
    const blue = select(kind.lessThan(1.5), float(1), float(0.85)), vein = float(1).add(fallTo(0.0, 0.05, x).mul(0.35)).add(fallTo(0.0, 0.07, abs(fract(y.mul(7).sub(x.mul(1.7))).sub(0.5))).mul(0.14)).mul(dusty.mul(0.24).add(0.88));
    const alb = mix(select(tone.greaterThan(1), dry, base).mul(vein).mul(mix(0.6, 1.0, y)).mul(vec3(1, 1, blue)), vec3(0.17, 0.125, 0.085), Nn.y.max(0).mul(dusty).mul(0.16)), vis = sunVis(P, false), dap = smoothstep(0.35, 0.75, ao.add(hash(sd.mul(91)).sub(0.5).mul(0.6)));
    const front = dot(Nn, toSun).max(0), back = dot(Nn, toSun.negate()).max(0);
    const sunL = sunCol.mul(SUN_I).mul(vis).mul(dap).mul(alb.mul(front).add(alb.mul(select(tone.greaterThan(1), vec3(1.25, 1.15, 0.7), vec3(2.0, 2.35, 0.8))).add(vec3(0.010, 0.013, 0.0)).mul(back).mul(0.55)));
    const sheen = pow(float(1).sub(abs(dot(Nn, normalize(cameraPosition.sub(P))))), float(4)).mul(0.03).mul(uFill);
    // after dark: small lamps set in the beds, warm, every few metres, brightest low in the bush and through the leaves over them
    const R = length(P.xz), arc = atan(P.z, P.x).mul(R); let spot = float(0); for (const q of spots) spot = spot.add(R.sub(q.r).div(1.5).pow(2).negate().exp().mul(smoothstep(-2.6, 0.1, P.y.sub(q.y))).mul(P.y.sub(q.y).max(0).div(1.5).negate().exp()).mul(q.k));
    const lampL = vec3(1.0, 0.8, 0.56).mul(spot).mul(pow(abs(sin(arc.mul(Math.PI / 4.6))), float(4)).mul(0.72).add(0.28)).mul(float(1).sub(uDay)).mul(ao.mul(0.6).add(0.4)).mul(Nn.y.negate().mul(0.35).add(0.75));
    return haze(alb.mul(lampL.mul(8.5)).add(alb.mul(skyLight(P, Nn).mul(1.4).add(bounce(P, Nn)).add(vec3(0.5, 0.55, 0.5).mul(uFill)).mul(ao))).add(sunL).add(sheen), P);   // (+ the room's fill: a leaf in the core's shade still reads green)
  })();
  return m;
}

export function leafMeshes(groups, mat, r, farAt) {
  const out = [], X = V3(), Y = V3(), Z = V3(), P = V3(), M = new THREE.Matrix4(), C = V3();
  for (const [name, rows] of groups) { if (!rows.length) continue;
    for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }   // shuffled, so any first part of them is a fair sample
    C.set(0, 0, 0); for (const l of rows) C.add(P.set(l[0], l[1], l[2])); C.divideScalar(rows.length);
    const mesh = (n, k) => { const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), im = new THREE.InstancedMesh(geo, mat, n), at = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { const l = rows[i]; Z.set(l[3], l[4], l[5]); Y.set(l[6], l[7], l[8]); Y.addScaledVector(Z, -Y.dot(Z)); if (Y.lengthSq() < 1e-6) Y.set(0, 1, 0).cross(Z); Y.normalize();
        X.crossVectors(Y, Z).normalize(); im.setMatrixAt(i, M.makeBasis(X.multiplyScalar(l[9] * k), Y.multiplyScalar(l[10] * k), Z).setPosition(P.set(l[0], l[1], l[2]).sub(C))); at.set([l[11], l[12], Math.min(1, l[13]), r()], i * 4); }
      geo.setAttribute('aLeaf', new THREE.InstancedBufferAttribute(at, 4)); im.computeBoundingSphere(); im.userData.shadowCut = shadowCut; im.name = `hub-leaves-${name}`; return im; };
    const lod = new THREE.LOD(), near = mesh(rows.length, 1), t = thinOf(name); lod.name = `hub-green-${name}`; lod.addLevel(near, 0);
    if (t) { const far = mesh(Math.ceil(rows.length / t.one), t.size); far.userData.noShadow = true; lod.addLevel(far, farAt + near.boundingSphere.radius, 0.05); }
    lod.position.copy(C); out.push(lod); }
  return out;
}
