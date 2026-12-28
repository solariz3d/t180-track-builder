// app/home/world/hub/shell_geo.js: THE CONCRETE'S SHAPES, from the hub's sizes (sizes.js). Every function returns a geometry with position, normal and
// `board` (metres along and across the boards it was cast on, for the concrete's pattern). No materials here, so node can read the vertices back.
//
// A COLUMN AND ITS RIB ARE ONE SOLID. The rib's underside runs level, bends down in a quarter of an ellipse and becomes the column's face, and the rib is
// as wide there as the column: nothing hangs under a beam, and there is no joint for a gap to open in.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { TAU } from './sizes.js';

export const RIB = { y: 6.5, lessY: 6.88, half: 0.24, lessHalf: 0.16, reach: 3.2, spring: 3.7, colHalf: 0.4, chamfer: 0.12 };   // a rib's underside, half its width; how far a column opens into it, and from what height
export const TIE = { u: 1.35, v: 0.75, at: 0.225 };   // m: the grid of the form's ties on the boards: one every u along, on the lines v apart that start at `at`. A strip that should have none stays between two lines
const CREASE = Math.cos(38 * Math.PI / 180);

class Skin {
  constructor() { this.p = []; this.n = []; this.b = []; }
  // rows[i][j] = [x, y, z, along, across]: a surface smooth along i and sharp at every j. A bend of more than 38 degrees along i stays sharp too
  strip(rows) {
    for (let j = 0; j + 1 < rows[0].length; j++) {
      const N = []; for (let i = 0; i + 1 < rows.length; i++) { const a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][j + 1], d = rows[i][j + 1];
        const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
        N.push(l < 1e-9 ? null : n.map((q) => q / l)); }
      const mix = (n, m) => { if (!m || n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < CREASE) return n; const s = [n[0] + m[0], n[1] + m[1], n[2] + m[2]], l = Math.hypot(...s); return s.map((q) => q / l); };
      for (let i = 0; i + 1 < rows.length; i++) { const n = N[i]; if (!n) continue; const n0 = mix(n, N[i - 1]), n1 = mix(n, N[i + 1]), a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][j + 1], d = rows[i][j + 1];
        for (const [q, m] of [[a, n0], [b, n1], [c, n1], [a, n0], [c, n1], [d, n0]]) { this.p.push(q[0], q[1], q[2]); this.n.push(...m); this.b.push(q[3], q[4]); } }
    }
    return this;
  }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('board', new THREE.Float32BufferAttribute(this.b, 2)); return g; }
}

// a profile [[r, y], ...] swept round the centre from a0 to a1, sharp at its corners; closed: its last point joins its first, and a part turn gets end caps
function sweep(skin, prof, n, a0 = 0, a1 = TAU, closed = true) {
  const q = closed ? [...prof, prof[0]] : prof, len = [0]; for (let j = 1; j < q.length; j++) len.push(len[j - 1] + Math.hypot(q[j][0] - q[j - 1][0], q[j][1] - q[j - 1][1]));
  // one length along for the whole profile, or the pattern would shear where it runs flat; a whole turn holds a whole number of ties, so its ends meet
  const R = Math.max(...prof.map((e) => e[0])), along = Math.max(1, Math.round(TAU * R / TIE.u)) * TIE.u / TAU;
  const rows = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, c = Math.cos(a), s = Math.sin(a); rows.push(q.map(([r, y], j) => [r * c, y, r * s, a * along, len[j]])); }
  skin.strip(rows);
  if (closed && a1 - a0 < TAU - 1e-6) for (const [a, sg] of [[a0, 1], [a1, -1]]) { const c = Math.cos(a), s = Math.sin(a);
    for (const f of THREE.ShapeUtils.triangulateShape(prof.map(([r, y]) => new THREE.Vector2(r, y)), [])) for (const k of f) { const [r, y] = prof[k]; skin.p.push(r * c, y, r * s); skin.n.push(s * sg, 0, -c * sg); skin.b.push(r, y); } }
  return skin;
}

