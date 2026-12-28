// app/home/world/areas/nuclear/far.js: THE NUCLEAR PLANT FROM AFAR: all that stands in it as one piece a surface (kit.join) and one list a kind of plant (kit.list). index.js shows
// it in place of the near one once the plant's nearest edge is SWITCH metres off. The ground, the water, the steam and the light on the ground belong to both: a sheet of
// water drawn a second way is rounded another way in the depth, and the gravel a metre under it would come through in stripes.
//
//   sideOf(eye, fov, was) -> 'near' or 'far'      eye in own metres. A long lens brings the place closer, so it counts as closer; the way out is a little further than the way in
//   makeFar({ ctx, kit, stood, greens, greenWear, wear, shadow, mats, linings, rest }) -> { group, dispose }     rest(): awaited between its pieces, since the hub is drawing meanwhile
//     stood    what the near one stood, as it stood it: [{ n, part, places, tile, lamp }], part the cheap shape. Nothing is placed here a second time, so the two cannot disagree
//     greens   [{ n, part, places, tile, trunk }]      mats: { panes, panel, warm, red }: materials of the place's own      linings: shapes of the basins' banks
//
// WHAT IS LEFT OUT is under a third of a pixel from there: loose pieces narrower than THIN, and any smaller than SMALL every way; so the fence goes (its wire has faded by then).
// THE LEAVES are the very ones the near plant still draws at that distance: the thinning rule ends at 640 m, so they are taken once, grown as it grows them, and need no rule.
// Every surface is asked of the kit by name, so whatever else reads this group can read its colours too.
import { partOf, geo, listOf } from '../../kit/index.js';
import { leafed } from '../../kit/green.js';
import { sizeAt, countAt } from '../../kit/thin.js';
import { LONG } from '../byhub.js';
import { FENCE, FAN, RACK, DOME } from './layout.js';
import { PIPE } from '../links.js';

export const SWITCH = 700, OUT = 1.06, LENS = Math.tan(45.7 / 2 * Math.PI / 180);   // m to the nearest edge; the view the metres are meant for
export const CLOSE_UP = Math.hypot(FENCE.x1, FENCE.z1) + SWITCH * OUT * LENS / LONG;   // m from the plant's middle: past it no lens the hub has shows the near one (areas/byhub.js)
export const THIN = 0.14, SMALL = 0.8;
export function sideOf(eye, fov, was) {
  const d = Math.hypot(Math.max(0, FENCE.x0 - eye.x, eye.x - FENCE.x1), Math.max(0, eye.y - DOME.top, -eye.y), Math.max(0, FENCE.z0 - eye.z, eye.z - FENCE.z1)), seen = d * Math.min(1, Math.tan(fov / 2 * Math.PI / 180) / LENS);
  return seen > (was === 'far' ? SWITCH : SWITCH * OUT) ? 'far' : 'near';
}

// ---- shapes made lighter ----
// the triangles of a geometry by loose piece: [{ tris: [first corner's place in the index], lo, hi }]
export function piecesOf(g) {
  const p = g.attributes.position, at = (i) => (g.index ? g.index.getX(i) : i), n = g.index ? g.index.count : p.count, up = new Map(), key = (v) => `${p.getX(v).toFixed(3)},${p.getY(v).toFixed(3)},${p.getZ(v).toFixed(3)}`;
  const root = (k) => { if (!up.has(k)) up.set(k, k); while (up.get(k) !== k) { up.set(k, up.get(up.get(k))); k = up.get(k); } return k; };
  for (let t = 0; t < n; t += 3) { const a = root(key(at(t))); for (const q of [1, 2]) up.set(root(key(at(t + q))), a); }
  const by = new Map(); for (let t = 0; t < n; t += 3) { const r = root(key(at(t))); let e = by.get(r); if (!e) by.set(r, e = { tris: [], lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] }); e.tris.push(t);
    for (const q of [0, 1, 2]) [p.getX(at(t + q)), p.getY(at(t + q)), p.getZ(at(t + q))].forEach((v, c) => { e.lo[c] = Math.min(e.lo[c], v); e.hi[c] = Math.max(e.hi[c], v); }); }
  return [...by.values()];
}
const sizeOf = (e) => e.hi.map((v, c) => v - e.lo[c]);
export const seen = (e) => { const [, mid, long] = sizeOf(e).sort((a, b) => a - b); return mid >= THIN && long >= SMALL; };

