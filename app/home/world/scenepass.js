// app/home/world/scenepass.js: the pass the world is drawn in, with its attachments (fixed: every world's materials write them). Made here for the frame (world.js)
// and for the room's reflection (hub/room.js), so that both ask the card for the same shaders: a shader is written for the attachments it fills.
import * as THREE from '../../vendor/three/build/three.webgpu.js';
import { DEPTH } from './depth.js';
import { pass, mrt, output, normalView, metalness, roughness, packNormalToRGB, vec2 }
  from '../../vendor/three/build/three.tsl.js';

// ONE LIST FOR ALL OF THEM. three keeps what it has made ready for a drawing by the list's own number: with a list each, the six faces of the reflection and then the frame made every thing of the room
// ready anew, seven times, for shaders that were the same word for word, and that was seconds of the opening
// refl: how much of the traced reflection a thing takes, and how much of its own light it keeps. Nothing takes any but what says so with an mrtNode of its own: the tables' tops (themes/og.js, hub/bays.js). A car's
// paint of a metallic, pearl or chrome finish took it too, and where the trace found nothing it was dotted black along its edges
let list = null; const written = () => (list = list || mrt({ output, normal: packNormalToRGB(normalView), metalrough: vec2(metalness, roughness),
  refl: vec2(0, 1) }));

export function makeScenePass(scene, camera, samples = 0) {
  const p = pass(scene, camera, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, samples });   // L365: a world may ask for MSAA (the car park's leaves: alpha-to-coverage)
  p.setMRT(written());
  // three sets the depth's kind only as the pass is first drawn, and not where it compiles for it (PassNode.compileAsync): everything compiled before the first frame was then made for another kind of
  // depth, which nothing draws with, and made once more by that frame. So it is said here
  if (DEPTH.reversedDepthBuffer === true && p.renderTarget.depthTexture) p.renderTarget.depthTexture.type = THREE.FloatType;
  for (const k of ['normal', 'metalrough', 'refl']) p.getTexture(k).type = THREE.UnsignedByteType;
  return p;
}
