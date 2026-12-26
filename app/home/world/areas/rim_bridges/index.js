// app/home/world/areas/rim_bridges/index.js: THE TWO BRIDGES OF THE RIM ROAD, on the south half of the rim. rim_notch: a straight, level steel box on slanting legs. rim_gap: a steel arch from
// wall to wall. Their shapes are assets/rim_bridges/ (tools/blender/rim_bridges/notch.py, gap.py), their lines, their places and the switch that has them in the world way.js, their tar deck.js.
// The far one is there from the start; the near one is made when someone comes within reach, and its own sun shadow with it. The area's frame is the world's, moved to the place's middle and not turned.
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { openRoads } from '../../hub/roads_surface.js';
import { NOTCH, SEATS, GAP, GAP_SEATS, straight } from './way.js';
import { layTar } from './deck.js';
import { RUNS, GAP_RUNS } from './bore.js';
const { Fn, float, vec2, vec3, uv, abs, length, fwidth, round, smoothstep, mix, max, dot, cross, sign, normalize, dFdx, dFdy, attribute, uniform, positionWorld, normalWorld } = TSL;

const CONCRETE = { tint: [1.45, 1.50, 1.55], streak: 0.6, dust: 0.14, stain: 'water', wear: 0.2 }, STEEL = { as: 'painted', colour: [0.042, 0.050, 0.055], rough: 0.35, rust: 0, wear: 0, dust: 0.08, streak: 0.15, low: [0, 0], metal: 0, stain: 'rust' };
// file, part: the model's; low: m from the tar down to its middle, and reach: m round that, for its shadow
const BRIDGES = {
  rim_notch: { N: NOTCH, seats: SEATS, runs: RUNS, file: 'notch', low: 38, reach: 230, wear: { concrete: CONCRETE, rail: { as: 'painted', colour: [0.115, 0.105, 0.095], rust: 0.08, wear: 0.1, dust: 0.1, metal: 0.2 },
    steel: { as: 'painted', colour: [0.105, 0.075, 0.060], rust: 0.03, wear: 0.05, dust: 0.12, streak: 0.5, low: [0, 0], rough: 0.25, metal: 0.05, stain: 'rust' },   // the box: steel left to rust shut, long ago
    leg: { as: 'concrete', tint: [1.95, 2.02, 2.05], streak: 0.75, dust: 0.08, stain: 'rust', wear: 0.05 } } },   // the legs: an old pale coat with rust running down it
  rim_gap: { N: GAP, seats: GAP_SEATS, runs: GAP_RUNS, file: 'gap', low: 24, reach: 140, wear: { concrete: CONCRETE, truss: STEEL, web: { ...STEEL, vary: 0.05 }, bolts: { ...STEEL, vary: 0.055 }, rail: { as: 'painted', colour: [0.18, 0.19, 0.20], rust: 0, wear: 0.1, dust: 0.1, metal: 0.2 } } } };   // grey paint, kept up. (web, bolts: a vary of their own, so that each is a material nobody else has: pierce, stud)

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

// THE LIGHT THE WALLS THROW BACK. The kit lights a shaded side by the sky and the ground alone; between two walls of rock the one across from the sun lights it as well. It is a share of the sun's own light, so
// it goes when the sun does, and it comes level from the side the sun shines toward. (grey: by the time it is on grey paint the eye takes it so.)
const WALLS = { share: 0.45, on: [0.074, 0.088, 0.096] };
function thrown(material, light) {
  const base = material.colorNode, U = light.U, k = uniform(WALLS.share), on = vec3(...WALLS.on.map((v) => uniform(v)));
  material.colorNode = Fn(() => { const P = positionWorld, sun = vec3(U.toSun), from = normalize(vec3(sun.x.negate(), 0.25, sun.z.negate())), facing = dot(normalize(normalWorld), from).mul(0.4).add(0.6);
    return base.add(on.mul(vec3(U.sunCol)).mul(U.oSun).mul(k).mul(facing).mul(attribute('color', 'vec4').r.mul(0.6).add(0.4)).mul(float(1).sub(light.haze(P)))); })();
}

