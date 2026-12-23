// app/home/world/areas/cave/dig.js: WHAT STANDS IN THE CAVE and in the yard before it, and why it stands there. Own frame (plan.js): z 0 the mouth, -z in.
// The craft lies in the back wall under the hole it made. A way 14 m wide is kept clear for a road all round the cave, in at the mouth, under the craft's raised
// rim and out again (onWay): nothing here may stand on it, and a check holds that (app/test/hub-rock.test.js).
import { outfit, makers } from './wear.js';
import { noise3 } from './rock.js';

export const DEPTH = 142;
export const CRAFT = { at: [-14, 9.5, -124], tilt: 21, yaw: 0.12, r: 22 };   // tilt: degrees, its front rim up
export const MIRROR = { at: [-14, 80, -97.5], to: [-14, 9, -121], r: 5 };
export const HELIO = { x: 70, z: -350, up: 10 };   // the first mirror, on the high wall's edge: sun at every winter hour, and the hole in plain view
// the clear way: a ring round WAY.x, WAY.z, open to the mouth
export const WAY = { x: 4, z: -58, a: 31.5, b: 46, half: 7 };
export const onWay = (x, z, r = 0) => { const u = (x - WAY.x) / WAY.a, v = (z - WAY.z) / WAY.b, l = Math.hypot(u, v) || 1e-6, k = Math.hypot((x - WAY.x) * (1 - 1 / l), (z - WAY.z) * (1 - 1 / l)); return k < WAY.half + r || (z > -20 && z < 50 && x > -6 - r && x < 14 + r); };

const MASTS = [[-39, -40, 0.7], [41, -20, -0.9], [47, -62, -1.5], [-46, -94, 1.4], [16, -84, 2.4]];
const aim = [[-10, 0, -62], [6, 0, -42], [6, 2, -66], [-24, 12, -118], [-10, 14, -112]];
export const LAMPS = [...MASTS.map(([x, z], i) => ({ at: [x, 9.2, z], to: aim[i], power: i > 2 ? 300 : 210, reach: 74, colour: [1, 0.86, 0.66], soft: 10, wide: 0.35 })),
  { at: [-31, 1.6, -108], to: [-22, 12, -118], power: 60, reach: 34, colour: [1, 0.74, 0.44] }, { at: [3.5, 1.6, -113], to: [-6, 12, -118], power: 60, reach: 34, colour: [1, 0.74, 0.44] }, { at: [4, 5, -62], to: [4, 0, -62], power: 40, reach: 24, colour: [1, 0.7, 0.4] },
  { at: [-52, 3.2, 10], to: null, power: 14, reach: 22, colour: [1, 0.7, 0.4], night: true }, { at: [-55, 0.8, -58], to: [-62, 30, -84], power: 210, reach: 60, colour: [1, 0.72, 0.42], wide: 0.2 }, { at: [57, 0.8, -88], to: [58, 32, -112], power: 210, reach: 60, colour: [1, 0.72, 0.42], wide: 0.2 },
  { at: [-14, 12, -118], to: null, power: 12, reach: 26, colour: [0.5, 0.95, 1], soft: 20 }];

