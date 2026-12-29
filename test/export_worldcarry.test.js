// export_worldcarry.test.js: node --test test/export_worldcarry.test.js. The pieces of a written track carried by its own script (src/export/worldcarry.js, script/carry.lua): each mesh is in its model or in the list, once and whole, or
// nothing is changed; and, played over a made-up scene, what is to be seen stands. The played ones need something that can run Lua: T180_WASMOON names a folder with the package wasmoon in it; without it they are skipped.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const C = require('../src/export/worldcarry.js'), { writeKn5 } = require('../src/export/kn5write.js'), { writeVao } = require('../src/export/look/vao.js');
const PLAYER = process.env.T180_WASMOON, skip = PLAYER ? false : 'T180_WASMOON does not name a folder with wasmoon in it';
const ONE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], HEAD = "; written by the track builder: how the hub's world looks in the game\r\n", AHEAD = 250, KEEP = 350;
const rnd = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
// a model out of [name, paint, from, to, x, z, drawn]
function model(meshes) {
  const worn = [...new Set(meshes.map((m) => m[1]))];
  return Buffer.from(writeKn5({ textures: [], materials: worn.map((name) => ({ name, shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0, props: [], samplers: [] })), root: { type: 'dummy', name: 'root', matrix: ONE, children: meshes.map(([name, m, from, to, x = 0, z = 0, drawn = true]) => ({ type: 'mesh', name, material: worn.indexOf(m), castShadows: true, visible: true, transparent: false, renderable: drawn, lodIn: from, lodOut: to, positions: Float32Array.of(x, 0, z, x + 1, 0, z, x, 1, z), normals: Float32Array.of(0, 0, 1, 0, 0, 1, 0, 0, 1), uvs: Float32Array.of(0, 0, 1, 0, 0, 1), indices: Uint16Array.of(0, 1, 2) })) } }));
}
const LAND = [['LAND_a', 'rock', 0, 300], ['LAND_a_far', 'rock_far', 300, 2000], ['LAND_b', 'rock', 0, 300, 900, 0], ['LAND_b_far', 'rock_far', 300, 2000, 900, 0], ['LAND_end', 'rock_far', 2000, 1e6]];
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
  const to = path.join(top, 't180b_b'), { plan } = C.twin(dir, to), k = plan.parcels.findIndex((q) => q.pieces.some((p) => p.name === 'LAND_a')), p = plan.parcels[k].pieces.find((q) => q.name === 'LAND_a'), b = fs.readFileSync(path.join(to, C.BESIDE, `${String(k).padStart(5, '0')}.bin`)); assert.deepEqual([0, 1, 2].map((i) => b[p.at + 44 * i + 40]), [0, 128, 255]);
}));
// a disk that spoils one written thing: whatever it is, nothing of the track is changed and no twin is left
for (const [what, spoil] of [['a point of a carried piece', (f, d) => (/00000\.bin$/.test(f) ? (d = Buffer.from(d), d[5] ^= 1, d) : d)], ['a corner', (f, d) => (/00000\.bin$/.test(f) ? (d = Buffer.from(d), d[132] ^= 1, d) : d)], ['a piece named twice in the list', (f, d) => (/carry\.list$/.test(f) ? (d = Buffer.from(d), d.copy(d, 4 * (3 + 3 * d.readFloatLE(4)) + 40, 4 * (3 + 3 * d.readFloatLE(4)), 4 * (3 + 3 * d.readFloatLE(4)) + 40), d) : d)], ['a piece cut out of its file', (f, d) => (/00001\.bin$/.test(f) ? d.subarray(0, d.length - 4) : d)]]) test(`${what} spoiled on its way to the disk: the twin is not written`, (t) => within(LAND, ({ top, dir }) => {
  const was = bytesOf(dir), to = path.join(top, 't180b_b'), write = fs.writeFileSync; t.mock.method(fs, 'writeFileSync', (f, d, ...more) => write(f, spoil(String(f), d), ...more)); assert.throws(() => C.twin(dir, to), /nothing was changed/); t.mock.restoreAll(); assert.equal(fs.existsSync(to), false); assert.deepEqual(bytesOf(dir), was);
}));
test('a track whose pieces are carried already is refused', () => within(LAND, ({ dir }) => { C.intoFolder(dir); const is = bytesOf(dir); assert.throws(() => C.intoFolder(dir), /already/); assert.deepEqual(bytesOf(dir), is); }));

