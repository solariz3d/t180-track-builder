// app/home/world/areas/grandstand/dress.js: WHAT THE STAND AND THE AIRFIELD ARE MADE OF, and how their pieces are set down. Both areas use it.
//
//   WEAR            the kit's surface for each material name the shapes carry (kit/README.md has the options)
//   placer(ctx, place, kit, group)
//     .one(part, opts) .many(part, places, opts)     as the kit's, with WEAR on and the lamps lit; opts.wear adds to it
//     .inWorld(object)      hangs something made in the world's own metres (the kit's shadow on the land) in the area's turned group
//     .world(x, y, z)       a point of the area in the world
//     .lamps(list)          the kit's lamp list from the area's own metres
//   farLamps(ctx, object, lamps)   lights a far copy with the place's lamps -> dispose
//   grains(names)           the kit's scans over their own mean, by name
//   areaPoint(ctx, place)   .point(P) a world point in the area's own metres, .turn(d) a direction, both TSL
//   standWear(ctx, place, kit, G)   the stand's own surfaces, which know where along it they are, so no bay is another's twin: .on(object, S) puts them on what is
//                           made of them (rows of rock, planks, the undersides cast in boards), .face(S) the quarried face; rockFace(ctx, material) is its shape
import { toWorld, yawOf } from '../plan.js';
import { grainOf } from '../../kit/surface.js';
import { plain } from './rock.js';
import { XS, DOORS, ROWS } from './layout.js';

const ROCK = { low: [0, 0], dust: 0.6, streak: 0.12, wear: 0.4, wearCol: [0.62, 0.36, 0.23] };   // freshly cut rock: paler and flatter than the wall, dust on every tread
export const WEAR = {
  concrete: { low: [0, 0], dust: 0.5, streak: 0.6, tint: [1.12, 1.03, 0.92] }, boards: { as: 'concrete', low: [0, 0], dust: 0, streak: 0.15, tint: [1.05, 0.98, 0.9] },
  sandstone: { ...ROCK, tint: [1.02, 1.12, 1.15] }, rockpale: { as: 'sandstone', ...ROCK, tint: [1.22, 1.62, 1.85] }, rockdark: { as: 'sandstone', ...ROCK, tint: [0.72, 0.68, 0.7] },
  cutrock: { as: 'sandstone', low: [0, 0], dust: 0, streak: 0.6, tint: [0.42, 0.52, 0.55] },
  timber: { low: [0, 0], dust: 0.2, streak: 0, tint: [2.0, 1.75, 1.4] }, sand: { low: [0, 0] }, steel: { low: [0, 0] }, painted: { low: [0, 0], metal: 0.4, rust: 0.25 },
  solar: { as: 'painted', low: [0, 0], tint: [0.05, 0.075, 0.13], rough: -0.45, metal: 0.25, rust: 0, wear: 0, streak: 0, dust: 0.12, relief: 0.1 },
  glass: { as: 'painted', low: [0, 0], tint: [0.05, 0.075, 0.08], rough: -0.55, metal: 0.55, rust: 0, wear: 0, streak: 0.2, dust: 0, relief: 0.05 },
  white: { as: 'painted', low: [0, 0], tint: [1.45, 1.42, 1.36], rust: 0.12, streak: 0.55 }, rust: { as: 'steel', low: [0, 0], tint: [1.7, 1.35, 1.1] },
  canvas: { as: 'adobe', low: [0, 0], tint: [0.62, 0.86, 0.9], relief: 0.4, streak: 0.2 }, rubber: { as: 'asphalt', tint: [0.55, 0.55, 0.55], dust: 0.5 },
  leaf: { as: 'adobe', low: [0, 0], tint: [0.86, 1.02, 0.72], relief: 0.3, streak: 0, dust: 0.25, twoSided: true },
  scrub: { as: 'adobe', low: [0, 0], tint: [0.42, 0.72, 0.5], relief: 0.6, streak: 0 },
  redpaint: { as: 'painted', low: [0, 0], tint: [1.1, 0.2, 0.13], rust: 0.3 },
  signface: { as: 'painted', low: [0, 0], tint: [1.5, 1.2, 0.35], rust: 0.3 }, mesh: { as: 'painted', low: [0, 0], metal: 0.4, twoSided: true },
  gravel: { low: [0, 0] }, asphalt: { low: [0, 0] }, adobe: { low: [0, 0] }, lamp: { as: 'painted' }, warmlamp: { as: 'painted' }, deadlamp: { as: 'painted', low: [0, 0], tint: [0.9, 0.86, 0.78], rust: 0.1, dust: 0 }, redlamp: { as: 'painted' }, roomlamp: { as: 'painted' },
  // the lit room of the open hangar: its lamps burn by day too, so its surfaces carry their light with them
  room: { as: 'concrete', low: [0, 0], dust: 0, streak: 0.3, emissive: [0.115, 0.074, 0.038] }, roomfloor: { as: 'concrete', low: [0, 0], dust: 0.2, tint: [0.8, 0.8, 0.8], emissive: [0.19, 0.125, 0.068] },
  roomsteel: { as: 'painted', low: [0, 0], tint: [0.75, 0.6, 0.3], emissive: [0.045, 0.028, 0.012] }, roomcanvas: { as: 'adobe', low: [0, 0], tint: [0.62, 0.86, 0.9], emissive: [0.13, 0.092, 0.056] },
};

