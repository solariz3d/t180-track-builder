// app/home/world/roadside/ring/loop.js: THE RING OVER THE DRIVE: a road stood on its edge in a round pool, 36 m across inside, with the drive going through it. Water comes
// out at its top and runs down its road on both sides into the pool; it is held to the road all the way. This file has the loop, its water, the room for the three cars that
// will stand in it, and the call that puts the whole fountain together. The stone is marble.js, the pools pools.js, the jets jets.js.
//
//   makeRing({ light, land, hubEdge, arrays }) -> { group, look(eye), setCar(name, placed, breathe), shade(P), draws, dispose }
//     light     the desert's own: { U, lit, fog, shadeOf, skyOf }. land: { at(x, z) }. hubEdge: the furthest out the hub's own wall and gate reach, m
//     group     world metres, not added to anything. look(eye): once a frame, near or far; true when far. shade(P): the loop's shadow as a node, for the road and the ground under it
//     setCar    a car stood in the loop (cars.js placeCar: { near, far }) goes into the stone's own meshes, near and far, so it costs no draw
//   ringArrays({ land, hubEdge, half })   the same as plain arrays, no GPU: { near: { stone, water, foot, footWater, flow, foam, jets: { ring, long, foot } }, far: { stone, water, flow, foam },
//                                         mid: { stone, flow, foam, foot } }: the middling shapes: the fountain's walls and loop, the water on it, the wall of the hub's pool.
//                                         foam: the heap at each foot where the sheet lands; it is drawn joined to flow
//   ringSteps(how)                        the same a shape at a time, so whoever builds it can let a frame through between two; makeRing takes the outcome as `arrays`
//   join(...arrays), joinDrops(a, b)      several shapes' arrays in one, and two pools' drops, each as it was: what is drawn in one draw
//   loopStone(shape, { far, mid }), loopFlow(shape, { far, mid })   the loop; the water on its road, extra = [metres from the top, seconds from the top, its share of the sky]
//   loopFoam(shape, { far, mid })   the foam where that water lands, for the same mesh and material
//   offRoad(p, frame)      how far a point is from the loop's road, m
//   CARS, carRoom(car, size)   where the three cars stand and how much air each has
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { DRIVE } from '../../outside/network.js';
import { roadLift } from '../../outside/landdraw.js';
import { noise } from '../../hub/noise.js';
import { RING, EDGE, LEVEL, KIND, frameOf, newShape, sheet, finish, geometryOf, marble, ringShade, local, only, roomy, around0, eased } from './marble.js';
import { PLAN, footOf, poolStone, poolWater, footStone, footWater, poolLook } from './pools.js';
import { jetsOf, dropsOf, jetLook, drawJets } from './jets.js';
import { skyline, skylinePicture, aroundOf } from './round.js';
import { solids, openTo, underCarSteps } from './meet.js';
import { pace } from '../../areas/aqueduct/mesh.js';

export const FAR = 350;   // m from the fountain, or from the drive between it and the hub: past this the far shapes
export const GIVE = 16;   // m of difference between the two distances the near sets go by (nearSet): 8 m of walking along the drive, so a step back and forth does not switch them
const AT = PLAN.at, END = Math.asin((LEVEL.foot - RING.up) / RING.r);   // where the loop's road goes under the pool's floor, as an angle at its middle
const on = (r, t, d) => [AT + d, RING.up + r * Math.sin(t), r * Math.cos(t)];

