// worldplace.js: THE HUB'S NINE PLACES AS PLAIN MESHES. A place (app/home/world/areas/<name>) is built by its own builder with a renderer that draws nothing, its
// shapes are read off in the world's metres, near and far, and joined into meshes the kn5 writer takes (src/export/scene.js).
//
//   openPlace(name)   -> { name, swap, middle: [x, y, z], near: [piece], far: [piece], materials, leftOut }
//     piece     { positions, normals, uvs, indices (Uint32Array), materialKey, what, both, clear }     the world's metres, Y up, counter-clockwise from outside.
//               One piece is one mesh of the place with all its instances in it. both: seen from both sides. clear: its own picture has holes or a soft edge
//               is: what it is made of, by the name src/export/look/table.js goes by, where materialKey is only a colour
//               soiled: how the kit has this very thing worn and dirty, up: how high each point is over the thing's own foot, for its dirt, edges: these are its rubbed edges alone (look/worn.js)
//               lap, wear: a race track's own eight numbers a point (worldlap.js); leafCut: which cell of worldleaf.js's picture its cards are cut by; made: the sheet and the paint of what has pictures of its own (worldbaked.js); homeL, homeT: a town house's (look/houses.js); print: its own picture (look/prints.js), and its uvs lie in that; lit: how its panes shine by night (look/windows.js)
//     materials { materialKey: { colour: [r, g, b] linear or 'unknown', from } }
//     leftOut   [{ what, why, triangles }] what shapes alone do not carry: glow, shade, steam, water, glass. openPlace(name, { panes: true }) keeps the glass, as shapes
//   countPlaces()     -> [{ name, swap, near: { meshes, materials, triangles, points, instances, keys }, far: the same or null }]
//   meshesOf(pieces, { limit, cell, palette })  -> pieces joined by material, and by ground cell of `cell` metres; none over `limit` points; indices Uint16Array
//   paletteOf(materials, keys)  -> one small picture that holds many plain colours, for meshesOf's `palette`: { size, pixels, at: { materialKey: [u, v] } }
//
// WHAT IS NEAR AND FAR. Near: the nearest version of every part. Far: what the place shows from beyond its swap: its own far group and the farthest version of what
// it always shows. far is null (empty) where a place shows nothing from there. Where a place chooses by the eye (mirrors, trackers) the eye stands in its middle
// for near and 1.2 x swap out, toward the hub, for far.
//
// FROM SO FAR. drawsOf's `from`, metres: what the hub itself shows of a thing to an eye that far off: the level of detail it has there, of what is joined past a distance only what is handed over by then, and as
// many leaves as its one rule leaves (kit/thin.js), each as much larger. Between near and far there is so much of it that a version that is whole up to the swap is several times too heavy.
//
// THE STAND-INS are the least the builders ask of a page: self, frames, fetch for their own files, a sun and a light that answer white. The kit is the real one.
const fs = require('node:fs'), path = require('node:path'), { fileURLToPath } = require('node:url');
const SKIN = require('./worldskin.js'), LEAF = require('./worldleaf.js'), YARD = require('./worldyard.js'), BAKED = require('./worldbaked.js'), GREEN = require('./worldgreen.js'), PRINTS = require('./look/prints.js'), WINDOWS = require('./look/windows.js'), MARKS = require('./look/marks.js'), WORLD = '../../app/home/world', HOME = path.join(__dirname, WORLD), LIMIT = 32768;

// ---- the colours that can be read. A surface of the kit has its own mean colour (kit/surface.js LOOK) times the tint the place gives it. The rest is read in the
// place's own source, where the shader names a colour; a mix of two is given as its middle. What has none is 'unknown', never guessed ----
const half = (a, b) => a.map((v, i) => +((v + b[i]) / 2).toFixed(4));
const READ = [
  [/^heliostat-mirror$/, 'unknown', 'solartower/field.js:29 the glass shows the sky, the land and the sun: it has no colour of its own'],
  [/^heliostat-back$/, half([0.405, 0.43, 0.45], [0.475, 0.5, 0.515]), 'solartower/field.js:47'],
  [/^heliostat-post-far$/, [0.32, 0.296, 0.264], 'solartower/field.js:77, 0.8 of it as there'],
  [/^receiver-tubes$/, [0.085, 0.08, 0.078], 'solartower/glow.js:18, cold; by day it glows'],
  [/^(solartower-way|solarfarm-way)$/, half([0.4, 0.225, 0.135], [0.55, 0.335, 0.21]), 'hub/roads_surface.js:76'],
  [/^(solartower-road|base-road)$/, half([0.19, 0.158, 0.128], [0.275, 0.228, 0.18]), 'hub/roads_surface.js:58'],
  [/^solartower-sign$/, [0.62, 0.61, 0.57], 'solartower/block.js:57, its ground; the drawing on it is made by code'],
  [/^solarfarm-glass$/, [0.031, 0.038, 0.066], 'solarfarm/glass.js:130'],
  [/^solarfarm-metal-galvanised$/, half([0.33, 0.335, 0.34], [0.44, 0.445, 0.45]), 'solarfarm/glass.js:95'], [/^solarfarm-metal-aluminium$/, [0.56, 0.565, 0.57], 'solarfarm/glass.js:95'],
  [/^solarfarm-metal-back$/, [0.37, 0.48, 0.6], 'solarfarm/glass.js:95'], [/^solarfarm-metal-black$/, [0.022, 0.022, 0.022], 'solarfarm/glass.js:95'],
  [/^solarfarm-metal-edge$/, [0.16, 0.165, 0.175], 'solarfarm/glass.js:95'], [/^solarfarm-metal-painted$/, [0.55, 0.55, 0.52], 'solarfarm/glass.js:95'],
  [/^solarfarm-mesh$/, [0.36, 0.35, 0.335], 'solarfarm/ground.js:67'], [/^solarfarm-drift$/, half([0.55, 0.255, 0.135], [0.7, 0.405, 0.24]), 'solarfarm/ground.js:14'],
  [/^wire$/, [0.27, 0.265, 0.26], 'grandstand/dress.js:42'],
  [/^cast-concrete$/, [0.32, 0.285, 0.24], 'aqueduct/cast.js:47, without the tint'], [/^cast-(sand|tracks)$/, half([0.55, 0.255, 0.135], [0.7, 0.405, 0.24]), 'aqueduct/cast.js:38'],
  [/^chain-link$/, [0.3, 0.29, 0.27], 'lines/index.js:70'], [/^solar-glass$/, [0.075, 0.057, 0.058], 'lines/index.js:66, its cells under the mean film of dust'],
  [/^dam-face$/, [0.362, 0.318, 0.262], 'dam/wall.js:54'], [/^rammed-earth$/, half([0.41, 0.2, 0.122], [0.7, 0.5, 0.36]), 'cliffs/earth.js:34, between its darkest and its palest'], [/^plain-cast$/, [0.45, 0.375, 0.3], 'cliffs/earth.js:49'], [/^pool-stone$/, half([0.2, 0.115, 0.082], [0.33, 0.2, 0.145]), 'cliffs/pool.js:49'],
  [/^bay-rock$/, [0.42, 0.325, 0.265], 'grandstand/dress.js:103, the tone the rows settle to far off'], [/^bay-timber$/, [0.41, 0.375, 0.33], 'grandstand/dress.js:115, the tone the planks settle to far off'],
  [/^base-lakebed$/, half([0.67, 0.515, 0.385], [0.76, 0.635, 0.505]), 'base/ground.js:28'], [/^base-runway$/, half([0.2, 0.185, 0.17], [0.3, 0.27, 0.24]), 'base/ground.js:142'],
  [/^base-(taxiway|apron)$/, half([0.44, 0.4, 0.35], [0.54, 0.49, 0.43]), 'base/ground.js:105'],
  [/^town-doorway$/, [0.075, 0.042, 0.023], 'town_streets/worn.js saloon: the room behind it, by day'],
  [/^cliffs:masonry$/, [0.47, 0.215, 0.118], 'cliffs/index.js:77'],
];

