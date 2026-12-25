// app/home/world/outside/mountain_line.js: THE MOUNTAIN ROAD'S LINE, laid by hand: over the valley's floor, in three open turns up a fall of broken rock at its head, one
// long climb back along the wall, round the nose of the mesa, out on a ledge over the mirrors, through a gap in the rim and round the flat top to the car park at its
// outer end; and from there a second road, the way back, round the top's other side to the first. Pure, no imports: network.js lays it and gives it the point on the
// ring it leaves from and its own curve, even and runs, so no second copy of those stands here. tools/land/mountain.cjs makes the rock and cuts it to the road.
//
//   MESA        bearing: the mesa's, from the hub; fall [x, z]: the fall of rock's highest place, which the turns on it are laid round; wide: how much wider the ground is at the car park, m
//   PARK        the car park's place, for areas/index.js, whose loader stands areas/lookout there: where the first road ends, its height, and its own z toward the drop
//   mountainLine(start, { curve, even, runs }) -> { up, back }     two roads, each with one of these for every point, 4 m apart
//     p, y      [x, z] and the road's height, the tar's middle
//     bend      1 / radius, + where the road turns to its own right; lean: how much the tar rises for each metre toward its right, less than 0 in a right-hand bend (outside/roadline.js)
//     cut       how steep the rock over the road stands, m up for each across: broken rock under 1, a cliff over 3
//     fall      how steep the ground goes down from it
//     open      1 where nothing stands between the road and the air on its right: the nose, the ledge, the outside of the top; 0 where the rock has both sides
//     flat      1 on the mesa's top, where the open side runs out level to its edge, 0 under it
//     wider     m of level ground more on each side than the road and its verge ask for: in a hairpin, and at the car park
const D2R = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const MESA = { bearing: -154.5, fall: [-2640, -892], wide: 13 };
export const PARK = { name: 'lookout', x: -1622.5, z: -842, y: 286.5, heading: 0, footprint: { r: 44 }, swap: 700, why: 'The car park at the top of the mountain road. Its line and the ground it stands on are outside/mountain_line.js.' };
//               cut  fall open flat
const KIND = { ramp: [0.5, 0.5, 0, 0], fall: [0.95, 0.72, 0, 0], turn: [1, 0.8, 0, 0], wall: [3.2, 0.95, 0, 0], nose: [3.4, 3, 1, 0], ledge: [4.2, 3.4, 1, 0], gap: [2.6, 3, 0, 0], neck: [0.22, 5, 0, 0], top: [0.22, 5, 1, 1] };
const FULL = 0.07, STEP = 1.5, APRON = 3.5, REACH = 34;   // the most the tar leans; m: the line is worked out this fine; a hairpin's wider bed; how far along the car park goes from its middle

// THE WAY, place by place: [x, z, height or null, kind]. A height is given where a hand has chosen one, and the road climbs evenly between two
const WAY = (() => {
  const q = [], put = (kind, pts) => { for (const [x, z, y] of pts) q.push([x, z, y ?? null, kind]); }, [ax, az] = MESA.fall, by = (deg, r) => [ax + r * Math.cos(deg * D2R), az + r * Math.sin(deg * D2R)];
  // on the fall of rock a place is a bearing from its highest place and a distance. A leg swings out round the noses and in at the gullies, so none is straight and no two run side by side
  const leg = (d0, d1, r0, r1, y0, y1) => { for (let i = 0; i <= 9; i++) { const t = i / 9; put('fall', [[...by(mix(d0, d1, t), mix(r0, r1, t) + 7 * Math.sin(Math.PI * t) * Math.sin(5.5 * t + r0)), i === 0 ? y0 : i === 9 ? y1 : null]]); } };
  const turn = (deg, r1, r2, way) => { const c = by(deg, (r1 + r2) / 2), R = (r1 - r2) / 2, o = [Math.cos(deg * D2R), Math.sin(deg * D2R)], g = [-o[1] * way, o[0] * way]; for (let i = 1; i < 8; i++) { const a = Math.PI * i / 8; put('turn', [[c[0] + R * (Math.cos(a) * o[0] + Math.sin(a) * g[0]), c[1] + R * (Math.cos(a) * o[1] + Math.sin(a) * g[1])]]); } };
  put('ramp', [[-1500, -330, 5.8], [-1620, -376], [-1750, -432], [-1880, -470], [-2010, -502], [-2130, -548], [-2240, -596], [-2330, -640]]);
  leg(42, 121, 292, 250, 30, 57); turn(122, 250, 204, 1); leg(121, 47, 204, 214, 60, 81); turn(46, 214, 170, -1); leg(48, 104, 170, 143, 84.3, 97.3); turn(105, 143, 99, 1); leg(103, 40, 99, 126, 100.8, null);
  put('wall', [[-2425, -838], [-2320, -806, 129], [-2210, -786], [-2105, -764, 147], [-2000, -742], [-1905, -712, 163], [-1800, -686], [-1705, -668, 180], [-1632, -642]]);   // the long climb
  put('nose', [[-1572, -652, 189], [-1546, -712], [-1549, -778], [-1560, -842, 199]]);
  put('ledge', [[-1596, -902], [-1668, -930, 209], [-1760, -936], [-1850, -950], [-1945, -956, 233], [-2030, -972, 240]]);   // over the mirrors
  put('gap', [[-2086, -972], [-2124, -944], [-2132, -906, 250], [-2108, -876], [-2066, -866]]);
  put('neck', [[-1992, -862, 263]]);
  put('top', [[-1920, -838], [-1850, -818, 274], [-1775, -806], [-1704, -800, 284], [-1650, -806], [-1620, -834, 287], [-1630, -866], [-1668, -880, 286], [-1730, -880, 282], [-1800, -885, 277], [-1870, -893, 271.5], [-1922, -893, 267.8]]);
  put('neck', [[-1962, -882], [-1996, -863, 264]]);
  return q;
})();

