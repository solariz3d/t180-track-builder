// app/home/world/areas/circuit_pits/hands.js: THE BUILDER'S HANDS for the race circuit's pits, stand and paddock: boxes, tubes, plates, letters and figures, made in code in the
// place's own metres (layout.js). Everything put down is merged by what it wears, so a whole building is a handful of draws; a thing that stands many times (a garage, a
// block of seats, a lorry, a mast) is made once and dressed with its `places`.
//
//   const w = new Works()
//   w.box(wears, w, h, d, x, y, z, { ry, rz, rx })   y is its underside             w.cyl(wears, r0, r1, h, x, y, z, { axis, seg })
//   w.plan(wears, [[x, z]...], h, y)   a floor plan pulled up                        w.side(wears, [[x, y]...], d, x, y, z)   an outline pulled out along z, its middle at z
//   w.plate(wears, [a, b, c, d], t)    a sheet over four points                      w.tube(wears, [[x, y, z]...], r)
//   w.bars(wears, 'TEXT 12', h, x, y, z)   letters of flat bars, round at their ends   w.brush(wears, 'P 1', h, x, y, z)   the same with square ends: a twelfth of the triangles
//   w.at(x, y, z, turn, () => ...)     all of that in a turned frame                 w.sky = 0..1   how much open sky what follows can see
//   dress(w, kit, S, { far, name, places })   what was put down, as meshes: once, or at each of `places` [{ x, y, z, yaw }]
//
// WHAT A THING WEARS is a name from the lists below: a matt paint (PAINT), a gloss (SHINY), a scanned surface (PLAIN), something that shines by night (SHINES),
// 'glass' and 'roomglass' (windows), or 'tubewhite/red' (a lit tube lying on a painted letter).
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { mergeGeometries } from '../../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { geo, partOf, listOf } from '../../kit/index.js';

const E = new THREE.Euler(), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), V = (a) => new THREE.Vector3(...a);

