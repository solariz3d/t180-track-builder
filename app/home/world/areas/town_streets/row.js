// app/home/world/areas/town_streets/row.js: THE HOUSES, which stands on which lot (lots.js), and how they come in: a block of them (four lots) one shape on the sheet, one of what home.js draws and one of their green, made a third of a
// lot at a time; and for each house the small things of it (sashes, rail bars, rafter ends) as a shape of its own, drawn from near.
//   HOMES                       { lot: what is its own (house.js) }: no two beside, across or behind each other alike in shape and colour
//   await homes(ctx, kit, place, group) -> { group, own, tris }       for what is near            homesFar(w)      the same rows as blocks, for afar.js
//   blockOf(i, bodies)          the shapes of one block (BLOCKS)     await bodiesOf(shapes, rest)     the houses of the file as house.js wants them
//   lines()                     where the wires run, [s, d] of each pole, a list a street
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { own, floor, LONG } from '../../outside/town_line.js';
import { toWorld, toLocal } from '../plan.js';
import { leafy, paintSheet } from '../farms/leaves.js';
import { LOTS, HOUSED } from './lots.js';
import { KIND, STEPS, BODY, lot, fine, lamps, farOf } from './house.js';
import { Cloth, bodyOf, clothShape } from './cloth.js';
import { rng } from '../aqueduct/mesh.js';
import { Lod } from '../../kit/place.js';
import { homely } from './home.js';

