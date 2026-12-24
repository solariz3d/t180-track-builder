// app/home/world/roadside/ring/marble.js: THE MARBLE of the ring over the drive and of its pools, and the shapes that are cut from it.
//
//   RING, LEVEL            the loop's own sizes; the heights of road, water and walls. Metres
//   frameOf(at)            the drive's own frame through a point of it: { along, across, place([d, y, v]) }: d metres out from the hub, v across the drive
//   newShape(), sheet(shape, rows, cols, f, more)   a grid of points into a shape; f(i, j) -> { p: [d, y, v], n: [d, y, v], uv, extra }, faces turned to n
//   finish(shape, frame)   { position, normal, uv, extra, index }: plain arrays in the world's metres
//   KIND                   what a face is cut from: extra = [kind, how much sky it sees]
//   marble(light)          the one material for all of it
//   ringShade(light, P)    the loop's own shadow at a point, 0..1 of the sun let through: exact, from its shape, no shadow map. For the road and the ground under it too
//   ringSeen(light, P, R)  what of the loop a ray from P meets: vec4(colour, hit), for a mirror
//   poolLight(light, P, N) after dark: the lamps under the pool's water, on a face
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { DRIVE } from '../../outside/network.js';
import { roadLift } from '../../outside/landdraw.js';
import { noise } from '../../hub/noise.js';

export const RING = { r: 18, out: 19.3, back: 19.8, half: 5.2, lip: 0.55, up: 14.6 };   // the road's radius, the loop's outside at its edges and at its middle, half the road's width, the kerbs' height and width, the middle's height
export const LEVEL = { road: 0.03, water: 0.42, wall: 0.95, low: 0.6, foot: -0.35 };
export const KIND = { white: 0, cut: 1, black: 2, road: 3 };

export function frameOf(at = DRIVE.fountain.at) { const l = Math.hypot(...at), a = [at[0] / l, at[1] / l]; return { d: l, along: a, across: [-a[1], a[0]], place: ([d, y, v]) => [d * a[0] - v * a[1], y, d * a[1] + v * a[0]] }; }

// ---- shapes: plain numbers ----
export const newShape = () => ({ p: [], n: [], uv: [], extra: [], index: [] });
export function sheet(S, rows, cols, f) {
  const o = S.p.length; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const q = f(i, j); S.p.push(q.p); S.n.push(q.n); S.uv.push(q.uv || [0, 0]); S.extra.push(q.extra || [0, 1]); }
  const tri = (a, b, c) => { const [A, B, C] = [S.p[a], S.p[b], S.p[c]], e = B.map((x, k) => x - A[k]), g = C.map((x, k) => x - A[k]), x = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; if (Math.hypot(...x) < 1e-9) return;
    const m = [0, 1, 2].map((k) => S.n[a][k] + S.n[b][k] + S.n[c][k]); S.index.push(...(x[0] * m[0] + x[1] * m[1] + x[2] * m[2] > 0 ? [a, b, c] : [a, c, b])); };
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = o + i * (cols + 1) + j, c = a + cols + 1; tri(a, a + 1, c); tri(a + 1, c + 1, c); }
  return S;
}
export function finish(S, frame) { const k = S.extra.length ? S.extra[0].length : 2, turn = ([d, y, v]) => frame.place([d, y, v]);
  return { position: new Float32Array(S.p.flatMap(turn)), normal: new Float32Array(S.n.flatMap(turn)), uv: new Float32Array(S.uv.flat()), extra: new Float32Array(S.extra.flat()), size: k, index: new Uint32Array(S.index) }; }
export function geometryOf(a, name) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.normal, 3)); g.setAttribute('uv', new THREE.BufferAttribute(a.uv, 2)); g.setAttribute(name, new THREE.BufferAttribute(a.extra, a.size)); g.setIndex(new THREE.BufferAttribute(a.index, 1)); g.computeBoundingSphere(); return g; }