// woven wire: its own diamonds near by, a grey veil from where a pixel is wider than they are
function wire(ctx) {
  const { vec3, float, abs, fract, max, mix, smoothstep, fwidth, uv, positionWorld: P, normalWorld, normalize } = ctx.TSL, L = ctx.light, cell = 0.07, a = uv().x.add(uv().y).div(cell), b = uv().x.sub(uv().y).div(cell);
  const w = fwidth(uv().x).max(fwidth(uv().y)).div(cell), line = (q) => smoothstep(w.add(0.07), w.mul(0.3), abs(fract(q).sub(0.5))), m = plain(ctx, L.fog(L.lit(vec3(0.27, 0.265, 0.26), normalize(normalWorld), P), P), { transparent: true, alpha: mix(max(line(a), line(b)), float(0.36), smoothstep(0.25, 0.7, w)) });
  m.side = ctx.THREE.DoubleSide; return m;
}

export function placer(ctx, place, kit, group) {
  const { THREE } = ctx, world = (x, y, z) => { const q = toWorld(place, x, z); return [q[0], place.y + y, q[1]]; };
  // stood in its place at once: the kit takes a place's shadow before the loader sets the group down
  group.position.set(place.x, place.y, place.z); group.rotation.set(0, yawOf(place), 0); group.updateMatrixWorld(true);
  const back = new THREE.Group(); back.matrixAutoUpdate = false; back.matrix.copy(group.matrixWorld).invert(); group.add(back);
  const shine = { lamp: kit.glow([1, 0.86, 0.66], { power: 5 }), warmlamp: kit.glow([1, 0.62, 0.32], { power: 3 }), redlamp: kit.glow([1, 0.06, 0.03], { power: 6 }), roomlamp: kit.glow([1, 0.82, 0.58], { power: 5, night: false }), mesh: wire(ctx) };
  const lit = (o) => { o.traverse((m) => { if (!m.isMesh) return; const s = m.name.slice(m.name.lastIndexOf('-') + 1); if (shine[s]) { m.material = shine[s]; m.userData.noShadow = true; } }); return o; };
  const wear = (more) => { if (!more) return WEAR; const w = { ...WEAR }; for (const k in more) w[k] = { ...WEAR[k], ...more[k] }; return w; };
  return { world, shine,
    one: (part, o = {}) => lit(kit.one(part, { ...o, wear: wear(o.wear) })), many: (part, places, o = {}) => lit(kit.many(part, places, { ...o, wear: wear(o.wear) })),
    inWorld: (o) => { back.add(o); return o; }, lamps: (list) => list.map(({ at, ...l }) => ({ at: world(...at), ...l })) };
}

