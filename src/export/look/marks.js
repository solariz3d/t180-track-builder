// marks.js: WHAT LIES ON THE GROUND AND IS SEEN THROUGH: tyre marks, ruts, oil, drips, prints, trodden ways. The hub draws each by a shader on a sheet of its own; here a sheet becomes a see-through mesh on a
// picture painted once from the same sums. Two pictures serve all of them, and a third the props' own.
//
//   idOf(object, material)      which kind of mark a mesh of the hub's is, or null. toldOf(id, geometry): the four numbers a point its shader reads (how strong, of what kind), or null
//   split(pieces) -> { marks, rest }      a place's pieces (worldplace.js, `mark` says the kind)
//   laid(piece)   -> [piece]    its triangles, each on the part of a picture that says what its shader would, its height set. materialKey: 'mark_ground' | 'mark_spots' | 'mark_props'
//   lying(pieces, floors, at) -> pieces      what is laid, put on the ground it belongs to
//   wear(look, piece)           the material is made in that look (index.js) and the piece handed back
//   STEPS         how far off they are drawn (worldwrite.js stepped). IS: the names of the materials
//
// WHY THEY DO NOT FLICKER. The hub pulls such a sheet toward the eye; the game cannot. A sheet lies some 5 cm over what it is on, writes no depth, and is gone past STEPS' `to`: there the game still tells 3 cm apart
// (24 bits of depth, near 0.1 m: d x d / 1.7 million). They are cut in small squares, for the game measures to a square's middle.
// A POINT CARRIES NO STRENGTH in the game's file. So the strengths stand side by side in the picture, and a triangle takes the one nearest its own.
'use strict';
const fs = require('node:fs'), path = require('node:path'), SKIN = require('../worldskin.js'), { encodeDds } = require('../../texture/dds.js'), { packDds } = require('../worldpictures.js'), { noise, ss, mix3 } = require('./fxpictures.js'), { srgb } = require('./rules.js');
const LAND = [0.625, 0.33, 0.1875], LONG = 22, TALL = 1024, WIDE = 2048, STEPS = [{ cell: 60, from: 0, to: 200, shadows: false }], IS = /^mark_/, PROPS = path.join(__dirname, '../../../app/home/world/assets/props_small/marks_c.dds');
const times = (c, k) => c.map((v, i) => v * (Array.isArray(k) ? k[i] : k)), abs = Math.abs, clamp = (v) => Math.min(1, Math.max(0, v)), P = SKIN.perlin;
// lumps of so many metres on the long picture, which comes round again after LONG metres along; across, nothing needs to
const lumps = (e, s, m, seed) => { const wide = 32 * m; return noise(((e + wide / 2) / wide), s / LONG, 32, Math.max(1, Math.round(LONG / m)), seed); };

// ---- the long picture: a strip for each kind and strength, `wide` metres across, along it LONG metres. at(e, s) -> [r, g, b, how much], linear. After areas/grandstand/floor.js, aqueduct/cast.js, nuclear/index.js, cliffs/ground.js ----
const tyres = (strong, dark) => ({ dots: 192, wide: 2.3, at: (e, s) => { const tiny = lumps(e, s, 0.12, 3), small = lumps(e, s, 0.7, 5), off = abs(abs(e) - 0.8) + tiny * 0.012, tyre = ss(0.137, 0.105, off), ridge = ss(0.12, 0.15, off) * ss(0.235, 0.17, off), block = ss(0.28, 0.36, abs(((s / 0.11 + off * 3.5) % 1 + 1) % 1 - 0.5));
  const kept = ss(-0.24, -0.12, lumps(e, s, 11, 9) * 0.5 + small * 0.35 + tiny * 0.2 + (strong - 0.6) * 0.5) * strong, pressed = tyre * kept * (block * 0.45 + 0.5) * 0.8, pushed = ridge * kept * 0.5, a = pressed + pushed;
  return [...mix3(mix3(times(LAND, [0.42, 0.43, 0.47]), [0.1, 0.07, 0.06], dark), times(LAND, [1.2, 1.22, 1.25]), a > 0 ? pushed / a : 0), a]; } });
