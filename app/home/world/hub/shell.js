// app/home/world/hub/shell.js: THE HUB'S CONCRETE: the slab's underside, the ribs and the columns, the lower ring with its pillars and wall, and the gate.
// EMPTY: nothing is drawn yet. What build is given and what it returns is set out in sizes.js; so is who draws what at the roof.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';

export function build(ctx, S, mats) {
  const group = new THREE.Group(); group.name = 'hub-shell';
  return { group, footprints: [], dispose() {} };
}