export function mountainLine(start, { curve, even, runs }) {
  const q = WAY.map((v, i) => (i ? v : [...start, v[2], v[3]])), last = q.length - 1;
  // the mean over m points each way, and near an end over as many as there are on both sides, so the ends stay
  const soft = (a, m) => { const sum = [0]; for (const v of a) sum.push(sum[sum.length - 1] + v); return a.map((_, i) => { const k = Math.min(m, i, a.length - 1 - i); return (sum[i + k + 1] - sum[i - k]) / (2 * k + 1); }); };
  const along = (xs, ys) => { let j = 0; return (x) => { if (x < xs[j]) j = 0; while (j < xs.length - 2 && xs[j + 1] < x) j++; const t = Math.min(1, Math.max(0, (x - xs[j]) / (xs[j + 1] - xs[j] || 1))); return mix(ys[j], ys[j + 1], t); }; };   // straight between the given ones; asked with x growing
  // a smooth line through the places. The third number counts them, so each point laid knows between which two it lies
  const fine = curve(q.map((v, i) => [v[0], v[1], i]), 6), fs = runs(fine), L = fs[fs.length - 1], count = along(fs, fine.map((v) => v[2]));
  let p = even(fine, STEP); const n = p.length, u = p.map((_, i) => count(L * i / (n - 1))); for (let k = 0; k < 3; k++) { const X = soft(p.map((v) => v[0]), 9), Z = soft(p.map((v) => v[1]), 9); p = X.map((x, i) => [x, Z[i]]); }
  const s = runs(p), pins = q.map((v, i) => [i, v[2]]).filter((v) => v[1] !== null).map(([i, y]) => [s[u.reduce((b, w, k) => (Math.abs(w - i) < Math.abs(u[b] - i) ? k : b), 0)], y]);
  let y = soft(soft(s.map(along(pins.map((v) => v[0]), pins.map((v) => v[1]))), 28), 20);
  // the way back ends on the road it left, at that road's height, and comes to it over its last 100 m
  const end = p[n - 1], meet = p.slice(0, n - 150).reduce((b, v, i) => (Math.hypot(v[0] - end[0], v[1] - end[1]) < Math.hypot(p[b][0] - end[0], p[b][1] - end[1]) ? i : b), 0), off = y[meet] - y[n - 1]; y = y.map((v, i) => v + off * ss(s[n - 1] - 110, s[n - 1] - 8, s[i]));
  // beside that road it lies at the height the road has there, so where the two beds are one the ground is too
  { const own = y; y = own.map((v, i) => { if (i < n - 60) return v; let b = meet; for (let k = meet - 60; k <= meet + 60; k++) if (Math.hypot(p[k][0] - p[i][0], p[k][1] - p[i][1]) < Math.hypot(p[b][0] - p[i][0], p[b][1] - p[i][1])) b = k; return mix(own[b], v, ss(5, 30, Math.hypot(p[b][0] - p[i][0], p[b][1] - p[i][1]))); }); }
  const kind = u.map((v) => q[Math.min(last, Math.round(v))][3]), of = (c) => soft(kind.map((k) => KIND[k][c]), 24);
  const bend = soft(p.map((b, i) => { if (i < 6 || i > n - 7) return 0; const a = p[i - 6], c = p[i + 6], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]); return Math.asin(Math.min(1, Math.max(-1, ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) / (l1 * l2)))) / ((l1 + l2) / 2); }), 6);
  // the car park is where the top's road is furthest out, and the first road ends there
  const tip = p.reduce((b, v, i) => (kind[i] === 'top' && v[0] > p[b][0] ? i : b), n - 1), park = s.map((d) => MESA.wide * Math.exp(-(((d - s[tip]) / REACH) ** 2)));
  // the tar leans in a bend, and lies level where the two roads meet
  const lean = soft(bend.map((b, i) => -Math.sign(b) * FULL * Math.min(1, Math.abs(b) * 45) * ss(20, 60, Math.hypot(p[i][0] - end[0], p[i][1] - end[1]))), 14), apron = soft(bend.map((b, i) => (kind[i] === 'turn' && Math.abs(b) > 1 / 40 ? APRON : 0)), 14);
  const all = { y, bend, lean, cut: of(0), fall: of(1), open: of(2), flat: of(3), wider: park.map((v, i) => Math.max(v, apron[i])) };
  const road = (from, to) => { const line = even(p.slice(from, to + 1), 4), d = runs(p.slice(from, to + 1)), D = d[d.length - 1]; return { p: line, ...Object.fromEntries(Object.entries(all).map(([k, v]) => { const at = along(d, v.slice(from, to + 1)); return [k, line.map((_, i) => at(D * i / (line.length - 1)))]; })) }; };
  return { up: road(0, tip), back: road(tip, n - 1) };
}
