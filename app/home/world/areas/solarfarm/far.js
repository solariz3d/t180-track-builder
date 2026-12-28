// app/home/world/areas/solarfarm/far.js: THE SOLAR FARM FROM AFAR: what stands beside the rows, joined into one piece a surface (kit.join). index.js shows it in place of things.js
// once the farm's nearest edge is SWITCH metres off; the rows have a far version of their own (rows.js, roadside.js), which goes on turning with the sun.
//
//   sideOf(eye, fov, was) -> 'near' or 'far'      eye in own metres. A long lens brings the place closer, so it counts as closer; the way out is a little further than the way in
//   makeFar({ ctx, kit, rows, S, shapes, glows, drifts, rest }) -> { group, dispose }     rest(): awaited between its pieces, since the hub is drawing meanwhile
//     glows    the lamps' and the masts' own materials (things.js); drifts: the sand by the fence in long steps (ground.js)
//
// WHAT IS LEFT OUT is narrower than a third of a pixel from there: the fence's posts (its wire stays, ground.js), numbers, signs, robots, wires, what lies on the ground.
// Every surface is asked of the kit by name, so whatever else reads this group can read its colours too.
import { partOf, geo, listOf } from '../../kit/index.js';
import { LONG } from '../byhub.js';
import { PIERS, PLANTERS, HUTS, CELLS, SUB, TANK, GATEHOUSE, LAMPS, FENCE, CANOPY, TABLES, ROADSIDE } from './layout.js';
import { PAINT, WALL, EARTH, GREY, lampYaws, trays, overAt, roofOf } from './things.js';

export const SWITCH = 700, OUT = 1.06, LENS = Math.tan(45.7 / 2 * Math.PI / 180);   // m to the nearest edge; the view the metres are meant for
const EDGE = { x: Math.max(FENCE.x, ...TABLES.map((t) => Math.abs(t.x) + 31)), z0: -FENCE.z, z1: Math.max(FENCE.z, ...ROADSIDE.map((t) => t.z + 8)) };
export const CLOSE_UP = Math.hypot(EDGE.x, Math.max(-EDGE.z0, EDGE.z1)) + SWITCH * OUT * LENS / LONG;   // m from the farm's middle: past it no lens the hub has shows the near one (areas/byhub.js)
export function sideOf(eye, fov, was) {
  const d = Math.hypot(Math.max(0, Math.abs(eye.x) - EDGE.x), Math.max(0, eye.y - 13, -eye.y), Math.max(0, EDGE.z0 - eye.z, eye.z - EDGE.z1)), seen = d * Math.min(1, Math.tan(fov / 2 * Math.PI / 180) / LENS);
  return seen > (was === 'far' ? SWITCH : SWITCH * OUT) ? 'far' : 'near';
}

