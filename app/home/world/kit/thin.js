// app/home/world/kit/thin.js: HOW GREEN THINS WITH THE DISTANCE, the one rule for every plant. Up to FULL metres all of it is drawn. Past that fewer and fewer
// leaves are, and those left grow so that together they cover as much as before: a leaf keeps the size on the screen it had at FULL. No step anywhere.
//
//   shareAt(d, full)          the share of the leaves standing at d metres: 1 up to full, then (full / d)^2, never under LEAST
//   sizeAt(d, rank, full)     a leaf's size at d metres, 1 its own, 0 gone. rank: its place in the drawing order, 0..1. The last EDGE of the share shrinks away
//                             to nothing, so no leaf goes in one frame either
//   countAt(n, d, full)       how many of n to draw when the nearest stands d metres off: past these every size is 0
//   thinned(seat, full)       TSL, a material's positionNode: seat, vec4, the point a leaf grows about (in its mesh's own frame) and its rank
//   thinDraws(mesh, full)     an InstancedMesh draws only what the rule leaves, asked anew for each camera that draws it. full: metres, or (renderer, camera) -> metres
// THE ORDER MUST BE SHUFFLED: any first part of the leaves has to be a fair sample of the whole plant. rank is (i + 0.5) / n for the i-th of n.
// SHADOW: the pictures of the sun (hub/sun_shadow.js, kit/shadow.js) draw their own copies with their own material, every leaf at its own size: thinning never
// moves a shadow. Add the mesh to them before it is first drawn, while its count is whole.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';

export const FULL = 160, LEAST = 1 / 16, EDGE = 0.2;

// written once, for numbers and for the shader: m gives the arithmetic
const rule = (m) => {
  const share = (d, full) => { const k = m.div(full, m.max(d, 1e-3)); return m.max(m.min(m.mul(k, k), 1), LEAST); };
  const left = (s, rank) => m.max(m.min(m.div(m.sub(m.mul(s, 1 + EDGE), rank), m.mul(s, EDGE)), 1), 0);   // a leaf's part of its own area: 1 inside the share, down to 0 over the edge
  // what all of them cover together before they grow: the share, and the edge's slope as far as there are leaves for it
  const cover = (s) => { const over = m.max(m.sub(m.mul(s, 1 + EDGE), 1), 0), end = m.div(over, m.mul(s, EDGE)); return m.add(s, m.mul(m.mul(m.sub(m.min(m.mul(s, 1 + EDGE), 1), s), m.add(end, 1)), 0.5)); };
  return { share, size: (d, rank, full) => { const s = share(d, full); return m.sqrt(m.div(left(s, rank), cover(s))); } };
};
const onNumbers = rule({ add: (a, b) => a + b, sub: (a, b) => a - b, mul: (a, b) => a * b, div: (a, b) => a / b, min: Math.min, max: Math.max, sqrt: Math.sqrt });
const { float, vec4, length, positionLocal, modelWorldMatrix, cameraPosition } = TSL;
const inShader = rule({ add: (a, b) => float(a).add(b), sub: (a, b) => float(a).sub(b), mul: (a, b) => float(a).mul(b), div: (a, b) => float(a).div(b), min: (a, b) => float(a).min(b), max: (a, b) => float(a).max(b), sqrt: (a) => float(a).sqrt() });

export const shareAt = (d, full = FULL) => onNumbers.share(d, full);
export const sizeAt = (d, rank, full = FULL) => onNumbers.size(d, rank, full);
export const countAt = (n, d, full = FULL) => Math.min(n, Math.ceil(n * shareAt(d, full) * (1 + EDGE)));

export const thinned = (seat, full = FULL) => TSL.Fn(() => { const s = vec4(seat).toVar(), d = length(modelWorldMatrix.mul(vec4(s.xyz, 1)).xyz.sub(cameraPosition)); return s.xyz.add(positionLocal.sub(s.xyz).mul(inShader.size(d, s.w, full))); })();

const C = new THREE.Vector3(), E = new THREE.Vector3();
export function thinDraws(mesh, full = FULL) {
  if (!mesh.boundingSphere) mesh.computeBoundingSphere();
  const n = mesh.count, ball = mesh.boundingSphere; let grown = 0; for (let i = 0, M = new THREE.Matrix4(); i < n; i++) { mesh.getMatrixAt(i, M); grown = Math.max(grown, M.getMaxScaleOnAxis()); }
  const near = ball.radius; ball.radius += grown * (1 / Math.sqrt(LEAST) - 1);   // the farthest a grown leaf reaches: it is not cut off at the screen's edge
  mesh.onBeforeRender = (renderer, _s, camera) => { C.copy(ball.center).applyMatrix4(mesh.matrixWorld); mesh.count = Math.max(1, countAt(n, E.setFromMatrixPosition(camera.matrixWorld).distanceTo(C) - near * mesh.matrixWorld.getMaxScaleOnAxis(), typeof full === 'function' ? full(renderer, camera) : full)); };
  return mesh;
}
