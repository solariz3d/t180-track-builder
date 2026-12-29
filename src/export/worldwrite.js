// worldwrite.js: ALL OF THE WORLD BUT THE LAND ITSELF AS SCENES a kn5 can hold (scene.js), a file's worth at a time: roads, what stands beside them, the hub, the ring, every place, what grows and lies
// about, water. tools/world-ac.cjs --world writes them, with the land.
//
//   sceneSteps(w, { sceneOf, bothSides, leftOut, unknown, dress })   an async generator of { file, scene }: w is worldwhole.js openWhole's. dress: worldlook.js openDress: each thing in its own look; without it, in plain colours
//                                                    shapes: worldshapes.js openShapes: what stands many times goes to it and not into these files
//   groundOf(w)                                               { hits: [mesh], spots: [dummy], at }: what a car drives on and runs into that is not the land, the pits at the places (worldpits.js) and a grid on the drive, looking out
//   WHERE                                                     which file each thing goes to that is no place, by its name; null: it is not written, and why
//
// NEAR AND FAR. A mesh is there between two distances measured to its own middle. Things are cut into squares, and a fine version stays until the coarse one over the same square is there (seal).
// WHAT STANDS MANY TIMES (mirrors, plants, posts, stones) is written out, each where it stands. The game's patch could draw such things from a list, but it wants each shape in a file that only a
// program with a window makes, so the list is not the quicker way.
// WHAT IS DRIVEN ON. Of all that is hit, a face that looks up is road (1ROAD_), or a dirt road (1DIRT_, dirtroad.js) if it is made of earth, and any other is a wall (1WALL_). Leaves are never hit.
'use strict';
const PLACE = require('./worldplace.js'), LAND = require('./worldland.js'), POINTS = require('./worldpoints.js'), SKIN = require('./worldskin.js'), ROADS = require('./worldroads.js'), { hallPieces, loopCars } = require('./worldhall.js'), { uncovered } = require('./worldcover.js'), { laidLight, shared } = require('./worldrock.js'), SPRIG = require('./worldsprig.js'), { kindOf } = require('./look/table.js'), MARKS = require('./look/marks.js'), RIVER = require('./look/riverbed.js'), { KEY: DIRT } = require('./dirtroad.js'), { encodeDds } = require('../texture/dds.js'), { coarser } = require('./worldcoarse.js'), PRINTS = require('./look/prints.js'), { styleOf } = require('./worldlook.js'), PITS = require('./worldpits.js');

// the roads made one surface where they meet (worldjoins.js), once for a world
const HIT = require('./worldhit.js'), THIN = require('./worldthin.js'), SHAPES = require('./worldshapes.js'), JOINS = require('./worldjoins.js'), roadsOf = (w) => w.joined || (w.joined = JOINS.joined(w.roads));
const LIMIT = 32768, FAR_END = 20000, GREY = [0.35, 0.33, 0.31], SMALL = 240, SQUARE = 480, BIG = 960;   // m: SMALL squares lie whole in SQUARE ones, and those in BIG ones
const UP = 0.7, MOST_HIT = 150000;   // how level a face must be to be driven on; triangles: of a place whose full version has more, only what a car can come to is hit
const SKYLINE = 100000;   // m: the mountains round the desert stand 50 to 62 km off. The game counts a distance several times over, which hid that they ended at FAR_END; a track's script can have it count once
const LIFT = { near: 0.04, far: 0.5 };   // m: a sheet laid on the ground, over it: the hub lifts it toward the eye, and the game cannot

const MADE = 'made';   // the file of what was made in Blender with pictures of its own, out of every place that was asked for
const SHOWN = { well: 1000 };   // m: a place the hub draws no farther than this, for it lies in a pit (areas/well/index.js SHOWN)

// WHAT HAS NO END TO ITS DISTANCE gets lighter and lighter copies (worldcoarse.js), or its last one would lie on the card wherever one stands. A rung is written if it spares a FIFTH and LEAST triangles or more of the one before.
// cell, crowd, flat: a third of a dot to 2,500 m, as the copy there always had it, and two thirds past it; crowd: [what it is, what it is among leaves]; thing: how long a thing may be that becomes one card. inner: a copy that comes in so near counts
// from the thing's nearest edge, throws its shade and lies as low as the one before it
const RUNGS = [
  { from: 600, inner: true, cell: 0.15, crowd: [0.36, 0.72], flat: 0.15 }, { from: 1200, inner: true, cell: 0.3, crowd: [0.72, 1.44], flat: 0.3 }, { from: 2500, cell: 0.6, crowd: [1.5, 3], flat: 0.6 },
  { from: 5000, cell: 2.4, crowd: [4, 8], thing: 40, flat: 1.2 }, { from: 9000, cell: 5, crowd: [8, 14], thing: 80, flat: 2.4 }];
const FARTHER = { fifth: 0.8, least: 5000, inner: 20000, apart: 1.3 }, LIGHT = 40000;   // least, inner: triangles; apart: a rung stands so many times as far off as the copy before it, or both would only lie there together
const lighter = (pieces, { cell, crowd, thing, flat }) => pieces.map((p) => coarser(p, { cell, crowd: crowd[p.leafy || p.leafCut !== undefined ? 1 : 0], thing, flat })).filter(Boolean);
function farther(steps) {
  const end = steps[steps.length - 1]; if (end.to !== FAR_END) return steps; const out = steps.slice(), alone = steps.length === 1, half = end.cell || !end.pieces.length ? 0 : widthOf(end.pieces) * Math.SQRT1_2;
  for (const r of RUNGS) {
    const last = out[out.length - 1], from = r.inner && !end.cell ? Math.ceil(r.from + half) : r.from; if (from < FARTHER.apart * last.from) continue; const was = count(last.pieces); if (was < FARTHER.least) break;
    const pieces = lighter(last.pieces, r), is = count(pieces); if (is > FARTHER.fifth * was || was - is < (r.inner ? FARTHER.inner : FARTHER.least)) continue;
    out[out.length - 1] = { ...last, to: from }; out.push(r.inner ? { ...last, pieces, from, edge: !!end.cell, low: alone || !!end.low } : { ...last, pieces, from, edge: false, shadows: false, cell: last.wider || last.cell });
  }
  return out;
}
// a place wider than BIG is cut in squares, or its full version would stay, all of it, until the eye is that far from its middle and more
const widthOf = (l) => { const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; for (const { positions: P } of l) for (let i = 0; i < P.length; i += 3) for (const [k, c] of [[0, 0], [1, 2]]) { if (P[i + c] < lo[k]) lo[k] = P[i + c]; if (P[i + c] > hi[k]) hi[k] = P[i + c]; } return Math.max(hi[0] - lo[0], hi[1] - lo[1]); }, wideOf = (l) => widthOf(l) > BIG;