let looks = null;   // each surface's mean colour, read out of kit/surface.js, so that a change there is a change here
function looksOf() {
  if (looks) return looks; looks = {}; const text = fs.readFileSync(path.join(HOME, 'kit/surface.js'), 'utf8');
  for (const m of text.matchAll(/^ {2}(\w+): \{ colour: \[([\d., ]+)\]/gm)) looks[m[1]] = m[2].split(',').map(Number);
  if (!looks.concrete || !looks.painted) throw new Error('worldplace: kit/surface.js no longer says its colours the way this file reads them');
  return looks;
}
const srgb = (v) => { const c = Math.max(0, Math.min(1, v)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)); };
const hex = (c) => c.map((v) => srgb(v).toString(16).padStart(2, '0')).join('');

// ---- the world, opened once ----
let world = null;
function shims() {
  globalThis.self = globalThis.self || globalThis; if (!globalThis.requestAnimationFrame) globalThis.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 0);
  globalThis.T180WorldDds = globalThis.T180WorldDds || require(`${WORLD}/ddstex.js`); globalThis.T180Daylight = globalThis.T180Daylight || require(`${WORLD}/themes/daylight.js`);
  const real = globalThis.fetch; if (real.forFiles) return;
  globalThis.fetch = Object.assign(async (u, o) => { const s = String(u); if (!s.startsWith('file:')) return real(u, o); const f = fileURLToPath(s); return fs.existsSync(f) ? new Response(fs.readFileSync(f)) : new Response(null, { status: 404 }); }, { forFiles: true });
}
function openWorld() { return (world = world || open()); }
async function open() {
  shims();
  const THREE = await import('../../app/vendor/three/build/three.webgpu.js'), TSL = await import('../../app/vendor/three/build/three.tsl.js'), PLAN = await import('../../app/home/world/areas/plan.js'), LAND = await import('../../app/home/world/outside/land.js'), FILE = await import('../../app/home/world/outside/landfile.js');
  const KIT = await import('../../app/home/world/kit/index.js'), THIN = await import('../../app/home/world/kit/thin.js'), ROWS = await import('../../app/home/world/areas/solarfarm/layout.js'), GLASS = await import('../../app/home/world/areas/solarfarm/glass.js');
  const { mouthsOf } = await import('../../app/home/world/outside/landdraw.js'), mouths = mouthsOf(), land = LAND.parseLand(await FILE.openLand(FILE.HALVES.map((f) => fs.readFileSync(path.join(HOME, 'outside', f)))), mouths);
  const { uniform, vec3, vec4, float } = TSL, one = () => vec3(1, 1, 1), noon = new THREE.Vector3(0.3, 0.8, -0.5).normalize();
  const U = { toSun: uniform(noon.clone()), toSky: uniform(noon.clone()), disc: uniform(0), fogK: uniform(0), oSun: uniform(0), night: uniform(0), sunEl: uniform(0) }; for (const k of ['sunCol', 'zen', 'hor', 'horSun', 'glow', 'oAmb', 'cLit', 'cShade']) U[k] = uniform(new THREE.Color());
  const light = { lit: one, fog: (c) => vec3(c), haze: () => float(0), U, skyOf: one, shadeOf: () => vec4(1, 1, 1, 1), skin: one, sunAt: () => float(1), mouth: (name) => mouths.find((m) => m.place.name === name) || null };
  const renderer = new Proxy({}, { get: () => () => null });   // draws nothing
  const real = await KIT.openKit({ renderer, toSun: noon, uniforms: U, shadeOf: light.shadeOf, haze: light.haze });
  // the kit, and beside each mesh and material it gives the surface asked for: the material itself does not say its tint
  const wearing = (name, wear) => { const { as = name, ...o } = (wear && wear[name]) || {}; return { name, as, o }; };
  const told = (o, parts, wear) => { const names = [...new Set(parts.filter(Boolean).flatMap((p) => p.prims.map((q) => q.surface)))].sort((x, y) => y.length - x.length);
    o.traverse((m) => { if (!m.isMesh) return; const s = names.find((n) => m.name.endsWith(`-${n}`)); if (s) m.userData.wears = wearing(s, wear); }); return o; };
  const kit = { ...real, one: (part, o = {}) => told(real.one(part, o), [part, o.far], o.wear), many: (part, places, o = {}) => told(real.many(part, places, o), [part, o.far], o.wear),
    surface: (as, o = {}) => { const m = real.surface(as, o); m.userData.wears = { name: as, as, o }; return m; }, apron: (as, o) => { const m = real.apron(as, o); m.userData.wears = { name: as, as, o: {} }; return m; } };
  const water = () => { const m = new THREE.MeshBasicNodeMaterial(); m.name = 'water'; return m; };
  return { THREE, TSL, PLAN, WELL: await import('../../app/home/world/areas/well/sums.js'), THIN, ROWS, GLASS, land, light, renderer, kit, water, sun: () => ({ dir: noon.clone(), el: 50, night: 0 }) };
}

// ---- one place, built and stood where it belongs. Its far side is read first: the near one, once asked for, stays in the group ----
async function build(name, { panes = false } = {}) {
  const W = await openWorld(), { THREE, TSL, PLAN, land, light, renderer, kit, water, sun } = W, place = PLAN.AREAS[name]; if (!place) throw new Error(`worldplace: no place "${name}" (${PLAN.NAMES.join(' ')})`);
  const ctx = { THREE, TSL, renderer, scene: new THREE.Scene(), light, water, sun, breathe: async () => {}, alive: () => true, others: {}, rooms: { [name]: new THREE.Group() }, dropPlant() {}, cast() {},
    land: { at: land.at, normalAt: land.normalAt, floorAt: land.floorAt, local: (p) => { const h = p.heading * Math.PI / 180, c = Math.cos(h), n = Math.sin(h); return (x, z) => land.floorAt(p.x + x * n + z * c, p.z - x * c + z * n) - p.y; } } };
  const r = await (await import(`../../app/home/world/areas/${name}/index.js`)).build(ctx, place, kit), g = r.group, swap = r.swap || place.swap, f = place.footprint;
  g.position.set(place.x, place.y, place.z); g.rotation.set(0, PLAN.yawOf(place), 0); g.updateMatrixWorld(true); if (r.setSun) r.setSun(sun());
  const middle = new THREE.Vector3(f.cx || 0, 0, f.cz || 0).applyMatrix4(g.matrixWorld), home = Math.hypot(middle.x, middle.z) || 1, out = 1.2 * swap, table = {}, leftOut = [];
  // an eye that sees all round it: whatever chooses by what is in view leaves nothing out
  const eye = new THREE.OrthographicCamera(-2e4, 2e4, 2e4, -2e4, -2e4, 2e4); eye.fov = 50; eye.updateProjectionMatrix();
  const look = (x, y, z) => { eye.position.set(x, y, z); eye.lookAt(x, y, z - 1); eye.updateMatrixWorld(true); if (r.tick) for (let i = 0; i < 9; i++) r.tick(0.016, { camera: eye, dist: eye.position.distanceTo(middle), sun: sun() }); };   // 9: some show all they have for the first few frames
  const side = (far) => { g.updateMatrixWorld(true); return drawsOf(W, g, { name, far, d: out, panes, table, leftOut }); };
  if (r.far) { g.add(r.far); r.far.visible = true; } look(middle.x - middle.x / home * out, middle.y + 30, middle.z - middle.z / home * out); const far = side(true); if (r.far) r.far.removeFromParent();
  const n = typeof r.near === 'function' ? await r.near() : r.near; if (n && n !== g) { if (!n.parent) g.add(n); n.visible = true; if (r.setSun) r.setSun(sun()); }
  look(middle.x, middle.y + 2, middle.z); const near = side(false);
  return { name, swap, middle: middle.toArray(), near, far, materials: table, leftOut };
}

