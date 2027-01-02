// app/home/world/areas/protos/index.js: THE PROTOS' HUB: a small round place behind the hub, for the cars from before. One drives to it through the hub, out at the back and over the bridge.
// It is made while the car turns before the eye, so what takes long is made in steps (function*), with a rest between two of them.
// What build() is given and what it returns: ../index.js. plan.js has its numbers, shapes.js its shapes. The hub's small sister: one storey of its concrete, a roof over every car, the middle open to the sky; a bay for each car, and whole with none of them there.
//   first()     its pillars open out into the roof they carry, which lies level over them and rises on ribs to the opening; a bed along each edge of it
//   sun()       the hub's fan of panels taken up on this roof, one between every two pillars. The roof under them is closed
//   green()     what grows in the beds and hangs over both edges, leaf for leaf as the hub's own garden grows it (hub/garden_leaf.js)
//   foot()      where palms, olives and low drifts stand round it: the plants of the pool round the hub (roadside/ring/beds.js)
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { partOf } from '../../kit/index.js';
import { leafedSoon } from '../../kit/green.js';
import { mayGoAll } from '../../letgo.js';
import { heightsAhead } from '../../kit/shadow.js';
import { pace } from '../aqueduct/mesh.js';
import { stand, clump, feet, hung } from '../../roadside/ring/beds.js';
import { grower, place as onRing } from '../../hub/garden_leaf.js';
import { protosPlan, roofAt, place as inWorld, BAY_R, R, ROOF, BEDS, FAN, FLOOR, BLOCK, LIGHTS } from './plan.js';
import { nameBoards } from './names.js';
import { buildStage, stageLamps } from './stage.js';   // the stage in the middle, where there is a car for it (cars.stage: its name)
import { hallSpeakers } from '../../hub/speakers.js';
import { beamOf, blade, greens, ringIn, ringOf, slabs, post, bridge, lay } from './shapes.js';

const TAU = 2 * Math.PI, NIGHT = { power: 3.2, night: true };

