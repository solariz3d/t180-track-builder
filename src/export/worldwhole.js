// worldwhole.js: THE WHOLE WORLD, STANDING IN NODE: the hub's building and the desert round it, put up by their own builders with a renderer that draws nothing, so that what is
// written for the game is what the hub shows, and what is not written can be named by going through the scene and not from memory.
//
//   openWhole({ say }) -> { W, land, mouths, scene, desert, roads, sides, places, failed, look(x, y, z), read(object, opt), rest }
//     W         worldplace.js openWorld's, with the desert's own sun and told(material): what a material of the kit's wears
//     roads     { beds, lengths } twice, the earth ones and the paved: outside/landdraw.js roadsToKeep, with the places' yards (worldyard.js)     sides   what stands beside them: outside/made.js sidesOf
//     places    [{ name, place, group, swap, sides }]     every place and stop that stands. swap: how far off its full version shows, m; sides: whether it has two
//     look      puts the eye there, and waits until every place shows what it shows an eye there
//     read      worldplace.js drawsOf of an object as it is shown now
//     hall      what worldhall.js hallPieces asks for
//     close     lets go of it: without that the program does not end
//     rest      [object]     all else that hangs in the desert or beside it, for the caller to say where each one goes
'use strict';
const fs = require('node:fs'), path = require('node:path');
const { soiledOf } = require('./look/worn.js'), PLACE = require('./worldplace.js'), YARD = require('./worldyard.js'), UNDER = require('./worldland.js'), WORLD = '../../app/home/world', HOME = path.join(__dirname, WORLD);

const CHANNELS = { on: false, open: [] };
// what a page has and node has not. A drawing made on a canvas comes out empty: only shapes and colours are read here
function page() {
  const pen = () => new Proxy({ measureText: () => ({ width: 10 }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(4 * w * h), width: w, height: h }) }, { get: (o, k) => (k in o ? o[k] : () => pen()), set: () => true });
  const canvas = (width = 1, height = 1) => ({ width, height, style: {}, getContext: pen });
  if (!globalThis.document) globalThis.document = { visibilityState: 'visible', querySelector: () => null, createElement: () => canvas() };
  if (!globalThis.Worker) globalThis.Worker = PageWorker;
  // a channel somebody listens on keeps node going for ever, and a page never closes one (pageturn.js): close lets go of them, and the next world takes hold again
  for (const c of CHANNELS.open) c.port1.ref();
  if (!CHANNELS.on) { CHANNELS.on = true; const Own = globalThis.MessageChannel; globalThis.MessageChannel = class { constructor() { const c = new Own(); CHANNELS.open.push(c); return c; } }; }
  if (!globalThis.OffscreenCanvas) globalThis.OffscreenCanvas = class { constructor(w, h) { Object.assign(this, canvas(w, h)); } };
}

// some places have their shapes worked out beside the page: the same, on a thread of node's. What it is asked before its module has loaded is kept for it
const BESIDE = `const { parentPort, workerData } = require('node:worker_threads'), fs = require('node:fs'), { fileURLToPath } = require('node:url'), early = []; let hear = null; globalThis.self = globalThis;
Object.defineProperty(globalThis, 'onmessage', { get: () => hear, set: (f) => { hear = f; for (const e of early.splice(0)) f(e); } }); globalThis.postMessage = (d, t) => parentPort.postMessage(d, Array.isArray(t) ? t : undefined); parentPort.on('message', (data) => (hear ? hear({ data }) : early.push({ data })));
const real = globalThis.fetch; globalThis.fetch = async (u, o) => (String(u).startsWith('file:') ? new Response(fs.readFileSync(fileURLToPath(String(u)))) : real(u, o)); import(workerData);`;
class PageWorker {
  constructor(url) { const { Worker } = require('node:worker_threads'), w = this.own = new Worker(BESIDE, { eval: true, workerData: String(url), execArgv: ['--no-warnings'] }); PageWorker.all.add(this); w.on('message', (data) => { if (this.onmessage) this.onmessage({ data }); }); w.on('error', (e) => { if (this.onerror) this.onerror(e); else throw e; }); }
  postMessage(data, send) { this.own.postMessage(data, Array.isArray(send) ? send : undefined); }
  terminate() { PageWorker.all.delete(this); return this.own.terminate(); }
}
PageWorker.all = new Set();

