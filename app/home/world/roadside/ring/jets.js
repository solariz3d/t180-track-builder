// app/home/world/roadside/ring/jets.js: THE JETS: every drop of a pool in one draw. A drop is a small piece of a thrown path, and the clock says where on it it is, so nothing
// is moved from the script and nothing is kept.
//
//   jetsOf(which, foot, back)   back: the angle the bridge at the hub's back lies on (areas/protos), where no jet stands in it. The jets of 'ring', 'long' or 'foot': [{ from: [d, y, v], go: [d, y, v] m/s, drops, wild, size }]
//   dropsOf(jets, frame)     { from, go, drop, count, sphere }: one entry a drop, in the world's metres. drop = [phase, size m, what, half its length in s]; what: 0 a drop, 1 a piece of the unbroken rope, 2 mist, 3 froth on the pool
//   along(jet, t)            where water thrown so is after t seconds, for a check
//   jetLook(light)           the material; drawJets(drops, material) the mesh
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { noise } from '../../hub/noise.js';
import { dotAt, DOTS } from '../../kit/thin.js';
import { RING, LEVEL, frameOf, eased, only } from './marble.js';
import { PLAN, G, arcsAlong, longCells } from './pools.js';
import { BRIDGE } from '../../areas/protos/plan.js';
import { fallPlan, lands } from '../../areas/aqueduct/fall.js';

export const GONE = 350;   // m from the eye: past this no drop is drawn
const Y = LEVEL.water + 0.02, ROPE = 16;   // pieces in the unbroken part
export const along = (j, t) => [j.from[0] + j.go[0] * t, j.from[1] + j.go[1] * t - G / 2 * t * t, j.from[2] + j.go[2] * t];

export function jetsOf(which, foot = PLAN.foot, back = null) {
  const { at, arcs, long } = PLAN, list = [];
  if (which === 'ring') for (const s of [-1, 1]) {
    for (const d of arcsAlong()) list.push({ from: [at + d, Y, s * arcs.from], go: [0, arcs.up, -s * arcs.in], drops: 262, wild: 0.36, size: 0.21, cord: 0.24, mist: 1 });
    const inner = Math.sqrt(RING.r ** 2 - (RING.up - LEVEL.water) ** 2) - 0.35;   // what is thrown up where the loop's water strikes the pool: higher and lower by turns, through the swell and over it, with a little mist: seen along the row it adds up
    for (let k = 0; k < 12; k++) list.push({ from: [at - RING.half + 0.5 + k * (2 * RING.half - 1) / 11, Y, s * inner], go: [0, 3.4 + 1.5 * Math.abs(Math.sin(k * 2.7 + s)), -s * 0.9], drops: 31, wild: 0.85, size: 0.085, rope: 0, mist: 2 });
  }
  if (which === 'long') { const m = (long.v0 + long.v1) / 2; for (const s of [-1, 1]) for (const c of longCells()) { for (const e of [-1, 1]) list.push({ from: [c.d, Y, s * m + e * 3], go: [0, 6.4, -e * 1.5], drops: 150, wild: 0.21, size: 0.155, cord: 0.22, mist: 1 }); if (c.tall) list.push({ from: [c.d, Y, s * m], go: [0, 11, 0], drops: 370, wild: 0.28, size: 0.17, cord: 0.24, mist: 3 }); } }
  if (which === 'foot') { const w = (2 * Math.PI - 2 * foot.gap) / foot.n, m = (foot.r0 + foot.r1) / 2, fall = fallPlan(foot), F = frameOf(), out = ([x, z]) => [x * F.along[0] + z * F.along[1], x * F.across[0] + z * F.across[1]];
    for (let i = 0; i < foot.n; i++) { const a = foot.gap + (i + 0.5) * w; { const [x, , z] = F.place([m * Math.cos(a), 0, m * Math.sin(a)]); if (Math.abs(fall.side(x, z)[0]) < fall.pool.w / 2 + 1.2) continue; if (back !== null && x * Math.cos(back) + z * Math.sin(back) > 0 && Math.abs(z * Math.cos(back) - x * Math.sin(back)) < BRIDGE.half + BRIDGE.side + 1.2) continue; } // by turns: one straight up, as high as the hub's first deck, and three low arcs side by side that spring from the outer edge toward the building
      if (i % 4 === 1) list.push({ from: [m * Math.cos(a), Y, m * Math.sin(a)], go: [0, 11.6, 0], drops: 300, wild: 0.27, size: 0.16, cord: 0.24, mist: 2 });
      else { const r = foot.r1 - 0.7, up = 6.2, over = 3.3 / (2 * up / G); list.push({ from: [r * Math.cos(a), Y, r * Math.sin(a)], go: [-over * Math.cos(a), up, -over * Math.sin(a)], drops: 120, wild: 0.2, size: 0.125, cord: 0.18, mist: 1 }); } }
    // where the aqueduct's water breaks: at every ledge, and a taller row where it strikes this pool
    { const o = out(fall.own(0, 0)), f = out(fall.own(0, 1)).map((v, k) => v - o[k]); fall.tiers.forEach((t, k) => { const next = fall.tiers[k + 1], wide = t.w - 1, n = Math.round(wide / (next ? 1.3 : 1.0)), z = t.z + lands(t.drop) + 0.1; for (let i = 0; i < n; i++) { const [d, v] = out(fall.own(((i + 0.5) / n - 0.5) * wide, z)); list.push({ from: [d, (next ? next.y : LEVEL.water) + 0.05, v], go: [f[0] * 0.7, next ? 2.3 : 3.3, f[1] * 0.7], drops: next ? 26 : 60, wild: 0.6, size: 0.10, rope: 0, mist: next ? 2 : 4 }); } }); } }
  return list;
}

