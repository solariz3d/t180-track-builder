// app/home/world/themes/og.js (L353 O, the cut: exo_memory/loop/plan_hub_themes_2026-12-12.md section 2): THE OG WORLD, the showroom ring, as one world
// of <t180-world> (world.js, the core). Everything here moved out of world.js as it was; nothing it draws changed. The core owns the element, the
// renderer, the scene, the cars (read, worn, placed, compiled), the slot records and their turn groups, the camera object, the car's turn, the
// keys, the scene pass and its attachments, and the loop; this file owns what makes it the ring: the looks, the floor, the fixtures and decks, the
// one light set, the glide, and the post over the scene pass.
//
// THE RING (D707, his 13:45-13:52; the prototype and its timing: research/world_proto_2026-12-09/, handback/p-l318-world-A_2026-12-09.md "the ring"):
// every T-180 car the hub found stands on its own turntable, evenly round one circle, in the hub's car order (until he gives a list); the camera is
// outside looking in, so the far side of the ring stands behind the chosen car. Every slot has its fixtures, dark when off; ONLY the chosen slot is
// lit (his 13:48): its emitters, the one set of area lights placed there, and the look's one baked floor pool slid to it. Choosing a car glides the
// camera to it (GLIDE: an anticipation, a fast curve, the FOV widening with speed and snapping back with a small overshoot, the lights coming on at
// arrival); an arrow key pressed mid-glide retargets and never queues. A drag turns the chosen car and a fling eases back to a slow turn; the
// left button stays with the mode's panels (layer.js's root takes no pointer events, so a left press on the centre reaches here and is ignored).
//
// THE FLOOR LIGHT is baked per look, with no car in it (the plan's item 6): bake/<look>_slotsky.png (one slot alone, every fixture dark, the sky on)
// and bake/<look>_pool.png (one slot's fixtures alone, lit, the sky off), each traced in the slot's own frame, +-16 m, a pixel 0.25 E/pi. Each floor
// point takes the nearest slot's sky tile, plus the lit slot's pool. Both are per slot, so one set serves a ring of any size. The contact shadow
// under each car is drawn from its footprint (no picture of a car is made).
//
// THE LOOK CHANGE IS A SWAP (the plan's item 5): one environment target for the session, refilled from the new look's sky; every texture the
// materials read is a node whose value is swapped; so no material is rebuilt (the prototype rebuilt every one: 78-112 ms a change).
//
// THE INTERFACE (the core calls, in this order): load({ timed }) -> looks, before the renderer; build(ctx) -> the world, once the scene, the cars
// and the camera exist. ctx: { renderer, scene, camera, cars, N, looks, slot(i, frame) -> the core's record (its group sg placed at the frame and
// in the scene, its turn group, half: the car's footprint), slots, chosen(), NO_LIGHTS, meshReach, slotReach (a record's reach: the meshes lit
// with its car), timed, cleanup, disposed(), W }. The world returned: { standHeight, lit(), go(i), cut(i), gliding(), moving(), tick(dt), place(),
// post(scenePass) -> the output node, resize(fit), setLook(k), warm() }. The core wraps i, and cuts under reduced motion (go is never called then).
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { mrt, normalView, unpackRGBToNormal, materialClearcoat, positionViewDirection, dot, pow, abs, normalWorld, step as stepN, sample, vec2, vec4, float, texture,
  pmremTexture, positionWorld, positionLocal, uniform, clamp, max, uv, mix, equirectUV, smoothstep, atan, cos, sin, round, length,
  Fn, vec3, rtt, textureSize, acesFilmicToneMapping, toneMappingExposure, sRGBTransferOETF, sRGBTransferEOTF, screenCoordinate, rand,
  reflector, output, log2, exp2, positionView, cameraProjectionMatrix } from '../../../vendor/three/build/three.tsl.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { makeCast } from '../show/cast.js';   // the light a running car throws on its disc
import { ssr } from '../../../vendor/three/addons/tsl/display/SSRNode.js';
import { mirrorRight } from '../depth.js';
import { RectAreaLightTexturesLib } from '../../../vendor/three/addons/lights/RectAreaLightTexturesLib.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { H, R, ringRadius, frameAt, slotPhi, toWorld, buildSlot, CAM_LOCAL, TARGET_LOCAL, RADIANCE, BAR_HEX } from '../ringlayout.js';
const HERE = (p) => new URL(p, import.meta.url).href;   // (the looks and their pictures stay beside world.js: ../looks.json, ../bake/)

