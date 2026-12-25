// app/home/world/areas/loop_bridge/shape.js: THE SHAPE OF THE ROAD BRIDGE, a concrete through arch of the 1930s: two ribs that rise beside the deck, steel hangers down to
// floor beams, struts overhead, stepped pylons at both portals, abutments with wing walls. Sums and plain arrays only, no imports: node reads it for the checks.
//
//   sizesOf(place)                        every size below that depends on the place, from place.span, place.rise and place.drop (metres; left out, the constants here)
//   ribAt(size, z)                        the rib's middle line at z: { y, depth, turn } (turn: its slope, radians)
//   await shapeOf(size, { lite, rest })   -> { sets, tris, struts }   sets: a Map of surface name -> { p, n, u, c, ix } laid out as ../aqueduct/mesh.js keeps them, so its
//                                         Mesher makes the geometry: positions, normals, uv in metres (v up a wall), masks (r open sky, g worn edge, b rain stain, a 1).
//                                         lite: the same outline for afar. rest: awaited between pieces. struts: the z of each strut overhead
//
// The frame: the origin is the middle of the deck ON the tar (y 0), z along the road, x across it. The bridge is the same on both sides and at both ends.
export const SPAN = 84, RISE = 15, DROP = 9;                 // m: springing to springing along z; the ribs' top at the crown, over the tar; how far the abutments go down under it
export const TAR = 12, WALK = 0.9, SLAB_Y = -0.3;            // m: the tar's width; kerb and walkway beside it, each side; the slab's top: under the tar's lowest place, for the tar is crowned (its edges 0.12 m under its middle) and may climb along the deck, while the slab is level
export const RIB = { x: 7.6, w: 1.0, crown: 1.25, foot: 2.0, y: -0.4 };   // m: a rib's middle across the road, its width, how deep it is at the crown and at the springing, and the height it springs at
export const PANEL = 6, CLEAR = 5.6, PAD = 3.6;              // m: about how far apart the hangers stand; the least room under a strut; how far the deck runs on past each springing, onto the abutment
export const RAIL = { x: 6.62, post: 0.26, top: 1.12, rails: [0.56, 0.94] };
export const WING = { length: 10, out: 35, thick: 0.5, fall: 0.45 };      // m; degrees out from the road; m; how fast its top comes down
const STEEL = 'painted', CAST = 'concrete', D2R = Math.PI / 180, H = TAR / 2, EDGE = H + WALK;

export function sizesOf(place = {}) {
  const span = place.span ?? SPAN, rise = place.rise ?? RISE, drop = place.drop ?? DROP;
  if (!(span >= 30 && span < 400 && rise >= 4 && rise < 100 && drop >= 4 && drop < 60)) throw new Error(`loop bridge: cannot be built with a span of ${span}, a rise of ${rise} and a drop of ${drop}`);
  const half = span / 2, panels = 2 * Math.max(2, Math.round(span / PANEL / 2)), end = half + PAD, a = WING.out * D2R;   // an even number of panels: a hanger stands in the middle
  return { span, rise, drop, half, panels, step: span / panels, end, wide: 2 * (9 + WING.length * Math.sin(a) + 0.5), long: 2 * (half + 2.2 + WING.length * Math.cos(a) + 0.5) };   // wide, long: the ground it takes
}
export function ribAt({ half, rise }, z) { const t = z / half, f = rise - RIB.crown / 2 - RIB.y; return { y: RIB.y + f * (1 - t * t), depth: RIB.crown + (RIB.foot - RIB.crown) * t * t, turn: Math.atan(-2 * f * t / half) }; }