// the same lamps on a place's far copy, which has no shadow to carry them: a stand lit after dark is seen from the hub, kilometres before its near one is built.
// Falls off as kit/shadow.js's lampsOn does, so nothing jumps at the swap. lamps: as placer's lamps() gives them. Gives back its dispose
export function farLamps(ctx, object, lamps) {
  const { Fn, vec3, float, dot, length, smoothstep, normalize, positionWorld, normalWorld } = ctx.TSL, L = ctx.light, made = new Map();
  const glow = Fn(() => { const P = positionWorld, N = normalize(normalWorld); let sum = vec3(0); for (const l of lamps) { const v = vec3(...l.at).sub(P), d = length(v), k = smoothstep(l.reach, 0, d); sum = sum.add(vec3(...l.colour).mul(l.power).mul(k.mul(k)).mul(dot(N, v.div(d.max(0.01))).mul(0.8).add(0.2).max(0)).div(d.mul(d).mul(0.06).add(1))); }
    return sum.mul(smoothstep(0.35, 0.8, L.U.night)).mul(vec3(0.26, 0.17, 0.105)).mul(float(1).sub(L.haze(P))); });
  const lit = (b) => { if (!made.has(b)) { const m = plain(ctx, b.colorNode.add(glow())); m.side = b.side; if (b.maskNode) m.maskNode = b.maskNode; made.set(b, m); } return made.get(b); };
  object.traverse((m) => { if (m.isMesh && m.material.colorNode && !m.userData.noShadow) m.material = lit(m.material); }); return () => made.forEach((m) => m.dispose());
}

const SCANS = new URL('../../assets/kit/', import.meta.url);
export async function grains(names) {
  const r = await fetch(new URL('surfaces.json', SCANS)); if (!r.ok) throw new Error(`the scans' table answered ${r.status}`); const table = await r.json(), out = {};
  for (const name of names) out[name] = grainOf({ base: SCANS, table, name }); await Promise.all(Object.values(out).map((g) => g.ready)); return out;
}

export function areaPoint({ TSL }, place) {
  const { vec3, float } = TSL, h = place.heading * Math.PI / 180, c = float(Math.cos(h)), s = float(Math.sin(h)), turn = (d) => vec3(d.x.mul(s).sub(d.z.mul(c)), d.y, d.x.mul(c).add(d.z.mul(s)));
  return { turn, point: (P) => turn(P.sub(vec3(place.x, place.y, place.z))) };
}

