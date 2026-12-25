// app/home/world/areas/north_arch/index.js: THE GATE ON THE NORTH-EAST ROAD, and THE POOL AT ITS END. Two places of their own in plan.js, made here by their names, for they share a rock and its skin.
//   north_arch   a stone arch across the gap, and the road goes through under it. The origin is on the floor of the gap, under the arch; the road runs along x = 0, +z back the way it came from the hub,
//                +x to the south wall. Nothing solid stands within 7 m of the road's middle
//   north_pool   beside the round of tar the road ends on: a pool with palms, and the camp of some who stayed; their fire is its one light. The origin is the pool's middle; +z looks at the round
// Nothing is written down as a height: rock.js asks the land.
import { raise, put, sees } from '../../props/index.js';
import { archOf, blocksOf, bankOf, waterOf, levelOf, shoreAt, POOL } from './rock.js';

const FIRE = [29, 17], stones = (l) => l.map(([x, z, r]) => ({ x, z, r }));   // the fire: clear of the bank, between the water and the round
const BLOCKS = stones([[-15.5, 9, 2.1], [-12.6, 11.6, 1.1], [-18, 12.5, 1.5], [-10.8, 8.2, 0.6], [15.5, 9.5, 1.7], [18.5, 13.5, 2.4], [13.2, 12.4, 0.8], [16.5, -9.5, 1.3], [-14.5, -28, 1.6], [-16, -31.5, 0.9], [14.8, -44, 1.5], [-17.5, -51, 1.8], [19.5, -72, 1.4], [-14.5, -77, 1.7], [-12.3, -79.4, 0.8]]);
const EDGE = stones([[10.6, 10.4, 0.75], [12.2, 8.8, 0.45], [-13.8, 5.6, 0.6], [-15.2, 3.4, 0.95], [-12.9, 7.4, 0.35], [3.5, -13.2, 0.7], [5.4, -12.9, 0.4], [-4.6, 12.8, 0.4]]);   // round the water
const TAU = Math.PI * 2, shore = (a, out) => { const k = shoreAt(a); return [POOL.x + Math.cos(a) * (POOL.a * k + out), POOL.z + Math.sin(a) * (POOL.b * k + out)]; };

// ---- what people and water brought ----
// flat stones, each smaller than the one under it: marks along the way to the gate
function cairn(w, x, z, n, seed) { const G = sees(w, x, z); let y = G.low - 0.06; for (let i = 0; i < n; i++) { const r = 0.36 * (1 - i / (n + 1.5)) + 0.05, h = r * (0.5 + 0.2 * Math.sin(seed + i * 2.1)); w.at(x + 0.05 * Math.sin(seed * 3 + i * 4), y + h / 2, z + 0.05 * Math.cos(seed + i * 5), { ry: seed + i * 1.9, rx: 0.07 * Math.sin(i * 3 + seed) }, () => w.cyl('sandstone', r, r * 0.88, h, 0, -h / 2, 0, { seg: 7 })); y += h * 0.96; } (w.stood ||= []).push({ x, z, r: 0.6 }); }
function reeds(w, x, z, y, n, high, seed) { w.fine(() => { for (let i = 0; i < n; i++) { const a = i * 2.39996 + seed, d = 0.09 * Math.sqrt(i), h = high * (0.6 + 0.4 * Math.abs(Math.sin(i * 7.7 + seed))), px = x + d * Math.cos(a), pz = z + d * Math.sin(a), lean = 0.12 + 0.02 * i; w.tube('leaf', [[px, y - 0.1, pz], [px + lean * 0.35 * Math.cos(a), y + h * 0.62, pz + lean * 0.35 * Math.sin(a)], [px + lean * Math.cos(a), y + h, pz + lean * Math.sin(a)]], 0.019, 3); } }).afar(() => w.cyl('leaf', 0.5, 0.35, high * 0.75, x, y, z, { seg: 5 })); }
function camp(w) { const [fx, fz] = FIRE, y = sees(w, fx, fz).y;
  for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, r = 0.13 + 0.04 * Math.sin(i * 5); w.at(fx + 0.62 * Math.cos(a), y + 0.04, fz + 0.62 * Math.sin(a), { ry: a * 2, rx: 0.3 }, () => w.cyl('sandstone', r, r * 0.8, r * 1.2, 0, -0.02, 0, { seg: 6 })); }
  w.cyl('black', 0.5, 0.5, 0.03, fx, y, fz, { seg: 14 }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; w.tube('trunk', [[fx + 0.42 * Math.cos(a), y + 0.06, fz + 0.42 * Math.sin(a)], [fx - 0.05 * Math.cos(a), y + 0.4, fz - 0.05 * Math.sin(a)]], 0.045, 6); }
  w.ball('bulb', 0.13, fx, y + 0.14, fz, 1); w.ball('tubegold', 0.17, fx + 0.03, y + 0.27, fz, 1); w.ball('tubegold', 0.09, fx - 0.02, y + 0.46, fz + 0.02, 1);
  // two logs to sit on, a pan, a pack against one
  for (const [a, L] of [[0.5, 2.1], [2.9, 1.7]]) { const x = fx + 1.7 * Math.cos(a), z = fz + 1.7 * Math.sin(a), g = sees(w, x, z).y; w.at(x, g + 0.19, z, { ry: -a + Math.PI / 2 }, () => w.cyl('trunk', 0.2, 0.18, L, 0, 0, 0, { axis: 'x', seg: 9 })); }
  w.at(fx + 1.15, y + 0.06, fz + 0.75, 0, () => { w.cyl('black', 0.15, 0.17, 0.05, 0, 0, 0, { seg: 12 }); w.tube('black', [[0.15, 0.04, 0], [0.42, 0.07, 0.06]], 0.012, 5); });
  w.at(fx + 1.95, y + 0.02, fz + 1.75, { ry: 0.7, rx: -0.3 }, () => { w.box('teal', 0.38, 0.62, 0.24, 0, 0, 0); w.box('teal', 0.34, 0.1, 0.27, 0, 0.6, 0); w.box('brown', 0.26, 0.28, 0.1, 0, 0.08, 0.16); w.cyl('mustard', 0.09, 0.09, 0.46, 0, 0.78, 0, { axis: 'x', seg: 10 }); });
  put(w, 'tent', fx - 3.4, fz - 2.6, 0.95, { paint: 'ochre', lit: true }); put(w, 'tent', fx - 0.4, fz - 5.2, 0.15, { paint: 'teal' }); put(w, 'chair', fx + 0.4, fz + 2.2, 3.3, { paint: 'coral' }); put(w, 'crate', fx - 2.6, fz + 0.5, 0.4, { open: true });
  (w.stood ||= []).push({ x: fx, z: fz, r: 4.5 }); }