const flat = (l) => l.flatMap((q) => q), count = (l) => l.reduce((s, m) => s + m.indices.length / 3, 0);
// the hub's own lane is a road too: near by it lies as a road does over what is hit (ROAD), and the floor under it is cut away
const LANE = /^hub-roads-drive$/, isLane = (p) => !!p.sheet && LANE.test(p.is || '');
function underLane(list) { const lanes = list.filter(isLane); if (!lanes.length) return list; const roads = [{ lengths: [] }, { lengths: lanes.map((p) => ({ attributes: { position: [p.positions] }, index: p.indices })) }]; return list.flatMap((p) => (p.sheet ? [p] : JOINS.clearOfTar([p], roads, { lift: ROAD[0].lift }))); }
const liftOf = (p, by) => (isLane(p) && by === LIFT.near ? ROAD[0].lift : p.sheet ? by + 0.01 * Math.max(0, Math.min(4, p.order || 0)) : 0), lifted = (p, by) => { if (!p.sheet) return p; const positions = p.positions.slice(), up = liftOf(p, by); for (let i = 1; i < positions.length; i += 3) positions[i] += up; return { ...p, positions, sheet: false }; };
const middle = (m) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], P = m.positions; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; } return lo.map((v, k) => (v + hi[k]) / 2); };

// A FARTHER COPY COMES IN BY THE EDGE OF ITS SQUARE. The game measures to the middle, and a square is wide: one that came in 200 m from the middle of 480 lay round whoever stood in its outer part, a road's second copy 25 cm
// over the tar under the car. edge: `from` is counted from the square's nearest edge, so half a square is added; without it the copy still comes in no nearer than CLEAR to a square one stands in
const CLEAR = 100, inOf = (s, i) => { const half = s.cell && s.cell !== Infinity ? s.cell * Math.SQRT1_2 : 0; return !i || !half ? s.from : Math.ceil(s.edge ? s.from + half : Math.max(s.from, half + CLEAR)); };
// A LEAF'S TWO SIDES SHARE THEIR POINTS. The hub turns a leaf's normal to the eye and lets the sun through its back, so both sides of it are lit; two points that look opposite ways made one of them black, and weigh twice as much.
// The one that is kept looks up, to the sky and the sun. TWO_SIDED off: a point for each side, as for all else that is seen from both
const TWO_SIDED = true;
function leafBoth(p) {
  const normals = p.normals.slice(), n = p.indices.length, indices = new Uint32Array(2 * n); indices.set(p.indices); for (let i = 0; i < n; i += 3) indices.set([p.indices[i], p.indices[i + 2], p.indices[i + 1]], n + i);
  for (let i = 0; i < normals.length; i += 3) if (normals[i + 1] < 0) for (let k = 0; k < 3; k++) normals[i + k] = -normals[i + k]; return { ...p, both: false, stands: undefined, normals, indices };
}
// steps: [{ pieces, cell, from, to, edge, shadows, apron, lean }], fine to coarse; lean: degrees, flat faces that share their points once they are dressed (worldrock.js shared); shadows 'light': a landmark's far copy goes on throwing the shade its full one threw, if it comes in inside the reach of the game's shadows and is LIGHT triangles at most; apron: how far down a square's edge goes where the same thing goes on in the next (worldjoins.js withApron); a coarser step's squares hold whole squares of the finer. -> meshes that name their distances
function stepped(name, asked, { palette, bothSides, wear = null, same = undefined }) {
  const at = asked.map(inOf), steps = asked.map((s, i) => ({ ...s, from: at[i], to: i + 1 < asked.length && asked[i + 1].from === s.to ? at[i + 1] : Math.max(s.to, at[i] + 1) }));
  const turned = (p) => (TWO_SIDED && p.both && p.leafCut !== undefined ? leafBoth(p) : bothSides(p)), made = steps.map((s, i) => { const pieces = s.pieces.map((p) => turned({ ...lifted(p, i && !s.low ? LIFT.far : LIFT.near), clear: false, materialKey: p.materialKey.replace('+clear', '') })).flatMap((p) => (wear ? wear(p) : [p])), light = s.lean ? shared(pieces, s.lean) : pieces;
    const cut = PLACE.meshesOf(light, { limit: LIMIT - 2, cell: s.cell || Infinity, palette }); return (s.apron ? JOINS.withApron(cut, (m) => m.what.replace(/^.* at /, ''), s.apron) : cut).map((m, k) => { const at = / at (-?\d+),(-?\d+)$/.exec(m.what); return { name: `${name}_${i}_${k}`, material: wear || m.materialKey === 'road' ? m.materialKey : 'colours', positions: m.positions, normals: m.normals, uvs: m.uvs, indices: m.indices, lodIn: s.from, lodOut: s.to, castShadows: !!s.shadows, square: at ? [+at[1], +at[2]] : [0, 0], cell: s.cell || Infinity }; }); });
  steps.forEach((s, i) => { if (s.shadows === 'light') { const casts = s.from < LAND.REACH && count(made[i]) <= LIGHT; for (const m of made[i]) m.castShadows = casts; } });
  // where all that follows the fine version lies in squares of one size, every version of such a square gets one box: they change at one spot, and no two are there at once. Where only the first steps have one size, those do so (plants grow their squares twice), and what comes after in larger ones is met by the seal below
  const cellOf = (i) => steps[i].cell || Infinity, alike = steps.findIndex((_, i) => i > 1 && cellOf(i) !== cellOf(1)), run = alike < 0 ? steps.length : cellOf(0) === cellOf(1) ? alike : 0;
  // and every later run of steps in squares of one size does the same by itself
  const runs = made.length > 1 && run ? [[0, run]] : []; if (alike > 0) for (let i = alike; i < steps.length;) { let j = i + 1; while (j < steps.length && cellOf(j) === cellOf(i)) j++; if (j > i + 1) runs.push([i, j]); i = j; }
  for (const [first, past] of runs) { const wide = cellOf(first || 1), squares = new Map(); made.slice(first, past).forEach((l, n) => l.forEach((m, k) => { const i = first + n; const at = wide === Infinity || m.cell === Infinity ? '' : m.square.map((v) => Math.floor(v * m.cell / wide)).join(); if (!squares.has(at)) squares.set(at, []); squares.get(at).push([i, k]); }));
    for (const own of squares.values()) { if (new Set(own.map((q) => q[0])).size < 2) continue; const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const [i, k] of own) { const P = made[i][k].positions; for (let v = 0; v < P.length; v++) { const c = v % 3; if (P[v] < lo[c]) lo[c] = P[v]; if (P[v] > hi[c]) hi[c] = P[v]; } } for (const [i, k] of own) made[i][k] = LAND.pinned(made[i][k], [...lo, ...hi]); } }
  for (let i = 0; i + 1 < made.length; i++) { const by = new Map(), key = (a, b) => `${a},${b}`; for (const c of made[i + 1]) { const k = key(...c.square); if (!by.has(k)) by.set(k, []); by.get(k).push({ c, p: middle(c) }); }
    for (const f of made[i]) { const k = f.cell === Infinity || made[i + 1][0] === undefined || made[i + 1][0].cell === Infinity ? '0,0' : key(...f.square.map((v) => Math.floor(v * f.cell / made[i + 1][0].cell))), p = middle(f); for (const q of by.get(k) || []) f.lodOut = Math.max(f.lodOut, Math.min(FAR_END, Math.ceil(q.c.lodIn + Math.hypot(...p.map((v, n) => v - q.p[n]))))); } }
  // (last, for a mesh that stays for two copies has the distances of both)
  return POINTS.joined(made, { same }).map(({ square, cell, ...m }) => ({ type: 'mesh', visible: true, transparent: false, renderable: true, ...m }));
}

