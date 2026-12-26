// app/home/world/areas/cliffs/pool.js: THE WATER BEFORE THE HOMES. A channel from the farms comes along the ledge and fills two long pools, sunk so that the water lies
// level with the ground: the wind crosses them before it reaches the rooms, and what runs over the low front edge is caught in a channel and goes to the
// planted bed at the end. Dark stone round it, flags to walk on, steps down at the back, slabs to cross by.
//
//   POOLS, Z, CROSS                      where it lies, own metres
//   poolParts(THREE)                     -> { stone, water, clear(x, z) }: two geometries, own frame, and what the floor must stay under
//   poolLooks({ ctx, kit, mouth, M, S }) -> { stone, water }: materials
import { bump } from './earth.js';
export const POOLS = [[-74, -53], [-39.5, -12]], Z = { back: 6, lip: 15.4, fall: 15.72, gutter: 16.35, out: 18 }, Y = { water: 0.15, gutter: 0.055, kerb: 0.2, flags: 0.09 }, CROSS = [[-27.5, 1.7], [-64, 1.7]];
const KERB = 0.45;

export function poolParts(THREE) {
  const box = (x0, x1, y1, z0, z1, kind) => { const g = new THREE.BoxGeometry(x1 - x0, y1 + 0.3, z1 - z0, Math.max(1, Math.round((x1 - x0) / 2)), 1, Math.max(1, Math.round((z1 - z0) / 2))).translate((x0 + x1) / 2, (y1 - 0.3) / 2, (z0 + z1) / 2); return [g, kind]; };
  const flat = (x0, x1, y, z0, z1) => new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), stone = [], water = [];
  for (const [a, b] of POOLS) {
    stone.push(box(a - KERB, b + KERB, Y.kerb, Z.back - KERB, Z.back, 0), box(a - KERB, a, Y.kerb, Z.back, Z.gutter + 0.35, 0), box(b, b + KERB, Y.kerb, Z.back, Z.gutter + 0.35, 0));   // the kerb
    stone.push(box(a, b, Y.water - 0.012, Z.lip, Z.fall, 1), box(a, b, Y.flags + 0.02, Z.gutter, Z.gutter + 0.35, 0));   // the edge the water runs over, and the far side of its channel
    stone.push(box(a - 2.2, b + 2.2, Y.flags, 4.1, Z.back - KERB, 2), box(b + KERB, b + 2.2, Y.flags, Z.back - KERB, Z.out, 2), box(a - 2.2, a - KERB, Y.flags, Z.back - KERB, Z.out, 2), box(a - KERB, b + KERB, Y.flags, Z.gutter + 0.35, Z.out, 2));   // flags
    for (const [x, w] of CROSS) if (x > a && x < b) for (let z = Z.back + 0.3; z < Z.lip - 0.5; z += 1.52) stone.push(box(x - w / 2, x + w / 2, Y.kerb + 0.015, z, z + 1.12, 0));   // slabs to cross by
    water.push(flat(a, b, Y.water, Z.back, Z.fall + 0.01), flat(a, b, Y.gutter, Z.fall, Z.gutter), new THREE.PlaneGeometry(b - a, Y.water - Y.gutter).translate((a + b) / 2, (Y.water + Y.gutter) / 2, Z.fall + 0.012));
  }
  // the channel that brings it, between the pools and in from the west
  for (const [a, b] of [[-82, POOLS[0][0]], [POOLS[0][1], POOLS[1][0]]]) { stone.push(box(a, b, Y.kerb, 6.6, 6.85, 0), box(a, b, Y.kerb, 7.5, 7.75, 0)); water.push(flat(a, b, Y.water, 6.85, 7.5)); }
  const inside = (x, z) => POOLS.some(([a, b]) => x > a - 2 && x < b + 2 && z > 4.4 && z < Z.out - 0.2);
  return { stone, water, inside };
}