export async function makeFar({ ctx, kit, stood, greens, greenWear, wear, shadow, mats, linings, rest = async () => {} }) {
  const { THREE } = ctx, group = new THREE.Group(), geos = []; group.name = 'plant-far'; const own = (g) => { geos.push(g); return g; };
  // a new geometry of some triangles, each corner passed through move(corner) when there is one: { p, n, u, c }. A triangle that has closed up is left out
  const taken = (g, tris, move = null) => { const A = g.attributes, at = (i) => (g.index ? g.index.getX(i) : i), out = { p: [], n: [], u: [], c: [] };
    for (const t of tris) { const v = [0, 1, 2].map((q) => { const i = at(t + q), o = { p: [A.position.getX(i), A.position.getY(i), A.position.getZ(i)], n: [A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i)], u: [A.uv.getX(i), A.uv.getY(i)], c: [A.color.getX(i), A.color.getY(i), A.color.getZ(i), A.color.getW(i)] }; if (move) move(o); return o; });
      const [a, b, c] = v.map((o) => o.p), e = [0, 1, 2].map((k) => b[k] - a[k]), f = [0, 1, 2].map((k) => c[k] - a[k]); if (Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) < 1e-5) continue; for (const o of v) for (const k in out) out[k].push(...o[k]); }
    // corners that say the same are one
    const seenAt = new Map(), ix = [], r = { p: [], n: [], u: [], c: [] }; for (let i = 0; i < out.p.length / 3; i++) { const q = { p: out.p.slice(3 * i, 3 * i + 3), n: out.n.slice(3 * i, 3 * i + 3), u: out.u.slice(2 * i, 2 * i + 2), c: out.c.slice(4 * i, 4 * i + 4) }, k = [...q.p, ...q.n, ...q.u, ...q.c].map((x) => x.toFixed(3)).join(); let j = seenAt.get(k); if (j === undefined) { seenAt.set(k, j = seenAt.size); for (const w in r) r[w].push(...q[w]); } ix.push(j); }
    const s = own(new THREE.BufferGeometry()); for (const [name, k, w] of [['position', 'p', 3], ['normal', 'n', 3], ['uv', 'u', 2], ['color', 'c', 4]]) s.setAttribute(name, new THREE.Float32BufferAttribute(r[k], w)); s.setIndex(ix); return s; };
  // a part without what cannot be seen. pick(piece, surface) says more: false leaves it out. move(piece): how its corners go, or null
  const lighter = (part, { pick = () => true, move = () => null } = {}) => { const prims = []; for (const { geometry: g, surface } of part.prims) { const lamp = surface === 'lampglass', some = piecesOf(g).filter((e) => (lamp || seen(e)) && pick(e, surface)), sets = new Map(); for (const e of some) { const m = move(e); sets.set(m, [...(sets.get(m) || []), ...e.tris]); } for (const [m, tris] of sets) if (tris.length) prims.push({ geometry: taken(g, tris, m), surface }); }
    return prims.length ? partOf(`${part.name}-light`, prims) : null; };

  // a round of 48 sides about the middle as one of 24: every other corner goes back to the one before it
  const STEP = Math.PI / 24, round = (o) => { const [x, , z] = o.p, r = Math.hypot(x, z), k = Math.round(Math.atan2(z, x) / STEP); if (k % 2 === 0) return; const c = Math.cos(STEP), s = Math.sin(STEP); o.p = [x * c + z * s, o.p[1], z * c - x * s]; o.n = [o.n[0] * c + o.n[2] * s, o.n[1], o.n[2] * c - o.n[0] * s]; o.u[0] -= r * STEP; };
  const wide = (e) => sizeOf(e)[0] > 1.9 * FAN.r;
  // the rack's pipes and trays run on from bay to bay: each is one length, and only the frames stand bay by bay
  const along = (e) => sizeOf(e)[0] > RACK.step - 0.1, bays = Math.round((RACK.x1 - RACK.x0) / RACK.step) + 1, long = (g) => { const u = g.attributes.uv, span = [0, 1].map((c) => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < u.count; i++) { const v = u.getComponent(i, c); lo = Math.min(lo, v); hi = Math.max(hi, v); } return hi - lo > RACK.step - 1; }); return (o) => { o.p[0] = RACK.x0 - RACK.step / 2 + (o.p[0] + RACK.step / 2) * bays; span.forEach((s, c) => { if (s) o.u[c] *= bays; }); }; };
  const SHAPE = {
    fence: () => null,
    fantower: (p) => lighter(p, { move: (e) => (wide(e) ? round : null) }),
    rack: (p) => lighter(p, { pick: (e) => !along(e) }),
    spray: (p) => lighter(p, { pick: (e) => Math.max(...sizeOf(e)) > 1 }),
    // flat by the road: their tops
    drain: (p) => { const top = [], thick = lighter(p); for (const { geometry: g, surface } of thick.prims) { const n = g.attributes.normal, t = []; for (let i = 0; i < g.index.count; i += 3) if (n.getY(g.index.getX(i)) > 0.6) t.push(i); if (t.length) top.push({ geometry: taken(g, t), surface }); } return partOf('drain-light', top); },
  };
  const list = {}, masters = {}, put = (n, part, places, { tile = 240, lamp = mats.warm, dress = null } = {}) => { if (!part) return; const k = `${n} ${Object.keys(list).length}`; list[k] = { places, tile }; masters[k] = { part, dress: dress || dressed(lamp) }; }, light = new Map();

  // some twelve surfaces for all of it: what differs only near to wears its nearest
  const as = { concretepale: 'concrete', roof: 'concrete', sand: 'concrete', clay: 'concrete', gravel: 'concrete', timber: 'concrete', patch: 'concrete', damp: 'dark', tyre: 'dark', insulator: 'dark', cabglass: 'dark', seat: 'dark', truckpaint: 'pipecoat', valvered: 'boxpaint', reflector: 'white' };
  const surface = (name, o) => { const { as: base = name, ...rest } = o; return kit.surface(base, { ...rest, copies: 'joined', far: true, shadow }); };
  const dressed = (lamp) => (s) => { if (s === 'lampglass') return lamp; if (s === 'glass') return mats.panes; if (s === 'panel') return mats.panel; if (s === 'mesh') return null; const n = as[s] || s; if (!wear[n]) throw new Error(`the far plant has no surface for "${s}"`); return surface(n, wear[n]); };

  for (const { n, part, places, tile, lamp } of stood) { await rest(); if (!light.has(part)) light.set(part, (SHAPE[n] || lighter)(part)); put(n, light.get(part), places, { tile, lamp }); }
  { const r = stood.find((s) => s.n === 'rack'), prims = r.part.prims.map(({ geometry: g, surface: s }) => ({ g, s, tris: piecesOf(g).filter((e) => along(e) && sizeOf(e)[2] >= THIN).flatMap((e) => e.tris) })).filter((q) => q.tris.length); put('rack-run', partOf('rack-run', prims.map(({ g, s, tris }) => ({ geometry: taken(g, tris, long(g)), surface: s }))), [{ x: 0, z: RACK.z }]); }
  put('lake-pipe', partOf('lake-pipe', [{ geometry: geo(own(new THREE.CylinderGeometry(PIPE.d / 2, PIPE.d / 2, 176, 10, 1, true).rotateZ(Math.PI / 2).translate(547 + 88, 2.1, 420)), { box: true }), surface: 'steel' }]), [{ x: 0, z: 0 }]);
  linings.forEach((g, i) => put(`lining${i}`, partOf('lining', [{ geometry: geo(own(g)), surface: 'concrete' }]), [{ x: 0, z: 0 }], { dress: () => surface('concrete', { stain: 'water', streak: 0.4, low: [0, 0], dust: 0.14 }) }));
  await rest(); group.add(await kit.joinSoon(rest, listOf(list), masters, { name: 'plant-far', cast: false }));

  // the plants
  for (const { n, part, places, tile, trunk, most } of greens) { const prims = trunk ? [trunk] : [];
    for (const { geometry, surface: s } of part.prims) if (s !== 'bark') { await rest(); prims.push({ geometry: own(leavesOf(THREE, geometry, most)), surface: s }); }
    const far = Object.fromEntries(Object.entries(greenWear).map(([k, o]) => [k, { ...o, far: true }]));
    group.add(kit.list(listOf({ [n]: { places, tile } }), { [n]: { part: partOf(`${n}-far`, prims), wear: far, shadow, cast: false } }, { name: `plant-far-${n}` })); }
  return { group, dispose: () => { geos.forEach((g) => g.dispose()); } };
}

