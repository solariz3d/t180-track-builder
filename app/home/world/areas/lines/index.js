// app/home/world/areas/lines/index.js: THE POWER LINES OF THE WHOLE MAP: the pylons and wires along links.js LINES, the substation where they meet, and the vent
// stacks where the hub's own services come up. A place of its own beside the nine areas (plan.js BESIDE), in the world's metres. The nuclear plant's yard hangs on
// its line: the pylons there are worked out here from the plant's layout, so they stand whether the plant is in or not.
//
//   build(ctx, place, kit)              what the areas' loader calls (../index.js)
//   buildLines({ ctx, kit, before })  ->  { group, dispose, stats }     group in the WORLD's metres
//   before  { line's name: [{ x, y, z, yaw, turn }] }: pylons that stand before a line's first one, strung to it
import { LINES, SUBSTATION, TOWN_YARD } from '../links.js';
import { AREAS, polar, toWorld } from '../plan.js';
import { YARD_LINE } from '../nuclear/layout.js';
import { LIVE, EARTH, hooks, wires } from './wires.js';
import { finding, seatY } from './route.js';
import { RUNS } from './poles_laid.js';
import { standing, shapes, WIRES } from './poles.js';
import { ROOFYARD } from '../dam/shape.js';
import { Works } from '../stops/parts.js';
import { geo, partOf, listOf, handedOver } from '../../kit/index.js';
import { pace } from '../aqueduct/mesh.js';
import { eyeFor } from '../../choosing.js';
import { mergeGeometries } from '../../../../vendor/three/addons/utils/BufferGeometryUtils.js';

export const CORNER = 14;     // deg: a line that turns more than this at a pylon pulls it over, so the stouter kind stands there
const STRING = 3.5;           // m: a bend pylon's string, laid along the wire
export const TIPS = [[-9, 42], [9, 42]];   // the pads at the horns' ends, for the red lamps
const GANTRY = [[-9, 11.5], [0, 11.5], [9, 11.5]];

// the substation in its own frame (x across, z the way it faces): what stands where. Bays side by side; a line comes in at the front of each, meets the bar
// that runs across the back of the bays, and the two big transformers hang off that
export const BAYS = [-42, 0, 42];
export function yardPlaces() {
  const out = { gantry: [], breaker: [], post: [], transformer: [], house: [{ x: 47, z: -26, yaw: 0 }], lamp: [], fence: [], bars: [], leads: [] };
  for (const x of BAYS) { out.gantry.push({ x, z: 30, yaw: 0 }, { x, z: -4, yaw: 0 }); out.breaker.push({ x, z: 18, yaw: 0 }, { x, z: 7, yaw: 0 }); for (const px of [-9, 0, 9]) for (const pz of [24, 13]) out.post.push({ x: x + px, z: pz, yaw: 0 });
    for (const [px, h] of GANTRY) out.leads.push({ a: [x + px, h, 30], b: [x + px, h, -4], d: 0.05, sag: 0.03 }); }
  for (let k = 0; k < 3; k++) { const z = -9 - k * 3.2; out.bars.push({ a: [-60, 5.6, z], b: [28, 5.6, z], d: 0.14, sag: 0 }); for (let x = -60; x <= 28; x += 11) out.post.push({ x, z, yaw: 0 }); }
  for (const x of [-34, -8]) out.transformer.push({ x, z: -27, yaw: 0 });
  for (const [x, z, yaw] of [[-58, 34, Math.PI], [0, 36, Math.PI], [58, 34, Math.PI], [-58, -34, 0], [20, -34, 0]]) out.lamp.push({ x, z, yaw });
  return out;
}
// the small yard by the town, own frame: the dam's line comes in over the frame at the front, one transformer brings it down, and two rows of wooden poles leave at the back
export const TOWN_PLACES = { gantry: [{ x: 0, z: 13, yaw: 0 }], breaker: [{ x: 0, z: 5, yaw: 0 }], transformer: [{ x: 0, z: -7, yaw: Math.PI }], lamp: [{ x: -17, z: 15, yaw: Math.PI }, { x: 17, z: -14, yaw: 0 }], fence: boxFence(42, 38) };

