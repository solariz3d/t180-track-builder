// app/home/world/areas/farms/leaves.js: WHAT THE FARMS' GREEN IS DRAWN WITH: one picture of sprigs, and the materials that read it.
//   paintSheet()     awaited once before leafy() is first called: brings the picture (leaves.bin, all its mips, pressed with gzip) and keeps it
//   paint(breathe)   makes it: tools/hub-leaves.cjs writes the file with this. Change a leaf here and run that again. mipsOf(bytes): the opened file as mips
//   sheetOf(THREE)   its texture. 1024 x 1024, four sprigs, root at the bottom: OLIVE long narrow leaves on a twig, VINE broad lobed ones, CLOVER small leaves in threes, STRAW
//                    dry stalks with ears. r a leaf's own tone (0.5 is 1), g and b the way it leans, a its outline. Smaller mips keep the same share of leaf
//   Leaves           gathers a plant's shape: card() a bent sprig, stem() wood or a cane, blade() one long leaf. colour in color.rgb, open sky in color.a; uv.x < 0
//                    says solid. part(kit, name) for kit.many, geometry(THREE) for near.js
//   leafy(kit, { shadow, own, crown, rough, lamp, thin })   the material of such a shape: leaves lit by the crown they are in, with the sun coming through them from behind. uv.x -1 and
//                    less is wood, -0.75 a leaf cut in the shape itself. crown: a palm's, whose uv.y says when a frond is lost, so no two crowns are as full.
//                    rough: how dull it is. lamp({ P, N }): the light of a lamp there, a node, added to the rest. thin: a node, how much of a leaf cut in the
//                    shape itself is there (the kit's thin.js, coverOf), where such a leaf is drawn wider than it is
//   rows(ctx, { shadow, eye })       a row of crop as a strip, for far off: broken into plants and leaves by noise, thin and yellow where color.a, the vigour, is low.
//                    Nearer than `eye.reach` (straw: `eye.straw`) it gives way to the plants themselves
import { partOf } from '../../kit/index.js';
import { askFor } from '../../again.js';
import { rng } from '../aqueduct/mesh.js';

export const OLIVE = 0, VINE = 1, CLOVER = 2, STRAW = 3;
const S = 1024, C = S / 2, D2 = Math.PI * 2;

// hands the frame back once `ms` have gone by since it last did, or the loader's own slice (breathe.spell) where that is shorter: await rest() inside any loop that could run long
export const pace = (breathe, ms = 4) => { let t = performance.now(); return async () => { if (performance.now() - t < Math.min(ms, breathe.spell ? breathe.spell() : ms)) return; await breathe(); t = performance.now(); }; };

