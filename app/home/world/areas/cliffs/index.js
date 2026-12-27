// app/home/world/areas/cliffs/index.js: THE DWELLINGS IN THE ALCOVE. On the right, seen from in front, an old village of the cliff's own stone, left as it was
// found; on the left the new homes, their walls rammed from the same sand (earth.js), planted, facing the winter sun, with water before them (pool.js) and the ways
// people wear in the sand (ground.js). Between them a gap 14 m wide, and behind the homes a way as wide
// and 9 m high under the rock: room for a road, which is somebody else's to draw. No way leads into the old village.
// What build() is given and what it returns: ../index.js. Where it stands and why: ../plan.js. Rock and light: ../cave/rock.js. Dress: ../cave/wear.js.
import { makeShellInSteps, makeBack, makeFloor, makeBench, roomLight, noise3, inRoom } from '../cave/rock.js';
import { askFor } from '../../again.js';
import { pace } from '../aqueduct/mesh.js';
import { openStone } from '../cave/stone.js';
import { makeLipInSteps } from '../cave/lip.js';
import { outfit, makers } from '../cave/wear.js';
import { makeSurfaces } from '../../kit/surface.js';
import { geo, partOf, toneOf } from '../../kit/index.js';
import { mergeGeometries } from '../../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { openEarth, parted } from './earth.js';
import { POOLS, Y, poolParts, poolLooks, bankAt, bankSheet } from './pool.js';
import { buildGround } from './ground.js';
import { makeFar, sideOf, hedged } from './far.js';
import { freeze } from '../../still.js';

const DEPTH = 45, DIM = 0.25, ASSETS = new URL('../../assets/cliffs/', import.meta.url);
const VILLAGE = { x: 49, y: 3.8, z: -37 };   // its own origin: the middle of its back edge. It stands on a bench of rock, clear of the ledge that hid it from the road

// THE NEW HOMES. Two tiers on the ledge, then a row of walls 9.4 m high with nothing but shade between them, and on those walls the upper tiers, each set back
// from the one below so its roof is the next one's garden. col: [x, tiers in front, tiers above, kinds]
const T1 = -5.5, WALLS = -16.5, UP = 9.4, H = 3.6;
const COLS = [[-86, 1, 1, 'a'], [-76.6, 2, 2, 'c'], [-66.4, 1, 3, 'b'], [-56.2, 2, 2, 'a'], [-35.4, 2, 3, 'b'], [-25.2, 1, 3, 'c'], [-16.4, 2, 1, 'a']];
const WIDE = { a: 8.4, b: 11.2, c: 8.4 };
export function homes() {
  const out = { home_a: [], home_b: [], home_c: [], wall: [], roofs: [] }, other = { a: 'c', b: 'b', c: 'a' };
  COLS.forEach(([x, front, up, k], n) => { const shift = ((n * 37) % 5 - 2) * 0.35;
    for (let t = 0; t < front; t++) { const z = T1 - t * 3.1 + shift; out['home_' + (t % 2 ? other[k] : k)].push({ x, y: 0.3 + t * H, z }); if (t === front - 1) out.roofs.push({ x, y: 0.3 + (t + 1) * H, z, w: WIDE[k], low: true }); }
    for (const s of [-1, 1]) { const wx = x + s * (WIDE[k] / 2 - 0.75); out.wall.push({ x: wx, y: 0.25, z: WALLS }); }
    for (let t = 0; t < up; t++) { const z = WALLS + 1.6 - t * 2.4 + shift, kind = t % 2 ? other[k] : k; out['home_' + kind].push({ x: x + (t === 2 ? 0.8 : 0), y: 0.25 + UP + t * H, z }); if (t === up - 1) out.roofs.push({ x, y: 0.25 + UP + (t + 1) * H, z, w: WIDE[kind] }); } });
  return out;
}

