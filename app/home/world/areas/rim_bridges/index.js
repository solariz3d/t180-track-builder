// app/home/world/areas/rim_bridges/index.js: THE TWO BRIDGES OF THE RIM ROAD, on the south half of the rim. rim_notch: a straight, level steel box on slanting legs. rim_gap: a steel arch from
// wall to wall. Their shapes are assets/rim_bridges/ (tools/blender/rim_bridges/notch.py, gap.py), their lines, their places and the switch that has them in the world way.js, their tar deck.js.
// The far one is there from the start; the near one is made when someone comes within reach, and its own sun shadow with it. The area's frame is the world's, moved to the place's middle and not turned.
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { openRoads } from '../../hub/roads_surface.js';
import { NOTCH, SEATS, GAP, GAP_SEATS, straight } from './way.js';
import { layTar } from './deck.js';
import { RUNS } from './bore.js';
const { Fn, vec2, uv, abs, length, fwidth, round, smoothstep, mix, max } = TSL;

const CONCRETE = { tint: [1.45, 1.50, 1.55], streak: 0.6, dust: 0.14, stain: 'water', wear: 0.2 }, STEEL = { as: 'painted', colour: [0.125, 0.135, 0.145], rust: 0, wear: 0.05, dust: 0.08, streak: 0.4, low: [0, 0], metal: 0, stain: 'rust' };
// file, part: the model's; low: m from the tar down to its middle, and reach: m round that, for its shadow
const BRIDGES = {
  rim_notch: { N: NOTCH, seats: SEATS, runs: RUNS, file: 'notch', low: 38, reach: 230, wear: { concrete: CONCRETE, rail: { as: 'painted', colour: [0.115, 0.105, 0.095], rust: 0.08, wear: 0.1, dust: 0.1, metal: 0.2 },
    steel: { as: 'painted', colour: [0.105, 0.075, 0.060], rust: 0.03, wear: 0.05, dust: 0.12, streak: 0.5, low: [0, 0], rough: 0.25, metal: 0.05, stain: 'rust' },   // the box: steel left to rust shut, long ago
    leg: { as: 'concrete', tint: [1.95, 2.02, 2.05], streak: 0.75, dust: 0.08, stain: 'rust', wear: 0.05 } } },   // the legs: an old pale coat with rust running down it
  rim_gap: { N: GAP, seats: GAP_SEATS, file: 'gap', low: 24, reach: 140, wear: { concrete: CONCRETE, truss: STEEL, web: { ...STEEL, vary: 0.05 }, rail: { as: 'painted', colour: [0.18, 0.19, 0.20], rust: 0, wear: 0.1, dust: 0.1, metal: 0.2 } } } };   // grey paint, kept up. (web: its own vary, so that its material is nobody else's: pierce)

// THE ROWS OF HOLES in the webs of the arch's bars, cut by the material: long and round at their ends, one every `every` m along the bar (gap.py lays the web's uv so: across, along). Seen so small that
// a hole is no wider than a pixel the web keeps the share of it that is steel, evenly, and nothing is left to flicker
const HOLE = { every: 0.9, long: 0.4, wide: 0.22 };
export function pierce(material) {
  const { every, long, wide } = HOLE, r = wide / 2, share = (wide * (long - wide) + Math.PI * r * r) / (every * 0.68);   // (0.68: how wide the web is)
  material.alphaToCoverage = true;
  material.opacityNode = Fn(() => { const U = uv(), px = max(length(fwidth(U)), 1e-5), along = U.y.sub(round(U.y.div(every)).mul(every)), d = length(vec2(U.x, max(abs(along).sub((long - wide) / 2), 0))).sub(r);
    return mix(d.div(px).add(0.5).clamp(0, 1), 1 - share, smoothstep(r * 0.8, r * 2, px)); })();
  return material;
}

export async function build(ctx, place, kit) {
  if (!kit) throw new Error('the rim\'s bridges need the kit');
  const B = BRIDGES[place.name]; if (!B) throw new Error(`rim_bridges has no bridge for the place "${place.name}"`);
  const { THREE } = ctx, group = new THREE.Group(), owned = [], roads = openRoads(), { N, file } = B, way = straight(N.A, N.B, N.y, N.w, N.y1), made = { way, from: N.from, to: N.to, runs: B.runs || [] }, m = way.at(N.mid), stats = { tris: 0 }; owned.push(roads);
  const [shapes] = await Promise.all([kit.load(`rim_bridges/${file}.glb`), roads.ready()]), shape = shapes[file], shapeFar = shapes[`${file}_far`], at = [m.x - place.x, m.y - place.y, m.z - place.z], yaw = Math.atan2(-m.t[1], m.t[0]), far = Object.fromEntries(Object.entries(B.wear).map(([k, w]) => [k, { ...w, far: true }]));
  const whole = (name, part, S, wear, step) => { const g = new THREE.Group(), tar = layTar({ THREE, light: kit.light, look: roads.look, S, made, step }), o = kit.one(part, { at, yaw, shadow: S, wear }); owned.push(...tar.userData.owned); tar.position.set(-place.x, -place.y, -place.z); g.name = name;
    o.traverse((q) => { if (q.name === `${part.name}-web`) pierce(q.material); }); g.add(o, tar); return g; };
  const away = whole(`${place.name}-far`, shapeFar, null, far, 8); stats.tris = stats.far = shapeFar.tris;
  const near = async () => { group.updateMatrixWorld(true); const S = kit.shadow({ center: new THREE.Vector3(m.x, m.y - B.low, m.z), radius: B.reach, size: 3072 }), g = whole(`${place.name}-near`, shape, S, B.wear, 2.5); g.visible = false; await ctx.breathe(); if (!ctx.alive()) return null;
    group.add(g); group.updateMatrixWorld(true); await kit.ready(); if (!ctx.alive()) return null; stats.tris = shape.tris; return g; };
  const feet = B.seats.map(({ s: [a, b], v: [c, d] }) => { const f = way.at((a + b) / 2); return { x: f.x - place.x, z: f.z - place.z, r: Math.max(b - a, d - c) / 2 + 1 }; });
  return { group, far: away, near, swap: place.swap, footprints: feet, tick: null, dispose() { owned.forEach((o) => o.dispose()); }, stats };
}
