// app/home/world/roadside/ring/loop.js: THE RING OVER THE DRIVE: a road stood on its edge in a round pool, 36 m across inside, with the drive going through it. Water comes
// out at its top and runs down its road on both sides into the pool; it is held to the road all the way. This file has the loop, its water, the room for the three cars that
// will stand in it, and the call that puts the whole fountain together. The stone is marble.js, the pools pools.js, the jets jets.js.
//
//   makeRing({ light, land, hubEdge, arrays }) -> { group, look(eye), shade(P), draws, dispose }
//     light     the desert's own: { U, lit, fog, shadeOf, skyOf }. land: { at(x, z) }. hubEdge: the furthest out the hub's own wall and gate reach, m
//     group     world metres, not added to anything. look(eye): once a frame, near or far; true when far. shade(P): the loop's shadow as a node, for the road and the ground under it
//   ringArrays({ land, hubEdge, half })   the same as plain arrays, no GPU: { near: { stone, water, foot, footWater, flow, jets: { ring, long, foot } }, far: { stone, water, flow },
//                                         mid: { stone, flow, foot } }: the middling shapes: the fountain's walls and loop, the water on it, the wall of the hub's pool
//   ringSteps(how)                        the same a shape at a time, so whoever builds it can let a frame through between two; makeRing takes the outcome as `arrays`
//   join(...arrays), joinDrops(a, b)      several shapes' arrays in one, and two pools' drops, each as it was: what is drawn in one draw
//   loopStone(shape, { far, mid }), loopFlow(shape, { far, mid })   the loop; the water on its road, extra = [metres from the top, seconds from the top]
//   offRoad(p, frame)      how far a point is from the loop's road, m
//   CARS, carRoom(car, size)   where the three cars stand and how much air each has
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { DRIVE } from '../../outside/network.js';
import { roadLift } from '../../outside/landdraw.js';
import { noise } from '../../hub/noise.js';
import { RING, LEVEL, KIND, frameOf, newShape, sheet, finish, geometryOf, marble, ringShade } from './marble.js';
import { PLAN, footOf, poolStone, poolWater, footStone, footWater, poolLook } from './pools.js';
import { jetsOf, dropsOf, jetLook, drawJets } from './jets.js';

export const FAR = 350;   // m from the fountain, or from the drive between it and the hub: past this the far shapes
export const GIVE = 16;   // m of difference between the two distances the near sets go by (nearSet): 8 m of walking along the drive, so a step back and forth does not switch them
const AT = PLAN.at, END = Math.asin((LEVEL.foot - RING.up) / RING.r);   // where the loop's road goes under the pool's floor, as an angle at its middle
const on = (r, t, d) => [AT + d, RING.up + r * Math.sin(t), r * Math.cos(t)];

// ---- the loop: its section [radius, along the drive] swept round. A road with a kerb on each side, and a groove along each cheek ----
const H = RING.half, L = RING.lip, W = H + L, half = [[RING.r - L, H], [RING.r - L, W - 0.08], [RING.r - L + 0.08, W], [RING.r + 0.12, W], [RING.r + 0.2, W - 0.14], [RING.out - 0.42, W - 0.14], [RING.out - 0.34, W], [RING.out, W], [RING.back - 0.12, H * 0.45]], SKY = [0.8, 1, 1, 1, 0.6, 0.6, 1, 1, 1];
export function loopStone(S, { far = false, mid = false } = {}) {   // mid: every second step of the full one, its whole section kept; at most 11 mm inside the true circle
  const n = far ? 44 : mid ? 78 : 156, side = far ? [half[0], half[1], half[7], half[8]] : half, sky = far ? [0.8, 1, 1, 1] : SKY, sweep = (a, b, ka, kb, kind, across = false, cols = 1) => { const e = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...e), N = [-e[1] / l, e[0] / l];
    sheet(S, n, cols, (i, j) => { const t = END + (Math.PI - 2 * END) * i / n, q = j / cols, r = a[0] + e[0] * q, d = a[1] + e[1] * q; return { p: on(r, t, d), n: [N[1], N[0] * Math.sin(t), N[0] * Math.cos(t)], uv: [t * RING.r, across ? d : r], extra: [kind, ka + (kb - ka) * q] }; }); };
  sweep([RING.r, -H], [RING.r, H], 0.85, 0.85, KIND.road, true, 1);
  const full = [[RING.r, H], ...side], light = [0.5, ...sky]; for (let k = 1; k < full.length; k++) { sweep(full[k - 1], full[k], light[k - 1], light[k], KIND.white); const m = ([r, d]) => [r, -d]; sweep(m(full[k]), m(full[k - 1]), light[k], light[k - 1], KIND.white); }
  const top = full[full.length - 1]; sweep(top, [RING.back, 0], 1, 1, KIND.white); sweep([RING.back, 0], [top[0], -top[1]], 1, 1, KIND.white);
  return S;
}