// THE COLOURS THAT ARE NAMED IN A SHADER, by `place|mesh|material`: linear, as the file named has them, the middle of two where it mixes two. WATER is worldplace.js's. The last rows go by a thing's name alone, and say so
const mid = (a, b) => a.map((v, i) => +((v + b[i]) / 2).toFixed(4)), SAND = mid([0.55, 0.255, 0.135], [0.7, 0.405, 0.24]), ROCK = [0.42, 0.18, 0.1], CAST = [0.37, 0.352, 0.325], WATER = [0.05, 0.1, 0.1], BY_NAME = 'a guess, by its name';
const LAKE = mid([0.67, 0.515, 0.385], [0.76, 0.635, 0.505]), over = (c, k) => c.map((v, i) => +(v * k + LAKE[i] * (1 - k)).toFixed(4));   // over: a mark on the airfield's lake, k of it there
const NAMED = [
  ...Object.entries({ white: [0.8, 0.81, 0.79], lime: [0.27, 0.5, 0.03], sky: [0.05, 0.33, 0.62], warm: [0.7, 0.42, 0.05] }).map(([k, c]) => [new RegExp(`eco-lit-eco${k}$`), c, 'props/eco_look.js LIT']),
  [/desert-(lake|river)|hub-pool|stops-pool|^north_pool\|\||ring-(water|flow|drops)|pool-spring/, WATER, 'the deep colour of water, with some sky in it'],
  [/^hub\|.*(drifted sand)/, SAND, 'hub/shell.js:30'], [/^hub\|.*soil/, [0.05, 0.036, 0.024], 'hub/materials.js:49'], [/^hub\|.*wood/, [0.07, 0.058, 0.045], 'hub/materials.js:50'], [/^hub\|.*(steel|rail)/, [0.18, 0.185, 0.19], 'hub/materials.js:51, hub/roads.js:62'], [/^hub\|.*speakers, dark/, [0.062, 0.06, 0.057], 'hub/speakers.js:37'],
  [/^hub\|.*light/, [0.9, 0.8, 0.62], 'the lamps\' own warm white, unlit'], [/^hub\|.*roads-drive/, [0.175, 0.176, 0.18], 'hub/roads.js:44'], [/^hub\|.*(floor)/, [0.385, 0.375, 0.355], 'hub/floor.js:39'], [/^hub\|hub-green|^hub\|.*(leaf|leaves|vine|green|fern|grass|plant|canopy|palm)/i, [0.03, 0.05, 0.018], 'hub/garden_leaf.js:111'], [/^hub\|/, CAST, 'hub/materials.js:41, hub/roof.js:39'],
  [/^ring\|ring-stone/, [0.62, 0.6, 0.56], 'roadside/ring/marble.js, pale marble'], [/desert-beyond/, [0.5, 0.26, 0.15], 'the land\'s own mean'], [/desert-(room|fallen)|wild-(stone|pebble)|far-city-rock|cliffs-(rock|back)|cave-floor|base-face|stand-face|north-arch|north_arch|dam-beard/, ROCK, 'the land\'s own banded rock'],
  [/^cliffs\|cliffs-(lip|floor)|needle-arch|north_pool\|/, ROCK, 'the land\'s own banded rock'], [/pool-bank/, SAND, 'aqueduct/cast.js:38'], [/circuit-gravel/, [0.45, 0.27, 0.17], 'src/export/look/table.js gravel'], [/circuit-(service-road|gate-paving)/, [0.2, 0.17, 0.14], 'hub/roads_surface.js:63'],
  [/^well\|.*land-small/, [0.5, 0.26, 0.15], 'the land\'s own mean'], [/town-oldbrick|stops-brick/, mid([0.28, 0.105, 0.062], [0.45, 0.24, 0.15]), 'areas/town_streets/worn.js:37'], [/town-oldpaint/, [0.42, 0.33, 0.25], 'areas/town_streets/worn.js:96'], [/town-oldwalk/, [0.36, 0.33, 0.285], 'areas/town_streets/worn.js:117'],
  // the hidden airfield's marks lie half see-through on its lake; a kn5 has them whole, so each has the lake's clay as it shows through there
  [/base-strip-oil/, over([0.27, 0.205, 0.15], 0.36), 'base/ground.js:183, on the lake'], [/base-strip/, over([0.615, 0.48, 0.36], 0.5), 'base/ground.js:184, on the lake'], [/base-scuffs/, over([0.572, 0.46, 0.356], 0.25), 'base/ground.js:186, on the lake'],
  [/(-|:)?sand(\||$)|ruts-sand|-drift(\||$)/, SAND, 'aqueduct/cast.js:38'], [/rammed-earth/, mid([0.41, 0.2, 0.122], [0.7, 0.5, 0.36]), 'cliffs/earth.js:34'], [/(-|\|)tar(\||$)|circuit-(tar|lap)|drift-tar/, [0.09, 0.083, 0.076], 'hub/roads_surface.js:18, worn'], [/heliostat-mirror|craft-mirror|mirror_face/, [0.45, 0.52, 0.6], 'the sky it mirrors, by day'],
  [/dam-panes/, [0.17, 0.13, 0.095], 'dam/glass.js: a third of a pane is the dust on it, the rest the dark hall behind'],
  [/leaf|leaves|weed|crop|green|palm|litter|vine/i, [0.1, 0.13, 0.05], BY_NAME], [/glass|pane|window|dome|cells|panel/i, [0.05, 0.06, 0.07], BY_NAME], [/neon|lamps|film|warm/i, [0.75, 0.6, 0.4], BY_NAME], [/canvas|sail|hem|awning|mat_/i, [0.55, 0.48, 0.38], BY_NAME], [/rubber|dark|cable|line|joint|marks|scuffs|worn|wear|tarmarks/i, [0.07, 0.065, 0.06], BY_NAME], [/brass/i, [0.5, 0.33, 0.12], BY_NAME],
  [/(cliffs|base)-far-\|/, [0.45, 0.3, 0.2], 'a guess: plaster and rock joined into one far shape'], [/^well\|\|/, [0.4, 0.29, 0.215], 'a guess: the small roads\' ground'],
  [/hull|frame|metal|ribs|core|mesh|fence|wire|steel/i, [0.32, 0.32, 0.31], BY_NAME], [/clay|jar/i, [0.45, 0.2, 0.11], BY_NAME], [/concrete|cast|soffit|tower|pit|wall|kerb/i, [0.36, 0.33, 0.29], BY_NAME], [/paint|mural|sign/i, [0.5, 0.42, 0.32], BY_NAME],
];
const named = (place, o, m) => { const s = `${place}|${o.name}${o.name === 'base-strip' && o.renderOrder ? '-oil' : ''}|${m.name || ''}`, row = NAMED.find(([re]) => re.test(s)); return row ? { colour: row[1], from: row[2], water: row[1] === WATER } : null; };

