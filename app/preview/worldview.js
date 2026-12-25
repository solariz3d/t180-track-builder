// worldview.js: THE LAND UNDER THE BUILDER'S ROAD. The hub's desert and its sky (app/home/world/outside/desert.js), drawn by three.js on WebGPU from the preview's own camera
// pose, on a canvas of its own that lies under the preview's. The preview's canvas is clear where it draws nothing; it lays down the depth of the tiles handed over here and
// draws the road over that, so rock hides the road and the road hides rock. An ES module: index.js reaches it by import(), and only when the world is asked for.
//
//   openWorldView({ canvas, onFail }) -> Promise of the view. It resolves when the first draw can show the land (the desert built, its shaders compiled) and rejects with a
//                    plain reason (no WebGPU here, a file missing). onFail(error): something died later (the device was lost); the caller disposes the view
//     draw(pose, w, h)   one frame, at once. pose { eye, target, up, fov (vertical, radians), far? } as app/camera/math.js viewProj takes it; w x h the canvas's own pixels
//     depthTiles()       the land tiles the last draw showed, at the detail it showed them: [{ positions, indices, model, lo, hi }]. positions and indices are the geometry's own
//                    arrays and an entry is one object for the view's life, since they are the keys of the GPU buffers over there; the list is a new one only when what is
//                    shown changed. model: column-major, the tile's place in the world; lo and hi: its box in the world, the skirt at its edge in it
//     depthPicture()     the depth of ALL that the last draw showed, as a canvas (worlddepth.js): to be read in the same task as the draw
//     dispose()          everything given back; calling it again does nothing
//
// The tiles are the land to the last millimetre, for a road that lies on it; the picture is everything else as well, one depth a pixel. What writes no depth here (steam, glass,
// wires, light) hides no road.
import * as THREE from '../vendor/three/build/three.webgpu.js';
import { texture, screenUV, vec4 } from '../vendor/three/build/three.tsl.js';
import { buildDesert, sunTravel, TODS } from '../home/world/outside/desert.js';
import { openWorldDepth } from './worlddepth.js';

const NEAR = 0.5, FAR = 20000;   // m: app/camera/math.js NEAR and FAR (a CommonJS file, so not imported): the two canvases must agree to the pixel
const SAMPLES = 4;               // a pixel: the desert's leaves and stones are cut by alpha-to-coverage, which needs them (as the hub's own pass has)
const DEG = 180 / Math.PI;
const OPENING = { eye: [0, 60, 140], target: [0, 0, 0], up: [0, 1, 0], fov: 1 };   // where the shaders are compiled from: never seen
const TILE = /^desert-land-.+-\d+$/;   // landdraw.js names a tile so, with its detail last; the group's other child is the far plain

// three falls back to WebGL 2 by itself where WebGPU is missing; this land is not meant for that, so it is asked first and said plainly
async function needWebGPU() {
  if (typeof navigator === 'undefined' || !navigator.gpu) throw new Error('this window has no WebGPU');
  if (!await navigator.gpu.requestAdapter({ powerPreference: 'high-performance', featureLevel: 'compatibility' })) throw new Error('WebGPU found no graphics adapter');
}

