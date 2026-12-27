// app/home/world/areas/old_race/index.js: THE OLD RACE, in the mouth of the gap beside the road to the west climb: a banked hairpin of concrete slabs from long before the hub, half under the
// sand. A leaning arch where it came out, the hut they timed it from, a car or two that never left. Nothing here says what it was.
// NOT A ROAD: both ends of the bend sink into the sand and stop, sand lies across it, and barrels stand under the arch. The kit it is made with: ../../props/index.js.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { raise, put, heap, word, rnd, sees, mark, under, Works } from '../../props/index.js';
import { stand } from '../../props/made.js';
import { tuft, litter } from '../../props/dry.js';
import { beam } from '../mine/line.js';
import { mergeGeometries } from '../../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { partOf } from '../../kit/index.js';
import { sheet, sandy } from './sand.js';

const RAD = Math.PI / 180, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const SET = { file: 'props_between/between.glb', sheet: 'props_between/between', at: 50 };
const one = (w, node, o = {}) => { const was = w.foot; w.foot = -1e4; stand(w, SET, node, o); w.foot = was; };   // made in Blender (tools/blender/props_between/between.py); no sand is blown on it from its own middle
// THE BEND, in its own metres: its middle, the radius of its inner and outer edge, the bearing (from +x toward +z) of its two ends, how high the outer edge stands
export const BEND = { x: -12, z: 8, r0: 28, r1: 42, from: -110, to: 70, high: 6.4 };
const B = BEND, WIDE = B.r1 - B.r0, spot = (a, r) => [B.x + r * Math.cos(a * RAD), B.z + r * Math.sin(a * RAD)];
const whole = (a) => ss(B.from, B.from + 38, a) * ss(B.to, B.to - 30, a);   // 0 at the ends, where it has sunk; 1 round the bend
const wave = (a, k) => Math.sin(a * 0.11 + k) * 0.5 + Math.sin(a * 0.27 + 2.1 * k) * 0.3 + Math.sin(a * 0.61 + k * 3.7) * 0.2;

function bend(ground) {
  const foot = (a) => { let s = 0; for (const d of [-8, 0, 8]) for (const r of [B.r0, B.r0 + 6]) s += ground(...spot(a + d, r)); return s / 6; };
  const top = (a, t) => { const k = whole(a); return foot(a) + 0.1 + B.high * (0.25 * t + 0.75 * t * t) * k - 1.5 * (1 - k); };   // the driven face: flat below, steep above. t from 0 (inner edge) to 1
  // how far the sand lies over the slabs (under 0: it is below them): deep at the foot, thin above, and one tongue of it right over the bend
  const drift = (a, t) => { const tongue = Math.exp(-(((a - 31 - 9 * t) / 7) ** 2)); return 0.55 * ss(0.62 + 0.2 * wave(a, 1), 0.02, t) + 0.75 * tongue * (1.1 - 0.35 * t) - 0.24 + 0.05 * wave(a * 3, 4); };
  const sand = sheet(60, 24, (u, v) => { const a = B.from - 6 + (B.to - B.from + 12) * u, r = B.r0 - 7 + 31 * v, t = (r - B.r0) / WIDE, [x, z] = spot(a, r), G = ground(x, z);
    if (t < 0) return [x, G - 0.25 + (top(a, 0) + drift(a, 0) - G + 0.25) * ss(-0.5, 0, t), z];
    if (t <= 1) return [x, top(a, t) + drift(a, t), z];
    return [x, Math.max(G - 0.5, top(a, 1) - 0.2 - Math.max(0, r - B.r1 - 0.8) * (0.62 + 0.08 * wave(a, 7))), z]; });
  return { top, drift, sand };
}

