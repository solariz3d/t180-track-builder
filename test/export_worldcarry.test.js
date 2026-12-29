// export_worldcarry.test.js: node --test test/export_worldcarry.test.js. The pieces of a written track carried by its own script (src/export/worldcarry.js, script/carry.lua): each mesh is in its model or in the list, once and whole, or
// nothing is changed; and, played over a made-up scene, what is to be seen stands. The played ones need something that can run Lua: T180_WASMOON names a folder with the package wasmoon in it; without it they are skipped.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const C = require('../src/export/worldcarry.js'), { writeKn5 } = require('../src/export/kn5write.js'), { writeVao } = require('../src/export/look/vao.js');
const PLAYER = process.env.T180_WASMOON, skip = PLAYER ? false : 'T180_WASMOON does not name a folder with wasmoon in it';
const ONE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], HEAD = "; written by the track builder: how the hub's world looks in the game\r\n", { KEEP, WIDE } = C.rules();
const rnd = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
// a model out of [name, paint, from, to, x, z, drawn]
function model(meshes) {
  const worn = [...new Set(meshes.map((m) => m[1]))];
  return Buffer.from(writeKn5({ textures: [], materials: worn.map((name) => ({ name, shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0, props: [], samplers: [] })), root: { type: 'dummy', name: 'root', matrix: ONE, children: meshes.map(([name, m, from, to, x = 0, z = 0, drawn = true]) => ({ type: 'mesh', name, material: worn.indexOf(m), castShadows: true, visible: true, transparent: false, renderable: drawn, lodIn: from, lodOut: to, positions: Float32Array.of(x, 0, z, x + 1, 0, z, x, 1, z), normals: Float32Array.of(0, 0, 1, 0, 0, 1, 0, 0, 1), uvs: Float32Array.of(0, 0, 1, 0, 0, 1), indices: Uint16Array.of(0, 1, 2) })) } }));
}
const LAND = [['LAND_a', 'rock', 0, 300], ['LAND_a_far', 'rock_far', 300, 2000], ['LAND_b', 'rock', 0, 300, 900, 0], ['LAND_b_far', 'rock_far', 300, 2000, 900, 0], ['LAND_end', 'rock_far', 0, 1e6]];
function within(land, act) {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'carry-')), dir = path.join(top, 't180b_a'), put = (f, d) => { const to = path.join(dir, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, d); }, all = { 'ground.kn5': model([['1ROAD_0', 'hit', 0, 0, 0, 0, false]]), 'land_0.kn5': model(land) };
  for (const [f, d] of Object.entries(all)) put(f, d); put('models.ini', Object.keys(all).map((f, i) => `[MODEL_${i}]\r\nFILE=${f}\r\nPOSITION=0,0,0\r\nROTATION=0,0,0\r\n`).join('\r\n')); put('extension/ext_config.ini', HEAD); put('t180b_a.vao-patch', writeVao([{ name: 'LAND_a', positions: Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1, 0), open: Float32Array.of(0, 0.25, 1) }]));
  try { return act({ top, dir }); } finally { fs.rmSync(top, { recursive: true, force: true }); }
}
const files = (dir, d = '') => fs.readdirSync(path.join(dir, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(dir, path.join(d, e.name)) : [path.join(d, e.name)])), bytesOf = (dir) => Object.fromEntries(files(dir).sort().map((f) => [f, fs.readFileSync(path.join(dir, f), 'latin1')]));

