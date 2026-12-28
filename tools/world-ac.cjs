// world-ac.cjs: the hub's world as files the game can hold: a first small piece of it, all the land, the places, and what they come to.
//
//   node tools/world-ac.cjs --out <folder> [--place base] [--dots 2048]     three .kn5: a land tile, the tile a butte stands on, a place; near, far and what is hit
//   node tools/world-ac.cjs --land --out <folder> [--tile x,z] [--join 640] [--reach 1]   all the land with no art: ground.kn5 (the shared picture, a flat start pad with its spots, what is hit) and
//                                                                                 land_<n>.kn5, a sheet each, near and far; the far versions of tiles within --join metres are one mesh (0: none
//                                                                                 joined). --tile: only the tile that place lies in. --reach: 1 as the hub, 0.5 has each coarser step in at half the distance
//   node tools/world-ac.cjs --places --out <folder> [--place base]                the nine places, or one, a file each
//   node tools/world-ac.cjs --world --out <folder> [--only roads,hub]              all of it: the land, the hub, the roads, every place, what grows, the water; ground.kn5 has all that is hit and the start on the drive.
//                                                                                 --only: the files whose names begin so; of the land only the sheets named whole (land_4), and what is hit (ground). What is left out, and what is grey for want of a colour, is said at the end
//   node tools/world-ac.cjs --paint <folder> [--dots 4096]                        the land's eight pictures as the look wants them, a program each, four at a time; a picture that is there is left
//                                                                                 --jobs n: written by n hands at once (tools/world-make.cjs, which does all of it in one command, and why a second time only what changed is written)
//   node tools/world-ac.cjs --world --look <that folder> --out <folder>           the world dressed: every thing in its own look, with the settings (extension/ext_config.ini) and the soft dark. What no row of the look's
//                                                                                 table takes is said at the end
//   node tools/world-ac.cjs --lighter <track folder> --out <folder>               the same track once more, not a mesh less: second names of its files, and settings that have the game load what is near and skip what the rock hides
//   node tools/world-ac.cjs --read <folder>[,<folder>]                                       what the files in it come to, and what is drawn of them from the hub, from each place and from the worst spot
//   node tools/world-ac.cjs --pits <folder>                                     the pits read back out of ground.kn5: whether a car can stand at each, and whether the track's page says as many
//   node tools/world-ac.cjs --small <folder>                                    the same world small, for the track builder to draw under its road (src/export/smallmap.js): SMALL is where the app looks for it. world-make.cjs does it after every
//                                                                                 writing; some nine minutes, start it with --max-old-space-size=11000
//   node tools/world-ac.cjs --whole                                               writes nothing: every tile and all nine places cut and joined, and counted
//
// Every number it prints about a file is read back out of that file, not remembered from writing it. It writes only into --out, and no file that is there already
// unless --again is said.
const fs = require('node:fs'), path = require('node:path'), v8 = require('node:v8'), { spawn } = require('node:child_process');
const { writeKn5, writeKn5To } = require('../src/export/kn5write.js'), { encodeDds } = require('../src/texture/dds.js'), { packDds } = require('../src/export/worldpictures.js'), POINTS = require('../src/export/worldpoints.js'), { readKn5 } = require('./kn5.cjs'), { checkMarkers } = require('../src/export/markers.js'), { modelsIni, surfacesIni } = require('../src/export/trackfiles.js'), { withDesert } = require('../src/export/desertground.js'), { withDirt } = require('../src/export/dirtroad.js');
const LAND = require('../src/export/worldland.js'), SKIN = require('../src/export/worldskin.js'), PLACE = require('../src/export/worldplace.js'), WHOLE = require('../src/export/worldwhole.js'), WRITE = require('../src/export/worldwrite.js'), SPRIG = require('../src/export/worldsprig.js'), DRESS = require('../src/export/worldlook.js'), HIDE = require('../src/export/worldhide.js'), { openLight } = require('../src/export/look/light.js'), PITS = require('../src/export/worldpits.js'), AIR = require('../src/export/air/style.js'), HAZE = require('../src/export/air/haze.js'), SCRIPT = require('../src/export/worldscript.js'), PARTS = require('../src/export/worldparts.js'), JOINS = require('../src/export/worldjoins.js'), { openLook } = require('../src/export/look/index.js');
const HOME = path.join(__dirname, '../app/home/world/outside'), I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], LIMIT = 32768, FAR_END = 20000, GREY = [0.35, 0.33, 0.31];
const PLAIN_AT = [1500, 1500], BUTTE = 1;   // where the plain tile is taken, m; which of land.js BUTTES

async function openLand(open = null) {
  const L = await import('../app/home/world/outside/land.js'), F = await import('../app/home/world/outside/landfile.js'), D = await import('../app/home/world/outside/landdraw.js'), { ROADS } = await import('../app/home/world/outside/network.js');
  const land = L.parseLand(await F.openLand(F.HALVES.map((f) => fs.readFileSync(path.join(HOME, f))))), mouths = open || D.mouthsOf();
  for (const t of land.tiles) t.keep = mouths.some((o) => o.touches(t)) ? 'all' : null;   // a mouth's edge is cut out of the land's own triangles
  Object.assign(land, { indexFor: L.indexFor, TILE_N: L.TILE_N, BUTTES: L.BUTTES }); LAND.underRoads(land, ROADS); return land;
}
const tileAt = (land, x, z) => land.tiles.find((t) => x >= t.x0 && x < t.x0 + t.size && z >= t.z0 && z < t.z0 + t.size);
const triangles = (list) => list.reduce((s, m) => s + m.indices.length / 3, 0);

// WHAT LIES ON THE GRAPHICS CARD IS KEPT SMALL: no point twice, and a wide picture in blocks where that takes no more than OFF of 255 from it. A normal map never (its three numbers go their own ways), nor one that is in blocks already; a picture the
// settings lay on afterwards (worldlook.js finish) comes in as it is. SMOOTH: the shaders with no normal map, which never ask for a tangent
const SMOOTH = new Set(['ksPerPixel', 'ksPerPixelAT', 'ksMultilayer']), WIDE = 1024, OFF = 1.5, packs = new Map();
function light(t) {
  if (/_n\.dds$/.test(t.name) || t.data.length < 128 || t.data.readUInt32LE(16) < WIDE || (t.data.readUInt32LE(80) & 4)) return t; const had = packs.get(t.name); if (had && had.of.equals(t.data)) return had.is;
  const { bytes } = packDds(t.data, { most: OFF }), is = bytes ? { ...t, data: Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length) } : t; packs.set(t.name, { of: t.data, is }); return is;
}
// a scene from meshes that name their material; what no mesh wears is left out
function sceneOf(name, meshes, materials, textures) {
  const worn = materials.filter((m) => meshes.some((q) => q.material === m.name)), wanted = new Set(worn.flatMap((m) => m.samplers.map((s) => s.texture)));
  const children = meshes.map((q) => { const k = worn.findIndex((m) => m.name === q.material); if (k < 0) throw new Error(`world-ac: ${q.name} wears ${q.material}, which is not made`); const { skin, sheet, join, ...m } = q; return POINTS.alike({ ...m, material: k }, { relief: !SMOOTH.has(worn[k].shader) }); });
  return { textures: textures.filter((t) => wanted.has(t.name)).map(light), materials: worn, root: { type: 'dummy', name, matrix: I, children } };
}

