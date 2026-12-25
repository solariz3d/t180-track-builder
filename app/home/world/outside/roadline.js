// app/home/world/outside/roadline.js: A ROAD'S LINE, AS A SURVEYOR LAYS IT: straights, bends that ease in and out, the lean that comes in with them, and heights with
// soft crests and dips. network.js gives it the corners and the heights a hand has chosen; the land is cut to what comes out (tools/land/earthwork.cjs) and the tar is
// drawn on it (landdraw.js roadBed), and both read the same numbers. Pure, no imports.
//
//   layRoad({ corners, heights, step }) -> { p, y, lean, bend, s }     one of each for every point, `step` metres apart or a little less
//     corners   [[x, z], [x, z, R], ..., [x, z]]: where the straights would meet, and the bend's radius there, m. The two ends have none
//     heights   [[s, y], [s, y, L], ..., [s, y]]: the grade changes at s metres along, spread over L metres (left out, SOFT). The last s may be 'end'
//     p, y      [x, z]; the road's middle, as driven
//     bend      1 / radius, + where the road turns to its own right, the side (-tz, tx)
//     lean      how much the tar rises for each metre toward its right: less than 0 in a right-hand bend, so the bend holds the car
//   leanFor(bend)            the lean a bend asks for: none over 600 m of radius, FULL at 60 m and under
//   fallAt(lean, v)          the tar's height v metres to the right of its middle, against the middle: the lean, and on a straight the crown that sheds the rain
//   CROWN                    how much a straight's two halves fall for each metre outward
export const CROWN = 0.02, FULL = 0.075;
const SOFT = 60, ROLL = 14;   // m: a grade changes over so much; the lean is the mean over so far each way, so it starts a little before the bend does

export const leanFor = (bend) => { const t = Math.min(1, Math.max(0, (Math.abs(bend) - 1 / 600) / (1 / 60 - 1 / 600))); return -Math.sign(bend) * FULL * (1 - (1 - t) ** 1.8); };
export const fallAt = (lean, v) => lean * v - Math.max(0, CROWN - Math.abs(lean)) * Math.abs(v);

// where an easing curve of length L that ends at radius R has come to, in its own frame: [on, aside]
function eased(L, R) { let x = 0, z = 0; const n = 64, h = L / n, a = (s) => s * s / (2 * R * L); for (let i = 0; i < n; i++) { const m = a((i + 0.5) * h), p = a(i * h), q = a((i + 1) * h); x += h * (Math.cos(p) + 4 * Math.cos(m) + Math.cos(q)) / 6; z += h * (Math.sin(p) + 4 * Math.sin(m) + Math.sin(q)) / 6; } return [x, z]; }

