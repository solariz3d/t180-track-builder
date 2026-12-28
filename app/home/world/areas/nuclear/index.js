// app/home/world/areas/nuclear/index.js: THE NUCLEAR PLANT: three domed concrete halls behind the water that doubles them. Where things stand is layout.js; the
// shapes are assets/nuclear/unit.glb and cooling.glb (tools/blender/nuclear) and the switchyard's from assets/lines; the water is water.js, the steam steam.js,
// what grows green.js. All of it from afar is far.js, which this shows in place of the near one. The line out of its yard is ../lines, a place of its own that reads this one's layout.
import { yawOf, toWorld } from '../plan.js';
import { wornAs } from '../../kit/worn.js';
import * as L from './layout.js';
import { mirrorWater, fallingWater } from './water.js';
import { steam } from './steam.js';
import { greenPlaces, plants, GREEN_WEAR, LEAVES } from './green.js';
import { strewn } from '../../props/index.js';
import { nuclear as leavings, FLOORS } from '../leavings.js';
import { special, meshMaterial, windowMaterial, panelMaterial, cabMaterial, WEAR } from '../lines/index.js';
import { PIPE } from '../links.js';
import { makeFar, sideOf, levelled, CLOSE_UP } from './far.js';
import { listOf, handedOver } from '../../kit/index.js';
import { pace } from '../aqueduct/mesh.js';
import { freeze } from '../../still.js';

