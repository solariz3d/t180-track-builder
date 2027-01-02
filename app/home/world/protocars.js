// app/home/world/protocars.js: THE CARS FROM BEFORE, on the plates of the small round place behind the hub (areas/protos). They are the player's own, the program's list of them
// (controller.js state.protos), read where the hub reads its cars and written nowhere. From afar each is one light copy, near it is the car itself, by the hub's own rule and
// its own maker of copies (farcars.js); within SHARP.NEAR m it wears its full pictures.
//
// They come after the hub is whole and shown, one at a time, and once the place itself stands. A car is put on its plate only while nobody can see that plate, so none is ever seen to appear. But for the one he came to: brought there in a cut, he would look at an empty plate for as long as he stayed.
//
//   const cars = createProtoCars({ renderer, scene, camera, list, model, skin, full, free, send, pictures, meshReach, compile, after, far })
//     list              [{ id, skin, stage }]; stage: it stands in the middle, under the ring of light (areas/protos/stage.js). The place has as many plates (areas/protos/plan.js), and no more than its MOST cars are put there, the one on the stage not counted
//     model(id), skin(id, skin), full(id, skin)    Promises: the car (world.js buildModel), its small set and its full one. free(set): a full set given back
//     send(materials)   Promise: their pictures whole on the card, a piece a frame. compile(object) -> Promise. meshReach: the world's light on a mesh. far: createFarCars
//     after             a Promise: nothing is read before it
//   cars.stand(plates)  the place is ready: [{ x, y, z, yaw }] in the world, y the plate's top, yaw where a nose points        cars.frame(by, unseen, placed, flies)  once a frame; unseen: he is where their place cannot be made out, so whatever stands may show; flies: the camera is on its way, and no full pictures are begun but those of the car it goes to; placed: their place itself is seen        cars.near(i)  the plate he is on his way to, or would go to first: its car before the others, and in its full pictures wherever he is        cars.dress(i, skin)  the car there in another skin        cars.whole  a Promise: all that will stand do        cars.stands(i)  whether plate i has its car        cars.ready(i)  whether it has it in its full pictures too, or will not get them, or has been waited for LATE ms and gets them on the way        cars.bodies()  where they stand and how large, for who walks there        cars.state()        cars.dispose()
import * as THREE from '../../vendor/three/build/three.webgpu.js';
import { materialOf, allOf, stoodIn, freed } from './skinpieces.js';
import { createHang } from './carstickers.js';
import { haloOn } from './areas/protos/stage.js';
import { Fn, uv, vec2, vec3, float, abs, max, min, length, smoothstep, uniform, exp } from '../../vendor/three/build/three.tsl.js';

const SHARP = { NEAR: 45, GONE: 90 }, ROUND = 5, SPECK = 3, BESIDE = 15, SHADE = { out: 0.55, dark: 0.92, up: 0.012 }, FOOT = { wide: 0.27, long: 0.21, dark: 0.9 };   // m: where a car takes its full pictures and gives them back; a car's reach round its middle; points long, under which nobody sees it come; m: he stands before its plate; the dark under it, and round each tyre where it stands

// how the car is set down so that both its axles stand: the tilt about x and the lift, in its group's own metres (pos: where the model hangs in it). A car modelled nose up would hang its front tyres in the air; one with a part lower than its tyres, all four
export function standOf(corners, pos) {
  const w = (corners || []).map((c) => c && c.wheel).filter((q) => q && q.r > 0.1); if (w.length !== 4) return { tilt: 0, lift: 0, feet: [] };
  const feet = w.map((q) => ({ x: q.o[0] + pos.x, y: q.o[1] - q.r + pos.y, z: q.o[2] + pos.z })), axle = (a, b) => ({ y: Math.min(a.y, b.y), z: (a.z + b.z) / 2 }), f = axle(feet[0], feet[1]), r = axle(feet[2], feet[3]), k = (v, most) => Math.max(-most, Math.min(most, v));   // LF, RF, LR, RR
  const tilt = Math.abs(f.z - r.z) > 0.5 ? k((f.y - r.y) / (f.z - r.z), 0.04) : 0; return { tilt, lift: k(r.z * tilt - r.y, 0.2), feet };
}

