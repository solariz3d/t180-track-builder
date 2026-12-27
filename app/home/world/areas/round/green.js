// app/home/world/areas/round/green.js: WHAT GROWS THERE. trays(): in the terraces' three trays and over their lips, leaf for leaf as on the hub's own edges (hub/garden_leaf.js), own metres, a list a piece.
// ground(): palms, olives and low drifts on the sand round each place, as roadside/ring/beds.js stand() takes them, in the world's metres. Few, and only where water comes: by the pools and in the vaults' troughs.
import { grower, place as onRing } from '../../hub/garden_leaf.js';
import { clump, feet, hung, rng } from '../../roadside/ring/beds.js';
import { TRAYS, LIP, SOIL, EDGE } from './plan.js';

const TAU = 2 * Math.PI, PIECES = 4;
export function* trays({ half }) {
  const G = grower(83), { r, V3 } = G, mid = -Math.PI / 2, from = mid - half + 0.015, to = mid + half - 0.015, lush = (s) => 0.5 + 0.5 * Math.sin(s * 0.31 + 0.6) * Math.sin(s * 0.12 + 2.1);
  for (const [n, T] of TRAYS.entries()) {
    const walk = function* (R, step, f) { let k = 0; for (let a = from; a < to; a += step * (0.7 + r() * 0.6) / R) { G.into(n * PIECES + Math.min(PIECES - 1, Math.floor((a - from) / (to - from) * PIECES))); f(a, a * R + n * 31); if (++k % 3 === 0) yield; } };
    yield* walk(T.r + 0.85, 1.15, (a, s) => { if (r() > 0.55 + 0.5 * lush(s)) return; const M = onRing(a, T.r + 0.85, T.y + SOIL), kind = r();
      if (kind > 0.72) return G.grass(M, V3(0, 0, (r() - 0.5) * 0.7), Math.round(24 + r() * 16), 1.25);
      for (let b = 1 + Math.floor(r() * 2.4); b > 0; b--) { const rx = 0.45 + r() * 0.55, ry = 0.4 + r() * 0.55, rz = 0.34 + r() * 0.25; G.blob(M, V3((r() - 0.5) * 0.9, 0.3 + r() * 0.4, (r() - 0.5) * 0.6), rx, ry, rz, kind < 0.4 ? 0 : 2, 0.21, Math.round(440 * rx * ry), 0); } });
    yield* walk(T.r, 0.6, (a, s) => { if (r() > lush(s * 0.8 + 3) + 0.12) return; const M = onRing(a, T.r, 0), y = T.y + LIP; for (let q = 1 + Math.floor(r() * 4); q > 0; q--) { const l = 0.35 + r() ** 1.3 * 2.4, o = (r() - 0.5) * 0.5, w = (r() - 0.5) * 0.3, pts = [V3(o, y - 0.12, -0.5), V3(o, y + 0.06, -0.14), V3(o + w * 0.3, y - 0.02, 0.10)];
      for (let k = 1; k <= 4; k++) pts.push(V3(o + w * (0.3 + k * 0.25) + (r() - 0.5) * 0.08, y - l * k / 4, 0.11 + 0.02 * k * r())); G.strand(M, pts, r() < 0.65 ? 2 : 0, 0.18 * (0.9 + r() * 0.4), 0.115); } });
  }
  return [...G.groups.values()].filter((l) => l.length);
}

// toWorld(x, z) -> [x, z]; y0: the place's own height
export function ground(P, { name, toWorld, land, y0 }) {
  const R = rng(name.length * 91 + 7), out = { palm: [], tree: [], shrub: [], grass: [] }, tone = (kind, x, z) => (kind === 'palm' ? [0.86 + 0.14 * R(), hung(x, z)] : [R(), R()]), wet = P.walk.r;
  const at = (kind, x, z, scale, y = null) => { const [X, Z] = toWorld(x, z); out[kind].push({ x: X, y: y === null ? land.at(X, Z) : y0 + y, z: Z, yaw: R() * TAU, scale, tone: tone(kind, X, Z) }); };
  // on the sand past the walk: free() keeps the court, the building and the way it is looked at from the road open
  const free = (x, z) => Math.hypot(x, z) > wet + 0.9 && (P.half ? !(Math.hypot(x, z) < 50 && Math.abs(Math.atan2(-x, -z)) < P.half + 0.10) : !P.vaults.some((v) => Math.abs(x - v.x) < 10.2 * v.k && z < v.z + 7 * v.k && z > v.z - 7 * v.k));
  const put = (kind, x, z, scale) => { if (free(x, z)) at(kind, x, z, scale); };
  for (const [deg, more, scale] of P.half ? [[-68, 3, 1.05], [-80, 6.5, 0.86], [-57, 7, 0.94], [74, 3.4, 1.1], [86, 7.2, 0.9]] : [[-80, 3, 1.05], [-94, 6, 0.85], [68, 3.2, 0.98]]) { const a = deg * Math.PI / 180; put('palm', (wet + more) * Math.sin(a), (wet + more) * Math.cos(a), scale); }
  for (const a of P.half ? [-1.2, 1.35, 1.72] : [-1.45, 1.3]) clump(R, put, [(wet + 4) * Math.sin(a), (wet + 4) * Math.cos(a)], { tall: a > 0 ? 'tree' : null, shrubs: 9, grass: 8, wide: 4.5 });
  for (const { x, z, k } of P.vaults || []) for (const s of [-1, 1]) for (let i = 0; i < 9; i++) at(R() < 0.6 ? 'shrub' : 'grass', x + s * (8.15 + (R() - 0.5) * 0.7) * k, z + (-3.6 + i * 0.86) * k, (0.7 + R() * 0.5) * k, 0.55 * k);
  if (P.half) for (const [n, T] of TRAYS.entries()) for (let i = 0; i < 4 - n; i++) { const a = (i + 0.5 + 0.25 * Math.sin(i * 5 + n)) / (4 - n) * 1.7 * P.half - 0.85 * P.half; at('tree', -(T.r + 0.9) * Math.sin(a), -(T.r + 0.9) * Math.cos(a), 0.62 + R() * 0.16, T.y + SOIL - 0.05); }
  return feet(out, land, (x, z) => true);
}
