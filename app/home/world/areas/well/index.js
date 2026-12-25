// app/home/world/areas/well/index.js: THE WELL. A round pit in the sand under the south face, and on its floor the whole desert once more, at a hundredth of its size. Nobody models it: it is drawn from the
// large land's own points (outside/landdraw.js small), so where that is changed this is changed too, and it can never differ.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { SCALE, IN, OPEN } from './sums.js';

export async function build(ctx, place) {
  const group = new THREE.Group(), y = ctx.land.at(place.x, place.z), dug = y < 0, at = [place.x, y + (dug ? 0.02 : 2.2), place.z], s = ctx.small({ at, k: 1 / SCALE, reach: IN * SCALE, open: OPEN * SCALE });
  // it stands in the world's own metres, whatever the place's are
  const back = new THREE.Group(); s.group.position.set(0, at[1] - place.y, 0); back.add(s.group); group.add(back);
  return { group, footprints: [{ x: 0, z: 0, r: IN + 13 }], tick: (dt, { camera }) => s.look(camera), dispose() {} };
}
