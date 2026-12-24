// app/home/world/roadside/ring/cars_plain.js: THE PLAIN CAR: a low, long coupe of our own, drawn here in code, that stands in the loop where a car is not installed. A body lofted
// from sections along its length, with room cut for the wheels, a glass bubble, a fin on the tail and four closed wheels. Pure: no imports, no GPU.
//
//   plainCar()    { near, far, wheels: [[x, z] x 4: left front, right front, left rear, right rear], size: { long, wide, high } }
//                 near, far = { position, normal, extra, index }: plain arrays. extra = [kind, how much sky it sees]: kind 0 the white stone (body), 2 the black (bubble, tyres)
//                 metres, life size: x to the car's left, y up, z forward; the tyres stand on y = 0, the origin is midway between the axles
const WHITE = 0, BLACK = 2, OPEN = 1, UNDER = 0.45;
const AXLE = 1.6, TRACK = 0.95, TYRE = { r: 0.39, half: 0.17 }, INNER = 0.74;   // half the wheelbase, half the track, a tyre, and the arch's inner wall
const WHEELS = [[TRACK, AXLE], [-TRACK, AXLE], [TRACK, -AXLE], [-TRACK, -AXLE]];

// the body's sections, front to back: [z, half width, floor, top of the wheel's room, height of the widest line, of the shoulder, of the deck half way in, of the deck's middle]
const BODY = [
  [2.85, 0.42, 0.24, 0.24, 0.34, 0.40, 0.43, 0.44], [2.76, 0.66, 0.19, 0.19, 0.34, 0.46, 0.50, 0.51], [2.50, 0.95, 0.15, 0.15, 0.38, 0.56, 0.60, 0.61],
  [2.10, 1.12, 0.14, 0.14, 0.46, 0.74, 0.70, 0.69], [2.06, 1.13, 0.14, 0.39, 0.50, 0.77, 0.71, 0.70], [1.90, 1.14, 0.14, 0.739, 0.80, 0.91, 0.78, 0.75], [1.60, 1.15, 0.14, 0.85, 0.89, 0.97, 0.82, 0.79],
  [1.30, 1.14, 0.14, 0.739, 0.80, 0.92, 0.83, 0.80], [1.14, 1.12, 0.14, 0.39, 0.55, 0.84, 0.81, 0.80], [1.10, 1.11, 0.14, 0.14, 0.50, 0.82, 0.81, 0.80],
  [0.50, 1.04, 0.14, 0.14, 0.45, 0.72, 0.80, 0.82], [-0.30, 1.02, 0.14, 0.14, 0.45, 0.74, 0.84, 0.86],
  [-1.10, 1.10, 0.14, 0.14, 0.50, 0.86, 0.88, 0.88], [-1.14, 1.11, 0.14, 0.39, 0.55, 0.88, 0.88, 0.88], [-1.30, 1.14, 0.14, 0.739, 0.80, 0.96, 0.90, 0.89], [-1.60, 1.15, 0.14, 0.85, 0.90, 1.00, 0.92, 0.90],
  [-1.90, 1.14, 0.15, 0.739, 0.80, 0.98, 0.90, 0.88], [-2.06, 1.11, 0.16, 0.39, 0.60, 0.94, 0.88, 0.85], [-2.10, 1.10, 0.16, 0.16, 0.55, 0.92, 0.87, 0.84],
  [-2.50, 0.98, 0.24, 0.24, 0.55, 0.82, 0.80, 0.78], [-2.75, 0.80, 0.34, 0.34, 0.54, 0.70, 0.72, 0.71],
];
// the far body's: [z, half width, floor, widest line, shoulder, deck's middle]. It has no room for the wheels, so it is narrower than the tyres and they stand out of its sides
const BODY_FAR = [[2.85, 0.45, 0.22, 0.36, 0.44, 0.45], [1.70, 1.06, 0.14, 0.50, 0.92, 0.80], [-1.70, 1.06, 0.16, 0.50, 0.98, 0.89], [-2.75, 0.80, 0.34, 0.54, 0.72, 0.71]];
// the bubble's: [z, half width at its foot, top]. Its foot and both its ends are inside the body
const FOOT = 0.70, GLASS = [[0.95, 0.15, 0.78], [0.60, 0.42, 1.02], [0.15, 0.54, 1.19], [-0.30, 0.56, 1.25], [-0.90, 0.48, 1.19], [-1.50, 0.25, 0.98], [-1.85, 0.08, 0.84]];
const GLASS_FAR = [[0.95, 0, 0.78], [0.05, 0.54, 1.22], [-0.70, 0.52, 1.23], [-1.85, 0, 0.84]];
const FIN = [[-1.55, 0.80], [-2.60, 0.64], [-2.72, 1.13], [-2.36, 1.15]];   // [z, y], its foot inside the tail

