// app/home/world/hub/garden_leaf.js: ONE LEAF AND WHAT IS GROWN FROM IT: shrubs, grass, vines, rosettes, trees, and the material every leaf wears.
//
//   const G = grower(seed)      one seeded random runs through everything it grows, in order
//     G.into(name)              the leaves that follow go to this group (one group is drawn, culled and thinned as one)
//     G.blob, G.grass, G.strand, G.rosette, G.tree   each takes a frame M (place) and works in it: x along the bed, y up, z toward the middle of the room
//     G.groups                  Map name -> rows; a row is one leaf: x y z, normal, tip, width, length, kind (0 ovate, 1 strap, 2 heart), tone (over 1: a dry country's, 1 dark to 2 pale), open (0 deep in the bush, 1 at its skin),
//                               and its plant's root, [x, y, z, height; under 0: it hangs], which the wind asks for (../kit/wind.js)
//     G.wood                    the trees' limbs: { path: [[x, y, z, r], ...], root } each, one skin to a path (../kit/wood.js)
//   place(a, R, y)              the frame standing at angle a, R from the centre, y up
//   leafMaterial(mats, spots, slab)   cut to its outline in the shader, lit by the room's sun and sky from both sides; spots: [{ r, y, k }] the beds (radius, height) with
//                               small lamps in them after dark, k how strong; slab: { y, r0, r1 } the concrete no leaf is seen through (left out: every leaf is drawn)
//   leafMeshes(groups, mat, r)  an InstancedMesh to each group, all its leaves in one shuffled order: how many are drawn, and how big, is ../kit/thin.js's
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { noise as mx_noise_float } from './noise.js';   // three's, quicker to compile
import { SUN_I, fallTo } from './sun.js';
import { FULL, LEAST, thinned, thinDraws } from '../kit/thin.js';
import { sway, flutter, blows } from '../kit/wind.js';
import { whole } from '../roadside/lay.js';
import { mayGo } from '../letgo.js';
import { from } from '../kit/wood.js';
import { scan, wears } from './scans.js';
const { Fn, If, Discard, dFdx, dFdy, floor, cross, sqrt, sign, float, vec2, vec3, vec4, uv, positionWorld, positionLocal, normalLocal, modelWorldMatrix, cameraPosition, cameraViewMatrix, cameraProjectionMatrix, normalize, dot, abs, fract, sin, length, smoothstep, mix, pow, hash, max, min, select, attribute, varying, step, fwidth, atan } = TSL;

// Against shimmer: the scene pass is drawn with SAMPLES samples (world.js reads the theme's `samples`), so a leaf's cut is alpha-to-coverage, with no hard
// edge to crawl in a glide. 0 is a hard cut
export const SAMPLES = 4;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const place = (a, R, y = 0) => { const c = Math.cos(a), s = Math.sin(a); return new THREE.Matrix4().makeBasis(V3(-s, 0, c), V3(0, 1, 0), V3(-c, 0, -s)).setPosition(R * c, y, R * s); };