// ---- its water: a sheet 6 to 14 cm deep, thickest along the kerbs, quicker as it comes down ----
const PACE = (s) => 1.6 + 0.085 * s, TAU = (s) => Math.log(1 + 0.085 / 1.6 * s) / 0.085;   // m/s, and the seconds it has taken
const KERBS = [0, 1, 2, 16, 17, 18];   // of the full sheet's 19 columns, those where it is not flat across: the middling one has no others
export function loopFlow(S, { far = false, mid = false } = {}) {
  const deep = (d) => 0.07 + 0.06 * Math.max(0, Math.abs(d) - (H - 1)) ** 2, low = Math.asin((LEVEL.water - 0.1 - RING.up) / RING.r), n = far ? 24 : mid ? 55 : 110, c = far ? 2 : mid ? 5 : 18;
  for (const s of [-1, 1]) sheet(S, n, c, (i, j) => { const t = Math.PI / 2 - (Math.PI / 2 - low) * i / n, d = -H + 0.01 + (2 * H - 0.02) * (mid ? KERBS[j] : j) / (mid ? 18 : c), r = RING.r - (far ? 0.16 : deep(d)), m = (Math.PI / 2 - t) * RING.r, [x, y, v] = on(r, t, d); return { p: [x, y, s * v], n: [0, -Math.sin(t), -s * Math.cos(t)], uv: [d, m], extra: [m, TAU(m)] }; });
  return S;
}
export const offRoad = (p, frame = frameOf()) => { const d = p[0] * frame.along[0] + p[2] * frame.along[1] - AT, v = p[0] * frame.across[0] + p[2] * frame.across[1]; return Math.hypot(RING.r - Math.hypot(v, p[1] - RING.up), Math.max(0, Math.abs(d) - H)); };