const ramp = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const chance = (i, s) => { let t = Math.imul(i + 1, 374761393) + Math.imul(s + 7, 668265263); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
// metres on a face, by the way it looks: along it and up it
const lay = (p, n) => { if (Math.abs(n[1]) >= Math.max(Math.abs(n[0]), Math.abs(n[2]))) return [p[2], p[0]]; const l = Math.hypot(n[0], n[2]) || 1; return [(p[0] * n[2] - p[2] * n[0]) / l, p[1]]; };

// what the pieces are put in. A mask (r, g, b) is a number or (point) => number
class Pieces {
  constructor() { this.sets = new Map(); this.tris = 0; }
  // a flat or (with ns, a normal a corner) a smooth face of three or more corners, anticlockwise seen from outside
  face(name, pts, { r = 1, g = 0.1, b = 0, ns = null } = {}) {
    if (!this.sets.has(name)) this.sets.set(name, { p: [], n: [], u: [], c: [], ix: [] });
    const s = this.sets.get(name), o = s.p.length / 3, n = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])), l = Math.hypot(...n), flat = n.map((v) => v / l), of = (m, p) => Math.min(1, Math.max(0, typeof m === 'function' ? m(p) : m));
    pts.forEach((p, i) => { s.p.push(...p); s.n.push(...(ns ? ns[i] : flat)); s.u.push(...lay(p, flat)); s.c.push(of(r, p), of(g, p), of(b, p), 1); });
    for (let i = 1; i + 1 < pts.length; i++) { s.ix.push(o, o + i, o + i + 1); this.tris++; } }
  // a solid between two rings of points, its faces turned outward whichever way round the rings run. skip: 'a' and 'b' leave out the face on either ring
  solid(name, A, B, { skip = '', ...o } = {}) {
    const all = [...A, ...B], mid = [0, 1, 2].map((k) => all.reduce((s, p) => s + p[k], 0) / all.length), out = (q) => { const n = cross(sub(q[1], q[0]), sub(q[2], q[0])), d = sub(q[0], mid); this.face(name, n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0 ? [...q].reverse() : q, o); };
    A.forEach((p, i) => { const j = (i + 1) % A.length; out([p, A[j], B[j], B[i]]); }); if (!skip.includes('a')) out(A); if (!skip.includes('b')) out(B); }
  // x0 to x1, y0 to y1, z0 to z1; ring a is its bottom, b its top
  box(name, [x0, x1], [y0, y1], [z0, z1], o) { const ring = (y) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]; this.solid(name, ring(y0), ring(y1), o); }
  // a section [[x, y], ...], anticlockwise seen from +z, carried along z. mask(k, i): the masks of its side k at the i-th z
  along(name, section, zs, mask) { for (let i = 0; i + 1 < zs.length; i++) section.forEach((a, k) => { const b = section[(k + 1) % section.length], m = mask(k, i), e = mask(k, i + 1), two = (x, y) => (p) => (p[2] === zs[i] ? x : y); this.face(name, [[...a, zs[i + 1]], [...a, zs[i]], [...b, zs[i]], [...b, zs[i + 1]]], { r: two(m.r, e.r), g: two(m.g, e.g), b: two(m.b, e.b) }); }); }
  // a round bar standing up
  rod(name, x, z, y0, y1, rad, sides, o) { const at = (k) => [Math.cos(2 * Math.PI * k / sides), Math.sin(2 * Math.PI * k / sides)]; for (let k = 0; k < sides; k++) { const [c, s] = at(k), [d, e] = at(k + 1), P = (a, b, y) => [x + a * rad, y, z + b * rad]; this.face(name, [P(d, e, y0), P(c, s, y0), P(c, s, y1), P(d, e, y1)], { ...o, ns: [[d, 0, e], [c, 0, s], [c, 0, s], [d, 0, e]] }); } }
}