// letters and figures as strokes on a grid 4 wide and 6 high
const O = [[1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0]];
const GLYPH = {
  A: [[[0, 0], [2, 6], [4, 0]], [[0.75, 2.1], [3.25, 2.1]]], B: [[[0, 0], [0, 6], [3, 6], [4, 5.2], [4, 3.8], [3, 3], [0, 3]], [[3, 3], [4, 2.2], [4, 0.8], [3, 0], [0, 0]]],
  C: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1]]], D: [[[0, 0], [0, 6], [2.7, 6], [4, 4.7], [4, 1.3], [2.7, 0], [0, 0]]],
  E: [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3.2, 3]]], F: [[[0, 0], [0, 6], [4, 6]], [[0, 3], [3.2, 3]]], G: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2.8], [2.4, 2.8]]],
  H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]], I: [[[0, 0], [0, 6]]], J: [[[4, 6], [4, 1], [3, 0], [1, 0], [0, 1]]], K: [[[0, 0], [0, 6]], [[4, 6], [0, 2.6]], [[1.4, 3.6], [4, 0]]],
  L: [[[0, 6], [0, 0], [3.7, 0]]], M: [[[0, 0], [0, 6], [2.3, 2.4], [4.6, 6], [4.6, 0]]], N: [[[0, 0], [0, 6], [4, 0], [4, 6]]],
  O: [O], P: [[[0, 0], [0, 6], [3, 6], [4, 5.2], [4, 3.6], [3, 2.8], [0, 2.8]]], Q: [O, [[2.6, 1.4], [4.2, -0.2]]], R: [[[0, 0], [0, 6], [3, 6], [4, 5.2], [4, 3.6], [3, 2.8], [0, 2.8]], [[2, 2.8], [4, 0]]],
  S: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 4], [1, 3.15], [3, 2.85], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]]], T: [[[0, 6], [4, 6]], [[2, 6], [2, 0]]], U: [[[0, 6], [0, 1], [1, 0], [3, 0], [4, 1], [4, 6]]],
  V: [[[0, 6], [2, 0], [4, 6]]], W: [[[0, 6], [1.1, 0], [2.3, 3.8], [3.5, 0], [4.6, 6]]], X: [[[0, 0], [4, 6]], [[0, 6], [4, 0]]], Y: [[[0, 6], [2, 3], [4, 6]], [[2, 3], [2, 0]]], Z: [[[0, 6], [4, 6], [0, 0], [4, 0]]],
  0: [[[1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0]]], 1: [[[0.8, 4.6], [2.2, 6], [2.2, 0]], [[0.7, 0], [3.7, 0]]], 2: [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 3.8], [0, 0], [4, 0]]],
  3: [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3.1], [1.6, 3.1]], [[3, 3.1], [4, 2.2], [4, 1], [3, 0], [1, 0], [0, 1]]], 4: [[[3, 0], [3, 6], [0, 2], [4, 2]]],
  5: [[[4, 6], [0, 6], [0, 3.4], [3, 3.4], [4, 2.5], [4, 1], [3, 0], [1, 0], [0, 1]]], 6: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2.4], [3, 3.4], [1, 3.4], [0, 2.4]]],
  7: [[[0, 6], [4, 6], [1.6, 0]]], 8: [[[1, 3.1], [0, 4], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3.1], [1, 3.1], [0, 2.2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2.2], [3, 3.1]]],
  9: [[[4, 4], [3, 3], [1, 3], [0, 4], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0], [0, 1]]],
  '-': [[[0.6, 3], [3.4, 3]]], ':': [[[0.5, 1.3], [0.5, 1.9]], [[0.5, 4.1], [0.5, 4.7]]], '.': [[[0.5, 0], [0.5, 0.55]]], '/': [[[0, 0], [4, 6]]], ' ': [],
};
const WIDE = { I: 0, M: 4.6, W: 4.6, L: 3.7, ' ': 1.6, ':': 1, '.': 1 };
// the strokes of a word h metres high, its middle at x = 0 and its foot at y = 0; wide: how long it came out
export function strokes(text, h) { const k = h / 6, out = []; let x = 0;
  for (const c of text) { if (!GLYPH[c]) throw new Error(`circuit: no letter "${c}"`); for (const line of GLYPH[c]) out.push(line.map(([a, b]) => [(x + a) * k, b * k])); x += (WIDE[c] ?? 4) + 1.9; }
  const wide = (x - 1.9) * k; return { wide, lines: out.map((l) => l.map(([a, b]) => [a - wide / 2, b])) }; }

