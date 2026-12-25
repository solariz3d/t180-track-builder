'use strict';
// tools/land/highrock.cjs: THE ROCK OF A ROAD HIGH IN THE EAST OR THE WEST, for tools/hub-land.cjs. Five things, in this order: rock that still stands where the land has none
// (stands), rock that has come down and lies against the walls (heaps), rock that has gone, taken away down to a level (takes), ground laid between the legs of a road (lays), and then the road is cut in what
// stands there, by the kit for legs on a wall (tools/land/stack.cjs).
// Which of them a road has stands with its line (outside/spur_line.js and those beside it).
//
//   highrock(kit, { stands, heaps, takes, lays, over, face }) -> { wallRoad, onWall }   as stack.cjs gives them; kit is what hub-land.cjs hands that one
//     stands  [{ poly: [[x, z], ...], y, foot? }]   inside the outline nothing stands lower than y: a block, or a neck between two, that has kept its bed. Outside it the rock
//             falls as the land's own blocks do, by cliffs with a ledge between them, to rubble; foot: m under y where the rubble has run out (left out: 130). y may be a list, a
//             height for each corner: the top slopes between them. last: true, it stands after the takes, so no ledge in the wall of one runs through it. A block that has to
//             hold a car back wants that and foot: 1: no ledge and no rubble low on it, for either is a way round its end
//     heaps   [{ edge, slope, behind?, back?, soft?, within?, low?, grid? }]     as outside/high_line.js heapAt takes them; ground lower than `low` gets none: nothing comes to lie past a brink. grid: the coarsest grid its edge may be drawn on, asked for in hub-land.cjs; soft: true, it runs out on the ground without a step; within: an outline it stays in, for behind the next mesa it would come out of the plain again
//     takes   [{ poly: [[x, z], ...], y, wall?, beds? }]   inside the outline nothing stands higher than y (a list, as above); at the outline the rock beside it rises `wall` up to 1 (left out: 3.2), ragged.
//             beds: true, it rises as the land's own walls do, rubble at its foot, a cliff, a ledge, a cliff, and its outline goes in and out by some 30 m
//     lays    [{ poly, legs, ... }]   ground laid between the legs of the road, after the other two: tools/land/laid.cjs
//     over    [up to 1, m, up to 1]   how steep the rock may stand over a cut near the road, how far that reaches, and how steep past it
//     beds    true: a cut is broken through the rock's own beds, as stack.cjs says; over and face then say nothing
//     face    [m, m, m?, up to 1?]   how high a cut stands upright, and how much that varies; how much it jumps within a few metres, and how steep it is, as stack.cjs says
const LEANS = 55, STANDS = 7;   // m past a take's outline: how far the rock beside it leans back at `wall`; how many up to 1 it may stand past that, so what lies beyond is left
const KEEP = 3;   // m under a fall's own height that ground may stand and still be left alone, so the second asking changes nothing
const BEDS = [[430, 1], [378, 0.4], [318, 1], [262, 0.4], [204, 1.2], [122, 0.8]], LEDGE = 17, SHEER = 4.2, FOOT = 3;   // of a wall made here: m, where its beds end, the same heights as the land's own benches, with how broad each ledge is of LEDGE; how many up to 1 its cliffs stand, and the foot of a fall outside its outline
module.exports = function highrock(kit, { stands = [], heaps = [], takes = [], lays = [], over = [2.2, 30, 9], face = [7, 5], beds = false } = {}) {
  const { NET, noise } = kit, rock = require('./stack.cjs')({ ...kit, SITE: { up: [1, 0], face, over, beds } }), lay = require('./laid.cjs')(kit, lays);
  // m to the outline, less than 0 inside it
  const outOf = (poly, x, z) => { let d = 1e9, inside = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[j], [bx, bz] = poly[i], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside; } return inside ? -d : d; };
  const boxOf = (poly, m) => { const X = poly.map((p) => p[0]), Z = poly.map((p) => p[1]); return [Math.min(...X) - m, Math.max(...X) + m, Math.min(...Z) - m, Math.max(...Z) + m]; }, past = (b, x, z) => x < b[0] || x > b[1] || z < b[2] || z > b[3];
  // a level at a place: one height, or the mean of the corners' heights, each by how near its corner is
  const levelAt = ({ poly, y }, x, z) => { if (!Array.isArray(y)) return y; let s = 0, w = 0; poly.forEach((p, i) => { const k = 1 / (400 + (x - p[0]) ** 2 + (z - p[1]) ** 2); s += k * y[i]; w += k; }); return s / w; };
  // m under its top, d m outside a standing block: a cliff, a ledge that hardly falls, a cliff again, and the last quarter rubble at 36 degrees, no further than `foot` m under the top: lower ground than that is not its own
  // (a ledge comes and goes along the wall: here broad, there broken off)
  const ledge = (k, x, z) => LEDGE * BEDS[k][1] * Math.max(0, 1 + 2.1 * noise(x / 140 + 7.3 * k, z / 140 - 4.1 * k)), level = (k, x, z) => BEDS[k][0] + 7 * noise(x / 90 + 3 * k, z / 90);
  const falls = (d, top, foot, x, z) => { let left = Math.max(0, d), y = top; const end = top - 0.74 * foot; for (let k = 0; k < BEDS.length && left > 0; k++) { const l = level(k, x, z); if (l > top - 14) continue; if (l < end) break; const m = Math.min(left, (y - l) / SHEER); y -= SHEER * m; left -= m; const g = Math.min(left, ledge(k, x, z)); y -= 0.15 * g; left -= g; }
    const m = Math.min(left, Math.max(0, y - end) / SHEER); left -= m; const r = Math.min(left, 0.36 * foot + Math.min(12, foot)); return y - SHEER * m - 0.72 * r - SHEER * (left - r); };
  // and up from a taken floor, the same rock seen from below
  const rises = (d, from, x, z) => { let left = d, y = from; const m = Math.min(left, 14); y += 0.75 * m; left -= m; for (let k = BEDS.length - 1; k >= 0 && left > 0; k--) { const l = level(k, x, z); if (l < y + 12) continue; const c = Math.min(left, (l - y) / SHEER); y += SHEER * c; left -= c; const g = Math.min(left, 0.8 * ledge(k, x, z)); y += 0.15 * g; left -= g; } return y + SHEER * left; };
  const wander = (x, z) => 24 * noise(x / 105 + 2, z / 105) + 13 * noise(x / 44, z / 44 + 6) + 6 * noise(x / 17 + 5, z / 17) + 10 * Math.max(0, noise(x / 27 + 8, z / 27));
  // how far out a standing block can still be the higher: its cliffs, its ledges, and rubble to the lowest ground
  const blocks = stands.map((s) => { const f = s.foot || 130; return boxOf(s.poly, 60 + 0.45 * f + Math.max(0, Math.max(...[].concat(s.y)) - 0.74 * f) / 0.72); }), boxes = takes.map((t) => boxOf(t.poly, 130));
  // how far a fall can reach from its edge, so the rest of the map is not asked
  const reach = heaps.map(({ edge, slope, behind = 30, within }) => (within ? boxOf(within, Math.max(...edge.map((p) => p[2] + 60)) / FOOT) : boxOf(edge, Math.max(behind, ...edge.map((p) => (p[2] + 60) / slope)))));
  // where made rock runs out on the ground: it comes down to KEEP over it, so no step is left there and the second asking still changes nothing
  const ends = (t, h) => { const u = Math.min(1, (t - KEEP - h) / (2.5 * KEEP)); return t - KEEP * (1 - u * u * (3 - 2 * u)); };
  const made = (x, z, h) => {
    const stand = (s, i) => { if (past(blocks[i], x, z)) return; const d = outOf(s.poly, x, z) + 12 * noise(x / 46, z / 46) + 6 * noise(x / 17 + 5, z / 17) + 9 * Math.max(0, noise(x / 24 + 8, z / 24)), t = falls(d, levelAt(s, x, z) + 3 * noise(x / 70, z / 70), s.foot || 130, x, z); if (h < t - KEEP) h = ends(t, h); };
    stands.forEach((s, i) => { if (!s.last) stand(s, i); });
    for (let i = 0; i < heaps.length; i++) { if (past(reach[i], x, z) || h < heaps[i].low) continue; const t = NET.heapAt(heaps[i], x, z) - (heaps[i].within ? FOOT * Math.max(0, outOf(heaps[i].within, x, z)) : 0); if (h < t - KEEP) h = (heaps[i].soft ? ends(t, h) : t) + 1.5 * noise(x / 11, z / 11 + 7) + 0.8 * noise(x / 4.5 + 3, z / 4.5) + 6 * Math.max(0, noise(x / 23 + 4, z / 23) - 0.5); }
    takes.forEach((k, i) => { if (past(boxes[i], x, z)) return; const { poly, wall = 3.2, beds } = k, d = outOf(poly, x, z) + (beds ? wander(x, z) : 9 * noise(x / 38, z / 38) + 4 * noise(x / 13 + 5, z / 13)), floor = levelAt(k, x, z) + 3 * noise(x / 60, z / 60), t = beds ? rises(Math.max(0, d), floor, x, z) : floor + wall * Math.max(0, Math.min(d, LEANS)) + STANDS * Math.max(0, d - LEANS); if (h > t) h = t; });
    stands.forEach((s, i) => { if (s.last) stand(s, i); });
    return lay(x, z, h); };
  return { beds, wallRoad: rock.wallRoad, onWall: (lim, x, z, h) => rock.onWall(lim, x, z, made(x, z, h)), made };
};
