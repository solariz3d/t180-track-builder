// app/home/world/hub/speakers.js: THE HUB'S SPEAKERS, drawn: a cast concrete cabinet on a foot, its front set back, with a horn over two cones. Where they stand is
// speakers_plan.js; what comes out of them is ../sound/music.js. A part as sizes.js has it: build(ctx, S, mats) -> { group, footprints, dispose }.
// The protos' hall has four of the same: hallSpeakers(P) -> { cast, front, glass }, shapes in that place's own metres for its build (areas/protos/index.js), in whose stone and light they stand.
// All of the hub's are three meshes, one to a material, whatever their number.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { strip } from './materials.js';
import { speakerSpots, hallSpots, CAB } from './speakers_plan.js';

const LIP = 0.07, BACK = 0.055, ROUND = 0.05;   // m: the cabinet's edge round the front; how far the front is set back; its corners
const CONES = [{ y: 0.5, r: 0.23 }, { y: 1.04, r: 0.23 }], HORN = { y: 1.62, w: 0.36, h: 0.2, deep: 0.2, throat: 0.05 };

// one speaker at the origin, its foot on the floor, looking along +z
function parts() {
  const { h, half: w, deep: d, foot: F } = CAB, H = h - F.h, move = (g, x, y, z) => { g.translate(x, y, z); return g; };
  const round = (x0, y0, x1, y1, r) => { const s = new THREE.Shape(); s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1); s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s; };
  const shell = round(-w, 0, w, H, ROUND); shell.holes.push(round(-w + LIP, LIP, w - LIP, H - LIP, ROUND / 2));
  const cab = move(new THREE.ExtrudeGeometry(shell, { depth: 2 * d, bevelEnabled: false, curveSegments: 3 }), 0, F.h, -d), back = move(new THREE.PlaneGeometry(2 * (w - LIP / 2), H - LIP).rotateY(Math.PI), 0, F.h + H / 2, -d + 0.004);
  const foot = move(new THREE.BoxGeometry(2 * (w + F.out), F.h, 2 * (d + F.out)), 0, F.h / 2, 0), z = d - BACK;
  // the front plate with its three openings, and round each cone a ring
  const plate = round(-w + LIP, LIP, w - LIP, H - LIP, ROUND / 2), hole = (y, r) => { const p = new THREE.Path(); p.absarc(0, y - F.h, r, 0, 2 * Math.PI, true); plate.holes.push(p); };
  for (const c of CONES) hole(c.y, c.r); { const p = new THREE.Path(), y = HORN.y - F.h; p.moveTo(-HORN.w, y - HORN.h); p.lineTo(-HORN.w, y + HORN.h); p.lineTo(HORN.w, y + HORN.h); p.lineTo(HORN.w, y - HORN.h); p.closePath(); plate.holes.push(p); }
  const steel = [move(new THREE.ShapeGeometry(plate, 14), 0, F.h, z)], dark = [];
  for (const c of CONES) { steel.push(move(new THREE.TorusGeometry(c.r, 0.014, 6, 28), 0, c.y, z));
    // its soft edge and the cap in its middle are lighter than the cone, or it looks like a hole
    const turned = (list) => move(new THREE.LatheGeometry(list.map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 24).rotateX(Math.PI / 2), 0, c.y, z);
    steel.push(turned([[c.r, 0], [c.r - 0.012, 0.012], [c.r - 0.026, 0.012], [c.r - 0.038, -0.002]]), turned([[c.r * 0.34, -0.092], [c.r * 0.27, -0.064], [c.r * 0.14, -0.048], [0.0001, -0.044]])); dark.push(turned([[c.r - 0.036, -0.002], [c.r * 0.33, -0.094]])); }
  // the horn: a mouth that narrows in three steps to its throat
  const at = (k) => { const e = Math.cos(k * Math.PI / 2) ** 1.6, x = HORN.throat + (HORN.w - HORN.throat) * e, y = HORN.throat + (HORN.h - HORN.throat) * e, q = z - HORN.deep * k; return [[-x, HORN.y - y, q], [x, HORN.y - y, q], [x, HORN.y + y, q], [-x, HORN.y + y, q]]; }, pos = [];
  for (let i = 0; i < 4; i++) { const p = at(i / 4), q = at((i + 1) / 4); for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; pos.push(...p[k], ...p[n], ...q[n], ...p[k], ...q[n], ...q[k]); } }
  const horn = new THREE.BufferGeometry(); horn.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); horn.computeVertexNormals(); steel.push(horn); dark.push(move(new THREE.PlaneGeometry(2.2 * HORN.throat, 2.2 * HORN.throat), 0, HORN.y, z - HORN.deep));
  return { stone: [cab, back, foot], steel, dark };
}

export function build(ctx, S, mats) {
  const group = new THREE.Group(), spots = speakerSpots(S), one = parts(), made = []; group.name = 'speakers';
  const stuff = { stone: mats.concreteMat(mats.byFace, 0.92), steel: mats.steelMat(), dark: mats.mat(() => TSL.vec3(0.062, 0.06, 0.057)) };
  for (const [k, list] of Object.entries(one)) { const g = mergeGeometries(list.map(strip)), all = spots.map((q) => g.clone().rotateY(Math.atan2(q.forward[0], q.forward[2])).translate(q.x, 0, q.z)), m = new THREE.Mesh(mergeGeometries(all), stuff[k]);
    m.name = `speakers, ${k}`; g.dispose(); for (const x of [...all, ...list]) x.dispose(); group.add(m); made.push(m); }
  return { group, footprints: spots.map((q) => ({ kind: 'box', x: q.x, z: q.z, hr: CAB.deep, ht: CAB.half, a: q.a, y0: 0, y1: CAB.h })), dispose: () => { for (const m of made) { m.geometry.dispose(); m.material.dispose(); } } };
}

// as areas/protos/shapes.js makes its own: loose triangles with the uv in metres on the face, and a colour that says how much sky they see
export function hallSpeakers(P) {
  // the hub's stuff is drawn from both sides and this place's from one: what belongs to the front has to look to the front
  const forward = (g) => { const p = g.attributes.position, n = g.attributes.normal, a = [0, 1, 2].map(() => new THREE.Vector3());
    for (let i = 0; i < p.count; i += 3) { a.forEach((v, k) => v.fromBufferAttribute(p, i + k)); if (a[1].clone().sub(a[0]).cross(a[2].clone().sub(a[0])).z >= -1e-9) continue; for (const q of [p, n]) for (let k = 0; k < 3; k++) { const v = q.array[3 * i + 3 + k]; q.array[3 * i + 3 + k] = q.array[3 * i + 6 + k]; q.array[3 * i + 6 + k] = v; }
      for (let k = i; k < i + 3; k++) if (n.getZ(k) < 0) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k)); } return g; };
  const one = parts(), out = {}, dressed = (g) => { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), col = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) { const k = i - i % 3, [x, y, z] = [n.getX(k), n.getY(k), n.getZ(k)].map(Math.abs); uv.set(y >= x && y >= z ? [p.getX(i), -p.getZ(i)] : x >= z ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)], i * 2); col.set([1, 0, 0, 1], i * 4); }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); return g; };
  for (const [k, to] of [['stone', 'cast'], ['steel', 'front'], ['dark', 'glass']]) { const g = mergeGeometries(one[k].map(strip)); if (k !== 'stone') forward(g); out[to] = hallSpots(P).map((q) => dressed(g.clone().rotateY(Math.atan2(-Math.cos(q.turn), -Math.sin(q.turn))).translate(q.own[0], P.top, q.own[1]))); g.dispose(); for (const x of one[k]) x.dispose(); }
  return out;
}
