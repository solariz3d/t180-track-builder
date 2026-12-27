// worldroads.js: THE WORLD'S ROADS, AND WHAT STANDS BESIDE THEM, AS PIECES a kn5 can hold (worldplace.js meshesOf joins them). Pure: from the numbers the desert keeps.
//
//   roadPieces(kept, { paved, lift })   the tar or the packed earth of outside/landdraw.js roadsToKeep, one piece: uvs into roadPicture's picture, so that every line lies where the hub draws it.
//                                       Where a road gives way to another it is left out, as in the hub. lift: m over the ground. A yard (worldyard.js) is a piece by itself
//   roadPicture()                       { width, height, rgba }: COLUMNS side by side, each a road from edge to edge; it repeats every REPEAT metres along the road
//   roadSkin(sand)                      { colour, mask }: the same columns in the hub's own wear, for a road that is dressed (roadPieces' `dressed`): kept tar with wheel lines and dust, old tar with cracks, an earth road's ruts, sand along
//                                       the edges; mask: red the road's own grain, green the sand's. It repeats every SKIN.LONG metres; across() is how many metres its whole width stands for.
//                                       sand: the colour of what lies along the edges, linear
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
const BROAD = 13, WIDER = 17, WORN = [...COLUMNS, ...COLUMNS.slice(2).map((c) => `broad ${c}`)], SKIN = { LONG: 45, WIDTH: WIDE, W: 2048, H: 2048 }, across = () => ACROSS * WIDE / (1 - 2 * RIM);
// The desert's sand differs from place to place (worldskin.js sandAt) and a road's picture repeats: so there are a few pictures, each with the sand of one kind of ground along its edge, and each triangle wears the nearest.
// The four middles of the sand's colour along all the roads, by which half of the way is within 6 of 255 of it, and all but a twentieth within 15
const EDGES = [[202, 148, 111], [195, 133, 98], [206, 157, 121], [213, 171, 135]].map((c) => c.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }));
function byGround(p) {
  const { positions: P, indices: I } = p, { sandAt } = require('./worldskin.js'), far = (a, b) => (srgb(a[0]) - srgb(b[0])) ** 2 + (srgb(a[1]) - srgb(b[1])) ** 2 + (srgb(a[2]) - srgb(b[2])) ** 2, by = EDGES.map(() => []);
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [3 * I[t], 3 * I[t + 1], 3 * I[t + 2]], s = sandAt((P[a] + P[b] + P[c]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3, 4); let k = 0; for (let i = 1; i < EDGES.length; i++) if (far(s, EDGES[i]) < far(s, EDGES[k])) k = i; by[k].push(I[t], I[t + 1], I[t + 2]); }
  return by.flatMap((ix, edge) => (ix.length ? [{ edge, piece: { ...p, indices: Uint32Array.from(ix) } }] : []));
}
function roadSkin(SAND = [0.625, 0.33, 0.1875]) {
  const { LONG, W, H } = SKIN, d = require('./worldskin.js').drift(), rgba = new Uint8Array(W * H * 4), sands = new Uint8Array(W * H), one = W / ACROSS, clamp = (t) => Math.min(1, Math.max(0, t)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const nz = (u, v, c) => { const x = ((u % 1) + 1) % 1 * 256, y = ((v % 1) + 1) % 1 * 256, i = x | 0, j = y | 0, a = x - i, b = y - j, at = (p, q) => d[4 * (((q & 255) << 8) + (p & 255)) + c] / 255; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };
  const covers = (x, half, size) => clamp((half - Math.abs(x)) / size + 0.5), OLD = [[0.19, 0.158, 0.128], [0.275, 0.228, 0.18]], FRESH = [0.098, 0.106, 0.126], DUST = [0.5, 0.315, 0.205], LINES = [0.66, 0.655, 0.63], MIDDLE = [0.72, 0.4, 0.045], ds = LONG / H;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // (the first row is the picture's top, v = 1)
    const col = Math.floor(x / one), broad = WORN[col].startsWith('broad'), kind = WORN[col].replace('broad ', ''), metres = broad ? WIDER : WIDE, half = metres / 2, dx = metres / (1 - 2 * RIM) / one, v = (((x % one) + 0.5) / one - 0.5) / (1 - 2 * RIM) * metres, s = (1 - (y + 0.5) / H) * LONG, av = Math.abs(v), t = s / LONG, big = nz(v / 41 + col * 0.13, t, 0), mid = nz(v / 12 + 0.3 + col * 0.21, 3 * t, 1), fine = nz(v / 3 + col * 0.37, 13 * t, 2); let c, sand;
    if (kind === 'earth') { const rut = ss(0.5, 0.12, Math.abs(av - 0.86)); c = mix(mix([0.4, 0.225, 0.135], [0.55, 0.335, 0.21], rut * 0.75 + big * 0.25), [0.415, 0.245, 0.155], (1 - rut) * mid * 0.6); sand = ss(half * 0.8, half, av + (mid - 0.5) * 1.6); }
    else { const wheel = ss(0.5, 0.1, Math.abs(Math.abs(av - half * 0.45) - 0.84)), old = mix(OLD[0], OLD[1], big * 0.6 + mid * 0.4);
      if (kind === 'tar') { c = old.map((q) => q * (1 - wheel * 0.17)); const jag = (fine - 0.5) * 0.5 + (mid - 0.5) * 1.5; let crack = Math.max(0, 1 - Math.abs(v + jag * 0.5 + 0.1) / 0.035); for (const at of [7, 19, 26, 40]) crack = Math.max(crack, 1 - Math.abs(s - at + jag + v * 0.12) / 0.04); c = mix(c, c.map((q) => q * 0.2), clamp(crack) * 0.8); c = mix(mix(c, FRESH, 0.35), DUST, 0.06 + 0.14 * mid * mid); }
      else { c = mix(mix(old, FRESH, 0.72).map((q) => q * (1 - wheel * 0.08)), DUST, 0.05); c = mix(c, LINES, covers(half - LINE.at - av, LINE.half, dx) * 0.92); if (kind === 'dashed') c = mix(c, MIDDLE, covers(v, LINE.half, dx) * covers(s % REPEAT - REPEAT / 2, DASH.long / 2, ds) * 0.95); if (kind === 'double') c = mix(c, MIDDLE, covers(av - TWIN.at, TWIN.half, dx) * 0.95); }
      sand = ss(half - 0.3, half + 0.1, av + (mid - 0.5) * 0.4 + (fine - 0.5) * 0.3); }
    c = mix(c, SAND, sand); rgba.set([...c.map(srgb), 0], 4 * (y * W + x)); sands[y * W + x] = Math.round(255 * sand); }
  const w = W / 4, h = H / 4, mask = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) s += sands[(4 * y + b) * W + 4 * x + a]; s = Math.round(s / 16); mask.set([255 - s, s, 0, 0], 4 * (y * w + x)); }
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
  const P = [], N = [], U = [], I = [], yards = [];
  for (const whole of lengths) { if (whole.data && whole.data.yard) { yards.push(yardPiece(whole, lift)); continue; } const { attributes: A, index, data = {} } = dressed && !whole.joined ? cutAtEdge(whole) : whole; const pos = A.position[0], nor = A.normal[0], road = A.aRoad[0], rank = A.aRank && A.aRank[0], dress = A.aDress && A.aDress[0], put = new Map();
    for (let t = 0; t < index.length; t += 3) { const v = [index[t], index[t + 1], index[t + 2]], mean = (a, k) => (a[4 * v[0] + k] + a[4 * v[1] + k] + a[4 * v[2] + k]) / 3; let col = 0, bare = false;
      if (paved) { if (rank && !whole.joined && v.every((q) => rank[4 * q + 2] < GIVEN)) continue; const mid = dress ? mean(dress, 0) : 0; col = !rank || (mean(rank, 3) < 0.5 && !KEPT.has(data.road)) || v.some((q) => rank[4 * q + 2] < CLEAR) ? 1 : mid < 0.5 ? 2 : mid < 1.5 ? 3 : 4; bare = dressed && col === 1 && !!rank && (mean(rank, 3) >= 0.5 || KEPT.has(data.road)); if (bare) col = 2; if (dressed && col > 1 && 2 * road[4 * v[0] + 2] >= BROAD) col += 3; }
      for (const q of v) { const id = 2 * (q * ACROSS + col) + bare; let k = put.get(id); if (k === undefined) { put.set(id, k = P.length / 3); const half = road[4 * q + 2] || 1, most = bare ? INSIDE : 0.5, x = Math.max(-most, Math.min(most, road[4 * q] / (2 * half)));
        P.push(pos[3 * q], pos[3 * q + 1] + lift, pos[3 * q + 2]); N.push(nor[3 * q], nor[3 * q + 1], nor[3 * q + 2]); U.push((col + 0.5 + x * (1 - 2 * RIM)) / ACROSS, road[4 * q + 1] / (dressed ? SKIN.LONG : REPEAT)); } I.push(k); } } }
  return [...(I.length ? [{ positions: new Float32Array(P), normals: new Float32Array(N), uvs: new Float32Array(U), indices: new Uint32Array(I), materialKey: 'road', what: paved ? 'tar' : 'earth', both: false, clear: false }] : []), ...yards];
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

module.exports = { roadPieces, roadPicture, roadSkin, byGround, EDGES, across, SKIN, WORN, WIDER, cutAtEdge, sidePieces, SIDE_LEFT, COLUMNS, REPEAT };
