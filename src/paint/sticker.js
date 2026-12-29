// sticker.js: A GRAPHIC LAID ON A CAR AS A STICKER OF ITS OWN: a thin sheet a hair over the body, cut from the graphic's own outlines, so its edge is as sharp from a hand's breadth as from afar and
// it needs no picture; only a photograph and what was brushed carry one. Pure: no page, no card, no file.
//
//   layOn(S, design, lie, { font, pictures }) -> { parts, pictures, off, worst, twice, levels, sides, covered, frame, mid }        S: wrap.js surface(car)
//     design    { kind: 'shape' | 'text' | 'number' | 'picture' | 'brush' | 'group', name, design, text, colour, src, w, h, finish, layers: [{ x, y, turn, sx, sy, mirror, design }] }
//               w, h in metres as it is flat. A group's layers lie in its own flat metres round its middle, x right, y UP, the lowest first; mirror: that layer turned over
//     lie       { at, n, up, turn, sx, sy, mirror, edge: 'over' | 'stop', way: 'laid' | 'straight', eye }        turn against the clock as it is seen from outside; mirror: on the car's other side too
//     font      letters.js readFont's, for words and numbers · pictures: Map(src -> { width, height, rgba }), a picture's dots, read by whoever asks
//     parts     [{ layer: the way to it in a group's layers ([1], [1, 0]; [] for one graphic), ink: it is a design's second colour, finish, colour, picture: null | key, level, positions, normals, uvs, indices }], the lowest first; uvs from 0 to 1 over the graphic, v DOWN as in a picture
//     levels    how many sheets thick it is: each lies STEP over the one below it, the lowest BASE over the body · twice: how much of it lies double · covered: how much of it has car under it
//     sides     1, or 2 where the other side has it too · frame: its corners on the car (upper left, upper right, lower right, lower left), mid: its middle
//   stacked([{ id, levels, box }]) -> Map(id -> how many sheets lie under it)        in their order: only those that lie over one another are lifted over one another. box: boxOf(laid)
//   raised(part, sheets) -> positions, so many sheets higher
//   sheetFor(S, lie, w, h) -> the same as layOn's for one clear sheet, for a brush to paint on
'use strict';
const { PaintError } = require('./errors.js');
const { wideOf, outlinesOf, piecesOf } = require('./shapes.js');
const BASE = 0.002, STEP = 0.0005, LEAST = 0.005, MOST = 14;   // m: seen in the game, 2 mm neither flickers nor stands off
const FINISHES = [null, 'gloss', 'matte', 'metallic', 'pearl', 'chrome'], READS = { text: true, number: true, picture: true };
const three = (v, what) => { if (!Array.isArray(v) || v.length !== 3 || !v.every(Number.isFinite)) throw new PaintError('BAD_LIE', `a graphic's ${what} is three numbers`); return v; };
const size = (d) => { if (![d.w, d.h].every((v) => v >= LEAST && v <= MOST)) throw new PaintError('BAD_SIZE', `a graphic of ${d.w} x ${d.h} m`); };

const cut = new Map();   // a shape's or a word's pieces, from 0 to 1: the hand moves it many times a second and it stays the same
function pieces(d, font) {
  const long = Math.max(d.w, d.h), fine = 2 ** Math.ceil(Math.log2(Math.max(long, 0.05))), key = JSON.stringify([d.kind, d.design, d.text, d.colour, fine, d.kind === 'shape' ? 0 : font && font.name]); let p = cut.get(key);
  if (!p) { p = piecesOf(outlinesOf(d, font, fine)); cut.set(key, p); if (cut.size > 60) cut.delete(cut.keys().next().value); } return p;
}
/** A design as its leaves, the lowest first: [{ d, m: [a, b, c, d, e, f] }], (x, y) of the leaf at (a x + c y + e, b x + d y + f). */
function leaves(d, m = [1, 0, 0, 1, 0, 0], finish = null, deep = 0, out = [], way = []) {
  if (!d || typeof d !== 'object') throw new PaintError('BAD_DESIGN', 'there is no graphic'); const f = d.finish || finish; if (!FINISHES.includes(f)) throw new PaintError('BAD_DESIGN', `no finish ${f}`);
  if (d.kind !== 'group') { size(d); out.push({ d, m, finish: f, way }); return out; } if (deep > 12) throw new PaintError('BAD_DESIGN', 'groups in groups without end');
  for (const [i, l] of (d.layers || []).entries()) { const { x = 0, y = 0, turn = 0, sx = 1, sy = 1 } = l, c = Math.cos(turn), s = Math.sin(turn), X = l.mirror ? -sx : sx, n = [c * X, s * X, -s * sy, c * sy, x, y]; leaves(l.design, times(m, n), f, deep + 1, out, [...way, i]); } return out;
}
const times = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const put = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

