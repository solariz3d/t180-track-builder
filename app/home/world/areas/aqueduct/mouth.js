// app/home/world/areas/aqueduct/mouth.js: WHERE THE WATER GOES INTO THE ROCK AND COMES OUT. A block of cast concrete built against the cliff and into it, an arched
// opening in its face with the channel running through, dark behind. It stands before the rock, not in it, as the land has no holes.
//
//   mouth(m, { at, out, floor, orders, lamps })   adds one to a Mesher (surfaces 'concrete', 'dark' and 'lamp')
//     at      [x, y, z] where the dark begins, y the water's level        out  [x, z] the way out of the rock, length 1        floor(x, z)  the ground there
//     orders  the opening's arches from the face inwards, each narrower and set further back: [{ r, from }], r half its width, from m out from the dark
//     lamps   true: a row of lamps along each side of the channel, behind the last arch
import { resample } from './mesh.js';

export const PLAIN = [{ r: 3.55, from: 7 }], GRAND = [{ r: 7.0, from: 10 }, { r: 5.2, from: 7.6 }, { r: 3.55, from: 5.2 }];
const SPRING = 2.0, BED = -2.3, INTO = 18, N = 16;   // m over the water: where the arches spring, what the channel lies on. How far the block runs back into the rock

export function mouth(m, { at: A, out: [ox, oz], floor, orders = PLAIN, lamps = false }) {
  const P = (side, up, on) => [A[0] + oz * side + ox * on, A[1] + up, A[2] - ox * side + oz * on], yaw = Math.atan2(ox, oz), W = orders[0].r + 3, F = orders[0].from, TOP = SPRING + orders[0].r + 2.4;
  const face = (pts, [ds, du, dn], o = {}, name = 'concrete') => { const [a, b, c] = pts, e = b.map((v, k) => v - a[k]), f = c.map((v, k) => v - a[k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], d = [oz * ds + ox * dn, du, -ox * ds + oz * dn], turn = n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0, sw = (v) => (Array.isArray(v) && turn ? [...v].reverse() : v);
    m.quad(name, ...sw(pts), Object.fromEntries(Object.entries(o).map(([k, v]) => [k, sw(v)]))); };
  const shut = (on) => Math.max(0.04, Math.min(1, on / F)) ** 1.6;   // how much of the sky gets in there

  // each order: its own face round the opening, then its lining back to the next one
  orders.forEach(({ r, from }, k) => { const next = orders[k + 1], back = next ? next.from : 0, arc = (q, i) => [q * Math.cos(Math.PI * i / N), SPRING + q * Math.sin(Math.PI * i / N)], outer = (i) => { if (k) return arc(orders[k - 1].r, i); const c = Math.cos(Math.PI * i / N), s = Math.sin(Math.PI * i / N), t = Math.min(W / Math.max(1e-6, Math.abs(c)), (TOP - SPRING) / Math.max(1e-6, s)); return [c * t, SPRING + s * t]; }, w = k ? orders[k - 1].r : W, sky = shut(from);
    for (const s of [-1, 1]) { face([P(s * r, BED, from), P(s * w, BED, from), P(s * w, SPRING, from), P(s * r, SPRING, from)], [0, 0, 1], { r: 0.95 * sky, g: 0.3, b: [0.7, 0.5, 0.15, 0.3] }); face([P(s * r, BED, from), P(s * r, BED, back), P(s * r, SPRING, back), P(s * r, SPRING, from)], [-s, 0, 0], { r: [0.8 * sky, 0.8 * shut(back), 0.8 * shut(back), 0.8 * sky], g: 0.1, b: [0.9, 0.9, 0.3, 0.3] }); }
    for (let i = 0; i < N; i++) { const a = arc(r, i), b = arc(r, i + 1), c = outer(i + 1), d = outer(i), mid = Math.PI * (i + 0.5) / N; face([P(...a, from), P(...b, from), P(...c, from), P(...d, from)], [0, 0, 1], { r: 0.95 * sky, g: 0.3, b: 0.2 });
      face([P(...a, from), P(...b, from), P(...b, back), P(...a, back)], [-Math.cos(mid), -Math.sin(mid), 0], { r: [0.6 * sky, 0.6 * sky, 0.6 * shut(back), 0.6 * shut(back)], g: 0.05, b: 0.25 }); }
    // the ring of the arch: blocks set a hand proud of the face, a finger apart, the key stone further out
    for (let i = 0, n = 11; i < n; i++) { const e = 0.012, a0 = Math.PI * (i / n + e / 2), a1 = Math.PI * ((i + 1) / n - e / 2), key = i === (n - 1) / 2, q0 = r + 0.04, q1 = r + (k ? 0.85 : 1.25) + (key ? 0.35 : 0), z = from + (key ? 0.42 : 0.2), V = (a, q) => [q * Math.cos(a), SPRING + q * Math.sin(a)], o = { r: sky, g: 0.55, b: 0.12 }, am = (a0 + a1) / 2;
      face([P(...V(a0, q0), z), P(...V(a1, q0), z), P(...V(a1, q1), z), P(...V(a0, q1), z)], [0, 0, 1], o); face([P(...V(a0, q1), from), P(...V(a1, q1), from), P(...V(a1, q1), z), P(...V(a0, q1), z)], [Math.cos(am), Math.sin(am), 0], o); face([P(...V(a0, q0), from), P(...V(a1, q0), from), P(...V(a1, q0), z), P(...V(a0, q0), z)], [-Math.cos(am), -Math.sin(am), 0], { ...o, r: 0.6 * sky });
      for (const [a, s] of [[a0, 1], [a1, -1]]) face([P(...V(a, q0), from), P(...V(a, q1), from), P(...V(a, q1), z), P(...V(a, q0), z)], [Math.sin(a) * s, -Math.cos(a) * s, 0], { ...o, r: 0.6 * sky }); } });
  // the dark
  const r = orders[orders.length - 1].r; for (let i = 0; i < N; i++) { const a = Math.PI * i / N, b = Math.PI * (i + 1) / N; face([P(r * Math.cos(a), SPRING + r * Math.sin(a), 0), P(r * Math.cos(b), SPRING + r * Math.sin(b), 0), P(r * Math.cos(b), BED, 0), P(r * Math.cos(a), BED, 0)], [0, 0, 1], { r: 0, g: 0, b: 0 }, 'dark'); }

  // the block round it: its sides, its foot down to the lowest ground under it, drawn out toward the bottom, and a slab over it all
  let low = Infinity; for (const s of [-W, 0, W]) for (const on of [F, F / 2, 0]) { const q = P(s, 0, on); low = Math.min(low, floor(q[0], q[2]) - A[1]); } low = Math.min(low - 1.2, BED - 1);
  for (const s of [-1, 1]) face([P(s * W, BED, F), P(s * W, BED, -INTO), P(s * W, TOP, -INTO), P(s * W, TOP, F)], [s, 0, 0], { r: 1, g: 0.3, b: [0.4, 0.4, 0.1, 0.1] });
  const step = (up) => 0.09 * (BED - up), rows = resample([[0, 0, low], [0, 0, BED]], 2.4).map((q) => q[2]).reverse(); for (let j = 1; j < rows.length; j++) { const a = rows[j - 1], b = rows[j], wa = W + step(a), wb = W + step(b), fa = F + step(a), fb = F + step(b), wet = (s, up) => (Math.abs(s) < 1 ? 0.75 * Math.exp((up - BED) / 9) : 0.3);
    for (const [u, v] of [[-1, -0.42], [-0.42, 0.42], [0.42, 1]]) face([P(u * wa, a, fa), P(v * wa, a, fa), P(v * wb, b, fb), P(u * wb, b, fb)], [0, 0, 1], { r: 0.95, g: 0.2, b: [wet(u, a), wet(v, a), wet(v, b), wet(u, b)] });
    for (const s of [-1, 1]) face([P(s * wa, a, fa), P(s * wa, a, -INTO), P(s * wb, b, -INTO), P(s * wb, b, fb)], [s, 0, 0], { r: 0.95, g: 0.2, b: 0.2 }); }
  face([P(-W, BED, F), P(W, BED, F), P(W, BED, 0), P(-W, BED, 0)], [0, 1, 0], { r: 0.4, b: 0.8 });
  const bar = (w, up, h, f, o) => m.box('concrete', P(0, up + h / 2, (f - INTO) / 2), [w, h, f + INTO], { yaw, ...o }); bar(2 * W + 1.1, TOP, 0.85, F + 0.55, { g: 0.6, b: 0.25 }); bar(2 * W + 0.3, TOP + 0.85, 0.7, F - 0.5, { g: 0.5, b: 0.2 }); bar(2 * W + 0.7, BED - 0.75, 0.7, F + 0.35, { g: 0.6, b: 0.5 });
  if (lamps) for (const s of [-1, 1]) for (let on = 0.9; on < orders[orders.length - 1].from; on += 1.6) m.box('lamp', P(s * (r - 0.1), SPRING - 0.35, on), [0.12, 0.16, 0.7], { yaw });
  return { inside: P(0, SPRING + 0.6, 2.2), before: P(0, -1.2, F + 5) };
}
