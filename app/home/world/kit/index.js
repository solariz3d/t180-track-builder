// app/home/world/kit/index.js: THE KIT every area of the map is made with. README.md here is the page to read; this is the one door.
//
//   const kit = await openKit({ renderer, toSun, uniforms, shadeOf, haze, fog })
//   const S = kit.shadow({ center, radius })                the place's own sun shadow
//   const shapes = await kit.load('dam/gate.glb')           a file under assets/
//   scene.add(kit.one(shapes.gate, { at: [x, y, z], yaw, far: shapes.gate_far, farAt: 200, shadow: S, wear: { concrete: { streak: 0.8 } } }))
//   scene.add(kit.many(shapes.post, places, { far: shapes.post_far, farAt: 80, shadow: S }))
//   scene.add(kit.many(shapes.bush, places, { thin: true, shadow: S }))        a plant: no far version, its leaves thin with the distance (green.js)
//   scene.add(kit.baked(shapes.barrel, copies, { sheet: 'props_small/small', far: shapes.barrel_far, shadow: S }))        with pictures of its own, each copy in its own paint (baked.js)
//   scene.add(kit.apron('gravel', { x, z, r: 14, heightAt }), S.ground(heightAt, kit.light, { feet: [{ x, z, r: 4.6 }] }))
//   await kit.ready()                                       every picture in, every shadow drawn
//   kit.setSun(v)                                           the clock moved
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { askFor } from '../again.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { makeLight } from './light.js';
import { makeShadow, landPatch, due, readAt, readLamps } from './shadow.js';
import { openShadowRows, ofWorn, wornBy } from './worn.js';
import { sideOf } from '../depth.js';
import { shot } from '../shotnow.js';
import { makeSurfaces, noiseInSteps, NAMES } from './surface.js';
import { createSender } from '../upload.js';
import { createPicturesGo, mayGo } from '../letgo.js';
import { readShapes, geo, partOf, makeOne, makeFar, makeMany } from './place.js';
import { FULL, joined } from './green.js';
import { checked, listOf, parts } from './list.js';
import { standBaked } from './baked.js';
import { standRows, joining, whole, nearing, toneOf, handedOver } from './pack.js';
export { NAMES, geo, partOf, makeOne, makeFar, makeMany, readShapes, listOf, toneOf, handedOver };

const ASSETS = new URL('../assets/', import.meta.url);
const SEND = 384 * 1024;   // bytes of picture handed to the card in one frame
const STEP_MS = 1;   // ms of a frame the kit's own long work takes: the noise picture, a file unpacked

