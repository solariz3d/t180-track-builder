// app/home/world/themes/solar_carpark.js: THE SHOWROOM (world.js WORLDS 'og'), one world of <t180-world> (world.js): the round hub in the desert, two planted rings of
// concrete over the cars. This file is the world's entry: the order in which the parts are put together. The sizes they share are ../hub/sizes.js; the parts are in ../hub/:
//   shell.js      the slab's underside, ribs and columns, the lower ring, the gate      roof.js    the open roof and the upper ring
//   roads.js      the path in, the loop, the spiral                                     garden.js  planters, trees, leaves, vines
//   floor.js      the floor                                                             bays.js    the fixtures round each car
//   materials.js  concrete, steel, soil and the rest, under plain names                 sun.js     the one sun by the clock, its shadow, the air, the light on a surface
//   speakers.js   the speakers by the wall
// THE RING'S WORKINGS ARE og.js's, by import: og.build makes the turntables, the fixtures, the one bay light set, the glide and the SSR post, and this world
// is built round it; og still switches the bays' lights. All made in code (no downloaded model, picture or texture).
// THE PAINT REFLECTS THE ROOM: its environment is one capture of this room from inside, taken at the open, last before the first frame; its share follows the day.
// W.solar (the measuring surface, for the stills): view('wide' | 'close' | null) moves the camera off the glide's place; info() the room's sizes and its
// sky; clock(date | null) sets the clock by hand (also ?solarClock=<date> at the open) and takes the shadows at once; rebake() takes them now;
// sunTo([x, y, z] | null) sets the sun's travel by hand; digest() where the sun stands and what falls on each bay.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import * as og from './og.js';
import { grainOf } from '../kit/surface.js';
import { buildDesert } from '../outside/desert.js';   // the world round the hub
import { askMade } from '../outside/made_ask.js';
import { hubSizes } from '../hub/sizes.js';
import * as shell from '../hub/shell.js';
import * as roof from '../hub/roof.js';
import * as roads from '../hub/roads.js';
import * as speakers from '../hub/speakers.js';
import { createSun } from '../hub/sun.js';
import { createMaterials } from '../hub/materials.js';
import * as garden from '../hub/garden.js';
import * as novice from '../hub/novice.js';
import { noviceSolids } from '../hub/novice_plan.js';
import { SAMPLES } from '../hub/garden_leaf.js';
import { createRoomCapture } from '../hub/room.js';
import { pageTurn } from '../pageturn.js';
import { dressBays } from '../hub/bays.js';
import { darkBays } from '../hub/bays_dark.js';
import { layFloor } from '../hub/floor.js';
import { depthFirst } from '../hub/depth_first.js';
import { createHeat } from '../hub/heat.js';
import { either } from '../depth.js';
import { hubSolids, carSolid, standAt, BOUND } from '../walk/feet.js';
import { hallSolids, boundsOf } from '../walk/hall.js';
import { protosPlan } from '../areas/protos/plan.js';
import { poolSolids } from '../roadside/ring/index.js';
import { frameAt, slotPhi, toWorld, CAM_LOCAL, TARGET_LOCAL } from '../ringlayout.js';
const { vec4 } = TSL;
export { OLD_SUN } from '../hub/sun.js';

export const lens = { ...og.lens, far: 12000 };   // far enough for the desert's far walls and its ground's edge
export const load = og.load;
// the desert's sums, asked for before anything of the world is known (world.js calls this as the hub looks for its cars): they need nothing of it, and build takes them up. Returns their end
let begun = null;
export function ahead() { if (begun) begun.stop(); const mine = begun = askMade(); return () => { if (mine) mine.stop(); if (begun === mine) begun = null; }; }

// THE SKY IS DRAWN LAST. As the scene's background, three draws it first, over every pixel and with no depth test, and the building, the garden and the land then
// cover most of what was worked out. So it is a sphere of our own with the same picture, set on the far plane as three sets its own, and drawn after everything
// solid: the card works the sky out only where nothing stands before it. What is see-through (the stars among it) is still drawn after it, as before.
// The mirror under the cars draws its own layer alone, so it has no sky, as before; the room's capture draws this sphere as it drew the background
const SKY_ORDER = 1000;   // after every solid thing in the world
function skyLast(sky) {
  const { cameraProjectionMatrix, modelViewMatrix, positionLocal } = TSL, m = new THREE.NodeMaterial(); m.name = 'sky';
  const at = cameraProjectionMatrix.mul(vec4(modelViewMatrix.mul(vec4(positionLocal, 0)).xyz, 1));   // turned with the eye, never moved with it
  Object.assign(m, { side: THREE.BackSide, depthWrite: false, fog: false, lights: false, vertexNode: at.setZ(either(at.w, TSL.float(0))), colorNode: vec4(sky) });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 32), m); mesh.name = 'sky'; mesh.frustumCulled = false; mesh.renderOrder = SKY_ORDER; mesh.userData.noShadow = true; mesh.raycast = () => {};
  return mesh;
}

