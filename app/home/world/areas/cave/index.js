// app/home/world/areas/cave/index.js: THE CAVE AND ITS DIG. A craft came down through the roof and stuck in the back wall; people have been digging it out.
// What build() is given and what it returns: ../index.js. Where it stands and why: ../plan.js. The rock and the light in it: rock.js. What stands where: dig.js.
//
// No winter sun can come down the hole: it stands 21 degrees up at noon, the roof is 19 m thick, and the wall behind keeps the rim itself in shade. So the dig
// has two mirrors: one up on the sunlit top, which follows the sun and throws it to the one over the hole, which turns it down onto the craft: the one beam in
// the cave. High summer sun comes in by itself.
//
// The hub cannot see this place, so nothing of it is loaded until someone comes within reach (near); until then the land's own bare room stands behind the mouth.
import { makeShellInSteps, makeBack, makeFloor, makeShaft, roomLight, noise3 } from './rock.js';
import { openStone } from './stone.js';
import { makeLipInSteps } from './lip.js';
import { beamShape } from './beam.js';
import { pace } from '../aqueduct/mesh.js';
import { DEPTH, WAY, CRAFT, MIRROR, HELIO, LAMPS, furnish } from './dig.js';

export async function build(ctx, place, kit) {
  const { THREE, TSL } = ctx, group = new THREE.Group(), stats = { tris: 0 }, D2R = Math.PI / 180, yaw = (90 - place.heading) * D2R; let made = null, tick = null, aim = null;
  group.position.set(place.x, place.y, place.z); group.rotation.y = yaw; group.updateMatrixWorld(true);
  if (!kit) return { group, footprints: [], tick: null, dispose() {}, stats };
  const own = [], toW = (q) => new THREE.Vector3(...q).applyMatrix4(group.matrixWorld);

  const near = async () => {
    const g = new THREE.Group(), mouth = ctx.light.mouth('cave'), h = ctx.land.local(place), sh = place.shaft; g.visible = false; group.add(g);
    // ---- the light: the mouth's daylight, the sky in the hole, the mirror's beam and what it lights up, the lamps ----
    const { vec2, vec3, float, dot, length, smoothstep } = TSL, U = ctx.light.U, C = toW([0, 17, 3]), H = toW([sh.x, 60, sh.z]), A = toW(MIRROR.at), HE = toW([HELIO.x, 0, HELIO.z]), top = new THREE.Vector3(HE.x, ctx.land.at(HE.x, HE.z) + HELIO.up, HE.z), B = toW(MIRROR.to), ax = B.clone().sub(A).normalize(), v3 = (v) => vec3(v.x, v.y, v.z);
    const outward = toW([0, 0, 30]).sub(toW([0, 0, 0])), S = kit.shadow({ center: toW([0, 12, -50]), radius: 112, size: 1024 });
    const sky = (P, N) => { const part = (c, area, turn) => { const v = v3(c).sub(P), d = length(v), f = float(area / Math.PI).div(d.mul(d).add(1)); return f.div(f.add(1)).mul(dot(N, v.div(d)).mul(turn).add(1 - turn).max(0)); }; const z = mouth.local(P).z, open = ctx.light.shadeOf(P.add(v3(outward))).y.mul(N.y.mul(0.3).add(0.62)); return TSL.mix(part(C, 6800, 0.6).mul(1.15).add(0.008), open, smoothstep(-4, 5, z)); };   // in the yard before the mouth: the canyon's own open sky
    // the hole's own daylight: blue sky, which the sun never warms. A camera set for the room sees it far stronger than its size says (k). The craft lies under it and keeps it off the floor there
    const cool = vec3(U.oAmb).mul(0.45).add(vec3(U.zen).mul(0.95)), hole1 = (P, N) => { const v = v3(H).sub(P), d = length(v), f = v.y.div(d).max(0).mul(sh.r * sh.r * 22).div(d.mul(d).add(1)), q = mouth.local(P), dz = float(sh.z).sub(q.z), t = float(CRAFT.at[1]).add(q.z.sub(CRAFT.at[2]).mul(0.384)).sub(q.y).div(float(60).sub(q.y).sub(dz.mul(0.384)).max(1)), at = vec2(q.x.add(float(sh.x).sub(q.x).mul(t)).sub(CRAFT.at[0]), q.z.add(dz.mul(t)).sub(CRAFT.at[2]).mul(1.07)), kept = smoothstep(CRAFT.r + 3, CRAFT.r - 4, length(at)).mul(smoothstep(0, 0.05, t)).mul(0.9);
      return cool.mul(f.div(f.add(1))).mul(dot(N, v.div(d)).mul(0.75).add(0.25).max(0)).mul(kept.oneMinus()).mul(smoothstep(4, -5, q.z)); };
    const lit = ctx.light.sunAt(v3(top)), shape = beamShape({ TSL, THREE, toW, MIRROR }), beamAt = shape.at;
    const beam = vec3(U.sunCol).mul(U.oSun).mul(lit).mul(0.9);
    const extra = (P, N, ao) => { const v = v3(B).add(vec3(0, 3, 0)).sub(P), d = length(v); return hole1(P, N).mul(ao).add(beam.mul(0.5).mul(beamAt(P)).mul(dot(N, v3(ax).negate()).max(0)).add(beam.mul(vec3(1, 0.86, 0.72)).mul(dot(N, v.div(d)).mul(0.6).add(0.4).max(0)).mul(26).div(d.mul(d).add(90)).mul(ao).mul(smoothstep(8, 1, shape.past(shape.local(P)))))); };
    const sun = (P) => { const q = mouth.local(P), y = U.toSun.y.max(0.03), a = (90 - place.heading) * D2R, dx = U.toSun.x.mul(Math.cos(a)).sub(U.toSun.z.mul(Math.sin(a))), dz = U.toSun.x.mul(Math.sin(a)).add(U.toSun.z.mul(Math.cos(a)));
      const pass = (top, r) => { const t = float(top).sub(q.y).div(y).max(0); return smoothstep(r + 0.7, r - 0.7, length(vec2(q.x.add(dx.mul(t)).sub(sh.x), q.z.add(dz.mul(t)).sub(sh.z)))); }; return pass(sh.top - place.y, sh.r).mul(pass(52, sh.r + 4)); };
    // what the sunlit ground throws back: in the yard before the mouth only as much as the canyon lets sun in there
    const bounce = (P) => TSL.mix(float(1), ctx.light.sunAt(P).mul(0.85).add(0.15), smoothstep(-4, 5, mouth.local(P).z));
    const DIM = 0.1, L = roomLight({ TSL, THREE, ctx, mouth, S, dim: DIM, sun, sky, bounce, extra, lamps: LAMPS });
    const dimmed = (geo) => { const c = geo.attributes.color; for (let i = 0; i < c.count; i++) c.setX(i, c.getX(i) * DIM); own.push(geo); return geo; };

    // ---- the rock ----
    const hole = (x, z) => Math.hypot(x - sh.x, z - sh.z) < sh.r + 3 + 1.6 * noise3(x * 0.3, z * 0.3, 2);
    const fresh = { hole, rim: (x, z) => { const r = Math.hypot(x - sh.x, z - sh.z) || 1e-6, k = (sh.r + 3 + 1.6 * noise3(x * 0.3, z * 0.3, 2)) / r; return Math.abs(k * r - r) < 0.85 ? [sh.x + (x - sh.x) * k, sh.z + (z - sh.z) * k] : null; }, at: (x, y, z) => { const d = Math.hypot(x - sh.x, z - sh.z); return Math.max(y > 24 ? 1.15 - (d - sh.r) / 11 + 0.35 * noise3(x * 0.2, y * 0.2, z * 0.2) : 0, z < -DEPTH + 9 ? 1.5 - Math.hypot((x - CRAFT.at[0]) / 27, (y - 6) / 15) * 1.1 + 0.3 * noise3(x * 0.15, y * 0.15, 3) : 0); } };
    // water finds one joint of the right wall: three runs of it, uneven, each as wide as a man is tall, and the rock between them dry
    const damp = (x, y, z, n) => { if (x < 34) return 0; const s = z + 102 + 2.4 * n(y * 0.09, 4, 3); let k = 0; for (const [c, w, a] of [[-3.8, 1.2, 0.7], [0, 1.9, 0.95], [5, 1, 0.6]]) k = Math.max(k, a * Math.exp(-(((s - c) / (w * (1 + 0.5 * n(y * 0.2, c, 8)))) ** 2))); return k * Math.min(1, (x - 34) / 6) * (0.8 + 0.5 * n(x * 0.4, y * 0.22, z * 0.4)); };
    const dark = (x, y, z, n) => Math.max(0.75 * Math.max(0, n(x * 0.16, y * 0.012, z * 0.16) - 0.12) * Math.min(1, y / 12), damp(x, y, z, n), y > 30 ? 0.25 * n(x * 0.05, 1, z * 0.05) : 0);
    const rest = pace(ctx.breathe, 4), shell = await makeShellInSteps(THREE, { mouth, depth: DEPTH, fresh, dark, seed: 11 }, rest); await ctx.breathe(); if (!ctx.alive()) return null;
    const floor = makeFloor(THREE, { mouth, depth: DEPTH, worn: (x, z, n) => { const ring = Math.abs(Math.hypot(x - WAY.x, (z - WAY.z) * WAY.a / WAY.b) - WAY.a), l = z > -14 ? Math.min(ring, Math.abs(x - 4)) : ring; return Math.max(0, 1 - Math.abs(l - 1.5) * 0.9) * (0.75 + 0.5 * n(x * 0.2, z * 0.2, 1)); } });
    const shaft = makeShaft(THREE, { shaft: sh, roofAt: shell.roofAt, land: (x, z) => { const q = toW([x, 0, z]); return ctx.land.at(q.x, q.z) - place.y; } }), back = makeBack(THREE, { mouth, depth: DEPTH, fresh, dark, seed: 4 });
    const stone = await openStone({ ctx, kit, mouth, lean: 0.085 }), rockM = stone.material({ L }), rock2 = stone.material({ L, twoSided: true }); own.push(stone); if (!ctx.alive()) return null;
    const lip = await makeLipInSteps(THREE, { place, faceAt: (x, z) => { const q = toW([x, 0, z]); return ctx.land.at(q.x, q.z) - place.y; }, dark, seed: 17, reach: 7, swell: 1.9, fold: 12 }, rest); await ctx.breathe(); if (!ctx.alive()) return null;
    const add = (geo, mat, name) => { const m = new THREE.Mesh(dimmed(geo), mat); m.name = name; m.userData.noShadow = true; g.add(m); return m; };
    add(shell.geometry, rock2, 'cave-rock'); add(back, rockM, 'cave-back'); add(shaft, rock2, 'cave-hole'); add(lip, rock2, 'cave-lip'); const ground = floorDress({ ctx, kit, mouth, stone, L, geometry: floor.geometry }); own.push(ground); add(floor.geometry, ground, 'cave-floor');

    const D = await furnish({ ctx, kit, g, L, S, DIM, place, h, floor, shell, own, beamPower: beam, toW, stone: rockM }); if (!D || !ctx.alive()) return null;
    aim = D.aim; aim(ctx.sun()); tick = D.tick; await kit.ready();
    g.traverse((o) => { if (o.isMesh) stats.tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); stats.tris = Math.round(stats.tris);
    made = g; return g; };

  return { group, near, swap: 750, footprints: [{ x: 0, z: 24, w: 190, d: 54 }], tick: (dt, s) => { if (made && ctx.rooms.cave) ctx.rooms.cave.visible = !(made.visible && group.children.includes(made));   // the plain room stays until the full one is shown, and for good if that one fails: while it is made ready the group does not hold it
    if (tick) tick(dt, s); }, setSun: (s) => { if (aim) aim(s); },
    dispose() { if (made && ctx.rooms.cave) ctx.rooms.cave.visible = true; own.forEach((o) => o.dispose()); }, stats };
}

// ---- the floor: the land's own sand, but nobody has swept it. Where people walk and work it is trodden to a pale grey dust (what the diggers carry about is dry clay
// and concrete, not wall), and along the way lie the ruts of what drove in. floorDress writes the shape's green mask: how trodden, 0 to 1 ----
// the paths, [x, z] to [x, z], and how wide: from the mouth to the squares, and from there to every place where somebody works
const PATHS = [[4, 4, 6, -40, 3], [6, -40, 4, -52, 4], [-46, -26, -12, -45, 2], [-12, -45, 2, -50, 2.4], [-42, -53, -5, -55, 2], [-39, -44, -43, -72, 2.6], [47, -36, 12, -46, 2.2], [47, -44, 44, -72, 2.2], [14, -76, 10, -66, 2.2], [1, -70, -4, -106, 2.4], [-35, -109, 13, -112, 3.4], [14, -112, 38, -102, 2], [15, -51, 15, -76, 2.2]];
const away = (x, z, [a, b, c, d]) => { const u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v))); return Math.hypot(x - a - u * t, z - b - v * t); };
const ringOf = (x, z) => Math.hypot(x - WAY.x, (z - WAY.z) * WAY.a / WAY.b) - WAY.a;
const trodden = (x, z) => {
  const X = x + 1.6 * noise3(x * 0.16, z * 0.16, 3), Z = z + 1.6 * noise3(x * 0.16, z * 0.16, 7); let k = 0;
  for (const p of PATHS) k = Math.max(k, 1.25 - away(X, Z, p) / p[4] * 0.6);
  const sq = Math.hypot(Math.max(0, Math.abs(X - 4) - 6), Math.max(0, Math.abs(Z + 62) - 4.6)); k = Math.max(k, 1.15 - sq / 7);   // all round the squares
  k = Math.max(k, 0.62 - Math.max(0, Math.abs(ringOf(X, Z)) - 4) * 0.22); return Math.max(0, Math.min(1, k)); };

