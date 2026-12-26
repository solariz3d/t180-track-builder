// app/home/world/areas/farms/far.js: THE FARMS FROM AFAR: everything on them in a few pieces, one a surface (kit.join), the rows and the trees with what can be seen of them from
// there (farplants.js). index.js shows it in place of the near group once the farms' nearest edge is SWITCH metres off. The water, the lamps' glow and the shade on the land
// are one draw each already and stay the same ones at every distance.
//
//   sideOf(eye, fov, was) -> 'near' or 'far'    eye in own metres. A long lens brings the place closer, so it counts as closer; the way out is a little further than the way in
//   fewer(path, off)                            a line with only the points it needs to stay within `off` metres of itself
//   makeFar({ kit, TSL, S, stone, strips, green, walls, channels, places, works, lamp, rest }) -> { group, dispose }     rest(): awaited between its pieces, since the hub is drawing meanwhile
//
// LEFT OUT, narrower than half a pixel from there: the steps in the walls, the yards' crates and lamp posts.
import { listOf } from '../../kit/index.js';
import { Mesher } from '../aqueduct/mesh.js';
import { leafy } from './leaves.js';
import { thinSteps, treeSteps, shapeSteps, soon } from './farplants.js';

export const SWITCH = 700, OUT = 1.06, LENS = Math.tan(45.7 / 2 * Math.PI / 180);   // m to the nearest edge; the view the metres are meant for
export const EDGE = { x: 407, z: 300, top: 60 };
export function sideOf(eye, fov, was) {
  const d = Math.hypot(Math.max(0, Math.abs(eye.x) - EDGE.x), Math.max(0, eye.y - EDGE.top, -eye.y), Math.max(0, Math.abs(eye.z) - EDGE.z)), seen = d * Math.min(1, Math.tan(fov / 2 * Math.PI / 180) / LENS);
  return seen > (was === 'far' ? SWITCH : SWITCH * OUT) ? 'far' : 'near';
}

export function fewer(p, off) { if (p.length < 3) return p; const a = p[0], b = p[p.length - 1], d = b.map((v, i) => v - a[i]), l2 = d.reduce((s, v) => s + v * v, 0) || 1; let worst = 0, at = 0;
  for (let i = 1; i + 1 < p.length; i++) { const t = Math.max(0, Math.min(1, p[i].reduce((s, v, k) => s + (v - a[k]) * d[k], 0) / l2)), e = Math.hypot(...p[i].map((v, k) => v - a[k] - d[k] * t)); if (e > worst) { worst = e; at = i; } }
  return worst <= off ? [a, b] : [...fewer(p.slice(0, at + 1), off).slice(0, -1), ...fewer(p.slice(at), off)]; }

// the shades, 4 m apart along a step, as rows of neighbours: the next one of a row is the nearest at the next place along, on the same step
export function rowsOf(shades) { const rows = [], open = []; for (const q of [...shades].sort((a, b) => a.z - b.z)) { const k = open.findIndex((r) => { const p = r[r.length - 1]; return Math.abs(q.z - p.z - 4) < 0.1 && Math.abs(q.x - p.x) < 1.9 && Math.abs(q.y - p.y) < 0.5; }); if (k >= 0) open[k].push(q); else { const r = [q]; rows.push(r); open.push(r); } } return rows; }

