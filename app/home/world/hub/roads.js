// app/home/world/hub/roads.js: THE DRIVE: the path through the gate, the loop, the way in, the spiral and its landing, with their kerbs and rails.
// EMPTY: nothing is drawn yet. What build is given and what it returns is set out in sizes.js; so is who draws what at the roof.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';

export function build(ctx, S, mats) {
  const group = new THREE.Group(); group.name = 'hub-roads';
  return { group, footprints: [], dispose() {} };
}