// a yard's fence round w x d, open 10 m at the front's left
export function boxFence(w, d) { const out = [], side = (ax, az, bx, bz, skip) => { const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 12), yaw = Math.atan2(-(bz - az), bx - ax); for (let i = 0; i < n; i++) if (i !== skip) out.push({ x: ax + (bx - ax) * (i + 0.5) / n, z: az + (bz - az) * (i + 0.5) / n, yaw }); };
  side(-w / 2, d / 2, w / 2, d / 2, 0); side(w / 2, d / 2, w / 2, -d / 2); side(w / 2, -d / 2, -w / 2, -d / 2); side(-w / 2, -d / 2, -w / 2, d / 2); return out; }

// The shapes' part names, as surfaces. A plant that runs is a painted one: its rust sits on worn edges, bolts and feet (wear, and the masks' blue), so the
// kit's own patches of it are left at 0. Any more than that covers a third of a face, however little is asked for
export const WEAR = {
  steel: { as: 'painted', tint: [0.8, 0.8, 0.79], metal: 0.45, rust: 0, wear: 0.28 }, painted: { tint: [0.92, 0.9, 0.84], rust: 0, wear: 0.22, metal: 0.3, low: [0.6, 0.4] }, insulator: { as: 'painted', colour: [0.06, 0.045, 0.035], rust: 0, wear: 0, rough: -0.45, dust: 0.25 },
  copper: { as: 'painted', colour: [0.42, 0.2, 0.1], metal: 0.6, rust: 0, stain: 'water' }, dark: { as: 'painted', colour: [0.03, 0.03, 0.03], rust: 0, wear: 0 }, glass: { as: 'painted', colour: [0.03, 0.04, 0.045], rough: -0.5, rust: 0, wear: 0, dust: 0.15 },
  sheet: { as: 'painted', colour: [0.5, 0.48, 0.43], metal: 0.4, rust: 0 }, tyre: { as: 'painted', colour: [0.028, 0.026, 0.024], rust: 0, wear: 0, rough: 0.2 }, truckpaint: { as: 'painted', colour: [0.17, 0.27, 0.26], rust: 0, wear: 0.15, rough: -0.2, vary: 0.25 },
  boxpaint: { as: 'painted', colour: [0.36, 0.13, 0.07], rust: 0, vary: 0.4 }, pipecoat: { as: 'painted', colour: [0.1, 0.24, 0.21], rust: 0 }, valvered: { as: 'painted', colour: [0.42, 0.05, 0.03], rust: 0 }, damp: { as: 'concrete', colour: [0.12, 0.1, 0.08], streak: 0, low: [0, 0], dust: 0.1, wear: 0 },
  concretepale: { as: 'concrete', tint: [1.18, 1.17, 1.14] }, roof: { as: 'gravel', colour: [0.3, 0.26, 0.21], dust: 0.4 },
  patch: { as: 'concrete', tint: [1.35, 1.35, 1.38], streak: 0.2 }, panel: { as: 'painted', colour: [0.012, 0.016, 0.03], rough: -0.45, rust: 0, wear: 0, streak: 0, dust: 0.3 },
  yellow: { as: 'painted', colour: [0.62, 0.36, 0.04], rust: 0, wear: 0.25 }, white: { as: 'painted', colour: [0.62, 0.6, 0.55], rust: 0, wear: 0.15 }, louvre: { as: 'concrete', tint: [0.72, 0.72, 0.72], stain: 'water' }, mesh: { as: 'painted' }, lampglass: { as: 'painted' }, cabglass: { as: 'painted' },
  seat: { as: 'painted', colour: [0.16, 0.13, 0.1], rough: 0.5, rust: 0, wear: 0, streak: 0 }, reflector: { as: 'painted', colour: [0.75, 0.76, 0.76], metal: 0.8, rough: -0.35, rust: 0, wear: 0, streak: 0, dust: 0, low: [0, 0] },
};
// lamps' glass shines and a fence's mesh is seen through: the shapes' own materials changed after the kit has placed them
export function special({ THREE, TSL, light, kit }, o, { lamp = kit.glow([1, 0.72, 0.42], { power: 9 }), mesh = null, glass = null, panel = null, cab = null } = {}) {
  o.traverse((m) => { if (!m.isMesh) return; if (/-lampglass$/.test(m.name)) { m.material = lamp; m.userData.noShadow = true; } if (glass && /-glass$/.test(m.name)) m.material = glass; if (cab && /-cabglass$/.test(m.name)) { m.material = cab; m.userData.noShadow = true; m.renderOrder = 2; } if (panel && /-panel$/.test(m.name)) m.material = panel; if (/-mesh$/.test(m.name)) { m.material = mesh; m.userData.noShadow = true; } }); if (mesh && mesh.userData.gone) dropPast(o, mesh); return o; }