export function layRoad({ corners, heights, step = 4 }) {
  const n = corners.length - 1, leg = [], len = []; for (let i = 0; i < n; i++) { const a = corners[i], b = corners[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); leg.push([(b[0] - a[0]) / l, (b[1] - a[1]) / l]); len.push(l); }
  // each corner: how long it eases, how far before the straights' meeting it begins
  const turns = []; for (let i = 1; i < n; i++) { const [u, w] = [leg[i - 1], leg[i]], R = corners[i][2], angle = Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1]), A = Math.abs(angle);
    if (!(R > 0)) throw new Error(`roadline: corner ${i} has no radius`);
    const L = Math.min(Math.sqrt(24 * R) * 1.15, 0.92 * A * R), [on, aside] = eased(L, R), t = L / (2 * R), T = (R + aside - R * (1 - Math.cos(t))) * Math.tan(A / 2) + on - R * Math.sin(t); turns.push({ i, R, angle, L, T, arc: (A - 2 * t) * R }); }
  // the pieces, one after another: [length, bend where it begins, bend where it ends]
  const pieces = []; let from = 0; for (const c of turns) { const room = len[c.i - 1] - from - c.T; if (room < -0.01) throw new Error(`roadline: corner ${c.i} (R ${c.R}) begins ${(-room).toFixed(1)} m before the one ahead of it ends`); const k = Math.sign(c.angle) / c.R; pieces.push([Math.max(0, room), 0, 0], [c.L, 0, k], [c.arc, k, k], [c.L, k, 0]); from = c.T; }
  if (len[n - 1] - from < -0.01) throw new Error(`roadline: the last corner runs ${(from - len[n - 1]).toFixed(1)} m past the road's end`); pieces.push([Math.max(0, len[n - 1] - from), 0, 0]);
  const ends = [0]; for (const q of pieces) ends.push(ends[ends.length - 1] + q[0]); const all = ends[ends.length - 1], bendAt = (s) => { let k = 0; while (k < pieces.length - 1 && ends[k + 1] <= s) k++; const [l, a, b] = pieces[k]; return l > 0 ? a + (b - a) * Math.min(1, Math.max(0, (s - ends[k]) / l)) : a; };
  // walked in quarter metres, the bend taken in the middle of each: under a millimetre off over two kilometres
  const m = Math.ceil(all / step), sub = Math.max(1, Math.round(all / m / 0.25)), h = all / m / sub, p = [[corners[0][0], corners[0][1]]], s = [0], bend = [bendAt(0)]; let a = Math.atan2(leg[0][1], leg[0][0]), [x, z] = p[0];
  for (let i = 1; i <= m; i++) { for (let k = 0; k < sub; k++) { const c = bendAt(((i - 1) * sub + k + 0.5) * h); x += h * Math.cos(a + c * h / 2); z += h * Math.sin(a + c * h / 2); a += c * h; } p.push([x, z]); s.push(i * all / m); bend.push(bendAt(i * all / m)); }
  // what the walk missed the last point by goes evenly over the road
  const e = corners[n], dx = e[0] - x, dz = e[1] - z; if (Math.hypot(dx, dz) > 0.5) throw new Error(`roadline: the line ends ${Math.hypot(dx, dz).toFixed(2)} m from its end`); p.forEach((q, i) => { q[0] += dx * i / m; q[1] += dz * i / m; });
  const lean = s.map((d) => { let sum = 0, w = 0; for (let k = -7; k <= 7; k++) { const g = 8 - Math.abs(k); sum += g * leanFor(bendAt(Math.min(all, Math.max(0, d + k * ROLL / 7)))); w += g; } return sum / w * Math.min(1, d / 30, (all - d) / 30); });   // level where it meets another road
  return { p, y: s.map(profile(heights, all)), lean, bend, s };
}

// the heights: straight grades, each change of grade a parabola over its own length, so a car's weight changes by a step it can feel and never by a kick
function profile(list, all) {
  const P = list.map(([s, y, L = SOFT]) => [s === 'end' ? all : s, y, L]), g = []; for (let i = 1; i < P.length; i++) { if (!(P[i][0] > P[i - 1][0])) throw new Error(`roadline: the height at ${P[i][0]} m does not come after the one at ${P[i - 1][0]}`); g.push((P[i][1] - P[i - 1][1]) / (P[i][0] - P[i - 1][0])); }
  for (let i = 1; i + 1 < P.length; i++) P[i][2] = Math.min(P[i][2], 2 * (P[i][0] - P[i - 1][0]) - (i > 1 ? P[i - 1][2] : 0), 2 * (P[i + 1][0] - P[i][0]));
  return (s) => { let k = 0; while (k < g.length - 1 && s > P[k + 1][0]) k++; let y = P[k][1] + g[k] * (s - P[k][0]);
    for (const j of [k, k + 1]) { if (j < 1 || j >= g.length) continue; const [c, , L] = P[j], d = L / 2 - Math.abs(s - c); if (d > 0) y += (g[j] - g[j - 1]) * d * d / (2 * L); } return y; };
}

// IS A PLACE NEAR ANY OF THESE ROADS? nearRoads(roads) -> (x, z, pad) => true where a point of a road's line lies closer than half its width and `pad` metres. The points are kept by
// squares and only those in reach are looked at: thousands of bushes and stones ask, and gone through whole the roads' points cost the opening more with every road that was added
const SQUARE = 20;   // m
export function nearRoads(roads) {
  const by = new Map(), at = (v) => Math.floor(v / SQUARE), key = (i, j) => i * 4096 + j; let most = 0;
  for (const r of roads) { most = Math.max(most, r.w / 2); for (const [x, z] of r.p) { const k = key(at(x), at(z)); if (!by.has(k)) by.set(k, []); by.get(k).push([x, z, r.w / 2]); } }
  return (x, z, pad) => { const d = most + pad; for (let i = at(x - d); i <= at(x + d); i++) for (let j = at(z - d); j <= at(z + d); j++) for (const [a, b, half] of by.get(key(i, j)) || []) if (Math.hypot(a - x, b - z) < half + pad) return true; return false; };
}