// ---- the loop: its section [radius, along the drive] swept round. A road, and on each side of it a round tube of stone (marble.js EDGE): it rises from the road's edge, stands
// over the road, goes round the outside and runs on, with no edge, into a back that is highest along its middle. Each point of the section has its own direction, so it is round ----
const H = RING.half;
function sectionOf(steps, back) {   // one side's, from the road's edge to the middle of the back: [{ p: [radius, along the drive], n: its direction, sky }]
  const a0 = Math.atan2(H - EDGE.d, RING.r - EDGE.r) + 2 * Math.PI, out = [];
  for (let i = 0; i <= steps; i++) { const t = a0 * (1 - i / steps); out.push({ p: [EDGE.r + EDGE.tube * Math.cos(t), EDGE.d + EDGE.tube * Math.sin(t)], n: [Math.cos(t), Math.sin(t)], sky: Math.min(1, 0.5 + (a0 - t) / 0.8 * 0.5) }); }
  for (let i = 1; i <= back; i++) { const d = EDGE.d * (1 - i / back), rise = RING.back - RING.out, slope = rise * Math.sin(Math.PI * d / EDGE.d) * Math.PI / (2 * EDGE.d), l = Math.hypot(1, slope); out.push({ p: [RING.out + rise * Math.cos(Math.PI * d / (2 * EDGE.d)) ** 2, d], n: [1 / l, slope / l], sky: 1 }); }
  return out;
}
export function loopStone(S, { far = false, mid = false } = {}) {   // mid: every second step of the full one round the loop; at most 11 mm inside the true circle
  // near: eight rows of its own over the three metres at each foot, where it holds the dark at the water (meet.js), and the others share the rest
  const n = far ? 44 : mid ? 78 : 156, dip = far || mid ? 0 : 3 / RING.r, m = far || mid ? 0 : 8, span = Math.PI - 2 * END, at = (i) => END + (i < m ? dip * i / m : i > n - m ? span - dip * (n - i) / m : dip + (span - 2 * dip) * (i - m) / (n - 2 * m));
  sheet(S, n, 1, (i, j) => { const t = at(i), d = j ? H : -H; return { p: on(RING.r, t, d), n: [0, -Math.sin(t), -Math.cos(t)], uv: [t * RING.r, d], extra: [KIND.road, 0.85] }; });
  const side = sectionOf(far ? 4 : mid ? 6 : 8, far ? 1 : 2);   // near: as many strips as the flat-edged loop had, so the fountain stays under its ceiling
  for (const s of [1, -1]) for (let k = 1; k < side.length; k++) { const A = side[k - 1], B = side[k]; sheet(S, n, 1, (i, j) => { const t = at(i), q = j ? B : A; return { p: on(q.p[0], t, s * q.p[1]), n: [s * q.n[1], q.n[0] * Math.sin(t), q.n[0] * Math.cos(t)], uv: [t * RING.r, q.p[0]], extra: [KIND.white, q.sky] }; }); }
  return S;
}