// sand the wind has banked over the rim of the flags: its height at a point, or null where there is none; and the sheet of it
export function bankAt(noise3, x, z) {
  let top = null; for (const [a, b] of POOLS) { const cx = (a + b) / 2, hw = (b - a) / 2 + 2.2, ex = Math.abs(x - cx) - hw, ez = z - Z.out, d = Math.max(ex, ez) > 0 && ex > 0 && ez > 0 ? Math.hypot(ex, ez) : Math.max(ex, ez); if (z < 4.4 || d < -1.6 || d > 3.6) continue;
    const e = d - 0.8 - 0.75 * noise3(x * 0.21, z * 0.21, 4) - 0.2 * noise3(x * 0.9, z * 0.9, 6), h = d < 0 || e < 0 ? Y.flags + 0.05 + Math.min(0, d + 0.5 + 0.55 * noise3(x * 0.33, z * 0.33, 9)) * 0.16 : (Y.flags + 0.05) * Math.max(0, 1 - e / 1.7) ** 1.5 - 0.01; top = Math.max(top ?? -1, h); }
  return top;
}
export async function bankSheet(THREE, noise3, rest = async () => {}) {
  const pos = [], ix = [], C = 20; for (const [a, b] of POOLS) { const x0 = a - 2.2, x1 = b + 2.2, line = []; for (let z = 4.6; z < Z.out; z += 0.45) line.push([x0, z, -1, 0]); for (let k = 0; k <= 5; k++) { const t = k / 5 * Math.PI / 2; line.push([x0, Z.out, -Math.cos(t), Math.sin(t)]); } for (let x = x0 + 0.45; x < x1; x += 0.45) line.push([x, Z.out, 0, 1]); for (let k = 0; k <= 5; k++) { const t = k / 5 * Math.PI / 2; line.push([x1, Z.out, Math.sin(t), Math.cos(t)]); } for (let z = Z.out - 0.45; z > 4.6; z -= 0.45) line.push([x1, z, 1, 0]);
    const base = pos.length / 3; for (const [i, [x, z, nx, nz]] of line.entries()) { if (i % 8 === 7) await rest(); for (let k = 0; k <= C; k++) { const d = -1.4 + 4.8 * k / C, X = x + nx * d, Q = z + nz * d; pos.push(X, bankAt(noise3, X, Q) ?? -0.1, Q); if (i && k) { const v = base + i * (C + 1) + k, r = v - C - 1; ix.push(r - 1, v - 1, r, r, v - 1, v); } } } }
  await rest(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); if (g.attributes.normal.getY(200) < 0) { g.index.array.reverse(); g.computeVertexNormals(); } return g;
}

