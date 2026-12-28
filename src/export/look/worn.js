// worn.js: WHAT YEARS IN A DESERT DO TO A THING, laid into the colours it wears, so that a frame costs what it did: edges rubbed to what is under the paint, dust on what looks up, dirt at the foot of a
// wall, dark runs down it, rust. The hub works this out at every pixel (app/home/world/kit/surface.js); here the same sums are painted once.
//
//   openWorn({ look, file, ground })  -> worn        look: index.js openLook's; ground(x, z): the land's height there, null where a thing is written in its own frame, its foot at 0
//     worn.wear(piece, scan, colour)   -> [piece], each with its uvs laid and materialKey a material's name; null where nothing of it is worn: then it is worn as before.
//                                      piece: uvs in metres; piece.up: each point's height over the thing's own foot; piece.soiled: SOILED's numbers, as the kit has them for this very thing; piece.edges: all of it is rubbed edge
//     worn.floor(piece, colour)        -> [piece]: the hall's floor as it was poured, in rings of slabs with joints between them (hub/floor.js)
//     worn.painted(picture)            -> the picture, painted if it is one of these: asked when all is dressed
//   soiledOf(row)                      -> the numbers out of a row of the kit's list
//
// THREE WAYS A FACE IS DONE. A rubbed edge and a face that looks up have one colour each, a cell of the colours' picture. A wall has a picture: along it LONG repeats of the scan, up it BANDS of TALL repeats from the
// ground on. The scan's grain is drawn over it by the same uv, so a wall may be moved in it by whole repeats and by nothing else; it is cut where one band ends. Over the last band a wall has its plain colour, a little darker.
'use strict';
const { layIn } = require('./cells.js'), { srgb, linear } = require('./rules.js'), { noise, ss } = require('./fxpictures.js'), { encodeDds } = require('../../texture/dds.js');
const PIC = require('./pictures.js');

const LONG = 32, TALL = 2, BANDS = 3, GUARD = 1, BLOCK = TALL * BANDS + GUARD, PAGE = Math.floor(LONG / BLOCK), DOTS = 1024;   // repeats along; a band's; the bands; between two colours; a colour's in all; colours a picture; its dots each way
const DUST = [0.60, 0.36, 0.22], RUST = [0.26, 0.10, 0.045];   // kit/surface.js
const UP = 0.6, SETTLED = 0.62, RUN = 0.6;   // how far a face looks up to hold dust; how much of the hub's patches of it there is over a whole face; how dark a run is
const SOILED = ['vary', 'wear', 'streak', 'rust', 'wearCol', 'low', 'dust', 'base'];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// kit/surface.js numbers(): 2 vary, wear, streak, rust   3 wearCol, relief   4 low's height and share, dust, base
function soiledOf(row) { const v = Array.from(row, (x) => +x.toFixed(4)); if (v.length < 20 || !v.every(Number.isFinite)) throw new Error('worn: this is no row of the kit\'s numbers'); return { vary: v[8], wear: v[9], streak: v[10], rust: v[11], wearCol: v.slice(12, 15), low: v.slice(16, 18), dust: v[18], base: v[19] }; }
const isWorn = (s) => !!s && (s.wear > 0 || s.streak > 0 || s.rust > 0 || s.dust > 0 || s.low[1] > 0);

