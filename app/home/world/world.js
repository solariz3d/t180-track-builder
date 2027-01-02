// app/home/world/world.js: THE WORLD on the Drive screen (L319 A, his 22:55: "i want to see the car in the world and move between them"). The element
// <t180-world> is the world layer app/home/drive/layer.js takes (mount({ world })): edge to edge, the chosen car at its centre, the mode drawn over it.
//
// THE CUT (L353 O, exo_memory/loop/plan_hub_themes_2026-12-12.md section 2): this file is the world's CORE, the same for every world; a world (a theme) is
// one module in themes/, chosen by connect's `world`. The core owns the element, the renderer, the scene, the cars (read, worn, placed, compiled,
// lit or not: their unlit copies), the slot records and their turn groups, the camera object, the car's turn, the keys, the scene pass and its
// attachments, and the loop; a world owns its looks, its floor and fixtures, its light, its flight between cars and its post. The showroom ring
// (THE RING, THE FLOOR LIGHT, THE LOOK CHANGE) is themes/og.js, the default.
//
// ONE THING WITH THE DRIVE PANEL (the plan's item 4): the world follows the hub's choice and never keeps its own. A car chosen in the panel (or <-/->
// here, which call home.selectCar) glides there; a skin chosen in the panel is worn by the chosen car; the look is the page's (<html data-theme>).
//
// THE CARS ARE THE PLAYER'S (the plan's item 2): read at run time from their AC folder through the native side (src-tauri/src/world.rs: world_car,
// world_read; it hands over only a car folder's kn5 and its skins' pictures), parsed here (kn5car.js), their DDS textures sent to the GPU as stored,
// block-compressed (ddstex.js), and kept for the session in memory only (carcache.js). Nothing of a car is in the hub or written by it.
//
// It draws at the display's pixel ratio, capped (pixels.js, L325); SSR runs at half resolution above 1080 real rows. Reduced motion: the camera cuts instead of gliding, and the chosen car does not turn by itself.
// IDLE (L365 B): with no input for idleshots.js's IDLE_S, a world with the room's measures (W.solar) hands the camera to idlecam.js's shots; any input
// (heard on window, capture, passive: never swallowed), a pad, or a car chosen anywhere glides it back within RETURN_S.
// A DRAG TURNS THE CHOSEN CAR, with the left button or the right (turn.js); a left press that stays within DRAG_START_PX is a click. No drag moves the camera.
// F7 flies a free camera through walls (noclip.js; a dev tool, in no menu): its pose is laid over the hub's each frame, and F7 or Esc hands the camera back.
//
//   const world = document.createElement('t180-world');   // then put it where the Drive page's world goes, and:
//   await customElements.whenDefined('t180-world'); world.connect({ home, invoke, active, world })
//     home     the hub's controller (app/home/controller.js): state, subscribe, selectCar
//     invoke   the native side (window.__TAURI__.core.invoke)
//     active   optional () -> bool: whether Drive is the page shown (keys and drawing only then); by default body[data-tab="drive"]
//     world    optional, the world drawn: 'og' (the Showroom: since L365 the open car park, themes/solar_carpark.js, built over og's ring) by default,
//              or 'reflection' (the Reflection Point, themes/reflection.js); 'og_ring' is og's own ring look, kept and not offered (entry.js);
//              a name with no world throws WORLD_CONNECT
//   events     'world-progress' { loaded, total }, 'world-ready' { ms, cars }, 'world-failed' { message } (no WebGPU or WebGL 2, or the world could not
//              start: the page keeps its placeholder), 'world-car-failed' { car, skin, message, paint } (that slot stays empty; the rest are drawn. paint: only a picture of that skin is missing, and the car wears its own there)
//   world.ready  a Promise: resolves at the first frame, every car in its bay, rejects as world-failed
//   world.away(on)  a race has the card and the world is kept through it: paused, and nothing more of it is made; the event 'world-lost' says that its graphics device is gone
//   world.show(on)  the page's word on whether the world shows: false while a mode covers it (L322: the loop asks for no frame until true; loop.js)
//   world.W      the measuring surface (the timing table's harness reads it)
import * as THREE from '../../vendor/three/build/three.webgpu.js';
import { uniform, materialReference, mix, vec3, vec4 } from '../../vendor/three/build/three.tsl.js';
import { makeScenePass } from './scenepass.js';   // the pass the world is drawn in, and its attachments
import { createReplay } from './replay.js';  // what has not changed is not worked out again to be drawn
import { createHeld } from './held.js';   // the standing world painted once and held while the eye is still
import { time as shaderTime, lights as lightsOf } from '../../vendor/three/build/three.tsl.js';   // L338: the empty lights node every material but the lit slot's takes
import * as og from './themes/og.js';   // L353: the showroom ring, the default world
import * as reflection from './themes/reflection.js';   // L361: the Reflection Point (MIRROR, variant C)
import * as solar_carpark from './themes/solar_carpark.js';   // L362 C: the open car park, a showroom concept (not for landing)
import './kn5car.js';
import './carcache.js';
import './loop.js';
import './turn.js';
import { createRock } from './rock.js';   // a running car's body rocked by its engine
import './pixels.js';
import './idleshots.js';   // L365 B: the Showroom's idle cameras, the one file to edit (the idle time and the shot table)
import './idleplace.js';   // where a shot's camera stands: the room's measures, the points, a shot's pose
import './idlecam.js';     // L365 B: their director
import { createIdleView } from './idleview.js';   // the same shots one by one, from a button in Settings
import { createWalk } from './walk/walk.js';   // on foot round the hub, from a button on Drive
import { createRecord } from './walk/record.js';   // how long the hub's frames were, and what the long ones were doing, written to a file
import { createSender } from './upload.js';       // a car's big pictures sent to the card a piece a frame
import { makeHand } from './sound/hand.js';   // the cars' sound: his hand on the one he stands at
import { poolSmall } from './cardpool.js';
import { DEPTH, offsetsFor } from './depth.js';
import { createLetGo, createPicturesGo } from './letgo.js';
import { carsAre } from './hub/stand.js';
import { hiddenBy } from './hub/hidden.js';   // which cars stand behind the building
import { makePanel } from './sound/panel.js';   // start, rev and the rev counter of the chosen car, in Drive's Car block
import { makeMusic } from './sound/music.js';   // the player's own music, from the hub's speakers
import { hubSizes } from './hub/sizes.js';
import * as air from './kit/wind.js';   // the wind that moves what grows, and that the ear hears
import { makeWind } from './sound/wind.js';   // the desert's own sound: a wind by day, another by night
import { openCame, visitor, here } from './areas/well/came.js';   // who came through: everybody's way over the desert, kept
import { holdEye, freeEye, eyeFor } from './choosing.js';   // the eye the near and far versions are chosen by
import './noclip.js';      // F7, the free camera (a dev tool): its keys and flight, over the builder's own free camera (app/camera/cameras.js)
import { createFarCars } from './farcars.js';   // each car's light copy, worn from far off
import { createProtoCars } from './protocars.js';
import { MOST as PROTOS_MOST, protosPlan } from './areas/protos/plan.js';
import { noviceSpot } from './hub/novice_plan.js';
import { createFlight, beginners } from './areas/protos/flight.js';   // the camera's way to them and back, and to the beginners' car
import { MIRROR, topsTall, GLIDE } from './themes/og.js';
import { H as TOP_Y, R as TOP_R } from './ringlayout.js';
import { createShow } from './show/index.js';   // a running car's lamps, bangs and turbine
import { freeze, still } from './still.js';   // still things left alone: three's walk of places passes them by
import { finishesOf, finished } from './skinfinish.js';   // how a skin's paint shines, from its own file
import { stickersOf, createHang, FILE as STICKERS } from './carstickers.js';   // the graphics a skin lays on the car
import { piecesOf, materialOf, allOf, stoodIn, freed } from './skinpieces.js';   // the single pieces a skin colours by themselves
import '../../../src/paint/skin/sections.js';   // which those are, from the same file
import { whileOpen } from './shaderline.js';   // shaders asked for as the world is let go
import { createPainting, readyDresses } from './painting.js';   // the chosen car while it is painted (app/home/paint/)
import { createRest } from './rest.js';   // and the largest groups of them, with a watch that nothing in them moves

const { skinOverrides, shownPictures } = window.T180WorldKn5, { createCarCache } = window.T180WorldCache, { readSections } = window.T180SkinSections, { createFrameLoop, holdClock } = window.T180WorldLoop, { createTurn, createTables } = window.T180WorldTurn, { fit, ratioFor, watchRatio, whenStill } = window.T180WorldPixels;
const { createIdle, isInput } = window.T180IdleCam, { createNoclip } = window.T180Noclip;
const PAD_DEAD = 0.25;   // a pad's stick past this, or any button down, is input to the idle clock (L365)
const HERE = (p) => new URL(p, import.meta.url).href;

const WORLDS = { og: solar_carpark, reflection, og_ring: og, solar_carpark };   // connect's `world` names one. L365 (his 00:31 "yes do all of that"): the Showroom ('og', the id the hub saves) is the open car park; og's own ring stays as 'og_ring', unselected, and 'solar_carpark' names the same car park for the L362 harnesses
export { GLIDE, STANDBY_GLOW, LIT_KINDS, LIT_FLOOR } from './themes/og.js';   // (L353: they moved with the ring; still exported here, as before, for the harnesses and tests)

export const TURN = window.T180WorldTurn.TURN;   // his 13:42 (view.html): the slow turn, the fling's ease back to it, the drag's rate; L361 the drag's smoothing (turn.js)
const DRAG_START_PX = 4;   // a left press moved this far is a drag; less is a click
const AHEAD = 6;                    // cars read at a time as the world opens: the page is often at something else when an answer comes
// SMALL SKINS FIRST (L321, the roadmap's "Night, part 2" item 2): a car's skin picture is up to 67.1 MB (4096 x 4096, 32-bit, no mips) and crossed IPC
// at ~240 MB/s (L320 ipc), so only the chosen car and SHARP either side read their full pictures as the hub opens. Every other car wears its skin's DDS made
// at most SMALL_SIDE a side by the native read (world.rs shrink_dds), and the full one streams in when the car is chosen or within SHARP of the chosen one.
export const SHARP = 1;             // cars either side of the chosen one that wear their full pictures (the chosen one always)
export const SMALL_SIDE = 1024;     // px, the small copy's longest side (4096 x 4096 x 32-bit: 67.1 MB -> 4.2 MB)
const PIECE = 2 * 1024 * 1024;      // bytes of a big car file asked for at once (wholeFile), so no one answer holds the page's thread long. Before the hub is shown nobody
const PIECE_OPENING = 4 * PIECE;    // sees that, and each piece waits for the page to be done with what it is building: larger ones then
export const WALK_NEAR = 16;       // m: a car he walks up to has its full pictures made ready from here, the nearest two at most
const SMALL = '\u0001small';        // a small set's skin id in the cache (carcache.js keys a skin by its id; this byte is in no folder name)
const SOUND_REST = 400;       // ms he stays with a car before its sound is made ready: who leafs through them all fetches none
const DRAWN_WHOLE = 2;        // frames the world draws once its load is whole before the intro may let go (W.drawnWhole)
// Three compiles in slices and waits for the next frame after each (vendor/three/PATCHES.md, patch 3). Under the intro no frame of the world is seen and the load
// should be quick, and with three's own 8 ms a 60 Hz screen's compile stood still half of its time: longer ones there. Once the world is shown, a slice has to fit
// beside the frame's own work inside one refresh (4.2 ms at 240 Hz), or every frame of a compile is a late one: the stutter at a car change and after the lift
const COMPILE_OPENING_MS = 24;   // ms a compile works per frame until then, as the builder's desert does while nobody needs its frames (app/preview/worldview.js)
const BESIDE = 2.5;   // m from a car outside the ring at which its engine is his to start
const PAINT_NEAR = 0.02;   // m: the painted car is looked at from a hand's breadth
const COMPILE_PAINT_MS = 8;   // and while he waits for the car he is about to paint
const COMPILE_SHOWN_MS = 1.5;   // ms a compile works per frame once the world is shown (W.drawnWhole)
const SIZE_STILL_MS = 150;   // ms the window's edge must rest before the world is drawn at its new size
const WHOLE_CAP_MS = 15000;   // ms, the longest the loop waits for the whole load before it draws (intro.js CAP_MS, the intro's own cap)

// ---- textures: a car texture's bytes (DDS from the kn5 or a skin, or a skin's png/jpg) to a three texture, block-compressed where it can ----
const BC_FORMAT = { bc1: THREE.RGBA_S3TC_DXT1_Format, bc2: THREE.RGBA_S3TC_DXT3_Format, bc3: THREE.RGBA_S3TC_DXT5_Format, bc7: THREE.RGBA_BPTC_Format };   // bc7: L320, a DX10 skin picture
// a DDS's plan (made in the worker: parse-worker.js) to a texture: block-compressed as stored where the adapter has BC, else RGBA8 with the GPU's mips
function texFromPlan(p, srgb, count) {
  let t;
  {
    if (p.upload === 'compressed') {
      t = new THREE.CompressedTexture(p.mips.map((m) => ({ data: m.data, width: m.width, height: m.height })), p.mips[0].width, p.mips[0].height, BC_FORMAT[p.format]);
      t.generateMipmaps = false; t.minFilter = p.mips.length > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
      count.tex += p.bytes;
    } else {
      const m = p.mips[0]; t = new THREE.DataTexture(m.data, m.width, m.height, THREE.RGBAFormat, THREE.UnsignedByteType);
      t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; count.tex += m.data.length * 4 / 3; count.decoded++;
    }
  }
  return finish(t, srgb, count);
}
// a png or jpg (a skin's, or one inside a kn5): decoded by the browser off the page's thread
async function texFromImage(bytes, srgb, count) {
  const img = await createImageBitmap(new Blob([bytes]), { imageOrientation: 'none' });
  const t = new THREE.Texture(img); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; count.tex += img.width * img.height * 4 * 4 / 3; count.decoded++;
  return finish(t, srgb, count);
}
function finish(t, srgb, count) { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; if (count.made) count.made(t); return t; }
const flatPicture = (colour) => { const t = new THREE.DataTexture(new Uint8Array([...[1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)), 255]), 1, 1); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; return finish(t, true, {}); };   // one colour, as a picture of the same kind as the one it takes the place of: the shader stays the same
const isDds = (b) => b.length >= 4 && b[0] === 0x44 && b[1] === 0x44 && b[2] === 0x53 && b[3] === 0x20;

// ---- an AC material to a physical one (the prototype's mapping, from the kn5's own numbers) ----
const propA = (m, name) => { const p = m.props.find((x) => x.name === name); return p ? p.a[0] : 0; };
// the pictures pbrFor puts on; a material names others (gloss maps, a fine grain) that no draw reads, so they are not read either
const sampler = (m, name) => { const s = shownPictures(m).find((x) => x.slot === name); return s ? s.texture : null; };
// a paint laid over a grey base (kn5car.js shownPictures): the material's map is the paint, its `base` the grey under it. The game's own sum: the base times the paint, as far as the base's alpha is 0.
// ONE GRAPH FOR ALL OF THEM, which finds each material's own pictures: three knows a shader again by the graph it was made from, so with a graph of its own every skin would be a new shader
const paintOver = (() => { const base = materialReference('base', 'texture'); return vec4(base.rgb.mul(mix(materialReference('map', 'texture').rgb, vec3(1), base.a)), 1); })();
class PaintedMaterial extends THREE.MeshPhysicalNodeMaterial { constructor(p) { super(); this.base = null; this.colorNode = paintOver; this.setValues(p); } }   // (base: a clone takes it along)
const picturesOf = (m) => [m.map, m.normalMap, m.base].filter((p) => p && p.image);
function pbrFor(m, tex) {
  const exp = propA(m, 'ksSpecularEXP') || 1, rough = Math.min(1, Math.max(0.04, Math.sqrt(2 / (exp + 2))));
  const p = { color: 0xffffff, roughness: rough, metalness: 0, side: THREE.FrontSide };
  const d = sampler(m, 'txDiffuse'), map = d && tex(d, true); if (map) p.map = map;
  const n = sampler(m, 'txNormal'), nrm = n && !/7F7FFF/i.test(n) && tex(n, false); if (nrm) p.normalMap = nrm;
  if (/MultiMap/.test(m.shader)) Object.assign(p, { roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.04 });
  else if (/Reflection/.test(m.shader) && propA(m, 'fresnelMaxLevel') >= 1) Object.assign(p, { metalness: propA(m, 'ksSpecular') >= 0.9 ? 1 : 0.85, roughness: Math.min(rough, 0.3) });
  // chrome, gold and bare metal in the plain shader: what mirrors a fifth of the light seen straight on is no paint. (Dark glass has such numbers too, and as metal it would mirror nothing)
  else if (m.shader === 'ksPerPixelNM' && propA(m, 'fresnelMaxLevel') >= 1 && propA(m, 'fresnelC') >= 0.2 && !/glass|light|lamp/i.test(m.name)) Object.assign(p, { metalness: propA(m, 'ksSpecular') >= 0.9 ? 1 : 0.85, roughness: Math.min(rough, 0.3) });
  if (m.shader === 'ksTyres') p.roughness = 0.88;
  if (m.name === 'mirror') Object.assign(p, { metalness: 1, roughness: 0.02, map: null });
  if (m.alphaBlend) Object.assign(p, { transparent: true, depthWrite: false, roughness: 0.05 });
  if (m.alphaTested) Object.assign(p, { alphaTest: 0.5 });
  const paint = sampler(m, 'txDetail'), over = paint && p.map && tex(paint, true); if (paint && !over) console.error(`a car stands without its paint: ${paint} (${m.name}) did not come`);
  return over ? new PaintedMaterial({ ...p, map: over, base: p.map }) : new THREE.MeshPhysicalMaterial(p);
}

