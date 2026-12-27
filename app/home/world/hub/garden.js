// app/home/world/hub/garden.js: THE OASIS: the green of the round hub, on the building and in the well. What grows on the sand round it is the desert's own (garden_wild.js).
//
//   build(ctx, S, mats, troughs) -> { group, footprints, dispose, info }      the garden standing, as the other parts give theirs (the contract is sizes.js's)
//   greenRound(ctx, S, troughs) -> { wood(room, mats), leaves(room, mats), count, groups, solids, planters }
//     S          sizes.js hubSizes(N)
//     troughs    optional: the beds the parts give (shell.build().troughs, roof.build().troughs); without them they are read from the same sizes
//     wood       the beds' walls and soil, the pool, trunks and limbs            leaves   every leaf (garden_leaf.js): one mesh to a group
//     count      the leaves, all of them drawn up to ../kit/thin.js's FULL metres, fewer and fewer past it
//     solids     what the walls are made of, for a check: { kind: 'ring' | 'box', ... } as the footprints
//
// WHERE IT GROWS, from the ground up: the bed round the floor (open at the gate); planters between the outer columns, open on every bay's own line; planters
// between bays that stand far apart; the well inside the spiral, a pool round an island with the tall tree, more trees round it, up through the opening; the
// spiral's walls; the lower ring's rim, and vines from the slab's edge; the terrace's beds, the opening's wall and both edges of the upper ring.
// NOTHING IN A LANE: every vine and every bush is kept off the loop, the way in, the gate and the spiral up to HEAD (app/test/hub-garden.test.js).
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { noise as mx_noise_float } from './noise.js';   // three's, quicker to compile
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { TAU, wrap } from './sizes.js';
import { troughs as shellTroughs } from './shell_geo.js';
import { roofPlan, WALL_H, openingEnds } from './roof_plan.js';
import { frameAt, toWorld, CAM_LOCAL } from '../ringlayout.js';
import { grower, place, leafMaterial, leafSteps } from './garden_leaf.js';
import { hubEndsAt } from './garden_wild_grow.js';
import { whole } from '../roadside/lay.js';
import { skin } from '../kit/wood.js';
import { blows } from '../kit/wind.js';
const { Fn, float, vec3, positionWorld, cameraPosition, normalize, dot, length, atan, mix, pow, max, smoothstep, time } = TSL;

export const WELL = { out: 11.5, wall: 0.24, h: 0.6, pool: [3.3, 6.1], water: 0.42, inner: 6.4 };   // the well's bed: its outer radius, wall and lip; the pool's two edges and its water; where the bed round it begins
const BARK_SIZE = 1.8;   // m: a repeat of the bark's picture (assets/trees/surfaces.json)
const SECTORS = 8, PLANTER = { half: 0.55, h: 0.8 };
const turnTo = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));                                // from b to a, -pi..pi

// the beds on the roof, from its own plan
export function roofTroughs(S) {
  const p = roofPlan(S), R = p.ring, E = p.terrace, l = p.landing, y = p.deckY;
  return [{ name: 'opening', r0: p.openR + 0.2, r1: p.wallR - 0.2, y: y + WALL_H - 0.16, arcs: l ? [[l[1], l[0] + (l[0] < l[1] ? TAU : 0)]] : null }, ...openingEnds(S, y + WALL_H - 0.16), { name: 'ring out', r0: R.r1 - 2.0, r1: R.r1 - 0.38, y: R.y0 + R.h - 0.43, arcs: null },
    { name: 'ring in', r0: R.r0 + 0.25, r1: R.r0 + 1.35, y: R.y0 + 1.27, arcs: null }, { name: 'terrace', r0: E.b0 + 0.16, r1: E.b1 - 0.16, y: y + E.h - 0.12, arcs: p.beds.map((a) => [a - E.half + 0.01, a + E.half - 0.01]) }]; }