function layOn(S, design, lie, { font = null, pictures = null } = {}) {
  three(lie.at, 'place'); three(lie.n, 'direction'); const { turn = 0, sx = 1, sy = 1 } = lie; if (![turn, sx, sy].every(Number.isFinite) || !sx || !sy) throw new PaintError('BAD_LIE', 'a graphic is turned and stretched by numbers');
  const all = leaves(design), c = Math.cos(turn), s = Math.sin(turn), M = [c * sx, s * sx, -s * sy, c * sy, 0, 0];
  let w = design.w, h = design.h; if (design.kind === 'group') { let X = 0, Y = 0; for (const { d, m } of all) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = put(m, a * d.w / 2, b * d.h / 2); X = Math.max(X, Math.abs(p[0])); Y = Math.max(Y, Math.abs(p[1])); } w = Math.max(w || 0, 2 * X, LEAST); h = Math.max(h || 0, 2 * Y, LEAST); }
  const W = Math.abs(sx) * w, H = Math.abs(sy) * h; if (W > MOST || H > MOST) throw new PaintError('BAD_SIZE', `a graphic of ${W} x ${H} m`);
  const out = { parts: [], pictures: {}, off: 0, worst: 0, twice: 0, levels: 0, sides: 1, covered: 0, frame: null, mid: null }, plan = planned(all, font, pictures, out);
  const one = (side) => {
    const m = (v) => (v && side ? [-v[0], v[1], v[2]] : v), on = S.on(m(lie.at), m(lie.n)), ask = { up: m(lie.up) || [0, 1, 0], w: W, h: H, turn: side ? -turn : turn, edge: lie.edge, eye: m(lie.eye) }, L = lie.way === 'straight' ? S.seen(on, ask) : S.lay(on, ask);
    // the other side is this one turned over; what is read is turned back about its own middle
    const G = side ? times([-1, 0, 0, 1, 0, 0], M) : M; const got = []; for (const p of plan) { const T = times(G, p.m), over = side && p.reads, list = p.pieces.map((q) => { const o = new Float64Array(q.length); for (let i = 0; i < q.length; i += 2) { const x = (q[i] - 0.5) * p.w * (over ? -1 : 1), y = (0.5 - q[i + 1]) * p.h; o[i] = T[0] * x + T[2] * y + T[4]; o[i + 1] = T[1] * x + T[3] * y + T[5]; } return o; });
      const g = S.cut(L, list, BASE + p.level * STEP), D = T[0] * T[3] - T[1] * T[2], uvs = new Float32Array(g.places.length); for (let i = 0; i < uvs.length; i += 2) { const x = g.places[i] - T[4], y = g.places[i + 1] - T[5], u = (T[3] * x - T[2] * y) / D / p.w; uvs[i] = 0.5 + (over ? -u : u); uvs[i + 1] = 0.5 - (T[0] * y - T[1] * x) / D / p.h; } got.push({ ...g, uvs }); }
    return { L, G, on, got, inside: (x, y) => { const q = back(G, x, y); return Math.abs(q[0]) <= w / 2 && Math.abs(q[1]) <= h / 2; } };
  };
  const first = one(false), sides = [first]; if (lie.mirror && !crosses(first.got, lie.at[0])) sides.push(one(true)); out.sides = sides.length;
  Object.assign(out, S.pulled(first.L, first.inside), measured(first, w, h)); out.mid = first.on.at;
  out.frame = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => corner(S, first, a * w / 2, b * h / 2));
  // all of one sheet that is of one colour, and of one graphic, is one part
  for (let i = 0, j; i < plan.length; i = j) { const p = plan[i]; for (j = i + 1; j < plan.length && plan[j].level === p.level && plan[j].way === p.way;) j++; const list = sides.flatMap((q) => q.got.slice(i, j)), n = list.reduce((k, g) => k + g.positions.length, 0), join = (what, per) => { const o = new Float32Array(n / 3 * per); let at = 0; for (const g of list) { o.set(g[what], at); at += g[what].length; } return o; }; if (!n) continue;
    const ni = list.reduce((k, g) => k + g.indices.length, 0), indices = n < 3 * 65536 ? new Uint16Array(ni) : new Uint32Array(ni); { let at = 0, v = 0; for (const g of list) { for (let k = 0; k < g.indices.length; k++) indices[at++] = g.indices[k] + v; v += g.positions.length / 3; } }
    out.parts.push({ layer: p.way, ink: !!p.ink, finish: p.finish, colour: p.colour, picture: p.picture, level: p.level, positions: join('positions', 3), normals: join('normals', 3), uvs: join('uvs', 2), indices }); }
  out.levels = plan.length ? plan[plan.length - 1].level + 1 : 0; return out;
}
/** What is to be cut, one entry a colour, with the sheet each lies on: what is of one colour and finish side by side in the order needs no second sheet. */
function planned(all, font, pictures, out) {
  const plan = []; let level = -1, last = null;
  for (const { d, m, finish, way } of all) {
    if (d.kind === 'picture' || d.kind === 'brush') { const q = pictures && pictures.get(d.src); if (!q) throw new PaintError('NO_PICTURE', "a graphic's picture was not read"); let key = Object.keys(out.pictures).find((k) => out.pictures[k] === q); if (!key) out.pictures[key = `p${Object.keys(out.pictures).length}`] = q; plan.push({ m, w: d.w, h: d.h, reads: d.kind === 'picture', pieces: [[0, 0, 1, 0, 1, 1, 0, 1]], colour: null, picture: key, finish, way, level: ++level }); last = null; continue; }
    if (d.kind !== 'shape' && !READS[d.kind]) throw new PaintError('BAD_DESIGN', `there is no graphic of the kind ${d.kind}`); if (!/^#[0-9a-f]{6}$/i.test(d.colour || '')) throw new PaintError('BAD_DESIGN', 'a graphic has a colour');
    for (const ink of pieces(d, font)) { const same = `${ink.colour}|${finish}`; if (same !== last) level++; last = same; plan.push({ m, w: d.w, h: d.h, reads: !!READS[d.kind], pieces: ink.pieces, colour: ink.colour.toLowerCase(), picture: null, finish, way, ink: ink.colour.toLowerCase() !== d.colour.toLowerCase(), level }); }
  }
  return plan;
}
const back = (T, x, y) => { const D = T[0] * T[3] - T[1] * T[2], a = x - T[4], b = y - T[5]; return [(T[3] * a - T[2] * b) / D, (T[0] * b - T[1] * a) / D]; };
/** Does it lie across the car's middle? Then the car shows it once, whatever was asked. */
const crosses = (got, x) => Math.abs(x) < 0.002 || got.some((g) => { for (let i = 0; i < g.positions.length; i += 3) if (g.positions[i] * Math.sign(x) < -0.002) return true; return false; });
function measured({ L, G }, w, h) {   // by 24 x 24 spots of it: how many triangles of the car each is on
  const N = 24, n = new Uint8Array(N * N), x = new Float64Array(L.x.length), y = new Float64Array(x.length); for (let i = 0; i < x.length; i++) { const p = back(G, L.x[i], L.y[i]); x[i] = (p[0] / w + 0.5) * N - 0.5; y[i] = (p[1] / h + 0.5) * N - 0.5; }
  for (let t = 0; t < 3 * L.n; t += 3) { const a = L.C[t], b = L.C[t + 1], c = L.C[t + 2], D = (x[b] - x[a]) * (y[c] - y[a]) - (x[c] - x[a]) * (y[b] - y[a]); if (Math.abs(D) < 1e-12) continue; const x0 = Math.max(0, Math.ceil(Math.min(x[a], x[b], x[c]))), x1 = Math.min(N - 1, Math.floor(Math.max(x[a], x[b], x[c]))), y0 = Math.max(0, Math.ceil(Math.min(y[a], y[b], y[c]))), y1 = Math.min(N - 1, Math.floor(Math.max(y[a], y[b], y[c])));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const s = ((i - x[a]) * (y[c] - y[a]) - (x[c] - x[a]) * (j - y[a])) / D, r = ((x[b] - x[a]) * (j - y[a]) - (i - x[a]) * (y[b] - y[a])) / D; if (s >= 0 && r >= 0 && s + r < 1 && n[j * N + i] < 9) n[j * N + i]++; } }
  let on = 0, two = 0; for (const v of n) { if (v) on++; if (v > 1) two++; } return { covered: on / N / N, twice: on ? two / on : 0 };
}
/** A corner of the graphic on the car; where the body ends before it, as far as the body goes and on from there in its direction. */
function corner(S, q, x, y) {
  const p = put(q.G, x, y), hit = S.spot(q.L, p[0], p[1]); if (hit) return hit; let k = 1; for (let i = 1; i <= 16; i++) { k = 1 - i / 16; if (S.spot(q.L, p[0] * k, p[1] * k)) break; }
  const a = S.spot(q.L, p[0] * k, p[1] * k) || q.on.at, b = S.spot(q.L, p[0] * k * 0.8, p[1] * k * 0.8) || q.on.at, l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), far = Math.hypot(p[0], p[1]) * (1 - k); return l > 1e-5 ? a.map((v, i) => v + (a[i] - b[i]) / l * far) : a;
}
const sheetFor = (S, lie, w, h) => layOn(S, { kind: 'picture', src: 'sheet', w, h }, lie, { pictures: new Map([['sheet', { width: 1, height: 1, rgba: null }]]) });

const boxOf = (laid) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const p of laid.parts) for (let i = 0; i < p.positions.length; i++) { const k = i % 3, v = p.positions[i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } return { lo, hi }; };
function stacked(list) { const out = new Map(), had = []; for (const { id, levels, box } of list) { let n = 0; for (const q of had) if ([0, 1, 2].every((k) => q.box.lo[k] <= box.hi[k] + 0.004 && box.lo[k] <= q.box.hi[k] + 0.004)) n = Math.max(n, q.top); out.set(id, n); had.push({ box, top: n + levels }); } return out; }
function raised({ positions, normals }, sheets) { if (!sheets) return positions; const o = new Float32Array(positions.length), by = sheets * STEP; for (let i = 0; i < o.length; i++) o[i] = positions[i] + normals[i] * by; return o; }
module.exports = { layOn, sheetFor, stacked, raised, boxOf, wideOf, BASE, STEP };
