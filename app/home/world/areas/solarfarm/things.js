// app/home/world/areas/solarfarm/things.js: WHAT STANDS BESIDE THE ROWS: the raised canopy, the huts, the power yard, the gate, the robots, the lamps, the fence's posts and
// the plants that people water or the wind brings.
//
//   makeThings({ ctx, kit, stuff, rows, world, S }) -> { group, setSun(sun), tick(eye), dispose }
//     world    a group whose metres are the world's (the kit's shadows on the land are drawn in them); S: the three shadows { canopy, yard, gate }
import { makeMany, partOf } from '../../kit/index.js';
import { TABLES, TABLE, MODULE, CANOPY, A, B, SKEW, YAW, HUTS, CELLS, SUB, ROBOTS, PIERS, PLANTERS, TANK, GATEHOUSE, LAMPS, SIGNS, FENCE, LANES, APPROACH, YARD, STOW, ownOf, rowOf } from './layout.js';
import { LIFT } from './glass.js';

const PAINT = { white: { tint: [1.36, 1.36, 1.34], rust: 0, wear: 0.06, dust: 0.5, low: [0.8, 0.5], streak: 0.3, stain: 'water' }, zinc: { as: 'painted', metal: 0.4, rust: 0, wear: 0.25, tint: [0.72, 0.74, 0.76] }, enamel: { tint: [0.055, 0.17, 0.52], rust: 0, wear: 0.4, dust: 0.1, low: [0, 0], streak: 0.12, rough: -0.28 }, letter: { tint: [1.5, 1.46, 1.32], rust: 0, wear: 0.15, dust: 0, low: [0, 0], rough: -0.25 }, yellow: { tint: [1.35, 0.78, 0.09], rust: 0, wear: 0.4, dust: 0.3, low: [0, 0] } };
const EARTH = { tint: [0.42, 0.34, 0.26] }, BLACK = { tint: [0.35, 0.36, 0.38], dust: 0.25 }, WALL = { tint: [1.12, 1.12, 1.1], streak: 0.6, wear: 0.18 };

