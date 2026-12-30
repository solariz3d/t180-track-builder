// app/home/world/painting.js: THE CAR WHILE IT IS PAINTED. The Paint mode (app/home/paint/) asks for this through the world's element; nothing here runs, and
// nothing of it is made, before it does. Three things, over the car that stands there and the world round it:
//
//   its dress     every material of the car takes one more sum: a colour put on it, the designs' picture over that, and the one design he has in his hand. The
//                 maker's own picture stays the one that is on the card. Colours meet as the game's picture has them (sRGB), so what is seen is what is saved
//                 (app/home/paint/job.js does the same sum over the points)
//                 A PART WEARS A DRESS OF ITS OWN: the car's meshes hold all that shares a material, so Paint stands a car of its own there, cut by the parts' pieces (carcut.js)
//   the glow      over what the pointer is on, through whatever stands before it: a brake is seen behind its wheel
//   the camera    round the car, from the hub's own place to a nearer one and back
//   the hand      where a point of the window is on the car and back, in the car's own metres
//   the graphics  each a sticker of its own over the body (src/paint/sticker.js), the one in the hand too: it lies there from the first moment as it will lie. The page holds:
//                   point(x, y) -> { at, n } | null            the body under a point of the window
//                   held(design, lie, instead) -> its laid     the graphic in the hand; null lets go. instead: the laid one it is, which is not drawn meanwhile
//                   lay(design, lie) -> laid                   the same sum with nothing shown; asked for what is in the hand, it is what is seen
//                   stickers(list, feel)                       those laid on that changed: [{ id, order, parts, pictures, frame } | { id, gone: true }]. feel: 'lay' the new ones are brought in and laid on, 'rip' those that are gone are torn off, 'both'; else at once
//                   pickAt(x, y) -> id | null                  frameOf(id | 'held') -> its corners in the window, upper left first       frameAt(lie, w, h) -> the same for a lie alone
//                   sheet(lie, w, h, canvas, finish)           a clear sheet laid on the body whose paint is that canvas (touch sends it); null takes it away       onSheet(x, y) -> [x, y] on it, 0 to 1
//                   nearer(closer, x, y)                       the wheel: what is under the pointer stays under it       perPixel(at) -> metres a point of the window there
//
// THE DESIGN IN HAND IS DRAWN BY THE CARD (src/paint/place.js's own sum, a dot at a time), so it goes with the pointer at the screen's rate however large it is. It
// asks not what stands before it: seen from where it is held, what is hidden cannot be seen. Once it is put down it is points in the picture, laid by src/paint/lay.js
import * as THREE from '../../vendor/three/build/three.webgpu.js';
import { materialReference, uniform, uniformTexture, positionGeometry, normalGeometry, mix, vec2, vec3, vec4, float, dot, step, smoothstep, abs, max, min, uv, normalView, positionViewDirection, sRGBTransferOETF, sRGBTransferEOTF } from '../../vendor/three/build/three.tsl.js';
import { FINISH } from './skinfinish.js';   // what a kind of finish is here, the same for the hub's cars
import { cutCar } from './carcut.js';
import { createEye } from './painteye.js';   // the camera's sums, as near as a hand's breadth
import { createLaying } from './laying.js';   // graphics laid on the body, off this thread
import { createLaid } from './carstickers.js';   // and drawn
import { shaded, readyShade } from './stickershade.js';   // the shadow of one that is on its way

const STEEP = 0.12, FULLY = 0.22, NEAR = 0.01;   // src/paint/lay.js's: how far a surface may lean away
const RAD = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** The camera round the car: metres, degrees, milliseconds. top: over the floor, under the bay's light bars (ringlayout.js buildSlot hangs them at 3.5). fov: wider than the hub's own 30, and so much nearer that the car is as large as through that. */
export const EYE = Object.freeze({ target: 0.42, dist: 5.9, pitch: 18, turned: 38, far: 7.3, top: 3.2, fov: 44, up: 84, down: 2, glide: 700, back: 600, follow: 40, wheel: 1.12, radPerPx: 0.008, degPerPx: 0.25 });