function landScene(land, S, tile, name, dots) {
  const m = LAND.tileMeshes(land, tile, S), all = [...m.steps.flat(), m.hit], materials = [], textures = [];
  for (const k of new Set(all.map((q) => q.sheet))) {
    const sheet = S.sheets[k].name, base = `${sheet}.dds`, mask = `${sheet}_mask.dds`, at = LAND.painter(land, land.tiles.filter((t) => t === tile), S, k, dots), pic = SKIN.bake({ width: dots, height: dots, at, dot: LAND.SPAN / dots, maskEvery: 2 });
    const { floor, wall, far, scans } = SKIN.materials({ name: sheet, baseTexture: base, maskTexture: mask, span: LAND.SPAN });
    materials.push(floor, wall, far); textures.push({ name: base, data: Buffer.from(encodeDds(pic.base)) }, { name: mask, data: Buffer.from(encodeDds(pic.mask)) }); for (const s of scans) if (!textures.some((t) => t.name === s.name)) textures.push(s);
  }
  return sceneOf(name, all.map((q) => ({ ...q, material: `${S.sheets[q.sheet].name}_${q.skin === 'hit' ? 'far' : q.skin}` })), materials, textures);
}

// the game draws a face from one side only: a sheet that is seen from both is laid twice, the second time turned round. (A desert plant's cards are lit as the round bush they make up, so from behind too)
function bothSides(p) {
  if (!p.both) return p; const n = p.positions.length / 3, twice = (a, f = (v) => v) => { const o = new Float32Array(a.length * 2); o.set(a); for (let i = 0; i < a.length; i++) o[a.length + i] = f(a[i]); return o; }, t = p.indices.length, indices = new Uint32Array(t * 2); indices.set(p.indices);
  for (let i = 0; i < t; i += 3) { indices[t + i] = p.indices[i] + n; indices[t + i + 1] = p.indices[i + 2] + n; indices[t + i + 2] = p.indices[i + 1] + n; }
  return { ...p, both: false, positions: twice(p.positions), normals: twice(p.normals, p.is === 'plant' || p.hue ? undefined : (v) => -v), uvs: twice(p.uvs), indices, ...(p.homeL ? { homeL: twice(p.homeL), homeT: twice(p.homeT) } : {}), ...(p.hue ? { hue: twice(p.hue) } : {}) };
}
// all of a place's plain colours in one small picture, so one material and as few meshes as its points allow. A material whose colour could not be read is grey here, and is named
function placeMeshes(p) {
  const known = Object.fromEntries(Object.entries(p.materials).map(([k, v]) => [k.replace('+clear', ''), Array.isArray(v.colour) ? v : { colour: GREY, from: 'not known' }])), palette = PLACE.paletteOf(known);
  const join = (list) => PLACE.meshesOf(list.map((q) => bothSides({ ...q, clear: false, materialKey: q.materialKey.replace('+clear', '') })), { limit: LIMIT, palette });
  return { near: join(p.near), far: join(p.far), palette, unknown: Object.keys(p.materials).filter((k) => !Array.isArray(p.materials[k].colour)) };
}
function placeScene(p) {
  const { near, far, palette, unknown } = placeMeshes(p), tex = `${p.name}_colours.dds`, rgba = new Uint8Array(palette.size ** 2 * 4); for (let i = 0; i < palette.size ** 2; i++) rgba.set([palette.pixels[3 * i], palette.pixels[3 * i + 1], palette.pixels[3 * i + 2], 0], 4 * i);
  const { far: like } = SKIN.materials({ name: p.name, baseTexture: tex, maskTexture: tex, span: LAND.SPAN }), swap = Math.round(p.swap), M = `${p.name}_colours`, flags = { type: 'mesh', material: M, castShadows: false, visible: true, transparent: false, renderable: true };
  const geo = (m) => ({ positions: m.positions, normals: m.normals, uvs: m.uvs, indices: m.indices }), meshes = [...near.map((m, i) => ({ ...flags, ...geo(m), name: `${p.name}_near_${i}`, castShadows: true, lodIn: 0, lodOut: swap })), ...far.map((m, i) => ({ ...flags, ...geo(m), name: `${p.name}_far_${i}`, lodIn: swap, lodOut: FAR_END })),
    ...far.map((m, i) => ({ ...flags, ...geo(m), name: `1WALL_${p.name}_${i}`, visible: false, renderable: false }))];   // what is hit is the far shape: plain, and never drawn
  return { scene: sceneOf(p.name, meshes, [{ ...like, name: M }], [{ name: tex, data: Buffer.from(encodeDds({ width: palette.size, height: palette.size, rgba })) }]), unknown };
}

// ---- all the land, with no art: one plain picture and one plain material a skin ----
const PLAIN = 'world_plain.dds', SPOT = { wide: 40, long: 120, y: 0.02 };   // m: the pad, and how high over the hub's floor it lies
// every file carries the picture its materials name: scene.js takes no other. It is 4 x 4 dots
const plainArt = () => { const rgba = new Uint8Array(64); for (let i = 0; i < 16; i++) rgba.set([176, 128, 92, 0], 4 * i); return [{ name: PLAIN, data: Buffer.from(encodeDds({ width: 4, height: 4, rgba })) }]; };
const plainSkins = () => ['floor', 'wall', 'far', 'hit', 'pad'].map((name) => ({ ...SKIN.materials({ name, baseTexture: PLAIN, maskTexture: PLAIN, span: LAND.SPAN }).far, name: `plain_${name}` }));
const plainScene = (name, meshes) => sceneOf(name, meshes.map((q) => ({ ...q, material: `plain_${q.skin}` })), plainSkins(), plainArt());

// the pad by the hub, its long side along z, and the spots the game asks a track for: grid, pits, hotlap, the timing gate. A car faces +z
function pad() {
  const { wide, long, y } = SPOT, w = wide / 2, l = long / 2, at = (name, x, z) => ({ type: 'dummy', name, matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y + 1.5, z, 1], children: [] });
  const mesh = { type: 'mesh', name: '1ROAD_PAD', skin: 'pad', positions: new Float32Array([-w, y, -l, w, y, -l, w, y, l, -w, y, l]), normals: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), indices: new Uint16Array([0, 2, 1, 0, 3, 2]), castShadows: false, visible: true, transparent: false, renderable: true };
  return { mesh, spots: [at('AC_START_0', 3, 0), at('AC_START_1', -3, -8), at('AC_PIT_0', 14, -30), at('AC_PIT_1', 14, -20), at('AC_HOTLAP_START_0', 0, -50), at('AC_TIME_0_L', 10, 12), at('AC_TIME_0_R', -10, 12)] };
}

