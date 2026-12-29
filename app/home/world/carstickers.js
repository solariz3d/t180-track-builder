// app/home/world/carstickers.js: THE GRAPHICS ON A CAR, DRAWN (src/paint/sticker.js lays them). While he paints: the one in the hand, those laid on, the sheet he brushes on (painting.js holds this). And on the
// hub's parked cars, out of the skin's own file. Both in the same materials, so a car looks in its bay as it did in Paint.
//
//   createLaid({ renderer, shown, body }) -> what the painted car wears. shown(mesh, yes): whoever lights the car's meshes is told of each. body: what a movement asks of the car (stickerfeel.js); without it there is none
//     group                     hang it on the car, in the car's own metres
//     held(laid | null, instead)     the graphic in the hand, over all that lie there; or in the place of the laid one `instead`, which is not drawn meanwhile
//     put(list, feel)           [{ id, order, parts, pictures, frame } | { id, gone: true }]: those that changed. feel: 'lay' those that are new come on as a sticker does, 'rip' those that are gone are torn off, 'both'; else at once
//     step(dt)                  once a frame: whatever is on its way       settle()   all of it there at once      idAt(eye, dir, far) -> the one a look meets nearer than far       of(id) -> what was put, or null
//     sheet(laid, canvas, card) / sheetOff()      the clear sheet of the brush, its paint in `card` (a texture)      onSheet(eye, dir) -> [x, y] on it, 0 to 1 from its upper left, or null
//     pairs()                   [geometry, material] of each kind there is, for whoever makes the shaders first      dispose()
//   createHang({ ready, on, ride }) -> { hang(slot, set), off(slot), step(slots), whole(slot) }     the parked cars': below
//   stickersOf(car, { texture }) -> [{ geometry, material }]     a skin's t180_stickers.kn5 as the world's worker reads it: its finish is told by the material's name, T180_STICKER_<finish or plain>_<number>
import * as THREE from '../../vendor/three/build/three.webgpu.js';
import { materialReference, materialColor, normalGeometry, positionGeometry, vec3, sRGBTransferEOTF, max } from '../../vendor/three/build/three.tsl.js';
import { FINISH } from './skinfinish.js';
import { createFeel } from './stickerfeel.js';
import { shaded } from './stickershade.js';

export const FILE = 't180_stickers.kn5';
/** A graphic with no finish of its own: an even half shine, as a plain sheet of vinyl has. */
export const PLAIN = Object.freeze({ roughness: 0.5, metalness: 0, clearcoat: 0.0001, clearcoatRoughness: 1 });
const STEP = 0.0005, ORDER = 20, FAINT = 0.004;   // STEP: src/paint/sticker.js's own, how much higher a sheet lies on another
const look = (finish) => FINISH[finish] || PLAIN;

