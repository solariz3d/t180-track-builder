// houses.js: THE TOWN'S HOUSES WITH THEIR BOARDS, SHINGLES, STONE AND WINDOWS PAINTED. In the hub all of it is drawn by one formula (areas/town_streets/home.js), which the game cannot run. So the formula is run
// here, once for every dot of a picture, and each face of a house gets its own piece of that picture: no board is there twice, and paint has flaked where it has in the hub.
//
//   openHouses(look, { side }) -> { wear(piece) -> [piece] }   look: index.js openLook's. piece: one of worldplace.js's with what home.js reads at each point: homeL [u, v, open sky, kind + wear], homeT [root of the colour, chance].
//                                               What comes back has its uvs laid and names its material: walls and roofs, panes, the light of the lit panes, porch bulbs
//               .green(piece) -> [piece]      the plants of their yards: homeL [r, g, b, open sky], homeT [the lot's own two chances]. Cards cut to sprigs by the hub's own picture (areas/farms/leaves.bin), trunks as timber
//   formula()                -> the hub's own source of home.js, made to work on numbers: paint({ n, u, v, open, kind, tone, chance, dot }) -> { alb, glow }, each three rows of n
//   packed(rects, width)     -> how high the sheet is they need, each given its x and y
//
// THE FORMULA IS NOT COPIED. home.js is read and run with a stand-in for three's shader words, so a change to the houses in the hub is a change here; a word the stand-in does not know stops the write.
// NOT KEPT: the relief of boards and iron (its lines are painted, the sun does not lean on them), and what the hub works out finer than a dot of the picture.
'use strict';
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), PIC = require('./pictures.js'), { packDds } = require('../worldpictures.js'), { encodeDds } = require('../../texture/dds.js'), { MULT, layIn } = require('./cells.js'), { SHINE, GLOW, glowOf, lift, srgb } = require('./rules.js');
const TOWN = path.join(__dirname, '../../../app/home/world/areas/town_streets');
const TONE = require('../worldskin.js').TONE, NIGHT = 'NIGHT_SMOOTH';

// ---- numbers in the place of the shader's: a value has one to four rows, each a number or an array of N of them ----
let N = 0;
const each1 = (a, f) => { if (typeof a === 'number') return f(a); const o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = f(a[i]); return o; };
const each2 = (a, b, f) => { const p = typeof a === 'number', q = typeof b === 'number'; if (p && q) return f(a, b); const o = new Float32Array(N); if (p) for (let i = 0; i < N; i++) o[i] = f(a, b[i]); else if (q) for (let i = 0; i < N; i++) o[i] = f(a[i], b); else for (let i = 0; i < N; i++) o[i] = f(a[i], b[i]); return o; };
const each3 = (a, b, c, f) => { if ([a, b, c].every((v) => typeof v === 'number')) return f(a, b, c); const [p, q, r] = [a, b, c].map((v) => (typeof v === 'number' ? new Float32Array(N).fill(v) : v)), o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = f(p[i], q[i], r[i]); return o; };
class Num {
  constructor(c, of = null) { this.c = c; this.of = of; }
  toVar() { return new Num([...this.c]); }
  assign(v) { const w = rowsOf(v), n = this.c.length; if (w.length !== 1 && w.length !== n) throw new Error(`houses: ${w.length} numbers put where ${n} are`); this.c = this.c.map((_, k) => w[w.length === 1 ? 0 : k]); if (this.of) this.of.at.forEach((k, i) => { this.of.v.c[k] = this.c[i]; }); }
}
const isNum = (v) => v instanceof Num, rowsOf = (v) => (isNum(v) ? v.c : typeof v === 'number' ? [v] : (() => { throw new Error(`houses: ${typeof v} where a number was looked for`); })());
const wide = (...l) => { const n = Math.max(...l.map((c) => c.length)); if (l.some((c) => c.length !== 1 && c.length !== n)) throw new Error('houses: rows that do not go together'); return n; }, pick = (c, k) => c[c.length === 1 ? 0 : k];
const with1 = (f) => (a) => new Num(rowsOf(a).map((x) => each1(x, f)));
const with2 = (f) => (a, b) => { const p = rowsOf(a), q = rowsOf(b); return new Num(Array.from({ length: wide(p, q) }, (_, k) => each2(pick(p, k), pick(q, k), f))); };
const with3 = (f) => (a, b, c) => { const p = rowsOf(a), q = rowsOf(b), r = rowsOf(c); return new Num(Array.from({ length: wide(p, q, r) }, (_, k) => each3(pick(p, k), pick(q, k), pick(r, k), f))); };
const many = (f) => (a, b, ...more) => more.reduce((s, m) => f(s, m), f(a, b));