export async function build(ctx, place, kit) {
  if (!kit) throw new Error('the nuclear plant needs the kit');
  const { THREE, TSL, land, light } = ctx, { partOf, geo } = await import('../../kit/index.js'), { mergeGeometries } = await import('../../../../vendor/three/addons/utils/BufferGeometryUtils.js'), owned = [], own = (x) => { owned.push(x); return x; };
  const group = new THREE.Group(), y0 = place.y, W = (x, y, z) => { const [a, b] = toWorld(place, x, z); return [a, y0 + y, b]; };
  // stood in its place now and not by the loader, so the shadow picture is taken of it there
  group.position.set(place.x, place.y, place.z); group.rotation.y = yawOf(place); group.updateMatrixWorld(true);
  // a child that works in the world's metres
  const world = new THREE.Group(); world.name = 'world-metres'; world.matrixAutoUpdate = false; world.matrix.copy(group.matrixWorld).invert(); group.add(world);
  // what far.js has a lighter one of; the rest belongs to both
  const near = new THREE.Group(), stood = []; near.name = 'plant-near'; group.add(near); group.updateMatrixWorld(true);

  const [U, C, Y, M] = await Promise.all(['nuclear/unit.glb', 'nuclear/cooling.glb', 'lines/yard.glb', 'nuclear/site.glb'].map((f) => kit.load(f))); await ctx.breathe();
  // a face its neighbours all but close in still gets some light by way of them: the open-sky mask never falls to nothing
  for (const part of Object.values(M)) for (const { geometry } of part.prims) { const c = geometry.attributes.color; for (let i = 0; i < c.count; i++) c.setX(i, 0.3 + 0.7 * c.getX(i)); }
  const lamps = [...L.UNITS.flatMap((x) => [{ p: [x - 10, 11, 138], power: 62, reach: 130 }, { p: [x + 12, 11, 138], power: 62, reach: 130 }]), ...L.UNITS.map((x) => ({ p: [x, 12, -52], power: 40, reach: 75 })),
    { p: [L.GATE.x, 7, L.GATE.z - 4], power: 10, reach: 44 }, { p: [L.YARD.x - 20, 9, L.YARD.z + 60], power: 9, reach: 60 }, { p: [L.YARD.x - 20, 9, L.YARD.z - 40], power: 9, reach: 60 }];
  const S = kit.shadow({ center: W(-10, 10, 20), radius: 760, size: 3072, lamps: lamps.map((l) => ({ at: W(...l.p), power: l.power, reach: l.reach })) });
  const red = kit.glow([1, 0.03, 0.01], { power: 3 }), warm = kit.glow([1, 0.72, 0.42], { power: 9 }), chain = own(meshMaterial(ctx)), panes = own(windowMaterial(ctx)), cab = own(cabMaterial(ctx)), wear = { ...WEAR, concrete: { streak: 0.7, low: [1.4, 0.6] }, white: { ...WEAR.white, low: [0.5, 0.3] }, painted: { ...WEAR.painted, tint: [0.98, 0.9, 0.76], metal: 0.12 } }, grid = { ...WEAR, concrete: wear.concrete },
    kept = { ...wear, painted: { ...wear.painted, wear: 0.1 }, white: { ...WEAR.white, wear: 0.06, streak: 0.15, rough: -0.3 }, steel: { ...WEAR.steel, wear: 0.14 }, sheet: { ...WEAR.sheet, colour: [0.44, 0.47, 0.48], wear: 0.1 }, concrete: { streak: 0.5, low: [0.5, 0.35], dust: 0.25 }, truckpaint: { ...WEAR.truckpaint, wear: 0.08 } };   // machines in use
  // the car roofs from below: the light that comes up everywhere is red sand's, and grey gravel lies under these, so their paint is a cool one, and their own lamps
  // (Sroof) are the warmer for it, or it would show blue at night
  const roofs = { ...kept, sheet: { ...kept.sheet, colour: [0.3, 0.43, 0.57], metal: 0, wear: 0.05, stain: 'water' } };
  // FROM A LITTLE WAY OFF most of the plant wears its far shapes while the eye is still too near for far.js. They are one piece a surface for all of it (kit.join), however many squares it stands
  // in; what is near is drawn a square at a time. lots: every kind that has a far shape, joined once all of them are named. OWN_WAY: surfaces with a fade or an order of their own, never joined
  const lots = [], OWN_WAY = new Set(['mesh', 'cabglass']);
  // two places with lamps of their own (the shadow is the plant's, a lamp only reaches what is given it): the fan towers, lit up their fronts from the ground, and the cars under their roofs
  const lit = (list) => ({ ...S, lampsOn: lampSet(TSL, list.map((l) => ({ ...l, at: W(...l.p) }))) });
  const Sfan = lit(L.FANS.map((f) => ({ p: [f.x, 1.2, f.z + L.FAN.r + 10], power: 11, reach: 58, colour: [1, 0.8, 0.56] }))), carLamps = (colour) => lit([...L.CAR_LAMPS.map((p) => ({ p, power: 1.5, reach: 13, colour })), { p: [66, 6, 212], power: 7, reach: 34 }]), Scar = carLamps([1, 0.86, 0.68]), Sroof = carLamps([1, 0.74, 0.52]);
  const pv = own(panelMaterial(ctx, kit.light, Scar));
  const dress = (o, lamp = warm) => special({ ...ctx, kit }, o, { lamp, mesh: chain, glass: panes, panel: pv, cab }), row = (src, n, places, o = {}) => { const { lamp, by = null, ...rest } = o; if (!src[n]) throw new Error(`the plant's shape "${n}" is missing`); stood.push({ n, part: src[`${n}_far`] || src[n], places, tile: rest.tile || 240, lamp });
    const past = src[`${n}_far`]; if (past && past.prims.every((p) => !OWN_WAY.has(p.surface))) { lots.push({ part: src[n], far: past, places, tile: rest.tile || 240, at: rest.farAt || 260, lamp: lamp || warm, by, shadow: by || S, wear: rest.wear || wear, cast: rest.cast }); return; }
    const m = dress(kit.many(src[n], places, { far: src[`${n}_far`], farAt: 260, tile: 240, shadow: by || S, wear, ...(by ? { cast: false } : {}), ...rest }), lamp); if (by && rest.cast !== false) (S.later = S.later || []).push(m); near.add(m); };

  const yard = (n, places, o) => row(Y, n, places, { ...o, wear: grid });

  // the three units
  row(U, 'dome', L.UNITS.map((x) => ({ x, z: L.DOME.z })), { farAt: 620, lamp: red }); row(U, 'aux', L.UNITS.map((x) => ({ x, z: L.DOME.z })), { farAt: 420 });
  row(U, 'hall', L.UNITS.map((x) => ({ x, z: L.HALL.z })), { farAt: 520 }); row(U, 'steam', L.UNITS.map((x) => ({ x, z: L.STEAM_Z })), { farAt: 260 });
  row(U, 'stack', L.STACKS, { farAt: 520, lamp: red }); await ctx.breathe();
  // cooling and water
  row(C, 'fantower', L.FANS, { farAt: 330, by: Sfan });
  row(C, 'spray', L.SPRAY, { farAt: 260 }); row(C, 'canopy', L.SPRAY.flatMap((p) => [-36, -12, 12, 36].map((d) => ({ x: p.x, z: p.z + d }))), { farAt: 220 });
  row(C, 'intake', L.INTAKES); row(C, 'spillway', L.SPILLS); row(C, 'clarifier', L.CLARIFIERS);
  { const n = Math.round((L.RACK.x1 - L.RACK.x0) / L.RACK.step), at = Array.from({ length: n + 1 }, (_, i) => ({ x: L.RACK.x0 + i * L.RACK.step, z: L.RACK.z })); row(C, 'rack', at, { farAt: 170, tile: 200 }); } await ctx.breathe();
  // what runs it: sheds, stores, machines, drains
  const atCars = (p) => Math.hypot(p.x - 124, p.z - 184) < 45; for (const [n, all] of Object.entries(L.SITE)) for (const near of [true, false]) { const places = all.filter((p) => (n === 'office' || atCars(p)) === near); if (places.length) row(M, n, places, { by: near ? (n === 'carport' ? Sroof : Scar) : null, farAt: { workshop: 300, office: 300, mast: 300, crane: 220, drain: 110, barrier: 90, pickup: 120 }[n] || 160, wear: n === 'carport' ? roofs : kept, tile: n === 'drain' ? 200 : 240 }); }
  await ctx.breathe();
  // the switchyard: three bays, a transformer to each generator behind its hall, and the line out
  const T = L.YARD, bay = [-55, 0, 55], turn = Math.PI / 2;
  yard('transformer', [...L.TRANSFORMERS, ...bay.map((d) => ({ x: T.x - 40, z: T.z + d, yaw: -turn }))]);
  yard('gantry', bay.flatMap((d) => [{ x: T.x - 22, z: T.z + d, yaw: turn }, { x: T.x + 40, z: T.z + d, yaw: turn }])); yard('breaker', bay.flatMap((d) => [{ x: T.x - 6, z: T.z + d, yaw: turn }, { x: T.x + 22, z: T.z + d, yaw: turn }]));
  yard('post', bay.flatMap((d) => [-9, 0, 9].flatMap((e) => [6, 14, 31].map((a) => ({ x: T.x + a, z: T.z + d + e })))), { farAt: 130 }); yard('house', [{ x: T.x + 58, z: T.z + 92, yaw: -turn }]);
  yard('fence', L.fencePlaces(), { farAt: 130, tile: 200, cast: false }); yard('lamp', L.lampPlaces(), { farAt: 160, tile: 260 }); yard('gatehouse', [{ x: L.GATE.x - 7, z: L.GATE.z - 4 }]);
  await ctx.breathe();

  { const named = Object.fromEntries(lots.map((l, i) => [`lot${i}`, l])), afar = new Map(), given = (m, name) => { if (!afar.has(m)) { const f = m.clone(); f.name = name; f.setupEnvironment = m.setupEnvironment; f.positionNode = handedOver(); if (m.worn) wornAs(f, m); afar.set(m, own(f)); } return afar.get(m); };
    const o = await kit.joinSoon(pace(ctx.breathe, 2), listOf(named), Object.fromEntries(Object.entries(named).map(([k, { part, far, at, tile, lamp, by, shadow, wear, cast }]) => [k, { part, far, at, tile, wear, shadow, cast: by ? false : cast,
      dress: (s, isFar) => (!isFar ? undefined : s === 'lampglass' ? given(lamp, 'lamps-far') : s === 'glass' ? given(panes, 'windows-far') : s === 'panel' ? given(pv, 'panels-far') : undefined) }])), { name: 'plant-parts' });
    // the near ones come first, one group a kind, in the order they were named
    lots.forEach(({ lamp, by, cast }, i) => { const g = o.children[i]; dress(g, lamp); if (by && cast !== false) (S.later = S.later || []).push(g); }); near.add(o); }
  await ctx.breathe();

  // the ground: gravel, roads, aprons, each a slab with its top a hand higher than the last
  const flat = {}; for (const [name, xa, xb, za, zb, top] of L.PAVING) { const g = new THREE.BoxGeometry(xb - xa, 0.3, zb - za).translate((xa + xb) / 2, top - 0.15, (za + zb) / 2); own(g); (flat[name] = flat[name] || []).push({ geometry: geo(g, { box: true }), surface: name }); }
  // the way out to the road: narrower and lower toward it, its edge lines with it
  { const { x, from: [z0, h0, y0, l0], to: [z1, h1, y1, l1] } = L.APPROACH, g = new THREE.BoxGeometry(1, 0.3, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const far = p.getZ(i) > 0, up = p.getY(i) > 0; p.setXYZ(i, x + Math.sign(p.getX(i)) * (far ? h1 : h0), (far ? y1 : y0) - (up ? 0 : 0.3), far ? z1 : z0); } g.computeVertexNormals(); own(g); flat.asphalt.push({ geometry: geo(g, { box: true }), surface: 'asphalt' });
    flat.out = [-1, 1].map((s) => { const q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), a = q.attributes.position; for (let i = 0; i < a.count; i++) { const far = a.getZ(i) > 0; a.setXYZ(i, x + s * (far ? l1 : l0) + Math.sign(a.getX(i)) * 0.07, (far ? y1 : y0) + 0.006, far ? z1 : z0); } return { geometry: geo(own(q), { box: true }), surface: 'painted' }; }); }
  flat.painted = L.MARKS.map(([xa, xb, za, zb]) => ({ geometry: geo(own(new THREE.PlaneGeometry(xb - xa, zb - za).rotateX(-Math.PI / 2).translate((xa + xb) / 2, 0.186, (za + zb) / 2)), { box: true }), surface: 'painted' })); flat.painted.push(...flat.out); delete flat.out; flat.painted = [{ geometry: own(mergeGeometries(flat.painted.map((p) => p.geometry))), surface: 'painted' }];
  // seen from the air a hand's height is nothing: each layer is also pulled a pixel or so toward the eye, by its slope only: more, and it would eat the buildings' feet
  Object.entries(flat).forEach(([name, prims]) => { const o = kit.one(partOf(`ground-${name}`, prims), { shadow: S, cast: false, wear: { gravel: { colour: [0.36, 0.285, 0.225], dust: 0.1, vary: 0.011 }, asphalt: { colour: [0.105, 0.095, 0.085], dust: 0.05, vary: 0.012 }, concrete: { dust: 0.12, streak: 0, wear: 0, low: [0, 0], vary: 0.013 }, painted: { colour: [0.6, 0.56, 0.48], rust: 0, wear: 0, streak: 0, low: [0, 0], dust: 0.2, vary: 0.014 } } }), k = { gravel: 1, asphalt: 2, concrete: 3, painted: 4 }[name];
    o.traverse((m) => { if (m.isMesh) Object.assign(m.material, { polygonOffset: true, polygonOffsetFactor: -0.6 * k, polygonOffsetUnits: 0 }); });
    if (name === 'gravel') o.traverse((m) => { if (m.isMesh) { m.renderOrder = 0.5; Object.assign(m.material, { transparent: true, alphaTest: 0.02, opacityNode: rim(TSL) }); } }); group.add(o); });

  const used = own(groundWear(ctx, S)); group.add(used.mesh);

  // the reservoirs: a concrete lining that follows the dug slope down past the water, a kerb and a crest one can drive; then the water
  const still = own(mirrorWater({ THREE, TSL, light, kitLight: kit.light, shadow: S, place })), pool = own(mirrorWater({ THREE, TSL, light, kitLight: kit.light, shadow: S, place, solids: [], colour: [0.03, 0.16, 0.14], calm: 2.4 }));
  const sheet = (x, z, w, d, y, mat, r = 0) => { const g = own(r ? new THREE.CircleGeometry(r, 40) : new THREE.PlaneGeometry(w, d)); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.userData.noShadow = true; m.name = 'plant-water'; group.add(m); return m; }, linings = [];
  for (const b of L.BASINS) { await ctx.breathe(); const part = own(lining(THREE, b)); linings.push(lining(THREE, b, true)); near.add(kit.one(partOf('lining', [{ geometry: geo(part), surface: 'concrete' }]), { shadow: S, cast: false, wear: { concrete: { stain: 'water', streak: 0.4, low: [0, 0], dust: 0.14 } } })); sheet(b.x, b.z, b.w - 0.4, b.d - 0.4, L.WATER_Y, still); }
  for (const p of L.SPRAY) sheet(p.x, p.z, p.w - 1.1, p.d - 1.1, p.y, pool); for (const c of L.CLARIFIERS) sheet(c.x, c.z, 0, 0, c.y, pool, c.r);

  { const f = own(fallingWater(ctx, L.FALL)); for (const p of L.SPILLS) { const m = new THREE.Mesh(f.geometry, f.material); m.position.set(p.x, 0, p.z); m.rotation.y = p.yaw; m.userData.noShadow = true; m.name = 'plant-fall'; group.add(m); } }

  // the pipe from the lake: out of the rock, over the pad on saddles, to the head of the fall
  { const p = own(new THREE.CylinderGeometry(PIPE.d / 2, PIPE.d / 2, 176, 20, 24, true).rotateZ(Math.PI / 2).translate(547 + 88, 2.1, 420)), sad = Array.from({ length: 14 }, (_, i) => ({ x: 554 + i * 12.8, z: 420 })), b = own(new THREE.BoxGeometry(0.7, 1.7, 2.6).translate(0, 0.6, 0));
    near.add(kit.one(partOf('lake-pipe', [{ geometry: geo(p, { box: true }), surface: 'steel' }]), { shadow: S, wear }), kit.many(partOf('saddle', [{ geometry: geo(b, { box: true }), surface: 'concrete' }]), sad, { shadow: S, wear })); stood.push({ n: 'saddle', part: partOf('saddle', [{ geometry: geo(b, { box: true }), surface: 'concrete' }]), places: sad, tile: 160 }); }

  // what grows
  const G = plants({ THREE, partOf, geo }), at = greenPlaces(); G.made.forEach(own);
  // leaf, frond, reed and twig thin with the distance (the kit's green.js). No plant has a far version: a trunk and its stems are drawn whole wherever the plant is
  for (const [n, tile] of [['palm', 150], ['tree', 150], ['reed', 120], ['bush', 150]]) { await ctx.breathe(); near.add(kit.many(G[n], at[n], { tile, thin: LEAVES, shadow: S, wear: GREEN_WEAR, cast: n === 'palm' || n === 'tree' ? undefined : false })); }
  await ctx.breathe();

  const veil = own(steam({ THREE, TSL, light, towers: L.FANS.map((f) => { const [x, y, z] = W(f.x, L.FAN.h + 2, f.z); return { x, y, z }; }) })); world.add(veil.mesh);
  const heightAt = (x, z) => land.at(x, z); const shade = new THREE.Group(); shade.matrixAutoUpdate = false; shade.matrix.copy(world.matrix); const onLand = S.ground(heightAt, kit.light, { step: 5, lift: 0.03 }); shade.add(onLand); near.add(shade); await ctx.breathe();
  for await (const g of own(await strewn(ctx, place, kit, leavings, { name: 'nuclear', floor: FLOORS.nuclear })).near(S)) near.add(g);

  const spill = own(lampPools(ctx, [...L.lampPlaces().map(({ x, z, yaw }) => ({ x: x + 1.75 * Math.sin(yaw), z: z + 1.75 * Math.cos(yaw), r: 15, k: 0.24 })), ...L.SITE.mast.map(({ x, z }) => ({ x, z, r: 58, k: 0.085 })), ...L.FANS.map((f) => ({ x: f.x, z: f.z + L.FAN.r + 7, r: 26, k: 0.12 })),
    ...L.CAR_LAMPS.map(([x, , z]) => ({ x, z, r: 8, k: 0.2 })), ...Array.from({ length: 47 }, (_, i) => ({ x: L.RACK.x0 + 6 + i * 24, z: L.RACK.z, r: 9, k: 0.12 }))])); group.add(spill.mesh);

  // the same from afar: the shade on the land with its level parts in few triangles
  const Sfar = { at: S.at, lampsOn: (P, N, U) => { const v = TSL.vec3(0).toVar(); TSL.If(U.night.greaterThan(0.35), () => { v.assign(S.lampsOn(P, N, U).add(Sfan.lampsOn(P, N, U)).add(Scar.lampsOn(P, N, U))); }); return v; } };
  const greens = [['palm', 150, 44], ['tree', 150, 48], ['reed', 120, 4], ['bush', 150, 3]].map(([n, tile, most]) => ({ n, part: G[n], places: at[n], tile, most, trunk: G.far[n] }));
  await ctx.breathe(); const far = await makeFar({ rest: pace(ctx.breathe, 2), ctx, kit, stood, greens, greenWear: GREEN_WEAR, wear: { ...wear, pipecoat: { ...WEAR.pipecoat, colour: [0.13, 0.25, 0.23] } }, shadow: Sfar, mats: { panes, panel: pv, warm, red }, linings }); owned.push(far);
  { const s = new THREE.Group(); s.matrixAutoUpdate = false; s.matrix.copy(world.matrix); const p = onLand.geometry.attributes.position; let row = 1; while (p.getZ(row) === p.getZ(0)) row++;
    const m = new THREE.Mesh(own(levelled(THREE, onLand.geometry, row, { x: S.center.x, z: S.center.z, r: S.radius })), onLand.material); m.name = onLand.name; m.renderOrder = onLand.renderOrder; m.userData.noShadow = true; s.add(m); far.group.add(s); }

  // nothing in it moves of itself, so all of it is left out of three's walk over the scene once it stands
  const eye = new THREE.Vector3(); let side = null; const tick = (dt, { camera }) => { if (side === null) group.children.forEach(freeze); side = sideOf(group.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld)), camera.fov, side); near.visible = side === 'near'; far.group.visible = !near.visible; };

  let tris = 0, draws = 0; group.traverse((o) => { if (o.isMesh) { const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); draws++; } });
  const b = (x, z, w, d) => ({ x, z, w, d });
  return { group, far: far.group, closeUp: [{ of: near, within: CLOSE_UP }], footprints: [b(0, -100, 1420, 660), ...L.BASINS.map((q) => b(q.x, q.z, q.w + 44, q.d + 44)), b(-30, 390, 80, 480), b(612, 380, 60, 440), b(480, 596, 260, 20)], tick,
    dispose() { owned.forEach((o) => o.dispose()); }, stats: { get side() { return side; }, near: true, tris: Math.round(tris), draws, bytes: S.bytes } };
}

