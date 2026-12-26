// app/home/world/areas/cliffs/far.js: THE DWELLINGS FROM AFAR, the old village and the new homes, all that stands and the rock round it joined into one piece a surface (kit.join).
// index.js shows it in place of the near one once the alcove's nearest edge is SWITCH metres off. The water, its stone rim and the worn ways belong to both.
//
//   sideOf(eye, fov, was) -> 'near' or 'far'      eye in own metres. A long lens brings the place closer, so it counts as closer; the way out is a little further than the way in
//   makeFar({ ctx, kit, stood, rock, dress, rest }) -> { group, dispose }
//     stood   what the near one stood, as it stood it: [{ n, part, places, tile, keep }], part the cheapest shape there is of it, keep the share of its triangles that is still seen
//             from there. Nothing is placed here a second time, so the two cannot disagree; and a copy keeps its number in its square, so it keeps its own shade
//     rock    [{ name, geometry, material, tris, down }]: the sheets of rock and sand; down: metres it is let down, so that what is laid over it stays over it
//     dress(surface)   the far material of a part, or null to leave it out
import { listOf, partOf } from '../../kit/index.js';
import { mergeGeometries } from '../../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { lighterInSteps } from './lighter.js';

// a home's hedge starts behind its parapet, a hand's breadth from it. From this far the depth cannot tell the two apart, and the hedge's hidden foot comes through: so it is cut off at the rim
export const RIM = 4.4;
export const hedged = (part) => partOf(part.name, part.prims.map((p) => { if (!p.surface.startsWith('leaf')) return p; const geometry = p.geometry.clone(), y = geometry.attributes.position; for (let i = 0; i < y.count; i++) y.setY(i, Math.max(RIM, y.getY(i))); return { geometry, surface: p.surface }; }));

export const SWITCH = 480, OUT = 1.06, LENS = Math.tan(45.7 / 2 * Math.PI / 180);   // m to the nearest edge; the view the metres are meant for
export const BOX = { x: 108, z0: -46, z1: 30, top: 44 };
export function sideOf(eye, fov, was) {
  const d = Math.hypot(Math.max(0, Math.abs(eye.x) - BOX.x), Math.max(0, eye.y - BOX.top, -eye.y), Math.max(0, BOX.z0 - eye.z, eye.z - BOX.z1)), seen = d * Math.min(1, Math.tan(fov / 2 * Math.PI / 180) / LENS);
  return seen > (was === 'far' ? SWITCH : SWITCH * OUT) ? 'far' : 'near';
}

export async function makeFar({ ctx, kit, stood, rock, dress, rest }) {
  // the thinned shapes are kept from one opening to the next, each for just the shape it was made out of (kept/tape.js)
  const tape = ctx.tapes ? await ctx.tapes.open('cliffs-far', [import.meta.url]) : null, { THREE: T } = ctx, arrays = (g) => [...Object.values(g.attributes).map((a) => a.array), ...(g.index ? [g.index.array] : [])];
  const thinner = async (g, o) => { if (!tape) return lighterInSteps(T, g, o, rest); const k = await tape.value(async () => { const q = await lighterInSteps(T, g, o, rest); return { of: Object.entries(q.attributes).map(([n, a]) => [n, a.array.slice(), a.itemSize]), index: q.index.array.slice() }; }, arrays(g));
    const r = new T.BufferGeometry(); for (const [n, a, size] of k.of) r.setAttribute(n, new T.BufferAttribute(a.slice(), size)); r.setIndex(new T.BufferAttribute(k.index, 1)); return r; };
  const { THREE } = ctx, group = new THREE.Group(), own = []; group.name = 'cliffs-far';
  const trisOf = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  // each shape once, whoever stands it
  const light = new Map(), shapeOf = async ({ part, keep = 1 }) => { if (keep >= 1) return part; const k = `${part.name}|${keep}`; if (!light.has(k)) { const prims = []; for (const p of part.prims) { const geometry = await thinner(p.geometry, { tris: Math.max(4, Math.round(trisOf(p.geometry) * keep)), look: 0.1 }); own.push(geometry); prims.push({ geometry, surface: p.surface }); } light.set(k, partOf(part.name, prims)); } return light.get(k); };
  const rows = {}, masters = {}; for (const [i, s] of stood.entries()) { await rest(); const n = `${s.n}-${i}`; rows[n] = { places: s.places, tile: s.tile }; masters[n] = { part: await shapeOf(s), dress }; }
  await ctx.breathe(); group.add(await kit.joinSoon(rest, listOf(rows), masters, { name: 'cliffs-far', cast: false })); await ctx.breathe();
  // the rock: one piece for each of its materials
  const by = new Map(); for (const r of rock) { const g = await thinner(r.geometry, { tris: r.tris, look: 0.8 }); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); if (r.down) g.translate(0, -r.down, 0); if (!by.has(r.material)) by.set(r.material, []); by.get(r.material).push(g); }
  let n = 0; for (const [mat, gs] of by) { const g = mergeGeometries(gs); if (!g) throw new Error('the dwellings from afar: the rock does not merge'); gs.forEach((q) => q.dispose()); own.push(g); const m = new THREE.Mesh(g, mat); m.name = `cliffs-far-rock-${n++}`; m.userData.noShadow = true; group.add(m); }
  if (tape) tape.end(rest);
  return { group, dispose: () => own.forEach((g) => g.dispose()) };
}
