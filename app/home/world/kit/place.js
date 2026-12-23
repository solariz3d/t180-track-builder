// app/home/world/kit/place.js: SHAPES FROM BLENDER, NEAR AND FAR. A .glb holds shapes only; each part's material name says which surface it wears.
//
//   readShapes(buffer)  -> { <node name>: part }, part: { name, prims: [{ geometry, surface }], tris, box }. A node "x_far" is the cheap version of "x"
//   geo(geometry, { box, base })   makes a geometry made in code fit the surfaces: uv in metres (box: laid on from six sides), color masks
//   partOf(name, [{ geometry, surface }])   a part made in code
//   makeOne(part, dress)            a plain group of meshes, dress(surface name) giving each its material
//   makeFar(near, far, metres)      one piece with two versions, the far one drawn past `metres`
//   makeMany(part, farPart, places, { dress, dressFar, at, tile, thin })   the same piece many times: split into square tiles, each culled by its own bounds and
//                                   each with its own near and far version. places: [{ x, y, z, yaw, scale }] or Matrix4s. thin: its leaves thin instead (below)
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from '../../../vendor/three/addons/loaders/GLTFLoader.js';
import { leafed, manyLeafed, joined, listLeafed } from './green.js';

// The hub's compile sees only what is shown, so a far version hidden at the open would build its pipeline in the frame that first needs it: a stutter.
// For its first SHOWN looks (the compile, its rehearsal, the first frames, all behind the intro) a piece shows both versions; after that, one.
const SHOWN = 4;
export class Lod extends THREE.LOD {
  constructor() { super(); this.looks = 0; }
  update(camera) { if (this.looks < SHOWN) { this.looks++; for (const l of this.levels) l.object.visible = true; return; } super.update(camera); }
}

const triCount = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
export function partOf(name, prims) {
  if (!prims.length) throw new Error(`kit: ${name} has no shape in it`);
  const box = new THREE.Box3(); let tris = 0;
  for (const p of prims) { if (!p.geometry.attributes.uv || !p.geometry.attributes.color) geo(p.geometry); p.geometry.computeBoundingBox(); p.geometry.computeBoundingSphere(); box.union(p.geometry.boundingBox); tris += triCount(p.geometry); }
  return { name, prims, tris: Math.round(tris), box };
}

export function geo(g, { box = false } = {}) {
  const p = g.attributes.position; if (!p) throw new Error('kit: a geometry with no position');
  if (!g.attributes.normal) g.computeVertexNormals();
  if (box || !g.attributes.uv) { const n = g.attributes.normal, u = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (ay >= ax && ay >= az) { u[i * 2] = x; u[i * 2 + 1] = -z; } else if (ax >= az) { u[i * 2] = -z * Math.sign(n.getX(i)); u[i * 2 + 1] = y; } else { u[i * 2] = x * Math.sign(n.getZ(i)); u[i * 2 + 1] = y; } }
    g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); }
  if (!g.attributes.color || g.attributes.color.itemSize !== 4) { const old = g.attributes.color, c = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) c.set(old ? [old.getX(i), old.getY(i), old.getZ(i), 1] : [1, 0, 0, 1], i * 4);
    g.setAttribute('color', new THREE.BufferAttribute(c, 4)); }
  return g;
}

// packed or woven attributes laid out plainly, as the merge below wants them
function plain(src) { const g = new THREE.BufferGeometry(); if (src.index) g.setIndex(src.index.clone());
  for (const [k, a] of Object.entries(src.attributes)) { if (k === 'color' && !a.isInterleavedBufferAttribute) { g.setAttribute(k, a.clone()); continue; } const n = a.itemSize, f = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) f[i * n + c] = a.getComponent(i, c); g.setAttribute(k, new THREE.BufferAttribute(f, n)); }
  return g; }

export async function readShapes(buffer, label = 'a .glb') {
  const gltf = await new GLTFLoader().parseAsync(buffer, ''), out = {}; gltf.scene.updateMatrixWorld(true);
  for (const node of gltf.scene.children) { const by = new Map();
    node.traverse((o) => { if (!o.isMesh) return; const g = plain(o.geometry).applyMatrix4(o.matrixWorld), s = o.material.name.split('.')[0]; if (o.material.map) throw new Error(`kit: ${label} carries a picture; pictures are files of their own`);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
      const u = g.attributes.uv; if (u) for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i));   // the file counts v downward; metres count up
      geo(g); if (!by.has(s)) by.set(s, []); by.get(s).push(g); });
    if (by.size) out[node.name] = partOf(node.name, [...by].map(([surface, gs]) => { const geometry = gs.length > 1 ? mergeGeometries(gs) : gs[0]; if (!geometry) throw new Error(`kit: ${label}: ${node.name}'s ${surface} parts do not merge`); return { geometry, surface }; })); }
  if (!Object.keys(out).length) throw new Error(`kit: ${label} holds no shapes`);
  return out;
}

