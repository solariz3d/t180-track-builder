// app/home/world/stickershade.js: THE SHADOW OF A GRAPHIC THAT IS OFF THE CAR, while it is laid on or torn off (stickerfeel.js). The hub's sun takes no picture of the cars, and its lamps cast no
// shadow at all, so what flies before a body would leave it bright. This is one small picture of the flying sheets, seen from the lamp that gives that spot the most light, and every painted
// thing of the car reads it: so there is one shadow, on whatever stands behind the sheet, and it meets the sheet where that lies.
//
//   shaded(P, N)                      TSL, 0..1: what a colour is multiplied by. P, N: the point and the way it faces, in the car's own metres. Nothing is read while nothing flies
//   takeShade(renderer, list, light)  the picture taken: list [{ geometry, sheet: a picture whose clear dots throw none, or null }], light { dir: toward it, share: how much of the light there is its own, soft: m, how wide the edge }
//   endShade()                        nothing flies any more       readyShade(renderer)   its shaders made ahead
//   lampsOf(scene)                    its lamps, looked up once       lampFor(lamps, at, n)   in the world's metres -> { dir, share }: the one that lights a spot the most
import * as THREE from '../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../vendor/three/build/three.tsl.js';
import { softDepth } from './kit/shadow.js';
import { sideOf } from './depth.js';
const { Fn, If, Loop, Discard, float, vec2, vec3, vec4, uniform, smoothstep, materialReference, positionGeometry, normalGeometry, sin, cos, sqrt } = TSL;

const SIZE = 1024, SPOTS = 12, OFF = 0.0015, SUNK = 0.004;   // dots a side; readings across a soft edge; m: a face this near is the sheet itself.
// SUNK: a graphic that lies is 2 mm over the paint, and a low lamp throws even that a centimetre aside. So the sheet is sunk that far, along the way it faces, for the picture alone: what lies throws nothing, and what lets go throws from the line where it does
const M = uniform(new THREE.Matrix4()), toward = uniform(new THREE.Vector3(0, 1, 0)), dark = uniform(0), wide = uniform(0), off = uniform(0);
const depth = new THREE.DepthTexture(SIZE, SIZE, THREE.FloatType); depth.compareFunction = THREE.LessEqualCompare; depth.magFilter = depth.minFilter = THREE.LinearFilter;
const rt = new THREE.RenderTarget(SIZE, SIZE, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthTexture: depth, generateMipmaps: false });
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), plain = new THREE.Matrix4(), scene = new THREE.Scene(); cam.coordinateSystem = THREE.WebGPUCoordinateSystem;
const solid = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); solid.colorNode = vec3(0); const sunk = solid.positionNode = positionGeometry.sub(normalGeometry.mul(SUNK));
class CutMaterial extends THREE.MeshBasicNodeMaterial { constructor(sheet) { super({ side: THREE.DoubleSide }); this.sheet = sheet; this.colorNode = cutOut; this.positionNode = sunk; } }
const cutOut = Fn(() => { If(materialReference('sheet', 'texture').a.lessThan(0.5), () => { Discard(); }); return vec3(0); })();
const cuts = new WeakMap(), cutFor = (t) => { if (!cuts.has(t)) cuts.set(t, new CutMaterial(t)); return cuts.get(t); };

export const shaded = (P, N) => Fn(() => { const v = float(1).toVar();
  If(dark.greaterThan(0), () => { const k = M.mul(vec4(P, 1)), q = vec3(k.x.mul(0.5).add(0.5), float(0.5).sub(k.y.mul(0.5)), k.z.sub(off).clamp(0, 0.99999)).toVar(), e = q.xy.sub(0.5).abs();
    If(e.x.max(e.y).lessThan(0.499), () => { const lit = float(0).toVar();
      Loop(SPOTS, ({ i }) => { const t = float(i).add(0.5), a = t.mul(2.39996), r = sqrt(t.div(SPOTS)).mul(wide); lit.addAssign(softDepth(depth, SIZE, q.xy.add(vec2(cos(a), sin(a)).mul(r)), q.z)); });
      v.assign(float(1).sub(float(1).sub(lit.div(SPOTS)).mul(dark).mul(smoothstep(0, 0.3, N.normalize().dot(toward))))); }); });
  return v; })();

