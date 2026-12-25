// app/home/world/outside/onroads.js: IS THIS SPOT ON A ROAD, asked for every plant and stone, with no DOM and no three.
//
//   const on = byRoads(roads)   roads: [{ p: [[x, z], ...], w }], a row of points along each, w its width
//   on(x, z, beside)            does any point of any road lie nearer than half that road's width and `beside` metres
//
// The points are laid out in squares once, and a question looks only at the squares within reach: with every road walked for every plant the answer took
// longer with each road laid, up to six seconds of the opening.
const SIDE = 40 /* m */;
export function byRoads(roads) {
  const squares = new Map(); let half = 0;
  for (const r of roads) { half = Math.max(half, r.w / 2); for (const [x, z] of r.p) { const k = `${Math.floor(x / SIDE)},${Math.floor(z / SIDE)}`; let s = squares.get(k); if (!s) squares.set(k, s = []); s.push(x, z, r.w / 2); } }
  return (x, z, beside) => { const far = half + beside, i1 = Math.floor((x + far) / SIDE), j1 = Math.floor((z + far) / SIDE);
    for (let i = Math.floor((x - far) / SIDE); i <= i1; i++) for (let j = Math.floor((z - far) / SIDE); j <= j1; j++) { const s = squares.get(`${i},${j}`); if (!s) continue; for (let n = 0; n < s.length; n += 3) if (Math.hypot(s[n] - x, s[n + 1] - z) < s[n + 2] + beside) return true; }
    return false; };
}