// colours, linear, all of them darker than fresh paint: at noon the sun here burns anything paler to one white
const C = { cream: [0.44, 0.355, 0.235], white: [0.47, 0.445, 0.395], sage: [0.17, 0.215, 0.135], blue: [0.135, 0.205, 0.255], ochre: [0.38, 0.215, 0.065], barn: [0.235, 0.062, 0.04], bare: [0.25, 0.195, 0.145], rose: [0.38, 0.2, 0.145], grey: [0.235, 0.225, 0.205], pine: [0.04, 0.085, 0.058], brown: [0.1, 0.05, 0.03], teal: [0.035, 0.13, 0.13], sand: [0.42, 0.315, 0.21], plaster: [0.43, 0.29, 0.195], slate: [0.115, 0.108, 0.1], cedar: [0.19, 0.125, 0.08], iron: [0.3, 0.285, 0.26], redroof: [0.24, 0.07, 0.045], pinetar: [0.075, 0.095, 0.075] };
// what a house may be: which walls, in the order of how often; the paints that go together: [wall, trim, door]
const PAINTS = [['cream', 'white', 'pine'], ['white', 'grey', 'barn'], ['sage', 'cream', 'brown'], ['blue', 'white', 'barn'], ['ochre', 'cream', 'teal'], ['barn', 'white', 'white'], ['rose', 'brown', 'brown'], ['grey', 'white', 'barn'], ['teal', 'cream', 'ochre'], ['sand', 'white', 'teal'], ['plaster', 'teal', 'teal'], ['white', 'pine', 'pine']];
const WALLS = { stone: ['ashlar', 'ashlar', 'laps', 'stucco'], boards: ['raw', 'laps', 'raw', 'batten'], glazed: ['rubble', 'stucco', 'rubble', 'laps'], wing: ['laps', 'laps', 'batten', 'laps'], bungalow: ['laps', 'stucco', 'laps', 'ashlar'] };
const STONES = [[1.45, 1.4, 1.3], [1.25, 1.21, 1.18], [1.35, 1.23, 1.08], [1.15, 1.15, 1.18]], ROOFS = [['shingle', 'slate'], ['shingle', 'cedar'], ['tin', 'iron'], ['tin', 'redroof'], ['shingle', 'pinetar'], ['tin', 'iron']];
const YARD = { edge: ['stone', 'concrete', 'ties', 'stone'], fence: ['picket', 'pipe', 'boards', 'picket', null], things: ['wash', 'wood', 'barrel', 'orecar', 'beans', 'tyres'] }, WINDOWS = 12, PI = Math.PI;
export const LIT = 0.42;   // of the windows of a house where somebody is in; one house in five is dark, so a third of all
// the whole town from one number. Beside, across the street and behind: none of them the same shape or the same paint
function settle() { const out = {}, ns = [...HOUSED].sort((a, b) => a - b), first = ns[0], per = 14;
  for (const n of ns) { const r = rng(n * 2671 + 5), i = n - first, at = i % per, rowOf = Math.floor(i / per), near = [at > 0 && out[n - 1], rowOf > 0 && out[n - per]].filter(Boolean), two = at > 1 ? [...near, out[n - 2]] : near, pick = (l, no = () => false) => { const ok = l.filter((v) => !no(v)); if (!ok.length) throw new Error(`town: nothing left for lot ${n}`); return ok[Math.floor(r() * ok.length)]; };
    const shape = pick(Object.keys(BODY), (v) => two.some((q) => q.shape === v)), wall = pick(WALLS[shape]), paints = pick(PAINTS, (v) => two.some((q) => q.paints[0] === v[0])), [roof, slate] = pick(ROOFS, (v) => at > 0 && out[n - 1].wear.roofPaint === C[v[1]]), stony = wall === 'ashlar' || wall === 'rubble', old = wall === 'raw' || r() < 0.25, B = BODY[shape], half = halfOf(n), room = Math.max(0, half - 0.7 - (B.r - B.l) / 2), flip = r() < 0.5 ? -1 : 1;
    const things = new Set(); while (things.size < 2) things.add(pick(YARD.things)); if (shape === 'stone' && r() < 0.7) things.add('chair'); const tree = r() < 0.62 ? [(r() < 0.5 ? -1 : 1) * (half - 2.2 - r()), -4.6 - 9 * r(), 5.6 + 2.6 * r()] : null, dark = r() < 0.2; let lit = 0; if (!dark) for (let k = 0; k < WINDOWS; k++) if (r() < (k ? LIT : 0.6)) lit |= 1 << k;
    out[n] = { seed: n - 16, shape, paints, wear: { wall, wallPaint: stony ? pick(STONES) : wall === 'raw' ? [1.1, 1.05, 1] : C[paints[0]], oddPaint: C[stony ? 'cream' : paints[0]], roof, roofPaint: C[slate], trim: stony && paints[1] === 'brown' ? C.cream : C[paints[1]], door: C[paints[2]], old }, flip, x: (r() - 0.5) * 1.6 * room, set: (B.por && B.por.e > 1 ? 5.4 : 4.6) + 2.4 * r(), up: 0.34 + 0.42 * r(),
      edge: pick(YARD.edge, (v) => at > 0 && out[n - 1].edge === v), fence: pick(YARD.fence, (v) => at > 0 && out[n - 1].fence === v), post: C[old ? 'bare' : pick(['white', 'cream', 'grey', 'white'])], fade: old ? 0.8 : 0.2 + 0.5 * r(), gone: old ? 0.12 : 0.05 * r(), tree, bushes: 2 + Math.floor(5 * r()), green: 0.25 + 0.5 * r(), vine: r() < 0.35 ? (r() < 0.5 ? -1 : 1) : 0, has: [...things], lit, both: at === 0 || at % 4 === 2 }; }
  // the first one a visitor meets is dressed as the house it was made after
  const F = out[first]; Object.assign(F, { fence: 'picket', post: C.white, fade: 0.2, gone: 0, flip: 1, lit: F.lit | 0b111 }); Object.assign(F.wear, { trim: C.white, door: C.pine, old: false }); return out; }
function halfOf(n) { return (LOTS[n - 1].s[1] - LOTS[n - 1].s[0]) / 2 - 0.2; }
export const HOMES = settle();
export const BLOCKS = [17, 31, 45, 59].flatMap((a) => [[a, a + 1], ...[2, 6, 10].map((b) => [0, 1, 2, 3].map((k) => a + b + k))]);
const spec = (n) => ({ ...HOMES[n], half: halfOf(n) }), seat = (n) => { const { s, d, faces } = LOTS[n - 1], [x, z] = own((s[0] + s[1]) / 2, faces === 's' ? d[0] : d[1]); return [x, z, faces === 's' ? PI : 0]; };
export async function bodiesOf(shapes, rest = async () => {}) { const out = {}; for (const k of Object.keys(BODY)) { const both = [k, `${k}_fine`].map((n) => { if (!shapes[n]) throw new Error(`town: no ${n} in homes.glb`); return shapes[n]; }); out[k] = { base: bodyOf(both[0]) }; await rest(); out[k].fine = bodyOf(both[1]); await rest(); } return out; }