// ---- which meshes of a group are drawn, where, and in what. A draw: { shape, runs: [{ at: [Matrix4], pick: [triangles] or null, key }], what, both, clear } ----
// A part of the kit's is told by what it wears, not by its name: a steam house is no steam and a water tank no water. (At the dam and on the farms only the water has no name at all: aqueduct/water.js gives it none)
const GLOW =/glow|beam|halo|steam|smoke|flare|lamps?-light|-lamps$|-air$|beacon|lamp-pools|^farm-rooms$/i, WET = /water|-fall$|^cliffs-pool$|^dam-lake/i, PANE = /(^|-)(glass|panes?|windows?)$/i, NOT_PANE = /^(heliostat|solarfarm-glass|solar-glass)/;
// of those, in the whole world (worldwhole.js), only this is no thing one could touch: lit air and vapour, and cards that turn to the eye. Lamp glass, lit signs and beacons are solid, in the lamps' warm colour
const AIR = /beam|halo-(air|wet|brush|spill)|steam|smoke|flare|-air$|lamp-pools/i, WARM = [1, 0.66, 0.33], CARD = 2;   // CARD: triangles
// what a mesh wears of the kit: what its material was asked for as, or the mesh itself, unless the place has since put a named material of its own on it
function groundUnder({ THREE }, o) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const m = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld); if (o.isInstancedMesh && o.count) { const q = new THREE.Matrix4(); o.getMatrixAt(0, q); m.copy(g.boundingSphere.center).applyMatrix4(q).applyMatrix4(o.matrixWorld); } return SKIN.leanAt(m.x, m.z); }
const wearsOf = (W, o, m) => (W.told && W.told(m)) || m.userData.wears || (!m.name || /^kit-/.test(m.name) ? o.userData.wears : null);
// userData.reach: m, on a thing the hub draws no farther than that (walls and tyres beside a track)
const reachOf = (o) => { let a = o; while (a && !a.userData.reach) a = a.parent; return a ? a.userData.reach : undefined; };
function drawsOf(W, group, { name: place = '', far = false, d = 1500, panes = false, wet = false, from: seenFrom = 0, table = {}, leftOut = [] } = {}) {
  const { THREE } = W, out = [], plainName = (s) => s.replace(/^kit-/, '');
  const drop = (what, why, tris) => { const k = `${what}|${why}`; let e = leftOut.find((q) => q.k === k); if (!e) leftOut.push(e = Object.defineProperty({ what, why, triangles: 0 }, 'k', { value: k })); e.triangles = Math.max(e.triangles, tris); };
  const keyOf = (o, m, both, clear) => {
    const wears = wearsOf(W, o, m), tail = o.name.slice(o.name.lastIndexOf('-') + 1); let key, colour, from; const known = (k) => READ.find(([re]) => re.test(k));
    if (wears && wears.name === 'mesh') key = 'wire';
    else if (place === 'grandstand' && /^bay/.test(o.name) && /^(sandstone|rockpale|rockdark)$/.test(tail)) key = 'bay-rock';
    else if (place === 'grandstand' && /^bay/.test(o.name) && tail === 'timber') key = 'bay-timber';
    else if (wears) { // a sand apron has the bare land's own colour and not the scan's (kit/surface.js); what has a share of its place's ground (`local`) is asked for in its middle
      const tint = wears.o.tint || [1, 1, 1], own = wears.o.edge && wears.as === 'sand' ? SKIN.SAND : wears.o.colour || looksOf()[wears.as], ground = wears.o.local ? groundUnder(W, o).map((v) => 1 + (v - 1) * wears.o.local) : [1, 1, 1]; colour = own.map((v, i) => +(v * tint[i] * ground[i]).toFixed(4)); from = `kit/surface.js ${wears.as}${wears.o.colour ? ', the colour the place gives it' : ''}${wears.o.tint ? ', times the place\'s tint' : ''}`; key = `${wears.as}-${hex(colour)}`; }
    else if (m.name === 'heliostat-glass' || m.name === 'heliostat-slab') key = 'heliostat';
    else key = m.name ? plainName(m.name) : known(o.name) ? o.name : `${place}:${o.name.includes('-') ? tail : o.name || 'unnamed'}`;
    const mark = `${both ? '+both' : ''}${clear ? '+clear' : ''}`;
    const tell = (k) => { const full = k + mark; if (!table[full]) { const q = known(k); table[full] = colour ? { colour, from } : q ? { colour: q[1], from: q[2] } : { colour: 'unknown', from: `${o.name || m.name || 'a mesh with no name'}: its shader says no one colour` }; } return full; };
    return { key, tell }; };
  // a colour somebody named for it (worldwhole.js named), unless the list here knows better
  const nameOf = (own, both, clear, o, m) => { const k = keyOf(o, m, both, clear); if (own.is) k.key = own.is; if (k.key === 'heliostat' || READ.some(([re, c]) => Array.isArray(c) && re.test(k.key))) return k; const full = `named-${hex(own.colour)}${both ? '+both' : ''}${clear ? '+clear' : ''}`; return { key: k.key, tell: (n) => { if (n !== k.key && READ.some(([re, c]) => Array.isArray(c) && re.test(n))) return k.tell(n); table[full] = table[full] || { colour: own.colour, from: own.from }; return full; } }; };
  const nearMirrors = new Set(); if (!far) group.traverse((o) => { const a = o.isInstancedMesh && o.geometry.attributes.aMir; if (a && /^heliostat(-plain)?-(?!grass|stones)/.test(o.name)) for (let i = 0, q = new THREE.Matrix4(); i < o.count; i++) { o.getMatrixAt(i, q); if (q.determinant() !== 0) nearMirrors.add(a.getZ(i)); } });   // (a list with none in it still has one, of no size, with the number of whichever mirror was in it last)
  const take = (o) => {
    if (W.yards && YARD.atRoad(o)) return;   // it goes over with the roads
    const g = o.geometry, m = Array.isArray(o.material) ? o.material[0] : o.material, many = g.isInstancedBufferGeometry, count = o.isInstancedMesh ? o.count : many ? g.instanceCount : 1, what = `${place ? `${place}: ` : ''}${o.name || m.name || 'a piece'}`;
    if (!g.attributes.position || !count) return; const wears = wearsOf(W, o, m), names = wears ? [m.name || ''] : [o.name, m.name || ''], tris = Math.floor((g.index ? g.index.count : g.attributes.position.count) / 3) * count; let water = false;
    const softly = m.blending === THREE.CustomBlending && m.blendSrc === THREE.OneFactor && m.blendDst === THREE.OneMinusSrcAlphaFactor;
    const mark = W.told ? MARKS.idOf(o, m) : null;   // it lies on the ground and is seen through (look/marks.js)
    if (m.blending !== THREE.NormalBlending && !softly && !mark) return drop(what, m.blending === THREE.AdditiveBlending ? 'light laid over what is there' : 'shade laid over what is there', tris);
    const lit = names.some((n) => GLOW.test(n)); if (lit && (!W.told || names.some((n) => AIR.test(n)) || tris <= CARD * count)) return drop(what, 'glow or vapour', tris);
    if (names.some((n) => WET.test(n)) || (/^(dam|farms)$/.test(place) && !wears && !o.name && !m.name)) { if (!wet) return drop(what, 'water', tris); water = true; }
    const own = lit && !wears ? { colour: WARM, from: 'the lamps\' warm white', is: 'lampglass' } : !wears && !water && W.named ? W.named(place, o, m) : null; if (own && own.water) water = true;
    if (!panes && (names.some((n) => PANE.test(n) && !NOT_PANE.test(n)) || (wears && wears.name === 'glass'))) return drop(what, 'glass', tris);
    if (many && !g.attributes.aTab) return drop(what, 'stood round the eye by its own shader', tris); if (o.name === 'tracker-sheet') return drop(what, 'a picture of rows seen from high up', tris);
    const both = m.side === THREE.DoubleSide, clear = !!m.transparent, { key, tell } = water ? { key: 'water', tell: () => { table.water = table.water || { colour: WATER, from: 'the deep colour of outside/desert.js water, with some sky in it' }; return 'water'; } } : own && !leafHue(g) ? nameOf(own, both, clear, o, m) : keyOf(o, m, both, clear), ribbon = o.name === 'small-roads' ? ribboned(g, W.WELL, far) : null, shape = ribbon ? ribbon.shape : seenFrom ? apart(g, shapeOf(W, g, seenFrom), seenFrom) : far ? shapeOf(W, g, d) : apart(g, shapeOf(W, g, 0)), runs = [], baked = W.told && !water && BAKED.isBaked(o); if (!shape.tris) return;
    const at = []; if (o.isInstancedMesh) for (let i = 0; i < count; i++) { if (nearMirrors.size && /^heliostats-(slabs|posts)$/.test(o.name) && nearMirrors.has(i)) continue; const q = new THREE.Matrix4(); o.getMatrixAt(i, q); if (q.determinant() !== 0) at.push(q.premultiply(o.matrixWorld)); } else if (!many) at.push(restOf(W, o).clone());
    if (ribbon) { for (const [k, pick] of [['small-roads-tar', ribbon.tar], ['small-roads-earth', ribbon.earth]]) if (pick.length) { table[k + '+both+clear'] = { colour: SMALL_ROADS[k], from: 'well/index.js roadsOf' }; runs.push({ at, pick, key: `${k}+both+clear`, is: k }); } }
    else if (many) runs.push(...trackers(W, o, g, count, key, tell));
    else if (PRINTS.printOf(m)) { const print = PRINTS.printOf(m), on = [], off = []; for (let t = 0; t < shape.tris; t++) (!print.own || print.own(g, shape.ix[3 * t]) ? on : off).push(t); if (on.length) runs.push({ at, pick: on, key: tell(key), print, proud: print.proud ? print.proud[far ? 'far' : 'near'] : 0 }); if (off.length) runs.push({ at, pick: off, key: tell(key) }); }
    else if (key === 'heliostat') { const front = [], back = []; for (let t = 0; t < shape.tris; t++) (shape.nor[3 * shape.ix[3 * t] + 2] > 0.5 ? front : back).push(t); for (const [k, pick] of [['heliostat-mirror', front], ['heliostat-back', back]]) if (pick.length) runs.push({ at, pick, key: tell(k) }); }
    else if (baked && !o.isInstancedMesh) runs.push(...BAKED.joinedRuns(o, shape, at, table, `${both ? '+both' : ''}${clear ? '+clear' : ''}`));
    else if (baked) runs.push(...BAKED.bakedRuns(o, shape, Array.from({ length: count }, (_, i) => { const q = new THREE.Matrix4(); o.getMatrixAt(i, q); return q.determinant() ? q.premultiply(o.matrixWorld) : null; }), table, `${both ? '+both' : ''}${clear ? '+clear' : ''}`));
    else if (W.told && !water && tintedBy(g, wears)) runs.push(...tinted(g, shape, at, wears, table, `${both ? '+both' : ''}${clear ? '+clear' : ''}`));
    else if (W.told && o.isInstancedMesh && g.attributes.aLeaf && g.attributes.aLeaf.itemSize === 4) { const a = g.attributes.aLeaf, by = new Map(), off = seenFrom || (far ? d : 0), kept = off ? Math.min(count, W.THIN.countAt(count, off)) : count; for (let i = 0; i < kept; i++) { const q = new THREE.Matrix4(); o.getMatrixAt(i, q); if (off) grownAbout(W, q, g.attributes.aSeat, i, off); if (q.determinant() === 0) continue; const c = LEAF.cellOf(a.getX(i), a.getY(i), a.getZ(i)); if (!by.has(c)) by.set(c, []); by.get(c).push(q.premultiply(o.matrixWorld)); } for (const [leafCut, l] of by) runs.push({ at: l, pick: null, key: tell(key), leafCut }); }
    else if (W.told && !water && g.attributes.aStone) runs.push(...marbles(g, shape, at, table));
    else runs.push({ at, pick: null, key: tell(key) });
    if (W.told && !shape.hue) { const hue = GREEN.hueOf(o, g); if (hue) shape.hue = hue; }
    const inside = WINDOWS.litOf(m); if (inside) for (const q of runs) q.lit = inside;
    if (wears && wears.soiled && !water) for (const q of runs) if (!q.soiled) q.soiled = wears.soiled[0];
    for (const q of runs) if (!q.is) q.is = q.key.startsWith('named-') ? key : q.key.replace(/\+(both|clear)/g, '');
    out.push({ shape, runs: runs.filter((q) => q.at.length), what, both, clear, leafy: g.userData.leaves > 0, reach: reachOf(o), ...(mark ? { mark, told: MARKS.toldOf(mark, g) } : {}), sheet: !!(m.polygonOffset || (m.transparent && !m.depthWrite)), order: o.renderOrder }); };
  const walk = (o, chosen = false) => {
    if (!o.visible && !chosen) return;
    if (o.isLOD) { if (o.levels.length) walk(o.levels[seenFrom ? Math.max(0, o.levels.findLastIndex((l) => l.distance <= seenFrom)) : far ? o.levels.length - 1 : 0].object, true); return; }
    if (o.isSprite) drop(`${place}: ${o.name || o.material.name || 'a card'}`, 'glow or vapour', 2); else if (o.isLine) drop(`${place}: ${o.name || o.material.name || 'lines'}`, 'lines, which have no face', 0); else if (o.isMesh) take(o);
    for (const c of o.children) walk(c); };
  group.updateMatrixWorld(true); walk(group); return out;
}

