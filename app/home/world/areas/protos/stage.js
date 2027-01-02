// app/home/world/areas/protos/stage.js: THE STAGE in the middle of the protos' hall, for the car to start with. Two rounds of pale honed stone, cut in blocks, each on a foot that stands back in its own shadow;
// a line of warm light let into the edge of each; the car's name round the upper one's face, four times, so it is read from wherever one stands; and a ring of light over it, held in the roof's opening by
// cables. stage_plan.js has its sizes, index.js sets it into the hall, ../../protocars.js puts the car on it. Without that car none of this is made, and the floor goes on through the middle.
//
//   stageLamps(P) -> [[x, y, z, power, reach]]     the ring's light as the kit has lamps, in the hall's own metres, y over the world's zero. Two: a place takes twelve
//   await buildStage(P, name, { kit, shadow, night, rest }) -> { group, dispose() }     in the world; shadow: the hall's own; night: the kit's 0 to 1; rest(): the frame is handed back
//   haloOn(at, gain) -> a node     what the ring gives a car's paint, to be added to its environment: its light from overhead, and the ring itself mirrored in what shines. at: the stage's middle on its top, in the world
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { mergeGeometries } from '../../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { partOf } from '../../kit/index.js';
import { ROOF } from './plan.js';
import { STEPS, TOP, HALO, STAIR, stairTop } from './stage_plan.js';
import { ringOf, slabs, beamOf, lay } from './shapes.js';
const { vec3, float, uv, texture, smoothstep, positionWorld, normalWorld } = TSL;

const TAU = 2 * Math.PI, WARM = [1, 0.76, 0.46], [LOW, UP] = STEPS;
const FOOT = { back: 0.14, high: 0.07 }, JOINT = 0.012, LINE = [{ r0: 5.5, r1: 5.58 }, { r0: 4.12, r1: 4.2 }], HEART = 2.6;   // m: how far a round's foot stands back and how high it is; between two blocks; the lines of light; the stones in the middle of the top
const CABLES = 12, NAMES = 4, LETTERS = { px: 256, font: 226, high: 0.41, off: 0.008 };                                         // px: the picture's height and the letters' size; m: how high the picture is on the face, and how far before it

export const stageLamps = (P) => [-1, 1].map((s) => [0, P.top + HALO.y - 0.4, s * 3.2, 7.5, 13]);

// (a name stands on the middle of a block, and no joint runs through it)
// one round's blocks, from its foot up, over the edge and in to r0 on top, with the groove for the light
function blocks(n, y0, { r, h }, line, r0, turn) {
  const c = 0.025, prof = [[r - FOOT.back, y0 + FOOT.high], [r - 0.01, y0 + FOOT.high], [r, y0 + FOOT.high + 0.01], [r, h - c], [r - c, h], [line.r1, h], [line.r1, h - 0.02], [line.r0, h - 0.02], [line.r0, h], [r0, h], [r0, h - 0.1]], w = JOINT / 2 / r;
  return Array.from({ length: n }, (_, i) => ringOf(prof, Math.ceil(160 / n), turn + TAU * i / n + w, turn + TAU * (i + 1) / n - w)); }