// the lining of a basin: a ring of slabs down the slope the land was dug to (tools/hub-land.cjs: a smooth step, depth x 2.2 wide), a hand above it. The blue of
// the masks stains it from a little over the water down
// It is left out where a spillway or a pump house stands in the bank. few: for afar, the same faces with no cut along them but where it is left out
function lining(THREE, b, few = false) {
  const open = [...L.SPILLS.map((p) => ({ ...p, half: 13 })), ...L.INTAKES.map((p) => ({ ...p, half: 17 }))];
  const W = b.depth * 2.2, ss = (t) => t * t * (3 - 2 * t), prof = [[11, 0.02], [10.8, 0.16], [1.0, 0.16], [0.9, 0.55], [0.2, 0.55], [0.1, 0.2], ...[0.12, 0.25, 0.36, 0.44, 0.52, 0.66, 0.85].map((t) => [-W * t, -b.depth * ss(t) + 0.22])];
  const pos = [], uv = [], col = [], idx = [], sides = [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]]; let run = 0;   // out x, out z, along x, along z
  for (const [ox, oz, ax, az] of sides) { const half = (ox ? b.w : b.d) / 2, len = (ox ? b.d : b.w) / 2, n = Math.ceil(2 * len / 3), base = pos.length / 3; let v = 0;
    const gone = Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n * 2 - 1) * len, mx = b.x + ox * half + ax * a, mz = b.z + oz * half + az * a; return open.some((q) => Math.abs(q.x - mx) < (oz ? q.half : 12) && Math.abs(q.z - mz) < (oz ? 12 : q.half)); });
    const cuts = Array.from({ length: n + 1 }, (_, i) => i).filter((i) => !few || i === 0 || i === n || gone[i - 1] !== gone[i]), N = cuts.length;
    prof.forEach(([o, y], j) => { if (j) v += Math.hypot(o - prof[j - 1][0], y - prof[j - 1][1]); for (const i of cuts) { const a = (i / n * 2 - 1) * (len + o); pos.push(b.x + ox * (half + o) + ax * a, y, b.z + oz * (half + o) + az * a); uv.push(run + a, -v); const wet = y < -0.3 && y > -2.2 ? 1 - 0.55 * Math.abs(y + 0.9) : 0; col.push(y < 0.1 ? 0.85 : 1, 0, Math.max(0, wet), 1); } });
    for (let j = 0; j + 1 < prof.length; j++) for (let i = 0; i + 1 < N; i++) { if (gone[cuts[i]]) continue; const p = base + j * N + i, q = p + N; idx.push(p, q, p + 1, p + 1, q, q + 1); } run += 2 * len + 7; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// lamps for surfaces, as the kit's shadow has them (../../kit/shadow.js lampsOn): on as the sky darkens, gone at their reach
