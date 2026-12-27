// app/home/world/roadside/ring/beds.js: THE GREEN ALONG THE DRIVE: a row of date palms all round the fountain's circle with an olive behind every second one and drifts of green
// at their feet, a planted bed beside each of the two long pools, and one group in the middle of the round place. The plants are the farms' own (areas/farms/plants.js, leaves.js, farplants.js), stood by the kit's readers of a list.
//
//   bedPlaces({ land, seed }) -> { palm, tree, shrub, grass, agave }   where each stands: [{ x, y, z, yaw, scale, tone: [a, b] }], metres, a low one with a size each way and a turn too. Pure, so node can check it
//   opens(d, v)       true where a tall thing may stand: it would hide neither the fountain nor the dam from the hub's gate
//   frame             { place(d, v) -> [x, z], local(x, z) -> [d, v] }: d metres out from the hub along the drive, v across it
//   clump(R, put, at, how), rng, KEEP     what round_hub.js plants with too
//   drifts(R, { long, wide, full }, put)  a strip planted as a gardener does it: masses of one kind, uneven, tall behind and low in front, the ground bare between them; full: how thickly, 1 as beside the pools; put(kind, t, u, how)
//   makeBeds({ kit, TSL, land, breathe, shadow, more, lamps }) -> { group, places, dispose }      awaited; touches no scene. more: other places (round_hub.js) to stand in the same
//                     lists, so both together are drawn as one. lamps: the street lamps' heads, [{ x, y, z, power }]: after dusk each plant is lit by the one nearest to it
//   stand(places, tools, { name }) -> the same, for any such places                         shapes and materials are made once a kit
//                     away(yes): the eye is far from all of them, so the palms and olives are the simplest there are
// THE ROW IS EVEN: a palm every 7.7 m, each a little taller or shorter than the next. It is open where the drive goes through, wide enough on the hub's side to show the whole fountain. Between the gate and
// the circle nothing stands but sand.
//
// WHAT IT COSTS. Palms and olives are whole only in the squares near the eye (NEAR): one draw a square a kind, wood and crown one shape in the leaves' material. All the others,
// of both kinds, are one joined piece, one draw: the whole ones' own leaves, fewer and as much larger, so outline, hue and light stay. From far off (away) the farms' far shapes. Shrubs and grass are one list a kind, thinning with the distance, each sprig one flat piece of two triangles.
import { DRIVE } from '../../outside/network.js';
import { PATH } from '../../outside/land.js';
import { AREAS } from '../../areas/plan.js';
import { listOf, matrixOf } from '../../kit/list.js';
import { LAMP } from '../place.js';
import { pace } from '../../areas/aqueduct/mesh.js';
import { COLOUR } from '../glow.js';
import { sway, blows } from '../../kit/wind.js';

const A = PATH.gate * Math.PI / 180, C = Math.cos(A), S = Math.sin(A), TAU = 2 * Math.PI, AT = Math.hypot(...DRIVE.fountain.at), ROUND = Math.hypot(...DRIVE.round.at);
export const frame = { place: (d, v) => [d * C - v * S, d * S + v * C], local: (x, z) => [x * C + z * S, z * C - x * S] };
export const KEEP = { drive: 17.9, from: 80, to: 297, bed: [18.6, 25], circle: [DRIVE.circle.r + DRIVE.circle.w / 2 + 3.6, 60], round: DRIVE.round.r - DRIVE.round.w / 2 - 1.6 };   // m: nothing nearer the middle of the drive (its long pools end at 17); where the beds begin and end along it, the last before the river's bank falls; how far out they lie; the ring of ground round the fountain's circle; the round place's middle
const ROW = { n: 44, r: 54, open: [21, 26] }, BED = { from: 246.5, every: 6.5, strip: [17.7, 25.2] };   // the palms round the circle: how many a whole round would have, how far from its middle, and how far to each side of the drive it is open, toward the hub and away from it. The beds beside the pools; strip: what is planted of them across the drive, from the pool's kerb out
const EYE = 56, RING = 33, DAM = 9 * Math.PI / 180, CROWN = 4;   // m out, the gate; the half width of the fountain's pool as it is seen from there; what the dam takes to each side of its middle, and room; how wide a crown is
export const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export const hung = (x, z) => 0.12 + 0.38 * rng(Math.round(x * 100) * 7919 + Math.round(z * 100))();   // how many dead fronds the palm that stands there still has (HUNG); of its place, so no other plant's chance is moved

