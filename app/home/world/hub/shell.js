// app/home/world/hub/shell.js: THE HUB'S CONCRETE: the slab's underside, the ribs and the columns, the lower ring with its pillars and wall, and the gate.
// Its shapes are in shell_geo.js; what build is given and who draws what at the roof is set out in sizes.js.
//
//   build(ctx, S, mats) -> { group, footprints, dispose, troughs, info }
//     troughs   where the green goes: { name, r0, r1, y, arc: null | [a0, a1] } (soil level y; arc: the part that is planted, null all round)
//   pillarOutline(inX, outX)   a pillar's shape, for the upper ring's pillars too (shell_geo.js)
//
// THE LIGHT. What hangs under the slab takes the room's own light (mats.mat). What is seen from outside takes the light that is
// right anywhere (mats.lightOf). After dark the line of light under the lip lights the pillars' heads, and that is added here.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { TAU } from './sizes.js';
import { frameGeo, soffitGeo, ringGeo, soilGeo, gateGeo, glowGeo, driftGeo, pillarGeo, pillarOutline, troughs, RIB, TIE } from './shell_geo.js';
export { pillarOutline };
const { Fn, float, vec2, vec3, positionWorld, normalWorld, cameraPosition, attribute, normalize, dot, abs, fract, length, smoothstep, mix, max, min, step, select, pow, atan, hash, floor, fwidth, mx_noise_float } = TSL;

const SAND = [0.46, 0.27, 0.17], CAST = [1.04, 1.0, 0.955];   // the desert's dust; the outside's concrete, a little warmer than the room's
const LAMP = [1.0, 0.78, 0.5];
const fallTo = (a, b, x) => float(1).sub(smoothstep(a, b, x));