// a rib's outline across, anticlockwise: small cut corners and a long sunk panel on both flanks. w worn, k open sky of the side that begins there
function ribSection(depth, lite) {
  const w = RIB.w / 2, h = depth / 2; if (lite) return [[-w, -h, 0.6, 0.1], [w, -h, 1, 0.1], [w, h, 1, 0.1], [-w, h, 1, 0.1]];
  const c = 0.06, e = 0.27, s = 0.08, q = s * 0.8, right = [[w - c, -h, 0.8, 0.6], [w, -h + c, 1, 0.15], [w, -h + e, 0.85, 0.3], [w - s, -h + e + q, 0.92, 0], [w - s, h - e - q, 0.6, 0.1], [w, h - e, 1, 0.15], [w, h - c, 1, 0.65], [w - c, h, 1, 0.2]];
  // the left flank is the right one turned round: each side takes the masks of the one across from it
  return [[-w + c, -h, 0.55, 0.1], ...right, ...right.slice(1).reverse().map(([x, y], i) => [-x, y, ...right[6 - i].slice(2)])];
}
function rib(out, size, side, lite) {
  const past = lite ? 0 : 1.2, n = lite ? 12 : 2 * Math.round(size.span / 3), zs = Array.from({ length: n + 1 }, (_, i) => -size.half + size.span * i / n); if (past) { zs.unshift(-size.half - past); zs.push(size.half + past); }
  const rows = zs.map((z) => { const { y, depth, turn } = ribAt(size, z), c = Math.cos(turn), s = Math.sin(turn); return { c, s, q: ribSection(depth, lite).map(([x, h, k, w]) => ({ p: [side * RIB.x + x, y + h * c, z - h * s], x, h, k, w })) }; });
  // rain runs dark down the flanks where a rib comes down to its springing, a little along the rest, and lies on its back
  const stain = (p) => 0.14 + 0.62 * ramp(0.74, 1, Math.abs(p[2]) / size.half);
  for (let i = 0; i + 1 < rows.length; i++) { const A = rows[i], B = rows[i + 1], m = A.q.length; for (let k = 0; k < m; k++) { const j = (k + 1) % m, a = A.q[k], b = A.q[j], l = Math.hypot(b.x - a.x, b.h - a.h), nx = (b.h - a.h) / l, nh = (a.x - b.x) / l, N = (R) => [nx, nh * R.c, -nh * R.s];
    out.face(CAST, [B.q[k].p, a.p, b.p, B.q[j].p], { r: a.k, g: a.w, b: stain, ns: [N(B), N(A), N(A), N(B)] }); } }
}
// a strut between the ribs: a beam whose underside is a flat arch, deepest where it meets them
function strut(out, size, z, lite) {
  const y = ribAt(size, z).y, x1 = RIB.x - RIB.w / 2 + (lite ? 0 : 0.1), w = 0.4, n = lite ? 3 : 10, top = y + 0.5, low = (x) => y - 0.15 - 0.45 * Math.abs(x / x1) ** 2.6, at = Array.from({ length: n + 1 }, (_, i) => -x1 + 2 * x1 * i / n);
  for (let i = 0; i < n; i++) { const [a, b] = [at[i], at[i + 1]], la = low(a), lb = low(b), wet = (p) => (p[1] > y + 0.4 ? 0.45 : 0.12);
    out.face(CAST, [[a, la, z + w], [b, lb, z + w], [b, top, z + w], [a, top, z + w]], { b: wet }); out.face(CAST, [[b, lb, z - w], [a, la, z - w], [a, top, z - w], [b, top, z - w]], { b: wet });
    out.face(CAST, [[a, la, z - w], [b, lb, z - w], [b, lb, z + w], [a, la, z + w]], { r: 0.6 }); out.face(CAST, [[a, top, z + w], [b, top, z + w], [b, top, z - w], [a, top, z - w]], { g: 0.25, b: 0.15 }); }
}
// where the struts stand: over the middle, and four panels out of fourteen to either side; one with too little room under it is left out
const strutsOf = (size) => { const k = Math.max(1, Math.round(size.panels * 2 / 7)) * size.step; return [-k, 0, k].filter((z) => ribAt(size, z).y - 0.6 >= CLEAR); };