function floorDress({ ctx, kit, mouth, stone, L, geometry }) {
  const p = geometry.attributes.position, c = geometry.attributes.color; for (let i = 0; i < p.count; i++) c.setY(i, trodden(p.getX(i), p.getZ(i)));
  const { THREE, TSL } = ctx, { Fn, vec2, vec3, float, positionWorld, normalWorld, normalize, attribute, mix, smoothstep, abs, dot, length, fract, exp, sign, cross, dFdx, dFdy, atan, fwidth, mx_noise_float } = TSL, K = kit.light, m = new THREE.MeshBasicNodeMaterial();
  m.setupEnvironment = () => null; m.name = 'cave-floor';
  m.colorNode = Fn(() => { const P = positionWorld, Ng = normalize(normalWorld), k = attribute('color', 'vec4'), q = mouth.local(P).toVar(), r = stone.rock(P, Ng, true), some = mx_noise_float(P.mul(0.8)).mul(0.5).add(0.5).toVar(), wide = mx_noise_float(P.mul(0.17)).toVar();
    const grain = dot(r.alb, vec3(1 / 3)).div(0.37).clamp(0.5, 1.5), dust = k.g.add(some.sub(0.5).mul(0.35)).add(wide.mul(0.2)).clamp(0, 1).toVar();
    let alb = mix(r.alb, vec3(0.5, 0.4, 0.315).mul(grain), dust.mul(0.52).add(0.34));
    // what pressed the dust: a height in metres, which bends the light, and hardly any colour of its own. Two wheels out and back along the way, and one turn before the
    // squares: a hollow with a rim it pushed up, deep in one place and gone in the next. Nothing finer than a pixel is drawn
    const px = length(fwidth(P.xz)).toVar(), drift = mx_noise_float(P.mul(0.045)).toVar(), e = vec2(q.x.sub(WAY.x), q.z.sub(WAY.z).mul(WAY.a / WAY.b)), ring = length(e).sub(WAY.a).add(drift.mul(1.6)), turned = vec2(q.x.sub(18), q.z.add(27)), loop = length(turned).sub(12.5).add(drift.mul(1.2));
    const near = abs(ring.add(2.6)).min(abs(ring.sub(1.9))).min(abs(loop)).sub(0.92).toVar(), d = abs(near), edge = d.sub(0.2).div(0.05), bars = abs(fract(atan(turned.y, turned.x).mul(125).add(d.mul(5))).sub(0.5)).mul(2), deep = smoothstep(-0.15, 0.5, wide.add(some.sub(0.5).mul(0.5))).mul(smoothstep(0.09, 0.03, px)).mul(smoothstep(-1, -12, q.z)).toVar();
    const rut = smoothstep(0.19, 0.12, d).toVar(), wheel = rut.mul(bars.mul(0.006).mul(smoothstep(0.03, 0.01, px)).sub(0.03)).add(exp(edge.mul(edge).negate()).mul(0.012)).mul(deep);
    const high = wheel.toVar();
    const p1 = dFdx(P), p2 = dFdy(P), r1 = cross(p2, Ng), r2 = cross(Ng, p1), det = dot(p1, r1), lean = r1.mul(dFdx(high)).add(r2.mul(dFdy(high))).mul(sign(det)).div(abs(det).max(1e-9)), lengthOf = length(lean), N = normalize(r.N.sub(lean.mul(float(0.9).div(lengthOf.max(0.9))))).toVar();
    alb = alb.mul(high.mul(5).add(1).clamp(0.85, 1.05)).mul(k.b.mul(0.16).mul(some.add(0.4)).oneMinus());
    const lamps = L.lit(P, N).toVar(), inside = K.lit({ P, N, alb, rough: float(0.94), ao: k.r.mul(r.ao), metal: float(0), shadow: L.at(P, Ng) }).add(L.lampsOn(P, N, null, lamps).mul(alb).mul(r.ao));
    const open = ctx.light.lit(mix(alb, r.alb, smoothstep(-6, 1, q.z)), N, P).mul(k.r.div(L.dim).min(1).mul(0.5).add(0.5).mul(r.ao)).add(lamps.mul(alb).mul(r.ao));   // the last metres before the yard are the yard's own sand, in its light, as stone.js has it
    return K.fog(mix(open, inside, smoothstep(0.8, -4.5, q.z)), P); })(); return m;
}
