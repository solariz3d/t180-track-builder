// app/home/world/areas/open_sand/index.js: THE OPEN SAND BETWEEN THE PLACES: five small things, kilometres apart, each alone. A sofa, a letter box, a tree hung with shoes, a fence, a
// telephone. Each is a place of its own in plan.js (sand_*), made here by its name; +z looks at the road. When in doubt leave it out: the quiet round them is the point.
// The kit they are made with: ../../props/index.js. Wheel tracks are sheets of the land's own sand (../old_race/sand.js), a hand's breadth high.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { raise, put, fence, wires, word, rnd } from '../../props/index.js';
import { sheet, sandy } from '../old_race/sand.js';

const PI = Math.PI, sides = [-1, 1];

// two wheels' tracks along a line of points, [x, z] each: a rut between two low ridges, which begin and end in the flat
// (they take the sun and the moon, not the street lamps: keep them out of a lamp's reach)
export function tracks(pts, ground, seed = 1) {
  const at = (u) => { const n = pts.length - 1, i = Math.min(n - 1, Math.floor(u * n)), t = u * n - i, q = (k) => pts[Math.max(0, Math.min(n, k))], [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)]; return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)); };
  let long = 0; for (let i = 1; i < pts.length; i++) long += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const UP = [-0.02, 0.014, 0.042, 0.026, 0.016, 0.026, 0.042, 0.014, -0.02];   // low and wide: a steep edge would wear the skin of rock
  return sides.map((k) => sheet(Math.round(long / 0.8), 8, (u, v) => { const [x, z] = at(u), [x1, z1] = at(Math.min(1, u + 0.004)), [x0, z0] = at(Math.max(0, u - 0.004)), l = Math.hypot(x1 - x0, z1 - z0) || 1, off = k * 0.82 + (v - 0.5) * 1.04, X = x - (z1 - z0) / l * off, Z = z + (x1 - x0) / l * off;
    const ends = Math.min(1, u * 9, (1 - u) * 5), blown = 0.75 + 0.25 * Math.sin(u * long * 0.31 + seed + k); return [X, ground(X, Z) - 0.05 * (1 - ends) + UP[Math.round(v * 8)] * (UP[Math.round(v * 8)] > 0 ? ends * blown : 1), Z]; }));
}

