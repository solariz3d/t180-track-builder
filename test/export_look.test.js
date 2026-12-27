// export_look.test.js: node --test test/export_look.test.js. How the hub's world is dressed for the game (src/export/look/): that no kind of surface is missing from the table, that a tint and its scan come out
// of one shared picture as they should, and that what is written is what the game and the Shaders Patch read. Nothing here has been seen in the game.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { KINDS, LEFT, kindOf } = require('../src/export/look/table.js'), { openCells, layIn, MULT, SIDE, ROOM } = require('../src/export/look/cells.js'), { openLook } = require('../src/export/look/index.js');
const { writeVao, readVao, byteOf } = require('../src/export/look/vao.js'), { ddsLevel } = require('../src/texture/dds.js'), { validateScene } = require('../src/export/scene.js');
const WORLD = path.join(__dirname, '../app/home/world'), HOUSE = [...KINDS, ...LEFT];
const filesUnder = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'assets' ? [] : filesUnder(path.join(d, e.name))) : /\.js$/.test(e.name) ? [path.join(d, e.name)] : []));
const built = KINDS.filter((k) => !['ground', 'rock', 'far', 'tar', 'earth', 'houses'].includes(k.style)), land = () => ({ sheet: 's', base: { name: 's.dds', data: Buffer.alloc(8) }, mask: { name: 's_mask.dds', data: Buffer.alloc(8) }, span: 7680 });
const triangle = (uvs, n = 3) => ({ positions: new Float32Array(3 * n).map((_, i) => i), normals: new Float32Array(3 * n).fill(1), uvs: Float32Array.from(uvs), indices: Uint32Array.from({ length: n }, (_, i) => i), materialKey: 'plain' });

