// ownworld.js: AN ENVIRONMENT SOMEBODY BROUGHT IN, under the road: his shapes, materials and pictures as Blender wrote them, under a day's sun. The same view as worldview.js gives for the desert,
// so preview.js and renderer.js do not know the difference. An ES module, reached by import() from index.js and app/core/environments.js, and only when one is asked for.
//
//   openOwnView({ canvas, pieces, onFail }) -> Promise of { draw(pose, w, h), depthTiles(), depthPicture(), land(), first, across, dispose() }
//       pieces   [{ glb, at, turn, size }]     glb: the clean bytes of environmentfile.js inspect, never the file as it came. at, turn, size: where the piece stands (environmentfile.js pieceOf)
//       land()   { ground }: what startarrow.js asks for the height under a click (ownground.js), or null until it is sorted
//       first    { eye, at }: where one looks from while there is no road yet; across: [x, y, z], the whole of it in metres
//   photograph({ pieces, w, h }) -> Promise of { picture, across }     picture: a JPEG as a data: address, taken from `first`
//
// NOTHING IS FETCHED HERE. three's reader would open a picture by an address of its own making; the plugin below hands it the picture straight from the file's bytes, and no other way is left.
import * as THREE from '../vendor/three/build/three.webgpu.js';
import { vec4, texture, screenUV } from '../vendor/three/build/three.tsl.js';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';
import { openWorldDepth } from './worlddepth.js';
import { groundOfShapes } from './ownground.js';

const NEAR = 0.5, FAR = 20000, SAMPLES = 4, DEG = 180 / Math.PI, SIDE = 4096;   // near and far: app/camera/math.js's own, as worldview.js has them, for the two canvases must agree to the pixel; the longest side a picture is shown at
const SUN = new THREE.Vector3(-0.55, 0.62, 0.42).normalize(), SHADED = 2500;     // toward the sun; m: how far from the middle shadows are cast at most
const breathe = () => new Promise((r) => setTimeout(r));

// a day's sky as a picture round the whole view: what shines on his materials as well
function skyPicture() {
  const W = 256, H = 128, d = new Float32Array(W * H * 4), v = new THREE.Vector3(), mix = (a, b, t) => a + (b - a) * t, zenith = [0.17, 0.36, 0.78], rim = [0.72, 0.82, 0.93], below = [0.55, 0.63, 0.72];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const el = ((j + 0.5) / H - 0.5) * Math.PI, az = ((i + 0.5) / W - 0.5) * 2 * Math.PI; v.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
    const t = Math.pow(Math.max(0, v.y), 0.45), g = Math.pow(Math.max(0, v.dot(SUN)), 60) * 1.6, o = (j * W + i) * 4; for (let k = 0; k < 3; k++) d[o + k] = v.y >= 0 ? mix(rim[k], zenith[k], t) + g * [1, 0.92, 0.78][k] : mix(rim[k], below[k], Math.min(1, -v.y * 6)); d[o + 3] = 1; }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.LinearSRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}

const WRAP = { 33071: THREE.ClampToEdgeWrapping, 33648: THREE.MirroredRepeatWrapping, 10497: THREE.RepeatWrapping };
/** The pictures, from the file's own bytes: registered last, it answers for every texture (environmentfile.js leaves them all in the plain place). */
const picturesOf = (parser) => { const seen = new Map();
  const bitmap = (i) => { if (!seen.has(i)) seen.set(i, (async () => { const im = parser.json.images[i], bytes = await parser.getDependency('bufferView', im.bufferView), blob = new Blob([bytes]), o = { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'none' };
    const b = await createImageBitmap(blob, o), k = SIDE / Math.max(b.width, b.height); if (k >= 1) return b; const s = await createImageBitmap(b, { ...o, resizeWidth: Math.max(1, Math.round(b.width * k)), resizeHeight: Math.max(1, Math.round(b.height * k)), resizeQuality: 'high' }); b.close(); return s; })()); return seen.get(i); };
  return { name: 'T180_PICTURES', async loadTexture(index) { const def = parser.json.textures[index]; if (!def || !parser.json.images || !parser.json.images[def.source]) throw new Error('one of its pictures is missing');
    const t = new THREE.Texture(await bitmap(def.source)), s = (parser.json.samplers || [])[def.sampler] || {}; t.flipY = false; t.name = String(def.name || ''); t.wrapS = WRAP[s.wrapS] || THREE.RepeatWrapping; t.wrapT = WRAP[s.wrapT] || THREE.RepeatWrapping;
    t.magFilter = s.magFilter === 9728 ? THREE.NearestFilter : THREE.LinearFilter; t.minFilter = s.minFilter === 9728 ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; parser.associations.set(t, { textures: index }); return t; } }; };

