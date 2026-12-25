// tools/land/earthwork.cjs: THE GROUND BESIDE A ROAD, AS PEOPLE DUG IT. Cuts through the noses with a ditch at the foot, banks across the hollows, and on level ground a
// low bank between two shallow troughs. It serves every road laid by outside/roadline.js (one that has `lean`); tools/hub-land.cjs bakes it into the land. Pure.
//
//   makeEarthwork({ roads, before, noise, sink }) -> { shape(x, z, h), reach(x, z), wants, cover(x, z) }
//     shape    the height there; h is the ground as every other road left it, and comes back untouched, to the bit, where no digging reached
//     reach    m from the nearest such road's middle; Infinity past RANGE or past a road's end
//     wants    [[x, z], ...] where the land needs its finest grid: the middle, both ditch lines, both outer edges of the work
//     cover    0..1, how freshly dug: 1 on the graded strip and on cut faces, less on a bank; gone by the end of a road that runs on into rock of another make
//
// HOW IT IS MADE. Each point of a road holds one cross-section for each side: what the old ground does there decides the slopes, and these are then eased along the road, so
// cuts and banks fade into each other. A section is two surfaces that leave the road's edge together: LOW, the bank, which goes on falling, and HIGH, the foreslope, the ditch and
// the backslope, which rises. The ground is held between them, so each meets the old land wherever the land happens to be, and past that the land is its own.
const { fallAt } = require('../../app/home/world/outside/roadline.js');

const RANGE = 64, FADE = 50;       // m from the middle: nothing is touched past RANGE; from FADE on the work goes over to the old ground
const PAST = 1.2;                  // m: the bed is this much wider than the gravel, or a triangle of the 1.25 m grid that hangs over the edge would show under the stones
// A ROAD ON A COARSE GRID. A road may say `grid`: the coarsest step, in metres, the land under it may have (left out: FINEST, and every point of it asks for that).
// A grid cannot show what is narrower than itself, so a coarse road has no ditch and no trough, only a bank or a wide shallow cut, and its bed is wider past the
// gravel by a coarse triangle's longest side, so none hangs over the edge under the stones. Only where its cut is deeper than DEEP_CUT does it ask for the finest grid,
// and at its two ends: another road's bed lies there, so the wider bed gives way with the slopes (CLEAR) and the road is a fine one for those metres
const FINEST = 1.25, SHALLOW = 0.05, DEEP_CUT = 3;   // m: the grid a road has when it names none; how far a coarse road's edge falls before its floor, next to nothing; a cut taller than this is rock to be seen
const ROUND = 1.5;                 // m: the edge of the bed turns over into the slope across this
const DITCH = 0.55, FLOOR = 2.5;   // m: how deep under the bed's edge, how wide its floor: three points of the grid
const TROUGH = 0.35;               // m under level ground
const FLAT_FOOT = 5, FACE = 0.67;  // m of flat where stones land under a rock face; the face's own run for 1 m of rise
const LIFT = 7.5, BENCH = 4.5;     // m: a tall cut has one bench this wide, after such a rise; more would carry the cut on up a mesa's side and never meet it
const RIDGE = 6.5;                 // m over the road close beside it: what a road goes through and not round, so its cut is steep and the ridge stands on behind it
const EASE = 0.05;                 // a slope's ratio changes by no more than this for each metre along the road: half a unit in 10 m
const FALL = 0.003, ENDS = 8;      // a ditch falls at least so much for each metre; m from a road's end over which the work gives way to what it runs into
const CLEAR = [10, 34];            // m from a road's end: no ditch or slope of its own before the first, all of it from the second. The other road's bed and the rounded corners lie there
const GIVES = 9;                   // m
const AGAIN = 48;                  // points of a closed road, some 190 m: further than a slope's ratio carries (EASE)
const STEP = 2, FAR = 60, N = FAR / STEP + 1;   // the old ground is read this often outward from the bed's edge
// run for 1 m of rise, by height. Tall ones stand steep and low ones lie wide, so no two sections match
const CUT = [[0.5, 8], [1.2, 5], [2.5, 3.4], [4, 2.6], [5.5, 2], [7, FACE], [14, 0.5]], BANK = [[1, 10], [1.6, 7], [2.5, 5.5], [3.4, 3.4], [4.5, 2.7], [6, 2]];

