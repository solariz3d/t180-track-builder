// worldroads.js: THE WORLD'S ROADS, AND WHAT STANDS BESIDE THEM, AS PIECES a kn5 can hold (worldplace.js meshesOf joins them). Pure: from the numbers the desert keeps.
//
//   roadPieces(kept, { paved, lift })   the tar or the packed earth of outside/landdraw.js roadsToKeep, one piece: uvs into roadPicture's picture, so that every line lies where the hub draws it.
//                                       Where a road gives way to another it is left out, as in the hub. lift: m over the ground. A yard (worldyard.js) is a piece by itself
//   roadPicture()                       { width, height, rgba }: COLUMNS side by side, each a road from edge to edge; it repeats every REPEAT metres along the road
//   roadSkin(sand)                      { colour, mask }: the same columns in the hub's own wear, for a road that is dressed (roadPieces' `dressed`): kept tar with wheel lines and dust, old tar with cracks, an earth road's ruts, sand in
//                                       tongues over the edges; mask: red the road's own grain, green the sand's. It repeats every SKIN.LONG metres; across() is how many metres its whole width stands for.
//                                       sand: the colour of what lies along the edges, linear
//                                       roadSkin(sand, 'drive'): a picture of its own for the roads somebody looks after (KEPT): the hub's lighter tar, whole, with whole lines; its columns are DRIVEN. Such roads are a piece by themselves, what: 'drive'
//   byGround(piece)                     [{ edge, piece }]: a road's triangles by which of EDGES the ground beside them is nearest to
//   sidePieces(bags, level)             { pieces, materials }: outside/made.js sidesOf's bags of one level ('close' | 'near' | 'far'), each a piece with a plain colour, the signs with their own picture (look/prints.js). What is light or shade is not in them
//   SIDE_LEFT                           the bags that are left out, and why
'use strict';
const YARD = require('./worldyard.js'), PRINTS = require('./look/prints.js');

// WIDE: the middle rank of the open country's roads (8 m, and what app/home/world/outside/widths.js adds to all of them)
// a line's sizes as roadside/ring/kept.js LINE and DASH and ranks.js linesOn have them; a road of WIDE metres stands for all, and on another the lines are as much wider as it is
const LINE = { at: 0.35, half: 0.09 }, DASH = { every: 9, long: 3 }, TWIN = { at: 0.16, half: 0.06 }, WIDE = 8.76, REPEAT = DASH.every;
const COLUMNS = ['earth', 'tar', 'edges', 'dashed', 'double'], ACROSS = 8, PX = { w: 256, h: 512 }, RIM = 0.03;   // ACROSS: columns the picture has room for; RIM: the share of a column kept clear at each side, or a smaller copy of the picture mixes two roads
const EARTH = [0.475, 0.28, 0.17], TAR = [0.09, 0.083, 0.076], WHITE = [0.5, 0.48, 0.44], YELLOW = [0.5, 0.31, 0.06];   // linear
const srgb = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));

function roadPicture() {
  const width = ACROSS * PX.w, height = PX.h, rgba = new Uint8Array(width * height * 4);
  // how much of a dot, `size` metres wide and x metres from a line's middle, the line covers
  const covers = (x, half, size) => Math.max(0, Math.min(1, (half - Math.abs(x)) / size + 0.5)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const c = Math.floor(x / PX.w), kind = COLUMNS[c] || 'tar', v = (((x % PX.w) + 0.5) / PX.w - 0.5) / (1 - 2 * RIM) * WIDE, s = (y + 0.5) / height * REPEAT, dx = WIDE / PX.w, ds = REPEAT / height; let col = kind === 'earth' ? EARTH : TAR;
    if (c >= 2 && kind !== 'tar') { col = mix(col, WHITE, covers(WIDE / 2 - LINE.at - Math.abs(v), LINE.half, dx)); if (kind === 'dashed') col = mix(col, YELLOW, covers(v, LINE.half, dx) * covers(s - REPEAT / 2, DASH.long / 2, ds)); if (kind === 'double') col = mix(col, YELLOW, covers(Math.abs(v) - TWIN.at, TWIN.half, dx)); }
    rgba.set([...col.map(srgb), 0], 4 * (y * width + x)); }
  return { width, height, rgba };
}

