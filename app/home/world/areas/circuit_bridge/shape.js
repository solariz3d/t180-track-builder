// app/home/world/areas/circuit_bridge/shape.js: THE SHAPE OF THE BRIDGE THE RACE CIRCUIT CROSSES ITSELF ON: a riveted steel arch of about 1930 under its deck, the space between arch and deck filled
// with a lattice, both feet in the rock of the cutting. Two such trusses stand side by side, braced across, and the road below runs between their feet: from down there the whole of the ironwork is overhead.
// Sums and a mesher's calls only, no imports: node reads it for the checks.
//
//   sizesOf(place)                   what depends on the place: place.span (foot to foot), place.end (half the deck), place.drop (the feet under the tar), place.grade (the road's fall along it)
//   archAt(size, z)                  the arch's own line at z, under the tar
//   await shapeOf(m, size, { lite, cast, rest })   puts it into a Mesher (../aqueduct/mesh.js). lite: the same outline for afar. rest: awaited between pieces. cast: only the concrete and the rail on the
//                                    parapet, for the near version, whose ironwork is made in Blender (tools/blender/props_spans/spans.py, iron(), by these same sizes: change both together)
//
// The frame: the origin is the middle of the crossing ON the tar (y 0), z along the road, x across it. The same on both sides and at both ends, but for the road's fall, which all of it follows.
export const SPAN = 62, END = 51, DROP = 15;        // m
export const WAY = 6.7, SLAB = -0.21;               // m: half the way between the parapets, so the race circuit's tar goes from wall to wall, and the slab's top, under the edges of the tar's crown
export const TRUSS = { x: 4.8, top: -1.55, crown: -3.95, panels: 12 };   // m: how far each truss stands off the middle; the chord under the deck; the arch at its crown; how many panels from foot to foot
const STEEL = 'painted', CAST = 'concrete', EDGE = WAY + 0.5, FACE = 43.4;   // FACE: where the abutment begins and the last girder lies on it

export function sizesOf(place = {}) {
  const span = place.span ?? SPAN, end = place.end ?? END, drop = place.drop ?? DROP, grade = place.grade ?? 0, half = span / 2;
  if (!(span >= 40 && span <= 80 && end > FACE + 2 && end < 90 && drop > 8 && drop < 30 && Math.abs(grade) < 0.05)) throw new Error(`circuit bridge: cannot be built with a span of ${span}, a deck of ${end} to each side, a drop of ${drop} and a fall of ${grade}`);
  return { span, half, end, drop, grade, step: span / TRUSS.panels, wide: 2 * (EDGE + 2.4), long: 2 * (end + 1) };
}
export const archAt = ({ half, drop }, z) => TRUSS.crown - (drop + TRUSS.crown) * (z / half) ** 2;

// a straight bar from a to b: w across, h the other way. Its faces look outward; o: masks as the mesher has them, and caps for its two ends
function bar(m, name, a, b, w, h, { caps = false, ...o } = {}) {
  const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d); if (l < 0.01) return; for (let i = 0; i < 3; i++) d[i] /= l; const ref = Math.abs(d[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1], k = ref[0] * d[0] + ref[1] * d[1] + ref[2] * d[2];
  let u = ref.map((v, i) => v - d[i] * k); const n = Math.hypot(...u); u = u.map((v) => v / n); const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const at = (p) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => p.map((q, i) => q + u[i] * s * w / 2 + v[i] * t * h / 2)), A = at(a), B = at(b); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.quad(name, A[i], A[j], B[j], B[i], o); }
  if (caps) { m.quad(name, A[3], A[2], A[1], A[0], o); m.quad(name, B[0], B[1], B[2], B[3], o); }
}
// two flats with a lattice of thin bars between them, as such posts were riveted: light comes through. In the plane that runs across the bridge
function laced(m, a, b, w, o) {
  const l = Math.hypot(...b.map((v, i) => v - a[i])), n = Math.max(2, Math.round(l / 0.85)), at = (t, s) => a.map((v, i) => v + (b[i] - v) * t + (i === 0 ? s * w / 2 : 0));
  for (const s of [-1, 1]) bar(m, STEEL, at(0, s), at(1, s), 0.09, 0.36, o); for (let i = 0; i < n; i++) for (const s of i % 2 ? [-1] : [1]) bar(m, STEEL, at(i / n, s), at((i + 1) / n, -s), 0.05, 0.07, o);
}
const plate = (m, x, y, z, w, h, o) => m.box(STEEL, [x, y, z], [0.05, h, w], { g: 0.35, ...o });