export function poolLooks({ ctx, kit, mouth, M, S }) {
  const { THREE, TSL } = ctx, { Fn, vec2, vec3, float, hash, floor, fract, fwidth, attribute, positionWorld, normalWorld, normalize, cameraPosition, length, smoothstep, mix, dot, pow, step, reflect, select, time, mx_noise_float } = TSL, U = ctx.light.U, K = kit.light;
  const a = (90 - mouth.place.heading) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), own = (d) => vec3(d.x.mul(ca).sub(d.z.mul(sa)), d.y, d.z.mul(ca).add(d.x.mul(sa)));   // a direction, turned into the place's own frame

  // dark stone, sawn: aKind 0 a kerb, 1 always wet, 2 flags with sand in their joints and blown over their rim
  const stone = M.basic({}); stone.name = 'pool-stone';
  stone.colorNode = Fn(() => { const P = positionWorld, Ng = normalize(normalWorld), k = attribute('color', 'vec4'), kind = attribute('aKind', 'float'), rim = attribute('aRim', 'float'), q = mouth.local(P), flags = step(1.5, kind), wet = step(0.5, kind).mul(float(1).sub(flags));
    const row = q.z.div(0.62), r = floor(row), long = hash(r.add(70)).mul(0.9).add(1.05), col = q.x.add(hash(r.add(11)).mul(3)).add(400).div(mix(float(1.5), long, flags)), c = floor(col), f = fract(row), g = fract(col), px = fwidth(q.z).max(fwidth(q.x));
    const joint = smoothstep(px.add(0.022), px.mul(0.3).add(0.008), mix(float(1), f.min(float(1).sub(f)).mul(0.62), flags).min(g.min(float(1).sub(g)).mul(1.5))).mul(smoothstep(0.35, 0.1, px)), one = hash(c.add(r.mul(37).mul(flags)).add(900)), n = mx_noise_float(P.mul(1.3)), m = mx_noise_float(P.mul(9)).mul(smoothstep(0.08, 0.02, px));
    let alb = mix(vec3(0.2, 0.115, 0.082), vec3(0.33, 0.2, 0.145), one.mul(0.8).add(n.mul(0.25))).mul(m.mul(0.22).add(1)).mul(mix(float(0.72), float(1.12), flags)); alb = mix(alb, alb.mul(0.3), joint.mul(0.8));
    const splash = wet.max(step(kind, 0.5).mul(n.mul(0.5).add(m.mul(0.2)).add(0.72).clamp(0, 1))).max(smoothstep(0.5, -0.1, q.z.sub(Z.gutter + 0.35).abs().add(n.mul(0.5))).mul(0.6).mul(flags)); alb = mix(alb, alb.mul(0.36), splash);
    const sand = flags.mul(joint.mul(0.7).max(smoothstep(0.75, 0.15, rim.add(n.mul(0.42)).add(m.mul(0.1))))).add(smoothstep(0.1, 0.5, n).mul(0.25).mul(flags)).min(1).mul(smoothstep(0.5, 0.9, Ng.y));
    alb = mix(alb, vec3(0.62, 0.345, 0.2), sand);
    return K.fog(M.shine({ P, N: bump(TSL, P, Ng, m.mul(0.002).sub(joint.mul(0.004))), alb, rough: mix(float(0.88), float(0.25), splash), ao: k.x }), P); })();

  // the water: the homes and the rock over them stand in it, worked out from where the mirrored look meets their fronts; the steps under it; the sun on its ripples
  const water = M.basic({}); water.name = 'pool-water';
  water.colorNode = Fn(() => { const P = positionWorld, look = P.sub(cameraPosition), d = length(look), v = look.div(d), q = mouth.local(P).toVar(), falls = step(normalize(normalWorld).y, 0.5), tick = time.mul(0.45), xz = q.xz;
    const lip = smoothstep(Z.lip - 1.6, Z.fall, q.z), sway = float(0.042).div(d.mul(0.006).add(1)), n1 = mx_noise_float(vec3(xz.mul(0.75), tick)), n2 = mx_noise_float(vec3(xz.mul(vec2(2.4, 3.1)).add(9), tick.mul(1.6))), n3 = mx_noise_float(vec3(xz.mul(vec2(6.5, 1.5)).add(vec2(0, time.mul(-0.9))), 3)).mul(lip);
    const N = normalize(vec3(n1.add(n2.mul(0.7)).mul(sway), 1, n2.sub(n1.mul(0.6)).add(n3).mul(sway))), R0 = reflect(v, N), R = vec3(R0.x, R0.y.abs().max(0.01), R0.z), r = own(R).toVar();
    // the fronts: storeys 3.6 m high, a pale slab at each floor, glass between with the open country's sky in it, leaves over the slabs
    const go = q.z.add(2.2).div(r.z.negate().max(0.02)), X = q.x.add(r.x.mul(go)).toVar(), H = q.y.add(r.y.mul(go)).toVar(), floorAt = H.div(3.6), f = fract(floorAt), storey = floor(floorAt), bay = floor(X.div(1.5).add(80)), day = vec3(U.oAmb).mul(0.8).add(vec3(U.sunCol).mul(U.oSun).mul(vec3(0.2, 0.17, 0.14)));
    const soft = 0.05, slab = smoothstep(0.86 - soft, 0.88, f).add(smoothstep(0.23, 0.2 - soft, f).mul(step(0.5, storey))).min(1), here = smoothstep(-91, -89, X).mul(smoothstep(-50.2, -52.4, X)).add(smoothstep(-41.4, -38.6, X).mul(smoothstep(-12, -12.4, X))).mul(smoothstep(19.5, 19, H));
    const lamp = smoothstep(0.35, 0.8, U.night).mul(step(0.45, hash(bay.add(storey.mul(31))))), front = mix(vec3(0.2, 0.17, 0.15).mul(day).add(K.skyOf(vec3(R.x, R.y, R.z.negate())).mul(float(1).sub(U.night)).mul(0.3)).add(vec3(1, 0.55, 0.24).mul(lamp).mul(0.42)), mix(vec3(0.13, 0.17, 0.06), vec3(0.8, 0.67, 0.53), smoothstep(-0.1, 0.25, mx_noise_float(vec3(X.mul(1.3), storey, 5)))).mul(day), slab);
    const rock = mix(vec3(0.42, 0.19, 0.11), vec3(0.95, 0.52, 0.32), mx_noise_float(vec3(X.mul(0.11), H.mul(0.16), 2)).mul(0.5).add(0.5)).mul(day), brow = q.y.add(r.y.mul(q.z.div(r.z.negate().max(0.02)))), sky = K.skyOf(R), mirror = mix(mix(rock, front, here), sky, smoothstep(34, 40, brow).max(step(-0.02, r.z)));
    // what lies under: three steps along the back, then the floor, its stone greener the deeper it is
    const deep = select(q.z.lessThan(Z.gutter - 0.6), smoothstep(0, 0.12, q.z.sub(Z.back + 0.55)).add(smoothstep(0, 0.12, q.z.sub(Z.back + 1.1))).add(smoothstep(0, 0.12, q.z.sub(Z.back + 1.65)).mul(1.4)).add(0.4).mul(0.38), float(0.1)).mul(float(1).sub(smoothstep(Z.lip - 0.05, Z.lip, q.z))).add(0.02);
    const past = vec3(TSL.exp(deep.mul(-1.5)), TSL.exp(deep.mul(-1.0)), TSL.exp(deep.mul(-1.08))), bed = vec3(0.35, 0.27, 0.2).mul(mix(float(0.4), float(1), smoothstep(0.02, 0.2, deep))).mul(past).add(vec3(0.012, 0.017, 0.017).mul(float(1).sub(past.x))).mul(n1.mul(0.12).add(n2.mul(0.1)).add(1));
    const up = vec3(0, 1, 0), S1 = S.at(P, up), under = ctx.light.lit(bed, up, P).mul(S1.mul(0.55).add(0.45)).add(vec3(1, 0.6, 0.3).mul(bed).mul(U.night).mul(0.12)), face = float(0.02).add(pow(float(1).sub(dot(v.negate(), N).max(0)), float(5)).mul(0.98));
    const glint = vec3(U.sunCol).mul(U.oSun).mul(ctx.light.sunAt(P)).mul(S1).mul(pow(dot(R, vec3(U.toSun)).max(0), float(500))).mul(9);
    const c = mix(under, mirror, face).add(glint), run = mx_noise_float(vec3(q.x.mul(5), q.y.mul(3).add(time.mul(1.6)), 7)).mul(0.5).add(0.5), sheet = mix(vec3(0.17, 0.13, 0.105), vec3(0.55, 0.56, 0.54), smoothstep(0.45, 1, run)).mul(day);
    return K.fog(mix(c, sheet, falls), P); })();
  return { stone, water };
}
