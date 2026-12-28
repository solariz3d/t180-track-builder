// worldlook.js: THE WHOLE WORLD IN ITS OWN LOOK. worldwrite.js says what stands where and what it is made of; look/table.js what each kind becomes in the game; here the one is put on the other, a file at a
// time, and what the files say together goes into one settings file and one file of soft dark.
//
//   openDress({ light })  -> dress
//     dress.open(file)          -> { wear(piece, colourOf), scene(meshes, sceneOf) }     one file's materials and pictures. wear gives the piece back, or more than one, with their uvs laid and materialKey the name of a material.
//                               What no row takes, and what the table would leave behind, wears its plain colour and is named in dress.said. Only what CLEAR names is left out, and named too
//     dress.landScene(name, meshes, sheet, pictures, sceneOf)     the land: meshes with `skin` 'floor' | 'wall' | 'far', on paintSheet's two pictures
//     dress.apart(meshes)       the meshes but for those with pictures of their own (worldbaked.js), which it keeps; dress.madeScene(name, sceneOf): all it kept, one file; null if there is none
//     dress.shade(meshes)       remembers how much sky each point of them sees. A mesh that comes in past the reach of the game's shadows is held to the full sun there (look/light.js dark); one that says `far` itself (worldland.js) so far held, 0 to 1
//     dress.same(x, z)         whether a point there carries the same soft dark near and far (worldpoints.js joined)
//     dress.ini(lamps, air)  dress.vao()     air: more of the settings' lines, as they are (air/haze.js). The text of extension/ext_config.ini and the bytes of the .vao-patch, of all that was written
//     dress.said                { kinds: Map(what it is -> { style, triangles, row }) }
//   paintSheet(land, S, k, dots, light) -> { base, mask }: a sheet of the land painted, the light the rock throws back laid into it
//                                 both the land's sheets and rocky's colours are stored worldskin.js GAIN times dimmer than they are, and the materials that wear them give it back
//   rocky(piece, light)         -> [{ colour, piece }]: rock that is no land, in the land's own colours, a piece a colour
//   inMetres(piece)             -> the piece, its uvs laid anew from six sides in metres where its own are of another size: a scan drawn by them would be smeared or a speck
'use strict';
const { faced } = require('./look/facing.js');
const LAND = require('./worldland.js'), SKIN = require('./worldskin.js'), ROADS = require('./worldroads.js'), { openLook, layIn, kindOf } = require('./look/index.js'), { writeVao } = require('./look/vao.js'), MARKS = require('./look/marks.js'), RIVER = require('./look/riverbed.js'), LAP = require('./worldlap.js'), LEAF = require('./worldleaf.js'), SPRIG = require('./worldsprig.js'), GREEN = require('./worldgreen.js'), FILM = require('./look/film.js'), { coarser } = require('./worldcoarse.js'), WIND = require('./look/wind.js'), { openMade } = require('./worldbaked.js'), { openHouses, isLight } = require('./look/houses.js'), PRINTS = require('./look/prints.js'), WINDOWS = require('./look/windows.js'), { encodeDds } = require('../texture/dds.js'), { srgb } = require('./look/rules.js'), WHICH = require('./look/which.js'), { openWorn, HALL } = require('./look/worn.js');