export async function shapeOf(m, size, { lite = false, cast = false, rest = async () => {} } = {}) {
  const { half, end, step, drop } = size, N = TRUSS.panels, zs = Array.from({ length: N + 1 }, (_, i) => -half + step * i), top = TRUSS.top, low = (z) => archAt(size, z), wet = 0.14, under = { r: 0.62, g: 0.06, b: wet };
  // ---- the two trusses: the arch, the chord under the deck, a post at every panel, a slanting bar in each that falls toward the middle ----
  if (!cast) for (const s of [-1, 1]) { const x = s * TRUSS.x, P = (i, up) => [x, up ? top : low(zs[i]), zs[i]];
    for (let i = 0; i < N; i++) { bar(m, STEEL, P(i, false), P(i + 1, false), 0.62, 0.78, { r: 0.85, g: 0.22, b: wet }); bar(m, STEEL, P(i, true), P(i + 1, true), 0.5, 0.52, under);
      const [a, b] = zs[i] + step / 2 < 0 ? [P(i, true), P(i + 1, false)] : [P(i, false), P(i + 1, true)]; bar(m, STEEL, a, b, lite ? 0.36 : 0.32, lite ? 0.3 : 0.26, { ...under, r: 0.75 }); }
    for (let i = 0; i <= N; i++) { const a = P(i, false), b = P(i, true); if (lite) bar(m, STEEL, a, b, 0.4, 0.3, under); else if (i === 0 || i === N) bar(m, STEEL, a, b, 0.62, 0.62, { ...under, r: 0.8, g: 0.2 }); else laced(m, a, b, 0.46, { ...under, r: 0.75 });
      if (!lite) for (const k of [-1, 1]) { plate(m, x + k * 0.34, a[1] + 0.18, a[2], 1.25, 1.15, { r: 0.8, b: 0.4 }); plate(m, x + k * 0.29, top - 0.1, b[2], 1.15, 0.85, { r: 0.6, b: 0.3 }); } }
    await rest(); }
  // ---- across: a strut at each foot of a post, a cross in the plane of the arch between them, and one between the posts where they are tall enough ----
  const X = TRUSS.x - 0.28; if (!cast) for (let i = 0; i <= N; i++) { const z = zs[i], y = low(z), tall = top - y; bar(m, STEEL, [-X, y, z], [X, y, z], 0.34, lite ? 0.36 : 0.42, under);
    if (tall > 4.2) for (const s of [-1, 1]) bar(m, STEEL, [-s * X, y + 0.4, z + s * 0.09], [s * X, top - 0.4, z + s * 0.09], 0.16, 0.2, under);
    if (i < N && !lite) for (const s of [-1, 1]) bar(m, STEEL, [-s * X, y + s * 0.1, z], [s * X, low(zs[i + 1]) + s * 0.1, zs[i + 1]], 0.18, 0.18, under); } await rest();
  // ---- the feet: a pin in a cast shoe, on a block of concrete let into the rock ----
  for (const e of [-1, 1]) { for (const s of [-1, 1]) { const x = s * TRUSS.x, z = e * half; m.box(CAST, [x, -drop - 0.75, e * (half + 2.2)], [2.3, 2.1, 3.6], { skip: 'b', r: 0.85, g: 0.3, b: 0.4 });
      // the block goes down the face of the rock in courses, each a hand broader than the one on it, so it never hangs out over the cutting
      for (const [w, d, y0, y1] of [[2.9, 4.4, -0.4, -2.6], [3.4, 5.0, -2.6, -5.6], [3.9, 5.6, -5.6, -13]]) m.box(CAST, [x, -drop + (y0 + y1) / 2, e * (half + 2.2)], [w, y0 - y1, d], { skip: 'b', r: 0.85, g: 0.35, b: 0.4 });
      if (!lite && !cast) { bar(m, STEEL, [x - 0.55, -drop, z], [x + 0.55, -drop, z], 0.44, 0.44, { caps: true, g: 0.5 }); for (const k of [-0.42, 0.42]) m.box(STEEL, [x + k, -drop - 0.1, z + e * 0.35], [0.09, 1.1, 1.3], { g: 0.4, b: 0.45 }); } }
    m.box(CAST, [0, -drop - 3.9, e * (half + 2.1)], [2 * TRUSS.x - 3, 3.4, 3.2], { r: 0.75, g: 0.2, b: 0.3 }); } await rest();
  // ---- the deck: beams across at every post, out past the trusses on brackets; beams along; a slab ----
  const beams = [...zs]; for (const e of [-1, 1]) for (let z = half + step; z < FACE - 1; z += step) beams.push(e * z);
  if (!cast) for (const z of beams) { m.box(STEEL, [0, -0.93, z], [2 * TRUSS.x + 0.5, 0.86, 0.3], { r: 0.45, g: 0.05, b: 0.15 }); for (const s of [-1, 1]) { const q = [[TRUSS.x, -1.36], [EDGE - 0.2, -0.72], [EDGE - 0.2, -0.38], [TRUSS.x, -0.38]].map(([a, y]) => [s * a, y]), f = (d) => q.map(([a, y]) => [a, y, z + d]), A = f(0.1), B = f(-0.1), o = { r: 0.7, g: 0.2, b: 0.3 };   // a bracket, thinner to its end
      if (s > 0) { m.quad(STEEL, ...A, o); m.quad(STEEL, ...B.reverse(), o); B.reverse(); m.quad(STEEL, B[0], B[1], A[1], A[0], o); } else { m.quad(STEEL, ...A.reverse(), o); A.reverse(); m.quad(STEEL, ...B, o); m.quad(STEEL, A[0], A[1], B[1], B[0], o); } } }
  if (!lite && !cast) for (const x of [-6.6, -3.2, -1.6, 0, 1.6, 3.2, 6.6]) m.box(STEEL, [x, -0.6, 0], [0.22, 0.5, 2 * FACE], { skip: 'fkt', r: 0.45, g: 0, b: 0.12 });
  if (!cast) for (const s of [-1, 1]) for (const e of [-1, 1]) { const a = e * half, b = e * (FACE + 1.2), z = (a + b) / 2, l = Math.abs(b - a); m.box(STEEL, [s * TRUSS.x, -1.9, z], [0.34, 1.5, l], { r: 0.8, g: 0.12, b: 0.4 }); if (!lite) { for (const y of [-1.2, -2.62]) m.box(STEEL, [s * TRUSS.x, y, z], [0.56, 0.08, l], { g: 0.3, b: 0.3 }); for (let t = 1; t < l; t += 1.7) for (const k of [-1, 1]) m.box(STEEL, [s * TRUSS.x + k * 0.21, -1.9, a + e * t], [0.1, 1.36, 0.09], { r: 0.75, g: 0.25, b: 0.35 }); } }
  await rest();
  const cuts = lite ? [-end, end] : Array.from({ length: 21 }, (_, i) => -end + 2 * end * i / 20); for (let i = 0; i + 1 < cuts.length; i++) { const z = (cuts[i] + cuts[i + 1]) / 2, l = cuts[i + 1] - cuts[i] - (lite ? 0 : 0.02), run = lite ? 0.5 : 0.34 + 0.4 * Math.abs(Math.sin(i * 2.7 + 1));
    m.box(CAST, [0, SLAB - 0.15, z], [2 * EDGE, 0.3, l], { skip: 'fk', r: 1, g: 0.2, b: 0.2 }); for (const s of [-1, 1]) { const x = s * (EDGE - 0.22); m.box(CAST, [x, 0.27, z], [0.36, 0.66, l], { skip: 'fkb', g: 0.4, b: run }); m.box(CAST, [x + s * 0.24, -0.3, z], [0.12, 0.62, l], { skip: 'fk', g: 0.35, b: run }); } }   // a solid foot to the parapet that a wheel can lean on, and the cast edge outside it
  // ---- the rail on the parapet: posts and two steel tubes ----
  for (const s of [-1, 1]) { const x = s * (EDGE - 0.22); for (const y of [0.84, 1.12]) bar(m, STEEL, [x, y, -end + 0.4], [x, y, end - 0.4], 0.09, 0.09, { g: 0.45 }); if (!lite) for (let z = -end + 0.5; z < end; z += step / 2) m.box(STEEL, [x, 0.87, z], [0.12, 0.56, 0.14], { skip: 'b', g: 0.5, b: 0.3 }); } await rest();
  // ---- the ends: the wall the girders lie on, wings that step down into the ground, and a stepped pylon at each corner ----
  for (const e of [-1, 1]) { const z = (a, b) => [e * (a + b) / 2, Math.abs(b - a)], [cz, d] = z(FACE, end + 0.6); m.box(CAST, [0, -5.9, cz], [2 * EDGE - 0.4, 11, d], { skip: 'tb', r: 0.8, g: 0.2, b: 0.55 }); m.box(CAST, [0, -3.1, e * (FACE - 0.5)], [2 * EDGE - 0.9, 1.1, 1.1], { r: 0.7, g: 0.3, b: 0.6 });
    for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) m.box(CAST, [s * (EDGE + 0.9 + 1.2 * i), -0.6 - 1.15 * i - 4, e * (FACE + 1.5 + 1.9 * i)], [2.2, 8, 0.7], { yaw: -s * e * 0.96, skip: 'b', r: 0.9, g: 0.35, b: 0.55 });
      const px = s * (EDGE + 0.75), pz = e * (FACE + 1.1); let from = -2.4; for (const [w, k, y] of lite ? [[1.7, 2.7, 1.9], [1.25, 2.1, 5]] : [[1.9, 3, 0.5], [1.7, 2.7, 1.9], [1.4, 2.3, 3.7], [1.16, 1.96, 4.7], [1.3, 2.1, 4.88], [0.8, 1.5, 5.25]]) { m.box(CAST, [px, (from + y) / 2, pz], [w, y - from, k], { skip: 'b', g: 0.4, b: 0.35 }); from = y; }
      if (!lite) for (const o of [-0.42, 0, 0.42]) { m.box(CAST, [px + o, 2.55, pz - e * 1.17], [0.17, 3.1, 0.12], { g: 0.6, b: 0.2 }); m.box(CAST, [px + s * 0.72, 2.55, pz + o * 1.7], [0.12, 3.1, 0.2], { g: 0.6, b: 0.2 }); } } }
  // the whole of it follows the road's fall
  for (const set of m.sets.values()) for (let i = 0; i < set.p.length; i += 3) set.p[i + 1] += size.grade * set.p[i + 2];
  return m;
}
