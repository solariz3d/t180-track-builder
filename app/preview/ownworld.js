// ownworld.js: AN ENVIRONMENT SOMEBODY BROUGHT IN, under the road: his shapes, materials and pictures as Blender wrote them, under a day's sun. The same view as worldview.js gives for the desert,
// so preview.js and renderer.js do not know the difference. An ES module, reached by import() from index.js and app/core/environments.js, and only when one is asked for.
//
//   openOwnView({ canvas, pieces, plain, onFail }) -> Promise of { draw(pose, w, h), depthTiles(), depthPicture(), land(), first, across, dispose() }
//       pieces   [{ sha, glb, at, turn, size }]     glb: the clean bytes of environmentfile.js inspect, never the file as it came. at, turn, size: where the piece stands (environmentfile.js pieceOf)
//       plain    the height of a flat ground under them, or null: an environment that was begun on nothing
//       land()   { ground, objects }, or null until the ground is sorted. ground: what startarrow.js asks for the height under a click (ownground.js)
//                objects, for app/core/objects.js: learn(sha, glb) -> Promise, a file read and ready to stand; boxOf(sha) -> { lo, hi } of the file as it came; arrange([{ sha, at, turn, size }]), all that
//                stands from now on; photo() -> { picture, across } from `first`, with nothing of it seen on the page
//       first    { eye, at }: where one looks from while there is no road yet; across: [x, y, z], the whole of it in metres
//   photograph({ pieces, w, h }) -> Promise of { picture, across }     picture: a JPEG as a data: address
//
// NOTHING IS FETCHED HERE. three's reader would open a picture by an address of its own making; the plugin below hands it the picture straight from the file's bytes, and no other way is left.
import * as THREE from '../vendor/three/build/three.webgpu.js';
import { vec4, texture, screenUV } from '../vendor/three/build/three.tsl.js';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';
import { openWorldDepth } from './worlddepth.js';
import { groundOfShapes, groundOfPieces } from './ownground.js';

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

/** A file as three reads it, for the view and for the export (app/export/environmentexport.js), so that the two cannot differ. `pictures`: what answers for its textures instead. */
export async function read(glb, pictures = picturesOf) {
  const manager = new THREE.LoadingManager(); manager.setURLModifier((u) => { throw new Error(`the file names an address, and none is opened (${String(u).slice(0, 60)})`); });
  const loader = new GLTFLoader(manager); loader.register(pictures); return (await loader.parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '')).scene;
}

/** The same reading for the export: { scene, pictures }, no texture drawn, each with the number of its picture (userData.picture); pictures: number -> the picture's bytes as they lie in the file. */
export async function readBare(glb) {
  const pictures = new Map(), scene = await read(glb, (parser) => ({ name: 'T180_PICTURES', async loadTexture(index) { const def = parser.json.textures[index], im = def && parser.json.images && parser.json.images[def.source]; if (!im) throw new Error('one of its pictures is missing');
    if (!pictures.has(def.source)) pictures.set(def.source, new Uint8Array(await parser.getDependency('bufferView', im.bufferView))); const t = new THREE.Texture(); t.flipY = false; t.userData.picture = def.source; parser.associations.set(t, { textures: index }); return t; } }));
  scene.updateMatrixWorld(true); return { scene, pictures };
}