export function dropsOf(jets, frame = frameOf()) {
  let seed = 7; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }, bell = () => rnd() + rnd() + rnd() - 1.5;   // never past 1.5, so how far a drop can stray is known
  const from = [], go = [], drop = [], turn = (v) => frame.place(v); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const j of jets) { const T = 2 * j.go[1] / G, put = (g, d) => { from.push(...turn(j.from)); go.push(...turn(g)); drop.push(...d); }, rope = j.rope ?? ROPE, lumps = Array.from({ length: Math.max(6, Math.round(j.drops / 9)) }, () => [rnd(), bell(), bell(), bell(), rnd() * rnd()]);   // past its top a rope tears into lumps: the drops of one are thrown nearly alike and keep together
    for (let k = 0; k < rope; k++) put(j.go, [k / rope, j.cord ?? j.size, 1, T / rope]);
    // where a rope leaves the pool and where its water strikes it there is broken water: froth, and small drops thrown up. They come out of the jet's own count
    const flung = rope ? Math.round(j.drops * 0.13) : 0, level = Math.hypot(j.go[0], j.go[2]) < 0.05, ends = rope ? (level ? [0] : [0, T]) : [], own = j.drops - flung - ends.length;
    for (const t of ends) { const [d, , v] = along(j, t), n = Math.round(flung / ends.length * (level ? 1 : t ? 1.4 : 0.6)), at = [d, j.from[1], v], broad = j.cord ?? j.size * 2;
      const lay = (g, q) => { from.push(...turn(at)); go.push(...turn(g)); drop.push(...q); }; lay([0, 1, 0], [rnd(), broad * (t || level ? 7 : 3.6), 3, 0]);
      for (let k = 0; k < n; k++) { const a = 2 * Math.PI * rnd(), o = 0.25 + 0.75 * rnd(); lay([Math.cos(a) * o, (t || level ? 2.6 : 1.7) * (0.55 + 0.45 * rnd()), Math.sin(a) * o], [rnd(), j.size * (0.3 + 0.4 * rnd()), 0, 0.0015]); } }
    for (let k = 0; k < own; k++) { const w = j.wild, [at, a, b, c, low] = lumps[k % lumps.length], one = (x) => x * 0.5 + bell() * 0.5; put([j.go[0] + one(a) * w, j.go[1] * (1 - 0.10 * low) + one(b) * w * 0.35, j.go[2] + one(c) * w], [(at + 0.07 * rnd()) % 1, j.size * (0.4 + 1.5 * rnd() ** 3), 0, 0.005 + 0.007 * rnd()]); }
    for (let k = 0; k < (j.mist || 0); k++) put([j.go[0] + bell() * 0.3, j.go[1] * 0.97, j.go[2] + bell() * 0.3], [rnd(), j.go[1] * 0.10, 2, 0]);
    for (const t of [0, T / 2, T]) { const p = turn(along(j, t)); lo = lo.map((x, k) => Math.min(x, p[k])); hi = hi.map((x, k) => Math.max(x, p[k])); } }
  return { from: new Float32Array(from), go: new Float32Array(go), drop: new Float32Array(drop), count: drop.length / 4, sphere: { center: lo.map((x, k) => (x + hi[k]) / 2), radius: Math.hypot(...hi.map((x, k) => x - lo[k])) / 2 + 1.5 } };
}