export function standWear(ctx, place, kit, G) {
  const { THREE, TSL } = ctx, { vec2, vec3, float, mix, smoothstep, abs, sin, dot, fract, floor, step, select, attribute, fwidth, normalize, mx_noise_float, positionWorld: P, normalWorld } = TSL, K = kit.light, owned = [], made = new Map();
  const to = areaPoint(ctx, place), A = to.point(P), N = normalize(normalWorld), M = attribute('color', 'vec4'), lum = (c) => dot(c, vec3(1 / 3)), DUST = vec3(0.60, 0.36, 0.22);
  const n = (x, y, z) => mx_noise_float(vec3(x, y, z)), rnd = (x, y) => fract(sin(x.mul(12.9898).add(y.mul(78.233))).mul(43758.5453));
  const wide = fwidth(A.x).max(fwidth(A.y)).max(fwidth(A.z)), fine = (f) => smoothstep(0.7, 0.25, wide.mul(f)), wall = smoothstep(0.7, 0.4, N.y.abs());
  // far off no plank or bed is seen for itself: the rows settle to the one tone weather gives them all. And a seat is open to the sky before it, whatever its corners say
  const away = P.sub(TSL.cameraPosition).length(), settled = smoothstep(150, 620, away).mul(0.9), open = M.r.mul(0.65).add(0.35);
  const lit = (alb, nor, rough, S, ao = M.r) => { const c = K.lit({ P, N: nor, alb, rough: float(rough), ao, shadow: S ? S.at(P, N) : float(1) }); return K.fog(S ? c.add(S.lampsOn(P, nor, K.U).mul(alb)) : c, P); };
  // where on the rows a point is: its tier, its row in the tier, how far back on the tread (0 the front edge, 1 the next riser), metres from its bay's middle, its bay
  const tier = select(A.z.greaterThan(ROWS[1].z + 0.05), float(0), select(A.z.greaterThan(ROWS[2].z + 0.05), float(1), float(2))), z0 = select(tier.lessThan(0.5), float(ROWS[0].z), select(tier.lessThan(1.5), float(ROWS[1].z), float(ROWS[2].z)));
  const up = z0.sub(A.z).div(0.9), row = floor(up.add(0.03)), back = fract(up.add(0.03)), bay = floor(A.x.div(14)), bx = fract(A.x.div(14)).mul(14).sub(7), top = select(tier.lessThan(0.5), float(36), select(tier.lessThan(1.5), float(40), float(36))).sub(row);
  // walked on: beside every stair, a wider way off the tunnels' stairs, and along the rows people took
  const small = n(A.x.mul(1.7), A.z.mul(1.7), 3).mul(fine(1.7)), slow = n(A.x.mul(0.043), up.mul(0.085), 5).add(n(A.x.mul(0.017), up.mul(0.05), 6).mul(0.7)), trod = n(A.x.mul(0.06), up.mul(0.06), 15), way = smoothstep(5.0, 6.3, abs(bx).add(small.mul(0.9)).add(trod.mul(2.6))).mul(smoothstep(-0.25, 0.2, trod));
  // sun, wind and wet have gone over it in patches as wide as a bay or three; water comes down over the rows from the lip of each walk, and farther where the walk drains
  const drain = smoothstep(0.12, 0.42, n(A.x.mul(0.21), tier.mul(9), 7)), run = smoothstep(-0.18, 0.2, n(A.x.mul(1.1), up.mul(0.05), 8).add(n(A.x.mul(0.23), 3, 9).mul(0.5))), wet = smoothstep(drain.mul(15).add(3.5), 0, top.add(slow.mul(3))).mul(run).max(smoothstep(drain.mul(4).add(1.5), 0, up).mul(run).mul(0.7));

  const rows = (S) => {
    const flat = vec2(A.x, A.z), face = vec2(A.x, A.y), q = mix(flat, face, wall), g = G.sandstone.at(q.mul(1.35)), g2 = G.sandstone.at(q.mul(0.31).add(0.4)), y = A.y.add(n(A.x.mul(0.013), 1, A.z.mul(0.02)).mul(4.5));
    const bed = n(4, y.mul(0.21), 1).add(n(8, y.mul(0.8), 2).mul(0.5)), pale = smoothstep(0.1, 0.2, bed), dark = smoothstep(-0.14, -0.24, bed);
    let c = mix(mix(vec3(0.45, 0.26, 0.18), vec3(0.55, 0.40, 0.30), pale), vec3(0.32, 0.18, 0.13), dark); c = c.mul(mix(vec3(1), mix(vec3(lum(g)), g, 0.45), 0.9)).mul(lum(g2).mul(0.35).add(0.65)); c = mix(c, vec3(0.27, 0.175, 0.14), smoothstep(0.0, 0.2, slow.add(small.mul(0.2))).mul(0.7)).mul(slow.mul(-0.5).add(1));   // whole blocks of rows gone dark with the crust old rock wears
    // the cut face of a step is rougher and darker than its top; the tops are trodden pale beside the stairs, and dust lies at the back of every tread that is not walked
    c = c.mul(mix(float(1), n(A.x.mul(2.6), A.y.mul(1.1), A.z).mul(0.35).mul(fine(2.6)).add(0.8), wall)); c = mix(c, vec3(0.60, 0.44, 0.33).mul(lum(g).mul(0.35).add(0.65)), way.mul(float(1).sub(wall.mul(0.5))).mul(0.6));
    const lies = smoothstep(0.42, 0.62, back.add(small.mul(0.35)).add(slow.mul(0.5)).sub(way.mul(0.35))).mul(float(1).sub(wall)); c = mix(c, DUST.mul(lum(G.sand.at(q.mul(1.2)))), lies.mul(0.85));
    c = mix(c.mul(mix(vec3(1), vec3(0.36, 0.34, 0.34), wet.mul(0.9))), vec3(0.42, 0.325, 0.265).mul(slow.mul(0.16).add(1)), settled);
    return plain(ctx, lit(c, N, 0.93, S, open)); };

  const planks = (S) => {
    const px = bx.add(6.3).div(4.2), k = floor(px), id = bay.mul(3).add(k), r1 = rnd(id, row.add(tier.mul(41))), r2 = rnd(row.add(tier.mul(41)).add(7), id), r3 = rnd(id.add(31), row.mul(3)), lot = rnd(bay.add(floor(row.div(7)).mul(37)), tier.add(3)), lot2 = rnd(bay.mul(5).add(k), floor(row.div(4)).add(tier.mul(13)));
    // most of them silver, some still brown, a lot put in new here and there, a few single ones since
    const silver = mix(vec3(0.27, 0.25, 0.225), vec3(0.50, 0.475, 0.43), r1), brown = mix(vec3(0.20, 0.135, 0.09), vec3(0.31, 0.215, 0.145), r1), fresh = mix(vec3(0.50, 0.335, 0.19), vec3(0.58, 0.41, 0.25), r1);
    let c = mix(silver, brown, step(0.8, r2.add(slow.mul(0.7)))); c = mix(c, fresh, step(0.93, lot2).mul(step(0.2, r2)).max(step(0.965, r3)).mul(0.9)); c = c.mul(slow.mul(0.45).add(1));
    // grain along the board: the scan turned to run with it, checks opened by the sun, nails and their rust near each end
    const along = A.x, over = A.z.add(A.y), g = G.timber.at(vec2(over.add(r1.mul(1.7)), along.add(r2.mul(1.9))).mul(1.25)), check = smoothstep(0.09, 0.03, abs(n(along.mul(0.9), over.mul(17), r1.mul(50)))).mul(fine(17)).mul(smoothstep(-0.1, 0.3, n(along.mul(0.5), over.mul(3), r2.mul(40))));
    c = c.mul(mix(vec3(1), vec3(lum(g)), 0.8)).mul(float(1).sub(check.mul(0.6)));
    const end = fract(px).sub(0.5).abs().mul(-4.2).add(2.1), nail = smoothstep(0.05, 0.02, vec2(end.sub(0.16), abs(back.mul(0.9).sub(0.21)).sub(0.1)).length()).mul(fine(12)), bleed = smoothstep(0.16, 0.03, abs(end.sub(0.16))).mul(smoothstep(0.1, 0.4, small.add(r3.sub(0.5)))).mul(fine(4)); c = mix(c, vec3(0.17, 0.08, 0.045), nail.max(bleed.mul(0.45)));
    const sat = smoothstep(0.1, 0.45, small.add(way.mul(0.5)).sub(0.1)).mul(0.2), blown = smoothstep(0.15, 0.5, n(A.x.mul(0.6), up.mul(1.3), 12).add(slow.mul(0.6)).add(small.mul(0.4))); c = mix(c.mul(sat.add(1)), DUST, blown.mul(0.55).mul(smoothstep(0.6, 0.9, N.y))); c = mix(c.mul(mix(vec3(1), vec3(0.5, 0.47, 0.45), wet.mul(0.7))), vec3(0.41, 0.375, 0.33).mul(slow.mul(0.16).add(1)), settled);
    // the gaps: one lost now and then, more together where a lot was pulled up and never put back
    const m = plain(ctx, lit(c, N, 0.8, S, open)); m.maskNode = r3.greaterThan(select(lot.greaterThan(0.955), float(0.72), float(0.022))); return m; };

  // the undersides: the kit's cast boards, each pour its own tone, a darker line where one day's work met the next, water marks along it, white salts below a crack
  const pours = (base) => { const under = step(A.y, 40), w = select(under.greaterThan(0.5), float(4.67), float(4.67)), d = select(under.greaterThan(0.5), float(7.2), float(6.6)), u = A.x.div(w).add(0.5), v = A.z.div(d).add(n(A.x.mul(0.3), 2, 4).mul(0.004)), day = rnd(floor(u).add(200), floor(v).add(under.mul(60))), set = rnd(floor(u.div(3)).add(90), floor(v)), jx = fract(u.add(0.5)).sub(0.5).abs().mul(w), jz = fract(v.add(0.5)).sub(0.5).abs().mul(d), e = small.mul(0.05).add(0.05);
    const board = rnd(floor(A.x.div(0.16)), floor(v)), line = smoothstep(e.add(wide), e.mul(0.4), jx.min(jz)), leak = smoothstep(1.7, 0.05, jz.min(jx.mul(1.4)).add(n(A.x.mul(1.9), A.z.mul(0.45), 6).mul(1.1).add(n(A.x.mul(6), A.z.mul(2), 6).mul(0.35)))).mul(smoothstep(0.02, 0.3, n(A.x.mul(0.13), A.z.mul(0.13), 8))), salt = smoothstep(0.22, 0.4, n(A.x.mul(4.2), A.z.mul(0.9), 9)).mul(leak);
    const tone = day.sub(0.5).mul(0.2).add(set.sub(0.5).mul(0.22)).add(board.sub(0.5).mul(0.13).mul(fine(3.2))).add(1).mul(float(1).sub(line.mul(0.22))).mul(float(1).sub(leak.mul(0.3))).add(salt.mul(0.3)), m = plain(ctx, base.colorNode.mul(tone).mul(mix(vec3(1.05, 1, 0.94), vec3(0.95, 1, 1.07), set))); return m; };

  const face = (S) => { const B = attribute('aB', 'vec3'), side = wall, q = vec2(mix(A.x, A.z, step(0.5, abs(to.turn(N).x))), A.y), at = q.mul(1.5).add(B.xy.mul(3)), g = G.concrete.at(at), g2 = G.sandstone.at(q.mul(0.42).add(B.y)), y = A.y.add(n(A.x.mul(0.011), 1, 1).mul(0.5)), low = n(A.x.mul(0.07), A.y.mul(0.12), 14);
    // the beds: thin, level, the same through every bay
    const bed = n(2, y.mul(0.55), 3), thin = n(5, y.mul(3.1), 1).mul(fine(3)), pale = smoothstep(0.35, 0.18, abs(y.sub(80.1).add(low.mul(0.3)))).max(smoothstep(0.2, 0.1, abs(y.sub(84.3))));
    let c = mix(vec3(0.44, 0.27, 0.195), vec3(0.58, 0.40, 0.30), smoothstep(-0.3, 0.35, bed.add(B.x.sub(0.5).mul(0.5)))); c = mix(c, vec3(0.72, 0.60, 0.49), pale.mul(0.8)); c = c.mul(thin.mul(0.24).add(1)).mul(B.x.mul(0.3).add(0.82)).mul(mix(vec3(1), g, 0.9)).mul(lum(g2).mul(0.4).add(0.6));
    // half of each drill hole is left in the rock where a block was split off it, along some blocks and not along others, most broken before the bottom
    const hole = A.x.div(0.46).add(B.y.mul(9)), f = fract(hole).sub(0.5).mul(0.46), h = floor(hole), left = step(0.42, B.y).mul(smoothstep(0.02, 0.1, rnd(h, B.x).mul(1.3).add(B.z).add(n(h.mul(0.7), A.y.mul(1.2), 2).mul(0.3)).sub(0.75))), groove = smoothstep(0.046, 0.03, abs(f)).mul(left).mul(side), near = fine(9);
    const relief = vec2(lum(g).sub(lum(G.concrete.at(at.add(vec2(0.02, 0))))), lum(g).sub(lum(G.concrete.at(at.add(vec2(0, 0.02)))))).mul(0.55), tilt = to.turn(vec3(1, 0, 0));
    const ax = vec3(tilt.x, 0, tilt.z.negate()), nor = normalize(N.add(ax.mul(f.mul(-26).mul(groove).mul(near).add(relief.x))).add(vec3(0, 1, 0).mul(relief.y.add(thin.mul(0.25)))));
    c = c.mul(float(1).sub(groove.mul(mix(float(0.35), float(0.5), near))));
    // soot and seep from under the roof, dust on every ledge
    const soot = smoothstep(0.02, 0.42, n(A.x.mul(0.42), A.y.mul(0.035), 5).add(n(A.x.mul(1.6), A.y.mul(0.06), 6).mul(0.4)).add(smoothstep(80, 90, A.y).mul(0.36)).sub(0.16)); c = c.mul(mix(vec3(1), vec3(0.30, 0.28, 0.29), soot.mul(0.75))); c = mix(c, DUST, smoothstep(0.5, 0.85, N.y).mul(0.7));
    const m = plain(ctx, lit(c, nor, 0.92, S)); owned.push(m); return m; };

  const MAKE = { sandstone: rows, rockpale: rows, rockdark: rows, timber: planks }, get = (f, S, base) => { const k = `${f.name}|${S ? 1 : 0}|${base ? base.uuid : ''}`; if (!made.has(k)) { const m = f === pours ? pours(base) : f(S); made.set(k, m); owned.push(m); } return made.get(k); };
  const on = (o, S) => o.traverse((m) => { if (!m.isMesh) return; const [part, s] = [m.name.slice(0, m.name.lastIndexOf('-')), m.name.slice(m.name.lastIndexOf('-') + 1)];
    if (/^bay/.test(part) && MAKE[s]) m.material = get(MAKE[s], S); else if (s === 'boards') m.material = get(pours, S, m.material); else if (S && s === 'cutrock') m.visible = false; });
  return { on, face, dispose() { owned.forEach((m) => m.dispose()); } };
}

