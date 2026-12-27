// app/home/world/areas/ears/index.js: THE EARS, in the mouth of the long canyon behind the solar farm: three hollows of concrete cast to hear along the ground, from the time before there was
// anything better, and left. A great round one that stands dead ahead of who drives north, with a tower where its sound comes together; a long wall one can drive along, and through where it fell in;
// a small one on its back, full of sand. Beside them the listeners' hut, where a lamp still burns. Its two chairs are the fellows of those up on the ledge (../listening/index.js).
// What they are cast from: shapes.js. Own metres (../plan.js BESIDE `ears`): +z looks down the canyon; the road comes up out of +z and swings away past -x. No ground is cut for it.
import { raise, put, wires, rnd } from '../../props/index.js';
import { sheet, sandy } from '../old_race/sand.js';
import { tracks } from '../open_sand/index.js';
import { ladderBack, spindleBack } from '../listening/index.js';
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { ear, wall, cast, runs } from './shapes.js';

const PI = Math.PI, TAU = 2 * PI, sides = [-1, 1];
export const GREAT = { x: -45, z: -6, turn: 0.13, up: 0.15, R: 13, high: 12.3 }, LONG = { at: [36, 50], R: 60, from: -0.8, to: 0.8, gap: [38.5, 4.2] }, FALLEN = { x: 16, z: 64, R: 4.6 }, HUT = { x: -63, z: 16, turn: -0.12, w: 5.6, d: 4, h: 2.7 };
const spot = ({ x, z, turn }, a, b) => [x + a * Math.cos(turn) + b * Math.sin(turn), z - a * Math.sin(turn) + b * Math.cos(turn)];

// broken pieces: they lie where they fell, each sunk a little
function rubble(w, ground, x, z, n, wide, size, seed) { const r = rnd(seed); for (let i = 0; i < n; i++) { const a = r() * TAU, d = wide * Math.sqrt(r()), X = x + d * Math.cos(a), Z = z + d * Math.sin(a), s = size * (0.3 + 0.9 * r() ** 2), turn = { ry: r() * TAU, rx: (r() - 0.5) * 0.9, rz: (r() - 0.5) * 0.9 };
  w.at(X, ground(X, Z) + s * 0.12, Z, turn, () => { w.box('cast', s * (1 + r()), s * 0.55, s * (0.7 + 0.5 * r()), 0, -s * 0.27, 0); if (s > 0.8) w.fine(() => { for (let k = 0; k < 3; k++) w.tube('rusted', [[s * 0.5, (k - 1) * 0.1 * s, (k - 1) * 0.2], [s * 1.2, (k - 1) * 0.12 * s + 0.1, (k - 1) * 0.3], [s * 1.5, 0.25 * r(), (k - 1) * 0.4]], 0.018, 4); }); }); w.stood.push({ x: X, z: Z, r: s }); } }