export async function openKit({ renderer, toSun, uniforms = null, shadeOf = null, haze = null, fog = null, lamps = null, yard = null, breathe = null } = {}) {
  if (!renderer) throw new Error('kit: needs the renderer');
  const get = async (rel, how) => { if (/^[a-z]+:|\.\.|^\//i.test(rel)) throw new Error(`kit: "${rel}" is not a file under assets/`); const r = await askFor(new URL(rel, ASSETS)); if (!r.ok) throw new Error(`kit: ${rel} answered ${r.status}`); return r[how](); };
  // the kit opens and works once the hub is shown, beside its frames: whatever is long in it is done STEP_MS at a time. (No frames to wait for, as in a test: no waiting)
  // breathe: the caller's own way to hand the frame back, where it has one (outside/desert.js: it runs on while nobody needs the frames)
  const nextFrame = breathe || (() => new Promise((r) => (typeof requestAnimationFrame === 'undefined' ? r() : typeof document === 'undefined' || document.visibilityState === 'visible' ? requestAnimationFrame(() => r()) : setTimeout(r, 30))));
  const pace = () => { let t = performance.now(); return async () => { if (performance.now() - t < STEP_MS) return; await nextFrame(); t = performance.now(); }; };
  const light = makeLight({ toSun, uniforms, shadeOf, haze, fog, lamps, yard }), shadowRows = openShadowRows({ readAt, readLamps }), sheets = makeSurfaces({ base: new URL('kit/', ASSETS), table: await get('kit/surfaces.json', 'json'), light, shadows: shadowRows });
  const files = new Map(), shadows = [], shapes = [], ground = [];
  await noiseInSteps(pace());   // before any material asks for it

  // files are fetched side by side and unpacked one after another, so that several at once do not each take a step of the same frame
  let unpacked = Promise.resolve(); const unpack = (b, rel) => { const p = unpacked.then(() => readShapes(b, rel, pace())); unpacked = p.catch(() => null); return p; };
  const load = (rel) => { if (!files.has(rel)) files.set(rel, get(rel, 'arrayBuffer').then((b) => unpack(b, rel)).then((s) => { shapes.push(s); return s; })); return files.get(rel); };
  const dressWith = (shadow, wear, far, thin) => (name) => { const w = (wear && wear[name]) || {}, { as = name, ...o } = w; return sheets.surface(as, { ...o, ...(far ? { far: true } : {}), ...(thin ? { thin } : {}), ...(shadow ? { shadow } : {}) }); };
  const throwOn = (o, shadow, cast) => { if (shadow && cast !== false) (shadow.later = shadow.later || []).push(o); return o; };

  // one piece. wear: options per surface name (surface.js), and `as` to dress a part in another surface
  const one = (part, { at = [0, 0, 0], yaw = 0, scale = 1, far = null, farAt = 150, shadow = null, wear = null, cast } = {}) => {
    if (!part || !part.prims) throw new Error('kit: one() needs a part (from load() or partOf())');
    const near = makeOne(part, dressWith(shadow, wear)), o = far ? makeFar(near, makeOne(far, dressWith(shadow, wear, true)), farAt) : near;
    o.position.set(...at); o.rotation.y = yaw; o.scale.setScalar(scale); return throwOn(o, shadow, cast); };
  // the same piece many times. thin: true (the whole part is leaves) or the names of its leaves' surfaces: those have no far version and thin with the distance
  const many = (part, places, { far = null, farAt = 120, tile = 160, shadow = null, wear = null, cast, thin = null } = {}) => {
    const leaves = thin ? { on: (s) => thin === true || thin.includes(s), dress: dressWith(shadow, wear, false, FULL), full: FULL } : null;
    const o = makeMany(part, far, places, { dress: dressWith(shadow, wear), dressFar: dressWith(shadow, wear, true), at: farAt, tile, thin: leaves }); if (leaves) o.traverse((q) => { if (q.userData.leafed) ground.push(q.userData.leafed); });
    return throwOn(o, shadow, cast); };

  // a thing with pictures of its own. copies: [{ m, paint }] (baked.js)
  const baked = (part, copies, { sheet, far = null, shadow = null, cast, ...o } = {}) => { if (!part || !part.prims) throw new Error('kit: baked() needs a part from load()'); if (!copies.length) return new THREE.Group(); const g = standBaked(part, far, copies, sheets.baked(sheet, { shadow }), o); ground.push(...g.userData.shapes); return throwOn(g, shadow, cast); };

  // the material of such a sheet alone, for a shape a place joins itself: it carries aPaint and aFoot at every point
  const sheet = (name, o = {}) => sheets.baked(name, o);

  // THE READERS OF ONE LIST (list.js, pack.js). masters: { <of>: { part, ... } }, one for each master that stands in the list; what is said there goes before what is said for all
  const mastersOf = (list, masters) => { checked(list); for (const of of new Set(list.rows.map((r) => r.of))) if (!masters[of] || !masters[of].part || !masters[of].part.prims) throw new Error(`kit list: no shape for "${of}"`); return list.rows; };
  // drawn as one list: a draw a master, or `lists` of them by place, so the ones nobody can see are not drawn. thin: the names of its leaves' surfaces. dress(surface): a material
  // of your own (it reads toneOf(), and thinLeaves() if the thing thins); else every surface of the part goes into one material, those that differ in colour alone as one skin
  const list = (rows, masters, all = {}) => { const root = new THREE.Group(), own = mastersOf(rows, masters); root.name = all.name || 'kit-list';
    for (const [of, mine] of Map.groupBy(own, (r) => r.of)) { const { part, lists = 1, thin = null, wear = null, dress = null, shadow = null, cast } = { ...all, ...masters[of] }, isLeaf = (s) => !!thin && (thin === true || thin.includes(s)), sets = new Map();
      for (const p of part.prims) { const mat = dress ? dress(p.surface) : undefined; if (mat === null) continue; if (!sets.has(mat)) sets.set(mat, []); sets.get(mat).push(p); }
      for (const [given, prims] of sets) { const skins = [], skin = new Map(), W = wear || {};
        if (!given) for (const { surface } of prims) { const { as = surface, colour, ...o } = W[surface] || {}, key = JSON.stringify([as, Object.entries(o).sort(), !!colour]); let k = skins.findIndex((s) => s.key === key); if (k < 0) k = skins.push({ key, name: as, opts: { ...o, ...(colour ? { colour } : {}) }, base: colour }) - 1; skin.set(surface, [...(colour ? colour.map((v, i) => v / skins[k].base[i]) : [1, 1, 1]), k]); }
        const shape = joined(prims.map((p) => ({ geometry: p.geometry, leaf: isLeaf(p.surface), skin: skin.get(p.surface) || [1, 1, 1, 0] }))), mat = given || sheets.surfaces(skins, { shadow, thin: thin ? FULL : null }); ground.push(shape);
        for (const some of parts(mine, lists)) { const o = standRows(some, shape, mat, { name: `${part.name}-list`, full: FULL }); ground.push(mayGo(o.geometry)); root.add(throwOn(o, shadow, cast)); } } }
    return root; };
  // joined by surface: one piece for each material, whatever stands in the list. at: metres past which it is this, and nearer than which each square of `tile` metres is drawn as
  // `part` close to; none: this at every distance. far: the shape to join (else the part). dress(surface, isFar): a material of your own, null to leave that part out
  // joinSoon(rest, ...) is the same a few milliseconds at a time, for a place that comes in while the hub is drawing
  const join = (rows, masters, all) => whole(joinSteps(rows, masters, all)), joinSoon = async (rest, rows, masters, all) => { const steps = joinSteps(rows, masters, all); for (;;) { const s = steps.next(); if (s.done) return s.value; await rest(); } };
  function* joinSteps(rows, masters, all = {}) { const root = new THREE.Group(), own = mastersOf(rows, masters), one = {}, name = all.name || 'kit-joined'; root.name = name;
    for (const of of new Set(own.map((r) => r.of))) { const { part, far = null, at = 0, tile = 160, wear = null, dress = null, shadow = null, cast } = { ...all, ...masters[of] }, wears = (isFar, copies) => (s) => { const mine = dress ? dress(s, isFar) : undefined; if (mine !== undefined) return mine; const { as = s, ...o } = (wear && wear[s]) || {}; return sheets.surface(as, { ...o, copies, ...(isFar ? { far: true } : {}), ...(shadow ? { shadow } : {}) }); };
      if (at && !far) throw new Error(`kit list: ${of} is joined past ${at} m and has no far shape for it`);
      one[of] = { part: far || part, dress: wears(!!far, 'joined'), at, tile };
      if (at) { const near = yield* nearing(own.filter((r) => r.of === of), part, wears(false, 'list'), { at, tile }); ground.push(...near.userData.shapes); root.add(throwOn(near, shadow, cast)); } yield; }
    // what has a near version throws its shadow by that one
    const throwsOn = ({ of }) => { const { at = 0, shadow = null, cast } = { ...all, ...masters[of] }; return at || cast === false ? null : shadow; };
    for (const [shadow, set] of Map.groupBy(own, throwsOn)) for (const some of parts(set, all.lists || 1)) { const o = yield* joining(some, one, { name }); ground.push(...o.userData.shapes); if (!shadow) o.traverse((q) => { q.userData.noShadow = true; }); root.add(throwOn(o, shadow)); }
    return root; }

  // the land dressed in a scanned surface round a piece, running out into the bare land at its rim. The place's shadow.ground() and pools() light it with the land
  const apron = (name, { x, z, r, heightAt, cell = Math.max(0.5, r / 40), ...o }) => { const g = geo(landPatch(heightAt, x, z, r, cell, 0.02)); ground.push(g);
    const m = new THREE.Mesh(g, sheets.surface(name, { ...o, edge: { x, z, r } })); m.name = `kit-apron-${name}`; m.userData.noShadow = true; return m; };

  // what shines of itself: a lamp's glass, a sign, a red light on a mast. night true: only after dusk
  const glows = [false, true].map((night) => { const on = night ? TSL.smoothstep(0.35, 0.8, light.U.night) : TSL.float(1), c = TSL.vec3(ofWorn(new THREE.Vector3(), 'vec3', (w) => w.colour)); return c.mul(on.mul(ofWorn(0, 'float', (w) => w.power))).add(c.mul(TSL.vec3(light.U.oAmb)).mul(0.6)); });
  const glow = (colour, { power = 4, night = true } = {}) => { const m = new THREE.MeshBasicNodeMaterial(); m.name = 'kit-glow'; m.setupEnvironment = () => null; ground.push(m);
    wornBy(m, { colour: new THREE.Vector3(...colour), power }); m.colorNode = glows[+!!night]; return m; };

  const shadow = (o) => { const s = o.add ? o : makeShadow(o);   // or one made before there was a kit: it joins the queue
    s.drawn = null; shadows.push(s); if (s.rows && s.row === undefined) { sideOf(renderer, s.depth); shadowRows.enter(s); } return s; };
  // THE PICTURES ARE TAKEN A STEP A FRAME, one queue for all the places: a whole one where the sun has moved, else a slice of what is new in one. Nothing that is
  // in a picture already is drawn again because another place came in. ready() resolves when none is left
  let closed = false, busy = null;
  let cutN = null, cutAt = 0; const cutAgo = () => { const t = performance.now(); if (shot.n !== cutN) { cutN = shot.n; cutAt = t; } return t - cutAt; };
  const stale = (s) => !!s.drawn && due(s.drawn.angleTo(light.sun) * 180 / Math.PI, { shot: shot.on, seen: s.seen || (() => true), cut: cutAgo() }), waiting = (s) => !s.drawn || s.fresh();
  const work = async () => { for (let s; !closed && (s = shadows.find(stale) || shadows.find((q) => q.asked && waiting(q)));) {
    if (stale(s)) { s.drawn = light.sun.clone(); s.draw(renderer, s.drawn); } else { if (!s.drawn) s.drawn = light.sun.clone(); await s.drawNew(renderer, s.drawn, nextFrame); }
    await nextFrame(); } };
  const drawShadows = () => { if (!busy) busy = work().finally(() => { busy = null; }); return busy; };
  // the pictures go to the card one a frame, before a material asks for them: a compile would send all that one piece wears at once
  // pictures sent to the card before any shader asks for them, SEND bytes a frame over all that is asked: three's compile sends every picture a material wears whole and in the one
  // frame, and a megabyte alone can hold that up for 60 ms while the card is busy. Nothing may wear one before it is whole, so wait for it
  let sender = null; const sending = () => (sender ||= createSender({ renderer, frame: (f) => nextFrame().then(f), budget: SEND }));   // made for the first picture there is to send: shapes and lists need no card
  // letGo: nobody reads them in the page after this, so what it holds of them goes once they are whole on the card (letgo.js)
  let going = null; const onCard = !!(renderer.backend && renderer.backend.isWebGPUBackend);
  const send = async (pics, { letGo = false } = {}) => { const all = pics.filter(Boolean); if (!all.length || closed) return; let whole = true; await sending().send(all).done.catch((e) => { whole = false; if (closed) return; console.warn(`the kit's pictures go to the card whole: ${e && e.message || e}`); for (const t of all) t.needsUpdate = true; });
    if (letGo && whole && onCard && !closed) { going ||= createPicturesGo({ renderer }); for (const t of all) going.watch(t); going.sweep(); } };
  const ready = async () => { await sheets.ready(); await send(sheets.arrived(), { letGo: true }); if (closed) return;
    // a shadow on hold belongs to a place still being put together: its pieces do not stand where they will yet, and any other place's ready() would draw them where they are now
    const rest = pace(); for (const s of shadows) { const later = s.hold ? [] : s.later || []; if (!s.hold) s.later = []; for (const o of later) { s.add(o); await rest(); if (closed) return; } s.asked = true; }   // (a place of hundreds of pieces is not entered in one frame)
    while (!closed && shadows.some((s) => stale(s) || (s.asked && waiting(s)))) await drawShadows(); };
  const setSun = (v) => { light.setSun(v); if (shadows.some(stale)) drawShadows().catch((e) => console.error(`the kit's shadows could not follow the sun: ${e && e.stack || e}`)); };

  const info = () => ({ pictureBytes: sheets.bytes(), shadowBytes: shadows.reduce((s, x) => s + x.bytes, 0), shadows: shadows.length, sunY: +light.sun.y.toFixed(4) });
  const dispose = () => { closed = true; if (sender) sender.dispose(); sheets.dispose(); shadowRows.dispose(); ground.forEach((g) => g.dispose()); shadows.forEach((s) => s.dispose()); for (const s of shapes) for (const p of Object.values(s)) p.prims.forEach((x) => x.geometry.dispose()); };
  return { light, surface: (name, o) => sheets.surface(name, o), load, one, many, baked, sheet, list, join, joinSoon, apron, glow, shadow, send, ready, setSun, info, dispose, THREE };
}