function writeOnce(out, name, again, scene) { const file = path.join(out, name); if (fs.existsSync(file) && !again) throw new Error(`world-ac: ${file} is already there; --again writes over it`); writeKn5To(scene, `${file}.part`); fs.renameSync(`${file}.part`, file); return tell(file); }   // (a file has its name once it is whole)
// all that is drawn of the land, its far versions joined, each copy told when the next one is there
function drawnLand(list, cell) {
  const joined = new Map(); if (cell > 0) { for (const { mesh: q, from } of LAND.joinFar(list)) for (const m of from) joined.set(m, q); }
  const stepsOf = (m) => m.steps.map((l) => [...new Set(l.map((q) => joined.get(q) || q))]);
  for (const { m } of list) { const steps = stepsOf(m); for (let i = 0; i + 1 < steps.length; i++) LAND.sealed(steps[i], steps[i + 1]); }
  return [...new Set(list.flatMap(({ m }) => stepsOf(m).flat()))];
}
// what is hit, with the spots on it. (A pit's floor is asked straight down, at five points of its car, by pitFaults: the markers' check loses it over the ridge between two triangles of the land)
function groundScene(hits, spots, pits, whole) { const ground = plainScene('ground', hits); ground.root.children.push(...spots); const c = checkMarkers(ground, { expectedPits: pits }), wrong = [...c.checks.flatMap((q) => q.problems).filter((t) => !whole || !/^AC_PIT_\d+ is off the road/.test(t)), ...(whole ? PITS.pitFaults(spots, ground.root.children.filter((m) => m.type === 'mesh')) : [])]; if (wrong.length) throw new Error(`world-ac: the start spots: ${wrong.join('; ')}`); return ground; }
function writeLand(land, S, { out, cell, only, again, reach = 1 }) {
  const list = (only ? [only] : land.tiles).map((t) => ({ t, m: LAND.tileMeshes(land, t, S, { reach }) })), { mesh, spots } = pad(), all = drawnLand(list, cell); fs.mkdirSync(out, { recursive: true });
  writeOnce(out, 'ground.kn5', again, groundScene([mesh, ...list.map(({ m }) => m.hit)], spots, 2, false)); const names = ['ground.kn5'];
  for (const k of [...new Set(all.map((q) => q.sheet))].sort((a, b) => a - b)) { const name = `land_${k}.kn5`; writeOnce(out, name, again, plainScene(`land_${k}`, all.filter((q) => q.sheet === k))); names.push(name); }
  fs.writeFileSync(path.join(out, 'models.ini'), modelsIni(names)); return names;
}

// ---- the whole world ----
// what was painted by --paint
// how it was painted is kept beside it: with other materials the land would be another colour
const HOW = 'how.json', HOW_NOW = JSON.stringify({ gain: SKIN.GAIN, relief: true, cliffs: 'apart', sand: 'loose', grounds: require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(HOME, 'grounds.bin'))).digest('hex').slice(0, 12), thrownBack: 'warm', beds: 'whole' });   // (grounds: the desert floor's map it was painted by)
function paintedAsNow(folder) { const f = path.join(folder, HOW), had = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : 'nothing'; if (had !== HOW_NOW) throw new Error(`world-ac: ${folder} was painted another way (${had}, not ${HOW_NOW}); paint into a new folder`); }
const painted = (folder, sheet) => { const of = (n) => { const f = path.join(folder, n); if (!fs.existsSync(f)) throw new Error(`world-ac: no ${f}; --paint makes it`); return { name: n, data: fs.readFileSync(f) }; }; return { base: of(`${sheet.name}.dds`), mask: of(`${sheet.name}_mask.dds`) }; };
async function paint(folder, dots, one, jobs = 4) {
  fs.mkdirSync(folder, { recursive: true }); if (!fs.readdirSync(folder).length) fs.writeFileSync(path.join(folder, HOW), HOW_NOW); paintedAsNow(folder); const there = (k) => ['', '_mask'].every((m) => fs.existsSync(path.join(folder, `land_${k}${m}.dds`)));
  if (one !== null) { const land = await openLand(), S = LAND.sheetsOf(land), p = DRESS.paintSheet(land, S, one, dots, await openLight(land)); for (const t of [p.mask, p.base]) { fs.writeFileSync(path.join(folder, t.name + '.part'), t.data); fs.renameSync(path.join(folder, t.name + '.part'), path.join(folder, t.name)); } return; }
  const wait = Array.from({ length: 8 }, (_, k) => k).filter((k) => !there(k)), run = (k) => new Promise((yes, no) => spawn(process.execPath, ['--max-old-space-size=6000', __filename, '--paint', folder, '--dots', String(dots), '--sheet', String(k)], { stdio: 'inherit', windowsHide: true }).on('error', no).on('exit', (code) => (code ? no(new Error(`world-ac: sheet ${k} was not painted`)) : yes())));
  await Promise.all(Array.from({ length: jobs }, async () => { while (wait.length) { const k = wait.shift(); await run(k); console.log(`sheet ${k} is painted`); } }));
}
// where something is drawn under the land's face, there is a room, a tunnel or a cutting: no box may stand there
const HOLLOW = 20, NEAR = 3;   // m a square; squares round it that are kept clear as well
function hollows(land) { const at = new Set(), key = (x, z) => `${Math.floor(x / HOLLOW)},${Math.floor(z / HOLLOW)}`; return { see(meshes) { for (const { positions: P } of meshes) for (let i = 0; i < P.length; i += 3) { const k = key(P[i], P[i + 2]); if (!at.has(k) && land.at(P[i], P[i + 2]) - P[i + 1] > 3) at.add(k); } }, solid: (x, z) => { const i = Math.floor(x / HOLLOW), j = Math.floor(z / HOLLOW); for (let a = -NEAR; a <= NEAR; a++) for (let b = -NEAR; b <= NEAR; b++) if (at.has(`${i + a},${j + b}`)) return false; return true; }, get count() { return at.size; } }; }

