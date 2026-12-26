// export_worldwrite.test.js: node --test test/export_worldwrite.test.js. The world's roads, what stands by them and all its other things as pieces for the game (src/export/worldroads.js, worldwrite.js,
// worldwhole.js openIn): lines where the hub draws them, one road over another only once, nothing gone before what follows it is there, and nothing left out without a word.
const test = require('node:test'), assert = require('node:assert/strict');
const { roadPieces, roadPicture, sidePieces, COLUMNS, REPEAT } = require('../src/export/worldroads.js'), { stepped, hitMeshes, goesTo } = require('../src/export/worldwrite.js'), { openIn, named, listen, PageWorker } = require('../src/export/worldwhole.js');

// a straight road along z, 8 m wide, rows 3 m apart; middle: which line; give: m to the edge of another road
const strip = ({ rows = 5, middle = 1, give = 6, lines = 1, y = 2 } = {}) => { const across = [-4, 0, 4], position = [], normal = [], aRoad = [], aRank = [], aDress = [], index = [];
  for (let i = 0; i < rows; i++) for (const v of across) { position.push(-v, y, 3 * i); normal.push(0, 1, 0); aRoad.push(v, 3 * i, 4, 1000); aRank.push(0.9, 0, give, lines); aDress.push(middle, 0, 0, 0); }
  for (let i = 0; i + 1 < rows; i++) for (let q = 0; q < 2; q++) { const o = 3 * i + q; index.push(o, o + 3, o + 1, o + 1, o + 3, o + 4); }
  const f = (a, n) => [Float32Array.from(a), n]; return { lengths: [{ attributes: { position: f(position, 3), normal: f(normal, 3), aRoad: f(aRoad, 4), aRank: f(aRank, 4), aDress: f(aDress, 4) }, index: Uint32Array.from(index) }] }; };
const pic = roadPicture(), dot = (u, v) => { const x = Math.min(pic.width - 1, Math.floor(u * pic.width)), y = Math.floor((((v % 1) + 1) % 1) * pic.height), o = 4 * (y * pic.width + x); return [...pic.rgba.slice(o, o + 3)]; };
const bright = (c) => Math.max(...c), yellow = ([r, , b]) => r > 120 && b < r / 2, column = (p) => new Set(Array.from({ length: p.uvs.length / 2 }, (_, i) => COLUMNS[Math.floor(p.uvs[2 * i] * 8)]));
// what the picture shows at (v across, s along) of a road piece: its column's u, as roadPieces lays it
const shown = (p, v, s) => { const c = Math.floor(p.uvs[0] * 8), at = (x) => { for (let i = 0; i < p.uvs.length / 2; i++) if (Math.abs(-p.positions[3 * i] - x) < 1e-6) return p.uvs[2 * i]; }, a = at(-4), b = at(4); assert.ok(a >= c / 8 && b <= (c + 1) / 8); return dot(a + (b - a) * (v + 4) / 8, s / REPEAT); };

test('white lines lie 35 cm in from both edges and nowhere between them and the middle', () => { const [p] = roadPieces(strip(), { paved: true }); for (const v of [-3.65, 3.65]) assert.ok(bright(shown(p, v, 0)) > 150, `${v}`); for (const v of [-3.95, -2, 2, 3.95]) assert.ok(bright(shown(p, v, 0)) < 110, `${v}`); });
test('a broken middle line is yellow for 3 m in every 9 and tar between', () => { const [p] = roadPieces(strip(), { paved: true }); let n = 0; for (let s = 0; s < REPEAT; s += 0.1) if (yellow(shown(p, 0, s))) n++; assert.ok(Math.abs(n / 10 - 3) < 0.3, `${n / 10} m`); });
test('a double middle line leaves its middle bare', () => { const [p] = roadPieces(strip({ middle: 2 }), { paved: true }); assert.ok(yellow(shown(p, 0.16, 0)) && yellow(shown(p, -0.16, 0)) && !yellow(shown(p, 0, 0))); });
test('no lines where the rank gives none, by another road\'s edge, or on packed earth', () => { assert.deepEqual([...column(roadPieces(strip({ lines: 0 }), { paved: true })[0])], ['tar']); assert.deepEqual([...column(roadPieces(strip({ give: 0.4 }), { paved: true })[0])], ['tar']); assert.deepEqual([...column(roadPieces(strip(), { paved: false })[0])], ['earth']); });
test('a road that has given way to another is not laid twice', () => assert.deepEqual(roadPieces(strip({ give: -0.8 }), { paved: true }), []));
test('a road is lifted by what is asked and by nothing else', () => { const [a] = roadPieces(strip(), { paved: true }), [b] = roadPieces(strip(), { paved: true, lift: 0.3 }); a.positions.forEach((v, i) => assert.ok(Math.abs(b.positions[i] - v - (i % 3 === 1 ? 0.3 : 0)) < 1e-5)); });