// a square net of `row` points a line (the kit's shade on the land) with its level parts in few triangles: a block of `n` cells that is flat to a centimetre is one square, one with a
// slope in it stays as it is. What lies wholly outside the round of r metres about (x, z), where the shade has faded out, is left away.
export function levelled(THREE, g, row, { x, z, r }, n = 4) {
  const p = g.attributes.position, rows = p.count / row, ix = []; if (!Number.isInteger(rows)) throw new Error(`the net has ${p.count} points, not lines of ${row}`);
  const block = (i0, j0, w, h) => { const i1 = i0 + w, j1 = j0 + h, at = (i, j) => j * row + i, y0 = p.getY(at(i0, j0)); if (Math.hypot(Math.max(0, p.getX(at(i0, j0)) - x, x - p.getX(at(i1, j0))), Math.max(0, p.getZ(at(i0, j0)) - z, z - p.getZ(at(i0, j1)))) > r) return;
    let flat = true; for (let j = j0; flat && j <= j1; j++) for (let i = i0; i <= i1; i++) if (Math.abs(p.getY(at(i, j)) - y0) > 0.01) { flat = false; break; }
    if (flat || (w === 1 && h === 1)) { const [a, b, c, d] = [at(i0, j0), at(i0, j1), at(i1, j0), at(i1, j1)]; ix.push(a, b, c, b, d, c); return; }
    const u = Math.ceil(w / 2), v = Math.ceil(h / 2); block(i0, j0, u, v); if (w > u) block(i0 + u, j0, w - u, v); if (h > v) block(i0, j0 + v, u, h - v); if (w > u && h > v) block(i0 + u, j0 + v, w - u, h - v); };
  for (let j = 0; j < rows - 1; j += n) for (let i = 0; i < row - 1; i += n) block(i, j, Math.min(n, row - 1 - i), Math.min(n, rows - 1 - j));
  const s = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) s.setAttribute(k, a); s.setIndex(ix); s.computeBoundingSphere(); return s;
}

