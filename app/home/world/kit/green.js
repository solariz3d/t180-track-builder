// app/home/world/kit/green.js: A PLANT WHOSE LEAVES ARE ALL IN ONE SHAPE (a tuft, a palm's crown, a bush), stood many times, thinned by the one rule of thin.js.
// There is no far version and no switch: every triangle of the shape is a leaf of its own, in shuffled order, and with the distance fewer of them are drawn and
// those left grow, each about its own middle. Each plant goes by its own distance, so two in one tile do not change together.
//
// THE PLANT KEEPS ITS OUTLINE. The rule grows the leaves that are left until they cover as much as all of them did. A bush is a few dozen broad cuttings that
// lie over one another, and grown where they stand they would reach far out past it: the bush would swell as it thins. So a leaf that has grown is also drawn
// in toward the middle of its plant, by as much of the way as it has grown past its own size. How many leaves, and how large, stays thin.js's alone.
//
//   leafed(geometry, { seed, wood })   a copy with every triangle on its own, shuffled; aLeafAt: a leaf's middle in the plant's frame, and its rank; aLeafIn: from
//                                  there to the middle of all the leaves, and the leaf's reach over the plant's. Made once a geometry. wood: how many of its
//                                  first triangles are not leaves (a trunk): they stay first, whole, at their own size. Unsaid, it is the
//                                  geometry's userData.wood, so a shape made in code can say it where it is made. What follows the trunk in the same
//                                  shape (limbs, the stubs on a palm) thins as the leaves do: wood that only a near tree shows is never swapped away
//   plantsOf(n)                    the plants' own matrices once more, for the shader: { data, on(geometry), put(i, elements, from) }. After a put to
//                                  plants already drawn: data.needsUpdate = true, or the card keeps the old ones
//   seatOfLeaf()                   TSL: a leaf's middle in the mesh's own frame, and its rank: what thin.js's thinned() asks for
//   thinLeaves(full)               TSL, a material's positionNode for such a plant
//   thinLeavesTo(reach, full)      the same for a plant that ends at `reach` metres: there it has drawn into the ground
//   leavesAt(geometry, d, full)    how many of its triangles to draw when the nearest plant stands d metres off
//   manyLeafed(geometry, material, matrices, { name, full })   an InstancedMesh of the plant at each matrix. The material must carry thinLeaves(full).
//                                  For each camera that draws it, it draws only as many triangles as its nearest plant has leaves left, and is whole again after:
//                                  a shadow's own copy (shadow.js) therefore always has every leaf
// A pipeline takes eight vertex buffers and sixteen attributes at most. A leafed shape keeps all it has to say of a vertex in one buffer, and the plants'
// matrices are one more, three attributes wide.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { FULL, LEAST, countAt, thinned } from './thin.js';
export { FULL };