// ---- the gate ----
function gate(w) {
  // marks from before the road, on both sides of it, one after another to the opening
  for (const [x, z, n, s] of [[-9.5, 72, 6, 1], [9, 55, 5, 2.4], [-9, 38, 6, 4], [8.5, 23, 5, 5.3], [9.5, -24, 5, 7]]) cairn(w, x, z, n, s);
  // two old trunks that lay across the way in, dragged to its sides when the road came
  for (const [x, z, r, L] of [[-10.5, 31, 1.4, 5.2], [13, 31, -0.2, 4.4]]) { const g = sees(w, x, z, { wide: L, turn: r }); w.at(x, g.y + 0.2, z, { ry: r, rz: g.rz }, () => { w.cyl('trunk', 0.24, 0.19, L, 0, 0, 0, { axis: 'x', seg: 9 }); w.tube('trunk', [[L * 0.2, 0.1, 0], [L * 0.28, 0.55, 0.2]], 0.05, 6); }); (w.stood ||= []).push({ x, z, r: L / 2 }); }
  return { feet: [{ x: -24, z: 0, r: 11 }, { x: 24, z: 0, r: 11 }, ...BLOCKS.map(({ x, z, r }) => ({ x, z, r: r * 1.3 }))] };
}

// ---- the pool at the road's end ----
function pool(w, ground) {
  const level = levelOf(ground);
  camp(w);
  // the palms stand together at the back and one side of the water, two lean out over it, one stands alone; the side to the round is open
  for (const [a, out, h, turn, lean] of [[-1.25, 2.4, 11, 1.6, 1.6], [-1.6, 3.6, 8.6, 2.2, 0.8], [-1.95, 2.0, 12.2, 1.2, 1.4], [-2.3, 4.2, 7.4, 4, 0.7], [-0.55, 2.6, 9.4, 2.7, 1.9], [-0.25, 4.4, 6.8, 0.4, 0.8], [0.15, 2.2, 10.4, 3.4, 1.7], [2.55, 2.3, 9.6, 5.6, 1.8], [2.85, 4.4, 6.2, 3, 0.6]]) { const [x, z] = shore(a, out), y = sees(w, x, z).low - 0.1; w.palm(x, z, h, turn, lean, y); for (let i = 0; i < 2; i++) reeds(w, x + 0.7 * Math.cos(a * 5 + i * 2.6), z + 0.7 * Math.sin(a * 5 + i * 2.6), y + 0.1, 9, 0.7, a + i); }
  for (let i = 0; i < 26; i++) { const a = -2.7 + i * 0.128 + 0.05 * Math.sin(i * 9), [x, z] = shore(a, -0.15 + 0.35 * Math.sin(i * 4.1)); reeds(w, x, z, level, 13, 1.25 + 0.5 * Math.sin(i * 2.7), i); }
  // somebody is in the water: boots, a towel over a stone, a hat
  { const [x, z] = shore(1.35, 2.1), g = Math.max(ground(x, z), level + 0.2); w.at(x, g, z, 0.5, () => { for (const k of [0, 0.22]) { w.box('brown', 0.11, 0.09, 0.28, k, 0, 0); w.cyl('brown', 0.055, 0.06, 0.2, k, 0.06, -0.08, { seg: 8 }); } w.box('sandstone', 0.8, 0.36, 0.55, -0.9, -0.05, 0.1, { ry: 0.3 }); w.box('coral', 0.5, 0.02, 0.62, -0.9, 0.32, 0.12, { ry: 0.36 }); w.box('coral', 0.5, 0.3, 0.02, -0.79, 0.03, 0.43, { ry: 0.36 }); w.cyl('straw', 0.2, 0.2, 0.015, -0.95, 0.35, 0.02, { seg: 14 }); w.cyl('straw', 0.1, 0.085, 0.1, -0.95, 0.36, 0.02, { seg: 12 }); }); }
  return { lamps: [{ at: [FIRE[0], ground(...FIRE) + 1.1, FIRE[1]], power: 3.4, reach: 27, colour: [1, 0.56, 0.24] }],
    feet: [{ x: POOL.x, z: POOL.z, r: 23 }, ...EDGE.map(({ x, z, r }) => ({ x, z, r: r * 1.3 }))] };
}

