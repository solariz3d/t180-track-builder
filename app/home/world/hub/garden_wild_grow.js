// app/home/world/hub/garden_wild_grow.js: THE DESERT'S OWN PLANTS AND STONES, grown: where they stand, the picture their twigs are cut from, and their shapes.
// No GPU here, so node can check it; garden_wild.js draws it.
//
//   hubEndsAt(r)                where the building ends, m: said by the garden
//   sites({ seed, list, keep, stands })   the desert's scatter gathered into stands with bare ground between them, and small things round the large
//     list      outside/scatter.js's lists       stands(x, z)   false where nothing may grow (a road, an area's floor, a wall)
//     -> { creosote, bursage, grass, joshua, boulder, rubble, pebble }: rows { x, z, h, w, d, yaw, tone }, metres; tone 0..1
//   atlas()     { data, mips, size }   four cuttings in one picture, RGBA: r leaf (0 bark), g light and dark, a cover. Cells: 0 creosote, 1 bursage, 2 dry grass, 3 a Joshua tree's head
//   scrubShape(kind, R, cards)    one bush, unit size, of `cards` cuttings: fine from beside, cheap far off
//   joshuaShape(R, near)          one tree, unit height: near with every blade, far with cut-out heads. userData.wood: how many of its first triangles are trunk and limb
//   rockShape(R, detail)          one stone, unit size: a block split off along its joints and beds, its edges worn, the soft beds in it cut back
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { mergeVertices } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../outside/scatter.js';
import { skin, carry } from '../kit/wood.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), GOLD = 2.399963, TAU = 2 * Math.PI;

function noise2(seed) {
  const h = (i, j) => { let t = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 982451653); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }, f = (t) => t * t * (3 - 2 * t);
  return (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = f(x - i), v = f(z - j); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
}