// what the reader says of a key; else the middle colour of its kind in the look's table; else null
function colourOf(k, table) { const t = table[k] || table[`${k}+clear`]; if (t && Array.isArray(t.colour)) return t; const kind = kindOf(k); return kind && kind.colour ? { colour: kind.colour, from: `src/export/look/table.js ${kind.id}` } : null; }

// of what a copy would not look as the thing does: what takes the colour or the beds of the very ground it stands in
const ofItsGround = (p) => { const is = (p.is || p.materialKey).replace(/\+(both|clear)/g, ''), { style } = styleOf(is); return style === 'scan:sand' || (style === 'scan:cliff' && !/^wild-stone/.test(is)) || style === 'NOT WRITTEN'; };

// the store of the shapes for one world: how much sky a copy's place sees (look/light.js open), and what a car hits (groundOf, which goes on taking it from the places themselves)
async function openShapes(w, { worth = {}, but = [] } = {}) {
  const { HALF, SKY_N: N, SKY_CELL: C } = await import('../../app/home/world/outside/land.js'), S = w.land.sky, sky = (x, z) => { const u = Math.min(N - 1.001, Math.max(0, (x + HALF) / C)), v = Math.min(N - 1.001, Math.max(0, (z + HALF) / C)), i = u | 0, j = v | 0, s = u - i, t = v - j, q = j * N + i; return Math.min(1, ((S[q] * (1 - s) + S[q + 1] * s) * (1 - t) + (S[q + N] * (1 - s) + S[q + N + 1] * s) * t) / 255); };
  return SHAPES.openShapes({ worth, but, sky, staysOut: ofItsGround, solid: (p) => !p.leafy && !/\+clear$/.test(p.materialKey) && p.materialKey !== 'water' && HIT.standing([p]).length > 0 });
}

// one file: groups of steps, one picture of plain colours for all of it, and the roads' picture where a road is in it
function fileOf(file, groups, table, { sceneOf, bothSides, dress }) {
  if (dress) { const own = dress.open(file), wear = (p) => own.wear(p, (k) => (colourOf(k, table) || { colour: GREY }).colour), meshes = dress.apart(groups.flatMap((g) => stepped(g.name, g.steps, { bothSides, wear, same: dress.same }))); for (const m of meshes) if (MARKS.IS.test(m.material) || RIVER.IS.test(m.material)) m.transparent = true; return meshes.length ? { file, scene: own.scene(meshes, sceneOf) } : null; }
  const keys = new Set(groups.flatMap((g) => g.steps.flatMap((s) => s.pieces.map((p) => p.materialKey.replace('+clear', ''))))), known = {}; for (const k of keys) if (k !== 'road') { known[k] = colourOf(k, table) || { colour: GREY, from: 'not known' }; }
  const palette = PLACE.paletteOf(known), meshes = groups.flatMap((g) => stepped(g.name, g.steps, { palette, bothSides })); if (!meshes.length) return null;
  const colours = `${file}_colours.dds`, lines = 'world_road.dds', pic = new Uint8Array(palette.size ** 2 * 4); for (let i = 0; i < palette.size ** 2; i++) pic.set([palette.pixels[3 * i], palette.pixels[3 * i + 1], palette.pixels[3 * i + 2], 0], 4 * i);
  const textures = [{ name: colours, data: Buffer.from(encodeDds({ width: palette.size, height: palette.size, rgba: pic })) }]; if (meshes.some((m) => m.material === 'road')) textures.push({ name: lines, data: Buffer.from(encodeDds(ROADS.roadPicture())) });
  const like = (name, baseTexture) => ({ ...SKIN.materials({ name, baseTexture, maskTexture: baseTexture, span: LAND.SPAN }).far, name });
  return { file, scene: sceneOf(file, meshes, [like('colours', colours), like('road', lines)], textures) };
}

// ---- what is no place, by its name in the scene. The land, the roads and what stands beside them are made from their own numbers ----
const WHERE = [
  [/^desert-land$/, 'land'], [/^desert-roads$/, 'roads'], [/^desert-roadside$/, 'roadside'], [/^desert-ring$/, 'ring'], [/^hub$/, 'hub'],
  [/^desert-(river|lake|room-|fallen-rocks)/, 'rock_and_water'],
  [/^wild-near-/, null, 'the same plants and stones again, close to the eye'], [/^wild-\w+-\d+-(inner|outer)$/, null, 'the same plants again, as one list'], [/^wild-shade$/, null, 'shade laid over what is there'], [/^wild-/, 'wild'],
  [/^desert-(tower|heliostats|posts|fence)/, null, 'the first plain plant, gone once the solar tower stands'], [/star/i, null, 'the sky'], [/^sky$/, null, 'the sky'],
];
const goesTo = (o) => { const row = WHERE.find(([re]) => re.test(o.name || '')); return row ? { to: row[1], why: row[2] } : { to: 'other' }; };