export async function openWorldView({ canvas, onFail } = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') throw new Error('worldview: needs a canvas');
  if (typeof onFail !== 'function') throw new Error('worldview: needs onFail');
  await needWebGPU();

  const renderer = new THREE.WebGPURenderer({ canvas, alpha: false, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;   // as the hub draws it (world.js)
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(OPENING.fov * DEG, 1, NEAR, FAR);
  // The scene goes into a picture of its own first and then to the canvas with its alpha held at 1. Drawn straight to the canvas, an edge cut by alpha-to-coverage keeps an
  // alpha under 1, and three's output step multiplies the colour by it: every leaf would wear a dark rim. (Not three's pass(): that draws once a frame of three's own clock,
  // so a second draw inside one would show the old view beside the new depth.)
  const target = new THREE.RenderTarget(Math.max(1, canvas.width), Math.max(1, canvas.height), { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, samples: SAMPLES,
    depthTexture: new THREE.DepthTexture(Math.max(1, canvas.width), Math.max(1, canvas.height), THREE.FloatType) });
  const toCanvas = new THREE.RenderPipeline(renderer, vec4(texture(target.texture, screenUV).rgb, 1));
  // The desert's record of who draws it. With a count of frames in it the land's detail is chosen at every draw; without one, a draw under 4 ms after the last keeps the
  // detail of the eye before
  const drawnBy = { camera, frames: 0 };

  let depth = null, desert = null, closed = false, opened = false, width = 0, height = 0, tiles = [], shown = [], lose = null;
  const lost = new Promise((_, reject) => { lose = reject; }); lost.catch(() => {});   // (heard by the race below; nobody else need)

  const dispose = () => {
    if (closed) return; closed = true;
    const steps = [() => { if (depth) depth.dispose(); }, () => { if (desert) desert.dispose(); }, () => toCanvas.dispose(), () => target.dispose()];
    for (const f of steps) { try { f(); } catch (e) { console.error(`the world under the road did not close cleanly: ${e && e.message || e}`); } }
    renderer.dispose().catch((e) => console.error(`the world's renderer did not close cleanly: ${e && e.message || e}`));   // the device goes with it
    tiles = []; shown = [];
  };

  const byThree = renderer.onDeviceLost;
  renderer.onDeviceLost = (info) => {
    byThree.call(renderer, info);   // it marks the renderer dead and logs why
    if (closed) return;
    const e = new Error(`the graphics device was lost (${info && info.message || 'no reason given'})`);
    if (opened) onFail(e); else lose(e);
  };

  const size = (w, h) => { if (w === width && h === height) return; width = w; height = h; renderer.setSize(w, h, false); target.setSize(w, h); };
  // the view of math.js viewProj: up before lookAt, which reads it; three's fov is in degrees
  const look = (pose, aspect) => {
    camera.position.set(...pose.eye); camera.up.set(...pose.up); camera.lookAt(...pose.target);
    camera.fov = pose.fov * DEG; camera.aspect = aspect; camera.near = NEAR; camera.far = Math.max(FAR, pose.far || 0); camera.updateProjectionMatrix();
  };
  const intoTarget = (f) => { renderer.setRenderTarget(target); try { return f(); } finally { renderer.setRenderTarget(null); } };
  const paint = () => { drawnBy.frames++; intoTarget(() => renderer.render(scene, camera)); toCanvas.render(); };

  // ---- the tiles, for the other canvas's depth: an entry is made the first time its mesh is shown, and kept ----
  const entries = new Map();
  const entryOf = (o) => {
    let e = entries.get(o); if (e) return e;
    const g = o.geometry, positions = g.attributes.position.array, indices = g.index.array;
    if (!(positions instanceof Float32Array) || !(indices instanceof Uint16Array)) throw new Error(`worldview: ${o.name} is not in floats and 16-bit indices`);
    const box = g.boundingBox.clone().applyMatrix4(o.matrixWorld);
    e = { positions, indices, model: new Float32Array(o.matrixWorld.elements), lo: box.min.toArray(), hi: box.max.toArray() };
    entries.set(o, e); return e;
  };
  // read off the meshes AFTER the render, which is where the desert chooses their detail
  const readShown = () => {
    let n = 0, same = true;
    for (const o of tiles) if (o.visible) { if (shown[n] !== entryOf(o)) same = false; n++; }
    if (!same || n !== shown.length) shown = tiles.filter((o) => o.visible).map(entryOf);
  };

  const open = async () => {
    await renderer.init();
    if (!renderer.backend.isWebGPUBackend) throw new Error('WebGPU did not start');
    if (!renderer.hasFeature('texture-compression-bc')) throw new Error('this graphics adapter cannot read the land\'s pictures (no BC textures)');
    depth = openWorldDepth({ device: renderer.backend.device });
    renderer.setPixelRatio(1); size(Math.max(1, canvas.width), Math.max(1, canvas.height));

    // a day's sun, the sky table's noon. buildDesert sets it itself, shadows and all, so setSun is not called again
    const made = await buildDesert({ scene, toSun: sunTravel(TODS.noon.el).negate(), areas: false, world: drawnBy });
    if (closed) { made.dispose(); return; }   // the device died while the files came
    desert = made;
    const ground = desert.group.getObjectByName('desert-land');
    tiles = ground ? ground.children.filter((o) => TILE.test(o.name)) : [];
    if (!tiles.length) throw new Error('worldview: the desert has no land tiles by the names known here');

    // THE SHADERS, before any frame is shown: every material and every thing's buffers wherever the first pose looks, so nothing is culled for the compile. Then one whole
    // frame rehearsed, for the step to the canvas and whatever the compile did not foresee
    look(OPENING, width / height); drawnBy.frames++;
    const culled = []; scene.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    renderer.setRenderTarget(target);   // held through the compile: its pipelines are made for the picture they will draw into
    try { await renderer.compileAsync(scene, camera); } finally { renderer.setRenderTarget(null); for (const o of culled) o.frustumCulled = true; }
    if (closed) return;
    await renderer.rehearseAsync(paint);
  };

  try { await Promise.race([open(), lost]); } catch (e) { dispose(); throw e; }
  opened = true;

  return {
    draw(pose, w, h) {
      if (closed) throw new Error('worldview: drawn after it was disposed');
      if (!(Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0)) throw new Error(`worldview: a canvas of ${w} x ${h} cannot be drawn`);
      if (![...pose.eye, ...pose.target, ...pose.up, pose.fov].every(Number.isFinite)) throw new Error('worldview: the camera pose is not finite');
      size(w, h); look(pose, w / h); paint(); readShown();
      depth.take(renderer.backend.get(target.depthTexture).texture, w, h);
    },
    depthTiles: () => shown,
    depthPicture: () => depth.canvas,
    dispose,
  };
}