export class Works {
  constructor() { this.m = new THREE.Matrix4(); this.sky = 1; this.of = new Map(); }
  put(wears, g) { if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(this.m); geo(g, { box: true }); if (this.sky < 1) { const c = g.attributes.color; for (let i = 0; i < c.count; i++) c.setX(i, this.sky); }
    if (!this.of.has(wears)) this.of.set(wears, []); this.of.get(wears).push(g); return this; }
  get tris() { return Math.round([...this.of.values()].flat().reduce((s, g) => s + g.attributes.position.count / 3, 0)); }
  at(x, y, z, turn, fn) { const was = this.m.clone(), { ry = 0, rx = 0, rz = 0 } = typeof turn === 'number' ? { ry: turn } : turn || {}; this.m.multiply(new THREE.Matrix4().compose(V([x, y, z]), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')).clone(), ONE)); fn(this); this.m.copy(was); return this; }
  // what follows lies flat on the ground at (x, y, z), to be read by someone who looks `toward` (radians from +x toward +z; 0 is a driver on the straight). Inside, x is that reader's right, y is away from them and z is up
  flat(x, y, z, toward, fn) { return this.at(x, y, z, { ry: -toward - Math.PI / 2, rx: -Math.PI / 2 }, fn); }
  box(s, w, h, d, x = 0, y = 0, z = 0, { ry = 0, rx = 0, rz = 0 } = {}) { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return this.put(s, g.translate(x, y + h / 2, z)); }
  cyl(s, r0, r1, h, x = 0, y = 0, z = 0, { axis = 'y', seg = 18, open = false } = {}) { const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, open); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); return this.put(s, g.translate(x, axis === 'y' ? y + h / 2 : y, z)); }
  ball(s, r, x, y, z, detail = 2) { return this.put(s, new THREE.IcosahedronGeometry(r, detail).translate(x, y, z)); }
  ring(s, R, r, x, y, z, { rx = 0, ry = 0, seg = 40, arc = Math.PI * 2 } = {}) { return this.put(s, new THREE.TorusGeometry(R, r, 8, seg, arc).rotateX(rx).rotateY(ry).translate(x, y, z)); }
  outline(pts, holes = []) { const sh = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))); for (const h of holes) sh.holes.push(new THREE.Path(h.map(([a, b]) => new THREE.Vector2(a, b)))); return sh; }
  plan(s, pts, h, y = 0, holes = []) { const flip = (l) => l.map(([x, z]) => [x, -z]); return this.put(s, new THREE.ExtrudeGeometry(this.outline(flip(pts), holes.map(flip)), { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y, 0)); }
  side(s, pts, d, x = 0, y = 0, z = 0, { ry = 0 } = {}) { const g = new THREE.ExtrudeGeometry(this.outline(pts), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); if (ry) g.rotateY(ry); return this.put(s, g.translate(x, y, z)); }
  // under: what its lower face wears, if not the same
  plate(s, four, t, under = s) { if (under !== s) { const up = four.map(V), n = up[1].clone().sub(up[0]).cross(up[3].clone().sub(up[0])); if (n.y < 0) up.reverse(); const [a, b, c, d] = up.map((p) => p.clone().setY(p.y - t - 0.012)), g = new THREE.BufferGeometry().setFromPoints([d, c, b, d, b, a]); g.computeVertexNormals(); this.put(under, g); }
    const top = four.map(V), n = top[1].clone().sub(top[0]).cross(top[3].clone().sub(top[0])); if (n.y < 0) top.reverse(); const low = top.map((p) => p.clone().setY(p.y - t)), tri = [], quad = (a, b, c, d) => tri.push(a, b, c, a, c, d);
    quad(...top); quad(low[3], low[2], low[1], low[0]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(low[i], low[j], top[j], top[i]); }
    const g = new THREE.BufferGeometry().setFromPoints(tri); g.computeVertexNormals(); return this.put(s, g); }
  // one flat face over four points, seen from the side its corners turn left round (no thickness: a seat, a floor's paint, a banner)
  face(s, four) { const [a, b, c, d] = four.map(V), g = new THREE.BufferGeometry().setFromPoints([a, b, c, a, c, d]); g.computeVertexNormals(); return this.put(s, g); }
  tube(s, pts, r, seg = 7) { const up = new THREE.Vector3(0, 1, 0); for (let i = 0; i + 1 < pts.length; i++) { const a = V(pts[i]), b = V(pts[i + 1]), d = b.clone().sub(a), L = d.length(); if (L < 1e-5) continue;
      this.put(s, new THREE.CylinderGeometry(r, r, L + r * 0.9, seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)); } return this; }
  bars(s, text, h, x, y, z, { t = h * 0.15, d = 0.06 } = {}) { for (const l of strokes(text, h).lines) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = l[i], [c, e] = l[i + 1], L = Math.hypot(c - a, e - b);
      this.put(s, new THREE.BoxGeometry(L, t, d).rotateZ(Math.atan2(e - b, c - a)).translate(x + (a + c) / 2, y + (b + e) / 2, z));   // round where two bars meet and where one ends
      for (const [p, q] of i ? [[c, e]] : [[a, b], [c, e]]) this.put(s, new THREE.CylinderGeometry(t / 2, t / 2, d * 0.98, 14).rotateX(Math.PI / 2).translate(x + p, y + q, z)); } return this; }
  // put on with a brush or cut from sheet: every stroke one flat bar, square at its ends. On the face at z of the frame it is called in; the word's middle at x, its foot at y
  brush(s, text, h, x, y, z, { t = h * 0.16, d = 0.012 } = {}) { for (const l of strokes(text, h).lines) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = l[i], [c, e] = l[i + 1];
      this.put(s, new THREE.BoxGeometry(Math.hypot(c - a, e - b) + t * 0.8, t, d).rotateZ(Math.atan2(e - b, c - a)).translate(x + (a + c) / 2, y + (b + e) / 2, z)); } return this; }
  neon(s, text, h, x, y, z, r = h * 0.045) { for (const l of strokes(text, h).lines) this.tube(s, l.map(([a, b]) => [x + a, y + b, z]), r, 6); return this; }
  // a word on a board whose face is at z: flat letters, and the same word bent from tube lying on them. Unlit, a tube has its letter's own colour, so by day it is one word
  sign(paint, tube, text, h, x, y, z, { t = h * 0.17, r = h * 0.03 } = {}) { this.bars(paint, text, h, x, y, z + 0.012, { t, d: 0.03 }); return this.neon(`${tube}/${paint}`, text, h, x, y, z + 0.027 + r * 0.5, r); }
}