// what turns or swings is read as it stands at rest, or two readings of it would differ by the moment they were made. userData.moves: { axle, rate, sway } on the thing that moves, in its parent's own directions;
// userData.thick: m, for a line the hub draws thicker the farther the eye is
function restOf({ THREE }, o) {
  let a = o; while (a && !a.userData.moves) a = a.parent; if (!a) return o.matrixWorld; const M = new THREE.Matrix4().makeTranslation(a.position).multiply(a.matrixWorld.clone().invert()).multiply(o.matrixWorld); if (a.parent) M.premultiply(a.parent.matrixWorld);
  const { thick } = o.userData; return thick ? M.multiply(new THREE.Matrix4().makeScale(thick / o.scale.x, 1, thick / o.scale.z)) : M;
}

// a shape that carries its colour from point to point: which of its material's skins a face wears and what that skin's colour is times (kit/surface.js surfaces, aSkin), or a leaf's own (aLeaf).
// Told apart in steps of STEPS of a colour's size, a run of triangles for each
const STEPS = 12, WATER = [0.05, 0.1, 0.1];
const toneOf = (g) => (g.attributes.tone && g.attributes.tone.itemSize === 3 ? g.attributes.tone : null);   // painted things that move (areas/stops/town_more.js live); a town house has four numbers by that name, for a formula of its own (look/houses.js)
const tintedBy = (g, wears) => (wears && wears.skins && g.attributes.aSkin) || leafHue(g) || toneOf(g);
const leafHue = (g) => (g.attributes.aLeaf && g.attributes.aLeaf.itemSize === 3 ? g.attributes.aLeaf : null);   // (the hub's garden has four numbers by that name, and no colour in them)
function tinted(g, shape, at, wears, table, mark) {
  const skin = wears && wears.skins && g.attributes.aSkin, a = skin || leafHue(g) || toneOf(g), by = new Map(), is = new Map(), dirt = new Map(), near = (v) => Math.round(srgb(v) / STEPS) * STEPS / 255, back = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  for (let t = 0; t < shape.tris; t++) { const v = shape.ix[3 * t], own = skin ? wears.skins[Math.min(wears.skins.length - 1, Math.max(0, Math.round(a.getW(v))))] : [1, 1, 1], c = [0, 1, 2].map((k) => +back(near(own[k] * a.getComponent(v, k))).toFixed(4)), key = `tinted-${hex(c)}${mark}`; if (!by.has(key)) { by.set(key, []); table[key] = table[key] || { colour: c, from: 'the shape itself' }; } by.get(key).push(t); if (skin && wears.soiled && !dirt.has(key)) dirt.set(key, wears.soiled[Math.min(wears.soiled.length - 1, Math.max(0, Math.round(a.getW(v))))]); if (!is.has(key)) is.set(key, skin ? wears.surfaces[Math.min(wears.surfaces.length - 1, Math.max(0, Math.round(a.getW(v))))] : a === g.attributes.tone ? 'painted' : 'plant'); }
  return [...by].map(([key, pick]) => ({ at, pick, key, is: is.get(key), ...(dirt.has(key) ? { soiled: dirt.get(key) } : {}) }));
}

