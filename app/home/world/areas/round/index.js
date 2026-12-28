// app/home/world/areas/round/index.js: THE TWO BUILDINGS OUT BY THE RIVER ROADS, kin to the hub, that nobody goes in: a crescent of planted terraces round a pool on the road down the river, and three open
// vaults behind a smaller one on the road up it. What build() is given and what it returns: ../index.js. plan.js has the numbers of both, green.js what grows there; one build serves the two names.
// Their concrete, glass and solar cells wear pictures of their own (assets/round, made by tools/blender/round), so they cross to the game as they are; the water is the hub's own pool and jets (roadside/ring).
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { partOf, geo } from '../../kit/index.js';
import { leafedSoon } from '../../kit/green.js';
import { mayGoAll } from '../../letgo.js';
import { heightsAhead } from '../../kit/shadow.js';
import { pace } from '../aqueduct/mesh.js';
import { stand } from '../../roadside/ring/beds.js';
import { dropsOf, drawJets, jetLook } from '../../roadside/ring/jets.js';
import { poolLook } from '../../roadside/ring/pools.js';
import { greens, ringOf } from '../protos/shapes.js';
import { toWorld, yawOf } from '../plan.js';
import { PLACES, TRAYS, WATER, EDGE, jetsOf, cellsOf } from './plan.js';
import { trays, ground } from './green.js';

const TAU = 2 * Math.PI, WARM = [1, 0.76, 0.46], SHEET = { terrace: 'round/terrace', fin: 'round/terrace', rim: 'round/terrace', panel: 'round/terrace', vault: 'round/vault' }, PAVED = 0.10, TONE = [0.64, 0.72, 0.83, 0], SKIRT = -1.6;
// TONE: the sand throws its red up at all of it; so much bluer than the pictures it stands there grey, as the hub does
const PALE = { concrete: { tint: [0.88, 0.94, 1.0], streak: 0.3, dust: 0.2, stain: 'water', low: [0, 0] } };   // the small hub's own (areas/protos)

