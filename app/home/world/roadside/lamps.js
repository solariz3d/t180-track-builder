// app/home/world/roadside/lamps.js: THE STREET LAMPS, one shape stood at every place place.js gives. Pure: plain arrays. What their light does is glow.js.
//
//   make(line, spots) -> { strips: [], copies: [{ shape: 'lamp', x, y, z, yaw, tall, s, v, side, power, head: [x, y, z] }] }
//     y        the land at its foot        tall     what its height is multiplied by, so that every head hangs LAMP.height over the road's edge whatever the foot stands on
//     power    how strong this one burns, 1 the mean: no two lamps of an old road are the same, and one in twenty is on its last hours (LEAST)
//   shapes() -> { lamp: { near: { steel, lens }, far: { steel } } }, each { position, normal, uv, index } standing at the origin: +x away from the road, near and far changing
//     at CHANGE metres. lens is what shines (the kit's glow). It has no far version: from there on the glow of glow.js is the lamp
//   body() is the small maker of solids the signs use too
import { copies } from './lay.js';
import { OUT, LAMP } from './place.js';

export const CHANGE = 150;                    // m from the eye
export const SUNK = 0.5;                      // m: how far a foot goes into the land
const TIRED = 0.05;
export const LEAST = 0.7;                      // how weak a lamp may burn, 1 the mean

// a number from 0 to 1 that belongs to a place on a road, the same every time
export function chance(name, s, salt = 0) { let h = 2166136261 ^ salt; for (const c of `${name}|${Math.round(s * 10)}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const powerOf = (name, s) => (chance(name, s, 1) < TIRED ? LEAST : 0.85 + 0.3 * chance(name, s, 2));

// ---- solids: quads and tubes put into one set of arrays, every face looking out ----
const sub = (a, b) => a.map((c, k) => c - b[k]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((c) => c / l); };
export function body() {
  const P = [], N = [], T = [], I = [], point = (p, n, t) => { P.push(...p); N.push(...n); T.push(...t); return P.length / 3 - 1; };
  const it = {
    // a, b, c, d the way round a clock does NOT go, seen from outside. uv: [u0, v0, u1, v1], a at the first corner and c at the last
    quad(a, b, c, d, [u0, v0, u1, v1] = [0, 0, 1, 1]) { const n = unit(cross(sub(b, a), sub(d, a))), o = point(a, n, [u0, v0]); point(b, n, [u1, v0]); point(c, n, [u1, v1]); point(d, n, [u0, v1]); I.push(o, o + 1, o + 2, o, o + 2, o + 3); return it; },
    // round, along a way that keeps to the plane of x and y: r a radius for each of its points
    tube(way, r, sides, lid = false) { const first = P.length / 3; let run = 0; way.forEach((c, i) => { const d = unit(sub(way[Math.min(way.length - 1, i + 1)], way[Math.max(0, i - 1)])), e = cross([0, 0, 1], d); if (i) run += Math.hypot(...sub(c, way[i - 1]));
        for (let k = 0; k <= sides; k++) { const a = 2 * Math.PI * k / sides, n = [0, 1, 2].map((q) => Math.cos(a) * e[q] + Math.sin(a) * (q === 2 ? 1 : 0)); point(c.map((x, q) => x + n[q] * r[i]), n, [r[i] * a, run]); } });
      for (let i = 0; i + 1 < way.length; i++) for (let k = 0; k < sides; k++) { const a = first + i * (sides + 1) + k, b = a + 1, c = a + sides + 1, d = c + 1; I.push(a, b, c, b, d, c); }
      if (lid) { const e = way[way.length - 1], o = P.length / 3; for (let k = 0; k < sides; k++) { const a = -2 * Math.PI * k / sides; point([e[0] + r[r.length - 1] * Math.cos(a), e[1], e[2] + r[r.length - 1] * Math.sin(a)], [0, 1, 0], [0, 0]); } for (let k = 1; k + 1 < sides; k++) I.push(o, o + k, o + k + 1); } return it; },
    done: () => ({ position: Float32Array.from(P), normal: Float32Array.from(N), uv: Float32Array.from(T), index: Uint16Array.from(I) }),
  };
  return it;
}

export function shapes() {
  const H = LAMP.height, A = LAMP.arm, near = body(), lens = body(), far = body();
  near.tube([[0, -SUNK, 0], [0, 0.1, 0]], [0.23, 0.2], 6, true).tube([[0, 0.1, 0], [0, 6.9, 0]], [0.095, 0.06], 8);
  near.tube([[0, 6.9, 0], [-0.16, H - 0.28, 0], [-0.62, H + 0.02, 0], [-1.35, H + 0.12, 0], [-A + 0.3, H + 0.1, 0]], [0.055, 0.05, 0.045, 0.04, 0.036], 5).tube([[0, 6.1, 0], [-0.75, H - 0.02, 0]], [0.032, 0.032], 3);
  // the little door at a man's knee, where the wires are joined
  { const x = 0.11, y0 = 0.45, y1 = 0.95, w = 0.07; near.quad([x, y0, w], [x, y0, -w], [x, y1, -w], [x, y1, w]).quad([0, y0, w], [x, y0, w], [x, y1, w], [0, y1, w]).quad([x, y0, -w], [0, y0, -w], [0, y1, -w], [x, y1, -w]).quad([0, y1, w], [x, y1, w], [x, y1, -w], [0, y1, -w]); }
  // the head: a flat box, thin at its nose, its glass on the underside at H
  { const a = -A + 0.36, b = -A - 0.36, w = 0.15, n = 0.11, p = (x, y, z) => [x, y, z], U0 = p(a, H + 0.16, w), U1 = p(a, H + 0.16, -w), U2 = p(b, H + 0.07, -n), U3 = p(b, H + 0.07, n), D0 = p(a, H, w), D1 = p(a, H, -w), D2 = p(b, H, -n), D3 = p(b, H, n);
    near.quad(U0, U1, U2, U3).quad(D3, D0, U0, U3).quad(D1, D2, U2, U1).quad(D0, D1, U1, U0).quad(D2, D3, U3, U2).quad(D0, D3, D2, D1);
    lens.quad(p(-A + 0.26, H - 0.006, 0.1), p(-A - 0.26, H - 0.006, 0.08), p(-A - 0.26, H - 0.006, -0.08), p(-A + 0.26, H - 0.006, -0.1)); }
  far.tube([[0, -SUNK, 0], [0, H, 0]], [0.1, 0.07], 3).tube([[0, H - 0.05, 0], [-A - 0.36, H + 0.06, 0]], [0.05, 0.13], 3);
  return { lamp: { near: { steel: near.done(), lens: lens.done() }, far: { steel: far.done() } } };
}

// a thing's place from its spot: the same sums as every post beside the road
export const spotAt = (line, { s, side }, out) => { const from = line.closed || s < line.length ? s : s - 1e-3; return copies(line, from, from + 1e-3, 1, out, { side })[0]; };
export function make(line, { lamps }) {
  const list = lamps.map((l) => { const c = spotAt(line, l, OUT.lamp), yaw = c.yaw + (chance(line.road.name, l.s, 3) - 0.5) * 0.05, top = c.edge + LAMP.height;
    return { shape: 'lamp', x: c.x, y: c.foot, z: c.z, yaw, tall: (top - c.foot) / LAMP.height, s: c.s, v: c.v, side: l.side, power: powerOf(line.road.name, l.s), head: [c.x - LAMP.arm * Math.cos(yaw), top, c.z + LAMP.arm * Math.sin(yaw)] }; });
  return { strips: [], copies: list };
}
