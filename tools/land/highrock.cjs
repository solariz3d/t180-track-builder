'use strict';
// tools/land/highrock.cjs: THE ROCK OF A ROAD HIGH IN THE NORTH-EAST, for tools/hub-land.cjs. Three things, in this order: rock that has come down lies against the walls
// (heaps), rock that has gone is taken away down to a level (takes), and then the road is cut in what stands there, by the kit for legs on a wall (tools/land/stack.cjs).
// Which heaps and which takes a road has stands with its line (outside/spur_line.js and the two beside it).
//
//   highrock(kit, { heaps, takes, lays, over, face }) -> { wallRoad, onWall }   as stack.cjs gives them; kit is what hub-land.cjs hands that one
//     heaps   [{ edge, slope, behind?, back?, low?, grid? }]     as outside/high_line.js heapAt takes them; ground lower than `low` gets none: nothing comes to lie past a brink. grid: the coarsest grid its edge may be drawn on, asked for in hub-land.cjs
//     takes   [{ poly: [[x, z], ...], y, wall? }]   inside the outline nothing stands higher than y; at the outline the rock beside it rises `wall` up to 1 (left out: 3.2), ragged
//     lays    [{ poly, legs, ... }]   ground laid between the legs of the road, after the other two: tools/land/laid.cjs
//     over    [up to 1, m, up to 1]   how steep the rock may stand over a cut near the road, how far that reaches, and how steep past it
//     face    [m, m, m?, up to 1?]   how high a cut stands upright, and how much that varies; how much it jumps within a few metres, and how steep it is, as stack.cjs says
const LEANS = 55, STANDS = 7;   // m past a take's outline: how far the rock beside it leans back at `wall`; how many up to 1 it may stand past that, so what lies beyond is left
const KEEP = 3;   // m under a fall's own height that ground may stand and still be left alone, so the second asking changes nothing
module.exports = function highrock(kit, { heaps = [], takes = [], lays = [], over = [2.2, 30, 9], face = [7, 5] } = {}) {
  const { NET, noise } = kit, rock = require('./stack.cjs')({ ...kit, SITE: { up: [1, 0], face, over } }), lay = require('./laid.cjs')(kit, lays);
  // m to the outline, less than 0 inside it
  const outOf = (poly, x, z) => { let d = 1e9, inside = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[j], [bx, bz] = poly[i], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside; } return inside ? -d : d; };
  const boxes = takes.map((t) => { const X = t.poly.map((p) => p[0]), Z = t.poly.map((p) => p[1]); return [Math.min(...X) - 130, Math.max(...X) + 130, Math.min(...Z) - 130, Math.max(...Z) + 130]; });
  // how far a fall can reach from its edge, so the rest of the map is not asked
  const reach = heaps.map(({ edge, slope, behind = 30 }) => { const X = edge.map((p) => p[0]), Z = edge.map((p) => p[1]), r = Math.max(behind, ...edge.map((p) => (p[2] + 60) / slope)); return [Math.min(...X) - r, Math.max(...X) + r, Math.min(...Z) - r, Math.max(...Z) + r]; });
  const made = (x, z, h) => {
    for (let i = 0; i < heaps.length; i++) { const b = reach[i]; if (x < b[0] || x > b[1] || z < b[2] || z > b[3] || h < heaps[i].low) continue; const t = NET.heapAt(heaps[i], x, z); if (h < t - KEEP) h = t + 1.5 * noise(x / 11, z / 11 + 7) + 0.8 * noise(x / 4.5 + 3, z / 4.5) + 6 * Math.max(0, noise(x / 23 + 4, z / 23) - 0.5); }
    takes.forEach(({ poly, y, wall = 3.2 }, i) => { const b = boxes[i]; if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) return; const d = outOf(poly, x, z) + 9 * noise(x / 38, z / 38) + 4 * noise(x / 13 + 5, z / 13), t = y + 3 * noise(x / 60, z / 60) + wall * Math.max(0, Math.min(d, LEANS)) + STANDS * Math.max(0, d - LEANS); if (h > t) h = t; });
    return lay(x, z, h); };
  return { wallRoad: rock.wallRoad, onWall: (lim, x, z, h) => rock.onWall(lim, x, z, made(x, z, h)), made };
};