// three's own hash (three.tsl.js): a whole number below nought counts as nought there
const hashOf = (x) => { const s = (Math.imul(Math.max(0, Math.trunc(x)) >>> 0, 747796405) + 2891336453) >>> 0, w = Math.imul((s >>> ((s >>> 28) + 4)) ^ s, 277803737) >>> 0; return (((w >>> 22) ^ w) >>> 0) / 2 ** 32; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };   // (falls where a is the greater, as on the card)
const TWO = { add: (a, b) => a + b, sub: (a, b) => a - b, mul: (a, b) => a * b, div: (a, b) => a / b, equal: (a, b) => +(a === b), or: (a, b) => +!!(a || b), and: (a, b) => +!!(a && b), lessThan: (a, b) => +(a < b), greaterThan: (a, b) => +(a > b), max: Math.max, min: Math.min };
for (const [k, f] of Object.entries(TWO)) { const g = many(with2(f)); Num.prototype[k] = function (...a) { return g(this, ...a); }; }
for (const k of ['add', 'sub', 'mul', 'div']) Num.prototype[`${k}Assign`] = function (v) { this.assign(this[k](v)); };
Num.prototype.oneMinus = function () { return with1((x) => 1 - x)(this); };
for (const names of [['x'], ['y'], ['z'], ['w'], ['x', 'y'], ['x', 'y', 'z']]) Object.defineProperty(Num.prototype, names.join(''), { get() { const at = names.map((q) => 'xyzw'.indexOf(q)); if (at.some((k) => k >= this.c.length)) throw new Error(`houses: no .${names.join('')} of ${this.c.length} numbers`); return new Num(at.map((k) => this.c[k]), { v: this, at }); } });

const join = (n) => (...l) => { const c = l.flatMap(rowsOf); if (c.length !== n && c.length !== 1) throw new Error(`houses: ${c.length} numbers for ${n}`); return new Num(c.length === n ? c : Array(n).fill(c[0])); };
const dot3 = (p, q) => p.map((_, k) => each2(p[k], q[k], TWO.mul)).reduce((s, r) => each2(s, r, TWO.add)), len = (v) => new Num([each1(dot3(v.c, v.c), Math.sqrt)]);
// a branch goes by what a face is, never by the dot: one that did would need every way worked out
function chain(taken) { const next = (yes, fn) => { if (taken) return chain(true); const [v] = rowsOf(yes); if (typeof v !== 'number') throw new Error('houses: a branch that goes by the dot'); if (v) fn(); return chain(!!v); }; return { ElseIf: next, Else: (fn) => { if (!taken) fn(); } }; }
let point = null;   // what the formula asks of the point it is at
const WORDS = {
  Fn: (f) => (...a) => f(a), If: (yes, fn) => chain(false).ElseIf(yes, fn), float: join(1), vec2: join(2), vec3: join(3), vec4: join(4), attribute: (name) => { if (!point[name]) throw new Error(`houses: no "${name}" at a point`); return new Num([...point[name]]); },
  floor: with1(Math.floor), fract: with1((x) => x - Math.floor(x)), abs: with1(Math.abs), sin: with1(Math.sin), cos: with1(Math.cos), sqrt: with1(Math.sqrt), hash: with1(hashOf), max: many(with2(Math.max)), min: many(with2(Math.min)), step: with2((e, x) => +(x >= e)), smoothstep: with3(smooth), mix: with3((a, b, t) => a + (b - a) * t),
  length: len, normalize: (v) => v.div(len(v).max(1e-9)), cross: ({ c: a }, { c: b }) => new Num([[1, 2], [2, 0], [0, 1]].map(([i, j]) => each2(each2(a[i], b[j], TWO.mul), each2(a[j], b[i], TWO.mul), TWO.sub))), varying: (v) => v, fwidth: () => new Num([point.dot]),
  get positionWorld() { return new Num([0, 0, 0]); }, get normalWorld() { return new Num([0, 0, 1]); },
};
const TSL = new Proxy(WORDS, { get: (o, k) => { if (typeof k === 'string' && !(k in o)) throw new Error(`houses: home.js uses "${k}", which src/export/look/houses.js cannot work out yet`); return o[k]; } });

