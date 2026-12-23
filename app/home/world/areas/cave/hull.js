// app/home/world/areas/cave/hull.js: THE CRAFT'S SKIN: brushed metal in panels, tinted by heat, scorched and scratched by its fall, and the cave mirrored in it.
//
//   hullSkin({ ctx, kit, L, M, toW, place, depth, craft, DIM, beam, beamPower })     -> skin({ colour, rough, metal, burn }): a material
//
// THE MIRROR. The ray each pixel throws back is followed to the room itself, as a sum: the floor is a plane, walls and roof one long egg, the back a plane, the
// mouth an arch at z 0 with the day behind it, the hole a disc in the roof. What it meets is lit by the same lamps and daylight as the rock (L.lampsOn), once.
// THE PANELS follow the shape's own seams, which run in spirals from its eye to its rim (tools/blender/cave/craft.py: on_disc, eye_r); uv is the plan in metres.
const R = 22, EYE = [-4.4, -3.2], EYE_R = 4.75, EYE_TURN = 196 * Math.PI / 180, RINGS = 7, TAU = 2 * Math.PI;
const ALONG = [-0.12, 0.993], HIT = [10.4, -19.6];   // the way the rock tore it, and where on the rim it struck
const RIBS = [-73, -84, -95];
// where rock came down on it after it lay: plan place, radius, how steep its side is
const KNOCKS = [[-12, -10, 2.6, 0.09], [6.5, -13.5, 1.9, 0.11], [-1.5, -15.5, 1.4, 0.1], [13, -4, 2.8, 0.09], [-15.5, -2.5, 1.7, 0.1], [2.8, -6.4, 1.1, 0.1], [5.5, 3, 2.3, 0.08], [16.5, -10.5, 1.3, 0.12]];