// ---- the great one, what holds it up, and the listener's tower ----
function great(w, ground) { const { x, z, turn, up, R, high } = GREAT, g = ground(x, z), c = g + high, cos = Math.cos(up), sin = Math.sin(up); let own;
  w.at(x, c, z, { ry: turn, rx: -up }, () => { own = ear(w, { R, lip: 1.25, ball: 22, thick: 1.7, bite: { at: 0.92, wide: 0.4, deep: 5.2 }, seed: 5 });
    // its shoulders: one block with it, from the ground to a little over its middle, where the first day's casting ended
    const q = R + 1, S = 2.6, a0 = Math.asin(S / q), pts = [[-18, -15.8], [-16.7, S], [-q * Math.cos(a0), S]]; for (let i = 1; i < 40; i++) { const a = PI - a0 + (PI + 2 * a0) * i / 40; pts.push([q * Math.cos(a), q * Math.sin(a)]); } pts.push([q * Math.cos(a0), S], [16.7, S], [18, -15.8]);
    const run = runs(8), block = () => new THREE.ExtrudeGeometry(w.outline(pts), { depth: 3.7, bevelEnabled: false }).translate(0, 0, -3.35); cast(w, block, null, (X, Y) => Math.max(0, Math.min(1, 1.1 - (S - Y) / run(X / 0.8, 1, 9))) * 0.9); });
  w.at(x, 0, z, turn, () => { const low = g - 2.2;
    for (const k of [-8.6, -4.4, 0, 4.4, 8.6]) { const reach = Math.sqrt(R * R - k * k) * 0.94, line = []; for (let i = 0; i <= 10; i++) { const v = reach * (1 - 2 * i / 10) * (k > 8 && i === 0 ? 0.72 : 1), m = own.mid(k, v), y = c + v * cos + m * sin; if (y > low + 0.2) line.push([-v * sin + m * cos, y]); } const far = -9.5 - reach * 0.32; w.side('cast', [...line, [line[line.length - 1][0], low], [far, low], [far, g + 1.6]], 0.75, k, 0, 0, { ry: -PI / 2 }); }
    for (const [y, b] of [[g + 1.2, -11.6], [g + 7.4, -8.2]]) w.box('cast', 17.6, 0.7, 0.6, 0, y, b);
    // where its sound comes together: a tower of iron, a floor to stand on, a roof, and two horns turned to it
    const fz = own.focus * cos, fy = c + own.focus * sin - 1.45, foot = ground(...spot(GREAT, 0, fz)), H = fy - foot, half = (t) => 1.75 - 0.75 * t, at = (a, b, t) => [a * half(t), foot + H * t, fz + b * half(t)], N = 5;
    for (const a of sides) for (const b of sides) { w.tube('rusted', [[a * 1.78, foot - 0.5, fz + b * 1.78], at(a, b, 0.5), at(a, b, 1)], 0.075, 6); w.box('cast', 0.8, 0.9, 0.8, a * 1.75, foot - 0.65, fz + b * 1.75); }
    for (let i = 0; i <= N; i++) { const t = i / N, u = (i + 1) / N; for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { if (i) w.tube('rusted', [at(...p, t), at(...q, t)], 0.045, 5); if (i < N) { w.tube('rusted', [at(...p, t), at(...q, u)], 0.028, 4); w.tube('rusted', [at(...q, t), at(...p, u)], 0.028, 4); } } }
    w.fine(() => { for (const a of [-0.22, 0.22]) w.tube('grey', [[a, foot, fz + 1.95], [a, fy + 1, fz + 1.2]], 0.024, 5); for (let y = 0.4; y < H; y += 0.34) w.tube('grey', [[-0.22, foot + y, fz + 1.95 - 0.75 * y / (H + 1)], [0.22, foot + y, fz + 1.95 - 0.75 * y / (H + 1)]], 0.014, 4); });
    w.box('timber', 2.5, 0.09, 2.5, 0, fy, fz); for (const a of sides) for (const b of sides) w.tube('grey', [[a * 1.18, fy, fz + b * 1.18], [a * 1.18, fy + 2.3, fz + b * 1.18]], 0.035, 5);
    w.fine(() => { for (const h of [0.55, 1.05]) { for (const a of sides) w.tube('grey', [[a * 1.18, fy + h, fz - 1.18], [a * 1.18, fy + h, fz + 1.18]], 0.022, 4); w.tube('grey', [[-1.18, fy + h, fz - 1.18], [1.18, fy + h, fz - 1.18]], 0.022, 4); for (const a of sides) w.tube('grey', [[a * 1.18, fy + h, fz + 1.18], [a * 0.4, fy + h, fz + 1.18]], 0.022, 4); } });
    w.box('zinc', 2.9, 0.05, 2.9, 0, fy + 2.32, fz, { rx: 0.07 });
    for (const a of sides) { w.cyl('old teal', 0.46, 0.05, 1.0, a * 0.42, fy + 1.5, fz - 0.75, { axis: 'z', seg: 18 }); w.cyl('black', 0.4, 0.4, 0.012, a * 0.42, fy + 1.5, fz - 1.254, { axis: 'z', seg: 18 }); w.tube('black', [[a * 0.42, fy + 1.5, fz - 0.25], [a * 0.3, fy + 1.35, fz + 0.05], [0, fy + 1.3, fz + 0.15]], 0.02, 5); } w.tube('grey', [[0, fy + 0.05, fz - 0.6], [0, fy + 1.5, fz - 0.6]], 0.035, 6);
    w.fine(() => { w.cyl('timber', 0.17, 0.17, 0.04, 0, fy + 0.55, fz + 0.35, { seg: 12 }); for (let i = 0; i < 3; i++) w.tube('timber', [[0, fy + 0.56, fz + 0.35], [0.2 * Math.cos(i * 2.1), fy + 0.08, fz + 0.35 + 0.2 * Math.sin(i * 2.1)]], 0.014, 4); });
    w.tube('grey', [[0, fy + 2.3, fz], [0, fy + 3.3, fz]], 0.025, 5); w.ball('tubecoral/red/0.14', 0.17, 0, fy + 3.36, fz, 1); });
  const [a, b] = spot(GREAT, 9.5, 3.5); rubble(w, ground, a, b, 13, 4.2, 1.7, 21); w.stood.push({ x, z, r: 16 }, { x: spot(GREAT, 0, 6.7)[0], z: spot(GREAT, 0, 6.7)[1], r: 3 }); }