// ---- what things wear. Everything painted is one material whatever its colour: paint that has seen sun, on concrete and steel ----
const MATT = { as: 'painted', rust: 0.04, wear: 0.1, streak: 0.14, dust: 0.3, low: [0.4, 0.3], relief: 0.3, rough: 0.08 }, GLOSS = { as: 'painted', rust: 0, wear: 0.03, streak: 0, dust: 0.1, low: [0.15, 0.12], relief: 0.15, rough: -0.34, metal: 0.2 };
export const PAINT = { white: [0.70, 0.68, 0.62], bone: [0.62, 0.57, 0.47], cream: [0.66, 0.55, 0.39], pale: [0.60, 0.62, 0.58], ochre: [0.60, 0.31, 0.055], yellow: [0.64, 0.43, 0.06], orange: [0.60, 0.17, 0.035], rust: [0.33, 0.115, 0.06],
  red: [0.44, 0.06, 0.04], brick: [0.36, 0.13, 0.08], blue: [0.07, 0.17, 0.33], sky: [0.24, 0.44, 0.54], teal: [0.04, 0.24, 0.235], green: [0.06, 0.17, 0.085], black: [0.022, 0.021, 0.02], dark: [0.07, 0.07, 0.068], grey: [0.26, 0.255, 0.24],
  silver: [0.44, 0.44, 0.42], tin: [0.42, 0.40, 0.36], sand: [0.52, 0.36, 0.24], tyre: [0.03, 0.03, 0.032], canvas: [0.58, 0.52, 0.42], seat1: [0.50, 0.15, 0.07], seat2: [0.64, 0.56, 0.40], seat3: [0.06, 0.25, 0.26] };