// BOARD-MARKED CONCRETE. Short boards with butt joints that miss their neighbours', each board its own tone; seams that come and go; tie holes with a set-back
// plug on a wide grid (shell_geo.js TIE) and a run of damp under some; and what the pours left: a tone to each lift, a line where one stood on the last with lime
// bled under it, clouds, air holes close to, here and there a crack that was filled. Every line and hole is filtered over the pixel it falls on, so far off it
// fades to its mean instead of breaking into dashes that crawl as the camera moves.
//   u, v    metres along and across the boards       P, N   the place and its normal, for what does not follow the boards
//   wide, long   a board's size       lift   m from one pour's top to the next, 0 for none       stand   the boards stand, so down is along them
const line = (d, w, f) => { const h = f.max(1e-4).mul(0.5); return min(d.add(h), w).sub(max(d.sub(h), -w)).max(0).div(h.mul(2)).min(1); };
const disc = (d, r, f) => r.sub(d).div(f.max(1e-4)).add(0.5).clamp(0, 1).mul(r.mul(r).mul(4).div(f.mul(f).add(r.mul(r).mul(4))));
const cast = (u, v, P, N, { wide = 0.15, long = 2.4, lift = 1.85, stand = false } = {}) => {
  const fv = fwidth(v), fu = fwidth(u), f = max(fu, fv), near = fallTo(0.04, 0.22, f), close = fallTo(0.003, 0.018, f), wall = float(1).sub(abs(N.y));
  const big = mx_noise_float(P.mul(0.34).add(3.3)), mid = mx_noise_float(P.mul(1.7).add(11)), cloud = mx_noise_float(P.mul(8.3)).mul(close);
  // the boards
  const q = v.div(wide), bi = floor(q).add(500), w = u.div(long).add(hash(bi.mul(7).add(3))), id = bi.mul(613).add(floor(w)).add(300), si = floor(q.add(0.5)).add(500);
  const tone = hash(id).sub(0.5).mul(0.15).add(fract(q).sub(0.5).mul(hash(id.add(91)).sub(0.5)).mul(0.12)).mul(near), grain = mx_noise_float(vec3(u.mul(2.2), v.mul(34), id.mul(0.37))).mul(0.035).mul(close);
  const strong = smoothstep(-0.3, 0.5, mx_noise_float(vec3(u.mul(0.55), si.mul(3.7), 1.3))).mul(hash(si.mul(5)).mul(0.6).add(0.15));
  const seam = line(abs(fract(q.add(0.5)).sub(0.5)).mul(wide), 0.003, fv).mul(strong).mul(0.7), butt = line(abs(fract(w.add(0.5)).sub(0.5)).mul(long), 0.0025, fu).mul(hash(id.add(7)).mul(0.35).add(0.15));
  // the ties
  const tu = fract(u.div(TIE.u)).sub(0.5).mul(TIE.u), tv = fract(v.sub(TIE.at).div(TIE.v).add(0.5)).sub(0.5).mul(TIE.v), tr = length(vec2(tu, tv)), ti = floor(u.div(TIE.u)).add(400).mul(211).add(floor(v.sub(TIE.at).div(TIE.v).add(0.5)).add(40));
  const down = (stand ? tu : tv).negate(), off = abs(stand ? tv : tu), plug = disc(tr, float(0.021), f), hole = disc(tr, float(0.027), f), shade = smoothstep(0.012, -0.016, down).mul(0.35).add(0.12);
  const run = step(0.55, hash(ti)).mul(step(0, down)).mul(fallTo(0.1, 0.55, down)).mul(fallTo(0.006, 0.026, off.add(mid.mul(0.006)))).mul(wall).mul(near).mul(0.17);
  // the pours
  const ly = lift ? P.y.add(mid.mul(0.025)).div(lift) : float(0.5), lf = fract(ly), up = float(1).sub(lf).mul(lift || 1), ld = lift ? line(min(lf, float(1).sub(lf)).mul(lift), 0.003, fwidth(P.y)).mul(wall).mul(smoothstep(-0.5, 0.4, big.add(mid)).mul(0.7).add(0.3)) : float(0);
  const step1 = lift ? hash(floor(ly).add(31)).sub(0.5).mul(0.17).mul(wall) : float(0), lime = lift ? up.div(-0.22).exp().mul(smoothstep(-0.1, 0.55, mx_noise_float(vec3(P.x.mul(5), P.y.mul(0.5), P.z.mul(5))))).mul(wall).mul(0.13) : float(0);
  // air caught against the form: small dark pits, more of them in some places
  const c = 0.05, a = vec2(u, v).div(c), ci = floor(a).add(8192), h = hash(ci.x.mod(512).mul(1024).add(ci.y.mod(1024))), h2 = fract(h.mul(173)), h3 = fract(h.mul(977));
  const pit = disc(length(fract(a).sub(vec2(h2.mul(0.6).add(0.2), h3.mul(0.6).add(0.2)))).mul(c), h2.mul(h3).mul(h3).mul(0.004).add(0.001), f).mul(step(float(0.8).sub(mid.mul(0.4)), h)).mul(0.5);
  const way = mx_noise_float(P.mul(0.62).add(27)).add(mid.mul(0.12)), torn = smoothstep(0.34, 0.5, big.negate()).mul(near), crack = line(abs(way), 0.0022, fwidth(way)).mul(torn).mul(0.24), fill = fallTo(0.006, 0.016, abs(way)).mul(torn).mul(0.07);
  return vec3(0.40, 0.392, 0.375).mul(float(1).add(tone).add(grain).add(big.mul(0.17)).add(mid.mul(0.09)).add(cloud.mul(0.06)).add(step1).add(lime).add(fill))
    .mul(float(1).sub(seam)).mul(float(1).sub(butt)).mul(float(1).sub(ld.mul(0.4))).mul(float(1).sub(pit)).mul(float(1).sub(crack)).mul(float(1).sub(run)).mul(float(1).sub(max(hole.sub(plug).max(0).mul(0.55), plug.mul(shade)))); };

// the desert's own sand: the broad drift of its colour (outside/landskin.js), so the two meet without a line, with grain of its own close to
const sandOf = (P) => { const far = length(P.sub(cameraPosition)), at = (k, w) => mx_noise_float(vec3(P.xz.mul(k), w));
  return mix(vec3(0.55, 0.255, 0.135), vec3(0.70, 0.405, 0.24), at(0.004, 1).mul(0.5).add(0.5)).mul(at(0.8, 11).mul(0.07).mul(fallTo(40, 420, far)).add(at(7, 13).mul(0.08).add(at(31, 17).mul(0.12).mul(fallTo(5, 26, far))).mul(fallTo(10, 70, far))).add(1)); };