const EDGE = '_edge', CELLS = 'look_cells.dds', FAR_FROM = 900;   // m: a mesh that comes in here or later is mostly seen where the game lays no shadow
const LAID = { rock: 'scan:cliff', far: 'scan:cliff', ground: 'scan:sand', tar: 'scan:asphalt', earth: 'scan:gravel' };   // the land's kinds, on a thing that is no land and no road of the desert's: the scan, in the thing's own colour
// what the table has no row for. By the name a thing is known by, the first that fits; a brick is this file's own (brickOf)
const MORE = [
  [/(^|[-:_ ])sand$|north-pool-bank|^farm-earth/, 'scan:sand'], [/soil$/, 'scan:sand'], [/^circuit-(gravel|service-road)/, 'scan:gravel'],
  [/^:(beyond|notch bore|river gate|rocks)|^north[-_](arch|pool)|^wild-stone|^side-land-/, 'scan:cliff'], [/^side-stone-/, 'ashlar'], [/^side-kerb-/, 'marble'], [/^farm-wall/, 'scan:sandstone'], [/^(stops-brick|town-oldbrick)$/, 'brick'],
  [/^(hub|lower ring|ribs and columns|pillars|soffit|stops-soffit|hub-floor|hub-garden-walls|hub-roads-concrete|speakers, stone|gate|town-oldwalk)$|^side-concrete-|^circuit-gate-paving/, 'scan:concrete'], [/^hub-roads-drive$/, 'scan:asphalt'], [/^hub-garden-wood$/, 'scan:timber'],
  [/^side-sheet-|^kit-[0-9a-f]{6}$|^town-oldpaint$/, 'scan:painted'], [/^side-steel-|^(speakers, steel|hub-roads-rail|solarfarm-metal|pendulum-line)$/, 'metal'], [/^side-net-|^base:mesh$/, 'net'], [/^side-lens-|^(light lines|hub-roads-light|stops-neon|eco-lit-eco[a-z]+)$/, 'glow'],
  [/^small-roads-tar$/, 'plain'], [/^small-roads-earth$/, 'plain'], [/^(circuit-glass|stops-glass|eco-room|town-(room|shop)pane)$/, 'glass'], [/green|^stops-brush$/, 'leaf'],
  [/^hall-steel$/, 'metal'], [/^hall-frame$/, 'metal'], [/^hall-stone$/, 'scan:concrete'], [/^hall-glow$/, 'glow'], [/^hall-paint-\d$/, 'metal'], [/^hall-glass$/, 'glass'], [/^hall-tyre$/, 'plain'],
  [/^marble-\d$/, 'marble'], [/^base(-lakebed|:(strip|scuffs))$/, 'lake'], [/^(speakers, dark|props-painter|town-doorway|base:|well:unnamed|solartower:unnamed)$/, 'plain'],
];
// sheets the hub lays on the ground see-through, with shade drawn on them by code: here they would be a dark board over the road. (What has marks on it is look/marks.js)
const CLEAR = /^drift-panel-shade$/, PANES = require('./look/panes.js');
const TINY = /^well:(5|10|20|edge|sheet)$/;   // the whole land once more, small, in the Well
const LOOSE = /^wild-stone|^:rocks$/;   // stones lie about in their own colour, their grain at its own size
const styleOf = (is) => { const row = kindOf(is); if (row && row.style) return { style: LAID[row.style] || row.style, row: row.id }; const own = MORE.find(([re]) => re.test(is)); return own ? { style: own[1], row: 'worldlook.js MORE' } : { style: 'plain', row: row ? `left by the table: ${row.id}` : null }; };

const tex = (name, img) => ({ name, data: Buffer.from(encodeDds(img)) });

// ---- brick, as areas/town_streets/worn.js lays it: courses of 78 mm, bricks of 235, every sixth course of headers, pale joints, each brick burnt a little differently. One repeat is BRICK.metres ----
const BRICK = { name: 'look_brick', course: 0.078, long: 0.235, metres: 2.82, dots: 1024 };   // (long enough that the eye does not find the repeat on a side wall)
let brick = null;
function brickOf() {
  if (brick) return brick; const { dots: n, course, long, metres } = BRICK, rows = Math.round(metres / course), rgba = new Uint8Array(4 * n * n), relief = new Uint8Array(4 * n * n), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }, srgb = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = (1 - (y + 0.5) / n) * rows, row = Math.floor(v), fy = v - row, wide = row % 6 ? long : long / 2, across = Math.round(metres / wide), u = (x + 0.5) / n * across + (row % 2) * 0.5, id = Math.floor(u) % across, fx = u - Math.floor(u), h = hash(id, row), h2 = hash(id + 57, row * 3);
    const body = ss(0, 0.05, fx) * ss(1, 0.95, fx) * ss(0, 0.13, fy) * ss(1, 0.87, fy), k = h2 > 0.93 ? 0.45 : 1, old = [[0.19, 0.4], [0.056, 0.15], [0.032, 0.078]].map(([a, b]) => (a + (b - a) * h) * k), c = [0.33, 0.27, 0.21].map((q, i) => q * 0.8 + (old[i] - q * 0.8) * body), o = 4 * (y * n + x); rgba.set([...c.map(srgb), 0], o);
    // rounded edges, each brick a hair askew; green runs down
    const nx = (ss(0.93, 1, fx) - ss(0.07, 0, fx)) * 0.5 + (h - 0.5) * 0.12, ny = (ss(0.82, 1, fy) - ss(0.18, 0, fy)) * 0.5 + (h2 - 0.5) * 0.12, l = Math.hypot(nx, ny, 1); relief.set([Math.round((nx / l + 1) * 127.5), Math.round((1 - ny / l) * 127.5), Math.round((1 / l + 1) * 127.5), 255], o); }
  return brick = [tex('look_brick.dds', SKIN.evenScan({ width: n, height: n, rgba })), tex('look_brick_n.dds', { width: n, height: n, rgba: relief })];
}