export const SHINY = { chrome: [0.60, 0.60, 0.58], enamel: [0.76, 0.75, 0.70], redgloss: [0.50, 0.035, 0.022], bluegloss: [0.03, 0.10, 0.32], yellowgloss: [0.66, 0.42, 0.03], whitegloss: [0.74, 0.73, 0.70], blackgloss: [0.02, 0.02, 0.022], glasspane: [0.03, 0.04, 0.045] };
// scanned surfaces. asphalt: the track, black and swept. tar: older and paler, for the pit lane and the paddock. slab: poured concrete that has stood in the sun for decades
const PLAIN = { asphalt: { colour: [0.066, 0.064, 0.063], dust: 0, relief: 0.45, rough: 0.08, vary: 0 }, tar: { as: 'asphalt', colour: [0.115, 0.108, 0.10], dust: 0.1, relief: 0.4, rough: 0.1 },
  concrete: { tint: [1.3, 1.3, 1.3], streak: 0.1, wear: 0.06, low: [0.25, 0.22], dust: 0.25 }, slab: { as: 'concrete', tint: [1.05, 1.0, 0.92], streak: 0.5, wear: 0.2, low: [0.6, 0.4], dust: 0.35 },
  gravel: { dust: 0.2, tint: [1.0, 1.12, 1.14] }, timber: { tint: [1.15, 1.05, 0.95], wear: 0.1 }, sandstone: { tint: [1.1, 1.15, 1.2], low: [0.3, 0.2] }, steel: { as: 'painted', metal: 0.5, rust: 0.14, tint: [0.72, 0.72, 0.70] }, rusty: { as: 'painted', rust: 0.6, tint: [0.72, 0.66, 0.56] } };
const FLAT = { asphalt: [0.066, 0.064, 0.063], tar: [0.115, 0.108, 0.10], concrete: [0.42, 0.39, 0.34], slab: [0.36, 0.33, 0.28], gravel: [0.42, 0.29, 0.195], timber: [0.26, 0.2, 0.15], sandstone: [0.5, 0.25, 0.14], steel: [0.36, 0.36, 0.35], rusty: [0.30, 0.2, 0.14], glass: [0.03, 0.04, 0.045], roomglass: [0.03, 0.04, 0.045] };
// what shines: [colour, power by night, whether it burns by day too]. A coloured light is kept low: much over this and every colour burns to white
export const SHINES = { tubewhite: [[1, 0.9, 0.72], 2.4], ceiling: [[1, 0.95, 0.86], 5], tunnel: [[1, 0.93, 0.8], 2.6, true], bulb: [[1, 0.74, 0.42], 8], flood: [[1, 0.96, 0.88], 9], board: [[1, 0.55, 0.08], 2.6], lampred: [[1, 0.06, 0.02], 2], lampgreen: [[0.05, 1, 0.2], 1.6], lampamber: [[1, 0.42, 0.03], 2], screen: [[0.30, 0.45, 0.9], 1.1] };

const { Fn, float, vec3, uv, floor, fract, smoothstep, mix, hash, positionWorld, cameraPosition, normalWorld, normalize, reflect, dot, pow } = TSL;
const basic = (name) => { const m = new THREE.MeshBasicNodeMaterial(); m.name = name; m.setupEnvironment = () => null; return m; };
const NONE = { at: () => float(1), lampsOn: () => vec3(0) };   // a place with no shadow of its own (the far version)
// a tube lying on its painted letter: the letter's colour by day, its own light after dusk
function neonOn(light, S, [colour, power], paint) { const m = basic('circuit-neon'); m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), k = smoothstep(0.35, 0.8, light.U.night);
    return light.fog(light.lit({ P, N, alb: vec3(...paint), rough: float(0.6), shadow: S.at(P, N) }).add(vec3(...colour).mul(power).mul(k)), P); })(); return m; }
// a window: the sky in dark glass by day; by night a lit room behind it. share: how many of the rooms are lit (a room is 7 m wide, a garage's bay)
function glass(light, share, colour = [1, 0.78, 0.5], power = 0.7) { const m = basic('circuit-glass'); m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), v = normalize(P.sub(cameraPosition)), r = reflect(v, N), f = float(0.06).add(pow(float(1).sub(dot(v.negate(), N).max(0)), float(5)).mul(0.9)), room = hash(floor(uv().x.div(7)).add(700));
    const inside = vec3(...colour).mul(smoothstep(0.35, 0.8, light.U.night)).mul(power).mul(TSL.step(room, share)).mul(mix(float(0.55), float(1), fract(uv().y.div(3)))); return light.fog(mix(vec3(0.02, 0.026, 0.028), light.skyOf(vec3(r.x, r.y.abs(), r.z)), f).add(inside), P); })(); return m; }

