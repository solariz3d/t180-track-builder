// app/home/world/areas/grandstand/index.js: THE GRANDSTAND: rows cut up the sunlit side of a butte, 24 bays of 14 m, under a long thin roof that comes out of the
// cliff. The shapes are tools/blender/grandstand/*.py's; this file sets them down. What build() is given and returns: ../index.js. Where it stands: ../plan.js.
import { placer } from './dress.js';

export const BAY = 14, BAYS = 24, DOORS = [2, 6, 10, 13, 17, 21];   // m; how many; the bays whose walks have tunnels into the rock
const xs = Array.from({ length: BAYS }, (_, i) => (i - (BAYS - 1) / 2) * BAY), END = BAYS * BAY / 2;

export async function build(ctx, place, kit) {
  const group = new ctx.THREE.Group(); if (!kit) return { group, footprints: [], tick: null, dispose() {}, stats: { tris: 0, draws: 0, bytes: 0 } };
  const P = placer(ctx, place, kit, group), stand = await kit.load('grandstand/stand.glb');
  const at = (list) => list.map((x) => ({ x, y: 0, z: 0 }));

  const far = new ctx.THREE.Group();
  far.add(P.many(stand.bay_far, at(xs), { tile: 1000 }), P.many(stand.roof_far, at(xs), { tile: 1000 }), P.many(stand.wing_far, [{ x: END, y: 0, z: 0 }, { x: -END, y: 0, z: 0 }], { tile: 1000 }), P.one(stand.box_far));

  const near = async () => {
    const g = new ctx.THREE.Group(), S = kit.shadow({ center: P.world(0, 45, 70), radius: 215, size: 2048 });
    const plain = xs.filter((_, i) => !DOORS.includes(i)), doors = xs.filter((_, i) => DOORS.includes(i));
    g.add(P.many(stand.bay, at(plain), { far: stand.bay_far, farAt: 330, tile: 56, shadow: S }), P.many(stand.bay_door, at(doors), { far: stand.bay_far, farAt: 330, tile: 56, shadow: S }));
    g.add(P.many(stand.roof, at(xs), { far: stand.roof_far, farAt: 420, tile: 112, shadow: S }), P.one(stand.box, { far: stand.box_far, farAt: 500, shadow: S }));
    for (const s of [-1, 1]) g.add(P.one(stand.wing, { at: [s * (END + 0.3), 0, 0], far: stand.wing_far, farAt: 600, shadow: S }));
    group.add(g); g.visible = false;
    P.inWorld(S.ground(ctx.land.at, kit.light, { step: 3 }));
    await kit.ready();
    return g; };

  const tris = (p, n = 1) => p.tris * n;
  return { group, far, near, footprints: [{ x: 0, z: 70, w: 350, d: 190 }], tick: null, dispose() {},
    stats: { tris: tris(stand.bay, BAYS) + tris(stand.roof, BAYS) + tris(stand.wing, 2) + tris(stand.box), farTris: tris(stand.bay_far, BAYS) + tris(stand.roof_far, BAYS), draws: 60, bytes: 1.6e6 } };
}