// ---- a part is a list of faces { p: three points, kind, sky }. Every ring of points runs from below, by the car's left, over the top: that and front to back decide which side is out ----
const cross = (a, b, c) => { const e = b.map((x, k) => x - a[k]), g = c.map((x, k) => x - a[k]); return [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; };
const face = (part, a, b, c, kind, sky) => { if (Math.hypot(...cross(a, b, c)) > 1e-7) part.push({ p: [a, b, c], kind, sky }); };
function loft(part, rings, kind, sky) {   // the right half's quads are cut the other way, so the two halves mirror each other
  for (let i = 1; i < rings.length; i++) { const A = rings[i - 1], C = rings[i], n = A.length - 1;
    for (let j = 0; j < n; j++) { const a = A[j], b = A[j + 1], c = C[j], d = C[j + 1], s = sky(j); if (j < n / 2) { face(part, a, c, b, kind, s); face(part, b, c, d, kind, s); } else { face(part, a, c, d, kind, s); face(part, a, d, b, kind, s); } } }
}
const mirror = (half) => [...half, ...half.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z])];   // from the left half, ending on the middle line, the whole ring

function bodyNear() {
  const part = [], rings = BODY.map(([z, w, floor, arch, wide, shoulder, deck, mid]) => { const x = Math.min(INNER, w * 0.7); return mirror([[0, floor, z], [x, floor, z], [x, arch, z], [w * 0.97, arch, z], [w, wide, z], [w * 0.86, shoulder, z], [w * 0.45, deck, z], [0, mid, z]]); });
  loft(part, rings, WHITE, (j) => (Math.min(j, 13 - j) < 3 ? UNDER : OPEN));
  for (const [ring, front] of [[rings[0], true], [rings[rings.length - 1], false]]) { const m = [0, (ring[0][1] + ring[7][1]) / 2, ring[0][2]]; for (let j = 0; j < 14; j++) face(part, m, ring[front ? j : j + 1], ring[front ? j + 1 : j], WHITE, OPEN); }
  return part;
}
function bodyFar() {
  const part = [], rings = BODY_FAR.map(([z, w, floor, wide, shoulder, mid]) => mirror([[w * 0.9, floor, z], [w, wide, z], [w * 0.86, shoulder, z], [0, mid, z]]));
  loft(part, rings.map((r) => [...r, r[0]]), WHITE, (j) => (j === 6 ? UNDER : OPEN));
  for (const [ring, front] of [[rings[0], true], [rings[3], false]]) for (let j = 1; j < 6; j++) face(part, ring[0], ring[front ? j : j + 1], ring[front ? j + 1 : j], WHITE, OPEN);
  return part;
}
function glass(sections, n) {
  const part = [], arc = ([z, w, top]) => mirror(Array.from({ length: n / 2 + 1 }, (_, j) => { const t = Math.PI * j / n; return [j === n / 2 ? 0 : w * Math.cos(t), w ? FOOT + (top - FOOT) * Math.sin(t) : top, z]; }));
  loft(part, sections.map(arc), BLACK, () => OPEN); return part;
}
function wheel([x, z], sides) {   // a corner of it stands on the ground
  const part = [], at = (j, s) => { const t = 2 * Math.PI * (j % sides) / sides; return [x + s * TYRE.half, TYRE.r - TYRE.r * Math.cos(t), z + TYRE.r * Math.sin(t)]; };
  for (let j = 0; j < sides; j++) { const a = at(j, -1), b = at(j + 1, -1), c = at(j, 1), d = at(j + 1, 1); face(part, a, c, b, BLACK, UNDER); face(part, b, c, d, BLACK, UNDER); }
  for (const s of [-1, 1]) for (let j = 1; j < sides - 1; j++) { const o = at(0, s), a = at(j, s), b = at(j + 1, s); face(part, o, ...(s > 0 ? [b, a] : [a, b]), BLACK, s * x > 0 ? OPEN : UNDER); }
  return part;
}
function finNear() {
  const part = [], h = 0.035, L = FIN.map(([z, y]) => [h, y, z]), R = FIN.map(([z, y]) => [-h, y, z]);
  for (let k = 2; k < 4; k++) { face(part, L[0], L[k - 1], L[k], WHITE, OPEN); face(part, R[0], R[k], R[k - 1], WHITE, OPEN); }
  for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; face(part, L[k], R[k], L[m], WHITE, OPEN); face(part, L[m], R[k], R[m], WHITE, OPEN); }
  return part;
}
function finFar() { const part = [], at = (x, k) => [x, FIN[k][1], FIN[k][0]]; face(part, at(0.02, 0), at(0.02, 1), at(0.02, 2), WHITE, OPEN); face(part, at(-0.02, 0), at(-0.02, 2), at(-0.02, 1), WHITE, OPEN); return part; }

