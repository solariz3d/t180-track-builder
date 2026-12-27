// app/home/world/areas/dishes/dish.js: ONE LISTENING DISH, 12 m across on a white tower, and what is laid flat on the sand between them. Our own design: no real instrument.
//   dish(w, x, z, { turn, up, bare, seed })   stands on the land at x, z. turn: the way it looks (0: +z); up: how high, radians; bare: its panels are off, for mending
//   apron(w, paint, x, z, rx, rz)             a patch of gravel that follows the land, its corners round
//   strip(w, paint, [[x, z], ...], wide)      a narrow one along a line: a cable's cover, a path
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { rnd, under } from '../../props/index.js';
import { stand } from '../../props/made.js';
import { tuft } from '../../props/dry.js';

const TAU = Math.PI * 2;
const SET = { file: 'props_between/between.glb', sheet: 'props_between/between', at: 60 };
const one = (w, node, o = {}) => { const was = w.foot; w.foot = -1e4; stand(w, SET, node, o); w.foot = was; };   // made in Blender (tools/blender/props_between/between.py); no sand is blown on it from its own middle
export const R = 6, F = 4.6, PIVOT = 6.4;   // m: the bowl's radius, how far its focus stands off its middle, how high it turns
export function dish(w, x, z, { turn = 0, up = 0.66, bare = false, seed = 1 } = {}) {
  const r = rnd(seed), G = w.ground, y = Math.min(G(x - 2, z), G(x + 2, z), G(x, z - 2), G(x, z + 2)), top = Math.max(G(x - 2, z), G(x + 2, z), G(x, z - 2), G(x, z + 2)) - y + 0.25;
  (w.stood ||= []).push({ x, z, r: 4 });
  under(w, x, z, 0, 5.6, 5.6, 0.7); for (let i = 0; i < 6; i++) { const a = r() * TAU, q = 3.3 + 0.5 * r(); tuft(w, x + q * Math.cos(a), z + q * Math.sin(a), 0.7 + 0.8 * r(), a); }
  w.at(x, y, z, turn, () => {
    w.cyl('concrete', 3.1, 3.0, top + 0.5, 0, -0.5, 0, { seg: 28 }); one(w, 'dishfoot', { y: top, size: [1, (PIVOT - top) / 6.26, 1], seen: 'white' });
    // all that turns: the hub, the weights behind it, the bowl, and the ear on its four legs
    w.at(0, PIVOT, 0, { rx: -up }, () => one(w, bare ? 'dishbare' : 'dish', { seen: 'white' }));
    // sand has blown against the foot; one of them has had a visit from a bird
    if (r() < 0.4) w.fine(() => { for (let i = 0; i < 14; i++) { const a = i * 2.4, q = 0.5 + 0.35 * r(); w.tube('straw', [[q * Math.cos(a) + 0.9, PIVOT - 1.05, q * Math.sin(a) - 0.9], [q * Math.cos(a + 1.2) + 0.9, PIVOT - 0.93, q * Math.sin(a + 1.2) - 0.9]], 0.02, 3); } });
  });
}

export function apron(w, paint, x, z, rx, rz, { up = 0.08, soft = 0.72, rings = 7, n = 80 } = {}) {
  const p = [x, w.ground(x, z) + up, z], ix = [], e = (v) => Math.sign(v) * Math.abs(v) ** soft;
  for (let i = 1; i <= rings; i++) for (let j = 0; j < n; j++) { const a = j * TAU / n, q = i / rings * (1 + 0.02 * Math.sin(a * 5 + x) + 0.012 * Math.sin(a * 11 + z)), X = x + rx * q * e(Math.cos(a)), Z = z + rz * q * e(Math.sin(a)); p.push(X, w.ground(X, Z) + (i === rings ? -0.05 : up), Z); }
  for (let j = 0; j < n; j++) { ix.push(0, 1 + (j + 1) % n, 1 + j); for (let i = 1; i < rings; i++) { const a = 1 + (i - 1) * n + j, b = 1 + (i - 1) * n + (j + 1) % n; ix.push(a, b, a + n, b, b + n, a + n); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); w.put(paint, g);
}
export function strip(w, paint, pts, wide, up = 0.07) {
  for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], L = Math.hypot(c - a, d - b), n = Math.max(1, Math.round(L / 4)), nx = -(d - b) / L * wide / 2, nz = (c - a) / L * wide / 2, P = (t, k) => { const X = a + (c - a) * t + nx * k, Z = b + (d - b) * t + nz * k; return [X, w.ground(X, Z) + up, Z]; };
    for (let j = 0; j < n; j++) w.plate(paint, [P(j / n, -1), P((j + 0.97) / n, -1), P((j + 0.97) / n, 1), P(j / n, 1)], 0.2); }
}