// ---- what stands round the floor ----
const top = (r) => 0.55 + (r < ROOF.bend ? (ROOF.up - 0.15) * (ROOF.bend - r) / (ROOF.bend - BEDS.in.r0) : 0);   // the roof's upper side over its underside at the pillars
function* first(add, P) {
  const { under, in: r0, out: r1, deep, bend, up, gap } = ROOF, y = P.top + under, outline = (t) => { const k = Math.max(0, (t - 0.15) / 0.85) ** 2.4; return [-0.62 - 2.9 * k, 0.62 + 1.7 * k, 0.42 + 0.1 * t + 0.35 * k]; };
  const rise = (q) => roofAt(P, q) - y, foot = bend + 1, rib = (a) => { const t = 0.12, prof = [[foot, -0.62], [bend - 0.6, -0.5], [r0 + 0.7, rise(r0 + 0.7) - 0.14], [r0 + 0.7, rise(r0 + 0.7) + t], [bend, t], [foot, t]]; add('cast', lay(beamOf(prof, 0.62, 0.3), 0, y, 0, { ry: -a })); };
  for (const { a, x, z, gate } of P.pillars) { add('pillar', lay(post(under + 0.04, gate ? (t) => { const o = outline(t); return [o[0] - 0.3, o[1] + 0.3, o[2] + 0.3]; } : outline), x, P.top, z, { ry: -a })); rib(a); yield; }
  // the roof, with a bed along its outer edge and one along the opening, and a gap over the way in
  const a0 = Math.PI + gap, a1 = Math.PI + TAU - gap, lip = y + up, { out: O, in: I } = BEDS;
  add('cast', yield* ringIn([[r1 - 0.5, y], [r1 - 0.06, y + 0.12], [r1, y + 0.2], [r1, y + deep - 0.05], [r1 - 0.05, y + deep], [O.r1 + 0.05, y + deep], [O.r1, y + deep - 0.05], [O.r1, y + O.y - 0.1], [O.r0, y + O.y - 0.1], [O.r0, y + 1.1], [O.r0 - 0.04, y + 1.14], [O.r0 - 0.2, y + 1.14], [O.r0 - 0.2, y + 0.55], [bend, y + 0.55],
    [I.r1 + 0.2, y + top(I.r1 + 0.2)], [I.r1 + 0.2, y + up + 0.62], [I.r1 + 0.04, y + up + 0.62], [I.r1, y + up + 0.58], [I.r1, y + I.y - 0.1], [I.r0, y + I.y - 0.1], [I.r0, lip + 0.6], [I.r0 - 0.05, lip + 0.65], [r0 + 0.05, lip + 0.65], [r0, lip + 0.6], [r0, lip + 0.1], [r0 + 0.1, lip], [bend, y], [r1 - 0.5, y]], 120, a0, a1, (q, h, z, u) => [u < -0.5 ? 0.8 : 1, 0, 0]));
  for (const B of [O, I]) { yield; add('bed', ringOf([[B.r1, y + B.y], [B.r0, y + B.y]], 120, a0, a1)); const w = 0.14 / B.r0; for (const a of [a0 + 0.002, a1 - 0.002 - w]) add('cast', ringOf([[B.r1 - 0.01, y + B.y - 0.09], [B.r1 - 0.01, y + B.y + 0.14], [B.r0 + 0.01, y + B.y + 0.14], [B.r0 + 0.01, y + B.y - 0.09], [B.r1 - 0.01, y + B.y - 0.09]], 2, a, a + w)); }
  add('ring', ringOf([[I.r0 + 0.2, y + rise(I.r0 + 0.2) - 0.012], [I.r0 + 0.32, y + rise(I.r0 + 0.32) - 0.012]], 120, a0 + 0.02, a1 - 0.02));   // a line of light under the opening's edge, as the hub has one
}
function* sun(add, P) {
  const { r0, r1, y0, y1, cover, posts } = FAN, { n, under } = ROOF, y = P.top + under, half = (r) => r * Math.PI / n * cover, at = (r) => y0 + (y1 - y0) * (r - r0) / (r1 - r0);
  for (let i = 1; i < n; i++) { const a = Math.PI + TAU * i / n, B = blade({ r0, r1, y0, y1, half }), on = (g) => lay(g, 0, y, 0, { ry: -a }); add('glass', on(B.glass)); add('steel', on(B.frame));
    const beam = beamOf([[r0 + 0.1, at(r0 + 0.1) - 0.2], [r1 - 0.1, at(r1 - 0.1) - 0.2], [r1 - 0.1, at(r1 - 0.1) - 0.002], [r0 + 0.1, at(r0 + 0.1) - 0.002]], 0.05, 0.05); add('steel', on(beam));
    for (const r of posts) add('steel', on(ringOf([[0.055, top(r) - 0.02], [0.055, at(r) - 0.15]], 10).translate(r, 0, 0))); yield; }
}
function* green(P) {
  const G = grower(47), { r, V3 } = G, { gap, under, out, in: inner, deep, up } = ROOF, y = P.top + under, end = 0.03, from = Math.PI + gap + end, to = Math.PI + TAU - gap - end, sector = (a) => Math.min(7, Math.floor((a - from) / (to - from) * 8)), lush = (s) => 0.55 + 0.45 * Math.sin(s * 0.37 + r() * 0.3) * Math.sin(s * 0.13 + 1.7);
  const walk = function* (R, step, f) { let k = 0; for (let a = from; a < to; a += step * (0.7 + r() * 0.6) / R) { G.into(sector(a)); f(a, a * R); if (++k % 3 === 0) yield; } };
  const shrubs = (B, { big = 1, high = 1, step = 1.05 }) => { const R = (B.r0 + B.r1) / 2, w = B.r1 - B.r0; return walk(R, step, (a, s) => { if (r() > 0.8 + 0.2 * lush(s)) return; const M = onRing(a, R, y + B.y), kind = r() < 0.5 ? 0 : r() < 0.6 ? 2 : 1;
    if (kind === 1) return G.grass(M, V3(0, 0, (r() - 0.5) * w * 0.7), Math.round(26 + r() * 18), big);
    for (let b = 1 + Math.floor(r() * 2.5); b > 0; b--) { const rx = 0.45 + r() * 0.5, ry = (0.4 + r() * 0.5) * high, rz = Math.min(0.32 + r() * 0.25, w * 0.6), size = (kind === 2 ? 0.2 : 0.17) * big; G.blob(M, V3((r() - 0.5) * 0.9, (0.3 + r() * 0.4) * high, (r() - 0.5) * (w - rz) * 0.9), rx, ry, rz, kind, size, Math.round(90 * rx * ry / size * 1.0), 0); } }); };
  // over the lip and down its face. way: 1 on the far side from the middle, -1 toward it
  const hang = (R, lipY, way, step, most, size, bunch) => walk(R, step, (a, s) => { if (r() > lush(s * 0.8 + 3 + way) + 0.2) return; const M = onRing(a, R, 0), z = -way; for (let q = 1 + Math.floor(r() * bunch); q > 0; q--) { const l = 0.35 + r() ** 1.3 * most, o = (r() - 0.5) * 0.5, w = (r() - 0.5) * 0.3, pts = [V3(o, lipY - 0.12, z * -0.5), V3(o, lipY + 0.06, z * -0.14), V3(o + w * 0.3, lipY - 0.02, z * 0.08)];
    for (let k = 1; k <= 4; k++) pts.push(V3(o + w * (0.3 + k * 0.25) + (r() - 0.5) * 0.08, lipY - l * k / 4, z * (0.09 + 0.02 * k * r()))); G.strand(M, pts, r() < 0.65 ? 2 : 0, size * (0.9 + r() * 0.4), size * 0.62); } });
  yield* shrubs(BEDS.out, { big: 1.2 }); yield* shrubs(BEDS.in, { high: 0.75 });
  yield* hang(out, y + deep, 1, 0.55, 2.7, 0.18, 5); yield* hang(inner, y + up + 0.65, -1, 0.5, 1.7, 0.14, 4);   // the inner ones end well over a car, and over the camera that goes round it
  return [...G.groups.values()].filter((l) => l.length);
}
// places in the world. free(a): how far round from the way in; the pool round the hub's foot lies on that side
function foot(P, land) {
  let s = 0x51ed; const R0 = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, out = { palm: [], tree: [], shrub: [], grass: [] }, wet = P.foot.r1 + P.foot.wall;
  const put = (kind, a, r, scale, y = null) => { const [x, z] = inWorld(P, r * Math.cos(a), r * Math.sin(a)); if (y === null && (Math.hypot(x, z) < wet + 1.2 || r < R + 0.9)) return; out[kind].push({ x, y: y === null ? land.at(x, z) : y, z, yaw: R0() * TAU, scale, tone: kind === 'palm' ? [0.86 + 0.14 * R0(), hung(x, z)] : [R0(), R0()] }); };
  const N = 13; for (let i = 0; i < N; i++) { const a = -2.25 + 4.5 * i / (N - 1); if (i % 4 !== 2) put('palm', a, R + 3.4 + R0() * 0.6, 0.8 + R0() * 0.26); }
  const along = R + 1.2; for (let q = -2.35 * along; q < 2.35 * along; q += 4 + R0() * 7) clump(R0, (kind, t, r, k) => put(kind, t / along, r, k), [q, along + 1.6 + R0() * 2.2], { shrubs: 6 + Math.floor(R0() * 4), grass: 4, wide: 3.2 });
  const { gap, n, under } = ROOF, bed = BEDS.out; for (let i = 2; i < n - 1; i += 2) { const a = Math.PI + TAU * (i + 0.3 * (R0() - 0.5)) / n; if (Math.abs(a - Math.PI) > gap + 0.1) put('tree', a, (bed.r0 + bed.r1) / 2, 0.46 + R0() * 0.16, P.top + under + bed.y - 0.03); }   // small olives in the roof's outer bed
  const [mx, mz] = inWorld(P, 0, 0); return feet(out, land, (x, z) => Math.hypot(x, z) > wet + 1.2 && Math.hypot(x - mx, z - mz) > R + 0.9);
}