const BURIED = { close: 0.05 + LAND.SUNK, near: 0.1 + LAND.SUNK, far: 1 };   // m under the land from where a face of the rock beside a road is never seen (worldrock.js): more than the land itself may be off where that version shows
const LEAN = 8;   // degrees a point's light may be off its face's own (worldrock.js). Looked at in low suns from 3.5 to 30 m: to 8 no picture is told from the one with 5, at 20 the edges of the rock begin to go
const SIDE = { near: { steel: 200, lens: 200, sheet: 200, net: 150, stone: 400, concrete: 400, land: 400 }, close: 60, strewn: 200, gone: { steel: 2000, lens: 2000, sheet: 2000, land: 2000, net: 3500, stone: 5000, concrete: 5000 }, steps: (to, gone) => [{ cell: SMALL, from: 0, to, shadows: true }, { cell: SQUARE, from: to, to: gone, edge: true }] };   // m: roadside/index.js NEAR, CLOSE, STREWN and GONE
// THE TAR LIES WHERE A WHEEL STANDS, 1 cm over it: any less and a triangle of the thinned ground could come up through it. What keeps the land from flickering through is that the land goes down there (worldland.js SUNK), so the room between the two is lift + SUNK
const ROAD = [0.05, 0.3, 1.2].map((over, i) => ({ lift: over - LAND.SUNK, ...[{ cell: SMALL, from: 0, to: 200 }, { cell: SMALL, from: 200, to: 900, edge: true }, { cell: SQUARE, from: 900, to: FAR_END, edge: true }][i] }));   // over: the land; the hub lifts a road by 4 cm and 0.6 mm more for each metre off
// d: as many leaves as the hub's one rule leaves at that distance (kit/thin.js). The second step lies in the first one's squares: in wider ones it came in at 440 m, and to there every plant had all its leaves and threw its shade, where the hub's go from 160 and 300 m
const PLANT = [{ d: 160, cell: SMALL, from: 0, to: 100 }, { d: 330, cell: SMALL, from: 100, to: 260, edge: true }, { d: 600, cell: SQUARE, from: 260, to: 520, edge: true }, { d: 700, cell: BIG, from: 520, to: 5000, edge: true }];

// THE GREEN OF WHAT IS BUILT, as the hub thins it (worldplace.js drawsOf `from`). The garden's leaves: whole to `whole` metres from the hub's middle, then as many as the hub leaves at each of `less`, the last of them for good.
// The palms and olives round the fountain are whole only by the eye, a square at a time: from ROW.from on they are the hub's own lighter ones, which it shows from 62 m
const GARDEN = { whole: 300, less: [300, 600] }, ROW = { from: 100, cell: 60 };
const isLeaf = (p) => p.leafCut !== undefined;
function gardenSteps(whole, at) { return [{ pieces: whole.filter(isLeaf), from: 0, to: GARDEN.whole, shadows: true }, ...GARDEN.less.map((from, i) => ({ pieces: at(from).filter(isLeaf), from, to: GARDEN.less[i + 1] || FAR_END, shadows: i + 1 < GARDEN.less.length }))]; }

// BETWEEN NEAR AND FAR a place is what the hub shows of it from so many metres, wherever that spares a quarter of the version before it and LEAST triangles or more: a place whole up to its swap is drawn whole, and again
// for the shadows and the reflections, from where the hub shows a third of it
const MIDDLE = { at: [120, 300], share: 0.75, least: 100000 };
function middlesOf(near, at, swap) { const out = []; let last = count(near); for (const from of MIDDLE.at) { if (swap && from > 0.8 * swap) break; const pieces = at(from), n = count(pieces); if (n && n <= MIDDLE.share * last && last - n >= MIDDLE.least) { out.push({ from, pieces }); last = n; } } return out; }
// what is covered is cut out of every version of a place (worldcover.js): the middle ones stand just where a wall and the board before it begin to show by turns
// whole: how a list goes through a cut, for one who wants to know afterwards which copy a triangle was of (worldshapes.js)
const bared = ({ near, middles = [], far }, floors = (l) => l, whole = (l, cut) => cut(l)) => { const cut = (l) => uncovered(floors(l)); return { near: whole(near, cut), middles: middles.map((m) => ({ ...m, pieces: whole(m.pieces, cut) })), far: far && whole(far, (l) => uncovered(l, { gap: 0.3 })) }; };
// low: a middle version's sheets lie as near by, for the same crops stand over them: half a metre higher a field's earth buried its lucerne.
// the steps of one place. A wide one lies in SMALL squares, each counted from its own nearest edge; a narrow one is counted from its middle, so half its width is added.
// Small squares stay until the larger one over them is there, and both are drawn meanwhile: so the far version lies in SQUARE ones there, and only its last copy in `wider` ones
function placeSteps({ near, middles, far, swap, end, cell, farCell }) {
  const last = far ? [{ pieces: far, cell: farCell, from: swap, to: end, shadows: 'light' }] : []; if (!middles.length) return [{ pieces: near, cell, from: 0, to: far ? swap : end, shadows: true }, ...last];
  const wide = widthOf(near), cut = wide > SQUARE ? SMALL : undefined, own = middles.map(({ from, pieces }) => ({ pieces, cell: cut, edge: !!cut, from: cut ? from : Math.ceil(from + wide * Math.SQRT1_2), shadows: true, low: true })).filter((s) => !far || s.from + (cut ? SMALL * Math.SQRT1_2 : 0) < swap), all = [{ pieces: near, cell: own.length ? cut : cell, from: 0, shadows: true }, ...own];
  return [...all.map((s, i) => ({ ...s, to: i + 1 < all.length ? all[i + 1].from : far ? swap : end })), ...last.map((s) => (own.length && farCell > SQUARE ? { ...s, cell: SQUARE, wider: farCell } : s))];
}

// what the hub draws no farther than its own reach (a piece's `reach`): apart from the rest of its place, near, middle and far, and gone where the farthest of it is gone. from: m, where the far version comes in
function ended({ near, middles = [], far, high }, from) {
  const has = (l) => (l || []).filter((p) => p.reach), not = (l) => l && l.filter((p) => !p.reach), own = has(near), away = has(high || far); if (!own.length && !away.length) return { rest: { near, middles, far, high }, short: null };
  const to = Math.max(...[...own, ...away].map((p) => p.reach)) + SQUARE / 2, short = placeSteps({ near: own, middles: middles.map((m) => ({ ...m, pieces: has(m.pieces) })).filter((m) => m.pieces.length), far: away.length && to > from ? away : null, swap: from, end: to, cell: SQUARE, farCell: SQUARE });
  return { rest: { near: not(near), middles: middles.map((m) => ({ ...m, pieces: not(m.pieces) })), far: not(far), high: not(high) }, short };
}