// THE KIT'S COLOURS. A material of the kit's has its numbers in a row of a list on the card and knows only the row (kit/surface.js numbers). Each row is seen here as it is written, with the number
// a material made just then has. A material's own rows are the ones written nearest to it: before it where it has one skin, right after it where it has several. A row: what the scan's colour is times, its size; the scan's mean colour
const ROW = 7 * 4, LIST = 1024 * ROW;
function listen(THREE) {
  const seen = [], proto = THREE.BufferAttribute.prototype, was = proto.addUpdateRange;
  proto.addUpdateRange = function (start, count) { if (count === ROW && this.array.length === LIST) { const a = this.array, colour = [0, 1, 2].map((k) => +(a[start + k] * a[start + 4 + k]).toFixed(4)); seen.push({ at: start / 4, before: new THREE.Material().id, colour, soiled: soiledOf(a.slice(start, start + ROW)) }); } return was.call(this, start, count); };
  // the colour of each of its skins, or null where it wears nothing of the kit's; soiled(m): how worn and dirty each is (look/worn.js)
  const rowsOf = (m) => { const rows = m && m.worn && m.worn.rows; if (!rows) return null; const out = rows.map((at) => { let best = null; for (const r of seen) if (r.at === at && (!best || Math.abs(r.before - m.id) < Math.abs(best.before - m.id))) best = r; return best; }); return out.length && out.every(Boolean) ? out : null; }, all = (k) => (m) => { const l = rowsOf(m); return l && l.map((r) => r[k]); };
  return Object.assign(all('colour'), { soiled: all('soiled') });
}

