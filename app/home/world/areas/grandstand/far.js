// app/home/world/areas/grandstand/far.js: THE STAND FROM AFAR: all that stands in it joined into one piece a surface (kit.join), from the same far shapes the near one falls
// back on. index.js hands it to the loader as `far`. The wheel marks on the floor have a light version of their own (floor.js); the far city belongs to both.
//
//   makeFar({ ctx, kit, P, stand, track, own, S, rest }) -> { group, dispose }     rest(): awaited between its pieces, since the hub is drawing meanwhile
//     stand, track   the shapes of the two files      own     dress.js standWear(): the rows' and the undersides' surfaces
//     S       its own shadow: under the roof and the promenade it is as dark from afar as near by, and its lamps burn after dusk. Not the near one's, whose picture stays its own
//   along(THREE, part, ends)   a bay's part in two: { run, rest }. Every bay has the same rows in the same places, so what goes from one side of a bay to the other is one
//             strip from end to end of the stand; rest is what stands bay by bay. ends: { <x where a strip of a bay ends>: <x where the long one ends> }. Its surfaces go by
//             where a point is, so the long strip wears what the short ones wore
//   seats(THREE, part, end)   { sheets, rest }: the rows of a bay as one leaning sheet a tier, from end to end of the stand, in the mean shade of its steps; rest is the bay without
//             them. From a kilometre off a step is a tenth of a dot deep: such a strip blinks, and what is told at its two edges (its open sky, dark at the back and light at the
//             front) runs on past them where the dot's middle lies outside it, to white and to black
//   evened(THREE, part)   every level face in one shade of its own, for the same reason: the walks' floors, the cells and the tower's landings are as thin from there
//   raised(THREE, part, metres)   the walks beside the seats lie a hand over the rows' ends, and now the rows go on beneath them: from afar the depth cannot tell the two apart
//   faces(THREE, part, m2)     only its triangles over so many square metres: a panel without its edges
import { listOf, partOf } from '../../kit/index.js';
import { WEAR } from './dress.js';
import { XS, END, BAY, PLACES, STRIPS, ROWS } from './layout.js';

export const HALF = BAY / 2, AISLE = 6.3, LIFT = 0.25;   // a bay's own half; where its seats end and the walk beside them begins (stand.py)
// the face behind the concourse, a plain wall from afar: the tone the blocks of the near one come to (dress.js face)
const MORE = { cutrock: { ...WEAR.cutrock, tint: [1, 1, 1], colour: [0.36, 0.25, 0.18] } };
const near = (a, b) => Math.abs(a - b) < 0.005, at = (g, i) => (g.index ? g.index.getX(i) : i), corners = (g) => (g.index ? g.index.count : g.attributes.position.count);

// the triangles named (by their first corner), as a geometry of the points they use, each passed through move(position, uv)
function taken(THREE, g, tris, move = () => {}) {
  const from = new Map(), ix = []; for (const t of tris) for (let k = 0; k < 3; k++) { const i = at(g, t + k); if (!from.has(i)) from.set(i, from.size); ix.push(from.get(i)); }
  const r = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) { const d = new Float32Array(from.size * a.itemSize); for (const [i, j] of from) for (let c = 0; c < a.itemSize; c++) d[j * a.itemSize + c] = a.getComponent(i, c); r.setAttribute(name, new THREE.BufferAttribute(d, a.itemSize)); }
  r.setIndex(ix); const { position, uv } = r.attributes; for (let i = 0; i < position.count; i++) move(position, uv, i); return r;
}
const split = (THREE, part, name, want, move) => { const prims = []; for (const { geometry: g, surface } of part.prims) { const tris = []; for (let t = 0; t < corners(g); t += 3) if (want(g, t)) tris.push(t); if (tris.length) prims.push({ geometry: taken(THREE, g, tris, move), surface }); } return partOf(name, prims); };

