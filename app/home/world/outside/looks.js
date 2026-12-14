// looks.js (L365 part 7a, C, LOOKS ONLY, scratch branch c-l365-outside; nothing here is in the product until he picks): THE SHOWROOM'S OUTSIDE, four
// looks to pick from or mix, seen through the car park's open sides from B's idle cameras (idleshots.js, the four shots marked out).
// His 01:06: "from the windows it should look INSANE. GO ALL IN FROM THE PERSPECTIVES OF THE IDLE CAMERAS"; his 01:10: a solarpunk-brutalist racing city.
//   skyways  ribbons high over a low green city on piers                     (racing city 1)
//   weave    ribbons threading between towers at many heights, one spiral    (racing city 2)
//   water    a causeway on the water, an arching bridge, a cut through a headland, a city across the bay (racing city 3)
//   desert   no track: a high desert, a heliostat field round a power tower, mesas and ranges (the contrast)
// THE RIBBONS ARE THE BUILDER'S: each is a track document (tracks.js, written by author.cjs from the panel's own words) meshed here by the builder's own
// code (src/core/adapter.js toPath, src/geom/mesh.js buildMesh, loaded through app/lib/cjs.js), drawn the way app/preview/batches.js reads a mesh: one
// batch per node, its arrays as made, the node's row-vector matrix. The piers, towers, rocks and land are hand-made; the road never is.
// Cheap by design (research/showroom_outside_2026-12-14.md): a sky shader with a 2D cloud dome, height-scaled fog to the sky's own horizon colour as the
// depth cue, instanced boxes with hash-per-window shading, lights as emission (no light objects), all self-lit basic materials.
//   ?outside=<look>&tod=noon|dusk|night   the look and the time set by hand (O's clock, o-l365-daynight, was not on origin when these were made)
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { TRACKS } from './tracks.js';
const { Fn, float, vec2, vec3, positionWorld, positionWorldDirection, cameraPosition, normalize, normalWorld, dot, abs, fract, floor, sin, length, smoothstep,
  mix, pow, hash, mx_noise_float, atan, exp, max, min, select, attribute, step, instanceIndex, frontFacing, reflect } = TSL;

export const LOOKS = {
  skyways: { name: 'Skyways', line: 'racing ribbons high over a low green city on concrete piers, crossing at different heights' },
  weave: { name: 'The weave', line: 'ribbons threading between terraced towers at many heights, banked, one spiralling up round a tower' },
  water: { name: 'Water and the cut', line: 'a causeway skimming the bay, a ribbon arching 100 m over it, one through a cut in a headland, the city across the water' },
  desert: { name: 'High desert', line: 'no track: a heliostat field round a glowing power tower, mesas and far ranges, the clearest night sky' },
};
// the times, set by hand: the sun's height (LAT 45 as O's daylight.js, 14 December: about 22 deg at noon), the room's sun and air, and the outside's sky
export const TODS = {
  noon: { el: 22, sunCol: [1.0, 0.9, 0.78], I: 4.2, air: 0.016, car: 1.5, amb: 0.12, bounce: 1, haze: 1,
    zen: [0.13, 0.27, 0.62], hor: [0.55, 0.65, 0.8], horSun: [0.85, 0.82, 0.76], glow: [1, 0.92, 0.8], disc: 30, fogK: 0.00032,
    oSun: 2.6, oAmb: [0.42, 0.48, 0.58], cLit: [1.05, 1.03, 1.0], cShade: [0.52, 0.58, 0.7], night: 0, lit: 0.04 },
  dusk: { el: 3, sunCol: [1.0, 0.5, 0.24], I: 3.0, air: 0.03, car: 1.2, amb: 0.07, bounce: 0.7, haze: 0.75,
    zen: [0.06, 0.1, 0.25], hor: [0.32, 0.28, 0.4], horSun: [1.0, 0.42, 0.16], glow: [1, 0.5, 0.22], disc: 22, fogK: 0.00038,
    oSun: 1.5, oAmb: [0.2, 0.19, 0.27], cLit: [1.1, 0.55, 0.3], cShade: [0.24, 0.2, 0.3], night: 0.45, lit: 0.28 },
  night: { el: 11, sunCol: [0, 0, 0], I: 0, air: 0, car: 0, amb: 0.03, bounce: 0, haze: 0.22,
    zen: [0.0025, 0.004, 0.011], hor: [0.018, 0.02, 0.032], horSun: [0.018, 0.02, 0.032], glow: [0, 0, 0], disc: 0, fogK: 0.00036,
    oSun: 0, oAmb: [0.018, 0.02, 0.03], cLit: [0, 0, 0], cShade: [0, 0, 0], night: 1, lit: 0.62 },
};
const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
export const OUT = LOOKS[Q.get('outside')] ? Q.get('outside') : null;
export const TOD = TODS[Q.get('tod')] ? Q.get('tod') : null;
// pass 2 (his 02:20, the high desert as the base, elements added one at a time; the ribbons wait for the real tracks): &city=1 adds the far city
export const CITY = Q.get('city') === '1';
export const todOf = () => (TOD ? TODS[TOD] : null);
// the sun's travel for a height, on the room's own bearing (in through the -z side and a little -x, as the room's SUN)
export function sunTravel(el) { const h = Math.hypot(0.41, 0.89), e = el * Math.PI / 180; return new THREE.Vector3(0.41 / h * Math.cos(e), -Math.sin(e), 0.89 / h * Math.cos(e)); }