// THE PIER in some eighty triangles: a stem that narrows and two arms that bend out of it, by the curve of tools/blender/solarfarm/canopy.py. A ring: its middle (y, z), which way
// its thickness goes (y, z), half its width and half its thickness
export function pierShape(THREE) {
  const pos = [], loft = (rings) => { const at = rings.map(([y, z, ny, nz, w, t]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, s]) => new THREE.Vector3(x * w, y + s * t * ny, z + s * t * nz))), tris = [];
    for (let i = 1; i < at.length; i++) for (let k = 0; k < 4; k++) { const [a, b, c, d] = [at[i - 1][k], at[i - 1][(k + 1) % 4], at[i][k], at[i][(k + 1) % 4]]; tris.push([a, b, c], [b, d, c]); }
    // an arm built the other way round shows its inside: one face tells it for all of them
    const [a, b, c] = tris[0], mid = at[0].reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(4), inside = b.clone().sub(a).cross(c.clone().sub(a)).dot(a.clone().add(b).multiplyScalar(0.5).sub(mid)) < 0;
    for (const q of tris) for (const p of inside ? [q[0], q[2], q[1]] : q) pos.push(p.x, p.y, p.z); };
  loft([[-0.5, 0, 0, 1, 0.85, 1.35], [1.4, 0, 0, 1, 0.68, 1.06], [4.5, 0, 0, 1, 0.52, 0.87]]); const m = 72 * Math.PI / 180, R = 5.36 / (1 - Math.cos(m)), H = 4.28 / Math.sin(m);
  for (const s of [-1, 1]) loft([0, 1, 2, 3, 4].map((i) => { const q = i / 4, a = q * m, dz = R * Math.sin(a), dy = H * Math.cos(a), l = Math.hypot(dz, dy); return [3.3 + H * Math.sin(a), s * (0.34 + R * (1 - Math.cos(a))), -dz / l, s * dy / l, 0.52 - 0.14 * q, 0.56 - 0.2 * q]; }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return geo(g, { box: true });
}

export async function makeFar({ ctx, kit, rows, S, shapes, glows, drifts, rest = async () => {} }) {
  const { THREE, TSL } = ctx, { canopy, hut, yard, tank } = shapes, group = new THREE.Group(), geos = []; group.name = 'solarfarm-far';
  // a plain shape in boxes: [w, h, d, x, y (its foot), z, the sides it has: 'all', or 'open' for one nobody sees the bottom of]
  const boxes = (name, list) => partOf(name, Object.entries(list).flatMap(([surface, l]) => l.map(([w, h, d, x, y, z]) => { const g = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), ix = [...g.index.array]; g.setIndex([...ix.slice(0, 18), ...ix.slice(24)]); geos.push(geo(g, { box: true })); return { geometry: g, surface }; })));   // (without its bottom)
  const at = (q, y = 0) => ({ x: q.x, y, z: q.z, yaw: q.yaw || 0 }), plate = new THREE.PlaneGeometry(2.26, 1.6).translate(3.55, 1.95, 2.5), pier = pierShape(THREE); geos.push(plate, pier);

  const lamps = LAMPS.map(([x, z], i) => ({ x, y: 0, z, yaw: lampYaws[i] })), masts = SUB.mast.map(([x, z]) => ({ x, y: 0, z }));
  const things = {
    pier: [partOf('pier', [{ geometry: pier, surface: 'concrete' }]), PIERS.map((q) => at(q))], beam: [canopy.beam_far, PIERS.map((q) => ({ ...at(q), yaw: q.x > 0 ? 0 : Math.PI }))], planter: [canopy.planter_far, PLANTERS.map((q) => at(q))],
    hut: [hut.hut_far, [...HUTS, SUB.house].map((q) => at(q))], board: [partOf('board', [{ geometry: geo(plate, { box: true }), surface: 'board' }]), [...HUTS, SUB.house].map((q) => at(q))], gatehouse: [hut.gatehouse_far, [{ x: GATEHOUSE.x, y: 0, z: GATEHOUSE.z }]],
    battery: [yard.battery_far, CELLS.map((q) => at(q))], transformer: [yard.transformer_far, SUB.transformers.map((q) => at(q))], gantry: [yard.gantry_far, SUB.gantries.map((q) => at(q))], tank: [tank.tank_far, [{ x: TANK.x, y: 0, z: TANK.z, yaw: 0.6 }]],
    busbar: [boxes('busbar', { steel: [[0.7, 0.12, 9, 0, 4.5, 0]], painted: [[0.3, 4.5, 0.3, 0, 0, -4], [0.3, 4.5, 0.3, 0, 0, 4]] }), SUB.bus.map(([x, z]) => ({ x, y: 0, z }))],
    mast: [boxes('mast', { steel: [[0.28, 18, 0.28, 0, 0, 0]] }), masts], lamp: [boxes('lamp', { steel: [[0.12, 4.2, 0.12, 0, 0, 0], [0.24, 0.08, 0.9, 0, 4.15, 0.45]] }), lamps],
    tray: [boxes('tray', { steel: [[6, 0.1, 0.3, 0, 0.42, 0]] }), trays], gatewall: [boxes('gatewall', { concrete: [[5.4, 3.55, 0.5, 0, 0, 0]] }), [-1, 1].map((s) => ({ x: s * (FENCE.gate / 2 + 3), y: 0, z: FENCE.z }))],
  };
  // the three shadow pictures of the place as one, since none reaches into another; the lamps are only worked out once the sky is dark
  const all = [S.canopy, S.gate, S.yard], shadow = { at: (P, N) => all.reduce((v, s) => v.mul(s.at(P, N)), TSL.float(1)), lampsOn: (P, N, U) => { const v = TSL.vec3(0).toVar(); TSL.If(U.night.greaterThan(0.35), () => { v.assign(all.reduce((c, s) => c.add(s.lampsOn(P, N, U)), TSL.vec3(0))); }); return v; } };
  // six surfaces for all of it. A few small things wear the nearest of the six and not their own: from here nobody can tell porcelain from earth. The earth on the huts'
  // roofs lies two centimetres over the concrete, which no depth picture can tell apart from here: the concrete is what was seen, so it is left out
  const wear = { concrete: WALL, painted: PAINT.white, steel: PAINT.zinc, clay: EARTH, grey: GREY, board: { ...PAINT.enamel, as: 'painted', tint: [0.2, 0.3, 0.6] } }, only = (from, to) => (s) => (s === from ? to : s), as = { transformer: only('painted', 'grey'), tank: only('painted', 'steel'), gantry: only('painted', 'clay'), busbar: only('painted', 'clay'), hut: only('clay', null) };
  const dressed = (rename = (s) => s) => (s) => { const n = rename(s); if (n === null) return null; const { as: name = n, ...o } = wear[n]; return kit.surface(name, { ...o, copies: 'joined', far: true, shadow }); };
  const list = listOf(Object.fromEntries(Object.entries(things).map(([k, [, places]]) => [k, { places, tile: 200 }])));
  await rest(); group.add(await kit.joinSoon(rest, list, Object.fromEntries(Object.entries(things).map(([k, [part]]) => [k, { part, dress: dressed(as[k]) }])), { name: 'solarfarm-far', cast: false }));

  // what shines after dusk
  const strip = new THREE.BoxGeometry(0.1, 0.05, 2.4), red = new THREE.OctahedronGeometry(0.17); geos.push(strip, red);
  const shine = listOf({ glass: lamps, strip: PIERS.map((q) => ({ x: q.x - Math.sign(q.x) * 0.2, y: CANOPY.beam - 0.59, z: q.z })), red: masts.map((q) => ({ ...q, y: 18.05 })) });
  await rest(); group.add(await kit.joinSoon(rest, shine, { glass: { part: yard.lamp_glass, dress: () => glows.lamp }, strip: { part: partOf('strip', [{ geometry: strip, surface: 'painted' }]), dress: () => glows.lamp }, red: { part: partOf('beacon', [{ geometry: red, surface: 'painted' }]), dress: () => glows.red } }, { name: 'solarfarm-far-glow', cast: false }));

  const roof = await roofOf({ THREE, rows, over: overAt, detail: -1, mats: glows.roof, geos }); roof.name = 'canopy-roof-far'; group.add(roof, drifts);
  return { group, dispose: () => { geos.forEach((g) => g.dispose()); } };
}
