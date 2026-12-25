// app/home/world/show/parts.js: WHERE A CAR'S LAMPS AND EXHAUST ENDS ARE, out of its own model (pure; no car's part is kept here, only the rules that find them).
//
//   lampsOf({ groups, box, fwd })    -> { head: end or null, tail: end or null }   end: { tris: Float32Array (its lit faces, three points each), lamps: [{ p, r, share }] }
//   clearOf(lamps, mouths) -> the same with what stands within IN_MOUTH of a mouth its fire leaves by ([[x, y, z]]) left out: that is no lamp
//   exhaustsOf({ groups, box, fwd }) -> [{ p, r }]                                 the pipes' open ends by their parts' names; none named, none given
//
// groups: [{ name: the material's, positions, indices, parts: [{ name: the mesh's, i0, ni }] }], as the hub holds a car merged by material; box: { lo, hi } in the same
// metres; fwd: 1 where the nose is at +z, else -1. An end is null where the car has no lamp there: nothing is guessed.
//
// THE RULE. A lamp is a material with a lamp's name AND in a lamp's place: the makers use the same lamp material for the gauges in the cockpit, so only what lies in
// the car's first or last ZONE of its length counts. A plain "light" is the head's in front and the tail's behind.

const HEAD = [/headlight_?bulb/i, /^light(\.\d+)?$/i], TAIL = [/brakelight_?bulb/i, /tail_?light_?bulb/i, /^rear_light(\.\d+)?$/i, /^glass_red(\.\d+)?$/i, /^light(\.\d+)?$/i];
const RED = /^red(\.\d+)?$/i, LAMPISH = /light|lamp/i, PIPE = /exhaust|tail_?pipe/i;   // plain red is a lamp only on a part that says it is one
export const ZONE = 0.2, NEAR = 0.16, MOST = 12, IN_MOUTH = 0.1;   // of the length; m: points of light nearer than this are one lamp; lamps an end
const STEP = 0.07;      // m: a long face is read at points this far apart, so a strip of few faces is as many lamps as a strip of many
const BACK = 0.3, LIP = 0.02, PIPE_R = [0.012, 0.2], SAME = 0.05;   // m: an exhaust's end lies this near the hindmost one; the depth of a pipe's end; its half-width; two shells of one pipe

const named = (list, s) => list.some((re) => re.test(s));
const endOf = (z, box, fwd) => { const len = box.hi[2] - box.lo[2], ahead = fwd >= 0 ? (box.hi[2] - z) / len : (z - box.lo[2]) / len; return ahead < ZONE ? 'head' : ahead > 1 - ZONE ? 'tail' : null; };
const runsOf = (g) => (g.parts && g.parts.length ? g.parts : [{ name: '', i0: 0, ni: g.indices.length }]);
const check = (car) => { if (!car || !Array.isArray(car.groups) || !car.box || !(car.box.hi[2] > car.box.lo[2])) throw new Error('SHOW: a car\'s groups and its box are needed'); };

export function lampsOf(car) {
  check(car); const { groups, box, fwd = 1 } = car, ends = { head: { tris: [], dots: [] }, tail: { tris: [], dots: [] } };
  for (const g of groups) {
    const name = String(g.name || ''), head = named(HEAD, name), tail = named(TAIL, name), red = RED.test(name); if (!head && !tail && !red) continue;
    for (const run of runsOf(g)) for (let k = run.i0; k + 2 < run.i0 + run.ni; k += 3) {
      const t = [0, 1, 2].map((j) => { const v = g.indices[k + j] * 3; return [g.positions[v], g.positions[v + 1], g.positions[v + 2]]; });
      const end = endOf((t[0][2] + t[1][2] + t[2][2]) / 3, box, fwd); if (end === null || !(end === 'head' ? head : tail || (red && LAMPISH.test(run.name)))) continue;
      const u = [0, 1, 2].map((a) => t[1][a] - t[0][a]), w = [0, 1, 2].map((a) => t[2][a] - t[0][a]), area = 0.5 * Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]);
      if (!(area > 1e-10)) continue;
      const E = ends[end]; for (const p of t) E.tris.push(...p);
      const n = Math.min(24, Math.max(1, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...w)) / STEP))), dots = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { const a = (i + 1 / 3) / n, b = (j + 1 / 3) / n; dots.push([0, 1, 2].map((q) => t[0][q] + u[q] * a + w[q] * b)); }
      for (const p of dots) E.dots.push([p, area / dots.length]);
    }
  }
  const made = (E) => { if (!E.tris.length) return null;
    const heaps = []; for (const [p, a] of E.dots) { let best = null, near = NEAR; for (const h of heaps) { const d = Math.hypot(h.s[0] / h.a - p[0], h.s[1] / h.a - p[1], h.s[2] / h.a - p[2]); if (d < near) { near = d; best = h; } }
      if (!best) heaps.push(best = { s: [0, 0, 0], a: 0, of: [] }); for (let q = 0; q < 3; q++) best.s[q] += p[q] * a; best.a += a; best.of.push(p); }
    const kept = heaps.sort((a, b) => b.a - a.a).slice(0, MOST), most = kept[0].a;
    const lamps = kept.filter((h) => h.a > most * 0.05).map((h) => { const p = h.s.map((x) => x / h.a); return { p, r: Math.max(0.012, ...h.of.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]))), share: Math.sqrt(h.a / most) }; });
    return { tris: new Float32Array(E.tris), lamps }; };
  return { head: made(ends.head), tail: made(ends.tail) };
}