export const NEAR_GROUND = 700;   // m from the hub: inside it a stand has all its small things, outside it one or two
// The hub grows with its cars and the desert is not told, so the garden, which is built first and knows, says where the building ends. Nothing wild stands inside that and CLEAR more
export const CLEAR = 1.2, FOOT = 22;   // FOOT m: how far out the water that runs off the building feeds what grows
let wall = 58; export const hubEndsAt = (r) => { if (!(r > 0)) throw new Error(`garden_wild: the hub cannot end at ${r}`); wall = r; };
export function sites({ seed = 51, list, keep = 90, stands: may = () => true, inner = wall + CLEAR }) {
  if (!list || !list.creosote || !list.boulder || !list.rubble || !list.joshua) throw new Error('garden_wild: needs the desert\'s scatter lists');
  const R = rng(seed + 401), small = noise2(seed + 11), broad = noise2(seed + 12), out = { creosote: [], bursage: [], grass: [], joshua: [], boulder: [], rubble: [], pebble: [] };
  const stands = (x, z) => Math.hypot(x, z) >= inner && may(x, z);
  // 0 bare to 1 the middle of a stand. Stands follow the old runs of water, long one way; between them the ground is bare for a hundred metres and more
  const thick = (x, z) => { const u = x * 0.8 + z * 0.6, v = z * 0.8 - x * 0.6; return broad(u / 190, v / 84) * 0.46 + small(u / 58, v / 31) * 0.36 + small(x / 15 + 60, z / 15) * 0.18; };
  const put = (name, x, z, h, w, d = w) => out[name].push({ x, z, h, w, d, yaw: R() * TAU, tone: R() });
  // round a big thing: n small ones, nearer more often; only where ground is free
  const round = (x, z, r0, r1, n, f) => { for (let i = 0; i < n; i++) { const a = R() * TAU, r = r0 + (r1 - r0) * R() * R(), px = x + r * Math.cos(a), pz = z + r * Math.sin(a); if (stands(px, pz)) f(px, pz); } };
  const low = (x, z) => { const h = 0.32 + 0.42 * R(); put('bursage', x, z, h, h * (1.35 + R() * 0.6)); }, straw = (x, z) => { const h = 0.24 + 0.4 * R(); put('grass', x, z, h, h * (0.9 + R() * 0.5)); }, bit = (x, z) => { const h = 0.05 + 0.2 * Math.pow(R(), 2.5); put('pebble', x, z, h, h * (1.2 + R()), h * (1 + R() * 0.8)); };
  // round the building's foot, where its rain runs off: thick against the wall in clumps with gaps, thinner by the metre
  if (list.creosote.length) for (let i = 0, n = Math.round(TAU * inner * 1.5); i < n; i++) { const a = R() * TAU, d = FOOT * R() * R(), r = inner + d, x = r * Math.cos(a), z = r * Math.sin(a); if (!stands(x, z) || small(a * inner / 7.5, 9 + d / 5) < 0.46) continue;
    const h = 0.45 + 0.6 * R() * R(), k = R(); if (k < 0.34) put('creosote', x, z, h, h * (1 + R() * 0.4)); else if (k < 0.7) low(x, z); else straw(x, z); round(x, z, 0.3, 1.8, Math.floor(R() * 5), (p, q) => { const g = R(); if (g < 0.35) low(p, q); else if (g < 0.8) straw(p, q); else bit(p, q); }); }
  // the scatter leaves the hub's own circle bare; past that the desert comes in to meet it
  const come = []; if (list.creosote.length && inner < keep) for (let i = 0; i < 760; i++) { const a = R() * TAU, r = Math.sqrt(inner * inner + R() * (keep * keep - inner * inner)), x = r * Math.cos(a), z = r * Math.sin(a), h = 0.8 + 0.9 * R() * R(); if (stands(x, z)) come.push([x, z, h, h * (1 + R() * 0.4)]); }
  for (const [x, z, h, w] of [...come, ...list.creosote]) { const t = thick(x, z); if (t < 0.495 + 0.05 * R() || Math.hypot(x, z) < inner) continue; const near = Math.hypot(x, z) < NEAR_GROUND, big = R() < 0.26 + (t - 0.5) * 1.8;
    if (big) put('creosote', x, z, h, w * (0.85 + R() * 0.3)); else low(x, z);
    round(x, z, w * 0.45, 2 + 5 * t, near ? Math.floor(R() * 22 * (t - 0.42)) : R() < 0.7 ? 1 : 0, (a, b) => { const k = R(); if (k < 0.42) low(a, b); else if (k < 0.88) straw(a, b); else if (near) bit(a, b); }); }
  // few trees: a third of the scatter's, the groves kept
  for (const [x, z, h] of list.joshua) if (R() < 0.3 && Math.hypot(x, z) >= inner) put('joshua', x, z, h, h);
  // stones lie in drifts, a large one with its own chips round it
  for (const [x, z, h, w, d] of list.boulder) { const t = broad(x / 60 + 40, z / 60), k = R(); if (k > 0.25 + t * 0.8 || Math.hypot(x, z) < inner) continue; put('boulder', x, z, h, w * 1.25, d * 1.2); if (Math.hypot(x, z) < NEAR_GROUND) round(x, z, w * 0.5, w + 2.5, Math.floor(R() * 7), bit); }
  for (const [x, z, h, w, d] of list.rubble) { put('rubble', x, z, h, w, d); round(x, z, w * 0.5, w * 1.6 + 2, Math.floor(R() * 3), (a, b) => { const k = h * (0.12 + R() * 0.2); put('rubble', a, b, k, k * (1.1 + R()), k * (1 + R() * 0.7)); }); }
  return out;
}