export async function build(ctx, place, kit) {
  const { THREE, TSL } = ctx, group = new THREE.Group(), near = new THREE.Group(), stats = { tris: 0 }, D2R = Math.PI / 180;
  group.position.set(place.x, place.y, place.z); group.rotation.y = (90 - place.heading) * D2R; group.updateMatrixWorld(true);
  if (!kit) return { group, footprints: [], tick: null, dispose() {}, stats };
  near.name = 'cliffs-near'; group.add(near); group.updateMatrixWorld(true);   // what far.js has a lighter one of; the rest belongs to both
  const own = [], toW = (q) => new THREE.Vector3(...q).applyMatrix4(group.matrixWorld), mouth = ctx.light.mouth('cliffs'), out3 = toW([0, 0, 1]).sub(toW([0, 0, 0])), U = ctx.light.U;

  // ---- the light: the sun over the brow, what the land in front lets through of it, the open sky before the ledge, lamps after dusk ----
  const { vec3, float, dot, length, smoothstep, mix } = TSL, C = toW([0, 18, 2]), v3 = (v) => vec3(v.x, v.y, v.z);
  const S = kit.shadow({ center: toW([0, 14, -12]), radius: 108, size: 2048 });
  const sun = (P) => mouth.sun(P, vec3(U.toSun)).mul(ctx.light.sunAt(P.add(v3(out3.clone().multiplyScalar(45))))).mul(float(1).sub(ctx.light.sunAt(P)));
  const sky = (P, N) => { const q = mouth.local(P), v = v3(C).sub(P), d = length(v), f = float(5200 / Math.PI).div(d.mul(d).add(260)), inside = f.div(f.add(1)).mul(dot(N, v.div(d)).mul(0.5).add(0.5)).mul(float(1).div(q.z.negate().max(0).div(30).pow(2).add(1))); return mix(inside.add(0.03), N.y.mul(0.3).add(0.6), smoothstep(-5, 4, q.z)); };
  const lamps = [[-81, 11], [-61, 7], [-46, 6], [-30, 11], [-12, 4]].map(([x, y]) => ({ at: [x, y, 1], colour: [1, 0.62, 0.32], power: 26, reach: 26, soft: 14, night: true })).concat([{ at: [-46, 6, -31], colour: [1, 0.7, 0.42], power: 34, reach: 34, night: true }, { at: [-78, 6, -31], colour: [1, 0.7, 0.42], power: 34, reach: 34, night: true }],
    [[10, 26], [40, 40], [72, 74]].map(([x, to]) => ({ at: [x, 0.7, 1.5], to: [to, 13, -28], colour: [1, 0.74, 0.48], power: 95, reach: 62, soft: 30, wide: 0.3, night: true })));   // low lights on the ledge, washing up the old walls: it is looked at from out here
  // the ledge and the slope in front of it, when the sun is on them, light the shaded walls from below and in front
  const fill = (P, N, ao) => { const q = mouth.local(P), far = ctx.light.sunAt(P.add(v3(out3.clone().multiplyScalar(45)))); return vec3(U.sunCol).mul(vec3(0.62, 0.36, 0.22)).mul(U.oSun).mul(U.toSun.y.max(0).add(0.12)).mul(far).mul(float(0.62).sub(N.y.mul(0.38))).mul(float(1).div(q.z.negate().max(0).div(26).pow(2).add(1))).mul(smoothstep(3, -4, q.z)).mul(0.62).mul(ao); };
  const L = roomLight({ TSL, THREE, ctx, mouth, S, dim: DIM, sun, sky, lamps, extra: fill }), dimmed = (g) => { const c = g.attributes.color; for (let i = 0; i < c.count; i++) c.setX(i, c.getX(i) * DIM); own.push(g); return g; };
  // the rock in front lights the ledge back: warm, from below, when the sun is on it
  const M = makers({ ctx, kit, L }), sheets = makeSurfaces({ base: ASSETS, table: { adobe: (await (await askFor(new URL('surfaces.json', ASSETS))).json()).adobe }, light: kit.light });

  // ---- the rock ----
  const soot = (x, y, z) => (x > 6 && z < -22 && y > 5 && y < 26 ? Math.max(0, 0.75 - y / 34 - Math.abs(noise3(x * 0.11, 2, 7)) * 0.7) : 0);
  const dark = (x, y, z, n) => Math.max(0.6 * Math.max(0, n(x * 0.15, y * 0.012, z * 0.15) - 0.15), soot(x, y, z), Math.abs(x + 4 - 2 * n(1, y * 0.09, 3)) < 2.2 && z < -30 ? 0.9 : 0);
  const pale = { at: (x, y, z) => (y > 9 ? 0.45 + 0.5 * noise3(x * 0.05, y * 0.05, z * 0.05) : 0.1) };   // under the brow no rain comes: clean, pale rock where slabs fell
  // the rock is the longest script of this build: the shell and the lip are made a few milliseconds a frame, the back wall and the floor each in a frame of its own
  const rest = pace(ctx.breathe, 2);   // between two pieces of all that follows: the frame is handed back once they have used up their time
  await ctx.breathe(); const shell = await makeShellInSteps(THREE, { mouth, depth: DEPTH, na: 290, nd: 62, fresh: pale, dark, seed: 23, lean: 11 }, pace(ctx.breathe, 4)); await ctx.breathe();
  const back = makeBack(THREE, { mouth, depth: DEPTH, fresh: pale, dark, seed: 31, cell: 1.5, knit: 1 }); await ctx.breathe();
  const floor = makeFloor(THREE, { mouth, depth: DEPTH, relief: 0.18, scree: 2.2, front: 14, seed: 12, worn: null });
  await rest(); const pool = poolParts(THREE), fp = floor.geometry.attributes.position; for (let i = 0; i < fp.count; i++) if (pool.inside(fp.getX(i), fp.getZ(i))) fp.setY(i, -0.15);   // the floor lies under the water, not over it
  const lie = ctx.land.local(place), W1 = 73, nz = fp.count / W1 - 1, z0 = fp.getZ(0), dz = (z0 - fp.getZ(nz * W1)) / nz, on = (x, z) => { const v = Math.max(0, Math.min(nz - 1e-6, (z0 - z) / dz)), j = Math.floor(v), row = (r) => { const a = fp.getX(r * W1), b = fp.getX(r * W1 + 72), u = Math.max(0, Math.min(71.999, (x - a) / (b - a) * 72)), i = Math.floor(u), k = r * W1 + i; return fp.getY(k) + (fp.getY(k + 1) - fp.getY(k)) * (u - i); }; return row(j) + (row(j + 1) - row(j)) * (v - j); };
  const at = (x, z) => Math.max(z > z0 ? lie(x, z) : z < 3 ? on(x, z) : Math.max(lie(x, z), on(x, z)), bankAt(noise3, x, z) ?? -9);   // the ground as it is drawn
  const stone = await openStone({ ctx, kit, mouth, lean: 0.06 }), rockM = stone.material({ L }), rock2 = stone.material({ L, twoSided: true }), ground = stone.material({ L, floor: true }); own.push(stone);
  await ctx.breathe(); const lip = await makeLipInSteps(THREE, { place, faceAt: (x, z) => { const q = toW([x, 0, z]); return ctx.land.at(q.x, q.z) - place.y; }, dark, seed: 41, reach: 8, swell: 2.2, fold: 10 }, pace(ctx.breathe, 4)); await ctx.breathe();
  const add = (g, mat, name) => { const m = new THREE.Mesh(dimmed(g), mat); m.name = name; m.userData.noShadow = true; near.add(m); return m; }, rock = [], sheet1 = (g, mat, name, tris, down = 0) => { rock.push({ geometry: g, material: mat, tris, down }); return add(g, mat, name); };   // tris: how many the far one keeps of it
  sheet1(shell.geometry, rock2, 'cliffs-rock', 4600); await rest(); sheet1(back, rockM, 'cliffs-back', 700); sheet1(lip, rock2, 'cliffs-lip', 2600); await rest(); sheet1(floor.geometry, ground, 'cliffs-floor', 700, 0.1); sheet1(geo(await bankSheet(THREE, noise3, pace(ctx.breathe, 2))), ground, 'cliffs-bank', 900, 0.1);
  await rest(); { const b = makeBench(THREE, { line: [[-1.5, -45], [-1.8, -30], [-2.4, -17], [0.5, -10.5], [8, -9.4], [19, -6.8], [27, -9.6], [38, -9.8], [47, -6.2], [57, -8.6], [66, -9.8], [76, -6.6], [84, -9.4], [93, -8.2], [104, -10]], back: -46, h: VILLAGE.y + 0.12 }); sheet1(b.face, rock2, 'cliffs-bench', 1000); sheet1(b.top, ground, 'cliffs-bench-top', 120); }

  // ---- the shapes ----
  await rest(); const E = await openEarth({ ctx, kit, mouth, M }); own.push(E); await rest();
  const table = {
    concrete: E.cast, earth: E.earth, floor: { as: 'concrete', tint: [1.08, 0.88, 0.78], streak: 0, dust: 0.6, low: [0, 0] }, glass: M.glass(), frame: M.matte([0.05, 0.035, 0.026], { rough: 0.45, metal: 0.4 }), timber: { as: 'timber', tint: [1.25, 1, 0.8], low: [0, 0] }, zinc: { as: 'painted', metal: 0.5, rust: 0.12, low: [0, 0] },
    sail: M.matte([0.02, 0.026, 0.05], { rough: 0.32, twoSided: true, pattern: (u) => { const k = TSL.fract(u.mul(2.2)), e = TSL.smoothstep(0.02, 0.06, k.x.min(k.y)); return e.mul(0.8).add(0.45).add(float(1).sub(e).mul(2.5)); } }), hem: M.matte([0.55, 0.45, 0.34], { twoSided: true, thin: 0.35 }),
    soil: { as: 'gravel', tint: [0.4, 0.33, 0.28] }, leaf_a: M.matte([0.082, 0.108, 0.046], { twoSided: true, thin: 0.35, vary: 0.75, dust: 0.25 }), leaf_b: M.matte([0.2, 0.19, 0.105], { twoSided: true, thin: 0.3, vary: 0.6, dust: 0.3 }), warm: null, lampglass: kit.glow([1, 0.72, 0.42], { power: 5 }), dark: M.matte([0.02, 0.014, 0.01], { rough: 1 }),
    masonry: { as: 'adobe', own: true, colour: [0.47, 0.215, 0.118], low: [0.5, 0.3], dust: 0.35, streak: 0.12, wear: 0.35, wearCol: [0.62, 0.36, 0.22], stain: 'water', relief: 1.1 }, plaster: { as: 'adobe', colour: [0.5, 0.25, 0.145], dust: 0.2, stain: 'water', streak: 0.15 }, rock: rockM,
  };
  const lit = (copy) => { const m = M.basic({}); m.colorNode = TSL.Fn(() => { const P = TSL.positionWorld, N = TSL.normalize(TSL.normalWorld), k = TSL.hash(copy().add(31)), on = smoothstep(0.25, 0.7, U.night).mul(TSL.step(0.3, k)); return kit.light.fog(M.shine({ P, N, alb: vec3(0.55, 0.36, 0.23), rough: float(0.9), ao: TSL.attribute('color', 'vec4').x }).add(vec3(1, 0.47, 0.17).mul(on).mul(0.36)), P); })(); return m; }; table.warm = lit(() => TSL.instanceIndex);
  const O = outfit({ kit, L, S, dim: DIM, table, sheets }), stood = [];
  // stood in the near group, and written down for the far one. shape: what the far one stands there (else the far shape, else the thing itself); keep: the share of its triangles still seen from there, 0 for none
  const many = (part, places, { keep = 1, shape = null, ...o } = {}) => { near.add(O.many(part, places, o)); if (keep) stood.push({ n: part.name, part: inRoom(shape || o.far || part, DIM), places, tile: o.tile || 60, keep }); };
  const once = (part, { keep = 1, ...o }) => { near.add(O.one(part, o)); const [x, y, z] = o.at; if (keep) stood.push({ n: part.name, part: inRoom(o.far || part, DIM), places: [{ x, y, z, yaw: o.yaw || 0 }], tile: 1e4, keep }); };
  const need = async (rel) => { try { return await kit.load(rel); } catch (e) { console.error(`the dwellings: ${rel} is not there (${e.message})`); return {}; } };
  const [N0, V] = await Promise.all([need('cliffs/homes.glb'), need('cliffs/village.glb')]); await ctx.breathe(); if (!ctx.alive()) return { group, footprints: [], tick: null, dispose() {}, stats };

  const N = { ...N0 }, plan = homes(), feet = [{ x: 0, z: 8, w: 214, d: 20 }];
  if (N.home_a) {
    // the side walls and the back are earth, what spans is concrete; the tall walls are earth between their foot and their head
    for (const [k, w] of Object.entries(WIDE)) for (const e of ['', '_far']) { N[`home_${k}${e}`] = parted(THREE, N[`home_${k}${e}`], ([x, y, z]) => y < H - 0.42 && (Math.abs(x) > w / 2 - 0.5 || (z < -3.2 && z > -3.52))); await rest(); }
    for (const e of ['', '_far']) { N[`wall${e}`] = parted(THREE, N[`wall${e}`], ([, y]) => y < UP - 0.52); await rest(); }
    for (const k of ['home_a', 'home_b', 'home_c']) { many(N[k], plan[k], { far: N[k + '_far'], farAt: 190, tile: 40, shape: hedged(N[k + '_far']) }); own.push(...stood.at(-1).part.prims.filter((p) => p.surface.startsWith('leaf')).map((p) => p.geometry)); await rest(); } await ctx.breathe();
    many(N.wall, plan.wall, { far: N.wall_far, farAt: 260, tile: 60 });
    const rnd = (i, j) => { const q = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return q - Math.floor(q); }, sails = [], pots = [], benches = [], tanks = [], posts = [], stairs = [];
    plan.roofs.forEach((r, i) => { if (i % 3 !== 1) sails.push({ x: r.x, y: r.y, z: r.z + (r.low ? -0.4 : 0.2), yaw: (rnd(i, 1) - 0.5) * 0.25 }); else tanks.push({ x: r.x + r.w * 0.22, y: r.y + 0.25, z: r.z - 1.2, scale: 0.72 }); pots.push({ x: r.x - r.w * 0.33, y: r.y, z: r.z - 1.9, scale: 0.7 + 0.4 * rnd(i, 2) }, { x: r.x + r.w * 0.36, y: r.y, z: r.z + 1.1, scale: 0.6 + 0.3 * rnd(i, 3) }); benches.push({ x: r.x, y: r.y, z: r.z + 1.2 }); });
    for (let x = -88; x < -12; x += 8.4) { if (x > -52 && x < -40) continue; { const px = x + 2 * rnd(x, 4), pz = 2 + rnd(x, 5); pots.push({ x: px, y: at(px, pz) - 0.03, z: pz, scale: 0.8 + 0.6 * rnd(x, 6) }); } posts.push({ x: x + 4, y: Y.flags, z: 4.7 }); }
    for (const [x, y, z, yaw] of [[-91.1, 0.3, -1, 0], [-51.1, 0.3, -1, 0], [-41.9, 0.3, -1, 0], [-11.3, 0.3, -1, 0]]) stairs.push({ x, y, z, yaw });
    await rest(); many(N.sail, sails, { far: N.sail_far, farAt: 260, tile: 60 }); await rest(); many(N.planter, pots, { tile: 40, keep: 0.1 }); await rest(); many(N.bench, benches, { tile: 60, keep: 0.25 }); many(N.tank, tanks, { keep: 0.09 }); await rest(); many(N.lamp, posts, { tile: 60, keep: 0.4 }); many(N.stair, stairs, { tile: 60, keep: 0.15 });
    once(N.bridge, { at: [-45.8, 0.25 + UP, WALLS + 2.6], keep: 0.3 }); once(N.bridge, { at: [-45.8, 0.25 + UP + H, WALLS + 0.4], keep: 0.3 });
    await rest();
    // the water, and reeds and grass where it ends
    const looks = poolLooks({ ctx, kit, mouth, M, S }), whole = (gs) => { const g = mergeGeometries(gs); gs.forEach((q) => q.dispose()); return g; };
    const slab = whole(pool.stone.map(([g, kind]) => { const p = g.attributes.position, n = p.count, rim = new Float32Array(n); for (let i = 0; i < n; i++) rim[i] = kind < 2 ? 9 : Math.max(0, Math.min(18 - p.getZ(i), p.getZ(i) - 3.7, ...POOLS.map(([x0, x1]) => Math.abs(p.getX(i) - (x0 + x1) / 2)).map((d, j) => (d < (POOLS[j][1] - POOLS[j][0]) / 2 + 3 ? (POOLS[j][1] - POOLS[j][0]) / 2 + 2.2 - d : 9)))); g.setAttribute('aRim', new THREE.BufferAttribute(rim, 1)); g.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(n).fill(kind), 1)); return geo(g); }));
    group.add(add(slab, looks.stone, 'cliffs-pool-stone')); const sheet = whole(pool.water), wet = new THREE.Mesh(sheet, looks.water); wet.name = 'cliffs-pool'; wet.userData.noShadow = true; own.push(sheet); group.add(wet);
    const reeds = partOf('reeds', N.planter.prims.filter((p) => p.surface.startsWith('leaf'))), bed = [];
    for (const [x0, x1] of POOLS) { for (let i = 0; i < 9; i++) bed.push({ x: x0 + 0.7 + 1.5 * rnd(i, x0), y: Y.water - 0.75, z: 6.8 + i * 0.95, yaw: i * 2.1, scale: 0.75 + 0.4 * rnd(i, 7) }); for (let i = 0; i < 4; i++) bed.push({ x: x1 - 0.7 - i * 0.95, y: Y.water - 0.55, z: 6.7 + 0.5 * rnd(i, 9), yaw: i * 1.3, scale: 0.55 + 0.25 * rnd(i, 8) }); }
    await rest(); many(reeds, bed, { tile: 40, keep: 0.3 }); await rest();
    // left out: benches by the water, mats to sit on, jars by the stair
    const turn = (p) => own.push(p) && geo(p), clay = M.matte([0.42, 0.17, 0.09], { vary: 0.35 }), cloth = (a, b) => M.matte(a, { twoSided: true, vary: 0.3, pattern: (u) => mix(vec3(...b), vec3(1), smoothstep(0.32, 0.36, TSL.fract(u.y.mul(3.4)).sub(0.5).abs())) });
    const jar = turn(new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.24, 0.16], [0.27, 0.33], [0.2, 0.5], [0.1, 0.57], [0.13, 0.64], [0.11, 0.64], [0.08, 0.56]].map((q) => new THREE.Vector2(...q)), 20)); table.clay = clay; table.mat_a = cloth([0.5, 0.33, 0.2], [0.34, 0.3, 0.36]); table.mat_b = cloth([0.24, 0.2, 0.19], [1.7, 1.35, 1.1]);
    await rest(); many(partOf('jar', [{ geometry: jar, surface: 'clay' }]), [[-14.2, 3.1, 1.1], [-14.9, 3.4, 0.8], [-14.5, 3.8, 0.6], [-43.3, 3.2, 1.2], [-42.7, 3.7, 0.8], [-28.9, 5, 0.7]].map(([x, z, scale], i) => ({ x, y: z > 4.1 ? Y.flags : at(x, z) - 0.02, z, yaw: i, scale })), { keep: 0 });
    const rug = (w, d, k) => { const g = new THREE.PlaneGeometry(w, d, 12, 8).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.025 + 0.03 * Math.abs(noise3(p.getX(i) * 1.7, k, p.getZ(i) * 1.7))); g.computeVertexNormals(); return turn(g); };
    once(partOf('rug-a', [{ geometry: rug(2.6, 1.5, 1), surface: 'mat_a' }]), { at: [-20.5, at(-20.5, 17.3) + 0.015, 17.3], yaw: 0.06, cast: false, keep: 0.02 }); once(partOf('rug-b', [{ geometry: rug(2.1, 1.3, 2), surface: 'mat_b' }]), { at: [-32.6, at(-32.6, 17.3) + 0.015, 17.25], yaw: -0.1, cast: false, keep: 0.02 });
    many(N.bench, [{ x: -35.6, y: Y.flags, z: 17.4, yaw: 0.04 }, { x: -58, y: Y.flags, z: 17.4 }, { x: -69, y: Y.flags, z: 17.4 }], { tile: 60, keep: 0.25 });
  }
  await ctx.breathe();
  if (V.village_1) {
    // what fell from the brow long ago lies on the slope in front, half in the sand, thickest under the two ends
    const lie = ctx.land.local(place), fallen = (k) => Array.from({ length: 13 }, (_, i) => { const q = (n) => 0.5 + 0.5 * noise3(i * 3.7 + n * 1.9, k * 5 + n, 8), e = i < 9 ? (i % 2 ? 1 : -1) * (72 + 46 * q(1)) : -60 + 120 * q(1), z = 24 + 34 * q(2), s = 0.3 + 0.75 * q(3) ** 2; return { x: e, y: lie(e, z) - 1.1 * s, z, yaw: i * 2.4 + k, scale: s }; }).filter((q) => Math.abs(q.x) > 24);   // none before the middle, which is where people stop to look
    for (let k = 1; k <= 5; k++) { once(V[`village_${k}`], { at: [VILLAGE.x, VILLAGE.y, VILLAGE.z], far: V[`village_${k}_far`], farAt: 330 }); await rest(); }
    if (V.slab_a) many(V.slab_a, [{ x: -3, y: -0.4, z: -33, yaw: 0.6 }, { x: 98, y: -0.5, z: 1, yaw: 2.1, scale: 1.2 }, { x: -99, y: -0.6, z: 0.5, yaw: 0.9, scale: 1.3 }, { x: -101, y: 2, z: -2, yaw: 2.6, scale: 1 }, { x: 88, y: -1.5, z: 11, yaw: 4, scale: 0.9 }, { x: -104, y: -0.8, z: 7, yaw: 5.1, scale: 1.1 }, { x: 103, y: -0.6, z: 7, yaw: 0.4, scale: 1.4 }, { x: 94, y: -0.9, z: 7.5, yaw: 3.3, scale: 0.8 }, { x: 13, y: -0.7, z: -3.6, yaw: 2.9, scale: 0.6 }, { x: 70, y: -0.8, z: -3.4, yaw: 1.4, scale: 0.7 }, ...fallen(0)], { shape: V.slab_a_far });
    await rest(); if (V.slab_b) many(V.slab_b, [{ x: 3, y: -0.5, z: -38, yaw: 2.4, scale: 1.1 }, { x: 62, y: -1.6, z: 13, yaw: 1.2, scale: 0.8 }, { x: 30, y: -1.7, z: 14, yaw: 5.2, scale: 0.7 }, { x: -96, y: -1.2, z: 6, yaw: 0.2, scale: 0.8 }, { x: 98, y: -1, z: 9, yaw: 2, scale: 1 }, { x: 34, y: -1.2, z: -5.2, yaw: 3.7, scale: 0.55 }, { x: 88, y: -1.1, z: -4.5, yaw: 0.9, scale: 0.7 }, ...fallen(1)], { shape: V.slab_b_far });
    await rest(); if (V.rubble) many(V.rubble, Array.from({ length: 34 }, (_, i) => ({ x: 4 + i * 2.75, y: 0.12, z: -6 + 7 * Math.abs(noise3(i * 0.7, 3, 1)) + (i % 3) * 3, yaw: i * 1.7, scale: 0.7 + 0.6 * Math.abs(noise3(i, 8, 2)) })), { keep: 0.09 });
  }
  // ---- where people walk. On the ledge the floor is a sheet of its own, read as it is drawn; past it the land is
  { await rest(); const walks = await buildGround({ ctx, place, at, rest }); own.push(walks); group.add(walks.group); }
  await E.ready; await sheets.ready(); await kit.send([E.pic, ...sheets.arrived()]); await kit.ready();
  group.traverse((o) => { if (o.isMesh) stats.tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); stats.tris = Math.round(stats.tris);
  const joined = { earth: E.earthJoined, warm: lit(() => toneOf().add(0.5).toUint()) };
  const dress = (name) => { const w = joined[name] || table[name]; if (!w) throw new Error(`the dwellings from afar: no dress for "${name}"`); if (w.isMaterial) return w; const { as, own: mine = false, ...o } = w; return (mine ? sheets : kit).surface(as, { ...o, far: true, copies: 'joined', shadow: L }); };
  const far = await makeFar({ ctx, kit, stood, rock, dress, rest: pace(ctx.breathe, 2) }); own.push(far); await sheets.ready(); await kit.send(sheets.arrived());
  // which side shows is chosen here: the loader measures from the middle, and this place is two hundred metres wide. Nothing in it moves, so it is left out of three's walk
  const eye = new THREE.Vector3(); let side = null, still = false; Object.defineProperty(stats, 'side', { enumerable: true, get: () => side });
  const tick = (dt, { camera }) => { if (!still) { still = true; freeze(group); } side = sideOf(group.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld)), camera.fov, side); near.visible = side === 'near'; far.group.visible = !near.visible; };
  const shown = () => { if (ctx.rooms.cliffs) ctx.rooms.cliffs.visible = false; };   // the plain room in the rock
  return { group, far: far.group, footprints: feet, tick, shown, stats, dispose() { if (ctx.rooms.cliffs) ctx.rooms.cliffs.visible = true; own.forEach((o) => o.dispose()); M.dispose(); sheets.dispose(); } };
}
