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
//   await leafedSoon(geometry, rest, opts)   the same shape, made with rest() between two handfuls of leaves: ask for it first, and leafed() has it at once
//   plantsOf(n)                    the plants' own matrices once more, for the shader: { data, on(geometry), put(i, elements, from) }. After a put to
//                                  plants already drawn: data.needsUpdate = true, or the card keeps the old ones
//   seatOfLeaf()                   TSL: a leaf's middle in the mesh's own frame, and its rank: what thin.js's thinned() asks for
//   thinLeaves(full)               TSL, a material's positionNode for such a plant
//   blownLeaves(tall, { full, far })   the same, moved by the wind (wind.js): tall, metres, how high the shape stands at size 1. The mesh may be moved, not turned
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
import { rowsOf, bound } from './reads.js';
import { sway, flutter } from './wind.js';
export { FULL };

const { Fn, attribute, vec3, vec4, select, smoothstep, length, positionLocal, normalLocal, transformNormal, referenceAttribute, modelWorldMatrix, cameraPosition } = TSL, made = new WeakMap(), COLUMNS = ['aPlantX', 'aPlantY', 'aPlantZ'], MORE = 8;
const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export const leafed = (src, o) => { const it = leafing(src, o); let s; while (!(s = it.next()).done); return s.value; };
export async function leafedSoon(src, rest, o) { const it = leafing(src, o); let s; while (!(s = it.next()).done) await rest(); return s.value; }
const SOME = 256;   // leaves between two stops
function* leafing(src, { seed = 7, wood = src.userData.wood || 0 } = {}) {
  if (made.has(src)) return made.get(src);
  const pos = src.attributes.position, ix = src.index, n = Math.floor((ix ? ix.count : pos.count) / 3), leaves = n - wood; if (!n) throw new Error('kit: a plant with no triangle in it');
  if (!(wood >= 0 && leaves > 0)) throw new Error(`kit: a plant of ${n} triangles cannot have ${wood} of wood`);
  const order = Array.from({ length: n }, (_, i) => i), R = rng(seed); for (let i = n - 1; i > wood; i--) { const j = wood + Math.floor(R() * (i - wood + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
  const at = (t, k) => (ix ? ix.getX(t * 3 + k) : t * 3 + k), names = Object.keys(src.attributes).filter((k) => k !== 'aLeafAt' && k !== 'aLeafIn'), offs = {}; let stride = 0; for (const k of names) { offs[k] = stride; stride += src.attributes[k].itemSize; }
  const P = rowsOf(pos), point = (v) => { const o = v * P.step + P.from; return [P.a[o], P.a[o + 1], P.a[o + 2]]; }, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), rows = names.map((k) => ({ ...rowsOf(src.attributes[k]), size: src.attributes[k].itemSize, off: offs[k] }));
  // each triangle: its corners, its middle, how far it reaches from there
  yield; const tris = []; for (const t of order) { if (tris.length % SOME === SOME - 1) yield; const p = [0, 1, 2].map((k) => point(at(t, k))), c = [0, 1, 2].map((q) => (p[0][q] + p[1][q] + p[2][q]) / 3); tris.push({ v: [0, 1, 2].map((k) => at(t, k)), c, h: Math.max(...p.map((q) => far(q, c))) }); }
  yield;
  // the middle of all the leaves, and how far the plant reaches from it
  const mid = [0, 1, 2].map((q) => tris.slice(wood).reduce((s, t) => s + t.c[q], 0) / leaves), reach = Math.max(...tris.slice(wood).map((t) => t.h)), round = Math.max(...tris.slice(wood).map((t) => far(t.c, mid) + t.h), 1e-6);
  const f = new Float32Array(n * 3 * (stride + MORE)), data = new THREE.InterleavedBuffer(f, stride + MORE), g = new THREE.BufferGeometry();
  for (const [i, t] of tris.entries()) { if (i % SOME === SOME - 1) yield; const leaf = i >= wood; for (let k = 0; k < 3; k++) { const o = (i * 3 + k) * (stride + MORE); for (const { a, step, from, size, off } of rows) { const at = t.v[k] * step + from; for (let q = 0; q < size; q++) f[o + off + q] = a[at + q]; }
    f.set([t.c[0], t.c[1], t.c[2], leaf ? (i - wood + 0.5) / leaves : -1], o + stride); if (leaf) f.set([mid[0] - t.c[0], mid[1] - t.c[1], mid[2] - t.c[2], t.h / round], o + stride + 4); } }
  yield;
  for (const name of names) g.setAttribute(name, new THREE.InterleavedBufferAttribute(data, src.attributes[name].itemSize, offs[name]));
  g.setAttribute('aLeafAt', new THREE.InterleavedBufferAttribute(data, 4, stride)); g.setAttribute('aLeafIn', new THREE.InterleavedBufferAttribute(data, 4, stride + 4));
  bound(g); Object.assign(g.userData, { leaves, wood, reach, middle: mid, round });
  made.set(src, g); return g;
}

// A WHOLE PLANT AS ONE SHAPE: its trunk and each kind of its leaves in one buffer, told apart by aSkin (xyz a colour, w which skin: surface.js's surfaces()).
// parts: [{ geometry, leaf, skin: [r, g, b, k] }]. Each kind of leaf keeps the order, the ranks and the middle leafed() gave it, so it thins exactly as it did alone;
// all of them stand in one order by rank after the trunk, so any first part of the shape is still every leaf that is due
export function joined(parts) {
  const KEEP = [['position', 3], ['normal', 3], ['uv', 2], ['color', 4], ['aLeafAt', 4], ['aLeafIn', 4]], stride = 24, all = [], counts = []; let wood = 0, reach = 0, n3 = 0;
  for (const { geometry, leaf, skin } of parts) { const g = leaf ? leafed(geometry) : geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3; if (leaf) { counts.push(g.userData.leaves); reach = Math.max(reach, g.userData.reach); } else wood += n;
    all.push({ ix: g.index ? g.index.array : null, n, skin, seat: leaf ? rowsOf(g.attributes.aLeafAt) : null, rows: KEEP.map(([k, size]) => ({ k, size, r: g.attributes[k] ? rowsOf(g.attributes[k]) : null })) }); n3 += n; }
  // each triangle: which part it is of, its number there, its rank. Trunks in the order they were given, then the leaves by rank (a sort that keeps equals as they stood)
  const of = new Uint32Array(n3), num = new Uint32Array(n3), rank = new Float64Array(n3); let w = 0; all.forEach((p, j) => { for (let t = 0; t < p.n; t++, w++) { of[w] = j; num[w] = t; rank[w] = p.seat ? p.seat.a[t * 3 * p.seat.step + p.seat.from + 3] : -1; } });
  const order = counts.length ? Array.from(rank.keys()).sort((a, b) => rank[a] - rank[b]) : null;
  const f = new Float32Array(n3 * 3 * stride), data = new THREE.InterleavedBuffer(f, stride), out = new THREE.BufferGeometry(); let o = 0;
  for (let i = 0; i < n3; i++) { const e = order ? order[i] : i, { ix, skin, rows } = all[of[e]], t = num[e] * 3; for (let c = 0; c < 3; c++, o += stride) { const v = ix ? ix[t + c] : t + c; let at = o;
    for (let m = 0; m < rows.length; m++) { const { r, size } = rows[m]; if (r) { const s = v * r.step + r.from; for (let q = 0; q < size; q++) f[at + q] = r.a[s + q]; } else if (rows[m].k === 'aLeafAt') f[at + 3] = rank[e]; at += size; }
    f[at] = skin[0]; f[at + 1] = skin[1]; f[at + 2] = skin[2]; f[at + 3] = skin[3]; } }
  let at = 0; for (const [k, size] of [...KEEP, ['aSkin', 4]]) { out.setAttribute(k, new THREE.InterleavedBufferAttribute(data, size, at)); at += size; }
  bound(out); Object.assign(out.userData, { counts, wood, reach, leaves: counts.reduce((a, b) => a + b, 0) }); return out;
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
export const blownLeaves = (tall, { full = FULL, far = Infinity } = {}) => Fn(() => { const s = seatOfLeaf().toVar(), at = placed(s, full).toVar(), foot = modelWorldMatrix.mul(vec4(axis('aPlantX').w, axis('aPlantY').w, axis('aPlantZ').w, 1)).xyz, root = vec4(foot, length(axis('aPlantY').xyz).mul(tall)).toVar();
  const wood = s.w.lessThan(0), P = modelWorldMatrix.mul(vec4(select(wood, at, s.xyz), 1)).xyz.toVar();   // a leaf goes as one, by where its middle is; wood by each of its points
  return at.add(sway(P, root, far)).add(select(wood, vec3(0), normalLocal.normalize().mul(positionLocal.y.sub(s.y)).mul(0.55).mul(flutter(P, s.w, far)))); })();
// the same for a plant that is not drawn at all past `reach` metres (its owner puts it away there): over the last seventh of the reach every piece of it draws
// into its own middle, so none comes or goes in one frame. This is the end of a plant's reach, not the rule
export const thinLeavesTo = (reach, full = FULL) => Fn(() => { const s = seatOfLeaf().toVar(), end = TSL.uniform(reach), k = smoothstep(end, end.mul(0.86), length(modelWorldMatrix.mul(vec4(s.xyz, 1)).xyz.sub(cameraPosition)));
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

// EVERY COPY OF A KIND AS ONE LIST: one shape from joined(), one material, one draw, wherever they stand. tones: each copy's own, an attribute (pack.js).
// A thing with no leaf in it is drawn whole.
// The bound is all of them together, so the list is drawn when any of them may be seen, and how many leaves by the distance of the nearest plant itself, asked of
// each: to go by the whole bound would draw every leaf of every plant from anywhere inside it
export function listLeafed(shape, material, matrices, tones, { name = 'list', full = FULL } = {}) {
  const g = new THREE.BufferGeometry(), n = matrices.length, plants = plantsOf(n), at = new Float32Array(n * 4), own = shape.boundingSphere; for (const [k, a] of Object.entries(shape.attributes)) g.setAttribute(k, a);
  g.boundingBox = shape.boundingBox; g.boundingSphere = own; Object.assign(g.userData, shape.userData); plants.on(g); g.setAttribute('aTone', tones);
  const im = new THREE.InstancedMesh(g, material, n), inv = new THREE.Matrix4(); im.name = name; let grown = 0;
  matrices.forEach((m, i) => { im.setMatrixAt(i, m); plants.put(i, m.elements); const s = m.getMaxScaleOnAxis(); grown = Math.max(grown, s); C.copy(own.center).applyMatrix4(m); at.set([C.x, C.y, C.z, own.radius * s], i * 4); });
  im.computeBoundingBox(); im.computeBoundingSphere(); im.boundingSphere.radius += shape.userData.reach * grown * (1 / Math.sqrt(LEAST) - 1);
  if (shape.userData.leaves) im.onBeforeRender = (_r, _s, camera) => { E.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inv.copy(im.matrixWorld).invert()); let d = Infinity;
    for (let i = 0; i < at.length; i += 4) { const x = E.x - at[i], y = E.y - at[i + 1], z = E.z - at[i + 2], q = Math.sqrt(x * x + y * y + z * z) - at[i + 3]; if (q < d) d = q; }
    g.setDrawRange(0, 3 * (g.userData.wood + g.userData.counts.reduce((s, c) => s + countAt(c, d * im.matrixWorld.getMaxScaleOnAxis(), full), 0))); };
  im.onAfterRender = () => g.setDrawRange(0, Infinity);
  im.userData.leafed = g; return im;
}