// ---- the sofa: it faces where the sun goes down in winter, over the road and the hub ----
function sofa(w, ground) { const turn = 0.82, X = 0, Z = 5, c = Math.cos(turn), s = Math.sin(turn), spot = (a, b) => [X + a * c + b * s, Z - a * s + b * c];
  w.at(X, ground(X, Z), Z, turn, () => {
    w.box('teal', 3.3, 0.02, 2.5, 0, 0.012, 0.75); w.fine(() => { for (const k of [-1.05, 1.05]) w.box('cream', 3.3, 0.006, 0.09, 0, 0.03, 0.75 + k); for (const k of [-1.45, 1.45]) w.box('mustard', 0.09, 0.006, 2.1, k, 0.031, 0.75); });
    for (const a of sides) for (const b of [-0.32, 0.34]) w.cyl('timber', 0.022, 0.035, 0.16, a * 0.95, 0.02, b, { seg: 6 });
    w.box('coral', 2.1, 0.2, 0.84, 0, 0.17, 0); w.box('coral', 2.1, 0.56, 0.2, 0, 0.36, -0.36, { rx: -0.14 }); for (const a of sides) { w.box('coral', 0.2, 0.4, 0.88, a * 1.06, 0.18, 0); w.cyl('coral', 0.115, 0.115, 0.9, a * 1.06, 0.6, 0.0, { axis: 'z', seg: 10 }); }
    for (const a of sides) { w.box('coral', 0.93, 0.13, 0.66, a * 0.475, 0.37 - (a > 0 ? 0.03 : 0), 0.08, { rz: a > 0 ? 0.03 : 0 }); w.box('coral', 0.92, 0.42, 0.13, a * 0.475, 0.48, -0.22, { rx: -0.16 }); } w.box('mustard', 0.4, 0.38, 0.12, -0.72, 0.5, -0.02, { rx: -0.35, ry: 0.4 });
    // the lamp behind its arm, and the little panel that feeds it
    w.cyl('chrome', 0.16, 0.14, 0.03, 1.5, 0.02, -0.35, { seg: 14 }); w.tube('chrome', [[1.5, 0.03, -0.35], [1.5, 1.6, -0.35]], 0.014, 6); w.cyl('bulb/cream/0.16', 0.24, 0.14, 0.27, 1.5, 1.5, -0.35, { seg: 16, open: true }); w.ball('bulb/cream/0.5', 0.05, 1.5, 1.6, -0.35, 1);
    w.fine(() => { w.tube('black', [[1.5, 0.03, -0.45], [1.9, 0.02, -1.3], [2.5, 0.03, -1.9], [2.7, 0.3, -2.3]], 0.008, 4); w.box('black', 0.3, 0.2, 0.18, 2.45, 0.0, -2.2); }); w.tube('timber', [[2.8, -0.3, -2.4], [2.8, 1.0, -2.4]], 0.035, 6); w.at(2.8, 1.05, -2.38, { rx: 0.75 }, () => { w.box('chrome', 0.94, 0.03, 0.6, 0, -0.03, 0); w.box('cell', 0.88, 0.01, 0.54, 0, 0.001, 0); });
    w.fine(() => { for (const [a, b, t] of [[-1.35, 0.62, 0], [-1.5, 0.75, 0], [1.42, 0.9, 1]]) { if (t) w.cyl('green', 0.036, 0.036, 0.2, a, 0.055, b, { axis: 'x', seg: 8 }); else { w.cyl('green', 0.036, 0.036, 0.19, a, 0.02, b, { seg: 8 }); w.cyl('green', 0.034, 0.013, 0.1, a, 0.21, b, { seg: 8 }); } } });
  });
  const [tx, tz] = spot(-1.75, 0.1); put(w, 'crate', tx, tz, turn + 0.2, { paint: 'timber' }); w.stood.push({ x: X, z: Z, r: 3 });
  const [rx, rz] = spot(-1.75, 0.08); w.at(rx, ground(rx, rz) + 0.7, rz, turn + 0.15, () => { w.box('red', 0.34, 0.2, 0.12, 0, 0, 0); w.fine(() => { w.cyl('cream', 0.062, 0.062, 0.012, -0.08, 0.1, 0.064, { axis: 'z', seg: 14 }); w.box('chrome', 0.1, 0.03, 0.01, 0.09, 0.13, 0.062); w.tube('chrome', [[0.14, 0.2, 0], [0.3, 0.62, -0.04]], 0.004, 4); }); });
  const [lx, lz] = spot(1.5, -0.1); return { lamps: [{ at: [lx, ground(lx, lz) + 1.62, lz], power: 2.6, reach: 11 }], sheets: tracks([[-17, 11], [-12, 10.5], [-7.5, 8], [-5.2, 3], [-8, -2], [-14, -2.5], [-19, 1], [-25, 4]], ground, 3) }; }

