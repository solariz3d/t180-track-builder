// app/home/world/choosing.js: THE EYE THE VERSIONS ARE CHOSEN BY. Much of the world has a near and a far version, and which is drawn goes by how far off the eye is. As a rule
// that is the camera. While an idle shot runs it is one still place, the middle of the shot's own way, so nothing changes shape in the middle of a picture.
//
//   holdEye(camera, { pos, dir, fov })   from now on what `camera` draws is chosen as from here
//   freeEye(camera)                      by the camera itself again; for another camera's hold it does nothing
//   eyeFor(camera)                       the camera to choose by: the still one, or the camera given
//   heldEye()                            the still camera while a shot holds one, else null: for what is chosen by the lens and by what lies in the picture too
//   chosenFrom()                         the same place in a shader, for what hands over there (kit/pack.js)
//
// Each hold is a cut, and shotnow.js is told of it.
// Only choosing goes by it. What is left out because it lies outside the picture goes by the camera, and so does whatever only fades with the distance.
import * as THREE from '../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../vendor/three/build/three.tsl.js';
import { shot } from './shotnow.js';

const at = TSL.uniform(new THREE.Vector4(0, 0, 0, 0));   // xyz the still place; w 1 while it holds
const by = new THREE.PerspectiveCamera(); let of = null;

export function holdEye(camera, { pos, dir, fov }) {
  of = camera; by.position.set(...pos); by.lookAt(pos[0] + dir[0], pos[1] + dir[1], pos[2] + dir[2]);
  by.fov = fov; by.aspect = camera.aspect; by.near = camera.near; by.far = camera.far; by.coordinateSystem = camera.coordinateSystem; by.updateProjectionMatrix(); by.updateMatrixWorld(true);
  at.value.set(...pos, 1); shot.on = true; shot.n++; shot.fov = fov;
}
export function freeEye(camera) { if (of !== camera) return; of = null; at.value.w = 0; shot.on = false; }
export const heldEye = () => (of !== null ? by : null);
export const eyeFor = (camera) => (of !== null && camera === of ? by : camera);
export const chosenFrom = () => TSL.select(at.w.greaterThan(0.5), at.xyz, TSL.cameraPosition);