test('every file of the world that makes a material is named by a row of the table', () => {
  const makes = filesUnder(WORLD).filter((f) => /new (THREE\.)?\w*Material\(/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(WORLD, f).replace(/\\/g, '/')), named = new Set(HOUSE.flatMap((r) => r.from));
  assert.ok(makes.length > 60); assert.deepEqual(makes.filter((f) => !named.has(f)), []);
});
test('every file a row names is there', () => assert.deepEqual(HOUSE.flatMap((r) => r.from).filter((f) => !fs.existsSync(path.join(WORLD, f))), []));
test('each kind says what is lost, and each thing left out what stands in for it', () => { for (const k of KINDS) assert.ok(k.lost && k.is, k.id); for (const l of LEFT) assert.ok(l.instead, l.id); assert.equal(new Set(HOUSE.map((r) => r.id)).size, HOUSE.length); });
test('a key finds its own kind, tinted, far off, two-sided or not', () => {
  for (const [key, id] of [['concrete-8f8a80', 'concrete'], ['painted-far', 'painted'], ['timber-painted+both', 'timber'], ['heliostat-mirror', 'mirror'], ['chain-link+both+clear', 'net'], ['farms:crops+both', 'leaf'], ['base-runway+clear', 'asphalt'], ['stone+both', 'rock'], ['circuit-tar-1200', 'tar'], ['water', 'water'], ['plant-steam', 'steam']]) assert.equal(kindOf(key)?.id, id, key);
});
test('a key nobody has thought of is told, not dressed as something else', () => {
  assert.equal(kindOf('hovercraft-skin'), null); const r = openLook().dress([{ ...triangle([0, 0, 1, 0, 0, 1]), materialKey: 'hovercraft-skin' }]); assert.deepEqual([r.pieces.length, r.unknown], [0, ['hovercraft-skin']]);
});
test('what does not go over is handed back by its row', () => { const r = openLook().dress([{ ...triangle([0, 0, 1, 0, 0, 1]), materialKey: 'plant-steam' }]); assert.equal(r.left[0].id, 'steam'); });

test('a point in a cell reads its own colour, and its scan at the scan\'s own metres', () => {
  const cells = openCells(), red = cells.spot([0.5, 0.02, 0.02]), blue = cells.spot([0.02, 0.02, 0.5]), metres = 1.8, uv = [101.3, -55.2, 103.9, -55.2, 101.3, -50.1], m = layIn(triangle(uv), blue, metres), pic = cells.picture();
  assert.notDeepEqual(red, blue);
  for (let i = 0; i < 3; i++) { const [u, v] = [m.uvs[2 * i], m.uvs[2 * i + 1]], x = Math.floor(u * pic.width), y = Math.floor((1 - v) * pic.height), o = 4 * (y * pic.width + x); assert.ok(pic.rgba[o + 2] > 150 && pic.rgba[o] < 60, 'the colour'); }
  for (const c of [0, 1]) for (const i of [1, 2]) assert.ok(Math.abs((m.uvs[2 * i + c] - m.uvs[c]) * MULT - (uv[2 * i + c] - uv[c]) / metres) < 2e-3, 'the metres between two points');
  for (const c of [0, 1]) { const whole = m.uvs[c] * MULT - uv[c] / metres; assert.ok(Math.abs(whole - Math.round(whole)) < 2e-2, 'moved by whole repeats, so its neighbour goes on without a seam'); }
});
test('no triangle leaves its cell, however wide or far along it lies', () => {
  const at = openCells().spot([0.3, 0.3, 0.3]); for (const uv of [[0, 0, 900, 0, 0, 900], [7000, 7000, 7003, 7000, 7000, 7001], [-31, 0, 31, 5, 0, -60]]) { const m = layIn(triangle(uv), at, 1); for (let i = 0; i < 6; i++) assert.ok(Math.abs(m.uvs[i] - at[i % 2]) * MULT <= ROOM + 0.01, `${uv}`); }
  assert.ok(ROOM / MULT * SIDE < 0.5);
});
test('a point shared by triangles in two blocks is laid twice, and none is lost', () => {
  const p = { positions: new Float32Array(12), normals: new Float32Array(12), uvs: Float32Array.from([0, 0, 30, 0, 60, 0, 30, 9]), indices: Uint32Array.from([0, 1, 3, 1, 2, 3]) }, m = layIn(p, [0.5, 0.5], 1); assert.equal(m.indices.length, 6); assert.ok(m.positions.length / 3 > 4); assert.ok(Math.max(...m.indices) < m.positions.length / 3);
});
test('a colour that is no colour is refused', () => { const c = openCells(); assert.throws(() => c.spot('unknown'), /not a colour/); assert.throws(() => c.spot([1, 2, NaN]), /not a colour/); });
test('a colour not known takes its kind\'s own', () => { const k = openLook(), r = k.dress([{ ...triangle([0, 0, 1, 0, 0, 1]), materialKey: 'painted-far' }], { 'painted-far': { colour: 'unknown' } }); assert.equal(r.pieces[0].materialKey, 'look_painted'); });

test('all tints of a surface wear one material, and the whole table fits in a scene', () => {
  const k = openLook(); for (let i = 0; i < 120; i++) k.wear('scan:concrete', [i / 120, 0.3, 0.2]); assert.equal(k.materials().length, 1);
  for (const r of built) k.wear(r.style, r.colour); k.road('tar', { half: 4, out: 4.6 }); k.road('earth', { half: 2, out: 3 }); for (const g of 'abcd') for (const r of 'abc') k.land({ ...land(), ground: g, rock: r });
  assert.ok(k.materials().length < 45); validateScene({ textures: k.textures(), materials: k.materials(), root: { type: 'dummy', name: 'r', matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], children: [] } });
});
test('every shader in the file is the plain game\'s own', () => {
  const own = new Set(['ksMultilayer', 'ksMultilayer_fresnel_nm', 'ksMultilayer_objsp', 'ksPerPixelMultiMap_NMDetail', 'ksPerPixel', 'ksPerPixelAT']), k = openLook(); for (const r of built) k.wear(r.style, r.colour); k.road('tar', { half: 4, out: 4.6 }); for (const g of 'abcd') for (const r of 'abc') k.land({ ...land(), ground: g, rock: r });
  assert.deepEqual(k.materials().map((m) => m.shader).filter((s) => !own.has(s)), []);
});
test('rock and far land throw their shade with both sides, the ground a car is on does not', () => {
  const k = openLook(), l = k.land(land()), both = k.ini({}).replace(/\r/g, '').split(/^(?=\[)/m).filter((b) => /^DOUBLE_FACE_SHADOW_BIASED = 1$/m.test(b)).map((b) => /^MATERIALS = (.+)$/m.exec(b)[1]);
  assert.deepEqual(both.sort(), [l.far, l.wall].sort());
});
test('what the settings name is there: each material, each picture in the file, each file beside them', () => {
  const k = openLook(); for (const r of built) k.wear(r.style, r.colour); k.road('tar', { half: 4, out: 4.6 }); for (const g of 'abcd') for (const r of 'abc') k.land({ ...land(), ground: g, rock: r });
  const ini = k.ini({ lamps: [{ at: [1, 2, 3] }] }), mats = new Set(k.materials().map((m) => m.name)), pics = new Set(k.textures().map((t) => t.name)), files = new Set(k.files().map((f) => f.name));
  const named = [...ini.matchAll(/^MATERIALS = (.+?)\r$/gmi)].map((m) => m[1]); assert.ok(named.length > 6); assert.deepEqual(named.filter((n) => !mats.has(n)), []);
  const inside = [...ini.matchAll(/^RESOURCE_TEXTURE_\d+ = (.+?)\r$/gm)].map((m) => m[1]); assert.ok(inside.length); assert.deepEqual(inside.filter((n) => !pics.has(n)), []);
  const beside = [...ini.matchAll(/^Texture\w+ = (.+?)\r$/gm)].map((m) => m[1]); assert.ok(beside.length); assert.deepEqual(beside.filter((n) => !files.has(n)), []);
  assert.match(ini, /POSITION_0 = 1\.00, 2\.00, 3\.00\r\n/); assert.ok(!/undefined|NaN/.test(ini));
});
test('a road\'s grain keeps its size both ways, though its strip is far longer than wide', () => {
  const k = openLook(), name = k.road('tar', { half: 6, out: 6.6 }), m = k.materials().find((q) => q.name === name), [u, v] = m.props.find((p) => p.name === 'multR').value; assert.ok(Math.abs(13.2 / u - 48 / v) < 1e-9);
});
test('the river\'s colour is the mean of its picture, where the patch looks for it', () => { const k = openLook(), w = k.wear('water', [0.06, 0.055, 0.036]), m = k.materials().find((q) => q.name === w.name), t = k.textures().find((q) => q.name === m.samplers[0].texture), d = ddsLevel(t.data).rgba; assert.deepEqual([...d.slice(0, 4)], [...d.slice(-4)]); assert.ok(d[0] > d[2]); });

test('the soft dark comes back out of its file as it went in', () => {
  const list = [{ name: 'A', positions: Float32Array.from([1, 2, 3, 4, 5, 6]), open: Float32Array.from([0, 1]) }, { name: 'land_ö', positions: Float32Array.from([-7, 0.5, 9]), open: Float32Array.from([0.25]) }], got = readVao(writeVao(list));
  assert.deepEqual(got.map((e) => [e.name, e.type, e.first, [...e.bytes]]), [['A', 1, [1, 2, 3], [0, 255]], ['land_ö', 1, [-7, 0.5, 9], [128]]]);
});
test('the byte is the root of the share', () => { assert.equal(byteOf(1), 255); assert.equal(byteOf(0), 0); assert.equal(byteOf(0.25), 128); for (const v of [-0.1, 1.1, NaN]) assert.throws(() => byteOf(v), /not a share/); });
test('two meshes of one name, a wrong number of points and an empty list are refused', () => { const m = { name: 'A', positions: new Float32Array(3), open: new Float32Array(1) }; assert.throws(() => writeVao([m, m]), /two meshes/); assert.throws(() => writeVao([{ ...m, open: new Float32Array(2) }]), /1 points and 2/); assert.throws(() => writeVao([]), /no mesh/); });
test('cut into strips, a mesh keeps every triangle once, each in the way its middle lies in', () => {
  const { strips, box } = require('../src/export/look/trial.js'), g = box([0, 0, 0], [400, 2, 2], 0, 20), m = { name: 'G', ...g }, l = strips(m, ['a', 'b', 'c', 'd']), at = (q, t) => [0, 1, 2].map((k) => [0, 1, 2].map((c) => q.positions[3 * q.indices[t + k] + c]).join()).join('|');
  const all = (q) => Array.from({ length: q.indices.length / 3 }, (_, t) => at(q, 3 * t)); assert.equal(l.length, 4); assert.deepEqual(l.flatMap(all).sort(), all(m).sort());
  for (const q of l) for (let t = 0; t < q.indices.length; t += 3) { const x = [0, 1, 2].reduce((s, k) => s + q.positions[3 * q.indices[t + k]], 0) / 3; assert.equal('abcd'[((Math.floor(x / 40) % 4) + 4) % 4], q.way); }
});
test('a box looks outward on every side', () => { const { box } = require('../src/export/look/trial.js'), b = box([5, 1, -3], [2, 2, 2], 0.7), P = b.positions; for (let t = 0; t < b.indices.length; t += 3) { const [a, c, d] = [0, 1, 2].map((k) => [0, 1, 2].map((q) => P[3 * b.indices[t + k] + q])), e = c.map((v, i) => v - a[i]), f = d.map((v, i) => v - a[i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], o = [a[0] - 5, a[1] - 2, a[2] + 3]; assert.ok(n[0] * o[0] + n[1] * o[1] + n[2] * o[2] > 0); } });
test('a place\'s own way, a sheet with no road\'s line, wears the scan in its own colour', () => { const k = openLook(), r = k.dress([{ ...triangle([0, 0, 1, 0, 0, 1]), materialKey: 'base-road+clear' }, { ...triangle([0, 0, 1, 0, 0, 1]), materialKey: 'cave:glass+both+clear' }]); assert.deepEqual([r.pieces.map((p) => p.materialKey), r.unknown], [['look_gravel', 'look_glass'], []]); });
test('the land itself is not dressed as a piece', () => assert.throws(() => openLook().dress([{ ...triangle([0, 0, 1, 0, 0, 1]), materialKey: 'land-floor' }]), /ask land\(\)/));
test('light thrown back brightens a colour and never turns its hue', () => { const { warmed } = require('../src/export/look/trial.js'), lin = (v) => ((v / 255 + 0.055) / 1.055) ** 2.4, tint = [1.6, 1.6, 1.6], pale = [240, 150, 100], [r, g, b] = warmed(pale, tint); assert.equal(r, 255); assert.ok(Math.abs(lin(g) / lin(r) - lin(150) / lin(240)) < 0.01 && Math.abs(lin(b) / lin(r) - lin(100) / lin(240)) < 0.01); assert.deepEqual(warmed([80, 60, 50], [1, 1, 1]), [80, 60, 50]); });
test('kept tar is darker than old, and both lie under the same sand at the edge', () => { const { roadOf } = require('../src/export/look/pictures.js'), at = (k, x) => { const d = ddsLevel(roadOf(k, { half: 6, out: 6.6 })[0].data), o = 4 * (900 * d.width + Math.floor(x * d.width)); return d.rgba[o] + d.rgba[o + 1] + d.rgba[o + 2]; }; assert.ok(at('kept', 0.3) < at('tar', 0.3) - 40); assert.ok(Math.abs(at('kept', 0.999) - at('tar', 0.999)) < 12); assert.throws(() => roadOf('glass', { half: 6, out: 6.6 }), /a road is/); });

// the patch's own sums, as they are in its shaders in linear colour: a lamp's shine is ksSpecular x 4.444 x (N.H) to the power 2.2 x ksSpecularEXP, and what is mirrored is the square of fresnelC, at a glance of fresnelMaxLevel
test('what shines gives back a lamp and the sky as much as the hub\'s light says of a surface so rough', () => {
  const { SHINE, litBy, WORLD } = require('../src/export/look/rules.js'), paint = SHINE.painted, pane = SHINE.glass;
  assert.ok(Math.abs(paint[0] * 4.444445 / litBy(WORLD.diffuse) - 0.04 * 0.25 / 0.5 ** 4) < 1e-3);   // GGX square on, roughness 0.5
  const half = (n) => Math.acos(0.5 ** (1 / (2.2 * n))); assert.ok(half(paint[1]) > 0.15 && half(paint[1]) < 0.35 && half(pane[1]) < 0.06);   // half its light within some fifteen degrees on paint, three on a pane
  assert.ok(pane[2] ** 2 > 0.03 && pane[2] ** 2 < 0.05 && pane[3] ** 2 > 0.8); assert.ok(SHINE.steel[3] < SHINE.painted[3] && SHINE.mirror[2] ** 2 > 0.8);
});
test('the land\'s pale clay has its own few cracks, and the plain way keeps the clay\'s scan', () => { const worn = (o) => { const k = openLook(o), l = k.land({ ...land(), ground: 'b' }), f = k.materials().find((q) => q.name === l.floor); return [f.samplers.find((q) => q.name === 'txDetailA').texture, f.props.find((p) => p.name === 'multA').value[0]]; }; assert.deepEqual(worn({}), ['world_clay_bare.dds', 1 / 12]); assert.equal(worn({ sand: 'plain' })[0], 'world_clay.dds'); });
test('the dry lake\'s floor is laid from above in its own plates, and its picture runs on where it repeats', () => { const k = openLook(), w = k.wear('lake', [0.7, 0.57, 0.44]), f = k.materials().find((q) => q.name === w.name); assert.equal(f.shader, 'ksMultilayer'); assert.ok(Math.abs(f.props.find((p) => p.name === 'multR').value[0] - 1 / 27.6) < 1e-9); assert.match(k.ini(), /MATERIALS = look_lakebed/); const { ddsLevel } = require('../src/texture/dds.js'), { width: n, rgba } = ddsLevel(require('../src/export/look/pictures.js').lake().data, 0); let seam = 0, inside = 0; for (let y = 0; y < n; y++) { seam += Math.abs(rgba[4 * y * n] - rgba[4 * (y * n + n - 1)]); inside += Math.abs(rgba[4 * (y * n + 700)] - rgba[4 * (y * n + 701)]); } assert.ok(seam < 3 * inside + n, `${seam / n} against ${inside / n}`); });
test('the sand with the wind\'s ripples in it takes no more room on the card than the plain scan, and one word puts the plain one back', () => {
  const PIC = require('../src/export/look/pictures.js'), { packDds } = require('../src/export/worldpictures.js'), { data } = PIC.blown(); assert.equal(data.readUInt32LE(16), 1024); assert.ok(packDds(data, { most: 1.5 }).bytes);
  const worn = (o, g) => { const k = openLook(o), l = k.land({ ...land(), ground: g }), f = k.materials().find((q) => q.name === l.floor); return [f.samplers.find((q) => q.name === 'txDetailR').texture, Math.round(1 / f.props.find((p) => p.name === 'multR').value[0])]; };
  assert.deepEqual(worn({}, 'b'), ['world_sand_blown.dds', 12]); for (const [o, g] of [[{ sand: 'plain' }, 'b'], [{}, 'c'], [{}, 'd']]) assert.deepEqual(worn(o, g), ['world_sand.dds', 3]); assert.throws(() => openLook({ sand: 'wet' }), /sand/);
});
// how far a picture's dots stand from their mean, at one of its sizes
const contrast = (data, level) => { const { rgba } = ddsLevel(data, level), n = rgba.length / 4; let m = 0, q = 0; for (let i = 0; i < n; i++) { m += rgba[4 * i + 1]; q += rgba[4 * i + 1] ** 2; } return Math.sqrt(Math.max(0, q / n - (m / n) ** 2)); };
test('the rock\'s small grain is whole close by and gone far off', () => { const { data } = require('../src/export/look/pictures.js').rockOf().grain; assert.ok(contrast(data, 0) > 40); assert.ok(contrast(data, 2) > 40); assert.ok(contrast(data, 5) < 1); });
test('the rock\'s two large scans hold nothing as wide as the beds that are painted', () => { const { finer } = require('../src/export/look/pictures.js'), W = 64, stripes = (wide) => ({ width: W, height: W, rgba: Uint8Array.from({ length: 4 * W * W }, (_, i) => (Math.floor((i >> 2) % W / wide) % 2 ? 160 : 96)) }), spread = (p) => { let q = 0; for (let i = 0; i < W * W; i++) q += (p.rgba[4 * i] - 128) ** 2; return Math.sqrt(q / W / W); };
  assert.ok(spread(finer(stripes(32), 1 / 16)) < 12, 'wide stripes go'); assert.ok(spread(finer(stripes(1), 1 / 16)) > 31, 'fine ones stay'); });
// a ledge and the cliff under it, in one mesh: the points of the edge look up, as the land's own do
const ledge = () => ({ name: 'ledge', positions: new Float32Array([0, 10, 0, 4, 10, 0, 0, 10, -4, 0, 0, 1, 4, 0, 1]), normals: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0.1, 0.995, 0, 0.1, 0.995]), uvs: new Float32Array(10), indices: new Uint16Array([0, 1, 2, 0, 3, 1, 1, 3, 4]) });
const turned = (m) => { const { faced } = require('../src/export/look/facing.js'), { drawn, WALL_NY } = require('../src/export/worldland.js'); return faced(m, drawn, WALL_NY); }, upOf = (m, i) => m.normals[3 * m.indices[i] + 1];
test('a cliff under a ledge looks outward to its top, and the ledge still looks up', () => { const m = turned(ledge()); for (let i = 0; i < 3; i++) assert.equal(upOf(m, i), 1); for (let i = 3; i < 9; i++) assert.ok(upOf(m, i) < 0.2, `corner ${i} looks up by ${upOf(m, i)}`); });
test('turning the steep faces moves none of them', () => { const a = ledge(), b = turned(a), at = (m) => [...m.indices].map((v) => [...m.positions.subarray(3 * v, 3 * v + 3)]); assert.deepEqual(at(b), at(a)); });
test('a strip that stands upright in a joint keeps what its points say', () => { const m = { ...ledge(), positions: new Float32Array([0, 10, 0, 4, 10, 0, 0, 10, -4, 0, 0, 0, 4, 0, 0]) }, b = turned(m); assert.deepEqual([...b.normals], [...m.normals]); });
test('a mesh that would have more points than the game takes is refused', () => { const { faced } = require('../src/export/look/facing.js'), n = 65535, m = { ...ledge(), positions: new Float32Array(3 * n), normals: new Float32Array(3 * n).fill(1), uvs: new Float32Array(2 * n) }; m.positions.set(ledge().positions); assert.throws(() => faced(m, require('../src/export/worldland.js').drawn, 0.64), /more than the game takes/); });

test('the rock the airfield lies in wears rock, not painted metal', () => assert.equal(require('../src/export/look/index.js').kindOf('base:face').id, 'rock'));