// THE BOLTS in the plates at the knots, drawn on the faces gap.py calls `bolts` (their uv: across the field and along it, in metres, a bolt in the middle of every square). A low round head: its rim turned to
// the light or away from it, and the shade it throws on the plate. Where a head is hardly a pixel it is gone, before it could flicker
const BOLT = { every: 0.16, r: 0.037, high: 0.026 };
function stud(material, light) {
  const base = material.colorNode, { every, r, high } = BOLT, U = light.U;
  material.colorNode = Fn(() => { const q = uv(), P = positionWorld, N = normalize(normalWorld), sun = vec3(U.toSun), at = q.sub(q.div(every).floor().add(0.5).mul(every)), px = max(length(fwidth(q)), 1e-5);
    const p1 = dFdx(P), p2 = dFdy(P), u1 = dFdx(q), u2 = dFdy(q), a = cross(p2, N), b = cross(N, p1), s = sign(dot(cross(p1, p2), N)), T = normalize(a.mul(u1.x).add(b.mul(u2.x)).mul(s)), B = normalize(a.mul(u1.y).add(b.mul(u2.y)).mul(s));
    const d = length(at), head = d.sub(r).div(px).add(0.5).clamp(0, 1).oneMinus(), rim = smoothstep(r * 0.45, r, d), out = at.div(max(d, 1e-4)), n = normalize(N.add(T.mul(out.x).add(B.mul(out.y)).mul(rim.mul(0.9))));
    const lit = dot(N, sun).max(0), turned = dot(n, sun).max(0).add(0.3).div(lit.add(0.3)).clamp(0.45, 1.5);
    const away = vec2(dot(T, sun), dot(B, sun)).mul(-high).div(lit.max(0.35)), shade = smoothstep(r * 0.75, r * 1.3, length(at.sub(away))).oneMinus().mul(0.45);
    const near = smoothstep(r * 0.5, r * 1.3, px).oneMinus();
    return base.mul(mix(float(1), mix(float(1).sub(shade), turned, head), near)); })();
}

const STEELS = ['truss', 'web', 'bolts'];
export async function build(ctx, place, kit) {
  if (!kit) throw new Error('the rim\'s bridges need the kit');
  const B = BRIDGES[place.name]; if (!B) throw new Error(`rim_bridges has no bridge for the place "${place.name}"`);
  const { THREE } = ctx, group = new THREE.Group(), owned = [], roads = openRoads(), { N, file } = B, way = straight(N.A, N.B, N.y, N.w, N.y1), made = { way, from: N.from, to: N.to, runs: B.runs || [] }, m = way.at(N.mid), stats = { tris: 0 }; owned.push(roads);
  const [shapes] = await Promise.all([kit.load(`rim_bridges/${file}.glb`), roads.ready()]), shape = shapes[file], shapeFar = shapes[`${file}_far`], at = [m.x - place.x, m.y - place.y, m.z - place.z], yaw = Math.atan2(-m.t[1], m.t[0]), far = Object.fromEntries(Object.entries(B.wear).map(([k, w]) => [k, { ...w, far: true }]));
  const whole = (name, part, S, wear, step) => { const g = new THREE.Group(), tar = layTar({ THREE, light: kit.light, look: roads.look, S, made, step }), o = kit.one(part, { at, yaw, shadow: S, wear }); owned.push(...tar.userData.owned); tar.position.set(-place.x, -place.y, -place.z); g.name = name;
    if (file === 'gap') dressed(o, part.name);  g.add(o, tar); return g; };
  // each of the steel's materials once, however many parts wear it
  const dressed = (o, name) => { const seen = new Set(); o.traverse((q) => { const kind = q.name.slice(name.length + 1); if (!STEELS.includes(kind) || seen.has(q.material)) return; seen.add(q.material); thrown(q.material, kit.light); if (kind === 'web') pierce(q.material); if (kind === 'bolts') stud(q.material, kit.light); }); };
  const away = whole(`${place.name}-far`, shapeFar, null, far, 8); stats.tris = stats.far = shapeFar.tris;
  const near = async () => { group.updateMatrixWorld(true); const S = kit.shadow({ center: new THREE.Vector3(m.x, m.y - B.low, m.z), radius: B.reach, size: 3072 }), g = whole(`${place.name}-near`, shape, S, B.wear, 2.5); g.visible = false; await ctx.breathe(); if (!ctx.alive()) return null;
    group.add(g); group.updateMatrixWorld(true); await kit.ready(); if (!ctx.alive()) return null; stats.tris = shape.tris; return g; };
  const feet = B.seats.map(({ s: [a, b], v: [c, d] }) => { const f = way.at((a + b) / 2); return { x: f.x - place.x, z: f.z - place.z, r: Math.max(b - a, d - c) / 2 + 1 }; });
  return { group, far: away, near, swap: place.swap, footprints: feet, tick: null, dispose() { owned.forEach((o) => o.dispose()); }, stats };
}
