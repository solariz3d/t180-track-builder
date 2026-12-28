// page-starts.test.js: the builder's export is loaded by the page as the window opens (app/index.html), and a page has none of node's own modules. A file on that way that asks for one as it is read stops the whole builder.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { loadCjs } = require('../lib/cjs.js'), ROOT = path.join(__dirname, '../..');
const get = async (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

test('the export the page opens with starts without any module of node\'s own', async () => {
  const E = await loadCjs('app/export/export.js', get); assert.equal(typeof E.makeExporter, 'function');
  assert.equal(typeof (await E.makeExporter(get, { author: () => '' })), 'object');
});