// near by the slabs wear a concrete of their own, sun-yellowed and dusty (raise() below, live); from afar the plain one
const OLD = { concrete: { tint: [1.22, 1.02, 0.80], dust: 0.75, streak: 0.5, wear: 0.4, low: [0.5, 0.4], relief: 1.2 } };
function slabs(w, near, { top }) { const r = rnd(41), n = 25, rows = 4;
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const a0 = B.from + (B.to - B.from) * i / n, a1 = B.from + (B.to - B.from) * (i + 1) / n; if (whole((a0 + a1) / 2) < 0.12) continue;
    const lost = r() < (j === 3 ? 0.14 : 0.04), slip = r() < 0.12 ? 0.12 * r() : 0, tip = (r() - 0.5) * 0.07, e = 0.12; if (lost) continue;
    const c = (a, t, k) => { const q = spot(a, B.r0 + WIDE * t); return [q[0], top(a, t) - slip + tip * k, q[1]]; }, g = e / B.r1 / RAD / 2, t0 = j / rows + 0.004, t1 = (j + 1) / rows - 0.004;
    const four = [c(a0 + g, t0, 1), c(a1 - g, t0, -1), c(a1 - g, t1, -1), c(a0 + g, t1, 1)]; near.plate('concrete', four, 0.16); w.afar(() => w.plate('concrete', four, 0.16));
    if (j === 3 && r() < 0.7) w.plate('cream', [c(a0 + 0.8, 0.79, 1), c(a1 - 0.8 - 3 * r(), 0.79, -1), c(a1 - 0.8 - 3 * r(), 0.815, -1), c(a0 + 0.8, 0.815, 1)].map(([x, y, z]) => [x, y + 0.045, z]), 0.03); }
  // what is left of the rail along the top
  let was = null; for (let i = 0; i <= 34; i++) { const a = B.from + 14 + (B.to - B.from - 26) * i / 34, [x, z] = spot(a, B.r1 + 0.35), y = top(a, 1); if (whole(a) < 0.35 || r() < 0.2) { was = null; continue; } const lean = 0.35 * r() ** 3, up = [x + Math.cos(a * RAD) * lean, y + 0.95, z + Math.sin(a * RAD) * lean];
    w.tube('timber', [[x, y - 0.5, z], up], 0.07, 5); if (was) w.tube(i % 6 < 3 ? 'old cream' : 'old red', [was, r() < 0.1 ? [up[0], y + 0.1, up[2]] : up], 0.055, 5); was = up; } }

// the arch: two towers of poles and a board across, chequered once. It leans back the way the wind goes
function arch(w, x, z, turn, ground) { const X = 8, H = 6.6, r = rnd(9);
  w.at(x, ground(x, z) - 0.35, z, { ry: turn, rx: -0.13, rz: 0.055 }, () => {
    for (const k of [-1, 1]) { const at = (a, b, y) => [k * X + a * 0.5, y, b * 0.5], c = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (const [i, q] of c.entries()) { const n = c[(i + 1) % 4]; beam(w, 'timber', at(...q, -0.8), at(...q, H + 1.5), 0.14); for (let y = 0.4; y < H - 0.6; y += 1.55) { beam(w, 'timber', at(...q, y), at(...n, y + 1.45), 0.09, 0.05); w.fine(() => beam(w, 'timber', at(...q, y + 1.5), at(...n, y + 1.5), 0.09, 0.05)); } } }
    for (const y of [H, H + 1.44]) for (let i = 0; i < 4; i++) beam(w, 'timber', [-X - 0.7 + i * (X + 0.7) / 2, y + 0.06, 0.44], [-X - 0.7 + (i + 1) * (X + 0.7) / 2, y + 0.06, 0.44], 0.13); const s = 0.48, n = 35; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { if (r() < 0.09 || (i > 23 && i < 27 && j < 2)) continue; w.box((i + j) % 2 ? 'old cream' : 'black', s, s, 0.03, (i - (n - 1) / 2) * s, H + 0.04 + j * s, 0.54); }
    w.at(4.4, H - 0.9, 0.5, { rz: -1.2 }, () => { for (let j = 0; j < 3; j++) w.box(j % 2 ? 'black' : 'old cream', s, s, 0.03, 0, j * s, 0); }); });
  const c = Math.cos(turn), q = Math.sin(turn), out = (a, b) => [x + a * c + b * q, z - a * q + b * c], [px, pz] = out(-X, -5.2), [tx, tz] = out(-X, -1.4); w.tube('timber', [[px, ground(px, pz) - 0.2, pz], [tx, ground(tx, tz) + 5.6, tz]], 0.1, 6);   // the pole somebody has propped it up with
}

// the hut they timed it from: a cabin on legs with one long window; a clock with both hands down
function hut(w, x, z, turn, ground) { w.at(x, ground(x, z), z, turn, () => { one(w, 'racehut', { seen: 'cream' }); }); under(w, x, z, turn, 4.4, 3.2, 0.5); (w.stood ||= []).push({ x, z, r: 3 }); }