// One rib from s0 to s1, its columns at `cols` (metres along it). to(s, across, y): its frame in the world. top: the soffit it runs into
function rib(skin, to, { s0, s1, cols = [], y0, half, wide = RIB.colHalf, top, foot = -0.1 }) {
  const C = RIB.colHalf, ch = Math.min(RIB.chamfer, half * 0.55), path = [];   // the underside: [s, y], left to right, down each column's near face and up its far one
  const flat = (a, b) => { const n = Math.max(1, Math.ceil((b - a) / 0.8)); for (let i = 0; i <= n; i++) path.push([a + (b - a) * i / n, y0]); };
  let at = s0; const M = 18;
  cols.forEach((c, k) => { const end = k + 1 < cols.length ? (c + cols[k + 1]) / 2 : s1, F0 = Math.min(RIB.reach, c - C - at - 0.02), F1 = Math.min(RIB.reach, end - c - C - 0.02), H = y0 - RIB.spring;
    flat(at, c - C - F0);
    for (let i = 1; i <= M; i++) { const t = i / M * Math.PI / 2; path.push([c - C - F0 + F0 * Math.sin(t), RIB.spring + H * Math.cos(t)]); }
    path.push([c - C, foot], [c + C, foot]);
    for (let i = 0; i < M; i++) { const t = (1 - i / M) * Math.PI / 2; path.push([c + C + F1 - F1 * Math.sin(t), RIB.spring + H * Math.cos(t)]); }
    at = c + C + F1; });
  flat(at, s1);
  const hw = (s) => { let w = half; for (const c of cols) { const d = Math.max(0, Math.abs(s - c) - C); w = Math.max(w, half + (wide - half) * Math.exp(-((d / 1.9) ** 2))); } return w; };
  // each point pushed into the solid by the chamfer: where the side begins
  const inn = path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], c = cols.find((q) => Math.abs(p[0] - q) <= C + 1e-6);
    if (c !== undefined && p[1] < RIB.spring + 1e-6) return [c + Math.sign(p[0] - c) * (C - ch), p[1]];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; return [p[0] - dy * ch, p[1] + dx * ch]; });
  let L = 0; const lens = path.map((p, i) => (L += i ? Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0));
  const span = cols.length > 1 ? cols[cols.length - 1] - cols[0] : TIE.u, fit = Math.max(1, Math.round(span / TIE.u)) * TIE.u / span, tie = (s) => (s - (cols[0] || 0)) * fit + TIE.u * 0.5;
  const v = (s, x, y, u, w) => [...to(s, x, y), u, w], up = top - 0.3, flare = [[0, 0], [0.04, 0.14], [0.13, 0.24], [0.3, 0.3]];   // a cove where the side meets the soffit
  skin.strip(path.map((p, i) => { const w = hw(p[0]) - ch; return [v(p[0], -w, p[1], lens[i], 0.6 - w), v(p[0], w, p[1], lens[i], 0.6 + w)]; }));   // between two lines of ties
  for (const g of [-1, 1]) { skin.strip(path.map((p, i) => { const q = inn[i]; return [v(p[0], g * (hw(p[0]) - ch), p[1], lens[i], 0.62), v(q[0], g * hw(q[0]), q[1], lens[i], 0.74)]; }));
    // the side: a column's boards stand up to the spring, where its pour ended, and the rib's run along above it. The ties are laid out from the columns' middles
    skin.strip(path.map((p, i) => { const q = inn[i], w = hw(q[0]), m = Math.max(q[1], RIB.spring), c = cols.length ? cols.reduce((a, b) => (Math.abs(b - q[0]) < Math.abs(a - q[0]) ? b : a)) : 0, u = tie(q[0]);
    return [v(q[0], g * w, q[1], q[1], 0.6 + q[0] - c), v(q[0], g * w, m, m, 0.6 + q[0] - c), v(q[0], g * w, m, u, m), ...flare.map(([o, h]) => v(q[0], g * (w + o), up + h, u, up + h))]; })); }
  return skin;
}

