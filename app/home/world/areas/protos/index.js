// app/home/world/areas/protos/index.js: THE PROTOS' HUB: a small round place behind the hub, for the cars from before. One drives to it through the hub, out at the back and over the bridge.
// What build() is given and what it returns: ../index.js. plan.js has its numbers, shapes.js its shapes. It is open to the sky, a bay for each car, and whole with none of them there.
//   LOOK 'stones'   a ring of standing stones with stones laid across, as old as the canyon; toward the desert some have broken off, and the view comes in there
//   LOOK 'first'    the hub's own grandfather: one storey of old concrete, its pillars opening out into the roof they carry
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { partOf } from '../../kit/index.js';
import { protosPlan, place as inWorld, LOOK, BAY_R, R } from './plan.js';
import { stone, ringOf, slabs, post, bridge, lay, some } from './shapes.js';

const LAMPS = 18, TAU = 2 * Math.PI, NIGHT = { power: 3.2, night: true };

// ---- what stands round the floor ----
const STONES = { r: 20.7, n: 24, h: 5.3, w: 2.95, d: 1.7, lintel: 1.15, broken: { 10: 2.5, 12: 1.5, 13: 3.6 } };   // broken: which have lost their heads, and how high they still stand
function stones(add, P) {
  const { r, n, h, w, d, lintel, broken } = STONES, at = (i) => Math.PI + TAU * i / n;   // number 0 would stand in the way in, and there is none
  for (let i = 1; i < n; i++) { const a = at(i), s = i * 3 + 1, door = i === 1 || i === n - 1, tall = door ? 8.2 : h + 0.12 * (some(s) - 0.5), top = broken[i], hi = top || tall;
    const g = stone(w * (door ? 1.05 : 0.92 + 0.16 * some(s, 2)), hi + 0.35, d * (door ? 1.25 : 0.9 + 0.25 * some(s, 3)), s, { taper: door ? 0.16 : 0.04 + 0.12 * some(s, 6), low: top ? 1.1 : 0 });
    add('stone', lay(g, r * Math.cos(a), P.top - 0.35, r * Math.sin(a), { ry: Math.PI / 2 - a + 0.05 * (some(s, 4) - 0.5), rx: door ? 0.03 : 0.02 * (some(s, 5) - 0.5) })); }
  for (let i = 1; i + 1 < n; i++) { if (i === 1 || i + 1 === n - 1 || broken[i] || broken[i + 1]) continue; const a = (at(i) + at(i + 1)) / 2, s = i * 5 + 2, R0 = r * Math.cos(Math.PI / n);
    add('stone', lay(stone(TAU * r / n * 1.0, lintel * (0.92 + 0.16 * some(s)), d * 1.12, s, { taper: 0.03, round: 24, rough: 0.7, breaks: 4 }), R0 * Math.cos(a), P.top + h - 0.1, R0 * Math.sin(a), { ry: Math.PI / 2 - a, rz: 0.012 * (some(s, 1) - 0.5) })); }
  // what has come down lies where it fell, outside
  add('stone', lay(stone(4.6, 1.1, 1.7, 91), 27.6, -0.3, 3.4, { ry: 1.1, rz: 0.05 })); add('stone', lay(stone(2.4, 1.3, 1.6, 92), 28.6, -0.35, -4.4, { ry: 0.4, rx: 0.2 })); add('stone', lay(stone(1.3, 0.8, 1.0, 93), 26.6, -0.2, -1.6, { ry: 2 }));
}
const FIRST = { r: 20.4, n: 18, under: 4.3, in: 15.9, out: 23.3, deep: 1.25 };
function first(add, P) {
  const { r, n, under, in: r0, out: r1, deep } = FIRST, y = P.top + under, outline = (t) => { const k = Math.max(0, (t - 0.15) / 0.85) ** 2.4; return [-0.62 - 2.9 * k, 0.62 + 1.7 * k, 0.42 + 0.1 * t + 0.35 * k]; };
  for (let i = 0; i < n; i++) { const a = Math.PI + TAU * (i + 0.5) / n, near = i === 0 || i === n - 1; if (near) continue; add('cast', lay(post(under + 0.04, outline), r * Math.cos(a), P.top, r * Math.sin(a), { ry: -a })); }
  for (const s of [-1, 1]) { const a = Math.PI + s * 0.262; add('cast', lay(post(under + 0.04, (t) => { const o = outline(t); return [o[0] - 0.3, o[1] + 0.3, o[2] + 0.3]; }), r * Math.cos(a), P.top, r * Math.sin(a), { ry: -a })); }
  // the roof: thick, its rim turned up for a bed, open in the middle, and with a gap over the way in
  const g = 0.2, a0 = Math.PI + g, a1 = Math.PI + TAU - g; add('cast', ringOf([[r1 - 0.5, y], [r1 - 0.06, y + 0.12], [r1, y + 0.2], [r1, y + deep - 0.05], [r1 - 0.05, y + deep], [r1 - 0.35, y + deep], [r1 - 0.4, y + deep - 0.05], [r1 - 0.4, y + 0.62], [r0 + 0.35, y + 0.62], [r0 + 0.35, y + 0.8], [r0 + 0.3, y + 0.85], [r0 + 0.05, y + 0.85], [r0, y + 0.8], [r0, y + 0.1], [r0 + 0.1, y], [r1 - 0.5, y]], 120, a0, a1));
}

