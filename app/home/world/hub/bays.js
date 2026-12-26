// app/home/world/hub/bays.js: THE BAYS. dressBays(ctx, S, mats, room, w) hides og's own fixtures and dresses every slot of its ring (w, og's world) as this
// building's bay: the light bars' hung frame, the blades' masts, the plinth with its lit groove, the steel turntable. Returns og's bay lights, recoloured.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { panelLight } from './panels.js';   // the light panels' sum, with nothing done twice
import { noise as mx_noise_float } from './noise.js';   // three's, quicker to compile
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { buildSlot, R as TT_R, H as TT_H } from '../ringlayout.js';
import { fallTo, RING } from './sun.js';
import { strip } from './materials.js';
import { groove, over } from './cast.js';
const { Fn, float, vec2, vec3, vec4, cameraPosition, positionWorld, normalize, normalWorld, abs, fract, length, smoothstep, mix, atan, max, min, step, positionLocal, dot, pow, normalView, positionViewDirection, lights: lightsOf, mrt } = TSL;

const BAY_BAR = 0xe6fff2, BAY_ACC = 0x48d6a0;          // the bay's own light, a cool tube white over the car, a leaf green on its blades and rings
// the turntable's steel in og's mirror (og.js MIRROR): the cars mirrored by the steel's own Fresnel (its F0 the albedo at its metalness) times K,
// blurred to a mip level BLUR of the mirror for the steel's roughness
const DECK_MIRROR = { K: 1.0, BLUR: 1.5 };
// HOW POLISHED THE DECKS ARE, one of these at a time (w.mirror.look(n), and W.mirror.look for whoever takes pictures of them). size: the mirror's, of the frame's; blur: its least mip
// level; soft: metres of blur for each metre what is mirrored stands over the deck; bars: the light bars are in it too; dark, gloss: the steel's own; gain: what it mirrors, times;
// edge: 1, one finish to the disc's very edge, 0, its outer half metre matte; coat: the clearcoat, which brings the screen's own reflection with it, and in that the blades' dark frames
// as two blocks beside the car, so a disc finished to its edge has none anywhere: the mirror alone carries the car
export const DECK_LOOKS = [
  { size: 0.5, blur: DECK_MIRROR.BLUR, soft: 0, bars: false, dark: 1, gloss: 0, gain: 1, edge: 0, coat: 0.25 },
  { size: 1, blur: 0.6, soft: 0, bars: false, dark: 1, gloss: 0, gain: 1, edge: 1, coat: 0 },
  { size: 1, blur: 0, soft: 0.05, bars: false, dark: 1, gloss: 0, gain: 1, edge: 1, coat: 0 },
  { size: 1, blur: 0, soft: 0.035, bars: true, dark: 0.5, gloss: 1, gain: 2.4, edge: 1, coat: 0 },
];
const DECK_LOOK = 3;

