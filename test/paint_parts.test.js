'use strict';
// src/paint/parts.js on a made-up car: what the pictures cannot show (which part shares what), and the order in which a piece is told.
const { test } = require('node:test'), assert = require('node:assert/strict');
const { carParts, PARTS } = require('../src/paint'), { THINGS } = require('../src/paint/parts.js');

const at = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const mat = (name, picture) => ({ name, shader: 'ksPerPixel', alphaBlend: 0, props: [], samplers: picture ? [{ name: 'txDiffuse', texture: picture }] : [] });
/** a box from lo to hi, hung under path */
function piece(path, name, material, lo, hi, more = {}) {
  const positions = new Float32Array(24); for (let k = 0; k < 8; k++) for (let a = 0; a < 3; a++) positions[3 * k + a] = k >> a & 1 ? hi[a] : lo[a];
  return { path: `/car.fbx${path}/${name}`, name, material, positions, normals: new Float32Array(24), uvs: new Float32Array(16), indices: new Uint32Array([0, 1, 2, 1, 3, 2, 4, 6, 5, 5, 6, 7, 0, 4, 1, 1, 4, 5, 2, 3, 6, 3, 7, 6, 0, 2, 4, 2, 6, 4, 1, 5, 3, 3, 5, 7]), visible: true, transparent: false, ...more };
}
const corner = (n, x, z) => [{ name: `WHEEL_${n}`, path: '', m: at(x, 0.4, z) }, { name: `SUSP_${n}`, path: '', m: at(x, 0.4, z) }];
function car(more = []) {
  return { textures: [], dummies: [...corner('LF', 0.9, 1.5), ...corner('RF', -0.9, 1.5), ...corner('LR', 0.9, -1.5), ...corner('RR', -0.9, -1.5), { name: 'STEER_HR', path: '', m: at(0, 0.7, 0.4) }],
    materials: [mat('Dark', 'Grey.dds'), mat('BodyPaint', 'paint.dds'), mat('Glass', 'clear.dds'), mat('Bare')],
    meshes: [piece('', 'Body', 1, [-1, 0.2, -2.5], [1, 1, 2.5]), piece('/STEER_HR', 'Cubo.001', 0, [-0.15, 0.6, 0.35], [0.15, 0.8, 0.45]),
      piece('/WHEEL_LF', 'Cubo.002', 0, [0.7, 0, 1.1], [1.1, 0.8, 1.9]), piece('/WHEEL_LF', 'Cubo.003', 0, [0.75, 0.15, 1.25], [1.1, 0.65, 1.75]), ...more] };
}
const thingOf = (c, name) => carParts(c).flatMap((p) => p.looks.filter((l) => l.pieces.includes(name)).map((l) => `${p.key}: ${l.thingWord}`));
const partOf = (c, name) => carParts(c).filter((p) => p.looks.some((l) => l.pieces.includes(name))).map((p) => p.key);

