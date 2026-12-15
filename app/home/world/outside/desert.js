// app/home/world/outside/desert.js: THE HIGH DESERT, the world round the hub. Every prop is sized from the ruler (sizes.js, in car lengths) and stands
// where scatter.js puts it; this file draws them. three.js WebGPU, one group added to the scene, unlit-by-the-renderer node materials that do their
// own light (the sun as a Lambert term, the sky as an ambient), as the car park room's outside materials do.
//
//   buildDesert({ scene, toSun, tod, seed, keep })
//     scene    the world's scene: the group is added to it and its backgroundNode becomes this sky
//     toSun    a THREE.Vector3 toward the sun (unit)
//     tod      a TODS entry (noon, dusk, night): the sky, the fog and the light outside
//     seed     the scatter's seed (51); keep: m clear round the hub (120)
//   returns { group, info, dispose }
//
// What is in it, near to far: the ground (sand and gravel, its fine grit only near the eye so it does not shimmer far off), creosote, boulders and
// Joshua trees in groves; the power plant (a tower with a glowing receiver, its heliostat field in rings, each mirror aimed half way between the sun
// and the receiver, stowed face up by night, and the plant's fence); mesas 2.6-6.4 km out; the far ranges and the sky painted past them.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import * as S from './sizes.js';
import { scatter, rng } from './scatter.js';
const { Fn, float, vec2, vec3, positionWorld, positionWorldDirection, cameraPosition, normalize, normalWorld, normalLocal, dot, abs, floor, length,
  smoothstep, mix, pow, hash, mx_noise_float, atan, exp, max, select, attribute, step, instanceIndex, reflect } = TSL;

// the times, set by hand: the sun's height (latitude 45, mid December: about 22 deg at noon), the room's sun and air (read by the room), and the outside
export const TODS = {
  noon: { el: 22, sunCol: [1.0, 0.9, 0.78], I: 4.2, air: 0.016, car: 1.5, amb: 0.12, bounce: 1, haze: 1,
    zen: [0.13, 0.27, 0.62], hor: [0.55, 0.65, 0.8], horSun: [0.85, 0.82, 0.76], glow: [1, 0.92, 0.8], disc: 30, fogK: 0.00032,
    oSun: 2.6, oAmb: [0.42, 0.48, 0.58], cLit: [1.05, 1.03, 1.0], cShade: [0.52, 0.58, 0.7], night: 0 },
  dusk: { el: 3, sunCol: [1.0, 0.5, 0.24], I: 3.0, air: 0.03, car: 1.2, amb: 0.07, bounce: 0.7, haze: 0.75,
    zen: [0.06, 0.1, 0.25], hor: [0.32, 0.28, 0.4], horSun: [1.0, 0.42, 0.16], glow: [1, 0.5, 0.22], disc: 22, fogK: 0.00038,
    oSun: 1.5, oAmb: [0.2, 0.19, 0.27], cLit: [1.1, 0.55, 0.3], cShade: [0.24, 0.2, 0.3], night: 0.45 },
  night: { el: 11, sunCol: [0, 0, 0], I: 0, air: 0, car: 0, amb: 0.03, bounce: 0, haze: 0.22,
    zen: [0.0025, 0.004, 0.011], hor: [0.018, 0.02, 0.032], horSun: [0.018, 0.02, 0.032], glow: [0, 0, 0], disc: 0, fogK: 0.00036,
    oSun: 0, oAmb: [0.018, 0.02, 0.03], cLit: [0, 0, 0], cShade: [0, 0, 0], night: 1 },
};
// a time by name; an unknown name is an error, not a default
export function todOf(name) { const t = TODS[name]; if (!t) throw new Error(`desert: no time "${name}" (${Object.keys(TODS).join(', ')})`); return t; }
// the sun's travel for a height, on the room's own bearing (in through the -z side and a little the -x)
export function sunTravel(el) { const h = Math.hypot(0.41, 0.89), e = el * Math.PI / 180; return new THREE.Vector3(0.41 / h * Math.cos(e), -Math.sin(e), 0.89 / h * Math.cos(e)); }