// ---- the dressed one: the colours of hub/roads_surface.js, as look/pictures.js roadOf has them, under this file's own lines ----
// WIDER: a street of BROAD metres and more has columns of its own, or its lines would come out twice as wide as they are
const BROAD = 13, WIDER = 17, WORN = [...COLUMNS, ...COLUMNS.slice(2).map((c) => `broad ${c}`)], SKIN = { LONG: 90, WIDTH: WIDE, W: 8192, H: 4096 };
// the two pictures. fresh: the tar's colour where it is kept (hub/roads_surface.js FRESH and DRIVE_TAR), kept: how well its lines are, sanded: how much sand has come on to it, whole: how much of the old tar the fresh one covers
const DRIVEN = ['edges', 'dashed', 'broad edges', 'broad dashed'], SETS = { road: { columns: WORN, wide: ACROSS, fresh: [0.098, 0.106, 0.126], kept: 0.71, sanded: 0.26, whole: null }, drive: { columns: DRIVEN, wide: DRIVEN.length, fresh: [0.156, 0.157, 0.161], kept: 1, sanded: 0.04, whole: 0.97 } };
const across = (set = 'road') => SETS[set].wide * WIDE / (1 - 2 * RIM);
// The desert's sand differs from place to place (worldskin.js sandAt) and a road's picture repeats: so there are a few pictures, each with the sand of one kind of ground along its edge, and each triangle wears the nearest.
// The four middles of the sand's colour along all the roads, by which half of the way is within 6 of 255 of it, and all but a twentieth within 15
const EDGES = [[202, 148, 111], [195, 133, 98], [206, 157, 121], [213, 171, 135]].map((c) => c.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }));
function byGround(p) {
  const { positions: P, indices: I } = p, { sandAt } = require('./worldskin.js'), far = (a, b) => (srgb(a[0]) - srgb(b[0])) ** 2 + (srgb(a[1]) - srgb(b[1])) ** 2 + (srgb(a[2]) - srgb(b[2])) ** 2, by = EDGES.map(() => []);
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [3 * I[t], 3 * I[t + 1], 3 * I[t + 2]], s = sandAt((P[a] + P[b] + P[c]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3, 4); let k = 0; for (let i = 1; i < EDGES.length; i++) if (far(s, EDGES[i]) < far(s, EDGES[k])) k = i; by[k].push(I[t], I[t + 1], I[t + 2]); }
  return by.flatMap((ix, edge) => (ix.length ? [{ edge, piece: { ...p, indices: Uint32Array.from(ix) } }] : []));
}
// A DOT OF IT IS AS WIDE AS IT IS HIGH TO A DRIVER: 0.9 cm across the road and 2.2 along it, for from a seat the way along is drawn that much shorter. At 3.3 across, every dot was a dash lying across the road.
// What lies on the tar is hub/roads_surface.js lookOf's, number for number, for a road KEPT so well with so much SAND come on to it (roadside/ring/ranks.js, its middle rank: most of the long roads are so or older, those by the hub fresher). Its noise is read so that it comes
// round after LONG metres; and near that place both halves of the road are alike, so that a stretch may be laid the other way round (roadPieces) with no line where two meet
const ALIKE = 9, bare = {};
function tarOf(set) {
  if (bare[set]) return bare[set]; const { columns, wide, fresh: FRESH, kept: KEPT_BY, sanded: SANDED, whole } = SETS[set]; const stones = (() => { const { readScan } = require('./worldskin.js'), { width: n, rgba } = readScan(require('node:fs').readFileSync(require('node:path').join(__dirname, '../../app/home/world/assets/kit/asphalt_c.dds')), 1), lin = Float32Array.from({ length: n * n }, (_, i) => (rgba[4 * i + 1] / 255) ** 2.2), mean = lin.reduce((s, v) => s + v, 0) / lin.length; return (u, v) => lin[Math.floor((v - Math.floor(v)) * n) * n + Math.floor((u - Math.floor(u)) * n)] / mean; })(); const { LONG, H } = SKIN, W = SKIN.W * wide / ACROSS, d = require('./worldskin.js').drift(), one = W / wide, rgb = new Float32Array(W * H * 3), sands = new Float32Array(W * H), ss = (a, b, x) => { const t = x <= a === a < b ? 0 : (x - a) / (b - a); return t >= 1 ? 1 : t <= 0 ? 0 : t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, clamp = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
  const nz = (c, u, v) => { const x = (u - Math.floor(u)) * 256, y = (v - Math.floor(v)) * 256, i = x | 0, j = y | 0, a = x - i, b = y - j, i0 = i & 255, i1 = (i + 1) & 255, j0 = (j & 255) << 8, j1 = ((j + 1) & 255) << 8; return ((d[4 * (j0 + i0) + c] * (1 - a) + d[4 * (j0 + i1) + c] * a) * (1 - b) + (d[4 * (j1 + i0) + c] * (1 - a) + d[4 * (j1 + i1) + c] * a) * b) / 255; };
  const covers = (x, half, size) => clamp((half - Math.abs(x)) / size + 0.5), hash = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }, ds = LONG / H, CELL = LONG / 10;
  const DUST = [0.5, 0.315, 0.205], LINES = [0.66, 0.655, 0.63], MIDDLE = [0.72, 0.4, 0.045], c = [0, 0, 0], to = (q, k) => { for (let i = 0; i < 3; i++) c[i] = lerp(c[i], q[i], k); };
  const blown = SANDED * 0.86, fresh = whole === null ? KEPT_BY * (ss(0.45, 0.9, KEPT_BY) * 0.45 + 0.55) : whole, [far, near] = [[0.94, 0.6, 0.05], [0.66, 0.46, 0]].map(([a, b, more]) => lerp(a, b, blown) + more);
  for (let y = 0; y < H; y++) { const s = (1 - (y + 0.5) / H) * LONG, t = s / LONG, end = Math.min(s, LONG - s), same = ss(2 * ALIKE, ALIKE, end);   // (the first row is the picture's top, v = 1)
    for (let x = 0; x < W; x++) {
      const col = Math.floor(x / one), broad = columns[col].startsWith('broad'), kind = columns[col].replace('broad ', ''), metres = broad ? WIDER : WIDE, half = metres / 2, dx = metres / (1 - 2 * RIM) / one, v = (((x % one) + 0.5) / one - 0.5) / (1 - 2 * RIM) * metres, av = Math.abs(v), o = col * 0.137;
      // a noise there, and near the end of the length the other half's
      const at = (k, m, times) => (same < 1 ? lerp(nz(k, v / m + o, times * t), same > 0 ? nz(k, av / m + o, times * t) : 0, same) : nz(k, av / m + o, times * t)), lies = (k, a, p, b, q) => (same < 1 ? lerp(nz(k, a * v + p * t + o, b * v + q * t), same > 0 ? nz(k, a * av + p * t + o, b * av + q * t) : 0, same) : nz(k, a * av + p * t + o, b * av + q * t));
      const big = at(0, 41, 2), mid = at(1, 7.3, 12), fine = at(2, 1.45, 62); let sand;
      if (kind === 'earth') { const rut = ss(0.5, 0.12, Math.abs(av - 0.86)), k = rut * 0.75 + big * 0.25, m = (1 - rut) * mid * 0.6; for (let i = 0; i < 3; i++) c[i] = lerp(lerp([0.4, 0.225, 0.135][i], [0.55, 0.335, 0.21][i], k), [0.415, 0.245, 0.155][i], m) * ((fine - 0.5) * 0.16 + 1); sand = ss(half * 0.8, half, av + (mid - 0.5) * 1.6 + (fine - 0.5) * 0.5); }
      else { const lined = kind !== 'tar', wheel = ss(0.5, 0.125, Math.abs(av - 0.84)), age = big * 0.6 + at(3, 7.3, 12) * 0.4, jag = (at(2, 1.45, 62) - 0.5) * 0.5 + (mid - 0.5) * 1.5, spot = ss(0.55, 0, av) * ss(0.35, 0.7, mid) * 0.16;
        for (let i = 0; i < 3; i++) c[i] = lerp([0.19, 0.158, 0.128][i], [0.275, 0.228, 0.18][i], age) * (1 - wheel * 0.17 - spot);
        // cracks across it every few lengths, some of them, and down its middle here and there
        const cell = Math.floor(s / CELL), across = hash(cell + 57) > 0.42 && av < half * (hash(cell + 71) + 0.6) ? covers(s % CELL - CELL / 2 + jag + v * (hash(cell + 31) - 0.5), 0.02, ds) : 0, down = covers(v + jag * 0.5 + 0.1, 0.018, dx) * ss(0.42, 0.55, at(1, 41, 2) - (lined ? 0.11 : 0)), crack = Math.max(across, down); for (let i = 0; i < 3; i++) c[i] *= 1 - crack * 0.75;
        to(FRESH, lined ? fresh : 0.35);
        // sand lies in tongues aslant over it, deepest at the sides, thinnest where the wheels go
        const reach = ss(half - 1.1 - blown * 2.4, half, av), depth = lies(1, 0.005, 1, 0.008, 1) * 0.32 + lies(2, 0.0095, 1, 0.03, 4) * 0.42 + lies(0, 0.042, 4, -0.137, 18) * 0.26 - lerp(far, near, reach) - wheel * 0.13 * (1 - reach) + (at(1, 1.45, 62) - 0.5) * 0.08;
        // a worn line is gone in flakes, first from the stones that stand up
        if (lined) { const left = ss(0, 0.3, KEPT_BY * 1.32 - at(3, 7.3, 12) * 0.6 - (stones(v / 2.08, 43 * t) - 1) * 0.6 - 0.1); to(LINES, left * covers(half - LINE.at - av, LINE.half, dx)); if (kind === 'dashed') to(MIDDLE, left * covers(v, LINE.half, dx) * covers((s + REPEAT / 2) % REPEAT - REPEAT / 2, DASH.long / 2, ds)); if (kind === 'double') to(MIDDLE, left * covers(av - TWIN.at, TWIN.half, dx)); }
        to(DUST, ss(-0.07, 0, depth) * (blown * 0.25 + 0.2) + blown * (at(1, 41, 2) * 0.2 + 0.1) * 0.75);
        sand = Math.max(clamp(depth / 0.008 + 0.5), clamp((av - half + 0.03 + fine * 0.07) / 0.02)); }   // and at the very edge a hand's breadth of it, ragged
      const k = y * W + x; rgb.set(c, 3 * k); sands[k] = sand; } }
  return bare[set] = { rgb, sands, W };
}
function roadSkin(SAND = [0.625, 0.33, 0.1875], set = 'road') {
  const { H } = SKIN, { rgb, sands, W } = tarOf(set), rgba = new Uint8Array(W * H * 4), code = Uint8Array.from({ length: 4097 }, (_, i) => srgb(i / 4096)); for (let k = 0; k < W * H; k++) for (let i = 0; i < 3; i++) rgba[4 * k + i] = code[Math.min(4096, Math.round((rgb[3 * k + i] + (SAND[i] - rgb[3 * k + i]) * sands[k]) * 4096))];
  const w = W / 4, h = H / 4, mask = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) s += sands[(4 * y + b) * W + 4 * x + a]; s = Math.round(s / 16 * 255); mask.set([255 - s, s, 0, 0], 4 * (y * w + x)); }
  return { colour: { width: W, height: H, rgba }, mask: { width: w, height: h, rgba: mask } };
}