// a boulder with one flat face, and what was painted on it, crossed out one by one
function tally(w, x, z, turn, ground) { const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)], k = 1 + 0.09 * Math.sin(a * 5 + 1) * Math.sin(b * 4) + 0.06 * Math.sin(c * 7 + b * 5) + 0.03 * Math.sin(a * 13 + c * 11); p.setXYZ(i, a * k * 3.3, b * k * 2.3, Math.min(c * k * 2.2, 1.25 - 0.1 * b + 0.02 * Math.sin(a * 9 + b * 14))); } g.computeVertexNormals();
  w.at(x, ground(x, z) + 1.02, z, { ry: turn, rz: 0.06 }, () => { w.put('sandstone', g); w.at(0, 0, 1.28, { rx: -0.045 }, () => { [['12', -1.5, 0.55], ['41', -0.35, 0.62], ['7', 0.8, 0.6], ['88', -1.35, -0.4], ['3', -0.25, -0.35], ['26', 0.95, -0.42]].forEach(([t, a, b], i) => { word(w, 'cream', t, 0.62, a, b, 0.02 + 0.01 * (i % 2), 0.09); if (t !== '7') w.box('cream', 1.0, 0.075, 0.01, a, b + 0.28, 0.05, { rz: 0.25 - 0.09 * i }); }); }); }); (w.stood ||= []).push({ x, z, r: 4 }); }

// the sand the wind has left round its foot
const collar = (x, z, turn, ground) => sheet(28, 5, (u, v) => { const a = u * 2 * Math.PI, k = 0.72 + 0.75 * v, p = Math.cos(a) * 3.3 * k, q = Math.sin(a) * (Math.sin(a) > 0 ? 1.55 : 2.2) * k, X = x + p * Math.cos(turn) + q * Math.sin(turn), Z = z - p * Math.sin(turn) + q * Math.cos(turn); return [X, ground(X, Z) - 0.12 + (0.5 + 0.12 * Math.sin(a * 3 + 1)) * (1 - v) ** 1.6, Z]; });