// ---- the glide (his 13:51; the librarian's spec 19:52Z). Every value a named constant ----
// L365 E (his 02:30: "too quick, needs to be more subtle and elegant flow not brain rot roblox animation"): the glide is one of the constant sets
// below, picked by GLIDE_PICK; 'current' is the glide as it was (L328), kept so it can be put back by one word. The new sets have no anticipation, no
// swing and no pull-back; a gentle curve (no sharp middle); the FOV still or a couple of degrees, critically damped (DAMP 1: no overshoot); and
// longer light fades. Their TIME is set by the camera's arc (LAW 'arc'): T = T1 * (arc / ARC_REF)^T_EXP, at most T_MAX, so a move reads the same
// speed on any ring; ARC_REF is the camera's one-slot arc on the Showroom's ring with 7 cars (the car park's 21.75 m ring, the camera at 31.78 m:
// 28.52 m), where a one-slot move takes exactly T1 (home-drive-arrows.test.js row 2 reads it). None is shorter than 'current' (L328, his 00:41-00:43:
// "more time to appreciate the animation"). The one bay light set lights one slot at a time, so the old slot's lights go out over LIGHT_OFF and the
// new slot's come up over LIGHT_ON from LIGHT_AT of the move: a sequence, not an overlap of the two.
//   CURVE  'power' w^k / (w^k + (1-w)^k), k = EASE (3: its middle runs at 3x the mean speed); 'sine' (1 - cos(pi w)) / 2 (the middle at 1.57x);
//          'minjerk' 10w^3 - 15w^4 + 6w^5, the minimum-jerk path a reaching hand follows (1.88x, and no jolt at either end)
export const GLIDE_SETS = {
  current: { LAW: 'slots', T1: 1.0, T_PER_SLOT: 0.08, T_MAX: 1.6, CURVE: 'power', EASE: 3.0, ANTIC: 0.14, ANTIC_BACK: 0.35, ANTIC_SWING: 0.03,
    FOV_BASE: 30, FOV_PEAK: 40, SPEED_REF: 55, FOV_HZ: 5, FOV_DAMP: 0.45, LIGHT_OFF: 0.10, LIGHT_AT: 0.9, LIGHT_ON: 0.18 },
  calm: { LAW: 'arc', T1: 1.5, ARC_REF: 28.52, T_EXP: 0.5, T_MAX: 2.6, CURVE: 'sine', EASE: 0, ANTIC: 0, ANTIC_BACK: 0, ANTIC_SWING: 0,
    FOV_BASE: 30, FOV_PEAK: 30, SPEED_REF: 55, FOV_HZ: 1.2, FOV_DAMP: 1, LIGHT_OFF: 0.45, LIGHT_AT: 0.55, LIGHT_ON: 0.6 },
  calmer: { LAW: 'arc', T1: 1.9, ARC_REF: 28.52, T_EXP: 0.5, T_MAX: 3.2, CURVE: 'sine', EASE: 0, ANTIC: 0, ANTIC_BACK: 0, ANTIC_SWING: 0,
    FOV_BASE: 30, FOV_PEAK: 32, SPEED_REF: 30, FOV_HZ: 0.8, FOV_DAMP: 1, LIGHT_OFF: 0.7, LIGHT_AT: 0.45, LIGHT_ON: 0.8 },
  // E's proposal: the minimum-jerk path, between the two in time, the FOV still, the new lights reaching full as the camera arrives
  settle: { LAW: 'arc', T1: 1.7, ARC_REF: 28.52, T_EXP: 0.5, T_MAX: 2.9, CURVE: 'minjerk', EASE: 0, ANTIC: 0, ANTIC_BACK: 0, ANTIC_SWING: 0,
    FOV_BASE: 30, FOV_PEAK: 30, SPEED_REF: 55, FOV_HZ: 1.2, FOV_DAMP: 1, LIGHT_OFF: 0.55, LIGHT_AT: 0.5, LIGHT_ON: 0.85 },
};
export const GLIDE_PICK = 'calmer';   // his pick
export const GLIDE = GLIDE_SETS[GLIDE_PICK];
// ---- L365 E part 8, THE FINISH (his 02:31; 02:35 "resonant YES"): after the SSR mix, one output node, picked by FINISH_PICK ('none' is the hub as
// it was: three's ACES at the renderer's exposure, nothing else).
//   BLOOM  Resonant's (dev/resonant docs/018-postprocessing.md :57-74, assets/shaders/bloom_blur.wgsl): NO threshold; the whole HDR image downsampled
//          to BLOOM_SCALE, blurred by a separable 9-tap Gaussian (sigma ~2.5, its weights BLOOM_W), and mixed back by a small share (a lerp, so the
//          frame's mean brightness holds: Resonant ADDS 0.5 of it, post_pass.rs :49, which would lift the whole hub). The paint and the light blades
//          glow a little; nothing is bright enough over a dark edge to halo.
//   GRADE  three parts of DREAMZONE-RT's kTonemapCS (src/main.cpp :2791-2885), after the tonemap: a COOL black lift, quadratic in darkness so the
//          highlights are untouched (LIFT; DZ's default 0.045 is for a near-black game); a light split-tone, cool shadows and warm highlights (SPLIT;
//          DZ's 0.40); and the always-on triangular dither of about 1 LSB in display space, two uniform noises summed (it kills 8-bit banding in the
//          sky and the soft floor). No aberration, no grain, no vignette.
// With either on, this node tonemaps itself (ACES at the renderer's own exposure, which the idle cameras and the day and night set) and the
// renderer's own tone mapping is set to none, so the grade comes after the tonemap as DZ's does.
export const FINISH_SETS = {
  none: { BLOOM: 0, GRADE: false },
  bloom: { BLOOM: 0.08, GRADE: false },
  bloomGrade: { BLOOM: 0.076, GRADE: true },   // his pick at 95 %: 0.08 → 0.076
};
export const FINISH_PICK = 'none';   // his pick: none
export const FINISH = { ...FINISH_SETS[FINISH_PICK], BLOOM_SCALE: 0.25, BLOOM_W: [0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216],
  LIFT: 0.019, LIFT_TINT: [0.55, 0.75, 1.25], SPLIT: 0.1425,   // his pick at 95 %: LIFT 0.02 → 0.019, SPLIT 0.15 → 0.1425
  SHADOW_TINT: [0.82, 0.92, 1.12], HIGH_TINT: [1.08, 1.0, 0.88], SPLIT_LUMA: [0.12, 0.78], DITHER_LSB: 1 };
export const STANDBY_GLOW = 0;      // the dark slots' emitters at this share of full: OFF until he asks (the plan: "not his yet")
export const LIT_KINDS = ['bar', 'blade'];   // L338: the area lights the lit slot casts (ringlayout.js areas); the 4 ring quads' went (his 01:28, E's L334)
export const LIT_FLOOR = true;               // L338: the floor keeps the set's sheen round the lit deck (without it 24 % of the frame darkens; it costs ~0.48 ms at his window)
const LOOKS_FALLBACK = 'hub';
// ---- THE MIRROR: the cars' reflection in the turntable tops, a planar reflector ----
// SSR (the post, below) mirrors only what is on the screen and within its reach of the deck, so the car's own reflection on its turntable was a short
// band under it, cut hard where the march ran out at the car's silhouette, and all but gone with the car end-on to the camera (toward it or away).
// Every turntable top is one level plane (y = H), so ONE planar reflector (three's TSL reflector(): the scene drawn again from the camera mirrored in
// that plane, its near plane clipped to it) serves every deck. It draws only the cars (MIRROR.LAYER), under the same lights, at MIRROR.SCALE of the
// frame, on a target cleared to transparent black with no sky (the deck keeps its own environment where no car is): so its colour is the cars
// premultiplied by their cover (its alpha), and a blurred mip level fades a car's edge to nothing, not to the sky. A deck mixes it in through its
// outputNode, over itself by the cover, by the deck's own weight (og's: the clearcoat's Fresnel; a world restyling the deck gives its own, mirror.out),
// blurred to the world's gloss (mirror.blur: a mip level of the mirror). SSR still runs on the decks: where it hits, it finds the same car.
// No frame compiles for it: a car's material joins the mirror (its mesh put in the layer) only once compiled for the mirror's target, in both of
// its forms (lit, and the unlit copy the core gives it out of the lit slot); until then that mesh is not in the mirror.
export const MIRROR = { ON: true, LAYER: 9, SCALE: 0.5, BLUR: 0.5, LEAST: 0.5, MOST: 14 };   // LEAST: px of the screen the tallest turntable top must fill for the cars to be drawn a second time. MOST: the brightest a point of the mirror may be (makeMirror, NO FLARE)
/** how tall the tallest turntable top stands on the screen, px: seen flat from afar it is a sliver long before the car on it is small. eye: [x, y, z]; tops: [[x, z]], all at
 * height y and of radius r; px: the pixels one unit of slope fills. Measured to a top's near edge, so it never says less than there is */
export function topsTall(eye, tops, y, r, px) {
  if (!tops.length) return Infinity;   // none stand yet: no reason to leave anything out
  let most = 0; const up = Math.abs(eye[1] - y);
  for (const [x, z] of tops) { const d = Math.hypot(eye[0] - x, eye[2] - z) - r; if (d <= 0) return Infinity; most = Math.max(most, Math.min(1, up / Math.hypot(d, up)) * 2 * r / Math.hypot(d, up) * px); }
  return most;
}

// the car's own shade on its deck, a soft rounded box about its footprint. A deck with a mirror puts it into its colour itself (shaded, below) and not into the scene pass's refl
// picture: flame and glow are drawn over the deck, and what is drawn over a surface writes over that picture whole, so each sprite's empty corners cut the shade away in squares
const deckShade = (half) => { const q = abs(vec2(positionLocal.x, positionLocal.z)).sub(half).add(0.4), d = length(max(q, vec2(0, 0))).sub(0.4); return mix(float(0.3), float(1), smoothstep(-0.25, 0.7, d)); };
// on its top alone. The deck's mesh carries the footprint (userData.half); one that carries none, as a stand-in made only to compile the material, leaves the value as it was
const footprint = () => uniform(new THREE.Vector2(0.01, 0.01)).onObjectUpdate(({ object }) => (object && object.userData.half) || undefined);
const shaded = (rgb) => rgb.mul(mix(float(1), deckShade(footprint()), stepN(0.5, normalWorld.y)));