// [name, x, z, yaw, scale]. y is the floor's
export const SET = [
  // the middle: the dig squares under the gantry, their spoil, the row of ribs that holds the roof where it broke
  ['trench', 4, -62, 0], ['gantry', 4, -63, 0], ['heap_small', 6, -38, 1], ['heap_small', -4, -44, 2.2, 0.8], ['sieve', 11, -42, 0.4], ['sieve', 13.5, -44.5, 0.9], ['table', 1, -48, 0.1], ['barrow', 9, -46, 2], ['bucket', 7, -47.5, 0], ['bucket', 2.4, -49, 0], ['bucket', -1.6, -55.5, 0], ['stake_line', 4, -51.6, 0], ['duckboard', -4, -52, 1.57], ['duckboard', -4, -54.4, 1.57], ['crate', 14.6, -50, 0.2], ['crate_open', 15.2, -52, 1.1],
  ['generator', 14, -76, 0.4], ['jerry', 12.2, -76.6, 1], ['jerry', 11.8, -76.1, 2], ['drum', 9.6, -78, 0.8], ['barrel', 16.4, -72, 0], ['barrel', 17.1, -72.6, 0],
  // the left wall: huts, tents, the air
  ['cabin', -46, -22, 1.35], ['cabin', -47.5, -29.5, 1.42], ['tent', -45, -50, 1.7], ['tent', -46, -58, 1.5], ['tent', -52, -68, 1.2], ['crate', -39, -55, 0.5], ['crate', -39.4, -56.3, 0.1], ['crate', -39.2, -55.6, 0.9], ['barrel', -40, -47, 0], ['drum', -41, -78, 1.9], ['drum', -43.4, -80, 0.3], ['duct_fan', -56, -4, 1.57],
  // the right wall: sorting, and the way the spoil goes out
  ['shade', 49, -34, 0.1], ['table', 48, -33, 1.5], ['table', 51, -35.5, 1.6], ['crate', 45, -38, 0.3], ['crate', 46.4, -38.3, 0], ['crate', 45.6, -39.8, 1.2], ['crate_open', 53.4, -31, 0.6], ['heap', 52, -80, 0.7], ['heap_small', 45, -74, 2], ['cart', 43.4, -52, 1.57], ['barrow', 47, -45, 4], ['generator', 55, -52, 1.6], ['drum', 52, -57, 0],
  // round the craft
  ['props_row', -20, -127, 0], ['props_row', -9, -127.4, 0.08], ['crate', 12, -112, 0.4], ['crate_open', 13.6, -113, 1.3], ['barrel', -36, -110, 0], ['duckboard', -34.5, -112, 0.2], ['cone', -30, -104.8, 0], ['cone', -14, -103.8, 0], ['cone', 2, -105, 0], ['lamp', -31, -108, 2.6], ['lamp', 3.5, -113, 3.6], ['lamp', 12, -70, 4.2], ['lamp', -5, -52, 2.2],
  // the yard outside
  ['cabin', -66, 16, 0.12], ['cabin', -74.5, 17.5, 0.12], ['cabin', -60, 27, 1.62], ['generator', -50, 24, 0.2], ['generator', -50, 28, 0.2], ['jerry', -47.6, 26, 0], ['drum', -44, 30, 0.6], ['shade', -80, 30, 0.2], ['table', -80, 30, 0], ['watch', -13, 12, 3.14], ['fence', -45.5, 6, 0], ['fence', -42, 6.2, 0.06], ['fence', -38.5, 6.2, -0.05], ['fence', -35, 6, 0.03], ['fence', -31.5, 6, 0], ['fence', -28, 6.4, -0.12], ['fence', 23, 7, 0], ['fence', 26.5, 7, 0.04], ['fence', 30, 7.3, 0.1],
  ['heap', 60, 24, 0.4, 1.25], ['heap', 73, 31, 2.1, 1.1], ['heap', 84, 20, 4, 1], ['heap_small', 49, 32, 1], ['barrow', 46, 26, 1], ['barrel', -57.6, 13, 0], ['barrel', -57, 13.7, 0], ['crate', -48, 15, 0.2], ['crate', -46.5, 15.4, 1.3], ['cone', -8, 14, 0], ['cone', 16, 14, 0],
];
// metres off the floor: a heap's foot is sunk, the wagon stands on its rails, the duct meets the fan
const LIFT = { heap: -0.25, heap_small: -0.2, cart: 0.2, duct: 0.17 };
const line = (name, n, f) => Array.from({ length: n }, (_, i) => [name, ...f(i)]);
SET.push(...line('duct', 17, (i) => [-55 - 3.4 * Math.sin(i / 16 * Math.PI) , -9 - 5 * i, 1.57]), ...line('rails', 17, (i) => [43.4, -72 + 5 * i, 1.57]));
// what is not on the floor or lies tilted: [name, x, y, z, yaw, tilt]
const CONVEYOR = Array.from({ length: 9 }, (_, i) => ({ x: 45.5, y: 0.4 + i * 0.32, z: -44 + i * 5.98 }));