// a seeded random, the room's kind
const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const v3 = (a) => vec3(a[0], a[1], a[2]);

// THE RIBBONS: the documents through the builder's own code, loaded once through cjs.js
let geomP = null;
async function geomCode() {
  if (!geomP) geomP = (async () => {
    if (typeof window.loadCjs !== 'function') await new Promise((res, rej) => { const s = document.createElement('script'); s.src = new URL('../../../lib/cjs.js', import.meta.url).href; s.onload = res; s.onerror = () => rej(new Error('outside: app/lib/cjs.js did not load')); document.head.append(s); });
    const root = new URL('../../../../', import.meta.url), get = async (p) => { const r = await fetch(new URL(p, root)); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.text(); };
    // as app/index.html startCore: the core reaches tools/piecewise.cjs, whose command-line half requires fs and path, given the exporter's in-memory shim
    const shim = (await window.loadCjs('app/export/node-shim.js', get)).createShim();
    return window.loadCjs('app/home/world/outside/geom.cjs', get, { builtins: shim.builtins, globals: { Buffer: shim.Buffer } });
  })();
  return geomP;
}
// one ribbon: the document's path and mesh, its batches merged into one geometry in the room (the node's row-vector matrix, then where it stands);
// attribute rd = (u across m, s along m, half width m). Also its path samples in the room, for the piers and the towers' clearances.
function ribbonGeometry(G, t) {
  const { segments, path } = G.AD.toPath(t.doc, { step: 4, segM: 4 }), mesh = G.MESH.buildMesh(path, segments, { lean: true });
  const c = Math.cos(t.place.yaw), s = Math.sin(t.place.yaw), at = (x, y, z) => [x * c + z * s + t.place.x, y + t.place.y, -x * s + z * c + t.place.z];
  const kids = mesh.scene.root.children; let nv = 0, ni = 0;
  for (const node of kids) { const m = node.children[0]; nv += m.positions.length / 3; ni += m.indices.length; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), R = new Float32Array(nv * 3), I = new Uint32Array(ni);
  let half = 0; for (const node of kids) { const m = node.children[0]; for (let i = 0; i < m.positions.length; i += 3) half = Math.max(half, Math.abs(m.positions[i])); }
  let v0 = 0, i0 = 0;
  for (let k = 0; k < kids.length; k++) {
    const node = kids[k], m = node.children[0], M = node.matrix, cell = mesh.cells[k], s0 = cell && Number.isFinite(cell.s0) ? cell.s0 : 0;
    for (let i = 0, n = m.positions.length / 3; i < n; i++) {
      const x = m.positions[3 * i], y = m.positions[3 * i + 1], z = m.positions[3 * i + 2];
      const w = at(x * M[0] + y * M[4] + z * M[8] + M[12], x * M[1] + y * M[5] + z * M[9] + M[13], x * M[2] + y * M[6] + z * M[10] + M[14]);
      const nx = m.normals[3 * i], ny = m.normals[3 * i + 1], nz = m.normals[3 * i + 2];
      const wn = [nx * M[0] + ny * M[4] + nz * M[8], nx * M[1] + ny * M[5] + nz * M[9], nx * M[2] + ny * M[6] + nz * M[10]];
      P.set(w, 3 * (v0 + i)); N.set([wn[0] * c + wn[2] * s, wn[1], -wn[0] * s + wn[2] * c], 3 * (v0 + i));
      R.set([m.uvs[2 * i] * 10, s0 + m.uvs[2 * i + 1] * 10, half], 3 * (v0 + i));
    }
    for (let j = 0; j < m.indices.length; j++) I[i0 + j] = m.indices[j] + v0;
    v0 += m.positions.length / 3; i0 += m.indices.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('rd', new THREE.BufferAttribute(R, 3));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  const samples = path.samples.map((q) => { const w = at(q.pos[0], q.pos[1], q.pos[2]); return { p: w, yaw: Math.atan2(q.T[0], q.T[2]) + t.place.yaw, pitch: Math.asin(Math.max(-1, Math.min(1, q.T[1]))), s: q.s }; });
  return { g, samples, half, lengthM: path.lengthM, tris: ni / 3 };
}

// ---- the build: the sky (scene.backgroundNode) and the outside's meshes, for one look at one time ----
export async function buildOutside(look, { scene, toSun: toSunV, tod }) {
  const t0 = performance.now(), T = tod, R = rng({ skyways: 11, weave: 23, water: 37, desert: 51 }[look]);
  const toSun = vec3(toSunV.x, toSunV.y, toSunV.z), sunCol = v3(T.sunCol), night = T.night >= 1, group = new THREE.Group(); group.name = 'outside';
  const cityGlow = look === 'desert' ? [0.05, 0.035, 0.03] : look === 'water' ? [0.34, 0.2, 0.1] : [0.22, 0.2, 0.16];
  // THE SKY: zenith to horizon, warmer toward the sun, its glow and disc; a 2D cloud dome; by night stars and the city's glow low on it and under the clouds
  const horOf = (d) => { const sunSide = pow(dot(d, toSun).mul(0.5).add(0.5), float(4)); let h = mix(v3(T.hor), v3(T.horSun), sunSide);
    if (T.night > 0) h = h.add(v3(cityGlow).mul(T.night).mul(exp(d.y.max(0).mul(-14)))); return h; };
  const skyOf = Fn(([d]) => {
    const el = d.y, cs = dot(d, toSun).max(0);
    let c = mix(horOf(d), v3(T.zen), pow(smoothstep(0.0, 0.55, el), float(0.7)));
    if (T.I > 0) c = c.add(v3(T.glow).mul(pow(cs, float(9)).mul(0.55).add(pow(cs, float(90)).mul(1.4)))).add(v3(T.glow).mul(smoothstep(0.99975, 0.9999, cs).mul(T.disc)));
    // the cloud dome: one layer of fbm on a plane overhead, fading into the horizon's haze
    const q = vec2(d.x, d.z).div(el.max(0.0).add(0.09)).mul(0.55), n = mx_noise_float(vec3(q.mul(1.1), 1.7)).mul(0.55).add(mx_noise_float(vec3(q.mul(2.7), 4.1)).mul(0.3)).add(mx_noise_float(vec3(q.mul(6.3), 8.3)).mul(0.15));
    const cover = smoothstep(look === 'desert' ? 0.38 : 0.16, look === 'desert' ? 0.62 : 0.5, n).mul(smoothstep(0.01, 0.12, el)).mul(look === 'water' ? 1.0 : 0.85);
    const edge = smoothstep(0.5, 0.2, n).mul(pow(cs, float(3)));
    let cl = night ? v3(cityGlow).mul(0.9).add(0.004) : mix(v3(T.cShade), v3(T.cLit), cs.mul(0.6).add(0.4)).add(v3(T.glow).mul(edge).mul(0.8));
    c = mix(c, cl, cover);
    if (night) {   // stars: a cell hash on the direction, thinned toward the glow; the desert's sky also has the Milky Way's band
      const g = floor(d.mul(380).add(1000)), h1 = hash(g.x.add(hash(g.y.add(hash(g.z).mul(977))).mul(1213))), tw = hash(g.x.mul(3).add(g.z).add(91));
      const starK = look === 'desert' ? 1.0 : 0.45;
      c = c.add(vec3(0.9, 0.92, 1.0).mul(step(0.9965, h1).mul(tw.mul(0.9).add(0.1)).mul(smoothstep(0.03, 0.25, el)).mul(starK).mul(float(1).sub(cover))));
      if (look === 'desert') { const band = exp(abs(dot(d, normalize(vec3(0.3, 0.55, -0.78)))).mul(-9)).mul(mx_noise_float(d.mul(9)).mul(0.5).add(0.6));
        c = c.add(vec3(0.05, 0.05, 0.065).mul(band).mul(smoothstep(0.02, 0.3, el)).mul(float(1).sub(cover))); }
    }
    return c;
  });
  // the far skyline, painted: the city past the meshes (or the ranges, in the desert) on the horizon, in the fog's colour; by night its windows
  const az = (d) => atan(d.z, d.x);
  const farBand = Fn(([d, c]) => {
    const el = d.y, a = az(d);
    if (look === 'desert') {
      const r1 = mx_noise_float(vec3(a.mul(3.1), 2.0, 0)).mul(0.5).add(0.5).mul(0.045).add(mx_noise_float(vec3(a.mul(11), 5.0, 0)).mul(0.008)).add(0.004);
      const r2 = mx_noise_float(vec3(a.mul(5.3), 9.0, 0)).mul(0.5).add(0.5).mul(0.028).add(mx_noise_float(vec3(a.mul(19), 3.0, 0)).mul(0.005)).sub(0.002);
      const h = horOf(d), far = mix(h, v3(T.zen), 0.25).mul(night ? 0.4 : 0.82), near = mix(h, vec3(0.32, 0.2, 0.15).mul(T.oSun * 0.25 + 0.15), night ? 0.85 : 0.45);
      if (!CITY) return select(el.lessThan(r2), near, select(el.lessThan(r1), far, c));
      // PASS 2, STEP 3: THE FAR CITY, painted on the horizon past every track (so no track can meet it): two haze layers in two stretches of the
      // horizon, one opposite the sun and one beside the tower; the far layer taller and paler, the near one lower and darker, grouped by value with
      // the ranges they replace; no window grid: at dusk and night only points of light, and the city's glow low on the sky over it
      const sector = (a0, w) => { const da = abs(atan(sin(a.sub(a0)), TSL.cos(a.sub(a0)))); return smoothstep(w, w * 0.55, da); };
      const m = max(sector(1.31, 0.75), sector(-1.66, 0.42)), prof = pow(m, float(0.7));
      const kA = floor(a.mul(1400 / (2 * Math.PI)).add(2000)), hA = pow(hash(kA.add(11)), float(2.2)).mul(0.03).add(0.007).mul(prof).mul(step(0.12, hash(kA.add(5))));
      const kB = floor(a.mul(700 / (2 * Math.PI)).add(2000)), hB = pow(hash(kB.add(29)), float(1.8)).mul(0.016).add(0.003).mul(prof);
      const cA = mix(h, far, 0.5), cB = mix(h, far, 0.92).mul(0.92);
      let sky = c.add(vec3(0.34, 0.19, 0.09).mul(m).mul(T.night).mul(exp(el.max(0).mul(-24))).mul(step(0, el)));
      let out = select(el.lessThan(r2), near, select(el.lessThan(hB.sub(0.001)), cB, select(el.lessThan(hA), cA, select(el.lessThan(r1.mul(float(1).sub(m))), far, sky))));
      if (T.night > 0) { const pc = floor(vec2(a.mul(16000), el.mul(5200)).add(60000)), on = step(1 - 0.07 * T.night, hash(pc.x.add(hash(pc.y).mul(7919))));
        const inA = step(el, hA).mul(step(hB.sub(0.001), el)), inB = step(el, hB.sub(0.001)).mul(step(r2, el));
        out = out.add(vec3(1.0, 0.74, 0.44).mul(on).mul(inA.mul(0.9).add(inB.mul(1.7))).mul(T.night)); }
      return out;
    }
    const C = 520, k = floor(a.mul(C / (2 * Math.PI)).add(600)), hgt = pow(hash(k.add(7)), float(2.4)).mul(look === 'weave' ? 0.05 : 0.03).add(0.004).mul(step(0.18, hash(k.add(63))));
    const h = horOf(d), body = mix(h, v3(T.zen), 0.15).mul(night ? 0.55 : 0.78);
    let b = body;
    if (T.night > 0) { const w = floor(vec2(a.mul(9000), el.mul(2600)).add(40000)), on = step(1 - T.lit * 0.55, hash(w.x.add(hash(w.y).mul(4513))));
      b = b.add(vec3(1.0, 0.72, 0.42).mul(on).mul(0.5 * T.night)); }
    return select(el.lessThan(hgt), b, c);
  });
  scene.backgroundNode = Fn(() => { const d = normalize(positionWorldDirection); return farBand(d, skyOf(d)); })();

  // THE FOG: toward the horizon's colour in the eye's direction, thinner with height (an exponential height fog's shape)
  const fog = (col, P) => { const v = P.sub(cameraPosition), dist = length(v), d = v.div(dist), hK = exp(max(P.y, cameraPosition.y).max(0).mul(-1 / 260));
    return mix(col, horOf(d).mul(night ? 1.0 : 0.92), float(1).sub(exp(dist.mul(-T.fogK).mul(hK)))); };
  // the outside's light: the sun as a Lambert term, the sky as an ambient that is brighter on what faces up
  const lit = (alb, N, k = 1) => alb.mul(v3(T.oAmb).mul(N.y.mul(0.35).add(0.65)).add(sunCol.mul(T.oSun * k).mul(dot(N, toSun).max(0))));
  const basic = (side = THREE.FrontSide) => { const m = new THREE.MeshBasicNodeMaterial({ side }); m.setupEnvironment = () => null; return m; };
  const concreteAt = (P, tone) => vec3(0.45, 0.43, 0.4).mul(float(0.82).add(tone.mul(0.3)).add(mx_noise_float(P.mul(0.07)).mul(0.08)));
  const stat = { ribbons: 0, ribbonKm: 0, ribbonTris: 0, towers: 0, piers: 0, rocks: 0, heliostats: 0 };

  // ---- the ground: city land, desert, or a quay and the water ----
  const groundMat = basic();
  groundMat.colorNode = Fn(() => {
    const P = positionWorld, r = length(P.xz), up = vec3(0, 1, 0);
    let c;
    if (look === 'desert') {
      const n = mx_noise_float(vec3(P.xz.mul(0.004), 1)).mul(0.5).add(0.5), rip = mx_noise_float(vec3(P.x.mul(0.05), P.z.mul(0.012), 3)).mul(0.06);
      c = lit(mix(vec3(0.58, 0.38, 0.24), vec3(0.72, 0.55, 0.38), n).add(rip).mul(float(1).sub(step(0.55, mx_noise_float(vec3(P.xz.mul(0.03), 7))).mul(0.25))), up);
    } else {
      const blocks = vec2(fract(P.x.div(96)), fract(P.z.div(96))), street = max(smoothstep(0.13, 0.09, blocks.x), smoothstep(0.13, 0.09, blocks.y)).mul(smoothstep(900, 300, r).mul(0.7).add(0.3));
      const park = smoothstep(0.1, 0.4, mx_noise_float(vec3(P.xz.mul(0.0035), 2)));
      const plaza = float(1).sub(smoothstep(110, 160, r)), lawn = mix(vec3(0.13, 0.22, 0.08), vec3(0.2, 0.29, 0.11), mx_noise_float(vec3(P.xz.mul(0.02), 4)).mul(0.5).add(0.5));
      let alb = mix(mix(vec3(0.3, 0.3, 0.28), vec3(0.16, 0.26, 0.11), park), vec3(0.11, 0.11, 0.115), street.mul(float(1).sub(plaza)));
      alb = mix(alb, lawn, plaza);
      c = lit(alb, up);
      if (T.night > 0) c = c.add(vec3(1.0, 0.62, 0.3).mul(street).mul(float(1).sub(plaza)).mul(0.22 * T.night).mul(step(0.4, hash(floor(P.x.div(96)).add(floor(P.z.div(96)).mul(131)).add(30000)))));
      if (look === 'water') {   // the quay, then the bay: the sky in a rippled mirror, the sun's glitter, by night the city's lights drawn down the water
        const V = normalize(P.sub(cameraPosition)), w1 = mx_noise_float(vec3(P.x.mul(0.06), P.z.mul(0.02), 0.5)), w2 = mx_noise_float(vec3(P.x.mul(0.02), P.z.mul(0.07), 3.5));
        const Nw = normalize(vec3(w1.mul(0.06), 1, w2.mul(0.06))), Rv = reflect(V, Nw), fr = pow(float(1).sub(dot(Nw, V.negate()).max(0)), float(4)).mul(0.9).add(0.04);
        let wc = mix(vec3(0.02, 0.05, 0.06).mul(T.oSun * 0.3 + 0.1), skyOf(vec3(Rv.x, Rv.y.abs(), Rv.z)), fr);
        if (T.I > 0) wc = wc.add(sunCol.mul(pow(dot(Rv, toSun).max(0), float(400)).mul(30)));
        if (T.night > 0) { const k = floor(az(V).mul(2400).add(9000)), streak = step(0.72, hash(k)).mul(smoothstep(0.0, -0.03, V.y)).mul(smoothstep(-0.25, -0.01, V.y));
          wc = wc.add(vec3(1.0, 0.65, 0.35).mul(streak).mul(w1.abs().mul(1.4)).mul(0.6 * T.night)); }
        c = select(r.lessThan(150), c, wc);
      }
    }
    return fog(c, P);
  })();
  const ground = new THREE.Mesh(new THREE.CircleGeometry(9000, 96).rotateX(-Math.PI / 2), groundMat); ground.position.y = look === 'water' ? -0.6 : -0.3; ground.renderOrder = -1; group.add(ground);

  // ---- instancing ----
  const M4 = new THREE.Matrix4(), Qn = new THREE.Quaternion(), E = new THREE.Euler(), Pv = new THREE.Vector3(), Sv = new THREE.Vector3();
  const instanced = (geo, mat, list) => { const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); list.forEach((b, i) => { Qn.setFromEuler(E.set(b[7] || 0, b[6] || 0, b[8] || 0, 'YXZ')); im.setMatrixAt(i, M4.compose(Pv.set(b[0], b[1], b[2]), Qn, Sv.set(b[3], b[4], b[5]))); });
    im.count = list.length; im.frustumCulled = false; group.add(im); return im; };
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);

  // ---- the ribbons ----
  const ribbons = [], occ = new Map(), CELL = 40, key = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  if (TRACKS[look]) {
    const G = await geomCode();
    for (const t of TRACKS[look]) { const r = ribbonGeometry(G, t); ribbons.push(r); stat.ribbons++; stat.ribbonKm += r.lengthM / 1000; stat.ribbonTris += r.tris;
      for (const q of r.samples) { const k = key(q.p[0], q.p[2]); if (!occ.has(k)) occ.set(k, []); occ.get(k).push([q.p[0], q.p[1], q.p[2], r.half]); } }
    const edgeCol = look === 'water' ? [0.35, 0.85, 1.0] : look === 'weave' ? [1.0, 0.45, 0.85] : [0.45, 1.0, 0.6];
    const rmat = basic(THREE.DoubleSide);
    rmat.colorNode = Fn(() => {
      const P = positionWorld, rd = attribute('rd', 'vec3'), u = rd.x, s = rd.y, hw = rd.z, au = abs(u), N = normalize(normalWorld);
      // the road: asphalt, white edge lines, a dashed centre line, red and white kerbs at the edges
      const asph = vec3(0.075, 0.075, 0.08).mul(mx_noise_float(vec3(P.xz.mul(0.4), 1)).mul(0.12).add(1));
      const line = step(hw.sub(1.05), au).mul(step(au, hw.sub(0.75))), dash = step(au, 0.12).mul(step(fract(s.div(12)), 0.5));
      const kerb = step(hw.sub(0.6), au), kc = select(fract(s.div(3)).lessThan(0.5), vec3(0.7, 0.08, 0.06), vec3(0.75, 0.75, 0.72));
      let top = mix(mix(asph, vec3(0.8, 0.8, 0.78), max(line, dash)), kc, kerb);
      top = lit(top, N);
      const under = lit(concreteAt(P, float(0.5)).mul(0.8), N.negate()).mul(0.75);
      let c = select(dot(N, cameraPosition.sub(P)).greaterThan(0), top, under);   // the builder's normals point up off the road: whichever side the eye is on
      if (T.night > 0) {   // by night the ribbon is its lights: edge strips both sides, traffic in both lanes (white toward, red away)
        const strip = step(hw.sub(0.35), au).mul(T.night), lane = abs(au.sub(hw.mul(0.5))), carK = floor(s.div(7)).add(floor(hw.mul(13)).mul(977)).add(4000);
        const car = step(0.93, hash(carK.add(select(u.greaterThan(0), float(0), float(500))))).mul(step(lane, 1.0)).mul(step(fract(s.div(7)), 0.35)).mul(T.night);
        c = c.add(v3(edgeCol).mul(strip).mul(2.2)).add(select(u.greaterThan(0), vec3(2.4, 2.3, 2.0), vec3(2.2, 0.1, 0.05)).mul(car));
      }
      return fog(c, P);
    })();
    for (const r of ribbons) { const m = new THREE.Mesh(r.g, rmat); m.frustumCulled = false; group.add(m); }
    // the piers: a concrete column under the deck every 64 m where it stands above the land or water, with a crosshead across the deck
    const piers = [], heads = [], base = look === 'water' ? -0.6 : -0.3;
    for (const r of ribbons) { let next = 0; for (const q of r.samples) { if (q.s < next) continue; next = q.s + 64; const h = q.p[1] - 0.9 - base; if (h < 5) continue;
      if (look === 'water' && Math.hypot(q.p[0], q.p[2]) < 150) continue;
      piers.push([q.p[0], base, q.p[2], 2.2, h, 3.4, q.yaw]); heads.push([q.p[0], q.p[1] - 2.2, q.p[2], r.half * 2 - 1, 1.4, 3.6, q.yaw]); } }
    const pmat = basic(); pmat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld); return fog(lit(concreteAt(P, hash(float(instanceIndex).add(30))), N), P); })();
    // the deck's girder: a concrete box under the road every 8 m (the road is the builder's; this is the structure it stands on, as the piers are)
    // its sides carry the racing city's marks, seen from below: the deck's lit edge strip on top, red and white kerb blocks under it
    const gmat = basic(); gmat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), Lp = TSL.positionLocal, side = step(N.y.abs(), 0.5).mul(step(Lp.x.abs(), 0.45).oneMinus());
      const strip = step(0.84, Lp.y).mul(side), kerb = step(0.5, Lp.y).mul(step(Lp.y, 0.84)).mul(side), kc = select(fract(Lp.z.mul(2)).lessThan(0.5), vec3(0.72, 0.1, 0.07), vec3(0.8, 0.8, 0.77));
      let c = lit(mix(mix(concreteAt(P, float(0.55)), kc, kerb), vec3(0.85, 0.85, 0.82), strip), N);
      if (T.night > 0) c = c.add(v3(edgeCol).mul(strip).mul(2.6 * T.night)).add(kc.mul(kerb).mul(0.12 * T.night));
      return fog(c, P); })();
    const girders = []; for (const r of ribbons) for (let k = 0; k < r.samples.length; k += 2) { const q = r.samples[k];
      girders.push([q.p[0], q.p[1] - 2.75, q.p[2], r.half * 2 - 3.2, 2.5, 8.8, q.yaw, -q.pitch]); }
    instanced(box, pmat, piers); instanced(box, pmat, heads); instanced(box, gmat, girders); stat.piers = piers.length; stat.girders = girders.length;
  }
  // does a box at (x, z), half size hs, up to height h, stand clear of every ribbon (in plan, with room, wherever the ribbon is below its top)?
  const clear = (x, z, hs, h, pad = 8) => { const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), reach = Math.ceil((hs + 20 + pad) / CELL);
    for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) for (const q of occ.get(`${cx + i},${cz + j}`) || []) {
      if (q[1] - 3 > h + 6) continue; if (Math.hypot(q[0] - x, q[2] - z) < hs * 1.42 + q[3] + pad) return false; }
    return true; };

  // ---- the city: terraced concrete blocks with planted ledges and roofs, windows by a hash per window, lit by night ----
  const towerMat = (accent) => { const m = basic(); m.colorNode = Fn(() => {
    const P = positionWorld, N = normalize(normalWorld), id = hash(float(instanceIndex).add(17)), id2 = hash(float(instanceIndex).add(311));
    const hz = P.x.mul(N.z.negate()).add(P.z.mul(N.x)), bay = hz.div(3.2), fl = P.y.div(3.6), fu = fract(bay), fv = fract(fl);
    const side = step(N.y.abs(), 0.5), win = step(0.07, fu).mul(step(0.3, fv)).mul(step(fv, 0.84)).mul(side);   // ribbon glazing between the fins
    const fin = step(fu, 0.07).mul(side), slab = step(fv, 0.1).mul(side);   // a deep fin each bay and the floor slab's edge: the brutalist grain
    const ledge = step(fv, 0.16).mul(step(0.62, fract(floor(fl).div(3).add(id)))).mul(side).mul(step(0.3, id));   // a planted terrace every third floor
    const forest = smoothstep(0.18, 0.32, mx_noise_float(P.mul(0.045).add(id.mul(40)))).mul(side).mul(step(0.45, id2));   // a vertical forest's patches
    const roof = step(0.5, N.y), green = mix(vec3(0.1, 0.21, 0.06), vec3(0.24, 0.36, 0.1), mx_noise_float(P.mul(0.25)).mul(0.5).add(0.5));
    const conc = concreteAt(P, id).mul(float(1).sub(fin.mul(0.3)).sub(slab.mul(0.12)));
    const glassDay = mix(vec3(0.03, 0.04, 0.05), horOf(normalize(vec3(N.x, 0.12, N.z))).mul(0.45), 0.5).mul(id2.mul(0.2).add(0.9));
    const gr = max(max(ledge, forest), roof.mul(step(0.2, id)));
    let c = lit(mix(mix(conc, glassDay, win), green, gr), N);
    c = c.mul(smoothstep(-2, 30, P.y).mul(0.35).add(0.65));
    if (T.night > 0) { const wk = floor(bay).add(floor(fl).mul(733)).add(id.mul(9000)).add(20000), on = step(1 - T.lit, hash(wk)), tint = hash(wk.add(55));
      c = c.add(mix(vec3(1.0, 0.68, 0.38), vec3(0.75, 0.85, 1.0), step(0.7, tint)).mul(win).mul(float(1).sub(gr)).mul(on).mul(1.25 * T.night));
      c = c.add(v3(accent).mul(ledge).mul(0.18 * T.night)); }
    return fog(c, P); })(); return m; };
  const towers = [];
  const addTower = (x, z, w, d, h, rot, tiers) => { let y = 0, ww = w, dd = d; for (let k = 0; k < tiers && h - y > 6; k++) { const hh = k === tiers - 1 ? h - y : (h - y) * (0.4 + 0.25 * R());
      towers.push([x, y, z, ww, hh, dd, rot]); y += hh; ww *= 0.72 + 0.12 * R(); dd *= 0.72 + 0.12 * R(); } };
  const beacons = [];
  if (look === 'skyways' || look === 'weave' || look === 'water') {
    const n = look === 'weave' ? 1700 : look === 'skyways' ? 2200 : 900;
    for (let i = 0; i < n; i++) {
      let r, a = R() * Math.PI * 2;
      if (look === 'water') r = 2300 + R() * 2600; else r = 260 + Math.pow(R(), 0.8) * (look === 'weave' ? 2200 : 3200);
      const x = r * Math.cos(a), z = r * Math.sin(a);
      let h, w = 22 + R() * 26, d = 22 + R() * 26;
      if (look === 'skyways') h = (r < 600 ? 8 : 12) + Math.pow(R(), 2.2) * (r > 1200 ? 140 : 45);
      else if (look === 'weave') { h = 35 + Math.pow(R(), 1.3) * 230 * Math.min(1, r / 500); w = 26 + R() * 22; d = w * (0.8 + R() * 0.4); }
      else h = 20 + Math.pow(R(), 1.6) * (Math.abs(((a * 180 / Math.PI + 360) % 360) - 230) < 50 ? 260 : 130);
      if (!clear(x, z, Math.max(w, d) / 2, h)) continue;
      addTower(x, z, w, d, h, look === 'weave' ? R() * 0.6 : 0, look === 'water' ? 2 : 3);
      if (h > 150) beacons.push([x, h, z, 2.4, 2.4, 2.4, 0]);
    }
    instanced(box, towerMat(look === 'weave' ? [1, 0.4, 0.8] : [0.5, 1, 0.6]), towers); stat.towers = towers.length;
  }
  // the spiral's tower (the weave): a drum the ribbon B2 winds round
  if (look === 'weave') { const b2 = ribbons[1]; if (b2) { let cx = 0, cz = 0, n = 0; for (const q of b2.samples) if (q.s > 270 && q.s < 870) { cx += q.p[0]; cz += q.p[2]; n++; }
    if (n) { cx /= n; cz /= n; const drum = basic(); drum.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld); return fog(lit(mix(concreteAt(P, float(0.4)), vec3(0.16, 0.3, 0.09), step(0.82, fract(P.y.div(7)))), N), P); })();
      const m = new THREE.Mesh(new THREE.CylinderGeometry(70, 76, 190, 48, 1).translate(0, 95, 0), drum); m.position.set(cx, -0.3, cz); group.add(m); beacons.push([cx, 190, cz, 3, 3, 3, 0]); } } }
  // the beacons on the tallest roofs: red by night, a dull red cap by day
  if (beacons.length) { const bm = basic(); bm.colorNode = Fn(() => fog(select(float(T.night).greaterThan(0.3), vec3(3.0, 0.15, 0.08), vec3(0.4, 0.08, 0.06)), positionWorld))(); instanced(box, bm, beacons); }

  // ---- the skyways' wind turbines on the far ground ----
  if (look === 'skyways') {
    const masts = [], blades = [], yawW = -0.4;
    for (let i = 0; i < 46; i++) { const a = R() * Math.PI * 2, r = 2600 + R() * 2400, x = r * Math.cos(a), z = r * Math.sin(a), h = 95 + R() * 30, spin = R() * Math.PI * 2;
      masts.push([x, -0.3, z, 3.6, h, 3.6, 0]);
      for (let b = 0; b < 3; b++) blades.push([x, h, z, 2.2, 58, 0.7, yawW, 0, spin + b * 2.094]); }
    const tm = basic(); tm.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld); return fog(lit(vec3(0.78, 0.79, 0.8), N), P); })();
    instanced(new THREE.CylinderGeometry(0.35, 0.5, 1, 8).translate(0, 0.5, 0), tm, masts); instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), tm, blades);
  }
  // ---- the cut: the headland the ribbon C3 passes through, rock walls either side of it and a land mass behind them ----
  if (look === 'water' && ribbons[2]) {
    const c3 = ribbons[2], rocks = [], mid = c3.lengthM * 0.34;   // the cut about 1.2 km out, the road running away into it
    for (const q of c3.samples) { if (Math.abs(q.s - mid) > 330 || (q.s % 16) > 4) continue; const Lx = Math.cos(q.yaw), Lz = -Math.sin(q.yaw);
      for (const side of [-1, 1]) for (let k = 0; k < 3; k++) { const hs = 14 + R() * 16, off = c3.half + 2.5 + hs + k * 34 + R() * 6, h = (k === 0 ? 34 : 46) + R() * 34 - Math.abs(q.s - mid) * 0.09;
        if (h < 8) continue; rocks.push([q.p[0] + side * Lx * off, -0.6, q.p[2] + side * Lz * off, hs * 2, h, hs * 2.2, q.yaw + (R() - 0.5) * 0.5]); } }
    const rm = basic(); rm.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), st = fract(P.y.div(4.5).add(mx_noise_float(P.mul(0.05)).mul(0.6)));
      const alb = mix(vec3(0.5, 0.38, 0.28), vec3(0.62, 0.5, 0.38), st).mul(mx_noise_float(P.mul(0.18)).mul(0.15).add(0.9)), cap = step(0.6, N.y);
      return fog(lit(mix(alb, vec3(0.16, 0.28, 0.09), cap), N), P); })();
    instanced(box, rm, rocks); stat.rocks = rocks.length;
  }
  // ---- the desert: the power tower and its heliostat field toward the sun's side, the mesas ----
  if (look === 'desert') {
    const fa = -116 * Math.PI / 180, fr = 1900, fx = fr * Math.cos(fa), fz = fr * Math.sin(fa), helio = [];
    for (let ring = 0; ring < 34; ring++) { const rr2 = 180 + ring * 26, n = Math.floor(2 * Math.PI * rr2 / 15);
      for (let i = 0; i < n; i++) { const a = (i + (ring % 2) * 0.5) / n * Math.PI * 2, x = fx + rr2 * Math.cos(a), z = fz + rr2 * Math.sin(a); if (Math.hypot(x, z) < 420) continue;
        helio.push([x, 2.2, z, 9, 6, 0.25, Math.atan2(fx - x, fz - z), -0.55 - 0.25 * (1 - ring / 34)]); } }
    const hm = basic(); hm.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), V = normalize(P.sub(cameraPosition)), Rv = reflect(V, N);
      const mirror = skyOf(vec3(Rv.x, Rv.y.abs(), Rv.z)).mul(0.85).add(sunCol.mul(pow(dot(Rv, toSun).max(0), float(60)).mul(6)));
      return fog(select(frontFacing, mirror, lit(vec3(0.3, 0.3, 0.32), N)), P); })(); hm.side = THREE.DoubleSide;
    instanced(box, hm, helio); stat.heliostats = helio.length;
    const tw = basic(); tw.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), rec = smoothstep(188, 192, P.y).mul(step(P.y, 222));
      const hot = vec3(4.0, 3.4, 2.4).mul(T.oSun > 0 ? 1.4 : 0.08), top = step(226, P.y).mul(step(0.3, float(T.night)));
      return fog(lit(concreteAt(P, float(0.5)), N).add(hot.mul(rec)).add(vec3(3, 0.15, 0.08).mul(top)), P); })();
    const towerM = new THREE.Mesh(new THREE.CylinderGeometry(9, 14, 232, 24, 1).translate(0, 116, 0), tw); towerM.position.set(fx, -0.3, fz); group.add(towerM);
    const mesas = [];
    for (let i = 0; i < 26; i++) { const a = R() * Math.PI * 2, r = 2600 + R() * 3800, s = 160 + R() * 420; mesas.push([r * Math.cos(a), -0.3, r * Math.sin(a), s, 60 + R() * 150, s * (0.6 + R() * 0.8), R() * 3]); }
    const mm = basic(); mm.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), st = fract(P.y.div(11).add(mx_noise_float(P.mul(0.012)).mul(0.8)));
      const alb = mix(vec3(0.62, 0.32, 0.18), vec3(0.75, 0.48, 0.3), smoothstep(0.3, 0.7, st)).mul(select(N.y.greaterThan(0.5), float(0.9), float(1)));
      return fog(lit(alb, N), P); })();
    instanced(new THREE.CylinderGeometry(0.42, 0.5, 1, 9, 1).translate(0, 0.5, 0), mm, mesas);
  }
  scene.add(group);
  return { group, info: { look, ...stat, ribbonKm: +stat.ribbonKm.toFixed(2), ms: +(performance.now() - t0).toFixed(1) } };
}
