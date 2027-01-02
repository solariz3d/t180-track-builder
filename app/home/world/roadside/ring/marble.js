// app/home/world/roadside/ring/marble.js: THE MARBLE of the ring over the drive and of its pools, and the shapes that are cut from it.
//
//   RING, LEVEL            the loop's own sizes; the heights of road, water and walls. Metres
//   frameOf(at)            the drive's own frame through a point of it: { along, across, place([d, y, v]) }: d metres out from the hub, v across the drive
//   newShape(), sheet(shape, rows, cols, f, more)   a grid of points into a shape; f(i, j) -> { p: [d, y, v], n: [d, y, v], uv, extra }, faces turned to n
//   finish(shape, frame)   { position, normal, uv, extra, index }: plain arrays in the world's metres
//   KIND                   what a face is cut from: extra = [kind, how much sky it sees]. White, cut, black and the road's are the fountain's; red, gold and blue the cars'
//   marble(light, around, cast, under)   the one material for all of it. under(P): what the cars in the loop leave of the sky and the lamps to a point of its road (under.js)
//   only(seen, make)       a number worked out only where it is seen, 0 elsewhere: for the noises, of which a dot of stone or water needs up to 17
//   ringShade(light, P)    the loop's own shadow at a point, 0..1 of the sun let through: exact, from its shape, no shadow map. For the road and the ground under it too
//   ringSeen(light, P, R)  what of the loop a ray from P meets: vec4(colour, hit), for a mirror
//   poolLight(light, P, N) after dark: the lamps under the pool's water, on a face
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { DRIVE } from '../../outside/network.js';
import { roadLift } from '../../outside/landdraw.js';
import { noise } from '../../hub/noise.js';
import { keptAt, washOn } from './kept.js';

export const RING = { r: 18, out: 19.3, back: 19.8, half: 5.2, lip: 0.55, up: 14.6 };   // the road's radius, the loop's outside at its edges and at its middle, half the road's width, the kerbs' height and width, the middle's height
// the loop's edge: a round tube of stone on each side of its road. It stands `lip` over the road and reaches `out`. tube: its radius; r, d: its middle, as a radius of the loop
// and along the drive from the loop's middle; wide: half the loop's whole width
export const EDGE = (() => { const tube = (RING.out - RING.r + RING.lip) / 2, r = RING.out - tube, by = Math.sqrt(tube * tube - (r - RING.r) ** 2); return { tube, r, d: RING.half + by, wide: RING.half + by + tube }; })();
export const LEVEL = { road: 0.03, water: 0.42, wall: 0.95, low: 0.6, foot: -0.35 };
export const KIND = { white: 0, cut: 1, black: 2, road: 3, red: 4, gold: 5, blue: 6 };   // the last three are the cars' own (cars_cut.js PAINT): a red, a yellow and a blue marble
const HUE = { red: [[0.23, 0.016, 0.012], [0.58, 0.44, 0.39]], gold: [[0.53, 0.31, 0.072], [0.76, 0.63, 0.38]], blue: [[0.10, 0.33, 0.40], [0.60, 0.76, 0.80]] };   // each one's stone and its veins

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
const F = frameOf(), MID = (RING.r + RING.out) / 2, WIDE = EDGE.wide;
export const local = (P) => { const x = P.x.sub(DRIVE.fountain.at[0]), z = P.z.sub(DRIVE.fountain.at[1]); return vec3(x.mul(F.along[0]).add(z.mul(F.along[1])), P.y.sub(RING.up), x.mul(F.across[0]).add(z.mul(F.across[1]))); };   // along, up from the loop's middle, across
export const turned = (D) => vec3(D.x.mul(F.along[0]).add(D.z.mul(F.along[1])), D.y, D.x.mul(F.across[0]).add(D.z.mul(F.across[1])));
const meets = (q, e) => { const a = e.y.mul(e.y).add(e.z.mul(e.z)).max(1e-4), b = q.y.mul(e.y).add(q.z.mul(e.z)), c = q.y.mul(q.y).add(q.z.mul(q.z)).sub(MID * MID), k = b.mul(b).sub(a.mul(c)), w = sqrt(k.max(0)); return { some: k.greaterThan(0), near: b.negate().sub(w).div(a), far: w.sub(b).div(a) }; };

// a sum worked out only where `seen` holds, and 0 elsewhere. Whatever `make` shares with the rest of a material must be a toVar() made before it: what is first worked out in a
// branch is not there after it. No picture is read in one without a level of its own
export const only = (seen, make) => { const v = float(0).toVar(); TSL.If(seen, () => { v.assign(make()); }); return v; };