// THE WORLD STANDS STILL WHILE IT IS READ. What blows or turns in it goes by the time from one frame to the next, or by the calendar, so what was written depended on the moment: a windsock hung another way each time, and what a
// car can reach beside it was counted otherwise. A frame here has the same moment as every other.
// AND IT IS READ ONCE IT HAS COME TO REST: some places make what an eye there sees a few pieces a frame, and were read half made after nine. ENOUGH frames in which nothing that is shown changed; FIRST at the first visit to a
// place, for what is made there one a frame and does not show itself
const MOMENT = 1e9, DAY = Date.UTC(2026, 11, 21, 18), ENOUGH = 9, FIRST = 90, MOST = 20000, stand = (frame) => { const now = Date.now; performance.now = () => MOMENT; Date.now = () => DAY; try { return frame(); } finally { delete performance.now; Date.now = now; } };

async function openWhole({ say = () => {} } = {}) {
  page(); const W0 = await PLACE.openWorld(), { THREE } = W0, coloursOf = listen(THREE), load = (f) => import(`${WORLD}/${f}`);
  const DESERT = await load('outside/desert.js'), MADE = await load('outside/made.js'), GROUND = await load('outside/ground.js'), LAND = await load('outside/land.js'), FILE = await load('outside/landfile.js'), ASK = await load('outside/made_ask.js'), HUB = await load('hub/stand.js'), PLAN = await load('areas/plan.js'), STOPS = await load('areas/stops/index.js'), SIZES = await load('hub/sizes.js'), RING = await load('ringlayout.js'), PLAIN = await load('roadside/ring/cars_plain.js'), LOOP = await load('roadside/ring/cars.js'), { CARS } = await load('roadside/ring/loop.js'), { KIND } = await load('roadside/ring/marble.js');
  const buffer = await FILE.openLand(FILE.HALVES.map((f) => fs.readFileSync(path.join(HOME, 'outside', f)))), mouths = GROUND.mouthsHere(), land = LAND.parseLand(buffer, mouths);
  const first = MADE.firstOf({ land, seed: ASK.SEED, keep: ASK.KEEP, mouths }), sides = MADE.sidesOf({ land, beds: first.beds }); say('the roads and what stands beside them are worked out');
  const made = { first: Promise.resolve({ land: { buffer }, ...first.kept }), sides: async () => sides, stop() {}, info: () => null };

  const stages = { getForRenderAsync: async () => null }, renderer = new Proxy({}, { get: (o, k) => (k === 'backend' ? null : k === '_nodes' ? stages : () => null) }), scene = new THREE.Scene(), record = { frames: 0, steps: true, drawnWhole: Promise.resolve(), rush: () => true, inPass: async (f) => f() };
  const toSun = DESERT.sunTravel(DESERT.TODS.noon.el).negate(), hub = HUB.openHub({ renderer, scene, toSun }), desert = await DESERT.buildDesert({ scene, toSun, world: record, made, ...hub.ground }), group = desert.group;
  // each place is told as the desert takes it in: its name is on the loaders' lists a moment later
  const places = [], names = new Set(), all = () => ({ ...((desert.areas.info() || {}).areas || {}), ...((desert.areas.stops() || {}).areas || {}) }), add = group.add;
  group.add = function (...objects) { const r = add.apply(this, objects); if (objects.length === 1) queueMicrotask(() => { for (const name in all()) if (!names.has(name)) { names.add(name); const place = PLAN.AREAS[name] || PLAN.BESIDE[name] || STOPS.STOPS[name]; places.push({ name, place, group: objects[0] }); } }); return r; };

  // the eye sees all round it, so whatever chooses by what is in its picture leaves nothing out
  const eye = new THREE.OrthographicCamera(-2e4, 2e4, 2e4, -2e4, -2e4, 2e4); eye.fov = 50; eye.updateProjectionMatrix();
  const put = (x, y, z) => { eye.position.set(x, y, z); eye.lookAt(x, y, z - 1); eye.updateMatrixWorld(true); }, beat = () => { record.frames++; stand(() => scene.onBeforeRender(renderer, scene, eye, null)); };
  let on = true; put(0, 2, 0); const go = () => { if (on) { beat(); setTimeout(go, 4); } }; go();
  try { await hub.build({ breathe: desert.breathe, compile: desert.compile }); say('the hub stands'); await desert.areas.come(); } finally { on = false; }
  const failed = { ...desert.areas.info().failed, ...desert.areas.stops().failed }; say(`${places.length} places stand`);
  const shown = () => { let h = 0; scene.traverseVisible((o) => { if (o.isMesh) h = (Math.imul(h, 31) + o.id * 13 + o.geometry.id * 7 + (o.isInstancedMesh ? o.count : o.geometry.isInstancedBufferGeometry && Number.isFinite(o.geometry.instanceCount) ? o.geometry.instanceCount : 0)) | 0; }); return h; };
  const restful = (patience) => { for (let was = shown(), same = 0, n = 0; same < patience; n++) { if (n > MOST) throw new Error('worldwhole: what is shown never comes to rest'); beat(); const is = shown(); same = is === was ? same + 1 : 0; was = is; } };
  const look = async (x, y, z, patience = ENOUGH) => { put(x, y, z); beat(); desert.areas.nearAt([x, y, z], true); await desert.areas.settled(); restful(patience); };
  for (const p of places) if (group !== p.group.parent) throw new Error(`worldwhole: ${p.name} is not in the desert`);

  // how near a place shows its full version: a place may say so itself and not in the plan, so it is asked by walking away from it
  for (const p of places) { const f = p.place.footprint || {}; p.group.updateMatrixWorld(true); p.middle = new THREE.Vector3(f.cx || 0, 0, f.cz || 0).applyMatrix4(p.group.matrixWorld).toArray(); const [x, y, z] = p.middle; await look(x, y + 2, z, FIRST); p.side = all()[p.name].side; p.sides = p.side === 'near';
    if (p.sides) { const isNear = (d) => { put(x, y + d, z); beat(); return all()[p.name].side === 'near'; }; let lo = 2, hi = 12000; if (isNear(hi)) p.sides = false; else { for (let k = 0; k < 16; k++) { const m = (lo + hi) / 2; put(x, y + 20000, z); beat(); if (isNear(m)) lo = m; else hi = m; } p.swap = Math.round(lo); } }
    if (!p.sides) p.swap = p.place.swap || 0; }
  say('every place has been seen near and far');

  const yards = YARD.yardsOf(places, land); UNDER.underYards(yards.flatMap(({ length: { attributes: { position: [P] } } }) => Array.from({ length: P.length / 3 * 2 }, (_, i) => P[3 * (i >> 1) + (i % 2 ? 2 : 0)]))); say(`${yards.length} yards lie at the roads: ${yards.map((y) => y.name).join(', ')}`);
  const kits = PLACE.looksOf(), told = (m) => { const names = (m.name || '').startsWith('kit-') ? m.name.slice(4).replace(/-far$/, '').split('-') : [m.name || 'kit'], c = coloursOf(m) || (names.every((n) => kits[n]) ? names.map((n) => kits[n]) : null); if (!c) return null;   // (a copy of a kit's material has no row of its own: then the surface's own colour)
    return { name: names[0], as: names[0], o: { colour: c[0] }, skins: c, surfaces: c.map((_, i) => names[i] || names[0]), soiled: coloursOf.soiled(m) }; };
  const W = { ...W0, told, named, yards: true, sun: () => ({ dir: toSun.clone(), el: DESERT.TODS.noon.el, night: 0 }) };
  const own = new Set(places.map((p) => p.group)), rest = [...group.children.filter((o) => !own.has(o)), ...scene.children.filter((o) => o !== group)];
  // everything the world still keeps going is let go, or node would never end
  const close = () => { desert.dispose(); hub.dispose(); for (const w of PageWorker.all) w.terminate(); PageWorker.all.clear(); for (const c of CHANNELS.open) c.port1.unref(); };
  const N = HUB.carsLast(), hall = { sizes: SIZES.hubSizes(N), layout: RING, plainCar: PLAIN.plainCar, THREE }, loop = { spots: CARS, placeCar: LOOP.placeCar, plainCar: PLAIN.plainCar, kinds: { mach6: KIND.red, typea: KIND.blue, grx: KIND.gold } };   // kinds: roadside/ring/cars.js PLAIN
  // a place's yard is one with the roads
  const roads = first.kept.roads.map((r, paved) => ({ ...r, lengths: [...r.lengths, ...yards.filter((y) => y.earth !== !!paved).map((y) => y.length)] }));
  return { cars: N, hall, loop, close, W, land, mouths, scene, desert, roads, yards, sides, places, failed, look, rest, read: (o, opt) => PLACE.drawsOf(W, o, { panes: true, wet: true, ...opt }) };
}

