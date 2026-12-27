'use strict';
// app/home/world/areas/stops/parts.js dressSoon: a small place put together a surface at a time is the same place, and hands the frame back on the way.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const at = (p) => import(pathToFileURL(path.join(__dirname, '..', p)).href);

const place = async () => { const THREE = await at('vendor/three/build/three.webgpu.js'), P = await at('home/world/areas/stops/parts.js');
  const said = [], thing = (what) => (of, masters) => { const o = new THREE.Object3D(); const parts = masters && masters.paint ? masters.paint.part : masters && masters.gloss ? masters.gloss.part : of; said.push([what, parts.prims.map((p) => [p.surface, p.geometry.attributes.position.count, [...p.geometry.attributes.color.array.subarray(0, 8)]])]); return o; };
  const kit = { light: {}, list: thing('list'), one: thing('one') }, w = new P.Works({ plain: true });
  for (let i = 0; i < 6; i++) { w.box('white', 1, 2, 1, i * 3, 0, 0); w.box('red', 1, 1, 1, i * 3, 0, 4); w.box('chrome', 0.5, 0.5, 0.5, i, 0, 8); w.box('concrete', 2, 0.2, 2, i * 2, 0, 12); }
  return { P, kit, w, said }; };
const shapes = (w) => [...w.of].map(([s, l]) => [s, l.length, l[0].attributes.position.count, [...l[0].attributes.color.array]]);

for (const far of [true, false]) test(`${far ? 'from afar' : 'close to'}, dressed a surface at a time it is what it is dressed in one go`, async () => {
  const a = await place(), b = await place(), whole = a.P.dress(a.w, a.kit, null, { far, name: 'x' }); let back = 0; const breathe = async () => { back++; }; breathe.spell = () => 0;
  const soon = await b.P.dressSoon(breathe, b.w, b.kit, null, { far, name: 'x' });
  assert.deepEqual(b.said, a.said); assert.ok(a.said.length > 0); assert.equal(soon.group.children.length, whole.group.children.length); assert.equal(soon.own.length, whole.own.length); assert.deepEqual(shapes(b.w), shapes(a.w)); assert.ok(back >= 4, `the frame handed back ${back} times`);
});

test('once the far version stands, what the close one is made of is one shape a surface, and its plain colour is 1, 0, 0, 1 to the last point', async () => {
  const { P, kit, w } = await place(); P.dress(w, kit, null, { far: true, name: 'x' });
  for (const [s, list] of w.of) { assert.equal(list.length, 1, s); const c = list[0].attributes.color.array; assert.equal(c.length, list[0].attributes.position.count * 4); for (let i = 0; i < c.length; i++) assert.equal(c[i], i % 4 === 0 || i % 4 === 3 ? 1 : 0); }
});

test('shapes that are put down to be made later are the same shapes, in the same order, made a few at a time, and whole whenever they are asked for', async () => {
  const THREE = await at('vendor/three/build/three.webgpu.js'), { Works } = await at('home/world/areas/stops/parts.js'), all = (w) => [w.of, w.away].map((m) => [...m].map(([s, l]) => [s, l.map((g) => [...g.attributes.position.array, ...g.attributes.color.array])]));
  const put = (w, two, list) => { w.box('red', 1, 1, 1); w.sky = 0.5; w.at(3, 0, 1, 0.4, () => { w.cyl('white', 1, 1, 2); w.work(() => { w.box('red', 2, 1, 1); w.box('teal', 1, 1, 1); }); two.box('red', 1, 3, 1); }); w.sky = 1; w.fine(() => w.into(list, () => w.box('teal', 1, 1, 4))).afar(() => w.box('red', 5, 5, 5)); w.sign('cream', 'tubegold', 'HAUL', 1, 0, 2, 0); };
  const now = new Works({ plain: true }), beside = new Works(), a = []; put(now, beside, a); const later = () => { const w = new Works({ plain: true, later: true }), two = new Works({ line: w.line }), list = []; put(w, two, list); return [w, two, list]; };
  const [w, two, list] = later(); assert.equal(w.full.size, 0, 'nothing is made as it is put down'); let back = 0; const breathe = async () => { back++; }; breathe.spell = () => 0; await w.settle(breathe);
  assert.ok(back > 10, `the frame handed back ${back} times`); assert.deepEqual(all(w), all(now)); assert.deepEqual(all(two), all(beside)); assert.deepEqual(list.map(([s]) => s), a.map(([s]) => s)); assert.equal(list[0][1], w.of.get('teal').at(-1));
  const [early, second] = later(); assert.deepEqual(all(early), all(now)); assert.deepEqual(all(second), all(beside)); assert.ok(THREE);
});
