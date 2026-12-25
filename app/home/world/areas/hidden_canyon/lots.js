// app/home/world/areas/hidden_canyon/lots.js: THE STAKED LOTS of the hidden canyon and what the road crew left beside its roads. No houses yet: corner stakes with string and
// ribbon, numbers, gravel drives, service pillars, a footing marked out, blocks and timber waiting; at the mouth two wing fences and an open gate, mail boxes, a parked grader
// and its water trailer, a rail before the prow, and small marks up the three arms, where no lamp stands. Where the roads and lots lie is outside/hidden_line.js, read and never copied.
//
//   buildLots({ ctx, kit, origin: [ox, oz], rest }) -> { group, footprints, dispose(), stats: { tris, draws } }
//     group        in metres from origin: x - ox, the world's own height, z - oz; nothing in it moves
//     footprints   [{ x, z, r }] in that frame: each lot, each large thing, each mark
//     Two places have a sun shadow of their own (kit.shadow): the lot with the footing, and the lot with the blocks together with the grader and its trailer. All else has a soft dark patch
//     on the ground round its foot, one mesh for them all. Stand the group on (ox, 0, oz): the shadows are taken as if it stood there
//     group.userData.pieces   [{ what, set, from, to }]: which points of the joined meshes belong to which thing, so a check can name what stands too near a road
//
// Whatever is not tied to a lot looks for its own place: near where it is wanted, level, off every road, junction, lot and drive. So the roads can be moved without touching this file.
import { Mesher, rng } from '../aqueduct/mesh.js';
import { HIDDEN, LOTS } from '../../outside/hidden_line.js';
import { ROADS } from '../../outside/network.js';

const D2R = Math.PI / 180, SINK = 0.3, CLEAR = 1.3, CORNER = 12.4, DRIVE = 3.5;   // m: how deep a foot goes; the least room to a road's edge, and to where two roads meet; a drive's width
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// what each name in the meshes below is dressed in. low: nothing, because these are joined and their zero is not the ground
const flat = { low: [0, 0] }, WEAR = {
  timber: { ...flat, tint: [1.5, 1.4, 1.25] }, gravel: { tint: [1.12, 1.1, 1.08] }, sand: { tint: [0.82, 0.72, 0.64] }, concrete: flat,
  white: { as: 'painted', ...flat, tint: [1.55, 1.5, 1.38], rust: 0.12, dust: 0.25 }, orange: { as: 'painted', ...flat, tint: [1.9, 0.42, 0.08], rust: 0, wear: 0, streak: 0, dust: 0.1, twoSided: true },
  zinc: { as: 'painted', ...flat, tint: [0.78, 0.82, 0.8], metal: 0.4, rust: 0.3 }, yellow: { as: 'painted', ...flat, tint: [1.45, 0.86, 0.16], rust: 0.3 },
  black: { as: 'painted', ...flat, tint: [0.075, 0.075, 0.08], rust: 0, wear: 0.1, dust: 0.45 }, glass: { as: 'painted', ...flat, tint: [0.1, 0.14, 0.15], rust: 0, wear: 0, streak: 0.1, dust: 0.1, rough: -0.4 },
  cover: { as: 'painted', ...flat, tint: [0.16, 0.42, 0.62], rust: 0, wear: 0.2, twoSided: true },
};

// ---- shapes the Mesher has no word for ----
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// a bar from a to b, w wide and h high
function bar(m, name, a, b, w, h, o = {}) {
  const d = unit(sub(b, a)), s = Math.abs(d[1]) > 0.999 ? [1, 0, 0] : unit(cross(d, [0, 1, 0])), u = cross(s, d), at = (p, i, j) => p.map((v, k) => v + s[k] * i * w / 2 + u[k] * j * h / 2), ring = (p) => [at(p, -1, -1), at(p, 1, -1), at(p, 1, 1), at(p, -1, 1)], A = ring(a), B = ring(b);
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; m.quad(name, A[j], A[k], B[k], B[j], o); } if (o.open) return; m.quad(name, A[0], A[1], A[2], A[3], o); m.quad(name, B[3], B[2], B[1], B[0], o); }
// a round thing from a to b: a pipe, a tank, a tyre
function round(m, name, a, b, r, n = 12, { ends = true, r2 = r } = {}) {
  const d = unit(sub(b, a)), e1 = unit(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), e2 = cross(d, e1), out = (i) => { const t = (i % n) / n * 2 * Math.PI; return e1.map((v, k) => v * Math.cos(t) + e2[k] * Math.sin(t)); }, on = (p, q, i) => out(i).map((v, k) => p[k] + v * q), l = Math.hypot(...sub(b, a));
  m.sheet(name, n, 1, (i, j) => ({ p: on(j ? b : a, j ? r2 : r, i), n: out(i), u: i / n * 2 * Math.PI * r, v: j * l }));
  if (ends) for (let i = 0; i < n; i++) { const A0 = on(a, r, i), A1 = on(a, r, i + 1), B0 = on(b, r2, i), B1 = on(b, r2, i + 1); m.quad(name, a, A1, A0, A0); m.quad(name, b, B0, B1, B1); } }
// a rough stone: a ball of eighty faces, pressed flat and knocked about
function stone(THREE, m, name, [x, y, z], [w, h, d], turn, rnd) {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, knock = new Map(), c = Math.cos(turn), s = Math.sin(turn);
  const at = (i) => { const q = [p.getX(i), p.getY(i), p.getZ(i)], k = q.map((v) => v.toFixed(3)).join(); if (!knock.has(k)) knock.set(k, 0.86 + 0.24 * rnd()); const f = knock.get(k), X = q[0] * f * w / 2, Z = q[2] * f * d / 2; return [x + X * c + Z * s, y + q[1] * f * h / 2, z - X * s + Z * c]; };
  for (let i = 0; i < p.count; i += 3) { const a = at(i), b = at(i + 1), e = at(i + 2); m.quad(name, a, b, e, e, { r: a[1] < y ? 0.55 : 1, g: 0.1 }); } g.dispose(); }
// numbers as a painter's strokes, in a cell 1 wide and 1.5 high
const STROKES = { 0: [[0.5, 0.03], [0.12, 0.35], [0.12, 1.15], [0.5, 1.47], [0.88, 1.15], [0.88, 0.35], [0.5, 0.03]], 1: [[0.2, 1.15], [0.55, 1.5], [0.55, 0]], 2: [[0.05, 1.2], [0.25, 1.48], [0.75, 1.48], [0.95, 1.2], [0.9, 0.9], [0.05, 0.05], [0.97, 0.05]], 3: [[0.08, 1.45], [0.9, 1.45], [0.45, 0.88], [0.85, 0.72], [0.95, 0.4], [0.75, 0.07], [0.3, 0.03], [0.05, 0.25]],
  4: [[0.7, 0], [0.7, 1.5], [0.05, 0.45], [0.98, 0.45]], 5: [[0.9, 1.46], [0.2, 1.46], [0.12, 0.82], [0.6, 0.92], [0.93, 0.65], [0.9, 0.28], [0.6, 0.04], [0.08, 0.12]], 6: [[0.8, 1.46], [0.35, 1.1], [0.08, 0.6], [0.15, 0.18], [0.5, 0.03], [0.88, 0.2], [0.9, 0.6], [0.55, 0.82], [0.15, 0.65]], 7: [[0.05, 1.46], [0.95, 1.46], [0.4, 0]],
  8: [[0.5, 0.82], [0.15, 1.1], [0.3, 1.45], [0.7, 1.45], [0.85, 1.1], [0.5, 0.82], [0.08, 0.42], [0.3, 0.04], [0.7, 0.04], [0.92, 0.42], [0.5, 0.82]], 9: [[0.2, 0.04], [0.65, 0.4], [0.92, 0.9], [0.85, 1.32], [0.5, 1.47], [0.12, 1.3], [0.1, 0.9], [0.45, 0.68], [0.85, 0.85]] };