const GAME = `
NOW, LOG, LIVE, MADE, GONE, WAITING, BUFFERS, SLOW, HIDDEN = 0, {}, {}, 0, 0, {}, 0, 3, {}
os.preciseClock = function() NOW = NOW + 1e-5 return NOW end
CAM = { x = 0, y = 0, z = 0 }
local P = {} P.__index = P P.__add = function(a, n) return setmetatable({ text = a.text, at = a.at + n }, P) end
ffi = { cast = function(_, text) return setmetatable({ text = text, at = 0 }, P) end, copy = function(to, from, n) to.is = from.text:sub(from.at + 1, from.at + n) end }
local function buf(n) BUFFERS = BUFFERS + 1 return { raw = {}, _size = n, size = function(s) return s._size end } end
local N = {} N.__index = N N.__len = function(s) return s.n or 0 end
function N:createNode() return setmetatable({}, N) end function N:setShadows() end function N:setTransparent() end function N:setMaterialsFrom(m) self.worn = m.part end function N:materialName() return 'paint' end
function N:setVisible(on) assert(not self.gone, 'shown after it was let go') self.on = on end
function N:findMeshes() return setmetatable({ n = PAINTS, at = function(_, i) return setmetatable({ part = i - 1 }, N) end }, N) end
function N:name() return 'CARRIES_' .. self.part end
function N:createMesh(name, paint, v, i, stays, away) assert(not away, 'the buffer was given away') local k = tonumber(name:match('%d+$')) assert(not LIVE[k], 'made twice') assert(#v.raw.is == 44 * v._size and #i.raw.is == 2 * i._size, 'the wrong length') MADE = MADE + 1 local m = setmetatable({ k = k, points = v.raw.is, size = v._size }, N) LIVE[k] = m return m end
function N:getVertices() local n = self.size return { size = function() return n end } end
function N:dispose() assert(not self.gone, 'let go twice') self.gone = true GONE = GONE + 1 LIVE[self.k] = nil end
ac = { log = function(t) LOG[#LOG + 1] = t end, dirname = function() return '' end, getSim = function() return { cameraPosition = CAM } end, findNodes = function() return setmetatable({}, N) end, VertexBuffer = buf, IndicesBuffer = buf }
local function text(f) return FILES[f:match('[^/]+$')] end
io.load = text io.loadAsync = function(f, back) WAITING[#WAITING + 1] = { left = SLOW, f = f, back = back } end
script = {}
function at(x, y, z, n) CAM.x, CAM.y, CAM.z = x, y, z for _ = 1, n do local w = WAITING WAITING = {} for _, q in ipairs(w) do q.left = q.left - 1 if q.left <= 0 then q.back(nil, text(q.f)) else WAITING[#WAITING + 1] = q end end script.update(0.01) end end
function told() local on, there = {}, {} for k, m in pairs(LIVE) do there[#there + 1] = k if m.on then on[#on + 1] = k assert(m.worn, 'shown without its paint') end end return table.concat(on, ' ') .. '|' .. table.concat(there, ' ') .. '|' .. MADE .. '|' .. GONE .. '|' .. BUFFERS .. '|' .. table.concat(LOG, '/') end
`;
const SPANS = [[0, 200], [200, 900], [900, 4000]];
async function game(act, each = 120) {
  const r = rnd(7), land = Array.from({ length: each }, (_, i) => [(r() * 2 - 1) * 3000, (r() * 2 - 1) * 3000, i]).flatMap(([x, z, i]) => SPANS.map(([from, to], v) => [`P_${i}_${v}`, `m_${v}`, from, to, x, z]));
  const { made, bin } = within(land, ({ dir }) => { const made = C.intoFolder(dir), at = path.join(dir, C.BESIDE); return { made, bin: Object.fromEntries(fs.readdirSync(at).map((f) => [f, fs.readFileSync(path.join(at, f)).toString('hex')])) }; });
  const { LuaFactory } = require(PLAYER), lua = await new LuaFactory().createEngine(); await lua.doString(GAME); await lua.doString(`FILES = { ${Object.entries(bin).map(([f, h]) => `['${f}'] = '${h}'`).join(', ')} } for f, h in pairs(FILES) do FILES[f] = h:gsub('..', function(x) return string.char(tonumber(x, 16)) end) end PAINTS = ${made.paints}`); await lua.doString(C.scriptOf());
  const run = lua.global.get('at'), said = lua.global.get('told'), ks = (s) => new Set(s ? s.split(' ').map((v) => Number(v) - 1) : []), pieces = made.plan.pieces;
  const due = (eye, room = 0) => new Set(pieces.flatMap((p, i) => { const d = Math.hypot(...p.ball.slice(0, 3).map((v, c) => v - eye[c])); return d >= p.from - room && d < p.to + room ? [i] : []; }));
  await act({ pieces, due, at: async (eye, n) => run(...eye, n), told: () => { const [on, there, m, g, buffers, log] = said().split('|'); return { on: ks(on), there: ks(there), made: Number(m), gone: Number(g), buffers: Number(buffers), log }; }, lua }); lua.global.close();
}
const lacks = (want, has) => [...want].filter((k) => !has.has(k));
test('the first picture has all that is to be seen, and a drive never lacks a piece', { skip }, () => game(async ({ due, at, told }) => {
  await at([0, 2, 0], 1); assert.deepEqual(lacks(due([0, 2, 0]), told().on), []);
  for (let i = 1; i < 900; i++) { const eye = [i * 2.5, 2, Math.sin(i / 90) * 700]; await at(eye, 1); assert.deepEqual(lacks(due(eye), told().on), [], `at step ${i}`); }
  const eye = [899 * 2.5, 2, Math.sin(899 / 90) * 700]; await at(eye, 60); const t = told(); assert.deepEqual([...t.on].sort(), [...due(eye)].sort()); assert.ok(t.gone > 0); assert.equal(t.buffers, 2);
}));
test('after a jump nothing is hidden or let go before all stands that is to be seen there', { skip }, () => game(async ({ due, at, told }) => {
  await at([-2500, 2, -2500], 30); const before = told(); await at([2500, 2, 2500], 1); const now = told(); assert.ok(lacks(due([2500, 2, 2500]), now.on).length > 0); assert.deepEqual(lacks(before.on, now.on), []);
  await at([2500, 2, 2500], 80); const t = told(); assert.deepEqual([...t.on].sort(), [...due([2500, 2, 2500])].sort()); assert.match(t.log, /late: \d+ files stood/);
}));
test('what is far behind is let go, by the file', { skip }, () => game(async ({ pieces, due, at, told }) => { await at([-2900, 2, -2900], 30); await at([2900, 2, 2900], 120); const near = due([2900, 2, 2900], KEEP), t = told(), alone = [...t.there].filter((k) => !near.has(k)); assert.ok(t.there.size < pieces.length); assert.ok(alone.length < pieces.length / 10); }));