export function grower(seed) {
  const r = rng(seed), groups = new Map(), wood = []; let L = null, held = null;   // held: the root of the plant that is growing
  const rnd3 = (k) => V3((r() - 0.5) * k, (r() - 0.5) * k, (r() - 0.5) * k), gauss = () => (r() + r() + r() + r() - 2) * 1.2;
  const into = (name) => { if (!groups.has(name)) groups.set(name, []); L = groups.get(name); };
  const leaf = (p, n, tip, wd, ln, kind, tone, ao) => { n.normalize(); L.push([p.x, p.y, p.z, n.x, n.y, n.z, tip.x, tip.y, tip.z, wd, ln, kind, tone, ao, held]); };
  const rootAt = (M, x, y, z, tall) => { const q = V3(x, y, z).applyMatrix4(M); return [q.x, q.y, q.z, tall]; };
  // leaves on and in an ellipsoid, thicker toward its skin. tone: [least, most], 0 dark to 1 (over 0.93 a leaf is yellowing)
  const blob = (M, c, rx, ry, rz, kind, size, count, floorY, tone = [0, 1], root = null) => { held = root || rootAt(M, c.x, floorY, c.z, Math.max(0.3, c.y + ry - floorY));
    for (let i = 0; i < count; i++) {
      const u = V3(gauss(), gauss(), gauss()).normalize(), f = 0.55 + 0.45 * Math.sqrt(r()), p = V3(c.x + u.x * rx * f, c.y + u.y * ry * f, c.z + u.z * rz * f); if (p.y < floorY) continue;
      const ln = size * (0.7 + r() * 0.6), wd = ln * (kind === 2 ? 0.8 + r() * 0.15 : 0.5 + r() * 0.25), ao = (0.3 + 0.7 * (f - 0.55) / 0.45) * (0.75 + 0.25 * u.y);
      leaf(p.applyMatrix4(M), u.clone().add(rnd3(1.4)).add(V3(0, 0.4, 0)).transformDirection(M), u.clone().multiplyScalar(0.8).add(rnd3(1.2)).add(V3(0, 0.25, 0)).transformDirection(M), wd, ln, kind, tone[0] + r() * (tone[1] - tone[0]), ao); } };
  const grass = (M, c, n, len = 1, tone = [0.3, 1]) => { held = rootAt(M, c.x, c.y, c.z, 0.7 * len); for (let i = 0; i < n; i++) {
    const d = V3((r() - 0.5) * 1.3, 1 + r() * 0.7, (r() - 0.5) * 1.3).normalize(), ln = (0.35 + r() * 0.45) * len, p = V3(c.x + (r() - 0.5) * 0.15, c.y, c.z + (r() - 0.5) * 0.15), nrm = d.clone().cross(V3(r() - 0.5, 0, r() - 0.5)).normalize();
    leaf(p.applyMatrix4(M), nrm.transformDirection(M), d.transformDirection(M), (0.03 + r() * 0.025) * Math.sqrt(len), ln, 1, tone[0] + r() * (tone[1] - tone[0]), 0.5 + r() * 0.5); } };
  // a vine along a polyline: leaves to either side in twos and threes, a tangle where it leaves the bed, thinning and smaller toward its end
  const strand = (M, pts, kind, size, gap) => {
    let tot = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const l = pts[i].distanceTo(pts[i - 1]); seg.push(l); tot += l; }
    held = rootAt(M, pts[0].x, pts[0].y, pts[0].z, -Math.max(0.2, tot));
    for (let a = 0, k = 0; a < tot; a += gap * (0.7 + r() * 0.6), k++) for (let q = 1 + Math.floor(r() * (2.7 - 1.7 * a / tot)); q > 0; q--) {
      let s = a, i = 0; while (i < seg.length - 1 && s > seg[i]) s -= seg[i++];
      const p = pts[i].clone().lerp(pts[i + 1], Math.min(1, s / seg[i])), dir = pts[i + 1].clone().sub(pts[i]).normalize(), side = V3(dir.z, 0, -dir.x).multiplyScalar(k % 2 ? 1 : -1).add(rnd3(0.6)), ln = size * (1 - 0.5 * a / tot) * (0.75 + r() * 0.5);
      leaf(p.add(side.clone().multiplyScalar(0.03 + r() * (0.1 - 0.06 * a / tot))).applyMatrix4(M), V3(0, 0, k % 3 ? -1 : 1).add(rnd3(1.6)).transformDirection(M), side.add(V3(0, -0.6, 0)).transformDirection(M), ln * (kind === 2 ? 0.85 : 0.6), ln, kind, r(), 0.55 + r() * 0.45); } };
  // a dry country's rosette: stiff blades from one point, the outer ones lying lower
  const rosette = (M, c, n, len, tone = [1, 2]) => { held = rootAt(M, c.x, c.y, c.z, len); for (let i = 0; i < n; i++) { const a = i * 2.39996 + r() * 0.3, k = Math.sqrt((i + 0.5) / n), up = 1.25 - 1.05 * k, d = V3(Math.cos(a), up, Math.sin(a)).normalize(), across = V3(-Math.sin(a), 0, Math.cos(a));
    leaf(V3(c.x, c.y, c.z).applyMatrix4(M), d.clone().cross(across).add(rnd3(0.2)).transformDirection(M), d.transformDirection(M), len * (0.055 + r() * 0.025), len * (0.75 + r() * 0.4), 1, tone[0] + r() * (tone[1] - tone[0]), 0.55 + 0.45 * k); } };
  // a tree: a leaning trunk that forks, each limb ending in its own cloud of leaves. h: the height of its crown's middle; spread: the crown's radius; sway: how far it may lean, by its height
  const tree = (M, c, { h, spread, girth, limbs, leaves, size, flat = 0.6, tone, sway = 0.16 }) => {
    const to = (p, w) => { const q = p.clone().applyMatrix4(M); return [q.x, q.y, q.z, w]; }, limb = (a, b, r0, r1) => { const m = a.clone().lerp(b, 0.5).add(rnd3(a.distanceTo(b) * 0.12)); return [to(m, (r0 + r1) / 2), to(b, r1)]; };
    const lean = rnd3(h * sway).setY(0), fork = V3(c.x + lean.x, c.y + h * (0.42 + r() * 0.1), c.z + lean.z), foot = V3(c.x, c.y - 0.1, c.z), trunk = [to(foot, girth), ...limb(foot, fork, girth, girth * 0.68)], at = trunk[2], root = rootAt(M, c.x, c.y, c.z, h * 1.15);
    for (let i = 0; i < limbs; i++) { const a = i * 2.39996 + r() * 0.6, k = i ? Math.sqrt(i / limbs) : 0, tip = V3(fork.x + Math.cos(a) * spread * k * 0.8, c.y + h * (1.08 - 0.26 * k * k + (r() - 0.5) * 0.12), fork.z + Math.sin(a) * spread * k * 0.8);
      const own = limb(fork, tip, girth * 0.42, girth * 0.12); wood.push({ root, path: i ? from(at, girth * 0.68, own) : [...trunk, ...own] });   // the first stands upright: it is the trunk going on
      const R = spread * (0.42 + r() * 0.16); blob(M, tip.add(V3(0, R * 0.2, 0)), R, R * flat, R, 0, size, Math.round(leaves / limbs * (0.8 + r() * 0.4)), c.y, tone, root); } };
  return { r, into, groups, wood, blob, grass, strand, rosette, tree, V3 };
}