export function hullSkin({ ctx, kit, L, M, toW, place, depth, craft, DIM, beam, beamPower }) {
  const { THREE, TSL } = ctx, { Fn, vec2, vec3, vec4, float, positionWorld, normalWorld, normalize, cameraPosition, dot, mix, smoothstep, attribute, mx_noise_float, mx_noise_vec3, uv, pow, length, floor, fract, sin, cos, atan, sqrt, abs, fwidth, reflect, exp } = TSL, K = kit.light, U = K.U;
  const v3 = (v) => vec3(v.x, v.y, v.z), O0 = toW([0, 0, 0]), dir = (q) => toW(q).sub(O0).normalize(), X = dir([1, 0, 0]), Y = dir([0, 1, 0]), Z = dir([0, 0, 1]);
  const own = (d) => vec3(dot(d, v3(X)), dot(d, v3(Y)), dot(d, v3(Z))), out = (d) => v3(X).mul(d.x).add(v3(Y).mul(d.y)).add(v3(Z).mul(d.z));
  // the craft's own two plan directions and its up, in the world
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(-craft.tilt * Math.PI / 180, craft.yaw, 0, 'YXZ')), cd = (x, y, z) => dir(new THREE.Vector3(x, y, z).applyQuaternion(turn).toArray()), CX = cd(1, 0, 0), CY = cd(0, 0, -1);
  const rnd = (a, b, k) => fract(sin(a.mul(12.9898).add(b.mul(78.233)).add(k)).mul(43758.5453));
  const o = place.opening, sh = place.shaft, EGG = [68, 54, 100], MID = [0, 0, -depth / 2];

  const room = (P, D, r) => { const p = own(P.sub(v3(O0))).toVar(), d = own(D).toVar(), far = float(1e4), soft = (t) => t.mul(r).mul(0.55).add(0.35);
    const e = vec3(...EGG), po = p.sub(vec3(...MID)).div(e), pd = d.div(e), a = dot(pd, pd), b = dot(po, pd), c = dot(po, po).sub(1), tw = b.negate().add(sqrt(b.mul(b).sub(a.mul(c)).max(0))).div(a);
    const tf = d.y.lessThan(-1e-4).select(p.y.sub(0.55).max(0.2).div(d.y.negate().max(1e-4)), far), tb = d.z.lessThan(-1e-4).select(p.z.add(depth).max(0.2).div(d.z.negate().max(1e-4)), far), tm = d.z.greaterThan(1e-4).select(p.z.negate().div(d.z.max(1e-4)), far), t = tf.min(tw).min(tb).max(0.1).toVar(), h = p.add(d.mul(t)).toVar();
    const onFloor = smoothstep(soft(t).mul(1.2), 0, h.y.sub(0.55)).toVar(), wallN = normalize(h.sub(vec3(...MID)).div(e.mul(e)).negate()), n = normalize(mix(tb.lessThan(tw).select(vec3(0, 0, 1), wallN), vec3(0, 1, 0), onFloor));
    // the rock's beds on the walls, the ribs that hold the roof, the floor with the craft's own dark under it
    const beds = mx_noise_float(vec3(h.x.mul(0.05), h.y.mul(0.42), h.z.mul(0.05))).mul(0.5).add(mx_noise_float(h.mul(0.17)).mul(0.5)); let rock = vec3(0.38, 0.165, 0.09).mul(beds.mul(0.75).add(0.95).max(0.2)); let rib = float(0); for (const z of RIBS) rib = rib.max(smoothstep(soft(t).add(2), float(1.8).sub(soft(t)).max(0), abs(h.z.sub(z)))); rock = mix(rock, vec3(0.34, 0.31, 0.27), rib.mul(0.9));
    const under = smoothstep(7, 27, length(h.xz.sub(vec2(craft.at[0], craft.at[2] + 3)))).mul(0.6).add(0.4), ground = vec3(0.5, 0.385, 0.3).mul(beds.mul(0.5).add(1)).mul(under).mul(vec3(U.oAmb).y.mul(1.4).add(1));   // by day the pale floor and the hull throw the mouth's light to and fro between them
    let c0 = L.lampsOn(out(h).add(v3(O0)), out(n)).mul(mix(rock, ground, onFloor));
    // the hole: the sides of it, then sky
    const q = length(h.xz.sub(vec2(sh.x, sh.z))), up = smoothstep(18, 26, h.y); c0 = mix(c0, vec3(0.4, 0.2, 0.12).mul(vec3(U.oAmb)).mul(0.7), smoothstep(soft(t).add(sh.r + 2), sh.r + 1, q).mul(up)); c0 = mix(c0, K.skyOf(D), smoothstep(soft(t).add(sh.r - 5), sh.r - 6, q).mul(up));
    // the mouth: the yard, the far wall of the narrow way in the sun, the sky over it
    const mx = p.x.add(d.x.mul(tm)), my = p.y.add(d.y.mul(tm)), k = abs(mx).div(o.w / 2).sub(1 - o.arch).max(0).div(o.arch), s = soft(tm.min(400)).div(o.h).mul(1.6), arch = smoothstep(s, s.negate(), k.mul(k).add(my.div(o.h).mul(my.div(o.h))).sub(1)).mul(smoothstep(soft(tm.min(400)).negate(), 0, tm.lessThan(1e3).select(my, -99)));
    const sun = vec3(U.sunCol).mul(U.oSun), sky = K.skyOf(D), wall = vec3(0.4, 0.19, 0.11).mul(vec3(U.oAmb).mul(0.7).add(sun.mul(0.42))), yard = vec3(0.42, 0.22, 0.13).mul(vec3(U.oAmb).mul(0.9).add(sun.mul(0.24))), lip = r.mul(0.5).add(0.012), day = mix(yard, mix(wall, sky, smoothstep(lip.negate(), lip, d.y.sub(0.33))), smoothstep(lip.negate(), lip, d.y.add(0.02)));
    // what stands between the craft and the mouth, black against it: the gantry's two legs and its bridge (dig.js: at 4, -63)
    const tg = float(-63).sub(p.z).div(d.z.max(1e-4)), gx = abs(p.x.add(d.x.mul(tg)).sub(4)), gy = p.y.add(d.y.mul(tg)), gs = soft(tg.min(200)).mul(0.6), leg = smoothstep(gs.add(1), float(0.9).sub(gs).max(0), abs(gx.sub(12.6))).mul(smoothstep(22, 20, gy)), bridge = smoothstep(gs.add(1.3), float(1.2).sub(gs).max(0), abs(gy.sub(21))).mul(smoothstep(17, 16, gx)), stands = leg.max(bridge).mul(smoothstep(-0.5, 0.5, gy)).mul(smoothstep(1e-3, 0.02, d.z)).mul(p.z.lessThan(-64).select(1, 0)).mul(tg.lessThan(tf).select(1, 0));
    return mix(mix(c0, day, arch), vec3(0.09, 0.055, 0.03).mul(vec3(U.oAmb).add(0.25)), stands.mul(0.85)); };

  // one bright point or beam mirrored by brushed metal (GGX, the light stored over pi)
  const glint = (N, V, l, r) => { const h = normalize(l.add(V)), a = r.mul(r).max(0.018), a2 = a.mul(a), q = dot(N, h).max(0).pow(2).mul(a2.sub(1)).add(1), nl = dot(N, l).max(0), nv = dot(N, V).max(0.05), k = a.mul(0.5); return a2.div(q.mul(q)).mul(0.25).div(nl.mul(k.oneMinus()).add(k).mul(nv.mul(k.oneMinus()).add(k))).mul(nl); };

  return ({ colour, rough, metal, burn = 1 }) => { const m = M.basic({}); m.colorNode = Fn(() => {
    const P = positionWorld, N0 = normalize(normalWorld).toVar(), V = normalize(cameraPosition.sub(P)).toVar(), k = attribute('color', 'vec4').clamp(vec4(0), vec4(DIM, 1, 1, 1)), px = length(fwidth(P)).max(1e-4).toVar(), p = uv(), E = vec2(...EYE);
    // (the masks are held to what they can be: on a sliver at a seam the card reads past the triangle's edge, and one pixel would flash)
    // where on the seams' own net: u from the eye to the rim, a the bearing. Two looks, as the eye is not quite round
    const q = p.sub(E), eyeAt = (a) => { const w = a.sub(EYE_TURN); return cos(w.mul(2)).mul(0.15).add(cos(w).mul(0.06)).add(1).mul(EYE_R); }, solve = (er) => { const g = float(R).sub(er), A = dot(E, E).sub(g.mul(g)), B = dot(q, E).sub(er.mul(g)).mul(2), C = dot(q, q).sub(er.mul(er)); return B.negate().sub(sqrt(B.mul(B).sub(A.mul(C).mul(4)).max(0))).div(A.mul(2)); };
    const u0 = solve(eyeAt(atan(q.y, q.x))), q1 = q.add(E.mul(u0)), u = solve(eyeAt(atan(q1.y, q1.x))).toVar(), q2 = q.add(E.mul(u)), a = atan(q2.y, q2.x), r0 = length(q2).toVar(), turnAt = fract(a.sub(u).div(TAU)).toVar();
    const w = u.mul(RINGS), ring = floor(w), n = ring.lessThan(2).select(22, ring.lessThan(3).select(33, ring.lessThan(5).select(44, 66))), c = turnAt.mul(n), col = floor(c), fw = fract(w), fc = fract(c), long = (R - EYE_R) / RINGS, wide = r0.mul(TAU).div(n);
    const dr = fw.min(fw.oneMinus()).mul(long), dc = fc.min(fc.oneMinus()).mul(wide), near = dr.min(dc), line = (d, half) => { const e = px.mul(0.7).max(half); return smoothstep(e.mul(1.4), e.mul(0.5), d).mul(float(half * 1.6).div(px).min(1)); }, plain = smoothstep(-0.01, 0.01, u).toVar(), seam = line(near, 0.013).mul(plain).toVar();
    const h1 = rnd(ring, col, 1), h2 = rnd(ring, col, 2), h3 = rnd(ring, col, 3);
    // flush fasteners, a row each side of a seam
    const dot2 = (x, y) => smoothstep(0.024, 0.015, length(vec2(x.sub(0.075), fract(y.div(0.21)).sub(0.5).mul(0.21)))), studs = dot2(dc, fw.mul(long)).max(dot2(dr, fc.mul(wide))).mul(smoothstep(0.024, 0.009, px)).mul(plain);
    // what the fall did: scorch in tongues from the torn rim, colours of heat round it, scratches the way the rock went
    const hit = p.sub(vec2(...HIT)), al = dot(hit, vec2(...ALONG)), ac = dot(hit, vec2(ALONG[1], -ALONG[0])), cloud = mx_noise_float(P.mul(0.33)), streak = mx_noise_float(vec3(ac.mul(1.5), al.mul(0.09), 4)).mul(0.65).add(mx_noise_float(vec3(ac.mul(5.2), al.mul(0.16), 9)).mul(0.35));
    const tongue = smoothstep(7.5, 1.5, abs(ac)).mul(exp(al.max(0).mul(-0.11))).mul(smoothstep(-3, 0.5, al)), burnt = k.z.mul(burn).add(tongue.mul(streak.mul(1.5).add(0.22)).max(0)).toVar(), soot = smoothstep(0.3, 0.85, burnt.add(streak.mul(0.25)).add(cloud.mul(0.1))).toVar(), heat = burnt.mul(0.9).add(tongue.mul(0.42)).add(cloud.mul(0.1)).add(h2.sub(0.5).mul(0.08)).toVar();
    const scratch = smoothstep(0.034, 0.006, abs(mx_noise_float(vec3(ac.mul(3.4), al.mul(0.16), 21)))).mul(smoothstep(0.05, 0.4, cloud.add(tongue))).mul(smoothstep(0.034, 0.01, px)), brush = mx_noise_float(vec3(u.mul(R * 26), turnAt.mul(140), 2)).mul(smoothstep(0.03, 0.008, px)).toVar();
    // the brushing from farther off: broad bands of it. A fold too fine for its pixels (the seams cut into the shape) is dark, as a groove is, and mirrors nothing sharp
    const band = mx_noise_float(vec3(u.mul(R * 3.2), turnAt.mul(26), 7)).mul(smoothstep(0.35, 0.08, px)).mul(smoothstep(0.004, 0.03, px).mul(0.65).add(0.35)), fold = length(fwidth(N0)).toVar(), groove = smoothstep(0.035, 0.16, fold).mul(smoothstep(0.985, 0.95, u)).mul(tongue.mul(1.6).min(1).oneMinus()).mul(plain).mul(smoothstep(0.12, 0.05, px).mul(0.6).add(0.4)).toVar();
    // the plate bends what it mirrors: each one set a hair off its neighbour and drawn in at its edge, long ripples over all, the brushing in one direction
    const bend = mx_noise_vec3(P.mul(0.42)).mul(0.02).add(mx_noise_vec3(P.mul(0.13)).mul(0.04)), rad = v3(CX).mul(cos(a)).add(v3(CY).mul(sin(a))), tan = v3(CY).mul(cos(a)).sub(v3(CX).mul(sin(a))), pull = (f) => { const x = f.mul(2).sub(1); return x.mul(x).mul(x).mul(0.028); };
    let knock = vec2(0); for (const [x, y, w1, s] of KNOCKS) { const e = p.sub(vec2(x, y)).div(w1); knock = knock.add(e.mul(exp(dot(e, e).negate())).mul(s * 2)); }
    const Nb = normalize(N0.add(bend).sub(v3(CX).mul(knock.x)).sub(v3(CY).mul(knock.y)).add(rad.mul(pull(fw).add(h1.sub(0.5).mul(0.016)).mul(plain).add(brush.mul(0.02)))).add(tan.mul(pull(fc).add(h3.sub(0.5).mul(0.016)).mul(plain))));
    // a normal that leans away from the eye (a groove's far side) would flash white: it is turned to face it. calm: 0 where the shape is finer than a pixel
    const N = normalize(Nb.add(V.mul(float(0.06).sub(dot(Nb, V)).max(0)))).toVar(), calm = smoothstep(0.3, 0.06, fold).toVar();
    const dust = smoothstep(0.35, 0.98, N0.y).mul(smoothstep(-1.1, 0.75, cloud.add(mx_noise_float(P.mul(1.9)).mul(0.4)).add(seam.mul(0.4)))).mul(0.72).toVar();
    // the metal's own colour: straw, then purple, then blue where it was hottest, then soot
    let alb = vec3(...colour).mul(h1.sub(0.5).mul(0.3).add(1)).mul(brush.mul(0.14).add(band.mul(0.2)).add(1)).mul(cloud.mul(0.1).add(1)); const tint = (c1, lo, hi, s) => { alb = mix(alb, vec3(...c1), smoothstep(lo, hi, heat).mul(s)); }; tint([0.58, 0.42, 0.22], 0.06, 0.24, 0.75); tint([0.36, 0.2, 0.19], 0.24, 0.4, 0.65); tint([0.17, 0.23, 0.36], 0.38, 0.54, 0.8);
    alb = mix(alb, vec3(0.7, 0.68, 0.64), scratch.mul(0.55).max(k.y.mul(0.4))); alb = mix(alb, vec3(0.03, 0.027, 0.025), soot.mul(0.94)); alb = alb.mul(seam.mul(0.72).max(groove.mul(0.85)).oneMinus()).mul(studs.mul(0.62).oneMinus()); alb = mix(alb, vec3(0.43, 0.265, 0.175), dust);
    const r = float(rough).add(h2.mul(h2).mul(0.13)).add(cloud.mul(0.05)).add(scratch.mul(0.2)).add(seam.mul(0.2)).add(soot.mul(0.55)).add(dust.mul(0.55)).add(fold.mul(1.1).min(0.4)).add(band.mul(0.05)).clamp(0.08, 0.97).toVar(), met = float(metal).mul(soot.max(dust).oneMinus()).toVar(), ao = k.x.div(DIM).min(1);
    // what falls on it, and what it mirrors
    const fall = L.lampsOn(P, N).toVar(), nv = dot(N, V).clamp(0, 1), F = mix(vec3(0.04), alb, met).toVar(), shine = F.add(vec3(1).sub(F).mul(pow(nv.oneMinus(), float(5))).mul(r.oneMinus()).mul(calm)), seen = mix(room(P, reflect(V.negate(), N), r).max(vec3(0)).min(vec3(20)), fall, smoothstep(0.3, 0.95, r)).mul(calm.mul(0.75).add(0.25));
    let c1 = K.lit({ P, N, alb, rough: r, metal: met, ao: k.x, shadow: L.at(P, N) }).add(fall.mul(alb).mul(met.oneMinus())).add(seen.mul(shine).mul(ao.mul(0.75).add(0.25)));
    let hot = vec3(0); for (const l of L.lamps) { if (l.power < 50) continue; const e = v3(l.at).sub(P), d = length(e), i = e.div(d); let s = float(l.power).mul(smoothstep(l.reach * 1.4, l.reach * 0.4, d)).div(d.mul(d).add(l.soft || 6)); if (l.to) s = s.mul(smoothstep(l.wide ?? 0.45, 0.92, dot(i.negate(), v3(l.to))).mul(0.9).add(0.1)); hot = hot.add(vec3(...l.colour).mul(s.mul(glint(N, V, i, r.max(0.2))))); }
    hot = hot.add(beamPower.mul(beam.at(P)).mul(glint(N, V, v3(beam.ax).negate(), r.max(0.3)))); c1 = c1.add(hot.mul(F).mul(ao).min(vec3(6)).mul(calm));
    c1 = c1.max(vec3(0)).min(mix(fall.mul(0.2).add(0.01), vec3(9), calm));   // a fold finer than a pixel is no brighter than what falls on it
    return K.fog(c1, P); })(); return m; };
}
