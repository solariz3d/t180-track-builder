// app/home/world/world.js: THE WORLD on the Drive screen (L319 A, his 22:55: "i want to see the car in the world and move between them"). The element
// <t180-world> is the world layer app/home/drive/layer.js takes (mount({ world })): edge to edge, the chosen car at its centre, the mode drawn over it.
//
// THE RING (D707, his 13:45-13:52; the prototype and its timing: research/world_proto_2026-12-09/, handback/p-l318-world-A_2026-12-09.md "the ring"):
// every T-180 car the hub found stands on its own turntable, evenly round one circle, in the hub's car order (until he gives a list); the camera is
// outside looking in, so the far side of the ring stands behind the chosen car. Every slot has its fixtures, dark when off; ONLY the chosen slot is
// lit (his 13:48): its emitters, the one set of area lights placed there, and the look's one baked floor pool slid to it. Choosing a car glides the
// camera to it (GLIDE: an anticipation, a fast curve, the FOV widening with speed and snapping back with a small overshoot, the lights coming on at
// arrival); an arrow key pressed mid-glide retargets and never queues. Right-drag turns the chosen car and a fling eases back to a slow turn; the
// left button stays with the mode's panels (layer.js's root takes no pointer events, so a left press on the centre reaches here and is ignored).
//
// ONE THING WITH THE DRIVE PANEL (the plan's item 4): the world follows the hub's choice and never keeps its own. A car chosen in the panel (or <-/->
// here, which call home.selectCar) glides there; a skin chosen in the panel is worn by the chosen car; the look is the page's (<html data-theme>).
//
// THE CARS ARE THE PLAYER'S (the plan's item 2): read at run time from their AC folder through the native side (src-tauri/src/world.rs: world_car,
// world_read; it hands over only a car folder's kn5 and its skins' pictures), parsed here (kn5car.js), their DDS textures sent to the GPU as stored,
// block-compressed (ddstex.js), and kept for the session in memory only (carcache.js). Nothing of a car is in the hub or written by it.
//
// THE FLOOR LIGHT is baked per look, with no car in it (the plan's item 6): bake/<look>_slotsky.png (one slot alone, every fixture dark, the sky on)
// and bake/<look>_pool.png (one slot's fixtures alone, lit, the sky off), each traced in the slot's own frame, +-16 m, a pixel 0.25 E/pi. Each floor
// point takes the nearest slot's sky tile, plus the lit slot's pool. Both are per slot, so one set serves a ring of any size. The contact shadow
// under each car is drawn from its footprint (no picture of a car is made).
//
// THE LOOK CHANGE IS A SWAP (the plan's item 5): one environment target for the session, refilled from the new look's sky; every texture the
// materials read is a node whose value is swapped; so no material is rebuilt (the prototype rebuilt every one: 78-112 ms a change).
// It draws at the display's pixel ratio, capped (pixels.js, L325); SSR runs at half resolution above 1080 real rows. Reduced motion: the camera cuts instead of gliding, and the chosen car does not turn by itself.
//
//   const world = document.createElement('t180-world');   // then put it where the Drive page's world goes, and:
//   await customElements.whenDefined('t180-world'); world.connect({ home, invoke, active })
//     home     the hub's controller (app/home/controller.js): state, subscribe, selectCar
//     invoke   the native side (window.__TAURI__.core.invoke)
//     active   optional () -> bool: whether Drive is the page shown (keys and drawing only then); by default body[data-tab="drive"]
//   events     'world-progress' { loaded, total }, 'world-ready' { ms, cars }, 'world-failed' { message } (no WebGPU or WebGL 2, or the world could not
//              start: the page keeps its placeholder), 'world-car-failed' { car, message } (that slot stays empty; the rest are drawn)
//   world.ready  a Promise: resolves at the first frame with the chosen car and its neighbours, rejects as world-failed
//   world.show(on)  the page's word on whether the world shows: false while a mode covers it (L322: the loop asks for no frame until true; loop.js)
//   world.W      the measuring surface (the timing table's harness reads it)
import * as THREE from '../../vendor/three/build/three.webgpu.js';
import { pass, mrt, output, normalView, metalness, roughness, packNormalToRGB, unpackRGBToNormal, materialClearcoat, positionViewDirection, dot, pow, abs, normalWorld,
  step as stepN, sample, vec2, vec4, float, texture, pmremTexture, positionWorld, positionLocal, uniform, luminance, clamp, max, uv, mix, equirectUV, smoothstep, atan, cos, sin, round, length } from '../../vendor/three/build/three.tsl.js';
import { ssr } from '../../vendor/three/addons/tsl/display/SSRNode.js';
import { RectAreaLightTexturesLib } from '../../vendor/three/addons/lights/RectAreaLightTexturesLib.js';
import { mergeGeometries } from '../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { lights as lightsOf } from '../../vendor/three/build/three.tsl.js';   // L338: the empty lights node every material but the lit slot's takes
import { H, R, ringRadius, frameAt, slotPhi, toWorld, buildSlot, CAM_LOCAL, TARGET_LOCAL, RADIANCE, BAR_HEX } from './ringlayout.js';
import './kn5car.js';
import './carcache.js';
import './loop.js';
import './pixels.js';

const { skinOverrides } = window.T180WorldKn5, { createCarCache } = window.T180WorldCache, { createFrameLoop } = window.T180WorldLoop, { fit, watchRatio } = window.T180WorldPixels;
const HERE = (p) => new URL(p, import.meta.url).href;