// the hub's noise (hub/noise.js), its slopes asked for one cell of the lattice at a time and kept
const slopes = new Map(), slope = (x, y, z) => { const { slopeAt } = require('../../../app/home/world/hub/noise.js'); let far = null; if (x < -512 || x > 511 || y < -8192 || y > 8191 || z < -512 || z > 511) return slopeAt(x, y, z); const k = (x + 512) * 1024 + z + 512; far = slopes.get(k); if (!far) slopes.set(k, far = new Uint8Array(16384)); const i = y + 8192; return (far[i] || (far[i] = slopeAt(x, y, z) + 1)) - 1; };
const lean = (h, x, y, z) => { const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); }, ease = (f) => f * f * f * (f * (f * 6 - 15) + 10);
function noise(p) {
  const q = rowsOf(p); if (q.length !== 3) throw new Error('houses: noise of a point in space only'); const flat = q.every((r) => typeof r === 'number'), n = flat ? 1 : N, [X, Y, Z] = q.map((r) => (typeof r === 'number' ? new Float32Array(n).fill(r) : r)), o = new Float32Array(n), h = new Uint8Array(8); let cx = NaN, cy = NaN, cz = NaN;
  for (let i = 0; i < n; i++) { const a = Math.floor(X[i]), b = Math.floor(Y[i]), c = Math.floor(Z[i]), x = X[i] - a, y = Y[i] - b, z = Z[i] - c; if (a !== cx || b !== cy || c !== cz) { cx = a; cy = b; cz = c; for (let k = 0; k < 8; k++) h[k] = slope(a + (k & 1), b + (k >> 1 & 1), c + (k >> 2)); }
    const s = ease(x), t = ease(y), r = ease(z), e = (k, z1) => { const l = lean(h[k], x, y, z1), m = lean(h[k + 1], x - 1, y, z1), g = lean(h[k + 2], x, y - 1, z1), d = lean(h[k + 3], x - 1, y - 1, z1), v = l + (m - l) * s; return v + (g + (d - g) * s - v) * t; }, near = e(0, z), far = e(4, z - 1); o[i] = 0.982 * (near + (far - near) * r); }
  return new Num([flat ? o[0] : o]);
}

