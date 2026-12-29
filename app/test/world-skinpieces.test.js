// world-skinpieces.test.js: node --test app/test/world-skinpieces.test.js. The single pieces a skin colours by themselves, on the hub's cars (app/home/world/skinpieces.js).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('path'), { pathToFileURL } = require('url');
const { sectionsFor, readSections } = require('../../src/paint/skin/sections.js');
const at = (p) => import(pathToFileURL(path.join(__dirname, '..', p)).href);
const load = async () => ({ T: await at('vendor/three/build/three.webgpu.js'), S: await at('home/world/skinpieces.js'), F: await at('home/world/skinfinish.js') });

/** A car of two materials: the grey one on a rim, a steering wheel and a strut, the red one on the body. */
function car(T) {
  const mesh = (mat, names) => { const g = new T.BufferGeometry(), n = names.length; g.setAttribute('position', new T.BufferAttribute(new Float32Array(9 * n).map((_, i) => i), 3)); g.setIndex(new T.BufferAttribute(Uint32Array.from({ length: 3 * n }, (_, i) => i), 1));
    const m = new T.Mesh(g, null); Object.assign(m.userData, { mat, parts: names.map((name, i) => ({ name, i0: 3 * i, ni: 3 })) }); return m; };
  const group = new T.Group(); group.add(mesh(0, ['rim', 'steer', 'strut']), mesh(1, ['body'])); group.userData.assembly = [1];
  return { group, fresh: () => group.clone(), groups: group.children.map((m) => ({ mat: m.userData.mat, names: m.userData.parts.map((p) => p.name) })) };
}
function setFor(T, S, c, looks) {
  const materials = ['grey', 'red'].map((name) => new T.MeshPhysicalMaterial({ name, roughness: 0.5, map: new T.Texture() })), flat = (colour) => Object.assign(new T.Texture(), { name: colour }), picture = (file) => (file === 'gone.dds' ? null : Object.assign(new T.Texture(), { name: file }));
  return { materials, pieces: S.piecesOf(looks && readSections(sectionsFor(looks)), { groups: c.groups, materials, picture, flat }) };
}
const worn = (S, group, set) => Object.fromEntries(group.children.flatMap((m) => m.userData.parts.map((p) => [p.name, S.materialOf(m, set)])));

test('a colour on one piece is worn by that piece alone, and one mesh more is drawn', async () => {
  const { T, S } = await load(), c = car(T), set = setFor(T, S, c, [{ pieces: ['steer'], colour: '#ff0000' }]), g = S.stoodIn(null, set, c.fresh), w = worn(S, g, set);
  assert.equal(g.children.length, 3); assert.equal(w.steer.map.name, '#ff0000'); assert.equal(w.rim, set.materials[0]); assert.equal(w.strut, set.materials[0]); assert.equal(w.body, set.materials[1]);
});
test('a finish on one piece leaves the rest of its material as it was', async () => {
  const { T, S, F } = await load(), c = car(T), set = setFor(T, S, c, [{ pieces: ['rim'], finish: 'chrome' }]), w = worn(S, S.stoodIn(null, set, c.fresh), set);
  assert.equal(w.rim.metalness, F.FINISH.chrome.metalness); assert.equal(w.rim.roughness, F.FINISH.chrome.roughness); assert.equal(w.rim.map, set.materials[0].map); assert.equal(w.steer.roughness, 0.5);
});
test('a skin without sections stands as the car always was, drawn as often', async () => {
  const { T, S } = await load(), c = car(T), set = setFor(T, S, c, []), g = S.stoodIn(null, set, c.fresh);
  assert.equal(set.pieces, null); assert.equal(g.children.length, 2); assert.equal(S.stoodIn(g, setFor(T, S, c, null), () => assert.fail('cut anew')), g); assert.deepEqual(S.allOf(set), set.materials);
});
test('the same pieces again keep the car that stands; others stand another one, and the first gives no points away', async () => {
  const { T, S } = await load(), c = car(T), one = setFor(T, S, c, [{ pieces: ['steer'], colour: '#ff0000' }]), g = S.stoodIn(null, one, c.fresh); let gone = 0; for (const m of c.group.children) m.geometry.addEventListener('dispose', () => { gone++; });
  assert.equal(S.stoodIn(g, setFor(T, S, c, [{ pieces: ['steer'], colour: '#ff0000' }]), c.fresh), g);
  const next = S.stoodIn(g, setFor(T, S, c, [{ pieces: ['rim', 'body'], colour: '#00ff00' }]), c.fresh); assert.notEqual(next, g); S.freed(g); S.freed(next); assert.equal(gone, 0); assert.ok(c.group.children[0].geometry.attributes.position);
});
test('a car somebody else has cut is not taken for one that fits', async () => {
  const { T, S } = await load(), c = car(T), set = setFor(T, S, c, []), other = c.fresh(); assert.notEqual(S.stoodIn(other, set, c.fresh), other);
});
test('of two sections on one piece the later has the say, and what it does not speak of stays', async () => {
  const { T, S, F } = await load(), c = car(T), set = setFor(T, S, c, [{ pieces: ['rim', 'steer'], colour: '#ff0000', finish: 'matte' }, { pieces: ['steer'], colour: '#0000ff' }]), w = worn(S, S.stoodIn(null, set, c.fresh), set);
  assert.equal(w.rim.map.name, '#ff0000'); assert.equal(w.steer.map.name, '#0000ff'); assert.equal(w.steer.roughness, F.FINISH.matte.roughness);
});
test('a picture that could not be read leaves the maker\'s, and a piece this car has not got is passed over', async () => {
  const { T, S } = await load(), c = car(T), set = setFor(T, S, c, [{ pieces: ['steer'], picture: 'gone.dds' }, { pieces: ['spoiler'], colour: '#ff0000' }]), w = worn(S, S.stoodIn(null, set, c.fresh), set);
  assert.equal(w.steer.map, set.materials[0].map); assert.equal(S.allOf(set).length, 3);
});