// the deck in one section: slab, kerb and walkway in one casting with a drip edge, and an edge beam under it. Side by side: [x, y, open sky, worn, stain] of the side that begins there
function deck(out, size, lite) {
  const flank = lite ? [[EDGE, -0.62, 0.9, 0.1, 0.6], [EDGE, 0.2, 1, 0.2, 0.1], [H + 0.02, 0.2, 0.8, 0.3, 0.3]]
    : [[H + 0.36, -0.38, 0.4, 0, 0.3], [H + 0.4, -0.62, 0.5, 0.1, 0.3], [EDGE - 0.08, -0.62, 0.85, 0.15, 0.85], [EDGE - 0.08, -0.08, 0.5, 0.2, 0.7], [EDGE, -0.04, 1, 0.3, 0.45], [EDGE, 0.17, 1, 0.7, 0.2], [EDGE - 0.03, 0.2, 1, 0.15, 0.1], [H + 0.07, 0.2, 1, 0.75, 0.15], [H + 0.04, 0.17, 0.85, 0.35, 0.4]];
  const right = [...flank, [H + 0.02, SLAB_Y, 1, 0, 0]], m = right.length, section = [...right, ...right.map((_, i) => { const [x, y] = right[m - 1 - i], from = right[(2 * m - 2 - i) % m]; return [-x, y, ...(i === m - 1 ? [0.4, 0, 0.1] : from.slice(2))]; })];
  const n = lite ? 1 : size.panels * 2, zs = Array.from({ length: n + 1 }, (_, i) => -size.half + size.span * i / n); if (lite) { zs[0] = -size.end; zs[1] = size.end; } else { zs.unshift(-size.end); zs.push(size.end); }
  out.along(CAST, section.map(([x, y]) => [x, y]), zs, (k, i) => { const [, , r, g, b] = section[k]; return { r, g, b: b * (lite ? 0.75 : 0.5 + 0.5 * chance(i, k > m ? 3 : 5)) }; }); if (lite) return;
  for (const s of [-1, 1]) { const z = s * size.end, wall = (x0, x1, y0, y1) => { const q = [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]; out.face(CAST, s > 0 ? q : q.reverse()); }; wall(-EDGE + 0.08, EDGE - 0.08, -0.38, SLAB_Y); wall(H + 0.02, EDGE, SLAB_Y, 0.2); wall(-EDGE, -H - 0.02, SLAB_Y, 0.2); }
}
// a floor beam across under the deck: its ends come out past the slab, under the ribs, and the hangers hold it there
function floorBeam(out, z) {
  const q = [[-8.35, -1.0], [-5.9, -1.35], [5.9, -1.35], [8.35, -1.0], [8.35, -0.3], [-8.35, -0.3]], ring = (d) => q.map(([x, y]) => [x, y, z + d]);
  out.solid(CAST, ring(-0.25), ring(0.25), { r: (p) => (Math.abs(p[0]) > 7 ? 0.95 : 0.4), g: (p) => (Math.abs(p[0]) > 7 ? 0.35 : 0), b: (p) => (p[1] > -0.5 ? 0.6 : 0.2) });
}
function hanger(out, size, side, z, lite) {
  const x = side * RIB.x, soffit = (d) => { const { y, depth, turn } = ribAt(size, z + d); return y - depth / 2 / Math.cos(turn); }; if (lite) { out.rod(STEEL, x, z, -0.3, soffit(0) + 0.1, 0.12, 3, {}); return; }
  for (const d of [-0.17, 0.17]) { out.rod(STEEL, x, z + d, -0.3, soffit(d) + 0.12, 0.05, 6, {}); out.box(STEEL, [x - 0.075, x + 0.075], [0.95, 1.35], [z + d - 0.075, z + d + 0.075], { g: 0.4 }); }   // two rods, a turnbuckle on each
  out.box(STEEL, [x - 0.24, x + 0.24], [-0.31, -0.24], [z - 0.36, z + 0.36], { skip: 'a', g: 0.4, b: 0.35 });   // the plate they are bolted down on
  // and the shoe that holds them to the rib, which leans as the rib does there
  const lean = (soffit(0.3) - soffit(-0.3)) / 0.6, ring = (y) => [[-0.2, -0.32], [0.2, -0.32], [0.2, 0.32], [-0.2, 0.32]].map(([a, d]) => [x + a, soffit(0) + y + lean * d, z + d]); out.solid(STEEL, ring(-0.1), ring(0.04), { skip: 'b', g: 0.4, b: 0.35 });
}
function railing(out, size, side, lite) {
  const last = size.end - 0.3, x = side * RAIL.x, p = RAIL.post / 2; if (lite) { out.box(STEEL, [x - 0.05, x + 0.05], [0.66, 0.86], [-last, last], { skip: 'ab' }); return; }
  for (const y of RAIL.rails) out.box(STEEL, [x - 0.035, x + 0.035], [y - 0.055, y + 0.055], [-last, last], { g: 0.3 });
  const zs = [-last, last]; for (let i = 0; i <= size.panels * 2; i++) zs.push(-size.half + size.step / 2 * i);
  for (const z of zs) { out.box(CAST, [x - p, x + p], [0.19, 1.02], [z - p, z + p], { skip: 'ab', g: 0.25, b: (q) => (q[1] > 0.9 ? 0.5 : 0.15) }); const ring = (e, y) => [[-e, -e], [e, -e], [e, e], [-e, e]].map(([a, d]) => [x + a, y, z + d]); out.solid(CAST, ring(p + 0.035, 1.02), ring(p + 0.035, RAIL.top - 0.04), { skip: 'b', g: 0.5 }); out.solid(CAST, ring(p + 0.035, RAIL.top - 0.04), ring(p - 0.03, RAIL.top), { skip: 'a', g: 0.5 }); }
}
// a stepped pylon where a rib comes down: half widths across and along, and the height each step ends at
const STEPS = [[0.9, 1.7, 1.5], [0.76, 1.35, 2.5], [0.62, 1.0, 3.3], [0.7, 1.08, 3.48], [0.48, 0.8, 3.78]], PYLON_X = 7.85;
function pylon(out, size, side, end, lite) {
  const cx = side * PYLON_X, cz = end * (size.half + 1.6), wet = (top) => (p) => (p[1] > top - 0.05 ? 0.5 : 0.12); let from = -0.1;
  for (const [i, [w, d, top]] of (lite ? [STEPS[0], [0.68, 1.15, 3.6]] : STEPS).entries()) { out.box(CAST, [cx - w, cx + w], [from, top], [cz - d, cz + d], { skip: i === 3 ? '' : 'a', g: 0.35, b: wet(top) }); from = top; } if (lite) return;
  for (const o of [-0.45, 0, 0.45]) { const z = cz + end * 1.7, x = cx + side * 0.9; out.box(CAST, [cx + o - 0.08, cx + o + 0.08], [0.2, 1.32], [Math.min(z, z + end * 0.06), Math.max(z, z + end * 0.06)], { g: 0.6 }); out.box(CAST, [Math.min(x, x + side * 0.06), Math.max(x, x + side * 0.06)], [0.2, 1.32], [cz + o * 2 - 0.08, cz + o * 2 + 0.08], { g: 0.6 }); }   // three raised bands on the two faces the road sees
}
function abutment(out, size, end, lite) {
  const z = (a, b) => [Math.min(end * a, end * b), Math.max(end * a, end * b)], { half, drop } = size, runs = (top, deep, k) => (p) => k * ramp(top - deep, top, p[1]);
  // the wall under the deck, in two lifts, so that the runs under its top edge stop part of the way down
  out.box(CAST, [-6.95, 6.95], [-2.6, -0.36], z(half - 0.4, half + PAD - 0.02), { skip: 'ab', r: 0.6, b: runs(-0.4, 2.2, 0.8) }); out.box(CAST, [-6.95, 6.95], [-drop, -2.6], z(half - 0.4, half + PAD - 0.02), { skip: 'ab', r: 0.7 });
  for (const s of [-1, 1]) { const x = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
    // the block a rib springs from, and its broader foot
    out.box(CAST, x(EDGE, 9), [-2.2, -0.05], z(half - 1, half + PAD), { skip: 'a', g: 0.3, b: runs(-0.05, 2.2, 0.9) }); out.box(CAST, x(EDGE - 0.2, 9.25), [-drop, -2.2], z(half - 1.25, half + PAD), { skip: 'a', g: 0.3, b: runs(-2.2, 2.4, 0.6) });
    // the wing wall: out and back from the block into the bank, its top coming down with the bank
    const a = WING.out * D2R, dx = s * Math.sin(a), dz = end * Math.cos(a), nx = -s * Math.cos(a), nz = end * Math.sin(a), at = (l, t) => [s * 8.9 + dx * l + nx * t, end * (half + 2.2) + dz * l + nz * t], slab = (t0, t1, y0, y1, o) => { const ring = (y) => [[0, t0], [WING.length, t0], [WING.length, t1], [0, t1]].map(([l, t]) => { const [px, pz] = at(l, t); return [px, y(l), pz]; }); out.solid(CAST, ring(y0), ring(y1), o); };
    const top = (l) => Math.max(-drop + 0.6, -0.3 - WING.fall * l); slab(0, WING.thick, () => -drop, top, { skip: 'a', g: 0.2, b: (p) => (p[1] > -drop ? 0.55 : 0) }); if (!lite) slab(-0.1, WING.thick + 0.1, top, (l) => top(l) + 0.18, { g: 0.45, b: 0.2 }); }
}

