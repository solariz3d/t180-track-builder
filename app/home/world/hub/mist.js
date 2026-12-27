// app/home/world/hub/mist.js: THE MIST OFF THE ROOF. A pipe runs round the upper ring's outer lip with a nozzle every STEP metres. Each throws a thin white arc outward, which breaks up into a
// veil that goes with the wind and sinks, and is gone by LOW, over the terrace and the lower ring: none ever comes down to the floor, nor between the room's eye and a car.
//
//   makeMist({ S, mats, sun })   { group, step(dt, strong, wind, hide), info(), dispose() }      wind: kit/wind.js now(); hide: with no strength it is not drawn at all
//
// Three draws: pipe and nozzles, the arcs, the veil. Its time is a number of its own, so it can be held still. It takes the light as air does: from all round, brightest against the sun, and dark
// where the building's shadow lies in it.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { noise } from './noise.js';
import { strip } from './materials.js';
import { SUN_I, SKY } from './sun.js';
const { Fn, float, vec2, vec3, uniform, attribute, varying, cameraWorldMatrix, cameraPosition, positionWorld, normalize, cross, dot, length, pow, mix, fract, smoothstep } = TSL;

export const STEP = 2.2, ARC = { out: 3.4, up: 0.35, fall: 1.15, s: 1.0 }, PER = 5, LIFE = 9, LOW = 9.4;   // m between nozzles; how far an arc goes out, rises, and falls (m); veils to a nozzle; s a veil lives; m over the floor where none is left
const SINK = 5.2, DRIFT = [0.25, 0.75];   // m a veil sinks in its life; m/s it goes with no wind, and more in a strong one

/** where the nozzles are: [x, y, z, cos, sin] each, out from the middle */
export function nozzles(S) { const r = S.ring.r1 + 0.14, y = S.ring.y0 + S.ring.h - 0.32, n = Math.round(2 * Math.PI * r / STEP);
  return Array.from({ length: n }, (_, i) => { const a = 2 * Math.PI * (i + 0.5) / n; return [r * Math.cos(a), y, r * Math.sin(a), Math.cos(a), Math.sin(a)]; }); }

