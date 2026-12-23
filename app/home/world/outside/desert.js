// app/home/world/outside/desert.js: THE HIGH DESERT, the world round the hub. Every prop is sized from the ruler (sizes.js, in car lengths) and stands
// where scatter.js puts it; this file draws them. three.js WebGPU, one group added to the scene, node materials that do their own light (the sun as a
// Lambert term, the sky as an ambient), as the car park room's outside materials do.
//
//   buildDesert({ scene, toSun, seed, keep, sky })
//     scene    the world's scene: the group is added to it, and (with sky, the default) its backgroundNode becomes this sky and its far ranges
//     toSun    a THREE.Vector3 toward the sun (unit); its height sets the light (sky.js skyAt: night, dusk and noon blended)
//     seed     the scatter's seed (51); keep: m clear round the hub (90)
//     land     the baked land's ArrayBuffer (land.bin); without it the file beside this one is fetched
//     world    the hub's own record of its world (world.js W: inPass, drawnWhole, camera); without it the page's <t180-world> is asked
//     areas    false leaves the nine areas (areas/index.js) out
//     hubSun   hubSun(P, N): the share of the sun the hub's own building lets through at a point (a node). Given, the ground near the hub takes the building's true
//              shadow from it; left out, a plain round one stands in
//   returns { group, info, setSun(toSun, moon), dispose, sunAt(P), areas, takesHubSun }      sunAt: the share of the sun the rock lets through at a point (a node); areas: the loader
//     setSun   moves the sun: the sky, the fog and the light follow, and every mirror is re-aimed (call it when the room's clock moves its sun)
//
// What is in it, near to far: THE LAND (land.js: level where the hub stands, then gentle ground with dry washes, free-standing buttes, and from 1.5 km the
// canyon's walls in ledges, with gaps to wide floors behind; one surface, one material: sand where it lies flat, banded rock where it is steep, and the
// track from the gate to the gap), creosote, boulders and Joshua trees in groves, fallen rock at the walls' feet; the power plant (a tower with a glowing receiver, its heliostat field in rings, each mirror aimed half way between the sun
// and the receiver, stowed face up when the sun is down, and the plant's fence); the far ranges and the sky painted past them.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import * as S from './sizes.js';
import { scatter, rng, tilesOf } from './scatter.js';
import { makeShade, drawTiles, drawRoads, roadLift, drawLake, drawRoom, mouthsOf } from './landdraw.js';
import { ROADS, SUBSTATION } from '../areas/links.js';
import { AREAS, LAKE, toLocal, outside } from '../areas/plan.js';
import { loadAreas } from '../areas/index.js';
import { TODS, skyAt } from './sky.js';
import * as LAND from './land.js';
import { PLANT, plantAt } from './plant.js';
export { TODS, skyAt };
const { Fn, float, vec2, vec3, uniform, positionWorld, positionWorldDirection, cameraPosition, normalize, normalWorld, normalLocal, normalGeometry, positionGeometry, dot, abs, floor, length,
  smoothstep, mix, pow, sin, sign, texture, hash, mx_noise_float, atan, exp, max, select, attribute, step, reflect } = TSL;

// the sun's travel for a height, on the room's old bearing (in through the -z side and a little the -x): for stills at a set time
export function sunTravel(el) { const h = Math.hypot(0.41, 0.89), e = el * Math.PI / 180; return new THREE.Vector3(0.41 / h * Math.cos(e), -Math.sin(e), 0.89 / h * Math.cos(e)); }
export const SPRAY_R = 230;   // m from the hub: inside it a bush is drawn in sprays, outside it as a clump of a few faces
export const HAZE_H = 620, HAZE = 0.52;   // m: how fast the haze thins with height; and how much of the sky table's own there is (dry air: three kilometres still show)
export const HUB_NEAR = 170, HUB_FAR = 210;   // m
export const STOW_EL = 1;   // deg: under this sun height the mirrors lie face up

export { PLANT, plantAt };

const UP = new THREE.Vector3(0, 1, 0), ZF = new THREE.Vector3(0, 0, 1);
const elOf = (v) => Math.asin(Math.max(-1, Math.min(1, v.y))) * 180 / Math.PI;
// one random per CORNER, not per vertex: three.js polyhedra are non-indexed, so a corner shared by several faces is several vertices, and a
// jitter drawn per vertex tears the faces apart (gaps and spikes). The same position always gets the same draw.
function cornerJitter(R, lo, span) { const seen = new Map();
  return (x, y, z) => { const k = `${x.toFixed(5)},${y.toFixed(5)},${z.toFixed(5)}`; if (!seen.has(k)) seen.set(k, lo + R() * span); return seen.get(k); }; }