// ---- a wall of cut rock, as roadside/skins.js lays it: courses of 47 cm, some of them two thin ones, stones of unlike length and colour, each worn round, the joints washed back ----
const ASHLAR = { name: 'look_ashlar', course: 0.47, rows: 8, metres: 3.76, dots: 1024 };
let ashlar = null;
function ashlarOf() {
  if (ashlar) return ashlar; const { dots: n, course, rows, metres } = ASHLAR, rgba = new Uint8Array(4 * n * n), relief = new Uint8Array(4 * n * n), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  // each course's stones: where one ends, over the whole picture, so that it meets itself
  const lay = []; for (let r = 0; r < rows; r++) { const two = hash(r, 3) < 0.42 ? [0, 0.38 + 0.24 * hash(r, 5), 1] : [0, 1]; for (let k = 0; k + 1 < two.length; k++) { const count = 4 + Math.floor(hash(r, 7 + k) * 3), ends = Array.from({ length: count }, (_, i) => (i + 0.5 * (hash(r * 9 + i, 11 + k) - 0.5)) / count * metres); lay.push({ y0: (r + two[k]) * course, y1: (r + two[k + 1]) * course, ends, id: lay.length }); } }
  const at = (X, y) => { const c = lay.find((q) => y >= q.y0 && y < q.y1) || lay[lay.length - 1], E = c.ends, x = X < E[0] + metres ? X : X - metres; let i = E.length - 1; while (i >= 0 && x < E[i]) i--; const from = i < 0 ? E[E.length - 1] - metres : E[i], to = i < 0 ? E[0] : i + 1 < E.length ? E[i + 1] : E[0] + metres; return { l: x - from, r: to - x, d: y - c.y0, u: c.y1 - y, a: hash((i + E.length) % E.length + 31 * c.id, 17), b: hash((i + E.length) % E.length + 31 * c.id, 29) }; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = (x + 0.5) / n * metres, Y = (1 - (y + 0.5) / n) * metres, w = (k) => 0.012 * Math.sin(2 * Math.PI * (3 * X + 2 * Y * k) / metres) + 0.007 * Math.sin(2 * Math.PI * (11 * Y - 7 * X * k) / metres), s = at((X + w(1) + metres) % metres, (Y + w(-1) + metres) % metres), e = Math.min(s.l, s.r, s.d, s.u), body = ss(0.004, 0.022, e), o = 4 * (y * n + x), round = (d) => ss(0.075, 0, d);
    let c = [[0.34, 0.5], [0.165, 0.285], [0.1, 0.185]].map(([p, q]) => p + (q - p) * s.a); c = c.map((v, k) => v + ([0.58, 0.41, 0.295][k] - v) * ss(0.72, 0.95, s.b)).map((v) => v * (0.94 + 0.12 * hash(x >> 2, y >> 2))); rgba.set([...c.map((v, k) => [0.3, 0.19, 0.13][k] + (v - [0.3, 0.19, 0.13][k]) * body).map(srgb), 0], o);
    const nx = (round(s.r) - round(s.l)) * 0.42 + (s.a - 0.5) * 0.2, ny = (round(s.u) - round(s.d)) * 0.42 + (s.b - 0.5) * 0.2, m = Math.hypot(nx, ny, 1); relief.set([Math.round((nx / m + 1) * 127.5), Math.round((1 - ny / m) * 127.5), Math.round((1 / m + 1) * 127.5), 255], o); }
  return ashlar = [tex('look_ashlar.dds', SKIN.evenScan({ width: n, height: n, rgba })), tex('look_ashlar_n.dds', { width: n, height: n, rgba: relief })];
}
const LAID_BY_HAND = { brick: [BRICK, brickOf], ashlar: [ASHLAR, ashlarOf] };

let lapPics = null, leafPic = null;
const lapOf = () => lapPics || (lapPics = (({ colour, mask }) => [tex('world_lap.dds', colour), tex('world_lap_mask.dds', mask)])(LAP.lapSkin())), leavesOf = () => leafPic || (leafPic = tex('look_leaves.dds', LEAF.leafPicture()));