const merged = (list) => { const g = list.length > 1 ? mergeGeometries(list) : list[0]; if (!g) throw new Error('circuit: the shapes do not merge'); g.computeBoundingSphere(); return g; };
const UP = new THREE.Vector3(0, 1, 0);
// what was put down, as meshes: once where it was made, or at each of `places` [{ x, y, z, yaw }]. far: everything solid in one paint and nothing that needs a shadow, for a
// kilometre away (S may then be null). lists: into how many lists by place a thing with many places is cut, so the ones behind the eye are not drawn. cast false: it
// takes the place's shadow and throws none
export function dress(w, kit, S, { far = false, name = 'circuit', places = null, lists = 1, cast = true } = {}) {
  const group = new THREE.Group(), own = [], paint = [], shiny = [], plain = [], light = kit.light, shade = S || NONE, spots = places || [{ x: 0, y: 0, z: 0 }]; group.name = `${name}-${far ? 'far' : 'near'}`;
  const stand = (g, mat) => { if (!places) return new THREE.Mesh(g, mat); const m = new THREE.InstancedMesh(g, mat, places.length), M = new THREE.Matrix4(); places.forEach((p, i) => m.setMatrixAt(i, M.compose(V([p.x, p.y || 0, p.z]), Q.setFromAxisAngle(UP, p.yaw || 0), ONE))); m.computeBoundingSphere(); m.computeBoundingBox(); return m; };
  const add = (g, mat) => { const m = stand(g, mat); m.name = `${name}-${mat.name}`; own.push(g); if (!mat.name.startsWith('kit')) own.push(mat); m.userData.noShadow = true; group.add(m); };
  for (const [s, list] of w.of) { if (!list.length) continue;
    if (s.includes('/')) { const [tube, on] = s.split('/'); if (!SHINES[tube] || !PAINT[on]) throw new Error(`circuit: nothing is called "${s}"`); add(merged(list), neonOn(light, shade, SHINES[tube], PAINT[on])); continue; }
    if (SHINES[s]) { const [c, power, always] = SHINES[s]; add(merged(list), kit.glow(c, { power, night: !always })); continue; }
    if ((s === 'glass' || s === 'roomglass') && !far) { add(merged(list), glass(light, s === 'glass' ? 1 : 0.55)); continue; }
    const geometry = merged(list.map((g) => (far ? g.clone() : g))); own.push(geometry); if (far) { const c = PAINT[s] || SHINY[s] || FLAT[s]; if (!c) throw new Error(`circuit: nothing is called "${s}"`); paint.push([s, geometry, c]); } else if (PAINT[s]) paint.push([s, geometry, PAINT[s]]); else if (SHINY[s]) shiny.push([s, geometry, SHINY[s]]); else if (PLAIN[s]) plain.push([s, geometry]); else throw new Error(`circuit: nothing is called "${s}"`); }
  for (const [set, look, n] of [[paint, MATT, 'paint'], [shiny, GLOSS, 'gloss']]) if (set.length) group.add(kit.list(listOf({ [n]: { places: spots, tile: 4000 } }), { [n]: { part: partOf(`${name}-${n}`, set.map(([surface, geometry]) => ({ surface, geometry }))), lists, wear: Object.fromEntries(set.map(([s, , colour]) => [s, { ...look, colour }])) } }, { shadow: S || null, ...(far || !cast ? { cast: false } : {}), name: `${name}-${n}` }));
  if (plain.length) { const part = partOf(`${name}-plain`, plain.map(([surface, geometry]) => ({ surface, geometry }))); group.add(places ? kit.many(part, places, { shadow: S, wear: PLAIN, tile: 4000, cast }) : kit.one(part, { shadow: S, wear: PLAIN, cast })); }
  return { group, own };
}
