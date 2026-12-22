// app/home/world/areas/grandstand/dress.js: WHAT THE STAND AND THE AIRFIELD ARE MADE OF, and how their pieces are set down. Both areas use it.
//
//   WEAR            the kit's surface for each material name the shapes carry (kit/README.md has the options)
//   placer(ctx, place, kit, group)
//     .one(part, opts) .many(part, places, opts)     as the kit's, with WEAR on and the lamps lit; opts.wear adds to it
//     .inWorld(object)      hangs something made in the world's own metres (the kit's shadow on the land) in the area's turned group
//     .world(x, y, z)       a point of the area in the world
//     .lamps(list)          the kit's lamp list from the area's own metres
import { toWorld, yawOf } from '../plan.js';

const ROCK = { low: [0, 0], dust: 0.6, streak: 0.12, wear: 0.4, wearCol: [0.62, 0.36, 0.23] };   // freshly cut rock: paler and flatter than the wall, dust on every tread
export const WEAR = {
  concrete: { low: [0, 0], dust: 0.5, streak: 0.6 }, boards: { as: 'concrete', low: [0, 0], dust: 0, streak: 0.15, tint: [0.92, 0.92, 0.92] },
  sandstone: { ...ROCK, tint: [1.02, 1.12, 1.15] }, rockpale: { as: 'sandstone', ...ROCK, tint: [1.22, 1.62, 1.85] }, rockdark: { as: 'sandstone', ...ROCK, tint: [0.72, 0.68, 0.7] },
  cutrock: { as: 'sandstone', low: [0, 0], dust: 0, streak: 0.4, tint: [1.08, 1.25, 1.3] },
  timber: { low: [0, 0], dust: 0.2, streak: 0, tint: [2.0, 1.75, 1.4] }, sand: { low: [0, 0] }, steel: { low: [0, 0] }, painted: { low: [0, 0], metal: 0.4, rust: 0.25 },
  solar: { as: 'painted', low: [0, 0], tint: [0.05, 0.075, 0.13], rough: -0.45, metal: 0.25, rust: 0, wear: 0, streak: 0, dust: 0.12, relief: 0.1 },
  glass: { as: 'painted', low: [0, 0], tint: [0.05, 0.075, 0.08], rough: -0.55, metal: 0.55, rust: 0, wear: 0, streak: 0.2, dust: 0, relief: 0.05 },
  white: { as: 'painted', low: [0, 0], tint: [1.45, 1.42, 1.36], rust: 0.12, streak: 0.55 }, rust: { as: 'steel', low: [0, 0], tint: [1.7, 1.35, 1.1] },
  canvas: { as: 'adobe', low: [0, 0], tint: [0.62, 0.86, 0.9], relief: 0.4, streak: 0.2 }, rubber: { as: 'asphalt', tint: [0.55, 0.55, 0.55], dust: 0.5 },
  signface: { as: 'painted', low: [0, 0], tint: [1.5, 1.2, 0.35], rust: 0.3 }, mesh: { as: 'painted', low: [0, 0], metal: 0.4, twoSided: true },
  gravel: { low: [0, 0] }, asphalt: { low: [0, 0] }, adobe: { low: [0, 0] }, lamp: { as: 'painted' }, redlamp: { as: 'painted' },
};

export function placer(ctx, place, kit, group) {
  const { THREE } = ctx, world = (x, y, z) => { const q = toWorld(place, x, z); return [q[0], place.y + y, q[1]]; };
  // stood in its place at once: the kit takes a place's shadow before the loader sets the group down
  group.position.set(place.x, place.y, place.z); group.rotation.set(0, yawOf(place), 0); group.updateMatrixWorld(true);
  const back = new THREE.Group(); back.matrixAutoUpdate = false; back.matrix.copy(group.matrixWorld).invert(); group.add(back);
  const shine = { lamp: kit.glow([1, 0.86, 0.66], { power: 5 }), redlamp: kit.glow([1, 0.06, 0.03], { power: 6 }) };
  const lit = (o) => { o.traverse((m) => { if (!m.isMesh) return; const s = m.name.slice(m.name.lastIndexOf('-') + 1); if (shine[s]) { m.material = shine[s]; m.userData.noShadow = true; } }); return o; };
  const wear = (more) => { if (!more) return WEAR; const w = { ...WEAR }; for (const k in more) w[k] = { ...WEAR[k], ...more[k] }; return w; };
  return { world, shine,
    one: (part, o = {}) => lit(kit.one(part, { ...o, wear: wear(o.wear) })), many: (part, places, o = {}) => lit(kit.many(part, places, { ...o, wear: wear(o.wear) })),
    inWorld: (o) => { back.add(o); return o; }, lamps: (list) => list.map(({ at, ...l }) => ({ at: world(...at), ...l })) };
}