let sheet = null, painted = null, coming = null;
export const paintSheet = () => (coming = coming || bring().then((m) => { painted = m; }, (e) => { coming = null; throw e; }));
async function bring() { const r = await askFor(new URL('./leaves.bin', import.meta.url)); if (!r.ok) throw new Error(`farms: leaves.bin answered ${r.status}`); return mipsOf(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())); }
export function mipsOf(all) { const mips = []; let o = 0; for (let n = S; n; n >>= 1) { mips.push({ data: all.slice(o, o + n * n * 4), width: n, height: n }); o += n * n * 4; } if (o !== all.length) throw new Error(`farms: leaves.bin holds ${all.length} bytes and not ${o}`); return mips; }
export function sheetOf(THREE) {
  if (sheet) return sheet; if (!painted) throw new Error('farms: await paintSheet() before the first leafy()');
  sheet = new THREE.DataTexture(painted[0].data, S, S, THREE.RGBAFormat, THREE.UnsignedByteType); sheet.mipmaps = painted; sheet.generateMipmaps = false; sheet.magFilter = THREE.LinearFilter; sheet.minFilter = THREE.LinearMipmapLinearFilter; sheet.wrapT = THREE.RepeatWrapping; sheet.anisotropy = 4; sheet.needsUpdate = true; return sheet;
}
export async function paint(breathe) {
  const rest = pace(breathe), d = new Float32Array(S * S * 4), R = rng(77), jobs = []; for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = 0.5; if (!(i & 0x3ffff)) await rest(); }
  // one leaf, put down for later (its chances are drawn now, in order), at (x, y) in its cell, 0..1, y up: inside(u along 0..1, v across) with its rib along `turn`; what lies under its lower edge is darkened first
  const leaf = (cell, x, y, turn, len, wide, tone, inside, rib = 0.18) => { const c = Math.cos(turn), s = Math.sin(turn), gx = 0.5 + (R() - 0.5) * 0.7, gy = 0.5 + (R() - 0.5) * 0.7, ox = (cell % 2) * C, oy = (cell >> 1) * C, r = Math.max(len, wide) * 1.05 + 0.01; jobs.push([ox, oy, x, y, c, s, len, wide, tone, inside, rib, gx, gy, r]); };
  const lay = async ([ox, oy, x, y, c, s, len, wide, tone, inside, rib, gx, gy, r]) => {
    for (const under of [true, false]) { const dx = under ? 0.006 : 0, dy = under ? -0.010 : 0, i0 = Math.max(2, Math.floor((x - r) * C)), i1 = Math.min(C - 3, Math.ceil((x + r) * C)), j0 = Math.max(2, Math.floor((y - r) * C)), j1 = Math.min(C - 3, Math.ceil((y + r) * C));
      for (let j = j0; j <= j1; j++) { if (!(j & 7)) await rest(); for (let i = i0; i <= i1; i++) { const px = i / C - x - dx, py = j / C - y - dy, u = (px * c + py * s) / len, v = (py * c - px * s) / wide, k = inside(u, v); if (k <= 0) continue; const o = ((oy + j) * S + ox + i) * 4;
        if (under) { if (d[o + 3] > 0) d[o] *= 0.66; continue; }
        const a = Math.min(1, k); if (a < 0.5 && d[o + 3] > a) continue; const mid = Math.exp(-Math.pow(v / rib, 2)), fold = Math.sign(v) * 0.16; d[o] = tone * (1 + 0.24 * mid - 0.12 * Math.abs(v)); d[o + 1] = gx - fold * s; d[o + 2] = gy + fold * c; d[o + 3] = a; } } } };
  const lance = (u, v) => (u <= 0 || u >= 1 ? 0 : (Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.8) - Math.abs(v)) * 8), oval = (u, v) => (u <= 0 || u >= 1 ? 0 : (Math.pow(Math.sin(Math.PI * Math.pow(u, 0.9)), 0.6) - Math.abs(v)) * 8), line = (u, v) => (u < 0 || u > 1 ? 0 : (1 - Math.abs(v)) * 2);
  const hand = (u, v) => { const x = u - 0.42, t = Math.atan2(v * 0.55, x), q = Math.hypot(x, v * 0.55), notch = Math.abs(t) > 2.7 ? 0.5 : 1; return ((0.40 + 0.13 * Math.cos(5 * t) + 0.025 * Math.cos(23 * t)) * notch - q) * 22; };
  const twig = (cell, x, y, a, l, n, each, bend = 0.5, w = 0.0045) => { let px = x, py = y, t = a; for (let i = 0; i < n; i++) { const st = l / n, nx = px + Math.cos(t) * st, ny = py + Math.sin(t) * st; leaf(cell, px, py, t, st * 1.15, w, 0.34, line); each(px, py, t, i / n, i); px = nx; py = ny; t += (R() - 0.5) * bend; } };
  const tone = () => 0.34 + R() * 0.34, up = Math.PI / 2;
  { const put = (x, y, t, f, i) => { for (const g of [-1, 1]) if (R() < 0.86) leaf(OLIVE, x, y, t + g * (0.55 + R() * 0.65), 0.10 + R() * 0.06, 0.015 + R() * 0.008, tone(), lance); }; for (const [y, a, l] of [[0.16, 2.35, 0.44], [0.22, 0.75, 0.46], [0.40, 2.2, 0.38], [0.45, 0.95, 0.38]]) twig(OLIVE, 0.5, y, a, l, 9, put); twig(OLIVE, 0.5, 0.02, up, 0.88, 17, put, 0.12, 0.007); }
  { const put = (x, y, t, f, i) => { if (i % 2 || R() < 0.45) { const g = i % 4 < 2 ? 1 : -1, a = t + g * (0.8 + R() * 0.6), l = 0.03 + R() * 0.05; leaf(VINE, x, y, a, l, 0.004, 0.42, line); leaf(VINE, x + Math.cos(a) * l * 0.8, y + Math.sin(a) * l * 0.8, a + (R() - 0.5) * 1.3, 0.17 + R() * 0.07, 0.16 + R() * 0.05, tone(), hand, 0.07); } }; for (const [x, a, l] of [[0.45, 2.15, 0.62], [0.55, 0.95, 0.66], [0.5, up, 0.84]]) twig(VINE, x, 0.03, a, l, 11, put, 0.35, 0.006); }
  { const put = (x, y, t, f, i) => { if (f < 0.12) return; const g = i % 2 ? 1 : -1, a = t + g * (0.7 + R() * 0.5), l = 0.035 + R() * 0.03, qx = x + Math.cos(a) * l, qy = y + Math.sin(a) * l, k = tone(); leaf(CLOVER, x, y, a, l, 0.003, 0.4, line); for (const b of [-1.05, 0, 1.05]) leaf(CLOVER, qx, qy, a + b, 0.055 + R() * 0.018, 0.017 + R() * 0.006, k * (0.9 + R() * 0.2), oval); }; for (let k = 0; k < 9; k++) twig(CLOVER, 0.46 + 0.01 * k, 0.02, up + (4 - k) * 0.17 + (R() - 0.5) * 0.1, 0.60 + R() * 0.30, 12, put, 0.16, 0.004); }
  for (let k = 0; k < 46; k++) { const x = 0.28 + R() * 0.44, a = up + (0.5 - x) * 1.7 + (R() - 0.5) * 0.5, l = 0.42 + R() * 0.46, t = tone() * 1.05, X = x + Math.cos(a) * l, Y = 0.01 + Math.sin(a) * l; leaf(STRAW, x, 0.01, a, l, 0.0042, t, line, 0.6); if (R() < 0.62) leaf(STRAW, X, Y, a + (R() - 0.5) * 0.6, 0.075 + R() * 0.03, 0.013, t * 1.15, oval, 0.4); else leaf(STRAW, x + Math.cos(a) * l * 0.5, Math.sin(a) * l * 0.5, a + (R() < 0.5 ? 0.7 : -0.7), 0.16 + R() * 0.1, 0.006, t * 0.9, lance); }
  for (const q of jobs) await lay(q);
  // the mips: colours meaned by how much leaf is in them, then each sprig's outline fattened until as much of its own picture is leaf as at full size (straw's thin lines need far more of it than a vine's leaves)
  const share = (a, n, q, k) => { const h = n >> 1, x0 = (q % 2) * h, y0 = (q >> 1) * h; let c = 0; for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) if (a[((y0 + y) * n + x0 + x) * 4 + 3] * k >= 0.5) c++; return c / (h * h); }, full = [], mips = [], bytes = async (a) => { const b = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) { b[i] = Math.max(0, Math.min(255, Math.round(a[i] * 255))); if (!(i & 0x1ffff)) await rest(); } return b; };
  for (let q = 0; q < 4; q++) { full.push(share(d, S, q, 1)); await rest(); }
  let a = d; for (let n = S; ; n >>= 1) { const o = a.slice(); if (n < S && n > 1) for (let q = 0; q < 4; q++) { let k = 1, lo = 0.5, hi = 6; for (let e = 0; e < 9; e++) { k = (lo + hi) / 2; if (share(a, n, q, k) < full[q]) lo = k; else hi = k; await rest(); } const h = n >> 1, x0 = (q % 2) * h, y0 = (q >> 1) * h; for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) o[((y0 + y) * n + x0 + x) * 4 + 3] *= k; } mips.push({ data: await bytes(o), width: n, height: n }); if (n === 1) break;
    const h = n >> 1, b = new Float32Array(h * h * 4); for (let y = 0; y < h; y++) { if (!(y & 7)) await rest(); for (let x = 0; x < h; x++) { const t = (y * h + x) * 4; let w = 0; const q = [0, 0, 0]; for (const e of [0, 1, n, n + 1]) { const s = (y * 2 * n + x * 2 + e) * 4, v = a[s + 3] + 1e-4; w += v; for (let c = 0; c < 3; c++) q[c] += a[s + c] * v; } for (let c = 0; c < 3; c++) b[t + c] = q[c] / w; b[t + 3] = w / 4; } } a = b; }
  return mips;
}

