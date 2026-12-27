// app/home/world/props/eco_look.js: WHAT SHINES AND WHAT IS SEEN THROUGH AT A SUNDEW (eco.js), for dress() (../areas/stops/parts.js) as its `more`.
//   ecopane      a clean clear pane: what stands behind it is there; more of a mirror the flatter one looks along it
//   ecoroom      the same shop from afar, one sheet for the whole front: sky in dark glass by day, a lit room by night
//   ecowhite, ecolime, ecosky, ecowarm      letters and marks: glossy lacquer by day, lit from within after dusk
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { ofWorn, wornBy } from '../kit/worn.js';

const { Fn, float, vec3, vec4, pow, mix, dot, abs, reflect, normalize, smoothstep, positionWorld, normalWorld, cameraPosition } = TSL;
const basic = (name, more) => { const m = new THREE.MeshBasicNodeMaterial(more); m.name = `eco-${name}`; m.setupEnvironment = () => null; return m; };
const skyIn = (light, v, N) => { const r = reflect(v, N); return light.skyOf(normalize(vec3(r.x, abs(r.y).add(0.02), r.z))); }, flat = (v, N, from, by) => pow(float(1).sub(dot(v.negate(), N).max(0)), float(5)).mul(by).add(from);
const dusk = (light) => smoothstep(0.35, 0.8, light.U.night);

function pane(light, S) { const m = basic('clearpane', { transparent: true, depthWrite: false }); m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), v = normalize(P.sub(cameraPosition)), f = flat(v, N, 0.07, 0.85).toVar(), dust = float(0.025);
  return vec4(light.fog(mix(light.lit({ P, N, alb: vec3(0.42, 0.40, 0.36), rough: float(1), shadow: S.at(P, N) }), skyIn(light, v, N), f.div(f.add(dust))), P), f.add(dust).min(1)); })(); return m; }
function room(light) { const m = basic('room'); m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), v = normalize(P.sub(cameraPosition)); return light.fog(mix(vec3(0.075, 0.085, 0.08), skyIn(light, v, N), flat(v, N, 0.10, 0.8)).add(vec3(1, 0.95, 0.84).mul(dusk(light)).mul(1.5)), P); })(); return m; }

// [colour by day, light by night]. One graph for all four, their colours with the material (../kit/worn.js); the game has them from src/export/worldwhole.js, by the material's name
const LIT = { ecowhite: [[0.80, 0.81, 0.79], [1.9, 1.85, 1.65]], ecolime: [[0.27, 0.50, 0.03], [0.52, 1.25, 0.06]], ecosky: [[0.05, 0.33, 0.62], [0.05, 0.42, 1.0]], ecowarm: [[0.70, 0.42, 0.05], [1.7, 0.85, 0.12]] };
const graphs = new WeakMap();
function lit(light, S, k, [paint, glow]) { const m = wornBy(basic(`lit-${k}`), { paint: new THREE.Vector3(...paint), tube: new THREE.Vector3(...glow) }), own = (k) => vec3(ofWorn(new THREE.Vector3(), 'vec3', (w) => w[k]));
  if (!graphs.has(S)) graphs.set(S, Fn(() => { const P = positionWorld, N = normalize(normalWorld), v = normalize(P.sub(cameraPosition)); return light.fog(mix(light.lit({ P, N, alb: own('paint'), rough: float(0.3), shadow: S.at(P, N) }), skyIn(light, v, N), flat(v, N, 0.05, 0.6)).add(own('tube').mul(dusk(light))), P); })()); m.colorNode = graphs.get(S); return m; }

export const MORE = { ecopane: { make: pane }, ecoroom: { make: room }, ...Object.fromEntries(Object.entries(LIT).map(([k, c]) => [k, { make: (light, S) => lit(light, S, k, c) }])) };
