// app/home/world/kit/pack.js: THE TWO READERS OF A LIST (list.js). Both put a copy where matrixOf(row) says and shade it by the row's own tone, so a thing may go from one to
// the other, or be left out, and nothing else changes.
//
//   standRows(rows, shape, material, { name, full })   DRAWN AS ONE LIST: one shape, one material, one draw. shape from green.js joined(). A plant thins by its own distance
//   joinRows(rows, masters, { name })     JOINED BY SURFACE: every copy of every master made into one piece for each material. masters: { <of>: { part, dress(surface) ->
//                                         a material, or null to leave that part out, at, tile } }. Past `at` metres only, when it has one: see below
//   joining(rows, masters, { name })      the same work as steps to be run one by one, for a place that comes in while the hub is drawing: the last step holds the piece
//   nearRows(rows, part, dress, { at, tile })   the copies near to, a square at a time, each its own draws: what stands in where joinRows() leaves off
//   nearing(rows, part, dress, { at, tile })    the same work as steps, a square a step
//   toneOf(type)                          TSL: a copy's tone, in a material of your own for any of the three
//                                         a shape that has aSide (thin.js, sided) keeps it, turned as its copy is; a piece none of whose shapes has it is no larger for it
//   handedOver()                          TSL: the positionNode a material of your own must carry to be joined past a distance (the kit's surfaces have it)
//
// NEAR AND FAR. A joined piece is one draw for the whole place, but the square the eye stands in must be drawn as it looks close to. So each point of a joined piece knows the
// middle of its copy's square and the distance from which it is there, and nearer than that it is drawn into that one middle: nothing, at no draw. nearRows() puts the square
// away past the very same distance from the very same middle, so a copy is always drawn once.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { matrixOf, squares } from './list.js';
import { listLeafed } from './green.js';
import { Lod } from './place.js';
import { bound, rowsOf } from './reads.js';
import { chosenFrom } from '../choosing.js';
import { mayGo } from '../letgo.js';

const V = new THREE.Vector3(), N3 = new THREE.Matrix3();
export const matrix4Of = (row) => new THREE.Matrix4().fromArray(matrixOf(row));
const middleOf = (rows) => { const c = new THREE.Vector3(); for (const r of rows) c.add(V.fromArray(r.at)); return c.divideScalar(rows.length); };
const wide = (rows) => Math.max(...rows.map((r) => (Array.isArray(r.tone) ? r.tone.length : 1)));
const tones = (rows, w = wide(rows)) => new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap((r) => Array.from({ length: w }, (_, i) => (Array.isArray(r.tone) ? r.tone[i] : i ? 0 : r.tone) ?? 0))), w);

export const toneOf = (type = 'float') => TSL.attribute('aTone', type);
// AWAY: the joined piece comes in this much before the near one goes, so that rounding never leaves neither
const AWAY = 0.05;
export const handedOver = () => TSL.Fn(() => { const h = TSL.attribute('aHome', 'vec4'), d = TSL.length(TSL.modelWorldMatrix.mul(TSL.vec4(h.xyz, 1)).xyz.sub(chosenFrom())); return TSL.select(d.lessThan(h.w), h.xyz, TSL.positionLocal); })();

export function standRows(rows, shape, material, { name = 'list', full } = {}) {
  const c = middleOf(rows), im = listLeafed(shape, material, rows.map((r) => { const m = matrix4Of(r); m.elements[12] -= c.x; m.elements[13] -= c.y; m.elements[14] -= c.z; return m; }), tones(rows), { name, full }); im.position.copy(c); return im;
}

export const nearRows = (rows, part, dress, o) => whole(nearing(rows, part, dress, o));
export function* nearing(rows, part, dress, { at, tile }) {
  const root = new THREE.Group(); root.name = `${part.name}-near`; root.userData.shapes = [];
  for (const own of squares(rows, tile)) { const c = middleOf(own), near = new THREE.Group(), l = new Lod(), tone = tones(own), to = new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z), ms = own.map((r) => matrix4Of(r).premultiply(to)); near.name = part.name;
    for (const p of part.prims) { const mat = dress(p.surface); if (!mat) continue; const g = new THREE.BufferGeometry(); g.setIndex(p.geometry.index); for (const [k, a] of Object.entries(p.geometry.attributes)) g.setAttribute(k, a); g.setAttribute('aTone', tone); root.userData.shapes.push(g);
      const im = new THREE.InstancedMesh(g, mat, own.length); im.name = `${part.name}-${p.surface}`; ms.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); im.computeBoundingBox(); near.add(im); }
    l.name = part.name; l.addLevel(near, 0); l.addLevel(new THREE.Group(), at); l.position.copy(c); root.add(l); yield; }
  return root;
}

