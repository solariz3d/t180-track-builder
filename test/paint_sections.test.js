// paint_sections.test.js: node --test test/paint_sections.test.js. A colour or a finish on single pieces, as a skin's own file holds it (src/paint/skin/sections.js).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { sectionsFor, readSections, withSections, outside } = require('../src/paint/skin/sections.js'), { iniFor } = require('../src/paint/skin/finish.js');

const WHEEL = { pieces: ['Steer_SUB0', 'Cube.001'], slot: 'txDiffuse', colour: '#ff8001', picture: null, finish: null, white: false }, SEAT = { pieces: ['Seat 2'], slot: 'txDetail', colour: null, picture: 't180_part_ab12.dds', finish: 'chrome', white: true }, ARM = { pieces: ['Arm-L'], slot: 'txDiffuse', colour: null, picture: null, finish: 'matte', white: false };
const MAKER = '[INCLUDE: common/materials_carpaint.ini]\r\n[Material_CarPaint_Chrome]\r\nCarPaintMaterial = rims ; his\r\n[SHADER_REPLACEMENT_7]\r\nMESHES = Steer_SUB0\r\nRESOURCE_0 = txDiffuse\r\nRESOURCE_COLOR_0 = 0, 0, 0\r\n';

test('what is written is read back: pieces, colour, picture, finish', () => { assert.deepEqual(readSections(sectionsFor([WHEEL, SEAT, ARM])), [WHEEL, SEAT, ARM]); });
test('every one of the 256 steps of a colour comes back as it was', () => {
  for (let v = 0; v < 256; v++) { const h = v.toString(16).padStart(2, '0'), c = `#${h}00${h}`; assert.equal(readSections(sectionsFor([{ ...WHEEL, colour: c }]))[0].colour, c); }
});
test("another maker's sections are not ours, and a file with nothing of ours gives nothing", () => { for (const t of [MAKER, '', undefined, 'no ini at all']) assert.deepEqual(readSections(t), []); assert.deepEqual(readSections(withSections(MAKER, { put: [ARM] })), [ARM]); });
test("the maker's own text stays letter for letter, and comes out again as it went in", () => { const t = withSections(MAKER, { put: [WHEEL, SEAT] }); assert.ok(t.startsWith(MAKER)); assert.equal(outside(t), MAKER); assert.equal(withSections(t, { off: [...WHEEL.pieces, ...SEAT.pieces] }), MAKER); assert.equal(withSections(MAKER, {}), MAKER); });
test('a piece that is given something new leaves what it had; the others keep theirs', () => {
  const was = withSections('', { put: [WHEEL, ARM] }), now = readSections(withSections(was, { put: [{ ...SEAT, pieces: ['cube.001'] }] })); assert.deepEqual(now, [{ ...WHEEL, pieces: ['Steer_SUB0'] }, ARM, { ...SEAT, pieces: ['cube.001'] }]);
});
test("the patch's paints are taken into the file once, and only for a finish", () => {
  const count = (t) => (t.match(/INCLUDE/g) || []).length; assert.equal(count(withSections('', { put: [WHEEL] })), 0); assert.equal(count(withSections('', { put: [ARM, SEAT] })), 1); assert.equal(count(withSections(MAKER, { put: [ARM] })), 1);
  assert.equal(count(withSections(iniFor({ body: 'matte' }, outside(withSections('', { put: [ARM] }))), { put: [ARM] })), 1);
});
test('a name that could end the list, or mean other pieces too, is refused', () => { for (const n of ['a,b', 'a;b', 'a]b', 'door?', '{x}', 'a:b', '!a', 'a\nb', ' a', '', '"a"', "a'b", 'a=b', '$a']) assert.throws(() => sectionsFor([{ ...WHEEL, pieces: ['ok', n] }]), /cannot be named/, n); });
test('a colour, finish or file that is none is refused; a section that says nothing is not written', () => {
  assert.throws(() => sectionsFor([{ ...WHEEL, colour: 'red' }]), /no colour/); assert.throws(() => sectionsFor([{ ...ARM, finish: 'wet' }]), /no finish/); assert.throws(() => sectionsFor([{ ...SEAT, picture: '../a.dds' }]), /not a picture beside/); assert.throws(() => sectionsFor([{ ...WHEEL, pieces: [] }]), /needs its pieces/); assert.equal(sectionsFor([{ pieces: ['a'] }]), '');
});
test('a finish on a material that has no txMaps brings a white one, by piece and by material; one with its own keeps it', () => {
  assert.match(sectionsFor([SEAT]), /RESOURCE_1 = txMaps\nRESOURCE_COLOR_1 = 1, 1, 1/); assert.ok(!sectionsFor([ARM]).includes('txMaps')); assert.ok(!sectionsFor([{ ...WHEEL, white: true }]).includes('txMaps'));
  assert.equal(iniFor({ a: 'chrome', b: 'chrome' }, '', ['B']), '[INCLUDE: common/materials_carpaint.ini]\n[Material_CarPaint_Chrome]\nCarPaintMaterial = a\n\n[Material_CarPaint_Chrome]\nCarPaintMaterial = b\nRESOURCE_1 = txMaps\nRESOURCE_COLOR_1 = 1, 1, 1\n');
  assert.ok(!iniFor({ b: null, a: 'matte' }, iniFor({ a: 'matte', b: 'chrome' }, '', ['b'])).includes('txMaps'));   // taken off, it goes with its section
});
test('a file somebody cut or edited does not stop the reading', () => {
  const t = sectionsFor([WHEEL, ARM]); assert.deepEqual(readSections(t.slice(0, t.indexOf('; T-180 pieces: to'))), [WHEEL, ARM]); assert.deepEqual(readSections(t.replace(/\n/g, '\r\n')), [WHEEL, ARM]); assert.deepEqual(readSections(t.replace('1, 0.502, 0.0039', 'x, 2')), [ARM]);
});