test('each piece is in its model or in the list, once, and the first track is as it was', () => within(LAND, ({ top, dir }) => {
  const was = bytesOf(dir), to = path.join(top, 't180b_b'), made = C.twin(dir, to); assert.deepEqual(bytesOf(dir), was); assert.equal(made.pieces, 4);
  const names = C.openModel(fs.readFileSync(path.join(to, 'land_0.kn5'))).meshes.map((m) => m.name); assert.deepEqual(names.sort(), ['CARRIES_0', 'CARRIES_1', 'LAND_end']); assert.deepEqual(made.plan.pieces.map((p) => p.name).sort(), ['LAND_a', 'LAND_a_far', 'LAND_b', 'LAND_b_far']);
}));
test('a model that loses as many pieces as it wears paints still keeps the paints', () => within([['ONE', 'rock', 0, 300], ['TWO', 'sand', 0, 300], ['END', 'sand', 0, 1e6]], ({ dir }) => { C.intoFolder(dir); const { meshes, materials } = C.openModel(fs.readFileSync(path.join(dir, 'land_0.kn5'))); assert.deepEqual(meshes.map((m) => `${m.name} ${materials[m.material]}`).sort(), ['CARRIES_0 rock', 'CARRIES_1 sand', 'END sand']); }));
test('a carried piece brings its soft dark along', () => within(LAND, ({ top, dir }) => {
  const to = path.join(top, 't180b_b'), { plan } = C.twin(dir, to), k = plan.parcels.findIndex((q) => q.pieces.some((p) => p.name === 'LAND_a')), p = plan.parcels[k].pieces.find((q) => q.name === 'LAND_a'), b = fs.readFileSync(path.join(to, C.BESIDE, `${String(k).padStart(5, '0')}.bin`)); assert.deepEqual([0, 1, 2].map((i) => b[p.at + 44 * i + 32]), [0, 128, 255]);
}));
test('the triangles go in an order that works each point out less often, and are the same ones', () => {
  const N = 60, r = rnd(3), P = [], I = []; for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) P.push(x, 0, z); for (let z = 0; z + 1 < N; z++) for (let x = 0; x + 1 < N; x++) { const a = z * N + x; I.push([a, a + N, a + 1], [a + 1, a + N, a + N + 1]); } for (let i = I.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [I[i], I[j]] = [I[j], I[i]]; }
  const b = Buffer.from(writeKn5({ textures: [], materials: [{ name: 'a', shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0, props: [], samplers: [] }], root: { type: 'dummy', name: 'root', matrix: ONE, children: [{ type: 'mesh', name: 'G', material: 0, castShadows: true, visible: true, transparent: false, renderable: true, lodIn: 0, lodOut: 100, positions: Float32Array.from(P), normals: Float32Array.from(P, (_, i) => (i % 3 === 1 ? 1 : 0)), uvs: new Float32Array(2 * N * N), indices: Uint16Array.from(I.flat()) }] } })), m = C.openModel(b).meshes[0], out = C.packed(b, m, null);
  const read = (d, at) => Array.from({ length: m.corners }, (_, i) => d.readUInt16LE(at + 2 * i)), worked = (l) => { const at = new Map(); let t = 0; for (const v of l) if (!at.has(v) || t - at.get(v) >= 16) at.set(v, t++); return t / (l.length / 3); }, faces = (l) => Array.from({ length: l.length / 3 }, (_, i) => l.slice(3 * i, 3 * i + 3).join()).sort(), was = read(b, m.cornersAt), is = read(out, 44 * m.points);
  assert.deepEqual(faces(is), faces(was)); assert.ok(worked(was) > 2.5 && worked(is) < 0.85, `${worked(was)} ${worked(is)}`);
});
// a disk that spoils one written thing: whatever it is, nothing of the track is changed and no twin is left
for (const [what, spoil] of [['a point of a carried piece', (f, d) => (/00000\.bin$/.test(f) ? (d = Buffer.from(d), d[5] ^= 1, d) : d)], ['a triangle turned over', (f, d) => (/00000\.bin$/.test(f) ? (d = Buffer.from(d), d.writeUInt16LE(1, 132), d.writeUInt16LE(0, 134), d) : d)], ['a corner', (f, d) => (/00000\.bin$/.test(f) ? (d = Buffer.from(d), d[132] ^= 1, d) : d)], ['a piece named twice in the list', (f, d) => (/carry\.list$/.test(f) ? (d = Buffer.from(d), d.copy(d, 4 * (3 + 3 * d.readFloatLE(4)) + 40, 4 * (3 + 3 * d.readFloatLE(4)), 4 * (3 + 3 * d.readFloatLE(4)) + 40), d) : d)], ['a piece cut out of its file', (f, d) => (/00001\.bin$/.test(f) ? d.subarray(0, d.length - 4) : d)]]) test(`${what} spoiled on its way to the disk: the twin is not written`, (t) => within(LAND, ({ top, dir }) => {
  const was = bytesOf(dir), to = path.join(top, 't180b_b'), write = fs.writeFileSync; t.mock.method(fs, 'writeFileSync', (f, d, ...more) => write(f, spoil(String(f), d), ...more)); assert.throws(() => C.twin(dir, to), /nothing was changed/); t.mock.restoreAll(); assert.equal(fs.existsSync(to), false); assert.deepEqual(bytesOf(dir), was);
}));
test('a track whose pieces are carried already is refused', () => within(LAND, ({ dir }) => { C.intoFolder(dir); const is = bytesOf(dir); assert.throws(() => C.intoFolder(dir), /already/); assert.deepEqual(bytesOf(dir), is); }));

