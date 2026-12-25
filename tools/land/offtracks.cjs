'use strict';
// tools/land/offtracks.cjs: ROCK MADE FOR A ROAD STAYS OFF THE TRACKS. A road high on a wall has rock put under it wherever the land stands too low, out to 200 m; the drift track lies at the foot
// of two such walls and was buried by it. hub-land.cjs asks for every point such rock would lift.
//
//   offTracks({ ss, noise, drift, circuit }) -> lift(x, z, h, bed, ground)   how many metres made rock may stand over the land here, which is h high; Infinity where no track is near.
//     bed              { q, y }: metres to the edge of the bed of the road it is made for, and how high that lies; null where that road is far
//     drift, circuit   [[x, z, half the tar's width], ...], points a few metres apart
//     ground()         the land's height there before any rock was made, with the drift track's own ground dug in it. Asked only where it counts
//
// By the drift track: on the bowl's floor, and on the foot of its wall up to FOOT, none. Over that the old cliff goes on up, RISE m for each metre it stood higher, so the new wall grows out of the old one, as steep
// as it was or steeper, and keeps its cracks. And only under the road itself: from its bed's edge the made rock falls SHEER up to 1, so the old wall and its ledges stand below it as they did. Within BY m of the tar nothing, however high the rock there: that is the hall's wall and the cuts. From AWAY m on, the rock comes down as it likes.
// By the race circuit: as beside any road (offBeds in hub-land.cjs), a gentle bank from the tar's edge.
const FOOT = 110, RISE = 3, BY = [25, 60], AWAY = 200, OUT = 4, SHEER = 6, CELL = 10, REACH = 320, BANK = 150;

module.exports = function offTracks({ ss, noise, drift, circuit }) {
  // metres to the nearest tar's edge, on a grid: rough by a metre or two, which is enough here
  const field = (pts, reach) => {
    if (!pts.length) throw new Error('offtracks: a track without points');
    const x0 = Math.min(...pts.map((p) => p[0])) - reach, z0 = Math.min(...pts.map((p) => p[1])) - reach, nx = Math.ceil((Math.max(...pts.map((p) => p[0])) + reach - x0) / CELL) + 1, nz = Math.ceil((Math.max(...pts.map((p) => p[1])) + reach - z0) / CELL) + 1;
    const far = new Float32Array(nx * nz).fill(reach), n = Math.ceil(reach / CELL);
    for (const [x, z, half] of pts) { const a = Math.round((x - x0) / CELL), b = Math.round((z - z0) / CELL); for (let j = Math.max(0, b - n); j <= Math.min(nz - 1, b + n); j++) for (let i = Math.max(0, a - n); i <= Math.min(nx - 1, a + n); i++) { const d = Math.hypot(x0 + i * CELL - x, z0 + j * CELL - z) - half; if (d < far[j * nx + i]) far[j * nx + i] = d; } }
    return (x, z) => { const u = (x - x0) / CELL, v = (z - z0) / CELL, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= nx - 1 || j >= nz - 1) return reach; const f = u - i, g = v - j, k = j * nx + i; return (far[k] * (1 - f) + far[k + 1] * f) * (1 - g) + (far[k + nx] * (1 - f) + far[k + nx + 1] * f) * g; };
  };
  const toDrift = field(drift, REACH), toCircuit = field(circuit, BANK);
  return (x, z, h, bed, ground) => {
    let most = Infinity; const c = toCircuit(x, z); if (c < BANK) { const e = Math.max(0, c - 3); most = 0.18 * e + 0.02 * e * e; }
    const d = toDrift(x, z); if (d < REACH) { const under = bed ? Math.max(0, bed.y - h - SHEER * (1 + 0.5 * noise(x / 24, z / 24)) * Math.max(0, bed.q - 1)) : 0; most = Math.min(most, Math.min(under, RISE * Math.max(0, ground() - FOOT) * ss(...BY, d)) + OUT * Math.max(0, d - AWAY)); }
    return most; };
};