// ---- the glide (his 13:51; the librarian's spec 19:52Z). Every value a named constant, the same as the prototype's tuned ones ----
export const GLIDE = {
  T1: 1.0,            // s, a one-slot move, all in (L328, his 00:41-00:43: slower, "more time to appreciate the animation"; it was 0.5)
  T_PER_SLOT: 0.08,   // s more per further slot (was 0.05)
  T_MAX: 1.6,         // s, the longest move (was 0.85)
  ANTIC: 0.14,        // share of the move spent on the anticipation (starting from rest only)
  ANTIC_BACK: 0.35,   // m the camera eases back along its view during the anticipation
  ANTIC_SWING: 0.03,  // share of the move's angle swung the other way during the anticipation
  EASE: 3.0,          // sharpness of the glide curve w^k / (w^k + (1-w)^k): higher, a faster middle
  FOV_BASE: 30,       // deg, at rest
  FOV_PEAK: 40,       // deg, at full speed
  SPEED_REF: 55,      // m/s of camera speed that gives the full FOV kick
  FOV_HZ: 5,          // the FOV spring's frequency
  FOV_DAMP: 0.45,     // its damping ratio: under 1 overshoots on landing (0.45: about 20 % of the drop)
  LIGHT_OFF: 0.10,    // s, the old slot's lights going down at departure
  LIGHT_AT: 0.9,      // share of the move at which the new slot's lights start coming on
  LIGHT_ON: 0.18,     // s, the new slot's lights coming up
};
export const TURN = { BASE: 0.36, TAU: 0.9, RAD_PER_PX: 0.008 };   // his 13:42 (view.html): the slow turn, the fling's ease back to it, the drag's rate
export const STANDBY_GLOW = 0;      // the dark slots' emitters at this share of full: OFF until he asks (the plan: "not his yet")
export const NEAR = 2;              // cars either side of the chosen one read before the first frame; the rest stream in after it
// SMALL SKINS FIRST (L321, the roadmap's "Night, part 2" item 2): a car's skin picture is up to 67.1 MB (4096 x 4096, 32-bit, no mips) and crossed IPC
// at ~240 MB/s (L320 ipc), so only the chosen car reads its full pictures before the first frame. Every other car wears its skin's DDS made at most
// SMALL_SIDE a side by the native read (world.rs shrink_dds), and the full one streams in when the car is chosen or within SHARP of the chosen one.
export const SHARP = 1;             // cars either side of the chosen one that wear their full pictures (after the first frame; the chosen one always)
export const SMALL_SIDE = 1024;     // px, the small copy's longest side (4096 x 4096 x 32-bit: 67.1 MB -> 4.2 MB)
const SMALL = '\u0001small';        // a small set's skin id in the cache (carcache.js keys a skin by its id; this byte is in no folder name)
export const LIT_KINDS = ['bar', 'blade'];   // L338: the area lights the lit slot casts (ringlayout.js areas); the 4 ring quads' went (his 01:28, E's L334)
export const LIT_FLOOR = true;               // L338: the floor keeps the set's sheen round the lit deck (without it 24 % of the frame darkens; it costs ~0.48 ms at his window)
const LOOKS_FALLBACK = 'hub';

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
  return finish(t, srgb);
}
// a png or jpg (a skin's, or one inside a kn5): decoded by the browser off the page's thread
async function texFromImage(bytes, srgb, count) {
  const img = await createImageBitmap(new Blob([bytes]), { imageOrientation: 'none' });
  const t = new THREE.Texture(img); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; count.tex += img.width * img.height * 4 * 4 / 3; count.decoded++;
  return finish(t, srgb);
}
function finish(t, srgb) { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; }
const isDds = (b) => b.length >= 4 && b[0] === 0x44 && b[1] === 0x44 && b[2] === 0x53 && b[3] === 0x20;

// ---- an AC material to a physical one (the prototype's mapping, from the kn5's own numbers) ----
const propA = (m, name) => { const p = m.props.find((x) => x.name === name); return p ? p.a[0] : 0; };
const sampler = (m, name) => { const s = m.samplers.find((x) => x.name === name); return s ? s.texture : null; };
function pbrFor(m, tex) {
  const exp = propA(m, 'ksSpecularEXP') || 1, rough = Math.min(1, Math.max(0.04, Math.sqrt(2 / (exp + 2))));
  const p = { color: 0xffffff, roughness: rough, metalness: 0, side: THREE.FrontSide };
  const d = sampler(m, 'txDiffuse'), map = d && tex(d, true); if (map) p.map = map;
  const n = sampler(m, 'txNormal'), nrm = n && !/7F7FFF/i.test(n) && tex(n, false); if (nrm) p.normalMap = nrm;
  if (/MultiMap/.test(m.shader)) Object.assign(p, { roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.04 });
  else if (/Reflection/.test(m.shader) && propA(m, 'fresnelMaxLevel') >= 1) Object.assign(p, { metalness: propA(m, 'ksSpecular') >= 0.9 ? 1 : 0.85, roughness: Math.min(rough, 0.3) });
  if (m.shader === 'ksTyres') p.roughness = 0.88;
  if (m.name === 'mirror') Object.assign(p, { metalness: 1, roughness: 0.02, map: null });
  if (m.alphaBlend) Object.assign(p, { transparent: true, depthWrite: false, roughness: 0.05 });
  if (m.alphaTested) Object.assign(p, { alphaTest: 0.5 });
  return new THREE.MeshPhysicalMaterial(p);
}

