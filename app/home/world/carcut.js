// app/home/world/carcut.js: A CAR CUT BY ITS PIECES. The hub draws a car merged by material, one mesh each (kn5car.js mergeByMaterial), so what shares a material is lit and coloured
// together. Here such a mesh is cut into one a word, by the names of the pieces in it: a part of the car can then wear a material of its own. The points stay where they are on the card,
// shared by all the cuts; a cut has only its own list of triangles.
//
//   cutBy(mesh, setOf) -> [{ word, mesh }]    setOf(a piece's name) -> its word, or nothing: the piece stays in what is left (word ''). In the order the words first come; the left over first. A mesh with
//                                             one word in all comes back as itself. A cut carries material and userData along, with the word (userData.word) and its own pieces' runs (userData.parts)
//   freeCut(mesh)                             a cut that is drawn no more: its own list of triangles goes. NEVER geometry.dispose() on one: three frees the points with it, and the car they are lent from
//                                             still stands on them. Taking the points off the cut first is no way round: what drew it then frees all it cannot find there any more (RenderObject.onGeometryDispose)
//   cutCar(group, setOf) -> { cuts, put(), undo() }   every mesh of a car cut: cuts as above, not drawn yet, so that their shaders can be made first; put() stands them in place of the whole
//                                             ones; undo() makes the car whole if it still stands in THESE cuts, and frees them in any case
//   wholeCar(group) -> true, if it was cut    the whole meshes again, each in the material its first cut wears now; the cuts are freed. A car is made whole before it is cut another way
import * as THREE from '../../vendor/three/build/three.webgpu.js';

const LENT = Symbol('lent');   // on a cut's geometry: its points are another's

export function cutBy(mesh, setOf) {
  const g = mesh.geometry, parts = mesh.userData.parts; if (!parts || !parts.length || !g.index) return [{ word: '', mesh }];
  const by = new Map([['', []]]); for (const p of parts) { const w = String(setOf(p.name) || ''); if (!by.has(w)) by.set(w, []); by.get(w).push(p); }
  if (!by.get('').length) by.delete(''); if (by.size === 1) return [{ word: by.keys().next().value, mesh }];
  if (!g.boundingSphere) g.computeBoundingSphere();   // once, and lent too: every cut would measure all the points again
  return [...by].map(([word, list]) => {
    const from = g.index.array, to = new from.constructor(list.reduce((n, p) => n + p.ni, 0)), runs = []; let i = 0;
    for (const p of list) { to.set(from.subarray(p.i0, p.i0 + p.ni), i); runs.push({ ...p, i0: i }); i += p.ni; }
    const geo = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) geo.setAttribute(name, a); geo.setIndex(new THREE.BufferAttribute(to, 1)); geo.boundingSphere = g.boundingSphere.clone(); geo[LENT] = true;
    const cut = new THREE.Mesh(geo, mesh.material); cut.position.copy(mesh.position); cut.quaternion.copy(mesh.quaternion); cut.scale.copy(mesh.scale); cut.renderOrder = mesh.renderOrder; cut.layers.mask = mesh.layers.mask;
    cut.castShadow = mesh.castShadow; cut.receiveShadow = mesh.receiveShadow; cut.frustumCulled = mesh.frustumCulled; Object.assign(cut.userData, mesh.userData, { word, parts: runs }); return { word, mesh: cut };
  });
}

export function freeCut(mesh) { const g = mesh.geometry; if (!g[LENT]) return; mesh.dispatchEvent({ type: 'dispose' }); g.index.dispose(); }   // (the mesh's word goes to all that drew it, the index's to the card)

const whole = new WeakMap();   // a cut car's group -> [{ mesh, cuts }] in the order its meshes stood

export function cutCar(group, setOf) {
  if (whole.has(group)) throw new Error('this car is cut already: wholeCar first');
  const all = group.children.map((mesh) => ({ mesh, cuts: mesh.isMesh ? cutBy(mesh, setOf) : [{ word: '', mesh }] }));
  return { cuts: all.flatMap((x) => x.cuts).filter((c) => c.mesh.isMesh), put() {
    if (whole.has(group)) throw new Error('this car is cut already: wholeCar first'); whole.set(group, all); stand(group, all.flatMap((x) => x.cuts.map((c) => c.mesh))); },
  undo() { if (whole.get(group) === all) wholeCar(group); else free(all); } };
}
const free = (all) => { for (const { mesh, cuts } of all) for (const c of cuts) if (c.mesh !== mesh) freeCut(c.mesh); };

export function wholeCar(group) {
  const all = whole.get(group); if (!all) return false; whole.delete(group);
  for (const { mesh, cuts } of all) { const c = cuts[0].mesh; if (c === mesh) continue; mesh.material = c.material; mesh.userData.lit = c.userData.lit; mesh.layers.mask = c.layers.mask; }
  stand(group, all.map((x) => x.mesh)); free(all); return true;
}
/** The group's children, these and in this order: what shows through is drawn in the order it stands. */
function stand(group, meshes) { for (const m of [...group.children]) group.remove(m); for (const m of meshes) group.add(m); }
