// app/home/world/roadside/ring/jets.js: THE JETS: every drop of a pool in one draw. A drop is a small piece of a thrown path, and the clock says where on it it is, so nothing
// is moved from the script and nothing is kept.
//
//   jetsOf(which, foot)      the jets of 'ring', 'long' or 'foot': [{ from: [d, y, v], go: [d, y, v] m/s, drops, wild, size }]
//   dropsOf(jets, frame)     { from, go, drop, count, sphere }: one entry a drop, in the world's metres. drop = [phase, size m, what, half its length in s]; what: 0 a drop, 1 a piece of the unbroken rope, 2 mist
//   along(jet, t)            where water thrown so is after t seconds, for a check
//   jetLook(light)           the material; drawJets(drops, material) the mesh
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { noise } from '../../hub/noise.js';
import { RING, LEVEL, frameOf, ringShade } from './marble.js';
import { PLAN, G, arcsAlong, longCells } from './pools.js';

export const GONE = 350;   // m from the eye: past this no drop is drawn
const Y = LEVEL.water + 0.02, ROPE = 16;   // pieces in the unbroken part
export const along = (j, t) => [j.from[0] + j.go[0] * t, j.from[1] + j.go[1] * t - G / 2 * t * t, j.from[2] + j.go[2] * t];

export function jetsOf(which, foot = PLAN.foot) {
  const { at, arcs, long } = PLAN, list = [];
  if (which === 'ring') for (const s of [-1, 1]) {
    for (const d of arcsAlong()) list.push({ from: [at + d, Y, s * arcs.from], go: [0, arcs.up, -s * arcs.in], drops: 250, wild: 0.34, size: 0.082, mist: 5 });
    const inner = Math.sqrt(RING.r ** 2 - (RING.up - LEVEL.water) ** 2) - 0.35;   // spray where the loop's water strikes the pool
    for (let k = 0; k < 12; k++) list.push({ from: [at - RING.half + 0.5 + k * (2 * RING.half - 1) / 11, Y, s * inner], go: [0, 2.6, -s * 0.5], drops: 34, wild: 0.55, size: 0.065, rope: 0, mist: 4 });
  }
  if (which === 'long') { const m = (long.v0 + long.v1) / 2; for (const s of [-1, 1]) for (const c of longCells()) { for (const e of [-1, 1]) list.push({ from: [c.d, Y, s * m + e * 3], go: [0, 6.4, -e * 1.5], drops: 150, wild: 0.22, size: 0.062, mist: 2 }); if (c.tall) list.push({ from: [c.d, Y, s * m], go: [0, 11, 0], drops: 380, wild: 0.30, size: 0.075, mist: 5 }); } }
  if (which === 'foot') { const w = (2 * Math.PI - 2 * foot.gap) / foot.n, m = (foot.r0 + foot.r1) / 2; for (let i = 0; i < foot.n; i++) { const a = foot.gap + (i + 0.5) * w; list.push({ from: [m * Math.cos(a), Y, m * Math.sin(a)], go: [0, 7.6, 0], drops: Math.floor(5600 / foot.n), wild: 0.2, size: 0.04, mist: 1 }); } }
  return list;
}

export function dropsOf(jets, frame = frameOf()) {
  let seed = 7; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }, bell = () => rnd() + rnd() + rnd() - 1.5;   // never past 1.5, so how far a drop can stray is known
  const from = [], go = [], drop = [], turn = (v) => frame.place(v); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const j of jets) { const T = 2 * j.go[1] / G, put = (g, d) => { from.push(...turn(j.from)); go.push(...turn(g)); drop.push(...d); }, rope = j.rope ?? ROPE;
    for (let k = 0; k < rope; k++) put(j.go, [k / rope, j.size * 2.4, 1, T / rope]);
    for (let k = 0; k < j.drops; k++) { const w = j.wild; put([j.go[0] + bell() * w, j.go[1] * (1 - 0.10 * rnd() * rnd()) + bell() * w * 0.35, j.go[2] + bell() * w], [rnd(), j.size * (0.55 + 0.9 * rnd() * rnd()), 0, 0.005 + 0.007 * rnd()]); }
    for (let k = 0; k < (j.mist || 0); k++) put([j.go[0] + bell() * 0.3, j.go[1] * 0.97, j.go[2] + bell() * 0.3], [rnd(), j.go[1] * 0.10, 2, 0]);
    for (const t of [0, T / 2, T]) { const p = turn(along(j, t)); lo = lo.map((x, k) => Math.min(x, p[k])); hi = hi.map((x, k) => Math.max(x, p[k])); } }
  return { from: new Float32Array(from), go: new Float32Array(go), drop: new Float32Array(drop), count: drop.length / 4, sphere: { center: lo.map((x, k) => (x + hi[k]) / 2), radius: Math.hypot(...hi.map((x, k) => x - lo[k])) / 2 + 1.5 } };
}