// A PALM STANDS IN A BED: what grows close round the foot of each palm in `out`, where less than BUSHY grows already. Its chance is the place's own, so nothing else moves. ok(x, z): may a low plant stand there
const FOOT = { bushy: 9, from: 0.75, to: 1.55 };   // m from the trunk; the dark ground of the bed (whole(), below) ends where they do
export function feet(out, land, ok = () => true) {
  for (const p of out.palm) { const R = rng(Math.round(p.x * 100) * 3571 + Math.round(p.z * 100)), about = ['shrub', 'grass'].flatMap((k) => out[k]).filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.8).length, n = FOOT.bushy - about, a0 = R() * TAU;
    for (let i = 0; i < n; i++) { const a = a0 + TAU * (i + 0.6 * R()) / n, r = FOOT.from + (FOOT.to - FOOT.from) * R(), x = p.x + r * Math.cos(a), z = p.z + r * Math.sin(a), kind = i % 3 === 2 ? 'grass' : 'shrub'; if (ok(x, z)) out[kind].push({ x, y: land.at(x, z), z, yaw: R() * TAU, scale: kind === 'grass' ? 0.7 + R() * 0.4 : 0.55 + R() * 0.45, tone: [R(), 0.5 * R()] }); } }
  return out;
}

export function opens(d, v) {
  if (Math.abs(v) < KEEP.drive) return false; const dam = frame.local(AREAS.dam.x, AREAS.dam.z), off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  for (const eye of [EYE - 8, EYE, EYE + 8]) { const far = Math.hypot(d - eye, v), wide = CROWN / Math.max(far, CROWN), to = Math.atan2(v, d - eye);
    if (d < AT && d > eye && Math.abs(to) - wide < Math.atan(RING / (AT - eye))) return false; if (off(to, Math.atan2(dam[1], dam[0] - eye)) - wide < DAM) return false; }
  return true;
}

// one clump at `at` (a place in whatever frame put() reads): a few tall things close together, shrubs under and beside them, grass thinning out from it
export function clump(R, put, [a, b], { tall = null, n = 1, shrubs = 6, grass = 8, wide = 5 }) {
  const near = (r) => { const t = R() * TAU, q = r * Math.sqrt(R()); return [a + q * Math.cos(t) * 1.35, b + q * Math.sin(t) * 0.8]; };
  if (tall) for (let i = 0; i < n; i++) { const t = i * 2.4 + R(), q = i ? 1.6 + R() * 1.6 : 0; put(tall, a + q * Math.cos(t) * 1.4, b + q * Math.sin(t), tall === 'palm' ? 0.72 + R() * 0.42 : 0.78 + R() * 0.45); }
  for (let i = 0; i < shrubs; i++) put('shrub', ...near(wide), 0.7 + R() * R() * 1.15); for (let i = 0; i < grass; i++) put('grass', ...near(wide * 1.35), 0.65 + R() * 0.8);
}

// A STRIP PLANTED IN DRIFTS, after the berms of real desert gardens: each kind stands in patches of a few to a dozen, longer than wide and lying aslant, thickest in the middle; the next patch is
// another kind, and between them the ground shows. t runs along the strip, u away from the water: grasses and rosettes keep to the front, shrubs to the back. No plant stands in another, and no
// two have one size: each is pulled wide or tall by its own numbers, and what grows at the edge hangs out over it. put(kind, t, u, { size: [across, up, across], lean })
const SPREAD = { shrub: 0.62, grass: 0.5, agave: 0.42 };   // m: how far a plant of size 1 fills
export function drifts(R, { long, wide, full = 1 }, put) {
  const stood = [], one = (kind, t, u, scale) => { const r = SPREAD[kind] * scale; if (t < 0 || t > long || u < 0 || u > wide || stood.some((o) => (o.t - t) ** 2 + (o.u - u) ** 2 < ((o.r + r) * (o.kind === kind ? 0.6 : 0.85)) ** 2)) return false;
    stood.push({ kind, t, u, r }); put(kind, t, u, { size: [scale * (0.88 + R() * 0.26), scale * (kind === 'grass' ? 0.72 + R() * 0.6 : 0.78 + R() * 0.42), scale * (0.88 + R() * 0.26)], lean: kind === 'agave' ? 0.05 * R() : u < 1.1 ? 0.12 + R() * 0.24 : R() * 0.14 }); return true; };
  const patch = (kind, t, u, [a, b], n, [small, large]) => { const way = (R() - 0.5) * 1.1, c = Math.cos(way), s = Math.sin(way); for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) { const w = R() * TAU, q = Math.pow(R(), 0.7), x = a * q * Math.cos(w), y = b * q * Math.sin(w); if (one(kind, t + x * c - y * s, u + x * s + y * c, (small + (large - small) * (1 - q * 0.7) * (0.45 + R() * 0.55)))) i++; } };
  for (let t = R() * 3; t < long; t += 6 + R() * 7) patch('agave', t, wide * (0.05 + R() * 0.3), [0.9, 0.6], 1 + Math.floor(R() * 3), [0.6, 1.3]);
  for (let t = R() * 2; t < long; t += (1.9 + R() * 2.6) / full) if (R() > 0.1) patch('grass', t, wide * (0.08 + R() * R() * 0.66), [1.3 + R() * 1.9, 0.6 + R() * 0.7], 5 + Math.floor(R() * 11), [0.6, 1.4]);
  for (let t = R() * 2; t < long; t += (1.8 + R() * 2.4) / full) if (R() > 0.12) patch('shrub', t, wide * (0.46 + R() * 0.48), [1.4 + R() * 1.8, 0.8 + R() * 0.8], 5 + Math.floor(R() * 9), [0.6, 1.4]);
}