// the name, drawn once; its strip bends with the face. Read from outside, where the right hand is the side on which the angle falls
function letters(name, y) {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d'), font = `600 ${LETTERS.font}px "Bahnschrift", "Segoe UI", Arial, sans-serif`, text = String(name).trim().toUpperCase(); c.font = font; const wide = Math.min(4096, Math.ceil(c.measureText(text).width) + 16);
  canvas.width = wide; canvas.height = LETTERS.px; c.font = font; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const cap = c.measureText('H').actualBoundingBoxAscent; c.fillText(text, wide / 2, (LETTERS.px + cap) / 2, wide - 8);
  const tex = new THREE.CanvasTexture(canvas); tex.anisotropy = 16; const r = UP.r + LETTERS.off, half = Math.min(wide * LETTERS.high / LETTERS.px / r, TAU / NAMES * 0.9) / 2, n = 24, pos = [], nor = [], uvs = [], ix = [];
  for (let k = 0; k < NAMES; k++) for (let i = 0; i <= n; i++) { const a = Math.PI + TAU * k / NAMES + half * (1 - 2 * i / n), v = pos.length / 3; for (const t of [0, 1]) { pos.push(r * Math.cos(a), y + (t - 0.5) * LETTERS.high, r * Math.sin(a)); nor.push(Math.cos(a), 0, Math.sin(a)); uvs.push(i / n, t); } if (i < n) ix.push(v, v + 2, v + 3, v, v + 3, v + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(ix); return { g, tex }; }

export async function buildStage(P, name, { kit, shadow, night, rest }) {
  const T = P.top, group = new THREE.Group(), own = [], of = {}, put = (s, ...g) => (of[s] = of[s] || []).push(...g), to = new THREE.Matrix4().makeRotationY(-P.a).multiply(new THREE.Matrix4().makeTranslation(P.c, T, 0)); group.name = 'protos-stage';
  const world = (list) => { const g = mergeGeometries(list, false).applyMatrix4(to); own.push(g); return g; };
  // ---- the two rounds ----
  put('stone', ...blocks(16, 0, LOW, LINE[0], UP.r - 0.3, -Math.PI / 16)); await rest(); put('stone', ...blocks(12, LOW.h, UP, LINE[1], HEART + JOINT / 2, -Math.PI / 12)); await rest();
  { const s = slabs(0.02, HEART, TOP, 7, 5, { joint: JOINT, wander: 0 }); let q; while (!(q = s.next()).done) await rest(); put('stone', q.value); }
  // the steps: each a stone of its own against its round, on a dark foot as they are
  const stairs = STEPS.flatMap(({ r }, i) => STAIR.at.map((t) => ({ r, y0: i ? STEPS[i - 1].h : 0, h: stairTop(i), re: r + STAIR.deep, a: t, w: STAIR.half / (r + STAIR.deep) })));
  for (const { r, y0, h, re, a, w } of stairs) { const c = 0.02, f = STAIR.foot; put('stone', ringOf([[re - f, y0 + 0.05], [re, y0 + 0.05], [re, h - c], [re - c, h], [r + 0.008, h], [r + 0.008, y0 + 0.05]], 10, a - w, a + w)); put('core', ringOf([[re - f, y0 - 0.02], [re - f, y0 + 0.06], [r, y0 + 0.06], [r, y0 - 0.02]], 10, a - w + f / re, a + w - f / re)); } await rest();
  // what is seen in the joints, and the feet: dark, and a little further in
  put('core', ringOf([[LOW.r - FOOT.back, -0.02], [LOW.r - FOOT.back, FOOT.high + 0.02], [LOW.r - 0.02, FOOT.high + 0.02], [LOW.r - 0.02, LOW.h - 0.03], [UP.r - 0.4, LOW.h - 0.03]], 128), ringOf([[UP.r - FOOT.back, LOW.h - 0.02], [UP.r - FOOT.back, LOW.h + FOOT.high + 0.02], [UP.r - 0.02, LOW.h + FOOT.high + 0.02], [UP.r - 0.02, TOP - 0.03], [0.01, TOP - 0.03]], 128)); await rest();
  for (const [i, { r0, r1 }] of LINE.entries()) put('line', ringOf([[r1, STEPS[i].h - 0.014], [r0, STEPS[i].h - 0.014]], 128));
  // ---- the ring of light ----
  const { r, y, wide: w } = HALO; put('steel', ringOf([[r - w, y + 0.02], [r - w + 0.02, y], [r + w - 0.02, y], [r + w, y + 0.02], [r + w, y + 0.18], [r + w - 0.02, y + 0.2], [r - w + 0.02, y + 0.2], [r - w, y + 0.18], [r - w, y + 0.02]], 160)); await rest();
  put('halo', ringOf([[r - w + 0.03, y - 0.006], [r + w - 0.03, y - 0.006]], 160));
  for (let i = 0; i < CABLES; i++) { const a = Math.PI + ROOF.gate + i * (TAU - 2 * ROOF.gate) / (CABLES - 1), x0 = r + w - 0.02, x1 = ROOF.in + 0.03, y0 = y + 0.1, y1 = ROOF.under + ROOF.up + 0.5; put('steel', lay(beamOf([[x0, y0 - 0.008], [x1, y1 - 0.008], [x1, y1 + 0.008], [x0, y0 + 0.008]], 0.008, 0.008), 0, 0, 0, { ry: -a }), lay(beamOf([[x1 - 0.06, y1 - 0.09], [x1, y1 - 0.09], [x1, y1 + 0.09], [x1 - 0.06, y1 + 0.09]], 0.09, 0.09), 0, 0, 0, { ry: -a })); }
  await rest();
  const WEAR = { stone: { as: 'concrete', tint: [2.8, 2.65, 2.6], rough: -0.3, relief: 0.35, dust: 0.08, streak: 0, wear: 0.1, low: [0, 0] }, core: { as: 'painted', tint: [0.05, 0.05, 0.055], rust: 0, wear: 0, dust: 0, streak: 0, low: [0, 0] }, steel: { as: 'painted', tint: [0.1, 0.1, 0.11], metal: 0.5, rough: -0.1, rust: 0, wear: 0.05, dust: 0.05, streak: 0, low: [0, 0] } };
  for (const s of Object.keys(WEAR)) { group.add(kit.one(partOf(`protos-stage-${s}`, [{ surface: s, geometry: world(of[s]) }]), { shadow, wear: WEAR })); await rest(); }
  for (const [s, power] of [['line', 3], ['halo', 6]]) { const m = new THREE.Mesh(world(of[s]), kit.glow(s === 'halo' ? [1, 0.9, 0.74] : WARM, { power, night: false })); m.name = `protos-stage-${s}`; m.userData.noShadow = true; group.add(m); }
  // ---- what the lines throw on the stone beside them, and the name ----
  const thrown = []; for (const [i, { r0, r1 }] of LINE.entries()) { const mid = (r0 + r1) / 2, reach = 0.55, g = new THREE.RingGeometry(mid - reach, STEPS[i].r - 0.02, 128, 8).rotateX(-Math.PI / 2).translate(0, STEPS[i].h + 0.004, 0), p = g.attributes.position, q = g.attributes.uv; for (let k = 0; k < p.count; k++) q.setXY(k, Math.abs(Math.hypot(p.getX(k), p.getZ(k)) - mid) / reach, 0); thrown.push(g); }
  // and up the two faces: the lower one's from a light hidden in its foot, which lies on the floor round it too
  { const floor = new THREE.RingGeometry(LOW.r - FOOT.back, LOW.r + 1.5, 128, 8).rotateX(-Math.PI / 2).translate(0, 0.014, 0), p = floor.attributes.position, q = floor.attributes.uv; for (let k = 0; k < p.count; k++) q.setXY(k, Math.max(0, (Math.hypot(p.getX(k), p.getZ(k)) - LOW.r + FOOT.back) / (1.5 + FOOT.back)), 0); thrown.push(floor);
    for (const [r, y0, y1] of [[LOW.r, FOOT.high, LOW.h], [UP.r, LOW.h + FOOT.high, TOP]]) { const face = new THREE.CylinderGeometry(r + 0.004, r + 0.004, y1 - y0 - 0.03, 160, 4, true).translate(0, (y0 + y1) / 2 - 0.01, 0), t = face.attributes.uv; for (let k = 0; k < t.count; k++) t.setXY(k, 0.25 + 0.6 * t.getY(k), 0); thrown.push(face); }
    for (const { y0, h, re, a, w } of stairs) { const face = new THREE.CylinderGeometry(re + 0.004, re + 0.004, h - y0 - 0.09, 10, 2, true, Math.PI / 2 - a - w, 2 * w).translate(0, (y0 + 0.05 + h) / 2 - 0.01, 0), t = face.attributes.uv; for (let k = 0; k < t.count; k++) t.setXY(k, 0.35 + 0.5 * t.getY(k), 0); thrown.push(face); } }
  const spill = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); spill.name = 'lamp-pools'; spill.setupEnvironment = () => null; { const d = uv().x.clamp(0, 1); spill.colorNode = vec3(...WARM).mul(float(0.5).mul(float(1).sub(d).pow(2)).mul(TSL.mix(float(0.35), float(1), smoothstep(0.35, 0.8, night)))); }
  const { g, tex } = letters(name, LOW.h + FOOT.high + (TOP - LOW.h - FOOT.high) / 2), ink = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); ink.name = 'protos-names'; ink.setupEnvironment = () => null; ink.colorNode = vec3(1, 0.86, 0.64).mul(TSL.mix(float(2.2), float(1.7), smoothstep(0.35, 0.8, night))); ink.opacityNode = texture(tex, uv()).a; g.applyMatrix4(to);
  for (const [geometry, m, n] of [[world(thrown), spill, 'spill'], [g, ink, 'name']]) { const o = new THREE.Mesh(geometry, m); o.name = `protos-stage-${n}`; o.userData.noShadow = true; o.renderOrder = 1; group.add(o); } own.push(g, tex, spill, ink);
  return { group, dispose() { own.forEach((q) => q.dispose()); } };
}

// three asks a material's environment twice: by the mirrored direction and the paint's roughness, for what it reflects, and by the surface's own, for what lights it
class HaloLight extends THREE.Node {
  static get type() { return 'HaloLight'; }
  constructor(at, gain) { super('vec3'); this.at = at; this.gain = gain; }
  setup({ context }) {
    const dir = context.getUV ? context.getUV(this) : normalWorld, rough = context.getTextureLevel ? float(context.getTextureLevel(this)) : float(1), from = positionWorld.sub(vec3(...this.at)), up = dir.y.max(0.05), far = float(HALO.y - TOP).sub(from.y).div(up), hit = from.xz.add(dir.xz.mul(far));
    const width = float(HALO.wide).add(far.mul(rough.mul(rough)).mul(0.6)), ring = hit.length().sub(HALO.r).div(width), band = ring.mul(ring).negate().exp().mul(float(HALO.wide).div(width)).mul(smoothstep(0.05, 0.2, dir.y)), over = dir.y.mul(0.5).add(0.5).pow(2);
    return vec3(1, 0.9, 0.74).mul(band.mul(16).add(over.mul(0.34))).mul(this.gain); }
}
export const haloOn = (at, gain = float(1)) => TSL.nodeObject(new HaloLight(at, gain));