const shade = shaded(positionGeometry, normalGeometry), flat = materialColor.mul(shade);   // a sheet that flies over it throws its shadow on it
// a picture's dots lie on the card multiplied by how much is there of each, or a dark line runs round every edge; one graph for all, so it is one shader
const pictured = (() => { const t = materialReference('sheet', 'texture'); return { colour: sRGBTransferEOTF(t.rgb.div(max(t.a, 0.004)).clamp(0, 1)).mul(shade), clear: t.a }; })();
class PictureMaterial extends THREE.MeshPhysicalNodeMaterial { constructor(sheet, how) { super(); this.sheet = sheet; this.colorNode = pictured.colour; this.opacityNode = pictured.clear; Object.assign(this, how); this.transparent = true; this.depthWrite = false; this.alphaTest = FAINT; } }
class FlatMaterial extends THREE.MeshPhysicalNodeMaterial { constructor(how) { super(); this.colorNode = flat; Object.assign(this, how); } }
// while it moves: a picture's sheet hides what is behind it, and either kind has a back of plain paper
const PAPER = [0.8, 0.78, 0.74].map((v) => ((v + 0.055) / 1.055) ** 2.4), flying = (m) => Object.assign(m, { depthWrite: true, alphaTest: 0.5 });
class PaperMaterial extends THREE.MeshPhysicalNodeMaterial { constructor() { super(); this.colorNode = vec3(...PAPER); Object.assign(this, PLAIN, { roughness: 0.8, side: THREE.BackSide }); } }
class PaperPictureMaterial extends PictureMaterial { constructor(sheet) { super(sheet, PLAIN); this.colorNode = vec3(...PAPER); this.roughness = 0.8; this.side = THREE.BackSide; flying(this); } }
const asSheet = (t) => { t.anisotropy = 8; t.magFilter = THREE.LinearFilter; t.flipY = false; return t; };
function textureOf({ width, height, rgba }) { const d = new Uint8Array(rgba.length); for (let i = 0; i < d.length; i += 4) { const a = rgba[i + 3]; d[i] = (rgba[i] * a + 127) / 255; d[i + 1] = (rgba[i + 1] * a + 127) / 255; d[i + 2] = (rgba[i + 2] * a + 127) / 255; d[i + 3] = a; } const t = asSheet(new THREE.DataTexture(d, width, height, THREE.RGBAFormat, THREE.UnsignedByteType)); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
const CLEAR = (() => { const t = asSheet(new THREE.DataTexture(new Uint8Array(4), 1, 1)); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
// kept as long as the page is: three lets a shader go with the last material that has it, and the first graphic of the next time would wait for it
const KEPT = { flat: new FlatMaterial(PLAIN), picture: new PictureMaterial(CLEAR, PLAIN), flown: flying(new PictureMaterial(CLEAR, PLAIN)), paper: new PaperMaterial(), paperPicture: new PaperPictureMaterial(CLEAR) };

/** A mesh whose shape is new many times a second: its room on the card grows and is not made anew. */
function changing() {
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), KEPT.flat); mesh.frustumCulled = false; mesh.visible = false; let points = 0, corners = 0;
  const room = (n, ni) => { if (n <= points && ni <= corners) return; points = Math.max(1024, points, Math.ceil(n * 1.5)); corners = Math.max(3072, corners, Math.ceil(ni * 1.5)); const g = new THREE.BufferGeometry(), a = (T, size, per) => { const q = new THREE.BufferAttribute(new T(size * per), per); q.setUsage(THREE.DynamicDrawUsage); return q; };
    g.setAttribute('position', a(Float32Array, points, 3)); g.setAttribute('normal', a(Float32Array, points, 3)); g.setAttribute('uv', a(Float32Array, points, 2)); g.setIndex(a(Uint32Array, corners, 1)); mesh.geometry.dispose(); mesh.geometry = g; };
  room(1, 1);
  const send = (q, from) => { q.array.set(from); q.clearUpdateRanges(); q.addUpdateRange(0, from.length); q.needsUpdate = true; };
  return { mesh, set({ positions, normals, uvs, indices }) { room(positions.length / 3, indices.length); const g = mesh.geometry; send(g.attributes.position, positions); send(g.attributes.normal, normals); send(g.attributes.uv, uvs); send(g.index, indices); g.setDrawRange(0, indices.length); } };
}
function lifted({ positions, normals }, sheets) { if (!sheets) return positions; const o = new Float32Array(positions.length), by = sheets * STEP; for (let i = 0; i < o.length; i++) o[i] = positions[i] + normals[i] * by; return o; }
const boxOf = (parts) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const p of parts) for (let i = 0; i < p.positions.length; i++) { const k = i % 3, v = p.positions[i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } return { lo, hi }; };
const touch = (a, b) => [0, 1, 2].every((k) => a.lo[k] <= b.hi[k] + 0.004 && b.lo[k] <= a.hi[k] + 0.004), levelsOf = (parts) => parts.reduce((n, p) => Math.max(n, (p.level || 0) + 1), 0);

