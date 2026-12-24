// app/home/world/outside/northeast_line.js: THE FLAT ROADS OF THE NORTH-EAST, on the canyons' floors: one from the road north round the stands' level ground, up the long side
// canyon and into its southern arm, to the foot of the spur road; and one off it to the foot of the north rim. Low banks over the sand; no wall is cut and nothing is bridged. Pure.
//
//   roads({ layRoad, ROADS }) -> [road, ...]     for outside/network.js. ROADS: the rows that stand before these: the road north, and the two climbs
//   the north-east road     leaves the road north square, keeps between the stands' level ground and the rock south and east of it, and swings from side to side of the canyon
//   to the north rim        leaves that one square, over the open floor
// Each ends on its climb's first point, in its direction, at its height and at its grade, and names it (into), so no edge shows where the climb begins.
const VALLEY = { kind: 'paved', w: 8, shoulder: 0.7, gravel: 1.2, dark: true, grid: 5 };
const RISE = 8;   // m before a climb's first point: where the ground's grade gives way to the climb's

// from, at: the road it leaves, and about where; out: m straight out from it; in: m before the climb's first point, on the climb's own direction; R: the bend at each of those two
const PLANS = [
  { name: 'the north-east road', from: 'the road north', at: [-535, 2083], into: 'the spur road', out: 100, in: 65, R: [55, 150],
    corners: [[-775, 2577, 140], [-1180, 2458, 500], [-1560, 2372, 500], [-1985, 2243, 110], [-2070, 2600, 500], [-2190, 3060, 400], [-2290, 3372, 120], [-2515, 3403, 300], [-2745, 3347, 300], [-2950, 3388, 300], [-3140, 3385, 90], [-3180, 3195, 200], [-3215, 3075, 200]], heights: [[71, 6.4, 60], [141, 6, 60], [212, 6.1, 60], [282, 7, 60], [353, 7.3, 60], [423, 7.1, 60], [494, 7.2, 60], [564, 6.4, 60], [635, 5.2, 60], [705, 4.5, 60], [776, 4.5, 60], [846, 4, 60], [917, 4, 60], [987, 4.9, 60], [1058, 5.4, 60], [1128, 5, 60], [1199, 4.2, 60], [1269, 4.6, 60], [1340, 4.4, 60], [1410, 4.4, 60], [1481, 4.9, 60], [1552, 5.5, 60], [1622, 5.6, 60], [1693, 5.5, 60], [1763, 4.8, 60], [1834, 6.4, 60], [1904, 6.6, 60], [1975, 6.1, 60], [2045, 5.6, 60], [2116, 4.3, 60], [2186, 4, 60], [2257, 3.8, 60], [2327, 4.7, 60], [2398, 5.1, 60], [2468, 4.9, 60], [2539, 5.1, 60], [2609, 6.1, 60], [2680, 6.8, 60], [2750, 6.9, 60], [2821, 6.8, 60], [2891, 7.1, 60], [2962, 7.4, 60], [3033, 7.1, 60], [3103, 6.3, 60], [3174, 5.9, 60], [3244, 6, 60], [3315, 4.6, 60], [3385, 4.3, 60], [3456, 4.8, 60], [3526, 5.5, 60], [3597, 6.5, 60], [3667, 6.7, 60], [3738, 6.3, 60], [3808, 7.7, 60], [3879, 5.8, 60], [3949, 6.5, 60], [4020, 6.9, 60], [4090, 7.2, 60], [4161, 7.1, 60]] },
  { name: 'to the north rim', from: 'the north-east road', at: [-2235, 3193], into: 'the north rim', out: 75, in: 100, R: [120, 90], corners: [], heights: [[67, 7.7, 60], [135, 7.9, 60], [202, 6.6, 60], [269, 5.8, 60], [337, 4.7, 60], [404, 4.7, 60], [471, 5.4, 60], [539, 5.7, 60]] },
];

const nearest = (p, at) => p.reduce((b, q, i) => (Math.hypot(q[0] - at[0], q[1] - at[1]) < Math.hypot(p[b][0] - at[0], p[b][1] - at[1]) ? i : b), 0);
const way = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; };

export function roads({ layRoad, ROADS }) {
  const all = [...ROADS], of = (name) => all.find((r) => r.name === name);
  return PLANS.map(({ name, from, at, into, out, in: before, R, corners: mid, heights }) => {
    const host = of(from), climb = of(into), i = nearest(host.p, at), q = host.p[i], [a, b] = climb.p, [u, w, l] = way(a, b), grade = (climb.y[1] - climb.y[0]) / l, last = [a[0] - before * u, a[1] - before * w, R[1]];
    // square off the road it leaves, to the side it is bound for
    const [tx, tz] = way(host.p[i - 1], host.p[i + 1]), next = mid[0] || last, side = Math.sign(-tz * (next[0] - q[0]) + tx * (next[1] - q[1])), corners = [[...q], [q[0] - side * out * tz, q[1] + side * out * tx, R[0]], ...mid, last, [...a]];
    const long = layRoad({ corners, heights: [[0, 0], ['end', 0]] }).s.at(-1), road = { name, ...VALLEY, runsOn: true, into, ...layRoad({ corners, heights: [[0, host.y[i]], ...heights, [long - RISE, climb.y[0] - RISE * grade, 2 * RISE], ['end', climb.y[0]]] }) };
    all.push(road); return road; });
}