export function dressBays(ctx, S, mats, room, w) {
  const { scene } = ctx, { ceil: CEIL } = S, { concrete, sun: { haze, lightOf } } = mats;
  // ---- the car park's own bays. og's fixtures (posts, bars, blades, floor ring, the housings and their 12 m hangers) hidden; each bay a steel
  // ladder frame of two light bars hung on rods from the soffit, two steel masts carrying its blades, a precast plinth round the turntable with a lit
  // groove, the turntable in turned steel. The emitters wear og's own per-slot materials (og.js slotMats): og's light set still switches them on the
  // chosen bay only; their colour and the light set's are the car park's ----
  const { slots, meshReach } = ctx, litNow = w.lit();
  { let hidden = 0; const shells = [];
    for (const sl of slots) for (const c of sl.sg.children) { let own = false; c.traverse((o) => { if (o.material === sl.mats.bar) own = true; }); if (own) { c.visible = false; hidden++; } }
    scene.traverse((o) => { if (o.isMesh && o.parent === scene && o.material && o.material.isMeshPhysicalMaterial && o.material.metalness === 0.6 && o.material.roughness === 0.45) shells.push(o); });
    if (hidden !== slots.length || shells.length !== 1) throw new Error(`solar_carpark: og's fixtures not as expected (${hidden} slot groups, ${shells.length} housing meshes)`);
    shells[0].visible = false; }
  const barCol = new THREE.Color(BAY_BAR), accCol = new THREE.Color(BAY_ACC), rigL = [];
  scene.traverse((o) => { if (o.isRectAreaLight) { o.color.copy(o.userData.kind === 'bar' ? barCol : accCol); rigL.push(o); } });
  if (!rigL.length) throw new Error('solar_carpark: og\'s bay light set was not found');
  panelLight();
  const steel = mats.steelMat();
  const pIn = TT_R + 0.07, pOut = TT_R + 1.05;
  const plinthGeo = mergeGeometries([new THREE.RingGeometry(pIn, pOut - 0.04, 160, 1).rotateX(-Math.PI / 2).translate(0, TT_H, 0),
    new THREE.CylinderGeometry(pOut - 0.04, pOut, TT_H, 160, 1, true).translate(0, TT_H / 2, 0)].map(strip), false);
  const grooveGeo = new THREE.RingGeometry(pIn + 0.5, pIn + 0.55, 256, 1).rotateX(-Math.PI / 2).translate(0, TT_H + 0.003, 0);
  const plinthMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.75, metalness: 0 });
  { const pl = positionLocal, alb = concrete(atan(pl.z, pl.x).mul(length(pl.xz)), length(pl.xz).add(pl.y)).mul(0.78);
    plinthMat.colorNode = alb; plinthMat.lightsNode = lightsOf(rigL);   // the bay's own light set and nothing else (the sun is in its emissive)
    plinthMat.emissiveNode = Fn(() => { const P = positionWorld; return haze(lightOf(alb, P, normalize(normalWorld)), P); })(); }
  const uDark = TSL.uniform(1), uGloss = TSL.uniform(0), uGain = TSL.uniform(1), uEdge = TSL.uniform(0), uCoat = TSL.uniform(0.25);
  // how high over the deck stands what a point of it mirrors, m: the way from it to the car's footprint, as steep as the eye looks down. The deck turns with its car, so its own
  // frame is the car's
  const mirrored = (half) => { const from = positionLocal.sub(TSL.modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz), q = abs(positionLocal.xz).sub(half.mul(0.92)), off = length(max(q, vec2(0, 0))); return off.mul(abs(from.y)).div(length(from.xz).max(0.05)).min(3.5); };
  const deckStyle = (m, half) => {   // the turntable: turned steel, eight plates round a hub, an outer band, its sides dark
    const pl = positionLocal, rad = length(pl.xz), ang = atan(pl.z, pl.x), up = step(0.5, normalWorld.y);
    const a8 = fract(ang.div(2 * Math.PI / 8)), sd = max(min(a8, float(1).sub(a8)).mul(2 * Math.PI / 8).mul(rad), fallTo(0.54, 0.56, rad));
    const way = pl.xz.div(rad.max(1e-4)), line = (d, w) => groove(0.003, 0.01, d, over(pl.xz, w));   // way: out from the middle
    const seams = line(sd, vec2(way.y.negate(), way.x)).mul(line(abs(rad.sub(TT_R - 0.28)), way)).mul(line(abs(rad.sub(0.55)), way)).mul(0.6).add(0.4);
    const turned = mx_noise_float(vec3(rad.mul(60), ang.mul(0.8), 0.5)).mul(0.07).add(mx_noise_float(vec3(pl.xz.mul(0.8), 2.5)).mul(0.06)).add(1);
    const alb = mix(vec3(0.16, 0.165, 0.17), vec3(0.42, 0.43, 0.44).mul(uDark).mul(turned).mul(seams), up);
    m.colorNode = alb; m.metalness = 0.8; m.roughness = 0.38; m.clearcoat = 0.25; m.clearcoatRoughness = 0.3;
    // a look with edge 0 has its outer band matte: the rim mirrored the blades' dark
    // frames as two blocks either side of the car, seen on the deck at radius 3.15-3.54 m from the hub; a fade over the last 0.4 m only softened them,
    // so the gloss goes over 0.3 m and the deck is matte from TT_R - 0.5 out (the reflection there, env and SSR, which follows the clearcoat, gone)
    const rim = smoothstep(TT_R - 0.8, TT_R - 0.5, rad).mul(float(1).sub(uEdge)); m.roughnessNode = mix(mix(float(0.38), float(0.24), uGloss), float(0.9), rim); m.clearcoatNode = mix(uCoat, float(0), rim);
    m.emissiveNode = Fn(() => { const P = positionWorld; return haze(lightOf(alb.mul(0.45), P, normalize(normalWorld)), P); })();
    if (w.mirror) {   // the cars in the top, as the steel reflects (og.js MIRROR; og's clearcoat weight replaced)
      // (the blades are not in the mirror, so out to the edge none of their dark comes with it; the seam in the steel stays, a fine line)
      const f0 = mix(float(0.04), dot(alb, vec3(0.2126, 0.7152, 0.0722)).mul(uGain), m.metalness).min(0.9), nv = abs(dot(normalView, positionViewDirection));
      // the screen's own reflection is weighed by the look's coat (og.js weighs it by the material's fixed 0.25, so without this a look with none still had the blades' dark feet lying on it)
      m.mrtNode = mrt({ refl: vec2(uCoat.mul(float(0.04).add(float(0.96).mul(pow(float(1).sub(nv), 5)))), float(1)) });
      m.outputNode = w.mirror.out(f0.add(float(1).sub(f0).mul(pow(float(1).sub(nv), 5))).mul(float(1).sub(rim)).mul(up).mul(DECK_MIRROR.K), mirrored(half));
    }
    m.needsUpdate = true; };
  slots.forEach((sl, i) => { const d = sl.deck; meshReach(d, true); deckStyle(d.material, sl.half); meshReach(d, false); deckStyle(d.material, sl.half); meshReach(d, i === litNow); });
  const tmp = buildSlot(THREE, { housing: steel, dark: steel }), bars = tmp.emitters.bars, blades = tmp.emitters.blades, lamps = [];   // lamps: the bars as they hang, for the mirror
  const bx = Math.abs(bars[0].position.x), by = bars[0].position.y, frame = [];
  scene.updateMatrixWorld(true);
  for (const sl of slots) {
    const add = (g) => frame.push(strip(g).applyMatrix4(sl.sg.matrixWorld));
    for (const b of bars) add(new THREE.BoxGeometry(0.5, 0.14, 6.7).translate(b.position.x, by + 0.075, 0));   // the bars' channels
    for (const zz of [-2.7, 2.7]) { add(new THREE.BoxGeometry(2 * bx + 1.0, 0.08, 0.12).translate(0, by + 0.19, zz));   // the ladder's rungs, and its rods to the soffit
      for (const xx of [-(bx + 0.45), bx + 0.45]) { add(new THREE.CylinderGeometry(0.014, 0.014, CEIL - by - 0.23, 6).translate(xx, (CEIL + by + 0.23) / 2, zz));
        add(new THREE.BoxGeometry(0.18, 0.03, 0.18).translate(xx, CEIL - 0.015, zz)); } }
    for (const b of blades) { add(new THREE.BoxGeometry(0.44, CEIL, 0.2).translate(0, 0, -0.13).applyQuaternion(b.quaternion).translate(b.position.x, CEIL / 2, b.position.z));   // a mast, floor to soffit
      add(new THREE.BoxGeometry(0.8, 0.04, 0.6).applyQuaternion(b.quaternion).translate(b.position.x, 0.02, b.position.z)); }
    add(new THREE.TorusGeometry(pOut - 0.02, 0.025, 6, 200).rotateX(Math.PI / 2).translate(0, TT_H, 0));   // the plinth's steel edge
    for (const b of [...bars, ...blades]) { const e = new THREE.Mesh(b.geometry, bars.includes(b) ? sl.mats.bar : sl.mats.blade); e.position.copy(b.position); e.quaternion.copy(b.quaternion); sl.sg.add(e); if (bars.includes(b)) lamps.push(e); }
    const plinth = new THREE.Mesh(plinthGeo, plinthMat); sl.sg.add(new THREE.Mesh(grooveGeo, sl.mats.ring), plinth);
    sl.reach.push(plinth); meshReach(plinth, sl.i === litNow);   // lit with its slot only (og's rule: the light set reaches the lit slot), as the deck
    sl.mats.bar.emissive.copy(barCol); for (const k of ['blade', 'ring', 'rim']) sl.mats[k].emissive.copy(accCol);
  }
  // the bars are made ready for the mirror through the core's compile queue (W.inPass), which is there only once the world is built: the look worn from the start gets its bars as the
  // mirror is warmed, before the hub is shown. mirror.bars: the lamps as they hang; whoever draws a bay's bars another way adds that too (bays_dark.js)
  if (w.mirror) { let worn = null; const barsIn = () => w.mirror.also(lamps, worn.bars), warm = w.mirror.warm; w.mirror.bars = lamps; w.mirror.warm = async () => { await warm(); await barsIn(); };
    w.mirror.look = (n) => { const k = DECK_LOOKS[n]; if (!k) throw new Error(`the decks have no look ${n}`); worn = k; w.mirror.size(k.size); w.mirror.blur(k.blur); w.mirror.soft(k.soft); uDark.value = k.dark; uGloss.value = k.gloss; uGain.value = k.gain; uEdge.value = k.edge; uCoat.value = k.coat; return ctx.W.inPass ? barsIn() : Promise.resolve(true); };
    w.mirror.look(DECK_LOOK); }
  // THE NIGHT RING (sun.js RING): one steel channel round the whole circle, resting on every bay's frame and hung between them, its underside the light
  { const { rr } = S, h = RING.half + 0.02, y = RING.y, ring = (a, b) => new THREE.LatheGeometry([a, b].map(([r, q]) => new THREE.Vector2(r, q)), 240), rods = Math.max(12, Math.round(2 * Math.PI * rr / 3.5));
    for (const [a, b] of [[[rr - h, y - 0.012], [rr - h, y + 0.07]], [[rr - h, y + 0.07], [rr + h, y + 0.07]], [[rr + h, y + 0.07], [rr + h, y - 0.012]]]) frame.push(strip(ring(a, b)));
    for (let i = 0; i < rods; i++) { const a = (i + 0.5) / rods * 2 * Math.PI; frame.push(strip(new THREE.CylinderGeometry(0.007, 0.007, CEIL - y - 0.07, 5).translate(rr * Math.cos(a), (CEIL + y + 0.07) / 2, rr * Math.sin(a)))); }
    const glass = mats.basic(); glass.colorNode = Fn(() => haze(mats.sun.ringLit(vec3(0.3, 0.3, 0.29).mul(mats.sun.uAmb)), positionWorld))(); const o = new THREE.Mesh(new THREE.RingGeometry(rr - RING.half, rr + RING.half, 240, 1).rotateX(Math.PI / 2).translate(0, y, 0), glass); o.name = 'night-ring'; o.userData.noShadow = true; room.add(o); }
  room.add(new THREE.Mesh(mergeGeometries(frame, false), steel));
  return rigL;
}
