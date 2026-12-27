// app/home/world/areas/loop_bridge/index.js: THE ROAD BRIDGE over the small river: a concrete through arch of the 1930s with steel hangers, the one built thing on its road.
// Its shape and every size: ./shape.js. The area's frame: the origin is the middle of the deck ON the tar (place.y is the tar's height in the world), +z along the road.
// The tar is not made here: the slab's top is a little under it. No lamps: the road is dark at night.
//
//   place   span, rise, drop (metres, each may be left out: shape.js), ground: how far apart the points of the shadow's sheet on the land stand, 2.5 m if left out;
//           false for no such sheet
//
// NEAR AND FAR. The far version is there from the start: two draws, no shadow picture. The near one, and the bridge's own sun shadow, are made when someone comes within reach.
// Both wear the same two surfaces with the same stains, so they are one colour at the swap. The concrete wears the kit's plaster, in concrete's colour: the scan of boards reads as old timber at this size.
import { yawOf } from '../plan.js';
import { Mesher, pace } from '../aqueduct/mesh.js';
import { sizesOf, shapeOf, TAR } from './shape.js';

const SWAP = 700, BANK = 3;   // m; the foot of the walls is about this far down in the bank, so the dirt on them is counted from there
// pale old concrete, rain run dark down it; and steel in a grey-green that has faded
const wearOf = ({ drop }) => ({
  concrete: { as: 'adobe', colour: [0.40, 0.365, 0.31], tint: [1.12, 1.12, 1.12], streak: 0.45, dust: 0.2, stain: 'water', wear: 0.3, relief: 0.35, low: [2.2, 0.5], base: BANK - drop },
  painted: { colour: [0.225, 0.285, 0.225], rust: 0.2, wear: 0.25, dust: 0.2, streak: 0.25, low: [0, 0], rough: 0.15, metal: 0.05, stain: 'rust' },
});

export async function build(ctx, place, kit) {
  if (!kit) throw new Error('the road bridge needs the kit');
  const { THREE } = ctx, size = sizesOf(place), wear = wearOf(size), rest = pace(ctx.breathe, 1), group = new THREE.Group(), geos = [], stats = { tris: 0, draws: 0 };
  group.position.set(place.x, place.y, place.z); group.rotation.y = yawOf(place); group.updateMatrixWorld(true);
  const partFrom = (made, name) => { const m = new Mesher(); m.sets = made.sets; const part = m.part(kit, name); geos.push(...part.prims.map((p) => p.geometry)); return part; };
  const count = (o) => { let tris = 0, draws = 0; o.traverse((m) => { if (m.isMesh) { const g = m.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; draws++; } }); return { tris: Math.round(tris), draws }; };

  const far = kit.one(partFrom(await shapeOf(size, { lite: true, rest }), 'loop-bridge-far'), { wear: Object.fromEntries(Object.entries(wear).map(([k, w]) => [k, { ...w, far: true }])) });
  Object.assign(stats, count(far)); stats.far = count(far);

  const near = async () => {
    const made = await shapeOf(size, { rest }); await ctx.breathe(); if (!ctx.alive()) return null;
    const g = new THREE.Group(), mid = new THREE.Vector3(0, (size.rise - size.drop) / 2, 0).applyMatrix4(group.matrixWorld), radius = Math.hypot(size.long / 2, size.wide / 2, (size.rise + size.drop) / 2) + 2, S = kit.shadow({ center: mid, radius, size: 2048 });
    g.name = 'loop-bridge-near'; g.visible = false; group.add(g);   // hidden, but standing in its place while its shadow is drawn; the loader takes it from here
    const part = partFrom(made, 'loop-bridge'); await ctx.breathe(); if (!ctx.alive()) return null;
    g.add(kit.one(part, { shadow: S, wear }));
    // the shadow of the ribs, the hangers and the rails on the tar: the shadow's own material on a flat sheet over the deck, since the tar knows nothing of this place
    const flat = new THREE.PlaneGeometry(TAR + 0.04, size.end * 2).rotateX(-Math.PI / 2), onTar = S.ground(() => place.y, kit.light, { step: 20 }); geos.push(flat); onTar.geometry = flat; onTar.position.y = 0.03; onTar.name = 'loop-bridge-shadow-on-tar'; g.add(onTar);
    // and on the river's banks. That sheet is in the world's metres; what of its square lies outside the shadow's round is left out
    if (place.ground !== false) { await ctx.breathe(); if (!ctx.alive()) return null;
      const world = new THREE.Group(), sheet = S.ground(ctx.land.at, kit.light, { step: place.ground ?? 2.5 }), p = sheet.geometry.attributes.position, ix = sheet.geometry.index.array, keep = [], inside = (i) => Math.hypot(p.getX(i) - mid.x, p.getZ(i) - mid.z) < radius;
      for (let i = 0; i < ix.length; i += 3) if (inside(ix[i]) || inside(ix[i + 1]) || inside(ix[i + 2])) keep.push(ix[i], ix[i + 1], ix[i + 2]);
      sheet.geometry.setIndex(keep); world.name = 'world-metres'; world.matrixAutoUpdate = false; world.matrix.copy(group.matrixWorld).invert(); world.add(sheet); g.add(world); }
    await kit.ready(); if (!ctx.alive()) return null;
    Object.assign(stats, count(g)); return g; };

  const footprints = [{ x: 0, z: 0, w: size.wide, d: size.long }];   // the ground under the deck too: nothing grows up into it
  return { group, far, near, swap: place.swap || SWAP, footprints, tick: null, dispose() { geos.forEach((q) => q.dispose()); }, stats };
}