// a wall's colours, from its foot up: at(along, up) -> linear r g b; along: 0 to 1 over LONG repeats, up: metres. metres: of one repeat. cast: it was poured, a joint to every repeat (hub/cast.js)
function painter(colour, s, metres, seed, cast) {
  const wide = LONG * metres, cells = (each) => Math.max(1, Math.round(wide / each)), n = (u, y, each, tall, k) => noise(u, y / tall / 64, cells(each), 64, seed + k) * 0.5 + 0.5, all = TALL * BANDS * metres;
  return (u, y) => {
    const big = n(u, y, 5.7, 5.7, 1), mid = n(u, y, 0.9, 0.9, 2), fine = n(u, y, 0.22, 0.22, 3); let c = colour.map((v) => v * (1 + (big - 0.5) * 0.26) * (1 + (mid - 0.5) * 0.14));
    if (cast) { const pour = Math.floor(y / metres), up = y / metres - pour, joint = ss(0.03, 0.008, Math.min(up, 1 - up) * metres), tone = (Math.sin(pour * 12.9898 + seed) * 43758.5453 % 1) * 0.07, lime = Math.exp(-(1 - up) * metres / 0.3) * ss(0.45, 0.75, n(u, y, 0.3, 2.5, 7)) * 0.14, wet = ss(0.5, 0.75, big * 0.6 + mid * 0.4) * 0.15; c = c.map((v) => v * (1 + tone + lime - wet) * (1 - 0.45 * joint)); }
    if (s.streak > 0) { const run = n(u, y, 0.4, 7, 4) * n(u, y, 0.13, 4.5, 5), k = ss(0.24, 0.52, run) * (big * 0.8 + 0.4) * ss(all, all * 0.55, y); c = c.map((v) => v * (1 - k * s.streak * RUN)); }
    if (s.rust > 0) { const at = n(u, y, 0.24, 0.24, 6) * 0.6 + fine * 0.4, k = ss(0.70 - 0.32 * s.rust, 0.76 - 0.32 * s.rust, at) * 0.9 * ss(all, all * 0.7, y); c = mix(c, RUST.map((v) => v * (fine * 1.1 + 0.55)), k); }
    if (s.low[1] > 0) c = mix(c, DUST.map((v) => v * 0.8), ss(s.low[0] * (mid * 1.3 + 0.35), 0, y) * s.low[1]);
    return c; };
}
// what is left of the runs' dark over the last band, as one colour: nothing, for they fade there
// A rubbed edge's and a dusty top's colour go in steps of STEP of 255, 6 off at most: with one of each for every tint a place asked for more than the 1,024 colours its picture holds
const STEP = 12, stepped = (c) => c.map((v) => linear(Math.min(255, Math.round(srgb(v) / STEP) * STEP))), edgeOf = (colour, s) => stepped(mix(colour, s.wearCol, Math.min(1, s.wear))), topOf = (colour, s) => stepped(mix(colour, DUST, Math.min(1, s.dust * SETTLED)));

// THE HALL'S OWN CONCRETE has no row in the kit's list. Its walls and columns: a joint to every pour, lime under it, faint runs, no desert dirt, for it is looked after (hub/cast.js)
const CAST = { vary: 0, wear: 0, streak: 0.22, rust: 0, wearCol: [0.55, 0.52, 0.47], low: [0, 0], dust: 0, base: 0 }, HALL = { hub: CAST, 'lower ring': CAST, 'ribs and columns': CAST, pillars: CAST, gate: CAST };
// ITS FLOOR, hub/floor.js: rings of slabs SHEET m deep, one ring's joint on the circle the cars stand on (IN m inside the room's edge, hub/sizes.js), each slab a tone of its own, a dark joint WIDE m between, green here and there
const SHEET = 5.4, IN = 18, WIDE = 0.022, SIDES = 96, MOSS = [0.055, 0.07, 0.026];
const chance = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

