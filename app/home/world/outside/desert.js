// app/home/world/outside/desert.js: THE HIGH DESERT, the world round the hub. Every prop is sized from the ruler (sizes.js, in car lengths) and stands
// where scatter.js puts it; this file draws them. three.js WebGPU, one group added to the scene, node materials that do their own light (the sun as a
// Lambert term, the sky as an ambient), as the car park room's outside materials do.
//
//   buildDesert({ scene, toSun, seed, keep, sky })
//     scene    the world's scene: the group is added to it, and (with sky, the default) its backgroundNode becomes this sky and its far ranges
//     toSun    a THREE.Vector3 toward the sun (unit); its height sets the light (sky.js skyAt: night, dusk and noon blended)
//     seed     the scatter's seed (51); keep: m clear round the hub (120)
//   returns { group, info, setSun(toSun), dispose }
//     setSun   moves the sun: the sky, the fog and the light follow, and every mirror is re-aimed (call it when the room's clock moves its sun)
//
// What is in it, near to far: the ground (sand and gravel, its fine grit only near the eye so it does not shimmer far off), creosote, boulders and
// Joshua trees in groves; the power plant (a tower with a glowing receiver, its heliostat field in rings, each mirror aimed half way between the sun
// and the receiver, stowed face up when the sun is down, and the plant's fence); mesas 2.6-6.4 km out; the far ranges and the sky painted past them.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import * as S from './sizes.js';
import { scatter, rng, tilesOf } from './scatter.js';
import { TODS, skyAt } from './sky.js';
export { TODS, skyAt };
const { Fn, float, vec2, vec3, uniform, positionWorld, positionWorldDirection, cameraPosition, normalize, normalWorld, normalLocal, dot, abs, floor, length,
  smoothstep, mix, pow, hash, mx_noise_float, atan, exp, max, select, attribute, step, reflect } = TSL;

// the sun's travel for a height, on the room's old bearing (in through the -z side and a little the -x): for stills at a set time
export function sunTravel(el) { const h = Math.hypot(0.41, 0.89), e = el * Math.PI / 180; return new THREE.Vector3(0.41 / h * Math.cos(e), -Math.sin(e), 0.89 / h * Math.cos(e)); }
export const STOW_EL = 1;   // deg: under this sun height the mirrors lie face up