export async function build(ctx, _, kit) {
  const group = new THREE.Group(); group.name = 'protos'; if (!kit || ctx.hubBack == null) return { group, footprints: [], dispose() {} };
  const P = protosPlan({ edge: ctx.hubEdge, back: ctx.hubBack }), of = {}, own = [], put = (s, g) => (of[s] = of[s] || []).push(g), turn = new THREE.Matrix4().makeRotationY(-P.a), out = new THREE.Matrix4().makeTranslation(P.c, 0, 0);
  const add = (s, g) => put(s, g.applyMatrix4(out)), old = LOOK === 'stones', floor = old ? 'paving' : 'cast';
  // ---- the steps and the floor ----
  const [s0, s1, s2] = P.steps; add(floor, ringOf([[s0.r, -0.5], [s0.r, s0.y - 0.03], [s0.r - 0.03, s0.y], [s1.r, s0.y], [s1.r, s1.y - 0.03], [s1.r - 0.03, s1.y], [s2.r, s1.y], [s2.r, s2.y - 0.05]], 144)); add('bed', ringOf([[s2.r - 0.01, P.top - 0.05], [0.01, P.top - 0.05]], 96));
  for (const [i, [a, b, n]] of (old ? [[21.2, s2.r, 60], [18.8, 21.2, 47], [16.2, 18.8, 42], [13.4, 16.2, 34], [10.6, 13.4, 27], [7.8, 10.6, 20], [5, 7.8, 14], [2.2, 5, 8], [0.02, 2.2, 3]] : [[16, s2.r, 36], [8, 16, 18], [0.02, 8, 9]]).entries()) { add(floor, slabs(a, b, P.top, n, i + 3, { turn: old ? some(i) : 0, wander: old ? 0.014 : 0.004, joint: old ? 0.055 : 0.03 })); await ctx.breathe(); }
  (old ? stones : first)(add, P); await ctx.breathe();
  // ---- the bays: a low round stone for the car, and behind it a block for its name ----
  for (const b of P.bays) { const a = Math.atan2(b.z, b.x), at = (g) => lay(g, b.x, P.top, b.z); add('cast', at(ringOf([[BAY_R, -0.1], [BAY_R, 0.1], [BAY_R - 0.06, 0.16], [0.01, 0.16]], 72))); add('ring', at(ringOf([[BAY_R - 0.22, 0.166], [BAY_R - 0.3, 0.166]], 72)));
    const k = BAY_R + 1.0; add('cast', lay(post(1.05, (t) => [-0.42 + 0.26 * t, 0.42, 1.35 - 0.02 * t], 4), b.x + k * Math.cos(a), P.top, b.z + k * Math.sin(a), { ry: -a })); }
  { const B = bridge(P); put('cast', B.deck); put('cast', B.sides); put('line', B.line); } await ctx.breathe();

  const at = (x, z, y = 0) => { const [X, Z] = inWorld(P, x, z); return [X, y, Z]; }, mid = at(-9, 0, 1), FEET = 10, low = Array.from({ length: FEET }, (_, i) => { const t = Math.PI + TAU * (i + 0.5) / FEET; return [LAMPS * Math.cos(t), LAMPS * Math.sin(t)]; }),
    lamps = [...low.map(([x, z]) => ({ at: at(x, z, P.top + 0.7), power: 3.4, reach: 11 })), ...[-1, 1].map((s) => ({ at: at(-P.c + P.bridge.up + 3, s * 4.9, 0.7), power: 1.3, reach: 7 }))];
  for (const [x, z] of low) { const g = ringOf([[0.24, P.top + 0.03], [0.01, P.top + 0.03]], 20); put('ring', lay(g, x, 0, z).applyMatrix4(out)); const f = ringOf([[0.34, P.top - 0.05], [0.34, P.top + 0.04], [0.24, P.top + 0.04], [0.24, P.top + 0.02]], 20); put('cast', lay(f, x, 0, z).applyMatrix4(out)); }   // lamps let into the floor, at the feet of what stands round it
  const S = kit.shadow({ center: mid, radius: 46, size: 2048, lamps });
  const merged = (list) => { const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 4]]) { const a = new Float32Array(list.reduce((q, e) => q + e.attributes[k].count * n, 0)); let i = 0; for (const e of list) { a.set(e.attributes[k].array, i); i += e.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, n)); } own.push(g); return g.applyMatrix4(turn); };
  const WEAR = { stone: { as: 'sandstone', tint: [0.62, 0.86, 1.02], dust: 0.45, streak: 0.4, wear: 0.5, low: [0.9, 0.35] }, paving: { as: 'sandstone', tint: [0.36, 0.46, 0.52], dust: 0.1, wear: 0.3, relief: 0.35, rough: 0.12 }, cast: { as: 'concrete', tint: old ? [0.8, 0.74, 0.67] : [0.74, 0.65, 0.55], streak: 0.35, dust: 0.3, low: [0.5, 0.35] }, bed: { as: 'sand', tint: [0.3, 0.28, 0.27] } };
  let tris = 0; for (const s of Object.keys(of)) { const g = merged(of[s]); tris += g.attributes.position.count / 3; if (WEAR[s]) group.add(kit.one(partOf(`protos-${s}`, [{ surface: s, geometry: g }]), { shadow: S, wear: WEAR, ...(s === 'bed' ? { cast: false } : {}) })); else { const m = new THREE.Mesh(g, kit.glow([1, 0.76, 0.46], NIGHT)); m.userData.noShadow = true; m.name = `protos-${s}`; group.add(m); } await ctx.breathe(); }
  const heightAt = (x, z) => ctx.land.at(x, z), l0 = P.bridge.from, l1 = P.c - R;
  group.add(S.ground(heightAt, kit.light, { feet: [{ x: mid[0] + 9 * Math.cos(P.a), z: mid[2] + 9 * Math.sin(P.a), r: R }] }));
  const [bx, bz] = [(l0 + l1) / 2 * Math.cos(P.a), (l0 + l1) / 2 * Math.sin(P.a)], c = [P.c * Math.cos(P.a), P.c * Math.sin(P.a)];
  return { group, footprints: [{ x: c[0], z: c[1], r: R + 5 }, { x: bx, z: bz, r: (l1 - l0) / 2 + 1 }], dispose() { own.forEach((g) => g.dispose()); }, stats: { tris, bays: P.bays.length, look: LOOK } };
}