// ---- the cuttings. Painted once: tapered strokes, the later over the earlier ----
export const CELL = 512, LEVELS = 8;
export function atlas(seed = 7) {
  const R = rng(seed), S = CELL * 2, img = new Float32Array(S * S * 4);
  const stroke = (cx, cy) => (x0, y0, x1, y1, r0, r1, leaf, g) => {   // in the cell: x 0..1, y 0 the root to 1; radii in pixels
    const ax = x0 * CELL, ay = y0 * CELL, bx = x1 * CELL, by = y1 * CELL, dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, m = Math.max(r0, r1) + 1;
    const X0 = Math.max(5, Math.floor(Math.min(ax, bx) - m)), X1 = Math.min(CELL - 6, Math.ceil(Math.max(ax, bx) + m)), Y0 = Math.max(0, Math.floor(Math.min(ay, by) - m)), Y1 = Math.min(CELL - 6, Math.ceil(Math.max(ay, by) + m));
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)), d = Math.hypot(x - ax - dx * t, y - ay - dy * t), a = Math.max(0, Math.min(1, r0 + (r1 - r0) * t - d + 0.5)); if (a <= 0) continue;
      const o = ((cy * CELL + y) * S + cx * CELL + x) * 4; img[o] += (leaf - img[o]) * a; img[o + 1] += (g - img[o + 1]) * a; img[o + 3] = Math.max(img[o + 3], a); } };
  // a leaf: thick in the middle, thin at both ends
  const leafOn = (st) => (x, y, a, len, wide) => { const c = Math.cos(a) * len / 2, s = Math.sin(a) * len / 2, g = 0.55 + R() * 0.45; st(x, y, x + c, y + s, 0.6, wide, 1, g); st(x + c, y + s, x + 2 * c, y + 2 * s, wide, 0.4, 1, g * (0.85 + R() * 0.2)); };
  // a twig that bends and forks, its outer part in leaf
  const grow = (st, o) => { const leaf = leafOn(st), limb = (x, y, a, len, r, k) => { const n = 9; let px = x, py = y; for (let i = 0; i < n; i++) { a += (R() - 0.5) * o.bend; const f = (i + 1) / n, nx = px + Math.cos(a) * len / n, ny = py + Math.sin(a) * len / n; if (nx < 0.03 || nx > 0.97 || ny > 0.96 || ny < 0) break;
      st(px, py, nx, ny, r * (1 - 0.6 * (i / n)), r * (1 - 0.6 * f), 0, 0.5 + R() * 0.5);
      if (k < o.deep && f > 0.25 && R() < o.fork) limb(nx, ny, a + (R() < 0.5 ? -1 : 1) * (0.35 + R() * 0.55), len * (0.35 + R() * 0.3), r * 0.55, k + 1);
      if (k > 0 || f > o.bare) for (let q = 0; q < o.leaves; q++) leaf(px + (nx - px) * R(), py + (ny - py) * R(), a + (R() - 0.5) * 2.6, o.len * (0.6 + R() * 0.7), o.wide * (0.7 + R() * 0.5));
      px = nx; py = ny; } }; return limb; };
  { const limb = grow(stroke(0, 0), { bend: 0.24, fork: 0.62, deep: 3, leaves: 2.4, bare: 0.45, len: 0.021, wide: 2.6 }); for (let i = 0; i < 6; i++) limb(0.5 + (R() - 0.5) * 0.03, 0, Math.PI / 2 + (i - 2.5) * 0.15 + (R() - 0.5) * 0.12, 0.55 + R() * 0.38, 3.1, 0); }
  { const limb = grow(stroke(1, 0), { bend: 0.42, fork: 0.5, deep: 3, leaves: 1.7, bare: 0.3, len: 0.024, wide: 2.9 }); for (let i = 0; i < 8; i++) limb(0.5 + (R() - 0.5) * 0.12, 0, Math.PI / 2 + (i - 3.5) * 0.24 + (R() - 0.5) * 0.2, (0.42 + R() * 0.48) * (1 - 0.05 * Math.abs(i - 3.5)), 2.2, 0); }
  { const st = stroke(0, 1); for (let i = 0; i < 100; i++) { let x = 0.5 + (R() - 0.5) * 0.2, y = 0, a = Math.PI / 2 + (R() - 0.5) * 0.85, r = 1.2 + R() * 1.1; const len = 0.35 + R() * 0.6, g = 0.45 + R() * 0.55, dry = 0.3 + R() * 0.7, bend = (R() - 0.5) * 0.22 + (Math.PI / 2 - a) * -0.05; for (let k = 0; k < 8; k++) { a += bend; const nx = x + Math.cos(a) * len / 8, ny = y + Math.sin(a) * len / 8; if (nx < 0.03 || nx > 0.97 || ny > 0.96 || ny < 0) break; st(x, y, nx, ny, r * (1 - k / 9), r * (1 - (k + 1) / 9), dry, g); x = nx; y = ny; } } }
  { const st = stroke(1, 1); for (let i = 0; i < 190; i++) { const a = Math.PI / 2 + (R() - 0.5) * 2 * Math.PI * 0.86 * Math.sqrt(i / 190 < 0.5 ? 1 : R()), len = 0.3 + R() * 0.16, x = 0.5 + Math.cos(a) * 0.05, y = 0.46 + Math.sin(a) * 0.05, g = 0.4 + R() * 0.6, down = Math.sin(a) < -0.1; st(x, y, x + Math.cos(a) * len * 0.6, y + Math.sin(a) * len * 0.6, 4.2, 3, down ? 0.15 : 1, g); st(x + Math.cos(a) * len * 0.6, y + Math.sin(a) * len * 0.6, x + Math.cos(a) * len, y + Math.sin(a) * len, 3, 0.5, down ? 0.15 : 1, g); } }
  // the smaller levels. Four samples a pixel can only show quarters, so thin cover would round away and a far bush would vanish: each cell of each level is
  // lifted until as much of it shows as does close to
  const mips = [], shown = (a) => Math.round(Math.min(1, a) * 4) / 4; let cur = img, w = S; const want = [0, 0, 0, 0];
  for (let c = 0; c < 4; c++) { let n = 0; for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) n += img[(((c >> 1) * CELL + y) * S + (c & 1) * CELL + x) * 4 + 3]; want[c] = n / CELL / CELL; }
  for (let l = 0; l < LEVELS; l++) { const half = w / 2, d = new Uint8Array(w * w * 4);
    for (let c = 0; c < 4; c++) { const ox = (c & 1) * half, oy = (c >> 1) * half; let lo = 1, hi = 1; const cover = (k) => { let n = 0; for (let y = 0; y < half; y++) for (let x = 0; x < half; x++) n += shown(cur[((oy + y) * w + ox + x) * 4 + 3] * k); return n / half / half; };
      if (l && cover(1) < want[c]) { hi = 8; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (cover(m) < want[c]) lo = m; else hi = m; } }
      for (let y = 0; y < half; y++) for (let x = 0; x < half; x++) { const o = ((oy + y) * w + ox + x) * 4, a = cur[o + 3]; d[o] = Math.round((a > 0 ? cur[o] : c === 2 ? 0.7 : 0.8) * 255); d[o + 1] = Math.round((a > 0 ? cur[o + 1] : 0.7) * 255); d[o + 3] = Math.round(Math.min(1, a * hi) * 255); } }
    mips.push({ data: d, width: w, height: w }); const nx = new Float32Array(half * half * 4);
    for (let y = 0; y < half; y++) for (let x = 0; x < half; x++) { let a = 0, r = 0, g = 0; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const o = ((y * 2 + j) * w + x * 2 + i) * 4, q = cur[o + 3]; a += q; r += cur[o] * q; g += cur[o + 1] * q; } const o = (y * half + x) * 4; nx[o + 3] = a / 4; if (a > 0) { nx[o] = r / a; nx[o + 1] = g / a; } }
    cur = nx; w = half; }
  return { data: mips[0].data, mips, size: S };
}