export function build(ctx, S, mats) {
  const { mat, basic, formply, uDay, haze } = mats, { lower: R, gate: G } = S;
  const group = new THREE.Group(); group.name = 'hub-shell';
  const add = (o, name) => { o.name = name; group.add(o); return o; }, board = attribute('board', 'vec2'), made = [];
  const own = (m) => { made.push(m); return m; };

  // ---- under the slab: the room's light ----
  const frame = own(mat((P, N) => { const damp = smoothstep(0.3, 0.75, mx_noise_float(vec3(P.xz.mul(0.35), P.y.mul(0.5)))).mul(0.12), worn = fallTo(0.05, 0.7, P.y).mul(0.3);   // scuffed and dusty at the foot
    return cast(board.x, board.y, P, N).mul(1.12).mul(float(1).sub(damp).sub(worn)); }));
  add(new THREE.Mesh(frameGeo(S), frame), 'ribs and columns');
  const sheets = Math.round(TAU * S.rr / 1.2) * 1.2 / TAU;   // the soffit's ply laid round the centre, a whole number of sheets to the circle
  add(new THREE.Mesh(soffitGeo(S), own(mat((P) => formply(length(P.xz), atan(P.z, P.x).mul(sheets)).mul(mx_noise_float(P.mul(0.31).add(5)).mul(0.17).add(1.25))))), 'soffit');

  // ---- outside ----
  const facing = (P) => { const N = normalize(normalWorld); return select(dot(N, cameraPosition.sub(P)).greaterThan(0), N, N.negate()); };
  const night = float(1).sub(uDay), headIn = -2.55, headOut = R.r1 - 0.75 - R.pillarR;
  const light = (alb, P, N) => { const r = length(P.xz), under = step(P.y, R.y0 + 0.1).mul(smoothstep(-1.2, 0.6, float(R.r1).sub(r)));
    const gx = P.x.mul(Math.cos(G.a)).add(P.z.mul(Math.sin(G.a))), gz = abs(P.z.mul(Math.cos(G.a)).sub(P.x.mul(Math.sin(G.a)))), out = N.x.mul(Math.cos(G.a)).add(N.z.mul(Math.sin(G.a)));
    const door = smoothstep(S.edge - 3, S.edge + 2, gx).mul(fallTo(7, 7.4, gz)).mul(fallTo(G.lintelY0 + 0.1, G.lintelY0 + 0.3, P.y)).mul(fallTo(0.1, 0.6, out));   // the lintel's line lights the way through, not the faces turned to the desert
    const lamp = vec3(...LAMP).mul(under.mul(pow(max(float(1).sub(float(R.y0).sub(P.y).div(5.5)), 0), float(2))).mul(0.8).add(door.mul(0.5))).mul(night).mul(0.6).mul(N.y.mul(0.2).add(0.8))
      .mul(mix(float(1), fallTo(R.foot[0] - 1.5, R.foot[1] + 0.4, r), step(0.5, N.y).mul(step(P.y, 0.6))));   // on the ground it is spent before the open sand, which takes none of it
    return mats.lightOf(alb, P, N).add(alb.mul(lamp)); };
  const outside = (alb) => { const m = own(basic()); m.colorNode = Fn(() => { const P = positionWorld, N = facing(P); return haze(light(alb(P, N), P, N), P); })(); return m; };
  // cast concrete out in the weather: rain runs dark below the lips (rain: how much of it reaches this part) and leaves the foot damp where it ends; dust lies on what
  // faces up; and over the sand's edge a splashed band, thick low down and speckled out above
  const weather = (c, P, N, rain = 1) => { const up = max(N.y, 0), wall = float(1).sub(abs(N.y)), at = (k, y, w) => mx_noise_float(vec3(P.x.mul(k), P.y.mul(y).add(w), P.z.mul(k)));
    const drip = smoothstep(0.05, 0.6, at(1.9, 0.1, 4)), run = drip.mul(0.24).add(smoothstep(0.2, 0.7, at(6.5, 0.25, 9)).mul(0.1)).mul(wall).mul(rain);
    const edge = at(0.9, 0, 2), high = P.y.sub(edge.mul(0.22)), speck = smoothstep(-0.25, 0.45, at(26, 26, 0)), foot = fallTo(0.1, 0.45, high).mul(0.6).add(fallTo(0.25, 1.05, high).mul(speck.mul(0.8).add(0.2)).mul(0.36)).mul(wall);
    const damp = fallTo(0.1, 1.1, P.y.sub(drip.mul(0.5))).mul(drip.mul(0.2).add(0.14)).mul(wall);
    return mix(c.mul(vec3(...CAST)).mul(float(1).sub(run)), vec3(...SAND).mul(0.85), max(up.mul(fallTo(0, 0.4, P.y).mul(0.35).add(0.35)), foot)).mul(float(1).sub(damp)); };
  const joint = (P) => { const r = length(P.xz), j = abs(fract(atan(P.z, P.x).sub(G.a).div(R.step)).sub(0.5)).sub(0.5).abs().mul(R.step).mul(r); return smoothstep(0.012, 0.028, j).mul(0.5).add(0.5); };   // a joint in the ring over every bay between pillars
  const ringM = outside((P, N) => weather(mix(cast(board.x, board.y, P, N, { lift: 0 }), vec3(0.39, 0.38, 0.36).mul(mx_noise_float(P.mul(2.3)).mul(0.12).add(1)), step(0.9, N.y).mul(step(P.y, 0.2))).mul(joint(P)).mul(hash(floor(atan(P.z, P.x).sub(G.a).div(R.step).add(100.5))).sub(0.5).mul(0.12).add(1)), P, N));   // each bay a pour of its own; the paving at its foot was floated, not cast on boards
  add(new THREE.Mesh(ringGeo(S), ringM), 'lower ring');
  const plain = outside((P, N) => weather(cast(board.x, board.y, P, N, { long: 1.7, lift: 2.3, stand: true }), P, N, 0.45));   // standing boards, under the ring's shelter
  add(new THREE.Mesh(gateGeo(S), plain), 'gate');
  { const im = new THREE.InstancedMesh(pillarGeo(R.y0, pillarOutline(headIn, headOut)), plain, R.pillars.length), M = new THREE.Matrix4();
    R.pillars.forEach((a, i) => im.setMatrixAt(i, M.makeRotationY(-a).setPosition(Math.cos(a) * R.pillarR, 0, Math.sin(a) * R.pillarR)));
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); add(im, 'pillars'); }
  // sand in the corners (shell_geo.js driftGeo), thinning out to nothing in grains
  // Out where they meet the open sand they take the sky as the desert reckons it: no ring overhead, and its own blue (outside/sky.js oAmb)
  { const m = own(basic()), P = positionWorld; m.colorNode = Fn(() => { const N = facing(P), alb = sandOf(P), r = length(P.xz), sky = mats.sun.skyLight, open = sky(vec3(P.x, 0, P.z).mul(float(R.r1 + 4).div(r)), N).mul(mix(vec3(0.9, 0.92, 1.22), vec3(0.945, 1.01, 1.11), uDay)).sub(sky(P, N)).mul(smoothstep(R.foot[0], R.foot[1] + 0.4, r));
      return haze(light(alb, P, N).add(alb.mul(open)), P); })();
    m.transparent = true; m.opacityNode = smoothstep(0.0, 0.06, attribute('thick', 'float').add(mx_noise_float(vec3(P.xz.mul(9), 3)).mul(0.014)).add(mx_noise_float(vec3(P.xz.mul(1.3), 8)).mul(0.012)));
    const o = add(new THREE.Mesh(driftGeo(S), m), 'drifted sand'); o.userData.noShadow = true; }
  add(new THREE.Mesh(soilGeo(S), outside((P) => vec3(0.05, 0.036, 0.024).mul(mx_noise_float(vec3(P.xz.mul(6), 2.0)).mul(0.4).add(0.8)))), 'soil');
  const glow = own(basic()); glow.colorNode = vec3(...LAMP).mul(mix(3.4, 0.6, uDay)); add(new THREE.Mesh(glowGeo(S), glow), 'light lines');

  const T = troughs(S), box = (r0, r1, x) => { const r = (r0 + r1) / 2, c = Math.cos(G.a), s = Math.sin(G.a); return { kind: 'box', x: r * c - x * s, z: r * s + x * c, hr: (r1 - r0) / 2, ht: G.pierW / 2, a: G.a }; };
  const footprints = [
    ...S.columns.map((c) => ({ kind: 'disc', x: c.x, z: c.z, r: 0.45, y0: 0, y1: RIB.y })),
    ...R.pillars.map((a) => ({ kind: 'box', x: Math.cos(a) * R.pillarR, z: Math.sin(a) * R.pillarR, hr: 0.66, ht: 0.22, a, y0: 0, y1: R.y0 })),
    ...[-1, 1].map((g) => ({ ...box(G.r0, G.r1 - 1.2, g * G.pierAt), y0: 0, y1: G.y1 })),
    { kind: 'ring', r0: S.openR, r1: R.r0, y0: S.ceil, y1: S.deckY }, { kind: 'ring', r0: R.r0, r1: R.r1, y0: R.y0, y1: R.y0 + R.h },
    { kind: 'ring', r0: S.edge - 1.2, r1: S.edge + 0.4, y0: 0, y1: 0.76, a0: T[1].arc[0], a1: T[1].arc[1] }];
  const dispose = () => { group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); for (const m of made) m.dispose(); };
  return { group, footprints, dispose, troughs: T, info: { ribs: S.ribs.length, columns: S.columns.length, pillars: R.pillars.length } };
}