async function* sceneSteps(w, { sceneOf, bothSides, leftOut = [], unknown = new Map(), only = null, dress = null, shapes = null }) {
  const table = { 'heliostat-mirror': { colour: [0.45, 0.52, 0.6], from: 'the sky it mirrors, by day' } }, tools = { sceneOf, bothSides, dress }, wants = (f) => !only || only.some((o) => f.startsWith(o)), pieces = (o, opt) => PLACE.piecesOf(w.read(o, { table, leftOut, ...opt }), { stands: !!shapes }), whole = shapes ? shapes.whole : (l, cut) => cut(l);
  const done = (file, groups, own = table) => { for (const g of groups) for (const s of g.steps) for (const p of s.pieces) { const k = p.materialKey, t = own[k]; if (k !== 'road' && !colourOf(k.replace('+clear', ''), own)) unknown.set(k, t ? t.from : 'no table'); } if (shapes) groups = groups.map((g) => shapes.take(file, g, (k) => colourOf(k.replace('+clear', ''), own))); return fileOf(file, groups.filter((g) => g.steps.some((s) => s.pieces.length)), own, tools); };
  // a floor that goes on under a road ends at the road's edge, and a sheet laid on the ground where a road runs through it
  const floors = (list) => JOINS.clearOfTar(list, roadsOf(w), { over: (p) => liftOf(p, LIFT.near), lift: ROAD[0].lift });
  const drop = (what, why, triangles = 0) => { if (!leftOut.some((q) => q.what === what && q.why === why)) leftOut.push({ what, why, triangles }); };

  if (wants('roads')) { const at = (lift) => roadsOf(w).flatMap((kept, i) => ROADS.roadPieces(kept, { paved: i === 1, lift, dressed: !!dress })); yield done('roads', [{ name: 'ROADS', steps: ROAD.map((r, i) => ({ ...r, pieces: at(r.lift), apron: i && r.lift - ROAD[i - 1].lift + 0.03 })) }]); }
  if (wants('roadside')) { const { bags } = w.sides, kinds = [...new Set(bags.map((b) => b.mat))]; for (const k of kinds) if (ROADS.SIDE_LEFT[k]) drop(`roadside: ${k}`, ROADS.SIDE_LEFT[k]); if (w.sides.halos.length) drop('roadside: the lamps\' glows', 'glow or vapour'); if (w.sides.casts.length) drop('roadside: the posts\' shadows', 'shade laid over what is there'); if (dress) await PRINTS.readSigns();
    for (const mat of kinds.filter((k) => !ROADS.SIDE_LEFT[k])) { const own = {}, closeTo = mat === 'land' ? SIDE.strewn : SIDE.close, of = (level) => { const r = ROADS.sidePieces(bags.filter((b) => b.mat === mat), level); Object.assign(own, r.materials); return mat === 'land' ? laidLight(r.pieces, { at: w.land.at, deep: BURIED[level], lean: 0 }) : r.pieces; }, close = of('close'), near = of('near'), far = of('far'), to = SIDE.near[mat], lean = mat === 'land' ? LEAN : 0;
      yield done(`roadside_${mat}`, [{ name: `SIDE_${mat}_close`, steps: [{ pieces: close, lean, cell: SMALL, from: 0, to: closeTo + SMALL / 2, shadows: false }] }, { name: `SIDE_${mat}`, steps: SIDE.steps(to, SIDE.gone[mat]).map((s, i) => ({ ...s, lean, pieces: i ? far : near })) }], own); } }

  const rest = new Map(); for (const o of w.rest) { const { to, why } = goesTo(o); if (!to) { drop(o.name, why); continue; } if (!rest.has(to)) rest.set(to, []); rest.get(to).push(o); }
  if (wants('hub') && rest.has('hub')) { await w.look(0, 2, 0); const near = flat(rest.get('hub').map((o) => pieces(o, { name: 'hub' }))), far = flat(rest.get('hub').map((o) => pieces(o, { name: 'hub', far: true, d: 700 }))), green = gardenSteps(near, (from) => flat(rest.get('hub').map((o) => pieces(o, { name: 'hub', from })))), hall = w.hall ? hallPieces(w.hall) : { near: [], far: [], materials: {} }; Object.assign(table, hall.materials); near.push(...hall.near); far.push(...hall.far); const built = (l) => l.filter((p) => !isLeaf(p)); yield done('hub', [{ name: 'HUB', steps: farther([{ pieces: whole(built(near), (l) => floors(underLane(l))), from: 0, to: 600, shadows: true }, { pieces: built(far), from: 600, to: FAR_END }]) }, { name: 'HUB_GREEN', steps: farther(green) }]); }
  if (wants('ring') && rest.has('ring')) { const [x, y, z] = ringAt(w); await w.look(x, y + 2, z); const near = flat(rest.get('ring').map((o) => pieces(o, { name: 'ring' }))), less = flat(rest.get('ring').map((o) => pieces(o, { name: 'ring', from: ROW.from }))); await w.look(x, y + 1500, z); const far = flat(rest.get('ring').map((o) => pieces(o, { name: 'ring', far: true, d: 900 }))); if (w.loop) { const cars = loopCars(w.loop); Object.assign(table, cars.materials); near.push(...cars.near); less.push(...cars.near); far.push(...cars.far); } drop('the player\'s own cars, in the hall and in the ring', 'the player\'s: our plain car stands in their places'); yield done('ring', [{ name: 'RING', steps: farther([{ pieces: whole(near, floors), cell: ROW.cell, from: 0, to: ROW.from, shadows: true }, { pieces: whole(less, floors), cell: ROW.cell, from: ROW.from, to: 800, shadows: true, low: true }, { pieces: far, from: 800, to: FAR_END, shadows: 'light' }]) }]); }

  const marked = !!dress && wants('marks'), laid = [], under = (rest) => [...rest.filter((p) => !p.leafy && !/\+clear$/.test(p.materialKey)), ...[...w.roads, ...w.joined || []].flatMap((r) => r.lengths || []).map(({ attributes: { position: [positions] }, index: indices }) => ({ positions, indices }))], parted = (p, r) => (dress ? { ...r, middles: (r.middles || []).map((m) => ({ ...m, pieces: MARKS.split(m.pieces).rest })), ...Object.fromEntries(['near', 'far', 'high'].filter((k) => r[k]).map((k) => { const { marks, rest } = MARKS.split(r[k]); if (k === 'near' && marks.length && marked) laid.push({ name: `LAID_${p.name}`, steps: [{ ...MARKS.STEPS[0], pieces: MARKS.lying(marks.flatMap(MARKS.laid), under(rest), w.land && ((x, z) => w.land.at(x, z))) }] }); return [k, rest]; })) } : r);   // the marks on the ground, for a file of their own: each file has its own copy of the pictures it wears
  for (const p of w.places) if (wants(`place_${p.name}`) || (dress && marked)) { const { high, ...own } = parted(p, await shapesOf(w, p, pieces, true)); if (!wants(`place_${p.name}`)) continue; const { rest: { near, middles, far, high: upper }, short } = ended({ ...bared(own, floors, whole), high }, high ? ALL.from : p.swap || ALL.from), brief = short ? [{ name: `PLACE_${p.name}_R`, steps: short }] : [], marks = p.name === 'town_streets' ? onRoads(near, w) : [], painted = marks.length ? (l) => paintDown(l, w) : (l) => l, cut = !high && wideOf(near) ? { cell: SQUARE } : null; if (high) { yield done(`place_${p.name}`, [{ name: `PLACE_${p.name}`, steps: farther([...placeSteps({ near, middles, far: null, end: ALL.from, cell: SQUARE }), { pieces: upper, cell: BIG, from: ALL.from, to: FAR_END }]) }, ...brief]); continue; } yield done(`place_${p.name}`, [...(marks.length ? [{ name: `MARKS_${p.name}`, steps: [{ pieces: marks, cell: SMALL, from: inOf(ROAD[1], 1) - SMALL / 2, to: p.swap || ROAD[1].to }] }] : []), { name: `PLACE_${p.name}`, steps: farther(placeSteps({ near: painted(near), middles: middles.map((m) => ({ ...m, pieces: painted(m.pieces) })), far, swap: p.swap, end: SHOWN[p.name] || FAR_END, cell: cut ? (far ? SQUARE : BIG) : undefined, farCell: cut ? BIG : undefined })) }, ...brief]); }

  if (laid.length) yield done('marks', laid);

  if (wants('wild')) { if (dress) await SPRIG.ready(); const by = new Map(); for (const o of rest.get('wild') || []) { const kind = /^wild-(\w+)-/.exec(o.name)[1]; if (!by.has(kind)) by.set(kind, []); by.get(kind).push(o); } drop('wild: the smallest pebbles', 'drawn close to the eye only');
    for (const [kind, list] of by) { const leafy = list[0].geometry.userData.leaves > 0, steps = leafy ? PLANT.map((s, i) => ({ pieces: flat(list.map((o) => pieces(o, { far: true, d: s.d }))), cell: s.cell, edge: s.edge, from: s.from, to: s.to, shadows: i === 0 })) : [{ pieces: flat(list.map((o) => pieces(o))), cell: BIG, from: 0, to: 5000, shadows: true }]; yield done(`wild_${kind}`, [{ name: `WILD_${kind}`, steps }]); } }
  if (wants('rock_and_water')) { const list = rest.get('rock_and_water') || [], land = (rest.get('land') || [])[0], beyond = land && land.getObjectByName('desert-beyond'); if (beyond) { beyond.visible = true; list.push(beyond); } const river = dress ? list.flatMap(RIVER.meshesOf).map(RIVER.laid) : [], raised = (p, up) => ({ ...p, positions: p.positions.map((v, k) => (k % 3 === 1 ? v + up : v)) }); if (river.length) Object.assign(table, RIVER.COLOURS);
    yield done('rock_and_water', [{ name: 'ROCK', steps: [{ pieces: flat(list.filter((o) => !dress || !RIVER.meshesOf(o).length).map((o) => pieces(o))), cell: BIG * 4, from: 0, to: SKYLINE }] }, { name: 'RIVER', steps: [{ pieces: river.map((r) => r.water), cell: BIG, from: 0, to: FAR_END }] }, { name: 'BANK', steps: RIVER.DAMP.map(({ lift, ...s }) => ({ ...s, pieces: river.map((r) => raised(r.damp, lift)) })) }]); }
  if (wants('other') && rest.has('other')) yield done('other', rest.get('other').map((o, i) => ({ name: `OTHER_${i}`, steps: [{ pieces: pieces(o), from: 0, to: FAR_END }] })));
  const made = dress && dress.madeScene(MADE, sceneOf); if (made) yield { file: MADE, scene: made };   // last: all the places have been through
  if (shapes && shapes.size) { const scene = shapes.scene('shapes', { stepped, grey: GREY, dress, sceneOf, bothSides }); yield { file: 'shapes', scene, shapes: shapes.lists() }; }
}