// ---- the loop as a sum: a round band across the drive. A ray meets it where it crosses the band's middle ----
const { Fn, float, vec2, vec3, vec4, attribute, uv, positionWorld, normalWorld, cameraPosition, normalize, dot, abs, sqrt, smoothstep, mix, pow, max, fract, length, select, reflect } = TSL;
const F = frameOf(), MID = (RING.r + RING.out) / 2, WIDE = RING.half + RING.lip;
export const local = (P) => { const x = P.x.sub(DRIVE.fountain.at[0]), z = P.z.sub(DRIVE.fountain.at[1]); return vec3(x.mul(F.along[0]).add(z.mul(F.along[1])), P.y.sub(RING.up), x.mul(F.across[0]).add(z.mul(F.across[1]))); };   // along, up from the loop's middle, across
const turned = (D) => vec3(D.x.mul(F.along[0]).add(D.z.mul(F.along[1])), D.y, D.x.mul(F.across[0]).add(D.z.mul(F.across[1])));
const meets = (q, e) => { const a = e.y.mul(e.y).add(e.z.mul(e.z)).max(1e-4), b = q.y.mul(e.y).add(q.z.mul(e.z)), c = q.y.mul(q.y).add(q.z.mul(q.z)).sub(MID * MID), k = b.mul(b).sub(a.mul(c)), w = sqrt(k.max(0)); return { some: k.greaterThan(0), near: b.negate().sub(w).div(a), far: w.sub(b).div(a) }; };

export const ringShade = (light, P) => { const q = local(P), e = turned(vec3(light.U.toSun)), m = meets(q, e), by = (t) => { const soft = t.max(0).mul(0.006).add(0.06); return smoothstep(soft, soft.negate(), abs(q.x.add(e.x.mul(t))).sub(WIDE)).mul(smoothstep(0.4, 1.4, t)); };
  return float(1).sub(select(m.some, max(by(m.near), by(m.far)), float(0))); };
export const ringSeen = (light, P, R) => { const q = local(P), e = turned(R), m = meets(q, e), on = (t) => smoothstep(0.15, -0.15, abs(q.x.add(e.x.mul(t))).sub(WIDE)).mul(smoothstep(0.5, 1.5, t)), a = on(m.near), t = select(a.greaterThan(0.5), m.near, m.far), hit = select(m.some, max(a, on(m.far)), float(0));
  const h = P.add(R.mul(t)), o = local(h), side = select(a.greaterThan(0.5), float(1), float(-1)), N = normalize(vec3(F.across[0], 0, F.across[1]).mul(o.z).add(vec3(0, 1, 0).mul(o.y))).mul(side), alb = mix(vec3(0.10, 0.12, 0.13), vec3(0.66, 0.65, 0.62), side.mul(0.5).add(0.5));
  return vec4(light.lit(alb, N, h, vec2(ringShade(light, h.add(N.mul(1.2))), 0.9)).add(poolLight(light, h, N).mul(alb)), hit); };

// four broad lamps under the water, two on each side of the drive, before and behind the loop: what stands over the pool is lit from below, less with height
export const poolLight = (light, P, N) => { const q = local(P), n = turned(N); let sum = float(0);
  for (const a of [-13, 13]) for (const c of [-17, 17]) { const to = vec3(a, LEVEL.water - RING.up, c).sub(q), r2 = dot(to, to); sum = sum.add(dot(n, to.div(sqrt(r2))).mul(0.8).add(0.2).max(0).mul(float(130).div(r2.add(90)))); }
  return vec3(1.0, 0.80, 0.56).mul(sum).mul(smoothstep(0.35, 1, light.U.night)).mul(0.42); };