const GAME = `
NOW, LOG, LIVE, MADE, GONE, WAITING, BUFFERS, SLOW, HIDDEN = 0, {}, {}, 0, 0, {}, 0, 3, {}
os.preciseClock = function() NOW = NOW + 1e-5 return NOW end
CAM = { x = 0, y = 0, z = 0 } SIM = { cameraPosition = CAM, cameraFOV = 60, cameraMode = 0 }
ffi = { typeof = 1, sizeof = 1, istype = 1, string = 1 }   -- as the game gives it to a track script: nothing that writes
local function cells(f) return setmetatable({}, { __index = function(t, k) local v = f(k) rawset(t, k, v) return v end }) end
local ITEM = {} for _, k in ipairs({ 'vec2', 'vec3', 'uint16', 'struct' }) do ITEM[k] = function() return k end end ITEM.array = function(of, n) return { of = of, n = n } end
ITEM.combine = function(l) if l.v then return { kind = 'v', size = 44 * l.v.n }, 44 * l.v.n end return { kind = 'i', size = 2 * l.i.n }, 2 * l.i.n end
local function buf(n) BUFFERS = BUFFERS + 1 return { raw = cells(function() return {} end), _size = n, size = function(s) return s._size end } end
local N = {} N.__index = N N.__len = function(s) return s.n or 0 end
function N:createNode() return setmetatable({}, N) end function N:setShadows() end function N:setTransparent() end function N:setMaterialsFrom(m) self.worn = m.part end function N:materialName() return 'paint' end
function N:setVisible(on) assert(not self.gone, 'shown after it was let go') self.on = on end
function N:findMeshes() return setmetatable({ n = PAINTS, at = function(_, i) return setmetatable({ part = i - 1 }, N) end }, N) end
function N:name() return 'CARRIES_' .. self.part end
function N:createMesh(name, paint, v, i, stays, away) assert(not away, 'the buffer was given away') local k = tonumber(name:match('%d+$')) assert(not LIVE[k], 'made twice') local pts, cor = {}, {} for q = 0, v._size - 1 do local g = v.raw[q] pts[#pts + 1] = g.pos .. g.normal .. g.__extras .. g.uv end for q = 0, i._size - 1 do assert(i.raw[q] < v._size, 'a corner without a point') cor[#cor + 1] = i.raw[q] end MADE = MADE + 1 local m = setmetatable({ k = k, points = table.concat(pts), corners = cor, size = v._size }, N) LIVE[k] = m return m end
function N:getVertices() local n = self.size return { size = function() return n end } end
function N:dispose() assert(not self.gone, 'let go twice') self.gone = true GONE = GONE + 1 LIVE[self.k] = nil end
ac = { StructItem = ITEM, fillStructWithBytes = function(to, s) assert(#s == to.size, 'the block has another size') if to.kind == 'v' then to.v = cells(function(q) local o = 44 * q return { a = s:sub(o + 1, o + 12), b = s:sub(o + 13, o + 24), c = s:sub(o + 25, o + 36), d = s:sub(o + 37, o + 44) } end) else to.i = cells(function(q) local a, b = s:byte(2 * q + 1, 2 * q + 2) return a + 256 * b end) end return to end, log = function(t) LOG[#LOG + 1] = t end, dirname = function() return '' end, getSim = function() return SIM end, overrideLODMultiplier = function(m) LODS = m end, findNodes = function() return setmetatable({}, N) end, VertexBuffer = buf, IndicesBuffer = buf }
local function text(f) return FILES[f:match('[^/]+$')] end
io.load = text io.loadAsync = function(f, back) WAITING[#WAITING + 1] = { left = SLOW, f = f, back = back } end
script = {} vec3 = function(x, y, z) return { x = x, y = y, z = z } end physics = { raycastTrack = function(e) return e.y end } SIM.cameraClipNear = 0.1 function N:setPosition(p) UP = math.max(UP or 0, p.y) end function N:applyShaderReplacements(t) self.said = (self.said or '') .. t end
function at(x, y, z, n) CAM.x, CAM.y, CAM.z = x, y, z for _ = 1, n do local w = WAITING WAITING = {} for _, q in ipairs(w) do q.left = q.left - 1 if q.left <= 0 then q.back(nil, text(q.f)) else WAITING[#WAITING + 1] = q end end script.update(0.01) end end
function told() local on, there = {}, {} for k, m in pairs(LIVE) do there[#there + 1] = k if m.on then on[#on + 1] = k assert(m.worn, 'shown without its paint') end end return table.concat(on, ' ') .. '|' .. table.concat(there, ' ') .. '|' .. MADE .. '|' .. GONE .. '|' .. BUFFERS .. '|' .. table.concat(LOG, '/') end
`;
const SPANS = [[0, 200], [200, 900], [900, 4000]];
async function game(act, each = 120, file = 'land_0.kn5', says = '') {
  const r = rnd(7), land = Array.from({ length: each }, (_, i) => [(r() * 2 - 1) * 3000, (r() * 2 - 1) * 3000, i]).flatMap(([x, z, i]) => SPANS.map(([from, to], v) => [`P_${i}_${v}`, `m_${v}`, from, to, x, z]));
  const { made, bin } = within(land, ({ dir }) => { if (file !== 'land_0.kn5') { fs.renameSync(path.join(dir, 'land_0.kn5'), path.join(dir, file)); const l = path.join(dir, 'models.ini'); fs.writeFileSync(l, fs.readFileSync(l, 'utf8').replace('land_0.kn5', file)); } if (says) fs.appendFileSync(path.join(dir, 'extension/ext_config.ini'), says); const made = C.intoFolder(dir), at = path.join(dir, C.BESIDE); return { made, bin: Object.fromEntries(fs.readdirSync(at).map((f) => [f, fs.readFileSync(path.join(at, f)).toString('hex')])) }; });
  const { LuaFactory } = require(PLAYER), lua = await new LuaFactory().createEngine(); await lua.doString(GAME); await lua.doString(`FILES = { ${Object.entries(bin).map(([f, h]) => `['${f}'] = '${h}'`).join(', ')} } for f, h in pairs(FILES) do FILES[f] = h:gsub('..', function(x) return string.char(tonumber(x, 16)) end) end PAINTS = ${made.paints}`); await lua.doString(C.scriptOf());
  const run = lua.global.get('at'), said = lua.global.get('told'), ks = (s) => new Set(s ? s.split(' ').map((v) => Number(v) - 1) : []), pieces = made.plan.pieces;
  const due = (eye, room = 0) => new Set(pieces.flatMap((p, i) => { const d = Math.hypot(...p.ball.slice(0, 3).map((v, c) => v - eye[c])); return d >= p.from * WIDE - room && d < p.to * WIDE + room ? [i] : []; }));
  await act({ pieces, due, at: async (eye, n) => run(...eye, n), told: () => { const [on, there, m, g, buffers, log] = said().split('|'); return { on: ks(on), there: ks(there), made: Number(m), gone: Number(g), buffers: Number(buffers), log }; }, lua }); lua.global.close();
}
const lacks = (want, has) => [...want].filter((k) => !has.has(k));
test('the first picture has all that is to be seen, and a drive never lacks a piece', { skip }, () => game(async ({ due, at, told }) => {
  await at([0, 2, 0], 1); assert.deepEqual(lacks(due([0, 2, 0]), told().on), []);
  for (let i = 1; i < 900; i++) { const eye = [i * 2.5, 2, Math.sin(i / 90) * 700]; await at(eye, 1); assert.deepEqual(lacks(due(eye), told().on), [], `at step ${i}`); }
  const eye = [899 * 2.5, 2, Math.sin(899 / 90) * 700]; await at(eye, 60); const t = told(); assert.deepEqual([...t.on].sort(), [...due(eye)].sort()); assert.ok(t.gone > 0); assert.equal(t.buffers, 2);
}));
test('a made mesh has the points of its piece, byte for byte', { skip }, () => game(async ({ pieces, lua, at }) => { await at([0, 2, 0], 1); await lua.doString("K = next(LIVE) HEX = LIVE[K].points:gsub('.', function(c) return string.format('%02x', c:byte()) end) COR = table.concat(LIVE[K].corners, ' ')"); const p = pieces[lua.global.get('K') - 1], is = Buffer.from(lua.global.get('HEX'), 'hex'), [x, , z] = p.ball; assert.equal(is.length, 132); assert.equal(lua.global.get('COR'), '0 1 2'); assert.ok(Math.hypot(is.readFloatLE(0) - x, is.readFloatLE(8) - z) < 1); assert.equal(is[32], 255); }));
test('after a jump nothing is hidden or let go before all stands that is to be seen there', { skip }, () => game(async ({ due, at, told }) => {
  await at([-2500, 2, -2500], 30); const before = told(); await at([2500, 2, 2500], 1); const now = told(); assert.ok(lacks(due([2500, 2, 2500]), now.on).length > 0); assert.deepEqual(lacks(before.on, now.on), []);
  await at([2500, 2, 2500], 80); const t = told(); assert.deepEqual([...t.on].sort(), [...due([2500, 2, 2500])].sort()); assert.match(t.log, /late: \d+ files stood/);
}));
test('what stays in the models is stretched by the game as the carried pieces are, from each camera and through a long lens', { skip }, () => game(async ({ at, lua }) => { for (const [mode, fov, by, s] of [[0, 60, 16, WIDE], [0, 93, 16, WIDE], [6, 60, 31, WIDE], [6, 40, 31 * 50 / 40, WIDE * 1.25], [0, 5, 160, C.rules().MOST]]) { await lua.doString(`SIM.cameraMode, SIM.cameraFOV = ${mode}, ${fov}`); await at([0, 2, 0], 1); assert.ok(Math.abs(lua.global.get('LODS') * by / s - 1) < 0.03, `${mode} ${fov}`); } }));
test('the land changes over farther out than all else, its near and far version at one distance, and the reckoning knows it', { skip }, () => game(async ({ pieces, at, told }) => {
  const LAND = 3, land = (p) => /_[01]$/.test(p.name), seen = (eye) => pieces.flatMap((p, i) => { const s = land(p) ? LAND : WIDE, d = Math.hypot(...p.ball.slice(0, 3).map((v, c) => v - eye[c])); return d >= p.from * s && d < p.to * s ? [i] : []; });
  for (const eye of [[0, 2, 0], [1500, 2, -700]]) { await at(eye, 60); assert.deepEqual([...told().on].sort((a, b) => a - b), seen(eye)); }
  const one = { parcels: [{ bytes: 7, pieces: [{ ball: [0, 0, 0], from: 0, to: 600, whole: true }] }] }; assert.deepEqual([1700, 1900].map((d) => C.heldAt(one, [d, 0, 0], 0, WIDE)), [7, 0]);
}, 120, 'land_0.kn5', '\r\n[SHADER_REPLACEMENT_...]\r\nMATERIALS = m_0, m_1\r\nDISABLE_FAR_PLANE_CLIPPING = 1\r\n'));
test('far roads go up under a camera high above and lie where they are for one on the ground', { skip }, () => game(async ({ at, lua }) => { await at([0, 2, 0], 40); assert.ok(!lua.global.get('UP')); await at([0, 1000, 0], 60); assert.ok(lua.global.get('UP') > 1.5); await lua.doString('UP = nil'); await at([0, 2, 0], 60); assert.equal(lua.global.get('UP'), 0); }, 120, 'roads.kn5'));
test('what is far behind is let go, by the file', { skip }, () => game(async ({ pieces, due, at, told }) => { await at([-2900, 2, -2900], 30); await at([2900, 2, 2900], 120); const near = due([2900, 2, 2900], KEEP), t = told(), alone = [...t.there].filter((k) => !near.has(k)); assert.ok(t.there.size < pieces.length); assert.ok(alone.length < pieces.length / 10); }));
test('after a jump all stands after one round of reading, however many files it takes', { skip }, () => game(async ({ due, at, told }) => { await at([-2500, 2, -2500], 30); await at([2500, 2, 2500], 5); assert.deepEqual(lacks(due([2500, 2, 2500]), told().on), []); }, 1500));
test('what wears a paint whose shade the settings take off throws none', () => within([['ONE', 'pane', 0, 300], ['TWO', 'sand', 0, 300], ['END', 'sand', 0, 1e6]], ({ dir }) => {
  const ini = path.join(dir, 'extension/ext_config.ini'); fs.appendFileSync(ini, '\r\n[SHADER_REPLACEMENT_...]\r\nMATERIALS = pane\r\nCAST_SHADOWS = 0\r\n'); const { plan } = C.intoFolder(dir), list = fs.readFileSync(path.join(dir, C.BESIDE, 'carry.list')), rows = 3 + 3 * plan.parcels.length;
  assert.deepEqual(plan.pieces.map((p, i) => [p.name, list.readFloatLE(4 * (rows + 10 * i + 9)) % 2]).sort(), [['ONE', 0], ['TWO', 1]]);
}));
// two models that both have a paint called glow, each its own
const TWO = (act, says) => within([['A_1', 'glow', 0, 300], ['A_2', 'sand', 0, 300], ['A_end', 'glow', 0, 1e6]], ({ dir }) => {
  fs.writeFileSync(path.join(dir, 'land_1.kn5'), model([['B_1', 'glow', 0, 300, 50, 0], ['B_end', 'glow', 0, 1e6, 50, 0]])); fs.appendFileSync(path.join(dir, 'models.ini'), '\r\n[MODEL_2]\r\nFILE=land_1.kn5\r\nPOSITION=0,0,0\r\nROTATION=0,0,0\r\n');
  const ini = path.join(dir, 'extension/ext_config.ini'); fs.appendFileSync(ini, `\r\n${says}\r\n`); return act({ dir, ini }); });