// the plant: its tower 1.9 km out on the sun's side of the hub; the field's outer ring from sizes.js
export const PLANT = { bearing: -116, dist: 1900 };
export function plantAt() { const a = PLANT.bearing * Math.PI / 180; return { x: PLANT.dist * Math.cos(a), z: PLANT.dist * Math.sin(a), r: S.m('field', 'outer')[0] }; }

const v3 = (a) => vec3(a[0], a[1], a[2]);
const UP = new THREE.Vector3(0, 1, 0), ZF = new THREE.Vector3(0, 0, 1);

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
  const g = new THREE.IcosahedronGeometry(0.5, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 0.78 + R() * 0.38; p.setXYZ(i, p.getX(i) * k, Math.max(p.getY(i), -0.1) * k, p.getZ(i) * k); }
  g.translate(0, 0.1, 0); g.computeBoundingBox(); const b = g.boundingBox; g.scale(1 / (b.max.x - b.min.x), 1 / b.max.y, 1 / (b.max.z - b.min.z)); g.computeVertexNormals();
  return g;
}
// a boulder, unit size, sunk a little into the ground
function rockGeo(R) {
  const g = new THREE.DodecahedronGeometry(0.5, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 0.85 + R() * 0.3; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  g.translate(0, 0.32, 0); g.computeVertexNormals();
  return g;
}

export async function buildDesert({ scene, toSun: toSunV, tod, seed = 51, keep = 120 } = {}) {
  if (!scene || !scene.isScene) throw new Error('desert: needs the scene');
  if (!toSunV || ![toSunV.x, toSunV.y, toSunV.z].every(Number.isFinite)) throw new Error('desert: needs toSun, a finite vector');
  if (!tod || !Array.isArray(tod.zen)) throw new Error('desert: needs tod, a TODS entry');
  const t0 = performance.now(), T = tod, R = rng(seed + 7), night = T.night >= 1, group = new THREE.Group(); group.name = 'desert';
  const toSun = vec3(toSunV.x, toSunV.y, toSunV.z), sunCol = v3(T.sunCol), owned = [];
  const plant = plantAt(), list = scatter({ seed, keep, field: plant });

  // THE SKY: zenith to horizon, warmer toward the sun, its glow and disc; a thin cloud dome; by night the stars and the Milky Way's band
  const horOf = (d) => { const sunSide = pow(dot(d, toSun).mul(0.5).add(0.5), float(4)); let h = mix(v3(T.hor), v3(T.horSun), sunSide);
    if (T.night > 0) h = h.add(vec3(0.05, 0.035, 0.03).mul(T.night).mul(exp(d.y.max(0).mul(-14)))); return h; };
  const skyOf = Fn(([d]) => {
    const el = d.y, cs = dot(d, toSun).max(0);
    let c = mix(horOf(d), v3(T.zen), pow(smoothstep(0.0, 0.55, el), float(0.7)));
    if (T.I > 0) c = c.add(v3(T.glow).mul(pow(cs, float(9)).mul(0.55).add(pow(cs, float(90)).mul(1.4)))).add(v3(T.glow).mul(smoothstep(0.99975, 0.9999, cs).mul(T.disc)));
    const q = vec2(d.x, d.z).div(el.max(0.0).add(0.09)).mul(0.55), n = mx_noise_float(vec3(q.mul(1.1), 1.7)).mul(0.55).add(mx_noise_float(vec3(q.mul(2.7), 4.1)).mul(0.3)).add(mx_noise_float(vec3(q.mul(6.3), 8.3)).mul(0.15));
    const cover = smoothstep(0.38, 0.62, n).mul(smoothstep(0.01, 0.12, el)).mul(0.85), edge = smoothstep(0.5, 0.2, n).mul(pow(cs, float(3)));
    const cl = night ? vec3(0.05, 0.035, 0.03).mul(0.9).add(0.004) : mix(v3(T.cShade), v3(T.cLit), cs.mul(0.6).add(0.4)).add(v3(T.glow).mul(edge).mul(0.8));
    c = mix(c, cl, cover);
    if (night) {
      const g = floor(d.mul(380).add(1000)), h1 = hash(g.x.add(hash(g.y.add(hash(g.z).mul(977))).mul(1213))), tw = hash(g.x.mul(3).add(g.z).add(91));
      c = c.add(vec3(0.9, 0.92, 1.0).mul(step(0.9965, h1).mul(tw.mul(0.9).add(0.1)).mul(smoothstep(0.03, 0.25, el)).mul(float(1).sub(cover))));
      const band = exp(abs(dot(d, normalize(vec3(0.3, 0.55, -0.78)))).mul(-9)).mul(mx_noise_float(d.mul(9)).mul(0.5).add(0.6));
      c = c.add(vec3(0.05, 0.05, 0.065).mul(band).mul(smoothstep(0.02, 0.3, el)).mul(float(1).sub(cover)));
    }
    return c;
  });
  // the far ranges, painted on the horizon in two layers, the far one paler
  const farBand = Fn(([d, c]) => {
    const el = d.y, a = atan(d.z, d.x);
    const r1 = mx_noise_float(vec3(a.mul(3.1), 2.0, 0)).mul(0.5).add(0.5).mul(0.045).add(mx_noise_float(vec3(a.mul(11), 5.0, 0)).mul(0.008)).add(0.004);
    const r2 = mx_noise_float(vec3(a.mul(5.3), 9.0, 0)).mul(0.5).add(0.5).mul(0.028).add(mx_noise_float(vec3(a.mul(19), 3.0, 0)).mul(0.005)).sub(0.002);
    const h = horOf(d), far = mix(h, v3(T.zen), 0.25).mul(night ? 0.4 : 0.82), near = mix(h, vec3(0.32, 0.2, 0.15).mul(T.oSun * 0.25 + 0.15), night ? 0.85 : 0.45);
    return select(el.lessThan(r2), near, select(el.lessThan(r1), far, c));
  });
  const prevBg = scene.backgroundNode;
  scene.backgroundNode = Fn(() => { const d = normalize(positionWorldDirection); return farBand(d, skyOf(d)); })();

  // THE FOG: toward the horizon's colour in the eye's direction, thinner with height; THE LIGHT: the sun as a Lambert term, the sky as an ambient
  const fog = (col, P) => { const v = P.sub(cameraPosition), dist = length(v), d = v.div(dist), hK = exp(max(P.y, cameraPosition.y).max(0).mul(-1 / 260));
    return mix(col, horOf(d).mul(night ? 1.0 : 0.92), float(1).sub(exp(dist.mul(-T.fogK).mul(hK)))); };
  const lit = (alb, N, k = 1) => alb.mul(v3(T.oAmb).mul(N.y.mul(0.35).add(0.65)).add(sunCol.mul(T.oSun * k).mul(dot(N, toSun).max(0))));
  const basic = () => { const m = new THREE.MeshBasicNodeMaterial(); m.setupEnvironment = () => null; owned.push(m); return m; };
  const tone = () => hash(instanceIndex.add(seed * 131));   // one random per instance, in [0, 1]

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

  // ---- instancing: one InstancedMesh per geometry, from a list of matrices ----
  const M4 = new THREE.Matrix4(), Qn = new THREE.Quaternion(), E = new THREE.Euler(), Pv = new THREE.Vector3(), Sv = new THREE.Vector3();
  const geos = [];
  const instanced = (geo, mat, n, set, name) => {
    if (!geos.includes(geo)) geos.push(geo);
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
    for (let i = 0; i < n; i++) { set(i); im.setMatrixAt(i, M4.compose(Pv, Qn, Sv)); }
    im.count = n; im.frustumCulled = false; im.name = name; group.add(im); return im;
  };
  const yawOnly = (y) => Qn.setFromEuler(E.set(0, y, 0));
  const y0 = -0.3;

  // ---- creosote: three clump shapes, olive to grey-green, darker toward the base ----
  const shrubMat = basic();
  shrubMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), t = tone();
    const alb = mix(vec3(0.2, 0.22, 0.1), vec3(0.32, 0.33, 0.17), t).mul(normalLocal.y.mul(0.3).add(0.75));
    return fog(lit(alb, N), P); })();
  const shrubs = [shrubGeo(R), shrubGeo(R), shrubGeo(R)];
  shrubs.forEach((g, k) => { const L = list.creosote.filter((_, i) => i % 3 === k);
    instanced(g, shrubMat, L.length, (i) => { const [x, z, h, w, yaw] = L[i]; Pv.set(x, y0, z); yawOnly(yaw); Sv.set(w, h, w * (0.8 + 0.4 * ((i * 0.618) % 1))); }, `desert-creosote-${k}`); });

  // ---- boulders: two shapes, weathered tan to grey ----
  const rockMat = basic();
  rockMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), t = tone();
    const alb = mix(vec3(0.42, 0.33, 0.26), vec3(0.55, 0.47, 0.39), t).mul(mx_noise_float(P.mul(1.7)).mul(0.12).add(0.94));
    return fog(lit(alb, N), P); })();
  const rocks = [rockGeo(R), rockGeo(R)];
  rocks.forEach((g, k) => { const L = list.boulder.filter((_, i) => i % 2 === k);
    instanced(g, rockMat, L.length, (i) => { const [x, z, h, w, d, yaw] = L[i]; Pv.set(x, y0, z); yawOnly(yaw); Sv.set(w, h, d); }, `desert-boulder-${k}`); });

  // ---- Joshua trees: four shapes; bark grey-brown, the heads dark olive ----
  const joshMat = basic();
  joshMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), t = tone(), leaf = attribute('aKind', 'float');
    const alb = mix(mix(vec3(0.3, 0.26, 0.2), vec3(0.38, 0.33, 0.26), t), mix(vec3(0.2, 0.25, 0.1), vec3(0.28, 0.32, 0.14), t), leaf);
    return fog(lit(alb, N), P); })();
  const joshuas = [joshuaGeo(R), joshuaGeo(R), joshuaGeo(R), joshuaGeo(R)];
  joshuas.forEach((g, k) => { const L = list.joshua.filter((j) => j[4] % 4 === k);
    instanced(g, joshMat, L.length, (i) => { const [x, z, h, yaw] = L[i]; Pv.set(x, y0, z); yawOnly(yaw); Sv.set(h, h, h); }, `desert-joshua-${k}`); });

  // ---- the plant: the tower, the receiver near its top, a red light over it by night ----
  const [towerH] = S.m('tower', 'h'), [recH] = S.m('tower', 'receiver'), [footR] = S.m('tower', 'foot'), [topR] = S.m('tower', 'top');
  const recTop = towerH - 4, recBot = recTop - recH;
  const towerMat = basic();
  towerMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), y = P.y.sub(y0);
    const conc = vec3(0.45, 0.43, 0.4).mul(float(0.9).add(mx_noise_float(P.mul(0.07)).mul(0.08)));
    const rec = smoothstep(recBot - 1, recBot + 1, y).mul(step(y, recTop)), hot = vec3(4.0, 3.4, 2.4).mul(T.oSun > 0 ? 1.4 : 0.08);
    const beacon = step(towerH - 1.5, y).mul(T.night >= 0.3 ? 1 : 0);
    return fog(lit(conc, N).add(hot.mul(rec)).add(vec3(3, 0.15, 0.08).mul(beacon)), P); })();
  const towerGeo = new THREE.CylinderGeometry(topR, footR, towerH, 24, 1).translate(0, towerH / 2, 0); geos.push(towerGeo);
  const tower = new THREE.Mesh(towerGeo, towerMat); tower.position.set(plant.x, y0, plant.z); tower.name = 'desert-tower'; group.add(tower);

  // ---- the heliostats: each mirror's normal half way between the sun and the receiver (by night stowed face up), on its post ----
  const [mW] = S.m('heliostat', 'w'), [mH] = S.m('heliostat', 'h'), [pivot] = S.m('heliostat', 'pivot'), [postD] = S.m('heliostat', 'post');
  const aim = new THREE.Vector3(), sunV = toSunV.clone().normalize(), Nm = new THREE.Vector3();
  const mirrorMat = basic();
  mirrorMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), V = normalize(P.sub(cameraPosition)), Rv = reflect(V, N);
    const glass = skyOf(vec3(Rv.x, Rv.y.abs(), Rv.z)).mul(0.85).add(sunCol.mul(pow(dot(Rv, toSun).max(0), float(60)).mul(6)));
    return fog(select(normalLocal.z.greaterThan(0.5), glass, lit(vec3(0.3, 0.3, 0.32), N)), P); })();
  const mirrorGeo = new THREE.BoxGeometry(1, 1, 1), MIRROR_D = 0.15;   // its face is +z; the panel and its frame 0.15 m deep
  instanced(mirrorGeo, mirrorMat, list.field.length, (i) => { const [x, z] = list.field[i];
    if (night || T.oSun <= 0) Nm.copy(UP); else { aim.set(plant.x - x, y0 + (recBot + recTop) / 2 - pivot, plant.z - z).normalize(); Nm.copy(aim).add(sunV).normalize(); }
    Qn.setFromUnitVectors(ZF, Nm); Pv.set(x, y0 + pivot, z); Sv.set(mW, mH, MIRROR_D); }, 'desert-heliostats');
  const steelMat = basic();
  steelMat.colorNode = Fn(() => fog(lit(vec3(0.42, 0.42, 0.44), normalize(normalWorld)), positionWorld))();
  const postGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1).translate(0, 0.5, 0);
  instanced(postGeo, steelMat, list.field.length, (i) => { const [x, z] = list.field[i]; Pv.set(x, y0, z); Qn.identity(); Sv.set(postD, pivot, postD); }, 'desert-posts');
  // the plant's fence: its posts (the wire is left out: a strand a few mm thick would only flicker at these distances)
  const fenceGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 5, 1).translate(0, 0.5, 0), [fpH] = S.m('fencePost', 'h');
  instanced(fenceGeo, steelMat, list.fence.length, (i) => { const [x, z] = list.fence[i]; Pv.set(x, y0, z); Qn.identity(); Sv.set(0.1, fpH, 0.1); }, 'desert-fence');

  // ---- the mesas: layered red rock, 2.6-6.4 km out, flat tops a little paler ----
  const mesaMat = basic();
  mesaMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), st = TSL.fract(P.y.div(11).add(mx_noise_float(P.mul(0.012)).mul(0.8)));
    const alb = mix(vec3(0.62, 0.32, 0.18), vec3(0.75, 0.48, 0.3), smoothstep(0.3, 0.7, st)).mul(select(N.y.greaterThan(0.5), float(0.9), float(1)));
    return fog(lit(alb, N), P); })();
  const mesaGeo = new THREE.CylinderGeometry(0.42, 0.5, 1, 9, 1).translate(0, 0.5, 0), mesas = [];
  for (let i = 0; i < 26; i++) { const a = R() * Math.PI * 2, r = 2600 + R() * 3800, w = S.pick('mesa', 'w', R()), h = S.pick('mesa', 'h', R());
    mesas.push([r * Math.cos(a), r * Math.sin(a), w, h, w * (0.6 + R() * 0.8), R() * 3]); }
  instanced(mesaGeo, mesaMat, mesas.length, (i) => { const [x, z, w, h, d, yaw] = mesas[i]; Pv.set(x, y0, z); yawOnly(yaw); Sv.set(w, h, d); }, 'desert-mesas');

  scene.add(group);
  let tris = 0; group.traverse((o) => { if (!o.isMesh) return; const g = o.geometry, t = (g.index ? g.index.count : g.attributes.position.count) / 3; tris += t * (o.isInstancedMesh ? o.count : 1); });
  const info = { seed, keep, CL: S.CL, creosote: list.creosote.length, joshua: list.joshua.length, boulders: list.boulder.length, fence: list.fence.length,
    heliostats: list.field.length, mesas: mesas.length, towerM: +towerH.toFixed(1), mirrorM: [+mW.toFixed(1), +mH.toFixed(1)], tris: Math.round(tris),
    plant: { x: Math.round(plant.x), z: Math.round(plant.z), r: Math.round(plant.r) }, ms: +(performance.now() - t0).toFixed(1) };
  const dispose = () => { group.removeFromParent(); groundGeo.dispose(); geos.forEach((g) => g.dispose()); owned.forEach((m) => m.dispose()); if (scene.backgroundNode) scene.backgroundNode = prevBg || null; };
  return { group, info, dispose };
}