const KEPT = new Set(['the drive', 'round the fountain', 'the round place']);   // what somebody looks after has its lines from another shader (roadside/ring/kept.js paintOn): the same ones
const INSIDE = 0.42;   // where a road has no lines beside another it keeps its own tar: the column with lines at the edges only, as far out as it has none
const GIVEN = -0.5, CLEAR = 0.899;   // m (a millimetre under the hub's 0.9, where worldjoins.js parts a road) from the edge of the road it gives way to: under GIVEN it is gone, under CLEAR it has no lines (ranks.js gives, linesOn)
// The hub lays a road's strip 2.2 m wider than its tar on either side and lets the sand show through there; the game cannot, so a dressed road ends where its tar does
const PARTS = { position: 3, normal: 3, aRoad: 4, aRank: 4, aDress: 4 };
function cutAtEdge({ attributes, index, data }) {
  const names = Object.keys(PARTS).filter((k) => attributes[k]), src = names.map((k) => [attributes[k][0], PARTS[k]]), road = names.indexOf('aRoad'), out = names.map(() => []), ids = new Map(), I = [], R = src[road][0]; let n = 0;
  const put = (key, f) => { let k = ids.get(key); if (k === undefined) { ids.set(key, k = n++); src.forEach(([a, w], j) => { for (let c = 0; c < w; c++) out[j].push(f(a, w, c)); }); } return k; }, kept = (q) => put(q, (a, w, c) => a[w * q + c]), over = (q, side) => side * R[4 * q] - (R[4 * q + 2] || 1), EPS = 1e-4;
  // a point: an old one, or a share t of the way from one to another. The same edge gives the same point whichever triangle asks
  const between = (p, q, side) => { const [a, b] = p < q ? [p, q] : [q, p], t = over(a, side) / (over(a, side) - over(b, side)); return put(`${a},${b},${side}`, (v, w, c) => v[w * a + c] + (v[w * b + c] - v[w * a + c]) * t); };
  for (let t = 0; t < index.length; t += 3) { const v = [index[t], index[t + 1], index[t + 2]], side = v.some((q) => over(q, 1) > EPS) ? 1 : v.some((q) => over(q, -1) > EPS) ? -1 : 0; if (!side) { I.push(...v.map(kept)); continue; } if (v.every((q) => over(q, side) > -EPS)) continue;
    if (v.some((q) => over(q, 1) > EPS) && v.some((q) => over(q, -1) > EPS)) throw new Error('worldroads: a triangle that reaches over both edges of a road');
    const poly = []; v.forEach((p, k) => { const q = v[(k + 1) % 3], a = over(p, side) <= EPS, b = over(q, side) <= EPS; if (a) poly.push(kept(p)); if (a !== b && Math.abs(over(a ? p : q, side)) > EPS) poly.push(between(p, q, side)); }); for (let k = 1; k + 1 < poly.length; k++) I.push(poly[0], poly[k], poly[k + 1]); }
  return { attributes: Object.fromEntries(names.map((k, j) => [k, [Float32Array.from(out[j]), PARTS[k]]])), index: Uint32Array.from(I), data };
}
// a yard (worldyard.js) wears a picture of its own, and is lifted as a road only where it lies by one
function yardPiece({ attributes: { position: [P], normal: [N], aLift: [L] }, index, data: { yard } }, lift) { const n = P.length / 3, positions = P.slice(), uvs = new Float32Array(2 * n); for (let i = 0; i < n; i++) { positions[3 * i + 1] += lift * L[i]; uvs.set(YARD.uvAt(yard, P[3 * i], P[3 * i + 2]), 2 * i); }
  return { positions, normals: N.slice(), uvs, indices: Uint32Array.from(index), materialKey: `yard-${yard.earth ? 'earth' : 'tar'}-${yard.name}`, what: yard.earth ? 'earth' : 'tar', both: false, clear: false, yard }; }
