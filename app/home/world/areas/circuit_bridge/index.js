// app/home/world/areas/circuit_bridge/index.js: THE BRIDGE OVER THE DIVE. The race circuit crosses itself here: the upper road runs along the lip of the shelf, and 27 m under it the same road drops
// through a cutting to the floor. The shape and every size: ./shape.js. The area's frame: the origin is the middle of the crossing ON the upper tar, +z the way the lap runs.
// The tar is not made here, neither the upper nor the lower; the slab's top is a little under it.
//
// NEAR AND FAR. The far version is there from the start, one draw a surface. The near one is made when someone comes within reach, and with it the bridge's own sun shadow, which falls on three things: the
// deck, the cutting's rock, and the road below, if one lies there.
import { yawOf } from '../plan.js';
import { laid } from '../circuit/laid.js';
import { Mesher, pace } from '../aqueduct/mesh.js';
import { sizesOf, shapeOf, SPAN, DROP, WAY } from './shape.js';

const SWAP = 900, IRON = { file: 'props_spans/spans.glb', sheet: 'props_spans/spans' };   // m
// steel under a faded pale grey paint, so it stands out against red rock; concrete as the dam's, run dark by rain
const WEAR = { painted: { colour: [0.50, 0.53, 0.50], rust: 0.04, wear: 0.12, dust: 0.08, streak: 0.3, low: [0, 0], rough: 0.2, metal: 0.05, stain: 'rust' }, concrete: { as: 'adobe', colour: [0.40, 0.365, 0.31], tint: [1.12, 1.12, 1.12], streak: 0.45, dust: 0.2, stain: 'water', wear: 0.3, relief: 0.35, low: [0, 0] } };

// the road that passes under the middle: its line [x, z, height] for some way to either side, and its width; null where none does
export function roadUnder(place, roads = []) { for (const r of roads) { if (!r.y) continue; const i = r.p.findIndex((q, k) => Math.hypot(q[0] - place.x, q[1] - place.z) < 30 && place.y - r.y[k] > 12); if (i < 0) continue; const line = []; r.p.forEach((q, k) => { if (Math.hypot(q[0] - place.x, q[1] - place.z) < 90 && place.y - r.y[k] > 5) line.push([q[0], q[1], r.y[k]]); }); return { w: r.w, line }; } return null; }

export async function build(ctx, place, kit) {
  if (!kit) throw new Error('the circuit\'s bridge needs the kit');
  const { THREE } = ctx, size = sizesOf(place), rest = pace(ctx.breathe, 1), group = new THREE.Group(), geos = [], stats = { tris: 0, draws: 0 };
  if (size.span !== SPAN || size.drop !== DROP) throw new Error(`circuit bridge: its ironwork is made for a span of ${SPAN} and a drop of ${DROP} (tools/blender/props_spans/spans.py), not ${size.span} and ${size.drop}`);
  group.position.set(place.x, place.y, place.z); group.rotation.y = yawOf(place); group.updateMatrixWorld(true);
  const part = async (name, lite) => { const p = (await shapeOf(new Mesher(), size, { lite, cast: !lite, rest })).part(kit, name); geos.push(...p.prims.map((q) => q.geometry)); return p; };
  const count = (o) => { let tris = 0, draws = 0; o.traverse((m) => { if (m.isMesh) { const g = m.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; draws++; } }); return { tris: Math.round(tris), draws }; };

  const far = kit.one(await part('circuit-bridge-far', true), { wear: Object.fromEntries(Object.entries(WEAR).map(([k, w]) => [k, { ...w, far: true }])) }); Object.assign(stats, count(far)); stats.far = count(far);

  const near = async () => {
    const made = await part('circuit-bridge', false); await ctx.breathe(); if (!ctx.alive()) return null;
    const g = new THREE.Group(), mid = new THREE.Vector3(0, -6, 0).applyMatrix4(group.matrixWorld), radius = size.end + 6, S = kit.shadow({ center: mid, radius, size: 2048 }); g.name = 'circuit-bridge-near'; g.visible = false; group.add(g);   // hidden, but standing in its place while its shadow is drawn; the loader takes it from here
    g.add(kit.one(made, { shadow: S, wear: WEAR }));
    // the ironwork: made level in Blender for this span, laid along the road's fall by a slant of its frame
    const iron = await kit.load(IRON.file); if (!ctx.alive()) return null; g.add(kit.baked(iron.iron, [{ m: new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, size.grade, 0, 0, 0, 1, 0, 0, 0, 0, 1), paint: [1, 1, 1, 0], foot: -1e4 }], { sheet: IRON.sheet, shadow: S, name: 'circuit-bridge-iron' }));
    // the shadow on the upper road: the shadow's own material on a flat sheet over the deck, since the tar knows nothing of this place
    const flat = new THREE.PlaneGeometry(2 * WAY, size.end * 2).rotateX(-Math.PI / 2), onTar = S.ground(() => place.y, kit.light, { step: 20 }); { const p = flat.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, size.grade * p.getZ(i)); } geos.push(flat); onTar.geometry = flat; onTar.position.y = 0.03; onTar.name = 'circuit-bridge-shadow-on-tar'; g.add(onTar);
    // on the cutting, and on the road down there. Those sheets are in the world's metres
    await ctx.breathe(); if (!ctx.alive()) return null; const world = new THREE.Group(); world.name = 'world-metres'; world.matrixAutoUpdate = false; world.matrix.copy(group.matrixWorld).invert(); g.add(world);
    const sheet = S.ground(ctx.land.at, kit.light, { step: 2.5 }), p = sheet.geometry.attributes.position, ix = sheet.geometry.index.array, keep = [], inside = (i) => Math.hypot(p.getX(i) - mid.x, p.getZ(i) - mid.z) < radius; for (let i = 0; i < ix.length; i += 3) if (inside(ix[i]) || inside(ix[i + 1]) || inside(ix[i + 2])) keep.push(ix[i], ix[i + 1], ix[i + 2]); sheet.geometry.setIndex(keep); world.add(sheet);
    const road = roadUnder(place, [{ ...(await laid()).lap, w: 13 }]); if (road) { const v = [], tri = [], n = road.line.length; road.line.forEach((q, i) => { const a = road.line[Math.max(0, i - 1)], b = road.line[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ex = -(b[1] - a[1]) / l * road.w / 2, ez = (b[0] - a[0]) / l * road.w / 2; v.push(q[0] + ex, q[2] + 0.04, q[1] + ez, q[0] - ex, q[2] + 0.04, q[1] - ez); if (i) { const o = 2 * i; tri.push(o - 2, o, o - 1, o - 1, o, o + 1); } });
      const strip = new THREE.BufferGeometry(); strip.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); strip.setIndex(tri); strip.computeVertexNormals(); if (strip.attributes.normal.getY(0) < 0) { strip.setIndex(tri.map((_, i) => tri[i - i % 3 + [0, 2, 1][i % 3]])); strip.computeVertexNormals(); } geos.push(strip); const low = S.ground(() => 0, kit.light, { step: 60 }); low.geometry = strip; low.name = 'circuit-bridge-shadow-on-the-road-below'; world.add(low); }
    await kit.ready(); if (!ctx.alive()) return null; Object.assign(stats, count(g)); return g; };

  return { group, far, near, swap: place.swap || SWAP, footprints: [{ x: 0, z: 0, w: size.wide, d: size.long }], tick: null, dispose() { geos.forEach((q) => q.dispose()); }, stats };   // the ground under the deck too: nothing grows up into it
}
