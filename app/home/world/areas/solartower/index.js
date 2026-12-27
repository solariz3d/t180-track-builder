// app/home/world/areas/solartower/index.js: THE SOLAR TOWER AND ITS FIELD. What build() is given and what it returns: ../index.js. Where it stands and why:
// ../plan.js. Where its own things stand: layout.js. The mirrors: field.js. The receiver and its glow: glow.js. The floor and the ways: ground.js. The buildings at
// its foot: block.js, and those from afar: far.js.
// Shapes: tools/blender/solartower/, rebuilt by `node tools/hub-assets.cjs solartower`.
import { AREAS, toWorld, yawOf } from '../plan.js';
import { rings, TOWER, LAMPS, headOf } from './layout.js'; import { pace } from '../aqueduct/mesh.js';
import { makeField } from './field.js';
import { makeGlow } from './glow.js';
import { makeGround } from './ground.js';
import { makeBlock } from './block.js';

export async function build(ctx, place, shared) {
  if (!shared) throw new Error('the solar tower needs the kit');
  const held = [], kit = { ...shared, shadow: (o) => { const s = shared.shadow(o); s.hold = true; held.push(s); return s; } };   // its shadows are on hold till all of it stands: another place's kit.ready() may come before (kit/index.js)
  const { THREE } = ctx, group = new THREE.Group(), yaw = yawOf(place); group.name = 'area-solartower';
  group.position.set(place.x, place.y, place.z); group.rotation.y = yaw; group.updateMatrixWorld(true);   // where the loader will stand it: the shadows are taken before that
  const wp = (x, y, z) => { const [a, b] = toWorld(place, x, z); return [a, place.y + y, b]; };
  // twelve lamps light things: the posts nearest the tower, two at the shaft's fins, two on the terrace, one at the hall's door; the other posts only glow
  const lit = [...LAMPS].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).slice(0, 7).map(headOf), lamps = [...lit, [13, 2.4, 17], [-13, 2.4, 17], [33, 5.6, -34], [6, 152, 9], [-9, 152, -4]].map(([x, y, z]) => ({ at: wp(x, y, z), colour: [1, 0.72, 0.42], power: 6, reach: 38 }));
  const S = kit.shadow({ center: wp(0, 40, 0), radius: 185, size: 2048, lamps });
  const [towers, helio] = await Promise.all([kit.load('solartower/tower.glb'), kit.load('solartower/heliostat.glb')]); await ctx.breathe();

  // ---- the tower ----
  const wear = { concrete: { tint: [1.5, 1.52, 1.56], streak: 0.6, dust: 0.4, low: [3, 0.45], rust: 0 }, painted: { tint: [1.45, 1.45, 1.42], rust: 0, streak: 0.5, wear: 0.25, metal: 0.1 }, white: { as: 'painted', tint: [1.75, 1.74, 1.7], rust: 0, wear: 0.1, streak: 0.45, dust: 0.2, low: [0, 0] } };
  group.add(kit.one(towers.tower, { far: towers.tower_far, farAt: 900, shadow: S, wear }));
  const glow = makeGlow({ ctx }), land = ctx.land.local(place), soon = pace(ctx.breathe, 2), all = rings(land); let ring = all.next(); while (!ring.done) { await soon(); ring = all.next(); }
  await ctx.breathe(); const places = ring.value, ground = await makeGround({ ctx, kit, shadow: S, places, land, rest: soon }); await ctx.breathe(); group.add(glow.group, ground.group);
  // the lift's windows: sky by day, lit by night
  const pane = new THREE.MeshBasicNodeMaterial(); pane.name = 'solartower-pane'; pane.setupEnvironment = () => null;
  { const { Fn, vec3, positionWorld, normalWorld, normalize, reflect, cameraPosition, smoothstep, hash, floor } = ctx.TSL, L = ctx.light;
    pane.colorNode = Fn(() => { const P = positionWorld, R = reflect(normalize(P.sub(cameraPosition)), normalize(normalWorld)), on = hash(floor(P.y.div(7.6))).mul(0.6).add(0.4); return L.fog(L.skyOf(vec3(R.x, R.y.abs(), R.z)).mul(0.35).add(0.01).add(vec3(1, 0.72, 0.4).mul(1.6).mul(on).mul(smoothstep(0.3, 0.8, L.U.night))), P); })(); }
  for (const q of towers.tower_glass.prims) { const m = new THREE.Mesh(q.geometry, pane); m.name = 'tower-lift-glass'; group.add(m); }
  // the terrace's planting: a trough all the way round, thick, some of it over the lip
  const bushes = []; for (let i = 0; i < 78; i++) { const a = i / 78 * 2 * Math.PI, k = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, r = 11.3 + (k - 0.4) * 0.9; bushes.push({ x: r * Math.cos(a), y: 147.65 - (k > 0.75 ? 0.7 : 0), z: r * Math.sin(a), yaw: i * 2.4, scale: 0.75 + k * 0.7 + (k > 0.75 ? 0.3 : 0) }); }
  const planted = kit.many(towers.bush, bushes, { tile: 60, shadow: S, wear: { painted: { tint: [0.14, 0.24, 0.07], rust: 0, wear: 0, dust: 0.12, streak: 0, low: [0, 0], twoSided: true, vary: 0.25 } } });
  const block = await makeBlock({ ctx, kit, floor: ground.floor, shadow: S, pane, wp, tuft: helio.tuft, bushes: { part: towers.bush, places: bushes, object: planted } }); group.add(block.group); await ctx.breathe();

  // ---- the mirrors ----
  const field = await makeField({ ctx, kit, shapes: helio, places }); await ctx.breathe();
  group.add(field.shade);
  if (ctx.cast) { const [x, z] = toWorld(place, 0, 0); ctx.cast([{ x, z, r: 7.5, top: place.y + 150 }, { x, z, r: 11, top: place.y + TOWER.h }]); }

  // from afar: the mirrors' far version, and the buildings' and the gate's. The loader shows and hides the mirrors' near one, by the distance to the middle; theirs goes by that.
  // The other two choose by their own edges, so the group that holds all three is always shown, and each of them says whether it is
  const far = new THREE.Group(); far.name = 'solartower-far'; far.add(field.far, block.far);
  const eye = new THREE.Vector3(), own = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const setSun = (sun) => { own.copy(sun.dir).applyAxisAngle(UP, -yaw); field.setSun(own, sun.el); glow.setSun(sun.el); };
  const tick = (dt, { camera }) => { eye.setFromMatrixPosition(camera.matrixWorld); group.worldToLocal(eye); field.tick(eye); const close = field.standing(); far.visible = true; field.far.visible = !close; ground.tick(eye, !close); block.tick(dt, eye, camera.fov); };
  const shown = () => { if (ctx.dropPlant) ctx.dropPlant(); };   // the desert's plain tower and its mirrors
  const dispose = () => { field.dispose(); glow.dispose(); ground.dispose(); block.dispose(); pane.dispose(); };
  for (const s of held) s.hold = false;
  return { group, far, near: async () => field.near, swap: 1750, footprints: [{ x: 0, z: 0, r: place.footprint.r }], tick, setSun, shown, dispose, stats: Object.defineProperties({ ...field.stats }, Object.getOwnPropertyDescriptors(block.stats)) };
}
