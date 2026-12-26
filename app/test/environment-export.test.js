// environment-export.test.js: node --test app/test/environment-export.test.js. The scene somebody brought in goes along into Assetto Corsa (app/export/environmentexport.js, src/export/environment.js,
// src/export/look/own.js): read as the builder's view reads it, written, and read back out of the kn5.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), zlib = require('node:zlib');
const { valley, picture, glbOf, sceneOf } = require('./fixtures/own-environment.js'), F = require('../core/environmentfile.js'), SX = require('../export/environmentexport.js'), E = require('../../src/export/environment.js'), own = require('../../src/export/look/own.js');
const { readScene } = require('../../src/lookmatch/kn5scene.js'), { decodeDds } = require('../../src/lookmatch/dds.js');
const OWN = `own-${'a'.repeat(28)}`, doc = { world: OWN, environment: { name: 'My valley', sha: 'b'.repeat(64) } }, now = async () => {};
/** The fixture's own small PNGs (colour type 2, rows as they are), shrunk by leaving dots out. */
const open = async (b, side) => { const v = new DataView(b.buffer, b.byteOffset), w = v.getUint32(16), h = v.getUint32(20); let at = 8, data = []; while (at < b.length) { const n = v.getUint32(at); if (Buffer.from(b.subarray(at + 4, at + 8)).toString() === 'IDAT') data.push(b.subarray(at + 8, at + 8 + n)); at += n + 12; }
  const raw = zlib.inflateSync(Buffer.concat(data)), k = Math.max(1, Math.ceil(Math.max(w, h) / side)), W = Math.ceil(w / k), H = Math.ceil(h / k), rgba = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * k * (w * 3 + 1) + 1 + x * k * 3; rgba.set([raw[o], raw[o + 1], raw[o + 2], 255], 4 * (y * W + x)); } return { width: W, height: H, rgba }; };
const piece = (j, more = {}) => ({ sha: 's', glb: F.inspect(glbOf(j)).glb, at: [0, 0, 0], turn: 0, size: 1, ...more });
async function scenes(where, says = []) { const { readBare } = await import('../preview/ownworld.js'); return SX.createSceneExport({ E, own, read: readBare, picture: open, piecesOf: async () => where, say: (t) => says.push(t) }); }
async function written(where, name = 't180b_x') { const s = await (await scenes(where)).prepare(doc, now); assert.ok(s.went, s.words); return { s, kn5s: (await s.files(name)).map((f) => { const k = readScene(f.bytes); return { ...k, textures: k.textures.map((t) => ({ name: t.name, data: t.bytes })), meshes: k.meshes.map((m) => ({ name: m.name, positions: m.pos, normals: m.nrm, uvs: m.uv, indices: m.idx })) }; }) }; }
const meshes = (r) => r.kn5s.flatMap((k) => k.meshes), kind = (m) => (/^1SCENE_/.test(m.name) ? 'ground' : /^1WALL/.test(m.name) ? 'wall' : 'seen'), tris = (r, what) => meshes(r).filter((m) => !what || kind(m) === what).reduce((a, m) => a + m.indices.length / 3, 0);
const cube = (s = 1, { turned = false } = {}) => { const p = [], k = []; for (const [ax, d] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { const u = (ax + 1) % 3, v = (ax + 2) % 3, o = p.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = [0, 0, 0]; q[ax] = d * s; q[u] = a * d * s; q[v] = b * s; p.push(...q); } k.push(...(turned ? [o, o + 2, o + 1, o, o + 3, o + 2] : [o, o + 1, o + 2, o, o + 2, o + 3])); } return { positions: new Float32Array(p), indices: new Uint16Array(k) }; };
const sheet = (s = 50) => ({ positions: new Float32Array([-s, 0, -s, s, 0, -s, s, 0, s, -s, 0, s]), indices: new Uint16Array([0, 2, 1, 0, 3, 2]) });
const outward = (m) => { let v = 0; const P = m.positions; for (let t = 0; t < m.indices.length; t += 3) { const [a, b, c] = [0, 1, 2].map((j) => { const i = 3 * m.indices[t + j]; return [P[i], P[i + 1], P[i + 2]]; }); v += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); } return v / 6; };