export function along(THREE, part, ends) {
  const list = Object.entries(ends).map(([a, b]) => [+a, b]), end = (x) => list.find(([a]) => near(Math.abs(x), a));
  const runs = (g, t) => { const p = g.attributes.position, x = [0, 1, 2].map((k) => p.getX(at(g, t + k))), e = end(x[0]); return !!e && x.every((v) => near(Math.abs(v), e[0])) && Math.max(...x) - Math.min(...x) > e[0]; };
  const long = (p, uv, i) => { const x = p.getX(i), [a, b] = end(x); p.setX(i, Math.sign(x) * b); for (let c = 0; c < 2; c++) if (near(Math.abs(uv.getComponent(i, c)), a)) uv.setComponent(i, c, uv.getComponent(i, c) * b / a); };
  return { run: split(THREE, part, `${part.name}-run`, runs, long), rest: split(THREE, part, `${part.name}-rest`, (g, t) => !runs(g, t)) };
}
export function seats(THREE, part, end) {
  const own = (g, t) => [0, 1, 2].every((k) => near(Math.abs(g.attributes.position.getX(at(g, t + k))), AISLE)), tiers = ROWS.map(() => ({ y0: Infinity, y1: -Infinity, z0: -Infinity, z1: Infinity, area: 0, shade: [0, 0, 0, 0], surface: null })), V = [0, 1, 2].map(() => new THREE.Vector3());
  for (const { geometry: g, surface } of part.prims) { if (surface === 'timber') continue; const { position: p, color } = g.attributes;   // (the planks lie on the steps)
    for (let t = 0; t < corners(g); t += 3) { if (!own(g, t)) continue; const ix = [0, 1, 2].map((k) => at(g, t + k)); V.forEach((v, k) => v.fromBufferAttribute(p, ix[k])); const [y, z] = ['y', 'z'].map((c) => V.map((v) => v[c])), T = tiers[ROWS.findLastIndex((r) => Math.max(...z) < r.z + 0.05)];
      T.y0 = Math.min(T.y0, ...y); T.y1 = Math.max(T.y1, ...y); T.z0 = Math.max(T.z0, ...z); T.z1 = Math.min(T.z1, ...z); T.surface ??= surface; const area = V[1].sub(V[0]).cross(V[2].sub(V[0])).length() / 2; T.area += area; for (let c = 0; c < 4; c++) T.shade[c] += area * ix.reduce((s, i) => s + color.getComponent(i, c), 0) / 3; } }
  const sheet = ({ y0, y1, z0, z1, area, shade, surface }) => { if (!area) throw new Error('grandstand: a tier of the far bay has no rows'); const g = new THREE.BufferGeometry(), up = y1 - y0, deep = z0 - z1, l = Math.hypot(up, deep), put = (name, a, n) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(a), n));
    put('position', [-end, y0, z0, end, y0, z0, end, y1, z1, -end, y1, z1], 3); put('normal', Array(4).fill([0, deep / l, up / l]).flat(), 3); put('uv', [-end, 0, end, 0, end, l, -end, l], 2); put('color', Array(4).fill(shade.map((v) => v / area)).flat(), 4); g.setIndex([0, 1, 2, 0, 2, 3]); return { geometry: g, surface }; };
  return { sheets: partOf(`${part.name}-seats`, tiers.map(sheet)), rest: split(THREE, part, part.name, (g, t) => !own(g, t)) };
}
export function evened(THREE, part) {
  const all = split(THREE, part, part.name, () => true); for (const { geometry: g } of all.prims) { const { normal: n, color: c } = g.attributes, up = Array.from({ length: n.count }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i]; return i; }, sums = new Map();
    for (let t = 0; t < corners(g); t += 3) { const a = top(at(g, t)); for (const k of [1, 2]) up[top(at(g, t + k))] = a; }   // the points of one face hang together
    for (let i = 0; i < n.count; i++) { if (Math.abs(n.getY(i)) < 0.9) continue; const k = top(i); if (!sums.has(k)) sums.set(k, { n: 0, shade: [0, 0, 0, 0], of: [] }); const s = sums.get(k); s.n++; s.of.push(i); for (let q = 0; q < 4; q++) s.shade[q] += c.getComponent(i, q); }
    for (const { n: m, shade, of } of sums.values()) for (const i of of) for (let q = 0; q < 4; q++) c.setComponent(i, q, shade[q] / m); }
  return all;
}
export const raised =(THREE, part, m) => split(THREE, part, part.name, () => true, (p, uv, i) => p.setY(i, p.getY(i) + m));
export const faces = (THREE, part, m2) => { const V = [0, 1, 2].map(() => new THREE.Vector3()); return split(THREE, part, part.name, (g, t) => { V.forEach((v, k) => v.fromBufferAttribute(g.attributes.position, at(g, t + k))); return V[1].sub(V[0]).cross(V[2].sub(V[0])).length() / 2 > m2; }); };