// WHAT IS PAINTED ON A ROAD, by its place in the town and not by its name: whatever looks up and lies no more than ON over a paved road. The road is laid higher from ROAD's second step on, and would cover it: this is
// the same paint again, as much higher
const ON = 0.12;
// how high the paved road lies under a point near these pieces, -Infinity where there is none
function roadUnder(list, w) {
  const CELL = 4, at = new Map(), lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; for (const { positions: P } of list) for (let i = 0; i < P.length; i += 3) for (const [k, c] of [[0, 0], [1, 2]]) { lo[k] = Math.min(lo[k], P[i + c]); hi[k] = Math.max(hi[k], P[i + c]); }
  for (const { lengths } of (w.joined || w.roads).slice(1)) for (const { attributes: { position: [P] }, index: I } of lengths) for (let t = 0; t < I.length; t += 3) { const v = [0, 1, 2].map((k) => [P[3 * I[t + k]], P[3 * I[t + k] + 1], P[3 * I[t + k] + 2]]), x = v.map((q) => q[0]), z = v.map((q) => q[2]); if (Math.max(...x) < lo[0] || Math.min(...x) > hi[0] || Math.max(...z) < lo[1] || Math.min(...z) > hi[1]) continue;
    for (let i = Math.floor(Math.min(...x) / CELL); i <= Math.floor(Math.max(...x) / CELL); i++) for (let j = Math.floor(Math.min(...z) / CELL); j <= Math.floor(Math.max(...z) / CELL); j++) { const k = `${i},${j}`; if (!at.has(k)) at.set(k, []); at.get(k).push(v); } }
  const under = (x, z) => { let y = -Infinity; for (const [a, b, c] of at.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) || []) { const d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]); if (!d) continue; const s = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / d, t = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d; if (s >= -1e-6 && t >= -1e-6 && s + t <= 1 + 1e-6) y = Math.max(y, a[1] + s * (b[1] - a[1]) + t * (c[1] - a[1])); } return y; };
  return under;
}
function onRoads(list, w) {
  const under = roadUnder(list, w);
  return list.flatMap((p) => { const { positions: P, normals: N, indices: I } = p, ix = []; for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]]; if (v.every((q) => { if (N[3 * q + 1] < 0.9) return false; const over = P[3 * q + 1] - under(P[3 * q], P[3 * q + 2]); return over > 0 && over < ON; })) ix.push(...v); }
    if (!ix.length) return []; const positions = P.slice(), up = ROAD[1].lift + 0.02; for (const q of new Set(ix)) positions[3 * q + 1] += up; return [{ ...p, stands: undefined, positions, indices: Uint32Array.from(ix), sheet: false }]; });
}