// a leaf's outline in this pixel, e, over 0 inside the kind's own and outside its bite (teeth and bite fade below what a pixel can show); and px, the leaf's length on the screen
const cutOf = () => {
  const a = attribute('aLeaf', 'vec4'), kind = a.x, sd = a.w, p = uv(), x = p.x.sub(0.5).abs().mul(2), y = p.y, px = float(1).div(max(fwidth(y), 1e-5)).toVar();
  const ov = pow(sin(pow(y, float(0.85)).mul(Math.PI)).max(0), float(0.8)), strap = smoothstep(0.0, 0.1, y).mul(float(1).sub(pow(y, float(5))));
  const ht = pow(sin(y.mul(0.85).add(0.15).mul(Math.PI)).max(0), float(0.6)).mul(fallTo(0.0, 0.16, y).mul(0.25).add(1)).mul(smoothstep(0.0, 0.1, y.add(x.mul(0.12))));
  const serr = float(1).sub(abs(sin(y.mul(38).add(sd.mul(20)))).mul(0.07).mul(step(kind, 0.5)).mul(smoothstep(30, 60, px))), wv = select(kind.lessThan(0.5), ov, select(kind.lessThan(1.5), strap, ht)).mul(serr);
  const biteOn = step(0.86, sd).mul(smoothstep(16, 32, px)), bd = length(vec2(x.sub(0.9), y.sub(sd.mul(3).fract().mul(0.6).add(0.2))));
  return { e: min(wv.sub(x), bd.sub(biteOn.mul(0.22)).add(float(1).sub(biteOn))).toVar(), px, wide: wv }; };