async function read(glb) {
  const manager = new THREE.LoadingManager(); manager.setURLModifier((u) => { throw new Error(`the file names an address, and none is opened (${String(u).slice(0, 60)})`); });
  const loader = new GLTFLoader(manager); loader.register(picturesOf); return (await loader.parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '')).scene;
}

export async function openOwnView({ canvas, pieces, onFail } = {}) {
  if (!canvas || !Array.isArray(pieces) || !pieces.length || typeof onFail !== 'function') throw new Error('ownworld: needs a canvas, pieces and onFail');
  if (typeof navigator === 'undefined' || !navigator.gpu) throw new Error('this window has no WebGPU');
  const renderer = new THREE.WebGPURenderer({ canvas, alpha: false, antialias: false, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, NEAR, FAR), kind = { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, samples: SAMPLES };
  const target = new THREE.RenderTarget(Math.max(1, canvas.width), Math.max(1, canvas.height), { ...kind, depthTexture: new THREE.DepthTexture(Math.max(1, canvas.width), Math.max(1, canvas.height), THREE.FloatType) }), toCanvas = new THREE.RenderPipeline(renderer, vec4(texture(target.texture, screenUV).rgb, 1));
  let closed = false, opened = false, sun = null, depth = null, picture = null, ground = null, was = '', lose; const lost = new Promise((_, no) => { lose = no; }); lost.catch(() => {});
  const root = new THREE.Group(), sky = skyPicture(); scene.add(root); scene.background = sky; scene.environment = sky; scene.environmentIntensity = 0.42;
  const dispose = () => { if (closed) return; closed = true; const seen = new Set(), free = (o) => { if (!o || seen.has(o)) return; seen.add(o); try { if (o.isTexture && o.image && typeof o.image.close === 'function') o.image.close(); o.dispose(); } catch (e) { console.error(e); } };
    root.traverse((o) => { if (!o.isMesh) return; free(o.geometry); for (const m of [].concat(o.material)) { for (const v of Object.values(m)) if (v && v.isTexture) free(v); free(m); } }); free(sky); if (depth) free(depth); free(toCanvas); free(target); Promise.resolve(renderer.dispose()).catch((e) => console.error(e)); };
  const byThree = renderer.onDeviceLost; renderer.onDeviceLost = (info) => { byThree.call(renderer, info); if (closed) return; const e = new Error(`the graphics device was lost (${info && info.message || 'no reason given'})`); if (opened) onFail(e); else lose(e); };
  let width = 0, height = 0; const size = (w, h) => { if (w === width && h === height) return; width = w; height = h; renderer.setSize(w, h, false); target.setSize(w, h); };
  const look = (p, aspect) => { camera.position.set(...p.eye); camera.up.set(...p.up); camera.lookAt(...p.target); camera.fov = p.fov * DEG; camera.aspect = aspect; camera.near = NEAR; camera.far = Math.max(FAR, p.far || 0); camera.updateProjectionMatrix(); };
  const paint = () => { renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(null); toCanvas.render(); };
  const shapes = [], box = new THREE.Box3(); let first = null, across = null;

  const open = async () => {
    await renderer.init(); if (!renderer.backend.isWebGPUBackend) throw new Error('WebGPU did not start');
    depth = openWorldDepth({ device: renderer.backend.device }); renderer.setPixelRatio(1); size(Math.max(1, canvas.width), Math.max(1, canvas.height));
    for (const p of pieces) { const g = new THREE.Group(); g.position.set(...p.at); g.rotation.y = p.turn; g.scale.setScalar(p.size); g.add(await read(p.glb)); if (closed) return; root.add(g); }
    root.updateMatrixWorld(true);
    root.traverse((o) => { if (o.isPoints || o.isLine) { o.visible = false; return; } if (!o.isMesh) return; const P = o.geometry.attributes.position, plain = P.isInterleavedBufferAttribute || !(P.array instanceof Float32Array) ? Float32Array.from({ length: P.count * 3 }, (_, i) => [P.getX, P.getY, P.getZ][i % 3].call(P, Math.floor(i / 3))) : P.array;
      if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals(); shapes.push({ positions: plain, indices: o.geometry.index ? o.geometry.index.array : null, matrix: o.matrixWorld.elements.slice() }); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false;
      // glass that bends the view draws the whole scene once more for itself; here it is plainly see-through
      for (const m of [].concat(o.material)) if (m.transmission) { m.opacity = Math.min(m.opacity, 1 - 0.7 * m.transmission); m.transmission = 0; m.transparent = true; m.depthWrite = false; } });
    box.setFromObject(root); if (box.isEmpty() || ![...box.min, ...box.max].every(Number.isFinite)) throw new Error('its shapes have places that are no numbers');
    const mid = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), r = Math.max(4, s.length() / 2); across = s.toArray();
    const eye = mid.clone().add(new THREE.Vector3(-0.62, 0.52, 0.86).normalize().multiplyScalar(Math.min(r * 1.75, FAR * 0.6))); first = { eye: eye.toArray(), at: mid.toArray() };
    sun = new THREE.DirectionalLight(0xfff1dc, 3.4); const R = Math.min(r, SHADED), c = sun.shadow.camera; sun.target.position.copy(mid); sun.position.copy(mid).addScaledVector(SUN, r + 10); scene.add(sun, sun.target); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
    c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 2 * r + 20; sun.shadow.bias = -0.0004; sun.shadow.normalBias = Math.max(0.03, R / 2048); sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;
    look({ eye: first.eye, target: first.at, up: [0, 1, 0], fov: 0.8 }, width / height);
    const held = []; root.traverse((o) => { if (o.isMesh && o.frustumCulled) { held.push(o); o.frustumCulled = false; } }); renderer.setRenderTarget(target); try { await renderer.compileAsync(scene, camera); } finally { renderer.setRenderTarget(null); for (const o of held) o.frustumCulled = true; }
    if (!closed) await renderer.rehearseAsync(paint);
  };
  try { await Promise.race([open(), lost]); } catch (e) { dispose(); throw e; }
  opened = true; sun.shadow.needsUpdate = true;   // the rehearsal draws nothing one could keep: once more, with the first frame that is shown
  groundOfShapes(shapes, breathe).then((g) => { if (!closed) { shapes.length = 0; ground = { ground: g }; } }, (e) => console.error(`the ground under a click could not be read: ${e && e.message || e}`));

  return { first, across,
    draw(pose, w, h) {
      if (closed) throw new Error('ownworld: drawn after it was disposed'); if (![...pose.eye, ...pose.target, ...pose.up, pose.fov].every(Number.isFinite)) throw new Error('ownworld: the camera pose is not finite');
      const key = [...pose.eye, ...pose.target, ...pose.up, pose.fov, pose.far || 0, w, h].join(' '); if (key === was) return; was = key; size(w, h); look(pose, w / h); paint();
      depth.take(renderer.backend.get(target.depthTexture).texture, w, h); picture = { canvas: depth.canvas }; },
    depthTiles: () => [], depthPicture: () => picture, land: () => ground, dispose };
}

export async function photograph({ pieces, w = 1600, h = 900 }) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; let view = null;
  try { view = await openOwnView({ canvas, pieces, onFail: (e) => console.error(e) }); view.draw({ eye: view.first.eye, target: view.first.at, up: [0, 1, 0], fov: 0.8 }, w, h); return { picture: canvas.toDataURL('image/jpeg', 0.84), across: view.across }; } finally { if (view) view.dispose(); }
}
