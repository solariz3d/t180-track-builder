// app/home/world/areas/lookout/index.js: THE CAR PARK AT THE MOUNTAIN ROAD'S TOP: gravel from the road's edge out to a low wall of rough stone before the drop, and a log before it
// for each car's wheels, noses to the view. What build() is given and what it returns: ../index.js. It lies on the outside of the bend where the two roads of outside/mountain_line.js meet end to
// end, as wide as they ask the ground to be there (`wider`), so it follows them wherever they are laid. Its place is mountain_line.js PARK. It wears what the stops wear.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { ROADS, BAY } from '../../outside/network.js';
import { toLocal, toWorld } from '../plan.js';
import { Works, dressSoon } from '../stops/parts.js';
import { put, standing } from '../../props/index.js';
import { one } from '../mine/line.js';

const RAISE = 0.0006, LIFT = 0.04, VERGE = 1.6, LEAST = 3, WITHIN = 90, IN = 1, STONE = 0.95, WALL = [0.42, 0.24], THICK = 0.5, FOOT = 0.35;   // the roads are lifted toward the eye by so much a metre (landdraw.js roadLift), and this with them; m: the ground past the tar that is the road's own; no gravel where the ground is not this much wider, or so far from the place itself: the road's hairpins are widened too; the wall's middle in from the level ground's edge; a stone's length, the heights of its two courses, how thick, how deep it stands
const some = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