// ---- the shapes. Every vertex: position, normal, uv (in the cuttings; x under 0: solid), aLeaf and aBark (its two colours, linear; aBark.w how open it lies to the sky, 0..1) ----
export const COL = { creosote: [[0.168, 0.152, 0.082], [0.125, 0.092, 0.066]], bursage: [[0.225, 0.195, 0.125], [0.125, 0.095, 0.07]], grass: [[0.47, 0.345, 0.175], [0.33, 0.225, 0.12]], joshua: [[0.128, 0.132, 0.068], [0.245, 0.185, 0.125]] };
const CELLS = { creosote: [0, 0], bursage: [0.5, 0], grass: [0, 0.5], joshua: [0.5, 0.5] };
function builder(kind) {
  const pos = [], nor = [], uv = [], leaf = [], bark = [], [LC, BC] = COL[kind], [cu, cv] = CELLS[kind];
  const v = (p, n, u, t, open, L = LC) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); if (u < 0) uv.push(-1, 0); else uv.push(cu + 0.004 + u * 0.492, cv + 0.002 + t * 0.494); leaf.push(...L); bark.push(...BC, open); };
  // a cutting standing on `root` along `up`, its width along `side`, bent toward the ground by `sag` over its length; its normals are the bush's, not its own
  const card = (root, up, side, w, len, sag, normalAt, openAt) => { const P = (t, s) => root.clone().addScaledVector(up, len * t).addScaledVector(side, w * s).add(V3(0, -sag * len * t * t, 0)), N = 2;
    for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N, q = [[a, -0.5], [a, 0.5], [b, 0.5], [a, -0.5], [b, 0.5], [b, -0.5]]; for (const [t, s] of q) { const p = P(t, s); v(p, normalAt(p), s + 0.5, t, openAt(p)); } } };
  const done = () => { const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(pos, 3)); g.setAttribute('normal', f(nor, 3)); g.setAttribute('uv', f(uv, 2)); g.setAttribute('aLeaf', f(leaf, 3)); g.setAttribute('aBark', f(bark, 4)); return g; };
  return { v, card, done, tris: () => pos.length / 9 };
}
const perp = (up, R) => { const s = V3(R() - 0.5, (R() - 0.5) * 0.4, R() - 0.5).cross(up); return s.lengthSq() < 1e-6 ? V3(1, 0, 0) : s.normalize(); };
const domed = (p) => V3(p.x * 1.4, p.y * 0.8 + 0.25, p.z * 1.4).normalize();