const wornIn = (dir, f) => { const m = C.openModel(fs.readFileSync(path.join(dir, f))); return Object.fromEntries(m.meshes.map((q) => [q.name, m.materials[q.material]])); };
test('a carried paint whose name another model uses too has a name of its own, and what stays keeps the old one', () => TWO(({ dir }) => {
  C.intoFolder(dir); assert.deepEqual(wornIn(dir, 'land_0.kn5'), { A_end: 'glow', CARRIES_0: 'glow_of_land_0', CARRIES_1: 'sand' }); assert.deepEqual(wornIn(dir, 'land_1.kn5'), { B_end: 'glow', CARRIES_2: 'glow_of_land_1' });
}, ''));
test('what the settings say of a paint they say of its new names too', () => TWO(({ dir, ini }) => { C.intoFolder(dir); assert.match(fs.readFileSync(ini, 'utf8'), /^Materials = sand, glow, glow_of_\?\r?$/m); }, '[MATERIAL_ADJUSTMENT_...]\r\nMaterials = sand, glow'));
test('what a template of the patch dresses stays in its model, whole', () => TWO(({ dir }) => {
  assert.deepEqual(C.planOf(dir).pieces.map((p) => p.name), ['A_2']); const { plan } = C.intoFolder(dir); assert.deepEqual(plan.pieces.map((p) => p.name), ['A_2']);
  assert.deepEqual(wornIn(dir, 'land_0.kn5'), { A_1: 'glow', A_end: 'glow', CARRIES_0: 'sand' }); assert.deepEqual(wornIn(dir, 'land_1.kn5'), { B_1: 'glow', B_end: 'glow' });
}, '[Material_DistantEmissive]\r\nMaterials = glow'));
test('a file the settings take in is read and changed like the settings themselves', () => TWO(({ dir }) => {
  const more = path.join(dir, 'extension/more.ini'); fs.writeFileSync(more, '[MATERIAL_ADJUSTMENT_...]\r\nMATERIALS = glow\r\nKEY_0 = ksEmissive\r\n\r\n[SHADER_REPLACEMENT_...]\r\nMATERIALS = sand\r\nCAST_SHADOWS = 0\r\n'); const { plan } = C.intoFolder(dir);
  assert.match(fs.readFileSync(more, 'utf8'), /^MATERIALS = glow, glow_of_\?\r?$/m); const list = fs.readFileSync(path.join(dir, C.BESIDE, 'carry.list')), rows = 3 + 3 * plan.parcels.length; assert.deepEqual(plan.pieces.map((p, i) => [p.name, list.readFloatLE(4 * (rows + 10 * i + 9)) % 2]).sort(), [['A_1', 1], ['A_2', 0], ['B_1', 1]]); assert.deepEqual(files(dir).filter((f) => f.endsWith('.new')), []);
}, '[INCLUDE: more.ini]'));
test('a setting that would reach a paint and not its new name stops the writing', () => TWO(({ dir }) => { const was = bytesOf(dir); assert.throws(() => C.intoFolder(dir), /glow_of_land_0/); assert.deepEqual(bytesOf(dir), was); }, '[SHADER_REPLACEMENT_...]\r\nMATERIALS = ?low\r\nPROP_... = a, 1\r\n\r\n[SHADER_REPLACEMENT_...]\r\nMATERIALS = g?w\r\nPROP_... = a, 1'));
test('a setting of the mesh that the script does not know stops the writing', () => TWO(({ dir }) => { const was = bytesOf(dir); assert.throws(() => C.intoFolder(dir), /LAYER/); assert.deepEqual(bytesOf(dir), was); }, '[SHADER_REPLACEMENT_...]\r\nMATERIALS = sand\r\nLAYER = 3'));
test('a made mesh is not cut off at the far plane where the settings say so of its paint, and is where they do not', { skip }, () => game(async ({ at, lua, told, pieces }) => {
  await at([0, 2, 0], 60); await lua.doString("SAID = {} for k, m in pairs(LIVE) do SAID[#SAID + 1] = k .. '=' .. (m.said or '') end SAID = table.concat(SAID, '|')"); const said = lua.global.get('SAID').split('|').map((q) => q.split('=')); assert.ok(said.length > 20 && told().on.size);
  for (const [k, ...t] of said) assert.equal(/DISABLE_FAR_PLANE_CLIPPING/.test(t.join('=')), pieces[k - 1].name.endsWith('_2'), pieces[k - 1].name);
}, 120, 'land_0.kn5', '\r\n[SHADER_REPLACEMENT_...]\r\nMATERIALS = m_2\r\nDISABLE_FAR_PLANE_CLIPPING = 1\r\n'));