const radial = (a) => { const c = Math.cos(a), s = Math.sin(a); return (r, x, y) => [r * c - x * s, y, r * s + x * c]; };
const bent = (r, a) => (s, x, y) => { const t = a + s / r; return [(r + x) * Math.cos(t), y, (r + x) * Math.sin(t)]; };

// the ribs, the columns, the hoops that tie them, the opening's lip and the edge beam: all that hangs under the slab
export function frameGeo(S) {
  const k = new Skin(), s0 = S.openR + 0.3, s1 = S.edge - 0.4, top = S.ceil;
  for (const q of S.ribs) rib(k, radial(q.a), q.on.length ? { s0, s1, cols: q.on, y0: RIB.y, half: RIB.half, top } : { s0, s1, y0: RIB.lessY, half: RIB.lessHalf, top });
  // a ring beam with columns of its own under it, where the ring of cars stands far from the opening
  const well = S.columns.filter((c) => c.ring === 'well');
  if (well.length) { const r = well[0].r, a = well.map((c) => c.a); a.forEach((v, i) => { const next = i + 1 < a.length ? a[i + 1] : a[0] + TAU, prev = i ? a[i - 1] : a[a.length - 1] - TAU;
    rib(k, bent(r, v), { s0: (prev - v) * r / 2, s1: (next - v) * r / 2, cols: [0], y0: RIB.y, half: 0.3, top }); }); }
  const hoop = (r, y, h) => sweep(k, [[r - h - 0.25, top], [r - h - 0.05, top - 0.08], [r - h, top - 0.25], [r - h, y + 0.07], [r - h + 0.07, y], [r + h - 0.07, y], [r + h, y + 0.07], [r + h, top - 0.25], [r + h + 0.05, top - 0.08], [r + h + 0.25, top]], 256, 0, TAU, false);
  const inner = S.rr - 6.8, outer = S.rr + 14.9;
  for (const r of [S.rr - 0.6, S.loop.rc]) hoop(r, 6.95, 0.17);
  if (inner - S.openR > 9) hoop((inner + well[0].r) / 2, 6.95, 0.17);
  hoop(inner, 6.62, 0.24); hoop(outer, 6.62, 0.24);
  // the opening's lip: a rounded nose down past the soffit, up to the roof
  sweep(k, [[S.openR + 0.75, top], [S.openR + 0.55, top - 0.1], [S.openR + 0.5, top - 0.3], [S.openR + 0.5, 6.62], [S.openR + 0.4, 6.5], [S.openR + 0.12, 6.5], [S.openR + 0.03, 6.55], [S.openR, 6.66], [S.openR, S.deckY]], 192, 0, TAU, false);
  // the edge beam the ribs end in
  const e = S.edge; sweep(k, [[e - 0.95, top], [e - 0.75, top - 0.08], [e - 0.7, top - 0.25], [e - 0.7, 6.52], [e - 0.6, 6.42], [e + 0.1, 6.42], [e + 0.2, 6.52], [e + 0.2, top]], 256, 0, TAU, false);
  return k.geometry();
}
export const soffitGeo = (S) => sweep(new Skin(), [[S.openR + 0.4, S.ceil], [S.edge + 0.1, S.ceil]], 256, 0, TAU, false).geometry();

