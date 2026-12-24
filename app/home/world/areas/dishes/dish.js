// app/home/world/areas/dishes/dish.js: ONE LISTENING DISH, 12 m across on a white tower, and what is laid flat on the sand between them. Our own design: no real instrument.
//   dish(w, x, z, { turn, up, bare, seed })   stands on the land at x, z. turn: the way it looks (0: +z); up: how high, radians; bare: its panels are off, for mending
//   apron(w, paint, x, z, rx, rz)             a patch of gravel that follows the land, its corners round
//   strip(w, paint, [[x, z], ...], wide)      a narrow one along a line: a cable's cover, a path
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { rnd } from '../../props/index.js';

const TAU = Math.PI * 2, PI = Math.PI, sides = [-1, 1];
export const R = 6, F = 4.6, PIVOT = 6.4;   // m: the bowl's radius, how far its focus stands off its middle, how high it turns
const deep = (r) => r * r / (4 * F);

// a piece of the bowl from r0 to r1 and a0 to a1, opening to +z. back: its other face
function bowl(r0, r1, a0, a1, rings, n, back = false) {
  const p = [], N = [], ix = [], k = back ? -1 : 1, off = back ? -0.07 : 0;
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= n; j++) { const r = r0 + (r1 - r0) * i / rings, a = a0 + (a1 - a0) * j / n, x = r * Math.cos(a), y = r * Math.sin(a), l = Math.hypot(r / (2 * F), 1); p.push(x, y, deep(r) + off); N.push(-x / (2 * F) / l * k, -y / (2 * F) / l * k, k / l); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1, c = b + 1, d = a + 1; ix.push(...(back ? [a, c, b, a, d, c] : [a, b, c, a, c, d])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(ix); return g;
}
const skin = (w, r0, r1, a0, a1, rings, n) => { for (const back of [false, true]) w.put(back ? 'grey' : 'white', bowl(r0, r1, a0, a1, rings, n, back), () => bowl(r0, r1, a0, a1, Math.min(rings, 2), Math.max(1, Math.round(n / 2.6)), back)); };

export function dish(w, x, z, { turn = 0, up = 0.66, bare = false, seed = 1 } = {}) {
  const r = rnd(seed), G = w.ground, y = Math.min(G(x - 2, z), G(x + 2, z), G(x, z - 2), G(x, z + 2)), top = Math.max(G(x - 2, z), G(x + 2, z), G(x, z - 2), G(x, z + 2)) - y + 0.25;
  (w.stood ||= []).push({ x, z, r: 4 });
  w.at(x, y, z, turn, () => {
    w.cyl('concrete', 3.1, 3.0, top + 0.5, 0, -0.5, 0, { seg: 28 }); w.at(0, top, 0, 0, () => {
      const h = PIVOT - top - 1.2; w.cyl('old white', 1.25, 0.85, h, 0, 0, 0, { seg: 24 }); w.cyl('grey', 1.15, 1.15, 0.28, 0, h, 0, { seg: 24 });
      w.fine(() => { for (let i = 0; i < 12; i++) { const a = i * TAU / 12; w.cyl('rusted', 0.05, 0.05, 0.12, 1.45 * Math.cos(a), 0, 1.45 * Math.sin(a), { seg: 6 }); }
        w.box('green', 0.8, 1.9, 0.08, 0, 0.08, -1.2, { rx: 0.07 }); w.box('zinc', 0.55, 0.75, 0.3, 1.32, 0.7, 0); w.tube('black', [[1.3, 0.75, 0.1], [1.7, 0.02, 0.2], [2.9, 0.02, 0.2]], 0.04, 6);
        for (const k of [-0.22, 0.22]) w.tube('grey', [[k - 1.45, 0, 0], [k - 1.05, h, 0]], 0.02, 5); for (let i = 1; i < 12; i++) w.tube('grey', [[-1.67 + 0.4 * i / 12, h * i / 12, 0], [-1.23 + 0.4 * i / 12, h * i / 12, 0]], 0.014, 4);
        w.ring('grey', 1.75, 0.025, 0, h + 1.05, 0, { rx: PI / 2, seg: 24 }); for (let i = 0; i < 8; i++) { const a = (i + 0.5) * TAU / 8; w.tube('grey', [[1.75 * Math.cos(a), h + 0.05, 1.75 * Math.sin(a)], [1.75 * Math.cos(a), h + 1.05, 1.75 * Math.sin(a)]], 0.02, 4); } });
      w.cyl('zinc', 1.85, 1.85, 0.06, 0, h, 0, { seg: 24 }); for (const k of sides) w.box('old white', 0.36, 2.0, 1.1, k * 1.15, h + 0.2, 0); w.cyl('grey', 0.34, 0.34, 2.9, 0, PIVOT - top, 0, { axis: 'x', seg: 14 });
    });
    // all that turns: the hub, the weights behind it, the bowl, and the ear on its four legs
    w.at(0, PIVOT, 0, { rx: -up }, () => {
      w.cyl('old white', 1.0, 1.25, 1.35, 0, 0, 0.3, { axis: 'z', seg: 20 }); for (const k of sides) w.box('grey', 0.3, 0.5, 2.6, k * 0.62, -0.25, -1.3); w.box('rusted', 1.7, 1.1, 0.75, 0, -0.55, -2.5);
      w.at(0, 0, 0.95, 0, () => {
        if (!bare) { skin(w, 0.02, R, 0, TAU, 7, 40); w.ring('grey', R, 0.06, 0, 0, deep(R) - 0.03, { seg: 40 }); }
        else { for (const [a, b, i] of [[0, 1, 0], [1, 2, 0], [2, 3, 0], [6, 7, 0], [7, 8, 0], [11, 12, 0], [0, 1, 1], [1, 2, 1], [7, 8, 1]]) skin(w, i ? 3.1 : 0.4, i ? R : 3.0, a * TAU / 12, b * TAU / 12, 3, 4); }
        w.fine(() => { for (let i = 0; i < 12; i++) { const a = i * TAU / 12, c = Math.cos(a), s = Math.sin(a), at = (q, o) => [q * c, q * s, deep(q) + o]; if (!bare) w.tube('grey', [at(1.2, 0.012), at(3, 0.012), at(4.6, 0.012), at(R, 0.012)], 0.016, 3); w.tube('grey', [[0.95 * c, 0.95 * s, -0.55], at(3, -0.42), at(R, -0.1)], 0.05, 5); w.tube('grey', [at(3, -0.42), at(3.1, -0.06)], 0.03, 4); } if (!bare) w.ring('grey', 3.05, 0.016, 0, 0, deep(3.05) + 0.012, { seg: 40 }); });
        for (const q of [3, R]) if (bare || q === 3) w.ring('grey', q, 0.05, 0, 0, deep(q) - (q === R ? 0.1 : 0.42), { seg: 32 });
        for (let i = 0; i < 4; i++) { const a = (i + 0.5) * TAU / 4, c = Math.cos(a), s = Math.sin(a); w.tube('white', [[3.9 * c, 3.9 * s, deep(3.9)], [0.32 * c, 0.32 * s, F]], 0.055, 6); }
        w.cyl('old white', 0.42, 0.36, 0.8, 0, 0, F + 0.2, { axis: 'z', seg: 16 }); w.cyl('black', 0.3, 0.2, 0.3, 0, 0, F - 0.32, { axis: 'z', seg: 14 });
      });
    });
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