// after dark the hub keeps a third of its room's light for the cars, for its own stand under their lamps; these have a lamp over each of them too, whose light no car takes, so they keep more of it
const LATE = 3000;   // ms a car that stands is waited for until its full pictures are in
const LEAST = 0.95, DAY = 1.35;   // and by day they stand in the shade of a roof with no lamps lit
// three tells two plain materials apart by everything but which environment they have: without a key of its own the car on the stage shares its shader with a proto of the same make, and one of them is lit as the other
const underRingKey = () => 'under the ring of light';
export function createProtoCars({ renderer, scene, camera, list, model, skin, full, free, send, meshReach: reach, compile, after, far }) {
  const group = new THREE.Group(), slots = [], buffer = new THREE.Vector2(), frustum = new THREE.Frustum(), seen = new THREE.Matrix4(), ball = new THREE.Sphere(); group.name = 'proto-cars'; const missed = new Set();   // the plates whose car could not be read: it will not come
  let gone = false, copies = null, env = null, due = -1, dueAt = 0, done = false, tell = null; const whole = new Promise((r) => { tell = r; }); const gain = uniform(1);
  const meshReach = (mesh, on, sl = null) => { reach(mesh, on); if (!env && scene.environmentNode) env = scene.environmentNode.mul(gain); if (!env) return; const m = mesh.material, own = sl && sl.lit; m.envNode = own ? sl.lit(env) : env; if (own) m.customProgramCacheKey = underRingKey; };   // (the far copies take the room's light alone)
  const underRing = (at) => { let node = null; return (room) => node || (node = room.add(haloOn(at))); };   // the one on the stage has the ring's light besides
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shades = [];
  // the dark a car lies in: whole under it, gone a hand's breadth past it
  const shadeFor = (size, feet) => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), all = uniform(new THREE.Vector2(size.wid + 2 * SHADE.out, size.len + 2 * SHADE.out)); m.name = 'proto-shade'; m.colorNode = vec3(0);
    m.opacityNode = Fn(() => { const q = abs(uv().sub(0.5)).mul(all).sub(all.mul(0.5).sub(SHADE.out + 0.08)), d = length(max(q, vec2(0))).add(min(max(q.x, q.y), float(0))); let light = float(1).sub(smoothstep(0.08 + SHADE.out, -0.12, d).mul(SHADE.dark)); const at = uv().sub(0.5).mul(all).mul(vec2(1, -1));
      for (const f of feet) { const e = at.sub(vec2(f.x, f.z)).div(vec2(FOOT.wide, FOOT.long)); light = light.mul(float(1).sub(exp(e.dot(e).negate()).mul(FOOT.dark))); } return float(1).sub(light); })();
    m.setupEnvironment = () => null; shades.push(m); const o = new THREE.Mesh(flat, m); o.scale.set(size.wid + 2 * SHADE.out, 1, size.len + 2 * SHADE.out); o.position.y = SHADE.up; o.name = 'proto-shade'; o.userData.noShadow = true; return o; };
  const hang = createHang({ on: (sl, m, yes) => { if (yes) meshReach(m, false, sl); }, ready: async (sl, meshes) => { const g = new THREE.Group(); for (const m of meshes) { const q = new THREE.Mesh(m.geometry, m.material); q.frustumCulled = false; g.add(q); } g.updateMatrixWorld(true); await compile(g); } });   // the graphics its skin lays on it
  const wear = (sl, set) => { const old = sl.placed, g = stoodIn(old, set, sl.fresh); if (g !== old) { sl.placed = g; if (old.parent) { sl.turn.add(g); old.removeFromParent(); } }   // (another skin may colour other single pieces: skinpieces.js)
    if (g !== old) freed(old); for (const mesh of g.children) { const m = materialOf(mesh, set); if (m) mesh.material = m; meshReach(mesh, false, sl); } hang.hang(sl, set); };
  // a set's shaders for this car, before a frame asks for them
  const ready = async (sl, set) => { const g = new THREE.Group(); for (const mesh of sl.placed.children) { const q = new THREE.Mesh(mesh.geometry, materialOf(mesh, set) || mesh.material); q.frustumCulled = false; meshReach(q, false, sl); g.add(q); } g.updateMatrixWorld(true); await compile(g); };

  const bring = async (car, at, i) => {
    const m = await model(car.id); if (gone) return; const set = await skin(car.id, car.skin); if (gone) return; await send(allOf(set)); if (gone) return;
    const sg = new THREE.Group(), turn = new THREE.Group(), fresh = () => m.group.clone(), placed = stoodIn(null, set, fresh), size = { len: 2 * m.half[1], wid: 2 * m.half[0], hgt: m.high, fwd: m.fwd }; sg.position.set(at.x, at.y, at.z); sg.rotation.y = at.yaw + (m.fwd < 0 ? Math.PI : 0); sg.visible = false; sg.add(turn);
    const set0 = standOf(m.group.userData.assembly, m.group.position); turn.rotation.x = set0.tilt; turn.position.y = set0.lift;
    const sl = { i, since: Infinity, id: car.id, skin: car.skin, sg, turn, placed, fresh, size, far: null, set, sharp: null, lit: car.stage ? underRing([at.x, at.y, at.z]) : null }; await ready(sl, set); if (gone) return;
    wear(sl, set); turn.add(sl.placed); const shade = shadeFor(size, set0.feet); sg.add(shade); const g = new THREE.Group(); g.add(shade.clone()); g.updateMatrixWorld(true); await compile(g); if (gone) return;
    group.add(sg); sl.since = performance.now(); slots.push(sl); if (car.skin !== sl.skin) dress(i, car.skin); };   // (another skin was picked while it was made)
  const stand = async (plates) => { if (gone || !list.length) return; await after; if (gone) return; scene.add(group);
    copies = far({ renderer, slots, camera, meshReach, lit: () => -1, compile }); if (copies) { copies.warm().catch(() => {}); copies.start(); }
    const left = [...list.keys()].filter((i) => plates[i]); while (left.length && !gone) { const i = left.splice(Math.max(0, left.indexOf(due)), 1)[0], car = list[i]; try { await bring(car, plates[i], i); } catch (e) { missed.add(i); if (!gone) console.error(`a car from before is not on its plate: ${e && e.message}`); } } if (!gone) { done = true; tell(); } };

  // the full pictures of a car one stands by, read as he comes and given back when he has gone
  const sharpen = (sl) => { const x = sl.sharp = { set: null, off: false }; (async () => { x.set = await full(sl.id, sl.skin); if (x.off || gone) return; await send(allOf(x.set)); if (x.off || gone) return; await ready(sl, x.set); if (x.off || gone) return; wear(sl, x.set); x.on = true; })()
    .catch((e) => { if (!gone) console.error(`a car from before keeps its small pictures: ${e && e.message}`); }).finally(() => { x.done = true; if (x.off && x.set) free(x.set); }); };
  const blunt = (sl) => { const x = sl.sharp; sl.sharp = null; x.off = true; if (x.on) wear(sl, sl.set); if (x.done && x.set) setTimeout(() => free(x.set), 0); };

  // another skin: worn as soon as its full pictures are whole on the card, and the last one asked for is the one it wears. NOT COMPILED: it is the same shapes in the same shaders with other pictures (world.js pbrFor), and a compile
  // stands in one line with the places outside, which held a skin back for 5 to 25 s. Its small pictures come after; until they are in (sl.owes) the car keeps the full ones however far he goes, or it would wear the skin before
  const dress = async (i, id) => { const sl = slots.find((s) => s.i === i); if (!sl || gone) return; const ask = sl.asks = (sl.asks || 0) + 1, late = () => gone || ask !== sl.asks; let big = null, worn = false;
    try { big = await full(sl.id, id); if (late()) return free(big); await send(allOf(big)); if (late()) return free(big);
      if (sl.sharp) blunt(sl); sl.skin = id; sl.owes = worn = true; sl.sharp = { set: big, on: true, off: false, done: true }; wear(sl, big);
      const small = await skin(sl.id, id); await send(allOf(small)); if (late()) return; sl.set = small; sl.owes = false;
    } catch (e) { if (big && !worn) free(big); if (!gone) console.error(`a car from before ${worn ? 'has no small pictures of its skin' : 'keeps the skin it wore'}: ${e && e.message}`); } };

  return {
    stand, whole, dress, bodies: () => slots.map((s) => ({ x: s.sg.position.x, y: s.sg.position.y, z: s.sg.position.z, yaw: s.sg.rotation.y, ...s.size })), near(i) { due = i; dueAt = performance.now(); },
    frame(by = camera, unseen = false, placed = true, flies = false) {
      if (gone || !slots.length) return; const px = renderer.getDrawingBufferSize(buffer).y / 2 * Math.abs(by.projectionMatrix.elements[5]); let looked = false; gain.value = Math.max(DAY, LEAST / Math.max(0.05, scene.environmentIntensity));
      for (const sl of slots) { const d = by.position.distanceTo(sl.sg.position);
        if (!sl.sg.visible && placed) { if (!looked) { camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem); looked = true; } ball.center.copy(sl.sg.position); ball.radius = ROUND; if (unseen || (sl.i === due && !flies && d < BESIDE) || sl.size.len * px / d < SPECK || !frustum.intersectsSphere(ball)) sl.sg.visible = true; }
        if (!sl.sharp && sl.skin && (sl.i === due || (!flies && sl.sg.visible && d < SHARP.NEAR))) sharpen(sl); else if (!flies && sl.sharp && !sl.owes && d > SHARP.GONE && sl.i !== due) blunt(sl); }
      if (copies) copies.frame(by); hang.step(slots); },
    ready: (i) => slots.some((s) => s.i === i && (!s.skin || (!!s.sharp && s.sharp.done) || performance.now() - Math.max(s.since, dueAt) > LATE)),
    missed: (i) => missed.has(i),   // its car could not be read: whoever waits for it need not
    spot: (i) => { const s = slots.find((x) => x.i === i); return s ? { x: s.sg.position.x, y: s.sg.position.y, z: s.sg.position.z, yaw: s.sg.rotation.y - (s.size.fwd < 0 ? Math.PI : 0), len: s.size.len } : null; },   // where the car on this plate stands, yaw where its nose points; null before it does
    stands: (i) => slots.some((s) => s.i === i),   // this plate has its car: the others may still be on their way
    state: () => ({ done, of: list.length, standing: slots.length, shown: slots.filter((s) => s.sg.visible).length, sharp: slots.filter((s) => s.sharp && s.sharp.on).length, far: copies ? copies.state() : null }),
    dispose() { gone = true; if (copies) copies.dispose(); for (const sl of slots) { if (sl.sharp) blunt(sl); hang.off(sl); } group.removeFromParent(); flat.dispose(); shades.forEach((m) => m.dispose()); },
  };
}