const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], along = (p, d, t) => p.map((v, k) => v + d[k] * t);
export class Leaves {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.ix = []; }
  get tris() { return this.ix.length / 3; }
  at(p, n, u, c, o) { this.p.push(...p); this.n.push(...n); this.u.push(...u); this.c.push(...c, o); return this.p.length / 3 - 1; }
  // a sprig from `root` along `dir`, len x wide m, its tip bent by `droop` m; lit(p) the normal it is lit with, open(p) its open sky 0..1
  card(cell, root, dir, side, len, wide, c, lit, open, droop = 0.1) { const d = unit(dir), q = unit(side), f = q[0] * d[0] + q[1] * d[1] + q[2] * d[2], s = unit(Math.abs(f) > 0.97 ? cross(d, [d[1], d[2], d[0]]) : q.map((v, k) => v - d[k] * f)), u0 = (cell % 2) * 0.5, v0 = (cell >> 1) * 0.5; let was = null; for (const t of [0, 0.55, 1]) { const m = along(root, d, len * t); m[1] -= droop * t * t; const row = [-0.5, 0.5].map((k) => { const p = along(m, s, wide * k); return this.at(p, lit(p), [u0 + (k + 0.5) * 0.5, v0 + t * 0.5], c, open(p)); }); if (was) this.ix.push(was[0], was[1], row[1], was[0], row[1], row[0]); was = row; } }
  stem(pts, c, sides = 3, open = 0.7) { let was = null; pts.forEach(([x, y, z, r], j) => { const row = []; for (let i = 0; i <= sides; i++) { const a = i / sides * D2, n = [Math.cos(a), 0, Math.sin(a)]; row.push(this.at([x + n[0] * r, y, z + n[2] * r], n, [-1 - a * r, y], c, Array.isArray(open) ? open[j] : open)); } if (was) for (let i = 0; i < sides; i++) this.ix.push(was[i], row[i], was[i + 1], was[i + 1], row[i], row[i + 1]); was = row; }); }
  blade(root, a, len, wide, rise, c, open) { const f = [Math.cos(a), 0, Math.sin(a)], s = [-f[2], 0, f[0]], N = 4; let was = null; for (let i = 0; i <= N; i++) { const t = i / N, m = along(root, f, len * (t - 0.18 * t * t)); m[1] += rise * Math.sin(t * 2.5) - len * 0.42 * t * t * t; const w = wide * (i === N ? 0.02 : 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t + 0.25))) / 2, n = unit([f[0] * (t - 0.35) * 0.9, 0.8, f[2] * (t - 0.35) * 0.9]), row = [-1, 1].map((k) => this.at(along(m, s, w * k), unit(along(n, s, k * 0.35)), [-1 - t * len, m[1]], c.map((v) => v * (0.85 + 0.3 * t)), open * (0.7 + 0.3 * t))); if (was) this.ix.push(was[0], was[1], row[1], was[0], row[1], row[0]); was = row; } }
  geometry(THREE, g = new THREE.BufferGeometry()) { for (const [k, at, m] of [['p', 'position', 3], ['n', 'normal', 3], ['u', 'uv', 2], ['c', 'color', 4]]) g.setAttribute(at, new THREE.Float32BufferAttribute(this[k], m)); g.setIndex(this.ix); return g; }
  part(kit, name) { return partOf(name, [{ geometry: this.geometry(kit.THREE), surface: 'painted' }]); }
}

