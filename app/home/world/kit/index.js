// app/home/world/kit/index.js: THE KIT every area of the map is made with. README.md here is the page to read; this is the one door.
//
//   const kit = await openKit({ renderer, toSun, uniforms, shadeOf, haze })
//   const S = kit.shadow({ center, radius })                the place's own sun shadow
//   const shapes = await kit.load('dam/gate.glb')           a file under assets/
//   scene.add(kit.one(shapes.gate, { at: [x, y, z], yaw, far: shapes.gate_far, farAt: 200, shadow: S, wear: { concrete: { streak: 0.8 } } }))
//   scene.add(kit.many(shapes.post, places, { far: shapes.post_far, farAt: 80, shadow: S }))
//   scene.add(kit.many(shapes.bush, places, { thin: true, shadow: S }))        a plant: no far version, its leaves thin with the distance (green.js)
//   scene.add(kit.apron('gravel', { x, z, r: 14, heightAt }), S.ground(heightAt, kit.light, { feet: [{ x, z, r: 4.6 }] }))
//   await kit.ready()                                       every picture in, every shadow drawn
//   kit.setSun(v)                                           the clock moved
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { makeLight } from './light.js';
import { makeShadow, landPatch } from './shadow.js';
import { makeSurfaces, NAMES } from './surface.js';
import { readShapes, geo, partOf, makeOne, makeFar, makeMany, makeList } from './place.js';
import { FULL } from './green.js';
export { NAMES, geo, partOf, makeOne, makeFar, makeMany, readShapes };

const ASSETS = new URL('../assets/', import.meta.url), REDRAW = Math.cos(0.15 * Math.PI / 180);   // a shadow is taken again when the sun has moved 0.15 deg

export async function openKit({ renderer, toSun, uniforms = null, shadeOf = null, haze = null } = {}) {
  if (!renderer) throw new Error('kit: needs the renderer');
  const get = async (rel, how) => { if (/^[a-z]+:|\.\.|^\//i.test(rel)) throw new Error(`kit: "${rel}" is not a file under assets/`); const r = await fetch(new URL(rel, ASSETS)); if (!r.ok) throw new Error(`kit: ${rel} answered ${r.status}`); return r[how](); };
  const light = makeLight({ toSun, uniforms, shadeOf, haze }), sheets = makeSurfaces({ base: new URL('kit/', ASSETS), table: await get('kit/surfaces.json', 'json'), light });
  const files = new Map(), shadows = [], shapes = [], ground = [];

  const load = (rel) => { if (!files.has(rel)) files.set(rel, get(rel, 'arrayBuffer').then((b) => readShapes(b, rel)).then((s) => { shapes.push(s); return s; })); return files.get(rel); };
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

  // a plant that repeats, as one list: one draw for all of it. Surfaces that differ only in their colour share a skin
  const list = (part, places, { tile = 160, shadow = null, wear = {}, cast, thin }) => { const skins = [];
    for (const { surface } of part.prims) { const { as = surface, colour, ...o } = wear[surface] || {}, key = JSON.stringify([as, Object.entries(o).sort()]), s = skins.find((q) => q.key === key && !!q.base === !!colour); if (s) s.of.push(surface); else skins.push({ key, name: as, opts: { ...o, ...(colour ? { colour } : {}) }, base: colour, of: [surface] }); }
    const o = makeList(part, places, { tile, full: FULL, isLeaf: (s) => thin.includes(s), material: sheets.surfaces(skins, { shadow, thin: FULL }), skins: skins.map((s) => ({ of: s.of, colour: (n) => (s.base ? wear[n].colour.map((v, i) => v / s.base[i]) : [1, 1, 1]) })) });
    ground.push(o.geometry); return throwOn(o, shadow, cast); };

  // the land dressed in a scanned surface round a piece, running out into the bare land at its rim. The place's shadow.ground() and pools() light it with the land
  const apron = (name, { x, z, r, heightAt, cell = Math.max(0.5, r / 40), ...o }) => { const g = geo(landPatch(heightAt, x, z, r, cell, 0.02)); ground.push(g);
    const m = new THREE.Mesh(g, sheets.surface(name, { ...o, edge: { x, z, r } })); m.name = `kit-apron-${name}`; m.userData.noShadow = true; return m; };

  // what shines of itself: a lamp's glass, a sign, a red light on a mast. night true: only after dusk
  const glow = (colour, { power = 4, night = true } = {}) => { const m = new THREE.MeshBasicNodeMaterial(); m.name = 'kit-glow'; m.setupEnvironment = () => null; ground.push(m);
    const on = night ? TSL.smoothstep(0.35, 0.8, light.U.night) : TSL.float(1), c = TSL.vec3(...colour); m.colorNode = c.mul(on.mul(power)).add(c.mul(TSL.vec3(light.U.oAmb)).mul(0.6)); return m; };

  const shadow = (o) => { const s = makeShadow(o); s.drawn = null; shadows.push(s); return s; };
  // THE PICTURES ARE TAKEN A STEP A FRAME, one queue for all the places: a whole one where the sun has moved, else a slice of what is new in one. Nothing that is
  // in a picture already is drawn again because another place came in. ready() resolves when none is left
  let closed = false, busy = null;
  const nextFrame = () => new Promise((r) => (typeof document === 'undefined' || document.visibilityState === 'visible' ? requestAnimationFrame(() => r()) : setTimeout(r, 30)));
  const stale = (s) => s.drawn && s.drawn.dot(light.sun) <= REDRAW, waiting = (s) => !s.drawn || s.fresh();
  const work = async () => { for (let s; !closed && (s = shadows.find(stale) || shadows.find((q) => q.asked && waiting(q)));) {
    if (stale(s)) { s.drawn = light.sun.clone(); s.draw(renderer, s.drawn); } else { if (!s.drawn) s.drawn = light.sun.clone(); await s.drawNew(renderer, s.drawn); }
    await nextFrame(); } };
  const drawShadows = () => { if (!busy) busy = work().finally(() => { busy = null; }); return busy; };
  const ready = async () => { await sheets.ready();
    for (const s of shadows) { (s.later || []).forEach((o) => s.add(o)); s.later = []; s.asked = true; }
    while (!closed && shadows.some((s) => stale(s) || (s.asked && waiting(s)))) await drawShadows(); };
  const setSun = (v) => { light.setSun(v); if (shadows.some(stale)) drawShadows().catch((e) => console.error(`the kit's shadows could not follow the sun: ${e && e.stack || e}`)); };

  const info = () => ({ pictureBytes: sheets.bytes(), shadowBytes: shadows.reduce((s, x) => s + x.bytes, 0), shadows: shadows.length, sunY: +light.sun.y.toFixed(4) });
  const dispose = () => { closed = true; sheets.dispose(); ground.forEach((g) => g.dispose()); shadows.forEach((s) => s.dispose()); for (const s of shapes) for (const p of Object.values(s)) p.prims.forEach((x) => x.geometry.dispose()); };
  return { light, surface: (name, o) => sheets.surface(name, o), load, one, many, list, apron, glow, shadow, ready, setSun, info, dispose, THREE };
}
