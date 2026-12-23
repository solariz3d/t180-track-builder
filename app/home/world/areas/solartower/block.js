// app/home/world/areas/solartower/block.js: THE POWER BLOCK round the tower's foot: hot and cold salt, the frame where the salt boils the water, the turbine hall,
// the fans that turn the steam back to water, the yard the current leaves by, and what people leave standing about.
//
//   makeBlock({ ctx, kit, shadow, tower }) -> { group, tick(dt, eyeOwn), dispose }      tower: tower.glb's parts (its `bush` plants the roofs)
import { BLOCK, LAMPS, GATE, FENCE, fence, headOf } from './layout.js';
import { geo } from '../../kit/place.js';

export async function makeBlock({ ctx, kit, shadow, tower, pane }) {
  const { THREE } = ctx, group = new THREE.Group(), own = []; group.name = 'power-block';
  const [tank, hall, cooling, steam, yard, smalls, fans] = await Promise.all([...['tank', 'hall', 'cooling', 'steam', 'yard', 'smalls'].map((n) => kit.load(`solartower/${n}.glb`)), fetch(new URL('../../assets/solartower/cooling.json', import.meta.url)).then((r) => { if (!r.ok) throw new Error(`cooling.json answered ${r.status}`); return r.json(); })]);
  const pale = { painted: { tint: [1.5, 1.5, 1.46], rust: 0, metal: 0.2, streak: 0.55 }, concrete: { tint: [1.45, 1.46, 1.48], rust: 0 }, steel: { as: 'painted', tint: [0.62, 0.55, 0.46], rust: 0.22, metal: 0.3 } };
  const hot = { ...pale, painted: { ...pale.painted, tint: [1.42, 1.3, 1.12], rust: 0 } };
  const at = (b) => ({ at: [b.x, 0, b.z], yaw: b.yaw, shadow }), put = (set, name, b, wear = pale, farAt = 420) => { if (!set[name]) throw new Error(`the power block has no ${name}`); const o = kit.one(set[name], { ...at(b), far: set[`${name}_far`] || null, farAt, wear }); group.add(o); return o; };
  const many = (set, name, places, wear = pale, farAt = 160) => { if (!set[name]) throw new Error(`the power block has no ${name}`); const o = kit.many(set[name], places, { far: set[`${name}_far`] || null, farAt, shadow, wear }); group.add(o); return o; };
  const from = (b, x, z, y = 0, yaw = 0, scale = 1) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); return { x: b.x + x * c + z * s, y, z: b.z - x * s + z * c, yaw: b.yaw + yaw, scale }; };   // a spot in a piece's own frame
  put(tank, 'salt_tank', BLOCK.hot, hot); put(tank, 'salt_tank', BLOCK.cold); put(steam, 'steam_train', BLOCK.steam); put(hall, 'turbine_hall', BLOCK.hall); put(cooling, 'cooling_bank', BLOCK.cooling);
  await ctx.breathe();
  for (const q of hall.turbine_hall_glass.prims) { const m = new THREE.Mesh(q.geometry, pane); m.position.set(BLOCK.hall.x, 0, BLOCK.hall.z); m.rotation.y = BLOCK.hall.yaw; m.name = 'hall-glass'; group.add(m); }

  if (hall.turbine_hall_plants) group.add(kit.one(hall.turbine_hall_plants, { ...at(BLOCK.hall), wear: { adobe: { as: 'painted', tint: [0.15, 0.25, 0.08], rust: 0, wear: 0, dust: 0.15, streak: 0, low: [0, 0], twoSided: true } } }));

  // the pipes' way: bays end to end from the hot tank past the tower to the steam frame
  const rack = []; { const a = [-24, 14], b = [-22, -34], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 12), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) - Math.PI / 2; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; rack.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, yaw }); } }
  many(steam, 'pipe_rack', rack, pale, 300);

  // the switchyard behind the hall
  const y = BLOCK.switchyard; many(yard, 'transformer', [from(y, -20, 7), from(y, 0, 7), from(y, 20, 7)], pale, 260); many(yard, 'gantry', [from(y, -17, -9), from(y, 2, -9), from(y, 21, -9)], pale, 420); many(yard, 'breaker', [from(y, -17, -2), from(y, 2, -2), from(y, 21, -2)], pale, 220);
  put(yard, 'control_hut', BLOCK.hut);

  // the water for washing: a raised basin
  { const p = BLOCK.pond, wall = (w, d, x, z) => { const g = geo(new THREE.BoxGeometry(w, p.h, d, Math.ceil(w), 2, Math.ceil(d)).translate(x, p.h / 2, z), { box: true }); own.push(g); return { geometry: g, surface: 'concrete' }; }, T = 0.5, basin = new THREE.Group();
    for (const q of [wall(p.w, T, 0, p.d / 2 - T / 2), wall(p.w, T, 0, T / 2 - p.d / 2), wall(T, p.d - 2 * T, p.w / 2 - T / 2, 0), wall(T, p.d - 2 * T, T / 2 - p.w / 2, 0)]) { const m = new THREE.Mesh(q.geometry, kit.surface('concrete', { shadow, ...pale.concrete, streak: 0.9, stain: 'water' })); basin.add(m); }
    const sheet = new THREE.PlaneGeometry(p.w - 2 * T, p.d - 2 * T).rotateX(-Math.PI / 2), wm = ctx.water({ colour: [0.05, 0.13, 0.11], ripple: 0.5 }); own.push(sheet, wm); const m = new THREE.Mesh(sheet, wm); m.position.y = p.h - 0.22; basin.add(m); basin.position.set(p.x, 0, p.z); basin.rotation.y = p.yaw; group.add(basin); }

  // what people leave: lamps round the loop, trucks, drums, spare glass
  many(smalls, 'yard_lamp', LAMPS, pale, 200);
  { const g = new THREE.BoxGeometry(0.62, 0.05, 0.26), im = new THREE.InstancedMesh(g, kit.glow([1, 0.72, 0.42], { power: 9 }), LAMPS.length), q = new THREE.Matrix4(); LAMPS.forEach((l, i) => im.setMatrixAt(i, q.makeRotationY(l.yaw + Math.PI / 2).setPosition(...headOf(l)))); im.name = 'yard-lamp-light'; im.userData.noShadow = true; own.push(g, im); group.add(im); }
  const car = (r, g, b) => ({ ...pale, painted: { tint: [r, g, b], rust: 0, dust: 0.6, low: [0.9, 0.7], metal: 0.1 } });
  const few = [['wash_truck', [{ x: -18, z: 88, yaw: 2.2 }], car(1.7, 1.7, 1.66)], ['pickup', [{ x: 41, z: 58, yaw: 0.5 }, { x: 37.4, z: 60.6, yaw: 0.62 }, { x: 17, z: -30, yaw: 1.5 }], car(1.7, 1.68, 1.62)], ['spare_facets', [{ x: -30, z: 78, yaw: 0.3 }, { x: -34.5, z: 76.4, yaw: 0.3 }, { x: -39, z: 74.6, yaw: 0.36 }], pale],
    ['cable_drum', [{ x: 48, z: -84, yaw: 0.4 }, { x: 50.8, z: -82.4, yaw: 1.4 }, { x: -33, z: -66, yaw: 0.9 }], pale], ['skip', [{ x: 60, z: -66, yaw: 0.2 }], car(0.5, 0.75, 0.8)], ['pallet_stack', [{ x: -42, z: 82, yaw: 0.5 }, { x: -45, z: 80, yaw: 0.9 }, { x: 57, z: 41, yaw: 0.1 }], pale], ['portable_loo', [{ x: 60, z: 36, yaw: -1.2 }, { x: 61.6, z: 37.6, yaw: -1.2 }], car(0.4, 0.8, 0.9)],
    ['bollard', Array.from({ length: 16 }, (_, i) => { const a = (i + 0.5) / 16 * 2 * Math.PI; return { x: 23.3 * Math.cos(a), y: 0.3, z: 23.3 * Math.sin(a) }; }).filter((p) => !(p.z > 0 && Math.abs(p.x) < 5.5)), car(2.2, 1.5, 0.25)], ['sign_blank', [{ x: 7.4, z: 121, yaw: 0 }, { x: -7.4, z: 60, yaw: 0 }], pale]];
  for (const [name, places, wear] of few) if (smalls[name]) many(smalls, name, places, wear, 130);

  // the way in: the fence, open where the road goes through, a sign and a lamp to either side
  many(smalls, 'fence_bay', fence(), pale, 200); many(smalls, 'sign_blank', [{ x: GATE.half + 1.5, z: FENCE + 3, yaw: 0 }], pale); many(smalls, 'yard_lamp', [-1, 1].map((s) => ({ x: s * (GATE.half - 1), z: FENCE - 3, yaw: -s * Math.PI / 2 })), pale);
  many(smalls, 'bollard', [-1, 1].flatMap((s) => [0, 1, 2].map((k) => ({ x: s * (GATE.half - 0.6), z: FENCE + 1.5 - k * 1.5 }))), car(2.2, 1.5, 0.25));

  // the fans, turning while there is steam to cool
  const spin = [], C = new THREE.Matrix4().makeRotationY(BLOCK.cooling.yaw).setPosition(BLOCK.cooling.x, 0, BLOCK.cooling.z), M = new THREE.Matrix4(); let angle = 0;
  for (const q of cooling.cooling_fan.prims) { const im = new THREE.InstancedMesh(q.geometry, kit.surface('painted', { tint: [0.5, 0.5, 0.5], metal: 0.4, rust: 0.05 }), fans.length); im.name = 'cooling-fans'; im.frustumCulled = false; im.userData.noShadow = true; spin.push(im); group.add(im); }
  const turn = () => { fans.forEach((f, i) => { const m = M.makeRotationY(angle * (1 + (i % 5) * 0.03) + i).setPosition(...f).premultiply(C); for (const im of spin) im.setMatrixAt(i, m); }); for (const im of spin) im.instanceMatrix.needsUpdate = true; }; turn();
  const tick = (dt, eye) => { const near = eye.length() < 420; for (const im of spin) im.visible = near; if (near) { angle = (angle + dt * 3.4) % (200 * Math.PI); turn(); } };
  return { group, tick, dispose: () => { own.forEach((x) => x.dispose()); spin.forEach((x) => x.dispose()); } };
}