export async function build(ctx, place, kit) { let made = null;
  const r = await raise(ctx, place, kit, async (w, ground, p, rest) => { const b = made = bend(ground), near = new Works({ line: w.line }); await rest(); slabs(w, near, b); await rest(); const go = Math.atan2(-0.94, 0.34);
    arch(w, -24, 50, go, ground); hut(w, -31, 31, Math.atan2(7, 19), ground);
    for (const [k, s] of [[-5.4, 'red'], [-3.1, 'cream'], [-1, 'red'], [3.3, 'mustard'], [5.6, 'red']]) put(w, 'barrel', -24 + 0.34 * k - 0.94 * 2.6, 50 + 0.94 * k + 0.34 * 2.6, k, { paint: s, lying: k === 3.3, seed: k }); w.at(-26.6, ground(-26.6, 51) + 0.93, 51, { ry: go, rz: 0.04 }, () => w.box('timber', 5.2, 0.2, 0.05, -3.2, 0, 0));
    await rest();
    // the way it came from and went to: slabs that still show, and striped posts
    const rr = rnd(5); for (let i = 0; i < 9; i++) { const d = i * 4.6 - 14, s = i % 2 ? 2 : -2.4, x = -24 - 0.94 * d + 0.34 * s, z = 50 + 0.34 * d + 0.94 * s, G = sees(w, x, z, { wide: 3.4, long: 4.2, turn: go }), cut = () => 0.2 + 1.3 * rr() ** 2, [a, b, c, e] = [cut(), cut(), cut(), cut()]; if (i === 3 || i === 6) continue;   // each a slab with its corners broken off, a hand's breadth of it above the sand at most
      near.at(x, G.y - 0.13, z, { ry: go, rx: G.rx + (rr() - 0.5) * 0.035, rz: G.rz + (rr() - 0.5) * 0.045 }, () => near.plan('concrete', [[-1.7 + a, -2.1], [1.7 - b * 0.7, -2.1], [1.7, -2.1 + b], [1.7, 2.1 - c], [1.7 - c * 0.6, 2.1], [-1.7 + e, 2.1], [-1.7, 2.1 - e * 0.8], [-1.7, -2.1 + a * 0.9]], 0.16)); }
    for (let i = 0; i < 4; i++) for (const k of [-1, 1]) { const d = 9 + i * 10, x = -24 - 0.94 * d + k * 0.34 * 8.4, z = 50 + 0.34 * d + k * 0.94 * 8.4; if (i === 2 && k > 0) continue; w.at(x, ground(x, z), z, { rz: (rr() - 0.5) * 0.24, rx: (rr() - 0.5) * 0.2 }, () => { for (let j = 0; j < 5; j++) w.cyl(j % 2 ? 'old red' : 'old cream', 0.09, 0.09, 0.36, 0, -0.3 + j * 0.36, 0, { seg: 7 }); }); }
    await rest();
    // inside the bend: a car up to its axles, and where they worked on them
    put(w, 'car', -1, 1, 2.2, { kind: 'racer', paint: 'red', sunk: 0.34 }); put(w, 'shelter', -31, 8, 0.7, {}); put(w, 'car', -30.6, 8.4, 0.75, { kind: 'racer', paint: 'sky', wheels: false }); put(w, 'tyres', -27.3, 8.6, 0, { n: 5 }); put(w, 'tyres', -26.6, 9.6, 1, { n: 3 }); put(w, 'tyre', -25.6, 11.6, 0.4); put(w, 'tyre', -8, 9, 2); put(w, 'crate', -34, 11.6, 0.3, { open: true }); put(w, 'barrel', -34.2, 5.8, 1, { paint: 'teal', open: true }); put(w, 'planks', -36.5, 14.5, 1.3, {}); put(w, 'chair', -29, 13, 0.9, { paint: 'red' }); put(w, 'sheet', -22, 3, 0.8, { paint: 'rusted' });
    { const q = rnd(19); for (const [x, z, n] of [[-30.4, 8.2, 2.4], [-28.4, 11, 1.6], [-32.8, 9.6, 1.3], [-0.6, 2.4, 1.8]]) mark(w, 'oil', x, z, n, q() * 6.28, 0.85); litter(w, -29.6, 29.2, 1); litter(w, -33.6, 13, 3); for (const [x, z] of [[-33, 32.4], [-29.2, 32.6], [-32.8, 29], [-34.6, 9.6], [-28.4, 5.6], [-31.6, 48], [-16.6, 52.4], [1.6, 2.4], [-2.6, -0.4], [27, 67.6], [33.4, 65], [4.6, 57], [-6.4, 60.4]]) tuft(w, x + q() - 0.5, z + q() - 0.5, 0.8 + 0.7 * q(), q() * 6.28); }
    // tyres stacked along where the cars came out too wide
    const many = [], q = rnd(3); for (let i = 0; i < 15; i++) for (let j = 0; j < 3 - (q() < 0.4 ? 1 : 0) - (i % 7 === 5 ? 2 : 0); j++) many.push({ x: 4 - i * 0.74 + (q() - 0.5) * 0.12, z: 56 + i * 0.27 + (q() - 0.5) * 0.12, up: 0.02 + j * 0.205, yaw: q() * 6 }); for (let i = 0; i < 8; i++) many.push({ x: 2 - q() * 12, z: 53 + q() * 3, yaw: q() * 6 }); heap(w, 'tyre', many);
    await rest(); tally(w, 30, 66, -0.42, ground); await rest(); made.collar = collar(30, 66, -0.42, ground);
    return { lamps: [{ at: [-28.6, 5.3, 37.6], power: 2.4, reach: 24 }],
      live: async (kit, S) => { const g = mergeGeometries(near.of.get('concrete')); return { group: kit.one(partOf('old-race-slabs', [{ surface: 'concrete', geometry: g }]), { shadow: S, wear: OLD }), own: [g] }; } }; }, { name: 'old_race', radius: 74, size: 1024 });
  r.tick = null;   // nothing here moves: the slabs came in by live only for their own wear, and the place may be frozen
  if (made) { const s = sandy(ctx, [made.sand, made.collar], 'old_race'), off = r.dispose; r.group.add(s.mesh); r.stats.farTris += made.sand.index.count / 3; r.stats.tris += made.sand.index.count / 3; r.dispose = () => { off(); s.own.forEach((o) => o.dispose()); };
    for (let a = B.from; a <= B.to; a += 9) for (const q of [B.r0 - 1, B.r0 + 9, B.r1 + 4]) { const [x, z] = spot(a, q); r.footprints.push({ x, z, r: 6 }); } }
  return r; }