// ---- its water: a sheet 6 to 14 cm deep, thickest along the kerbs, quicker as it comes down ----
const PACE = (s) => 1.6 + 0.085 * s, TAU = (s) => Math.log(1 + 0.085 / 1.6 * s) / 0.085;   // m/s, and the seconds it has taken
const LAND = (Math.PI / 2 - Math.asin((LEVEL.water - 0.1 - RING.up) / RING.r)) * RING.r;   // m of road from the top to where the water meets the pool
const KERBS = [0, 1, 2, 16, 17, 18];   // of the full sheet's 19 columns, those where it is not flat across: the middling one has no others
export function loopFlow(S, { far = false, mid = false } = {}) {
  const deep = (d) => 0.07 + 0.06 * Math.max(0, Math.abs(d) - (H - 1)) ** 2, low = Math.asin((LEVEL.water - 0.1 - RING.up) / RING.r), n = far ? 24 : mid ? 55 : 110, c = far ? 2 : mid ? 5 : 18;
  for (const s of [-1, 1]) sheet(S, n, c, (i, j) => { const t = Math.PI / 2 - (Math.PI / 2 - low) * i / n, d = -H + 0.01 + (2 * H - 0.02) * (mid ? KERBS[j] : j) / (mid ? 18 : c), r = RING.r - (far ? 0.16 : deep(d)), m = (Math.PI / 2 - t) * RING.r, [x, y, v] = on(r, t, d); return { p: [x, y, s * v], n: [0, -Math.sin(t), -s * Math.cos(t)], uv: [d, m], extra: [m, TAU(m), 1] }; });
  return S;
}
// where the sheet lands it is beaten white: a low swell along each foot, about a metre high at its middle and running 3 m out on the pool. It is drawn
// in the water's own mesh, so it costs no draw. extra = [FOAM + (0 where it leaves the road .. 1 out on the pool), 0]
const FOAM = LAND + 2;
export function loopFoam(S, { far = false, mid = false } = {}) {
  const low = Math.asin((LEVEL.water - 0.1 - RING.up) / RING.r), r = RING.r - 0.1, L = [r * Math.cos(low), RING.up + r * Math.sin(low)], up = [-Math.sin(low), Math.cos(low)], off = [-Math.cos(low), -Math.sin(low)], n = far ? 3 : mid ? 6 : 10, c = far ? 2 : mid ? 3 : 5;
  for (const s of [-1, 1]) sheet(S, n, c, (i, j) => { const d = -H + 2 * H * i / n, k = (1 - Math.abs(d / H) ** 2.5) * (0.82 + 0.18 * Math.sin(2.4 * i + s)), q = j / c, u = 1 - q;
    const a = [L[0] + 1.5 * k * up[0] + 0.18 * off[0], L[1] + 1.5 * k * up[1] + 0.18 * off[1]], m = [L[0] - 1.0 * k, L[1] + 1.1 * k], b = [L[0] - 0.3 - 2.7 * k, LEVEL.water + 0.04];   // from the road, over its top, out to the pool
    const at = [0, 1].map((e) => u * u * a[e] + 2 * u * q * m[e] + q * q * b[e]), go = [0, 1].map((e) => 2 * u * (m[e] - a[e]) + 2 * q * (b[e] - m[e])), l = Math.hypot(...go) || 1;
    return { p: [AT + d, at[1], s * at[0]], n: [0, -go[0] / l, s * go[1] / l], uv: [d, q], extra: [FOAM + q, 0, 1] }; });
  return S;
}
export const offRoad =(p, frame = frameOf()) => { const d = p[0] * frame.along[0] + p[2] * frame.along[1] - AT, v = p[0] * frame.across[0] + p[2] * frame.across[1]; return Math.hypot(RING.r - Math.hypot(v, p[1] - RING.up), Math.max(0, Math.abs(d) - H)); };