// ---- outside ----
// a pillar's outline, for both rings: (t from 0 at the foot to 1 at the head) -> [its inner side, its outer side, half its thickness], metres from its
// own circle, outward positive. inX, outX: how far in (negative) and out its head reaches. Slim at the foot and leaning out, then opening both ways in one curve
export function pillarOutline(inX, outX) {
  return (t) => { const k = Math.pow(Math.max(0, (t - 0.22) / 0.78), 2.8), lean = 0.5 * t; return [-0.92 + lean + (inX + 0.42) * k, 0.4 + lean + (outX - 0.9) * k, 0.2 + 0.05 * t + 0.13 * k]; };
}
const NECK = 0.07;   // m: the recess between a pillar's head and what it carries, the line of shadow there
export function pillarGeo(h, outline, foot = -0.3, levels = 40) {
  const k = new Skin(), at = (t, y, off = 0) => { let [a, b, w] = outline(t); a += off; b -= off; w -= off; const c = Math.min(0.06, w * 0.35);
    const ring = [[a + c, -w], [b - c, -w], [b, -w + c], [b, w - c], [b - c, w], [a + c, w], [a, w - c], [a, -w + c]]; ring.push(ring[0]); return ring.map(([x, z]) => [x, y, z, y, 0]); };
  // the boards stand. The long sides are flat, so x and y are true metres there; the narrow ones and the chamfers lean, so they are measured along the lean.
  // Ties run through the thin way: the long sides have their holes, the rest stays between two lines of them
  const skinOf = (R) => { const up = [2, 6].map((j) => { let L = 0; return R.map((q, i) => (L += i ? Math.hypot(q[j][0] - R[i - 1][j][0], q[j][1] - R[i - 1][j][1]) : q[j][1])); });   // [the outer edge, the inner]
    for (let j = 0; j < 8; j++) k.strip(R.map((q, i) => [0, 1].map((e) => { const p = q[j + e]; return [p[0], p[1], p[2], j % 4 ? up[j < 4 ? 0 : 1][i] : p[1], j % 2 ? 0.62 + 0.08 * e : j % 4 ? 0.6 + p[2] : p[0]]; }))); };
  const rows = [at(0, foot)]; for (let i = 0; i <= levels; i++) rows.push(at(i / levels, (h - NECK) * i / levels)); skinOf(rows);
  k.strip([at(1, h - NECK), at(1, h - NECK, 0.12)]); k.strip([at(1, h - NECK, 0.12), at(1, h + 0.02, 0.12)]);
  return k.geometry();
}

// the lower ring, the lintel over the gate, the wall round the ground's planting (open at the gate), the footing under the pillars
export function ringGeo(S) {
  const k = new Skin(), { r1, y0, h } = S.lower, lip = y0 + h, bed = lip - 0.45, e = S.edgeR, n = 320;
  sweep(k, [[S.edge + 0.15, y0 + 0.1], [S.edge + 0.25, y0], [r1 - 1.35, y0], [r1 - 1.35, y0 + 0.07], [r1 - 1.15, y0 + 0.07], [r1 - 1.15, y0], [r1 - 0.45, y0 + 0.02], [r1 - 0.05, y0 + 0.36], [r1, y0 + 0.46],
    [r1, y0 + 0.92], [r1 - 0.04, y0 + 0.94], [r1 - 0.04, y0 + 0.985], [r1, y0 + 1.005], [r1, lip - 0.05], [r1 - 0.05, lip], [r1 - 0.33, lip], [r1 - 0.38, lip - 0.05], [r1 - 0.38, bed],
    [e + 0.24, bed], [e + 0.24, lip - 0.35], [e + 0.2, lip - 0.31], [e + 0.04, lip - 0.31], [e, lip - 0.35], [e, S.deckY - 0.02]], n, 0, TAU, false);
  const G = S.gate, half = G.clear / 2 + G.pierW - 0.1, w0 = S.edge - 1.2, w1 = S.edge + 0.4, da = Math.asin(half / w0), db = Math.asin((S.back.wallAt - 0.1) / w0);
  for (const [a0, a1] of [[G.a + da, S.back.a - db], [S.back.a + db, G.a + TAU - da]]) sweep(k, [[w0, -0.3], [w0, 0.72], [w0 + 0.04, 0.76], [w0 + 0.18, 0.76], [w0 + 0.22, 0.72], [w0 + 0.22, 0.6], [w1 - 0.22, 0.6], [w1 - 0.22, 0.72], [w1 - 0.18, 0.76], [w1 - 0.04, 0.76], [w1, 0.72], [w1, -0.3]], 150, a0, a1);
  { const r = r1, d = Math.asin((G.clear / 2 + 0.15) / r), y = G.lintelY0, t = G.y1 - 0.32;   // the lintel, proud of the ring and between the piers
    sweep(k, [[r - 1.0, y + 0.06], [r - 0.94, y], [r + 0.1, y], [r + 0.1, y + 0.08], [r + 0.34, y + 0.08], [r + 0.34, y], [r + 0.64, y], [r + 0.72, y + 0.08], [r + 0.72, y + 1.2], [r + 0.68, y + 1.23], [r + 0.68, y + 1.29], [r + 0.72, y + 1.32],
    [r + 0.72, t - 0.06], [r + 0.66, t], [r - 0.2, t], [r - 0.2, y + 1.2], [r - 1.0, y + 1.0]], 40, G.a - d, G.a + d); }
  sweep(k, [[w1 - 0.1, 0], [S.lower.foot[1] + 0.75, 0], [S.lower.foot[1] + 0.8, -0.05], [S.lower.foot[1] + 0.8, -0.4]], n, 0, TAU, false);
  return k.geometry();
}
export const troughs = (S) => { const G = S.gate, B = S.back, da = Math.asin((G.clear / 2 + G.pierW) / (S.edge - 1.2)), db = Math.asin(B.wallAt / (S.edge - 1.2));
  return [{ name: 'rim', r0: S.edgeR + 0.24, r1: S.lower.r1 - 0.38, y: S.lower.y0 + S.lower.h - 0.42, arcs: null }, { name: 'ground', r0: S.edge - 0.98, r1: S.edge + 0.18, y: 0.63, arcs: [[G.a + da, B.a - db], [B.a + db, G.a + TAU - da]] }]; };