// ---- uvs in metres ----
const TELLS = 40;   // triangles asked
function sizeOf({ positions: P, uvs: U, indices: I }) {
  const n = I.length / 3, every = Math.max(1, Math.floor(n / TELLS)), out = [];
  for (let t = 0; t < n; t += every) { const [a, b, c] = [I[3 * t], I[3 * t + 1], I[3 * t + 2]], e = [0, 1, 2].map((k) => P[3 * b + k] - P[3 * a + k]), f = [0, 1, 2].map((k) => P[3 * c + k] - P[3 * a + k]), area = Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]); if (!(area > 1e-8)) continue;
    out.push(Math.sqrt(Math.abs((U[2 * b] - U[2 * a]) * (U[2 * c + 1] - U[2 * a + 1]) - (U[2 * c] - U[2 * a]) * (U[2 * b + 1] - U[2 * a + 1])) / area)); }
  return out.length ? out.sort((x, y) => x - y)[out.length >> 1] : 1;
}
function inMetres(p) {
  const s = sizeOf(p); if (s > 0.5 && s < 2) return p; const { positions: P, normals: N, indices: I } = p, at = [], u = [], ids = new Map(), indices = new Uint32Array(I.length);
  for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], e = [0, 1, 2].map((k) => P[3 * v[1] + k] - P[3 * v[0] + k]), f = [0, 1, 2].map((k) => P[3 * v[2] + k] - P[3 * v[0] + k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], [ax, ay, az] = n.map(Math.abs), side = ay >= ax && ay >= az ? 0 : ax >= az ? (n[0] < 0 ? 1 : 2) : n[2] < 0 ? 3 : 4;
    v.forEach((q, k) => { const id = q * 5 + side; let j = ids.get(id); if (j === undefined) { ids.set(id, j = at.length); at.push(q); const [x, y, z] = [P[3 * q], P[3 * q + 1], P[3 * q + 2]]; u.push(...[[x, -z], [z, y], [-z, y], [-x, y], [x, y]][side]); } indices[t + k] = j; }); }
  const pick = (a) => { const o = new Float32Array(3 * at.length); at.forEach((q, j) => { for (let k = 0; k < 3; k++) o[3 * j + k] = a[3 * q + k]; }); return o; }; const n = P.length / 3, own = p.up && (n === p.up.length || n === 2 * p.up.length) ? { up: Float32Array.from(at, (q) => p.up[q % p.up.length]) } : p.up ? { up: null } : {}; return { ...p, positions: pick(P), normals: pick(N), uvs: new Float32Array(u), indices, ...own };
}

// ---- rock that is no land: a cave, a hall, an arch, the cut beside a road. It has the land's own beds and streaks: the land's sum is asked for every BED metres of it and each way it looks, so it runs on from the
// land it stands in. The answers are told apart in steps of HUE, so that few points are doubled where one goes over into the next ----
const BED = 5, HUE = 6, ROCK_SIZE = 6.1, ROCK = 'look_bedrock';
// large: where a point of p lies on the land it is a small copy of, or null where p stands at its own size. Of a small copy the level faces are told apart (`level`): they are sand, and the rest its cliffs. It is asked by its points' own normals, as the hub does: the skirts
// that hang from its tiles' edges stand upright and are ground all the same
const LEVEL = 0.75;
function rocky(p, light, large = null) {
  const { positions: P, normals: N, indices: I } = p, by = new Map(), asked = new Map();
  for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], e = [0, 1, 2].map((k) => P[3 * v[1] + k] - P[3 * v[0] + k]), f = [0, 1, 2].map((k) => P[3 * v[2] + k] - P[3 * v[0] + k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n), m = [0, 1, 2].map((k) => (P[3 * v[0] + k] + P[3 * v[1] + k] + P[3 * v[2] + k]) / 3); if (!(l > 0)) continue;
    if (large) { const q = large(m); m[0] = q[0]; m[1] = q[1]; m[2] = q[2]; } const bed = large ? 2 * BED : BED, own = large && [0, 1, 2].map((k) => N[3 * v[0] + k] + N[3 * v[1] + k] + N[3 * v[2] + k]), w = own && Math.hypot(...own), u = w > 0.3 ? own.map((q) => q / w) : n.map((q) => q / l), level = !!large && u[1] > LEVEL, key = [...m.map((q) => Math.floor(q / bed)), ...u.map((q) => Math.round(large ? 4 * q : q)), level].join(); let hue = asked.get(key);
    // (a ceiling has no beds of its own in the land's sum: it is asked as the wall it hangs from)
    if (hue === undefined) { const up = [u[0], Math.max(0, u[1]), u[2]], way = Math.hypot(...up) > 0.05 ? up : [1, 0, 0], s = SKIN.skinAt({ x: m[0], y: m[1], z: m[2], n: way, dot: bed }), back = light.bounce(m, u); hue = s.base.map((v, k) => { const q = v * back[k] * s.shade; return Math.min(255, Math.round(255 / (level ? 1 : SKIN.GAIN) * (q <= 0.0031308 ? 12.92 * q : 1.055 * q ** (1 / 2.4) - 0.055) / HUE) * HUE); }).concat(level ? 'level' : []).join(); asked.set(key, hue); }
    if (!by.has(hue)) by.set(hue, []); by.get(hue).push(...v); }
  return [...by].map(([hue, ix]) => ({ level: hue.endsWith('level'), colour: hue.split(',').slice(0, 3).map((q) => { const s = q / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }), piece: { ...p, indices: Uint32Array.from(ix) } }));
}

