// app/home/world/outside/floor_line.js: THE KIT FOR A ROAD ON A CANYON'S FLOOR: corners and heights a hand has chosen, laid by roadline.js on a low bank over the sand, joined to the roads it
// meets, and at a canyon's closed end a round to turn in (plantgap_line.js, solarback_line.js, southgap_line.js). Pure.
//
//   floorRoads(PLANS, { layRoad, ROADS }) -> [road, ...]     rows for network.js. ROADS: the rows that stand before these; a plan may also end on one laid before it here
//     PLANS   [{ name, w, corners, heights, turn? }]   w as widths.js roadWide() takes it; corners and heights as layRoad takes them, but an end that stands on another road is [its name, x, z]: the place on that
//             road nearest to there, at its height (its first or last height is then that road's own, and what stands in heights is not read). A road that begins on another keeps the height of
//             that one's tar, at the edge it leaves by, until its own tar is clear of it: a plan's heights begin CLEAR metres after that. turn: the radius of the round at its last point
//   ranksOf(PLANS, own?), mouthsOf(PLANS)     their rows for roadside/ring/ranks.js and hub/roads_joins.js: a mouth where an end stands on another road
import { fallAt } from './roadline.js';
import { roadWide } from './widths.js';
const CLEAR = 22, BESIDE = 3.5;   // m along; and between the two tars, for the bank of the one is not to begin under the other's edge
const BANK = { kind: 'paved', shoulder: 0.7, gravel: 1.2, dark: true, grid: 5 }, ROUND = ', the round';
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), mix = (a, b, t) => a + (b - a) * t;
// the nearest place on a road, its height there (null where it takes the ground's), how far off its middle the point asked about lies, and how much higher or lower the tar is at that side, no further out than its edge
function on(road, at) { let best = 1e9, q = null; for (let i = 1; i < road.p.length; i++) { const [a, b] = [road.p[i - 1], road.p[i]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((at[0] - a[0]) * dx + (at[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))), c = [a[0] + dx * t, a[1] + dz * t], d = dist(c, at); if (d < best) { best = d; const v = Math.min(road.w / 2, d) * Math.sign(dx * (at[1] - a[1]) - dz * (at[0] - a[0])); q = { at: c, d, y: road.y ? mix(road.y[i - 1], road.y[i], t) : null, fall: road.lean ? fallAt(road.lean[i], v) : 0 }; } } return q; }

export function floorRoads(PLANS, { layRoad, ROADS }) {
  const all = [...ROADS], rows = [];
  for (const { name, w: rank = 8, corners, heights, turn } of PLANS) {
    const w = roadWide(rank), y = heights.map((h) => [...h]), last = corners.length - 1, line = corners.map((c, i) => { if (typeof c[0] !== 'string') return c; const host = all.find((r) => r.name === c[0]); if (!host) throw new Error(`floor roads: ${name} ends on ${c[0]}, which is not laid yet`);
      const q = on(host, [c[1], c[2]]); if (q.y !== null) y[i ? y.length - 1 : 0][1] = q.y; return q.at; });
    if (typeof corners[0][0] === 'string') { const host = all.find((r) => r.name === corners[0][0]);
      if (host.y) { const { p, s } = layRoad({ corners: line, heights: [[0, 0], ['end', 0]] }), k = p.findIndex((q) => on(host, q).d >= (host.w + w) / 2 + BESIDE), off = on(host, p[k]), first = on(host, p[Math.min(k, 2)]); y.splice(0, y.findIndex((h) => h[0] === 'end' || h[0] > s[k] + CLEAR), [0, y[0][1] + first.fall], [s[k], off.y + off.fall, Math.min(24, s[k])]); } }
    const row = { name, w, ...BANK, ...layRoad({ corners: line, heights: y }) }; rows.push(row); all.push(row);
    if (turn) { const [a, b] = [line[last - 1], line[last]], l = dist(a, b), c = [b[0] + (b[0] - a[0]) / l * turn, b[1] + (b[1] - a[1]) / l * turn], n = Math.ceil(2 * Math.PI * turn / 2.5);   // it begins at the road's last point, and stands beyond it
      rows.push({ name: name + ROUND, kind: 'dirt', w: 6, dark: true, closed: true, p: Array.from({ length: n + 1 }, (_, i) => { const t = (i % n) / n * 2 * Math.PI, [u, v] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return [c[0] - turn * (u * Math.cos(t) - v * Math.sin(t)), c[1] - turn * (v * Math.cos(t) + u * Math.sin(t))]; }) }); }
  }
  return rows;
}
export const ranksOf = (PLANS, own = {}) => Object.fromEntries(PLANS.flatMap(({ name, turn }) => [[name, own[name] || [[0, 1.6], [700, 2.3]]], ...(turn ? [[name + ROUND, 2.6]] : [])]));   // better kept near the road it comes off, sandier the further in
export const mouthsOf = (PLANS) => PLANS.filter(({ corners }) => typeof corners[0][0] === 'string').map(({ name, w = 8 }) => ({ road: name, r: w < 8 ? 9 : 12 }));