export function jetLook(light) {
  const { Fn, float, vec3, vec4, attribute, positionGeometry, positionWorld, cameraPosition, normalize, cross, length, dot, abs, max, pow, fract, smoothstep, mix, select, time, varying } = TSL, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }); m.setupEnvironment = () => null;   // one pass: three draws a see-through thing with two sides twice, its back first, and a drop has no back
  const from = attribute('aFrom', 'vec3'), go = attribute('aGo', 'vec3'), D = attribute('aDrop', 'vec4'), c = positionGeometry, T = go.y.mul(2 / G), rope = abs(D.z.sub(1)).lessThan(0.5), mist = D.z.greaterThan(1.5), off = smoothstep(2.5, 11, length(from.sub(cameraPosition))), small = mix(float(0.5), float(1), off), short = mix(float(0.25), float(1), off);   // off: 0 at arm's length, 1 from where a drop is a dot. Close by a drop is smaller, its streak short, and it is as long as it is wide, so it is round
  const now = select(rope, D.x.mul(T).add(c.y.mul(D.w)), fract(time.div(T).add(D.x)).mul(T).add(c.y.sub(0.5).mul(2).mul(D.w).mul(short))).clamp(0, T), u = now.div(T);
  const p = from.add(go.mul(now)).sub(vec3(0, now.mul(now).mul(G / 2), 0)), V = p.sub(cameraPosition), d = length(V), pixel = d.mul(0.00055), wide = select(mist, D.y.mul(u.mul(1.6).add(0.5)), D.y.mul(select(rope, u.mul(u).mul(9).add(0.8), small))), w = max(wide, pixel);
  const way = select(mist, vec3(0, 1, 0), go.sub(vec3(0, now.mul(G), 0))), side = normalize(cross(way, V).add(vec3(1e-5, 0, 0)));
  m.positionNode = p.add(side.mul(c.x.mul(w))).add(vec3(0, 1, 0).mul(select(mist, c.y.sub(0.5).mul(w), float(0)))).add(select(rope.or(mist), vec3(0), normalize(way.add(vec3(1e-4, 1e-3, 0))).mul(c.y.sub(0.5)).mul(w).mul(float(1).sub(off))));
  const K = varying(vec4(c.x.mul(2), c.y.mul(2).sub(1), u, wide.div(w))), J = varying(vec4(D.z, off, now, smoothstep(GONE, GONE * 0.7, d).mul(select(rope.and(length(go.xz).lessThan(0.05)), smoothstep(0.37, 0.17, u), float(1)))));   // a jet thrown straight up comes down through itself: its rope thins out from six tenths of its height, and only drops reach the top
  m.colorNode = Fn(() => { const P = positionWorld, v = normalize(P.sub(cameraPosition)), sh = light.shadeOf(P), sun = sh.x.mul(ringShade(light, P)), S = vec3(light.U.toSun), through = pow(dot(v, S).max(0), float(6)).mul(1.6).add(0.75);   // brighter with the sun behind it
    const day = light.lit(vec3(0.70, 0.75, 0.77), normalize(S.add(vec3(0, 0.6, 0))), P, TSL.vec2(sun.mul(through), sh.y)), night = vec3(1.0, 0.82, 0.58).mul(smoothstep(0.35, 1, light.U.night)).mul(float(1.5).div(P.y.max(0).mul(0.45).add(1)));
    const x = abs(K.x), y = abs(K.y), isRope = smoothstep(0.5, 0.4, abs(J.x.sub(1))), isMist = smoothstep(1.4, 1.6, J.x), body = smoothstep(1, 0.35, x), torn = noise(vec3(K.x.mul(K.z.mul(3).add(1)), J.z.sub(time).mul(11), 3)).mul(0.5).add(0.5);
    const drop = pow(float(1).sub(x.mul(x).add(y.mul(y))).max(0), mix(float(2.2), float(0.7), J.y)).mul(0.85), thread = body.mul(smoothstep(K.z.mul(0.62), K.z.mul(0.62).add(0.42), torn.add(0.12))).mul(mix(float(0.85), float(0.30), smoothstep(0.1, 0.75, K.z))), cloud = pow(float(1).sub(K.x.mul(K.x).add(K.y.mul(K.y))).max(0), float(2)).mul(0.07).mul(smoothstep(0, 0.4, K.z));
    const a = mix(mix(drop.mul(smoothstep(0, 0.03, K.z)), thread, isRope), cloud, isMist).mul(K.w.mul(0.75).add(0.25).min(1)).mul(K.w.min(1).sqrt()).mul(J.w);
    return vec4(light.fog(day.add(night.mul(0.42)), P), a); })();
  return m;
}

export function drawJets(D, mat) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [n, a, k] of [['aFrom', D.from, 3], ['aGo', D.go, 3], ['aDrop', D.drop, 4]]) g.setAttribute(n, new THREE.InstancedBufferAttribute(a, k)); g.instanceCount = D.count;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...D.sphere.center), D.sphere.radius); const o = new THREE.Mesh(g, mat); o.renderOrder = 3; return o;
}