export async function build(ctx, place, kit) {
  const group = new THREE.Group(); if (!kit) return { group, footprints: [], dispose() {} };
  const [up, back] = ['the mountain road', 'lookout, the way back'].map((n) => ROADS.find((r) => r.name === n)), w = new Works({ plain: true }), half = up.w / 2; w.stands = [];
  // the bend's outside, from where the ground begins to widen to where it is narrow again. at(o): o metres out from the road's middle, own frame; y: the tar's edge there
  const rows = [up, back].flatMap((R, k) => R.p.map((q, i) => ({ R, i, k })).slice(k ? 1 : 0)).filter(({ R, i }) => R.wider[i] > LEAST && Math.hypot(R.p[i][0] - place.x, R.p[i][1] - place.z) < WITHIN).map(({ R, i }) => { const a = R.p[Math.max(0, i - 1)], b = R.p[Math.min(R.p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), out = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], p = R.p[i];
    return { wide: half + VERGE + R.wider[i] - IN, y: R.y[i] + half * (R.lean[i] - Math.max(0, 0.02 - Math.abs(R.lean[i]))) - place.y + LIFT, at: (o) => toLocal(place, p[0] + out[0] * o, p[1] + out[1] * o) }; });
  const V = ([x, z], y) => new THREE.Vector3(x, y, z), tar = []; for (let i = 0; i + 1 < rows.length; i++) { const a = rows[i], b = rows[i + 1], q = [V(a.at(half - 0.1), a.y), V(b.at(half - 0.1), b.y), V(b.at(b.wide - THICK / 2), b.y), V(a.at(a.wide - THICK / 2), a.y)], n = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])); if (n.y < 0) tar.push(q[0], q[3], q[2], q[0], q[2], q[1]); else tar.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  { const g = new THREE.BufferGeometry().setFromPoints(tar); g.computeVertexNormals(); w.put('gravel', g); } await ctx.breathe();

  // along the wall's own line, whose metres are not the road's
  const line = rows.map((r) => ({ p: r.at(r.wide), y: r.y, r })), run = [0]; for (let i = 1; i < line.length; i++) run.push(run[i - 1] + Math.hypot(line[i].p[0] - line[i - 1].p[0], line[i].p[1] - line[i - 1].p[1]));
  const L = run[run.length - 1], on = (s) => { let i = 0; while (i < run.length - 2 && run[i + 1] < s) i++; const t = (s - run[i]) / (run[i + 1] - run[i]), a = line[i], b = line[i + 1], go = (f) => f(a) + (f(b) - f(a)) * t; return { x: go((q) => q.p[0]), z: go((q) => q.p[1]), y: go((q) => q.y), wide: go((q) => q.r.wide), turn: Math.atan2(a.p[1] - b.p[1], b.p[0] - a.p[0]) }; };
  let foot = 0; for (const [k, high] of WALL.entries()) { let n = 0; for (let s = k * STONE / 2; s < L - 0.3; n++) { const long = STONE * (0.65 + 0.7 * some(n + 500 * k)), q = on(Math.min(L, s + long / 2)), tall = high * (0.85 + 0.35 * some(n * 3 + 77 * k)), deep = k ? 0 : FOOT; s += long;
    one(w, `block_${'abc'[Math.floor(some(n * 13 + k) * 2.999)]}`, { x: q.x, y: q.y - LIFT + foot - deep, z: q.z, turn: { ry: q.turn + 0.14 * (some(n * 7 + k) - 0.5) + (some(n * 17 + k) < 0.5 ? Math.PI : 0), rz: 0.05 * (some(n * 11 + k) - 0.5) }, size: [long + 0.01, (tall + deep) / 0.3, THICK * (k ? 0.86 : 1) * (0.88 + 0.3 * some(n * 5 + k)) / 0.5], seen: 'sand' }); } foot += high * 0.98; }
  // a bay is BAY[0] wide, and there is one wherever a car has its whole length between the wall and the road
  const free = (s) => on(s).wide - half - THICK > BAY[1]; let from = 0, to = L; while (from < to && !free(from)) from += 0.5; while (to > from && !free(to)) to -= 0.5; const mid = rows.reduce((m, r) => [m[0] + r.at(0)[0] / rows.length, m[1] + r.at(0)[1] / rows.length], [0, 0]), count = Math.max(0, Math.floor((to - from) / BAY[0])), first = (from + to - count * BAY[0]) / 2;
  for (let i = 0; i < count; i++) { const q = on(first + (i + 0.5) * BAY[0]), c = Math.cos(q.turn), s = Math.sin(q.turn), way = Math.sign((mid[0] - q.x) * s + (mid[1] - q.z) * c), e = THICK / 2 + 0.75; one(w, 'log', { x: q.x + way * s * e, y: q.y - 0.05, z: q.z + way * c * e, turn: q.turn + 0.03 * (some(i * 13) - 0.5) }); }
  // between two bays, at the wall: a glass on a post for a coin, a board that names what one sees; a bench and a bin at either end
  { const set = (a, e, fn) => { const q = on(a), c = Math.cos(q.turn), s = Math.sin(q.turn), way = Math.sign((mid[0] - q.x) * s + (mid[1] - q.z) * c); fn(q.x + way * s * e, q.y - LIFT + 0.03, q.z + way * c * e, q.turn + (way > 0 ? 0 : Math.PI)); }, k = Math.floor(count / 2);
    set(first + k * BAY[0], 0.72, (x, y, z, t) => one(w, 'viewer', { x, y, z, turn: t + Math.PI + 0.3, seen: 'teal' })); set(first + Math.max(0, k - 2) * BAY[0], 0.80, (x, y, z, t) => w.at(x, y, z, t, () => { for (const a of [-0.5, 0.5]) one(w, 'baulk_a', { x: a, y: 0.45, z: -0.05, size: [0.32, 0.3, 0.32] }); one(w, 'viewboard', { y: 1.0, turn: { rx: -0.75 }, seen: 'cream' }); }));
    for (const [a, n] of [[first - 2.2, 'bench'], [to + 1.2, 'bench'], [first - 4.4, 'bin']]) if (a > 1 && a < L - 1) set(a, n === 'bin' ? 0.8 : 1.1, (x, y, z, t) => put(w, n, x, z, n === 'bin' ? t : t + Math.PI, { y, paint: n === 'bin' ? 'teal' : 'green' })); }
  await ctx.breathe();

  const top = toWorld(place, 0, 8), S = kit.shadow({ center: [top[0], place.y + 1, top[1]], radius: 60, size: 2048, lamps: [] }), own = [], stood = await standing(w, kit, ctx.breathe), away = await dressSoon(ctx.breathe, w, kit, S, { far: true, name: 'lookout' }); own.push(...away.own); await ctx.breathe();
  const near = async () => { S.hold = true; const n = await dressSoon(ctx.breathe, w, kit, S, { name: 'lookout' }), g = n.group; own.push(...n.own); await ctx.breathe(); for (const q of stood.near(S, 'lookout')) { g.add(q); await ctx.breathe(); }   // on hold till it stands (kit/index.js ready), and its shadow is taken at its own height, not where tick has lifted it to
    g.visible = false; group.position.y = place.y; group.add(g); for (const o of S.later || []) S.add(o); S.later = null; S.hold = false; await kit.ready(); return g; };
  const eye = new THREE.Vector3(), tick = (dt, { camera }) => { eye.setFromMatrixPosition(camera.matrixWorld); const d = Math.max(0, Math.hypot(eye.x - top[0], eye.y - place.y, eye.z - top[1]) - 45), y = place.y + Math.min(1.2, RAISE * d); if (Math.abs(y - group.position.y) > 0.01) { group.position.y = y; group.updateMatrixWorld(true); } };
  return { group, far: away.group, near, footprints: [{ x: 0, z: 8, r: 44 }], tick, dispose() { own.forEach((o) => o.dispose()); }, stats: { stones: Math.round(L / STONE) * 2, bays: count } };
}