// each place: what it puts down, its fallen blocks, and how far its shadow's picture reaches and how fine it is
export const MADE = { north_arch: { make: gate, blocks: BLOCKS, radius: 82, size: 1024 }, north_pool: { make: pool, blocks: EDGE, radius: 46, size: 1024 } };
export async function build(ctx, place, kit) {
  const { THREE, TSL } = ctx, { Fn, vec2, vec3, float, attribute, positionWorld, normalWorld, normalize, smoothstep } = TSL, { name } = place, { make, blocks, radius, size } = MADE[name], arch = name === 'north_arch', own = []; let high = null;
  const solid = (made) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(made.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(made.normal, 3)); for (const [k, v] of [['aSky', made.sky], ['aWet', made.wet]]) if (v) g.setAttribute(k, new THREE.BufferAttribute(v, 1)); g.setIndex(new THREE.BufferAttribute(made.index, 1)); g.computeBoundingSphere(); own.push(g); return g; };
  // the rock and the bank wear what the land wears, so neither parts from the ground it runs into. S: the place's own shadow and its fire, or null from afar.
  // The skin lays sand on what is level, and it is only ever asked about ground: an underside is told as a face, or it would come out as sand hanging overhead
  const rock = (S, label, damp = false) => { const m = new THREE.MeshBasicNodeMaterial(), L = ctx.light; m.setupEnvironment = () => null; m.name = label; own.push(m);
    m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), k = L.skin(P, normalize(vec3(N.x, N.y.max(0), N.z).add(vec3(0, 0, 0.001))), vec2(0, damp ? attribute('aWet', 'float') : 0)), sky = attribute('aSky', 'float'), land = L.shadeOf(P), low = smoothstep(0, -0.5, N.y), n = normalize(TSL.mix(k.N, N, low));
      const lit = L.lit(k.alb.mul(k.ao), n, P, vec2(S ? land.x.mul(S.at(P, N)) : land.x.mul(smoothstep(0.35, 0.7, sky)), land.y.mul(sky))); return L.fog(S ? lit.add(S.lampsOn(P, N, L.U).mul(k.alb).mul(k.ao)) : lit, P); })(); return m; };
  const live = (_, S) => { const group = new THREE.Group(), stone = rock(S, name), add = (made, mat, label, cast) => { const m = new THREE.Mesh(solid(made), mat); m.name = label; group.add(m); if (cast) (S.later ||= []).push(m); return m; };
    add(blocksOf(high, blocks), stone, `${name}-blocks`, true); if (arch) { add(archOf(high), stone, 'north-arch', true); return { group }; }
    add(bankOf(high), rock(S, 'north-pool-bank', true), 'north-pool-bank', false);
    const water = ctx.water({ colour: [0.018, 0.105, 0.085], ripple: 0.7 }); own.push(water); add(waterOf(high), water, 'north-pool-water', false).userData.noShadow = true; return { group }; };
  const r = await raise(ctx, place, kit, (w, ground) => { high = ground; return { ...make(w, ground), live }; }, { name, radius, size }); if (!kit) return r;
  if (arch) { await ctx.breathe(); const lite = new THREE.Mesh(solid(archOf(high, { lite: true })), rock(null, 'north-arch-far')); lite.name = 'north-arch-far'; r.far.add(lite); r.stats.farTris += lite.geometry.index.count / 3; }
  const free = r.dispose; return { ...r, tick: null, dispose() { free(); own.forEach((o) => o.dispose()); } };   // nothing here moves but the water, and that is its own material's clock
}