export function scrubShape(kind, R, cards) {
  if (!COL[kind] || kind === 'joshua') throw new Error(`garden_wild: no scrub called "${kind}"`);
  const b = builder(kind), wide = 1 + 0.9 * Math.max(0, (12 - cards) / 12);
  const how = { creosote: { lean: 0.9, w: 0.5, len: 1.02, foot: 0.03, sag: 0.03 }, bursage: { lean: 1.05, w: 0.62, len: 1.12, foot: 0.24, sag: 0.1 }, grass: { lean: 0.55, w: 0.95, len: 1.0, foot: 0.12, sag: 0.03 } }[kind];
  for (let i = 0; i < cards; i++) { const a = i * GOLD + R() * 0.9, k = Math.sqrt((i + 0.35 + R() * 0.4) / cards), t = how.lean * k * (0.7 + R() * 0.5), up = V3(Math.cos(a) * Math.sin(t) * 0.62, Math.cos(t * 0.8), Math.sin(a) * Math.sin(t) * 0.62).normalize(), foot = V3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(how.foot * k);
    // most cuttings lie across their own lean, so the bush closes over its middle; the rest stand any way round
    const side = i % 3 ? V3(-Math.sin(a), 0, Math.cos(a)).addScaledVector(perp(up, R), 0.5).normalize() : perp(up, R);
    b.card(foot, up, side, how.w * wide * (0.8 + R() * 0.35) * 0.72, how.len * (kind === 'creosote' ? 0.66 + R() * 0.45 : kind === 'bursage' ? (1 - 0.42 * k * k) * (0.72 + R() * 0.38) : 0.78 + R() * 0.26), how.sag * (0.5 + k), domed, (p) => Math.min(1, 0.2 + Math.hypot(p.x, p.y * 0.85, p.z) * 1.05)); }
  // far off a bush of few cuttings is a cup on a stalk: a low skirt closes it to the ground
  if (cards < 12 && kind === 'creosote') for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + R(), out = V3(Math.cos(a), 0, Math.sin(a)); b.card(out.clone().multiplyScalar(0.12), out.clone().multiplyScalar(0.45).add(V3(0, 1, 0)).normalize(), V3(-Math.sin(a), 0, Math.cos(a)), 1.0, 0.52, 0.1, domed, (p) => 0.25 + Math.hypot(p.x, p.y, p.z) * 0.7); }
  return b.done();
}

