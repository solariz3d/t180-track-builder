// app/home/world/areas/well/ribbons.js: THE SMALL DESERT'S ROADS, as one ribbon: every road the large one draws, at its own place and height, read off what is drawn there (outside/landdraw.js drawRoads:
// rows of COLS points across). Pure: typed arrays in, typed arrays out.
export const COLS = 7;   // points across a road, the middle one its middle
const EVERY = 2;         // of its rows: they stand 2 to 3 m apart, which is 2 or 3 cm here

// list: [{ position, road, at: [x, y, z], paved }], a mesh's points, its aRoad (metres across, along, half its width), where it stands and what it is -> { mid, side, index }. Lengths of one road may share their
// points (joinRoads): those are taken once
//   mid    three numbers a point: the road's middle there; both of a row's points have the same. side: which way its edge lies (x, z, a unit long), half its width, 1 where it is paved
export function ribbons(list) { const mid = [], side = [], index = [], had = new Set();
  for (const { position: p, road: r, at, paved } of list) { if (had.has(p)) continue; had.add(p); const rows = p.length / 3 / COLS; if (!Number.isInteger(rows) || rows < 2) continue; let was = -1;
    for (let i = 0; i < rows; i = i === rows - 1 ? rows : Math.min(rows - 1, i + EVERY)) { const a = i * COLS, b = a + COLS - 1, m = a + (COLS - 1) / 2, dx = p[3 * b] - p[3 * a], dz = p[3 * b + 2] - p[3 * a + 2], l = Math.hypot(dx, dz); if (!(l > 0.5) || !(r[4 * a] < 0 && r[4 * b] > 0)) { was = -1; continue; }
      const n = mid.length / 3; for (const k of [-1, 1]) { mid.push(p[3 * m] + at[0], p[3 * m + 1] + at[1], p[3 * m + 2] + at[2]); side.push(k * dx / l, k * dz / l, r[4 * m + 2], paved ? 1 : 0); }
      if (was >= 0) index.push(was, was + 1, n, n, was + 1, n + 1); was = n; } }
  return { mid: Float32Array.from(mid), side: Float32Array.from(side), index: Uint32Array.from(index) }; }