export async function makeThings({ ctx, kit, stuff, rows, S, shapes }) {
  const { THREE } = ctx, group = new THREE.Group(), geos = [], turns = []; group.name = 'solarfarm-things';
  const { canopy, hut, yard, bits, tank } = shapes, add = (o) => { group.add(o); return o; }, at = (q, y = 0) => ({ x: q.x, y, z: q.z, yaw: q.yaw || 0 });

  // ---- THE CANOPY: piers that open like hands, the two beams, planters between the piers, and over all twelve rows of double glass that turn with the field's ----
  const cw = { concrete: WALL, steel: PAINT.zinc, painted: { ...PAINT.zinc, as: 'painted' }, clay: EARTH, timber: { tint: [1.15, 1.0, 0.82] } }, both = (part, far, places, farAt, wear, shadow = S.canopy, tile = 200) => add(kit.many(part, places, { far, farAt, tile, wear, shadow }));
  for (const [gate, sh] of [[false, S.canopy], [true, S.gate]]) { const P = PIERS.filter((q) => q.gate === gate), L = PLANTERS.filter((q) => q.gate === gate); both(canopy.pier, canopy.pier_far, P.map((q) => at(q)), 260, cw, sh);
  both(canopy.beam, canopy.beam_far, P.map((q) => ({ ...at(q), yaw: q.x > 0 ? 0 : Math.PI })), 200, cw, sh);
  both(canopy.planter, canopy.planter_far, L.map((q) => at(q)), 130, cw, sh); }
  const over = CANOPY.all.flatMap((c) => { const v0 = rowOf(0, c.z)[1], n = c.bays * 2; return Array.from({ length: n }, (_, i) => [0, (v0 + (i - (n - 1) / 2) * CANOPY.pitch) / B[1]]); }), foot = CANOPY.axis - CANOPY.beam, posts = [-CANOPY.pier / A[0], CANOPY.pier / A[0]];
  const o = { chord: CANOPY.chord, pitch: CANOPY.pitch, axis: CANOPY.axis, long: CANOPY.length, full: 0.97 }, mats = [stuff.glass(o), stuff.metal(o)], sets = [2, 1].map((detail) => rows.tableOf({ n: CANOPY.n, high: 2, detail, posts, foot, tube: 0.16 }));
  const roof = sets.map((g, k) => { const box = new THREE.Group(), tabs = new THREE.InstancedBufferAttribute(new Float32Array(over.flatMap(([x, z], i) => [x, CANOPY.axis, z, 9000 + i + 0.12])), 4);
    [g.glass, g.metal].forEach((src, j) => { const i = new THREE.InstancedBufferGeometry(); i.setIndex(src.index); for (const a in src.attributes) i.setAttribute(a, src.attributes[a]); i.setAttribute('aTab', tabs); i.instanceCount = over.length; geos.push(i); const m = new THREE.Mesh(i, mats[j]); m.frustumCulled = false; m.name = `canopy-roof-${k}`; box.add(m); }); group.add(box); return box; });
  // what throws their shadow: plain plates, never drawn themselves
  const plate = new THREE.BoxGeometry(CANOPY.length, 0.05, CANOPY.chord).translate(0, LIFT, 0), rod = new THREE.BoxGeometry(CANOPY.length, 0.3, 0.3); geos.push(plate, rod);
  const throwers = [plate, rod].map((g) => { const m = new THREE.InstancedMesh(g, mats[1], over.length); m.visible = false; m.name = 'canopy-thrower'; group.add(m); for (const s of [S.canopy, S.gate]) (s.later = s.later || []).push(m); return m; });

  // ---- the huts ----
  const hw = { concrete: WALL, painted: PAINT.white, steel: PAINT.zinc, clay: EARTH, asphalt: BLACK }, court = HUTS.filter((h) => h.court), rest = HUTS.filter((h) => !h.court);
  const huts = (list, shadow) => { both(hut.hut, hut.hut_far, list.map((q) => at(q)), 150, hw, shadow); both(hut.hut_plate, null, list.map((q) => at(q)), 1, { painted: PAINT.enamel }, shadow);
    const by = new Map(); for (const q of list) { const s = String(q.number).padStart(2, '0'); [...s].forEach((c, i) => { const x = 3.55 + (i - 0.5) * 0.86, z = 2.8 - 0.35 + 0.036, k = Math.cos(q.yaw), n = Math.sin(q.yaw); if (!by.has(c)) by.set(c, []); by.get(c).push({ x: q.x + x * k + z * n, y: 1.43, z: q.z - x * n + z * k, yaw: q.yaw }); }); }
    for (const [c, l] of by) both(hut[`d${c}`], null, l, 1, { painted: PAINT.letter }, shadow, 4000); };
  huts(rest, null); huts([...court], S.canopy); huts([{ ...SUB.house, number: 0 }], S.yard);

  // ---- the power yard ----
  const yw = { painted: PAINT.white, concrete: WALL, steel: PAINT.zinc, asphalt: BLACK }, grey = { ...yw, painted: { tint: [0.86, 0.95, 0.94], rust: 0, wear: 0.25, dust: 0.45, streak: 0.5, metal: 0.05 } };
  both(yard.battery, yard.battery_far, CELLS.map((q) => at(q)), 120, yw, S.yard); both(yard.transformer, yard.transformer_far, SUB.transformers.map((q) => at(q)), 170, grey, S.yard);
  const porcelain = { ...grey, painted: { tint: [0.52, 0.30, 0.2], rust: 0, wear: 0, rough: -0.3 } }; both(yard.gantry, yard.gantry_far, SUB.gantries.map((q) => at(q)), 220, porcelain, S.yard); both(yard.busbar, null, SUB.bus.map(([x, z]) => ({ x, y: 0, z })), 1, porcelain, S.yard); both(yard.mast, null, SUB.mast.map(([x, z]) => ({ x, y: 0, z })), 1, yw, S.yard);
  // the conductors: transformer to the first gantry, gantry to gantry through the busbars, and out to the line
  const wires = [], sag = (a, b, s) => { const p = []; for (let i = 0; i <= 12; i++) { const t = i / 12; p.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - s * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t)); } wires.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 14, 0.018, 4)); };
  for (let i = -1; i <= 1; i++) { const [g0, g1, g2] = SUB.gantries; [[SUB.transformers[0], g0], [SUB.transformers[1], g2]].forEach(([t, g]) => sag([t.x + i * 1.2, 5.5, t.z + 0.55], [g.x + i * 4, 8.6, g.z], 0.5)); sag([g2.x + i * 4, 8.7, g2.z + 0.2], [SUB.bus[0][0] + (i + 1) * 12, 4.65, SUB.bus[0][1] - 4], 0.5); sag([g0.x + i * 4, 8.7, g0.z + 0.2], [SUB.bus[1][0] + (i + 1) * 12, 4.65, SUB.bus[0][1] - 3], 0.5); sag([g1.x + i * 4, 8.7, g1.z], [SUB.bus[1][0] + (i + 1) * 12, 4.65, SUB.bus[0][1] + 3], 0.3); }
  add(kit.one(partOf('wires', wires.map((geometry) => ({ geometry, surface: 'steel' })).slice(0)), { wear: { steel: { as: 'painted', tint: [0.5, 0.5, 0.52], metal: 0.4, rust: 0, low: [0, 0] } }, shadow: S.yard }));

  // ---- the gate, its wall and number, the gatehouse, the wash water's tank ----
  const gw = { concrete: WALL, painted: PAINT.yellow, steel: PAINT.zinc, asphalt: BLACK };
  both(bits.gatewall, null, [{ x: -(FENCE.gate / 2 + 3), y: 0, z: FENCE.z }, { x: FENCE.gate / 2 + 3, y: 0, z: FENCE.z }], 1, gw, S.gate); both(bits.leaf, null, [{ x: -FENCE.gate / 2 - 7.8, y: 0.05, z: FENCE.z - 0.75 }, { x: FENCE.gate / 2 + 0.2, y: 0.05, z: FENCE.z - 0.75 }], 1, gw, S.gate);
  add(kit.one(hut.hut_plate, { at: [-(FENCE.gate / 2 + 3) - 3.55, 0, FENCE.z - 2.8 + 0.35 + 0.3], shadow: S.gate, wear: { painted: PAINT.enamel } })); [['d0', -0.43], ['d0', 0.43]].forEach(([d, x]) => add(kit.one(hut[d], { at: [-(FENCE.gate / 2 + 3) + x, 1.43, FENCE.z + 0.338], shadow: S.gate, wear: { painted: PAINT.letter } })));
  add(kit.one(hut.gatehouse, { at: [GATEHOUSE.x, 0, GATEHOUSE.z], yaw: -Math.PI / 2 + Math.PI / 2, far: hut.gatehouse_far, farAt: 160, shadow: S.gate, wear: { ...gw, painted: PAINT.white } })); add(kit.one(tank.tank, { at: [TANK.x, 0, TANK.z], yaw: 0.6, far: tank.tank_far, farAt: 180, shadow: S.gate, wear: { steel: { as: 'painted', rust: 0.15, tint: [0.72, 0.68, 0.6] } } }));

  // ---- lamps, signs, cable trays, the fence's posts ----
  const lampYaw = LAMPS.map(([x, z], i) => (i < HUTS.length ? HUTS[i].yaw + Math.PI : i < HUTS.length + 7 ? Math.atan2(YARD.x - x, YARD.z - z) : Math.atan2(-x, 560 - z))); LAMPS.forEach(([x, z], i) => { if (i === LAMPS.length - 3) lampYaw[i] = -Math.PI / 2; if (i === LAMPS.length - 1) lampYaw[i] = Math.PI; });
  const glow = kit.glow([1, 0.74, 0.44], { power: 9 }), posts1 = LAMPS.map(([x, z], i) => ({ x, y: 0, z, yaw: lampYaw[i] })); both(yard.lamp, null, posts1, 1, { painted: PAINT.zinc, concrete: WALL }, null, 300); add(makeMany(yard.lamp_glass, null, posts1, { dress: () => glow, tile: 4000 }));
  const strips = new THREE.BoxGeometry(0.1, 0.05, 2.4); geos.push(strips); add(makeMany(partOf('strip', [{ geometry: strips, surface: 'painted' }]), null, PIERS.map((q) => ({ x: q.x - Math.sign(q.x) * 0.2, y: CANOPY.beam - 0.59, z: q.z })), { dress: () => glow, tile: 4000 }));
  const beacon = new THREE.SphereGeometry(0.16, 12, 8); geos.push(beacon); add(makeMany(partOf('beacon', [{ geometry: beacon, surface: 'painted' }]), null, SUB.mast.map(([x, z]) => ({ x, y: 18.05, z })), { dress: () => kit.glow([1, 0.09, 0.05], { power: 7 }), tile: 4000 }));
  for (const kind of ['shock', 'slow']) { const l = SIGNS.filter((s) => s[3] === kind).map(([x, z, yaw]) => ({ x, y: 0, z, yaw })); both(bits[`sign_${kind}`], null, l, 1, { painted: kind === 'shock' ? PAINT.yellow : { ...PAINT.yellow, tint: [1.4, 0.32, 0.06] }, steel: PAINT.zinc }, null, 4000); if (kind === 'shock') both(bits.sign_mark, null, l, 1, { painted: { tint: [0.03, 0.03, 0.03], dust: 0, rust: 0, low: [0, 0] } }, null, 4000); }
  const trays = []; for (const s of [-1, 1]) for (let z = -540; z < 532; z += 6) { if (CANOPY.all.some((c) => Math.abs(z - c.z) < c.d / 2 + 7) || (s > 0 && z > 405)) continue; const k = z * B[1] / TABLE.pitch; if (LANES.some((l) => Math.abs(k - l - s * 0.5) < 2.8) || (s < 0 && Math.abs(z - 211) < 16)) continue; trays.push({ x: s * 10.9, y: 0, z: z + 3, yaw: Math.PI / 2 }); } both(bits.tray, null, trays, 1, { steel: PAINT.zinc, asphalt: BLACK, concrete: WALL }, null, 120);
  const fence = [], X = FENCE.x, Z = FENCE.z; for (let x = -X; x <= X + 0.1; x += 3.053846) { fence.push({ x, y: 0, z: -Z, yaw: Math.PI }); if (Math.abs(x) > FENCE.gate / 2 + 5.5) fence.push({ x, y: 0, z: Z, yaw: 0 }); } for (let z = -Z + 3; z < Z - 1; z += 3.0256) fence.push({ x: -X, y: 0, z, yaw: -Math.PI / 2 }, { x: X, y: 0, z, yaw: Math.PI / 2 }); both(bits.post, null, fence, 1, { steel: PAINT.zinc }, null, 130);

  // ---- the robots: by day each stands on its dock at the row's end; once the tables lie level it goes down its row and back, a hand's breadth a second ----
  both(bits.dock, null, ROBOTS.map((r) => ({ x: r.x, y: 0, z: r.z, yaw: YAW + (r.end < 0 ? Math.PI : 0) })), 1, { painted: PAINT.white, steel: PAINT.zinc, asphalt: BLACK }, null, 4000);
  const robots = ROBOTS.map((r) => { const m = kit.one(bits.robot, { wear: { painted: { tint: [1.35, 0.62, 0.1], rust: 0, wear: 0.3, dust: 0.4, low: [0, 0] }, asphalt: BLACK } }), t = TABLES[r.table]; m.rotation.order = 'YXZ'; group.add(m); return { r, m, t, s: 0 }; });
  let tiltNow = STOW, night = 0, clock = 0;
  const park = () => robots.forEach((b, i) => { const end = TABLE.length / 2 + 1, run = TABLE.length - 1.2, go = night > 0.6 ? 0.9 + (1 - Math.abs(((clock * 0.12 + 17 + i * 23) / run) % 2 - 1)) * run : 0, u = b.r.end * (end - go), k = go > 0 ? tiltNow : 0, y = TABLE.axis + LIFT * Math.cos(k), v = LIFT * Math.sin(k); b.m.position.set(b.t.x + u * A[0] + v * B[0], y, b.t.z + u * A[1] + v * B[1]); b.m.rotation.set(k, YAW, 0); });

  // ---- plants ----
  // ---- the way up to the gate: marker posts either side, stones the graders pushed out ----
  const land = ctx.land.local(ctx.place), posts2 = [], line = (z) => { const p = APPROACH.p; let i = 0; while (i + 2 < p.length && p[i + 1][1] < z) i++; const t = (z - p[i][1]) / (p[i + 1][1] - p[i][1]); return p[i][0] + (p[i + 1][0] - p[i][0]) * t; };
  for (let z = 628; z < 684; z += 9) for (const s of [-1, 1]) { const x = line(z) + s * 7.2; posts2.push({ x, y: land(x, z) - 1.15, z, yaw: s > 0 ? 0.2 : 3.3 }); } both(bits.post, null, posts2, 1, { steel: { as: 'painted', tint: [1.3, 1.24, 1.1], rust: 0, low: [0, 0] } }, null, 300);
  const P = plants(THREE, geos), leaf = foliage(ctx, stuff); let seed = 5; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, wild = [], grow = (part, list, tile, reach) => { const g = makeMany(part, null, list, { dress: () => leaf, tile }); g.children.forEach((t) => wild.push([t, reach])); add(g); };
  const onRoof = [], crop = [], agave = [], tumble = [], brush = [], turn = (q, x, z) => { const c = Math.cos(q.yaw), n = Math.sin(q.yaw); return [q.x + x * c + z * n, q.z - x * n + z * c]; };
  for (const q of [...HUTS, SUB.house]) for (let i = 0; i < 46; i++) { const [x, z] = turn(q, (R() - 0.5) * 10.4, (R() - 0.5) * 5 + 0.1), p = { x, y: 4.36, z, yaw: R() * 6.3, scale: 0.9 + R() * 1.1 }; (i % 9 === 0 ? agave : onRoof).push(p); }
  for (const q of PLANTERS) for (let i = 0; i < 30; i++) { const p = { x: q.x + (R() - 0.5) * 0.8, y: 0.45, z: q.z + (i / 29 - 0.5) * 7.8, yaw: R() * 6.3, scale: 0.75 + R() * 0.6 }; (i % 6 === 2 ? agave : crop).push(p); }
  for (let i = 0; i < 420; i++) { const side = R(), out = 0.5 + R() * R() * 1.6, s = 0.6 + R() * 0.8, y = 0.02; if (side < 0.62) { const x = (R() * 2 - 1) * X; if (Math.abs(x) > 14) tumble.push({ x, y, z: Z + out, yaw: R() * 6.3, scale: s }); } else tumble.push({ x: (side < 0.8 ? -1 : 1) * X + (side < 0.8 ? out : out), y, z: (R() * 2 - 1) * Z, yaw: R() * 6.3, scale: s }); }
  for (let i = 0; i < 700; i++) { const x = (R() * 2 - 1) * (X - 3), z = (R() * 2 - 1) * (Z - 3), k = Math.round(z); if (R() < 0.35) { const near = Z - 2 - R() * 9; brush.push({ x, y: 0, z: near < Z - 11.6 || near > Z - 3.2 ? near : Z - 2.4, yaw: R() * 6.3, scale: 0.3 + R() * 0.6 }); } else if (free(x, z)) brush.push({ x, y: 0, z, yaw: R() * 6.3, scale: 0.3 + R() * 0.8, k }); }
  const stones = []; for (let i = 0; i < 520; i++) { const z = 602 + R() * 120, side = R() < 0.5 ? -1 : 1, near = R() < 0.5, x = line(z) + side * (near ? 3.9 + R() * 2.2 : 5 + R() * 60); if (Math.hypot(x, z - 690) < 4.5) continue; const y = land(x, z); if (i % 4 === 0) brush.push({ x, y: y - 0.03, z, yaw: R() * 6.3, scale: 0.35 + R() * 0.75 }); else if (i % 4 === 1) onRoof.push({ x, y: y - 0.03, z, yaw: R() * 6.3, scale: 0.4 + R() * 0.7 }); else { const k = 0.08 + R() * R() * (near ? 0.3 : 0.5); stones.push({ x, y: y - k * 0.12, z, yaw: R() * 6.3, scale: k }); } }
  const rock = new THREE.IcosahedronGeometry(1, 1).scale(1, 0.62, 0.8), rp = rock.attributes.position; for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), q = 1 + 0.16 * Math.sin(x * 5.1 + 1) * Math.cos(z * 4.3) + 0.12 * Math.sin(y * 7 + x * 3); rp.setXYZ(i, x * q, y * q, z * q); } rock.deleteAttribute('uv'); rock.computeVertexNormals(); geos.push(rock);
  both(partOf('stone', [{ geometry: rock, surface: 'sandstone' }]), null, stones, 1, { sandstone: { tint: [1.15, 1.25, 1.35], low: [0, 0], vary: 0.2, scale: 0.4 } }, null, 60);
  grow(P.tuft, onRoof, 300, 420); grow(P.crop, crop, 60, 260); grow(P.agave, agave, 300, 420); grow(P.tumble, tumble, 140, 260); grow(P.brush, brush, 110, 240);

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), one = new THREE.Vector3(1, 1, 1), V = new THREE.Vector3();
  const setSun = (sun, tilt) => { tiltNow = tilt; night = sun.night; Q.setFromEuler(E.set(tilt, YAW, 0)); for (const m of throwers) { over.forEach(([x, z], i) => m.setMatrixAt(i, M.compose(V.set(x, CANOPY.axis, z), Q, one))); m.instanceMatrix.needsUpdate = true; } park(); };
  let shown = 6; const tick = (eye, dt) => { if (shown > 0) { shown--; return; } const d = Math.hypot(eye.x, eye.y - 9, Math.min(...CANOPY.all.map((c) => Math.max(0, Math.abs(eye.z - c.z) - c.d / 2)))); roof[0].visible = d < 42; roof[1].visible = !roof[0].visible;
    for (const [t, reach] of wild) t.visible = Math.hypot(eye.x - t.position.x, eye.y - t.position.y, eye.z - t.position.z) < reach + 60; if (night > 0.6) { clock += dt; park(); } };
  return { group, setSun, tick, turns, dispose: () => { geos.forEach((g) => g.dispose()); throwers.forEach((t) => t.dispose()); } };

  function free(x, z) { const k = rowOf(x, z)[1] / TABLE.pitch, off = Math.abs(k - Math.round(k)); if (Math.abs(x) < 12 || (Math.abs(x - YARD.x) < 60 && z > 405)) return false; return off > 0.42 || Math.abs(x) > 774 || (z > 460 && x > 530); }
}

