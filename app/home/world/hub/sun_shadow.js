// app/home/world/hub/sun_shadow.js: THE BUILDING'S SHADOW, one depth picture of everything that stands in the hub, taken from the sun (or the moon). It is taken
// again only when the light has moved, so a frame only reads it. The shapes themselves throw it: an arch, a rib, a leaf or a panel needs no sum of its own.
//
//   makeSunShadow({ radius, top, size })   radius, top: the casters stand inside this circle round the centre and below this height, metres; size: texels a side
//     .add(object)          its meshes and instanced meshes throw shadow from now on; call it once they are placed. On a mesh:
//                             userData.noShadow   true: it throws none             userData.shadowCut   () -> node, above 0 where the card is solid (a leaf)
//     .draw(renderer, dir)  takes the picture for a light from dir (a unit Vector3 toward it)
//     .tap(P)               TSL: 0..1, one filtered reading: for a march through the air
//     .among(P)             TSL: the same for a P that stands among the casters, inside their circle and under their top: it does not ask whether P is in the picture
//     .spot(P), .reach(d), .amid(q)   TSL: among for a march: where P lies in the picture, how far a step d goes in it (the light's rays are parallel, so every step goes the same way), and
//                             the reading at spot + k reach
//     .at(P)                TSL: 0..1, a soft edge in four readings (kit/shadow.js softDepth), none outside the picture: for a surface. Step P off the surface first (sun.js sunAt does)
//     .over(P, y)           TSL vec2: where (x, z) the light on its way to P comes through the level y, for the picture as it was last taken
//     .soft                 a uniform, metres: how near the edge of a shadow thrown from a level sheet a reading may still be part light
//   Every reading is of the picture's one level, so it may stand in a branch or in a loop whose length differs from pixel to pixel.
//   A point outside the picture is lit. One behind it (sand far down the shadow) is still in the shadow: only its place across the light counts.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { readDepth, softDepth } from '../kit/shadow.js';
import { sideOf } from '../depth.js';
const { Fn, If, Discard, float, vec2, vec3, vec4, uniform, step } = TSL;

