// app/home/world/roadside/ring/pools.js: THE POOLS: the round one under the loop, in two halves with the drive between them; a long one on each side of the drive from the
// fountain's circle toward the bridge; and the one round the hub's foot, open at the gate. Shapes are plain arrays (marble.js), the water's look is its own material.
//
//   PLAN                                   where they lie, metres
//   poolStone(shape, { land, half, far })  the fountain's walls and the long pools' into a shape. half: from the middle of the drive to the pool's water, its wall included
//   poolWater(shape, { half, far })        their water. extra = [metres to where the nearest jet lands (along, across), how strong it is there, metres to the wall]
//   footStone(shape, foot, { land, far, mid }), footWater(shape, foot, { far })   the hub's own; foot = footOf(outer edge of the hub)
//   poolLook(light)                        the water: the sky and the loop in it, rings and foam where the jets land and where the loop's water comes in, lamps under it by night
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { DRIVE } from '../../outside/network.js';
import { roadLift } from '../../outside/landdraw.js';
import { noise } from '../../hub/noise.js';
import { RING, LEVEL, KIND, sheet, frameOf, local, turned, ringShade, ringSeen, only } from './marble.js';
import { hedgeSeen } from './round.js';

const AT = frameOf().d;
export const PLAN = {
  at: AT, r: DRIVE.fountain.r, wall: 1.1, step: 0.4, road: DRIVE.w / 2,
  arcs: { from: 24, in: 4.6, up: 10.8, first: 8.6, last: 22.4, n: 5 },              // on each side of the drive and of the loop: where a jet leaves, m from the middle of the drive; its speed inward and up; how far along the drive from the loop's middle the first and the last stand
  long: { v0: 8.8, v1: 16.4, wall: 0.6, ledge: 1.4, from: AT + 53.6, to: AT + 109, every: 10 },   // ledge: how wide the wall beside the drive is: it begins at the kerb's back, so no strip of sand is left between, and the street lamps stand on it; they end where the river's bank begins to fall and the bridge's first arch opens
  foot: { r0: 61.5, r1: 66.5, wall: 0.5, gap: 11 * Math.PI / 180, n: 76 },
};
export const G = 9.81, landsAt = PLAN.arcs.from - PLAN.arcs.in * 2 * PLAN.arcs.up / G;
export const arcsAlong = () => { const { first, last, n } = PLAN.arcs, q = Array.from({ length: n }, (_, i) => first + (last - first) * i / (n - 1)); return [...q.map((d) => -d).reverse(), ...q]; };
export const longCells = () => { const { from, to, every } = PLAN.long, n = Math.round((to - from) / every), w = (to - from) / n; return Array.from({ length: n }, (_, i) => ({ a: from + i * w, b: from + (i + 1) * w, d: from + (i + 0.5) * w, tall: i % 4 === 2 })); };
/** The pool round the hub's foot, as wide as drawn while the hub is no larger than it was drawn for, and further out round a larger one. edge: the furthest the hub's own wall and gate reach */
export const footOf = (edge = 0) => { const { r0, r1, wall, gap, n } = PLAN.foot, by = Math.max(0, edge + 4 - (r0 - wall)), a = r0 + by, m = (r0 + r1) / 2; return { r0: a, r1: r1 + by, wall, gap: Math.max(gap * m / (m + by), 10.5 / a), n: Math.min(110, Math.round(n * (m + by) / m)) }; };

