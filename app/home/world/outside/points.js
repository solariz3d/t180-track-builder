// app/home/world/outside/points.js: THE FEW POINTS A SHAPE IS KNOWN BY (seen.js wordOf), kept with it (userData.points) where its numbers are let go of (letgo.js) or not read yet (roadside/index.js). Pure.
export const POINTS = 16;   // of a shape's own points, one looked at in so many
//   pointsOf(position) -> Float64Array, three numbers each; null for a shape without a point, or without its numbers
export function pointsOf(p) {
  if (!p || !p.count || !(p.isInterleavedBufferAttribute ? p.data.array : p.array).length) return null; const out = new Float64Array(3 * POINTS);
  for (let i = 0; i < POINTS; i++) { const n = Math.floor(i * (p.count - 1) / (POINTS - 1)); for (let k = 0; k < 3; k++) out[3 * i + k] = p.getComponent(n, k); }
  return out;
}
