// app/home/world/areas/aqueduct/fall.js: WHERE THE AQUEDUCT ENDS. Its last pier stands at the outer edge of the pool round the hub's foot. The water comes down before it from ledge to ledge, each
// wider than the one over it, into that pool; and from the second ledge a thin channel goes on over the pool to the planted ring. The dam's area builds it; the pool (roadside/ring/pools.js,
// jets.js) reads the plan, for the white where the water comes in and the drops at every ledge.
//
//   fallPlan(foot) -> { p, E, r, yaw, tiers, pool, own(x, z), side(x, z), edge }     foot: pools.js footOf(edge), so all of it stands further out round a larger hub. Pure
//     p      the aqueduct's way, cut where the last pier stands     E: that point [x, y, z], y the water's level     yaw: a group's rotation.y that lays its z toward the hub
//     tiers  [{ z, y, w }] the spout and the five ledges: the front lip's place, the water on it, how wide     pool: { z, w } where the last fall lands
//     own    own metres of the fall (x across, z toward the hub) -> the world's [x, z]; side the way back     edge: how far out the hub reaches, m
//   fallSolids(plan) -> [solid]     the piers, columns, posts and the lowest ledge for the one who walks (walk/walker.js)
//   buildFall({ THREE, plan }) -> { solid, falls, still, tris }    solid: a Mesher with the concrete; one shape of falling water, one of still, in the fall's own metres, y the world's
import { AQUEDUCT } from '../links.js';
import { Mesher, resample } from './mesh.js';

const BACK = 12.5, G = 9.81, THROW = 1.15;   // m from the last pier's middle to the pool's outer wall; m/s the water leaves a lip with
const LIPS = [1.6, 4.6, 7.2, 9.8, 12.3, 14.4], WIDE = [5.64, 6.6, 7.8, 9.2, 10.8, 12.6], DROPS = [3.8, 3.7, 3.5, 3.3, 3.1, 3.0], POOL = 0.42, BOW = 0.7;
export const lands = (h) => 0.05 + THROW * Math.sqrt(2 * h / G);   // m past the lip that water has come after a fall of h

export function fallPlan(foot) {
  const r = foot.r1 + foot.wall + BACK, q = AQUEDUCT.p, i = q.findIndex(([x, , z]) => Math.hypot(x, z) < r); if (i < 1) throw new Error(`the aqueduct ends before its last pier's place, ${r.toFixed(1)} m out`);
  let lo = 0, hi = 1; const at = (t) => q[i - 1].map((v, k) => v + (q[i][k] - v) * t); for (let n = 0; n < 40; n++) { const t = (lo + hi) / 2, [x, , z] = at(t); if (Math.hypot(x, z) > r) lo = t; else hi = t; }
  const E = at(hi), yaw = Math.atan2(-E[0], -E[2]), c = Math.cos(yaw), s = Math.sin(yaw), top = E[1] - 0.25, k = (top - POOL) / DROPS.reduce((a, b) => a + b, 0); let y = top;
  const tiers = LIPS.map((z, n) => { const t = { z, y, w: WIDE[n], drop: DROPS[n] * k }; y -= t.drop; return t; }), last = tiers[tiers.length - 1];
  return { p: [...q.slice(0, i), E], E, r, yaw, tiers, edge: foot.r0 - foot.wall - 4, pool: { z: last.z + lands(last.drop), w: last.w - 0.64 }, own: (x, z) => [E[0] + x * c + z * s, E[2] - x * s + z * c], side: (x, z) => { const a = x - E[0], b = z - E[2]; return [a * c - b * s, a * s + b * c]; } };
}

const CHANNEL = 7.6, posts = (plan) => [10.6, plan.r - plan.edge - 2.8], pair = (t) => ({ x: t.w / 2 - 1.55, z: Math.min(t.z - 1.6, BACK - 1.1) });   // m: how far to the side the thin channel runs, where its posts stand, and the columns under a ledge
export function fallSolids(plan) {
  const DOWN = -5, out = [], put = (name, [x, z], a, hx, hz, y1, y0 = DOWN, more = {}) => out.push({ kind: 'box', name, x, z, hx, hz, a, y0, y1, ...more }), over = { stand: false }, T = plan.tiers, low = T[T.length - 1], side = -plan.yaw;
  for (const t of T.slice(1)) for (const s of [-1, 1]) { const { x, z } = pair(t); put('fall column', plan.own(s * x, z), side, 0.4, 0.62, t.y - 1, DOWN, over); }
  for (const z of posts(plan)) put('channel post', plan.own(-CHANNEL, z), side, 0.18, 0.35, T[2].y - 1.5, DOWN, over);
  put('fall ledge', plan.own(0, (T[T.length - 2].z + low.z) / 2), side, low.w / 2, (low.z - T[T.length - 2].z) / 2 + 0.3, low.y + 0.4, low.y - 1.05);
  // the piers one can walk to: a footing, and two blades on it
  const pts = resample(plan.p, 24); pts.forEach(([x, , z], i) => { if (Math.hypot(x, z) > 135) return; const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], to = Math.atan2(b[0] - a[0], b[2] - a[2]), c = Math.cos(to), s = Math.sin(to); put('pier foot', [x, z], -to, 4.82, 1.9, 0.45); for (const m of [-1, 1]) put('pier', [x + m * 2.5 * c, z - m * 2.5 * s], -to, 1.42, 1.1, 10, DOWN, over); });
  return out;
}

