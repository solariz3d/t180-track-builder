// smallfile.js: THE BUILDER'S SMALL MAP OUT OF ITS FILE (src/export/smallmap.js writes it), and the land's heights as the graphics card is to have them. No page and no card: a worker opens it (smallworker.js), and so does a check in node.
//
//   openSmall(bytes)              the opened file -> { head, chunks, vertices, index, lines, lower, holes, ground }
//     chunks    [{ level, square, kind, at: [x, y, z], step, first, points, from, count, lo, hi }]     first, points: its points in `vertices`; from, count: its numbers in `index`, counted from its first point
//     vertices  four numbers of 16 bits a point: x, y, z in steps from the chunk's corner, and the colour (565)
//   heightsOf(land, small)        land: what landraw gives -> { heights, tiles }     heights: ROW numbers of 16 bits a tile, a centimetre each over H_LO: its points, then its skirt's; tiles: [{ x0, z0, step, size, lo, hi, hole }]
//   placeOf(small, i, c)          the c-th corner of the i-th triangle of a chunk, in the world's metres
import { TILE_N, H_LO, H_STEP } from '../home/world/outside/land.js';

const V = TILE_N + 1, VV = V * V;
export const KIND = { thing: 0, land: 1, road: 2 }, POINTS = VV + 4 * V;   // POINTS: of a tile, its skirt with it

export function openSmall(buffer) {
  const b = new Uint8Array(buffer); if (b.length < 16 || String.fromCharCode(...b.subarray(0, 10)) !== 'T180SMALL2') throw new Error('smallfile: this is not the small map');
  const long = new DataView(buffer).getUint32(12, true), head = JSON.parse(new TextDecoder().decode(b.subarray(16, 16 + long))), at = (k) => { const [o, n] = head.where[k]; if (16 + long + o + n > b.length) throw new Error('smallfile: the small map is cut short'); return b.subarray(16 + long + o, 16 + long + o + n); };
  const raw = at('chunks'), table = new Float64Array(raw.slice().buffer), R = head.row, chunks = []; for (let i = 0; i < table.length; i += R) { const c = table.subarray(i, i + R); chunks.push({ level: c[0], square: c[1], kind: c[2], at: [c[3], c[4], c[5]], step: c[6], first: c[7], points: c[8], from: c[9], count: c[10], lo: [c[11], c[12], c[13]], hi: [c[14], c[15], c[16]] }); }
  const vertices = new Uint16Array(4 * head.points), index = new Uint16Array(head.index + (head.index & 1)), n = head.points;
  ['x', 'y', 'z', 'colour'].forEach((k, w) => { const p = at(k); for (const c of chunks) { let v = 0; for (let i = c.first, e = c.first + c.points; i < e; i++) vertices[4 * i + w] = v = (v + (p[i] | p[n + i] << 8)) & 65535; } });
  const ix = at('index'); for (const c of chunks) { let top = -1; for (let i = c.from, e = c.from + c.count; i < e; i++) { const back = ix[i] | ix[head.index + i] << 8; index[i] = back === 0 ? ++top : top + 1 - back; } }
  const two = (k) => { const p = at(k), m = p.length / 2, o = new Uint16Array(m); for (let i = 0; i < m; i++) o[i] = p[i] | p[m + i] << 8; return o; }, tile = two('lowTile'), point = two('lowPoint'), by = two('lowBy'); for (let i = 1; i < tile.length; i++) if (tile[i] === tile[i - 1]) point[i] += point[i - 1];
  return { head, chunks, vertices, index, lines: new Float32Array(at('lines').slice().buffer), lower: { tile, point, by }, holes: new Uint16Array(at('holes').slice().buffer), ground: at('ground').slice() };
}
export function placeOf(s, c, i) { const v = c.first + s.index[c.from + i]; return [0, 1, 2].map((k) => c.at[k] + s.vertices[4 * v + k] * c.step); }

// THE LAND AS A CAR HITS IT IN THE GAME is every second point of the app's own land file, lower where a road lies on it (src/export/worldland.js): so the same points are drawn here and none is written twice
const EDGES = [(q) => q, (q) => TILE_N * V + q, (q) => q * V, (q) => q * V + TILE_N];
export function heightsOf(land, { lower, holes }) {
  const n = land.tiles.length, heights = new Uint16Array(n * POINTS + (n * POINTS & 1)), hole = new Set(holes), cm = (v) => Math.max(0, Math.round((v - H_LO) / H_STEP));
  land.tiles.forEach((t, k) => { const o = k * POINTS; for (let i = 0; i < VV; i++) heights[o + i] = cm(t.h[i]); });
  for (let i = 0; i < lower.tile.length; i++) { const o = lower.tile[i] * POINTS + lower.point[i]; heights[o] = Math.max(0, heights[o] - lower.by[i]); }
  // a skirt hangs from each edge, down to the lowest point near by, for a neighbour with fewer points runs straight past what lies between them (land.js meshOf)
  const tiles = land.tiles.map((t, k) => { const o = k * POINTS, by = Math.max(8, Math.ceil(80 / t.step)), drop = Math.round((1.5 + t.step * 1.6) / H_STEP); EDGES.forEach((e, s) => { for (let q = 0; q < V; q++) { let low = 65535; for (let j = Math.max(0, q - by); j <= Math.min(TILE_N, q + by); j++) { const h = heights[o + e(j)]; if (h < low) low = h; } heights[o + VV + s * V + q] = Math.max(0, low - drop); } });
    return { x0: t.x0, z0: t.z0, step: t.step, size: t.size, lo: t.lo - drop * H_STEP - 1, hi: t.hi, hole: hole.has(k) }; });
  return { heights, tiles };
}