// the share of a pixel inside the cut's edge, as a share of the samples the card's own triangle already covers (MSAA counts the card's edge itself: without the
// division a small leaf, mostly card edge, would be thinned twice)
const cardOf = () => { const p = uv(), x = p.x.sub(0.5).abs().mul(2), y = p.y, e1 = (d) => d.div(fwidth(d).max(1e-5)).add(0.5).clamp(0, 1); return e1(float(1).sub(x)).mul(e1(min(y, float(1).sub(y)))).max(0.125); };
const covOf = (e) => e.div(fwidth(e).max(1e-5)).add(0.5).clamp(0, 1).div(cardOf()).min(1);
// a leaf's shadow is its oval, not its card (the sun's picture reads userData.shadowCut)
const shadowCut = () => { const p = uv(), x = p.x.sub(0.5).abs().mul(2); return pow(sin(p.y.mul(Math.PI)).max(0), float(0.8)).sub(x); };

// BEHIND THE SLAB. The slab and the lower ring round it are one closed band of concrete, from the opening to the ring's outer face. So a line of sight that crosses their
// level inside that band ends there, and a leaf whose every line does is not seen: from the room, most of what grows on the roof. Such a leaf is folded to nothing before
// the card has a pixel of it to work out. Asked of a leaf's middle and REACH metres every way from it, farther than any leaf goes, so none that shows by a tip is lost; and
// not asked past where leaves begin to grow (wholeTo)
//   slab: { y, r0, r1 } the band's level, and the two radii between which it is whole             Q: the leaf's middle in the world
const REACH = 0.7;
// HOW FAR OFF A LEAF BEGINS TO GROW. FULL metres, or sooner, where a point of the picture is so coarse that a leaf of LEAF metres would be under POINTS of them there: smaller than that it is hit in
// one picture and missed in the next, and a bush glitters. The rule is ../kit/thin.js's: fewer leaves, each larger, together covering as much. A finer screen or a longer lens keeps every leaf for longer.
//   wholeTo(slope, high)   slope: the camera's projection, up (1 / the tangent of half its angle); high: the picture's height in points
const LEAF = 0.17, POINTS = 3;   // (three long is about two wide: one long line of points is as easily missed as one point)
export const wholeTo = (slope, high) => Math.min(FULL, LEAF * slope * high / (2 * POINTS));
const wholeHere = () => cameraProjectionMatrix.element(1).y.mul(TSL.screenSize.y).mul(LEAF / (2 * POINTS)).min(FULL);
const HIGH = new THREE.Vector2(), wholeFor = (renderer, camera) => { const to = renderer && renderer.getRenderTarget(); return wholeTo(camera.projectionMatrix.elements[5], to ? to.height : renderer ? renderer.getDrawingBufferSize(HIGH).y : Infinity); };
const behind = ({ y, r0, r1 }, Q) => { const E = cameraPosition, eye = E.y.sub(y), up = Q.y.sub(y), D = Q.xz.sub(E.xz), at = (k) => E.xz.add(D.mul(abs(eye).div(abs(eye).add(abs(up)).add(k))));
  const a = at(REACH).toVar(), b = at(-REACH).toVar(), ab = b.sub(a).toVar(), near = length(a.add(ab.mul(dot(a.negate(), ab).div(dot(ab, ab).max(1e-6)).clamp(0, 1))));   // where the lines to its farther and its nearer part cross, and how near the middle they come between
  return eye.mul(up).lessThan(0).and(length(Q.sub(E)).lessThan(wholeHere())).and(abs(up).greaterThan(REACH)).and(near.greaterThan(r0 + REACH)).and(max(length(a), length(b)).lessThan(r1 - REACH)); };
// off the picture: past its side, or over or under it, by more than the leaf reaches there (past wholeTo one may have grown)
const outside = (Q) => { const p = cameraProjectionMatrix, c = p.mul(cameraViewMatrix.mul(vec4(Q, 1))).toVar(), r = select(length(Q.sub(cameraPosition)).lessThan(wholeHere()), float(REACH), float(REACH / Math.sqrt(LEAST)));
  return abs(c.x).sub(c.w).greaterThan(r.mul(abs(p.element(0).x).add(1))).or(abs(c.y).sub(c.w).greaterThan(r.mul(abs(p.element(1).y).add(1)))); };