// ONE HAND THAT WRITES THE WORLD: it stands the world up once and writes the parts it is given, each as if it were alone, so what it writes does not depend on what it or another hand wrote before (src/export/worldparts.js).
// Tools/world-make.cjs gives the parts out, to one hand or to several side by side.
//   hand.tasks          the parts there are, in the order of their files. A part is a file, or the few that belong together (roadside, wild)
//   hand.write(task)    -> what it notes of it, kept in `parts` as <task>.json, with the soft dark (<task>.vao) and what was made with pictures of its own (<task>.made) beside it
//   hand.sum(task, note) -> the sum of what the part reads now: the same as note.sum, and its files need not be written again
//   hand.join(notes)    what the files say together: the file of what was made with pictures of its own, models.ini, the settings, the soft dark, the script of the places
const MADE_FILE = 'made', ofLand = (task) => (/^land_(\d+)$/.exec(task) || [])[1];
// once: what stands many times goes into one file of shapes, with a list of where each stands (src/export/worldshapes.js); name: of the track, where the folder is called otherwise
async function openHand({ out, parts, look = null, cell = 640, only = null, once = false, but = [], name: track = path.basename(path.resolve(out)), say = () => {} }) {
  if (once && !(look && WRITE.openShapes)) throw new Error(`world-ac: --once wants ${look ? 'src/export/worldshapes.js' : '--look'}`);
  PARTS.openFiles(); if (look) paintedAsNow(look); const w = await PARTS.quietly(() => WHOLE.openWhole({ say })), watch = PARTS.openWatch(w), failed = Object.entries(w.failed).map(([name, why]) => `NOT BUILT: ${name}: ${why}`); fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(parts, { recursive: true });
  const land = await openLand(w.mouths), S = LAND.sheetsOf(land), light = look ? await openLight(land) : null, small = look ? WHOLE.smallOf(w.W) : null, open = WHOLE.openIn(w.mouths, w.W.PLAN), drawn = (scene) => scene.root.children.filter((m) => m.type === 'mesh' && m.renderable !== false); if (look) say('the hour\'s light is worked out');
  const every = ['ground', ...S.sheets.map((_, k) => `land_${k}`), 'roads', 'roadside', 'hub', 'ring', ...w.places.map((p) => `place_${p.name}`), ...(look ? ['marks'] : []), 'wild', 'rock_and_water', 'other'], isLand = (t) => t === 'ground' || ofLand(t) !== undefined, tasks = only ? every.filter((t) => only.some((o) => (isLand(t) ? t === o : t.startsWith(o)))) : every;
  // (the cliffs of all the land are worked out before its first square is cut, 1.8 GB of them: they belong to a land opened for it, and are let go before the squares are joined)
  let shape = null; const squares = async () => { const own = await openLand(w.mouths), its = LAND.sheetsOf(own); return own.tiles.map((t) => ({ steps: LAND.tileMeshes(own, t, its, { open }).steps })); };
  const landShape = async () => { if (!shape) { const m = await squares(); shape = drawnLand(land.tiles.map((t, i) => ({ t, m: m[i] })), cell); } return shape; };

  async function ground(note) {
    const g = await WRITE.groundOf(w), low = WRITE.tarPoints(w); for (const v of g.under) low.push(v);
    for (const q of g.heavy) say(`${q.name} is hit where a car can come to it: ${q.kept} of ${q.triangles} triangles, ${q.floors} of them floor; its far version's floor lies elsewhere on ${q.parted.squares} m2, by ${q.parted.most.toFixed(2)} m at most${q.parted.at ? ` at ${q.parted.at.map((v) => v.toFixed(1))}` : ''}${q.lost.squares ? `; A CAR WOULD FALL on ${q.lost.squares} m2 it stood on before, ${q.lost.most.toFixed(2)} m at most at ${q.lost.at.map((v) => v.toFixed(1))}` : ''}`);
    const lower = LAND.lowered(land, low), scene = groundScene([...g.hits, ...land.tiles.map((t) => LAND.tileMeshes(land, t, S, { open, lower: lower.get(t), hitOnly: true }).hit)], g.spots, g.pits, true); put(note, 'ground', scene);
    fs.writeFileSync(path.join(out, 'start.json'), JSON.stringify(g.at)); fs.mkdirSync(path.join(out, 'data'), { recursive: true }); fs.writeFileSync(path.join(out, 'data/surfaces.ini'), withDirt(withDesert(PITS.surfaces()))); fs.mkdirSync(path.join(out, 'ui'), { recursive: true }); fs.writeFileSync(path.join(out, 'ui/ui_track.json'), JSON.stringify(PITS.pageOf(g.spots), null, 2) + '\n');
  }
  function put(note, file, scene) { writeOnce(out, `${file}.kn5`, true, scene); const { size, mtimeMs } = fs.statSync(path.join(out, `${file}.kn5`)); note.files.push({ name: `${file}.kn5`, bytes: size, at: mtimeMs }); }

  async function write(task) {
    const t0 = Date.now(), note = { task, files: [], left: [], grey: [], kinds: [], ini: null, cells: [] }, beside = (what) => path.join(parts, `${task}.${what}`), dress = look && task !== 'ground' ? DRESS.openDress({ light, small }) : null, sheet = ofLand(task); let shaded = 0, made = null, stood = null; watch.start(); if (sheet === undefined) shape = null;   // (the land's shape is held only while its sheets are written one after the other)
    if (sheet === undefined && !w.joined) w.joined = JOINS.joined(w.roads);   // (the marks lie on the roads as they are once joined, and do not ask for that themselves: worldwrite.js `under`)
    const shade = (scene) => { if (dress) { const l = drawn(scene); shaded += l.length; dress.shade(l); } };
    if (task === 'ground') await ground(note);
    else if (sheet !== undefined) { const of = (await landShape()).filter((q) => q.sheet === +sheet); if (of.length) { const scene = dress ? dress.landScene(task, of, S.sheets[sheet].name, painted(look, S.sheets[sheet]), sceneOf) : plainScene(task, of); shade(scene); put(note, task, scene); } }
    else {
      const cells = PARTS.openCells(), left = [], grey = new Map(), rivals = every.filter((t) => t !== task && t.startsWith(task)), shapes = once ? await WRITE.openShapes(w, { but }) : null, exactly = { some: (asks) => asks(task) && !rivals.some((t) => asks(t)) };   // (roads begins as roadside does, and is another part)
      const hold = (name, meshes, ...more) => { if (name !== MADE_FILE) return sceneOf(name, meshes, ...more); made = meshes; return null; }, noting = dress && { ...dress, open: (file) => { const own = dress.open(file); return { ...own, wear: (p, colour) => { const worn = own.wear(p, colour); if (p.made) cells.note(p, worn[0]); return worn; } }; } };
      for await (const f of WRITE.sceneSteps(w, { sceneOf: hold, bothSides, leftOut: left, unknown: grey, only: exactly, dress: noting, shapes: shapes && Object.create(shapes, { size: { value: 0 } }) })) if (f && f.file !== MADE_FILE) { shade(f.scene); put(note, f.file, f.scene); }
      if (shapes && shapes.size) stood = shapes.kept(); note.left = left; note.grey = [...grey]; note.cells = cells.list; }
    Object.assign(note, watch.stop()); for (const what of ['vao', 'made', 'shapes']) fs.rmSync(beside(what), { force: true }); if (stood) fs.writeFileSync(beside('shapes'), v8.serialize(stood));   // (the file of shapes is made of all parts' together)

    if (made) { const own = (a) => (ArrayBuffer.isView(a) ? a.slice() : a); fs.writeFileSync(beside('made'), v8.serialize(made.map((m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, own(v)]))))); }
    if (shaded) fs.writeFileSync(beside('vao'), dress.vao()); if (dress && note.files.length) note.ini = dress.ini(); if (dress) note.kinds = [...dress.said.kinds].map(([is, k]) => [is, { ...k, where: [...k.where] }]);
    note.made = !!made; note.secs = (Date.now() - t0) / 1000; fs.writeFileSync(beside('json.part'), JSON.stringify(note)); fs.renameSync(beside('json.part'), beside('json')); return note;
  }
  // what a part depends on besides the code, the pictures and what lies under all of them (worldUnder). What is asked again is the drawn things it read, as they show themselves from the same spots; the ground and the marks read every place there is
  const placed = (task) => { const p = w.places.find((q) => `place_${q.name}` === task); return p ? [p.place, p.middle, p.swap, p.sides] : []; };
  const sum = async (task, note) => { const s = await watch.again(note.calls); return s === null ? null : PARTS.digest(s, placed(task)); }, sumOf = (task, note) => PARTS.digest(note.sum, placed(task));
  const under = () => PARTS.digest(w.roads, w.yards.map((y) => [y.name, y.earth, y.length]), w.sides.bags, w.sides.halos, w.sides.casts, w.cars, w.mouths.map((m) => [m.place, m.flaps || null]), cell);

  async function join(notes) {
    const read = (n, what) => fs.readFileSync(path.join(parts, `${n.task}.${what}`)), has = (n, what) => fs.existsSync(path.join(parts, `${n.task}.${what}`)), names = notes.flatMap((n) => n.files.map((f) => f.name)), zips = notes.filter((n) => has(n, 'vao')).map((n) => read(n, 'vao')), dressed = notes.filter((n) => n.ini).map((n) => PARTS.partIni(n.ini)), more = []; let says = [];
    // one dress for both that wear pictures of their own, what stands once and what stands many times: their paints lie in one picture of one name. The shapes come first, or that picture would lack theirs
    const own = notes.filter((n) => n.made).map((n) => ({ cells: n.cells, meshes: v8.deserialize(read(n, 'made')) })), stood = notes.filter((n) => has(n, 'shapes')), dress = own.length || stood.length ? DRESS.openDress({ light, small }) : null; let meshes = [], asked = [];
    if (own.length) { const o = dress.open(MADE_FILE); meshes = PARTS.madeOf(own, { wear: (p) => { const q = o.wear({ ...p, positions: new Float32Array(3), normals: new Float32Array(3), indices: new Uint32Array(0), materialKey: 'made' }, () => GREY)[0]; if (!asked.includes(q.materialKey)) asked.push(q.materialKey); return q; } }); }
    if (stood.length) { const store = await WRITE.openShapes(w, { but }); const scene = await joinShapes(store, stood.map((n) => () => v8.deserialize(read(n, 'shapes'))), { stepped: WRITE.stepped, grey: WRITE.GREY, dress, sceneOf, bothSides }); more.push(...layShapes(out, scene, store.lists(), say)); }
    if (own.length) { let scene = null; dress.apart(asked.map((material) => ({ name: 'asked', material, lodIn: 1, positions: new Float32Array(9), indices: new Uint16Array(3) }))); dress.madeScene(MADE_FILE, (name, _, materials, textures) => { scene = sceneOf(name, meshes, materials, textures); return null; }); const shade = DRESS.openDress({ light, small }); shade.shade(drawn(scene)); zips.push(shade.vao()); const note = { files: [] }; put(note, MADE_FILE, scene); names.push(note.files[0].name); say(MADE_FILE); }
    if (stood.length) { const q = PARTS.partIni(dress.ini()); dressed.push(q); says = q.says; } else if (own.length) { const all = PARTS.openMade(); PARTS.madeOf(own.map(({ cells }) => ({ cells, meshes: [] })), all); says = all.says(); }
    fs.writeFileSync(path.join(out, 'models.ini'), modelsIni(names)); if (names.includes('ground.kn5')) { require('../src/export/worldrace.js').layNote(out); say('the note that these roads are for driving, and opponents race on tracks made for it'); }
    if (dressed.length) { const name = track, put = (f, d) => fs.writeFileSync(path.join(out, f), d), lamps = w.sides.halos.map((h) => ({ at: [h.x, h.y - 0.05, h.z] })), lit = openLook().ini({ lamps }).split(/\r\n(?=\[)/).filter((p) => /^\[LIGHT_SERIES/.test(p)).map((p) => p.trim()).join('\r\n\r\n'); fs.mkdirSync(path.join(out, 'extension'), { recursive: true });
      const said = await AIR.gather(), haze = HAZE.hazeOf(said); put('extension/ext_config.ini', PARTS.iniOf(dressed, { air: [HAZE.placeIni(said), haze.ini], lit, says })); for (const q of haze.files) put(`extension/${q.name}`, q.data); const v = PARTS.vaoOf(zips); for (const f of [`${name}.vao-patch`, 'models.vao-patch']) put(f, v); say('the settings and the soft dark'); if (fs.existsSync(path.join(out, 'data/surfaces.ini'))) say(`the places' script: ${(await SCRIPT.layInto(out, { cars: w.cars })).join(', ')}`); }
    return { names, more };
  }
  return { tasks, places: w.places.map((p) => p.name), failed, write, sum, sumOf, join, under, files: watch.files, close: () => w.close(), w };
}
// the shapes of all parts as one scene; each part is read when its turn comes. The bushes' picture is asked for here too: the part that draws it may have been written by an earlier run
async function joinShapes(store, parts, how) { await SPRIG.ready(); for (const part of parts) store.add(part()); return store.scene('shapes', how); }
// what stands many times: the shapes, where each stands, and what each is. The game is told of it by whoever stands them: models.ini does not name it
function layShapes(out, scene, { index, rows }, say) { writeOnce(out, 'shapes.kn5', true, scene); fs.writeFileSync(path.join(out, index.rows), Buffer.from(rows.buffer, rows.byteOffset, rows.byteLength)); fs.writeFileSync(path.join(out, 'shapes.json'), JSON.stringify(index, null, 1)); const all = index.shapes, sum = (f) => all.reduce((s, q) => s + f(q), 0); say(`${all.length} shapes stand ${sum((q) => q.copies)} times: ${sum((q) => q.mb.now).toFixed(0)} MB written out, ${sum((q) => q.mb.once).toFixed(0)} once`); return ['shapes.kn5', index.rows, 'shapes.json']; }
// what was left out, what is grey and what everything wears, of all parts together
function toldOf(notes) {
  const kinds = new Map(), left = new Map(), grey = new Map(), out = []; for (const n of notes) { for (const [is, k] of n.kinds) { const had = kinds.get(is); if (!had) kinds.set(is, { ...k, where: [...k.where] }); else { had.triangles += k.triangles; for (const v of k.where) if (had.where.length < 4 && !had.where.includes(v)) had.where.push(v); } } for (const q of n.left) { const k = `${q.what}|${q.why}`, had = left.get(k); if (!had) left.set(k, { ...q }); else had.triangles = Math.max(had.triangles, q.triangles); } for (const [k, from] of n.grey) grey.set(k, from); }
  const known = (k) => k.row && !/^left/.test(k.row); if (kinds.size) { out.push('WORN, by what a thing is made of:'); for (const [is, k] of [...kinds].sort((a, b) => b[1].triangles - a[1].triangles)) out.push(`   ${known(k) ? ' ' : '*'} ${is}: ${k.style}, ${Math.round(k.triangles)} triangles${known(k) ? '' : `; ${k.row || 'no row takes it'}: ${k.where.join('; ')}`}`); }
  out.push(`LEFT OUT, ${left.size}:`, ...[...left.values()].map((q) => `   ${q.what}: ${q.why}${q.triangles ? `, ${q.triangles} triangles` : ''}`), `GREY, ${grey.size}:`, ...[...grey].map(([k, from]) => `   ${k}: ${from}`)); return out;
}

// ---- the builder's small map ----
const SMALL = path.join(__dirname, '../app/preview/world');
async function small(folder, say = console.log) {
  const w = await WHOLE.openWhole({ say }), failed = Object.entries(w.failed); if (failed.length) throw new Error(`world-ac: not built, so the small map would lack it: ${failed.map(([n, why]) => `${n} (${why})`).join(', ')}`);
  try { const land = await openLand(w.mouths); return await require('../src/export/smallmap.js').write(w, { land, S: LAND.sheetsOf(land), open: WHOLE.openIn(w.mouths, w.W.PLAN), folder, say }); } finally { w.close(); }
}

// ---- the lighter twin ----
const STREAM = (files) => `[KN5_STREAMING_...]\r\nFILES = ${files.join(', ')}\r\nMESHES = ?\r\nLAYOUT_SPECIFIC = 0\r\nINCLUDE_PHYSICS_MESHES = 0\r\n`;
// the boxes worth having for what lies written: every mesh by its own two corners, seen from a driver's height at a point in every EYES metres of each paved and dirt road
const EYES = 700, ROADS_IN = 'roads.kn5';
async function boxesFor(from) {
  const land = await openLand(), under = hollows(land), things = [], eyes = [], kept = new Set(), files = modelsOf(from).filter((f) => f !== 'ground.kn5'); if (!files.includes(ROADS_IN)) throw new Error(`world-ac: no ${ROADS_IN} in ${from}: from where is it seen?`);
  for (const f of files) { const back = readBack(path.join(from, f)).meshes, shapes = readKn5(path.join(from, f)).meshes; back.forEach((m, i) => { if (!m.drawn) return; const P = shapes[i].pos, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let k = 0; k < P.length; k++) { const c = k % 3; if (P[k] < lo[c]) lo[c] = P[k]; if (P[k] > hi[c]) hi[c] = P[k]; }
      things.push({ lo, hi, from: m.lodIn, to: m.lodOut, triangles: m.triangles }); if (!/^land_\d+\.kn5$/.test(f)) under.see([{ positions: P }]); if (f === ROADS_IN && m.lodIn === 0) { const key = `${Math.floor(P[0] / EYES)},${Math.floor(P[2] / EYES)}`; if (!kept.has(key)) { kept.add(key); eyes.push([P[0], P[1] + 1.2, P[2]]); } } }); }
  const all = HIDE.blockersIn({ at: land.at, reach: 7600, solid: under.solid }), r = HIDE.chosen(all, { eyes, things }); console.log(`${r.boxes.length} boxes of ${all.length} that fit, clear of ${under.count} squares with something under them; from ${eyes.length} points of the roads, looking all round, they spare ${(100 * r.spared / r.seen).toFixed(1)}% of the meshes that are there (${Math.round(r.spared / eyes.length)} of ${Math.round(r.seen / eyes.length)})`); return HIDE.settled(r.boxes, land.at, cornersOf(land));
}
function* cornersOf(land) { const n = (land.TILE_N + 1) ** 2; for (const t of land.tiles) { const P = land.meshOf(t).position; for (let i = 0; i < n; i++) yield [P[3 * i] + t.x0, P[3 * i + 1], P[3 * i + 2] + t.z0]; } }
const modelsOf = (dir) => [...fs.readFileSync(path.join(dir, 'models.ini'), 'utf8').matchAll(/^FILE=(.+?)\s*$/gm)].map((m) => m[1]);
function lighter(from, out, boxes) {
  const own = path.basename(path.resolve(from)), name = path.basename(path.resolve(out)); if (fs.existsSync(out)) throw new Error(`world-ac: ${out} is there already`); const models = modelsOf(from);
  const walk = (d) => fs.readdirSync(path.join(from, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])); if (!models.length) throw new Error(`world-ac: ${from} lists no models`);
  for (const f of walk('')) { const to = path.join(out, f === `${own}.vao-patch` ? `${name}.vao-patch` : f); fs.mkdirSync(path.dirname(to), { recursive: true }); if (/\.ini$/.test(f)) fs.copyFileSync(path.join(from, f), to); else fs.linkSync(path.join(from, f), to); }
  const LAY = require('../src/export/fxlay.js'), spares = LAY.sparesOf(from); if (fs.existsSync(spares)) for (const n of fs.readdirSync(spares)) { fs.mkdirSync(LAY.sparesOf(out), { recursive: true }); fs.linkSync(path.join(spares, n), path.join(LAY.sparesOf(out), n)); }   // the twin has spares of its own, or the first one's would be taken for it
  // what is hit is loaded whole either way, so its file is not among those that are streamed
  const ini = path.join(out, 'extension/ext_config.ini'); fs.writeFileSync(ini, [fs.readFileSync(ini, 'utf8').trimEnd(), STREAM(models.filter((f) => f !== 'ground.kn5')), HIDE.blockersIni(boxes)].join('\r\n\r\n')); console.log(`${out}: ${models.length} models, the same files; ${models.length - 1} of them streamed, ${boxes.length} boxes`);
}

