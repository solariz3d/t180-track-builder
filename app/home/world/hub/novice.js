// app/home/world/hub/novice.js: THE BEGINNERS' PODIUM, under the spiral (novice_plan.js says where): a round stone a metre high on a wider step, with a lit groove, and on its far edge a dark panel that carries the car's name
// in lit letters and says that this is the one to start with. A bar of light hangs over it from the spiral. Its light is warm and never goes out, among the cool lamps of the bays. The car on it is ../protocars.js's.
// A part as sizes.js has it: build(ctx, S, mats, name) -> { group, footprints, dispose }.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { noviceSpot, PLATE_R, STEP } from './novice_plan.js';
import { SLAB } from './roads_shape.js';
const { texture, uv, vec3, float, length, positionWorld, normalWorld, max } = TSL;

const SAY = 'START HERE', WARM = [1, 0.74, 0.42], RING = { out: 0.24, in: 0.32, up: 0.004 }, W = 1024, H = 200, FOOT = 8, BAR = { down: 0.16, half: 1.7, wide: 0.09, thick: 0.05 }, POOL = 1.5;   // m in from the plate's edge; px a line of letters; px they stand off its edge; the bar's place under the spiral and its size; how bright it lies on the stone

function letters(lines) {
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H * lines.length; const c = canvas.getContext('2d'); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  lines.forEach((t, i) => { let size = 210; const font = () => { c.font = `600 ${size}px "Bahnschrift", "Segoe UI", Arial, sans-serif`; }; font(); while (size > 24 && c.measureText(t).width > W - 24) { size -= 4; font(); } c.fillText(t, W / 2, H * (i + 1) - FOOT); });
  const tex = new THREE.CanvasTexture(canvas); tex.anisotropy = 8; return tex; }

export function build(ctx, S, mats, name) {
  const q = noviceSpot(S), B = q.block, group = new THREE.Group(), own = [], keep = (x) => (own.push(x), x), turn = new THREE.Matrix4().makeRotationY(-q.a); group.name = 'hub-novice';
  const add = (g, m, n) => { const o = new THREE.Mesh(keep(g), keep(m)); o.name = n; group.add(o); return o; };
  const lathe = (list) => new THREE.LatheGeometry(list.map(([r, y]) => new THREE.Vector2(r, y)), 96).translate(q.x, 0, q.z);
  const plate = lathe([[STEP.r, -0.02], [STEP.r, STEP.h - 0.05], [STEP.r - 0.05, STEP.h], [PLATE_R, STEP.h], [PLATE_R, q.top - 0.05], [PLATE_R - 0.05, q.top], [0.001, q.top]]);
  // the panel: x along the radius, z across it
  add(new THREE.BoxGeometry(2 * B.deep, q.top + B.high - STEP.h, 2 * B.half).translate(B.r, (STEP.h + q.top + B.high) / 2, B.along).applyMatrix4(turn), mats.mat(() => vec3(0.03, 0.034, 0.04), false), 'hub-novice-panel');
  add(plate, mats.concreteMat((P, N) => { const up = N.y.abs().greaterThan(0.6), side = mats.byFace(P, N); return [TSL.select(up, P.x, side[0]), TSL.select(up, P.z, side[1])]; }, 1.12), 'hub-novice');
  // the bar's own light on the stone: from a line overhead, by how far off and how squarely a face looks up at it
  const barY = q.ceil - BAR.down, stone = group.children[1].material; { const P = positionWorld, d = P.xz.sub(TSL.vec2(q.x, q.z)), along = TSL.vec2(-Math.sin(q.a), Math.cos(q.a)), t = d.dot(along).clamp(-BAR.half, BAR.half), to = vec3(float(q.x).add(along.x.mul(t)), barY, float(q.z).add(along.y.mul(t))).sub(P), far = length(to);
    stone.colorNode = stone.colorNode.add(vec3(...WARM).mul(mats.concrete(P.x, P.z)).mul(max(normalWorld.dot(to.div(far)), 0)).mul(float(POOL * 2).div(far.mul(far).add(0.6)))); }
  // the groove's light, the name and the line under it, on the panel's face
  const glow = (k) => { const m = mats.basic(); m.colorNode = vec3(...WARM).mul(k); return m; };
  const ring = add(new THREE.RingGeometry(PLATE_R - RING.in, PLATE_R - RING.out, 96).rotateX(-Math.PI / 2).translate(q.x, q.top + RING.up, q.z), glow(2.2), 'hub-novice-ring');
  const lamp = add(new THREE.BoxGeometry(BAR.wide, BAR.thick, 2 * BAR.half).translate(q.r, barY, 0).applyMatrix4(turn), glow(5), 'hub-novice-lamp');
  add(mergeGeometries([new THREE.BoxGeometry(BAR.wide + 0.05, 0.05, 2 * BAR.half + 0.05).translate(q.r, barY + 0.045, 0), ...[-1.2, 1.2].map((z) => { const end = q.under(z) + SLAB / 4; return new THREE.CylinderGeometry(0.012, 0.012, end - barY, 6).translate(q.r, (barY + end) / 2, z); })], false).applyMatrix4(turn), mats.steelMat(), 'hub-novice-hanger');
  const tex = keep(letters([String(name).trim().toUpperCase(), SAY])), pos = [], uvs = [], ix = [], line = (n, x0, x1, y0, high, by = 0) => { const half = high * W / H / 2, v = pos.length / 3; for (const [t, s] of [[0, -1], [0, 1], [1, 1], [1, -1]]) { pos.push(x0 + (x1 - x0) * t, y0 + t * high, B.along + by - s * half); uvs.push((s + 1) / 2, 1 - (n + 1 - t) / 2); } ix.push(v, v + 1, v + 2, v, v + 2, v + 3); };
  const face = B.r + B.deep + 0.012; line(0, face, face, q.top + 1.22, 0.46); line(1, face, face, q.top + 0.88, 0.27, 0.42);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(ix); g.computeVertexNormals(); g.applyMatrix4(turn);
  const m = glow(1.7); m.transparent = true; m.depthWrite = false; m.opacityNode = texture(tex, uv()).a; const sign = add(g, m, 'hub-novice-name');
  for (const o of [ring, sign, lamp]) o.userData.noShadow = true;
  return { group, footprints: [{ kind: 'disc', x: q.x, z: q.z, r: STEP.r, y0: 0, y1: STEP.h }, { kind: 'disc', x: q.x, z: q.z, r: PLATE_R, y0: 0, y1: q.top }, { kind: 'box', x: B.r * Math.cos(q.a) - B.along * Math.sin(q.a), z: B.r * Math.sin(q.a) + B.along * Math.cos(q.a), hr: B.deep, ht: B.half, a: q.a, y0: 0, y1: q.top + B.high }], dispose() { own.forEach((x) => x.dispose()); } };
}