// the paved walk round the pool, and the court before the terraces: one flat piece with an upright edge down into the sand
function walkOf({ walk, pool }) {
  const g = new THREE.BufferGeometry(), p = [], ix = [], N = 144, r0 = EDGE * pool.k + 0.9 * pool.k, far = (a) => { const off = Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))); return walk.court && off < walk.half ? walk.court : walk.r; };
  const quad = (...q) => { const o = p.length / 3; for (const v of q) p.push(...v); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }, at = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
  for (let i = 0; i < N; i++) { const a = i / N * TAU, b = (i + 1) / N * TAU, R = far((a + b) / 2), n = R > walk.r ? 4 : 2; for (let k = 0; k < n; k++) { const u = r0 + (R - r0) * k / n, v = r0 + (R - r0) * (k + 1) / n; quad(at(a, u, PAVED), at(a, v, PAVED), at(b, v, PAVED), at(b, u, PAVED)); } quad(at(a, R, SKIRT), at(b, R, SKIRT), at(b, R, PAVED), at(a, R, PAVED)); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return geo(g, { box: true });
}
// the pool's water, a cell to a jet: every point says how far it is from where that jet lands and from the wall (roadside/ring/pools.js poolLook)
function waterOf(P) {
  const p = [], e = [], ix = [], R = EDGE * P.pool.k;
  for (const c of cellsOf(P)) { const n = c.r0 ? 5 : 5 * P.pool.jets, m = c.r0 ? 7 : 3, o = p.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const a = c.a0 + (c.a1 - c.a0) * i / n, r = c.r0 + (c.r1 - c.r0) * j / m, x = r * Math.sin(a), z = r * Math.cos(a); p.push(x, WATER, z); e.push(x - c.at[0], z - c.at[1], c.strong, Math.max(0, R - r)); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = o + i * (m + 1) + j; ix.push(q, q + 1, q + m + 2, q, q + m + 2, q + m + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aFall', new THREE.Float32BufferAttribute(e, 4)); g.setIndex(ix); return g;
}

// the solar tables' glass, over the frames made in Blender: sand lies on whatever wears a sheet and faces up, and on cells as dark as these it was all one saw. The hub's own panels' glass (areas/protos)
const GLASS = { painted: { tint: [0.035, 0.05, 0.085], rough: -0.45, metal: 0.2, rust: 0, wear: 0, dust: 0, streak: 0.05, low: [0, 0], relief: 0.05 } }, LEAN = 24 * Math.PI / 180;
function glassOf(panels) { const p = [], ix = [], [c, s] = [Math.cos(LEAN), Math.sin(LEAN)]; for (const q of panels) { const o = p.length / 3, [ct, st] = [Math.cos(q.turn), Math.sin(q.turn)];
    for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { const x = a * 2.74, z = b * 1.04 * c + 0.034 * s, y = 1.55 - b * 1.04 * s + 0.034 * c; p.push(q.x + x * ct + z * st, q.y + y, q.z - x * st + z * ct); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return geo(g, { box: true }); }

export async function build(ctx, place, kit) {
  const { name } = place, P = PLACES[name], group = new THREE.Group(), own = [], rest = pace(ctx.breathe, 2), yaw = yawOf(place); if (!P) throw new Error(`round: no building "${name}"`); if (!kit) throw new Error('round: needs the kit');
  const turn = new THREE.Matrix4().compose(new THREE.Vector3(place.x, place.y, place.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));
  const out = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(turn).toArray(), through = async (g) => { let s; while (!(s = g.next()).done) await rest(); return s.value; };
  // world: what is made in the world's own metres (the drops, the plants, the shadow on the land) stands in here
  const world = new THREE.Group(); world.applyMatrix4(turn.clone().invert()); group.add(world);
  const from = (list) => list.map(({ x, y, z, turn: t = 0, k = 1, wide = k }) => ({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t), new THREE.Vector3(wide, k, wide)), paint: TONE, foot: y - 9 }));

  const lamps = P.half ? [...TRAYS.flatMap((T, n) => [-0.59, -0.2, 0.2, 0.59].map((a) => ({ at: out(-(T.r + 2.2) * Math.sin(a), T.y - 0.5, -(T.r + 2.2) * Math.cos(a)), power: 5.5, reach: 17 })))]
    : [...P.vaults.flatMap(({ x, z, k }) => [-2.6, 1.6].map((d) => ({ at: out(x, 1.5 * k, z - d * k), power: 7 * k, reach: 17 * k }))), ...[-1, 1].map((s) => ({ at: out(s * 10.4, 0.9, 3), power: 2.2, reach: 11 }))];
  const S = kit.shadow({ center: out(0, 4, P.half ? -18 : -12), radius: P.radius, size: 2048, lamps: lamps.map((l) => ({ colour: WARM, ...l })) }), shapes = await kit.load('round/round.glb'); await ctx.breathe();
  const rims = Array.from({ length: 12 }, (_, i) => ({ part: 'rim', x: 0, y: 0, z: 0, turn: i * TAU / 12, k: 1, wide: P.pool.k })), sets = Map.groupBy([...P.copies, ...rims, ...P.panels.map((q) => ({ part: 'panel', ...q }))], (c) => c.part); let tris = 0, farTris = 0;
  const count = (part, n) => part.prims.reduce((s, p) => s + p.geometry.index.count / 3, 0) * n;
  // many: more than ever stand here, so each kind is one draw; which of the two versions is drawn the loader says
  const stood = (far) => { const g = new THREE.Group(); g.name = `${name}-${far ? 'far' : 'near'}`; for (const [part, list] of sets) { const shape = shapes[far ? `${part}_far` : part], n = count(shape, list.length); if (far) farTris += n; else tris += n; g.add(kit.baked(shape, from(list), { sheet: SHEET[part], shadow: S, many: 1000, name: part, ...(far ? { cast: false } : {}) })); } return g; };
  const far = stood(true); await ctx.breathe();

  group.add(kit.one(partOf(`${name}-walk`, [{ surface: 'concrete', geometry: walkOf(P) }]), { shadow: S, wear: PALE, cast: false })); await rest();
  group.add(kit.one(partOf(`${name}-cells`, [{ surface: 'painted', geometry: glassOf(P.panels) }]), { shadow: S, wear: GLASS, cast: false })); await rest();
  { const g = waterOf(P), m = poolLook(ctx.light), w = new THREE.Mesh(g, m); own.push(g, m); w.name = 'round-water'; w.userData.noShadow = true; world.add(w); w.applyMatrix4(turn); tris += g.index.count / 3; }
  if (P.half) for (const T of TRAYS) { const g = ringOf([[T.r + 2.45, T.y - 0.015], [T.r + 2.58, T.y - 0.015]], 54, -Math.PI / 2 - P.half, -Math.PI / 2 + P.half), m = new THREE.Mesh(g, kit.glow(WARM, { power: 3.2, night: true })); own.push(g); m.userData.noShadow = true; m.name = 'round-line'; group.add(m); await rest(); }

  if (P.half) for (const rows of await through(trays(P))) { const mid = [0, 1, 2].map((k) => rows.reduce((q, l) => q + l[k], 0) / rows.length); for (const l of rows) for (let k = 0; k < 3; k++) l[k] -= mid[k]; const G = await through(greens(rows)); tris += rows.length * 2; own.push(...Object.values(G));
    const part = partOf('round-green', Object.entries(G).map(([surface, geometry]) => ({ surface, geometry }))); for (const { geometry } of part.prims) await leafedSoon(geometry, rest); group.add(mayGoAll(kit.many(part, [{ x: mid[0], y: mid[1], z: mid[2], yaw: 0, scale: 1 }], { thin: true, shadow: S, wear: LEAVES }))); await ctx.breathe(); }
  const plants = await stand(ground(P, { name, land: ctx.land, y0: place.y, toWorld: (x, z) => toWorld(place, x, z) }), { kit, TSL: ctx.TSL, land: ctx.land, breathe: ctx.breathe, shadow: S }, { name: `${name}-foot` }); world.add(plants.group);

  const heightAt = await heightsAhead((x, z) => ctx.land.at(x, z), S.center.x, S.center.z, S.radius, 1.25, rest), feet = [{ x: place.x, z: place.z, r: P.walk.r }, ...(P.half ? [-0.6, -0.3, 0, 0.3, 0.6].map((a) => { const [x, z] = toWorld(place, -40 * Math.sin(a), -40 * Math.cos(a)); return { x, z, r: 8 }; }) : P.vaults.map((v) => { const [x, z] = toWorld(place, v.x, v.z); return { x, z, w: 17 * v.k, d: 11 * v.k, yaw: yaw }; }))];
  world.add(S.ground(heightAt, kit.light, { step: 1.25, feet }), S.pools(heightAt, kit.light));

  const near = async () => { const g = stood(false); await ctx.breathe(); const D = dropsOf(jetsOf(P), { place: ([x, y, z]) => [x, y, z] });   // own metres turned to the world's: where a drop starts goes with the place, how it flies only turns
    const p = new THREE.Vector3(), q = new THREE.Matrix3().setFromMatrix4(turn); for (let i = 0; i < D.count; i++) { p.fromArray(D.from, 3 * i).applyMatrix4(turn).toArray(D.from, 3 * i); p.fromArray(D.go, 3 * i).applyMatrix3(q).toArray(D.go, 3 * i); } D.sphere.center = out(...D.sphere.center);
    const m = jetLook(ctx.light), jets = drawJets(D, m); own.push(m, jets.geometry); jets.name = 'ring-jets-round'; jets.userData.noShadow = true; const w = new THREE.Group(); w.applyMatrix4(turn.clone().invert()); w.add(jets); g.add(w); tris += D.count * 2; await ctx.breathe(); return g; };
  const footprints = P.half ? [{ x: 0, z: 0, r: P.walk.r + 0.6 }, ...[40, 28].flatMap((r) => [-0.68, -0.4, -0.13, 0.13, 0.4, 0.68].map((a) => ({ x: -r * Math.sin(a), z: -r * Math.cos(a), r: r > 30 ? 9.5 : 6 })))] : [{ x: 0, z: 0, r: P.walk.r + 0.6 }, ...P.vaults.map((v) => ({ x: v.x, z: v.z, w: 20 * v.k, d: 12.5 * v.k }))];
  return { group, far, near, footprints, dispose() { plants.dispose(); own.forEach((o) => o.dispose()); }, get stats() { return { tris: Math.round(tris), farTris: Math.round(farTris) }; } };
}
const leaf = (tint) => ({ as: 'painted', tint, rust: 0, wear: 0, metal: 0, rough: 0.25, dust: 0.12, streak: 0, low: [0, 0], relief: 0, twoSided: true }), LEAVES = { deep: leaf([0.075, 0.13, 0.045]), pale: leaf([0.17, 0.23, 0.08]) };