/** The nearest triangle of these parts that a look meets: { far, part, w: how much of each corner, i }. */
function meets(parts, eye, dir, most = Infinity) {
  let best = null, far = most;
  for (const part of parts) { const { positions: P, indices: I } = part;
    for (let i = 0; i < I.length; i += 3) {
      const a = 3 * I[i], b = 3 * I[i + 1], c = 3 * I[i + 2], ex = P[b] - P[a], ey = P[b + 1] - P[a + 1], ez = P[b + 2] - P[a + 2], fx = P[c] - P[a], fy = P[c + 1] - P[a + 1], fz = P[c + 2] - P[a + 2], px = dir[1] * fz - dir[2] * fy, py = dir[2] * fx - dir[0] * fz, pz = dir[0] * fy - dir[1] * fx, det = ex * px + ey * py + ez * pz; if (!(det > 1e-14)) continue;
      const tx = eye[0] - P[a], ty = eye[1] - P[a + 1], tz = eye[2] - P[a + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue; const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, v = (dir[0] * qx + dir[1] * qy + dir[2] * qz) / det; if (v < 0 || u + v > 1) continue;
      const s = (fx * qx + fy * qy + fz * qz) / det; if (s > 0 && s < far) { far = s; best = { far: s, part, i, w: [1 - u - v, u, v] }; }
    } } return best;
}
const uvAt = ({ part: { uvs, indices }, i, w }) => [0, 1].map((k) => w[0] * uvs[2 * indices[i] + k] + w[1] * uvs[2 * indices[i + 1] + k] + w[2] * uvs[2 * indices[i + 2] + k]);

export function createLaid({ renderer, shown = () => {}, body = null }) {
  const group = new THREE.Group(), all = new Map(), pool = [], pictures = new WeakMap(), textures = new Set(); let hand = null, instead = null, brush = null;
  const textureFor = (q) => { let t = pictures.get(q); if (!t) { t = textureOf(q); pictures.set(q, t); textures.add(t); renderer.initTexture(t); } return t; };
  const materialFor = (part, from) => { if (!part.picture) { const m = new FlatMaterial(look(part.finish)); m.color.set(part.colour); return m; } return new PictureMaterial(textureFor(from[part.picture]), look(part.finish)); };
  const feel = body && createFeel({ renderer, group, shown, body, front: (p, from) => { const material = materialFor(p, from); if (p.picture) flying(material); return { material, sheet: p.picture ? material.sheet : null }; }, back: (p, from) => { const sheet = p.picture ? textureFor(from[p.picture]) : null; return sheet ? { material: new PaperPictureMaterial(sheet), sheet } : { material: KEPT.paper, sheet, kept: true }; } });
  const seen = (s) => { for (const m of s.meshes) m.visible = !s.coming && s.id !== instead; };
  // ---- in the hand: a few meshes and materials of its own, used again for every place it is at ----
  function slotFor(k, kind) { let s = pool[k]; if (!s) { s = pool[k] = { ...changing(), flat: new FlatMaterial(PLAIN), picture: new PictureMaterial(CLEAR, PLAIN) }; group.add(s.mesh); shown(s.mesh, true); } if (s.kind !== kind) { s.kind = kind; s.mesh.material = s[kind]; s.mesh.userData.lit = undefined; shown(s.mesh, true); } return s; }
  function held(laid, from = null) {
    if (instead !== from) { const was = all.get(instead), now = all.get(from); instead = from; if (was) seen(was); if (now) seen(now); }
    hand = laid; const n = laid ? laid.parts.length : 0; for (let k = n; k < pool.length; k++) pool[k].mesh.visible = false; if (!laid) return;
    const box = boxOf(laid.parts), mine = all.get(from), under = [...all.values()].reduce((m, s) => (s !== mine && (!mine || s.order < mine.order) && touch(s.box, box) ? Math.max(m, s.under + s.levels) : m), 0);
    laid.parts.forEach((p, k) => { const s = slotFor(k, p.picture ? 'picture' : 'flat'), m = s[s.kind]; Object.assign(m, look(p.finish)); if (p.picture) m.sheet = textureFor(laid.pictures[p.picture]); else m.color.set(p.colour); s.set({ ...p, positions: lifted(p, under) }); s.mesh.renderOrder = ORDER + (mine ? mine.order : 1000) + (p.level || 0) / 100; s.mesh.visible = true; });
  }
  // ---- laid on ----
  const drop = (id) => { const s = all.get(id); if (s) { all.delete(id); takeOff(s); } };
  function takeOff(s) { for (const m of s.meshes) { m.removeFromParent(); shown(m, false); m.geometry.dispose(); m.material.dispose(); } }
  /** The movement is only how it comes: if it fails, it is said, and everything lies there, or is gone, at once. */
  function safely(what, torn = []) { try { what(); } catch (e) { console.error(`a graphic's movement was left out: ${(e && e.message) || e}`); feel.dispose(); for (const q of torn) q.leave(); for (const s of all.values()) if (s.coming) { s.coming = false; seen(s); } } }
  /** What a movement carries: each part as it lies, over what is under it. */
  const flies = (s) => ({ id: s.id, order: s.order, box: s.box, pictures: s.pictures, parts: s.parts.map((p, k) => ({ ...p, positions: s.meshes[k].geometry.attributes.position.array })) });
  function put(list, how = null) {
    const on = feel && (how === 'lay' || how === 'both'), off = feel && (how === 'rip' || how === 'both'), torn = [], came = []; if (on) held(null);   // (the one in the hand is gone as the real one comes)
    for (const q of list) { const had = all.get(q.id); if (feel) feel.stop(q.id); if (had && off && q.gone && had.meshes[0].visible) torn.push({ ...flies(had), leave: () => takeOff(had) }); if (!had && on && !q.gone && q.parts.length) came.push(q.id); if (torn.length && torn[torn.length - 1].id === q.id) all.delete(q.id); else drop(q.id); if (q.gone || !q.parts.length) continue; const s = { id: q.id, order: q.order, parts: q.parts, pictures: q.pictures, frame: q.frame || null, box: boxOf(q.parts), levels: levelsOf(q.parts), under: -1, meshes: [] };
      for (const p of q.parts) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.positions.slice(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.normals, 3)); g.setAttribute('uv', new THREE.BufferAttribute(p.uvs, 2)); g.setIndex(new THREE.BufferAttribute(p.indices, 1)); g.computeBoundingSphere(); g.boundingSphere.radius += 0.05;
        const m = new THREE.Mesh(g, materialFor(p, q.pictures)); m.receiveShadow = true; m.visible = q.id !== instead; group.add(m); shown(m, true); s.meshes.push(m); }
      all.set(q.id, s); }
    // each as high as those it lies over ask for; the same sum as the skin's file is written by (sticker.js stacked)
    const had = []; for (const s of [...all.values()].sort((a, b) => a.order - b.order)) { let n = 0; for (const q of had) if (touch(q.box, s.box)) n = Math.max(n, q.under + q.levels); had.push(s); s.meshes.forEach((m, k) => { m.renderOrder = ORDER + s.order + (s.parts[k].level || 0) / 100; }); if (n === s.under) continue; s.under = n;
      s.meshes.forEach((m, k) => { const a = m.geometry.attributes.position; a.array.set(lifted(s.parts[k], n)); a.needsUpdate = true; }); }
    if (torn.length) safely(() => feel.start('rip', torn), torn);
    if (came.length) { const now = came.map((id) => all.get(id)); for (const s of now) { s.coming = true; seen(s); } safely(() => feel.start('lay', now.map(flies), (id) => { const s = all.get(id); if (s) { s.coming = false; seen(s); } })); }
  }
  function idAt(eye, dir, far = Infinity) { let best = null, d = far; for (const s of all.values()) { if (s.id === instead) continue; const h = meets(s.parts, eye, dir, d); if (h) { d = h.far; best = s.id; } } return best; }
  // ---- the brush's sheet ----
  function sheetOff() { if (!brush) return; brush.mesh.removeFromParent(); shown(brush.mesh, false); brush.mesh.geometry.dispose(); brush.mesh.material.dispose(); brush = null; }
  function sheet(laid, texture, finish = null) { sheetOff(); const p = laid.parts[0]; if (!p) return; const c = changing(), top = [...all.values()].reduce((n, s) => (touch(s.box, boxOf(laid.parts)) ? Math.max(n, s.under + s.levels) : n), 0); c.mesh.material = new PictureMaterial(texture, look(finish)); c.set({ ...p, positions: lifted(p, top) }); c.mesh.renderOrder = ORDER + 999; c.mesh.visible = true; group.add(c.mesh); shown(c.mesh, true); brush = { mesh: c.mesh, parts: laid.parts }; }
  const onSheet = (eye, dir) => { const h = brush && meets(brush.parts, eye, dir); return h ? uvAt(h) : null; };
  return { group, held, put, idAt, of: (id) => all.get(id) || null, inHand: () => hand, sheet, sheetOff, onSheet, count: () => ({ stickers: all.size, meshes: [...all.values()].reduce((n, s) => n + s.meshes.length, 0) }),
    pairs: () => { const g = changing().mesh.geometry; return Object.values(KEPT).map((m) => [g, m]); }, step: (dt) => { if (feel && feel.moving()) safely(() => feel.step(dt)); }, settle: () => { if (feel) feel.end(); }, moving: () => (feel ? feel.moving() : 0), hide(yes) { group.visible = !yes; },
    dispose() { if (feel) feel.dispose(); held(null); sheetOff(); for (const id of [...all.keys()]) drop(id); for (const s of pool) { s.mesh.removeFromParent(); shown(s.mesh, false); s.mesh.geometry.dispose(); s.flat.dispose(); s.picture.dispose(); } for (const t of textures) t.dispose(); group.removeFromParent(); } };
}