export function flowLook(light, cast = () => TSL.float(1)) {
  const { Fn, float, vec2, vec3, vec4, attribute, uv, positionWorld, normalWorld, cameraPosition, normalize, length, dot, abs, pow, max, smoothstep, mix, reflect, time, select } = TSL, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); m.setupEnvironment = () => null; m.positionNode = roadLift();
  m.colorNode = Fn(() => { const P = positionWorld, N0 = normalize(normalWorld), V = P.sub(cameraPosition), d = length(V).toVar(), v = V.div(d), E = attribute('aFlow', 'vec3'), over = uv().x.toVar(), side = select(local(P).z.greaterThan(0), float(1), float(-1)).toVar(), x = over.add(side.mul(11.3)).toVar(), t = E.y.sub(time).toVar(), near = smoothstep(190, 40, d).toVar(), close = smoothstep(100, 40, d).toVar(), white = smoothstep(0, 1.2, E.x), heap = smoothstep(FOAM - 1.5, FOAM - 0.5, E.x).toVar(), sheet = heap.lessThan(1).toVar(), q = E.x.sub(FOAM).toVar();   // heap: 1 on the foam at the feet (loopFoam), q: 0 where it leaves the road .. 1 out on the pool. close: the finest ripple, 7 cm long, is under a dot wide past it
    // every pattern goes by the seconds from the top, less the clock: it runs at the water's pace and is drawn out as the water quickens
    const lane = noise(vec3(x.mul(0.8), t.mul(0.35), 3)).toVar(), wave = noise(vec3(x.mul(2.1).add(lane), t.mul(1.5), time.mul(0.3))).toVar(), strand = noise(vec3(x.mul(5.2).add(lane.mul(0.9)), t.mul(0.42), 11)).toVar(), fine = only(close.greaterThan(0), () => noise(vec3(x.mul(15), t.mul(6), 17)).mul(close)), roll = smoothstep(0.35, 0.95, TSL.sin(t.mul(5.2).add(lane.mul(3.5)).add(wave.mul(1.4)))).mul(0.5);
    // clear water first: a thin sheet running dark over the wet stone, the sky and the sun in its ripples. White only where air is beaten into it, and that is drawn out along the
    // way it runs, in strands that begin and end, never a line that closes on itself: more of it the further it has fallen, a little on the crests that roll down it
    const hair = only(sheet, () => noise(vec3(x.mul(17).add(strand.mul(0.8)), t.mul(1.0), 13)).mul(near.mul(0.6).add(0.4))).toVar(), grain = only(sheet, () => noise(vec3(x.mul(24), t.mul(9), 19)).mul(close)), crest = smoothstep(0.72, 0.98, TSL.sin(t.mul(5.2).add(lane.mul(3.5)).add(wave.mul(1.4)))).mul(smoothstep(-0.2, 0.4, strand));
    const fallen = smoothstep(3, LAND, E.x), broken = smoothstep(0.16, 0.72, strand.mul(0.80).add(hair.mul(0.55)).add(lane.mul(0.25)).add(grain.mul(0.22)).add(fallen.mul(0.26)).add(smoothstep(H - 0.5, H, abs(over)).mul(0.14))).mul(fallen.mul(0.45).add(0.45)).add(crest.mul(0.22));
    // along the top it wells up and parts, white, its edge torn and moving, and thins over the next metres. Its pattern runs on over the top without a seam: by the metres to either side
    const atTop = E.x.lessThan(9).toVar(), out = E.x.mul(side).toVar(), boil = only(atTop, () => noise(vec3(over.mul(0.9), out.mul(0.7), time.mul(0.9))).mul(0.6).add(noise(vec3(over.mul(2.7), out.mul(1.5), time.mul(1.7).add(9))).mul(0.4))), well = smoothstep(3.0, 0.4, E.x.add(boil.mul(3.4))).toVar(), rise = well.mul(smoothstep(-0.35, 0.45, boil.add(hair.mul(0.4)))).mul(0.62);
    // the splash at each foot: water churned full of air, thick where the sheet strikes, thin and torn through everywhere else, so the pool shows in it; the drops are the jets' (jets.js)
    const piled = heap.greaterThan(0).toVar(), churn = only(piled, () => noise(vec3(P.x.mul(1.1), P.y.mul(1.4).add(time.mul(1.3)), P.z.mul(1.1))).mul(0.6).add(noise(vec3(P.x.mul(3.7), P.y.mul(3.7).add(time.mul(2.6)), P.z.mul(3.7).add(9))).mul(0.4))), speck = only(piled, () => noise(vec3(P.x.mul(10), P.y.mul(10).add(time.mul(4)), P.z.mul(10))));
    const rim = smoothstep(0, 0.16, q).mul(smoothstep(1.0, 0.45, q)).mul(smoothstep(H, H - 1.6, abs(over))), thick = rim.mul(0.78).add(churn.mul(0.62)).add(speck.mul(0.26)).toVar(), froth = smoothstep(0.22, 1.05, thick);
    const foam = mix(broken.mul(white).add(smoothstep(LAND - 3.2, LAND - 0.2, E.x).mul(strand.mul(0.5).add(hair.mul(0.4)).add(0.62))).add(rise).clamp(0, 1), float(1), heap).toVar();
    const along = normalize(TSL.cross(N0, vec3(0, 1, 0)).add(vec3(1e-4, 0, 0))), N = normalize(N0.add(along.mul(strand.mul(0.20).add(hair.mul(0.16)).add(fine.mul(0.13)).add(churn.mul(0.55)))).add(TSL.cross(N0, along).mul(wave.mul(0.18).add(roll.mul(0.14)))));
    // where it hangs face down it is lit by the sky as well as by the ground: light goes through water, and by the ground alone it was the sand's brown under the top
    const hung = (n) => vec3(n.x, n.y.max(n.y.mul(-0.5)), n.z), sh0 = light.shadeOf(P), open = roomy(P).toVar(), sh = vec2(sh0.x.mul(ringShade(light, P.add(N0.mul(0.3)))).mul(cast(P, N0)), sh0.y.mul(E.z)).toVar(), R = reflect(v, N), sky = light.skyOf(vec3(R.x, R.y.abs(), R.z)).mul(select(R.y.lessThan(0), float(0.45), float(1))).mul(sh.y), sun = vec3(light.U.sunCol).mul(light.U.oSun).mul(sh.x), F = pow(float(1).sub(dot(v.negate(), N).max(0)), float(5)).mul(0.9).add(0.05).add(N0.y.negate().max(0).mul(0.30)).min(1);   // the last: where the sheet hangs face down under the loop's top it mirrors more, or the little light there leaves it dark between its white runs
    const day = float(1).sub(smoothstep(0.05, 0.45, light.U.night)).toVar(), clean = (c) => mix(c, vec3(0.97, 1.0, 1.05).mul(dot(c, vec3(0.30, 0.59, 0.11))).mul(1.12), day.mul(0.85)), night = mix(vec3(1.0, 0.80, 0.56), vec3(1.0, 0.89, 0.74), smoothstep(0, 6, P.y)).mul(smoothstep(0.35, 1, light.U.night)).mul(TSL.exp(P.y.max(0).mul(-0.10)).mul(0.62).add(0.30)), byDay = (n) => eased(vec3(light.U.sunCol).mul(light.U.oSun).mul(dot(n, vec3(light.U.toSun)).max(0)).mul(sh.x).add(around0(light, P, n, sh, open).mul(vec3(1, 1.02, 1.05))), 1.6), body = mix(clean(light.lit(vec3(0.94, 0.96, 0.98), hung(N), P, sh)).mul(1.12), byDay(N).mul(vec3(0.94, 0.96, 0.98)).mul(1.08), day).add(vec3(0.62, 0.68, 0.70).mul(night)).mul(mix(vec3(0.50, 0.63, 0.62), vec3(1), smoothstep(0.25, 0.95, mix(foam, thick, heap)))), film = mix(clean(light.lit(vec3(0.36, 0.43, 0.43), hung(N0), P, sh)), byDay(N0).mul(vec3(0.30, 0.37, 0.37)), day).add(vec3(0.17, 0.20, 0.21).mul(night)), clear = mix(film, clean(sky).mul(mix(float(1), open, day)).add(sun.mul(pow(dot(R, vec3(light.U.toSun)).max(0), float(120))).mul(4)), F).add(sun.mul(pow(dot(R, vec3(light.U.toSun)).max(0), float(60))).mul(0.9)).add(sun.mul(pow(dot(reflect(v, normalize(N.add(along.mul(hair.mul(0.5).add(grain.mul(0.6)))))), vec3(light.U.toSun)).max(0), float(90))).mul(near).mul(3.5));   // the last two: the sun broken on it in glints, at any angle, and sparkling on its strands close by
    // by day the loop's inside is a shaded place: the water on it is as dark as its stone, and white where the sun comes in
    const inShade = mix(float(1), sh.x.mul(0.42).add(0.58), day.mul(heap.mul(-0.5).add(1)));
    return vec4(light.fog(mix(clear, body.mul(mix(float(1), churn.mul(0.30).add(speck.mul(0.18)).add(0.92), heap)).mul(mix(float(1), boil.mul(0.20).add(0.96), well)), foam).mul(inShade), P), mix(max(foam.mul(0.86), max(F, white.mul(0.42).add(0.30))), froth.mul(0.84), heap).clamp(0, 1)); })();
  return m;
}