function openWorn({ look, file, ground }) {
  const pages = new Map();   // scan -> [{ name, blocks: [{ key, colour, soiled, cast }] }]
  // where a wall of this colour, so soiled, stands in the pictures
  const blockOf = (scan, colour, s, cast) => { const key = JSON.stringify([colour.map(srgb), s, cast]), list = pages.get(scan) || []; pages.set(scan, list); for (const [k, p] of list.entries()) { const i = p.blocks.findIndex((b) => b.key === key); if (i >= 0) return { page: list[k], i }; }
    let last = list[list.length - 1]; if (!last || last.blocks.length === PAGE) list.push(last = { name: `look_worn_${scan}_${list.length}`, blocks: [] }); last.blocks.push({ key, colour, soiled: s, cast }); return { page: last, i: last.blocks.length - 1 }; };

  const cell = (p, scan, colour) => { const w = look.wear(`scan:${scan}`, colour); return { ...p, ...layIn(p, w.at, w.metres), materialKey: w.name }; };

  // a polygon of [x, y, z, nx, ny, nz, up, along] cut at a height: what is under it, and what is over
  const cutAt = (poly, h) => { const low = [], high = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; (a[6] <= h ? low : high).push(a); if (a[6] === h) high.push(a); if ((a[6] - h) * (b[6] - h) < 0) { const t = (h - a[6]) / (b[6] - a[6]), m = a.map((v, k) => v + (b[k] - v) * t); m[6] = h; low.push(m); high.push(m); } }); return [low, high]; };

  function wear(p, scan, colour, { cast = false } = {}) {
    const s = p.soiled; if (!isWorn(s)) return null; if (p.edges) return [cell(p, scan, s.wear > 0 ? edgeOf(colour, s) : colour)];
    const { positions: P, normals: N, uvs: U, indices: I } = p, metres = PIC.metresOf(scan), tops = [], plain = [], walls = s.streak > 0 || s.rust > 0 || s.low[1] > 0 || cast, out = [], add = { p: [], n: [], u: [], ix: [], ids: new Map() }; let block = null;
    // over its own foot, as the hub counts it. (A sheet laid twice for its two sides has the same heights again.) What was cut or made coarser on the way has lost them, and is measured from the land
    const n = P.length / 3, own = p.up && p.up.length && (n === p.up.length || n === 2 * p.up.length) ? p.up : null, foot = (i) => (own ? own[i % own.length] : P[3 * i + 1] - (ground ? ground(P[3 * i], P[3 * i + 2]) : 0)), rest = { p: [], n: [], u: [], ix: [] };
    for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], at = v.map((q) => [P[3 * q], P[3 * q + 1], P[3 * q + 2]]), e = [0, 1, 2].map((k) => at[1][k] - at[0][k]), f = [0, 1, 2].map((k) => at[2][k] - at[0][k]), c = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...c), up = l ? c[1] / l : 0;
      if (up > UP) { (s.dust > 0 ? tops : plain).push(...v); continue; } if (up < -UP || !walls || !l) { plain.push(...v); continue; }
      const h = v.map(foot), most = TALL * BANDS * metres; if (Math.min(...h) >= most || Math.max(...h) <= 0) { plain.push(...v); continue; }
      // along the wall: its own uv where that runs level, else measured along the way it faces least
      const side = Math.abs(c[0]) > Math.abs(c[2]) ? 2 : 0, du = [0, 1].map((k) => [U[2 * v[1] + k] - U[2 * v[0] + k], U[2 * v[2] + k] - U[2 * v[0] + k]]), upright = Math.abs(du[1][0] - e[1]) < 0.1 * (Math.abs(e[1]) + 0.05) && Math.abs(du[1][1] - f[1]) < 0.1 * (Math.abs(f[1]) + 0.05), way = v.map((q, k) => (upright ? U[2 * q] : at[k][side]) / metres), home = LONG * Math.round(way[0] / LONG);
      block = block || blockOf(scan, colour, s, cast); const base = block.i * BLOCK + GUARD / 2;
      const lay = (poly, into, uv) => { if (poly.length < 3) return; const ids = poly.map((q) => { const w = uv(q), key = `${q[0].toFixed(4)},${q[1].toFixed(4)},${q[2].toFixed(4)},${q[3].toFixed(3)},${q[4].toFixed(3)},${q[5].toFixed(3)},${w[0].toFixed(5)},${w[1].toFixed(5)}`; if (into.ids && into.ids.has(key)) return into.ids.get(key); into.p.push(q[0], q[1], q[2]); into.n.push(q[3], q[4], q[5]); into.u.push(...w); const id = into.p.length / 3 - 1; if (into.ids) into.ids.set(key, id); return id; }); for (let k = 2; k < ids.length; k++) into.ix.push(ids[0], ids[k - 1], ids[k]); };
      const poly = v.map((q, k) => [...at[k], N[3 * q], N[3 * q + 1], N[3 * q + 2], h[k], way[k] - home]), [under, seen] = Math.min(...h) < 0 ? cutAt(poly, 0) : [[], poly], [wall, over] = Math.max(...h) > most ? cutAt(seen, most) : [seen, []];
      const inPlain = (q) => [q[7] * metres, q[6]]; lay(under, rest, inPlain); lay(over, rest, inPlain); lay(wall, add, (q) => [q[7] / LONG, 1 - (base + BLOCK - GUARD - q[6] / metres) / LONG]); }
    const part = (ix) => ({ ...p, indices: Uint32Array.from(ix) }), made = (o) => ({ ...p, positions: new Float32Array(o.p), normals: new Float32Array(o.n), uvs: new Float32Array(o.u), indices: Uint32Array.from(o.ix) });
    if (tops.length) out.push(cell(part(tops), scan, topOf(colour, s))); if (plain.length) out.push(cell(part(plain), scan, colour)); if (rest.ix.length) out.push(cell(made(rest), scan, colour)); if (add.ix.length) out.push({ ...made(add), materialKey: materialOf(scan, block.page) });
    return out;
  }
  // The slabs and joints are cut out of the floor as it comes, which ends where a road lies in it: all in the one plane, so nothing can flicker through another. What is not level in it stays as it is
  function floor(p, colour) {
    const { positions: P, indices: I } = p, by = new Map(), rest = [], tris = [], CELL = 6, grid = new Map(); let R = 0; const level = P[3 * I[0] + 1];
    for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], q = v.map((i) => [P[3 * i], P[3 * i + 2]]), twice = (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]); if (v.some((i) => Math.abs(P[3 * i + 1] - level) > 0.01) || !(twice > 1e-9)) { rest.push(...v); continue; }
      const xs = q.map((c) => c[0]), zs = q.map((c) => c[1]), n = tris.push(q) - 1; for (const c of q) R = Math.max(R, Math.hypot(...c)); for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i++) for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.floor(Math.max(...zs) / CELL); j++) { const k = `${i},${j}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(n); } }
    // the part of a piece that lies in a triangle: both go round the same way
    const inside = (poly, tri) => { let out = poly; for (let k = 0; k < 3 && out.length; k++) { const a = tri[k], b = tri[(k + 1) % 3], side = (c) => (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]), next = []; out.forEach((c, i) => { const d = out[(i + 1) % out.length], s = side(c), e = side(d); if (s >= 0) next.push(c); if (s * e < 0) { const u = s / (s - e); next.push([c[0] + (d[0] - c[0]) * u, c[1] + (d[1] - c[1]) * u]); } }); out = next; } return out; };
    const lay = (c, poly) => { const xs = poly.map((q) => q[0]), zs = poly.map((q) => q[1]), near = new Set(); for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i++) for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.floor(Math.max(...zs) / CELL); j++) for (const n of grid.get(`${i},${j}`) || []) near.add(n); const key = c.map((v) => v.toFixed(4)).join(); if (!by.has(key)) by.set(key, { c, p: [], ix: [] }); const m = by.get(key);
      for (const n of near) { const q = inside(poly, tris[n]); if (q.length < 3) continue; const o = m.p.length / 3; for (const [x, z] of q) m.p.push(x, level, z); for (let k = 2; k < q.length; k++) m.ix.push(o, o + k - 1, o + k); } };
    // a piece of a ring. Every ring is one shape of SIDES sides, larger or smaller, and is cut where that has a corner: so two rings meet along the same straight lines and nothing is left open between them
    const SIDE = 2 * Math.PI / SIDES, at = (q, a) => { const e = a - Math.floor(a / SIDE) * SIDE - SIDE / 2, r = q * Math.cos(SIDE / 2) / Math.cos(e); return [r * Math.cos(a), r * Math.sin(a)]; };
    const put = (c, r0, r1, a0, a1) => { if (!(r1 > r0 && a1 > a0)) return; const cuts = [a0]; for (let i = Math.floor(a0 / SIDE) + 1; i * SIDE < a1 - 1e-7; i++) if (i * SIDE > a0 + 1e-7) cuts.push(i * SIDE); cuts.push(a1); for (let i = 0; i + 1 < cuts.length; i++) lay(c, r0 ? [at(r0, cuts[i]), at(r0, cuts[i + 1]), at(r1, cuts[i + 1]), at(r1, cuts[i])] : [[0, 0], at(r1, cuts[i + 1]), at(r1, cuts[i])]); };
    // (its rim is a ring of straight pieces: the last ring goes past it, and the floor's own edge cuts it)
    const first = R - 0.35 - IN - SHEET / 2, rings = []; for (let r = first; r > 0; r -= SHEET) rings.unshift(r); if (rings[0] > 0.01) rings.unshift(0); for (let r = first + SHEET; r < R; r += SHEET) rings.push(r); rings.push(R + 1);
    for (let k = 0; k + 1 < rings.length; k++) { const [r0, r1] = [rings[k], rings[k + 1]], r = Math.max((r0 + r1) / 2, SHEET / 2), n = Math.max(3, Math.round(2 * Math.PI * r / SHEET)), turn = chance(k, 3) * 2 * Math.PI / n, h = WIDE / 2, joint = (i, j) => (chance(k + 7 * j, i) > 0.68 ? MOSS : colour.map((v) => v * 0.52));
      for (let i = 0; i < n; i++) { const a0 = turn + i * 2 * Math.PI / n, a1 = turn + (i + 1) * 2 * Math.PI / n, d = h / r, tone = 0.93 + 0.1 * chance(k * 17.3, i * 3.1) - 0.07 * (chance(i, k) > 0.8 ? 1 : 0), inner = r0 ? r0 + h : 0, last = k + 2 === rings.length, outer = last ? r1 : r1 - h; put(colour.map((v) => v * tone), inner, outer, a0 + d, a1 - d); put(joint(i, 1), inner, outer, a1 - d, a1 + d); if (!last) put(joint(i, 2), outer, r1 + h, a0, a1); } }
    const out = [...by.values()].filter((m) => m.ix.length).map((m) => { const n = m.p.length / 3, uvs = new Float32Array(2 * n), normals = new Float32Array(3 * n); for (let i = 0; i < n; i++) { uvs.set([m.p[3 * i], -m.p[3 * i + 2]], 2 * i); normals[3 * i + 1] = 1; } return cell({ ...p, positions: new Float32Array(m.p), normals, uvs, indices: Uint32Array.from(m.ix) }, 'concrete', m.c); });
    return rest.length ? [...out, cell({ ...p, indices: Uint32Array.from(rest) }, 'concrete', colour)] : out;
  }
  // the scan's own material, its picture ours and the grain as often as the picture holds repeats
  const materialOf = (scan, page) => { const like = look.materials().find((m) => m.name === look.wear(`scan:${scan}`, [0.5, 0.5, 0.5]).name); return look.own.make(page.name, like.shader, 1, Object.fromEntries(like.props.map((q) => [q.name, q.name === 'detailUVMultiplier' ? LONG : q.value])), like.samplers.map((q) => (q.name === 'txDiffuse' ? [q.name, look.own.need({ name: `${file}_${page.name}.dds`, data: null, page, scan })[0], q.slot] : [q.name, q.texture, q.slot]))); };
  function paint(scan, { blocks }) {
    const metres = PIC.metresOf(scan), rgba = new Uint8Array(4 * DOTS * DOTS), by = blocks.map((b, i) => painter(b.colour, b.soiled, metres, 17 + 7 * i, b.cast)), most = TALL * BANDS * metres;
    for (let y = 0; y < DOTS; y++) { const row = (y + 0.5) / DOTS * LONG, i = Math.min(blocks.length - 1, Math.floor(row / BLOCK)), up = Math.min(most, Math.max(0, (BLOCK - GUARD / 2 - (row - i * BLOCK)) * metres)); for (let x = 0; x < DOTS; x++) rgba.set([...by[i]((x + 0.5) / DOTS, up).map(srgb), 0], 4 * (y * DOTS + x)); }
    return { width: DOTS, height: DOTS, rgba };
  }
  // the picture of a page is painted when all that wears it is known
  const painted = (t) => (t.page && !t.data ? { name: t.name, data: Buffer.from(encodeDds(paint(t.scan, t.page))) } : t);

  return { wear, floor, painted, pages, paint };
}
module.exports = { DUST, openWorn, HALL, soiledOf, isWorn, painter, edgeOf, topOf, LONG, TALL, BANDS, BLOCK, GUARD, PAGE, SOILED };
