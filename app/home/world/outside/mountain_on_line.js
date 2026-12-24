// app/home/world/outside/mountain_on_line.js: THE MOUNTAIN ROAD GOES ON: from under the flat top along a shelf on the mesa's far side, through a short cut, out over the river and
// the mirrors, up along that cliff as a ledge, and over the high top. Its line is drawn by hand, place by place. Pure, no imports: network.js lays it with the first road's
// own hands (outside/mountain_line.js), and tools/land/mountain.cjs cuts the rock to it as to that one; what a row's kinds mean is said there.
//
//   onLine(host, { curve, even, runs }) -> { p, y, bend, lean, cut, fall, open, flat, wider, grid }    host: { p, y } the road it leaves, at whose height it begins
//   endRound(line, circle) -> the same for the closed round it ends on
//     laid      m: how far the rock beside the top is laid back from the road; a butte that stands nearer than the first road's keeps its face
//     grid      m: how fine the land has to be there: fine on the ledge, coarse on the shelf and the top
const mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
//                 cut fall open flat grid
const KIND = { shelf: [2.9, 1.2, 0, 0, 5], fin: [2.9, 5, 0, 0, 1.25], river: [3.4, 5, 1, 0, 1.25], top: [0.3, 3, 0, 0, 10] };
export const REACHES = [1085, 2130];   // m along: where the rock opens over the river, and where the cliff's edge leaves the road and it goes on up through a draw to the top
const FULL = 0.07, STEP = 1.5;
// the wall over the river has fins and draws, and the road goes with them: [m along the drawn line, m out from it toward the river, m of height it gains there]
const FINS = [[1085, 0, 0], [1150, -3, 0], [1240, -25, -0.4], [1330, 14, 0.4], [1430, -20, -0.4], [1515, -24, -0.2], [1595, -30, -0.3], [1695, 10, 0.4], [1780, -16, -0.4], [1850, -6, 0], [1905, -8, 0], [1985, 14, 0.3], [2060, -4, -0.2], [2130, 0, 0]];
const BEHIND = [[1488, 1540], [1562, 1622], [1862, 1934]];   // m along the drawn line: here a fin stands far out, and the road goes behind it; its rock is left standing toward the river
// [x, z, height], some 48 m apart
const WAY = [
  [-2106, -877, 253.3], [-2153, -885, 256.9], [-2201, -885, 260.5], [-2245, -902, 264.1], [-2291, -917, 267.7], [-2338, -924, 271.3], [-2383, -941, 274.9], [-2424, -965, 278.5],
  [-2468, -985, 282.1], [-2513, -1003, 285.7], [-2560, -1012, 289.3], [-2607, -1011, 292.9], [-2655, -1016, 296.5], [-2701, -1030, 299.4], [-2745, -1050, 301.8], [-2786, -1074, 305.1],
  [-2825, -1102, 308.7], [-2857, -1138, 312.3], [-2882, -1179, 315.7], [-2908, -1219, 316.8], [-2938, -1257, 314.2], [-2950, -1302, 311.6], [-2933, -1347, 312.6], [-2913, -1391, 316.0],
  [-2917, -1437, 319.5], [-2955, -1465, 322.2], [-2985, -1502, 324.6], [-3002, -1547, 327.5], [-3017, -1592, 330.5], [-3036, -1636, 333.6], [-3045, -1683, 337.0], [-3046, -1731, 340.6],
  [-3066, -1774, 344.2], [-3090, -1816, 347.8], [-3109, -1860, 351.4], [-3134, -1901, 355.0], [-3168, -1935, 358.6], [-3197, -1973, 362.2], [-3212, -2018, 365.8], [-3226, -2064, 369.4],
  [-3240, -2110, 373.0], [-3248, -2157, 376.6], [-3257, -2204, 380.2], [-3275, -2249, 383.8], [-3305, -2285, 387.4], [-3345, -2313, 391.0], [-3390, -2329, 394.6], [-3436, -2321, 398.2],
  [-3472, -2290, 401.8], [-3502, -2252, 405.4], [-3538, -2221, 409.0], [-3584, -2209, 412.5], [-3632, -2210, 415.0], [-3678, -2223, 415.7], [-3717, -2251, 415.7], [-3743, -2290, 415.2],
  [-3756, -2336, 414.5], [-3778, -2379, 413.9], [-3819, -2403, 413.6], [-3854, -2435, 413.8], [-3873, -2479, 414.1], [-3890, -2523, 414.2], [-3900, -2570, 413.4], [-3900, -2618, 411.7],
  [-3896, -2666, 410.1], [-3887, -2713, 409.5], [-3876, -2760, 410.7], [-3867, -2807, 413.4], [-3862, -2855, 416.5], [-3876, -2900, 419.3], [-3908, -2935, 421.8], [-3951, -2955, 423.8],
  [-3999, -2960, 425.7], [-4047, -2958, 427.7], [-4095, -2961, 429.6], [-4141, -2973, 430.7], [-4188, -2981, 430.3], [-4236, -2986, 428.5], [-4284, -2991, 425.9], [-4332, -2992, 423.5],
  [-4380, -2992, 421.8], [-4428, -2992, 420.8], [-4476, -2992, 419.8], [-4523, -2983, 418.7], [-4567, -2963, 417.7], [-4608, -2940, 417.5], [-4651, -2919, 418.7], [-4697, -2903, 421.1],
  [-4742, -2887, 424.5], [-4789, -2878, 428.0], [-4822, -2876, 430.5],
];

