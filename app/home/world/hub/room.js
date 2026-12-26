// app/home/world/hub/room.js: THE PAINT REFLECTS THE ROOM: the room seen from one point inside it, made into the environment the paint mirrors.
//
//   const room = createRoomCapture({ renderer, scene, samples, position })
//   room.take()      one capture: a PMREM target, the caller's to dispose
//   room.dispose()   what it was made with
//
// Each of the six faces is drawn as a frame draws the scene: into a pass of the frame's own make (scenepass.js), one call deep, as the frame's pass is. So the
// shaders the capture asks for are the ones the scene asks for right after it, and the card's compiler makes them once. A capture straight into the cube has one
// attachment where the scene has four, and every material of the room was compiled twice over for it. The caller sees to it that the scene has the environment
// node it will keep (a material's shader has it written in). The face's picture is then laid into the cube point for point, and three's own filter does the rest.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { positionGeometry, screenCoordinate, textureLoad, vec4, ivec2 } from '../../../vendor/three/build/three.tsl.js';
import { makeScenePass } from '../scenepass.js';

const NEAR = 0.1, FAR = 160, BLUR = 0.03, SIDE = 256;   // m, m, the softening (rad), points along a face's side: three's own for a capture

export function createRoomCapture({ renderer, scene, samples, position }) {
  const eyes = new THREE.CubeCamera(NEAR, FAR, null); eyes.coordinateSystem = renderer.coordinateSystem; eyes.updateCoordinateSystem(); eyes.position.copy(position); eyes.updateMatrixWorld(true);
  const faces = eyes.children.map((eye) => { const p = makeScenePass(scene, eye, samples); p.renderTarget.setSize(SIDE, SIDE);
    // as three sets a pass up before its first frame (PassNode.setup)
    p.renderTarget.samples = samples; p.renderTarget.texture.type = renderer.getOutputBufferType(); if (renderer.reversedDepthBuffer === true) p.renderTarget.depthTexture.type = THREE.FloatType;
    return { eye, target: p.renderTarget, mrt: p.getMRT() }; });
  // the cube's own scene: one sheet over the whole of each face, showing the picture taken for it. three asks for the faces in the cameras' order
  const shown = textureLoad(faces[0].target.texture, ivec2(screenCoordinate.xy)), m = new THREE.NodeMaterial(); let next = 0;
  Object.assign(m, { name: 'room-face', vertexNode: vec4(positionGeometry.xy, 0, 1), fragmentNode: shown, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NoBlending, lights: false, fog: false });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), show = new THREE.Scene(); sheet.frustumCulled = false; show.add(sheet);
  show.onBeforeRender = () => { shown.value = faces[next % faces.length].target.texture; next++; };
  const pmrem = new THREE.PMREMGenerator(renderer);

  const drawFaces = () => {
    const was = { target: renderer.getRenderTarget(), mrt: renderer.getMRT(), clear: renderer.autoClear };
    renderer._callDepth += 1;   // a frame draws the scene one call deep, and three keeps what it made by depth (world.js inPass)
    try { renderer.autoClear = true; for (const f of faces) { renderer.setRenderTarget(f.target); renderer.setMRT(f.mrt); renderer.render(scene, f.eye); } }
    finally { renderer._callDepth -= 1; renderer.autoClear = was.clear; renderer.setRenderTarget(was.target); renderer.setMRT(was.mrt); }
  };
  return {
    take: () => { drawFaces(); next = 0; return pmrem.fromScene(show, BLUR, NEAR, FAR, { size: SIDE }); },
    dispose: () => { for (const f of faces) f.target.dispose(); sheet.geometry.dispose(); m.dispose(); pmrem.dispose(); },
  };
}