let made = null;
function formula() {
  if (made) return made; const text = fs.readFileSync(path.join(TOWN, 'home.js'), 'utf8'), body = text.replace(/^import .*;\s*$/gm, '').replace(/^export function homely\(/m, 'return function homely('); if (body === text || /^\s*(import|export) /m.test(body)) throw new Error('houses: home.js is no longer laid out the way this file reads it');
  const { KIND } = require('../../../app/home/world/areas/town_streets/house.js'), THREE = { MeshBasicNodeMaterial: class {} }, homely = new Function('THREE', 'TSL', 'noise', 'KIND', body)(THREE, TSL, noise, KIND);
  const paint = ({ n, u, v, open, kind, tone, chance, dot }) => {
    N = n; point = { color: [u, v, open, kind], tone: [...tone, chance], dot }; let is = null, glow = null; const none = () => new Num([0, 0, 0]), light = { U: { night: new Num([1]) }, lit: (o) => { is = o; return none(); }, fog: (c) => { glow = c; return c; } };
    homely(light, { at: () => new Num([1]), lampsOn: none }); if (!is || !glow) throw new Error('houses: home.js gave no colour'); const full = (c) => [0, 1, 2].map((k) => (typeof c[k] === 'number' ? new Float32Array(n).fill(c[k]) : c[k])); return { alb: full(is.alb.c), glow: full(glow.c) }; };
  return made = { KIND, paint };
}

// ---- the faces and their places in the picture ----
// dots a metre: what one looks at, roofs, the stone of yard walls and the boards of sheds, what is thin, the yard's earth. All of them are drawn finer or coarser by one number till the picture is full
const DOTS = { wall: 72, roof: 48, rough: 44, thin: 40, earth: 14 }, PANE = [72, 100], PLAIN = 4, RIM = 2, THIN = 0.3, SHADE = 0.45;   // PANE: dots of a window, whose own u and v run from 0 to 1. RIM: dots each piece goes on past its edge. SHADE: how much of the sky's share under eaves and porch is painted
function facesOf({ l, t, indices: I }, KIND) {
  const n = l.length / 4, up = Int32Array.from({ length: n }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let k = 0; k < I.length; k += 3) for (const q of [I[k + 1], I[k + 2]]) { const a = top(I[k]), b = top(q); if (a !== b) up[b] = a; }
  const by = new Map(); for (let k = 0; k < I.length; k += 3) { const id = top(I[k]); if (!by.has(id)) by.set(id, []); by.get(id).push(I[k], I[k + 1], I[k + 2]); }
  const name = Object.fromEntries(Object.entries(KIND).map(([k, v]) => [v, k]));
  return [...by.values()].map((ix) => { const pts = [...new Set(ix)], u = pts.map((q) => l[4 * q]), v = pts.map((q) => l[4 * q + 1]), a = pts[0], box = [Math.min(...u), Math.min(...v), Math.max(...u), Math.max(...v)], is = name[Math.floor(l[4 * a + 3] + 0.02)]; if (!is) throw new Error(`houses: a face of a kind home.js does not know: ${l[4 * a + 3]}`);
    return { ix, pts, box, is, w: box[2] - box[0], h: box[3] - box[1], kind: l[4 * a + 3], tone: [t[4 * a], t[4 * a + 1], t[4 * a + 2]], chance: t[4 * a + 3], on: is === 'glass' && l[4 * a + 2] > 0.5 }; });
}
const dotsOf = (f, by) => { if (f.is === 'glass') return PANE.map((d, k) => Math.max(8, Math.ceil(d * by * (k ? f.h : f.w)))); if (f.is === 'plain') return [PLAIN, PLAIN]; const d = by * (f.is === 'earth' ? DOTS.earth : ['tin', 'shingle'].includes(f.is) ? DOTS.roof : ['stone', 'batten', 'logs'].includes(f.is) ? DOTS.rough : Math.min(f.w, f.h) < THIN ? DOTS.thin : DOTS.wall); return [f.w, f.h].map((m) => Math.max(2, Math.ceil(m * d))); };
function packed(rects, width) { let x = 0, y = 0, row = 0; for (const r of [...rects].sort((a, b) => b.H - a.H || b.W - a.W)) { if (r.W > width) return Infinity; if (x + r.W > width) { x = 0; y += row; row = 0; } r.x = x; r.y = y; x += r.W; row = Math.max(row, r.H); } return y + row; }
const lay = (faces, by) => faces.map((f) => { const d = dotsOf(f, by), turned = d[1] > d[0], [w, h] = turned ? [d[1], d[0]] : d; return { f, w, h, turned, W: w + 2 * RIM, H: h + 2 * RIM }; });   // turned: a tall face lies on its side, or it would leave a hole beside it
// the smallest picture they go into as sharp as they are meant to be, or the largest there may be
const sizeFor = (faces, side) => [side / 4, side / 2].find((s) => { const r = lay(faces, 1); return r.every((q) => Math.max(q.W, q.H) <= s) && packed(r, s) <= s / 2; }) || side;
// the finest that fits, no finer than asked for
function fitted(faces, side, tall = side) { let lo = 0, hi = 1, best = null; const tryIt = (by) => { const r = lay(faces, by), high = packed(r, side); return high <= tall ? { rects: r, by, high } : null; }; best = tryIt(1); if (best) return best; for (let k = 0; k < 9; k++) { const by = (lo + hi) / 2, got = tryIt(by); if (got) { best = got; lo = by; } else hi = by; } if (!best) throw new Error(`houses: ${faces.length} faces do not go into a picture of ${side} x ${tall}`); return best; }

// one face's dots: where each lies on the face, and how open the sky is there
function dotsIn({ f, w, h, W, H, turned = false }, l) {
  const n = W * H, u = new Float32Array(n), v = new Float32Array(n), open = new Float32Array(n), fw = Math.max(f.w, 1e-6), fh = Math.max(f.h, 1e-6), tri = []; for (let k = 0; k < f.ix.length; k += 3) { const [a, b, c] = [f.ix[k], f.ix[k + 1], f.ix[k + 2]].map((q) => [l[4 * q], l[4 * q + 1], l[4 * q + 2]]), d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(d) > 1e-9) tri.push([a, b, c, d]); }
  const even = f.pts.every((q) => Math.abs(l[4 * q + 2] - l[4 * f.pts[0] + 2]) < 1e-4) || !tri.length, one = l[4 * f.pts[0] + 2];
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const a = Math.min(1, Math.max(0, (x - RIM + 0.5) / w)), b = 1 - Math.min(1, Math.max(0, (y - RIM + 0.5) / h)), U = f.box[0] + fw * (turned ? b : a), V = f.box[1] + fh * (turned ? a : b); u[i] = U; v[i] = V; if (even) { open[i] = one; continue; }
    let most = -Infinity; for (const [a, b, c, d] of tri) { const s = ((U - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (V - a[1])) / d, t = ((b[0] - a[0]) * (V - a[1]) - (U - a[0]) * (b[1] - a[1])) / d, in_ = Math.min(s, t, 1 - s - t); if (in_ > most) { most = in_; open[i] = Math.min(1, Math.max(0, a[2] + (b[2] - a[2]) * s + (c[2] - a[2]) * t)); } } }
  return { n, u, v, open: even ? one : open, dot: turned ? Math.max(fw / h, fh / w) : Math.max(fw / w, fh / h) };
}
const picture = (width, height = width) => { const rgba = new Uint8Array(4 * width * height); for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255; return { width, height, rgba }; };
const press = (name, img) => { const data = Buffer.from(encodeDds(img)), { bytes } = packDds(data, { most: Infinity }); return { name, data: Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length) }; };   // in blocks whatever it costs: at four bytes a dot the row would take as much of the card as the whole town

