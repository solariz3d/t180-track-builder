// roadside-index.test.js: node --test app/test/roadside-index.test.js
// ALL THAT STANDS BESIDE THE ROADS, JOINED (app/home/world/roadside/index.js), on every road of the finished land: nothing the makers hand on is lost, each material has
// its skin, what one view may cost, and near and far never both or neither. Each rule returns what is wrong, so a fault can be planted and seen named.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const W = path.join(__dirname, '../home/world');
const THREE = require('../vendor/three/build/three.webgpu.js'), TSL = require('../vendor/three/build/three.tsl.js');
const N = require('../home/world/outside/network.js'), D = require('../home/world/outside/landdraw.js'), { JOINS } = require('../home/world/hub/roads_joins.js');
const { layLine } = require('../home/world/roadside/lay.js'), { places } = require('../home/world/roadside/place.js'), Lamps = require('../home/world/roadside/lamps.js'), Index = require('../home/world/roadside/index.js'), { SPILL } = require('../home/world/roadside/glow.js');
const MAKERS = Object.fromEntries(['rail', 'kerb', 'gutter', 'wall', 'net', 'bridge', 'bridgeshade', 'signs', 'glow', 'broken'].map((k) => [k, require(`../home/world/roadside/${k}.js`)]));

const land = require('./landfile.js').openedLand(), roads = [...N.ROADS, ...JOINS];
const none = (bad, what) => assert.deepEqual(bad.slice(0, 6), [], `${bad.length} ${what}`);
let got = null; const gathered = () => { if (!got) { const steps = Index.gather({ land, roads }); let s; do s = steps.next(); while (!s.done); got = s.value; } return got; };
// the real skins where they are in, else the plain ones: a skin for every name either way
const skins = () => { const file = path.join(W, 'roadside/skins.js'); return fs.existsSync(file) ? require(file).openSkins : Index.PLAIN; };
const NAMES = () => new Set(gathered().bags.map((b) => b.mat)), OURS = ['land', 'light', 'shade', 'halo'];
const bareMats = (names) => Object.fromEntries(names.map((k) => [k, new THREE.Material()]));
let up = null; const standing = () => up || (up = Index.stand(gathered(), bareMats([...NAMES(), 'halo'])));
const nameOf = (o) => o.name.replace(/^roadside-/, ''), triangles = (m) => m.index.length / 3;

