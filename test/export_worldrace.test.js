// export_worldrace.test.js: node --test test/export_worldrace.test.js. The note our own world carries: its roads are for driving (src/export/worldrace.js).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { layNote } = require('../src/export/worldrace.js');

test('our world always says that its roads are for driving and opponents race on tracks made for it, in one line and for good', (t) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'worldnote-')); t.after(() => fs.rmSync(out, { recursive: true, force: true })); layNote(out); layNote(out);
  const said = fs.readFileSync(path.join(out, 'ai/no_line.txt'), 'utf8'); assert.match(said, /^[^\n]{1,299}\n$/); assert.match(said, /for driving/); assert.match(said, /tracks made for/); assert.doesNotMatch(said, /\byet\b/i); assert.deepEqual(fs.readdirSync(path.join(out, 'ai')), ['no_line.txt']);
});