// ---- the three cars, seen coming from the bridge or from the hub: one at the top, one low on each side. angle: at the loop's middle; scale: times life size ----
// Which stands where is as seen from the drive, looking to the hub: the second is then on the left, the third on the right. lean: radians each is tipped toward the drive's
// far end, so that from the drive its top is seen and not its flank. nose -1: against the way the angle grows, so the right one climbs and the left one comes down. The
// sizes bring the three to about one length (cars.js stands them)
const LEAN = 0.21;
export const CARS = [{ name: 'mach6', angle: Math.PI / 2, scale: 2.3, lean: LEAN, nose: -1 }, { name: 'typea', angle: 0.34, scale: 2.05, lean: LEAN, nose: -1 }, { name: 'grx', angle: Math.PI - 0.34, scale: 2.3, lean: LEAN, nose: -1 }];
/** size: { long, wide, high, base (between the axles), under (its floor's height) } of the car itself. Gives where its wheels stand and its axes, and the air it has, all in metres */
export function carRoom(car, { long, wide, high, base, under }, frame = frameOf()) {
  const k = car.scale, R = RING.r, a = car.angle, drop = (x) => R - Math.sqrt(R * R - (x * k / 2) ** 2), up = [0, -Math.sin(a), -Math.cos(a)], fw = [0, Math.cos(a), -Math.sin(a)], sit = R - drop(base), tip = [-1, 1].flatMap((s) => [0, high].map((h) => { const r = sit - h * k, x = s * long * k / 2; return [RING.up + r * Math.sin(a) + x * Math.cos(a), r * Math.cos(a) - x * Math.sin(a)]; }));
  return { at: frame.place(on(sit, a, 0)), up: frame.place(up), forward: frame.place(fw), scale: k, beside: H - wide * k / 2, nose: under * k - (drop(long) - drop(base)), lowest: Math.min(...tip.map((q) => q[0])) - LEVEL.road, arc: 2 * Math.asin(long * k / 2 / (sit - high * k)) };
}

