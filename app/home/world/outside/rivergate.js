// app/home/world/outside/rivergate.js: WHERE THE RIVER LEAVES. The canyon is closed, so the water goes out under its wall: a low wide mouth in an upright face
// (tools/land/south.cjs mouth() raises that face), the water running some 30 m in, and fallen rocks standing in it before the mouth, too close for anyone to pass between.
//   GATE            the mouth as landdraw.js mouthsOf() takes one: { name, x, z, y, heading, opening, shelf }. Its floor lies under the water
//   through(river)  the network's river with its last metres under the rock. RIVER itself ends before the wall, so the land is not cut open there
//   fallen()        the rocks before it, one geometry in the world's own metres
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { RIVER } from './network.js';
import { rng } from './scatter.js';

const FACE = 10.2, IN = 33, DEEP = 1.1;   // m past the river's last point to the face; how far in the mouth goes; the water in it
const p = RIVER.p, n = p.length, [ex, level, ez] = p[n - 1], l = Math.hypot(ex - p[n - 2][0], ez - p[n - 2][2]), dir = [(ex - p[n - 2][0]) / l, (ez - p[n - 2][2]) / l];
const on = (v, u = 0) => [ex + dir[0] * v - dir[1] * u, ez + dir[1] * v + dir[0] * u];   // v on along the river, u across it
export const GATE = { name: 'river gate', x: on(FACE)[0], z: on(FACE)[1], y: level - DEEP, heading: Math.atan2(-dir[1], -dir[0]) * 180 / Math.PI, opening: { w: 15, h: 5.4 + DEEP, depth: IN, arch: 0.7 }, shelf: { w: 60, d: 60, top: level + 34 } };

export function through(river = RIVER) {
  const more = [8, 16, 24, FACE + IN - 1.5], half = [8.6, 7.4, 7.2, 6.6], add = (a, b) => [...a, ...b];
  return { p: add(river.p, more.map((v) => { const [x, z] = on(v); return [x, level - 0.0007 * v, z]; })), half: add(river.half, half), bed: add(river.bed, more.map(() => DEEP)), valley: add(river.valley, more.map(() => 1)) };
}

/** the rocks: a row across the water with less than a metre and a half between any two, and some that rolled further */
export function fallen() {
  const r = rng(4711), pos = [], put = (v, u, R, tall) => { const g = new THREE.IcosahedronGeometry(1, 3), q = g.attributes.position, a = r() * 6.28, long = 1 + 0.35 * r(), k = [r() * 9, r() * 9, r() * 9], [x, z] = on(v, u);
    for (let i = 0; i < q.count; i++) { let X = q.getX(i), Y = q.getY(i), Z = q.getZ(i); const m = 1 + 0.13 * Math.sin(3.1 * X + k[0]) * Math.cos(2.7 * Y + k[1]) + 0.09 * Math.sin(5.3 * Z + k[2] + 2 * X) - 0.16 * Math.max(0, Math.abs(X) - 0.72) - 0.16 * Math.max(0, Math.abs(Z) - 0.72); X *= m * R * long; Y *= m * R * tall; Z *= m * R; pos.push(x + X * Math.cos(a) - Z * Math.sin(a), level - 0.7 + Y, z + X * Math.sin(a) + Z * Math.cos(a)); } };
  for (let u = -10.5; u <= 10.6; u += 3.5) put(3.2 + 1.6 * Math.sin(u * 1.7), u + 0.4 * Math.sin(u * 5), 1.65 + 0.55 * r(), 1.0 + 0.45 * r());   // the row
  for (const [v, u, R] of [[-3, -6.5, 1.3], [-5.5, 2.4, 1.1], [-1.4, 7.4, 1.5], [-9, 9.6, 1.9], [-7, -12.4, 2.2], [7.8, -11.4, 2.7], [7.4, 11.8, 2.9], [-14, -10.5, 1.2], [1, 13.6, 2.1]]) put(v, u, R, 0.8 + 0.4 * r());
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