export const greenRound = (ctx, S, troughs) => whole(greenSteps(ctx, S, troughs));
/** the same a bed at a time */
export function* greenSteps(ctx, S, troughs = [...shellTroughs(S), ...roofTroughs(S)]) {
  const { N } = ctx, { rr, spiral: P, gate: G, lower: B, loop } = S, g = grower(29), { r, into, blob, grass, strand, rosette, tree, V3 } = g;
  const bed = (name) => { const t = troughs.find((q) => q.name === name); if (!t) throw new Error(`garden: no bed called "${name}"`); return { ...t, arcs: t.arcs || (t.arc ? [t.arc] : [[0, TAU]]), whole: !t.arcs && !t.arc }; };
  const gateHalf = Math.asin((G.clear / 2 + G.pierW + 0.35) / S.edge), atGate = (a) => Math.abs(turnTo(a, G.a)) < gateHalf;
  const sector = (a) => Math.floor(wrap(a) / TAU * SECTORS) % SECTORS;
  // along each arc of a bed: f(a, R, y, s), the next step to walk by; s the metres walked, for the planting's coming and going
  const walk = (t, R, step, f, first = 0.4) => { for (const [a0, a1] of t.arcs) for (let s = first * step(); ; s += step()) { const a = a0 + s / R; if (a > a1 - (t.whole ? 0 : 0.25 / R)) break; f(a, s + a0 * R); } };
  const lush = (s) => 0.55 + 0.45 * Math.sin(s * 0.37 + r() * 0.3) * Math.sin(s * 0.13 + 1.7);
  const pick = () => (r() < 0.5 ? 0 : r() < 0.6 ? 2 : 1);

  // a bed's bushes and grass. big: its leaves' size over the room's; dense: how many; high: how tall its bushes stand
  const shrubs = (group, t, { big = 1, dense = 1, high = 1, step = 1.65, tone } = {}) => { const R = (t.r0 + t.r1) / 2, w = (t.r1 - t.r0) / 2; walk(t, R, () => step * (0.73 + r() * 0.55), (a, s) => {
    if (r() > 0.55 + 0.45 * lush(s)) return; into(group(a)); const M = place(a, R, t.y), kind = pick();
    if (kind === 1) { grass(M, V3(0, 0, (r() - 0.5) * w), Math.round((22 + r() * 20) * dense), big, tone); return; }
    const size = (kind === 2 ? 0.17 + r() * 0.08 : 0.14 + r() * 0.08) * big;
    for (let b = 1 + Math.floor(r() * 2.5); b > 0; b--) { const rx = 0.5 + r() * 0.5, ry = (0.45 + r() * 0.6) * high, rz = Math.min(0.32 + r() * 0.25, w * 0.95);
      blob(M, V3((r() - 0.5) * 0.9, (0.35 + r() * 0.5) * high, (r() - 0.5) * Math.max(0, w - rz) * 1.4), rx, ry, rz, kind, size, Math.round(60 * rx * ry * 4 / (size * 2.2) / big * dense), 0, tone); } }); };
  // vines from a bed over a lip at radius Rl, height yl, and down its face, up to `bunch` side by side; out: +1 on the far side from the centre, -1 toward it. len(a): how far each may hang
  const hang = (group, t, { Rl, yl, out, step, len, size = 0.12, from, thin = 0, bunch = 1 }) => walk(t, Rl, () => step * (0.7 + r() * 0.65), (a, s) => { if (r() > lush(s * 0.8 + 3 + out) - thin) return; const most = len(a); if (most < 0.25) return;
    into(group(a)); const M = place(a, Rl, 0), z = -out; for (let q = 1 + Math.floor(r() * bunch); q > 0; q--) { const l = Math.max(0.25, most * (q === 1 ? 1 : 0.35 + r() * 0.6)), o = q === 1 ? 0 : (r() - 0.5) * 0.42, w = (r() - 0.5) * 0.3, pts = [V3(o, from, z * -0.45), V3(o, yl + 0.05, z * -0.12), V3(o + w * 0.3, yl - 0.02, z * 0.07)]; for (let k = 1; k <= 4; k++) pts.push(V3(o + w * (0.3 + k * 0.25) + (r() - 0.5) * 0.08, yl - l * k / 4, z * (0.08 + 0.02 * k * r())));
    strand(M, pts, r() < 0.65 ? 2 : 0, size * (0.9 + r() * 0.4), size * 0.7); } });
  const long = (most, pw = 1.3) => 0.35 + Math.pow(r(), pw) * most;

  // ---- the floor: the lit planted edge ----
  const ground = bed('ground'), edgeOf = (a) => `edge-${sector(a)}`;
  shrubs(edgeOf, ground);
  hang(edgeOf, ground, { Rl: S.edge + 0.4, yl: 0.76, out: 1, step: 0.75, len: () => long(0.45), from: ground.y + 0.05 });
  hang(edgeOf, ground, { Rl: S.edge - 1.2, yl: 0.76, out: -1, step: 1.5, len: () => long(0.4), from: ground.y + 0.05, thin: 0.15 });
  const edgeTrees = [];
  { walk(ground, S.edge - 0.4, () => 9 + r() * 5, (a) => { edgeTrees.push(a); into(edgeOf(a)); tree(place(a, S.edge - 0.4, ground.y), V3(0, 0, 0), { h: 2.9 + r() * 0.8, spread: 1.15 + r() * 0.35, girth: 0.085, limbs: 5, leaves: 900 + r() * 260, size: 0.15 }); }); }
  // vines hanging in the open side, from the slab's edge beam
  { const y = 6.44, R = S.edge + 0.32, t = { arcs: ground.arcs }; walk(t, R, () => 0.22 + r() * 0.36, (a, s) => { if (r() > lush(s * 0.8 + 9) + 0.1) return; into(edgeOf(a)); const l = 0.4 + Math.pow(r(), 1.4) * 3.0, w = (r() - 0.5) * 0.4, pts = [V3(0, y, 0)];
      for (let k = 1; k <= 5; k++) pts.push(V3(w * k / 5 + (r() - 0.5) * 0.08, y - l * k / 5, -0.04 * k * r())); strand(place(a, R, 0), pts, r() < 0.7 ? 2 : 0, 0.13 + r() * 0.05, 0.09); }); }

  yield;
  // ---- the floor: planters. A walk of 2.2 m to either side of every bay's own line stays open, the gate's way, and the way to the bridge at the back as far as the pillars beside it ----
  const cams = S.bays.map((phi) => toWorld(frameAt(phi, N, rr), CAM_LOCAL)), planters = [];   // { a, R, hl, y1 }: middle, half its length along the circle
  { const outer = S.columns.filter((c) => c.ring === 'outer').map((c) => wrap(c.a)).sort((p, q) => p - q), R = rr + 14.9, keep = [...S.bays.map((a) => [a, 2.2 / R]), [G.a, 9.5 / R], [S.back.a, (S.back.pillarAt + 0.6) / R]];
    outer.forEach((a, i) => { const b = i + 1 < outer.length ? outer[i + 1] : outer[0] + TAU; let runs = [[a + 0.9 / R, b - 0.9 / R]];
      for (const [k, h] of keep) runs = runs.flatMap(([u, v]) => { const c = k + TAU * Math.round(((u + v) / 2 - k) / TAU); return c + h <= u || c - h >= v ? [[u, v]] : [[u, c - h], [c + h, v]].filter(([p, q]) => q > p); });
      for (const [u, v] of runs) if ((v - u) * R >= 2.2) planters.push({ a: (u + v) / 2, R, hl: (v - u) * R / 2 }); });
    // between two bays that stand far apart, on the cars' own circle, clear of their fixtures, of every camera and of the way in
    S.bays.forEach((a, i) => { if (N < 2) return; const b = i + 1 < N ? S.bays[i + 1] : S.bays[0] + TAU, m = (a + b) / 2, hl = Math.min(3.2, (b - a) * rr / 2 - 6.6); if (hl < 1.2 || Math.abs(turnTo(m, S.wayIn.a)) * rr < hl + 5) return;
      if (cams.every(([x, , z]) => Math.hypot(x - rr * Math.cos(m), z - rr * Math.sin(m)) > hl + 2)) planters.push({ a: m, R: rr, hl, low: true }); }); }
  planters.forEach((q, k) => { const t = { r0: q.R - PLANTER.half + 0.12, r1: q.R + PLANTER.half - 0.12, y: PLANTER.h, arcs: [[q.a - (q.hl - 0.2) / q.R, q.a + (q.hl - 0.2) / q.R]] }, n = () => `floor-${sector(q.a)}`;
    shrubs(n, t, { step: 1.05, dense: 0.62, high: 0.75 });
    for (const out of [-1, 1]) hang(n, t, { Rl: q.R + out * PLANTER.half, yl: PLANTER.h, out, step: 0.8, len: () => long(0.4), from: PLANTER.h, size: 0.11, thin: 0.1 });
    if (!q.low && k % 3 === 0 && q.hl > 1.8) { into(n()); tree(place(q.a, q.R, PLANTER.h), V3(0, 0, 0), { h: 2.7 + r() * 0.7, spread: 0.72 + r() * 0.2, girth: 0.08, limbs: 5, leaves: 700, size: 0.15 }); } });

  yield;
  // ---- the well: a pool round an island, trees that rise through the opening, the green under them ----
  { const W = WELL, I = place(0, 0, 0), at = (a, R, y) => V3(Math.cos(a) * R, y, Math.sin(a) * R), low = new THREE.Matrix4(), y = W.h;
    into('well-low'); for (const [R0, R1, n] of [[W.inner, W.out - 0.3, 78], [0.6, W.pool[0] - 0.3, 14]]) for (let i = 0; i < n; i++) { const a = i * 2.39996 + r(), R = Math.sqrt(R0 * R0 + (R1 * R1 - R0 * R0) * (i + 0.5) / n), kind = pick(), c = at(a, R, y);
      if (kind === 1) { grass(low, c, 26 + Math.floor(r() * 20), 1.1 + r() * 0.5); continue; } const size = (kind === 2 ? 0.2 : 0.16) * (0.9 + r() * 0.4), rx = Math.min(0.5 + r() * 0.5, R1 + 0.15 - R + 0.3), ry = 0.35 + r() * 0.65;
      blob(low, c.add(V3(0, 0.1 + ry * 0.5, 0)), rx, ry, rx, kind, size, Math.round(48 * rx * ry * 4 / (size * 2.2)), y); }
    for (let a = 0; a < TAU; a += (0.5 + r() * 0.5) / W.out) if (r() < 0.6) { const M = place(a, W.out, 0), l = 0.2 + r() * 0.32; strand(M, [V3(0, y + 0.02, 0.35), V3(0, y + 0.05, 0.02), V3((r() - 0.5) * 0.2, y - l, -0.08)], 2, 0.11 + r() * 0.04, 0.075); }
    for (let a = 0; a < TAU; a += (0.35 + r() * 0.5) / W.pool[1]) { if (r() < 0.45) grass(low, at(a, W.pool[1] + 0.35, y), 16, 1.2 + r() * 0.5); else if (r() < 0.6) { const M = place(a, W.pool[1] + 0.3, 0); strand(M, [V3(0, y, -0.1), V3(0, y + 0.03, 0.28), V3(0, W.water + 0.04, 0.42)], 2, 0.13, 0.08); } }
    yield; into('well-high'); tree(I, V3(0.4, y, -0.3), { h: 12.6, spread: 4.3, girth: 0.34, limbs: 15, leaves: 10500, size: 0.25, flat: 0.5 });
    const n = 6; for (let i = 0; i < n; i++) { const a = i * TAU / n + 0.5 + (r() - 0.5) * 0.35, R = 8.2 + (r() - 0.5) * 0.8, h = [9.6, 7.2, 10.6, 6.6, 8.8, 7.6][i]; tree(low, at(a, R, y), { h, sway: 0.1, spread: 1.85 + h * 0.05, girth: 0.12 + h * 0.012, limbs: 8, leaves: 3300, size: 0.21, flat: 0.55 }); } }

  yield;
  // ---- the spiral's walls: low clumps on the outside of their caps, and green trailing down both faces ----
  { const s1 = P.turn, cap = (s) => P.y(s) + 0.9; into('spiral');
    for (const side of [1, -1]) { const R = side > 0 ? P.wallR : P.r0 - P.wallT; for (let s = 3.5; s < s1; s += 0.95 + r() * 0.8) { const a = P.a0 + s / P.rc, y = cap(s); if (P.y(s) < 0.45 || (side > 0 && y > S.ceil - 0.4)) continue; const M = place(a, R, 0), z = -side;
      if (r() < 0.5) blob(M, V3(0, y + 0.02, z * 0.2), 0.34, 0.2, 0.14, r() < 0.5 ? 0 : 2, 0.1 + r() * 0.03, 60, y - 0.3);
      for (let q = 1 + Math.floor(r() * 1.8); q > 0; q--) { const l = Math.min(y - 0.75, long(side > 0 ? 1.5 : 2.6, 1.5)), x = (r() - 0.5) * 0.6; if (l < 0.2) continue;
        strand(M, [V3(x, y + 0.03, z * 0.02), V3(x, y - 0.02, z * 0.1), V3(x + (r() - 0.5) * 0.12, y - l * 0.5, z * 0.13), V3(x + (r() - 0.5) * 0.2, y - l, z * (0.13 + r() * 0.06))], r() < 0.6 ? 2 : 0, 0.11 + r() * 0.04, 0.08); } } } }

  yield;
  // ---- the lower ring's rim: what the building looks like from the desert ----
  { const t = bed('rim'), n = (a) => `rim-${sector(a)}`, lip = B.y0 + B.h; shrubs(n, t, { big: 1.25, dense: 0.95, high: 0.95 });
    hang((a) => `drape-low-${sector(a)}`, t, { Rl: B.r1, yl: lip, out: 1, step: 0.62, len: (a) => (atGate(a) ? 0 : long(3.3, 1.25)), from: t.y + 0.05, size: 0.185, bunch: 5 });
    hang(n, t, { Rl: S.edgeR, yl: lip - 0.33, out: -1, step: 1.3, len: () => long(0.6), from: t.y + 0.05, size: 0.14, thin: 0.1 });
    walk(t, (t.r0 + t.r1) / 2, () => 6.5 + r() * 7, (a) => { into(n(a)); const big = r(); tree(place(a, (t.r0 + t.r1) / 2, t.y), V3(0, 0, 0), { h: 2.1 + big * 1.5, spread: 1.05 + big * 0.55, girth: 0.08 + big * 0.03, limbs: 5 + Math.round(big * 2), leaves: 620 + big * 420, size: 0.19 }); }); }

  yield;
  // ---- the roof: the terrace's beds, the wall round the opening, both edges of the upper ring ----
  { const t = bed('terrace'), n = (a) => `roof-${sector(a)}`; shrubs(n, t, { big: 1.15, step: 1.25, dense: 0.8, high: 0.85 });
    t.arcs.forEach(([a0, a1], i) => { if (i % 2) return; const a = (a0 + a1) / 2 + (r() - 0.5) * (a1 - a0) * 0.4, R = (t.r0 + t.r1) / 2; into(n(a)); tree(place(a, R, t.y), V3(0, 0, 0), { h: 2.8 + r() * 0.9, spread: 1.4 + r() * 0.4, girth: 0.1, limbs: 6, leaves: 1000, size: 0.18 }); });
    const o = bed('opening'), under = (a) => { const s = wrap(a - P.a0) * P.rc; return S.deckY + 0.3 - P.y(Math.min(s, P.turn)) - 1.35; };   // down to a little over the spiral's wall below it
    shrubs(n, o, { step: 1.35, dense: 0.75, high: 0.62 });
    hang(n, o, { Rl: S.openR, yl: S.deckY + WALL_H, out: -1, step: 0.5, len: (a) => Math.min(long(3.6, 1.4), under(a) + WALL_H - 0.3), from: o.y + 0.05, size: 0.125, bunch: 5 });
    hang(n, o, { Rl: S.openR + 1.6, yl: S.deckY + WALL_H, out: 1, step: 1.2, len: () => long(0.4), from: o.y + 0.05, size: 0.12, thin: 0.1 }); }
  yield;
  { const t = bed('ring out'), i = bed('ring in'), R = S.ring, lip = R.y0 + R.h, n = (a) => `ring-${sector(a)}`; shrubs(n, t, { big: 1.3, dense: 0.8 }); shrubs(n, i, { big: 1.2, dense: 0.6, high: 0.6, step: 1.9 });
    hang((a) => `drape-top-${sector(a)}`, t, { Rl: R.r1, yl: lip, out: 1, step: 0.8, len: () => long(2.6, 1.3), from: t.y + 0.05, size: 0.185, bunch: 5 });
    hang(n, i, { Rl: R.r0, yl: R.y0 + 1.45, out: -1, step: 0.8, len: () => long(1.7, 1.5), from: i.y + 0.05, size: 0.125, thin: 0.05, bunch: 4 });
    walk(t, (t.r0 + t.r1) / 2, () => 11 + r() * 11, (a) => { into(n(a)); tree(place(a, (t.r0 + t.r1) / 2, t.y), V3(0, 0, 0), { h: 2.2 + r() * 1.1, spread: 1.15 + r() * 0.4, girth: 0.085, limbs: 6, leaves: 720, size: 0.2 }); }); }

  // the two thin ends of the bed round the opening, beside the lane up on to the roof
  for (const t of troughs.filter((q) => q.name.startsWith('opening end'))) shrubs((a) => `roof-${sector(a)}`, bed(t.name), { step: 0.55, dense: 0.8, high: 0.5 });

  yield;
  const count = [...g.groups.values()].reduce((n, l) => n + l.length, 0), solids = [{ kind: 'ring', r0: WELL.out - WELL.wall, r1: WELL.out, y0: 0, y1: WELL.h },
    ...planters.map((q) => ({ kind: 'box', x: q.R * Math.cos(q.a), z: q.R * Math.sin(q.a), hr: PLANTER.half, ht: q.hl, a: q.a, y0: 0, y1: PLANTER.h }))];

  // ---- the beds and the wood ----
  // uv, in repeats of the bark: round the limb a whole number of them where it is thick, so no seam shows, and on a thin one a part of one, finer; along it as much as keeps the picture's shape
  const bareWood = (list) => { const pos = [], nor = [], at = [], held = []; for (const { path, root } of list) { const r = path[0][3], sides = r > 0.12 ? 20 : r > 0.05 ? 10 : 6, k = skin(path, { sides }), R = path.map((q) => q[3]).sort((a, b) => a - b)[path.length >> 1], once = TAU * R / BARK_SIZE, n = once > 0.6 ? Math.max(1, Math.round(once)) : once * 1.3, up = [0], own = r * 7.3 % 1;
      for (let j = 1; j < path.length; j++) up.push(up[j - 1] + Math.hypot(path[j][0] - path[j - 1][0], path[j][1] - path[j - 1][1], path[j][2] - path[j - 1][2]) * n / (TAU * Math.max(R * 0.35, (path[j][3] + path[j - 1][3]) / 2)));
      const uvOf = (v) => { const j = Math.floor(v / (sides + 1)); return j < path.length ? [own + n * (v % (sides + 1)) / sides, up[j]] : [own + n / 2, up[path.length - 1] + n / TAU]; };
      for (const v of k.ix) { held.push(...root); at.push(...uvOf(v)); pos.push(k.p[v * 3], k.p[v * 3 + 1], k.p[v * 3 + 2]); nor.push(k.n[v * 3], k.n[v * 3 + 1], k.n[v * 3 + 2]); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(at, 2)); geo.setAttribute('aRoot', new THREE.Float32BufferAttribute(held, 4)); return geo; };   // aRoot: its tree's, for the wind (../kit/wind.js)
  const clean = (q) => { q = q.index ? q.toNonIndexed() : q; if (q.attributes.uv) q.deleteAttribute('uv'); return q; };
  const wood = (room, mats) => { const W = WELL, add = (geo, m, name) => { const o = new THREE.Mesh(geo, m); o.name = name; room.add(o); return o; };
    // a wall's section swept round the middle, eased at its two top corners; a flat bed of soil
    const lathe = (r0, r1, h, a0 = 0, da = TAU, n = 128) => { const c = 0.03, prof = [[r0, 0], [r0, h - c], [r0 + c, h], [r1 - c, h], [r1, h - c], [r1, 0]], pos = [], nor = [];
      for (let j = 0; j + 1 < prof.length; j++) { const [p, y0] = prof[j], [q, y1] = prof[j + 1], l = Math.hypot(q - p, y1 - y0), nr = -(y1 - y0) / l, ny = (q - p) / l; for (let i = 0; i < n; i++) { const a = a0 + da * i / n, b = a0 + da * (i + 1) / n;
        for (const [R, y, t] of [[p, y0, a], [q, y1, a], [q, y1, b], [p, y0, a], [q, y1, b], [p, y0, b]]) { pos.push(R * Math.cos(t), y, R * Math.sin(t)); nor.push(Math.cos(t) * nr, ny, Math.sin(t) * nr); } } }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return geo; };
    const flat = (r0, r1, y, a0 = 0, da = TAU, n = 128) => clean(new THREE.RingGeometry(r0, r1, n, 1, -a0 - da, da).rotateX(-Math.PI / 2).translate(0, y, 0));
    const box = (q) => { const b = clean(new THREE.BoxGeometry(2 * PLANTER.half, PLANTER.h, 0.14)), e = q.hl / q.R, ends = [-1, 1].map((k) => { const a = q.a + k * (e - 0.07 / q.R); return b.clone().translate(0, PLANTER.h / 2, 0).rotateY(-a).translate(q.R * Math.cos(a), 0, q.R * Math.sin(a)); });
      return [lathe(q.R - PLANTER.half, q.R - PLANTER.half + 0.12, PLANTER.h, q.a - e, 2 * e, 10), lathe(q.R + PLANTER.half - 0.12, q.R + PLANTER.half, PLANTER.h, q.a - e, 2 * e, 10), ...ends]; };
    const round = (Q) => [atan(Q.z, Q.x).mul(length(Q.xz)), Q.y];
    add(mergeGeometries([lathe(W.out - W.wall, W.out, W.h), lathe(W.pool[0] - 0.18, W.pool[0], W.h - 0.02), lathe(W.pool[1], W.pool[1] + 0.22, W.h - 0.02), ...planters.flatMap(box)], false), mats.concreteMat(round), 'hub-garden-walls').userData.hides = true;   // (depth_first.js)
    add(mergeGeometries([flat(W.pool[1] + 0.22, W.out - W.wall, W.h - 0.05), flat(0, W.pool[0] - 0.18, W.h - 0.05), ...planters.map((q) => flat(q.R - PLANTER.half + 0.1, q.R + PLANTER.half - 0.1, PLANTER.h - 0.05, q.a - q.hl / q.R, 2 * q.hl / q.R, 10))], false), mats.soilMat(), 'hub-garden-soil');
    add(bareWood(g.wood), mats.barkMat(), 'hub-garden-wood').userData.blows = blows(() => g.wood.flatMap((w) => w.root));
    // the pool: dark still water that takes the sky the flatter it is seen, moved a little by the air
    const m = mats.basic(), { uAmb, sunCol, toSun, openAt, sunVis, haze } = mats.sun; m.colorNode = Fn(() => { const Q = positionWorld, t = time.mul(0.35), w = (k, v) => mx_noise_float(vec3(Q.x.mul(k).add(t.mul(v)), Q.z.mul(k).sub(t), t.mul(0.5)));
      const n = normalize(vec3(w(3.1, 1).mul(0.035).add(w(9, 0.6).mul(0.018)), 1, w(3.7, -0.8).mul(0.035).add(w(8, -1).mul(0.018)))), v = normalize(Q.sub(cameraPosition)), R = v.sub(n.mul(dot(v, n).mul(2))), F = pow(float(1).sub(max(dot(v.negate(), n), 0)), float(5)).mul(0.95).add(0.05);
      const up = smoothstep(0.35, 0.9, R.y), sky = mix(vec3(0.05, 0.075, 0.05), vec3(0.42, 0.6, 0.95), up).mul(uAmb.mul(4.2)).mul(1.6), sun = sunCol.mul(pow(max(dot(R, toSun), 0), float(420)).mul(40)).mul(sunVis(Q, false));
      const deep = mix(vec3(0.012, 0.026, 0.022), vec3(0.03, 0.05, 0.036), mx_noise_float(vec3(Q.xz.mul(0.8), 3)).mul(0.5).add(0.5)).mul(uAmb.mul(4.2).mul(openAt(Q).mul(0.6).add(0.4)).add(sunCol.mul(1.2).mul(sunVis(Q, false))));
      return haze(deep.add(sky.mul(F)).add(sun), Q); })();
    add(flat(W.pool[0], W.pool[1], W.water, 0, TAU, 96), m, 'hub-pool').userData.noShadow = true; };
  const spots = [['ground', 1], ['rim', 1], ['terrace', 0.8], ['opening', 0.7], ['ring out', 1], ['ring in', 0.5]].map(([n, k]) => { const t = bed(n); return { r: (t.r0 + t.r1) / 2, y: t.y, k }; }).concat({ r: 8, y: WELL.h, k: 0.9 }, { r: rr + 14.9, y: PLANTER.h, k: 0.9 });
  const leaves = function* (room, mats) { const m = leafMaterial(mats, spots, { y: S.ceil, r0: S.openR + 0.8, r1: B.r1 - 0.4 }); for (const o of yield* leafSteps(g.groups, m, r)) room.add(o); };
  return { wood, leaves, solids, count, groups: g.groups, planters, edgeTrees };
}

/** build(ctx, S, mats, troughs) in one go; steps() is the same a piece at a time, for a page that draws meanwhile (stand.js) */
export const build = (ctx, S, mats, troughs) => whole(steps(ctx, S, mats, troughs));
export function* steps(ctx, S, mats, troughs) { hubEndsAt(S.lower.r1);   // the desert's plants keep off the building, whatever its size
  const g = yield* greenSteps(ctx, S, troughs), group = new THREE.Group(); group.name = 'hub-garden'; yield; g.wood(group, mats); yield; yield* g.leaves(group, mats);
  const dispose = () => { const seen = new Set(); group.traverse((o) => { if (!o.isMesh) return; for (const x of [o.geometry, o.material]) if (!seen.has(x)) { seen.add(x); x.dispose(); } if (o.isInstancedMesh) o.dispose(); }); };
  const ready = Promise.all(group.children.map((o) => o.material && o.material.userData.ready));   // the bark's and the leaves' pictures are on hand
  return { group, footprints: g.solids, dispose, ready, info: { leaves: g.count, planters: g.planters.length, edgeTrees: g.edgeTrees } };
}
