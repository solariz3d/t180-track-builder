// app/home/world/hub/shell.js: THE HUB'S CONCRETE: the slab's underside, the ribs and the columns, the lower ring with its pillars and wall, and the gate.
// Its shapes are in shell_geo.js; what build is given and who draws what at the roof is set out in sizes.js.
//
//   build(ctx, S, mats) -> { group, footprints, dispose, troughs, info }
//     troughs   where the green goes: { name, r0, r1, y, arcs: null | [[a0, a1], ...] } (soil level y; arcs: the parts that are planted, null all round)
//   pillarOutline(inX, outX)   a pillar's shape, for the upper ring's pillars too (shell_geo.js)
//
// THE LIGHT. What hangs under the slab takes the room's own light (mats.mat). What is seen from outside takes the light that is
// right anywhere (mats.lightOf). After dark the line of light under the lip lights the pillars' heads, and that is added here.
//
// WHAT IT ASKS OF THE CARD. A mark whose share is nought on a face is not worked out there: the lip's weather off the lip, the rain's tails, the splash and
// the damp on a face that lies flat or past where each is spent, the pale edge away from an edge, the paving's noise off the paving. Under a thousandth is
// let go. IN A BRANCH: no fwidth and nothing that takes one (cast does, so it stays outside); what a branch shares with the rest is held in a variable first.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { noise as mx_noise_float } from './noise.js';   // three's, quicker to compile
import { TAU } from './sizes.js';
import { frameGeo, soffitGeo, ringGeo, soilGeo, gateGeo, glowGeo, driftGeo, pillarGeo, pillarOutline, troughs, RIB } from './shell_geo.js';
import { cast, groove, round, edgeOn, LIP_TOP } from './cast.js';
import { whole } from '../roadside/lay.js';
import { leanAt } from '../outside/grounds.js';
export { pillarOutline };
const { Fn, If, float, vec2, vec3, positionWorld, normalWorld, cameraPosition, attribute, normalize, dot, abs, fract, length, smoothstep, mix, max, min, step, select, pow, atan, hash, floor, fwidth } = TSL;

const SAND = [0.46, 0.27, 0.17], CAST = [1.04, 1.0, 0.955];   // the desert's dust; the outside's concrete, a little warmer than the room's
const LAMP = [1.0, 0.78, 0.5], WORN = [0.76, 0.725, 0.665];
const fallTo = (a, b, x) => float(1).sub(smoothstep(a, b, x));

// the desert's own sand: the broad drift of its colour (outside/landskin.js), so the two meet without a line, with grain of its own close to
const sandOf = (P) => { const far = length(P.sub(cameraPosition)), at = (k, w) => mx_noise_float(vec3(P.xz.mul(k), w));
  return mix(vec3(0.55, 0.255, 0.135), vec3(0.70, 0.405, 0.24), at(0.004, 1).mul(0.5).add(0.5)).mul(leanAt(P)).mul(at(0.8, 11).mul(0.07).mul(fallTo(40, 420, far)).add(at(7, 13).mul(0.08).add(at(31, 17).mul(0.12).mul(fallTo(5, 26, far))).mul(fallTo(10, 70, far))).add(1)); };