// the land's own face is left open where a mouth is in it (outside/landdraw.js mouthsOf `hole`, whose ragged edge is a shader's; here the arch itself): is this place in the open?
function openIn(mouths, { toLocal }) {
  const all = mouths.map((m) => { const p = m.place; return { m, p, o: p.opening, reach: p.opening.w / 2 + 40 + (p.shaft ? Math.hypot(p.shaft.x, p.shaft.z) : 0) }; });
  return (x, y, z) => all.some(({ m, p, o, reach }) => { if (Math.abs(x - p.x) > reach || Math.abs(z - p.z) > reach) return false; const [lx, lz] = toLocal(p, x, z), ly = y - p.y;
    if (p.shaft && Math.hypot(lx - p.shaft.x, lz - p.shaft.z) < p.shaft.r && ly > 8) return true;
    const f = m.flaps; if (f && Math.abs(lx) < f.x && ly < f.y && lz < f.from && lz > f.to) return true;   // the skirts of the tiles over the room
    return Math.abs(lx) < o.w / 2 && lz > -14 && lz < 4 && ly > (o.through ? (lz < -0.8 ? 0.25 : 0.62) : 0.25) && ly < m.arch(lx); });
}

// where the small copy of the land stands and how small it is, as areas/well/index.js puts it
function smallOf({ WELL, land }) { const [x, z] = WELL.AT, y = land.at(x, z); return { at: [x, y < 0 ? WELL.FLOOR : y + 2.2, z], scale: WELL.SCALE }; }

module.exports = { smallOf, openWhole, openIn, named, listen, PageWorker };
