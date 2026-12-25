// app/home/world/depth.js: THE HUB'S DEPTH, KEPT THE OTHER WAY ROUND: 1 at the eye's nearest distance, 0 at its farthest, in 32 bits. The hub is seen from 0.1 m to 12 km, and
// kept the ordinary way nearly all the steps of the depth picture lie in the first metres: at 3.5 km two sheets 7 m apart were one, and whichever the card took showed, another from
// frame to frame. A float is finest near nothing, so with the far end there it tells millimetres apart at that distance.
//
// three does most of it by itself once its renderer is made with DEPTH: it clears to 0, turns every comparison and every offset round, and makes the cameras' matrices. What reads or
// writes a depth of its own asks here. The builder's preview draws the same land with a renderer of its own that keeps depth the ordinary way, so nothing may take either for given:
// each of these looks at the renderer it is built for.
//
//   DEPTH                       what the hub's renderer is made with
//   either(ordinary, turned)    TSL: the one that is right for the renderer this shader is built for
//   depthAt(viewZ, near, far)   TSL: the depth of a point viewZ before the eye (a number under 0)
//   isSky(depth, last)          TSL: nothing nearer than `last` of the ordinary way's depth was drawn there
//   sideOf(renderer, depth)     a depth picture that is compared with (a shadow's) is told which side of it is nearer; call it before it is drawn
//   shadowDepth(picture, z)     TSL: z of an orthographic camera's ordinary matrix, as the picture holds it (there the two ways add up to one, so nothing else has to know)
//   offsetsFor(renderer)        a layer laid on a face is drawn a few STEPS nearer than it. A float's steps shrink with the depth itself, so far off they came to less than the sums are
//                               out by: the hub's are FINE times as many. Only this renderer's; a material keeps its own numbers
//   slanted(elements, far, webgpu)   a mirror's matrix, whose near side is the mirror's own plane, made for ordinary depth out of a turned one: put right, in place
//   mirrorRight(reflectorBase, renderer)   the same for one of three's reflectors, each time it draws
import * as THREE from '../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../vendor/three/build/three.tsl.js';
const { Fn, float } = TSL;

export const DEPTH = { reversedDepthBuffer: true };
export const FINE = 32;
const turnedIn = (builder) => builder.renderer.reversedDepthBuffer === true;

export const either = (ordinary, turned) => Fn(([a, b], builder) => (turnedIn(builder) ? b : a))(ordinary, turned);
export const depthAt = (viewZ, near, far) => either(TSL.viewZToPerspectiveDepth(viewZ, near, far), TSL.viewZToReversedPerspectiveDepth(viewZ, near, far));
export const isSky = (depth, last) => either(depth.greaterThanEqual(last), depth.lessThanEqual(1 - last));

const side = (picture, turned) => { picture.compareFunction = turned ? THREE.GreaterEqualCompare : THREE.LessEqualCompare; };
export const sideOf = (renderer, picture) => side(picture, renderer.reversedDepthBuffer === true);
export const shadowDepth = (picture, z) => Fn(([q], builder) => { const turned = turnedIn(builder); side(picture, turned); return turned ? float(1).sub(q) : q; })(z);

export function offsetsFor(renderer) {
  const backend = renderer.backend; if (renderer.reversedDepthBuffer !== true || !backend || !backend.isWebGPUBackend) return false;
  const make = backend.createRenderPipeline;
  backend.createRenderPipeline = function (object, promises) { const m = object.material, own = m.polygonOffsetUnits; if (!m.polygonOffset || !own) return make.call(this, object, promises);
    m.polygonOffsetUnits = own * FINE; try { return make.call(this, object, promises); } finally { m.polygonOffsetUnits = own; } };   // three reads the number while it is called, not after
  return true;
}

// three writes the plane into the matrix's third row so that depth grows from it, 0 on the plane and 1 at the far corner that lies deepest. Two things are wrong with that here: it finds
// the corner from the turned matrix, where it lies at the near end, which can also leave the whole row with its sign the wrong way (the eye is always behind the plane, so its last number has to be
// under 0), and depth has to fall. So the corner is found again, and the row is taken from the fourth, which is (0, 0, -1, 0)
export function slanted(e, far, webgpu = true) {
  const way = e[14] > 0 ? -1 : 1, c = [e[2], e[6], webgpu ? e[10] : e[10] - 1, e[14]].map((v) => v * way), q = [(Math.sign(c[0]) + e[8]) / e[0], (Math.sign(c[1]) + e[9]) / e[5], -1, 1 / far], k = 1 / (c[0] * q[0] + c[1] * q[1] + c[2] * q[2] + c[3] * q[3]);
  e[2] = -c[0] * k; e[6] = -c[1] * k; e[10] = -1 - c[2] * k; e[14] = -c[3] * k; return e;
}
export function mirrorRight(base, renderer) {
  const draw = base.updateBefore;
  base.updateBefore = function (frame) {
    if (renderer.reversedDepthBuffer !== true) return draw.call(this, frame);
    const s = frame.scene, own = Object.hasOwn(s, 'onBeforeRender'), was = s.onBeforeRender, seen = this.getVirtualCamera(frame.camera); seen._reversedDepth = true;   // or three makes its matrix anew as it draws, and the plane is lost
    s.onBeforeRender = function (r, scene, camera, target) { if (camera === seen) slanted(seen.projectionMatrix.elements, seen.far, r.coordinateSystem === THREE.WebGPUCoordinateSystem); return was.call(this, r, scene, camera, target); };
    try { return draw.call(this, frame); } finally { if (own) s.onBeforeRender = was; else delete s.onBeforeRender; }
  };
}
