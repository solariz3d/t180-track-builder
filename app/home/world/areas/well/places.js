// app/home/world/areas/well/places.js: WHAT STANDS IN THE SMALL DESERT: every place that stands in the large one, by the version of it that is drawn from far off, with its own shapes and paints. Nothing is
// made: a twin is a new mesh that borrows both. What comes to the large desert later stands here the next time somebody comes near. The pendulum's bob goes with the large one, for it takes its place from it.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { SCALE, IN } from './sums.js';
const SHOWN = 48, EACH = 1;                          // m of the pit from which a place is worth drawing; so many are made in a frame
const NOT = new Set(['well']), OWN = /sand|land-small|kit-shadow|kit-pools|small-/;   // the well itself comes from elsewhere (index.js); what is worked out from where the large thing lies cannot be moved

// the twin of an object: its meshes, as they lie, without what is hidden or cannot be moved. pairs: those that are to follow the first, [it, its twin]
export function twin(o, pairs = [], top = true) { if ((!top && !o.visible) || OWN.test(o.name) || o.isLight || o.isSprite) return null; let t = null;
  if (o.isInstancedMesh) { t = new THREE.InstancedMesh(o.geometry, o.material, 0); t.instanceMatrix = o.instanceMatrix; t.instanceColor = o.instanceColor; t.count = o.count; t.boundingSphere = o.boundingSphere; } else if (o.isMesh) t = new THREE.Mesh(o.geometry, o.material); else t = new THREE.Group();
  t.raycast = () => {}; t.renderOrder = o.renderOrder; t.frustumCulled = o.frustumCulled; if (o.matrixAutoUpdate) o.updateMatrix(); t.matrixAutoUpdate = false; t.matrix.copy(o.matrix); if (o.userData.swings) pairs.push([o, t]);
  const from = o.isLOD ? o.levels.slice(-1).map((l) => l.object) : o.children; for (const c of from) { const k = twin(c, pairs, o.isLOD); if (k) t.add(k); } return t.isMesh || t.children.length ? t : null; }

// others: { name: what its build() gave }. Their groups stand in the world; here they stand in the large land's own metres round its middle, which are the same
export function placesOf(others) { const group = new THREE.Group(), made = new Map(), at = new THREE.Vector3(), eye = new THREE.Vector3(); group.name = 'small-places';
  const make = (name, r) => { const pairs = [], all = new THREE.Group(), own = r.far ? [r.far, ...r.group.children.filter((c) => c.userData.swings)] : r.group.children; all.matrixAutoUpdate = false; r.group.updateWorldMatrix(true, false); all.matrix.copy(r.group.matrixWorld);
    for (const o of own) { const t = twin(o, pairs, !!r.far); if (t) all.add(t); } all.name = `small-${name}`; at.setFromMatrixPosition(all.matrix); const rec = { all, pairs, x: at.x, y: at.y, z: at.z, in: Math.hypot(at.x, at.z) < IN * SCALE && all.children.length > 0 }; made.set(name, rec); if (rec.in) { all.visible = false; group.add(all); all.updateMatrixWorld(true); } return rec; };
  return { group, made, look(e) { let left = EACH; eye.copy(e); for (const name in others) { if (NOT.has(name)) continue; let rec = made.get(name); if (!rec) { if (left-- <= 0) continue; rec = make(name, others[name]); } if (!rec.in) continue;
    rec.all.visible = eye.distanceTo(at.set(rec.x, rec.y, rec.z)) < SHOWN * SCALE; if (rec.all.visible) for (const [a, b] of rec.pairs) { a.updateMatrix(); b.matrix.copy(a.matrix); b.updateMatrixWorld(true); } } } }; }