// ---- the whole: near in five draws, far in three. Near there are two sets of stone and flow, one shown at a time: by the hub its pool in full and the fountain middling, by the
// loop the other way round. The pools' water and the jets are the same meshes in both, so no ring and no drop can jump ----
export function join(...all) {
  const sum = (k) => all.reduce((n, a) => n + a[k].length, 0), o = { size: all[0].size, index: new Uint32Array(sum('index')) };
  for (const k of ['position', 'normal', 'uv', 'extra']) { o[k] = new Float32Array(sum(k)); let at = 0; for (const a of all) { o[k].set(a[k], at); at += a[k].length; } }
  let at = 0, first = 0; for (const a of all) { for (let i = 0; i < a.index.length; i++) o.index[at + i] = a.index[i] + first; at += a.index.length; first += a.position.length / 3; }
  return o;
}
export function joinDrops(a, b) {
  const one = (k) => { const o = new Float32Array(a[k].length + b[k].length); o.set(a[k]); o.set(b[k], a[k].length); return o; }, A = a.sphere, B = b.sphere, way = B.center.map((x, k) => x - A.center[k]), l = Math.hypot(...way), r = Math.max(A.radius, B.radius, (l + A.radius + B.radius) / 2);   // the smallest ball round both
  const t = l ? Math.min(1, Math.max(0, (r - A.radius) / l)) : 0; return { from: one('from'), go: one('go'), drop: one('drop'), count: a.count + b.count, sphere: { center: A.center.map((x, k) => x + way[k] * t), radius: r } };
}