const bow = (t, x) => (t.z === LIPS[0] ? 0 : BOW * (1 - (2 * x / t.w) ** 2));
export function buildFall({ THREE, plan }) {
  const m = new Mesher(), T = plan.tiers, falls = { p: [], n: [], u: [], ix: [] }, still = { p: [], n: [], ix: [] };
  const face = (pts, out, o = {}) => { const [a, b, , d] = pts, e = b.map((v, k) => v - a[k]), f = d.map((v, k) => v - a[k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; m.quad('concrete', ...(n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? [...pts].reverse() : pts), o); };
  const flat = (x0, x1, z0, z1, y) => { const o = still.p.length / 3; still.p.push(x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0); still.n.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0); still.ix.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  // a ribbon of falling water: rows of points down its way, uv.y the metres it has come
  const ribbon = (N, M, f) => { const o = falls.p.length / 3; for (let i = 0; i <= N; i++) { let run = 0, was = null; for (let j = 0; j <= M; j++) { const q = f(i / N, j); if (was) run += Math.hypot(...q.map((v, k) => v - was[k])); was = q; falls.p.push(...q); falls.n.push(0, 0.6, 0.8); falls.u.push(i / N, run); if (i && j) { const a = o + (i - 1) * (M + 1) + j - 1, b = a + M + 1; falls.ix.push(a, a + 1, b, b, a + 1, b + 1); } } } };

  // the spout: the trough goes on past the pier
  const S = T[0], sp = S.z + 0.7; m.box('concrete', [0, S.y - 0.70, S.z - sp / 2], [6.04, 0.6, sp], { g: 0.6, b: 0.7 }); for (const s of [1, -1]) m.box('concrete', [s * 2.81, S.y + 0.23, S.z - sp / 2], [0.42, 1.28, sp], { g: 0.6, b: 0.4 }); flat(-2.6, 2.6, -0.5, S.z - 0.02, S.y);
  // the ledges: a shell drawn in underneath, a low wall at its back and sides, its front lip bowed and under the water
  for (let k = 1; k < T.length; k++) { const t = T[k], X = t.w / 2, z0 = T[k - 1].z - 0.45, N = 12, UP = 0.42, IN = 0.32, LOW = -0.42, DEEP = -1.05, Y = (h) => t.y + h, xs = Array.from({ length: N + 1 }, (_, i) => -X + t.w * i / N), front = xs.map((x) => [x, t.z + bow(t, x)]), tuck = (x, z) => [x * (1 - 0.9 / X), z0 + 0.5 + (z - z0) * (1 - 1.3 / (t.z - z0))];
    const wall = (a, b, out, top, o) => { const [ta, tb] = [tuck(...a), tuck(...b)]; face([[a[0], Y(LOW), a[1]], [b[0], Y(LOW), b[1]], [b[0], Y(top), b[1]], [a[0], Y(top), a[1]]], out, o); face([[ta[0], Y(DEEP), ta[1]], [tb[0], Y(DEEP), tb[1]], [b[0], Y(LOW), b[1]], [a[0], Y(LOW), a[1]]], [out[0], -0.8, out[2]], { r: 0.6, b: o.b }); };
    for (let i = 0; i < N; i++) { const [a, b] = [front[i], front[i + 1]]; wall(a, b, [0, 0, 1], -0.05, { g: 0.3, b: 0.6, r: 0.85 }); face([[a[0], Y(-0.05), a[1]], [b[0], Y(-0.05), b[1]], [b[0], Y(-0.05), b[1] - 0.6], [a[0], Y(-0.05), a[1] - 0.6]], [0, 1, 0], { b: 1 });
      const [ta, tb] = [tuck(...a), tuck(...b)]; face([[ta[0], Y(DEEP), ta[1]], [tb[0], Y(DEEP), tb[1]], [tb[0], Y(DEEP), z0 + 0.5], [ta[0], Y(DEEP), z0 + 0.5]], [0, -1, 0], { r: 0.45, b: 0.4 }); }
    for (const s of [-1, 1]) { const x = s * X, xi = s * (X - IN); wall([x, z0], [x, t.z], [s, 0, 0], UP, { g: 0.4, b: [0.3, 0.3, 0.1, 0.1] }); face([[x, Y(UP), z0], [x, Y(UP), t.z], [xi, Y(UP), t.z], [xi, Y(UP), z0]], [0, 1, 0], { g: 0.6 }); face([[xi, Y(-0.2), z0], [xi, Y(-0.2), t.z], [xi, Y(UP), t.z], [xi, Y(UP), z0]], [-s, 0, 0], { r: 0.7, b: 0.7 }); face([[x, Y(-0.05), t.z], [xi, Y(-0.05), t.z], [xi, Y(UP), t.z], [x, Y(UP), t.z]], [0, 0, 1], { g: 0.5, b: 0.6 }); }
    wall([-X, z0], [X, z0], [0, 0, -1], UP, { r: 0.6, b: 0.5 }); face([[-X, Y(UP), z0], [X, Y(UP), z0], [X, Y(UP), z0 + IN], [-X, Y(UP), z0 + IN]], [0, 1, 0], { g: 0.6, b: 0.5 }); face([[-X, Y(-0.2), z0 + IN], [X, Y(-0.2), z0 + IN], [X, Y(UP), z0 + IN], [-X, Y(UP), z0 + IN]], [0, 0, 1], { r: 0.7, b: 0.7 });
    flat(-X + IN, X - IN, z0 + IN, t.z - 0.1, Y(0));
    // a pair of slender columns under each, further apart the wider it is, so that one sees through them to the water
    const at = pair(t), top = Y(DEEP) + 0.05; for (const s of [-1, 1]) m.box('concrete', [s * at.x, top / 2 - 0.3, at.z], [0.62, top + 0.6, 0.95], { r: 0.85, g: 0.35, b: [0.02, 0.02, 0.2, 0.2], skip: 'b', foot: 1.3 }); }
  // the last arch leans on nothing further on: a wall closes it, behind the first two falls
  m.box('concrete', [0, S.y - 5.5, 0.1], [6.3, 9.7, 1.3], { r: 0.8, g: 0.35, b: [0.1, 0.1, 0.4, 0.4] });
  // the water over each lip and down to the next ledge, the last into the pool
  T.forEach((t, k) => { const half = k ? t.w / 2 - 0.34 : 2.58, from = k ? T[k - 1].z + lands(T[k - 1].drop) - 0.35 : S.z - 0.9, D = 9, time = Math.sqrt(2 * (t.drop + 0.06) / G); ribbon(14, D + 2, (u, j) => { const x = (2 * u - 1) * half, lip = t.z + bow(t, x); if (j === 0) return [x, t.y + 0.03, Math.min(lip - 0.4, from + (k > 1 ? bow(T[k - 1], x) : 0))]; if (j === 1) return [x, t.y + 0.03, lip - 0.12]; const s = (j - 2) / D * time; return [x * (1 + 0.015 * s), t.y + 0.01 - G / 2 * s * s, lip + 0.05 + THROW * s]; }); });

  // the thin channel to the planted ring: out of the second ledge's side, clear of the lower ones, on two posts, and off its end on to the plants
  const t = T[2], X = -CHANNEL, rim = plan.edge - 1.95, z1 = plan.r - Math.sqrt(rim * rim - X * X), way = [[0.35 - t.w / 2, 6.1], [-5.0, 6.35], [-6.5, 7.0], [-7.35, 8.1], [X, 9.4], [X, 14], [X, 19], [X, z1]], runs = way.reduce((a, q, i) => [...a, i ? a[i - 1] + Math.hypot(q[0] - way[i - 1][0], q[1] - way[i - 1][1]) : 0], []), level = (s) => t.y - 0.05 - 0.035 * s, line = way.map(([x, z], i) => [x, level(runs[i]), z]);
  m.sweep('concrete', line, [[-0.62, -0.62], [-0.62, 0.30], [-0.42, 0.30], [-0.42, -0.2], [0.42, -0.2], [0.42, 0.30], [0.62, 0.30], [0.62, -0.62]], { closed: true, g: 0.4, b: [0.4, 0.3, 0.7, 0.9, 0.7, 0.3, 0.4, 0.5], r: [1, 1, 0.8, 0.8, 0.8, 1, 1, 0.5] });
  for (const z of posts(plan)) { const y = level(runs[4] + z - 9.4) - 0.62; m.box('concrete', [X, y / 2 - 0.4, z], [0.36, y + 0.8, 0.7], { r: 0.9, g: 0.4, skip: 'b' }); m.box('concrete', [X, y - 0.16, z], [1.3, 0.28, 0.95], { r: 0.8, g: 0.5 }); }
  { const o = still.p.length / 3; line.forEach(([x, y, z], i) => { const a = way[Math.max(0, i - 1)], b = way[Math.min(way.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), e = 0.42 * (b[1] - a[1]) / l, f = -0.42 * (b[0] - a[0]) / l; still.p.push(x - e, y, z - f, x + e, y, z + f); still.n.push(0, 1, 0, 0, 1, 0); if (i) { const c = o + 2 * i; still.ix.push(c - 2, c, c - 1, c - 1, c, c + 1); } }); }
  { const y = level(runs[7]), D = 6, h = y - 9.2, time = Math.sqrt(2 * h / G); ribbon(3, D + 1, (u, j) => (j === 0 ? [X + (u - 0.5) * 0.84, y + 0.03, z1 - 0.7] : [X + (u - 0.5) * 0.84, y + 0.02 - G / 2 * ((j - 1) / D * time) ** 2, z1 + 0.02 + 0.5 * (j - 1) / D * time])); }
  const shape = ({ p, n, u, ix }) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); if (u) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g; };
  return { solid: m, falls: shape(falls), still: shape(still), tris: m.tris + falls.ix.length / 3 + still.ix.length / 3 };
}
