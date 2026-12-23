// app/home/world/kit/green.js: A PLANT WHOSE LEAVES ARE ALL IN ONE SHAPE (a tuft, a palm's crown, a bush), stood many times, thinned by the one rule of thin.js.
// There is no far version and no switch: every triangle of the shape is a leaf of its own, in shuffled order, and with the distance fewer of them are drawn and
// those left grow, each about its own middle. Each plant goes by its own distance, so two in one tile do not change together.
//
//   leafed(geometry, { seed, wood })   a copy with every triangle on its own, shuffled; aLeafAt: a leaf's middle in the plant's frame, and its rank. Made once a
//                                  geometry. wood: how many of its first triangles are not leaves (a trunk): they stay first, whole, at their own size
//   plantsOf(n, live)              the plants' own matrices once more, for the shader: { data, on(geometry), put(i, elements, from) }. live: they change
//   seatOfLeaf()                   TSL: a leaf's middle in the mesh's own frame, and its rank: what thin.js's thinned() asks for
//   thinLeaves(full)               TSL, a material's positionNode for such a plant
//   thinLeavesTo(reach, full)      the same for a plant that ends at `reach` metres: there it has drawn into the ground
//   leavesAt(geometry, d, full)    how many of its triangles to draw when the nearest plant stands d metres off
//   manyLeafed(geometry, material, matrices, { name, full })   an InstancedMesh of the plant at each matrix. The material must carry thinLeaves(full).
//                                  For each camera that draws it, it draws only as many triangles as its nearest plant has leaves left, and is whole again after:
//                                  a shadow's own copy (shadow.js) therefore always has every leaf
// A pipeline takes eight vertex buffers at most, so a leafed shape keeps all it has to say of a vertex in one, and the plants' matrices are one more.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { FULL, LEAST, countAt, thinned } from './thin.js';
export { FULL };