export const soilGeo = (S) => { const k = new Skin(); for (const t of troughs(S)) for (const [a0, a1] of t.arcs || [[0, TAU]]) sweep(k, [[t.r0 - 0.01, t.y], [t.r1 + 0.01, t.y]], t.arcs ? 150 : 300, a0, a1, false); return k.geometry(); };

// the gate: two piers, their outer faces leaning out as the pillars do
export function gateGeo(S) {
  const k = new Skin(), G = S.gate, to = radial(G.a), c = 0.06, r1 = G.r1;
  const side = [[G.r0, -0.3], [r1 - 1.5, -0.3], [r1 - 1.28, 2.2], [r1 - 0.92, 4.2], [r1 - 0.45, 5.8], [r1 - 0.08, 6.9], [r1, 7.5], [r1, G.y1], [S.edgeR + 0.05, G.y1], [S.edgeR + 0.05, 6.9], [G.r0, 6.9]];
  const pull = side.map((p, i) => { const a = side[(i + side.length - 1) % side.length], b = side[(i + 1) % side.length], n = (q, r) => { const l = Math.hypot(r[0] - q[0], r[1] - q[1]); return [-(r[1] - q[1]) / l, (r[0] - q[0]) / l]; };   // each corner in by the chamfer
    const m = n(a, p), o = n(p, b), d = 1 + m[0] * o[0] + m[1] * o[1]; return [p[0] + (m[0] + o[0]) * c / d, p[1] + (m[1] + o[1]) * c / d]; });
  let L = -0.3; const up = [...side, side[0]].map((p, i) => (L += i ? Math.hypot(p[0] - side[i - 1][0], p[1] - side[i - 1][1]) : 0));   // the way round it, for the boards of the faces that lean
  for (const g of [-1, 1]) { const x0 = g * (G.pierAt - G.pierW / 2), x1 = g * (G.pierAt + G.pierW / 2), ins = g * c, mid = (x0 + x1) / 2, P = (q, x, face, i) => [...to(q[0], x, q[1]), up[i], face ? 0.6 + x - mid : q[0]];
    const j = 0.04;   // a joint down the middle of each long face
    k.strip([...side.keys(), 0].map((i, n) => [P(pull[i], x0, 0, n), P(side[i], x0 + ins, 1, n), P(side[i], mid - g * j, 1, n), P(pull[i], mid - g * j, 1, n), P(pull[i], mid + g * j, 1, n), P(side[i], mid + g * j, 1, n), P(side[i], x1 - ins, 1, n), P(pull[i], x1, 0, n)]));
    for (const x of [x0, x1]) for (const f of THREE.ShapeUtils.triangulateShape(pull.map((q) => new THREE.Vector2(...q)), [])) for (const i of f) { const q = pull[i], w = to(q[0], x, q[1]); k.p.push(...w); k.b.push(q[1], q[0]);
      const s = x === x0 ? -g : g, nrm = to(0, s, 0); k.n.push(...nrm); } }
  return k.geometry();
}
// the lines of light: in the groove under the ring's lip, and under the lintel
export function glowGeo(S) { const k = new Skin(), r1 = S.lower.r1, y = S.lower.y0 + 0.055, G = S.gate, d = Math.asin((G.clear / 2 + 1.4) / r1), e = Math.asin(G.clear / 2 / r1);
  sweep(k, [[r1 - 1.33, y], [r1 - 1.17, y]], 320, G.a + d, G.a + TAU - d, false); sweep(k, [[r1 + 0.12, G.lintelY0 + 0.065], [r1 + 0.32, G.lintelY0 + 0.065]], 40, G.a - e, G.a + e, false); return k.geometry(); }