// what is drawn from a spot, of all that the files hold: a mesh is there between its two distances, measured to the middle the file gives it, and in view as soon as any of its
// ball is in a quarter turn. Of 24 such views the one with the most triangles; `round`: all round
const drawnAt = (m, d) => m.drawn && d >= m.lodIn && (m.lodOut === 0 || d < m.lodOut);
function viewFrom(meshes, [x, y, z]) {
  const there = []; for (const m of meshes) { const dx = m.ball[0] - x, dz = m.ball[2] - z, d = Math.hypot(dx, m.ball[1] - y, dz); if (drawnAt(m, d)) there.push({ m, a: Math.atan2(dz, dx), half: d > m.ball[3] ? Math.asin(m.ball[3] / d) : Math.PI }); }
  const sum = (l) => l.reduce((s, { m }) => { s.meshes++; s.triangles += m.triangles; s.points += m.points; if (m.land) s.land += m.triangles; if (m.land) s.landMeshes++; return s; }, { meshes: 0, triangles: 0, points: 0, land: 0, landMeshes: 0 });
  let worst = null, most = 0; for (let k = 0; k < 24; k++) { const at = k * Math.PI / 12, s = sum(there.filter(({ a, half }) => Math.abs(Math.atan2(Math.sin(a - at), Math.cos(a - at))) <= Math.PI / 4 + half)); most = Math.max(most, s.meshes); if (!worst || s.triangles > worst.triangles) worst = s; }
  return { ...worst, most, round: sum(there) };
}
async function readAll(folders, land) {
  const files = folders.split(',').flatMap((d) => { const l = fs.readdirSync(d).filter((f) => f.endsWith('.kn5')).sort(); if (!l.length) throw new Error(`world-ac: no .kn5 in ${d}`); return l.map((f) => path.join(d, f)); }), meshes = []; let bytes = 0;
  for (const f of files) { const r = tell(f); bytes += r.bytes; for (const m of r.meshes) meshes.push({ ...m, land: /^LAND_/.test(m.name) }); }
  const M = (v) => (v / 1e6).toFixed(2), of = (l) => `${l.length} meshes, ${M(l.reduce((s, m) => s + m.triangles, 0))} M triangles, ${M(l.reduce((s, m) => s + m.points, 0))} M points`, drawn = meshes.filter((m) => m.drawn), names = new Set(meshes.map((m) => m.name));
  console.log(`ALL: ${files.length} files, ${(bytes / 1e6).toFixed(1)} MB on the disk; drawn ${of(drawn)}; hit ${of(meshes.filter((m) => !m.drawn))}; most points in one mesh ${Math.max(...meshes.map((m) => m.points))}${names.size < meshes.length ? `; ${meshes.length - names.size} NAMES TWICE` : ''}`);
  const { PLAN } = await PLACE.openWorld(), eyes = [['the hub', 0, 0], ...PLAN.NAMES.map((n) => [n, PLAN.AREAS[n].x, PLAN.AREAS[n].z])]; let bad = null;
  const eyeAt = (x, z) => [x, land.at(x, z) + 1.2, z]; for (let x = -7360; x < 7680; x += 320) for (let z = -7360; z < 7680; z += 320) { const v = viewFrom(meshes, eyeAt(x, z)); if (!bad || v.triangles > bad.v.triangles) bad = { v, x, z }; }
  for (const [name, x, z] of [...eyes, [`worst spot ${bad.x},${bad.z}`, bad.x, bad.z]]) { const v = viewFrom(meshes, eyeAt(x, z)); console.log(`from ${name.padEnd(22)} ${String(v.meshes).padStart(5)} meshes (most in any view ${v.most}), ${M(v.triangles)} M triangles, ${M(v.points)} M points; the land's part ${v.landMeshes} and ${M(v.land)}; all round ${v.round.meshes} and ${M(v.round.triangles)}`); }
}

