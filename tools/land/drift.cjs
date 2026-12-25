'use strict';
// tools/land/drift.cjs: THE GROUND OF THE DRIFT TRACK, cut and banked to the surface its tar lies on (app/home/world/outside/drift_line.js): change a line there, bake, and the ground follows. hub-land.cjs asks at the end.
//   late(x, z, h)   the ground there, h what it was: a bed under the tar and a little past it, hills of earth under what runs high, cuts through what stands in the way; level under the spire and the paddock
//   yard(x, z, h)   the same again at the paddock and its lanes, for after the earthwork of the road beside them and the rock of the east climb, which both lay the old ground back there; it stays off both roads' beds
//   EDGES           points across every way, which want a finer grid only where a coarse one would come through the tar or fall away under its edge
// An earth bank stays under 0.4 across, or it is painted as rock (outside/landskin.js). Where a cut is deeper than SOIL it goes on as rock, steep. Along the hall the rock stands straight up behind the road, and before it
// the bowl's floor runs up to the road: the hall itself, its roof and its arches, is built.
const D = require('../../app/home/world/outside/drift_line.js'), { ROADS } = require('../../app/home/world/outside/network.js');
const SINK = 0.25, BED = 2.6, EARTH = 0.36, SOIL = 5, ROCK = 1.5, FAR = [40, 56], FLOOR = 5, BEHIND = 4.5;   // m under the tar; level so far past its edge; an earth slope; how deep a cut is earth; a rock slope; from where to where the old land takes over; the bowl's floor; the rock starts so far behind the hall's back wall (areas/drift_hall/ is that wall), or the grid's slope up to it would stand in the room
const X = D.WAYS.flatMap((W) => W.p.map((p) => p[0])), Z = D.WAYS.flatMap((W) => W.p.map((p) => p[1])), BOX = [Math.min(...X) - 100, Math.max(...X) + 100, Math.min(...Z) - 100, Math.max(...Z) + 100], { HALL, LEVEL } = D;

module.exports = ({ noise, ss, mix }) => {
  const ang = (x, z) => Math.atan2(HALL.z - z, HALL.x - x) * 180 / Math.PI, LAP = D.WAYS[0];
  const outside = (q, x, z) => (q.r ? Math.hypot(x - q.x, z - q.z) - q.r : Math.hypot(Math.max(0, Math.abs(x - q.x) - q.w / 2), Math.max(0, Math.abs(z - q.z) - q.d / 2)));
  // held between a slope that falls away from the bed and one that rises from it
  const held = (h, y, e, x, z) => { const o = Math.max(0, e - BED), r = 1 + 0.22 * noise(x / 38 + 5, z / 38), low = y - EARTH * 0.94 * r * bend(o), soil = SOIL / EARTH, high = y + EARTH * r * bend(Math.min(o, soil)) + ROCK * Math.max(0, o - soil) * (1 + 0.5 * noise(x / 17, z / 17 + 3)) + 6 * Math.max(0, o - 30); return mix(Math.min(high, Math.max(low, h)), h, ss(...FAR, e)); }, bend = (o) => (o < 3 ? o * o / 6 : o - 1.5);
  function late(x, z, h, ways) {
    if (x < BOX[0] || x > BOX[1] || z < BOX[2] || z > BOX[3]) return h;
    const r = Math.hypot(x - HALL.x, z - HALL.z), a = ang(x, z), q = r > 40 && r < HALL.r + 72 && a > HALL.from - 6 && a < HALL.to + 6 ? D.nearest(LAP, x, z) : null, inHall = q && LAP.s[q.i] > 600 && LAP.s[q.i] < 1080, base = inHall ? D.topOf(LAP, x - (x - HALL.x) * (1 - HALL.r / r), z - (z - HALL.z) * (1 - HALL.r / r)) : 0;
    // before the hall no rock is left standing: the floor of the bowl runs up to it
    if (inHall && r < HALL.r) h = Math.min(h, mix(h, FLOOR + (base - FLOOR) * ss(HALL.r - 90, HALL.r - HALL.in - 4, r), ss(-6, 0, Math.min(a - HALL.from, HALL.to - a))));
    const g = D.groundAt(x, z, ways); let y = h;
    if (g) { const wall = inHall && r > HALL.r + HALL.out + BEHIND && a > HALL.from - 1.5 && a < HALL.to + 1.5; y = wall ? h : held(h, g.y - SINK, g.e, x, z); }
    for (const q of Object.values(LEVEL)) { const o = outside(q, x, z); if (o > 60) continue; const k = g ? ss(0.5, 6, g.e) : 1, flat = q.y - 0.05, o2 = Math.max(0, o - 1), want = Math.min(flat + (q.w ? 1.9 : EARTH) * o2 * (1 + 0.3 * noise(x / 9, z / 9)), Math.max(flat - EARTH * o2, y)); y = mix(y, want, k); }
    return y;
  }
  const YARD = [-3500, -3400, 1632, 1770], KEEP = [['to the east climb', 7, 12], ['the east climb', 16, 30]].flatMap(([name, a, b]) => ROADS.find((R) => R.name === name).p.filter(([x, z]) => x > YARD[0] - 40 && x < YARD[1] + 40 && z > YARD[2] - 40 && z < YARD[3] + 40).map((p) => [p, a, b]));
  function yard(x, z, h) { if (x < YARD[0] || x > YARD[1] || z < YARD[2] || z > YARD[3]) return h; let k = ss(YARD[2], YARD[2] + 8, z) * ss(YARD[0], YARD[0] + 5, x); for (const [p, a, b] of KEEP) k = Math.min(k, ss(a, b, Math.hypot(x - p[0], z - p[1]))); return k > 0 ? mix(h, late(x, z, h), k) : h; }
  const EDGES = D.WAYS.flatMap((W) => W.p.flatMap(([x, z], i) => { if (i % 2 || i + 1 >= W.p.length) return []; const [a, b] = W.p[i + 1], l = Math.hypot(a - x, b - z), n = [-(b - z) / l, (a - x) / l], h = W.half[i]; return [-h - 1.5, -h, -h / 2, 0, h / 2, h, h + 1.5].map((v) => [x + n[0] * v, z + n[1] * v]); }));
  return { late, yard, EDGES };
};