class T180World extends HTMLElement {
  constructor() {
    super();
    this.W = { steps: [], count: { tex: 0, geo: 0, decoded: 0 } };
    this.ready = new Promise((res, rej) => { this._ready = res; this._fail = rej; });
    this.ready.catch(() => {});   // a page that never asks is not an unhandled rejection; world-failed says it
    this._cleanup = [];
    this._shown = true;   // what the page last said through show() (L322); kept from before the loop exists, and given to it when it starts
  }
  connectedCallback() { this.dataset.layer = 'world'; if (!this.hasAttribute('aria-label')) this.setAttribute('aria-label', 'the world'); }
  disconnectedCallback() { this._stopLoop(); }
  dispose() {   // the page's dispose (entry.js): the loop, the listeners, the GPU's resources; the element is removed by the caller
    this._disposed = true; this._stopLoop();
    for (const f of this._cleanup.splice(0)) { try { f(); } catch (e) { console.error(`the world did not close cleanly: ${e && e.message}`); } }
    if (this._back) this._back();   // whoever waits for the end of a race learns that the world is closed
  }

  // KEPT THROUGH A RACE: paused, and what is still being made of it out in the desert stands too (W.away: a promise that the race is over; outside/desert.js waits for it)
  away(on) {
    if (on && !this._back) { let over; this.W.away = new Promise((r) => { over = r; }); this._back = () => { this._back = null; this.W.away = null; over(); }; this.show(false); }
    else if (!on && this._back) this._back();
  }

  // THE PAUSE (L322, loop.js): the page says whether the world shows (false while a mode covers it: Textures, Settings, Media). Hidden, the loop asks for
  // no frame, three's own frame loop is stopped too (the next render() starts it again: Renderer.render), and the arrows glide nothing behind the mode
  show(on) {
    this._shown = !!on;
    if (!this._shown && this._viewOff) this._viewOff();   // and so does the look through the idle cameras
    if (!this._shown && this._flyOff) this._flyOff();   // a mode covers the world: the free camera (F7) or the walk ends
    if (!this._shown && this._hand) this._hand.hush();   // and no car runs behind it
    if (this._music) this._music.here(this._shown && !document.hidden);
    if (this._windHere) this._windHere();
    if (!this._shown && this._record) this._record.pause();
    if (!this._loop) return;
    this._loop.show(this._shown);
    const anim = !this._shown && this._renderer && this._renderer._animation;
    if (anim && typeof anim.stop === 'function') anim.stop();
  }

  // THE GRAPHICS DEVICE IS LOST: nothing is drawn any more, by no call. Why is written into the hub's log, with what the window was doing, since nobody can ask afterwards; then the page is told, which builds another world (lost.js)
  _lost(reason, message) {
    if (this._gone || this._disposed) return; this._gone = true; this._stopLoop();
    const W = this.W, t = performance.now(), s = window.screen, last = W.steps.at(-1);
    const line = { what: 'device lost', time: new Date().toISOString(), at: +((t - this._t0) / 1000).toFixed(1), reason: reason || 'unknown', message: String(message || '').slice(0, 600), ...(this._gpuError ? { before: this._gpuError } : {}),
      size: W.size || null, ratio: W.ratio || null, window: [window.innerWidth, window.innerHeight], screen: [s.width, s.height], front: document.hasFocus(), hidden: document.hidden, shown: this._shown, open: !!W.wholeMs, step: last ? last.name : '',
      sizes: (this._sizes || []).filter((x) => t - x < 10000).length, sized: this._sizes && this._sizes.length ? +((t - this._sizes.at(-1)) / 1000).toFixed(1) : null, backend: W.backend || null };
    console.error(`the hub's graphics device was lost: ${line.reason}, ${line.message}`);
    Promise.resolve().then(() => this.invoke('append_input_log', { text: `${JSON.stringify(line)}\n` })).catch((e) => console.warn(`the lost device was not written down: ${(e && e.message) || e}`));
    this.dispatchEvent(new CustomEvent('world-lost', { detail: line }));
    this._fail(new Error('the graphics device was lost'));   // (whoever still waits for it to open; one that stands is ready long since)
  }
  stood() { const at = this._from || (this._where ? this._where() : null), song = this._music ? this._music.place() : this._song; return song ? { ...at, song } : at; }   // where he is, for the world that comes after this one (one lost while it opened hands on what it was given); null before he could be anywhere

  connect({ home, invoke, active = null, world = 'og', stood = null } = {}) {
    if (this._connected) throw new Error('WORLD_CONNECT: connect once');
    if (!home || typeof home.subscribe !== 'function' || typeof invoke !== 'function') throw new Error('WORLD_CONNECT: needs { home, invoke }');
    if (!Object.prototype.hasOwnProperty.call(WORLDS, world)) throw new Error(`WORLD_CONNECT: no world '${world}'`);
    this._world = WORLDS[world];
    this._from = stood; this._song = stood && stood.song || null; this._t0 = performance.now();
    this._connected = true; this.home = home; this.invoke = invoke;
    this.isActive = typeof active === 'function' ? active : () => document.body.dataset.tab === 'drive';
    this._start().catch((e) => this._failed(e));
    return this.ready;
  }

  _failed(e) {
    if (this._disposed) { this.dispose(); this._fail(e); return; }   // let go while it opened: what it had taken since then is given back too
    const message = (e && e.message) || String(e);
    console.error(`the world did not start: ${message}`);
    this.dispatchEvent(new CustomEvent('world-failed', { detail: { message } }));
    this._fail(e);
  }
  async _step(name, f) { const t = performance.now(); const r = await f(); if (this._disposed) throw new Error('the world was let go while it opened'); this.W.steps.push({ name, ms: +(performance.now() - t).toFixed(1) }); return r; }

