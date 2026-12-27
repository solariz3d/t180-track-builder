// app/home/world/areas/base/index.js: THE HIDDEN AIRFIELD on its dry lake: hangars half in the rock, one door ajar with light in it, a runway, a tower, radar,
// bunkers, two fences and a guard post. Invented, and nobody's. The shapes are tools/blender/base/*.py's, the places layout.js's; this file sets them down.
// The contract: ../index.js.
import { placer, WEAR } from '../grandstand/dress.js';
import { askFor } from '../../again.js';
import { pace } from '../aqueduct/mesh.js';
import { makeFar, setBack } from './far.js';
import { buildFace, FACE_Z } from './face.js';
import { doorSkin, DOOR_WEAR } from './doors.js';
import { strewn } from '../../props/index.js';
import { field, floorOver, STREWN } from './field.js';
import { buildGround } from './ground.js';
import { PLACES } from './layout.js';
import { toLocal, toWorld } from '../plan.js';
import { grainOf } from '../../kit/surface.js';

const BIG = ['hangar', 'hangar_room', 'hangar_shut', 'hangar_doors', 'leaf_back', 'leaf_front', 'ctower', 'radar', 'watertank', 'bunker'], SHOW = [...BIG, 'tanks', 'mast', 'gatehouse', 'hut', 'flood', 'fence'];   // SHOW: what is still drawn from beyond the swap
// metres at which a part gives way to its far copy: the bigger it is, the later
const FAR_AT = { hangar: 700, hangar_room: 700, hangar_shut: 600, hangar_doors: 420, leaf_back: 420, leaf_front: 420, inside: 420, ctower: 500, radar: 420, watertank: 420, bunker: 300, tanks: 300, mast: 260, gatehouse: 260, hut: 220, truck: 140, tug: 90, bowser: 130, stores: 90, flood: 160, windsock: 120, fence: 70 };

const DOOR = /^(hangar_doors|leaf_back|leaf_front)$/;

// the kit's scans the ground is painted with, colour only; asked for at once, and there before the ground is shown
const SCANS = ['clay', 'concrete', 'asphalt'], KIT = new URL('../../assets/kit/', import.meta.url);
async function scansOf(kit) {
  const r = await askFor(new URL('surfaces.json', KIT)); if (!r.ok) throw new Error(`base: surfaces.json answered ${r.status}`);
  const table = await r.json(), out = Object.fromEntries(SCANS.map((name) => [name, grainOf({ base: KIT, table, name })])); await Promise.all(SCANS.map((name) => out[name].ready)); await kit.send(SCANS.map((name) => out[name].pic)); return out;
}

// the dust sheet is lit by the room's lamps, so its folds show; the glow its surface has by itself is turned down
const SHEET = { roomcanvas: { emissive: [0.075, 0.053, 0.031] }, roomsteel: { rust: 0.03 } };
// the fuel tanks are painted every few years: runs down their plates and dirt, and next to no rust. By the kit's rule for rust every seam of theirs broke out in spots
const TANKS = { white: { rust: 0.02, wear: 0.18, streak: 0.9, dust: 0.3 } };