// the plant: its tower 1.9 km out on the sun's side of the hub; the field's outer ring from sizes.js
export const PLANT = { bearing: -116, dist: 1900 };
export function plantAt() { const a = PLANT.bearing * Math.PI / 180; return { x: PLANT.dist * Math.cos(a), z: PLANT.dist * Math.sin(a), r: S.m('field', 'outer')[0] }; }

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
// a creosote clump, unit size: a low lumpy dome, its vertices pushed in and out
function shrubGeo(R) {
  const g = new THREE.IcosahedronGeometry(0.5, 1), p = g.attributes.position, J = cornerJitter(R, 0.78, 0.38);
  for (let i = 0; i < p.count; i++) { const k = J(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, p.getX(i) * k, Math.max(p.getY(i), -0.1) * k, p.getZ(i) * k); }
  g.translate(0, 0.1, 0); g.computeBoundingBox(); const b = g.boundingBox; g.scale(1 / (b.max.x - b.min.x), 1 / b.max.y, 1 / (b.max.z - b.min.z)); g.computeVertexNormals();
  return g;
}
// a boulder, unit size, sunk a little into the ground
function rockGeo(R) {
  const g = new THREE.DodecahedronGeometry(0.5, 0), p = g.attributes.position, J = cornerJitter(R, 0.85, 0.3);
  for (let i = 0; i < p.count; i++) { const k = J(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  g.translate(0, 0.32, 0); g.computeVertexNormals();
  return g;
}

export async function buildDesert({ scene, toSun: toSunV, seed = 51, keep = 120, sky: ownSky = true } = {}) {
  if (!scene || !scene.isScene) throw new Error('desert: needs the scene');
  if (!toSunV || ![toSunV.x, toSunV.y, toSunV.z].every(Number.isFinite)) throw new Error('desert: needs toSun, a finite vector');
  const t0 = performance.now(), R = rng(seed + 7), group = new THREE.Group(); group.name = 'desert';
  const plant = plantAt(), list = scatter({ seed, keep, field: plant }), owned = [];

  // THE LIGHT AS UNIFORMS: setSun writes them from skyAt, so the world follows the clock without a rebuild
  const col = () => uniform(new THREE.Color());
  const U = { toSun: uniform(new THREE.Vector3(0, 1, 0)), sunCol: col(), zen: col(), hor: col(), horSun: col(), glow: col(), oAmb: col(), cLit: col(), cShade: col(),
    disc: uniform(0), fogK: uniform(0), oSun: uniform(0), night: uniform(0) };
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
    const g = floor(d.mul(380).add(1000)), h1 = hash(g.x.add(hash(g.y.add(hash(g.z).mul(977))).mul(1213))), tw = hash(g.x.mul(3).add(g.z).add(91));
    c = c.add(vec3(0.9, 0.92, 1.0).mul(step(0.9965, h1).mul(tw.mul(0.9).add(0.1)).mul(smoothstep(0.03, 0.25, el)).mul(clear)));
    const band = exp(abs(dot(d, normalize(vec3(0.3, 0.55, -0.78)))).mul(-9)).mul(mx_noise_float(d.mul(9)).mul(0.5).add(0.6));
    return c.add(vec3(0.05, 0.05, 0.065).mul(band).mul(smoothstep(0.02, 0.3, el)).mul(clear));
  });
  // the far ranges, painted on the horizon in two layers, the far one paler
  const farBand = Fn(([d, c]) => {
    const el = d.y, a = atan(d.z, d.x);
    const r1 = mx_noise_float(vec3(a.mul(3.1), 2.0, 0)).mul(0.5).add(0.5).mul(0.045).add(mx_noise_float(vec3(a.mul(11), 5.0, 0)).mul(0.008)).add(0.004);
    const r2 = mx_noise_float(vec3(a.mul(5.3), 9.0, 0)).mul(0.5).add(0.5).mul(0.028).add(mx_noise_float(vec3(a.mul(19), 3.0, 0)).mul(0.005)).sub(0.002);
    const h = horOf(d), far = mix(h, C('zen'), 0.25).mul(mix(float(0.82), float(0.4), nK)), near = mix(h, vec3(0.32, 0.2, 0.15).mul(U.oSun.mul(0.25).add(0.15)), mix(float(0.45), float(0.85), nK));
    return select(el.lessThan(r2), near, select(el.lessThan(r1), far, c));
  });
  const prevBg = scene.backgroundNode;
  if (ownSky) scene.backgroundNode = Fn(() => { const d = normalize(positionWorldDirection); return farBand(d, skyOf(d)); })();

  // THE FOG: toward the horizon's colour in the eye's direction, thinner with height; THE LIGHT: the sun as a Lambert term, the sky as an ambient
  const fog = (c, P) => { const v = P.sub(cameraPosition), dist = length(v), d = v.div(dist), hK = exp(max(P.y, cameraPosition.y).max(0).mul(-1 / 260));
    return mix(c, horOf(d).mul(mix(float(0.92), float(1.0), nK)), float(1).sub(exp(dist.mul(U.fogK.negate()).mul(hK)))); };
  const lit = (alb, N) => alb.mul(C('oAmb').mul(N.y.mul(0.35).add(0.65)).add(C('sunCol').mul(U.oSun).mul(dot(N, toSun).max(0))));
  const basic = () => { const m = new THREE.MeshBasicNodeMaterial(); m.setupEnvironment = () => null; owned.push(m); return m; };
  const tone = () => hash(attribute('aIdx', 'uint').add(seed * 131));   // one random per instance, in [0, 1], by its index in its whole set

  // ---- the ground: sand with a slow tone, wind ripples, darker gravel patches; the fine grit fades in only within about 60 m of the eye ----
  const groundMat = basic();
  groundMat.colorNode = Fn(() => {
    const P = positionWorld, up = vec3(0, 1, 0), dCam = length(P.sub(cameraPosition));
    const n = mx_noise_float(vec3(P.xz.mul(0.004), 1)).mul(0.5).add(0.5), rip = mx_noise_float(vec3(P.x.mul(0.05), P.z.mul(0.012), 3)).mul(0.06);
    const gravel = step(0.55, mx_noise_float(vec3(P.xz.mul(0.03), 7))).mul(0.25);
    const mid = mx_noise_float(vec3(P.xz.mul(0.8), 11)).mul(0.07).mul(smoothstep(400, 40, dCam));
    const grit = hash(floor(P.x.mul(5)).add(floor(P.z.mul(5)).mul(1301))).sub(0.5).mul(0.16).mul(smoothstep(60, 12, dCam));
    const alb = mix(vec3(0.58, 0.38, 0.24), vec3(0.72, 0.55, 0.38), n).add(rip).mul(float(1).sub(gravel)).mul(float(1).add(mid).add(grit));
    return fog(lit(alb, up), P);
  })();
  const groundGeo = new THREE.CircleGeometry(9000, 96).rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundGeo, groundMat); ground.position.y = -0.3; ground.renderOrder = -1; ground.name = 'desert-ground'; group.add(ground);

  // ---- instancing: each set split into polar tiles round the hub (scatter.js tilesOf), one InstancedMesh per tile, culled by its own bounds, so
  // the sectors outside the camera's view are not drawn. Each tile's geometry shares its shape's buffers and adds aIdx, every instance's index in
  // its whole set, so its tone is the same in any tile. All the tiles of a material share one shader and pipeline; three's compileAsync culls as
  // a frame does, so the smallest tile of each material is never culled (tiles, below), and the hub's compile builds every material's pipeline
  // whichever way its camera faces at the open ----
  const M4 = new THREE.Matrix4(), Qn = new THREE.Quaternion(), E = new THREE.Euler(), Pv = new THREE.Vector3(), Sv = new THREE.Vector3();
  const geos = [groundGeo], tiles = [];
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
  const y0 = -0.3;

  // ---- creosote: three clump shapes, olive to grey-green, darker toward the base ----
  const shrubMat = basic();
  shrubMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), t = tone();
    const alb = mix(vec3(0.2, 0.22, 0.1), vec3(0.32, 0.33, 0.17), t).mul(normalLocal.y.mul(0.3).add(0.75));
    return fog(lit(alb, N), P); })();
  [shrubGeo(R), shrubGeo(R), shrubGeo(R)].forEach((g, k) => { const L = list.creosote.filter((_, i) => i % 3 === k);
    instanced(g, shrubMat, L, (i) => { const [x, z, h, w, yaw] = L[i]; Pv.set(x, y0, z); yawOnly(yaw); Sv.set(w, h, w * (0.8 + 0.4 * ((i * 0.618) % 1))); }, `desert-creosote-${k}`); });

  // ---- boulders: two shapes, weathered tan to grey ----
  const rockMat = basic();
  rockMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), t = tone();
    const alb = mix(vec3(0.42, 0.33, 0.26), vec3(0.55, 0.47, 0.39), t).mul(mx_noise_float(P.mul(1.7)).mul(0.12).add(0.94));
    return fog(lit(alb, N), P); })();
  [rockGeo(R), rockGeo(R)].forEach((g, k) => { const L = list.boulder.filter((_, i) => i % 2 === k);
    instanced(g, rockMat, L, (i) => { const [x, z, h, w, d, yaw] = L[i]; Pv.set(x, y0, z); yawOnly(yaw); Sv.set(w, h, d); }, `desert-boulder-${k}`); });

  // ---- Joshua trees: four shapes; bark grey-brown, the heads dark olive ----
  const joshMat = basic();
  joshMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), t = tone(), leaf = attribute('aKind', 'float');
    const alb = mix(mix(vec3(0.3, 0.26, 0.2), vec3(0.38, 0.33, 0.26), t), mix(vec3(0.2, 0.25, 0.1), vec3(0.28, 0.32, 0.14), t), leaf);
    return fog(lit(alb, N), P); })();
  [joshuaGeo(R), joshuaGeo(R), joshuaGeo(R), joshuaGeo(R)].forEach((g, k) => { const L = list.joshua.filter((j) => j[4] % 4 === k);
    instanced(g, joshMat, L, (i) => { const [x, z, h, yaw] = L[i]; Pv.set(x, y0, z); yawOnly(yaw); Sv.set(h, h, h); }, `desert-joshua-${k}`); });

  // ---- the plant: the tower, the receiver near its top (bright while the sun is up), a red light over it by night ----
  const [towerH] = S.m('tower', 'h'), [recH] = S.m('tower', 'receiver'), [footR] = S.m('tower', 'foot'), [topR] = S.m('tower', 'top');
  const recTop = towerH - 4, recBot = recTop - recH;
  const towerMat = basic();
  towerMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), y = P.y.sub(y0);
    const conc = vec3(0.45, 0.43, 0.4).mul(float(0.9).add(mx_noise_float(P.mul(0.07)).mul(0.08)));
    const rec = smoothstep(recBot - 1, recBot + 1, y).mul(step(y, recTop)), hot = vec3(4.0, 3.4, 2.4).mul(mix(float(0.08), float(1.4), smoothstep(0, 0.3, U.oSun)));
    const beacon = step(towerH - 1.5, y).mul(step(0.3, U.night));
    return fog(lit(conc, N).add(hot.mul(rec)).add(vec3(3, 0.15, 0.08).mul(beacon)), P); })();
  const towerGeo = new THREE.CylinderGeometry(topR, footR, towerH, 24, 1).translate(0, towerH / 2, 0); geos.push(towerGeo);
  const tower = new THREE.Mesh(towerGeo, towerMat); tower.position.set(plant.x, y0, plant.z); tower.name = 'desert-tower'; group.add(tower);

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
  const mirrors = instanced(mirrorGeo, mirrorMat, list.field, aimMirror, 'desert-heliostats');
  const steelMat = basic();
  steelMat.colorNode = Fn(() => fog(lit(vec3(0.42, 0.42, 0.44), normalize(normalWorld)), positionWorld))();
  const postGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1).translate(0, 0.5, 0);
  instanced(postGeo, steelMat, list.field, (i) => { const [x, z] = list.field[i]; Pv.set(x, y0, z); Qn.identity(); Sv.set(postD, pivot, postD); }, 'desert-posts');
  // the plant's fence: its posts (the wire is left out: a strand a few mm thick would only flicker at these distances)
  const fenceGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 5, 1).translate(0, 0.5, 0), [fpH] = S.m('fencePost', 'h');
  instanced(fenceGeo, steelMat, list.fence, (i) => { const [x, z] = list.fence[i]; Pv.set(x, y0, z); Qn.identity(); Sv.set(0.1, fpH, 0.1); }, 'desert-fence');

  // ---- the mesas: layered red rock, 2.6-6.4 km out, flat tops a little darker ----
  const mesaMat = basic();
  mesaMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), st = TSL.fract(P.y.div(11).add(mx_noise_float(P.mul(0.012)).mul(0.8)));
    const alb = mix(vec3(0.62, 0.32, 0.18), vec3(0.75, 0.48, 0.3), smoothstep(0.3, 0.7, st)).mul(select(N.y.greaterThan(0.5), float(0.9), float(1)));
    return fog(lit(alb, N), P); })();
  const mesaGeo = new THREE.CylinderGeometry(0.42, 0.5, 1, 9, 1).translate(0, 0.5, 0), mesas = [];
  for (let i = 0; i < 26; i++) { const a = R() * Math.PI * 2, r = 2600 + R() * 3800, w = S.pick('mesa', 'w', R()), h = S.pick('mesa', 'h', R());
    mesas.push([r * Math.cos(a), r * Math.sin(a), w, h, w * (0.6 + R() * 0.8), R() * 3]); }
  instanced(mesaGeo, mesaMat, mesas, (i) => { const [x, z, w, h, d, yaw] = mesas[i]; Pv.set(x, y0, z); yawOnly(yaw); Sv.set(w, h, d); }, 'desert-mesas');

  // the never-culled tile of each material (instancing, above): its smallest
  const least = new Map(); for (const t of tiles) { const b = least.get(t.im.material); if (!b || t.idx.length < b.idx.length) least.set(t.im.material, t); }
  for (const t of tiles) t.im.frustumCulled = least.get(t.im.material) !== t;

  // ---- the sun: the uniforms from skyAt, the mirrors re-aimed ----
  let lastEl = null;
  const setSun = (v) => {
    if (!v || ![v.x, v.y, v.z].every(Number.isFinite) || v.lengthSq() === 0) throw new Error('desert: setSun needs a finite, non-zero vector');
    sunV.copy(v).normalize(); const el = elOf(sunV), k = skyAt(el);
    U.toSun.value.copy(sunV); U.sunCol.value.setRGB(...k.sunCol);
    for (const f of ['zen', 'hor', 'horSun', 'glow', 'oAmb', 'cLit', 'cShade']) U[f].value.setRGB(...k[f]);
    for (const f of ['disc', 'fogK', 'oSun', 'night']) U[f].value = k[f];
    mirrors.forEach((t) => fill(aimMirror, t)); lastEl = el;
    return +el.toFixed(2);
  };
  setSun(toSunV);

  scene.add(group);
  let tris = 0; group.traverse((o) => { if (!o.isMesh) return; const g = o.geometry, t = (g.index ? g.index.count : g.attributes.position.count) / 3; tris += t * (o.isInstancedMesh ? o.count : 1); });
  const info = { seed, keep, CL: S.CL, creosote: list.creosote.length, joshua: list.joshua.length, boulders: list.boulder.length, fence: list.fence.length,
    heliostats: list.field.length, mesas: mesas.length, towerM: +towerH.toFixed(1), mirrorM: [+mW.toFixed(1), +mH.toFixed(1)], tris: Math.round(tris),
    plant: { x: Math.round(plant.x), z: Math.round(plant.z), r: Math.round(plant.r) }, ms: +(performance.now() - t0).toFixed(1) };
  const dispose = () => { group.removeFromParent(); geos.forEach((g) => g.dispose()); owned.forEach((m) => m.dispose()); if (ownSky) scene.backgroundNode = prevBg || null; };
  return { group, info: () => ({ ...info, sunEl: lastEl === null ? null : +lastEl.toFixed(2) }), setSun, dispose };
}