export function jetLook(light) {
  const { Fn, float, vec3, vec4, attribute, positionGeometry, positionWorld, cameraPosition, normalize, cross, length, dot, abs, max, pow, fract, smoothstep, mix, select, time, varying } = TSL, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }); m.setupEnvironment = () => null;   // one pass: three draws a see-through thing with two sides twice, its back first, and a drop has no back
  const from = attribute('aFrom', 'vec3'), go = attribute('aGo', 'vec3'), D = attribute('aDrop', 'vec4'), c = positionGeometry, T = go.y.mul(2 / G), rope = abs(D.z.sub(1)).lessThan(0.5), mist = D.z.greaterThan(1.5), froth = D.z.greaterThan(2.5), off = smoothstep(2.5, 11, length(from.sub(cameraPosition))), small = mix(float(0.75), float(1), off), short = mix(float(0.25), float(1), off);   // off: 0 at arm's length, 1 from where a drop is a dot. Close by a drop is smaller, its streak short, and it is as long as it is wide, so it is round
  const dark = smoothstep(0.35, 1, light.U.night);
  const now = select(froth, float(0), select(rope, D.x.mul(T).add(c.y.mul(D.w)), fract(time.div(T).add(D.x)).mul(T).add(c.y.sub(0.5).mul(2).mul(D.w).mul(short).mul(mix(float(2.4), float(1), dark))))).clamp(0, T), u = now.div(T);
  // after dark the rope is finer: lit from below by its lamps alone. A drop is fine at any hour, and by day drawn out along its fall: as wide as they are thrown they were white lumps
  // Water finer than two points of the picture is drawn two wide and as much paler (K.w): finer, a drop was a white line in one picture and gone in the next
  const p = from.add(go.mul(now)).sub(vec3(0, now.mul(now).mul(G / 2), 0)), V = p.sub(cameraPosition), d = length(V), pixel = dotAt(d).mul(DOTS), wide = select(froth, D.y, select(mist, D.y.mul(u.mul(1.6).add(0.5)), D.y.mul(select(rope, u.mul(u).mul(mix(float(4.5), float(7.3), dark)).add(mix(float(0.9), float(0.66), dark)), small.mul(mix(mix(float(0.30), float(0.42), smoothstep(12, 45, d)), mix(float(0.32), float(0.50), smoothstep(12, 45, d)), dark)))))), w = max(wide, pixel);
  const way = select(mist, vec3(0, 1, 0), go.sub(vec3(0, now.mul(G), 0))), side = normalize(cross(way, V).add(cross(vec3(0, 1, 0), V).mul(select(rope.or(mist), float(0), float(0.12)))).add(vec3(1e-5, 0, 0)));
  m.positionNode = p.add(side.mul(c.x.mul(w))).add(vec3(0, 1, 0).mul(select(froth, c.y.mul(w).mul(0.27).sub(0.07), select(mist, c.y.sub(0.5).mul(w), float(0))))).add(select(rope.or(mist), vec3(0), normalize(way.add(vec3(1e-4, 1e-3, 0))).mul(c.y.sub(0.5)).mul(w).mul(float(1).sub(off.mul(dark)))));
  const K = varying(vec4(c.x.mul(2), c.y.mul(2).sub(1), u, wide.div(w))), J = varying(vec4(D.z, off, now, smoothstep(GONE, GONE * 0.7, d).mul(select(rope.and(length(go.xz).lessThan(0.05)), smoothstep(0.37, 0.17, u), float(1)))));   // a jet thrown straight up comes down through itself: its rope thins out from six tenths of its height, and only drops reach the top
  const Sd = varying(side), Up = varying(normalize(way.add(vec3(1e-4, 1e-3, 0)))), seed = varying(D.x);
  // The loop's own shadow is not laid on its spray: it is a strip a stride wide there, the light goes round inside the water from drop to drop, and drawn it was a dark patch cut out of the arc
  m.colorNode = Fn(() => { const P = positionWorld, v = normalize(P.sub(cameraPosition)), sh = light.shadeOf(P), sun = sh.x, S = vec3(light.U.toSun), through = pow(dot(v, S).max(0), float(6)).mul(1.6).add(0.75);   // brighter with the sun behind it
    // Near the eye a rope is a bundle of threads: clear water between them, white where air is in it and more of that the further it has come, its edge torn. They run with the water. From afar it is one white line, as it was
    const roped = abs(J.x.sub(1)).lessThan(0.5), froth = J.x.greaterThan(2.5), close = smoothstep(95, 40, length(P.sub(cameraPosition))).toVar(), ran = J.z.sub(time).toVar(), spread = K.z.mul(1.6).add(1).toVar(), here = roped.and(close.greaterThan(0)).toVar();
    const long = only(here, () => noise(vec3(K.x.mul(3.4).mul(spread), ran.mul(5.5), 5))).toVar(), fine = only(here, () => noise(vec3(K.x.mul(9).mul(spread), ran.mul(17), 9))).toVar(), lump = only(here, () => noise(vec3(K.x.mul(1.3), ran.mul(24), 21))).toVar();
    const nightK = smoothstep(0.35, 1, light.U.night), flat = light.lit(vec3(0.70, 0.75, 0.77), normalize(S.add(vec3(0, 0.6, 0))), P, TSL.vec2(sun.mul(through), sh.y)),
      // by day each drop is a round thing and a rope a round cord: a bright side to the sun, a grey one away from it, the sky at its rim and the sun in it as a point
      bx = K.x.clamp(-1, 1), by = select(abs(J.x.sub(1)).lessThan(0.5), float(0), K.y.clamp(-1, 1)), n0 = normalize(normalize(Sd).mul(bx).add(normalize(Up).mul(by)).sub(v.mul(float(1.02).sub(bx.mul(bx)).sub(by.mul(by)).max(0.02).sqrt()))), n = normalize(n0.add(normalize(Sd).mul(long.mul(0.7).add(fine.mul(0.5))).add(normalize(Up).mul(lump.mul(0.55))).mul(close))), R = TSL.reflect(v, n), white = (c) => vec3(0.94, 1.0, 1.07).mul(dot(c, vec3(0.30, 0.59, 0.11))),
      shade = white(light.lit(vec3(0.44), vec3(n.x, n.y.mul(0.5).add(0.5), n.z), P, TSL.vec2(0, sh.y))), lit = vec3(light.U.sunCol).mul(light.U.oSun).mul(sun).mul(dot(n, S).max(0).mul(1.05).add(pow(dot(v, S).max(0), float(6)).mul(0.5)).add(0.05)), rim = pow(float(1).sub(dot(v.negate(), n).max(0)), float(3)).mul(0.45), round = eased(mix(shade.add(lit), light.skyOf(vec3(R.x, R.y.abs(), R.z)).mul(sh.y), rim), 1.55).add(vec3(light.U.sunCol).mul(light.U.oSun).mul(sun).mul(pow(dot(R, S).max(0), float(60)).mul(0.6))),
      day = mix(round, flat, max(nightK, smoothstep(1.4, 1.6, J.x))), night = vec3(1.0, 0.82, 0.58).mul(smoothstep(0.35, 1, light.U.night)).mul(float(1.5).div(P.y.max(0).mul(0.45).add(1)));
    const airy = smoothstep(-0.30, 0.50, long.mul(0.75).add(fine.mul(0.55)).add(K.z.mul(1.1)).sub(0.16)).toVar(), glint = vec3(light.U.sunCol).mul(light.U.oSun).mul(sun).mul(pow(dot(R, S).max(0), float(24))).mul(close).mul(nightK.oneMinus());
    const x = abs(K.x).toVar(), y = abs(K.y), isRope = smoothstep(0.5, 0.4, abs(J.x.sub(1))), isMist = smoothstep(1.4, 1.6, J.x), body = smoothstep(1, mix(float(0.72), float(0.35), smoothstep(0.35, 1, light.U.night)), x), torn = noise(vec3(K.x.mul(K.z.mul(3).add(1)), J.z.sub(time).mul(11), 3)).mul(0.5).add(0.5);
    const drop = pow(float(1).sub(x.mul(x).add(y.mul(y)).mul(TSL.sin(K.x.mul(3.1).add(seed.mul(61))).mul(TSL.sin(K.y.mul(3.7).add(seed.mul(97)))).mul(nightK.oneMinus().mul(0.45)).add(mix(float(1.25), float(1), nightK)))).max(0), mix(mix(float(0.8), float(0.6), J.y), mix(float(2.2), float(0.7), J.y), nightK)).mul(mix(float(0.95), float(0.85), nightK)), thread = body.mul(smoothstep(K.z.mul(0.62), K.z.mul(0.62).add(0.42), torn.add(0.12))).mul(mix(mix(float(1), float(0.12), smoothstep(0.55, 0.92, K.z)), mix(float(0.85), float(0.30), smoothstep(0.1, 0.75, K.z)), nightK)), cloud = pow(float(1).sub(K.x.mul(K.x).add(K.y.mul(K.y))).max(0), float(2)).mul(0.07).mul(smoothstep(0, 0.4, K.z));
    // close by a streak of falling water is a string of beads
    const handy = smoothstep(48, 18, length(P.sub(cameraPosition))).mul(nightK.mul(0.65).oneMinus()).toVar(), bead = mix(float(1), smoothstep(-0.30, 0.30, only(handy.greaterThan(0).and(J.x.lessThan(0.5)), () => noise(vec3(K.x.mul(1.5).add(seed.mul(40)), K.y.mul(4.2), seed.mul(77))))), handy);
    // the bundle: thick where it is white, thin where it is clear, a bright rim; it wells up out of the water without a line
    const rag = smoothstep(1.0, 0.55, x.add(lump.mul(0.22)).add(fine.mul(0.20))), strands = rag.mul(mix(x.mul(x).mul(0.34).add(0.24), float(0.92), airy)).mul(smoothstep(0.0, mix(float(0.30), float(1.1), smoothstep(0.7, 0.95, K.z)), P.y.sub(Y).add(long.mul(0.12)).add(mix(float(0.06), float(-0.05), smoothstep(0.7, 0.95, K.z))))), threadK = mix(thread, strands.mul(mix(float(1), thread.div(body.max(0.05)).min(1), smoothstep(0.25, 0.6, K.z))), close);
    const boil = only(froth, () => { const y1 = K.y.mul(0.5).add(0.5), h = noise(vec3(K.x.mul(2.3), time.mul(2.2), seed.mul(50))).mul(0.34).add(noise(vec3(K.x.mul(5), time.mul(4.0), seed.mul(90))).mul(0.12)).add(0.62).mul(x.mul(x).oneMinus()), speck = noise(vec3(K.x.mul(15), y1.mul(7).sub(time.mul(4)), seed.mul(70))).mul(0.5).add(0.5); return smoothstep(h.max(0.02), h.max(0.02).mul(0.1), y1).mul(smoothstep(1.0, 0.86, x)).mul(smoothstep(0.0, 0.34, y1.add(speck.mul(0.16)).sub(x.mul(x).mul(0.10)))).mul(speck.mul(0.9).add(0.12)).mul(0.80).mul(close); });
    const a = mix(mix(drop.mul(mix(float(1), fract(seed.mul(37)).mul(0.50).add(0.50), close.mul(nightK.oneMinus()))).mul(bead).mul(smoothstep(0.08, 0.30, K.z)), threadK, isRope), select(froth, boil, cloud), isMist).mul(K.w.mul(0.75).add(0.25).min(1)).mul(K.w.min(1).sqrt()).mul(J.w);
    const paint = select(roped, mix(day, white(day).mul(mix(float(0.78), float(1.25), airy)), close.mul(nightK.mul(0.6).oneMinus())), mix(day, white(day).mul(seed.mul(0.6).add(0.75)), close.mul(nightK.oneMinus()).mul(0.7))).add(select(roped, glint.mul(1.4), vec3(0)));
    return vec4(light.fog(paint.add(night.mul(0.42)), P), a); })();
  return m;
}

export function drawJets(D, mat) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [n, a, k] of [['aFrom', D.from, 3], ['aGo', D.go, 3], ['aDrop', D.drop, 4]]) g.setAttribute(n, new THREE.InstancedBufferAttribute(a, k)); g.instanceCount = D.count;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...D.sphere.center), D.sphere.radius); const o = new THREE.Mesh(g, mat); o.renderOrder = 3; return o;
}
