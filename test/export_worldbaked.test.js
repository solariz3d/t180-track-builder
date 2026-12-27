// export_worldbaked.test.js: node --test test/export_worldbaked.test.js. A thing with pictures of its own crosses into the game in the colours it has in the hub (src/export/worldbaked.js).
const test = require('node:test'), assert = require('node:assert/strict');
const { drawsOf, openWorld } = require('../src/export/worldplace.js'), { kindOf } = require('../src/export/look/table.js'), { worn, sheetOf } = require('../src/export/worldbaked.js'), { listen } = require('../src/export/worldwhole.js');

const RED = [0.5, 0.02, 0.02, 2], TEAL = [0.02, 0.4, 0.4, 2];
// two copies of a saloon as the hub stands them, one in each paint
const cars = (async () => { const W = await openWorld(), { THREE, kit } = W, shapes = await kit.load('props_cars/cars.glb'), part = shapes.saloon, group = new THREE.Group(); group.add(kit.baked(part, [RED, TEAL].map((paint, i) => ({ m: new THREE.Matrix4().makeTranslation(10 * i, 0, 0), paint })), { sheet: 'props_cars/cars' }));
  const table = {}, draws = drawsOf({ ...W, told: () => null }, group, { name: 'made up', table }); return { part, table, runs: draws.flatMap((d) => d.runs), draws }; })();
const area = (runs, table, want) => runs.filter((q) => want(table[q.key].colour)).reduce((s, q) => s + q.pick.length, 0);

test('each copy wears its own paint', async () => { const { runs, table } = await cars, at = (x) => runs.filter((q) => q.at.some((m) => Math.abs(m.elements[12] - x) < 1)), red = ([r, g, b]) => r > 4 * g && r > 4 * b, teal = ([r, g, b]) => g > 1.5 * r && b > 1.5 * r;
  for (const [own, other, of] of [[0, 10, red], [10, 0, teal]]) { const n = area(at(own), table, of), m = area(at(other), table, of); assert.ok(n > 200 && n > 3 * m, `${n} faces in its own paint, ${m} on the other`); } });   // a wreck is rust for the most part
test('every face is drawn once for each copy', async () => { const { draws } = await cars; for (const d of draws) assert.equal(d.runs.reduce((s, q) => s + q.pick.length * q.at.length, 0), 2 * d.shape.tris); });
test('its colours are known, and a row of the look\'s table takes it', async () => { const { runs, table } = await cars; for (const q of runs) { assert.ok(Array.isArray(table[q.key].colour)); assert.ok(kindOf(q.is) && kindOf(q.is).style, q.is); } });
test('the grain lies on it in metres', async () => { const { draws } = await cars; for (const { shape: s } of draws) { let wide = 0; for (let i = 0; i < s.uv.length; i++) wide = Math.max(wide, Math.abs(s.uv[i])); assert.ok(wide > 1.2 && wide < 6, `${wide}`); } });
test('without paint a face has the sheet\'s own colour, and paint covers only what is painted', () => { const face = { colour: [0.2, 0.1, 0.05], painted: 0 }; assert.deepEqual(worn(face, [1, 1, 1, 0]), [0.2, 0.1, 0.05]); assert.deepEqual(worn(face, RED), [0.2, 0.1, 0.05]); });
test('a sheet that is not there is refused', () => assert.throws(() => sheetOf('nothing_like_it'), /0 sheets/));
test('what wears none of the kit\'s scans is told to have no colour of theirs', async () => { const W = await openWorld(), coloursOf = listen(W.THREE), shapes = await W.kit.load('props_cars/cars.glb'); let asked = 0; W.kit.baked(shapes.saloon, [{ m: new W.THREE.Matrix4(), paint: RED }], { sheet: 'props_cars/cars' }).traverse((o) => { if (o.isMesh) { asked++; assert.equal(coloursOf(o.material), null); } }); assert.ok(asked); });