// the leaves a plant still has past the end of the thinning rule, each at the size and the spot the rule gives it there (kit/green.js). most: at the most this many, the larger for it
export function leavesOf(THREE, geometry, most = Infinity) {
  const g = leafed(geometry), A = g.attributes, total = g.attributes.position.count / 3, all = countAt(total, 1e9), n = Math.min(all, most), at = (a, i, w) => Array.from({ length: w }, (_, c) => a.getComponent(i, c)), out = { position: [], normal: [], uv: [], color: [] };
  let whole = 0, kept = 0; for (let t = 0; t < all; t++) { const s = sizeAt(1e9, A.aLeafAt.getW(3 * t)) ** 2; whole += s; if (t < n) kept += s; } const more = Math.sqrt(whole / kept);
  for (let t = 0; t < n; t++) { const c = at(A.aLeafAt, 3 * t, 4), [mx, my, mz, w] = at(A.aLeafIn, 3 * t, 4), k = sizeAt(1e9, c[3]) * more, pull = Math.min(1, Math.max(0, w * (k - 1))), to = [mx, my, mz]; if (!(k > 0)) continue;
    for (let q = 0; q < 3; q++) { const i = 3 * t + q; at(A.position, i, 3).forEach((v, j) => out.position.push(c[j] + (v - c[j]) * k + to[j] * pull)); out.normal.push(...at(A.normal, i, 3)); out.uv.push(...at(A.uv, i, 2)); out.color.push(...at(A.color, i, 4)); } }
  const s = new THREE.BufferGeometry(); for (const [k, w] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 4]]) s.setAttribute(k, new THREE.Float32BufferAttribute(out[k], w)); return s;
}