export function* ringSteps({ land = null, hubEdge = 0, hubBack = null, half: h = DRIVE.fountain.half } = {}) {
  const f = frameOf(), foot = footOf(hubEdge), o = { land, half: h, frame: f }, one = (...to) => { const S = newShape(); to.forEach((g) => g(S)); return finish(S, f); }, w = { far: true }, m = { mid: true }, near = { jets: {} }, mid = {}, far = {};
  const meets = solids({ land, foot, frame: f }), walls = one((S) => poolStone(S, o)); yield; yield* openTo(meets, walls);   // where things meet it is darker (meet.js)
    // the fountain's walls stand 25 m from where the sets change: the same in both
  near.stone = one((S) => loopStone(S)); yield* openTo(meets, near.stone); near.stone = join(near.stone, walls); yield; near.water = one((S) => poolWater(S, o)); near.footWater = one((S) => footWater(S, foot, o)); yield; near.foot = one((S) => footStone(S, foot, o)); yield; near.flow = one((S) => loopFlow(S)); near.foam = one((S) => loopFoam(S)); yield;
  for (const n of ['ring', 'long', 'foot']) { near.jets[n] = dropsOf(jetsOf(n, foot, hubBack), f); yield; }
  mid.stone = one((S) => loopStone(S, m)); yield* openTo(meets, mid.stone); mid.stone = join(mid.stone, walls); mid.flow = one((S) => loopFlow(S, m)); mid.foam = one((S) => loopFoam(S, m)); yield; mid.foot = one((S) => footStone(S, foot, { ...o, ...m })); yield;
  far.stone = one((S) => loopStone(S, w), (S) => poolStone(S, { ...o, ...w }), (S) => footStone(S, foot, { ...o, ...w })); far.water = one((S) => poolWater(S, { ...o, ...w }), (S) => footWater(S, foot, { ...o, ...w })); far.flow = one((S) => loopFlow(S, w)); far.foam = one((S) => loopFoam(S, w));
  for (const A of [near.foot, mid.foot, far.stone]) yield* openTo(meets, A); for (const A of [near.flow, mid.flow, far.flow]) yield* openTo(meets, A, { at: 2 });
  const round = land ? yield* skyline({ land }) : null;   // what the pools and the polish mirror
  return { frame: f, foot, near, mid, far, round };
}
export function ringArrays(how) { const steps = ringSteps(how); for (;;) { const s = steps.next(); if (s.done) return s.value; } }

/** Which near set an eye is given, 'hub' or 'loop': by which is nearer, the outer wall of the hub's pool or the loop's middle. On the drive that is 61 m short of the loop's middle
 *  going out and 69 m short of it coming back. There a pixel (1440 rows over 50 degrees) is about 35 mm on both, and no edge moves by more than half of one; round a larger hub it is nearer to both (41 m at the largest) and still holds */
export function nearSet(eye, was, { frame, foot }) {
  const [ax, az] = frame.along, hub = Math.hypot(Math.max(0, Math.hypot(eye.x, eye.z) - foot.r1 - foot.wall), eye.y), loop = Math.hypot(eye.x - AT * ax, eye.y, eye.z - AT * az);
  return hub - loop > (was === 'loop' ? -GIVE : 0) ? 'loop' : 'hub';
}