const LIT = 128, LIFT = 0.015, SIDE = 4096;   // dots across a lit window's light; m: how far before its pane it hangs
const SPRIG = 128, CELLS = 8, WOOD = 16, CROWN = 0.5;   // dots of a sprig; sprigs across a sheet; steps of a colour's size that trunks are told apart by; how light a leaf stays that sees no sky
let sprigsOf = null; const sprigs = () => { if (sprigsOf) return sprigsOf; const all = zlib.gunzipSync(fs.readFileSync(path.join(TOWN, '../farms/leaves.bin'))), big = 1024; let o = 0; for (let n = big; n > 2 * SPRIG; n >>= 1) o += 4 * n * n; return sprigsOf = all.subarray(o, o + 16 * SPRIG * SPRIG); };   // the hub's own smaller copy, its outlines fattened there
function openHouses(look, { side = SIDE } = {}) {
  let block = 0, plants = 0; const { make, say, need } = look.own;
  function wear(p) {
    const { KIND, paint } = formula(), { homeL: l, homeT: t } = p, faces = facesOf({ l, t, indices: p.indices }, KIND), id = block++, bulbs = faces.filter((f) => f.is === 'bulb'), solid = faces.filter((f) => f.is !== 'bulb'), panes = solid.filter((f) => f.is === 'glass'), lit = panes.filter((f) => f.on), out = [];
    if (!solid.length) throw new Error('houses: a block with nothing in it');
    const wide = sizeFor(solid, side), tall = wide / 2, { rects } = fitted(solid, wide, tall), img = picture(wide, tall), uvs = new Float32Array(p.uvs.length);
    for (const r of rects) { const { f, w, h, W, H, x, y } = r, d = dotsIn(r, l), { alb } = paint({ ...d, kind: f.kind, tone: f.tone, chance: f.chance }), glass = f.is === 'glass';
      for (let j = 0, i = 0; j < H; j++) for (let k = 0; k < W; k++, i++) { const o = 4 * ((y + j) * wide + x + k), q = glass ? 1 : 1 - SHADE * (1 - (typeof d.open === 'number' ? d.open : d.open[i])); for (let c = 0; c < 3; c++) img.rgba[o + c] = srgb(alb[c][i] * q); }
      for (const q of f.pts) { const a = f.w > 1e-6 ? (l[4 * q] - f.box[0]) / f.w : 0.5, b = f.h > 1e-6 ? (l[4 * q + 1] - f.box[1]) / f.h : 0.5; uvs[2 * q] = (x + RIM + w * (r.turned ? b : a)) / wide; uvs[2 * q + 1] = 1 - (y + RIM + h * (1 - (r.turned ? a : b))) / tall; } }
    const sheet = need(press(`look_houses_${id}.dds`, img))[0], only = (list, materialKey) => { const { homeL, homeT, ...q } = p; return { ...q, uvs, indices: Uint32Array.from(list.flatMap((f) => f.ix)), materialKey, clear: false }; };
    out.push(only(solid.filter((f) => f.is !== 'glass'), make(`look_houses_${id}`, 'ksPerPixel', 1, {}, [['txDiffuse', sheet]])));
    if (panes.length) { const [spec, exp, c, most, e] = SHINE.glass, flat = need(PIC.plainOf('look_flat_n.dds', 128, 128, 255, 255))[0], white = need(PIC.plainOf('look_white.dds', 255, 255, 255, 255))[0], half = need(PIC.plainOf('look_half.dds', 128, 128, 128, 0))[0];
      out.push(only(panes, make(`look_houses_${id}_panes`, 'ksPerPixelMultiMap_NMDetail', 1 / TONE, { ksSpecular: spec, ksSpecularEXP: exp, fresnelC: c, fresnelEXP: e, fresnelMaxLevel: most, isAdditive: 0, useDetail: 1, detailUVMultiplier: MULT, shadowBiasMult: 0, detailNormalBlend: 0 }, [['txDiffuse', sheet], ['txNormal', flat], ['txMaps', white], ['txDetail', half], ['txNormalDetail', flat]]))); }
    if (lit.length) out.push(shining(p, lit, l, paint, id));
    if (bulbs.length) { const { homeL, homeT, ...q } = p, w = look.wear('glow', bulbs[0].tone.map((v) => v * v)), at = new Float32Array(p.uvs.length); for (let i = 0; i < at.length; i += 2) at.set(w.at, i); out.push({ ...q, uvs: at, indices: Uint32Array.from(bulbs.flatMap((f) => f.ix)), materialKey: w.name, clear: false }); }
    return out;
  }
  // THE LIGHT OF THE LIT PANES: a card a little before each, black by day, which only adds: sash bars, curtains and a blind stand in it as in the hub
  function shining(p, lit, l, paint, id) {
    const cols = Math.ceil(Math.sqrt(lit.length)), n = 2 ** Math.ceil(Math.log2(cols * LIT)), img = picture(n), P = [], M = [], U = [], ix = [];
    lit.forEach((f, i) => { const x0 = (i % cols) * LIT, y0 = Math.floor(i / cols) * LIT, r = { f, w: LIT - 2 * RIM, h: LIT - 2 * RIM, W: LIT, H: LIT }, d = dotsIn(r, l), { glow } = paint({ ...d, kind: f.kind, tone: f.tone, chance: f.chance });
      for (let j = 0, k = 0; j < LIT; j++) for (let q = 0; q < LIT; q++, k++) { const o = 4 * ((y0 + j) * n + x0 + q); for (let c = 0; c < 3; c++) img.rgba[o + c] = srgb(glow[c][k]); }
      const at = new Map(); for (const q of f.pts) { at.set(q, P.length / 3); for (let c = 0; c < 3; c++) { P.push(p.positions[3 * q + c] + LIFT * p.normals[3 * q + c]); M.push(p.normals[3 * q + c]); } U.push((x0 + RIM + r.w * (l[4 * q] - f.box[0]) / f.w) / n, 1 - (y0 + RIM + r.h * (1 - (l[4 * q + 1] - f.box[1]) / f.h)) / n); } for (const q of f.ix) ix.push(at.get(q)); });
    const name = `look_houses_${id}_light`, much = +glowOf(1, GLOW.night).toFixed(4); make(name, 'ksPerPixel', 0, {}, [['txDiffuse', need(press(`${name}.dds`, img))[0]]], { alphaBlend: 1, depthMode: 1 });
    say(name, `[SHADER_REPLACEMENT_...]\nMATERIALS = ${name}\nBLEND_MODE = ADD\nIS_TRANSPARENT = 1\nCAST_SHADOWS = 0\n\n[MATERIAL_ADJUSTMENT_...]\nMATERIALS = ${name}\nKEY_0 = ksEmissive\nVALUE_0 = ${much}, ${much}, ${much}\nCONDITION = ${NIGHT}\n`);
    const { homeL, homeT, ...q } = p; return { ...q, positions: new Float32Array(P), normals: new Float32Array(M), uvs: new Float32Array(U), indices: Uint32Array.from(ix), materialKey: name, clear: false };
  }
  // A plant's leaves are cards that show one of four sprigs, tinted as areas/farms/leaves.js leafy tints them: a cell of the sheet for each sprig and tint, tints brought together until they fit
  function green(p) {
    const { homeL: c, homeT: lot, ...q } = p, { uvs: U, indices: I } = p, id = plants++, n = c.length / 4, up = Int32Array.from({ length: n }, (_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, cards = new Map(), wood = new Map(), out = [];
    for (let k = 0; k < I.length; k += 3) for (const v of [I[k + 1], I[k + 2]]) { const a = top(I[k]), b = top(v); if (a !== b) up[b] = a; }
    const tint = (v) => [0, 1, 2].map((k) => c[4 * v + k] * (0.75 + 0.5 * lot[4 * v]));
    for (let k = 0; k < I.length; k += 3) { const v = top(I[k]), t = [I[k], I[k + 1], I[k + 2]]; if (U[2 * I[k]] < -0.5) { const w = tint(I[k]), key = w.map((x) => Math.round(srgb(x) / WOOD)).join(); if (!wood.has(key)) wood.set(key, { colour: w, ix: [] }); wood.get(key).ix.push(...t); } else { if (!cards.has(v)) cards.set(v, { ix: [], pts: new Set() }); const own = cards.get(v); own.ix.push(...t); t.forEach((x) => own.pts.add(x)); } }
    for (const { colour, ix } of wood.values()) { const leafy = colour[1] > colour[0], w = look.wear(leafy ? 'leaf' : 'scan:timber', colour), part = { ...q, indices: Uint32Array.from(ix) }; out.push({ ...part, ...layIn(part, w.at, w.metres), materialKey: w.name, clear: false }); }
    if (!cards.size) return out;
    for (const own of cards.values()) { const l = [...own.pts], mean = (f) => l.reduce((s, v) => s + f(v), 0) / l.length, open = mean((v) => c[4 * v + 3]); own.sprig = (mean((v) => U[2 * v]) >= 0.5 ? 1 : 0) + (mean((v) => U[2 * v + 1]) >= 0.5 ? 2 : 0); own.dry = lot[4 * l[0] + 1]; own.tint = [0, 1, 2].map((k) => mean((v) => tint(v)[k]) * (CROWN + (1 - CROWN) * open)); }
    let cells = null; for (let by = 6; !cells || cells.size > CELLS * CELLS; by *= 1.3) { cells = new Map(); for (const own of cards.values()) { const key = [own.sprig, ...own.tint.map((v) => Math.round(srgb(v) / by))].join(); if (!cells.has(key)) cells.set(key, { at: cells.size, own }); own.cell = cells.get(key).at; } }
    const S = SPRIG * CELLS, img = picture(S), src = sprigs(), uvs = new Float32Array(U.length);
    for (const { at, own } of cells.values()) for (let y = 0; y < SPRIG; y++) for (let x = 0; x < SPRIG; x++) { const s = 4 * (((own.sprig >> 1) * SPRIG + SPRIG - 1 - y) * 2 * SPRIG + (own.sprig & 1) * SPRIG + x), t = src[s] / 255, dry = smooth(0.55, 1, own.dry) * 0.5 + smooth(0.94, 1, own.dry) * 0.45 + smooth(0.58, 0.7, t) * 0.22, lum = 0.3 * own.tint[0] + 0.6 * own.tint[1] + 0.1 * own.tint[2], o = 4 * ((Math.floor(at / CELLS) * SPRIG + y) * S + (at % CELLS) * SPRIG + x);
      [1.45, 1.08, 0.52].forEach((d, k) => { img.rgba[o + k] = srgb((own.tint[k] + (d * lum - own.tint[k]) * dry) * t * 2); }); img.rgba[o + 3] = src[s + 3]; }
    for (const own of cards.values()) for (const v of own.pts) { const a = Math.min(1, Math.max(0, 2 * U[2 * v] - (own.sprig & 1))), b = Math.min(1, Math.max(0, 2 * U[2 * v + 1] - (own.sprig >> 1))); uvs[2 * v] = (own.cell % CELLS + a) / CELLS; uvs[2 * v + 1] = 1 - (Math.floor(own.cell / CELLS) + 1 - b) / CELLS; }
    out.push({ ...q, uvs, indices: Uint32Array.from([...cards.values()].flatMap((own) => own.ix)), materialKey: make(`look_houses_green_${id}`, 'ksPerPixelAT', lift(1.6), { ksAlphaRef: 0.5 }, [['txDiffuse', need(press(`look_houses_green_${id}.dds`, img))[0]]], { alphaTested: true }), clear: false }); return out;
  }
  return { wear, green };
}
const isLight = (name) => /^look_houses_\d+_light$/.test(name);
module.exports = { openHouses, formula, packed, facesOf, fitted, isLight, DOTS };
