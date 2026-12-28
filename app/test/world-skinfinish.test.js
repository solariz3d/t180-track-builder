// world-skinfinish.test.js: node --test app/test/world-skinfinish.test.js. How a skin's paint shines, read back from the file Paint writes (app/home/world/skinfinish.js).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url');
const { iniFor } = require('../../src/paint/skin/finish.js'), { FINISHES } = require('../home/paint/job.js');
const mod = import(pathToFileURL(path.join(__dirname, '../home/world/skinfinish.js')).href);

test('every finish Paint can write is read back as itself, and has its numbers', async () => {
  const { finishesOf, FINISH } = await mod, all = Object.fromEntries(FINISHES.map((k) => [`Part ${k}`, k])), got = finishesOf(iniFor(all));
  assert.deepEqual(Object.fromEntries(got), Object.fromEntries(FINISHES.map((k) => [`part ${k}`, k]))); assert.deepEqual(Object.keys(FINISH).sort(), [...FINISHES].sort());
});
test('a maker\'s file is read past what is not known in it', async () => {
  const { finishesOf } = await mod;
  assert.deepEqual([...finishesOf('\uFEFF[INCLUDE: common/materials_glass.ini]\r\n[Material_Glass]\r\nMaterials = Glass\r\n[Material_CarPaint_Chameleon]\r\nCarPaintMaterial = Wing\r\n[Material_CarPaint_Metallic]\r\nCarPaintMaterial=Body, ,Nose ; both\r\nFlakesK = 1\r\n')], [['body', 'metallic'], ['nose', 'metallic']]);
  assert.equal(finishesOf('').size, 0);
});
test('a material in the list shines as its kind and keeps what it had; the others are untouched', async () => {
  const { finished, FINISH } = await mod, m = () => ({ roughness: 0.5, metalness: 0, clearcoat: 0, clearcoatRoughness: 0, userData: {} }), set = finished([m(), m()], new Map([['metal', 'chrome']]), ['Metal', 'Tyre']);
  assert.equal(set[0].metalness, FINISH.chrome.metalness); assert.equal(set[0].roughness, FINISH.chrome.roughness); assert.deepEqual(set[0].userData.plain, { roughness: 0.5, metalness: 0, clearcoat: 0, clearcoatRoughness: 0 }); assert.deepEqual(set[1], m());
});