// the pits as the game will find them: out of the file, on what is hit in it
function readPits(folder) {
  const { meshes, dummies } = readKn5(path.join(folder, 'ground.kn5')), spots = dummies.map((d) => ({ name: d.name, matrix: [0, 0, 0, 0, 0, 1, 0, 0, d.fwd[0], d.fwd[1], d.fwd[2], 0, ...d.pos, 1] })), wrong = PITS.pitFaults(spots, meshes.map((m) => ({ name: m.name, positions: m.pos, indices: m.idx }))), count = (re) => dummies.filter((d) => re.test(d.name)).length, pits = count(/^AC_PIT_\d+$/), starts = count(/^AC_START_\d+$/);
  const page = JSON.parse(fs.readFileSync(path.join(folder, 'ui/ui_track.json'), 'utf8')).pitboxes, ini = fs.readFileSync(path.join(folder, 'data/surfaces.ini'), 'utf8'); if (+page !== pits) wrong.push(`the track's page says ${page} pits and the file has ${pits}`); if (starts < pits) wrong.push(`${starts} starts for ${pits} pits`); if (!/^ALLOW_TRACK_SCRIPTS=1\s*$/m.test(ini)) wrong.push('a script of the track may not move a car');
  console.log(`${pits} pits, ${starts} starts, the page says ${page}; ${wrong.length ? `WRONG: ${wrong.join('; ')}` : 'a car can stand at every pit'}`); for (const d of dummies.filter((q) => /^AC_PIT_/.test(q.name))) console.log(`   ${d.name.padEnd(9)} ${d.pos.map((v) => v.toFixed(2)).join(', ')}`); if (wrong.length) process.exitCode = 1; return wrong;
}

