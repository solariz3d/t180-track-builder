// app/home/world/areas/rim_bridges/index.js: THE BRIDGE OVER THE NOTCH, on the south half of the rim: a straight, level steel box on slanting legs. Its shape is assets/rim_bridges/notch.glb
// (tools/blender/rim_bridges/notch.py), its line way.js, its tar deck.js. Not in plan.js yet: the rock has no seats for it (way.js SEATS).
// The far one is there from the start; the near one is made when someone comes within reach, and its own sun shadow with it. The area's frame is the world's, moved to the place's middle and not turned.
import { openRoads } from '../../hub/roads_surface.js';
import { NOTCH, SEATS, straight } from './way.js';
import { layTar } from './deck.js';

const WEAR = { concrete: { tint: [1.45, 1.50, 1.55], streak: 0.6, dust: 0.14, stain: 'water', wear: 0.2 }, rail: { as: 'painted', colour: [0.115, 0.105, 0.095], rust: 0.08, wear: 0.1, dust: 0.1, metal: 0.2 },
  steel: { as: 'painted', colour: [0.105, 0.075, 0.060], rust: 0.03, wear: 0.05, dust: 0.12, streak: 0.5, low: [0, 0], rough: 0.25, metal: 0.05, stain: 'rust' },   // the box: steel left to rust shut, long ago
  leg: { as: 'concrete', tint: [1.95, 2.02, 2.05], streak: 0.75, dust: 0.08, stain: 'rust', wear: 0.05 } };   // the legs: an old pale coat with rust running down it

export async function build(ctx, place, kit) {
  if (!kit) throw new Error('the rim\'s bridge needs the kit');
  const { THREE } = ctx, group = new THREE.Group(), owned = [], roads = openRoads(), N = NOTCH, way = straight(N.A, N.B, N.y, N.w), made = { way, from: N.from, to: N.to }, m = way.at(N.mid), stats = { tris: 0 }; owned.push(roads);
  const [shapes] = await Promise.all([kit.load('rim_bridges/notch.glb'), roads.ready()]), at = [m.x - place.x, m.y - place.y, m.z - place.z], yaw = Math.atan2(-m.t[1], m.t[0]), far = Object.fromEntries(Object.entries(WEAR).map(([k, w]) => [k, { ...w, far: true }]));
  const whole = (name, part, S, wear, step) => { const g = new THREE.Group(), tar = layTar({ THREE, light: kit.light, look: roads.look, S, made, step }); owned.push(...tar.userData.owned); tar.position.set(-place.x, -place.y, -place.z); g.name = name; g.add(kit.one(part, { at, yaw, shadow: S, wear }), tar); return g; };
  const away = whole('rim-notch-far', shapes.notch_far, null, far, 8); stats.tris = stats.far = shapes.notch_far.tris;
  const near = async () => { group.updateMatrixWorld(true); const S = kit.shadow({ center: new THREE.Vector3(m.x, m.y - 38, m.z), radius: 230, size: 3072 }), g = whole('rim-notch-near', shapes.notch, S, WEAR, 2.5); g.visible = false; await ctx.breathe(); if (!ctx.alive()) return null;
    group.add(g); group.updateMatrixWorld(true); await kit.ready(); if (!ctx.alive()) return null; stats.tris = shapes.notch.tris; return g; };
  const feet = SEATS.map(({ s: [a, b], v: [c, d] }) => { const f = way.at((a + b) / 2); return { x: f.x - place.x, z: f.z - place.z, r: Math.max(b - a, d - c) / 2 + 1 }; });
  return { group, far: away, near, swap: place.swap, footprints: feet, tick: null, dispose() { owned.forEach((o) => o.dispose()); }, stats };
}
