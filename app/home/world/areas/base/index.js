// app/home/world/areas/base/index.js: THE HIDDEN AIRFIELD on its dry lake: hangars half in the rock, one door ajar with light in it, a runway, a tower, radar,
// bunkers, two fences and a guard post. Invented, and nobody's. The shapes are tools/blender/base/*.py's, the places layout.js's; this file sets them down.
// The contract: ../index.js.
import { placer } from '../grandstand/dress.js';
import { buildFace } from './face.js';
import { buildGround } from './ground.js';
import { PLACES } from './layout.js';

const BIG = ['hangar', 'hangar_doors', 'hangar_shut', 'ctower', 'radar', 'watertank', 'bunker'], SHOW = [...BIG, 'tanks', 'mast', 'gatehouse', 'hut'];   // SHOW: what is still drawn from beyond the swap
// metres at which a part gives way to its far copy: the bigger it is, the later
const FAR_AT = { hangar: 700, hangar_doors: 700, hangar_shut: 600, inside: 420, ctower: 500, radar: 420, watertank: 420, bunker: 300, tanks: 300, mast: 260, gatehouse: 260, hut: 220, truck: 140, tug: 90, bowser: 130, stores: 90, flood: 160, windsock: 120, fence: 70 };

export async function build(ctx, place, kit) {
  const { THREE } = ctx, group = new THREE.Group(), face = buildFace(ctx), ground = buildGround(ctx), stats = { tris: face.tris + ground.tris, draws: 0, bytes: 0 }; group.add(face.mesh, ground.group);
  const dispose = () => { for (const g of [face.mesh, ground.group]) g.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); };
  const footprints = [{ x: 60, z: -500, w: 800, d: 260 }, { x: 0, z: 40, w: 2640, d: 60 }, { x: -120, z: 560, w: 60, d: 120 }];
  if (!kit) return { group, footprints, tick: null, dispose, stats };
  const P = placer(ctx, place, kit, group), [a, b] = await Promise.all([kit.load('base/buildings.glb'), kit.load('base/yard.glb')]), parts = { ...b, ...a };
  for (const [name, list] of Object.entries(PLACES)) { if (!parts[name]) throw new Error(`base: no part "${name}" in the files`); stats.tris += parts[name].tris * list.length; }

  const far = new THREE.Group(); for (const n of SHOW) far.add(P.many(parts[n + '_far'] || parts[n], PLACES[n], { tile: 4000 }));
  const near = async () => {
    const g = new THREE.Group(), door = PLACES.hangar[0];
    const S = kit.shadow({ center: P.world(60, 12, -430), radius: 330, size: 2048, lamps: P.lamps([
      { at: [door.x, 13, -585], colour: [1, 0.82, 0.58], power: 9, reach: 95 }, { at: [door.x, 12, -556], colour: [1, 0.82, 0.58], power: 6, reach: 60 },
      ...PLACES.flood.map((f) => ({ at: [f.x + 1.2 * Math.sin(f.yaw), 10.6, f.z + 1.2 * Math.cos(f.yaw)], colour: [1, 0.74, 0.45], power: 9, reach: 42 })), { at: [-120, 5.4, 548], colour: [1, 0.8, 0.55], power: 5, reach: 24 }]) });
    for (const [n, list] of Object.entries(PLACES)) g.add(P.many(parts[n], list, { far: parts[n + '_far'], farAt: FAR_AT[n] || 60, tile: BIG.includes(n) ? 400 : 90, shadow: S }));
    P.inWorld(S.ground(ctx.land.at, kit.light, { step: 4 })); g.visible = false; group.add(g); await kit.ready(); return g; };
  return { group, far, near, footprints, tick: null, dispose, stats: { ...stats, draws: 140, bytes: 4.4e6 } };
}
