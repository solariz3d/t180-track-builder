// app/home/world/areas/cave/index.js: THE CAVE AND ITS DIG. A craft came down through the roof and stuck in the back wall; people have been digging it out.
// What build() is given and what it returns: ../index.js. Where it stands and why: ../plan.js. The rock and the light in it: rock.js. What stands where: dig.js.
//
// No winter sun can come down the hole: it stands 21 degrees up at noon, the roof is 19 m thick, and the wall behind keeps the rim itself in shade. So the dig
// has two mirrors: one up on the sunlit top, which follows the sun and throws it to the one over the hole, which turns it down onto the craft: the one beam in
// the cave. High summer sun comes in by itself.
//
// The hub cannot see this place, so nothing of it is loaded until someone comes within reach (near); until then the land's own bare room stands behind the mouth.
import { makeShell, makeBack, makeFloor, makeShaft, roomLight, noise3 } from './rock.js';
import { openStone } from './stone.js';
import { makeLip } from './lip.js';
import { beamShape } from './beam.js';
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
    const sky = (P, N) => { const part = (c, area, turn) => { const v = v3(c).sub(P), d = length(v), f = float(area / Math.PI).div(d.mul(d).add(1)); return f.div(f.add(1)).mul(dot(N, v.div(d)).mul(turn).add(1 - turn).max(0)); }; const z = mouth.local(P).z, open = ctx.light.shadeOf(P.add(v3(outward))).y.mul(N.y.mul(0.3).add(0.62)); return TSL.mix(part(C, 2600, 0.6).mul(1.15).add(part(H, 620, 0.6)).add(0.008), open, smoothstep(-4, 5, z)); };   // in the yard before the mouth: the canyon's own open sky
    const lit = ctx.light.sunAt(v3(top)), shape = beamShape({ TSL, THREE, toW, MIRROR }), beamAt = shape.at;
    const beam = vec3(U.sunCol).mul(U.oSun).mul(lit).mul(0.9);
    const extra = (P, N, ao) => { const v = v3(B).add(vec3(0, 3, 0)).sub(P), d = length(v); return beam.mul(0.5).mul(beamAt(P)).mul(dot(N, v3(ax).negate()).max(0)).add(beam.mul(vec3(1, 0.86, 0.72)).mul(dot(N, v.div(d)).mul(0.6).add(0.4).max(0)).mul(26).div(d.mul(d).add(90)).mul(ao).mul(smoothstep(8, 1, shape.past(shape.local(P))))); };
    const sun = (P) => { const q = mouth.local(P), y = U.toSun.y.max(0.03), a = (90 - place.heading) * D2R, dx = U.toSun.x.mul(Math.cos(a)).sub(U.toSun.z.mul(Math.sin(a))), dz = U.toSun.x.mul(Math.sin(a)).add(U.toSun.z.mul(Math.cos(a)));
      const pass = (top, r) => { const t = float(top).sub(q.y).div(y).max(0); return smoothstep(r + 0.7, r - 0.7, length(vec2(q.x.add(dx.mul(t)).sub(sh.x), q.z.add(dz.mul(t)).sub(sh.z)))); }; return pass(sh.top - place.y, sh.r).mul(pass(52, sh.r + 4)); };
    const DIM = 0.1, L = roomLight({ TSL, THREE, ctx, mouth, S, dim: DIM, sun, sky, extra, lamps: LAMPS });
    const dimmed = (geo) => { const c = geo.attributes.color; for (let i = 0; i < c.count; i++) c.setX(i, c.getX(i) * DIM); own.push(geo); return geo; };

    // ---- the rock ----
    const hole = (x, z) => Math.hypot(x - sh.x, z - sh.z) < sh.r + 3 + 1.6 * noise3(x * 0.3, z * 0.3, 2);
    const fresh = { hole, rim: (x, z) => { const r = Math.hypot(x - sh.x, z - sh.z) || 1e-6, k = (sh.r + 3 + 1.6 * noise3(x * 0.3, z * 0.3, 2)) / r; return Math.abs(k * r - r) < 0.85 ? [sh.x + (x - sh.x) * k, sh.z + (z - sh.z) * k] : null; }, at: (x, y, z) => { const d = Math.hypot(x - sh.x, z - sh.z); return Math.max(y > 24 ? 1.15 - (d - sh.r) / 11 + 0.35 * noise3(x * 0.2, y * 0.2, z * 0.2) : 0, z < -DEPTH + 9 ? 1.5 - Math.hypot((x - CRAFT.at[0]) / 27, (y - 6) / 15) * 1.1 + 0.3 * noise3(x * 0.15, y * 0.15, 3) : 0); } };
    const dark = (x, y, z, n) => Math.max(0.75 * Math.max(0, n(x * 0.16, y * 0.012, z * 0.16) - 0.12) * Math.min(1, y / 12), Math.abs(x - 47) < 4 + 2 * n(1, y * 0.1, 3) && z < -96 && z > -108 ? 0.95 : 0, y > 30 ? 0.25 * n(x * 0.05, 1, z * 0.05) : 0);
    const shell = makeShell(THREE, { mouth, depth: DEPTH, fresh, dark, seed: 11 }); await ctx.breathe(); if (!ctx.alive()) return null;
    const floor = makeFloor(THREE, { mouth, depth: DEPTH, worn: (x, z, n) => { const ring = Math.abs(Math.hypot(x - WAY.x, (z - WAY.z) * WAY.a / WAY.b) - WAY.a), l = z > -14 ? Math.min(ring, Math.abs(x - 4)) : ring; return Math.max(0, 1 - Math.abs(l - 1.5) * 0.9) * (0.75 + 0.5 * n(x * 0.2, z * 0.2, 1)); } });
    const shaft = makeShaft(THREE, { shaft: sh, roofAt: shell.roofAt, land: (x, z) => { const q = toW([x, 0, z]); return ctx.land.at(q.x, q.z) - place.y; } }), back = makeBack(THREE, { mouth, depth: DEPTH, fresh, dark, seed: 4 });
    const stone = await openStone({ ctx, kit, mouth, lean: 0.085 }), rockM = stone.material({ L }), rock2 = stone.material({ L, twoSided: true }); own.push(stone); if (!ctx.alive()) return null;
    const lip = makeLip(THREE, { place, faceAt: (x, z) => { const q = toW([x, 0, z]); return ctx.land.at(q.x, q.z) - place.y; }, dark, seed: 17, reach: 7, swell: 1.9, fold: 12 }); await ctx.breathe();
    const add = (geo, mat, name) => { const m = new THREE.Mesh(dimmed(geo), mat); m.name = name; m.userData.noShadow = true; g.add(m); return m; };
    add(shell.geometry, rock2, 'cave-rock'); add(back, rockM, 'cave-back'); add(shaft, rock2, 'cave-hole'); add(lip, rock2, 'cave-lip'); add(floor.geometry, stone.material({ L, floor: true }), 'cave-floor');
    ctx.rooms.cave.visible = false;

    const D = await furnish({ ctx, kit, g, L, S, DIM, place, h, floor, shell, own, beamPower: beam, toW, stone: rockM }); if (!D || !ctx.alive()) return null;
    aim = D.aim; aim(ctx.sun()); tick = D.tick; await kit.ready();
    g.traverse((o) => { if (o.isMesh) stats.tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); stats.tris = Math.round(stats.tris);
    made = g; return g; };

  return { group, near, swap: 750, footprints: [{ x: 0, z: 24, w: 190, d: 54 }], tick: (dt, s) => { if (tick) tick(dt, s); }, setSun: (s) => { if (aim) aim(s); },
    dispose() { if (made && ctx.rooms.cave) ctx.rooms.cave.visible = true; own.forEach((o) => o.dispose()); }, stats };
}