function roadPieces({ lengths }, { paved, lift = 0, dressed = false }) {
  const own = () => ({ P: [], N: [], U: [], I: [] }), all = own(), drive = own(), yards = [];
  for (const whole of lengths) { if (whole.data && whole.data.yard) { yards.push(yardPiece(whole, lift)); continue; } const { attributes: A, index, data = {} } = dressed && !whole.joined ? cutAtEdge(whole) : whole, looked = dressed && paved && !!A.aRank && KEPT.has(data.road), { P, N, U, I } = looked ? drive : all, wide = looked ? SETS.drive.wide : ACROSS; const pos = A.position[0], nor = A.normal[0], road = A.aRoad[0], rank = A.aRank && A.aRank[0], dress = A.aDress && A.aDress[0], put = new Map(), seed = [...(data.road || '')].reduce((s, q) => (s * 31 + q.charCodeAt(0)) % 9973, 7);   // (one for all the lengths of a road, or its wear would jump where two of them meet)
    // the metres of the road as its dashes count them (roadside/onward.js dashOf), and whether a length of the picture is laid the other way round: by chance, or the eye would find it coming again
    const along = (q) => road[4 * q + 1] / (dressed && rank && rank[4 * q + 3] >= 0.25 ? rank[4 * q + 3] : 1), turned = (k) => { const s = Math.sin(k * 12.9898 + seed * 0.0713) * 43758.5453; return s - Math.floor(s) < 0.5; };
    for (let t = 0; t < index.length; t += 3) { const v = [index[t], index[t + 1], index[t + 2]], mean = (a, k) => (a[4 * v[0] + k] + a[4 * v[1] + k] + a[4 * v[2] + k]) / 3; let col = 0, bare = false;
      if (paved) { if (rank && !whole.joined && v.every((q) => rank[4 * q + 2] < GIVEN)) continue; const mid = dress ? mean(dress, 0) : 0; col = !rank || (mean(rank, 3) < 0.5 && !KEPT.has(data.road)) || v.some((q) => rank[4 * q + 2] < CLEAR) ? 1 : mid < 0.5 ? 2 : mid < 1.5 ? 3 : 4; bare = dressed && col === 1 && !!rank && (mean(rank, 3) >= 0.5 || KEPT.has(data.road)); if (bare) col = 2; if (dressed && col > 1 && 2 * road[4 * v[0] + 2] >= BROAD) col += 3; if (looked && (col = DRIVEN.indexOf(WORN[col].replace('double', 'dashed'))) < 0) throw new Error(`worldroads: ${data.road} has no column of its own`); }
      const over = dressed && turned(Math.round((along(v[0]) + along(v[1]) + along(v[2])) / 3 / SKIN.LONG - 0.5));
      for (const q of v) { const id = 4 * (q * ACROSS + col) + 2 * over + bare; let k = put.get(id); if (k === undefined) { put.set(id, k = P.length / 3); const half = road[4 * q + 2] || 1, most = bare ? INSIDE : 0.5, x = Math.max(-most, Math.min(most, road[4 * q] / (2 * half)));
        P.push(pos[3 * q], pos[3 * q + 1] + lift, pos[3 * q + 2]); N.push(nor[3 * q], nor[3 * q + 1], nor[3 * q + 2]); U.push((col + 0.5 + (over ? -x : x) * (1 - 2 * RIM)) / wide, along(q) / (dressed ? SKIN.LONG : REPEAT)); } I.push(k); } } }
  return [...[[all, paved ? 'tar' : 'earth'], [drive, 'drive']].flatMap(([{ P, N, U, I }, what]) => (I.length ? [{ positions: new Float32Array(P), normals: new Float32Array(N), uvs: new Float32Array(U), indices: new Uint32Array(I), materialKey: 'road', what, both: false, clear: false }] : [])), ...yards];
}

