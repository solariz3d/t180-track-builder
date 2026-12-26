// app/home/world/scenepass.js: the pass the world is drawn in, with its attachments (fixed: every world's materials write them). Made here for the frame (world.js)
// and for the room's reflection (hub/room.js), so that both ask the card for the same shaders: a shader is written for the attachments it fills.
import * as THREE from '../../vendor/three/build/three.webgpu.js';
import { pass, mrt, output, normalView, metalness, roughness, packNormalToRGB, materialClearcoat, positionViewDirection, dot, pow, abs, vec2, float }
  from '../../vendor/three/build/three.tsl.js';

// ONE LIST FOR ALL OF THEM. three keeps what it has made ready for a drawing by the list's own number: with a list each, the six faces of the reflection and then the frame made every thing of the room
// ready anew, seven times, for shaders that were the same word for word, and that was seconds of the opening
let list = null; const written = () => (list = list || mrt({ output, normal: packNormalToRGB(normalView), metalrough: vec2(metalness, roughness),
  refl: vec2(materialClearcoat.mul(float(0.04).add(float(0.96).mul(pow(float(1).sub(abs(dot(normalView, positionViewDirection))), 5)))), 1) }));

export function makeScenePass(scene, camera, samples = 0) {
  const p = pass(scene, camera, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, samples });   // L365: a world may ask for MSAA (the car park's leaves: alpha-to-coverage)
  p.setMRT(written());
  for (const k of ['normal', 'metalrough', 'refl']) p.getTexture(k).type = THREE.UnsignedByteType;
  return p;
}