/** build(ctx, S, mats) in one go; steps() is the same a shape at a time, for a page that draws meanwhile (stand.js) */
export const build = (ctx, S, mats) => whole(steps(ctx, S, mats));
export function* steps(ctx, S, mats) {
  const { mat, basic, formply, uDay, haze } = mats, { lower: R, gate: G } = S;
  const group = new THREE.Group(); group.name = 'hub-shell';
  const add = (o, name) => { o.name = name; group.add(o); return o; }, board = attribute('board', 'vec2'), made = [];
  const own = (m) => { made.push(m); return m; };

  // ---- under the slab: the room's light ----
  const frame = own(mat((P, N) => { const damp = smoothstep(0.3, 0.75, mx_noise_float(vec3(P.xz.mul(0.35), P.y.mul(0.5)))).mul(0.12), worn = fallTo(0.05, 0.7, P.y).mul(0.3);   // scuffed and dusty at the foot
    // the opening's lip stands in the sun and the rain with the ring above it, and has their weathered tone; the rest is the room's, and works none of it out
    const open = fallTo(S.openR + 0.06, S.openR + 0.16, length(P.xz)).toVar(), tone = vec3(1.12).toVar();
    If(open.greaterThan(0), () => { const below = float(S.deckY).sub(P.y).max(0), n = mx_noise_float(vec3(P.x.mul(1.9), 3, P.z.mul(1.9))).add(mx_noise_float(vec3(P.x.mul(6.3), 8, P.z.mul(6.3))).mul(0.6)).toVar(), wet = smoothstep(0, 0.4, n).mul(fallTo(0.1, 1, below.div(n.max(0.02).mul(5)))).mul(0.3);
      tone.assign(mix(vec3(1.12), vec3(...WORN).mul(float(1).sub(wet)), open)); });
    return cast(board.x, board.y, P, N).mul(tone).mul(float(1).sub(damp).sub(worn)); }));
  add(new THREE.Mesh(frameGeo(S), frame), 'ribs and columns').userData.hides = true; yield;   // (hides: its depth is laid down before anything is painted, depth_first.js)
  const sheets = Math.round(TAU * S.rr / 1.2) * 1.2 / TAU;   // the soffit's ply laid round the centre, a whole number of sheets to the circle
  add(new THREE.Mesh(soffitGeo(S), own(mat((P) => formply(length(P.xz), atan(P.z, P.x).mul(sheets)).mul(mx_noise_float(P.mul(0.31).add(5)).mul(0.17).add(1.25))))), 'soffit').userData.hides = true; yield;

  // ---- outside ----
  const facing = (P) => { const N = normalize(normalWorld); return select(dot(N, cameraPosition.sub(P)).greaterThan(0), N, N.negate()); };
  const night = float(1).sub(uDay), headIn = -2.55, headOut = R.r1 - 0.75 - R.pillarR;
  const light = (alb, P, N) => { const r = length(P.xz), under = step(P.y, R.y0 + 0.1).mul(smoothstep(-1.2, 0.6, float(R.r1).sub(r)));
    const gx = P.x.mul(Math.cos(G.a)).add(P.z.mul(Math.sin(G.a))), gz = abs(P.z.mul(Math.cos(G.a)).sub(P.x.mul(Math.sin(G.a)))), out = N.x.mul(Math.cos(G.a)).add(N.z.mul(Math.sin(G.a)));
    const door = smoothstep(S.edge - 3, S.edge + 2, gx).mul(fallTo(7, 7.4, gz)).mul(fallTo(G.lintelY0 + 0.1, G.lintelY0 + 0.3, P.y)).mul(fallTo(0.1, 0.6, out));   // the lintel's line lights the way through, not the faces turned to the desert
    const lamp = vec3(...LAMP).mul(under.mul(pow(max(float(1).sub(float(R.y0).sub(P.y).div(5.5)), 0), float(2))).mul(0.8).add(door.mul(0.5))).mul(night).mul(0.6).mul(N.y.mul(0.2).add(0.8))
      .mul(mix(float(1), fallTo(R.foot[0] - 1.5, R.foot[1] + 0.4, r), step(0.5, N.y).mul(step(P.y, 0.6))));   // on the ground it is spent before the open sand, which takes none of it
    return mats.lightOf(alb, P, N).add(alb.mul(lamp)); };
  const outside = (alb, lit = (P, N) => N) => { const m = own(basic()); m.colorNode = Fn(() => { const P = positionWorld, N = facing(P); return haze(light(alb(P, N), P, lit(P, N)), P); })(); return m; };
  // cast concrete out in the weather. Rain comes over the top edge and runs dark down the face, in tails of uneven length, thick where it starts; the edges are rubbed
  // and washed pale; dust lies on what faces up; and over the sand's edge a splashed band, thick low down and speckled out above. top: the height of the edge the water
  // comes over; rain: how much of it reaches this part; edges: heights of the corners that show pale
  const weather = (c, P, N, { rain = 1, top, edges = [] }) => { const up = max(N.y, 0), wall = float(1).sub(abs(N.y)).toVar(), at = (k, y, w) => mx_noise_float(vec3(P.x.mul(k), P.y.mul(y).add(w), P.z.mul(k))), below = float(top).sub(P.y).max(0).toVar();
    const run = float(0).toVar(), foot = float(0).toVar(), damp = float(0).toVar(), pale = float(0).toVar();
    // nothing runs down, splashes up or stays damp on a face that lies flat: the three are worked out on what stands, each only as far as it reaches
    If(wall.greaterThan(0.001), () => { const drip = smoothstep(0.05, 0.6, at(1.9, 0.1, 4)).toVar();
      If(wall.greaterThan(0.35), () => {   // a tail is spent `long` m under the edge at the latest
        const tail = (k, w, long) => { const t = float(0).toVar(); If(below.lessThan(long), () => { const n = at(k, 0.06, w).toVar(); t.assign(smoothstep(0, 0.3, n).mul(fallTo(0.15, 1, below.div(n.max(0.02).mul(long))))); }); return t; };
        run.assign(tail(1.3, 21, 9).mul(0.34).add(tail(4.7, 9, 6).mul(0.36)).add(tail(11, 33, 4).mul(0.22)).add(fallTo(0, 0.6, below.add(drip.mul(0.2))).mul(0.18)).min(0.85).mul(smoothstep(0.35, 0.8, wall)).mul(rain)); });
      If(P.y.lessThan(1.28), () => {   // the splashed band ends 1.05 m over an edge that wanders 0.22
        const edge = at(0.9, 0, 2), high = P.y.sub(edge.mul(0.22)).toVar(), speck = smoothstep(-0.25, 0.45, at(26, 26, 0));
        foot.assign(fallTo(0.1, 0.45, high).mul(0.6).add(fallTo(0.25, 1.05, high).mul(speck.mul(0.8).add(0.2)).mul(0.36)).mul(wall)); });
      damp.assign(fallTo(0.1, 1.1, P.y.sub(drip.mul(0.5))).mul(drip.mul(0.2).add(0.14)).mul(wall)); });
    if (edges.length) { const d = edges.map((y) => abs(P.y.sub(y))).reduce((a, b) => min(a, b));   // an edge is pale for 0.14 m, wandering 0.025
      If(d.lessThan(0.166), () => { const n = at(5, 5, 2).mul(0.025).toVar(); let p = float(0); for (const y of edges) p = p.max(fallTo(0.03, 0.14, abs(P.y.sub(y)).add(n))); pale.assign(p); }); }
    return mix(c.mul(vec3(...CAST)).mul(mix(vec3(1), vec3(0.42, 0.4, 0.4), run)).mul(pale.mul(0.5).add(1)), vec3(...SAND).mul(0.85), max(up.mul(fallTo(0, 0.4, P.y).mul(0.35).add(0.35)), foot)).mul(float(1).sub(damp)); };
  const joint = (P) => { const r = length(P.xz), j = abs(fract(atan(P.z, P.x).sub(G.a).div(R.step)).sub(0.5)).sub(0.5).abs().mul(R.step).mul(r); return groove(0.012, 0.028, j, round(P)).mul(0.5).add(0.5); };   // a joint in the ring over every bay between pillars
  const lip = R.y0 + R.h, ringM = outside((P, N) => { const paved = step(0.9, N.y).mul(step(P.y, 0.2)).toVar(), paving = vec3(0).toVar();
    If(paved.greaterThan(0.5), () => { paving.assign(vec3(0.39, 0.38, 0.36).mul(mx_noise_float(P.mul(2.3)).mul(0.12).add(1))); });
    return weather(mix(cast(board.x, board.y, P, N, { lift: 0 }), paving, paved).mul(joint(P)).mul(hash(floor(atan(P.z, P.x).sub(G.a).div(R.step).add(100.5))).sub(0.5).mul(0.16).add(1)), P, N, { top: lip, edges: [lip, R.y0 + 0.4] }); }, (P, N) => edgeOn(P, N, LIP_TOP, N.y.greaterThan(0.9).and(P.y.greaterThan(lip - 0.02))));   // each bay a pour of its own; the paving at its foot was floated, not cast on boards
  add(new THREE.Mesh(ringGeo(S), ringM), 'lower ring').userData.hides = true; yield;
  const stood = (o) => outside((P, N) => weather(cast(board.x, board.y, P, N, { lift: 2.3, stand: true }), P, N, o)), plain = stood({ rain: 0.6, top: R.y0 });   // standing boards; the pillars are under the ring's shelter
  add(new THREE.Mesh(gateGeo(S), stood({ top: G.y1, edges: [G.y1] })), 'gate').userData.hides = true; yield;
  { const im = new THREE.InstancedMesh(pillarGeo(R.y0, pillarOutline(headIn, headOut)), plain, R.pillars.length), M = new THREE.Matrix4();
    R.pillars.forEach((a, i) => im.setMatrixAt(i, M.makeRotationY(-a).setPosition(Math.cos(a) * R.pillarR, 0, Math.sin(a) * R.pillarR)));
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); add(im, 'pillars').userData.hides = true; } yield;
  // sand in the corners (shell_geo.js driftGeo), thinning out to nothing in grains
  // Out where they meet the open sand they take the sky as the desert reckons it: no ring overhead, and its own blue (outside/sky.js oAmb)
  { const m = own(basic()), P = positionWorld; m.colorNode = Fn(() => { const N = facing(P), alb = sandOf(P), r = length(P.xz), sky = mats.sun.skyLight, open = sky(vec3(P.x, 0, P.z).mul(float(R.r1 + 4).div(r)), N).mul(mix(vec3(0.9, 0.92, 1.22), vec3(0.945, 1.01, 1.11), uDay)).sub(sky(P, N)).mul(smoothstep(R.foot[0], R.foot[1] + 0.4, r));
      return haze(light(alb, P, N).add(alb.mul(open)), P); })();
    m.transparent = true; m.opacityNode = smoothstep(0.0, 0.06, attribute('thick', 'float').add(mx_noise_float(vec3(P.xz.mul(9), 3)).mul(0.014)).add(mx_noise_float(vec3(P.xz.mul(1.3), 8)).mul(0.012)));
    const o = add(new THREE.Mesh(driftGeo(S), m), 'drifted sand'); o.userData.noShadow = true; } yield;
  add(new THREE.Mesh(soilGeo(S), outside((P) => vec3(0.05, 0.036, 0.024).mul(mx_noise_float(vec3(P.xz.mul(6), 2.0)).mul(0.4).add(0.8)))), 'soil');
  const glow = own(basic()); glow.colorNode = vec3(...LAMP).mul(mix(3.4, 0.6, uDay)); add(new THREE.Mesh(glowGeo(S), glow), 'light lines');

  const T = troughs(S), box = (r0, r1, x) => { const r = (r0 + r1) / 2, c = Math.cos(G.a), s = Math.sin(G.a); return { kind: 'box', x: r * c - x * s, z: r * s + x * c, hr: (r1 - r0) / 2, ht: G.pierW / 2, a: G.a }; };
  const footprints = [
    ...S.columns.map((c) => ({ kind: 'disc', x: c.x, z: c.z, r: 0.45, y0: 0, y1: RIB.y })),
    ...R.pillars.map((a) => ({ kind: 'box', x: Math.cos(a) * R.pillarR, z: Math.sin(a) * R.pillarR, hr: 0.66, ht: 0.22, a, y0: 0, y1: R.y0 })),
    ...[-1, 1].map((g) => ({ ...box(G.r0, G.r1 - 1.2, g * G.pierAt), y0: 0, y1: G.y1 })),
    { kind: 'ring', r0: S.openR, r1: R.r0, y0: S.ceil, y1: S.deckY }, { kind: 'ring', r0: R.r0, r1: R.r1, y0: R.y0, y1: R.y0 + R.h },
    ...T[1].arcs.map(([a0, a1]) => ({ kind: 'ring', r0: S.edge - 1.2, r1: S.edge + 0.4, y0: 0, y1: 0.76, a0, a1 }))];
  const dispose = () => { group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); for (const m of made) m.dispose(); };
  return { group, footprints, dispose, troughs: T, info: { ribs: S.ribs.length, columns: S.columns.length, pillars: R.pillars.length } };
}