export function flowLook(light) {
  const { Fn, float, vec2, vec3, vec4, attribute, uv, positionWorld, normalWorld, cameraPosition, normalize, length, dot, abs, pow, max, smoothstep, mix, reflect, time, select } = TSL, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); m.setupEnvironment = () => null; m.positionNode = roadLift();
  m.colorNode = Fn(() => { const P = positionWorld, N0 = normalize(normalWorld), V = P.sub(cameraPosition), d = length(V), v = V.div(d), E = attribute('aFlow', 'vec2'), x = uv().x, t = E.y.sub(time), near = smoothstep(190, 40, d), white = smoothstep(0, 26, E.x);
    // every pattern goes by the seconds from the top, less the clock: it runs at the water's pace and is drawn out as the water quickens
    const lane = noise(vec3(x.mul(0.8), t.mul(0.35), 3)), wave = noise(vec3(x.mul(2.1).add(lane), t.mul(1.5), time.mul(0.3))), thread = noise(vec3(x.mul(6.5).add(wave.mul(0.8)), t.mul(2.1), 11)), fine = noise(vec3(x.mul(15), t.mul(6), 17)).mul(near), roll = smoothstep(0.35, 0.95, TSL.sin(t.mul(5.2).add(lane.mul(3.5)).add(wave.mul(1.4)))).mul(0.5);
    const lace = float(1).sub(abs(thread).mul(1.9)).max(0).mul(0.55).add(float(1).sub(abs(wave).mul(2)).max(0).mul(0.42)).add(lane.mul(0.35)).add(fine.mul(0.25)).add(roll.mul(0.42)).add(smoothstep(H - 0.9, H, abs(x)).mul(0.25)), foam = smoothstep(mix(float(0.78), float(0.22), white), mix(float(1.35), float(0.98), white), lace).toVar();
    const side = normalize(TSL.cross(N0, vec3(0, 1, 0)).add(vec3(1e-4, 0, 0))), N = normalize(N0.add(side.mul(thread.mul(0.10).add(fine.mul(0.08)))).add(TSL.cross(N0, side).mul(wave.mul(0.16).add(roll.mul(0.12)))));
    const sh0 = light.shadeOf(P), sh = vec2(sh0.x.mul(ringShade(light, P.add(N0.mul(0.3)))), sh0.y.mul(0.85)).toVar(), R = reflect(v, N), sky = light.skyOf(vec3(R.x, R.y.abs(), R.z)).mul(select(R.y.lessThan(0), float(0.45), float(1))).mul(sh.y), sun = vec3(light.U.sunCol).mul(light.U.oSun).mul(sh.x), F = pow(float(1).sub(dot(v.negate(), N).max(0)), float(5)).mul(0.9).add(0.05);
    const night = vec3(1.0, 0.80, 0.56).mul(smoothstep(0.35, 1, light.U.night)).mul(float(1).div(P.y.max(0).mul(0.10).add(1))).mul(0.42), body = light.lit(vec3(0.70, 0.76, 0.78), N, P, sh).add(vec3(0.70, 0.76, 0.78).mul(night)), film = light.lit(vec3(0.075, 0.145, 0.155), N0, P, sh).add(vec3(0.05, 0.10, 0.105).mul(night)), clear = mix(film, sky.add(sun.mul(pow(dot(R, vec3(light.U.toSun)).max(0), float(120))).mul(4)), F);
    return vec4(light.fog(mix(clear, body, foam), P), max(foam.mul(0.9), max(F, 0.55)).mul(smoothstep(0, 0.5, E.x)).clamp(0, 1)); })();
  return m;
}

// ---- the three cars, seen coming from the bridge or from the hub: one at the top, one low on each side. angle: at the loop's middle; scale: times life size ----
export const CARS = [{ name: 'top', angle: Math.PI / 2, scale: 2 }, { name: 'one side', angle: 0.34, scale: 2 }, { name: 'other side', angle: Math.PI - 0.34, scale: 2 }];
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

export function* ringSteps({ land = null, hubEdge = 0, half: h = DRIVE.fountain.half } = {}) {
  const f = frameOf(), foot = footOf(hubEdge), o = { land, half: h, frame: f }, one = (...to) => { const S = newShape(); to.forEach((g) => g(S)); return finish(S, f); }, w = { far: true }, m = { mid: true }, near = { jets: {} }, mid = {}, far = {};
  const walls = one((S) => poolStone(S, o)); yield;   // the fountain's walls stand 25 m from where the sets change: the same in both
  near.stone = join(one((S) => loopStone(S)), walls); yield; near.water = one((S) => poolWater(S, o)); near.footWater = one((S) => footWater(S, foot)); yield; near.foot = one((S) => footStone(S, foot, o)); yield; near.flow = one((S) => loopFlow(S)); yield;
  for (const n of ['ring', 'long', 'foot']) { near.jets[n] = dropsOf(jetsOf(n, foot), f); yield; }
  mid.stone = join(one((S) => loopStone(S, m)), walls); mid.flow = one((S) => loopFlow(S, m)); yield; mid.foot = one((S) => footStone(S, foot, { ...o, ...m })); yield;
  far.stone = one((S) => loopStone(S, w), (S) => poolStone(S, { ...o, ...w }), (S) => footStone(S, foot, { ...o, ...w })); far.water = one((S) => poolWater(S, { ...o, ...w }), (S) => footWater(S, foot, w)); far.flow = one((S) => loopFlow(S, w));
  return { frame: f, foot, near, mid, far };
}
export function ringArrays(how) { const steps = ringSteps(how); for (;;) { const s = steps.next(); if (s.done) return s.value; } }