// ---- the letter box, and what it belonged to ----
function letterbox(w, ground) { const X = 3.2, Z = 34.5, g = ground(X, Z);
  w.at(X, g, Z, { ry: 0.12, rz: -0.05 }, () => { w.box('timber', 0.1, 1.5, 0.1, 0, -0.4, 0); w.box('timber', 0.1, 0.09, 0.6, 0, 1.02, 0); w.box('old sky', 0.24, 0.14, 0.52, 0, 1.11, 0); w.cyl('old sky', 0.12, 0.12, 0.52, 0, 1.25, 0, { axis: 'z', seg: 14 });
    w.at(0, 1.13, 0.27, { rx: 1.25 }, () => w.box('old sky', 0.23, 0.22, 0.012, 0, 0, 0)); w.box('red', 0.012, 0.24, 0.04, 0.13, 1.22, -0.1); w.box('red', 0.012, 0.08, 0.13, 0.13, 1.4, -0.06);
    w.fine(() => { [['cream', 0.02, 0.04, 0.1], ['white', -0.04, 0.09, -0.12], ['cream', 0.03, 0.13, 0.05], ['mustard', -0.02, 0.17, -0.06], ['white', 0.01, 0.2, 0.16]].forEach(([s, a, b, t]) => w.box(s, 0.16, 0.008, 0.24, a, 1.09 + b, 0.24, { ry: t })); w.at(-0.121, 1.12, 0, -PI / 2, () => word(w, 'cream', '1', 0.11, 0, 0, 0, 0.02)); }); });
  w.stood = (w.stood || []).concat({ x: X, z: Z, r: 0.8 }); w.fine(() => { for (const [a, b, t, s] of [[0.5, 0.9, 0.4, 'white'], [1.2, -0.5, 1.9, 'cream'], [-1.7, -2.1, 2.7, 'white'], [-0.4, 0.7, 1.1, 'cream']]) w.box(s, 0.24, 0.006, 0.16, X + a, ground(X + a, Z + b) + 0.02, Z + b, { ry: t }); });
  // three steps up to nothing, one post of the porch, and a chair where the porch was
  const x = -4, z = -22, y = ground(x, z); w.at(x, y, z, 0.1, () => { for (let i = 0; i < 3; i++) w.box('concrete', 1.7, 0.5 + 0.18 * i, 0.34, 0, -0.32, 0.34 - i * 0.34); w.box('concrete', 2.2, 0.86, 1.0, 0, -0.32, -1.0); w.box('old teal', 0.1, 2.3, 0.1, -1.0, 0.5, -0.62, { rz: 0.04 }); w.fine(() => { w.box('brown', 0.6, 0.02, 0.36, 0.1, 0.541, -0.85, { ry: 0.08 }); }); });
  w.stood.push({ x, z: z - 0.4, r: 2 }); put(w, 'chair', x + 3.1, z - 2.4, 0.35, { paint: 'mustard' }); return {}; }

// a limb between two points, thinner at its end
const limb = (w, a, b, r0, r1, seg) => { const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), make = (n) => new THREE.CylinderGeometry(r1, r0, l * 1.03, n, 1, true).applyQuaternion(q).translate(...p.clone().addScaledVector(d, 0.5).toArray()); w.put('trunk', make(seg), () => make(4)); };

// ---- the tree: dead a long time, and everyone who stopped left a pair ----
function tree(w, ground) { const X = 0, Z = 18, r = rnd(77), ends = [];
  const grow = (p, d, long, thick, left) => { const pts = [p]; let q = p, e = d; for (let i = 0; i < 3; i++) { e = e.map((v, k) => v + (r() - 0.5) * 0.42 + (k === 1 ? 0.05 : 0)); const l = Math.hypot(...e); e = e.map((v) => v / l); q = q.map((v, k) => v + e[k] * long / 3); pts.push(q); }
    for (let i = 0; i < 3; i++) limb(w, pts[i], pts[i + 1], thick * (1 - 0.2 * i), thick * (0.8 - 0.2 * i), left > 2 ? 10 : left > 1 ? 7 : 5); if (left < 3) for (const k of [1, 2, 3]) if (pts[k][1] > 2.1) ends.push(pts[k]); if (!left) return;
    const n = left > 2 ? 4 : 2 + (r() < 0.45 ? 1 : 0), a0 = r() * 6; for (let i = 0; i < n; i++) { const a = a0 + i * 2 * PI / n + r() * 0.7, out = 0.75 + 0.4 * r(), v = [e[0] * 0.5 + Math.cos(a) * out, e[1] * 0.5 + 0.35 + 0.35 * r(), e[2] * 0.5 + Math.sin(a) * out], l = Math.hypot(...v), from = pts[i % 2 ? 3 : 2]; grow(from, v.map((c) => c / l), long * (0.68 + 0.2 * r()), thick * 0.52, left - 1); } };
  w.at(X, ground(X, Z), Z, 0.5, () => { grow([0, -0.4, 0], [0.1, 1, 0.04], 2.9, 0.25, 3); for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4, l = 0.9 + 0.7 * r(); w.tube('trunk', [[0, 0.3, 0], [Math.cos(a) * 0.4, 0.09, Math.sin(a) * 0.4], [Math.cos(a) * l, -0.12, Math.sin(a) * l]], 0.085, 6); }
    const shoe = (s, x, y, z, ry, hang) => w.at(x, y, z, { ry, rx: hang ? 1.2 : 0 }, () => { w.box('white', 0.1, 0.03, 0.28, 0, 0, 0); w.box(s, 0.092, 0.055, 0.26, 0, 0.03, 0); w.box(s, 0.088, 0.075, 0.13, 0, 0.08, -0.06); w.fine(() => w.box('white', 0.03, 0.012, 0.09, 0, 0.09, 0.05, { rx: 0.5 })); }), paints = ['red', 'teal', 'mustard', 'black', 'coral', 'sky', 'brown', 'green'];
    for (let i = 0; i < 26 && ends.length; i++) { const [p] = ends.splice(Math.floor(r() * ends.length), 1), s = paints[i % 8], a = r() * 6; for (const k of sides) { const l = 0.28 + 0.3 * r(), x = p[0] + k * 0.05, z = p[2]; w.fine(() => w.tube('white', [p, [x, p[1] - l, z]], 0.006, 3)); shoe(s, x, p[1] - l - 0.1, z, a + k * 0.3, true); } }
    shoe('brown', 0.75, 0.02, 1.0, 0.5); shoe('brown', 0.92, 0.02, 0.95, 0.75); });
  (w.stood ||= []).push({ x: X, z: Z, r: 2.2 }); return { sheets: tracks([[26, 37], [17, 30], [9, 24], [1, 23.5], [-8, 25], [-18, 30], [-28, 37]], ground, 2) }; }