// near by the tar lies as much lower than the hub's own, 5 cm over the ground, as the land does (ROAD), and the paint on it goes down with it
function paintDown(list, w) {
  const under = roadUnder(list, w); return list.map((p) => { const { positions: P, normals: N, indices: I } = p, low = new Set(); for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]]; if (v.every((q) => { if (N[3 * q + 1] < 0.9) return false; const over = P[3 * q + 1] - under(P[3 * q], P[3 * q + 2]); return over > LAND.SUNK && over < ON; })) for (const q of v) low.add(q); }
    if (!low.size) return p; const positions = P.slice(); for (const q of low) positions[3 * q + 1] -= LAND.SUNK; return { ...p, stands: undefined, positions }; });
}

// and what is left of a place for a wheel to meet: paint has a thickness here, and a car would be thrown by every line of it
function offPaint(list, w) {
  const under = roadUnder(list, w); return list.flatMap((p) => { const { positions: P, indices: I } = p, ix = [], on = (q) => { const over = P[3 * q + 1] - under(P[3 * q], P[3 * q + 2]); return over > 0 && over < ON; };
    for (let t = 0; t < I.length; t += 3) if (![I[t], I[t + 1], I[t + 2]].every(on)) ix.push(I[t], I[t + 1], I[t + 2]); return ix.length === I.length ? [p] : ix.length ? [{ ...p, indices: Uint32Array.from(ix) }] : []; });
}

// A PLACE THAT SHOWS NOTHING TO AN EYE IN ITS MIDDLE: the race circuit, twelve kilometres that are shown a stretch at a time, and whose middle in the plan is the hub, from where none of it is seen. All of it is read,
// whatever is shown just then; a stretch another place draws as well while one is near it (the pits) is `shared`. From afar the same again, UP metres higher, over land that is drawn in fewer points there.
// A place that has nothing even so is an error: it would be missing and nobody would be told
const ALL = { from: 900, up: 0.6 };
function allOf(w, p, pieces, between = false) {
  const theirs = new Set(); for (const q of w.places) if (q !== p) q.group.traverse((o) => { if (/^circuit-tar-/.test(o.name)) theirs.add(o.name); });
  p.group.traverse((o) => { o.visible = true; }); const list = pieces(p.group, { name: p.name }), shared = [], near = []; for (const q of list) (theirs.has(q.what.replace(/^.*: /, '')) ? shared : near).push(q);
  if (!near.length) throw new Error(`worldwrite: the place ${p.name} stands and shows nothing at all`);
  const up = (l) => l.map((q) => { const positions = q.positions.slice(); for (let i = 1; i < positions.length; i += 3) positions[i] += ALL.up; return { ...q, positions }; });
  const middles = between ? middlesOf(near, (from) => pieces(p.group, { name: p.name, from }).filter((q) => !theirs.has(q.what.replace(/^.*: /, ''))), ALL.from) : [];
  return { near, far: null, shared, middles, high: up([...near, ...shared]) };
}
// a place as it shows itself to an eye in its middle, and to one beyond its swap, toward the hub. far null: it looks the same from both
// between: with what it shows between the two (a car's ground asks for none)
async function shapesOf(w, p, pieces, between = false) {
  const [x, y, z] = p.middle, home = Math.hypot(x, z) || 1, d = 1.2 * (p.swap || 400); await w.look(x, y + 2, z); const near = pieces(p.group, { name: p.name }), middles = between && near.length ? middlesOf(near, (from) => pieces(p.group, { name: p.name, from }), p.swap) : []; await w.look(x - x / home * d, y + 30, z - z / home * d); const far = pieces(p.group, { name: p.name, far: true, d }); await w.look(x, y + 2, z);
  if (!near.length && !far.length) return allOf(w, p, pieces, between);
  if (p.sides && !far.length) return { near, far, middles };   // beyond its swap there is nothing of it
  if (!p.swap || !far.length || count(far) > 0.9 * count(near)) return { near, far: null, middles }; return { near, far, middles }; }
const driveOf = (w) => { for (const r of w.roads) if (r.beds.has('the drive')) return r.beds.get('the drive'); throw new Error('worldwrite: the drive is not among the roads'); };
// m from the hub's middle along the drive -> where that is, and which way it goes on outward
function onDrive(w, far) { const b = driveOf(w), d = (i) => Math.hypot(b.x[i], b.z[i]); let k = 0; for (let i = 0; i < b.x.length; i++) if (Math.abs(d(i) - far) < Math.abs(d(k) - far)) k = i; const j = k + 1 < b.x.length ? k + 1 : k - 1, s = Math.sign(d(j) - d(k)) || 1, l = Math.hypot(b.x[j] - b.x[k], b.z[j] - b.z[k]) || 1; return { x: b.x[k], y: b.y[k], z: b.z[k], ux: s * (b.x[j] - b.x[k]) / l, uz: s * (b.z[j] - b.z[k]) / l }; }
const ringAt = (w) => { const q = onDrive(w, 145); return [q.x, q.y, q.z]; };