// ---- the rules ----
// every triangle the makers make is in a bag, by material and by near, close or far; those seen from behind too are there twice
function lost({ bags }) {
  const want = {}, have = {}, add = (o, k, n) => { o[k] = (o[k] || 0) + n; }, level = (e) => e.level || (e.seen[1] === Infinity ? 'far' : e.seen[1] <= Index.CLOSE ? 'close' : 'near');
  for (const road of roads) { const line = layLine(road, { land, roads }), spots = places(line); for (const M of Object.values(MAKERS)) { const made = M.make(line, spots, { land }); for (const e of made.strips) for (const m of e.parts || [e]) { add(want, `${e.mat} ${level(e)}`, triangles(m) * (e.both && e.mat !== 'net' ? 2 : 1)); if (e.mat === 'land' && spots.lamps.length) add(want, 'light near', litOf(line, spots, m)); } for (const c of made.copies) if (c.at) add(want, `${c.mat} ${level(c)}`, triangles(c.model) * c.at.length); }
    const n = Lamps.make(line, spots).copies.length, shape = Lamps.shapes().lamp; for (const l in shape) for (const part in shape[l]) add(want, `${part} ${l}`, n * triangles(shape[l][part])); }
  for (const b of bags) for (const m of b.list) add(have, `${b.mat} ${b.level}`, triangles(m));
  return [...new Set([...Object.keys(want), ...Object.keys(have)])].filter((k) => want[k] !== have[k]).map((k) => `${k}: ${have[k] || 0} triangles of ${want[k] || 0}`);
}
// how many triangles of the ground behind a wall have a lamp near enough to light them, by the metres along of their first corner
const litOf = (line, { lamps }, m) => { let n = 0; for (let t = 0; t < m.index.length; t += 3) { const s = m.sv[2 * m.index[t]]; if (lamps.some((l) => { const d = Math.abs(l.s - s); return (line.closed ? Math.min(d, line.length - d) : d) < SPILL.reach; })) n++; } return n; };
// each mesh has as many of every number as it has points, by what the shaders ask for
const ASKED = { position: 3, normal: 3, uv: 2, aLamp: 4, aMark: 4, aNor: 4, aCover: 4, head: 4, head2: 4, aSpan: 4, aDeck: 4, aUnder: 4, aLie: 2, out: 1, corner: 2, power: 1 };
const short = (it) => it.group.children.flatMap((o) => { const A = o.geometry.attributes, n = A.position.count; return Object.keys(A).filter((k) => A[k].itemSize !== ASKED[k] || A[k].count !== n).map((k) => `${nameOf(o)}: ${k}`); });
const unclad = (names, mats) => [...names].filter((k) => !mats[k] || !mats[k].isMaterial);
// what one eye sees: draws and triangles near and far, all that three would draw
const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 20000), frustum = new THREE.Frustum(), M = new THREE.Matrix4();
function seen(it, from, to, night) {
  cam.position.set(...from); cam.lookAt(...to); cam.updateMatrixWorld(true); frustum.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); it.look(cam.position); it.night(night);
  const c = { near: [0, 0], far: [0, 0] }; for (const o of it.group.children) { if (!o.visible || (o.frustumCulled && !frustum.intersectsObject(o))) continue; const q = c[/( far|glow)$/.test(o.name) ? 'far' : 'near']; q[0]++; q[1] += Math.min(o.geometry.index.count, o.geometry.drawRange.count) / 3; } return c;
}
// from the seat, every so many metres of every road, looking on, back and to both sides; and from the hub, all round. What the nearness brings is held to the near
// ceiling, what is far to the far one
// The near ones were 24 and 250000, the far draws 8, for one road through rock. There are two now, one passing close above the other's walls and lamps, and broken rock is a material more, near and far
// The far triangles were 30000 for the two climbs; four more roads go up into the high rock now, 21 km of them, and from the flat below three stand in one view
const MOST = { near: [32, 300000], far: [12, 40000] };
let views = null; const allViews = () => { if (views) return views; views = []; for (const road of roads) { const line = layLine(road, { land, roads }); for (let s = 5; s < line.length - 5; s += 120) { const q = line.at(s), [x, z] = q.t, [u, v] = q.n; for (const [a, b] of [[x, z], [-x, -z], [u, v], [-u, -v]]) views.push([`${road.name}, ${s} m`, [q.x, q.y + 1.2, q.z], [q.x + 50 * a, q.y + 1.2, q.z + 50 * b]]); } }
  for (let k = 0; k < 24; k++) { const c = Math.cos(k * Math.PI / 12), s = Math.sin(k * Math.PI / 12); views.push([`the hub, ${15 * k}`, [70 * c, 9, 70 * s], [700 * c, 40, 700 * s]]); } return views; };
function dear(it, times = 1) { const bad = [], top = { near: [0, 0], far: [0, 0] }; for (const night of [false, true]) for (const [tag, from, to] of allViews()) { const c = seen(it, from, to, night); for (const l of ['near', 'far']) [0, 1].forEach((k) => { top[l][k] = Math.max(top[l][k], c[l][k]); if (c[l][k] * times > MOST[l][k]) bad.push(`${tag}${night ? ', by night' : ''}: ${c[l][k] * times} ${k ? 'triangles' : 'draws'} ${l}`); }); } bad.top = top; return bad; }
// wherever the eye is, a square with a far shape shows it or its near one: the far triangles listed are just those of the squares not near, and of a material that ends somewhere
// (GONE) only those within that; one on its way out may stay a twenty-fifth further, so there the count has a least and a most
function gaps(it, shut = null) {
  const bad = [], near = new Map(), far = new Map(), box = new Map(); for (const b of gathered().bags) { if (b.mat === 'light' || b.level === 'close') continue; const m = b.list.reduce((n, q) => n + triangles(q), 0); const k = `${b.mat} ${b.key}`; (b.level === 'near' ? near : far).set(k, m); if (!box.has(k)) box.set(k, new THREE.Box3()); for (const q of b.list) box.get(k).union(new THREE.Box3().setFromArray(q.position)); }
  for (const [tag, from, to] of allViews().filter((_, i) => i % 16 === 0)) { seen(it, from, to, false); if (shut) shut(it); const on = new Set(it.group.children.filter((o) => o.visible && / near$/.test(o.name)).map((o) => nameOf(o).replace(/ near$/, '')));
    for (const mat of new Set([...far.keys()].map((k) => k.split(' ')[0]))) { if (mat === 'sheet') continue; const ends = Index.GONE[mat] || Infinity; let want = 0, most = 0, listed = 0; for (const [k, n] of far) if (k.startsWith(`${mat} `) && !(near.has(k) && on.has(k))) { const d = box.get(k).distanceToPoint(new THREE.Vector3(...from)); if (d < ends) want += n; if (d < 1.04 * ends) most += n; } for (const o of it.group.children) if (o.visible && nameOf(o).startsWith(`${mat} `) && / far$/.test(o.name)) listed += o.geometry.drawRange.count / 3; if (listed < want || listed > most) bad.push(`${tag}: ${listed} far triangles of ${mat}, ${want} wanted`); } }
  return bad;
}
// the length of road a mesh is, by its own first point, against the row it says it begins at. The rounded piece where a road meets another is no strip of rows: all its points
// belong to the road's first row or its last, and it has to name one of those two
const rowsOff = (move = 0) => { const bad = []; for (const road of roads) { const line = layLine(road, { land, roads }), g = D.drawRoads({ land, roads: [road], all: roads, mat: null, dress: Index.bare }); for (const o of g.children) { const { row, across } = o.userData, p = o.geometry.attributes.position, q = line.stations[row + move], mid = (across - 1) / 2; if (o.userData.mouth) { if (o.userData.road !== road.name || across !== Infinity || (row !== 0 && row !== line.stations.length - 1)) bad.push(`${road.name}, its mouth at row ${row}`); continue; } if (o.userData.road !== road.name || !q || Math.hypot(p.getX(mid) - q.x, p.getZ(mid) - q.z) > 0.01 || p.count % across) bad.push(`${road.name}, row ${row}`); } } return bad; };