// what has faded out is not drawn: a see-through sheet with two sides is two draws a tile, however clear it is. A tile's sheets go once the nearest point of them is
// past the fade. While a piece shows both its versions (the kit's first looks, which build the shaders) they stay
export function dropPast(o, mat) {
  o.traverse((l) => { if (!l.isLOD) return; const sheets = []; let reach = 0; l.traverse((m) => { if (!m.isMesh || m.material !== mat) return; if (!m.boundingSphere && !m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const s = m.boundingSphere || m.geometry.boundingSphere; sheets.push(m); reach = Math.max(reach, s.center.length() + s.radius); });
    if (!sheets.length) return; const update = l.update;
    l.update = function (camera) { update.call(this, camera); const a = eyeFor(camera).matrixWorld.elements, b = this.matrixWorld.elements, shown = this.levels.every((v) => v.object.visible) || Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]) < mat.userData.gone + reach; for (const m of sheets) m.visible = shown; }; }); }
// windows: dark glass with the sky in it by day; after dusk most are lit from inside, no two bays alike, and some are left dark
export function windowMaterial({ THREE, TSL, light }) {
  const { Fn, float, vec3, uv, positionWorld, cameraPosition, normalWorld, normalize, reflect, dot, pow, floor, fract, sin, smoothstep, mix } = TSL, U = light.U, m = new THREE.MeshBasicNodeMaterial(); m.name = 'windows'; m.setupEnvironment = () => null;
  m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), v = normalize(P.sub(cameraPosition)), r = reflect(v, N), f = float(0.05).add(pow(float(1).sub(dot(v.negate(), N).max(0)), float(5)).mul(0.9)), bay = floor(uv().x.div(4)), k = fract(sin(bay.mul(12.99).add(floor(uv().y.div(5)).mul(78.2))).mul(43758.5));
    const inside = vec3(1, 0.66, 0.34).mul(smoothstep(0.25, 0.9, k)).mul(smoothstep(0.35, 0.8, U.night)).mul(1.5).mul(float(1).sub(fract(uv().y.div(4)).mul(0.35)));
    return light.fog(mix(vec3(0.012, 0.016, 0.018), light.skyOf(vec3(r.x, r.y.abs(), r.z)), f).add(inside), P); })(); return m; }
// a vehicle's glass: clear and a little green looked straight through, a mirror of the sky at a slant, with a film of dust
export function cabMaterial({ THREE, TSL, light }) {
  const { Fn, float, vec3, uv, positionWorld, cameraPosition, normalWorld, normalize, reflect, dot, pow, mix, mx_noise_float } = TSL, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); m.name = 'cab-glass'; m.setupEnvironment = () => null;
  const parts = () => { const P = positionWorld, N = normalize(normalWorld), v = normalize(P.sub(cameraPosition)), f = float(0.05).add(pow(float(1).sub(dot(v.negate(), N).max(0)), float(5)).mul(0.9)), dust = mx_noise_float(vec3(uv().mul(3), 4)).mul(0.5).add(0.5).mul(0.1).add(0.05); return { P, N, r: reflect(v, N), f, dust }; };
  const cover = ({ f, dust }) => f.add(dust).add(0.2).min(1);
  m.opacityNode = Fn(() => cover(parts()))();
  m.colorNode = Fn(() => { const k = parts(), lit = light.lit(vec3(0.45, 0.33, 0.24), k.N, k.P); return light.fog(light.skyOf(vec3(k.r.x, k.r.y.abs(), k.r.z)).mul(k.f).add(lit.mul(k.dust)).add(vec3(0.006, 0.009, 0.008)).div(cover(k)), k.P); })(); return m; }
