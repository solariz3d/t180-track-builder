// worldwrite.js: ALL OF THE WORLD BUT THE LAND ITSELF AS SCENES a kn5 can hold (scene.js), a file's worth at a time: roads, what stands beside them, the hub, the ring, every place, what grows and lies
// about, water. tools/world-ac.cjs --world writes them, with the land.
//
//   sceneSteps(w, { sceneOf, bothSides, leftOut, unknown })   an async generator of { file, scene }: w is worldwhole.js openWhole's
//   groundOf(w)                                               { hits: [mesh], spots: [dummy], at }: what a car drives on and runs into that is not the land, and where it starts: on the drive, looking out
//   WHERE                                                     which file each thing goes to that is no place, by its name; null: it is not written, and why
//
// NEAR AND FAR. A mesh is there between two distances measured to its own middle. Things are cut into squares, and a fine version stays until the coarse one over the same square is there (seal).
// WHAT STANDS MANY TIMES (mirrors, plants, posts, stones) is written out, each where it stands. The game's patch could draw such things from a list, but it wants each shape in a file that only a
// program with a window makes, so the list is not the quicker way.
// WHAT IS DRIVEN ON. Of all that is hit, a face that looks up is road (1ROAD_) and any other is a wall (1WALL_). Leaves are never hit.
'use strict';
const PLACE = require('./worldplace.js'), LAND = require('./worldland.js'), SKIN = require('./worldskin.js'), ROADS = require('./worldroads.js'), { kindOf } = require('./look/table.js'), { encodeDds } = require('../texture/dds.js');

const LIMIT = 32768, FAR_END = 20000, GREY = [0.35, 0.33, 0.31], SMALL = 240, SQUARE = 480, BIG = 960;   // m: SMALL squares lie whole in SQUARE ones, and those in BIG ones
const UP = 0.7, MOST_HIT = 150000;   // how level a face must be to be driven on; triangles: a place whose full version has more is hit in its far one
const LIFT = { near: 0.04, far: 0.5 };   // m: a sheet laid on the ground, over it: the hub lifts it toward the eye, and the game cannot

const flat = (l) => l.flatMap((q) => q), count = (l) => l.reduce((s, m) => s + m.indices.length / 3, 0);
const lifted = (p, by) => { if (!p.sheet) return p; const positions = p.positions.slice(), up = by + 0.01 * Math.max(0, Math.min(4, p.order || 0)); for (let i = 1; i < positions.length; i += 3) positions[i] += up; return { ...p, positions, sheet: false }; };
const middle = (m) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], P = m.positions; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; } return lo.map((v, k) => (v + hi[k]) / 2); };

// steps: [{ pieces, cell, from, to, shadows }], fine to coarse; a coarser step's squares hold whole squares of the finer. -> meshes that name their distances
function stepped(name, steps, { palette, bothSides }) {
  const made = steps.map((s, i) => { const pieces = s.pieces.map((p) => bothSides({ ...lifted(p, i ? LIFT.far : LIFT.near), clear: false, materialKey: p.materialKey.replace('+clear', '') }));
    return PLACE.meshesOf(pieces, { limit: LIMIT, cell: s.cell || Infinity, palette }).map((m, k) => { const at = / at (-?\d+),(-?\d+)$/.exec(m.what); return { name: `${name}_${i}_${k}`, material: m.materialKey === 'road' ? 'road' : 'colours', positions: m.positions, normals: m.normals, uvs: m.uvs, indices: m.indices, lodIn: s.from, lodOut: s.to, castShadows: !!s.shadows, square: at ? [+at[1], +at[2]] : [0, 0], cell: s.cell || Infinity }; }); });
  for (let i = 0; i + 1 < made.length; i++) { const by = new Map(), key = (a, b) => `${a},${b}`; for (const c of made[i + 1]) { const k = key(...c.square); if (!by.has(k)) by.set(k, []); by.get(k).push({ c, p: middle(c) }); }
    for (const f of made[i]) { const k = f.cell === Infinity || made[i + 1][0] === undefined || made[i + 1][0].cell === Infinity ? '0,0' : key(...f.square.map((v) => Math.floor(v * f.cell / made[i + 1][0].cell))), p = middle(f); for (const q of by.get(k) || []) f.lodOut = Math.max(f.lodOut, Math.min(FAR_END, Math.ceil(q.c.lodIn + Math.hypot(...p.map((v, n) => v - q.p[n]))))); } }
  return made.flat().map(({ square, cell, ...m }) => ({ type: 'mesh', visible: true, transparent: false, renderable: true, ...m }));
}

