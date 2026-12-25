// app/home/world/kit/wood.js: WOOD THAT GREW: one skin over a whole limb, and a limb that comes out of its parent. Every tree of the world has its trunk and limbs from here.
// Numbers in, numbers out: no GPU, node reads it.
//
//   skin(path, { sides, closed })   one body along path [[x, y, z, r], ...]: -> { p, n, u, ix, tris }, flat arrays: places, normals, uv in metres (round it, along it), corners
//   from(at, R, rest)               the path of a limb that leaves a parent: it begins on the parent's own axis, at a place `at` where the parent is R thick, wide and hidden in it, and
//                                   comes out of its side with a swollen foot. rest: the limb's own path from there on
//   carry(limb, out)                a branching thing as paths. limb: { at: [x, y, z], r, path, kids: [limb] }, on: which of the kids is the limb itself going on (else 0). out(path, depth)
//                                   is told each path: the first limb and all it goes on as, then what forks off it, each from inside its parent
//   weigh(skins)                    how many triangles
//
// WHERE WOOD MEETS WOOD, read off photographs of an olive, a Joshua tree and a date palm:
//   a bend            one skin: the ring at the bend stands across both ways and is stretched over it, so the limb is as thick there as beside it. No wedge is open
//   a fork            one limb goes on through it as the same skin and the other comes out of its side. Two never begin at a point
//   a limb's foot     inside its parent, with a collar that narrows over a little more than its own thickness
//   an end            closed, drawn out to a point: it lies in leaves
//   a palm's neck     the trunk widens under the crown, wrapped in fibre, and goes on as the heart of the crown, one line from one to the other; each stalk begins inside it, broad and
//                     brown, and is a hand's breadth out before it is narrow and green (areas/farms/plants.js, areas/nuclear/green.js)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, along = (a, d, k) => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];

export function skin(path, { sides = 6, closed = true } = {}) {
  const N = path.length; if (N < 2) throw new Error('wood: a limb needs two places at least');
  const way = []; for (let j = 1; j < N; j++) { const d = sub(path[j], path[j - 1]); if (!(Math.hypot(...d) > 1e-6)) throw new Error(`wood: a limb stands still at its place ${j}`); way.push(unit(d)); }
  const p = [], n = [], u = [], ix = []; let X = null, s = 0;
  for (let j = 0; j < N; j++) {
    const a = way[Math.max(0, j - 1)], b = way[Math.min(N - 2, j)], t = unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]), half = Math.max(0.55, dot(t, a)), over = sub(b, a), bend = Math.hypot(...over) > 1e-6 ? unit(along(over, t, -dot(over, t))) : null;
    if (!X) X = Math.abs(t[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0]; X = unit(along(X, t, -dot(X, t)));   // carried along the limb, so the skin does not twist
    const Z = cross(t, X), r = path[j][3]; if (j) s += Math.hypot(...sub(path[j], path[j - 1]));
    for (let i = 0; i <= sides; i++) { const w = i / sides * 2 * Math.PI, c = Math.cos(w), q = Math.sin(w), m = [X[0] * c + Z[0] * q, X[1] * c + Z[1] * q, X[2] * c + Z[2] * q], out = bend ? along(m, bend, dot(m, bend) * (1 / half - 1)) : m; p.push(...along(path[j], out, r)); n.push(...m); u.push(w * r, s); }
    if (j) for (let i = 0, o = (j - 1) * (sides + 1); i < sides; i++) ix.push(o + i, o + i + 1, o + i + sides + 2, o + i, o + i + sides + 2, o + i + sides + 1); }
  if (closed) { const d = way[N - 2], r = path[N - 1][3], o = (N - 1) * (sides + 1), k = p.length / 3; p.push(...along(path[N - 1], d, r * 1.3)); n.push(...d); u.push(Math.PI * r, s + r * 1.3); for (let i = 0; i < sides; i++) ix.push(o + i, o + i + 1, k); }
  return { p, n, u, ix, tris: ix.length / 3 };
}

export function from(at, R, rest) {
  const r = rest[0][3], d = sub(rest[0], at), l = Math.hypot(...d), reach = Math.min(R + 1.2 * r, l * 0.6), e = unit(d);
  return [[...at.slice(0, 3), Math.min(1.5 * r, 0.9 * R)], [...along(at, e, reach), r * 1.1], ...rest];
}

export function carry(limb, out, path = limb.path, depth = 0) {
  const line = [...path], off = []; let l = limb;
  while (l.kids && l.kids.length) { const on = l.on || 0, end = line[line.length - 1]; l.kids.forEach((k, i) => { if (i !== on) off.push([end, k]); }); l = l.kids[on]; line.push(...l.path); }
  out(line, depth); for (const [end, k] of off) carry(k, out, from(end, end[3], k.path), depth + 1);
}

export const weigh = (skins) => skins.reduce((s, k) => s + k.tris, 0);