export function bedPlaces({ land, seed = 11 } = {}) {
  if (!land || typeof land.at !== 'function') throw new Error('beds: needs the land'); const R = rng(seed), out = { palm: [], tree: [], shrub: [], grass: [], agave: [] }, D = rng(seed + 400);
  const free = (d, v) => { const q = Math.hypot(d - AT, v), c = Math.hypot(d - ROUND, v); if (c < KEEP.round) return true; return Math.abs(v) >= KEEP.drive && Math.abs(v) < 62 && d >= KEEP.from - 6 && d <= KEEP.to + 2 && q > KEEP.circle[0]; };
  const put = (kind, d, v, scale, yaw = R() * TAU) => { if (!free(d, v)) return; const [x, z] = frame.place(d, v); out[kind].push({ x, y: land.at(x, z), z, yaw, scale, tone: kind === 'palm' ? [0.86 + 0.14 * R(), hung(x, z)] : [R(), kind === 'tree' ? R() * 0.5 : R()] }); };   // a palm here is looked after: every green frond it has, and a few dead ones still under them
  // drifts on a strip: at(t, u) says where it lies, in metres along the drive and across it. A plant leans toward the water
  const plant = (strip, at, ok = () => true) => drifts(D, strip, (kind, t, u, { size, lean }) => { const [d, v] = at(t, u); if (!ok(d, v)) return; const [x, z] = frame.place(d, v), [qx, qz] = frame.place(...at(t, u - 0.1)), l = Math.hypot(qx - x, qz - z), yaw = D() * TAU, [sl, cl, sy, cy] = [Math.sin(lean / 2), Math.cos(lean / 2), Math.sin(yaw / 2), Math.cos(yaw / 2)], [ax, az] = [(qz - z) / l * sl, -(qx - x) / l * sl];
    out[kind].push({ x, y: land.at(x, z), z, yaw, turn: [ax * cy - az * sy, cl * sy, az * cy + ax * sy, cl * cy], size, scale: size[1], tone: [D(), kind === 'grass' ? 0.25 + D() * 0.6 : D() * 0.8] }); });
  // round the fountain's circle
  const at = (a, r) => [AT + r * Math.cos(a), r * Math.sin(a)], shut = (a) => Math.abs(ROW.r * Math.sin(a)) >= ROW.open[Math.cos(a) > 0 ? 1 : 0];
  for (let i = 0; i < ROW.n; i++) { const a = TAU * i / ROW.n; if (!shut(a)) continue; put('palm', ...at(a, ROW.r), 1.02 + R() * 0.2); if (i % 2) put('tree', ...at(a, ROW.r + 4.9), 0.85 + R() * 0.3); }
  for (const s of [1, -1]) plant({ long: Math.PI * (ROW.r - 1), wide: 6, full: 0.42 }, (t, u) => at(s * t / (ROW.r - 1), ROW.r - 3.1 + u), (d, v) => shut(Math.atan2(v, d - AT)) && free(d, v));
  // beside the long pools: a palm and an olive by turns down the middle, and drifts under them that come out over the kerb
  for (const s of [1, -1]) { const [v0, v1] = KEEP.bed, [d0, d1] = [BED.from, KEEP.to]; plant({ long: d1 - d0, wide: BED.strip[1] - BED.strip[0] }, (t, u) => [d0 + t, s * (BED.strip[0] + u)]);
    for (let d = d0 + 3.5, i = 0; d < d1 - 2; d += BED.every, i++) put(i % 2 ? 'tree' : 'palm', d, s * ((v0 + v1) / 2 + (i % 2 ? 0.8 : 0)), i % 2 ? 0.85 + R() * 0.3 : 1.05 + R() * 0.2);
    for (const d of [d0 + 9, d0 + 24, d0 + 40]) put('tree', d + R() * 4, s * (v1 + 4 + R() * 5), 0.8 + R() * 0.35); }
  // the round place: one group to one side of the drive's line, and low things over the rest, so that the drive can still be looked through to its end
  for (const [d, v, how] of [[-1.5, 7.2, { tall: 'tree', n: 3, shrubs: 6, grass: 4, wide: 3.5 }], [3, -7.4, { tall: 'tree', n: 1, shrubs: 5, grass: 4, wide: 3.5 }], [0, 0, { shrubs: 16, grass: 12, wide: 8 }]]) clump(R, put, [ROUND + d, v], how);   // olives, no palm: there is no water out there
  return feet(out, land, (x, z) => free(...frame.local(x, z)));
}