export async function shapeOf(size, { lite = false, rest = async () => {} } = {}) {
  const out = new Pieces(), struts = strutsOf(size), hung = [];
  for (const s of [-1, 1]) { rib(out, size, s, lite); await rest(); }
  for (const z of struts) strut(out, size, z, lite); await rest();
  deck(out, size, lite); await rest();
  for (let i = 1; i < size.panels; i++) { const z = -size.half + size.step * i; if (!lite) floorBeam(out, z); const { y, depth } = ribAt(size, z); if (y - depth > 1.5) hung.push(z); }   // so near the springing that there is no room for one, a beam has no hanger
  for (const z of hung) for (const s of [-1, 1]) hanger(out, size, s, z, lite); await rest();
  if (!lite) for (const x of [-4.4, -1.6, 1.6, 4.4]) out.box(CAST, [x - 0.2, x + 0.2], [-0.86, -0.37], [-size.half + 0.3, size.half - 0.3], { skip: 'b', r: 0.4 });   // the beams along, under the slab
  for (const s of [-1, 1]) { railing(out, size, s, lite); await rest(); }
  for (const e of [-1, 1]) { abutment(out, size, e, lite); for (const s of [-1, 1]) pylon(out, size, s, e, lite); await rest(); }
  return { sets: out.sets, tris: out.tris, struts, hangers: hung };
}