export function clearOf(ends, mouths) {
  const off = (p) => !mouths.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < IN_MOUTH);
  const one = (E) => { if (!E) return null; const lamps = E.lamps.filter((l) => off(l.p)), tris = []; for (let k = 0; k < E.tris.length; k += 9) { const f = E.tris.subarray(k, k + 9); if (off([0, 1, 2].map((a) => (f[a] + f[a + 3] + f[a + 6]) / 3))) tris.push(...f); }
    return lamps.length && tris.length ? { tris: new Float32Array(tris), lamps } : null; };
  return { head: one(ends.head), tail: one(ends.tail) };
}

export function exhaustsOf(car) {
  check(car); const { groups, box, fwd = 1 } = car, ends = [];
  for (const g of groups) for (const run of runsOf(g)) {
    if (!PIPE.test(run.name)) continue;
    // the part's loose pieces: its points welded, joined by its faces
    const at = new Map(), of = new Map(), up = [], pts = [], root = (x) => { while (up[x] !== x) { up[x] = up[up[x]]; x = up[x]; } return x; };
    const id = (v) => { let x = of.get(v); if (x !== undefined) return x; const p = [0, 1, 2].map((a) => g.positions[v * 3 + a]), key = p.map((c) => Math.round(c * 1e4)).join(); x = at.get(key); if (x === undefined) { x = pts.length; pts.push(p); up.push(x); at.set(key, x); } of.set(v, x); return x; };
    for (let k = run.i0; k + 2 < run.i0 + run.ni; k += 3) { const a = root(id(g.indices[k])); up[root(id(g.indices[k + 1]))] = a; up[root(id(g.indices[k + 2]))] = root(a); }
    const pieces = new Map(); pts.forEach((p, x) => { const r = root(x); if (!pieces.has(r)) pieces.set(r, []); pieces.get(r).push(p); });
    for (const piece of pieces.values()) { const back = Math.min(...piece.map((p) => p[2] * fwd)), lip = piece.filter((p) => p[2] * fwd < back + LIP); if (lip.length < 3) continue;
      const lo = [0, 1].map((a) => Math.min(...lip.map((p) => p[a]))), hi = [0, 1].map((a) => Math.max(...lip.map((p) => p[a]))), r = Math.max(hi[0] - lo[0], hi[1] - lo[1]) / 2;
      if (r >= PIPE_R[0] && r <= PIPE_R[1]) ends.push({ p: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, back * fwd], r }); }
  }
  if (!ends.length) return [];
  const hind = Math.min(...ends.map((e) => e.p[2] * fwd)), out = []; if (endOf(hind * fwd, box, fwd) === 'head') return [];
  for (const e of ends.filter((x) => x.p[2] * fwd < hind + BACK).sort((a, b) => b.r - a.r)) if (!out.some((o) => Math.hypot(o.p[0] - e.p[0], o.p[1] - e.p[1]) < Math.max(SAME, o.r))) out.push(e);
  return out.sort((a, b) => a.p[0] - b.p[0] || a.p[1] - b.p[1]);
}