const lin = (c) => c.map((x) => Math.pow(x, 2.2));
function groundTexture(look) {   // the look's floor: its fog colour with its grid, as the builder's ground
  const n = 512, cv = new OffscreenCanvas(n, n), g = cv.getContext('2d'), css = (c) => `rgb(${c.map((x) => Math.round(x * 255)).join(',')})`;
  g.fillStyle = css(look.fog); g.fillRect(0, 0, n, n);
  g.strokeStyle = css(look.grid); g.globalAlpha = 0.55; g.lineWidth = 3;
  for (let k = 0; k <= 8; k++) { const x = (k * n) / 8; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, n); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(n, x); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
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
  }

  // THE PAUSE (L322, loop.js): the page says whether the world shows (false while a mode covers it: Textures, Settings, Media). Hidden, the loop asks for
  // no frame, three's own frame loop is stopped too (the next render() starts it again: Renderer.render), and the arrows glide nothing behind the mode
  show(on) {
    this._shown = !!on;
    if (!this._loop) return;
    this._loop.show(this._shown);
    const anim = !this._shown && this._renderer && this._renderer._animation;
    if (anim && typeof anim.stop === 'function') anim.stop();
  }

  connect({ home, invoke, active = null } = {}) {
    if (this._connected) throw new Error('WORLD_CONNECT: connect once');
    if (!home || typeof home.subscribe !== 'function' || typeof invoke !== 'function') throw new Error('WORLD_CONNECT: needs { home, invoke }');
    this._connected = true; this.home = home; this.invoke = invoke;
    this.isActive = typeof active === 'function' ? active : () => document.body.dataset.tab === 'drive';
    this._start().catch((e) => this._failed(e));
    return this.ready;
  }

  _failed(e) {
    const message = (e && e.message) || String(e);
    console.error(`the world did not start: ${message}`);
    this.dispatchEvent(new CustomEvent('world-failed', { detail: { message } }));
    this._fail(e);
  }
  async _step(name, f) { const t = performance.now(); const r = await f(); this.W.steps.push({ name, ms: +(performance.now() - t).toFixed(1) }); return r; }

  async _start() {
    const T0 = performance.now(), W = this.W, home = this.home;
    // the hub scans AC as it opens, so the ring waits for the first scan's answer: its cars and the AC folder they are read from
    await this._step('scan', () => new Promise((res, rej) => {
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
    if (this._disposed) throw new Error('the world was disposed while the hub scanned');
    this.reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const looks = await this._step('looks', async () => { const r = await fetch(HERE('./looks.json')); if (!r.ok) throw new Error(`looks.json: ${r.status}`); return r.json(); });
    const lookOf = () => { const k = document.documentElement.dataset.theme || 'sigil'; return looks[k] ? k : LOOKS_FALLBACK; };
    let look = lookOf();

    const canvas = document.createElement('canvas'); canvas.style.cssText = 'display:block;width:100%;height:100%'; this.append(canvas);
    const renderer = this._renderer = new THREE.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance', trackTimestamp: !!window.__T180_WORLD_TIMING__ });
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    await this._step('renderer.init', () => renderer.init());
    const bc = (() => { try { return renderer.hasFeature('texture-compression-bc'); } catch (e) { return false; } })();
    W.bc = bc; W.backend = renderer.backend && renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2';
    THREE.RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init());
    const done = () => (renderer.backend.device ? renderer.backend.device.queue.onSubmittedWorkDone() : Promise.resolve());

    // ---- the looks' pictures (the hub's own files): the sky, the slot's sky light, the slot's pool ----
    const loader = new THREE.TextureLoader();
    const pic = (name) => loader.loadAsync(HERE(`./bake/${name}`)).then((t) => { t.colorSpace = THREE.SRGBColorSpace; return t; });
    const theme = {};
    const loadLook = (k) => theme[k] || (theme[k] = Promise.all([pic(`${k}_sky.png`), pic(`${k}_slotsky.png`), pic(`${k}_pool.png`)]).then(([sky, ssky, pool]) => {
      sky.mapping = THREE.EquirectangularReflectionMapping;
      for (const b of [ssky, pool]) { b.wrapS = b.wrapT = THREE.ClampToEdgeWrapping; b.minFilter = THREE.LinearFilter; b.generateMipmaps = false; }
      const L = looks[k];
      return { sky, ssky, pool, ground: groundTexture(L), accent: new THREE.Color().setRGB(...L.accent), rimAccent: new THREE.Color().setRGB(...lin(L.accent)), deck: new THREE.Color().setRGB(...lin(L.fog)).multiplyScalar(0.35) };
    }));
    let t = await this._step(`look ${look}`, () => loadLook(look));
    for (const k of Object.keys(looks)) if (k !== look) loadLook(k).catch((e) => console.error(`the world's look ${k} did not load: ${e && e.message}`));

    // ---- the ring: one slot per car the hub found, in its order ----
    const st0 = home.state, cars = st0.cars.map((c) => ({ id: c.id, skins: c.skins.map((s) => s.id) })), N = Math.max(1, cars.length);
    W.cars = cars.length;
    const rr = ringRadius(N), gR = rr + 60;
    const scene = new THREE.Scene();
    this._cleanup.push(() => renderer.dispose());
    // the environment: each look's sky made into its PMREM once (envOf), and the node's value swapped at a look change, so no material is rebuilt
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envOf = (th) => th.env || (th.env = pmrem.fromEquirectangular(th.sky).texture);
    const envNode = pmremTexture(envOf(t));
    const bgNode = texture(t.sky, equirectUV());
    scene.environmentNode = envNode; scene.backgroundNode = bgNode; scene.environmentIntensity = 0.6; scene.backgroundIntensity = 1;

    // the floor light: the nearest slot's sky tile (its own frame, by angle round the ring) plus the lit slot's pool (x power), each x4
    const sskyNode = texture(t.ssky), poolNode = texture(t.pool), groundNode = texture(t.ground);
    const rigInv = uniform(new THREE.Matrix4()), power = uniform(1);
    const OUT = Math.atan2(CAM_LOCAL[2], CAM_LOCAL[0]), step = (2 * Math.PI) / N;
    const near = round(atan(positionWorld.z, positionWorld.x).sub(Math.PI / 2).div(step)), nPhi = near.mul(step).add(Math.PI / 2);
    const fx = cos(nPhi).mul(rr), fz = sin(nPhi).mul(rr), rot = float(OUT).sub(nPhi), c = cos(rot), s = sin(rot);
    const dx = positionWorld.x.sub(fx), dz = positionWorld.z.sub(fz), lx = dx.mul(c).sub(dz.mul(s)), lz = dx.mul(s).add(dz.mul(c));
    const tile = (node, x, z) => node.sample(vec2(x.add(16).div(32), z.negate().add(16).div(32))).rgb.mul(4);
    const Esky = tile(sskyNode, lx, lz);
    const pl = rigInv.mul(vec4(positionWorld, 1)), poolMask = float(1).sub(smoothstep(13.5, 16, max(abs(pl.x), abs(pl.z))));
    const Efix = tile(poolNode, pl.x, pl.z).mul(poolMask).mul(power);
    const fc = new OffscreenCanvas(256, 256), fg = fc.getContext('2d'), rg = fg.createRadialGradient(128, 128, 0, 128, 128, 128);
    rg.addColorStop(0, '#fff'); rg.addColorStop(Math.min(0.95, (rr + 20) / gR), '#fff'); rg.addColorStop(1, '#000'); fg.fillStyle = rg; fg.fillRect(0, 0, 256, 256);
    const groundMat = new THREE.MeshStandardNodeMaterial({ color: 0x000000, roughness: 0.85, metalness: 0, transparent: true, alphaMap: new THREE.CanvasTexture(fc) });
    groundMat.emissiveNode = groundNode.sample(uv().mul(gR * 2 / 8)).rgb.mul(Esky.add(Efix));
    scene.add(new THREE.Mesh(new THREE.CircleGeometry(gR, 192).rotateX(-Math.PI / 2), groundMat));

    // the fixtures' materials; each slot's emitters its own (dark diffuser, emission 0 when off: a switch changes numbers, never a material)
    const housing = new THREE.MeshPhysicalMaterial({ color: 0x0c0d10, roughness: 0.45, metalness: 0.6 });
    const dark = new THREE.MeshPhysicalMaterial({ color: 0x16181d, roughness: 0.5, metalness: 0, side: THREE.DoubleSide });
    const slotMats = () => { const e = (col) => new THREE.MeshStandardMaterial({ color: 0x16181d, emissive: col.clone(), emissiveIntensity: 0, roughness: 0.5, side: THREE.DoubleSide });
      return { bar: e(new THREE.Color(BAR_HEX)), blade: e(t.accent), ring: e(t.accent), rim: e(t.rimAccent) }; };
    const deckAlbedo = uniform(t.deck.clone());
    // the deck: the floor light split as the prototype's (sky x AO, the pool's x AO), the AO from the car's footprint (a soft rounded box), no picture
    const deckFor = (half) => {
      const q = abs(vec2(positionLocal.x, positionLocal.z)).sub(half).add(0.4), d = length(max(q, vec2(0, 0))).sub(0.4);
      const ao = mix(float(0.3), float(1), smoothstep(-0.25, 0.7, d));
      const m = new THREE.MeshPhysicalNodeMaterial({ color: 0x000000, roughness: 0.32, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.1 });
      const up = stepN(0.5, normalWorld.y);
      m.colorNode = deckAlbedo.mul(float(1).sub(up)); m.emissiveNode = deckAlbedo.mul(Esky.add(Efix)).mul(up).mul(0.8).mul(mix(float(1), ao, up));
      m.mrtNode = mrt({ refl: vec2(materialClearcoat.mul(float(0.04).add(float(0.96).mul(pow(float(1).sub(abs(dot(normalView, positionViewDirection))), 5)))), mix(float(1), ao, up)) });
      return m;
    };
    const deckGeo = new THREE.CylinderGeometry(R, R + 0.05, H, 160), rimGeo = new THREE.TorusGeometry(R + 0.03, 0.022, 12, 240).rotateX(Math.PI / 2);
    const slots = [];
    for (let i = 0; i < N; i++) {
      const f = frameAt(slotPhi(i, N), N), sg = new THREE.Group(); sg.position.set(f.x, 0, f.z); sg.rotation.y = f.rotY; scene.add(sg); sg.updateMatrixWorld(true);
      const sl = buildSlot(THREE, { housing, dark }); sg.add(sl.group);
      const turn = new THREE.Group(); sg.add(turn);
      const half = uniform(new THREE.Vector2(0.01, 0.01)), deck = new THREE.Mesh(deckGeo, deckFor(half)); deck.position.y = H / 2; turn.add(deck);
      // the rim stands still with the slot, not on the turning deck (round, so the turn never showed on it): three's material observer skips a
      // material's values while its mesh's world matrix changes, so a rim that turned with the chosen car kept its lit value on the GPU when the
      // car was left and it went dark in the same frame, and the old car's ring stayed on (app/test/home-world-ringlight.test.js)
      const mats = slotMats(), rim = new THREE.Mesh(rimGeo, mats.rim); rim.position.y = H; sg.add(rim);
      for (const b of sl.emitters.bars) b.material = mats.bar; for (const b of sl.emitters.blades) b.material = mats.blade; sl.emitters.ring.material = mats.ring;
      slots.push({ i, sg, turn, half, mats, car: cars[i] || null, placed: null, skin: null, angle: 0 });
    }
    { // the housings never change: one mesh for the whole ring
      const geos = [], rm = []; scene.updateMatrixWorld(true);
      scene.traverse((o) => { if (o.isMesh && o.material === housing) { geos.push(o.geometry.clone().applyMatrix4(o.matrixWorld)); rm.push(o); } });
      for (const o of rm) o.removeFromParent();
      if (geos.length) scene.add(new THREE.Mesh(mergeGeometries(geos, false), housing));
    }
    const setGlow = () => { for (const sl of slots) for (const k of ['bar', 'blade', 'ring', 'rim']) sl.mats[k].emissiveIntensity = RADIANCE[k] * STANDBY_GLOW; };
    setGlow();

    // ---- the cars: read through the cache (one read a car, one a skin, kept for the session), placed in their slots ----
    const count = W.count;
    const carDir = (id) => `${home.state.scan.acRoot.replace(/[\\/]+$/, '')}\\content\\cars\\${id}`;
    const files = new Map();
    // the parsing, off the page's thread: one worker for the session, its answers matched by id
    const worker = new Worker(HERE('./parse-worker.js')), asks = new Map(); let askId = 0;
    worker.onmessage = (e) => { const a = asks.get(e.data.id); if (!a) return; asks.delete(e.data.id); if (e.data.ok) a.res(e.data); else a.rej(new Error(e.data.message)); };
    worker.onerror = (e) => { const err = new Error(`the world's worker failed: ${e.message || 'no message'}`); for (const a of asks.values()) a.rej(err); asks.clear(); };
    this._cleanup.push(() => worker.terminate());
    const parse = (kind, buf) => new Promise((res, rej) => { const id = ++askId; asks.set(id, { res, rej }); worker.postMessage({ id, kind, bytes: buf, bc }, [buf]); });
    const skinTex = async (path, srgb, small) => {
      const buf = await this.invoke('world_read', small ? { path, maxSide: SMALL_SIDE } : { path }), b = new Uint8Array(buf);
      return isDds(b) ? texFromPlan((await parse('tex', buf)).plan, srgb, count) : texFromImage(b, srgb, count);
    };
    const cache = createCarCache({
      root: st0.scan.acRoot,
      read: async (kind, id, skin) => {
        if (kind === 'model') {
          const listing = await this.invoke('world_car', { path: carDir(id) }); files.set(id, listing);
          const buf = await this.invoke('world_read', { path: listing.kn5 });
          return buildModel((await parse('car', buf)).car);
        }
        const small = skin.endsWith(SMALL), skinId = small ? skin.slice(0, -SMALL.length) : skin;
        const model = await cache.model(id), listing = files.get(id), list = (listing && listing.skins[skinId]) || [];
        const over = skinOverrides(list, model.used);   // the skin's pictures whose name a material uses (case as AC ignores it)
        const local = new Map(), pending = [];
        const tex = (name, srgb) => {
          const key = name.toLowerCase() + (srgb ? '|s' : '|l');
          if (!over.has(name.toLowerCase())) return model.kn5Tex(name, srgb);
          if (!local.has(key)) {
            const tx = new THREE.Texture(); local.set(key, tx);
            pending.push(skinTex(over.get(name.toLowerCase()), srgb, small).then((real) => { local.set(key, real); }));
          }
          return local.get(key);
        };
        // the skin's own textures are read first, then the materials made with them
        model.materials.forEach((m) => { for (const s of m.samplers) if (s.texture) tex(s.texture, s.name === 'txDiffuse'); });
        await Promise.all(pending);
        return { materials: model.materials.map((m) => pbrFor(m, tex)), textures: [...local.values()] };
      },
      onDrop: (v) => { if (v.dispose) v.dispose(); else { for (const m of v.materials || []) { m.dispose(); const u = unlitOf.get(m); if (u) u.dispose(); } for (const x of v.textures || []) x.dispose(); } },   // (L338: and each material's unlit copy)
    });
    function buildModel(car) {   // the worker's answer: materials, meshes merged by material, their bounds, each texture planned
      const used = new Set(car.materials.flatMap((m) => m.samplers.map((s) => s.texture.toLowerCase())));
      const byName = new Map(car.textures.map((x) => [x.name.toLowerCase(), x]));
      const mine = new Map(), waits = [];
      const kn5Tex = (name, srgb) => {
        const key = name.toLowerCase() + (srgb ? '|s' : '|l'); if (mine.has(key)) return;
        const x = byName.get(name.toLowerCase()); if (!x) return;
        mine.set(key, null);
        if (x.plan) mine.set(key, texFromPlan(x.plan, srgb, count));
        else waits.push(texFromImage(x.bytes, srgb, count).then((tx) => { mine.set(key, tx); }, (e) => console.error(`a texture of the car did not load (${name}): ${e.message}`)));
      };
      // every texture the materials name is made now, so a skin made later finds them ready
      for (const m of car.materials) for (const s of m.samplers) if (s.texture) kn5Tex(s.texture, s.name === 'txDiffuse');
      const group = new THREE.Group(), geos = [];
      for (const g of car.groups) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(g.positions, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(g.normals, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(g.uvs, 2));
        geo.setIndex(new THREE.BufferAttribute(g.indices, 1)); geos.push(geo);
        count.geo += g.positions.length / 3 * 32 + g.indices.length * 4;
        const mesh = new THREE.Mesh(geo, null); mesh.userData.mat = g.material; group.add(mesh);
      }
      const lo = car.bounds ? car.bounds.lo : [-1, 0, -2], hi = car.bounds ? car.bounds.hi : [1, 1, 2];
      group.position.set(-(lo[0] + hi[0]) / 2, -lo[1] + H, -(lo[2] + hi[2]) / 2);
      const model = { group, used, materials: car.materials, half: [(hi[0] - lo[0]) / 2, (hi[2] - lo[2]) / 2], tris: geos.reduce((n, g) => n + g.index.count / 3, 0),
        kn5Tex: (name, srgb) => mine.get(name.toLowerCase() + (srgb ? '|s' : '|l')) || null,
        dispose() { for (const g of geos) g.dispose(); for (const x of mine.values()) if (x) x.dispose(); } };
      return Promise.all(waits).then(() => model);
    }
    const skinFor = (sl) => { const st = home.state; return sl.car.id === st.choice.car && st.choice.skin ? st.choice.skin : sl.car.skins[0] || null; };
    const failedCar = (sl, e) => { const message = (e && e.message) || String(e); console.error(`the world could not show ${sl.car.id}: ${message}`); this.dispatchEvent(new CustomEvent('world-car-failed', { detail: { car: sl.car.id, message } })); };
    // wear a skin: its material set from the cache; with no skin folder, the kn5's own textures
    // a material set's textures sent to the GPU before any frame draws them (else the first frame that does uploads them, a hitch in a glide)
    const upload = (materials) => { for (const m of materials) for (const k of ['map', 'normalMap']) if (m[k] && m[k].image) renderer.initTexture(m[k]); };
    // sharp: the skin's full pictures, else its small set (SMALL SKINS FIRST, above). The wear asked last is the one shown when the reads land in
    // another order (a small set never replaces the full one asked after it); an unplaced slot takes whichever lands first.
    // NO COMPILE HERE (L335 part 2, E's L341 BLOCKING): a wear compiled its set on a clone, which was never disposed (+14 render objects a skin change,
    // +21 a sharpen); measured with the open's compile alone, a skin change on L's cars makes no new pipeline, so the wear swaps materials as at bb49977
    const wear = async (sl, skin, sharp = isNear(sl.i)) => {
      const ask = sl.asks = (sl.asks || 0) + 1;
      const model = await cache.model(sl.car.id);
      const set = skin ? await cache.skin(sl.car.id, sharp ? skin : skin + SMALL) : { materials: model.materials.map((m) => pbrFor(m, model.kn5Tex)) };
      if (ask !== sl.asks && sl.placed) return;
      upload(set.materials);
      if (!sl.placed) { const g = model.group.clone(); sl.turn.add(g); sl.placed = g; sl.half.value.set(model.half[0], model.half[1]); }
      for (const mesh of sl.placed.children) mesh.material = set.materials[mesh.userData.mat] || dark;
      slotReach(sl, sl.i === litSlot);   // L338: a set put on takes the light set only in the lit slot
      sl.skin = skin; sl.sharp = sharp || !skin;
    };
    const place = (sl, sharp) => (sl.car ? wear(sl, skinFor(sl), sharp).catch((e) => failedCar(sl, e)) : Promise.resolve());

    // ---- the one active light set, at the lit slot ----
    // L338 (his 01:28: "the highest one should still look the best, but not max out 100 of the gpu"): E's L334 Medium, the same look at 60 % of the GPU
    // against 96.5 % (handback/p-l334-tiershots-E_2026-12-12.md :9-23). The set is the 2 bars and the 2 blades: the 4 ring quads' light on the sills did
    // not show (the lower-body crop, mean |difference| 0.36 of 255), and their glow stays (the ring's emitter). The set reaches only the lit slot's car and
    // its deck, and the floor (LIT_FLOOR: E's set left it out, and its sheen round the deck went, measured L338); every other car, deck and fixture takes an
    // empty lights node, which keeps the sky's environment (three.tsl.js setupLighting).
    // A car's or a deck's material is never changed to move the set (a changed material rebuilds its shader: a 30-45 ms frame at every landing, measured):
    // each has its unlit copy, made once (unlitOf: the empty lights node, the same textures and nodes), and the mesh is given one or the other.
    const NO_LIGHTS = lightsOf([]), unlitOf = new WeakMap();
    const unlit = (m) => { let u = unlitOf.get(m); if (!u) { u = m.clone(); u.lightsNode = NO_LIGHTS; unlitOf.set(m, u); } return u; };
    const baseOf = (mesh) => { const m = mesh.material, b = mesh.userData.lit; if (b && (m === b || unlitOf.get(b) === m)) return b; mesh.userData.lit = m; return m; };
    const meshReach = (mesh, on) => { const b = baseOf(mesh); mesh.material = on || b === dark ? b : unlit(b); };
    const slotReach = (sl, on) => { meshReach(sl.turn.children[0], on); if (sl.placed) for (const mesh of sl.placed.children) meshReach(mesh, on); };
    const decks = new Set(slots.map((sl) => sl.turn.children[0]));
    scene.traverse((o) => { if (o.isMesh && !decks.has(o) && !(LIT_FLOOR && o.material === groundMat)) { o.material.lightsNode = NO_LIGHTS; o.material.needsUpdate = true; } });   // the housings, the fixtures, dark (and the floor unless LIT_FLOOR): never lit
    for (const d of decks) meshReach(d, false);   // the decks: lit only through slotReach (setLit, below)
    const rig = new THREE.Group(), accentLights = [], rigLights = [];
    { const tmp = buildSlot(THREE, { housing, dark });
      for (const a of tmp.areas) { if (!LIT_KINDS.includes(a.kind)) continue; const col = a.kind === 'bar' ? new THREE.Color(BAR_HEX) : t.accent.clone(), l = new THREE.RectAreaLight(col, a.I, a.w, a.h);
        l.position.set(...a.pos); l.lookAt(...a.look); if (a.nudge) l.translateZ(a.nudge); l.userData.kind = a.kind; rig.add(l); rigLights.push([l, a.I]); if (a.kind !== 'bar') accentLights.push(l); } }
    scene.add(rig);
    const indexOf = (id) => Math.max(0, cars.findIndex((x) => x.id === id));
    let chosen = indexOf(st0.choice.car), litSlot = -1;
    const isNear = (i) => { const d = Math.abs(i - chosen) % N; return Math.min(d, N - d) <= SHARP; };
    // the chosen car and SHARP either side in their full pictures: a car wearing its small set (or not placed yet) is read in full and swapped
    const sharpen = () => {   // the reads' promise: W.sharpDone after the open (the intro covers it, L330); a glide's call need not wait on it
      const reads = [];
      for (let d = -SHARP; d <= SHARP; d++) {
        const sl = slots[((chosen + d) % N + N) % N]; if (!sl.car) continue;
        const skin = sl.placed ? sl.skin : skinFor(sl); if (sl.placed && sl.sharp && sl.skin === skin) continue;
        reads.push(wear(sl, skin, true).catch((e) => failedCar(sl, e)));
      }
      return Promise.all(reads);
    };
    const setLit = (i) => {   // the old slot dark (or at its standby glow), the new slot lit; the light set and the pool moved there (never hidden: that rebuilds)
      if (litSlot >= 0) { for (const k of ['bar', 'blade', 'ring', 'rim']) slots[litSlot].mats[k].emissiveIntensity = RADIANCE[k] * STANDBY_GLOW; slotReach(slots[litSlot], false); }
      litSlot = i; if (i < 0) return;
      slotReach(slots[i], true);
      const sl = slots[i]; rig.position.copy(sl.sg.position); rig.rotation.y = sl.sg.rotation.y; rig.updateMatrixWorld(true); rigInv.value.copy(sl.sg.matrixWorld).invert();
    };
    const setPower = (p) => { power.value = p; if (litSlot >= 0) for (const k of ['bar', 'blade', 'ring', 'rim']) slots[litSlot].mats[k].emissiveIntensity = RADIANCE[k] * Math.max(p, STANDBY_GLOW); for (const [l, I] of rigLights) l.intensity = I * p; };
    setLit(chosen); setPower(1);
    // L338, for the measuring surface: the light set's kinds, the lit slot, and which slots' car and deck the set reaches (the rest of the scene: `others`)
    const lightKinds = rig.children.map((l) => l.userData.kind);
    W.light = () => { const on = (m) => !!m && !m.lightsNode, mine = new Set(), others = [];
      for (const sl of slots) { mine.add(sl.turn.children[0].material); if (sl.placed) for (const mesh of sl.placed.children) mine.add(mesh.material); }
      scene.traverse((o) => { if (o.isMesh && o.visible && o.material !== groundMat && !mine.has(o.material) && on(o.material)) others.push(o.material.type); });
      return { kinds: lightKinds, lit: litSlot, floor: on(groundMat), reach: slots.map((sl) => ({ deck: on(sl.turn.children[0].material), car: !!sl.placed && sl.placed.children.some((mesh) => on(mesh.material)), placed: !!sl.placed })), others }; };

    // ---- the camera and the glide ----
    const camera = new THREE.PerspectiveCamera(GLIDE.FOV_BASE, 16 / 9, 0.1, 900);
    let phi = slotPhi(chosen, N), dolly = 0, fov = GLIDE.FOV_BASE, fovV = 0, seg = null, phiPrev = phi, phiVel = 0, lightPhase = 'on', lightT = 0, fadeFrom = 1;
    const camR = Math.hypot(...toWorld(frameAt(0, N), CAM_LOCAL).filter((_, k) => k !== 1)) || 1;
    const placeCamera = () => {
      const f = frameAt(phi, N), p = toWorld(f, CAM_LOCAL), tg = toWorld(f, TARGET_LOCAL), d = new THREE.Vector3(p[0] - tg[0], p[1] - tg[1], p[2] - tg[2]).normalize();
      camera.position.set(p[0] + d.x * dolly, p[1] + d.y * dolly, p[2] + d.z * dolly); camera.lookAt(...tg);
      if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
    };
    const shortest = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
    const ease = (w, k) => (w <= 0 ? 0 : w >= 1 ? 1 : Math.pow(w, k) / (Math.pow(w, k) + Math.pow(1 - w, k)));
    const sin2 = (x) => Math.pow(Math.sin(x), 2);
    const go = (i) => {   // glide to slot i: from rest with the anticipation; mid-glide, a retarget from where and how fast it is
      i = ((i % N) + N) % N; if (i === chosen && !seg) return;
      // (sharpen, once chosen is i, places the car if it was not yet, in its full pictures, while the glide runs)
      if (this.reduce.matches) { chosen = i; phi = slotPhi(i, N); seg = null; dolly = 0; setLit(i); setPower(1); lightPhase = 'on'; sharpen(); return; }
      const target = phi + shortest(phi, slotPhi(i, N)), nSlots = Math.max(1, Math.round(Math.abs(target - phi) / step));
      const T = Math.min(GLIDE.T_MAX, GLIDE.T1 + GLIDE.T_PER_SLOT * (nSlots - 1)), moving = !!seg;
      seg = { phi0: phi, phi1: target, v0: moving ? phiVel : 0, T, t: 0, antic: moving ? 0 : GLIDE.ANTIC, dolly0: dolly };
      // the lit slot goes out over LIGHT_OFF on every change, from the power it has now: its clock starts again here (else a change after the first
      // went dark in one frame), and a change while it was still coming up fades from there, never back up; a change while it goes down lets it go on
      chosen = i; if (lightPhase === 'on' || lightPhase === 'up') { lightPhase = 'down'; lightT = 0; fadeFrom = power.value; }
      sharpen();
    };
    // the chosen car's turn: right-drag, a fling easing back to the slow turn (none under reduced motion)
    let drag = null, hist = [], turnV = TURN.BASE, turnPrev = chosen;
    const tick = (dt) => {
      if (seg) {
        seg.t += dt; const u = Math.min(1, seg.t / seg.T), A = seg.antic, D = seg.phi1 - seg.phi0, w = A > 0 ? Math.max(0, (u - A) / (1 - A)) : u;
        const swing = A > 0 ? -GLIDE.ANTIC_SWING * D * sin2(Math.PI * Math.min(1, u / (2 * A))) : 0;
        phi = seg.phi0 + D * ease(w, GLIDE.EASE) + swing + seg.v0 * seg.T * (u - 2 * u * u + u * u * u);
        const pk = Math.max(A, 0.05), back = 0.6;
        dolly = A > 0 ? GLIDE.ANTIC_BACK * (u < pk ? sin2((Math.PI / 2) * (u / pk)) : 1 - sin2((Math.PI / 2) * Math.min(1, (u - pk) / (back - pk)))) : seg.dolly0 * (1 - Math.min(1, u / 0.3));
        if (u >= GLIDE.LIGHT_AT && lightPhase !== 'up' && lightPhase !== 'on') { setLit(chosen); setPower(0); lightPhase = 'up'; lightT = 0; }
        if (u >= 1) { phi = seg.phi1; dolly = 0; seg = null; }
      }
      phiVel = dt > 0 ? (phi - phiPrev) / dt : 0; phiPrev = phi;
      const target = GLIDE.FOV_BASE + (GLIDE.FOV_PEAK - GLIDE.FOV_BASE) * Math.min(1, (Math.abs(phiVel) * camR) / GLIDE.SPEED_REF);
      const w0 = 2 * Math.PI * GLIDE.FOV_HZ, n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
      for (let k = 0; k < n; k++) { fovV += (w0 * w0 * (target - fov) - 2 * GLIDE.FOV_DAMP * w0 * fovV) * h; fov += fovV * h; }
      if (lightPhase === 'down') { lightT += dt; const p = 1 - Math.min(1, lightT / GLIDE.LIGHT_OFF); setPower(fadeFrom * p * p * (3 - 2 * p)); if (p <= 0) { setLit(-1); lightPhase = 'off'; lightT = 0; } }
      else if (lightPhase === 'up') { lightT += dt; const p = Math.min(1, lightT / GLIDE.LIGHT_ON); setPower(p * p * (3 - 2 * p)); if (p >= 1) lightPhase = 'on'; }
      const sl = slots[chosen];
      if (chosen !== turnPrev) { turnPrev = chosen; turnV = this.reduce.matches ? 0 : TURN.BASE; }
      if (drag === null) { const base = this.reduce.matches ? 0 : TURN.BASE; turnV = base + (turnV - base) * Math.exp(-dt / TURN.TAU); sl.angle += turnV * dt; }
      sl.turn.rotation.y = sl.angle;
      placeCamera();
    };
    this.addEventListener('pointerdown', (e) => { if (e.button !== 2) return; drag = e.clientX; hist = [[performance.now(), slots[chosen].angle]]; this.setPointerCapture(e.pointerId); e.preventDefault(); });
    this.addEventListener('pointermove', (e) => { if (drag === null) return; const sl = slots[chosen]; sl.angle += (e.clientX - drag) * TURN.RAD_PER_PX; drag = e.clientX;
      const now = performance.now(); hist.push([now, sl.angle]); while (hist.length > 2 && now - hist[0][0] > 100) hist.shift(); });
    this.addEventListener('pointerup', (e) => { if (e.button !== 2 || drag === null) return; drag = null;
      const now = performance.now(), h0 = hist[0], dt = (now - h0[0]) / 1000; turnV = dt > 0.005 && now - hist[hist.length - 1][0] < 60 ? (slots[chosen].angle - h0[1]) / dt : (this.reduce.matches ? 0 : TURN.BASE); });
    this.addEventListener('contextmenu', (e) => e.preventDefault());

    // ---- the frame: one scene pass with the attachments SSR reads, then SSR over it (half resolution above 1080 rows) ----
    const pp = new THREE.RenderPipeline(renderer);
    const scenePass = pass(scene, camera, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    scenePass.setMRT(mrt({ output, normal: packNormalToRGB(normalView), metalrough: vec2(metalness, roughness),
      refl: vec2(materialClearcoat.mul(float(0.04).add(float(0.96).mul(pow(float(1).sub(abs(dot(normalView, positionViewDirection))), 5)))), 1) }));
    const col = scenePass.getTextureNode('output'), nrm = scenePass.getTextureNode('normal'), dep = scenePass.getTextureNode('depth'), mr = scenePass.getTextureNode('metalrough');
    for (const k of ['normal', 'metalrough', 'refl']) scenePass.getTexture(k).type = THREE.UnsignedByteType;
    const reflT = scenePass.getTextureNode('refl'), sceneNormal = sample((u) => unpackRGBToNormal(nrm.sample(u)));
    // L338: SSR traced only where the frame mixes it in (refl.r, the clearcoat's Fresnel: the decks' tops and the cars' paint); every other pixel is
    // discarded before its march (reflectNonMetals false: SSRNode discards metalness 0). Its result there was multiplied by 0, so the look stays.
    const ssrWhere = max(mr.r, float(1 / 1024)).mul(stepN(0.5 / 255, reflT.r));
    const ssrPass = ssr(col, dep, sceneNormal, { metalnessNode: ssrWhere, roughnessNode: mr.g, camera, reflectNonMetals: false });
    W.ssr = { pass: ssrPass, scene: scenePass };   // L338, for the measuring surface: the SSR pass and the scene pass it reads (app/test/home-world-light.test.js)
    pp.outputNode = vec4(mix(col.rgb.mul(reflT.g), ssrPass.rgb, clamp(ssrPass.a.mul(reflT.r).mul(1.2), 0, 1)), col.a);
    const size = () => {
      const w = Math.max(1, this.clientWidth), h = Math.max(1, this.clientHeight);
      const f = fit(renderer, { dpr: window.devicePixelRatio, w, h });   // L325: the display's ratio, capped; SSR's half rule on real rows (pixels.js)
      camera.aspect = w / h; camera.updateProjectionMatrix(); ssrPass.resolutionScale = f.ssr;
      W.size = [w, h]; W.ratio = f.ratio;
    };
    size(); placeCamera();
    const render = () => pp.render();
    const compileInPass = async (obj) => {   // one object, compiled for the scene pass's target and attachments (as scenePass.compileAsync does for the scene)
      const rt = renderer.getRenderTarget(), m = renderer.getMRT();
      renderer.setRenderTarget(scenePass.renderTarget); renderer.setMRT(scenePass.getMRT());
      try { await renderer.compileAsync(obj, camera, scene); } finally { renderer.setRenderTarget(rt); renderer.setMRT(m); }
    };

    // ---- the look: a swap of values, the environment refilled into its one target ----
    const setLook = async (k) => {
      const th = await loadLook(k); if (k !== lookOf()) return; look = k; t = th;
      envNode.value = envOf(th);
      bgNode.value = th.sky; sskyNode.value = th.ssky; poolNode.value = th.pool; groundNode.value = th.ground; deckAlbedo.value.copy(th.deck);
      for (const sl of slots) { sl.mats.blade.emissive.copy(th.accent); sl.mats.ring.emissive.copy(th.accent); sl.mats.rim.emissive.copy(th.rimAccent); }
      for (const l of accentLights) l.color.copy(th.accent);
    };
    const lookWatch = new MutationObserver(() => { setLook(lookOf()).catch((e) => console.error(`the world's look did not change: ${e && e.message}`)); });
    lookWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); this._cleanup.push(() => lookWatch.disconnect());

    // ---- the hub's choice drives the world ----
    let skinShown = home.state.choice.skin;
    this._cleanup.push(home.subscribe((st) => {   // (a rescan that finds other cars leaves the ring as it opened: it is rebuilt when the hub reopens)
      const i = st.choice.car ? cars.findIndex((x) => x.id === st.choice.car) : -1;
      if (i >= 0 && i !== chosen) { go(i); skinShown = st.choice.skin; return; }
      if (i >= 0 && st.choice.skin !== skinShown) { skinShown = st.choice.skin; const sl = slots[i]; if (sl.car) wear(sl, st.choice.skin).catch((e) => failedCar(sl, e)); }
    }));
    // after a glide lands, the chosen car wears the chosen skin (a glide places a car in its first skin if it was not read yet)
    const keys = (e) => {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || !this._shown || !this.isActive() || e.ctrlKey || e.altKey || e.metaKey) return;
      const tg = e.target; if (tg && tg.closest && tg.closest('input, select, textarea, [contenteditable], [role="listbox"]')) return;
      if (document.querySelector('details[open], dialog[open]')) return;   // a menu or a dialog is open: its own keys, never a glide behind it
      if (!cars.length) return;
      e.preventDefault();
      home.stepCar(e.key === 'ArrowRight' ? 'right' : 'left');   // L342: the car standing on that side on screen (controller.js stepCar, the one place the Drive arrows read too)
    };
    document.addEventListener('keydown', keys); this._cleanup.push(() => document.removeEventListener('keydown', keys));

    // ---- the preload: the chosen car and NEAR either side, then the first frame; the rest stream in, one car at a time, each compiled off-frame ----
    const ring = (d) => ((chosen + d) % N + N) % N;
    const first = [...new Set([0, ...Array.from({ length: NEAR }, (_, k) => [k + 1, -(k + 1)]).flat()].map(ring))];
    let loaded = 0;
    const progress = () => this.dispatchEvent(new CustomEvent('world-progress', { detail: { loaded, total: cars.length } }));
    // only the chosen car in its full pictures before the first frame; its neighbours' full ones stream in after it (sharpen, below)
    await this._step(`cars (${first.length} first)`, () => Promise.all(first.map((i) => place(slots[i], i === chosen).then(() => { loaded++; progress(); }))));
    // compiled as the scene pass draws (its target and attachments), so the first frame builds none of the scene's pipelines (renderer.compileAsync alone
    // compiles for the canvas, a different target, and the deck's extra attachment has nowhere to go there)
    // L335: every placed car compiled, IN VIEW OR NOT. compileAsync culls like a frame (three's Renderer project(): a mesh outside the camera's frustum is
    // skipped), so a car part out of view at the open (a physical material with a normal map, measured) was first compiled by the frame that turned to it,
    // synchronously: the first glide's 481-704 ms stall (E's L327). Culling is off only for this compile
    const carMeshes = slots.flatMap((sl) => (sl.placed ? sl.placed.children : [])), culled = carMeshes.map((m) => m.frustumCulled);
    carMeshes.forEach((m) => { m.frustumCulled = false; });
    try { await this._step('compile', () => scenePass.compileAsync(renderer)); } finally { carMeshes.forEach((m, k) => { m.frustumCulled = culled[k]; }); }
    await this._step('first frame', async () => { render(); await done(); });
    W.firstFrameMs = +(performance.now() - T0).toFixed(1);
    this.dispatchEvent(new CustomEvent('world-ready', { detail: { ms: W.firstFrameMs, cars: cars.length } }));
    this._ready(true);

    // the loop (loop.js): drawn only while this page is shown and the window visible, and paused while a mode covers it (show(false), above)
    const loop = this._loop = createFrameLoop({ raf: (f) => requestAnimationFrame(f), caf: (i) => cancelAnimationFrame(i), now: () => performance.now(), alive: () => this.isConnected,
      frame: (dt) => { if (this.isActive() && document.visibilityState === 'visible' && this.clientWidth > 0) { tick(dt); render(); } } });
    this._stopLoop = () => loop.stop();
    this.show(this._shown); loop.start();
    const sizeWatch = new ResizeObserver(size); sizeWatch.observe(this); this._cleanup.push(() => sizeWatch.disconnect(), () => cache.keep([]));
    this._cleanup.push(watchRatio(window, () => size()));   // another monitor, or Windows' scaling changed: the CSS size may not change, so the ratio is watched itself

    // every look made ready in the idle time after the open: its pictures on the GPU and its environment made, one look a task, so a change is a swap
    W.looksWarm = (async () => {
      for (const k of Object.keys(looks)) {
        if (this._disposed) return;
        try { const th = await loadLook(k); for (const x of [th.sky, th.ssky, th.pool, th.ground]) renderer.initTexture(x); envOf(th); }
        catch (e) { console.error(`the world's look ${k} was not made ready: ${e && e.message}`); }
        await new Promise((r) => setTimeout(r, 0));
      }
    })();
    // the rest, streamed: each car read, then compiled against the scene before it is shown, so no frame waits on it
    const rest = slots.filter((sl) => sl.car && !sl.placed && !first.includes(sl.i));
    W.sharpDone = sharpen();
    W.restDone = (async () => {
      const t1 = performance.now();
      for (const sl of rest) {
        if (this._disposed) return;
        try {
          const model = await cache.model(sl.car.id); const skin = skinFor(sl), sharp = isNear(sl.i); const set = skin ? await cache.skin(sl.car.id, sharp ? skin : skin + SMALL) : null;
          const g = model.group.clone(); for (const mesh of g.children) mesh.material = (set ? set.materials : model.materials.map((m) => pbrFor(m, model.kn5Tex)))[mesh.userData.mat] || dark;
          for (const mesh of g.children) meshReach(mesh, sl.i === litSlot);   // L338: compiled as it will be drawn (lit only in the lit slot)
          upload(g.children.map((mesh) => mesh.material)); await new Promise((r) => setTimeout(r, 0));
          // compiled DETACHED, visible and unculled, then turned in (L335 :551): three's compileAsync projects nothing hidden or out of view, so the copy
          // that was compiled hidden in the scene built nothing (O's streamtest: 0 of 19 and 0 of 11 meshes reached), and its frame compiled it instead
          const culled = g.children.map((m) => m.frustumCulled); g.children.forEach((m) => { m.frustumCulled = false; }); g.updateMatrixWorld(true);
          try { await compileInPass(g); } finally { g.children.forEach((m, k) => { m.frustumCulled = culled[k]; }); }
          sl.turn.add(g);
          if (!sl.placed) { sl.placed = g; sl.half.value.set(model.half[0], model.half[1]); sl.skin = skin; sl.sharp = sharp || !skin; } else g.removeFromParent();
        } catch (e) { failedCar(sl, e); }
        loaded++; progress();
      }
      W.restMs = +(performance.now() - t1).toFixed(1);
    })();

    // the measuring surface for the timing table (tools: the scratch harness); nothing in the hub calls it
    Object.assign(W, { renderer, scene, camera, done, render, tick, go: (i) => go(i), chosen: () => chosen, n: N, loop: () => loop.state(), moving: () => !!seg || lightPhase !== 'on', turn: (a) => { slots[chosen].angle = a; }, setLook: async (k) => { const t0 = performance.now(); document.documentElement.dataset.theme = k; await setLook(k); render(); await done(); return +(performance.now() - t0).toFixed(2); },
      wear: async (skin) => { const t0 = performance.now(); await wear(slots[chosen], skin); render(); await done(); return +(performance.now() - t0).toFixed(2); },
      // L321: the widest picture slot i's materials wear (by default the chosen car's), and whether it wears its full set: the small-skins check
      mapSide: (i = chosen) => { const sl = slots[i]; let w = 0; if (sl && sl.placed) for (const m of sl.placed.children) { const im = m.material && m.material.map && m.material.map.image; if (im && im.width > w) w = im.width; } return { i, side: w, sharp: !!(sl && sl.sharp), skin: !!(sl && sl.skin) }; },
      stats: () => { let tris = 0, draws = 0; scene.traverse((o) => { if (o.isMesh && o.visible) { draws++; if (o.geometry.index) tris += o.geometry.index.count / 3; } });
        return { slots: N, loaded: slots.filter((sl) => sl.placed).length, sharp: slots.filter((sl) => sl.placed && sl.sharp).length, tris, draws, texMB: +(count.tex / 1e6).toFixed(0), geoMB: +(count.geo / 1e6).toFixed(0), decoded: count.decoded, bc, backend: W.backend, cache: cache.stats() }; } });
  }
  _stopLoop() {}
}

if (!customElements.get('t180-world')) customElements.define('t180-world', T180World);
