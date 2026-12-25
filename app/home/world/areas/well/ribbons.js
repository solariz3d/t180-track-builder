// app/home/world/areas/well/ribbons.js: THE SMALL DESERT'S ROADS, as one ribbon: every road the large one draws, along the very rows it is drawn by (outside/landdraw.js roadBed). Pure: numbers in, typed arrays out.
const EVERY = 2;         // of its rows: they stand 2 to 3 m apart, which is 2 or 3 cm here

// list: [{ rows: [{ x, z, y, tx, tz }], half, paved }], a road's rows and which way it runs in each, half its width, whether it is paved -> { mid, side, index }
//   mid    three numbers a point: the road's middle there; both of a row's points have the same. side: which way its edge lies (x, z, a unit long), half its width, 1 where it is paved
export function ribbons(list) { const mid = [], side = [], index = [];
  for (const { rows, half, paved } of list) { let was = -1; for (let i = 0; i < rows.length; i = i === rows.length - 1 ? rows.length : Math.min(rows.length - 1, i + EVERY)) { const { x, y, z, tx, tz } = rows[i], l = Math.hypot(tx, tz) || 1, n = mid.length / 3;
    for (const k of [-1, 1]) { mid.push(x, y, z); side.push(-k * tz / l, k * tx / l, half, paved ? 1 : 0); } if (was >= 0) index.push(was, was + 1, n, n, was + 1, n + 1); was = n; } }
  return { mid: Float32Array.from(mid), side: Float32Array.from(side), index: Uint32Array.from(index) }; }
