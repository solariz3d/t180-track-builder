// app/home/world/areas/solarfarm/index.js: THE SOLAR FARM: some two hundred thousand modules on north-south trackers that follow the sun, on a level shelf east of the hub.
// What build() is given and what it returns: ../index.js. Where it stands and why: ../plan.js.
//   layout.js   where everything stands, and the trackers' turn (pure)      glass.js    what the trackers are made of, their shade, the far sheet
//   rows.js     the tracker rows and their six versions                     ground.js   ways, gravel, fence, drifts
//   roadside.js the short rows on the slope outside the gate
//   things.js   the canopy, huts, power yard, gate, robots, lamps, plants          far.js      all of those from afar, joined, and where that begins
// Shapes: assets/solarfarm, from tools/blender/solarfarm. NEAR AND FAR: the rows pick their version by themselves. What stands beside them is things.js until the farm's
// nearest edge is far.js' SWITCH off, and one joined group from there. The loader is given that group as `far` and stands it in the place, but which
// of the two is shown is chosen here, in tick: the loader measures from the middle, and this field is so wide that its corner could be close by then. stats says which it is.
import { yawOf, toWorld, toLocal } from '../plan.js';
import { CANOPY, YARD, HUTS, CELLS, SUB, PIERS, PLANTERS, TANK, LAMPS, FENCE, LEFT, tiltOf } from './layout.js';
import { makeStuff } from './glass.js';
import { makeRows } from './rows.js';
import { makeRoadside } from './roadside.js';
import { makeGround } from './ground.js';
import { makeThings } from './things.js';
import { makeFar, sideOf, CLOSE_UP } from './far.js';
import { pace } from '../aqueduct/mesh.js';
import { strewn } from '../../props/index.js';
import { solarfarm as leavings, FLOORS } from '../leavings.js';
import { freeze, thaw } from '../../still.js';