// where it ends, until the rim road in the east is there to meet it: a round of tar on the high top to turn on. line: what onLine gave
export function endRound({ p, y }, circle, R = 20) {
  const e = p[p.length - 1], q = p[p.length - 6], l = Math.hypot(e[0] - q[0], e[1] - q[1]), round = circle([e[0] + (e[0] - q[0]) / l * R, e[1] + (e[1] - q[1]) / l * R], R), all = (v) => round.map(() => v), [cut, fall, open, flat, grid] = KIND.top;
  return { closed: true, p: round, y: all(y[y.length - 1]), bend: all(1 / R), lean: all(0), cut: all(cut), fall: all(fall), open: all(open), flat: all(flat), wider: all(0), grid: all(grid), laid: 30 };
}

export function onLine(host, { curve, even, runs }) {
  const soft = (a, m) => { const sum = [0]; for (const v of a) sum.push(sum[sum.length - 1] + v); return a.map((_, i) => { const k = Math.min(m, i, a.length - 1 - i); return (sum[i + k + 1] - sum[i - k]) / (2 * k + 1); }); };
  const along = (xs, ys) => { let j = 0; return (x) => { if (x < xs[j]) j = 0; while (j < xs.length - 2 && xs[j + 1] < x) j++; const t = Math.min(1, Math.max(0, (x - xs[j]) / (xs[j + 1] - xs[j] || 1))); return mix(ys[j], ys[j + 1], t); }; };
  let p = even(curve(WAY.map((v) => [v[0], v[1]]), 6), STEP), n = p.length; for (let k = 0; k < 2; k++) { const X = soft(p.map((v) => v[0]), 6), Z = soft(p.map((v) => v[1]), 6); p = X.map((x, i) => [x, Z[i]]); }
  const s0 = runs(p), swing = (c) => (d) => { let j = 0; while (j < FINS.length - 2 && FINS[j + 1][0] < d) j++; return mix(FINS[j][c], FINS[j + 1][c], ss(FINS[j][0], FINS[j + 1][0], d)); }, out = soft(s0.map(swing(1)), 10); let drawn = s0;
  p = p.map(([x, z], i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x - (b[1] - a[1]) / l * out[i], z + (b[0] - a[0]) / l * out[i]]; });
  // inside a bend the moved points stand closer: spaced evenly again, or a height smoothed from point to point is a step there
  { const moved = along(runs(p), drawn); p = even(p, STEP); n = p.length; drawn = runs(p).map(moved); }
  const s = runs(p), now = along(drawn, s), was = along(s, drawn), REACH = REACHES.map(now), at = WAY.map(([x, z]) => s[p.reduce((b, v, i) => (Math.hypot(v[0] - x, v[1] - z) < Math.hypot(p[b][0] - x, p[b][1] - z) ? i : b), 0)]), given = along(at, WAY.map((v) => v[2]));
  // while the two tars lie on each other it has the other road's height, bank and all; that road falls away there, so it dips with it and then climbs, up to LAG m later than drawn
  const LAG = 6, side = (q) => { let m = [1e9]; for (let i = 1; i < host.p.length; i++) { const [ax, az] = host.p[i - 1], ux = host.p[i][0] - ax, uz = host.p[i][1] - az, l = Math.hypot(ux, uz), t = Math.min(1, Math.max(0, ((q[0] - ax) * ux + (q[1] - az) * uz) / (l * l))), dx = q[0] - ax - ux * t, dz = q[1] - az - uz * t, d = Math.hypot(dx, dz); if (d < m[0]) m = [d, mix(host.y[i - 1], host.y[i], t), mix(host.lean[i - 1], host.lean[i], t), (dz * ux - dx * uz) / l]; } return m; };
  const heads = (a) => Math.atan2(a[5][1] - a[0][1], a[5][0] - a[0][0]), near0 = host.p.reduce((b, v, i) => (Math.hypot(v[0] - p[0][0], v[1] - p[0][1]) < Math.hypot(host.p[b][0] - p[0][0], host.p[b][1] - p[0][1]) ? i : b), 0), same = Math.cos(heads(p) - heads(host.p.slice(Math.min(near0, host.p.length - 6)))) > 0 ? 1 : -1, tilt = same * side(p[0])[2];   // the first road's bank, seen the way this one runs
  const with0 = p.slice(0, s.findIndex((d) => d > 18)).map((q) => { const [, h, lean, v] = side(q); return h + lean * Math.max(-6, Math.min(6, v)); }), k0 = with0.length - 1, falls = (with0[k0] - with0[k0 - 6]) / (s[k0] - s[k0 - 6]), beside = (i) => (i <= k0 ? with0[i] : with0[k0] + falls * (s[i] - s[k0]));
  let y = soft(soft(s.map(given), 40), 30); y = y.map((v, i) => mix(beside(i), v - LAG * (1 - ss(50, 1000, s[i])), ss(12, 70, s[i])) + swing(2)(drawn[i]));
  const kindAt = (d) => (d < REACHES[0] ? 'shelf' : BEHIND.some(([a, b]) => d > a && d < b) ? 'fin' : d < REACHES[1] ? 'river' : 'top'), kind = drawn.map(kindAt), of = (c, m = 20) => soft(kind.map((k) => KIND[k][c]), m);
  const bend = soft(p.map((b, i) => { if (i < 6 || i > n - 7) return 0; const a = p[i - 6], c = p[i + 6], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]); return Math.asin(Math.min(1, Math.max(-1, ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) / (l1 * l2)))) / ((l1 + l2) / 2); }), 6);
  const lean = soft(bend.map((b, i) => -Math.sign(b) * FULL * Math.min(1, Math.abs(b) * 45) * ss(20, 60, s[i])), 14).map((v, i) => mix(tilt, v, ss(14, 44, s[i])));
  const line = even(p, 4), all = { y, bend, lean, cut: of(0), fall: of(1), open: of(2), flat: of(3), wider: s.map(() => 0) }, L = s[n - 1], k = (i) => L * i / (line.length - 1);
  return { p: line, laid: 30, ...Object.fromEntries(Object.entries(all).map(([name, v]) => { const f = along(s, v); return [name, line.map((_, i) => f(k(i)))]; })), grid: line.map((_, i) => KIND[k(i) > REACH[0] && k(i) < REACH[1] ? 'river' : kindAt(was(k(i)))][4]) };
}