export function joshuaShape(R, near = true) {
  const b = builder('joshua'), heads = [], shag = [], piece = (a, c, r) => { perp(c.clone().sub(a).normalize(), R); shag.push([a, c, r]); };   // (perp: it throws the dice each piece has always thrown, so a seed still grows the tree it grew)
  const limb = (a, dir, len, r, deep) => { const bend = dir.clone().add(V3((R() - 0.5) * 0.5, 0.22, (R() - 0.5) * 0.5)).normalize(), m = a.clone().addScaledVector(dir, len * 0.5), e = m.clone().addScaledVector(bend, len * 0.55); piece(a, m, r); piece(m, e, r * 0.88); const own = { path: [[m.x, m.y, m.z, r * 0.88], [e.x, e.y, e.z, r * 0.76]], kids: [], on: 0 };
    if (deep <= 0 || (deep < 2 && R() < 0.35)) { heads.push([e, bend, 0.095 + R() * 0.03]); return own; }
    let best = -2; const n = 2 + (R() < 0.35 ? 1 : 0), a0 = R() * TAU; for (let i = 0; i < n; i++) { const t = a0 + i / n * TAU + (R() - 0.5) * 0.6, out = 0.65 + R() * 0.55; const to = V3(Math.cos(t) * out, 0.75 + R() * 0.4, Math.sin(t) * out).normalize(); if (to.dot(bend) > best) { best = to.dot(bend); own.on = i; } own.kids.push(limb(e.clone(), to, len * (0.55 + R() * 0.25), r * 0.72, deep - 1)); } return own; };   // the one that turns least goes on as the same limb, the others come out of its side
  const tree = limb(V3(0, -0.02, 0), V3((R() - 0.5) * 0.16, 1, (R() - 0.5) * 0.16).normalize(), 0.36 + R() * 0.12, 0.042, R() < 0.4 ? 3 : 2);
  carry(tree, (path, depth) => { const k = skin(path, { sides: near ? (depth ? 6 : 8) : 4 }); for (const i of k.ix) b.v(V3(k.p[i * 3], k.p[i * 3 + 1], k.p[i * 3 + 2]), V3(k.n[i * 3], k.n[i * 3 + 1], k.n[i * 3 + 2]), -1, 0, 0.75, COL.joshua[1]); }, [[0, -0.02, 0, 0.05], [0, 0.02, 0, 0.042], ...tree.path]);
  const wood = b.tris();   // the trunk and limbs come first: what follows is blade and head
  const blade = (p, d, len, w, open, dead) => { const s = perp(d, R).multiplyScalar(w), n = d.clone().multiplyScalar(0.8).add(V3(0, 0.45, 0)).normalize(), L = dead ? COL.joshua[1].map((c) => c * (0.8 + R() * 0.55)) : COL.joshua[0].map((c) => c * (0.7 + R() * 0.6)); b.v(p.clone().sub(s), n, -1, 0, open, L); b.v(p.clone().add(s), n, -1, 0, open, L); b.v(p.clone().addScaledVector(d, len), n, -1, 0, 1, L); };
  for (const [e, d, r] of heads) { if (near) { const n = 95; for (let i = 0; i < n; i++) { const c = 1 - 1.75 * (i + 0.5) / n, a = i * GOLD + R() * 0.4, X = perp(d, () => 0.31), Z = X.clone().cross(d), q = X.clone().multiplyScalar(Math.cos(a)).addScaledVector(Z, Math.sin(a)).multiplyScalar(Math.sqrt(1 - c * c)).addScaledVector(d, c).normalize(); blade(e.clone().addScaledVector(d, r * 0.1), q, r * (0.8 + R() * 0.35), r * 0.052, 0.45 + 0.3 * (c + 1) / 2, c < -0.35); } }
    else for (let i = 0; i < 3; i++) { const a = i * TAU / 6 + R() * 0.4, side = V3(Math.cos(a), 0, Math.sin(a)); b.card(e.clone().add(V3(0, -r * 1.12, 0)), V3(0, 1, 0), side, r * 2.5, r * 2.5, 0, (p) => p.clone().sub(e).add(V3(0, r * 0.6, 0)).normalize(), () => 0.8); } }
  // dead leaves hang down the limbs
  if (near) for (const [a, c, r] of shag) { const d = c.clone().sub(a), n = Math.round(d.length() * 330), dn = d.clone().normalize(); for (let i = 0; i < n; i++) { const q = perp(dn, R), p = a.clone().addScaledVector(d, R()).addScaledVector(q, r * 0.8); if (p.y < 0.13) continue; blade(p, q.clone().multiplyScalar(0.55).addScaledVector(dn, -0.8).normalize(), 0.03 + R() * 0.02, 0.0035, 0.6, true); } }
  const g = b.done(); g.computeBoundingBox(); const s = 1 / g.boundingBox.max.y; g.scale(s, s, s); g.userData.wood = wood; return g;
}

