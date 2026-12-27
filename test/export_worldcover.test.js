// export_worldcover.test.js: node --test test/export_worldcover.test.js. What lies right behind something else is taken out of a place (src/export/worldcover.js), so no two faces are left to show by turns.
const test = require('node:test'), assert = require('node:assert/strict');
const { uncovered, countOf } = require('../src/export/worldcover.js');
const board = (materialKey, w, h, z, x = 0, y = 0, more = {}) => ({ materialKey, positions: Float32Array.from([x - w / 2, y - h / 2, z, x + w / 2, y - h / 2, z, x + w / 2, y + h / 2, z, x - w / 2, y + h / 2, z]), normals: Float32Array.from([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), uvs: Float32Array.from([0, 0, w, 0, w, h, 0, h]), indices: Uint32Array.from([0, 1, 2, 0, 2, 3]), ...more });
const gone = (...pieces) => countOf(pieces, uncovered(pieces)).area;

test('the wall behind a painted board a centimetre before it is gone, but for a narrow rim', () => { const a = gone(board('brick', 10, 6, 0), board('paint', 4, 2, 0.01)); assert.ok(a > 7.5 && a < 8, `${a}`); });
test('a wall well behind a board stays whole', () => assert.equal(gone(board('brick', 10, 6, 0), board('paint', 4, 2, 0.3)), 0));
test('two bars of one letter that cross in one plane are one face where they cross', () => { const a = gone(board('red', 2, 0.5, 0), board('red', 0.5, 2, 0, 0.7, 0.7)); assert.ok(a > 0.2 && a < 0.25, `${a}`); });
test('nothing is cut behind what one sees through', () => assert.equal(gone(board('brick', 10, 6, 0), board('glass+clear', 4, 2, 0.01)), 0));
test('a place with no pieces comes back empty', () => assert.deepEqual(uncovered([]), []));
