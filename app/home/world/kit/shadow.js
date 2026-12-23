// app/home/world/kit/shadow.js: A PLACE'S OWN SUN SHADOW. One depth picture of the pieces that stand together, taken from the sun, kept until the sun moves:
// a frame only reads it, so a still place costs nothing to shade. The land's far shadows (the canyon walls) are the land's own (light.js shadeOf).
//
//   makeShadow({ center, radius, size })   center a Vector3 or [x, y, z], radius m: everything that throws or takes this shadow stands inside; size texels a side
//                    lamps [{ at: [x, y, z], colour: [r, g, b], power, reach m }], up to 12: they light the place's surfaces after dusk, without shadows
//     .pools(heightAt, light)   the lamps' light on the land itself
//     .add(object)    its meshes and instanced meshes throw shadow (the near level only of a piece with two); call it once the object is placed
//     .at(P, N)       TSL: 1 in the sun, 0 in shadow
//     .draw(renderer, toSun)   takes the whole picture; the kit calls it (index.js), never inside a frame
//     .drawNew(renderer, toSun)   one slice (SLICE) of what was added since: it goes into the picture that is there, or begins one. async: its pipelines are built
//                      first. .fresh() says whether there is any left. So an area that comes in is drawn over several frames, and nothing else is drawn again for it
//     .ground(heightAt, light, { feet }) a mesh laid over the land that darkens it where the shadow falls: the land's own material need not know of the place;
//                      feet: what stands on it, darkened round (a contact shadow)
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
const { Fn, float, vec2, vec3, uniform, texture, positionWorld, normalWorld, normalize, dot, smoothstep, mix, step, length } = TSL;

// a square of the land's own heights round a point, lifted clear of it, its uv in metres
export function landPatch(heightAt, cx, cz, radius, cell, lift) {
  const n = Math.max(1, Math.ceil(2 * radius / cell)), g = new THREE.PlaneGeometry(2 * radius, 2 * radius, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz, y = heightAt(x, z); if (!Number.isFinite(y)) throw new Error(`kit: the land has no height at ${x}, ${z}`); p.setXYZ(i, x, y + lift, z); u.setXY(i, x, -z); }
  g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}

const SLICE = { tris: 400e3, draws: 40 };   // at most this much of a new picture in one frame (one piece may be more)
const trisOf = (o) => { const g = o.geometry, n = g.index ? g.index.count : g.attributes.position.count; return n / 3 * (o.isInstancedMesh ? o.count : 1); };

