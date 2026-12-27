// app/home/world/areas/stops/parts.js: THE BUILDER'S HANDS for the stops along the rim road: boxes, tubes, plates, letters. Everything put down is merged by what it wears,
// so a whole place is a handful of draws. Shapes are made in code, in the place's own metres: +z looks at the road, +x is to the right seen from the road.
//
//   const w = new Works()
//   w.box(wears, w, h, d, x, y, z, { ry, rz, rx })   y is its underside             w.cyl(wears, r0, r1, h, x, y, z, { axis, seg })
//   w.plan(wears, [[x, z]...], h, y)   a floor plan pulled up                        w.side(wears, [[x, y]...], d, x, y, z)   an outline pulled out along z, its middle at z
//   w.plate(wears, [a, b, c, d], t)    a sheet over four points                      w.tube(wears, [[x, y, z]...], r)
//   w.bars(wears, 'TEXT', h, x, y, z)  letters of flat bars                          w.neon(wears, 'TEXT', h, x, y, z, r)     the same letters bent from tube
//   w.at(x, y, z, turn, () => ...)     all of that in a turned frame                 w.sky = 0..1   how much open sky what follows can see
//
// NEAR AND FAR. new Works({ plain: true }) keeps a second, plainer set of the same shapes for a stop seen from beyond its swap: round things with few sides, words as flat strokes, and
// nothing that shows too little for its triangles (worth(), below). Two ways to say it for a piece yourself, in the frame one is in:
//   w.fine(() => ...)   there only near by                w.afar(() => ...)   there only from far, whatever its size
//
// A FEW AT A TIME. A place is thousands of shapes, put down in one go: up to 0.1 s in which no frame is drawn. new Works({ later: true }) only notes what is put down, each with the frame, the sky and the set it
// was put down in, and makes the shapes afterwards, in the order they came:
//   await w.settle(breathe)   makes them, handing the frame back whenever the time a piece of work may take is used up (breathe.spell). Between two parts of a place, and at its end
//   w.of, w.away              are whole whenever they are asked for: what is still to be made is made then, at once
//   w.work(() => ...)         a shape that has to be worked out before it can be put down: it waits its turn as well. So does every shape given as () => shape; one that is handed over made has cost its time already
//   w.into(list, () => ...)   what is put down in there is also added to the list, as [wears, shape], when it is made
//   new Works({ line: w.line })   a second set whose shapes wait in the same line
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { ofWorn, wornBy } from '../../kit/worn.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { mx_noise_float } from '../../noise_short.js';
import { mergeGeometries } from '../../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { geo, partOf, listOf } from '../../kit/index.js';

const E = new THREE.Euler(), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), V = (a) => new THREE.Vector3(...a);

// letters as strokes on a grid 4 wide and 6 high
const O = [[1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0]];
const GLYPH = {
  A: [[[0, 0], [2, 6], [4, 0]], [[0.75, 2.1], [3.25, 2.1]]], C: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1]]], D: [[[0, 0], [0, 6], [2.7, 6], [4, 4.7], [4, 1.3], [2.7, 0], [0, 0]]],
  E: [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3.2, 3]]], F: [[[0, 0], [0, 6], [4, 6]], [[0, 3], [3.2, 3]]], G: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2.8], [2.4, 2.8]]],
  H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]], I: [[[0, 0], [0, 6]]], L: [[[0, 6], [0, 0], [3.7, 0]]], M: [[[0, 0], [0, 6], [2.3, 2.4], [4.6, 6], [4.6, 0]]], N: [[[0, 0], [0, 6], [4, 0], [4, 6]]],
  O: [O], P: [[[0, 0], [0, 6], [3, 6], [4, 5.2], [4, 3.6], [3, 2.8], [0, 2.8]]], R: [[[0, 0], [0, 6], [3, 6], [4, 5.2], [4, 3.6], [3, 2.8], [0, 2.8]], [[2, 2.8], [4, 0]]],
  S: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 4], [1, 3.15], [3, 2.85], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]]], T: [[[0, 6], [4, 6]], [[2, 6], [2, 0]]], U: [[[0, 6], [0, 1], [1, 0], [3, 0], [4, 1], [4, 6]]],
  V: [[[0, 6], [2, 0], [4, 6]]], W: [[[0, 6], [1.3, 0], [2.6, 4.4], [3.9, 0], [5.2, 6]]], Y: [[[0, 6], [2, 3], [4, 6]], [[2, 3], [2, 0]]], ' ': [],
};
const WIDE = { I: 0, M: 4.6, W: 5.2, L: 3.7, ' ': 1.6 };
export function strokes(text, h) { const k = h / 6, out = []; let x = 0;
  for (const c of text) { if (!GLYPH[c]) throw new Error(`stops: no letter "${c}"`); for (const line of GLYPH[c]) out.push(line.map(([a, b]) => [(x + a) * k, b * k])); x += (WIDE[c] ?? 4) + 1.9; }
  const wide = (x - 1.9) * k; return { wide, lines: out.map((l) => l.map(([a, b]) => [a - wide / 2, b])) }; }