export async function build(outer, place, kit) {
  if (!kit) throw new Error('the solar farm is built with the shared kit, and there is none');
  const ctx = { ...outer, place }, { THREE } = ctx, group = new THREE.Group(), files = await Promise.all(['tracker', 'canopy', 'hut', 'yard', 'bits'].map((n) => kit.load(`solarfarm/${n}.glb`))), [tracker, canopy, hut, yard, bits] = files, tank = await kit.load('kit/tank.glb');
  // stood in its place at once: the kit takes its shadows as soon as build() is done, before the loader has placed the group
  group.position.set(place.x, place.y, place.z); group.rotation.y = yawOf(place); group.updateMatrixWorld(true);
  const world = new THREE.Group(); world.name = 'solarfarm-world'; world.matrixAutoUpdate = false; const back = group.matrixWorld.clone().invert(); world.matrix.copy(back); group.add(world);

  const W = (x, y, z) => { const [a, b] = toWorld(place, x, z); return [a, place.y + y, b]; }, lamp = ([x, z], power = 2.6, reach = 17, y = 4.1) => ({ at: W(x, y, z), power, reach });
  const S = { canopy: kit.shadow({ center: W(-16, 4, CANOPY.all[0].z), radius: 72, lamps: [...PIERS.filter((q) => !q.gate).map((q) => lamp([q.x * 0.97, q.z], 4.2, 19, 7.8))] }),
    road: kit.shadow({ center: W(0, -2, 657), radius: 118, size: 1024 }),
    yard: kit.shadow({ center: W(YARD.x, 3, YARD.z), radius: 104, lamps: LAMPS.slice(HUTS.length, HUTS.length + 7).map((l) => lamp(l, 3.2, 22)) }), gate: kit.shadow({ center: W(-14, 2, 577), radius: 66, size: 2048, lamps: LAMPS.slice(HUTS.length + 7, HUTS.length + 9).map((l) => lamp(l, 3.2, 22)).concat([lamp(LAMPS[LAMPS.length - 2], 3, 20), lamp(LAMPS[LAMPS.length - 1], 2.2, 26), ...PIERS.filter((q) => q.gate).map((q) => lamp([q.x * 0.97, q.z], 4.2, 19, 7.8))]) }) };
  // two small things a driver passes close by have a small picture each: in the slope's own they are less than a texel
  for (const n in LEFT) { const q = LEFT[n], [x, z] = toWorld(place, q.x, q.z); S[n] = kit.shadow({ center: [x, ctx.land.at(x, z) + q.y, z], radius: q.r, size: 384 }); }
  const hold = (on) => { for (const n in S) S[n].hold = on; }; hold(true);   // till all of it stands and the trackers are turned: another place's kit.ready() may come before (kit/index.js)
  // what the canopies leave of the sun, faded at the rim as the kit fades it on the land
  const covers = [S.gate, S.canopy].map((s) => { const [x, z] = toLocal(place, s.center.x, s.center.z), { vec2, vec3, length, smoothstep, float } = ctx.TSL; return { x, z, r: s.radius, sun: (P) => float(1).sub(float(1).sub(s.at(P, vec3(0, 1, 0))).mul(smoothstep(s.radius, s.radius * 0.8, length(P.xz.sub(vec2(s.center.x, s.center.z)))))) }; });
  const stuff = await makeStuff({ ctx, kit }), rows = await makeRows({ ctx, stuff, shapes: tracker, lamps: S.gate.lampsOn, covers }); await ctx.breathe(); if (!ctx.alive()) { rows.dispose(); stuff.dispose(); return { group }; }
  const ground = await makeGround({ ctx, kit, stuff, rest: pace(ctx.breathe, 2) }); await ctx.breathe(); const things = await makeThings({ ctx, kit, stuff, rows, S, shapes: { canopy, hut, yard, bits, tank } });
  const roadside = await makeRoadside({ ctx, rows, shadow: S.road }), near = new THREE.Group(); near.name = 'solarfarm-near'; near.add(things.group, ground.drifts); const left = await strewn(ctx, place, kit, leavings, { name: 'solarfarm', floor: FLOORS.solarfarm }); for await (const g of left.near(S.yard)) near.add(g); group.add(rows.group, roadside.group, ground.group, near); await ctx.breathe();
  const far = await makeFar({ rest: pace(ctx.breathe, 2), ctx, kit, rows, S, shapes: { canopy, hut, yard, tank }, glows: things.glows, drifts: ground.driftsFar });

  // the kit's shadows on the land, in the world's metres
  const level = () => place.y + 0.005, foot = (q, w, d, yaw = 0) => { const [x, z] = toWorld(place, q.x, q.z); return { x, z, w, d, yaw: yaw + yawOf(place) }; }, L = kit.light, H = (x, z) => Math.min(level(), ctx.land.at(x, z) + 0.03);
  world.add(S.canopy.ground(H, L, { step: 6, feet: [...PIERS.filter((q) => !q.gate).map((q) => foot(q, 1.6, 2.6)), ...PLANTERS.filter((q) => !q.gate).map((q) => foot(q, 1.5, 8.4)), foot(HUTS[0], 11, 5.6, HUTS[0].yaw)] }), S.canopy.pools(H, L, { step: 6 }));
  world.add(S.yard.ground(H, L, { step: 8, feet: [...[425.6, 442.6, 459.6].map((z) => foot({ x: 69.4, z }, 93.6, 5)), ...SUB.transformers.map((q) => foot(q, 8.4, 6.4)), foot(SUB.house, 11, 5.6, SUB.house.yaw)] }), S.yard.pools(H, L, { step: 8 }));
  world.add(S.gate.ground(H, L, { step: 4, feet: [...PIERS.filter((q) => q.gate).map((q) => foot(q, 1.6, 2.6)), ...PLANTERS.filter((q) => q.gate).map((q) => foot(q, 1.5, 8.4)), foot(TANK, 7.6, 7.6), ...[-1, 1].map((s) => foot({ x: s * (FENCE.gate / 2 + 3), z: FENCE.z }, 5.2, 0.6))] }), S.gate.pools(H, L, { step: 4 }));

  world.add(S.road.ground((x, z) => ctx.land.at(x, z) + 0.03, L, { step: 2.5 })); 
  // theirs is not lifted with the eye as the rest is, or it would lie over the things themselves
  const still = new THREE.Group(); still.name = 'solarfarm-still'; still.matrixAutoUpdate = false; still.matrix.copy(back); near.add(still); for (const n in LEFT) still.add(S[n].ground((x, z) => ctx.land.at(x, z) + LEFT[n].y, L, { step: LEFT[n].r / 6, lift: 0.015 })); await ctx.breathe();

  const setSun = (sun) => { const t = tiltOf(sun.dir, sun.el); stuff.tilt.value = t; things.setSun(sun, t); roadside.setSun(t); }; setSun(ctx.sun()); hold(false);
  // what is put away is also left out of three's walk over the scene, some six hundred things. The lamps' light on the ground is nothing by day, so it is not drawn
  const eye = new THREE.Vector3(), pools = []; group.traverse((o) => { if (o.name === 'kit-lamps-on-land' || o.name === 'solarfarm-pools') pools.push(o); }); let first = 6, side = null;
  const choose = (camera) => { const now = sideOf(eye, camera.fov, side), was = side; side = now; near.visible = side === 'near'; far.group.visible = !near.visible; if (now === was) return; if (near.visible) thaw(near); else freeze(near); };
  const tick = (dt, { camera, seen = camera }) => { group.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld)); choose(camera); const dark = ctx.light.U.night.value > 0.35; for (const p of pools) p.visible = dark;
    if (first > 0) { first--; if (first) return; } const away = side === 'far'; rows.tick(camera, away, seen); roadside.tick(camera, away); if (!away) things.tick(eye, dt);
    const d = Math.hypot(Math.max(0, Math.abs(eye.x) - 100), eye.y, Math.max(0, Math.abs(eye.z - 400) - 190)); ground.raise(d); world.matrix.copy(back); world.matrix.elements[13] += Math.min(1.05, d * 0.0012, d * d * 5e-6) + 0.012; world.matrixWorldNeedsUpdate = true; };
  const around = [{ x: 0, z: 0, w: 2 * FENCE.x, d: 2 * FENCE.z }, ...roadside.feet], stats = { get side() { return side; }, near: true, get rows() { return rows.stats(); }, get tris() { return rows.stats().tris; }, bytes: files.length };
  return { group, far: far.group, closeUp: [{ of: near, within: CLOSE_UP }], footprints: around, tick, setSun, stats, dispose: () => { left.dispose(); far.dispose(); rows.dispose(); roadside.dispose(); ground.dispose(); things.dispose(); stuff.dispose(); } };
}
