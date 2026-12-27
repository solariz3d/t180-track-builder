// export_prints.test.js: node --test test/export_prints.test.js. What wears a picture of its own in the game (src/export/look/prints.js): what no eye would find in time, a drawn sheet that is out of date and a surface that no longer says its picture.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url');
const PRINTS = require('../src/export/look/prints.js'), { sidePieces } = require('../src/export/worldroads.js');
const bag = (uv) => ({ mat: 'sheet', level: 'near', key: 1, list: [{ position: Float32Array.from([0, 0, 0, 1, 0, 0, 1, 1, 0]), normal: Float32Array.from([0, 0, 1, 0, 0, 1, 0, 0, 1]), uv, index: null, turn: 3 }] });

test('the drawn sheet is of the words the hub shows today', async () => { const { sheet } = await import(pathToFileURL(path.join(__dirname, '../app/home/world/roadside/signs.js')).href), { drawnFrom } = require('../app/home/world/assets/signs/manifest.json'); assert.equal(PRINTS.mark(PRINTS.opsOf(sheet())), drawnFrom, 'node tools/hub-signs.cjs draws it anew'); });
test('another word on the sheet has another mark', () => { const of = (t) => PRINTS.mark(PRINTS.opsOf({ w: 8, h: 8, paint: (c) => { c.fillStyle = '#fff'; c.fillText(t, 1, 2); } })); assert.notEqual(of('Dam'), of('Hub')); assert.equal(of('Dam'), of('Dam')); });
test('a sign keeps its place on the sheet', () => { const uv = [0.25, 0.5, 0.75, 0.5, 0.75, 0.875], { pieces: [p] } = sidePieces([bag(Float32Array.from(uv))], 'near'); assert.deepEqual([...p.uvs], uv); assert.equal(p.print.name, 'look_signs'); });
test('a sign that does not say where on the sheet it is, is refused', () => assert.throws(() => sidePieces([bag(null)], 'near'), /where on the sheet/));
test('a dam that no longer says its marks is an error, not a plain wall', () => assert.throws(() => PRINTS.printOf({ name: 'dam-face', userData: {} }), /no longer says its marks/));