export function makeRing({ light, land, hubEdge = 0, arrays: A = ringArrays({ land, hubEdge }), cast = undefined, throws = () => {} }) {
  if (!light || !land) throw new Error('ring: needs the desert\'s light and its land');
  const skies = A.round ? skylinePicture(A.round) : null, around = skies ? aroundOf(skies) : undefined, at = { frame: A.frame, foot: A.foot }, stone = marble(light, around, cast), water = poolLook(light, around), flow = flowLook(light, cast), drops = jetLook(light), named = (name) => { const g = new THREE.Group(); g.name = name; return g; }, group = named('ring'), near = named('ring-near'), far = named('ring-far'), byHub = named('ring-near-hub'), byLoop = named('ring-near-loop'); far.visible = byLoop.visible = false; group.add(near, far); near.add(byHub, byLoop);
  const put = (to, name, a, attr, mat, order = 0) => { const m = new THREE.Mesh(geometryOf(a, attr), mat); m.name = name; m.renderOrder = order; to.add(m); }, jets = (name, D) => { const o = drawJets(D, drops); o.name = name; near.add(o); };
  const bare = new Map(), stands = new Map(); let dead = false;   // each stone mesh's arrays without a car; the cars that stand so far, by name
  for (const [to, S] of [[byHub, { stone: join(A.mid.stone, A.near.foot), flow: join(A.mid.flow, A.mid.foam) }], [byLoop, { stone: join(A.near.stone, A.mid.foot), flow: join(A.near.flow, A.near.foam) }], [far, { stone: A.far.stone, flow: join(A.far.flow, A.far.foam) }]]) { bare.set(to, S.stone); put(to, 'ring-stone', S.stone, 'aStone', stone); put(to, 'ring-flow', S.flow, 'aFlow', flow, 2); }
  // a car is cut from the loop's own stone: each of the three stone meshes is made again with the cars that stand so far, one mesh and then a frame. No draw is added
  // the water it stands over lies in its shade, and the car's own underside in the road's
  const SLICE = 2 /* ms of a frame a car may take for its shade */, stood = solids({ land, frame: A.frame }), flows = [byLoop, byHub, far].map((to) => { const a = to.children.find((o) => o.name === 'ring-flow').geometry.attributes.aFlow; return { a, P: to.children.find((o) => o.name === 'ring-flow').geometry.attributes.position.array, was: a.array.slice(), cars: new Map() }; });   // cars: for each car that stands, the share it leaves each point; one that comes changes none of the others'
  const setCar = async (name, placed, breathe = async () => {}) => { const rest = pace(breathe, SLICE);
    // all that is to be worked out first, a little in each frame; the car, its shadow and its shade on the water then come together, as they are ready
    if (!placed.shaded) { placed.shaded = true; for (const c of [placed.near, placed.far]) for (const _ of openTo(stood, c, { times: true, every: 60 })) { await rest(); if (dead) return; } }
    const steps = underCarSteps(placed.near, A.frame); let under; while (!(under = steps.next()).done) { await rest(); if (dead) return; }
    const left = []; for (const { a, P } of flows) { const share = new Float64Array(a.count); left.push(share); for (let i = 0; i < a.count; i++) { share[i] = under.value(P, 3 * i); if (i % 60 === 59) { await rest(); if (dead) return; } } }
    await breathe(); if (dead) return; stands.set(name, placed); throws(new THREE.Mesh(geometryOf(placed.near, 'aStone')));
    flows.forEach(({ a, was, cars }, k) => { cars.set(name, left[k]); for (let i = 0; i < a.count; i++) { let s = was[3 * i + 2]; for (const car of cars.values()) s *= car[i]; a.array[3 * i + 2] = s; } a.needsUpdate = true; }); await breathe(); if (dead) return;
    for (const to of [byLoop, byHub, far]) { if (dead) return; const m = to.children.find((o) => o.name === 'ring-stone'), was = m.geometry; m.geometry = geometryOf(join(bare.get(to), ...[...stands.values()].map((c) => (to === far ? c.far : c.near))), 'aStone'); was.dispose(); await breathe(); } };
  put(near, 'ring-water', join(A.near.water, A.near.footWater), 'aFall', water); put(far, 'ring-water', A.far.water, 'aFall', water);
  jets('ring-jets-foot', A.near.jets.foot); jets('ring-jets-out', joinDrops(A.near.jets.long, A.near.jets.ring));   // the long pools' first: from the hub they are behind the loop's
  const [ax, az] = A.frame.along, meshes = (g) => g.children.filter((o) => o.isMesh).length; let set = 'hub';
  const look = (eye) => { const d = Math.min(PLAN.long.to, Math.max(0, eye.x * ax + eye.z * az)), off = Math.hypot(eye.x - d * ax, eye.y, eye.z - d * az), was = far.visible; far.visible = off > (was ? FAR - 12 : FAR); near.visible = !far.visible; set = nearSet(eye, set, at); byHub.visible = set === 'hub'; byLoop.visible = !byHub.visible; return far.visible; };
  throws(new THREE.Mesh(geometryOf(A.near.stone, 'aStone')));
  return { group, look, setCar, shade: (P) => ringShade(light, P), draws: { near: meshes(near) + meshes(byHub), far: meshes(far) }, dispose: () => { dead = true; group.removeFromParent(); group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); [stone, water, flow, drops, ...(skies ? [skies] : [])].forEach((m) => m.dispose()); } };
}