// ---- the shapes and what they wear: made once for a kit, let go when the last who asked is gone ----
const SIMPLE_SHADE = true;   // true: the joined shapes throw the tall plants' shadow, near and far. false: the whole ones do. Its picture is too coarse to show a leaflet, and is taken anew as the sun moves
const SLICE = 2;   // ms of a frame the joining of the tall plants may take: it comes in while the hub is drawing
const NEAR = { at: 62, tile: 40 }, TALL = ['palm', 'tree'];   // m: a square of `tile` is drawn whole while its middle is nearer than `at`
const OLIVE_TALL = 4.4, PALM = { tall: 8.4, reach: 3.2, tips: 1.6 }, STANDS = NEAR.at - NEAR.tile * Math.SQRT1_2;   // m: how high an olive of size 1 stands, and a palm to its heart; how far out its fronds reach, and how much more their tips go than the trunk's top; past this nothing of a tall plant moves
const REACH = 28, DARK = 1e5;   // m: how far from its lamp a plant is lit, across the ground; where the lamp of a plant with none stands
const KEEPS = [0, 5, 10, 15], WIDER = 3.5, LONGER = 1.35, LUSH = { palm: [[0.078, 0.112, 0.056], 0.7], tree: [[0.056, 0.110, 0.038], 0.6] };   // which leaflets in sixteen a far palm keeps, and how much wider and longer each is; watered green, and how much of it is in a leaf's own hue
const SOIL = [0.115, 0.075, 0.048], HUNG = 1.55, CUT = [0.36, 0.285, 0.20];   // a palm's dead fronds: the order of the last one any here still has under its crown; the pale wood where a frond was cut
const TIMBER = [0.265, 0.232, 0.190], BARK = { palm: [0.72, 0.60, 0.48], tree: [0.62, 0.56, 0.50] };   // the wood's own colour, linear, and each kind's tint of it: together what the simple shapes' stems wear (farplants.js)
const made = new WeakMap();
async function plantsFor({ kit, TSL, breathe, shadow, lamps }) {
  let have = made.get(kit); if (!have) made.set(kit, have = new Map()); if (have.has(shadow)) { const h = have.get(shadow); h.users++; return h.it; }
  const it = (async () => {
    const [{ plants }, { Leaves, OLIVE, STRAW, BARKED, BED, STUB, leafy, paintSheet, pace }, { farPalm, farOlive }, { blownLeaves }, { partOf, toneOf, handedOver }, { sided, widened, coverOf }, { scan }] = await Promise.all([import('../../areas/farms/plants.js'), import('../../areas/farms/leaves.js'), import('../../areas/farms/farplants.js'), import('../../kit/green.js'), import('../../kit/index.js'), import('../../kit/thin.js'), import('../../hub/scans.js')]);
    await paintSheet(breathe); const { THREE } = kit, farm = await plants(kit, pace(breathe)), R = rng(23), unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, dome = (p) => unit([p[0] * 1.3, p[1] * 0.9 + 0.3, p[2] * 1.3]);
    const green = (kind, c) => { const [to, k] = LUSH[kind], l = Math.min(1.4, Math.max(0.75, (0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2]) / (0.3 * to[0] + 0.6 * to[1] + 0.1 * to[2]))); return c.map((x, q) => x + (to[q] * l - x) * k); }, cut = (kind, y) => kind === 'palm' && y > HUNG, hueOf = (kind, u, y, c) => (u < -1.1 || (kind === 'palm' && y > 1) ? c : green(kind, c));   // cut: a dead frond no palm here still has. hueOf: water makes a leaf green, not the crown's heart or the brown foot of a stalk
    const leaf = (name, g) => partOf(name, [{ geometry: g.geometry(THREE), surface: 'leaf' }]);
    // a tall plant's shape: a palm's leaflets, the triangles cut in the shape itself, are told which way their width runs, so that none is drawn narrower than the picture can hold (the kit's thin.js)
    const tallLeaf = (name, g, narrow = false) => { const p = leaf(name, g), blades = []; if (narrow) for (let t = 0; t < g.ix.length; t += 3) { const v = g.ix.slice(t, t + 3); if (v.every((i) => g.u[i * 2] === -0.75)) blades.push(v); } sided(p.prims[0].geometry, blades); return p; };
    // near to: wood and crown in one shape, so a square of them is one draw. The wood says so by uv.x (-1 and less) and its open sky, the kit's red mask, goes where the leaves keep
    // theirs. The palm's material loses what stands high in uv.y, so its wood has 0 there and the bark's rings lie along uv.x alone
    // the wood's place on its scan (leaves.js BARKED): what the shape has in metres, in repeats. A near palm's stubs wear no picture, their fibre is the material's (leaves.js STUB), and the stem between them the olive's furrows, small; past that no picture is read, and the material draws the rows of scales (leaves.js, palms); an olive's trunk is thin, and its bark finer
    const barkOf = (kind, far = false) => (kind === 'palm' ? (far ? (u, v) => [BARKED.palm - 9 + u, -v - 9] : (u, v) => [BARKED.olive - 9 + u / 0.55, -v / 0.55 - 9]) : (u, v) => [BARKED.olive - 9 + u / 0.9, -v / 0.9 - 9]);
    // the dark, watered ground of a palm's bed: a low mound, uneven at its edge, where the material lets the sand through (leaves.js BED)
    const soil = (g) => { const K = 14, hub = g.at([0, 0.2, 0], [0, 1, 0], [BED, 0], SOIL, 0.75), rim = []; for (let i = 0; i < K; i++) { const a = i / K * TAU, r = 2.1 + 0.25 * Math.sin(a * 2 + 1) + 0.2 * Math.sin(a * 5); rim.push(g.at([r * Math.cos(a), 0.03, r * Math.sin(a)], [0, 1, 0], [BED, -1], SOIL, 0.95)); }
      for (let i = 0; i < K; i++) g.ix.push(hub, rim[(i + 1) % K], rim[i]); };
    const whole = (kind) => { const g = new Leaves(), hue = TIMBER.map((v, k) => v * BARK[kind][k] * (kind === 'palm' ? [0.85, 0.74, 0.62][k] : 1)), bark = barkOf(kind);   // a palm's old scales are browner than the wood they were
      // a stub is eight points, two pieces of four: where each is across it and up it, and lit as one round thing
      const stubs = ({ index, userData, attributes: { normal: n } }) => { const from = index.array[3 * userData.wood], N = (i) => [n.getX(i), n.getY(i), n.getZ(i)]; return (i) => { if (i < from) return null; const j = (i - from) % 8, q = j % 4, side = j < 4 ? -1 : 1, mid = j < 4 ? q === 1 || q === 2 : q === 0 || q === 3, a = N(i), b = N(j < 4 ? i - j + 4 : i - j), v = a.map((x, k) => (mid ? x + b[k] : x * 1.7 - b[k] * 0.7)), l = Math.hypot(...v) || 1; return { u: [STUB - 3 * ((i - from) >> 3) + (mid ? 0 : side), q < 2 ? -1 : 0], n: v.map((x) => x / l) }; }; };
      const take = ({ index, attributes: { position: p, normal: n, uv: u, color: c } }, wood, on = null) => { const o = g.p.length / 3; for (let i = 0; i < p.count; i++) { const s = on && on(i); g.at([p.getX(i), p.getY(i), p.getZ(i)], s ? s.n : [n.getX(i), n.getY(i), n.getZ(i)], s ? s.u : wood ? bark(u.getX(i), u.getY(i)) : [u.getX(i), u.getY(i)], wood ? (kind === 'palm' ? hue.map((v, k) => (v + (CUT[k] - v) * c.getY(i)) * (0.35 + 0.65 * c.getX(i))) : hue) : hueOf(kind, u.getX(i), u.getY(i), [c.getX(i), c.getY(i), c.getZ(i)]), wood ? c.getX(i) : c.getW(i)); } const I = index.array; for (let t = 0; t < I.length; t += 3) if (wood || !cut(kind, u.getY(I[t]))) g.ix.push(o + I[t], o + I[t + 1], o + I[t + 2]); };
      if (kind === 'palm') soil(g); { const G = farm[`${kind}_trunk`].prims[0].geometry; take(G, true, kind === 'palm' ? stubs(G) : null); } take(farm[`${kind}_leaf`].prims[0].geometry, false); return kind === 'palm' ? tallLeaf(kind, g, true) : leaf(kind, g); };
    // the same two from NEAR.at on. A palm keeps four leaflets in sixteen, on either side of the frond by turns, the foot of each WIDER times as wide; an olive one sprig in three, flat, 1.6 times as
    // large and drawn in a little, or the crown would swell. All of it wears the palm's material, which loses what stands high in uv.y: wood has 0 there, a sprig is read a whole picture lower
    const fewer = (kind) => { const g = new Leaves(), hue = TIMBER.map((v, k) => v * BARK[kind][k] * (kind === 'palm' ? [0.68, 0.59, 0.5][k] : 1)),   // a palm's: with the dark between its scales in it
      { index, attributes: { position: p, normal: n, uv: u, color: c } } = farm[`${kind}_leaf`].prims[0].geometry, ix = index.array, at = (a, i) => [a.getX(i), a.getY(i), a.getZ(i)];
      const wood = ({ index: { array: I }, attributes: { position: q, normal: m, uv: v, color: s } }, keep, less = 0) => { const to = new Map(), one = (i) => { if (!to.has(i)) to.set(i, g.at(at(q, i).map((x, k) => x - at(m, i)[k] * less), at(m, i), barkOf(kind, true)(v.getX(i), v.getY(i)), hue, s.getX(i))); return to.get(i); }; for (let t = 0; t < I.length; t += 3) if (keep(q, I, t)) g.ix.push(one(I[t]), one(I[t + 1]), one(I[t + 2])); };
      if (kind === 'palm') { soil(g); wood(farm.palm_trunk_far.prims[0].geometry, () => true, 0.035); let k = 0; const put = (i, w) => g.at(w, at(n, i), [u.getX(i), u.getY(i)], hueOf(kind, u.getX(i), u.getY(i), at(c, i)), c.getW(i)), { heart, stalks, own } = farm.palm_leaf.prims[0].geometry.userData;
        // the foot of every stalk, one flat piece 1.4 times as wide: without it the crown hung over the trunk with air between
        for (const v of stalks) { if (cut(kind, u.getY(v[0]))) continue; const wide = (a, b, i) => { const p0 = at(p, a), p1 = at(p, b), mid = p0.map((x, q) => (x + p1[q]) / 2); return put(i, at(p, i).map((x, q) => mid[q] + (x - mid[q]) * 1.4)); }, [a, b, d, e] = [wide(v[0], v[1], v[0]), wide(v[0], v[1], v[1]), wide(v[2], v[3], v[2]), wide(v[2], v[3], v[3])]; g.ix.push(a, b, e, a, e, d); }
        for (let t = 0; t < 3 * own; t += 3) { const v = [ix[t], ix[t + 1], ix[t + 2]]; if (u.getX(v[0]) !== -0.75) { if (t < 3 * heart) g.ix.push(...v.map((i) => put(i, at(p, i)))); continue; } if (cut(kind, u.getY(v[0])) || !KEEPS.includes(k++ % 16)) continue;   // the crown's heart comes first; a rib is narrower than a dot from here
          const [a, b] = [at(p, v[0]), at(p, v[1])], mid = a.map((x, q) => (x + b[q]) / 2); g.ix.push(put(v[0], a.map((x, q) => mid[q] + (x - mid[q]) * WIDER)), put(v[1], b.map((x, q) => mid[q] + (x - mid[q]) * WIDER)), put(v[2], at(p, v[2]).map((x, q) => mid[q] + (x - mid[q]) * LONGER))); } }
      else { wood(farm.tree_trunk.prims[0].geometry, (q, I, t) => (q.getY(I[t]) + q.getY(I[t + 1]) + q.getY(I[t + 2])) / 3 < 1.9); for (let j = 0; j + 5 < p.count; j += 18) { const v = [j, j + 1, j + 4, j + 5], mid = [0, 1, 2].map((q) => v.reduce((s, i) => s + at(p, i)[q], 0) / 4), to = mid.map((x, q) => x + ([0, 2.2, 0][q] - x) * 0.1);   // a card of leaves.js is six points: root, bend and tip
        const [a, b, d, e] = v.map((i) => g.at(at(p, i).map((x, q) => to[q] + (x - mid[q]) * 1.6), at(n, i), [u.getX(i), u.getY(i) - 1], green(kind, at(c, i)), c.getW(i))); g.ix.push(a, b, e, a, e, d); } }
      return tallLeaf(`${kind}_mid`, g, kind === 'palm'); };
    // a low plant's sprig: leaves.js's card without its bend half way up. Root and tip are where that one has them
    const card = (g, cell, root, d, side, len, wide, c, lit, open, droop) => { const f = side[0] * d[0] + side[1] * d[1] + side[2] * d[2], s = unit(side.map((v, k) => v - d[k] * f)), u0 = (cell % 2) * 0.5, v0 = (cell >> 1) * 0.5;
      const [a, b] = [0, 1].map((t) => [-0.5, 0.5].map((e) => { const p = root.map((v, k) => v + d[k] * len * t + s[k] * wide * e - (k === 1 ? droop * t : 0)); return g.at(p, lit(p), [u0 + (e + 0.5) * 0.5, v0 + t * 0.5], c, open(p)); })); g.ix.push(a[0], a[1], b[1], a[0], b[1], b[0]); };
    // (lean: a sprig that leans past half way shows its flat side from above, and lies on the sand like a card)
    const low = (name, cell, n, how) => { const g = new Leaves(); for (let i = 0; i < n; i++) { const a = i * 2.399963 + R() * 0.8, k = Math.sqrt((i + 0.4) / n), up = unit([Math.cos(a) * k * how.lean, 1 - 0.45 * k * how.lean, Math.sin(a) * k * how.lean]), h = 0.85 + R() * 0.3; card(g, cell, [Math.cos(a) * how.foot * k, -0.05, Math.sin(a) * how.foot * k], up, unit([-Math.sin(a) + (R() - 0.5), 0, Math.cos(a) + (R() - 0.5)]), how.tall * (1 - 0.3 * k) * h, how.wide * h, how.hue.map((c) => c * (0.85 + R() * 0.3)), dome, (p) => Math.min(1, 0.32 + Math.hypot(p[0], p[1] * 0.9, p[2]) * 0.8), how.droop * k); } return leaf(name, g); };
    // a rosette: thick grey-green leaves round one heart, upright in the middle and lying out at the foot, each a kite of two triangles
    const agave = () => { const g = new Leaves(), n = 17; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, a = i * 2.399963 + R() * 0.3, up = 1.35 - 1.1 * k + (R() - 0.5) * 0.16, l = (0.44 + 0.2 * Math.sin(Math.PI * k)) * (0.9 + R() * 0.2), w = 0.062 + R() * 0.014, f = [Math.cos(a), 0, Math.sin(a)], side = [-f[2], 0, f[0]], hue = [0.128, 0.176, 0.118].map((c) => c * (0.85 + R() * 0.3)), to = (t, o, h = 0) => [0, 1, 2].map((q) => (q === 1 ? Math.sin(up) * l * t + h : f[q] * Math.cos(up) * l * t + side[q] * o + f[q] * 0.03));
      const [r, x, y, tip] = [to(0, 0, 0.01), to(0.45, w, 0.012), to(0.45, -w, 0.012), to(1, 0)].map((p) => g.at(p, dome(p), [-1 - i * 0.11, 0], hue, Math.min(1, 0.35 + Math.hypot(...p) * 1.2))); g.ix.push(r, x, y, y, x, tip); } return leaf('agave', g); };
    const rest = pace(breathe, SLICE), parts = {}, shapes = { palm: () => whole('palm'), tree: () => whole('tree'), palm_mid: () => fewer('palm'), tree_mid: () => fewer('tree'), palm_far: () => tallLeaf('palm_far', farPalm()), tree_far: () => tallLeaf('tree_far', farOlive()), shrub: () => low('shrub', OLIVE, 17, { lean: 0.78, foot: 0.3, tall: 0.95, wide: 0.84, droop: 0.05, hue: [0.062, 0.112, 0.040] }), grass: () => low('grass', STRAW, 13, { lean: 0.8, foot: 0.16, tall: 0.95, wide: 0.74, droop: 0.18, hue: [0.178, 0.205, 0.080] }), agave }; for (const [k, make] of Object.entries(shapes)) { parts[k] = make(); await rest(); }   // in this order: the low ones draw from one row of chance
    // simple: both kinds past NEAR.at, folded away where the whole ones stand. herb: a low plant throws its shade but does not read it back. It is no larger than a few texels of the picture, and would shade itself black
    // a plant's own four numbers: two for its tone and fullness, then where the head of its street lamp hangs, x and z. That lamp shines down and warm, as it does on the road
    const strong = lamps.reduce((s, h) => s + h.power, 0) / Math.max(1, lamps.length), four = toneOf('vec4'), { vec3, length, dot, float, smoothstep } = TSL, lamp = ({ P, N }) => { const to = vec3(four.z, LAMP.height, four.w).sub(P), d = length(to).max(0.5), way = to.div(d); return vec3(...COLOUR).mul(float(LAMP.height * LAMP.height).div(d.mul(d)).min(1.45).mul(strong)).mul(dot(N, way).mul(0.6).add(0.4).max(0)).mul(way.y.sub(0.03).div(0.3).clamp(0, 1)).mul(smoothstep(REACH, REACH / 2, length(to.xz))).mul(smoothstep(0.35, 0.8, kit.light.U.night)); };
    // rough: a crown seen against a low sun is not a sheet of glass
    const barks = { palm: scan('palm', 'trees'), olive: scan('bark', 'trees') }, all = { own: four.xy, rough: 0.95, lamp }, turns = TSL.referenceAttribute('instanceMatrix', 'mat4'), near = widened({ turn: turns }), far = widened(), wear = { tree: leafy(kit, TSL, { ...all, shadow, barks }), palm: leafy(kit, TSL, { ...all, shadow, barks, palms: true, crown: true, thin: coverOf(near) }), simple: leafy(kit, TSL, { ...all, shadow, palms: true, crown: true, thin: coverOf(far) }), herb: leafy(kit, TSL, all) }; wear.simple.positionNode = handedOver().add(far.move); wear.herb.positionNode = blownLeaves(0.95);
    // an olive or a palm whole and near goes with the wind, a palm's fronds more the farther out; the joined shape that takes its place from NEAR.at on, by whole squares, stands: so it has come to rest before any square changes
    { const { vec4, modelWorldMatrix, positionLocal } = TSL, M = turns,   // read once for both: a second one is four more inputs, and the card takes sixteen in all
      up = length(M.element(1).xyz), goes = (high) => sway(modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz, vec4(modelWorldMatrix.mul(vec4(M.element(3).xyz, 1)).xyz, up.mul(high)), STANDS); wear.tree.positionNode = positionLocal.add(goes(OLIVE_TALL));
      const out = length(positionLocal.xz.sub(M.element(3).xz)).div(up.mul(PALM.reach)).clamp(0, 1.2); wear.palm.positionNode = positionLocal.add(near.move).add(goes(PALM.tall).mul(out.mul(out).mul(PALM.tips).add(1))); }
    return { parts, wear, dispose() { for (const b of Object.values(barks)) b.dispose(); for (const m of Object.values(wear)) m.dispose(); for (const p of Object.values(parts)) p.prims.forEach((q) => q.geometry.dispose()); } }; })();
  have.set(shadow, { it, users: 1 }); it.catch(() => have.delete(shadow)); return it;
}
function letGo({ kit, shadow }) { const have = made.get(kit), h = have && have.get(shadow); if (!h || --h.users) return; have.delete(shadow); h.it.then((p) => p.dispose()); }