export async function makeFar({ ctx, kit, P, stand, track, own, S, rest = async () => {} }) {
  const { THREE } = ctx, shapes = [], mine = (part) => { shapes.push(...part.prims.map((p) => p.geometry)); return part; }, one = [{ x: 0, y: 0, z: 0 }], bays = XS.map((x) => ({ x, y: 0, z: 0 })), ends = [-1, 1].map((s) => ({ x: s * (END + 0.3), y: 0, z: 0 }));
  const only = (part, want, name) => partOf(name, part.prims.filter((p) => want(p.surface))), soon = async (f) => { await rest(); return f(); };
  const cut = await soon(() => seats(THREE, stand.bay_far, END - (HALF - AISLE))), bay = await soon(() => along(THREE, cut.rest, { [HALF]: END })), roof = along(THREE, only(stand.roof_far, (s) => s !== 'solar', 'roof'), { [HALF]: END });
  const stood = { 'bay-seats': [cut.sheets, one], 'bay-run': [await soon(() => evened(THREE, bay.run)), one], 'bay-rest': [raised(THREE, bay.rest, LIFT), bays], 'roof-run': [roof.run, one], 'roof-rest': [roof.rest, bays], cells: [await soon(() => evened(THREE, faces(THREE, only(stand.roof_far, (s) => s === 'solar', 'cells'), 1))), bays], wing: [await soon(() => evened(THREE, stand.wing_far)), ends], box: [await soon(() => evened(THREE, stand.box_far)), one] }; for (const n of ['tower', 'mast', 'gantry']) stood[n] = [await soon(() => evened(THREE, track[`${n}_far`])), PLACES[n]];
  for (const k in stood) mine(stood[k][0]);
  stood.strip = [stand.strip, STRIPS];

  // a surface: what the near one's far shapes wear, with the lamps' light on it. Each piece is named for what it wears, so whatever else reads this group can read its colour
  const called = new Map(), surface = (s, bayed) => { if (P.shine[s]) return P.shine[s]; const { as = s, ...o } = MORE[s] || WEAR[s], k = own.from(s, bayed, () => kit.surface(as, { ...o, copies: 'joined', far: true, shadow: S }), S), m = k.material; if (!called.has(m)) called.set(m, { name: `${bayed && k.own ? 'bay' : 'stand'}-${s}`, wears: k.base && k.base.userData }); return m; };
  const rows = {}, masters = {}; for (const [n, [part, places]] of Object.entries(stood)) { rows[n] = { places, tile: 4000 }; masters[n] = { part, dress: (s) => surface(s, n.startsWith('bay')) }; }
  await rest(); const group = await kit.joinSoon(rest, listOf(rows), masters, { name: 'stand-far', shadow: S });
  group.traverse((o) => { const c = o.isMesh && called.get(o.material); if (c) { o.name = c.name; Object.assign(o.userData, c.wears); } else if (o.isMesh) o.userData.noShadow = true; });   // what is not called for is a lamp
  return { group, dispose: () => shapes.forEach((g) => g.dispose()) };
}