// the ring over the drive is cut from several marbles in one mesh, and a point says which (roadside/ring/marble.js KIND): white, cut, black, the road's, and the three cars' own. Each colour: its stone with a part of its veins
const MARBLE = [[0.72, 0.72, 0.72], [0.68, 0.68, 0.68], [0.03, 0.03, 0.032], [0.72, 0.72, 0.72], [0.28, 0.08, 0.07], [0.57, 0.36, 0.12], [0.18, 0.4, 0.47]];
const marbleOf = (kind) => { const k = Math.min(MARBLE.length - 1, Math.max(0, Math.round(kind))); return { key: `marble-${k}`, colour: MARBLE[k], from: 'roadside/ring/marble.js' }; };
function marbles(g, { ix, tris }, at, table) { const a = g.attributes.aStone, by = new Map(); for (let t = 0; t < tris; t++) { const { key, colour, from } = marbleOf(a.getX(ix[3 * t])); if (!by.has(key)) { by.set(key, []); table[key] = { colour, from }; } by.get(key).push(t); } return [...by].map(([key, pick]) => ({ at, pick, key, is: key })); }

// the solar farm's tables: aTab says where each stands and how it is turned, aPart what turns with it and what it is made of (solarfarm/glass.js)
function trackers({ THREE, ROWS: { A, B, HELD, LAG, STOW, tiltOf }, GLASS: { KIND, STATE }, sun }, o, g, count, key, tell) {
  const tab = g.attributes.aTab, part = g.attributes.aPart, ix = g.index, kinds = Object.entries(KIND), metal = /metal$/.test(key), s = sun(), tilt = tiltOf(s.dir, s.el), stand = [], turned = [], by = new Map();
  for (let i = 0; i < count; i++) { const state = Math.floor(tab.getW(i) / STATE), m = new THREE.Matrix4().set(A[0], 0, B[0], tab.getX(i), 0, 1, 0, tab.getY(i), A[1], 0, B[1], tab.getZ(i), 0, 0, 0, 1).premultiply(o.matrixWorld); stand.push(m); turned.push(m.clone().multiply(new THREE.Matrix4().makeRotationX([tilt, HELD, LAG, STOW][state]))); }
  for (let t = 0; t < ix.count / 3; t++) { const v = ix.getX(3 * t), turns = part.getX(v) > 0.5, k = metal ? `${key}-${kinds.find(([, n]) => n === part.getY(v))[0]}` : key, id = `${k}|${turns}`; if (!by.has(id)) by.set(id, { at: turns ? turned : stand, pick: [], key: tell(k) }); by.get(id).pick.push(t); }
  return [...by.values()];
}