const lights = (wears) => { const [tube, , dim = 1] = wears.split('/'); return SHINES[tube] ? SHINES[tube][1] * dim : 0; };
// is a shape worth its triangles from half a kilometre? What it shows is a quarter of its skin (the mean over all the ways to look at it); a light counts by its power, and a mark on the floor hardly at all
function worth(wears, g) { const p = g.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), power = lights(wears); let skin = 0, low = Infinity, top = -Infinity;
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); low = Math.min(low, a.y, b.y, c.y); top = Math.max(top, a.y, b.y, c.y); skin += b.sub(a).cross(c.sub(a)).length() / 2; }
  const shows = skin / 4, each = shows / (p.count / 3); return power ? each * power > 0.0025 : each > 0.007 && (top - low > 0.03 || shows > 3); }

export class Works {
  constructor({ plain = false, tape = null, later = false, line = null } = {}) { this.tape = tape; this.m = new THREE.Matrix4(); this.sky = 1; this.full = new Map(); this.plain = plain ? new Map() : this.full; this.only = null; this.got = null; this.line = line || (later ? { waits: [], busy: false, from: performance.now() } : null); }
  get of() { this.now(); return this.full; }
  get away() { this.now(); return this.plain; }
  now() { const l = this.line; if (!l || l.busy) return; const all = l.waits; for (const q of all) q.to.lay(q); l.waits = []; }
  async settle(breathe) { const l = this.line; if (!l) { await breathe(); return; } const spell = () => (breathe.spell ? breathe.spell() : 1), rest = async () => { if (performance.now() - l.from < spell()) return; await breathe(); l.from = performance.now(); };
    await rest(); while (l.waits.length) { const all = l.waits; l.waits = []; for (let i = 0; i < all.length; i++) { all[i].to.lay(all[i]); if (performance.now() - l.from >= spell()) { l.waits = [...all.slice(i + 1), ...l.waits]; break; } } await rest(); } }
  later(q) { const l = this.line, o = { ...q, to: this, m: this.m, sky: this.sky, only: this.only, got: this.got }; if (l && !l.busy) { o.m = this.m.clone(); l.waits.push(o); } else this.lay(o); return this; }
  work(fn) { return this.later({ fn }); }
  into(list, fn) { const was = this.got; this.got = list; fn(this); this.got = was; return this; }
  fine(fn) { const was = this.only; if (was === 'far') return this; this.only = 'near'; fn(this); this.only = was; return this; }
  afar(fn) { const was = this.only; if (this.plain === this.full || was === 'near') return this; this.only = 'far'; fn(this); this.only = was; return this; }
  // g: a shape, or () => one, which is not asked for where a tape has it from an earlier opening (kept/tape.js)     plain: () => the same shape in fewer triangles, for the far set
  put(wears, g, plain = null) { return this.later({ wears, g, plain }); }
  lay(o) { if (o.fn) { this.run(o); return; } const { wears, g, plain, only } = o, into = (heap, q) => { if (!heap.has(wears)) heap.set(wears, []); heap.get(wears).push(q); }, full = only === 'far' ? null : this.ready(g, o); if (full) { into(this.full, full); if (o.got) o.got.push([wears, full]); }
    if (this.plain !== this.full && only !== 'near') { const q = plain ? this.ready(plain, o) : full || this.ready(g, o); if (only === 'far' || worth(wears, q)) into(this.plain, q); } }
  // in the frame it was asked for in, and what it puts down is made at once
  run({ fn, m, sky, only, got }) { const l = this.line, was = [this.m.clone(), this.sky, this.only, this.got, l && l.busy]; this.m.copy(m); this.sky = sky; this.only = only; this.got = got; if (l) l.busy = true; try { fn(this); } finally { this.m.copy(was[0]); [, this.sky, this.only, this.got] = was; if (l) l.busy = was[4]; } }
  ready(g, o) { const make = () => this.made(typeof g === 'function' ? g() : g, o); return this.tape ? this.tape.shape(make) : make(); }
  made(g, { m, sky }) { if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(m); geo(g, { box: true }); if (sky < 1) { const c = g.attributes.color; for (let i = 0; i < c.count; i++) c.setX(i, sky); }
    return g; }
  at(x, y, z, turn, fn) { const was = this.m.clone(), { ry = 0, rx = 0, rz = 0 } = typeof turn === 'number' ? { ry: turn } : turn || {}; this.m.multiply(new THREE.Matrix4().compose(V([x, y, z]), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')).clone(), ONE)); fn(this); this.m.copy(was); return this; }
  box(s, w, h, d, x = 0, y = 0, z = 0, { ry = 0, rx = 0, rz = 0 } = {}) { return this.put(s, () => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); return g.translate(x, y + h / 2, z); }); }
  cyl(s, r0, r1, h, x = 0, y = 0, z = 0, { axis = 'y', seg = 18, open = false } = {}) { const R = Math.max(r0, r1), make = (n) => { const g = new THREE.CylinderGeometry(r1, r0, h, n, 1, open); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); return g.translate(x, axis === 'y' ? y + h / 2 : y, z); }; return this.put(s, () => make(seg), () => make(Math.min(seg, R > 1.2 ? 16 : R > 0.35 ? 8 : 5))); }
  ball(s, r, x, y, z, detail = 2) { return this.put(s, () => new THREE.IcosahedronGeometry(r, detail).translate(x, y, z), () => (r < 0.3 && lights(s) ? new THREE.TetrahedronGeometry(r * 1.65) : new THREE.IcosahedronGeometry(r, Math.min(detail, r > 1.2 ? 1 : 0))).translate(x, y, z)); }   // (a bulb from far: four faces that show as much as the ball)
  ring(s, R, r, x, y, z, { rx = 0, ry = 0, seg = 40, arc = Math.PI * 2 } = {}) { const make = (thick, n, m) => new THREE.TorusGeometry(R, thick, n, m, arc).rotateX(rx).rotateY(ry).translate(x, y, z); return this.put(s, () => make(r, 8, seg), () => make(r * 1.2, 3, Math.min(seg, R > 1.5 ? 28 : R > 0.6 ? 16 : 10))); }
  outline(pts, holes = []) { const sh = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))); for (const h of holes) sh.holes.push(new THREE.Path(h.map(([a, b]) => new THREE.Vector2(a, b)))); return sh; }
  plan(s, pts, h, y = 0, holes = []) { const flip = (l) => l.map(([x, z]) => [x, -z]); return this.put(s, () => new THREE.ExtrudeGeometry(this.outline(flip(pts), holes.map(flip)), { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y, 0)); }
  side(s, pts, d, x = 0, y = 0, z = 0, { ry = 0 } = {}) { return this.put(s, () => { const g = new THREE.ExtrudeGeometry(this.outline(pts), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); if (ry) g.rotateY(ry); return g.translate(x, y, z); }); }
  // under: what its lower face wears, if not the same
  plate(s, four, t, under = s) { if (under !== s) { const up = four.map(V), n = up[1].clone().sub(up[0]).cross(up[3].clone().sub(up[0])); if (n.y < 0) up.reverse(); const [a, b, c, d] = up.map((p) => p.clone().setY(p.y - t - 0.012)), g = new THREE.BufferGeometry().setFromPoints([d, c, b, d, b, a]); g.computeVertexNormals(); this.put(under, g); }
    const top = four.map(V), n = top[1].clone().sub(top[0]).cross(top[3].clone().sub(top[0])); if (n.y < 0) top.reverse(); const low = top.map((p) => p.clone().setY(p.y - t)), tri = [], quad = (a, b, c, d) => tri.push(a, b, c, a, c, d);
    quad(...top); quad(low[3], low[2], low[1], low[0]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(low[i], low[j], top[j], top[i]); }
    const g = new THREE.BufferGeometry().setFromPoints(tri); g.computeVertexNormals(); return this.put(s, g); }
  tube(s, pts, r, seg = 7) { const up = new THREE.Vector3(0, 1, 0); for (let i = 0; i + 1 < pts.length; i++) { const a = V(pts[i]), b = V(pts[i + 1]), d = b.clone().sub(a), L = d.length(); if (L < 1e-5) continue;
      const turn = new THREE.Quaternion().setFromUnitVectors(up, d.normalize()), make = (g) => g.applyQuaternion(turn).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); this.put(s, () => make(new THREE.CylinderGeometry(r, r, L + r * 0.9, seg)), () => make(new THREE.CylinderGeometry(r * 1.2, r * 1.2, L, 3, 1, true))); } return this; }
  // a word from far: every stroke one flat sheet, held off its board, or it would sink into it (less for a lit one: dress() draws those as if they stood nearer)
  letters(s, text, h, x, y, z, t) { if (h < 0.4) return this; return this.afar(() => { for (const l of strokes(text, h).lines) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = l[i], [c, e] = l[i + 1]; this.put(s, new THREE.PlaneGeometry(Math.hypot(c - a, e - b) + t * 0.7, t).rotateZ(Math.atan2(e - b, c - a)).translate(x + (a + c) / 2, y + (b + e) / 2, z + (s.includes('/') ? 0.12 : 0.4))); } }); }
  bars(s, text, h, x, y, z, { t = h * 0.15, d = 0.06 } = {}) { return this.fine(() => { for (const l of strokes(text, h).lines) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = l[i], [c, e] = l[i + 1], L = Math.hypot(c - a, e - b);
      this.put(s, () => new THREE.BoxGeometry(L, t, d).rotateZ(Math.atan2(e - b, c - a)).translate(x + (a + c) / 2, y + (b + e) / 2, z));   // round where two bars meet and where one ends
      for (const [p, q] of i ? [[c, e]] : [[a, b], [c, e]]) this.put(s, () => new THREE.CylinderGeometry(t / 2, t / 2, d * 0.98, 14).rotateX(Math.PI / 2).translate(x + p, y + q, z)); } }).letters(s, text, h, x, y, z, t); }
  neon(s, text, h, x, y, z, r = h * 0.045) { for (const l of strokes(text, h).lines) this.tube(s, l.map(([a, b]) => [x + a, y + b, z]), r, 6); return this; }
  // a word on a board whose face is at z: flat letters, and the same word bent from tube lying on them. Unlit, a tube has its letter's own colour, so by day it is one word
  // (from far one sheet is both: its letter's colour by day, and by night the tube's light spread over the letter's width)
  sign(paint, tube, text, h, x, y, z, { t = h * 0.17, r = h * 0.03 } = {}) { return this.fine(() => { this.bars(paint, text, h, x, y, z + 0.012, { t, d: 0.03 }); this.neon(`${tube}/${paint}`, text, h, x, y, z + 0.027 + r * 0.5, r); }).letters(`${tube}/${paint}/${(2 * r / t).toFixed(2)}`, text, h, x, y, z, t); }
  // a car's bays: n of them side by side along x from x0, their backs at z, opening toward +z (or -z with d < 0)
  bays(n, x0, z, d = 6.9, wide = 4.2, s = 'white') { for (let i = 0; i <= n; i++) this.box(s, 0.12, 0.012, Math.abs(d), x0 + i * wide, 0.062, z + d / 2); this.box(s, n * wide + 0.12, 0.012, 0.12, x0 + n * wide / 2, 0.062, z); return this; }
  // a palm: a leaning ringed trunk and a head of folded fronds
  palm(x, z, h, turn = 0, lean = 0.5, y = 0) { return this.fine(() => { let px = x, pz = z, py = y; const N = 9; for (let i = 0; i < N; i++) { const f = i / N, nx = x + Math.cos(turn) * lean * (f + 1 / N) ** 1.8, nz = z + Math.sin(turn) * lean * (f + 1 / N) ** 1.8, ny = y + h * (i + 1) / N; this.tube('trunk', [[px, py, pz], [nx, ny, nz]], 0.19 - 0.07 * f, 9); this.cyl('trunk', 0.22 - 0.07 * f, 0.2 - 0.07 * f, 0.05, nx, ny - 0.1, nz, { seg: 9 }); px = nx; py = ny; pz = nz; }
    this.ball('straw', 0.34, px, py - 0.18, pz, 1); const M = 22;
    for (let k = 0; k < M; k++) { const a = turn + k * 2.39996, up = 1.05 - 1.75 * (k / M), L = 2.5 + 0.5 * Math.sin(k * 7.3), S = 7, rib = []; let u = 0, v = 0, g = up; for (let i = 0; i <= S; i++) { rib.push([u, v]); u += L / S * Math.cos(g); v += L / S * Math.sin(g); g -= 0.24 + 0.05 * (k % 3); }
      const tri = [], P = (i, side) => { const [r, q] = rib[i], f = i / S, wd = side * 0.42 * Math.sin(Math.PI * Math.min(1, 0.12 + f * 0.9)) ** 0.7; return new THREE.Vector3(px + Math.cos(a) * r - Math.sin(a) * wd, py + q - Math.abs(wd) * 0.55, pz + Math.sin(a) * r + Math.cos(a) * wd); };
      for (let i = 0; i < S; i++) for (const sd of [-1, 1]) { // the leaf is cut into fingers: every second strip is left narrow
        const a0 = P(i, 0), a1 = P(i + 1, 0), b0 = P(i, sd), b1 = P(i + 1, sd), mid = a0.clone().lerp(a1, 0.62), tip = b0.clone().lerp(b1, 0.75); sd < 0 ? tri.push(a0, mid, tip, a0, tip, b0.clone().lerp(a0, 0.35)) : tri.push(a0, tip, mid, a0, b0.clone().lerp(a0, 0.35), tip); }
      const geom = new THREE.BufferGeometry().setFromPoints(tri); geom.computeVertexNormals(); this.put('leaf', geom); } }).afar(() => { const bend = (f) => [x + Math.cos(turn) * lean * f ** 1.8, y + h * f, z + Math.sin(turn) * lean * f ** 1.8], head = bend(1), tri = []; this.tube('trunk', [0, 0.4, 0.75, 1].map(bend), 0.16);
      // each frond a bent ribbon, seen from both sides, as wide as what the cut leaf covers
      for (let k = 0; k < 22; k++) { const a = turn + k * 2.39996, L = 2.5 + 0.5 * Math.sin(k * 7.3), c = Math.cos(a), q = Math.sin(a); let u = 0, v = 0, g = 1.05 - 1.75 * (k / 22), was = null; for (let i = 0; i <= 7; i++) { const wd = { 0: 0.116, 2: 0.22, 5: 0.177, 7: 0.01 }[i]; if (wd) { const P = [-1, 1].map((e) => new THREE.Vector3(head[0] + c * u - q * wd * e, head[1] + v, head[2] + q * u + c * wd * e)); if (was) { const [m, n] = was, [o, r] = P; tri.push(m, n, r, m, r, o, m, r, n, m, o, r); } was = P; } u += L / 7 * Math.cos(g); v += L / 7 * Math.sin(g); g -= 0.24 + 0.05 * (k % 3); } }
      const geom = new THREE.BufferGeometry().setFromPoints(tri); geom.computeVertexNormals(); this.put('leaf', geom); }); }
}