function lampSet({ vec3, float, dot, length, smoothstep }, lamps) {
  return (P, N, U) => { let sum = vec3(0); for (const l of lamps) { const v = vec3(...l.at).sub(P), d = length(v), k = smoothstep(l.reach, 0, d); sum = sum.add(vec3(...(l.colour || [1, 0.72, 0.42])).mul(l.power).mul(k.mul(k)).mul(dot(N, v.div(d.max(0.01))).mul(0.8).add(0.2).max(0)).div(d.mul(d).mul(0.06).add(1))); }
    return sum.mul(smoothstep(0.35, 0.8, U.night)); }; }
// how much of the gravel is left toward the rim of the pad: it thins into the sand in tongues and islands, over 10 to 40 m
const rim = ({ Fn, vec3, positionGeometry, min, smoothstep, mx_noise_float }) => Fn(() => { const [, x0, x1, z0, z1] = L.PAVING[0], q = positionGeometry.xz, d = min(min(q.x.sub(x0), q.x.negate().add(x1)), min(q.y.sub(z0), q.y.negate().add(z1)));
  return smoothstep(0, 9, d.sub(17).add(mx_noise_float(vec3(q.mul(0.014), 2)).mul(20)).add(mx_noise_float(vec3(q.mul(0.06), 5)).mul(9)).add(mx_noise_float(vec3(q.mul(0.37), 8)).mul(4))); })();