// (their walls lean to and from the sun in the hub; which way a rut runs is not known here, so both are a little darker)
const ruts = (strong) => ({ dots: 256, wide: 3.7, at: (e, s) => { const g = lumps(e, s, 1.5, 11), f = lumps(e, s, 0.4, 13), d = abs(e + g * 0.03) - 0.84, rut = ss(0.19, 0.09, abs(d)), ridge = ss(0.12, 0, abs(abs(d) - 0.25)), wall = ss(0.07, 0.13, abs(d)) * ss(0.25, 0.17, abs(d)), bar = ss(0.35, 0.65, abs((((s + abs(d) * 0.7) / 0.115) % 1 + 1) % 1 - 0.5) * 2);
  const worn = ss(0.22, 0.6, strong * 0.75 + (g * 0.5 + 0.5) * 0.35 + f * 0.17) * ss(0, 0.15, strong), k = (1 - rut * 0.25 + ridge * 0.1) * (1 - bar * rut * 0.12) * (1 - wall * 0.3) * (1 + f * 0.06); return [...times(LAND, k), Math.max(rut * 0.9, ridge * 0.5, ss(1.75, 0.9, abs(e)) * 0.34) * worn * ss(1.85, 1.7, abs(e))]; } });
const STRIPS = {
  'tyres': tyres(0.9, 0.1), 'tyres weak': tyres(0.5, 0.1), 'tyres dark': tyres(0.9, 0.65), 'tyres dark weak': tyres(0.5, 0.65), 'ruts': ruts(1), 'ruts weak': ruts(0.6), 'ruts faint': ruts(0.3),
  'yard': { dots: 192, wide: 8.4, at: (e, s) => { const k = Math.max(ss(0.55, 0.15, Math.min(abs(abs(e) - 1.1), abs(abs(e) - 3.1) + 0.12)), ss(5, 0, abs(e)) * 0.35) * (lumps(e, s, 3.3, 17) * 0.4 + 0.75); return [...mix3([0.52, 0.33, 0.21], [0.23, 0.18, 0.14], k), k * 0.62 * ss(4.1, 3.6, abs(e))]; } },
  'way': { dots: 128, wide: 4.2, at: (e, s) => { const m = lumps(e, s, 0.33, 19), trod = ss(1.7, 0.25, abs(e) + lumps(e, s, 1.4, 21) * 0.6 + m * 0.3); return [...times(LAND, [0.36, 0.33, 0.3]), trod * (0.27 + m * 0.16) * ss(2.05, 1.8, abs(e))]; } },
  'gravel': { dots: 192, wide: 8.7, at: (e, s) => { const small = lumps(e, s, 0.7, 23), rut = ss(0.75, 0.2, abs(abs(e) - 1.05) + small * 0.2), dens = ss(4, 2.2, abs(e) + small + lumps(e, s, 11, 25) * 1.1 + lumps(e, s, 2.8, 27) * 0.9) - rut * 0.3, stone = 1 + lumps(e, s, 0.11, 29) * 0.6 + lumps(e, s, 0.22, 31) * 0.3; return [...times(LAND, [0.72, 0.78, 0.86].map((v) => v * (1 - rut * 0.2) * Math.max(0.3, stone) ** 0.7)), ss(0, 0.14, stone - (1.55 - dens * 1.45)) * 0.95 * ss(4.3, 3.8, abs(e))]; } },
};
{ let x = 0; for (const s of Object.values(STRIPS)) { s.x = x; x += s.dots; } if (x !== WIDE) throw new Error(`marks: the strips are ${x} dots, not ${WIDE}`); }