// ---- what a car meets ----
const LOW = 0.03;   // m: a steep face no higher is no wall: the rim of a thin sheet that lies on the ground would catch a wheel on a painted line
// every point of the roads, and the middle of every triangle: where no ground may stand over them
function tarPoints(w) { const out = []; for (const { lengths } of [...w.roads, ...w.joined || []]) for (const { attributes: { position: [P] }, index: I } of lengths) { for (const v of P) out.push(v); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) out.push((P[3 * I[t] + k] + P[3 * I[t + 1] + k] + P[3 * I[t + 2] + k]) / 3); } return out; }
// the same as kinds of ground, each piece still in its own colours: hitMeshes and the builder's small map (smallmap.js) are both made of it
function hitKinds(pieces) {
  const road = [], dirt = [], wall = []; for (const p of pieces) { const { positions: P, indices: I } = p, up = [], side = []; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [3 * I[t], 3 * I[t + 1], 3 * I[t + 2]], e = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], f = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n); if (!(l > 1e-9)) continue;
    const v = n[1] / l; if (v > UP) up.push(I[t], I[t + 1], I[t + 2]); else if (p.both && v < -UP) up.push(I[t], I[t + 2], I[t + 1]); else if (v < -UP || Math.max(P[a + 1], P[b + 1], P[c + 1]) - Math.min(P[a + 1], P[b + 1], P[c + 1]) > LOW) side.push(I[t], I[t + 1], I[t + 2]); }
    const q = { ...p, both: false, clear: false }; if (up.length) (p.earth || (kindOf(p.materialKey) || {}).id === 'earth' ? dirt : road).push({ ...q, indices: Uint32Array.from(up) }); if (side.length) wall.push({ ...q, indices: Uint32Array.from(side) }); }
  return [['1ROAD', road], [`1${DIRT}`, dirt], ['1WALL', wall]];
}
function hitMeshes(name, pieces) {
  return THIN.thinned(hitKinds(pieces), name).flatMap(([kind, l]) => PLACE.meshesOf(l.map((p) => ({ ...p, materialKey: 'hit' })), { limit: LIMIT, cell: BIG }).map((m, i) => ({ type: 'mesh', name: `${kind}_${name}_${i}`, skin: 'hit', positions: m.positions, normals: m.normals, uvs: m.uvs, indices: m.indices, castShadows: false, visible: false, transparent: false, renderable: false })));
}
// THE SHOULDER: the strip of sand beside the tar goes down to the land, which lies SUNK lower there (worldland.js). A point that is on another road's tar as well, or on its edge, stays
const SHOULDER = 1.5;   // m
function shouldered(all) {
  const key = (P, i) => `${Math.round(P[3 * i] * 1e3)},${Math.round(P[3 * i + 2] * 1e3)}`, tar = new Set(); for (const { lengths } of all) for (const { attributes: { position: [P] } } of lengths) for (let i = 0; i < P.length / 3; i++) tar.add(key(P, i));
  return all.verge.map((r) => ({ ...r, lengths: r.lengths.map((l) => { const { position: [P, n], aRoad: [R] } = l.attributes, low = P.slice(); for (let i = 0; i < P.length / 3; i++) { const past = Math.abs(R[4 * i]) - (R[4 * i + 2] || 1); if (past > 0 && !tar.has(key(P, i))) low[3 * i + 1] -= LAND.SUNK * Math.min(1, past / SHOULDER); } return { ...l, attributes: { ...l.attributes, position: [low, n] } }; }) }));
}
// the roads as they are driven: tar, and the earth of the others and of the strip of sand beside every road
const drivenPieces = (all) => [all, shouldered(all)].flatMap((both, beside) => both.flatMap((kept, i) => ROADS.roadPieces(kept, { paved: i === 1 }).map((p) => ({ ...p, earth: !!beside || i === 0, ...(beside ? { verge: true } : {}) })))), drivenRoads = (all) => hitMeshes('ROADS', drivenPieces(all));
// ALL THAT IS HIT BUT THE LAND, a thing at a time: { name, pieces, spots, said, other, soft }. spots, said, other: worldhit.js metOf's, of a place; soft: what was read of it near by and stops no car (leaves, water, what is seen through).
// table takes every colour that is read
async function* metOf(w, { leftOut = [], table = {} } = {}) {
  let soft = []; const solid = (l) => HIT.standing(l).filter((p) => !p.leafy && !/\+clear$/.test(p.materialKey) && p.materialKey !== 'water'), pieces = (o, opt = {}) => { const all = PLACE.piecesOf(w.read(o, { table, leftOut, ...opt })), kept = solid(all); if (!opt.far) { const is = new Set(kept); soft.push(...all.filter((p) => !is.has(p))); } return kept; };
  yield { name: 'ROADS', pieces: drivenPieces(roadsOf(w)) };
  for (const mat of ['stone', 'concrete', 'steel']) { const r = ROADS.sidePieces(w.sides.bags.filter((b) => b.mat === mat), 'far'); Object.assign(table, r.materials); yield { name: `SIDE_${mat}`, pieces: r.pieces }; }
  // a place's far version is never driven on: it paves over ramps. A heavy one is hit where a car can come to it (worldhit.js); under: the floors no land may stand over
  const roads = HIT.levelsOf(tarPoints(w)), at = (x, z) => w.land.at(x, z);
  for (const p of w.places) { const { near, far, shared = [] } = await shapesOf(w, p, pieces); near.push(...shared); const { met, spots, said, other } = HIT.metOf(near, far, { at, roads, most: MOST_HIT }); yield { name: p.name, pieces: JOINS.clearOfTar(p.name === 'town_streets' ? offPaint(met, w) : met, roadsOf(w), { sheets: true }), spots, said, other, soft }; soft = []; }
  for (const o of w.rest) { const { to } = goesTo(o); if (to === 'ring') { const [x, y, z] = ringAt(w); await w.look(x, y + 2, z); } if (['hub', 'ring', 'rock_and_water', 'other'].includes(to)) { const own = pieces(o); yield { name: (o.name || 'other').replace(/\W/g, '_'), pieces: own, soft }; soft = []; } }
  if (w.hall) { const r = hallPieces(w.hall); Object.assign(table, r.materials); yield { name: 'HALL', pieces: r.far }; }
}
async function groundOf(w, { leftOut = [] } = {}) {
  const hits = [], under = [], heavy = [], at = (x, z) => w.land.at(x, z);
  for await (const { name, pieces, spots = [], said } of metOf(w, { leftOut })) { for (const v of spots) under.push(v); hits.push(...hitMeshes(name, pieces)); if (said) heavy.push({ name, ...said }); }
  // the pits: in clumps at the places of the hub's one table; the grid: on the drive, outside the loop and its water, looking out, with a start for every pit
  const spot = (name, far, side) => { const q = onDrive(w, far); return { type: 'dummy', name, matrix: [q.uz, 0, -q.ux, 0, 0, 1, 0, 0, q.ux, 0, q.uz, 0, q.x + side * q.uz, q.y + 1.5, q.z - side * q.ux, 1], children: [] }; };
  const { pitsOf } = await import('../../app/home/world/pits.js'), pits = PITS.placed(pitsOf(w.cars), { hits, at }), spots = [...PITS.gridOf((far) => onDrive(w, far), pits.length), ...pits, spot('AC_HOTLAP_START_0', 310, 0), spot('AC_TIME_0_L', 345, 3.4), spot('AC_TIME_0_R', 345, -3.4)];
  return { hits, spots, pits: pits.length, at: onDrive(w, 330), under, heavy };
}

module.exports = { RUNGS, leafBoth, openShapes, GREY, ofItsGround, bared, ended, MIDDLE, middlesOf, placeSteps, GARDEN, gardenSteps, LIFT, farther, allOf, onRoads, offPaint, underLane, liftOf, paintDown, drivenPieces, sceneSteps, groundOf, tarPoints, stepped, hitKinds, metOf, hitMeshes, colourOf, drivenRoads, goesTo, WHERE, ROAD, SIDE, PLANT };