// solar glass: dark blue cells, a hair of pale line between them, the sky in it, and dust as it dries on glass: a thin even film, thicker in small runs
export function panelMaterial({ THREE, TSL }, kitLight, shadow) {
  const { Fn, float, vec3, uv, positionWorld, normalWorld, normalize, abs, fract, min, fwidth, smoothstep, mix, hash, floor, mx_noise_float } = TSL, m = new THREE.MeshBasicNodeMaterial(); m.name = 'solar-glass'; m.setupEnvironment = () => null;
  m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), q = uv().div(0.166), e = min(abs(fract(q.x).sub(0.5)), abs(fract(q.y).sub(0.5))), f = fwidth(q.x).max(fwidth(q.y)), near = smoothstep(0.7, 0.15, f);
    const line = smoothstep(0.012, 0.0, abs(fract(q.x.add(0.5)).sub(0.5)).min(abs(fract(q.y.add(0.5)).sub(0.5))).sub(f.mul(0.5))).mul(near), tone = hash(floor(q.x).add(floor(q.y).mul(57))).mul(0.3).add(0.85);
    const film = mx_noise_float(vec3(uv().mul(0.9), 3)).mul(0.35).add(mx_noise_float(vec3(uv().x.mul(9), uv().y.mul(1.6), 5)).mul(0.3)).add(0.5).clamp(0, 1).mul(0.16).add(0.05);
    const alb = mix(mix(vec3(0.011, 0.016, 0.034).mul(tone), vec3(0.16, 0.17, 0.18), line.mul(0.5)), vec3(0.5, 0.33, 0.22), film);
    return kitLight.fog(kitLight.lit({ P, N, alb, rough: film.mul(1.1).add(0.12), shadow: shadow.at(P, N) }).add(shadow.lampsOn(P, N, kitLight.U).mul(alb)), P); })(); return m; }
export const FADE = [250, 900];   // m: a fence's mesh thins from the first and is gone at the second
export function meshMaterial({ THREE, TSL, light }) {
  const { Fn, float, vec3, uv, positionWorld, cameraPosition, normalWorld, normalize, length, smoothstep, abs, fract, mix } = TSL, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.name = 'chain-link'; m.userData.gone = FADE[1]; m.setupEnvironment = () => null;
  m.colorNode = Fn(() => light.fog(light.lit(vec3(0.3, 0.29, 0.27), normalize(normalWorld), positionWorld), positionWorld))();
  // the diamonds near, their mean further off
  m.opacityNode = Fn(() => { const u = uv().div(0.075), a = abs(fract(u.x.add(u.y)).sub(0.5)), b = abs(fract(u.x.sub(u.y)).sub(0.5)), wire = smoothstep(0.40, 0.47, a.max(b)), d = length(positionWorld.sub(cameraPosition)); return mix(wire, float(0.14), smoothstep(5, 18, d)).mul(smoothstep(FADE[1], FADE[0], d)); })();
  return m; }

// the pylons between the plant's yard and where the plan's own line begins (its last point, left to route.js)
export function yardPylons(land) {
  const p = AREAS.nuclear, pts = YARD_LINE.map(([x, z]) => toWorld(p, x, z)), dir = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
  return pts.slice(0, -1).map(([x, z], i) => ({ x, y: land.at(x, z), z, yaw: dir(pts[Math.max(0, i - 1)], pts[i + 1]), turn: 90 }));
}

export async function build(ctx, place, kit) {
  if (!kit) throw new Error('the power lines need the kit');
  const { group, dispose, stats } = await buildLines({ ctx, kit, before: { 'nuclear plant to substation': yardPylons(ctx.land) } });
  let tris = 0, draws = 0; group.traverse((o) => { if (o.isMesh) { const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); draws++; } });
  return { group, tick: null, dispose, stats: { tris: Math.round(tris), draws, ...stats } };
}