// ---- the single ones: the street before the town's saloon above, below it four pools of oil's worth of squares, the last a foot's print ----
const SQUARE = 256, STREET = { wide: 13, deep: 6, near: 3.02 };   // m: areas/town_streets/saloon.js lays that sheet from KERB + 0.02 on
function street(x, z) {   // areas/town_streets/worn.js tarmarks
  const n = P, grit = n(x * 38, z * 38, 7), crack = (seed, thin) => ss(thin, thin * 0.35, abs(n(x * 0.62, z * 0.62, seed) + n(x * 3.1, z * 3.1, seed + 3) * 0.16)) * ss(-0.05, 0.12, n(x * 0.45, z * 0.45, seed + 9)), wob = n(x * 1.4, z * 1.4, 3) * 0.05, box = Math.max(abs(x - 1.1 + wob) - 1.5, abs(z - 5.9 + wob) - 1.05);
  const seam = Math.max(ss(0.045, 0.02, abs(z - 8.1 + n(x * 0.8, 2, 5) * 0.35)), crack(90, 0.03), ss(0.06, 0.03, abs(box))), oil = ss(0.15, 0.7, n(x * 1.3, z * 1.3, 44) + ss(1.4, 0.2, abs(z - 5.3)) * 0.35 - 0.12), worn = ss(0.1, 0.3, grit * 0.6 + n(x * 3, z * 3, 12) * 0.5), sand = ss(0.75, 0, z - 3.2 + n(x * 1.6, z, 25) * 0.3) * (grit * 0.3 + 0.75);
  let c = [0.066, 0.064, 0.063], a = worn * 0.6; for (const [colour, k] of [[times([0.098, 0.094, 0.088], grit * 0.3 + 1), ss(0.02, -0.02, box) * 0.8], [[0.020, 0.018, 0.017], oil * 0.85], [[0.018, 0.017, 0.017], seam * 0.85], [[0.36, 0.23, 0.15], sand * 0.65]]) { c = mix3(c, colour, k); a = Math.max(a, k); }
  return [...c, clamp(a) * ss(6.4, 5.7, abs(x)) * ss(9, 8.6, z)]; }
const oil = (seed) => (x, y) => { const X = x * 2, Y = y * 2, far = Math.hypot(X, Y), lobe = far + P(X * 0.8, Y * 0.8, seed) * 0.55 + P(X * 2.6, Y * 2.6, seed + 4) * 0.2 + P(X * 9, Y * 9, seed) * 0.08, drops = ss(0.3, 0.36, P(X * 4.5, Y * 4.5, seed + 9)) * ss(1.9, 1, far) * 0.6; return [0.115, 0.075, 0.052, Math.max(ss(1.02, 0.94, lobe) * 0.5 + ss(0.72, 0.5, lobe) * 0.38, drops) * ss(1.95, 1.7, far)]; };
const FOOT = [0.44, 0.62];   // m: the print's sheet
const foot = (x, y) => { const p = [x * FOOT[0] / 2, y * FOOT[1] / 2], oval = (c, r) => Math.hypot((p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1]), e = Math.min(oval([0.005, 0.068], [0.052, 0.082]), oval([-0.003, -0.085], [0.04, 0.056]), oval([0.011, -0.01], [0.034, 0.085]) + 0.15) + P(p[0] * 17, p[1] * 17, 2) * 0.22, rim = ss(1.1, 1.6, e) * ss(2.4, 1.6, e), dark = ss(1.5, 0.5, e); return rim * 0.3 > dark * 0.45 ? [...times(LAND, 1.2), rim * 0.3] : [...times(LAND, 0.4), dark * 0.45]; };
const SPOTS = [oil(3), oil(23), oil(43), foot];

