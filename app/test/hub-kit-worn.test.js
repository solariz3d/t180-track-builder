// hub-kit-worn.test.js: node --test app/test/hub-kit-worn.test.js
// ONE GRAPH FOR EVERY MATERIAL THAT SAYS THE SAME (app/home/world/kit/worn.js): what three knows a shader by is the same for two places' steel, and what tells them apart stands with the material.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), url = require('url'), fs = require('fs');
const at = (f) => import(url.pathToFileURL(path.join(__dirname, '../home/world', f)).href);
const open = async () => { const THREE = await at('../../vendor/three/build/three.webgpu.js'), [S, W, L, Sh] = await Promise.all(['surface', 'worn', 'light', 'shadow'].map((f) => at(`kit/${f}.js`))), rows = W.openShadowRows({ readAt: Sh.readAt, readLamps: Sh.readLamps });
  const table = JSON.parse(fs.readFileSync(path.join(__dirname, '../home/world/assets/kit/surfaces.json'), 'utf8')), was = globalThis.fetch; globalThis.fetch = () => new Promise(() => {});
  const s = S.makeSurfaces({ base: 'http://x/', table, light: L.makeLight({ toSun: new THREE.Vector3(0, 1, 0) }), shadows: rows }), place = (x, lamps = []) => { const q = Sh.makeShadow({ center: [x, 0, 0], radius: 20 + x, lamps }); rows.enter(q); return q; };
  return { THREE, W, Sh, s, place, rows, close: () => { globalThis.fetch = was; } }; };