// a geometry laid out plainly: { pos, nor, uv, ix, tris, made }. A plant's leaves are thinned and grown for the distance d as the kit does it (kit/thin.js, kit/green.js)
const shapes = new WeakMap();
// a piece joined from many that stand past a distance has their far version in it, which near by only its shader puts away (kit/pack.js handedOver, aHome's fourth number): read from near, where the near ones stand, it is left out
// (from: so far off is the eye, and what is handed over by then is there)
const alone = new Map();
function apart(g, shape, from = 0) {
  const home = g.attributes.aHome; if (!home) return shape; if (from) { const ix = []; for (let t = 0; t < shape.tris; t++) if (!(home.getW(shape.ix[3 * t]) > from)) ix.push(shape.ix[3 * t], shape.ix[3 * t + 1], shape.ix[3 * t + 2]); return ix.length === shape.ix.length ? shape : { ...shape, ix: Uint32Array.from(ix), tris: ix.length / 3, wood: 0 }; } if (alone.has(g)) return alone.get(g);
  const ix = []; for (let t = 0; t < shape.tris; t++) { const v = [shape.ix[3 * t], shape.ix[3 * t + 1], shape.ix[3 * t + 2]]; if (!(home.getW(v[0]) > 0)) ix.push(...v); } const s = ix.length === shape.ix.length ? shape : { ...shape, ix: Uint32Array.from(ix), tris: ix.length / 3, wood: 0 }; if (shape.wood && s !== shape) for (let t = 0; t < shape.wood; t++) if (!(home.getW(shape.ix[3 * t]) > 0 || home.getW(shape.ix[3 * t + 1]) > 0 || home.getW(shape.ix[3 * t + 2]) > 0)) s.wood++; alone.set(g, s); return s;
}
// the i-th leaf of a list of leaves, as large as the hub draws it so far off, about its own middle (hub/garden_leaf.js aSeat: where that is, and its place in the order)
function grownAbout({ THREE, THIN }, q, seat, i, off) {
  const s = THIN.sizeAt(off, seat.getW(i)), [x, y, z] = [seat.getX(i), seat.getY(i), seat.getZ(i)]; return q.premultiply(new THREE.Matrix4().set(s, 0, 0, x * (1 - s), 0, s, 0, y * (1 - s), 0, 0, s, z * (1 - s), 0, 0, 0, 1));
}
function shapeOf({ THIN }, g, d) {
  const leafed = g.userData.leaves > 0 && g.attributes.aLeafAt && d > 0, k = leafed ? d : 0; let kept = shapes.get(g); if (!kept) shapes.set(g, kept = new Map()); if (kept.has(k)) return kept.get(k);
  const read = (a, n) => { const f = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) f[i * n + c] = a.getComponent(i, c); return f; };
  const P = g.attributes.position, pos = read(P, 3), nv = P.count; let ix = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: nv - nv % 3 }, (_, i) => i);
  if (leafed) { const at = g.attributes.aLeafAt, to = g.attributes.aLeafIn; ix = ix.slice(0, 3 * (g.userData.wood + THIN.countAt(g.userData.leaves, d)));
    for (const v of ix) { const rank = at.getW(v); if (rank < 0) continue; const s = THIN.sizeAt(d, rank), pull = Math.max(0, Math.min(1, to.getW(v) * (s - 1))); for (let c = 0; c < 3; c++) { const m = at.getComponent(v, c); pos[3 * v + c] = m + (pos[3 * v + c] - m) * s + to.getComponent(v, c) * pull; } } }
  const own = g.attributes.aNor, N = g.attributes.normal || (own && own.itemSize === 4 && own.count === nv ? own : null), made = !N, nor = made ? facesOf(pos, ix) : read(N, 3);   // aNor, four numbers a point: the land's own, large and small (outside/landsmall.js): with ones worked out here a tile's edge would lean toward its skirt
  let uv;
  if (g.attributes.uv) uv = read(g.attributes.uv, 2); else { uv = new Float32Array(nv * 2); for (let i = 0; i < nv; i++) { const [nx, ny, nz] = [nor[3 * i], nor[3 * i + 1], nor[3 * i + 2]], [x, y, z] = [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]], [ax, ay, az] = [nx, ny, nz].map(Math.abs); uv.set(ay >= ax && ay >= az ? [x, -z] : ax >= az ? [-z * Math.sign(nx), y] : [x * Math.sign(nz), y], 2 * i); } }   // in metres, laid on from six sides, as kit/place.js geo() does
  const s = { pos, nor, uv, ix, tris: ix.length / 3, made, wood: g.userData.wood || 0, ...rubOf(g), ...(g.attributes.aOwnY ? { ownY: read(g.attributes.aOwnY, 1) } : {}), ...(g.userData.copies ? { copies: g.userData.copies } : {}) }; if (g.attributes.aLap && g.attributes.aWear) { s.lap = read(g.attributes.aLap, 4); s.wear = read(g.attributes.aWear, 4); } if (g.attributes.tone && g.attributes.color) { s.homeL = read(g.attributes.color, 4); s.homeT = read(g.attributes.tone, 4); } else if (g.attributes.aLot && g.attributes.color) { s.homeL = read(g.attributes.color, 4); s.homeT = read(g.attributes.aLot, 4); } kept.set(k, s); return s;
}
function rubOf(g) { const c = g.attributes.color; if (!c || c.itemSize !== 4) return {}; let any = false; const rub = new Float32Array(c.count); for (let i = 0; i < c.count; i++) if ((rub[i] = c.getY(i)) > RUBBED) any = true; return any ? { rub } : {}; }
function cross(p, a, b, c) { const x1 = p[b] - p[a], y1 = p[b + 1] - p[a + 1], z1 = p[b + 2] - p[a + 2], x2 = p[c] - p[a], y2 = p[c + 1] - p[a + 1], z2 = p[c + 2] - p[a + 2]; return [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2]; }
function facesOf(pos, ix) { const n = new Float32Array(pos.length); for (let t = 0; t < ix.length; t += 3) { const q = cross(pos, 3 * ix[t], 3 * ix[t + 1], 3 * ix[t + 2]); for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) n[3 * ix[t + k] + c] += q[c]; } return n; }

// ---- a draw's runs as pieces, every instance stood in the world ----
// THE SMALL DESERT'S ROADS (areas/well/index.js roadsOf) are a line with no width until its shader gives it one: the road's own, and never less than about a dot from where the eye stands. Here they get it for good, for an eye
// SEEN metres off, and what the shader leaves away outside the small desert and in its open middle goes. -> a shape as shapeOf's, and which of its triangles are paved and which are earth
const SEEN = { near: 70, far: 250 }, DOT_AT = 0.0009, RISE = 0.3;   // m; a dot's half width for each metre off; how high the shader lays them at the least, in the large desert's metres
const SMALL_ROADS = { 'small-roads-tar': [0.085, 0.078, 0.074], 'small-roads-earth': [0.5, 0.33, 0.22] };
function ribboned(g, { SCALE, IN, OPEN }, far) {
  const P = g.attributes.position, S = g.attributes.aSide, n = P.count, least = (far ? SEEN.far : SEEN.near) * SCALE * DOT_AT, pos = new Float32Array(3 * n), nor = new Float32Array(3 * n), uv = new Float32Array(2 * n), ix = [], tar = [], earth = [], from = g.index.array;
  for (let i = 0; i < n; i++) { const half = Math.max(S.getZ(i), least), x = P.getX(i) + S.getX(i) * half, z = P.getZ(i) + S.getY(i) * half; pos.set([x, P.getY(i) + RISE, z], 3 * i); nor[3 * i + 1] = 1; uv.set([x, -z], 2 * i); }
  const inside = (i) => { const r = Math.hypot(P.getX(i), P.getZ(i)); return r <= IN * SCALE && r >= OPEN * SCALE; };
  for (let t = 0; t < from.length; t += 3) { const v = [from[t], from[t + 1], from[t + 2]]; if (!v.every(inside)) continue; (S.getW(v[0]) > 0.5 ? tar : earth).push(ix.length / 3); ix.push(...v); }
  return { shape: { pos, nor, uv, ix: Uint32Array.from(ix), tris: ix.length / 3, made: false }, tar, earth };
}

