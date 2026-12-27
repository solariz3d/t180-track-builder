// app/home/world/areas/solartower/block.js: THE POWER BLOCK round the tower's foot: hot and cold salt, the frame where the salt boils the water, the turbine hall,
// the fans that turn the steam back to water, the yard the current leaves by, and what people leave standing about.
//
//   makeBlock({ ctx, kit, floor, shadow, pane, wp, tuft, bushes }) -> { group, far, tick(dt, eyeOwn, fov), dispose, stats }      floor: what the marks on the ground hang on; wp(x, y, z): a spot of the area's in the world; tuft: dry grass; bushes: { part, places, object }, the terrace's
//
// NEAR AND FAR. What stands here hangs in `near`, or in `gate` when it stands by the fence, and far.js makes a joined version of each out of the same places; tick shows one of the
// two. What shines, the windows and the water stay in `group`, for every distance.
import { BLOCK, LAMPS, GATE, GATE_LAMPS, FENCE, fence, headOf } from './layout.js';
import { geo, partOf, listOf } from '../../kit/index.js';
import { freeze, thaw } from '../../still.js';
import { makeFar, farther, toBlock, toGate, SWITCH } from './far.js';
import { pace } from '../aqueduct/mesh.js';
import { strewn } from '../../props/index.js';
import { solartower as leavings, FLOORS } from '../leavings.js';
import { AREAS } from '../plan.js';