// ---- what things wear. Everything painted is one material whatever its colour ----
const MATT = { as: 'painted', rust: 0, wear: 0.04, streak: 0.05, dust: 0.2, low: [0.25, 0.22], relief: 0.3, rough: 0.05 }, GLOSS = { as: 'painted', rust: 0, wear: 0.02, streak: 0, dust: 0.08, low: [0.15, 0.12], relief: 0.15, rough: -0.34, metal: 0.2 };
const PAINT = { olive: [0.150, 0.142, 0.072], white: [0.70, 0.68, 0.62], cream: [0.66, 0.55, 0.39], ochre: [0.60, 0.31, 0.055], orange: [0.60, 0.145, 0.03], brown: [0.115, 0.045, 0.022], teal: [0.028, 0.235, 0.235], mint: [0.33, 0.55, 0.47], coral: [0.62, 0.19, 0.125], mustard: [0.60, 0.35, 0.06], red: [0.46, 0.04, 0.026],
  green: [0.045, 0.15, 0.075], sky: [0.24, 0.44, 0.54], black: [0.022, 0.021, 0.02], grey: [0.26, 0.255, 0.24], stucco: [0.68, 0.46, 0.35], tin: [0.30, 0.115, 0.075], rusted: [0.20, 0.085, 0.045], trunk: [0.23, 0.165, 0.11], straw: [0.36, 0.25, 0.13] };