// ---- the wires over the verge: a pole on every second fence line, two arms' worth of wire, and one down to each porch ----
const POLE = { high: 8.6, arm: 7.9 }, ALONG = [55, 94.5, 126, 172, 210, 250, 294, 328, 372, 396], STREETS = [LONG.front + 5.1, LONG.middle + 5.1, LONG.back - 5.1];
export const lines = () => STREETS.map((d) => ALONG.map((s) => [s, d]));
function poles(m, street, some) { const all = lines()[street].map(([s, d]) => own(s, d)), WOOD = [0.1, 0.07, 0.05], WIRE = [0.03, 0.03, 0.03]; for (const i of some) { const [x, z] = all[i], lean = Math.sin(i * 5.1 + street) * 0.12; m.rod(KIND.wood, WOOD, [x, -0.5, z], [x + lean, POLE.high, z], 0.13, 7); m.at(x + lean, 0, z, 0, () => { m.box(KIND.wood, WOOD, 0.1, 0.12, 1.9, 0.13, POLE.arm, 0, 'flrbtu'); for (const q of [-0.8, -0.3, 0.8]) m.rod(KIND.plain, [0.16, 0.24, 0.22], [0.13, POLE.arm + 0.12, q], [0.13, POLE.arm + 0.27, q], 0.035, 5); });
    if (i + 1 < all.length) { const [x1, z1] = all[i + 1], n = 7, sag = 0.018 * Math.hypot(x1 - x, z1 - z); for (const q of [-0.8, -0.3, 0.8]) { let was = null; for (let j = 0; j <= n; j++) { const t = j / n, p = [x + (x1 - x) * t + 0.13, POLE.arm + 0.27 - 4 * sag * t * (1 - t), z + (z1 - z) * t + q]; if (was) m.rod(KIND.plain, WIRE, was, p, 0.012, 3); was = p; } } } } }