const lo = new THREE.Vector3(), hi = new THREE.Vector3(), p = new THREE.Vector3(), mid = new THREE.Vector3(), box = new THREE.Box3(), had = [];
export function takeShade(renderer, list, { dir, share, soft }) {
  box.makeEmpty(); for (const { geometry } of list) { const a = geometry.attributes.position, n = a.count; for (let i = 0; i < n; i += 3) box.expandByPoint(p.fromBufferAttribute(a, i)); } if (box.isEmpty()) return endShade();
  box.getCenter(mid); const d = Math.max(0.01, box.getSize(lo).length() / 2) + 0.01; toward.value.set(...dir).normalize();
  // the picture stands still over the dots of its own grid as it follows the sheet, or a long edge would crawl; and it grows by steps
  const half = 1.06 * 1.15 ** Math.ceil(Math.log(d + soft) / Math.log(1.15)), dot = 2 * half / SIZE; cam.up.set(0, 1, 0); if (Math.abs(toward.value.y) > 0.98) cam.up.set(0, 0, 1);
  cam.position.set(0, 0, 0); cam.lookAt(lo.copy(toward.value).negate()); cam.updateMatrixWorld(true); hi.copy(mid).applyQuaternion(cam.quaternion.clone().invert()); hi.x = Math.round(hi.x / dot) * dot; hi.y = Math.round(hi.y / dot) * dot; mid.copy(hi).applyQuaternion(cam.quaternion);
  cam.position.copy(mid).addScaledVector(toward.value, d); cam.left = cam.bottom = -half; cam.right = cam.top = half; cam.near = 0; cam.far = 2 * d; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); plain.makeOrthographic(-half, half, half, -half, 0, 2 * d, THREE.WebGPUCoordinateSystem); M.value.multiplyMatrices(plain, cam.matrixWorldInverse);
  off.value = (OFF + 1.5 * dot) / (2 * d); wide.value = soft / (2 * half); dark.value = share;
  while (had.length < list.length) { const m = new THREE.Mesh(new THREE.BufferGeometry(), solid); m.frustumCulled = false; had.push(m); scene.add(m); } had.forEach((m, i) => { m.visible = i < list.length; if (m.visible) { m.geometry = list[i].geometry; m.material = list[i].sheet ? cutFor(list[i].sheet) : solid; } });
  const was = renderer.getRenderTarget(), mrt = renderer.getMRT(); sideOf(renderer, depth); renderer.setRenderTarget(rt); renderer.setMRT(null); try { renderer.render(scene, cam); } finally { renderer.setRenderTarget(was); renderer.setMRT(mrt); }
}
/** Its shaders made off the frame, before the first sheet flies. */
export async function readyShade(renderer) { if (!renderer.rehearseAsync) return; const g = new THREE.PlaneGeometry(0.1, 0.1), blank = new THREE.DataTexture(new Uint8Array(4).fill(255), 1, 1); blank.needsUpdate = true; await renderer.rehearseAsync(() => { takeShade(renderer, [{ geometry: g, sheet: null }, { geometry: g, sheet: blank }], { dir: [0, 1, 0], share: 0, soft: 0 }); }); }
export function endShade() { dark.value = 0; }

const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), MOST = 0.62;
const shows = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
export const lampsOf = (root) => { const out = []; root.traverse((o) => { if (o.isLight) out.push(o); }); return out; };
export function lampFor(lamps, at, n) {
  let best = null, all = 0; const lum = (l) => l.intensity * (0.2126 * l.color.r + 0.7152 * l.color.g + 0.0722 * l.color.b);
  for (const l of lamps) { if (!(l.intensity > 0) || !shows(l)) continue; l.getWorldPosition(A); let give = 0;
    if (l.isDirectionalLight) { l.target.getWorldPosition(B); A.sub(B).normalize(); give = lum(l) * Math.max(0, A.dot(n)); }
    else if (l.isRectAreaLight || l.isPointLight || l.isSpotLight) { A.sub(at); const d = A.length() || 1; A.divideScalar(d); give = lum(l) * Math.max(0, A.dot(n)) / (d * d); if (l.isRectAreaLight) give *= l.width * l.height * Math.max(0, B.set(0, 0, 1).applyQuaternion(l.getWorldQuaternion(Q)).dot(A)); }   // (an area light shines down its own -z)
    else continue; all += give; if (!best || give > best.give) best = { give, dir: A.clone() }; }
  if (!best || !(best.give > 1e-4)) return { dir: n.clone().add(B.set(0, 1, 0)).normalize(), share: MOST / 2 };   // no lamp reaches it: the open sky does
  return { dir: best.dir, share: MOST * (0.6 + 0.4 * best.give / all) };
}
