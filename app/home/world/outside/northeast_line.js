// app/home/world/outside/northeast_line.js: THE FLAT ROADS OF THE NORTH-EAST, on the canyons' floors. One from the road north over the open floor in long bends, up the long side
// canyon and into its southern arm, to the foot of the spur road; one off it up the high canyon to the north; and a short one off that to the foot of the north rim.
// Low banks over the sand; no wall is cut and nothing is bridged. Pure.
//
//   roads({ layRoad, ROADS }) -> [road, ...]     for outside/network.js. ROADS: the rows that stand before these: the road north, and the two climbs
//   the north-east road     leaves the road north square, crosses the open floor north-east in long bends, and swings from side to side of the canyon
//   the high canyon         leaves that one square where the floor opens north, and keeps to the sand under the east wall, to a round before the rock
//   to the north rim        leaves the high canyon square, and turns up along the wall's foot
// One that ends on a climb (into) ends on that climb's first point, in its direction, at its height and at its grade, and names it, so no edge shows where the climb begins.
// One that ends on the floor (to) ends on a round of tar to turn on.
const VALLEY = { kind: 'paved', w: 8, shoulder: 0.7, gravel: 1.2, dark: true, grid: 5 };
const RISE = 8;   // m before a climb's first point: where the ground's grade gives way to the climb's
const ROUND = 20;   // m: the radius of a round at a road's end, to the middle of its tar

// from, at: the road it leaves, and about where; out: m straight out from it; R: the bend after that, and into a climb the bend before it
// into, in: the climb it ends on, and m before that one's first point, on the climb's own direction. to: [x, z, height], where it ends on the floor, and the round begins
const PLANS = [
  { name: 'the north-east road', from: 'the road north', at: [-535, 2083], into: 'the spur road', out: 100, in: 65, R: [55, 150],
    corners: [[-778, 2615, 160], [-1376, 2752, 500], [-1934, 3087, 600], [-2306, 3458, 180], [-2560, 3408, 350], [-2850, 3401, 500], [-3140, 3385, 90], [-3180, 3195, 200], [-3215, 3075, 200]],
    heights: [[70, 6.3, 60], [140, 6.1, 60], [210, 6.2, 60], [280, 6.9, 60], [350, 7.2, 60], [420, 7.1, 60], [490, 7.4, 60], [560, 6.4, 60], [630, 3.7, 60], [700, 3.2, 60], [1820, 3.2, 60], [1890, 5.3, 60], [1960, 7.2, 60], [2030, 7.4, 60], [2100, 7.6, 60], [2170, 6.8, 60], [2240, 5.6, 60], [2310, 5.8, 60], [2380, 6.4, 60], [2450, 6.3, 60], [2520, 6.2, 60], [2590, 6.1, 60], [2660, 5.4, 60], [2730, 5.5, 60], [2800, 5.2, 60], [2870, 5.7, 60], [2940, 4.9, 60], [3010, 5.1, 60], [3080, 6.4, 60], [3150, 6.7, 60], [3220, 6.7, 60], [3290, 7.4, 60], [3360, 6.1, 60], [3430, 6.5, 60], [3500, 6.9, 60], [3570, 7.2, 60], [3640, 7.1, 60], [3710, 6.3, 60]] },
  { name: 'the high canyon', from: 'the north-east road', at: [-1934, 3087], to: [-2100, 5236, 6.2], out: 70, R: [150],
    corners: [[-1785, 3570, 400], [-1874, 4001, 400], [-2165, 4445, 500], [-2258, 4675, 400], [-2392, 4988, 200], [-2194, 5191, 240]],
    heights: [[70, 6.3, 60], [140, 5.6, 60], [210, 6.1, 60], [280, 5.3, 60], [350, 5, 60], [420, 5, 60], [490, 4.9, 60], [560, 3.5, 60], [630, 3.1, 60], [700, 3.1, 60], [770, 4.3, 60], [840, 5, 60], [910, 5.3, 60], [980, 5.4, 60], [1050, 5.6, 60], [1120, 6.6, 60], [1190, 6.8, 60], [1260, 6.9, 60], [1330, 8.2, 60], [1400, 9.2, 60], [1470, 9, 60], [1540, 8.1, 60], [1610, 7, 60], [1680, 6.7, 60], [1750, 6.5, 60], [1820, 6.4, 60], [1890, 5.6, 60], [1960, 5, 60], [2030, 4.1, 60], [2100, 4.2, 60], [2170, 5.3, 60], [2240, 5.8, 60], [2310, 6.3, 60], [2380, 5.9, 60]] },
  { name: 'to the north rim', from: 'the high canyon', at: [-1800, 3530], into: 'the north rim', out: 45, in: 60, R: [25, 50], corners: [], heights: [[70, 5.3, 60]] },
];

const nearest = (p, at) => p.reduce((b, q, i) => (Math.hypot(q[0] - at[0], q[1] - at[1]) < Math.hypot(p[b][0] - at[0], p[b][1] - at[1]) ? i : b), 0);
const way = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; };
// the round a road ends on: its last point lies on the middle of the round's tar, level with it
function roundAt(name, { p, y }) {
  const e = p[p.length - 1], [u, w] = way(p[p.length - 4], e), c = [e[0] + u * ROUND, e[1] + w * ROUND], n = Math.ceil(2 * Math.PI * ROUND / 4), from = Math.atan2(e[1] - c[1], e[0] - c[0]);
  const ring = Array.from({ length: n + 1 }, (_, i) => { const a = from + (i % n) / n * 2 * Math.PI; return [c[0] + ROUND * Math.cos(a), c[1] + ROUND * Math.sin(a)]; });
  return { name: `${name}, its round`, ...VALLEY, closed: true, p: ring, y: ring.map(() => y[y.length - 1]) };
}

export function roads({ layRoad, ROADS }) {
  const all = [...ROADS], of = (name) => all.find((r) => r.name === name), made = [];
  for (const { name, from, at, into, to, out, in: before, R, corners: mid, heights } of PLANS) {
    const host = of(from), climb = into && of(into), i = nearest(host.p, at), q = host.p[i];
    // where it ends: on a climb's first point, straight on to it from `before` metres off; or at a place on the floor
    const [a, b] = climb ? climb.p : [to, to], [u, w, l] = climb ? way(a, b) : [0, 0, 1], last = climb ? [[a[0] - before * u, a[1] - before * w, R[1]], [a[0], a[1]]] : [[to[0], to[1]]];
    // square off the road it leaves, to the side it is bound for
    const [tx, tz] = way(host.p[i - 1], host.p[i + 1]), next = mid[0] || last[0], side = Math.sign(-tz * (next[0] - q[0]) + tx * (next[1] - q[1])), corners = [[...q], [q[0] - side * out * tz, q[1] + side * out * tx, R[0]], ...mid, ...last];
    const long = layRoad({ corners, heights: [[0, 0], ['end', 0]] }).s.at(-1), grade = climb ? (climb.y[1] - climb.y[0]) / l : 0;
    const tail = climb ? [[long - RISE, climb.y[0] - RISE * grade, 2 * RISE], ['end', climb.y[0]]] : [['end', to[2]]];
    const road = { name, ...VALLEY, ...(climb ? { runsOn: true, into } : {}), ...layRoad({ corners, heights: [[0, host.y[i]], ...heights, ...tail] }) };
    all.push(road); made.push(road);
    if (!climb) { const round = roundAt(name, road); all.push(round); made.push(round); }
  }
  return made;
}