// ---- sand that is no land: an apron, a drift, the hub's own floor. What has the common sand's colour is the desert's own, and takes the colour of the ground it lies in (worldskin.js sandAt), told apart in steps too small to see ----
const TINGE = 3, isBare = (c) => c.every((v, k) => Math.abs(v - SKIN.SAND[k]) < 0.002);
function sandy({ positions: P, indices: I, ...more }) {
  const by = new Map(); for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [3 * I[t], 3 * I[t + 1], 3 * I[t + 2]], key = SKIN.sandAt((P[a] + P[b] + P[c]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3, 4).map((q) => Math.min(255, Math.round(255 * (q <= 0.0031308 ? 12.92 * q : 1.055 * q ** (1 / 2.4) - 0.055) / TINGE) * TINGE)).join(); if (!by.has(key)) by.set(key, []); by.get(key).push(I[t], I[t + 1], I[t + 2]); }
  return [...by].map(([key, ix]) => ({ colour: key.split(',').map((q) => { const s = q / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }), piece: { ...more, positions: P, indices: Uint32Array.from(ix) } }));
}

// ---- the land's pictures ----
function paintSheet(land, S, k, dots, light) {
  const { x0, z0, name } = S.sheets[k], own = land.tiles.filter((t) => t.x0 + t.size > x0 && t.x0 < x0 + LAND.SPAN && t.z0 + t.size > z0 && t.z0 < z0 + LAND.SPAN / 2), at = LAND.painter(land, own, S, k, dots), pic = SKIN.bake({ width: dots, height: dots, at, dot: LAND.SPAN / dots, maskEvery: 2, gain: SKIN.GAIN, lit: (p) => light.bounce([p.x, p.y, p.z], p.n) });
  return { base: tex(`${name}.dds`, pic.base), mask: tex(`${name}_mask.dds`, pic.mask) };
}

// the look's material for a scan, with the brick or the cut stone for its scan
const wall = (m, { name }) => ({ ...m, name, samplers: m.samplers.map((s) => (s.name === 'txDetail' ? { ...s, texture: `${name}.dds` } : s.name === 'txNormalDetail' ? { ...s, texture: `${name}_n.dds` } : s)) });

// and for rock that is no land: the land's own colours, stored dimmer as its sheets are
const bedrock = (m) => ({ ...m, name: ROCK, props: m.props.map((p) => (/^ks(Ambient|Diffuse)$/.test(p.name) ? { ...p, value: p.value.map((v) => v * SKIN.GAIN) } : p)) });