const SHINY = { chrome: [0.60, 0.60, 0.58], enamel: [0.76, 0.75, 0.70], redgloss: [0.50, 0.035, 0.022], tealgloss: [0.03, 0.27, 0.27], orangegloss: [0.62, 0.15, 0.03], cell: [0.012, 0.018, 0.04], glasspane: [0.03, 0.04, 0.045] };
// (the tar is swept: dust is what lies in patches)
const PLAIN = { asphalt: { colour: [0.066, 0.064, 0.063], dust: 0, relief: 0.45, rough: 0.08, vary: 0 }, concrete: { tint: [1.3, 1.3, 1.3], streak: 0.08, wear: 0.05, low: [0.2, 0.2], dust: 0.25 }, gravel: { dust: 0.2, local: 0.6 }, timber: { tint: [1.15, 1.05, 0.95], wear: 0.1 }, sandstone: { tint: [1.1, 1.15, 1.2], low: [0.3, 0.2] }, oldstone: { as: 'sandstone', colour: [0.27, 0.115, 0.075], low: [0.5, 0.3], dust: 0.12, streak: 0.4, wear: 0.08 }, leaf: { as: 'painted', colour: [0.115, 0.165, 0.05], twoSided: true, rust: 0, wear: 0, streak: 0, dust: 0.12, low: [0, 0], relief: 0, rough: 0.1 } };
const FLAT = { soffit: [0.7, 0.69, 0.66], asphalt: [0.066, 0.064, 0.063], concrete: [0.38, 0.35, 0.30], gravel: [0.42, 0.26, 0.17], timber: [0.26, 0.2, 0.15], sandstone: [0.5, 0.25, 0.14], leaf: [0.10, 0.14, 0.05], brick: [0.27, 0.10, 0.06] };
// what shines: [colour, power by night, and by day too (under the ground)]. A coloured tube is kept low: much over this and every colour burns to white
const SHINES = { tubewhite: [[1, 0.9, 0.72], 2.4], ceiling: [[1, 0.95, 0.86], 5], tubeteal: [[0.02, 0.9, 0.75], 1.4], tubecoral: [[1, 0.1, 0.04], 1.7], tubegold: [[1, 0.28, 0.04], 1.7], bulb: [[1, 0.74, 0.42], 8], globe: [[1, 0.86, 0.6], 3.2], minelamp: [[1, 0.74, 0.42], 7, true] };