export function makeMist({ S, mats, sun }) {
  const at = nozzles(S), group = new THREE.Group(); group.name = 'hub-mist';
  const age = uniform(0), strong = uniform(1), go = uniform(new THREE.Vector2()), rise = S.ring.r1 + ARC.out + 12;

  // ---- what one can see of it: the pipe on its brackets, the nozzles ----
  const r = Math.hypot(at[0][0], at[0][2]), y = at[0][1], parts = [new THREE.TorusGeometry(r, 0.035, 6, at.length * 2).rotateX(Math.PI / 2).translate(0, y, 0)];
  at.forEach(([x, , z, c, s], i) => { const turn = -Math.atan2(s, c);
    parts.push(new THREE.CylinderGeometry(0.02, 0.045, 0.2, 7).rotateZ(-Math.PI / 2 + 0.2).translate(0.12, 0.03, 0).rotateY(turn).translate(x, y, z));
    if (i % 2) parts.push(new THREE.BoxGeometry(0.16, 0.05, 0.06).translate(-0.07, 0, 0).rotateY(turn).translate(x, y, z)); });
  const pipe = new THREE.Mesh(mergeGeometries(parts.map(strip)), mats.steelMat()); pipe.name = 'mist-pipe'; for (const g of parts) g.dispose(); group.add(pipe);

  // ---- the light on fine drops: P where, d the way from the eye ----
  const lit = (P) => { const d = normalize(P.sub(cameraPosition)), c = dot(d, sun.toSun).max(0), phase = pow(c, float(5)).mul(0.8).add(0.24);
    return vec3(0.9, 0.96, 1.06).mul(sun.uAmb).mul(SKY * 0.85).add(sun.sunCol.mul(SUN_I).mul(phase).mul(sun.sunVis(P))); };
  const near = (P) => smoothstep(2.5, 9, length(P.sub(cameraPosition)));   // never a white wall before an eye that stands in it
  const thin = (name) => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.name = name; m.setupEnvironment = () => null; m.colorNode = Fn(() => { const P = positionWorld; return sun.haze(lit(P), P); })(); return m; };
  const put = (geo, m, name) => { const o = new THREE.Mesh(geo, m); o.name = name; o.renderOrder = 6; o.userData.noShadow = true; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, y - 3, 0), rise + 8); o.raycast = () => {}; group.add(o); return o; };
  const quads = (list, attrs) => { const g = new THREE.BufferGeometry(); for (const [k, [v, n]] of Object.entries(attrs)) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); g.setIndex(list); return g; };

  // ---- the arcs: a ribbon each, turned to the eye, that widens as it breaks up ----
  const arcs = (() => { const pos = [], way = [], idx = [], K = 7; let v = 0;
    at.forEach(([x, , z, c, s], i) => { for (let k = 0; k <= K; k++) { for (const side of [-1, 1]) { pos.push(x + 0.2 * c, y + 0.05, z + 0.2 * s); way.push(c, s, k / K, side * (1 + (i * 0.618 % 1))); } if (k < K) idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); v += 2; } });
    const m = thin('mist-arcs'), w = attribute('aWay', 'vec4'), u = w.z, own = w.w.abs().sub(1), side = w.w.sign();
    const on = (t) => vec3(w.x.mul(t).mul(ARC.out), t.mul(4 * ARC.up).mul(float(1).sub(t)).sub(t.mul(t).mul(ARC.fall)), w.y.mul(t).mul(ARC.out)).add(vec3(go.x, 0, go.y).mul(t.mul(t).mul(ARC.s)));
    const P = attribute('position', 'vec3').add(on(u)), along = on(u.add(0.05)).sub(on(u.sub(0.05))), over = normalize(cross(along, P.sub(cameraPosition)));
    m.positionNode = P.add(over.mul(side).mul(mix(float(0.025), float(0.42), pow(u, float(1.5)))));
    const q = varying(vec3(u, side, own), 'vArc');
    m.opacityNode = Fn(() => { const run = noise(vec3(q.x.mul(5).sub(age.mul(3.2)), q.z.mul(40), q.y.mul(0.8))).mul(0.5).add(0.75), edge = float(1).sub(q.y.mul(q.y)); return edge.mul(run).mul(pow(float(1).sub(q.x), float(0.8))).mul(0.42).mul(strong).mul(near(positionWorld)); })();
    return put(quads(idx, { position: [pos, 3], aWay: [way, 4] }), m, 'mist-arcs'); })();

  // ---- the veil: soft sheets that face the eye, from each arc's end down the wind ----
  const veil = (() => { const pos = [], puff = [], idx = []; let v = 0;
    at.forEach(([x, , z, c, s], i) => { for (let k = 0; k < PER; k++) { const seed = (i * 7.31 + k * 3.77) % 10, out = ARC.out * (0.55 + 0.4 * ((i * 0.37 + k * 0.618) % 1));
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + c * out, y - 0.35, z + s * out); puff.push(a, b, (k + (i * 0.618 % 1)) / PER, seed); } idx.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4; } });
    const m = thin('mist-veil'), p = attribute('aPuff', 'vec4'), life = fract(age.div(LIFE).add(p.z)), size = mix(float(0.8), float(2.9), life.sqrt());
    const mid = attribute('position', 'vec3').add(vec3(go.x.mul(life).mul(LIFE), life.mul(life.mul(0.35).add(0.65)).mul(-SINK), go.y.mul(life).mul(LIFE)));
    m.positionNode = mid.add(cameraWorldMatrix[0].xyz.mul(p.x.mul(size).mul(1.25))).add(cameraWorldMatrix[1].xyz.mul(p.y.mul(size)));
    const q = varying(vec3(p.xy, p.w), 'vPuff'), old = varying(life, 'vLife');
    m.opacityNode = Fn(() => { const P = positionWorld, rag = noise(vec3(P.xz.add(P.y).mul(0.55).sub(vec2(go).mul(age).mul(0.5)), age.mul(0.22).add(q.z))).mul(0.55).add(noise(vec3(P.x.add(P.z).mul(1.3), P.y.mul(1.1).add(age.mul(0.7)), q.z.mul(3))).mul(0.3));
      return smoothstep(1, 0.05, length(q.xy).add(rag.mul(0.55))).mul(smoothstep(0, 0.14, old)).mul(pow(float(1).sub(old), float(1.2))).mul(0.15).mul(smoothstep(LOW, LOW + 1.8, P.y)).mul(strong).mul(near(P)); })();
    return put(quads(idx, { position: [pos, 3], aPuff: [puff, 4] }), m, 'mist-veil'); })();

  const step = (dt, k, wind, hide) => { age.value += dt; strong.value = k; const v = DRIFT[0] + DRIFT[1] * wind.high; go.value.set(wind.dir[0] * v, wind.dir[1] * v); arcs.visible = veil.visible = k > 0 || !hide; };
  return { group, step, info: () => ({ nozzles: at.length, tris: [pipe, arcs, veil].map((o) => (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3) }),
    dispose: () => { for (const o of [pipe, arcs, veil]) { o.geometry.dispose(); o.material.dispose(); } group.removeFromParent(); } };
}
