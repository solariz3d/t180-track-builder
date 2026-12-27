// app/home/world/areas/grandstand/index.js: THE GRANDSTAND: rows cut up the sunlit side of a butte, 24 bays of 14 m, under a long thin roof that comes out of the
// cliff; its tower, masts, tunnels and trackside; and, beyond the land's edge, the far city. The shapes are tools/blender/grandstand/*.py's, the places
// layout.js's; this file sets them down. What build() is given and returns: ../index.js. Where it stands: ../plan.js.
import { placer, grains, standWear, rockFace } from './dress.js';
import { makeFar } from './far.js';
import { pace } from '../aqueduct/mesh.js';
import { heightsAhead } from '../../kit/shadow.js';
import { buildCity } from './city.js';
import { XS, END, DOORS, PLACES, GREEN, STRIPS, NIGHT } from './layout.js';
import { buildFloor } from './floor.js';

const FAR_AT = { tower: 520, mast: 300, portal: 160, kiosk: 160, gantry: 260, marshal: 120, barrier: 90, bench: 70 };

export async function build(ctx, place, kit) {
  const { THREE } = ctx, group = new THREE.Group(); if (!kit) return { group, footprints: [], tick: null, dispose() {}, stats: { tris: 0, draws: 0, bytes: 0 } };
  const P = placer(ctx, place, kit, group), [stand, track, G] = await Promise.all([kit.load('grandstand/stand.glb'), kit.load('grandstand/track.glb'), grains(['sand', 'gravel', 'clay', 'timber', 'sandstone', 'concrete'])]), rest = pace(ctx.breathe, 2), city = await buildCity(ctx, rest); P.inWorld(city.group); await kit.send(Object.values(G).map((g) => g.pic)); const floor = await buildFloor(ctx, place, ctx.land.local(place), G, rest); await rest(); const own = standWear(ctx, place, kit, G); group.add(floor.group); await rest();   // the floor's last piece, the wear and the far shapes were one go of 30 ms
  for (const n of Object.keys(PLACES)) if (!track[n]) throw new Error(`grandstand: no part "${n}" in the file`);
  const at = (list) => list.map((x) => ({ x, y: 0, z: 0 })), ends = [{ x: END + 0.3, y: 0, z: 0 }, { x: -END - 0.3, y: 0, z: 0 }];

  const shade = (size) => kit.shadow({ center: P.world(0, 45, 95), radius: 245, size, lamps: P.lamps(NIGHT) }), away = await makeFar({ rest, ctx, kit, P, stand, track, own, S: shade(1024) }), far = away.group; far.add(floor.light); group.add(far);   // in its place at once, for its shadow is drawn before the loader puts it there

  // the close version comes in while he flies there, so it too is made a piece at a time; its shadow is on hold till all of it stands (kit/index.js ready)
  const near = async () => {
    const g = new THREE.Group(), S = shade(2048); S.hold = true; await rest();
    const plain = XS.filter((_, i) => !DOORS.includes(i)), doors = XS.filter((_, i) => DOORS.includes(i));
    g.add(P.many(stand.bay, at(plain), { far: stand.bay_far, farAt: 330, tile: 56, shadow: S })); await rest(); g.add(P.many(stand.bay_door, at(doors), { far: stand.bay_far, farAt: 330, tile: 56, shadow: S }));
    await rest(); g.add(P.many(stand.roof, at(XS), { far: stand.roof_far, farAt: 420, tile: 112, shadow: S })); await rest(); g.add(P.one(stand.box, { far: stand.box_far, farAt: 500, shadow: S })); await rest(); g.add(P.many(stand.wing, ends, { far: stand.wing_far, farAt: 600, tile: 60, shadow: S }));
    await rest(); g.add(P.many(stand.tuft, GREEN, { thin: true, tile: 40, shadow: S }));   // no far tuft: its blades thin with the distance
    for (const [n, list] of Object.entries(PLACES)) { await rest(); g.add(P.many(track[n], list, { far: track[n + '_far'], farAt: FAR_AT[n], tile: 60, shadow: S })); }
    await rest(); g.add(P.many(stand.strip, STRIPS, { tile: 400, cast: false })); await rest(); const face = own.face(S); await rest(); g.add(rockFace(ctx, face)); await rest(); own.on(g, S); await rest(); g.add(floor.marks, await floor.solids(S, kit, rest)); await rest();
    const ground = await heightsAhead(ctx.land.at, S.center.x, S.center.z, S.radius, 5, rest); P.inWorld(S.pools(ground, kit.light, { step: 5 })); await rest(); g.visible = false; group.add(g); P.inWorld(S.ground(ground, kit.light, { step: 5 })); S.hold = false; await kit.ready(); return g; };

  const n = XS.length, tris = city.tris + n * (stand.bay.tris + stand.roof.tris) + 2 * stand.wing.tris + stand.box.tris + Object.entries(PLACES).reduce((s, [k, l]) => s + track[k].tris * l.length, 0);
  return { group, far, near, footprints: [{ x: 0, z: 90, w: 360, d: 270 }, { x: -222, z: 166, w: 50, d: 40 }], tick: null, dispose() { city.dispose(); floor.dispose(); away.dispose(); own.dispose(); for (const k in G) G[k].dispose(); }, stats: { tris, draws: 110, bytes: 3.6e6 } };
}