export const ringShade = (light, P) => { const q = local(P), e = turned(vec3(light.U.toSun)), m = meets(q, e), by = (t) => { const soft = t.max(0).mul(0.006).add(0.06); return smoothstep(soft, soft.negate(), abs(q.x.add(e.x.mul(t))).sub(WIDE)).mul(smoothstep(0.4, 1.4, t)); };
  return float(1).sub(select(m.some, max(by(m.near), by(m.far)), float(0))); };
export const ringSeen = (light, P, R) => { const q = local(P), e = turned(R), m = meets(q, e), on = (t) => smoothstep(0.15, -0.15, abs(q.x.add(e.x.mul(t))).sub(WIDE)).mul(smoothstep(0.5, 1.5, t)), a = on(m.near), t = select(a.greaterThan(0.5), m.near, m.far), hit = select(m.some, max(a, on(m.far)), float(0));
  const h = P.add(R.mul(t)), o = local(h), side = select(a.greaterThan(0.5), float(1), float(-1)), N = normalize(vec3(F.across[0], 0, F.across[1]).mul(o.z).add(vec3(0, 1, 0).mul(o.y))).mul(side), alb = mix(vec3(0.10, 0.12, 0.13), vec3(0.66, 0.65, 0.62), side.mul(0.5).add(0.5));
  return vec4(light.lit(alb, N, h, vec2(ringShade(light, h.add(N.mul(1.2))), 0.9)).add(poolLight(light, h, N).mul(alb)), hit); };

// four warm lamps under the water, two on each side of the drive, before and behind the loop. They wash up it: its feet are brightest, and its top has a third of that. So by night
// the loop is the brightest thing on the drive, and nothing but its own stone is lit by them
export const poolLight = (light, P, N) => { const q = local(P), n = turned(N); let sum = float(0);
  for (const a of [-13, 13]) for (const c of [-17, 17]) { const to = vec3(a, LEVEL.water - RING.up, c).sub(q), r2 = dot(to, to), far = float(520).div(r2.add(520)); sum = sum.add(dot(n, to.div(sqrt(r2))).mul(0.7).add(0.3).max(0).mul(far.mul(far))); }
  return vec3(1.0, 0.84, 0.63).mul(sum).mul(smoothstep(0.35, 1, light.U.night)).mul(1.12); };

// ---- what reaches a place on the Ring that is not the sun's own light. Under it lie tar and dark water, not sand, so little comes back up and it has hardly a colour: the loop's top is dark
// underneath and its feet are light. roomy: what the loop itself leaves of all that round it to a place inside it; how near things meet is in the mesh (meet.js)
export const roomy = (P) => { const q = local(P).toVar(), r = length(q.yz); return float(1).sub(smoothstep(18.7, 17.9, r).mul(smoothstep(WIDE + 0.3, WIDE - 0.4, abs(q.x))).mul(smoothstep(0.3, 1.2, P.y)).mul(0.38)); };
const TAR = [0.115, 0.115, 0.118], SAND = [0.34, 0.255, 0.20];
export const around0 = (light, P, N, sh, open) => { const U = light.U, sky = vec3(U.oAmb), sun = vec3(U.sunCol).mul(U.oSun).mul(vec3(U.toSun).y.max(0)), q = local(P), far = smoothstep(17, 21, length(q.yz)).max(smoothstep(WIDE - 1, WIDE + 0.5, abs(q.x))).mul(0.45);
  const floor = mix(vec3(...TAR), vec3(...SAND), far).mul(sun.mul(sh.x.mul(0.35).add(0.65)).add(sky)); return mix(floor, sky, N.y.mul(0.5).add(0.5)).mul(sh.y).mul(open); };

// white stone in full sun and in shade are further apart than a screen can show: the bright end is drawn in and the dark end let out, as film does it, so neither is a blank
export const eased = (c, gain = 1.75) => c.mul(float(gain).div(dot(c, vec3(0.30, 0.59, 0.11)).mul(0.9).add(1)));