// ---- the long one ----
function long(w, ground) { const [mid, half] = LONG.gap, r = rnd(9), rag = Array.from({ length: 80 }, () => r()), whole = (s) => { const d = Math.abs(s - mid) - half, k = rag[Math.floor(s / 1.3) % 80]; if (d < 0) return -0.06; if (d < 5.5) return Math.min(1, 0.1 + 0.85 * d / 5.5 * (0.7 + 0.5 * k)); const end = 96 - s; return end < 11 ? Math.min(1, 0.42 + 0.052 * end * (0.75 + 0.5 * k)) : 1; };
  const it = wall(w, ground, { ...LONG, whole });
  // the floor before it, wide enough for a car, and at its edge a row of posts, each with a small horn turned to the wall
  { const lay = (n, m) => sheet(n, m, (i, j) => { const s = 1.5 + (it.L - 3) * i, o = 0.1 + 9.4 * j, [x, z] = it.on(s, o); return [x, ground(x, z) + (j > 0.999 ? -0.12 : 0.09), z]; }); w.put('cast', lay(64, 6), () => lay(32, 2)); }
  for (let s = 6; s < it.L - 3; s += 7.2) { if (Math.abs(s - mid) < half + 1.5) continue; const [x, z] = it.on(s, 10.3), g = ground(x, z), fell = s > 60 && s < 66; w.at(x, g, z, { ry: -it.turn(s), rx: fell ? -1.35 : 0.02 * Math.sin(s * 3) }, () => { w.box('cast', 0.34, 1.5, 0.34, 0, -0.45, 0); w.tube('rusted', [[0, 1.0, 0], [0, 1.5, 0]], 0.03, 5); w.cyl('old teal', 0.2, 0.03, 0.46, 0, 1.55, -0.12, { axis: 'z', seg: 12 }); w.fine(() => w.cyl('black', 0.17, 0.17, 0.008, 0, 1.55, -0.354, { axis: 'z', seg: 12 })); }); w.stood.push({ x, z, r: 0.7 }); }
  for (let s = 0; s <= it.L; s += 5) { const [x, z] = it.on(s, 3); w.stood.push({ x, z, r: 7 }); }
  for (const [s, o, n, seed] of [[mid - half - 2.5, 2.4, 9, 31], [mid + half + 3, 2.2, 11, 32], [mid + half + 3, -4.5, 8, 33], [it.L - 3, 2.5, 7, 34]]) rubble(w, ground, ...it.on(s, o), n, 2.2, 1.3, seed);
  return it; }

// ---- the small one, on its back ----
function fallen(w, ground) { const { x, z, R } = FALLEN, g = ground(x, z); w.at(x, g + 1.95, z, { ry: 0.7, rx: -PI / 2 + 0.5 }, () => { ear(w, { R, lip: 0.5, ball: 7.8, thick: 0.62, bite: { at: 1.1, wide: 0.34, deep: 1.7 }, seed: 11, joints: 8 }); });
  w.at(x - 6.4, ground(x - 6.4, z - 3), z - 3, { ry: 0.5, rz: 0.03 }, () => { w.box('cast', 3.4, 1.7, 1.5, 0, -0.8, 0); w.fine(() => { for (let i = 0; i < 9; i++) w.tube('rusted', [[-1.4 + i * 0.35, 0.85, 0.3 * Math.sin(i * 4)], [-1.4 + i * 0.35 + 0.1 * Math.sin(i * 7), 1.3, 0.3 * Math.sin(i * 4) + 0.1], [-1.2 + i * 0.35 + 0.25 * Math.sin(i * 5), 1.5 + 0.2 * Math.sin(i * 3), 0.3 * Math.sin(i * 4) + 0.45]], 0.02, 4); }); });
  rubble(w, ground, x - 4.5, z + 2, 6, 2.4, 0.9, 41); w.stood.push({ x, z, r: 6 }, { x: x - 6.4, z: z - 3, r: 2.6 }); }