// a plant's own tone and dryness: of its place in the row when near.js placed it (`own`, a varying), of its number when kit.many did
// BARKED: wood with a scan of bark on it (hub/scans.js, assets/trees). Its uv.x is -100 and less for a palm, -300 and less for an olive, and what is under that is the way round the trunk; uv.y, under 0, is
// the way down it: both in repeats of the picture. barks: { palm, olive }, or the wood keeps its plain tone
export const BARKED = { palm: -100, olive: -300 };
// BED: about this uv.x, the dark ground at a palm's foot, uv.y 0 in its middle and -1 at its rim, where it thins out in crumbs (leafy's palms)
export const BED = -25;
// STUB: under it, a stub on a near palm's trunk (leafy's palms): uv.x is STUB - 3 for each stub before it, and -1 to 1 across; uv.y -1 at its foot, 0 at its lip. The material tears the lip
export const STUB = -999;
export function leafy(kit, TSL, { shadow = null, own = null, crown = false, rough = 0.62, lamp = null, thin = null, barks = null, palms = false } = {}) {
  const { THREE, light } = kit, { Fn, float, vec2, vec3, texture, attribute, uv, positionWorld, normalWorld, cameraPosition, normalize, dot, mix, step, smoothstep, hash, instanceIndex, mx_noise_float, pow, max, length, dFdx, dFdy } = TSL, m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.name = 'farm-leaf'; m.alphaToCoverage = true; m.setupEnvironment = () => null; const pic = sheetOf(THREE);
  // dull: where one point of the picture holds many leaves, each leaning its own way, their shine is spread as wide as they lean. Kept as sharp as one leaf's, a crown far off threw the whole
  // sun back from a point or two, others in every picture. (Widening the shine by what a pixel holds: Kaplanyan and others, 2016; Tokuyoshi and Kaplanyan, 2019)
  m.colorNode = Fn(() => { const P = positionWorld, dull = mix(float(rough), float(1), smoothstep(0.03, 0.15, max(length(dFdx(P)), length(dFdy(P))))).toVar(), U = uv(), c = attribute('color', 'vec4'), t = texture(pic, U), solid = step(U.x, -0.5), v = own || vec2(hash(instanceIndex.add(5)), hash(instanceIndex.add(41)));
    const bed = U.x.lessThan(BED + 5).and(U.x.greaterThan(BED - 5)), stub = U.x.lessThan(STUB + 50), fibre = vec3(0).toVar(), share = mix(t.a.sub(0.5).div(TSL.fwidth(t.a).max(1e-4)).add(0.5).clamp(0, 1), thin || float(1), solid).toVar(); if (palms) TSL.If(bed, () => { share.mulAssign(smoothstep(0.95, 0.45, U.y.negate().add(mx_noise_float(P.mul(vec3(2.6, 0, 2.6))).mul(0.22)).add(mx_noise_float(P.mul(vec3(17, 0, 17))).mul(0.2)))); }).ElseIf(stub, () => { const k = U.x.sub(TSL.round(U.x.div(3)).mul(3)), h = U.y.add(1);   // fibres up the stub, coarse and fine, and how far each is torn down
      fibre.assign(vec3(mx_noise_float(vec3(U.x.mul(4.5), h.mul(0.8), 1)), mx_noise_float(vec3(U.x.mul(17), h.mul(2.5), 7)), h)); share.mulAssign(smoothstep(-0.03, 0.03, fibre.x.mul(0.26).add(fibre.y.mul(0.16)).add(0.86).sub(k.mul(k).mul(0.14)).sub(h))); }); TSL.Discard(share.lessThanEqual(0));   // how much of the point is leaf: as many of its samples are kept
    if (crown) TSL.Discard(U.y.greaterThan(TSL.select(U.y.lessThan(1), v.x.mul(0.45).add(0.55), v.y.mul(0.95).add(1.05))));   // a palm's fronds in the order they are lost: below 1 the green ones, above it the dead
    const bark = vec3(mx_noise_float(vec3(U.x.mul(60), U.y.mul(7), 3)).mul(0.3).add(1)).toVar(), Nw = normalize(normalWorld).toVar();
    // a palm's stem from afar: its rows of scales drawn on it, each dark at its foot and pale at its lip, and only their mean where a point holds a whole one; and its bed, crumbs of dark ground
    if (palms) { const a = vec2(U.x.div(0.2), U.x.div(-0.2)).sub(U.y.div(0.17)).toVar(), px = max(length(dFdx(a)), length(dFdy(a))).toVar(), stem = U.x.lessThan(BARKED.palm + 50).and(U.x.greaterThan(BARKED.palm - 50));
      TSL.If(stem, () => { const f = TSL.fract(a), n = TSL.floor(a), cell = hash(n.x.mul(31).add(n.y.mul(57)).add(4096)).mul(0.5).add(0.75); bark.assign(vec3(mix(mix(float(0.35), float(1.45), smoothstep(0.15, 0.8, f.x.add(f.y).mul(0.5))).mul(cell), float(0.9), smoothstep(0.35, 1, px)))); }).ElseIf(bed, () => { bark.assign(vec3(mx_noise_float(P.mul(23)).mul(0.35).add(mx_noise_float(P.mul(5)).mul(0.25)).add(1))); }); }
    if (palms) TSL.If(stub, () => { const lip = smoothstep(0.5, 0.95, fibre.z.add(fibre.y.mul(0.25))); bark.assign(mix(vec3(0.62, 0.58, 0.52), vec3(1.55, 1.28, 0.9), lip).mul(fibre.x.mul(0.55).add(fibre.y.mul(0.5)).add(1).max(0.2))); Nw.assign(normalize(Nw.add(vec3(fibre.y, fibre.x.mul(0.4), fibre.x).mul(0.45)))); });
    if (barks) { const ux = dFdx(U).toVar(), uy = dFdy(U).toVar(), Px = dFdx(P).toVar(), Py = dFdy(P).toVar(), on = palms ? U.x.lessThan(BARKED.palm + 50).and(stub.not()) : U.x.lessThan(BARKED.palm + 50), olive = U.x.lessThan(BARKED.olive + 50);
      TSL.If(on, () => { const q = U.sub(vec2(TSL.select(olive, float(BARKED.olive), float(BARKED.palm)), 0)), rgb = vec3(1).toVar(), s = vec2(0).toVar(), put = (b) => { const k = b.read(q, ux, uy); rgb.assign(k.rgb); s.assign(k.slope); }; TSL.If(olive, () => put(barks.olive)).Else(() => put(barks.palm));
        const a = TSL.cross(Py, Nw), b = TSL.cross(Nw, Px), wu = a.mul(ux.x).add(b.mul(uy.x)), wv = a.mul(ux.y).add(b.mul(uy.y)), k = TSL.sign(dot(Px, a)).div(TSL.sqrt(max(dot(wu, wu), dot(wv, wv)).max(1e-20)));
        bark.assign(rgb); Nw.assign(normalize(Nw.add(wu.mul(s.x).add(wv.mul(s.y)).mul(k).mul(1.4)))); }); }
    const tone = mix(vec3(t.r.mul(2)), bark, solid), dry = mix(smoothstep(0.55, 1, v.y).mul(0.5).add(smoothstep(0.94, 1, v.y).mul(0.45)).add(smoothstep(0.58, 0.7, t.r).mul(0.22)), float(0), solid), lum = dot(c.xyz, vec3(0.3, 0.6, 0.1));
    const alb = mix(c.xyz, vec3(1.45, 1.08, 0.52).mul(lum), dry).mul(tone).mul(v.x.mul(0.5).add(0.75)), lean = vec3(t.g.sub(0.5), t.b.sub(0.5).mul(0.7), t.b.sub(t.g)).mul(mix(float(1.5), float(0), solid)), N = normalize(Nw.add(lean).add(vec3(0, 0.12, 0)));
    const lit = shadow ? shadow.at(P, vec3(0, 1, 0)) : float(1), V = normalize(P.sub(cameraPosition)), sun = vec3(light.U.toSun), land = light.shadeOf ? light.shadeOf(P).x : float(1);
    const through = vec3(light.U.sunCol).mul(light.U.oSun).mul(land).mul(lit).mul(pow(dot(V, sun).max(0), float(3)).mul(0.5).add(0.10)).mul(mix(vec3(1.1, 1.0, 0.6), vec3(1.1, 1.25, 0.4), step(c.x, c.y))).mul(float(1).sub(step(U.x, -0.95))).mul(c.w);   // the sun through a leaf, yellower
    const k = light.lit({ P, N, alb, rough: dull, ao: c.w, shadow: lit.mul(mix(float(0.35), float(1), smoothstep(0.25, 0.75, c.w))) }).add(alb.mul(lamp ? through.add(lamp({ P, N })) : through)); return TSL.vec4(light.fog(shadow ? k.add(shadow.lampsOn(P, N, light.U).mul(alb).mul(1.8)) : k, P), share); })();
  return m; }