const { Fn, float, vec2, vec3, uv, floor, fract, mod, smoothstep, mix, hash, positionWorld, cameraPosition, normalWorld, normalize, reflect, dot, pow, sin } = TSL;
const basic = (name) => { const m = new THREE.MeshBasicNodeMaterial(); m.name = name; m.setupEnvironment = () => null; return m; };
// bricks in a running bond, each burnt a little differently, pale joints; past the distance where a joint is under a pixel only the mean is left
function brick(light, S) { const m = basic('stops-brick'); m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), q = uv(), row = floor(q.y.div(0.078)), c = vec2(q.x.div(0.235).add(mod(row, 2).mul(0.5)), q.y.div(0.078)), id = floor(c), f = fract(c), px = TSL.fwidth(q.y).div(0.078), near = smoothstep(0.75, 0.2, px);
    const joint = smoothstep(0.0, 0.05, f.x).mul(smoothstep(1, 0.95, f.x)).mul(smoothstep(0.0, 0.13, f.y)).mul(smoothstep(1, 0.87, f.y)), h = hash(id.x.add(id.y.mul(131)).add(4000)), tone = mix(vec3(0.20, 0.062, 0.036), vec3(0.37, 0.145, 0.078), h);
    const alb = mix(vec3(0.27, 0.10, 0.06), mix(vec3(0.42, 0.35, 0.27), tone, joint), near).mul(mx_noise_float(vec3(q.mul(0.7), 2)).mul(0.12).add(1)); return light.fog(light.lit({ P, N, alb, rough: float(0.92), shadow: S.at(P, N) }).add(S.lampsOn(P, N, light.U).mul(alb)), P); })(); return m; }