export async function makeBlock({ ctx, kit, floor, shadow, pane, wp, tuft, bushes }) {
  const { THREE } = ctx, group = new THREE.Group(), near = new THREE.Group(), gate = new THREE.Group(), own = [], stood = { block: {}, gate: {} }; group.name = 'power-block'; near.name = 'power-block-near'; gate.name = 'solartower-gate-near'; group.add(near, gate); near.add(bushes.object);
  const [tank, hall, cooling, steam, yard, smalls, fans] = await Promise.all([...['tank', 'hall', 'cooling', 'steam', 'yard', 'smalls'].map((n) => kit.load(`solartower/${n}.glb`)), fetch(new URL('../../assets/solartower/cooling.json', import.meta.url)).then((r) => { if (!r.ok) throw new Error(`cooling.json answered ${r.status}`); return r.json(); })]);
  const pale = { painted: { tint: [1.5, 1.5, 1.46], rust: 0, metal: 0.2, streak: 0.55 }, concrete: { tint: [1.45, 1.46, 1.48], rust: 0 }, steel: { as: 'painted', tint: [0.62, 0.55, 0.46], rust: 0.22, metal: 0.3 } };
  const hot = { ...pale, painted: { ...pale.painted, tint: [1.42, 1.3, 1.12], rust: 0 } };
  const at = (b) => ({ at: [b.x, 0, b.z], yaw: b.yaw, shadow }), put = (set, name, b, wear = pale, farAt = 420) => { if (!set[name]) throw new Error(`the power block has no ${name}`); stand('block', wear === hot ? `${name} hot` : name, set, [{ x: b.x, z: b.z, yaw: b.yaw }], { farAt, wear }); };
  // what stands here, told to far.js: a name may come twice (the second salt tank is the hot one)
  function stand(where, name, set, places, { farAt, wear }) { const n = name.split(' ')[0]; if (stood[where][name]) throw new Error(`the power block has two of ${name}`); stood[where][name] = { part: set[n], far: set[`${n}_far`] || null, places, hot: wear === hot, at: farAt, wear }; }
  // drawn: each piece as it is up to its own distance, and past it its plain shape, all of those joined, one draw a surface
  const standing = (where, shade) => kit.joinSoon(pace(ctx.breathe, 2), listOf(Object.fromEntries(Object.entries(stood[where]).map(([n, s]) => [n, s.places]))), Object.fromEntries(Object.entries(stood[where]).map(([n, { part, far, at, wear }]) => [n, { part, far, at: far ? at : 0, wear }])), { name: `solartower-${where}-near`, shadow: shade });
  const many = (set, name, places, wear = pale, farAt = 160) => { if (!set[name]) throw new Error(`the power block has no ${name}`); stand('block', name, set, places, { farAt, wear }); };
  const from = (b, x, z, y = 0, yaw = 0, scale = 1) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); return { x: b.x + x * c + z * s, y, z: b.z - x * s + z * c, yaw: b.yaw + yaw, scale }; };   // a spot in a piece's own frame
  put(tank, 'salt_tank', BLOCK.hot, hot); put(tank, 'salt_tank', BLOCK.cold); put(steam, 'steam_train', BLOCK.steam); put(hall, 'turbine_hall', BLOCK.hall); put(cooling, 'cooling_bank', BLOCK.cooling);
  await ctx.breathe();
  for (const q of hall.turbine_hall_glass.prims) { const m = new THREE.Mesh(q.geometry, pane); m.position.set(BLOCK.hall.x, 0, BLOCK.hall.z); m.rotation.y = BLOCK.hall.yaw; m.name = 'hall-glass'; group.add(m); }

  if (hall.turbine_hall_plants) near.add(kit.one(hall.turbine_hall_plants, { ...at(BLOCK.hall), wear: { adobe: { as: 'painted', tint: [0.15, 0.25, 0.08], rust: 0, wear: 0, dust: 0.15, streak: 0, low: [0, 0], twoSided: true } } }));

  // the pipes' way: bays end to end from the hot tank past the tower to the steam frame
  const rack = []; { const a = [-24, 14], b = [-22, -34], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 12), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) - Math.PI / 2; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; rack.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, yaw }); } }
  many(steam, 'pipe_rack', rack, pale, 300);

  // the switchyard behind the hall
  const y = BLOCK.switchyard; many(yard, 'transformer', [from(y, -20, 7), from(y, 0, 7), from(y, 20, 7)], pale, 260); many(yard, 'gantry', [from(y, -17, -9), from(y, 2, -9), from(y, 21, -9)], pale, 420); many(yard, 'breaker', [from(y, -17, -2), from(y, 2, -2), from(y, 21, -2)], pale, 220);
  put(yard, 'control_hut', BLOCK.hut);

  // the water for washing: a raised basin
  { const p = BLOCK.pond, wall = (w, d, x, z) => { const g = geo(new THREE.BoxGeometry(w, p.h, d, Math.ceil(w), 2, Math.ceil(d)).translate(x, p.h / 2, z), { box: true }); own.push(g); return { geometry: g, surface: 'concrete' }; }, T = 0.5, basin = new THREE.Group(), walls = new THREE.Group();
    for (const q of [wall(p.w, T, 0, p.d / 2 - T / 2), wall(p.w, T, 0, T / 2 - p.d / 2), wall(T, p.d - 2 * T, p.w / 2 - T / 2, 0), wall(T, p.d - 2 * T, T / 2 - p.w / 2, 0)]) { const m = new THREE.Mesh(q.geometry, kit.surface('concrete', { shadow, ...pale.concrete, streak: 0.9, stain: 'water' })); walls.add(m); }
    const sheet = new THREE.PlaneGeometry(p.w - 2 * T, p.d - 2 * T).rotateX(-Math.PI / 2), wm = ctx.water({ colour: [0.05, 0.13, 0.11], ripple: 0.5 }); own.push(sheet, wm); const m = new THREE.Mesh(sheet, wm); m.position.y = p.h - 0.22; basin.add(m); basin.position.set(p.x, 0, p.z); basin.rotation.y = p.yaw; group.add(basin); walls.position.copy(basin.position); walls.rotation.copy(basin.rotation); near.add(walls); }

  // what people leave: lamps round the loop, trucks, drums, spare glass
  many(smalls, 'yard_lamp', LAMPS, pale, 200);
  { const g = new THREE.BoxGeometry(0.62, 0.05, 0.26), im = new THREE.InstancedMesh(g, kit.glow([1, 0.72, 0.42], { power: 9 }), LAMPS.length + GATE_LAMPS.length), q = new THREE.Matrix4(); [...LAMPS, ...GATE_LAMPS].forEach((l, i) => im.setMatrixAt(i, q.makeRotationY(l.yaw + Math.PI / 2).setPosition(...headOf(l)))); im.name = 'yard-lamp-light'; im.userData.noShadow = true; own.push(g, im); group.add(im); }
  const car = (r, g, b) => ({ ...pale, painted: { tint: [r, g, b], rust: 0, dust: 0.6, low: [0.9, 0.7], metal: 0.1 } });
  const few = [['spare_facets', [{ x: -30, z: 78, yaw: 0.3 }, { x: -34.5, z: 76.4, yaw: 0.3 }, { x: -39, z: 74.6, yaw: 0.36 }], pale],
    ['cable_drum', [{ x: 48, z: -84, yaw: 0.4 }, { x: 50.8, z: -82.4, yaw: 1.4 }, { x: -33, z: -66, yaw: 0.9 }], pale], ['skip', [{ x: 60, z: -66, yaw: 0.2 }], car(0.5, 0.75, 0.8)], ['pallet_stack', [{ x: -42, z: 82, yaw: 0.5 }, { x: -45, z: 80, yaw: 0.9 }, { x: 57, z: 41, yaw: 0.1 }], pale], ['portable_loo', [{ x: 60, z: 36, yaw: -1.2 }, { x: 61.6, z: 37.6, yaw: -1.2 }], car(0.4, 0.8, 0.9)],
    ['bollard', Array.from({ length: 16 }, (_, i) => { const a = (i + 0.5) / 16 * 2 * Math.PI; return { x: 23.3 * Math.cos(a), y: 0.3, z: 23.3 * Math.sin(a) }; }).filter((p) => !(p.z > 0 && Math.abs(p.x) < 5.5)), car(2.2, 1.5, 0.25)], ['sign_blank', [{ x: 7.4, z: 121, yaw: 0 }, { x: -7.4, z: 60, yaw: 0 }], pale]];
  for (const [name, places, wear] of few) if (smalls[name]) many(smalls, name, places, wear, 130);

  // the way in: the fence, open where the road goes through, a sign and a lamp to either side. It is far from the tower, so it has a shadow and lamps of its own
  const lampAt = GATE_LAMPS.map((l) => ({ at: wp(...headOf(l)), colour: [1, 0.72, 0.42], power: 7, reach: 34 })), S = kit.shadow({ center: wp(0, 2, FENCE), radius: 44, size: 1024, lamps: lampAt });
  const there = (name, places, wear, farAt) => { stand('gate', name, smalls, places, { farAt, wear }); }, board = { x: GATE.half + 1.5, z: FENCE + 3 };
  there('fence_bay', fence(), pale, 200); there('sign_blank', [{ ...board, yaw: 0 }], pale, 160); there('yard_lamp', GATE_LAMPS, pale, 160); there('bollard', [-1, 1].flatMap((s) => [0, 1, 2].map((k) => ({ x: s * (GATE.half - 0.6), z: FENCE + 1.5 - k * 1.5 }))), car(2.2, 1.5, 0.25), 160);
  { const left = await strewn(ctx, AREAS.solartower, kit, leavings, { name: 'solartower', floor: FLOORS.solartower }); own.push(left); for await (const g of left.near(shadow)) (g.name === 'props-marks' ? floor : near).add(g); }   // the marks on the floor itself: it is raised as one with the distance
  near.add(await standing('block', shadow)); gate.add(await standing('gate', S));
  // dry weed the wind has rolled against the wire, in heaps, most of it on the outside
  { const rnd = (i, k) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1, heaps = fence().filter((_, i) => rnd(i, 3) < 0.34).flatMap((b, i) => Array.from({ length: 4 + Math.floor(rnd(i, 5) * 9) }, (_, k) => { const s = (rnd(i, k + 11) - 0.5) * 3.4, o = 0.2 + rnd(i, k + 23) * 0.55, size = 0.45 + rnd(i, k + 31) * 0.75; return { x: b.x + Math.cos(b.yaw) * s + Math.sin(b.yaw) * o, y: -0.03, z: b.z - Math.sin(b.yaw) * s + Math.cos(b.yaw) * o, yaw: rnd(i, k) * 6.3, scale: size }; }));
    gate.add(kit.many(tuft, heaps, { thin: true, shadow: S, wear: { painted: { tint: [1.35, 1.02, 0.62], rust: 0, wear: 0, dust: 0.1, streak: 0, low: [0, 0], twoSided: true } } })); }
  // laid out in the world, hung in the area. The lamps' light on the ground is seen from afar too, in longer steps; by day it is nothing, and is not drawn
  const pools = [S.pools(ctx.land.at, kit.light), S.pools(ctx.land.at, kit.light, { step: 5 })], gateFar = new THREE.Group(); own.push(S);
  { const [ox, oy, oz] = wp(0, 0, 0), [ax, , az] = wp(0, 0, 1), hung = (into, ...l) => { const flat = new THREE.Group(); flat.add(...l); flat.matrixAutoUpdate = false; flat.matrix.makeRotationY(Math.atan2(ax - ox, az - oz)).setPosition(ox, oy, oz).invert(); into.add(flat); }; hung(gate, S.ground(ctx.land.at, kit.light), pools[0]); hung(gateFar, pools[1]); }
  { // the sign: what this place is, without a word: the tower, its light, and the mirrors to either side
    const { TSL, light } = ctx, { Fn, float, vec2, vec3, uv, positionWorld, normalWorld, normalize, smoothstep, fwidth, abs, length, max, mix, mx_noise_float } = TSL, m = new THREE.MeshBasicNodeMaterial(), g = new THREE.PlaneGeometry(1.94, 1.18).translate(board.x, 1.875, board.z + 0.036); m.name = 'solartower-sign'; m.setupEnvironment = () => null; own.push(m, g);
    m.colorNode = Fn(() => { const p = uv().sub(0.5).mul(vec2(1.94, 1.18)), P = positionWorld, N = normalize(normalWorld), px = length(fwidth(p)).max(0.002), ink = (d) => smoothstep(px, 0, d), box = (x, y, w, h) => max(abs(p.x.sub(x)).sub(w), abs(p.y.sub(y)).sub(h));
      const rim = float(0.55).sub(abs(p.y)).min(float(0.93).sub(abs(p.x))), side = abs(p.x), k = side.sub(0.42).div(0.17), n = k.add(0.5).floor().clamp(0, 2), u = side.sub(n.mul(0.17).add(0.42)), v = p.y.add(0.22);
      const glassy = max(abs(u.add(v.mul(0.55))).sub(0.018), abs(v.sub(u.mul(0.55))).sub(0.075)), post = max(abs(u).sub(0.009), abs(p.y.add(0.33)).sub(0.09)), sun = ink(length(p.sub(vec2(0, 0.27))).sub(0.115)), dark = ink(box(0, -0.13, 0.028, 0.29)).max(ink(glassy)).max(ink(post)).max(ink(abs(p.y.add(0.43)).sub(0.008)).mul(ink(side.sub(0.84)))).max(ink(abs(rim.sub(0.03)).sub(0.009)));
      const worn = mx_noise_float(vec3(p.mul(5), 1)).mul(0.5).add(0.5), film = smoothstep(-0.1, -0.6, p.y.add(worn.mul(0.35))).mul(0.45).add(worn.mul(0.12)); let c = mix(vec3(0.62, 0.61, 0.57), vec3(0.035, 0.05, 0.06), dark); c = mix(c, vec3(0.72, 0.36, 0.05), sun); c = mix(c, vec3(0.50, 0.33, 0.21), film);
      return light.fog(light.lit(c, N, P).add(S.lampsOn(P, N, light.U).mul(c)), P); })(); const o = new THREE.Mesh(g, m); o.name = m.name; o.userData.noShadow = true; gate.add(o); }

  // the fans, turning while there is steam to cool
  const spin = [], C = new THREE.Matrix4().makeRotationY(BLOCK.cooling.yaw).setPosition(BLOCK.cooling.x, 0, BLOCK.cooling.z), M = new THREE.Matrix4(); let angle = 0;
  for (const q of cooling.cooling_fan.prims) { const im = new THREE.InstancedMesh(q.geometry, kit.surface('painted', { tint: [0.5, 0.5, 0.5], metal: 0.4, rust: 0.05 }), fans.length); im.name = 'cooling-fans'; im.frustumCulled = false; im.userData.noShadow = true; spin.push(im); near.add(im); }
  const turn = () => { fans.forEach((f, i) => { const m = M.makeRotationY(angle * (1 + (i % 5) * 0.03) + i).setPosition(...f).premultiply(C); for (const im of spin) im.setMatrixAt(i, m); }); for (const im of spin) im.instanceMatrix.needsUpdate = true; }; turn();
  // ---- from afar ----
  const p = BLOCK.pond, wall = (w, d, x, z) => { const g = new THREE.BoxGeometry(w, p.h, d).translate(x, p.h / 2, z); own.push(geo(g, { box: true })); return { geometry: g, surface: 'concrete' }; }, basin = { part: partOf('basin-far', [wall(p.w, 0.5, 0, p.d / 2 - 0.25), wall(p.w, 0.5, 0, 0.25 - p.d / 2), wall(0.5, p.d - 1, p.w / 2 - 0.25, 0), wall(0.5, p.d - 1, 0.25 - p.w / 2, 0)]), places: [{ x: p.x, z: p.z, yaw: p.yaw }] };
  const far = await makeFar({ rest: pace(ctx.breathe, 2), ctx, kit, shadow, gateShadow: S, shapes: { basin, plants: { part: hall.turbine_hall_plants, places: [{ x: BLOCK.hall.x, z: BLOCK.hall.z, yaw: BLOCK.hall.yaw }] } }, stood, bushes, looks: { pale, hot } }); gateFar.add(far.gate); const afar = new THREE.Group(); afar.name = 'power-block-far'; afar.add(far.block, gateFar);
  // one of the two is shown; the gate goes far only when the buildings have, so whoever stands among them has the whole place as it is close to. What is put away is also left out of three's walk over the scene
  const away = { block: null, gate: null }, choose = (k, now, a, b) => { const was = away[k]; away[k] = now; a.visible = !now; b.visible = now; if (now !== was) (now ? freeze : thaw)(a); };
  const tick = (dt, eye, fov) => { choose('block', farther(toBlock(eye), fov, away.block, SWITCH.block), near, far.block); choose('gate', away.block && farther(toGate(eye), fov, away.gate, SWITCH.gate), gate, gateFar); const dark = ctx.light.U.night.value > 0.35; for (const q of pools) q.visible = dark;
    const turns = eye.length() < 420; for (const im of spin) im.visible = turns; if (turns) { angle = (angle + dt * 3.4) % (200 * Math.PI); turn(); } };
  return { group, far: afar, tick, stats: { get block() { return away.block ? 'far' : 'near'; }, get gate() { return away.gate ? 'far' : 'near'; } }, dispose: () => { far.dispose(); own.forEach((x) => x.dispose()); spin.forEach((x) => x.dispose()); } };
}
