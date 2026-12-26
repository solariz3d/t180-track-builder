// worldwhole.js: THE WHOLE WORLD, STANDING IN NODE: the hub's building and the desert round it, put up by their own builders with a renderer that draws nothing, so that what is
// written for the game is what the hub shows, and what is not written can be named by going through the scene and not from memory.
//
//   openWhole({ say }) -> { W, land, mouths, scene, desert, roads, sides, places, failed, look(x, y, z), read(object, opt), rest }
//     W         worldplace.js openWorld's, with the desert's own sun and told(material): what a material of the kit's wears
//     roads     { beds, lengths } twice, the earth ones and the paved: outside/landdraw.js roadsToKeep     sides   what stands beside them: outside/made.js sidesOf
//     places    [{ name, place, group, swap, sides }]     every place and stop that stands. swap: how far off its full version shows, m; sides: whether it has two
//     look      puts the eye there, and waits until every place shows what it shows an eye there
//     read      worldplace.js drawsOf of an object as it is shown now
//     rest      [object]     all else that hangs in the desert or beside it, for the caller to say where each one goes
'use strict';
const fs = require('node:fs'), path = require('node:path');
const PLACE = require('./worldplace.js'), WORLD = '../../app/home/world', HOME = path.join(__dirname, WORLD);

// what a page has and node has not. A drawing made on a canvas comes out empty: only shapes and colours are read here
function page() {
  const pen = () => new Proxy({ measureText: () => ({ width: 10 }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(4 * w * h), width: w, height: h }) }, { get: (o, k) => (k in o ? o[k] : () => pen()), set: () => true });
  const canvas = (width = 1, height = 1) => ({ width, height, style: {}, getContext: pen });
  if (!globalThis.document) globalThis.document = { visibilityState: 'visible', querySelector: () => null, createElement: () => canvas() };
  if (!globalThis.OffscreenCanvas) globalThis.OffscreenCanvas = class { constructor(w, h) { Object.assign(this, canvas(w, h)); } };
}

// THE KIT'S COLOURS. A material of the kit's has its numbers in a row of a list on the card and knows only the row (kit/surface.js numbers). Each row is seen here as it is written, with the number
// the next material will have, and that tells whose it is. A row: what the scan's colour is times, its size; the scan's mean colour
const ROW = 7 * 4, LIST = 1024 * ROW;
function listen(THREE) {
  const seen = [], proto = THREE.BufferAttribute.prototype, was = proto.addUpdateRange;
  proto.addUpdateRange = function (start, count) { if (count === ROW && this.array.length === LIST) { const a = this.array, colour = [0, 1, 2].map((k) => +(a[start + k] * a[start + 4 + k]).toFixed(4)); seen.push({ at: start / 4, before: new THREE.Material().id, colour }); } return was.call(this, start, count); };
  // [colour of each of its skins], or null where it wears nothing of the kit's
  return (m) => { const rows = m && m.worn && m.worn.rows; if (!rows) return null; const out = rows.map((at) => { let best = null; for (const r of seen) if (r.at === at && r.before < m.id) best = r; return best && best.colour; }); return out.every(Boolean) ? out : null; };
}