// a tube lying on its painted letter: the letter's colour by day, its own light after dusk
// (its colours stand with the material and not in the graph, so the tubes of a place share one: ../../kit/worn.js)
const graphs = new WeakMap(), graphOf = (by, name, make) => { if (!graphs.has(by)) graphs.set(by, new Map()); const have = graphs.get(by); if (!have.has(name)) have.set(name, make()); return have.get(name); };
function neonOn(light, S, [colour, power], paint) { const m = wornBy(basic('stops-neon'), { paint: new THREE.Vector3(...paint), tube: new THREE.Vector3(...colour.map((v) => v * power)) }), own = (k) => vec3(ofWorn(new THREE.Vector3(), 'vec3', (w) => w[k]));
  m.colorNode = graphOf(S, 'neon', () => Fn(() => { const P = positionWorld, N = normalize(normalWorld), k = smoothstep(0.35, 0.8, light.U.night);
    return light.fog(light.lit({ P, N, alb: own('paint'), rough: float(0.6), shadow: S.at(P, N) }).add(own('tube').mul(k)), P); })()); return m; }
// the white underside of a roof: what comes up to it is from the court below, which is grey, not from the red land, so most of the ground's colour is taken out of its light
function soffit(light, S) { const m = basic('stops-soffit'); m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), c = light.lit({ P, N, alb: vec3(0.8), rough: float(0.95), shadow: S.at(P, N) }), grey = dot(c, vec3(0.3, 0.5, 0.2));
    return light.fog(mix(vec3(1, 0.985, 0.95).mul(grey), c, 0.12).mul(2.1).add(S.lampsOn(P, N, light.U).mul(0.3)), P); })(); return m; }