// wood and leaf in one shape are two pieces, for only leaves move in the wind (look/wind.js): a plant's first `wood` triangles, and what the farms' own uv calls wood (areas/farms/leaves.js), for of an olive the first are its trunk alone
// what the kit wears down is told apart the same way: a shape's rubbed edges are faces of their own, whose points all say so (kit/surface.js, the green of a point's four numbers)
const RUBBED = 0.45;
function edgesOf({ shape, runs, ...d }) {
  if (!shape.rub) return { ...d, shape, runs }; const out = [];
  for (const r of runs) { if (!r.soiled || !(r.soiled.wear > 0)) { out.push(r); continue; } const all = r.pick || Array.from({ length: shape.tris }, (_, t) => t), on = [], off = []; for (const t of all) ([0, 1, 2].every((k) => shape.rub[shape.ix[3 * t + k]] > RUBBED) ? on : off).push(t); if (!on.length) { out.push(r); continue; } out.push({ ...r, pick: on, edges: true }); if (off.length) out.push({ ...r, pick: off }); }
  return { ...d, shape, runs: out };
}
function woodOf({ shape, runs, ...d }) {
  const out = [];
  for (const r of runs) { const farm = (r.is || r.key).replace(/\+.*/, '') === 'farm-leaf', isWood = (t) => t < shape.wood || (farm && shape.uv[2 * shape.ix[3 * t]] <= -1); if (!shape.wood && !farm) { out.push(r); continue; } const all = r.pick || Array.from({ length: shape.tris }, (_, t) => t), stem = all.filter(isWood); if (!stem.length) out.push(r); else { out.push({ ...r, pick: stem, wood: true }); if (stem.length < all.length) out.push({ ...r, pick: all.filter((t) => !isWood(t)) }); } }
  return { ...d, shape, runs: out };
}
// stands: with it each piece that stands more than once says so: { at: its matrices, nv: points a copy, local: the points of one in its own frame } (worldshapes.js). Its copies lie one after the other
function piecesOf(draws, { stands = false } = {}) {
  const out = [];
  for (const { shape: { pos, nor, uv, ix, tris, ownY, made, lap, wear, homeL, homeT, hue, copies }, runs, what, both, clear, sheet, order, leafy, reach, mark, told } of draws.map(edgesOf).map(woodOf)) for (const { at, pick, key, is, leafCut, wood, made: own, print, proud = 0, lit, soiled, edges } of runs) {
    // only the points this run uses
    const nt = pick ? pick.length : tris, id = new Map(), local = new Uint32Array(nt * 3); for (let i = 0; i < nt * 3; i++) { const v = ix[pick ? 3 * pick[(i / 3) | 0] + i % 3 : i]; let k = id.get(v); if (k === undefined) id.set(v, k = id.size); local[i] = k; }
    const vs = [...id.keys()], nv = vs.length, n = at.length, positions = new Float32Array(3 * nv * n), normals = new Float32Array(3 * nv * n), uvs = new Float32Array(2 * nv * n), indices = new Uint32Array(3 * nt * n);
    at.forEach((m, j) => { const e = m.elements, p0 = j * nv, mirrored = m.determinant() < 0, N = m.clone().invert().transpose().elements;
      vs.forEach((v, i) => { const x = pos[3 * v], y = pos[3 * v + 1], z = pos[3 * v + 2], a = nor[3 * v], b = nor[3 * v + 1], c = nor[3 * v + 2], o = 3 * (p0 + i); let q = [N[0] * a + N[4] * b + N[8] * c, N[1] * a + N[5] * b + N[9] * c, N[2] * a + N[6] * b + N[10] * c], l = Math.hypot(...q); if (!(l > 1e-20)) { q = [0, 1, 0]; l = 1; }
        for (let k = 0; k < 3; k++) { positions[o + k] = e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k]; normals[o + k] = q[k] / l; } uvs[2 * (p0 + i)] = uv[2 * v]; uvs[2 * (p0 + i) + 1] = uv[2 * v + 1]; });
      for (let t = 0, o = 3 * nt * j; t < nt; t++, o += 3) { const [a, b, c] = [p0 + local[3 * t], p0 + local[3 * t + 1], p0 + local[3 * t + 2]]; let turn = mirrored;
        // seen from both sides, a triangle has no outside of its own: it is turned the way its normals look, and a sheet with none of its own looks up
        if (both) { const q = cross(positions, 3 * a, 3 * b, 3 * c); let s = 0; if (made) s = q[1]; else for (const v of [a, b, c]) for (let k = 0; k < 3; k++) s += q[k] * normals[3 * v + k]; turn = s < 0; }
        indices[o] = a; indices[o + 1] = turn ? c : b; indices[o + 2] = turn ? b : c; } });
    if (print) { for (let i = 0; i < uvs.length; i += 2) uvs.set(print.uv(uvs[i], uvs[i + 1]), i); if (proud) for (let i = 0; i < positions.length; i++) positions[i] += normals[i] * proud; }
    const four = (a) => { const o = new Float32Array(4 * nv * n); for (let j = 0; j < n; j++) vs.forEach((v, i) => { for (let k = 0; k < 4; k++) o[4 * (j * nv + i) + k] = a[4 * v + k]; }); return o; };
    if (both && made) for (let i = 0; i < normals.length; i += 3) if (normals[i + 1] < 0) for (let k = 0; k < 3; k++) normals[i + k] *= -1;
    const piece = { positions, normals, uvs, indices, materialKey: key, is, what, both, clear, sheet: sheet && !print, order, leafy, ...(reach ? { reach } : {}), ...(wood ? { wood } : {}), ...(soiled ? { soiled, up: Float32Array.from({ length: nv * n }, (_, i) => (ownY ? ownY[vs[i % nv]] : pos[3 * vs[i % nv] + 1]) - soiled.base) } : {}), ...(edges ? { edges } : {}), ...(print ? { print } : {}), ...(lit ? { lit } : {}), ...(lap ? { lap: four(lap), wear: four(wear) } : {}), ...(homeL ? { homeL: four(homeL), homeT: four(homeT) } : {}), ...(hue ? { hue: four(hue) } : {}), ...(mark ? { mark, told: told && four(told) } : {}), ...(leafCut === undefined ? {} : { leafCut }), ...(own ? { made: own } : {}), ...(stands && (n > 1 || own) ? { stands: { at, nv, local: Float32Array.from({ length: 3 * nv }, (_, i) => pos[3 * vs[(i / 3) | 0] + i % 3]) } } : {}) }; out.push(...(stands && n === 1 && copies && !own ? relisted(piece, vs, copies, at[0]) : [piece])); }
  return out;
}