export async function stand(places, tools, { name = 'green' } = {}) {
  const { kit, shadow = null, lamps = [] } = tools, { parts, wear } = await plantsFor({ ...tools, shadow, lamps }), kinds = Object.keys(places).filter((k) => places[k].length), tall = kinds.filter((k) => TALL.includes(k)), group = new kit.THREE.Group(), rest = pace(tools.breathe, SLICE); group.name = name; let both = null, few = null; const thrown = [];
  const lit = (list) => list.map((p) => { let at = [DARK, DARK], best = REACH; for (const { x, z } of lamps) { const d = Math.hypot(x - p.x, z - p.z); if (d < best) { best = d; at = [x, z]; } } return { ...p, tone: [...p.tone, ...at] }; });
  if (tall.length) { const rows = listOf(Object.fromEntries(tall.map((k) => [k, lit(places[k])]))), masters = Object.fromEntries(tall.map((k) => [k, { part: parts[k], far: parts[`${k}_mid`], dress: (_s, isFar) => (isFar ? wear.simple : wear[k]) }]));
    few = await kit.joinSoon(rest, rows, Object.fromEntries(tall.map((k) => [k, { part: parts[`${k}_far`] }])), { dress: () => wear.simple, name: `${name}-away` }); few.visible = false; group.add(few);
    both = await kit.joinSoon(rest, rows, masters, { ...NEAR, name: `${name}-tall`, shadow: SIMPLE_SHADE ? null : shadow }); group.add(both);
    // the shadow: the kit lets a thing with a near version throw by that one, so the joined piece is handed over here. The shadow's own material does not fold it away
    if (SIMPLE_SHADE && shadow) both.traverse((o) => { if (o.isMesh && o.material === wear.simple) { o.userData.noShadow = false; (shadow.wide || shadow.add)(o); } });
    // where the shadow has finer pictures too, the palms throw their whole fronds into those, each palm the same shape stood again; an olive is a ball of leaf in either
    if (shadow && shadow.fine) for (const k of tall) { const own = rows.rows.filter((r) => r.of === k && shadow.takes(r.at[0], r.at[2])); if (!own.length) continue; const [prim] = parts[k === 'palm' ? 'palm' : `${k}_mid`].prims, im = new kit.THREE.InstancedMesh(prim.geometry, wear.simple, own.length); own.forEach((r, i) => im.setMatrixAt(i, new kit.THREE.Matrix4().fromArray(matrixOf(r)))); im.name = `${name}-${k}-shade`; shadow.fine(im); thrown.push(im); }
    // what the wind moves of it (held.js): the olives' and the palms' own squares, near by
    for (const k of tall) { const own = places[k].flatMap((p) => [p.x, p.y, p.z, 1]); both.traverse((o) => { if (o.isMesh && o.material === wear[k]) o.userData.blows = blows(() => own, { far: STANDS }); }); }
    if (tools.breathe) await tools.breathe(); }
  for (const kind of kinds) { if (tall.includes(kind)) continue; group.add(kit.list(listOf({ [kind]: lit(places[kind]) }), { [kind]: { part: parts[kind], thin: ['leaf'], dress: () => wear.herb, shadow } }, { name: `${name}-${kind}` })); { const own = places[kind].flatMap((p) => [p.x, p.y, p.z, 1]); group.children.at(-1).traverse((o) => { if (o.isMesh && o.material === wear.herb) o.userData.blows = blows(() => own); }); } if (tools.breathe) await tools.breathe(); }
  return { group, places, away(yes) { if (few) { few.visible = yes; both.visible = !yes; } }, dispose() { group.removeFromParent(); group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); thrown.forEach((o) => o.dispose()); letGo({ kit, shadow }); } };
}

// the long pools glow after dusk, and with them what stands beside them
const glow = (power) => [-1, 1].flatMap((s) => [0.15, 0.5, 0.85].map((t) => { const [x, z] = frame.place(BED.from + (KEEP.to - BED.from) * t, s * 11.5); return { x, y: 0, z, power }; }));
export const makeBeds = ({ more = [], lamps = [], ...others }) => { const tools = { ...others, lamps: lamps.length ? [...lamps, ...glow(lamps[0].power)] : lamps }, all = bedPlaces(tools); for (const m of more) for (const [k, l] of Object.entries(m)) all[k].push(...l); return stand(all, tools, { name: 'drive-green' }); };