test('in the game the ground lies under every place where the builder had it, for pieces moved, turned and sized', async () => {
  const { readBare } = await import('../preview/ownworld.js'), { groundOfShapes, groundOfPieces } = await import('../preview/ownground.js');
  const v = valley(), pieces = [piece(v), { ...piece(v), at: [900, 12, -300], turn: 0.7, size: 0.5 }], r = await written({ plain: null, pieces }), { scene } = await readBare(pieces[0].glb), shapes = []; scene.traverse((o) => { if (o.isMesh) shapes.push({ positions: o.geometry.attributes.position.array, indices: o.geometry.index.array, matrix: o.matrixWorld.elements }); });
  const g = await groundOfShapes(shapes), builder = groundOfPieces(pieces.map((p) => ({ ground: g, at: p.at, turn: p.turn, size: p.size }))), solid = meshes(r).filter((m) => kind(m) !== 'seen'), game = await groundOfShapes(solid.map((m) => ({ positions: Float32Array.from(m.positions), indices: Uint32Array.from(m.indices), matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] })));
  let met = 0; for (let i = 0; i < 400; i++) { const x = -590 + (i * 137) % 1750, z = -590 + (i * 211) % 1180, a = builder.under(x, 500, z), b = game.under(x, 500, z); assert.equal(b.kind, a.kind, `${x} ${z}`); if (a.kind === 'none') continue; met++; assert.ok(Math.abs(a.y - b.y) < 2e-3, `${x} ${z}: ${a.y} in the builder, ${b.y} in the game`); } assert.ok(met > 200, `${met}`);
});
test('what leans less than 60 degrees is ground, what is steeper is a wall', async () => {
  const lean = (d) => { const c = Math.cos(d * Math.PI / 180), s = Math.sin(d * Math.PI / 180); return { positions: new Float32Array([0, 0, 0, 0, 0, 10, 10 * c, 10 * s, 0]), indices: new Uint16Array([0, 1, 2]) }; };
  for (const [d, what] of [[0, 'ground'], [59, 'ground'], [61, 'wall'], [90, 'wall']]) { const r = await written({ plain: null, pieces: [piece(sceneOf([lean(d)]))] }); assert.deepEqual(meshes(r).map(kind), [what], `${d}`); }
});
test('a thing that is shut all round gets no backs, and one that is inside out is turned', async () => {
  for (const turned of [false, true]) { const r = await written({ plain: null, pieces: [piece(sceneOf([cube(1, { turned })], { materials: [{ doubleSided: true }] }))] }); assert.equal(tris(r), 12); assert.ok(meshes(r).reduce((a, m) => a + outward(m), 0) > 7.9, 'its faces look outward'); }
});
test('an open sheet of ground is driven on from above and only looked at from below', async () => {
  const r = await written({ plain: null, pieces: [piece(sceneOf([sheet()], { materials: [{ doubleSided: true }] }))] }); assert.deepEqual([tris(r, 'ground'), tris(r, 'seen'), tris(r)], [2, 2, 4]);
  const ups = (m) => m.normals.filter((_, i) => i % 3 === 1); assert.ok(meshes(r).every((m) => ups(m).every((y) => (kind(m) === 'ground' ? y > 0.99 : y < -0.99))));
});
test('a sheet that lies face down is ground all the same when both its sides are drawn', async () => {
  const s = sheet(); s.indices = new Uint16Array([0, 1, 2, 0, 2, 3]); assert.equal(tris(await written({ plain: null, pieces: [piece(sceneOf([s], { materials: [{ doubleSided: true }] }))] }), 'ground'), 2);
});
test('a thing mirrored in Blender keeps its outside out', async () => {
  const j = sceneOf([cube()]); j.json.nodes[0].scale = [-1, 1, 1]; const r = await written({ plain: null, pieces: [piece(j)] }); assert.ok(meshes(r).reduce((a, m) => a + outward(m), 0) > 7.9);
});
test('the car passes through glass and cut-out leaves', async () => {
  for (const [m, shader] of [[{ alphaMode: 'BLEND', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 0.3] } }, 'ksPerPixelReflection'], [{ alphaMode: 'MASK' }, 'ksPerPixelMultiMap_AT']]) { const r = await written({ plain: null, pieces: [piece(sceneOf([sheet()], { materials: [m] }))] }); assert.deepEqual(meshes(r).map(kind), ['seen']); assert.equal(r.kn5s[0].materials[0].shader, shader); }
});
test('a mesh larger than the game takes is split, and no face is lost', async () => {
  const n = 420, P = [], I = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) P.push(i, Math.sin(i / 9) * Math.cos(j / 7), j); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  const r = await written({ plain: null, pieces: [piece(sceneOf([{ positions: new Float32Array(P), normals: new Float32Array(P.map((_, i) => (i % 3 === 1 ? 1 : 0))), indices: new Uint32Array(I) }]))] }), all = meshes(r); assert.ok(all.length > 2); assert.ok(all.every((m) => m.positions.length / 3 <= 65535)); assert.equal(tris(r), n * n * 2);
});
test('a picture keeps its colours, and its top stays its top', async () => {
  const j = sceneOf([{ ...sheet(), uv: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]) }], { materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }], pictures: [picture(8, 8, (x, y) => (y < 4 ? [200, 30, 20] : [20, 40, 210]))] }), r = await written({ plain: null, pieces: [piece(j)] }), k = r.kn5s[0], m = k.meshes[0];
  const t = k.textures.find((q) => q.name === k.materials[0].samplers.txDiffuse), img = decodeDds(t.data); assert.deepEqual([...img.rgba.subarray(0, 3)], [200, 30, 20]); assert.deepEqual([...img.rgba.subarray(4 * 7 * 8, 4 * 7 * 8 + 3)], [20, 40, 210]);
  const i = [...Array(4).keys()].find((q) => m.positions[3 * q] < 0 && m.positions[3 * q + 2] < 0); assert.deepEqual([m.uvs[2 * i], m.uvs[2 * i + 1]], [0, 0], 'the corner that had the picture\'s top left still has it');
});
test('a dent in a normal map stays a dent: green points the other way in the game', async () => {
  const j = sceneOf([{ ...sheet(), uv: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]) }], { materials: [{ normalTexture: { index: 0 } }], pictures: [picture(4, 4, () => [128, 200, 220])] }), k = (await written({ plain: null, pieces: [piece(j)] })).kn5s[0], t = k.textures.find((q) => q.name === k.materials[0].samplers.txNormal); assert.ok(decodeDds(t.data).rgba[1] < 70);
});
test('a face whose points have colours of their own takes their middle colour', async () => {
  const j = sceneOf([sheet()]), add = new Float32Array([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0]), at = j.bin.length, bin = new Uint8Array(at + add.byteLength); bin.set(j.bin); bin.set(new Uint8Array(add.buffer), at); j.bin = bin; j.json.buffers[0].byteLength = bin.length;
  j.json.bufferViews.push({ buffer: 0, byteOffset: at, byteLength: add.byteLength }); j.json.accessors.push({ bufferView: j.json.bufferViews.length - 1, componentType: 5126, count: 4, type: 'VEC3' }); j.json.meshes[0].primitives[0].attributes.COLOR_0 = j.json.accessors.length - 1;
  const k = (await written({ plain: null, pieces: [piece(j)] })).kn5s[0], m = k.meshes[0], img = decodeDds(k.textures.find((t) => t.name === k.materials[0].samplers.txDiffuse).data), o = 4 * (Math.floor(m.uvs[1] * img.height) * img.width + Math.floor(m.uvs[0] * img.width)); assert.deepEqual([...img.rgba.subarray(o, o + 3)], [255, 0, 0]);
});
test('pictures that would not fit are made smaller, the largest first', () => { const s = SX.sidesOf([[8192, 8192], [4096, 4096], [512, 512]], 100e6); assert.deepEqual(s, [2048, 2048, 512]); assert.deepEqual(SX.sidesOf([[1024, 512]]), [1024]); });