export function rockShape(R, detail) {
  let g = new THREE.IcosahedronGeometry(0.5, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4);
  // the joints: three pairs of nearly square faces, then a few corners knocked off
  const lean = () => (R() - 0.5) * 0.6, turn = R() * 1.5, faces = []; for (let i = 0; i < 4; i++) { const a = turn + i * Math.PI / 2 + lean(); faces.push([V3(Math.cos(a), 0.05 + R() * 0.5, Math.sin(a)).normalize(), 0.25 + R() * 0.11]); } for (const s of [1, -1]) faces.push([V3(lean(), s, lean()).normalize(), 0.27 + R() * 0.05]);
  for (let i = 0; i < 9; i++) { const y = R() * 1.3 - 0.3, a = R() * TAU, s = Math.sqrt(Math.max(0.1, 1 - y * y)); faces.push([V3(s * Math.cos(a), y, s * Math.sin(a)).normalize(), 0.27 + R() * 0.1]); }
  // the beds: each a hard band set a little in or out of the next, a soft seam between them
  const beds = []; for (let y = -0.4; y < 0.5; y += 0.1 + R() * 0.13) beds.push([y, (R() - 0.5) * 0.05, (R() - 0.5) * 0.05]); const wear = noise2(Math.floor(R() * 1e6)), p = g.attributes.position, q = V3(), fine = Math.min(1, detail / 7);
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).multiplyScalar(1.5); for (const [n, d] of faces) { const o = q.dot(n) - d; if (o > 0) q.addScaledVector(n, -o * 0.97); }
    let b = 0; while (b < beds.length - 1 && beds[b + 1][0] < q.y) b++; const seam = Math.min(Math.abs(q.y - beds[b][0]), b + 1 < beds.length ? Math.abs(beds[b + 1][0] - q.y) : 1), a = Math.atan2(q.z, q.x), cut = 1 - fine * 0.07 * Math.exp(-((seam / 0.02) ** 2)) - 0.09 * (wear(a * 1.6 + 20, q.y * 5 + 9) - 0.5) - fine * 0.05 * (wear(a * 5 + 50, q.y * 17 + 40) - 0.5);
    p.setXYZ(i, q.x * cut + beds[b][1] * fine, q.y + 0.035 * (wear(q.x * 7 + 30, q.z * 7 + 30) - 0.5), q.z * cut + beds[b][2] * fine); }
  g.rotateX((R() - 0.5) * 0.9); g.rotateZ((R() - 0.5) * 0.9);   // it lies as it fell, its beds no longer level
  g.computeBoundingBox(); const { min, max } = g.boundingBox; g.translate(-(min.x + max.x) / 2, -min.y - (max.y - min.y) * 0.22, -(min.z + max.z) / 2); g.scale(1 / (max.x - min.x), 1 / ((max.y - min.y) * 0.78), 1 / (max.z - min.z)); g.computeVertexNormals(); return g;   // a fifth of it is under the sand
}