// a number on a face that looks along +z, its middle at [x, y, z], h high
function number(m, name, text, [x, y, z], h) {
  const k = h / 1.5, wide = 1.3 * k, chars = [...String(text)], pen = 0.13 * k; chars.forEach((c, i) => { const ox = x + (i - chars.length / 2) * wide + 0.15 * k, P = STROKES[c].map(([a, b]) => [ox + a * k, y - h / 2 + b * k]);
    for (let j = 1; j < P.length; j++) { const [a, b] = P[j - 1], [e, f] = P[j], l = Math.hypot(e - a, f - b), dx = (e - a) / l * pen, dy = (f - b) / l * pen, x0 = a - dx * 0.6, y0 = b - dy * 0.6, x1 = e + dx * 0.6, y1 = f + dy * 0.6; m.quad(name, [x0 + dy, y0 - dx, z], [x1 + dy, y1 - dx, z], [x1 - dy, y1 + dx, z], [x0 - dy, y0 + dx, z], { g: 0 }); } }); }

// ---- the things that stand alone, each about its own middle, +z its front ----
// a road grader: a long arched frame, the blade slung under it, four tyres behind and two in front, the engine at the back and the cab before it
function grader() {
  const m = new Mesher(), Y = 'yellow', wheel = (x, z) => { const s = Math.sign(x), r = 0.63; round(m, 'black', [x - s * 0.19, r, z], [x + s * 0.13, r, z], r, 18); round(m, 'black', [x + s * 0.13, r, z], [x + s * 0.19, r, z], r, 18, { r2: r * 0.9 }); round(m, Y, [x + s * 0.17, r, z], [x + s * 0.21, r, z], 0.33, 12); round(m, 'zinc', [x + s * 0.2, r, z], [x + s * 0.27, r, z], 0.12, 8); };
  for (const x of [-1.02, 1.02]) { for (const z of [-3.05, -1.55, 3.35]) wheel(x, z); m.box(Y, [x * 0.76, 0.68, -2.3], [0.2, 0.42, 2.1]); }
  m.box('black', [0, 0.68, -2.3], [1.5, 0.26, 0.3]); m.box(Y, [0, 0.95, -2.45], [0.95, 0.3, 2.9]);
  m.box(Y, [0, 1.52, -2.75], [1.02, 0.86, 2.2]); m.box('black', [0, 1.5, -3.87], [0.84, 0.66, 0.05]); for (const x of [-0.52, 0.52]) for (let i = 0; i < 4; i++) m.box('black', [x, 1.55, -3.4 + i * 0.32], [0.03, 0.44, 0.2]);
  round(m, 'zinc', [0.3, 1.95, -2.5], [0.3, 2.65, -2.5], 0.055, 8); m.box(Y, [0, 1.0, -4.0], [1.5, 0.22, 0.2]);
  // the cab: a skirt, dark glass set back between its posts, a roof that stands out all round
  m.box(Y, [0, 1.5, -0.95], [1.36, 0.8, 1.35]); m.box('glass', [0, 2.38, -0.95], [1.28, 0.98, 1.27]); for (const x of [-0.65, 0.65]) for (const z of [-1.59, -0.31]) m.box(Y, [x, 2.38, z], [0.08, 0.98, 0.08]); m.box(Y, [0, 2.93, -0.92], [1.56, 0.12, 1.62]); round(m, 'orange', [0.45, 2.99, -1.3], [0.45, 3.13, -1.3], 0.07, 8);
  for (const x of [-0.78, 0.78]) { bar(m, 'zinc', [x, 0.55, -0.62], [x, 1.2, -0.62], 0.04, 0.04); bar(m, 'zinc', [x, 0.55, -0.92], [x, 1.2, -0.92], 0.04, 0.04); for (const y of [0.58, 0.88]) m.box('zinc', [x, y, -0.77], [0.16, 0.04, 0.32]); }
  // the frame, high over the blade and down to the front axle
  const arch = [[-0.35, 1.45], [0.35, 1.86], [1.0, 2.06], [1.9, 2.04], [2.7, 1.78], [3.3, 1.36], [3.72, 1.2]]; for (let i = 1; i < arch.length; i++) bar(m, Y, [0, arch[i - 1][1], arch[i - 1][0] - 0.03], [0, arch[i][1], arch[i][0] + 0.03], 0.3, 0.36);
  m.box(Y, [0, 0.98, 3.35], [0.34, 0.5, 0.4]); m.box('black', [0, 0.7, 3.35], [1.75, 0.2, 0.22]); m.box(Y, [0, 1.16, 3.9], [0.9, 0.34, 0.16]);
  for (const x of [-0.4, 0.4]) { m.box('white', [x, 1.5, 3.82], [0.2, 0.16, 0.12]); bar(m, 'zinc', [x, 1.45, 3.8], [x, 1.25, 3.85], 0.05, 0.05); }
  // under it: the drawbar, the turning ring and the blade, aslant and curved
  for (const x of [-1, 1]) { bar(m, Y, [0.1 * x, 0.92, 3.2], [0.56 * x, 0.96, 1.15], 0.12, 0.14); round(m, 'zinc', [0.2 * x, 1.95, 1.25], [0.62 * x, 1.0, 1.05], 0.05, 8); round(m, Y, [0.2 * x, 2.2, 1.25], [0.36 * x, 1.6, 1.18], 0.085, 8); }
  round(m, 'black', [0, 0.86, 0.95], [0, 0.98, 0.95], 0.72, 20); const t = 0.42, c = Math.cos(t), s = Math.sin(t), B = (x, y, z) => [x * c + z * s, y, 0.95 - x * s + z * c], prof = [[0.2, 0.09], [0.08, 0.24], [0.03, 0.42], [0.08, 0.6], [0.2, 0.74]], HALF = 1.78;
  for (const [o, flip] of [[0, false], [-0.045, true]]) m.sheet('zinc', 1, prof.length - 1, (i, j) => ({ p: B((i ? 1 : -1) * HALF, prof[j][1], prof[j][0] + o) }), flip);
  for (const e of [-1, 1]) for (let j = 1; j < prof.length; j++) { const q = [B(e * HALF, prof[j - 1][1], prof[j - 1][0]), B(e * HALF, prof[j - 1][1], prof[j - 1][0] - 0.045), B(e * HALF, prof[j][1], prof[j][0] - 0.045), B(e * HALF, prof[j][1], prof[j][0])]; if (e < 0) q.reverse(); m.quad('zinc', ...q); }
  for (const x of [-0.5, 0.5]) bar(m, 'black', B(x, 0.88, -0.12), B(x, 0.35, -0.04), 0.12, 0.1); return m; }