const NAME = /^T180_STICKER_([a-z]+)_\d+$/i;
export function stickersOf(car, { texture }) {
  return car.groups.map((g) => {
    const m = car.materials[g.material], kind = NAME.exec(m.name), how = look(kind ? kind[1].toLowerCase() : ''), s = m.samplers.find((q) => q.name === 'txDiffuse'), clear = m.alphaBlend === 1, geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(g.positions, 3)); geometry.setAttribute('normal', new THREE.BufferAttribute(g.normals, 3)); geometry.setAttribute('uv', new THREE.BufferAttribute(g.uvs, 2)); geometry.setIndex(new THREE.BufferAttribute(g.indices, 1)); geometry.computeBoundingSphere();
    const map = s && texture(s.texture), material = new THREE.MeshPhysicalMaterial({ ...how, map: map || null, transparent: clear, depthWrite: !clear, alphaTest: clear ? FAINT : 0 }); return { geometry, material, order: clear ? ORDER + 1 : ORDER };
  });
}

/**
 * The graphics of the skin a parked car wears, hung on it: hang(slot, set) each time it is dressed; set.marks is stickersOf's answer. One draw for all that share a finish and a picture.
 *   ready(meshes) -> Promise   their shaders made, before they are shown      on(mesh, yes)   the world's light and its mirrors are told of them
 *   ride(slot) -> a group in the car's own metres that leans with its body, or null: then they stand on the car as it stands      step(slots)   once a frame: a car that is not drawn whole shows none
 *   whole(slot) -> Promise   the graphics it was last given can be shown, or it was given others since
 */