test('every triangle the makers hand on is joined into the hub, and a piece left out is found', () => { none(lost(gathered()), 'kinds'); const less = { bags: gathered().bags.filter((b) => b.mat !== 'net') }; assert.deepEqual(lost(less).map((s) => s.split(':')[0]).sort(), ['net far', 'net near']); });
// the skins ask the page for a canvas and the land's pictures; node has neither, so blank ones stand in: only the names are looked at here
const paper = () => { const ink = new Proxy({}, { get: () => () => ({ width: 0, data: new Uint8ClampedArray(4) }), set: () => true }); return { width: 1, height: 1, style: {}, getContext: () => ink, addEventListener() {}, removeEventListener() {} }; };
test('every material a piece names has a skin, and one without is refused', () => {
  const had = globalThis.document; globalThis.document = { createElement: paper, createElementNS: paper }; try {
  const blank = () => ({ c: new THREE.Texture(), n: new THREE.Texture(), mean: [1, 1, 1] }), pics = { sand: blank(), cliff: blank() };
  const basic = () => new THREE.MeshBasicNodeMaterial(), one = (P) => TSL.vec2(1, 1), light = { U: { night: TSL.uniform(0) }, lit: (c) => c, fog: (c) => c, haze: () => TSL.float(0), shadeOf: one, skyOf: (d) => d, skin: (P, n) => ({ alb: P, N: n, ao: TSL.float(1) }) };
  const made = skins()({ basic, light, pics, lamp: TSL.vec3(0), place: TSL.positionLocal }), names = [...NAMES()].filter((k) => !OURS.includes(k)); none(unclad(names, made.mats), 'without a skin'); assert.deepEqual(unclad(names, { ...made.mats, steel: undefined }), ['steel']);
  assert.throws(() => Index.stand({ bags: gathered().bags.slice(0, 1), halos: [] }, {}), /no material for/); } finally { globalThis.document = had; } });
test('every mesh has as many of each number as it has points, the glows too', () => none(short(standing()), 'numbers'));
test('no view costs more than it may, and all of it drawn twice is found', (t) => { const bad = dear(standing()); t.diagnostic(`most in one view, draws and triangles: near ${bad.top.near.map(Math.round)}, far ${bad.top.far.map(Math.round)}, in ${allViews().length} views by day and by night`); none([...bad], 'over'); assert.ok(dear(standing(), 2).length > 0); });
test('a square shows its near shapes or its far ones, never both or neither, and one hidden is found', () => { none(gaps(standing()), 'views'); assert.ok(gaps(standing(), (it) => { const o = it.group.children.find((q) => q.visible && /^roadside-steel .* near$/.test(q.name)); if (o) o.visible = false; }).length > 0); });
test('the lamps\' light and their glows are drawn by night only', () => { const it = standing(), lights = it.group.children.filter((o) => /^roadside-(light |glow)/.test(o.name)); assert.ok(lights.length > 1); it.look(new THREE.Vector3(0, 2, 0)); it.night(false); assert.ok(lights.every((o) => !o.visible)); it.night(true); assert.ok(lights.filter((o) => o.visible).length > 1); it.night(false); });
test('each length of road says which of its rows it is, and one row off is found', () => { none(rowsOff(), 'lengths'); assert.ok(rowsOff(1).length > 10); });
test('a piece that lacks a number for its points is refused', () => { const m = { position: new Float32Array(9), normal: new Float32Array(9), index: [0, 1, 2] }; assert.throws(() => Index.join([m, { ...m, normal: new Float32Array(6) }]), /without its normal/); });
