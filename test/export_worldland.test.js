// export_worldland.test.js: node --test test/export_worldland.test.js. The hub's land cut into meshes for a kn5 (src/export/worldland.js): nothing lost, walls apart
// from ground, and every point finding its colour at the right place on its sheet. On a small made-up land: a plain with a steep round hill and a trench.
const test = require('node:test'), assert = require('node:assert/strict');
const { sheetsOf, stepsOf, tileMeshes, painter, SPAN, WALL_NY } = require('../src/export/worldland.js'), { validateScene } = require('../src/export/scene.js');

const height = (x, z) => 200 / (1 + Math.exp((Math.hypot(x - 1100, z + 900) - 300) / 12)) - 30 * Math.exp(-(((x + 700) / 60) ** 2)) + 3 * Math.sin(x / 170);
async function madeLand() {
  const L = await import('../app/home/world/outside/land.js'), V = L.TILE_N + 1, tiles = [], size = 20 * L.TILE_N;
  const add = (x0, z0, step) => { const heights = new Float32Array(V * V); for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) heights[j * V + i] = height(x0 + i * step, z0 + j * step); tiles.push({ x0, z0, step, heights, cover: null }); };
  for (let z0 = -L.HALF; z0 < L.HALF; z0 += size) for (let x0 = -L.HALF; x0 < L.HALF; x0 += size) if (x0 === -size / 2 && z0 === x0) for (const x of [x0, 0]) for (const z of [z0, 0]) add(x, z, 10); else add(x0, z0, 20);   // the middle one in four, that end at the line between sheets
  return Object.assign(L.parseLand(L.packLand(tiles, new Uint8Array(L.SKY_N * L.SKY_N))), { indexFor: L.indexFor, TILE_N: L.TILE_N });
}
const ready = madeLand().then((land) => { const S = sheetsOf(land), t = land.tiles.find((q) => q.x0 === 0 && q.z0 === -1280); return { land, S, t, m: tileMeshes(land, t, S) }; });
function faces(m) { const P = m.positions, out = []; for (let i = 0; i < m.indices.length; i += 3) { const q = [...m.indices.slice(i, i + 3)], p = q.map((v) => [P[3 * v], P[3 * v + 1], P[3 * v + 2]]), e = p[1].map((v, k) => v - p[0][k]), f = p[2].map((v, k) => v - p[0][k]), c = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...c); out.push({ q, p, n: c.map((v) => v / l), plan: c[1] / 2 }); } return out; }
const plan = (list) => list.flatMap(faces).reduce((s, f) => s + f.plan, 0);

test('near, middle, far and what is hit each cover the whole tile once', async () => { const { t, m } = await ready; for (const list of [m.near, m.mid, m.far, [m.hit]]) assert.ok(Math.abs(plan(list) / t.size ** 2 - 1) < 1e-4, `${plan(list)} of ${t.size ** 2}`); });
test('steep faces and level ground are never in one near mesh', async () => { const { m } = await ready, walls = m.near.filter((q) => q.skin === 'wall').flatMap(faces);
  assert.ok(walls.length > 50, `${walls.length} steep faces`); assert.ok(walls.every((f) => f.n[1] < WALL_NY + 1e-4));
  for (const f of m.near.filter((q) => q.skin === 'floor').flatMap(faces)) assert.ok(f.n[1] >= WALL_NY - 1e-4 || Math.abs(f.n[1]) < 1e-3, 'only a skirt may stand upright in the ground'); });
test('a metre is as long on the sheet up a wall as along it', async () => { const { m } = await ready; for (const w of m.near.filter((q) => q.skin === 'wall')) for (const f of faces(w)) { const a = Math.abs(f.n[0]) > Math.abs(f.n[2]) ? 2 : 0;
  for (const [i, j] of [[0, 1], [1, 2]]) { const du = (w.uvs[2 * f.q[j]] - w.uvs[2 * f.q[i]]) * SPAN, dv = (w.uvs[2 * f.q[j] + 1] - w.uvs[2 * f.q[i] + 1]) * SPAN; assert.ok(Math.abs(Math.abs(du) - Math.abs(f.p[j][a] - f.p[i][a])) < 0.02 && Math.abs(dv - (f.p[j][1] - f.p[i][1])) < 0.02); } } });