// the light each lamp lays on the ground after dusk: a soft round, one draw for all of them. places: [{ x, z, r: m, k: how strong }]
function lampPools({ THREE, TSL, light }, places) {
  const { Fn, float, vec3, uv, positionWorld, length, smoothstep, attribute, cameraPosition, mx_noise_float } = TSL, p = [], t = [], ks = [], idx = []; places.forEach(({ x: cx, z: cz, r, k: power }, i) => { for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(cx + u * r, 0.27, cz + v * r); t.push(u, v); ks.push(power); } const k = i * 4; idx.push(k, k + 2, k + 1, k, k + 3, k + 2); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setAttribute('aPower', new THREE.Float32BufferAttribute(ks, 1)); g.setIndex(idx);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 }); m.name = 'lamp-pools'; m.setupEnvironment = () => null;
  m.colorNode = Fn(() => { const d = length(uv()), k = smoothstep(1, 0, d), P = positionWorld, near = smoothstep(45, 6, length(P.sub(cameraPosition))), grain = float(1).add(mx_noise_float(vec3(P.xz.mul(6), 2)).mul(0.35).add(mx_noise_float(vec3(P.xz.mul(21), 4)).mul(0.6)).mul(near)); return vec3(1, 0.66, 0.36).mul(grain).mul(k.mul(k).mul(attribute('aPower', 'float'))).mul(smoothstep(0.35, 0.8, light.U.night)).mul(float(1).sub(light.haze(positionWorld))); })();
  const mesh = new THREE.Mesh(g, m); mesh.name = 'lamp-pools'; mesh.renderOrder = 3; mesh.userData.noShadow = true; return { mesh, dispose() { g.dispose(); m.dispose(); } };
}