// the face the quarry left behind the concourse: lifts of the same height all along, each split into blocks of its own width, set back or proud of the next by a hand
export function rockFace(ctx, material) {
  const { THREE } = ctx, pos = [], ix = [], col = [], blk = [], LIFTS = [74.5, 76.4, 78.09, 81.2, 84.7, 87.1, 89.75]; let s = 41; const R = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return (s >>> 8 & 0xffff) / 65536; };
  const gaps = DOORS.map((i) => XS[i]), quad = (p, ao, b) => { const k = pos.length / 3; p.forEach((v, i) => { pos.push(...v); col.push(ao[i], 0, 0, 1); blk.push(...b); }); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  for (let l = 0; l + 1 < LIFTS.length; l++) { const y0 = LIFTS[l], y1 = LIFTS[l + 1], cuts = []; let x = -168; while (x < 168) { cuts.push(x); x += 1.7 + 5.6 * R() * R() + (l > 2 ? 1.2 : 0); } cuts.push(168);
    const low = l < 2, edge = low ? gaps.flatMap((g) => [g - 2.45, g + 2.45]) : [], all = [...cuts.filter((c) => !low || gaps.every((g) => Math.abs(c - g) > 3.1)), ...edge].sort((a, b) => a - b);
    for (let i = 0; i + 1 < all.length; i++) { const x0 = all[i], x1 = all[i + 1], mid = (x0 + x1) / 2, by = low && gaps.some((g) => Math.abs(mid - g) < 9 && (Math.abs(x0 - g) < 2.5 || Math.abs(x1 - g) < 2.5)); if (low && gaps.some((g) => Math.abs(mid - g) < 2.4)) continue;
      const d = by ? 11.98 : 12.05 - 0.75 * R() * R() + 0.12 * R() - (l > 3 ? 0.1 : 0), t = by ? 0 : (R() - 0.5) * 0.16, v = by ? 0 : (R() - 0.5) * 0.12, r = 0.03 + 0.07 * R(), b = [R(), R(), R()], Z = (a, c) => d + t * (a - 0.5) + v * (c - 0.5), dark = (q) => 0.78 - 0.3 * (q - 74.5) / 15;
      const o = [[x0 + 0.012, y0 + 0.012, Z(0, 0) - r], [x1 - 0.012, y0 + 0.012, Z(1, 0) - r], [x1 - 0.012, y1 - 0.012, Z(1, 1) - r], [x0 + 0.012, y1 - 0.012, Z(0, 1) - r]], q = [[x0 + r + R() * 0.05, y0 + r, Z(0, 0)], [x1 - r - R() * 0.05, y0 + r, Z(1, 0)], [x1 - r, y1 - r - R() * 0.06, Z(1, 1)], [x0 + r, y1 - r - R() * 0.06, Z(0, 1)]], h = o.map(([a, c]) => [a, c, 10.9]), k = [dark(y0), dark(y0), dark(y1), dark(y1)];
      quad(q, k, b); for (let j = 0; j < 4; j++) { const e = (j + 1) % 4; quad([o[j], o[e], q[e], q[j]], [k[j] * 0.8, k[e] * 0.8, k[e], k[j]], b); quad([h[j], h[e], o[e], o[j]], [0.05, 0.05, k[e] * 0.7, k[j] * 0.7], b); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setAttribute('aB', new THREE.Float32BufferAttribute(blk, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, material); m.name = 'stand-face'; return m;
}