export async function build(ctx, place, kit) {
  let doors = null, afar = null, behind = null, things = null; const { THREE } = ctx, scans = kit ? await scansOf(kit) : {}, group = new THREE.Group(), face = await buildFace(ctx, pace(ctx.breathe, 2)), ground = buildGround(ctx, place, scans), stats = { tris: face.tris + ground.tris, draws: 0, bytes: 0 }, rock = face.mesh.material; group.add(ground.group);
  const dispose = () => { for (const g of [face.mesh, ground.group]) g.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); rock.dispose(); if (afar) afar.dispose(); if (behind) behind.dispose(); for (const n in scans) scans[n].dispose(); if (doors) doors.dispose(); if (things) things.dispose(); };
  const footprints = [{ x: 60, z: -500, w: 800, d: 260 }, { x: 0, z: 40, w: 2640, d: 60 }, { x: -120, z: 560, w: 60, d: 120 }];
  if (!kit) { group.add(face.mesh); return { group, footprints, tick: null, dispose, stats }; }
  const P = placer(ctx, place, kit, group), [a, b] = await Promise.all([kit.load('base/buildings.glb'), kit.load('base/yard.glb')]), parts = { ...b, ...a }, board = setBack(parts.hangar_shut_far); parts.hangar_shut_far = board;
  for (const [name, list] of Object.entries(PLACES)) { if (!parts[name]) throw new Error(`base: no part "${name}" in the files`); stats.tris += parts[name].tris * list.length; }

  behind = board.prims.find((p) => p.surface === 'steel').geometry; doors = doorSkin(ctx, place);
  afar = await makeFar({ ctx, kit, parts, places: Object.fromEntries(SHOW.map((n) => [n, PLACES[n]])), wear: WEAR, shine: P.shine, doors: { is: DOOR, wear: DOOR_WEAR, skin: doors.skin }, face: face.mesh, rest: pace(ctx.breathe, 2) });
  things = await strewn(ctx, place, kit, field, { name: 'base', floor: floorOver((x, z) => { const q = toWorld(place, x, z); return ctx.land.floorAt(q[0], q[1]) - place.y; }) }); stats.tris += things.tris;
  const near = async () => {
    const g = new THREE.Group(), door = PLACES.inside[0]; g.add(face.mesh);
    const S = kit.shadow({ center: P.world(60, 12, -430), radius: 330, size: 2048, lamps: P.lamps([
      { at: [door.x, 13, -585], colour: [1, 0.82, 0.58], power: 9, reach: 95 }, { at: [door.x, 12, -556], colour: [1, 0.82, 0.58], power: 6, reach: 60 },
      ...PLACES.flood.map((f) => ({ at: [f.x + 1.2 * Math.sin(f.yaw), 10.6, f.z + 1.2 * Math.cos(f.yaw)], colour: [1, 0.74, 0.45], power: 9, reach: 42 })), { at: [-120, 5.4, 548], colour: [1, 0.8, 0.55], power: 5, reach: 24 },
      // two old yard lamps left turned to the rock between the vaults
      ...[-63, 183].map((x) => ({ at: [x, 3, FACE_Z + 22], colour: [1, 0.62, 0.32], power: 26, reach: 95 }))]) });
    for await (const q of things.near(S)) g.add(q);
    for (const [n, list] of Object.entries(PLACES)) if (!STREWN.includes(n)) g.add(P.many(parts[n], list, { far: parts[n + '_far'], farAt: FAR_AT[n] || 60, tile: BIG.includes(n) ? 400 : 90, shadow: S, wear: n === 'inside' ? SHEET : n === 'tanks' ? TANKS : DOOR.test(n) ? DOOR_WEAR : null }));
    doors.on(g); face.light(S, place.y);
    // the yard's lamps light the rock from afar too, from when the near one is first drawn: by then that material is compiled, and no frame waits for it
    face.mesh.onBeforeRender = () => { afar.face.material = face.mesh.material; };
    // the shade on the land goes well under the floor of the open vault (76 m wide, from its door line to 60 m in): a hair under it, it would show through from a few metres off
    const roomed = (x, z) => { const [a, b] = toLocal(place, x, z); return PLACES.hangar_room.some((q) => Math.abs(a - q.x) < 38 && b < q.z + 28 && b > q.z - 60); };
    P.inWorld(S.ground((x, z) => ctx.land.at(x, z) - (roomed(x, z) ? 0.5 : 0), kit.light, { step: 5 })); g.visible = false; group.add(g); await kit.ready(); return g; };
  return { group, far: afar.group, near, footprints, tick: null, dispose, stats: { ...stats, draws: 140, bytes: 8.6e6 } };
}
