// app/home/world/hub/depth_first.js: THE BUILDING'S DEPTH, LAID DOWN BEFORE ANYTHING IS PAINTED. A concrete face costs the card many sums a pixel, and the building
// stands behind itself: one draw holds a whole ring of columns, and no order of drawing sorts what lies inside one draw. So the solids that hide the most are drawn
// twice: first their depth alone, with no colour, then as ever. What lies behind them is then let go before its colour is worked out.
//
//   depthFirst(objects) -> { count, on(yes), dispose() }     objects: groups or meshes; what in them wears userData.hides = true is laid down first
//
// THE PICTURE STAYS AS IT IS. The first drawing takes the very same shape, place and sides, and lies a hair FARTHER than the face itself (polygonOffset), so the face
// always wins over its own depth, and nothing in front of the face is touched. That holds only for what fills its whole shape: a thing that cuts holes (Discard, an
// alpha), is seen through or moves its points in its shader must not wear the mark. Those that can be told from the material are refused here, aloud; a Discard cannot be.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';

export const FIRST = -1.5;   // before every solid thing; after the far desert (outside/beyond.js, -2), which asks no depth
const unfit = (m) => (Array.isArray(m) ? 'more than one material' : m.transparent ? 'it is see-through' : m.alphaToCoverage || m.alphaTest > 0 || m.alphaMap || m.opacityNode || m.maskNode ? 'its alpha cuts it'
  : m.positionNode || m.vertexNode ? 'its shader moves its points' : !m.depthWrite || !m.depthTest ? 'it asks or writes no depth' : m.polygonOffset ? 'it is drawn nearer or farther than it is' : null);

export function depthFirst(objects) {
  const mats = new Map(), laid = [];
  const matOf = (side) => { if (!mats.has(side)) { const m = new THREE.MeshBasicNodeMaterial({ side, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }); m.name = 'depth first'; m.fog = m.lights = false; m.colorNode = TSL.vec3(0); mats.set(side, m); } return mats.get(side); };
  const marked = []; for (const g of objects) g.traverse((o) => { if (o.isMesh && o.userData.hides) marked.push(o); });
  for (const o of marked) { const why = unfit(o.material); if (why) throw new Error(`depth first: ${o.name || 'a mesh with no name'} cannot be laid down first: ${why}`);
    const m = matOf(o.material.side); let d;
    if (o.isInstancedMesh) { d = new THREE.InstancedMesh(o.geometry, m, 0); d.instanceMatrix = o.instanceMatrix; d.count = o.count; d.boundingSphere = o.boundingSphere; } else d = new THREE.Mesh(o.geometry, m);
    d.name = 'depth first'; d.renderOrder = FIRST; d.frustumCulled = o.frustumCulled; d.matrixAutoUpdate = false; d.userData.noShadow = true; d.raycast = () => {}; o.add(d); laid.push(d); }
  return { count: laid.length, on: (yes) => { for (const d of laid) d.visible = !!yes; }, dispose: () => { for (const d of laid) d.removeFromParent(); for (const m of mats.values()) m.dispose(); laid.length = 0; } };   // the shapes and their places are the solids' own: they let them go
}