// THE SAND THE WIND HAS LEFT against the wall round the planting, round the pillars' feet and the piers', and in tongues over the paving between them: one low
// sheet with `thick`, metres of sand over what lies under it (none or less: nothing there), so its edge is where the sand runs out and not where the mesh ends.
// WHERE IT MEETS A THING it ends on that thing's face, a hair inside it, and there is none in a pier or a pillar (without). WHERE IT RUNS OUT it lies LIES over the floor for as
// long as a grain of it can show, and then goes down through the floor at once: two sands at one height would flicker
const LIES = 0.02, GRAINS = 0.03, GONE = 0.07, HAIR = 0.003;   // m: over the floor where it is thinnest; how far under nothing the grains may still show (shell.js, the opacity: 0.026), and where it goes down; how far into a face it ends
const lying = (q) => LIES + (q > -GONE ? Math.max(0, q) : Math.max(-0.08, 8 * (q + GONE)));

// a sheet of triangles (verts [x, y, z, nx, ny, nz, thick], ix three to each) without what lies in the holes: { x, z, reach, edge: [[x, z], ...] }, each hole convex, its edge
// round it either way. A triangle is cut along the hole's own lines, so its new points stand on them; a point's height is its triangle's there, so nothing opens between two
function without(verts, ix, holes) {
  const out = [], sided = holes.map((h) => { const n = h.edge.length, area = h.edge.reduce((s, p, i) => { const q = h.edge[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), g = Math.sign(area);
    return { ...h, lines: h.edge.map((p, i) => { const q = h.edge[(i + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz); return (v) => g * (dx * (v[2] - p[1]) - dz * (v[0] - p[0])) / l; }) }; });   // m inside each line, less than 0 outside it
  const part = (poly, d, sign) => { const r = []; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], a = sign * d(p), b = sign * d(q); if (a >= 0) r.push(p); if ((a > 1e-7 && b < -1e-7) || (a < -1e-7 && b > 1e-7)) { const t = a / (a - b); r.push(p.map((v, k) => v + (q[k] - v) * t)); } }); return r; };
  const wide = (poly) => { let s = 0; for (let i = 1; i + 1 < poly.length; i++) s += Math.abs((poly[i][0] - poly[0][0]) * (poly[i + 1][2] - poly[0][2]) - (poly[i + 1][0] - poly[0][0]) * (poly[i][2] - poly[0][2])); return s > 1e-7; };
  for (let i = 0; i < ix.length; i += 3) { const tri = [ix[i], ix[i + 1], ix[i + 2]], [a, b, c] = tri.map((k) => verts[k]), mx = (a[0] + b[0] + c[0]) / 3, mz = (a[2] + b[2] + c[2]) / 3, far = Math.max(...[a, b, c].map((v) => Math.hypot(v[0] - mx, v[2] - mz)));
    let left = [[a, b, c]], cut = false;
    for (const h of sided) { if (Math.hypot(mx - h.x, mz - h.z) > far + h.reach) continue;
      left = left.flatMap((whole) => { let p = whole; const away = []; for (const d of h.lines) { const o = part(p, d, -1); if (o.length > 2 && wide(o)) away.push(o); p = part(p, d, 1); if (p.length < 3 || !wide(p)) return [whole]; } cut = true; return away; }); }
    if (!cut) { out.push(...tri); continue; }
    for (const p of left) { const at = p.map((v) => { const k = [a, b, c].indexOf(v); if (k >= 0) return tri[k]; const l = Math.hypot(v[3], v[4], v[5]); verts.push([v[0], v[1], v[2], v[3] / l, v[4] / l, v[5] / l, v[6]]); return verts.length - 1; }); for (let k = 1; k + 1 < at.length; k++) out.push(at[0], at[k], at[k + 1]); } }
  return out;
}
export function driftGeo(S) {
  const G = S.gate, R = S.lower, e = S.edge, w1 = e + 0.4, paved = R.foot[1] + 0.77, hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
  const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const box = (x, z, x0, x1, hz) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(Math.abs(z) - hz, 0));   // m from a foot's outline
  const cg = Math.cos(G.a), sg = Math.sin(G.a), feet = R.pillars.map((a, i) => ({ c: Math.cos(a), s: Math.sin(a), h: 0.09 + 0.17 * hash(i, 5), lee: hash(i, 9) - 0.5 }));
  const thick = (r, a) => { const x = r * Math.cos(a), z = r * Math.sin(a), g = x * cg + z * sg, side = -x * sg + z * cg, t = Math.abs(side), n = noise(x * 0.22, z * 0.22), m = noise(x * 0.9 + 40, z * 0.9), f = noise(x * 2.6, z * 2.6 + 70);
    const open = 1 - ease(7.2, 8.3, t), /* none on the kerbs at the piers' feet: they stand out to 7.13 m (sizes.js mouthHalf) */ h = [(0.1 + 0.3 * n * n + 0.1 * m) * Math.exp(-Math.max(0, r - w1) / (0.4 + 0.5 * n)) * (1 - open), 0.02 + 0.07 * m * Math.exp(-(((r - paved - 0.1) / 0.5) ** 2))];   // in the wall's corner, and there is no wall in the gate's opening; banked over the paving's edge
    for (const p of feet) { const u = x * p.c + z * p.s - R.pillarR, w = -x * p.s + z * p.c; if (Math.abs(w) > 3 || u < -5) continue; const d = box(u, w, -0.92, 0.42, 0.2), long = 0.3 + 0.25 * m + 0.35 * Math.max(0, Math.sign(w) * p.lee); h.push(p.h * (0.7 + 0.6 * m) * Math.exp(-d / long)); }
    h.push((0.12 + 0.16 * n) * (0.7 + 0.6 * m) * Math.exp(-box(g, t - G.pierAt, G.r0, G.r1 - 1.5, G.pierW / 2) / (0.35 + 0.3 * m)));
    const blown = 1 - ease(w1 + 0.1, w1 + 2.4, r);   // through the opening it thins out to nothing by the wall's line, within the pier's length
    const sum = Math.cbrt(h.reduce((q, v) => q + v * v * v, 0)), bare = 0.05 - 0.035 * n;
    return (sum + (f - 0.5) * 0.022 - bare) * ease(7.1, 7.5, t) * (1 - open * blown) - 0.05 * Math.max(1 - ease(7.1, 7.4, t), open * blown) - 0.05 * ease(paved + 0.3, paved + 1.7, r); };
  // across the circle the rows stand close where the feet are; round it so do the columns
  const rs = [-HAIR, 0.06, 0.16, 0.28, 0.44, 0.65, 0.9, 1.25, 1.6, 1.9, 2.1, 2.23, 2.36, 2.6, 2.9, 3.2, 3.42, 3.57, 3.7, 3.86, 4.05, 4.3, 4.5, 4.64, 4.74, 4.9, 5.15, 5.45, 5.85, 6.3, 6.45, 6.65, 7, 7.4, 8].map((d) => w1 + d);
  const ts = [], pr = R.pillarR; for (let t = 6.2; t < 10.4; t += 0.17) ts.push(Math.asin(t / pr) + G.a);
  R.pillars.forEach((a) => { for (const o of [0, 0.1, 0.2, 0.28, 0.38, 0.52, 0.7, 0.95, 1.3, 1.75, 2.2]) for (const q of o ? [-1, 1] : [1]) ts.push(a + q * o / pr); ts.push(a + R.step / 2); });
  for (let t = 6.2; t < 10.4; t += 0.17) ts.push(G.a + TAU - Math.asin(t / pr));
  ts.sort((a, b) => a - b); const as = ts.filter((a, i) => !i || a - ts[i - 1] > 0.03 / pr);
  const verts = [], ix = [], under = (r) => -0.05 * ease(paved - 0.1, paved + 0.3, r), y = (r, a) => under(r) + Math.max(0, thick(r, a));
  as.forEach((a, i) => rs.forEach((r, j) => { const c = Math.cos(a), s = Math.sin(a), d = 0.05, q = thick(r, a), gr = (y(r + d, a) - y(r - d, a)) / (2 * d), ga = (y(r, a + d / r) - y(r, a - d / r)) / (2 * d), l = Math.hypot(gr, 1, ga);
    verts.push([r * c, under(r) + lying(q), r * s, (-gr * c + ga * s) / l, 1 / l, (-gr * s - ga * c) / l, q]);
    if (i && j) { const w = rs.length, e1 = i * w + j, e0 = e1 - w; if (Math.max(q, verts[e1 - 1][6], verts[e0][6], verts[e0 - 1][6]) > -GRAINS) ix.push(e0 - 1, e1 - 1, e1, e0 - 1, e1, e0); } }));
  // the feet it lies against, as they stand where the sand reaches them: their chamfers, and the lean that carries a face a little outward
  const foot = (a, r0, r1, x, hz, c) => { const to = radial(a), [mx, , mz] = to((r0 + r1) / 2, x, 0); return { x: mx, z: mz, reach: Math.hypot(r1 - r0, 2 * hz) / 2, edge: [[r0 + c, -hz], [r1 - c, -hz], [r1, -hz + c], [r1, hz - c], [r1 - c, hz], [r0 + c, hz], [r0, hz - c], [r0, -hz + c]].map(([r, z]) => { const q = to(r, x + z, 0); return [q[0], q[2]]; }) }; };
  const holes = [foot(S.back.a, e - 2, R.foot[1] + 9, 0, S.back.half + 0.5, 0.06), ...[-1, 1].map((g) => foot(G.a, G.r0 + HAIR, G.r1 - 1.5 + 0.02, g * G.pierAt, G.pierW / 2 - HAIR, 0.06)), ...R.pillars.map((a) => foot(a, pr - 0.89, pr + 0.4 - HAIR, 0, 0.2 - HAIR, 0.06))];
  const left = without(verts, ix, holes), g = new THREE.BufferGeometry(), of = (from, to) => new THREE.Float32BufferAttribute(verts.flatMap((v) => v.slice(from, to)), to - from);
  g.setAttribute('position', of(0, 3)); g.setAttribute('normal', of(3, 6)); g.setAttribute('thick', of(6, 7)); g.setIndex(left); return g;
}