// ---- the fence: it comes out of the sand, and goes back into it ----
function long(w, ground) { const GATE = 9, high = 1.25;
  fence(w, [[-84, -11], [-52, -5], [-22, 1], [GATE - 2.2, 4]], { high, gone: 0.1, seed: 12 }); fence(w, [[GATE + 2.2, 4.3], [40, 2], [62, -6], [84, -20]], { high, gone: 0.17, seed: 31 });
  for (const [x, z] of [[GATE - 2.2, 4], [GATE + 2.2, 4.3]]) { const y = ground(x, z); w.box('timber', 0.17, 2.0, 0.17, x, y - 0.4, z); w.stood.push({ x, z, r: 0.6 }); }
  // the gate, pushed open once and left: sand has come up round its foot
  w.at(GATE - 2.05, ground(GATE - 2.05, 4) + 0.12, 4, { ry: -1.05, rz: -0.035 }, () => { for (const y of [0, 0.36, 0.72, 1.08]) w.box('timber', 3.9, 0.11, 0.04, 1.97, y, 0); for (const x of [0.06, 1.97, 3.88]) w.box('timber', 0.1, 1.2, 0.05, x, 0, 0.045); w.tube('timber', [[0.1, 0.06, -0.04], [3.8, 1.1, -0.04]], 0.04, 4); });
  // hub caps somebody has nailed to the posts by the gate, for the sun to find
  const r = rnd(8); for (let i = 0; i < 7; i++) { const x = GATE + 2.2 + 3.2 * i * 0.985, z = 4.3 - 2.3 * (x - GATE - 2.2) / (40 - GATE - 2.2); w.at(x, ground(x, z) + 0.92 + 0.14 * r(), z + 0.07, { rx: -0.08, ry: 0.1 * (r() - 0.5) }, () => { w.cyl('chrome', 0.19, 0.19, 0.02, 0, 0, 0, { axis: 'z', seg: 18 }); w.cyl('chrome', 0.1, 0.05, 0.05, 0, 0, 0.03, { axis: 'z', seg: 12 }); }); }
  return { sheets: tracks([[3, 26], [6, 18], [GATE, 10], [GATE + 0.1, 4], [GATE - 1, -4], [2, -16], [-10, -30], [-26, -44]], ground, 9) }; }