test('a steering wheel, a tyre and a rim that wear one grey are three parts, and each says that the grey is not its own', () => {
  const c = car(), list = carParts(c); assert.deepEqual(list.map((p) => p.key), ['body', 'wheels', 'tyres', 'steering wheel']);
  for (const [key, thing] of [['wheels', 'rims'], ['tyres', 'tyres'], ['steering wheel', 'wheel']]) { const [l] = list.find((p) => p.key === key).looks; assert.equal(l.picture, 'Grey.dds'); assert.equal(l.key, `${key}|${thing}|dark|grey.dds`); assert.equal(l.alone, false); assert.equal(l.aloneMaterial, false); }
  const [paint] = list[0].looks; assert.equal(list[0].body, true); assert.equal(paint.alone, true); assert.equal(paint.aloneMaterial, true);
});
test('where a piece hangs goes before its name', () => { assert.deepEqual(partOf(car([piece('/WHEEL_RF', 'Lamp', 0, [-1.1, 0.2, 1.3], [-0.7, 0.6, 1.7]), piece('/WHEEL_RF', 'Tyre', 0, [-1.1, 0, 1.1], [-0.7, 0.8, 1.9])]), 'Lamp'), ['wheels']); });
test('a name goes before the paint: a turbine in the body\'s colour is the engine', () => { assert.deepEqual(partOf(car([piece('', 'turbina', 1, [-0.3, 0.6, -2.6], [0.3, 1, -1.6])]), 'turbina'), ['engine']); });
test('a windscreen is glass, and its solid frame is a thing of its own beside it', () => { const c = car([piece('', 'Windshield', 2, [-0.3, 0.8, 0], [0.3, 1, 1], { transparent: true }), piece('', 'WindshieldBase', 0, [-0.3, 0.8, 0], [0.3, 0.9, 1])]); assert.deepEqual(thingOf(c, 'Windshield'), ['glass: Windshield']); assert.deepEqual(thingOf(c, 'WindshieldBase'), ['glass: Windshield frame']); });
test('several tubes on a turbine are its pipes, though the maker calls both turbine', () => {
  const tubes = [0, 1, 2, 3].map((k) => piece('', 'x', 0, [-0.3 + 0.16 * k, 1, -2.4], [-0.22 + 0.16 * k, 1.08, -1.5])), positions = new Float32Array(tubes.flatMap((t) => [...t.positions])), indices = new Uint32Array(tubes.flatMap((t, k) => [...t.indices].map((i) => i + 8 * k)));
  const c = car([piece('', 'turbine', 0, [-0.3, 0.5, -2.6], [0.3, 1, -1.4]), piece('', 'turbine.001', 0, [0, 0, 0], [1, 1, 1], { positions, indices })]); assert.deepEqual(thingOf(c, 'turbine'), ['engine: Turbine']); assert.deepEqual(thingOf(c, 'turbine.001'), ['engine: Pipes']);
  const keys = carParts(c).find((p) => p.key === 'engine').looks.map((l) => l.key); assert.deepEqual(keys, ['engine|turbine|dark|grey.dds', 'engine|pipes|dark|grey.dds']);
});
test('what is painted like the body and is not the body is its own thing: a mirror\'s frame, a floor, a spoke', () => {
  const c = car([piece('', 'Mirror', 0, [-0.15, 0.85, 0.5], [0.15, 0.9, 0.53]), piece('', 'Cubo.063', 1, [-0.16, 0.84, 0.49], [0.16, 0.91, 0.54]), piece('/STEER_HR', 'Cubo.009', 1, [-0.12, 0.68, 0.38], [0.12, 0.72, 0.42]), piece('', 'BodyB', 1, [-0.9, 0.1, -1.5], [0.9, 0.12, 1.5], { indices: new Uint32Array([0, 1, 4, 1, 5, 4]) })]);
  assert.deepEqual(thingOf(c, 'Cubo.063'), ['cockpit: Mirrors']); assert.deepEqual(partOf(c, 'Cubo.009'), ['steering wheel']); assert.deepEqual(thingOf(c, 'BodyB'), ['trim: Floor']); assert.deepEqual(carParts(c)[0].looks.map((l) => l.pieces), [['Body']]);
});
test('the corners of a car are one thing, and every word is of the list in its order', () => {
  const c = car([piece('/WHEEL_RF', 'Cubo.004', 0, [-1.1, 0, 1.1], [-0.7, 0.8, 1.9]), piece('/WHEEL_RF', 'Cubo.005', 0, [-1.1, 0.15, 1.25], [-0.75, 0.65, 1.75]), piece('/WHEEL_RF', 'Cubo.006', 0, [-1.12, 0.35, 1.45], [-1, 0.45, 1.55])]), wheels = carParts(c).find((p) => p.key === 'wheels').looks;
  assert.deepEqual(wheels.map((l) => [l.thingWord, l.pieces]), [['Rims', ['Cubo.003', 'Cubo.005']], ['Wheel caps', ['Cubo.006']]]); for (const p of carParts(c)) for (const l of p.looks) assert.ok(THINGS[p.key].includes(l.thingWord) && l.thing === l.thingWord.toLowerCase());
});
test('every shown piece is in one look, a hidden one in none, and what nothing tells is Trim', () => {
  const c = car([piece('', 'Thing', 3, [-0.4, 0.3, -2.4], [0.4, 0.6, -1.4]), piece('', 'Ghost', 0, [0, 0, 0], [1, 1, 1], { visible: false })]), said = carParts(c).flatMap((p) => p.looks.flatMap((l) => l.pieces));
  assert.deepEqual([...said].sort(), c.meshes.filter((m) => m.visible).map((m) => m.name).sort()); const trim = carParts(c).find((p) => p.key === 'trim'); assert.equal(trim.word, 'Trim'); assert.deepEqual(trim.looks[0], { key: 'trim|trim|bare|', thing: 'trim', thingWord: 'Trim', material: 'Bare', picture: '', pieces: ['Thing'], alone: false, aloneMaterial: true });
});
test('a car with nothing in it has no parts, and what is no car is refused', () => { assert.deepEqual(carParts({ meshes: [], materials: [], dummies: [] }), []); assert.throws(() => carParts(null), { code: 'NO_CAR' }); assert.equal(PARTS.length, 11); });