// ---- the one graph every painted material shares: three knows a shader again by its graph ----
// THREE WRITES THE SHADER FOR THE KIND OF PICTURE IT FINDS (its filters, its edges): one made on a stand-in of another kind reads the real picture wrongly ever after, and on
// every start but the first the car is drawn before its pictures come. So a stand-in and what takes its place are made of one kind, here and nowhere else.
const KIND = {
  designs(t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.flipY = false; return t; },   // and the ground, in its own colours
  hand(t) { t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; },
};
const dot1 = (kind, v = 0) => { const t = kind(new THREE.DataTexture(new Uint8Array(4).fill(v), 1, 1)); t.needsUpdate = true; return t; };
const BLANK = dot1(KIND.designs), NO_HAND = dot1(KIND.hand);   // no design anywhere; nothing in the hand
const H = { eye: uniform(new THREE.Vector3()), at: uniform(new THREE.Vector3()), right: uniform(new THREE.Vector3()), up: uniform(new THREE.Vector3()), toward: uniform(new THREE.Vector3(0, 0, 1)), size: uniform(new THREE.Vector2(1, 1)),
  reach: uniform(1), flat: uniform(0), flip: uniform(0), opacity: uniform(0), side: uniform(0), window: uniform(new THREE.Vector4(0, 0, 1, 1)) };
// a uniformTexture, never texture(): three takes two texture nodes that hold the same picture while a shader is built for one
let heldTex = null;
const graph = (() => {
  heldTex = uniformTexture(NO_HAND); const pass = (paint) => {   // paint: the picture's own colour, as the card gives it (linear)
    const own = sRGBTransferOETF(paint), tint = materialReference('tint', 'vec4'), full = materialReference('full', 'float');
    const shade = min(dot(own, vec3(0.299, 0.587, 0.114)).div(full), 1), dyed = tint.rgb.mul(mix(float(1), shade, step(1.5, tint.a))), ground = mix(own, dyed, step(0.5, tint.a));   // tint.a: 0 none, 1 the colour as it is, 2 with the part's own light and dark
    const d = materialReference('designs', 'texture'), laid = ground.mul(d.a.oneMinus()).add(d.rgb);
    // the design in hand
    const from = positionGeometry.sub(mix(H.eye, H.at, H.flat)), a = mix(H.at.sub(H.eye), vec3(0), H.flat), D = dot(a, H.toward), z = dot(from, H.toward), k = mix(D.div(max(z, NEAR)), float(1), H.flat);
    const x = dot(from, H.right).mul(k).sub(dot(a, H.right)), y = dot(from, H.up).mul(k).sub(dot(a, H.up)), u0 = x.div(H.size.x).add(0.5), v = float(0.5).sub(y.div(H.size.y)), u = mix(u0, u0.oneMinus(), H.flip);
    const inside = step(0, u).mul(step(u, 1)).mul(step(0, v)).mul(step(v, 1)).mul(step(abs(z.sub(D)), H.reach)).mul(step(0, positionGeometry.x.mul(H.side)));
    const facing = dot(normalGeometry.normalize(), mix(from.normalize(), H.toward, H.flat)).negate(), how = inside.mul(smoothstep(STEEP, FULLY, facing)).mul(H.opacity).mul(materialReference('takes', 'float'));
    const h = heldTex.sample(H.window.xy.add(vec2(u, v).clamp(0, 1).mul(H.window.zw))); const out = laid.mul(h.a.mul(how).oneMinus()).add(h.rgb.mul(how));
    return sRGBTransferEOTF(out.clamp(0, 1));
  };
  const map = materialReference('map', 'texture'), under = materialReference('base', 'texture');
  const shade = shaded(positionGeometry, normalGeometry);   // of a graphic that is laid on or torn off just now
  return { plain: vec4(pass(map.rgb).mul(shade), map.a), over: vec4(under.rgb.mul(mix(pass(map.rgb), vec3(1), under.a)).mul(shade), 1) };   // over: the paint lies in the detail picture, over a grey one (world.js PaintedMaterial)
})();
class DressedMaterial extends THREE.MeshPhysicalNodeMaterial {
  constructor(from) {
    super(); this.base = null; this.designs = BLANK; this.tint = new THREE.Vector4(1, 1, 1, 0); this.full = 1; this.takes = 0;
    for (const k of ['name', 'roughness', 'metalness', 'clearcoat', 'clearcoatRoughness', 'side', 'transparent', 'depthWrite', 'alphaTest', 'normalMap', 'map', 'opacity']) if (from[k] !== undefined) this[k] = from[k];
    this.color.copy(from.color); if (from.base) this.base = from.base; if (!this.map) this.map = WHITE;
    this.colorNode = this.base ? graph.over : graph.plain; this.was = { roughness: this.roughness, metalness: this.metalness, clearcoat: this.clearcoat, clearcoatRoughness: this.clearcoatRoughness }; this.plain = from.userData.plain || this.was;
  }
}
/** What the pointer is on, over the car: its edges bright, its middle clear, and nothing before it hides it. */
const GLOW = { edge: 0.8, middle: 0.1, power: 2, order: 40 };
function glowMaterial() { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false }); m.colorNode = uniform(new THREE.Color('#5b8cff')); m.opacityNode = mix(float(GLOW.middle), float(GLOW.edge), dot(normalView, positionViewDirection).abs().oneMinus().pow(GLOW.power)); m.toneMapped = false; return m; }
/** Every material of a car in the dress it is painted in: a number -> its material. */
const dressesOf = (meshes, pictureOf = () => null) => { const byMat = new Map(); for (const m of meshes) { const k = m.userData.mat; if (!byMat.has(k)) { const d = new DressedMaterial(m.userData.lit || m.material); d.picture = (pictureOf(k) || '').toLowerCase(); byMat.set(k, d); } } return byMat; };
/** Dresses that nobody wears any more, kept for their shaders alone: three lets a shader go with the last material that has it, and the next opening would make them all again. Their pictures go. */
function undress(mats) { for (const m of mats) { m.map = WHITE; if (m.base) m.base = WHITE; if (m.normalMap) m.normalMap = BLANK; m.designs = BLANK; } return mats; }
/** The shaders of a painted car made before anyone paints: -> the materials, for whoever keeps them. */
export async function readyDresses(placed, compile) { const meshes = placed.children.filter((m) => m.isMesh), byMat = dressesOf(meshes); await compile(meshes.map((m) => [m.geometry, byMat.get(m.userData.mat)])); return undress([...byMat.values()]); }
const WHITE = (() => { const t = dot1(KIND.designs, 255); t.colorSpace = THREE.SRGBColorSpace; return t; })();