// what use has done to the gravel: pairs of wheel lines between the roads, oil where things stand, paler places swept by wind. One sheet, a finger above it
function groundWear({ THREE, TSL, light }, shadow) {
  const { Fn, float, vec2, vec3, uv, positionWorld, abs, clamp, dot, length, mix, max, smoothstep, mx_noise_float } = TSL, [, x0, x1, z0, z1, top] = L.PAVING[0];
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, top + 0.012, (z0 + z1) / 2), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), p.getZ(i));
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -0.9 }); m.name = 'yard-wear'; m.setupEnvironment = () => null;
  const edge = rim(TSL), marks = Fn(() => { const q = uv(), bend = vec2(mx_noise_float(vec3(q.mul(0.021), 1)), mx_noise_float(vec3(q.mul(0.021), 7))).mul(5), e = q.add(bend); let ruts = float(0);
    for (const [ax, az, bx, bz] of L.TRACKS) { const dx = bx - ax, dz = bz - az, LL = dx * dx + dz * dz, a = e.sub(vec2(ax, az)), t = clamp(dot(a, vec2(dx, dz)).div(LL), 0, 1), d = length(a.sub(vec2(dx, dz).mul(t))); ruts = max(ruts, smoothstep(0.55, 0.15, abs(d.sub(1.1)).min(abs(d.sub(3.1)).add(0.12)))); ruts = max(ruts, smoothstep(5, 0, d).mul(0.35)); }
    const oil = smoothstep(0.42, 0.62, mx_noise_float(vec3(q.mul(0.13), 3)).add(mx_noise_float(vec3(q.mul(0.6), 4)).mul(0.25))).mul(smoothstep(0.0, 0.4, mx_noise_float(vec3(q.mul(0.013), 9)))), sand = smoothstep(0.1, 0.6, mx_noise_float(vec3(q.x.mul(0.011), q.y.mul(0.024), 5)).add(mx_noise_float(vec3(q.mul(0.09), 6)).mul(0.3)));
    return vec3(ruts.mul(mx_noise_float(vec3(q.mul(0.3), 2)).mul(0.4).add(0.75)), oil, sand); });
  m.colorNode = Fn(() => { const k = marks(), P = positionWorld, alb = mix(mix(vec3(0.52, 0.33, 0.21), vec3(0.23, 0.18, 0.14), k.x), vec3(0.06, 0.05, 0.045), k.y), N = vec3(0, 1, 0), s = shadow.at(P, N); const U = light.U, lampy = shadow.lampsOn(P, N, U).mul(alb); const sky = light.shadeOf(P); return light.fog(alb.mul(vec3(U.oAmb).mul(sky.y).add(vec3(U.sunCol).mul(U.oSun).mul(vec3(U.toSun).y.max(0)).mul(sky.x).mul(s))).add(lampy), P); })();
  m.opacityNode = Fn(() => { const k = marks(); return max(max(k.x.mul(0.62), k.y.mul(0.6)), k.z.mul(0.42)).mul(edge); })();
  const mesh = new THREE.Mesh(g, m); mesh.name = 'yard-wear'; mesh.renderOrder = 1; mesh.userData.noShadow = true; return { mesh, dispose() { g.dispose(); m.dispose(); } };
}