// a window: the sky in dark glass by day; by night a lit room behind it ('shopglass': a shop's, lit low and warm). share: how many of the rooms are lit (a room is 4.2 m wide)
function glass(light, share, colour = [1, 0.7, 0.38], power = 0.6) { const m = wornBy(basic('stops-glass'), { colour: new THREE.Vector3(...colour), power, share }), own = (type, first, k) => ofWorn(first, type, (w) => w[k]); m.colorNode = graphOf(light, 'glass', () => Fn(() => { const P = positionWorld, N = normalize(normalWorld), v = normalize(P.sub(cameraPosition)), r = reflect(v, N), f = float(0.06).add(pow(float(1).sub(dot(v.negate(), N).max(0)), float(5)).mul(0.9)), room = hash(floor(uv().x.div(4.2)).add(700));
    const inside = vec3(own('vec3', new THREE.Vector3(), 'colour')).mul(smoothstep(0.35, 0.8, light.U.night)).mul(own('float', 0, 'power')).mul(TSL.step(room, own('float', 0, 'share'))).mul(mix(float(0.55), float(1), fract(uv().y.div(3)))); return light.fog(mix(vec3(0.02, 0.026, 0.028), light.skyOf(vec3(r.x, r.y.abs(), r.z)), f).add(inside), P); })()); return m; }
// a swimming pool: pale blue floor through clear water, a net of light on it, the sky in it at a slant, and its own lamps by night
function pool(light, S) { const m = basic('stops-pool'); m.colorNode = Fn(() => { const P = positionWorld, t = TSL.time.mul(0.35), v = normalize(P.sub(cameraPosition)), q = P.xz, nx = mx_noise_float(vec3(q.mul(0.9), t)), nz = mx_noise_float(vec3(q.mul(0.9).add(23), t)), N = normalize(vec3(nx.mul(0.05), 1, nz.mul(0.05)));
    const net = pow(float(1).sub(mx_noise_float(vec3(q.mul(1.15).add(vec2(nx, nz).mul(0.5)), t.mul(1.3))).abs()), float(9)), alb = mix(vec3(0.05, 0.36, 0.42), vec3(0.32, 0.75, 0.74), net.mul(0.55)), f = float(0.03).add(pow(float(1).sub(dot(v.negate(), N).max(0)), float(5)).mul(0.95)), r = reflect(v, N);
    const c = light.lit({ P, N: vec3(0, 1, 0), alb, rough: float(1), shadow: S.at(P, vec3(0, 1, 0)) }).add(vec3(0.05, 0.62, 0.68).mul(net.mul(0.8).add(0.55)).mul(smoothstep(0.35, 0.8, light.U.night)).mul(0.85)); return light.fog(mix(c, light.skyOf(vec3(r.x, r.y.abs(), r.z)), f), P); })(); return m; }

const merged = (list) => { const g = list.length > 1 ? mergeGeometries(list) : list[0]; if (!g) throw new Error('stops: the shapes do not merge'); g.computeBoundingSphere(); return g; };
// a third of a shape is its colour, four numbers a point, and nearly all of it is the 1, 0, 0, 1 that geo() gives what has none: such a shape has a view of one list of them.
// Nothing writes on a shape's colour once it is put together
let ones = new Float32Array(0);
const plainly = (g) => { const A = g.attributes.color.array; for (let i = 0; i < A.length; i += 4) if (A[i] !== 1 || A[i + 1] !== 0 || A[i + 2] !== 0 || A[i + 3] !== 1) return g;
  if (ones.length < A.length) { ones = new Float32Array(2 * A.length); for (let i = 0; i < ones.length; i += 4) ones[i] = ones[i + 3] = 1; } g.setAttribute('color', new THREE.BufferAttribute(ones.subarray(0, A.length), 4)); return g; };