// ---- the listeners' hut ----
function hut(w, ground) { const { x, z, turn, w: W, d: D, h: H } = HUT, T = 0.24; let y = -Infinity, low = Infinity; for (const a of sides) for (const b of sides) { const g = ground(...spot(HUT, a * W / 2, b * D / 2)); y = Math.max(y, g); low = Math.min(low, g); } y += 0.08;
  w.at(x, y, z, turn, () => { const F = D / 2 - T / 2; w.box('cast', W + 1, y - low + 0.6, D + 3.1, 0, low - y - 0.6, 1.05); w.sky = 0.55;
    w.box('cast', W, H, T, 0, 0, -F); for (const a of sides) w.box('cast', T, H, D - 2 * T, a * (W / 2 - T / 2), 0, 0); w.sky = 0.9;
    for (const [a, b, h0, h1] of [[-W / 2, -1.95, 0, H], [-1.95, -0.95, 2.1, H], [-0.95, -0.5, 0, H], [-0.5, 2.3, 0, 0.92], [-0.5, 2.3, 2.05, H], [2.3, W / 2, 0, H]]) w.box('cast', b - a, h1 - h0, T, (a + b) / 2, h0, F);
    w.sky = 1; w.box('cast', W + 0.9, 0.28, D + 2.3, 0, H, 0.72); w.sky = 0.5;
    // the door stands open; the two chairs are out on the porch, where one hears more; within, a board under the window to write on, and what they heard with
    w.at(-1.95, 0, F + T / 2, -1.9, () => { w.box('old teal', 0.98, 2.05, 0.05, 0.49, 0.02, 0); w.fine(() => w.cyl('chrome', 0.03, 0.03, 0.06, 0.88, 1.05, 0.05, { axis: 'z', seg: 10 })); });
    w.box('timber', 2.75, 0.05, 0.72, 0.9, 0.8, F - 0.5); for (const a of [-0.35, 2.15]) w.box('timber', 0.07, 0.8, 0.6, a, 0, F - 0.5);
    w.sky = 0.85; w.at(0.2, 0, F + 0.95, 0.14, () => ladderBack(w)); w.at(1.45, 0, F + 1.0, -0.2, () => spindleBack(w)); w.sky = 0.5;
    w.fine(() => { w.at(0.4, 0.86, F - 0.5, { ry: 0.4, rx: PI / 2 - 0.12 }, () => { w.ring('black', 0.095, 0.009, 0, 0, 0, { seg: 18, arc: PI }); for (const a of sides) w.cyl('black', 0.04, 0.04, 0.03, a * 0.095, 0, 0, { axis: 'x', seg: 12 }); }); w.box('cream', 0.3, 0.02, 0.22, 1.2, 0.85, F - 0.52, { ry: 0.15 }); w.box('brown', 0.31, 0.012, 0.23, 1.2, 0.84, F - 0.52, { ry: 0.15 }); w.tube('black', [[0.4, 0.86, F - 0.55], [0.7, 0.855, F - 0.72], [1.9, 0.86, F - 0.7]], 0.006, 4); w.box('grey', 0.42, 0.3, 0.26, 1.95, 0.85, F - 0.5); for (let i = 0; i < 3; i++) w.cyl('cream', 0.035, 0.035, 0.012, 1.83 + i * 0.12, 1.06, F - 0.635, { axis: 'z', seg: 12 });
      for (const [k, h] of [[0, 1.2], [1, 1.65]]) { w.box('timber', 2.3, 0.035, 0.26, 1.2, h, -F + 0.26); for (let i = 0; i < 17; i++) if ((i * 7 + k * 5) % 11 > 1) w.cyl(['brown', 'cream', 'grey', 'mustard'][(i * 3 + k) % 4], 0.088, 0.088, 0.03, 0.14 + i * 0.128, h + 0.125, -F + 0.26, { axis: 'x', seg: 12 }); }
      // a map of what is out there, by how far off it was heard
      w.box('cream', 1.25, 1.25, 0.02, -1.35, 0.95, -F + 0.14); for (const q of [0.15, 0.3, 0.45, 0.57]) w.ring('red', q, 0.005, -1.35, 1.57, -F + 0.155, { seg: 28 }); for (let i = 0; i < 14; i++) { const a = i * 2.4, q = 0.08 + 0.035 * i; w.cyl('black', 0.012, 0.012, 0.01, -1.35 + q * Math.cos(a), 1.57 + q * Math.sin(a), -F + 0.156, { axis: 'z', seg: 6 }); }
      w.tube('black', [[0.8, H, F + 0.75], [0.8, 2.3, F + 0.75]], 0.007, 4); w.cyl('old teal', 0.19, 0.04, 0.13, 0.8, 2.2, F + 0.75, { seg: 16 }); }); w.ball('bulb/cream/0.35', 0.055, 0.8, 2.18, F + 0.75, 1); w.sky = 1; });
  w.stood.push({ x, z, r: 4.6 }); const [lx, lz] = spot(HUT, 0.8, D / 2 + 0.75); return { at: [lx, y + 2.05, lz], power: 2.4, reach: 9, colour: [1, 0.78, 0.5] }; }