// ---- the parts into arrays: a point's normal is the sum of those faces of its part round it that turn from its own by less than `crease`: round where the car is round, sharp at its edges ----
function baked(parts, crease) {
  const position = [], normal = [], extra = [], index = [], least = Math.cos(crease * Math.PI / 180), name = (p) => p.map((x) => Math.round(x * 1e5)).join();
  for (const part of parts) {
    const round = new Map(), made = new Map();
    for (const f of part) { f.n = cross(...f.p); const l = Math.hypot(...f.n); f.u = f.n.map((x) => x / l); for (const p of f.p) { const k = name(p); if (!round.has(k)) round.set(k, []); round.get(k).push(f); } }
    for (const f of part) for (const p of f.p) {
      const sum = [0, 0, 0]; for (const g of round.get(name(p))) if (g === f || g.u[0] * f.u[0] + g.u[1] * f.u[1] + g.u[2] * f.u[2] > least) for (let k = 0; k < 3; k++) sum[k] += g.n[k];
      const l = Math.hypot(...sum), n = sum.map((x) => x / l), k = [name(p), name(n), f.kind, f.sky].join('|');
      if (!made.has(k)) { made.set(k, position.length / 3); position.push(...p); normal.push(...n); extra.push(f.kind, f.sky); }
      index.push(made.get(k));
    }
  }
  return { position: new Float32Array(position), normal: new Float32Array(normal), extra: new Float32Array(extra), index: new Uint32Array(index) };
}

// paint: the kind of stone its body is cut from (marble.js KIND), white if none is named
export function plainCar(paint = WHITE) {
  const bake = (parts, crease) => baked(parts.map((p) => p.map((f) => (f.kind === WHITE ? { ...f, kind: paint } : f))), crease), near = bake([bodyNear(), glass(GLASS, 6), finNear(), ...WHEELS.map((w) => wheel(w, 14))], 42), far = bake([bodyFar(), glass(GLASS_FAR, 4), finFar(), ...WHEELS.map((w) => wheel(w, 6))], 65);
  const span = (k) => { let lo = Infinity, hi = -Infinity; for (let i = k; i < near.position.length; i += 3) { lo = Math.min(lo, near.position[i]); hi = Math.max(hi, near.position[i]); } return hi - lo; };
  return { near, far, wheels: WHEELS.map((w) => [...w]), size: { long: span(2), wide: span(0), high: span(1) } };
}