// a piece the kit joined from many copies (kit/pack.js joinRows), told apart again: those of one shape as one piece that says where they stand, and what is left
function relisted(p, vs, copies, world) {
  const from = [0]; for (const c of copies) from.push(from[from.length - 1] + c.of.attributes.position.count); const copyOf = (v) => { let a = 0, b = copies.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (from[m] <= v) a = m; else b = m - 1; } return a; };
  const I = p.indices, own = new Map(); for (let t = 0; t < I.length; t += 3) { const k = copyOf(vs[I[t]]); if (!own.has(k)) own.set(k, []); own.get(k).push(t); }
  const alike = new Map(); for (const [k, list] of own) { const { of } = copies[k]; if (!alike.has(of)) alike.set(of, new Map()); const h = list.map((t) => `${vs[I[t]] - from[k]},${vs[I[t + 1]] - from[k]},${vs[I[t + 2]] - from[k]}`).join(); if (!alike.get(of).has(h)) alike.get(of).set(h, []); alike.get(of).get(h).push([k, list]); }
  const out = [], rest = [], more = ['lap', 'wear', 'homeL', 'homeT', 'hue', 'told'].filter((k) => p[k]);
  for (const [of, by] of alike) for (const same of by.values()) { if (same.length < 2) { for (const [, l] of same) for (const t of l) rest.push(t); continue; }
    const n = same.length, nt = same[0][1].length, [k0, l0] = same[0], ids = new Map(); for (const t of l0) for (let c = 0; c < 3; c++) { const v = vs[I[t + c]] - from[k0]; if (!ids.has(v)) ids.set(v, ids.size); } const nv = ids.size, indices = new Uint32Array(3 * nt * n), pick = new Uint32Array(nv * n);
    same.forEach(([k, l], j) => l.forEach((t, i) => { for (let c = 0; c < 3; c++) { const q = I[t + c], id = ids.get(vs[q] - from[k]); indices[3 * (j * nt + i) + c] = j * nv + id; pick[j * nv + id] = q; } })); const take = (a, w) => { const o = new Float32Array(w * pick.length); for (let i = 0; i < pick.length; i++) for (let c = 0; c < w; c++) o[w * i + c] = a[w * pick[i] + c]; return o; }, P = of.attributes.position, local = new Float32Array(3 * nv); for (const [v, id] of ids) local.set([P.getX(v), P.getY(v), P.getZ(v)], 3 * id);
    out.push({ ...p, positions: take(p.positions, 3), normals: take(p.normals, 3), uvs: take(p.uvs, 2), indices, ...Object.fromEntries(more.map((k) => [k, take(p[k], 4)])), stands: { at: same.map(([k]) => copies[k].M.clone().premultiply(world)), nv, local } }); }
  if (rest.length) out.push({ ...p, indices: Uint32Array.from(rest.sort((a, b) => a - b).flatMap((t) => [I[t], I[t + 1], I[t + 2]])) }); return out;
}

async function openPlace(name, opts = {}) { const { near, far, ...r } = await build(name, opts); return { ...r, near: piecesOf(near), far: piecesOf(far) }; }

function sumOf(draws) {
  const keys = new Set(), s = { meshes: draws.length, materials: 0, triangles: 0, points: 0, instances: 0 };
  for (const { shape, runs } of draws) { s.instances += Math.max(...runs.map((r) => r.at.length), 0); for (const { at, pick, key } of runs) { keys.add(key); const ix = pick ? pick.flatMap((t) => [shape.ix[3 * t], shape.ix[3 * t + 1], shape.ix[3 * t + 2]]) : shape.ix; s.triangles += ix.length / 3 * at.length; s.points += new Set(ix).size * at.length; } }
  s.materials = keys.size; s.keys = [...keys]; return s;
}
// each: called with a place's draws and its counts, before they are let go
async function countPlaces({ names = null, each = null } = {}) {
  const { PLAN } = await openWorld(), out = [];
  for (const name of names || PLAN.NAMES) { const r = await build(name), row = { name, swap: r.swap, near: sumOf(r.near), far: r.far.length ? sumOf(r.far) : null }; if (each) await each(r, row); out.push(row); }
  return out;
}

// ---- joined: by material, by ground cell (a triangle goes by its middle), and cut where a mesh is full ----
function meshesOf(pieces, { limit = LIMIT, cell = Infinity, palette = null } = {}) {
  if (!(limit >= 3 && limit <= 65535)) throw new Error(`worldplace: a limit of ${limit} points (3 to 65535)`); if (!(cell > 0)) throw new Error(`worldplace: a cell of ${cell} m`);
  const groups = new Map(), out = [];
  for (const p of pieces) { const P = p.positions, I = p.indices, spot = palette && palette.at[p.materialKey], key = spot ? `palette${p.both ? '+both' : ''}` : p.materialKey;
    const inOne = new Map(), put = (id, t) => { let l = inOne.get(id); if (!l) { inOne.set(id, l = []); let g = groups.get(id); if (!g) groups.set(id, g = { key, both: !!p.both, clear: !!p.clear, cell: id.slice(key.length + 1), parts: [] }); g.parts.push({ p, spot, list: l }); } l.push(t); };
    for (let t = 0; t < I.length; t += 3) put(cell === Infinity ? `${key}|` : `${key}|${[0, 2].map((k) => Math.floor((P[3 * I[t] + k] + P[3 * I[t + 1] + k] + P[3 * I[t + 2] + k]) / 3 / cell)).join(',')}`, t); }
  for (const g of groups.values()) {
    let m = null; const close = () => { if (m && m.ix.length) out.push({ positions: new Float32Array(m.p), normals: new Float32Array(m.n), uvs: new Float32Array(m.u), indices: new Uint16Array(m.ix), materialKey: g.key, what: `${g.key}${g.cell ? ` at ${g.cell}` : ''}`, both: g.both, clear: g.clear }); m = { p: [], n: [], u: [], ix: [], count: 0 }; }; close();
    for (const { p, spot, list } of g.parts) { let id = new Map(); const I = p.indices;
      for (const t of list) { const v = [I[t], I[t + 1], I[t + 2]], fresh = new Set(v.filter((q) => !id.has(q))).size; if (m.count + fresh > limit) { close(); id = new Map(); }
        for (const q of v) { let k = id.get(q); if (k === undefined) { k = m.count++; id.set(q, k); for (let c = 0; c < 3; c++) { m.p.push(p.positions[3 * q + c]); m.n.push(p.normals[3 * q + c]); } if (spot) m.u.push(spot[0], spot[1]); else m.u.push(p.uvs[2 * q], p.uvs[2 * q + 1]); } m.ix.push(k); } } }
    close(); }
  return out;
}

// one small picture for all the plain colours: a square of 8 x 8 texels each, read in its middle. pixels: RGB, sRGB, the top row first; at: uv, v = 0 at the bottom.
// What is unknown, or has holes of its own, is not in it. The smaller copies of the picture (mips) past the third run the squares together: keep three
function paletteOf(materials, keys = Object.keys(materials)) {
  const T = 8, list = keys.filter((k) => materials[k] && Array.isArray(materials[k].colour) && !/\+clear/.test(k)), n = 2 ** Math.ceil(Math.log2(Math.max(1, Math.ceil(Math.sqrt(list.length))))), size = n * T, pixels = new Uint8Array(size * size * 3), at = {};
  list.forEach((k, i) => { const cx = i % n, cy = Math.floor(i / n), c = materials[k].colour.map(srgb); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) pixels.set(c, 3 * ((cy * T + y) * size + cx * T + x)); at[k] = [(cx + 0.5) / n, 1 - (cy + 0.5) / n]; });
  return { size, pixels, at };
}

module.exports = { ribboned, shapeOf, marbleOf, marbles, looksOf, countPlaces, openPlace, meshesOf, paletteOf, openWorld, drawsOf, piecesOf, tintedBy, LIMIT };
