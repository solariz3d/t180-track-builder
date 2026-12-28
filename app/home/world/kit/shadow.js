// app/home/world/kit/shadow.js: A PLACE'S OWN SUN SHADOW. One depth picture of the pieces that stand together, taken from the sun, kept until the sun moves:
// a frame only reads it, so a still place costs nothing to shade. The land's far shadows (the canyon walls) are the land's own (light.js shadeOf).
//
//   makeShadow({ center, radius, size })   center a Vector3 or [x, y, z], radius m: everything that throws or takes this shadow stands inside; size texels a side
//                    lamps [{ at: [x, y, z], colour: [r, g, b], power, reach m }], up to 12: they light the place's surfaces after dusk, without shadows
//     .pools(heightAt, light, { skip })   the lamps' light on the land itself. skip [{ x, z, w, d, yaw }], for this and for .ground: floors laid over the land, in the
//                      world, which take the lamps and the shadow themselves: the sheet lays nothing on them. heightAt is the land's own height, under a floor too
//     .add(object)    its meshes and instanced meshes throw shadow (the near level only of a piece with two); call it once the object is placed
//     .at(P, N)       TSL: 1 in the sun, 0 in shadow
//     .draw(renderer, toSun)   takes the whole picture; the kit calls it (index.js), never inside a frame
//     .drawNew(renderer, toSun, nextFrame)   one slice (SLICE) of what was added since: it goes into the picture that is there, or begins one. async: its pieces are made
//                      ready one by one (their shaders, pipelines and buffers), and drawn in the frame after, which nextFrame() waits for. .fresh() says whether there is
//                      any left. So an area that comes in is drawn over several frames, and nothing else is drawn again for it
//     .seen()         may any of this picture be in view now? (watcher.camera, below; yes where there is none)
//     .ground(heightAt, light, { feet }) a mesh laid over the land that darkens it where the shadow falls: the land's own material need not know of the place;
//                      feet: what stands on it, darkened round (a contact shadow). afar true: for a sheet seen from a kilometre and more. A shadow takes light from the
//                      ground and none from the haze before it, and by night that haze is the brighter of the two
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { bound } from './reads.js';
import { shadowDepth, sideOf } from '../depth.js';
import { ROW } from './worn.js';
import { mayGo } from '../letgo.js';
const { Fn, If, Loop, float, uint, vec2, vec3, uniform, texture, positionWorld, normalWorld, normalize, dot, smoothstep, mix, step, length, floor, fract } = TSL;

// ONE READING of a depth picture at uv: 0..1, how much of the four texels round it lies no nearer the light than z. three writes textureSampleCompare, which WGSL allows only
// where every pixel goes the same way; a picture has one level, so the read that names it gives the same number, and may stand in a branch or a loop. z: by the camera's ordinary matrix,
// whichever way the renderer keeps its depth (depth.js)
// (depth: a picture, or a node that holds one)
export const readDepth = (depth, uv, z) => { const t = (depth.isNode ? depth.sample(uv) : texture(depth, uv)).compare(shadowDepth(depth.isNode ? depth.value : depth, z)), write = t.generateSnippet; t.generateSnippet = function (...a) { return write.apply(this, a).replace('textureSampleCompare(', 'textureSampleCompareLevel('); }; return t; };
// A SOFT EDGE IN FOUR READINGS, for a picture size texels a side; call it inside a Fn. Each reading is set between two texels so that the card's own mixing gives them their shares: along a side
// the four texels round the place count (1 - s, 1, 1, s) / 3, s the way from the second to the third. They add up to one, their middle is the place itself and each comes in from nought, so nothing
// steps or crawls. Nine readings 1.25 to 1.4 texels apart made the edge 2.9 texels wide, this makes it 2.4. Do not widen it by other shares: what these four texels lose too fast shows as teeth
export const softDepth = (depth, size, uv, z) => { const t = uv.mul(size).sub(0.5).toVar(), s = fract(t).toVar(), b = floor(t).toVar(), w = s.add(1).div(3).toVar();
  const p0 = b.sub(0.5).add(float(1).div(s.negate().add(2))).div(size).toVar(), p1 = b.add(1.5).add(s.div(s.add(1))).div(size).toVar();
  return mix(mix(readDepth(depth, p0, z), readDepth(depth, vec2(p1.x, p0.y), z), w.x), mix(readDepth(depth, vec2(p0.x, p1.y), z), readDepth(depth, p1, z), w.x), w.y); };

