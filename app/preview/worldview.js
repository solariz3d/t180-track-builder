// worldview.js: THE LAND UNDER THE BUILDER'S ROAD. The hub's desert and its sky (app/home/world/outside/desert.js), drawn by three.js on WebGPU from the preview's own camera
// pose, on a canvas of its own that lies under the preview's. The preview's canvas is clear where it draws nothing; it lays down the depth of the tiles handed over here and
// draws the road over that, so rock hides the road and the road hides rock. An ES module: index.js reaches it by import(), and only when the world is asked for.
//
//   openWorldView({ canvas, onFail }) -> Promise of the view. It resolves when the first draw can show the land (the desert built, its shaders compiled) and rejects with a
//                    plain reason (no WebGPU here, a file missing). onFail(error): something died later (the device was lost); the caller disposes the view
//     draw(pose, w, h)   one frame, at once if the camera moved; with the camera still the world is drawn again only for what has come in since. pose { eye, target, up, fov (vertical, radians), far? } as app/camera/math.js viewProj takes it; w x h the canvas's own pixels
//     depthTiles()       the land tiles the last draw showed, at the detail it showed them: [{ positions, indices, model, lo, hi }]. positions and indices are the geometry's own
//                    arrays and an entry is one object for the view's life, since they are the keys of the GPU buffers over there; the list is a new one only when what is
//                    shown changed. model: column-major, the tile's place in the world; lo and hi: its box in the world, the skirt at its edge in it
//     depthPicture()     the depth of ALL that the last draw showed: { canvas } (worlddepth.js), a new object only when the world was drawn again. Its canvas is to be read in the
//                    task that drew it, so the reader keeps what it read for as long as it is handed the same object
//     land()             the desert's own land (outside/land.js: at, floorAt, tiles), for the height under a click
//     whole              a promise: every place's far version stands. It rejects with what was left out, or when the view was disposed first
//     first              { eye, at }: where to look from when there is no road yet
//     count()            { in, of }: how many places stand, the hub among them, and how many there are
//     state()            for a look from outside: { settled: nothing is due and nothing is drawn, draws: how often the world was drawn, calls: the draw calls of the last time, areas, stops }
//     dispose()          everything given back, also while places come in; calling it again does nothing
//
// The tiles are the land to the last millimetre, for a road that lies on it; the picture is everything else as well, one depth a pixel. What writes no depth here (steam, glass,
// wires, light) hides no road.
import * as THREE from '../vendor/three/build/three.webgpu.js';
import { texture, screenUV, vec4 } from '../vendor/three/build/three.tsl.js';
import { buildDesert, sunTravel, TODS } from '../home/world/outside/desert.js';
import { openHub } from '../home/world/hub/stand.js';
import { openWorldDepth } from './worlddepth.js';
import { openNeeds } from './needs.js';