// what the reader says of a key; else the middle colour of its kind in the look's table; else null
function colourOf(k, table) { const t = table[k] || table[`${k}+clear`]; if (t && Array.isArray(t.colour)) return t; const kind = kindOf(k); return kind && kind.colour ? { colour: kind.colour, from: `src/export/look/table.js ${kind.id}` } : null; }

// one file: groups of steps, one picture of plain colours for all of it, and the roads' picture where a road is in it
function fileOf(file, groups, table, { sceneOf, bothSides }) {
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

const SIDE = { near: { steel: 200, lens: 200, sheet: 200, net: 150, stone: 400, concrete: 400, land: 400 }, close: 60, strewn: 200, gone: { steel: 2000, lens: 2000, sheet: 2000, land: 2000, net: 3500, stone: 5000, concrete: 5000 } };   // m: roadside/index.js NEAR, CLOSE, STREWN and GONE
const ROAD = [{ lift: 0.05, from: 0, to: 200 }, { lift: 0.3, from: 200, to: 900 }, { lift: 1.2, from: 900, to: FAR_END }];   // the hub lifts a road by 4 cm and 0.6 mm more for each metre off
const PLANT = [{ d: 160, from: 0, to: 260 }, { d: 500, from: 260, to: 1200 }, { d: 700, from: 1200, to: 5000 }];   // d: as many leaves as the hub's one rule leaves at that distance (kit/thin.js)

async function* sceneSteps(w, { sceneOf, bothSides, leftOut = [], unknown = new Map(), only = null }) {
  const table = { 'heliostat-mirror': { colour: [0.45, 0.52, 0.6], from: 'the sky it mirrors, by day' } }, tools = { sceneOf, bothSides }, wants = (f) => !only || only.some((o) => f.startsWith(o)), pieces = (o, opt) => PLACE.piecesOf(w.read(o, { table, leftOut, ...opt }));
  const done = (file, groups, own = table) => { for (const g of groups) for (const s of g.steps) for (const p of s.pieces) { const k = p.materialKey, t = own[k]; if (k !== 'road' && !colourOf(k.replace('+clear', ''), own)) unknown.set(k, t ? t.from : 'no table'); } return fileOf(file, groups.filter((g) => g.steps.some((s) => s.pieces.length)), own, tools); };
  const drop = (what, why, triangles = 0) => { if (!leftOut.some((q) => q.what === what && q.why === why)) leftOut.push({ what, why, triangles }); };

  if (wants('roads')) { const at = (lift) => w.roads.flatMap((kept, i) => ROADS.roadPieces(kept, { paved: i === 1, lift })); yield done('roads', [{ name: 'ROADS', steps: ROAD.map((r, i) => ({ pieces: at(r.lift), cell: [SMALL, SQUARE, BIG][i], from: r.from, to: r.to })) }]); }
  if (wants('roadside')) { const { bags } = w.sides, kinds = [...new Set(bags.map((b) => b.mat))]; for (const k of kinds) if (ROADS.SIDE_LEFT[k]) drop(`roadside: ${k}`, ROADS.SIDE_LEFT[k]); if (w.sides.halos.length) drop('roadside: the lamps\' glows', 'glow or vapour'); if (w.sides.casts.length) drop('roadside: the posts\' shadows', 'shade laid over what is there'); drop('roadside: the words on the signs', 'drawn on a canvas by the page');
    for (const mat of kinds.filter((k) => !ROADS.SIDE_LEFT[k])) { const own = {}, closeTo = mat === 'land' ? SIDE.strewn : SIDE.close, of = (level) => { const r = ROADS.sidePieces(bags.filter((b) => b.mat === mat), level); Object.assign(own, r.materials); return r.pieces; }, close = of('close'), near = of('near'), far = of('far'), to = SIDE.near[mat];
      yield done(`roadside_${mat}`, [{ name: `SIDE_${mat}_close`, steps: [{ pieces: close, cell: SMALL, from: 0, to: closeTo + SMALL / 2, shadows: false }] }, { name: `SIDE_${mat}`, steps: [{ pieces: near, cell: SMALL, from: 0, to, shadows: true }, { pieces: far, cell: BIG, from: to, to: SIDE.gone[mat] }] }], own); } }

  const rest = new Map(); for (const o of w.rest) { const { to, why } = goesTo(o); if (!to) { drop(o.name, why); continue; } if (!rest.has(to)) rest.set(to, []); rest.get(to).push(o); }
  if (wants('hub') && rest.has('hub')) { await w.look(0, 2, 0); const near = flat(rest.get('hub').map((o) => pieces(o, { name: 'hub' }))), far = flat(rest.get('hub').map((o) => pieces(o, { name: 'hub', far: true, d: 700 }))); yield done('hub', [{ name: 'HUB', steps: [{ pieces: near, from: 0, to: 600, shadows: true }, { pieces: far, from: 600, to: FAR_END }] }]); }
  if (wants('ring') && rest.has('ring')) { const [x, y, z] = ringAt(w); await w.look(x, y + 2, z); const near = flat(rest.get('ring').map((o) => pieces(o, { name: 'ring' }))); await w.look(x, y + 1500, z); const far = flat(rest.get('ring').map((o) => pieces(o, { name: 'ring', far: true, d: 900 }))); drop('ring: the three cars in it', 'the player\'s own, handed out by the page'); yield done('ring', [{ name: 'RING', steps: [{ pieces: near, from: 0, to: 800, shadows: true }, { pieces: far, from: 800, to: FAR_END }] }]); }

  // falling and thrown water stands still in the world's files. It has a file of its own, so that water that moves can be laid in its place (fxlay.js STILL)
  const still = []; for (const p of w.places) if (wants(`place_${p.name}`) || wants('still_falls')) { const { near, far } = await shapesOf(w, p, pieces), only = (l, flows) => l && l.filter((q) => !!q.flows === flows), steps = (flows) => (far ? [{ pieces: only(near, flows), from: 0, to: p.swap, shadows: !flows }, { pieces: only(far, flows), from: p.swap, to: FAR_END }] : [{ pieces: only(near, flows), from: 0, to: FAR_END, shadows: !flows }]);
    still.push({ name: `STILL_${p.name}`, steps: steps(true) }); if (wants(`place_${p.name}`)) yield done(`place_${p.name}`, [{ name: `PLACE_${p.name}`, steps: steps(false) }]); }
  if (wants('still_falls')) yield done('still_falls', still);

  if (wants('wild')) { const by = new Map(); for (const o of rest.get('wild') || []) { const kind = /^wild-(\w+)-/.exec(o.name)[1]; if (!by.has(kind)) by.set(kind, []); by.get(kind).push(o); } drop('wild: the smallest pebbles', 'drawn close to the eye only');
    for (const [kind, list] of by) { const leafy = list[0].geometry.userData.leaves > 0, steps = leafy ? PLANT.map((s, i) => ({ pieces: flat(list.map((o) => pieces(o, { far: true, d: s.d }))), cell: [SMALL, SQUARE, BIG][i], from: s.from, to: s.to, shadows: i === 0 })) : [{ pieces: flat(list.map((o) => pieces(o))), cell: BIG, from: 0, to: 5000, shadows: true }]; yield done(`wild_${kind}`, [{ name: `WILD_${kind}`, steps }]); } }
  if (wants('rock_and_water')) { const list = rest.get('rock_and_water') || [], land = (rest.get('land') || [])[0], beyond = land && land.getObjectByName('desert-beyond'); if (beyond) { beyond.visible = true; list.push(beyond); } yield done('rock_and_water', [{ name: 'ROCK', steps: [{ pieces: flat(list.map((o) => pieces(o))), cell: BIG * 4, from: 0, to: FAR_END }] }]); }
  if (wants('other') && rest.has('other')) yield done('other', rest.get('other').map((o, i) => ({ name: `OTHER_${i}`, steps: [{ pieces: pieces(o), from: 0, to: FAR_END }] })));
}

// a place as it shows itself to an eye in its middle, and to one beyond its swap, toward the hub. far null: it looks the same from both
async function shapesOf(w, p, pieces) {
  const [x, y, z] = p.middle, home = Math.hypot(x, z) || 1, d = 1.2 * (p.swap || 400); await w.look(x, y + 2, z); const near = pieces(p.group, { name: p.name }); await w.look(x - x / home * d, y + 30, z - z / home * d); const far = pieces(p.group, { name: p.name, far: true, d }); await w.look(x, y + 2, z);
  if (p.sides && !far.length) return { near, far };   // beyond its swap there is nothing of it
  if (!p.swap || !far.length || count(far) > 0.9 * count(near)) return { near, far: null }; return { near, far }; }
const driveOf = (w) => { for (const r of w.roads) if (r.beds.has('the drive')) return r.beds.get('the drive'); throw new Error('worldwrite: the drive is not among the roads'); };
// m from the hub's middle along the drive -> where that is, and which way it goes on outward
function onDrive(w, far) { const b = driveOf(w), d = (i) => Math.hypot(b.x[i], b.z[i]); let k = 0; for (let i = 0; i < b.x.length; i++) if (Math.abs(d(i) - far) < Math.abs(d(k) - far)) k = i; const j = k + 1 < b.x.length ? k + 1 : k - 1, s = Math.sign(d(j) - d(k)) || 1, l = Math.hypot(b.x[j] - b.x[k], b.z[j] - b.z[k]) || 1; return { x: b.x[k], y: b.y[k], z: b.z[k], ux: s * (b.x[j] - b.x[k]) / l, uz: s * (b.z[j] - b.z[k]) / l }; }
const ringAt = (w) => { const q = onDrive(w, 145); return [q.x, q.y, q.z]; };

// ---- what a car meets ----
// every point of the roads, and the middle of every triangle: where no ground may stand over them
function tarPoints(w) { const out = []; for (const { lengths } of w.roads) for (const { attributes: { position: [P] }, index: I } of lengths) { for (const v of P) out.push(v); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) out.push((P[3 * I[t] + k] + P[3 * I[t + 1] + k] + P[3 * I[t + 2] + k]) / 3); } return out; }
function hitMeshes(name, pieces) {
  const road = [], wall = []; for (const p of pieces) { const { positions: P, indices: I } = p, up = [], side = []; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [3 * I[t], 3 * I[t + 1], 3 * I[t + 2]], e = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], f = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n); if (!(l > 1e-9)) continue;
    const v = n[1] / l; if (v > UP) up.push(I[t], I[t + 1], I[t + 2]); else if (p.both && v < -UP) up.push(I[t], I[t + 2], I[t + 1]); else side.push(I[t], I[t + 1], I[t + 2]); }
    const q = { ...p, materialKey: 'hit', both: false, clear: false }; if (up.length) road.push({ ...q, indices: Uint32Array.from(up) }); if (side.length) wall.push({ ...q, indices: Uint32Array.from(side) }); }
  return [['1ROAD', road], ['1WALL', wall]].flatMap(([kind, l]) => PLACE.meshesOf(l, { limit: LIMIT, cell: BIG }).map((m, i) => ({ type: 'mesh', name: `${kind}_${name}_${i}`, skin: 'hit', positions: m.positions, normals: m.normals, uvs: m.uvs, indices: m.indices, castShadows: false, visible: false, transparent: false, renderable: false })));
}
async function groundOf(w, { leftOut = [] } = {}) {
  const table = {}, solid = (l) => l.filter((p) => !p.leafy && !/\+clear$/.test(p.materialKey) && p.materialKey !== 'water'), pieces = (o, opt) => solid(PLACE.piecesOf(w.read(o, { table, leftOut, ...opt }))), hits = [];
  hits.push(...hitMeshes('ROADS', w.roads.flatMap((kept, i) => ROADS.roadPieces(kept, { paved: i === 1 }))));
  for (const mat of ['stone', 'concrete', 'steel']) hits.push(...hitMeshes(`SIDE_${mat}`, ROADS.sidePieces(w.sides.bags.filter((b) => b.mat === mat), 'far').pieces));
  for (const p of w.places) { const { near, far } = await shapesOf(w, p, pieces); hits.push(...hitMeshes(p.name, far && count(near) > MOST_HIT ? far : near)); }
  for (const o of w.rest) { const { to } = goesTo(o); if (to === 'ring') { const [x, y, z] = ringAt(w); await w.look(x, y + 2, z); } if (['hub', 'ring', 'rock_and_water', 'other'].includes(to)) hits.push(...hitMeshes((o.name || 'other').replace(/\W/g, '_'), pieces(o))); }
  // the start: on the drive, outside the loop and its water, one behind the other, looking out
  const spot = (name, far, side) => { const q = onDrive(w, far); return { type: 'dummy', name, matrix: [q.uz, 0, -q.ux, 0, 0, 1, 0, 0, q.ux, 0, q.uz, 0, q.x + side * q.uz, q.y + 1.5, q.z - side * q.ux, 1], children: [] }; };
  const spots = [spot('AC_START_0', 330, 1.6), spot('AC_START_1', 322, -1.6), spot('AC_PIT_0', 290, 1.6), spot('AC_PIT_1', 300, 1.6), spot('AC_HOTLAP_START_0', 310, 0), spot('AC_TIME_0_L', 345, 3.4), spot('AC_TIME_0_R', 345, -3.4)];
  return { hits, spots, at: onDrive(w, 330) };
}

module.exports = { sceneSteps, groundOf, tarPoints, stepped, hitMeshes, goesTo, WHERE };
