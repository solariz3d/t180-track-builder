// app/home/world/outside/high_line.js: THE KIT FOR A ROAD HIGH IN THE ROCK, and where the roads of the eastern heights meet. A road gives the places it goes through, its heights and
// what the rock does beside it (spur_line.js, north_line.js, northfoot_line.js, corner_line.js, eastedge_line.js); this lays it, and tools/land/highrock.cjs makes the rock to it. Pure, no imports.
//
//   highLine({ via, hold?, wide?, fan?, easy?, joins? }, { curve, even, runs }) -> { p, y, bend, s, fan, top, hold, turn }     a number for each point, as stackLine gives them (stack_line.js)
//     via      [[x, z], [x, z, y], ...]: the places the road goes through, in order, and its height at those where a hand has chosen one (the first and the last at least).
//              Between two heights it climbs evenly, but in a tight bend only `easy` as much (left out: EASY; 1 for a road that gives a height at every place)
//     hold, wide, fan    [[k, v], ...], k the number of a place in via, straight between two, or one number for the road. hold: 1 the rock under the road is held upright, 0 it
//              lies as a spill (left out: 1); wide: 1 a hairpin's extra bed, more a place to stop (a bend under 40 m of radius has 1 by itself); fan: 1 where it comes over open ground
//     joins    [{ road, end, bed? }]: where it meets another of these roads, end 0 its first point or 1 its last: over its last `bed` metres (left out: BED) it lies at that road's own height, for the ground there is
//              that road's bed, and what it is off by there it takes up over JOIN
//   part(line, from, to, runs, way?, over?)   a stretch of what highLine gave, between two places on it. way: [x, z], how the road at its end runs there, one long: its last `over` metres (left out: 100) bend round to that
//   uTurn(from, to, way?)   the points of a half circle from one place to another, without those two: a hairpin. way: 1 it bulges to the right of from -> to, else -1
//   heapAt(heap, x, z)   how high a FALL OF ROCK stands at a place, before its roughness; far below any ground where there is none
//     heap { edge, slope, behind?, back? }   edge: [[x, z, top], ...] its upper edge, lying against the face; the fall lies on the side to the right of the way the list runs (-tz, tx).
//                        slope: m down for each metre away. behind: m its level top runs back from the edge into the rock (left out: 30); back: how steep it goes down again past that, for one that lies in the open like a spur (left out: nothing of it lies there)
//   MEETS                { name: [x, z, y] }: where two of these roads meet, one place and one height for both. CORNER_WAY: how the east rim runs at the corner, for the two that go on in it
export const MEETS = {
  corner: [-3514, 2395, 431],     // on top: the north rim and the way up from the east climb come together, and the east rim goes on
  spurTop: [-3712, 2664, 216.2],    // the spur road comes on to the way up to the corner
  farmArm: [-4884, -1669, 188],   // the shelf road, from the canyon behind the solar farm, comes on to the east rim, on the low bench
  downTop: [-4825.5, -2907.7, 427.5],   // the east rim's end, a little past that crossing: the way down begins here, in the same line
  riverTop: [-4790, -2880, 427.3],  // the east rim ends, the way down goes on from it, and the road over the river comes in from the side
  mesa: [-3030, 3824, 400],       // the north descent leaves the north rim
  spurFoot: [-3353, 2865, 5.5],   // the side canyon's floor, where the way in ends and the spur road begins
};
export const CORNER_WAY = [0.19, -0.982];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const along = (t, s) => { if (!Array.isArray(t)) return t; if (s <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (s < t[i][0]) return t[i - 1][1] + (t[i][1] - t[i - 1][1]) * (s - t[i - 1][0]) / (t[i][0] - t[i - 1][0]); return t[t.length - 1][1]; };

const EASY = 0.55, BED = 15, JOIN = 300;   // JOIN: m

export function uTurn([ax, az], [bx, bz], way = 1) { const c = [(ax + bx) / 2, (az + bz) / 2], u = [ax - c[0], az - c[1]], w = [u[1] * way, -u[0] * way], out = []; for (let i = 1; i < 6; i++) { const t = Math.PI * i / 6; out.push([c[0] + u[0] * Math.cos(t) + w[0] * Math.sin(t), c[1] + u[1] * Math.cos(t) + w[1] * Math.sin(t)]); } return out; }

// a road's height at the place on it nearest to a point
function beside(road, [x, z]) { let best = 1e9, y = 0; for (let i = 1; i < road.p.length; i++) { const [ax, az] = road.p[i - 1], [bx, bz] = road.p[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best) { best = d; y = road.y[i - 1] + (road.y[i] - road.y[i - 1]) * t; } } return y; }

// a stretch of a laid line, from one place on it to another, each now its exact end; for a road laid some way past its ends, so that it runs into the next one in one curve
export function part(line, from, to, runs, way, over = 100) {
  const near = (q, a) => { let b = a; for (let i = a; i < line.p.length; i++) if (Math.hypot(line.p[i][0] - q[0], line.p[i][1] - q[1]) < Math.hypot(line.p[b][0] - q[0], line.p[b][1] - q[1])) b = i; return b; }, a = near(from, 0), b = near(to, a), cut = Object.fromEntries(Object.entries(line).map(([k, v]) => [k, v.slice(a, b + 1)]));
  cut.p[0] = [from[0], from[1]]; cut.p[cut.p.length - 1] = [to[0], to[1]];
  if (way) {
    // from there on it is one curve with the right way at both its ends, its points as evenly apart as they were
    const n = cut.p.length - 1, s = runs(cut.p); let j = n; while (s[n] - s[j] < over) j--; const [ax, az] = cut.p[j], [ux, uz] = [cut.p[j + 1][0] - cut.p[j - 1][0], cut.p[j + 1][1] - cut.p[j - 1][1]], u = Math.hypot(ux, uz), l = Math.hypot(to[0] - ax, to[1] - az);
    const fine = Array.from({ length: 401 }, (_, i) => { const t = i / 400, a = 2 * t ** 3 - 3 * t * t + 1, b = t ** 3 - 2 * t * t + t, c = 3 * t * t - 2 * t ** 3, d = t ** 3 - t * t; return [a * ax + b * l * ux / u + c * to[0] + d * l * way[0], a * az + b * l * uz / u + c * to[1] + d * l * way[1]]; }), run = runs(fine);
    for (let i = j + 1, k = 1; i < n; i++) { const at = run[400] * (i - j) / (n - j); while (run[k] < at) k++; const t = (at - run[k - 1]) / (run[k] - run[k - 1]); cut.p[i] = [fine[k - 1][0] + (fine[k][0] - fine[k - 1][0]) * t, fine[k - 1][1] + (fine[k][1] - fine[k - 1][1]) * t]; }
  }
  return { ...cut, s: runs(cut.p) };
}

export function highLine({ via, hold = 1, wide = 0, fan = 0, easy = EASY, joins = [] }, { curve, even, runs }) {
  const mean = (a, m) => a.map((_, i) => { const k = Math.min(m, i, a.length - 1 - i); let t = 0; for (let o = -k; o <= k; o++) t += a[i + o]; return t / (2 * k + 1); });   // the ends stay
  const p = even(curve(via.map((v) => [v[0], v[1]]), 6), 4, 4), s = runs(p), n = p.length;
  // the place in via each point has come to: the nearest further on, so a line that comes back past itself is not mistaken
  const mark = []; let from = 0; via.forEach((v, k) => { let best = from, d = 1e9; const to = k === via.length - 1 ? n - 1 : n - 1, room = k ? 2.2 * Math.hypot(v[0] - via[k - 1][0], v[1] - via[k - 1][1]) + 30 : 0; for (let i = from; i <= to && s[i] - s[from] <= room; i++) { const e = Math.hypot(p[i][0] - v[0], p[i][1] - v[1]); if (e < d) { d = e; best = i; } } from = k === via.length - 1 ? n - 1 : best; mark.push(from); });
  const count = p.map((_, i) => { let k = 0; while (k < mark.length - 2 && mark[k + 1] <= i) k++; return k + clamp((i - mark[k]) / Math.max(1, mark[k + 1] - mark[k]), 0, 1); });
  const raw = p.map((b, i) => { if (!i || i === n - 1) return 0; const a = p[i - 1], c = p[i + 1], l1 = s[i] - s[i - 1], l2 = s[i + 1] - s[i]; return ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) / (l1 * l2) / (0.5 * (l1 + l2)); }), bend = mean(raw, 2);
  const tight = bend.map((b) => (Math.abs(b) > 1 / 40 ? 1 : 0)), turned = mean(tight, 6), rise = [0]; for (let i = 1; i < n; i++) rise.push(rise[i - 1] + (s[i] - s[i - 1]) * (1 - (1 - easy) * turned[i]));
  const pins = via.map((v, k) => [mark[k], v[2]]).filter((v) => v[1] !== undefined); 
  // where it joins another, it climbs to that road's height at the edge of its bed, and lies in it from there
  const meets = joins.map(({ road, end, bed = BED }) => { const from = (i) => (end ? s[n - 1] - s[i] : s[i]); let last = end ? n - 1 : 0; while (from(last + (end ? -1 : 1)) <= bed) last += end ? -1 : 1; pins[end ? pins.length - 1 : 0] = [last, beside(road, p[last])]; return { road, from, last, bed }; }), within = (i) => meets.find((m) => m.from(i) <= m.bed);
  let y = p.map((_, i) => { const m = within(i); if (m) return beside(m.road, p[i]); let k = 0; while (k < pins.length - 2 && pins[k + 1][0] <= i) k++; const [a, ya] = pins[k], [b, yb] = pins[k + 1]; return ya + (yb - ya) * (rise[i] - rise[a]) / (rise[b] - rise[a]); }); y = mean(mean(y, 8), 6);
  for (const { road, from, last, bed } of meets) { const off = beside(road, p[last]) - y[last];   // what the softening took there is given back over JOIN
    y = y.map((v, i) => { const d = from(i), t = clamp((d - bed) / (JOIN - bed), 0, 1); return d <= bed ? beside(road, p[i]) : v + off * (1 - t * t * (3 - 2 * t)); }); }
  const at = (t) => count.map((k) => along(t, k));
  return { p, y, bend, s, fan: at(fan), top: s.map(() => 0), hold: at(hold), turn: turned.map((v, i) => Math.max(v, along(wide, count[i]))) };
}

