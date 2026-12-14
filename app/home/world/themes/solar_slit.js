// app/home/world/themes/solar_slit.js (L362 A, the showroom concepts: exo_memory/loop/plan_showroom_concepts_2026-12-13.md; his 07:41 and 17:15 "lets do it"):
// THE SLIT TEMPLE, a CONCEPT world of <t180-world> (world.js, the core), NOT for landing: one of four for his pick. After Ando (the Church of the
// Light, the Water Temple): a closed drum of smooth concrete round the ring, dark, with ONE TALL SLIT per bay in the wall behind that bay's camera,
// sending a blade of low sun across its car; the turntables stand as islands in one black ring pool with lotus on it; the sun that falls on the pool
// is thrown up onto the far wall as moving ripples of light.
//
// THE RING IS OG'S (themes/og.js): the turntables, the slot records, the fixtures and the one light set moved to the chosen slot, the glide, the
// post (SSR) and the looks' accents and floor pool are og's, copied here only where og keeps them inside its build (its constants, ringlayout.js and
// og's GLIDE are imported). What this world adds or changes:
//   THE ROOM   a drum (radius ring + WALL_OUT, ROOF high), its floor and roof: Ando panels made in code (concrete()), no picture from outside; lit
//              by its emission only (no light set reaches it), so the room is dark and the openings read.
//   THE SUN    one sun per bay, the same in every bay's own frame (AZ to the right of its camera, EL above the floor): ONE true sun could reach
//              through tall wall slits only the bays on its side, so a blade into EACH bay means each slit has its own. It is traced, never
//              baked: slitMask() asks whether a point sees the sun through its bay's slit (the slit a rectangle in the wall, the sun's half
//              width for the soft edge), carShadow() whether a car stands between (a short cylinder at the car), and the same two answer
//              the floor's blade, the beam in the air, the pool's light on the wall, and the sun on the chosen car (a spot light whose colour
//              is the mask: three's SpotLight.colorNode).
//   THE BEAM   one additive sheet per slit (the slit swept along the sun to the floor), brighter where it is seen edge-on (the path through the
//              lit air), faded at its ends, near the lens and in the car's shadow. Haze is in the sheet only.
//   THE POOL   black water from inside the ring to just outside the decks, rippled; it takes the light set and SSR (clearcoat), so the chosen car
//              and its bay light are in it. Lotus pads and a few flowers, instanced, made in code.
//   THE RIPPLES each wall point is traced back down the sun's mirror image to the pool: if that pool point is in a blade, the wall shows
//              moving caustic light (caustic()).
//   THE TERMS (the librarian 23:38Z): haze, a faint height fog (HAZE) under the sheets; the contact shadow, og's deck AO from the car's
//              footprint; the paint reflects the room, a cube captured inside it at each bay (captureEnv, ENV_SIZE); the bounce, a warm term
//              round each blade on the floor and a warm card at the chosen car's blade (BOUNCE).
// THE BAY LIGHT WINS: og's overhead bars and side blades light the chosen car as in the showroom; the sun is the warm accent through the slit
// (SUN_CAR, a stripe across the car), never its only light; the other bays fall to the room's dark (AMB).
// For the stills: W.slit.view('hub' | 'wide' | 'close') places the camera (the hub's own, a wide frame across the room, a close of the car).
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { mrt, normalView, unpackRGBToNormal, materialClearcoat, positionViewDirection, dot, pow, abs, normalWorld, step as stepN, sample, vec2, vec3, vec4, float, texture,
  pmremTexture, positionWorld, positionLocal, uniform, clamp, max, min, uv, mix, smoothstep, atan, cos, sin, round, length, cameraPosition, normalize, time,
  transformNormalToView, fog, exponentialHeightFogFactor, Fn } from '../../../vendor/three/build/three.tsl.js';
import { ssr } from '../../../vendor/three/addons/tsl/display/SSRNode.js';
import { RectAreaLightTexturesLib } from '../../../vendor/three/addons/lights/RectAreaLightTexturesLib.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { H, R, ringRadius, frameAt, slotPhi, toWorld, buildSlot, CAM_LOCAL, TARGET_LOCAL, RADIANCE, BAR_HEX } from '../ringlayout.js';
import { GLIDE, STANDBY_GLOW, LIT_KINDS } from './og.js';
const HERE = (p) => new URL(p, import.meta.url).href;
const LOOKS_FALLBACK = 'hub';

// ---- the temple, every value a named constant ----
export const WALL_OUT = 14;      // m from the ring to the drum's wall (the cameras stand 10 m out, so 4 m in front of it)
export const ROOF = 15;          // m, the roof
export const AZ = 38 * Math.PI / 180;   // the sun's bearing from the camera's line, to its right (0 would be straight over the camera: its sheet edge-on)
export const EL = 12 * Math.PI / 180;   // the sun's height: low, so the blade crosses the bay and the pool's light lands on the far wall in view
export const SLIT = { w: 0.45, y0: 1.8, y1: 7.0 };   // m: the slit's width and its sill and head (the ray from a car's middle meets the wall about 4 m up)
export const SUN = [1.0, 0.80, 0.58];   // the low sun's colour (linear)
export const SUN_FLOOR = 2.6;    // the blade on the concrete (x its albedo)
export const SUN_CAR = 3.2;      // the spot light carrying the blade onto the chosen car and its deck (the bars are 12, the blades 4)
export const SLIT_GLOW = 14;     // the opening itself, seen from inside
export const BEAM = 0.035;       // the sheet's haze per unit of path (x 1/|cos| of the view, to BEAM_MAX)
export const BEAM_MAX = 12;
export const CAUSTIC = 1.6;      // the pool's light on the wall
export const AMB = 0.045;        // the room's own dark: the floor, the walls and the pads away from any light
export const POOL = { inner: R + 2.6, outer: R + 1.6 };   // m: the pool's edges, inward and outward of the ring's circle
export const LOTUS = { clumps: 70, pads: 420, aerial: 0.14, flowers: 16 };   // clumps of 4 to 14; the share of leaves standing on stems
// L362 addendum (librarian 23:38Z, his 17:36 link: five real-time terms that decide whether a concept reads), each where it is cheap:
export const HAZE = { color: [0.030, 0.026, 0.022], density: 0.005, height: 3.0 };   // a faint height fog under the beam sheets (three's exponentialHeightFogFactor)
export const BOUNCE = { floor: 0.10, widen: 2.5, car: 1.1 };   // fake GI: a warm term round each blade on the floor (the slit widened by `widen` m, soft), and a warm
                                                               // card on the floor at the chosen car's blade, facing up (a RectAreaLight, the light set's kind)