export async function build(ctx, _, kit) {
  const group = new THREE.Group(); group.name = 'protos'; if (!kit || ctx.hubBack == null) return { group, footprints: [], dispose() {} };
  const cars = (ctx.scene && ctx.scene.userData.protos) || { names: [], stand() {}, shown() {} }, P = protosPlan({ edge: ctx.hubEdge, back: ctx.hubBack, ...(cars.names.length ? { cars: cars.names.length } : {}) }), of = {}, own = [], put = (s, g) => (of[s] = of[s] || []).push(g), turn = new THREE.Matrix4().makeRotationY(-P.a), out = new THREE.Matrix4().makeTranslation(P.c, 0, 0);
  const add = (s, g) => put(s, g.applyMatrix4(out)), floor = 'cast', rest = pace(ctx.breathe, 2), through = async (steps) => { let s; while (!(s = steps.next()).done) await rest(); return s.value; };
  // ---- the steps and the floor ----
  const [s0, s1, s2] = P.steps; add(floor, await through(ringIn([[s0.r, -0.5], [s0.r, s0.y - 0.03], [s0.r - 0.03, s0.y], [s1.r, s0.y], [s1.r, s1.y - 0.03], [s1.r - 0.03, s1.y], [s2.r, s1.y], [s2.r, s2.y - 0.05]], 144))); await rest(); add('bed', ringOf([[s2.r - 0.01, P.top - 0.05], [0.01, P.top - 0.05]], 96)); await rest();
  for (const [i, [a, n]] of FLOOR.entries()) { add(floor, await through(slabs(a, i + 1 < FLOOR.length ? FLOOR[i + 1][0] : s2.r, P.top, n, i + 3, { wander: 0.004, joint: 0.03 }))); await rest(); }
  await through(first(add, P)); await through(sun(add, P));
  // ---- the bays: a low round stone for the car, and behind it a block for its name ----
  for (const b of P.bays) { const a = Math.atan2(b.z, b.x), at = (g) => lay(g, b.x, P.top, b.z); add('cast', at(ringOf([[BAY_R, -0.1], [BAY_R, 0.1], [BAY_R - 0.06, 0.16], [0.01, 0.16]], 72))); add('ring', at(ringOf([[BAY_R - 0.22, 0.166], [BAY_R - 0.3, 0.166]], 72)));
    const k = BLOCK.out; add('cast', lay(post(BLOCK.high, (t) => [-0.42 + 0.26 * t, 0.42, 1.35 - 0.02 * t], 4), b.x + k * Math.cos(a), P.top, b.z + k * Math.sin(a), { ry: -a })); await rest(); }
  for (const [s, list] of Object.entries(hallSpeakers(P))) for (const g of list) add(s, g);   // the song of the hub plays on in here (sound/speakers.js)
  { const B = bridge(P); put('cast', B.deck); put('cast', B.sides); put('line', B.line); put('steel', B.sill); } await ctx.breathe();

  const at = (x, z, y = 0) => { const [X, Z] = inWorld(P, x, z); return [X, y, Z]; }, mid = at(-9, 0, 1), OVER = Math.min(7, P.bays.length), FEET = Math.min(P.bays.length + 1, 8 - OVER) /* with few plates one between every two, where no other lamp reaches. With the bridge's two that is ten at most: the kit takes twelve, and two are left for what stands in the middle */, under0 = roofAt(P, LIGHTS.hung), lowered = (x, z) => (P.pillars.some((p) => Math.abs(z * Math.cos(p.a) - x * Math.sin(p.a)) < 0.75 && x * p.x + z * p.z > 0) ? 0.24 : 0), hung = P.bays.slice(0, OVER).map((b) => { const a = Math.atan2(b.z, b.x); return [LIGHTS.hung * Math.cos(a), LIGHTS.hung * Math.sin(a)]; }), low = Array.from({ length: FEET }, (_, i) => { const t = Math.PI + TAU * (i + 0.5) / FEET; return [LIGHTS.low * Math.cos(t), LIGHTS.low * Math.sin(t)]; }),
    lamps = [...low.map(([x, z]) => ({ at: at(x, z, P.top + 0.7), power: 6.5, reach: 17 })), ...hung.map(([x, z]) => ({ at: at(x, z, under0 - lowered(x, z) - 0.5), power: 6.5, reach: 14 })), ...[-1, 1].map((s) => ({ at: at(-P.c + P.bridge.up + 3, s * 4.9, 0.7), power: 1.3, reach: 7 })), ...(cars.stage ? stageLamps(P).map(([x, y, z, power, reach]) => ({ at: at(x, z, y), power, reach })) : [])];
  for (const [x, z] of low) { await rest(); const g = ringOf([[0.24, P.top + 0.03], [0.01, P.top + 0.03]], 20); put('ring', lay(g, x, 0, z).applyMatrix4(out)); const f = ringOf([[0.34, P.top - 0.05], [0.34, P.top + 0.04], [0.24, P.top + 0.04], [0.24, P.top + 0.02]], 20); put('cast', lay(f, x, 0, z).applyMatrix4(out)); }   // lamps let into the floor, at the feet of what stands round it
  for (const [x, z] of hung) { await rest(); const y = under0 - lowered(x, z) - 0.06; put('ring', lay(ringOf([[0.01, y - 0.05], [0.26, y - 0.05]], 24), x, 0, z).applyMatrix4(out)); put('cast', lay(ringOf([[0.26, y - 0.06], [0.33, y - 0.06], [0.33, y + 0.2]], 24), x, 0, z).applyMatrix4(out)); }   // and one under the roof before each car, or under the rib where one runs there
  { const { off, from, to, n } = LIGHTS.way; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const x = -from + (from - to) * i / (n - 1); put('ring', lay(ringOf([[0.09, P.top + 0.022], [0.01, P.top + 0.022]], 16), x, 0, s * off).applyMatrix4(out)); put('cast', lay(ringOf([[0.13, P.top - 0.05], [0.13, P.top + 0.026], [0.09, P.top + 0.026], [0.09, P.top + 0.015]], 16), x, 0, s * off).applyMatrix4(out)); } await rest(); }   // the bridge's two lines of light go on over the floor and lead to the middle
  const S = kit.shadow({ center: mid, radius: R + 21, size: 2048, lamps });
  const merged = function* (list) { const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 4]]) { const a = new Float32Array(list.reduce((q, e) => q + e.attributes[k].count * n, 0)); let i = 0; for (const e of list) { yield; a.set(e.attributes[k].array, i); i += e.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, n)); } own.push(g); yield; return g.applyMatrix4(turn); };
  const pale = { as: 'concrete', tint: [1.16, 1.32, 1.5], streak: 0.5, dust: 0.28, stain: 'water', low: [0.5, 0.35] }, leaf = (tint) => ({ as: 'painted', tint, rust: 0, wear: 0, metal: 0, rough: 0.25, dust: 0.12, streak: 0, low: [0, 0], relief: 0, twoSided: true });
  const WEAR = { cast: pale, soffit: { ...pale, tint: [0.98, 1.38, 1.98], streak: 0, dust: 0 }, pillar: { ...pale, tint: [1.08, 1.34, 1.66] }, back: { as: 'painted', tint: [0.2, 0.34, 0.56], rust: 0, wear: 0, dust: 0, streak: 0, low: [0, 0] }, bed: { as: 'sand', tint: [0.3, 0.28, 0.27] }, glass: { as: 'painted', tint: [0.035, 0.05, 0.085], rough: -0.45, metal: 0.2, rust: 0, wear: 0, dust: 0, streak: 0.05, low: [0, 0], relief: 0.05 }, steel: { as: 'painted', dust: 0.05, tint: [0.42, 0.45, 0.48], metal: 0.4, rust: 0, wear: 0.1, streak: 0.2, low: [0, 0] }, front: { as: 'painted', tint: [0.1, 0.1, 0.105], metal: 0.2, rust: 0, wear: 0.05, dust: 0.05, streak: 0, low: [0, 0] } /* the speakers' */, deep: leaf([0.075, 0.13, 0.045]), pale: leaf([0.17, 0.23, 0.08]) };
  // what looks down is a surface of its own: the sand throws its red up at it, and the hub's concrete is grey there
  const under = (g, yes) => { const n = g.attributes.normal, q = new THREE.BufferGeometry(), keep = []; for (let i = 0; i < n.count; i += 3) if ((n.getY(i) + n.getY(i + 1) + n.getY(i + 2) < -1.5) === yes) keep.push(i, i + 1, i + 2); for (const k of ['position', 'normal', 'uv', 'color']) { const { array, itemSize } = g.attributes[k], a = new Float32Array(keep.length * itemSize); keep.forEach((v, i) => { for (let c = 0; c < itemSize; c++) a[i * itemSize + c] = array[v * itemSize + c]; }); q.setAttribute(k, new THREE.BufferAttribute(a, itemSize)); } return q; };
  for (const [s, to] of [['cast', 'soffit'], ['steel', 'back']]) { const all = of[s]; of[s] = []; of[to] = []; for (const g of all) { of[s].push(under(g, false)); of[to].push(under(g, true)); await rest(); } }
  let tris = 0; for (const s of Object.keys(of)) { const g = await through(merged(of[s])); await rest(); tris += g.attributes.position.count / 3; if (WEAR[s]) group.add(kit.one(partOf(`protos-${s}`, [{ surface: s, geometry: g }]), { shadow: S, wear: WEAR, ...(s === 'bed' ? { cast: false } : {}) })); else { const m = new THREE.Mesh(g, kit.glow([1, 0.76, 0.46], NIGHT)); m.userData.noShadow = true; m.name = `protos-${s}`; group.add(m); } await ctx.breathe(); }
  if (cars.names.length) { const B = nameBoards(P, cars.names, ctx.light.U.night); own.push(B); B.mesh.geometry.applyMatrix4(out).applyMatrix4(turn); group.add(B.mesh); }
  if (cars.stage) { const T = await buildStage(P, cars.stage, { kit, shadow: S, night: ctx.light.U.night, rest }); own.push(T); group.add(T.group); await ctx.breathe(); }
  // ---- what grows on it, an eighth of the way round to a piece, and round its foot ----
  for (const rows of await through(green(P))) { const mid = [0, 1, 2].map((k) => rows.reduce((q, l) => q + l[k], 0) / rows.length); for (const l of rows) for (let k = 0; k < 3; k++) l[k] -= mid[k]; const G = await through(greens(rows)); tris += rows.length * 2;
    for (const g of Object.values(G)) { own.push(g); g.applyMatrix4(turn); await rest(); } const [mx, mz] = inWorld(P, mid[0], mid[2]); const part = partOf('protos-green', Object.entries(G).map(([surface, geometry]) => ({ surface, geometry }))); for (const { geometry } of part.prims) await leafedSoon(geometry, rest); group.add(mayGoAll(kit.many(part, [{ x: mx, y: mid[1], z: mz, yaw: 0, scale: 1 }], { thin: true, shadow: S, wear: WEAR }))); await ctx.breathe(); }
  const plants = await stand(foot(P, ctx.land), { kit, TSL: ctx.TSL, land: ctx.land, breathe: ctx.breathe, shadow: S }, { name: 'protos-foot' }); group.add(plants.group);
  const cell = 1, heightAt = await heightsAhead((x, z) => ctx.land.at(x, z), S.center.x, S.center.z, S.radius, cell, rest); await ctx.breathe(); const l0 = P.bridge.from, l1 = P.c - R;
  group.add(S.ground(heightAt, kit.light, { step: cell, feet: [{ x: mid[0] + 9 * Math.cos(P.a), z: mid[2] + 9 * Math.sin(P.a), r: R }] }));
  const [bx, bz] = [(l0 + l1) / 2 * Math.cos(P.a), (l0 + l1) / 2 * Math.sin(P.a)], c = [P.c * Math.cos(P.a), P.c * Math.sin(P.a)];
  // ball: the round place as the eye in the hub sees it. Its row is the hub's own middle, and an eye that stands in what comes in can only be shown it as it looks
  return { group, ball: { x: c[0], y: P.top + 4, z: c[1], r: R + 5 }, footprints: [{ x: c[0], z: c[1], r: R + 5 }, { x: bx, z: bz, r: (l1 - l0) / 2 + 1 }], 
    // it is ready: its cars are read (protocars.js), and stand there to be seen from when it is. Each stands on its plate with its nose to the middle
    shown() { cars.shown(); }, built() { const m = inWorld(P, 0, 0); cars.stand(P.bays.map((b) => { const [x, z] = inWorld(P, b.x, b.z); return { x, y: P.top + 0.16, z, yaw: Math.atan2(m[0] - x, m[1] - z) }; })); },
    dispose() { plants.dispose(); own.forEach((g) => g.dispose()); }, stats: { tris, bays: P.bays.length } };
}