export function heapAt({ edge, slope, behind = 30, back }, x, z) {
  let best = 1e9, run = 0, at = 0, top = 0, side = 1;
  for (let i = 1; i < edge.length; i++) { const [ax, az, at0] = edge[i - 1], [bx, bz, at1] = edge[i], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), raw = ((x - ax) * dx + (z - az) * dz) / (l * l), t = clamp(raw, 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    // past either end the fall goes on round it as a cone: there is no behind there
    if (d < best) { const past = (i === 1 && raw < 0) || (i === edge.length - 1 && raw > 1); best = d; at = run + (past ? raw : t) * l; top = at0 + (at1 - at0) * t; side = past ? 1 : Math.sign(-dz * (x - ax) + dx * (z - az)) || 1; } run += l; }
  const nose = Math.sin(at / 62 - 1.25) + 0.6 * Math.sin(at / 27 - 0.83); if (side < 0) return best <= behind ? top + 3 * nose : back ? top + 3 * nose - back * (best - behind) : -1e9;
  return top - slope * best + clamp(0.06 * best, 3, 9) * nose;
}

// a road whose ends lie on other roads, [the first's, the last's]: `tilt`, how much its bed rises for each metre to its right, so that it lies in the slope of theirs; level again EVEN[1] m on
const EVEN = [9, 18];
export function tilted(road, on) {
  const { p, s } = road, n = p.length - 1, tilt = p.map(() => 0);
  on.forEach((o, last) => { if (!o) return; const e = p[last ? n : 0]; let k = 1, best = 1e9; for (let i = 1; i < o.p.length - 1; i++) { const d = Math.hypot(o.p[i][0] - e[0], o.p[i][1] - e[1]); if (d < best) { best = d; k = i; } }
    const a = o.p[k - 1], b = o.p[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), up = (o.y[k + 1] - o.y[k - 1]) / l, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    p.forEach((_, i) => { const off = last ? s[n] - s[i] : s[i]; if (off > EVEN[1]) return; const f = p[Math.max(0, i - 1)], g = p[Math.min(n, i + 1)], m = Math.hypot(g[0] - f[0], g[1] - f[1]), t = Math.min(1, Math.max(0, (EVEN[1] - off) / (EVEN[1] - EVEN[0])));
      tilt[i] = up * (uz * (g[0] - f[0]) - ux * (g[1] - f[1])) / m * t * t * (3 - 2 * t); }); });
  return { ...road, tilt };
}