// WHERE A LEAF'S SUM IS DONE. A leaf is a flat card of a hand's breadth. The light that falls on it, the air before it and the tone of its bush are one over the whole of it, so
// they are worked out at its four corners and carried across. A pixel is asked only for what is finer than a leaf: its outline, once; the veins; the edge of the building's
// shadow; and, where the leaf is large on the screen, the dust on it (NOISY, its length there in pixels: under the first one tone a leaf, over the second the dust itself)
const NOISY = [22, 40];
// A LEAF NEAR ENOUGH TO READ wears a scan of a real one (assets/trees leaf: four of them, each stretched from its middle vein to its rim, so it fits whatever outline the leaf is cut to). SCANNED: its
// length in pixels where the scan begins and where it is whole. The scan's mean is 1, so the leaf keeps its colour. A blade of grass has none
const SCANNED = [26, 60], RELIEF = 1.1;
const REACHED = 700;   // m: past this no lens of ours shows a leaf move, and the wind is not asked (../kit/wind.js has the finer rule)
export function leafMaterial(mats, spots = [], slab = null) {
  const { sun, basic } = mats, { sunVis, haze, skyLight, bounce, sunCol, toSun, uFill, uDay } = sun, m = basic(), seat = attribute('aSeat', 'vec4'), scanned = scan('leaf', 'trees');
  m.positionNode = Fn(() => { const s = vec4(seat).toVar(), Q = modelWorldMatrix.mul(vec4(s.xyz, 1)).xyz.toVar(), unseen = slab ? outside(Q).or(behind(slab, Q)) : outside(Q), at = vec3(s.xyz).toVar();
    If(unseen.not(), () => { at.assign(thinned(s, wholeHere())); If(length(Q.sub(cameraPosition)).lessThan(REACHED), () => {   // the plant goes, and the leaf turns about its foot, by up to two fifths of its length
      at.addAssign(sway(Q, attribute('aRoot', 'vec4')).add(normalLocal.normalize().mul(uv().y.mul(length(positionLocal.sub(s.xyz))).mul(0.85).mul(flutter(Q, attribute('aLeaf', 'vec4').w))))); }); }); return at; })();
  wears(m, scanned); if (SAMPLES) m.alphaToCoverage = true;
  const a = attribute('aLeaf', 'vec4'), kind = a.x, tone = a.y, ao = a.z, sd = a.w, arid = tone.greaterThan(1);
  // ---- at the corners, and only of a leaf that is drawn: one folded away has all four on its own middle ----
  const corners = (sum) => varying(Fn(() => { const c = vec3(0).toVar(), out = positionLocal.sub(seat.xyz); If(dot(out, out).greaterThan(0), () => { c.assign(sum()); }); return c; }, 'vec3')());
  const side = () => { const n = normalize(modelWorldMatrix.mul(vec4(normalLocal, 0)).xyz); return select(dot(n, cameraPosition.sub(positionWorld)).greaterThan(0), n, n.negate()); };   // its normal, turned to the eye
  const clear = () => haze(vec3(1), positionWorld).sub(haze(vec3(0), positionWorld)).x;   // the share of its own light that comes through the air
  const hue = corners(() => { const P = positionWorld, kin = mx_noise_float(vec3(P.x.mul(0.42), P.y.mul(0.5), P.z.mul(0.42)));   // one bush is olive, the next grey, the next deep green
    const base0 = mix(mix(vec3(0.012, 0.03, 0.012), vec3(0.04, 0.062, 0.02), tone), vec3(0.07, 0.06, 0.022), step(0.93, tone).mul(0.7)), base = mix(base0, vec3(dot(base0, vec3(0.3, 0.6, 0.1))).mul(mix(vec3(1.25, 1.1, 0.55), vec3(0.98, 1.06, 0.86), smoothstep(-0.3, 0.3, kin))), smoothstep(0.05, 0.4, abs(kin)).mul(0.5).add(0.22)),   // dark, low-saturation greens, a few yellowing
      dry = mix(vec3(0.075, 0.088, 0.042), vec3(0.2, 0.2, 0.105), tone.sub(1).clamp(0, 1));   // and the desert's own: grey, pale, half straw
    return select(arid, dry, base).mul(vec3(1, 1, select(kind.lessThan(1.5), float(1), float(0.85)))); });
  // all the light on it but the sun's
  const soft = corners(() => { const P = positionWorld, Nn = side().toVar(), R = length(P.xz), arc = atan(P.z, P.x).mul(R);
    // after dark: small lamps set in the beds, warm, every few metres, brightest low in the bush and through the leaves over them
    let spot = float(0); for (const q of spots) spot = spot.add(R.sub(q.r).div(1.5).pow(2).negate().exp().mul(smoothstep(-2.6, 0.1, P.y.sub(q.y))).mul(P.y.sub(q.y).max(0).div(1.5).negate().exp()).mul(q.k));
    const lampL = vec3(1.0, 0.8, 0.56).mul(spot).mul(pow(abs(sin(arc.mul(Math.PI / 4.6))), float(4)).mul(0.72).add(0.28)).mul(float(1).sub(uDay)).mul(ao.mul(0.6).add(0.4)).mul(Nn.y.negate().mul(0.35).add(0.75));
    return lampL.mul(8.5).add(skyLight(P, Nn).mul(1.4).add(bounce(P, Nn)).add(vec3(0.5, 0.55, 0.5).mul(uFill)).mul(ao)).mul(clear()); });   // (+ the room's fill: a leaf in the core's shade still reads green)
  // the sun on its face and through its back; how much dust lies on it
  const lit = corners(() => { const Nn = side().toVar(), dap = smoothstep(0.35, 0.75, ao.add(hash(sd.mul(91)).sub(0.5).mul(0.6))).mul(clear()); return vec3(dot(Nn, toSun).max(0).mul(dap), dot(Nn, toSun.negate()).max(0).mul(dap).mul(0.55), Nn.y.max(0).mul(0.16)); });
  // what the air adds, and the sheen of a leaf seen along its face
  const over = corners(() => { const P = positionWorld, sheen = pow(float(1).sub(abs(dot(side(), normalize(cameraPosition.sub(P))))), float(4)).mul(0.03).mul(uFill); return haze(vec3(sheen), P); });
  // ---- in the pixel ----
  m.colorNode = Fn(() => {
    const p = uv(), x = p.x.sub(0.5).abs().mul(2), y = p.y, { e, px, wide } = cutOf(), share = (SAMPLES ? covOf(e) : step(0, e)).toVar();
    // the place on the scan: across from rim to rim, up from foot to tip, in the cell this leaf was given; and its slopes, which can only be taken outside a branch
    const own = vec2(p.x.sub(0.5).div(wide.max(0.08)).add(0.5).clamp(0.01, 0.99), y.clamp(0.01, 0.99)).toVar(), ox = dFdx(own).mul(0.5).toVar(), oy = dFdy(own).mul(0.5).toVar(), Px = dFdx(positionWorld).toVar(), Py = dFdy(positionWorld).toVar(), ux = dFdx(p).toVar(), uy = dFdy(p).toVar();
    If(share.lessThanEqual(0), () => { Discard(); });
    const seen = smoothstep(...SCANNED, px).mul(select(kind.greaterThan(0.5).and(kind.lessThan(1.5)), float(0), float(1))).toVar(), real = vec3(1).toVar(), turned = float(0).toVar(), raised = float(0).toVar();
    If(seen.greaterThan(0), () => { const c = select(kind.greaterThan(1.5), float(3), floor(hash(sd.mul(173)).mul(2.999))), cell = vec2(c.mod(2), float(1).sub(floor(c.div(2)))), look = scanned.read(own.add(cell).mul(0.5), ox, oy);
      const Nn = normalize(cross(Px, Py)), a = cross(Py, Nn), b = cross(Nn, Px), U = normalize(a.mul(ux.x).add(b.mul(uy.x))), V = normalize(a.mul(ux.y).add(b.mul(uy.y)));
      real.assign(look.rgb.mul(look.rgb.sqrt())); raised.assign(look.slope.x.add(look.slope.y).mul(0.5)); turned.assign(dot(U, toSun).mul(look.slope.x).add(dot(V, toSun).mul(look.slope.y)).mul(RELIEF)); });
    const P = positionWorld, dusty = hash(sd.mul(57)).mul(0.36).add(0.32).toVar();
    If(px.greaterThan(NOISY[0]), () => { dusty.assign(mix(dusty, mx_noise_float(P.mul(9)).mul(0.5).add(0.5), smoothstep(...NOISY, px))); });
    const drawn = float(1).add(fallTo(0.0, 0.05, x).mul(0.35)).add(fallTo(0.0, 0.07, abs(fract(y.mul(7).sub(x.mul(1.7))).sub(0.5))).mul(0.14)), vein = mix(vec3(drawn), real, seen).mul(dusty.mul(0.24).add(0.88)), sunny = lit.x.mul(turned.mul(seen).div(lit.x.max(0.3)).add(1).clamp(0.25, 1.9));
    const alb = mix(hue.mul(vein).mul(mix(0.6, 1.0, y)), vec3(0.17, 0.125, 0.085), lit.z.mul(dusty)), through = alb.mul(select(arid, vec3(1.25, 1.15, 0.7), vec3(2.0, 2.35, 0.8))).add(vec3(0.010, 0.013, 0.0));
    return vec4(alb.mul(soft).mul(raised.mul(seen).add(1).clamp(0.5, 1.5)).add(sunCol.mul(SUN_I).mul(sunVis(P, false)).mul(alb.mul(sunny).add(through.mul(lit.y)))).add(over), share);
  })();
  return m;
}