test('seen from outside, a picture on a wall is never mirrored', async () => { const { m } = await ready, ways = new Set(); for (const w of m.near.filter((q) => q.skin === 'wall')) for (const f of faces(w)) { const [a, b, c] = f.q.map((v) => [w.uvs[2 * v], w.uvs[2 * v + 1]]), turn = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  ways.add(Math.abs(f.n[0]) > Math.abs(f.n[2]) ? (f.n[0] > 0 ? '+x' : '-x') : f.n[2] > 0 ? '+z' : '-z'); assert.ok(turn > 0, `a face that looks ${f.n}`); }
  assert.equal(ways.size, 4, 'walls that look all four ways were tried'); });
test('ground is coloured from the upper half of a sheet and walls from the lower', async () => { const { m } = await ready; for (const q of m.near) for (let i = 0; i < q.uvs.length; i += 2) { const [u, v] = [q.uvs[i], q.uvs[i + 1]]; assert.ok(u >= 0 && u <= 1 && (q.skin === 'wall' ? v >= 0 && v <= 0.5 : v >= 0.5 && v <= 1), `${q.skin} ${u} ${v}`); } });
test('ground faces look up', async () => { const { m } = await ready; for (const f of [...m.near.filter((q) => q.skin === 'wall'), m.hit].flatMap(faces)) assert.ok(f.n[1] > 0); });
test('each step of detail ends where the next begins, from the eye to the end', async () => { const { land, t, m } = await ready; const l = [m.near[0], m.mid[0], m.far[0]]; assert.equal(l[0].lodIn, 0); assert.equal(l[0].lodOut, l[1].lodIn); assert.equal(l[1].lodOut, l[2].lodIn); assert.equal(l[2].lodOut, 20000);
  assert.deepEqual(stepsOf({ step: 20, size: 2560 }).map((q) => q.k), [1], 'the widest tiles keep all their points'); assert.throws(() => stepsOf(t, 0), /reach/); });
test('what is hit is sand to the game and is not drawn', async () => { const { m } = await ready; assert.match(m.hit.name, /^1SAND_/); assert.ok(!m.hit.visible && !m.hit.renderable); assert.ok([...m.near, ...m.far].every((q) => !/^\d/.test(q.name))); });
test('a tile across the line between sheets is cut there', async () => { const { land, S } = await ready, t = land.tiles.find((q) => q.x0 < 0 && q.x0 + q.size > 0), m = tileMeshes(land, t, S); assert.ok(new Set(m.near.map((q) => q.sheet)).size > 1); assert.ok(Math.abs(plan(m.near) / t.size ** 2 - 1) < 1e-4); });
test('a tile that ends at the line between sheets stays on its own', async () => { const { land, S } = await ready, t = land.tiles.find((q) => q.x0 === -1280 && q.z0 === -1280); assert.equal(tileMeshes(land, t, S).far.length, 1); });
test('a dot of the sheet shows the land where its face stands', async () => { const { land, S, t, m } = await ready; for (const skin of ['floor', 'wall']) { const q = m.near.find((v) => v.skin === skin), at = painter(land, [t], S, q.sheet, 1024); let seen = 0;
  for (const f of faces(q)) { if (Math.abs(f.n[1]) < 1e-3) continue; const uv = [0, 1].map((k) => f.q.reduce((s, v) => s + q.uvs[2 * v + k], 0) / 3), d = at(...uv); if (!d) continue; seen++; assert.ok(Math.abs(d.y - land.at(d.x, d.z)) < 0.02, `${skin}: ${d.y} against ${land.at(d.x, d.z)}`); }
  assert.ok(seen > 50, `${skin}: ${seen} dots`); } });
test('a dot no face uses shows nothing', async () => { const { land, S, t, m } = await ready, at = painter(land, [t], S, m.near[0].sheet, 256); assert.equal(at(0.001, 0.501), null); });
test('a land too high for a strip is refused', () => assert.throws(() => sheetsOf({ tiles: [{ step: 20, lo: 0, hi: 600 }] }), /a strip holds/));
test('the meshes are ones the exporter takes', async () => { const { m } = await ready, children = [...m.near, ...m.mid, ...m.far, m.hit].map((q) => ({ ...q, material: 0 }));
  validateScene({ textures: [], materials: [{ name: 'm', shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0, props: [], samplers: [] }], root: { type: 'dummy', name: 'r', matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], children } }); for (const q of children) assert.ok(q.positions.length / 3 <= 32768); });
