// app/home/world/hub/roof.js: THE OPEN ROOF AND THE UPPER RING: the roof's top surface, the wall round the opening, the panels, the ring over the bays.
// EMPTY: nothing is drawn yet. What build is given and what it returns is set out in sizes.js; so is who draws what at the roof.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';

export function build(ctx, S, mats) {
  const group = new THREE.Group(); group.name = 'hub-roof';
  return { group, footprints: [], dispose() {} };
}