export async function buildLines({ ctx, kit, before = {} }) {
  const { THREE, TSL, light, land } = ctx, group = new THREE.Group(), owned = [];
  const P = await kit.load('lines/pylons.glb'), Y = await kit.load('lines/yard.glb'), chain = meshMaterial(ctx), red = kit.glow([1, 0.03, 0.01], { power: 3 }), warm = kit.glow([1, 0.72, 0.42], { power: 9 }), panes = windowMaterial(ctx), dress = (o) => special({ ...ctx, kit }, o, { lamp: warm, mesh: chain, glass: panes }); owned.push(chain, panes);
  // from afar everything of one kind of ground is one piece a surface (kit.join), however many squares it stands in; near ones are drawn a square at a time as before. set: { name: [near, far, places, metres] }
  const rest = pace(ctx.breathe, 2), farGlow = kit.glow([1, 0.72, 0.42], { power: 9 }), farPanes = windowMaterial(ctx); for (const m of [farGlow, farPanes]) m.positionNode = handedOver(); owned.push(farPanes);
  const afar = { lampglass: farGlow, glass: farPanes }, joined = async (name, set, tile, wear, shadow = null) => { const own = Object.entries(set).filter(([, [, , places]]) => places.length);
    return kit.joinSoon(rest, listOf(Object.fromEntries(own.map(([n, [, , places]]) => [n, { places, tile }]))), Object.fromEntries(own.map(([n, [part, far, , at]]) => [n, { part, far, at, tile }])), { name, wear, shadow, dress: (s, isFar) => (isFar ? afar[s] : undefined) }); };
  await ctx.breathe();
  const all = []; for (const l of LINES) { const way = finding(l, land); let r = way.next(); while (!r.done) { await rest(); r = way.next(); } r = r.value; const b = before[l.name] || []; all.push({ name: l.name, spots: [...b, ...r.spots], sags: [...b.map(() => 0.02), ...r.sags] }); await ctx.breathe(); }   // a line at a time: finding the ground for its pylons takes a while
  const light1 = [], stout = [], lamps = [], spans = [];
  for (const { spots, sags } of all) { const bend = spots.map((s, i) => Math.abs(s.turn || 0) > CORNER || !i || i === spots.length - 1); spots.forEach((s, i) => { (bend[i] ? stout : light1).push(s); if (i % 2 === 0) lamps.push(s); });
    for (let i = 1; i < spots.length; i++) for (const [pts, d] of [[LIVE, 0.075], [EARTH, 0.03]]) { const live = pts === LIVE, a = hooks(spots[i - 1], pts, live && bend[i - 1] ? STRING : 0), b = hooks(spots[i], pts, live && bend[i] ? -STRING : 0); a.forEach((q, k) => spans.push({ a: q, b: b[k], d, sag: sags[i - 1] })); } }
  // the arms a mid grey: pale ones are the colour of the far rock in haze, and only the legs were left of a pylon seen from the hub
  // each on its own feet: the ground's height at the lowest of the four, so none floats on a slope
  const seat = (s) => ({ x: s.x, z: s.z, yaw: s.yaw, y: seatY(s, land) });
  group.add(await joined('pylons', { pylon: [P.pylon, P.pylon_far, light1.map(seat), 420], pylon_corner: [P.pylon_corner, P.pylon_corner_far, stout.map(seat), 420] }, 700, { ...WEAR, steel: { rust: 0.3, wear: 0.25, metal: 0.05 }, painted: { ...WEAR.painted, tint: [0.42, 0.43, 0.44], rust: 0 } }));

  // the substation
  const S = SUBSTATION, h = Math.PI / 2 - S.heading * Math.PI / 180, c = Math.cos(h), s = Math.sin(h), W = ([x, y, z]) => [S.x + x * c + z * s, S.y + y, S.z - x * s + z * c], put = (l) => l.map((p) => { const [x, y, z] = W([p.x, 0, p.z]); return { x, y, z, yaw: h + (p.yaw || 0) }; });
  const yard = yardPlaces(), sh = kit.shadow({ center: [S.x, S.y, S.z], radius: 95, size: 1024, lamps: yard.lamp.map((l) => { const [x, y, z] = W([l.x, 8.6, l.z + (l.z > 0 ? -2 : 2)]); return { at: [x, y, z], power: 5, reach: 34 }; }) }); sh.hold = true;   // till all of it stands: another place's kit.ready() may come before (kit/index.js)
  yard.fence = boxFence(S.w - 6, S.d - 6);
  // the fence stays by squares: its mesh is not drawn past its fade (dropPast)
  const fence = (places, shadow) => dress(kit.many(Y.fence, places, { far: Y.fence_far, farAt: 130, tile: 200, shadow, wear: WEAR })), things = (names, placed) => Object.fromEntries(names.map((n) => [n, [Y[n], Y[`${n}_far`], placed(n), n === 'post' ? 130 : 260]]));
  await rest(); group.add(fence(put(yard.fence), sh), dress(await joined('substation', things(['gantry', 'breaker', 'post', 'transformer', 'house', 'lamp'], (n) => put(yard[n])), 200, WEAR, sh)));
  for (const q of [...yard.bars, ...yard.leads]) spans.push({ ...q, a: W(q.a), b: W(q.b) });
  // each line's last pylon comes down to a bay of its own
  const near = (sp) => { const e = [sp[0], sp[sp.length - 1]].sort((a, b) => Math.hypot(a.x - S.x, a.z - S.z) - Math.hypot(b.x - S.x, b.z - S.z))[0]; return Math.hypot(e.x - S.x, e.z - S.z) < 140 ? e : null; };
  const ends = all.map((l) => near(l.spots)).filter(Boolean).map((e) => ({ e, x: (e.x - S.x) * c - (e.z - S.z) * s })).sort((a, b) => a.x - b.x);
  ends.forEach(({ e }, i) => { const bay = GANTRY.map(([x, y]) => W([BAYS[Math.min(i, 2)] + x, y, 30])), from = hooks(e, LIVE), flip = Math.hypot(from[0][0] - bay[0][0], from[0][2] - bay[0][2]) > Math.hypot(from[2][0] - bay[0][0], from[2][2] - bay[0][2]); from.forEach((q, k) => spans.push({ a: q, b: bay[flip ? 2 - k : k], d: 0.06, sag: 0.02 })); });
  const heightAt = (x, z) => land.at(x, z);
  // rock stands close behind the yard: what is laid on the ground stops at its foot, it does not climb
  const level = (x, z) => { const y = land.at(x, z); return y > S.y + 1.3 || y < S.y - 1.5 ? S.y - 4 : y; };
  await rest(); group.add(kit.apron('gravel', { x: S.x, z: S.z, r: 88, heightAt: level, cell: 2.5, dust: 0.1, colour: [0.36, 0.285, 0.225] }), sh.ground(level, kit.light, { step: 2.5 }), sh.pools(level, kit.light, { step: 2.5 }));

  // ---- from the dam's roof to the town: the leads on the roof, the town's yard, and the wooden poles ----
  await rest(); const own = all.find((l) => l.name === 'dam to town'), D = AREAS.dam, onRoof = (x, y, z) => { const [a, b] = toWorld(D, x, z); return [a, D.y + ROOFYARD.y + y, b]; }, R = ROOFYARD, frame = (x, z) => GANTRY.map(([a, y]) => onRoof(x + a, y, z)), join = (a, b, d = 0.06, sag = 0.02) => { const far = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]), turned = far(a[0], b[0]) + far(a[2], b[2]) > far(a[0], b[2]) + far(a[2], b[0]); a.forEach((p, k) => spans.push({ a: p, b: b[turned ? 2 - k : k], d, sag })); };
  for (const x of R.bays) join(frame(x, R.back), [-1.6, 0, 1.6].map((a) => onRoof(x + a, 6.8, R.tx)), 0.05, 0.03);
  { const row = [R.out, ...R.bays].sort((a, b) => a - b); for (let i = 1; i < row.length; i++) join([-0.9, 0, 0.9].map((o) => onRoof(row[i - 1] + 9, 11.5, R.back + o)), [-0.9, 0, 0.9].map((o) => onRoof(row[i] - 9, 11.5, R.back + o)), 0.08, 0.01); for (const x of row) for (const [k, o] of [-0.9, 0, 0.9].entries()) spans.push({ a: onRoof(x - 9, 11.5, R.back + o), b: onRoof(x + 9, 11.5, R.back + o), d: 0.08, sag: 0.004 * (k + 1) }); }
  join(frame(R.out, R.back), frame(R.out, R.front)); join(frame(R.out, R.front), hooks(own.spots[0], LIVE, -STRING), 0.07, 0.03);
  const T = TOWN_YARD, th = Math.PI / 2 - T.heading * Math.PI / 180, spot = (x, z) => toWorld(T, x, z), tY = Math.min(...[[-20, -18], [20, -18], [20, 18], [-20, 18], [0, 0]].map(([x, z]) => land.at(...spot(x, z)))), tAt = (x, y, z) => { const [a, b] = spot(x, z); return [a, y + land.at(a, b), b]; }, seatT = (l) => l.map((p) => { const [a, b] = spot(p.x, p.z); return { x: a, y: land.at(a, b), z: b, yaw: th + (p.yaw || 0) }; });
  const tS = kit.shadow({ center: [T.x, tY, T.z], radius: 40, size: 1024, lamps: TOWN_PLACES.lamp.map((l) => ({ at: tAt(l.x, 8.6, l.z + (l.z > 0 ? -2 : 2)), power: 4, reach: 28 })) }); tS.hold = true;
  await rest(); group.add(fence(seatT(TOWN_PLACES.fence), tS), dress(await joined('town-yard', things(Object.keys(TOWN_PLACES).filter((n) => n !== 'fence'), (n) => seatT(TOWN_PLACES[n])), 200, WEAR, tS)));
  const tFrame = GANTRY.map(([x, y]) => tAt(x, y, 13)); join(hooks(own.spots[own.spots.length - 1], LIVE, STRING), tFrame); join(tFrame, [-3.2, 0, 3.2].map((x) => tAt(x, 5.6, 6)), 0.05, 0.02); join([-3.2, 0, 3.2].map((x) => tAt(x, 5.6, 4)), [-1.6, 0, 1.6].map((x) => tAt(x, 6.8, -7)), 0.05, 0.02);
  const { poles, spans: small } = standing(RUNS, land); spans.push(...small); for (const [n, side] of [['to the west station', 1], ['to the motel', -1]]) { const [p, q] = RUNS[n], yaw = Math.atan2(q[0] - p[0], q[1] - p[1]); join([0, 0.7, 1.4].map((a) => tAt(side * (1.5 + a), 4.6, -9.5)), hooks({ x: p[0], y: land.at(...p), z: p[1], yaw }, WIRES), 0.03, 0.02); }
  // the station by the town road hangs on the big substation, off its back
  { const [p, q] = RUNS['to the town station'], yaw = Math.atan2(q[0] - p[0], q[1] - p[1]); join([[-52, 11.5, 30], [-42, 11.5, 30], [-34, 11.5, 30]].map(W), hooks({ x: p[0], y: land.at(...p), z: p[1], yaw }, WIRES), 0.03, 0.02); }
  await rest(); { const sets = shapes(Works), part = (n) => partOf(n, sets[n].map(([surface, list]) => { const g = mergeGeometries(list.map((v) => v)); geo(g, { box: true }); owned.push(g); return { surface, geometry: g }; })), wood = { timber: { tint: [0.72, 0.62, 0.52], wear: 0.1 } }; const set = {}; for (const n in poles) { await rest(); set[n] = [part(n), part(`${n}_far`), poles[n], 240]; }
    group.add(await joined('poles', set, 250, { ...WEAR, ...wood })); }
  await rest(); group.add(kit.apron('gravel', { x: T.x, z: T.z, r: 29, heightAt: (x, z) => land.at(x, z), cell: 2, dust: 0.1, colour: [0.36, 0.285, 0.225] }), tS.ground((x, z) => land.at(x, z), kit.light, { step: 2 }), tS.pools((x, z) => land.at(x, z), kit.light, { step: 2 }));

  // the hub's vents, a little off its side of the line's end, and the small house where the cable goes under
  { const [vx, vz] = polar(-50, 172), [hx, hz] = polar(-39.5, 158), y = land.at(vx, vz), v = kit.shadow({ center: [vx, y, vz], radius: 62, size: 1024 });
    group.add(dress(kit.one(Y.vents, { at: [vx, y, vz], yaw: 0.9, far: Y.vents_far, farAt: 260, shadow: v, wear: WEAR })), dress(kit.one(Y.house, { at: [hx, land.at(hx, hz), hz], yaw: 0.9, far: Y.house_far, farAt: 260, shadow: v, wear: WEAR })), v.ground(heightAt, kit.light, { step: 2.5, feet: [{ x: vx, z: vz, r: 7 }] })); }

  // red lamps on every other pylon, at the tips of its horns, one draw
  { const at = lamps.flatMap((q) => hooks(q, TIPS)), g = new THREE.IcosahedronGeometry(0.4, 1), im = new THREE.InstancedMesh(g, red, at.length), M = new THREE.Matrix4(); at.forEach(([x, y, z], i) => im.setMatrixAt(i, M.makeTranslation(x, y + 0.35, z))); im.name = 'pylon-lamps'; im.userData.noShadow = true; im.computeBoundingSphere(); group.add(im); owned.push(g); }
  const w = wires({ ...ctx, spans }); group.add(w.group); owned.push(w); sh.hold = tS.hold = false;
  return { group, dispose() { owned.forEach((o) => o.dispose()); }, stats: { pylons: light1.length + stout.length, poles: Object.values(poles).flat().length, spans: spans.length } };
}