const shapeOf = (m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(m.n), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(m.l), 4));
  const t = new Uint8Array(m.t.length); for (let i = 0; i < t.length; i++) t[i] = Math.max(0, Math.min(255, Math.round((i % 4 === 3 ? m.t[i] : Math.sqrt(m.t[i])) * 255))); g.setAttribute('tone', new THREE.BufferAttribute(t, 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(m.ix), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; };
// the plants of some lots as one shape in the town's own frame, each lot's own tone beside every point
function greenOf(list) { let n = 0, q = 0; for (const { g } of list) { n += g.p.length / 3; q += g.ix.length; } const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), Q = new Float32Array(n * 4), W = new Float32Array(n * 2), I = new Uint32Array(q); let o = 0, e = 0;
  for (const { g, f: [a, b, c, cos, sin], own: w } of list) { const k = g.p.length / 3; for (let i = 0; i < k; i++) { const j = o + i, turn = (s, d) => { const x = s[i * 3], z = s[i * 3 + 2]; d[j * 3] = x * cos + z * sin; d[j * 3 + 1] = s[i * 3 + 1]; d[j * 3 + 2] = z * cos - x * sin; }; turn(g.p, P); turn(g.n, N); P[j * 3] += a; P[j * 3 + 2] += c; P[j * 3 + 1] += b + floor(P[j * 3], P[j * 3 + 2]); W[j * 2] = w[0]; W[j * 2 + 1] = w[1]; } U.set(g.u, o * 2); Q.set(g.c, o * 4); for (const i of g.ix) I[e++] = o + i; o += k; }
  const G = new THREE.BufferGeometry(); for (const [name, d, s] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', Q, 4], ['aLot', W, 2]]) G.setAttribute(name, new THREE.BufferAttribute(d, s)); G.setIndex(new THREE.BufferAttribute(I, 1)); G.computeBoundingSphere(); G.computeBoundingBox(); return G; }

// the shapes of one block, a third of a lot at a time. body: what home.js draws, cloth: what lies on the sheet, leaf: the plants, fine: [{ n, at, shape }]
export async function blockOf(i, bodies, rest = async () => {}) { const m = new Cloth(floor), green = [], small = []; for (const n of BLOCKS[i]) { const [x, z, turn] = seat(n); for (let s = 0; s < STEPS; s++) { m.at(x, 0, z, turn, () => lot(m, green, bodies, spec(n), s)); await rest(); } const f = new Cloth(floor), at = [x, floor(x, z), z]; f.at(x, 0, z, turn, () => fine(f, bodies, spec(n))); small.push({ n, at, shape: clothShape(f.c, THREE, at) }); await rest(); }
  const row = i >> 2, street = [0, 1, 1, 2][row], part = i & 3; if (row !== 1) { poles(m, street, ALONG.map((_, k) => k).filter((k) => (part === 3 ? k >= 8 : Math.floor(k / 2.7) === part))); await rest(); }
  const body = shapeOf(m); await rest(); const cloth = clothShape(m.c, THREE); await rest(); const leaf = greenOf(green); await rest(); return { body, cloth, leaf, fine: small, tris: { body: m.tris, leaf: leaf.index.count / 3, fine: small.reduce((t, q) => t + q.shape.index.count / 3, 0) } }; }

// the sun's shadow in four pictures, two along each pair of rows that stand back to back. Each is read where the ones before it end; a porch light only by what stands in its own
const SHADES = [[126, 50, 86], [300, 50, 108], [126, 150, 86], [300, 150, 108]], FINE = 46;   // [s, d, radius]; m from which a house's small things are drawn
export async function homes(ctx, kit, place, group) {
  const world = (x, y, z) => { const q = toWorld(place, x, z); return [q[0], place.y + y, q[1]]; }, mid = ([s, d]) => { const [x, z] = own(s, d); return world(x, floor(x, z) + 2, z); }, half = (n) => { const { s, d } = LOTS[n - 1]; return (d[0] > LONG.middle ? 2 : 0) + ((s[0] + s[1]) / 2 > 203 ? 1 : 0); };
  const lit = [[], [], [], []]; for (const n of Object.keys(HOMES)) for (const [x, y, z] of lamps(spec(n))) { const [a, b, t] = seat(+n), X = a + x * Math.cos(t) + z * Math.sin(t), Z = b - x * Math.sin(t) + z * Math.cos(t); lit[half(+n)].push({ at: world(X, floor(X, Z) + y, Z), power: 1.7, reach: 5.5, colour: [1, 0.64, 0.32] }); }
  const S = SHADES.map((c, i) => kit.shadow({ center: mid(c), radius: c[2], size: 2048, lamps: lit[i].slice(0, 12) })), centre = SHADES.map((c) => { const q = mid(c); return TSL.vec2(q[0], q[2]); }), { If, vec3, length } = TSL;
  const sun = { at: (P, N) => S.reduceRight((next, s) => () => s.at(P, N, next), null)(), lampsOn: (P, N, U) => { const on = vec3(0).toVar(), d = centre.map((c) => length(P.xz.sub(c)).toVar()), least = d.reduce((a, b) => a.min(b)).toVar(); S.forEach((s, i) => If(d[i].lessThanEqual(least), () => { on.assign(s.lampsOn(P, N, U)); })); return on; } };
  const own_ = [], out = new THREE.Group(); out.name = 'town-homes'; for (const s of S) s.hold = true;
  const shapes = await kit.load('town_homes/homes.glb'); await ctx.breathe(); const bodies = await bodiesOf(shapes, ctx.breathe); await paintSheet(); await ctx.breathe(); const skin = homely(kit.light, sun), sheet = kit.sheet('town_homes/homes', { shadow: sun }), leaf = leafy(kit, TSL, { shadow: sun, own: TSL.varying(TSL.attribute('aLot', 'vec2')) }); own_.push(skin, leaf); await ctx.breathe(); let tris = 0; group.add(out);
  for (let i = 0; i < BLOCKS.length; i++) { const { body, cloth, leaf: green, fine: small, tris: t } = await blockOf(i, bodies, ctx.breathe); tris += t.body + t.leaf + t.fine; for (const [g, mat, name] of [[body, skin, 'homes'], [cloth, sheet, 'cloth'], [green, leaf, 'yards']]) { const o = new THREE.Mesh(g, mat); o.name = `town-${name}-${i}`; own_.push(g); out.add(o); }
    for (const { n, at, shape } of small) { const l = new Lod(), o = new THREE.Mesh(shape, sheet); o.name = `town-fine-${n}`; l.name = o.name; l.addLevel(o, 0); l.addLevel(new THREE.Group(), FINE, 0.05); l.position.set(...at); own_.push(shape); out.add(l); } await ctx.breathe(); }
  // the sheet that carries the shade on the land goes down under every yard, or from far off it shows through the low ones; not within a step of its own (2.5 m, across) of their walls, or the shade beside those is cut
  const yards = [...HOUSED].map((n) => LOTS[n - 1]), land = (x, z) => { const [a, b] = toLocal(place, x, z), s = own(0, 0)[0] - a, d = b - own(0, 0)[1]; return ctx.land.at(x, z) - (yards.some((l) => s > l.s[0] + 3.8 && s < l.s[1] - 3.8 && d > l.d[0] + 3.8 && d < l.d[1] - 3.8) ? 3 : 0); }; return { group: out, own: own_, tris, throws: () => { for (const o of out.children) for (const s of S) s.add(o); for (const s of S) s.hold = false; }, grounds: () => S.map((s) => s.ground(land, kit.light, { step: 2.5 })) };
}

// from the ring and beyond: walls, roofs, two windows, the wall before it
const NAME = [['cream', C.cream], ['white', C.white], ['green', C.pine], ['sky', C.blue], ['ochre', C.ochre], ['red', C.barn], ['timber', C.bare], ['stucco', C.plaster], ['grey', C.grey], ['tin', C.redroof], ['teal', C.teal], ['trunk', C.cedar], ['sandstone', C.rose], ['straw', C.sage]], near = (c) => NAME.reduce((b, q) => { const d = (v) => v[1].reduce((s, x, i) => s + (x - c[i]) ** 2, 0); return d(q) < d(b) ? q : b; })[0];
const WALL = { ashlar: [0.32, 0.25, 0.174], rubble: [0.338, 0.271, 0.198], raw: [0.145, 0.096, 0.066] };
const ROOFED = { // each [x0, x1, z0, z1, eave, ridge] -> its corners' faces
  hip: ([a, b, c, d, e, r]) => { const k = Math.min(b - a, d - c) / 2 * 0.9, m = (a + b) / 2, A = [a, e, d], B = [b, e, d], C_ = [b, e, c], D = [a, e, c], P = [m, r, d - k], Q = [m, r, c + k]; return [[A, B, P], [B, C_, Q, P], [C_, D, Q], [D, A, P, Q]]; },
  z: ([a, b, c, d, e, r]) => { const m = (a + b) / 2; return [[[b, e, d], [b, e, c], [m, r, c], [m, r, d]], [[a, e, c], [a, e, d], [m, r, d], [m, r, c]], [[a, e, d], [b, e, d], [m, r, d]], [[b, e, c], [a, e, c], [m, r, c]]]; },
  x: ([a, b, c, d, e, r]) => { const m = (c + d) / 2; return [[[a, e, d], [b, e, d], [b, r, m], [a, r, m]], [[b, e, c], [a, e, c], [a, r, m], [b, r, m]], [[b, e, d], [b, e, c], [b, r, m]]]; },
  lean: ([a, b, c, d, e, r]) => [[[a, e, d], [b, e, d], [b, r, c], [a, r, c]]], right: ([a, b, c, d, e, r]) => [[[b, e, d], [b, e, c], [a, r, c], [a, r, d]]],
};
export function homesFar(w) { for (const n of HOUSED) { const { o, z, far } = farOf(spec(n)), [x, y, turn] = seat(n), X = (v) => o.at + o.flip * v, wall = near(WALL[o.wear.wall] || o.wear.wallPaint), tile = near(o.wear.roofPaint); w.at(x, 0, y, turn, () => {
  for (const [a, b, c, d, h] of far.walls) w.box(wall, b - a, o.up + h + 0.3, d - c, X((a + b) / 2), -0.3, z + (c + d) / 2);
  const tri = []; for (const [kind, ...q] of far.roofs) for (const f of ROOFED[kind](q)) { const p = f.map(([a, b, c]) => [X(a), o.up + b, z + c]); if (o.flip < 0) p.reverse(); for (let i = 2; i < p.length; i++) tri.push(...p[0], ...p[i - 1], ...p[i]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); g.computeVertexNormals(); w.put(tile, g);
  const [a, b, , front] = far.walls[0]; for (const s of [0.25, 0.75]) w.put((o.lit >> (s > 0.5 ? 2 : 1)) & 1 ? 'glass' : 'glasspane', () => new THREE.PlaneGeometry(1.1, 1.5).translate(X(a + (b - a) * s), o.up + 2.1, z + front + 0.1));
  w.box('sandstone', 2 * o.half, o.up + 0.4, 0.3, 0, -0.3, -0.45); w.box('timber', 4.2, 2.6, 3.2, 5.9 * o.flip, -0.2, -34.2); if (o.tree) { const [p, q, H] = o.tree; w.put('leaf', () => new THREE.IcosahedronGeometry(H * 0.37, 0).translate(p, o.up + H * 0.66, q)); } }); } }