const tri = (points, more = {}) => ({ positions: Float32Array.from(points.flat()), normals: Float32Array.from(points.flatMap(() => [0, 1, 0])), uvs: new Float32Array(2 * points.length), indices: Uint32Array.from(points.keys()), materialKey: 'k', what: 'made up', both: false, clear: false, ...more });
test('beside a road: a bag that lists its triangles in turn, and one with the land\'s own normals, come out whole; light and shade do not', () => {
  const position = Float32Array.from([0, 0, 0, 0, 0, 1, 1, 0, 0]), bag = (mat, m, level = 'near') => ({ mat, level, key: 1, list: [m] }), r = sidePieces([bag('stone', { position, normal: Float32Array.from([0, 1, 0, 0, 1, 0, 0, 1, 0]), aMark: Float32Array.from({ length: 12 }, (_, i) => (i % 4 ? 0 : 0.5)), index: null, turn: 3 }), bag('land', { position, aNor: Int8Array.from([0, 127, 0, 127, 0, 127, 0, 127, 0, 127, 0, 127]), index: Uint16Array.from([0, 1, 2]) }), bag('light', { position, index: Uint16Array.from([0, 1, 2]) }), bag('stone', { position, index: null, turn: 3 }, 'far')], 'near');
  assert.deepEqual(r.pieces.map((p) => [p.what, [...p.indices], [...p.normals.slice(0, 3)]]), [['roadside: stone', [0, 1, 2], [0, 1, 0]], ['roadside: land', [0, 1, 2], [0, 1, 0]]]); assert.ok(Math.abs(r.materials[r.pieces[0].materialKey].colour[0] - 0.235) < 1e-3, 'half as bright as its kind');
  assert.throws(() => sidePieces([bag('glue', { position, index: null, turn: 3 })], 'near'), /nothing is known of glue/); });

test('level faces are driven on and steep ones are run into; a sheet seen from both sides is driven on whichever way it was wound', () => {
  const up = [[0, 0, 0], [0, 0, 1], [1, 0, 0]], down = [[0, 0, 0], [1, 0, 0], [0, 0, 1]], wall = [[0, 0, 0], [1, 0, 0], [0, 1, 0]], names = (l) => l.map((m) => m.name);
  assert.deepEqual(names(hitMeshes('a', [tri(up), tri(wall)])), ['1ROAD_a_0', '1WALL_a_0']); assert.deepEqual(names(hitMeshes('a', [tri(down)])), ['1WALL_a_0']); assert.deepEqual(names(hitMeshes('a', [tri(down, { both: true })])), ['1ROAD_a_0']); assert.deepEqual(hitMeshes('a', []), []);
  for (const m of hitMeshes('a', [tri(up)])) assert.ok(!m.visible && !m.renderable); });

test('from no spot is a square\'s fine version gone before its coarse one is there', () => {
  const quads = []; for (let x = -960; x < 960; x += 60) for (let z = -960; z < 960; z += 60) quads.push(tri([[x, 0, z], [x, 0, z + 60], [x + 60, 0, z]])); const palette = { size: 8, pixels: new Uint8Array(192), at: { k: [0.5, 0.5] } };
  const made = stepped('S', [{ pieces: quads, cell: 240, from: 0, to: 300 }, { pieces: quads, cell: 960, from: 300, to: 20000 }], { palette, bothSides: (p) => p }), mid = (m) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; m.positions.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); }); return lo.map((v, k) => (v + hi[k]) / 2); }, fine = made.filter((m) => m.lodIn === 0), coarse = made.filter((m) => m.lodIn > 0); assert.equal(fine.length, 64); assert.equal(coarse.length, 4);
  for (let k = 0; k < 400; k++) { const eye = [1500 * Math.cos(k) * k / 400, 2, 1500 * Math.sin(k) * k / 400], far = (m) => Math.hypot(...mid(m).map((v, i) => v - eye[i])); for (const f of fine) if (far(f) >= f.lodOut) { const c = coarse.find((q) => Math.sign(mid(q)[0]) === Math.sign(mid(f)[0]) && Math.sign(mid(q)[2]) === Math.sign(mid(f)[2])); assert.ok(far(c) >= c.lodIn); } } });