// ---- small plants made in code: blades and leaves of a few triangles. uv: how far out along the leaf, and its kind (0 dry, 1 green, 2 blue-green, 3 straw) ----
function plants(THREE, geos) {
  let s = 77; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const make = (name, f) => { const pos = [], nor = [], uv = [], col = [], tri = (pts, k, ns) => pts.forEach((p, i) => { pos.push(...p); const l = Math.hypot(p[0], p[1] + 0.3, p[2]) || 1; nor.push(...(ns || [p[0] / l, (p[1] + 0.3) / l, p[2] / l])); uv.push(i === 2 ? 1 : 0.15, k); col.push(1, 0, 0, 1); }); f(tri); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geos.push(g); return partOf(name, [{ geometry: g, surface: 'painted' }]); };
  const blades = (tri, n, tall, spread, w, k) => { for (let i = 0; i < n; i++) { const a = R() * 6.283, r = R() * spread * 0.35, h = tall * (0.55 + R() * 0.5), l = spread * (0.35 + R() * 0.8), c = Math.cos(a), q = Math.sin(a), b = [c * r, 0, q * r], m = [c * (r + l * 0.4), h * 0.65, q * (r + l * 0.4)], e = [c * (r + l), h, q * (r + l)], k1 = typeof k === 'function' ? k() : k; tri([[b[0] - q * w, 0, b[2] + c * w], [b[0] + q * w, 0, b[2] - c * w], m], k1); tri([[m[0] - q * w, m[1], m[2] + c * w], [m[0] + q * w, m[1], m[2] - c * w], e], k1); } };
  return { tuft: make('tuft', (t) => blades(t, 34, 0.55, 0.42, 0.012, () => (R() < 0.45 ? 0 : 1))),
    crop: make('crop', (t) => { blades(t, 16, 0.75, 0.3, 0.014, 1); for (let i = 0; i < 46; i++) { const a = R() * 6.283, r = 0.08 + R() * 0.3, y = 0.15 + R() * 0.6, c = Math.cos(a), q = Math.sin(a), z = 0.05 + R() * 0.05; t([[c * r - q * z, y, q * r + c * z], [c * r + q * z, y + 0.02, q * r - c * z], [c * (r + z * 2.2), y + 0.05, q * (r + z * 2.2)]], 1); } }),
    agave: make('agave', (t) => { for (let i = 0; i < 26; i++) { const a = i * 2.39996, up = 0.25 + 0.7 * (i / 26), l = 0.62 * (1.1 - 0.35 * i / 26), c = Math.cos(a), q = Math.sin(a), h = Math.cos((1 - up) * 1.5) * l, o = Math.sin((1 - up) * 1.5) * l, w = 0.05; const b = [c * 0.05, 0.03, q * 0.05], m = [c * o * 0.45, h * 0.5, q * o * 0.45]; t([[b[0] - q * w, b[1], b[2] + c * w], [b[0] + q * w, b[1], b[2] - c * w], [m[0] + q * w, m[1], m[2] - c * w]], 2); t([[b[0] - q * w, b[1], b[2] + c * w], [m[0] + q * w, m[1], m[2] - c * w], [m[0] - q * w, m[1], m[2] + c * w]], 2); t([[m[0] - q * w, m[1], m[2] + c * w], [m[0] + q * w, m[1], m[2] - c * w], [c * o, h, q * o]], 2); } }),
    tumble: make('tumble', (t) => { for (let i = 0; i < 110; i++) { const p = () => { const a = R() * 6.283, u = R() * 2 - 1, r = 0.42 * (0.72 + R() * 0.3), k = Math.sqrt(1 - u * u); return [Math.cos(a) * k * r, u * r * 0.86 + 0.36, Math.sin(a) * k * r]; }, a = p(), b = [a[0] + (R() - 0.5) * 0.5, Math.max(0.02, a[1] + (R() - 0.5) * 0.5), a[2] + (R() - 0.5) * 0.5], w = 0.008; t([[a[0], a[1] - w, a[2]], [a[0] + w, a[1] + w, a[2]], b], 3); t([[b[0], b[1] - w, b[2]], [b[0] - w, b[1] + w, b[2] + w], [a[0] * 0.6 + b[0] * 0.4, a[1] * 0.6 + b[1] * 0.4 + 0.04, a[2] * 0.6 + b[2] * 0.4]], 3); } }),
    brush: make('brush', (t) => { for (let i = 0; i < 300; i++) { const a = R() * 6.283, up = R(), r = 0.5 * Math.sqrt(1 - up * up) * (0.7 + R() * 0.4), y = 0.06 + up * 0.55, c = Math.cos(a), q = Math.sin(a), z = 0.014 + R() * 0.018; t([[c * r - q * z, y - z * 0.4, q * r + c * z], [c * r + q * z, y, q * r - c * z], [c * (r + z), y + z * 3.4, q * (r + z)]], R() < 0.4 ? 0 : 2); } blades(t, 14, 0.6, 0.5, 0.008, 3); }) };
}
function foliage(ctx, stuff) {
  const { THREE, TSL } = ctx, { Fn, vec3, uv, positionWorld, normalGeometry, normalize, mix, step, hash, instanceIndex, abs } = TSL, m = stuff.basic('leaf', { side: THREE.DoubleSide });
  m.colorNode = Fn(() => { const P = positionWorld, q = uv(), t = hash(instanceIndex.add(3)), is = (k) => step(abs(q.y.sub(k)), 0.5);
    let alb = mix(vec3(0.44, 0.35, 0.18), vec3(0.54, 0.43, 0.24), t); alb = mix(alb, mix(vec3(0.13, 0.20, 0.055), vec3(0.25, 0.30, 0.10), t), is(1)); alb = mix(alb, mix(vec3(0.19, 0.25, 0.165), vec3(0.29, 0.33, 0.21), t), is(2)); alb = mix(alb, mix(vec3(0.36, 0.25, 0.14), vec3(0.50, 0.36, 0.21), t), is(3));
    return ctx.light.fog(ctx.light.lit(alb.mul(q.x.mul(0.55).add(0.55)), normalize(normalGeometry.add(vec3(0, 0.5, 0))), P), P); })();
  return m;
}