// ---- the telephone: it is lit, and its line is down ----
function phone(w, ground) { const X = 0, Z = 15, y = ground(X, Z);
  w.at(X, y, Z, 0.25, () => { const W = 0.96, H = 2.3; w.box('concrete', 1.3, 0.3, 1.3, 0, -0.2, 0); w.at(0, 0.1, 0, 0, () => {
    for (const a of sides) for (const b of sides) w.box('old red', 0.08, H, 0.08, a * (W / 2 - 0.04), 0, b * (W / 2 - 0.04)); w.box('old red', W + 0.1, 0.16, W + 0.1, 0, H, 0); w.box('old red', W - 0.1, 0.07, W - 0.1, 0, H + 0.16, 0);
    for (const [ry, door] of [[0, 1], [PI / 2, 0], [-PI / 2, 0], [PI, 0]]) w.at(0, 0, 0, ry, () => { const face = () => { w.box('old red', W - 0.16, 0.42, 0.03, 0, 0.02, W / 2 - 0.04); w.fine(() => { for (const h of [0.9, 1.35, 1.8]) w.box('old red', W - 0.16, 0.035, 0.03, 0, h, W / 2 - 0.04); w.box('old red', 0.035, H - 0.45, 0.03, 0, 0.45, W / 2 - 0.04); }); w.box('old red', W - 0.16, 0.06, 0.035, 0, 0.44, W / 2 - 0.04); };
      if (door) w.at(-W / 2 + 0.08, 0, W / 2 - 0.04, -0.85, () => w.at(W / 2 - 0.08, 0, -W / 2 + 0.04, 0, face)); else face(); });
    w.box('ceiling/cream/0.14', W - 0.2, 0.03, W - 0.2, 0, H - 0.05, 0); for (const ry of [0, PI / 2, PI, -PI / 2]) w.at(0, 0, 0, ry, () => { w.box('tubewhite/cream/0.16', W - 0.1, 0.11, 0.012, 0, H + 0.025, W / 2 + 0.052); w.fine(() => word(w, 'black', 'TELEPHONE', 0.07, 0, H + 0.045, W / 2 + 0.056, 0.012)); });
    w.box('black', 0.3, 0.44, 0.14, 0, 1.02, -W / 2 + 0.13); w.box('chrome', 0.16, 0.16, 0.012, 0.03, 1.2, -W / 2 + 0.206); w.box('timber', 0.6, 0.03, 0.26, 0, 0.92, -W / 2 + 0.17);
    // off its hook, and hanging
    w.fine(() => { w.tube('black', [[-0.12, 1.1, -0.27], [-0.3, 0.8, -0.2], [-0.27, 0.62, -0.12]], 0.009, 5); w.box('black', 0.05, 0.22, 0.05, -0.27, 0.42, -0.12, { rz: 0.12 }); for (const h of [0.42, 0.6]) w.box('black', 0.06, 0.05, 0.09, -0.27 + (h < 0.5 ? 0.012 : -0.012), h, -0.1); }); }); });
  (w.stood ||= []).push({ x: X, z: Z, r: 1.4 }); wires(w, [[2.6, 13.6], [-22, 9]], { high: 6.2, arms: 0, down: [1], seed: 6 });
  return { lamps: [{ at: [X, y + 2.2, Z], power: 3.2, reach: 13, colour: [1, 0.92, 0.74] }], sheets: tracks([[-20, 25], [-11, 21], [-2, 19], [8, 20], [19, 25]], ground, 4) }; }

const MADE = { sand_sofa: [sofa, 26, 512], sand_letterbox: [letterbox, 42, 512], sand_tree: [tree, 26, 512], sand_fence: [long, 90, 1024], sand_phone: [phone, 30, 512] };
export async function build(ctx, place, kit) {
  const [make, radius, size] = MADE[place.name]; let sheets = null;
  const r = await raise(ctx, place, kit, (w, ground) => { w.stood = []; const { lamps = [], sheets: some } = make(w, ground); sheets = some; return { lamps }; }, { name: place.name, radius, size });
  r.tick = null;   // nothing here moves
  if (sheets) { const s = sandy(ctx, sheets, place.name), off = r.dispose, n = s.mesh.geometry.index.count / 3; r.group.add(s.mesh); r.stats.tris += n; r.stats.farTris += n; r.dispose = () => { off(); s.own.forEach((o) => o.dispose()); }; }
  return r; }