// small: { at, scale } where the small copy of the land stands (areas/well), needed only when one is written
function openDress({ light, small = null }) {
  const large = (m) => m.map((v, k) => (v - small.at[k]) * small.scale);
  const sections = new Map(), dark = [], said = { kinds: new Map() }, own = openMade(), made = []; let head = null; const roads = new Map();
  // what a file's materials ask of the settings: a section is said once, however many files wear its material
  const hear = (look, worn) => { const text = look.ini(), parts = text.split(/\r\n(?=\[)/); head = head || parts.filter((p) => /^(;|\[INCLUDE\]|\[LIGHTING\])/.test(p)).join('\r\n'); let on = false; const names = [];
    for (const p of parts) { if (/^(;|\[INCLUDE\]|\[LIGHTING\])/.test(p)) continue; const of = /^(MATERIALS)\s*=\s*(\S+)/im.exec(p); if (!of) throw new Error(`worldlook: a section that names no material: ${p.slice(0, 60)}`); const own = [...worn].filter((n) => n === of[2] || n.startsWith(`${of[2]}${EDGE}`)); on = own.length > 0; if (!on) continue; sections.set(p.replace(of[0], `${of[1]} = ${own.join(', ')}`).trim(), true); for (const m of p.matchAll(/^RESOURCE_TEXTURE_\d+ = (\S+)/gm)) names.push(m[1]); } return names; };
  // a file's scene: only what is worn, the colours' picture under the file's own name, and the pictures only the settings name
  const finish = (file, look, dressed, sceneOf, swap = (m) => m, extra = [], walls = new Set(), painted = (t) => t) => { const meshes = WIND.settle(look, file, dressed);
    const own = `${file}_cells.dds`, called = (n) => (n === CELLS ? own : n), worn = new Set(meshes.map((m) => m.material)), made = look.materials(), mats = [...made, ...[...walls].map((k) => wall(made.find((m) => m.name === 'look_adobe'), LAID_BY_HAND[k][0])), ...made.filter((m) => m.name === 'look_cliff').map(bedrock), ...[...worn].filter((n) => n.includes(EDGE)).map((n) => ({ ...made.find((m) => m.name === n.slice(0, n.lastIndexOf(EDGE))), name: n }))].filter((m) => worn.has(m.name)).map(swap).map((m) => ({ ...m, samplers: m.samplers.map((s) => ({ ...s, texture: called(s.texture) })) })), pics = [...look.textures().map((t) => ({ ...painted(t), name: called(t.name) })), ...extra], also = hear(look, worn), scene = sceneOf(file, meshes, mats, pics);
    for (const n of new Set(also)) if (!scene.textures.some((t) => t.name === n)) { const t = pics.find((q) => q.name === n); if (!t) throw new Error(`worldlook: ${file} has no picture ${n}`); scene.textures.push(t); } return scene; };

  function open(file) {
    const look = openLook(), houses = openHouses(look), worn = openWorn({ look, file, ground: file === 'shapes' ? null : light.ground }), road = {}, edges = new Set();   // edges: which of the sands beside a road (worldroads.js EDGES)
    const walls = new Set();   // which of LAID_BY_HAND
    // a desert road wears one of the look's own two, on the picture that has every road's lines side by side
    const roadOf = (kind) => { if (!road[kind]) { const { LONG, WIDTH } = ROADS.SKIN, half = kind === 'drive' ? 7 : WIDTH / 2, name = look.road(kind === 'earth' ? 'earth' : 'kept', { half, out: half + 0.6 }); road[kind] = { name, along: LONG, across: ROADS.across(kind === 'drive' ? 'drive' : 'road'), was: 2 * (half + 0.6), picture: kind === 'drive' ? 'world_drive' : 'world_roads' }; } return road[kind]; };
    function wear(p, colourOf) {
      const key = p.materialKey; if (key === 'road') { const w = roadOf(p.what); note('road', { style: p.what === 'earth' ? 'earth' : 'tar', row: p.what }, p); return ROADS.byGround(p).map(({ edge, piece }) => { edges.add(`${w.picture}${EDGE}${edge}`); return { ...piece, materialKey: `${w.name}${EDGE}${edge}` }; }); }
      if (RIVER.IS.test(key)) { note(key, { style: 'the river, seen through by its depth, and its wet banks', row: 'look/riverbed.js' }, p); return [RIVER.wear(look, p)]; }
      if (MARKS.IS.test(key)) { note(p.is, { style: 'a mark on the ground, seen through', row: 'look/marks.js' }, p); return [MARKS.wear(look, p)]; }
      if (p.yard) { const { colour, mask } = p.yard.skin(), base = key.replace(/\W/g, '_'); note(p.what === 'earth' ? 'yard-earth' : 'yard-tar', { style: `${p.what}, one with its road`, row: 'worldyard.js' }, p); return [{ ...p, materialKey: look.yard(p.what, base, tex(`${base}.dds`, colour), tex(`${base}_mask.dds`, mask)) }]; }
      const is = (p.is || key).replace(/\+(both|clear)/g, ''), s0 = styleOf(is), s = WHICH.blocks && s0.style === 'marble' && file === 'ring' && !/^ring: (?!ring)/.test(p.what || '') ? { ...s0, style: 'marble_cut' } : s0, told = colourOf(key); if (CLEAR.test(is)) { note(is, { style: 'NOT WRITTEN', row: 'left out: a sheet the hub lays see-through' }, p); return []; }
      if (p.print) { note(is, { style: `its own picture: ${p.print.what}`, row: 'look/prints.js' }, p); return [{ ...p, materialKey: PRINTS.wear(look, p.print) }]; }
      if (p.lap) { note(is, { style: 'the track, its lines and kerbs', row: 'worldlap.js' }, p); const materialKey = look.lap(...lapOf()); return LAP.lapPieces(p).map((q) => ({ ...q, materialKey })); }
      if (p.made) { note(is, { style: 'its own pictures, in the paint of each copy', row: 'worldbaked.js' }, p); return [own.wear(p)]; }
      if (FILM.IS.test(is)) { const { board, light } = FILM.wear(look, p), q = inMetres(p); note(is, { style: 'a white board, a frame of the film by night', row: 'look/film.js' }, p); return [{ ...q, ...layIn(q, board.at, board.metres), materialKey: board.name }, light]; }
      if (p.homeL) { note(is, s, p); return is === 'town-homes' ? houses.wear(p) : houses.green(p); }
      if (p.leafCut !== undefined) { note(is, { style: 'leaves, cut', row: 'worldleaf.js' }, p); const uvs = new Float32Array(p.uvs.length); for (let i = 0; i < uvs.length; i += 2) uvs.set(LEAF.uvIn(p.leafCut, p.uvs[i], p.uvs[i + 1]), i); return [{ ...p, uvs, materialKey: WIND.wear(look, file, is, look.leaves(leavesOf()), p.wood) }]; }
      if (p.hue) { const { sprigs, solid } = GREEN.split(p); note(is, { style: 'sprigs cut, wood and leaf each in its own colour', row: 'worldgreen.js' }, p); return [...sprigs.map(({ piece }) => ({ ...piece, materialKey: WIND.wear(look, file, is, GREEN.wear(look), p.wood) })),
        ...solid.map(({ kind, colour, piece }) => { const w = look.wear({ wood: 'scan:timber', leaf: 'leaf', soil: 'scan:sand' }[kind], colour), q = w.metres ? inMetres(piece) : piece; return { ...q, ...layIn(q, w.at, w.metres), materialKey: kind === 'leaf' ? WIND.wear(look, file, is, w.name, p.wood) : w.name }; })]; }
      if (s.style === 'leaf' && SPRIG.IS.test(file)) { const { cards, solid } = SPRIG.split(p); if (cards) { note(is, { style: 'twigs, cut', row: 'worldsprig.js' }, cards); const got = [{ ...cards, materialKey: WIND.wear(look, file, is, SPRIG.wear(look), p.wood) }]; return solid ? [...got, ...wear(solid, colourOf)] : got; } }
      if (s.style === 'scan:cliff' && !LOOSE.test(is)) { note(is, s, p); const q = inMetres(p); return rocky(q, light).map(({ colour, piece }) => { const w = look.wear(s.style, colour); return { ...piece, ...layIn(piece, w.at, ROCK_SIZE), materialKey: ROCK }; }); }
      if (s.style === 'scan:sand' && isBare(told)) { note(is, s, p); return sandy(inMetres(p)).map(({ colour, piece }) => { const w = look.wear(s.style, colour); return { ...piece, ...layIn(piece, w.at, w.metres), materialKey: w.name }; }); }
      if (TINY.test(is)) { if (!small) throw new Error(`worldlook: ${is} is the land made small, and nobody said where it stands`); note(is, { style: 'the land\'s own colours, made small', row: 'worldlook.js TINY' }, p); const q = inMetres(p); return rocky(q, light, large).map(({ colour, piece, level }) => { const w = look.wear(level ? 'scan:sand' : 'scan:cliff', colour); return { ...piece, ...layIn(piece, w.at, level ? w.metres : ROCK_SIZE), materialKey: level ? w.name : ROCK }; }); }
      if (PANES.IS.test(is)) { note(is, { style: 'glass one sees through, a mirror at a slant', row: 'look/panes.js' }, p); return [PANES.wear(look, p)]; }
      if (p.lit && s.style === 'glass') { const [on, off] = WINDOWS.lit(p), out = []; if (on) { const w = WINDOWS.wear(look, on); note(is, { style: 'glass, lit by night', row: 'look/windows.js' }, on); out.push({ ...on, ...layIn(on, w.at, null), materialKey: w.name }); } if (off) out.push(...wear({ ...off, lit: null }, colourOf)); return out; }
      const scan = /^scan:(\w+)$/.exec(s.style), hall = file === 'hub' && HALL[is], years = scan && (is === 'hub-floor' && file === 'hub' ? WHICH.slabs && worn.floor(p, told) : WHICH.wear && worn.wear(hall ? { ...inMetres(p), soiled: hall } : inMetres(p), scan[1], told, { cast: !!hall })); if (years) { note(is, { ...s, row: `${s.row || ''} look/worn.js` }, p); return years; }
      const hand = LAID_BY_HAND[s.style], w = hand ? { ...look.wear('scan:adobe', told), name: hand[0].name, metres: hand[0].metres } : look.wear(s.style, told); if (hand) walls.add(s.style); if (s.style === 'leaf') w.name = WIND.wear(look, file, is, w.name, p.wood); note(is, s, p); const q = w.metres ? inMetres(p) : p;
      return [{ ...q, ...(w.at ? layIn(q, w.at, w.metres) : { uvs: Float32Array.from(q.uvs, (v) => v / (w.metres || 1)) }), materialKey: w.name }];
    }
    // the look's road material, on our picture: its scans' repeats are counted anew for that picture's width and length
    const swap = (m) => { const cut = m.name.lastIndexOf(EDGE), kind = cut > 0 && Object.keys(road).find((k) => road[k].name === m.name.slice(0, cut)); if (!kind) return m; const { along, across, was: wide, picture } = road[kind], was = { u: wide, v: 48 };
      return { ...m, props: m.props.map((q) => (/^mult[RGBA]$/.test(q.name) ? { ...q, value: [q.value[0] / was.u * across, q.value[1] / was.v * along] } : q)), samplers: m.samplers.map((q) => (q.name === 'txDiffuse' ? { ...q, texture: `${picture}${m.name.slice(cut)}.dds` } : q.name === 'txMask' ? { ...q, texture: `${picture}_mask.dds` } : q)) }; };
    return { wear, scene: (all, sceneOf) => { const meshes = all.map((m) => (isLight(m.material) || FILM.isLight(m.material) ? { ...m, transparent: true, castShadows: false } : m)); let extra = [...walls].flatMap((k) => LAID_BY_HAND[k][1]()); if (Object.keys(road).length) { const masks = new Set(); for (const k of edges) { const [picture, edge] = k.split(EDGE), mask = `${picture}_mask`; masks.add(mask); if (!roads.has(k)) { const r = ROADS.roadSkin(ROADS.EDGES[+edge], picture === 'world_drive' ? 'drive' : 'road'); roads.set(k, tex(`${k}.dds`, r.colour)); if (!roads.has(mask)) roads.set(mask, tex(`${mask}.dds`, r.mask)); } } extra = [...extra, ...[...edges, ...masks].map((k) => roads.get(k))]; } return finish(file, look, meshes, sceneOf, swap, extra, walls, worn.painted); } };
  }
  function note(is, { style, row }, p) { const k = said.kinds.get(is) || { style, row, triangles: 0, where: new Set() }; k.triangles += p.indices.length / 3; if (k.where.size < 4) k.where.add(p.what); said.kinds.set(is, k); }

  function landScene(name, meshes, sheet, { base, mask }, sceneOf) { const look = openLook(), of = look.land({ sheet, base, mask, span: LAND.SPAN, gain: SKIN.GAIN }); return finish(name, look, meshes.map((q) => { if (!of[q.skin]) throw new Error(`worldlook: the land has no skin "${q.skin}"`); return { ...(q.skin === 'floor' ? q : faced(q, LAND.drawn, LAND.WALL_NY)), material: of[q.skin] }; }), sceneOf); }

  function shade(meshes) { for (const m of meshes) { if (m.renderable === false) continue; const P = m.positions, n = P.length / 3, far = m.far === undefined ? Number(m.lodIn >= FAR_FROM) : m.far, open_ = new Float32Array(n); for (let i = 0; i < n; i++) { const p = [P[3 * i], P[3 * i + 1], P[3 * i + 2]]; open_[i] = far < 1 ? light.dark(p, false) * (1 - far) + (far > 0 ? light.dark(p, true) * far : 0) : light.dark(p, true); } dark.push({ name: m.name, positions: { 0: P[0], 1: P[1], 2: P[2], length: P.length }, open: open_ }); } }   // (of the points only the first is written: the rest is not kept)
  // the patch draws what is far in groups, each cut off at a distance of its own, which is not the one near and far change by: whole squares of the canyon were gone some 650 m off. Seen in the game with and without this line
  const KEPT = '[SHADER_REPLACEMENT_...]\r\nMESHES = LAND_?\r\nDISABLE_FAR_PLANE_CLIPPING = 1';
  const ini = (lamps = [], air = []) => { if (!head) throw new Error('worldlook: nothing was dressed'); const lit = openLook().ini({ lamps }).split(/\r\n(?=\[)/).filter((p) => /^\[LIGHT_SERIES/.test(p)); return [head.trim(), ...air.map((p) => p.trim()), ...sections.keys(), ...own.says(), KEPT, ...lit.map((p) => p.trim())].join('\r\n\r\n') + '\r\n'; };
  // a wreck in its full shape is dear and seen as such only from near: past the edge of the mesh it is in, and CLOSE more, a lighter copy stands
  const CLOSE = 60, WORTH = 2000, lighter = (m) => { const P = m.positions, lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; for (let i = 0; i < P.length; i += 3) for (const k of [0, 1]) { lo[k] = Math.min(lo[k], P[i + 2 * k]); hi[k] = Math.max(hi[k], P[i + 2 * k]); }
    const at = Math.round(CLOSE + Math.hypot(hi[0] - lo[0], hi[1] - lo[1]) / 2); if (m.lodIn > 0 || m.indices.length < 3 * WORTH || !(m.lodOut > 1.5 * at)) return [m]; const far = coarser(m, { cell: 0.2, crowd: 0.3 }); return far && far.indices.length < 0.7 * m.indices.length ? [{ ...m, lodOut: at }, { ...far, indices: Uint16Array.from(far.indices), name: `${m.name}_L`, lodIn: at }] : [m]; };
  // what wears pictures of its own goes out of its place's file into one for the whole world, each mesh with the distances it had there
  const apart = (meshes) => { const names = new Set(own.materials().map((m) => m.name)); return meshes.filter((m) => { if (!names.has(m.material)) return true; made.push(...lighter(m)); return false; }); }, madeScene = (name, sceneOf) => (made.length ? sceneOf(name, made, own.materials(), own.textures()) : null);
  // whether the soft dark of a point there is the same near and far
  const same = (x, z) => light.dark([x, 0, z], false) === light.dark([x, 0, z], true);
  return { open, landScene, apart, madeScene, shade, same, ini, vao: () => writeVao(dark), said };
}

module.exports = { openDress, paintSheet, inMetres, sizeOf, styleOf, rocky, MORE, FAR_FROM };