const kept = new Map(), once = (k, f) => { if (!kept.has(k)) kept.set(k, f()); return kept.get(k); };
const paint = (name, W, H, at) => { const rgba = new Uint8Array(4 * W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [r, g, b, a] = at(x, y); rgba.set([srgb(r), srgb(g), srgb(b), Math.round(255 * clamp(a))], 4 * (y * W + x)); } const { bytes: b } = packDds(encodeDds({ width: W, height: H, rgba }), { most: 255 }); return { name, data: Buffer.from(b.buffer, b.byteOffset, b.length) }; };   // in blocks, a byte a dot
const PICTURE = {
  ground: () => once('ground', () => { const of = []; for (const s of Object.values(STRIPS)) for (let i = 0; i < s.dots; i++) of.push([s, ((i + 0.5) / s.dots - 0.5) * s.wide]); return paint('mark_ground.dds', WIDE, TALL, (x, y) => of[x][0].at(of[x][1], (1 - (y + 0.5) / TALL) * LONG)); }),
  spots: () => once('spots', () => paint('mark_spots.dds', 1024, 768, (x, y) => (y < 512 ? street(((x + 0.5) / 1024 - 0.5) * STREET.wide, STREET.near + (y + 0.5) / 512 * STREET.deep) : SPOTS[Math.floor(x / SQUARE)]((x % SQUARE + 0.5) / SQUARE * 2 - 1, 1 - (y - 512 + 0.5) / SQUARE * 2)))),
  // the props' own says what the ground's colour is times: here how much of it is hidden, by a dark of the land's own hue. Whole on the left, half as strong on the right
  props: () => once('props', () => { if (!fs.existsSync(PROPS)) throw new Error(`marks: a prop's mark is asked for, and its picture is not there: ${PROPS}`); const d = SKIN.readScan(fs.readFileSync(PROPS), 1), n = d.width; return paint('mark_props.dds', 2 * n, n, (x, y) => { const o = 4 * (y * n + x % n), m = [0, 1, 2].map((k) => d.rgba[o + k] / 255), low = Math.min(...m), a = 1 - low; return [...m.map((v, k) => (a > 0.01 ? LAND[k] * (v - low) / a : 0)), a * (x < n ? 1 : 0.5)]; }); }),
};