const { Fn, attribute, vec4, select, smoothstep, length, positionLocal, modelWorldMatrix, cameraPosition } = TSL, made = new WeakMap(), COLUMNS = ['aPlantX', 'aPlantY', 'aPlantZ', 'aPlantAt'];
const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function leafed(src, { seed = 7, wood = 0 } = {}) {
  if (made.has(src)) return made.get(src);
  const pos = src.attributes.position, ix = src.index, n = Math.floor((ix ? ix.count : pos.count) / 3), leaves = n - wood; if (!n) throw new Error('kit: a plant with no triangle in it');
  if (!(wood >= 0 && leaves > 0)) throw new Error(`kit: a plant of ${n} triangles cannot have ${wood} of wood`);
  const order = Array.from({ length: n }, (_, i) => i), R = rng(seed); for (let i = n - 1; i > wood; i--) { const j = wood + Math.floor(R() * (i - wood + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
  const at = (t, k) => (ix ? ix.getX(t * 3 + k) : t * 3 + k), names = Object.keys(src.attributes).filter((k) => k !== 'aLeafAt'), offs = {}; let stride = 0; for (const k of names) { offs[k] = stride; stride += src.attributes[k].itemSize; }
  const f = new Float32Array(n * 3 * (stride + 4)), data = new THREE.InterleavedBuffer(f, stride + 4), g = new THREE.BufferGeometry(); let reach = 0;
  order.forEach((t, i) => { const v = [0, 1, 2].map((k) => at(t, k)), c = [0, 1, 2].map((q) => (pos.getComponent(v[0], q) + pos.getComponent(v[1], q) + pos.getComponent(v[2], q)) / 3);
    for (let k = 0; k < 3; k++) { const o = (i * 3 + k) * (stride + 4); for (const name of names) { const a = src.attributes[name]; for (let q = 0; q < a.itemSize; q++) f[o + offs[name] + q] = a.getComponent(v[k], q); }
      f.set([c[0], c[1], c[2], i < wood ? -1 : (i - wood + 0.5) / leaves], o + stride); if (i >= wood) reach = Math.max(reach, Math.hypot(pos.getX(v[k]) - c[0], pos.getY(v[k]) - c[1], pos.getZ(v[k]) - c[2])); } });
  for (const name of names) g.setAttribute(name, new THREE.InterleavedBufferAttribute(data, src.attributes[name].itemSize, offs[name])); g.setAttribute('aLeafAt', new THREE.InterleavedBufferAttribute(data, 4, stride));
  g.computeBoundingBox(); g.computeBoundingSphere(); g.userData.leaves = leaves; g.userData.wood = wood; g.userData.reach = reach;
  made.set(src, g); return g;
}

export function plantsOf(n, live = false) {
  const data = new THREE.InstancedInterleavedBuffer(new Float32Array(n * 12), 12, 1); if (live) data.setUsage(THREE.DynamicDrawUsage);
  return { data, on: (g) => { COLUMNS.forEach((k, c) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(data, 3, c * 3))); return g; },
    put: (i, e, from = 0) => { for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) data.array[i * 12 + c * 3 + r] = e[from + c * 4 + r]; } };
}

export const seatOfLeaf = () => { const a = attribute('aLeafAt', 'vec4'); return vec4(attribute('aPlantX', 'vec3').mul(a.x).add(attribute('aPlantY', 'vec3').mul(a.y)).add(attribute('aPlantZ', 'vec3').mul(a.z)).add(attribute('aPlantAt', 'vec3')), a.w); };
export const thinLeaves = (full = FULL) => select(attribute('aLeafAt', 'vec4').w.lessThan(0), positionLocal, thinned(seatOfLeaf(), full));
// the same for a plant that is not drawn at all past `reach` metres (its owner puts it away there): over the last seventh of the reach every piece of it draws
// into its own middle, so none comes or goes in one frame. This is the end of a plant's reach, not the rule: how many leaves and how large is thin.js's alone
export const thinLeavesTo = (reach, full = FULL) => Fn(() => { const s = seatOfLeaf().toVar(), k = smoothstep(reach, reach * 0.86, length(modelWorldMatrix.mul(vec4(s.xyz, 1)).xyz.sub(cameraPosition)));
  return s.xyz.add(select(s.w.lessThan(0), positionLocal, thinned(s, full)).sub(s.xyz).mul(k)); })();
export const leavesAt = (g, d, full = FULL) => g.userData.wood + countAt(g.userData.leaves, d, full);

const C = new THREE.Vector3(), E = new THREE.Vector3(), M = new THREE.Matrix4();
export function manyLeafed(shape, material, matrices, { name = 'leafed', full = FULL } = {}) {
  if (!shape.userData.leaves || !shape.attributes.aLeafAt) throw new Error('kit: manyLeafed() needs a geometry from leafed()');
  const g = new THREE.BufferGeometry(), plants = plantsOf(matrices.length); for (const [k, a] of Object.entries(shape.attributes)) g.setAttribute(k, a);
  g.boundingBox = shape.boundingBox; g.boundingSphere = shape.boundingSphere; Object.assign(g.userData, shape.userData); plants.on(g);
  const im = new THREE.InstancedMesh(g, material, matrices.length); im.name = name; let grown = 0;
  matrices.forEach((m, i) => { im.setMatrixAt(i, m); plants.put(i, m.elements); grown = Math.max(grown, M.copy(m).getMaxScaleOnAxis()); });
  im.computeBoundingBox(); im.computeBoundingSphere(); const ball = im.boundingSphere, near = ball.radius; ball.radius += shape.userData.reach * grown * (1 / Math.sqrt(LEAST) - 1);   // as far as a grown leaf reaches
  im.onBeforeRender = (_r, _s, camera) => { C.copy(ball.center).applyMatrix4(im.matrixWorld); g.setDrawRange(0, 3 * leavesAt(g, E.setFromMatrixPosition(camera.matrixWorld).distanceTo(C) - near * im.matrixWorld.getMaxScaleOnAxis(), full)); };
  im.onAfterRender = () => g.setDrawRange(0, Infinity);
  im.userData.leafed = g; return im;
}