// ---- the stone. Veins where a warped noise passes through nought: a few broad ones, thinner ones in the clouded parts, fine ones everywhere; then the joints between the
// blocks, a polish that shows the sky, and dust at the feet ----
export function marble(light) {
  const m = new THREE.MeshBasicNodeMaterial(); m.setupEnvironment = () => null; m.positionNode = roadLift();
  m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), V = P.sub(cameraPosition), d = length(V), v = V.div(d), E = attribute('aStone', 'vec2'), kind = E.x, at = uv(), is = (k) => smoothstep(0.5, 0.4, abs(kind.sub(k)));
    const white = is(KIND.white), black = is(KIND.black), road = is(KIND.road), s = mix(float(1.7), float(1), white);
    const p = P.mul(s).toVar(), warp = vec3(noise(p.mul(0.11)), noise(p.mul(0.11).add(19)), noise(p.mul(0.11).add(43))).add(vec3(noise(p.mul(0.43).add(7)), noise(p.mul(0.43).add(29)), noise(p.mul(0.43).add(61))).mul(0.42)).add(vec3(noise(p.mul(1.5).add(3)), noise(p.mul(1.5).add(31)), noise(p.mul(1.5).add(67))).mul(0.10)).toVar(), w = p.add(warp.mul(5.5)).toVar(), pixel = d.mul(0.0008);
    const vein = (f, wide, k) => { const n = noise(w.mul(f).add(k)), e = pixel.mul(f).mul(s).mul(1.2); return smoothstep(float(wide).add(e), 0, abs(n)).mul(float(wide).div(float(wide).add(e.mul(0.7)))); };
    const cloud = smoothstep(-0.10, 0.55, noise(w.mul(0.22).add(5))).toVar(), veins = vein(0.15, 0.020, 0).mul(cloud.mul(0.45).add(0.40)).add(vein(0.31, 0.030, 11).mul(cloud).mul(0.62)).add(vein(0.85, 0.055, 23).mul(cloud.mul(0.8).add(0.2)).mul(0.30)).add(cloud.mul(cloud).mul(0.20)).clamp(0, 1);
    const inMark = road.mul(smoothstep(4.88, 4.84, abs(at.y))), edgeWhite = road.sub(inMark).max(0);
    const base = mix(mix(vec3(0.60, 0.585, 0.555), vec3(0.67, 0.655, 0.625), white.add(edgeWhite).min(1)), mix(vec3(0.014, 0.014, 0.016), vec3(0.050, 0.053, 0.058), inMark), black.add(inMark).min(1)), thread = mix(vec3(0.25, 0.25, 0.26), vec3(0.36, 0.36, 0.36), black.add(inMark).min(1));
    // blocks 2.4 m long: each a little lighter or darker than the next, a dark joint between
    const block = at.x.div(2.4), id = block.floor(), into = abs(fract(block).sub(0.5)).sub(0.5).abs().mul(2.4), joint = smoothstep(float(0.012).add(pixel), 0, into).mul(float(0.014).div(float(0.014).add(pixel))), tone = fract(id.mul(0.618).add(kind.mul(0.37))).sub(0.5).mul(0.07).add(1);
    const dash = inMark.mul(smoothstep(0.17, 0.14, abs(at.y))).mul(smoothstep(0.5, 0.48, fract(at.x.div(3.2)))), line = inMark.mul(smoothstep(0.09, 0.06, abs(abs(at.y).sub(4.45))));
    const dust = smoothstep(0.7, 0, P.y).mul(is(KIND.cut)).mul(noise(P.mul(1.3)).mul(0.3).add(0.45)), alb = mix(mix(base, thread, veins.mul(mix(float(1), float(0.55), black.add(inMark).min(1)))), vec3(0.70, 0.69, 0.66), dash.add(line).min(1)).mul(tone).mul(joint.mul(-0.6).add(1)), stone = mix(alb, vec3(0.44, 0.27, 0.17), dust.mul(0.5)).toVar();
    const sh = light.shadeOf(P), sun = sh.x.mul(ringShade(light, P)).toVar(), sky = sh.y.mul(E.y).toVar();
    // what the sun on the pool and the ground sends back up, on faces that look down
    const up = vec3(0.17, 0.145, 0.12).mul(vec3(light.U.sunCol)).mul(light.U.oSun).mul(N.y.negate().mul(0.5).add(0.5)).mul(smoothstep(45, 0, P.y)).mul(sky).mul(0.36);
    const R = reflect(v, N), fres = pow(float(1).sub(dot(v.negate(), N).max(0)), float(5)).mul(0.7).add(0.035).mul(mix(float(0.35), float(1), white.add(black).add(road).min(1))).mul(float(1).sub(dust)), shine = pow(dot(R, vec3(light.U.toSun)).max(0), float(260)).mul(3).mul(sun);
    const mirror = light.skyOf(vec3(R.x, R.y.abs(), R.z)).mul(sky).mul(select(R.y.lessThan(0), float(0.45), float(1))).add(vec3(light.U.sunCol).mul(light.U.oSun).mul(shine));
    return light.fog(light.lit(stone, N, P, vec2(sun, sky)).add(stone.mul(up)).add(stone.mul(poolLight(light, P, N)).mul(E.y)).mul(float(1).sub(fres)).add(mirror.mul(fres)), P); })();
  return m;
}