// a water tank on one axle, its drawbar on a jack
function trailer() {
  const m = new Mesher(), y = 1.42, r = 0.72; round(m, 'white', [0, y, -1.65], [0, y, 1.45], r, 22, { ends: false }); round(m, 'white', [0, y, 1.45], [0, y, 1.62], r, 22, { r2: r * 0.78 }); round(m, 'white', [0, y, -1.82], [0, y, -1.65], r * 0.78, 22, { r2: r });
  for (const z of [-1.0, 0.8]) round(m, 'zinc', [0, y, z - 0.04], [0, y, z + 0.04], r + 0.018, 22); round(m, 'zinc', [0, y + r - 0.04, -0.1], [0, y + r + 0.13, -0.1], 0.23, 12); round(m, 'zinc', [0.22, 0.82, -1.95], [0.22, 0.82, -1.6], 0.06, 8); m.box('orange', [0, 0.78, -2.02], [1.3, 0.1, 0.03]);
  for (const x of [-0.42, 0.42]) { bar(m, 'zinc', [x, 0.66, -2.0], [x, 0.66, 1.6], 0.09, 0.14); bar(m, 'zinc', [x, 0.66, 1.55], [0, 0.6, 2.85], 0.09, 0.12); for (const z of [-1.2, 1.0]) m.box('zinc', [x, 0.78, z], [0.2, 0.2, 0.14]); }
  m.box('zinc', [0, 0.48, -0.25], [1.6, 0.1, 0.1]); for (const s of [-1, 1]) { round(m, 'black', [s * 0.72, 0.42, -0.25], [s * 0.96, 0.42, -0.25], 0.42, 16); round(m, 'white', [s * 0.94, 0.42, -0.25], [s * 0.98, 0.42, -0.25], 0.22, 10); for (const [z0, y0, z1, y1] of [[-0.8, 0.72, -0.5, 0.96], [-0.5, 0.96, 0, 0.96], [0, 0.96, 0.3, 0.72]]) bar(m, 'zinc', [s * 0.86, y0, z0], [s * 0.86, y1, z1], 0.3, 0.03); }
  round(m, 'zinc', [0, -0.1, 2.5], [0, 0.74, 2.5], 0.04, 8); m.box('zinc', [0, 0.03, 2.5], [0.24, 0.05, 0.24]); round(m, 'zinc', [0, 0.6, 2.8], [0, 0.6, 2.98], 0.07, 8); return m; }
// a row of mail boxes on one plank, one for each lot
function mailBoxes(n) {
  const m = new Mesher(), half = n * 0.14 + 0.1; for (const x of [-half + 0.25, half - 0.25]) m.box('timber', [x, 0.35, 0], [0.11, 1.3, 0.11]); m.box('timber', [0, 1.025, 0], [2 * half, 0.05, 0.3]);
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.28, w = 0.095, up = [[-w, 0], [-w, 0.13], [-0.067, 0.197], [0, 0.225], [0.067, 0.197], [w, 0.13], [w, 0]], z0 = -0.24, z1 = 0.24, P = ([a, b], z) => [x + a, 1.05 + b, z], name = i === 2 || i === 5 ? 'white' : 'zinc';
    for (let k = 1; k < up.length; k++) m.quad(name, P(up[k - 1], z0), P(up[k - 1], z1), P(up[k], z1), P(up[k], z0), { g: 0.1 }); for (let k = 1; k + 1 < up.length; k++) { m.quad(name, P(up[0], z1), P(up[k + 1], z1), P(up[k], z1), P(up[k], z1)); m.quad(name, P(up[0], z0), P(up[k], z0), P(up[k + 1], z0), P(up[k + 1], z0)); }
    number(m, 'black', i + 1, [x, 1.15, z1 + 0.006], 0.085); m.box('orange', [x + w + 0.008, i % 3 ? 1.14 : 1.24, 0.05], i % 3 ? [0.012, 0.035, 0.16] : [0.012, 0.16, 0.035]); }
  return m; }
// a pallet of blocks, two of the top course gone
function blocks(rnd) {
  const m = new Mesher(); for (const x of [-0.55, 0, 0.55]) m.box('timber', [x, 0.02, 0], [0.1, 0.18, 1.04]); for (let i = 0; i < 6; i++) m.box('timber', [0, 0.125, -0.46 + i * 0.184], [1.24, 0.024, 0.13]);
  for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) for (let z = 0; z < 5; z++) { if (y === 4 && (z > 2 || (z === 2 && x))) continue; m.box('concrete', [(x - 1) * 0.4 + (rnd() - 0.5) * 0.012, 0.237 + y * 0.2, (z - 2) * 0.2 + (rnd() - 0.5) * 0.01], [0.388, 0.194, 0.192], { skip: 'b', r: 0.86 + 0.14 * rnd() }); } return m; }
// planks on bearers under a sheet that hangs down both sides and leaves the ends to be seen
function planks(rnd) {
  const m = new Mesher(); for (const z of [-1.5, 0, 1.5]) m.box('timber', [0, 0, z], [1.3, 0.24, 0.12]);
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) m.box('timber', [(x - 2.5) * 0.2, 0.17 + y * 0.1, (rnd() - 0.5) * 0.14], [0.185, 0.082, 4.3 + rnd() * 0.12], { r: 0.8 + rnd() * 0.2 });
  const over = [[-0.74, 0.2], [-0.69, 0.48], [-0.65, 0.71], [-0.56, 0.765], [-0.2, 0.755], [0.2, 0.76], [0.56, 0.765], [0.65, 0.71], [0.7, 0.45], [0.78, 0.17]];
  m.sheet('cover', 14, over.length - 1, (i, j) => { const z = (i / 14 - 0.5) * 3.3, [x, y] = over[j], hang = j < 2 || j > 7 ? 1 : 0; return { p: [x + hang * 0.05 * Math.sin(i * 1.9 + j) * Math.sign(x), y + 0.012 * Math.sin(i * 1.3 + j * 2) + hang * 0.045 * Math.sin(i * 0.9 + (x > 0 ? 2 : 0)), z + 0.03 * Math.sin(j * 1.4)] }; });
  for (const z of [-0.95, 1.0]) m.box('timber', [0.03, 0.81, z], [1.5, 0.05, 0.13], { yaw: 0.05 * z }); return m; }