// a Joshua tree, unit height: a trunk, two to four branches leaning out and up, a spiky head on each. aKind: 0 bark, 1 leaves
function joshuaGeo(R) {
  const parts = [], M = new THREE.Matrix4(), Qb = new THREE.Quaternion(), tip = new THREE.Vector3();
  const tag = (g, k) => { const n = g.attributes.position.count; g.setAttribute('aKind', new THREE.Float32BufferAttribute(new Float32Array(n).fill(k), 1)); return g; };
  const trunkH = 0.42 + R() * 0.16;
  parts.push(tag(new THREE.CylinderGeometry(0.03, 0.05, trunkH, 6).translate(0, trunkH / 2, 0).toNonIndexed(), 0));
  const nB = 2 + Math.floor(R() * 3);
  for (let i = 0; i < nB; i++) {
    const a = i / nB * Math.PI * 2 + R() * 0.7, lean = 0.45 + R() * 0.45, len = 0.26 + R() * 0.24;
    Qb.setFromEuler(new THREE.Euler(0, a, lean, 'YXZ'));
    M.compose(new THREE.Vector3(0, trunkH * (0.82 + R() * 0.16), 0), Qb, new THREE.Vector3(1, 1, 1));
    parts.push(tag(new THREE.CylinderGeometry(0.02, 0.028, len, 5).translate(0, len / 2, 0).applyMatrix4(M).toNonIndexed(), 0));
    tip.set(0, len, 0).applyMatrix4(M);
    parts.push(tag(new THREE.IcosahedronGeometry(0.075, 0).scale(1, 1.35, 1).translate(tip.x, tip.y + 0.04, tip.z), 1));
  }
  const g = mergeGeometries(parts); if (!g) throw new Error('desert: a Joshua tree did not merge');
  g.computeBoundingBox(); const s = 1 / g.boundingBox.max.y; g.scale(s, s, s); g.computeVertexNormals();
  return g;
}
// the same bush as it is seen from beside it, unit size: thin sprays of leaf fanning out of one root, each a narrow diamond. A spray's normal is the dome's
// there, not its own, so the bush is lit as one round thing
function sprayGeo(R) {
  const pos = [], nor = [], d = new THREE.Vector3(), side = new THREE.Vector3(), q = new THREE.Vector3(), out = new THREE.Vector3();
  const tri = (...p) => { for (const v of p) { pos.push(v.x, Math.max(0, v.y), v.z); out.set(v.x, v.y * 0.7 + 0.12, v.z).normalize(); nor.push(out.x, out.y, out.z); } };
  // a creosote bush is a vase of thin bare stems from one root, leaning out and bending up, with small leaves in loose tufts over their outer half
  for (let i = 0, n = 21; i < n; i++) {
    const a = i * 2.399963 + R() * 0.7, lean = 0.12 + 0.55 * Math.sqrt((i + R()) / n), len = 0.72 + R() * 0.3, at = (t) => new THREE.Vector3(Math.cos(a) * lean * t * (1.25 - 0.25 * t) * 0.9, len * t * (0.78 + 0.22 * t), Math.sin(a) * lean * t * (1.25 - 0.25 * t) * 0.9);
    side.set(-Math.sin(a), 0, Math.cos(a)); const b = at(0), m = at(0.55), e = at(1), w = 0.009;
    tri(b.clone().addScaledVector(side, -w), b.clone().addScaledVector(side, w), m); tri(m.clone().addScaledVector(side, -w), m.clone().addScaledVector(side, w), e);
    for (let k = 0; k < 8; k++) { const t = 0.42 + 0.6 * (k + R()) / 8, c = at(t), s = 0.045 + R() * 0.035; c.x += (R() - 0.5) * 0.13; c.y += (R() - 0.5) * 0.09; c.z += (R() - 0.5) * 0.13;
      d.set(R() - 0.5, 0.35 + R() * 0.6, R() - 0.5).normalize(); q.set(R() - 0.5, (R() - 0.5) * 0.5, R() - 0.5).normalize(); tri(c.clone().addScaledVector(d, s), c.clone().addScaledVector(q, s * 0.75), c.clone().addScaledVector(q, -s * 0.75)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
// a creosote clump from far off, unit size: a loose tuft of large leaves that lets the ground through
function shrubGeo(R) {
  const pos = [], nor = [], n = 34, c = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const a = i * 2.399963, up = 0.16 + 0.84 * (i + 0.5) / n, h = Math.sqrt(1 - up * up) * 0.42 + 0.06, k = 0.7 + R() * 0.3; c.set(Math.cos(a) * h * k, up * k * 0.86, Math.sin(a) * h * k);
    u.set(R() - 0.5, R() * 0.6 + 0.2, R() - 0.5).normalize().multiplyScalar(0.17); v.set(-Math.sin(a), (R() - 0.5) * 0.6, Math.cos(a)).normalize().multiplyScalar(0.12);
    for (const [s, t] of [[1, 0], [-0.7, 1], [-0.7, -1]]) { q.copy(c).addScaledVector(u, s).addScaledVector(v, t); pos.push(q.x, Math.max(0, q.y), q.z); q.set(c.x, c.y * 0.6 + 0.2, c.z).normalize(); nor.push(q.x, q.y, q.z); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
// a boulder, unit size, sunk a little into the ground
function rockGeo(R) {
  const g = new THREE.DodecahedronGeometry(0.5, 0), p = g.attributes.position, J = cornerJitter(R, 0.85, 0.3);
  for (let i = 0; i < p.count; i++) { const k = J(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  g.translate(0, 0.32, 0); g.computeVertexNormals();
  return g;
}

export async function buildDesert({ scene, toSun: toSunV, seed = 51, keep = 90, sky: ownSky = true, land: landBuf = null, world = null, areas: wantAreas = true, hubSun = null } = {}) {
  if (!scene || !scene.isScene) throw new Error('desert: needs the scene');
  if (!toSunV || ![toSunV.x, toSunV.y, toSunV.z].every(Number.isFinite)) throw new Error('desert: needs toSun, a finite vector');
  const t0 = performance.now(), R = rng(seed + 7), group = new THREE.Group(); group.name = 'desert';
  const buf = landBuf || await fetch(new URL('./land.bin', import.meta.url)).then((r) => { if (!r.ok) throw new Error(`desert: land.bin answered ${r.status}`); return r.arrayBuffer(); });
  const mouths = mouthsOf(), land = LAND.parseLand(buf, mouths), plant = plantAt(), owned = [];
  // nothing wild grows on a road, on ground that was levelled for something, or in a mouth in the rock
  const roadPts = new Map(); for (const r of ROADS) for (const [x, z] of r.p) { const k = `${Math.round(x / 20)},${Math.round(z / 20)}`; roadPts.set(k, Math.max(roadPts.get(k) || 0, r.w / 2)); }
  const built = Object.values(AREAS).filter((p) => p.name !== 'solartower'), taken = (x, z) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (roadPts.has(`${Math.round(x / 20) + i},${Math.round(z / 20) + j}`)) { for (const r of ROADS) if (r.p.some(([a, b]) => Math.hypot(a - x, b - z) < r.w / 2 + 7)) return true; }
    for (const p of built) { if (Math.abs(x - p.x) > 1600 || Math.abs(z - p.z) > 1600) continue; const a = toLocal(p, x, z); if (p.pads.some((q) => outside(q, ...a) < 3) || (p.terraces && outside(p.footprint, ...a) < 4) || (p.rake && Math.abs(a[0]) < p.rake.w / 2 + 6 && a[1] > -20 && a[1] < 180) || (p.opening && Math.abs(a[0]) < p.opening.w / 2 + 10 && a[1] < 6 && a[1] > -p.opening.depth - 10)) return true; }
    return Math.hypot(x - SUBSTATION.x, z - SUBSTATION.z) < 90; };
  const list = scatter({ seed, keep, field: plant, land: { normalAt: land.normalAt, pathOff: LAND.pathOff, pathHalf: LAND.PATH.half, pathEnd: LAND.PATH.r1, taken } });
  const yAt = (x, z) => land.at(x, z);

  // THE LIGHT AS UNIFORMS: setSun writes them from skyAt, so the world follows the clock without a rebuild
  const col = () => uniform(new THREE.Color());
  const U = { toSun: uniform(new THREE.Vector3(0, 1, 0)), sunCol: col(), zen: col(), hor: col(), horSun: col(), glow: col(), oAmb: col(), cLit: col(), cShade: col(),
    disc: uniform(0), fogK: uniform(0), oSun: uniform(0), night: uniform(0), sunEl: uniform(0) };
  const C = (k) => vec3(U[k]), toSun = vec3(U.toSun), nK = smoothstep(0.6, 1, U.night);

  // THE SKY: zenith to horizon, warmer toward the sun, its glow and disc; a thin cloud dome; by night the stars and the Milky Way's band
  const horOf = (d) => { const sunSide = pow(dot(d, toSun).mul(0.5).add(0.5), float(4));
    return mix(C('hor'), C('horSun'), sunSide).add(vec3(0.05, 0.035, 0.03).mul(U.night).mul(exp(d.y.max(0).mul(-14)))); };
  const skyOf = Fn(([d]) => {
    const el = d.y, cs = dot(d, toSun).max(0);
    let c = mix(horOf(d), C('zen'), pow(smoothstep(0.0, 0.55, el), float(0.7)));
    c = c.add(C('glow').mul(pow(cs, float(9)).mul(0.55).add(pow(cs, float(90)).mul(1.4)))).add(C('glow').mul(smoothstep(0.99975, 0.9999, cs).mul(U.disc)));
    const q = vec2(d.x, d.z).div(el.max(0.0).add(0.09)).mul(0.55), n = mx_noise_float(vec3(q.mul(1.1), 1.7)).mul(0.55).add(mx_noise_float(vec3(q.mul(2.7), 4.1)).mul(0.3)).add(mx_noise_float(vec3(q.mul(6.3), 8.3)).mul(0.15));
    const cover = smoothstep(0.38, 0.62, n).mul(smoothstep(0.01, 0.12, el)).mul(0.85), edge = smoothstep(0.5, 0.2, n).mul(pow(cs, float(3)));
    const clDay = mix(C('cShade'), C('cLit'), cs.mul(0.6).add(0.4)).add(C('glow').mul(edge).mul(0.8)), clNight = vec3(0.05, 0.035, 0.03).mul(0.9).add(0.004);
    c = mix(c, mix(clDay, clNight, nK), cover);
    const clear = float(1).sub(cover).mul(nK);
    const g = floor(d.mul(820).add(2000)), h1 = hash(g.x.add(hash(g.y.add(hash(g.z).mul(977))).mul(1213))), tw = hash(g.x.mul(3).add(g.z).add(91));
    c = c.add(vec3(0.9, 0.92, 1.0).mul(step(0.9972, h1).mul(pow(tw, float(3)).mul(1.5).add(0.12)).mul(smoothstep(0.03, 0.25, el)).mul(clear)));
    const band = exp(abs(dot(d, normalize(vec3(0.3, 0.55, -0.78)))).mul(-9)).mul(mx_noise_float(d.mul(9)).mul(0.5).add(0.6));
    return c.add(vec3(0.05, 0.05, 0.065).mul(band).mul(smoothstep(0.02, 0.3, el)).mul(clear));
  });
  // the far ranges, painted on the horizon in two layers, the far one paler
  const farBand = Fn(([d, c]) => {
    const el = d.y, a = atan(d.z, d.x);
    const r1 = mx_noise_float(vec3(a.mul(3.1), 2.0, 0)).mul(0.5).add(0.5).mul(0.045).add(mx_noise_float(vec3(a.mul(11), 5.0, 0)).mul(0.008)).add(0.004);
    const r2 = mx_noise_float(vec3(a.mul(5.3), 9.0, 0)).mul(0.5).add(0.5).mul(0.028).add(mx_noise_float(vec3(a.mul(19), 3.0, 0)).mul(0.005)).sub(0.002);
    const h = horOf(d), far = mix(h, C('zen'), 0.25).mul(mix(float(0.82), float(0.4), nK)), near = mix(h, vec3(0.32, 0.2, 0.15).mul(U.oSun.mul(0.25).add(0.15)), mix(float(0.45), float(0.85), nK));
    // from high up the ranges sink into the haze, and under the horizon there is only haze
    const low = smoothstep(700, 200, cameraPosition.y), ranged = select(el.lessThan(r2), near, select(el.lessThan(r1), far, c));
    return mix(mix(c, h, smoothstep(0.012, 0.0, el)), ranged, low);
  });
  const prevBg = scene.backgroundNode;
  if (ownSky) scene.backgroundNode = Fn(() => { const d = normalize(positionWorldDirection); return farBand(d, skyOf(d)); })();

  // THE FOG: toward the horizon's colour in the eye's direction, the air's own thickness summed from the eye to the point (it thins with height); THE LIGHT: the sun as a Lambert term, the sky as an ambient
  const haze = (P) => { const dist = length(P.sub(cameraPosition)), y0 = cameraPosition.y.max(0).div(HAZE_H), y1 = P.y.max(0).div(HAZE_H), dy = y1.sub(y0), hK = select(abs(dy).lessThan(0.01), exp(y0.negate()), exp(y0.negate()).sub(exp(y1.negate())).div(select(abs(dy).lessThan(0.01), float(1), dy))).mul(HAZE);
    return float(1).sub(exp(dist.mul(U.fogK.negate()).mul(hK))); };
  const fog = (c, P) => mix(c, horOf(normalize(P.sub(cameraPosition))).mul(mix(float(0.92), float(1.0), nK)), haze(P));
  // the land's own shade (landdraw.js): the rock's shadow for this sun, and how much sky a place sees. The hub throws its own on the ground round it
  const shade = makeShade(land, hubSun ? [] : [{ x: 0, z: 0, r: 52, top: 13 }]), shadeOf = shade.of;
  // the building's own shadow, asked of the building: whole to HUB_NEAR, gone by HUB_FAR
  const underHub = (P, N) => (hubSun ? mix(hubSun(P, N), float(1), smoothstep(HUB_NEAR, HUB_FAR, length(P.xz))) : float(1));
  const lit = (alb, N, P = positionWorld, s = shadeOf(P)) => {
    // the ambient: the open sky, and the warm light the sunlit rock throws back where the sky is hidden
    const bounce = vec3(0.30, 0.15, 0.08).mul(U.oSun).mul(float(1).sub(s.y)).mul(0.9);
    return alb.mul(C('oAmb').mul(N.y.mul(0.35).add(0.65)).mul(s.y).add(bounce).add(C('sunCol').mul(U.oSun).mul(dot(N, toSun).max(0)).mul(s.x).mul(underHub(P, N)))); };
  const basic = () => { const m = new THREE.MeshBasicNodeMaterial(); m.setupEnvironment = () => null; owned.push(m); return m; };
  const tone = () => hash(attribute('aIdx', 'uint').add(seed * 131));   // one random per instance, in [0, 1], by its index in its whole set

  // ---- the land: sand where it lies flat, banded rock where it is steep. The beds follow the height (and the same slow tilt the land was cut with), so a
  // band runs level round every wall and butte; fine grit and small stones fade in only near the eye, so nothing shimmers far off ----
  // level: ground that is flat everywhere, so all of it is sand; the rock is left out of its shader, which is most of what the shader takes to build
  const landAlb = (P, Ng, cover, level = false) => {
    const dCam = length(P.sub(cameraPosition));
    // the sand
    const n = mx_noise_float(vec3(P.xz.mul(0.004), 1)).mul(0.5).add(0.5), n2 = mx_noise_float(vec3(P.xz.mul(0.021), 5)), rip = mx_noise_float(vec3(P.x.mul(0.05), P.z.mul(0.012), 3)).mul(0.05);
    const gravel = smoothstep(0.05, 0.75, mx_noise_float(vec3(P.xz.mul(0.02), 7)).add(mx_noise_float(vec3(P.xz.mul(0.17), 9)).mul(0.6))).mul(0.13);
    const nearK = smoothstep(70, 10, dCam), midK = smoothstep(420, 40, dCam);
    const mid = mx_noise_float(vec3(P.xz.mul(0.8), 11)).mul(0.08).mul(midK), grit = mx_noise_float(vec3(P.xz.mul(7), 13)).mul(0.07).add(mx_noise_float(vec3(P.xz.mul(23), 17)).mul(0.09).mul(smoothstep(22, 5, dCam))).mul(nearK);
    const peb = smoothstep(0.5, 0.66, mx_noise_float(vec3(P.xz.mul(6.1), 21))).mul(smoothstep(45, 8, dCam)).mul(0.28);
    let sand = mix(vec3(0.55, 0.255, 0.135), vec3(0.70, 0.405, 0.24), n).add(n2.mul(0.05)).add(rip).mul(float(1).sub(gravel)).mul(float(1).add(mid).add(grit).sub(peb));
    // a dry lake: pale clay, drier and whiter in wide patches, cracked where the eye is near; and moist soil, darker
    const crackle = abs(mx_noise_float(vec3(P.xz.mul(0.55), 41))).min(abs(mx_noise_float(vec3(P.xz.mul(0.42).add(9), 43)))), clay = mix(vec3(0.67, 0.515, 0.385), vec3(0.76, 0.635, 0.505), smoothstep(-0.7, 0.8, n2.mul(0.5).add(n.sub(0.5).mul(1.6)))).mul(float(1).add(grit.mul(0.5)).sub(smoothstep(0.045, 0.0, crackle).mul(smoothstep(120, 25, dCam)).mul(0.3)));
    sand = mix(sand, clay, cover.x); sand = mix(sand, vec3(0.19, 0.115, 0.065).mul(float(1).add(mid.mul(2)).add(grit)), cover.y.mul(0.8));
    if (level) return { alb: sand, N: Ng, mid, grit, midK, dCam };
    // the rock: beds by height, thick ones and thin ones, some pale; dark streaks down the steep faces
    const wob = mx_noise_float(vec3(P.xz.mul(0.006), 2)).mul(5).add(mx_noise_float(vec3(P.xz.mul(0.03), 4)).mul(1.1));
    const y = P.y.sub(sin(P.x.div(1900).add(0.7)).mul(9)).sub(sin(P.z.div(1500).sub(0.4)).mul(7)).add(wob);
    const thick = mx_noise_float(vec3(0.5, y.mul(0.062), 0.5)), thin = mx_noise_float(vec3(7.5, y.mul(0.26), 0.5)), fine = mx_noise_float(vec3(3.5, y.mul(0.95), 0.5)).mul(smoothstep(2600, 700, dCam));
    // the beds are quiet, and none runs unbroken round the whole canyon: a pale one shows in places and is lost in others, under the dark crust that old rock wears
    const lost = mx_noise_float(vec3(P.x.mul(0.0052), y.mul(0.012), P.z.mul(0.0052))), crust = smoothstep(-0.12, 0.42, mx_noise_float(vec3(P.x.mul(0.017), P.y.mul(0.008), P.z.mul(0.017))).add(mx_noise_float(vec3(P.x.mul(0.06), P.y.mul(0.02), P.z.mul(0.06))).mul(0.4)));
    let rock = mix(vec3(0.43, 0.165, 0.09), vec3(0.60, 0.275, 0.155), smoothstep(-0.55, 0.55, thick.add(thin.mul(0.18)).add(lost.mul(0.35))));
    rock = mix(rock, vec3(0.70, 0.445, 0.30), smoothstep(0.22, 0.5, thin.mul(0.7).add(thick.mul(0.4))).mul(smoothstep(-0.05, 0.4, lost)).mul(0.62));
    rock = rock.mul(float(1).add(fine.mul(0.15))); rock = mix(rock, vec3(0.255, 0.105, 0.07), crust.mul(smoothstep(0.7, 0.3, Ng.y)).mul(0.42));
    // near a face: its grain, and blotches where the crust has come away
    const rn = smoothstep(260, 30, dCam); rock = rock.mul(float(1).add(mx_noise_float(P.mul(vec3(0.9, 2.6, 0.9))).mul(0.16).add(mx_noise_float(P.mul(vec3(4.1, 9, 4.1))).mul(0.12).mul(smoothstep(60, 12, dCam))).mul(rn)));
    const streak = smoothstep(0.1, 0.6, mx_noise_float(vec3(P.x.mul(0.07), P.y.mul(0.006), P.z.mul(0.07)))).mul(smoothstep(0.75, 0.35, Ng.y));
    rock = rock.mul(float(1).sub(streak.mul(0.38)));
    // joints: the faces stand in columns, each a little lighter or darker than the next
    rock = rock.mul(float(1).add(mx_noise_float(vec3(P.x.mul(0.041), P.y.mul(0.0015), P.z.mul(0.041))).mul(0.22).mul(smoothstep(0.75, 0.35, Ng.y))));
    rock = mix(rock, vec3(0.80, 0.72, 0.62).mul(float(1).add(fine.mul(0.2)).sub(streak.mul(0.15))), cover.x.mul(0.86));   // the line the water left
    const rubble = mix(vec3(0.50, 0.24, 0.13), vec3(0.62, 0.36, 0.22), mx_noise_float(P.mul(0.11)).mul(0.5).add(0.5)).mul(mx_noise_float(P.mul(0.35)).mul(0.2).mul(smoothstep(2200, 500, dCam)).add(0.95));
    const steep = Ng.y.add(n2.mul(0.05)), flat = smoothstep(0.86, 0.97, steep);
    const alb = mix(rock, mix(mix(rubble, clay, cover.x.mul(0.7)), sand, flat), smoothstep(0.60, 0.76, steep));
    // small relief the mesh does not hold: the beds stand out and undercut on the faces
    const N = normalize(Ng.add(vec3(0, thin.mul(0.5).add(fine.mul(0.5)).mul(smoothstep(0.8, 0.5, Ng.y)), 0)));
    return { alb, N, mid, grit, midK, dCam };
  };
  const cover = attribute('aCover', 'vec4').xy, landColour = () => { const P = positionWorld, k = landAlb(P, normalize(attribute('aNor', 'vec4').xyz), cover); return fog(lit(k.alb, k.N, P), P); };
  const landMat = basic(); landMat.colorNode = Fn(() => landColour())();
  const mouthMat = basic(); mouthMat.colorNode = Fn(() => { const P = positionWorld; for (const m of mouths) TSL.Discard(m.hole(P)); return landColour(); })();
  const drawn = drawTiles({ land, mat: landMat, mouthMat, mouths }), geos = [], ground = drawn.group; group.add(ground);
  // past the tiles the plain runs on to the haze
  const farMat = basic(); farMat.colorNode = Fn(() => { const P = positionWorld, k = landAlb(P, vec3(0, 1, 0), vec2(0, 0), true); return fog(lit(k.alb, vec3(0, 1, 0), P, vec2(1, 1)), P); })();
  { const sh = new THREE.Shape(), H = LAND.HALF - 4; sh.absarc(0, 0, 11000, 0, 2 * Math.PI); sh.holes.push(new THREE.Path([[-H, -H], [-H, H], [H, H], [H, -H]].map((q) => new THREE.Vector2(...q)))); const g = new THREE.ShapeGeometry(sh, 48).rotateX(-Math.PI / 2); geos.push(g); const m = new THREE.Mesh(g, farMat); m.position.y = -1.5; m.renderOrder = -1; m.name = 'desert-ground-far'; ground.add(m); }

  // ---- the roads: packed earth with two paler wheel lines and an edge the sand has broken, or old asphalt, bleached, its edges ragged and sanded over ----
  const roadMat = basic(); roadMat.positionNode = roadLift();
  roadMat.colorNode = Fn(() => {
    const P = positionWorld, Ng = normalize(normalWorld), k = landAlb(P, Ng, vec2(0, 0), true), R = attribute('aRoad', 'vec4'), off = abs(R.x), paved = R.w;
    const rag = mx_noise_float(vec3(P.xz.mul(0.35), 31)).mul(0.9).add(mx_noise_float(vec3(P.xz.mul(1.9), 33)).mul(0.35)).mul(k.midK), edge = R.z.sub(off).add(rag);
    TSL.Discard(edge.lessThan(-0.45));
    const rut = smoothstep(0.75, 0.25, abs(off.sub(1.35).add(mx_noise_float(vec3(R.y.mul(0.03), 1, 1)).mul(0.25)))).mul(smoothstep(700, 160, k.dCam));
    const dirt = vec3(0.50, 0.315, 0.205).mul(float(1).add(k.mid.mul(1.4)).add(k.grit.mul(0.8))).mul(float(1).add(rut.mul(0.2)));
    const patch = smoothstep(0.25, 0.32, mx_noise_float(vec3(R.x.mul(0.16), R.y.mul(0.05), 7))).mul(0.16), seal = smoothstep(0.035, 0.0, abs(mx_noise_float(vec3(R.x.mul(0.33), R.y.mul(0.12), 3)))).mul(smoothstep(140, 30, k.dCam)).mul(0.4);
    const tar = vec3(0.315, 0.27, 0.235).mul(float(1).add(rut.mul(-0.16)).sub(patch).sub(seal).add(k.grit.mul(1.2))), blown = smoothstep(0.5, 0.05, edge.div(R.z)).mul(0.75).add(smoothstep(0.1, 0.5, mx_noise_float(vec3(P.xz.mul(0.045), 12))).mul(0.5)).min(0.92);
    const alb = mix(k.alb, mix(dirt, mix(tar, k.alb, blown), paved), smoothstep(-0.4, 0.5, edge));
    return fog(lit(alb, Ng, P), P);
  })();
  const roads = drawRoads({ land, roads: ROADS, mat: roadMat }); roads.children.forEach((m) => geos.push(m.geometry)); group.add(roads);

  // ---- water: this sky in it, broken by small ripples that flatten out far off, over its own colour. For the lake here and for the areas' pools and channels ----
  const wave = TSL.time.mul(0.35);
  const water = ({ colour = [0.035, 0.095, 0.085], ripple = 1, clip = null } = {}) => { const m = basic();
    m.colorNode = Fn(() => { const P = positionWorld, V = P.sub(cameraPosition), d = length(V), v = V.div(d), q = P.xz; if (clip) TSL.Discard(clip(P));
      const a = float(ripple).mul(float(0.055).div(float(1).add(d.mul(0.0035)))), nx = mx_noise_float(vec3(q.mul(0.33), wave)).add(mx_noise_float(vec3(q.mul(1.3), wave.mul(1.7))).mul(0.5)), nz = mx_noise_float(vec3(q.mul(0.33).add(31), wave)).add(mx_noise_float(vec3(q.mul(1.3).add(17), wave.mul(1.7))).mul(0.5));
      const N = normalize(vec3(nx.mul(a), 1, nz.mul(a))), r = reflect(v, N), up = vec3(r.x, r.y.abs(), r.z), sh = shadeOf(P), face = float(0.02).add(pow(float(1).sub(dot(v.negate(), N).max(0)), float(5)).mul(0.98));
      // low in the mirror stands the shore, not the sky: as much of it as the place's own sky is hidden
      const wall = lit(vec3(0.42, 0.18, 0.10), normalize(vec3(r.x.negate(), 0.2, r.z.negate())), P.add(vec3(0, 60, 0))), low = smoothstep(float(1).sub(sh.y).mul(1.5).add(0.02), 0.0, up.y).mul(smoothstep(0.985, 0.85, sh.y));
      const mirror = mix(skyOf(up), wall, low).add(C('sunCol').mul(U.oSun).mul(pow(dot(up, toSun).max(0), float(420))).mul(5).mul(sh.x));
      const deep = vec3(...colour).mul(C('oAmb').mul(sh.y).mul(1.3).add(C('sunCol').mul(U.oSun).mul(sh.x).mul(toSun.y.max(0)).mul(0.6)));
      return fog(mix(deep, mirror, face), P); })(); return m; };
  const damPlace = AREAS.dam, damFace = (P) => { const h = damPlace.heading * Math.PI / 180, x = P.x.sub(damPlace.x), z = P.z.sub(damPlace.z), out = x.mul(Math.cos(h)).add(z.mul(Math.sin(h))), side = x.mul(Math.sin(h)).sub(z.mul(Math.cos(h)));
    return out.greaterThan(-70).and(length(vec2(side, out.sub(damPlace.arch.zc))).lessThan(damPlace.arch.r - 1)); };   // it ends at the dam's own face
  const lake = drawLake({ lake: LAKE, mat: water({ clip: damFace }) }); geos.push(lake.geometry); group.add(lake);

  // ---- the rooms behind the mouths: the land's own rock, lit by what comes in at the mouth or down the shaft ----
  const rooms = {}; for (const m of mouths) { const mat = basic(); mat.side = THREE.DoubleSide;
    mat.colorNode = Fn(() => { const P = positionWorld, N0 = normalize(normalWorld), k = landAlb(P, N0, vec2(0, 0)); TSL.Discard(m.place.shaft ? m.local(P).y.greaterThan(12).and(length(vec2(m.local(P).x.sub(m.place.shaft.x), m.local(P).z.sub(m.place.shaft.z))).lessThan(m.place.shaft.r)) : float(0).greaterThan(1));
      const inSun = m.sun(P, toSun), open = m.sky(P), bounce = vec3(0.30, 0.15, 0.08).mul(U.oSun).mul(open).mul(0.55);
      return fog(k.alb.mul(C('oAmb').mul(open).add(bounce).add(C('sunCol').mul(U.oSun).mul(dot(k.N, toSun).max(0)).mul(inSun))), P); })();
    const g = drawRoom({ mouth: m, mat }); g.traverse((o) => { if (o.isMesh) geos.push(o.geometry); }); group.add(g); rooms[m.place.name] = g; }

  // THE MOUTHS OPEN LATE. The nearest is 1.8 km from the hub, and their shaders and their rooms' are among the longest to build, so the hub opens with plain rock
  // in them; startAreas builds the shaders off the frame and then opens them
  const mouthTiles = []; ground.traverse((o) => { if (o.material === mouthMat) mouthTiles.push(o); });
  for (const o of mouthTiles) o.material = landMat; for (const n in rooms) rooms[n].removeFromParent();
  const openMouths = async (compile) => { const t = new THREE.Group(); for (const o of mouthTiles) { const c = new THREE.Mesh(o.geometry, mouthMat); c.position.copy(o.position); t.add(c); } t.updateMatrixWorld(true); await compile(t);
    for (const n in rooms) { rooms[n].updateMatrixWorld(true); await compile(rooms[n]); } if (gone) return;   // out of the scene while they build, as the areas are
    for (const o of mouthTiles) o.material = mouthMat; for (const n in rooms) group.add(rooms[n]); };

  // ---- instancing: each set split into polar tiles round the hub (scatter.js tilesOf), one InstancedMesh per tile, culled by its own bounds, so
  // the sectors outside the camera's view are not drawn. Each tile's geometry shares its shape's buffers and adds aIdx, every instance's index in
  // its whole set, so its tone is the same in any tile. All the tiles of a material share one shader and pipeline; three's compileAsync culls as
  // a frame does, so the smallest tile of each material is never culled (tiles, below), and the hub's compile builds every material's pipeline
  // whichever way its camera faces at the open ----
  const M4 = new THREE.Matrix4(), Qn = new THREE.Quaternion(), E = new THREE.Euler(), Pv = new THREE.Vector3(), Sv = new THREE.Vector3();
  const tiles = [];
  const fill = (set, { im, idx }) => { for (let j = 0; j < idx.length; j++) { set(idx[j]); im.setMatrixAt(j, M4.compose(Pv, Qn, Sv)); }
    im.instanceMatrix.needsUpdate = true; im.boundingSphere = null; im.boundingBox = null; };   // the bounds follow the matrices
  const instanced = (geo, mat, pts, set, name) => {
    if (!geos.includes(geo)) geos.push(geo);
    return tilesOf(pts).map((idx, t) => {
      const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a); if (geo.index) g.setIndex(geo.index);
      g.setAttribute('aIdx', new THREE.InstancedBufferAttribute(Uint32Array.from(idx), 1)); geos.push(g);
      const tile = { im: new THREE.InstancedMesh(g, mat, idx.length), idx }; fill(set, tile);
      tile.im.name = `${name}-${t}`; group.add(tile.im); tiles.push(tile); return tile;
    });
  };
  const yawOnly = (y) => Qn.setFromEuler(E.set(0, y, 0));
  const y0 = plant.y;   // the plant's level ground; everything else stands on the land's own height

  // ---- creosote, olive to grey-green, darker toward the root ----
  const shrubMat = basic(); shrubMat.side = THREE.DoubleSide;
  shrubMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalGeometry), t = tone();
    const alb = mix(vec3(0.24, 0.235, 0.115), vec3(0.38, 0.355, 0.19), t).mul(positionGeometry.y.mul(0.5).add(0.6));
    return fog(lit(alb, N), P); })();
  // near the hub the bush in sprays (never turned, so its own normals are the world's: a two-sided material would flip normalWorld on the backs)
  const sprayMat = basic(); sprayMat.side = THREE.DoubleSide;
  sprayMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalGeometry), t = tone(), y = positionGeometry.y;
    const alb = mix(vec3(0.21, 0.23, 0.09), vec3(0.36, 0.36, 0.17), t).mul(length(positionGeometry).mul(0.95).add(0.3)).mul(y.mul(0.25).add(0.85));
    return fog(lit(alb, N), P); })();
  const isNear = (p) => Math.hypot(p[0], p[1]) < SPRAY_R, nearBush = list.creosote.filter(isNear), farBush = list.creosote.filter((p) => !isNear(p));
  [sprayGeo(R), sprayGeo(R), sprayGeo(R), sprayGeo(R)].forEach((g, k) => { const L = nearBush.filter((_, i) => i % 4 === k);
    if (L.length) instanced(g, sprayMat, L, (i) => { const [x, z, h, w] = L[i]; Pv.set(x, yAt(x, z) - 0.04, z); Qn.identity(); Sv.set(w, h, w); }, `desert-bush-${k}`); });
  [shrubGeo(R), shrubGeo(R), shrubGeo(R)].forEach((g, k) => { const L = farBush.filter((_, i) => i % 3 === k);
    instanced(g, shrubMat, L, (i) => { const [x, z, h, w, yaw] = L[i]; Pv.set(x, yAt(x, z) - 0.04, z); Qn.identity(); Sv.set(w, h, w * (0.8 + 0.4 * ((i * 0.618) % 1))); }, `desert-creosote-${k}`); });

  // ---- boulders: two shapes, the walls' red rock, weathered; and the fallen blocks at the walls' feet ----
  const rockMat = basic();
  rockMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), t = tone();
    const alb = mix(vec3(0.44, 0.19, 0.10), vec3(0.62, 0.34, 0.21), t).mul(mx_noise_float(P.mul(1.7)).mul(0.12).add(0.94));
    return fog(lit(alb, N), P); })();
  [rockGeo(R), rockGeo(R)].forEach((g, k) => { const L = list.boulder.filter((_, i) => i % 2 === k);
    instanced(g, rockMat, L, (i) => { const [x, z, h, w, d, yaw] = L[i]; Pv.set(x, yAt(x, z) - 0.04, z); yawOnly(yaw); Sv.set(w, h, d); }, `desert-boulder-${k}`);
    const F = list.rubble.filter((_, i) => i % 2 === k);
    instanced(g, rockMat, F, (i) => { const [x, z, h, w, d, yaw] = F[i]; Pv.set(x, yAt(x, z) - h * 0.2, z); yawOnly(yaw); Sv.set(w, h, d); }, `desert-rubble-${k}`); });

  // ---- Joshua trees: four shapes; bark grey-brown, the heads dark olive ----
  const joshMat = basic();
  joshMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), t = tone(), leaf = attribute('aKind', 'float');
    const alb = mix(mix(vec3(0.3, 0.26, 0.2), vec3(0.38, 0.33, 0.26), t), mix(vec3(0.2, 0.25, 0.1), vec3(0.28, 0.32, 0.14), t), leaf);
    return fog(lit(alb, N), P); })();
  [joshuaGeo(R), joshuaGeo(R), joshuaGeo(R), joshuaGeo(R)].forEach((g, k) => { const L = list.joshua.filter((j) => j[4] % 4 === k);
    instanced(g, joshMat, L, (i) => { const [x, z, h, yaw] = L[i]; Pv.set(x, yAt(x, z) - 0.05, z); yawOnly(yaw); Sv.set(h, h, h); }, `desert-joshua-${k}`); });

  // ---- the plant: the tower, the receiver near its top (bright while the sun is up), a red light over it by night ----
  const [towerH] = S.m('tower', 'h'), [recH] = S.m('tower', 'receiver'), [footR] = S.m('tower', 'foot'), [topR] = S.m('tower', 'top');
  const recTop = towerH - 4, recBot = recTop - recH;
  const towerMat = basic();
  towerMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), y = P.y.sub(y0);
    const conc = vec3(0.45, 0.43, 0.4).mul(float(0.9).add(mx_noise_float(P.mul(0.07)).mul(0.08)));
    const rec = smoothstep(recBot - 1, recBot + 1, y).mul(step(y, recTop)), hot = vec3(4.0, 3.4, 2.4).mul(mix(float(0.08), float(1.4), smoothstep(0, 0.3, U.oSun).mul(float(1).sub(nK))));
    const beacon = step(towerH - 1.5, y).mul(step(0.3, U.night));
    return fog(lit(conc, N).add(hot.mul(rec)).add(vec3(3, 0.15, 0.08).mul(beacon)), P); })();
  const towerGeo = new THREE.CylinderGeometry(topR, footR, towerH, 24, 1).translate(0, towerH / 2, 0); geos.push(towerGeo);
  const tower = new THREE.Mesh(towerGeo, towerMat); tower.position.set(plant.x, y0, plant.z); tower.name = 'desert-tower'; group.add(tower);
  const oldPlant = [tower];

  // ---- the heliostats: each mirror's normal half way between the sun and the receiver (face up when the sun is down), on its post ----
  const [mW] = S.m('heliostat', 'w'), [mH] = S.m('heliostat', 'h'), [pivot] = S.m('heliostat', 'pivot'), [postD] = S.m('heliostat', 'post');
  const aim = new THREE.Vector3(), sunV = new THREE.Vector3(), Nm = new THREE.Vector3(), recY = y0 + (recBot + recTop) / 2;
  const Xm = new THREE.Vector3(), Ym = new THREE.Vector3(), Mb = new THREE.Matrix4();
  // an azimuth-elevation mount: the mirror's width stays level and only its face tilts (setFromUnitVectors alone rolls it into a diamond)
  const mountTo = (n) => { Xm.crossVectors(UP, n); if (Xm.lengthSq() < 1e-8) return Qn.setFromUnitVectors(ZF, n);
    Xm.normalize(); Ym.crossVectors(n, Xm); return Qn.setFromRotationMatrix(Mb.makeBasis(Xm, Ym, n)); };
  const mirrorMat = basic();
  mirrorMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), V = normalize(P.sub(cameraPosition)), Rv = reflect(V, N);
    const glass = skyOf(vec3(Rv.x, Rv.y.abs(), Rv.z)).mul(0.85).add(C('sunCol').mul(pow(dot(Rv, toSun).max(0), float(60)).mul(U.oSun).mul(2.3)));
    return fog(select(normalLocal.z.greaterThan(0.5), glass, lit(vec3(0.3, 0.3, 0.32), N)), P); })();
  const mirrorGeo = new THREE.BoxGeometry(1, 1, 1), MIRROR_D = 0.15;   // its face is +z; the panel and its frame 0.15 m deep
  const aimMirror = (i) => { const [x, z] = list.field[i];
    if (elOf(sunV) < STOW_EL) Nm.copy(UP); else { aim.set(plant.x - x, recY - (y0 + pivot), plant.z - z).normalize(); Nm.copy(aim).add(sunV).normalize(); }
    mountTo(Nm); Pv.set(x, y0 + pivot, z); Sv.set(mW, mH, MIRROR_D); };
  sunV.copy(toSunV).normalize();
  const mirrors = instanced(mirrorGeo, mirrorMat, list.field, aimMirror, 'desert-heliostats'); let oldShown = true;
  const steelMat = basic();
  steelMat.colorNode = Fn(() => fog(lit(vec3(0.42, 0.42, 0.44), normalize(normalWorld)), positionWorld))();
  const postGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1).translate(0, 0.5, 0);
  instanced(postGeo, steelMat, list.field, (i) => { const [x, z] = list.field[i]; Pv.set(x, y0, z); Qn.identity(); Sv.set(postD, pivot, postD); }, 'desert-posts').forEach((t) => oldPlant.push(t.im)); mirrors.forEach((t) => oldPlant.push(t.im));
  // the plant's fence: its posts (the wire is left out: a strand a few mm thick would only flicker at these distances)
  const fenceGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 5, 1).translate(0, 0.5, 0), [fpH] = S.m('fencePost', 'h');
  instanced(fenceGeo, steelMat, list.fence, (i) => { const [x, z] = list.fence[i]; Pv.set(x, y0, z); Qn.identity(); Sv.set(0.1, fpH, 0.1); }, 'desert-fence').forEach((t) => oldPlant.push(t.im));
  // the solar tower's area calls this when its own stands: the plain tower, its mirrors and its fence go
  const dropPlant = () => { oldShown = false; oldPlant.forEach((o) => { o.visible = false; }); };

  // the never-culled tile of each material (instancing, above): its smallest
  const least = new Map(); for (const t of tiles) { const b = least.get(t.im.material); if (!b || t.idx.length < b.idx.length) least.set(t.im.material, t); }
  for (const t of tiles) t.im.frustumCulled = least.get(t.im.material) !== t;

  // ---- the sun: the uniforms from skyAt, the mirrors re-aimed ----
  let lastEl = null, loader = null, kit = null;
  const sunNow = () => ({ dir: sunV.clone(), el: lastEl ?? elOf(sunV), night: U.night.value });
  // the one light that throws shadows: the sun, and after dark the moon if it is given ({ dir: [x, y, z], col: [r, g, b] }, its light on a face square to it).
  // It is handed on in the sun's own uniforms, so the land, the kit's pieces and their shadows all take it; the mirrors and trackers keep the sun
  const keyV = new THREE.Vector3();
  const setSun = (v, moon = null) => {
    if (moon && !(Array.isArray(moon.dir) && Array.isArray(moon.col) && [...moon.dir, ...moon.col].every(Number.isFinite) && Math.hypot(...moon.dir) > 0)) throw new Error('desert: the moon needs a finite dir and col');
    if (!v || ![v.x, v.y, v.z].every(Number.isFinite) || v.lengthSq() === 0) throw new Error('desert: setSun needs a finite, non-zero vector');
    sunV.copy(v).normalize(); const el = elOf(sunV), k = skyAt(el);
    const lum = moon ? Math.max(...moon.col) : 0, byMoon = lum > 0; if (byMoon) keyV.set(...moon.dir).normalize(); else keyV.copy(sunV);
    shade.setSun(keyV); U.sunEl.value = el;
    U.toSun.value.copy(keyV); U.sunCol.value.setRGB(...(byMoon ? moon.col.map((c) => c / lum) : k.sunCol));
    for (const f of ['zen', 'hor', 'horSun', 'glow', 'oAmb', 'cLit', 'cShade']) U[f].value.setRGB(...k[f]);
    for (const f of ['disc', 'fogK', 'oSun', 'night']) U[f].value = k[f];
    if (oldShown) mirrors.forEach((t) => fill(aimMirror, t)); lastEl = el; if (byMoon) U.oSun.value = lum; if (loader) loader.setSun(sunNow()); if (kit) kit.setSun(keyV);
    return +el.toFixed(2);
  };
  setSun(toSunV);

  scene.add(group);

  // ---- each frame: the land's detail by where the eye is, a slice of the shadow if the clock moved; and, once the hub is drawing, the nine areas (areas/index.js) ----
  let gone = false, last = 0; const was = scene.onBeforeRender, host = () => world || (typeof document !== 'undefined' && (document.querySelector('t180-world') || {}).W) || null, eyeNow = new THREE.Vector3();
  const frame = () => new Promise((r) => (document.visibilityState === 'visible' ? requestAnimationFrame(() => r()) : setTimeout(r, 30)));
  const startAreas = async (renderer) => { const W = host();
    // the first call comes from a render inside the hub's own opening, before the world has made drawnWhole: wait for that too, or the areas load on top of it
    if (W && W.steps) { while (!W.drawnWhole && !gone) await frame(); await W.drawnWhole; } else for (let k = 0; k < 40; k++) await frame();
    if (gone) return;
    // the shared kit, where the hub has one
    try { const K = await import('../kit/index.js'); kit = await K.openKit({ renderer, toSun: keyV, uniforms: U, shadeOf, haze }); } catch (e) { kit = null; console.error(`the areas' kit did not open: ${e && e.message}`); }
    if (gone) { if (kit) kit.dispose(); return; }
    const eye = (W && W.camera) || camNow, compile = (obj) => { const run = () => renderer.compileAsync(obj, eye, scene), cull = []; obj.traverse((o) => { if (o.frustumCulled) { cull.push(o); o.frustumCulled = false; } }); return (W && W.inPass ? W.inPass(run) : run()).finally(() => cull.forEach((o) => { o.frustumCulled = true; })); };
    try { await openMouths(compile); } catch (e) { console.error(`the mouths in the rock stay closed: ${e && e.stack || e}`); }
    if (gone) { if (kit) kit.dispose(); return; }
    const ctx = { THREE, TSL, renderer, scene, land: { at: land.at, normalAt: land.normalAt, floorAt: land.floorAt, local: (p) => { const h = p.heading * Math.PI / 180, c = Math.cos(h), n = Math.sin(h); return (x, z) => land.floorAt(p.x + x * n + z * c, p.z - x * c + z * n) - p.y; } },
      light: { lit, fog, haze, U, skyOf, shadeOf, sunAt: (P) => shadeOf(P).x, mouth: (name) => mouths.find((m) => m.place.name === name) || null }, water, sun: sunNow, breathe: frame, alive: () => !gone, others: {}, rooms, dropPlant, cast: shade.cast };
    loader = loadAreas({ ctx, parent: group, compile, kit, onArea: (rec) => clearUnder(rec) }); await loader.done; };
  // what an area built on is cleared of bushes and stones
  const clearUnder = ({ place, r }) => { if (!r.footprints || !r.footprints.length) return; const o = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const t of tiles) { if (oldPlant.includes(t.im)) continue; let hit = false; for (let j = 0; j < t.im.count; j++) { t.im.getMatrixAt(j, M4); const a = toLocal(place, M4.elements[12], M4.elements[14]); if (r.footprints.some((f) => outside(f, ...a) < 0.6)) { t.im.setMatrixAt(j, o); hit = true; } } if (hit) t.im.instanceMatrix.needsUpdate = true; } };
  let camNow = null, areasDone = null;
  const beat = function (renderer, sc, camera, ...rest) { if (typeof was === 'function') was.call(this, renderer, sc, camera, ...rest); if (gone) return; const W = host(), main = W && W.camera; if (main && camera !== main) return; camNow = camera;
    const now = performance.now(); if (now - last < 4) return; const dt = Math.min(0.1, (now - last) / 1000); last = now;
    drawn.look(eyeNow.setFromMatrixPosition(camera.matrixWorld)); shade.step(); if (loader) loader.tick(dt, camera);
    if (wantAreas && !areasDone) areasDone = startAreas(renderer).catch((e) => console.error(`the areas could not be loaded: ${e && e.stack || e}`)); };
  scene.onBeforeRender = beat;
  const areas = { get done() { return areasDone; }, settled: async () => { while (!areasDone) await frame(); await areasDone; if (loader) await loader.settled(); }, info: () => (loader ? loader.info() : null), get kit() { return kit; } };
  let tris = 0; group.traverse((o) => { if (!o.isMesh) return; const g = o.geometry, t = (g.index ? g.index.count : g.attributes.position.count) / 3; tris += t * (o.isInstancedMesh ? o.count : 1); });
  const info = { seed, keep, CL: S.CL, creosote: list.creosote.length, joshua: list.joshua.length, boulders: list.boulder.length, rubble: list.rubble.length, fence: list.fence.length,
    heliostats: list.field.length, towerM: +towerH.toFixed(1), mirrorM: [+mW.toFixed(1), +mH.toFixed(1)], tris: Math.round(tris),
    plant: { x: Math.round(plant.x), z: Math.round(plant.z), r: Math.round(plant.r) }, ms: +(performance.now() - t0).toFixed(1) };
  const dispose = () => { gone = true; if (loader) loader.dispose(); if (kit) kit.dispose(); scene.onBeforeRender = was; drawn.dispose(); shade.dispose(); group.removeFromParent(); geos.forEach((g) => g.dispose()); owned.forEach((m) => m.dispose()); if (ownSky) scene.backgroundNode = prevBg || null; };
  // the land for a small picture from inside the hub (the paint's reflection): without the roads, which cannot be made out in it, so their shader is not built
  // a second time for that. Returns what puts them back
  const plain = () => { roads.visible = false; return () => { roads.visible = true; }; };

  return { group, areas, land, plain, takesHubSun: !!hubSun, sunAt: (P) => shadeOf(P).x, info: () => ({ ...info, landTris: drawn.tris(), sunEl: lastEl === null ? null : +lastEl.toFixed(2) }), setSun, dispose };
}