  async _start() {
    const T0 = performance.now(), W = this.W, home = this.home;
    // the hub scans AC as it opens, so the ring waits for the first scan's answer: its cars and the AC folder they are read from
    // (what a world can begin with no car known it begins now, beside the scan: mod.ahead gives back what ends it)
    const begun = this._world.ahead ? this._world.ahead() : null; if (begun) this._cleanup.push(begun);
    const scanned = this._step('scan', () => new Promise((res, rej) => {
      const judge = (st) => {
        if (st.scan.status === 'error') return rej(new Error(`the hub's scan failed, so there are no cars to show${st.scan.error && st.scan.error.message ? ': ' + st.scan.error.message : ''}`));
        if (st.scan.status !== 'done') return false;
        if (!st.scan.acRoot) return rej(new Error('no Assetto Corsa folder was found, so there are no cars to show'));
        if (!st.cars.length) return rej(new Error('the scan found no T-180 car, so there is none to show'));
        return res(true);
      };
      if (judge(home.state) !== false) return;
      const off = home.subscribe((st) => { const r = judge(st); if (r !== false) off(); });
      this._cleanup.push(off);
    }));
    try { await scanned; } catch (e) { if (begun) begun(); throw e; }
    if (this._disposed) throw new Error('the world was disposed while the hub scanned');
    this.reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const mod = this._world, looks = await mod.load({ timed: (name, f) => this._step(name, f) });   // the world's looks (og: looks.json), before the renderer

    const canvas = document.createElement('canvas'); canvas.style.cssText = 'display:block;width:100%;height:100%'; this.append(canvas);
    const renderer = this._renderer = new THREE.WebGPURenderer({ ...DEPTH, canvas, antialias: false, powerPreference: 'high-performance', trackTimestamp: !!window.__T180_WORLD_TIMING__ });
    const byThree = renderer.onDeviceLost; renderer.onDeviceLost = (info) => { byThree.call(renderer, info); this._lost(info && info.reason, info && info.message); };
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    await this._step('renderer.init', () => renderer.init().catch((e) => { throw Object.assign(e, { card: true }); }));   // card: it was the graphics that did not come (page.js noCard)
    offsetsFor(renderer); renderer.compileYieldInterval = COMPILE_OPENING_MS;
    const device = renderer.backend && renderer.backend.device;   // heard at the device itself too: three passes over one that was destroyed
    if (device) { device.lost.then((info) => this._lost(info.reason, info.message)); device.addEventListener('uncapturederror', (e) => { this._gpuError = String((e.error && e.error.message) || e.error).slice(0, 300); }); }
    if (renderer.backend && renderer.backend.isWebGPUBackend) whileOpen(device, () => !!(this._disposed || this._gone));
    if (this._disposed || this._gone) { renderer.dispose(); throw new Error('the world was let go while its renderer opened'); }
    const pool = renderer.backend && renderer.backend.isWebGPUBackend ? poolSmall(renderer.backend.device) : null;   // before the first buffer is made (cardpool.js)
    const bc = (() => { try { return renderer.hasFeature('texture-compression-bc'); } catch (e) { return false; } })();
    W.bc = bc; W.backend = renderer.backend && renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2';
    const done = () => (renderer.backend.device ? renderer.backend.device.queue.onSubmittedWorkDone() : Promise.resolve());

    // ---- the cars: one slot per car the hub found, in its order (the world places the slots: slot(i, frame)) ----
    // L361: a car and its active version are one car (controller.js pairActives), so one slot; the slot wears the version picked for it (sl.car is
    // that version, { id, skins }), and a slot whose version changes is worn again from that version's own kn5 and skins (wear, below)
    const version = (c) => ({ id: c.id, skins: c.skins.map((s) => s.id) });
    const st0 = home.state, cars = st0.cars.map((c) => ({ ...version(c), active: c.active ? version(c.active) : null })), N = Math.max(1, cars.length);
    const slotOf = (id) => cars.findIndex((x) => x.id === id || (x.active && x.active.id === id));   // -1: not one of the ring's cars
    const variantIn = (i, id) => { const c = cars[i]; return !c ? null : c.active && c.active.id === id ? c.active : c; };
    W.cars = cars.length; carsAre(N);   // the builder's hub is built for as many (hub/stand.js)
    const scene = new THREE.Scene();
    this._cleanup.push(() => renderer.dispose());

    // the cars' light (L338): the world's light set reaches a car only through slotReach; every other car material is its unlit copy (the
    // reasons are og.js's, at its light set). The fallback for a car mesh with no material is the core's own (it was the ring's fixture material)
    const NO_LIGHTS = lightsOf([]), unlitOf = new WeakMap();
    const unlit = (m) => { let u = unlitOf.get(m); if (!u) { u = m.clone(); u.lightsNode = NO_LIGHTS; unlitOf.set(m, u); } return u; };
    const baseOf = (mesh) => { const m = mesh.material, b = mesh.userData.lit; if (b && (m === b || unlitOf.get(b) === m)) return b; mesh.userData.lit = m; return m; };
    const carDark = new THREE.MeshPhysicalMaterial({ color: 0x16181d, roughness: 0.5, metalness: 0, side: THREE.DoubleSide }); carDark.lightsNode = NO_LIGHTS;
    const meshReach = (mesh, on) => { const b = baseOf(mesh); mesh.material = on || b === carDark ? b : unlit(b); };
    const slotReach = (sl, on) => { for (const m of sl.reach) meshReach(m, on); if (sl.placed) for (const mesh of sl.placed.children) meshReach(mesh, on); if (sl.far) meshReach(sl.far, on); };
    const slots = [];
    const slot = (i, f) => {   // a slot's record, made as the world places it: its group at the frame, in the scene; its turn group; the car's footprint
      const sg = new THREE.Group(); sg.position.set(f.x, 0, f.z); sg.rotation.y = f.rotY; scene.add(sg); sg.updateMatrixWorld(true);
      const turn = new THREE.Group(); sg.add(turn);
      const rec = { i, sg, turn, half: uniform(new THREE.Vector2(0.01, 0.01)), reach: [], car: variantIn(i, st0.choice.car), placed: null, placedId: null, skin: null, angle: 0 };
      slots.push(rec); return rec;
    };
    const indexOf = (id) => Math.max(0, slotOf(id));
    let chosen = indexOf(st0.choice.car);
    const camera = new THREE.PerspectiveCamera(mod.lens.fov, 16 / 9, mod.lens.near, mod.lens.far);
    // ---- the cars: read through the cache (one read a car, one a skin, kept for the session), placed in their slots ----
    const count = W.count;
    // a car's picture is read once and sent once: what the page holds of it goes when it is whole on the card (letgo.js). One no car wears now stays as it was read
    const carPictures = pool ? createPicturesGo({ renderer, sending: (t) => sender.holds(t) }) : null; if (carPictures) count.made = (t) => carPictures.watch(t);
    const carDir = (id) => `${home.state.scan.acRoot.replace(/[\\/]+$/, '')}\\content\\cars\\${id}`;
    const files = new Map();
    // the parsing, off the page's thread: one worker for the session, its answers matched by id
    const worker = new Worker(HERE('./parse-worker.js')), asks = new Map(); let askId = 0;
    worker.onmessage = (e) => { const a = asks.get(e.data.id); if (!a) return; asks.delete(e.data.id); if (e.data.ok) a.res(e.data); else a.rej(new Error(e.data.message)); };
    worker.onerror = (e) => { const err = new Error(`the world's worker failed: ${e.message || 'no message'}`); for (const a of asks.values()) a.rej(err); asks.clear(); };
    this._cleanup.push(() => worker.terminate());
    const parse = (kind, buf, more = {}) => new Promise((res, rej) => { const id = ++askId; asks.set(id, { res, rej }); worker.postMessage({ ...more, id, kind, bytes: buf, bc }, buf ? [buf] : []); });
    // the intro shows one of these cars at the next opening: what it keeps of them (intro/keep.js) is laid by as they are read here, once a car, so no file is read for it
    const Light = window.T180IntroKeep || null, lightKnown = Light ? Light.known().catch(() => null) : Promise.resolve(null);
    // a big file, asked for a piece at a time, each after the one before has come (world.rs read_piece: 8 fixed bytes, the file's whole length, the
    // piece's bytes). An answer that does not begin with those 8 is the whole file, from a reader that knows no pieces
    const PIECE_MAGIC = [0, 0x54, 0x31, 0x38, 0x30, 0x70, 0x63, 0];   // "\0T180pc\0", as world.rs has it
    const wholeFile = async (path, piece = 0) => {
      const bad = (why) => new Error(`${path.split(/[\\/]/).pop()} did not come whole: ${why}`);
      let out = null, at = 0;
      do {
        const answer = await this.invoke('world_read', { path, from: at, len: piece || (this._loop ? PIECE : PIECE_OPENING) }), b = new Uint8Array(answer), isPiece = PIECE_MAGIC.every((v, i) => b[i] === v);
        if (!isPiece && !out) return answer;
        if (!isPiece || b.length < 16) throw bad(`the answer at byte ${at} is not a piece`);
        const total = Number(new DataView(b.buffer, 8, 8).getBigUint64(0, true)), n = b.length - 16;
        if (!out) out = new Uint8Array(total);
        if (total !== out.length) throw bad(`its length went from ${out.length} to ${total} bytes while it was read`);
        if (n === 0 && at < total) throw bad(`an empty piece at byte ${at} of ${total}`);
        if (at + n > total) throw bad(`${at + n} bytes came of ${total}`);
        out.set(b.subarray(16), at); at += n;
      } while (at < out.length);
      return out.buffer;
    };
    const skinTex = async (path, srgb, small, seen = null) => {
      const buf = await (small ? this.invoke('world_read', { path, maxSide: SMALL_SIDE }) : wholeFile(path)), b = new Uint8Array(buf);
      if (this._record) this._record.event('file', 0, b.length / 1e6);
      // the intro's small picture of it is made in the worker, beside the reading: halved here from 4096 a side it held the page for up to 130 ms (seen: told it, or the promise of it)
      if (!isDds(b)) { if (seen) seen(parse('image', b.slice().buffer).then((a) => a.light, (e) => { console.warn(`the intro keeps no small picture of one: ${e && e.message}`); return null; })); return texFromImage(b, srgb, count); }
      const read = await parse('tex', buf, { light: !!seen }); if (seen) seen(read.light); return texFromPlan(read.plan, srgb, count);
    };
    // THE CAR'S OWN PICTURES THAT EVERY ONE OF ITS SKINS COVERS are never seen, and the largest of all (4096 a side, 32-bit): the worker leaves them behind. A skin made since
    // without one of them asks for it (model.bring), and the file is read again for that
    const inEverySkin = (listing) => { const lists = Object.values((listing && listing.skins) || {}).map((l) => new Set(l.map((p) => p.split(/[\\/]/).pop().toLowerCase()))); return lists.length ? [...lists[0]].filter((n) => lists.every((l) => l.has(n))) : []; };
    const bringer = (model, listing) => { let line = Promise.resolve(); return (names) => { const run = line.then(async () => { const only = names.filter((n) => model.spared.has(n)); if (!only.length) return;
      await model.take((await parse('car', await wholeFile(listing.kn5), { only })).car.textures); for (const n of only) model.spared.delete(n); }); line = run.catch(() => {}); return run; }; };
    // what of a car could not be read is said on the page, too, by the car's name (drive/layer.js): told once
    const toldOf = new Set(), carUnread = (car, skin, message, paint = false) => this.dispatchEvent(new CustomEvent('world-car-failed', { bubbles: true, detail: { car, skin, message, paint } }));
    const paintMissed = (car, skin, name, e) => { const k = `${car}|${skin}|${name}`; if (toldOf.has(k) || this._disposed) return; toldOf.add(k); const message = `${name}: ${(e && e.message) || e}`; console.error(`a picture of a skin was not read, and the car wears its own there (${car}, ${skin}): ${message}`); carUnread(car, skin, message, true); };
    /** A skin's own model of the graphics on it (src/paint/skin writes it): its shapes and its pictures. */
    const marksIn = async (path) => { const { car } = await parse('car', await wholeFile(path)), by = new Map(); for (const t of car.textures) by.set(t.name.toLowerCase(), t.plan ? texFromPlan(t.plan, true, count) : await texFromImage(t.bytes, true, count)); return { list: stickersOf(car, { texture: (n) => by.get(n.toLowerCase()) }), textures: [...by.values()] }; };
    const freeMarks = (v) => { for (const q of v.marks || []) { q.geometry.dispose(); q.material.dispose(); const u = unlitOf.get(q.material); if (u) u.dispose(); } };
    const hang = createHang({ on: (sl, m, yes) => { const i = sl.reach.indexOf(m); if (yes && i < 0) sl.reach.push(m); else if (!yes && i >= 0) sl.reach.splice(i, 1); }, ride: (sl) => (W.rock ? W.rock.body(sl) : null),
      ready: async (sl, meshes) => { slotReach(sl, sl.i === theme.lit()); if (!marksReady) return; await marksReady(sl, meshes); } }); let marksReady = null;   // (before the hub's own opening compile they are made ready with all the rest)
    const carReads = {   // by name, so an idle shot's car can be read and let go apart from the cache (the idle shots' stage, below)
      read: async (kind, id, skin) => {
        if (kind === 'model') {
          const listing = await this.invoke('world_car', { path: carDir(id) }); files.set(id, listing);
          const buf = await wholeFile(listing.kn5);
          const light = await lightKnown, has = light && light.get(id);
          const model = await buildModel((await parse('car', buf, { keep: light && !(has && has.size === buf.byteLength) ? id : null, spare: inEverySkin(listing) })).car);
          model.bring = bringer(model, listing); return model;
        }
        const small = skin.endsWith(SMALL), skinId = small ? skin.slice(0, -SMALL.length) : skin;
        const model = await cache.model(id), listing = files.get(id), list = (listing && listing.skins[skinId]) || [];
        const over = skinOverrides(list, model.used);   // the skin's pictures whose name a material uses (case as AC ignores it)
        if (model.spared.size) await model.bring([...model.spared].filter((n) => !over.has(n)));   // a skin that came since, without a picture all the others have
        const local = new Map(), lent = new Map(), pending = [], light = await lightKnown, wasSkin = light && light.get(id), forIntro = light && !(wasSkin && wasSkin.skin === skinId) ? {} : null;
        const tex = (name, srgb) => {
          const key = name.toLowerCase() + (srgb ? '|s' : '|l');
          if (!over.has(name.toLowerCase())) return model.kn5Tex(name, srgb);
          if (lent.has(key)) return lent.get(key);   // the car's own, where the skin's could not be read
          if (!local.has(key)) {
            const tx = new THREE.Texture(); local.set(key, tx);
            pending.push(skinTex(over.get(name.toLowerCase()), srgb, small, forIntro && ((p) => { forIntro[name.toLowerCase()] = p; })).then((real) => { local.set(key, real); }, async (e) => {
              paintMissed(id, skinId, name, e); const n = name.toLowerCase(); if (model.spared.has(n)) await model.bring([n]); local.delete(key); lent.set(key, model.kn5Tex(name, srgb)); }));
          }
          return local.get(key);
        };
        // the skin's own textures are read first, then the materials made with them
        const worn = new Set(); model.materials.forEach((m) => { for (const s of shownPictures(m)) { tex(s.texture, s.srgb); worn.add(s.texture.toLowerCase()); } });
        for (const m of model.materials) for (const s of m.samplers) if (/^tx(Diffuse|Detail)$/.test(s.name) && over.has(s.texture.toLowerCase()) && !worn.has(s.texture.toLowerCase())) console.warn(`a colour picture of a skin is worn by nothing: ${s.texture} (${m.name})`);
        // how it shines and which single pieces it colours, from the skin's own file: without it a chrome part stands pale and dull. One that cannot be read costs the car that and no more
        const ini = list.find((p) => /[\\/]ext_config\.ini$/i.test(p)), names = model.materials.map((m) => m.name), dyed = new Map(); let shine = new Map(), own = [];
        if (ini) try { const text = new TextDecoder().decode(await wholeFile(ini)); shine = finishesOf(text); own = readSections(text); } catch (e) { console.error(`the finish of a skin was not read (${id}, ${skinId}): ${(e && e.message) || e}`); }
        for (const s of own) if (s.picture && !dyed.has(s.picture)) { dyed.set(s.picture, null); const file = list.find((p) => p.split(/[\\/]/).pop().toLowerCase() === s.picture.toLowerCase());
          pending.push((file ? skinTex(file, true, small) : Promise.reject(new Error("it is not in the skin's folder"))).then((t) => { dyed.set(s.picture, t); local.set(`piece|${s.picture}`, t); }, (e) => paintMissed(id, skinId, s.picture, e))); }
        const file = list.find((p) => p.split(/[\\/]/).pop().toLowerCase() === STICKERS); let marks = null; if (file) pending.push(marksIn(file).then((m) => { marks = m; }, (e) => { console.error(`the graphics of a skin were not read (${id}, ${skinId}): ${(e && e.message) || e}`); }));
        await Promise.all(pending);
        if (forIntro) (async () => { const pics = {}; for (const n in forIntro) { const p = await forIntro[n]; if (p) pics[n] = p; }
          await parse('skin', null, { car: id, skin: skinId, pics }); const k = light.get(id); if (k) k.skin = skinId; })().catch((e) => console.warn(`the intro's small pictures of a skin were not kept: ${e && e.message}`));
        const materials = finished(model.materials.map((m) => pbrFor(m, tex)), shine, names), flat = (c) => { const k = `colour|${c}`; if (!local.has(k)) local.set(k, flatPicture(c)); return local.get(k); };
        const pieces = piecesOf(own, { groups: model.group.children.filter((m) => m.isMesh).map((m) => ({ mat: m.userData.mat, names: (m.userData.parts || []).map((p) => p.name) })), materials, picture: (f) => dyed.get(f), flat });
        return { materials, pieces, textures: [...local.values(), ...(marks ? marks.textures : [])], marks: marks && marks.list };
      },
      onDrop: (v) => { if (v.dispose) v.dispose(); else { for (const m of allOf(v)) { m.dispose(); const u = unlitOf.get(m); if (u) u.dispose(); } for (const x of v.textures || []) x.dispose(); freeMarks(v); } },   // (L338: and each material's unlit copy)
    };
    // a car's full set read for one who walks up to it is handed to the cache when he takes that car (takeCar), not read again: `<car>|<skin>` -> its promise
    const handed = new Map();
    const cache = createCarCache({ root: st0.scan.acRoot, ...carReads, read: (kind, id, skin) => { const k = `${id}|${skin}`, set = kind === 'skin' && handed.get(k); if (!set) return carReads.read(kind, id, skin); handed.delete(k); return set; } });
    // THE ONE WAY OUT FOR A CAR'S SHAPE: a copy of what its bay holds, in the car's own metres, for the statues in the Ring (roadside/ring/cars.js). The copy is
    // the asker's to hand to a worker; the bay's own arrays stay. It is read through the cache, so a car a bay has read is not read twice. Nothing of it is written
    W.carList = () => this.home.state.cars.map((c) => ({ id: c.id, name: c.name }));
    W.carShape = async (id) => { const model = await cache.model(id);
      return { corners: model.group.userData.assembly || null, groups: model.group.children.filter((m) => m.isMesh && m.geometry.index).map((m) => { const g = m.geometry, mat = model.materials[m.userData.mat] || {};
        return { name: mat.name || '', shader: mat.shader || '', blend: !!mat.alphaBlend, positions: g.attributes.position.array.slice(), normals: g.attributes.normal.array.slice(), indices: g.index.array.slice(), parts: (m.userData.parts || []).map((p) => ({ name: p.name, path: p.path || '', i0: p.i0, ni: p.ni })) }; }) }; };
    function buildModel(car) {   // the worker's answer: materials, meshes merged by material, their bounds, each texture planned
      const used = new Set(car.materials.flatMap((m) => m.samplers.map((s) => s.texture.toLowerCase())));
      const byName = new Map(car.textures.map((x) => [x.name.toLowerCase(), x]));
      const mine = new Map(); let waits = [];
      const kn5Tex = (name, srgb) => {
        const key = name.toLowerCase() + (srgb ? '|s' : '|l'); if (mine.has(key)) return;
        const x = byName.get(name.toLowerCase()); if (!x) return;
        mine.set(key, null);
        if (x.plan) mine.set(key, texFromPlan(x.plan, srgb, count));
        else waits.push(texFromImage(x.bytes, srgb, count).then((tx) => { mine.set(key, tx); }, (e) => console.error(`a texture of the car did not load (${name}): ${e.message}`)));
      };
      // every texture the materials show is made now, so a skin made later finds them ready
      const makeAll = () => { for (const m of car.materials) for (const s of shownPictures(m)) kn5Tex(s.texture, s.srgb); byName.clear(); };
      makeAll(); car.textures.length = 0;   // the pictures are their textures' now: a second hold on the bytes would keep them after those let go (letgo.js)
      const group = new THREE.Group(), geos = [];
      for (const g of car.groups) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(g.positions, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(g.normals, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(g.uvs, 2));
        geo.setIndex(new THREE.BufferAttribute(g.indices, 1)); geos.push(geo);
        if (g.wheel) geo.setAttribute('aWheel', new THREE.BufferAttribute(g.wheel, 1));   // L361: where each vertex hangs in the car's wheel assembly (kn5car.js assemblyOf)
        count.geo += g.positions.length / 3 * 32 + g.indices.length * 4;
        const mesh = new THREE.Mesh(geo, null); mesh.userData.mat = g.material; mesh.userData.parts = g.parts || null; group.add(mesh);   // L362 outlets: its meshes' names and index runs (kn5car.js mergeByMaterial; themes/turbine.js)
      }
      group.userData.assembly = car.assembly || null;   // L361: the corners, for a world that turns the wheels (themes/mirror.js)
      const lo = car.bounds ? car.bounds.lo : [-1, 0, -2], hi = car.bounds ? car.bounds.hi : [1, 1, 2];
      group.position.set(-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2);
      // which end the nose is: the front wheels' side (as themes/mirror.js cornersOf reads the corners: LF, RF, LR, RR), +z where the car has no wheels to tell by
      const axle = (ks) => { const w = ks.map((k) => Array.isArray(car.assembly) && car.assembly[k] && car.assembly[k].wheel).filter(Boolean); return w.length ? w.reduce((a, x) => a + x.o[2], 0) / w.length : null; }, zf = axle([0, 1]), zr = axle([2, 3]);
      const model = { group, used, spared: new Set(car.spared), take: async (textures) => { waits = []; for (const x of textures) byName.set(x.name.toLowerCase(), x); makeAll(); await Promise.all(waits); }, materials: car.materials, half: [(hi[0] - lo[0]) / 2, (hi[2] - lo[2]) / 2], high: hi[1] - lo[1], fwd: zf === null || zr === null || zf >= zr ? 1 : -1, tris: geos.reduce((n, g) => n + g.index.count / 3, 0),
        kn5Tex: (name, srgb) => mine.get(name.toLowerCase() + (srgb ? '|s' : '|l')) || null,
        dispose() { for (const g of geos) g.dispose(); for (const x of mine.values()) if (x) x.dispose(); } };
      return Promise.all(waits).then(() => model);
    }
    const bodyOf = (model) => { const g = model.group.clone(); g.position.y += theme.standHeight; return g; };   // a car's own copy of the model, stood on this world's tops
    // a slot's car, measured as it is placed: its footprint for the deck, and its size and nose end for a camera that stands by it (the idle shots)
    const sized = (sl, model) => { sl.half.value.set(model.half[0], model.half[1]); sl.size = { len: 2 * model.half[1], wid: 2 * model.half[0], hgt: model.high, fwd: model.fwd }; };
    const lastWorn = (id, skins) => { const own = (home.state.skins || {})[id]; return skins.includes(own) ? own : skins[0] || null; };   // the skin last picked for a car, or its first
    const skinFor = (sl) => { const st = home.state; return sl.car.id === st.choice.car && st.choice.skin ? st.choice.skin : lastWorn(sl.car.id, sl.car.skins); };
    const failedCar = (sl, e) => { const message = (e && e.message) || String(e); console.error(`the world could not show ${sl.car.id}: ${message}`); carUnread(sl.car.id, null, message); };
    // wear a skin: its material set from the cache; with no skin folder, the kn5's own textures
    // a material set's textures sent to the GPU before any frame draws them (else the first frame that does uploads them, a hitch in a glide)
    const upload = (materials) => { for (const m of materials) for (const p of picturesOf(m)) renderer.initTexture(p); };
    // sharp: the skin's full pictures, else its small set (SMALL SKINS FIRST, above). The wear asked last is the one shown when the reads land in
    // another order (a small set never replaces the full one asked after it); an unplaced slot takes whichever lands first.
    // NO COMPILE HERE (L335 part 2, E's L341 BLOCKING): a wear compiled its set on a clone, which was never disposed (+14 render objects a skin change,
    // +21 a sharpen); measured with the open's compile alone, a skin change on L's cars makes no new pipeline, so the wear swaps materials as at bb49977
    const sending = new WeakMap();   // a set whose pictures are on their way to the card in pieces (holdCar) -> when they are whole: worn before that, it would show half of them
    const wear = async (sl, skin, sharp = isNear(sl.i)) => {
      const ask = sl.asks = (sl.asks || 0) + 1;
      const model = await cache.model(sl.car.id);
      const set = skin ? await cache.skin(sl.car.id, sharp ? skin : skin + SMALL) : { materials: model.materials.map((m) => pbrFor(m, model.kn5Tex)) };
      if (sending.has(set)) await sending.get(set);
      if (ask !== sl.asks && sl.placed) return;
      upload(allOf(set));
      // a slot first placed, or now wearing another version (L361): that version's own model, in place of the one it wore. The same where the skin colours other single pieces than the last (skinpieces.js)
      const old = sl.placed, g = stoodIn(sl.placedId === sl.car.id ? old : null, set, () => bodyOf(model));
      if (g !== old) { if (old) old.removeFromParent(); sl.turn.add(g); sl.placed = g; sl.placedId = sl.car.id; sized(sl, model); }
      sl.set = set; for (const mesh of g.children) mesh.material = materialOf(mesh, set) || carDark;
      hang.hang(sl, set); slotReach(sl, sl.i === theme.lit());   // L338: a set put on takes the light set only in the lit slot
      if (theme.wear) theme.wear(sl, sl.placed);   // L361, THE HOOK (plan_hub_themes section 5): a world that dresses a car's materials its own way (reflection.js) is told each time they are set
      if (sl.stood && sl.stood !== g) freed(sl.stood); sl.stood = g;   // (the last car stood here, and not whatever stands: Paint puts one of its own in between, and may put this one back)
      sl.skin = skin; sl.sharp = sharp || !skin;
    };
    const place = (sl, sharp) => (sl.car ? wear(sl, skinFor(sl), sharp).catch((e) => failedCar(sl, e)) : Promise.resolve());

    const isNear = (i) => { const d = Math.abs(i - chosen) % N; return Math.min(d, N - d) <= SHARP; };
    // THE CARS ARE ASKED FOR BEFORE THE WORLD IS BUILT: read by the native side and taken apart in the worker while the building and the desert are made. AHEAD at a time,
    // the chosen one first, so a full garage's files are never all in memory at once. One that fails here is asked for again as it is placed, and is told of there
    const outward = [...new Set([0, ...Array.from({ length: N }, (_, k) => [k + 1, -(k + 1)]).flat()].map((d) => ((chosen + d) % N + N) % N))];
    const ahead = (() => { const left = [...outward], next = async () => { while (left.length && !this._disposed) { const i = left.shift(), car = variantIn(i, st0.choice.car); if (!car) continue;
      const skin = skinFor({ car }); try { if (skin) upload(allOf(await cache.skin(car.id, isNear(i) ? skin : skin + SMALL))); else await cache.model(car.id); } catch (e) { /* asked for again by place(), which says it */ } } };
      return Promise.all(Array.from({ length: AHEAD }, next)); })();
    // the cars from before, for the place behind the hub (protocars.js): the place asks here how many plates it needs and whose names, and says when it stands. Nothing of them is read before the hub is shown
    const protos = st0.protos.slice(0, PROTOS_MOST).map((c) => ({ id: c.id, name: c.name, skin: lastWorn(c.id, c.skins.map((s) => s.id)) })); let protoCars = null, protosMay = null, plates = null; const protosStand = () => { if (protoCars && plates) protoCars.stand(plates).catch((e) => console.error(`the cars from before do not stand: ${e && e.message}`)); };   // whichever is there first, the place or its cars
    scene.userData.protos = { names: protos.map((c) => c.name), stand: (list) => { plates = list; protosStand(); }, shown: () => { placeIn = true; } }; let placeIn = false;
    // the beginners' car, on a plate of its own in the hub (hub/novice.js). In sight from where the hub opens, so it is read with the opening and stands when that ends
    const novices = st0.novices.slice(0, 1).map((c) => ({ id: c.id, name: c.name, skin: lastWorn(c.id, c.skins.map((s) => s.id)) })); let noviceCars = null, noviceMay = null; scene.userData.novice = novices[0] || null;
    const theme = await mod.build({ renderer, scene, camera, cars, N, looks, slot, slots, chosen: () => chosen, NO_LIGHTS, meshReach, slotReach,
      timed: (name, f) => this._step(name, f), cleanup: (...f) => this._cleanup.push(...f), disposed: () => !!this._disposed, W,
      readCoords: (id) => this.invoke('world_read', { path: `${carDir(id)}\\extension\\car_coordinates.lua` }) });   // L361 O: a car's turbines and exhausts (themes/turbine.js)
    if (slots.length !== N) throw new Error(`the world placed ${slots.length} slots for ${N} cars`);

    // the chosen car and SHARP either side in their full pictures: a car wearing its small set (or not placed yet) is read in full and swapped
    const sharpen = (span = SHARP) => {   // the reads' promise: W.sharpDone after the open (the intro covers it, L330); a glide's call need not wait on it
      const reads = [];
      for (let d = -span; d <= span; d++) {
        const sl = slots[((chosen + d) % N + N) % N]; if (!sl.car) continue;
        // the chosen car wears what the hub says is chosen and what is driven, not what it stood there in; on foot he takes it as it stands (takeCar)
        const skin = sl.placed && (d || onFoot || sl.car.id !== home.state.choice.car) ? sl.skin : skinFor(sl); if (sl.placed && sl.sharp && sl.skin === skin) continue;
        reads.push(wear(sl, skin, true).catch((e) => failedCar(sl, e)));
      }
      return Promise.all(reads);
    };

    // ---- the flight: the world's glide; the core's contract, every world's flight honours it: a retarget mid-flight, never a queue; a cut under reduced motion ----
    // ---- the idle cameras (L365 B, idlecam.js): only a world with the room's measures has shots (W.solar: the Showroom); any input glides back ----
    // THE STAGE: what a shot needs made ready before its cut, its car lit while it shows, and what was made for it let go after.
    // A car shot may be about a car that wears its small pictures and stands unlit. Its full set is read apart from the cache (carReads.read), sent to
    // the GPU a picture at a time, and compiled in both its forms for the frame and for the mirror, all while the shot before it plays. At the cut the
    // meshes are handed the set and the light set is moved to the car (theme.light): no read and no compile, nothing that frame waits on. When its
    // shot is over the car is handed back what it wore and the set is freed, so at most two cars' extra pictures are held at a time.
    const extras = new Map();   // slot -> { uses, ask (its pictures on their way to the card), state: 'making' | 'ready' | 'failed', set, on, was, gone }
    const freeExtra = (x) => { if (x.set && !x.freed) { x.freed = true; carReads.onDrop(x.set); } };
    // THE FRAME RECORD (walk/record.js), kept while the hub is drawn, its lines in the app's own log (append_input_log: off the main thread, the file's size
    // capped). A car is its slot's number there, never its name
    const record = this._record = createRecord({ write: (text) => this.invoke('append_input_log', { text }), now: () => performance.now() });
    const sender = createSender({ renderer, frame: (f) => requestAnimationFrame(() => { const t = performance.now(); f(); record.event('sent', performance.now() - t); }) });
    this._cleanup.push(() => sender.dispose());
    const mbOf = (pics) => pics.reduce((n, p) => { const im = p.image || {}; return n + (p.isCompressedTexture ? p.mipmaps.reduce((k, m) => k + m.data.byteLength, 0) : (im.width || 0) * (im.height || 0) * 4); }, 0) / 1e6;
    const holdCar = (i) => {
      let x = extras.get(i); if (x) { x.uses++; return; }
      const sl = slots[i]; if (!sl.placed || sl.sharp || !sl.skin) return;   // it wears its full pictures already, or is not there to show (carReady says which)
      x = { uses: 1, state: 'making', set: null, on: false, was: null, gone: false, t0: performance.now(), ms: null }; extras.set(i, x);
      const id = sl.car.id, skin = sl.skin, placed = sl.placed;
      (async () => {
        record.event('asked', 0, 0, i + 1);
        x.set = await (x.read = carReads.read('skin', id, skin)); if (x.gone) return;
        // a piece a frame, and nothing of the set compiled before it is whole on the card (upload.js says why)
        const pics = [...new Set(allOf(x.set).flatMap(picturesOf))]; record.event('read', 0, mbOf(pics), i + 1);
        x.ask = sender.send(pics); sending.set(x.set, x.ask.done.catch(() => {})); const sent = await x.ask.done; if (x.gone) return;
        if (sent.dropped) throw new Error('its pictures were let go while they were sent');
        const pairs = []; for (const mesh of placed.children) { const b = materialOf(mesh, x.set); if (b) pairs.push([mesh.geometry, b], [mesh.geometry, unlit(b)]); }
        const g = new THREE.Group(); for (const [geo, mat] of pairs) { const q = new THREE.Mesh(geo, mat); q.frustumCulled = false; g.add(q); } g.updateMatrixWorld(true);
        await compileInPass(g); if (x.gone) return;
        const mirrored = theme.mirror && theme.mirror.make ? await theme.mirror.make(pairs) : true; if (x.gone) return;
        x.state = mirrored && sl.placed === placed && sl.car.id === id && sl.skin === skin ? 'ready' : 'failed'; x.ms = Math.round(performance.now() - x.t0); record.event('ready', 0, 0, i + 1);
      })().catch((e) => { x.state = 'failed'; console.error(`the world could not make car ${i} ready for an idle shot: ${e && e.message}`); }).finally(() => { if (x.gone) freeExtra(x); });
    };
    const carReady = (i) => { const sl = slots[i], x = extras.get(i); return !!sl.placed && (x ? x.state === 'ready' : !!sl.sharp); };
    const putOn = (i) => { const x = extras.get(i), sl = slots[i]; if (!x || x.state !== 'ready' || x.on) return; x.on = true; const t0 = performance.now();
      x.was = sl.placed.children.map((mesh) => baseOf(mesh));
      for (const mesh of sl.placed.children) { const b = materialOf(mesh, x.set); if (b) mesh.material = b; }
      slotReach(sl, sl.i === theme.lit()); record.event('put on', performance.now() - t0, 0, i + 1); };
    const takeOff = (i) => { const x = extras.get(i), sl = slots[i]; if (!x || !x.on) return; x.on = false; if (!sl.placed) return;
      sl.placed.children.forEach((mesh, k) => { if (x.was[k] && allOf(x.set).includes(baseOf(mesh))) mesh.material = x.was[k]; });   // only where it still wears the set
      slotReach(sl, sl.i === theme.lit()); };
    const letGo = (i) => { const x = extras.get(i); if (!x || --x.uses > 0) return; takeOff(i); extras.delete(i); x.gone = true; if (x.state !== 'making') setTimeout(() => { const t0 = performance.now(); freeExtra(x); record.event('let go', performance.now() - t0, 0, i + 1); }, 100); else if (x.ask) x.ask.drop(); };
    this._cleanup.push(() => { for (const x of extras.values()) { x.gone = true; if (x.state !== 'making') freeExtra(x); } extras.clear(); });
    const nearArea = (name, ask) => (theme.near ? theme.near(name, ask) : null);   // an area's close version (the world's: themes/solar_carpark.js near)
    let shotName = '';   // the idle shot shown last (the frame record)
    const idleStage = {
      has: (name) => nearArea(name, false) !== null, landIn: () => !theme.landIn || theme.landIn(),
      make: (p) => { if (theme.cue) theme.cue(p.shot.name); for (const n of p.needs) nearArea(n, true); if (p.mid && p.shot.out && theme.nearAt) theme.nearAt(p.mid.pos, true); if (p.car !== null && p.car !== chosen) holdCar(p.car); },
      ready: (p) => p.needs.every((n) => nearArea(n, false) === true) && (!p.mid || !p.shot.out || !theme.nearAt || theme.nearAt(p.mid.pos, false)) && (p.car === null || p.car === chosen || carReady(p.car)),
      show: (p) => { if (p) shotName = p.shot.name; const i = p && p.car !== null && p.car !== chosen ? p.car : null;
        // near and far versions are chosen from the middle of the shot's way for as long as it runs (choosing.js): none changes in the picture
        if (p && p.mid) holdEye(camera, p.mid); else freeEye(camera);
        for (const j of [...extras.keys()]) if (j !== i) takeOff(j);
        if (i !== null) putOn(i);
        if (theme.light) theme.light(i, !p); },   // (leaving the shots: the chosen car's light comes back up)
      drop: (p) => { if (p.car !== null) letGo(p.car); },
      whole: () => !theme.whole || theme.whole(),
      ...(theme.stands ? { stands: (name) => theme.stands(name) } : {}), ...(theme.few ? { few: (name) => theme.few(name) } : {}), rewritten: () => { if (theme.rewritten) theme.rewritten(); },   // who loads the places by what the coming shots show (W.coming, areas/shows.json) says which of them stand
      // (the list of what a shot can see, so that the rest is not drawn, is made ready here too when there is one)
    };
    this._cleanup.push(() => freeEye(camera));
    const idleCars = { chosen: () => chosen, others: () => slots.filter((sl) => sl.placed && sl.i !== chosen).map((sl) => sl.i),
      at: (i, ahead) => tables.at(i, ahead) };   // where a car stands, and the way its nose will point (turn.js)
    let sunLight;
    const roomNow = () => (W.solar ? W.solar.info() : null), sunNow = () => { if (sunLight === undefined) { sunLight = null; scene.traverse((o) => { if (!sunLight && o.isDirectionalLight) sunLight = o; }); }
        return sunLight ? Math.atan2(sunLight.position.z, sunLight.position.x) : null; };
      // night: O's L365 sky (W.solar.sky(): { day, ev }), the contract in its hand-back §3; a world without it is day
    const nightNow = () => !!(W.solar && (W.solar.sky ? W.solar.sky().day < 0.5 : W.solar.night && W.solar.night()));
    const idle = createIdle({ room: roomNow, reduced: () => this.reduce.matches, cars: idleCars, stage: idleStage, sun: sunNow, night: nightNow,
      kept: { get: () => window.localStorage.getItem('t180.hub.idleShots'), set: (text) => window.localStorage.setItem('t180.hub.idleShots', text) } });   // the shots shown lately, for the next opening
    W.coming = (n) => idle.coming(n);   // the names of the next n shots
    // the idle cameras one by one (idleview.js), for whoever looks for what is wrong in them: the mouse is left alone, and the shot's name stands in the picture
    const view = createIdleView({ shots: window.T180IdleShots.SHOTS, place: window.T180IdlePlace, room: roomNow, cars: idleCars, stage: idleStage, sun: sunNow, night: nightNow });
    let viewDue = false, viewLine = null;
    const fwd = new THREE.Vector3();
    const hubPose = () => { camera.getWorldDirection(fwd); return { pos: camera.position.toArray(), dir: fwd.toArray(), fov: camera.fov }; };
    const padMoved = () => { const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const p of pads) if (p && (p.buttons.some((b) => b.pressed) || p.axes.some((a) => Math.abs(a) > PAD_DEAD))) return true; return false; };
    // window, capture, passive: heard before every listener below the window (leftcolumn.js's eat among them), and never stopped or prevented
    const heard = (e) => { if (isInput(e)) idle.input(); }, heardOpts = { capture: true, passive: true };
    for (const k of ['pointerdown', 'pointermove', 'wheel', 'keydown']) { window.addEventListener(k, heard, heardOpts); this._cleanup.push(() => window.removeEventListener(k, heard, heardOpts)); }
    // every car change (W.go, the pick from the home state below) comes here
    let sharpDue = 0;   // a glide's neighbours still to sharpen once it lands: ticks counted since the change (L365 stage 6)
    // the sound of the car on show is made ready before he starts it: once the cars stand, while the hub's shaders are still built and the intro plays, and again once he has stayed with that car for SOUND_REST
    let soundAt = null, carsStand = false; const soundReady = () => { clearTimeout(soundAt); if (hand && carsStand) soundAt = setTimeout(() => { if (this._disposed) return; if (W.away) W.away.then(soundReady); else hand.ready(onShow()); }, SOUND_REST); }; this._cleanup.push(() => clearTimeout(soundAt));
    // the cars by number, for their sound: the ring's from 0, and from N on those outside it, the cars from before and then the beginners'. onShow: the one chosen in Drive
    const outside = () => [...protos, ...novices], outOf = (i) => { const k = i - N; return k < protos.length ? protoCars && protoCars.spot(k) : noviceCars && noviceCars.spot(k - protos.length); };
    const onShow = () => { const p = home.state.proto, k = p ? outside().findIndex((c) => c.id === p.car) : -1; return k < 0 ? chosen : N + k; }, onShowId = () => { const i = onShow(); return i >= N ? outside()[i - N].id : slots[i].car ? slots[i].car.id : null; };
    const quietFor = (i) => { if (hand && i !== chosen) hand.leave(); if (panel) panel.wake(); soundReady(); };   // another car is chosen: the one that runs goes off
    const goNow = (i, there = false) => {   // there: the camera is at the car at once (he walked up to it), and its neighbours are sharpened as after a glide
      // (sharpen, once chosen is i, places the car if it was not yet, in its full pictures, while the glide runs)
      quietFor(i); if (this.reduce.matches) { chosen = i; theme.cut(i); return sharpen(); }
      // L365 stage 6 (his 04:17: "when changing cars in reflection point, there is a noticible hitch in frame rate huge ugly stutter"): a glide
      // sharpens only the car it flies TO, and only if that one is not sharp yet; its NEIGHBOURS wait for the landing (tick, below). A neighbour worn again
      // is new materials, which a world compiles again (reflection.js compileAgain: 40-100 meshes, 144-367 ms of three's compile in 8 ms slices), and at
      // the start of the flight that was 12-27 frames of 12-17 ms on a 4.2 ms display (A's trace, p-l365-load-A_2026-12-14.md stage 6)
      if (there) theme.cut(i); else theme.go(i);
      chosen = i; const worn = sharpen(0); sharpDue = 1; return worn;
    };
    let onFoot = null;   // the car being taken on foot, while the hub's choice of it comes back through go(): { i, worn }
    let trip = null, startTo = null;   // the camera's flight to the protos and to the beginners' car, and back (below); startTo: the plate asked for, while what stands there is still made ready
    const isAway = () => !!trip && trip.state().at !== 'hub';
    const go = (i) => {
      idle.input();   // a car chosen from anywhere ends the idle loop, and the glide starts from where its camera is
      i = ((i % N) + N) % N;
      if (isAway()) { trip.home(i); if (i !== chosen) goNow(i, true); sayProtos(); return; }   // the hub's own camera waits at that car, and the flight comes in to it
      if (i === chosen && !theme.gliding()) return;
      quietFor(i); if (onFoot && onFoot.i === i) { onFoot.worn = goNow(i, true); return; }
      goNow(i);
    };
    // the chosen car's turn: a drag, a fling easing back to the slow turn (none under reduced motion). L361 (his 14:52): the drag moves a target
    // and the drawn angle eases to it each frame (turn.js), so a one-pixel move is smooth, not a snap
    const turner = createTurn({ reduced: () => this.reduce.matches, baseAt: theme.baseTurn || null });   // a world may make the slow turn wander (his 18:17)
    const tables = createTables({ slots, chosen: () => chosen, turner, reduced: () => this.reduce.matches, all: !theme.baseTurn });   // every car turns, whatever has the camera; a world with a turn of its own (the Reflection Point) sees to its other cars itself
    let drag = null;   // the hand on the car (below): { id, held: its bit in e.buttons, x, on: the car follows it }
    const clock = holdClock(renderer._nodes && renderer._nodes.nodeFrame);   // water, steam and leaves move by the world's own time (loop.js)
    W.dt = 0;       // the time this frame moved by, in seconds
    W.frames = 0;   // frames ticked: what runs once a frame (the places' clock, outside/desert.js) goes by this, not by time
    let show = null;   // what a running car shows (below)
    let shot = false;   // an idle shot had the camera this frame (the frame record)
    const quiet = W.rest = createRest({ scene });
    const tick = (dt, gap = dt) => {
      W.frames++; W.dt = dt; clock.tick(dt); air.step(dt); quiet.step();
      theme.tick(dt);
      if (sharpDue && sharpDue++ > 2 && !theme.moving()) { sharpDue = 0; sharpen(); }   // the glide landed: its neighbours in their full pictures now (goNow)
      const now = performance.now(); if (painter) painter.turn(dt); tables.step(gap, now, walk.on() || !!painter);   // by the clock, so no stop makes them stick (loop.js) (while he walks the car and its deck stand still)
      theme.place();
      if (flying || padMoved() || (hand && hand.revving())) idle.input();   // flying is input, and so is a foot held down: no idle shot starts under either
      if (trip && !isAway()) { camera.getWorldDirection(fwd); trip.saw(camera.position.toArray(), fwd.toArray(), camera.fov, dt); }
      if (startTo !== null && missedAt(startTo)) { const c = [...protos, ...novices][startTo]; startTo = null; carUnread(c.id, null, 'it could not be read'); sayProtos(); }
      if (startTo !== null && readyAt(startTo)) { const k = startTo; startTo = null; if (k < protos.length && theme.bring) theme.bring('protos'); trip.to(chosen, k); sayProtos(); }   // from wherever the camera is, in one movement; never to a plate whose car, in its full pictures, is not there yet: the panel says so meanwhile, and the camera goes on with what it does
      const ap = trip && trip.frame(dt);
      if (ap) { idle.input(); camera.position.set(...ap.pos); camera.lookAt(...ap.target); if (camera.fov !== ap.fov) { camera.fov = ap.fov; camera.updateProjectionMatrix(); } }
      if (trip) { const at = trip.state().at; if (at !== awayAt) sayProtos(); inFlight(at === 'out' || at === 'back'); carFirst(makesReady() || paintWaits); }
      if (viewDue && idle.state().state === 'wait') { viewDue = false; view.open(renderer.toneMappingExposure); }   // (a run that is on its way back gets there first)
      const ip = view.on() ? view.frame(dt) : idle.frame(dt, hubPose(), renderer.toneMappingExposure);   // the idle cameras, over the place the world just gave the camera
      shot = !!ip; if (ip) { camera.position.set(...ip.pos); camera.lookAt(ip.pos[0] + ip.dir[0], ip.pos[1] + ip.dir[1], ip.pos[2] + ip.dir[2]);
        if (camera.fov !== ip.fov) { camera.fov = ip.fov; camera.updateProjectionMatrix(); } renderer.toneMappingExposure = ip.exposure; }
      if (viewLine) { const say = view.line(); if (viewLine.textContent !== say) viewLine.textContent = say; }
      const from = (ip && ip.near) || (painter ? PAINT_NEAR : mod.lens.near); if (camera.near !== from) { camera.near = from; camera.updateProjectionMatrix(); }   // a shot far out begins to draw further off (idleshots.js air)
      if (flying) { const fp = pilot.frame(dt); camera.position.set(...fp.eye); camera.lookAt(...fp.target); if (fp.fov && camera.fov !== fp.fov) { camera.fov = fp.fov; camera.updateProjectionMatrix(); } if (pilot === walk) walkCars(fp.eye); guest.step(now / 1000, fp.eye[0], fp.eye[2]); }   // F7 or on foot: the free pose over the hub's (the next frame after it ends is the hub's again: the world places the camera each frame)
      if (painter) { idle.input(); camera.getWorldDirection(fwd); hubEye.eye.copy(camera.position); hubEye.target.copy(camera.position).addScaledVector(fwd, 10); const p = painter, at = p.frame(dt, hubEye); camera.position.set(...at.eye); camera.lookAt(...at.target); if (camera.fov !== at.fov) { camera.fov = at.fov; camera.updateProjectionMatrix(); } p.look(); }
      if (hand) hand.stay(!!painter);   // while a car is painted the room for sound is awake: a graphic is heard as it is laid on
      if (hand && (walk.on() || hand.sounding() || painter)) { camera.getWorldDirection(fwd); hand.frame(camera.position.toArray(), fwd.toArray(), painter ? null : besides()); }
      if (farCars) farCars.frame(eyeFor(camera));   // the camera is where this frame has it: which cars are far enough off for their copies
      if (noviceCars) noviceCars.frame(eyeFor(camera), true, true, !!W.flight);
      if (protoCars) protoCars.frame(eyeFor(camera), !!trip && trip.state().at === 'out' && trip.state().hall, placeIn, !!W.flight);
      hang.step(slots); if (rock) rock.step(dt);   // after the far cars: a car that wears its copy shows no other
      if (music && (walk.on() || music.sounding())) { camera.getWorldDirection(fwd); music.frame(camera.position.toArray(), fwd.toArray(), !!hand && hand.revving()); }
      if (wind) wind.frame([camera.position.x, camera.position.y, camera.position.z]);
      if (theme.heat) theme.heat.tick(dt, { on: home.state.heat !== false, still: this.reduce.matches });   // by the hub's clock and its own setting (hub/heat.js)
      if (show) show.tick(dt);   // after whatever moves the car's body this frame
    };
    let painter = null; const hubEye = { eye: new THREE.Vector3(), target: new THREE.Vector3() };   // the car is being painted (below): the camera and the car's turn are the painter's, the keys and the mouse the Paint mode's
    let flying = false, nc = null, pilot = null, hand = null, rock = null, music = null, wind = null, panel = null;   // F7, the free camera, or the walk (below): pilot is the one that has the camera and the keys
    const walk = createWalk();
    // the car whose engine is his to start on foot: the one he sees to, or one outside the ring that he stands beside
    const besides = () => { const i = walk.sees(); if (i !== null || !walk.on()) return i; const at = camera.position; let best = null, near = BESIDE; for (let k = 0; k < outside().length; k++) { const s = outOf(N + k); if (!s || Math.abs(at.y - s.y) > 4) continue; const d = Math.hypot(at.x - s.x, at.z - s.z) - s.len / 2; if (d < near) { near = d; best = N + k; } } return best; };
    // whoever walks or flies leaves the way they went (areas/well/came.js), when they stop and when the window closes on them
    const came = here.came = openCame({ store: (() => { try { return window.localStorage; } catch (e) { return null; } })() }), guest = visitor(came), gone = () => { if (!here.someone) return; here.someone = false; guest.leave(); if (came.trouble) console.warn(`who came through: what is kept ${came.trouble}`); };
    window.addEventListener('pagehide', gone);
    // ---- a drag turns the chosen car: the right button from its press on, the left after DRAG_START_PX, from where the hand is then ----
    // While one mouse button is down, a second one's press and any release but the last come as moves; so a drag lives while its own button is held (e.buttons), and the first to take the car
    // keeps it. The pointer is captured only once the car follows it: a click is left as it was, and a release outside the window is still heard
    const endDrag = () => { const was = drag; drag = null; if (was && was.on) turner.up(slots[chosen].angle, performance.now()); };
    const takeHold = (e) => { drag.on = true; drag.x = e.clientX; turner.down(slots[chosen].angle, performance.now()); this.setPointerCapture(e.pointerId); };
    this.addEventListener('pointerdown', (e) => {
      if (flying || painter || (e.button !== 0 && e.button !== 2) || (drag && drag.on && drag.id !== e.pointerId)) return;
      endDrag(); drag = { id: e.pointerId, held: e.button === 2 ? 2 : 1, x: e.clientX, on: false }; if (e.button === 2) { takeHold(e); e.preventDefault(); } });
    this.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return; if (!(e.buttons & drag.held)) return endDrag();
      if (!drag.on) { if (Math.abs(e.clientX - drag.x) >= DRAG_START_PX) takeHold(e); return; }
      turner.move(e.clientX - drag.x, performance.now()); drag.x = e.clientX; });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) this.addEventListener(end, (e) => { if (drag && e.pointerId === drag.id) endDrag(); });
    this.addEventListener('contextmenu', (e) => e.preventDefault());
    // ---- the frame: one scene pass with its attachments (fixed: every world's materials write them), then the world's post over it ----
    const pp = new THREE.RenderPipeline(renderer);
    const scenePass = makeScenePass(scene, camera, theme.samples || 0);
    pp.outputNode = theme.post(scenePass);
    // for what comes in on the land (areas/veil.js): the depth the last frame was drawn with, as the card has it; and whether the intro still lies over the world, so that nobody sees what comes
    W.pictureDepth = () => { const d = scenePass.renderTarget.depthTexture, t = d && renderer.backend.get(d); return (t && t.texture) || null; };
    // (not before the world is drawn whole: until then the page has the opening itself to do)
    let drawnOnce = false; W.covered = () => { const i = drawnOnce && document.getElementById('intro'); return !!i && !i.classList.contains('out'); };
    const held = W.solar && W.backend === 'webgpu' && theme.samples > 1 ? createHeld({ renderer, scene, camera, pass: scenePass, lives: () => slots.map((sl) => sl.sg), time: shaderTime }) : null;
    if (held) { const again = setInterval(() => held.look(), 1000); this._cleanup.push(() => clearInterval(again), () => held.dispose()); } W.held = held;   // for the measuring surface; look: the card's memory given back while nothing is held
    const replay = W.solar && W.backend === 'webgpu' ? createReplay({ renderer, scene, camera, pass: scenePass }) : null; if (replay) this._cleanup.push(() => replay.dispose()); W.replay = replay;
    const size = () => {
      const w = Math.max(1, this.clientWidth), h = Math.max(1, this.clientHeight);
      const f = fit(renderer, { dpr: window.devicePixelRatio, w, h });   // L325: the display's ratio, capped; SSR's half rule on real rows (pixels.js)
      camera.aspect = w / h; camera.updateProjectionMatrix(); theme.resize(f);
      W.size = [w, h]; W.ratio = f.ratio; W.sizes = (W.sizes || 0) + 1;
    };
    size(); theme.place();
    // the window's edge is pulled: the picture is stretched to it by the page, in its right proportions, and the new size is made once, when the edge is let go. No size while nothing shows
    const sizes = this._sizes = [], newSize = whenStill(() => { const w = this.clientWidth, h = this.clientHeight; if (w > 0 && h > 0 && (w !== W.size[0] || h !== W.size[1] || ratioFor(window.devicePixelRatio) !== W.ratio)) size(); }, SIZE_STILL_MS);
    const pulled = () => { const w = this.clientWidth, h = this.clientHeight; if (!(w > 0 && h > 0)) return; sizes.push(performance.now()); if (sizes.length > 600) sizes.shift(); camera.aspect = w / h; camera.updateProjectionMatrix(); newSize.again(); };
    this._cleanup.push(() => newSize.stop());
    // L361 switch: each frame is drawn to the canvas with no attachments, whatever a compile left set while it awaits (compileInPass here, reflection.js
    // compileCar: both point the renderer at the scene pass for the whole await), and leaves them as it found them for that compile to read on. Three's
    // post pipeline sets neither (RenderPipeline.render), so a frame drawn during a compile drew its output into the scene pass's four attachments (E's
    // L361 whole trace: the output pass rebuilt for them, and the validation errors); the load's gate kept frames out of its compiles, and this keeps them
    // out of a compile made later, as a car re-worn after the load is (reflection.js wear)
    const render = () => { const rt = renderer.getRenderTarget(), mrt = renderer.getMRT(); renderer.setRenderTarget(null); renderer.setMRT(null);
      try { pp.render(); } finally { renderer.setRenderTarget(rt); renderer.setMRT(mrt); } };
    // L362 load (his 17:22, "it takes a little too long to load the reflection point"): the scene pass's target and attachments held by COUNT, so compiles
    // can overlap (the stream's here, a world's own in its warm: reflection.js compileCar, W.inPass): the first in sets them, the last out puts back what it
    // found. Saved and restored per call, two overlapping compiles put the first's saved target back while the second still awaited on it (the reason the
    // Reflection Point's warm waited for the whole stream and compiled one car at a time: E's L362 trace, 4.9 s of the pick's 10.2 s)
    // L362 defer: and ONE AT A TIME. The vendored three's compileAsync keeps its state in one field (Renderer._precompilationState) across its awaits, so
    // two in flight at once null each other's (E's defer traces: "Cannot destructure property 'useFrameBufferTarget' of 'this._precompilationState' as
    // it is null", 5-6 far cars a launch). Each call already yields to a frame on a time budget (three's CompileScheduler) and compiles its pipelines
    // in parallel; the calls queue here, each holding the target while it runs
    let inPassN = 0, inPassWas = null, inPassQ = Promise.resolve();
    const inPass = (fn) => {
      const run = inPassQ.then(async () => {
        if (inPassN++ === 0) { inPassWas = [renderer.getRenderTarget(), renderer.getMRT()]; renderer.setRenderTarget(scenePass.renderTarget); renderer.setMRT(scenePass.getMRT()); }
        // three keeps a context for each depth of calls, and the scene pass is drawn one call deep (Renderer._callDepth, a private field: look here again at an
        // upgrade). A compile asked for from outside is for depth 0, a context no frame draws with, so every frame wrote its shaders again. Added and taken away
        // round the call's own first stretch, never set: other calls may be under way
        try { let p; renderer._callDepth += 1; try { p = fn(); } finally { renderer._callDepth -= 1; } return await p; } finally { if (--inPassN === 0) { const [rt, m] = inPassWas; inPassWas = null; renderer.setRenderTarget(rt); renderer.setMRT(m); } }
      });
      inPassQ = run.catch(() => null); return run;
    };
    W.inPass = inPass;
    const compileInPass = (obj) => inPass(() => renderer.compileAsync(obj, camera, scene));   // one object, compiled for the scene pass's target and attachments (as scenePass.compileAsync does for the scene)

    // a world that dresses the cars its own way (theme.wear) keeps them whole
    // a car behind the building, asked of the camera itself and never of an idle shot's still eye. PAD: m round the car for its rocking, its wheels and what stands out a little
    const PAD = 0.15, behind = W.solar ? hiddenBy(hubSizes(N)) : null, box = { len: 0, wid: 0, y0: 0, y1: 0, turn: 0 }, eyeNow = [0, 0, 0];
    const hidden = (sl) => { if (!behind || !sl.size) return false; const p = camera.position; eyeNow[0] = p.x; eyeNow[1] = p.y; eyeNow[2] = p.z; box.len = sl.size.len + 2 * PAD; box.wid = sl.size.wid + 2 * PAD; box.y0 = theme.standHeight - PAD; box.y1 = theme.standHeight + sl.size.hgt + PAD; box.turn = sl.sg.rotation.y + sl.angle;
      return behind(eyeNow, sl.sg.position, box, camera.near); };
    marksReady = async (sl, meshes) => { const g = new THREE.Group(); for (const m of meshes) { const q = new THREE.Mesh(m.geometry, m.material); q.frustumCulled = false; g.add(q); } g.position.copy(sl.sg.position); g.updateMatrixWorld(true); if (theme.mirror && theme.mirror.make) theme.mirror.make(meshes.map((m) => [m.geometry, m.material])).then((all) => { if (all) for (const m of meshes) m.layers.enable(MIRROR.LAYER); }, () => {}); await compileInPass(g); };
    const farCars = theme.wear ? null : createFarCars({ renderer, slots, camera, meshReach, lit: () => theme.lit(), compile: compileInPass, mirror: theme.mirror, layer: MIRROR.LAYER, tall: (eye, x, z, px) => topsTall(eye, [[x, z]], TOP_Y, TOP_R, px), hidden });
    if (farCars) this._cleanup.push(() => farCars.dispose());
    W.farCars = farCars;   // for the measuring surface
    const freeSet = (v) => { for (const m of allOf(v)) { m.dispose(); const u = unlitOf.get(m); if (u) u.dispose(); } for (const x of v.textures) x.dispose(); freeMarks(v); };
    const standing = (list, after, more = {}) => createProtoCars({ ...more, renderer, scene, camera, list, after, meshReach, compile: compileInPass, far: createFarCars, model: (id) => cache.model(id),
      skin: async (id, skin) => { if (skin) return cache.skin(id, skin + SMALL); const m = await cache.model(id); return { materials: m.materials.map((x) => pbrFor(x, m.kn5Tex)) }; }, full: (id, skin) => carReads.read('skin', id, skin), free: freeSet,
      send: async (materials) => { const pics = [...new Set(materials.flatMap(picturesOf))], sent = await sender.send(pics).done; if (sent.dropped) throw new Error('its pictures were let go while they were sent'); } });
    protoCars = W.protoCars = standing(protos, new Promise((r) => { protosMay = r; })); protosStand(); this._cleanup.push(() => protoCars.dispose());
    if (W.solar && novices.length) { const q = noviceSpot(hubSizes(N)); noviceCars = W.noviceCars = standing(novices, new Promise((r) => { noviceMay = r; }), { day: 3.2 }); this._cleanup.push(() => noviceCars.dispose()); noviceCars.near(0); noviceCars.stand([{ x: q.x, y: q.top, z: q.z, yaw: q.yaw }]).catch((e) => console.error(`the beginners' car does not stand: ${e && e.message}`)); }
    // ---- TO THE PROTOS AND BACK (areas/protos/flight.js): the page asks for plate k or for home; the hub's chosen car stays chosen all the while ----
    // world-protos says it: { n: how many there are, ready: they all stand, waiting: one is asked for and the camera is not off yet, at: 'hub' | 'out' | 'there' | 'back', k: the plate }
    let awayAt = 'hub'; const sayProtos = () => { const s = trip ? trip.state() : { at: 'hub', k: 0 }; awayAt = s.at; this.dispatchEvent(new CustomEvent('world-protos', { bubbles: true, detail: { n: trip ? protos.length : 0, ready: !!trip && protoCars.state().done, waiting: startTo !== null, at: s.at, k: s.k } })); };
    // the plates are counted through: the protos', and after them the beginners'
    const plateOf = (k) => (k < protos.length ? k : k - protos.length), readyAt = (k) => (k < protos.length ? !!plates && protoCars.ready(k) : noviceCars.ready(plateOf(k))), missedAt = (k) => (k < protos.length ? protoCars : noviceCars).missed(plateOf(k));
    // W.flight: null, or while the camera flies to a car or back a promise that is done when it is there. What is made in the background waits for it
    let landed = null; const inFlight = (yes) => { if (yes === !!W.flight) return; if (yes) W.flight = new Promise((r) => { landed = r; }); else { W.flight = null; landed(); } }; W.flight = null; this._cleanup.push(() => inFlight(false));
    let paintWaits = false, readied = null; const carFirst = (yes) => { if (yes === !!W.carFirst) return; if (yes) W.carFirst = new Promise((r) => { readied = r; }); else { W.carFirst = null; readied(); } }; W.carFirst = null; this._cleanup.push(() => carFirst(false));   // the same, while the car asked for is made ready and its place stands. Not once all cars are in and it is not among them: it will not come
    const makesReady = () => startTo !== null && startTo < protos.length && !!plates && !readyAt(startTo) && (protoCars.stands(startTo) || !protoCars.state().done);
    W.asked = () => startTo !== null || paintWaits;   // a car behind the hub or the beginners' is asked for and still made ready, or the one he is about to paint
    if (W.solar && (protos.length || noviceCars)) { const S = hubSizes(N); trip = createFlight({ S, P: [...(protos.length ? [protosPlan({ edge: S.gate.r1, back: S.back.a, cars: protos.length })] : []), ...(noviceCars ? [beginners(S)] : [])], fov: mod.lens.fov, reduced: () => this.reduce.matches, glide: GLIDE });
      W.trip = { state: () => { const s = trip.state(); return s.novice ? { ...s, at: 'hub' } : s; } };   // whether he is on his way to the place behind the hub: the beginners' car stands in the hub
      if (protos.length) { protoCars.near(Math.floor((protos.length - 1) / 2)); protoCars.whole.then(() => { if (!this._disposed) sayProtos(); }); } }
    this.toProto = (k) => { if (!Number.isInteger(k) || k < 0 || k >= protos.length + novices.length || !trip) return false; if (flying) flyOff(); if (viewLine) viewOff(); idle.input(); if (k < protos.length) { if (theme.first) theme.first('protos'); protoCars.near(k); } startTo = k; sayProtos(); return true; };
    this.fromProtos = () => { startTo = null; sayProtos(); if (isAway()) go(chosen); };
    this.protosAt = () => (trip ? { n: protos.length, ready: protoCars.state().done, ...trip.state() } : { n: 0, ready: false, at: 'hub', k: 0 });

    // ---- the hub's choice drives the world ----
    let skinShown = home.state.choice.skin;
    // the protos: state.proto is the one chosen in the panel, and the camera goes where it is; none chosen, it comes home
    let protoWas = null; const followProto = (st, i) => {   // i: the car of the ring chosen with it, or -1
      const p = st.proto || null; if (p === protoWas) return; const was = protoWas, all = [...protos, ...novices], k = p ? all.findIndex((c) => c.id === p.car) : -1; protoWas = p; if ((p && p.car) !== (was && was.car)) { if (hand) hand.leave(); if (panel) panel.wake(); soundReady(); }   // another car: the one that runs goes off, as in the ring
      if (k >= 0 && p.skin && p.skin !== all[k].skin) { all[k].skin = p.skin; (k < protos.length ? protoCars : noviceCars).dress(plateOf(k), p.skin); }
      if (k < 0) { startTo = null; sayProtos(); if (isAway() && (i < 0 || i === chosen)) go(chosen); }   // (another car of the ring: straight to that one, below)
      else if (!was || was.car !== p.car || !isAway()) this.toProto(k); };
    this._cleanup.push(home.subscribe((st) => {   // (a rescan that finds other cars leaves the ring as it opened: it is rebuilt when the hub reopens)
      for (const c of st.cars) for (const now of [c, c.active]) { const i = now ? slotOf(now.id) : -1, v = i >= 0 ? variantIn(i, now.id) : null; if (v && v.id === now.id) v.skins = now.skins.map((s) => s.id); }   // a car the glide passes wears the skin last picked for it, or the first of its list: never one that was deleted
      const i = st.choice.car ? slotOf(st.choice.car) : -1; followProto(st, i);
      // L361: the chosen slot wears the version picked, worn at once (in its full pictures) whether or not a glide to it starts with it
      const sl = i >= 0 ? slots[i] : null, v = sl ? variantIn(i, st.choice.car) : null;
      if (sl && v !== sl.car) { if (hand && i === chosen) hand.leave(); if (panel) panel.wake(); sl.car = v; skinShown = st.choice.skin; wear(sl, st.choice.skin, true).catch((e) => failedCar(sl, e)); if (i === chosen) return; }
      if (i >= 0 && i !== chosen) { go(i); skinShown = st.choice.skin; return; }
      if (i >= 0 && st.choice.skin !== skinShown) { skinShown = st.choice.skin; const sl = slots[i]; if (sl.car) wear(sl, st.choice.skin).catch((e) => failedCar(sl, e)); }
    }));
    // after a glide lands, the chosen car wears the chosen skin (a glide places a car in its first skin if it was not read yet)
    const keys = (e) => {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || !this._shown || painter || !this.isActive() || e.ctrlKey || e.altKey || e.metaKey) return;
      const tg = e.target; if (tg && tg.closest && tg.closest('input, select, textarea, [contenteditable], [role="listbox"]')) return;
      if (document.querySelector('details[open], dialog[open]')) return;   // a menu or a dialog is open: its own keys, never a glide behind it
      if (!cars.length) return;
      e.preventDefault();
      home.stepCar(e.key === 'ArrowRight' ? 'right' : 'left');   // L342: the car standing on that side on screen (controller.js stepCar, the one place the Drive arrows read too)
    };
    document.addEventListener('keydown', keys); this._cleanup.push(() => document.removeEventListener('keydown', keys));

    // ---- F7, THE FREE CAMERA (noclip.js): a dev tool, in no menu ----
    // cameras.js is the builder's CommonJS (it needs src/geom), loaded by app/lib/cjs.js the first time F7 is pressed, so a hub that never flies loads
    // nothing and its frame reads one flag more. While flying, every key is the flight's: heard on window in the capture phase (after the idle clock's
    // ear, registered above it), prevented and stopped there, so the arrows' glide (keys, above) and the Drive layer's keys never see it. The pointer is
    // locked to the world for the look (a click locks it again once lost: Esc in WebView2 may take the lock before the page sees the key)
    let ncLoad = null, locked = false;
    const fetchText = (f) => fetch(new URL(`../../../${f}`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(`${r.status} ${f}`); return r.text(); });
    const loadNoclip = () => ncLoad || (ncLoad = Promise.resolve()
      .then(() => { if (typeof window.loadCjs !== 'function') throw new Error('app/lib/cjs.js is not on this page'); return window.loadCjs('app/camera/cameras.js', fetchText); })
      .then(({ createRig }) => (nc = createNoclip({ createRig })), (e) => { ncLoad = null; throw e; }));
    const lockPointer = () => { try { const p = canvas.requestPointerLock(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch (e) { /* no lock: a held button looks instead */ } };
    // all there is to stand on and bump into, the cars that stand by now with it
    const footing = () => { const F = theme.feet(); return [...F.solids, ...slots.filter((sl) => sl.placed && sl.size).map((sl) => F.car(sl.sg.position.x, sl.sg.position.z, sl.sg.rotation.y + sl.angle, sl.size.len, sl.size.wid)), ...[protoCars, noviceCars].flatMap((c) => (c ? c.bodies() : [])).map((c) => F.car(c.x, c.z, c.yaw, c.len, c.wid, c.y || 0))]; };
    if (protoCars && theme.feet) protoCars.whole.then(() => { if (!this._disposed && walk.on()) walk.stand(footing()); });   // one who walked in before they stood
    const flyOn = (who = nc, from = null) => {   // from: where he stood in the world before this one (stood, above)
      if (flying || painter || this._disposed || !this._shown || !this.isActive()) return;
      if (who === walk) { startTo = null; if (trip) trip.cut(); const F = theme.feet(); walk.enter({ solids: footing(), at: from ? from.at : F.standAt(chosen), bound: F.bound,
        cars: slots.filter((sl) => sl.placed && sl.size).map((sl) => ({ i: sl.i, x: sl.sg.position.x, y: sl.sg.position.y, z: sl.sg.position.z, turn: sl.sg.rotation.y + sl.angle, len: sl.size.len, wid: sl.size.wid, hgt: sl.size.hgt })), onSee: () => sayWalk() }); }
      else if (from) nc.enter(from.eye, from.target);
      else { camera.getWorldDirection(fwd); const p = camera.position; nc.enter(p.toArray(), [p.x + fwd.x, p.y + fwd.y, p.z + fwd.z]); }   // from the pose on screen, so the view does not jump
      pilot = who; flying = here.someone = true; endDrag();
      const ae = document.activeElement; if (ae && ae !== document.body && typeof ae.blur === 'function') ae.blur();   // Space must not click a focused button
      lockPointer(); if (who === walk) sayWalk();
    };
    this._where = () => { camera.getWorldDirection(fwd); const p = camera.position, b = flying && pilot === walk ? walk.state() : null;
      return { foot: b ? { at: { x: b.x, y: b.y, z: b.z, face: Math.atan2(fwd.z, fwd.x) } } : null, fly: flying && pilot !== walk ? { eye: p.toArray(), target: [p.x + fwd.x, p.y + fwd.y, p.z + fwd.z] } : null }; };
    const standAgain = (was) => {   // the world before this one lost its device: he stands where he stood
      if (was.foot && theme.feet) flyOn(walk, was.foot);
      else if (was.fly) (nc ? Promise.resolve() : loadNoclip()).then(() => flyOn(nc, was.fly)).catch((e) => console.error(`the free camera did not come back: ${(e && e.message) || e}`)); };
    const flyOff = this._flyOff = () => {
      if (!flying) return;
      flying = false; pilot.exit(); gone(); idle.input();
      if (pilot === walk) { if (hand) hand.leave(); for (const i of [...walkHeld]) { walkHeld.delete(i); letGo(i); } sayWalk(); }
      if (document.pointerLockElement === canvas) { try { document.exitPointerLock(); } catch (e) { /* already out */ } }
    };
    // E at a car: the hub's own choice, so the panels follow it, in the skin it stands there in; the camera is there at once; and the full set he saw on it stays on
    const takeCar = (i) => { const sl = slots[i], x = extras.get(i), key = `${sl.car.id}|${sl.skin}`;
      if (i !== chosen) {
        if (x && x.read && walkHeld.has(i) && x.state !== 'failed') { handed.set(key, x.read); x.freed = x.gone = true; extras.delete(i); walkHeld.delete(i); }   // the cache's from here: letGo has nothing to take off or free
        const mine = onFoot = { i, worn: null };
        try { home.selectCar(sl.car.id); if (chosen === i && sl.skin && home.state.choice.skin !== sl.skin) { skinShown = sl.skin; home.selectSkin(sl.skin); } } finally { onFoot = null; }
        Promise.resolve(mine.worn).finally(() => { const left = handed.get(key); if (left) { handed.delete(key); left.then((set) => { if (!sl.placed.children.some((m) => allOf(set).includes(baseOf(m)))) carReads.onDrop(set); }, () => {}); } });   // the cache had one of its own
      }
      flyOff(); };
    const viewOff = this._viewOff = () => { if (!viewLine) return; viewDue = false; if (view.on()) renderer.toneMappingExposure = view.close(); viewLine.parentNode.remove(); viewLine = null; idle.input(); sayWalk(); };
    this.viewShots = () => {   // from Settings; true where this world has the shots
      if (!roomNow()) return false; if (viewLine) return true; if (flying) flyOff();
      const ae = document.activeElement; if (ae && ae !== document.body && typeof ae.blur === 'function') ae.blur();
      const over = document.createElement('div'), help = document.createElement('span'); viewLine = document.createElement('span'); over.className = 'iv'; help.textContent = '← → next shot · ↑ ↓ next group · Space hold · Esc back'; over.append(viewLine, help); this.append(over);   // over the canvas, so a press turns nothing
      viewDue = true; idle.input(); sayWalk(); return true; };
    // the same F and R while the menu is up, for the chosen car; never where he types, chooses from a list or has a menu open
    const deskKey = (e) => {
      const mine = onShow(); if (!hand || (mine < N && isAway()) || !onShowId() || e.ctrlKey || e.altKey || e.metaKey || !this._shown || !this.isActive()) return; const tg = e.target;
      if ((tg && tg.closest && tg.closest('input, select, textarea, [contenteditable], [role="listbox"]')) || document.querySelector('details[open], dialog[open]')) return;
      if (hand.key(e.code, mine, e.repeat)) { e.preventDefault(); if (panel) panel.wake(); } };
    const flyKey = (e) => {
      if (painter) return;
      if (viewLine && !flying && this._shown && this.isActive() && !e.ctrlKey && !e.altKey && !e.metaKey) {
        const r = e.code === 'F7' ? 'close' : view.on() ? view.key(e.code) : e.code === 'Escape' ? 'close' : false;
        if (r === 'close') viewOff(); if (r && e.code !== 'F7') { e.preventDefault(); e.stopImmediatePropagation(); return; }
      }
      if (flying) {
        if (!this._shown || !this.isActive()) { flyOff(); return; }
        if (hand && pilot === walk && !e.altKey && !e.metaKey && (hand.key(e.code, besides(), e.repeat) || (music && music.key(e.code, e.repeat)))) { e.preventDefault(); e.stopImmediatePropagation(); return; }
        const r = pilot.down(e.code, { repeat: e.repeat, shift: e.shiftKey, alt: e.altKey, meta: e.metaKey });
        if (r === 'exit') flyOff(); else if (r === 'take') takeCar(walk.sees());
        if (r) { e.preventDefault(); e.stopImmediatePropagation(); }
        return;
      }
      if (e.code !== 'F7') { deskKey(e); return; }
      e.preventDefault();   // F7 is the hub's, never the browser's (Chromium's caret browsing)
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || !this._shown || !this.isActive()) return;
      const tg = e.target; if (tg && tg.closest && tg.closest('input, select, textarea, [contenteditable]')) return;
      if (document.querySelector('details[open], dialog[open]')) return;   // a menu or a dialog is open: its own keys
      e.stopImmediatePropagation();
      if (nc) flyOn(nc);
      else loadNoclip().then(() => flyOn(nc), (err) => console.error(`the free camera (F7) did not load: ${(err && err.message) || err}`));
    };
    const flyKeyUp = (e) => { if (!flying) { if (hand) hand.lift(e.code); return; } pilot.up(e.code, { shift: e.shiftKey }); if (hand) hand.lift(e.code); if (!e.altKey && !e.metaKey) { e.preventDefault(); e.stopImmediatePropagation(); } };
    const flyLetGo = () => { if (pilot) pilot.letGo(); if (hand) hand.letGo(); };
    const flyHidden = () => { if (document.hidden) { flyLetGo(); if (hand) hand.hush(); } if (music) music.here(this._shown && !document.hidden); if (this._windHere) this._windHere(); };
    // the page may take Esc for itself to free the mouse, and no key is heard: on foot, a mouse freed while the window still has the focus is that Esc. Freed by
    // another window coming up it is a pause, and a click takes it again
    const flyLock = () => { const had = locked; locked = document.pointerLockElement === canvas; if (had && !locked && flying && pilot === walk) setTimeout(() => { if (!locked && flying && pilot === walk && document.hasFocus()) flyOff(); }, 60); };
    const flyLook = (e) => { if (flying && (locked || e.buttons)) pilot.look(e.movementX || 0, e.movementY || 0); };
    const flyPress = (e) => { if (!flying) return; if (!locked) lockPointer(); else if (hand && pilot === walk && e.button === 0) hand.mouse(true, besides()); }, flyLift = (e) => { if (hand && e.button === 0) hand.mouse(false); };
    const flyWheel = (e) => { if (!flying) return; const s = -Math.sign(e.deltaY || 0); if (s) pilot.wheel(s); e.preventDefault(); };
    // ---- ON FOOT (walk/): the same keys' way in and out. A world without feet has none, and says nothing ----
    // world-walk says it to Drive: { can: this world can be walked, on: he walks, car: the one E would take: 'other', 'chosen' or null, engine: what his hand can do to it, in words, music: the same of the speaker he stands at }
    const sayWalk = () => this.dispatchEvent(new CustomEvent('world-walk', { bubbles: true, detail: { can: !!theme.feet && !this._disposed, on: flying && pilot === walk, view: !!viewLine, car: !flying || pilot !== walk || walk.sees() === null ? null : walk.sees() === chosen ? 'chosen' : 'other', engine: hand && flying && pilot === walk ? hand.line(besides()) : '', music: music && flying && pilot === walk ? music.line() : '' } }));
    // the cars' sound (sound/hand.js): each from its own bank in the player's own game, read in pieces and only once he starts it
    const bankPiece = async (id, from, len) => { const answer = await this.invoke('world_read', { path: `${carDir(id)}\\sfx\\${id}.bank`, from, len }), b = new Uint8Array(answer);
      return PIECE_MAGIC.every((v, i) => b[i] === v) ? { total: Number(new DataView(b.buffer, b.byteOffset + 8, 8).getBigUint64(0, true)), bytes: b.subarray(16) } : { total: b.length, bytes: b.subarray(from, from + len) }; };   // (a reader that knows no pieces gives it whole)
    // what a car says of its engine: two small plain files. One the app will not hand over, or that is not there, is null, and its start is told from the rest
    const carText = (path) => this.invoke('world_read', { path }).then((b) => new TextDecoder().decode(new Uint8Array(b)), () => null), carTells = async (id) => { const [coords, words] = await Promise.all([carText(`${carDir(id)}\\extension\\car_coordinates.lua`), carText(`${carDir(id)}\\ui\\ui_car.json`)]); return { coords, words }; };
    if (theme.feet) { hand = this._hand = makeHand({ N, hall: theme.hall, read: bankPiece, tells: carTells, volume: () => home.state.sound, say: () => sayWalk(), breathe: theme.breathe,
      car: (i) => { if (i >= N) { const s = outOf(i) || (i - N < protos.length && plates && plates[i - N]) || camera.position; return { id: outside()[i - N].id, at: [s.x, s.y, s.z], turn: s.yaw || 0, len: s.len || 4 }; }   // (before it stands: its plate)
        const sl = slots[i], p = sl.sg.position; return { id: sl.car.id, at: [p.x, p.y, p.z], turn: sl.sg.rotation.y + sl.angle, len: sl.size ? sl.size.len : 4 }; } });
      let loud = home.state.sound; this._cleanup.push(() => hand.dispose(), home.subscribe((st) => { if (st.sound !== loud) hand.volume(loud = st.sound); })); }
    // a car's body leaned by its engine (rock.js); W.rock.body(slot) is the group whatever rides on that body is hung on. A world that dresses the cars its own way keeps them whole
    if (hand && !theme.wear) { rock = W.rock = createRock({ THREE, slots, heard: (i) => hand.heard(i), reduced: () => this.reduce.matches }); this._cleanup.push(() => rock.dispose()); }
    if (theme.feet && home.song) { music = this._music = makeMusic({ N, hall: theme.hall, song: home.song, from: this._song, volume: () => home.state.music, ended: () => home.nextTune(), failed: home.tuneFailed, say: () => sayWalk(),
        press: (what) => ({ play: home.playTunes, stop: home.stopTunes, next: home.nextTune })[what](), state: () => { const t = home.state.tunes, s = home.song(); return { on: t.on, folder: t.folder || t.status === 'unread', name: s && s.name.replace(/\.[^.]+$/, '') }; } });
      let loud = home.state.music, tunes = home.state.tunes; this._cleanup.push(() => music.dispose(), home.subscribe((st) => { if (st.music !== loud) music.volume(loud = st.music); if (st.tunes !== tunes) { tunes = st.tunes; music.tell(); } }));
      music.here(this._shown && !document.hidden); }
    { let blown = home.state.air; const tell = (a) => air.blow(a || {}); tell(blown); air.settle(); this._cleanup.push(home.subscribe((st) => { if (st.air !== blown) tell(blown = st.air); })); }
    // the desert's wind (sound/wind.js), fetched once the world stands. Silent behind another page, in a hidden window, and from DRIVE until the race is over
    if (theme.feet) { const loudOf = (st) => (Number.isFinite(st.wind) ? st.wind : 0.5), racing = (st) => !!st.launch && (st.launch.status === 'starting' || st.launch.status === 'waiting');
      wind = W.wind = makeWind({ gust: ([x, , z]) => { const n = air.now(), f = renderer._nodes.nodeFrame; return { g: air.gustOf(x, z, f.time, n.dir), high: n.high }; }, S: hubSizes(N), volume: () => loudOf(home.state), day: () => (W.solar && W.solar.sky ? W.solar.sky().day : nightNow() ? 0 : 1) }); this._windHere = () => wind.here(this._shown && !document.hidden && !racing(home.state));
      let loud = loudOf(home.state), was = racing(home.state); this._cleanup.push(() => { this._windHere = null; wind.dispose(); }, home.subscribe((st) => { if (loudOf(st) !== loud) wind.volume(loud = loudOf(st)); if (racing(st) !== was) { was = racing(st); if (this._windHere) this._windHere(); } }));
      this._windHere(); Promise.resolve().then(() => W.restDone).catch(() => null).then(() => { if (!this._disposed) wind.start(); }); }
    // its lamps, its bangs and its turbine, by what is heard of its engine. W.rock.body(slot), where there is one, is the group that leans with its body
    if (hand && !theme.wear) { let rested = false; Promise.resolve().then(() => W.restDone).then(() => { rested = true; }, () => { rested = true; });
      show = W.show = createShow({ slots, chosen: () => chosen, heard: (i) => hand.heard(i), body: (sl) => (W.rock ? W.rock.body(sl) : null), mirror: theme.mirror, compile: compileInPass, ready: () => rested && !theme.moving(), day: () => (W.solar && W.solar.sky ? W.solar.sky().day : nightNow() ? 0 : 1),
        coordsOf: (id) => this.invoke('world_read', { path: `${carDir(id)}\\extension\\car_coordinates.lua` }),
        partsOf: async (sl) => { const { materials } = await cache.model(sl.placedId), box = { lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] }, groups = [];
          for (const m of sl.placed.children) { const g = m.geometry; if (!m.isMesh || !g.index) continue; if (!g.boundingBox) g.computeBoundingBox(); [g.boundingBox.min.toArray(), g.boundingBox.max.toArray()].forEach(([...p], k) => p.forEach((x, a) => { if (k) box.hi[a] = Math.max(box.hi[a], x); else box.lo[a] = Math.min(box.lo[a], x); }));
            groups.push({ name: (materials[m.userData.mat] || {}).name || '', positions: g.attributes.position.array, indices: g.index.array, parts: m.userData.parts }); }
          return { groups, box }; } }); this._cleanup.push(() => show.dispose()); }
    // Drive gives the panel its place; the car is always the chosen one. engineOff: a race is on its way
    this.enginePanel = (el) => { if (panel) { panel.wake(); return; } if (!hand) return; panel = makePanel(el, { car: onShowId, state: () => hand.cars.state(onShow()), heard: () => hand.heard(onShow()), dial: () => hand.dial(onShow()),
      start: () => hand.cars.turn(onShow()), press: (down) => hand.press(down, onShow()), off: () => { hand.letGo(); if (hand.cars.state(onShow()) === 'running') hand.cars.turn(onShow()); }, shown: () => this._shown && !(flying && pilot === walk) }); this._cleanup.push(() => { panel.dispose(); panel = null; }); };
    this.engineOff = () => { if (hand) hand.leave(); };
    this.walk = () => { if (!theme.feet) return; if (flying) flyOff(); flyOn(walk); };
    // the cars he comes near wear their full pictures, made ready off the frame as an idle shot's are, before he is close enough to tell
    const walkHeld = new Set(), walkCars = ([x, y, z]) => {   // (not from the roof; and one that is ready is let go only for one a good deal nearer)
      const far = (sl) => Math.hypot(sl.sg.position.x - x, sl.sg.position.z - z) + (y > 4 ? 1e3 : 0) - (walkHeld.has(sl.i) ? 4 : 0), close = slots.filter((sl) => sl.placed && (!sl.sharp || walkHeld.has(sl.i)) && far(sl) < WALK_NEAR).sort((a, b) => far(a) - far(b)).slice(0, 2).map((sl) => sl.i);
      for (const i of [...walkHeld]) if (!close.includes(i)) { walkHeld.delete(i); letGo(i); }
      for (const i of close) { if (!walkHeld.has(i)) { holdCar(i); if (extras.has(i)) walkHeld.add(i); } if (walkHeld.has(i)) putOn(i); }
    };
    // ---- THE CHOSEN CAR PAINTED (painting.js; the mode over it is app/home/paint/). A car chosen from behind the hub is painted here too: it stands in the chosen bay meanwhile ----
    // paint() -> what the mode holds: painting.js's own, and { car, skin, listing(), read(path), leave(skin) }: leave lets the car go in that skin, or in the one it came in
    // HE WAITS FOR IT, so its shaders are made before all else: nothing of the land is begun meanwhile (W.carFirst) and a compile has more of each frame. And they are kept: from the last time he painted, or
    // from a quiet moment after the land stands, when they are made for the car that is chosen (paintAhead), so that Paint finds them there
    const paintPairs = (sl) => async (pairs) => { const g = new THREE.Group(); for (const [geo, mat] of pairs) { const q = new THREE.Mesh(geo, mat); q.frustumCulled = false; g.add(q); } g.position.copy(sl.sg.position); g.updateMatrixWorld(true); if (theme.mirror && theme.mirror.make) await theme.mirror.make(pairs); await compileInPass(g); };
    const paintHurry = (yes) => { paintWaits = yes; carFirst(yes || makesReady()); renderer.compileYieldInterval = yes ? COMPILE_PAINT_MS : COMPILE_SHOWN_MS; };
    let dresses = []; const keepDresses = (mats) => { const was = dresses; dresses = this._disposed ? [] : mats; for (const m of [...was, ...(this._disposed ? mats : [])]) m.dispose(); }; this._cleanup.push(() => keepDresses([]));
    let aheadDone = false; const paintAhead = () => { if (aheadDone || painter || dresses.length || theme.wear || W.backend !== 'webgpu' || !slots[chosen].placed || theme.moving()) return; aheadDone = true; const sl = slots[chosen];
      readyDresses(sl.placed, paintPairs(sl)).then((mats) => { if (dresses.length) for (const m of mats) m.dispose(); else keepDresses(mats); }, (e) => { if (!this._disposed) console.error(`the shaders of a painted car were not made ahead: ${e && e.message}`); }); };
    this.paint = async () => {
      if (painter) throw new Error('the car is being painted already'); if (this._disposed || W.backend !== 'webgpu') throw new Error('Paint needs the graphics card in a way this machine did not give (WebGPU)');
      if (theme.wear) throw new Error('Paint opens in the Showroom. Choose it in Settings, The hub, World');
      if (flying) flyOff(); if (viewLine) viewOff(); idle.input(); startTo = null; endDrag(); if (hand) hand.leave(); if (theme.gliding()) theme.cut(chosen);
      const st = home.state, sl = slots[chosen], p = st.proto, was = { car: sl.car, skin: sl.skin || skinFor(sl) }, own = p ? [...st.protos, ...st.novices].find((x) => x.id === p.car) : null;
      if (own) { if (trip) trip.cut(); sl.car = version(own); }
      const id = sl.car.id, skin = own ? p.skin : st.choice.skin || was.skin, back = async (to) => { sl.car = was.car; skinShown = own ? skinShown : to; await wear(sl, to, true); if (own) { protoWas = null; followProto(home.state, -1); } };
      paintHurry(true);
      try {
        await wear(sl, skin, true); const model = await cache.model(id);
        const nameOf = (k) => { const m = model.materials[k]; if (!m) return null; const w = shownPictures(m), q = w.find((x) => x.slot === 'txDetail') || w.find((x) => x.slot === 'txDiffuse'); return q ? q.texture : null; };
        const body = bodyOf(model); for (const m of body.children) m.material = sl.set.materials[m.userData.mat] || carDark;   // (the skin's own, without what it says of single pieces: that comes back as his colours)
        const mine = painter = createPainting({ renderer, camera, slot: sl, body, stand: theme.standHeight, pictureOf: nameOf, reach: (x) => slotReach(x, x.i === theme.lit()), compile: paintPairs(sl), keep: keepDresses, canvas, sound: (kind, at, wait) => { if (hand) hand.stick(kind, at, wait); }, reduced: () => this.reduce.matches, ended: (what) => { if (what === 'camera' && painter === mine) painter = null; } });
        mine.cutNow = () => { if (painter === mine) painter = null; mine.cut(); }; painting = mine; mine.ready.catch(() => {}).then(() => paintHurry(false));
        return Object.assign(mine, { car: id, skin, dir: carDir(id), listing: async () => { const l = await this.invoke('world_car', { path: carDir(id) }); files.set(id, l); return l; }, read: (path) => wholeFile(path, PIECE_OPENING),
          leave: (to = null) => { if (to && !own) skinShown = to; return mine.end({ after: async () => { const s = own ? was.skin : to || was.skin; try { await back(s); if (sl.skin === s) await hang.whole(sl); } catch (e) { failedCar(sl, e); } } }).finally(() => { if (painting === mine) painting = null; }); } });   // (skinShown at once: the hub's own word of the new skin comes next, and dresses the car no second time. Paint's graphics stay on it until the hub's own can be shown, or it would stand bare meanwhile)
      } catch (e) { paintHurry(false); painter = null; await back(was.skin).catch(() => null); throw e; }
    };
    let painting = null; this._cleanup.push(() => { if (painting) painting.cutNow(); });
    const cap = { capture: true }, passive = { passive: true }, nonPassive = { passive: false };
    window.addEventListener('keydown', flyKey, cap); window.addEventListener('keyup', flyKeyUp, cap); window.addEventListener('blur', flyLetGo);
    document.addEventListener('visibilitychange', flyHidden); document.addEventListener('pointerlockchange', flyLock);
    window.addEventListener('pointermove', flyLook, passive); this.addEventListener('pointerdown', flyPress); window.addEventListener('pointerup', flyLift, passive); this.addEventListener('wheel', flyWheel, nonPassive);
    this._cleanup.push(() => {
      viewOff(); flyOff(); if (theme.feet) sayWalk();
      window.removeEventListener('keydown', flyKey, cap); window.removeEventListener('keyup', flyKeyUp, cap); window.removeEventListener('blur', flyLetGo);
      document.removeEventListener('visibilitychange', flyHidden); document.removeEventListener('pointerlockchange', flyLock);
      window.removeEventListener('pointermove', flyLook, passive); window.removeEventListener('pointerup', flyLift, passive); this.removeEventListener('wheel', flyWheel, nonPassive);
    });

    // ---- the preload: every car in its bay, all of them compiled in one go, then the first frame ----
    let loaded = 0;
    const progress = () => this.dispatchEvent(new CustomEvent('world-progress', { detail: { loaded, total: cars.length } }));
    await this._step(`cars (${N})`, async () => { await ahead; await Promise.all(outward.map((i) => place(slots[i]).then(() => { loaded++; progress(); }))); });
    carsStand = true; soundReady();
    // compiled as the scene pass draws (its target and attachments), so the first frame builds none of the scene's pipelines (renderer.compileAsync alone
    // compiles for the canvas, a different target, and the deck's extra attachment has nowhere to go there)
    // L335: every placed car compiled, IN VIEW OR NOT. compileAsync culls like a frame (three's Renderer project(): a mesh outside the camera's frustum is
    // skipped), so a car part out of view at the open (a physical material with a normal map, measured) was first compiled by the frame that turned to it,
    // synchronously: the first glide's 481-704 ms stall (E's L327). Culling is off only for this compile
    // And the world's own pieces the same way, not only the cars: the desert's tower (a plain culled mesh 1.9 km out) sits at the open view's edge, so a
    // window narrower than 16:9 left it out of this compile and the first turn towards the plant built its pipeline in that frame
    // And THE OTHER FORM of every car: each stands in the light form it is
    // drawn in now, unlit in every bay but the lit one, so the first glide that lit a car built its lit pipelines on that frame (5 stalls of
    // 54-304 ms in a first pass round the ring), and the first one away from the lit car its unlit ones. The slot's reach with it (og's deck, lit with the car). They
    // stand in the scene for this compile alone: in one compile with the rest the driver has them all to work on at once. A world that dresses the cars its own way
    // (theme.wear: the Reflection Point) never draws these, and compiles its own copies in its warm
    if (theme.early) await this._step('the mirrored cars', () => Promise.resolve(theme.early()).catch((e) => console.error(`the mirrored cars are made after the hub shows: ${e && e.message}`)));
    const other = new THREE.Group(); if (!theme.wear) for (const sl of slots) { const lit = sl.i === theme.lit();
      for (const mesh of [...(sl.reach || []), ...(sl.placed ? sl.placed.children : [])]) { const b = baseOf(mesh); if (b !== carDark) other.add(new THREE.Mesh(mesh.geometry, lit ? unlit(b) : b)); } }
    scene.add(other); const unculled = []; scene.traverse((o) => { if (o.frustumCulled) unculled.push(o); });
    unculled.forEach((o) => { o.frustumCulled = false; });
    try { await this._step('compile', async () => { await scenePass.compileAsync(renderer); await theme.ahead; }); } finally { other.removeFromParent(); unculled.forEach((o) => { o.frustumCulled = true; }); }
    if (theme.last) await this._step('room capture', () => theme.last());   // what a world does once every shader it asked for is made (themes/solar_carpark.js)
    // L361 three (his 01:49, "yes patch it"): the first frame rehearsed first (vendored three, PATCHES.md patch 1), so the post chain's pipelines (SSR, copy, blur,
    // the output pass: E's whole lap, 147 ms in this frame cold; their compileAsync built other descriptors) are built async, as this frame asks for them
    await this._step('first frame', async () => { await renderer.rehearseAsync(render); render(); await done(); });
    W.firstFrameMs = +(performance.now() - T0).toFixed(1);
    this.dispatchEvent(new CustomEvent('world-ready', { detail: { ms: W.firstFrameMs, cars: cars.length } }));
    this._ready(true); if (theme.feet) sayWalk();

    // the loop (loop.js): drawn only while this page is shown and the window visible, and paused while a mode covers it (show(false), above)
    // L361 (his 18:46: "take longer to load even a few seconds if you have to"): and NO FRAME UNTIL THE LOAD IS WHOLE (the rest, the sharp set and the
    // world's warm: what the intro waits on, intro.js whole()), the first frame above aside. A frame drawn mid-load drew into the target a compile had set
    // (compileInPass sets the scene pass's and awaits): E's trace saw the output pass rebuilt for the scene pass's four attachments, synchronously, at
    // 4.5 s, and every such frame was GPU time the load and the intro's canvas waited on. The intro's cap (15 s) is this wait's cap too: a warm that never
    // ends (one waits out a flight, and a flight moves only in a frame) never leaves the world undrawn
    // W.drawnWhole: the first frames once it is whole, which the intro also waits on (intro.js whole()): they build the per-frame passes' pipelines (the
    // Reflection Point's trail and feedback: E's trace, 227-235 ms in the first one, which fell as the intro let go before this). DRAWN_WHOLE frames and
    // the GPU done with them (a pipeline built in a frame costs the GPU process after the frame's script returns: two frames' script alone let the intro
    // go 15 ms before the 231 ms it cost), or a second after it is whole where no frame is drawn (a hidden window)
    let whole = false, drawn = 0, drawnDone = null;
    // what the frame record is told of each drawn frame: one object, filled again. The sun's step, every 10 s, shows in the light's own numbers
    const fr = { tick: 0, render: 0, shot: false, name: '', draws: 0, tris: 0, x: 0, y: 0, z: 0, shaders: 0, places: false, making: '' }; let lamp = null, lampWas = 0, placesIn = false;
    const whereNow = () => { const s = window.screen; record.screen(`${s.width}x${s.height} at ${s.availLeft || 0},${s.availTop || 0}`); };
    const tellFrame = () => {
      const p = camera.position, q = renderer._pipelines; const r = renderer.info.render; fr.shot = shot; fr.name = shotName; fr.draws = r.drawCalls; fr.tris = r.triangles; fr.x = p.x; fr.y = p.y; fr.z = p.z; fr.shaders = q ? q.caches.size : 0;
      if (lamp) { const c = lamp.color, k = c.r + c.g * 3 + c.b * 7 + lamp.position.x + lamp.intensity; if (k !== lampWas) { lampWas = k; record.event('sun'); } }
      if (drawn % 64 === 0) { whereNow(); if (!lamp) scene.traverse((o) => { if (!lamp && o.isDirectionalLight) lamp = o; }); placesIn = !theme.landIn || theme.landIn(); if (placesIn) paintAhead(); }
      fr.places = placesIn; fr.making = W.making || ''; record.drawn(fr); };
    const onFront = () => record.front(document.hasFocus()), onHidden = () => { if (document.hidden) record.pause(); }, onWalk = (e) => record.foot(e.detail.on);
    window.addEventListener('focus', onFront); window.addEventListener('blur', onFront); document.addEventListener('visibilitychange', onHidden); this.addEventListener('world-walk', onWalk); onFront(); whereNow();
    this._cleanup.push(() => { window.removeEventListener('focus', onFront); window.removeEventListener('blur', onFront); document.removeEventListener('visibilitychange', onHidden); this.removeEventListener('world-walk', onWalk); record.end(); });
    W.drawnWhole = new Promise((r) => { drawnDone = r; });
    W.drawnWhole.then(() => { drawnOnce = true; if (protosMay) protosMay(); });
    W.drawnWhole.then(() => { W.turning = () => !this.reduce.matches && !walk.on() && !W.covered(); });   // the cars turn before his eyes from here on: what is made meanwhile keeps to what the screen leaves (outside/desert.js). Not before: the opening itself is in a hurry
    W.drawnWhole.then(() => { const short = () => { if (this._disposed) return; if (W.covered()) setTimeout(short, 50); else if (!paintWaits) renderer.compileYieldInterval = COMPILE_SHOWN_MS; }; short();   // shown from here on: short slices (COMPILE_SHOWN_MS)
      Promise.resolve(this.invoke('hub_is_drawn')).catch((e) => console.warn(`the program was not told that the hub is drawn: ${(e && e.message) || e}`)); });   // this start's browser switches did their work (src-tauri/src/store.rs)
    const loop = this._loop = createFrameLoop({ raf: (f) => requestAnimationFrame(f), caf: (i) => cancelAnimationFrame(i), now: () => performance.now(), alive: () => this.isConnected,
      frame: (dt, gap) => { record.beat(document.timeline.currentTime);
        if (whole && this.isActive() && document.visibilityState === 'visible' && this.clientWidth > 0) {
          const t0 = performance.now(); tick(dt, gap); const t1 = performance.now(); render(); if (painter) painter.drawn(); fr.render = performance.now() - t1; fr.tick = t1 - t0; tellFrame();
          if (++drawn === DRAWN_WHOLE) done().then(drawnDone, drawnDone); } } });
    this._stopLoop = () => loop.stop();
    this.show(this._shown); loop.start();
    const sizeWatch = new ResizeObserver(pulled); sizeWatch.observe(this); this._cleanup.push(() => sizeWatch.disconnect(), () => cache.keep([]));
    this._cleanup.push(watchRatio(window, pulled));   // another monitor, or Windows' scaling changed: the CSS size may not change, so the ratio is watched itself

    // the land's shape is read from its heights, never from its drawn points, so the page's copy of those goes once the card has them (letgo.js). Its tiles go up as
    // the eye first meets them, so it is looked at again now and then. The roads' far pieces too, which hold the points of their lengths (landdraw.js joinRoads): once
    // they are made nothing reads or writes a road's shape; a length not in a piece yet is left alone, for its lamps are still to be written on it
    const landCopies = pool ? createLetGo({ renderer, roots: () => { const land = scene.getObjectByName('desert-land'); const roads = scene.getObjectByName('desert-roads'), far = roads ? roads.children.flatMap((g) => g.children.filter((o) => /-far-/.test(o.name))) : []; return land ? [...land.children.filter((o) => /^desert-land-/.test(o.name)), ...far] : far; } }) : null;
    if (landCopies) { const again = setInterval(() => { landCopies.sweep(1024); carPictures.sweep(); }, 2000); this._cleanup.push(() => clearInterval(again)); }
    W.memory = () => ({ small: pool ? pool.info() : null, letGo: landCopies ? landCopies.bytes() : 0, pictures: carPictures ? carPictures.info() : null });   // for the measuring surface
    if (farCars) farCars.warm().catch((e) => console.error(`the cars' small pictures were not made ready: ${e && e.message}`));
    W.looksWarm = theme.warm();   // every look made ready in the idle time after the open (the world's own: og.js warm)
    W.sharpDone = sharpen();   // (a car chosen while the hub opened)
    if (noviceMay) noviceMay();   // not before: its shaders are built one car at a time, and the whole scene's were being built until here
    W.restDone = noviceCars ? noviceCars.whole : Promise.resolve();   // every car of the ring stands already
    // the hub's own groups never move once the load is whole (found in flight, with the clock run through a day): three's walk passes them by.
    // The cars' groups, the lights and the camera are left to it
    const opened = () => { for (const c of scene.children) if (/^hub-/.test(c.name)) freeze(c); quiet.begin(); if (this._from) { const was = this._from; this._from = null; standAgain(was); } whole = true; if (farCars) farCars.start(); const t = setTimeout(drawnDone, 1000); this._cleanup.push(() => clearTimeout(t)); };
    const loadCap = setTimeout(() => opened(), WHOLE_CAP_MS); this._cleanup.push(() => clearTimeout(loadCap));
    Promise.all([W.restDone, W.sharpDone, W.looksWarm].map((p) => Promise.resolve(p).catch(() => null))).then(() => { clearTimeout(loadCap); W.wholeMs = +(performance.now() - T0).toFixed(1); opened(); });

    // the measuring surface for the timing table (tools: the scratch harness); nothing in the hub calls it
    Object.assign(W, { renderer, scene, camera, done, render, tick, go: (i) => go(i), still: (yes) => still.on(yes), looking: () => view.on() || (!!trip && trip.state().at === 'there'), /* the eye moves and it is not he who moves it: what is still being made outside goes on beside it */ idle: { start: (seed) => idle.start(seed), state: () => idle.state(), on: idle.on, extras: () => [...extras].map(([car, x]) => ({ car, state: x.state, on: x.on, uses: x.uses, ms: x.ms })) }, flying: () => flying, walking: () => (flying && pilot === walk ? { ...walk.state(), cars: [...walkHeld].map((i) => ({ i, on: extras.get(i).on })) } : null), chosen: () => chosen, n: N, loop: () => loop.state(), moving: () => theme.moving(), turn: (a) => { slots[chosen].angle = a; }, setLook: async (k) => { const t0 = performance.now(); document.documentElement.dataset.theme = k; await theme.setLook(k); render(); await done(); return +(performance.now() - t0).toFixed(2); },
      worn: () => slots.map((sl) => ({ car: sl.car ? sl.car.id : null, skin: sl.skin })),   // what each bay's car really wears
      wear: async (skin) => { const t0 = performance.now(); await wear(slots[chosen], skin); render(); await done(); return +(performance.now() - t0).toFixed(2); },
      // L321: the widest picture slot i's materials wear (by default the chosen car's), and whether it wears its full set: the small-skins check
      mapSide: (i = chosen) => { const sl = slots[i]; let w = 0; if (sl && sl.placed) for (const m of sl.placed.children) { const im = m.material && m.material.map && m.material.map.image; if (im && im.width > w) w = im.width; } return { i, side: w, sharp: !!(sl && sl.sharp), skin: !!(sl && sl.skin) }; },
      stats: () => { let tris = 0, draws = 0; scene.traverse((o) => { if (o.isMesh && o.visible) { draws++; if (o.geometry.index) tris += o.geometry.index.count / 3; } });
        return { slots: N, loaded: slots.filter((sl) => sl.placed).length, sharp: slots.filter((sl) => sl.placed && sl.sharp).length, tris, draws, texMB: +(count.tex / 1e6).toFixed(0), geoMB: +(count.geo / 1e6).toFixed(0), decoded: count.decoded, bc, backend: W.backend, cache: cache.stats() }; } });
  }
  _stopLoop() {}
}

if (!customElements.get('t180-world')) customElements.define('t180-world', T180World);