test('two places and any two looks of one surface share a graph; another surface, the far one and one with no shadow do not', async () => {
  const { s, place, close } = await open(); try { const a = place(1), b = place(2), key = (o, n = 'painted') => s.surface(n, o).customProgramCacheKey(), one = key({ shadow: a, colour: [1, 0, 0] });
    assert.equal(key({ shadow: b, rust: 0, wear: 0.1 }), one); assert.notEqual(s.surface('painted', { shadow: a, colour: [1, 0, 0] }), s.surface('painted', { shadow: b, rust: 0, wear: 0.1 }));
    for (const other of [key({ shadow: a, far: true }), key({}), key({ shadow: a }, 'concrete'), key({ shadow: a, copies: 'list' })]) assert.notEqual(other, one); } finally { close(); }
});
test('gravel that takes its place\'s colour, and a patch that runs out into the land, have graphs of their own', async () => {
  const { s, place, close } = await open(); try { const a = place(1), key = (o) => s.surface('gravel', { shadow: a, ...o }).customProgramCacheKey(), plain = key({}); assert.notEqual(key({ local: 0.6 }), plain); assert.notEqual(key({ edge: { x: 0, z: 0, r: 9 } }), plain); assert.equal(key({ rust: 0.1 }), plain);
    const both = (local) => s.surfaces([{ name: 'gravel', opts: { local } }, { name: 'steel' }], { shadow: a }).customProgramCacheKey(); assert.notEqual(both(0.6), both(0)); } finally { close(); }
});
test('each material hands over its own row and its own place\'s shadow', async () => {
  const { s, place, close } = await open(); try { const a = place(1), b = place(2), m = s.surface('painted', { shadow: a }), n = s.surface('painted', { shadow: b, rust: 0 }); assert.equal(m.worn.shadow, a); assert.equal(n.worn.shadow, b); assert.notEqual(m.worn.shadowRow, n.worn.shadowRow); assert.notDeepEqual(m.worn.rows, n.worn.rows); } finally { close(); }
});
test('a uniform of the wearer\'s is the drawn material\'s, one after another', async () => {
  const { W, THREE, close } = await open(); try { const u = W.ofWorn(0, 'float', (w) => w.power), mat = (power) => W.wornBy(new THREE.MeshBasicNodeMaterial(), { power }), draw = (material) => { u.update({ material }); return u.value; }; assert.equal(draw(mat(4)), 4); assert.equal(draw(mat(7)), 7); assert.equal(draw(new THREE.MeshBasicNodeMaterial()), 7); } finally { close(); }
});
test('a place\'s row on the card follows its sun, and says where its lamps are', async () => {
  const { THREE, Sh, W } = await open(), S = Sh.makeShadow({ center: [5, 6, 7], radius: 20, lamps: [{ at: [1, 2, 3], reach: 9, power: 2, colour: [1, 0.5, 0.25] }] }), was = Array.from(S.rows()); let told = 0; S.onRows(() => { told++; });
  assert.equal(was.length, W.ROW * 4); assert.deepEqual(was.slice(20, 24), [Math.fround(40 / 2048), 2048, 1, 0]); assert.deepEqual(was.slice(24, 32), [1, 2, 3, 9, 2, 1, 0.5, 0]);
  const renderer = { getRenderTarget: () => null, getMRT: () => null, setRenderTarget() {}, setMRT() {}, render() {}, autoClear: true }; S.draw(renderer, new THREE.Vector3(0.6, 0.8, 0)); assert.equal(told, 1); const now = Array.from(S.rows()); assert.equal(now[19], 1); assert.ok(Math.abs(now[16] - 0.6) < 1e-6); assert.notDeepEqual(now.slice(0, 16), was.slice(0, 16));
  S.draw(renderer, new THREE.Vector3(0, -1, 0)); assert.equal(told, 2); assert.equal(S.rows()[19], 0);
});
test('with the list full a place keeps a graph of its own', async () => { const { W, s, Sh, place, close } = await open(); try { for (let i = 0; i < W.PLACES; i++) place(i + 1); const late = place(500), other = place(501); assert.equal(late.row, null); assert.notEqual(s.surface('painted', { shadow: late }).customProgramCacheKey(), s.surface('painted', { shadow: other }).customProgramCacheKey()); } finally { close(); } });
// three swaps a bound picture by its number alone, and writes a picture with no render target as one of many samples: both once gave places each other's shadows, or none
test('no two places\' shadow pictures carry one number, and the stand-in is of their kind', async () => { const { place, rows, close } = await open(); try { const all = [rows.none, ...[1, 2, 3].map((x) => place(x).depth)]; assert.equal(new Set(all.map((t) => t.version)).size, 4); for (const t of all) { assert.ok(t.renderTarget); assert.equal(t.renderTarget.samples, 0); assert.equal(t.compareFunction, all[0].compareFunction); assert.equal(t.type, all[0].type); } } finally { close(); } });
test('a material that borrows a surface\'s colour wears what it wears, and one that forgot says so once', async () => {
  const { W, THREE, s, close } = await open(), was = console.error, said = []; console.error = (m) => said.push(m); try { const base = s.surface('steel', {}), mine = W.wornAs(new THREE.MeshBasicNodeMaterial(), base), u = W.ofWorn(0, 'uint', (w) => w.rows[0]); assert.deepEqual(mine.worn.rows, base.worn.rows); assert.throws(() => W.wornAs(mine, new THREE.MeshBasicNodeMaterial()), /wears nothing/);
    const lost = new THREE.MeshBasicNodeMaterial(); lost.name = 'the doors'; u.update({ material: mine }); assert.equal(said.length, 0); u.update({ material: lost }); u.update({ material: lost }); assert.equal(said.length, 1); assert.match(said[0], /the doors/); } finally { console.error = was; close(); }
});
test('lamps a place adds after it asked for its shadow light what is made from then on', async () => {
  const { W, s, place, rows, close } = await open(); try { const lamps = [], S = place(1, lamps), at = (S.row * W.ROW + 5) * 4 + 2; const list = rows.numbers; assert.equal(list[at], 0); lamps.push({ at: [1, 2, 3], reach: 9 }); s.surface('painted', { shadow: S }); assert.equal(list[at], 1); assert.deepEqual(Array.from(list.slice(at + 2, at + 6)), [1, 2, 3, 9]); } finally { close(); }
});
test('a place that puts lamps of its own in the shadow\'s stead keeps them, on the shadow or on a copy of it', async () => {
  const { s, place, close } = await open(); try { const S = place(1), T = place(2), one = s.surface('painted', { shadow: S }).customProgramCacheKey(), mine = s.surface('painted', { shadow: { ...S, lampsOn: () => 0 } }); assert.notEqual(mine.customProgramCacheKey(), one); assert.equal(mine.worn.shadow, undefined);
    T.lampsOn = () => 0; assert.notEqual(s.surface('painted', { shadow: T }).customProgramCacheKey(), one); } finally { close(); }
});