export async function makeFar({ kit, TSL, S, stone, strips, green, walls, channels, places, works, lamp, rest = async () => {} }) {
  const { THREE } = kit, group = new THREE.Group(), own = []; group.name = 'farms-far';
  const bare = (geometry, material, name) => { own.push(geometry); const m = new THREE.Mesh(geometry, material); m.name = name; m.userData.noShadow = true; group.add(m); return m; };
  { const q = await soon(thinSteps(strips), rest); bare(await soon(shapeSteps(THREE, { position: q.p, normal: q.n, uv: q.u, color: q.c, ix: q.ix }, { position: 3, normal: 3, uv: 2, color: 4 }), rest), green, 'farm-crops-far'); } await rest();

  // the trees: the leaves' own material, told each plant's two numbers by its points
  const numbered = listOf({ palm: { places: places.palms, tile: 150 }, tree: { places: places.fruit, tile: 150 } }).rows, tones = (of, l) => { const rows = numbered.filter((r) => r.of === of); return l.map((q, i) => ({ ...q, tone: rows[i].tone })); };
  const leaves = leafy(kit, TSL, { shadow: S, own: TSL.varying(TSL.attribute('aOwn', 'vec2')) }); own.push(leaves); bare(await soon(treeSteps(THREE, { palms: tones('palm', places.palms), fruit: tones('tree', places.fruit) }), rest), leaves, 'farm-trees-far'); await rest();

  // channels: what stands up on either side of the water, which hides the rest
  const con = new Mesher(); for (const { p, half, lip, deep, top, off } of channels) { await rest(); const line = fewer(p, off), o = { g: 0.4, b: 0.25 }, small = half < 0.5 ? 1 : 0;   // a field's own channel is all but sunk in it: only its two rims
    con.sweep('concrete', line, [[-half - lip, -deep], [-half - lip, top], [-half, top]].slice(small), o); con.sweep('concrete', line, [[half, top], [half + lip, top], [half + lip, -deep]].slice(0, 3 - small), o); }
  const gate = new Mesher(); gate.box('concrete', [0, 0.225, 0], [1.4, 1.65, 0.5], { skip: 'b' }); gate.box('painted', [0, 1.345, 0], [0.9, 0.59, 0.4], { skip: 'b' });
  // the shades: neighbours along a step are one strip, lit as their slats are (they lean, and little of the sky reaches them), with a dark edge at its ends and their pale legs
  const cloth = new Mesher(), dark = { r: 0.24, g: 0.25 }, LEAN = [0, 0.91, 0.41];
  for (const row of rowsOf(places.shades)) { await rest(); const a = row[0], b = row[row.length - 1], line = fewer([[a.x, a.y, a.z - 1.92], ...row.slice(1, -1).map((q) => [q.x, q.y, q.z]), [b.x, b.y, b.z + 1.92]], 0.3);
    for (const up of [1, -1]) cloth.sheet('shade', 1, line.length - 1, (i, j) => { const [x, y, z] = line[j]; return { p: [x + (i ? 2 : -2) * -up, y + 2.96 + up * 0.04, z], n: LEAN.map((v) => v * up), ...dark }; });
    for (const [[x, y, z], to] of [[line[0], -1], [line[line.length - 1], 1]]) cloth.quad('shade', [x - 2 * to, y + 2.8, z], [x + 2 * to, y + 2.8, z], [x + 2 * to, y + 3.1, z], [x - 2 * to, y + 3.1, z], dark);
    row.forEach(({ x, y, z }, k) => { for (const to of [-1, 1]) { const at = x + (k % 2 ? 1.88 : -1.88) * to, h = z + 1.4 * to; cloth.quad('shade', [at - 0.07 * to, y, h], [at + 0.07 * to, y, h], [at + 0.07 * to, y + 2.8, h], [at - 0.07 * to, y + 2.8, h], { r: 0.84, g: 0.25 }); } }); }
  const things = { channels: [con.part(kit, 'channels'), [{ x: 0, y: 0, z: 0 }]], sluice: [gate.part(kit, 'sluice'), places.sluices], shades: [cloth.part(kit, 'shades'), [{ x: 0, y: 0, z: 0 }]],
    shed: [works.shed_far, places.sheds], tank: [works.tank_far, places.tanks], pumphouse: [works.pumphouse_far, places.pumphouse], ...(lamp ? { lamp: [lamp, places.lane] } : {}), ...Object.fromEntries(walls.map(({ part, at }, i) => [`wall${i}`, [part, [{ x: at[0], y: 0, z: at[1] }]]])) };
  const wear = { ...stone, soil: { as: 'sand', tint: [0.78, 0.74, 0.72] }, hut: { as: 'sandstone' }, shade: { as: 'painted', tint: [0.225, 0.23, 0.25], rough: 0.2, rust: 0, wear: 0.1, dust: 0.5 } }, made = new Map();
  const dress = (s) => { if (!made.has(s)) { const { as = s, ...o } = wear[s] || {}; made.set(s, kit.surface(as, { ...o, copies: 'joined', far: true, shadow: S })); } return made.get(s); };
  group.add(await kit.joinSoon(rest, listOf(Object.fromEntries(Object.entries(things).map(([k, [, at]]) => [k, { places: at, tile: 150 }]))), Object.fromEntries(Object.entries(things).map(([k, [part]]) => [k, { part, dress: k === 'shed' ? (s) => dress(s === 'sandstone' ? 'hut' : s) : dress }])), { name: 'farms-far', cast: false }));
  return { group, dispose: () => { own.forEach((o) => o.dispose()); for (const [part] of Object.values(things)) if (/^(channels|sluice|shades)$/.test(part.name)) part.prims.forEach((p) => p.geometry.dispose()); } };
}