export async function build(ctx) {
  const { scene, camera, N, chosen, W } = ctx, S = hubSizes(N), { rr, bays, edge } = S;
  const made = begun || askMade(); begun = null; ctx.cleanup(() => { if (made) made.stop(); });   // the desert's sums, begun before the building of the hub (ahead) or beside it
  const w = await og.build({ ...ctx, ringR: rr, bays, ownSky: true });   // the ring, as og draws it, at this world's radius and angles (og sets W.ringR, W.bays)
  const room = new THREE.Group(); room.name = 'hub-room'; scene.add(room);
  const sun = createSun(ctx, S), mats = createMaterials(sun), parts = {};
  ctx.cleanup(() => sun.dispose());
  // a real slab's grain on the cast concrete in the open: a scanned picture, on hand before anything is drawn
  const kitDir = new URL('../assets/kit/', import.meta.url), scan = await ctx.timed('the concrete\'s grain', async () => { const r = await fetch(new URL('surfaces.json', kitDir)); if (!r.ok) throw new Error(`surfaces.json answered ${r.status}`);
    const g = grainOf({ base: kitDir, table: await r.json(), name: 'concrete' }); await g.ready; return g; });
  ctx.cleanup(() => scan.dispose()); mats.scan = { concrete: scan.at };

  // ---- the building ----
  for (const [name, part] of Object.entries({ shell, roof, roads, speakers })) { const p = parts[name] = part.build(ctx, S, mats); scene.add(p.group); ctx.cleanup(() => { p.group.removeFromParent(); p.dispose(); }); }
  if (scene.userData.novice) { const p = parts.novice = novice.build(ctx, S, mats, scene.userData.novice.name); scene.add(p.group); ctx.cleanup(() => { p.group.removeFromParent(); p.dispose(); }); }   // the beginners' car, where one is installed
  const rigL = dressBays(ctx, S, mats, room, w);   // og's bay lights, in this room's colours
  layFloor(ctx, S, mats, rigL);
  const green = parts.garden = garden.build(ctx, S, mats, [...parts.shell.troughs, ...parts.roof.troughs]); scene.add(green.group); ctx.cleanup(() => { green.group.removeFromParent(); green.dispose(); });

  // ---- the sun: everything that stands throws its shadow, the turntables' plinths with it ----
  for (const p of Object.values(parts)) sun.cast(p.group, p.footprints);
  sun.cast(room);
  const bayLamps = darkBays({ slots: ctx.slots, group: scene, mirrored: w.mirror && w.mirror.bars }); ctx.cleanup(() => bayLamps.dispose());   // the lamps that are off, one draw for all the bays, and one of their bars in the turntables' mirror
  await ctx.timed('the sun\'s shadow', () => sun.start());

  // THE DESERT ROUND THE HUB, its sky with the moon over it, built before the paint's capture so it is reflected
  const desert = await ctx.timed('desert', () => buildDesert({ scene, made, toSun: sun.desertSun(), hubSun: sun.sunAt, hubLight: sun.spillOn, hubAir: sun.takeDust, hubEdge: S.gate.r1, hubBack: S.back.a }));
  await ctx.timed('the trees\' pictures', () => green.ready);   // asked for when the garden was built: here they have long come
  sun.follow(desert);
  const sky = skyLast(sun.moonOn(scene.backgroundNode)); scene.backgroundNode = null; scene.add(sky);   // (THE SKY IS DRAWN LAST, above)
  ctx.cleanup(() => { sky.removeFromParent(); sky.geometry.dispose(); sky.material.dispose(); });
  ctx.cleanup(() => desert.dispose());
  if (!desert.takesHubSun) { const s = sun.groundShadow(S.sand); scene.add(s); ctx.cleanup(() => { s.removeFromParent(); s.geometry.dispose(); s.material.dispose(); }); }   // a desert that asks hubSun(P) for itself needs no sheet

  // the heat of the day: mist off the upper ring, the shimmer far off (the finish bends the picture by it)
  const heat = createHeat({ S, mats, sun, land: desert.land, camera }); scene.add(heat.group); ctx.cleanup(() => heat.dispose()); W.heat = heat;

  // THE PAINT REFLECTS THE ROOM: one capture from inside, between the ring and the spiral near slot 0, made a PMREM once (og's MRT meshes hidden: a
  // material with its own mrtNode cannot draw into the capture's one target)
  const hid = []; scene.traverse((o) => { if (o.isMesh && o.visible && o.material && o.material.mrtNode) hid.push(o); });
  for (const m of hid) m.visible = false;
  const capR = (S.spiral.wallR + rr - 3.6) / 2, capA = bays[0];
  // It is drawn as the frame draws the scene, and with the environment node the scene keeps, so the shaders built for it are the scene's own (hub/room.js): what
  // the paint mirrors meanwhile is og's sky, and the line of light over the cars is left out, as they always were in this picture
  // IT IS TAKEN LAST (`last`, just before the first frame), and what it needs is asked for here and not waited for: the room's shaders, which are the frame's own, and the filter's. Waited for
  // here, the cars and all that is asked for after them began only once the last of the room's was made, and the opening was the two waits end to end
  const mirrored = TSL.pmremTexture(scene.environmentNode.value), ringSeen = TSL.uniform(0); scene.environmentNode = mirrored.add(sun.ringEnv().mul(ringSeen));   // and after dark the line of light over the cars, which the capture may not have seen lit
  const seen = createRoomCapture({ renderer: ctx.renderer, scene, samples: SAMPLES, position: new THREE.Vector3(capR * Math.cos(capA), 2.5, capR * Math.sin(capA)) }), capture = () => seen.take();
  // THE SLOWEST FIRST. The sky and the river take the card's compiler the longest by far, and the river was asked for only once everything else was done: the whole opening then waited for
  // it alone. Asked for here they are made while the room's own are written; `ahead` is waited for before the first frame (world.js)
  const { made: slow } = await ctx.timed('the slow shaders asked for', () => seen.write(pageTurn, [sky, ...desert.slow()]));
  const landBack = desert.plain();
  const { made: rooms } = await ctx.timed('the room\'s shaders asked for', () => seen.write(pageTurn, null)), ahead = Promise.all([slow, rooms, seen.filter()]); ahead.catch(() => {});
  for (const m of hid) m.visible = true;
  landBack();
  // the cars stand by then and are left out, as is the depth laid down first: the picture is the empty room's, whenever it is taken
  const last = async () => { const away = [...hid, ...ctx.slots.flatMap((s) => [s.placed, s.far])].filter((o) => o && o.visible), back = desert.plain(); for (const o of away) o.visible = false; first.on(false);
    try { const envRT = capture(); mirrored.value = envRT.texture; ringSeen.value = 1; } finally { for (const o of away) o.visible = true; first.on(true); back(); }
    seen.dispose(); w.dropSky(); };
  const first = depthFirst([scene]); ctx.cleanup(() => first.dispose());   // the building's depth before its paint; the capture needs none
  sun.apply();   // the environment's share, the room's light and the exposure, for the sky now

  // ---- the stills' views (W.solar), over the glide's place ----
  let view = null; const P = S.spiral;
  W.solar = { view: (m) => { view = m || null; }, depthFirst: first, clock: sun.clock, rebake: sun.rebake, sky: sun.info, sunTo: sun.sunTo, digest: sun.digest, made: desert.made, desert,
    // round: the open side is `edge` on every bearing; half is the same figure, for whatever still reads the old name. gate: its bearing (rad)
    info: () => ({ round: true, rr: +rr.toFixed(2), half: +edge.toFixed(2), edge: +edge.toFixed(2), gate: S.gate.a, back: S.back.a, gapStep: S.lower.step, trees: green.info.edgeTrees.map((a) => +a.toFixed(4)), cols: S.ribs.filter((r) => r.on.length).map((r) => +r.a.toFixed(4)), bays: bays.map((a) => +a.toFixed(4)), openR: S.openR, columns: S.columns.length, helix: P.wallR,
      ramp: { rc: P.rc, rin: P.r0, rout: P.r1, lane: P.width, grade: +(100 * P.grade).toFixed(2), a0: P.a0, a1: P.a1, rise: S.deckY, turns: 1 }, leaves: green.info.leaves, bayVis: sun.bayVis(), sky: sun.info() }) };
  // an idle shot about another car (the core's stage): the bay lights and the sun's share on a car go to slot i, or back to the chosen car (null)
  let litFor = null;
  const light = (i, rise) => { litFor = i; w.light(i === null ? chosen() : i, rise); bayLamps.tick(); };
  // an area's close version: null when the world has no such area, true when it is in, false while it is not; ask: have it made now, wherever the camera stands
  const near = (name, ask) => { const A = desert.areas; if (typeof A.near === 'function') return A.near(name, ask); const all = A.info(), a = all && all.areas[name]; return a ? !!a.near : null; };
  // the same for every place an eye at [x, y, z] sees close to; and whether all that is meant to show from where the eye is now has reached the card
  const nearAt = (eye, ask) => desert.areas.nearAt(eye, ask), whole = () => desert.areas.whole();
  const bring = (name) => (desert.areas ? desert.areas.bring(name) : false);
  // the places outside that are needed all stand (they come in one by one after the hub opens, areas/need.js)
  let landHere = false, landAsked = false;
  // the shot of this name can be cut to: all it shows stands (areas/shows.json). Where that is not known, all there is has to. cue: it is cut to next, so what it shows is loaded first
  const stands = (shot) => { const yes = desert.areas.stands(shot); return yes === null ? landIn() : yes; }, cue = (shot) => desert.areas.cue(shot);
  const landIn = () => { if (desert.areas.isIn) return desert.areas.isIn(); const d = desert.areas.done; if (d && !landAsked) { landAsked = true; d.then(() => { landHere = true; }); } return landHere; };
  const place = () => {
    bayLamps.tick(); sun.keep();
    w.place(); const i = chosen(); sun.carLight(litFor === null ? i : litFor);
    if (!view) return;
    const f = frameAt(slotPhi(i, N, bays), N, rr), cam = toWorld(f, CAM_LOCAL), tg = toWorld(f, TARGET_LOCAL), d = new THREE.Vector3(cam[0] - tg[0], 0, cam[2] - tg[2]).normalize();
    if (view === 'wide') { const back = Math.min(6, edge - 2.5 - Math.hypot(cam[0], cam[2])); camera.position.set(cam[0] + d.x * back, 4.4, cam[2] + d.z * back); camera.lookAt(tg[0] * 0.3 - 5, 2.3, tg[2] * 0.3); camera.fov = 62; }
    else { camera.position.set(tg[0] + (cam[0] - tg[0]) * 0.42, 2.35, tg[2] + (cam[2] - tg[2]) * 0.42); camera.lookAt(tg[0], 0.55, tg[2]); camera.fov = 32; }
    camera.updateProjectionMatrix();
  };
  // what there is to stand on and bump into, for the one who walks (walk/): a world that gives no feet has no walk
  // hall: the place behind the hub as areas/protos/index.js draws it, for the walk and for what is heard in there
  const before = (scene.userData.protos && scene.userData.protos.names.length) || 0, hall = protosPlan({ edge: S.gate.r1, back: S.back.a, ...(before ? { cars: before } : {}) });
  let solids = null; const feet = () => ({ solids: solids || (solids = [...hubSolids(S), ...poolSolids(S.gate.r1), ...hallSolids(hall, S), ...(scene.userData.novice ? noviceSolids(S) : [])]), standAt: (i) => standAt(S, i), car: carSolid, bound: boundsOf(BOUND, hall) });
  // the samples the scene pass is drawn with (world.js), and the frame's alpha held at 1 (alpha-to-coverage leaves an edge's resolved alpha
  // under 1, which the page's black would show through)
  // the cars once more, as the turntables mirror them: made before the frame is, while the room's own are still under way. Asked for after it, the hub stood ready and waited for them
  const early = () => (w.mirror ? w.mirror.warm() : null);
  return { ...w, heat, ahead, early, last, place, light, near, nearAt, bring, first: desert.areas.first, whole, landIn, stands, cue, breathe: desert.breathe, few: desert.areas.few, rewritten: desert.areas.rewritten, feet, hall, samples: SAMPLES, post: SAMPLES ? (sp) => vec4(w.post(sp, heat.bend).rgb, 1) : (sp) => w.post(sp, heat.bend) };
}