const NEAR = 0.5, FAR = 20000;   // m: app/camera/math.js NEAR and FAR (a CommonJS file, so not imported): the two canvases must agree to the pixel
const SAMPLES = 4;               // a pixel: the desert's leaves and stones are cut by alpha-to-coverage, which needs them (as the hub's own pass has)
const DEG = 180 / Math.PI;
const OPENING = { eye: [0, 60, 140], target: [0, 0, 0], up: [0, 1, 0], fov: 1 };   // where the shaders are compiled from: never seen
const FIRST = { eye: [-2300, 1500, 3900], at: [150, 0, 300] };   // m: high over the desert, the hub in the middle and the plants, the farms and the canyon round it
const AFTER = 1500;   // ms: how long after a press, a key or the wheel the loader stays gentle, so that what he has just asked for is answered at once
const HAND = 500, AGAIN = 500, LAST = 2000;   // ms: how long after a hand's last move he counts as drawing; between two draws for places that come in; for shadows still being made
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
  // THE PLACES COME IN WHILE HE DRAWS, by the hub's own loader (outside/desert.js startAreas), which asks this record what it asks of the hub's:
  //   steps, drawnWhole   it starts once the land is on the screen
  //   busy                a hand on the mouse or the keys: the loader keeps to its short pieces, though the camera stands still
  //   inPass              a compile's pipelines are made for the picture they will be drawn into. One at a time, since three keeps one compile's state in one field; a frame drawn
  //                       meanwhile sets its own picture and puts this one back (away)
  //   rush                nobody needs even frames yet: until every place stands, and while he neither presses nor flies, the loader works flat out (desert.js FLAT OUT)
  let landShown = null, handAt = -Infinity, actAt = -Infinity, stands = false, down = false, turn = Promise.resolve(), waiting = 0;
  drawnBy.steps = true; drawnBy.drawnWhole = new Promise((r) => { landShown = r; });
  drawnBy.rush = () => !stands && !down && performance.now() - actAt > AFTER;
  drawnBy.busy = () => down || performance.now() - handAt < HAND;
  drawnBy.inPass = (fn) => { waiting++; const run = turn.then(async () => { if (closed) { waiting--; return undefined; } const was = renderer.getRenderTarget(); renderer.setRenderTarget(target); try { return await fn(); } finally { renderer.setRenderTarget(was); waiting--; } }); turn = run.catch(() => null); return run; };
  const hand = (e) => { handAt = performance.now(); if (e.type !== 'pointermove' && e.type !== 'blur') actAt = handAt; if (e.type === 'pointerdown') down = true; else if (e.type === 'pointerup' || e.type === 'pointercancel' || e.type === 'blur') down = false; };
  const HANDS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel', 'keydown', 'blur'], win = canvas.ownerDocument.defaultView;
  for (const t of HANDS) win.addEventListener(t, hand, { capture: true, passive: true });

  let depth = null, picture = null, desert = null, hub = null, hubStands = null, hubIn = false, closed = false, opened = false, width = 0, height = 0, tiles = [], shown = [], lose = null;
  const lost = new Promise((_, reject) => { lose = reject; }); lost.catch(() => {});   // (heard by the race below; nobody else need)

  const dispose = () => {
    if (closed) return; closed = true;
    for (const t of HANDS) win.removeEventListener(t, hand, { capture: true });
    const free = (steps) => { for (const f of steps) { try { f(); } catch (e) { console.error(`the world under the road did not close cleanly: ${e && e.message || e}`); } } };
    free([() => { if (depth) depth.dispose(); }, () => { if (desert) desert.dispose(); }, () => { if (hub) hub.dispose(); }, () => toCanvas.dispose()]);
    // a compile under way still writes pipelines for `target`: that and the renderer go once it is through, and none begins any more (inPass)
    const last = () => { free([() => target.dispose()]); return renderer.dispose(); };
    (waiting ? turn.then(last) : last()).catch((e) => console.error(`the world's renderer did not close cleanly: ${e && e.message || e}`));   // the device goes with it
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
  // whatever picture a compile holds the renderer to while it waits is put back after a frame
  const away = (f) => { const was = renderer.getRenderTarget(); try { return f(); } finally { renderer.setRenderTarget(was); } };
  const paint = () => away(() => { drawnBy.frames++; renderer.setRenderTarget(target); renderer.render(scene, camera); lists = renderer.info.render.drawCalls; renderer.setRenderTarget(null); toCanvas.render(); });
  // the world's own work of a frame (its loader, its shadows) with nothing drawn: three calls it at the head of a render
  const beat = () => away(() => { drawnBy.frames++; renderer.setRenderTarget(null); scene.onBeforeRender(renderer, scene, camera, null); });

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

  // ---- drawn when something changed, and else left on the screen ----
  // The world works on while places come in, and is drawn again every AGAIN ms for them, but never under a hand that is pressed. Once all that this eye calls for is in, and its
  // shadows have had LAST ms, it is drawn no more until the camera moves. (So water and turbines stand while the camera does.)
  let painted = 0, lists = 0, poseWas = '', paintedAt = -Infinity, movedAt = 0, asked = 0, inAt = Infinity;
  const settled = () => performance.now() - inAt > LAST;
  const rest = (t) => {   // a frame in which the camera stands
    if (settled()) return !down && paintedAt < inAt + LAST;   // once more for what came in last, whenever the hand lets go
    if (!asked && t - movedAt > 200) { const n = asked = ++calls; Promise.all([desert.areas.settled(), hubStands]).then(() => { if (asked === n) inAt = performance.now(); }, (e) => { console.error(e); if (asked === n) inAt = performance.now(); }); }
    beat();
    return !down && t - paintedAt > AGAIN; };
  let calls = 0;

  const open = async () => {
    await renderer.init();
    if (!renderer.backend.isWebGPUBackend) throw new Error('WebGPU did not start');
    if (!renderer.hasFeature('texture-compression-bc')) throw new Error('this graphics adapter cannot read the land\'s pictures (no BC textures)');
    depth = openWorldDepth({ device: renderer.backend.device });
    renderer.setPixelRatio(1); size(Math.max(1, canvas.width), Math.max(1, canvas.height));

    // a day's sun, the sky table's noon. buildDesert sets it itself, shadows and all, so setSun is not called again
    const toSun = sunTravel(TODS.noon.el).negate(); hub = openHub({ renderer, scene, toSun });
    const made = await buildDesert({ scene, toSun, world: drawnBy, ...hub.ground });
    if (closed) { made.dispose(); return; }   // the device died while the files came
    desert = made;
    const ground = desert.group.getObjectByName('desert-land'); if (ground && ground.userData.singly) ground.userData.singly();   // a run of tiles is a span of a block's triangles, and an entry below is a whole shape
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
  opened = true; Object.defineProperty(renderer, 'compileYieldInterval', { configurable: true, get: () => (drawnBy.rush() ? 24 : 1.5) });   // ms a compile works before it lets a frame through: from here on 1.5, as in the hub once it is shown, but for the time nobody needs the frames

  // every place's far version stands. (The loader starts at the first frame drawn; a place that fails is left out and named, and the others come in)
  // The hub's own building comes first, for it stands in the middle of the map; it is made beside the places
  const build = async () => { await drawnBy.drawnWhole; if (!closed) await hub.build({ breathe: desert.breathe, compile: desert.compile }); };
  hubStands = build().then(() => { hubIn = true; return null; }, (e) => { if (!closed) console.error(`the hub's building is left out: ${e && e.stack || e}`); return String(e && e.message || e); });
  const whole = (async () => { await drawnBy.drawnWhole; await desert.areas.come(); const noHub = await hubStands; stands = true; if (closed) throw new Error('the world was taken away');
    const out = [{ failed: noHub ? { 'the hub': noHub } : {} }, desert.areas.info(), desert.areas.stops()].flatMap((l) => (l ? Object.entries(l.failed) : [['the places', 'their loader did not start']])); if (out.length) throw new Error(`left out of the world: ${out.map(([n, why]) => `${n} (${why})`).join(', ')}`); })();
  const needs = openNeeds({ doc: canvas.ownerDocument, areas: () => desert.areas });
  whole.catch(() => {});   // (told to whoever asks; the console has each by name already)

  return {
    whole,
    first: FIRST,
    count: () => { const c = desert.areas.count(); return { in: c.in + (hubIn ? 1 : 0), of: c.of + 1 }; },
    draw(pose, w, h) {
      if (closed) throw new Error('worldview: drawn after it was disposed');
      if (!(Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0)) throw new Error(`worldview: a canvas of ${w} x ${h} cannot be drawn`);
      if (![...pose.eye, ...pose.target, ...pose.up, pose.fov].every(Number.isFinite)) throw new Error('worldview: the camera pose is not finite');
      const t = performance.now(); needs.tell(pose, t); const key = [...pose.eye, ...pose.target, ...pose.up, pose.fov, pose.far || 0, w, h].join(' '), moved = key !== poseWas;
      if (moved) { poseWas = key; movedAt = t; asked = 0; inAt = Infinity; size(w, h); look(pose, w / h); } else if (!rest(t)) return;
      paint(); painted++; paintedAt = t; readShown();
      depth.take(renderer.backend.get(target.depthTexture).texture, w, h); picture = { canvas: depth.canvas };
      if (landShown) { landShown(); landShown = null; }
    },
    depthTiles: () => shown,
    depthPicture: () => picture,
    land: () => (desert ? desert.land : null),
    state: () => ({ settled: settled(), draws: painted, calls: lists, compiles: waiting, areas: desert.areas.info(), stops: desert.areas.stops() }),
    dispose: () => { needs.dispose(); dispose(); },
  };
}