// what a file says of itself: { bytes, textures: [{ name, bytes }], materials: [{ name, shader }], meshes: [{ name, points, triangles, lodIn, lodOut, drawn, material }] }
// (only what says how much there is comes into memory: the ground alone is 1.6 GB. tools/kn5.cjs, which reads all of it, is asked too up to BOTH bytes)
const BOTH = 512e6;
function readBack(file) { const fd = fs.openSync(file, 'r'); try { return walkBack(file, fd); } finally { fs.closeSync(fd); } }
function walkBack(file, fd) {
  const size = fs.fstatSync(fd).size, held = Buffer.alloc(1 << 16); let o = 0, from = 0, to = 0;
  // where in `held` the next n bytes lie
  const take = (n) => { if (o < from || o + n > to) { if (o + n > size || n > held.length) throw new Error(`${file}: ends too soon`); from = o; to = o + fs.readSync(fd, held, 0, Math.min(held.length, size - o), o); if (o + n > to) throw new Error(`${file}: could not be read`); } o += n; return o - n - from; };
  const i32 = () => held.readInt32LE(take(4)), f32 = () => held.readFloatLE(take(4)), str = () => { const n = i32(), at = take(n); return held.toString('utf8', at, at + n); }, u8 = () => held[take(1)], magic = take(6);
  if (held.toString('latin1', magic, magic + 6) !== 'sc6969') throw new Error(`${file}: not a kn5`); if (i32() > 5) i32(); const textures = [], materials = [], meshes = [];
  for (let k = i32(); k > 0; k--) { i32(); const name = str(), bytes = i32(); textures.push({ name, bytes }); o += bytes; }
  for (let k = i32(); k > 0; k--) { const name = str(), shader = str(); o += 6; for (let p = i32(); p > 0; p--) { str(); o += 40; } for (let s = i32(); s > 0; s--) { str(); i32(); str(); } materials.push({ name, shader }); }
  const node = () => { const cls = i32(), name = str(), kids = i32(); o += 1; if (cls === 1) o += 64; else if (cls === 2) { o += 1; const see = u8(); o += 1; const points = i32(); o += points * 44; const n = i32(); o += n * 2; const material = materials[i32()].name; o += 4; const lodIn = f32(), lodOut = f32(), ball = [f32(), f32(), f32(), f32()]; const drawn = u8() === 1; meshes.push({ name, points, triangles: n / 3, material, lodIn, lodOut, ball, see, drawn }); } else throw new Error(`${file}: node class ${cls}`); for (let k = 0; k < kids; k++) node(); };
  node(); if (o !== size) throw new Error(`${file}: ${size - o} bytes left over`);
  const other = size <= BOTH ? readKn5(file) : null; if (other && (other.meshes.length !== meshes.length || other.meshes.some((m, i) => m.idx.length / 3 !== meshes[i].triangles || m.pos.length / 3 !== meshes[i].points))) throw new Error(`${file}: tools/kn5.cjs reads it differently`);
  return { bytes: size, textures, materials, meshes };
}
function tell(file) {
  const r = readBack(file), over = r.meshes.filter((m) => m.points > LIMIT), row = (what, l) => `   ${what.padEnd(7)} ${String(l.length).padStart(3)} meshes ${String(l.reduce((s, m) => s + m.triangles, 0)).padStart(8)} triangles, ${l.length ? `${Math.min(...l.map((m) => m.lodIn))} to ${Math.max(...l.map((m) => m.lodOut))} m` : ''}`;
  const seen = r.meshes.filter((m) => m.drawn);
  console.log(`${path.basename(file)}: ${(r.bytes / 1e6).toFixed(1)} MB, ${r.textures.length} pictures ${(r.textures.reduce((s, t) => s + t.bytes, 0) / 1e6).toFixed(1)} MB, ${r.materials.length} materials (${[...new Set(r.materials.map((m) => m.shader))].join(', ')}); most points in a mesh ${Math.max(...r.meshes.map((m) => m.points))}${over.length ? `: ${over.length} OVER ${LIMIT}` : ''}`);
  console.log(row('near', seen.filter((m) => m.lodIn === 0))); console.log(row('far', seen.filter((m) => m.lodIn > 0))); console.log(row('hit', r.meshes.filter((m) => !m.drawn)));
  if (over.length) process.exitCode = 1; return r;
}