// a point: position 3, normal 3, uv 2, color 4, aTone 1 to 4, aOwnY 1 (its height in the master, which the dirt from the ground up goes by), aHome 4, and aSide 4 where a shape in the piece has one. All in one buffer
export const whole = (steps) => { for (;;) { const s = steps.next(); if (s.done) return s.value; } };
export const joinRows = (rows, masters, o) => whole(joining(rows, masters, o));
export function* joining(rows, masters, { name = 'joined' } = {}) {
  const by = new Map(), root = new THREE.Group(), W = rows.length ? wide(rows) : 1; root.name = name; root.userData.shapes = [];
  for (const [of, own] of Map.groupBy(rows, (r) => r.of)) { const m = masters[of]; if (!m) throw new Error(`kit list: no shape for "${of}"`); const at = m.at || 0;
    const worn = m.part.prims.map((p) => [p, m.dress(p.surface)]).filter(([, mat]) => mat);
    for (const [p, mat] of worn) { if (at && !mat.positionNode) throw new Error(`kit list: ${of}'s ${p.surface} is joined past ${at} m in a material without handedOver(): it would be drawn twice close to`); if (!by.has(mat)) by.set(mat, []); }
    for (const sq of at ? squares(own, m.tile) : [own]) { const c = middleOf(sq), home = [c.x, c.y, c.z, at ? at - AWAY : 0]; for (const r of sq) { const M = matrix4Of(r); for (const [p, mat] of worn) by.get(mat).push({ g: p.geometry, M, tone: r.tone, home }); } } yield; }
  for (const [mat, all] of by) { const sides = all.some((x) => x.g.attributes.aSide), H = 17 + W, S = H + (sides ? 4 : 0), points = all.reduce((s, x) => s + x.g.attributes.position.count, 0), f = new Float32Array(points * S), ix = new Uint32Array(all.reduce((s, x) => s + (x.g.index ? x.g.index.count : x.g.attributes.position.count), 0)); let v = 0, k = 0;
    // (every far place on the map comes through here, millions of points: the numbers are read straight from their lists, and the sums are three's own for a point and a direction, in its order)
    const lists = new Map(), listsOf = (g) => { if (!lists.has(g)) { const { position, normal, uv, color } = g.attributes; lists.set(g, [position, normal, uv, color, ...(g.attributes.aSide ? [g.attributes.aSide] : [])].map(rowsOf)); } return lists.get(g); };
    for (const { g, M, tone, home } of all) { const { position: p } = g.attributes, [P, N, U, C, D] = listsOf(g), t = Array.isArray(tone) ? tone : [tone], e = M.elements, m = [...N3.getNormalMatrix(M).elements];
      for (let i = 0; i < p.count; i++) { if (i && !(i & 1023)) yield; let o = (v + i) * S, a = P.from + i * P.step, x = P.a[a], y = P.a[a + 1], z = P.a[a + 2]; const w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]); f[o + 12 + W] = y;
        f[o] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w; f[o + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w; f[o + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
        a = N.from + i * N.step; x = N.a[a]; y = N.a[a + 1]; z = N.a[a + 2]; const nx = m[0] * x + m[3] * y + m[6] * z, ny = m[1] * x + m[4] * y + m[7] * z, nz = m[2] * x + m[5] * y + m[8] * z, l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); f[o + 3] = nx * l; f[o + 4] = ny * l; f[o + 5] = nz * l;
        a = U.from + i * U.step; f[o + 6] = U.a[a]; f[o + 7] = U.a[a + 1]; a = C.from + i * C.step; f[o + 8] = C.a[a]; f[o + 9] = C.a[a + 1]; f[o + 10] = C.a[a + 2]; f[o + 11] = C.a[a + 3];
        for (let k = 0; k < t.length; k++) f[o + 12 + k] = t[k]; o += 13 + W; f[o] = home[0]; f[o + 1] = home[1]; f[o + 2] = home[2]; f[o + 3] = home[3];
        if (D) { a = D.from + i * D.step; x = D.a[a]; y = D.a[a + 1]; z = D.a[a + 2]; o += 4; f[o] = e[0] * x + e[4] * y + e[8] * z; f[o + 1] = e[1] * x + e[5] * y + e[9] * z; f[o + 2] = e[2] * x + e[6] * y + e[10] * z; f[o + 3] = D.a[a + 3]; } }
      const c = g.index ? g.index.count : p.count; for (let i = 0; i < c; i++) ix[k++] = v + (g.index ? g.index.getX(i) : i); v += p.count; yield; }
    const data = new THREE.InterleavedBuffer(f, S), g = new THREE.BufferGeometry(); let at = 0; for (const [a, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 4], ['aTone', W], ['aOwnY', 1], ['aHome', 4], ...(sides ? [['aSide', 4]] : [])]) { g.setAttribute(a, new THREE.InterleavedBufferAttribute(data, n, at)); at += n; }
    g.setIndex(new THREE.BufferAttribute(ix, 1)); mayGo(bound(g)); root.userData.shapes.push(g); g.userData.copies = all.map(({ g: of, M }) => ({ of, M })); const m = new THREE.Mesh(g, mat);   // (copies: what was joined, in its order, for one who writes the world for another program)
      m.name = `${name}-${mat.name}`; root.add(m); yield; }
  return root;
}