/**
 * createPainting(hooks) -> what the Paint mode holds while it is open.
 *   hooks: { renderer, camera, slot, body: a fresh whole car in the skin's own materials, which Paint cuts and stands in the slot in place of the hub's, stand, pictureOf(k) -> the kn5 name of material k's paint, reach(slot), compile(pairs), canvas, reduced(), sound(kind, at, wait): 'lay' or 'rip' heard at a place of the world, so many s from now, keep(materials): takes what was worn here, for its shaders }
 */
export function createPainting({ renderer, camera, slot: sl, body, stand, pictureOf, reach, compile, canvas, reduced = () => false, sound = () => {}, keep = (mats) => { for (const m of mats) m.dispose(); }, ended }) {
  const device = renderer.backend && renderer.backend.device; if (!device) throw new Error('Paint needs the graphics card in a way this machine did not give (WebGPU)');
  const sheets = new Map(), own = [], hubs = sl.placed; let open = true, off = null;
  const meshes = body.children.filter((m) => m.isMesh);
  const byMat = dressesOf(meshes, pictureOf), first = [...byMat.values()];   // these are never worn: they make the shaders while the car's files are still read
  let dressed = [], cut = null, ghosts = null, settle = null; const mats = [], byLook = new Map(), glowMat = glowMaterial(), ready = new Promise((r) => { settle = r; });   // dressed: [cut mesh, its dress]; byLook: a look's key -> its dress
  const of = (name) => mats.filter((m) => m.picture === name.toLowerCase());
  // ---- the graphics on it: laid by a worker, drawn here ----
  const laying = createLaying({ groups: meshes.map((m) => { const g = m.geometry, index = g.index.array; return { positions: g.attributes.position.array, normals: g.attributes.normal.array, indices: index, parts: (m.userData.parts || [{ name: '', i0: 0, ni: index.length }]).map((p) => ({ name: p.name, i0: p.i0, ni: p.ni })) }; }) });
  const laid = createLaid({ renderer, body: { hit: (eye, dir) => { const s = laying.sight(); return s && s.hit(eye, dir); }, up: () => V.up, eye: () => V.eye, floor: () => stand - body.position.y, still: reduced, scene: () => { let o = sl.sg; while (o.parent) o = o.parent; return o; },
    sound: (kind, at, wait) => sound(kind, inWorld(at, new THREE.Vector3()).toArray(), wait) }, shown: (mesh, yes) => { const i = sl.reach.indexOf(mesh); if (yes && i < 0) sl.reach.push(mesh); else if (!yes && i >= 0) sl.reach.splice(i, 1); if (yes) reach(sl); } }); laid.group.position.copy(body.position); laid.group.quaternion.copy(body.quaternion); laid.group.scale.copy(body.scale); compile(laid.pairs()).then(() => (open ? readyShade(renderer) : null)).catch(() => {});

  // ---- the designs' pictures: made empty on the card, and written a square at a time ----
  function makeSheet({ name, w, h }) {
    const t = KIND.designs(new THREE.DataTexture(null, w, h, THREE.RGBAFormat, THREE.UnsignedByteType));
    t.needsUpdate = true; t.source.dataReady = false; t.mipmapsAutoUpdate = false; renderer.initTexture(t); const card = renderer.backend.get(t).texture; if (!card) throw new Error('the graphics card made no picture for the designs');
    own.push(t); return { t, card };
  }
  const writeTo = (card, p) => device.queue.writeTexture({ texture: card, mipLevel: p.level, origin: { x: p.x, y: p.y, z: 0 } }, p.data, { offset: 0, bytesPerRow: 4 * p.w, rowsPerImage: p.h }, { width: p.w, height: p.h, depthOrArrayLayers: 1 });

  // ---- the design in hand ----
  const hands = new Map(); let inHand = null;
  const setHeld = (p, opacity) => { const v = (u, a) => u.value.set(a[0], a[1], a[2]); H.flat.value = p.eye ? 0 : 1; v(H.eye, p.eye || p.at); v(H.at, p.at); v(H.right, p.right); v(H.up, p.up); v(H.toward, p.toward); H.size.value.set(p.w, p.h); H.reach.value = p.reach; H.flip.value = p.flip ? 1 : 0; H.side.value = p.side || 0; H.opacity.value = opacity; };

  // ---- the camera ----
  const P0 = new THREE.Vector3(), D0 = new THREE.Vector3(), c = sl.sg.position, T = new THREE.Vector3(c.x, stand + EYE.target, c.z);
  camera.getWorldDirection(D0); P0.copy(camera.position); const from = { eye: P0.clone(), target: P0.clone().addScaledVector(D0, P0.distanceTo(T)), far: P0.distanceTo(T) > 40, fov: camera.fov };
  const bearing = from.far ? sl.sg.rotation.y : Math.atan2(P0.x - T.x, P0.z - T.z), low = body.position;
  // the car turns its nose a little past the eye as it comes in, by the shorter way: its flank and its front are both to be painted from there
  const nose = sl.sg.rotation.y + sl.angle + (sl.size && sl.size.fwd < 0 ? Math.PI : 0), short = (a) => Math.atan2(Math.sin(a), Math.cos(a)), byLeft = short(bearing - EYE.turned * RAD - nose), byRight = short(bearing + EYE.turned * RAD - nose);
  const E = createEye({ middle: [-low.x, stand + EYE.target - low.y, -low.z], bearing: bearing - sl.sg.rotation.y, pitch: EYE.pitch, dist: EYE.dist, angle: sl.angle, far: EYE.far, up: EYE.up, down: EYE.down, wheel: EYE.wheel, top: EYE.top - low.y }); E.goal.angle += Math.abs(byLeft) < Math.abs(byRight) ? byLeft : byRight; laying.ready.then((s) => { E.sight = s; }, () => {});
  let since = 0, way = 'in', passed = 0, fov = from.fov; const V = { eye: [0, 0, 0], right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, 1], t: 1, w: 1, h: 1 };
  const TURN = new THREE.Matrix4(), inWorld = (p, v) => v.set(p[0] + low.x, p[1] + low.y, p[2] + low.z).applyMatrix4(TURN).add(c);
  const now = new THREE.Vector3(), at = new THREE.Vector3(), M = new THREE.Matrix4(), q = new THREE.Vector3(), ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  function frame(dt, hub) {   // hub: { eye, target } the hub's own camera this frame; -> where the camera is, and its lens
    const slow = reduced(); TURN.makeRotationY(sl.sg.rotation.y + sl.angle); inWorld(E.eyeOf(E.now), now); now.y = Math.max(stand + 0.05, now.y); inWorld(E.now.at, at);
    since += dt * 1000; passed = dt; const ms = way === 'in' ? EYE.glide : EYE.back, u = slow || from.far ? 1 : clamp(since / ms, 0, 1), e = ease(u);
    if (way === 'in' && u < 1) { now.lerpVectors(from.eye, now, e); at.lerpVectors(from.target, at, e); }
    fov = way === 'in' ? from.fov + (EYE.fov - from.fov) * e : EYE.fov + (from.fov - EYE.fov) * e;
    if (way === 'out') { now.lerp(hub.eye, e); at.lerp(hub.target, e); if (u >= 1) { way = 'done'; const f = off; off = null; if (f) f(); } }
    return { eye: now.toArray(), target: at.toArray(), fov };
  }
  /** Before the tables are drawn: the car's angle follows the hand. */
  function turn(dt) { E.step(reduced() ? 1 : 1 - Math.exp(-dt * 1000 / (since < EYE.glide && way === 'in' ? EYE.glide / 4 : EYE.follow))); sl.angle = E.now.angle; }
  /** After the camera stands: the view in the car's own metres. */
  function look() {
    const g = sl.placed; g.updateWorldMatrix(true, false); camera.updateMatrixWorld(); M.copy(g.matrixWorld).invert(); const e = camera.matrixWorld.elements;
    const dir = (x, y, z) => q.set(x, y, z).transformDirection(M).toArray(); V.eye = q.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(M).toArray(); V.right = dir(e[0], e[1], e[2]); V.up = dir(e[4], e[5], e[6]); V.forward = dir(-e[8], -e[9], -e[10]);
    V.t = Math.tan(camera.fov * RAD / 2); V.w = canvas.clientWidth || 1; V.h = canvas.clientHeight || 1; laid.step(passed); passed = 0;
  }
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  look();

  // ---- the dresses on and off ----
  const warm = compile(meshes.map((m) => [m.geometry, byMat.get(m.userData.mat)])), worn = (key) => { const d = byLook.get(key); return d ? [d] : []; }; warm.catch(() => {});   // (looks() says it)
  const swap = (g) => { g.visible = sl.placed.visible; sl.placed.removeFromParent(); sl.turn.add(g); sl.placed = g; };   // another car in the slot: whoever holds on to a car's meshes (rock.js, farcars.js) knows it by its group
  /** Paint's car goes. The hub has stood one of its own there by then (world.js wear), in the skin it is to show; if it could not, the one it had comes back. */
  function undo() { if (sl.placed === body) swap(hubs); if (ghosts) ghosts.removeFromParent(); laid.group.removeFromParent(); if (cut) cut.undo(); cut = null; }

  /** A canvas's own picture on the card, multiplied by how much is there of each dot; what is painted on the canvas is sent by touch(). */
  function handOf(source) { let h = hands.get(source); if (!h) { const t = KIND.hand(new THREE.DataTexture(null, source.width, source.height, THREE.RGBAFormat, THREE.UnsignedByteType)); t.needsUpdate = true; t.source.dataReady = false; renderer.initTexture(t); h = { t, card: renderer.backend.get(t).texture, key: null }; hands.set(source, h); own.push(t); } return h; }
  let holds = 0, dropped = 0;   // a graphic let go of stays gone, though the worker answers after it
  // ---- a still of the car for the skin's preview ----
  let due = null;
  const api = {
    // the world's side
    frame, turn, look, drawn() { if (!due) return; const f = due; due = null; f(); },
    // the mode's side
    ready,   // the car stands in its dresses (after looks()), or it was left before that
    /** The car's looks, each with the names of its pieces (src/paint/parts.js): a dress each. Before sheets, ground, tint and finish, which go to the dresses. */
    looks(list) {
      const pieces = new Map(); for (const l of list) for (const p of l.pieces) pieces.set(p, l.key);
      const left = new Map(); cut = cutCar(body, (name) => pieces.get(name));   // left: what is in no look, a dress a material
      for (const { word, mesh } of cut.cuts) { const k = mesh.userData.mat, at = word ? byLook : left, key = word || k; if (!at.has(key)) { const d = new DressedMaterial(mesh.userData.lit || mesh.material); d.picture = (pictureOf(k) || '').toLowerCase(); at.set(key, d); mats.push(d); } dressed.push([mesh, at.get(key), word]); }
      ghosts = new THREE.Group(); ghosts.position.copy(body.position); ghosts.quaternion.copy(body.quaternion); ghosts.scale.copy(body.scale); for (const [mesh, , word] of dressed) if (word) { const g = new THREE.Mesh(mesh.geometry, glowMat); g.name = word; g.visible = false; g.renderOrder = GLOW.order; ghosts.add(g); }
      const made = warm.then(() => compile([...dressed.map(([m, d]) => [m.geometry, d]), ...ghosts.children.slice(0, 1).map((g) => [g.geometry, glowMat])]));
      made.catch(() => settle()); return made.then(() => { if (!open) return; cut.put(); for (const [m, d] of dressed) { m.material = d; m.userData.lit = undefined; } swap(body); sl.turn.add(ghosts, laid.group); reach(sl); settle(); });
    },
    /** How much is drawn of the car: { before, now } in meshes. */
    meshes: () => ({ before: meshes.length, now: body.children.length }),
    /** The body's pictures that take a design: [{ picture, name, w, h }], each with a picture of its own for them. */
    sheets(list) { for (const s of list) { const q1 = makeSheet(s); sheets.set(s.picture, q1); for (const m of of(s.name)) { m.designs = q1.t; m.takes = 1; } } },
    write(p) { const s = sheets.get(p.picture); if (s) writeTo(s.card, p); },
    /** Another picture as the ground: the one the car wore before it was painted. */
    ground({ name, width, height, rgba }) { const t = KIND.designs(new THREE.DataTexture(rgba, width, height, THREE.RGBAFormat, THREE.UnsignedByteType)); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; own.push(t); for (const m of of(name)) m.map = t; },
    /** A colour on a look, or null for its own. whole: the colour as it is, without the part's own light and dark. */
    tint(key, colour, { whole = false, full = 255 } = {}) { for (const m of worn(key)) { m.full = full / 255; if (!colour) m.tint.set(1, 1, 1, 0); else m.tint.set(...[1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16) / 255), whole ? 1 : 2); } },
    /** A finish, or null for none: then as the car came in, or (own: its finishes are this skin's own, and he has taken this one off) as the model alone has it. */
    finish(key, kind, own = false) { for (const m of worn(key)) Object.assign(m, kind && FINISH[kind] ? FINISH[kind] : own ? m.plain : m.was); },
    /** Is a look seen through, as glass is? */
    clear: (key) => worn(key).some((m) => m.transparent),
    /** These looks alone lit up; none: nothing is. */
    glow(keys = []) { if (ghosts) for (const g of ghosts.children) g.visible = keys.includes(g.name); },
    /** The design in hand: its picture is a canvas, sent once for each `key`; `win` the part of it that is the design (0..1). */
    hold(source, key, placement, opacity = 1, win = null) {
      const h = handOf(source);
      if (h.key !== key) { h.key = key; device.queue.copyExternalImageToTexture({ source }, { texture: h.card, premultipliedAlpha: true }, [source.width, source.height]); }
      if (inHand !== h) { inHand = h; heldTex.value = h.t; } H.window.value.set(...(win || [0, 0, 1, 1])); setHeld(placement, opacity);
    },
    /** A part of that canvas sent again: a stroke as it is painted. */
    touch(source, x, y, w, h) { const g = hands.get(source); if (g && w > 0 && h > 0) device.queue.copyExternalImageToTexture({ source, origin: [x, y] }, { texture: g.card, origin: [x, y], premultipliedAlpha: true }, [w, h]); },
    letGo() { H.opacity.value = 0; },
    // the hand on the car: a drag turns it and tips the camera, the wheel comes nearer
    drag(dx, dy) { E.turn(dx * EYE.radPerPx, dy * EYE.degPerPx); },
    nearer(closer, x = V.w / 2, y = V.h / 2) { E.nearer(closer, { eye: V.eye, dir: api.ray(x, y) }); },
    still: () => E.still() && (way !== 'in' || since >= EYE.glide),
    angle: () => E.now.angle, face(a) { E.goal.angle = a; }, view: () => V,
    // the graphics
    laid: laying.ready,   // the car is known and a graphic can be laid
    point(x, y) { const s = laying.sight(), h = s && s.hit(V.eye, api.ray(x, y)); return h ? { at: h.at, n: h.n, far: h.far } : null; },
    lay: (design, lie) => laying.lay(design, lie),
    held(design, lie, instead = null) { const mine = ++holds; if (!design) { dropped = mine; laid.held(null); return Promise.resolve(null); } return laying.newest(design, lie).then((l) => { if (open && mine > dropped) laid.held(l, instead); return l; }); },
    stickers(list, feel) { if (!open) return; if (feel === 'lay' || feel === 'both') dropped = ++holds; laid.put(list, feel); },
    pickAt(x, y) { const s = laying.sight(), d = api.ray(x, y), h = s && s.hit(V.eye, d); return laid.idAt(V.eye, d, h ? h.far + 0.012 : Infinity); },
    frameOf(id) { const s = id === 'held' ? laid.inHand() : laid.of(id); return s && s.frame ? s.frame.map((p) => api.spot(p)) : null; },
    /** A lie's corners by its middle and its directions alone, on the body where the body is. */
    frameAt({ at: m, n, up, turn: by = 0, sx = 1, sy = 1 }, w, h) { let u = add(up, n, -dot3(up, n)), l = Math.hypot(...u); if (l < 0.05) { u = add([0, 0, 1], n, -n[2]); l = Math.hypot(...u) || 1; } u = u.map((v) => v / l); const r = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]], co = Math.cos(by), si = Math.sin(by);
      return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => { const x = a * w * sx / 2, y = b * h * sy / 2; return api.spot(add(add(m, r, co * x - si * y), u, si * x + co * y)); }); },
    async sheet(lie, w, h, canvas2, finish = null) { if (!lie) { laid.sheetOff(); return null; } const l = await laying.sheet(lie, w, h); if (!open) return null; laid.sheet(l, handOf(canvas2).t, finish); return l; },
    onSheet: (x, y) => laid.onSheet(V.eye, api.ray(x, y)),
    perPixel(p) { return 2 * dot3(add(p, V.eye, -1), V.forward) * V.t / V.h; },
    /** From the eye through a point of the window (its own pixels), in the car's metres. */
    ray(x, y) { const d = add(add(V.forward, V.right, (2 * x / V.w - 1) * V.t * V.w / V.h), V.up, (1 - 2 * y / V.h) * V.t), l = Math.hypot(...d); return d.map((v) => v / l); },
    spot(p) { const d = add(p, V.eye, -1), z = dot3(d, V.forward); return [(dot3(d, V.right) / z / (V.t * V.w / V.h) + 1) / 2 * V.w, (1 - dot3(d, V.up) / z / V.t) / 2 * V.h]; },
    /** The next frame as a JPEG of this size, from its middle. */
    async shot(width, height) {
      const c2 = document.createElement('canvas'); c2.width = width; c2.height = height; const was = H.opacity.value; H.opacity.value = 0; dropped = ++holds; laid.held(null); laid.settle(); api.glow();
      await new Promise((res) => { due = res; }); await new Promise((res) => { due = () => { const W = canvas.width, Hh = canvas.height, k = Math.min(W / width, Hh / height), w = width * k, h = height * k; c2.getContext('2d').drawImage(canvas, (W - w) / 2, (Hh - h) / 2, w, h, 0, 0, width, height); res(); }; });
      H.opacity.value = was; const b = await new Promise((res) => c2.toBlob(res, 'image/jpeg', 0.92)); if (!b) throw new Error('no picture of the car could be made'); return new Uint8Array(await b.arrayBuffer());
    },
    /** A picture only the card can take apart (BC7): its points. */
    async points({ name, width, height, blocks }) {
      if (!device.features.has('texture-compression-bc')) throw new Error(`${name} is packed in a way this graphics card does not read`);
      const tex = device.createTexture({ size: [width, height], format: 'bc7-rgba-unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST }), to = device.createTexture({ size: [width, height], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
      const row = Math.ceil(4 * width / 256) * 256, buf = device.createBuffer({ size: row * height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      try {
        device.queue.writeTexture({ texture: tex }, blocks, { bytesPerRow: Math.ceil(width / 4) * 16 }, [width, height]);
        const module = device.createShaderModule({ code: '@group(0) @binding(0) var t: texture_2d<f32>; @vertex fn v(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1., 0., 1.); } @fragment fn f(@builtin(position) p: vec4f) -> @location(0) vec4f { return textureLoad(t, vec2i(p.xy), 0); }' });
        const pipe = await device.createRenderPipelineAsync({ layout: 'auto', vertex: { module }, fragment: { module, targets: [{ format: 'rgba8unorm' }] } }), enc = device.createCommandEncoder(), pass = enc.beginRenderPass({ colorAttachments: [{ view: to.createView(), loadOp: 'clear', storeOp: 'store' }] });
        pass.setPipeline(pipe); pass.setBindGroup(0, device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: tex.createView() }] })); pass.draw(3); pass.end();
        enc.copyTextureToBuffer({ texture: to }, { buffer: buf, bytesPerRow: row }, [width, height]); device.queue.submit([enc.finish()]); await buf.mapAsync(GPUMapMode.READ);
        const m = new Uint8Array(buf.getMappedRange()), rgba = new Uint8Array(4 * width * height); for (let y = 0; y < height; y++) rgba.set(m.subarray(y * row, y * row + 4 * width), 4 * y * width); buf.unmap(); return { name, width, height, rgba };
      } finally { tex.destroy(); to.destroy(); buf.destroy(); }
    },
    /** The camera goes home; then `after` is waited for (the car in its new skin, or in the one it wore) and what was made here is freed. */
    async end({ after = null } = {}) {
      if (!open) return; open = false; H.opacity.value = 0; api.glow(); laid.settle(); settle(); from.far = from.far || reduced(); since = 0; way = 'out';
      const home = new Promise((res) => { off = res; }), worn = after ? Promise.resolve().then(after) : null; await home; ended('camera');
      try { await worn; } finally {
        undo(); reach(sl); ended('dress'); heldTex.value = NO_HAND;
        laying.end(); setTimeout(() => { laid.dispose(); keep(undress([...first, ...mats])); glowMat.dispose(); for (const t of own) t.dispose(); }, 200); }
    },
    /** At once, whatever is under way: the world is let go. */
    cut() { open = false; way = 'done'; settle(); heldTex.value = NO_HAND; if (off) { const f = off; off = null; f(); } if (due) { const f = due; due = null; f(); } laying.end(); undo(); laid.dispose(); for (const m of [...first, ...mats, glowMat]) m.dispose(); for (const t of own) t.dispose(); },
  };
  return api;
}