// a wall along a line of [d, v, nd, nv]: its line and the way to its outside; `wide` in from the line, its top at `top`, both faces down to foot (or to the water, on the wet side)
function wallAlong(S, line, { wide, top, foot, wet = LEVEL.water - 0.12, kind = KIND.cut, cap = true, ends = false, s0 = 0, dry = true, damp = true, back = true, ground = null }) {   // back: false where the side toward the water stands against another wall
  const s = [s0]; for (let i = 1; i < line.length; i++) s.push(s[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const n = line.length - 1, b = Math.min(0.05, wide / 8), low = (q) => (typeof foot === 'function' ? foot(q[0], q[1]) : foot), P = ([d, v, a, c], inTo, y) => [d - a * inTo, y, v - c * inTo], put = (from, to, normal, sky, levels = null) => { const m = levels ? levels(line[0]).length + 1 : 1; return sheet(S, n, m, (i, j) => { const q = line[i], [o, y] = j === 0 ? from(q) : j === m ? to(q) : levels(q)[j - 1]; return { p: P(q, o, y), n: normal(q), uv: [s[i], o + y], extra: [kind, sky[j ? 1 : 0]] }; }); };
  // a face holds the dark at its foot (meet.js) only where it has points: at the ground and two hands over it, and over the water
  const overGround = (q) => { const g = ground ?? low(q) + 0.3; return [0, 0.16].map((h) => [0, Math.min(top - b, g + h)]); }, overWater = () => [[wide, LEVEL.water + 0.14]];
  put((q) => [0, low(q)], () => [0, top - b], (q) => [q[2], 0, q[3]], [0.55, 1], dry ? overGround : null);
  put(() => [0, top - b], () => [b, top], (q) => [q[2] * 0.7, 0.7, q[3] * 0.7], [1, 1]); if (cap) put(() => [b, top], () => [wide - b, top], () => [0, 1, 0], [1, 1]);
  if (back) { put(() => [wide - b, top], () => [wide, top - b], (q) => [-q[2] * 0.7, 0.7, -q[3] * 0.7], [1, 1]); put(() => [wide, top - b], () => [wide, wet], (q) => [-q[2], 0, -q[3]], [1, 0.7], damp && top - b > LEVEL.water + 0.3 ? overWater : null); }
  if (ends) for (const i of [0, n]) { const q = line[i], w = line[i ? n - 1 : 1], l = Math.hypot(q[0] - w[0], q[1] - w[1]), t = [(q[0] - w[0]) / l, 0, (q[1] - w[1]) / l]; sheet(S, 1, 1, (a, c) => ({ p: P(q, a ? wide : 0, c ? top : low(q)), n: t, uv: [a * wide, c ? top : 0], extra: [kind, c ? 1 : 0.55] })); }
  return S;
}
const arc = (d, r, a0, a1, n, out = 1) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n, c = Math.cos(a), q = Math.sin(a); return [d + r * c, r * q, out * c, out * q]; });
const straight = (d0, d1, v, n, out) => Array.from({ length: n + 1 }, (_, i) => [d0 + (d1 - d0) * i / n, v, 0, out]);

export function poolStone(S, { land = null, frame = frameOf(), half = DRIVE.fountain.half, far = false } = {}) {
  const footAt = (d, v) => { if (!land) return LEVEL.foot; const [x, , z] = frame.place([d, 0, v]); return Math.min(LEVEL.foot, land.at(x, z) - 0.3); }, { at, r, wall, step, long } = PLAN, R = r + wall, N = far ? 12 : 44;
  for (const s of [-1, 1]) {
    // the wall beside the drive stands on the tar's edge, and the round one runs into it
    const thick = 0.9, inner = half - thick, yw = Math.sqrt(R * R - half * half), a = Math.asin(half / R), turn = (q) => q.map(([d, v, n, c]) => [d, s * v, n, s * c]);
    wallAlong(S, straight(at - yw, at + yw, s * inner, far ? 2 : 9, -s), { wide: thick, top: LEVEL.wall, foot: -0.1, ground: LEVEL.road, ends: true, cap: !far || true, dry: !far, damp: !far });
    wallAlong(S, turn(arc(at, R, a, Math.PI - a, N)), { wide: wall, top: LEVEL.wall, foot: footAt, dry: false, damp: !far });
    if (!far) wallAlong(S, turn(arc(at, R + step, a + 0.012, Math.PI - a - 0.012, N)), { wide: step + 0.02, top: 0.5, foot: footAt, wet: 0.45, kind: KIND.black, ends: true, back: false });
    // the long pool: a wall round it
    const { v0, v1, wall: w, ledge, from, to } = long, n = far ? 2 : 10, o = { wide: w, top: LEVEL.low, foot: footAt, dry: !far };
    wallAlong(S, straight(from - w, to + w, s * (v0 - ledge), n, -s), { ...o, wide: ledge }); wallAlong(S, straight(from - w, to + w, s * (v1 + w), n, s), o);
    for (const [d, q] of [[from - w, -1], [to + w, 1]]) wallAlong(S, [[d, s * (v0 - ledge), q, 0], [d, s * (v0 + v1) / 2, q, 0], [d, s * (v1 + w), q, 0]], o);
  }
  return S;
}