const { Fn, attribute, vec3, vec4, select, smoothstep, length, positionLocal, normalLocal, transformNormal, referenceAttribute, modelWorldMatrix, cameraPosition } = TSL, made = new WeakMap(), COLUMNS = ['aPlantX', 'aPlantY', 'aPlantZ'], MORE = 8;
const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function leafed(src, { seed = 7, wood = src.userData.wood || 0 } = {}) {
  if (made.has(src)) return made.get(src);
  const pos = src.attributes.position, ix = src.index, n = Math.floor((ix ? ix.count : pos.count) / 3), leaves = n - wood; if (!n) throw new Error('kit: a plant with no triangle in it');
  if (!(wood >= 0 && leaves > 0)) throw new Error(`kit: a plant of ${n} triangles cannot have ${wood} of wood`);
  const order = Array.from({ length: n }, (_, i) => i), R = rng(seed); for (let i = n - 1; i > wood; i--) { const j = wood + Math.floor(R() * (i - wood + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
  const at = (t, k) => (ix ? ix.getX(t * 3 + k) : t * 3 + k), names = Object.keys(src.attributes).filter((k) => k !== 'aLeafAt' && k !== 'aLeafIn'), offs = {}; let stride = 0; for (const k of names) { offs[k] = stride; stride += src.attributes[k].itemSize; }
  const point = (v) => [pos.getX(v), pos.getY(v), pos.getZ(v)], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // each triangle: its corners, its middle, how far it reaches from there
  const tris = order.map((t) => { const p = [0, 1, 2].map((k) => point(at(t, k))), c = [0, 1, 2].map((q) => (p[0][q] + p[1][q] + p[2][q]) / 3); return { v: [0, 1, 2].map((k) => at(t, k)), c, h: Math.max(...p.map((q) => far(q, c))) }; });
  // the middle of all the leaves, and how far the plant reaches from it
  const mid = [0, 1, 2].map((q) => tris.slice(wood).reduce((s, t) => s + t.c[q], 0) / leaves), reach = Math.max(...tris.slice(wood).map((t) => t.h)), round = Math.max(...tris.slice(wood).map((t) => far(t.c, mid) + t.h), 1e-6);
  const f = new Float32Array(n * 3 * (stride + MORE)), data = new THREE.InterleavedBuffer(f, stride + MORE), g = new THREE.BufferGeometry();
  tris.forEach((t, i) => { const leaf = i >= wood; for (let k = 0; k < 3; k++) { const o = (i * 3 + k) * (stride + MORE); for (const name of names) { const a = src.attributes[name]; for (let q = 0; q < a.itemSize; q++) f[o + offs[name] + q] = a.getComponent(t.v[k], q); }
    f.set([t.c[0], t.c[1], t.c[2], leaf ? (i - wood + 0.5) / leaves : -1], o + stride); if (leaf) f.set([mid[0] - t.c[0], mid[1] - t.c[1], mid[2] - t.c[2], t.h / round], o + stride + 4); } });
  for (const name of names) g.setAttribute(name, new THREE.InterleavedBufferAttribute(data, src.attributes[name].itemSize, offs[name]));
  g.setAttribute('aLeafAt', new THREE.InterleavedBufferAttribute(data, 4, stride)); g.setAttribute('aLeafIn', new THREE.InterleavedBufferAttribute(data, 4, stride + 4));
  g.computeBoundingBox(); g.computeBoundingSphere(); Object.assign(g.userData, { leaves, wood, reach, middle: mid, round });
  made.set(src, g); return g;
}

// a matrix's three axes, each with its share of where the plant stands in w: twelve numbers a plant, one buffer
export function plantsOf(n) {
  const data = new THREE.InstancedInterleavedBuffer(new Float32Array(n * 12), 12, 1);
  return { data, on: (g) => { COLUMNS.forEach((k, c) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(data, 4, c * 4))); return g; },
    put: (i, e, from = 0) => { for (let c = 0; c < 3; c++) { for (let r = 0; r < 3; r++) data.array[i * 12 + c * 4 + r] = e[from + c * 4 + r]; data.array[i * 12 + c * 4 + 3] = e[from + 12 + c]; } } };
}

const axis = (k) => attribute(k, 'vec4'), turned = (v) => axis('aPlantX').xyz.mul(v.x).add(axis('aPlantY').xyz.mul(v.y)).add(axis('aPlantZ').xyz.mul(v.z));   // a direction of the plant's own, in the mesh's frame
export const seatOfLeaf = () => { const a = attribute('aLeafAt', 'vec4'); return vec4(turned(a.xyz).add(vec3(axis('aPlantX').w, axis('aPlantY').w, axis('aPlantZ').w)), a.w); };
// s: the leaf's seat. Wood is left where it is; a leaf is thinned by the rule and, by as much as that grew it, drawn in toward the plant's middle
const placed = (s, full) => { const q = attribute('aLeafIn', 'vec4'), p = thinned(s, full).toVar(), grew = length(p.sub(s.xyz)).div(length(positionLocal.sub(s.xyz)).max(1e-6));
  return select(s.w.lessThan(0), positionLocal, p.add(turned(q.xyz).mul(q.w.mul(grew.sub(1)).clamp(0, 1)))); };
export const thinLeaves = (full = FULL) => Fn(() => placed(seatOfLeaf().toVar(), full))();
// the same for a plant that is not drawn at all past `reach` metres (its owner puts it away there): over the last seventh of the reach every piece of it draws
// into its own middle, so none comes or goes in one frame. This is the end of a plant's reach, not the rule
export const thinLeavesTo = (reach, full = FULL) => Fn(() => { const s = seatOfLeaf().toVar(), k = smoothstep(reach, reach * 0.86, length(modelWorldMatrix.mul(vec4(s.xyz, 1)).xyz.sub(cameraPosition)));
  return s.xyz.add(placed(s, full).sub(s.xyz).mul(k)); })();
export const leavesAt = (g, d, full = FULL) => g.userData.wood + countAt(g.userData.leaves, d, full);

// ONE SHADER FOR EVERY GROUP. three counts the names of a shape's attributes, not its buffers, and a leafed shape has more than the seven it allows: it then writes
// the count of each mesh's matrices into a shader of that mesh's own, built and compiled one by one. So for a leafed mesh the matrices are taken here, as three
// itself takes them for a shape with fewer names: each mesh's own list, read as an attribute. Anything else that wears the material is left to three
const shares = new WeakSet();
function shared(material) {
  if (shares.has(material)) return; shares.add(material); const rest = material.setupPosition;
  material.setupPosition = (builder) => { const { object, geometry } = builder; if (!object.isInstancedMesh || !object.userData.leafed || Object.keys(geometry.attributes).length + 4 > 16) return rest.call(material, builder);
    const at = referenceAttribute('instanceMatrix', 'mat4'); positionLocal.assign(at.mul(positionLocal).xyz); if (geometry.attributes.normal) normalLocal.assign(transformNormal(normalLocal, at)); return rest.call(material, { object: {}, geometry }); };
}

const C = new THREE.Vector3(), E = new THREE.Vector3(), M = new THREE.Matrix4();
export function manyLeafed(shape, material, matrices, { name = 'leafed', full = FULL } = {}) {
  if (!shape.userData.leaves || !shape.attributes.aLeafAt) throw new Error('kit: manyLeafed() needs a geometry from leafed()');
  const g = new THREE.BufferGeometry(), plants = plantsOf(matrices.length); for (const [k, a] of Object.entries(shape.attributes)) g.setAttribute(k, a);
  g.boundingBox = shape.boundingBox; g.boundingSphere = shape.boundingSphere; Object.assign(g.userData, shape.userData); plants.on(g);
  const im = new THREE.InstancedMesh(g, material, matrices.length); im.name = name; let grown = 0, worn = material; shared(worn);
  Object.defineProperty(im, 'material', { get: () => worn, set: (m) => { worn = m; if (m) shared(m); }, enumerable: true, configurable: true });   // a place may dress its plants after they are made: that material shares too
  matrices.forEach((m, i) => { im.setMatrixAt(i, m); plants.put(i, m.elements); grown = Math.max(grown, M.copy(m).getMaxScaleOnAxis()); });
  im.computeBoundingBox(); im.computeBoundingSphere(); const ball = im.boundingSphere, near = ball.radius; ball.radius += shape.userData.reach * grown * (1 / Math.sqrt(LEAST) - 1);   // as far as a grown leaf could reach
  im.onBeforeRender = (_r, _s, camera) => { C.copy(ball.center).applyMatrix4(im.matrixWorld); g.setDrawRange(0, 3 * leavesAt(g, E.setFromMatrixPosition(camera.matrixWorld).distanceTo(C) - near * im.matrixWorld.getMaxScaleOnAxis(), full)); };
  im.onAfterRender = () => g.setDrawRange(0, Infinity);
  im.userData.leafed = g; return im;
}