export const ENV_SIZE = 256;     // the paint reflects the ROOM: a cube captured inside it at each bay (cars hidden), the procedural roomSky only until then
export const lens = { fov: GLIDE.FOV_BASE, near: 0.1, far: 900 };

const lin = (c) => c.map((x) => Math.pow(x, 2.2));
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Ando's panels, made in code: 1.8 x 0.9 m forms, six tie-holes each, a faint seam, a soft mottle. The canvas is 3.6 m square (2 x 4 panels)
function concrete() {
  const n = 1024, cv = new OffscreenCanvas(n, n), g = cv.getContext('2d'), r = rng(7), px = n / 3.6;
  g.fillStyle = 'rgb(150,148,143)'; g.fillRect(0, 0, n, n);
  for (let k = 0; k < 260; k++) {   // the mottle: soft blotches a shade lighter or darker
    const x = r() * n, y = r() * n, rad = 20 + r() * 120, v = r() < 0.5 ? 0 : 255, gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(${v},${v},${v},${0.035 + r() * 0.04})`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const img = g.getImageData(0, 0, n, n), d = img.data;   // the fine grain
  for (let i = 0; i < d.length; i += 4) { const e = (r() - 0.5) * 14; d[i] += e; d[i + 1] += e; d[i + 2] += e; }
  g.putImageData(img, 0, 0);
  g.strokeStyle = 'rgba(40,40,40,0.45)'; g.lineWidth = 2;
  for (let c = 0; c <= 2; c++) { const x = c * 1.8 * px; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, n); g.stroke(); }
  for (let rw = 0; rw <= 4; rw++) { const y = rw * 0.9 * px; g.beginPath(); g.moveTo(0, y); g.lineTo(n, y); g.stroke(); }
  for (let c = 0; c < 2; c++) for (let rw = 0; rw < 4; rw++) for (const fx of [0.15, 0.5, 0.85]) for (const fy of [0.25, 0.75]) {
    const x = (c + fx) * 1.8 * px, y = (rw + fy) * 0.9 * px;
    g.fillStyle = 'rgba(205,203,198,0.5)'; g.beginPath(); g.arc(x, y, 9, 0, 2 * Math.PI); g.fill();
    g.fillStyle = 'rgb(38,37,36)'; g.beginPath(); g.arc(x, y, 5.5, 0, 2 * Math.PI); g.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// the room as the paint sees it (its environment): the dark drum, a warm band where the blades lie on the floor, the slits as bright upright lines
function roomSky(N) {
  const w = 1024, h = 512, cv = new OffscreenCanvas(w, h), g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, 'rgb(10,10,11)'); gr.addColorStop(0.45, 'rgb(26,25,24)'); gr.addColorStop(0.52, 'rgb(48,40,32)'); gr.addColorStop(0.62, 'rgb(30,28,26)'); gr.addColorStop(1, 'rgb(14,14,14)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgb(255,226,190)';
  for (let k = 0; k < Math.max(N, 6); k++) { const x = ((k + 0.5) / Math.max(N, 6)) * w; g.fillRect(x - 2, h * 0.30, 4, h * 0.16); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

export async function load({ timed }) {
  return timed('looks', async () => { const r = await fetch(HERE('../looks.json')); if (!r.ok) throw new Error(`looks.json: ${r.status}`); return r.json(); });
}

export async function build({ renderer, scene, camera, cars, N, looks, slot, slots, chosen, NO_LIGHTS, meshReach, slotReach, timed, cleanup, disposed, W }) {
  THREE.RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init());
  const lookOf = () => { const k = document.documentElement.dataset.theme || 'sigil'; return looks[k] ? k : LOOKS_FALLBACK; };
  let look = lookOf();

  // ---- the looks: only their accents and the bay's floor pool are this world's (the sky is the room) ----
  const loader = new THREE.TextureLoader();
  const pic = (name) => loader.loadAsync(HERE(`../bake/${name}`)).then((t) => { t.colorSpace = THREE.SRGBColorSpace; return t; });
  const theme = {};
  const loadLook = (k) => theme[k] || (theme[k] = pic(`${k}_pool.png`).then((pool) => {
    pool.wrapS = pool.wrapT = THREE.ClampToEdgeWrapping; pool.minFilter = THREE.LinearFilter; pool.generateMipmaps = false;
    const L = looks[k];
    return { pool, accent: new THREE.Color().setRGB(...L.accent), rimAccent: new THREE.Color().setRGB(...lin(L.accent)), deck: new THREE.Color().setRGB(...lin(L.fog)).multiplyScalar(0.35) };
  }));
  let t = await timed(`look ${look}`, () => loadLook(look));
  for (const k of Object.keys(looks)) if (k !== look) loadLook(k).catch((e) => console.error(`the world's look ${k} did not load: ${e && e.message}`));

  // ---- the geometry of the temple, for this ring ----
  const rr = ringRadius(N), Rw = rr + WALL_OUT, step = (2 * Math.PI) / N, cE = Math.cos(EL), sE = Math.sin(EL), tE = Math.tan(EL);
  // where the ray from a car towards its sun meets the wall (the same in every bay's frame): its distance and the slit's angle from the car's
  const tSlit = -rr * Math.cos(AZ) + Math.sqrt(rr * rr * Math.cos(AZ) ** 2 - rr * rr + Rw * Rw);
  const DELTA = Math.atan2(-tSlit * Math.sin(AZ), rr + tSlit * Math.cos(AZ));
  // where the pool's light from a car's blade lands on the wall: the sun's mirror image, run on from the car to the wall (its angle from the car's)
  const tFar = rr * Math.cos(AZ) + Math.sqrt(rr * rr * Math.cos(AZ) ** 2 - rr * rr + Rw * Rw);
  const THETA0 = Math.atan2(tFar * Math.sin(AZ), rr - tFar * Math.cos(AZ));
  const rIn = Math.max(1, rr - POOL.inner), rOut = rr + POOL.outer;
  const bayPhi = (j) => j.mul(step).add(Math.PI / 2);
  const nearestBay = (ang, off) => round(ang.sub(off).sub(Math.PI / 2).div(step));   // the bay whose angle (+ off) is nearest

  // does p see the sun through bay j's slit? (1 lit, 0 not; soft by the sun's half width over the distance)
  // (widen > 0: the slit grown by widen m and as soft, for the bounce round the blade)
  const slitMask = (p, j, widen = 0) => {
    const phi = bayPhi(j), psi = phi.add(DELTA), a = phi.sub(AZ);
    const nx = cos(psi), nz = sin(psi), sx = cos(a).mul(cE), sz = sin(a).mul(cE);
    const tau = float(Rw).sub(nx.mul(p.x).add(nz.mul(p.z))).div(nx.mul(sx).add(nz.mul(sz)).max(1e-3));
    const hx = p.x.add(sx.mul(tau)), hy = p.y.add(tau.mul(sE)), hz = p.z.add(sz.mul(tau));
    const lat = abs(hx.sub(nx.mul(Rw)).mul(nz.negate()).add(hz.sub(nz.mul(Rw)).mul(nx))), soft = tau.mul(0.0046).add(0.03 + widen), sv = soft.add(widen * 0.6);
    const across = float(1).sub(smoothstep(float(SLIT.w / 2 + widen * 0.4).sub(soft), float(SLIT.w / 2 + widen * 0.4).add(soft), lat));
    const up = smoothstep(float(SLIT.y0).sub(sv), float(SLIT.y0).add(sv), hy).mul(float(1).sub(smoothstep(float(SLIT.y1).sub(sv), float(SLIT.y1).add(sv), hy)));
    return across.mul(up).mul(stepN(0, tau));
  };
  // does bay j's car stand between p and its sun? (a short upright cylinder at the car: 1.7 m round, 1.25 m high)
  const carShadow = (p, j) => {
    const phi = bayPhi(j), a = phi.sub(AZ), sx = cos(a), sz = sin(a), cx = cos(phi).mul(rr), cz = sin(phi).mul(rr);
    const dx = cx.sub(p.x), dz = cz.sub(p.z), along = dx.mul(sx).add(dz.mul(sz)), perp = abs(dx.mul(sz).sub(dz.mul(sx))), y = p.y.add(along.mul(tE));
    return smoothstep(0, 0.4, along).mul(float(1).sub(smoothstep(1.45, 1.85, perp))).mul(float(1).sub(smoothstep(1.05, 1.35, y)));
  };
  const sunAt = (p, j) => slitMask(p, j).mul(float(1).sub(carShadow(p, j)));
  const sunNear = (p) => { const j = nearestBay(atan(p.z, p.x), 0); return sunAt(p, j).add(sunAt(p, j.add(1))).add(sunAt(p, j.sub(1))).min(1); };
  // the bounce: the floor round a blade warmed, softly (no car shadow: the light comes off the lit floor, not the sun)
  const bounceNear = (p) => { const j = nearestBay(atan(p.z, p.x), 0), w = BOUNCE.widen; return slitMask(p, j, w).add(slitMask(p, j.add(1), w)).add(slitMask(p, j.sub(1), w)).min(1); };
  const inPool = (p) => { const r = length(vec2(p.x, p.z)); return smoothstep(rIn, rIn + 0.05, r).mul(float(1).sub(smoothstep(rOut - 0.05, rOut, r))); };
  // the pool's light: bright wavy lines that move (three crossed sine fields, sharpened)
  const caustic = (x, z) => {
    const T = time, q = vec2(x, z).mul(1.6);
    const v = sin(q.x.add(sin(q.y.mul(1.7).add(T.mul(0.9))))).add(sin(q.y.mul(1.3).add(sin(q.x.mul(1.1).sub(T.mul(0.7)))))).add(sin(q.x.add(q.y).mul(0.9).add(T.mul(0.5))));
    return pow(clamp(float(1).sub(abs(v).mul(0.55)), 0, 1), 5).mul(1.8).add(0.12);
  };
  const SUNC = vec3(...SUN);

  // ---- the environment: the procedural room first; each bay's own capture of the room replaces it at that bay (captureEnv, below) ----
  const pmrem = new THREE.PMREMGenerator(renderer), sky = roomSky(N);
  const env = (await pmrem.fromEquirectangularAsync(sky)).texture, envNode = pmremTexture(env), envs = [];
  scene.environmentNode = envNode; scene.backgroundNode = vec3(0.004, 0.004, 0.005); scene.environmentIntensity = 0.55; scene.backgroundIntensity = 1;
  // the haze: a faint height fog, thickest on the floor far off, none above HAZE.height (the beams carry the shafts themselves)
  scene.fogNode = fog(vec3(...HAZE.color), exponentialHeightFogFactor(float(HAZE.density), float(HAZE.height)));

  // ---- the bay's floor pool (og's bake: the lit slot's fixtures on the floor, x power), on the floor, the pads and the decks ----
  const poolNode = texture(t.pool), rigInv = uniform(new THREE.Matrix4()), power = uniform(1);
  const tile = (node, x, z) => node.sample(vec2(x.add(16).div(32), z.negate().add(16).div(32))).rgb.mul(4);
  const pl = rigInv.mul(vec4(positionWorld, 1)), poolMask = float(1).sub(smoothstep(13.5, 16, max(abs(pl.x), abs(pl.z))));
  const Efix = tile(poolNode, pl.x, pl.z).mul(poolMask).mul(power);
  const floorLight = (p) => Efix.add(AMB).add(SUNC.mul(sunNear(p).mul(SUN_FLOOR).add(bounceNear(p).mul(BOUNCE.floor))));

  // ---- the room: the floor (inside and outside the pool), the wall, the roof ----
  const conc = concrete(), concNode = texture(conc);
  const albedo = (u, v) => concNode.sample(vec2(u, v)).rgb;
  const floorMat = new THREE.MeshBasicNodeMaterial();
  floorMat.colorNode = albedo(positionWorld.x.div(3.6), positionWorld.z.div(3.6)).mul(0.8).mul(floorLight(positionWorld));
  scene.add(new THREE.Mesh(new THREE.CircleGeometry(rIn, 96).rotateX(-Math.PI / 2), floorMat));
  scene.add(new THREE.Mesh(new THREE.RingGeometry(rOut, Rw, 192, 1).rotateX(-Math.PI / 2), floorMat));
  // the wall: the slits (each bay's, its own opening), the pool's light (traced back down the sun's mirror image), the room's dark
  const wallMat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
  { const p = positionWorld, ang = atan(p.z, p.x), jS = nearestBay(ang, DELTA), psi = bayPhi(jS).add(DELTA);
    let d = ang.sub(psi); d = d.sub(round(d.div(2 * Math.PI)).mul(2 * Math.PI));
    const lat = abs(d.mul(Rw)), opening = float(1).sub(smoothstep(SLIT.w / 2 - 0.02, SLIT.w / 2 + 0.02, lat)).mul(smoothstep(SLIT.y0 - 0.02, SLIT.y0 + 0.02, p.y)).mul(float(1).sub(smoothstep(SLIT.y1 - 0.02, SLIT.y1 + 0.02, p.y)));
    const jC = nearestBay(ang, THETA0), back = p.y.div(sE);
    let rip = float(0);
    for (const o of [-1, 0, 1]) {
      const j = jC.add(o), a = bayPhi(j).sub(AZ), gx = p.x.add(cos(a).mul(cE).mul(back)), gz = p.z.add(sin(a).mul(cE).mul(back)), g = vec3(gx, 0.02, gz);
      rip = rip.add(sunAt(g, j).mul(inPool(g)).mul(caustic(gx, gz)));
    }
    const u = ang.mul(Rw / 3.6), v = p.y.div(3.6);
    wallMat.colorNode = albedo(u, v).mul(float(AMB).add(rip.mul(CAUSTIC).mul(SUNC)).add(Efix.mul(0.15))).add(SUNC.mul(opening.mul(SLIT_GLOW)));
  }
  scene.add(new THREE.Mesh(new THREE.CylinderGeometry(Rw, Rw, ROOF, 256, 1, true).translate(0, ROOF / 2, 0), wallMat));
  const roofMat = new THREE.MeshBasicNodeMaterial();
  roofMat.colorNode = albedo(positionWorld.x.div(3.6), positionWorld.z.div(3.6)).mul(AMB * 0.6);
  scene.add(new THREE.Mesh(new THREE.CircleGeometry(Rw, 192).rotateX(Math.PI / 2).translate(0, ROOF, 0), roofMat));

  // ---- the pool: black, rippled; the light set and SSR reach it (clearcoat: the core's refl attachment) ----
  const waterMat = new THREE.MeshPhysicalNodeMaterial({ color: 0x020303, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03 });
  { const p = positionWorld, T = time;
    const gx = cos(p.x.mul(1.9).add(p.z.mul(0.7)).add(T.mul(1.3))).mul(0.6).add(cos(p.x.mul(-0.8).add(p.z.mul(2.3)).add(T.mul(1.7))).mul(0.4)).mul(0.03);
    const gz = cos(p.x.mul(0.5).add(p.z.mul(2.1)).sub(T.mul(1.1))).mul(0.6).add(cos(p.x.mul(2.6).sub(p.z.mul(0.9)).add(T.mul(1.5))).mul(0.4)).mul(0.03);
    waterMat.normalNode = transformNormalToView(normalize(vec3(gx.negate(), 1, gz.negate())));
    waterMat.emissiveNode = SUNC.mul(sunNear(p)).mul(0.04);   // the blade on the black water: a faint warm sheen (its light goes to the wall)
  }
  const water = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 256, 4).rotateX(-Math.PI / 2), waterMat); water.position.y = 0.004; scene.add(water);

  // ---- the lotus (his 19:26: the Louvre's greenery read "way too cartoonish"; it must read as REAL): pads in clumps, each a cupped, notched blade
  // with a waved rim and its veins, of varied size and tone (dark, glaucous, a few yellowing), some standing above the water on stems as a lotus's
  // leaves do, which the sun shows through; flowers of three whorls of petals on stems. Made in code: no texture, no model ----
  { const r = rng(1362), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
    const gauss = () => { let u = 0; for (let i = 0; i < 4; i++) u += r(); return (u - 2) / 0.58; };
    const deckXZ = Array.from({ length: N }, (_, i) => { const f = frameAt(slotPhi(i, N), N); return [f.x, f.z]; });
    const clear = (x, z, m) => deckXZ.every(([dx, dz]) => Math.hypot(x - dx, z - dz) > R + 1.6 + m) && Math.hypot(x, z) > rIn + m * 0.7 && Math.hypot(x, z) < rOut - m * 0.7;
    // a leaf: rings x segments round the circle less its notch; it cups (the rim lifts) and its rim waves; uv = (radius, angle / 2 pi)
    const leafGeo = (cup, wave, lobes, nr, ns) => { const pos = [0, 0, 0], uvs = [0, 0.5], idx = [], gap = 0.11, at = (i, j) => 1 + (i - 1) * (ns + 1) + j;
      for (let i = 1; i <= nr; i++) { const rr = i / nr; for (let j = 0; j <= ns; j++) { const th = gap + (2 * Math.PI - 2 * gap) * j / ns;
        pos.push(rr * Math.cos(th), cup * rr * rr + wave * rr ** 3 * Math.sin(lobes * th + 1.7), rr * Math.sin(th)); uvs.push(rr, th / (2 * Math.PI)); } }
      for (let j = 0; j < ns; j++) idx.push(0, at(1, j + 1), at(1, j));
      for (let i = 1; i < nr; i++) for (let j = 0; j < ns; j++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j), d = at(i + 1, j + 1); idx.push(a, b, d, a, d, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    // the leaf's colour: a dark, unsaturated green, lighter at the navel and along its veins, darker to the rim; a waxy blue-grey sheen at grazing
    // angles (a lotus leaf is glaucous); the room's light where it lies; and where a blade of sun falls on it, the sun through it, warm yellow-green
    const leafMat = (aerial) => { const m = new THREE.MeshBasicNodeMaterial({ side: aerial ? THREE.DoubleSide : THREE.FrontSide }), u = uv();
      const vein = pow(abs(cos(u.y.mul(2 * Math.PI * 11))), float(60)).mul(smoothstep(0.12, 0.4, u.x)).mul(0.22);
      const body = mix(vec3(0.040, 0.066, 0.046), vec3(0.024, 0.042, 0.034), smoothstep(0.3, 1.0, u.x)).mul(vein.add(1)).mul(mix(float(1.3), float(1), smoothstep(0, 0.16, u.x)));
      const fr = pow(float(1).sub(abs(dot(normalize(cameraPosition.sub(positionWorld)), normalWorld))), float(3)), lit = floorLight(positionWorld);
      const through = SUNC.mul(sunNear(positionWorld)).mul(vec3(0.32, 0.44, 0.16)).mul(aerial ? 0.12 : 0.05);
      m.colorNode = body.mul(lit).mul(1.6).add(vec3(0.040, 0.056, 0.060).mul(fr).mul(lit.add(0.2))).add(through); return m; };
    const clumps = [];
    for (let k = 0; clumps.length < LOTUS.clumps && k < 6000; k++) { const ang = r() * 2 * Math.PI, rad = rIn + 0.6 + r() * (rOut - rIn - 1.2), x = rad * Math.cos(ang), z = rad * Math.sin(ang);
      if (clear(x, z, 0.8)) clumps.push([x, z, 0.30 + r() * 0.35]); }
    const flat = [], high = [];
    for (const [cx, cz, big] of clumps) { const n = 4 + Math.floor(r() * 11);
      for (let q = 0; q < n && flat.length + high.length < LOTUS.pads; q++) { const d = Math.abs(gauss()) * 0.8 * big, a = r() * 2 * Math.PI, x = cx + d * Math.cos(a), z = cz + d * Math.sin(a);
        const s = Math.max(0.09, big * Math.max(0.25, 0.8 - 0.3 * d / big) * (0.5 + r() * 0.6)); if (!clear(x, z, s)) continue;
        (r() < LOTUS.aerial ? high : flat).push([x, z, s, r() * 2 * Math.PI, r(), r()]); } }
    const tone = (v, h) => (v < 0.10 ? C.setRGB(1.25, 1.12, 0.78) : C.setRGB((0.72 + 0.5 * h) * (0.96 + 0.08 * v), 0.72 + 0.5 * h, (0.72 + 0.5 * h) * (0.86 + 0.28 * v)));   // a few yellowing; the rest from grey-green to blue-green
    const VARIANTS = [[0.035, 0.010, 5], [0.055, 0.020, 7], [0.020, 0.006, 4]];
    VARIANTS.forEach(([cup, wave, lobes], vi) => { const mine = flat.filter((_, k) => k % VARIANTS.length === vi); if (!mine.length) return;
      const im = new THREE.InstancedMesh(leafGeo(cup, wave, lobes, 5, 30), leafMat(false), mine.length);
      mine.forEach(([x, z, s, a, v, h], k) => { E.set((r() - 0.5) * 0.05, a, (r() - 0.5) * 0.05); im.setMatrixAt(k, M.compose(P.set(x, 0.010 + (k % 9) * 0.0012, z), Q.setFromEuler(E), S.set(s, s, s))); im.setColorAt(k, tone(v, h)); });
      scene.add(im); });
    // the leaves that stand: a deeper funnel, tilted, on a stem 0.25 to 1 m up
    if (high.length) { const im = new THREE.InstancedMesh(leafGeo(0.30, 0.035, 6, 7, 36), leafMat(true), high.length), stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.010, 0.015, 1, 5, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicNodeMaterial(), high.length);
      stems.material.colorNode = vec3(0.040, 0.046, 0.024).mul(floorLight(positionWorld)).mul(2.0);
      high.forEach(([x, z, s, a, v, h], k) => { const y = 0.25 + h * 0.75, tilt = 0.15 + v * 0.5, sc = s * 1.15;
        E.set(tilt * Math.cos(a), a, tilt * Math.sin(a)); im.setMatrixAt(k, M.compose(P.set(x, y, z), Q.setFromEuler(E), S.set(sc, sc, sc))); im.setColorAt(k, tone(v, h));
        stems.setMatrixAt(k, M.compose(P.set(x, 0, z), Q.identity(), S.set(1, y, 1))); });
      scene.add(im, stems); }
    // a flower: three whorls of cupped petals round a seed head, pale at the base and blushing to the tip; the sun shows through its petals too
    const petal = (len, wid, tilt, phi) => { const g = new THREE.PlaneGeometry(1, 1, 4, 6).translate(0, 0.5, 0), p = g.attributes.position, uvA = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { const l = p.getY(i), w = p.getX(i) * 2, half = Math.sin(Math.PI * Math.min(1, l * 1.05)) ** 0.7 * (1 - 0.25 * l) * wid;
        p.setXYZ(i, w * half, l * len, -0.35 * wid * w * w - 0.12 * len * l * l); uvA.setXY(i, l, w * 0.5 + 0.5); }   // its edges and tip curl in, towards the flower's axis
      g.computeVertexNormals(); return g.applyMatrix4(new THREE.Matrix4().makeRotationY(phi).multiply(new THREE.Matrix4().makeRotationX(tilt))); };
    const parts = []; [[6, 0.14, 0.055, 0.25], [8, 0.17, 0.065, 0.55], [9, 0.18, 0.070, 0.95]].forEach(([n, len, wid, tilt], w) => { for (let q = 0; q < n; q++) parts.push(petal(len, wid, tilt, (q + 0.5 * w) * 2 * Math.PI / n)); });
    const head = mergeGeometries(parts), pod = new THREE.CylinderGeometry(0.035, 0.022, 0.04, 10).translate(0, 0.03, 0);
    const fl = new THREE.InstancedMesh(head, new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), LOTUS.flowers), pods = new THREE.InstancedMesh(pod, new THREE.MeshBasicNodeMaterial(), LOTUS.flowers);
    const fstems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.008, 0.011, 1, 5, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicNodeMaterial(), LOTUS.flowers);
    const homes = flat.concat(high); let made = 0;
    for (let k = 0; made < LOTUS.flowers && k < homes.length * 3; k++) { const [x, z, s] = homes[(k * 17) % homes.length], fx = x + (r() - 0.5) * s, fz = z + (r() - 0.5) * s, y = 0.35 + r() * 0.5, sc = 0.8 + r() * 0.5;
      if (!clear(fx, fz, 0.2)) continue; E.set((r() - 0.5) * 0.25, r() * 6.28, (r() - 0.5) * 0.25);
      fl.setMatrixAt(made, M.compose(P.set(fx, y, fz), Q.setFromEuler(E), S.setScalar(sc))); pods.setMatrixAt(made, M); fstems.setMatrixAt(made, M.compose(P.set(fx, 0, fz), Q.identity(), S.set(1, y, 1))); made++; }
    fl.count = pods.count = fstems.count = made;
    { const u = uv(), base = mix(vec3(0.78, 0.74, 0.62), vec3(0.86, 0.46, 0.56), pow(u.x, float(1.6))), lit = floorLight(positionWorld);
      fl.material.colorNode = base.mul(lit).mul(0.9).add(SUNC.mul(sunNear(positionWorld)).mul(base).mul(0.22)).add(vec3(0.010, 0.007, 0.007)); }
    pods.material.colorNode = vec3(0.55, 0.50, 0.16).mul(floorLight(positionWorld)).mul(0.9);
    fstems.material.colorNode = vec3(0.040, 0.046, 0.024).mul(floorLight(positionWorld)).mul(2.0);
    scene.add(fl, pods, fstems);
  }

  // ---- the beams: one sheet per slit, the slit swept along its sun to the floor ----
  { const pos = [], uvs = [], nrm = [];
    for (let j = 0; j < N; j++) {
      const phi = slotPhi(j, N), psi = phi + DELTA, a = phi - AZ, d = [-Math.cos(a) * cE, -sE, -Math.sin(a) * cE], wx = Rw * Math.cos(psi) - 0.05 * Math.cos(psi), wz = Rw * Math.sin(psi) - 0.05 * Math.sin(psi);
      const at = (y, toFloor) => { const k = toFloor ? y / sE : 0; return [wx + d[0] * k, y + d[1] * k, wz + d[2] * k]; };
      const A = at(SLIT.y0, false), B = at(SLIT.y1, false), C = at(SLIT.y1, true), D = at(SLIT.y0, true);
      const n = [-d[2], 0, d[0]], nl = Math.hypot(n[0], n[2]);
      for (const [q, u, v] of [[A, 0, 0], [B, 1, 0], [C, 1, 1], [A, 0, 0], [C, 1, 1], [D, 0, 1]]) { pos.push(...q); uvs.push(u, v); nrm.push(n[0] / nl, 0, n[2] / nl); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });   // the haze would add its colour over the whole sheet
    const p = positionWorld, view = normalize(cameraPosition.sub(p)), path = float(1).div(max(abs(dot(normalWorld, view)), 1 / BEAM_MAX));
    const ends = smoothstep(0, 0.1, uv().x).mul(float(1).sub(smoothstep(0.9, 1, uv().x))).mul(float(1).sub(uv().y.mul(0.55))).mul(smoothstep(0, 0.04, uv().y));
    const lens_ = smoothstep(1.5, 5, length(cameraPosition.sub(p))), dust = sin(p.x.mul(0.7).add(p.y.mul(1.3)).add(time.mul(0.15))).mul(sin(p.z.mul(0.9).sub(time.mul(0.11)))).mul(0.18).add(0.88);
    const j = nearestBay(atan(p.z, p.x), 0), shade = float(1).sub(max(carShadow(p, j), max(carShadow(p, j.add(1)), carShadow(p, j.sub(1)))));
    m.colorNode = SUNC.mul(path.mul(BEAM).mul(ends).mul(lens_).mul(dust).mul(shade));
    const beams = new THREE.Mesh(g, m); beams.renderOrder = 20; beams.frustumCulled = false; scene.add(beams);
  }

  // ---- the ring (og's, as it builds it): the fixtures, the decks on the pool, the rims ----
  const housing = new THREE.MeshPhysicalMaterial({ color: 0x0c0d10, roughness: 0.45, metalness: 0.6 });
  const dark = new THREE.MeshPhysicalMaterial({ color: 0x16181d, roughness: 0.5, metalness: 0, side: THREE.DoubleSide });
  const slotMats = () => { const e = (col) => new THREE.MeshStandardMaterial({ color: 0x16181d, emissive: col.clone(), emissiveIntensity: 0, roughness: 0.5, side: THREE.DoubleSide });
    return { bar: e(new THREE.Color(BAR_HEX)), blade: e(t.accent), ring: e(t.accent), rim: e(t.rimAccent) }; };
  const deckAlbedo = uniform(t.deck.clone());
  const deckFor = (half) => {
    const q = abs(vec2(positionLocal.x, positionLocal.z)).sub(half).add(0.4), d = length(max(q, vec2(0, 0))).sub(0.4);
    const ao = mix(float(0.3), float(1), smoothstep(-0.25, 0.7, d));
    const m = new THREE.MeshPhysicalNodeMaterial({ color: 0x000000, roughness: 0.32, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.1 });
    const up = stepN(0.5, normalWorld.y);
    m.colorNode = deckAlbedo.mul(float(1).sub(up)); m.emissiveNode = deckAlbedo.mul(Efix.add(AMB)).mul(up).mul(0.8).mul(mix(float(1), ao, up));
    m.mrtNode = mrt({ refl: vec2(materialClearcoat.mul(float(0.04).add(float(0.96).mul(pow(float(1).sub(abs(dot(normalView, positionViewDirection))), 5)))), mix(float(1), ao, up)) });
    return m;
  };
  const deckGeo = new THREE.CylinderGeometry(R, R + 0.05, H, 160), rimGeo = new THREE.TorusGeometry(R + 0.03, 0.022, 12, 240).rotateX(Math.PI / 2);
  for (let i = 0; i < N; i++) {
    const rec = slot(i, frameAt(slotPhi(i, N), N)), { sg, turn, half } = rec;
    const sl = buildSlot(THREE, { housing, dark }); sg.add(sl.group);
    const deck = new THREE.Mesh(deckGeo, deckFor(half)); deck.position.y = H / 2; turn.add(deck);
    const mats = slotMats(), rim = new THREE.Mesh(rimGeo, mats.rim); rim.position.y = H; sg.add(rim);
    for (const b of sl.emitters.bars) b.material = mats.bar; for (const b of sl.emitters.blades) b.material = mats.blade; sl.emitters.ring.material = mats.ring;
    rec.deck = deck; rec.reach = [deck]; rec.mats = mats;
  }
  { const geos = [], rm = []; scene.updateMatrixWorld(true);
    scene.traverse((o) => { if (o.isMesh && o.material === housing) { geos.push(o.geometry.clone().applyMatrix4(o.matrixWorld)); rm.push(o); } });
    for (const o of rm) o.removeFromParent();
    if (geos.length) scene.add(new THREE.Mesh(mergeGeometries(geos, false), housing));
  }
  const setGlow = () => { for (const sl of slots) for (const k of ['bar', 'blade', 'ring', 'rim']) sl.mats[k].emissiveIntensity = RADIANCE[k] * STANDBY_GLOW; };
  setGlow();

  // ---- the one light set at the lit slot (og's), and the sun on its car: a spot far down the slit's sun, its colour the blade's mask ----
  const decks = new Set(slots.map((sl) => sl.deck));
  scene.traverse((o) => { if (o.isMesh && !decks.has(o) && o !== water) { o.material.lightsNode = NO_LIGHTS; o.material.needsUpdate = true; } });
  for (const d of decks) meshReach(d, false);
  const rig = new THREE.Group(), accentLights = [], rigLights = [];
  { const tmp = buildSlot(THREE, { housing, dark });
    for (const a of tmp.areas) { if (!LIT_KINDS.includes(a.kind)) continue; const col = a.kind === 'bar' ? new THREE.Color(BAR_HEX) : t.accent.clone(), l = new THREE.RectAreaLight(col, a.I, a.w, a.h);
      l.position.set(...a.pos); l.lookAt(...a.look); if (a.nudge) l.translateZ(a.nudge); l.userData.kind = a.kind; rig.add(l); rigLights.push([l, a.I]); if (a.kind !== 'bar') accentLights.push(l); } }
  scene.add(rig);
  const uLitJ = uniform(0), sun = new THREE.SpotLight(new THREE.Color(...SUN), SUN_CAR, 0, 0.16, 0, 0);
  sun.colorNode = Fn(() => sunAt(positionWorld, uLitJ));   // a TSL Fn, as r187 asks it for a cache key; three's SpotLightNode: the light's colour x this, so only the blade's stripe is lit
  sun.userData.kind = 'sun'; scene.add(sun); scene.add(sun.target);
  const aimSun = (i) => { const phi = slotPhi(i, N), a = phi - AZ, cx = rr * Math.cos(phi), cz = rr * Math.sin(phi);
    sun.position.set(cx + Math.cos(a) * cE * 70, 0.8 + sE * 70, cz + Math.sin(a) * cE * 70); sun.target.position.set(cx, 0.8, cz); sun.target.updateMatrixWorld(true); sun.updateMatrixWorld(true); uLitJ.value = i;
    // the bounce card: on the floor at the deck's sunward edge, where the blade lies, facing up, warm
    card.position.set(cx + Math.cos(a) * (R + 0.8), 0.03, cz + Math.sin(a) * (R + 0.8)); card.lookAt(card.position.x, 1, card.position.z); card.updateMatrixWorld(true); };
  const card = new THREE.RectAreaLight(new THREE.Color(...SUN), BOUNCE.car, 1.4, 1.4); card.userData.kind = 'bounce'; scene.add(card);
  // the paint reflects the room: a cube captured inside it at bay i (the cars and decks hidden, as reflection.js captureEnv), made once and kept
  const captureEnv = (i) => {
    if (envs[i]) return envs[i];
    const turns = slots.map((sl) => sl.turn.visible); for (const sl of slots) sl.turn.visible = false;
    const rt = new THREE.CubeRenderTarget(ENV_SIZE, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(0.1, 900, rt), phi = slotPhi(i, N);
    cc.position.set(rr * Math.cos(phi), 0.9, rr * Math.sin(phi));
    try { scene.add(cc); cc.update(renderer, scene); envs[i] = pmrem.fromCubemap(rt.texture).texture; }
    catch (e) { console.error(`the Slit Temple's room capture at bay ${i} failed, so its paint keeps the drawn room: ${e && e.message}`); envs[i] = env; }
    finally { scene.remove(cc); rt.dispose(); slots.forEach((sl, k) => { sl.turn.visible = turns[k]; }); }
    return envs[i];
  };
  let litSlot = -1;
  const setLit = (i) => {
    if (litSlot >= 0) { for (const k of ['bar', 'blade', 'ring', 'rim']) slots[litSlot].mats[k].emissiveIntensity = RADIANCE[k] * STANDBY_GLOW; slotReach(slots[litSlot], false); }
    litSlot = i; if (i < 0) return;
    slotReach(slots[i], true); aimSun(i); if (envs[i]) envNode.value = envs[i];
    const sl = slots[i]; rig.position.copy(sl.sg.position); rig.rotation.y = sl.sg.rotation.y; rig.updateMatrixWorld(true); rigInv.value.copy(sl.sg.matrixWorld).invert();
  };
  const setPower = (p) => { power.value = p; if (litSlot >= 0) for (const k of ['bar', 'blade', 'ring', 'rim']) slots[litSlot].mats[k].emissiveIntensity = RADIANCE[k] * Math.max(p, STANDBY_GLOW); for (const [l, I] of rigLights) l.intensity = I * p; };
  setLit(chosen()); setPower(1);
  const lightKinds = rig.children.map((l) => l.userData.kind).concat('sun', 'bounce');
  W.light = () => ({ kinds: lightKinds, lit: litSlot });

  // ---- the glide (og's, unchanged), and the stills' views ----
  let phi = slotPhi(chosen(), N), dolly = 0, fov = GLIDE.FOV_BASE, fovV = 0, seg = null, phiPrev = phi, phiVel = 0, lightPhase = 'on', lightT = 0, fadeFrom = 1, view = 'hub';
  const camR = Math.hypot(...toWorld(frameAt(0, N), CAM_LOCAL).filter((_, k) => k !== 1)) || 1;
  const placeCamera = () => {
    const f = frameAt(phi, N), p = toWorld(f, CAM_LOCAL), tg = toWorld(f, TARGET_LOCAL), d = new THREE.Vector3(p[0] - tg[0], p[1] - tg[1], p[2] - tg[2]).normalize();
    let want = fov;
    if (view === 'wide') {   // high by the wall beside the bay, looking across the pool to the far side: the room, the ring, unlit bays, the slits
      const a = phi + 0.42, b = phi + Math.PI - 0.35; camera.position.set((Rw - 1.5) * Math.cos(a), 8.5, (Rw - 1.5) * Math.sin(a)); camera.lookAt(rr * 0.55 * Math.cos(b), 1.2, rr * 0.55 * Math.sin(b)); want = 62;
    } else if (view === 'close') {   // in on the car, a little higher, so the paint shows the overhead bars as a line
      camera.position.set(tg[0] + (p[0] - tg[0]) * 0.52, tg[1] + (p[1] - tg[1]) * 0.52 + 0.75, tg[2] + (p[2] - tg[2]) * 0.52); camera.lookAt(tg[0], tg[1] + 0.1, tg[2]); want = 30;
    } else { camera.position.set(p[0] + d.x * dolly, p[1] + d.y * dolly, p[2] + d.z * dolly); camera.lookAt(...tg); }
    if (Math.abs(camera.fov - want) > 1e-4) { camera.fov = want; camera.updateProjectionMatrix(); }
  };
  W.slit = { view: (v) => { view = v; placeCamera(); }, rr, Rw, N };
  const shortest = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
  const ease = (w, k) => (w <= 0 ? 0 : w >= 1 ? 1 : Math.pow(w, k) / (Math.pow(w, k) + Math.pow(1 - w, k)));
  const sin2 = (x) => Math.pow(Math.sin(x), 2);
  const go = (i) => {
    const target = phi + shortest(phi, slotPhi(i, N)), nSlots = Math.max(1, Math.round(Math.abs(target - phi) / step));
    const T = Math.min(GLIDE.T_MAX, GLIDE.T1 + GLIDE.T_PER_SLOT * (nSlots - 1)), moving = !!seg;
    seg = { phi0: phi, phi1: target, v0: moving ? phiVel : 0, T, t: 0, antic: moving ? 0 : GLIDE.ANTIC, dolly0: dolly };
    if (lightPhase === 'on' || lightPhase === 'up') { lightPhase = 'down'; lightT = 0; fadeFrom = power.value; }
  };
  const cut = (i) => { phi = slotPhi(i, N); seg = null; dolly = 0; setLit(i); setPower(1); lightPhase = 'on'; };
  const tick = (dt) => {
    if (seg) {
      seg.t += dt; const u = Math.min(1, seg.t / seg.T), A = seg.antic, D = seg.phi1 - seg.phi0, w = A > 0 ? Math.max(0, (u - A) / (1 - A)) : u;
      const swing = A > 0 ? -GLIDE.ANTIC_SWING * D * sin2(Math.PI * Math.min(1, u / (2 * A))) : 0;
      phi = seg.phi0 + D * ease(w, GLIDE.EASE) + swing + seg.v0 * seg.T * (u - 2 * u * u + u * u * u);
      const pk = Math.max(A, 0.05), back = 0.6;
      dolly = A > 0 ? GLIDE.ANTIC_BACK * (u < pk ? sin2((Math.PI / 2) * (u / pk)) : 1 - sin2((Math.PI / 2) * Math.min(1, (u - pk) / (back - pk)))) : seg.dolly0 * (1 - Math.min(1, u / 0.3));
      if (u >= GLIDE.LIGHT_AT && lightPhase !== 'up' && lightPhase !== 'on') { setLit(chosen()); setPower(0); lightPhase = 'up'; lightT = 0; }
      if (u >= 1) { phi = seg.phi1; dolly = 0; seg = null; }
    }
    phiVel = dt > 0 ? (phi - phiPrev) / dt : 0; phiPrev = phi;
    const target = GLIDE.FOV_BASE + (GLIDE.FOV_PEAK - GLIDE.FOV_BASE) * Math.min(1, (Math.abs(phiVel) * camR) / GLIDE.SPEED_REF);
    const w0 = 2 * Math.PI * GLIDE.FOV_HZ, n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
    for (let k = 0; k < n; k++) { fovV += (w0 * w0 * (target - fov) - 2 * GLIDE.FOV_DAMP * w0 * fovV) * h; fov += fovV * h; }
    if (lightPhase === 'down') { lightT += dt; const p = 1 - Math.min(1, lightT / GLIDE.LIGHT_OFF); setPower(fadeFrom * p * p * (3 - 2 * p)); if (p <= 0) { setLit(-1); lightPhase = 'off'; lightT = 0; } }
    else if (lightPhase === 'up') { lightT += dt; const p = Math.min(1, lightT / GLIDE.LIGHT_ON); setPower(p * p * (3 - 2 * p)); if (p >= 1) lightPhase = 'on'; }
  };

  // ---- the post: og's SSR over the core's scene pass ----
  let ssrPass = null;
  const post = (scenePass) => {
    const col = scenePass.getTextureNode('output'), nrm = scenePass.getTextureNode('normal'), dep = scenePass.getTextureNode('depth'), mr = scenePass.getTextureNode('metalrough');
    const reflT = scenePass.getTextureNode('refl'), sceneNormal = sample((u) => unpackRGBToNormal(nrm.sample(u)));
    const ssrWhere = max(mr.r, float(1 / 1024)).mul(stepN(0.5 / 255, reflT.r));
    ssrPass = ssr(col, dep, sceneNormal, { metalnessNode: ssrWhere, roughnessNode: mr.g, camera, reflectNonMetals: false });
    W.ssr = { pass: ssrPass, scene: scenePass };
    return vec4(mix(col.rgb.mul(reflT.g), ssrPass.rgb, clamp(ssrPass.a.mul(reflT.r).mul(1.2), 0, 1)), col.a);
  };
  const resize = (f) => { ssrPass.resolutionScale = f.ssr; };

  // ---- the look: the accents and the bay's floor pool swapped (the room does not change) ----
  const setLook = async (k) => {
    const th = await loadLook(k); if (k !== lookOf()) return; look = k; t = th;
    poolNode.value = th.pool; deckAlbedo.value.copy(th.deck);
    for (const sl of slots) { sl.mats.blade.emissive.copy(th.accent); sl.mats.ring.emissive.copy(th.accent); sl.mats.rim.emissive.copy(th.rimAccent); }
    for (const l of accentLights) l.color.copy(th.accent);
  };
  const lookWatch = new MutationObserver(() => { setLook(lookOf()).catch((e) => console.error(`the world's look did not change: ${e && e.message}`)); });
  lookWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); cleanup(() => { lookWatch.disconnect(); pmrem.dispose(); });
  const warm = async () => {
    for (const k of Object.keys(looks)) {
      if (disposed()) return;
      try { const th = await loadLook(k); renderer.initTexture(th.pool); } catch (e) { console.error(`the world's look ${k} was not made ready: ${e && e.message}`); }
      await new Promise((r) => setTimeout(r, 0));
    }
    for (let i = 0; i < N; i++) { if (disposed()) return; captureEnv(i); if (i === litSlot) envNode.value = envs[i]; await new Promise((r) => setTimeout(r, 0)); }   // every bay's room, so no glide captures one
  };

  // the chosen bay's room before the first frame, its pipelines made first (a rehearsal's capture is drawn without them, so it is made again), as reflection.js
  { const i = chosen(); await renderer.rehearseAsync(() => captureEnv(i)); if (envs[i] !== env) envs[i].dispose(); envs[i] = null; envNode.value = captureEnv(i); }
  return { standHeight: H, lit: () => litSlot, go, cut, gliding: () => !!seg, moving: () => !!seg || lightPhase !== 'on', tick, place: placeCamera, post, resize, setLook, warm };
}