const track = () => { const f = (p, t) => ({ path: p, bytes: new TextEncoder().encode(t) }); return [f('t180b_x.kn5', 'road'), f('models.ini', '[MODEL_0]\nFILE=t180b_x.kn5\nPOSITION=0,0,0\nROTATION=0,0,0\n'), f('data/surfaces.ini', '[SURFACE_0]\nKEY=PIT\n\n[SURFACE_1]\nKEY=GRIP080\n'), f('.t180b-builder.json', '{"tool":"t180-track-builder","files":["t180b_x.kn5"]}')]; };
test('the scene stands beside the track in a file of its own, and the track\'s own model is the same to the letter', async () => {
  const s = await (await scenes({ plain: null, pieces: [piece(valley())] })).prepare(doc, now), before = track(), out = (await s.lay({ folders: [{ folder: 't180b_x', files: before }] })).folders[0].files, at = (p) => new TextDecoder().decode(out.find((f) => f.path === p).bytes);
  assert.equal(at('t180b_x.kn5'), 'road'); assert.ok(out.some((f) => f.path === 't180b_x_scene.kn5')); assert.match(at('models.ini'), /\[MODEL_1\]\nFILE=t180b_x_scene\.kn5\nPOSITION=0,0,0/); assert.match(at('data/surfaces.ini'), /\[SURFACE_2\]\n.*\nKEY=SCENE\nFRICTION=1/); assert.deepEqual(JSON.parse(at('.t180b-builder.json')).files, ['t180b_x.kn5', 't180b_x_scene.kn5']);
});
test('what goes along is counted and said before the export begins, with the rule for ground', async () => {
  const says = []; const s = await (await scenes({ plain: null, pieces: [piece(valley())] }, says)).prepare(doc, now); assert.match(says.at(-1), /^exporting… My valley goes along: 12,836 triangles in \d+ meshes, 1 MB of pictures\. The car drives on what leans less than 60°/); assert.equal(says.at(-1), `exporting… ${s.words}`);
});
test('plain ground under set-down things goes along too', async () => { const r = await written({ plain: -0.3, pieces: [piece(sceneOf([cube(5)]))] }); const flat = meshes(r).filter((m) => kind(m) === 'ground').flatMap((m) => [...m.positions].filter((_, i) => i % 3 === 1)); assert.ok(flat.some((y) => Math.abs(y + 0.3) < 1e-6)); assert.equal(tris(r, 'wall'), 10); });
test('a scene that cannot go says why, and the track goes alone, untouched', async () => {
  const broken = { sha: 's', glb: new Uint8Array(30), at: [0, 0, 0], turn: 0, size: 1 }, out = { folders: [{ folder: 't180b_x', files: track() }] }, quiet = console.error; console.error = () => {};
  try { for (const [where, why] of [[null, /My valley did not go along: it is not on this PC\. The track was exported without it$/], [{ plain: null, pieces: [broken] }, /did not go along: This file could not be read/], [{ plain: null, pieces: [] }, /nothing stands in it/]]) { const says = [], s = await (await scenes(where, says)).prepare(doc, now); assert.match(s.words, why); assert.equal(says.at(-1), `exporting… ${s.words}`); assert.equal(await s.lay(out), out); } } finally { console.error = quiet; }
});
test('a scene too large for the game stays behind before any work is done on it, with its number', async () => {
  const j = sceneOf([{ positions: new Float32Array([0, 0, 0, 0, 0, 1, 1, 0, 0]), indices: new Uint16Array(300000) }]); j.json.nodes = Array.from({ length: 81 }, () => ({ mesh: 0 })); j.json.scenes[0].nodes = j.json.nodes.map((_, i) => i); const quiet = console.error; console.error = () => {};
  try { const s = await SX.createSceneExport({ E, own, read: () => assert.fail('read'), piecesOf: async () => ({ plain: null, pieces: [piece(j)] }) }).prepare(doc, now); assert.equal(s.went, false); assert.match(s.words, /did not go along: it has 8\.1 million triangles; the most that can go along is 8 million\. In Blender the Decimate/); } finally { console.error = quiet; }
});
test('a track on plain ground or in the hub\'s desert is not asked about at all', async () => { const s = SX.createSceneExport({ E, own, piecesOf: () => assert.fail('asked'), read: () => assert.fail('read'), say: () => assert.fail('said') }); assert.equal(await s.prepare({}), null); assert.equal(await s.prepare({ world: 'desert' }), null); });