// the points of a square round a place that fall on the land's own: its points stand 20, 10, 5 or 2.5 m apart, counted from the middle of the world, so a step is
// rounded down to one of those or a half, a quarter of the last. Where the step is no wider than the land's there, a sheet on these points lies along the land
// exactly. On any others the land stands over it between them, and close to the eye the sheet is cut off there.
export function patchGrid(cx, cz, radius, cell) {
  if (!(cell > 0 && radius > 0)) throw new Error(`kit: a patch ${radius} m wide in steps of ${cell} m`);
  const step = 20 / 2 ** Math.max(0, Math.ceil(Math.log2(20 / cell) - 1e-9)), lo = (c) => Math.floor((c - radius) / step), x0 = lo(cx), z0 = lo(cz);
  return { step, x0: x0 * step, z0: z0 * step, nx: Math.ceil((cx + radius) / step) - x0, nz: Math.ceil((cz + radius) / step) - z0 };
}
// the land's heights on that grid, taken ahead a few rows at a time (await rest() between): what comes back answers for the grid's own points alone, and laying the sheet then asks nothing of the land
export async function heightsAhead(heightAt, cx, cz, radius, cell, rest) {
  const { step, x0, z0, nx, nz } = patchGrid(cx, cz, radius, cell), n = nx + 1, h = new Float64Array(n * (nz + 1));
  for (let j = 0; j <= nz; j++) { if (j % 4 === 0) await rest(); for (let i = 0; i < n; i++) h[j * n + i] = heightAt(x0 + i * step, z0 + j * step); }
  return (x, z) => h[Math.round((z - z0) / step) * n + Math.round((x - x0) / step)];
}
// a square of the land's own heights round a point, lifted clear of it, its uv in metres. Its quads are split the way the land's are
export function landPatch(heightAt, cx, cz, radius, cell, lift) {
  const { step, x0, z0, nx, nz } = patchGrid(cx, cz, radius, cell), V = nx + 1, count = V * (nz + 1), pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2), ix = new Uint32Array(nx * nz * 6), g = new THREE.BufferGeometry();
  for (let i = 0; i < count; i++) { const x = x0 + (i % V) * step, z = z0 + Math.floor(i / V) * step, y = heightAt(x, z); if (!Number.isFinite(y)) throw new Error(`kit: the land has no height at ${x}, ${z}`); pos[3 * i] = x; pos[3 * i + 1] = y + lift; pos[3 * i + 2] = z; uv[2 * i] = x; uv[2 * i + 1] = -z; }
  for (let j = 0, i = 0, o = 0; j <= nz; j++) for (let k = 0; k <= nx; k++, i++) {
    const a = k ? i - 1 : i, b = k < nx ? i + 1 : i, c = j ? i - V : i, d = j < nz ? i + V : i, gx = (pos[3 * b + 1] - pos[3 * a + 1]) / ((b - a) * step), gz = (pos[3 * d + 1] - pos[3 * c + 1]) / ((d - c) / V * step), l = Math.sqrt(gx * gx + 1 + gz * gz);
    nor[3 * i] = -gx / l; nor[3 * i + 1] = 1 / l; nor[3 * i + 2] = -gz / l;
    if (k < nx && j < nz) { ix[o++] = i; ix[o++] = i + V; ix[o++] = i + 1; ix[o++] = i + V; ix[o++] = i + V + 1; ix[o++] = i + 1; } }
  for (const [n, a, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(n, new THREE.BufferAttribute(a, size)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return bound(g);
}

// THE READINGS, for a place's own numbers or for those of whichever place a material belongs to (worn.js). of(): asked inside the shader { toSun, on, texel, size, M, picture }, and { n, always, lamp(i) }
// other: what is read where this picture ends, a function; so of several pictures, the finest first, a dot reads one
export const readAt = (P, N, of, other = null) => Fn(() => { const { toSun, on, texel, size, M, picture } = of();
  // stepped off the surface along its normal, more where the sun grazes it, so a face does not shade itself in stripes
  const nl = dot(N, toSun).max(0), Q = P.add(N.mul(float(1).sub(nl).mul(1.6).add(0.5).mul(texel))), k = M.mul(TSL.vec4(Q, 1)).toVar();
  const p = vec2(k.x.mul(0.5).add(0.5), float(0.5).sub(k.y.mul(0.5))).toVar(), z = k.z.sub(0.0004);
  const e = p.sub(0.5).abs(), inside = step(e.x.max(e.y), 0.495).mul(step(k.z, 1)).mul(step(0, k.z)), v = float(1).toVar();
  const read = If(inside.mul(on).greaterThan(0), () => { v.assign(softDepth(picture, size, p, z)); }); if (other) read.Else(() => { v.assign(other()); });   // outside the picture, or with no sun, there is nothing to read
  return v; })();
export const readLamps = (P, N, U, of) => Fn(() => { const { n, always, lamp } = of(), sum = vec3(0).toVar(), dusk = smoothstep(0.35, 0.8, U.night).toVar();
  If(dusk.add(always).greaterThan(0), () => { Loop({ start: uint(0), end: n, type: 'uint', condition: '<' }, ({ i }) => {
    const a = lamp(i.mul(2)).toVar(), b = lamp(i.mul(2).add(1)).toVar(), v = a.xyz.sub(P).toVar(), d = length(v).toVar(), k = smoothstep(a.w, 0, d).toVar();
    sum.addAssign(b.xyz.mul(k.mul(k)).mul(dot(N, v.div(d.max(0.01))).mul(0.8).add(0.2).max(0)).div(d.mul(d).mul(0.06).add(1)).mul(mix(b.w, float(1), dusk))); }); });
  return sum; })();

// at most this much of a new picture in one frame (one piece may be more): ms of making its pieces ready, by the clock, and what the card is then given to draw.
// The kit works only once the hub is shown, beside its frames, so a slice is a small part of one
const SLICE = { ms: 1, tris: 100e3, draws: 16 };
const BLACK = vec3(0);   // one node for every shadow's material, so that they can share a shader
const trisOf = (o) => { const g = o.geometry, n = g.index ? g.index.count : g.attributes.position.count; return n / 3 * (o.isInstancedMesh ? o.count : 1); };

// WHEN A PICTURE IS TAKEN AGAIN because the sun has moved: a new one moves every edge in it at once. Outside the idle shots that is done at STEP. In a shot it is done where it is not in
// view; one that is in view waits for a shot that does not show it, unless it is LATE by then: such a one is taken in the first moments after a cut, when everything is new anyway.
// lag: degrees the sun has moved since it was taken; cut: ms since the last cut
export const STEP = 0.15, LATE = 1, FIRST = 1500, watcher = { camera: null };   // camera: the one that draws the hub (hub/sun.js gives it)
export const due = (lag, { shot, seen, cut }) => lag >= STEP && (!shot || !seen() || (lag >= LATE && cut < FIRST));

export const standing = new Set();   // every shadow that has lamps, while it stands: { lamps, center }, for whoever writes the world for the game (src/export/worldfx.js)
let pictures = 0;   // how many depth pictures were made
export function makeShadow({ center, radius, size = 2048, lamps = [], back = 0 }) {   // back, m: how much further toward the sun than its radius a thing may stand and still throw into it (a tall one beside a small picture, a low sun)
  if (lamps.length > 12) throw new Error(`kit shadow: ${lamps.length} lamps in one place (12 at most: split the place, or let the far ones only glow)`);
  const c = Array.isArray(center) ? new THREE.Vector3(...center) : center.clone();
  if (![c.x, c.y, c.z, radius].every(Number.isFinite) || !(radius > 0)) throw new Error('kit shadow: needs a finite centre and a radius above 0');
  const cam = new THREE.OrthographicCamera(-radius, radius, radius, -radius, -back, radius * 2);
  cam.coordinateSystem = THREE.WebGPUCoordinateSystem; cam.updateProjectionMatrix(); const plain = cam.projectionMatrix.clone();   // three may turn the camera's own round as it draws (depth.js)
  const depth = new THREE.DepthTexture(size, size, THREE.FloatType); depth.compareFunction = THREE.LessEqualCompare; depth.magFilter = depth.minFilter = THREE.LinearFilter;
  depth.version = ++pictures;   // three puts another picture in a material's place only where this number is another one, and every picture that is drawn into has 0 (Bindings._update, Textures.updateTexture)
  const rt = new THREE.RenderTarget(size, size, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthTexture: depth, generateMipmaps: false });
  const scene = new THREE.Scene(), mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); mat.colorNode = BLACK;
  // where it lies and whether it is on: the same for every surface that reads it, so they are sent once a render and not once for each thing drawn
  // (its sizes too: a number written into the text makes one more shader to build for each place, where the places could share one)
  const once = (v, type) => uniform(v, type).setGroup(TSL.renderGroup), M = once(new THREE.Matrix4()), on = once(0), toSun = once(new THREE.Vector3(0, 1, 0)), texel = 2 * radius / size, texelOf = once(texel), sizeOf = once(size);
  let fresh = [], begun = false, gone = false;   // the pieces not in the picture yet; whether there is a picture; whether it was disposed

  // a shape as the shadow needs it: the same buffers, by their position and normal alone. three writes a shader for each instanced mesh whose shape names more than
  // seven attributes (green.js), and a plant's names nine: so each plant's shadow was a shader of its own, built in the frame that drew it. With two names all share one
  const bare = new Map(), bareOf = (g) => { if (g.isInstancedBufferGeometry) return g; if (!bare.has(g)) { const b = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) if (g.attributes[k]) b.setAttribute(k, g.attributes[k]);
    if (g.index) b.setIndex(g.index); b.drawRange = g.drawRange; b.boundingSphere = g.boundingSphere; bare.set(g, b); } return bare.get(g); };
  const add = (obj) => { obj.updateWorldMatrix(true, true);
    const walk = (o) => {
      if (o.isLOD) { if (o.levels[0]) walk(o.levels[0].object); return; }
      if (o.isMesh && !o.userData.noShadow) { let p;
        if (o.isInstancedMesh) { p = new THREE.InstancedMesh(bareOf(o.geometry), mat, o.count); p.instanceMatrix = o.instanceMatrix; } else p = new THREE.Mesh(bareOf(o.geometry), mat);
        p.matrixAutoUpdate = false; p.matrix.copy(o.matrixWorld); p.frustumCulled = false; scene.add(p); fresh.push(p); }
      o.children.forEach(walk); };
    walk(obj); };

  const at = (P, N, other = null) => readAt(P, N, () => ({ toSun, on, texel: texelOf, size: sizeOf, M, picture: depth }), other);
  // the same numbers as a row of the kit's list (worn.js), told again each time the picture is aimed
  let told = null; const rows = () => { const r = new Float32Array(ROW * 4), always = lamps.some((l) => l.always) ? 1 : 0; r.set(M.value.elements); r.set([...toSun.value.toArray(), on.value, texel, size, lamps.length, always], 16); lamps.forEach((l, i) => r.set(lampRow(l, false), 24 + i * 8)); return r; };

  const take = (renderer, clear) => { const was = renderer.getRenderTarget(), mrt = renderer.getMRT(), auto = renderer.autoClear; sideOf(renderer, depth); renderer.setRenderTarget(rt); renderer.setMRT(null); renderer.autoClear = clear;
    try { renderer.render(scene, cam); } finally { renderer.setRenderTarget(was); renderer.setMRT(mrt); renderer.autoClear = auto; } };
  // the camera to the sun; false where the sun is down and there is nothing to draw
  const aim = (sun) => { toSun.value.copy(sun); on.value = sun.y > -0.02 ? 1 : 0; if (!on.value) { if (told) told(); return false; }
    cam.position.copy(c).addScaledVector(sun, radius); cam.up.set(0, Math.abs(sun.y) > 0.99 ? 0 : 1, Math.abs(sun.y) > 0.99 ? 1 : 0); cam.lookAt(c); cam.updateMatrixWorld(true);
    M.value.multiplyMatrices(plain, cam.matrixWorldInverse); if (told) told(); return true; };
  const draw = (renderer, sun) => { fresh = []; begun = aim(sun); if (begun) take(renderer, true); };
  const drawNew = async (renderer, sun, nextFrame = async () => {}) => { const first = !begun; if (first && !aim(sun)) { fresh = []; return; }
    const only = (some, clear) => { for (const o of scene.children) o.visible = false; for (const o of some) o.visible = true; try { take(renderer, clear); } finally { for (const o of scene.children) o.visible = true; } };
    // a rehearsal draws what is ready at once, so the slice's own drawing waits for the next frame: the two together were twice a slice in one
    const part = [], t0 = performance.now(); let tris = 0; begun = true;
    while (fresh.length && part.length < SLICE.draws && (!part.length || (tris + trisOf(fresh[0]) <= SLICE.tris && performance.now() - t0 < SLICE.ms))) { const o = fresh.shift(); tris += trisOf(o); part.push(o);
      if (renderer.rehearseAsync) { await renderer.rehearseAsync(() => only([o], first && part.length === 1)); if (gone) return; } }
    if (part.length && renderer.rehearseAsync) { await nextFrame(); if (gone) return; }
    only(part, first); };

  // what the picture covers is a box of twice the radius a side: the ball round it against the four sides of the camera's view, and against what lies behind it
  const eye = new THREE.Vector3(), seen = () => { const cam = watcher.camera; if (!cam) return true; const R = radius * Math.sqrt(3) + back, p = cam.projectionMatrix.elements, kx = 1 / p[0], ky = 1 / p[5]; eye.copy(c).applyMatrix4(cam.matrixWorldInverse);
    return -eye.z > -R && (Math.abs(eye.x) + eye.z * kx) / Math.hypot(1, kx) < R && (Math.abs(eye.y) + eye.z * ky) / Math.hypot(1, ky) < R; };

  // the lamps: on as the sky darkens (night 0.35 to 0.8), or at any hour (always, for one under the ground: so many times its power by day, when the eye is set for the sun), falling off to nothing at their reach. land: the share of its power a lamp gives the ground, for one turned at a wall
  // They are read from a list and not written out one by one, so every place shares one shader whatever stands in it, and a list that is dark is passed over whole
  const lampRow = (l, onLand) => { const k = (l.power || 1) * (onLand ? l.land ?? 1 : 1); return [...l.at, l.reach, ...(l.colour || [1, 0.72, 0.42]).map((v) => v * k), l.always ? Number(l.always) : 0]; };   // (always: true counts as once its power)
  const lists = [], lampList = (onLand) => { if (lists[+onLand]) return lists[+onLand]; const n = Math.max(1, lamps.length), a = new THREE.StorageBufferAttribute(new Float32Array(n * 8), 4);
    lamps.forEach((l, i) => a.array.set(lampRow(l, onLand), i * 8));
    return (lists[+onLand] = { a, of: TSL.storage(a, 'vec4', 2 * n).toReadOnly(), n: once(lamps.length, 'uint'), always: once(lamps.some((l) => l.always) ? 1 : 0) }); };
  const lampsOn = (P, N, U, onLand = false) => { const L = lampList(onLand); return readLamps(P, N, U, () => ({ n: L.n, always: L.always, lamp: (i) => L.of.element(i) })); };
  const owned = [];
  // 1 on the land, 0 on a floor laid over it: skip [{ x, z, w, d, yaw }] in the world, a floor's own x turned from the world's by yaw as a foot's is (ground, below)
  // things that lie on the land, two rows each: x, z, half their width, half their depth; the sine and cosine of their yaw, and what else is said of one. Read in a loop, as the lamps are
  const listOf = (things, more) => { const a = new THREE.StorageBufferAttribute(new Float32Array(Math.max(1, things.length) * 8), 4), n = TSL.uniform(things.length, 'uint'), of = TSL.storage(a, 'vec4', Math.max(1, things.length) * 2).toReadOnly(); owned.push(a);
    things.forEach((f, i) => a.array.set([f.x, f.z, (f.w || 0) / 2, (f.d || 0) / 2, Math.sin(f.yaw || 0), Math.cos(f.yaw || 0), ...more(f)], i * 8));
    return (P, one) => Loop({ start: uint(0), end: n, type: 'uint', condition: '<' }, ({ i }) => { const r = of.element(i.mul(2)).toVar(), s = of.element(i.mul(2).add(1)).toVar(), q = P.xz.sub(r.xy).toVar(); one(q, vec2(q.x.mul(s.y).sub(q.y.mul(s.x)).abs().sub(r.z), q.x.mul(s.x).add(q.y.mul(s.y)).abs().sub(r.w)).toVar(), s); }); };
  const clearing = (skip) => { const each = listOf(skip, () => [0, 0]); return (P) => { const k = float(1).toVar(); each(P, (q, e) => { k.mulAssign(smoothstep(-0.02, 0, e.x.max(e.y))); }); return k; }; };
  let given = false; const pools = (heightAt, light, { step: cell = Math.max(0.5, radius / 48), skip = [] } = {}) => {
    if (light.yard) { const none = new THREE.Group(); none.name = 'kit-lamps-on-land'; if (!given && lamps.length) { given = true; owned.push({ dispose: light.yard.add(lamps.map((l) => ({ ...l, power: (l.power || 1) * (l.land ?? 1) }))) }); } return none; }   // the land takes them itself
    const g = mayGo(landPatch(heightAt, c.x, c.z, radius, cell, 0.05)), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, blending: THREE.AdditiveBlending });
    const clearOf = clearing(skip); m.setupEnvironment = () => null; m.colorNode = Fn(() => { const on = lampsOn(positionWorld, normalize(normalWorld), light.U, true).mul(smoothstep(0.6, 0.85, normalize(normalWorld).y)).mul(vec3(0.6, 0.33, 0.19)).mul(float(1).sub(light.haze(positionWorld))); return on.mul(clearOf(positionWorld)); })();
    const mesh = new THREE.Mesh(g, m); mesh.name = 'kit-lamps-on-land'; mesh.renderOrder = 2; mesh.userData.noShadow = true; owned.push(g, m); return mesh; };

  const ground = (heightAt, light, { step: cell = Math.max(0.5, radius / 48), lift = 0.04, fade = 0.8, feet = [], afar = false, skip = [] } = {}) => {
    const g = mayGo(landPatch(heightAt, c.x, c.z, radius, cell, lift));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.MultiplyBlending, premultipliedAlpha: true });
    // feet: a round one by its radius, a box by its half sides (radius 0)
    const clearOf = clearing(skip), standing = listOf(feet, (f) => [f.r || 0, 1 / (f.reach || 0.7)]), own = TSL.uniform(new THREE.Vector4(c.x, c.z, radius, radius * fade));
    m.setupEnvironment = () => null;
    m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), U = light.U, land = light.shadeOf ? light.shadeOf(P) : vec2(1, 1);
      // what the ground keeps when its sun is taken: its sky light over all its light
      const amb = vec3(U.oAmb).mul(land.y), sunE = vec3(U.sunCol).mul(U.oSun).mul(dot(N, vec3(U.toSun)).max(0)).mul(land.x), keep = amb.div(amb.add(sunE).max(0.0001));
      const cast = float(1).sub(at(P, N)).mul(smoothstep(own.z, own.w, length(P.xz.sub(own.xy))));
      if (afar) { const clear = vec3(0.44, 0.31, 0.24).mul(float(1).sub(light.haze(P))), air = light.fog(vec3(0), P); return mix(vec3(1), amb.mul(clear).add(air).div(amb.add(sunE).mul(clear).add(air).max(0.0001)), cast.mul(clearOf(P))); }   // (the sunlit rock's own colour, about)
      const off = cast.mul(float(1).sub(light.haze(P)));
      // where a piece meets the ground the sky is half hidden: feet [{ x, z, r }] round, or [{ x, z, w, d, yaw }] a box
      const open = float(1).toVar(); standing(P, (q, e, s) => { const d = TSL.select(s.z.greaterThan(0), length(q).sub(s.z), length(e.max(0))); open.mulAssign(float(1).sub(TSL.exp(d.max(0).mul(s.w.negate())).mul(0.5))); });
      const dark = mix(vec3(1), keep, off).mul(mix(float(1), open, float(1).sub(light.haze(P)))); return mix(vec3(1), dark, clearOf(P)); })();
    const mesh = new THREE.Mesh(g, m); mesh.name = 'kit-shadow-on-land'; mesh.renderOrder = 1; mesh.userData.noShadow = true; owned.push(g, m); return mesh; };

  const dispose = () => { gone = true; standing.delete(self); lists.forEach((l) => l.a.dispose()); rt.dispose(); depth.dispose(); mat.dispose(); bare.forEach((b) => b.dispose()); owned.forEach((o) => o.dispose()); };
  const self = { add, at, depth, rows, onRows: (f) => { told = f; }, tell: () => { if (told) told(); }, draw, drawNew, fresh: () => fresh.length > 0, seen, ground, pools, lampsOn, lamps, dispose, center: c, radius, texel, bytes: size * size * 5 };
  if (lamps.length) standing.add(self); return self;
}