// ---- which part of which picture. told: the mean of a triangle's four numbers; put(u, v) -> [u, v] of the picture, v from its foot ----
const strip = (name) => { const s = STRIPS[name]; return { on: 'ground', put: (e, along) => [(s.x + 1 + (Math.min(0.5, Math.max(-0.5, e / s.wide)) + 0.5) * (s.dots - 2)) / WIDE, along / LONG] }; };
const spot = (i, u, v) => [(i * SQUARE + 1 + u * (SQUARE - 2)) / 1024, (1 + v * (SQUARE - 2)) / 768];
// yard, prints and props' marks lie over the land by some centimetres already: `lift` is what the game needs beside that, m
const KINDS = {
  'stand-marks': { told: 'aM', lift: 0.07, of: ([kind, seed, k, dark]) => { if (kind > 1.5) { const g = strip('gravel'); return { ...g, put: (s, e) => g.put(e, s) }; }   // (0.07: over the worn ground's own sheet, which is 3 cm and a sheet's 4 up)
    if (kind > 0.5) { const i = Math.floor(seed) % 3, r = k; return { on: 'spots', put: (s, e) => spot(i, s / (4 * r), e / (4 * r) + 0.5) }; } if (k < 0.2) return null; const t = strip(`tyres${dark > 0.4 ? ' dark' : ''}${k < 0.7 ? ' weak' : ''}`); return { ...t, put: (s, e) => t.put(e, s + seed) }; } },   // (seed: or all that begin side by side would be worn through at one spot)
  'cast-tracks': { told: 'color', lift: 0.04, of: ([, , , k]) => (k < 0.12 ? null : strip(`ruts${k > 0.8 ? '' : k > 0.45 ? ' weak' : ' faint'}`)) },
  'cliffs-walks': { told: 'aW', lift: 0.03, of: ([k]) => (k < 0.3 ? null : strip('way')) },
  'cliffs-prints': { told: 'aW', lift: 0.03, of: ([k]) => (k < 0.25 ? null : { on: 'spots', put: (x, y) => spot(3, x / FOOT[0] + 0.5, y / FOOT[1] + 0.5) }) },
  'props-marks': { told: 'aStrong', lift: 0.01, of: ([k]) => (k < 0.2 ? null : { on: 'props', put: (u, v) => [(u + (k > 0.72 ? 0 : 1)) / 2, 1 - v] }) },
  'town-tarmarks': { told: null, lift: 0.02, of: () => ({ on: 'spots', put: (u, v) => [(0.5 + u * 1023) / 1024, (256.5 + v * 511) / 768] }) },
  'yard-wear': { told: null, lift: 0.045, from: yard, of: null },
};
const idOf = (o, m) => [m.name, o.name].find((n) => Object.hasOwn(KINDS, n || '')) || null;
function toldOf(id, g) { const { told } = KINDS[id]; if (!told) return null; const a = g.attributes[told]; if (!a) throw new Error(`marks: ${id} has no ${told}`); const out = new Float32Array(4 * a.count); for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[4 * i + k] = a.getComponent(i, k); return out; }
// WHERE A MARK LIES: on the highest thing under it that is written, the land, a place's floor or a road, and LIE over that. The heights the hub gives its sheets are for the hub's own floors: beside the game's land, which is
// thinned, and its roads, which are lifted, they stood from half a centimetre to sixteen over the ground. A piece of a mark with nothing under it is left out
//   lying(pieces, floors, at) -> pieces     pieces: laid's. floors: [{ positions, indices }]. at(x, z): the land's height, or none
const LIE = 0.05, UNDER = 0.7, OVER = 0.15, BEND = 0.08, FLAT = 0.6, GRID = 4;   // m: over what it is on; so far under a mark, and over it, its floor is looked for; m a floor bends under one triangle, more is a thing that lies on it; how level a floor is (its up, 0 to 1); m
function lying(pieces, floors, at = null) {
  if (!pieces.length) return pieces; const box = [Infinity, Infinity, -Infinity, -Infinity], cells = new Map(), P = [], hold = (x, z) => { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], z); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], z); };
  for (const { positions: A } of pieces) for (let i = 0; i < A.length; i += 3) hold(A[i], A[i + 2]);
  const asked = new Set(); for (const { positions: A, indices: I } of pieces) for (let t = 0; t < I.length; t += 3) { const v = [0, 1, 2].map((k) => 3 * I[t + k]), [x0, x1, z0, z1] = [Math.min(...v.map((q) => A[q])), Math.max(...v.map((q) => A[q])), Math.min(...v.map((q) => A[q + 2])), Math.max(...v.map((q) => A[q + 2]))].map((q) => Math.floor(q / GRID)); for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) asked.add(`${i},${j}`); }
  for (const { positions: A, indices: I } of floors) for (let t = 0; t < I.length; t += 3) { const v = [3 * I[t], 3 * I[t + 1], 3 * I[t + 2]], xs = v.map((q) => A[q]), zs = v.map((q) => A[q + 2]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); if (x1 < box[0] || x0 > box[2] || z1 < box[1] || z0 > box[3]) continue;
    const e = [0, 1, 2].map((k) => A[v[1] + k] - A[v[0] + k]), f = [0, 1, 2].map((k) => A[v[2] + k] - A[v[0] + k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; if (!(n[1] > FLAT * Math.hypot(...n))) continue; const id = P.length; P.push([xs, zs, v.map((q) => A[q + 1])]);
    for (let i = Math.floor(Math.max(x0, box[0]) / GRID); i <= Math.floor(Math.min(x1, box[2]) / GRID); i++) for (let j = Math.floor(Math.max(z0, box[1]) / GRID); j <= Math.floor(Math.min(z1, box[3]) / GRID); j++) { const k = `${i},${j}`; if (!asked.has(k)) continue; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(id); } }
  const floorAt = (x, y, z) => { let best = -Infinity; const take = (h) => { if (h > best && h > y - UNDER && h < y + OVER) best = h; }; if (at) take(at(x, z)); for (const id of cells.get(`${Math.floor(x / GRID)},${Math.floor(z / GRID)}`) || []) { const [xs, zs, ys] = P[id], d = (zs[1] - zs[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (zs[0] - zs[2]); if (!d) continue; const a = ((zs[1] - zs[2]) * (x - xs[2]) + (xs[2] - xs[1]) * (z - zs[2])) / d, b = ((zs[2] - zs[0]) * (x - xs[2]) + (xs[0] - xs[2]) * (z - zs[2])) / d; if (a < -1e-4 || b < -1e-4 || a + b > 1.0001) continue; take(a * ys[0] + b * ys[1] + (1 - a - b) * ys[2]); } return best; };
  return pieces.flatMap((p) => { const positions = p.positions.slice(), kept = []; for (let t = 0; t < p.indices.length; t += 3) { const v = [0, 1, 2].map((k) => 3 * p.indices[t + k]), q = v.map((o) => [positions[o], positions[o + 1], positions[o + 2]]), h = q.map((c) => floorAt(...c)); if (!h.every(Number.isFinite)) continue;
      // a floor that bends under a long triangle: it is raised until its middle and the middles of its sides are over it too
      let more = 0; for (const w of [[1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]]) { const c = [0, 2].map((k) => w[0] * q[0][k] + w[1] * q[1][k] + w[2] * q[2][k]), own = w[0] * h[0] + w[1] * h[1] + w[2] * h[2], under = floorAt(c[0], own, c[1]); if (under - own < BEND) more = Math.max(more, under - own); }
      v.forEach((o, k) => { positions[o + 1] = h[k] + LIE + more; }); kept.push(p.indices[t], p.indices[t + 1], p.indices[t + 2]); }
    return kept.length ? [{ ...p, positions, indices: Uint32Array.from(kept) }] : []; });
}
const split = (pieces) => ({ marks: pieces.filter((p) => p.mark), rest: pieces.filter((p) => !p.mark) });

// a piece from corners: each triangle its own three points (worldpoints.js alike makes one of those that are the same)
const pieceOf = (p, on, { P: at, N, U }) => ({ positions: Float32Array.from(at), normals: Float32Array.from(N), uvs: Float32Array.from(U), indices: Uint32Array.from({ length: at.length / 3 }, (_, i) => i), materialKey: `mark_${on}`, is: p.mark, mark: p.mark, what: p.what, both: false, clear: true, sheet: false });
function laid(p) {
  const kind = KINDS[p.mark]; if (!kind) throw new Error(`marks: no kind is called ${p.mark}`); if (kind.from) return kind.from(p, kind.lift); const by = new Map(), { positions: at, normals: N, uvs: U, indices: I, told } = p; if (kind.told && !told) throw new Error(`marks: ${p.what} lost its strengths on the way`);
  for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], w = kind.of(told ? [0, 1, 2, 3].map((k) => (told[4 * v[0] + k] + told[4 * v[1] + k] + told[4 * v[2] + k]) / 3) : null); if (!w) continue; if (!by.has(w.on)) by.set(w.on, { P: [], N: [], U: [] }); const o = by.get(w.on);
    for (const q of v) { o.P.push(at[3 * q], at[3 * q + 1] + kind.lift, at[3 * q + 2]); o.N.push(N[3 * q], N[3 * q + 1], N[3 * q + 2]); o.U.push(...w.put(U[2 * q], U[2 * q + 1])); } }
  return [...by].map(([on, o]) => pieceOf(p, on, o));
}

// ---- the plant's yard is one sheet of 1,400 by 650 m whose marks are a sum over all of it. Here only the marks are laid: the same wheel lines, bent as the sum bends them, and the oil where the sum has it. The pale places the wind sweeps are left out ----
function yard(p, lift) {
  const { TRACKS, PAVING, topAt } = require('../../../app/home/world/areas/nuclear/layout.js'), [, x0, x1, z0, z1, top] = PAVING[0], { positions: A, uvs: U, indices: I } = p, [a, b, c] = I, q = (v) => [U[2 * v], U[2 * v + 1]], w = (v) => [A[3 * v], A[3 * v + 1], A[3 * v + 2]], [[ax, az], [bx, bz], [cx, cz]] = [a, b, c].map(q), [wa, wb, wc] = [a, b, c].map(w), det = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (!det) throw new Error('marks: the yard\'s sheet has no size');
  const world = (x, z) => { const s = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / det, t = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / det; return wa.map((v, k) => v + s * (wb[k] - v) + t * (wc[k] - v) + (k === 1 ? lift : 0)); };
  const bent = (x, z) => [P(x * 0.021, z * 0.021, 1) * 5, P(x * 0.021, z * 0.021, 7) * 5], from = (x, z) => { let r = [x, z]; for (let i = 0; i < 6; i++) { const d = bent(...r); r = [x - d[0], z - d[1]]; } return r; };
  const edge = (x, z) => ss(0, 9, Math.min(x - x0, x1 - x, z - z0, z1 - z) - 17 + P(x * 0.014, z * 0.014, 2) * 20 + P(x * 0.06, z * 0.06, 5) * 9 + P(x * 0.37, z * 0.37, 8) * 4), bare = (x, z) => x > x0 && x < x1 && z > z0 && z < z1 && topAt(x, z) <= top + 1e-6 && edge(x, z) > 0.4;
  const out = { ground: { P: [], N: [], U: [] }, spots: { P: [], N: [], U: [] } }, face = (on, corners) => { const o = out[on]; if (!corners.every((k) => bare(k[0], k[1]))) return; const at = corners.map((k) => world(k[0], k[1])), up = (at[1][2] - at[0][2]) * (at[2][0] - at[0][0]) - (at[1][0] - at[0][0]) * (at[2][2] - at[0][2]) > 0; for (const i of up ? [0, 1, 2] : [0, 2, 1]) { o.P.push(...at[i]); o.N.push(0, 1, 0); o.U.push(corners[i][2], corners[i][3]); } };
  const { put } = strip('yard'), ACROSS = [-4.2, -2.1, 0, 2.1, 4.2];
  for (const [tx, tz, ex, ez] of TRACKS) { const l = Math.hypot(ex - tx, ez - tz), n = Math.ceil(l / 1.5), dx = (ex - tx) / l, dz = (ez - tz) / l; let last = null; for (let i = 0; i <= n; i++) { const s = l * i / n, now = ACROSS.map((e) => [...from(tx + dx * s - dz * e, tz + dz * s + dx * e), ...put(e, s)]); if (last) for (let k = 0; k + 1 < now.length; k++) { face('ground', [last[k], last[k + 1], now[k + 1]]); face('ground', [last[k], now[k + 1], now[k]]); } last = now; } }
  const wet = (x, z) => ss(0.42, 0.62, P(x * 0.13, z * 0.13, 3) + P(x * 0.6, z * 0.6, 4) * 0.25) * ss(0, 0.4, P(x * 0.013, z * 0.013, 9)), GRID = 7;
  for (let x = x0 + GRID / 2; x < x1; x += GRID) for (let z = z0 + GRID / 2; z < z1; z += GRID) { let best = [0]; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const k = wet(x + i * 1.4, z + j * 1.4); if (k > best[0]) best = [k, x + i * 1.4, z + j * 1.4]; } if (best[0] < 0.35) continue;
    const [k, mx, mz] = best, r = 1.6 + 2.4 * k, i = abs(Math.round(mx * 3 + mz)) % 3, at = (u, v) => [mx + (2 * u - 1) * r, mz + (2 * v - 1) * r, ...spot(i, u, v)]; face('spots', [at(0, 0), at(1, 0), at(1, 1)]); face('spots', [at(0, 0), at(1, 1), at(0, 1)]); }
  return Object.entries(out).filter(([, o]) => o.P.length).map(([on, o]) => pieceOf(p, on, o));
}

function wear(look, p) {
  const { make, need, say } = look.own, name = p.materialKey, on = name.replace(IS, ''); make(name, 'ksPerPixel', 1, {}, [['txDiffuse', need(PICTURE[on]())[0]]], { alphaBlend: 1, depthMode: 1 });
  say(name, `[SHADER_REPLACEMENT_...]\nMATERIALS = ${name}\nCAST_SHADOWS = 0\n`); return p;
}
module.exports = { idOf, toldOf, split, laid, lying, LIE, wear, PICTURE, STRIPS, KINDS, STEPS, IS, LONG };