/** what decides a material's shader and pipeline, by three's own rule (RenderObject.getMaterialCacheKey, vendor/three: look there at an upgrade): two materials with the same key
 * draw with the same one. A number counts as nought or not, a texture by how it is sampled; a node is told by itself, which three does not ask for */
const ENUMS = new Set(['side', 'shadowSide', 'blending', 'combine', 'normalMapType', 'depthFunc']), NOT_ITS = /^(is[A-Z]|_listeners$|(visible|version|uuid|name|opacity|userData|iridescenceThicknessRange)$)/;
export function shaderKey(geo, m) {
  const say = (k, v) => (v === null || v === undefined ? '-' : typeof v === 'number' ? (ENUMS.has(k) ? String(v) : v !== 0 ? '1' : '0') : typeof v !== 'object' ? String(v)
    : v.isTexture ? `{${[v.mapping, v.channel, v.magFilter, v.minFilter, v.wrapS, v.wrapT, v.wrapR, v.colorSpace]}}` : v.isNode ? `{node ${v.id}}` : '{}');
  return [m.type, m.customProgramCacheKey(), ...Object.keys(m).filter((k) => !NOT_ITS.test(k)).sort().map((k) => `${k}:${say(k, m[k])}`), ...Object.keys(geo.attributes).sort().map((k) => `${k}/${geo.attributes[k].itemSize}`), !!geo.index].join();
}