// ---- the stone: white, clean and polished. Veins where a warped noise passes through nought: a few a finger wide, thinner ones in the clouded parts, fine ones everywhere,
// and under them a broad soft figure; then the joints between the blocks and a polish that shows the sky. No dust: it is kept ----
// what the sun's cream and the sand's pink take from white stone is given back, by day; at sunset it still goes gold, and by night the moon leaves it grey, not blue
export const FAIR = [0.93, 1.01, 1.115];
export function marble(light, around = (l, P, R, sky) => sky, cast = () => float(1), under = () => float(1)) {
  const m = new THREE.MeshBasicNodeMaterial(); m.setupEnvironment = () => null; m.positionNode = roadLift();
  m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), V = P.sub(cameraPosition), d = length(V).toVar(), v = V.div(d), E = attribute('aStone', 'vec2'), kind = E.x, at = uv(), is = (k) => smoothstep(0.5, 0.4, abs(kind.sub(k)));
    const white = is(KIND.white), black = is(KIND.black), road = is(KIND.road).toVar(), s = mix(float(1.7), float(1), white).toVar();
    // what is a few dots wide goes with the distance: first the finest veins, then the small bends in the others, then the fine ones. The loop's road has none of it: it lies under its water
    const dry = road.oneMinus(), hairs = smoothstep(60, 35, d).mul(dry).toVar(), bends = smoothstep(95, 55, d).mul(dry).toVar(), fines = smoothstep(135, 95, d).mul(dry).toVar();
    const hues = Object.entries(HUE).map(([k, c]) => [is(KIND[k]), c]), hue = hues.reduce((sum, [on]) => sum.add(on), float(0)).min(1).toVar(), hued = (i) => hues.reduce((sum, [on, c]) => sum.add(vec3(...c[i]).mul(on)), vec3(0));
    const p = P.mul(s).toVar(), warp = vec3(noise(p.mul(0.11)), noise(p.mul(0.11).add(19)), noise(p.mul(0.11).add(43))).add(vec3(noise(p.mul(0.43).add(7)), noise(p.mul(0.43).add(29)), noise(p.mul(0.43).add(61))).mul(0.42)).toVar(); TSL.If(bends.greaterThan(0), () => { warp.addAssign(vec3(noise(p.mul(1.5).add(3)), noise(p.mul(1.5).add(31)), noise(p.mul(1.5).add(67))).mul(bends.mul(0.10))); });
    const w = p.add(warp.mul(5.5)).toVar(), pixel = d.mul(0.0008).toVar();
    const vein = (f, wide, k) => { const n = noise(w.mul(f).add(k)), e = pixel.mul(f).mul(s).mul(1.2); return smoothstep(float(wide).add(e), 0, abs(n)).mul(float(wide).div(float(wide).add(e.mul(0.7)))); };
    // a broad soft figure some metres across, which still shows from across the river; in it and beside it veins a finger wide and finer, none with a hard edge
    const cloud = smoothstep(-0.10, 0.55, noise(w.mul(0.22).add(5))).toVar(), figure = smoothstep(0.34, 0, abs(noise(w.mul(0.06).add(31)))).mul(0.36).add(cloud.mul(cloud).mul(0.14)).add(vein(0.11, 0.05, 53).mul(0.80)).add(vein(0.21, 0.06, 71).mul(cloud.mul(0.5).add(0.25)).mul(0.60));   // the last two: bands a hand or two wide, soft, the ones seen from the drive and from the air
    // the finer ones are faint and wide for their length: drawn narrow and dark they read as cracks in the stone
    const veins = vein(0.17, 0.03, 0).mul(cloud.mul(0.30).add(0.22)).add(only(cloud.mul(dry).greaterThan(0), () => vein(0.42, 0.035, 11).mul(cloud).mul(0.32))).add(only(fines.greaterThan(0), () => vein(1.1, 0.045, 23).mul(cloud.mul(0.7).add(0.3)).mul(fines).mul(0.22))).add(only(hairs.greaterThan(0), () => vein(2.9, 0.06, 37).mul(hairs).mul(0.10))).add(figure).clamp(0, 1);
        const base = mix(mix(mix(vec3(0.77, 0.77, 0.765), vec3(0.82, 0.82, 0.82), white.add(road).min(1)), vec3(0.014, 0.014, 0.016), black), hued(0), hue), thread = mix(mix(vec3(0.33, 0.345, 0.37), vec3(0.36, 0.36, 0.36), black), hued(1), hue);
    // blocks 2.4 m long: each a little lighter or darker than the next, a dark joint between
    const block = at.x.div(2.4), id = block.floor(), into = abs(fract(block).sub(0.5)).sub(0.5).abs().mul(2.4), joint = smoothstep(float(0.012).add(pixel), 0, into).mul(float(0.014).div(float(0.014).add(pixel))), tone = fract(id.mul(0.618).add(kind.mul(0.37))).sub(0.5).mul(0.07).add(1);
    const stone = mix(base, thread, veins.mul(veins.mul(0.5).add(0.5)).mul(mix(float(0.74), float(0.55), black.add(hue).min(1)))).mul(tone).mul(joint.mul(-0.4).add(1)).toVar();
    const nightK = smoothstep(0.35, 1, light.U.night).toVar(), sh = light.shadeOf(P), open = roomy(P).toVar(), sun = sh.x.mul(ringShade(light, P)).mul(cast(P, N)).toVar(), beneath = float(1).toVar(); TSL.If(road.greaterThan(0), () => { beneath.assign(under(P)); }); const sky = sh.y.mul(E.y).mul(beneath).toVar();
    // what the sun on the pool and the ground sends back up, on faces that look down
    // (a little of it only: with all of it the white stone was the sand's pink wherever the sun did not reach it)
    const up = vec3(0.15, 0.145, 0.14).mul(vec3(light.U.sunCol)).mul(light.U.oSun).mul(N.y.negate().mul(0.5).add(0.5)).mul(smoothstep(45, 0, P.y)).mul(sky).mul(0.16);
    // polished: the sky shows in it at every angle and most at a glancing one, so the stone reads white in its own shade too; the sun in it as a small bright point and a broad soft one
    const R = reflect(v, N), toSun = dot(R, vec3(light.U.toSun)).max(0), fres = pow(float(1).sub(dot(v.negate(), N).max(0)), float(5)).mul(0.80).add(0.06), shine = pow(toSun, float(700)).mul(26).add(pow(toSun, float(90)).mul(1.1)).add(pow(toSun, float(14)).mul(0.10)).mul(sun).mul(nightK),
      // by day the sun's own line on the polish, along every round edge that turns to it: narrow and bright in a wide soft one
      gloss = vec3(light.U.sunCol).mul(light.U.oSun).mul(pow(toSun, float(420)).mul(1.6).add(pow(toSun, float(48)).mul(0.42)).add(pow(toSun, float(9)).mul(0.05))).mul(sun).mul(nightK.oneMinus());
    // over the horizon the sky and the canyon's rock stand in it, under it the ground, darker: the line between the two runs along every round edge
    const over = light.skyOf(vec3(R.x, R.y.abs(), R.z)).toVar(), mirror = mix(vec3(dot(over, vec3(0.30, 0.59, 0.11))).mul(0.34), around(light, P, R, over), smoothstep(-0.02, 0.02, R.y)).mul(sky).mul(open).add(vec3(light.U.sunCol).mul(light.U.oSun).mul(shine));
    // the sand's light on a face that looks to it is near to white, and polished stone keeps more of it: with the sand's own colour the clean stone looked brown underneath
    const by = light.lit(vec3(1), vec3(N.x, N.y.max(N.y.mul(0.3)), N.z), P, vec2(sun, sky)).toVar(), pale = max(smoothstep(1, -0.1, N.y).mul(0.95).mul(sun.mul(-0.5).add(1)), nightK.mul(0.72)), inSun = sun.mul(dot(N, vec3(light.U.toSun)).max(0).mul(3).min(1)), fair = mix(by, vec3(0.98, 1.0, 1.03).mul(dot(by, vec3(0.30, 0.59, 0.11))).mul(N.y.negate().max(0).mul(0.30).add(1.25)), pale).mul(mix(mix(vec3(0.98, 1.10, 1.27), vec3(...FAIR).mul(1.16), inSun), vec3(1), nightK)),
      // by day: the sun where it falls, and in the shade the sky and what little comes up from the tar and the water
      lone = eased(vec3(light.U.sunCol).mul(light.U.oSun).mul(dot(N, vec3(light.U.toSun)).max(0)).mul(sun).mul(mix(vec3(1), vec3(...FAIR), 0.40)).add(around0(light, P, N, vec2(sh.x, sky), open).mul(vec3(1.02, 1.0, 0.98))));
    // after dark the drive's low lamps wash the walls beside them, a pool of light to each pair
    const kept = keptAt(P), wash = washOn(kept, P.y, turned(N)).mul(nightK);
    // the lamps show in the polish too (the 0.016), so that the black stone of a car is read by night
    return light.fog(stone.mul(mix(lone, fair.add(up), nightK)).add(stone.add(0.016).mul(poolLight(light, P, N).add(wash)).mul(E.y.mul(0.5).add(0.5)).mul(beneath)).mul(float(1).sub(fres)).add(mirror.mul(fres)).add(gloss), P); })();
  return m;
}