/** Which near set an eye is given, 'hub' or 'loop': by which is nearer, the outer wall of the hub's pool or the loop's middle. On the drive that is 61 m short of the loop's middle
 *  going out and 69 m short of it coming back. There a pixel (1440 rows over 50 degrees) is about 35 mm on both, and no edge moves by more than half of one; round a larger hub it is nearer to both (41 m at the largest) and still holds */
export function nearSet(eye, was, { frame, foot }) {
  const [ax, az] = frame.along, hub = Math.hypot(Math.max(0, Math.hypot(eye.x, eye.z) - foot.r1 - foot.wall), eye.y), loop = Math.hypot(eye.x - AT * ax, eye.y, eye.z - AT * az);
  return hub - loop > (was === 'loop' ? -GIVE : 0) ? 'loop' : 'hub';
}

export function makeRing({ light, land, hubEdge = 0, arrays: A = ringArrays({ land, hubEdge }) }) {
  if (!light || !land) throw new Error('ring: needs the desert\'s light and its land');
  const at = { frame: A.frame, foot: A.foot }, stone = marble(light), water = poolLook(light), flow = flowLook(light), drops = jetLook(light), named = (name) => { const g = new THREE.Group(); g.name = name; return g; }, group = named('ring'), near = named('ring-near'), far = named('ring-far'), byHub = named('ring-near-hub'), byLoop = named('ring-near-loop'); far.visible = byLoop.visible = false; group.add(near, far); near.add(byHub, byLoop);
  const put = (to, name, a, attr, mat, order = 0) => { const m = new THREE.Mesh(geometryOf(a, attr), mat); m.name = name; m.renderOrder = order; to.add(m); }, jets = (name, D) => { const o = drawJets(D, drops); o.name = name; near.add(o); };
  for (const [to, S] of [[byHub, { stone: join(A.mid.stone, A.near.foot), flow: A.mid.flow }], [byLoop, { stone: join(A.near.stone, A.mid.foot), flow: A.near.flow }], [far, A.far]]) { put(to, 'ring-stone', S.stone, 'aStone', stone); put(to, 'ring-flow', S.flow, 'aFlow', flow, 2); }
  put(near, 'ring-water', join(A.near.water, A.near.footWater), 'aFall', water); put(far, 'ring-water', A.far.water, 'aFall', water);
  jets('ring-jets-foot', A.near.jets.foot); jets('ring-jets-out', joinDrops(A.near.jets.long, A.near.jets.ring));   // the long pools' first: from the hub they are behind the loop's
  const [ax, az] = A.frame.along, meshes = (g) => g.children.filter((o) => o.isMesh).length; let set = 'hub';
  const look = (eye) => { const d = Math.min(PLAN.long.to, Math.max(0, eye.x * ax + eye.z * az)), off = Math.hypot(eye.x - d * ax, eye.y, eye.z - d * az), was = far.visible; far.visible = off > (was ? FAR - 12 : FAR); near.visible = !far.visible; set = nearSet(eye, set, at); byHub.visible = set === 'hub'; byLoop.visible = !byHub.visible; return far.visible; };
  return { group, look, shade: (P) => ringShade(light, P), draws: { near: meshes(near) + meshes(byHub), far: meshes(far) }, dispose: () => { group.removeFromParent(); group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); [stone, water, flow, drops].forEach((m) => m.dispose()); } };
}