// The whole world, stood in at each place in turn: that place near, the others by their own distances, the land by its steps. What counts is the worst quarter turn of
// the view, a thing being in it as soon as any of it can be
async function whole(land, S) {
  const things = land.tiles.map((t) => { const m = LAND.tileMeshes(land, t, S), by = new Map(m.steps.map((l) => [l[0].lodOut, l]));
    return { x: t.x0 + t.size / 2, z: t.z0 + t.size / 2, r: t.size * Math.SQRT1_2, steps: [...by].map(([to, l]) => ({ to, m: l.length, t: triangles(l) })) }; });
  const { PLAN } = await PLACE.openWorld(), places = [];
  for (const name of PLAN.NAMES) { const p = await PLACE.openPlace(name), m = placeMeshes(p); let r = 0; for (const q of p.near) for (let k = 0; k < q.positions.length; k += 3) r = Math.max(r, Math.hypot(q.positions[k] - p.middle[0], q.positions[k + 2] - p.middle[2]));
    const near = { to: p.swap, m: m.near.length, t: triangles(m.near) }, far = { to: Infinity, m: m.far.length, t: triangles(m.far) }; places.push({ name, x: p.middle[0], z: p.middle[2], r, steps: [near, far] });
    console.log(`${name.padEnd(11)} near ${String(near.m).padStart(4)} meshes ${String(near.t).padStart(9)} triangles; far ${String(far.m).padStart(3)} and ${String(far.t).padStart(8)}; ${m.unknown.length} colours not known`); }
  const million = (t) => (t / 1e6).toFixed(2), shown = (q, d) => q.steps.find((e) => d < e.to) || q.steps[q.steps.length - 1];
  for (const eye of [{ name: 'the hub', x: 0, z: 0 }, ...places]) { let worst = { t: -1 };
    for (let k = 0; k < 24; k++) { const at = k * Math.PI / 12, sum = { m: 0, t: 0, land: 0 }; for (const q of [...things, ...places]) { const d = Math.hypot(q.x - eye.x, q.z - eye.z), a = Math.atan2(q.z - eye.z, q.x - eye.x) - at; if (d > q.r && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > Math.PI / 4 + Math.asin(q.r / d)) continue; const e = shown(q, d); sum.m += e.m; sum.t += e.t; if (!q.name) sum.land += e.t; } if (sum.t > worst.t) worst = sum; }
    console.log(`from ${eye.name.padEnd(11)} ${String(worst.m).padStart(4)} meshes (300 aimed at, 1000 at most), ${million(worst.t)} M triangles (2 at most), ${million(worst.land)} of them the land${worst.m > 1000 || worst.t > 2e6 ? ': TOO MUCH' : ''}`); }
}

async function main(argv) {
  const say = (k, d) => { const i = argv.indexOf(`--${k}`); if (i < 0) return d; if (argv[i + 1] === undefined || argv[i + 1].startsWith('--')) throw new Error(`world-ac: --${k} needs a value`); return argv[i + 1]; };
  if (argv.includes('--world')) { if (!say('out')) throw new Error('world-ac: say where with --out <folder>'); const only = say('only'); return require('./world-make.cjs').writeWorld({ out: say('out'), again: argv.includes('--again'), only: only && only.split(','), cell: Number(say('join', 640)), look: say('look'), jobs: Number(say('jobs', 1)), once: argv.includes('--once'), but: say('but', '').split(',').filter(Boolean) }); }
  if (argv.includes('--small')) { await small(say('small')); process.exit(0); }
  if (argv.includes('--lighter')) { if (!say('out')) throw new Error('world-ac: say where with --out <folder>'); if (fs.existsSync(say('out'))) throw new Error(`world-ac: ${say('out')} is there already`); return lighter(say('lighter'), say('out'), await boxesFor(say('lighter'))); }
  if (argv.includes('--paint')) { const dots = Number(say('dots', 4096)), one = say('sheet', null); if (![1024, 2048, 4096].includes(dots)) throw new Error('world-ac: --dots 1024, 2048 or 4096'); return paint(say('paint'), dots, one === null ? null : Number(one), Number(say('jobs', 4))); }
  const land = await openLand(), S = LAND.sheetsOf(land); if (argv.includes('--whole')) return whole(land, S); if (argv.includes('--pits')) return readPits(say('pits')); if (argv.includes('--read')) return readAll(say('read'), land);
  const out = say('out'), dots = Number(say('dots', 2048)); if (!out) throw new Error('world-ac: say where with --out <folder>, or --whole'); if (![1024, 2048, 4096].includes(dots)) throw new Error('world-ac: --dots 1024, 2048 or 4096');
  const again = argv.includes('--again');
  if (argv.includes('--land')) { const cell = Number(say('join', 640)), spot = say('tile'), only = spot && tileAt(land, ...spot.split(',').map(Number)); if (!(cell >= 0) || (spot && !only)) throw new Error('world-ac: --join metres, --tile x,z on the land'); return writeLand(land, S, { out, cell, only, again, reach: Number(say('reach', 1)) }); }
  if (argv.includes('--places')) { const { PLAN } = await PLACE.openWorld(), one = say('place'); fs.mkdirSync(out, { recursive: true }); for (const name of one ? [one] : PLAN.NAMES) writeOnce(out, `place_${name}.kn5`, again, placeScene(await PLACE.openPlace(name)).scene); return undefined; }
  const b = land.BUTTES[BUTTE], a = b.a * Math.PI / 180, place = say('place', 'base'), files = ['world_land', 'world_butte', `world_${place}`].map((f) => path.join(out, `${f}.kn5`)), there = files.filter((f) => fs.existsSync(f));
  if (there.length && !argv.includes('--again')) throw new Error(`world-ac: ${there.join(', ')} already there; --again writes over it`);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(files[0], writeKn5(landScene(land, S, tileAt(land, ...PLAIN_AT), 'land', dots))); tell(files[0]);
  fs.writeFileSync(files[1], writeKn5(landScene(land, S, tileAt(land, b.d * Math.cos(a), b.d * Math.sin(a)), 'butte', dots))); tell(files[1]);
  const p = placeScene(await PLACE.openPlace(place)); fs.writeFileSync(files[2], writeKn5(p.scene)); tell(files[2]); if (p.unknown.length) console.log(`   grey, for want of a colour that could be read: ${p.unknown.join(', ')}`);
}
module.exports = { readBack, sceneOf, bothSides, placeMeshes, tileAt, openLand, landScene, placeScene, viewFrom, hollows, lighter, cornersOf, paintedAsNow, openHand, joinShapes, toldOf, tell, readPits, modelsOf, small, SMALL, LIMIT };
if (require.main === module) main(process.argv.slice(2)).catch((e) => { console.error(e.stack); process.exitCode = 1; });