const flat = (p, x, z, k, shore) => ({ p, n: [0, 1, 0], uv: [p[0], p[2]], extra: [x, z, k, shore] });
export function poolWater(S, { half = DRIVE.fountain.half, far = false } = {}) {
  const { at, r, long } = PLAN, R = r + 0.02, y = LEVEL.water, end = Math.sqrt(R * R - half * half) - 0.01, D = arcsAlong();
  for (const s of [-1, 1]) {
    const cuts = [-end, ...D.slice(1).map((d, i) => (D[i] + d) / 2), end];
    D.forEach((d, i) => { const a = cuts[i], b = cuts[i + 1]; sheet(S, far ? 1 : 4, far ? 1 : 10, (q, j) => { const x = a + (b - a) * q / (far ? 1 : 4), o = Math.sqrt(Math.max(0, R * R - x * x)), v = half + (o - half) * j / (far ? 1 : 10); return flat([at + x, y, s * v], x - d, v - landsAt, 1, far ? 1 : Math.min(v - half, o - v)); }); });   // far, every point lies on the edge, and all of the water would be drawn as edge
    for (const c of longCells()) sheet(S, far ? 1 : 2, far ? 1 : 4, (q, j) => { const x = c.a + (c.b - c.a) * q / (far ? 1 : 2), v = long.v0 + (long.v1 - long.v0) * j / (far ? 1 : 4); return flat([x, y, s * v], x - c.d, v - (long.v0 + long.v1) / 2, c.tall ? 1.4 : 1, far ? 1 : Math.min(v - long.v0, long.v1 - v)); });
  }
  return S;
}

export function footStone(S, foot, { land = null, frame = frameOf(), far = false, mid = false } = {}) {   // mid: at most 27 mm inside the true circle; more steps round a larger hub, never more than the full shape has
  const at = (d, v) => { if (!land) return LEVEL.foot; const [x, , z] = frame.place([d, 0, v]); return Math.min(LEVEL.foot, land.at(x, z) - 0.3); }, { r0, r1, wall, gap } = foot, n = far ? 48 : mid ? Math.min(152, Math.round(104 * r1 / PLAN.foot.r1)) : 152, o = { wide: wall, top: 0.55, foot: at, dry: false };
  wallAlong(S, arc(0, r1 + wall, gap, 2 * Math.PI - gap, n), o); wallAlong(S, arc(0, r0 - wall, gap, 2 * Math.PI - gap, n, -1), o);
  for (const s of [-1, 1]) { const a = s * gap, c = Math.cos(a), q = Math.sin(a), out = [q * s, -c * s], line = [r0 - wall, (r0 + r1) / 2, r1 + wall].map((r) => [r * c + out[0] * wall, r * q + out[1] * wall, ...out]); wallAlong(S, line, { ...o, ends: true }); }
  return S;
}
export function footWater(S, foot, { far = false } = {}) {
  const { r0, r1, gap, n } = foot, mid = (r0 + r1) / 2, w = (2 * Math.PI - 2 * gap) / n, k = far ? 2 : 1;   // far: two jets' water in one piece
  for (let i = 0; i < n; i += k) { const last = Math.min(n, i + k), a = gap + i * w, b = gap + last * w, m = gap + (i + 0.5) * w; sheet(S, 1, far ? 1 : 2, (q, j) => { const t = q ? b : a, r = r0 + (r1 - r0) * j / (far ? 1 : 2); return flat([r * Math.cos(t), LEVEL.water, r * Math.sin(t)], (t - m) * mid, r - mid, 0.8, far ? 1 : Math.min(r - r0, r1 - r)); }); }
  return S;
}