async function openWhole({ say = () => {} } = {}) {
  page(); const W0 = await PLACE.openWorld(), { THREE } = W0, coloursOf = listen(THREE), load = (f) => import(`${WORLD}/${f}`);
  const DESERT = await load('outside/desert.js'), MADE = await load('outside/made.js'), GROUND = await load('outside/ground.js'), LAND = await load('outside/land.js'), FILE = await load('outside/landfile.js'), ASK = await load('outside/made_ask.js'), HUB = await load('hub/stand.js'), PLAN = await load('areas/plan.js'), STOPS = await load('areas/stops/index.js');
  const buffer = await FILE.openLand(FILE.HALVES.map((f) => fs.readFileSync(path.join(HOME, 'outside', f)))), mouths = GROUND.mouthsHere(), land = LAND.parseLand(buffer, mouths);
  const first = MADE.firstOf({ land, seed: ASK.SEED, keep: ASK.KEEP, mouths }), sides = MADE.sidesOf({ land, beds: first.beds }); say('the roads and what stands beside them are worked out');
  const made = { first: Promise.resolve({ land: { buffer }, ...first.kept }), sides: async () => sides, stop() {}, info: () => null };

  const renderer = new Proxy({}, { get: (o, k) => (k === 'backend' ? null : () => null) }), scene = new THREE.Scene(), record = { frames: 0, steps: true, drawnWhole: Promise.resolve(), rush: () => true, inPass: async (f) => f() };
  const toSun = DESERT.sunTravel(DESERT.TODS.noon.el).negate(), hub = HUB.openHub({ renderer, scene, toSun }), desert = await DESERT.buildDesert({ scene, toSun, world: record, made, ...hub.ground }), group = desert.group;
  // each place is told as the desert takes it in: its name is on the loaders' lists a moment later
  const places = [], names = new Set(), all = () => ({ ...((desert.areas.info() || {}).areas || {}), ...((desert.areas.stops() || {}).areas || {}) }), add = group.add;
  group.add = function (...objects) { const r = add.apply(this, objects); if (objects.length === 1) queueMicrotask(() => { for (const name in all()) if (!names.has(name)) { names.add(name); const place = PLAN.AREAS[name] || PLAN.BESIDE[name] || STOPS.STOPS[name]; places.push({ name, place, group: objects[0] }); } }); return r; };

  // the eye sees all round it, so whatever chooses by what is in its picture leaves nothing out
  const eye = new THREE.OrthographicCamera(-2e4, 2e4, 2e4, -2e4, -2e4, 2e4); eye.fov = 50; eye.updateProjectionMatrix();
  const put = (x, y, z) => { eye.position.set(x, y, z); eye.lookAt(x, y, z - 1); eye.updateMatrixWorld(true); }, beat = () => { record.frames++; scene.onBeforeRender(renderer, scene, eye, null); };
  let on = true; put(0, 2, 0); const go = () => { if (on) { beat(); setTimeout(go, 4); } }; go();
  try { await hub.build({ breathe: desert.breathe, compile: desert.compile }); say('the hub stands'); await desert.areas.come(); } finally { on = false; }
  const failed = { ...desert.areas.info().failed, ...desert.areas.stops().failed }; say(`${places.length} places stand`);
  const look = async (x, y, z) => { put(x, y, z); beat(); desert.areas.nearAt([x, y, z], true); await desert.areas.settled(); for (let i = 0; i < 9; i++) beat(); };   // 9: some show all they have for the first few frames
  for (const p of places) if (group !== p.group.parent) throw new Error(`worldwhole: ${p.name} is not in the desert`);

  // how near a place shows its full version: a place may say so itself and not in the plan, so it is asked by walking away from it
  for (const p of places) { const f = p.place.footprint || {}; p.group.updateMatrixWorld(true); p.middle = new THREE.Vector3(f.cx || 0, 0, f.cz || 0).applyMatrix4(p.group.matrixWorld).toArray(); const [x, y, z] = p.middle; await look(x, y + 2, z); p.side = all()[p.name].side; p.sides = p.side === 'near';
    if (p.sides) { const isNear = (d) => { put(x, y + d, z); beat(); return all()[p.name].side === 'near'; }; let lo = 2, hi = 12000; if (isNear(hi)) p.sides = false; else { for (let k = 0; k < 16; k++) { const m = (lo + hi) / 2; put(x, y + 20000, z); beat(); if (isNear(m)) lo = m; else hi = m; } p.swap = Math.round(lo); } }
    if (!p.sides) p.swap = p.place.swap || 0; }
  say('every place has been seen near and far');

  const told = (m) => { const c = coloursOf(m); if (!c) return null; const names = m.name.startsWith('kit-') ? m.name.slice(4).replace(/-far$/, '').split('-') : [m.name || 'kit']; return { name: names[0], as: names[0], o: { colour: c[0] }, skins: c }; };
  const W = { ...W0, told, sun: () => ({ dir: toSun.clone(), el: DESERT.TODS.noon.el, night: 0 }) };
  const own = new Set(places.map((p) => p.group)), rest = [...group.children.filter((o) => !own.has(o)), ...scene.children.filter((o) => o !== group)];
  return { W, land, mouths, scene, desert, roads: first.kept.roads, sides, places, failed, look, rest, read: (o, opt) => PLACE.drawsOf(W, o, { panes: true, wet: true, ...opt }) };
}

// the land's own face is left open where a mouth is in it (outside/landdraw.js mouthsOf `hole`, whose ragged edge is a shader's; here the arch itself): is this place in the open?
function openIn(mouths, { toLocal }) {
  const all = mouths.map((m) => { const p = m.place; return { m, p, o: p.opening, reach: p.opening.w / 2 + 40 + (p.shaft ? Math.hypot(p.shaft.x, p.shaft.z) : 0) }; });
  return (x, y, z) => all.some(({ m, p, o, reach }) => { if (Math.abs(x - p.x) > reach || Math.abs(z - p.z) > reach) return false; const [lx, lz] = toLocal(p, x, z), ly = y - p.y;
    if (p.shaft && Math.hypot(lx - p.shaft.x, lz - p.shaft.z) < p.shaft.r && ly > 8) return true;
    return Math.abs(lx) < o.w / 2 && lz > -14 && lz < 4 && ly > (o.through ? (lz < -0.8 ? 0.25 : 0.62) : 0.25) && ly < m.arch(lx); });
}

module.exports = { openWhole, openIn };