const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const table = (T, h) => { if (h <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (h < T[i][0]) return mix(T[i - 1][1], T[i][1], (h - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return T[T.length - 1][1]; };
const over = (d) => (d <= 0 ? 0 : d < ROUND ? d * d / (2 * ROUND) : d - ROUND / 2);   // how far down a slope has run, its first metres turned over softly
// the lesser and the greater of two, the corner between them rounded where they are within k. Further apart they are exact
const least = (a, b, k) => { const q = k - Math.abs(a - b); return Math.min(a, b) - (q > 0 ? q * q / (4 * k) : 0); }, most = (a, b, k) => -least(-a, -b, k);

// what a section is made of, one number each
const EDGE = 0, FORE = 1, DEEP = 2, WIDE = 3, BACK = 4, STEPB = 5, SOFT = 6, ROCK = 7, OUT = 8, PALE = 9, M = 10;

function makeEarthwork({ roads, before, noise, sink = 0.15 }) {
  const bins = new Map(), BIN = 32, key = (i, j) => (i + 4096) * 8192 + j + 4096, wants = [], rough = new Map(), lines = roads.filter((R) => R.lean && !R.made).map(lay);

  // a closed road has no ends: it is worked out with its last AGAIN points before its first and its first after its last, and only what lies between is used
  function lay(road) {
    const again = road.closed ? AGAIN : 0, twice = (v) => (again && v ? [...v.slice(-again - 1, -1), ...v, ...v.slice(1, again + 1)] : v), R = { ...road, p: twice(road.p), y: twice(road.y), lean: twice(road.lean), bend: twice(road.bend) };
    const grid = R.grid || FINEST, coarse = grid > FINEST, ditch = coarse ? SHALLOW : DITCH, trough = coarse ? 0 : TROUGH, cutAt = new Uint8Array(R.p.length);   // (A ROAD ON A COARSE GRID, above)
    if (coarse && !rough.has(grid)) rough.set(grid, []);
    const n = R.p.length, core = R.w / 2 + (R.gravel || 0) + PAST, half = R.w / 2 + (R.gravel || 0) + (coarse ? Math.SQRT2 * grid : PAST), run = [0]; for (let i = 1; i < n; i++) run.push(run[i - 1] + Math.hypot(R.p[i][0] - R.p[i - 1][0], R.p[i][1] - R.p[i - 1][1]));
    const long = run[n - 1], tan = R.p.map((_, i) => { const a = R.p[Math.max(0, i - 1)], b = R.p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
    const line = { R, n, half, core, run, long, tan, side: [] };
    // over the points within `far` m, nearer ones counting more
    const eased = (v, far) => v.map((_, i) => { let s = 0, w = 0; for (let d = -1; d <= 1; d += 2) for (let j = d < 0 ? i : i + 1; j >= 0 && j < n; j += d) { const q = 1 - Math.abs(run[j] - run[i]) / far; if (q <= 0) break; s += q * v[j]; w += q; } return s / w; });
    // no faster than EASE: midway between the least line over it that keeps to that and the greatest one under it
    const slow = (v) => { const a = [...v], b = [...v]; for (let i = 1; i < n; i++) { const e = EASE * (run[i] - run[i - 1]); a[i] = Math.max(a[i], a[i - 1] - e); b[i] = Math.min(b[i], b[i - 1] + e); } for (let i = n - 2; i >= 0; i--) { const e = EASE * (run[i + 1] - run[i]); a[i] = Math.max(a[i], a[i + 1] - e); b[i] = Math.min(b[i], b[i + 1] + e); } return a.map((q, i) => (q + b[i]) / 2); };

    for (const k of [-1, 1]) {
      const edge = R.y.map((y, i) => y + fallAt(R.lean[i], k * half) - sink), old = R.p.map((p, i) => { const g = new Float64Array(N); for (let m = 0; m < N; m++) { const v = k * (half + m * STEP); g[m] = before(p[0] - tan[i][1] * v, p[1] + tan[i][0] * v) - edge[i]; } return g; });
      const at = (g, d) => { const u = clamp(d / STEP, 0, N - 1.001), m = Math.floor(u); return mix(g[m], g[m + 1], u - m); }, mean = (g, a, b) => { let s = 0; for (let j = 0; j < 5; j++) s += at(g, mix(a, b, j / 4)); return s / 5; };
      // a nose or a hollow: the old ground 12 to 25 m out against what it is 28 m on and 28 m back, 1 a full nose
      const beside = eased(old.map((g, i) => edge[i] + mean(g, 12 - half, 25 - half)), 10), nose = beside.map((y, i) => { let a = i, b = i; while (a > 0 && run[i] - run[a] < 28) a--; while (b < n - 1 && run[b] - run[i] < 28) b++; return a === i || b === i ? 0 : clamp((y - mix(beside[a], beside[b], (run[i] - run[a]) / (run[b] - run[a]))) / 2.5, -1, 1); });
      const near = eased(old.map((g) => mean(g, 2, 9)), 12);
      const raw = old.map((g, i) => {
        const a = near[i], end = ss(6, 32, Math.min(run[i], long - run[i]));
        let d = 0; while (d < 40 && at(g, d) < -d / 4) d += 1; const deep = Math.max(0, d / 4), foot = mean(g, d, d + 6);   // the bank's height, and the ground at its foot
        const dug = ss(-2.6, -1.3, a), from = ditch * 5 + FLOOR; let e = from; while (e < 40 && at(g, e) > -ditch + (e - from) / 2) e += 1; let crest = 0; for (let q = 3; q <= 24; q += 1) crest = Math.max(crest, at(g, q));   // a thin ridge falls away behind its crest, and is rock all the same
        const met = ditch + Math.max(trough - ditch, e > from ? at(g, e) : a), tall = crest > RIDGE ? Math.max(met, crest) : met;   // the cut's height, met at 2:1
        const rock = dug * ss(5.5, 7.5, tall);
        return { fore: mix(5, table(BANK, deep), ss(-0.2, -0.7, a)) * (1 - 0.22 * nose[i]), deep: a > 0 ? ditch : Math.max(mix(ditch, Math.min(ditch, 0.3), 1 - end), mix(-foot - 0.8, -foot + trough * end, dug)),
          back: mix(0.5, table(CUT, tall) * (1 - (rock > 0.5 ? 0 : 0.25) * nose[i]), dug), rock, tall, dug, step: dug * ss(8.5, 11, tall) };
      });
      const pick = (q, far) => eased(raw.map((r) => r[q]), far), fore = slow(raw.map((r) => r.fore)), easy = slow(raw.map((r) => r.back)), rock = pick('rock', 20), tall = pick('tall', 20), dug = pick('dug', 24), step = pick('step', 24), depth = pick('deep', 24);
      // a rock nose is short, so there the slope keeps its steepness and only its neighbours give way
      const back = easy.map((q, i) => { let b = q; for (let j = 0; j < n; j++) { const e = EASE * Math.abs(run[j] - run[i]); if (raw[j].rock > 0.5 && e < 8) b = Math.min(b, raw[j].back + e); } return b; });
      // where the road is level its ditch falls all the same: from the top of each cut both ways, until it lies so deep that a pipe would take it under the road
      for (let i = 0; !coarse && i < n;) { if (near[i] < -0.4) { i++; continue; } let j = i, top = i; while (j < n && near[j] >= -0.4) { if (edge[j] > edge[top]) top = j; j++; } if (edge[top] - Math.min(edge[i], edge[j - 1]) < 0.05) top = (i + j) >> 1;
        for (const s of [-1, 1]) for (let m = top + s, y = edge[top] - depth[top]; m >= i && m < j; m += s) { y = Math.min(edge[m] - depth[m], y - FALL * Math.abs(run[m] - run[m - s])); if (edge[m] - y > DITCH + 0.5) y = edge[m] - depth[m]; depth[m] = edge[m] - y; } i = j; }
      const sunk = eased(depth, 10), S = new Float64Array(n * M);
      for (let i = 0; i < n; i++) { const o = i * M, firm = Math.max(rock[i], 1 - dug[i]); S[o + EDGE] = edge[i]; S[o + FORE] = fore[i]; S[o + DEEP] = Math.max(coarse ? SHALLOW : 0.2, sunk[i]); S[o + WIDE] = mix(FLOOR, FLAT_FOOT, rock[i]); S[o + BACK] = back[i]; S[o + STEPB] = BENCH * step[i]; S[o + ROCK] = rock[i];
        S[o + SOFT] = mix(Math.max(3, tall[i] / 3) / (2 * back[i]), 0.15, firm);   // the rounding at the top of a cut, as a height: it comes to a third of the cut's height along the ground, 3 m at least
      }
      // where the work ends, from the edge outward, for its colour
      const outer = old.map((g, i) => { let d = 0, last = 4; for (; d <= FADE - half; d += 1) { const q = at(g, d); if (Math.abs(section(S, i * M, d, q, 0, 0) - q) > 0.05) last = d; } return last; }), out = eased(outer, 10), pale = eased(old.map((g) => (at(g, 4) > -0.4 ? 1 : 0.65)), 16);
      for (let i = 0; i < n; i++) { S[i * M + OUT] = out[i]; S[i * M + PALE] = pale[i];
        const [x, z] = R.p[i], [tx, tz] = tan[i], put = (v) => wants.push([x - tz * k * v, z + tx * k * v]), deep = !coarse || tall[i] > DEEP_CUT, fine = deep || !road.closed && Math.min(run[i], long - run[i]) < CLEAR[1] + grid; if (fine) cutAt[i] = 1;   // at an end only the narrow bed needs the finest grid: its middle asks
        if (k > 0) (coarse && !cutAt[i] ? rough.get(grid) : wants).push([x, z]); if (deep && i % 2 === 0) { put(half + fore[i] * S[i * M + DEEP]); put(half + Math.min(out[i], 34)); } }
      line.side.push(S);
    }
    for (let i = again; i + 1 < n - again; i++) { const a = R.p[i], b = R.p[i + 1], g = { line, i, ax: a[0], az: a[1], dx: b[0] - a[0], dz: b[1] - a[1], ux: tan[i][0], uz: tan[i][1], ex: tan[i + 1][0] - tan[i][0], ez: tan[i + 1][1] - tan[i][1] };
      for (let p = Math.floor((Math.min(a[0], b[0]) - RANGE) / BIN); p <= Math.floor((Math.max(a[0], b[0]) + RANGE) / BIN); p++) for (let q = Math.floor((Math.min(a[1], b[1]) - RANGE) / BIN); q <= Math.floor((Math.max(a[1], b[1]) + RANGE) / BIN); q++) { const c = key(p, q); if (!bins.has(c)) bins.set(c, []); bins.get(c).push(g); } }
    return line;
  }

  // a section's height at d m past the bed's edge, against that edge, where the ground is at g. n1 and n2 are noise: they move the slope above a ditch, never its floor
  function section(S, o, d, g, n1, n2) {
    const fall = -over(d) / S[o + FORE], foot = S[o + DEEP] * S[o + FORE] + ROUND / 2; if (d <= foot) return fall;
    const rock = S[o + ROCK], back = S[o + BACK]; let up = d - foot - S[o + WIDE], high = -S[o + DEEP];
    if (up > 0) { up = Math.max(0, up + Math.min(1, up / 4) * mix(0.9 * n1, 1.5 * n1 + 0.7 * n2, rock)); const bench = S[o + STEPB], rise = LIFT * back; high += (up > rise ? Math.max(rise, up - bench) : up) / back; }
    const ease = Math.min(1, (d - foot) / 3); return least(most(g, fall, 1 / S[o + FORE] + 1e-9), high, S[o + SOFT] * ease + 1e-9);   // the toe of a bank is rounded over 2 m
  }

  // THE PLACE ON THE LINE. Not the nearest point of a chain of straight pieces, which jumps along the road on a bend's inside, but where the line's own direction, turning evenly along
  // each piece, stands square to the way to (x, z). Neighbours share the direction at their joint, so place and distance run on without a break up to the bend's centre
  let G = null, T = 0, V = 0;
  function find(x, z, of = null) {
    G = null; const list = bins.get(key(Math.floor(x / BIN), Math.floor(z / BIN))); if (!list) return false; let best = RANGE;
    for (let m = 0; m < list.length; m++) { const g = list[m]; if (of && g.line !== of) continue; const px = x - g.ax, pz = z - g.az, a = px * g.ux + pz * g.uz; if (a < -1e-9) continue; const qx = px - g.dx, qz = pz - g.dz, b = qx * (g.ux + g.ex) + qz * (g.uz + g.ez); if (b > 1e-9) continue;
      // a + B t + C t^2 is a at 0 and b at 1, and falls through 0 between
      const C = -(g.dx * g.ex + g.dz * g.ez), B = b - a - C, D = Math.sqrt(Math.max(0, B * B - 4 * C * a)), t = a <= 0 ? 0 : clamp(2 * a / (D - B), 0, 1), tx = g.ux + t * g.ex, tz = g.uz + t * g.ez, v = ((pz - t * g.dz) * tx - (px - t * g.dx) * tz) / Math.hypot(tx, tz);
      if (Math.abs(v) < best) { best = Math.abs(v); G = g; T = t; V = v; } }
    return G !== null;
  }
  const own = new Float64Array(M), fill = () => { const S = G.line.side[V < 0 ? 0 : 1], a = G.i * M; for (let m = 0; m < M; m++) own[m] = S[a + m] + (S[a + M + m] - S[a + m]) * T; };
  // how much the work counts: all of it, but for the road's two ends, the far edge, and close to the centre of a bend, where every part of the bend is equally near
  const toEnd = () => { const { run, long, R } = G.line, s = mix(run[G.i], run[G.i + 1], T); return R.closed ? Infinity : R.runsOn ? s : Math.min(s, long - s); };   // runsOn: at its last point another road goes on in the same line, so nothing ends there
  const weight = () => { const { R, core } = G.line, end = toEnd(), beside = mix(1, ss(CLEAR[0], CLEAR[1], end), ss(0, 3, Math.abs(V) - core)), turn = R.bend ? V * mix(R.bend[G.i], R.bend[G.i + 1], T) : 0; return beside * ss(0, ENDS, end) * ss(RANGE, FADE, Math.abs(V)) * ss(0.92, 0.6, turn); };

  // WHERE TWO DUG ROADS MEET the ground is the work of both: first the one that goes on, then, on what that left, the one that ends there. That one begins at the edge
  // of the other's stones and has all its say GIVES m further out, so a bed that leans is not pulled down under its own tar.
  // Where the first filled the ground up the next may fill it further, but its ditch is not dug there: the trough at the foot of a bank left a hole 2.6 m deep beside the other's tar
  function shape(x, z, h) {
    const list = bins.get(key(Math.floor(x / BIN), Math.floor(z / BIN))); if (!list) return h; const one = list[0].line; if (list.every((g) => g.line === one)) return work(x, z, h, one);
    const near = []; for (const line of new Set(list.map((g) => g.line))) if (find(x, z, line)) near.push([toEnd(), line]);
    const natural = h; let say = 1; for (const [end, line] of near.sort((a, b) => b[0] - a[0])) { const was = h, filled = ss(0, 0.5, was - natural); h = work(x, z, h, line, end < 2 * line.half + GIVES ? say : 1); find(x, z, line); if (filled > 0 && h < was) h = mix(h, was, filled * ss(line.half, line.half + 2, Math.abs(V))); const edge = line.R.w / 2 + (line.R.gravel || 0) + 0.5; say = Math.min(say, ss(edge, edge + GIVES, Math.abs(V))); } return h;
  }
  function work(x, z, h, line, say = 1) {
    if (!find(x, z, line)) return h; const w = weight() * say; if (w <= 0) return h; const { R, half } = G.line, d = Math.abs(V) - half; let y;
    if (d <= 0) y = mix(R.y[G.i], R.y[G.i + 1], T) + fallAt(mix(R.lean[G.i], R.lean[G.i + 1], T), V) - sink;
    else { fill(); const e = own[EDGE], g = h - e, q = section(own, 0, d, g, noise(x / 13 + 5, z / 13), noise(x / 4.7, z / 4.7 + 3)); if (q === g) return h; y = e + q; }
    return w >= 1 ? y : mix(h, y, w);
  }
  const reach = (x, z) => (find(x, z) ? Math.abs(V) : Infinity);
  const cover = (x, z) => { if (!find(x, z)) return 0; const { run, long, R } = G.line, w = weight() * (R.runsOn ? ss(0, 60, long - mix(run[G.i], run[G.i + 1], T)) : 1); if (w <= 0) return 0; const d = Math.abs(V) - G.line.half; if (d <= 0) return w; fill(); const strip = ss(7, 3, d), dug = own[PALE] * ss(own[OUT] + 1.5, own[OUT] - 1.5, d + 0.8 * noise(x / 6, z / 6)); return w * Math.max(strip, dug); };
  return { shape, reach, wants, rough: [...rough], cover };
}
module.exports = { makeEarthwork, RANGE };