export function makeShadow({ center, radius, size = 2048, lamps = [] }) {
  if (lamps.length > 12) throw new Error(`kit shadow: ${lamps.length} lamps in one place (12 at most: split the place, or let the far ones only glow)`);
  const c = Array.isArray(center) ? new THREE.Vector3(...center) : center.clone();
  if (![c.x, c.y, c.z, radius].every(Number.isFinite) || !(radius > 0)) throw new Error('kit shadow: needs a finite centre and a radius above 0');
  const cam = new THREE.OrthographicCamera(-radius, radius, radius, -radius, 0, radius * 2);
  cam.coordinateSystem = THREE.WebGPUCoordinateSystem; cam.updateProjectionMatrix();
  const depth = new THREE.DepthTexture(size, size, THREE.FloatType); depth.compareFunction = THREE.LessEqualCompare; depth.magFilter = depth.minFilter = THREE.LinearFilter;
  const rt = new THREE.RenderTarget(size, size, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthTexture: depth, generateMipmaps: false });
  const scene = new THREE.Scene(), mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); mat.colorNode = vec3(0);
  const M = uniform(new THREE.Matrix4()), on = uniform(0), toSun = uniform(new THREE.Vector3(0, 1, 0)), texel = 2 * radius / size;
  let fresh = [], begun = false;   // the pieces not in the picture yet; whether there is a picture

  const add = (obj) => { obj.updateWorldMatrix(true, true);
    const walk = (o) => {
      if (o.isLOD) { if (o.levels[0]) walk(o.levels[0].object); return; }
      if (o.isMesh && !o.userData.noShadow) { let p;
        if (o.isInstancedMesh) { p = new THREE.InstancedMesh(o.geometry, mat, o.count); p.instanceMatrix = o.instanceMatrix; } else p = new THREE.Mesh(o.geometry, mat);
        p.matrixAutoUpdate = false; p.matrix.copy(o.matrixWorld); p.frustumCulled = false; scene.add(p); fresh.push(p); }
      o.children.forEach(walk); };
    walk(obj); };

  const at = (P, N) => {
    // stepped off the surface along its normal, more where the sun grazes it, so a face does not shade itself in stripes
    const nl = dot(N, toSun).max(0), Q = P.add(N.mul(float(1).sub(nl).mul(1.6).add(0.5).mul(texel))), k = M.mul(TSL.vec4(Q, 1));
    const p = vec2(k.x.mul(0.5).add(0.5), float(0.5).sub(k.y.mul(0.5))), z = k.z.sub(0.0004);
    let sum = float(0); const R = 1.25 / size;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) sum = sum.add(texture(depth, p.add(vec2(i * R, j * R))).compare(z));
    const e = p.sub(0.5).abs(), inside = step(e.x.max(e.y), 0.495).mul(step(k.z, 1)).mul(step(0, k.z));
    return mix(float(1), sum.div(9), inside.mul(on)); };

  const take = (renderer, clear) => { const was = renderer.getRenderTarget(), mrt = renderer.getMRT(), auto = renderer.autoClear; renderer.setRenderTarget(rt); renderer.setMRT(null); renderer.autoClear = clear;
    try { renderer.render(scene, cam); } finally { renderer.setRenderTarget(was); renderer.setMRT(mrt); renderer.autoClear = auto; } };
  // the camera to the sun; false where the sun is down and there is nothing to draw
  const aim = (sun) => { toSun.value.copy(sun); on.value = sun.y > -0.02 ? 1 : 0; if (!on.value) return false;
    cam.position.copy(c).addScaledVector(sun, radius); cam.up.set(0, Math.abs(sun.y) > 0.99 ? 0 : 1, Math.abs(sun.y) > 0.99 ? 1 : 0); cam.lookAt(c); cam.updateMatrixWorld(true);
    M.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); return true; };
  const draw = (renderer, sun) => { fresh = []; begun = aim(sun); if (begun) take(renderer, true); };
  const drawNew = async (renderer, sun) => { const first = !begun; if (first && !aim(sun)) { fresh = []; return; }
    const part = []; let tris = 0; while (fresh.length && part.length < SLICE.draws && (!part.length || tris + trisOf(fresh[0]) <= SLICE.tris)) { tris += trisOf(fresh[0]); part.push(fresh.shift()); }
    const only = () => { for (const o of scene.children) o.visible = false; for (const o of part) o.visible = true; try { take(renderer, first); } finally { for (const o of scene.children) o.visible = true; } };
    begun = true; if (renderer.rehearseAsync) await renderer.rehearseAsync(only); only(); };

  // the lamps: on as the sky darkens (night 0.35 to 0.8), falling off to nothing at their reach. land: the share of its power a lamp gives the ground, for one turned at a wall
  const lampsOn = (P, N, U, onLand = false) => { let sum = vec3(0); if (!lamps.length) return sum;
    for (const l of lamps) { const v = vec3(...l.at).sub(P), d = length(v), k = smoothstep(l.reach, 0, d); sum = sum.add(vec3(...(l.colour || [1, 0.72, 0.42])).mul((l.power || 1) * (onLand ? l.land ?? 1 : 1)).mul(k.mul(k)).mul(dot(N, v.div(d.max(0.01))).mul(0.8).add(0.2).max(0)).div(d.mul(d).mul(0.06).add(1))); }
    return sum.mul(smoothstep(0.35, 0.8, U.night)); };
  const owned = [];
  const pools = (heightAt, light, { step: cell = Math.max(0.5, radius / 48) } = {}) => {
    const g = landPatch(heightAt, c.x, c.z, radius, cell, 0.05), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, blending: THREE.AdditiveBlending });
    m.setupEnvironment = () => null; m.colorNode = Fn(() => lampsOn(positionWorld, normalize(normalWorld), light.U, true).mul(smoothstep(0.6, 0.85, normalize(normalWorld).y)).mul(vec3(0.6, 0.33, 0.19)).mul(float(1).sub(light.haze(positionWorld))))();
    const mesh = new THREE.Mesh(g, m); mesh.name = 'kit-lamps-on-land'; mesh.renderOrder = 2; mesh.userData.noShadow = true; owned.push(g, m); return mesh; };

  const ground = (heightAt, light, { step: cell = Math.max(0.5, radius / 48), lift = 0.04, fade = 0.8, feet = [] } = {}) => {
    const g = landPatch(heightAt, c.x, c.z, radius, cell, lift);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.MultiplyBlending, premultipliedAlpha: true });
    m.setupEnvironment = () => null;
    m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), U = light.U, land = light.shadeOf ? light.shadeOf(P) : vec2(1, 1);
      // what the ground keeps when its sun is taken: its sky light over all its light
      const amb = vec3(U.oAmb).mul(land.y), sunE = vec3(U.sunCol).mul(U.oSun).mul(dot(N, vec3(U.toSun)).max(0)).mul(land.x), keep = amb.div(amb.add(sunE).max(0.0001));
      const off = float(1).sub(at(P, N)).mul(smoothstep(radius, radius * fade, length(P.xz.sub(vec2(c.x, c.z))))).mul(float(1).sub(light.haze(P)));
      // where a piece meets the ground the sky is half hidden: feet [{ x, z, r }] round, or [{ x, z, w, d, yaw }] a box
      let open = float(1); for (const f of feet) { const q = P.xz.sub(vec2(f.x, f.z)); let d;
        if (f.r) d = length(q).sub(f.r); else { const s = Math.sin(f.yaw || 0), k = Math.cos(f.yaw || 0), e = vec2(q.x.mul(k).sub(q.y.mul(s)).abs().sub(f.w / 2), q.x.mul(s).add(q.y.mul(k)).abs().sub(f.d / 2)); d = length(e.max(0)); }
        open = open.mul(float(1).sub(TSL.exp(d.max(0).mul(-1 / (f.reach || 0.7))).mul(0.5))); }
      return mix(vec3(1), keep, off).mul(mix(float(1), open, float(1).sub(light.haze(P)))); })();
    const mesh = new THREE.Mesh(g, m); mesh.name = 'kit-shadow-on-land'; mesh.renderOrder = 1; mesh.userData.noShadow = true; owned.push(g, m); return mesh; };

  const dispose = () => { rt.dispose(); depth.dispose(); mat.dispose(); owned.forEach((o) => o.dispose()); };
  return { add, at, draw, drawNew, fresh: () => fresh.length > 0, ground, pools, lampsOn, lamps, dispose, center: c, radius, texel, bytes: size * size * 5 };
}