test('a thing nobody has named is written, not lost', () => { assert.equal(goesTo({ name: 'something new' }).to, 'other'); assert.equal(goesTo({ name: '' }).to, 'other'); assert.equal(goesTo({ name: 'wild-creosote-0-3' }).to, 'wild'); const g = goesTo({ name: 'wild-near-grass' }); assert.equal(g.to, null); assert.ok(g.why.length > 10); });

test('the rock is open inside a mouth\'s arch and shut over it, beside it and behind it', async () => {
  const PLAN = await import('../app/home/world/areas/plan.js'), p = PLAN.AREAS.cliffs, open = openIn([{ place: p, arch: (x) => PLAN.archAt(p.opening, x) }], PLAN), at = (x, y, z) => { const [a, b] = PLAN.toWorld(p, x, z); return open(a, p.y + y, b); };
  assert.ok(at(0, 5, -3)); assert.ok(!at(0, p.opening.h + 1, -3)); assert.ok(!at(p.opening.w / 2 + 2, 5, -3)); assert.ok(!at(0, 5, -20)); assert.ok(!at(0, 0, -3), 'its floor stays'); });

test('a place that works its shape out beside the page gets the answer in node: asked before it listens, or by itself', async () => {
  const run = (code, ask) => new Promise((yes, no) => { const w = new PageWorker('data:text/javascript,' + encodeURIComponent(code)); const late = setTimeout(() => { w.terminate(); no(new Error('no answer in 5 s')); }, 5000), end = (f, v) => { clearTimeout(late); w.terminate(); f(v); }; w.onmessage = (e) => end(yes, e.data); w.onerror = (e) => end(no, e); if (ask !== undefined) w.postMessage(ask); });
  assert.equal(await run('await new Promise((r) => setTimeout(r, 150)); self.onmessage = (e) => self.postMessage(e.data * 2);', 21), 42); assert.equal(await run('self.postMessage("done");'), 'done'); await assert.rejects(run('throw new Error("broke");'), /broke/); });

test('a kit material\'s own colour is found, with one skin or several, and not another material\'s that has the same row in another list', async () => {
  const W = await require('../src/export/worldplace.js').openWorld(), { THREE } = W, colours = listen(THREE), S = await import('../app/home/world/kit/surface.js'), table = require('../app/home/world/assets/kit/surfaces.json'), one = () => S.makeSurfaces({ base: require('node:url').pathToFileURL(require('node:path').join(__dirname, '../app/home/world/assets/kit/')), table, light: W.light }), a = one(), b = one(), own = (m, i = 0) => colours(m)[i].map((v) => +v.toFixed(3));
  const red = a.surface('painted', { colour: [0.5, 0.04, 0.02] }), two = a.surfaces([{ name: 'painted', opts: { colour: [0.3, 0.2, 0.1] } }, { name: 'timber', opts: { colour: [0.1, 0.2, 0.3] } }]), other = b.surface('painted', { colour: [0, 0.9, 0] }), late = b.surfaces([{ name: 'painted', opts: { colour: [0.7, 0.7, 0] } }]);
  assert.deepEqual([own(red), own(two), own(two, 1), own(other), own(late)], [[0.5, 0.04, 0.02], [0.3, 0.2, 0.1], [0.1, 0.2, 0.3], [0, 0.9, 0], [0.7, 0.7, 0]]); assert.equal(colours(new THREE.MeshBasicNodeMaterial()), null); });

test('water is told by its name, a shader\'s own colour before a guess, and what nobody named stays unknown', () => { const of = (place, o, m = '') => named(place, { name: o }, { name: m });
  assert.ok(of('', 'desert-river-3').water); assert.ok(!of('hub', 'soil').water); assert.match(of('hub', '', 'soil').from, /materials\.js/); assert.match(of('hub', 'steel frame of a wall').from, /materials\.js/, 'both a colour and a guess fit it'); assert.match(of('cinema', 'cinema-canvas').from, /guess/); assert.equal(of('x', 'zzz'), null); });