// what was put down, as meshes. far: everything solid in one paint, for a kilometre away
// more: a place's own surfaces, by the name its shapes were put down with: { make(light, S) -> a material, cast: does it throw a shadow }
// dress() does it in one go. dressSoon(breathe, ...the same) hands the frame back between two surfaces, once the time a piece of work may take is used up (breathe.spell): for a place that comes in
// while somebody looks
export const dress = (...a) => { const it = dressing(...a); let s; while (!(s = it.next()).done); return s.value; };
export async function dressSoon(breathe, ...a) { if (a[0].line) await a[0].settle(breathe); const it = dressing(...a); let s, from = performance.now(); while (!(s = it.next()).done) if (performance.now() - from >= (breathe.spell ? breathe.spell() : 1)) { await breathe(); from = performance.now(); } return s.value; }
function* dressing(w, kit, S, { far = false, name = 'stop', more = {} } = {}) {
  const group = new THREE.Group(), own = [], paint = [], shiny = [], plain = [], light = kit.light; group.name = `${name}-${far ? 'far' : 'near'}`;
  // (from far the depth steps are wider than a pane or a letter stands off its wall: these are drawn as if they stood nearer)
  const off = (mat) => { if (far) { mat.polygonOffset = true; mat.polygonOffsetFactor = -1; mat.polygonOffsetUnits = -4; } return mat; };
  const add = (g, mat, cast) => { const m = new THREE.Mesh(g, mat); m.name = `${name}-${mat.name}`; own.push(g); if (!mat.name.startsWith('kit')) own.push(mat); if (!cast) m.userData.noShadow = true; else (S.later = S.later || []).push(m); group.add(m); };
  for (const [s, list] of far ? w.away : w.of) { yield; if (!list.length) continue; if (s.includes('/')) { const [tube, on, dim = 1] = s.split('/'), [c, power] = SHINES[tube]; add(merged(list), off(neonOn(light, S, [c, power * dim], PAINT[on])), false); continue; }
    if (more[s]) { add(merged(list), more[s].make(light, S), !!more[s].cast); continue; }
    if (SHINES[s]) { const [c, power, always] = SHINES[s]; add(merged(list), kit.glow(c, { power, night: !always }), false); continue; }
    if (s === 'shopglass') { add(merged(list), off(glass(light, 1, [1, 0.56, 0.22], 0.2)), false); continue; } if (s === 'glass' || s === 'roomglass') { add(merged(list), off(glass(light, s === 'glass' ? 1 : 0.55)), false); continue; } if (s === 'pool') { add(merged(list), pool(light, S), false); continue; }
    if (s === 'soffit' && !far) { add(merged(list), soffit(light, S), false); continue; }
    if (s === 'brick' && !far) { add(merged(list), brick(light, S), true); continue; }
    const geometry = merged(list.map((g) => (far ? g.clone() : g))); own.push(geometry); if (far) paint.push([s, geometry, PAINT[s] || SHINY[s] || FLAT[s]]); else if (PAINT[s]) paint.push([s, geometry, PAINT[s]]); else if (SHINY[s]) shiny.push([s, geometry, SHINY[s]]); else if (PLAIN[s]) plain.push([s, geometry]); else throw new Error(`stops: nothing is called "${s}"`); }
  for (const [set, look, n] of [[paint, MATT, 'paint'], [shiny, GLOSS, 'gloss']]) if (set.length) { yield; group.add(kit.list(listOf({ [n]: { places: [{ x: 0, y: 0, z: 0 }] } }), { [n]: { part: partOf(`${name}-${n}`, set.map(([surface, geometry]) => ({ surface, geometry }))), wear: Object.fromEntries(set.map(([s, , colour]) => [s, { ...look, colour }])) } }, { shadow: S, ...(far ? { cast: false } : {}), name: `${name}-${n}` })); }
  if (plain.length) yield;
  if (plain.length) group.add(kit.one(partOf(`${name}-plain`, plain.map(([surface, geometry]) => ({ surface, geometry }))), { shadow: S, wear: PLAIN }));
  // the far version stands: its own pieces are done with. Those of the full one wait for an eye to come near, for good where none does, so each surface's are put together now:
  // one shape in the place of hundreds, and that much less to do when somebody arrives
  if (far && w.away !== w.of) { w.away.clear(); for (const [s, list] of w.of) if (list.length > 1) { yield; w.of.set(s, [plainly(merged(list))]); } }
  return { group, own };
}
export { MATT, GLOSS, PAINT, SHINY, PLAIN };   // the same paints for things drawn as one list of copies (../../props/index.js)