export function rows({ THREE, TSL, light }, { shadow = null, eye, far = 260 } = {}) {
  const { Fn, vec2, vec3, float, attribute, positionWorld, normalWorld, normalize, cameraPosition, length, smoothstep, mx_noise_float, uv, mix, max, log2, exp2, floor, fract, dFdx, dFdy } = TSL, m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.setupEnvironment = () => null;
  // px: the ground one point of the picture covers. A noise finer than that gives each point a chance value, another in every picture, and the beds glitter. Faded to its mean it tears no
  // gaps and a row is a smooth tube; so the leaves' noise grows instead, by doublings, and its clumps stay about a point wide. The broad ones only fade: they tear nothing by themselves
  m.colorNode = Fn(() => { const P = positionWorld, px = max(length(dFdx(P)), length(dFdy(P))).toVar(), kept = (per) => float(1).sub(smoothstep(0.4, 1.0, px.mul(per))),
      clumps = (by, per) => { const up = max(log2(max(px, 1e-5).mul(per).div(0.4)), 0).toVar(), t = fract(up).toVar(), q = P.mul(by).mul(exp2(floor(up).negate())).toVar(); return mix(mx_noise_float(q), mx_noise_float(q.mul(0.5)), t).div(TSL.sqrt(t.mul(t).add(t.oneMinus().mul(t.oneMinus())))); },
      c = attribute('color', 'vec4'), d = length(P.sub(cameraPosition)), near = smoothstep(far, far * 0.25, d), straw = TSL.step(c.y, c.x), reach = mix(float(eye.reach), float(eye.straw), straw), a = mx_noise_float(P.mul(vec3(1.1, 1.3, 1.1))).mul(kept(1.3)), b = clumps(mix(vec3(6, 5, 6), vec3(13, 1.6, 13), straw), mix(float(6), float(13), straw)),
      plant = mx_noise_float(vec3(P.x.mul(1.7), 0, P.z.mul(1.7))).mul(smoothstep(480, 120, d)).mul(kept(1.7)), patch = mx_noise_float(vec3(P.x.mul(0.31), 3, P.z.mul(0.31))), vigour = c.w, k = a.mul(0.34).add(b.mul(0.5).mul(near));
    TSL.Discard(k.add(0.60).lessThan(uv().y.mul(0.6).mul(near).add(uv().y.mul(0.12))));   // uv.y: 0 at the root, 1 at the top edge
    TSL.Discard(uv().y.greaterThan(vigour.mul(0.75).add(0.22).add(plant.mul(0.5)).add(patch.mul(0.22))).or(vigour.add(patch.mul(0.6)).add(plant.mul(0.35)).lessThan(0.40)));   // plants of unlike height, and where the water did not reach, none
    TSL.Discard(eye.on.greaterThan(0.5).and(d.lessThan(reach.mul(0.74)).or(d.sub(reach.mul(0.74)).div(reach.mul(0.2)).lessThan(b.add(0.5)))));   // here the plants themselves stand
    const alb = c.xyz.mul(mix(vec3(1.36, 1.06, 0.80), vec3(1), smoothstep(0.40, 0.85, vigour.add(patch.mul(0.35))))).mul(mix(vec3(1), vec3(1.30, 1.75, 1.0), smoothstep(150, 900, d).mul(TSL.step(c.x, c.y)))).mul(k.mul(0.8).add(1)).mul(mix(float(0.42), float(1.12), uv().y)).mul(straw.mul(0.35).add(1)), N = normalize(normalWorld.mul(0.55).add(vec3(a.mul(0.5), 0.85, b.mul(0.5)))), s = light.shadeOf(P), lit = shadow ? shadow.at(P, vec3(0, 1, 0)) : float(1), out = light.lit(alb, N, P, vec2(s.x.mul(lit), s.y));
    return light.fog(shadow ? out.add(alb.mul(shadow.lampsOn(P, normalize(normalWorld), light.U))) : out, P); })(); return m; }