export async function openOwnView({ canvas, pieces, plain = null, onFail } = {}) {
  if (!canvas || !Array.isArray(pieces) || (!pieces.length && plain === null) || typeof onFail !== 'function') throw new Error('ownworld: needs a canvas, pieces and onFail');
  if (typeof navigator === 'undefined' || !navigator.gpu) throw new Error('this window has no WebGPU');
  if (!await navigator.gpu.requestAdapter({ powerPreference: 'high-performance', featureLevel: 'compatibility' })) throw new Error('WebGPU found no graphics adapter');
  const renderer = new THREE.WebGPURenderer({ canvas, alpha: false, antialias: false, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, NEAR, FAR), kind = { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, samples: SAMPLES };
  const target = new THREE.RenderTarget(Math.max(1, canvas.width), Math.max(1, canvas.height), { ...kind, depthTexture: new THREE.DepthTexture(Math.max(1, canvas.width), Math.max(1, canvas.height), THREE.FloatType) }), toCanvas = new THREE.RenderPipeline(renderer, vec4(texture(target.texture, screenUV).rgb, 1));
  let closed = false, opened = false, sun = null, depth = null, picture = null, land = null, stand = [], was = '', lose; const lost = new Promise((_, no) => { lose = no; }); lost.catch(() => {});
  const files = new Map(), root = new THREE.Group(), sky = skyPicture(); scene.add(root); scene.background = sky; scene.environment = sky; scene.environmentIntensity = 0.42; let flat = null;
  const dispose = () => { if (closed) return; closed = true; const seen = new Set(), free = (o) => { if (!o || seen.has(o)) return; seen.add(o); try { if (o.isTexture && o.image && typeof o.image.close === 'function') o.image.close(); o.dispose(); } catch (e) { console.error(e); } };
    for (const f of [flat, ...[...files.values()].map((q) => q.scene)]) if (f) f.traverse((o) => { if (!o.isMesh) return; free(o.geometry); for (const m of [].concat(o.material)) { for (const v of Object.values(m)) if (v && v.isTexture) free(v); free(m); } }); free(sky); if (depth) free(depth); free(toCanvas); free(target); Promise.resolve(renderer.dispose()).catch((e) => console.error(e)); };
  const byThree = renderer.onDeviceLost; renderer.onDeviceLost = (info) => { byThree.call(renderer, info); if (closed) return; const e = new Error(`the graphics device was lost (${info && info.message || 'no reason given'})`); if (opened) onFail(e); else lose(e); };
  let width = 0, height = 0; const size = (w, h) => { if (w === width && h === height) return; width = w; height = h; renderer.setSize(w, h, false); target.setSize(w, h); };
  const look = (p, aspect) => { camera.position.set(...p.eye); camera.up.set(...p.up); camera.lookAt(...p.target); camera.fov = p.fov * DEG; camera.aspect = aspect; camera.near = NEAR; camera.far = Math.max(FAR, p.far || 0); camera.updateProjectionMatrix(); };
  const paint = () => { renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(null); toCanvas.render(); };
  let first = null, across = null;

  /** A file read once: its scene ready to be copied, its own box, and its ground, sorted while the picture already stands. */
  async function learn(sha, glb) {
    if (files.has(sha)) { await files.get(sha).ready; return; }
    const at = await read(glb), shapes = []; if (closed || files.has(sha)) return; at.updateMatrixWorld(true);
    at.traverse((o) => { if (o.isPoints || o.isLine) { o.visible = false; return; } if (!o.isMesh) return; const P = o.geometry.attributes.position, bare = P.isInterleavedBufferAttribute || !(P.array instanceof Float32Array) ? Float32Array.from({ length: P.count * 3 }, (_, i) => [P.getX, P.getY, P.getZ][i % 3].call(P, Math.floor(i / 3))) : P.array;
      if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals(); shapes.push({ positions: bare, indices: o.geometry.index ? o.geometry.index.array : null, matrix: o.matrixWorld.elements.slice() }); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false;
      // glass that bends the view draws the whole scene once more for itself; here it is plainly see-through
      for (const m of [].concat(o.material)) if (m.transmission) { m.opacity = Math.min(m.opacity, 1 - 0.7 * m.transmission); m.transmission = 0; m.transparent = true; m.depthWrite = false; } });
    const box = new THREE.Box3().setFromObject(at); if (box.isEmpty() || ![...box.min, ...box.max].every(Number.isFinite)) throw new Error('its shapes have places that are no numbers');
    const f = { scene: at, box, ground: null, ready: null }; f.ready = groundOfShapes(shapes, breathe).then((g) => { f.ground = g; }); f.ready.catch(() => {}); files.set(sha, f);
    if (opened) { const c = at.clone(true); renderer.setRenderTarget(target); const made = renderer.compileAsync(c, camera, scene); renderer.setRenderTarget(null); await Promise.all([made, f.ready]); }
  }
  /** Where the sun stands and how far its shadows reach: over all that is there. */
  function fit() {
    const box = new THREE.Box3(); if (stand.length) box.setFromObject(root); else box.set(new THREE.Vector3(-40, plain, -40), new THREE.Vector3(40, plain, 40));
    const mid = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), r = Math.max(4, s.length() / 2) * (plain === null ? 1 : 1.6), R = Math.min(r, SHADED), c = sun.shadow.camera; across = s.toArray();
    first = { eye: mid.clone().add(new THREE.Vector3(-0.62, 0.52, 0.86).normalize().multiplyScalar(Math.min(r * 1.75, 12000))).toArray(), at: mid.toArray() };
    sun.target.position.copy(mid); sun.position.copy(mid).addScaledVector(SUN, r + 10); c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 2 * r + 20; c.updateProjectionMatrix(); sun.shadow.normalBias = Math.max(0.03, R / 2048); sun.shadow.needsUpdate = true;
  }
  /** All that stands from now on. A piece whose file is the same as before in that place only moves. */
  function arrange(list) {
    list.forEach((p, i) => { let g = root.children[i]; if (!g || g.userData.sha !== p.sha) { const f = files.get(p.sha); if (!f) throw new Error('its file is not read yet'); const n = new THREE.Group(); n.userData.sha = p.sha; n.add(f.scene.clone(true)); if (g) { root.remove(g); } root.add(n); root.children.splice(i, 0, root.children.pop()); g = n; }
      g.position.set(...p.at); g.rotation.y = p.turn; g.scale.setScalar(p.size); });
    while (root.children.length > list.length) root.remove(root.children[list.length]);
    stand = list; root.updateMatrixWorld(true); fit(); was = ''; if (land) sorted();
  }
  const sorted = () => { land = { ground: groundOfPieces(stand.map((p) => ({ ground: files.get(p.sha).ground, at: p.at, turn: p.turn, size: p.size })), plain), objects }; };
  const objects = { learn, arrange, boxOf: (sha) => { const f = files.get(sha); return f ? { lo: f.box.min.toArray(), hi: f.box.max.toArray() } : null; },
    photo(w = 1600, h = 900) { const [W, H] = [width, height]; size(w, h); look({ eye: first.eye, target: first.at, up: [0, 1, 0], fov: 0.8 }, w / h); paint(); const picture = canvas.toDataURL('image/jpeg', 0.84); size(W, H); was = ''; if (last) draw(...last); return { picture, across }; } };
  let last = null;   // the pose that was drawn last: a photograph puts it back before the page shows a frame
  function draw(pose, w, h) {
    if (closed) throw new Error('ownworld: drawn after it was disposed'); if (![...pose.eye, ...pose.target, ...pose.up, pose.fov].every(Number.isFinite)) throw new Error('ownworld: the camera pose is not finite');
    const key = [...pose.eye, ...pose.target, ...pose.up, pose.fov, pose.far || 0, w, h].join(' '); if (key === was) return; was = key; last = [pose, w, h]; size(w, h); look(pose, w / h); paint();
    depth.take(renderer.backend.get(target.depthTexture).texture, w, h); picture = { canvas: depth.canvas };
  }

  const open = async () => {
    await renderer.init(); if (!renderer.backend.isWebGPUBackend) throw new Error('WebGPU did not start');
    depth = openWorldDepth({ device: renderer.backend.device }); renderer.setPixelRatio(1); size(Math.max(1, canvas.width), Math.max(1, canvas.height));
    for (const p of pieces) { await learn(p.sha, p.glb); if (closed) return; }
    if (plain !== null) { flat = new THREE.Mesh(new THREE.CircleGeometry(9000, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8d9484, roughness: 1, metalness: 0 })); flat.position.y = plain; flat.receiveShadow = true; scene.add(flat); }
    sun = new THREE.DirectionalLight(0xfff1dc, 3.4); scene.add(sun, sun.target); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.autoUpdate = false; arrange(pieces.map(({ sha, at, turn, size: k }) => ({ sha, at, turn, size: k })));
    look({ eye: first.eye, target: first.at, up: [0, 1, 0], fov: 0.8 }, width / height);
    const held = []; root.traverse((o) => { if (o.isMesh && o.frustumCulled) { held.push(o); o.frustumCulled = false; } }); renderer.setRenderTarget(target); try { await renderer.compileAsync(scene, camera); } finally { renderer.setRenderTarget(null); for (const o of held) o.frustumCulled = true; }
    if (!closed) await renderer.rehearseAsync(paint);
  };
  try { await Promise.race([open(), lost]); } catch (e) { dispose(); throw e; }
  opened = true; sun.shadow.needsUpdate = true;   // the rehearsal draws nothing one could keep: once more, with the first frame that is shown
  Promise.all([...files.values()].map((f) => f.ready)).then(() => { if (!closed) sorted(); }, (e) => console.error(`the ground under a click could not be read: ${e && e.message || e}`));

  return { first, across, draw, depthTiles: () => [], depthPicture: () => picture, land: () => land, dispose };
}

export async function photograph({ pieces, w = 1600, h = 900 }) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; let view = null;
  try { view = await openOwnView({ canvas, pieces, onFail: (e) => console.error(e) }); view.draw({ eye: view.first.eye, target: view.first.at, up: [0, 1, 0], fov: 0.8 }, w, h); return { picture: canvas.toDataURL('image/jpeg', 0.84), across: view.across }; } finally { if (view) view.dispose(); }
}