// sand the wind has laid against them: a heap round (x, z), highest where up(a) says, its rim under the land
const heap = (ground, x, z, wide, long, turn, tall, n = 28) => sheet(n, 8, (i, j) => { const a = i * TAU, q = j, c = Math.cos(turn), s = Math.sin(turn), u = q * wide * Math.cos(a), v = q * long * Math.sin(a), X = x + u * c + v * s, Z = z - u * s + v * c, t = 1 - q * q; return [X, ground(X, Z) - 0.1 + tall * t * t * (1 + 0.16 * Math.sin(3 * a + x)), Z]; });

export async function make(w, ground, rest = () => {}) { w.stood = []; great(w, ground); await rest(); long(w, ground); await rest(); fallen(w, ground); await rest(); const lamp = hut(w, ground); await rest();
  put(w, 'sign', -34, 92, 0.16, { text: ['SILENCE', 'PLEASE'], w: 3.6, h: 1.7, foot: 1.2 }); wires(w, [[-67, 11], [-73, -20], [-80, -54]], { high: 6.4, arms: 0, down: [2], seed: 4 });
  const [bx, bz] = spot(GREAT, -6, 1.5), [cx, cz] = spot(GREAT, 7, 2.5), F = FALLEN, g = ground(F.x, F.z);
  const inside = sheet(24, 5, (i, j) => { const a = i * TAU, q = j * 3.3; return [F.x + 1.2 + q * Math.cos(a), g + 0.55 + 0.5 * (1 - j * j), F.z + 1.4 + q * Math.sin(a)]; });
  await rest(); const sheets = [heap(ground, bx, bz, 15, 8, GREAT.turn, 1.35), heap(ground, cx, cz, 10, 6, GREAT.turn - 0.3, 0.85), heap(ground, 71, 9, 12, 7, -0.6, 1.2), heap(ground, 10, -5, 11, 6.5, 0.3, 1.05), heap(ground, F.x + 3, F.z + 3.4, 7, 4.5, 0.8, 0.7), inside]; await rest();
  const ruts = tracks([[-46, 84.5], [-38, 78], [-27, 66], [-8, 44], [6, 26], [17, 10], [25, -3], [26, -15], [17, -30], [-6, -38], [-30, -40]], ground, 5); await rest(); ruts.push(...tracks([[-20, 58], [0, 42], [22, 22], [46, 10], [64, 18], [72, 34], [60, 50], [38, 52], [10, 46], [-12, 64], [-28, 84], [-37, 99]], ground, 8)); return { lamps: [lamp], sheets, ruts }; }

export async function build(ctx, place, kit) { let sheets = null, ruts = null;
  const r = await raise(ctx, place, kit, async (w, ground, p, rest) => { const got = await make(w, ground, rest); ({ sheets, ruts } = got); return { lamps: got.lamps }; }, { name: 'ears', radius: 104, size: 2048, shade: true }); r.tick = null;   // nothing here moves
  // the heaps are there from any distance, the wheel tracks only near by
  if (sheets) { const s = sandy(ctx, sheets, 'ears'); await ctx.breathe(); const t = sandy(ctx, ruts, 'ears-ruts'); await ctx.breathe(); const [n, m] = [s, t].map((q) => q.mesh.geometry.index.count / 3), off = r.dispose, near = r.near; r.group.add(s.mesh); r.stats.tris += n + m; r.stats.farTris += n; r.near = async () => { const g = await near(); g.add(t.mesh); return g; }; r.dispose = () => { off(); [...s.own, ...t.own].forEach((o) => o.dispose()); }; }
  return r; }