export async function furnish({ ctx, kit, g, L, S, DIM, place, h, floor, own, beamPower, toW }) {
  const { THREE, TSL } = ctx, { Fn, vec3, float, positionWorld, normalWorld, normalize, cameraPosition, dot, abs, mix, smoothstep, attribute, mx_noise_float, uv, pow, length } = TSL, M = makers({ ctx, kit, L }), K = kit.light; own.push({ dispose: M.dispose });
  const yAt = (x, z) => (z < 2 ? floor.at(x, z) : h(x, z));

  // ---- the craft's skin: one smooth metal, a little different from plate to plate, sanded by the dust that lies on it, burnt where the mask says ----
  const skin = ({ colour, rough, metal, burn = 1 }) => { const m = M.basic({}); m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), k = attribute('color', 'vec4'), u = uv(), cloud = mx_noise_float(P.mul(0.35)).mul(0.5).add(0.5), fine = mx_noise_float(vec3(u.x.mul(0.9), u.y.mul(14), 3)).mul(0.5).add(0.5);
      const soot = smoothstep(0.08, 0.75, k.z.mul(burn).add(mx_noise_float(P.mul(0.9)).mul(0.16))), heat = smoothstep(0.02, 0.3, k.z).mul(float(1).sub(soot)), dust = smoothstep(0.25, 0.95, N.y).mul(smoothstep(0.2, 0.62, mx_noise_float(P.mul(0.55)).mul(0.5).add(mx_noise_float(P.mul(2.3)).mul(0.2)).add(0.62))).mul(0.8);
      let alb = vec3(...colour).mul(cloud.mul(0.22).add(0.86)).mul(fine.mul(0.08).add(0.96)); alb = mix(alb, vec3(0.42, 0.27, 0.19), heat.mul(0.55)); alb = mix(alb, vec3(0.035, 0.03, 0.028), soot); alb = mix(alb, vec3(0.62, 0.6, 0.56), k.y.mul(0.35)); alb = mix(alb, vec3(0.55, 0.32, 0.2), dust);
      const r = float(rough).add(cloud.mul(0.12)).add(soot.mul(0.5)).add(dust.mul(0.5)).min(0.98); return K.fog(M.shine({ P, N, alb, rough: r, metal: float(metal).mul(float(1).sub(soot.max(dust))), ao: k.x }).add(gleam(P, N, r, alb).mul(k.x.div(DIM).min(1))), P); })(); return m; };
  // what a smooth hull mirrors in here: the bright mouth, and the lamps as long soft lights
  const mouthAt = toW([0, 17, 4]), gleam = (P, N, r, alb) => { const V = normalize(cameraPosition.sub(P)), R = TSL.reflect(V.negate(), N), v = vec3(mouthAt.x, mouthAt.y, mouthAt.z).sub(P), d = length(v), s = dot(R, v.div(d)), wide = float(60).div(d.add(20)).min(0.7), day = vec3(K.U.oAmb).add(vec3(0.55, 0.3, 0.18).mul(K.U.oSun).mul(0.5)), sharp = float(1).sub(r);
    let c = day.mul(smoothstep(float(1).sub(wide).sub(r.mul(0.5)), float(1).sub(wide.mul(0.4)), s)).mul(sharp).mul(1.5);
    for (const l of L.lamps.slice(0, 7)) { const w = vec3(l.at.x, l.at.y, l.at.z).sub(P), e = length(w); c = c.add(vec3(...l.colour).mul(pow(dot(R, w.div(e)).max(0), float(4).div(r.mul(r).add(0.02)))).mul(l.power).mul(0.9).div(e.mul(e).add(60)).mul(sharp)); }
    return c.mul(alb.mul(1.5).add(0.1)); };

  const steel = { as: 'steel', low: [0, 0], stain: 'rust' }, table = {
    hull: skin({ colour: [0.27, 0.262, 0.25], rough: 0.17, metal: 0.92 }), hullburnt: skin({ colour: [0.2, 0.17, 0.15], rough: 0.55, metal: 0.4, burn: 1.6 }), ribs: M.matte([0.2, 0.185, 0.16], { rough: 0.5, metal: 0.5, dust: 0.6 }), cells: M.matte([0.27, 0.22, 0.17], { rough: 0.8 }), core: M.matte([0.03, 0.028, 0.03], { rough: 0.6 }), glow: null,
    paint: { as: 'painted', tint: [1.35, 0.78, 0.2], rust: 0.5 }, paint2: { as: 'painted', tint: [0.62, 0.72, 0.68], rust: 0.45 }, steel, zinc: { as: 'painted', metal: 0.5, rust: 0.18, low: [0, 0] }, timber: { as: 'timber', tint: [1.3, 1.05, 0.82], low: [0, 0] }, concrete: { as: 'concrete', tint: [1.3, 1.08, 0.95], streak: 0.5 },
    canvas: M.matte([0.47, 0.39, 0.27], { rough: 0.95, twoSided: true, thin: 0.3, vary: 0.35, dust: 0.6 }), rubber: M.matte([0.028, 0.026, 0.025], { rough: 0.7, dust: 0.5 }), earth: { as: 'gravel', tint: [1.02, 0.78, 0.64], scale: 1.2 }, rock: { as: 'sandstone', wear: 0.8, wearCol: [0.68, 0.37, 0.22], low: [0, 0], relief: 0.8 },
    lampglass: kit.glow([1, 0.86, 0.62], { power: 7, night: false }), glass: M.glass({ see: 0.55 }), mirror: M.mirror(),
  };
  // the strips that still shine: slowly, not together, some dead
  { const m = M.basic({}); m.colorNode = Fn(() => { const P = positionWorld, k = smoothstep(-0.15, 0.35, mx_noise_float(P.mul(0.22))), breath = TSL.sin(TSL.time.mul(0.5).add(P.x.mul(0.13))).mul(0.25).add(0.75); return K.fog(vec3(0.32, 0.86, 1).mul(k.mul(breath).mul(1.5).add(0.02)), P); })(); table.glow = m; }
  const O = outfit({ kit, L, S, dim: DIM, table }), put = (o) => { g.add(o); return o; };
  const need = async (rel) => { try { return await kit.load(rel); } catch (e) { console.error(`the cave: ${rel} is not there (${e.message})`); return {}; } };
  const [C, D] = await Promise.all([need('cave/craft.glb'), need('cave/dig.glb')]); await ctx.breathe(); if (!ctx.alive()) return null;

  if (C.craft) {
    // Blender's -y is the file's +z, which looks out of the mouth; the tilt lifts that edge
    put(O.one(C.craft, { at: CRAFT.at, yaw: CRAFT.yaw, tilt: -CRAFT.tilt * Math.PI / 180 }));
    for (const [n, x, z, yaw, tilt] of [['plate_a', 20, -108, 0.7, 0.1], ['plate_b', -40, -101, 2.4, -0.2], ['plate_c', -33, -118, 4.1, 0.15], ['plate_c', 24, -92, 1.2, 0], ['plate_b', 10, -115, 5.2, 0.25]]) if (C[n] && !onWay(x, z, 1.5)) put(O.one(C[n], { at: [x, yAt(x, z) - 0.05, z], yaw, tilt }));
  }
  if (D.gantry) {
    const by = new Map(); for (const [n, x, z, yaw, scale = 1] of SET) { if (!by.has(n)) by.set(n, []); by.get(n).push({ x, y: yAt(x, z) + (LIFT[n] || 0), z, yaw, scale }); }
    for (const [n, list] of by) { if (!D[n]) { console.error(`the cave: no ${n} in the dig's file`); continue; } put(O.many(D[n], list, { far: D[n + '_far'] || null, farAt: /gantry|cabin|heap|trench/.test(n) ? 260 : 95, tile: 90 })); } await ctx.breathe();
    put(O.many(D.mast, MASTS.map(([x, z, yaw]) => ({ x, y: yAt(x, z), z, yaw })), { far: D.mast_far, farAt: 220 }));
    put(O.many(D.rib, [[-14, -73], [-14, -84], [-14, -95]].map(([x, z], i) => ({ x, y: yAt(x, z) - 0.3, z, yaw: (i - 1) * 0.015, scale: 1.86 })), { far: D.rib_far, farAt: 260 }));
    // scaffold: a tower on each side of the craft, up to its torn back
    const bays = [], ends = [], ladders = [], feet = [], tops = []; for (const [x0, z0, nx, nz, top] of [[9.5, -121, 4, 3, 7], [-47, -120, 3, 3, 5]]) for (let k = 0; k < nz; k++) for (let j = 0; j < top - k; j++) { for (let i = 0; i < nx; i++) { const q = { x: x0 + 2.5 * i, y: yAt(x0 + 4, z0) + 0.16 + 2 * j, z: z0 - 1.25 * k }; bays.push(q); if (!j) feet.push({ ...q }); if (j === top - k - 1) tops.push({ ...q }); } ends.push({ x: x0 + 2.5 * nx - 1.25, y: yAt(x0 + 4, z0) + 0.16 + 2 * j, z: z0 - 1.25 * k }); if (!k) ladders.push({ x: x0 + 2.5 * (j % 2), y: yAt(x0 + 4, z0) + 0.16 + 2 * j, z: z0 }); }
    put(O.many(D.scaffold, bays, { far: D.scaffold_far, farAt: 120, tile: 60 })); put(O.many(D.scaffold_end, ends, { tile: 60 })); if (D.scaffold_base) put(O.many(D.scaffold_base, feet, { tile: 60 })); if (D.scaffold_top) put(O.many(D.scaffold_top, tops, { tile: 60 })); put(O.many(D.scaffold_ladder, ladders, { tile: 60 }));
    for (const c of CONVEYOR) put(O.one(D.conveyor, { at: [c.x, yAt(c.x, c.z) + c.y - 0.4, c.z], yaw: 1.5708, roll: 0.053, far: D.conveyor_far, farAt: 160 }));
    // broken roof: slabs under the hole and round the walls, and a torn rim on top
    const rocks = { rock_a: [], rock_b: [], rock_c: [] }, names = Object.keys(rocks), R = (i, j) => { const q = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return q - Math.floor(q); };
    for (let i = 0; i < 150; i++) { const a = R(i, 1) * 6.283, under = i < 60, r = under ? 6 + 22 * Math.sqrt(R(i, 2)) : 0, side = R(i, 3) < 0.5 ? -1 : 1, z = under ? -113 + r * Math.sin(a) * 0.7 : -6 - 128 * R(i, 4), x = under ? -14 + r * Math.cos(a) : side * (floor.half(z) - 1 - 7 * R(i, 5) ** 1.6), s = (0.25 + 0.95 * R(i, 6) ** 2.2) * (under ? 1.15 : 0.9); if (onWay(x, z, 1.8 * s + 0.4) || SET.some((q) => Math.hypot(q[1] - x, q[2] - z) < 3.5)) continue; rocks[names[i % 3]].push({ x, y: yAt(x, z) - 0.3 * s, z, yaw: a * 3, scale: s }); }
    // at both feet of the mouth, where the land's face and the room's edge do not quite meet
    for (const s of [-1, 1]) rocks.rock_a.push({ x: s * 47.5, y: -0.6, z: 0.5, yaw: s, scale: 1.7 }, { x: s * 50, y: -0.5, z: 3.5, yaw: 2 * s, scale: 1.2 }), rocks.rock_b.push({ x: s * 48.5, y: 1.6, z: -1.5, yaw: 1 + s, scale: 1.8 }, { x: s * 46, y: -0.4, z: 4.5, yaw: 3 + s, scale: 0.9 });
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + 0.1 * R(i, 9), r = place.shaft.r + 1.6 + 3.2 * R(i, 8), x = place.shaft.x + r * Math.cos(a), z = place.shaft.z + r * Math.sin(a), q = toW([x, 0, z]); if (Math.abs(x - MIRROR.at[0]) < 4 && z > place.shaft.z) continue; rocks[names[i % 3]].push({ x, y: ctx.land.at(q.x, q.z) - place.y - 0.25, z, yaw: a * 5, scale: 0.35 + 0.55 * R(i, 7) }); }
    for (const n of names) if (D[n]) put(O.many(D[n], rocks[n], { far: D[n + '_far'] || null, farAt: 120, tile: 80 }));
    // the mirror over the hole
    const qz = MIRROR.at[2] + 1.5, q = toW([MIRROR.at[0], 0, qz]), foot = ctx.land.at(q.x, q.z) - place.y; put(O.one(D.mirror_base, { at: [MIRROR.at[0], foot - 0.2, qz], scale: (MIRROR.at[1] - foot) / 6 }));
  }
  // the two faces: the upper one follows the sun (aimAt, below), the lower one never moves: it stands halfway between the upper one and the craft
  const V3 = (q) => new THREE.Vector3(...q), hq = toW([HELIO.x, 0, HELIO.z]), hy = ctx.land.at(hq.x, hq.z) - place.y, upper = V3([HELIO.x, hy + HELIO.up, HELIO.z]), z0 = V3([0, 0, 1]); let face = null;
  if (D.mirror_face) { const low = put(O.one(D.mirror_face, { at: MIRROR.at, cast: false })); low.quaternion.setFromUnitVectors(z0, upper.clone().sub(V3(MIRROR.at)).normalize().add(V3(MIRROR.to).sub(V3(MIRROR.at)).normalize()).normalize());
    face = put(O.one(D.mirror_face, { at: upper.toArray(), scale: 1.6, cast: false })); put(O.one(D.mirror_base, { at: [HELIO.x, hy - 0.3, HELIO.z], scale: (HELIO.up + 0.3) / 6 })); }

  // ---- cables on the floor, from the generators to every mast, hut and tent: slack, never straight ----
  { const cab = (a, b, n) => { const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16, w = Math.sin(t * Math.PI) * (1.6 + noise3(n, 1, 2)), x = a[0] + (b[0] - a[0]) * t + w * noise3(t * 4, n, 5), z = a[1] + (b[1] - a[1]) * t + w * noise3(t * 4, n, 9); pts.push(new THREE.Vector3(x, yAt(x, z) + 0.03, z)); } const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.032, 5); own.push(t); const c = new Float32Array(t.attributes.position.count * 4); for (let i = 0; i < c.length; i += 4) c.set([DIM, 0, 0, 1], i); t.setAttribute('color', new THREE.BufferAttribute(c, 4)); const m = new THREE.Mesh(t, table.rubber); m.name = 'cave-cable'; m.userData.noShadow = true; g.add(m); };
    [[[14, -76], [16, -84]], [[14, -76], [12, -70]], [[14, -76], [3.5, -113]], [[14, -76], [9.6, -121]], [[55, -52], [47, -62]], [[55, -52], [49, -34]], [[55, -52], [41, -20]], [[-46, -94], [-43, -80]], [[-43, -80], [-39, -40]], [[-46, -94], [-31, -108]], [[-46, -94], [-47, -120]], [[-39, -40], [-46, -24]], [[-50, 24], [-56, -4]], [[-50, 26], [-60, 27]], [[-50, 25], [-39, -10]], [[-39, -10], [-39, -40]]].forEach(([a, b], n) => cab(a, b, n * 3.7)); }

  // ---- the beam: dust in the light, thicker along its edge than a clean light would be ----
  { const a = new THREE.Vector3(...MIRROR.at), b = new THREE.Vector3(...MIRROR.to), d = b.clone().sub(a), top = 0.12; for (const [r, k] of [[MIRROR.r, 1], [MIRROR.r * 0.62, 0.8]]) { const c = new THREE.CylinderGeometry(r, r, d.length() * (1 - top), 40, 1, true), m = M.basic({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); own.push(c);
      m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), V = normalize(cameraPosition.sub(P)), t = TSL.time.mul(0.05), dust = mx_noise_float(P.mul(0.16).add(vec3(0, t.mul(1.4), t))).mul(0.55).add(mx_noise_float(P.mul(0.7).add(vec3(t, t.mul(3), 0))).mul(0.25)).add(0.75).max(0); return beamPower.mul(pow(abs(dot(N, V)), float(3.4))).mul(dust).mul(vec3(1, 0.8, 0.6)).mul(0.042 * k).mul(float(1).sub(K.haze(P))); })();
      const mesh = new THREE.Mesh(c, m); mesh.position.copy(a).addScaledVector(d, 0.5 + top / 2); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.clone().normalize()); mesh.name = 'cave-beam'; mesh.userData.noShadow = true; mesh.renderOrder = 3; g.add(mesh); } }

  // the upper face stands halfway between the sun and the lower one; at night it lies flat
  const inv = g.parent.matrixWorld.clone().invert(), send = V3(MIRROR.at).sub(upper).normalize(), aimAt = (s) => { if (face) face.quaternion.setFromUnitVectors(z0, s.el > 1 ? s.dir.clone().transformDirection(inv).add(send).normalize() : V3([0, 1, 0.05]).normalize()); };
  return { aim: aimAt, tick: null };
}