const SIDE = { steel: [0.36, 0.36, 0.35], concrete: [0.42, 0.39, 0.35], stone: [0.45, 0.262, 0.175], kerb: [0.72, 0.72, 0.715], net: [0.16, 0.11, 0.08], sheet: [0.5, 0.45, 0.3], lens: [0.9, 0.85, 0.7], land: [0.5, 0.26, 0.15] };   // roadside/index.js PLAIN; land: the rock laid behind a wall; stone: a laid wall's, in the middle of its blocks' colours; kerb: the drive's, cut from the fountain's marble (roadside/skins.js)
const SIDE_LEFT = { light: 'light laid over what is there', shade: 'shade laid over what is there', halo: 'glow or vapour' }, TINTS = 8, KERB = 4;
const uvOf = (m, n) => { if (!m.uv || m.uv.length !== 2 * n) throw new Error('worldroads: a sign that does not say where on the sheet it is'); return Float32Array.from(m.uv); };
function sidePieces(bags, level) {
  const pieces = [], materials = {};
  for (const b of bags) { if (b.level !== level || SIDE_LEFT[b.mat]) continue; if (!SIDE[b.mat]) throw new Error(`worldroads: nothing is known of ${b.mat} beside a road`);
    const print = b.mat === 'sheet' ? PRINTS.signs() : null;
    for (const m of b.list) { const n = m.position.length / 3, index = m.index ? Uint32Array.from(m.index) : Uint32Array.from({ length: m.turn }, (_, i) => i), normals = m.normal || Float32Array.from({ length: 3 * n }, (_, i) => m.aNor[4 * Math.floor(i / 3) + i % 3] / 127), by = new Map();
      // a piece's own shade: aMark's first number, how much darker it is than its kind
      // (its third says which of its kind's looks it has, before the point: roadside/skins.js KIND)
      for (let t = 0; t < index.length; t += 3) { const q = 4 * index[t], k = m.aMark ? Math.round(TINTS * Math.max(0, Math.min(1, m.aMark[q]))) : 0, id = `${b.mat === 'stone' && m.aMark && Math.floor(m.aMark[q + 2]) === KERB ? 'kerb' : b.mat}-${k}`; if (!by.has(id)) by.set(id, []); by.get(id).push(index[t], index[t + 1], index[t + 2]); }
      for (const [id, ix] of by) { const [is, k] = id.split('-'), key = `side-${id}`; materials[key] = { colour: SIDE[is].map((v) => +(v * (1 - k / TINTS)).toFixed(4)), from: `roadside/index.js PLAIN ${b.mat}` }; pieces.push({ positions: m.position, normals, uvs: print ? uvOf(m, n) : new Float32Array(2 * n), indices: Uint32Array.from(ix), materialKey: key, what: `roadside: ${b.mat}`, both: b.mat === 'net', clear: false, ...(print && { print }) }); } } }
  return { pieces, materials };
}

module.exports = { DRIVEN, roadPieces, roadPicture, roadSkin, byGround, EDGES, across, SKIN, WORN, WIDER, cutAtEdge, sidePieces, SIDE_LEFT, COLUMNS, REPEAT };