// the mirror for a world drawn on og's decks: { out(k, height) -> a deck's outputNode, blur(level), size(scale), soft(spread), also(meshes, on), tick(), warm(), state(), join(group), cast (show/cast.js) }. ctx: the core's (og.build's)
// height: a node, how high over the deck stands what a point of it mirrors, m. A polished top is sharp where the tyre meets it and softer with height: soft(spread) says by how much, in
// metres of blur for a metre of height (0: the same everywhere, by blur's level alone). also: more than the cars in it (a bay's light bars), made ready as a car's material is
function makeMirror({ renderer, scene, camera, slots, meshReach, W, y }) {
  const node = reflector({ resolutionScale: MIRROR.SCALE, generateMipmaps: false, bounces: false });
  node.target.rotateX(-Math.PI / 2); node.target.position.y = y; scene.add(node.target); node.target.updateMatrixWorld(true);   // its normal (local +z) up
  const base = node.reflector, vcam = base.getVirtualCamera(camera), rt = base.getRenderTarget(vcam);
  vcam.layers.set(MIRROR.LAYER);   // the mirror draws the layer alone: the cars, and the lights (tagLights) so they are lit as in the frame
  // NO FLARE. The sun in a curved panel is a point or two hundreds of times brighter than white, more in one picture and less in the next as they slide over the mirror's points; the blur
  // then spreads it wide, and the disc flashed. So before the blur no point is brighter than MIRROR.MOST, its hue kept. Lamps, light bars and fire all give less than that and are left as they are.
  const calm = new WeakMap(), calmed = (from) => { let c = calm.get(from); if (c) return c; const to = new THREE.RenderTarget(from.width, from.height, { type: from.texture.type, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), m = new THREE.NodeMaterial(), top = (v) => max(v.r, max(v.g, v.b)); to.texture.name = 'mirror-calm'; m.name = 'mirror-calm'; m.depthTest = m.depthWrite = false;
    m.fragmentNode = Fn(() => { const own = TSL.textureLoad(from.texture, TSL.ivec2(screenCoordinate.xy)).toVar(); return vec4(own.rgb.mul(float(MIRROR.MOST).div(max(top(own), 1e-4)).min(1)), own.a); })();
    calm.set(from, c = { to, quad: new THREE.QuadMesh(m) }); return c; };
  const calmDown = (from) => { const { to, quad } = calmed(from), was = renderer.getRenderTarget(), mrtWas = renderer.getMRT(); if (to.width !== from.width || to.height !== from.height) to.setSize(from.width, from.height);
    renderer.setMRT(null); renderer.setRenderTarget(to); try { quad.render(renderer); } finally { renderer.setRenderTarget(was); renderer.setMRT(mrtWas); } return to.texture; };
  node.value = calmed(rt).to.texture;   // its own target from the start
  const level = uniform(MIRROR.BLUR), spread = uniform(0); node.levelNode = level;
  const cast = makeCast({ THREE, TSL });
  // over the deck by the cover: what the deck shows of itself goes as k x cover, and the car comes in as k x its premultiplied colour
  const over = (k, seen) => { const kk = clamp(k, 0, 1); return vec4(shaded(output.rgb.mul(float(1).sub(kk.mul(seen.a))).add(seen.rgb.mul(kk)).add(cast.thrown)), output.a); };
  const out = (k, height = null) => { if (!height) return over(k, node);
    // the blur in the mirror's own pixels, as a mip level; four taps half a texel of that level apart, or its square texels show
    return Fn(() => { const size = vec2(textureSize(node, 0)), px = height.mul(spread).mul(cameraProjectionMatrix.element(1).element(1).abs()).mul(size.y).mul(0.5).div(positionView.z.negate().max(0.1)), l = max(level, log2(px.add(1))).toVar(), o = exp2(l).mul(0.5).mul(smoothstep(0, 0.001, spread)).div(size).toVar();
      const tap = (x, y) => node.sample(node.uvNode.add(o.mul(vec2(x, y)))).level(l), seen = tap(0.4, 0.9).add(tap(-0.9, 0.4)).add(tap(-0.4, -0.9)).add(tap(0.9, -0.4)).mul(0.25).toVar(); return over(k, seen); })(); };
  // the mirror's draw with no sky and a transparent clear, each put back after (the reflector draws the frame's scene with its background)
  // THE MIRROR'S SHORT LIST. It draws the cars alone, but three walks the whole scene to find them, and works every place out a second time on the
  // way. Neither is needed: the frame's own drawing has just worked the places out, and nothing but the cars' own groups is in the mirror's layer. So
  // for its draw the scene's walk of places is switched off, and every top group that is not a car's and holds no light is hidden (the lights stay
  // in: a light set that differs from the frame's would build the cars' shaders anew). lean(false) is the measuring surface's: the old way
  let lean = true, short = null, shortAt = -1, shortN = 0; const top = scene.children;
  const others = (s) => {   // the top groups the mirror need not walk: looked up again when the scene's top changes, and now and then
    if (s.children !== top) return passed(s);   // (drawn with a few of its things at its top, held.js: looked up each time, and the list of the whole scene kept)
    if (short && shortAt === s.children.length && ++shortN < 600) return short;
    shortAt = s.children.length; shortN = 0;
    return (short = passed(s)); };
  const passed = (s) => s.children.filter((c) => { if (c === node.target || c.isCamera || slots.some((sl) => sl.sg === c)) return false; let need = false; c.traverse((o) => { if (o.isLight || o.layers.isEnabled(MIRROR.LAYER)) need = true; }); return !need; });   // (and nothing that is in the mirror's own layer)
  // NOT DRAWN WHERE NO TOP CAN BE SEEN TO MIRROR (MIRROR.LEAST): the cars are left out of it once, which leaves it clear, and then it is let be until a top is tall enough again
  const clear = new WeakSet(), buffer = new THREE.Vector2(), stood = [];   // where the tops stand: read when first asked, for the slots are filled after the mirror is made
  const tall = (cam) => { if (!cam.isPerspectiveCamera) return Infinity; if (stood.length !== slots.length) stood.splice(0, stood.length, ...slots.map((sl) => [sl.sg.position.x, sl.sg.position.z])); const e = cam.matrixWorld.elements; return topsTall([e[12], e[13], e[14]], stood, y, R, renderer.getDrawingBufferSize(buffer).y / 2 * Math.abs(cam.projectionMatrix.elements[5])); };
  mirrorRight(base, renderer);   // its slanted near side, for the way the hub keeps its depth
  const drawMirror = base.updateBefore, clearWas = new THREE.Color();
  base.updateBefore = function (frame) {
    const cam = frame.camera, none = lean && tall(cam) < MIRROR.LEAST;
    if (none && clear.has(cam)) { this.textureNode.value = calmed(this.getRenderTarget(this.getVirtualCamera(cam))).to.texture; return undefined; }
    const s = frame.scene, bg = s.backgroundNode, bgTex = s.background, a = renderer.getClearAlpha(), walk = s.matrixWorldAutoUpdate, hid = lean ? [...others(s), ...(none ? slots.map((sl) => sl.sg) : [])].filter((o) => o.visible) : []; renderer.getClearColor(clearWas);
    s.backgroundNode = null; s.background = null; renderer.setClearColor(0x000000, 0); if (lean) s.matrixWorldAutoUpdate = false; for (const o of hid) o.visible = false;
    try { const r = drawMirror.call(this, frame); if (none) clear.add(cam); else clear.delete(cam); this.textureNode.value = calmDown(this.getRenderTarget(this.getVirtualCamera(cam))); return r; } finally { for (const o of hid) o.visible = true; s.matrixWorldAutoUpdate = walk; s.backgroundNode = bg; s.background = bgTex; renderer.setClearColor(clearWas, a); }
  };

  // A CAR THAT CHANGES ITS PICTURES STAYS IN THE MIRROR: its full set is new materials with the shaders of the small one, and waiting for a compile of its own, in one line with the
  // places outside, left the car without its reflection for as long. So a material whose shader the mirror has already (shaderKey) is ready at once. kinds: key -> how many living
  // materials hold it, for the pipeline goes with the last of them
  const ready = new WeakSet(), queued = new WeakSet(), kinds = new Map(); let adopted = 0;
  const holds = (key, m) => { kinds.set(key, (kinds.get(key) || 0) + 1); ready.add(m); const off = () => { m.removeEventListener('dispose', off); const n = kinds.get(key) - 1; if (n) kinds.set(key, n); else kinds.delete(key); }; m.addEventListener('dispose', off); };
  const take = (geo, m) => { if (queued.has(m)) return; queued.add(m); const key = shaderKey(geo, m); if (kinds.has(key)) { holds(key, m); adopted++; } else pending.push([geo, m, key]); };
  let pending = [], running = null, tagged = false, joined = 0, failed = 0;
  const tagLights = () => { if (tagged) return; tagged = true; scene.traverse((o) => { if (o.isLight) o.layers.enable(MIRROR.LAYER); }); };
  // both forms of a car mesh's material (the core's meshReach gives the lit one and its unlit copy); the mesh left wearing the one it wore
  const forms = (mesh) => { const was = mesh.material; meshReach(mesh, true); const a = mesh.material; meshReach(mesh, false); const b = mesh.material; mesh.material = was; return a === b ? [a] : [a, b]; };
  const compile = () => {   // the queued materials compiled for the mirror's target, one batch at a time, through the core's compile queue (W.inPass)
    if (running || !pending.length) return running;
    if (!W.inPass) throw new Error('the turntables\' mirror: the core has no compile queue (W.inPass)');
    const batch = pending; pending = [];
    running = W.inPass(async () => {
      renderer.setRenderTarget(rt); renderer.setMRT(null);   // (W.inPass puts back what was set)
      const g = new THREE.Group();
      for (const [geo, m] of batch) { const x = new THREE.Mesh(geo, m); x.frustumCulled = false; x.layers.set(MIRROR.LAYER); g.add(x); }
      g.updateMatrixWorld(true);
      await renderer.compileAsync(g, vcam, scene);
    }).then(() => { for (const [, m, key] of batch) holds(key, m); joined += batch.length; },
      (e) => { failed += batch.length; console.error(`the turntables' mirror could not make ${batch.length} car materials ready: ${e && e.message}`); })
      .then(() => { running = null; return compile(); });
    return running;
  };
  // what is drawn beside the cars (show/index.js): a group whose every mesh and sprite is in this layer and takes colour alone, its shaders made for the mirror's target
  const join = (group) => { tagLights(); return W.inPass(async () => { renderer.setRenderTarget(rt); renderer.setMRT(null); await renderer.compileAsync(group, vcam, scene); }); };
  const visit = () => {   // each car mesh in the mirror's layer once its material is ready for it, out of it until then
    for (const sl of slots) if (sl.placed) for (const mesh of sl.placed.children) {
      if (!mesh.isMesh) continue;
      if (!queued.has(mesh.material)) for (const m of forms(mesh)) take(mesh.geometry, m);
      if (ready.has(mesh.material)) mesh.layers.enable(MIRROR.LAYER); else mesh.layers.disable(MIRROR.LAYER);
    }
  };
  // meshes that are not a car's: in the mirror's layer once their materials are ready for it, and only while they are wanted
  let wanted = false; const also = (meshes, on) => { wanted = !!on; for (const o of meshes) if (!wanted) o.layers.disable(MIRROR.LAYER); return wanted ? make(meshes.map((o) => [o.geometry, o.material])).then((all) => { if (all && wanted) { for (const o of meshes) o.layers.enable(MIRROR.LAYER); short = null; } return all; }) : Promise.resolve(true); };
  const tick = () => { tagLights(); visit(); compile(); };
  // materials made ready for the mirror before any mesh wears them (a car's full pictures, ahead of an idle shot): [geometry, material] pairs -> true once all are
  const make = (pairs) => { tagLights(); for (const [geo, m] of pairs) take(geo, m); return Promise.resolve(compile()).then(() => pairs.every(([, m]) => ready.has(m))); };
  // (the core sets W.restDone just after it calls the ring's warm, so one tick is let pass before it is read: read at once it is empty, and only the first cars are made ready)
  const warm = async () => { tagLights(); await null; if (W.restDone) await W.restDone; visit(); while (pending.length || running) await compile(); visit(); };
  const state = () => { let cars = 0, inMirror = 0; for (const sl of slots) if (sl.placed) for (const mesh of sl.placed.children) if (mesh.isMesh) { cars++; if (mesh.layers.isEnabled(MIRROR.LAYER)) inMirror++; }
    return { layer: MIRROR.LAYER, scale: base.resolutionScale, blur: level.value, spread: spread.value, lean, passed: short ? short.map((o) => o.name || o.type) : null, cars, inMirror, joined, adopted, failed, pending: pending.length, size: [rt.width, rt.height], drawn: base.hasOutput }; };
  return { out, blur: (l) => { level.value = l; }, size: (k) => { base.resolutionScale = k; }, soft: (k) => { spread.value = k; }, also, tick, warm, state, make, join, cast, lean: (yes) => { if (yes !== undefined) lean = !!yes; return lean; } };
}

const lin = (c) => c.map((x) => Math.pow(x, 2.2));
function groundTexture(look) {   // the look's floor: its fog colour with its grid, as the builder's ground
  const n = 512, cv = new OffscreenCanvas(n, n), g = cv.getContext('2d'), css = (c) => `rgb(${c.map((x) => Math.round(x * 255)).join(',')})`;
  g.fillStyle = css(look.fog); g.fillRect(0, 0, n, n);
  g.strokeStyle = css(look.grid); g.globalAlpha = 0.55; g.lineWidth = 3;
  for (let k = 0; k <= 8; k++) { const x = (k * n) / 8; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, n); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(n, x); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export const lens = { fov: GLIDE.FOV_BASE, near: 0.1, far: 900 };   // the camera the core makes for this world

// before the renderer: the looks (the core's step "looks", as it was)
export async function load({ timed }) {
  return timed('looks', async () => { const r = await fetch(HERE('../looks.json')); if (!r.ok) throw new Error(`looks.json: ${r.status}`); return r.json(); });
}

export async function build({ renderer, scene, camera, cars, N, looks, slot, slots, chosen, NO_LIGHTS, meshReach, slotReach, timed, cleanup, disposed, W, ringR, bays = null, ownSky = false }) {
  THREE.RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init());   // (from the core: this world's area lights)
  const lookOf = () => { const k = document.documentElement.dataset.theme || 'sigil'; return looks[k] ? k : LOOKS_FALLBACK; };
  let look = lookOf();

  // ---- the looks' pictures (the hub's own files): the sky, the slot's sky light, the slot's pool ----
  const loader = new THREE.TextureLoader();
  const pic = (name) => loader.loadAsync(HERE(`../bake/${name}`)).then((t) => { t.colorSpace = THREE.SRGBColorSpace; return t; });
  const theme = {}, first = look;
  // ownSky: the world built on this ring brings a sky and a light of its own (the car park). It needs one look's sky until those stand (dropSky, below), and of any other
  // look its colours and floor when it is chosen: each sky and its light are over 100 MB on the card, and every look's stood there unseen
  const loadLook = (k) => theme[k] || (theme[k] = Promise.all([ownSky && k !== first ? null : pic(`${k}_sky.png`), pic(`${k}_slotsky.png`), pic(`${k}_pool.png`)]).then(([sky, ssky, pool]) => {
    if (sky) sky.mapping = THREE.EquirectangularReflectionMapping;
    for (const b of [ssky, pool]) { b.wrapS = b.wrapT = THREE.ClampToEdgeWrapping; b.minFilter = THREE.LinearFilter; b.generateMipmaps = false; }
    const L = looks[k];
    return { sky, ssky, pool, ground: groundTexture(L), accent: new THREE.Color().setRGB(...L.accent), rimAccent: new THREE.Color().setRGB(...lin(L.accent)), deck: new THREE.Color().setRGB(...lin(L.fog)).multiplyScalar(0.35) };
  }));
  let t = await timed(`look ${look}`, () => loadLook(look));
  if (!ownSky) for (const k of Object.keys(looks)) if (k !== look) loadLook(k).catch((e) => console.error(`the world's look ${k} did not load: ${e && e.message}`));

  // ---- the ring: one slot per car the hub found, in its order (the core made the cars; the ring's size is this world's) ----
  const rr = ringR ?? ringRadius(N), gR = rr + 60;   // ringR (L365): a world that builds on og may stand the ring wider (the car park); og's own never sets it
  W.ringR = rr; W.bays = bays;   // the ring's radius as drawn and its slots' own angles (null: evenly spaced), for the measuring surface and the tests (ringlayout.frameAt's and slotPhi's third argument)
  // the environment: each look's sky made into its PMREM once (envOf), and the node's value swapped at a look change, so no material is rebuilt
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envOf = (th) => th.env || (th.env = pmrem.fromEquirectangular(th.sky).texture);
  // L361 three (his 01:49, "yes patch it"): the first look's PMREM made async (vendored three, PATCHES.md patch 2), so its pipelines (E's whole lap: equirect,
  // ggx, integration, about 230 ms in one frame cold) build off the frame; every later look's envOf finds them built
  let firstLight = null; if (!t.env) { firstLight = await pmrem.fromEquirectangularAsync(t.sky); t.env = firstLight.texture; }   // (kept whole: the picture does not name the target it is freed by)
  const envNode = pmremTexture(envOf(t));
  const bgNode = texture(t.sky, equirectUV()), firstSky = t.sky;
  scene.environmentNode = envNode; scene.backgroundNode = bgNode; scene.environmentIntensity = 0.6; scene.backgroundIntensity = 1;

  // the floor light: the nearest slot's sky tile (its own frame, by angle round the ring) plus the lit slot's pool (x power), each x4
  const sskyNode = texture(t.ssky), poolNode = texture(t.pool), groundNode = texture(t.ground);
  const rigInv = uniform(new THREE.Matrix4()), power = uniform(1);
  const OUT = Math.atan2(CAM_LOCAL[2], CAM_LOCAL[0]), step = (2 * Math.PI) / N;
  const near = round(atan(positionWorld.z, positionWorld.x).sub(Math.PI / 2).div(step)), nPhi = near.mul(step).add(Math.PI / 2);
  const fx = cos(nPhi).mul(rr), fz = sin(nPhi).mul(rr), rot = float(OUT).sub(nPhi), c = cos(rot), s = sin(rot);
  const dx = positionWorld.x.sub(fx), dz = positionWorld.z.sub(fz), lx = dx.mul(c).sub(dz.mul(s)), lz = dx.mul(s).add(dz.mul(c));
  const tile = (node, x, z) => node.sample(vec2(x.add(16).div(32), z.negate().add(16).div(32))).rgb.mul(4);
  const Esky = tile(sskyNode, lx, lz);
  const pl = rigInv.mul(vec4(positionWorld, 1)), poolMask = float(1).sub(smoothstep(13.5, 16, max(abs(pl.x), abs(pl.z))));
  const Efix = tile(poolNode, pl.x, pl.z).mul(poolMask).mul(power);
  const fc = new OffscreenCanvas(256, 256), fg = fc.getContext('2d'), rg = fg.createRadialGradient(128, 128, 0, 128, 128, 128);
  rg.addColorStop(0, '#fff'); rg.addColorStop(Math.min(0.95, (rr + 20) / gR), '#fff'); rg.addColorStop(1, '#000'); fg.fillStyle = rg; fg.fillRect(0, 0, 256, 256);
  const groundMat = new THREE.MeshStandardNodeMaterial({ color: 0x000000, roughness: 0.85, metalness: 0, transparent: true, alphaMap: new THREE.CanvasTexture(fc) });
  groundMat.emissiveNode = groundNode.sample(uv().mul(gR * 2 / 8)).rgb.mul(Esky.add(Efix));
  scene.add(new THREE.Mesh(new THREE.CircleGeometry(gR, 192).rotateX(-Math.PI / 2), groundMat));

  // the fixtures' materials; each slot's emitters its own (dark diffuser, emission 0 when off: a switch changes numbers, never a material)
  const housing = new THREE.MeshPhysicalMaterial({ color: 0x0c0d10, roughness: 0.45, metalness: 0.6 });
  const dark = new THREE.MeshPhysicalMaterial({ color: 0x16181d, roughness: 0.5, metalness: 0, side: THREE.DoubleSide });
  const slotMats = () => { const e = (col) => new THREE.MeshStandardMaterial({ color: 0x16181d, emissive: col.clone(), emissiveIntensity: 0, roughness: 0.5, side: THREE.DoubleSide });
    return { bar: e(new THREE.Color(BAR_HEX)), blade: e(t.accent), ring: e(t.accent), rim: e(t.rimAccent) }; };
  const deckAlbedo = uniform(t.deck.clone());
  const mirror = MIRROR.ON ? makeMirror({ renderer, scene, camera, slots, meshReach, W, y: H }) : null;   // (THE MIRROR, above)
  W.mirror = mirror ? { state: mirror.state, blur: mirror.blur, lean: mirror.lean, look: (n) => { if (!mirror.look) throw new Error('the decks of this world have one look'); return mirror.look(n); } } : null;   // for the measuring surface and the tests
  // the deck: the floor light split as the prototype's (sky x AO, the pool's x AO), the AO from the car's footprint (a soft rounded box), no picture
  const deckFor = (half) => {
    const ao = deckShade(half);
    const m = new THREE.MeshPhysicalNodeMaterial({ color: 0x000000, roughness: 0.32, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.1 });
    const up = stepN(0.5, normalWorld.y);
    m.colorNode = deckAlbedo.mul(float(1).sub(up)); m.emissiveNode = deckAlbedo.mul(Esky.add(Efix)).mul(up).mul(0.8).mul(mix(float(1), ao, up));
    const coatF = materialClearcoat.mul(float(0.04).add(float(0.96).mul(pow(float(1).sub(abs(dot(normalView, positionViewDirection))), 5))));
    m.mrtNode = mrt({ refl: vec2(coatF, mirror ? float(1) : mix(float(1), ao, up)) });
    if (mirror) m.outputNode = mirror.out(coatF.mul(up));   // the cars mirrored in the top, by the clearcoat's Fresnel (a world restyling the deck sets its own)
    return m;
  };
  const deckGeo = new THREE.CylinderGeometry(R, R + 0.05, H, 160), rimGeo = new THREE.TorusGeometry(R + 0.03, 0.022, 12, 240).rotateX(Math.PI / 2);
  for (let i = 0; i < N; i++) {
    const rec = slot(i, frameAt(slotPhi(i, N, bays), N, rr)), { sg, turn, half } = rec;   // the core's record: its group placed at the frame, its turn group, the car's footprint
    const sl = buildSlot(THREE, { housing, dark }); sg.add(sl.group);
    const deck = new THREE.Mesh(deckGeo, deckFor(half)); deck.position.y = H / 2; deck.userData.half = half.value; turn.add(deck);
    // the rim stands still with the slot, not on the turning deck (round, so the turn never showed on it): three's material observer skips a
    // material's values while its mesh's world matrix changes, so a rim that turned with the chosen car kept its lit value on the GPU when the
    // car was left and it went dark in the same frame, and the old car's ring stayed on (app/test/home-world-ringlight.test.js)
    const mats = slotMats(), rim = new THREE.Mesh(rimGeo, mats.rim); rim.position.y = H; sg.add(rim);
    for (const b of sl.emitters.bars) b.material = mats.bar; for (const b of sl.emitters.blades) b.material = mats.blade; sl.emitters.ring.material = mats.ring;
    rec.deck = deck; rec.reach = [deck]; rec.mats = mats;   // the deck is lit with the car (the core's slotReach); the emitters are this world's
  }
  { // the housings never change: one mesh for the whole ring
    const geos = [], rm = []; scene.updateMatrixWorld(true);
    scene.traverse((o) => { if (o.isMesh && o.material === housing) { geos.push(o.geometry.clone().applyMatrix4(o.matrixWorld)); rm.push(o); } });
    for (const o of rm) o.removeFromParent();
    if (geos.length) scene.add(new THREE.Mesh(mergeGeometries(geos, false), housing));
  }
  const setGlow = () => { for (const sl of slots) for (const k of ['bar', 'blade', 'ring', 'rim']) sl.mats[k].emissiveIntensity = RADIANCE[k] * STANDBY_GLOW; };
  setGlow();

  // ---- the one active light set, at the lit slot (the core keeps every car material's unlit copy: NO_LIGHTS, meshReach, slotReach) ----
  // L338 (his 01:28: "the highest one should still look the best, but not max out 100 of the gpu"): E's L334 Medium, the same look at 60 % of the GPU
  // against 96.5 % (handback/p-l334-tiershots-E_2026-12-12.md :9-23). The set is the 2 bars and the 2 blades: the 4 ring quads' light on the sills did
  // not show (the lower-body crop, mean |difference| 0.36 of 255), and their glow stays (the ring's emitter). The set reaches only the lit slot's car and
  // its deck, and the floor (LIT_FLOOR: E's set left it out, and its sheen round the deck went, measured L338); every other car, deck and fixture takes an
  // empty lights node, which keeps the sky's environment (three.tsl.js setupLighting).
  // A car's or a deck's material is never changed to move the set (a changed material rebuilds its shader: a 30-45 ms frame at every landing, measured):
  // each has its unlit copy, made once (unlitOf: the empty lights node, the same textures and nodes), and the mesh is given one or the other.
  const decks = new Set(slots.map((sl) => sl.deck));
  scene.traverse((o) => { if (o.isMesh && !decks.has(o) && !(LIT_FLOOR && o.material === groundMat)) { o.material.lightsNode = NO_LIGHTS; o.material.needsUpdate = true; } });   // the housings, the fixtures, dark (and the floor unless LIT_FLOOR): never lit
  for (const d of decks) meshReach(d, false);   // the decks: lit only through slotReach (setLit, below)
  const rig = new THREE.Group(), accentLights = [], rigLights = [];
  { const tmp = buildSlot(THREE, { housing, dark });
    for (const a of tmp.areas) { if (!LIT_KINDS.includes(a.kind)) continue; const col = a.kind === 'bar' ? new THREE.Color(BAR_HEX) : t.accent.clone(), l = new THREE.RectAreaLight(col, a.I, a.w, a.h);
      l.position.set(...a.pos); l.lookAt(...a.look); if (a.nudge) l.translateZ(a.nudge); l.userData.kind = a.kind; rig.add(l); rigLights.push([l, a.I]); if (a.kind !== 'bar') accentLights.push(l); } }
  scene.add(rig);
  let litSlot = -1;
  const setLit = (i) => {   // the old slot dark (or at its standby glow), the new slot lit; the light set and the pool moved there (never hidden: that rebuilds)
    if (litSlot >= 0) { for (const k of ['bar', 'blade', 'ring', 'rim']) slots[litSlot].mats[k].emissiveIntensity = RADIANCE[k] * STANDBY_GLOW; slotReach(slots[litSlot], false); }
    litSlot = i; if (i < 0) return;
    slotReach(slots[i], true);
    const sl = slots[i]; rig.position.copy(sl.sg.position); rig.rotation.y = sl.sg.rotation.y; rig.updateMatrixWorld(true); rigInv.value.copy(sl.sg.matrixWorld).invert();
  };
  const setPower = (p) => { power.value = p; if (litSlot >= 0) for (const k of ['bar', 'blade', 'ring', 'rim']) slots[litSlot].mats[k].emissiveIntensity = RADIANCE[k] * Math.max(p, STANDBY_GLOW); for (const [l, I] of rigLights) l.intensity = I * p; };
  setLit(chosen()); setPower(1);
  // L338, for the measuring surface: the light set's kinds, the lit slot, and which slots' car and deck the set reaches (the rest of the scene: `others`)
  const lightKinds = rig.children.map((l) => l.userData.kind);
  // L365: a material takes the set when its lighting model takes direct light (a basic one's never does: three's BasicLightingModel has only the
  // baked indirect, so the car park's self-lit basic materials are not the set's) and its lights node is not the empty one (a world may give a lit
  // material the set's own lights node: the car park's floor); a slot's reach (sl.reach: the deck, and a world's own
  // fixtures lit with it, the car park's plinth) is that slot's, read as `fixtures`
  W.light = () => { const on = (m) => !!m && m.lights !== false && !m.isMeshBasicNodeMaterial && !m.isMeshBasicMaterial && m.lightsNode !== NO_LIGHTS, mine = new Set(), others = [];
    for (const sl of slots) { mine.add(sl.turn.children[0].material); for (const m of sl.reach) mine.add(m.material); if (sl.placed) for (const mesh of sl.placed.children) mine.add(mesh.material); }
    scene.traverse((o) => { if (o.isMesh && o.visible && o.material !== groundMat && !mine.has(o.material) && on(o.material)) others.push(o.material.type); });
    return { kinds: lightKinds, lit: litSlot, floor: on(groundMat), reach: slots.map((sl) => ({ deck: on(sl.turn.children[0].material), fixtures: sl.reach.some((m) => m !== sl.turn.children[0] && on(m.material)), car: !!sl.placed && sl.placed.children.some((mesh) => on(mesh.material)), placed: !!sl.placed })), others }; };

  // ---- the glide (the camera is the core's; its place, its FOV and the glide's state are this world's) ----
  let phi = slotPhi(chosen(), N, bays), dolly = 0, fov = GLIDE.FOV_BASE, fovV = 0, seg = null, phiPrev = phi, phiVel = 0, lightPhase = 'on', lightT = 0, fadeFrom = 1;
  const camR = Math.hypot(...toWorld(frameAt(0, N, rr), CAM_LOCAL).filter((_, k) => k !== 1)) || 1;
  const placeCamera = () => {
    const f = frameAt(phi, N, rr), p = toWorld(f, CAM_LOCAL), tg = toWorld(f, TARGET_LOCAL), d = new THREE.Vector3(p[0] - tg[0], p[1] - tg[1], p[2] - tg[2]).normalize();
    camera.position.set(p[0] + d.x * dolly, p[1] + d.y * dolly, p[2] + d.z * dolly); camera.lookAt(...tg);
    if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
  };
  const shortest = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
  const ease = (w, k) => (w <= 0 ? 0 : w >= 1 ? 1 : GLIDE.CURVE === 'sine' ? (1 - Math.cos(Math.PI * w)) / 2
    : GLIDE.CURVE === 'minjerk' ? w * w * w * (10 - 15 * w + 6 * w * w) : Math.pow(w, k) / (Math.pow(w, k) + Math.pow(1 - w, k)));
  const sin2 = (x) => Math.pow(Math.sin(x), 2);
  const go = (i) => {   // glide to slot i (the core has wrapped i and set chosen after): from rest with the anticipation; mid-glide, a retarget from where and how fast it is
    const target = phi + shortest(phi, slotPhi(i, N, bays)), nSlots = Math.max(1, Math.round(Math.abs(target - phi) / step));
    const arc = Math.abs(target - phi) * camR;   // L365: the camera's path, m
    const T = GLIDE.LAW === 'arc' ? Math.min(GLIDE.T_MAX, GLIDE.T1 * Math.pow(arc / GLIDE.ARC_REF, GLIDE.T_EXP)) : Math.min(GLIDE.T_MAX, GLIDE.T1 + GLIDE.T_PER_SLOT * (nSlots - 1)), moving = !!seg;
    seg = { phi0: phi, phi1: target, v0: moving ? phiVel : 0, T, t: 0, antic: moving ? 0 : GLIDE.ANTIC, dolly0: dolly };
    // the lit slot goes out over LIGHT_OFF on every change, from the power it has now: its clock starts again here (else a change after the first
    // went dark in one frame), and a change while it was still coming up fades from there, never back up; a change while it goes down lets it go on
    if (lightPhase === 'on' || lightPhase === 'up') { lightPhase = 'down'; lightT = 0; fadeFrom = power.value; }
  };
  const cut = (i) => { phi = slotPhi(i, N, bays); seg = null; dolly = 0; setLit(i); setPower(1); lightPhase = 'on'; };   // reduced motion: there at once, lit (the core set chosen)
  // the light set moved to slot i with the camera and the chosen car left as they are (an idle shot about another car, and back after it): there at once,
  // or coming up over LIGHT_ON (rise). Not during a glide, which moves the light itself
  const light = (i, rise = false) => { if (seg || (!rise && i === litSlot && lightPhase === 'on')) return; setLit(i); if (rise) { setPower(0); lightPhase = 'up'; lightT = 0; } else { setPower(1); lightPhase = 'on'; } };
  const tick = (dt) => {   // the glide, the FOV spring and the lights; the core turns the car, then place() puts the camera
    if (mirror) mirror.tick();   // the cars made ready since the last frame join the mirror
    if (seg) {
      seg.t += dt; const u = Math.min(1, seg.t / seg.T), A = seg.antic, D = seg.phi1 - seg.phi0, w = A > 0 ? Math.max(0, (u - A) / (1 - A)) : u;
      const swing = A > 0 ? -GLIDE.ANTIC_SWING * D * sin2(Math.PI * Math.min(1, u / (2 * A))) : 0;
      phi = seg.phi0 + D * ease(w, GLIDE.EASE) + swing + seg.v0 * seg.T * (u - 2 * u * u + u * u * u);
      const pk = Math.max(A, 0.05), back = 0.6;
      dolly = A > 0 ? GLIDE.ANTIC_BACK * (u < pk ? sin2((Math.PI / 2) * (u / pk)) : 1 - sin2((Math.PI / 2) * Math.min(1, (u - pk) / (back - pk)))) : seg.dolly0 * (1 - Math.min(1, u / 0.3));
      if (u >= GLIDE.LIGHT_AT && lightPhase !== 'up' && lightPhase !== 'on') { setLit(chosen()); setPower(0); lightPhase = 'up'; lightT = 0; }
      if (u >= 1) { phi = seg.phi1; dolly = 0; seg = null; }
    }
    phiVel = dt > 0 ? (phi - phiPrev) / dt : 0; phiPrev = phi;
    const target = GLIDE.FOV_BASE + (GLIDE.FOV_PEAK - GLIDE.FOV_BASE) * Math.min(1, (Math.abs(phiVel) * camR) / GLIDE.SPEED_REF);
    const w0 = 2 * Math.PI * GLIDE.FOV_HZ, n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
    for (let k = 0; k < n; k++) { fovV += (w0 * w0 * (target - fov) - 2 * GLIDE.FOV_DAMP * w0 * fovV) * h; fov += fovV * h; }
    if (lightPhase === 'down') { lightT += dt; const p = 1 - Math.min(1, lightT / GLIDE.LIGHT_OFF); setPower(fadeFrom * p * p * (3 - 2 * p)); if (p <= 0) { setLit(-1); lightPhase = 'off'; lightT = 0; } }
    else if (lightPhase === 'up') { lightT += dt; const p = Math.min(1, lightT / GLIDE.LIGHT_ON); setPower(p * p * (3 - 2 * p)); if (p >= 1) lightPhase = 'on'; }
  };

  // ---- the post: SSR over the core's scene pass (half resolution above 1080 rows: resize) ----
  let ssrPass = null;
  const post = (scenePass, bend = null) => {   // bend(colour, depth): the picture as hot air shows it (outside/shimmer.js); what the decks mirror is read unbent
    const col = scenePass.getTextureNode('output'), nrm = scenePass.getTextureNode('normal'), dep = scenePass.getTextureNode('depth'), mr = scenePass.getTextureNode('metalrough');
    const reflT = scenePass.getTextureNode('refl'), sceneNormal = sample((u) => unpackRGBToNormal(nrm.sample(u)));
    // SSR traced and mixed in only on metal with a clearcoat (the decks' tops); every other pixel is discarded before its march (reflectNonMetals
    // false: SSRNode discards metalness 0). Not the cars' paint: SSRNode multiplies what it finds by the metalness, and paint has none, so a hit there
    // was mixed in as black, in the hollows of a body seen at a slant. The paint shines by the environment and the lamps.
    const metal = stepN(0.5 / 255, mr.r), ssrWhere = mr.r.mul(stepN(0.5 / 255, reflT.r));
    ssrPass = ssr(col, dep, sceneNormal, { metalnessNode: ssrWhere, roughnessNode: mr.g, camera, reflectNonMetals: false });
    W.ssr = { pass: ssrPass, scene: scenePass };   // L338, for the measuring surface: the SSR pass and the scene pass it reads (app/test/home-world-light.test.js)
    const lit = vec4(mix((bend ? bend(col, dep) : col).rgb.mul(reflT.g), ssrPass.rgb, clamp(ssrPass.a.mul(reflT.r).mul(metal).mul(1.2), 0, 1)), col.a);
    if (!FINISH.BLOOM && !FINISH.GRADE) return lit;
    return finish(lit);
  };
  // L365: the finish (FINISH, above): the bloom's three quarter-resolution passes (down, across, up), the tonemap, the grade and the dither
  const finish = (lit) => {
    renderer.toneMapping = THREE.NoToneMapping;   // this node tonemaps; the renderer's output transform then only encodes sRGB
    let c = lit.rgb;
    if (FINISH.BLOOM) {
      const at = (t) => { t.setResolutionScale(FINISH.BLOOM_SCALE); return t; }, Wt = FINISH.BLOOM_W;
      const blur = (src, dx, dy) => at(rtt(Fn(() => {
        const px = vec2(dx, dy).div(vec2(textureSize(src, 0))), p = uv(); let sum = src.sample(p).rgb.mul(Wt[0]);
        for (let k = 1; k < Wt.length; k++) sum = sum.add(src.sample(p.add(px.mul(k))).rgb.add(src.sample(p.sub(px.mul(k))).rgb).mul(Wt[k]));
        return vec4(sum, 1); })()));
      const glow = blur(blur(at(rtt(vec4(lit.rgb, 1))), 1, 0), 0, 1);
      c = mix(c, glow.sample(uv()).rgb, FINISH.BLOOM);
    }
    c = acesFilmicToneMapping(c, toneMappingExposure);
    if (FINISH.GRADE) {
      const inv = vec3(1).sub(c.clamp(0, 1));
      c = c.add(vec3(...FINISH.LIFT_TINT).mul(FINISH.LIFT).mul(inv.mul(inv)));
      const luma = dot(c.clamp(0, 1), vec3(0.299, 0.587, 0.114)), tint = mix(vec3(...FINISH.SHADOW_TINT), vec3(...FINISH.HIGH_TINT), smoothstep(FINISH.SPLIT_LUMA[0], FINISH.SPLIT_LUMA[1], luma));
      c = mix(c, c.mul(tint), FINISH.SPLIT);
      const q = screenCoordinate.xy, d = rand(q).add(rand(q.add(vec2(13.7, 71.3)))).sub(1).mul(FINISH.DITHER_LSB / 255);
      c = sRGBTransferEOTF(sRGBTransferOETF(c.clamp(0, 1)).add(d).clamp(0, 1));
    }
    return vec4(c, 1);
  };
  const resize = (f) => { ssrPass.resolutionScale = f.ssr; };

  // ---- the look: a swap of values, the environment refilled into its one target ----
  const setLook = async (k) => {
    const th = await loadLook(k); if (k !== lookOf()) return; look = k; t = th;
    if (!ownSky) { envNode.value = envOf(th); bgNode.value = th.sky; }
    sskyNode.value = th.ssky; poolNode.value = th.pool; groundNode.value = th.ground; deckAlbedo.value.copy(th.deck);
    for (const sl of slots) { sl.mats.blade.emissive.copy(th.accent); sl.mats.ring.emissive.copy(th.accent); sl.mats.rim.emissive.copy(th.rimAccent); }
    for (const l of accentLights) l.color.copy(th.accent);
  };
  const lookWatch = new MutationObserver(() => { setLook(lookOf()).catch((e) => console.error(`the world's look did not change: ${e && e.message}`)); });
  lookWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); cleanup(() => lookWatch.disconnect());

  // every look made ready in the idle time after the open (the core calls warm() then: W.looksWarm)
  const warm = async () => {
    if (!ownSky) for (const k of Object.keys(looks)) {
      if (disposed()) return;
      try { const th = await loadLook(k); for (const x of [th.sky, th.ssky, th.pool, th.ground]) renderer.initTexture(x); envOf(th); }
      catch (e) { console.error(`the world's look ${k} was not made ready: ${e && e.message}`); }
      await new Promise((r) => setTimeout(r, 0));
    }
    // the mirror: every car the load placed made ready for it (after the core's stream, W.restDone, which the core sets after it calls this), before the intro lets go
    if (mirror && !disposed()) await mirror.warm().catch((e) => console.error(`the turntables' mirror was not made ready: ${e && e.message}`));
  };

  // the first look's sky, its light and what made that let go: called once by a world that has put its own in their places (ownSky)
  const dropSky = () => { if (!ownSky) throw new Error('og: its sky is still in use'); if (firstLight) firstLight.dispose(); firstSky.dispose(); pmrem.dispose(); };

  return { standHeight: H, dropSky, mirror, lit: () => litSlot, light, go, cut, gliding: () => !!seg, moving: () => !!seg || lightPhase !== 'on', tick, place: placeCamera, post, resize, setLook, warm };
}