export async function buildLots({ ctx, kit, origin, rest = async () => {} }) {
  const { THREE } = kit, [ox, oz] = origin, floor = (x, z) => ctx.land.floorAt(x, z), group = new THREE.Group(), all = new Mesher(), pieces = [], footprints = [], shapes = [], rnd = rng(4051); group.name = 'hidden-lots';
  const foot = (x, z, r) => footprints.push({ x: x - ox, z: z - oz, r });
  // from here to `end` everything is written in the world's metres and moved to origin when it is put in a mesh. A piece knows which points are its own
  const DIG = 'dig', YARD = 'yard', OWN = new Set(['timber', 'black', 'zinc']); let site = null;   // the two places with a shadow; what the yard has a mesh of its own for, so that it takes the shadow too
  const piece = (what, f, where = null) => { site = where; const was = new Map([...all.sets].map(([k, s]) => [k, s.p.length / 3])), r = f(all); for (const [set, s] of all.sets) { const from = was.get(set) || 0, to = s.p.length / 3; if (to > from) pieces.push({ what, set, from, to, site }); } site = null; return r; };
  const P = (x, y, z) => [x - ox, y, z - oz];

  // ---- the roads, as something to keep off ----
  const own = new Set(HIDDEN.map((r) => r.name)), lines = [...HIDDEN, ...ROADS.filter((r) => !own.has(r.name))], bx = HIDDEN.flatMap((r) => r.p.map((q) => q[0])), bz = HIDDEN.flatMap((r) => r.p.map((q) => q[1])), box = [Math.min(...bx) - 80, Math.max(...bx) + 80, Math.min(...bz) - 80, Math.max(...bz) + 80], CELL = 16, cells = new Map(), key = (i, j) => i * 8192 + j;   // a stretch of road is kept in every square it comes within CELL metres of
  for (const r of lines) { const half = r.w / 2 + (r.gravel || 0); for (let i = 1; i < r.p.length; i++) { const [a, b] = [r.p[i - 1], r.p[i]]; if (Math.max(a[0], b[0]) < box[0] || Math.min(a[0], b[0]) > box[1] || Math.max(a[1], b[1]) < box[2] || Math.min(a[1], b[1]) > box[3]) continue; const seg = [a[0], a[1], b[0] - a[0], b[1] - a[1], (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1e-9, half, r], o = half + CELL, [i0, i1, j0, j1] = [Math.min(a[0], b[0]) - o, Math.max(a[0], b[0]) + o, Math.min(a[1], b[1]) - o, Math.max(a[1], b[1]) + o].map((v) => Math.floor(v / CELL));
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j), l = cells.get(k); if (l) l.push(seg); else cells.set(k, [seg]); } } await rest(); }
  const edge = (x, z, but = null) => { let best = Infinity; for (const [a, b, dx, dz, l, half, r] of cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || []) { if (r === but) continue; const t = clamp(((x - a) * dx + (z - b) * dz) / l, 0, 1), d = Math.hypot(a + dx * t - x, b + dz * t - z) - half; if (d < best) best = d; } return best; };   // m from the nearest edge, its loose stones counted as road; true up to CELL, and beyond that only sure to be more
  await rest(); const meet = []; for (const r of HIDDEN) for (const q of [r.p[0], r.p[r.p.length - 1]]) if (edge(q[0], q[1], r) < 1) meet.push(q);
  const corner = (x, z) => Math.min(Infinity, ...meet.map((q) => Math.hypot(q[0] - x, q[1] - z))), clear = (x, z, room = CLEAR) => corner(x, z) >= CORNER && edge(x, z) >= room;
  const runOf = (r) => { let s = 0; const at = [0]; for (let i = 1; i < r.p.length; i++) at.push(s += Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1])); return at; }, runs = new Map(HIDDEN.map((r) => [r, runOf(r)])), longOf = (r) => runs.get(r)[r.p.length - 1];
  // the place s metres along a road and o metres to its side, and the way it runs there
  const by = (r, s, o = 0) => { const at = runs.get(r); let i = 1; while (i < at.length - 1 && at[i] < s) i++; const a = r.p[i - 1], b = r.p[i], l = at[i] - at[i - 1] || 1, t = (s - at[i - 1]) / l, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; return { x: a[0] + (b[0] - a[0]) * t - dz * o, z: a[1] + (b[1] - a[1]) * t + dx * o, dx, dz }; };
  // a lot's own directions: u toward its loop, v along its front. `fore`: its drive counted in
  const lots = LOTS.map((q) => { const c = Math.cos(q.heading * D2R), s = Math.sin(q.heading * D2R); return { ...q, c, s, yaw: Math.PI / 2 - q.heading * D2R, at: (u, v) => [q.x + c * u - s * v, q.z + s * u + c * v] }; });
  const offLots = (x, z, room = 2) => lots.every((q) => { const dx = x - q.x, dz = z - q.z, u = dx * q.c + dz * q.s, v = Math.abs(dz * q.c - dx * q.s); return u < -q.d / 2 - room || u > q.d / 2 + 6 + room || v > q.w / 2 + room; });
  const taken = [], free = (x, z, r) => taken.every((q) => Math.hypot(q.x - x, q.z - z) > q.r + r);
  // the best place beside a road for a thing w wide and d long that lies along it: level, near `want`, clear of all. null if there is none
  const seek = async (r, { want, from, to, w, d, off, room }) => { let best = null;
    for (let s = from; s <= Math.min(to, longOf(r) - 2); s += 2) { await rest(); for (const side of [-1, 1]) for (const o of off) { const q = by(r, s, side * (r.w / 2 + o + w / 2)), pts = [[0, 0]]; for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) for (const b of [-0.5, 0.5]) pts.push([a * d, b * w]);
      const on = pts.map(([a, b]) => [q.x + q.dx * a - q.dz * b, q.z + q.dz * a + q.dx * b]); if (!free(q.x, q.z, d / 2) || !on.every(([x, z]) => offLots(x, z) && clear(x, z, room))) continue;
      const ys = on.map(([x, z]) => floor(x, z)), cost = 4 * (Math.max(...ys) - Math.min(...ys)) + Math.abs(s - want) * 0.05 + o * 0.05; if (!best || cost < best.cost) best = { ...q, s, side, cost }; } } return best; };
  // a thing made about its own middle, stood on the ground at a place, leaning as the ground does under its four corners. front: the way its +z looks
  const stand = (src, x, z, [fx, fz], { w = 0, d = 0, sink = 0 } = {}) => { const h = (a, b) => floor(x + fx * a + fz * b, z + fz * a - fx * b), up = w && d ? [h(d / 2, 0) - h(-d / 2, 0), h(0, w / 2) - h(0, -w / 2)] : [0, 0], Z = new THREE.Vector3(fx, up[0] / (d || 1), fz).normalize(), X = new THREE.Vector3(fz, up[1] / (w || 1), -fx), Y = new THREE.Vector3().crossVectors(Z, X).normalize(); X.crossVectors(Y, Z);
    const y = w && d ? (h(d / 2, w / 2) + h(d / 2, -w / 2) + h(-d / 2, w / 2) + h(-d / 2, -w / 2)) / 4 : floor(x, z), T = (p, o) => [X.x * p[0] + Y.x * p[1] + Z.x * p[2] + (o ? x - ox : 0), X.y * p[0] + Y.y * p[1] + Z.y * p[2] + (o ? y - sink : 0), X.z * p[0] + Y.z * p[1] + Z.z * p[2] + (o ? z - oz : 0)];
    for (const [name, s] of src.sets) { const to = all.set(site === YARD && OWN.has(name) ? `${name} ${YARD}` : name), o = to.p.length / 3; for (let i = 0; i < s.p.length; i += 3) { to.p.push(...T(s.p.slice(i, i + 3), true)); to.n.push(...T(s.n.slice(i, i + 3), false)); } for (const k of ['u', 'c']) for (const v of s[k]) to[k].push(v); for (const i of s.ix) to.ix.push(i + o); } };
  const post = (m, x, z, h, w, name = 'timber', yaw = 0) => m.box(name, P(x, floor(x, z) + (h - SINK) / 2, z), [w, h + SINK, w], { yaw, skip: 'b' });
  // string from one place to another at y0 and y1 over the ground: it sags, and where the ground comes up it lies clear of it
  const string = (m, a, b, y0, y1, sag = 0.14, n = 8, thick = 0.014) => { const A = floor(...a) + y0, B = floor(...b) + y1; let was = null; for (let i = 0; i <= n; i++) { const t = i / n, x = mix(a[0], b[0], t), z = mix(a[1], b[1], t), q = P(x, Math.max(mix(A, B, t) - sag * 4 * t * (1 - t), floor(x, z) + 0.1), z); if (was) bar(m, 'white', was, q, thick, thick, { open: true, g: 0 }); was = q; } };

  // ---- the dark round a foot: a round one for what stands alone, a strip for what runs along; feet: the same for the two shadows' own sheets ----
  const dark = { p: [], a: [], ix: [] }, feet = { [DIG]: [], [YARD]: [] }, LIFT = 0.03, DEEP = 0.45, wide = (w, h) => w / 2 + Math.min(0.8, h * 0.25);
  const dot = (x, z, a) => { dark.p.push(...P(x, floor(x, z) + LIFT, z)); dark.a.push(a); return dark.a.length - 1; }, where = (i) => [dark.p[3 * i] + ox, dark.p[3 * i + 2] + oz, dark.a[i]];
  // one face of a patch, none on a road. Where the ground folds under it, it is cut along the folds: the land's points stand 1.25 m apart at the closest, its squares split from corner to corner
  const FOLD = 1.25, folds = [(q) => q[0] / FOLD, (q) => q[1] / FOLD, (q) => (q[0] + q[1]) / FOLD], tri = (...t) => { const c = t.map(where); if (!c.every(([x, z]) => edge(x, z) > 0.1)) return; let parts = [c];
    for (const f of folds) { const next = []; for (const poly of parts) { const v = poly.map(f), lo = Math.floor(Math.min(...v) + 1e-6), hi = Math.ceil(Math.max(...v) - 1e-6); for (let n = lo; n < hi; n++) { let q = poly; for (const [line, way] of [[n, 1], [n + 1, -1]]) { const out = []; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], da = (f(a) - line) * way, db = (f(b) - line) * way; if (da >= 0) out.push(a); if (da * db < 0) out.push(a.map((u, k) => mix(u, b[k], da / (da - db)))); } q = out; } if (q.length > 2) next.push(q); } } parts = next; }
    // left whole where no fold lifts or drops it by 8 mm: every corner a cut made is told against the plain face
    const [A, B, C] = c, D = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]), [ya, yb, yc] = c.map((q) => floor(q[0], q[1])), off = ([x, z]) => { const u = ((x - A[0]) * (C[1] - A[1]) - (z - A[1]) * (C[0] - A[0])) / D, v = ((B[0] - A[0]) * (z - A[1]) - (B[1] - A[1]) * (x - A[0])) / D; return Math.abs(floor(x, z) - ya - u * (yb - ya) - v * (yc - ya)); };
    if (parts.every((q) => q.every((v) => off(v) < 0.008))) { dark.ix.push(...t); return; }
    for (const q of parts) { const ids = q.map((v) => dot(...v)); for (let i = 1; i + 1 < ids.length; i++) { const [a, b, e] = [q[0], q[i], q[i + 1]]; if (Math.abs((b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0])) > 1e-5) dark.ix.push(ids[0], ids[i], ids[i + 1]); } } };
  const patch = (x, z, w, h) => { const R = wide(w, h), N = 8, near = Math.max(w / 2, R * 0.4), mid = dot(x, z, DEEP), ring = (q, a) => Array.from({ length: N }, (_, i) => dot(x + q * Math.cos(i / N * 2 * Math.PI), z + q * Math.sin(i / N * 2 * Math.PI), a)), A = ring(near, w / 2 < near ? DEEP * 0.6 : DEEP * 0.85), B = ring(R, 0); for (let i = 0; i < N; i++) { const j = (i + 1) % N; tri(mid, A[j], A[i]); tri(A[i], A[j], B[i]); tri(A[j], B[j], B[i]); } };
  const strip = (line, w, h) => { const R = wide(w, h), pts = []; for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.3)); for (let k = i > 1 ? 1 : 0; k <= n; k++) pts.push([mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)]); }
    const past = (a, b) => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]); return [a[0] + (a[0] - b[0]) / l * R, a[1] + (a[1] - b[1]) / l * R]; }, all = [past(pts[0], pts[1]), ...pts, past(pts[pts.length - 1], pts[pts.length - 2])]; let was = null;
    all.forEach(([x, z], i) => { const a = all[Math.max(0, i - 1)], b = all[Math.min(all.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, end = i === 0 || i === all.length - 1, row = [-1, -0.35, 0.35, 1].map((v, k) => dot(x + nx * R * v, z + nz * R * v, end || k === 0 || k === 3 ? 0 : DEEP * 0.85)); if (was) for (let k = 0; k < 3; k++) { tri(was[k], was[k + 1], row[k]); tri(was[k + 1], row[k + 1], row[k]); } was = row; }); };

  // ---- the lots ----
  const stakes = [], digs = lots.length - 3, stores = lots.length - 2;   // the third loop's last lot, the fourth's first
  // a corner that a junction or a road comes too near to is staked a step further in
  for (const [i, q] of lots.entries()) { await rest(); const hw = q.w / 2, hd = q.d / 2, C = [[hd, -hw], [hd, hw], [-hd, hw], [-hd, -hw]].map(([u, v]) => { let k = 1; while (k > 0.7 && !clear(...q.at(u * k, v * k))) k -= 0.01; return q.at(u * k, v * k); }); foot(q.x, q.z, Math.hypot(hw, hd) + 1);
    for (const [x, z] of C) stakes.push({ x, z, yaw: q.yaw + (rnd() - 0.5) * 0.5 }); const lies = i === digs ? DIG : null; for (const c of C) patch(...c, 0.06, 0.94);
    piece(`lot ${q.n}: string`, (m) => { for (let k = 0; k < 4; k++) string(m, C[k], C[(k + 1) % 4], 0.78, 0.78, 0.16 + rnd() * 0.12, 10); }, lies);
    // its number, right of the drive as one comes up it
    { const s = new Mesher(); s.box('white', [0, 0.45, 0], [0.07, 1.5, 0.025]); s.box('white', [0, 1.08, 0.024], [0.4, 0.34, 0.02]); number(s, 'black', q.n, [0, 1.08, 0.04], 0.25); s.box('orange', [0, 1.29, 0.0], [0.09, 0.05, 0.04]); const [x, z] = q.at(hd, -DRIVE / 2 - 0.9); piece(`lot ${q.n}: lath`, () => stand(s, x, z, [q.c, q.s]), lies); patch(x, z, 0.08, 1.3); }
    // the box its wires and water will come to, a step inside the corner
    { const s = new Mesher(); s.box('concrete', [0, -0.08, 0], [0.62, 0.44, 0.44]); s.box('zinc', [0, 0.6, 0], [0.48, 0.92, 0.3]); s.box('zinc', [0, 1.075, 0.015], [0.56, 0.05, 0.38]); s.box('zinc', [0, 0.6, 0.158], [0.4, 0.78, 0.018], { g: 0.5 }); s.box('black', [0.15, 0.62, 0.172], [0.03, 0.12, 0.02]); s.box('orange', [0, 0.84, 0.17], [0.12, 0.1, 0.006]); const [x, z] = q.at(hd - 0.9, hw - 0.9); piece(`lot ${q.n}: pillar`, () => stand(s, x, z, [q.c, q.s]), lies); patch(x, z, 0.6, 1.1); }
    // the drive: from the loop's edge, wherever that is across its width, to a step inside the lot; raked, higher in the middle, its rims let into the ground
    const COLS = 10, far = Array.from({ length: COLS + 1 }, (_, k) => { const v = (k / COLS - 0.5) * DRIVE; let u = hd; while (u < hd + 14 && edge(...q.at(u, v)) > 0.06) u += 0.05; return u; }); await rest();
    piece(`lot ${q.n}: drive`, (m) => m.sheet('gravel', COLS, 10, (k, j) => { const v = (k / COLS - 0.5) * DRIVE, u = mix(hd - 1.6, far[k], j / 10), [x, z] = q.at(u, v), rim = k === 0 || k === COLS || j === 0; return { p: P(x, floor(x, z) + (rim ? -0.03 : 0.05 + 0.03 * Math.cos(v / DRIVE * Math.PI) + (k % 2 ? 0.012 : 0) - (j === 10 ? 0.03 : 0)), z), r: rim ? 0.8 : 1 }; }));
    await rest();
    if (i === digs) { // a footing marked out and dug: strings on boards outside its corners, the trench with what came out of it along both sides, and a heap
      const a = 4.6, b = 5.6, mid = -2, K = [[mid + a, -b], [mid + a, b], [mid - a, b], [mid - a, -b]];
      piece(`lot ${q.n}: trench`, (m) => { for (let k = 0; k < 4; k++) { const [A, B] = [K[k], K[(k + 1) % 4]], path = Array.from({ length: 13 }, (_, j) => { const [x, z] = q.at(mix(A[0], B[0], j / 12), mix(A[1], B[1], j / 12)); return P(x, floor(x, z), z); });
        m.sweep('sand', path, [[-0.95, -0.05], [-0.62, 0.2], [-0.36, 0.24], [-0.25, 0.03], [0.25, 0.03], [0.36, 0.22], [0.66, 0.17], [0.95, -0.05]], { r: [1, 1, 0.35, 0.16, 0.35, 1, 1], g: 0 }); } }, DIG);
      piece(`lot ${q.n}: boards`, (m) => { for (const [u, v] of K) { const su = Math.sign(u - mid), sv = Math.sign(v), top = (p) => { const [x, z] = q.at(...p); return P(x, floor(x, z) + 0.62, z); }; for (const [p, r] of [[[u + su * 1.9, v - sv * 0.5], [u + su * 1.9, v + sv * 0.5]], [[u - su * 0.5, v + sv * 1.9], [u + su * 0.5, v + sv * 1.9]]]) { for (const e of [p, r]) post(m, ...q.at(...e), 0.72, 0.06, 'timber', q.yaw); bar(m, 'timber', top(p), top(r), 0.03, 0.13); } }
        for (const e of [-1, 1]) { string(m, q.at(mid + e * a, -b - 1.9), q.at(mid + e * a, b + 1.9), 0.7, 0.7, 0.05); string(m, q.at(mid - a - 1.9, e * b), q.at(mid + a + 1.9, e * b), 0.7, 0.7, 0.05); } }, DIG);
      piece(`lot ${q.n}: heap`, (m) => { const lump = Array.from({ length: 21 }, () => 0.86 + 0.26 * rnd()); lump[20] = lump[0]; m.sheet('sand', 20, 6, (k, j) => { const f = 1 - 0.985 * j / 6, t = k / 20 * 2 * Math.PI, R = 1.75 * f * mix(1, lump[k], f), [x, z] = q.at(hd - 5 + R * Math.cos(t) * 0.85, hw - 4.2 + R * Math.sin(t)); return { p: P(x, floor(x, z) - 0.08 + 1.1 * Math.pow(1 - f, 0.85) * (1 - 0.15 * (1 - f)), z), r: 0.75 + 0.25 * (1 - f) }; }, true); }, DIG); { const [x, z] = q.at(hd - 5, hw - 4.2); feet[DIG].push({ x, z, r: 1.45 }); }
      foot(...q.at(hd - 5, hw - 4.2), 2.2); }
    if (i === stores) { const p = q.at(hd - 5.5, hw - 5), t = q.at(hd - 6, -hw + 4.5), f = (a) => [Math.cos(q.heading * D2R + a), Math.sin(q.heading * D2R + a)]; piece(`lot ${q.n}: blocks`, () => stand(blocks(rnd), ...p, f(0.15), { w: 1, d: 1, sink: 0.02 }), YARD); piece(`lot ${q.n}: timber`, () => stand(planks(rnd), ...t, f(1.35), { w: 1.2, d: 4, sink: 0.02 }), YARD); for (const [[x, z], a, w, d] of [[p, 0.15, 1.2, 1], [t, 1.35, 1.3, 4.2]]) feet[YARD].push({ x, z, w, d, yaw: Math.atan2(...f(a)) }); foot(...p, 1.4); foot(...t, 2.8); } }

  // ---- the mouth: two wing fences, and a gate that has stood open for years ----
  const IN = HIDDEN[0], reach = IN.w / 2 + (IN.gravel || 0) + 2.3, MOUTH = 45; await rest();
  for (const side of [-1, 1]) { const g = by(IN, MOUTH, side * reach), nx = -g.dz * side, nz = g.dx * side, a = 0.3, wx = nx * Math.cos(a) - g.dx * Math.sin(a), wz = nz * Math.cos(a) - g.dz * Math.sin(a), line = [[g.x, g.z]];   // the wings lean back toward who comes
    for (let k = 1; k <= 6; k++) { const q = [g.x + wx * k * 2.5, g.z + wz * k * 2.5]; if (!clear(...q, 2) || Math.abs(floor(...q) - floor(...line[k - 1])) > 1.6) break; line.push(q); }
    piece(`mouth: wing ${side < 0 ? 'left' : 'right'}`, (m) => { line.forEach(([x, z], k) => post(m, x, z, k ? 1.35 : 1.7, k ? 0.15 : 0.24, 'timber', rnd() * 0.3)); for (let k = 1; k < line.length; k++) for (const [y, w] of [[0.4, 0.15], [0.78, 0.15], [1.16, 0.17]]) { const [A, B] = [line[k - 1], line[k]], j = () => (rnd() - 0.5) * 0.07; bar(m, 'timber', P(A[0], floor(...A) + y + j(), A[1]), P(B[0], floor(...B) + y + j(), B[1]), 0.05, w); } }); line.forEach(([x, z], k) => { if (k % 2 === 0) foot(x, z, 2.6); }); if (line.length > 1) strip(line, 0.15, 1.35);
    if (side > 0) { const e = { x: g.x + (g.dx + nx * 0.14) * 3.7, z: g.z + (g.dz + nz * 0.14) * 3.7 }, at = (t, y) => { const x = mix(g.x + g.dx * 0.2, e.x, t), z = mix(g.z + g.dz * 0.2, e.z, t); return P(x, mix(floor(g.x, g.z), Math.max(floor(e.x, e.z), floor(g.x, g.z) - 0.1), t) + y - 0.07 * t, z); };
      piece('mouth: gate', (m) => { for (const y of [0.22, 0.5, 0.78, 1.04, 1.28]) round(m, 'zinc', at(0, y), at(1, y), y === 0.22 || y === 1.28 ? 0.03 : 0.02, 8); for (const t of [0, 0.5, 1]) round(m, 'zinc', at(t, 0.2), at(t, 1.3), t === 0.5 ? 0.02 : 0.03, 8); round(m, 'zinc', at(0, 0.24), at(0.98, 1.26), 0.018, 6); for (const y of [0.32, 1.18]) bar(m, 'black', P(g.x, floor(g.x, g.z) + y, g.z), at(0.02, y), 0.05, 0.07); m.box('white', at(0.5, 0.92), [0.05, 0.05, 0.05]); }); foot((g.x + e.x) / 2, (g.z + e.z) / 2, 2.4); strip([[g.x, g.z], [e.x, e.z]], 0.06, 1.3); } }

  // ---- what stands beside the loops ----
  const missing = [], first = HIDDEN.find((r) => r.name === LOTS[0].loop), last = HIDDEN.find((r) => r.name === LOTS[LOTS.length - 1].loop);
  const place = async (what, r, how, src, front) => { const q = await seek(r, how); if (!q) { missing.push(what); return null; } taken.push({ x: q.x, z: q.z, r: how.d / 2 }); const f = front(q); piece(what, () => stand(src, q.x, q.z, f, { w: how.w, d: how.d, sink: how.sink || 0 }), YARD); feet[YARD].push({ x: q.x, z: q.z, w: how.under[0], d: how.under[1], yaw: Math.atan2(...f) }); foot(q.x, q.z, Math.hypot(how.w, how.d) / 2 + 1); return q; };
  const n = lots.length, plank = n * 0.28 + 0.2; { const q = await seek(first, { want: 16, from: 13, to: 60, w: 0.6, d: plank, off: [2, 3], room: 1.6 }); if (q) { taken.push({ x: q.x, z: q.z, r: 2 }); piece('mail boxes', () => stand(mailBoxes(n), q.x, q.z, [q.dz * q.side, -q.dx * q.side])); foot(q.x, q.z, 2.2); strip([-1, 1].map((e) => [q.x + q.dx * e * plank / 2, q.z + q.dz * e * plank / 2]), 0.3, 1.3); } else missing.push('mail boxes'); }
  const G = await place('grader', last, { want: longOf(last) * 0.62, from: 20, to: longOf(last) - 14, w: 3.4, d: 8.6, off: [4, 6, 8], room: 3.5, sink: 0.04, under: [2, 7.4] }, grader(), (q) => [q.dx, q.dz]);
  await place('water trailer', last, { want: G ? G.s - 11 : 60, from: 14, to: longOf(last) - 10, w: 2.2, d: 5.2, off: [4.5, 6, 8], room: 3.5, sink: 0.03, under: [1.6, 1.4] }, trailer(), (q) => { const a = 0.12, c = Math.cos(a), s = Math.sin(a); return [q.dx * c - q.dz * s, q.dz * c + q.dx * s]; });

  // ---- the fork: a low rail before the prow, on the side away from who comes. It stands back as far as the junction asks ----
  const lens = new Mesher(), glint = (what, x, y, z, yaw, deep = 0.024) => { const from = lens.set('lens').p.length / 3; lens.box('lens', P(x, y, z), [0.075, 0.11, deep], { yaw }); pieces.push({ what, set: 'lens', from, to: lens.set('lens').p.length / 3 }); };
  const FORK = HIDDEN[1], end = IN.p[IN.p.length - 1], before = IN.p[IN.p.length - 4]; let at = 0, near = Infinity; for (let s = 0; s < longOf(FORK); s += 1) { const q = by(FORK, s), d = Math.hypot(q.x - end[0], q.z - end[1]); if (d < near) { near = d; at = s; } }
  { const q = by(FORK, at), side = Math.sign(-q.dz * (end[0] - before[0]) + q.dx * (end[1] - before[1])) || 1, line = []; await rest();
    for (let k = -10; k <= 10; k++) { const c = by(FORK, at + k * 2.4, side * (CORNER + 0.3)), h = floor(c.x, c.z), ok = clear(c.x, c.z, 1.6) && h - floor(q.x, q.z) < 2.5; if (ok && (!line.length || Math.abs(h - line[line.length - 1].y) < 1.2)) line.push({ ...c, y: h, k }); else if (line.length && k > 2) break; else line.length = 0; }
    piece('fork: rail', (m) => { line.forEach((c, i) => { post(m, c.x, c.z, 0.82, 0.2, 'timber', -Math.atan2(c.dz, c.dx)); if (i) { const b = line[i - 1]; for (const [y, w] of [[0.68, 0.2], [0.34, 0.16]]) bar(m, 'timber', P(b.x + b.dz * side * 0.12, b.y + y, b.z - b.dx * side * 0.12), P(c.x + c.dz * side * 0.12, c.y + y, c.z - c.dx * side * 0.12), 0.08, w); } }); });
    line.forEach((c, i) => { if (i % 2 === 0) { glint('fork: rail glass', c.x + c.dz * side * 0.175, c.y + 0.69, c.z - c.dx * side * 0.175, -Math.atan2(c.dz, c.dx)); foot(c.x, c.z, 2.6); } }); if (line.length > 1) strip(line.map((c) => [c.x, c.z]), 0.2, 0.82); if (line.length < 4) missing.push('the rail at the fork'); }

  // ---- up the arms: a mark every fifty metres or so, on one side and then the other; every third is a cairn ----
  const pegs = [], cairns = []; for (const r of HIDDEN.filter((q) => / arm$/.test(q.name))) { let side = 1, k = 0; for (let s = 16; s < longOf(r) - 5; s += 48) { await rest();
    const kind = k % 3 === 2 ? 'cairn' : 'stake', o = r.w / 2 + 1.5 + (kind === 'cairn' ? 0.36 : 0.05); let q = null; for (const d of [0, 3, -3, 6, -6]) { const c = by(r, clamp(s + d, 0, longOf(r)), side * o); if (clear(c.x, c.z, 1.45) && Math.abs(floor(c.x, c.z) - floor(...Object.values(by(r, clamp(s + d, 0, longOf(r)))).slice(0, 2))) < 1.5) { q = c; break; } }
    if (q) { const yaw = Math.PI / 2 - Math.atan2(q.dz, q.dx), y = floor(q.x, q.z), name = `${r.name}, ${kind} at ${Math.round(s)} m`; (kind === 'cairn' ? cairns : pegs).push({ x: q.x, z: q.z, yaw: kind === 'cairn' ? rnd() * 6 : yaw, scale: kind === 'cairn' ? 0.92 + rnd() * 0.16 : 1 });
      if (kind === 'cairn') { piece(name, (m) => post(m, q.x, q.z, 1.02, 0.045, 'timber', yaw)); glint(name, q.x, y + 0.95, q.z, yaw, 0.06); } else glint(name, q.x, y + 0.86, q.z, yaw, 0.116);   // through the post, so it shows both ways
      foot(q.x, q.z, 0.9); if (kind === 'cairn') patch(q.x, q.z, 0.74, 0.75); else patch(q.x, q.z, 0.09, 1); } side = -side; k++; } }

  // ---- into meshes: what repeats is one part many times, the rest is joined, one mesh a surface ----
  const wear = { ...WEAR, ...Object.fromEntries([...OWN].map((k) => [`${k} ${YARD}`, { as: k, ...WEAR[k] }])) }, keep = (part) => { shapes.push(part); return part; }, FAR_OFF = 4096;
  // kit.many cuts its copies into squares about zero; told from one far corner they stay in one
  const many = (what, m, places) => { if (!places.length) return; const o = kit.many(keep(m.part(kit, what)), places.map((q) => ({ ...q, x: q.x - ox + FAR_OFF, z: q.z - oz + FAR_OFF, y: floor(q.x, q.z) })), { wear, tile: 1e6 }); o.position.set(-FAR_OFF, 0, -FAR_OFF); group.add(o); };
  { const m = new Mesher(); m.box('timber', [0, 0.32, 0], [0.055, 1.24, 0.055], { foot: 0.5 }); m.box('orange', [0, 0.83, 0], [0.075, 0.06, 0.075]); for (const [s, l] of [[1, 0.34], [-1, 0.26]]) m.sheet('orange', 1, 4, (i, j) => ({ p: [s * (0.035 + 0.1 * Math.sin(j / 4 * 1.7)) + (i ? 0.012 : 0), 0.85 - j / 4 * l, 0.03 + (i ? 0.05 : 0) + 0.025 * Math.sin(j * 1.8 + s)] })); many('corner-stake', m, stakes); }
  { const m = new Mesher(); m.box('timber', [0, 0.2, 0], [0.09, 1.0, 0.09], { skip: 'b' }); m.box('white', [0, 0.85, 0], [0.1, 0.3, 0.1]); many('arm-stake', m, pegs); }
  await rest(); { const m = new Mesher(), r = rng(77); for (const [y, k, R, w] of [[0.02, 5, 0.23, 0.34], [0.2, 4, 0.16, 0.29], [0.37, 3, 0.1, 0.25], [0.52, 2, 0.05, 0.21]]) for (let i = 0; i < k; i++) { const t = (i + y * 3) / k * 2 * Math.PI; stone(THREE, m, 'sandstone', [R * Math.cos(t), y + (r() - 0.5) * 0.03, R * Math.sin(t)], [w * (0.9 + r() * 0.3), 0.2 + r() * 0.05, w * (0.8 + r() * 0.3)], r() * 6, r); } stone(THREE, m, 'sandstone', [0.02, 0.66, 0], [0.24, 0.13, 0.2], 1, r); many('cairn', m, cairns); }
  // the two shadows. What throws one is a shape of its own that is never drawn: the points of that place's pieces, whichever mesh they are in; the stakes at its corners are too thin to tell
  const shadows = {}; for (const where of [DIG, YARD]) { await rest(); const p = [], n = [], ix = []; for (const q of pieces) { if (q.site !== where) continue; const s = all.sets.get(q.set), o = p.length / 3 - q.from; for (let i = q.from * 3; i < q.to * 3; i++) { p.push(s.p[i]); n.push(s.n[i]); } for (let t = 0; t < s.ix.length; t++) if (s.ix[t] >= q.from && s.ix[t] < q.to) ix.push(s.ix[t] + o); } if (!ix.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); g.computeBoundingBox(); g.computeBoundingSphere(); keep({ prims: [{ geometry: g }] }); const b = g.boundingBox, x = (b.min.x + b.max.x) / 2 + ox, z = (b.min.z + b.max.z) / 2 + oz, radius = Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2 + 4;
    const S = shadows[where] = kit.shadow({ center: [x, floor(x, z) + 1, z], radius, size: 1024 }), cast = new THREE.Mesh(g); cast.position.set(ox, 0, oz); (S.later = S.later || []).push(cast); await rest();
    // (the land is finer than the sheet here: the first is lifted more, so that the ground stands nowhere through it beside the heap)
    const on = new THREE.Group(); on.position.set(-ox, 0, -oz); on.add(S.ground(floor, kit.light, { step: 2.5, lift: where === DIG ? 0.085 : 0.04, feet: feet[where] })); group.add(on); }
  const TAKES = { sand: DIG, yellow: YARD, glass: YARD, cover: YARD, ...Object.fromEntries([...OWN].map((k) => [`${k} ${YARD}`, YARD])) };   // the meshes that lie in one of the places whole
  // the patches. They take from the ground's light and not from the haze before it, as the kit's own shadow on the land does, so they do not show black by night or from far off
  let under = null; if (dark.ix.length) { const { Fn, attribute, float, positionWorld } = ctx.TSL, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(dark.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(dark.p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('dark', new THREE.Float32BufferAttribute(dark.a, 1)); g.setIndex(dark.ix); keep({ prims: [{ geometry: g }] });
    under = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.MultiplyBlending, premultipliedAlpha: true }); under.name = 'lots-dark'; under.setupEnvironment = () => null; under.colorNode = Fn(() => ctx.TSL.vec3(float(1).sub(attribute('dark', 'float').mul(float(1).sub(kit.light.haze(positionWorld))))))();
    const o = new THREE.Mesh(g, under); o.name = 'lots-dark'; o.renderOrder = 1; o.userData.noShadow = true; group.add(o); }
  await rest(); for (const [name, set] of all.sets) { const one = new Mesher(); one.sets.set(name, set); group.add(kit.one(keep(one.part(kit, 'lots')), { wear, shadow: shadows[TAKES[name]] || null, cast: false })); await rest(); }
  if (lens.tris) { const part = keep(lens.part(kit, 'glass')), o = new THREE.Mesh(part.prims[0].geometry, kit.glow([1, 0.42, 0.06], { power: 0.7 })); o.name = 'lots-lens'; group.add(o); }
  let tris = 0, draws = 0; group.traverse((o) => { if (!o.isMesh) return; draws++; tris += o.geometry.index.count / 3 * (o.isInstancedMesh ? o.count : 1); });
  group.userData.pieces = pieces; if (missing.length) console.warn(`the hidden canyon's lots: no room was found for ${missing.join(', ')}`);
  return { group, footprints, dispose() { group.removeFromParent(); for (const S of Object.values(shadows)) S.dispose(); if (under) under.dispose(); group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); for (const s of shapes) for (const p of s.prims) p.geometry.dispose(); }, stats: { tris, draws } };
}