export function makeSunShadow({ radius, top, size = 4096 }) {
  if (!(radius > 0) || !(top > 0)) throw new Error(`sun shadow: needs a radius and a height above 0 (${radius}, ${top})`);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); cam.coordinateSystem = THREE.WebGPUCoordinateSystem; const plain = new THREE.Matrix4();   // plain: the camera's matrix for ordinary depth, whichever way the renderer keeps it (depth.js)
  const depth = new THREE.DepthTexture(size, size, THREE.FloatType); depth.compareFunction = THREE.LessEqualCompare; depth.magFilter = depth.minFilter = THREE.LinearFilter;
  const rt = new THREE.RenderTarget(size, size, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthTexture: depth, generateMipmaps: false });
  const scene = new THREE.Scene(), solid = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), cuts = new Map(), M = uniform(new THREE.Matrix4()), lean = uniform(new THREE.Vector2()), soft = uniform(0); solid.colorNode = vec3(0);
  const matOf = (cut) => { if (!cut) return solid; if (!cuts.has(cut)) { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.colorNode = Fn(() => { If(cut().lessThan(0), () => { Discard(); }); return vec3(0); })(); cuts.set(cut, m); } return cuts.get(cut); };

  const add = (obj) => { obj.updateWorldMatrix(true, true);
    obj.traverse((o) => { if (!o.isMesh || o.userData.noShadow) return; const m = matOf(o.userData.shadowCut); let p;
      if (o.isInstancedMesh) { p = new THREE.InstancedMesh(o.geometry, m, o.count); p.instanceMatrix = o.instanceMatrix; } else p = new THREE.Mesh(o.geometry, m);
      p.matrixAutoUpdate = false; p.matrix.copy(o.matrixWorld); p.frustumCulled = false; scene.add(p); }); };

  // the picture fitted to the casters' cylinder as the light sees it: a low sun sees it as a thin band, so its texels go where they count
  const at0 = new THREE.Vector3(0, top / 2, 0), up = new THREE.Vector3(), info = { texel: [0, 0], draws: 0 };
  // draw(renderer, dir)          the picture taken and shown
  // draw(renderer, dir, true)    the next one, taken out of sight: nothing that is drawn reads it until bring(renderer) has the card copy it over the one shown. False: there is none
  let back = null, next = null;
  const draw = (renderer, dir, aside = false) => {
    if (aside && !back) { const t = depth.clone(); back = { depth: t, rt: new THREE.RenderTarget(size, size, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthTexture: t, generateMipmaps: false }) }; }
    const s = Math.min(1, Math.abs(dir.y)), c = Math.sqrt(1 - s * s), w = radius, h = radius * s + top / 2 * c + 0.5, d = radius * c + top / 2 * s + 0.5;
    cam.left = -w; cam.right = w; cam.top = h; cam.bottom = -h; cam.near = 0; cam.far = 2 * d; cam.updateProjectionMatrix(); plain.makeOrthographic(-w, w, h, -h, 0, 2 * d, THREE.WebGPUCoordinateSystem);
    cam.position.copy(at0).addScaledVector(dir, d); cam.up.copy(s > 0.999 ? up.set(0, 0, 1) : up.set(0, 1, 0)); cam.lookAt(at0); cam.updateMatrixWorld(true);
    const m = new THREE.Matrix4().multiplyMatrices(plain, cam.matrixWorldInverse), texel = [2 * w / size, 2 * h / size], to = aside ? back : { depth, rt }; info.draws++;
    const say = () => { M.value.copy(m); info.texel = texel; lean.value.set(dir.x, dir.z).divideScalar(Math.max(s, 1e-3)); soft.value = 2 * Math.max(texel[0], texel[1] / Math.max(s, 1e-3)); };   // two texels, laid out along the light
    if (aside) next = say; else { next = null; say(); }
    const was = renderer.getRenderTarget(), mrt = renderer.getMRT(); sideOf(renderer, to.depth); renderer.setRenderTarget(to.rt); renderer.setMRT(null);
    try { renderer.render(scene, cam); } finally { renderer.setRenderTarget(was); renderer.setMRT(mrt); } };
  const bring = (renderer) => { if (!next) return false; renderer.copyTextureToTexture(back.depth, depth); next(); next = null; return true; };

  const place = (P) => { const k = M.mul(vec4(P, 1)); return vec3(k.x.mul(0.5).add(0.5), float(0.5).sub(k.y.mul(0.5)), k.z.sub(0.0004).min(0.99999)); };
  const inside = (q) => { const e = q.xy.sub(0.5).abs(); return step(e.x.max(e.y), 0.4985).mul(step(0, q.z)); };
  const read = (uv, z) => readDepth(depth, uv, z);
  const tap = (P) => { const q = place(P); return float(1).sub(float(1).sub(read(q.xy, q.z)).mul(inside(q))); };
  const among = (P) => { const q = place(P); return read(q.xy, q.z); };
  const spot = (P) => { const k = M.mul(vec4(P, 1)); return vec3(k.x.mul(0.5).add(0.5), float(0.5).sub(k.y.mul(0.5)), k.z.sub(0.0004)); }, reach = (d) => { const k = M.mul(vec4(d, 0)); return vec3(k.x.mul(0.5), k.y.mul(-0.5), k.z); }, amid = (q) => read(q.xy, q.z.min(0.99999));
  const over = (P, y) => P.xz.add(vec2(lean).mul(float(y).sub(P.y)));
  const at = (P) => Fn(() => { const q = place(P).toVar(), v = float(1).toVar(); If(inside(q).greaterThan(0), () => { v.assign(softDepth(depth, size, q.xy, q.z)); }); return v; })();
  return { add, draw, bring, tap, among, spot, reach, amid, at, over, soft, info: () => ({ size, texel: info.texel.map((t) => +t.toFixed(4)), draws: info.draws, casters: scene.children.length }),
    dispose: () => { rt.dispose(); depth.dispose(); if (back) { back.rt.dispose(); back.depth.dispose(); } solid.dispose(); for (const m of cuts.values()) m.dispose(); } };
}