export function createHang({ ready = async () => {}, on = () => {}, ride = () => null }) {
  const off = (sl) => { const h = sl.marks; if (!h) return; sl.marks = null; h.told(); h.group.removeFromParent(); for (const m of h.meshes) on(sl, m, false); };
  function hang(sl, set) {
    const h = sl.marks; if (h && h.set === set && h.placed === sl.placed) return; off(sl); if (!set || !set.marks || !set.marks.length || !sl.placed) return;
    const group = new THREE.Group(), meshes = set.marks.map((q) => { const m = new THREE.Mesh(q.geometry, q.material); m.renderOrder = q.order; m.receiveShadow = true; return m; }), mine = sl.marks = { set, placed: sl.placed, group, meshes, rides: null }; mine.whole = new Promise((r) => { mine.told = r; }); group.visible = false; for (const m of meshes) on(sl, m, true);
    ready(sl, meshes).catch(() => {}).then(() => { if (sl.marks !== mine) return; group.add(...meshes); mine.ready = true; mine.told(); });
  }
  function step(slots) {
    for (const sl of slots) { const h = sl.marks; if (!h || !h.ready) continue; const to = ride(sl) || sl.turn; if (h.rides !== to) { h.rides = to; to.add(h.group); if (to === sl.turn) { h.group.position.copy(h.placed.position); h.group.quaternion.copy(h.placed.quaternion); h.group.scale.copy(h.placed.scale); } else { h.group.position.set(0, 0, 0); h.group.quaternion.identity(); h.group.scale.set(1, 1, 1); } }
      const first = h.placed.children[0]; h.group.visible = h.placed === sl.placed && h.placed.visible && !!first && first.layers.isEnabled(0); }
  }
  return { hang, off, step, whole: (sl) => (sl.marks ? sl.marks.whole : Promise.resolve()) };
}