export function poolLook(light, around = (l, P, R, sky) => sky) {
  const { Fn, float, vec2, vec3, attribute, positionWorld, cameraPosition, normalize, length, dot, abs, pow, max, sin, exp, smoothstep, mix, reflect, time } = TSL, m = new THREE.MeshBasicNodeMaterial(); m.setupEnvironment = () => null; m.positionNode = roadLift();
  m.colorNode = Fn(() => { const P = positionWorld, V = P.sub(cameraPosition), d = length(V).toVar(), v = V.div(d), E = attribute('aFall', 'vec4'), r = length(E.xy).toVar(), near = smoothstep(170, 30, d).toVar(), t = time, q = P.xz.toVar();
    // rings going out from where a jet lands, and a boil in the middle
    const beat = sin(r.mul(7.5).sub(t.mul(9))).mul(exp(r.mul(-0.75))).mul(E.z).mul(near), boil = only(r.lessThan(2.1), () => smoothstep(1.5, 0.1, r.add(noise(vec3(q.mul(1.7), t.mul(1.3))).mul(0.55))).mul(E.z.min(1)));
    // where the loop's water comes in: white across the loop's width, thrown out over the pool on both sides of it
    const o = local(P).toVar(), inner = Math.sqrt(RING.r ** 2 - (RING.up - LEVEL.water) ** 2), off = abs(abs(o.z).sub(inner - 0.3)).toVar(), run = only(abs(o.x).lessThan(RING.half + 3.1).and(off.lessThan(10)), () => noise(vec3(q.mul(0.9), t.mul(0.8))).mul(0.6).add(noise(vec3(q.mul(3.1), t.mul(1.6))).mul(0.4))), rush = smoothstep(RING.half + 1.6, RING.half - 0.6, abs(o.x).add(run.mul(1.4))).mul(exp(off.mul(-0.55))).toVar(), foam = max(boil.mul(0.75), smoothstep(0.34, 0.75, rush.add(run.mul(0.30)))).clamp(0, 1);
    const slow = vec2(noise(vec3(q.mul(0.8), t.mul(0.5))), noise(vec3(q.mul(0.8).add(37), t.mul(0.5)))).toVar(), stirred = near.add(rush).greaterThan(0.001).toVar(), quick = vec2(only(stirred, () => noise(vec3(q.mul(3.4), t.mul(1.2)))), only(stirred, () => noise(vec3(q.mul(3.4).add(19), t.mul(1.2))))), out = E.xy.div(r.max(0.05));
    const tilt = slow.mul(0.045).add(quick.mul(near).mul(0.035)).add(out.mul(beat).mul(0.13)).add(quick.mul(rush).mul(0.16)).div(float(1).add(d.mul(0.004))), N = normalize(vec3(tilt.x, 1, tilt.y)), sh0 = light.shadeOf(P), sh = vec2(sh0.x.mul(ringShade(light, P)), sh0.y).toVar();
    const R0 = reflect(v, N), R = normalize(vec3(R0.x, R0.y.abs().add(0.01), R0.z)), ring = ringSeen(light, P, R), hedge = hedgeSeen(light, P, o, turned(R)), sun = vec3(light.U.sunCol).mul(light.U.oSun), sky = mix(around(light, P, R, light.skyOf(R).toVar()), hedge.xyz, hedge.w).mul(sh.y).add(sun.mul(pow(dot(R, vec3(light.U.toSun)).max(0), float(380))).mul(5).mul(sh.x)), mirror = mix(sky, ring.xyz, ring.w), face = pow(float(1).sub(dot(v.negate(), N).max(0)), float(5)).mul(0.95).add(0.025);
    // the floor is black stone: clear water over it is dark, and what one sees is the sky, the rock and the loop standing in it. A little of the light's threads still shows close by
    const net = only(near.greaterThan(0), () => pow(float(1).sub(abs(noise(vec3(q.mul(1.15).add(slow.mul(0.9)), t.mul(0.45))))), float(9)).mul(near)), floor = vec3(0.009, 0.034, 0.038).mul(net.mul(sh.x).mul(1.6).add(0.7)), deep = light.lit(floor, vec3(0, 1, 0), P, sh);
    // lamps under the water after dark: one by each jet, and the loop's four broad ones
    const night = smoothstep(0.35, 1, light.U.night), lamp = exp(r.mul(-1.05)).mul(E.z).mul(0.62).add(exp(r.mul(r).mul(-4)).mul(E.z).mul(3.6)).add(smoothstep(13, 1, length(vec2(abs(o.x).sub(13), abs(o.z).sub(17)))).mul(0.34)), glow = vec3(1.0, 0.76, 0.46).mul(lamp).mul(net.mul(0.8).add(quick.x.mul(0.35)).add(0.75).max(0)).mul(night).mul(0.62);
    const white = light.lit(vec3(0.74, 0.79, 0.80), normalize(vec3(quick.x.mul(0.5), 1, quick.y.mul(0.5))), P, sh).add(vec3(0.9, 0.76, 0.55).mul(night).mul(0.24)), edge = smoothstep(0.10, 0.02, E.w).mul(0.35);
    return light.fog(mix(mix(deep.add(glow), mirror, face), white, foam.mul(0.85)).mul(edge.negate().add(1)), P); })();
  return m;
}
