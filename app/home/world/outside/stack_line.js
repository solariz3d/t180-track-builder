// app/home/world/outside/stack_line.js: A ROAD LAID AS A STACK OF LEGS UP A WALL, with a hairpin between two (outside/westrim_line.js). Pure, no imports; tools/land/stack.cjs cuts the rock to it.
const mix = (a, b, t) => a + (b - a) * t;
const TURN = 5, FULL = 0.075;   // a hairpin's grade, per cent; the most a road leans (outside/roadline.js has the same)
// THE KIT: any stack of legs is laid this way, so a second wall has no second copy of it (outside/westrim_line.js).
//   stackLine({ legs, place, turn, foot, top, lead?, bends? }, { curve, even, runs }) -> { p, y, bend, lean, fan, top, hold, turn }, one of each for every point
//     legs     [{ via: [[r, v], ...], grade, fan, top, hold, plain }], each but via one number for the leg or one for each point, in the wall's own frame [r along it, v up it]. A leg may also say  turn: the radius of the hairpin at its end, if not the stack's;
//              wide: for each point, how many times a hairpin's extra width its bed is wider there (a place to stop or to turn round)
//     place    (r, v) -> [x, z], that frame in the world        turn   a hairpin's radius, m        foot, top   the road's first and last height
//     lead     [x, z] the road leaves from before its first leg, on a fan        bends   a hairpin's grade, per cent, if not TURN
//     free     true: a hairpin runs from a leg's last point to the next leg's first, wherever that lies, and not `2 * turn` further up the frame
export function stackLine({ legs, place, turn, foot, top, lead, bends = TURN, free = false }, { curve, even, runs }) {
  const q = [], last = legs.length - 1, of = (v, i) => (Array.isArray(v) ? v[i] : v || 0);   // q: [x, z, grade, fan, top, hold, wide]
  if (lead) q.push([lead[0], lead[1], 0.3, 1, 0, 0, 0]);
  legs.forEach((leg, k) => {
    const n = leg.via.length - 1, T = leg.turn || turn, at = (name, u) => { const i = Math.min(n - 1, Math.max(0, Math.floor(u))), t = Math.min(1, Math.max(0, u - i)); return mix(of(leg[name], i), of(leg[name], i + 1), t); };
    // the third number counts the points given, so each point laid knows between which two it lies
    for (const [r, v, u] of curve(leg.via.map((p, i) => [...p, i]), 6)) { const t = u / n, give = leg.plain ? 0 : Math.sin(Math.PI * t) * (3 * Math.sin(r / 71 + 0.6 * k) + 1.5 * Math.sin(r / 31 + k));   // a leg gives with the rock, never at a turn
      q.push([...place(r, v + give), at('grade', u), at('fan', u), at('top', u), at('hold', u), at('wide', u)]); }
    if (k < last && !free) { const [r1, v1] = leg.via[n], g = r1 > leg.via[n - 1][0] ? 1 : -1; for (let i = 1; i < 18; i++) { const t = Math.PI * i / 18; q.push([...place(r1 + g * T * Math.sin(t), v1 + T - T * Math.cos(t)), bends, of(leg.fan, n), 0, of(leg.hold, n), 0]); } }
    // free: the half circle stands on the line from this leg's last point to the next leg's first, wherever those are, and bulges the way the road was going
    if (k < last && free) { const a = leg.via[n], b = legs[k + 1].via[0], c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], R = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, u = [(a[0] - c[0]) / R, (a[1] - c[1]) / R], d = [a[0] - leg.via[n - 1][0], a[1] - leg.via[n - 1][1]], side = -u[1] * d[0] + u[0] * d[1] < 0 ? -1 : 1, w = [-u[1] * side, u[0] * side];
      for (let i = 1; i < 18; i++) { const t = Math.PI * i / 18; q.push([...place(c[0] + R * (u[0] * Math.cos(t) + w[0] * Math.sin(t)), c[1] + R * (u[1] * Math.cos(t) + w[1] * Math.sin(t))), bends, of(leg.fan, n), 0, of(leg.hold, n), 0]); } }
  });
  const p = even(q.map((v) => [v[0], v[1]]), 4, 2), s = runs(p), u = runs(q.map((v) => [v[0], v[1]])), L = s[s.length - 1], M = u[u.length - 1], N = p.length; let j = 0;
  const laid = s.map((d) => { const e = d * M / L; while (j < u.length - 2 && u[j + 1] < e) j++; const t = Math.min(1, Math.max(0, (e - u[j]) / (u[j + 1] - u[j] || 1))); return [2, 3, 4, 5, 6].map((c) => mix(q[j][c], q[j + 1][c], t)); });
  const mean = (a, m) => a.map((_, i) => { let sum = 0, c = 0; for (let o = -m; o <= m; o++) if (a[i + o] !== undefined) { sum += a[i + o]; c++; } return sum / c; });
  // no corner in the grade: the mean over 20 m each way. Then the heights, fitted so the road ends at `top`
  const grade = mean(laid.map((v) => v[0]), 5), rise = [0]; for (let i = 1; i < N; i++) rise.push(rise[i - 1] + 0.5 * (grade[i] + grade[i - 1]) * (s[i] - s[i - 1]));
  const y = rise.map((v) => foot + (top - foot) * v / rise[N - 1]);
  const raw = p.map((b, i) => { if (!i || i === N - 1) return 0; const a = p[i - 1], c = p[i + 1], l1 = s[i] - s[i - 1], l2 = s[i + 1] - s[i]; return ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) / (l1 * l2) / (0.5 * (l1 + l2)); });
  const bend = mean(raw, 2), lean = mean(bend.map((b) => -Math.sign(b) * FULL * Math.min(1, Math.max(0, (Math.abs(b) - 1 / 600) / (1 / 60 - 1 / 600)))), 7);   // the lean runs in over some 55 m
  const wide = mean(laid.map((v) => v[4]), 5);
  return { p, y, bend, lean, fan: mean(laid.map((v) => v[1]), 5), top: mean(laid.map((v) => v[2]), 5), hold: mean(laid.map((v) => v[3]), 5), turn: mean(bend.map((b) => (Math.abs(b) > 1 / 40 ? 1 : 0)), 6).map((v, i) => Math.max(v, wide[i])) };
}