export function makeOne(part, dress) {
  const g = new THREE.Group(); g.name = part.name;
  for (const p of part.prims) { const m = new THREE.Mesh(p.geometry, dress(p.surface)); m.name = `${part.name}-${p.surface}`; g.add(m); }
  return g;
}
export function makeFar(near, far, metres) {
  if (!(metres > 0)) throw new Error(`kit: the far version needs a distance above 0 (${metres})`);
  const l = new Lod(); l.name = near.name; l.addLevel(near, 0); l.addLevel(far, metres, 0.05); return l;
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), V = new THREE.Vector3();
const matrixOf = (p) => { if (p.isMatrix4) return p.clone(); const { x, y = 0, z, yaw = 0, scale = 1 } = p; if (![x, y, z, yaw, scale].every(Number.isFinite)) throw new Error('kit: a place needs a finite x, y, z, yaw and scale');
  return new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromAxisAngle(UP, yaw), S.setScalar(scale)); };
// thin: { on(surface) -> is this part of the plant its leaves, dress(surface) -> their material (it carries green.js's thinLeaves), full }. A part's leaves then have no
// far version: they thin with the distance (green.js). What is not leaf (a trunk) keeps its near and far as before
export function makeMany(part, farPart, places, { dress, dressFar = dress, at = 120, tile = 160, thin = null }) {
  const root = new THREE.Group(), tiles = new Map(), isLeaf = (p) => !!thin && thin.on(p.surface), wood = (pt) => ({ name: pt.name, prims: pt.prims.filter((p) => !isLeaf(p)) }); root.name = `${part.name}-many`;
  places.forEach((p) => { const m = matrixOf(p), k = `${Math.floor(m.elements[12] / tile)},${Math.floor(m.elements[14] / tile)}`; if (!tiles.has(k)) tiles.set(k, []); tiles.get(k).push(m); });
  for (const list of tiles.values()) { const c = new THREE.Vector3(); for (const m of list) c.add(V.setFromMatrixPosition(m)); c.divideScalar(list.length);
    const own = list.map((m) => M.copy(m).premultiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)).clone());
    const make = (pt, dr) => { const g = new THREE.Group(); g.name = pt.name;
      for (const p of pt.prims) { const im = new THREE.InstancedMesh(p.geometry, dr(p.surface), list.length); im.name = `${pt.name}-${p.surface}`;
        own.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); im.computeBoundingBox(); g.add(im); }
      return g; };
    if (!thin) { const near = make(part, dress), one = farPart ? makeFar(near, make(farPart, dressFar), at) : near; one.position.copy(c); root.add(one); continue; }
    const one = new THREE.Group(), stiff = wood(part), stiffFar = farPart ? wood(farPart) : null; one.name = part.name;
    if (stiff.prims.length) { const near = make(stiff, dress); one.add(stiffFar && stiffFar.prims.length ? makeFar(near, make(stiffFar, dressFar), at) : near); }
    for (const p of part.prims.filter(isLeaf)) one.add(manyLeafed(leafed(p.geometry), thin.dress(p.surface), own, { name: `${part.name}-${p.surface}`, full: thin.full }));
    one.position.copy(c); root.add(one); }
  return root;
}

// a plant that repeats, as ONE LIST (green.js): one shape, one material, every spot it stands. skins: [{ of: [surface names], colour(surface) -> [r, g, b] }], the skins of its one
// material in order; tile: the squares its copies were numbered in when they were drawn by tiles, so each keeps the shade it had
export function makeList(part, places, { material, skins, isLeaf, tile = 160, full }) {
  const tiles = new Map(), all = places.map(matrixOf); for (const m of all) { const k = `${Math.floor(m.elements[12] / tile)},${Math.floor(m.elements[14] / tile)}`; if (!tiles.has(k)) tiles.set(k, []); tiles.get(k).push(m); }
  const matrices = [...tiles.values()].flat(), tones = [...tiles.values()].flatMap((l) => l.map((_, i) => i)), c = new THREE.Vector3(); for (const m of matrices) c.add(V.setFromMatrixPosition(m)); c.divideScalar(matrices.length);
  const shape = joined(part.prims.map((p) => { const k = skins.findIndex((s) => s.of.includes(p.surface)); if (k < 0) throw new Error(`kit: no skin for ${p.surface}`); return { geometry: p.geometry, leaf: isLeaf(p.surface), skin: [...skins[k].colour(p.surface), k] }; }));
  const im = listLeafed(shape, material, matrices.map((m) => m.clone().premultiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z))), tones, { name: `${part.name}-list`, full }); im.position.copy(c); return im;
}
