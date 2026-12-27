// app/home/world/areas/old_planes/plane.js: TWO KINDS OF RETIRED AIRCRAFT, both our own and no real type: the hauler, a fat high-winged carrier with two propellers and a fin at each end of its
// tail, and the dart, a small jet that once flew along with the desert races and wears a number like the cars. Nose to +z, wheels on 0. And what comes off them: an engine, a wing.
//   hauler(w, { paint, band, number, engines: [left, right], cover, wing: how much of the right one is left, 0 to 1 })      dart(w, { paint, number, cover, fin, nose })
//   body(w, wears, [[z, half width, half height, middle's y], ...], { n, from, to, inner })   a skin drawn through sections; from, to: only so much of the way round; inner: seen from inside
//   slab(w, wears, root, tip)   a wing or a fin: each end { at: [x, y, z] its front edge, chord, thick, up: thick across x and not y }
//   radial(w)   an engine with nine cylinders, its shaft to +z, its middle at 0        prop(w, r, turn)
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { word, old, stand as standIn } from '../../props/index.js';

const TAU = Math.PI * 2, PI = Math.PI, sides = [-1, 1];
const SET = { file: 'props_between/between.glb', sheet: 'props_between/between', at: 60 };
const one = (w, node, o = {}) => { const was = w.foot; w.foot = -1e4; standIn(w, SET, node, o); w.foot = was; };   // made in Blender (tools/blender/props_between/between.py); no sand is blown on it from its own middle
export function body(w, wears, secs, { n = 20, from = 0, to = TAU, inner = false } = {}) {
  const make = (N) => { const whole = to - from > TAU - 1e-6, M = whole ? N : N + 1, p = [], ix = []; for (const [z, a, b, y] of secs) for (let j = 0; j < M; j++) { const t = from + (to - from) * j / N; p.push(a * Math.cos(t), y + b * Math.sin(t), z); }
    for (let i = 0; i + 1 < secs.length; i++) for (let j = 0; j < N; j++) { const a = i * M + j, b = i * M + (j + 1) % M, c = b + M, d = a + M, up = (secs[i + 1][0] > secs[i][0]) !== inner; ix.push(...(up ? [a, b, c, a, c, d] : [a, c, b, a, d, c])); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  return w.put(wears, make(n), () => make(Math.max(3, Math.round(n * (to - from) / TAU * 0.45)))); }
const CUT = [[0, 0], [0.22, 0.5], [0.6, 0.4], [1, 0.03], [1, -0.03], [0.6, -0.28], [0.22, -0.36]];
export function slab(w, wears, root, tip) { const ring = ({ at: [x, y, z], chord, thick, up }) => CUT.map(([c, t]) => new THREE.Vector3(up ? x + t * thick : x, up ? y : y + t * thick, z - c * chord)), A = ring(root), B = ring(tip), n = CUT.length, mid = new THREE.Vector3(), out = []; for (const v of [...A, ...B]) mid.add(v); mid.divideScalar(2 * n);
  const tri = (a, b, c) => { const m = a.clone().add(b).add(c).divideScalar(3).sub(mid); out.push(...(b.clone().sub(a).cross(c.clone().sub(a)).dot(m) < 0 ? [a, c, b] : [a, b, c])); }; for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(A[i], A[j], B[j]); tri(A[i], B[j], B[i]); } for (const q of [A, B]) for (let i = 1; i + 1 < n; i++) tri(q[0], q[i], q[i + 1]);
  return w.put(wears, () => { const g = new THREE.BufferGeometry().setFromPoints(out); g.computeVertexNormals(); return g; }); }

export function prop(w, r, turn = 0) { w.at(0, 0, 0, { rz: turn }, () => one(w, 'prop', { size: r / 1.84, far: 'black' })); }
export function radial(w) { one(w, 'radial', { seen: 'zinc' }); }

export function hauler(w, { paint = 'zinc', band = 'mustard', number = '', engines = [1, 1], cover = false, wing = 1 } = {}) {
  const b = old(band), seen = paint.replace(/^old /, ''); one(w, 'hauler', { paint, seen }); one(w, 'hbands', { paint: b, seen: band }); if (cover) one(w, 'hcover', { seen: 'cream' });
  for (const k of sides) { one(w, k > 0 ? (wing === 1 ? 'hwing' : 'hstub') : 'hwing_l', { paint, seen }); if (engines[(k + 1) / 2]) w.at(k * 4.7, 4.0, 0, 0, () => one(w, 'hengine', { paint: b, seen: band })); else one(w, 'hmount', { x: k * 4.7, y: 4.0, far: 'black' });
    if (number) for (const s of sides) w.at(k * 4.7, 0, -10.05, s * PI / 2, () => word(w, 'cream', number, 0.95, 0, 4.55, 0.11)); } }

export function dart(w, { paint = 'old cream', stripe = 'red', number = '7', cover = false, fin = true, nose = true } = {}) {
  const s = old(stripe), seen = paint.replace(/^old /, ''); one(w, 'dart', { paint, seen }); one(w, 'dtrims', { paint: s, seen: stripe }); if (nose) one(w, 'dnose', { paint: s, seen: stripe }); else one(w, 'dbare', { far: 'black' }); if (cover) one(w, 'dcover', { seen: 'cream' });
  for (const k of sides) w.at(k * 3, 1.475, -2.3, { rx: -PI / 2 }, () => w.fine(() => word(w, 'black', number, 1.1, 0, -0.5, 0)));
  if (fin) { one(w, 'dfin', { paint, seen }); for (const k of sides) w.at(0, 0, -5.0, k * PI / 2, () => word(w, 'black', number, 0.95, 0, 2.75, 0.1)); } }