export const leafMeshes = (groups, mat, r) => whole(leafSteps(groups, mat, r));
/** the same a few thousand leaves at a time */
export function* leafSteps(groups, mat, r) {
  const out = [], X = V3(), Y = V3(), Z = V3(), P = V3(), M = new THREE.Matrix4(), C = V3();
  for (const [name, rows] of groups) { if (!rows.length) continue;
    for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }   // shuffled, so any first part of them is a fair sample
    C.set(0, 0, 0); for (const l of rows) C.add(P.set(l[0], l[1], l[2])); C.divideScalar(rows.length);
    // aSeat: the middle of the leaf, which it grows and shrinks about, and its place in the order
    const n = rows.length, geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), im = new THREE.InstancedMesh(geo, mat, n), at = new Float32Array(n * 4), seat = new Float32Array(n * 4), root = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { if (i % 4000 === 3999) yield; const l = rows[i]; Z.set(l[3], l[4], l[5]); Y.set(l[6], l[7], l[8]); Y.addScaledVector(Z, -Y.dot(Z)); if (Y.lengthSq() < 1e-6) Y.set(0, 1, 0).cross(Z); Y.normalize();
      X.crossVectors(Y, Z).normalize(); im.setMatrixAt(i, M.makeBasis(X.multiplyScalar(l[9]), Y.multiplyScalar(l[10]), Z).setPosition(P.set(l[0], l[1], l[2]).sub(C))); at.set([l[11], l[12], Math.min(1, l[13]), r()], i * 4); P.addScaledVector(Y, 0.5); seat.set([P.x, P.y, P.z, (i + 0.5) / n], i * 4); root.set(l[14], i * 4); }
    geo.setAttribute('aLeaf', new THREE.InstancedBufferAttribute(at, 4)); geo.setAttribute('aSeat', new THREE.InstancedBufferAttribute(seat, 4)); geo.setAttribute('aRoot', new THREE.InstancedBufferAttribute(root, 4)); { const own = Float32Array.from([...new Set(rows.map((l) => l[14]))].flat()); im.userData.blows = blows(() => own); } mayGo(geo, { instanced: true }); im.computeBoundingSphere(); im.userData.shadowCut = shadowCut; im.name = `hub-green-${name}`; im.position.copy(C); out.push(thinDraws(im, wholeFor)); yield; }
  return out;
}
